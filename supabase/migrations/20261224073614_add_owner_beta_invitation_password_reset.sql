create or replace function private.update_beta_invitation_password(
 p_invitation_id uuid,
 p_password text
) returns boolean
language plpgsql
security definer
set search_path=pg_catalog,public,extensions
as $$
declare
 v_owner uuid := auth.uid();
begin
 if v_owner is null then raise exception 'Sign in required'; end if;
 if length(coalesce(p_password,'')) < 8 or length(p_password)>128 then
  raise exception 'Use an invitation password between 8 and 128 characters';
 end if;
 update public.beta_invitations i
 set password_hash=extensions.crypt(p_password,extensions.gen_salt('bf',12))
 where i.id=p_invitation_id
   and i.owner_id=v_owner
   and i.status in ('pending','accepted')
   and (i.expires_at is null or i.expires_at>now())
   and exists(select 1 from public.beta_rounds r where r.id=i.round_id and r.owner_id=v_owner and r.status='open' and (r.closes_at is null or r.closes_at>now()));
 return found;
end;
$$;

revoke all on function private.update_beta_invitation_password(uuid,text) from public,anon;
grant execute on function private.update_beta_invitation_password(uuid,text) to authenticated;

create or replace function public.update_beta_invitation_password(p_invitation_id uuid,p_password text)
returns boolean
language sql
security invoker
set search_path=pg_catalog,public,private
as $$ select private.update_beta_invitation_password(p_invitation_id,p_password) $$;

revoke all on function public.update_beta_invitation_password(uuid,text) from public,anon;
grant execute on function public.update_beta_invitation_password(uuid,text) to authenticated;
