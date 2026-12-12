// 脏的样子：身上的泥点（越脏越多、越深）+ 走过地板留下的泥爪印
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOM } from './room.js';

const PRINTS_KEY = 'qxx-prints-v1';
const PRINT_LIFE = 48 * 3600 * 1000; // 不用拖把擦的话，两天后消失（最后半天慢慢变淡）
const FADE = 12 * 3600 * 1000;
const MAX_PRINTS = 160;

export const mudUniforms = {
  uMud: { value: 0 },      // 0 干净 → 1 很脏
  uGroundY: { value: 0 },  // 小狗脚下的高度（泥巴主要在腿和肚子）
  uMudNoise: { value: null },
};

function mudNoise() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const r = 3 + Math.random() * 9;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
mudUniforms.uMudNoise.value = mudNoise();

// 给小狗的材质加上“泥巴”效果（身体和毛发都用）
export function addMud(material) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.(shader, renderer);
    Object.assign(shader.uniforms, mudUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vMudY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMudY = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uMud;\nuniform float uGroundY;\nuniform sampler2D uMudNoise;\nvarying float vMudY;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (uMud > 0.001) {
          float low = smoothstep(0.32, 0.04, vMudY - uGroundY);          // 越靠近地面越脏（爪子、腿、肚子）
          float spots = texture2D(uMudNoise, vMapUv * 5.0).r;             // 身上零星的泥点
          float amount = clamp(low * uMud * 1.1 + spots * uMud * 0.55 * step(0.45, spots), 0.0, 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.22, 0.15), amount);
        }`);
  };
  const key = material.customProgramCacheKey?.() ?? '';
  material.customProgramCacheKey = () => key + '|mud';
  material.needsUpdate = true;
}

// —— 泥爪印 ——
export function createPrints(scene) {
  // 掌垫 + 四个脚趾合成一个形状，脚印多了也不卡
  const geo = mergeGeometries([
    new THREE.CircleGeometry(0.035, 12).rotateX(-Math.PI / 2),
    ...[[-0.03, 0.04], [-0.01, 0.055], [0.01, 0.055], [0.03, 0.04]].map(([x, z]) => new THREE.CircleGeometry(0.013, 8).rotateX(-Math.PI / 2).translate(x, 0, z)),
  ]);
  const prints = [];
  let lastPos = null;
  let side = 1;

  function drop(i) {
    const [old] = prints.splice(i, 1);
    scene.remove(old);
    old.userData.mat.dispose();
  }
  function makePrint(x, z, rot, born) {
    if (Math.abs(x) > ROOM.hx - 0.05 || Math.abs(z) > ROOM.hz - 0.05) return; // 从外面走回来时，房间外不留脚印
    const m = new THREE.MeshBasicMaterial({ color: '#4a3524', transparent: true, opacity: 0.55, depthWrite: false });
    const g = new THREE.Mesh(geo, m);
    g.position.set(x, 0.004, z);
    g.rotation.y = rot;
    g.userData = { born, mat: m };
    scene.add(g);
    prints.push(g);
    while (prints.length > MAX_PRINTS) drop(0);
  }

  function save() {
    try {
      localStorage.setItem(PRINTS_KEY, JSON.stringify(prints.map((p) => [+p.position.x.toFixed(2), +p.position.z.toFixed(2), +p.rotation.y.toFixed(2), p.userData.born])));
    } catch {}
  }
  try {
    const saved = JSON.parse(localStorage.getItem(PRINTS_KEY) || '[]');
    const now = Date.now();
    for (const [x, z, r, born] of saved) if (now - born < PRINT_LIFE) makePrint(x, z, r, born);
  } catch {}

  return {
    // 小狗在地板上走、而且脚是脏的时候，每走一小步留一个爪印
    step(pos, heading, muddy, onFloor) {
      if (!muddy || !onFloor) { lastPos = null; return; }
      if (!lastPos) { lastPos = pos.clone(); return; }
      if (pos.distanceTo(lastPos) < 0.2) return;
      lastPos.copy(pos);
      side = -side;
      const off = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading)).multiplyScalar(0.06 * side);
      makePrint(pos.x + off.x, pos.z + off.z, heading, Date.now());
      save(); // 每踩一个就存，走到一半刷新也不会丢
    },
    // 随时间变淡
    update() {
      const now = Date.now();
      let gone = false;
      for (let i = prints.length - 1; i >= 0; i--) {
        const left = PRINT_LIFE - (now - prints[i].userData.born);
        if (left <= 0) { drop(i); gone = true; continue; }
        prints[i].userData.mat.opacity = 0.55 * Math.min(1, left / FADE);
      }
      if (gone) save();
    },
    get count() { return prints.length; },
    // 拖把擦掉一小片；返回擦掉了几个
    wipe(x, z, r) {
      let n = 0;
      for (let i = prints.length - 1; i >= 0; i--) {
        if (Math.hypot(prints[i].position.x - x, prints[i].position.z - z) < r) { drop(i); n++; }
      }
      if (n) save();
      return n;
    },
    clear() {
      while (prints.length) drop(0);
      save();
    },
  };
}
