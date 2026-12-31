-- Public catalogue access is limited to the published projection.
-- The read_published RLS policy remains responsible for row visibility.
GRANT SELECT ON TABLE public.published_works TO anon, authenticated;
