// 出门溜达：每 2 天按日期固定生成 3 段出门时间（刷新也不会变）
// 她不在的时候照常出门；她打开网站时，只结算 1 次彩蛋
import { OUTINGS } from './config.js';
import { EVENTS } from './walks.js';

const KEY = 'qxx-outings-v1';
const DAY = 24 * 3600 * 1000;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// 按“几天一组”固定生成出门时间（同一组里刷新也不会变）
// 例如 2 天 3 次：把这两天 8–22 点的时间连起来平均分 3 段，每段里随机挑一个时间出门
const dayNum = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
const blockOf = (d) => Math.floor(dayNum(d) / OUTINGS.perDays);
function scheduleForBlock(block) {
  const firstDay = block * OUTINGS.perDays;
  const r = rng(hash('walk2-' + block));
  const [h0, h1] = OUTINGS.between;
  const [m0, m1] = OUTINGS.minutes;
  const perDayMin = (h1 - h0) * 60;
  const total = perDayMin * OUTINGS.perDays;
  const seg = total / OUTINGS.times;
  const windows = [];
  for (let i = 0; i < OUTINGS.times; i++) {
    const durMin = m0 + r() * (m1 - m0);
    let off = i * seg + r() * Math.max(0, seg - durMin);
    const day = Math.min(OUTINGS.perDays - 1, Math.floor(off / perDayMin));
    let minute = off - day * perDayMin;
    minute = Math.min(minute, perDayMin - durMin); // 不跨过晚上的截止时间
    const utc = new Date((firstDay + day) * DAY);
    const base = new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate()).getTime();
    const startT = base + (h0 * 60 + minute) * 60000;
    windows.push({ start: startT, end: startT + durMin * 60000 });
  }
  return windows;
}
// 包含这一天的那一组（以及前一组），用于判断
export function scheduleFor(date) {
  const b = blockOf(date);
  return [...scheduleForBlock(b - 1), ...scheduleForBlock(b)];
}

function load() {
  try { return { settledUntil: Date.now(), lastVisit: Date.now(), history: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  return { settledUntil: Date.now(), lastVisit: Date.now(), history: [] };
}
let st = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }

// 现在是不是在外面溜达
export function currentWindow(now = Date.now()) {
  return scheduleFor(new Date(now)).find((w) => now >= w.start && now < w.end) || null;
}

// 上次结算之后，有没有已经结束的出门（不管几次，只算一次）
export function hasUnsettledWalk(now = Date.now()) {
  if (now - st.settledUntil > 7 * DAY) return true;
  for (let t = st.settledUntil - DAY; t <= now + DAY; t += DAY) {
    for (const w of scheduleFor(new Date(t))) if (w.end > st.settledUntil && w.end <= now) return true;
  }
  return false;
}

// 她开着网站、小柴在家的时候：这段时间不算出门（不会当面出门，也不会事后补算）
export function present(now = Date.now()) {
  if (now - st.settledUntil < 30000) return;
  st.settledUntil = now;
  save();
}

// 记录这次来访；返回距离上次来过去了几天
export function visit(now = Date.now()) {
  const days = (now - (st.lastVisit || now)) / DAY;
  st.lastVisit = now;
  save();
  return days;
}

// 挑一个彩蛋：约 50% 普通溜达、40% 普通彩蛋、10% 稀有彩蛋（每周最多 2 次）；30 天内不重复；按季节
export function pickEvent(now = Date.now()) {
  const month = new Date(now).getMonth() + 1;
  const recent = new Set(st.history.filter((h) => now - h.t < 30 * DAY).map((h) => h.id));
  const rareThisWeek = st.history.filter((h) => h.rare && now - h.t < 7 * DAY).length;
  const ok = (e) => !recent.has(e.id) && (!e.months || e.months.includes(month));
  const roll = Math.random();
  let pool;
  if (roll < 0.5) return null;
  if (roll > 0.9 && rareThisWeek < 2) pool = EVENTS.filter((e) => e.rare && ok(e));
  if (!pool?.length) pool = EVENTS.filter((e) => !e.rare && ok(e));
  if (!pool.length) pool = EVENTS.filter((e) => !e.rare && (!e.months || e.months.includes(month)));
  return pool[Math.floor(Math.random() * pool.length)] || null;
}

export function settle(event, now = Date.now()) {
  st.settledUntil = now;
  if (event) st.history.push({ id: event.id, t: now, rare: !!event.rare });
  st.history = st.history.filter((h) => now - h.t < 60 * DAY);
  save();
}
