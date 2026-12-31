-- ARCHIVED. The idempotent operation is recorded in production migration history under a later version.
-- Kept for reference only; do not restore this timestamped draft.

-- The one-time anonymous upload bootstrap is no longer required.
-- Public visitors may read the site page, but only authenticated owners may write it.
REVOKE INSERT ON TABLE public.site_pages FROM anon;
DROP POLICY IF EXISTS first_upload_exact_file ON public.site_pages;
