-- Phase 11.1: Interactive Client Clarification Engine — Database Foundation
-- Purely additive schema & transactional RPC migration on top of Round 2 baseline.
-- Target: isolated development database (Reqwise-Round3-Dev) first.
--
-- Rollback guide (manual, reverse dependency order; never run on production data):
--   DROP FUNCTION IF EXISTS public.review_requirement_change_proposal(UUID, TEXT);
--   DROP FUNCTION IF EXISTS public.create_requirement_change_proposals(UUID, UUID, JSONB);
--   DROP FUNCTION IF EXISTS public.submit_clarification_answers(TEXT, JSONB);
--   DROP FUNCTION IF EXISTS public.revoke_clarification_session(UUID);
--   DROP FUNCTION IF EXISTS public.create_clarification_session(UUID, TEXT, TIMESTAMPTZ, TEXT, JSONB);
--   DROP TABLE IF EXISTS public.requirement_change_proposals;
--   ALTER TABLE public.requirements DROP CONSTRAINT IF EXISTS fk_requirements_source_answer_project;
--   DROP TRIGGER IF EXISTS trg_requirements_validate_provenance ON public.requirements;
--   DROP FUNCTION IF EXISTS public.validate_requirement_provenance();
--   ALTER TABLE public.requirements DROP CONSTRAINT IF EXISTS chk_requirements_evidence_consistency;
--   ALTER TABLE public.requirements DROP COLUMN IF EXISTS approved_at, DROP COLUMN IF EXISTS source_answer_id, DROP COLUMN IF EXISTS provenance_type;
--   -- Re-add original chk_requirements_evidence_consistency if rolling back
--   DROP TABLE IF EXISTS public.clarification_answers;
--   DROP TABLE IF EXISTS public.clarification_session_questions;
--   DROP TABLE IF EXISTS public.clarification_sessions;
--   ALTER TABLE public.clarification_questions DROP CONSTRAINT IF EXISTS uq_clarification_questions_id_project, DROP CONSTRAINT IF EXISTS uq_clarification_questions_project_stable_id, DROP CONSTRAINT IF EXISTS chk_clarification_questions_stable_id_len;
--   ALTER TABLE public.clarification_questions DROP COLUMN IF EXISTS stable_question_id;
--   ALTER TABLE public.projects DROP COLUMN IF EXISTS scope_revision;

-- 1. Extend projects with optimistic scope_revision for stale-proposal detection
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS scope_revision INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS chk_projects_scope_revision_positive;

ALTER TABLE public.projects
  ADD CONSTRAINT chk_projects_scope_revision_positive CHECK (scope_revision >= 1);

-- 2. Extend clarification_questions with stable_question_id + composite identity
ALTER TABLE public.clarification_questions
  ADD COLUMN IF NOT EXISTS stable_question_id TEXT;

UPDATE public.clarification_questions
SET stable_question_id = id::text
WHERE stable_question_id IS NULL OR char_length(trim(stable_question_id)) = 0;

ALTER TABLE public.clarification_questions
  ALTER COLUMN stable_question_id SET NOT NULL;

ALTER TABLE public.clarification_questions
  DROP CONSTRAINT IF EXISTS chk_clarification_questions_stable_id_len;
ALTER TABLE public.clarification_questions
  ADD CONSTRAINT chk_clarification_questions_stable_id_len
  CHECK (char_length(trim(stable_question_id)) BETWEEN 1 AND 80);

ALTER TABLE public.clarification_questions
  DROP CONSTRAINT IF EXISTS uq_clarification_questions_project_stable_id;
ALTER TABLE public.clarification_questions
  ADD CONSTRAINT uq_clarification_questions_project_stable_id
  UNIQUE (project_id, stable_question_id);

ALTER TABLE public.clarification_questions
  DROP CONSTRAINT IF EXISTS uq_clarification_questions_id_project;
ALTER TABLE public.clarification_questions
  ADD CONSTRAINT uq_clarification_questions_id_project
  UNIQUE (id, project_id);

-- 3. Clarification Sessions (stores SHA-256 token_hash only; never raw token)
CREATE TABLE IF NOT EXISTS public.clarification_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  client_label TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  CONSTRAINT uq_clarification_sessions_id_project UNIQUE (id, project_id),
  CONSTRAINT chk_clarification_sessions_token_hash_hex CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT chk_clarification_sessions_status CHECK (status IN ('active', 'submitted', 'revoked', 'expired')),
  CONSTRAINT chk_clarification_sessions_client_label CHECK (
    client_label IS NULL OR char_length(trim(client_label)) BETWEEN 1 AND 120
  ),
  CONSTRAINT chk_clarification_sessions_state_consistency CHECK (
    expires_at > created_at
    AND (
      (status = 'submitted' AND submitted_at IS NOT NULL AND revoked_at IS NULL)
      OR (status = 'revoked' AND revoked_at IS NOT NULL AND submitted_at IS NULL)
      OR (status IN ('active', 'expired') AND submitted_at IS NULL AND revoked_at IS NULL)
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_clarification_sessions_project_created
  ON public.clarification_sessions (project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_clarification_sessions_status_expires
  ON public.clarification_sessions (status, expires_at);

DROP TRIGGER IF EXISTS trg_clarification_sessions_updated_at ON public.clarification_sessions;
CREATE TRIGGER trg_clarification_sessions_updated_at
  BEFORE UPDATE ON public.clarification_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_clarification_session_transitions()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id <> OLD.id
    OR NEW.project_id <> OLD.project_id
    OR NEW.token_hash <> OLD.token_hash
    OR NEW.created_at <> OLD.created_at
    OR NEW.expires_at <> OLD.expires_at
  THEN
    RAISE EXCEPTION 'Immutable clarification session metadata cannot be modified' USING ERRCODE = '42501';
  END IF;

  IF OLD.status <> 'active' THEN
    RAISE EXCEPTION 'Clarification session in terminal status % cannot transition to %', OLD.status, NEW.status
      USING ERRCODE = '22023';
  END IF;

  IF NEW.status NOT IN ('active', 'submitted', 'revoked', 'expired') THEN
    RAISE EXCEPTION 'Invalid clarification session status %', NEW.status USING ERRCODE = '22023';
  END IF;

  IF NEW.status = 'submitted' AND OLD.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Expired clarification session cannot accept submissions' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_clarification_sessions_transitions ON public.clarification_sessions;
CREATE TRIGGER trg_clarification_sessions_transitions
  BEFORE UPDATE ON public.clarification_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_clarification_session_transitions();

-- 4. Snapshotted Clarification Session Questions (survives workspace edits/deletes)
CREATE TABLE IF NOT EXISTS public.clarification_session_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  project_id UUID NOT NULL,
  stable_question_id TEXT NOT NULL,
  source_question_id UUID,
  target_requirement_id UUID,
  target_source_requirement_id TEXT,
  question_text TEXT NOT NULL,
  priority TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_session_questions_session_project
    FOREIGN KEY (session_id, project_id)
    REFERENCES public.clarification_sessions (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_session_questions_source_question_project
    FOREIGN KEY (source_question_id, project_id)
    REFERENCES public.clarification_questions (id, project_id)
    ON DELETE SET NULL (source_question_id),
  CONSTRAINT fk_session_questions_target_req_project
    FOREIGN KEY (target_requirement_id, project_id)
    REFERENCES public.requirements (id, project_id)
    ON DELETE SET NULL (target_requirement_id),
  CONSTRAINT uq_session_questions_id_session_project UNIQUE (id, session_id, project_id),
  CONSTRAINT uq_session_questions_session_stable_id UNIQUE (session_id, stable_question_id),
  CONSTRAINT chk_session_questions_stable_id CHECK (char_length(trim(stable_question_id)) BETWEEN 1 AND 80),
  CONSTRAINT chk_session_questions_target_source_req_id CHECK (
    target_source_requirement_id IS NULL OR char_length(trim(target_source_requirement_id)) BETWEEN 1 AND 64
  ),
  CONSTRAINT chk_session_questions_text CHECK (char_length(trim(question_text)) BETWEEN 1 AND 500),
  CONSTRAINT chk_session_questions_priority CHECK (priority IN ('HIGH', 'MEDIUM', 'LOW')),
  CONSTRAINT chk_session_questions_reason CHECK (char_length(reason) <= 500),
  CONSTRAINT chk_session_questions_sort_order CHECK (sort_order >= 0)
);

CREATE INDEX IF NOT EXISTS idx_clarification_session_questions_session_sort
  ON public.clarification_session_questions (session_id, sort_order);

CREATE OR REPLACE FUNCTION public.prevent_session_question_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Clarification session question snapshots are immutable once created' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_clarification_session_questions_immutable ON public.clarification_session_questions;
CREATE TRIGGER trg_clarification_session_questions_immutable
  BEFORE UPDATE ON public.clarification_session_questions
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_session_question_mutation();

-- 5. Submitted Clarification Answers (immutable evidence once recorded)
CREATE TABLE IF NOT EXISTS public.clarification_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  session_question_id UUID NOT NULL,
  project_id UUID NOT NULL,
  answer_status TEXT NOT NULL,
  answer_text TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_answers_session_project
    FOREIGN KEY (session_id, project_id)
    REFERENCES public.clarification_sessions (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_answers_session_question_project
    FOREIGN KEY (session_question_id, session_id, project_id)
    REFERENCES public.clarification_session_questions (id, session_id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT uq_clarification_answers_unique_per_question UNIQUE (session_id, session_question_id),
  CONSTRAINT uq_clarification_answers_id_project UNIQUE (id, project_id),
  CONSTRAINT chk_clarification_answers_status CHECK (answer_status IN ('answered', 'needs_discussion', 'not_applicable')),
  CONSTRAINT chk_clarification_answers_text_by_status CHECK (
    (answer_status = 'answered' AND answer_text IS NOT NULL AND char_length(trim(answer_text)) BETWEEN 1 AND 4000)
    OR (answer_status IN ('needs_discussion', 'not_applicable') AND (answer_text IS NULL OR char_length(trim(answer_text)) <= 4000))
  )
);

CREATE INDEX IF NOT EXISTS idx_clarification_answers_project_session
  ON public.clarification_answers (project_id, session_id);

CREATE OR REPLACE FUNCTION public.validate_clarification_answer_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
  v_expires_at TIMESTAMPTZ;
BEGIN
  SELECT s.status, s.expires_at
  INTO v_status, v_expires_at
  FROM public.clarification_sessions s
  WHERE s.id = NEW.session_id
    AND s.project_id = NEW.project_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clarification session not found for answer' USING ERRCODE = '23503';
  END IF;

  IF v_status <> 'active' OR v_expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot record clarification answers for inactive or expired session' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_clarification_answers_validate_insert ON public.clarification_answers;
CREATE TRIGGER trg_clarification_answers_validate_insert
  BEFORE INSERT ON public.clarification_answers
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_clarification_answer_insert();

CREATE OR REPLACE FUNCTION public.prevent_clarification_answer_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Submitted clarification answers are immutable' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_clarification_answers_immutable ON public.clarification_answers;
CREATE TRIGGER trg_clarification_answers_immutable
  BEFORE UPDATE ON public.clarification_answers
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_clarification_answer_mutation();

-- 6. Extend requirements with evidence provenance (preserves original_request offsets & prevents fake answer offsets)
ALTER TABLE public.requirements
  ADD COLUMN IF NOT EXISTS provenance_type TEXT NOT NULL DEFAULT 'original_request',
  ADD COLUMN IF NOT EXISTS source_answer_id UUID,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

ALTER TABLE public.requirements
  DROP CONSTRAINT IF EXISTS chk_requirements_provenance_type;
ALTER TABLE public.requirements
  ADD CONSTRAINT chk_requirements_provenance_type
  CHECK (provenance_type IN ('original_request', 'clarification_answer', 'human_edit'));

ALTER TABLE public.requirements
  DROP CONSTRAINT IF EXISTS fk_requirements_source_answer_project;
ALTER TABLE public.requirements
  ADD CONSTRAINT fk_requirements_source_answer_project
  FOREIGN KEY (source_answer_id, project_id)
  REFERENCES public.clarification_answers (id, project_id)
  ON DELETE NO ACTION
  DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE public.requirements
  DROP CONSTRAINT IF EXISTS chk_requirements_evidence_consistency;

ALTER TABLE public.requirements
  ADD CONSTRAINT chk_requirements_evidence_consistency CHECK (
    (
      status = 'missing'
      AND provenance_type = 'original_request'
      AND evidence_quote IS NULL
      AND evidence_start IS NULL
      AND evidence_end IS NULL
      AND source_answer_id IS NULL
    )
    OR (
      status IN ('confirmed', 'unclear')
      AND provenance_type = 'original_request'
      AND evidence_quote IS NOT NULL
      AND evidence_start IS NOT NULL
      AND evidence_end IS NOT NULL
      AND evidence_start >= 0
      AND evidence_end > evidence_start
      AND source_answer_id IS NULL
    )
    OR (
      status IN ('confirmed', 'unclear')
      AND provenance_type = 'clarification_answer'
      AND source_answer_id IS NOT NULL
      AND evidence_quote IS NOT NULL
      AND char_length(trim(evidence_quote)) > 0
      AND evidence_start IS NULL
      AND evidence_end IS NULL
    )
    OR (
      status IN ('confirmed', 'unclear')
      AND provenance_type = 'human_edit'
      AND evidence_start IS NULL
      AND evidence_end IS NULL
      AND source_answer_id IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.validate_requirement_provenance()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_answer_status TEXT;
  v_answer_text TEXT;
BEGIN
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

DROP TRIGGER IF EXISTS trg_requirements_validate_provenance ON public.requirements;
CREATE TRIGGER trg_requirements_validate_provenance
  BEFORE INSERT OR UPDATE ON public.requirements
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_requirement_provenance();

-- 7. Pending / Approved / Rejected Requirement & Brief Change Proposals
CREATE TABLE IF NOT EXISTS public.requirement_change_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  source_answer_id UUID NOT NULL,
  target_type TEXT NOT NULL,
  target_identifier TEXT NOT NULL,
  target_requirement_id UUID,
  previous_value JSONB NOT NULL,
  proposed_value JSONB NOT NULL,
  proposed_status TEXT,
  evidence_provenance JSONB NOT NULL,
  explanation TEXT NOT NULL,
  base_scope_revision INTEGER NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT fk_proposals_session_project
    FOREIGN KEY (session_id, project_id)
    REFERENCES public.clarification_sessions (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_proposals_answer_project
    FOREIGN KEY (source_answer_id, project_id)
    REFERENCES public.clarification_answers (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_proposals_target_req_project
    FOREIGN KEY (target_requirement_id, project_id)
    REFERENCES public.requirements (id, project_id)
    ON DELETE SET NULL (target_requirement_id),
  CONSTRAINT chk_proposals_target_type CHECK (target_type IN ('requirement', 'brief_field', 'deliverable')),
  CONSTRAINT chk_proposals_target_identifier CHECK (char_length(trim(target_identifier)) BETWEEN 1 AND 120),
  CONSTRAINT chk_proposals_proposed_status CHECK (
    (target_type = 'requirement' AND proposed_status IN ('confirmed', 'unclear'))
    OR (target_type IN ('brief_field', 'deliverable') AND proposed_status IS NULL)
  ),
  CONSTRAINT chk_proposals_json_shapes CHECK (
    jsonb_typeof(previous_value) = 'object'
    AND jsonb_typeof(proposed_value) = 'object'
    AND jsonb_typeof(evidence_provenance) = 'object'
  ),
  CONSTRAINT chk_proposals_explanation CHECK (char_length(trim(explanation)) BETWEEN 1 AND 1000),
  CONSTRAINT chk_proposals_base_revision CHECK (base_scope_revision >= 1),
  CONSTRAINT chk_proposals_review_state CHECK (
    (review_status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL)
    OR (review_status IN ('approved', 'rejected') AND reviewed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_proposals_project_status_created
  ON public.requirement_change_proposals (project_id, review_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_proposals_session_status
  ON public.requirement_change_proposals (session_id, review_status);

CREATE OR REPLACE FUNCTION public.enforce_proposal_transitions()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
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
    OR NEW.base_scope_revision <> OLD.base_scope_revision
    OR NEW.created_at <> OLD.created_at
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

DROP TRIGGER IF EXISTS trg_proposals_transitions ON public.requirement_change_proposals;
CREATE TRIGGER trg_proposals_transitions
  BEFORE UPDATE ON public.requirement_change_proposals
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_proposal_transitions();

-- 8. Row Level Security (SELECT-only for authenticated owners; zero direct writes or anon access)
ALTER TABLE public.clarification_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clarification_session_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clarification_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirement_change_proposals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clarification_sessions_select_own ON public.clarification_sessions;
CREATE POLICY clarification_sessions_select_own
  ON public.clarification_sessions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_sessions.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS clarification_session_questions_select_own ON public.clarification_session_questions;
CREATE POLICY clarification_session_questions_select_own
  ON public.clarification_session_questions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_session_questions.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS clarification_answers_select_own ON public.clarification_answers;
CREATE POLICY clarification_answers_select_own
  ON public.clarification_answers
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_answers.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS requirement_change_proposals_select_own ON public.requirement_change_proposals;
CREATE POLICY requirement_change_proposals_select_own
  ON public.requirement_change_proposals
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirement_change_proposals.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

REVOKE ALL ON public.clarification_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.clarification_session_questions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.clarification_answers FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.requirement_change_proposals FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.clarification_sessions TO authenticated;
GRANT SELECT ON public.clarification_session_questions TO authenticated;
GRANT SELECT ON public.clarification_answers TO authenticated;
GRANT SELECT ON public.requirement_change_proposals TO authenticated;

GRANT ALL ON public.clarification_sessions TO service_role;
GRANT ALL ON public.clarification_session_questions TO service_role;
GRANT ALL ON public.clarification_answers TO service_role;
GRANT ALL ON public.requirement_change_proposals TO service_role;

-- 9. Update save_project_analysis RPC to preserve stable clarification question IDs & bump scope_revision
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

    UPDATE public.projects
    SET
      title = trim(p_title),
      brief_json = p_brief_json,
      scope_revision = scope_revision + 1
    WHERE id = v_project_id AND user_id = v_user_id;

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

-- 10. Transactional Clarification Session & Proposal RPCs

-- 10a. Create a snapshotted clarification session (owner-authenticated)
CREATE OR REPLACE FUNCTION public.create_clarification_session(
  p_project_id UUID,
  p_token_hash TEXT,
  p_expires_at TIMESTAMPTZ,
  p_client_label TEXT DEFAULT NULL,
  p_questions JSONB DEFAULT '[]'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session_id UUID;
  v_q JSONB;
  v_idx INTEGER := 0;
  v_stable_q_id TEXT;
  v_source_q_uuid UUID;
  v_target_req_uuid UUID;
  v_target_source_req_id TEXT;
  v_seen_q_ids TEXT[] := '{}';
  v_clean_label TEXT := NULLIF(trim(COALESCE(p_client_label, '')), '');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create clarification session' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id AND p.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Project not found or access denied' USING ERRCODE = '42501';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid SHA-256 token hash format' USING ERRCODE = '22023';
  END IF;

  IF p_expires_at IS NULL OR p_expires_at <= NOW() THEN
    RAISE EXCEPTION 'Session expiration must be in the future' USING ERRCODE = '22023';
  END IF;

  IF p_questions IS NULL OR jsonb_typeof(p_questions) <> 'array' OR jsonb_array_length(p_questions) = 0 OR jsonb_array_length(p_questions) > 50 THEN
    RAISE EXCEPTION 'Clarification session must include between 1 and 50 questions' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.clarification_sessions (
    project_id,
    token_hash,
    status,
    client_label,
    expires_at
  )
  VALUES (
    p_project_id,
    p_token_hash,
    'active',
    v_clean_label,
    p_expires_at
  )
  RETURNING id INTO v_session_id;

  FOR v_q IN SELECT * FROM jsonb_array_elements(p_questions)
  LOOP
    v_stable_q_id := NULLIF(trim(COALESCE(v_q->>'stableQuestionId', '')), '');
    IF v_stable_q_id IS NULL OR char_length(v_stable_q_id) > 80 THEN
      RAISE EXCEPTION 'Each snapshotted question requires a valid stableQuestionId' USING ERRCODE = '22023';
    END IF;

    IF v_stable_q_id = ANY(v_seen_q_ids) THEN
      RAISE EXCEPTION 'Duplicate stableQuestionId in clarification session: %', v_stable_q_id USING ERRCODE = '22023';
    END IF;
    v_seen_q_ids := array_append(v_seen_q_ids, v_stable_q_id);

    -- Optionally resolve live clarification_questions row for audit link
    SELECT cq.id, cq.requirement_id
    INTO v_source_q_uuid, v_target_req_uuid
    FROM public.clarification_questions cq
    WHERE cq.project_id = p_project_id
      AND cq.stable_question_id = v_stable_q_id;

    v_target_source_req_id := NULLIF(trim(COALESCE(v_q->>'targetSourceRequirementId', v_q->>'requirementId', '')), '');

    IF v_target_source_req_id IS NOT NULL AND v_target_source_req_id <> 'manual' THEN
      SELECT r.id INTO v_target_req_uuid
      FROM public.requirements r
      WHERE r.project_id = p_project_id
        AND r.source_requirement_id = v_target_source_req_id;

      IF v_target_req_uuid IS NULL THEN
        RAISE EXCEPTION 'Invalid target requirement reference for project: %', v_target_source_req_id USING ERRCODE = '23503';
      END IF;
    ELSIF v_target_req_uuid IS NOT NULL THEN
      SELECT r.source_requirement_id INTO v_target_source_req_id
      FROM public.requirements r
      WHERE r.id = v_target_req_uuid
        AND r.project_id = p_project_id;
    ELSE
      v_target_req_uuid := NULL;
      v_target_source_req_id := NULL;
    END IF;

    INSERT INTO public.clarification_session_questions (
      session_id,
      project_id,
      stable_question_id,
      source_question_id,
      target_requirement_id,
      target_source_requirement_id,
      question_text,
      priority,
      reason,
      is_required,
      sort_order
    )
    VALUES (
      v_session_id,
      p_project_id,
      v_stable_q_id,
      v_source_q_uuid,
      v_target_req_uuid,
      v_target_source_req_id,
      trim(COALESCE(v_q->>'questionText', v_q->>'question', '')),
      COALESCE(NULLIF(trim(v_q->>'priority'), ''), 'MEDIUM'),
      COALESCE(v_q->>'reason', ''),
      COALESCE((v_q->>'isRequired')::BOOLEAN, true),
      v_idx
    );

    v_idx := v_idx + 1;
  END LOOP;

  RETURN v_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_clarification_session(UUID, TEXT, TIMESTAMPTZ, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_clarification_session(UUID, TEXT, TIMESTAMPTZ, TEXT, JSONB) TO authenticated, service_role;

-- 10b. Revoke an active clarification session (owner-authenticated)
CREATE OR REPLACE FUNCTION public.revoke_clarification_session(
  p_session_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_status TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to revoke clarification session' USING ERRCODE = '42501';
  END IF;

  SELECT s.status INTO v_status
  FROM public.clarification_sessions s
  INNER JOIN public.projects p ON p.id = s.project_id
  WHERE s.id = p_session_id
    AND p.user_id = v_user_id
  FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clarification session not found or access denied' USING ERRCODE = '42501';
  END IF;

  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'Only active clarification sessions can be revoked (current status: %)', v_status USING ERRCODE = '22023';
  END IF;

  UPDATE public.clarification_sessions
  SET
    status = 'revoked',
    revoked_at = NOW()
  WHERE id = p_session_id;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_clarification_session(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_clarification_session(UUID) TO authenticated, service_role;

-- 10c. Submit clarification answers atomically via verified token hash (service_role ONLY)
CREATE OR REPLACE FUNCTION public.submit_clarification_answers(
  p_token_hash TEXT,
  p_answers JSONB
)
RETURNS TABLE (
  session_id UUID,
  project_id UUID,
  answer_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session RECORD;
  v_ans JSONB;
  v_question_id UUID;
  v_ans_status TEXT;
  v_ans_text TEXT;
  v_inserted INTEGER := 0;
  v_missing_required INTEGER := 0;
  v_seen_q_ids UUID[] := '{}';
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid clarification session token hash' USING ERRCODE = '22023';
  END IF;

  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) = 0 THEN
    RAISE EXCEPTION 'Answers payload must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  SELECT s.* INTO v_session
  FROM public.clarification_sessions s
  WHERE s.token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clarification session not found' USING ERRCODE = '42501';
  END IF;

  IF v_session.status <> 'active' THEN
    RAISE EXCEPTION 'Clarification session is no longer active (status: %)', v_session.status USING ERRCODE = '22023';
  END IF;

  IF v_session.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Clarification session has expired' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.clarification_answers a
    WHERE a.session_id = v_session.id
  ) THEN
    RAISE EXCEPTION 'Clarification session answers have already been submitted' USING ERRCODE = '23505';
  END IF;

  FOR v_ans IN SELECT * FROM jsonb_array_elements(p_answers)
  LOOP
    v_question_id := NULLIF(trim(COALESCE(v_ans->>'sessionQuestionId', '')), '')::UUID;

    IF v_question_id = ANY(v_seen_q_ids) THEN
      RAISE EXCEPTION 'Duplicate answer submitted for question %', v_question_id USING ERRCODE = '23505';
    END IF;
    v_seen_q_ids := array_append(v_seen_q_ids, v_question_id);

    IF NOT EXISTS (
      SELECT 1 FROM public.clarification_session_questions sq
      WHERE sq.id = v_question_id
        AND sq.session_id = v_session.id
        AND sq.project_id = v_session.project_id
    ) THEN
      RAISE EXCEPTION 'Question % does not belong to this clarification session', v_question_id USING ERRCODE = '23503';
    END IF;

    v_ans_status := v_ans->>'answerStatus';
    v_ans_text := NULLIF(trim(COALESCE(v_ans->>'answerText', '')), '');

    INSERT INTO public.clarification_answers (
      session_id,
      session_question_id,
      project_id,
      answer_status,
      answer_text
    )
    VALUES (
      v_session.id,
      v_question_id,
      v_session.project_id,
      v_ans_status,
      v_ans_text
    );

    v_inserted := v_inserted + 1;
  END LOOP;

  SELECT COUNT(*) INTO v_missing_required
  FROM public.clarification_session_questions sq
  WHERE sq.session_id = v_session.id
    AND sq.is_required = TRUE
    AND NOT EXISTS (
      SELECT 1 FROM public.clarification_answers a
      WHERE a.session_id = v_session.id
        AND a.session_question_id = sq.id
    );

  IF v_missing_required > 0 THEN
    RAISE EXCEPTION 'All required clarification questions must receive a response' USING ERRCODE = '22023';
  END IF;

  UPDATE public.clarification_sessions
  SET
    status = 'submitted',
    submitted_at = NOW()
  WHERE id = v_session.id;

  session_id := v_session.id;
  project_id := v_session.project_id;
  answer_count := v_inserted;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_clarification_answers(TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clarification_answers(TEXT, JSONB) TO service_role;

-- 10d. Stage pending requirement/brief change proposals (never auto-applies to scope)
CREATE OR REPLACE FUNCTION public.create_requirement_change_proposals(
  p_project_id UUID,
  p_session_id UUID,
  p_proposals JSONB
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
  v_target_type TEXT;
  v_target_req_uuid UUID;
  v_target_identifier TEXT;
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
  WHERE s.id = p_session_id AND s.project_id = p_project_id;

  IF NOT FOUND OR v_session_status <> 'submitted' THEN
    RAISE EXCEPTION 'Proposals can only be generated from a submitted session belonging to this project'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.scope_revision INTO v_scope_rev
  FROM public.projects p
  WHERE p.id = p_project_id;

  IF p_proposals IS NULL OR jsonb_typeof(p_proposals) <> 'array' OR jsonb_array_length(p_proposals) = 0 THEN
    RAISE EXCEPTION 'Proposals payload must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  FOR v_prop IN SELECT * FROM jsonb_array_elements(p_proposals)
  LOOP
    v_answer_id := (v_prop->>'sourceAnswerId')::UUID;
    IF NOT EXISTS (
      SELECT 1 FROM public.clarification_answers a
      WHERE a.id = v_answer_id
        AND a.session_id = p_session_id
        AND a.project_id = p_project_id
    ) THEN
      RAISE EXCEPTION 'Proposal sourceAnswerId % does not belong to session/project', v_answer_id USING ERRCODE = '23503';
    END IF;

    v_target_type := v_prop->>'targetType';
    v_target_identifier := trim(COALESCE(v_prop->>'targetIdentifier', ''));
    v_target_req_uuid := NULL;

    IF v_target_type = 'requirement' THEN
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

REVOKE ALL ON FUNCTION public.create_requirement_change_proposals(UUID, UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_requirement_change_proposals(UUID, UUID, JSONB) TO authenticated, service_role;

-- 10e. Review (approve or reject) a pending proposal transactionally with stale-proposal protection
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
    RAISE EXCEPTION 'Proposal has already been resolved (%)' , v_proposal.review_status USING ERRCODE = '22023';
  END IF;

  v_new_revision := v_project.scope_revision;

  IF p_decision = 'approved' THEN
    IF v_project.scope_revision <> v_proposal.base_scope_revision THEN
      RAISE EXCEPTION 'STALE_PROPOSAL: Project scope revision (%) no longer matches proposal baseline (%)',
        v_project.scope_revision, v_proposal.base_scope_revision
        USING ERRCODE = '40001';
    END IF;

    IF v_proposal.target_type = 'requirement' THEN
      IF v_proposal.target_requirement_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.requirements r
        WHERE r.id = v_proposal.target_requirement_id
          AND r.project_id = v_proposal.project_id
      ) THEN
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
        RAISE EXCEPTION 'Invalid target brief field: %', v_field_key USING ERRCODE = '22023';
      END IF;

      IF NOT (v_proposal.proposed_value ? 'value') THEN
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
          RAISE EXCEPTION 'STALE_PROPOSAL: Target deliverable no longer exists' USING ERRCODE = '40001';
        END IF;
      END IF;
    END IF;

    UPDATE public.projects
    SET scope_revision = scope_revision + 1
    WHERE id = v_proposal.project_id
    RETURNING scope_revision INTO v_new_revision;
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

REVOKE ALL ON FUNCTION public.review_requirement_change_proposal(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_requirement_change_proposal(UUID, TEXT) TO authenticated, service_role;
