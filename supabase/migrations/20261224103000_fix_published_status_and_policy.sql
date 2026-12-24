-- Make the publication lifecycle reach a truthful Published state.
-- The row may transition to published only after its public catalogue row exists.
DROP POLICY IF EXISTS edit_works ON public.works;
CREATE POLICY edit_works ON public.works
FOR UPDATE TO authenticated
USING ((writer_id = (SELECT auth.uid())) OR (SELECT private.is_owner()))
WITH CHECK (
  (SELECT private.is_owner())
  OR (
    writer_id = (SELECT auth.uid())
    AND (
      status = ANY (ARRAY['draft'::text, 'submitted'::text, 'returned'::text])
      OR (
        status = 'published'
        AND EXISTS (
          SELECT 1 FROM public.published_works pw
          WHERE pw.work_id = works.id
            AND pw.writer_id = (SELECT auth.uid())
        )
      )
    )
  )
);

CREATE OR REPLACE FUNCTION public.publish_work(p_id uuid, p_version integer)
RETURNS void
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
begin
  insert into public.published_works(work_id,title,category,author,summary,body,cover,writer_id)
  select id,title,category,author,summary,body,cover,writer_id
  from public.works
  where id=p_id and version=p_version and char_length(body)>0
  on conflict(work_id) do update set
    title=excluded.title,
    category=excluded.category,
    author=excluded.author,
    summary=excluded.summary,
    body=excluded.body,
    cover=excluded.cover,
    writer_id=excluded.writer_id,
    updated_at=now();
  if not found then
    raise exception 'The text changed or is empty. Reload and try again';
  end if;
  update public.works
  set status='published', note='', updated_at=now()
  where id=p_id;
end
$function$;
