create schema if not exists extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
drop policy if exists push_subscriptions_read_own on public.push_subscriptions;
create policy push_subscriptions_read_own on public.push_subscriptions for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists push_subscriptions_insert_own on public.push_subscriptions;
create policy push_subscriptions_insert_own on public.push_subscriptions for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists push_subscriptions_update_own on public.push_subscriptions;
create policy push_subscriptions_update_own on public.push_subscriptions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists push_subscriptions_delete_own on public.push_subscriptions;
create policy push_subscriptions_delete_own on public.push_subscriptions for delete to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('message','publication')),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','processing','sent','failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text
);
create index if not exists push_outbox_pending_idx on public.push_outbox(status,next_attempt_at,created_at);
alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from anon, authenticated;
grant all on public.push_outbox to service_role;

create or replace function public.claim_wordsmith_push_outbox(p_limit integer default 40)
returns setof public.push_outbox
language sql
security definer
set search_path = ''
as $$
  with candidates as (
    select q.id
    from public.push_outbox q
    where q.status = 'pending' and q.next_attempt_at <= now()
    order by q.created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit,40),100))
  )
  update public.push_outbox q
  set status='processing', updated_at=now()
  from candidates c
  where q.id=c.id
  returning q.*;
$$;
revoke all on function public.claim_wordsmith_push_outbox(integer) from public, anon, authenticated;
grant execute on function public.claim_wordsmith_push_outbox(integer) to service_role;

create or replace function public.get_wordsmith_push_runtime_secrets()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'dispatch_token',(select decrypted_secret from vault.decrypted_secrets where name='wordsmith_push_dispatch_token' limit 1),
    'vapid_private_key',(select decrypted_secret from vault.decrypted_secrets where name='wordsmith_push_vapid_private_key' limit 1)
  );
$$;
revoke all on function public.get_wordsmith_push_runtime_secrets() from public, anon, authenticated;
grant execute on function public.get_wordsmith_push_runtime_secrets() to service_role;

create or replace function private.queue_wordsmith_message_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message public.community_messages%rowtype;
  v_actor_name text;
begin
  if new.kind <> 'message' or new.message_id is null then
    return new;
  end if;
  select * into v_message from public.community_messages where id=new.message_id;
  if not found then return new; end if;
  select coalesce(nullif(btrim(name),''),'A WORDSMITH member') into v_actor_name
  from public.profiles where user_id=new.actor_id;
  insert into public.push_outbox(event_key,recipient_id,event_type,payload)
  values (
    'message:' || new.message_id::text,
    new.recipient_id,
    'message',
    jsonb_build_object(
      'type','message',
      'title',coalesce(v_actor_name,'A WORDSMITH member'),
      'body',left(regexp_replace(coalesce(v_message.body,'You have a new message.'), '\s+', ' ', 'g'),160),
      'url','/#portal=community',
      'icon','/icon.svg',
      'tag','message-' || new.conversation_id::text
    )
  )
  on conflict (event_key) do nothing;
  return new;
end;
$$;
drop trigger if exists community_message_push_outbox on public.community_notifications;
create trigger community_message_push_outbox
after insert on public.community_notifications
for each row when (new.kind='message')
execute function private.queue_wordsmith_message_push();

create or replace function private.queue_wordsmith_publication_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.push_outbox(event_key,recipient_id,event_type,payload)
  select
    'publication:' || new.work_id::text || ':' || u.id::text,
    u.id,
    'publication',
    jsonb_build_object(
      'type','publication',
      'title','New on WORDSMITH: ' || new.title,
      'body',left(coalesce(nullif(new.summary,''),'A new work by ' || new.author),180),
      'image',nullif(new.cover,''),
      'url','/#portal=read',
      'icon','/icon.svg',
      'badge','/icon.svg',
      'tag','publication-' || left(replace(new.work_id::text,'-',''),24)
    )
  from auth.users u
  where u.id is distinct from new.writer_id
  on conflict (event_key) do nothing;
  return new;
end;
$$;
drop trigger if exists published_work_push_outbox on public.published_works;
create trigger published_work_push_outbox
after insert on public.published_works
for each row execute function private.queue_wordsmith_publication_push();
