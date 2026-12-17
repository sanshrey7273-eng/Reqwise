-- Phase 12.1: Multi-Message Client Thread Support — Database Foundation
-- Purely additive migration on top of Phase 11 (202612160004).
-- Target: isolated development database (Reqwise-Round3-Dev, fjafzenwowdlofkzqiiu).
--
-- Rollback notes (manual reverse order; never run against production):
--   DROP FUNCTION IF EXISTS public.apply_thread_reanalysis(UUID, INTEGER, JSONB, JSONB, JSONB, JSONB, UUID[]);
--   DROP FUNCTION IF EXISTS public.append_project_client_message(UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ);
--   DROP TABLE IF EXISTS public.requirement_evidence;
--   ALTER TABLE public.requirements DROP CONSTRAINT IF EXISTS fk_requirements_source_message_project;
--   ALTER TABLE public.requirements DROP COLUMN IF EXISTS source_message_id;
--   DROP TABLE IF EXISTS public.client_messages;

-- 1. Client Messages table (ordered immutable message thread per project)
CREATE TABLE IF NOT EXISTS public.client_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  sequence_number INTEGER NOT NULL CHECK (sequence_number >= 1),
  label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 80),
  source_type TEXT NOT NULL CHECK (
    source_type IN ('original_request', 'client_chat', 'follow_up_email', 'other')
  ),
  body TEXT NOT NULL CHECK (
    char_length(body) > 0
    AND char_length(body) <= 8000
    AND char_length(trim(body)) > 0
  ),
  client_sent_at TIMESTAMPTZ,
  analysis_status TEXT NOT NULL DEFAULT 'analyzed' CHECK (
    analysis_status IN ('pending_analysis', 'analyzed')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_client_messages_id_project UNIQUE (id, project_id),
  CONSTRAINT uq_client_messages_project_seq UNIQUE (project_id, sequence_number),
  CONSTRAINT chk_client_messages_seq1_original CHECK (
    (sequence_number = 1 AND source_type = 'original_request')
    OR (sequence_number > 1 AND source_type <> 'original_request')
  )
);

CREATE INDEX IF NOT EXISTS idx_client_messages_project_seq
  ON public.client_messages (project_id, sequence_number ASC);

CREATE OR REPLACE FUNCTION public.validate_client_message_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_original_request TEXT;
  v_msg_count INTEGER;
  v_total_chars BIGINT;
BEGIN
  SELECT p.original_request INTO v_original_request
  FROM public.projects p
  WHERE p.id = NEW.project_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent project not found for client message' USING ERRCODE = '23503';
  END IF;

  IF NEW.sequence_number = 1 AND NEW.body IS DISTINCT FROM v_original_request THEN
    RAISE EXCEPTION 'Message 1 body must match projects.original_request verbatim'
      USING ERRCODE = '22023';
  END IF;

  SELECT COUNT(*), COALESCE(SUM(char_length(cm.body)), 0)
  INTO v_msg_count, v_total_chars
  FROM public.client_messages cm
  WHERE cm.project_id = NEW.project_id;

  IF v_msg_count >= 10 THEN
    RAISE EXCEPTION 'MESSAGE_LIMIT_EXCEEDED: Maximum of 10 messages per project thread'
      USING ERRCODE = '22023';
  END IF;

  IF v_total_chars + char_length(NEW.body) > 24000 THEN
    RAISE EXCEPTION 'THREAD_SIZE_EXCEEDED: Combined message thread exceeds 24,000 characters'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_client_messages_validate_insert ON public.client_messages;
CREATE TRIGGER trg_client_messages_validate_insert
  BEFORE INSERT ON public.client_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_client_message_insert();

CREATE OR REPLACE FUNCTION public.prevent_client_message_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_trusted BOOLEAN := COALESCE(current_setting('reqwise.trusted_mutation', true), '') = '1';
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.project_id IS DISTINCT FROM OLD.project_id
    OR NEW.sequence_number IS DISTINCT FROM OLD.sequence_number
    OR NEW.label IS DISTINCT FROM OLD.label
    OR NEW.source_type IS DISTINCT FROM OLD.source_type
    OR NEW.body IS DISTINCT FROM OLD.body
    OR NEW.client_sent_at IS DISTINCT FROM OLD.client_sent_at
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'Client message evidence is immutable once persisted' USING ERRCODE = '42501';
  END IF;

  IF NEW.analysis_status IS DISTINCT FROM OLD.analysis_status AND NOT v_trusted THEN
    RAISE EXCEPTION 'analysis_status can only be modified by transactional server operations'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_client_messages_immutable ON public.client_messages;
CREATE TRIGGER trg_client_messages_immutable
  BEFORE UPDATE ON public.client_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_client_message_mutation();

-- 2. Backfill Message #1 for existing saved Round 2 / Phase 11 projects
INSERT INTO public.client_messages (
  project_id,
  sequence_number,
  label,
  source_type,
  body,
  analysis_status,
  created_at
)
SELECT
  p.id,
  1,
  'Original Request',
  'original_request',
  p.original_request,
  'analyzed',
  p.created_at
FROM public.projects p
WHERE NOT EXISTS (
  SELECT 1
  FROM public.client_messages cm
  WHERE cm.project_id = p.id
    AND cm.sequence_number = 1
);

-- 3. Extend public.requirements to support client_message provenance safely
ALTER TABLE public.requirements
  ADD COLUMN IF NOT EXISTS source_message_id UUID;

ALTER TABLE public.requirements
  DROP CONSTRAINT IF EXISTS fk_requirements_source_message_project;
ALTER TABLE public.requirements
  ADD CONSTRAINT fk_requirements_source_message_project
  FOREIGN KEY (source_message_id, project_id)
  REFERENCES public.client_messages (id, project_id)
  ON DELETE NO ACTION
  DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE public.requirements
  DROP CONSTRAINT IF EXISTS chk_requirements_provenance_type;
ALTER TABLE public.requirements
  ADD CONSTRAINT chk_requirements_provenance_type
  CHECK (
    provenance_type IN (
      'original_request',
      'client_message',
      'clarification_answer',
      'human_edit'
    )
  );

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
      AND source_message_id IS NULL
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
      AND provenance_type = 'client_message'
      AND source_message_id IS NOT NULL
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
      AND source_message_id IS NULL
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
  v_message_body TEXT;
  v_trusted BOOLEAN := COALESCE(current_setting('reqwise.trusted_mutation', true), '') = '1';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user = 'authenticated' AND NOT v_trusted THEN
      IF NEW.provenance_type <> 'original_request'
        OR NEW.source_answer_id IS NOT NULL
        OR NEW.source_message_id IS NOT NULL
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
        OR NEW.source_message_id IS DISTINCT FROM OLD.source_message_id
        OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
        OR NEW.status IS DISTINCT FROM OLD.status
      THEN
        RAISE EXCEPTION 'Protected requirement provenance and status cannot be modified directly outside transactional RPC'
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
  ELSIF NEW.provenance_type = 'client_message' THEN
    SELECT cm.body INTO v_message_body
    FROM public.client_messages cm
    WHERE cm.id = NEW.source_message_id
      AND cm.project_id = NEW.project_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Message-derived requirement must reference a valid client message in the same project'
        USING ERRCODE = '23503';
    END IF;

    IF NEW.evidence_quote IS NULL OR position(NEW.evidence_quote in v_message_body) = 0 THEN
      RAISE EXCEPTION 'Message-derived requirement evidence_quote must match text in the referenced message'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Multi-source Requirement Evidence table
CREATE TABLE IF NOT EXISTS public.requirement_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  requirement_id UUID NOT NULL,
  message_id UUID NOT NULL,
  evidence_quote TEXT NOT NULL CHECK (
    char_length(trim(evidence_quote)) > 0 AND char_length(evidence_quote) <= 600
  ),
  evidence_start INTEGER NOT NULL CHECK (evidence_start >= 0),
  evidence_end INTEGER NOT NULL CHECK (evidence_end > evidence_start),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_req_evidence_req_project
    FOREIGN KEY (requirement_id, project_id)
    REFERENCES public.requirements (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_req_evidence_msg_project
    FOREIGN KEY (message_id, project_id)
    REFERENCES public.client_messages (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT uq_req_evidence_unique
    UNIQUE (requirement_id, message_id, evidence_start, evidence_end)
);

CREATE INDEX IF NOT EXISTS idx_req_evidence_project_req
  ON public.requirement_evidence (project_id, requirement_id, sort_order ASC);

CREATE INDEX IF NOT EXISTS idx_req_evidence_message
  ON public.requirement_evidence (message_id);

CREATE OR REPLACE FUNCTION public.validate_requirement_evidence_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_msg_body TEXT;
BEGIN
  SELECT cm.body INTO v_msg_body
  FROM public.client_messages cm
  WHERE cm.id = NEW.message_id
    AND cm.project_id = NEW.project_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evidence message reference does not belong to this project'
      USING ERRCODE = '23503';
  END IF;

  IF NEW.evidence_quote IS NULL OR position(NEW.evidence_quote in v_msg_body) = 0 THEN
    RAISE EXCEPTION 'Evidence quote must exist verbatim within the declared source message'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_requirement_evidence_validate ON public.requirement_evidence;
CREATE TRIGGER trg_requirement_evidence_validate
  BEFORE INSERT OR UPDATE ON public.requirement_evidence
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_requirement_evidence_row();

-- Backfill requirement_evidence for existing original_request requirements
INSERT INTO public.requirement_evidence (
  project_id,
  requirement_id,
  message_id,
  evidence_quote,
  evidence_start,
  evidence_end,
  sort_order
)
SELECT
  r.project_id,
  r.id,
  cm.id,
  r.evidence_quote,
  r.evidence_start,
  r.evidence_end,
  0
FROM public.requirements r
JOIN public.client_messages cm
  ON cm.project_id = r.project_id
 AND cm.sequence_number = 1
WHERE r.provenance_type = 'original_request'
  AND r.status IN ('confirmed', 'unclear')
  AND r.evidence_quote IS NOT NULL
  AND r.evidence_start IS NOT NULL
  AND r.evidence_end IS NOT NULL
  AND position(r.evidence_quote in cm.body) > 0
ON CONFLICT (requirement_id, message_id, evidence_start, evidence_end) DO NOTHING;

-- 5. RLS & least-privilege grants (SELECT-only for authenticated owners; zero direct writes or anon access)
ALTER TABLE public.client_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirement_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS client_messages_select_own ON public.client_messages;
CREATE POLICY client_messages_select_own
  ON public.client_messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = client_messages.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS requirement_evidence_select_own ON public.requirement_evidence;
CREATE POLICY requirement_evidence_select_own
  ON public.requirement_evidence
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirement_evidence.project_id
        AND p.user_id = (SELECT auth.uid())
    )
  );

REVOKE ALL ON public.client_messages FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.requirement_evidence FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.client_messages TO authenticated;
GRANT SELECT ON public.requirement_evidence TO authenticated;

GRANT ALL ON public.client_messages TO service_role;
GRANT ALL ON public.requirement_evidence TO service_role;

-- 6. Backward-compatible save_project_analysis supporting optional multi-message threads on initial creation
DROP FUNCTION IF EXISTS public.save_project_analysis(
  UUID, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB
);

CREATE OR REPLACE FUNCTION public.save_project_analysis(
  p_project_id UUID,
  p_title TEXT,
  p_original_request TEXT,
  p_original_analysis JSONB,
  p_brief_json JSONB,
  p_requirements JSONB,
  p_deliverables JSONB,
  p_questions JSONB,
  p_messages JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_project_id UUID;
  v_req JSONB;
  v_deliv JSONB;
  v_q JSONB;
  v_msg JSONB;
  v_ev JSONB;
  v_idx INTEGER;
  v_msg_seq INTEGER;
  v_msg_uuid UUID;
  v_msg1_uuid UUID;
  v_msg_map JSONB := '{}'::jsonb;
  v_req_uuid UUID;
  v_primary_msg_uuid UUID;
  v_primary_msg_key TEXT;
  v_provenance TEXT;
  v_source_req_id TEXT;
  v_source_type TEXT;
  v_stable_q_id TEXT;
  v_keep_q_ids TEXT[] := '{}';
  v_ev_idx INTEGER;
  v_ev_msg_uuid UUID;
  v_client_sent TIMESTAMPTZ;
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

    IF p_messages IS NOT NULL AND jsonb_typeof(p_messages) <> 'array' THEN
      RAISE EXCEPTION 'messages must be a JSON array when supplied' USING ERRCODE = '22023';
    END IF;

    PERFORM set_config('reqwise.trusted_mutation', '1', true);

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

    -- Insert canonical Message 1 + optional follow-ups 2..N
    IF p_messages IS NULL OR jsonb_array_length(p_messages) = 0 THEN
      INSERT INTO public.client_messages (
        project_id, sequence_number, label, source_type, body, analysis_status
      )
      VALUES (
        v_project_id, 1, 'Original Request', 'original_request', p_original_request, 'analyzed'
      )
      RETURNING id INTO v_msg1_uuid;
      v_msg_map := jsonb_build_object('msg-1', v_msg1_uuid::text, 'seq:1', v_msg1_uuid::text);
    ELSE
      IF jsonb_array_length(p_messages) > 10 THEN
        RAISE EXCEPTION 'MESSAGE_LIMIT_EXCEEDED: Maximum 10 messages allowed' USING ERRCODE = '22023';
      END IF;

      v_msg_seq := 1;
      FOR v_msg IN SELECT * FROM jsonb_array_elements(p_messages)
      LOOP
        v_client_sent := NULL;
        IF NULLIF(trim(COALESCE(v_msg->>'clientSentAt', '')), '') IS NOT NULL THEN
          BEGIN
            v_client_sent := (v_msg->>'clientSentAt')::TIMESTAMPTZ;
          EXCEPTION WHEN OTHERS THEN
            v_client_sent := NULL;
          END;
        END IF;

        IF v_msg_seq = 1 THEN
          INSERT INTO public.client_messages (
            project_id, sequence_number, label, source_type, body, client_sent_at, analysis_status
          )
          VALUES (
            v_project_id,
            1,
            COALESCE(NULLIF(trim(v_msg->>'label'), ''), 'Original Request'),
            'original_request',
            p_original_request,
            v_client_sent,
            'analyzed'
          )
          RETURNING id INTO v_msg_uuid;
          v_msg1_uuid := v_msg_uuid;
        ELSE
          INSERT INTO public.client_messages (
            project_id, sequence_number, label, source_type, body, client_sent_at, analysis_status
          )
          VALUES (
            v_project_id,
            v_msg_seq,
            COALESCE(NULLIF(trim(v_msg->>'label'), ''), 'Follow-up Message ' || v_msg_seq),
            COALESCE(NULLIF(trim(v_msg->>'sourceType'), ''), 'other'),
            v_msg->>'body',
            v_client_sent,
            'analyzed'
          )
          RETURNING id INTO v_msg_uuid;
        END IF;

        IF NULLIF(trim(COALESCE(v_msg->>'id', '')), '') IS NOT NULL THEN
          v_msg_map := v_msg_map || jsonb_build_object(v_msg->>'id', v_msg_uuid::text);
        END IF;
        v_msg_map := v_msg_map || jsonb_build_object('seq:' || v_msg_seq::text, v_msg_uuid::text);
        v_msg_seq := v_msg_seq + 1;
      END LOOP;
    END IF;

    v_idx := 0;
    FOR v_req IN SELECT * FROM jsonb_array_elements(p_requirements)
    LOOP
      v_primary_msg_uuid := NULL;
      v_provenance := 'original_request';

      IF v_req->>'status' IN ('confirmed', 'unclear') THEN
        IF v_req ? 'evidenceReferences' AND jsonb_typeof(v_req->'evidenceReferences') = 'array' AND jsonb_array_length(v_req->'evidenceReferences') > 0 THEN
          v_primary_msg_key := v_req->'evidenceReferences'->0->>'messageId';
          IF v_primary_msg_key IS NOT NULL AND v_msg_map ? v_primary_msg_key THEN
            v_primary_msg_uuid := (v_msg_map->>v_primary_msg_key)::UUID;
          END IF;
        END IF;

        IF v_primary_msg_uuid IS NULL THEN
          v_primary_msg_uuid := v_msg1_uuid;
        END IF;

        IF v_primary_msg_uuid IS DISTINCT FROM v_msg1_uuid THEN
          v_provenance := 'client_message';
        END IF;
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
        source_message_id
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
        v_provenance,
        CASE WHEN v_req->>'status' IN ('confirmed', 'unclear') THEN v_primary_msg_uuid ELSE NULL END
      )
      RETURNING id INTO v_req_uuid;

      IF v_req->>'status' IN ('confirmed', 'unclear') THEN
        IF v_req ? 'evidenceReferences' AND jsonb_typeof(v_req->'evidenceReferences') = 'array' AND jsonb_array_length(v_req->'evidenceReferences') > 0 THEN
          v_ev_idx := 0;
          FOR v_ev IN SELECT * FROM jsonb_array_elements(v_req->'evidenceReferences')
          LOOP
            v_ev_msg_uuid := NULL;
            IF v_msg_map ? (v_ev->>'messageId') THEN
              v_ev_msg_uuid := (v_msg_map->>(v_ev->>'messageId'))::UUID;
            END IF;
            IF v_ev_msg_uuid IS NULL THEN
              RAISE EXCEPTION 'Invalid evidence message reference: %', v_ev->>'messageId' USING ERRCODE = '23503';
            END IF;

            INSERT INTO public.requirement_evidence (
              project_id, requirement_id, message_id, evidence_quote, evidence_start, evidence_end, sort_order
            )
            VALUES (
              v_project_id,
              v_req_uuid,
              v_ev_msg_uuid,
              v_ev->>'evidenceQuote',
              (v_ev->>'evidenceStart')::INTEGER,
              (v_ev->>'evidenceEnd')::INTEGER,
              v_ev_idx
            )
            ON CONFLICT (requirement_id, message_id, evidence_start, evidence_end) DO NOTHING;
            v_ev_idx := v_ev_idx + 1;
          END LOOP;
        ELSIF NULLIF(v_req->>'evidenceQuote', '') IS NOT NULL
          AND jsonb_typeof(v_req->'evidenceStart') = 'number'
          AND jsonb_typeof(v_req->'evidenceEnd') = 'number'
        THEN
          INSERT INTO public.requirement_evidence (
            project_id, requirement_id, message_id, evidence_quote, evidence_start, evidence_end, sort_order
          )
          VALUES (
            v_project_id,
            v_req_uuid,
            v_primary_msg_uuid,
            v_req->>'evidenceQuote',
            (v_req->>'evidenceStart')::INTEGER,
            (v_req->>'evidenceEnd')::INTEGER,
            0
          )
          ON CONFLICT (requirement_id, message_id, evidence_start, evidence_end) DO NOTHING;
        END IF;
      END IF;

      v_idx := v_idx + 1;
    END LOOP;
  ELSE
    SELECT id INTO v_project_id
    FROM public.projects
    WHERE id = p_project_id AND user_id = v_user_id
    FOR UPDATE;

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

  -- Upsert clarification questions using stable_question_id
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
      sort_order = EXCLUDED.sort_order,
      updated_at = NOW();

    v_idx := v_idx + 1;
  END LOOP;

  PERFORM set_config('reqwise.trusted_mutation', '0', true);
  RETURN v_project_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_project_analysis(
  UUID, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.save_project_analysis(
  UUID, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB
) TO authenticated, service_role;

-- 7. Concurrency-safe RPC to append a follow-up client message to an existing saved project
CREATE OR REPLACE FUNCTION public.append_project_client_message(
  p_project_id UUID,
  p_source_type TEXT,
  p_label TEXT,
  p_body TEXT,
  p_client_sent_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  project_id UUID,
  sequence_number INTEGER,
  label TEXT,
  source_type TEXT,
  body TEXT,
  client_sent_at TIMESTAMPTZ,
  analysis_status TEXT,
  created_at TIMESTAMPTZ,
  scope_revision INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_project RECORD;
  v_next_seq INTEGER;
  v_inserted RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to append client message' USING ERRCODE = '42501';
  END IF;

  IF p_source_type NOT IN ('client_chat', 'follow_up_email', 'other') THEN
    RAISE EXCEPTION 'Follow-up source_type must be client_chat, follow_up_email, or other'
      USING ERRCODE = '22023';
  END IF;

  IF p_label IS NULL OR char_length(trim(p_label)) = 0 OR char_length(trim(p_label)) > 80 THEN
    RAISE EXCEPTION 'Message label must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF p_body IS NULL OR char_length(p_body) = 0 OR char_length(trim(p_body)) = 0 OR char_length(p_body) > 8000 THEN
    RAISE EXCEPTION 'Follow-up message body must be between 1 and 8000 characters'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.* INTO v_project
  FROM public.projects p
  WHERE p.id = p_project_id
    AND p.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found or access denied' USING ERRCODE = '42501';
  END IF;

  -- Lazily ensure Message 1 exists for legacy projects created prior to Phase 12
  IF NOT EXISTS (
    SELECT 1 FROM public.client_messages cm
    WHERE cm.project_id = p_project_id AND cm.sequence_number = 1
  ) THEN
    INSERT INTO public.client_messages (
      project_id, sequence_number, label, source_type, body, analysis_status, created_at
    )
    VALUES (
      p_project_id, 1, 'Original Request', 'original_request', v_project.original_request, 'analyzed', v_project.created_at
    );
  END IF;

  SELECT COALESCE(MAX(cm.sequence_number), 1) + 1 INTO v_next_seq
  FROM public.client_messages cm
  WHERE cm.project_id = p_project_id;

  INSERT INTO public.client_messages (
    project_id,
    sequence_number,
    label,
    source_type,
    body,
    client_sent_at,
    analysis_status
  )
  VALUES (
    p_project_id,
    v_next_seq,
    trim(p_label),
    p_source_type,
    p_body,
    p_client_sent_at,
    'pending_analysis'
  )
  RETURNING * INTO v_inserted;

  RETURN QUERY SELECT
    v_inserted.id,
    v_inserted.project_id,
    v_inserted.sequence_number,
    v_inserted.label,
    v_inserted.source_type,
    v_inserted.body,
    v_inserted.client_sent_at,
    v_inserted.analysis_status,
    v_inserted.created_at,
    v_project.scope_revision;
END;
$$;

REVOKE ALL ON FUNCTION public.append_project_client_message(
  UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.append_project_client_message(
  UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ
) TO authenticated, service_role;

-- 8. Transactional RPC to apply multi-message thread reanalysis while preserving approved clarification scope & stale-revision locks
CREATE OR REPLACE FUNCTION public.apply_thread_reanalysis(
  p_project_id UUID,
  p_expected_scope_revision INTEGER,
  p_brief_json JSONB,
  p_requirements JSONB,
  p_deliverables JSONB,
  p_questions JSONB,
  p_mark_message_ids UUID[] DEFAULT NULL
)
RETURNS TABLE (
  new_scope_revision INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_project RECORD;
  v_req JSONB;
  v_deliv JSONB;
  v_q JSONB;
  v_ev JSONB;
  v_idx INTEGER;
  v_ev_idx INTEGER;
  v_source_req_id TEXT;
  v_existing_req RECORD;
  v_req_exists BOOLEAN;
  v_req_uuid UUID;
  v_primary_msg_uuid UUID;
  v_provenance TEXT;
  v_keep_source_req_ids TEXT[] := '{}';
  v_keep_q_ids TEXT[] := '{}';
  v_source_type TEXT;
  v_stable_q_id TEXT;
  v_new_revision INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required for thread reanalysis' USING ERRCODE = '42501';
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
    RAISE EXCEPTION 'STALE_SCOPE_REVISION: Project scope revision (%) changed before reanalysis could be applied (%)',
      v_project.scope_revision, p_expected_scope_revision
      USING ERRCODE = '40001';
  END IF;

  IF p_brief_json IS NULL OR jsonb_typeof(p_brief_json) <> 'object'
    OR p_requirements IS NULL OR jsonb_typeof(p_requirements) <> 'array'
    OR p_deliverables IS NULL OR jsonb_typeof(p_deliverables) <> 'array'
    OR p_questions IS NULL OR jsonb_typeof(p_questions) <> 'array'
  THEN
    RAISE EXCEPTION 'Invalid thread reanalysis payload shape' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('reqwise.trusted_mutation', '1', true);

  -- Preserve all existing clarification_answer / human_edit source_requirement_ids
  SELECT ARRAY_AGG(r.source_requirement_id) INTO v_keep_source_req_ids
  FROM public.requirements r
  WHERE r.project_id = p_project_id
    AND r.provenance_type IN ('clarification_answer', 'human_edit');

  v_keep_source_req_ids := COALESCE(v_keep_source_req_ids, '{}');

  FOR v_req IN SELECT * FROM jsonb_array_elements(p_requirements)
  LOOP
    v_source_req_id := NULLIF(trim(COALESCE(v_req->>'id', '')), '');
    IF v_source_req_id IS NOT NULL AND NOT (v_source_req_id = ANY(v_keep_source_req_ids)) THEN
      v_keep_source_req_ids := array_append(v_keep_source_req_ids, v_source_req_id);
    END IF;
  END LOOP;

  -- Delete removed non-approved AI/message requirements cleanly
  DELETE FROM public.requirements r
  WHERE r.project_id = p_project_id
    AND r.provenance_type IN ('original_request', 'client_message')
    AND NOT (r.source_requirement_id = ANY(v_keep_source_req_ids));

  -- Clear non-approved evidence rows cleanly before re-inserting verified references
  DELETE FROM public.requirement_evidence re
  USING public.requirements r
  WHERE re.requirement_id = r.id
    AND re.project_id = p_project_id
    AND r.project_id = p_project_id
    AND r.provenance_type IN ('original_request', 'client_message');

  v_idx := 0;
  FOR v_req IN SELECT * FROM jsonb_array_elements(p_requirements)
  LOOP
    v_source_req_id := v_req->>'id';

    SELECT r.id, r.provenance_type INTO v_existing_req
    FROM public.requirements r
    WHERE r.project_id = p_project_id
      AND r.source_requirement_id = v_source_req_id;
    v_req_exists := FOUND;

    -- Never overwrite approved clarification-answer or human-edit requirements
    IF v_req_exists AND v_existing_req.provenance_type IN ('clarification_answer', 'human_edit') THEN
      UPDATE public.requirements
      SET sort_order = v_idx
      WHERE id = v_existing_req.id AND project_id = p_project_id;
      v_idx := v_idx + 1;
      CONTINUE;
    END IF;

    v_primary_msg_uuid := NULL;
    v_provenance := 'original_request';
    IF v_req->>'status' IN ('confirmed', 'unclear') THEN
      IF v_req ? 'evidenceReferences'
        AND jsonb_typeof(v_req->'evidenceReferences') = 'array'
        AND jsonb_array_length(v_req->'evidenceReferences') > 0
      THEN
        v_primary_msg_uuid := NULLIF(trim(COALESCE(v_req->'evidenceReferences'->0->>'messageId', '')), '')::UUID;
      END IF;

      IF v_primary_msg_uuid IS NULL THEN
        SELECT cm.id INTO v_primary_msg_uuid
        FROM public.client_messages cm
        WHERE cm.project_id = p_project_id AND cm.sequence_number = 1;
      END IF;

      IF EXISTS (
        SELECT 1 FROM public.client_messages cm
        WHERE cm.id = v_primary_msg_uuid
          AND cm.project_id = p_project_id
          AND cm.sequence_number > 1
      ) THEN
        v_provenance := 'client_message';
      ELSE
        v_provenance := 'original_request';
      END IF;
    END IF;

    IF v_req_exists THEN
      UPDATE public.requirements
      SET
        category = v_req->>'category',
        title = v_req->>'title',
        description = v_req->>'description',
        status = v_req->>'status',
        evidence_quote = NULLIF(v_req->>'evidenceQuote', ''),
        evidence_start = CASE WHEN v_req ? 'evidenceStart' AND jsonb_typeof(v_req->'evidenceStart') = 'number'
          THEN (v_req->>'evidenceStart')::INTEGER ELSE NULL END,
        evidence_end = CASE WHEN v_req ? 'evidenceEnd' AND jsonb_typeof(v_req->'evidenceEnd') = 'number'
          THEN (v_req->>'evidenceEnd')::INTEGER ELSE NULL END,
        verification_status = v_req->>'verificationStatus',
        explanation = v_req->>'explanation',
        sort_order = v_idx,
        provenance_type = v_provenance,
        source_message_id = CASE WHEN v_req->>'status' IN ('confirmed', 'unclear') THEN v_primary_msg_uuid ELSE NULL END
      WHERE id = v_existing_req.id AND project_id = p_project_id
      RETURNING id INTO v_req_uuid;
    ELSE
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
        source_message_id
      )
      VALUES (
        p_project_id,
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
        CASE WHEN v_req->>'status' IN ('confirmed', 'unclear') THEN v_primary_msg_uuid ELSE NULL END
      )
      RETURNING id INTO v_req_uuid;
    END IF;

    IF v_req->>'status' IN ('confirmed', 'unclear')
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
          p_project_id,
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

  -- Rebuild deliverables referencing surviving requirements
  DELETE FROM public.deliverables WHERE project_id = p_project_id;
  v_idx := 0;
  FOR v_deliv IN SELECT * FROM jsonb_array_elements(p_deliverables)
  LOOP
    v_source_type := COALESCE(NULLIF(v_deliv->>'source', ''), 'ai');
    v_source_req_id := NULLIF(v_deliv->>'requirementId', '');
    v_req_uuid := NULL;

    IF v_source_type = 'ai' AND v_source_req_id IS NOT NULL AND v_source_req_id <> 'manual' THEN
      SELECT r.id INTO v_req_uuid
      FROM public.requirements r
      WHERE r.project_id = p_project_id
        AND r.source_requirement_id = v_source_req_id;

      IF v_req_uuid IS NULL THEN
        RAISE EXCEPTION 'Invalid requirement reference in deliverable: %', v_source_req_id USING ERRCODE = '23503';
      END IF;
    END IF;

    INSERT INTO public.deliverables (
      project_id, requirement_id, title, is_completed, source_type, is_edited, sort_order
    )
    VALUES (
      p_project_id,
      v_req_uuid,
      v_deliv->>'title',
      COALESCE((v_deliv->>'isCompleted')::BOOLEAN, false),
      v_source_type,
      COALESCE((v_deliv->>'isEdited')::BOOLEAN, false),
      v_idx
    );
    v_idx := v_idx + 1;
  END LOOP;

  -- Preserve stable_question_id on clarification_questions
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

  IF array_length(v_keep_q_ids, 1) IS NULL THEN
    DELETE FROM public.clarification_questions WHERE project_id = p_project_id;
  ELSE
    DELETE FROM public.clarification_questions
    WHERE project_id = p_project_id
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
      WHERE r.project_id = p_project_id
        AND r.source_requirement_id = v_source_req_id;

      IF v_req_uuid IS NULL THEN
        RAISE EXCEPTION 'Invalid requirement reference in question: %', v_source_req_id USING ERRCODE = '23503';
      END IF;
    END IF;

    INSERT INTO public.clarification_questions (
      project_id, requirement_id, stable_question_id, question, priority, reason, source_type, is_edited, sort_order
    )
    VALUES (
      p_project_id,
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

  -- Mark thread messages analyzed & bump scope_revision
  UPDATE public.client_messages
  SET analysis_status = 'analyzed'
  WHERE project_id = p_project_id
    AND (p_mark_message_ids IS NULL OR id = ANY(p_mark_message_ids));

  UPDATE public.projects
  SET
    brief_json = p_brief_json,
    scope_revision = scope_revision + 1
  WHERE id = p_project_id AND user_id = v_user_id
  RETURNING scope_revision INTO v_new_revision;

  PERFORM set_config('reqwise.trusted_mutation', '0', true);
  RETURN QUERY SELECT v_new_revision;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_thread_reanalysis(
  UUID, INTEGER, JSONB, JSONB, JSONB, JSONB, UUID[]
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.apply_thread_reanalysis(
  UUID, INTEGER, JSONB, JSONB, JSONB, JSONB, UUID[]
) TO authenticated, service_role;
