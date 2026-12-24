-- Expand Creative Studio to support all major literary forms.
-- Existing project and section rows are preserved; only accepted values widen.
alter table public.studio_projects
  drop constraint if exists studio_projects_kind_check;
alter table public.studio_projects
  add constraint studio_projects_kind_check
  check (kind = any (array['poetry'::text, 'story'::text, 'play'::text, 'film'::text]));

alter table public.studio_parts
  drop constraint if exists studio_parts_kind_check;
alter table public.studio_parts
  add constraint studio_parts_kind_check
  check (kind = any (array['stanza'::text, 'chapter'::text, 'act'::text, 'scene'::text]));
