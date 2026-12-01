// 小狗：加载加密的模型，随机待在房间某处，做对应动作；点小房子时跑回家
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadAsset, loadImageBitmap } from './assets.js';
import { makeBone, SURFACE, HOUSE, LAYOUT, houseDoor } from './room.js';

const SCALE = 2.0;
const TROT_SPEED = 0.85; // 米/秒
const TURN_SPEED = 5;    // 弧度/秒

const door = houseDoor(0.16);
const doorMat = houseDoor(-0.5);

// 小狗可能待的位置。enter/exit 是进出这个姿势的动作，react 是被戳时的反应
export const SPOTS = [
  {
    id: 'house', name: '在小房子门口睡觉', pos: [door.x, SURFACE.houseFloor, door.z], face: door.face,
    enter: ['Lie_start', 'Lie_Sleep_start'], loop: 'Lie_Sleep_loop', exit: ['Lie_Sleep_end', 'Lie_end'],
    react: ['Lie_Sleep_end', 'Lie_loop_2', 'Lie_Sleep_start'], // 在门洞里不站起来，免得撞到门框
  },
  {
    id: 'bed', name: '趴在床上', pos: [-1.35, SURFACE.duvet, -0.3], face: 0.5, enter: ['Lie_start'], loop: 'Lie_loop_1', exit: ['Lie_end'],
    hop: { face: Math.PI / 2, edge: [-0.9, -0.3], land: [-0.35, -0.4] },
  },
  {
    id: 'seat', name: '在窗边坐垫上睡觉', pos: [LAYOUT.seat.x, SURFACE.seat, -1.53], face: Math.PI / 2,
    enter: ['Lie_start', 'Lie_Sleep_start'], loop: 'Lie_Sleep_loop', exit: ['Lie_Sleep_end', 'Lie_end'],
    react: ['Lie_Sleep_end', 'Lie_loop_2', 'Lie_Sleep_start'],
    hop: { face: 0, edge: [LAYOUT.seat.x, -1.5], land: [LAYOUT.seat.x, -0.95] },
  },
  { id: 'bone', name: '在地毯上啃骨头', pos: [-0.95, SURFACE.rug, 0.85], face: 1.2, enter: ['EatDrink_start'], loop: 'Eat_loop', exit: ['EatDrink_end'], bone: true },
  { id: 'rug', name: '坐在地毯上', pos: [-0.2, SURFACE.rug, 1.05], face: 0.75, enter: ['Sitting_start'], loop: 'Sitting_loop_1', exit: ['Sitting_end'] },
  { id: 'water', name: '在碗边喝水', pos: [LAYOUT.bowls.water[0], SURFACE.floor, LAYOUT.bowls.water[1] - 0.45], face: 0, enter: ['EatDrink_start'], loop: 'Drink_loop', exit: ['EatDrink_end'] },
  { id: 'food', name: '在碗边吃饭', pos: [LAYOUT.bowls.food[0], SURFACE.floor, LAYOUT.bowls.food[1] - 0.45], face: 0, enter: ['EatDrink_start'], loop: 'Eat_loop', exit: ['EatDrink_end'] },
];
const HOUSE_SIT = {
  id: 'houseSit', name: '坐在家门口', pos: [doorMat.x, SURFACE.floor, doorMat.z], face: doorMat.face,
  enter: ['Sitting_start'], loop: 'Sitting_loop_1', exit: ['Sitting_end'],
};
const STAND_REACTIONS = [
  ['Jump_Inplace_Full'],
  ['Idle_5_start', 'Idle_5_loop', 'Idle_5_end'],
  ['Crouch_Idle_start', 'Crouch_Idle_loop', 'Crouch_Idle_end'],
];

// 走路时要绕开的家具（圆形近似）
const OBSTACLES = [
  { x: HOUSE.x, z: HOUSE.z, r: 0.7 },
  { x: LAYOUT.cabinet.x, z: LAYOUT.cabinet.z, r: 0.5 },
  { x: LAYOUT.tree.x, z: LAYOUT.tree.z, r: 0.38 },
  { x: LAYOUT.desk.x - 0.45, z: -0.9, r: 0.38 },
  { x: LAYOUT.desk.x + 0.45, z: -0.9, r: 0.38 },
  { x: LAYOUT.seat.x, z: -1.55, r: 0.45 },
];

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

export async function loadDog(scene) {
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
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = material;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  const holder = new THREE.Group();
  holder.add(root);
  holder.userData = { id: 'dog', label: '小狗', anchor: new THREE.Vector3() };

  // 看不见的点击区：比小狗身体大一圈，手指更容易点中
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 1.15), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 0.3;
  holder.add(hitbox);
  scene.add(holder);

  const bone = makeBone();
  bone.visible = false;
  scene.add(bone);

  const mixer = new THREE.AnimationMixer(root);
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
  const used = new Set();
  let current = null;
  let spot = null;
  let busy = false;
  let surfaceY = 0;
  let lift = 0;
  let mover = null; // 走路时每帧调用

  function play(name, { once = false, fade = 0.3 } = {}) {
    const clip = clips[name];
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    used.add(action);
    action.reset();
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

  async function playSeq(names) {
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
      const f = Math.min(curve.length - 1, a.time * offsets.fps);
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
  }

  // 戳一下
  async function poke() {
    if (busy) return;
    busy = true;
    if (spot.react) {
      await playSeq(spot.react);
    } else {
      await playSeq(spot.exit);
      await playSeq(STAND_REACTIONS[Math.floor(Math.random() * STAND_REACTIONS.length)]);
      await playSeq(spot.enter);
    }
    play(spot.loop);
    busy = false;
  }

  // 走到某一点（地面上）
  function trotTo(x, z) {
    return new Promise((resolve) => {
      play('Trot_F_IP', { fade: 0.25 });
      mover = (dt) => {
        const dx = x - holder.position.x;
        const dz = z - holder.position.z;
        const dist = Math.hypot(dx, dz);
        const want = Math.atan2(dx, dz);
        const turn = angleTo(holder.rotation.y, want);
        holder.rotation.y += THREE.MathUtils.clamp(turn, -TURN_SPEED * dt, TURN_SPEED * dt);
        const step = Math.min(dist, TROT_SPEED * dt * (Math.abs(turn) > 1.2 ? 0.3 : 1));
        if (dist > 1e-3) {
          holder.position.x += (dx / dist) * step;
          holder.position.z += (dz / dist) * step;
        }
        if (dist < 0.02) { mover = null; resolve(); }
      };
    });
  }

  function turnTo(face) {
    return new Promise((resolve) => {
      mover = (dt) => {
        const turn = angleTo(holder.rotation.y, face);
        holder.rotation.y += THREE.MathUtils.clamp(turn, -TURN_SPEED * 0.6 * dt, TURN_SPEED * 0.6 * dt);
        if (Math.abs(turn) < 0.03) { mover = null; resolve(); }
      };
    });
  }

  // 从床上跳下来
  function hopDown(x, z) {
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
        surfaceY = fromY * (1 - k);
        if (t >= dur) { mover = null; surfaceY = 0; resolve(); }
      };
    });
  }

  // 点小房子：小狗跑回家门口坐好
  async function goHome() {
    if (spot.id === 'houseSit') return;
    if (busy) await new Promise((r) => { const iv = setInterval(() => { if (!busy) { clearInterval(iv); r(); } }, 100); });
    busy = true;
    bone.visible = false;
    await playSeq(spot.exit);
    if (spot.hop) {
      await turnTo(spot.hop.face);
      await trotTo(...spot.hop.edge);
      await hopDown(...spot.hop.land);
    } else if (spot.id === 'house') {
      // 从门洞里走出来
      await trotTo(doorMat.x, doorMat.z);
    }
    for (const p of planPath(holder.position, { x: doorMat.x, z: doorMat.z })) await trotTo(p.x, p.z);
    await turnTo(HOUSE_SIT.face);
    place(HOUSE_SIT);
    await settle();
    busy = false;
  }

  const forced = new URLSearchParams(location.search).get('spot');
  place(SPOTS.find((s) => s.id === forced) || SPOTS[Math.floor(Math.random() * SPOTS.length)]);
  settle();

  return {
    object: holder,
    hitbox,
    get spot() { return spot; },
    get clip() { return current?.getClip().name; },
    get busy() { return busy; },
    poke,
    goHome,
    update(dt) {
      mixer.update(dt);
      if (mover) mover(dt);
      const want = liftFor();
      lift += (want - lift) * Math.min(1, dt * 12);
      holder.position.y = surfaceY + lift;
      holder.userData.anchor.set(holder.position.x, holder.position.y + 0.75, holder.position.z);
    },
  };
}
