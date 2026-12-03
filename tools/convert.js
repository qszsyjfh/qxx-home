// 本地转换工具：FBX → 精简 GLB（只保留用得上的动作，去掉材质），贴图 → 1024 webp
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 有损精简动作：几乎不变的轨道只留一帧；其余每隔一帧取一帧
function slimTrack(track) {
  const n = track.times.length;
  const size = track.getValueSize();
  const v = track.values;
  let maxDev = 0;
  for (let i = 1; i < n; i++) {
    for (let k = 0; k < size; k++) maxDev = Math.max(maxDev, Math.abs(v[i * size + k] - v[k]));
  }
  const keep = [];
  if (maxDev < 1e-4) keep.push(0);
  else for (let i = 0; i < n; i++) if (i % 2 === 0 || i === n - 1) keep.push(i);
  const T = track.constructor;
  const times = new Float32Array(keep.map((i) => track.times[i]));
  const values = new Float32Array(keep.length * size);
  keep.forEach((i, j) => values.set(v.subarray(i * size, i * size + size), j * size));
  return new T(track.name, times, values);
}

const SRC = '/assets-private/fbx/';

// 只有一帧、而且和骨骼初始姿势一样的轨道可以删掉（播放时会自动回到初始姿势）
function isRestPose(root, track) {
  if (track.times.length !== 1) return false;
  const dot = track.name.lastIndexOf('.');
  const node = root.getObjectByName(track.name.slice(0, dot));
  if (!node) return false;
  const prop = track.name.slice(dot + 1);
  const rest = node[prop];
  if (!rest || !rest.toArray) return false;
  const a = rest.toArray();
  const v = track.values;
  let same = true;
  for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - v[k]) > 1e-4) same = false;
  if (!same && prop === 'quaternion') {
    same = true; // q 和 -q 是同一个旋转
    for (let k = 0; k < 4; k++) if (Math.abs(a[k] + v[k]) > 1e-4) same = false;
  }
  return same;
}
const KEEP = [
  'Idle_1', 'Idle_2', 'Idle_3', 'Idle_4', 'Idle_6',
  'Idle_5_start', 'Idle_5_loop', 'Idle_5_end',
  'Lie_start', 'Lie_loop_1', 'Lie_loop_2', 'Lie_end',
  'Lie_Sleep_start', 'Lie_Sleep_loop', 'Lie_Sleep_end',
  'Sitting_start', 'Sitting_loop_1', 'Sitting_loop_2', 'Sitting_end',
  'EatDrink_start', 'Eat_loop', 'Drink_loop', 'EatDrink_end',
  'Digging_start', 'Digging_loop', 'Digging_end',
  'Crouch_Idle_start', 'Crouch_Idle_loop', 'Crouch_Idle_end',
  'Jump_Inplace_Full', 'Hit_F', 'Hit_B', 'Hit_M',
  'Walk_F_IP', 'Trot_F_IP', 'Run_F_IP', 'Turn_L_IP', 'Turn_R_IP',
];
const TEXTURES = [
  ['Shiba_puppy_Albedo.png', 'albedo.webp', 0.9],
  ['Shiba_puppy_Normal.png', 'normal.webp', 0.92],
  ['Shiba_puppy_Roughness.png', 'roughness.webp', 0.85],
  ['Shiba_puppy_AO.png', 'ao.webp', 0.85],
];
const SIZE = 1024;

const logEl = document.getElementById('log');
const log = (...a) => { logEl.textContent += a.join(' ') + '\n'; console.log(...a); };

THREE.DefaultLoadingManager.setURLModifier((url) => (/\.(png|tif|tga|jpg)$/i.test(url) ? 'data:,' : url));

async function load(file) {
  return new FBXLoader().loadAsync(SRC + file);
}

async function inspect() {
  logEl.textContent = '';
  const root = await load('Shiba_puppy_IP.fbx');
  const box = new THREE.Box3().setFromObject(root);
  log('大小:', box.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join(' x '));
  root.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry;
      log(`网格 ${o.name}: ${o.isSkinnedMesh ? '蒙皮' : '静态'}, 顶点 ${g.attributes.position.count}, 三角面 ${(g.index ? g.index.count : g.attributes.position.count) / 3}, 属性 ${Object.keys(g.attributes).join(',')}`);
    }
  });
  let bones = 0; root.traverse((o) => { if (o.isBone) bones++; });
  log('骨骼数:', bones);
  const names = []; root.traverse((o) => { if (o.isBone) names.push(o.name); }); log('骨骼名:', names.join(', '));
  log('动作数:', root.animations.length);
  for (const c of root.animations) log(`  ${c.name}  ${c.duration.toFixed(2)}s  tracks=${c.tracks.length}`);
  window.__root = root;
}

const SAMPLE_FPS = 15;
function measureLowest(root, clips) {
  let mesh;
  root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  const mixer = new THREE.AnimationMixer(root);
  const v = new THREE.Vector3();
  const count = mesh.geometry.attributes.position.count;
  const out = { fps: SAMPLE_FPS, clips: {} };
  for (const clip of clips) {
    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.reset().play();
    const lows = [];
    const steps = Math.max(1, Math.round(clip.duration * SAMPLE_FPS));
    for (let i = 0; i <= steps; i++) {
      action.time = Math.min(clip.duration, i / SAMPLE_FPS);
      mixer.update(0);
      root.updateMatrixWorld(true);
      let low = Infinity;
      for (let k = 0; k < count; k += 3) {
        mesh.getVertexPosition(k, v);
        v.applyMatrix4(mesh.matrixWorld);
        if (v.y < low) low = v.y;
      }
      lows.push(+low.toFixed(4));
    }
    out.clips[clip.name] = lows;
    mixer.uncacheAction(clip);
  }
  const summary = Object.entries(out.clips).map(([n, a]) => `${n}:${Math.min(...a).toFixed(3)}~${Math.max(...a).toFixed(3)}`);
  log('各动作最低点（米）', summary.join('  '));
  return out;
}

async function toBlob(canvas, quality) {
  return new Promise((r) => canvas.toBlob(r, 'image/webp', quality));
}

async function save(name, data) {
  const res = await fetch('/__save?name=' + encodeURIComponent(name), { method: 'POST', body: data });
  log(await res.text());
}

async function convert() {
  logEl.textContent = '';
  const root = await load('Shiba_puppy_IP.fbx');
  const clips = [];
  for (const name of KEEP) {
    const c = root.animations.find((a) => a.name.endsWith(name));
    if (!c) { log('找不到动作', name); continue; }
    const clip = c.clone();
    clip.name = name;
    clip.tracks = clip.tracks.map(slimTrack).filter((t) => !isRestPose(root, t));
    clips.push(clip);
  }
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = new THREE.MeshStandardMaterial({ name: 'puppy' });
      o.geometry.deleteAttribute('color');
      const before = o.geometry.attributes.position.count;
      o.geometry = mergeVertices(o.geometry, 1e-5);
      log(`顶点合并 ${before} → ${o.geometry.attributes.position.count}`);
    }
  });
  root.animations = [];
  const stats = {};
  for (const c of clips) for (const t of c.tracks) {
    const type = t.name.split('.').pop();
    stats[type] ??= { tracks: 0, constant: 0, keys: 0 };
    stats[type].tracks++;
    if (t.times.length === 1) stats[type].constant++;
    stats[type].keys += t.times.length;
  }
  log('轨道统计', JSON.stringify(stats));
  log('保留动作', clips.length, '个，开始导出 GLB…');
  const glb = await new GLTFExporter().parseAsync(root, { binary: true, animations: clips, onlyVisible: false });
  await save('puppy.glb', glb);

  // 测量每个动作每一刻身体的最低点，运行时用来把小狗正好放在地面/床面上，避免穿模
  const offsets = measureLowest(root, clips);
  await save('offsets.json', JSON.stringify(offsets));

  for (const [src, out, q] of TEXTURES) {
    const img = new Image();
    img.src = SRC + 'texture/' + src;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    canvas.getContext('2d').drawImage(img, 0, 0, SIZE, SIZE);
    const blob = await toBlob(canvas, q);
    await save(out, blob);
  }
  log('全部完成');
}

document.getElementById('inspect').onclick = () => inspect().catch((e) => log('出错', e.stack || e));
document.getElementById('convert').onclick = () => convert().catch((e) => log('出错', e.stack || e));
