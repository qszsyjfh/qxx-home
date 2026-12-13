// 小柴的状态：饱食度、心情、清洁度、精力（0–100）和好感度（点数 + 等级）
// 先存在她手机里（localStorage）；阶段 3 会改成存数据库
import { DECAY_PER_DAY, AFFECTION_LEVELS, STARS_PER_LEVEL, LEVEL_STARS_DAILY_CAP, AFFECTION_DAILY_CAP, STARS_ENABLED, START_INVENTORY, CLEAN, STARS } from './config.js';

const KEY = 'qxx-pet-v1';
const HOUR = 3600 * 1000;

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function fresh() {
  return {
    fullness: 80, mood: 75, clean: 85, energy: 80,
    affection: 0, stars: 0,
    day: today(), daily: {}, levelStarsToday: 0,
    sleeping: false, updatedAt: Date.now(),
    inventory: { ...START_INVENTORY }, charmedUntil: 0, pawMud: false, bathUntil: 0,
    collection: [], diary: [], owned: {}, visitDay: '',
    // starLog 星星流水；bowl 碗里剩的（小柴不吃的）；trash 扔掉的零食；carried 它身上还没摘下来的东西；wins 小游戏通关次数
    starLog: [], bowl: null, trash: [], carried: [], wins: 0, kibbleBag: true,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const old = JSON.parse(raw);
      const st = { ...fresh(), ...old };
      st.inventory = { ...START_INVENTORY, ...st.inventory };
      // 狗粮以前吃不完，现在要买：以前就在玩的，先送一袋
      if (!old.kibbleBag) { st.inventory.kibble = START_INVENTORY.kibble; st.kibbleBag = true; }
      // 有流水之前攒的星星，补成一条
      if (!st.starLog.length && st.stars) st.starLog.push({ id: newId(), t: Date.now(), n: st.stars, why: '之前攒的' });
      return st;
    }
  } catch {}
  return fresh();
}

function newId() { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; }

const clamp = (v) => Math.max(0, Math.min(100, v));
const listeners = new Set();
const starListeners = new Set();
const deltaListeners = new Set();
let saveBlocked = false;

// 每一笔星星都记流水：id 固定的（比如每天第一次来）重复了也只算一次
function logStars(n, why, id = newId()) {
  if (s.starLog.some((e) => e.id === id)) return 0;
  s.stars += n;
  s.starLog.push({ id, t: Date.now(), n, why });
  // 一直没连口令的话，把最早的合并成一条，免得越存越多
  if (s.starLog.length > 400) {
    const old = s.starLog.splice(0, 300);
    s.starLog.unshift({ id: newId(), t: old[old.length - 1].t, n: old.reduce((a, e) => a + (e.ok ? 0 : e.n), 0), why: '更早的记录' });
    if (!s.starLog[0].n) s.starLog.shift();
  }
  return n;
}
let s = load();

function save() {
  if (saveBlocked) return;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  listeners.forEach((fn) => fn(s));
}

// 按真实经过的时间结算下降 / 睡觉恢复精力
export function tick(now = Date.now(), { night = false } = {}) {
  const hours = Math.max(0, (now - s.updatedAt) / HOUR);
  if (hours <= 0) return;
  s.fullness = clamp(s.fullness - (DECAY_PER_DAY.fullness / 24) * hours);
  s.mood = clamp(s.mood - (DECAY_PER_DAY.mood / 24) * hours);
  s.clean = clamp(s.clean - (DECAY_PER_DAY.clean / 24) * hours);
  if (s.sleeping) s.energy = clamp(s.energy + (night ? 40 : 25) * hours);
  else s.energy = clamp(s.energy - (DECAY_PER_DAY.energy / 24) * hours);
  s.updatedAt = now;
  if (s.day !== today()) { s.day = today(); s.daily = {}; s.levelStarsToday = 0; }
}

export function levelOf(points = s.affection) {
  let i = 0;
  AFFECTION_LEVELS.forEach((l, k) => { if (points >= l.at) i = k; });
  return { level: i + 1, name: AFFECTION_LEVELS[i].name, next: AFFECTION_LEVELS[i + 1]?.at ?? null, base: AFFECTION_LEVELS[i].at };
}

// 改变状态；返回是否升级
export function change(delta, source) {
  tick();
  const before = levelOf().level;
  const real = {}; // 真正加上 / 扣掉的
  for (const k of ['fullness', 'mood', 'clean', 'energy']) {
    if (!delta[k]) continue;
    const was = s[k];
    s[k] = clamp(was + delta[k]);
    const d = Math.round(s[k]) - Math.round(was);
    if (d) real[k] = d;
  }
  if (s.clean >= CLEAN.muddy) s.pawMud = false; // 洗干净了，脚上的泥也没了
  let gained = 0;
  if (delta.affection) {
    if (delta.affection > 0 && source) {
      const used = s.daily[source] ?? 0;
      const cap = AFFECTION_DAILY_CAP[source] ?? Infinity;
      gained = Math.max(0, Math.min(delta.affection, cap - used));
      s.daily[source] = used + gained;
    } else {
      gained = delta.affection;
    }
    const was = s.affection;
    s.affection = Math.max(0, s.affection + gained);
    if (s.affection !== was) real.affection = s.affection - was;
  }
  const capped = !!source && delta.affection > 0 && gained === 0;
  // 当天喂过、梳过毛、陪玩过三样都做了：给星星（一天一次）
  let careStars = 0;
  if (['feed', 'groom', 'play'].includes(source)) {
    s.daily['did_' + source] = true;
    if (STARS_ENABLED && s.daily.did_feed && s.daily.did_groom && s.daily.did_play && !s.daily.careStars) {
      s.daily.careStars = true;
      careStars = logStars(STARS.careAll, '喂过、梳过毛、陪玩过', 'care-' + s.day);
    }
  }
  const after = levelOf().level;
  let levelUp = null;
  if (after > before) {
    const stars = STARS_ENABLED ? Math.max(0, Math.min(STARS_PER_LEVEL * (after - before), LEVEL_STARS_DAILY_CAP - s.levelStarsToday)) : 0;
    s.levelStarsToday += stars;
    if (stars) logStars(stars, `好感升到「${levelOf().name}」`);
    levelUp = { ...levelOf(), stars };
  }
  save();
  if (Object.keys(real).length || capped) deltaListeners.forEach((fn) => fn(real, { capped, source }));
  if (careStars) starListeners.forEach((fn) => fn(careStars, 'care'));
  return levelUp;
}

// 加 / 扣星星（买东西传负数）；why 决定弹什么提示，text 是写进流水的原因
export function addStars(n, why, text = '', id) {
  if (!STARS_ENABLED || !n) return 0;
  if (s.stars + n < 0) return 0; // 星星不会变成负数
  tick();
  const got = logStars(n, text, id);
  save();
  if (got) starListeners.forEach((fn) => fn(got, why));
  return got;
}
// 小游戏通关一次；每满 STARS.winsPerStar 次得 1 颗。返回 { wins, star }
export function addWin() {
  tick();
  s.wins += 1;
  const star = s.wins % STARS.winsPerStar === 0;
  save();
  if (star) addStars(1, 'game', `小游戏通关 ${STARS.winsPerStar} 次`);
  return { wins: s.wins, star };
}

// —— 和数据库同步（sync.js 用）——
export const unsynced = () => s.starLog.filter((e) => !e.ok);
// sent：刚才交上去的编号；remote：数据库里最近的流水；balance：数据库里的总数
// 返回这台手机以前没见过的、xmww 加减的那几笔
export function applySync({ sent, remote, balance }) {
  const done = new Set(sent);
  s.starLog.forEach((e) => { if (done.has(e.id)) e.ok = true; });
  const known = new Set(s.starLog.map((e) => e.id));
  const fresh_ = remote.filter((e) => !known.has(e.id));
  for (const e of fresh_) s.starLog.push({ id: e.id, t: Date.parse(e.at), n: e.n, why: e.why, ok: true, admin: e.src === 'admin' });
  s.starLog.sort((a, b) => a.t - b.t);
  // 已经交上去的只留最近 60 条
  const okCount = s.starLog.filter((e) => e.ok).length;
  let drop = Math.max(0, okCount - 60);
  s.starLog = s.starLog.filter((e) => !(e.ok && drop > 0 && drop--));
  const stars = Math.max(0, balance + unsynced().reduce((n, e) => n + e.n, 0));
  if (stars !== s.stars || fresh_.length || sent.length) { s.stars = stars; save(); }
  return fresh_.filter((e) => e.src === 'admin');
}
// 测试面板清空记录时用：之后不再往手机里存
export function stopSaving() { saveBlocked = true; }
// 每天第一次来：给星星（返回给了几颗）
export function dailyVisit() {
  tick();
  if (s.visitDay === today()) return 0;
  s.visitDay = today();
  save();
  return addStars(STARS.dailyVisit, 'visit', '今天第一次来', 'visit-' + today());
}
export function onStars(fn) { starListeners.add(fn); return () => starListeners.delete(fn); }

export function onDelta(fn) { deltaListeners.add(fn); return () => deltaListeners.delete(fn); }

export function setSleeping(v) {
  tick();
  s.sleeping = v;
  save();
}

export function get() { tick(); return s; }
export function set(patch) { tick(); Object.assign(s, patch); save(); }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function persist() { tick(); save(); }
