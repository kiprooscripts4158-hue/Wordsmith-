-- Prevent self-joining private conversations and prevent members from promoting themselves.
drop policy if exists dm_participants_insert_creator_or_self on public.dm_participants;
create policy dm_participants_insert_creator_or_self on public.dm_participants
for insert to authenticated
with check (private.dm_can_add_participant(conversation_id));
drop policy if exists dm_participants_update_self on public.dm_participants;
create policy dm_participants_update_self on public.dm_participants
for update to authenticated
using (user_id=(select auth.uid()))
with check (user_id=(select auth.uid()));
revoke update on public.dm_participants from authenticated;
grant update(last_read_at) on public.dm_participants to authenticated;
