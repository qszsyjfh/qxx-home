-- 阶段 0 测试用的表。只用于测试，正式留言板会另建表并加口令保护。
-- 用法：Supabase 后台 → SQL Editor → New query → 粘贴全部 → Run

create table if not exists public.test_messages (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  who text not null check (who in ('她', '他')),
  place text not null check (char_length(place) <= 20),
  content text not null check (char_length(content) between 1 and 200)
);

alter table public.test_messages enable row level security;

drop policy if exists "test read" on public.test_messages;
create policy "test read" on public.test_messages
  for select to anon using (true);

drop policy if exists "test insert" on public.test_messages;
create policy "test insert" on public.test_messages
  for insert to anon with check (true);

grant select, insert on public.test_messages to anon;
