-- Allow the original writer (or an authorised owner) to revise a published work.
-- Preserve the Published state and editorial metadata, keep a revision snapshot,
-- and synchronise the public catalogue edition after the manuscript is saved.

CREATE OR REPLACE FUNCTION private.protect_submission_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
declare
 owner boolean;
begin
 owner := (select private.is_owner());
 if tg_op='INSERT' then
  if new.status='submitted' then
   new.submission_ref := 'WS-' || to_char(now(),'YYMM') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
   new.submitted_at := now();
  else
   new.submission_ref := null;
   new.submitted_at := null;
  end if;
  new.review_feedback := '';
  new.reviewed_at := null;
  new.reviewer_id := null;
 else
  if exists(select 1 from public.published_works pw where pw.work_id=old.id) then
   if not owner and auth.uid() is distinct from old.writer_id then
    raise exception 'You are not allowed to revise this published work.';
   end if;
   new.writer_id := old.writer_id;
   new.status := 'published';
   new.note := old.note;
   new.version := old.version;
   new.submission_ref := old.submission_ref;
   new.submitted_at := old.submitted_at;
   new.review_feedback := old.review_feedback;
   new.reviewed_at := old.reviewed_at;
   new.reviewer_id := old.reviewer_id;
   new.created_at := old.created_at;
   new.updated_at := old.updated_at;
   return new;
  end if;
  if new.status='submitted' and (old.status is distinct from 'submitted' or old.submission_ref is null) then
   new.submission_ref := coalesce(old.submission_ref,'WS-' || to_char(now(),'YYMM') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)));
   new.submitted_at := coalesce(old.submitted_at,now());
   new.reviewed_at := null;
   new.reviewer_id := null;
  else
   new.submission_ref := old.submission_ref;
   new.submitted_at := old.submitted_at;
  end if;
  if not owner then
   new.review_feedback := old.review_feedback;
   new.reviewed_at := old.reviewed_at;
   new.reviewer_id := old.reviewer_id;
  elsif new.status is distinct from old.status and new.status in ('returned','declined','approved') then
   new.reviewed_at := now();
   new.reviewer_id := auth.uid();
  end if;
 end if;
 return new;
end
$function$;

-- Save the previous public text before each actual content revision, even if
-- another snapshot was created within the last five minutes.
CREATE OR REPLACE FUNCTION private.keep_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
begin
 if old.status is distinct from new.status
    or old.title is distinct from new.title
    or old.category is distinct from new.category
    or old.author is distinct from new.author
    or old.summary is distinct from new.summary
    or old.body is distinct from new.body
    or old.cover is distinct from new.cover
    or not exists(select 1 from public.work_revisions where work_id=old.id and saved_at > now()-interval '5 minutes') then
  insert into public.work_revisions(work_id, snapshot) values (old.id, to_jsonb(old));
  delete from public.work_revisions where work_id=old.id and id not in (select id from public.work_revisions where work_id=old.id order by id desc limit 20);
 end if;
 new.version := old.version + 1;
 new.updated_at := now();
 return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.sync_published_work()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
begin
 update public.published_works
 set title = new.title,
     category = new.category,
     author = new.author,
     summary = new.summary,
     body = new.body,
     cover = new.cover,
     updated_at = now()
 where work_id = new.id;
 return new;
end
$function$;

DROP TRIGGER IF EXISTS works_sync_published_edition ON public.works;
CREATE TRIGGER works_sync_published_edition
AFTER UPDATE OF title, category, author, summary, body, cover
ON public.works
FOR EACH ROW
WHEN (old.title IS DISTINCT FROM new.title
   OR old.category IS DISTINCT FROM new.category
   OR old.author IS DISTINCT FROM new.author
   OR old.summary IS DISTINCT FROM new.summary
   OR old.body IS DISTINCT FROM new.body
   OR old.cover IS DISTINCT FROM new.cover)
EXECUTE FUNCTION private.sync_published_work();
