alter table public.beta_rounds alter column project_id drop not null;
alter table public.beta_rounds add column if not exists work_id uuid references public.works(id) on delete restrict;
alter table public.beta_rounds add constraint beta_rounds_one_source check ((project_id is not null) <> (work_id is not null));
alter table public.beta_rounds drop constraint if exists beta_rounds_project_id_fkey;
alter table public.beta_rounds add constraint beta_rounds_project_id_fkey foreign key(project_id) references public.studio_projects(id) on delete restrict;