-- ARCHIVED DRAFT. DO NOT APPLY.
-- Superseded by the production group-messaging migrations and subsequent RLS hardening.
-- Kept for historical reference only; this v1 policy set is not safe to reapply.

-- WORDSMITH messaging v1: private one-to-one conversations, groups and published-book references.
create schema if not exists private;
create table if not exists public.dm_conversations (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('direct','group')),
 title text not null default '' check (char_length(title) <= 100),
 description text not null default '' check (char_length(description) <= 500),
 created_by uuid not null references auth.users(id) on delete cascade,
 book_work_id uuid references public.published_works(work_id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.dm_participants (
 conversation_id uuid not null references public.dm_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check (role in ('owner','admin','member')),
 joined_at timestamptz not null default now(),
 last_read_at timestamptz not null default now(),
 primary key(conversation_id,user_id)
);
create table if not exists public.dm_messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.dm_conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null default '' check (char_length(body) <= 5000),
 book_work_id uuid references public.published_works(work_id) on delete set null,
 created_at timestamptz not null default now(),
 edited_at timestamptz,
 deleted_at timestamptz,
 constraint dm_message_content check (char_length(trim(body)) > 0 or book_work_id is not null)
);
create index if not exists dm_participants_user_idx on public.dm_participants(user_id,conversation_id);
create index if not exists dm_messages_conversation_time_idx on public.dm_messages(conversation_id,created_at desc);
create index if not exists dm_conversations_updated_idx on public.dm_conversations(updated_at desc);
alter table public.dm_conversations enable row level security;
alter table public.dm_participants enable row level security;
alter table public.dm_messages enable row level security;
create or replace function private.dm_is_participant(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.dm_participants p where p.conversation_id=p_conversation_id and p.user_id=(select auth.uid())); $$;
create or replace function private.dm_can_add_participant(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.dm_conversations c where c.id=p_conversation_id and c.created_by=(select auth.uid()))
 or exists(select 1 from public.dm_participants p where p.conversation_id=p_conversation_id and p.user_id=(select auth.uid()) and p.role in ('owner','admin')); $$;
create or replace function private.dm_touch_conversation()
returns trigger language plpgsql security definer set search_path = ''
as $$ begin update public.dm_conversations set updated_at=now() where id=new.conversation_id; return new; end; $$;
revoke all on function private.dm_is_participant(uuid) from public, anon;
revoke all on function private.dm_can_add_participant(uuid) from public, anon;
revoke all on function private.dm_touch_conversation() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.dm_is_participant(uuid) to authenticated;
grant execute on function private.dm_can_add_participant(uuid) to authenticated;
drop policy if exists dm_conversation_select_member on public.dm_conversations;
create policy dm_conversation_select_member on public.dm_conversations for select to authenticated using (private.dm_is_participant(id));
drop policy if exists dm_conversation_insert_creator on public.dm_conversations;
create policy dm_conversation_insert_creator on public.dm_conversations for insert to authenticated with check (created_by=(select auth.uid()));
drop policy if exists dm_conversation_update_admin on public.dm_conversations;
create policy dm_conversation_update_admin on public.dm_conversations for update to authenticated
using (private.dm_is_participant(id) and exists(select 1 from public.dm_participants p where p.conversation_id=id and p.user_id=(select auth.uid()) and p.role in ('owner','admin')))
with check (private.dm_is_participant(id));
drop policy if exists dm_participants_select_member on public.dm_participants;
create policy dm_participants_select_member on public.dm_participants for select to authenticated using (user_id=(select auth.uid()) or private.dm_is_participant(conversation_id));
drop policy if exists dm_participants_insert_creator_or_self on public.dm_participants;
create policy dm_participants_insert_creator_or_self on public.dm_participants for insert to authenticated with check (user_id=(select auth.uid()) or private.dm_can_add_participant(conversation_id));
drop policy if exists dm_participants_update_self on public.dm_participants;
create policy dm_participants_update_self on public.dm_participants for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists dm_messages_select_member on public.dm_messages;
create policy dm_messages_select_member on public.dm_messages for select to authenticated using (private.dm_is_participant(conversation_id));
drop policy if exists dm_messages_insert_member on public.dm_messages;
create policy dm_messages_insert_member on public.dm_messages for insert to authenticated with check (sender_id=(select auth.uid()) and private.dm_is_participant(conversation_id));
drop policy if exists dm_messages_update_sender on public.dm_messages;
create policy dm_messages_update_sender on public.dm_messages for update to authenticated using (sender_id=(select auth.uid()) and private.dm_is_participant(conversation_id)) with check (sender_id=(select auth.uid()) and private.dm_is_participant(conversation_id));
revoke all on public.dm_conversations, public.dm_participants, public.dm_messages from anon, public;
grant select,insert,update on public.dm_conversations to authenticated;
grant select,insert,update on public.dm_participants to authenticated;
grant select,insert,update on public.dm_messages to authenticated;
drop trigger if exists dm_message_touch_conversation on public.dm_messages;
create trigger dm_message_touch_conversation after insert on public.dm_messages for each row execute function private.dm_touch_conversation();
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='dm_messages') then
  alter publication supabase_realtime add table public.dm_messages;
 end if;
end $$;
