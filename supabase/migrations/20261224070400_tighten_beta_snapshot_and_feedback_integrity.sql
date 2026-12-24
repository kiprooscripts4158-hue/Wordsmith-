drop policy if exists beta_sections_owner_all on public.beta_round_sections;
create policy beta_sections_owner_select on public.beta_round_sections
for select to authenticated
using (exists (
  select 1 from public.beta_rounds r
  where r.id = beta_round_sections.round_id
    and r.owner_id = (select auth.uid())
));
create policy beta_sections_owner_insert on public.beta_round_sections
for insert to authenticated
with check (exists (
  select 1 from public.beta_rounds r
  where r.id = beta_round_sections.round_id
    and r.owner_id = (select auth.uid())
));

drop policy if exists beta_comments_reader_update on public.beta_comments;
create policy beta_comments_reader_update on public.beta_comments
for update to authenticated
using (
  reader_id = (select auth.uid())
  and private.beta_round_access(round_id, (select auth.uid()))
)
with check (
  reader_id = (select auth.uid())
  and private.beta_round_access(round_id, (select auth.uid()))
  and exists (
    select 1 from public.beta_round_sections s
    where s.id = beta_comments.section_id
      and s.round_id = beta_comments.round_id
  )
);

drop policy if exists beta_feedback_reader_write on public.beta_feedback;
create policy beta_feedback_reader_write on public.beta_feedback
for all to authenticated
using (
  reader_id = (select auth.uid())
  and private.beta_round_access(round_id, (select auth.uid()))
)
with check (
  reader_id = (select auth.uid())
  and private.beta_round_access(round_id, (select auth.uid()))
  and (
    section_id is null
    or exists (
      select 1 from public.beta_round_sections s
      where s.id = beta_feedback.section_id
        and s.round_id = beta_feedback.round_id
    )
  )
);

drop policy if exists beta_progress_reader_write on public.beta_progress;
create policy beta_progress_reader_write on public.beta_progress
for all to authenticated
using (
  reader_id = (select auth.uid())
  and private.beta_round_access(round_id, (select auth.uid()))
)
with check (
  reader_id = (select auth.uid())
  and private.beta_round_access(round_id, (select auth.uid()))
  and exists (
    select 1 from public.beta_round_sections s
    where s.id = beta_progress.section_id
      and s.round_id = beta_progress.round_id
  )
);
