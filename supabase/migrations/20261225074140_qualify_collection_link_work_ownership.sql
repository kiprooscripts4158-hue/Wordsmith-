-- Tighten ownership validation for collection links.
-- The work id must be compared with the outer link row, not the joined snapshot row.
drop policy if exists studio_project_published_works_insert_owner on public.studio_project_published_works;
create policy studio_project_published_works_insert_owner
  on public.studio_project_published_works for insert to authenticated
  with check (
    added_by = (select auth.uid())
    and exists (
      select 1 from public.studio_projects p
      where p.id = studio_project_published_works.project_id
        and p.owner_id = (select auth.uid())
        and p.kind in ('poetry','story_collection')
    )
    and exists (
      select 1 from public.works w
      join public.published_works pw on pw.work_id = w.id
      where w.id = studio_project_published_works.work_id
        and w.writer_id = (select auth.uid())
        and w.status = 'published'
        and pw.writer_id = (select auth.uid())
    )
  );
