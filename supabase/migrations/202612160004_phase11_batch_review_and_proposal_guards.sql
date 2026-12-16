-- Phase 11.4–11.6: Transactional Batch Proposal Review, Same-Revision Sibling Rebasing,
-- and Proposal Staging Provenance Guards.
-- Target: isolated development database (Reqwise-Round3-Dev, fjafzenwowdlofkzqiiu).

-- 1. Harden create_requirement_change_proposals with exact answer-quote validation
--    and safe duplicate/regeneration control (p_replace_pending).
DROP FUNCTION IF EXISTS public.create_requirement_change_proposals(UUID, UUID, JSONB);

CREATE OR REPLACE FUNCTION public.create_requirement_change_proposals(
  p_project_id UUID,
  p_session_id UUID,
  p_proposals JSONB,
  p_replace_pending BOOLEAN DEFAULT FALSE
)
RETURNS SETOF UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_session_status TEXT;
  v_scope_rev INTEGER;
  v_prop JSONB;
  v_answer_id UUID;
  v_answer_status TEXT;
  v_answer_text TEXT;
  v_target_type TEXT;
  v_target_req_uuid UUID;
  v_target_identifier TEXT;
  v_evidence_quote TEXT;
  v_base_rev INTEGER;
  v_new_id UUID;
BEGIN
  IF v_jwt_role <> 'service_role' THEN
    IF v_user_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = p_project_id AND p.user_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'Access denied for staging clarification proposals' USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT s.status INTO v_session_status
  FROM public.clarification_sessions s
  WHERE s.id = p_session_id AND s.project_id = p_project_id
  FOR UPDATE;

  IF NOT FOUND OR v_session_status <> 'submitted' THEN
    RAISE EXCEPTION 'Proposals can only be generated from a submitted session belonging to this project'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.scope_revision INTO v_scope_rev
  FROM public.projects p
  WHERE p.id = p_project_id
  FOR SHARE;

  IF p_proposals IS NULL OR jsonb_typeof(p_proposals) <> 'array' OR jsonb_array_length(p_proposals) = 0 THEN
    RAISE EXCEPTION 'Proposals payload must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.requirement_change_proposals pr
    WHERE pr.project_id = p_project_id
      AND pr.session_id = p_session_id
      AND pr.review_status = 'pending'
  ) THEN
    IF p_replace_pending THEN
      DELETE FROM public.requirement_change_proposals
      WHERE project_id = p_project_id
        AND session_id = p_session_id
        AND review_status = 'pending';
    ELSE
      RAISE EXCEPTION 'DUPLICATE_PENDING_PROPOSALS: Pending proposals already exist for this session'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  FOR v_prop IN SELECT * FROM jsonb_array_elements(p_proposals)
  LOOP
    v_answer_id := (v_prop->>'sourceAnswerId')::UUID;
    SELECT a.answer_status, a.answer_text
    INTO v_answer_status, v_answer_text
    FROM public.clarification_answers a
    WHERE a.id = v_answer_id
      AND a.session_id = p_session_id
      AND a.project_id = p_project_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Proposal sourceAnswerId % does not belong to session/project', v_answer_id USING ERRCODE = '23503';
    END IF;

    v_target_type := v_prop->>'targetType';
    v_target_identifier := trim(COALESCE(v_prop->>'targetIdentifier', ''));
    v_target_req_uuid := NULL;
    v_evidence_quote := NULLIF(trim(COALESCE(v_prop->'evidenceProvenance'->>'evidenceQuote', '')), '');

    IF v_target_type = 'requirement' THEN
      IF v_answer_status <> 'answered' OR v_answer_text IS NULL THEN
        RAISE EXCEPTION 'Requirement reclassification proposals must originate from an answered reply'
          USING ERRCODE = '22023';
      END IF;

      IF v_evidence_quote IS NULL OR position(v_evidence_quote in v_answer_text) = 0 THEN
        RAISE EXCEPTION 'Proposal evidenceQuote must match verbatim text in the referenced answer'
          USING ERRCODE = '22023';
      END IF;

      SELECT r.id INTO v_target_req_uuid
      FROM public.requirements r
      WHERE r.project_id = p_project_id
        AND r.source_requirement_id = v_target_identifier;

      IF v_target_req_uuid IS NULL THEN
        RAISE EXCEPTION 'Target requirement % not found in project', v_target_identifier USING ERRCODE = '23503';
      END IF;
    END IF;

    v_base_rev := COALESCE(
      CASE WHEN v_prop ? 'baseScopeRevision' AND jsonb_typeof(v_prop->'baseScopeRevision') = 'number'
        THEN (v_prop->>'baseScopeRevision')::INTEGER ELSE NULL END,
      v_scope_rev
    );

    IF v_base_rev <> v_scope_rev THEN
      RAISE EXCEPTION 'STALE_PROPOSAL: Project scope revision (%) changed before staging proposals (%)',
        v_scope_rev, v_base_rev
        USING ERRCODE = '40001';
    END IF;

    INSERT INTO public.requirement_change_proposals (
      project_id,
      session_id,
      source_answer_id,
      target_type,
      target_identifier,
      target_requirement_id,
      previous_value,
      proposed_value,
      proposed_status,
      evidence_provenance,
      explanation,
      base_scope_revision,
      review_status
    )
    VALUES (
      p_project_id,
      p_session_id,
      v_answer_id,
      v_target_type,
      v_target_identifier,
      v_target_req_uuid,
      v_prop->'previousValue',
      v_prop->'proposedValue',
      NULLIF(v_prop->>'proposedStatus', ''),
      v_prop->'evidenceProvenance',
      trim(v_prop->>'explanation'),
      v_base_rev,
      'pending'
    )
    RETURNING id INTO v_new_id;

    RETURN NEXT v_new_id;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.create_requirement_change_proposals(UUID, UUID, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_requirement_change_proposals(UUID, UUID, JSONB, BOOLEAN) TO authenticated, service_role;

-- 2. Atomic single or batch proposal review RPC with conflict detection and safe
--    rebasing of non-conflicting sibling pending proposals from the same scope revision.
CREATE OR REPLACE FUNCTION public.review_requirement_change_proposals_batch(
  p_project_id UUID,
  p_proposal_ids UUID[],
  p_decision TEXT
)
RETURNS TABLE (
  proposal_id UUID,
  review_status TEXT,
  new_scope_revision INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_project RECORD;
  v_proposal RECORD;
  v_locked_count INTEGER;
  v_unique_ids UUID[];
  v_seen_targets TEXT[] := '{}';
  v_target_key TEXT;
  v_evidence_quote TEXT;
  v_field_key TEXT;
  v_new_revision INTEGER;
  v_next_sort INTEGER;
  v_req_uuid UUID;
  v_deliv_req_source_id TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to review clarification proposals' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Proposal review decision must be approved or rejected' USING ERRCODE = '22023';
  END IF;

  IF p_proposal_ids IS NULL OR array_length(p_proposal_ids, 1) IS NULL OR array_length(p_proposal_ids, 1) > 50 THEN
    RAISE EXCEPTION 'Provide between 1 and 50 proposal identifiers' USING ERRCODE = '22023';
  END IF;

  SELECT ARRAY(SELECT DISTINCT unnest(p_proposal_ids)) INTO v_unique_ids;
  IF array_length(v_unique_ids, 1) <> array_length(p_proposal_ids, 1) THEN
    RAISE EXCEPTION 'Duplicate proposal identifiers are not permitted in a batch' USING ERRCODE = '22023';
  END IF;

  SELECT p.* INTO v_project
  FROM public.projects p
  WHERE p.id = p_project_id
    AND p.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found or access denied' USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*) INTO v_locked_count
  FROM public.requirement_change_proposals pr
  WHERE pr.id = ANY(v_unique_ids)
    AND pr.project_id = p_project_id;

  IF v_locked_count <> array_length(v_unique_ids, 1) THEN
    RAISE EXCEPTION 'One or more proposals were not found for this project' USING ERRCODE = '42501';
  END IF;

  v_new_revision := v_project.scope_revision;

  -- Lock and validate all proposals in deterministic order before applying any mutation
  FOR v_proposal IN
    SELECT pr.*
    FROM public.requirement_change_proposals pr
    WHERE pr.id = ANY(v_unique_ids)
      AND pr.project_id = p_project_id
    ORDER BY pr.created_at ASC, pr.id ASC
    FOR UPDATE
  LOOP
    IF v_proposal.review_status <> 'pending' THEN
      RAISE EXCEPTION 'Proposal % has already been resolved (%)', v_proposal.id, v_proposal.review_status
        USING ERRCODE = '22023';
    END IF;

    IF p_decision = 'approved' THEN
      IF v_proposal.base_scope_revision <> v_project.scope_revision THEN
        RAISE EXCEPTION 'STALE_PROPOSAL: Project scope revision (%) no longer matches proposal baseline (%)',
          v_project.scope_revision, v_proposal.base_scope_revision
          USING ERRCODE = '40001';
      END IF;

      IF v_proposal.target_type IN ('requirement', 'brief_field') THEN
        v_target_key := v_proposal.target_type || ':' || v_proposal.target_identifier;
        IF v_target_key = ANY(v_seen_targets) THEN
          RAISE EXCEPTION 'CONFLICTING_PROPOSALS: Multiple selected proposals modify %', v_target_key
            USING ERRCODE = '22023';
        END IF;
        v_seen_targets := array_append(v_seen_targets, v_target_key);
      END IF;
    END IF;
  END LOOP;

  IF p_decision = 'approved' THEN
    PERFORM set_config('reqwise.trusted_mutation', '1', true);

    FOR v_proposal IN
      SELECT pr.*
      FROM public.requirement_change_proposals pr
      WHERE pr.id = ANY(v_unique_ids)
        AND pr.project_id = p_project_id
      ORDER BY pr.created_at ASC, pr.id ASC
    LOOP
      IF v_proposal.target_type = 'requirement' THEN
        IF v_proposal.target_requirement_id IS NULL OR NOT EXISTS (
          SELECT 1 FROM public.requirements r
          WHERE r.id = v_proposal.target_requirement_id
            AND r.project_id = v_proposal.project_id
        ) THEN
          PERFORM set_config('reqwise.trusted_mutation', '0', true);
          RAISE EXCEPTION 'STALE_PROPOSAL: Target requirement no longer exists' USING ERRCODE = '40001';
        END IF;

        v_evidence_quote := NULLIF(trim(COALESCE(
          v_proposal.evidence_provenance->>'evidenceQuote',
          v_proposal.proposed_value->>'evidenceQuote',
          ''
        )), '');

        UPDATE public.requirements
        SET
          status = v_proposal.proposed_status,
          title = COALESCE(NULLIF(trim(v_proposal.proposed_value->>'title'), ''), title),
          description = COALESCE(NULLIF(trim(v_proposal.proposed_value->>'description'), ''), description),
          explanation = COALESCE(NULLIF(trim(v_proposal.proposed_value->>'explanation'), ''), explanation),
          provenance_type = 'clarification_answer',
          source_answer_id = v_proposal.source_answer_id,
          evidence_quote = v_evidence_quote,
          evidence_start = NULL,
          evidence_end = NULL,
          verification_status = 'verified',
          approved_at = NOW()
        WHERE id = v_proposal.target_requirement_id
          AND project_id = v_proposal.project_id;

      ELSIF v_proposal.target_type = 'brief_field' THEN
        v_field_key := v_proposal.target_identifier;
        IF v_field_key NOT IN (
          'projectOverview',
          'objective',
          'confirmedScope',
          'functionalRequirements',
          'designRequirements',
          'constraintsAndExclusions',
          'timeline',
          'responsibilities',
          'contentOwnership',
          'acceptanceCriteria',
          'openDecisions'
        ) THEN
          PERFORM set_config('reqwise.trusted_mutation', '0', true);
          RAISE EXCEPTION 'Invalid target brief field: %', v_field_key USING ERRCODE = '22023';
        END IF;

        IF NOT (v_proposal.proposed_value ? 'value') THEN
          PERFORM set_config('reqwise.trusted_mutation', '0', true);
          RAISE EXCEPTION 'Brief field proposal missing value payload' USING ERRCODE = '22023';
        END IF;

        UPDATE public.projects
        SET brief_json = jsonb_set(brief_json, ARRAY[v_field_key], v_proposal.proposed_value->'value', true)
        WHERE id = v_proposal.project_id;

      ELSIF v_proposal.target_type = 'deliverable' THEN
        IF COALESCE(v_proposal.proposed_value->>'action', 'add') = 'add' THEN
          SELECT COALESCE(MAX(sort_order), -1) + 1 INTO v_next_sort
          FROM public.deliverables
          WHERE project_id = v_proposal.project_id;

          v_req_uuid := v_proposal.target_requirement_id;
          v_deliv_req_source_id := NULLIF(trim(COALESCE(v_proposal.proposed_value->>'requirementId', '')), '');
          IF v_req_uuid IS NULL AND v_deliv_req_source_id IS NOT NULL AND v_deliv_req_source_id <> 'manual' THEN
            SELECT r.id INTO v_req_uuid
            FROM public.requirements r
            WHERE r.project_id = v_proposal.project_id
              AND r.source_requirement_id = v_deliv_req_source_id;
          END IF;

          INSERT INTO public.deliverables (
            project_id,
            requirement_id,
            title,
            is_completed,
            source_type,
            is_edited,
            sort_order
          )
          VALUES (
            v_proposal.project_id,
            v_req_uuid,
            trim(COALESCE(v_proposal.proposed_value->>'title', v_proposal.target_identifier)),
            false,
            'ai',
            false,
            v_next_sort
          );
        ELSE
          UPDATE public.deliverables
          SET
            title = COALESCE(NULLIF(trim(v_proposal.proposed_value->>'title'), ''), title),
            is_edited = true
          WHERE id = v_proposal.target_identifier::UUID
            AND project_id = v_proposal.project_id;

          IF NOT FOUND THEN
            PERFORM set_config('reqwise.trusted_mutation', '0', true);
            RAISE EXCEPTION 'STALE_PROPOSAL: Target deliverable no longer exists' USING ERRCODE = '40001';
          END IF;
        END IF;
      END IF;
    END LOOP;

    UPDATE public.projects
    SET scope_revision = scope_revision + 1
    WHERE id = p_project_id
    RETURNING scope_revision INTO v_new_revision;

    -- Keep unconflicted sibling pending proposals at the previous baseline safely reviewable
    -- while leaving conflicting proposals targeting the same fields stale at v_project.scope_revision.
    PERFORM set_config('reqwise.allow_proposal_rebase', '1', true);
    UPDATE public.requirement_change_proposals pr
    SET base_scope_revision = v_new_revision
    WHERE pr.project_id = p_project_id
      AND pr.review_status = 'pending'
      AND NOT (pr.id = ANY(v_unique_ids))
      AND pr.base_scope_revision = v_project.scope_revision
      AND NOT (
        pr.target_type IN ('requirement', 'brief_field')
        AND (pr.target_type || ':' || pr.target_identifier) = ANY(v_seen_targets)
      );
    PERFORM set_config('reqwise.allow_proposal_rebase', '0', true);
    PERFORM set_config('reqwise.trusted_mutation', '0', true);
  END IF;

  UPDATE public.requirement_change_proposals pr
  SET
    review_status = p_decision,
    reviewed_at = NOW(),
    reviewed_by = v_user_id
  WHERE pr.id = ANY(v_unique_ids)
    AND pr.project_id = p_project_id;

  RETURN QUERY
  SELECT pr.id AS proposal_id, pr.review_status, v_new_revision AS new_scope_revision
  FROM public.requirement_change_proposals pr
  WHERE pr.id = ANY(v_unique_ids)
    AND pr.project_id = p_project_id
  ORDER BY pr.created_at ASC, pr.id ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.review_requirement_change_proposals_batch(UUID, UUID[], TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_requirement_change_proposals_batch(UUID, UUID[], TEXT) TO authenticated, service_role;

-- 3. Update enforce_proposal_transitions so trusted internal rebasing of base_scope_revision
--    works only during review_requirement_change_proposals_batch / review_requirement_change_proposal.
CREATE OR REPLACE FUNCTION public.enforce_proposal_transitions()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_allow_rebase BOOLEAN := COALESCE(current_setting('reqwise.allow_proposal_rebase', true), '') = '1';
BEGIN
  IF NEW.id <> OLD.id
    OR NEW.project_id <> OLD.project_id
    OR NEW.session_id <> OLD.session_id
    OR NEW.source_answer_id <> OLD.source_answer_id
    OR NEW.target_type <> OLD.target_type
    OR NEW.target_identifier <> OLD.target_identifier
    OR NEW.target_requirement_id IS DISTINCT FROM OLD.target_requirement_id
    OR NEW.previous_value <> OLD.previous_value
    OR NEW.proposed_value <> OLD.proposed_value
    OR NEW.proposed_status IS DISTINCT FROM OLD.proposed_status
    OR NEW.evidence_provenance <> OLD.evidence_provenance
    OR NEW.explanation <> OLD.explanation
    OR NEW.created_at <> OLD.created_at
    OR (NEW.base_scope_revision <> OLD.base_scope_revision AND NOT v_allow_rebase)
  THEN
    RAISE EXCEPTION 'Proposal content and provenance cannot be edited' USING ERRCODE = '42501';
  END IF;

  IF OLD.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Proposal in terminal review status % cannot transition to %', OLD.review_status, NEW.review_status
      USING ERRCODE = '22023';
  END IF;

  IF NEW.review_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid proposal review status %', NEW.review_status USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Also keep single-proposal review_requirement_change_proposal delegating to the safe batch logic
CREATE OR REPLACE FUNCTION public.review_requirement_change_proposal(
  p_proposal_id UUID,
  p_decision TEXT
)
RETURNS TABLE (
  proposal_id UUID,
  review_status TEXT,
  new_scope_revision INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project_id UUID;
BEGIN
  SELECT pr.project_id INTO v_project_id
  FROM public.requirement_change_proposals pr
  WHERE pr.id = p_proposal_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Requirement change proposal not found' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT * FROM public.review_requirement_change_proposals_batch(
    v_project_id,
    ARRAY[p_proposal_id],
    p_decision
  );
END;
$$;
