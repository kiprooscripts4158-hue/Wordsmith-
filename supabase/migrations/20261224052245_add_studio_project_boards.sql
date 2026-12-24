-- Private project boards for characters, locations, timeline events and research.
-- Existing manuscript/project data is not modified.
create table public.studio_project_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.studio_projects(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_type text not null check (asset_type = any (array['character'::text, 'location'::text, 'timeline'::text, 'research'::text])),
  title text not null check (char_length(title) between 1 and 160),
  details text not null default '' check (char_length(details) <= 12000),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index studio_project_assets_project_type_idx
  on public.studio_project_assets (project_id, asset_type, sort_order, created_at);

alter table public.studio_project_assets enable row level security;
revoke all on table public.studio_project_assets from anon, authenticated;
grant select, insert, update, delete on table public.studio_project_assets to authenticated;

create policy studio_project_assets_read_member
  on public.studio_project_assets for select
  to authenticated
  using (
    exists (
      select 1 from public.studio_projects p
      where p.id = studio_project_assets.project_id
        and (
          p.owner_id = (select auth.uid())
          or exists (
            select 1 from public.studio_project_members m
            where m.project_id = p.id and m.user_id = (select auth.uid())
          )
        )
    )
  );

create policy studio_project_assets_insert_member
  on public.studio_project_assets for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.studio_projects p
      where p.id = studio_project_assets.project_id
        and (
          p.owner_id = (select auth.uid())
          or exists (
            select 1 from public.studio_project_members m
            where m.project_id = p.id and m.user_id = (select auth.uid())
          )
        )
    )
  );

create policy studio_project_assets_update_creator_or_owner
  on public.studio_project_assets for update
  to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.studio_projects p
      where p.id = studio_project_assets.project_id and p.owner_id = (select auth.uid())
    )
  )
  with check (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.studio_projects p
      where p.id = studio_project_assets.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy studio_project_assets_delete_creator_or_owner
  on public.studio_project_assets for delete
  to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.studio_projects p
      where p.id = studio_project_assets.project_id and p.owner_id = (select auth.uid())
    )
  );
