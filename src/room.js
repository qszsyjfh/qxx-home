// 卧室：等距斜角的长方形主卧，柔和 3D 风格，有白天/晚上两种模式
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DOG_NAME, RING_PROGRESS, CODE_LINES } from './config.js';

// 房间：x 方向 5.4 米（床和书桌那面墙），z 方向 3.6 米
export const ROOM = { hx: 2.7, hz: 1.8, height: 3.0 };

// 各种表面的高度（小狗站/趴在上面时用）
export const SURFACE = { floor: 0, rug: 0.02, duvet: 0.53, houseFloor: 0.07, seat: 0.52 };

// 布艺小房子窝：在房间右前方，门朝 +z
export const HOUSE = { x: 2.1, z: 0.55, rot: 0, w: 0.92, d: 0.92, h: 0.62, doorW: 0.5, doorH: 0.54 };

// 关键家具的位置（小狗走路、跳上跳下要用）
export const LAYOUT = {
  bed: { x: -1.5, w: 1.6, l: 2.1 },
  seat: { x: 0.445, w: 1.4, d: 0.5, h: 0.45 },
  desk: { x: 1.92, w: 1.5 },
  cabinet: { x: -2.45, z: 1.0 },
  bowls: { water: [1.45, 1.6], food: [1.1, 1.6] },
  tree: { x: -1.85, z: 1.5 },
  nightstands: [[-2.51, -1.56], [-0.48, -1.56]],
  trash: [-2.48, 1.62],
};

// 配色：qq 喜欢深色（黑、蓝），xmww 喜欢浅蓝、浅粉
const C = {
  floor: '#7a573f', floorLine: '#6a4a35', wallL: '#e4d6c6', wallB: '#dccdbb', trim: '#9a7a62',
  wood: '#8b6447', woodDark: '#3b2a22',
  duvet: '#26324a', sheet: '#1c1e26', pillow: '#f8f6f2',
  rug: '#3e4a66', babyBlue: '#a7cdea', lightPink: '#f2c9d4', cream: '#f3ead9', navy: '#2d3a57',
};

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...opts }));
  return mats.get(key);
}
function shadowed(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; return m; }
function box(w, h, d, color, pos, opts = {}) {
  const r = Math.min(opts.r ?? 0.03, w / 2, h / 2, d / 2);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), opts.material ?? mat(color, opts.mat));
  m.position.set(...pos);
  if (opts.rotY) m.rotation.y = opts.rotY;
  return shadowed(m, opts.cast ?? true);
}
function cyl(rTop, rBottom, h, color, pos, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg ?? 32), opts.material ?? mat(color, opts.mat));
  m.position.set(...pos);
  return shadowed(m, opts.cast ?? true);
}
function ball(r, color, pos, scale, material) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), material ?? mat(color));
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

// 用画布画贴图（文字、图案）
function canvasTexture(w, h, draw, scale = 3) {
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { ctx, draw: (fn) => { fn(ctx, w, h); tex.needsUpdate = true; } };
  return tex;
}
const FONT = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
function texturedPlane(w, h, tex, pos, rotY = 0, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...opts }));
  m.position.set(...pos);
  m.rotation.y = rotY;
  m.receiveShadow = true;
  return m;
}

// —— 玩偶 ——
// 坐着的兔子玩偶：白色，身体是浅棕色白波点，耳朵竖起来
function bunnyPlush() {
  const g = new THREE.Group();
  const white = '#f7f4ef';
  const dots = canvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c9a27e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    for (let y = 10; y < h; y += 22) for (let x = (y / 22) % 2 ? 0 : 11; x < w; x += 22) {
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  });
  dots.wrapS = THREE.RepeatWrapping;
  const bodyMat = new THREE.MeshStandardMaterial({ map: dots, roughness: 0.95 });
  g.add(
    ball(0.1, null, [0, 0.1, 0], [1, 1.15, 0.9], bodyMat),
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

// 眯眯眼：一小段弯弯的弧
function squintEye(x, y, z) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0028, 6, 12, Math.PI), mat('#1d1d22'));
  m.position.set(x, y, z);
  return m;
}

// 趴着的小狗玩偶：白色身体、棕色耳朵、黑鼻头、眯眯眼
function dogPlush(earColor) {
  const g = new THREE.Group();
  const white = '#fbfaf7';
  g.add(
    ball(0.08, white, [0, 0.055, 0], [1, 0.7, 1.45]),
    ball(0.062, white, [0, 0.085, 0.12]),
    ball(0.028, white, [0, 0.07, 0.175], [1, 0.8, 1]),
    ball(0.025, white, [-0.045, 0.02, 0.13], [1, 0.7, 1.4]),
    ball(0.025, white, [0.045, 0.02, 0.13], [1, 0.7, 1.4]),
    ball(0.022, white, [0, 0.06, -0.13]),
    ball(0.03, earColor, [-0.055, 0.1, 0.11], [0.5, 1.1, 0.8]),
    ball(0.03, earColor, [0.055, 0.1, 0.11], [0.5, 1.1, 0.8]),
    ball(0.011, '#141416', [0, 0.078, 0.202]),
    squintEye(-0.024, 0.1, 0.172),
    squintEye(0.024, 0.1, 0.172),
  );
  return g;
}

// 原创的红蓝机器人手办
function robotFigure() {
  const g = new THREE.Group();
  const red = '#c8312f';
  const blue = '#2b5fb4';
  const silver = '#c9ced6';
  g.add(
    box(0.05, 0.03, 0.07, blue, [-0.035, 0.015, 0.005], { r: 0.008 }),
    box(0.05, 0.03, 0.07, blue, [0.035, 0.015, 0.005], { r: 0.008 }),
    box(0.04, 0.11, 0.045, blue, [-0.035, 0.085, 0], { r: 0.008 }),
    box(0.04, 0.11, 0.045, blue, [0.035, 0.085, 0], { r: 0.008 }),
    box(0.1, 0.035, 0.055, silver, [0, 0.155, 0], { r: 0.008 }),
    box(0.13, 0.11, 0.07, red, [0, 0.225, 0], { r: 0.012 }),
    cyl(0.016, 0.016, 0.006, '#f5d04b', [0, 0.235, 0.036], { mat: { emissive: '#c98a1b', emissiveIntensity: 0.3 } }),
    box(0.035, 0.1, 0.04, red, [-0.085, 0.215, 0], { r: 0.008 }),
    box(0.035, 0.1, 0.04, red, [0.085, 0.215, 0], { r: 0.008 }),
    box(0.03, 0.03, 0.03, silver, [-0.085, 0.155, 0], { r: 0.006 }),
    box(0.03, 0.03, 0.03, silver, [0.085, 0.155, 0], { r: 0.006 }),
    box(0.06, 0.055, 0.055, blue, [0, 0.31, 0], { r: 0.01 }),
    box(0.045, 0.018, 0.01, silver, [0, 0.312, 0.029], { r: 0.004 }),
    box(0.008, 0.03, 0.008, silver, [-0.025, 0.35, 0], { r: 0.003 }),
    box(0.008, 0.03, 0.008, silver, [0.025, 0.35, 0], { r: 0.003 }),
  );
  return g;
}

// —— 布艺小房子窝 ——
function archWall(w, h, doorW, doorH, depth, color) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  const hole = new THREE.Path();
  const r = doorW / 2;
  hole.moveTo(-r, 0.001); hole.lineTo(r, 0.001); hole.lineTo(r, doorH - r);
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
    box(w - 0.16, 0.025, d - 0.14, C.lightPink, [0, 0.07, -0.03], { r: 0.012, cast: false }), // 小毯子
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
  // 门牌
  const plate = canvasTexture(256, 96, (ctx, W, H) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4a6c8c'; ctx.font = `600 52px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(DOG_NAME, W / 2, H / 2 + 2);
  });
  g.add(texturedPlane(0.26, 0.1, plate, [0, doorH + 0.07, d / 2 + 0.035]));
  const doormat = cyl(0.26, 0.26, 0.022, '#d8e6f2', [0, 0.011, d / 2 + 0.26], { cast: false });
  doormat.scale.z = 0.6;
  g.add(doormat);
  // 门口的玩具：小球和粉色磨牙圈
  const toy = ball(0.05, C.babyBlue, [0.36, 0.05, d / 2 + 0.25]);
  toy.userData.home = toy.position.clone();
  g.add(toy);
  g.userData.toy = toy;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 10, 24), mat(C.lightPink));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(-0.36, 0.02, d / 2 + 0.3);
  g.add(shadowed(ring));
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
function buildWindow(cx, z) {
  const cy = 1.8;
  const W = 1.5;
  const Hh = 1.3;
  const night = new THREE.Group();
  const day = new THREE.Group();
  const basic = (color, opts) => new THREE.MeshBasicMaterial({ color, ...opts });
  const plane = (w, h, m, x, y, dz) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z + dz); return p; };
  const circle = (r, m, x, y, dz) => { const p = new THREE.Mesh(new THREE.CircleGeometry(r, 32), m); p.position.set(x, y, z + dz); return p; };

  night.add(plane(W, Hh, basic('#17213a'), cx, cy, 0.005));
  night.add(circle(0.09, basic('#f3e6c4'), cx + 0.28, cy + 0.24, 0.01));
  night.add(circle(0.085, basic('#17213a'), cx + 0.32, cy + 0.27, 0.012));
  const stars = [];
  for (const [x, y, s] of [[-0.35, 0.32, 0.012], [-0.15, 0.12, 0.009], [0.05, 0.35, 0.01], [-0.3, -0.2, 0.008], [0.3, -0.15, 0.011], [0.0, -0.3, 0.007], [-0.42, 0.02, 0.008]]) {
    const st = circle(s, basic('#fff3d6', { transparent: true }), cx + x, cy + y, 0.01);
    st.userData.phase = Math.random() * Math.PI * 2;
    stars.push(st);
    night.add(st);
  }
  day.add(plane(W, Hh, basic('#9fd0f2'), cx, cy, 0.005));
  day.add(circle(0.1, basic('#fff4c9'), cx + 0.3, cy + 0.26, 0.01));
  const cloud = basic('#ffffff');
  for (const [x, y] of [[-0.25, 0.05], [0.12, -0.22]]) {
    for (const [dx, dy, r] of [[0, 0, 0.07], [0.08, 0.01, 0.055], [-0.08, 0.0, 0.05], [0.03, 0.05, 0.05]]) day.add(circle(r, cloud, cx + x + dx, cy + y + dy, 0.011));
  }
  const frame = new THREE.Group();
  for (const [w, h, x, y] of [[W + 0.1, 0.05, 0, Hh / 2 + 0.025], [W + 0.1, 0.05, 0, -Hh / 2 - 0.025], [0.05, Hh + 0.1, -W / 2 - 0.025, 0], [0.05, Hh + 0.1, W / 2 + 0.025, 0], [0.03, Hh, 0, 0], [W, 0.03, 0, 0]]) {
    frame.add(box(w, h, 0.05, '#f6efe6', [cx + x, cy + y, z + 0.02], { r: 0.01, cast: false }));
  }
  frame.add(box(0.24, 1.75, 0.04, C.babyBlue, [cx - W / 2 - 0.18, cy - 0.05, z + 0.06], { r: 0.02 }));
  frame.add(box(0.24, 1.75, 0.04, C.babyBlue, [cx + W / 2 + 0.18, cy - 0.05, z + 0.06], { r: 0.02 }));
  return { night, day, frame, stars };
}

export function buildRoom(scene) {
  const { hx, hz, height: H } = ROOM;
  const interactives = [];
  const updaters = [];
  const add = (g) => { scene.add(g); interactives.push(g); return g; };
  const backZ = -hz;

  // 地板、墙
  scene.add(box(2 * hx, 0.1, 2 * hz, C.floor, [0, -0.05, 0], { r: 0.02, cast: false }));
  for (let i = -5; i <= 5; i++) scene.add(box(0.006, 0.002, 2 * hz, C.floorLine, [i * 0.48, 0.001, 0], { r: 0.001, cast: false }));
  scene.add(box(0.1, H, 2 * hz + 0.1, C.wallL, [-hx - 0.05, H / 2, 0.05], { r: 0.02, cast: false }));
  scene.add(box(2 * hx, H, 0.1, C.wallB, [0, H / 2, backZ - 0.05], { r: 0.02, cast: false }));
  scene.add(box(0.04, 0.1, 2 * hz, C.trim, [-hx + 0.02, 0.05, 0], { r: 0.01, cast: false }));
  scene.add(box(2 * hx, 0.1, 0.04, C.trim, [0, 0.05, backZ + 0.02], { r: 0.01, cast: false }));

  // 地毯（深蓝）
  const rug = cyl(0.8, 0.8, 0.02, C.rug, [-0.6, 0.01, 0.9], { cast: false, seg: 48 });
  rug.scale.z = 0.75;
  scene.add(rug);

  // —— 后墙：床、床头柜、窗边坐垫、双人书桌 ——
  const { bed } = LAYOUT;
  const bedZ = backZ + bed.l / 2;
  scene.add(
    box(bed.w + 0.06, 0.28, bed.l, C.woodDark, [bed.x, 0.14, bedZ]),
    box(bed.w + 0.06, 1.0, 0.09, C.woodDark, [bed.x, 0.5, backZ + 0.05], { r: 0.04 }),
    box(bed.w, 0.18, bed.l - 0.08, C.sheet, [bed.x, 0.37, bedZ + 0.02], { r: 0.06 }),
    box(bed.w + 0.04, 0.07, 1.35, C.duvet, [bed.x, 0.495, bedZ + 0.37], { r: 0.035 }),
    box(bed.w + 0.06, 0.075, 0.22, '#33405e', [bed.x, 0.5, bedZ - 0.33], { r: 0.035 }),
  );
  // 两个白枕头，分别带浅蓝、浅粉滚边
  const pillow = (x, trim) => {
    const g = new THREE.Group();
    g.add(box(0.62, 0.13, 0.36, C.pillow, [x, 0.53, backZ + 0.32], { r: 0.06 }));
    g.add(box(0.645, 0.022, 0.385, trim, [x, 0.53, backZ + 0.32], { r: 0.011, cast: false }));
    return g;
  };
  const bunny = bunnyPlush();
  bunny.position.set(bed.x, 0.46, backZ + 0.22);
  const bigDog = dogPlush('#a77b55');
  bigDog.scale.setScalar(1.25);
  bigDog.position.set(bed.x + 0.42, 0.46, backZ + 0.66);
  bigDog.rotation.y = -0.25;
  const smallDog = dogPlush('#c9a27e');
  smallDog.scale.setScalar(0.92);
  smallDog.position.set(bed.x + 0.1, 0.46, backZ + 0.64);
  smallDog.rotation.y = 0.35;
  scene.add(bunny, bigDog, smallDog);
  add(group('pillow', '枕头', [bed.x, 0.95, backZ + 0.32], pillow(bed.x - 0.37, C.babyBlue), pillow(bed.x + 0.37, C.lightPink)));

  // 左床头柜：马克杯 + 月亮夜灯
  const lnX = bed.x - bed.w / 2 - 0.21;
  const nsZ = backZ + 0.24;
  scene.add(box(0.38, 0.5, 0.4, C.wood, [lnX, 0.25, nsZ]));
  scene.add(cyl(0.035, 0.032, 0.08, C.navy, [lnX + 0.1, 0.54, nsZ + 0.08]));
  const moonLampMat = new THREE.MeshStandardMaterial({ color: '#f6e7c1', emissive: '#ffd98a', emissiveIntensity: 0.9, roughness: 0.6 });
  const moonLamp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), moonLampMat);
  moonLamp.position.set(lnX - 0.06, 0.5, nsZ - 0.04);
  const moonGlow = new THREE.PointLight('#ffd98a', 0.5, 1.6, 2);
  moonGlow.position.set(lnX - 0.06, 0.62, nsZ + 0.05);
  // 月亮夜灯：点一下开关（加一个看不见的大一点的点击区，手指好点）
  const moonHit = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  moonHit.position.copy(moonLamp.position);
  add(group('moonlamp', null, [lnX - 0.06, 0.7, nsZ], moonLamp, moonGlow, moonHit));
  let moonOn = true;
  let isDay = false;
  function applyMoon() {
    moonLampMat.emissiveIntensity = moonOn ? (isDay ? 0.25 : 0.9) : 0.02;
    moonGlow.intensity = moonOn && !isDay ? 0.5 : 0;
  }
  function toggleMoonLamp() { moonOn = !moonOn; applyMoon(); }

  // 右床头柜：收音机
  const rnX = bed.x + bed.w / 2 + 0.22;
  scene.add(box(0.4, 0.5, 0.4, C.wood, [rnX, 0.25, nsZ]));
  const grille = cyl(0.055, 0.055, 0.01, '#5a3d2b', [rnX - 0.07, 0.6, nsZ + 0.06]);
  grille.rotation.x = Math.PI / 2;
  const antenna = cyl(0.005, 0.005, 0.3, '#c9b8a3', [rnX + 0.12, 0.8, nsZ - 0.04]);
  antenna.rotation.z = -0.5;
  add(group('radio', '收音机', [rnX, 0.78, nsZ],
    box(0.32, 0.18, 0.12, '#b07a52', [rnX, 0.59, nsZ], { r: 0.03 }),
    grille,
    cyl(0.018, 0.018, 0.02, '#e9d8bf', [rnX + 0.1, 0.62, nsZ + 0.06]),
    antenna,
  ));

  // 床头上方的串灯
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd59a' });
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), bulbMat);
    bulb.position.set(bed.x - 0.95 + t * 1.9, 2.25 - Math.sin(t * Math.PI) * 0.2, backZ + 0.05);
    scene.add(bulb);
  }

  // 窗户 + 窗边坐垫
  const { seat } = LAYOUT;
  const win = buildWindow(seat.x, backZ);
  scene.add(win.night, win.day, win.frame);
  scene.add(
    box(seat.w, seat.h, seat.d, '#efe6d8', [seat.x, seat.h / 2, backZ + seat.d / 2], { r: 0.03 }),
    box(seat.w - 0.04, 0.07, seat.d - 0.04, C.babyBlue, [seat.x, seat.h + 0.03, backZ + seat.d / 2], { r: 0.035 }),
    box(0.3, 0.2, 0.09, C.lightPink, [seat.x - 0.38, seat.h + 0.15, backZ + 0.1], { r: 0.045 }),
  );


  // —— 双人书桌（左边 qq，右边 xmww） ——
  const { desk } = LAYOUT;
  const deskZ = backZ + 0.32;
  const deskY = 0.72;
  const top = deskY + 0.025;
  const hers = desk.x - 0.45;
  const his = desk.x + 0.45;
  add(group('desk', null, [desk.x, top, deskZ], box(desk.w, 0.05, 0.6, C.wood, [desk.x, deskY, deskZ])));
  scene.add(
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => box(0.05, 0.7, 0.05, '#77553c', [desk.x + sx * (desk.w / 2 - 0.05), 0.35, deskZ + sz * 0.25], { r: 0.01 })),
  );
  // 两把椅子
  const chair = (x, color) => {
    const g = new THREE.Group();
    g.add(
      box(0.42, 0.06, 0.4, color, [0, 0.45, 0], { r: 0.03 }),
      box(0.42, 0.42, 0.06, color, [0, 0.69, 0.18], { r: 0.03 }),
      cyl(0.025, 0.025, 0.4, '#3a3a42', [0, 0.22, 0]),
      cyl(0.18, 0.18, 0.03, '#3a3a42', [0, 0.02, 0]),
    );
    g.position.set(x, 0, deskZ + 0.55);
    return g;
  };
  scene.add(chair(hers, C.navy), chair(his, C.babyBlue));

  // qq：显示器 + 机箱，屏幕上滚动代码
  const code = canvasTexture(512, 320, () => {});
  let codeOffset = 0;
  const drawCode = (ctx, W, Hc) => {
    ctx.fillStyle = '#1b1f2a'; ctx.fillRect(0, 0, W, Hc);
    ctx.font = `24px Menlo, Consolas, monospace`; ctx.textBaseline = 'top';
    const palette = ['#7aa2f7', '#bb9af7', '#9ece6a', '#e0af68', '#7dcfff', '#c0caf5'];
    for (let i = 0; i < 9; i++) {
      const line = CODE_LINES[(i + codeOffset) % CODE_LINES.length];
      ctx.fillStyle = '#4b5263'; ctx.fillText(String(((i + codeOffset) % 99) + 1).padStart(2, ' '), 12, 14 + i * 34);
      ctx.fillStyle = palette[(i + codeOffset) % palette.length]; ctx.fillText(line, 62, 14 + i * 34);
    }
  };
  code.userData.draw(drawCode);
  updaters.push(() => { codeOffset++; code.userData.draw(drawCode); });
  const screenMat = new THREE.MeshStandardMaterial({ map: code, emissive: '#ffffff', emissiveMap: code, emissiveIntensity: 0.55, roughness: 0.5 });
  // 显示器
  const monX = hers + 0.05;
  const monZ = deskZ - 0.17;
  const monitor = new THREE.Group();
  monitor.add(
    box(0.22, 0.012, 0.13, '#1c1d22', [0, 0.006, 0.02], { r: 0.005 }),
    box(0.045, 0.17, 0.03, '#1c1d22', [0, 0.095, -0.01], { r: 0.008 }),
    box(0.58, 0.35, 0.03, '#1c1d22', [0, 0.33, 0], { r: 0.01 }),
  );
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.31), screenMat);
  screen.position.set(0, 0.33, 0.016);
  monitor.add(screen);
  const note = canvasTexture(128, 128, (ctx, W, Hc) => {
    ctx.fillStyle = '#f7e08c'; ctx.fillRect(0, 0, W, Hc);
    ctx.fillStyle = '#5a4a2a'; ctx.font = `600 30px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('早点睡', W / 2, Hc / 2);
  });
  const sticky = texturedPlane(0.075, 0.075, note, [0.25, 0.46, 0.017]);
  sticky.rotation.z = -0.15;
  monitor.add(sticky);
  monitor.position.set(monX, top, monZ);
  // 机箱：放在桌子左端下面的地上，侧面有一条蓝色灯带
  const towerMat = new THREE.MeshStandardMaterial({ color: '#2f5fb4', emissive: '#2f5fb4', emissiveIntensity: 0.1, roughness: 0.4 });
  const towerX = desk.x - desk.w / 2 + 0.18;
  const tower = new THREE.Group();
  tower.add(
    box(0.2, 0.44, 0.42, '#16171c', [0, 0.22, 0], { r: 0.012 }),
    box(0.005, 0.36, 0.012, null, [0.101, 0.23, 0.15], { r: 0.002, material: towerMat, cast: false }),
    cyl(0.012, 0.012, 0.004, '#9aa4b5', [0.06, 0.4, 0.211], { cast: false }),
  );
  for (const [y, z, c] of [[0.3, -0.08, C.lightPink], [0.16, 0.02, '#9ece6a'], [0.32, 0.06, C.babyBlue]]) {
    const st = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), mat(c));
    st.position.set(0.101, y, z);
    st.rotation.y = Math.PI / 2;
    tower.add(st);
  }
  tower.position.set(towerX, 0, deskZ - 0.02);
  const keyboardMat = new THREE.MeshStandardMaterial({ color: '#16171c', emissive: '#2f5fb4', emissiveIntensity: 0, roughness: 0.7 });
  add(group('computer', '电脑', [monX, 1.25, monZ], monitor, tower));
  scene.add(
    box(0.36, 0.03, 0.12, null, [monX, top + 0.015, deskZ + 0.14], { r: 0.008, material: keyboardMat }),
    box(0.33, 0.01, 0.1, '#2a2c33', [monX, top + 0.035, deskZ + 0.14], { r: 0.004 }),
    box(0.06, 0.02, 0.09, '#16171c', [monX + 0.27, top + 0.01, deskZ + 0.15], { r: 0.01 }),
  );
  // 耳机挂在桌上（左端）的耳机架上
  const hpX = desk.x - desk.w / 2 + 0.1;
  const hpZ = deskZ + 0.02;
  const headphones = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 24, Math.PI), mat('#1f1f24'));
  headphones.position.set(hpX, top + 0.21, hpZ);
  headphones.rotation.y = Math.PI / 2;
  scene.add(
    cyl(0.045, 0.05, 0.012, '#2a2c33', [hpX, top + 0.006, hpZ]),
    cyl(0.008, 0.008, 0.27, '#2a2c33', [hpX, top + 0.14, hpZ]),
    shadowed(headphones),
    ball(0.032, '#1f1f24', [hpX, top + 0.2, hpZ - 0.07], [1, 1, 0.6]),
    ball(0.032, '#1f1f24', [hpX, top + 0.2, hpZ + 0.07], [1, 1, 0.6]),
  );
  // Hello World 马克杯
  const mugTex = canvasTexture(256, 96, (ctx, W, Hc) => {
    ctx.fillStyle = C.navy; ctx.fillRect(0, 0, W, Hc);
    ctx.fillStyle = '#ffffff'; ctx.font = `600 26px Menlo, Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Hello World', W * 0.75, Hc / 2);
  });
  const mug = cyl(0.04, 0.038, 0.09, null, [hers + 0.4, top + 0.045, deskZ + 0.14], { material: new THREE.MeshStandardMaterial({ map: mugTex, roughness: 0.6 }) });
  mug.rotation.y = Math.PI * 0.75; // 让 Hello World 朝向镜头
  scene.add(mug);
  // 小黄鸭（点它说话）
  const duck = new THREE.Group();
  duck.add(
    ball(0.05, '#f6d24a', [0, 0.04, 0], [1, 0.85, 1.2]),
    ball(0.035, '#f6d24a', [0, 0.1, 0.035]),
    ball(0.015, '#f08a2b', [0, 0.095, 0.07], [1.3, 0.6, 1.2]),
    ball(0.006, '#1d1d22', [-0.015, 0.11, 0.06]),
    ball(0.006, '#1d1d22', [0.015, 0.11, 0.06]),
  );
  duck.position.set(hers + 0.33, top, deskZ - 0.04);
  duck.rotation.y = 0.5;
  const duckGroup = group('duck', null, [hers + 0.33, top + 0.22, deskZ - 0.04], duck);
  add(duckGroup);

  // 台灯（中间共用）
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#f2d3a4', emissive: '#ffb966', emissiveIntensity: 0.8, roughness: 0.8 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.13, 32, 1, true), shadeMat);
  const lampX = desk.x;
  const lampZ = deskZ - 0.18;
  shade.position.set(lampX, 1.06, lampZ);
  const lampLight = new THREE.PointLight('#ffb56e', 3.2, 8, 1.6);
  lampLight.position.set(lampX, 1.02, lampZ + 0.13);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.radius = 6;
  lampLight.shadow.bias = -0.002;
  add(group('lamp', null, [lampX, 1.2, lampZ],
    cyl(0.07, 0.08, 0.03, '#5b4433', [lampX, 0.76, lampZ]),
    cyl(0.012, 0.012, 0.28, '#5b4433', [lampX, 0.9, lampZ]),
    shade, lampLight,
  ));

  // xmww：星星罐、手账本 + 笔、小相框、粉色小熊、台历
  const jarGlass = new THREE.MeshStandardMaterial({ color: '#dff0fb', transparent: true, opacity: 0.35, roughness: 0.1 });
  const jarStars = new THREE.Group();
  const starGeo = new THREE.OctahedronGeometry(0.014);
  const starMat = new THREE.MeshStandardMaterial({ color: '#f5c84c', emissive: '#c98a1b', emissiveIntensity: 0.35 });
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Mesh(starGeo, starMat);
    const layer = Math.floor(i / 8);
    const a = (i % 8) / 8 * Math.PI * 2 + layer * 0.4;
    s.position.set(Math.cos(a) * 0.035 * ((i % 3) / 3 + 0.4), 0.02 + layer * 0.02, Math.sin(a) * 0.035 * ((i % 2) / 2 + 0.5));
    s.rotation.set(i, i * 2, 0);
    s.visible = false;
    jarStars.add(s);
  }
  const jarX = his + 0.22;
  jarStars.position.set(jarX, top, deskZ - 0.1);
  add(group('jar', '星星罐', [jarX, top + 0.3, deskZ - 0.1],
    cyl(0.06, 0.06, 0.18, null, [jarX, top + 0.09, deskZ - 0.1], { material: jarGlass, cast: false }),
    cyl(0.063, 0.063, 0.025, C.lightPink, [jarX, top + 0.19, deskZ - 0.1]),
    jarStars,
  ));
  const notebook = box(0.24, 0.015, 0.18, '#fdfaf4', [his - 0.05, top + 0.008, deskZ + 0.12], { r: 0.004, rotY: 0.15 });
  const notebookCover = box(0.25, 0.006, 0.19, C.babyBlue, [his - 0.05, top + 0.002, deskZ + 0.12], { r: 0.003, rotY: 0.15 });
  const pen = cyl(0.006, 0.006, 0.15, C.lightPink, [his + 0.03, top + 0.02, deskZ + 0.12]);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.6;
  const frameTex = canvasTexture(128, 160, (ctx, W, Hc) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, Hc);
    ctx.fillStyle = '#d9e8f3'; ctx.fillRect(10, 10, W - 20, Hc - 20);
    ctx.fillStyle = '#e58fa7'; ctx.font = `48px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', W / 2, Hc / 2);
  });
  const photo = new THREE.Group();
  photo.add(box(0.13, 0.16, 0.015, '#ffffff', [0, 0, 0], { r: 0.006 }));
  photo.add(texturedPlane(0.11, 0.14, frameTex, [0, 0, 0.009]));
  photo.position.set(his - 0.25, top + 0.08, deskZ - 0.16);
  photo.rotation.x = -0.15;
  const bear = new THREE.Group();
  bear.add(ball(0.04, C.lightPink, [0, 0.04, 0], [1, 1.1, 0.9]), ball(0.032, C.lightPink, [0, 0.11, 0.005]),
    ball(0.012, C.lightPink, [-0.025, 0.14, 0]), ball(0.012, C.lightPink, [0.025, 0.14, 0]), ball(0.005, '#1d1d22', [0, 0.11, 0.036]));
  bear.position.set(his + 0.05, top, deskZ - 0.18);
  scene.add(notebook, notebookCover, shadowed(pen), photo, bear);
  // 小柴的日记本：在小柜子买了以后才出现，叠在蓝色笔记本上
  const diaryBook = new THREE.Group();
  diaryBook.add(
    box(0.15, 0.022, 0.2, '#fdfaf4', [0, 0.013, 0], { r: 0.004 }),
    box(0.16, 0.006, 0.21, C.lightPink, [0, 0.003, 0], { r: 0.003 }),
    box(0.16, 0.006, 0.21, C.lightPink, [0, 0.026, 0], { r: 0.003 }),
    box(0.02, 0.03, 0.212, '#e58fa7', [-0.072, 0.015, 0], { r: 0.004 }),
  );
  const heartTex = canvasTexture(64, 64, (ctx, W, Hc) => {
    ctx.fillStyle = C.lightPink; ctx.fillRect(0, 0, W, Hc); ctx.fillStyle = '#ffffff'; ctx.font = `44px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', W / 2, Hc / 2 + 2);
  });
  const heart = texturedPlane(0.06, 0.06, heartTex, [0.01, 0.0295, 0]);
  heart.rotation.x = -Math.PI / 2;
  diaryBook.add(heart);
  diaryBook.position.set(his - 0.08, top + 0.015, deskZ + 0.11);
  diaryBook.rotation.y = -0.2;
  const diaryGroup = group('diary', '日记本', [his - 0.08, top + 0.25, deskZ + 0.11], diaryBook);
  diaryGroup.visible = false;
  add(diaryGroup);

  // 收藏夹：放在书桌右前角的小盒子，小柴带回来的东西都在里面
  const keepBox = new THREE.Group();
  keepBox.add(
    box(0.19, 0.085, 0.14, C.babyBlue, [0, 0.043, 0], { r: 0.008 }),
    box(0.2, 0.03, 0.15, '#f7f1e8', [0, 0.1, 0], { r: 0.008 }),
    ball(0.016, '#e7c48a', [0, 0.072, 0.074], [1, 1, 0.5]),
  );
  const keepTex = canvasTexture(64, 64, (ctx, W, Hc) => {
    ctx.fillStyle = '#f7f1e8'; ctx.fillRect(0, 0, W, Hc); ctx.fillStyle = '#e58fa7'; ctx.font = `48px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', W / 2, Hc / 2 + 2);
  });
  const keepHeart = texturedPlane(0.07, 0.07, keepTex, [0, 0.1165, 0]);
  keepHeart.rotation.x = -Math.PI / 2;
  keepBox.add(keepHeart);
  keepBox.position.set(his + 0.18, top, deskZ + 0.16);
  keepBox.rotation.y = -0.12;
  const keepGroup = group('collection', '收藏夹', [his + 0.18, top + 0.25, deskZ + 0.16], keepBox);
  keepGroup.visible = false;
  add(keepGroup);

  // 台历：永远“1 天”；点一下翻到对戒进度
  let calendarSide = 0;
  const calTex = canvasTexture(200, 160, () => {});
  const drawCal = (ctx, W, Hc) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, Hc);
    ctx.fillStyle = calendarSide ? C.babyBlue : '#e58fa7'; ctx.fillRect(0, 0, W, 40);
    ctx.fillStyle = '#ffffff'; ctx.font = `600 24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(calendarSide ? '对戒' : '结婚倒计时', W / 2, 21);
    ctx.fillStyle = '#2d3142';
    if (calendarSide) {
      ctx.font = `700 62px ${FONT}`; ctx.fillText(RING_PROGRESS, W / 2, 104);
    } else {
      ctx.font = `700 72px ${FONT}`; ctx.fillText('1', W / 2 - 18, 104);
      ctx.font = `600 28px ${FONT}`; ctx.fillText('天', W / 2 + 34, 116);
    }
  };
  calTex.userData.draw(drawCal);
  const cal = new THREE.Group();
  const calFace = texturedPlane(0.15, 0.12, calTex, [0, 0.065, 0.012]);
  calFace.rotation.x = -0.35;
  cal.add(box(0.16, 0.13, 0.02, '#ffffff', [0, 0.065, 0], { r: 0.005 }), calFace);
  cal.children[0].rotation.x = -0.35;
  const calX = his - 0.42;
  cal.position.set(calX, top, deskZ + 0.05);

  // 信封：发布新内容时出现在台历正前方，她打开之前新功能都锁着
  const envelope = new THREE.Group();
  const paperMat = mat('#fbf3e6');
  envelope.add(box(0.16, 0.008, 0.105, null, [0, 0.004, 0], { r: 0.003, material: paperMat }));
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.08, 0); flapShape.lineTo(0.08, 0); flapShape.lineTo(0, -0.06); flapShape.lineTo(-0.08, 0);
  const flap = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), mat('#f2e6d2'));
  flap.rotation.x = -Math.PI / 2;
  flap.position.set(0, 0.0095, -0.052);
  envelope.add(flap);
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.014, 20), mat('#e58fa7'));
  seal.rotation.x = -Math.PI / 2;
  seal.position.set(0, 0.0105, 0.004);
  envelope.add(seal);
  envelope.position.set(calX, top, deskZ + 0.2);
  envelope.rotation.y = 0.12;
  const envHit = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.18), new THREE.MeshBasicMaterial({ visible: false }));
  envHit.position.copy(envelope.position);
  const envelopeGroup = group('envelope', null, [calX, top + 0.2, deskZ + 0.2], envelope, envHit);
  envelopeGroup.visible = false;
  add(envelopeGroup);
  cal.rotation.y = 0.35;
  add(group('calendar', null, [calX, top + 0.25, deskZ + 0.05], cal));
  function flipCalendar() {
    calendarSide = 1 - calendarSide;
    calTex.userData.draw(drawCal);
  }

  // —— 左墙：小地图、留言板、小柜子（上面放机器人）——
  const { cabinet } = LAYOUT;
  const cabX = cabinet.x;
  const cabZ = cabinet.z;
  const robot = robotFigure();
  robot.position.set(cabX, 0.75, cabZ);
  robot.rotation.y = Math.PI / 2 - 0.3;
  add(group('shop', '小柜子', [cabX, 1.25, cabZ],
    box(0.45, 0.75, 0.75, C.wood, [cabX, 0.375, cabZ]),
    box(0.01, 0.3, 0.66, '#9c7a5e', [cabX + 0.23, 0.55, cabZ], { r: 0.005 }),
    box(0.01, 0.3, 0.66, '#9c7a5e', [cabX + 0.23, 0.2, cabZ], { r: 0.005 }),
    cyl(0.02, 0.02, 0.02, '#e7c48a', [cabX + 0.24, 0.55, cabZ]),
    cyl(0.02, 0.02, 0.02, '#e7c48a', [cabX + 0.24, 0.2, cabZ]),
    robot,
  ));
  // 拖把：在小柜子买了以后靠在柜子旁边，点一下开始拖地
  const mop = new THREE.Group();
  mop.add(
    cyl(0.014, 0.014, 1.15, '#d9b48c', [0, 0.65, 0], { seg: 12 }),
    box(0.24, 0.04, 0.07, '#7fb6de', [0, 0.09, 0], { r: 0.015 }),
    ...[-0.09, -0.045, 0, 0.045, 0.09].map((x) => cyl(0.017, 0.024, 0.09, '#dcecf5', [x, 0.045, 0], { seg: 10 })),
  );
  const mopHit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.2, 0.22), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  mopHit.position.y = 0.6;
  mop.add(mopHit);
  mop.position.set(-2.3, 0, 0.5);
  mop.rotation.z = 0.28;
  const mopGroup = group('mop', '拖把', [-2.5, 1.3, 0.5], mop);
  mopGroup.visible = false;
  add(mopGroup);

  const boardZ = -0.15;
  const notes = [['#f3e0a8', -0.5, 0.28, 0.12], ['#f2c9d4', -0.05, 0.3, -0.08], ['#bcd8ee', 0.45, 0.22, 0.05], ['#e9e2f2', -0.35, -0.25, 0.1], ['#f3e0a8', 0.12, -0.2, -0.06], ['#bcd8ee', 0.55, -0.28, 0.08], ['#f2c9d4', -0.62, -0.05, -0.1]]
    .map(([c, dz, dy, rot]) => {
      const n = box(0.008, 0.22, 0.22, c, [-hx + 0.05, 1.65 + dy, boardZ + dz], { r: 0.003, cast: false });
      n.rotation.x = rot;
      return n;
    });
  // 有 xmww 的新留言时，板子中间多一张带爱心的便签
  const newTex = canvasTexture(128, 128, (ctx, W, Hc) => {
    ctx.fillStyle = '#fff6f0'; ctx.fillRect(0, 0, W, Hc);
    ctx.fillStyle = '#e0698a'; ctx.font = `84px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', W / 2, Hc / 2 + 4);
  });
  const boardNew = texturedPlane(0.3, 0.3, newTex, [-hx + 0.07, 1.7, boardZ + 0.22]);
  boardNew.rotation.set(0, Math.PI / 2, 0);
  boardNew.visible = false;
  add(group('board', '留言板', [-hx + 0.05, 2.32, boardZ],
    box(0.04, 1.15, 1.6, '#a98257', [-hx + 0.02, 1.65, boardZ], { r: 0.015, cast: false }),
    box(0.03, 1.07, 1.52, '#c9a77c', [-hx + 0.03, 1.65, boardZ], { r: 0.01, cast: false }),
    ...notes, boardNew,
  ));

  // —— 拖鞋：粉色随意，黑色整齐 ——
  const slipper = (color, x, z, rot) => box(0.1, 0.04, 0.22, color, [x, 0.02, z], { r: 0.02, rotY: rot });
  scene.add(
    slipper(C.lightPink, -0.42, 0.25, 0.7), slipper(C.lightPink, -0.3, 0.05, -0.35),
    slipper('#1a1b20', bed.x - 0.55, 0.45, 0), slipper('#1a1b20', bed.x - 0.41, 0.45, 0),
  );

  // —— 垃圾桶（小柴带回来的东西可以扔进去，图鉴里还会记着）——
  // 放在左前角（小柜子前面），不挡左边过道，离镜头近、好拖
  const trashPos = new THREE.Vector3(-ROOM.hx + 0.22, 0, 1.62);
  const trash = new THREE.Group();
  trash.add(
    cyl(0.12, 0.1, 0.3, '#dfe3e8', [0, 0.15, 0], { seg: 28 }),
    cyl(0.125, 0.125, 0.02, C.lightPink, [0, 0.305, 0], { seg: 28 }),
  );
  trash.position.copy(trashPos);
  add(group('trash', null, [trashPos.x, 0.5, trashPos.z], trash));

  // —— 小房子窝、狗碗（贴着前边缘）——
  const house = buildHouse();
  add(group('house', '小狗的家', [HOUSE.x, HOUSE.h + 0.55, HOUSE.z], house));
  const toyBall = house.userData.toy;
  function toyBallHome() {
    house.add(toyBall);
    toyBall.position.copy(toyBall.userData.home);
  }
  const [wx, wz] = LAYOUT.bowls.water;
  const [fx, fz] = LAYOUT.bowls.food;
  scene.add(
    cyl(0.1, 0.08, 0.06, C.babyBlue, [wx, 0.03, wz]),
    cyl(0.08, 0.08, 0.01, '#8fc3e8', [wx, 0.055, wz], { cast: false, mat: { roughness: 0.2 } }),
  );
  // 食碗里的狗粮：倒进去才出现，吃完就没了
  const bowlFood = new THREE.Group();
  bowlFood.position.set(fx, 0.054, fz);
  bowlFood.visible = false;
  // 点食碗：碗里有小柴不吃的东西时可以处理掉
  const bowlHit = cyl(0.2, 0.2, 0.3, null, [fx, 0.15, fz], { cast: false, material: new THREE.MeshBasicMaterial({ visible: false }) });
  add(group('bowl', null, [fx, 0.35, fz], cyl(0.1, 0.08, 0.06, C.lightPink, [fx, 0.03, fz]), bowlFood, bowlHit));

  // —— 节日：12 月自动出现小圣诞树 ——
  if (new Date().getMonth() === 11) {
    const { tree } = LAYOUT;
    const t = new THREE.Group();
    t.add(cyl(0.12, 0.1, 0.16, '#c9796a', [0, 0.08, 0]));
    [[0.3, 0.3, 0.34], [0.24, 0.26, 0.52], [0.16, 0.22, 0.68]].forEach(([r, h, y]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 24), mat('#2f5d4a'));
      cone.position.y = y;
      t.add(shadowed(cone));
    });
    const ornament = [C.lightPink, C.babyBlue, '#f5c84c', '#ffffff'];
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4;
      const y = 0.3 + (i % 5) * 0.08;
      const r = 0.24 - (i % 5) * 0.035;
      t.add(ball(0.022, ornament[i % 4], [Math.cos(a) * r, y, Math.sin(a) * r]));
    }
    t.add(ball(0.035, '#f5c84c', [0, 0.84, 0]));
    t.position.set(tree.x, 0, tree.z);
    scene.add(t);
  }

  // —— 灯光 ——
  const hemi = new THREE.HemisphereLight('#ffd9b0', '#3a281e', 0.9);
  const fill = new THREE.PointLight('#ffc79a', 1.6, 8, 1.5);
  fill.position.set(0, 2.5, 1.0);
  const sky = new THREE.DirectionalLight('#7f95c9', 0.35);
  sky.position.set(seat.x, 3.4, -5.0);
  sky.target.position.set(0, 0, 0.8);
  sky.castShadow = true;
  sky.shadow.mapSize.set(2048, 2048);
  sky.shadow.radius = 4;
  sky.shadow.bias = -0.0015;
  Object.assign(sky.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 0.5, far: 14 });
  scene.add(hemi, fill, sky, sky.target);

  // —— 白天 / 晚上 ——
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
    screenMat.emissiveIntensity = day ? 0.25 : 0.55;
    keyboardMat.emissiveIntensity = day ? 0 : 0.35;
    towerMat.emissiveIntensity = day ? 0.1 : 0.6;
    isDay = day;
    applyMoon();
  }

  // 星星罐：按星星数量显示罐子里的星星
  function setJarStars(n) {
    jarStars.children.forEach((s, i) => { s.visible = i < n; });
  }

  // 每 30 秒更新一次：钟、代码
  let acc = 0;
  function update(dt) {
    acc += dt;
    if (acc >= 30) { acc = 0; updaters.forEach((u) => u()); }
  }

  return {
    interactives, lampLight, shadeMat, stars: win.stars, setTheme, update, flipCalendar, setJarStars, toyBall, toyBallHome, houseGroup: house,
    toggleMoonLamp, envelope: envelopeGroup, trashPos, bowlFood, diaryBook: diaryGroup, keepBox: keepGroup, mop: mopGroup, boardNew,
  };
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
