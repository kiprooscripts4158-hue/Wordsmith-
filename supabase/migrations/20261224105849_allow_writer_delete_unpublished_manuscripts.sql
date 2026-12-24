-- Allow writers to permanently remove their own unpublished manuscripts.
-- Published editions remain protected by both RLS and a database trigger.
ALTER TABLE public.beta_rounds
  DROP CONSTRAINT IF EXISTS beta_rounds_work_id_fkey;

ALTER TABLE public.beta_rounds
  ADD CONSTRAINT beta_rounds_work_id_fkey
  FOREIGN KEY (work_id) REFERENCES public.works(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS delete_own_unpublished_works ON public.works;
CREATE POLICY delete_own_unpublished_works
  ON public.works
  FOR DELETE
  TO authenticated
  USING (
    writer_id = (SELECT auth.uid())
    AND status <> 'published'
    AND NOT EXISTS (
      SELECT 1
      FROM public.published_works pw
      WHERE pw.work_id = works.id
    )
  );

CREATE OR REPLACE FUNCTION private.prevent_published_work_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF OLD.status = 'published'
     OR EXISTS (
       SELECT 1
       FROM public.published_works pw
       WHERE pw.work_id = OLD.id
     )
  THEN
    RAISE EXCEPTION 'Published editions cannot be deleted from the manuscript desk. Use the editorial withdrawal process.';
  END IF;
  RETURN OLD;
END;
$function$;

DROP TRIGGER IF EXISTS works_prevent_published_delete ON public.works;
CREATE TRIGGER works_prevent_published_delete
  BEFORE DELETE ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_published_work_delete();
