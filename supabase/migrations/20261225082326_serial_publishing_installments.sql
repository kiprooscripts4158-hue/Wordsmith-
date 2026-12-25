create table public.published_series (
  id uuid primary key default gen_random_uuid(),
  writer_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 600),
  status text not null default 'ongoing' check (status in ('ongoing','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index published_series_writer_title_unique on public.published_series(writer_id, lower(title));
create index published_series_writer_updated_idx on public.published_series(writer_id, updated_at desc);

alter table public.works
  add column series_id uuid references public.published_series(id) on delete set null,
  add column part_number integer;
alter table public.works add constraint works_part_number_positive check (part_number is null or part_number > 0);
create unique index works_series_part_unique on public.works(series_id, part_number)
  where series_id is not null and part_number is not null;

alter table public.published_works
  add column series_id uuid references public.published_series(id) on delete set null,
  add column part_number integer,
  add column series_title text,
  add column series_status text;
alter table public.published_works
  add constraint published_works_part_number_positive check (part_number is null or part_number > 0),
  add constraint published_works_series_status_valid check (series_status is null or series_status in ('ongoing','completed'));
create unique index published_works_series_part_unique on public.published_works(series_id, part_number)
  where series_id is not null and part_number is not null;
create index published_works_series_order_idx on public.published_works(series_id, part_number)
  where series_id is not null;

alter table public.published_series enable row level security;
create policy published_series_read on public.published_series
  for select to anon, authenticated
  using (
    writer_id = (select auth.uid())
    or exists (select 1 from public.published_works pw where pw.series_id = published_series.id)
  );
create policy published_series_insert_owner on public.published_series
  for insert to authenticated with check (writer_id = (select auth.uid()));
create policy published_series_update_owner on public.published_series
  for update to authenticated
  using (writer_id = (select auth.uid()))
  with check (writer_id = (select auth.uid()));
create policy published_series_delete_owner on public.published_series
  for delete to authenticated
  using (
    writer_id = (select auth.uid())
    and not exists (select 1 from public.works w where w.series_id = published_series.id)
  );
grant select on public.published_series to anon, authenticated;
grant insert, update, delete on public.published_series to authenticated;

create or replace function private.sync_published_work()
returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
 update public.published_works
 set title = new.title, category = new.category, author = new.author,
     summary = new.summary, body = new.body, cover = new.cover,
     series_id = new.series_id, part_number = new.part_number,
     series_title = (select ps.title from public.published_series ps where ps.id = new.series_id),
     series_status = (select ps.status from public.published_series ps where ps.id = new.series_id),
     updated_at = now()
 where work_id = new.id;
 return new;
end
$function$;

create or replace function private.sync_published_series()
returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
 update public.published_works
 set series_title = new.title, series_status = new.status, updated_at = now()
 where series_id = new.id;
 return new;
end
$function$;
create trigger sync_published_series_editions
  after update of title, status on public.published_series
  for each row execute function private.sync_published_series();

create or replace function public.publish_work(p_id uuid, p_version integer)
returns void language plpgsql set search_path to ''
as $function$
begin
  insert into public.published_works(
    work_id,title,category,author,summary,body,cover,writer_id,
    series_id,part_number,series_title,series_status
  )
  select w.id,w.title,w.category,w.author,w.summary,w.body,w.cover,w.writer_id,
         w.series_id,w.part_number,ps.title,ps.status
  from public.works w
  left join public.published_series ps on ps.id=w.series_id and ps.writer_id=w.writer_id
  where w.id=p_id and w.version=p_version and char_length(w.body)>0
    and (w.series_id is null or ps.id is not null)
  on conflict(work_id) do update set
    title=excluded.title, category=excluded.category, author=excluded.author,
    summary=excluded.summary, body=excluded.body, cover=excluded.cover,
    writer_id=excluded.writer_id, series_id=excluded.series_id,
    part_number=excluded.part_number, series_title=excluded.series_title,
    series_status=excluded.series_status, updated_at=now();
  if not found then
    raise exception 'The text changed, is empty, or the selected series is unavailable. Reload and try again';
  end if;
  update public.works set status='published', note='', updated_at=now() where id=p_id;
end
$function$;

drop function public.search_published_works(text,integer);
create function public.search_published_works(p_query text, p_limit integer default 60)
returns table(
  work_id uuid, title text, author text, category text, summary text, body text,
  cover text, published_at timestamptz, series_id uuid, part_number integer,
  series_title text, series_status text, rank real
)
language sql stable set search_path to ''
as $function$
 select w.work_id,w.title,w.author,w.category,w.summary,w.body,w.cover,w.published_at,
        w.series_id,w.part_number,w.series_title,w.series_status,
        ts_rank(w.search_vector,websearch_to_tsquery('simple',p_query)) as rank
 from public.published_works w
 where length(trim(coalesce(p_query,'')))>0
   and w.search_vector @@ websearch_to_tsquery('simple',p_query)
 order by ts_rank(w.search_vector,websearch_to_tsquery('simple',p_query)) desc,w.published_at desc
 limit least(greatest(coalesce(p_limit,60),1),100);
$function$;
grant execute on function public.search_published_works(text,integer) to anon, authenticated;
