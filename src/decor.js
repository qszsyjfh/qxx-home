// 房间的内饰细节：墙纸、地板、布料、窗帘、家具零件、挂画、圣诞树
// 花纹全部用代码画，没有外部图片
import * as THREE from 'three';
import { C, FONT, mat, mesh, box, slab, cyl, ball, tube, seeded, canvasTexture, pattern, texturedPlane, metricUV } from './shapes.js';

const cloth = (tex, opts) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, ...opts });

// —— 木头：一张灰白木纹，乘上不同的颜色 ——
const grainTex = pattern(512, 512, 0.7, 0.7, (ctx, w, h) => {
  const rnd = seeded(7);
  ctx.fillStyle = '#f2f2f2'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const y = rnd() * h;
    const wave = 2 + rnd() * 5;
    const k = 1 + Math.floor(rnd() * 2);
    const ph = rnd() * 6;
    ctx.strokeStyle = rnd() < 0.65 ? `rgba(70,45,30,${0.05 + rnd() * 0.14})` : `rgba(255,255,255,${0.1 + rnd() * 0.25})`;
    ctx.lineWidth = 0.8 + rnd() * 2.6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * k + ph) * wave);
    ctx.stroke();
  }
});
const woods = new Map();
function woodMat(color) {
  if (!woods.has(color)) woods.set(color, new THREE.MeshStandardMaterial({ color, map: grainTex, roughness: 0.8 }));
  return woods.get(color);
}
export function wood(w, h, d, color, pos, opts = {}) {
  return metricUV(box(w, h, d, null, pos, { r: 0.012, ...opts, material: woodMat(color) }), opts.along);
}

// —— 墙和地板（以后布置房间、刷墙时，换掉 wallMat / floorMat 的贴图就行）——
export function makeWallMat() {
  return cloth(pattern(512, 512, 0.6, 0.6, (ctx, w, h) => {
    ctx.fillStyle = '#e8dccd'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,250,242,0.38)';
    ctx.fillRect(0, 0, w / 4, h); ctx.fillRect(w / 2, 0, w / 4, h);
    // 小花：浅蓝和浅粉交替
    const flower = (x, y, petal) => {
      ctx.strokeStyle = 'rgba(150,165,140,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.quadraticCurveTo(x + 5, y + 24, x - 2, y + 38); ctx.stroke();
      ctx.fillStyle = 'rgba(160,175,150,0.7)';
      ctx.beginPath(); ctx.ellipse(x + 9, y + 25, 8, 3.6, -0.6, 0, 7); ctx.fill();
      ctx.fillStyle = petal;
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - 1.57; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 6.2, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#f6e3b4'; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, 7); ctx.fill();
    };
    flower(64, 90, '#b9d3e6'); flower(320, 90, '#eccad2');
    flower(192, 346, '#eccad2'); flower(448, 346, '#b9d3e6');
  }));
}
export function wallpaper(w, h, material, pos, rotY) {
  const geo = new THREE.PlaneGeometry(w, h);
  const { uv } = geo.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return mesh(geo, null, pos, { material, rotY, cast: false });
}
// 护墙板：一格一格的浅色木板，上下收边。放在 xy 平面里，正面朝 +z
export function wainscot(len, n) {
  const g = new THREE.Group();
  const top = 0.9;
  g.add(
    slab(len, top, 0.012, C.panel, [0, top / 2, 0.006]),
    slab(len, 0.13, 0.034, C.panel, [0, 0.065, 0.017]),
    slab(len, 0.012, 0.04, C.panelLine, [0, 0.136, 0.02]),
    slab(len, 0.075, 0.024, C.panel, [0, top - 0.05, 0.012]),
    box(len, 0.035, 0.055, C.panel, [0, top, 0.027], { r: 0.012, cast: false }),
  );
  const step = len / n;
  for (let i = 0; i <= n; i++) g.add(slab(0.07, top - 0.16, 0.024, C.panel, [THREE.MathUtils.clamp(-len / 2 + i * step, -len / 2 + 0.035, len / 2 - 0.035), top / 2 + 0.04, 0.012]));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * step;
    const w = step - 0.15;
    const h = 0.56;
    for (const [sw, sh, dx, dy] of [[w, 0.01, 0, h / 2], [w, 0.01, 0, -h / 2], [0.01, h, w / 2, 0], [0.01, h, -w / 2, 0]]) g.add(slab(sw, sh, 0.008, C.panelLine, [x + dx, 0.475 + dy, 0.015]));
  }
  // 天花板线
  g.add(slab(len, 0.07, 0.03, C.panel, [0, 2.955, 0.015]), slab(len, 0.02, 0.018, C.panelLine, [0, 2.91, 0.009]));
  return g;
}
// 胡桃木色的宽木板：颜色几乎一样，只有很淡的木纹和细细的板缝
export function makeFloorMat(w, d) {
  const W = 2048;
  const H = Math.round((W * d) / w);
  const tex = canvasTexture(W, H, (ctx) => {
    const rnd = seeded(21);
    const s = W / w; // 1 米多少像素
    const pw = 0.36 * s;
    const tones = ['#9c7656', '#997353', '#9f7959'];
    for (let c = 0; c * pw < W; c++) {
      let y = (c % 2 ? -0.9 : 0) * s;
      for (let k = 0; y < H; k++) {
        const len = 1.8 * s;
        const x = c * pw;
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, pw, len); ctx.clip();
        ctx.fillStyle = tones[(c + k) % 3]; ctx.fillRect(x, y, pw, len);
        for (let i = 0; i < 5; i++) {
          const gx = x + pw * (0.1 + rnd() * 0.8);
          const bend = (rnd() - 0.5) * 20;
          ctx.strokeStyle = 'rgba(92,62,40,0.1)'; ctx.lineWidth = 3 + rnd() * 5;
          ctx.beginPath(); ctx.moveTo(gx, y); ctx.bezierCurveTo(gx + bend, y + len * 0.33, gx - bend, y + len * 0.66, gx + bend * 0.4, y + len); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(78,52,34,0.42)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, pw, len);
        ctx.restore();
        y += len;
      }
    }
  }, 1);
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
}

// —— 地毯：纯色短绒，边上一圈同色的短流苏 ——
export function buildRug(rx, rz, y) {
  const g = new THREE.Group();
  const tex = canvasTexture(1024, 1024, (ctx, W) => {
    const rnd = seeded(11);
    ctx.fillStyle = C.rug; ctx.fillRect(0, 0, W, W);
    ctx.lineCap = 'round'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 16000; i++) { // 只有绒毛的深浅，没有图案
      const x = rnd() * W; const yy = rnd() * W; const a = rnd() * 6.3;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(30,40,64,0.2)' : 'rgba(126,144,182,0.15)';
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + Math.cos(a) * 8, yy + Math.sin(a) * 8); ctx.stroke();
    }
  }, 1);
  const base = cyl(1, 1, y - 0.001, '#37425d', [0, y / 2, 0], { seg: 72, cast: false });
  base.scale.set(rx, 1, rz);
  const face = mesh(new THREE.CircleGeometry(1, 72), null, [0, y, 0], { material: cloth(tex), rot: [-Math.PI / 2, 0, 0], cast: false });
  face.scale.set(rx, rz, 1);
  g.add(base, face);
  const rnd = seeded(3);
  const n = 150;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const len = 0.032 + rnd() * 0.012;
    const t = slab(len, 0.008, 0.014, i % 2 ? '#46536f' : '#3b4763', [Math.cos(a) * (rx + len / 2 - 0.006), 0.007, Math.sin(a) * (rz + len / 2 - 0.006)]);
    t.rotation.y = -Math.atan2(Math.sin(a) / rz, Math.cos(a) / rx) + (rnd() - 0.5) * 0.35;
    g.add(t);
  }
  return g;
}

// —— 布料 ——
// 铺在床上的布：中间是平的，超出床边的部分自然垂下来，带一点褶皱
// area：布在床面上的范围；edge：床的边（x 左右、z 床尾）
export function drape({ x0, x1, z0, z1, ex0, ex1, ez, top, material, ripple = 0.012, seg = [72, 60] }) {
  const R = 0.045;
  const geo = new THREE.PlaneGeometry(1, 1, seg[0], seg[1]);
  const { position: p, uv } = geo.attributes;
  const over = (o) => { // 超出床边多少 → [往外, 往下]
    if (o <= 0) return [o, 0];
    const arc = (R * Math.PI) / 2;
    if (o < arc) return [R * Math.sin(o / R), R * (1 - Math.cos(o / R))];
    return [R + (o - arc) * 0.07, R + (o - arc)];
  };
  for (let i = 0; i < p.count; i++) {
    const x = THREE.MathUtils.lerp(x0, x1, uv.getX(i));
    const z = THREE.MathUtils.lerp(z1, z0, uv.getY(i));
    const [rx, dr] = over(x - (ex1 - R));
    const [lx, dl] = over(ex0 + R - x);
    const [fz, df] = over(z - (ez - R));
    const ds = Math.max(dr, dl);
    const down = Math.hypot(ds, df);
    let px = dr > 0 ? ex1 - R + rx : dl > 0 ? ex0 + R - lx : x;
    let pz = df > 0 ? ez - R + fz : z;
    const hang = Math.min(1, down / 0.16);
    if (ds > 0) px += (dr > 0 ? 1 : -1) * hang * ripple * (1 + Math.sin(z * 19 + Math.sin(z * 7) * 1.4));
    if (df > 0) pz += hang * ripple * (1 + Math.sin(x * 17 + Math.sin(x * 6) * 1.6));
    const wrinkle = (1 - hang) * ripple * 0.6 * (Math.sin(x * 9 + z * 5 + Math.sin(z * 4) * 2) * 0.42 + Math.sin(z * 11 - x * 4) * 0.34 + Math.sin(x * 23 - z * 15 + Math.sin(x * 5) * 2) * 0.24 - 1);
    p.setXYZ(i, px, top - down + wrinkle, pz);
    uv.setXY(i, x, z);
  }
  geo.computeVertexNormals();
  return mesh(geo, null, null, { material });
}
// 纯色棉布：只有细细的织纹
const plainCloth = (color, thread) => cloth(pattern(128, 128, 0.05, 0.05, (ctx, w, h) => {
  ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = thread;
  for (let i = 0; i < 16; i++) { ctx.fillRect(i * 8, 0, 2, h); ctx.fillRect(0, i * 8, w, 2); }
}), { side: THREE.DoubleSide });
export const duvetMat = () => plainCloth('#2f3c5a', 'rgba(140,160,200,0.07)');
export const foldMat = () => plainCloth('#8ba6c4', 'rgba(255,255,255,0.1)');
export const knitMat = (base, line, shade) => cloth(pattern(256, 256, 0.16, 0.16, (ctx, w, h) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = shade; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const cx = x * 32 + 16; const cy = y * 32 + 12;
    ctx.beginPath(); ctx.moveTo(cx - 11, cy - 7); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx + 11, cy - 7); ctx.stroke();
  }
  ctx.fillStyle = line; ctx.fillRect(0, h * 0.06, w, h * 0.1);
}), { side: THREE.DoubleSide });
export const tickingMat = () => cloth(pattern(128, 128, 0.12, 0.12, (ctx, w, h) => {
  ctx.fillStyle = C.babyBlue; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(w * 0.2, 0, w * 0.14, h); ctx.fillRect(w * 0.42, 0, w * 0.05, h);
}));
export const dotMat = (base, dot) => cloth(pattern(128, 128, 0.12, 0.12, (ctx, w, h) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h); ctx.fillStyle = dot;
  for (const [x, y] of [[32, 32], [96, 96]]) { ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill(); }
}));

// 鼓鼓的枕头：中间厚、边上薄，四个角有点翘，一圈滚边
export function cushion(w, d, h, color, trim, material) {
  const g = new THREE.Group();
  const edge = (u, v) => [(w / 2) * u * (1 - 0.09 * (1 - v * v)), (d / 2) * v * (1 - 0.09 * (1 - u * u))];
  for (const side of [1, -1]) {
    const geo = new THREE.PlaneGeometry(2, 2, 18, 18);
    const { position: p, uv } = geo.attributes;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i); const v = p.getY(i) * -side;
      const [x, z] = edge(u, v);
      const t = Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), 0.55);
      p.setXYZ(i, x, side * (h / 2) * t, z);
      uv.setXY(i, x, z);
    }
    geo.computeVertexNormals();
    g.add(mesh(geo, color, null, { material }));
  }
  const pts = [];
  for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
    for (let k = 0; k < 8; k++) { const [x, z] = edge(a[0] + ((b[0] - a[0]) * k) / 8, a[1] + ((b[1] - a[1]) * k) / 8); pts.push([x, 0, z]); }
  }
  g.add(tube(pts, 0.008, trim, { closed: true, seg: 64 }));
  return g;
}

// 有褶皱的窗帘：一块波浪布，x0~x1 宽，从 yTop 垂到 yBottom
export function curtain(x0, x1, yTop, yBottom, z, material, { folds = 5, amp = 0.022, cast = true, tie = null } = {}) {
  const geo = new THREE.PlaneGeometry(1, 1, folds * 8, tie ? 28 : 10);
  const { position: p, uv } = geo.attributes;
  const mid = (x0 + x1) / 2;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i); const v = uv.getY(i);
    const x = THREE.MathUtils.lerp(x0, x1, u);
    const y = THREE.MathUtils.lerp(yBottom, yTop, v);
    let spread = 0.94 + 0.1 * (1 - v);
    if (tie) spread *= 1 - 0.42 * Math.exp(-(((y - tie) / (y > tie ? 0.34 : 0.17)) ** 2)); // 绑带那里收进去
    p.setXYZ(i, mid + (x - mid) * spread, y, z + Math.sin(u * folds * Math.PI * 2) * amp * (0.7 + 0.5 * (1 - v)));
    uv.setXY(i, u * (x1 - x0) * 1.5, v * (yTop - yBottom));
  }
  geo.computeVertexNormals();
  return mesh(geo, null, null, { material, cast });
}
export const curtainMat = () => cloth(pattern(256, 256, 0.3, 0.3, (ctx, w, h) => {
  ctx.fillStyle = C.babyBlue; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (const [x, y] of [[64, 64], [192, 192]]) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 8, 5, a, 0, 7); ctx.fill();
  }
}), { side: THREE.DoubleSide });

// 小盆栽。kind：'leaf' 圆叶子，'cactus' 仙人球，'trail' 垂下来的
export function plant(kind, pot, pos, s = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.04, 0.03, 0.06, pot, [0, 0.03, 0], { seg: 16 }), cyl(0.044, 0.044, 0.014, pot, [0, 0.06, 0], { seg: 16 }), cyl(0.036, 0.036, 0.004, '#4a3527', [0, 0.067, 0], { seg: 12, cast: false }));
  const greens = ['#6f9a6b', '#83ad78', '#5d8a60'];
  if (kind === 'cactus') {
    g.add(ball(0.033, '#6f9a6b', [0, 0.092, 0], [1, 1.1, 1]), ball(0.012, C.lightPink, [0.004, 0.132, 0.004]));
    for (let i = 0; i < 10; i++) { const a = i * 2.4; g.add(slab(0.002, 0.01, 0.002, '#f5f0dc', [Math.cos(a) * 0.033, 0.075 + i * 0.004, Math.sin(a) * 0.033])); }
  } else {
    const n = kind === 'trail' ? 16 : 13;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const trail = kind === 'trail' && i > 8;
      const r = trail ? 0.05 + (i % 3) * 0.006 : 0.012 + (i % 4) * 0.011;
      const y = trail ? 0.055 - ((i - 8) % 4) * 0.022 : 0.085 + (i % 5) * 0.015;
      const leaf = ball(0.02, greens[i % 3], [Math.cos(a) * r, y, Math.sin(a) * r], [1, 0.35, 0.7]);
      leaf.rotation.set(0, -a, trail ? -1.1 : 0.5);
      g.add(leaf);
      if (!trail) g.add(slab(0.002, 0.05, 0.002, '#5d8a60', [Math.cos(a) * r * 0.6, 0.075, Math.sin(a) * r * 0.6]));
    }
  }
  g.position.set(...pos);
  g.scale.setScalar(s);
  return g;
}

// —— 家具 ——
// 抽屉面板：正面朝 +z，中间一个小拉手
export function drawerFront(w, h, color, pos) {
  const g = new THREE.Group();
  g.add(wood(w, h, 0.018, color, [0, 0, 0.009], { r: 0.006, cast: false }));
  const line = '#5f432f';
  const iw = w - 0.06; const ih = h - 0.055;
  for (const [sw, sh, x, y] of [[iw, 0.004, 0, ih / 2], [iw, 0.004, 0, -ih / 2], [0.004, ih, iw / 2, 0], [0.004, ih, -iw / 2, 0]]) g.add(slab(sw, sh, 0.002, line, [x, y, 0.0185]));
  g.add(cyl(0.006, 0.006, 0.014, C.brass, [0, 0, 0.024], { rot: [Math.PI / 2, 0, 0], seg: 10, cast: false }), ball(0.014, C.brass, [0, 0, 0.036]));
  g.position.set(...pos);
  return g;
}
// 床头柜：高 0.5。圆边台面、一个抽屉、下面一格开放的小格子、车出来的小腿
export function nightstand(x, z, w, inside) {
  const g = new THREE.Group();
  const side = '#7f5a40';
  const dark = '#4d3626';
  const fz = 0.17; // 正面
  g.add(
    // 台面：两层圆边
    wood(w + 0.012, 0.022, 0.405, C.wood, [0, 0.489, 0], { r: 0.011 }),
    wood(w - 0.012, 0.014, 0.385, side, [0, 0.472, 0], { r: 0.006 }),
    // 左右侧板、背板、隔板、底板
    wood(0.022, 0.375, 0.35, side, [-w / 2 + 0.023, 0.28, -0.005], { r: 0.005, along: 'y' }),
    wood(0.022, 0.375, 0.35, side, [w / 2 - 0.023, 0.28, -0.005], { r: 0.005, along: 'y' }),
    wood(w - 0.05, 0.375, 0.014, dark, [0, 0.28, -0.17], { r: 0.004 }),
    wood(w - 0.05, 0.02, 0.345, side, [0, 0.305, -0.005], { r: 0.005 }),
    wood(w - 0.05, 0.022, 0.345, C.wood, [0, 0.103, -0.005], { r: 0.005 }),
    slab(w - 0.07, 0.15, 0.3, dark, [0, 0.39, -0.015]),
  );
  // 抽屉：四周留一道缝，面板中间凸起一块，铜拉环
  const dw = w - 0.066;
  g.add(wood(dw, 0.134, 0.02, C.wood, [0, 0.389, fz - 0.004], { r: 0.007 }), wood(dw - 0.05, 0.088, 0.012, '#94694a', [0, 0.389, fz + 0.008], { r: 0.006, cast: false }));
  for (const [sw, sh, sx, sy] of [[dw - 0.042, 0.003, 0, 0.0475], [dw - 0.042, 0.003, 0, -0.0475], [0.003, 0.095, (dw - 0.045) / 2, 0], [0.003, 0.095, -(dw - 0.045) / 2, 0]]) g.add(slab(sw, sh, 0.002, dark, [sx, 0.389 + sy, fz + 0.0065]));
  g.add(
    mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.005, 20), C.brass, [0, 0.397, fz + 0.016], { rot: [Math.PI / 2, 0, 0], cast: false }),
    ball(0.007, C.brass, [0, 0.397, fz + 0.021]),
    mesh(new THREE.TorusGeometry(0.017, 0.0032, 8, 24), C.brass, [0, 0.381, fz + 0.022], { rot: [-0.15, 0, 0] }),
  );
  // 底下一道弧形的花边
  const apron = new THREE.Shape();
  const aw = w / 2 - 0.035;
  apron.moveTo(-aw, 0); apron.lineTo(aw, 0); apron.lineTo(aw, -0.04); apron.quadraticCurveTo(aw * 0.75, -0.012, aw * 0.4, -0.014); apron.quadraticCurveTo(0, -0.04, -aw * 0.4, -0.014); apron.quadraticCurveTo(-aw * 0.75, -0.012, -aw, -0.04);
  g.add(mesh(new THREE.ExtrudeGeometry(apron, { depth: 0.014, bevelEnabled: false, curveSegments: 10 }), side, [0, 0.096, fz - 0.018]));
  // 小腿
  const leg = [[0, 0], [0.011, 0], [0.014, 0.006], [0.011, 0.014], [0.015, 0.04], [0.02, 0.062], [0.014, 0.07], [0.021, 0.078], [0.021, 0.095]].map(([r, y]) => new THREE.Vector2(r, y));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(new THREE.LatheGeometry(leg, 16), C.woodLeg, [sx * (w / 2 - 0.034), 0, sz * 0.145 - 0.004]));
  // 小格子里的东西
  if (inside === 'books') {
    let x0 = -w / 2 + 0.045;
    [[0.026, 0.15, C.navy], [0.02, 0.135, C.lightPink], [0.03, 0.158, '#5d7396'], [0.022, 0.14, C.cream], [0.026, 0.15, C.babyBlue]].forEach(([bw, bh, c]) => {
      g.add(box(bw, bh, 0.12, c, [x0 + bw / 2, 0.114 + bh / 2, 0.08], { r: 0.004 }), slab(bw + 0.0006, 0.005, 0.121, C.brass, [x0 + bw / 2, 0.114 + bh * 0.8, 0.08]), slab(bw - 0.006, 0.002, 0.112, '#fdfaf2', [x0 + bw / 2, 0.1145 + bh, 0.078]));
      x0 += bw + 0.002;
    });
    const lean = box(0.02, 0.14, 0.11, '#d99aa9', [x0 + 0.035, 0.18, 0.08], { r: 0.004 }); lean.rotation.z = 0.3; g.add(lean);
  } else {
    // 藤编小篮子，里面一卷毛线和一条小毯子
    const bw = w - 0.12;
    for (let i = 0; i < 5; i++) g.add(box(bw - (4 - i) * 0.006, 0.02, 0.2 - (4 - i) * 0.006, i % 2 ? '#c79f6e' : '#d8b484', [0, 0.126 + i * 0.018, 0.05], { r: 0.009 }));
    g.add(slab(bw - 0.03, 0.004, 0.17, '#6d4c35', [0, 0.209, 0.05]), ball(0.036, C.babyBlue, [-0.055, 0.223, 0.07]), box(0.11, 0.03, 0.13, C.lightPink, [0.05, 0.218, 0.06], { r: 0.014 }));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.0355, 0.002, 5, 24), '#7fb0d6', [-0.055, 0.223, 0.07], { rot: [i * 0.8, i * 0.5, 0], cast: false }));
  }
  g.position.set(x, 0, z);
  return g;
}

// 电脑椅：坐垫、靠背、扶手、气杆、五个轮子。坐的人朝 -z
export function buildChair(color, piping) {
  const g = new THREE.Group();
  const metal = '#35363d';
  const back = new THREE.Group();
  back.add(
    box(0.4, 0.42, 0.05, color, [0, 0, 0], { r: 0.025 }),
    box(0.33, 0.16, 0.03, color, [0, 0.09, -0.028], { r: 0.015, cast: false }),
    box(0.33, 0.13, 0.04, color, [0, -0.1, -0.03], { r: 0.018, cast: false }),
    tube([[-0.16, 0.17, 0.027], [0.16, 0.17, 0.027], [0.16, -0.17, 0.027], [-0.16, -0.17, 0.027]].flatMap((p, i, a) => { const q = a[(i + 1) % 4]; return [0.06, 0.5, 0.94].map((t) => p.map((v, k) => v + (q[k] - v) * t)); }), 0.004, piping, { closed: true, seg: 48 }),
    box(0.05, 0.3, 0.02, metal, [0, -0.12, 0.034], { r: 0.008 }),
  );
  back.position.set(0, 0.72, 0.2);
  back.rotation.x = 0.1;
  g.add(
    back,
    box(0.42, 0.07, 0.4, color, [0, 0.445, 0], { r: 0.034 }),
    box(0.43, 0.012, 0.41, piping, [0, 0.445, 0], { r: 0.005, cast: false }),
    box(0.26, 0.03, 0.26, metal, [0, 0.4, 0], { r: 0.008 }),
    box(0.05, 0.02, 0.16, metal, [0, 0.4, 0.17], { r: 0.008 }),
    box(0.05, 0.16, 0.02, metal, [0, 0.47, 0.245], { r: 0.008 }),
    cyl(0.018, 0.018, 0.18, '#8e929c', [0, 0.31, 0], { seg: 14 }),
    cyl(0.028, 0.028, 0.2, metal, [0, 0.17, 0], { seg: 14 }),
  );
  for (const s of [-1, 1]) g.add(slab(0.025, 0.16, 0.035, metal, [s * 0.225, 0.52, 0.02], { cast: true }), box(0.05, 0.025, 0.22, metal, [s * 0.225, 0.61, 0], { r: 0.012 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leg = box(0.2, 0.025, 0.035, metal, [Math.cos(a) * 0.1, 0.075, -Math.sin(a) * 0.1], { r: 0.01 });
    leg.rotation.set(0, a, -0.06);
    g.add(leg, ball(0.026, '#1f1f24', [Math.cos(a) * 0.195, 0.028, -Math.sin(a) * 0.195], [1, 1, 0.8]));
  }
  return g;
}
export function slipper(color, inner, x, z, rot, ears) {
  const g = new THREE.Group();
  const sole = cyl(1, 1, 0.018, color, [0, 0.01, 0], { seg: 24 });
  sole.scale.set(0.052, 1, 0.118);
  const pad = cyl(1, 1, 0.004, inner, [0, 0.021, 0], { seg: 24, cast: false });
  pad.scale.set(0.044, 1, 0.108);
  const top = mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), color, [0, 0.015, -0.045]);
  top.scale.set(0.053, 0.05, 0.073);
  g.add(sole, pad, top);
  if (ears) {
    for (const s of [-1, 1]) { const e = ball(0.016, color, [s * 0.02, 0.068, -0.045], [0.7, 1.7, 0.6]); e.rotation.z = -s * 0.25; g.add(e, ball(0.004, '#1d1d22', [s * 0.016, 0.044, -0.098])); }
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

// —— 墙上的画 ——
export function drawShiba(ctx, W, H, bg = '#bcd8ee') {
  const s = W / 200;
  ctx.save(); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.translate(W / 2, H * 0.55); ctx.scale(s, s);
  const el = (x, y, a, b, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, 7); ctx.fill(); };
  const tri = (pts, c) => { ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p) => ctx.lineTo(...p)); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  el(0, 118, 62, 62, 0, '#cf9257'); el(0, 124, 34, 56, 0, '#fff5e6');
  for (const k of [-1, 1]) { tri([[k * 56, -18], [k * 50, -70], [k * 16, -48]], '#cf9257'); tri([[k * 48, -30], [k * 46, -56], [k * 28, -44]], '#f4d5bd'); }
  el(0, 0, 62, 54, 0, '#cf9257');
  el(-32, 20, 30, 27, 0.3, '#fff5e6'); el(32, 20, 30, 27, -0.3, '#fff5e6'); el(0, 24, 30, 24, 0, '#fff5e6');
  el(-25, -26, 8, 5.5, 0.4, '#fff5e6'); el(25, -26, 8, 5.5, -0.4, '#fff5e6');
  el(-24, -4, 6.5, 8, 0, '#2a211d'); el(24, -4, 6.5, 8, 0, '#2a211d'); el(-22, -7, 2.2, 2.6, 0, '#ffffff'); el(26, -7, 2.2, 2.6, 0, '#ffffff');
  el(0, 12, 9, 6.5, 0, '#2a211d'); el(-41, 15, 9, 5.5, 0, 'rgba(240,150,150,0.55)'); el(41, 15, 9, 5.5, 0, 'rgba(240,150,150,0.55)');
  el(0, 31, 7, 9, 0, '#e88a94');
  ctx.strokeStyle = '#2a211d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-17, 22); ctx.quadraticCurveTo(-9, 31, 0, 22); ctx.quadraticCurveTo(9, 31, 17, 22); ctx.stroke();
  ctx.restore();
}
export function drawDuck(ctx, W, H, bg = '#f6dbe2') {
  const s = W / 200;
  ctx.save(); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.translate(W / 2, H / 2); ctx.scale(s, s);
  const el = (x, y, a, b, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, 7); ctx.fill(); };
  el(0, 66, 92, 14, 0, '#a9cfe8'); el(-46, 22, 20, 13, 0.7, '#f3cb3c'); el(-4, 36, 56, 35, 0, '#f7d650'); el(-14, 34, 27, 17, 0.2, '#efc135'); el(32, -18, 33, 32, 0, '#f7d650');
  el(66, -10, 15, 7, 0.1, '#ef8c33'); el(40, -25, 4.6, 5.6, 0, '#2a211d'); el(41.5, -27, 1.5, 1.8, 0, '#fff'); el(26, -8, 7, 4.4, 0, 'rgba(240,140,120,0.5)');
  ctx.restore();
}
function drawMoon(ctx, W, H) {
  ctx.fillStyle = '#27375a'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f6e5b5'; ctx.beginPath(); ctx.arc(W * 0.52, H * 0.46, W * 0.25, 0, 7); ctx.fill();
  ctx.fillStyle = '#27375a'; ctx.beginPath(); ctx.arc(W * 0.63, H * 0.39, W * 0.22, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  for (const [x, y, r] of [[0.2, 0.2, 4], [0.78, 0.3, 5], [0.7, 0.75, 3.5], [0.22, 0.72, 5], [0.85, 0.58, 3], [0.4, 0.14, 3]]) { ctx.beginPath(); ctx.arc(W * x, H * y, r, 0, 7); ctx.fill(); }
}
function drawHeart(ctx, W, H) {
  ctx.fillStyle = '#f9e3e8'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#e0839b'; ctx.font = `${W * 0.6}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', W / 2, H / 2);
}
// 带白卡纸的画框，正面朝 +z
export function picture(w, h, color, draw, pos) {
  const g = new THREE.Group();
  const iw = w - 0.07; const ih = h - 0.07;
  const tex = canvasTexture(256, Math.round((256 * ih) / iw), draw, 1);
  g.add(box(w, h, 0.028, color, [0, 0, 0.014], { r: 0.006 }), slab(w - 0.035, h - 0.035, 0.002, '#fbf8f2', [0, 0, 0.029]), texturedPlane(iw - 0.02, ih - 0.02, tex, [0, 0, 0.031]));
  g.position.set(...pos);
  return g;
}
export const paintings = { shiba: drawShiba, duck: drawDuck, moon: drawMoon };

// 串灯：一根电线，几张夹着的拍立得
export function fairyLights(x, z, half, bulbMat) {
  const g = new THREE.Group();
  const y = (t) => 2.42 - Math.sin(t * Math.PI) * 0.2;
  const pts = [];
  for (let i = 0; i <= 14; i++) pts.push([x - half + (i / 14) * half * 2, y(i / 14), z + 0.03]);
  g.add(tube(pts, 0.004, '#9a8873'));
  pts.forEach(([px, py], i) => g.add(slab(0.008, 0.014, 0.008, '#9a8873', [px, py - 0.008, z + 0.03]), mesh(new THREE.SphereGeometry(0.018, 8, 6), null, [px, py - 0.028 - (i % 2) * 0.006, z + 0.03], { material: bulbMat, cast: false })));
  [[0.2, drawDuck, 0.07], [0.4, drawShiba, -0.05], [0.6, drawHeart, 0.06], [0.8, drawMoon, -0.06]].forEach(([t, draw, tilt]) => {
    const card = new THREE.Group();
    card.add(
      slab(0.15, 0.18, 0.005, '#fdfbf7', [0, -0.09, 0], { cast: true }),
      texturedPlane(0.126, 0.126, canvasTexture(160, 160, (ctx, w, h) => draw(ctx, w, h), 1), [0, -0.077, 0.004]),
      slab(0.014, 0.034, 0.014, '#b98b5e', [0, 0.004, 0.004]),
    );
    card.position.set(x - half + t * half * 2, y(t) - 0.01, z + 0.036);
    card.rotation.z = tilt;
    g.add(card);
  });
  for (const s of [-1, 1]) g.add(ball(0.012, C.brass, [x + s * half, 2.42, z + 0.02]));
  return g;
}

// 挂钟：真的会走，正面朝 +z
export function wallClock() {
  const g = new THREE.Group();
  const face = canvasTexture(256, 256, (ctx, W) => {
    ctx.fillStyle = '#fdfaf4'; ctx.fillRect(0, 0, W, W); ctx.translate(W / 2, W / 2);
    ctx.fillStyle = C.navy; ctx.font = `700 34px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [n, x, y] of [[12, 0, -84], [3, 86, 2], [6, 0, 88], [9, -86, 2]]) ctx.fillText(n, x, y);
    for (let i = 0; i < 12; i++) if (i % 3) { ctx.beginPath(); ctx.arc(Math.sin((i / 12) * Math.PI * 2) * 88, -Math.cos((i / 12) * Math.PI * 2) * 88, 5, 0, 7); ctx.fill(); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, 1);
  const dial = mesh(new THREE.CircleGeometry(0.145, 40), null, [0, 0, 0.036], { material: new THREE.MeshStandardMaterial({ map: face, roughness: 0.8 }), cast: false });
  g.add(cyl(0.17, 0.17, 0.034, C.babyBlue, [0, 0, 0.017], { rot: [Math.PI / 2, 0, 0], seg: 40 }), mesh(new THREE.TorusGeometry(0.158, 0.014, 8, 40), C.babyBlue, [0, 0, 0.034]), dial);
  const hand = (len, w, color, z) => {
    const pivot = new THREE.Group();
    pivot.userData.live = true;
    pivot.add(slab(w, len, 0.004, color, [0, len / 2 - 0.012, 0]));
    pivot.position.z = z;
    g.add(pivot);
    return pivot;
  };
  const hour = hand(0.075, 0.012, C.navy, 0.04);
  const minute = hand(0.11, 0.008, '#e0839b', 0.045);
  g.add(ball(0.01, C.navy, [0, 0, 0.048], [1, 1, 0.5]));
  const tick = () => {
    const now = new Date();
    const m = now.getMinutes() + now.getSeconds() / 60;
    minute.rotation.z = -(m / 60) * Math.PI * 2;
    hour.rotation.z = -((now.getHours() % 12) + m / 60) / 12 * Math.PI * 2;
  };
  tick();
  return { clock: g, tick };
}

// 小书架：一块木板、两个托架，上面放书和盆栽。正面朝 +z
export function bookShelf(len) {
  const g = new THREE.Group();
  g.add(wood(len, 0.028, 0.16, C.wood, [0, 0, 0.08]));
  for (const s of [-1, 1]) g.add(slab(0.016, 0.1, 0.016, C.brass, [s * (len / 2 - 0.1), -0.06, 0.01]), slab(0.016, 0.012, 0.12, C.brass, [s * (len / 2 - 0.1), -0.02, 0.065]));
  const colors = [C.navy, '#1f222b', C.babyBlue, '#5d7396', C.lightPink, C.cream, '#3b4c70', C.babyBlue, '#d99aa9'];
  let x = -len / 2 + 0.07;
  colors.forEach((c, i) => {
    const w = 0.024 + (i % 3) * 0.006;
    const h = 0.15 + ((i * 7) % 5) * 0.013;
    const b = box(w, h, 0.11, c, [x + w / 2, 0.014 + h / 2, 0.075], { r: 0.004 });
    const line = slab(w + 0.0006, 0.005, 0.1105, i % 2 ? '#f3ead9' : C.brass, [x + w / 2, 0.014 + h * 0.8, 0.0753]);
    if (i === colors.length - 1) { b.rotation.z = line.rotation.z = 0.2; b.position.x += 0.02; line.position.x += 0.01; line.visible = false; }
    g.add(b); if (line.visible) g.add(line);
    x += w + 0.002;
  });
  g.add(plant('trail', C.lightPink, [len / 2 - 0.12, 0.014, 0.085], 1.05));
  return g;
}

// 圣诞树：一层层的枝叶、会闪的小彩灯、礼物盒
export function christmasTree() {
  const g = new THREE.Group();
  const greens = ['#2c5745', '#33634e', '#2c5745', '#3a6d56', '#33634e'];
  g.add(cyl(0.035, 0.045, 0.2, '#6b4a34', [0, 0.14, 0], { seg: 12 }), cyl(0.105, 0.08, 0.12, '#c9796a', [0, 0.065, 0], { seg: 20 }), cyl(0.11, 0.11, 0.018, '#f3ead9', [0, 0.125, 0], { seg: 20 }));
  const tiers = [[0.3, 0.26, 0.31], [0.255, 0.24, 0.44], [0.205, 0.22, 0.56], [0.155, 0.2, 0.67], [0.1, 0.17, 0.78]];
  tiers.forEach(([r, h, y], t) => {
    const n = 26;
    const geo = new THREE.ConeGeometry(r, h, n, 2, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.5 - p.getY(i) / h; // 0 尖 → 1 底
      const j = Math.round((Math.atan2(p.getX(i), p.getZ(i)) / (Math.PI * 2)) * n + n) % n;
      const f = j % 2 ? 1 : 1 - 0.2 * k;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) - (j % 2 ? 0.035 * k * k : 0), p.getZ(i) * f);
    }
    geo.computeVertexNormals();
    g.add(mesh(geo, null, [0, y, 0], { material: mat(greens[t], { side: THREE.DoubleSide }), rotY: t * 0.4 }));
  });
  const colors = [C.lightPink, C.babyBlue, '#f5c84c', '#ffffff'];
  const at = (a, t, out) => { const [r, h, y] = tiers[t]; return [Math.cos(a) * r * out, y - h / 2 + h * (1 - out) + 0.005, Math.sin(a) * r * out]; };
  for (let i = 0; i < 20; i++) g.add(ball(0.019 + (i % 3) * 0.003, colors[i % 4], at(i * 2.4, i % 5, 0.86)));
  const bulbs = ['#ffcf7a', '#ff9db4', '#9cd2ff'].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1 }));
  for (let i = 0; i < 36; i++) g.add(mesh(new THREE.SphereGeometry(0.0095, 8, 6), null, at(i * 1.15 + 0.5, i % 5, 0.97), { material: bulbs[i % 3], cast: false }));
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? 0.024 : 0.055; star.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 });
  g.add(mesh(starGeo, '#f5c84c', [0, 0.9, 0], { mat: { emissive: '#c98a1b', emissiveIntensity: 0.5 }, rotY: 0.75 }));
  const gift = (w, h, color, ribbon, x, z, rot) => {
    const b = new THREE.Group();
    b.add(box(w, h, w, color, [0, h / 2, 0], { r: 0.006 }), slab(w * 0.18, h + 0.004, w + 0.004, ribbon, [0, h / 2, 0]), slab(w + 0.004, h + 0.004, w * 0.18, ribbon, [0, h / 2, 0]));
    for (const s of [-1, 1]) { const bow = ball(0.02, ribbon, [s * 0.018, h + 0.012, 0], [1.1, 0.6, 0.6]); bow.rotation.z = s * 0.5; b.add(bow); }
    b.position.set(x, 0, z); b.rotation.y = rot;
    return b;
  };
  g.add(gift(0.13, 0.1, C.babyBlue, '#ffffff', 0.21, 0.1, 0.4), gift(0.1, 0.13, C.lightPink, '#c9796a', 0.05, 0.22, -0.2), gift(0.09, 0.06, C.navy, '#f5c84c', 0.2, 0.22, 0.9));
  return { tree: g, twinkle: (t) => bulbs.forEach((m, i) => { m.emissiveIntensity = 0.75 + 0.6 * Math.sin(t * 1.6 + i * 2.1); }) };
}

// 小柜子：高 0.75，正面朝 +x，两层抽屉
export function cabinet(x, z) {
  const line = '#5f432f';
  const parts = [
    wood(0.45, 0.035, 0.75, C.wood, [x, 0.7325, z], { r: 0.014 }),
    wood(0.41, 0.6, 0.71, '#7f5a40', [x, 0.415, z]),
    wood(0.4, 0.03, 0.7, '#6d4c35', [x, 0.1, z]),
  ];
  for (const y of [0.56, 0.265]) {
    parts.push(wood(0.018, 0.27, 0.66, C.wood, [x + 0.212, y, z], { r: 0.006, cast: false }));
    for (const [h, w, dy, dz] of [[0.004, 0.58, 0.1, 0], [0.004, 0.58, -0.1, 0], [0.2, 0.004, 0, 0.29], [0.2, 0.004, 0, -0.29]]) parts.push(slab(0.002, h, w, line, [x + 0.2215, y + dy, z + dz]));
    for (const s of [-1, 1]) parts.push(ball(0.019, C.brass, [x + 0.238, y, z + s * 0.16]));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.022, 0.014, 0.09, C.woodLeg, [x + sx * 0.165, 0.045, z + sz * 0.3], { seg: 10 }));
  // 柜子上：小盆栽、两本书
  parts.push(plant('leaf', '#f3ead9', [x - 0.05, 0.75, z - 0.25], 1.3), box(0.16, 0.026, 0.12, C.navy, [x, 0.763, z + 0.25], { r: 0.004 }), box(0.145, 0.022, 0.11, C.lightPink, [x + 0.004, 0.787, z + 0.25], { r: 0.004, rotY: 0.18 }));
  return parts;
}
export const corkMat = () => cloth(pattern(256, 256, 0.4, 0.4, (ctx, w, h) => {
  const rnd = seeded(5);
  ctx.fillStyle = '#cba87d'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { ctx.fillStyle = rnd() < 0.5 ? `rgba(120,82,48,${0.12 + rnd() * 0.25})` : `rgba(240,214,176,${0.15 + rnd() * 0.25})`; ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 0.8 + rnd() * 1.4, rnd() * 3, 0, 7); ctx.fill(); }
}));

// —— 床头柜上的东西 ——
// 车削出来的形状：一串 [半径, 高度]
const lathe = (pts, color, pos, opts = {}) => mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), opts.seg ?? 36), color, pos, opts);
export function cup(color, inner, drink, pos, rotY) {
  const g = new THREE.Group();
  g.add(
    lathe([[0, 0], [0.027, 0], [0.031, 0.004], [0.035, 0.03], [0.036, 0.08], [0.0345, 0.083], [0.0325, 0.08]], color, null),
    lathe([[0.0325, 0.08], [0.0315, 0.06]], inner, null, { mat: { side: THREE.DoubleSide }, cast: false }),
    mesh(new THREE.CircleGeometry(0.0322, 28), drink, [0, 0.072, 0], { rot: [-Math.PI / 2, 0, 0], cast: false }),
    tube([[0.034, 0.066, 0], [0.056, 0.064, 0], [0.061, 0.044, 0], [0.052, 0.026, 0], [0.034, 0.023, 0]], 0.0052, color, { cast: true }),
    mesh(new THREE.TorusGeometry(0.0358, 0.0016, 6, 36), inner, [0, 0.062, 0], { rot: [Math.PI / 2, 0, 0], cast: false }),
  );
  g.position.set(...pos); g.rotation.y = rotY;
  return g;
}
// 杯垫 / 蕾丝垫：一圈小圆边
export function doily(r, color, pos) {
  const g = new THREE.Group();
  g.add(cyl(r, r, 0.003, color, [0, 0.0015, 0], { seg: 32, cast: false }));
  const n = Math.round(r * 260);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.add(cyl(r * 0.13, r * 0.13, 0.003, color, [Math.cos(a) * r, 0.0015, Math.sin(a) * r], { seg: 10, cast: false })); }
  g.add(mesh(new THREE.TorusGeometry(r * 0.78, 0.0012, 4, 36), '#d9cdbb', [0, 0.003, 0], { rot: [Math.PI / 2, 0, 0], cast: false }));
  g.position.set(...pos);
  return g;
}
// 月球表面
export const moonTexture = () => canvasTexture(512, 256, (ctx, w, h) => {
  const rnd = seeded(9);
  ctx.fillStyle = '#fff3d2'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w; const y = h * 0.12 + rnd() * h * 0.76; const r = 4 + rnd() * rnd() * 34;
    for (const dx of [-w, 0, w]) {
      const s = ctx.createRadialGradient(x + dx, y, r * 0.2, x + dx, y, r);
      s.addColorStop(0, 'rgba(196,160,104,0.5)'); s.addColorStop(0.75, 'rgba(206,172,118,0.36)'); s.addColorStop(0.88, 'rgba(255,250,232,0.5)'); s.addColorStop(1, 'rgba(255,250,232,0)');
      ctx.fillStyle = s; ctx.beginPath(); ctx.arc(x + dx, y, r, 0, 7); ctx.fill();
    }
  }
}, 1);
// 月亮灯的木头底座：三只小脚托着
export function moonStand(pos) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.045, 0], [0.047, 0.006], [0.04, 0.012], [0.024, 0.016], [0.026, 0.026], [0.0, 0.026]], '#a8754c', null), mesh(new THREE.TorusGeometry(0.034, 0.005, 8, 28), '#a8754c', [0, 0.028, 0], { rot: [Math.PI / 2, 0, 0] }), cyl(0.005, 0.005, 0.004, C.brass, [0.033, 0.0115, 0.02], { seg: 12 }));
  g.position.set(...pos);
  return g;
}
export function bookWithGlasses(pos, rotY) {
  const g = new THREE.Group();
  g.add(box(0.13, 0.005, 0.09, '#5d7396', [0, 0.0025, 0], { r: 0.002 }), slab(0.122, 0.014, 0.083, '#fdfaf2', [0.002, 0.012, 0], { cast: true }), box(0.13, 0.005, 0.09, '#5d7396', [0, 0.0215, 0], { r: 0.002 }), slab(0.006, 0.02, 0.09, '#4b5f80', [-0.063, 0.012, 0]), slab(0.07, 0.001, 0.004, C.brass, [0, 0.0245, -0.025]), slab(0.05, 0.001, 0.003, C.brass, [0, 0.0245, -0.016]), slab(0.008, 0.001, 0.05, '#d9737f', [0.035, 0.0115, 0.055]));
  for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.014, 0.0016, 6, 24), '#2a2c33', [s * 0.018, 0.027, 0.012], { rot: [Math.PI / 2, 0, 0], cast: false }), slab(0.0018, 0.0018, 0.045, '#2a2c33', [s * 0.031, 0.027, -0.01]));
  g.add(slab(0.008, 0.0018, 0.0018, '#2a2c33', [0, 0.027, 0.01]));
  g.position.set(...pos); g.rotation.y = rotY;
  return g;
}
// 香薰蜡烛
export function candleJar(pos) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.024, 0], [0.026, 0.004], [0.026, 0.044], [0.024, 0.046], [0.0235, 0.036], [0, 0.036]], C.babyBlue, null, { seg: 24 }), cyl(0.0235, 0.0235, 0.002, '#fbf3e6', [0, 0.037, 0], { seg: 24, cast: false }), cyl(0.0012, 0.0012, 0.01, '#3a2c22', [0, 0.043, 0], { seg: 6 }), slab(0.026, 0.018, 0.002, '#fdfaf2', [0.0, 0.022, 0.0255]), slab(0.014, 0.002, 0.0022, '#c98fa0', [0, 0.024, 0.0257]));
  g.position.set(...pos); g.rotation.y = 0.5;
  return g;
}
// 复古收音机。放在原点，正面朝 +z
export function radio() {
  const g = new THREE.Group();
  const f = 0.06; // 正面
  g.add(
    wood(0.32, 0.17, 0.12, '#a8714a', [0, 0.1, 0], { r: 0.03 }),
    box(0.282, 0.134, 0.01, '#f1e4cd', [0, 0.1, f - 0.001], { r: 0.005, cast: false }),
  );
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.009, 0.007, 0.018, C.woodLeg, [sx * 0.12, 0.009, sz * 0.035], { seg: 12 }));
  // 喇叭：布网、铜圈
  g.add(cyl(0.049, 0.049, 0.004, '#4a3325', [-0.076, 0.1, f + 0.005], { rot: [Math.PI / 2, 0, 0], cast: false }), mesh(new THREE.TorusGeometry(0.05, 0.0042, 10, 40), C.brass, [-0.076, 0.1, f + 0.006], { cast: false }), ball(0.009, C.brass, [-0.076, 0.1, f + 0.006], [1, 1, 0.5]));
  for (let i = -5; i <= 5; i++) { const l = Math.sqrt(0.047 ** 2 - (i * 0.008) ** 2) * 2; g.add(slab(l, 0.0022, 0.002, '#a98560', [-0.076, 0.1 + i * 0.008, f + 0.0075])); }
  // 调频刻度
  const dial = canvasTexture(240, 88, (ctx, w, h) => {
    ctx.fillStyle = '#ffedc4'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6d4c35'; ctx.fillStyle = '#6d4c35'; ctx.lineWidth = 2; ctx.font = '600 17px sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i <= 20; i++) { ctx.beginPath(); ctx.moveTo(14 + i * 10.6, 48); ctx.lineTo(14 + i * 10.6, i % 5 ? 58 : 66); ctx.stroke(); }
    ['88', '94', '100', '108'].forEach((t, i) => ctx.fillText(t, 26 + i * 62, 34));
    ctx.fillStyle = '#d9534f'; ctx.fillRect(146, 10, 3, 68);
  }, 1);
  g.add(box(0.116, 0.05, 0.006, C.brass, [0.07, 0.126, f + 0.005], { r: 0.003, cast: false }), mesh(new THREE.PlaneGeometry(0.106, 0.04), null, [0.07, 0.126, f + 0.0085], { material: new THREE.MeshStandardMaterial({ map: dial, emissive: '#ffffff', emissiveMap: dial, emissiveIntensity: 0.22, roughness: 0.4 }), cast: false }));
  // 旋钮：一圈小齿、一道白线
  for (const [x, r] of [[0.036, 0.017], [0.104, 0.017]]) {
    g.add(cyl(r, r + 0.002, 0.016, '#5a3d2b', [x, 0.068, f + 0.012], { rot: [Math.PI / 2, 0, 0], seg: 14 }), cyl(r * 0.72, r * 0.72, 0.003, C.brass, [x, 0.068, f + 0.021], { rot: [Math.PI / 2, 0, 0], seg: 20, cast: false }), slab(0.002, 0.01, 0.002, '#5a3d2b', [x + 0.002, 0.073, f + 0.023]));
  }
  g.add(cyl(0.005, 0.005, 0.006, '#d9737f', [0.07, 0.068, f + 0.007], { rot: [Math.PI / 2, 0, 0], seg: 12, cast: false }));
  // 皮提手、天线
  g.add(tube([[-0.12, 0.178, 0], [-0.112, 0.212, 0], [-0.07, 0.226, 0], [0.07, 0.226, 0], [0.112, 0.212, 0], [0.12, 0.178, 0]], 0.0075, '#5f3f2c', { cast: true }));
  for (const s of [-1, 1]) g.add(cyl(0.011, 0.012, 0.012, C.brass, [s * 0.12, 0.184, 0], { seg: 14 }));
  const ant = new THREE.Group();
  ant.add(cyl(0.0042, 0.0042, 0.13, '#c9ccd2', [0, 0.065, 0], { seg: 10 }), cyl(0.0028, 0.0028, 0.12, '#dfe2e7', [0, 0.18, 0], { seg: 10 }), ball(0.006, '#dfe2e7', [0, 0.243, 0]), ball(0.009, '#8e929c', [0, 0, 0]));
  ant.position.set(0.13, 0.18, -0.04); ant.rotation.z = -0.5;
  g.add(ant);
  return g;
}

// —— 毛绒玩偶 ——
const fuzz = canvasTexture(256, 256, (ctx, w, h) => {
  const rnd = seeded(17);
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(0, 0, w, h); ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w; const y = rnd() * h; const a = 1.2 + rnd() * 0.9;
    ctx.strokeStyle = rnd() < 0.55 ? 'rgba(150,138,124,0.075)' : 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); ctx.stroke();
  }
}, 1);
const plushMats = new Map();
function plush(color) {
  if (!plushMats.has(color)) plushMats.set(color, new THREE.MeshStandardMaterial({ color, map: fuzz, roughness: 1 }));
  return plushMats.get(color);
}
const soft = (r, color, pos, scale = [1, 1, 1], rot, seg = 22) => {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), null, pos, { material: plush(color), rot });
  m.scale.set(...scale);
  return m;
};
const thread = (pts, r = 0.0016, color = '#3a2c28') => tube(pts, r, color, { seg: pts.length * 5 });

// 长绒毛：在外面套几层带小孔的壳，越往外毛越细，边缘就是毛茸茸的
const FUR_LAYERS = 8;
const furTex = pattern(256, 256, 1, 1, (ctx, w, h) => {
  const rnd = seeded(29);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighten';
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * w; const y = rnd() * h; const r = 3.4 + rnd() * 3.2; const top = Math.round(130 + rnd() * 125);
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (x + dx < -8 || x + dx > w + 8 || y + dy < -8 || y + dy > h + 8) continue;
      const s = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      s.addColorStop(0, `rgb(${top},${top},${top})`); s.addColorStop(1, '#000');
      ctx.fillStyle = s; ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill();
    }
  }
});
furTex.colorSpace = THREE.NoColorSpace;
const furMats = Array.from({ length: FUR_LAYERS }, (_, i) => new THREE.MeshStandardMaterial({ alphaMap: furTex, alphaTest: 0.14 + (i / FUR_LAYERS) * 0.62, vertexColors: true, roughness: 1 }));
// 一团毛：r 半径、scale 压扁拉长、len 毛长
function fur(r, color, pos, scale = [1, 1, 1], { rot, len = 0.013, seg = 20, shape } = {}) {
  const g = new THREE.Group();
  const base = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
  base.scale(...scale);
  if (shape) { // 捏一捏形状
    const b = base.attributes.position;
    for (let k = 0; k < b.count; k++) b.setXYZ(k, ...shape(b.getX(k), b.getY(k), b.getZ(k)));
    base.computeVertexNormals();
  }
  g.add(mesh(base, null, null, { material: plush(color) }));
  const { position: p, normal: n, uv } = base.attributes;
  const ru = Math.max(1, Math.round((Math.PI * 2 * r * (scale[0] + scale[2]) / 2) / 0.085));
  const rv = Math.max(1, Math.round((Math.PI * r * scale[1]) / 0.085));
  const c = new THREE.Color(color);
  for (let i = 0; i < FUR_LAYERS; i++) {
    const t = (i + 1) / FUR_LAYERS;
    const geo = base.clone();
    const q = geo.attributes.position; const u = geo.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k); const y = p.getY(k); const z = p.getZ(k);
      // 有的地方长一点有的短一点，毛尖往下垂、稍微打卷
      const l = len * t * (0.86 + 0.2 * Math.sin(x * 130 + y * 70) * Math.cos(z * 120 - y * 50));
      const b = len * t * t * 0.42;
      q.setXYZ(k, x + n.getX(k) * l + Math.sin(y * 90 + z * 60) * b * 0.5, y + n.getY(k) * l - b, z + n.getZ(k) * l + Math.cos(x * 90 + y * 60) * b * 0.5);
      u.setXY(k, uv.getX(k) * ru, uv.getY(k) * rv);
    }
    const shell = new THREE.Mesh(geo, furMats[i]);
    shell.receiveShadow = true;
    shell.userData.tint = c.clone().multiplyScalar(0.8 + 0.24 * t); // 毛根深一点，毛尖亮一点
    g.add(shell);
  }
  g.position.set(...pos);
  if (rot) g.rotation.set(...rot);
  return g;
}

// 抱在怀里的小熊：短绒，头上有拼缝
function teddy() {
  const g = new THREE.Group();
  const tan = '#d3a47c';
  const seam = '#b98a63';
  g.add(
    soft(0.034, tan, [0, 0.036, 0], [0.95, 1.1, 0.85]),
    soft(0.041, tan, [0, 0.095, 0.004], [1.05, 0.95, 0.95]),
    soft(0.021, '#dcb18c', [0, 0.085, 0.036], [1.15, 0.85, 0.8]),
    ball(0.0062, '#4b4d55', [0, 0.092, 0.0535], [1.25, 0.9, 0.6]),
    thread([[0, 0.135, 0.004], [0, 0.126, 0.027], [0, 0.108, 0.04]], 0.0009, seam),
    thread([[-0.036, 0.113, 0.006], [-0.02, 0.117, 0.028], [0, 0.112, 0.039], [0.02, 0.117, 0.028], [0.036, 0.113, 0.006]], 0.0009, seam),
    thread([[0, 0.066, 0.026], [0, 0.04, 0.0295], [0, 0.015, 0.022]], 0.0009, seam),
  );
  for (const s of [-1, 1]) g.add(
    soft(0.0165, tan, [s * 0.036, 0.124, 0], [1, 1, 0.6]), soft(0.0105, '#e2bd9c', [s * 0.036, 0.1235, 0.006], [1, 1, 0.55]),
    ball(0.0037, '#3b3d45', [s * 0.0185, 0.1, 0.0405], [0.85, 1.15, 0.6]),
    soft(0.0135, tan, [s * 0.041, 0.05, 0.012], [0.9, 0.9, 1.9], [0.25, s * 0.5, 0]),
    soft(0.0155, tan, [s * 0.026, 0.014, 0.03], [0.95, 0.95, 1.7], [0, s * 0.3, 0]),
    ball(0.0098, '#c08f68', [s * 0.0335, 0.0145, 0.0535], [1, 1, 0.35]),
  );
  return g;
}

// 坐着的兔子：照着她的那只做的。宽圆头、两只大竖耳、小黑眼、叉叉嘴、灰棕色小兔印花衣服，抱着小熊
export function bunnyPlush() {
  const g = new THREE.Group();
  const white = '#fffaf4';
  const ink = '#26272c';
  // 衣服上的小兔子剪影（原创的小图案）
  const print = canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ab9688'; ctx.fillRect(0, 0, w, h);
    const el = (x, y, a, b, r = 0) => { ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, 7); ctx.fill(); };
    ctx.fillStyle = '#fbf5ee';
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      const x = 42 + i * 85.33 + (j ? 42 : 0); const y = 88 + j * 92;
      for (const dx of x > w - 30 ? [0, -w] : [0]) { el(x + dx - 6, y - 25, 4.8, 14, -0.1); el(x + dx + 6, y - 25, 4.8, 14, 0.1); el(x + dx, y - 7, 13, 11); el(x + dx, y + 13, 11.5, 14); el(x + dx - 9, y + 24, 5.5, 5); el(x + dx + 9, y + 24, 5.5, 5); }
    }
  }, 1);
  print.wrapS = THREE.RepeatWrapping;
  const suit = cloth(print);
  g.add(
    lathe([[0, 0], [0.055, 0.002], [0.083, 0.02], [0.092, 0.055], [0.086, 0.1], [0.069, 0.142], [0.048, 0.17], [0, 0.18]], null, null, { material: suit }),
    thread([[0, 0.016, 0.079], [0, 0.055, 0.0925], [0, 0.1, 0.0865], [0, 0.14, 0.07]], 0.0009, '#8f7b6e'),
    // 头：比身体还宽
    fur(0.102, white, [0, 0.238, 0.008], [1.12, 0.9, 0.92], { len: 0.012, seg: 30 }),
    fur(0.03, white, [0, 0.045, -0.09], [1, 1, 1], { seg: 14 }),
  );
  for (const s of [-1, 1]) {
    // 又粗又高的耳朵，靠得很近，稍微往外
    g.add(fur(0.036, white, [s * 0.046, 0.385, -0.006], [1.02, 2.65, 0.76], { rot: [-0.04, 0, -s * 0.07], len: 0.011, seg: 20 }));
    // 眼睛：绣的竖椭圆，离得很开，位置偏低
    g.add(ball(0.0105, ink, [s * 0.056, 0.23, 0.1015], [0.82, 1.3, 0.6], null));
    // 短短的袖子，毛茸茸的手往两边伸
    const sleeve = mesh(new THREE.SphereGeometry(0.034, 18, 12), '#ab9688', [s * 0.068, 0.134, 0.012], { rot: [0, 0, s * 0.5] });
    sleeve.scale.set(1.1, 0.8, 0.85);
    g.add(sleeve, fur(0.029, white, [s * 0.112, 0.128, 0.026], [1.4, 0.86, 0.9], { rot: [0, -s * 0.4, -s * 0.12], seg: 16 }));
    // 脚：两个大毛球
    g.add(fur(0.046, white, [s * 0.069, 0.046, 0.094], [1, 0.97, 1], { len: 0.014, seg: 20 }));
  }
  // 叉叉嘴
  g.add(thread([[-0.0165, 0.2125, 0.1165], [0, 0.2045, 0.1195], [0.0165, 0.1965, 0.1145]], 0.0021, ink), thread([[-0.0165, 0.1965, 0.1145], [0, 0.2045, 0.1195], [0.0165, 0.2125, 0.1165]], 0.0021, ink));
  const bear = teddy();
  bear.position.set(0.112, 0.06, 0.085);
  bear.rotation.set(-0.1, 0.3, -0.4);
  g.add(bear);
  return g;
}

// 趴着的小狗玩偶：照着她的那只做的。长长的头、鼓鼓的大嘴筒，黑鼻子在最前端，小眼睛陷在毛里，爪子上有黑色缝线
export function dogPlush(brown) {
  const g = new THREE.Group();
  const white = '#fffaf3';
  const ink = '#1d1917';
  // 爪子上的三道缝线：沿着毛球表面从上面弯到前面
  const claws = (paw, rx, ry, rz) => {
    for (const k of [-1, 0, 1]) {
      const x = k * rx * 0.36;
      const w = Math.sqrt(1 - 0.36 * 0.36 * k * k);
      paw.add(thread([0.95, 0.7, 0.45, 0.2].map((a) => [x, Math.sin(a) * ry * w, Math.cos(a) * rz * w]), 0.0016));
    }
  };
  g.add(
    fur(0.068, white, [0, 0.064, -0.035], [1.1, 0.94, 1.4], { seg: 22 }),
    fur(0.026, brown, [-0.02, 0.1215, -0.05], [1.15, 0.42, 1.2], { rot: [-0.1, 0.4, 0.28], len: 0.011, seg: 14 }),
    fur(0.018, white, [0, 0.098, -0.128], [0.9, 1.15, 0.9], { seg: 12 }),
  );
  // 头是一整块：后面是高一点的额头，往前慢慢变宽变圆，成为大嘴筒
  const R = [0.06, 0.05, 0.086];
  const shape = (x, y, z) => { const t = z / R[2]; return [x * (1 + 0.13 * t), y * (1 - 0.04 * t) + 0.013 * (1 - t) * (y > 0 ? y / R[1] : 0), z]; };
  const on = (x, t, up) => { // 头顶表面上的点：x 左右，t 前后，up 高出多少
    const z = t * R[2];
    const px = x / (1 + 0.13 * t);
    const p = shape(px, R[1] * Math.sqrt(1 - t * t - (px / R[0]) ** 2), z);
    return [p[0], p[1] + up, p[2]];
  };
  const head = new THREE.Group();
  head.add(
    fur(1, white, [0, 0, 0], R, { len: 0.01, seg: 32, shape }),
    ball(0.0185, ink, [0, 0.014, 0.0885], [1.32, 0.82, 0.72]),
    ball(0.004, '#8b8583', [0.005, 0.0265, 0.0945], [1.7, 0.6, 0.8]),
  );
  for (const s of [-1, 1]) {
    head.add(ball(0.0072, ink, on(s * 0.029, 0.2, 0.005), [1.1, 1, 1]));
    // 耳朵：又长又扁，从头顶两边垂下来
    const ear = new THREE.Group();
    ear.add(fur(0.04, brown, [0, -0.046, 0], [0.42, 1.5, 0.82], { len: 0.01, seg: 20, shape: (x, y, z) => { const k = 0.88 - (y / 0.06) * 0.24; return [x * k, y, z * k]; } }));
    ear.position.set(s * 0.054, 0.05, -0.02);
    ear.rotation.set(-0.55, 0, s * 0.36);
    head.add(ear);
    const paw = new THREE.Group();
    paw.add(fur(0.027, white, [0, 0, 0], [1.05, 0.9, 1.45], { len: 0.009, seg: 18 }));
    claws(paw, 0.036, 0.0325, 0.0475);
    paw.position.set(s * 0.052, 0.027, 0.138);
    paw.rotation.y = s * 0.18;
    g.add(paw, fur(0.035, white, [s * 0.062, 0.036, -0.118], [1, 0.95, 1.05], { seg: 18 }));
  }
  head.position.set(0, 0.094, 0.088);
  head.rotation.x = -0.1;
  g.add(head);
  return g;
}

// —— 狗碗：陶瓷的，上窄下宽，里面是凹的；底下一圈防滑垫 ——
export function dogBowl(color, deco, pos) {
  const g = new THREE.Group();
  const glaze = { roughness: 0.32 };
  g.add(
    lathe([[0.1, 0.006], [0.108, 0.009], [0.109, 0.016], [0.1, 0.05], [0.0985, 0.06], [0.0955, 0.064], [0.0915, 0.063]], color, null, { seg: 48, mat: glaze }),
    lathe([[0.0915, 0.063], [0.088, 0.056], [0.084, 0.036], [0.072, 0.024], [0.04, 0.02], [0, 0.02]], '#fdfaf5', null, { seg: 48, mat: { ...glaze, side: THREE.DoubleSide }, cast: false }),
    mesh(new THREE.TorusGeometry(0.0955, 0.0026, 8, 56), '#ffffff', [0, 0.0632, 0], { rot: [Math.PI / 2, 0, 0], cast: false }),
    cyl(0.103, 0.104, 0.008, '#5b6068', [0, 0.004, 0], { seg: 40 }),
  );
  // 碗身上的图案，朝着镜头的那几面都有
  const put = (a, draw) => { const d = new THREE.Group(); draw(d); d.position.set(Math.sin(a) * 0.1045, 0.033, Math.cos(a) * 0.1045); d.rotation.set(0, a, 0); d.children.forEach((c) => { c.castShadow = false; }); const tilt = new THREE.Group(); tilt.rotation.x = -0.26; while (d.children.length) tilt.add(d.children[0]); d.add(tilt); g.add(d); };
  for (let i = 0; i < 6; i++) {
    put((i / 6) * Math.PI * 2 + Math.PI / 4, (d) => {
      if (deco === 'paw') { d.add(ball(0.0095, '#ffffff', [0, -0.004, 0], [1.15, 0.9, 0.3])); for (const [x, y] of [[-0.011, 0.005], [-0.004, 0.0105], [0.004, 0.0105], [0.011, 0.005]]) d.add(ball(0.0038, '#ffffff', [x, y, 0], [1, 1.2, 0.5])); }
      else { d.add(slab(0.02, 0.0068, 0.004, '#ffffff', [0, 0, 0])); for (const x of [-0.011, 0.011]) for (const y of [-0.0035, 0.0035]) d.add(ball(0.0052, '#ffffff', [x, y, 0], [1, 1, 0.45])); }
    });
  }
  g.position.set(...pos);
  return g;
}
export function waterTop() {
  const tex = canvasTexture(256, 256, (ctx, w) => {
    const c = w / 2;
    const s = ctx.createRadialGradient(c, c, 10, c, c, c); s.addColorStop(0, '#7fc0e6'); s.addColorStop(0.7, '#a5d8f2'); s.addColorStop(1, '#d8f0fb');
    ctx.fillStyle = s; ctx.fillRect(0, 0, w, w); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
    for (const [r, a, b] of [[92, 3.5, 4.7], [66, 0.2, 1.2], [40, 2.6, 3.5]]) { ctx.beginPath(); ctx.arc(c, c, r, a, b); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(c - 42, c - 50, 17, 8, -0.7, 0, 7); ctx.fill();
  }, 1);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.08 });
}
// 碗下面的硅胶餐垫
export function bowlMat(w, d, pos) {
  const g = new THREE.Group();
  g.add(box(w, 0.006, d, '#dbe5ee', [0, 0.003, 0], { r: 0.003, cast: false }));
  for (const [sw, sd, x, z] of [[w - 0.02, 0.008, 0, d / 2 - 0.008], [w - 0.02, 0.008, 0, -d / 2 + 0.008], [0.008, d - 0.02, w / 2 - 0.008, 0], [0.008, d - 0.02, -w / 2 + 0.008, 0]]) g.add(slab(sw, 0.004, sd, '#c3d2df', [x, 0.007, z]));
  g.position.set(...pos);
  return g;
}

// 原创的红蓝机器人手办：站在圆形展示台上，手里托着一颗小星星。正面朝 +z
const toyPlastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.12 });
export function robotFigure() {
  const R = '#c8302d'; const R2 = '#a32524'; const B = '#2859ad'; const B2 = '#1d4385'; const S = '#cfd4db'; const S2 = '#8d95a1'; const K = '#2b2e36'; const Y = '#f5cb45';
  const paint = (m, color) => { m.material = toyPlastic; m.userData.tint = new THREE.Color(color); return m; };
  const b = (w, h, d, c, p, r = 0.004, rot) => paint(box(w, h, d, '#fff', p, { r, rot }), c);
  const y = (r1, r2, h, c, p, rot, seg = 16) => paint(cyl(r1, r2, h, '#fff', p, { seg, rot }), c);
  const o = (r, c, p, sc) => paint(ball(r, '#fff', p, sc), c);
  const part = (pos, rot, ...c) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); g.add(...c); return g; };
  const side = [Math.PI / 2, 0, 0]; // 圆柱朝前
  const lie = [0, 0, Math.PI / 2]; // 圆柱横着
  const glow = (c, e) => ({ mat: { emissive: c, emissiveIntensity: e, roughness: 0.3 }, cast: false });
  const g = new THREE.Group();

  // 展示台
  g.add(y(0.092, 0.098, 0.014, K, [0, 0.007, 0], null, 40), y(0.086, 0.086, 0.003, '#3d414c', [0, 0.0155, 0], null, 40), paint(mesh(new THREE.TorusGeometry(0.089, 0.0018, 8, 48), '#fff', [0, 0.0148, 0], { rot: side, cast: false }), S), b(0.05, 0.009, 0.003, Y, [0, 0.0075, 0.0962], 0.001, [0.4, 0, 0]));

  // 腿：两脚分开站
  for (const s of [-1, 1]) {
    g.add(part([s * 0.026, 0.17, 0], [0, s * 0.22, s * 0.13],
      // 大腿、膝盖
      o(0.014, S2, [0, 0, 0]), b(0.026, 0.046, 0.028, S, [0, -0.026, 0]), b(0.02, 0.03, 0.004, S2, [0, -0.026, 0.0145], 0.0015), b(0.006, 0.032, 0.02, S2, [s * 0.0145, -0.026, 0], 0.002),
      y(0.0115, 0.0115, 0.034, S2, [0, -0.055, 0], lie), b(0.03, 0.026, 0.012, B, [0, -0.055, 0.015], 0.005), b(0.016, 0.01, 0.004, Y, [0, -0.053, 0.0215], 0.002),
      // 小腿：分层的护甲、侧面轮子
      b(0.04, 0.066, 0.042, B, [0, -0.098, 0], 0.006), b(0.028, 0.056, 0.008, B2, [0, -0.099, 0.022], 0.003), b(0.008, 0.05, 0.006, S, [0, -0.1, 0.0265], 0.002),
      b(0.044, 0.008, 0.046, S, [0, -0.07, 0], 0.003), b(0.044, 0.006, 0.046, B2, [0, -0.122, 0], 0.002),
      ...[-0.085, -0.113].flatMap((h) => [y(0.0135, 0.0135, 0.012, K, [s * 0.025, h, -0.006], lie, 22), y(0.0075, 0.0075, 0.0135, S, [s * 0.025, h, -0.006], lie, 14), y(0.003, 0.003, 0.015, K, [s * 0.025, h, -0.006], lie, 8)]),
      // 脚
      part([0, -0.139, 0.006], [0, 0, -s * 0.13], b(0.044, 0.016, 0.056, B, [0, 0.001, 0.002], 0.005), b(0.038, 0.013, 0.026, B2, [0, -0.0015, 0.032], 0.005), b(0.028, 0.005, 0.016, S, [0, 0.006, 0.03], 0.002), b(0.046, 0.004, 0.066, K, [0, -0.0075, 0.009], 0.0015)),
    ));
  }
  // 胯、腰
  g.add(b(0.07, 0.024, 0.038, S, [0, 0.182, 0], 0.005), b(0.022, 0.034, 0.012, B, [0, 0.175, 0.021], 0.004), b(0.01, 0.012, 0.004, Y, [0, 0.181, 0.0275], 0.0015));
  for (const s of [-1, 1]) g.add(b(0.02, 0.03, 0.01, R, [s * 0.026, 0.174, 0.021], 0.003, [-0.12, 0, s * 0.08]), b(0.01, 0.03, 0.032, B, [s * 0.041, 0.176, 0], 0.003, [0, 0, s * 0.2]));
  g.add(b(0.046, 0.026, 0.034, S2, [0, 0.205, 0], 0.004), ...[0, 1, 2].map((i) => b(0.036, 0.0035, 0.004, K, [0, 0.198 + i * 0.0065, 0.0175], 0.0008)));

  // 胸：两块浅蓝玻璃、中间发光的核心、格栅
  g.add(
    b(0.098, 0.058, 0.056, R, [0, 0.247, 0], 0.008), b(0.104, 0.012, 0.06, R2, [0, 0.272, 0], 0.004), b(0.06, 0.018, 0.05, R2, [0, 0.219, 0], 0.005),
    b(0.03, 0.05, 0.008, R2, [0, 0.247, 0.0275], 0.003), y(0.0125, 0.0125, 0.006, S, [0, 0.252, 0.032], side, 24), cyl(0.0088, 0.0088, 0.004, '#ffd766', [0, 0.252, 0.0355], { rot: side, seg: 20, ...glow('#ffb83a', 0.75) }),
    ...[0, 1, 2].map((i) => b(0.02, 0.0028, 0.003, S, [0, 0.2275 + i * 0.0045, 0.0318], 0.0008)),
  );
  for (const s of [-1, 1]) {
    g.add(
      b(0.033, 0.03, 0.005, S, [s * 0.0315, 0.25, 0.0275], 0.003), box(0.027, 0.024, 0.004, '#8fd0f5', [s * 0.0315, 0.25, 0.0295], { r: 0.002, ...glow('#3d90c8', 0.28) }), b(0.0022, 0.026, 0.003, S, [s * 0.0315, 0.25, 0.031], 0.0006, [0, 0, s * 0.35]),
      o(0.005, Y, [s * 0.034, 0.2265, 0.0275], [1, 0.8, 0.5]), b(0.022, 0.004, 0.018, S2, [s * 0.034, 0.279, 0.004], 0.001),
      // 背后两根排气管
      y(0.0062, 0.0062, 0.075, S, [s * 0.04, 0.278, -0.033], null, 14), y(0.0072, 0.0062, 0.012, S2, [s * 0.04, 0.318, -0.033], null, 14), y(0.0075, 0.0075, 0.003, K, [s * 0.04, 0.296, -0.033], null, 14), y(0.0048, 0.0048, 0.001, K, [s * 0.04, 0.3246, -0.033], null, 12),
    );
  }
  // 背包
  g.add(b(0.056, 0.05, 0.02, B, [0, 0.248, -0.035], 0.005), b(0.04, 0.01, 0.006, S, [0, 0.262, -0.046], 0.002), b(0.04, 0.01, 0.006, S, [0, 0.244, -0.046], 0.002));

  // 手臂：s=1 那边弯起来托着星星，另一边自然垂下
  for (const s of [-1, 1]) {
    const hold = s === 1;
    const hand = part([0, -0.046, 0], [0, 0, 0], b(0.022, 0.018, 0.024, B, [0, 0, 0], 0.004), ...[-1, 0, 1].map((i) => b(0.0055, 0.014, 0.007, B2, [i * 0.0068, -0.011, 0.008], 0.002, [hold ? 0.2 : -0.5, 0, 0])), b(0.006, 0.013, 0.007, B2, [-s * 0.0125, -0.005, 0.009], 0.002));
    const fore = part([0, -0.048, 0], [hold ? -1.75 : -0.35, 0, hold ? -0.2 : 0],
      y(0.0105, 0.0105, 0.028, S2, [0, 0, 0], lie), b(0.032, 0.042, 0.034, R, [0, -0.02, 0], 0.006), b(0.005, 0.034, 0.022, R2, [s * 0.0165, -0.02, 0], 0.002), b(0.034, 0.005, 0.036, S, [0, -0.035, 0], 0.002), b(0.016, 0.02, 0.004, S, [0, -0.018, 0.0175], 0.0015), hand);
    g.add(part([s * 0.066, 0.258, 0], [hold ? -0.15 : 0.12, 0, s * 0.16],
      o(0.014, S2, [-s * 0.01, 0, 0]),
      // 肩甲：两层，带一道黄边
      b(0.036, 0.038, 0.044, R, [s * 0.006, 0.004, 0], 0.007), b(0.04, 0.009, 0.048, R2, [s * 0.007, 0.022, 0], 0.004), b(0.003, 0.022, 0.028, S, [s * 0.0245, 0.002, 0], 0.001), b(0.0036, 0.004, 0.028, Y, [s * 0.0248, -0.008, 0], 0.001),
      b(0.02, 0.03, 0.022, S, [0, -0.028, 0], 0.004), b(0.0215, 0.003, 0.0235, S2, [0, -0.028, 0], 0.001), fore));
  }
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? 0.0085 : 0.0185; star.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.add(mesh(new THREE.ExtrudeGeometry(star, { depth: 0.005, bevelEnabled: true, bevelSize: 0.0018, bevelThickness: 0.0018, bevelSegments: 2 }), '#f7cf4e', [0.082, 0.254, 0.062], { rotY: 0.25, ...glow('#e8a32c', 0.45), cast: true }));

  // 头：蓝头盔、银色面甲、发光的眼睛、两侧天线
  g.add(
    y(0.011, 0.013, 0.014, S2, [0, 0.285, 0]), b(0.044, 0.04, 0.042, B, [0, 0.31, 0], 0.008), b(0.047, 0.011, 0.03, B2, [0, 0.323, -0.003], 0.004),
    b(0.03, 0.026, 0.008, S, [0, 0.304, 0.0195], 0.003), b(0.026, 0.012, 0.006, S2, [0, 0.2975, 0.0235], 0.002), ...[-1, 0, 1].map((i) => b(0.0016, 0.009, 0.002, K, [i * 0.006, 0.2975, 0.0268], 0.0004)),
    b(0.034, 0.006, 0.01, B, [0, 0.3165, 0.0205], 0.002), b(0.0075, 0.02, 0.012, R, [0, 0.327, 0.0165], 0.003), o(0.003, Y, [0, 0.325, 0.0235]), b(0.006, 0.006, 0.03, B2, [0, 0.332, -0.002], 0.002),
  );
  for (const s of [-1, 1]) {
    g.add(
      box(0.0095, 0.0048, 0.003, '#9be4ff', [s * 0.0075, 0.3088, 0.0238], { r: 0.001, rot: [0, 0, s * 0.16], ...glow('#49c3f5', 0.95) }),
      y(0.0085, 0.0085, 0.006, S, [s * 0.0245, 0.31, 0], lie, 18), y(0.0045, 0.0045, 0.0075, R, [s * 0.0245, 0.31, 0], lie, 14), b(0.0032, 0.034, 0.0055, S, [s * 0.0265, 0.327, -0.001], 0.001, [0, 0, -s * 0.08]), b(0.008, 0.016, 0.01, B, [s * 0.0185, 0.296, 0.015], 0.003),
    );
  }
  return g;
}
