-- Keep privileged implementation details in the private schema.
-- Preserve the public RPC names as SECURITY INVOKER wrappers for compatibility.

create or replace function private.delete_my_account()
returns void
language plpgsql
security definer
set search_path=''
as $function$
begin
 if private.is_owner() then
  raise exception 'The owner account cannot be deleted here';
 end if;
 delete from auth.users where id=auth.uid();
end
$function$;

create or replace function public.delete_my_account()
returns void
language sql
security invoker
set search_path=''
as $function$
 select private.delete_my_account();
$function$;

create or replace function private.report_comment(p uuid)
returns void
language sql
security definer
set search_path=''
as $function$
 update public.comments
 set reported=true
 where id=p and auth.uid() is not null;
$function$;

create or replace function public.report_comment(p uuid)
returns void
language sql
security invoker
set search_path=''
as $function$
 select private.report_comment(p);
$function$;

grant usage on schema private to authenticated;
revoke all on function private.delete_my_account() from public,anon;
revoke all on function private.report_comment(uuid) from public,anon;
grant execute on function private.delete_my_account() to authenticated;
grant execute on function private.report_comment(uuid) to authenticated;
revoke all on function public.delete_my_account() from public,anon;
revoke all on function public.report_comment(uuid) from public,anon;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.report_comment(uuid) to authenticated;
