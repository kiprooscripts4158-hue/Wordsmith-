-- Consolidate overlapping Beta Reading RLS policies.
-- Preserve reader/owner access while avoiding SELECT via broad FOR ALL policies.

drop policy if exists beta_feedback_reader_write on public.beta_feedback;
create policy beta_feedback_reader_insert on public.beta_feedback
for insert to authenticated
with check (
 reader_id=(select auth.uid())
 and private.beta_round_access(round_id,(select auth.uid()))
 and ((section_id is null) or exists(
  select 1 from public.beta_round_sections s
  where s.id=beta_feedback.section_id and s.round_id=beta_feedback.round_id
 ))
);
create policy beta_feedback_reader_update on public.beta_feedback
for update to authenticated
using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())))
with check (
 reader_id=(select auth.uid())
 and private.beta_round_access(round_id,(select auth.uid()))
 and ((section_id is null) or exists(
  select 1 from public.beta_round_sections s
  where s.id=beta_feedback.section_id and s.round_id=beta_feedback.round_id
 ))
);
create policy beta_feedback_reader_delete on public.beta_feedback
for delete to authenticated
using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())));

drop policy if exists beta_progress_reader_write on public.beta_progress;
create policy beta_progress_reader_insert on public.beta_progress
for insert to authenticated
with check (
 reader_id=(select auth.uid())
 and private.beta_round_access(round_id,(select auth.uid()))
 and exists(
  select 1 from public.beta_round_sections s
  where s.id=beta_progress.section_id and s.round_id=beta_progress.round_id
 )
);
create policy beta_progress_reader_update on public.beta_progress
for update to authenticated
using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())))
with check (
 reader_id=(select auth.uid())
 and private.beta_round_access(round_id,(select auth.uid()))
 and exists(
  select 1 from public.beta_round_sections s
  where s.id=beta_progress.section_id and s.round_id=beta_progress.round_id
 )
);
create policy beta_progress_reader_delete on public.beta_progress
for delete to authenticated
using (reader_id=(select auth.uid()) and private.beta_round_access(round_id,(select auth.uid())));

drop policy if exists beta_rounds_owner_all on public.beta_rounds;
drop policy if exists beta_rounds_reader_select on public.beta_rounds;
create policy beta_rounds_participants_select on public.beta_rounds
for select to authenticated
using (
 owner_id=(select auth.uid())
 or private.beta_round_access(id,(select auth.uid()))
);
create policy beta_rounds_owner_insert on public.beta_rounds
for insert to authenticated
with check (owner_id=(select auth.uid()));
create policy beta_rounds_owner_update on public.beta_rounds
for update to authenticated
using (owner_id=(select auth.uid()))
with check (owner_id=(select auth.uid()));
create policy beta_rounds_owner_delete on public.beta_rounds
for delete to authenticated
using (owner_id=(select auth.uid()));

drop policy if exists beta_sections_owner_select on public.beta_round_sections;
drop policy if exists beta_sections_reader_select on public.beta_round_sections;
create policy beta_sections_participants_select on public.beta_round_sections
for select to authenticated
using (
 exists(
  select 1 from public.beta_rounds r
  where r.id=beta_round_sections.round_id and r.owner_id=(select auth.uid())
 )
 or private.beta_round_access(round_id,(select auth.uid()))
);
