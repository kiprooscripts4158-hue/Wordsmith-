-- Publish the current member's read-receipt row changes so unread conversation badges
-- stay accurate across the member's devices. Realtime delivery remains subject to
-- dm_participants SELECT RLS, and user_id is part of the table's primary key.
ALTER PUBLICATION supabase_realtime ADD TABLE public.dm_participants;
