-- Add covering indexes for foreign keys identified by the Supabase performance advisor.
-- These indexes do not change row data or access policies.
CREATE INDEX IF NOT EXISTS community_notifications_actor_id_idx ON public.community_notifications (actor_id);
CREATE INDEX IF NOT EXISTS community_notifications_post_id_idx ON public.community_notifications (post_id);
CREATE INDEX IF NOT EXISTS dm_conversations_book_work_id_idx ON public.dm_conversations (book_work_id);
CREATE INDEX IF NOT EXISTS dm_conversations_created_by_idx ON public.dm_conversations (created_by);
CREATE INDEX IF NOT EXISTS dm_messages_book_work_id_idx ON public.dm_messages (book_work_id);
CREATE INDEX IF NOT EXISTS dm_messages_sender_id_idx ON public.dm_messages (sender_id);
CREATE INDEX IF NOT EXISTS push_outbox_recipient_id_idx ON public.push_outbox (recipient_id);
CREATE INDEX IF NOT EXISTS reading_activity_events_work_id_idx ON public.reading_activity_events (work_id);
CREATE INDEX IF NOT EXISTS studio_project_published_works_added_by_idx ON public.studio_project_published_works (added_by);
