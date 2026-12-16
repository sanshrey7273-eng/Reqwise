-- Phase 11.2 Security Hardening: Protect projects.scope_revision and requirements provenance/approval
-- against direct PostgREST / authenticated table updates outside transactional RPCs.
-- Target: isolated development database (Reqwise-Round3-Dev, fjafzenwowdlofkzqiiu).

-- 1. Extend protect_project_immutables() to guard scope_revision outside trusted RPCs
CREATE OR REPLACE FUNCTION public.protect_project_immutables()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Project ownership cannot be modified' USING ERRCODE = '42501';
  END IF;
  IF NEW.original_request IS DISTINCT FROM OLD.original_request THEN
    RAISE EXCEPTION 'original_request is immutable after project creation' USING ERRCODE = '42501';
  END IF;
  IF NEW.original_analysis IS DISTINCT FROM OLD.original_analysis THEN
    RAISE EXCEPTION 'original_analysis is immutable after project creation' USING ERRCODE = '42501';
  END IF;
  IF NEW.scope_revision IS DISTINCT FROM OLD.scope_revision
    AND COALESCE(current_setting('reqwise.trusted_mutation', true), '') <> '1'
  THEN
    RAISE EXCEPTION 'scope_revision can only be modified by transactional server operations'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Extend validate_requirement_provenance() to block direct authenticated tampering with provenance/approval
CREATE OR REPLACE FUNCTION public.validate_requirement_provenance()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_answer_status TEXT;
  v_answer_text TEXT;
  v_trusted BOOLEAN := COALESCE(current_setting('reqwise.trusted_mutation', true), '') = '1';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user = 'authenticated' AND NOT v_trusted THEN
      IF NEW.provenance_type <> 'original_request'
        OR NEW.source_answer_id IS NOT NULL
        OR NEW.approved_at IS NOT NULL
      THEN
        RAISE EXCEPTION 'Protected requirement provenance fields cannot be set directly by authenticated table writes'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF current_user = 'authenticated' AND NOT v_trusted THEN
      IF NEW.provenance_type IS DISTINCT FROM OLD.provenance_type
        OR NEW.source_answer_id IS DISTINCT FROM OLD.source_answer_id
        OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
        OR NEW.status IS DISTINCT FROM OLD.status
      THEN
        RAISE EXCEPTION 'Protected requirement provenance and status cannot be modified directly outside approval RPC'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF NEW.provenance_type = 'clarification_answer' THEN
    SELECT a.answer_status, a.answer_text
    INTO v_answer_status, v_answer_text
    FROM public.clarification_answers a
    WHERE a.id = NEW.source_answer_id
      AND a.project_id = NEW.project_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Answer-derived requirement must reference a valid answer in the same project'
        USING ERRCODE = '23503';
    END IF;

    IF v_answer_status <> 'answered' OR v_answer_text IS NULL THEN
      RAISE EXCEPTION 'Answer-derived requirement must reference an answered clarification reply'
        USING ERRCODE = '22023';
    END IF;

    IF NEW.evidence_quote IS NULL OR position(NEW.evidence_quote in v_answer_text) = 0 THEN
      RAISE EXCEPTION 'Answer-derived requirement evidence_quote must match text in the referenced answer'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Update save_project_analysis to set reqwise.trusted_mutation = '1' during scope_revision increment
CREATE OR REPLACE FUNCTION public.save_project_analysis(
  p_project_id UUID,
  p_title TEXT,
  p_original_request TEXT,
  p_original_analysis JSONB,
  p_brief_json JSONB,
  p_requirements JSONB,
  p_deliverables JSONB,
  p_questions JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_project_id UUID;
  v_req JSONB;
  v_deliv JSONB;
  v_q JSONB;
  v_idx INTEGER;
  v_req_uuid UUID;
  v_source_req_id TEXT;
  v_source_type TEXT;
  v_stable_q_id TEXT;
  v_keep_q_ids TEXT[] := '{}';
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to save project' USING ERRCODE = '42501';
  END IF;

  IF p_title IS NULL OR char_length(trim(p_title)) = 0 OR char_length(trim(p_title)) > 120 THEN
    RAISE EXCEPTION 'Project title must be between 1 and 120 characters' USING ERRCODE = '22023';
  END IF;

  IF p_original_analysis IS NULL OR jsonb_typeof(p_original_analysis) <> 'object' THEN
    RAISE EXCEPTION 'original_analysis must be a JSON object' USING ERRCODE = '22023';
  END IF;

  IF p_brief_json IS NULL OR jsonb_typeof(p_brief_json) <> 'object' THEN
    RAISE EXCEPTION 'brief_json must be a JSON object' USING ERRCODE = '22023';
  END IF;

  IF p_deliverables IS NULL OR jsonb_typeof(p_deliverables) <> 'array' THEN
    RAISE EXCEPTION 'deliverables must be a JSON array' USING ERRCODE = '22023';
  END IF;

  IF p_questions IS NULL OR jsonb_typeof(p_questions) <> 'array' THEN
    RAISE EXCEPTION 'questions must be a JSON array' USING ERRCODE = '22023';
  END IF;

  IF p_project_id IS NULL THEN
    IF p_original_request IS NULL OR char_length(p_original_request) = 0 OR char_length(p_original_request) > 8000 THEN
      RAISE EXCEPTION 'original_request must be between 1 and 8000 characters' USING ERRCODE = '22023';
    END IF;

    IF p_requirements IS NULL OR jsonb_typeof(p_requirements) <> 'array' THEN
      RAISE EXCEPTION 'requirements must be a JSON array' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.projects (
      user_id,
      title,
      original_request,
      original_analysis,
      brief_json
    )
    VALUES (
      v_user_id,
      trim(p_title),
      p_original_request,
      p_original_analysis,
      p_brief_json
    )
    RETURNING id INTO v_project_id;

    v_idx := 0;
    FOR v_req IN SELECT * FROM jsonb_array_elements(p_requirements)
    LOOP
      INSERT INTO public.requirements (
        project_id,
        source_requirement_id,
        category,
        title,
        description,
        status,
        evidence_quote,
        evidence_start,
        evidence_end,
        verification_status,
        explanation,
        sort_order,
        provenance_type
      )
      VALUES (
        v_project_id,
        v_req->>'id',
        v_req->>'category',
        v_req->>'title',
        v_req->>'description',
        v_req->>'status',
        NULLIF(v_req->>'evidenceQuote', ''),
        CASE WHEN v_req ? 'evidenceStart' AND jsonb_typeof(v_req->'evidenceStart') = 'number'
          THEN (v_req->>'evidenceStart')::INTEGER ELSE NULL END,
        CASE WHEN v_req ? 'evidenceEnd' AND jsonb_typeof(v_req->'evidenceEnd') = 'number'
          THEN (v_req->>'evidenceEnd')::INTEGER ELSE NULL END,
        v_req->>'verificationStatus',
        v_req->>'explanation',
        v_idx,
        'original_request'
      );
      v_idx := v_idx + 1;
    END LOOP;
  ELSE
    SELECT id INTO v_project_id
    FROM public.projects
    WHERE id = p_project_id AND user_id = v_user_id;

    IF v_project_id IS NULL THEN
      RAISE EXCEPTION 'Project not found or access denied' USING ERRCODE = '42501';
    END IF;

    PERFORM set_config('reqwise.trusted_mutation', '1', true);
    UPDATE public.projects
    SET
      title = trim(p_title),
      brief_json = p_brief_json,
      scope_revision = scope_revision + 1
    WHERE id = v_project_id AND user_id = v_user_id;
    PERFORM set_config('reqwise.trusted_mutation', '0', true);

    DELETE FROM public.deliverables WHERE project_id = v_project_id;
  END IF;

  -- Deliverables linked to project requirements (or NULL for manual items)
  v_idx := 0;
  FOR v_deliv IN SELECT * FROM jsonb_array_elements(p_deliverables)
  LOOP
    v_source_type := COALESCE(NULLIF(v_deliv->>'source', ''), 'ai');
    v_source_req_id := NULLIF(v_deliv->>'requirementId', '');
    v_req_uuid := NULL;

    IF v_source_type = 'ai' AND v_source_req_id IS NOT NULL AND v_source_req_id <> 'manual' THEN
      SELECT r.id INTO v_req_uuid
      FROM public.requirements r
      WHERE r.project_id = v_project_id
        AND r.source_requirement_id = v_source_req_id;

      IF v_req_uuid IS NULL THEN
        RAISE EXCEPTION 'Invalid requirement reference in deliverable: %', v_source_req_id USING ERRCODE = '23503';
      END IF;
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
      v_project_id,
      v_req_uuid,
      v_deliv->>'title',
      COALESCE((v_deliv->>'isCompleted')::BOOLEAN, false),
      v_source_type,
      COALESCE((v_deliv->>'isEdited')::BOOLEAN, false),
      v_idx
    );
    v_idx := v_idx + 1;
  END LOOP;

  -- Upsert clarification questions using stable_question_id so DB UUIDs remain stable across saves
  FOR v_q IN SELECT * FROM jsonb_array_elements(p_questions)
  LOOP
    v_stable_q_id := COALESCE(NULLIF(trim(v_q->>'stableQuestionId'), ''), NULLIF(trim(v_q->>'id'), ''));
    IF v_stable_q_id IS NULL OR char_length(v_stable_q_id) > 80 THEN
      RAISE EXCEPTION 'Invalid or missing stable question identifier' USING ERRCODE = '22023';
    END IF;

    IF v_stable_q_id = ANY(v_keep_q_ids) THEN
      RAISE EXCEPTION 'Duplicate stable question identifier in payload: %', v_stable_q_id USING ERRCODE = '22023';
    END IF;

    v_keep_q_ids := array_append(v_keep_q_ids, v_stable_q_id);
  END LOOP;

  IF p_project_id IS NOT NULL THEN
    IF array_length(v_keep_q_ids, 1) IS NULL THEN
      DELETE FROM public.clarification_questions WHERE project_id = v_project_id;
    ELSE
      DELETE FROM public.clarification_questions
      WHERE project_id = v_project_id
        AND NOT (stable_question_id = ANY(v_keep_q_ids));
    END IF;
  END IF;

  v_idx := 0;
  FOR v_q IN SELECT * FROM jsonb_array_elements(p_questions)
  LOOP
    v_stable_q_id := COALESCE(NULLIF(trim(v_q->>'stableQuestionId'), ''), NULLIF(trim(v_q->>'id'), ''));
    v_source_type := COALESCE(NULLIF(v_q->>'source', ''), 'ai');
    v_source_req_id := NULLIF(v_q->>'requirementId', '');
    v_req_uuid := NULL;

    IF v_source_type = 'ai' AND v_source_req_id IS NOT NULL AND v_source_req_id <> 'manual' THEN
      SELECT r.id INTO v_req_uuid
      FROM public.requirements r
      WHERE r.project_id = v_project_id
        AND r.source_requirement_id = v_source_req_id;

      IF v_req_uuid IS NULL THEN
        RAISE EXCEPTION 'Invalid requirement reference in question: %', v_source_req_id USING ERRCODE = '23503';
      END IF;
    END IF;

    INSERT INTO public.clarification_questions (
      project_id,
      requirement_id,
      stable_question_id,
      question,
      priority,
      reason,
      source_type,
      is_edited,
      sort_order
    )
    VALUES (
      v_project_id,
      v_req_uuid,
      v_stable_q_id,
      v_q->>'question',
      v_q->>'priority',
      COALESCE(v_q->>'reason', ''),
      v_source_type,
      COALESCE((v_q->>'isEdited')::BOOLEAN, false),
      v_idx
    )
    ON CONFLICT (project_id, stable_question_id)
    DO UPDATE SET
      requirement_id = EXCLUDED.requirement_id,
      question = EXCLUDED.question,
      priority = EXCLUDED.priority,
      reason = EXCLUDED.reason,
      source_type = EXCLUDED.source_type,
      is_edited = EXCLUDED.is_edited,
      sort_order = EXCLUDED.sort_order;

    v_idx := v_idx + 1;
  END LOOP;

  RETURN v_project_id;
END;
$$;

-- 4. Update review_requirement_change_proposal to set reqwise.trusted_mutation = '1' cleanly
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
  v_user_id UUID := auth.uid();
  v_proposal RECORD;
  v_project RECORD;
  v_evidence_quote TEXT;
  v_field_key TEXT;
  v_new_revision INTEGER;
  v_next_sort INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to review clarification proposals' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Proposal review decision must be approved or rejected' USING ERRCODE = '22023';
  END IF;

  SELECT pr.* INTO v_proposal
  FROM public.requirement_change_proposals pr
  WHERE pr.id = p_proposal_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Requirement change proposal not found' USING ERRCODE = '42501';
  END IF;

  SELECT p.* INTO v_project
  FROM public.projects p
  WHERE p.id = v_proposal.project_id
    AND p.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Access denied for proposal project' USING ERRCODE = '42501';
  END IF;

  IF v_proposal.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Proposal has already been resolved (%)', v_proposal.review_status USING ERRCODE = '22023';
  END IF;

  v_new_revision := v_project.scope_revision;

  IF p_decision = 'approved' THEN
    IF v_project.scope_revision <> v_proposal.base_scope_revision THEN
      RAISE EXCEPTION 'STALE_PROPOSAL: Project scope revision (%) no longer matches proposal baseline (%)',
        v_project.scope_revision, v_proposal.base_scope_revision
        USING ERRCODE = '40001';
    END IF;

    PERFORM set_config('reqwise.trusted_mutation', '1', true);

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
          v_proposal.target_requirement_id,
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

    UPDATE public.projects
    SET scope_revision = scope_revision + 1
    WHERE id = v_proposal.project_id
    RETURNING scope_revision INTO v_new_revision;

    PERFORM set_config('reqwise.trusted_mutation', '0', true);
  END IF;

  UPDATE public.requirement_change_proposals
  SET
    review_status = p_decision,
    reviewed_at = NOW(),
    reviewed_by = v_user_id
  WHERE id = v_proposal.id;

  proposal_id := v_proposal.id;
  review_status := p_decision;
  new_scope_revision := v_new_revision;
  RETURN NEXT;
END;
$$;
