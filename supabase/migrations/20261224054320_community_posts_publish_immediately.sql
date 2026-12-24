create or replace function public.prepare_community_post()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
 recent_count integer;
begin
 if new.author_id is distinct from (select auth.uid()) then
  raise exception 'You can only publish under your own account.';
 end if;

 select count(*) into recent_count
 from public.community_posts p
 where p.author_id = new.author_id
   and p.created_at > now() - interval '1 hour';

 if recent_count >= 5 then
  raise exception 'You have reached the posting limit. Try again later.';
 end if;

 -- Community posts are shared immediately. Safety is handled through
 -- rate limits, member reports and owner moderation, not a hidden first-post queue.
 new.status := 'published';
 new.created_at := now();
 new.updated_at := now();
 return new;
end;
$function$;

drop policy if exists community_posts_update_author_or_owner on public.community_posts;
create policy community_posts_update_author_or_owner
on public.community_posts
for update
to authenticated
using (author_id = (select auth.uid()) or private.is_owner())
with check (author_id = (select auth.uid()) or private.is_owner());

drop policy if exists community_posts_delete_own_pending on public.community_posts;
create policy community_posts_delete_own
on public.community_posts
for delete
to authenticated
using (author_id = (select auth.uid()) or private.is_owner());
