import * as THREE from 'three';
import { buildRoom } from './room.js';
import { loadDog } from './dog.js';

// 每个物件点开后的说明（功能做好前先用占位）
const FEATURES = {
  computer: ['电脑', '扫雷和数独会放在这里，阶段 3 开放。'],
  pillow: ['枕头', '睡不着的时候可以在这里聊聊天，阶段 4 开放。'],
  board: ['留言板', '你们俩的留言会贴在这面墙上，阶段 5 开放。'],
  radio: ['收音机', '他录给你的声音会在这里播放，阶段 6 开放。'],
  shop: ['小柜子', '用星星换狗罐头和小惊喜，阶段 3 开放。'],
  dogbed: ['狗窝', '小狗的家。戳戳小狗试试看。'],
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
scene.background = new THREE.Color('#16110f');

// 等距视角的正交相机
const camera = new THREE.OrthographicCamera();
const target = new THREE.Vector3(0, 0.9, 0);
camera.position.copy(target).add(new THREE.Vector3(1, 0.95, 1).normalize().multiplyScalar(20));
camera.lookAt(target);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  const viewW = Math.max(4.6, 4.4 * aspect);
  const viewH = viewW / aspect;
  camera.left = -viewW / 2;
  camera.right = viewW / 2;
  camera.top = viewH / 2;
  camera.bottom = -viewH / 2;
  camera.near = 0.1;
  camera.far = 100;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const room = buildRoom(scene);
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
room.interactives.filter((g) => g.userData.id !== 'lamp').forEach(addLabel);

const tmp = new THREE.Vector3();
function updateLabels() {
  for (const [obj, el] of labels) {
    // 小狗在狗窝里时，只显示“小狗”标签，避免两个标签叠在一起
    el.hidden = obj.userData.id === 'dogbed' && dog?.spot.id === 'dogbed';
    tmp.copy(obj.userData.anchor).project(camera);
    el.style.left = ((tmp.x + 1) / 2) * window.innerWidth + 'px';
    el.style.top = ((1 - tmp.y) / 2) * window.innerHeight - 6 + 'px';
  }
}

// —— 点击 ——
const sheet = document.getElementById('sheet');
function openSheet(title, text) {
  document.getElementById('sheetTitle').textContent = title;
  document.getElementById('sheetText').textContent = text;
  sheet.hidden = false;
}
document.getElementById('sheetClose').onclick = () => { sheet.hidden = true; };
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });

let lampOn = true;
function activate(id) {
  document.getElementById('hint').style.opacity = 0;
  if (id === 'dog') return dog?.poke();
  if (id === 'lamp') {
    lampOn = !lampOn;
    room.lampLight.intensity = lampOn ? 3.2 : 0.6;
    room.shadeMat.emissiveIntensity = lampOn ? 0.8 : 0.15;
    return;
  }
  const f = FEATURES[id];
  if (f) openSheet(...f);
}

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
canvas.addEventListener('click', (e) => {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(clickables, true)[0];
  if (!hit) return;
  let o = hit.object;
  while (o && !o.userData.id) o = o.parent;
  if (o) activate(o.userData.id);
});

// —— 主循环 ——
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  for (const s of room.stars) s.material.opacity = 0.65 + 0.35 * Math.sin(t * 0.5 + s.userData.phase);
  dog?.update(dt);
  updateLabels();
  renderer.render(scene, camera);
});

// —— 加载小狗 ——
const loading = document.getElementById('loading');
loadDog(scene)
  .then((d) => {
    dog = d;
    if (import.meta.env.DEV) window.__app = { scene, camera, dog: d, THREE };
    clickables.push(d.object);
    addLabel(d.object);
    loading.classList.add('done');
  })
  .catch((err) => {
    console.error(err);
    document.getElementById('loadingText').textContent = '小狗没能出来……请把 iPhone 更新到最新系统后再试';
    setTimeout(() => loading.classList.add('done'), 2500);
  });
