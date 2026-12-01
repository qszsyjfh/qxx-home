import * as THREE from 'three';
import { buildRoom } from './room.js';
import { loadDog } from './dog.js';
import { DUCK_LINES } from './config.js';

// 每个物件点开后的说明（功能做好前先用占位）
const FEATURES = {
  computer: ['电脑', '扫雷和数独会放在这里，阶段 3 开放。'],
  pillow: ['枕头', '睡不着的时候可以在这里聊聊天，阶段 4 开放。'],
  board: ['留言板', '你们俩的留言会贴在这面墙上，阶段 5 开放。'],
  radio: ['收音机', '他录给你的声音会在这里播放，阶段 6 开放。'],
  shop: ['小柜子', '用星星换狗罐头和小惊喜，阶段 3 开放。'],
  house: ['小狗的家', '喂食、玩耍、梳毛都在这里，阶段 2 开放。'],
  jar: ['星星罐', '你攒的星星都会装进这个罐子里。星星功能在阶段 3 开放。'],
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
const ZOOM_MAX = 6;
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
  const maxX = Math.max(0, (3.7 - baseW / zoom / 2));
  const maxY = Math.max(0, (3.4 - baseH / zoom / 2));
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

// —— 文字标签 ——
const labelsEl = document.getElementById('labels');
const labels = new Map();
function addLabel(obj) {
  const el = document.createElement('div');
  el.className = 'label';
  el.textContent = obj.userData.label;
  el.addEventListener('click', (e) => { e.stopPropagation(); activate(obj.userData.id); });
  labelsEl.appendChild(el);
  labels.set(obj, el);
}
room.interactives.filter((g) => g.userData.label).forEach(addLabel);

const tmp = new THREE.Vector3();
function updateLabels() {
  for (const [obj, el] of labels) {
    tmp.copy(obj.userData.anchor).project(camera);
    const px = ((tmp.x + 1) / 2) * window.innerWidth;
    // 物件本身在屏幕外就不显示标签，免得标签挡住别的东西
    el.hidden = px < -4 || px > window.innerWidth + 4;
    const half = el.offsetWidth / 2 + 6;
    el.style.left = THREE.MathUtils.clamp(px, half, window.innerWidth - half) + 'px';
    el.style.top = ((1 - tmp.y) / 2) * window.innerHeight - 6 + 'px';
  }
}

// —— 弹出说明 ——
const sheet = document.getElementById('sheet');
function openSheet(title, text) {
  document.getElementById('sheetTitle').textContent = title;
  document.getElementById('sheetText').textContent = text;
  sheet.hidden = false;
}
document.getElementById('sheetClose').onclick = () => { sheet.hidden = true; };
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });

let lampOn = true;
async function activate(id) {
  document.getElementById('hint').style.opacity = 0;
  if (id === 'dog') return dog?.poke();
  if (id === 'lamp') {
    lampOn = !lampOn;
    room.lampLight.intensity = lampOn ? 3.2 : 0.6;
    room.shadeMat.emissiveIntensity = lampOn ? 0.8 : 0.15;
    return;
  }
  if (id === 'desk') return focusOn(clickables.find((g) => g.userData.id === 'desk').userData.anchor, 3.3);
  if (id === 'duck') return duckSay();
  if (id === 'calendar') return room.flipCalendar();
  if (id === 'house' && dog) {
    await dog.goHome();
  }
  const f = FEATURES[id];
  if (f) openSheet(...f);
}

// —— 拉近镜头看某个地方（比如书桌）；双击恢复 ——
function focusOn(point, zoom) {
  const offset = point.clone().sub(CENTER);
  view.targetPan.set(offset.dot(right), offset.dot(up));
  view.targetZoom = zoom;
}
function resetView() {
  view.targetZoom = ZOOM_CLOSE;
  view.targetPan.copy(START_PAN);
}

// 屏幕上某个像素点，相对画面中心是多少“世界单位”（用来以手指为中心缩放）
function screenOffset(px, py, zoom) {
  const k = baseW / (zoom * window.innerWidth);
  return new THREE.Vector2((px - window.innerWidth / 2) * k, -(py - window.innerHeight / 2) * k);
}
// 缩放时保持 (px, py) 这个位置下面的东西不动
function zoomAround(px, py, fromZoom, fromPan, toZoom, toPx = px, toPy = py) {
  const before = screenOffset(px, py, fromZoom);
  const after = screenOffset(toPx, toPy, toZoom);
  view.targetZoom = toZoom;
  view.targetPan.set(fromPan.x + before.x - after.x, fromPan.y + before.y - after.y);
}

// —— 小黄鸭说话：头顶冒一个小气泡 ——
const duckObj = room.interactives.find((g) => g.userData.id === 'duck');
const bubble = document.createElement('div');
bubble.className = 'bubble';
bubble.hidden = true;
document.body.appendChild(bubble);
let bubbleTimer = 0;
let lastLine = -1;
function duckSay() {
  let i = Math.floor(Math.random() * DUCK_LINES.length);
  if (i === lastLine) i = (i + 1) % DUCK_LINES.length;
  lastLine = i;
  bubble.textContent = DUCK_LINES[i];
  bubble.hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 3800);
}
function updateBubble() {
  if (bubble.hidden) return;
  tmp.copy(duckObj.userData.anchor).project(camera);
  const half = Math.min(bubble.offsetWidth / 2 + 8, window.innerWidth / 2);
  bubble.style.left = THREE.MathUtils.clamp(((tmp.x + 1) / 2) * window.innerWidth, half, window.innerWidth - half) + 'px';
  bubble.style.top = ((1 - tmp.y) / 2) * window.innerHeight - 8 + 'px';
}

// —— 手势：单指拖动、双指捏合、点一下、双击 ——
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(x, y) {
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (dog && ray.intersectObject(dog.hitbox, false).length) return 'dog'; // 小狗优先
  const hit = ray.intersectObjects(clickables, true)[0];
  let o = hit?.object;
  while (o && !o.userData.id) o = o.parent;
  return o?.userData.id;
}

const pointers = new Map();
let gesture = null;
let lastTap = { t: 0, x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    gesture = { type: 'maybeTap', startX: e.clientX, startY: e.clientY, t: performance.now(), pan: view.targetPan.clone() };
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.targetZoom, pan: view.targetPan.clone(), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gesture) return;
  if (gesture.type === 'pinch' && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const z = THREE.MathUtils.clamp(gesture.zoom * d / gesture.dist, ZOOM_FULL, ZOOM_MAX);
    zoomAround(gesture.mx, gesture.my, gesture.zoom, gesture.pan, z, (a.x + b.x) / 2, (a.y + b.y) / 2);
    return;
  }
  const dx = e.clientX - gesture.startX;
  const dy = e.clientY - gesture.startY;
  if (gesture.type === 'maybeTap' && Math.hypot(dx, dy) > 8) gesture.type = 'pan';
  if (gesture.type === 'pan') {
    const unitsPerPx = baseW / view.targetZoom / window.innerWidth;
    view.targetPan.set(gesture.pan.x - dx * unitsPerPx, gesture.pan.y + dy * unitsPerPx);
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (gesture?.type === 'maybeTap' && pointers.size === 0) {
    const now = performance.now();
    const isDouble = now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
    if (isDouble) {
      clearTimeout(lastTap.timer);
      lastTap = { t: 0, x: 0, y: 0 };
      const closer = view.targetZoom < (ZOOM_FULL + ZOOM_CLOSE) / 2;
      if (closer || view.targetZoom > ZOOM_CLOSE + 0.2) resetView();
      else { view.targetZoom = ZOOM_FULL; view.targetPan.set(0, 0); }
    } else {
      const id = pick(e.clientX, e.clientY);
      // 小狗马上反应；其他东西稍等一下，确认不是双击
      if (id === 'dog') activate(id);
      lastTap = { t: now, x: e.clientX, y: e.clientY, timer: id && id !== 'dog' ? setTimeout(() => activate(id), 260) : null };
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
  room.update(dt);
  updateLabels();
  updateBubble();
  renderer.render(scene, camera);
});

// —— 加载小狗 ——
const loading = document.getElementById('loading');
loadDog(scene)
  .then((d) => {
    dog = d;
    if (import.meta.env.DEV) window.__app = { scene, camera, dog: d, view, THREE };
    addLabel(d.object);
    loading.classList.add('done');
  })
  .catch((err) => {
    console.error(err);
    document.getElementById('loadingText').textContent = '小狗没能出来……请把 iPhone 更新到最新系统后再试';
    setTimeout(() => loading.classList.add('done'), 2500);
  });
