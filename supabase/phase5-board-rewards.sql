-- 留言板 + 给 qq 的奖励 + 手机通知（先运行过 phase3-stars.sql）
-- 可以重复运行，不会清掉数据。这里没有任何密码；通知频道由数据库随机生成，只有管理页能看到。
create extension if not exists pg_net with schema extensions;

create table if not exists private.messages (
  id bigint generated always as identity primary key,
  room text not null references private.rooms (room),
  client_id uuid not null,
  who text not null check (who in ('qq', 'xmww')),
  body text not null check (char_length(body) between 1 and 500),
  reply_to bigint references private.messages (id) on delete set null,
  at timestamptz not null default now(),
  unique (room, client_id)
);
create index if not exists messages_recent on private.messages (room, id desc);

create table if not exists private.rewards (
  id bigint generated always as identity primary key,
  room text not null references private.rooms (room),
  name text not null check (char_length(name) between 1 and 30),
  note text not null default '' check (char_length(note) <= 100),
  price integer not null check (price between 1 and 100000),
  active boolean not null default true
);

create table if not exists private.redemptions (
  id uuid not null,
  room text not null references private.rooms (room),
  name text not null,
  price integer not null,
  at timestamptz not null default now(),
  done_at timestamptz,
  primary key (room, id)
);

create table if not exists private.settings (key text primary key, value text not null);
insert into private.settings values ('ntfy_topic', 'qxx-' || encode(extensions.gen_random_bytes(16), 'hex')) on conflict do nothing;

alter table private.messages enable row level security;
alter table private.rewards enable row level security;
alter table private.redemptions enable row level security;
alter table private.settings enable row level security;

-- 通知只说有新消息，不带内容；发不出去也不影响留言
create or replace function private.notify(p_room text, p_text text) returns void
language plpgsql set search_path = '' as $$
begin
  perform net.http_post(url := 'https://ntfy.sh/', body := jsonb_build_object(
    'topic', (select value from private.settings where key = 'ntfy_topic'),
    'title', '小窝' || case when p_room = 'preview' then '（预览版）' else '' end,
    'message', p_text));
exception when others then null;
end $$;

-- 口令对就返回 null，不对返回原因
create or replace function private.check_pass(p_room text, p_pass text) returns text
language plpgsql set search_path = '' as $$
declare h text;
begin
  select pass_hash into h from private.rooms where room = p_room;
  if h is null then return 'unset'; end if;
  if (select count(*) from private.pass_fails where room = p_room and at > now() - interval '10 minutes') >= 20 then return 'locked'; end if;
  if h <> extensions.crypt(coalesce(p_pass, ''), h) then
    delete from private.pass_fails where at < now() - interval '1 day';
    insert into private.pass_fails (room) values (p_room);
    return 'pass';
  end if;
  return null;
end $$;

create or replace function private.board_page(p_room text, p_before bigint) returns jsonb
language sql stable set search_path = '' as $$
  with page as (
    select * from private.messages where room = p_room and (p_before is null or id < p_before) order by id desc limit 50
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'who', p.who, 'text', p.body, 'at', p.at,
      're', case when r.id is null then null else jsonb_build_object('who', r.who, 'text', left(r.body, 60)) end) order by p.id desc), '[]'::jsonb),
    'more', exists (select 1 from private.messages m where m.room = p_room and m.id < (select min(id) from page)))
  from page p left join private.messages r on r.id = p.reply_to;
$$;

create or replace function private.add_message(p_room text, p_who text, p_id uuid, p_body text, p_reply bigint) returns boolean
language plpgsql set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 500 then raise exception 'bad length'; end if;
  insert into private.messages (room, client_id, who, body, reply_to)
  values (p_room, p_id, p_who, trim(p_body), (select id from private.messages where id = p_reply and room = p_room))
  on conflict (room, client_id) do nothing;
  return found;
end $$;

create or replace function private.rewards_state(p_room text, p_all boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'rewards', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'note', note, 'price', price, 'active', active) order by active desc, price, id), '[]'::jsonb)
      from private.rewards where room = p_room and (active or p_all)),
    'mine', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'price', price, 'at', at, 'done', done_at) order by (done_at is null) desc, at desc), '[]'::jsonb)
      from (select * from private.redemptions where room = p_room order by (done_at is null) desc, at desc limit 100) t));
$$;

-- —— qq 的手机用 ——
create or replace function public.qq_sync(p_room text, p_pass text, p_entries jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  err text := private.check_pass(p_room, p_pass);
  e jsonb;
  b bigint;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if jsonb_typeof(p_entries) = 'array' and jsonb_array_length(p_entries) > 0 then
    if jsonb_array_length(p_entries) > 100 then raise exception 'too many'; end if;
    perform pg_advisory_xact_lock(hashtext('stars-' || p_room));
    for e in select * from jsonb_array_elements(p_entries) loop
      if e->>'id' like 'admin-%' or e->>'id' like 'fix-%' or e->>'id' like 'redeem-%' then raise exception 'bad id'; end if;
      insert into private.stars_ledger (room, id, at, n, why, src)
      values (p_room, e->>'id', least((e->>'at')::timestamptz, now()), (e->>'n')::int, left(coalesce(e->>'why', ''), 60), 'qq')
      on conflict (room, id) do nothing;
    end loop;
    -- 她买东西的同时被扣了星星，可能会变成负数：补到 0
    b := private.balance(p_room);
    if b < 0 then
      insert into private.stars_ledger (room, id, n, why, src) values (p_room, 'fix-' || gen_random_uuid(), -b, '补到 0', 'fix');
    end if;
  end if;
  return jsonb_build_object('balance', private.balance(p_room), 'entries', private.recent(p_room, 30),
    'board', (select coalesce(max(id), 0) from private.messages where room = p_room and who = 'xmww'));
end $$;

create or replace function public.qq_board(p_room text, p_pass text, p_before bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare err text := private.check_pass(p_room, p_pass);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  return private.board_page(p_room, p_before);
end $$;

create or replace function public.qq_post(p_room text, p_pass text, p_id uuid, p_body text, p_reply bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare err text := private.check_pass(p_room, p_pass);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if private.add_message(p_room, 'qq', p_id, p_body, p_reply) then perform private.notify(p_room, 'qq 给你留言啦'); end if;
  return private.board_page(p_room, null);
end $$;

create or replace function public.qq_rewards(p_room text, p_pass text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare err text := private.check_pass(p_room, p_pass);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  return private.rewards_state(p_room, false);
end $$;

-- 换奖励：扣星星和记录一起成功或一起失败；同一个编号只算一次
create or replace function public.qq_redeem(p_room text, p_pass text, p_id uuid, p_reward bigint, p_price int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  err text := private.check_pass(p_room, p_pass);
  r private.rewards;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  perform pg_advisory_xact_lock(hashtext('stars-' || p_room));
  if not exists (select 1 from private.redemptions where room = p_room and id = p_id) then
    select * into r from private.rewards where id = p_reward and room = p_room and active;
    if r.id is null then return jsonb_build_object('error', 'gone'); end if;
    if r.price is distinct from p_price then return jsonb_build_object('error', 'changed'); end if;
    if private.balance(p_room) < r.price then return jsonb_build_object('error', 'poor'); end if;
    insert into private.stars_ledger (room, id, n, why, src) values (p_room, 'redeem-' || p_id, -r.price, '换了' || r.name, 'qq');
    insert into private.redemptions (id, room, name, price) values (p_id, p_room, r.name, r.price);
    perform private.notify(p_room, 'qq 用星星换了一个奖励');
  end if;
  return private.rewards_state(p_room, false) || jsonb_build_object('balance', private.balance(p_room), 'entries', private.recent(p_room, 30));
end $$;

-- —— 只有管理账号能用 ——
create or replace function public.admin_board(p_room text, p_before bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  return private.board_page(p_room, p_before);
end $$;

create or replace function public.admin_post(p_room text, p_id uuid, p_body text, p_reply bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  perform private.add_message(p_room, 'xmww', p_id, p_body, p_reply);
  return private.board_page(p_room, null);
end $$;

create or replace function public.admin_delete_message(p_room text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  delete from private.messages where room = p_room and id = p_id;
  return private.board_page(p_room, null);
end $$;

create or replace function public.admin_export(p_room text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('who', m.who, 'text', m.body, 'at', m.at, 're', left(r.body, 60)) order by m.id), '[]'::jsonb)
    from private.messages m left join private.messages r on r.id = m.reply_to where m.room = p_room);
end $$;

create or replace function public.admin_rewards(p_room text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  return private.rewards_state(p_room, true);
end $$;

create or replace function public.admin_save_reward(p_room text, p_id bigint, p_name text, p_note text, p_price int, p_active boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  if p_id is null then
    insert into private.rewards (room, name, note, price, active) values (p_room, trim(p_name), trim(coalesce(p_note, '')), p_price, p_active);
  else
    update private.rewards set name = trim(p_name), note = trim(coalesce(p_note, '')), price = p_price, active = p_active where id = p_id and room = p_room;
  end if;
  return private.rewards_state(p_room, true);
end $$;

create or replace function public.admin_done(p_room text, p_id uuid, p_done boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  update private.redemptions set done_at = case when p_done then now() end where room = p_room and id = p_id;
  return private.rewards_state(p_room, true);
end $$;

create or replace function public.admin_notify(p_test boolean) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  if p_test then perform private.notify('live', '通知测试成功'); end if;
  return (select value from private.settings where key = 'ntfy_topic');
end $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'qq\_%' or p.proname like 'admin\_%') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to %s', f, case when f::text like 'qq\_%' or f::text like 'public.qq\_%' then 'anon' else 'authenticated' end);
  end loop;
end $$;

notify pgrst, 'reload schema';
