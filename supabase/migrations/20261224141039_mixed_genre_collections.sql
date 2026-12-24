-- Mixed-genre poetry and short-story collections in WORDSMITH Writer Studio.
-- Collections remain private studio projects; each poem/story is an independently editable part.
begin;
alter table public.studio_projects drop constraint if exists studio_projects_kind_check;
alter table public.studio_projects add constraint studio_projects_kind_check
  check (kind = any (array['poetry','story','story_collection','play','film']::text[]));

alter table public.studio_parts drop constraint if exists studio_parts_kind_check;
alter table public.studio_parts add constraint studio_parts_kind_check
  check (kind = any (array['stanza','poem','chapter','story','act','scene']::text[]));
alter table public.studio_parts add column if not exists genre text not null default '';

alter table public.studio_part_revisions add column if not exists genre text not null default '';

create or replace function public.archive_studio_part_revision()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if old.title is distinct from new.title
     or old.body is distinct from new.body
     or old.genre is distinct from new.genre then
    insert into public.studio_part_revisions(part_id, editor_id, title, body, genre)
    values (old.id, (select auth.uid()), old.title, old.body, old.genre);
  end if;
  return new;
end;
$function$;

drop trigger if exists studio_parts_archive_revision on public.studio_parts;
create trigger studio_parts_archive_revision
after update of title, body, genre on public.studio_parts
for each row
when (old.title is distinct from new.title or old.body is distinct from new.body or old.genre is distinct from new.genre)
execute function public.archive_studio_part_revision();

comment on column public.studio_parts.genre is 'Genre of an individual poem or short story within a collection; independent of the parent collection.';
commit;
