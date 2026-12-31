create or replace function private.beta_round_access(
  p_round_id uuid,
  p_reader_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_reader_id = (select auth.uid())
    and exists (
      select 1
      from public.beta_access a
      join public.beta_invitations i on i.id = a.invitation_id
      join public.beta_rounds r on r.id = a.round_id
      where a.round_id = p_round_id
        and a.reader_id = p_reader_id
        and a.status = 'active'
        and i.status = 'accepted'
        and r.status = 'open'
        and (i.expires_at is null or i.expires_at > pg_catalog.now())
        and (r.closes_at is null or r.closes_at > pg_catalog.now())
    );
$function$;
