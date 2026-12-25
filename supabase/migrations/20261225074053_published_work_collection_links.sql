-- Link a writer's already-published works into their private Studio collections.
-- This stores references only. It does not duplicate, edit or republish the work.
begin;
create table if not exists public.studio_project_published_works (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.studio_projects(id) on delete cascade,
  work_id uuid not null references public.works(id) on delete cascade,
  added_by uuid not null references auth.users(id) on delete cascade,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  constraint studio_project_published_works_unique unique (project_id, work_id)
);
create index if not exists studio_project_published_works_project_order_idx
  on public.studio_project_published_works(project_id, sort_order, created_at);
create index if not exists studio_project_published_works_work_idx
  on public.studio_project_published_works(work_id);
alter table public.studio_project_published_works enable row level security;
create policy studio_project_published_works_read_member
  on public.studio_project_published_works for select to authenticated
  using (exists (
    select 1 from public.studio_projects p
    where p.id = project_id and (p.owner_id = (select auth.uid()) or exists (
      select 1 from public.studio_project_members m
      where m.project_id = p.id and m.user_id = (select auth.uid())
    ))
  ));
create policy studio_project_published_works_insert_owner
  on public.studio_project_published_works for insert to authenticated
  with check (
    added_by = (select auth.uid())
    and exists (select 1 from public.studio_projects p where p.id = project_id
      and p.owner_id = (select auth.uid()) and p.kind in ('poetry','story_collection'))
    and exists (select 1 from public.works w
      join public.published_works pw on pw.work_id = w.id
      where w.id = studio_project_published_works.work_id and w.writer_id = (select auth.uid())
      and w.status = 'published' and pw.writer_id = (select auth.uid()))
  );
create policy studio_project_published_works_delete_owner
  on public.studio_project_published_works for delete to authenticated
  using (exists (select 1 from public.studio_projects p
    where p.id = project_id and p.owner_id = (select auth.uid())));
grant select, insert, delete on public.studio_project_published_works to authenticated;
comment on table public.studio_project_published_works is
  'References writer-owned published works from private Studio poetry or short-story collections without copying content.';
commit;
