alter table public.studio_project_assets
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists attachment_mime text,
  add column if not exists attachment_size bigint;

alter table public.studio_project_assets
  add constraint studio_project_assets_attachment_metadata_check
  check (
    (attachment_path is null and attachment_name is null and attachment_mime is null and attachment_size is null)
    or
    (attachment_path is not null and attachment_name is not null and attachment_mime is not null and attachment_size is not null and attachment_size > 0)
  );

update storage.buckets
set allowed_mime_types = array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp'
]::text[]
where id='manuscripts';

drop policy if exists project_attachments_read_member on storage.objects;
create policy project_attachments_read_member
on storage.objects for select to authenticated
using (
  bucket_id='manuscripts'
  and (storage.foldername(name))[2]='project-assets'
  and exists (
    select 1 from public.studio_projects p
    where p.id = ((storage.foldername(name))[3])::uuid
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
      where p.id=((storage.foldername(name))[3])::uuid
        and p.owner_id=(select auth.uid())
    )
  )
);
