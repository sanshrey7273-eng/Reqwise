-- Reqwise Phase 3: Core Schema, Constraints, Indexes, and Triggers

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Timestamp trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile row on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 3. Projects table
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  original_request TEXT NOT NULL CHECK (char_length(original_request) > 0 AND char_length(original_request) <= 8000),
  original_analysis JSONB NOT NULL,
  brief_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_user_updated
  ON public.projects (user_id, updated_at DESC);

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent ownership tampering or mutating the immutable original request/analysis snapshot
CREATE OR REPLACE FUNCTION public.protect_project_immutables()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Project ownership cannot be modified';
  END IF;
  IF NEW.original_request IS DISTINCT FROM OLD.original_request THEN
    RAISE EXCEPTION 'original_request is immutable after project creation';
  END IF;
  IF NEW.original_analysis IS DISTINCT FROM OLD.original_analysis THEN
    RAISE EXCEPTION 'original_analysis is immutable after project creation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_projects_protect_immutables
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_project_immutables();

-- 4. Requirements table
CREATE TABLE IF NOT EXISTS public.requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  source_requirement_id TEXT NOT NULL CHECK (char_length(trim(source_requirement_id)) BETWEEN 1 AND 64),
  category TEXT NOT NULL CHECK (
    category IN (
      'objective',
      'project_type',
      'scope',
      'pages',
      'features',
      'design',
      'content_ownership',
      'timeline',
      'budget',
      'constraints',
      'responsibilities',
      'acceptance_criteria',
      'exclusions'
    )
  ),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'unclear', 'missing')),
  evidence_quote TEXT,
  evidence_start INTEGER,
  evidence_end INTEGER,
  verification_status TEXT NOT NULL CHECK (
    verification_status IN ('verified', 'flagged', 'rejected', 'not_applicable')
  ),
  explanation TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_requirements_project_source UNIQUE (project_id, source_requirement_id),
  CONSTRAINT uq_requirements_id_project UNIQUE (id, project_id),
  CONSTRAINT chk_requirements_evidence_consistency CHECK (
    (status = 'missing' AND evidence_quote IS NULL AND evidence_start IS NULL AND evidence_end IS NULL)
    OR
    (status IN ('confirmed', 'unclear') AND evidence_quote IS NOT NULL AND evidence_start IS NOT NULL AND evidence_end IS NOT NULL AND evidence_start >= 0 AND evidence_end > evidence_start)
  )
);

CREATE INDEX IF NOT EXISTS idx_requirements_project_order
  ON public.requirements (project_id, sort_order);

-- 5. Deliverables table (composite FK enforces same-project requirement reference)
CREATE TABLE IF NOT EXISTS public.deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  requirement_id UUID,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  is_completed BOOLEAN NOT NULL DEFAULT false,
  source_type TEXT NOT NULL CHECK (source_type IN ('ai', 'manual')),
  is_edited BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_deliverables_same_project_req
    FOREIGN KEY (requirement_id, project_id)
    REFERENCES public.requirements (id, project_id)
    ON DELETE SET NULL (requirement_id),
  CONSTRAINT chk_deliverables_manual_no_req CHECK (
    (source_type = 'manual' AND requirement_id IS NULL)
    OR
    (source_type = 'ai')
  )
);

CREATE INDEX IF NOT EXISTS idx_deliverables_project_order
  ON public.deliverables (project_id, sort_order);

CREATE TRIGGER trg_deliverables_updated_at
  BEFORE UPDATE ON public.deliverables
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Clarification questions table (composite FK enforces same-project requirement reference)
CREATE TABLE IF NOT EXISTS public.clarification_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  requirement_id UUID,
  question TEXT NOT NULL CHECK (char_length(trim(question)) BETWEEN 1 AND 320),
  priority TEXT NOT NULL CHECK (priority IN ('HIGH', 'MEDIUM', 'LOW')),
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) BETWEEN 1 AND 400),
  source_type TEXT NOT NULL CHECK (source_type IN ('ai', 'manual')),
  is_edited BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_questions_same_project_req
    FOREIGN KEY (requirement_id, project_id)
    REFERENCES public.requirements (id, project_id)
    ON DELETE SET NULL (requirement_id),
  CONSTRAINT chk_questions_manual_no_req CHECK (
    (source_type = 'manual' AND requirement_id IS NULL)
    OR
    (source_type = 'ai')
  )
);

CREATE INDEX IF NOT EXISTS idx_questions_project_order
  ON public.clarification_questions (project_id, sort_order);

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.clarification_questions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
