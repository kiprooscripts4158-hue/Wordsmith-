-- Index foreign-key columns used by Beta Reading and Creative Studio lookups.
-- Additive only: this migration does not change or remove user data.

create index if not exists idx_beta_access_reader_id on public.beta_access(reader_id);
create index if not exists idx_beta_comments_reader_id on public.beta_comments(reader_id);
create index if not exists idx_beta_comments_section_id on public.beta_comments(section_id);
create index if not exists idx_beta_feedback_reader_id on public.beta_feedback(reader_id);
create index if not exists idx_beta_feedback_section_id on public.beta_feedback(section_id);
create index if not exists idx_beta_invitation_attempts_user_id on public.beta_invitation_attempts(user_id);
create index if not exists idx_beta_invitations_accepted_by on public.beta_invitations(accepted_by);
create index if not exists idx_beta_invitations_owner_id on public.beta_invitations(owner_id);
create index if not exists idx_beta_invitations_round_id on public.beta_invitations(round_id);
create index if not exists idx_beta_progress_section_id on public.beta_progress(section_id);
create index if not exists idx_beta_rounds_owner_id on public.beta_rounds(owner_id);
create index if not exists idx_beta_rounds_project_id on public.beta_rounds(project_id);
create index if not exists idx_beta_rounds_work_id on public.beta_rounds(work_id);
create index if not exists idx_studio_project_assets_created_by on public.studio_project_assets(created_by);
