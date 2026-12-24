
create table if not exists public.beta_rounds (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid not null references public.studio_projects(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 160),
 reader_note text not null default '' check (char_length(reader_note) <= 3000),
 questions jsonb not null default '[]'::jsonb,
 status text not null default 'open' check (status in ('open','closed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 closes_at timestamptz
);
create table if not exists public.beta_round_sections (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.beta_rounds(id) on delete cascade,
 source_part_id uuid,
 sequence integer not null,
 kind text not null,
 title text not null,
 body text not null,
 word_count integer not null default 0,
 created_at timestamptz not null default now(),
 unique(round_id, sequence)
);
create table if not exists public.beta_invitations (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.beta_rounds(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 access_code uuid not null unique default gen_random_uuid(),
 password_hash text not null,
 invitee_email text,
 personal_note text not null default '' check (char_length(personal_note) <= 1200),
 status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
 accepted_by uuid references auth.users(id) on delete set null,
 accepted_at timestamptz,
 expires_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.beta_invitation_attempts (
 id bigint generated always as identity primary key,
 invitation_id uuid not null references public.beta_invitations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 attempted_at timestamptz not null default now()
);
create index if not exists beta_invitation_attempts_recent_idx on public.beta_invitation_attempts(invitation_id,user_id,attempted_at desc);
create table if not exists public.beta_access (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.beta_rounds(id) on delete cascade,
 invitation_id uuid not null unique references public.beta_invitations(id) on delete cascade,
 reader_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'active' check (status in ('active','revoked')),
 accepted_at timestamptz not null default now(),
 unique(round_id,reader_id)
);
create table if not exists public.beta_comments (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.beta_rounds(id) on delete cascade,
 section_id uuid not null references public.beta_round_sections(id) on delete cascade,
 reader_id uuid not null references auth.users(id) on delete cascade,
 quote text not null default '' check (char_length(quote) <= 1200),
 body text not null check (char_length(body) between 2 and 4000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.beta_feedback (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.beta_rounds(id) on delete cascade,
 section_id uuid references public.beta_round_sections(id) on delete cascade,
 reader_id uuid not null references auth.users(id) on delete cascade,
 question_key text not null check (char_length(question_key) between 1 and 100),
 answer text not null check (char_length(answer) <= 6000),
 rating smallint check (rating between 1 and 5),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(round_id,section_id,reader_id,question_key)
);
create table if not exists public.beta_progress (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.beta_rounds(id) on delete cascade,
 section_id uuid not null references public.beta_round_sections(id) on delete cascade,
 reader_id uuid not null references auth.users(id) on delete cascade,
 completed boolean not null default false,
 last_position integer not null default 0 check (last_position >= 0),
 updated_at timestamptz not null default now(),
 unique(round_id,section_id,reader_id)
);
create index if not exists beta_round_sections_round_idx on public.beta_round_sections(round_id,sequence);
create index if not exists beta_comments_round_idx on public.beta_comments(round_id,created_at desc);
create index if not exists beta_feedback_round_idx on public.beta_feedback(round_id,created_at desc);
create index if not exists beta_progress_reader_idx on public.beta_progress(reader_id,round_id);

alter table public.beta_rounds enable row level security;
alter table public.beta_round_sections enable row level security;
alter table public.beta_invitations enable row level security;
alter table public.beta_invitation_attempts enable row level security;
alter table public.beta_access enable row level security;
alter table public.beta_comments enable row level security;
alter table public.beta_feedback enable row level security;
alter table public.beta_progress enable row level security;

create or replace function private.beta_round_access(p_round_id uuid, p_reader_id uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $$
 select exists (
  select 1 from public.beta_access a
  join public.beta_invitations i on i.id=a.invitation_id
  join public.beta_rounds r on r.id=a.round_id
  where a.round_id=p_round_id and a.reader_id=p_reader_id
    and a.status='active' and i.status='accepted' and r.status='open'
    and (i.expires_at is null or i.expires_at>now())
    and (r.closes_at is null or r.closes_at>now())
 )
$$;
revoke all on function private.beta_round_access(uuid,uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.beta_round_access(uuid,uuid) to authenticated;

create policy beta_rounds_owner_all on public.beta_rounds for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy beta_rounds_reader_select on public.beta_rounds for select to authenticated
 using (private.beta_round_access(id,(select auth.uid())));
create policy beta_sections_owner_all on public.beta_round_sections for all to authenticated
 using (exists(select 1 from public.beta_rounds r where r.id=round_id and r.owner_id=(select auth.uid())))
 with check (exists(select 1 from public.beta_rounds r where r.id=round_id and r.owner_id=(select auth.uid())));
create policy beta_sections_reader_select on public.beta_round_sections for select to authenticated
 using (private.beta_round_access(round_id,(select auth.uid())));
create policy beta_invitations_owner_all on public.beta_invitations for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy beta_attempts_owner_select on public.beta_invitation_attempts for select to authenticated
 using (exists(select 1 from public.beta_invitations i where i.id=invitation_id and i.owner_id=(select auth.uid())));
create policy beta_access_participants_select on public.beta_access for select to authenticated
 using (reader_id=(select auth.uid()) or exists(select 1 from public.beta_rounds r where r.id=round_id and r.owner_id=(select auth.uid())));
create policy beta_comments_participants_select on public.beta_comments for select to authenticated
 using (reader_id=(select auth.uid()) or exists(select 1 from public.beta_rounds r where r.id=round_id and r.owner_id=(select auth.uid())));
create policy beta_comments_reader_insert on public.beta_comments for insert to authenticated
 with check (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid()))
 and exists(select 1 from public.beta_round_sections s where s.id=section_id and s.round_id=round_id));
create policy beta_comments_reader_update on public.beta_comments for update to authenticated
 using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())))
 with check (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())));
create policy beta_comments_reader_delete on public.beta_comments for delete to authenticated
 using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())));
create policy beta_feedback_participants_select on public.beta_feedback for select to authenticated
 using (reader_id=(select auth.uid()) or exists(select 1 from public.beta_rounds r where r.id=round_id and r.owner_id=(select auth.uid())));
create policy beta_feedback_reader_write on public.beta_feedback for all to authenticated
 using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())))
 with check (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())));
create policy beta_progress_participants_select on public.beta_progress for select to authenticated
 using (reader_id=(select auth.uid()) or exists(select 1 from public.beta_rounds r where r.id=round_id and r.owner_id=(select auth.uid())));
create policy beta_progress_reader_write on public.beta_progress for all to authenticated
 using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())))
 with check (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())));

grant select,insert,update,delete on public.beta_rounds,public.beta_round_sections,public.beta_invitations,public.beta_access,public.beta_comments,public.beta_feedback,public.beta_progress to authenticated;
grant select on public.beta_invitation_attempts to authenticated;
grant usage,select on sequence public.beta_invitation_attempts_id_seq to authenticated;

create or replace function public.create_beta_invitation(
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
revoke all on function public.create_beta_invitation(uuid,text,text,text,timestamptz) from public,anon;
grant execute on function public.create_beta_invitation(uuid,text,text,text,timestamptz) to authenticated;

create or replace function public.accept_beta_invitation(p_access_code uuid,p_password text)
returns table(ok boolean, round_id uuid, message text)
language plpgsql security definer
set search_path=pg_catalog,public,extensions
as $$
declare v_user uuid := auth.uid(); v_inv public.beta_invitations%rowtype; v_attempts integer;
begin
 if v_user is null then return query select false,null::uuid,'Sign in to accept this invitation.'; return; end if;
 select * into v_inv from public.beta_invitations where access_code=p_access_code for update;
 if not found then return query select false,null::uuid,'This invitation is invalid, expired or unavailable.'; return; end if;
 select count(*) into v_attempts from public.beta_invitation_attempts
  where invitation_id=v_inv.id and user_id=v_user and attempted_at>now()-interval '15 minutes';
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
revoke all on function public.accept_beta_invitation(uuid,text) from public,anon;
grant execute on function public.accept_beta_invitation(uuid,text) to authenticated;

create or replace function public.revoke_beta_invitation(p_invitation_id uuid)
returns boolean language plpgsql security definer
set search_path=pg_catalog,public
as $$
begin
 update public.beta_invitations set status='revoked'
 where id=p_invitation_id and owner_id=auth.uid();
 return found;
end $$;
revoke all on function public.revoke_beta_invitation(uuid) from public,anon;
grant execute on function public.revoke_beta_invitation(uuid) to authenticated;
