-- Let a writer remove their own published edition from the public catalogue.
-- Deleting the owned works row cascades to published_works and its dependent reader records.
DROP POLICY IF EXISTS delete_own_unpublished_works ON public.works;
DROP POLICY IF EXISTS delete_own_works ON public.works;

CREATE POLICY delete_own_works
  ON public.works
  FOR DELETE
  TO authenticated
  USING (
    writer_id = (SELECT auth.uid())
    OR (SELECT private.is_owner())
  );

CREATE OR REPLACE FUNCTION private.prevent_published_work_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF (
    OLD.status = 'published'
    OR EXISTS (
      SELECT 1
      FROM public.published_works pw
      WHERE pw.work_id = OLD.id
    )
  )
  AND OLD.writer_id IS DISTINCT FROM (SELECT auth.uid())
  AND NOT (SELECT private.is_owner())
  THEN
    RAISE EXCEPTION 'Only the author can delete their own published edition.';
  END IF;

  RETURN OLD;
END;
$function$;
