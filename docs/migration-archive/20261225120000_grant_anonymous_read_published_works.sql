-- ARCHIVED. The idempotent operation is recorded in production migration history under a later version.
-- Kept for reference only; do not restore this timestamped draft.

-- Public catalogue access is limited to the published projection.
-- The read_published RLS policy remains responsible for row visibility.
GRANT SELECT ON TABLE public.published_works TO anon, authenticated;
