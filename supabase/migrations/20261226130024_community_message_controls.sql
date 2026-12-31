alter table public.community_messages add column if not exists edited_at timestamptz, add column if not exists deleted_for_everyone_at timestamptz;
alter table public.community_conversations add column if not exists pinned_message_id uuid references public.community_messages(id) on delete set null;
update public.community_messages set body='This message was deleted by app admin.' where body='This message was delete by app admin.';
create or replace function public.edit_community_message(p_message_id uuid,p_body text) returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); begin
if v_user is null then raise exception 'Sign in to edit a message.'; end if;
if p_body is null or char_length(btrim(p_body)) not between 1 and 4000 then raise exception 'A message must contain between 1 and 4,000 characters.'; end if;
update public.community_messages set body=btrim(p_body),edited_at=now() where id=p_message_id and sender_id=v_user and deleted_for_everyone_at is null;
if not found then raise exception 'This message cannot be edited.'; end if; end; $$;
create or replace function public.delete_community_message_for_everyone(p_message_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); begin
if v_user is null then raise exception 'Sign in to delete a message.'; end if;
update public.community_messages set body='This message was deleted by app admin.',deleted_for_everyone_at=now(),edited_at=null where id=p_message_id and sender_id=v_user and deleted_for_everyone_at is null;
if not found then raise exception 'This message cannot be deleted.'; end if; end; $$;
create or replace function public.set_community_pinned_message(p_conversation_id uuid,p_message_id uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); begin
if v_user is null then raise exception 'Sign in to pin a message.'; end if;
if not exists(select 1 from public.community_conversations c where c.id=p_conversation_id and (c.participant_one=v_user or c.participant_two=v_user)) then raise exception 'You are not a participant in this conversation.'; end if;
if p_message_id is not null and not exists(select 1 from public.community_messages m where m.id=p_message_id and m.conversation_id=p_conversation_id and m.deleted_for_everyone_at is null) then raise exception 'Choose an active message from this conversation.'; end if;
update public.community_conversations set pinned_message_id=p_message_id where id=p_conversation_id and (participant_one=v_user or participant_two=v_user); end; $$;
revoke all on function public.edit_community_message(uuid,text) from public,anon;
revoke all on function public.delete_community_message_for_everyone(uuid) from public,anon;
revoke all on function public.set_community_pinned_message(uuid,uuid) from public,anon;
grant execute on function public.edit_community_message(uuid,text) to authenticated;
grant execute on function public.delete_community_message_for_everyone(uuid) to authenticated;
grant execute on function public.set_community_pinned_message(uuid,uuid) to authenticated;
create index if not exists community_conversations_pinned_message_idx on public.community_conversations(pinned_message_id);