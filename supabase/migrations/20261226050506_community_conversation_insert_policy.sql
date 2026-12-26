grant insert on public.community_conversations to authenticated;

create policy "community_conversations_participant_create"
on public.community_conversations for insert to authenticated
with check (
 created_by = (select auth.uid())
 and (
  participant_one = (select auth.uid())
  or participant_two = (select auth.uid())
 )
);

drop function public.start_community_conversation(uuid, text);
