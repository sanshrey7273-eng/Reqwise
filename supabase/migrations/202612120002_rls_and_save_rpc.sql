-- Reqwise Phase 3: Row Level Security Policies & Atomic Project Save Function

-- 1. Enable RLS on all 5 core tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clarification_questions ENABLE ROW LEVEL SECURITY;

-- 2. Profiles RLS policies
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_delete_own"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (auth.uid() = id);

-- 3. Projects RLS policies
CREATE POLICY "projects_select_own"
  ON public.projects FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "projects_insert_own"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "projects_update_own"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "projects_delete_own"
  ON public.projects FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 4. Requirements RLS policies (parent ownership check)
CREATE POLICY "requirements_select_own"
  ON public.requirements FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirements.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "requirements_insert_own"
  ON public.requirements FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirements.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "requirements_update_own"
  ON public.requirements FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirements.project_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirements.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "requirements_delete_own"
  ON public.requirements FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = requirements.project_id AND p.user_id = auth.uid()
    )
  );

-- 5. Deliverables RLS policies (parent ownership check)
CREATE POLICY "deliverables_select_own"
  ON public.deliverables FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = deliverables.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "deliverables_insert_own"
  ON public.deliverables FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = deliverables.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "deliverables_update_own"
  ON public.deliverables FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = deliverables.project_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = deliverables.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "deliverables_delete_own"
  ON public.deliverables FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = deliverables.project_id AND p.user_id = auth.uid()
    )
  );

-- 6. Clarification questions RLS policies (parent ownership check)
CREATE POLICY "questions_select_own"
  ON public.clarification_questions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_questions.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "questions_insert_own"
  ON public.clarification_questions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_questions.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "questions_update_own"
  ON public.clarification_questions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_questions.project_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_questions.project_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "questions_delete_own"
  ON public.clarification_questions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = clarification_questions.project_id AND p.user_id = auth.uid()
    )
  );

-- 7. Atomic transactional save RPC (SECURITY INVOKER preserves RLS)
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
        sort_order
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
        v_idx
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
      brief_json = p_brief_json
    WHERE id = v_project_id AND user_id = v_user_id;

    DELETE FROM public.deliverables WHERE project_id = v_project_id;
    DELETE FROM public.clarification_questions WHERE project_id = v_project_id;
  END IF;

  -- Insert deliverables linked to project requirements (or NULL for manual items)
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

  -- Insert clarification questions linked to project requirements (or NULL for manual questions)
  v_idx := 0;
  FOR v_q IN SELECT * FROM jsonb_array_elements(p_questions)
  LOOP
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
      v_q->>'question',
      v_q->>'priority',
      v_q->>'reason',
      v_source_type,
      COALESCE((v_q->>'isEdited')::BOOLEAN, false),
      v_idx
    );
    v_idx := v_idx + 1;
  END LOOP;

  RETURN v_project_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_project_analysis(UUID, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_project_analysis(UUID, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB) TO authenticated;
