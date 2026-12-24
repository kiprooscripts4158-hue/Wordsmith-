drop policy if exists beta_comments_reader_insert on public.beta_comments;

create policy beta_comments_reader_insert
on public.beta_comments
for insert
to authenticated
with check (
  reader_id = (select auth.uid())
  and private.beta_round_access(round_id, (select auth.uid()))
  and exists (
    select 1
    from public.beta_round_sections s
    where s.id = beta_comments.section_id
      and s.round_id = beta_comments.round_id
  )
);
