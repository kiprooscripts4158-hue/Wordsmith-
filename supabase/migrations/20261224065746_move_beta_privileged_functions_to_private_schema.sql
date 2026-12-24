
create or replace function private.create_beta_invitation(
 p_round_id uuid, p_password text, p_invitee_email text default null,
 p_personal_note text default '', p_expires_at timestamptz default null
) returns table(invitation_id uuid, access_code uuid)
language plpgsql security definer
set search_path=pg_catalog,public,extensions
as $$
declare v_owner uuid := auth.uid(); v_invitation uuid; v_code uuid;
begin
 if v_owner is null then raise exception 'Sign in required'; end if;
 if length(coalesce(p_password,'')) < 8 or length(p_password)>128 then raise exception 'Use an invitation password between 8 and 128 characters'; end if;
 if length(coalesce(p_personal_note,''))>1200 then raise exception 'Invitation note is too long'; end if;
 if p_expires_at is not null and (p_expires_at<=now() or p_expires_at>now()+interval '90 days') then raise exception 'Expiry must be within the next 90 days'; end if;
 if not exists(select 1 from public.beta_rounds r where r.id=p_round_id and r.owner_id=v_owner and r.status='open') then raise exception 'Beta round not found or closed'; end if;
 insert into public.beta_invitations(round_id,owner_id,password_hash,invitee_email,personal_note,expires_at)
 values(p_round_id,v_owner,extensions.crypt(p_password,extensions.gen_salt('bf',12)),nullif(lower(trim(coalesce(p_invitee_email,''))),''),coalesce(p_personal_note,''),p_expires_at)
 returning id,public.beta_invitations.access_code into v_invitation,v_code;
 return query select v_invitation,v_code;
end $$;
create or replace function private.accept_beta_invitation(p_access_code uuid,p_password text)
returns table(ok boolean, round_id uuid, message text)
language plpgsql security definer
set search_path=pg_catalog,public,extensions
as $$
declare v_user uuid := auth.uid(); v_inv public.beta_invitations%rowtype; v_attempts integer;
begin
 if v_user is null then return query select false,null::uuid,'Sign in to accept this invitation.'; return; end if;
 select * into v_inv from public.beta_invitations where access_code=p_access_code for update;
 if not found then return query select false,null::uuid,'This invitation is invalid, expired or unavailable.'; return; end if;
 select count(*) into v_attempts from public.beta_invitation_attempts where invitation_id=v_inv.id and user_id=v_user and attempted_at>now()-interval '15 minutes';
 if v_attempts>=8 then return query select false,null::uuid,'Too many attempts. Wait 15 minutes before trying again.'; return; end if;
 insert into public.beta_invitation_attempts(invitation_id,user_id) values(v_inv.id,v_user);
 if v_inv.status not in ('pending','accepted') or (v_inv.expires_at is not null and v_inv.expires_at<=now())
    or (v_inv.invitee_email is not null and lower(v_inv.invitee_email)<>lower(coalesce(auth.jwt()->>'email','')))
    or extensions.crypt(coalesce(p_password,''),v_inv.password_hash)<>v_inv.password_hash
    or not exists(select 1 from public.beta_rounds r where r.id=v_inv.round_id and r.status='open' and (r.closes_at is null or r.closes_at>now())) then
  return query select false,null::uuid,'This invitation is invalid, expired or unavailable.'; return;
 end if;
 if v_inv.accepted_by is not null and v_inv.accepted_by<>v_user then
  return query select false,null::uuid,'This invitation has already been accepted by another reader.'; return;
 end if;
 update public.beta_invitations set status='accepted',accepted_by=v_user,accepted_at=coalesce(accepted_at,now()) where id=v_inv.id;
 insert into public.beta_access(round_id,invitation_id,reader_id) values(v_inv.round_id,v_inv.id,v_user)
 on conflict(invitation_id) do update set status='active',reader_id=excluded.reader_id;
 return query select true,v_inv.round_id,'Invitation accepted. Your private reading room is ready.';
end $$;
create or replace function private.revoke_beta_invitation(p_invitation_id uuid)
returns boolean language plpgsql security definer
set search_path=pg_catalog,public
as $$
begin
 update public.beta_invitations set status='revoked' where id=p_invitation_id and owner_id=auth.uid();
 return found;
end $$;

revoke all on function private.create_beta_invitation(uuid,text,text,text,timestamptz) from public,anon;
revoke all on function private.accept_beta_invitation(uuid,text) from public,anon;
revoke all on function private.revoke_beta_invitation(uuid) from public,anon;
grant execute on function private.create_beta_invitation(uuid,text,text,text,timestamptz) to authenticated;
grant execute on function private.accept_beta_invitation(uuid,text) to authenticated;
grant execute on function private.revoke_beta_invitation(uuid) to authenticated;

create or replace function public.create_beta_invitation(p_round_id uuid,p_password text,p_invitee_email text default null,p_personal_note text default '',p_expires_at timestamptz default null)
returns table(invitation_id uuid,access_code uuid)
language sql security invoker set search_path=pg_catalog,public,private
as $$ select * from private.create_beta_invitation(p_round_id,p_password,p_invitee_email,p_personal_note,p_expires_at) $$;
create or replace function public.accept_beta_invitation(p_access_code uuid,p_password text)
returns table(ok boolean,round_id uuid,message text)
language sql security invoker set search_path=pg_catalog,public,private
as $$ select * from private.accept_beta_invitation(p_access_code,p_password) $$;
create or replace function public.revoke_beta_invitation(p_invitation_id uuid)
returns boolean language sql security invoker set search_path=pg_catalog,public,private
as $$ select private.revoke_beta_invitation(p_invitation_id) $$;
revoke all on function public.create_beta_invitation(uuid,text,text,text,timestamptz) from public,anon;
revoke all on function public.accept_beta_invitation(uuid,text) from public,anon;
revoke all on function public.revoke_beta_invitation(uuid) from public,anon;
grant execute on function public.create_beta_invitation(uuid,text,text,text,timestamptz) to authenticated;
grant execute on function public.accept_beta_invitation(uuid,text) to authenticated;
grant execute on function public.revoke_beta_invitation(uuid) to authenticated;
