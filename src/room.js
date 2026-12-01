// 卧室：等距斜角的小房间，柔和 3D 风格
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const ROOM = { half: 1.6, height: 2.8 };

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...opts }));
  return mats.get(key);
}

function box(w, h, d, color, pos, opts = {}) {
  const r = Math.min(opts.r ?? 0.03, w / 2, h / 2, d / 2);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat(color, opts.mat));
  m.position.set(...pos);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = true;
  return m;
}

function cyl(rTop, rBottom, h, color, pos, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 32), mat(color, opts.mat));
  m.position.set(...pos);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = true;
  return m;
}

function group(id, label, anchor, ...children) {
  const g = new THREE.Group();
  g.userData = { id, label, anchor: new THREE.Vector3(...anchor) };
  children.forEach((c) => g.add(c));
  return g;
}

export function buildRoom(scene) {
  const S = ROOM.half;
  const H = ROOM.height;
  const interactives = [];
  const add = (g) => { scene.add(g); interactives.push(g); return g; };

  // 地板、地毯、墙
  scene.add(box(2 * S, 0.1, 2 * S, '#6e4d3b', [0, -0.05, 0], { r: 0.02, cast: false }));
  for (let i = -3; i <= 3; i++) {
    const line = box(0.006, 0.002, 2 * S, '#5e4031', [i * 0.45, 0.001, 0], { r: 0.001, cast: false });
    scene.add(line);
  }
  const rug = cyl(0.85, 0.85, 0.02, '#9c6b63', [0.35, 0.01, 0.35], { cast: false });
  rug.scale.z = 0.75;
  scene.add(rug);
  scene.add(box(0.1, H, 2 * S + 0.1, '#d8c0a6', [-S - 0.05, H / 2, 0.05], { r: 0.02, cast: false }));
  scene.add(box(2 * S, H, 0.1, '#cfb69b', [0, H / 2, -S - 0.05], { r: 0.02, cast: false }));
  scene.add(box(0.04, 0.1, 2 * S, '#8a6a52', [-S + 0.02, 0.05, 0], { r: 0.01, cast: false }));
  scene.add(box(2 * S, 0.1, 0.04, '#8a6a52', [0, 0.05, -S + 0.02], { r: 0.01, cast: false }));

  // 窗户（夜空、月亮、星星）
  const win = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.76), new THREE.MeshBasicMaterial({ color: '#17213a' }));
  sky.position.set(0.9, 1.6, -S + 0.005);
  win.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.09, 32), new THREE.MeshBasicMaterial({ color: '#f3e6c4' }));
  moon.position.set(1.12, 1.8, -S + 0.01);
  const bite = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), new THREE.MeshBasicMaterial({ color: '#17213a' }));
  bite.position.set(1.16, 1.83, -S + 0.012);
  win.add(moon, bite);
  const stars = [];
  for (const [x, y, s] of [[0.62, 1.86, 0.012], [0.78, 1.7, 0.009], [0.98, 1.92, 0.01], [0.7, 1.42, 0.008], [1.2, 1.45, 0.011], [0.88, 1.32, 0.007]]) {
    const st = new THREE.Mesh(new THREE.CircleGeometry(s, 8), new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true }));
    st.position.set(x, y, -S + 0.01);
    st.userData.phase = Math.random() * Math.PI * 2;
    stars.push(st);
    win.add(st);
  }
  for (const [w, h, x, y] of [[0.96, 0.05, 0.9, 1.995], [0.96, 0.05, 0.9, 1.205], [0.05, 0.84, 0.445, 1.6], [0.05, 0.84, 1.355, 1.6], [0.03, 0.76, 0.9, 1.6], [0.86, 0.03, 0.9, 1.6]]) {
    win.add(box(w, h, 0.05, '#f1e6d8', [x, y, -S + 0.02], { r: 0.01, cast: false }));
  }
  win.add(box(0.22, 1.0, 0.04, '#7d5566', [0.3, 1.55, -S + 0.06], { r: 0.02 }));
  win.add(box(0.22, 1.0, 0.04, '#7d5566', [1.5, 1.55, -S + 0.06], { r: 0.02 }));
  scene.add(win);
  const moonLight = new THREE.DirectionalLight('#7f95c9', 0.35);
  moonLight.position.set(1.0, 2.6, -3.5);
  moonLight.target.position.set(0, 0, 0.6);
  scene.add(moonLight, moonLight.target);

  // 书桌 + 电脑
  const desk = [
    box(1.1, 0.05, 0.55, '#8b6447', [0.9, 0.72, -1.3]),
    ...[[0.4, -1.08], [1.4, -1.08], [0.4, -1.52], [1.4, -1.52]].map(([x, z]) => box(0.05, 0.7, 0.05, '#77553c', [x, 0.35, z], { r: 0.01 })),
  ];
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.26), new THREE.MeshStandardMaterial({ color: '#1e2a3d', emissive: '#304a6e', emissiveIntensity: 0.45 }));
  screen.position.set(0.82, 1.0, -1.43);
  add(group('computer', '电脑', [0.82, 1.2, -1.45],
    ...desk,
    box(0.5, 0.32, 0.03, '#2b2b30', [0.82, 1.0, -1.45], { r: 0.015 }),
    screen,
    box(0.04, 0.12, 0.04, '#2b2b30', [0.82, 0.8, -1.46], { r: 0.01 }),
    box(0.16, 0.012, 0.1, '#2b2b30', [0.82, 0.75, -1.46], { r: 0.005 }),
    box(0.36, 0.015, 0.12, '#e7ddd0', [0.82, 0.755, -1.2], { r: 0.006 }),
  ));

  // 台灯（点一下开关）
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#f2d3a4', emissive: '#ffb966', emissiveIntensity: 0.8, roughness: 0.8 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.13, 32, 1, true), shadeMat);
  shade.position.set(1.32, 1.06, -1.38);
  const lampLight = new THREE.PointLight('#ffb56e', 3.2, 7, 1.6);
  lampLight.position.set(1.3, 1.02, -1.25);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.radius = 6;
  lampLight.shadow.bias = -0.002;
  add(group('lamp', '台灯', [1.32, 1.2, -1.38],
    cyl(0.07, 0.08, 0.03, '#5b4433', [1.32, 0.76, -1.38]),
    cyl(0.012, 0.012, 0.28, '#5b4433', [1.32, 0.9, -1.38]),
    shade, lampLight,
  ));

  // 床头柜 + 收音机
  scene.add(box(0.42, 0.5, 0.4, '#8b6447', [-0.22, 0.25, -1.36]));
  scene.add(box(0.36, 0.008, 0.004, '#5e4031', [-0.22, 0.32, -1.155], { r: 0.002, cast: false }));
  const grille = cyl(0.055, 0.055, 0.01, '#5a3d2b', [-0.29, 0.6, -1.3]);
  grille.rotation.x = Math.PI / 2;
  const antenna = cyl(0.005, 0.005, 0.3, '#c9b8a3', [-0.1, 0.8, -1.4]);
  antenna.rotation.z = -0.5;
  add(group('radio', '收音机', [-0.22, 0.78, -1.36],
    box(0.32, 0.18, 0.12, '#b07a52', [-0.22, 0.59, -1.36], { r: 0.03 }),
    grille,
    cyl(0.018, 0.018, 0.02, '#e9d8bf', [-0.12, 0.62, -1.3]),
    antenna,
  ));

  // 床 + 枕头
  const pillow = box(0.66, 0.13, 0.36, '#f5ece3', [-1.05, 0.55, -1.3], { r: 0.06 });
  scene.add(
    box(1.12, 0.28, 2.0, '#7a5845', [-1.05, 0.14, -0.6]),
    box(1.12, 0.85, 0.08, '#7a5845', [-1.05, 0.43, -1.58], { r: 0.04 }),
    box(1.04, 0.16, 1.92, '#efe4d8', [-1.05, 0.36, -0.6], { r: 0.06 }),
    box(1.08, 0.07, 1.25, '#b58a9b', [-1.05, 0.46, -0.22], { r: 0.035 }),
  );
  add(group('pillow', '枕头', [-1.05, 0.72, -1.3], pillow));

  // 储物柜（商店）
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshStandardMaterial({ color: '#f0c46b', emissive: '#c98a2b', emissiveIntensity: 0.4 }));
  star.position.set(-1.35, 0.85, 1.05);
  add(group('shop', '小柜子', [-1.35, 1.0, 1.05],
    box(0.45, 0.75, 0.75, '#8a6a50', [-1.35, 0.375, 1.05]),
    box(0.01, 0.3, 0.66, '#9c7a5e', [-1.12, 0.55, 1.05], { r: 0.005 }),
    box(0.01, 0.3, 0.66, '#9c7a5e', [-1.12, 0.2, 1.05], { r: 0.005 }),
    cyl(0.02, 0.02, 0.02, '#e7c48a', [-1.11, 0.55, 1.05]),
    cyl(0.02, 0.02, 0.02, '#e7c48a', [-1.11, 0.2, 1.05]),
    star,
  ));

  // 墙上的留言板
  const notes = [['#f3e0a8', 0.75, 1.62, 0.12], ['#f0c4c0', 1.05, 1.55, -0.08], ['#cfe0c4', 0.85, 1.35, 0.05], ['#e9e2f2', 1.12, 1.33, 0.1]]
    .map(([c, z, y, rot]) => {
      const n = box(0.008, 0.15, 0.15, c, [-S + 0.046, y, z], { r: 0.003, cast: false });
      n.rotation.x = rot;
      return n;
    });
  add(group('board', '留言板', [-S + 0.05, 1.82, 0.92],
    box(0.04, 0.6, 0.78, '#a98257', [-S + 0.02, 1.48, 0.92], { r: 0.015, cast: false }),
    ...notes,
  ));

  // 狗窝 + 狗碗
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 16, 40), mat('#8a5f45'));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0.3, 0.08, 0.75);
  ring.castShadow = true; ring.receiveShadow = true;
  add(group('dogbed', '狗窝', [0.3, 0.35, 0.75],
    ring,
    cyl(0.3, 0.3, 0.06, '#d9b892', [0.3, 0.04, 0.75]),
  ));
  scene.add(
    cyl(0.1, 0.08, 0.06, '#c9796a', [0.95, 0.03, 1.15]),
    cyl(0.08, 0.08, 0.01, '#7a4b30', [0.95, 0.06, 1.15], { cast: false }),
  );

  // 环境光：整体暗、暖
  scene.add(new THREE.HemisphereLight('#ffd9b0', '#3a281e', 0.85));
  const fill = new THREE.PointLight('#ffc79a', 1.4, 6, 1.5);
  fill.position.set(0.4, 2.3, 1.0);
  scene.add(fill);

  return { interactives, lampLight, shadeMat, stars };
}

// 啃骨头时放在地上的骨头
export function makeBone() {
  const g = new THREE.Group();
  const m = mat('#f2ead9');
  const shaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.12, 4, 12), m);
  shaft.rotation.z = Math.PI / 2;
  g.add(shaft);
  for (const x of [-0.075, 0.075]) for (const z of [-0.018, 0.018]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), m);
    knob.position.set(x, 0, z);
    g.add(knob);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
