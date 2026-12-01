// 小狗：加载加密的模型，随机待在房间某处，做对应动作
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadAsset, loadImageBitmap } from './assets.js';
import { makeBone } from './room.js';

const SCALE = 2.0;

// 小狗可能出现的位置：pos 是脚下位置，face 是朝向（弧度），enter→loop 是动作序列
export const SPOTS = [
  { id: 'dogbed', name: '在狗窝里睡觉', pos: [0.3, 0.07, 0.75], face: -0.6, enter: 'Lie_Sleep_start', loop: 'Lie_Sleep_loop', wake: 'Lie_Sleep_end' },
  { id: 'bed', name: '趴在床上', pos: [-1.05, 0.5, -0.35], face: 0.4, enter: 'Lie_start', loop: 'Lie_loop_1', wake: 'Lie_end' },
  { id: 'bone', name: '在地上啃骨头', pos: [0.75, 0, 0.1], face: 0.9, enter: 'EatDrink_start', loop: 'Eat_loop', wake: 'EatDrink_end', bone: true },
  { id: 'rug', name: '坐在地毯上', pos: [0.2, 0.02, -0.2], face: 0.75, enter: 'Sitting_start', loop: 'Sitting_loop_1', wake: 'Sitting_end' },
  { id: 'bowl', name: '在碗边喝水', pos: [0.95, 0, 0.78], face: 0.0, enter: 'EatDrink_start', loop: 'Drink_loop', wake: 'EatDrink_end' },
];

async function texture(name, srgb) {
  const t = new THREE.Texture(await loadImageBitmap(name));
  t.flipY = false;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export async function loadDog(scene) {
  const [buf, map, normalMap, roughnessMap, aoMap] = await Promise.all([
    loadAsset('puppy.glb'),
    texture('albedo.webp', true),
    texture('normal.webp'),
    texture('roughness.webp'),
    texture('ao.webp'),
  ]);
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
  scene.add(holder);

  const bone = makeBone();
  bone.visible = false;
  scene.add(bone);

  const mixer = new THREE.AnimationMixer(root);
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
  let current = null;
  let spot = null;
  let busy = false;

  function play(name, { once = false, fade = 0.35 } = {}) {
    const clip = clips[name];
    if (!clip) return null;
    const action = mixer.clipAction(clip);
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

  async function settle() {
    await playOnce(spot.enter);
    play(spot.loop);
  }

  function goTo(s) {
    spot = s;
    holder.position.set(...s.pos);
    holder.rotation.y = s.face;
    holder.userData.anchor.set(s.pos[0], s.pos[1] + 0.7, s.pos[2]);
    bone.visible = !!s.bone;
    if (s.bone) {
      const ahead = new THREE.Vector3(Math.sin(s.face), 0, Math.cos(s.face)).multiplyScalar(0.32);
      bone.position.set(s.pos[0] + ahead.x, 0.03, s.pos[2] + ahead.z);
      bone.rotation.y = s.face + 0.4;
    }
    settle();
  }

  // 戳一下：先起身做个反应，再回到原来的动作
  async function poke() {
    if (busy) return;
    busy = true;
    await playOnce(spot.wake);
    await playOnce(Math.random() < 0.5 ? 'Jump_Inplace_Full' : 'Idle_5_start');
    if (current && current.getClip().name === 'Idle_5_start') await playOnce('Idle_5_end');
    await settle();
    busy = false;
  }

  const forced = new URLSearchParams(location.search).get('spot');
  goTo(SPOTS.find((s) => s.id === forced) || SPOTS[Math.floor(Math.random() * SPOTS.length)]);

  return {
    object: holder,
    get spot() { return spot; },
    get clip() { return current?.getClip().name; },
    poke,
    update(dt) { mixer.update(dt); },
  };
}
