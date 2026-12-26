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
  if new.kind <> 'message' or new.message_id is null
     or not exists(select 1 from public.push_subscriptions s where s.user_id=new.recipient_id) then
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

create or replace function private.queue_wordsmith_publication_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.push_outbox(event_key,recipient_id,event_type,payload)
  select
    'publication:' || new.work_id::text || ':' || s.user_id::text,
    s.user_id,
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
  from public.push_subscriptions s
  where s.user_id is distinct from new.writer_id
  group by s.user_id
  on conflict (event_key) do nothing;
  return new;
end;
$$;
