create or replace function public.delete_community_message_for_everyone(p_message_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
 if v_user is null then raise exception 'Sign in to delete a message.'; end if;
 update public.community_messages
 set body = 'This message was deleted.',
     deleted_for_everyone_at = now(),
     edited_at = null
 where id = p_message_id and sender_id = v_user and deleted_for_everyone_at is null;
 if not found then raise exception 'This message cannot be deleted.'; end if;
end;
$$;
revoke all on function public.delete_community_message_for_everyone(uuid) from public, anon;
grant execute on function public.delete_community_message_for_everyone(uuid) to authenticated;