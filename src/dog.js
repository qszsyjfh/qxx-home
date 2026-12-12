// 小柴：加载加密的模型，在房间里生活
// - 随机待在房间某处；戳头/身体/尾巴反应不同；戳太多会生气走开
// - 长按可以拎起来拖到别处
// - 小狗的家：喂食、玩球、梳毛、睡觉
// - 状态低的时候会自己去做对应的事
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadAsset, loadImageBitmap } from './assets.js';
import { makeBone, SURFACE, HOUSE, LAYOUT, ROOM, houseDoor } from './room.js';
import { addFur } from './fur.js';
import { addMud, mudUniforms, createPrints } from './dirt.js';
import { SHIBA_LINES, ALOOF_BELOW, CHARMED_MINUTES, ITEMS, CLEAN } from './config.js';
import * as pet from './pet.js';

const SCALE = 2.0;
const TROT_SPEED = 0.85; // 米/秒
const TURN_SPEED = 5;    // 弧度/秒
const FACE_CAMERA = Math.PI / 4;

const door = houseDoor(0.16);
const doorMat = houseDoor(-0.5);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// —— 姿势模板 ——
const POSE = {
  sleep: { enter: ['Lie_start', 'Lie_Sleep_start'], loop: 'Lie_Sleep_loop', exit: ['Lie_Sleep_end', 'Lie_end'], react: ['Lie_Sleep_end', 'Lie_loop_2', 'Lie_Sleep_start'], sleeping: true },
  lie: { enter: ['Lie_start'], loop: 'Lie_loop_1', exit: ['Lie_end'] },
  sit: { enter: ['Sitting_start'], loop: 'Sitting_loop_1', exit: ['Sitting_end'] },
  eat: { enter: ['EatDrink_start'], loop: 'Eat_loop', exit: ['EatDrink_end'] },
  drink: { enter: ['EatDrink_start'], loop: 'Drink_loop', exit: ['EatDrink_end'] },
};

const bedHop = (z) => ({ face: Math.PI / 2, edge: [-0.9, z], land: [-0.35, z] });
const seatHop = (x) => ({ face: 0, edge: [x, -1.5], land: [x, -0.95] });

// 小狗可能待的位置
export const SPOTS = [
  { id: 'house', name: '在小房子门口睡觉', pos: [door.x, SURFACE.houseFloor, door.z], face: door.face, ...POSE.sleep, inHouse: true },
  { id: 'bed', name: '趴在床上', pos: [-1.35, SURFACE.duvet, -0.3], face: 0.5, ...POSE.lie, hop: bedHop(-0.3) },
  { id: 'seat', name: '在窗边坐垫上睡觉', pos: [LAYOUT.seat.x, SURFACE.seat, -1.53], face: Math.PI / 2, ...POSE.sleep, hop: seatHop(LAYOUT.seat.x) },
  { id: 'bone', name: '在地毯上啃骨头', pos: [-0.95, SURFACE.rug, 0.85], face: 1.2, ...POSE.eat, bone: true },
  { id: 'rug', name: '坐在地毯上', pos: [-0.2, SURFACE.rug, 1.05], face: 0.75, ...POSE.sit },
  { id: 'water', name: '在碗边喝水', pos: [LAYOUT.bowls.water[0], SURFACE.floor, LAYOUT.bowls.water[1] - 0.45], face: 0, ...POSE.drink },
  { id: 'food', name: '在碗边吃饭', pos: [LAYOUT.bowls.food[0], SURFACE.floor, LAYOUT.bowls.food[1] - 0.45], face: 0, ...POSE.eat },
];
const byId = (id) => SPOTS.find((s) => s.id === id);
const HOUSE_SIT = { id: 'houseSit', name: '坐在家门口', pos: [doorMat.x, SURFACE.floor, doorMat.z], face: doorMat.face, ...POSE.sit };

// 走路时要绕开的家具（圆形近似）
const OBSTACLES = [
  { x: HOUSE.x, z: HOUSE.z, r: 0.7 },
  { x: LAYOUT.cabinet.x, z: LAYOUT.cabinet.z, r: 0.5 },
  { x: LAYOUT.tree.x, z: LAYOUT.tree.z, r: 0.38 },
  { x: LAYOUT.desk.x - 0.45, z: -0.9, r: 0.38 },
  { x: LAYOUT.desk.x + 0.45, z: -0.9, r: 0.38 },
  { x: LAYOUT.seat.x, z: -1.55, r: 0.45 },
  ...LAYOUT.nightstands.map(([x, z]) => ({ x, z, r: 0.34 })), // 两个床头柜
  { x: LAYOUT.trash[0], z: LAYOUT.trash[1], r: 0.22 },          // 垃圾桶
];
// 小狗不能站进去的矩形区域（x1, z1, x2, z2）
export const BLOCKS = [
  [LAYOUT.bed.x - 0.85, -1.8, LAYOUT.bed.x + 0.85, 0.32],               // 床
  [LAYOUT.seat.x - 0.72, -1.8, LAYOUT.seat.x + 0.72, -1.25],           // 窗边坐垫
  [LAYOUT.desk.x - 0.8, -1.8, LAYOUT.desk.x + 0.8, -1.15],             // 书桌
  [HOUSE.x - HOUSE.w / 2 - 0.1, HOUSE.z - HOUSE.d / 2 - 0.1, HOUSE.x + HOUSE.w / 2 + 0.1, HOUSE.z + HOUSE.d / 2 + 0.05], // 小房子
  [LAYOUT.cabinet.x - 0.3, LAYOUT.cabinet.z - 0.45, LAYOUT.cabinet.x + 0.3, LAYOUT.cabinet.z + 0.45], // 小柜子
  ...LAYOUT.nightstands.map(([x, z]) => [x - 0.24, -1.8, x + 0.24, z + 0.24]),           // 两个床头柜
  [LAYOUT.trash[0] - 0.16, LAYOUT.trash[1] - 0.16, LAYOUT.trash[0] + 0.16, 1.8],      // 垃圾桶
  ...(new Date().getMonth() === 11 ? [[LAYOUT.tree.x - 0.28, LAYOUT.tree.z - 0.28, LAYOUT.tree.x + 0.28, 1.8]] : []), // 12 月的圣诞树
];
const inRect = (x, z, [x1, z1, x2, z2]) => x > x1 && x < x2 && z > z1 && z < z2;

async function texture(name, srgb) {
  const t = new THREE.Texture(await loadImageBitmap(name));
  t.flipY = false;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function angleTo(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// 线段 A→B 如果穿过障碍物，就在旁边加一个绕行点
function planPath(a, b) {
  const pts = [b];
  for (const o of OBSTACLES) {
    const last = pts.length > 1 ? pts[pts.length - 2] : a;
    const target = pts[pts.length - 1];
    const ab = new THREE.Vector2(target.x - last.x, target.z - last.z);
    const len = ab.length();
    if (len < 1e-3) continue;
    const ao = new THREE.Vector2(o.x - last.x, o.z - last.z);
    const t = THREE.MathUtils.clamp(ao.dot(ab) / (len * len), 0, 1);
    const closest = new THREE.Vector2(last.x, last.z).addScaledVector(ab, t);
    const away = closest.clone().sub(new THREE.Vector2(o.x, o.z));
    if (away.length() >= o.r || t <= 0 || t >= 1) continue;
    if (away.lengthSq() < 1e-6) away.set(-ab.y, ab.x);
    away.normalize().multiplyScalar(o.r + 0.12);
    const detour = { x: THREE.MathUtils.clamp(o.x + away.x, -2.5, 2.5), z: THREE.MathUtils.clamp(o.z + away.y, -1.6, 1.6) };
    pts.splice(pts.length - 1, 0, detour);
  }
  return pts;
}

// 这个位置小狗能不能站（不在家具里，离墙有距离）
const PAD_BLOCKS = () => BLOCKS.map(([x1, z1, x2, z2]) => [x1 - 0.1, z1 - 0.1, x2 + 0.1, z2 + 0.1]);
export function isFree(x, z) {
  if (Math.abs(x) > ROOM.hx - 0.3 || Math.abs(z) > ROOM.hz - 0.25) return false;
  return !PAD_BLOCKS().some((b) => inRect(x, z, b));
}

// 松手的地方如果在家具里面，就挪到最近的空地
export function freeFloorPoint(x, z) {
  x = THREE.MathUtils.clamp(x, -ROOM.hx + 0.35, ROOM.hx - 0.35);
  z = THREE.MathUtils.clamp(z, -ROOM.hz + 0.35, ROOM.hz - 0.3);
  const PAD = 0.1; // 小狗身体有宽度，离家具留一点距离
  const padded = BLOCKS.map(([x1, z1, x2, z2]) => [x1 - PAD, z1 - PAD, x2 + PAD, z2 + PAD]);
  for (let i = 0; i < 4; i++) {
    for (const r of padded) {
      if (!inRect(x, z, r)) continue;
      const [x1, z1, x2, z2] = r;
      const opts = [[x1 - 0.3, z], [x2 + 0.3, z], [x, z1 - 0.3], [x, z2 + 0.3]]
        .filter(([px, pz]) => Math.abs(px) < ROOM.hx - 0.3 && Math.abs(pz) < ROOM.hz - 0.25);
      // 优先挑不在别的家具里的位置，再挑最近的
      const blocked = ([px, pz]) => (padded.some((b) => inRect(px, pz, b)) ? 10 : 0);
      opts.sort((a, b) => blocked(a) + Math.hypot(a[0] - x, a[1] - z) - blocked(b) - Math.hypot(b[0] - x, b[1] - z));
      if (opts[0]) [x, z] = opts[0];
    }
  }
  return [x, z];
}

function onRug(x, z) {
  const dx = (x + 0.35) / 0.8;
  const dz = (z - 1.0) / 0.6;
  return dx * dx + dz * dz < 1;
}

export async function loadDog(scene, room, hooks = {}) {
  const [buf, offsetsBuf, map, normalMap, roughnessMap, aoMap] = await Promise.all([
    loadAsset('puppy.glb'),
    loadAsset('offsets.json'),
    texture('albedo.webp', true),
    texture('normal.webp'),
    texture('roughness.webp'),
    texture('ao.webp'),
  ]);
  const offsets = JSON.parse(new TextDecoder().decode(offsetsBuf));
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  const root = gltf.scene;
  root.scale.setScalar(SCALE);
  const material = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, aoMap, roughness: 1, metalness: 0 });
  let skinned;
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = material;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      if (o.isSkinnedMesh) skinned = o;
    }
  });
  const fur = addFur(skinned, map);
  addMud(material);
  addMud(fur.material);
  const prints = createPrints(scene);
  let headBone;
  root.traverse((o) => { if (o.isBone && o.name === 'head') headBone = o; });

  const holder = new THREE.Group();
  holder.add(root);
  holder.userData = { id: 'dog', anchor: new THREE.Vector3() };

  // 看不见的点击区：比小狗身体大一圈，手指更容易点中
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 1.15), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 0.3;
  holder.add(hitbox);
  scene.add(holder);

  const bone = makeBone();
  bone.visible = false;
  scene.add(bone);

  const say = (key, opts) => hooks.say?.(typeof key === 'string' && SHIBA_LINES[key] ? pick(SHIBA_LINES[key]) : key, opts);
  const effect = (delta, source) => { const up = pet.change(delta, source); if (up) hooks.levelUp?.(up); };

  const mixer = new THREE.AnimationMixer(root);
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
  const used = new Set();
  let current = null;
  let spot = null;
  let busy = false;
  let surfaceY = 0;
  let lift = 0;
  let carryLift = 0;
  let carryTarget = 0;
  let mover = null;
  let carryingBall = null;
  const carryFrom = new THREE.Vector3();
  let carryT = 1; // 叼起来的那一下：球从地上平滑地移到嘴里
  let pokes = [];
  let dragging = false;
  let groomStrokes = 0;

  function play(name, { once = false, fade = 0.3, timeScale = 1 } = {}) {
    const clip = clips[name];
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    used.add(action);
    action.reset();
    action.timeScale = timeScale;
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.enabled = true;
    if (current && current !== action) current.crossFadeTo(action, fade, false);
    action.play();
    current = action;
    return action;
  }

  function playOnce(name) {
    return new Promise((resolve) => {
      const action = play(name, { once: true });
      if (!action) return resolve();
      const done = (e) => {
        if (e.action !== action) return;
        mixer.removeEventListener('finished', done);
        resolve();
      };
      mixer.addEventListener('finished', done);
    });
  }

  async function playSeq(names = []) {
    for (const n of names) await playOnce(n);
  }

  // 按当前动作算出“身体最低点低于脚底多少”，把小狗抬起这么多，避免陷进地面/床面
  function liftFor() {
    let sum = 0;
    let wsum = 0;
    for (const a of used) {
      const w = a.getEffectiveWeight();
      if (w <= 0.001) continue;
      const curve = offsets.clips[a.getClip().name];
      if (!curve) continue;
      const f = THREE.MathUtils.clamp(a.time * offsets.fps, 0, curve.length - 1);
      const i = Math.floor(f);
      const low = curve[i] + (curve[Math.min(curve.length - 1, i + 1)] - curve[i]) * (f - i);
      sum += w * Math.max(0, -low);
      wsum += w;
    }
    return wsum > 0 ? (sum / wsum) * SCALE : 0;
  }

  function place(s) {
    spot = s;
    surfaceY = s.pos[1];
    holder.position.set(s.pos[0], surfaceY, s.pos[2]);
    holder.rotation.y = s.face;
    bone.visible = !!s.bone;
    if (s.bone) {
      const ahead = new THREE.Vector3(Math.sin(s.face), 0, Math.cos(s.face)).multiplyScalar(0.36);
      bone.position.set(s.pos[0] + ahead.x, surfaceY + 0.03, s.pos[2] + ahead.z);
      bone.rotation.y = s.face + 0.4;
    }
  }

  async function settle() {
    await playSeq(spot.enter);
    play(spot.loop);
    pet.setSleeping(!!spot.sleeping);
  }

  // —— 移动 ——
  function trotTo(x, z, { speed = TROT_SPEED, clip = 'Trot_F_IP' } = {}) {
    return new Promise((resolve) => {
      play(clip, { fade: 0.25 });
      mover = (dt) => {
        const dx = x - holder.position.x;
        const dz = z - holder.position.z;
        const dist = Math.hypot(dx, dz);
        const want = Math.atan2(dx, dz);
        const turn = angleTo(holder.rotation.y, want);
        holder.rotation.y += THREE.MathUtils.clamp(turn, -TURN_SPEED * dt, TURN_SPEED * dt);
        const step = Math.min(dist, speed * dt * (Math.abs(turn) > 1.2 ? 0.3 : 1));
        if (dist > 1e-3) {
          holder.position.x += (dx / dist) * step;
          holder.position.z += (dz / dist) * step;
        }
        if (dist < 0.02) { mover = null; resolve(); }
      };
    });
  }

  // 倒退几步（退进小房子门洞）
  function backTo(x, z) {
    return new Promise((resolve) => {
      play('Walk_F_IP', { fade: 0.25, timeScale: -1 });
      mover = (dt) => {
        const dx = x - holder.position.x;
        const dz = z - holder.position.z;
        const dist = Math.hypot(dx, dz);
        const step = Math.min(dist, 0.35 * dt);
        if (dist > 1e-3) {
          holder.position.x += (dx / dist) * step;
          holder.position.z += (dz / dist) * step;
        }
        if (dist < 0.01) { mover = null; resolve(); }
      };
    });
  }

  function turnTo(face, speed = TURN_SPEED * 0.6) {
    return new Promise((resolve) => {
      if (Math.abs(angleTo(holder.rotation.y, face)) > 0.3 && !mover) play('Walk_F_IP', { fade: 0.2 });
      mover = (dt) => {
        const turn = angleTo(holder.rotation.y, face);
        holder.rotation.y += THREE.MathUtils.clamp(turn, -speed * dt, speed * dt);
        if (Math.abs(turn) < 0.03) { mover = null; resolve(); }
      };
    });
  }

  // 跳上 / 跳下（床、坐垫）
  function hopTo(x, z, toY) {
    return new Promise((resolve) => {
      const from = holder.position.clone();
      const fromY = surfaceY;
      let t = 0;
      const dur = clips.Jump_Inplace_Full.duration;
      play('Jump_Inplace_Full', { once: true, fade: 0.2 });
      mover = (dt) => {
        t = Math.min(dur, t + dt);
        const k = THREE.MathUtils.smoothstep(t / dur, 0.2, 0.75);
        holder.position.x = from.x + (x - from.x) * k;
        holder.position.z = from.z + (z - from.z) * k;
        surfaceY = fromY + (toY - fromY) * k;
        if (t >= dur) { mover = null; surfaceY = toY; resolve(); }
      };
    });
  }

  // 从当前位置走到目标位置（会先起身、下床、出门洞，再绕开家具）
  async function travelTo(target) {
    bone.visible = false;
    pet.setSleeping(false);
    await playSeq(spot.exit);
    if (spot.hop) {
      await turnTo(spot.hop.face);
      await trotTo(...spot.hop.edge);
      await hopTo(...spot.hop.land, 0);
    } else if (spot.inHouse) {
      await trotTo(doorMat.x, doorMat.z);
    }
    let approach;
    if (target.hop) approach = target.hop.land;
    else if (target.inHouse) approach = [doorMat.x, doorMat.z];
    else approach = [target.pos[0], target.pos[2]];
    for (const p of planPath(holder.position, { x: approach[0], z: approach[1] })) await trotTo(p.x, p.z);
    if (target.hop) {
      await turnTo(angleTo(0, Math.atan2(target.hop.edge[0] - approach[0], target.hop.edge[1] - approach[1])));
      await hopTo(...target.hop.edge, target.pos[1]);
      await trotTo(target.pos[0], target.pos[2]);
    } else if (target.inHouse) {
      await turnTo(target.face);
      await backTo(target.pos[0], target.pos[2]);
    }
    await turnTo(target.face);
    place(target);
    await settle();
  }

  // 等手头的事做完再做新的
  async function waitIdle() {
    while (busy) await sleep(100);
  }
  async function act(fn) {
    if (dragging) return;
    await waitIdle();
    busy = true;
    try { await fn(); } finally { busy = false; }
  }

  // —— 戳 ——
  // 根据点到的位置判断是头、身体还是尾巴
  function regionOf(worldPoint) {
    const local = holder.worldToLocal(worldPoint.clone());
    if (local.z > 0.22) return 'head';
    if (local.z < -0.25) return 'tail';
    return 'body';
  }

  async function rotateBy(delta, clip) {
    const target = holder.rotation.y + delta;
    if (clip) play(clip, { fade: 0.2 });
    await new Promise((resolve) => {
      mover = (dt) => {
        const turn = angleTo(holder.rotation.y, target);
        holder.rotation.y += THREE.MathUtils.clamp(turn, -2.8 * dt, 2.8 * dt);
        if (Math.abs(turn) < 0.03) { mover = null; resolve(); }
      };
    });
  }

  async function annoyed() {
    say('annoyed');
    effect({ mood: -5, affection: -2 });
    pokes = [];
    await playSeq(spot.exit);
    await playOnce('Hit_M');
    const choices = SPOTS.filter((s) => s.id !== spot.id && s.id !== 'house' && !s.hop);
    const dest = pick(choices);
    spot = { ...spot, exit: [], enter: [] };
    await travelTo(dest);
  }

  let annoyQueued = false;
  async function poke(worldPoint) {
    if (dragging) return;
    // 不管它在不在忙，戳的次数都算上：10 秒内戳 5 次就生气
    const now = performance.now();
    pokes = pokes.filter((t) => now - t < 10000);
    pokes.push(now);
    if (nightLocked) { say('sleepingNight'); return; }
    if (pokes.length >= 10) {
      if (annoyQueued) return;
      annoyQueued = true;
      say('annoyed');
      await act(async () => { await annoyed(); });
      annoyQueued = false;
      return;
    }
    if (busy) return;
    await act(async () => {
      const s = pet.get();
      if (spot.react) {
        say('sleepy');
        await playSeq(spot.react);
        play(spot.loop);
        return;
      }
      const region = worldPoint ? regionOf(worldPoint) : 'head';
      if (region === 'tail') {
        say('tail');
        await playSeq(spot.exit);
        await rotateBy(Math.PI, 'Turn_R_IP');
        await playOnce('Idle_1');
        await rotateBy(-Math.PI, 'Turn_L_IP');
        await playSeq(spot.enter);
        play(spot.loop);
        return;
      }
      const grumpy = aloof() ? Math.random() < 0.7 : (s.mood < 40 && Math.random() < 0.25);
      if (region === 'head' && grumpy) {
        say('sulk');
        await playSeq(spot.exit);
        await rotateBy(0.9, 'Turn_L_IP');
        await playOnce('Idle_1');
        await rotateBy(-0.9, 'Turn_R_IP');
        await playSeq(spot.enter);
        play(spot.loop);
        return;
      }
      if (region === 'head') {
        say('head');
        effect({ mood: 3, affection: 1 }, 'poke');
        await playSeq(spot.exit);
        await playSeq(pick([['Jump_Inplace_Full'], ['Idle_5_start', 'Idle_5_loop', 'Idle_5_end']]));
      } else {
        say('body');
        effect({ mood: 2, affection: 1 }, 'poke');
        await playSeq(spot.exit);
        await playSeq(['Crouch_Idle_start', 'Crouch_Idle_loop', 'Crouch_Idle_end']);
      }
      await playSeq(spot.enter);
      play(spot.loop);
    });
  }

  // —— 拖动 ——
  function startDrag() {
    if (dragging) return false;
    dragging = true;
    busy = true;
    mover = null;
    bone.visible = false;
    pet.setSleeping(false);
    carryTarget = 0.35;
    surfaceY = Math.max(surfaceY, 0);
    play('Crouch_Idle_loop', { fade: 0.2 });
    holder.rotation.y = FACE_CAMERA;
    return true;
  }
  function dragTo(x, z) {
    if (!dragging) return;
    holder.position.x = THREE.MathUtils.clamp(x, -ROOM.hx + 0.25, ROOM.hx - 0.25);
    holder.position.z = THREE.MathUtils.clamp(z, -ROOM.hz + 0.25, ROOM.hz - 0.2);
    surfaceY += (0 - surfaceY) * 0.2;
  }
  async function drop() {
    if (!dragging) return;
    const x = holder.position.x;
    const z = holder.position.z;
    const { bed, seat, bowls } = LAYOUT;
    let target;
    if (x > bed.x - 0.65 && x < bed.x + 0.65 && z > -1.25 && z < 0.2) {
      target = { id: 'bed-drop', pos: [x, SURFACE.duvet, z], face: 0.5, ...POSE.lie, hop: bedHop(z) };
    } else if (x > seat.x - 0.55 && x < seat.x + 0.55 && z < -1.2) {
      target = { id: 'seat-drop', pos: [x, SURFACE.seat, -1.53], face: Math.PI / 2, ...POSE.sleep, hop: seatHop(x) };
    } else if (Math.hypot(x - bowls.food[0], z - bowls.food[1]) < 0.5) {
      target = byId('food');
    } else if (Math.hypot(x - bowls.water[0], z - bowls.water[1]) < 0.5) {
      target = byId('water');
    } else if (Math.hypot(x - doorMat.x, z - doorMat.z) < 0.45 || inRect(x, z, BLOCKS[3])) {
      target = byId('house');
    } else {
      const [fx, fz] = freeFloorPoint(x, z);
      target = { id: 'floor', pos: [fx, onRug(fx, fz) ? SURFACE.rug : SURFACE.floor, fz], face: FACE_CAMERA, ...POSE.sit };
    }
    carryTarget = 0;
    place(target);
    dragging = false;
    await settle();
    busy = false;
  }

  // 信封还没打开时（旧版本）的简单反应：蹦一下
  async function pokeSimple() {
    if (busy || dragging) return;
    await act(async () => {
      if (spot.react) { await playSeq(spot.react); play(spot.loop); return; }
      await playSeq(spot.exit);
      await playOnce('Jump_Inplace_Full');
      await playSeq(spot.enter);
      play(spot.loop);
    });
  }

  // —— 柴犬脾气：心情低于门槛就爱答不理；喂过吃的之后几分钟内会乖 ——
  function aloof() {
    const s = pet.get();
    if (Date.now() < (s.charmedUntil || 0)) return false;
    return s.mood < (ALOOF_BELOW[pet.levelOf().level] ?? 30);
  }

  // —— 小狗的家 ——
  // 点小房子：跑回家门口坐好。好感度不高时，柴犬偶尔先赖一下
  async function goHome() {
    await act(async () => {
      if (spot.id === 'houseSit' || away) return;
      if ((aloof() || pet.levelOf().level <= 3) && Math.random() < 0.3 && !spot.react && !spot.hop) {
        say('refuse');
        await playSeq(spot.exit);
        await playSeq(['Lie_start']);
        play('Lie_loop_1');
        await sleep(1800);
        say('giveIn');
        await playOnce('Lie_end');
        spot = { ...spot, exit: [] };
      }
      await travelTo(HOUSE_SIT);
    });
  }

  // 把吃的倒进食碗：小柴跑过去吃，吃完回家门口
  // 挑食：最爱的吃得特别香；勉强的吃两口；不爱吃的闻一下就走（返回 'refused'，剩在碗里）
  // mix：碗里还有之前剩下的，和这次倒的混在一起。混最爱的一定吃光；混普通的大多会吃；混狗粮会被它挑出来（返回 'picked'）
  const TASTE = { love: 1.6, ok: 1, meh: 0.5 };
  const MIX_OK = { love: 1, ok: 0.7, meh: 0.3 };
  async function feed(id, mix = null) {
    const it = ITEMS[id] || ITEMS.kibble;
    let result = 'ate';
    await act(async () => {
      room.bowlFood.visible = true;
      const wasAloof = aloof();
      await travelTo({ ...byId('food'), enter: ['EatDrink_start'], loop: 'Eat_loop' });
      if (it.taste === 'no') {
        await sleep(900);
        say('noFood');
        await playOnce('EatDrink_end');
        result = 'refused';
        spot = { ...spot, exit: [] };
        await travelTo(HOUSE_SIT);
        return;
      }
      const left = ITEMS[mix];
      const picked = !!left && (id === 'kibble' || Math.random() >= (MIX_OK[it.taste] ?? 0.5));
      say(picked ? 'pickOut' : it.taste === 'love' ? 'loveFood' : it.taste === 'meh' ? 'mehFood' : 'eat');
      await sleep(it.taste === 'meh' ? 2000 : 3800);
      if (picked) { result = 'picked'; hooks.showBowl?.(mix); } else room.bowlFood.visible = false;
      const k = TASTE[it.taste] ?? 1;
      effect({ fullness: Math.round((it.fullness ?? 25) * (it.taste === 'meh' ? 0.5 : 1)) + (left && !picked ? left.fullness : 0), mood: Math.round((it.mood ?? 3) * k), affection: it.taste === 'love' ? 3 : it.taste === 'meh' ? 1 : 2 }, 'feed');
      pet.set({ charmedUntil: Date.now() + CHARMED_MINUTES * 60000 });
      if (wasAloof) say('charmed');
      await travelTo(HOUSE_SIT);
      if (it.taste === 'love') { await playSeq(spot.exit); await playOnce('Jump_Inplace_Full'); await settle(); }
    });
    return result;
  }

  // 磨牙零食：叼到地毯上趴着抱着啃
  async function chew(id, mesh) {
    const it = ITEMS[id] || {};
    await act(async () => {
      const target = { ...byId('bone'), id: 'chew', bone: false, ...POSE.lie };
      await travelTo(target);
      const ahead = new THREE.Vector3(Math.sin(target.face), 0, Math.cos(target.face)).multiplyScalar(0.3);
      mesh.position.set(target.pos[0] + ahead.x, target.pos[1] + 0.005, target.pos[2] + ahead.z);
      mesh.rotation.y = target.face + Math.PI / 2 + 0.3;
      scene.add(mesh);
      say('chew');
      for (let i = 0; i < 3; i++) {
        await sleep(1600);
        mesh.rotation.y += (Math.random() - 0.5) * 0.4;
      }
      await sleep(1500);
      scene.remove(mesh);
      effect({ fullness: it.fullness ?? 5, mood: Math.round((it.mood ?? 8) * (TASTE[it.taste] ?? 1)), affection: 2 }, 'feed');
      pet.set({ charmedUntil: Date.now() + CHARMED_MINUTES * 60000 });
      if (it.taste === 'love') say('loveFood');
    });
  }

  // 自己叼着玩具在屋里走来走去；毛绒小熊会抱着趴一会儿
  // toys：{ pick() → { id, mesh } | null, done(id) }（由小窝那边提供，保证玩具没被拿出去扔）
  async function playWithToy() {
    const t = hooks.toys?.pick();
    if (!t) return false;
    await act(async () => {
      await playSeq(spot.exit);
      if (spot.hop) {
        await turnTo(spot.hop.face);
        await trotTo(...spot.hop.edge);
        await hopTo(...spot.hop.land, 0);
      } else if (spot.inHouse) {
        await trotTo(doorMat.x, doorMat.z);
      }
      pet.setSleeping(false);
      // 从家门口叼起来
      for (const p of planPath(holder.position, { x: doorMat.x, z: doorMat.z })) await trotTo(p.x, p.z);
      const fwd0 = new THREE.Vector3(Math.sin(holder.rotation.y), 0, Math.cos(holder.rotation.y));
      t.mesh.position.set(holder.position.x + fwd0.x * REACH, 0, holder.position.z + fwd0.z * REACH);
      scene.add(t.mesh);
      await playOnce('EatDrink_start');
      carryingBall = t.mesh;
      carryFrom.copy(t.mesh.position);
      carryT = 0;
      if (t.id === 'chick') hooks.squeak?.();
      await playOnce('EatDrink_end');
      say('toyCarry');
      for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
        const [x, z] = freeFloorPoint(-2.2 + Math.random() * 4.4, -1.0 + Math.random() * 2.5);
        for (const p of planPath(holder.position, { x, z })) await trotTo(p.x, p.z, { speed: 0.6, clip: 'Walk_F_IP' });
        if (t.id === 'chick' && Math.random() < 0.5) hooks.squeak?.();
      }
      if (t.id === 'bear') {
        say('hugToy');
        await playSeq(POSE.lie.enter);
        play(POSE.lie.loop);
        await sleep(5000);
        await playSeq(POSE.lie.exit);
      }
      effect({ mood: 6, energy: -4 }, null);
      for (const p of planPath(holder.position, { x: doorMat.x, z: doorMat.z })) await trotTo(p.x, p.z);
      await turnTo(HOUSE_SIT.face);
      carryingBall = null;
      scene.remove(t.mesh);
      hooks.toys.done(t.id);
      place(HOUSE_SIT);
      await settle();
    });
    return true;
  }

  // 小球停下以后：喜欢就跑去叼回来（偶尔不还）；不感兴趣或在闹脾气就不理
  // 一扔出去就跟着球跑，球弹到哪追到哪；球停下后叼起来
  function chaseRun(ball, isFlying) {
    // 球还在飞：跟着跑，但保持一小段距离；每 0.3 秒才换一次目标，不会来回扑
    return new Promise((resolve) => {
      play('Run_F_IP', { fade: 0.2 });
      const t0 = performance.now();
      let target = null;
      let retarget = 0;
      mover = (dt) => {
        if (!isFlying() || performance.now() - t0 > 12000) { mover = null; resolve(); return; }
        retarget -= dt;
        if (!target || retarget <= 0) {
          retarget = 0.3;
          const bx = ball.position.x;
          const bz = ball.position.z;
          const dx = bx - holder.position.x;
          const dz = bz - holder.position.z;
          const d = Math.hypot(dx, dz) || 1;
          const [sx, sz] = freeFloorPoint(bx - (dx / d) * 0.6, bz - (dz / d) * 0.6);
          target = planPath(holder.position, { x: sx, z: sz })[0];
        }
        const dx = target.x - holder.position.x;
        const dz = target.z - holder.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.06) return; // 已经跟到了，等球停
        const turn = angleTo(holder.rotation.y, Math.atan2(dx, dz));
        holder.rotation.y += THREE.MathUtils.clamp(turn, -TURN_SPEED * 1.6 * dt, TURN_SPEED * 1.6 * dt);
        const step = Math.min(dist, 2.1 * dt * (Math.abs(turn) > 1.4 ? 0.35 : 1));
        holder.position.x += (dx / dist) * step;
        holder.position.z += (dz / dist) * step;
      };
    });
  }
  // 球停下以后：在球旁边挑一个固定的叼球位置（先挑自己这一侧，被挡住就绕着球找空位）
  const REACH = 0.3; // 低头时嘴巴离身体中心的距离
  function pickupSpot(ball) {
    const bx = ball.position.x;
    const bz = ball.position.z;
    const prefer = Math.atan2(holder.position.x - bx, holder.position.z - bz);
    for (let i = 0; i < 16; i++) {
      const k = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      const ang = prefer + (k * Math.PI) / 8;
      const x = bx + Math.sin(ang) * REACH;
      const z = bz + Math.cos(ang) * REACH;
      // 再往后一点的“助跑点”也要能站：最后一段直直地走向球，不用原地转身
      const ax = bx + Math.sin(ang) * (REACH + 0.3);
      const az = bz + Math.cos(ang) * (REACH + 0.3);
      if (isFree(x, z)) return { x, z, ax: isFree(ax, az) ? ax : null, az };
    }
    const [x, z] = freeFloorPoint(bx, bz);
    return { x, z };
  }
  async function chaseBall(ball, toy = 'ball', isFlying = () => false) {
    const like = ITEMS[toy]?.like ?? 0.5;
    if (aloof() || Math.random() > like) {
      say(aloof() ? 'aloof' : 'notInterested');
      return false;
    }
    await act(async () => {
      await playSeq(spot.exit);
      if (spot.hop) {
        await turnTo(spot.hop.face);
        await trotTo(...spot.hop.edge);
        await hopTo(...spot.hop.land, 0);
      } else if (spot.inHouse) {
        await trotTo(doorMat.x, doorMat.z);
      }
      pet.setSleeping(false);
      await chaseRun(ball, isFlying);
      const spotNear = pickupSpot(ball);
      // 先跑到助跑点（离得近就跳过），再小跑着正对着球走到嘴巴够得着的地方
      if (spotNear.ax !== null && spotNear.ax !== undefined && Math.hypot(holder.position.x - spotNear.x, holder.position.z - spotNear.z) > 0.35) {
        for (const p of planPath(holder.position, { x: spotNear.ax, z: spotNear.az })) await trotTo(p.x, p.z, { speed: 1.6, clip: 'Run_F_IP' });
      }
      for (const p of planPath(holder.position, spotNear)) await trotTo(p.x, p.z, { speed: 0.8 });
      const tx = ball.position.x;
      const tz = ball.position.z;
      await turnTo(Math.atan2(tx - holder.position.x, tz - holder.position.z), TURN_SPEED);
      await playOnce('EatDrink_start');
      carryingBall = ball;
      carryFrom.copy(ball.position);
      carryT = 0;
      if (toy === 'chick') hooks.squeak?.();
      await playOnce('EatDrink_end');
      effect({ mood: Math.round(15 * like), energy: -8, affection: 2 }, 'play');
      if (Math.random() < (toy === 'bear' ? 0.4 : 0.2)) {
        say(toy === 'bear' ? 'hugToy' : 'keepBall');
        await playSeq(POSE.lie.enter);
        play(POSE.lie.loop);
        await sleep(2600);
        await playSeq(POSE.lie.exit);
      } else {
        say('fetch');
      }
      for (const p of planPath(holder.position, { x: doorMat.x, z: doorMat.z })) await trotTo(p.x, p.z);
      await turnTo(HOUSE_SIT.face);
      // 把球放在脚边，可以直接再扔
      carryingBall = null;
      ball.position.set(holder.position.x - 0.3, 0.05, Math.min(holder.position.z + 0.12, ROOM.hz - 0.12));
      place(HOUSE_SIT);
      await settle();
    });
    return true;
  }

  // 梳毛 / 擦脚：碰到小柴时，它趴下让你弄（闹脾气时会躲开；太脏了只能去洗澡）
  let groomKind = 'comb';
  async function startGroom(kind = 'comb') {
    if (spot?.id === 'groom') return true;
    const s = pet.get();
    if (s.clean < CLEAN.needBath) {
      say('tooDirty');
      return false;
    }
    if (kind === 'wipe' && !s.pawMud && s.clean >= CLEAN.muddy) {
      say('notDirty');
      return false;
    }
    groomKind = kind;
    if (aloof() && Math.random() < 0.6) {
      say('aloof');
      return false;
    }
    await act(async () => {
      await playSeq(spot.exit);
      spot = { id: 'groom', pos: [holder.position.x, surfaceY, holder.position.z], face: holder.rotation.y, ...POSE.lie };
      await settle();
      groomStrokes = 0;
    });
    return true;
  }
  function groomStroke() {
    if (spot?.id !== 'groom') return 0;
    groomStrokes++;
    if (groomKind === 'wipe') { if (groomStrokes === 1 || groomStrokes === 4) say('wipeFlinch'); }
    else if (groomStrokes === 1 || groomStrokes === 8) say('groom'); // 只在开始和梳满的时候说一句
    return groomStrokes;
  }
  async function endGroom() {
    if (spot?.id !== 'groom') return;
    const k = Math.min(1, groomStrokes / 8);
    let done = false;
    if (groomKind === 'wipe') {
      if (groomStrokes >= 6) {
        done = true;
        effect({ clean: CLEAN.wipe, affection: 1 }, 'groom');
        pet.set({ pawMud: false });
        say('wipeDone');
      }
    } else if (k > 0) effect({ clean: Math.round(CLEAN.comb * k), mood: Math.round(5 * k), affection: Math.round(3 * k) }, 'groom');
    await act(async () => {
      await playSeq(spot.exit);
      spot = { ...HOUSE_SIT, pos: [holder.position.x, surfaceY, holder.position.z], face: holder.rotation.y };
      await settle();
    });
    return done;
  }

  async function goSleep() {
    await act(async () => { await travelTo(byId('house')); });
  }

  // —— 深夜：自己回家睡觉；睡着后不能互动，长按叫醒 ——
  let nightLocked = false;
  async function goNightSleep() {
    if (nightLocked) return;
    nightLocked = true;
    say('bedtime', { ms: 4200 });
    await act(async () => { if (spot.id !== 'house') await travelTo(byId('house')); });
  }
  function startNightAsleep() {
    nightLocked = true;
    place(byId('house'));
    settle();
  }
  async function wakeUp() {
    if (!nightLocked) return;
    nightLocked = false;
    say('wokeUp', { ms: 3800 });
    effect({ mood: -10 });
    await act(async () => { await travelTo(HOUSE_SIT); });
  }

  // —— 疯跑：绕着房间狂奔一阵，最后趴下喘气 ——
  const LAP = [[-1.4, 1.25], [0.2, 1.45], [1.3, 1.05], [0.6, -0.55], [-0.35, -0.5], [-0.5, 0.55]];
  async function zoomies(seconds) {
    await act(async () => {
      await playSeq(spot.exit);
      if (spot.hop) {
        await turnTo(spot.hop.face);
        await trotTo(...spot.hop.edge);
        await hopTo(...spot.hop.land, 0);
      } else if (spot.inHouse) {
        await trotTo(doorMat.x, doorMat.z);
      }
      pet.setSleeping(false);
      const end = performance.now() + seconds * 1000;
      let i = Math.floor(Math.random() * LAP.length);
      while (performance.now() < end) {
        const [x, z] = LAP[i % LAP.length];
        for (const p of planPath(holder.position, { x, z })) await trotTo(p.x, p.z, { speed: 2.3, clip: 'Run_F_IP' });
        i++;
        if (Math.random() < 0.15) await playOnce('Jump_Inplace_Full');
      }
      const [fx, fz] = freeFloorPoint(holder.position.x, holder.position.z);
      spot = { id: 'floor', pos: [fx, onRug(fx, fz) ? SURFACE.rug : SURFACE.floor, fz], face: holder.rotation.y, ...POSE.lie, loop: 'Lie_loop_2' };
      place(spot);
      await settle();
      say('zoomEnd');
      effect({ energy: -10, mood: 8 });
    });
  }

  // —— 出门溜达 ——
  let away = false;
  const EXIT = { x: 0.3, z: 1.7 };
  async function leave() {
    await act(async () => {
      await travelTo({ id: 'exit', pos: [EXIT.x, 0, EXIT.z], face: 0, enter: [], loop: 'Trot_F_IP', exit: [] });
      await trotTo(EXIT.x, 2.6);
      holder.visible = false;
      away = true;
      pet.setSleeping(false);
    });
  }
  function startAway() {
    away = true;
    holder.visible = false;
  }
  // 回来：从门口跑进来，身上带着东西，心情不好就躲进狗屋
  async function comeBack({ sad = false, item = null, bath = false, onEnter = null } = {}) {
    await act(async () => {
      away = false;
      holder.visible = true;
      spot = { id: 'outside', pos: [EXIT.x, 0, 2.5], face: Math.PI, enter: [], loop: 'Idle_1', exit: [] };
      place(spot);
      if (item) attachItem(item);
      await trotTo(EXIT.x, 1.4);
      if (bath) {
        // 洗完澡：进门先使劲甩毛
        say('bathBack', { ms: 3600 });
        await rotateBy(0.5, 'Turn_L_IP');
        await rotateBy(-1.0, 'Turn_R_IP');
        await rotateBy(0.5, 'Turn_L_IP');
        await travelTo(HOUSE_SIT);
        return;
      }
      say(sad ? 'backSad' : 'backHome');
      onEnter?.();
      if (pet.get().pawMud) {
        await wanderSteps(4 + Math.floor(Math.random() * 3));
        await travelTo(sad ? byId('house') : HOUSE_SIT);
        return;
      }
      await travelTo(sad ? byId('house') : HOUSE_SIT);
    });
  }
  // 脚上有泥：在屋里没规律地到处走（一路踩脚印）
  async function wanderSteps(n) {
    await playSeq(spot.exit);
    if (spot.hop) {
      await turnTo(spot.hop.face);
      await trotTo(...spot.hop.edge);
      await hopTo(...spot.hop.land, 0);
    } else if (spot.inHouse) {
      await trotTo(doorMat.x, doorMat.z);
    }
    for (let i = 0; i < n; i++) {
      const [x, z] = freeFloorPoint(-2.2 + Math.random() * 4.4, -1.0 + Math.random() * 2.5);
      for (const p of planPath(holder.position, { x, z })) await trotTo(p.x, p.z, { speed: 0.55, clip: 'Walk_F_IP' });
      if (Math.random() < 0.4) { await playOnce('Idle_1'); }
    }
    spot = { id: 'floor', pos: [holder.position.x, 0, holder.position.z], face: holder.rotation.y, enter: [], loop: 'Idle_1', exit: [] };
  }
  async function muddyWander() {
    await act(async () => {
      await wanderSteps(3 + Math.floor(Math.random() * 3));
      await travelTo(HOUSE_SIT);
    });
  }

  // 好几天没来：冲到她面前转圈圈
  async function greet() {
    await act(async () => {
      await travelTo({ id: 'greet', pos: [0.3, 0, 0.9], face: FACE_CAMERA, ...POSE.sit, enter: [], loop: 'Idle_1' });
      say('missYou', { ms: 3600 });
      await rotateBy(Math.PI * 2, 'Trot_F_IP');
      await playOnce('Jump_Inplace_Full');
      await playOnce('Jump_Inplace_Full');
      await playSeq(POSE.sit.enter);
      spot = { ...spot, ...POSE.sit };
      play(spot.loop);
    });
  }

  // —— 带回来的东西：粘在身上（嘴里、头上、脚底、背上、尾巴上）或放在门口 ——
  const BONE_OF = { mouth: 'mouth', head: 'head', paw: 'foot_fL', back: 'Spine_03', tail: 'Tail_05' };
  const OFFSET_OF = { mouth: [0, -0.02, 0.06], head: [0, 0.08, 0], paw: [0, -0.02, 0], back: [0, 0.09, 0], tail: [0, 0.04, 0] };
  const attachments = [];
  function emojiTexture(emoji) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.font = '96px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function attachItem(item) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(item.emoji || '🎁'), depthTest: true }));
    sprite.scale.setScalar(item.where === 'door' ? 0.22 : 0.2);
    sprite.renderOrder = 5;
    sprite.userData = { id: 'item', item };
    let bone = null;
    root.traverse((o) => { if (o.isBone && o.name === BONE_OF[item.where]) bone = o; });
    if (item.where === 'door' || !bone) sprite.position.set(doorMat.x + 0.3, 0.09, doorMat.z + 0.15);
    scene.add(sprite);
    attachments.push({ sprite, bone, offset: new THREE.Vector3(...(OFFSET_OF[item.where] || [0, 0, 0])) });
    return sprite;
  }
  function detachItem(sprite) {
    const i = attachments.findIndex((a) => a.sprite === sprite);
    if (i >= 0) attachments.splice(i, 1);
    return sprite;
  }
  const tmpV = new THREE.Vector3();
  // 往镜头方向挪一点，免得被小柴的脑袋 / 身体挡住
  const TOWARD_CAMERA = new THREE.Vector3(1, 1.45, 1).normalize().multiplyScalar(0.16);

  // 状态低的时候自己去做对应的事；平时偶尔换个地方待着
  async function autonomy() {
    if (busy || dragging || away || nightLocked) return;
    const s = pet.get();
    if (s.fullness < 30 && spot.id !== 'food') {
      say('hungry');
      return act(async () => { await travelTo({ ...byId('food'), ...POSE.sit, face: 0 }); });
    }
    if (s.energy < 25 && !spot.sleeping) {
      say('tired');
      return act(async () => { await travelTo(byId('house')); });
    }
    if ((s.pawMud || s.clean < CLEAN.needBath) && Math.random() < 0.6) return muddyWander();
    if (s.clean < 30 && Math.random() < 0.5) return say('itchy');
    if (s.mood < 30 && Math.random() < 0.5) return say('bored');
    if (s.mood > 30 && s.energy > 40 && Math.random() < 0.15 && (await playWithToy())) return;
    if (Math.random() < 0.35) {
      const choices = SPOTS.filter((x) => x.id !== spot.id && (s.energy > 50 || x.sleeping || x.id === 'rug'));
      return act(async () => { await travelTo(pick(choices)); });
    }
  }

  // 第一次出现：按状态挑一个合适的位置
  const forced = new URLSearchParams(location.search).get('spot');
  const s0 = pet.get();
  let first = byId(forced);
  if (!first) {
    if (s0.energy < 30) first = byId('house');
    else if (s0.fullness < 30) first = { ...byId('food'), ...POSE.sit };
    else first = pick(SPOTS);
  }
  place(first);
  settle();

  const headPos = new THREE.Vector3();
  const fwd = new THREE.Vector3();

  return {
    object: holder,
    hitbox,
    fur,
    get spot() { return spot; },
    get clip() { return current?.getClip().name; },
    get busy() { return busy; },
    get dragging() { return dragging; },
    get away() { return away; },
    get nightLocked() { return nightLocked; },
    get itemSprites() { return attachments.map((a) => a.sprite); },
    aloof,
    pokeSimple, poke, goHome, feed, chew, playWithToy, chaseBall, startGroom, groomStroke, endGroom, goSleep, autonomy,
    goNightSleep, startNightAsleep, wakeUp, zoomies, leave, startAway, comeBack, greet,
    attachItem, detachItem, muddyWander, clearPrints: () => prints.clear(),
    wipePrints: (x, z, r) => prints.wipe(x, z, r),
    get printCount() { return prints.count; },
    startDrag, dragTo, drop,
    houseView() { return new THREE.Vector3(HOUSE.x - 0.15, 0.35, HOUSE.z + 0.75); },
    update(dt) {
      mixer.update(dt);
      if (mover) mover(dt);
      const want = liftFor();
      lift += (want - lift) * Math.min(1, dt * 12);
      carryLift += (carryTarget - carryLift) * Math.min(1, dt * 10);
      holder.position.y = surfaceY + lift + carryLift;
      holder.userData.anchor.set(holder.position.x, holder.position.y + 0.8, holder.position.z);
      if (carryingBall && headBone) {
        headBone.getWorldPosition(headPos);
        fwd.set(Math.sin(holder.rotation.y), 0, Math.cos(holder.rotation.y));
        headPos.addScaledVector(fwd, 0.14);
        headPos.y -= 0.07;
        carryT = Math.min(1, carryT + dt / 0.25);
        carryingBall.position.lerpVectors(carryFrom, headPos, THREE.MathUtils.smoothstep(carryT, 0, 1));
      }
      for (const a of attachments) {
        if (!a.bone) continue;
        a.bone.getWorldPosition(tmpV);
        a.sprite.position.copy(tmpV).add(a.offset).add(TOWARD_CAMERA);
        a.sprite.visible = holder.visible;
      }
      // 脏的样子只看清洁度：50 以上干净，越低越脏；脚上有泥（或脏到要洗澡）就踩脚印
      const s = pet.get();
      const c = s.clean;
      const mud = c >= CLEAN.muddy ? 0
        : c >= 30 ? ((CLEAN.muddy - c) / (CLEAN.muddy - 30)) * 0.35
        : c >= CLEAN.needBath ? 0.35 + ((30 - c) / (30 - CLEAN.needBath)) * 0.25
        : 0.6 + ((CLEAN.needBath - c) / CLEAN.needBath) * 0.4;
      mudUniforms.uMud.value += (Math.max(mud, s.pawMud ? 0.3 : 0) - mudUniforms.uMud.value) * Math.min(1, dt * 2);
      mudUniforms.uGroundY.value = surfaceY;
      prints.step(holder.position, holder.rotation.y, (s.pawMud || c < CLEAN.needBath) && holder.visible, surfaceY < 0.05 && !dragging);
      prints.update();
    },
  };
}
