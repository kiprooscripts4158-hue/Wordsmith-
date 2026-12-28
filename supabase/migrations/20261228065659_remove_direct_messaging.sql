-- WORDSMITH Direct Messages reset.
-- The former private messaging implementation is intentionally removed so a new design can be built independently.

drop trigger if exists community_message_push_outbox on public.community_notifications;

drop table if exists public.community_message_reports cascade;
drop table if exists public.community_message_receipts cascade;
drop table if exists public.community_conversation_reads cascade;
drop table if exists public.community_messages cascade;
drop table if exists public.community_conversations cascade;
drop table if exists public.community_blocks cascade;

alter table public.community_notifications
  drop constraint if exists community_notifications_conversation_id_fkey,
  drop constraint if exists community_notifications_message_id_fkey,
  drop constraint if exists community_notifications_kind_check,
  drop constraint if exists community_notifications_context_check;

alter table public.community_notifications
  drop column if exists conversation_id,
  drop column if exists message_id;

alter table public.community_notifications
  add constraint community_notifications_kind_check
  check (kind = any (array['follow'::text, 'reaction'::text, 'comment'::text]));

alter table public.community_notifications
  add constraint community_notifications_context_check
  check (
    ((kind = any (array['reaction'::text, 'comment'::text])) and post_id is not null)
    or (kind = 'follow'::text and post_id is null)
  );

alter table public.push_outbox drop constraint if exists push_outbox_event_type_check;
alter table public.push_outbox
  add constraint push_outbox_event_type_check check (event_type = 'publication'::text);

drop function if exists public.edit_community_message(uuid, text);
drop function if exists public.delete_community_message_for_everyone(uuid);
drop function if exists public.set_community_pinned_message(uuid, uuid);
drop function if exists private.queue_wordsmith_message_push();
drop function if exists private.on_community_message_insert();
drop function if exists private.guard_community_message();
drop function if exists private.fill_message_report();
drop function if exists private.cleanup_deleted_message();
