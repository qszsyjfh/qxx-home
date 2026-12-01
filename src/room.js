// 卧室：等距斜角的长方形主卧，柔和 3D 风格，有白天/晚上两种模式
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// 房间：x 方向 4.4 米，z 方向 3.6 米
export const ROOM = { hx: 2.2, hz: 1.8, height: 3.0 };

// 各种表面的高度（小狗站/趴在上面时用）
export const SURFACE = { floor: 0, rug: 0.02, duvet: 0.53, houseFloor: 0.05 };

// 布艺小房子窝：在房间右前方，门朝 +z
export const HOUSE = { x: 1.5, z: 0.55, rot: 0, w: 0.92, d: 0.92, h: 0.62, doorW: 0.5, doorH: 0.54 };

// 配色：她喜欢深色（黑、蓝），他喜欢浅蓝、浅粉
const C = {
  floor: '#7a573f', floorLine: '#6a4a35', wallL: '#e4d6c6', wallB: '#dccdbb', trim: '#9a7a62',
  wood: '#8b6447', woodDark: '#3b2a22',
  duvet: '#26324a', sheet: '#1c1e26', pillowBlue: '#bcd8ee', pillowPink: '#f2c9d4',
  rug: '#3e4a66', babyBlue: '#a7cdea', lightPink: '#f2c9d4', cream: '#f3ead9',
};

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...opts }));
  return mats.get(key);
}

function shadowed(m, cast = true) {
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function box(w, h, d, color, pos, opts = {}) {
  const r = Math.min(opts.r ?? 0.03, w / 2, h / 2, d / 2);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat(color, opts.mat));
  m.position.set(...pos);
  return shadowed(m, opts.cast ?? true);
}

function cyl(rTop, rBottom, h, color, pos, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg ?? 32), mat(color, opts.mat));
  m.position.set(...pos);
  return shadowed(m, opts.cast ?? true);
}

function ball(r, color, pos, scale) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(color));
  m.position.set(...pos);
  if (scale) m.scale.set(...scale);
  return shadowed(m);
}

function group(id, label, anchor, ...children) {
  const g = new THREE.Group();
  g.userData = { id, label, anchor: new THREE.Vector3(...anchor) };
  children.forEach((c) => g.add(c));
  return g;
}

// —— 玩偶 ——
// 坐着的白色兔子玩偶，耳朵竖起来
function bunnyPlush() {
  const g = new THREE.Group();
  const white = '#f7f4ef';
  g.add(
    ball(0.1, white, [0, 0.1, 0], [1, 1.15, 0.9]),
    ball(0.085, white, [0, 0.27, 0.01]),
    ball(0.03, white, [-0.06, 0.03, 0.07]),
    ball(0.03, white, [0.06, 0.03, 0.07]),
    ball(0.025, white, [-0.085, 0.13, 0.04]),
    ball(0.025, white, [0.085, 0.13, 0.04]),
  );
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.13, 6, 12), mat(white));
    ear.position.set(s * 0.035, 0.42, 0);
    ear.rotation.z = -s * 0.08;
    g.add(shadowed(ear));
  }
  for (const s of [-1, 1]) g.add(ball(0.009, '#1d1d22', [s * 0.03, 0.285, 0.08]));
  return g;
}

// 趴着的小狗玩偶
function dogPlush(color, earColor) {
  const g = new THREE.Group();
  g.add(
    ball(0.08, color, [0, 0.055, 0], [1, 0.7, 1.45]),
    ball(0.062, color, [0, 0.085, 0.12]),
    ball(0.028, color, [0, 0.07, 0.175], [1, 0.8, 1]),
    ball(0.025, color, [-0.045, 0.02, 0.13], [1, 0.7, 1.4]),
    ball(0.025, color, [0.045, 0.02, 0.13], [1, 0.7, 1.4]),
    ball(0.022, color, [0, 0.06, -0.13]),
    ball(0.03, earColor, [-0.055, 0.1, 0.11], [0.5, 1.1, 0.8]),
    ball(0.03, earColor, [0.055, 0.1, 0.11], [0.5, 1.1, 0.8]),
    ball(0.008, '#1d1d22', [-0.022, 0.1, 0.175]),
    ball(0.008, '#1d1d22', [0.022, 0.1, 0.175]),
    ball(0.01, '#2a2226', [0, 0.078, 0.202]),
  );
  return g;
}

// —— 布艺小房子窝 ——
function archWall(w, h, doorW, doorH, depth, color) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  const hole = new THREE.Path();
  const r = doorW / 2;
  hole.moveTo(-r, 0.001);
  hole.lineTo(r, 0.001);
  hole.lineTo(r, doorH - r);
  hole.absarc(0, doorH - r, r, 0, Math.PI, false);
  hole.lineTo(-r, 0.001);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, -depth / 2);
  return shadowed(new THREE.Mesh(geo, mat(color)));
}

function buildHouse() {
  const { w, d, h, doorW, doorH } = HOUSE;
  const g = new THREE.Group();
  g.add(
    box(w, 0.06, d, '#e6dccb', [0, 0.03, 0], { r: 0.03 }),
    box(0.07, h, d, C.cream, [-w / 2 + 0.035, h / 2, 0], { r: 0.035 }),
    box(0.07, h, d, C.cream, [w / 2 - 0.035, h / 2, 0], { r: 0.035 }),
    box(w, h, 0.07, C.cream, [0, h / 2, -d / 2 + 0.035], { r: 0.035 }),
    box(w - 0.14, 0.02, d - 0.1, '#4a4f63', [0, 0.065, -0.02], { r: 0.01, cast: false }),
  );
  const front = archWall(w, h, doorW, doorH, 0.06, C.cream);
  front.position.set(0, 0, d / 2 - 0.03);
  g.add(front);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(doorW / 2, 0.03, 10, 32, Math.PI), mat('#ffffff'));
  rim.position.set(0, doorH - doorW / 2, d / 2 + 0.01);
  g.add(shadowed(rim));
  const rise = 0.26;
  const slope = Math.atan2(rise, w / 2);
  const len = Math.hypot(rise, w / 2) + 0.1;
  for (const side of [-1, 1]) {
    const r = box(len, 0.07, d + 0.12, C.babyBlue, [side * w / 4, h + rise / 2, 0], { r: 0.035 });
    r.rotation.z = -side * slope;
    g.add(r);
  }
  g.add(ball(0.045, C.lightPink, [0, h + rise + 0.04, d / 2 + 0.04]));
  const doormat = cyl(0.26, 0.26, 0.022, '#d8e6f2', [0, 0.011, d / 2 + 0.26], { cast: false });
  doormat.scale.z = 0.6;
  g.add(doormat);
  g.position.set(HOUSE.x, 0, HOUSE.z);
  g.rotation.y = HOUSE.rot;
  return g;
}

// 房子门口（世界坐标）：inset>0 往屋里，inset<0 往外
export function houseDoor(inset = 0.18) {
  const out = new THREE.Vector3(Math.sin(HOUSE.rot), 0, Math.cos(HOUSE.rot));
  const p = new THREE.Vector3(HOUSE.x, 0, HOUSE.z).addScaledVector(out, HOUSE.d / 2 - inset);
  return { x: p.x, z: p.z, face: HOUSE.rot };
}

// —— 窗外：白天晴天 / 晚上星空 ——
function buildWindow(z) {
  const cx = 1.45;
  const cy = 1.75;
  const W = 1.1;
  const Hh = 0.9;
  const night = new THREE.Group();
  const day = new THREE.Group();
  const basic = (color, opts) => new THREE.MeshBasicMaterial({ color, ...opts });
  const plane = (w, h, m, x, y, dz) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z + dz); return p; };
  const circle = (r, m, x, y, dz) => { const p = new THREE.Mesh(new THREE.CircleGeometry(r, 32), m); p.position.set(x, y, z + dz); return p; };

  night.add(plane(W, Hh, basic('#17213a'), cx, cy, 0.005));
  night.add(circle(0.09, basic('#f3e6c4'), cx + 0.28, cy + 0.22, 0.01));
  night.add(circle(0.085, basic('#17213a'), cx + 0.32, cy + 0.25, 0.012));
  const stars = [];
  for (const [x, y, s] of [[-0.35, 0.3, 0.012], [-0.15, 0.12, 0.009], [0.05, 0.33, 0.01], [-0.3, -0.2, 0.008], [0.3, -0.15, 0.011], [0.0, -0.3, 0.007], [-0.42, 0.02, 0.008]]) {
    const st = circle(s, basic('#fff3d6', { transparent: true }), cx + x, cy + y, 0.01);
    st.userData.phase = Math.random() * Math.PI * 2;
    stars.push(st);
    night.add(st);
  }

  day.add(plane(W, Hh, basic('#9fd0f2'), cx, cy, 0.005));
  day.add(circle(0.1, basic('#fff4c9'), cx + 0.3, cy + 0.24, 0.01));
  const cloud = basic('#ffffff');
  for (const [x, y] of [[-0.25, 0.05], [0.12, -0.2]]) {
    for (const [dx, dy, r] of [[0, 0, 0.07], [0.08, 0.01, 0.055], [-0.08, 0.0, 0.05], [0.03, 0.05, 0.05]]) {
      day.add(circle(r, cloud, cx + x + dx, cy + y + dy, 0.011));
    }
  }

  const frame = new THREE.Group();
  for (const [w, h, x, y] of [[W + 0.1, 0.05, 0, Hh / 2 + 0.025], [W + 0.1, 0.05, 0, -Hh / 2 - 0.025], [0.05, Hh + 0.1, -W / 2 - 0.025, 0], [0.05, Hh + 0.1, W / 2 + 0.025, 0], [0.03, Hh, 0, 0], [W, 0.03, 0, 0]]) {
    frame.add(box(w, h, 0.05, '#f6efe6', [cx + x, cy + y, z + 0.02], { r: 0.01, cast: false }));
  }
  frame.add(box(0.26, 1.25, 0.04, C.babyBlue, [cx - W / 2 - 0.2, cy - 0.05, z + 0.06], { r: 0.02 }));
  frame.add(box(0.26, 1.25, 0.04, C.babyBlue, [cx + W / 2 + 0.2, cy - 0.05, z + 0.06], { r: 0.02 }));
  return { night, day, frame, stars };
}

export function buildRoom(scene) {
  const { hx, hz, height: H } = ROOM;
  const interactives = [];
  const add = (g) => { scene.add(g); interactives.push(g); return g; };

  // 地板、墙
  scene.add(box(2 * hx, 0.1, 2 * hz, C.floor, [0, -0.05, 0], { r: 0.02, cast: false }));
  for (let i = -4; i <= 4; i++) scene.add(box(0.006, 0.002, 2 * hz, C.floorLine, [i * 0.48, 0.001, 0], { r: 0.001, cast: false }));
  scene.add(box(0.1, H, 2 * hz + 0.1, C.wallL, [-hx - 0.05, H / 2, 0.05], { r: 0.02, cast: false }));
  scene.add(box(2 * hx, H, 0.1, C.wallB, [0, H / 2, -hz - 0.05], { r: 0.02, cast: false }));
  scene.add(box(0.04, 0.1, 2 * hz, C.trim, [-hx + 0.02, 0.05, 0], { r: 0.01, cast: false }));
  scene.add(box(2 * hx, 0.1, 0.04, C.trim, [0, 0.05, -hz + 0.02], { r: 0.01, cast: false }));

  // 地毯（深蓝）
  const rug = cyl(0.75, 0.75, 0.02, C.rug, [-0.35, 0.01, 1.0], { cast: false, seg: 48 });
  rug.scale.z = 0.75;
  scene.add(rug);

  // 窗户
  const win = buildWindow(-hz);
  scene.add(win.night, win.day, win.frame);

  // 书桌 + 电脑 + 书（窗下）
  const deskX = 1.45;
  const deskZ = -hz + 0.32;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.26), new THREE.MeshStandardMaterial({ color: '#1e2a3d', emissive: '#304a6e', emissiveIntensity: 0.45 }));
  screen.position.set(deskX - 0.1, 1.0, deskZ - 0.13);
  add(group('computer', '电脑', [deskX - 0.1, 1.2, deskZ - 0.15],
    box(1.2, 0.05, 0.55, C.wood, [deskX, 0.72, deskZ]),
    ...[[-0.55, 0.22], [0.55, 0.22], [-0.55, -0.22], [0.55, -0.22]].map(([x, z]) => box(0.05, 0.7, 0.05, '#77553c', [deskX + x, 0.35, deskZ + z], { r: 0.01 })),
    box(0.5, 0.32, 0.03, '#2b2b30', [deskX - 0.1, 1.0, deskZ - 0.15], { r: 0.015 }),
    screen,
    box(0.04, 0.12, 0.04, '#2b2b30', [deskX - 0.1, 0.8, deskZ - 0.16], { r: 0.01 }),
    box(0.16, 0.012, 0.1, '#2b2b30', [deskX - 0.1, 0.75, deskZ - 0.16], { r: 0.005 }),
    box(0.36, 0.015, 0.12, '#e7ddd0', [deskX - 0.1, 0.755, deskZ + 0.1], { r: 0.006 }),
  ));
  scene.add(
    box(0.2, 0.04, 0.14, C.lightPink, [deskX - 0.48, 0.765, deskZ - 0.12], { r: 0.008 }),
    box(0.18, 0.035, 0.13, C.babyBlue, [deskX - 0.48, 0.803, deskZ - 0.12], { r: 0.008 }),
    box(0.19, 0.03, 0.12, '#2d3a57', [deskX - 0.47, 0.835, deskZ - 0.12], { r: 0.008 }),
  );

  // 台灯
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#f2d3a4', emissive: '#ffb966', emissiveIntensity: 0.8, roughness: 0.8 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.13, 32, 1, true), shadeMat);
  const lampX = deskX + 0.42;
  const lampZ = deskZ - 0.08;
  shade.position.set(lampX, 1.06, lampZ);
  const lampLight = new THREE.PointLight('#ffb56e', 3.2, 8, 1.6);
  lampLight.position.set(lampX - 0.02, 1.02, lampZ + 0.13);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.radius = 6;
  lampLight.shadow.bias = -0.002;
  add(group('lamp', '台灯', [lampX, 1.2, lampZ],
    cyl(0.07, 0.08, 0.03, '#5b4433', [lampX, 0.76, lampZ]),
    cyl(0.012, 0.012, 0.28, '#5b4433', [lampX, 0.9, lampZ]),
    shade, lampLight,
  ));

  // 双人床（深色床单被子、两个枕头、玩偶）
  const bedX = -0.8;
  const bedW = 1.6;
  const bedL = 2.1;
  const bedZ = -hz + bedL / 2;
  scene.add(
    box(bedW + 0.06, 0.28, bedL, C.woodDark, [bedX, 0.14, bedZ]),
    box(bedW + 0.06, 1.0, 0.09, C.woodDark, [bedX, 0.5, -hz + 0.05], { r: 0.04 }),
    box(bedW, 0.18, bedL - 0.08, C.sheet, [bedX, 0.37, bedZ + 0.02], { r: 0.06 }),
    box(bedW + 0.04, 0.07, 1.35, C.duvet, [bedX, 0.495, bedZ + 0.37], { r: 0.035 }),
    box(bedW + 0.06, 0.075, 0.22, '#33405e', [bedX, 0.5, bedZ - 0.33], { r: 0.035 }),
  );
  const pillowL = box(0.62, 0.13, 0.36, C.pillowBlue, [bedX - 0.37, 0.53, -hz + 0.32], { r: 0.06 });
  const pillowR = box(0.62, 0.13, 0.36, C.pillowPink, [bedX + 0.37, 0.53, -hz + 0.32], { r: 0.06 });
  const bunny = bunnyPlush();
  bunny.position.set(bedX, 0.46, -hz + 0.22);
  const bigDog = dogPlush('#e7cfa9', '#c9a57c');
  bigDog.scale.setScalar(1.7);
  bigDog.position.set(bedX + 0.42, 0.46, -hz + 0.66);
  bigDog.rotation.y = -0.25;
  const smallDog = dogPlush('#c7a07a', '#8f6a4b');
  smallDog.scale.setScalar(1.25);
  smallDog.position.set(bedX + 0.1, 0.46, -hz + 0.64);
  smallDog.rotation.y = 0.35;
  scene.add(bunny, bigDog, smallDog);
  add(group('pillow', '枕头', [bedX, 0.95, -hz + 0.32], pillowL, pillowR));

  // 两个床头柜：左边放马克杯，右边放收音机
  const nsZ = -hz + 0.24;
  scene.add(box(0.4, 0.5, 0.4, C.wood, [bedX - bedW / 2 - 0.27, 0.25, nsZ]));
  scene.add(cyl(0.035, 0.032, 0.08, '#2d3a57', [bedX - bedW / 2 - 0.27, 0.54, nsZ + 0.05]));
  const rx = bedX + bedW / 2 + 0.3;
  scene.add(box(0.42, 0.5, 0.4, C.wood, [rx, 0.25, nsZ]));
  const grille = cyl(0.055, 0.055, 0.01, '#5a3d2b', [rx - 0.07, 0.6, nsZ + 0.06]);
  grille.rotation.x = Math.PI / 2;
  const antenna = cyl(0.005, 0.005, 0.3, '#c9b8a3', [rx + 0.12, 0.8, nsZ - 0.04]);
  antenna.rotation.z = -0.5;
  add(group('radio', '收音机', [rx, 0.78, nsZ],
    box(0.32, 0.18, 0.12, '#b07a52', [rx, 0.59, nsZ], { r: 0.03 }),
    grille,
    cyl(0.018, 0.018, 0.02, '#e9d8bf', [rx + 0.1, 0.62, nsZ + 0.06]),
    antenna,
  ));

  // 相框（以后放你们的合照）
  scene.add(
    box(0.42, 0.34, 0.03, '#f6efe6', [rx + 0.05, 1.55, -hz + 0.02], { r: 0.012, cast: false }),
    box(0.34, 0.26, 0.01, '#bcd0e0', [rx + 0.05, 1.55, -hz + 0.04], { r: 0.004, cast: false }),
  );

  // 床头上方的串灯
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd59a' });
  const bulbs = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = bedX - 0.95 + t * 1.9;
    const y = 2.2 - Math.sin(t * Math.PI) * 0.2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), bulbMat);
    bulb.position.set(x, y, -hz + 0.05);
    bulbs.push(bulb);
    scene.add(bulb);
  }

  // 拖鞋（浅粉）
  scene.add(
    box(0.1, 0.04, 0.22, C.lightPink, [0.1, 0.02, -0.55], { r: 0.02 }),
    box(0.1, 0.04, 0.22, C.lightPink, [0.24, 0.02, -0.51], { r: 0.02 }),
  );

  // 储物柜（商店）
  const cabX = -hx + 0.25;
  const cabZ = 0.95;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshStandardMaterial({ color: '#f0c46b', emissive: '#c98a2b', emissiveIntensity: 0.4 }));
  star.position.set(cabX, 0.85, cabZ);
  add(group('shop', '小柜子', [cabX, 1.0, cabZ],
    box(0.45, 0.75, 0.75, C.wood, [cabX, 0.375, cabZ]),
    box(0.01, 0.3, 0.66, '#9c7a5e', [cabX + 0.23, 0.55, cabZ], { r: 0.005 }),
    box(0.01, 0.3, 0.66, '#9c7a5e', [cabX + 0.23, 0.2, cabZ], { r: 0.005 }),
    cyl(0.02, 0.02, 0.02, '#e7c48a', [cabX + 0.24, 0.55, cabZ]),
    cyl(0.02, 0.02, 0.02, '#e7c48a', [cabX + 0.24, 0.2, cabZ]),
    star,
  ));

  // 墙上的留言板
  const notes = [['#f3e0a8', -0.12, 0.12, 0.12], ['#f2c9d4', 0.17, 0.05, -0.08], ['#bcd8ee', -0.04, -0.15, 0.05], ['#e9e2f2', 0.22, -0.17, 0.1]]
    .map(([c, dz, dy, rot]) => {
      const n = box(0.008, 0.15, 0.15, c, [-hx + 0.046, 1.6 + dy, cabZ + dz], { r: 0.003, cast: false });
      n.rotation.x = rot;
      return n;
    });
  add(group('board', '留言板', [-hx + 0.05, 1.95, cabZ],
    box(0.04, 0.6, 0.78, '#a98257', [-hx + 0.02, 1.6, cabZ], { r: 0.015, cast: false }),
    ...notes,
  ));

  // 小房子窝 + 狗碗
  const house = buildHouse();
  add(group('house', '小狗的家', [HOUSE.x, HOUSE.h + 0.55, HOUSE.z], house));
  scene.add(
    cyl(0.1, 0.08, 0.06, C.babyBlue, [-1.3, 0.03, 1.55]),
    cyl(0.08, 0.08, 0.01, '#7a4b30', [-1.3, 0.06, 1.55], { cast: false }),
  );

  // —— 灯光 ——
  const hemi = new THREE.HemisphereLight('#ffd9b0', '#3a281e', 0.9);
  const fill = new THREE.PointLight('#ffc79a', 1.6, 7, 1.5);
  fill.position.set(0, 2.4, 1.0);
  const sky = new THREE.DirectionalLight('#7f95c9', 0.35);
  sky.position.set(1.45, 3.2, -4.5);
  sky.target.position.set(0, 0, 0.8);
  sky.castShadow = true;
  sky.shadow.mapSize.set(2048, 2048);
  sky.shadow.radius = 4;
  sky.shadow.bias = -0.0015;
  Object.assign(sky.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 12 });
  scene.add(hemi, fill, sky, sky.target);

  // 白天 / 晚上
  const screenMat = screen.material;
  function setTheme(mode) {
    const day = mode === 'day';
    scene.background = new THREE.Color(day ? '#ffffff' : '#16110f');
    win.day.visible = day;
    win.night.visible = !day;
    hemi.color.set(day ? '#ffffff' : '#ffd9b0');
    hemi.groundColor.set(day ? '#cdbfb0' : '#3a281e');
    hemi.intensity = day ? 1.9 : 0.95;
    fill.intensity = day ? 0.6 : 1.6;
    fill.color.set(day ? '#ffffff' : '#ffc79a');
    sky.color.set(day ? '#fff1dc' : '#7f95c9');
    sky.intensity = day ? 2.6 : 0.35;
    bulbMat.color.set(day ? '#f1e3cc' : '#ffd59a');
    screenMat.emissiveIntensity = day ? 0.15 : 0.45;
  }

  return { interactives, lampLight, shadeMat, stars: win.stars, setTheme };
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
