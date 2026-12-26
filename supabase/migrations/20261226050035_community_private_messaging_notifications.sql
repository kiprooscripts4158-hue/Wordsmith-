create table public.community_conversations (
 id uuid primary key default gen_random_uuid(),
 participant_one uuid not null references auth.users(id) on delete cascade,
 participant_two uuid not null references auth.users(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade default auth.uid(),
 created_at timestamptz not null default now(),
 last_message_at timestamptz,
 last_message_sender_id uuid references auth.users(id) on delete set null,
 constraint community_conversations_distinct_people check (participant_one <> participant_two),
 constraint community_conversations_canonical_pair check (participant_one < participant_two),
 constraint community_conversations_pair_unique unique (participant_one, participant_two)
);
create table public.community_messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.community_conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 body text not null check (char_length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index community_messages_conversation_created_idx on public.community_messages (conversation_id, created_at desc);
create table public.community_conversation_reads (
 conversation_id uuid not null references public.community_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 last_read_at timestamptz not null default now(),
 primary key (conversation_id, user_id)
);
create table public.community_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 kind text not null check (kind in ('follow','reaction','comment','message')),
 post_id uuid references public.community_posts(id) on delete cascade,
 conversation_id uuid references public.community_conversations(id) on delete cascade,
 message_id uuid references public.community_messages(id) on delete cascade,
 created_at timestamptz not null default now(),
 read_at timestamptz,
 constraint community_notifications_context_check check (
  (kind in ('follow','reaction','comment') and post_id is not null and conversation_id is null and message_id is null)
  or (kind = 'follow' and post_id is null and conversation_id is null and message_id is null)
  or (kind = 'message' and conversation_id is not null and message_id is not null and post_id is null)
 )
);
create index community_notifications_inbox_idx on public.community_notifications (recipient_id, created_at desc);
create index community_conversations_participant_one_idx on public.community_conversations (participant_one, last_message_at desc nulls last);
create index community_conversations_participant_two_idx on public.community_conversations (participant_two, last_message_at desc nulls last);
alter table public.community_conversations enable row level security;
alter table public.community_messages enable row level security;
alter table public.community_conversation_reads enable row level security;
alter table public.community_notifications enable row level security;
grant select on public.community_conversations to authenticated;
grant select, insert, delete on public.community_messages to authenticated;
grant select, insert, update on public.community_conversation_reads to authenticated;
grant select on public.community_notifications to authenticated;
grant update (read_at) on public.community_notifications to authenticated;
create policy "community_conversations_participant_read" on public.community_conversations for select to authenticated using ((select auth.uid()) = participant_one or (select auth.uid()) = participant_two);
create policy "community_messages_participant_read" on public.community_messages for select to authenticated using (exists (select 1 from public.community_conversations c where c.id = conversation_id and ((select auth.uid()) = c.participant_one or (select auth.uid()) = c.participant_two)));
create policy "community_messages_participant_send" on public.community_messages for insert to authenticated with check (sender_id = (select auth.uid()) and exists (select 1 from public.community_conversations c where c.id = conversation_id and ((select auth.uid()) = c.participant_one or (select auth.uid()) = c.participant_two)));
create policy "community_messages_sender_delete" on public.community_messages for delete to authenticated using (sender_id = (select auth.uid()));
create policy "community_conversation_reads_own_read" on public.community_conversation_reads for select to authenticated using (user_id = (select auth.uid()));
create policy "community_conversation_reads_own_insert" on public.community_conversation_reads for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.community_conversations c where c.id = conversation_id and ((select auth.uid()) = c.participant_one or (select auth.uid()) = c.participant_two)));
create policy "community_conversation_reads_own_update" on public.community_conversation_reads for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (select 1 from public.community_conversations c where c.id = conversation_id and ((select auth.uid()) = c.participant_one or (select auth.uid()) = c.participant_two)));
create policy "community_notifications_recipient_read" on public.community_notifications for select to authenticated using (recipient_id = (select auth.uid()));
create policy "community_notifications_recipient_mark_read" on public.community_notifications for update to authenticated using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));
create or replace function public.start_community_conversation(p_recipient_id uuid, p_body text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_sender uuid := auth.uid(); v_one uuid; v_two uuid; v_conversation_id uuid;
begin
 if v_sender is null then raise exception 'You must be signed in to start a conversation.'; end if;
 if p_recipient_id is null or p_recipient_id = v_sender then raise exception 'Choose another WORDSMITH member.'; end if;
 if not exists (select 1 from auth.users u where u.id = p_recipient_id) then raise exception 'That member could not be found.'; end if;
 if p_body is not null and char_length(btrim(p_body)) > 4000 then raise exception 'A message cannot exceed 4,000 characters.'; end if;
 v_one := least(v_sender, p_recipient_id); v_two := greatest(v_sender, p_recipient_id);
 insert into public.community_conversations (participant_one, participant_two, created_by) values (v_one, v_two, v_sender)
 on conflict (participant_one, participant_two) do update set id = public.community_conversations.id returning id into v_conversation_id;
 insert into public.community_conversation_reads (conversation_id, user_id, last_read_at) values (v_conversation_id, v_sender, now()) on conflict (conversation_id, user_id) do nothing;
 if p_body is not null and char_length(btrim(p_body)) > 0 then insert into public.community_messages (conversation_id, sender_id, body) values (v_conversation_id, v_sender, btrim(p_body)); end if;
 return v_conversation_id;
end; $$;
revoke all on function public.start_community_conversation(uuid, text) from public, anon;
grant execute on function public.start_community_conversation(uuid, text) to authenticated;
create or replace function private.on_community_message_insert() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_recipient uuid;
begin
 update public.community_conversations set last_message_at = new.created_at, last_message_sender_id = new.sender_id where id = new.conversation_id
 returning case when participant_one = new.sender_id then participant_two else participant_one end into v_recipient;
 if v_recipient is not null and v_recipient <> new.sender_id then insert into public.community_notifications (recipient_id, actor_id, kind, conversation_id, message_id) values (v_recipient, new.sender_id, 'message', new.conversation_id, new.id); end if;
 return new;
end; $$;
create trigger community_message_after_insert after insert on public.community_messages for each row execute function private.on_community_message_insert();
create or replace function private.on_community_follow_insert() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.follower_id <> new.followed_id then insert into public.community_notifications (recipient_id, actor_id, kind) values (new.followed_id, new.follower_id, 'follow'); end if;
 return new;
end; $$;
create trigger community_follow_after_insert after insert on public.community_follows for each row execute function private.on_community_follow_insert();
create or replace function private.on_community_reaction_insert() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_author uuid;
begin
 select author_id into v_author from public.community_posts where id = new.post_id and status = 'published';
 if v_author is not null and v_author <> new.user_id then insert into public.community_notifications (recipient_id, actor_id, kind, post_id) values (v_author, new.user_id, 'reaction', new.post_id); end if;
 return new;
end; $$;
create trigger community_reaction_after_insert after insert on public.community_reactions for each row execute function private.on_community_reaction_insert();
create or replace function private.on_community_comment_insert() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_author uuid;
begin
 select author_id into v_author from public.community_posts where id = new.post_id and status = 'published';
 if v_author is not null and v_author <> new.author_id then insert into public.community_notifications (recipient_id, actor_id, kind, post_id) values (v_author, new.author_id, 'comment', new.post_id); end if;
 return new;
end; $$;
create trigger community_comment_after_insert after insert on public.community_comments for each row execute function private.on_community_comment_insert();
alter table public.community_messages replica identity full;
alter table public.community_notifications replica identity full;
alter publication supabase_realtime add table public.community_messages;
alter publication supabase_realtime add table public.community_notifications;
