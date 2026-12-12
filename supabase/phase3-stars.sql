-- 阶段 3：星星流水（qq 的手机上传，xmww 在管理页加减）
-- 用法：Supabase 后台 → SQL Editor → 粘贴全部 → Run。可以重复运行，不会清掉数据。
-- 这里没有任何密码：口令在管理页里设，管理账号在 Authentication → Users 里建。

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 每个房间一个口令（只存加密后的）。live 正式版，preview 预览版
create table if not exists private.rooms (
  room text primary key check (room in ('live', 'preview')),
  pass_hash text
);
insert into private.rooms (room) values ('live'), ('preview') on conflict do nothing;

create table if not exists private.stars_ledger (
  seq bigint generated always as identity,
  room text not null references private.rooms (room),
  id text not null check (char_length(id) between 1 and 60),
  at timestamptz not null default now(),
  n integer not null check (n <> 0 and n between -1000000 and 1000000),
  why text not null default '' check (char_length(why) <= 60),
  src text not null check (src in ('qq', 'admin', 'fix')),
  primary key (room, id)
);
create index if not exists stars_ledger_recent on private.stars_ledger (room, seq desc);

create table if not exists private.pass_fails (
  room text not null,
  at timestamptz not null default now()
);

create table if not exists private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table private.rooms enable row level security;
alter table private.stars_ledger enable row level security;
alter table private.pass_fails enable row level security;
alter table private.admins enable row level security;

create or replace function private.balance(p_room text) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(n), 0) from private.stars_ledger where room = p_room;
$$;

create or replace function private.recent(p_room text, p_limit int) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', at, 'n', n, 'why', why, 'src', src) order by seq desc), '[]'::jsonb)
  from (select * from private.stars_ledger where room = p_room order by seq desc limit p_limit) t;
$$;

-- qq 的手机用：口令对了才能交流水、看总数
create or replace function public.qq_sync(p_room text, p_pass text, p_entries jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  h text;
  e jsonb;
  b bigint;
begin
  select pass_hash into h from private.rooms where room = p_room;
  if h is null then return jsonb_build_object('error', 'unset'); end if;
  -- 10 分钟里错 20 次就先锁住，防止有人一直猜口令
  if (select count(*) from private.pass_fails where room = p_room and at > now() - interval '10 minutes') >= 20 then
    return jsonb_build_object('error', 'locked');
  end if;
  if h <> extensions.crypt(coalesce(p_pass, ''), h) then
    delete from private.pass_fails where at < now() - interval '1 day';
    insert into private.pass_fails (room) values (p_room);
    return jsonb_build_object('error', 'pass');
  end if;
  if jsonb_typeof(p_entries) = 'array' and jsonb_array_length(p_entries) > 0 then
    if jsonb_array_length(p_entries) > 100 then raise exception 'too many'; end if;
    perform pg_advisory_xact_lock(hashtext('stars-' || p_room));
    for e in select * from jsonb_array_elements(p_entries) loop
      if e->>'id' like 'admin-%' or e->>'id' like 'fix-%' then raise exception 'bad id'; end if;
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
  return jsonb_build_object('balance', private.balance(p_room), 'entries', private.recent(p_room, 30));
end $$;

-- 下面这些只有管理账号能用
create or replace function private.check_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from private.admins where user_id = (select auth.uid())) then
    raise exception 'not admin' using errcode = '42501';
  end if;
end $$;

create or replace function public.admin_state(p_room text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  return jsonb_build_object(
    'balance', private.balance(p_room),
    'entries', private.recent(p_room, 50),
    'has_pass', (select pass_hash is not null from private.rooms where room = p_room));
end $$;

-- 一次最多加减 100 颗；扣的时候最多扣到 0
create or replace function public.admin_add(p_room text, p_n int, p_why text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare amount int;
begin
  perform private.check_admin();
  if p_n is null or p_n = 0 or abs(p_n) > 100 then raise exception 'bad amount'; end if;
  perform pg_advisory_xact_lock(hashtext('stars-' || p_room));
  amount := greatest(p_n, -private.balance(p_room));
  if amount <> 0 then
    insert into private.stars_ledger (room, id, n, why, src)
    values (p_room, 'admin-' || gen_random_uuid(), amount, left(coalesce(trim(p_why), ''), 60), 'admin');
  end if;
  return public.admin_state(p_room);
end $$;

create or replace function public.admin_set_pass(p_room text, p_pass text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  if char_length(trim(coalesce(p_pass, ''))) < 6 then raise exception 'too short'; end if;
  update private.rooms set pass_hash = extensions.crypt(trim(p_pass), extensions.gen_salt('bf', 8)) where room = p_room;
  delete from private.pass_fails where room = p_room;
  return public.admin_state(p_room);
end $$;

revoke execute on function public.qq_sync(text, text, jsonb), public.admin_state(text), public.admin_add(text, int, text), public.admin_set_pass(text, text) from public, anon, authenticated;
grant execute on function public.qq_sync(text, text, jsonb) to anon;
grant execute on function public.admin_state(text), public.admin_add(text, int, text), public.admin_set_pass(text, text) to authenticated;

notify pgrst, 'reload schema';
