// 和数据库同步星星：把这台手机上的流水交上去，把 xmww 加减的拿回来
// 没输入口令、断网、数据库停了，都照常玩，星星先存在手机里，连上后再补交
import { SYNC } from './config.js';
import * as pet from './pet.js';

const PASS_KEY = 'qxx-pass';
export const ROOM = import.meta.env.MODE === 'production' ? 'live' : 'preview';
let pass = '';
try { pass = localStorage.getItem(PASS_KEY) || ''; } catch {}
let state = pass ? 'waiting' : 'off'; // off 没连 / waiting 还没连上 / ok 连上了 / wrong 口令不对
let running = null;
let onAdmin = () => {};
let onBoard = () => {};
const listeners = new Set();
const setState = (v) => { if (v !== state) { state = v; listeners.forEach((fn) => fn(v)); } };

async function call(fn, args, p) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(`${SYNC.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: SYNC.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_room: ROOM, p_pass: p, ...args }),
      signal: ctl.signal,
    });
    if (!res.ok) throw new Error('http ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function run(p) {
  const batch = pet.unsynced().slice(0, 100);
  try {
    const r = await call('qq_sync', { p_entries: batch.map((e) => ({ id: e.id, at: new Date(e.t).toISOString(), n: e.n, why: (e.why || '').slice(0, 60) })) }, p);
    if (r.error) return r.error; // 'pass' 口令不对 / 'locked' 试太多次 / 'unset' 还没设口令
    pass = p;
    try { localStorage.setItem(PASS_KEY, p); } catch {}
    const gifts = pet.applySync({ sent: batch.map((e) => e.id), remote: r.entries, balance: r.balance });
    setState('ok');
    if (gifts.length) onAdmin(gifts);
    if (r.board) onBoard(r.board);
    return '';
  } catch {
    return 'offline';
  }
}
// 同一时间只同步一次
async function once(p, job = () => run(p)) {
  while (running) await running;
  running = job();
  try { return await running; } finally { running = null; }
}

// 留言板、奖励用：带上口令去问数据库。失败返回 { error: 原因 }
export async function api(fn, args) {
  if (!pass || state === 'wrong') return { error: 'pass' };
  try {
    const r = await call(fn, args, pass);
    if (r.error === 'pass') setState('wrong');
    return r;
  } catch { return { error: 'offline' }; }
}
// 换奖励：先把手机里的流水交上去，再扣星星；中间不让别的同步插进来
export async function redeem(id, reward, price) {
  if (!pass) return { error: 'pass' };
  return once(pass, async () => {
    while (pet.unsynced().length) { const err = await run(pass); if (err) return { error: err }; }
    const r = await api('qq_redeem', { p_id: id, p_reward: reward, p_price: price });
    if (!r.error) pet.applySync({ sent: [], remote: r.entries, balance: r.balance });
    return r;
  });
}

export async function sync() {
  if (!pass || running || state === 'wrong') return; // 口令不对就停下，免得一直重试把自己锁住
  const err = await once(pass);
  if (err === 'pass') setState('wrong');
  else if (err) setState('waiting');
}
// 输入口令；成功返回 ''，失败返回原因
export const connect = (p) => once(p.trim());
export const status = () => state;
export const onStatus = (fn) => listeners.add(fn);

export function startSync(handler, boardHandler) {
  onAdmin = handler;
  onBoard = boardHandler;
  let soon = 0;
  pet.onChange(() => { if (pass && pet.unsynced().length) { clearTimeout(soon); soon = setTimeout(sync, 400); } });
  setInterval(() => { if (!document.hidden) sync(); }, SYNC.seconds * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  sync();
}
