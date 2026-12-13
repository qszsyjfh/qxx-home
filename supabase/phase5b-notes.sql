-- 便利贴的颜色和小贴纸（先运行过 phase5-board-rewards.sql）。可以重复运行，不会清掉留言。
begin;
alter table private.messages add column if not exists color text check (color in ('pink', 'blue', 'yellow', 'green', 'purple', 'white'));
alter table private.messages add column if not exists sticker text check (sticker in ('heart', 'paw', 'star', 'moon', 'flower', 'duck'));

create or replace function private.board_page(p_room text, p_before bigint) returns jsonb
language sql stable set search_path = '' as $$
  with page as (
    select * from private.messages where room = p_room and (p_before is null or id < p_before) order by id desc limit 50
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'who', p.who, 'text', p.body, 'at', p.at, 'color', p.color, 'sticker', p.sticker,
      're', case when r.id is null then null else jsonb_build_object('who', r.who, 'text', left(r.body, 60)) end) order by p.id desc), '[]'::jsonb),
    'more', exists (select 1 from private.messages m where m.room = p_room and m.id < (select min(id) from page)))
  from page p left join private.messages r on r.id = p.reply_to;
$$;

drop function if exists private.add_message(text, text, uuid, text, bigint);
create or replace function private.add_message(p_room text, p_who text, p_id uuid, p_body text, p_reply bigint, p_color text, p_sticker text) returns boolean
language plpgsql set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 500 then raise exception 'bad length'; end if;
  insert into private.messages (room, client_id, who, body, reply_to, color, sticker)
  values (p_room, p_id, p_who, trim(p_body), (select id from private.messages where id = p_reply and room = p_room), p_color, p_sticker)
  on conflict (room, client_id) do nothing;
  return found;
end $$;

drop function if exists public.qq_post(text, text, uuid, text, bigint);
create or replace function public.qq_post(p_room text, p_pass text, p_id uuid, p_body text, p_reply bigint, p_color text default null, p_sticker text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare err text := private.check_pass(p_room, p_pass);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if private.add_message(p_room, 'qq', p_id, p_body, p_reply, p_color, p_sticker) then perform private.notify(p_room, 'qq 给你留言啦'); end if;
  return private.board_page(p_room, null);
end $$;

drop function if exists public.admin_post(text, uuid, text, bigint);
create or replace function public.admin_post(p_room text, p_id uuid, p_body text, p_reply bigint, p_color text default null, p_sticker text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  perform private.add_message(p_room, 'xmww', p_id, p_body, p_reply, p_color, p_sticker);
  return private.board_page(p_room, null);
end $$;

revoke execute on function public.qq_post(text, text, uuid, text, bigint, text, text), public.admin_post(text, uuid, text, bigint, text, text) from public, anon, authenticated;
grant execute on function public.qq_post(text, text, uuid, text, bigint, text, text) to anon;
grant execute on function public.admin_post(text, uuid, text, bigint, text, text) to authenticated;
commit;
notify pgrst, 'reload schema';
