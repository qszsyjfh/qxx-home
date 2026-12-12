// 吃的、玩具的样子：物品栏 / 商店里的小图标，以及场景里用简单形状拼出来的小模型
import * as THREE from 'three';
import { ITEMS } from './config.js';

const svg = (inner) => `<svg viewBox="0 0 40 40">${inner}</svg>`;
// 罐头：贴纸颜色不同
const tin = (label) => svg(`<rect x="8" y="14" width="24" height="16" rx="5" fill="#b9c2cc"/><ellipse cx="20" cy="14" rx="12" ry="4" fill="#d6dde4"/><rect x="12" y="19" width="16" height="6" rx="2" fill="${label}"/>`);
// 零食袋：小窗里看得到里面的颜色
const pouch = (c) => svg(`<path d="M10 9 h20 l2 24 a2 2 0 0 1 -2 2 h-20 a2 2 0 0 1 -2 -2 z" fill="#f3e6d2"/><rect x="10" y="8" width="20" height="4" rx="1.5" fill="#d9b48c"/><rect x="14" y="17" width="12" height="11" rx="3" fill="${c}"/><circle cx="17" cy="21" r="1.4" fill="#fff" opacity=".7"/>`);

const ICONS = {
  kibble: svg('<rect x="9" y="8" width="22" height="26" rx="4" fill="#e9c79f"/><rect x="9" y="8" width="22" height="7" rx="3" fill="#d9945f"/><circle cx="20" cy="24" r="4" fill="#fff"/>'),
  can: tin('#e58fa7'),
  beefCan: tin('#a8665a'),
  salmonCan: tin('#f0a07c'),
  goatMilk: svg('<rect x="13" y="8" width="14" height="5" rx="2" fill="#a7cdea"/><path d="M12 14 h16 v18 a3 3 0 0 1 -3 3 h-10 a3 3 0 0 1 -3 -3 z" fill="#fbf6ec" stroke="#d6cfc2"/><rect x="15" y="20" width="10" height="7" rx="2" fill="#a7cdea"/>'),
  pumpkin: svg('<ellipse cx="20" cy="23" rx="12" ry="10" fill="#f0a43c"/><path d="M20 13 v20 M13 15 q-3 8 0 16 M27 15 q3 8 0 16" stroke="#d98a24" stroke-width="1.5" fill="none"/><rect x="18.5" y="8" width="3" height="6" rx="1" fill="#6b8f4e"/>'),
  chickenJerky: pouch('#d9a36a'),
  duckJerky: pouch('#b9784f'),
  beefCubes: pouch('#8a4d3c'),
  fdQuail: pouch('#e8c9a0'),
  fdSalmon: pouch('#f2a58a'),
  fdYolk: pouch('#f5c84c'),
  sweetPotato: pouch('#e8913c'),
  apple: svg('<circle cx="20" cy="22" r="12" fill="#e8615a"/><circle cx="20" cy="22" r="9.5" fill="#fbf0d6"/><circle cx="18" cy="21" r="1.2" fill="#6b4a2e"/><circle cx="22" cy="21" r="1.2" fill="#6b4a2e"/><path d="M20 10 q3 -4 6 -3" stroke="#6b8f4e" stroke-width="2" fill="none"/>'),
  blueberry: svg('<circle cx="14" cy="24" r="6" fill="#4d5fa8"/><circle cx="25" cy="25" r="6" fill="#5a6cb8"/><circle cx="20" cy="15" r="6" fill="#43549a"/><circle cx="20" cy="15" r="1.5" fill="#2c3870"/><circle cx="25" cy="25" r="1.5" fill="#2c3870"/>'),
  carrot: svg('<path d="M12 30 L26 12 L30 16 Z" fill="#f07a2e"/><path d="M26 12 l4 -5 M28 14 l6 -2 M27 13 l3 -6" stroke="#6b8f4e" stroke-width="2"/><path d="M17 25 l3 1 M21 20 l3 1" stroke="#d0601c" stroke-width="1.2"/>'),
  dentalBone: svg('<g fill="#cfe6dc"><circle cx="10" cy="15" r="4.5"/><circle cx="10" cy="25" r="4.5"/><circle cx="30" cy="15" r="4.5"/><circle cx="30" cy="25" r="4.5"/><rect x="10" y="15" width="20" height="10" rx="3"/></g><path d="M15 20 h10" stroke="#9cc7b4" stroke-width="2"/>'),
  yakChew: svg('<rect x="7" y="16" width="26" height="9" rx="4.5" fill="#f3ead6" stroke="#dccfb2" transform="rotate(-18 20 20)"/><circle cx="16" cy="21" r="1" fill="#dccfb2"/><circle cx="23" cy="18" r="1" fill="#dccfb2"/>'),
  rawhide: svg('<rect x="9" y="14" width="22" height="12" rx="6" fill="#e6c79a"/><ellipse cx="9" cy="20" rx="3" ry="6" fill="#d4b07c"/><path d="M9 17 q2 3 0 6" stroke="#b98f5a" fill="none"/>'),
  duckStick: svg('<rect x="7" y="17" width="26" height="7" rx="3.5" fill="#f3ead6" transform="rotate(-18 20 20)"/><path d="M10 25 l4 -9 M16 23 l4 -9 M22 21 l4 -9 M28 19 l3 -7" stroke="#c98a5e" stroke-width="2.4" transform="rotate(-4 20 20)"/>'),
  cake: svg('<rect x="9" y="18" width="22" height="14" rx="3" fill="#fbf3e6"/><path d="M9 21 q3.6 4 7.3 0 t7.3 0 t7.4 0" fill="#f2c9d4"/><rect x="19" y="10" width="2" height="8" fill="#a7cdea"/><ellipse cx="20" cy="9" rx="1.6" ry="2.4" fill="#f5c84c"/>'),
  ball: svg('<circle cx="20" cy="20" r="11" fill="#a7cdea"/><path d="M10 18 Q20 24 30 18" stroke="#fff" stroke-width="2" fill="none"/>'),
  chick: svg('<ellipse cx="20" cy="25" rx="11" ry="9" fill="#f7d54a"/><circle cx="20" cy="14" r="7" fill="#f7d54a"/><path d="M26 14 l5 1.5 l-5 1.5 z" fill="#f0913c"/><circle cx="22" cy="12.5" r="1.3" fill="#2a2a2a"/><path d="M13 24 q-4 -1 -3 4" stroke="#e3bd2a" stroke-width="2" fill="none"/>'),
  bear: svg('<circle cx="11" cy="11" r="4" fill="#c9966b"/><circle cx="29" cy="11" r="4" fill="#c9966b"/><circle cx="20" cy="17" r="10" fill="#c9966b"/><ellipse cx="20" cy="31" rx="9" ry="6" fill="#c9966b"/><ellipse cx="20" cy="20" rx="4.5" ry="3.4" fill="#f0dcc4"/><circle cx="16" cy="15" r="1.3" fill="#2a2a2a"/><circle cx="24" cy="15" r="1.3" fill="#2a2a2a"/><circle cx="20" cy="19" r="1.3" fill="#2a2a2a"/>'),
  comb: svg('<rect x="6" y="12" width="28" height="9" rx="4" fill="#f2c9d4"/><g stroke="#c98a9e" stroke-width="2"><line x1="10" y1="21" x2="10" y2="29"/><line x1="15" y1="21" x2="15" y2="29"/><line x1="20" y1="21" x2="20" y2="29"/><line x1="25" y1="21" x2="25" y2="29"/><line x1="30" y1="21" x2="30" y2="29"/></g>'),
  mop: svg('<rect x="18.5" y="4" width="3" height="20" rx="1.5" fill="#d9b48c"/><rect x="11" y="22" width="18" height="5" rx="2" fill="#7fb6de"/><g stroke="#cfe6f2" stroke-width="3" stroke-linecap="round"><line x1="13" y1="28" x2="10" y2="35"/><line x1="17" y1="28" x2="16" y2="36"/><line x1="21" y1="28" x2="22" y2="36"/><line x1="25" y1="28" x2="28" y2="35"/></g>'),
  wipe: svg('<rect x="7" y="11" width="26" height="20" rx="4" fill="#cfe6f2"/><rect x="7" y="11" width="26" height="6" rx="3" fill="#7fb6de"/><path d="M14 24 q6 -5 12 0" stroke="#fff" stroke-width="2.2" fill="none"/>'),
  bath: svg('<rect x="5" y="11" width="30" height="18" rx="3" fill="#fff3d6"/><path d="M5 20 h30" stroke="#e7b07a" stroke-dasharray="2 2"/><circle cx="14" cy="17" r="3" fill="#a7cdea"/><circle cx="19" cy="15" r="2" fill="#a7cdea"/><text x="26" y="27" font-size="7" text-anchor="middle" fill="#c98a5e">券</text>'),
  diaryBook: svg('<rect x="10" y="7" width="22" height="27" rx="3" fill="#f2c9d4"/><rect x="10" y="7" width="4" height="27" rx="1.5" fill="#e58fa7"/><path d="M23 17 c-2 -3 -6 -1 -4 2 l4 4 l4 -4 c2 -3 -2 -5 -4 -2 z" fill="#fff"/>'),
  collection: svg('<path d="M7 17 h26 l-2.5 15 a2 2 0 0 1 -2 1.7 h-17 a2 2 0 0 1 -2 -1.7 z" fill="#e6c79a"/><path d="M7 17 q13 -9 26 0" stroke="#c9a06a" stroke-width="2.4" fill="none"/><path d="M10 22 h20 M11 27 h18" stroke="#c9a06a" stroke-width="1.2"/><path d="M20 13 c-1.5 -2.5 -5 -1 -3.5 1.5 l3.5 3.5 l3.5 -3.5 c1.5 -2.5 -2 -4 -3.5 -1.5 z" fill="#e58fa7"/>'),
};
export const iconOf = (id) => ICONS[id] || ICONS.kibble;

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
function mesh(geo, color, pos = [0, 0, 0], extra) {
  const m = new THREE.Mesh(geo, mat(color, extra));
  m.position.set(...pos);
  m.castShadow = true;
  return m;
}

// —— 玩具：吱吱小鸡、毛绒小熊（大小和小球差不多，小柴叼得动）——
export function makeToy(id) {
  const g = new THREE.Group();
  if (id === 'chick') {
    const y = '#f7d54a';
    g.add(
      mesh(new THREE.SphereGeometry(0.045, 18, 12), y, [0, 0.04, 0]),
      mesh(new THREE.SphereGeometry(0.03, 16, 12), y, [0, 0.085, 0.03]),
      mesh(new THREE.ConeGeometry(0.012, 0.025, 10), '#f0913c', [0, 0.083, 0.065]),
      mesh(new THREE.SphereGeometry(0.005, 8, 6), '#2a2a2a', [0.017, 0.095, 0.052]),
      mesh(new THREE.SphereGeometry(0.005, 8, 6), '#2a2a2a', [-0.017, 0.095, 0.052]),
    );
    g.children[2].rotation.x = Math.PI / 2;
    // 小翅膀
    for (const sx of [-1, 1]) {
      const w = mesh(new THREE.SphereGeometry(0.02, 12, 8), '#e9c33a', [sx * 0.043, 0.045, -0.005]);
      w.scale.set(0.4, 0.8, 1.1);
      g.add(w);
    }
  } else if (id === 'bear') {
    const b = '#c9966b';
    g.add(
      mesh(new THREE.SphereGeometry(0.042, 18, 12), b, [0, 0.042, 0]),
      mesh(new THREE.SphereGeometry(0.034, 18, 12), b, [0, 0.1, 0.005]),
      mesh(new THREE.SphereGeometry(0.013, 10, 8), b, [-0.026, 0.13, 0]),
      mesh(new THREE.SphereGeometry(0.013, 10, 8), b, [0.026, 0.13, 0]),
      mesh(new THREE.SphereGeometry(0.014, 10, 8), '#f0dcc4', [0, 0.094, 0.033]),
      mesh(new THREE.SphereGeometry(0.005, 8, 6), '#2a2a2a', [0, 0.1, 0.046]),
      mesh(new THREE.SphereGeometry(0.004, 8, 6), '#2a2a2a', [-0.013, 0.11, 0.032]),
      mesh(new THREE.SphereGeometry(0.004, 8, 6), '#2a2a2a', [0.013, 0.11, 0.032]),
    );
    for (const sx of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.014, 10, 8), b, [sx * 0.04, 0.05, 0.015]));
  }
  g.userData.toy = id;
  return g;
}

// —— 磨牙零食：小柴抱着啃的那根 ——
export function makeChew(id) {
  const it = ITEMS[id] || {};
  const c = it.color || '#e6c79a';
  const g = new THREE.Group();
  if (it.chew === 'bone') {
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 10), c, [0, 0.016, 0]));
    g.children[0].rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.018, 10, 8), c, [sx * 0.065, 0.016, sz * 0.012]));
  } else if (it.chew === 'roll') {
    const r = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 14), c, [0, 0.02, 0]);
    r.rotation.z = Math.PI / 2;
    g.add(r);
  } else {
    const r = mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.15, 10), c, [0, 0.014, 0]);
    r.rotation.z = Math.PI / 2;
    g.add(r);
    if (id === 'duckStick') {
      for (let i = -2; i <= 2; i++) {
        const t = mesh(new THREE.TorusGeometry(0.015, 0.004, 6, 12), '#b9784f', [i * 0.026, 0.014, 0]);
        t.rotation.y = Math.PI / 2;
        g.add(t);
      }
    }
  }
  return g;
}

// —— 碗里的样子：倒进去的是什么就长什么样 ——
// 碗口在 y≈0.058，半径 0.08
// keep：不清空碗，和里面剩的混在一起
export function fillBowl(group, id, keep = false) {
  if (!keep) group.clear();
  const it = ITEMS[id] || ITEMS.kibble;
  const c = it.color || '#8a5a3a';
  const r = () => (Math.random() - 0.5);
  const scatter = (n, make) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * 0.055;
      const m = make(i);
      m.position.set(Math.cos(a) * d, 0.006 + Math.random() * 0.006, Math.sin(a) * d);
      m.rotation.set(r() * 2, Math.random() * 6, r() * 2);
      m.castShadow = false;
      group.add(m);
    }
  };
  const base = (color) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 24), mat(color));
    group.add(m);
  };
  switch (it.bowl) {
    case 'mash': {
      base(c);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, { roughness: 0.55 }));
      m.scale.set(1, 0.35, 1);
      group.add(m);
      break;
    }
    case 'milk': {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.01, 24), mat(c, { roughness: 0.25 }));
      group.add(m);
      break;
    }
    case 'strips': scatter(7, () => new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.014), mat(c))); break;
    case 'cubes': scatter(10, () => new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.018), mat(c))); break;
    case 'slices': scatter(6, () => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 14, 1, false, 0, Math.PI), mat(c));
      return m;
    }); break;
    case 'berries': scatter(12, () => new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), mat(c, { roughness: 0.4 }))); break;
    case 'cake': {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20), mat('#fbf3e6'));
      k.position.y = 0.02;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 20), mat(c));
      top.position.y = 0.042;
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.035, 8), mat('#a7cdea'));
      candle.position.y = 0.065;
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), mat('#f5c84c', { emissive: '#f5a83c', emissiveIntensity: 1 }));
      flame.position.y = 0.087;
      flame.scale.y = 1.5;
      group.add(k, top, candle, flame);
      break;
    }
    default: {
      base('#8a5a3a');
      scatter(14, () => new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), mat('#8a5a3a')));
    }
  }
}

// 倒吃的那个袋子 / 罐子的颜色
export function bagColors(id) {
  const it = ITEMS[id] || {};
  if (id === 'kibble') return ['#e9c79f', '#d9945f'];
  if (it.bowl === 'mash' && id !== 'pumpkin') return ['#b9c2cc', it.color];
  if (it.bowl === 'milk') return ['#fbf6ec', '#a7cdea'];
  return ['#f3e6d2', it.color || '#d9945f'];
}

// —— 吱吱声：用声音合成，不用音频文件（iPhone 静音时听不到）——
let audio = null;
export function squeak() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(1900, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(1300, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.2);
  } catch {}
}
