import * as THREE from 'three';
import { buildRoom } from './room.js';
import { loadDog } from './dog.js';
import { SHIBA_LINES, DUCK_LINES, RELEASE, DOG_NAME, STARS_ENABLED, NIGHT, ZOOMIES, OUTINGS, CLEAN } from './config.js';
import * as pet from './pet.js';
import * as outings from './outings.js';
import { PLAIN_WALK, WALK_BASE, EVENTS } from './walks.js';
import { createHome } from './home-ui.js';

// 每个物件点开后的说明（功能做好前先用占位）
const FEATURES = {
  computer: ['电脑', '扫雷和数独会放在这里，很快开放。'],
  pillow: ['枕头', '睡不着的时候可以在这里聊聊天，很快开放。'],
  board: ['留言板', '你们俩的留言会贴在这面墙上，很快开放。'],
  radio: ['收音机', 'xmww 录给你的声音会在这里播放，很快开放。'],
  shop: ['小柜子', '用星星换狗罐头和小惊喜，很快开张。'],
  jar: ['星星罐', '你攒的星星都会装进这个罐子里。'],
};

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();

// —— 等距视角的正交相机，可拖动、捏合缩放、双击切换 ——
const camera = new THREE.OrthographicCamera();
const CENTER = new THREE.Vector3(0, 0.8, 0.1);
const DIR = new THREE.Vector3(1, 1.45, 1).normalize();
const ZOOM_FULL = 1;
const ZOOM_CLOSE = 1.38;
const ZOOM_MAX = 12;
const START_PAN = new THREE.Vector2(0.35, 0);
const view = { zoom: ZOOM_CLOSE, targetZoom: ZOOM_CLOSE, pan: START_PAN.clone(), targetPan: START_PAN.clone() };
let baseW = 4.6;
let baseH = 10;
const right = new THREE.Vector3();
const up = new THREE.Vector3();
camera.position.copy(CENTER).addScaledVector(DIR, 20);
camera.lookAt(CENTER);
camera.updateMatrixWorld();
right.setFromMatrixColumn(camera.matrixWorld, 0);
up.setFromMatrixColumn(camera.matrixWorld, 1);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  baseW = Math.max(6.8, 5.2 * aspect);
  baseH = baseW / aspect;
  camera.left = -baseW / 2;
  camera.right = baseW / 2;
  camera.top = baseH / 2;
  camera.bottom = -baseH / 2;
  camera.near = 0.1;
  camera.far = 100;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// 限制拖动范围：放大越多，能拖得越远，但不会拖出房间
function clampPan(p, zoom) {
  const maxX = Math.max(0, (4.0 - baseW / zoom / 2));
  const maxY = Math.max(0, (4.4 - baseH / zoom / 2));
  p.x = THREE.MathUtils.clamp(p.x, -maxX, maxX);
  p.y = THREE.MathUtils.clamp(p.y, -maxY, maxY);
}

function applyView(dt) {
  const k = Math.min(1, dt * 10);
  view.zoom += (view.targetZoom - view.zoom) * k;
  clampPan(view.targetPan, view.targetZoom);
  view.pan.lerp(view.targetPan, k);
  camera.zoom = view.zoom;
  camera.position.copy(CENTER).addScaledVector(DIR, 20).addScaledVector(right, view.pan.x).addScaledVector(up, view.pan.y);
  camera.updateProjectionMatrix();
}

const room = buildRoom(scene);

// —— 白天 / 晚上 ——
const themeBtn = document.getElementById('themeBtn');
let theme;
try { theme = localStorage.getItem('qxx-theme'); } catch {}
if (theme !== 'day' && theme !== 'night') {
  const hour = new Date().getHours();
  theme = hour >= 7 && hour < 19 ? 'day' : 'night';
}
function setTheme(mode) {
  theme = mode;
  document.documentElement.dataset.theme = mode;
  room.setTheme(mode);
  themeBtn.textContent = mode === 'day' ? '☀️ 白天' : '🌙 晚上';
  document.querySelector('meta[name=theme-color]').content = mode === 'day' ? '#ffffff' : '#16110f';
}
setTheme(theme);
themeBtn.addEventListener('click', () => {
  setTheme(theme === 'day' ? 'night' : 'day');
  try { localStorage.setItem('qxx-theme', theme); } catch {}
});

const clickables = [...room.interactives];
let dog = null;
const tmp = new THREE.Vector3();

// —— 信封：新版本的内容在她打开信封之前都锁着 ——
const SEEN_KEY = 'qxx-seen-release';
let unlocked = false;
try { unlocked = localStorage.getItem(SEEN_KEY) === RELEASE.id; } catch {}
if (new URLSearchParams(location.search).has('letter')) unlocked = false;
room.envelope.visible = !unlocked;

// —— 弹出说明 / 选择 ——
const sheet = document.getElementById('sheet');
const sheetCard = sheet.querySelector('.sheet-card');
function openSheet(title, text, buttons = [{ label: '好的' }]) {
  document.getElementById('sheetTitle').textContent = title;
  document.getElementById('sheetText').textContent = text;
  sheetCard.querySelectorAll('button').forEach((b) => b.remove());
  for (const { label, onClick, ghost } of buttons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (ghost) b.className = 'ghost-btn';
    b.onclick = () => { sheet.hidden = true; onClick?.(); };
    sheetCard.appendChild(b);
  }
  sheet.hidden = false;
}
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });

// —— 小提示（屏幕上方飘一下）——
const toastEl = document.getElementById('toast');
let toastTimer = 0;
function toast(text, ms = 2600) {
  toastEl.textContent = text;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}

// —— 头顶冒气泡（小黄鸭、小柴）——
function makeBubble(getAnchor, className = 'bubble') {
  const el = document.createElement('div');
  el.className = className;
  el.hidden = true;
  document.body.appendChild(el);
  let timer = 0;
  return {
    show(text, { big = false, ms = 3200 } = {}) {
      el.textContent = text;
      el.classList.toggle('big', big);
      el.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { el.hidden = true; }, ms);
    },
    update() {
      if (el.hidden) return;
      tmp.copy(getAnchor()).project(camera);
      const half = Math.min(el.offsetWidth / 2 + 8, window.innerWidth / 2);
      el.style.left = THREE.MathUtils.clamp(((tmp.x + 1) / 2) * window.innerWidth, half, window.innerWidth - half) + 'px';
      el.style.top = ((1 - tmp.y) / 2) * window.innerHeight - 8 + 'px';
    },
  };
}
const duckObj = room.interactives.find((g) => g.userData.id === 'duck');
const duckBubble = makeBubble(() => duckObj.userData.anchor);
let lastLine = -1;
function duckSay() {
  let i = Math.floor(Math.random() * DUCK_LINES.length);
  if (i === lastLine) i = (i + 1) % DUCK_LINES.length;
  lastLine = i;
  duckBubble.show(DUCK_LINES[i], { ms: 3800 });
}
const dogAnchor = new THREE.Vector3();
const dogBubble = makeBubble(() => (dog ? dog.object.userData.anchor : dogAnchor), 'bubble dog');

// —— 星星（规则还没定，先不显示）——
const starCount = document.getElementById('starCount');
function refreshStars() {
  const n = STARS_ENABLED ? pet.get().stars : 0;
  starCount.textContent = n;
  room.setJarStars(n);
}
refreshStars();

// 梳毛时飘出的小爱心
function heartAt(x, y) {
  const h = document.createElement('div');
  h.className = 'heart';
  h.textContent = '♥';
  h.style.left = x + 'px';
  h.style.top = y + 'px';
  document.body.appendChild(h);
  setTimeout(() => h.remove(), 1200);
}

function levelUp(up) {
  toast(`${DOG_NAME}的好感度升级啦：${up.name} Lv.${up.level}`, 3600);
}

// —— 拉近镜头看某个地方；双击恢复 ——
// screenUp：让这个点停在画面中心偏上多少（0.2 = 往上挪 20% 屏幕高）
function focusOn(point, zoom, screenUp = 0) {
  const offset = point.clone().sub(CENTER);
  view.targetPan.set(offset.dot(right), offset.dot(up) - screenUp * (baseH / zoom));
  view.targetZoom = zoom;
}
function resetView() {
  view.targetZoom = ZOOM_CLOSE;
  view.targetPan.copy(START_PAN);
}
function screenOffset(px, py, zoom) {
  const k = baseW / (zoom * window.innerWidth);
  return new THREE.Vector2((px - window.innerWidth / 2) * k, -(py - window.innerHeight / 2) * k);
}
function zoomAround(px, py, fromZoom, fromPan, toZoom, toPx = px, toPy = py) {
  const before = screenOffset(px, py, fromZoom);
  const after = screenOffset(toPx, toPy, toZoom);
  view.targetZoom = toZoom;
  view.targetPan.set(fromPan.x + before.x - after.x, fromPan.y + before.y - after.y);
}

// —— 射线：屏幕上的点 → 场景 ——
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function setRay(x, y) {
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function screenToFloor(x, y) {
  setRay(x, y);
  return ray.ray.intersectPlane(floorPlane, new THREE.Vector3());
}
function hitDog(x, y) {
  if (!dog || dog.away) return null;
  setRay(x, y);
  return ray.intersectObject(dog.hitbox, false)[0] || null;
}
function pick(x, y) {
  setRay(x, y);
  if (dog) {
    const items = ray.intersectObjects(dog.itemSprites, false)[0];
    if (items) return { id: 'item', point: items.point, sprite: items.object };
    if (!dog.away) {
      const h = ray.intersectObject(dog.hitbox, false)[0];
      if (h) return { id: 'dog', point: h.point }; // 小狗优先
    }
  }
  const hit = ray.intersectObjects(clickables.filter((o) => o.visible), true)[0];
  let o = hit?.object;
  while (o && !o.userData.id) o = o.parent;
  return { id: o?.userData.id, point: hit?.point };
}

// —— 小柴的家 ——
const home = createHome({
  camera, scene, room, toast, focusOn, resetView, screenToFloor, hitDog, heartAt,
  getDog: () => dog,
  isUnlocked: () => unlocked,
  sendBath: () => sendBath(),
});

// —— 深夜：0 点到 7 点陪玩够 10 分钟，小柴自己去睡 ——
const NIGHT_KEY = 'qxx-night-v1';
let night = {};
try { night = JSON.parse(localStorage.getItem(NIGHT_KEY) || '{}'); } catch {}
const saveNight = () => { try { localStorage.setItem(NIGHT_KEY, JSON.stringify(night)); } catch {} };
function nightNow(now = new Date()) {
  const h = now.getHours();
  return h >= NIGHT.start && h < NIGHT.end;
}
function morningAt(now = new Date()) {
  const m = new Date(now);
  m.setHours(NIGHT.end, 0, 0, 0);
  if (m.getTime() <= now.getTime()) m.setDate(m.getDate() + 1);
  return m.getTime();
}
function nightKey(now = new Date()) { return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`; }
function markInteract() {
  if (!unlocked || !nightNow()) return;
  if (night.key !== nightKey()) night = { key: nightKey(), playedMs: 0 };
  night.active = true;
}
function nightTick(dt) {
  if (!unlocked || !dog || document.hidden) return;
  const now = Date.now();
  if (dog.nightLocked) {
    if (now >= (night.sleptUntil || 0)) { dog.wakeUp(); night.sleptUntil = 0; saveNight(); }
    return;
  }
  if (!nightNow()) return;
  if (night.key !== nightKey()) night = { key: nightKey(), playedMs: 0 };
  if (night.extraUntil) {
    if (now >= night.extraUntil) { night.extraUntil = 0; goBed(); }
    return;
  }
  if (!night.active) return;
  night.playedMs = (night.playedMs || 0) + dt * 1000;
  if (night.playedMs >= NIGHT.playMinutes * 60000) goBed();
}
function goBed() {
  if (dog.away || dog.dragging) return;
  night.sleptUntil = morningAt();
  saveNight();
  if (home.isOpen) home.refresh();
  dog.goNightSleep();
}
setInterval(saveNight, 15000);

// 长按睡着的小柴 10 秒：强制叫醒，再陪 5 分钟
const wakeRing = document.getElementById('wakeRing');
let wakeHold = null;
function startWakeHold(x, y) {
  wakeRing.style.left = x + 'px';
  wakeRing.style.top = y + 'px';
  wakeRing.style.setProperty('--p', 0);
  wakeRing.hidden = false;
  wakeHold = { t0: performance.now() };
}
function stopWakeHold() { wakeHold = null; wakeRing.hidden = true; }
function forceWake() {
  night.sleptUntil = 0;
  night.extraUntil = Date.now() + NIGHT.extraMinutes * 60000;
  saveNight();
  dog.wakeUp();
  if (home.isOpen) home.refresh();
}
function wakeTick() {
  if (!wakeHold) return;
  const p = (performance.now() - wakeHold.t0) / (NIGHT.wakeHoldSeconds * 1000);
  wakeRing.style.setProperty('--p', Math.min(100, p * 100));
  if (p >= 1) {
    stopWakeHold();
    forceWake();
  }
}

// —— 疯跑 ——
const rand = (a, b) => a + Math.random() * (b - a);
let nextZoom = Date.now() + rand(...ZOOMIES.everyMinutes) * 60000;
function zoomTick() {
  if (!unlocked || !dog || document.hidden || Date.now() < nextZoom) return;
  const s = pet.get();
  if (dog.busy || dog.away || dog.nightLocked || dog.dragging || home.isOpen || s.mood < 50 || s.energy < 50 || !sheet.hidden) {
    nextZoom = Date.now() + 2 * 60000;
    return;
  }
  nextZoom = Date.now() + rand(...ZOOMIES.everyMinutes) * 60000;
  dog.zoomies(rand(...ZOOMIES.seconds));
}

// —— 出门溜达 ——
let awayUntil = 0;
function applyWalk(ev) {
  const eff = ev ? { ...ev.effect } : { ...PLAIN_WALK };
  if (ev) for (const [k, v] of Object.entries(WALK_BASE)) eff[k] = (eff[k] || 0) + v;
  const up = pet.change(eff);
  if (up) levelUp(up);
  const patch = {};
  // 踩泥彩蛋：清洁度直接掉到很低（必须洗澡）；清洁度低于 50 回来，脚上就带泥
  if (ev?.mud) patch.clean = Math.min(pet.get().clean, CLEAN.mudWalk);
  if ((patch.clean ?? pet.get().clean) < CLEAN.muddy) patch.pawMud = true;
  if (ev?.diary) patch.diary = [...(pet.get().diary || []), { date: Date.now(), text: ev.diary, event: ev.id }];
  if (Object.keys(patch).length) pet.set(patch);
}
async function returnFromWalk(forced) {
  awayUntil = 0;
  awayKind = null;
  const ev = forced === undefined ? outings.pickEvent() : forced;
  outings.settle(ev);
  applyWalk(ev);
  await dog.comeBack({ sad: !!ev?.sad, item: ev?.item ? { ...ev.item, event: ev.id } : null, onEnter: () => showWalkCard(ev) });
}
// 回来后的小卡片：今天出门遇到了什么 + 今天的日记；带了东西就接着问收不收
function showWalkCard(ev) {
  const lines = [];
  if (ev) {
    lines.push(ev.what);
    if (ev.diary) lines.push(`\n📖 ${DOG_NAME}的日记\n${ev.diary}`);
    if (ev.item) lines.push(`\n还带回来一个：${ev.item.emoji} ${ev.item.name}`);
  } else {
    lines.push('就在外面随便逛了逛，闻了闻路边的小草');
  }
  const s = pet.get();
  if (s.clean < CLEAN.needBath) lines.push('\n（身上脏兮兮的，梳子和湿巾都不管用了，要送去洗澡）');
  else if (s.pawMud) lines.push('\n（脚上带泥回来了，用湿巾擦擦吧）');
  if (ev?.item) lines.push('\n可以把它身上的东西摘下来哦');
  openSheet(`${DOG_NAME}溜达回来啦`, lines.join('\n'), [{ label: '知道啦' }]);
}
// 她开着网站的时候小柴不会当面出门：这段时间直接记作“在家”
let awayKind = null; // 'walk' | 'bath'
function outingTick() {
  if (!unlocked || !dog || document.hidden) return;
  const now = Date.now();
  if (dog.away) {
    if (awayKind === 'bath') { if (now >= (pet.get().bathUntil || 0)) returnFromBath(); return; }
    if (awayKind === 'walk' && now >= awayUntil) returnFromWalk();
    return;
  }
  if (!pet.get().bathUntil) outings.present(now);
}
// 她离开一会儿（切走 / 锁屏）再回来：按“她不在”的规则补算
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!unlocked || !dog || !hiddenAt || Date.now() - hiddenAt < 60000) return;
  hiddenAt = 0;
  if (dog.away || dog.busy || dog.dragging || dog.nightLocked) return;
  startOutings();
});

// —— 洗澡：她自己送去宠物店，去 2 分钟，回来香香的（但是不开心）——
async function sendBath() {
  const s = pet.get();
  const go = async () => {
    const inv = { ...pet.get().inventory };
    inv.bath = Math.max(0, (inv.bath ?? 0) - 1);
    pet.set({ inventory: inv, bathUntil: Date.now() + CLEAN.bathMinutes * 60000 });
    awayKind = 'bath';
    toast(`${DOG_NAME}去宠物店洗澡啦，${CLEAN.bathMinutes} 分钟后回来`);
    await dog.leave();
    home.refresh();
  };
  const text = s.clean >= 60 ? `它现在还挺干净的，确定要去吗？
（会用掉 1 张洗澡券）` : '会用掉 1 张洗澡券';
  openSheet(`送${DOG_NAME}去宠物店洗澡吗？`, text, [{ label: '送去洗澡', onClick: go }, { label: '再等等', ghost: true }]);
}
async function returnFromBath() {
  awayKind = null;
  pet.set({ bathUntil: 0, pawMud: false });
  const up = pet.change({ clean: 100, mood: -10, affection: 3 }, 'bath');
  if (up) levelUp(up);
  dog.clearPrints();
  outings.settle(null);
  await dog.comeBack({ bath: true });
  sparkleOnDog();
  if (home.isOpen) home.refresh();
}
function sparkleOnDog() {
  let n = 0;
  const iv = setInterval(() => {
    const p = dog.object.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.25 + Math.random() * 0.35, (Math.random() - 0.5) * 0.5)).project(camera);
    const el = document.createElement('div');
    el.className = 'heart';
    el.textContent = '✨';
    el.style.left = ((p.x + 1) / 2) * window.innerWidth + 'px';
    el.style.top = ((1 - p.y) / 2) * window.innerHeight + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
    if (++n > 14) clearInterval(iv);
  }, 160);
}
// 打开信封后：小柴正好第一次出门回来，带着彩蛋和第一篇日记
async function firstReturn() {
  outings.visit();
  const pool = EVENTS.filter((e) => e.diary && !e.rare && !e.sad && (!e.months || e.months.includes(new Date().getMonth() + 1)));
  const ev = EVENTS.find((e) => e.id === RELEASE.firstEvent) || pool[Math.floor(Math.random() * pool.length)] || null;
  awayKind = 'walk';
  dog.startAway();
  await new Promise((r) => setTimeout(r, 900));
  await returnFromWalk(ev);
}
async function startOutings() {
  const days = outings.visit();
  const s = pet.get();
  if (s.bathUntil) {
    awayKind = 'bath';
    dog.startAway();
    if (Date.now() >= s.bathUntil) await returnFromBath();
    return;
  }
  const w = outings.currentWindow();
  if (w) {
    awayKind = 'walk';
    awayUntil = w.end;
    dog.startAway();
    return;
  }
  if (outings.hasUnsettledWalk()) {
    awayKind = 'walk';
    dog.startAway();
    await returnFromWalk();
  }
  if (days >= OUTINGS.longAbsenceDays) {
    pet.set({ diary: [...(pet.get().diary || []), { date: Date.now(), text: `qq 好几天没来了。我每天都在门口看一眼。今天终于来了！`, event: 'long-absence' }] });
    await dog.greet();
  }
}

// —— 带回来的东西：收下 / 扔进垃圾桶（两种都会记进图鉴）——
function recordItem(item, trashed) {
  pet.set({ collection: [...(pet.get().collection || []), { name: item.name, emoji: item.emoji, date: Date.now(), event: item.event, trashed }] });
}
function shrinkAway(sprite) {
  const s0 = sprite.scale.x;
  let t = 0;
  const step = () => {
    t = Math.min(1, t + 0.05);
    sprite.scale.setScalar(s0 * (1 + t * 0.4) * (1 - t));
    sprite.position.y += 0.01;
    if (t < 1) requestAnimationFrame(step); else scene.remove(sprite);
  };
  step();
}
function handleItem(sprite) {
  const item = sprite.userData.item;
  const record = (trashed) => recordItem(item, trashed);
  openSheet(`${DOG_NAME}带回来的：${item.name}`, '要收下吗？', [
    { label: '收下', onClick: () => { record(false); dog.detachItem(sprite); scene.remove(sprite); toast('收好啦'); } },
    { label: '扔进垃圾桶', ghost: true, onClick: () => { record(true); dog.detachItem(sprite); flyToTrash(sprite); } },
  ]);
}
function flyToTrash(sprite) {
  const from = sprite.position.clone();
  const to = room.trashPos.clone().setY(0.35);
  let t = 0;
  const step = () => {
    t = Math.min(1, t + 0.03);
    sprite.position.lerpVectors(from, to, t);
    sprite.position.y += Math.sin(t * Math.PI) * 0.6;
    if (t < 1) requestAnimationFrame(step); else scene.remove(sprite);
  };
  step();
}

// —— 点了什么 ——
let lampOn = true;
async function activate(id, point, extra) {
  document.getElementById('hint').style.opacity = 0;
  markInteract();
  if (id === 'envelope') return openLetter();
  if (id === 'item') return handleItem(extra.sprite);
  if (id === 'dog') {
    if (!dog) return;
    if (!unlocked) return dog.pokeSimple();
    return dog.poke(point);
  }
  if (id === 'lamp') {
    lampOn = !lampOn;
    room.lampLight.intensity = lampOn ? 3.2 : 0.6;
    room.shadeMat.emissiveIntensity = lampOn ? 0.8 : 0.15;
    return;
  }
  if (id === 'moonlamp') return room.toggleMoonLamp();
  if (id === 'desk') return focusOn(clickables.find((g) => g.userData.id === 'desk').userData.anchor, 5);
  if (id === 'duck') return duckSay();
  if (id === 'calendar') return room.flipCalendar();
  if (id === 'house') {
    if (!unlocked) return openSheet('小狗的家', '喂食、玩耍、梳毛都在这里，很快开放。');
    if (home.isOpen) return;
    home.open();
    if (!dog.away && !dog.nightLocked) dog.goHome();
    return;
  }
  const f = FEATURES[id];
  if (f) openSheet(f[0], f[1]);
}

// —— 信封 ——
const letter = document.getElementById('letter');
function openLetter() {
  document.getElementById('letterTitle').textContent = RELEASE.title;
  document.getElementById('letterText').textContent = RELEASE.text + (RELEASE.giftLine ? '\n\n' + RELEASE.giftLine : '');
  document.getElementById('letterGo').textContent = RELEASE.button;
  letter.hidden = false;
}
const houseObj = room.interactives.find((g) => g.userData.id === 'house');
let houseGlow = 0;
const glowRing = new THREE.Mesh(
  new THREE.RingGeometry(0.62, 0.74, 48),
  new THREE.MeshBasicMaterial({ color: '#ffe6a8', transparent: true, opacity: 0, depthWrite: false }),
);
glowRing.rotation.x = -Math.PI / 2;
glowRing.position.set(houseObj.userData.anchor.x, 0.012, houseObj.userData.anchor.z + 0.1);
scene.add(glowRing);
document.getElementById('letterGo').onclick = () => {
  letter.hidden = true;
  let firstOpen = true;
  try { firstOpen = localStorage.getItem(SEEN_KEY) !== RELEASE.id; localStorage.setItem(SEEN_KEY, RELEASE.id); } catch {}
  // 信里送的东西放进物品栏（每封信只送一次）
  if (firstOpen && RELEASE.gifts) {
    const inv = { ...pet.get().inventory };
    for (const [k, n] of Object.entries(RELEASE.gifts)) inv[k] = (inv[k] ?? 0) + n;
    pet.set({ inventory: inv });
  }
  unlocked = true;
  room.envelope.visible = false;
  if (dog) firstReturn();
  if (RELEASE.focus === 'house') {
    focusOn(dog ? dog.houseView() : houseObj.userData.anchor, 2.6, 0.12);
    houseGlow = 4.5;
    const hint = document.getElementById('hint');
    hint.textContent = `点点${DOG_NAME}的家`;
    hint.style.opacity = 1;
  }
};

// —— 手势：单指拖动画面、双指捏合、点一下、双击、长按拎起小柴 / 长按叫醒 ——
const pointers = new Map();
let gesture = null;
let lastTap = { t: 0, x: 0, y: 0 };
const LONG_PRESS = 450;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1 && home.pointerDown(e)) { gesture = { type: 'home' }; return; }
  if (pointers.size === 1) {
    const hit = pick(e.clientX, e.clientY);
    gesture = { type: 'maybeTap', startX: e.clientX, startY: e.clientY, t: performance.now(), pan: view.targetPan.clone(), hit };
    if (hit.id === 'dog' && unlocked && dog.nightLocked) {
      gesture.type = 'wake';
      startWakeHold(e.clientX, e.clientY);
    } else if (hit.id === 'dog' && unlocked && !home.isOpen) {
      const g = gesture;
      g.timer = setTimeout(() => {
        if (gesture === g && g.type === 'maybeTap' && dog.startDrag()) { g.type = 'drag'; markInteract(); }
      }, LONG_PRESS);
    }
  } else if (pointers.size === 2) {
    if (gesture?.type === 'drag') return;
    clearTimeout(gesture?.timer);
    stopWakeHold();
    const [a, b] = [...pointers.values()];
    gesture = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.targetZoom, pan: view.targetPan.clone(), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gesture) return;
  if (gesture.type === 'home') { home.pointerMove(e); return; }
  if (gesture.type === 'drag') {
    const p = screenToFloor(e.clientX, e.clientY);
    if (p) dog.dragTo(p.x, p.z);
    return;
  }
  if (gesture.type === 'wake') {
    if (Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > 30) { stopWakeHold(); gesture.type = 'pan'; }
    return;
  }
  if (gesture.type === 'pinch' && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const z = THREE.MathUtils.clamp(gesture.zoom * d / gesture.dist, ZOOM_FULL, ZOOM_MAX);
    zoomAround(gesture.mx, gesture.my, gesture.zoom, gesture.pan, z, (a.x + b.x) / 2, (a.y + b.y) / 2);
    return;
  }
  const dx = e.clientX - gesture.startX;
  const dy = e.clientY - gesture.startY;
  if (gesture.type === 'maybeTap' && Math.hypot(dx, dy) > 8 && gesture.hit.id === 'item') {
    // 按住它身上的东西往外拖：摘下来
    clearTimeout(gesture.timer);
    gesture.type = 'itemDrag';
    dog.detachItem(gesture.hit.sprite);
    const lines = SHIBA_LINES.itemOff;
    if (!dog.away) dogBubble.show(lines[Math.floor(Math.random() * lines.length)]);
  }
  if (gesture.type === 'itemDrag') {
    const p = screenToFloor(e.clientX, e.clientY);
    if (p) gesture.hit.sprite.position.set(p.x, 0.3, p.z);
    return;
  }
  if (gesture.type === 'maybeTap' && Math.hypot(dx, dy) > 8) { gesture.type = 'pan'; clearTimeout(gesture.timer); }
  if (gesture.type === 'pan') {
    const unitsPerPx = baseW / view.targetZoom / window.innerWidth;
    view.targetPan.set(gesture.pan.x - dx * unitsPerPx, gesture.pan.y + dy * unitsPerPx);
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  clearTimeout(gesture?.timer);
  if (gesture?.type === 'home') {
    home.pointerUp(e);
    if (pointers.size === 0) gesture = null;
    return;
  }
  if (gesture?.type === 'itemDrag') {
    const sprite = gesture.hit.sprite;
    const p = sprite.position;
    const nearTrash = Math.hypot(p.x - room.trashPos.x, p.z - room.trashPos.z) < 0.45;
    recordItem(sprite.userData.item, nearTrash);
    if (nearTrash) { flyToTrash(sprite); toast('扔掉啦'); }
    else { shrinkAway(sprite); toast('收好啦，放进收藏里了'); }
    if (pointers.size === 0) gesture = null;
    return;
  }
  if (gesture?.type === 'drag') {
    if (pointers.size === 0) { dog.drop(); gesture = null; }
    return;
  }
  if (gesture?.type === 'wake') {
    const held = wakeHold ? performance.now() - wakeHold.t0 : 0;
    stopWakeHold();
    if (held < 400) activate('dog', gesture.hit.point);
    else if (held < NIGHT.wakeHoldSeconds * 1000) toast(`${DOG_NAME}睡得正香，再按久一点才叫得醒`);
    gesture = null;
    return;
  }
  if (gesture?.type === 'maybeTap' && pointers.size === 0) {
    const now = performance.now();
    const isDouble = now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
    if (home.isOpen) {
      // 小窝视角：点小柴 / 带回来的东西 / 狗屋（含毛毡牌）照常；点其他地方回到房间
      const { id, point, sprite } = gesture.hit;
      if (id === 'dog' || id === 'item') activate(id, point, { sprite });
      else if (id !== 'house') home.close();
      lastTap = { t: 0, x: 0, y: 0 };
    } else if (isDouble) {
      clearTimeout(lastTap.timer);
      lastTap = { t: 0, x: 0, y: 0 };
      const closer = view.targetZoom < (ZOOM_FULL + ZOOM_CLOSE) / 2;
      if (closer || view.targetZoom > ZOOM_CLOSE + 0.2) resetView();
      else { view.targetZoom = ZOOM_FULL; view.targetPan.set(0, 0); }
    } else {
      const { id, point, sprite } = gesture.hit;
      // 小狗马上反应；其他东西稍等一下，确认不是双击
      if (id === 'dog') activate(id, point);
      lastTap = { t: now, x: e.clientX, y: e.clientY, timer: id && id !== 'dog' ? setTimeout(() => activate(id, point, { sprite }), 260) : null };
    }
  }
  if (pointers.size === 0) gesture = null;
  else if (pointers.size === 1) {
    const [p] = [...pointers.values()];
    gesture = { type: 'pan', startX: p.x, startY: p.y, pan: view.targetPan.clone() };
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const z = THREE.MathUtils.clamp(view.targetZoom * (e.deltaY < 0 ? 1.1 : 0.9), ZOOM_FULL, ZOOM_MAX);
  zoomAround(e.clientX, e.clientY, view.targetZoom, view.targetPan.clone(), z);
}, { passive: false });

// —— 主循环 ——
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  for (const s of room.stars) s.material.opacity = 0.65 + 0.35 * Math.sin(t * 0.5 + s.userData.phase);
  applyView(dt);
  dog?.update(dt);
  home.update(dt);
  room.update(dt);
  nightTick(dt);
  wakeTick();
  if (houseGlow > 0) {
    houseGlow = Math.max(0, houseGlow - dt);
    glowRing.material.opacity = houseGlow > 0 ? (Math.sin((houseGlow / 4.5) * Math.PI * 2 - Math.PI / 2) * 0.25 + 0.25) : 0;
  }
  duckBubble.update();
  dogBubble.update();
  renderer.render(scene, camera);
});

// 状态按真实时间结算；小柴每 45 秒左右看看要不要自己去做点什么
setInterval(() => { pet.persist(); if (home.isOpen) home.refresh(); }, 30000);
setInterval(() => {
  if (unlocked && dog && !home.isOpen && !dog.dragging && !dog.away && !dog.nightLocked && sheet.hidden) dog.autonomy();
}, 45000);
setInterval(() => { zoomTick(); outingTick(); }, 10000);
window.addEventListener('pagehide', () => { pet.persist(); saveNight(); });

// —— 加载小狗 ——
const loading = document.getElementById('loading');
loadDog(scene, room, {
  say: (text, opts) => dogBubble.show(text, opts),
  levelUp,
})
  .then(async (d) => {
    dog = d;
    if (import.meta.env.DEV) window.__app = { scene, camera, dog: d, view, THREE, pet, outings, home, night, unlock: () => document.getElementById('letterGo').click() };
    loading.classList.add('done');
    // 测试面板：只在预览版和本地开发时存在，正式版打包时这段会被整个删掉
    if (import.meta.env.MODE !== 'production' && new URLSearchParams(location.search).has('test')) {
      import('./testpanel.js').then(({ mountTestPanel }) => mountTestPanel({ dog, pet, events: EVENTS, returnFromWalk, goBed, forceWake }));
    }
    if (!unlocked) return; // 不提示，等她自己发现信封
    if ((night.sleptUntil || 0) > Date.now()) dog.startNightAsleep();
    else startOutings();
  })
  .catch((err) => {
    console.error(err);
    document.getElementById('loadingText').textContent = '小狗没能出来……请把 iPhone 更新到最新系统后再试';
    setTimeout(() => loading.classList.add('done'), 2500);
  });
