-- Keep an immutable snapshot for every actual manuscript-content revision.
-- Retain the existing cap of 20 snapshots per work.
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