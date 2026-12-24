-- Add the missing terminal publication state to the manuscript lifecycle.
ALTER TABLE public.works DROP CONSTRAINT IF EXISTS works_status_check;
ALTER TABLE public.works
  ADD CONSTRAINT works_status_check
  CHECK (status = ANY (ARRAY['draft'::text,'submitted'::text,'returned'::text,'approved'::text,'declined'::text,'published'::text]));

CREATE OR REPLACE FUNCTION private.protect_submission_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
declare
 owner boolean;
begin
 owner:=(select private.is_owner());
 if tg_op='INSERT' then
  if new.status='submitted' then
   new.submission_ref:='WS-'||to_char(now(),'YYMM')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
   new.submitted_at:=now();
  else
   new.submission_ref:=null;
   new.submitted_at:=null;
  end if;
  new.review_feedback:='';
  new.reviewed_at:=null;
  new.reviewer_id:=null;
 else
  if exists(select 1 from public.published_works pw where pw.work_id=old.id) then
   new.title:=old.title;
   new.category:=old.category;
   new.author:=old.author;
   new.summary:=old.summary;
   new.body:=old.body;
   new.cover:=old.cover;
   new.status:='published';
   new.note:=old.note;
   new.version:=old.version;
   new.submission_ref:=old.submission_ref;
   new.submitted_at:=old.submitted_at;
   new.review_feedback:=old.review_feedback;
   new.reviewed_at:=old.reviewed_at;
   new.reviewer_id:=old.reviewer_id;
   new.created_at:=old.created_at;
   new.updated_at:=old.updated_at;
   return new;
  end if;
  if new.status='submitted' and (old.status is distinct from 'submitted' or old.submission_ref is null) then
   new.submission_ref:=coalesce(old.submission_ref,'WS-'||to_char(now(),'YYMM')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)));
   new.submitted_at:=coalesce(old.submitted_at,now());
   new.reviewed_at:=null;
   new.reviewer_id:=null;
  else
   new.submission_ref:=old.submission_ref;
   new.submitted_at:=old.submitted_at;
  end if;
  if not owner then
   new.review_feedback:=old.review_feedback;
   new.reviewed_at:=old.reviewed_at;
   new.reviewer_id:=old.reviewer_id;
  elsif new.status is distinct from old.status and new.status in ('returned','declined','approved') then
   new.reviewed_at:=now();
   new.reviewer_id:=auth.uid();
  end if;
 end if;
 return new;
end
$function$;

DROP TRIGGER IF EXISTS works_protect_submission_fields ON public.works;
DROP TRIGGER IF EXISTS a_protect_submission_fields ON public.works;
CREATE TRIGGER a_protect_submission_fields
BEFORE INSERT OR UPDATE ON public.works
FOR EACH ROW EXECUTE FUNCTION private.protect_submission_fields();

UPDATE public.works w
SET status='published'
WHERE w.status IS DISTINCT FROM 'published'
  AND EXISTS (SELECT 1 FROM public.published_works pw WHERE pw.work_id=w.id);
