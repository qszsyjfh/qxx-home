// 脏的样子：身上的泥点（越脏越多、越深）+ 走过地板留下的泥爪印
import * as THREE from 'three';

const PRINTS_KEY = 'qxx-prints-v1';
const PRINT_LIFE = 24 * 3600 * 1000; // 一天后慢慢淡掉
const MAX_PRINTS = 90;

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
  const geo = new THREE.CircleGeometry(0.035, 12);
  geo.rotateX(-Math.PI / 2);
  const toes = new THREE.CircleGeometry(0.013, 8);
  toes.rotateX(-Math.PI / 2);
  const prints = [];
  let lastPos = null;
  let side = 1;

  function makePrint(x, z, rot, born) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: '#4a3524', transparent: true, opacity: 0.55, depthWrite: false });
    const pad = new THREE.Mesh(geo, m);
    g.add(pad);
    for (const [tx, tz] of [[-0.03, 0.04], [-0.01, 0.055], [0.01, 0.055], [0.03, 0.04]]) {
      const t = new THREE.Mesh(toes, m);
      t.position.set(tx, 0, tz);
      g.add(t);
    }
    g.position.set(x, 0.004, z);
    g.rotation.y = rot;
    g.userData = { born, mat: m };
    scene.add(g);
    prints.push(g);
    while (prints.length > MAX_PRINTS) {
      const old = prints.shift();
      scene.remove(old);
    }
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

  let saveTimer = 0;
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
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 1500);
    },
    // 随时间变淡
    update() {
      const now = Date.now();
      for (const p of prints) p.userData.mat.opacity = 0.55 * Math.max(0, 1 - (now - p.userData.born) / PRINT_LIFE);
    },
    clear() {
      prints.forEach((p) => scene.remove(p));
      prints.length = 0;
      save();
    },
  };
}
