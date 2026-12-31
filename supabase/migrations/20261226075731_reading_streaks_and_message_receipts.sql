-- Reading activity and private message delivery receipts.
-- All new records are scoped to the authenticated member; existing catalogue and library tables are untouched.

create table if not exists public.reading_activity_events (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 work_id uuid references public.published_works(work_id) on delete set null,
 activity_date date not null,
 seconds_read smallint not null check (seconds_read between 1 and 300),
 created_at timestamptz not null default now()
);
create index if not exists reading_activity_events_user_date_idx
 on public.reading_activity_events(user_id, activity_date desc);
alter table public.reading_activity_events enable row level security;
grant select, insert, update on public.reading_activity_events to authenticated;
drop policy if exists reading_activity_events_select_own on public.reading_activity_events;
create policy reading_activity_events_select_own on public.reading_activity_events
 for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists reading_activity_events_insert_own on public.reading_activity_events;
create policy reading_activity_events_insert_own on public.reading_activity_events
 for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists reading_activity_events_update_own on public.reading_activity_events;
create policy reading_activity_events_update_own on public.reading_activity_events
 for update to authenticated using (user_id = (select auth.uid()))
 with check (user_id = (select auth.uid()));

create table if not exists public.community_message_receipts (
 message_id uuid not null references public.community_messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 delivered_at timestamptz,
 seen_at timestamptz,
 primary key (message_id, user_id)
);
create index if not exists community_message_receipts_user_idx
 on public.community_message_receipts(user_id, message_id);
alter table public.community_message_receipts enable row level security;
grant select, insert, update on public.community_message_receipts to authenticated;
drop policy if exists community_message_receipts_participant_read on public.community_message_receipts;
create policy community_message_receipts_participant_read on public.community_message_receipts
 for select to authenticated using (
  exists (
   select 1 from public.community_messages m
   join public.community_conversations c on c.id = m.conversation_id
   where m.id = message_id
    and ((select auth.uid()) = c.participant_one or (select auth.uid()) = c.participant_two)
  )
 );
drop policy if exists community_message_receipts_recipient_insert on public.community_message_receipts;
create policy community_message_receipts_recipient_insert on public.community_message_receipts
 for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (
   select 1 from public.community_messages m
   join public.community_conversations c on c.id = m.conversation_id
   where m.id = message_id and m.sender_id <> (select auth.uid())
    and ((select auth.uid()) = c.participant_one or (select auth.uid()) = c.participant_two)
  )
 );
drop policy if exists community_message_receipts_recipient_update on public.community_message_receipts;
create policy community_message_receipts_recipient_update on public.community_message_receipts
 for update to authenticated using (user_id = (select auth.uid()))
 with check (
  user_id = (select auth.uid()) and exists (
   select 1 from public.community_messages m
   join public.community_conversations c on c.id = m.conversation_id
   where m.id = message_id and m.sender_id <> (select auth.uid())
    and ((select auth.uid()) = c.participant_one or (select auth.uid()) = c.participant_two)
  )
 );

alter table public.community_message_receipts replica identity full;
do $$
begin
 if not exists (
  select 1 from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_message_receipts'
 ) then
  alter publication supabase_realtime add table public.community_message_receipts;
 end if;
end $$;
