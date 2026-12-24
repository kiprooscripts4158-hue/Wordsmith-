drop policy if exists project_attachments_read_member on storage.objects;
create policy project_attachments_read_member
on storage.objects for select to authenticated
using (
  bucket_id='manuscripts'
  and (storage.foldername(name))[2]='project-assets'
  and exists (
    select 1 from public.studio_projects p
    where p.id::text = (storage.foldername(name))[3]
      and (
        p.owner_id=(select auth.uid())
        or exists (
          select 1 from public.studio_project_members m
          where m.project_id=p.id and m.user_id=(select auth.uid())
        )
      )
  )
);

drop policy if exists project_attachments_delete_creator_or_owner on storage.objects;
create policy project_attachments_delete_creator_or_owner
on storage.objects for delete to authenticated
using (
  bucket_id='manuscripts'
  and (storage.foldername(name))[2]='project-assets'
  and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or exists (
      select 1 from public.studio_projects p
      where p.id::text = (storage.foldername(name))[3]
        and p.owner_id=(select auth.uid())
    )
  )
);
