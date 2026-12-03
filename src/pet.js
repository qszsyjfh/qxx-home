// 小柴的状态：饱食度、心情、清洁度、精力（0–100）和好感度（点数 + 等级）
// 先存在她手机里（localStorage）；阶段 3 会改成存数据库
import { DECAY_PER_DAY, AFFECTION_LEVELS, STARS_PER_LEVEL, LEVEL_STARS_DAILY_CAP, AFFECTION_DAILY_CAP, STARS_ENABLED, START_INVENTORY, CLEAN } from './config.js';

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
    collection: [], diary: [],
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const st = { ...fresh(), ...JSON.parse(raw) };
      st.inventory = { ...START_INVENTORY, ...st.inventory };
      return st;
    }
  } catch {}
  return fresh();
}

const clamp = (v) => Math.max(0, Math.min(100, v));
const listeners = new Set();
let s = load();

function save() {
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
  for (const k of ['fullness', 'mood', 'clean', 'energy']) if (delta[k]) s[k] = clamp(s[k] + delta[k]);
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
    s.affection = Math.max(0, s.affection + gained);
  }
  const after = levelOf().level;
  let levelUp = null;
  if (after > before) {
    const stars = STARS_ENABLED ? Math.max(0, Math.min(STARS_PER_LEVEL * (after - before), LEVEL_STARS_DAILY_CAP - s.levelStarsToday)) : 0;
    s.levelStarsToday += stars;
    s.stars += stars;
    levelUp = { ...levelOf(), stars };
  }
  save();
  return levelUp;
}

export function setSleeping(v) {
  tick();
  s.sleeping = v;
  save();
}

export function get() { tick(); return s; }
export function set(patch) { tick(); Object.assign(s, patch); save(); }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function persist() { tick(); save(); }
