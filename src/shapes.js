// 搭房间用的基础零件：方块、圆柱、球、贴图，还有“合并”（零件再多，手机也只画几次）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// 配色：qq 喜欢深色（黑、蓝），xmww 喜欢浅蓝、浅粉
export const C = {
  floor: '#7d5c41', wallL: '#e4d6c6', wallB: '#dccdbb', panel: '#efe5d8', panelLine: '#e2d5c4',
  wood: '#8b6447', woodDark: '#3b2a22', woodLeg: '#6d4c35', brass: '#e7c48a',
  duvet: '#26324a', sheet: '#1c1e26', pillow: '#f8f6f2',
  rug: '#3e4a66', babyBlue: '#a7cdea', lightPink: '#f2c9d4', cream: '#f3ead9', navy: '#2d3a57',
};
export const FONT = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

const mats = new Map();
export function mat(color, opts = {}) {
  const extra = JSON.stringify(opts);
  const key = color + extra;
  if (!mats.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...opts });
    m.userData.plain = extra === '{}'; // 纯色的可以合并成一块
    mats.set(key, m);
  }
  return mats.get(key);
}
export function shadowed(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; return m; }
export function mesh(geo, color, pos, opts = {}) {
  const m = new THREE.Mesh(geo, opts.material ?? mat(color, opts.mat));
  if (pos) m.position.set(...pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.rotY) m.rotation.y = opts.rotY;
  return shadowed(m, opts.cast ?? true);
}
// 圆角方块
export function box(w, h, d, color, pos, opts = {}) {
  const r = Math.min(opts.r ?? 0.03, w / 2, h / 2, d / 2);
  return mesh(new RoundedBoxGeometry(w, h, d, r > 0.02 ? 2 : 1, r), color, pos, opts);
}
// 直角方块：细线条、小零件用，最省
export function slab(w, h, d, color, pos, opts = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), color, pos, { cast: false, ...opts });
}
export function cyl(rTop, rBottom, h, color, pos, opts = {}) {
  return mesh(new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg ?? 32), color, pos, opts);
}
export function ball(r, color, pos, scale, material) {
  const small = r < 0.03;
  const m = mesh(new THREE.SphereGeometry(r, small ? 10 : 20, small ? 6 : 14), color, pos, { material });
  if (scale) m.scale.set(...scale);
  return m;
}
// 沿着一串点走的细管（电线、滚边）
export function tube(points, r, color, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), opts.closed ?? false);
  return mesh(new THREE.TubeGeometry(curve, opts.seg ?? points.length * 4, r, 6, opts.closed ?? false), color, null, { cast: false, ...opts });
}
export function group(id, label, anchor, ...children) {
  const g = new THREE.Group();
  g.userData = { id, label, anchor: new THREE.Vector3(...anchor) };
  children.forEach((c) => g.add(c));
  return g;
}

// 固定的“随机”：每次打开房间，木纹和花纹都一样
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 用画布画贴图（文字、图案）
export function canvasTexture(w, h, draw, scale = 3) {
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
// 可以一直重复的花纹：sizeX × sizeY 米画一遍
export function pattern(w, h, sizeX, sizeY, draw) {
  const tex = canvasTexture(w, h, draw, 1);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / sizeX, 1 / sizeY);
  tex.anisotropy = 8;
  return tex;
}
export function texturedPlane(w, h, tex, pos, rotY = 0, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...opts }));
  m.position.set(...pos);
  m.rotation.y = rotY;
  m.receiveShadow = true;
  return m;
}
// 按“米”铺花纹，大小不同的方块上花纹也一样大；along：木纹顺着哪个方向
export function metricUV(m, along = 'x') {
  const { position: p, normal: n, uv } = m.geometry.attributes;
  const o = m.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + o.x; const y = p.getY(i) + o.y; const z = p.getZ(i) + o.z;
    const ax = Math.abs(n.getX(i)); const ay = Math.abs(n.getY(i)); const az = Math.abs(n.getZ(i));
    let a; let b;
    if (ay >= ax && ay >= az) [a, b] = [x, z];
    else if (az >= ax) [a, b] = [x, y];
    else [a, b] = [z, y];
    if (along === 'x') uv.setXY(i, a, b); else uv.setXY(i, b, a);
  }
  return m;
}

// 把一组里不会动的零件合并起来：纯色的合成一块（颜色写在顶点上），同一种贴图的合成一块
// 会动、会藏起来的零件写 userData.live = true，就不会被合并
const plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const bins = new Map();
  const done = [];
  (function walk(o) {
    if (o !== root && (o.userData.live || !o.visible)) return;
    if (o.isMesh && !Array.isArray(o.material) && !o.material.transparent && o.material.visible) {
      const plain = !!o.material.userData.plain;
      const tint = o.userData.tint; // 绒毛：材质共用，颜色写在顶点上
      const key = `${plain ? 'plain' : o.material.uuid}|${o.castShadow}|${o.receiveShadow}`;
      if (!bins.has(key)) bins.set(key, { plain: plain || !!tint, material: plain ? plainMat : o.material, cast: o.castShadow, receive: o.receiveShadow, items: [] });
      bins.get(key).items.push(o);
      done.push(o);
    }
    o.children.forEach(walk);
  })(root);
  const v = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const m3 = new THREE.Matrix3();
  const made = [];
  for (const { plain, material, cast, receive, items } of bins.values()) {
    const count = items.reduce((s, o) => s + o.geometry.attributes.position.count, 0);
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const col = plain ? new Float32Array(count * 3) : null;
    const index = [];
    let at = 0;
    for (const o of items) {
      const { position, normal, uv: u } = o.geometry.attributes;
      m4.multiplyMatrices(inv, o.matrixWorld);
      m3.getNormalMatrix(m4);
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(m4).toArray(pos, (at + i) * 3);
        v.fromBufferAttribute(normal, i).applyMatrix3(m3).normalize().toArray(nor, (at + i) * 3);
        if (u) { uv[(at + i) * 2] = u.getX(i); uv[(at + i) * 2 + 1] = u.getY(i); }
        if (col) (o.userData.tint ?? o.material.color).toArray(col, (at + i) * 3);
      }
      const ix = o.geometry.index;
      const n = ix ? ix.count : position.count;
      for (let i = 0; i < n; i++) index.push(at + (ix ? ix.getX(i) : i));
      at += position.count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(index);
    made.push(shadowed(new THREE.Mesh(geo, material), cast));
    made[made.length - 1].receiveShadow = receive;
  }
  for (const o of done) {
    // 下面还挂着别的东西（灯、会动的零件）时，只去掉自己
    for (const c of [...o.children]) if (!done.includes(c)) o.parent.attach(c);
  }
  for (const o of done) { o.removeFromParent(); o.geometry.dispose(); }
  made.forEach((m) => root.add(m));
  return root;
}
