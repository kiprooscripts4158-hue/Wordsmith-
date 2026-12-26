create policy push_outbox_service_role_only on public.push_outbox for all to service_role using (true) with check (true);
