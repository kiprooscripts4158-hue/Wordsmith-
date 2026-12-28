-- Expand private screenplay production records without changing existing project data.
alter table public.studio_project_assets
  drop constraint if exists studio_project_assets_asset_type_check;

alter table public.studio_project_assets
  add constraint studio_project_assets_asset_type_check
  check (asset_type = any (array[
    'character'::text, 'location'::text, 'timeline'::text, 'research'::text,
    'beat'::text, 'breakdown'::text, 'shot'::text, 'storyboard'::text,
    'schedule'::text, 'budget'::text, 'crew'::text
  ]));
