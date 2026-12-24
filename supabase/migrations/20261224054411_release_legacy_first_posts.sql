create or replace function public.protect_community_post_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
 if not private.is_owner() then
  if new.author_id is distinct from old.author_id
   or new.created_at is distinct from old.created_at
   or (
    new.status is distinct from old.status
    and not (old.status = 'pending' and new.status = 'published')
   ) then
   raise exception 'Authors may edit their own post text and release their own pending post, but may not change its identity or moderation status.';
  end if;
 end if;
 new.updated_at := now();
 return new;
end;
$function$;

update public.community_posts
set status = 'published'
where status = 'pending'
  and not exists (
    select 1 from public.community_reports r
    where r.post_id = community_posts.id
  );
