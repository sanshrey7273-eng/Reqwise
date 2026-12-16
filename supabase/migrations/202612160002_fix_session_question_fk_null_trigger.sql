-- Allow PostgreSQL ON DELETE SET NULL cascades on optional source_question_id / target_requirement_id
-- while keeping all snapshotted question fields and ordering strictly immutable.

CREATE OR REPLACE FUNCTION public.prevent_session_question_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id = OLD.id
    AND NEW.session_id = OLD.session_id
    AND NEW.project_id = OLD.project_id
    AND NEW.stable_question_id = OLD.stable_question_id
    AND NEW.target_source_requirement_id IS NOT DISTINCT FROM OLD.target_source_requirement_id
    AND NEW.question_text = OLD.question_text
    AND NEW.priority = OLD.priority
    AND NEW.reason = OLD.reason
    AND NEW.is_required = OLD.is_required
    AND NEW.sort_order = OLD.sort_order
    AND NEW.created_at = OLD.created_at
    AND (NEW.source_question_id IS NULL OR NEW.source_question_id = OLD.source_question_id)
    AND (NEW.target_requirement_id IS NULL OR NEW.target_requirement_id = OLD.target_requirement_id)
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Clarification session question snapshots are immutable once created' USING ERRCODE = '42501';
END;
$$;
