-- Phase 13.5: Contradiction Metadata, Atomic Resolution Sync, Question Linking & Reanalysis Reconciliation
-- Purely additive on top of Phase 13.1 (202612160006). Preserves all existing Round 2, Phase 11, Phase 12, and Phase 13.1 behavior.
--
-- Rollback guide (reverse dependency order):
--   DROP FUNCTION IF EXISTS public.sync_project_contradictions_after_reanalysis(UUID, INTEGER, JSONB);
--   DROP FUNCTION IF EXISTS public.link_contradiction_clarification_question(UUID, INTEGER, TEXT, TEXT, TEXT, TEXT);
--   DROP FUNCTION IF EXISTS public.resolve_project_contradiction_atomic(UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB);
--   ALTER TABLE public.requirement_contradictions DROP CONSTRAINT IF EXISTS chk_contradictions_metadata_object;
--   ALTER TABLE public.requirement_contradictions DROP COLUMN IF EXISTS metadata;

-- 1. Optional metadata JSONB for preserving conflict subtype, severity rationale, impact summary & linked question ID
ALTER TABLE public.requirement_contradictions
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT NULL;

ALTER TABLE public.requirement_contradictions
  DROP CONSTRAINT IF EXISTS chk_contradictions_metadata_object;

ALTER TABLE public.requirement_contradictions
  ADD CONSTRAINT chk_contradictions_metadata_object CHECK (
    metadata IS NULL OR jsonb_typeof(metadata) = 'object'
  );

-- 2. Keep enforce_contradiction_transitions updated to permit trusted metadata link updates & FK nullification cleanly
CREATE OR REPLACE FUNCTION public.enforce_contradiction_transitions()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_trusted BOOLEAN := COALESCE(current_setting('reqwise.trusted_mutation', true), '') = '1';
  v_only_fk_nullified BOOLEAN;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user = 'authenticated' AND NOT v_trusted THEN
      RAISE EXCEPTION 'Contradictions can only be recorded by transactional server operations'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  v_only_fk_nullified := (
    NEW.id = OLD.id
    AND NEW.project_id = OLD.project_id
    AND NEW.affected_requirement_id IS NULL
    AND OLD.affected_requirement_id IS NOT NULL
    AND NEW.affected_source_requirement_id IS NOT DISTINCT FROM OLD.affected_source_requirement_id
    AND NEW.category = OLD.category
    AND NEW.title = OLD.title
    AND NEW.explanation = OLD.explanation
    AND NEW.severity = OLD.severity
    AND NEW.detection_method = OLD.detection_method
    AND NEW.detected_at = OLD.detected_at
    AND NEW.detected_scope_revision = OLD.detected_scope_revision
    AND NEW.dedupe_key = OLD.dedupe_key
    AND NEW.resolution_status = OLD.resolution_status
    AND NEW.resolution_action IS NOT DISTINCT FROM OLD.resolution_action
    AND NEW.resolution_explanation IS NOT DISTINCT FROM OLD.resolution_explanation
    AND NEW.resolution_value IS NOT DISTINCT FROM OLD.resolution_value
    AND NEW.resolved_at IS NOT DISTINCT FROM OLD.resolved_at
    AND NEW.resolved_by IS NOT DISTINCT FROM OLD.resolved_by
    AND NEW.metadata IS NOT DISTINCT FROM OLD.metadata
    AND NEW.created_at = OLD.created_at
  );

  IF v_only_fk_nullified THEN
    RETURN NEW;
  END IF;

  IF current_user = 'authenticated' AND NOT v_trusted THEN
    RAISE EXCEPTION 'Contradiction lifecycle transitions must occur via transactional resolution RPC'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.project_id IS DISTINCT FROM OLD.project_id
    OR NEW.category IS DISTINCT FROM OLD.category
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.explanation IS DISTINCT FROM OLD.explanation
    OR NEW.severity IS DISTINCT FROM OLD.severity
    OR NEW.detection_method IS DISTINCT FROM OLD.detection_method
    OR NEW.detected_at IS DISTINCT FROM OLD.detected_at
    OR NEW.detected_scope_revision IS DISTINCT FROM OLD.detected_scope_revision
    OR NEW.dedupe_key IS DISTINCT FROM OLD.dedupe_key
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'Immutable contradiction detection metadata cannot be modified'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.resolution_status <> 'open' THEN
    RAISE EXCEPTION 'Contradiction in terminal status % cannot transition to %',
      OLD.resolution_status, NEW.resolution_status
      USING ERRCODE = '22023';
  END IF;

  -- Allow trusted metadata/linkedQuestion attachment while remaining open OR valid transition out of open
  IF NEW.resolution_status NOT IN ('open', 'resolved', 'dismissed', 'superseded') THEN
    RAISE EXCEPTION 'Invalid target contradiction status % from open', NEW.resolution_status
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Update stage_requirement_contradictions to persist optional presentation metadata & preserve dedupe history
CREATE OR REPLACE FUNCTION public.stage_requirement_contradictions(
  p_project_id UUID,
  p_expected_scope_revision INTEGER,
  p_contradictions JSONB
)
RETURNS TABLE (
  contradiction_id UUID,
  dedupe_key TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_project RECORD;
  v_item JSONB;
  v_ev JSONB;
  v_affected_req_uuid UUID;
  v_affected_source_req_id TEXT;
  v_dedupe_key TEXT;
  v_new_contradiction_id UUID;
  v_ev_idx INTEGER;
  v_rel_req_uuid UUID;
  v_rel_source_req_id TEXT;
  v_metadata JSONB;
BEGIN
  IF v_jwt_role <> 'service_role' THEN
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required to stage requirement contradictions' USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT p.* INTO v_project
  FROM public.projects p
  WHERE p.id = p_project_id
    AND (v_jwt_role = 'service_role' OR p.user_id = v_user_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found or access denied' USING ERRCODE = '42501';
  END IF;

  IF p_expected_scope_revision IS NULL OR v_project.scope_revision <> p_expected_scope_revision THEN
    RAISE EXCEPTION 'STALE_SCOPE_REVISION: Project scope revision (%) changed before contradictions could be recorded (%)',
      v_project.scope_revision, p_expected_scope_revision
      USING ERRCODE = '40001';
  END IF;

  IF p_contradictions IS NULL OR jsonb_typeof(p_contradictions) <> 'array' THEN
    RAISE EXCEPTION 'contradictions must be a JSON array' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('reqwise.trusted_mutation', '1', true);

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_contradictions)
  LOOP
    v_dedupe_key := NULLIF(trim(COALESCE(v_item->>'dedupeKey', '')), '');
    IF v_dedupe_key IS NULL THEN
      RAISE EXCEPTION 'Each contradiction requires a non-empty dedupeKey' USING ERRCODE = '22023';
    END IF;

    SELECT rc.id INTO v_new_contradiction_id
    FROM public.requirement_contradictions rc
    WHERE rc.project_id = p_project_id
      AND rc.dedupe_key = v_dedupe_key;

    IF FOUND THEN
      CONTINUE;
    END IF;

    v_affected_source_req_id := NULLIF(trim(COALESCE(v_item->>'affectedSourceRequirementId', '')), '');
    v_affected_req_uuid := NULL;
    IF v_affected_source_req_id IS NOT NULL THEN
      SELECT r.id INTO v_affected_req_uuid
      FROM public.requirements r
      WHERE r.project_id = p_project_id
        AND r.source_requirement_id = v_affected_source_req_id;
    END IF;

    IF NOT (v_item ? 'evidence' AND jsonb_typeof(v_item->'evidence') = 'array' AND jsonb_array_length(v_item->'evidence') >= 2) THEN
      RAISE EXCEPTION 'Each contradiction must reference at least two conflicting evidence items'
        USING ERRCODE = '22023';
    END IF;

    v_metadata := CASE
      WHEN v_item ? 'metadata' AND jsonb_typeof(v_item->'metadata') = 'object'
        THEN v_item->'metadata'
      ELSE NULL
    END;

    INSERT INTO public.requirement_contradictions (
      project_id,
      affected_requirement_id,
      affected_source_requirement_id,
      category,
      title,
      explanation,
      severity,
      detection_method,
      detected_scope_revision,
      dedupe_key,
      resolution_status,
      metadata
    )
    VALUES (
      p_project_id,
      v_affected_req_uuid,
      v_affected_source_req_id,
      v_item->>'category',
      trim(v_item->>'title'),
      trim(v_item->>'explanation'),
      v_item->>'severity',
      v_item->>'detectionMethod',
      v_project.scope_revision,
      v_dedupe_key,
      'open',
      v_metadata
    )
    RETURNING id INTO v_new_contradiction_id;

    v_ev_idx := 0;
    FOR v_ev IN SELECT * FROM jsonb_array_elements(v_item->'evidence')
    LOOP
      v_rel_source_req_id := NULLIF(trim(COALESCE(v_ev->>'relevantSourceRequirementId', '')), '');
      v_rel_req_uuid := NULL;
      IF v_rel_source_req_id IS NOT NULL THEN
        SELECT r.id INTO v_rel_req_uuid
        FROM public.requirements r
        WHERE r.project_id = p_project_id
          AND r.source_requirement_id = v_rel_source_req_id;
      END IF;

      INSERT INTO public.contradiction_evidence (
        project_id,
        contradiction_id,
        role,
        source_type,
        message_id,
        answer_id,
        requirement_evidence_id,
        relevant_requirement_id,
        relevant_source_requirement_id,
        source_sequence,
        source_label,
        evidence_quote,
        evidence_start,
        evidence_end,
        sort_order
      )
      VALUES (
        p_project_id,
        v_new_contradiction_id,
        v_ev->>'role',
        COALESCE(NULLIF(trim(v_ev->>'sourceType'), ''), 'client_message'),
        NULLIF(trim(COALESCE(v_ev->>'messageId', '')), '')::UUID,
        NULLIF(trim(COALESCE(v_ev->>'answerId', '')), '')::UUID,
        NULLIF(trim(COALESCE(v_ev->>'requirementEvidenceId', '')), '')::UUID,
        v_rel_req_uuid,
        v_rel_source_req_id,
        CASE WHEN v_ev ? 'sourceSequence' AND jsonb_typeof(v_ev->'sourceSequence') = 'number'
          THEN (v_ev->>'sourceSequence')::INTEGER ELSE NULL END,
        trim(v_ev->>'sourceLabel'),
        v_ev->>'evidenceQuote',
        CASE WHEN v_ev ? 'evidenceStart' AND jsonb_typeof(v_ev->'evidenceStart') = 'number'
          THEN (v_ev->>'evidenceStart')::INTEGER ELSE NULL END,
        CASE WHEN v_ev ? 'evidenceEnd' AND jsonb_typeof(v_ev->'evidenceEnd') = 'number'
          THEN (v_ev->>'evidenceEnd')::INTEGER ELSE NULL END,
        v_ev_idx
      );
      v_ev_idx := v_ev_idx + 1;
    END LOOP;

    contradiction_id := v_new_contradiction_id;
    dedupe_key := v_dedupe_key;
    RETURN NEXT;
  END LOOP;

  PERFORM set_config('reqwise.trusted_mutation', '0', true);
END;
$$;

-- 4. Transactional Atomic Conflict Resolution & Full Workspace Sync RPC
CREATE OR REPLACE FUNCTION public.resolve_project_contradiction_atomic(
  p_contradiction_id UUID,
  p_expected_scope_revision INTEGER,
  p_resolution_status TEXT,
  p_resolution_action TEXT,
  p_resolution_explanation TEXT DEFAULT NULL,
  p_resolution_value JSONB DEFAULT NULL,
  p_brief_json JSONB DEFAULT NULL,
  p_requirements JSONB DEFAULT NULL,
  p_deliverables JSONB DEFAULT NULL,
  p_questions JSONB DEFAULT NULL
)
RETURNS TABLE (
  contradiction_id UUID,
  resolution_status TEXT,
  resolved_at TIMESTAMPTZ,
  new_scope_revision INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_contradiction RECORD;
  v_project RECORD;
  v_resolved_at TIMESTAMPTZ := now();
  v_req JSONB;
  v_deliv JSONB;
  v_q JSONB;
  v_ev JSONB;
  v_idx INTEGER;
  v_ev_idx INTEGER;
  v_source_req_id TEXT;
  v_keep_source_req_ids TEXT[] := '{}';
  v_req_uuid UUID;
  v_affected_req_uuid UUID;
  v_primary_msg_uuid UUID;
  v_provenance TEXT;
  v_source_answer_uuid UUID;
  v_source_type TEXT;
  v_stable_q_id TEXT;
  v_keep_q_ids TEXT[] := '{}';
  v_new_revision INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to resolve contradiction' USING ERRCODE = '42501';
  END IF;

  IF p_resolution_status NOT IN ('resolved', 'dismissed') THEN
    RAISE EXCEPTION 'Resolution status must be resolved or dismissed' USING ERRCODE = '22023';
  END IF;

  SELECT rc.* INTO v_contradiction
  FROM public.requirement_contradictions rc
  WHERE rc.id = p_contradiction_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Requirement contradiction not found' USING ERRCODE = '42501';
  END IF;

  -- Lock project first in canonical order to prevent concurrent revision deadlocks
  SELECT p.* INTO v_project
  FROM public.projects p
  WHERE p.id = v_contradiction.project_id
    AND p.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Access denied for contradiction project' USING ERRCODE = '42501';
  END IF;

  SELECT rc.* INTO v_contradiction
  FROM public.requirement_contradictions rc
  WHERE rc.id = p_contradiction_id
    AND rc.project_id = v_project.id
  FOR UPDATE;

  IF p_expected_scope_revision IS NULL OR v_project.scope_revision <> p_expected_scope_revision THEN
    RAISE EXCEPTION 'STALE_SCOPE_REVISION: Project scope revision (%) changed before resolution (%)',
      v_project.scope_revision, p_expected_scope_revision
      USING ERRCODE = '40001';
  END IF;

  IF v_contradiction.resolution_status <> 'open' THEN
    RAISE EXCEPTION 'CONFLICT_ALREADY_RESOLVED: Contradiction is already %', v_contradiction.resolution_status
      USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('reqwise.trusted_mutation', '1', true);

  IF p_resolution_status = 'resolved'
    AND p_brief_json IS NOT NULL
    AND p_requirements IS NOT NULL
    AND p_deliverables IS NOT NULL
    AND p_questions IS NOT NULL
  THEN
    IF jsonb_typeof(p_brief_json) <> 'object'
      OR jsonb_typeof(p_requirements) <> 'array'
      OR jsonb_typeof(p_deliverables) <> 'array'
      OR jsonb_typeof(p_questions) <> 'array'
    THEN
      RAISE EXCEPTION 'Invalid synchronized workspace payload shape' USING ERRCODE = '22023';
    END IF;

    -- Collect surviving requirement source IDs
    FOR v_req IN SELECT * FROM jsonb_array_elements(p_requirements)
    LOOP
      v_source_req_id := NULLIF(trim(COALESCE(v_req->>'id', '')), '');
      IF v_source_req_id IS NOT NULL THEN
        v_keep_source_req_ids := array_append(v_keep_source_req_ids, v_source_req_id);
      END IF;
    END LOOP;

    -- Remove superseded requirements cleanly (FK ON DELETE SET NULL on contradictions/proposals preserves audit records)
    IF array_length(v_keep_source_req_ids, 1) IS NULL THEN
      DELETE FROM public.requirements WHERE project_id = v_project.id;
    ELSE
      DELETE FROM public.requirements
      WHERE project_id = v_project.id
        AND NOT (source_requirement_id = ANY(v_keep_source_req_ids));
    END IF;

    -- Rebuild non-answer evidence links cleanly for surviving requirements
    DELETE FROM public.requirement_evidence WHERE project_id = v_project.id;

    v_idx := 0;
    FOR v_req IN SELECT * FROM jsonb_array_elements(p_requirements)
    LOOP
      v_source_req_id := v_req->>'id';
      v_provenance := COALESCE(NULLIF(trim(COALESCE(v_req->>'provenanceType', '')), ''), 'original_request');
      v_source_answer_uuid := NULLIF(trim(COALESCE(v_req->>'sourceAnswerId', '')), '')::UUID;
      v_primary_msg_uuid := NULLIF(trim(COALESCE(v_req->>'sourceMessageId', '')), '')::UUID;

      IF v_primary_msg_uuid IS NULL
        AND v_req ? 'evidenceReferences'
        AND jsonb_typeof(v_req->'evidenceReferences') = 'array'
        AND jsonb_array_length(v_req->'evidenceReferences') > 0
      THEN
        v_primary_msg_uuid := NULLIF(trim(COALESCE(v_req->'evidenceReferences'->0->>'messageId', '')), '')::UUID;
      END IF;

      IF v_provenance IN ('original_request', 'client_message')
        AND v_req->>'status' IN ('confirmed', 'unclear')
        AND v_primary_msg_uuid IS NULL
      THEN
        SELECT cm.id INTO v_primary_msg_uuid
        FROM public.client_messages cm
        WHERE cm.project_id = v_project.id AND cm.sequence_number = 1;
      END IF;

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
        provenance_type,
        source_answer_id,
        source_message_id,
        approved_at
      )
      VALUES (
        v_project.id,
        v_source_req_id,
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
        v_provenance,
        CASE WHEN v_provenance = 'clarification_answer' THEN v_source_answer_uuid ELSE NULL END,
        CASE WHEN v_provenance IN ('original_request', 'client_message') THEN v_primary_msg_uuid ELSE NULL END,
        CASE WHEN v_req ? 'approvedAt' AND v_req->>'approvedAt' IS NOT NULL AND v_req->>'approvedAt' <> ''
          THEN (v_req->>'approvedAt')::TIMESTAMPTZ ELSE NULL END
      )
      ON CONFLICT (project_id, source_requirement_id)
      DO UPDATE SET
        category = EXCLUDED.category,
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        status = EXCLUDED.status,
        evidence_quote = EXCLUDED.evidence_quote,
        evidence_start = EXCLUDED.evidence_start,
        evidence_end = EXCLUDED.evidence_end,
        verification_status = EXCLUDED.verification_status,
        explanation = EXCLUDED.explanation,
        sort_order = EXCLUDED.sort_order,
        provenance_type = EXCLUDED.provenance_type,
        source_answer_id = EXCLUDED.source_answer_id,
        source_message_id = EXCLUDED.source_message_id,
        approved_at = EXCLUDED.approved_at
      RETURNING id INTO v_req_uuid;

      IF v_provenance IN ('original_request', 'client_message')
        AND v_req->>'status' IN ('confirmed', 'unclear')
        AND v_req ? 'evidenceReferences'
        AND jsonb_typeof(v_req->'evidenceReferences') = 'array'
      THEN
        v_ev_idx := 0;
        FOR v_ev IN SELECT * FROM jsonb_array_elements(v_req->'evidenceReferences')
        LOOP
          INSERT INTO public.requirement_evidence (
            project_id, requirement_id, message_id, evidence_quote, evidence_start, evidence_end, sort_order
          )
          VALUES (
            v_project.id,
            v_req_uuid,
            (v_ev->>'messageId')::UUID,
            v_ev->>'evidenceQuote',
            (v_ev->>'evidenceStart')::INTEGER,
            (v_ev->>'evidenceEnd')::INTEGER,
            v_ev_idx
          )
          ON CONFLICT (requirement_id, message_id, evidence_start, evidence_end) DO NOTHING;
          v_ev_idx := v_ev_idx + 1;
        END LOOP;
      END IF;

      v_idx := v_idx + 1;
    END LOOP;

    -- Rebuild deliverables cleanly
    DELETE FROM public.deliverables WHERE project_id = v_project.id;
    v_idx := 0;
    FOR v_deliv IN SELECT * FROM jsonb_array_elements(p_deliverables)
    LOOP
      v_source_type := COALESCE(NULLIF(v_deliv->>'source', ''), 'ai');
      v_source_req_id := NULLIF(v_deliv->>'requirementId', '');
      v_req_uuid := NULL;

      IF v_source_type = 'ai' AND v_source_req_id IS NOT NULL AND v_source_req_id <> 'manual' THEN
        SELECT r.id INTO v_req_uuid
        FROM public.requirements r
        WHERE r.project_id = v_project.id
          AND r.source_requirement_id = v_source_req_id;
      END IF;

      INSERT INTO public.deliverables (
        project_id, requirement_id, title, is_completed, source_type, is_edited, sort_order
      )
      VALUES (
        v_project.id,
        v_req_uuid,
        v_deliv->>'title',
        COALESCE((v_deliv->>'isCompleted')::BOOLEAN, false),
        v_source_type,
        COALESCE((v_deliv->>'isEdited')::BOOLEAN, false),
        v_idx
      );
      v_idx := v_idx + 1;
    END LOOP;

    -- Sync questions while preserving stable_question_id mappings for clarification links
    FOR v_q IN SELECT * FROM jsonb_array_elements(p_questions)
    LOOP
      v_stable_q_id := COALESCE(NULLIF(trim(v_q->>'stableQuestionId'), ''), NULLIF(trim(v_q->>'id'), ''));
      IF v_stable_q_id IS NOT NULL AND char_length(v_stable_q_id) <= 80 THEN
        v_keep_q_ids := array_append(v_keep_q_ids, v_stable_q_id);
      END IF;
    END LOOP;

    IF array_length(v_keep_q_ids, 1) IS NULL THEN
      DELETE FROM public.clarification_questions WHERE project_id = v_project.id;
    ELSE
      DELETE FROM public.clarification_questions
      WHERE project_id = v_project.id
        AND NOT (stable_question_id = ANY(v_keep_q_ids));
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
        WHERE r.project_id = v_project.id
          AND r.source_requirement_id = v_source_req_id;
      END IF;

      INSERT INTO public.clarification_questions (
        project_id, requirement_id, stable_question_id, question, priority, reason, source_type, is_edited, sort_order
      )
      VALUES (
        v_project.id,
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
        sort_order = EXCLUDED.sort_order,
        updated_at = NOW();

      v_idx := v_idx + 1;
    END LOOP;

    UPDATE public.projects
    SET brief_json = p_brief_json
    WHERE id = v_project.id AND user_id = v_user_id;
  END IF;

  -- Link updated requirement UUID cleanly if affectedRequirementId present in resolution_value
  v_affected_req_uuid := v_contradiction.affected_requirement_id;
  IF p_resolution_value ? 'affectedRequirementId' AND NULLIF(trim(p_resolution_value->>'affectedRequirementId'), '') IS NOT NULL THEN
    SELECT r.id INTO v_affected_req_uuid
    FROM public.requirements r
    WHERE r.project_id = v_project.id
      AND r.source_requirement_id = (p_resolution_value->>'affectedRequirementId');
  END IF;

  UPDATE public.requirement_contradictions rc
  SET
    affected_requirement_id = v_affected_req_uuid,
    affected_source_requirement_id = COALESCE(
      NULLIF(trim(COALESCE(p_resolution_value->>'affectedRequirementId', '')), ''),
      rc.affected_source_requirement_id
    ),
    resolution_status = p_resolution_status,
    resolution_action = p_resolution_action,
    resolution_explanation = NULLIF(trim(COALESCE(p_resolution_explanation, '')), ''),
    resolution_value = p_resolution_value,
    resolved_at = v_resolved_at,
    resolved_by = v_user_id
  WHERE rc.id = p_contradiction_id
    AND rc.project_id = v_project.id;

  UPDATE public.projects
  SET scope_revision = scope_revision + 1
  WHERE id = v_project.id AND user_id = v_user_id
  RETURNING scope_revision INTO v_new_revision;

  PERFORM set_config('reqwise.trusted_mutation', '0', true);

  contradiction_id := p_contradiction_id;
  resolution_status := p_resolution_status;
  resolved_at := v_resolved_at;
  new_scope_revision := v_new_revision;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_project_contradiction_atomic(
  UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.resolve_project_contradiction_atomic(
  UUID, INTEGER, TEXT, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB
) TO authenticated, service_role;

-- 5. Contextual Conflict Clarification Question Link RPC (keeps contradiction OPEN until human resolution)
CREATE OR REPLACE FUNCTION public.link_contradiction_clarification_question(
  p_contradiction_id UUID,
  p_expected_scope_revision INTEGER,
  p_stable_question_id TEXT,
  p_question TEXT,
  p_priority TEXT,
  p_reason TEXT
)
RETURNS TABLE (
  question_stable_id TEXT,
  new_scope_revision INTEGER,
  deduplicated BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_contradiction RECORD;
  v_project RECORD;
  v_existing_stable TEXT;
  v_next_sort INTEGER;
  v_new_revision INTEGER;
  v_dedup BOOLEAN := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to add clarification question' USING ERRCODE = '42501';
  END IF;

  SELECT rc.* INTO v_contradiction
  FROM public.requirement_contradictions rc
  WHERE rc.id = p_contradiction_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Requirement contradiction not found' USING ERRCODE = '42501';
  END IF;

  SELECT p.* INTO v_project
  FROM public.projects p
  WHERE p.id = v_contradiction.project_id
    AND p.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Access denied for contradiction project' USING ERRCODE = '42501';
  END IF;

  IF p_expected_scope_revision IS NULL OR v_project.scope_revision <> p_expected_scope_revision THEN
    RAISE EXCEPTION 'STALE_SCOPE_REVISION: Project scope revision (%) changed before adding question (%)',
      v_project.scope_revision, p_expected_scope_revision
      USING ERRCODE = '40001';
  END IF;

  -- Reuse existing matching question case-insensitively instead of creating duplicates
  SELECT q.stable_question_id INTO v_existing_stable
  FROM public.clarification_questions q
  WHERE q.project_id = v_project.id
    AND lower(trim(q.question)) = lower(trim(p_question))
  LIMIT 1;

  PERFORM set_config('reqwise.trusted_mutation', '1', true);

  IF v_existing_stable IS NOT NULL THEN
    v_dedup := true;
    question_stable_id := v_existing_stable;
  ELSE
    SELECT COALESCE(MAX(sort_order) + 1, 0) INTO v_next_sort
    FROM public.clarification_questions
    WHERE project_id = v_project.id;

    INSERT INTO public.clarification_questions (
      project_id, requirement_id, stable_question_id, question, priority, reason, source_type, is_edited, sort_order
    )
    VALUES (
      v_project.id,
      NULL,
      p_stable_question_id,
      trim(p_question),
      p_priority,
      trim(p_reason),
      'manual',
      true,
      v_next_sort
    );

    question_stable_id := p_stable_question_id;
  END IF;

  -- Link question ID onto open contradiction metadata without resolving it prematurely
  UPDATE public.requirement_contradictions rc
  SET metadata = COALESCE(rc.metadata, '{}'::jsonb) || jsonb_build_object('linkedQuestionId', question_stable_id)
  WHERE rc.id = p_contradiction_id
    AND rc.project_id = v_project.id
    AND rc.resolution_status = 'open';

  UPDATE public.projects
  SET scope_revision = scope_revision + 1
  WHERE id = v_project.id AND user_id = v_user_id
  RETURNING scope_revision INTO v_new_revision;

  PERFORM set_config('reqwise.trusted_mutation', '0', true);

  new_scope_revision := v_new_revision;
  deduplicated := v_dedup;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.link_contradiction_clarification_question(
  UUID, INTEGER, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.link_contradiction_clarification_question(
  UUID, INTEGER, TEXT, TEXT, TEXT, TEXT
) TO authenticated, service_role;

-- 6. Reanalysis Contradiction Reconciliation RPC (preserves resolved & dismissed history forever)
CREATE OR REPLACE FUNCTION public.sync_project_contradictions_after_reanalysis(
  p_project_id UUID,
  p_expected_scope_revision INTEGER,
  p_contradictions JSONB
)
RETURNS TABLE (
  superseded_count INTEGER,
  staged_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_project RECORD;
  v_active_keys TEXT[] := '{}';
  v_item JSONB;
  v_superseded INTEGER := 0;
  v_staged INTEGER := 0;
  v_rec RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to synchronize contradictions' USING ERRCODE = '42501';
  END IF;

  SELECT p.* INTO v_project
  FROM public.projects p
  WHERE p.id = p_project_id
    AND p.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found or access denied' USING ERRCODE = '42501';
  END IF;

  IF p_expected_scope_revision IS NULL OR v_project.scope_revision <> p_expected_scope_revision THEN
    RAISE EXCEPTION 'STALE_SCOPE_REVISION: Scope revision (%) mismatch (%)',
      v_project.scope_revision, p_expected_scope_revision
      USING ERRCODE = '40001';
  END IF;

  IF p_contradictions IS NULL OR jsonb_typeof(p_contradictions) <> 'array' THEN
    RAISE EXCEPTION 'contradictions must be a JSON array' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_contradictions)
  LOOP
    IF NULLIF(trim(COALESCE(v_item->>'dedupeKey', '')), '') IS NOT NULL THEN
      v_active_keys := array_append(v_active_keys, trim(v_item->>'dedupeKey'));
    END IF;
  END LOOP;

  PERFORM set_config('reqwise.trusted_mutation', '1', true);

  -- Supersede only OPEN conflicts no longer present after thread reanalysis;
  -- NEVER touch resolved or dismissed conflicts so resolution history stays intact.
  WITH updated AS (
    UPDATE public.requirement_contradictions rc
    SET
      resolution_status = 'superseded',
      resolution_action = 'superseded_by_reanalysis',
      resolution_explanation = 'Superseded by updated thread re-analysis.',
      resolved_at = now()
    WHERE rc.project_id = p_project_id
      AND rc.resolution_status = 'open'
      AND NOT (rc.dedupe_key = ANY(v_active_keys))
    RETURNING rc.id
  )
  SELECT count(*) INTO v_superseded FROM updated;

  FOR v_rec IN
    SELECT * FROM public.stage_requirement_contradictions(
      p_project_id,
      p_expected_scope_revision,
      p_contradictions
    )
  LOOP
    v_staged := v_staged + 1;
  END LOOP;

  PERFORM set_config('reqwise.trusted_mutation', '0', true);

  superseded_count := v_superseded;
  staged_count := v_staged;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_project_contradictions_after_reanalysis(UUID, INTEGER, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_project_contradictions_after_reanalysis(UUID, INTEGER, JSONB) TO authenticated, service_role;
