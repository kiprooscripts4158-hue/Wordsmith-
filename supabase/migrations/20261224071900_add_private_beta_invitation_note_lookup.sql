create or replace function private.get_beta_invitation_note(p_access_code uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $function$
  select i.personal_note
  from public.beta_invitations i
  join public.beta_access a on a.invitation_id = i.id
  join public.beta_rounds r on r.id = i.round_id
  where i.access_code = p_access_code
    and i.accepted_by = (select auth.uid())
    and a.reader_id = (select auth.uid())
    and a.status = 'active'
    and i.status = 'accepted'
    and r.status = 'open'
    and (i.expires_at is null or i.expires_at > pg_catalog.now())
    and (r.closes_at is null or r.closes_at > pg_catalog.now())
  limit 1;
$function$;

revoke all on function private.get_beta_invitation_note(uuid) from public, anon;
grant execute on function private.get_beta_invitation_note(uuid) to authenticated;

create or replace function public.get_beta_invitation_note(p_access_code uuid)
returns text
language sql
stable
set search_path = 'pg_catalog', 'public', 'private'
as $function$
  select private.get_beta_invitation_note(p_access_code);
$function$;

revoke all on function public.get_beta_invitation_note(uuid) from public, anon;
grant execute on function public.get_beta_invitation_note(uuid) to authenticated;
