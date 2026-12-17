-- Phase 13.1: Contradiction Detection — Database Foundation
-- Purely additive schema, integrity triggers, RLS policies, and transactional helpers
-- on top of Phase 12 (202612160005). Preserves all existing Round 2, Phase 11, and Phase 12 behavior.
--
-- Rollback guide (reverse dependency order; never delete permanent client_messages or original_analysis):
--   DROP FUNCTION IF EXISTS public.resolve_requirement_contradiction(UUID, INTEGER, TEXT, TEXT, TEXT, JSONB);
--   DROP FUNCTION IF EXISTS public.stage_requirement_contradictions(UUID, INTEGER, JSONB);
--   DROP TRIGGER IF EXISTS trg_contradiction_evidence_immutable ON public.contradiction_evidence;
--   DROP TRIGGER IF EXISTS trg_contradiction_evidence_validate ON public.contradiction_evidence;
--   DROP FUNCTION IF EXISTS public.prevent_contradiction_evidence_mutation();
--   DROP FUNCTION IF EXISTS public.validate_contradiction_evidence_row();
--   DROP TABLE IF EXISTS public.contradiction_evidence;
--   DROP TRIGGER IF EXISTS trg_contradictions_transitions ON public.requirement_contradictions;
--   DROP TRIGGER IF EXISTS trg_contradictions_updated_at ON public.requirement_contradictions;
--   DROP FUNCTION IF EXISTS public.enforce_contradiction_transitions();
--   DROP TABLE IF EXISTS public.requirement_contradictions;
--   ALTER TABLE public.requirement_evidence DROP CONSTRAINT IF EXISTS uq_req_evidence_id_project;

-- 1. Enable composite same-project FK references into public.requirement_evidence
ALTER TABLE public.requirement_evidence
  DROP CONSTRAINT IF EXISTS uq_req_evidence_id_project;

ALTER TABLE public.requirement_evidence
  ADD CONSTRAINT uq_req_evidence_id_project UNIQUE (id, project_id);

-- 2. Requirement Contradictions table
CREATE TABLE IF NOT EXISTS public.requirement_contradictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  affected_requirement_id UUID,
  affected_source_requirement_id TEXT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  explanation TEXT NOT NULL,
  severity TEXT NOT NULL,
  detection_method TEXT NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  detected_scope_revision INTEGER NOT NULL DEFAULT 1,
  dedupe_key TEXT NOT NULL,
  resolution_status TEXT NOT NULL DEFAULT 'open',
  resolution_action TEXT,
  resolution_explanation TEXT,
  resolution_value JSONB,
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_contradictions_id_project UNIQUE (id, project_id),
  CONSTRAINT uq_contradictions_project_dedupe UNIQUE (project_id, dedupe_key),
  CONSTRAINT fk_contradictions_affected_req_project
    FOREIGN KEY (affected_requirement_id, project_id)
    REFERENCES public.requirements (id, project_id)
    ON DELETE SET NULL (affected_requirement_id),
  CONSTRAINT chk_contradictions_affected_source_req_id CHECK (
    affected_source_requirement_id IS NULL
    OR char_length(trim(affected_source_requirement_id)) BETWEEN 1 AND 80
  ),
  CONSTRAINT chk_contradictions_category CHECK (
    category IN (
      'timeline',
      'budget',
      'project_scope',
      'functional_requirements',
      'technical_requirements',
      'deliverables',
      'content_ownership',
      'acceptance_criteria',
      'other'
    )
  ),
  CONSTRAINT chk_contradictions_title CHECK (
    char_length(trim(title)) BETWEEN 1 AND 200
  ),
  CONSTRAINT chk_contradictions_explanation CHECK (
    char_length(trim(explanation)) BETWEEN 1 AND 1200
  ),
  CONSTRAINT chk_contradictions_severity CHECK (
    severity IN ('critical', 'high', 'medium', 'low')
  ),
  CONSTRAINT chk_contradictions_detection_method CHECK (
    detection_method IN ('ai', 'rule', 'hybrid')
  ),
  CONSTRAINT chk_contradictions_detected_scope_rev CHECK (
    detected_scope_revision >= 1
  ),
  CONSTRAINT chk_contradictions_dedupe_key CHECK (
    char_length(trim(dedupe_key)) BETWEEN 1 AND 160
  ),
  CONSTRAINT chk_contradictions_resolution_status CHECK (
    resolution_status IN ('open', 'resolved', 'dismissed', 'superseded')
  ),
  CONSTRAINT chk_contradictions_resolution_action CHECK (
    resolution_action IS NULL
    OR resolution_action IN (
      'accept_earlier',
      'accept_later',
      'accept_revised',
      'manual_clarified',
      'request_clarification',
      'dismiss_false_positive',
      'superseded_by_reanalysis'
    )
  ),
  CONSTRAINT chk_contradictions_resolution_explanation CHECK (
    resolution_explanation IS NULL
    OR char_length(trim(resolution_explanation)) <= 1200
  ),
  CONSTRAINT chk_contradictions_resolution_value CHECK (
    resolution_value IS NULL
    OR jsonb_typeof(resolution_value) = 'object'
  ),
  CONSTRAINT chk_contradictions_lifecycle_consistency CHECK (
    (
      resolution_status = 'open'
      AND resolution_action IS NULL
      AND resolution_explanation IS NULL
      AND resolution_value IS NULL
      AND resolved_at IS NULL
      AND resolved_by IS NULL
    )
    OR (
      resolution_status = 'resolved'
      AND resolution_action IN (
        'accept_earlier',
        'accept_later',
        'accept_revised',
        'manual_clarified',
        'request_clarification'
      )
      AND resolved_at IS NOT NULL
    )
    OR (
      resolution_status = 'dismissed'
      AND resolution_action = 'dismiss_false_positive'
      AND resolved_at IS NOT NULL
    )
    OR (
      resolution_status = 'superseded'
      AND (resolution_action IS NULL OR resolution_action = 'superseded_by_reanalysis')
      AND resolved_at IS NOT NULL
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_contradictions_project_status_detected
  ON public.requirement_contradictions (project_id, resolution_status, detected_at DESC);

CREATE INDEX IF NOT EXISTS idx_contradictions_project_severity
  ON public.requirement_contradictions (project_id, severity, detected_at DESC);

DROP TRIGGER IF EXISTS trg_contradictions_updated_at ON public.requirement_contradictions;
CREATE TRIGGER trg_contradictions_updated_at
  BEFORE UPDATE ON public.requirement_contradictions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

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

  -- Allow PostgreSQL ON DELETE SET NULL cascade when a requirement row is removed during reanalysis
  -- without permitting arbitrary edits to immutable detection metadata.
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

  IF NEW.resolution_status NOT IN ('resolved', 'dismissed', 'superseded') THEN
    RAISE EXCEPTION 'Invalid target contradiction status % from open', NEW.resolution_status
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contradictions_transitions ON public.requirement_contradictions;
CREATE TRIGGER trg_contradictions_transitions
  BEFORE INSERT OR UPDATE ON public.requirement_contradictions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_contradiction_transitions();

-- 3. Contradiction Evidence table (2+ conflicting or supporting sides, UTF-16 offset compatible)
CREATE TABLE IF NOT EXISTS public.contradiction_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  contradiction_id UUID NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('earlier', 'later', 'supporting')),
  source_type TEXT NOT NULL DEFAULT 'client_message' CHECK (
    source_type IN ('client_message', 'clarification_answer')
  ),
  message_id UUID,
  answer_id UUID,
  requirement_evidence_id UUID,
  relevant_requirement_id UUID,
  relevant_source_requirement_id TEXT CHECK (
    relevant_source_requirement_id IS NULL
    OR char_length(trim(relevant_source_requirement_id)) BETWEEN 1 AND 80
  ),
  source_sequence INTEGER CHECK (source_sequence IS NULL OR source_sequence >= 1),
  source_label TEXT NOT NULL CHECK (char_length(trim(source_label)) BETWEEN 1 AND 80),
  evidence_quote TEXT NOT NULL CHECK (
    char_length(trim(evidence_quote)) > 0 AND char_length(evidence_quote) <= 600
  ),
  evidence_start INTEGER CHECK (evidence_start IS NULL OR evidence_start >= 0),
  evidence_end INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_contradiction_ev_contradiction_project
    FOREIGN KEY (contradiction_id, project_id)
    REFERENCES public.requirement_contradictions (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_contradiction_ev_message_project
    FOREIGN KEY (message_id, project_id)
    REFERENCES public.client_messages (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_contradiction_ev_answer_project
    FOREIGN KEY (answer_id, project_id)
    REFERENCES public.clarification_answers (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_contradiction_ev_req_evidence_project
    FOREIGN KEY (requirement_evidence_id, project_id)
    REFERENCES public.requirement_evidence (id, project_id)
    ON DELETE SET NULL (requirement_evidence_id),
  CONSTRAINT fk_contradiction_ev_req_project
    FOREIGN KEY (relevant_requirement_id, project_id)
    REFERENCES public.requirements (id, project_id)
    ON DELETE SET NULL (relevant_requirement_id),
  CONSTRAINT chk_contradiction_ev_source_consistency CHECK (
    (
      source_type = 'client_message'
      AND message_id IS NOT NULL
      AND answer_id IS NULL
      AND source_sequence IS NOT NULL
      AND evidence_start IS NOT NULL
      AND evidence_end IS NOT NULL
      AND evidence_start >= 0
      AND evidence_end > evidence_start
    )
    OR (
      source_type = 'clarification_answer'
      AND answer_id IS NOT NULL
      AND message_id IS NULL
      AND requirement_evidence_id IS NULL
      AND evidence_start IS NULL
      AND evidence_end IS NULL
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_contradiction_ev_project_contradiction
  ON public.contradiction_evidence (project_id, contradiction_id, sort_order ASC);

CREATE INDEX IF NOT EXISTS idx_contradiction_ev_message
  ON public.contradiction_evidence (message_id)
  WHERE message_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_contradiction_ev_msg_dedupe
  ON public.contradiction_evidence (contradiction_id, role, message_id, evidence_start, evidence_end)
  WHERE source_type = 'client_message';

CREATE UNIQUE INDEX IF NOT EXISTS uq_contradiction_ev_ans_dedupe
  ON public.contradiction_evidence (contradiction_id, role, answer_id, md5(evidence_quote))
  WHERE source_type = 'clarification_answer';

CREATE OR REPLACE FUNCTION public.validate_contradiction_evidence_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_msg_body TEXT;
  v_msg_seq INTEGER;
  v_answer_status TEXT;
  v_answer_text TEXT;
  v_ev_msg_id UUID;
BEGIN
  IF NEW.source_type = 'client_message' THEN
    SELECT cm.body, cm.sequence_number
    INTO v_msg_body, v_msg_seq
    FROM public.client_messages cm
    WHERE cm.id = NEW.message_id
      AND cm.project_id = NEW.project_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Contradiction evidence message does not belong to this project'
        USING ERRCODE = '23503';
    END IF;

    IF NEW.source_sequence IS DISTINCT FROM v_msg_seq THEN
      RAISE EXCEPTION 'Contradiction evidence source_sequence (%) must match client message sequence (%)',
        NEW.source_sequence, v_msg_seq
        USING ERRCODE = '22023';
    END IF;

    IF NEW.evidence_quote IS NULL OR position(NEW.evidence_quote in v_msg_body) = 0 THEN
      RAISE EXCEPTION 'Contradiction evidence quote must exist verbatim within the declared source message'
        USING ERRCODE = '22023';
    END IF;

    IF NEW.requirement_evidence_id IS NOT NULL THEN
      SELECT re.message_id INTO v_ev_msg_id
      FROM public.requirement_evidence re
      WHERE re.id = NEW.requirement_evidence_id
        AND re.project_id = NEW.project_id;

      IF NOT FOUND OR v_ev_msg_id IS DISTINCT FROM NEW.message_id THEN
        RAISE EXCEPTION 'Linked requirement_evidence must match the same project and message'
          USING ERRCODE = '23503';
      END IF;
    END IF;
  ELSIF NEW.source_type = 'clarification_answer' THEN
    SELECT a.answer_status, a.answer_text
    INTO v_answer_status, v_answer_text
    FROM public.clarification_answers a
    WHERE a.id = NEW.answer_id
      AND a.project_id = NEW.project_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Contradiction evidence answer does not belong to this project'
        USING ERRCODE = '23503';
    END IF;

    IF v_answer_status <> 'answered' OR v_answer_text IS NULL THEN
      RAISE EXCEPTION 'Contradiction evidence clarification answer must be in answered status'
        USING ERRCODE = '22023';
    END IF;

    IF NEW.evidence_quote IS NULL OR position(NEW.evidence_quote in v_answer_text) = 0 THEN
      RAISE EXCEPTION 'Contradiction evidence quote must exist verbatim within the referenced clarification answer'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contradiction_evidence_validate ON public.contradiction_evidence;
CREATE TRIGGER trg_contradiction_evidence_validate
  BEFORE INSERT ON public.contradiction_evidence
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_contradiction_evidence_row();

CREATE OR REPLACE FUNCTION public.prevent_contradiction_evidence_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id = OLD.id
    AND NEW.project_id = OLD.project_id
    AND NEW.contradiction_id = OLD.contradiction_id
    AND NEW.role = OLD.role
    AND NEW.source_type = OLD.source_type
    AND NEW.message_id IS NOT DISTINCT FROM OLD.message_id
    AND NEW.answer_id IS NOT DISTINCT FROM OLD.answer_id
    AND NEW.relevant_source_requirement_id IS NOT DISTINCT FROM OLD.relevant_source_requirement_id
    AND NEW.source_sequence IS NOT DISTINCT FROM OLD.source_sequence
    AND NEW.source_label = OLD.source_label
    AND NEW.evidence_quote = OLD.evidence_quote
    AND NEW.evidence_start IS NOT DISTINCT FROM OLD.evidence_start
    AND NEW.evidence_end IS NOT DISTINCT FROM OLD.evidence_end
    AND NEW.sort_order = OLD.sort_order
    AND NEW.created_at = OLD.created_at
    AND (NEW.requirement_evidence_id IS NULL OR NEW.requirement_evidence_id = OLD.requirement_evidence_id)
    AND (NEW.relevant_requirement_id IS NULL OR NEW.relevant_requirement_id = OLD.relevant_requirement_id)
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Contradiction evidence snapshots are immutable once recorded'
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_contradiction_evidence_immutable ON public.contradiction_evidence;
CREATE TRIGGER trg_contradiction_evidence_immutable
  BEFORE UPDATE ON public.contradiction_evidence
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_contradiction_evidence_mutation();

-- 4. Row Level Security & Least-Privilege Grants
ALTER TABLE public.requirement_contradictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contradiction_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS requirement_contradictions_select_own ON public.requirement_contradictions;
CREATE POLICY requirement_contradictions_select_own
  ON public.requirement_contradictions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirement_contradictions.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS contradiction_evidence_select_own ON public.contradiction_evidence;
CREATE POLICY contradiction_evidence_select_own
  ON public.contradiction_evidence
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = contradiction_evidence.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

REVOKE ALL ON public.requirement_contradictions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.contradiction_evidence FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.requirement_contradictions TO authenticated;
GRANT SELECT ON public.contradiction_evidence TO authenticated;

GRANT ALL ON public.requirement_contradictions TO service_role;
GRANT ALL ON public.contradiction_evidence TO service_role;

-- 5. Transactional Foundation RPCs (no automatic requirement scope mutation)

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

    -- Skip already recorded contradiction with identical dedupe_key in this project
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
      resolution_status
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
      'open'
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

REVOKE ALL ON FUNCTION public.stage_requirement_contradictions(UUID, INTEGER, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.stage_requirement_contradictions(UUID, INTEGER, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.resolve_requirement_contradiction(
  p_contradiction_id UUID,
  p_expected_scope_revision INTEGER,
  p_resolution_status TEXT,
  p_resolution_action TEXT,
  p_resolution_explanation TEXT DEFAULT NULL,
  p_resolution_value JSONB DEFAULT NULL
)
RETURNS TABLE (
  contradiction_id UUID,
  resolution_status TEXT,
  resolved_at TIMESTAMPTZ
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
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to resolve requirement contradiction' USING ERRCODE = '42501';
  END IF;

  IF p_resolution_status NOT IN ('resolved', 'dismissed', 'superseded') THEN
    RAISE EXCEPTION 'Target resolution_status must be resolved, dismissed, or superseded' USING ERRCODE = '22023';
  END IF;

  SELECT rc.* INTO v_contradiction
  FROM public.requirement_contradictions rc
  WHERE rc.id = p_contradiction_id
  FOR UPDATE;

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
    RAISE EXCEPTION 'STALE_SCOPE_REVISION: Project scope revision (%) changed before resolving contradiction (%)',
      v_project.scope_revision, p_expected_scope_revision
      USING ERRCODE = '40001';
  END IF;

  IF v_contradiction.resolution_status <> 'open' THEN
    RAISE EXCEPTION 'Contradiction has already reached terminal status (%)', v_contradiction.resolution_status
      USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('reqwise.trusted_mutation', '1', true);

  UPDATE public.requirement_contradictions rc
  SET
    resolution_status = p_resolution_status,
    resolution_action = p_resolution_action,
    resolution_explanation = NULLIF(trim(COALESCE(p_resolution_explanation, '')), ''),
    resolution_value = p_resolution_value,
    resolved_at = v_resolved_at,
    resolved_by = v_user_id
  WHERE rc.id = p_contradiction_id
    AND rc.project_id = v_contradiction.project_id;

  PERFORM set_config('reqwise.trusted_mutation', '0', true);

  contradiction_id := p_contradiction_id;
  resolution_status := p_resolution_status;
  resolved_at := v_resolved_at;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_requirement_contradiction(UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_requirement_contradiction(UUID, INTEGER, TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;
