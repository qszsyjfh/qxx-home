// 小柴的家
// - 状态：缝在狗屋右侧外墙上的一块毛毡布（四根竖条 + 数值 + 好感度）
// - 物品栏：屏幕底部半透明、可左右滑；点一下物品，在场景里直接用
//     狗粮/罐头：狗粮袋在食碗上方倒进去，小柴跑来吃
//     梳子：进入梳毛模式，手指在小柴身上来回划
//     小球：球放到狗屋门口，用手指从球上甩出去
import * as THREE from 'three';
import { HOUSE, ROOM, LAYOUT } from './room.js';
import { BLOCKS, freeFloorPoint, isFree } from './dog.js';
import { ITEMS, DOG_NAME } from './config.js';
import * as pet from './pet.js';

const ICONS = {
  kibble: '<svg viewBox="0 0 40 40"><rect x="9" y="8" width="22" height="26" rx="4" fill="#e9c79f"/><rect x="9" y="8" width="22" height="7" rx="3" fill="#d9945f"/><circle cx="20" cy="24" r="4" fill="#fff"/></svg>',
  can: '<svg viewBox="0 0 40 40"><rect x="8" y="14" width="24" height="16" rx="5" fill="#b9c2cc"/><ellipse cx="20" cy="14" rx="12" ry="4" fill="#d6dde4"/><rect x="12" y="19" width="16" height="6" rx="2" fill="#e58fa7"/></svg>',
  ball: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="11" fill="#a7cdea"/><path d="M10 18 Q20 24 30 18" stroke="#fff" stroke-width="2" fill="none"/></svg>',
  wipe: '<svg viewBox="0 0 40 40"><rect x="7" y="11" width="26" height="20" rx="4" fill="#cfe6f2"/><rect x="7" y="11" width="26" height="6" rx="3" fill="#7fb6de"/><path d="M14 24 q6 -5 12 0" stroke="#fff" stroke-width="2.2" fill="none"/></svg>',
  bath: '<svg viewBox="0 0 40 40"><rect x="5" y="11" width="30" height="18" rx="3" fill="#fff3d6"/><path d="M5 20 h30" stroke="#e7b07a" stroke-dasharray="2 2"/><circle cx="14" cy="17" r="3" fill="#a7cdea"/><circle cx="19" cy="15" r="2" fill="#a7cdea"/><text x="26" y="27" font-size="7" text-anchor="middle" fill="#c98a5e">券</text></svg>',
  comb: '<svg viewBox="0 0 40 40"><rect x="6" y="12" width="28" height="9" rx="4" fill="#f2c9d4"/><g stroke="#c98a9e" stroke-width="2"><line x1="10" y1="21" x2="10" y2="29"/><line x1="15" y1="21" x2="15" y2="29"/><line x1="20" y1="21" x2="20" y2="29"/><line x1="25" y1="21" x2="25" y2="29"/><line x1="30" y1="21" x2="30" y2="29"/></g></svg>',
};
const FONT = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const BAR_COLORS = { fullness: '#d9945f', mood: '#e58fa7', clean: '#7fb6de', energy: '#9a8cc9' };
const BAR_NAMES = { fullness: '饱食', mood: '心情', clean: '清洁', energy: '精力' };

export function createHome(ctx) {
  const { scene, camera, room, toast, focusOn, resetView, screenToFloor, hitDog, heartAt, getDog, isUnlocked, sendBath } = ctx;
  const tray = document.getElementById('tray');
  const trayList = document.getElementById('trayList');
  const trayNote = document.getElementById('trayNote');
  let open = false;

  // —— 毛毡布状态牌（贴在狗屋右侧外墙上）——
  const W = 300;
  const H = 180;
  const S = 3;
  const canvas = document.createElement('canvas');
  canvas.width = W * S;
  canvas.height = H * S;
  const g = canvas.getContext('2d');
  g.scale(S, S);
  const feltDots = Array.from({ length: 900 }, () => [Math.random() * W, Math.random() * H, Math.random()]);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  function drawBoard() {
    const s = pet.get();
    g.clearRect(0, 0, W, H);
    // 毛毡底 + 一点点绒毛颗粒
    g.fillStyle = '#efe2cf';
    g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 18); g.fill();
    for (const [x, y, k] of feltDots) {
      g.fillStyle = k > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(160,130,100,0.12)';
      g.fillRect(x, y, 1.4, 1.4);
    }
    // 缝线
    g.strokeStyle = '#c49a7a';
    g.lineWidth = 2.2;
    g.setLineDash([7, 6]);
    g.beginPath(); g.roundRect(14, 14, W - 28, H - 28, 12); g.stroke();
    g.setLineDash([]);
    // 名字和好感度
    const lv = pet.levelOf();
    g.fillStyle = '#5a4434';
    g.font = `700 20px ${FONT}`;
    g.textBaseline = 'top';
    g.fillText(DOG_NAME, 28, 24);
    g.font = `500 13px ${FONT}`;
    g.fillStyle = '#8a6d58';
    g.fillText(`${lv.name} · Lv.${lv.level} · ${s.affection}${lv.next ? '/' + lv.next : ''}`, 86, 29);
    // 四根竖条
    const keys = ['fullness', 'mood', 'clean', 'energy'];
    const colW = (W - 56) / 4;
    keys.forEach((k, i) => {
      const cx = 28 + colW * i + colW / 2;
      const top = 74;
      const barH = 62;
      const val = Math.round(s[k]);
      g.textAlign = 'center';
      g.fillStyle = '#5a4434';
      g.font = `700 15px ${FONT}`;
      g.fillText(String(val), cx, 54);
      g.fillStyle = 'rgba(120,90,70,0.16)';
      g.beginPath(); g.roundRect(cx - 8, top, 16, barH, 8); g.fill();
      g.fillStyle = BAR_COLORS[k];
      const h = Math.max(6, (barH * val) / 100);
      g.beginPath(); g.roundRect(cx - 8, top + barH - h, 16, h, 8); g.fill();
      g.fillStyle = '#8a6d58';
      g.font = `500 12px ${FONT}`;
      g.fillText(BAR_NAMES[k], cx, top + barH + 8);
      g.textAlign = 'left';
    });
    tex.needsUpdate = true;
  }
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.84 * (H / W)),
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35, roughness: 1, transparent: true }),
  );
  board.position.set(HOUSE.w / 2 + 0.006, HOUSE.h * 0.48, 0);
  board.rotation.y = Math.PI / 2;
  board.receiveShadow = true;
  room.houseGroup.add(board);
  drawBoard();

  // —— 物品栏：只有物品数量变了才重新画，避免手指按着的时候按钮消失 ——
  let traySig = '';
  let selected = null; // 'comb' | 'wipe' | 'ball' | null
  const grooming_ = () => selected === 'comb' || selected === 'wipe';
  function renderTray(force = false) {
    const inv = pet.get().inventory || {};
    const dog = getDog();
    const locked = !!(dog?.nightLocked || dog?.away);
    const bathUntil = pet.get().bathUntil || 0;
    const hm = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
    const note = dog?.away && bathUntil ? `${DOG_NAME}在宠物店洗澡，预计 ${hm(bathUntil)} 回来`
      : dog?.away ? `${DOG_NAME}出门溜达去了`
      : dog?.nightLocked ? `${DOG_NAME}睡着了，明天早上再来找它玩吧`
      : selected === 'comb' ? '用手指在小柴身上来回摸摸，梳完再点一下梳子'
      : selected === 'wipe' ? '用湿巾在小柴身上来回擦擦，把脚上的泥擦掉'
      : ball.out ? '按住小球往外一甩 · 再点一下小球就收起来'
      : '点一下物品来用 · 点空白处回到房间';
    trayNote.textContent = note;
    tray.classList.toggle('locked', locked);
    const ids = Object.keys(ITEMS).filter((id) => (inv[id] ?? 0) > 0 || ['can', 'wipe', 'bath'].includes(id) || ITEMS[id].unlimited);
    const sig = JSON.stringify([ids, ids.map((id) => inv[id]), selected, locked, note, ball.out]);
    if (sig === traySig && !force) return;
    traySig = sig;
    trayList.innerHTML = '';
    for (const id of ids) {
      const n = ITEMS[id].unlimited ? null : inv[id] ?? 0;
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile' + (n === 0 ? ' empty' : '') + (selected === id || (id === 'ball' && ball.out) ? ' on' : '');
      tile.innerHTML = `${ICONS[id] || ''}<span>${ITEMS[id].name}${['food', 'wipe', 'bath'].includes(ITEMS[id].kind) && n !== null ? ' ×' + n : ''}</span>`;
      tile.onclick = () => useItem(id, n);
      trayList.appendChild(tile);
    }
  }

  function useItem(id, n) {
    const dog = getDog();
    if (dog.nightLocked || dog.away) return toast(trayNote.textContent);
    const item = ITEMS[id];
    if (item.kind === 'food') {
      if (n === 0) return toast('罐头要在小柜子里用星星买，商店很快就开张！');
      if (dog.busy) return toast(`${DOG_NAME}正忙着呢，等一下下`);
      if (!item.unlimited) {
        const inv = { ...pet.get().inventory };
        inv[id] = Math.max(0, (inv[id] ?? 0) - 1);
        pet.set({ inventory: inv });
      }
      setSelected(null);
      pour(id).then(() => dog.feed(id === 'can' ? 'can' : 'kibble'));
      return;
    }
    if (id === 'comb') return setSelected(selected === 'comb' ? null : 'comb');
    if (id === 'wipe') {
      if (n === 0) return toast('湿巾用完啦，商店开张后可以买');
      return setSelected(selected === 'wipe' ? null : 'wipe');
    }
    if (id === 'bath') {
      if (n === 0) return toast('洗澡券用完啦，商店开张后可以买');
      if (dog.busy) return toast(`${DOG_NAME}正忙着呢，等一下下`);
      setSelected(null);
      return sendBath();
    }
    if (id === 'ball') {
      if (ball.out) return putBallAway(true);
      if (dog.busy) return toast(`${DOG_NAME}正忙着呢，等一下下`);
      setSelected(null);
      placeBallReady();
      return renderTray(true);
    }
  }
  function setSelected(v) {
    if (grooming_() && v !== selected) endGroom();
    selected = v;
    combEl.innerHTML = ICONS[v === 'wipe' ? 'wipe' : 'comb'];
    renderTray(true);
  }

  // —— 倒狗粮：袋子出现在食碗上方，倾斜，狗粮掉进碗里 ——
  function pour(id) {
    const [fx, fz] = LAYOUT.bowls.food;
    const bag = new THREE.Group();
    const color = id === 'can' ? '#b9c2cc' : '#e9c79f';
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.06, 0.082), new THREE.MeshStandardMaterial({ color: id === 'can' ? '#e58fa7' : '#d9945f' }));
    label.position.y = 0.08;
    bag.add(body, label);
    bag.position.set(fx - 0.12, 0.45, fz);
    scene.add(bag);
    const bits = [];
    return new Promise((resolve) => {
      let t = 0;
      const step = () => {
        t += 0.016;
        bag.rotation.z = -Math.min(1, t / 0.5) * 1.9;
        if (t > 0.4 && t < 1.1 && Math.random() < 0.6) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshStandardMaterial({ color: '#8a5a3a' }));
          b.position.set(fx + (Math.random() - 0.5) * 0.04, 0.38, fz + (Math.random() - 0.5) * 0.04);
          b.userData.v = 0;
          scene.add(b);
          bits.push(b);
        }
        for (const b of bits) {
          b.userData.v += 9.8 * 0.016;
          b.position.y = Math.max(0.065, b.position.y - b.userData.v * 0.016);
        }
        if (t > 0.6) room.bowlFood.visible = true;
        if (t < 1.5) requestAnimationFrame(step);
        else {
          scene.remove(bag);
          bits.forEach((b) => scene.remove(b));
          resolve();
        }
      };
      step();
    });
  }

  // —— 梳毛模式：梳子跟着手指，在小柴身上来回划 ——
  const combEl = document.createElement('div');
  combEl.className = 'comb-cursor';
  combEl.innerHTML = ICONS.comb;
  combEl.hidden = true;
  document.body.appendChild(combEl);
  let grooming = false;
  let groomDist = 0;
  let groomFullAt = 0;
  let lastPt = null;
  function endGroom() {
    combEl.hidden = true;
    const kind = selected;
    if (grooming) getDog().endGroom().then((done) => {
      if (done && kind === 'wipe') {
        const inv = { ...pet.get().inventory };
        inv.wipe = Math.max(0, (inv.wipe ?? 0) - 1);
        pet.set({ inventory: inv });
      }
    });
    grooming = false;
  }

  // —— 小球：先放到门口，按住球往外甩 ——
  // out：球拿出来了（不在狗屋里）；ready：躺在地上，可以直接按住甩出去
  const ball = { obj: null, pos: new THREE.Vector3(), vel: new THREE.Vector3(), active: false, still: 0, ready: false, out: false, chasing: false, touched: 0 };
  const R = 0.05;
  function placeBallReady() {
    const obj = room.toyBall;
    scene.attach(obj);
    ball.obj = obj;
    ball.active = false;
    ball.ready = true;
    ball.out = true;
    ball.touched = performance.now();
    ball.pos.set(HOUSE.x - 0.45, R, HOUSE.z + HOUSE.d / 2 + 0.45);
    obj.position.copy(ball.pos);
  }
  // 地上的球：可以直接再扔
  function ballLanded() {
    ball.ready = true;
    ball.touched = performance.now();
    ball.pos.copy(ball.obj.position);
    ball.pos.y = R;
    ball.obj.position.copy(ball.pos);
    if (!open) putBallAway();
  }
  // 收回狗屋（点物品栏的小球 / 离开小窝视角 / 30 秒没人碰）
  function putBallAway(byTap = false) {
    if (!ball.out) return;
    if (ball.active || ball.chasing || flick) {
      if (byTap) toast(`${DOG_NAME}正在追球呢`);
      return;
    }
    room.toyBallHome();
    ball.out = false;
    ball.ready = false;
    renderTray(true);
  }
  function ballScreenDist(x, y) {
    if (!ball.ready || !ball.obj) return Infinity;
    const p = ball.obj.position.clone().project(camera);
    const bx = ((p.x + 1) / 2) * window.innerWidth;
    const by = ((1 - p.y) / 2) * window.innerHeight;
    return Math.hypot(x - bx, y - by);
  }
  let flick = null;
  // 甩球的速度：手指松开前常常会停顿一下，所以取“最后还在动的那一小段”来算，不取松手瞬间
  function throwFrom(samples) {
    ball.vel.set(0, 1.4, 0);
    let sp = 0;
    let dirX = 0;
    let dirZ = 0;
    // 最后一个还在动的点
    let last = samples.length - 1;
    while (last > 0 && Math.hypot(samples[last].x - samples[last - 1].x, samples[last].y - samples[last - 1].y) < 2) last--;
    if (last > 0) {
      let first = last;
      while (first > 0 && samples[last].t - samples[first - 1].t <= 120) first--;
      const a = samples[first];
      const b = samples[last];
      const pa = screenToFloor(a.x, a.y);
      const pb = screenToFloor(b.x, b.y);
      if (pa && pb) {
        const dt = Math.max(0.016, (b.t - a.t) / 1000);
        const vx = (pb.x - pa.x) / dt;
        const vz = (pb.z - pa.z) / dt;
        sp = Math.hypot(vx, vz);
        if (sp > 1e-3) { dirX = vx / sp; dirZ = vz / sp; }
      }
      // 整体拖得够远，就算最后慢了也保证能扔出去一段
      const s0 = screenToFloor(samples[0].x, samples[0].y);
      const s1 = screenToFloor(samples[last].x, samples[last].y);
      const dragPx = Math.hypot(samples[last].x - samples[0].x, samples[last].y - samples[0].y);
      if (s0 && s1 && dragPx > 30) {
        const ox = s1.x - s0.x;
        const oz = s1.z - s0.z;
        const ol = Math.hypot(ox, oz) || 1;
        if (sp < 2.2) { dirX = ox / ol; dirZ = oz / ol; sp = 2.2; }
      }
    }
    if (sp < 0.5) {
      // 只是点了一下球：往房间中间轻轻滚一下
      const cx = -ball.pos.x;
      const cz = -ball.pos.z;
      const cl = Math.hypot(cx, cz) || 1;
      dirX = cx / cl;
      dirZ = cz / cl;
      sp = 1.6;
    }
    sp = Math.min(sp, 6);
    ball.vel.set(dirX * sp, 1.4 + sp * 0.35, dirZ * sp);
    ball.pos.y = 0.15;
    ball.ready = false;
    ball.nudge = null;
    ball.active = true;
    ball.still = 0;
    // 一扔出去小柴就跟着跑（不想玩的话马上扭头）
    ball.chasing = true;
    getDog().chaseBall(ball.obj, 'ball', () => ball.active).then((ok) => {
      ball.chasing = false;
      if (ok) ballLanded(); // 叼回来放在脚边
      else if (!ball.active) ballLanded();
    });
  }
  // 球停得太贴墙 / 家具：轻轻滚出来一点，给小柴留站的地方
  function roomyPoint(x, z) {
    const M = 0.25;
    x = THREE.MathUtils.clamp(x, -ROOM.hx + M, ROOM.hx - M);
    z = THREE.MathUtils.clamp(z, -ROOM.hz + M, ROOM.hz - M);
    for (const [x1, z1, x2, z2] of BLOCKS) {
      if (x > x1 - M && x < x2 + M && z > z1 - M && z < z2 + M) {
        const d = [x - (x1 - M), x2 + M - x, z - (z1 - M), z2 + M - z];
        const m = Math.min(...d);
        if (m === d[0]) x = x1 - M; else if (m === d[1]) x = x2 + M; else if (m === d[2]) z = z1 - M; else z = z2 + M;
      }
    }
    // 球旁边一圈得有小柴能站的地方；没有的话（夹在两个家具中间）就滚到最近的空地
    const reachable = (px, pz) => Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)
      .some((a) => isFree(px + Math.sin(a) * 0.36, pz + Math.cos(a) * 0.36));
    if (!reachable(x, z)) [x, z] = freeFloorPoint(x, z);
    return [x, z];
  }
  function stepBall(dt) {
    if (!ball.active) return;
    const { pos, vel } = ball;
    if (ball.nudge) {
      const dx = ball.nudge[0] - pos.x;
      const dz = ball.nudge[1] - pos.z;
      const d = Math.hypot(dx, dz);
      const st = Math.min(d, 0.7 * dt);
      if (d > 1e-3) {
        pos.x += (dx / d) * st;
        pos.z += (dz / d) * st;
        ball.obj.rotation.x += (dz / d) * st / R;
        ball.obj.rotation.z -= (dx / d) * st / R;
      }
      ball.obj.position.copy(pos);
      if (d < 0.005) { ball.nudge = null; ball.active = false; if (!ball.chasing) ballLanded(); }
      return;
    }
    vel.y -= 9.8 * dt;
    pos.addScaledVector(vel, dt);
    if (pos.y < R) {
      pos.y = R;
      vel.y = Math.abs(vel.y) > 0.6 ? -vel.y * 0.5 : 0;
      vel.x *= Math.max(0, 1 - 2.2 * dt);
      vel.z *= Math.max(0, 1 - 2.2 * dt);
    }
    const hx = ROOM.hx - R;
    const hz = ROOM.hz - R;
    if (pos.x < -hx) { pos.x = -hx; vel.x = Math.abs(vel.x) * 0.7; }
    if (pos.x > hx) { pos.x = hx; vel.x = -Math.abs(vel.x) * 0.7; }
    if (pos.z < -hz) { pos.z = -hz; vel.z = Math.abs(vel.z) * 0.7; }
    if (pos.z > hz) { pos.z = hz; vel.z = -Math.abs(vel.z) * 0.7; }
    // 家具对球来说是一整面墙（不管飞多高），所以球永远停在小柴够得着的地上
    {
      for (const [x1, z1, x2, z2] of BLOCKS) {
        if (pos.x > x1 && pos.x < x2 && pos.z > z1 && pos.z < z2) {
          const d = [pos.x - x1, x2 - pos.x, pos.z - z1, z2 - pos.z];
          const m = Math.min(...d);
          if (m === d[0]) { pos.x = x1; vel.x = -Math.abs(vel.x) * 0.6; }
          else if (m === d[1]) { pos.x = x2; vel.x = Math.abs(vel.x) * 0.6; }
          else if (m === d[2]) { pos.z = z1; vel.z = -Math.abs(vel.z) * 0.6; }
          else { pos.z = z2; vel.z = Math.abs(vel.z) * 0.6; }
        }
      }
    }
    ball.obj.position.copy(pos);
    ball.obj.rotation.x += (vel.z * dt) / R;
    ball.obj.rotation.z -= (vel.x * dt) / R;
    const speed = Math.hypot(vel.x, vel.z) + Math.abs(vel.y);
    if (pos.y <= R + 0.001 && speed < 0.08) {
      ball.still += dt;
      if (ball.still > 0.3) {
        // 保险：万一停在家具里或贴死在墙角，滚到最近的空地
        const [fx, fz] = freeFloorPoint(pos.x, pos.z);
        const hx2 = ROOM.hx - 0.12;
        const hz2 = ROOM.hz - 0.12;
        if (BLOCKS.some(([x1, z1, x2, z2]) => pos.x > x1 + 0.01 && pos.x < x2 - 0.01 && pos.z > z1 + 0.01 && pos.z < z2 - 0.01)) {
          pos.set(fx, R, fz);
        }
        pos.x = THREE.MathUtils.clamp(pos.x, -hx2, hx2);
        pos.z = THREE.MathUtils.clamp(pos.z, -hz2, hz2);
        ball.obj.position.copy(pos);
        const [rx, rz] = roomyPoint(pos.x, pos.z);
        if (Math.hypot(rx - pos.x, rz - pos.z) > 0.01) { ball.nudge = [rx, rz]; return; }
        ball.active = false;
        if (!ball.chasing) ballLanded(); // 没人追：就躺在那里，可以直接再扔
      }
    }
  }

  pet.onChange(() => { drawBoard(); if (open) renderTray(); });

  return {
    get isOpen() { return open; },
    get selected() { return selected; },
    get ball() { return ball; },
    open() {
      open = true;
      board.visible = true;
      drawBoard();
      renderTray(true);
      tray.hidden = false;
      focusOn(getDog().houseView(), 3.2, 0.12);
    },
    close() {
      open = false;
      setSelected(null);
      putBallAway();
      tray.hidden = true;
      resetView();
    },
    refresh() { drawBoard(); if (open) renderTray(); },
    setBoardVisible(v) { board.visible = v; },

    // —— 手势：返回 true 表示这一下归狗屋视角处理 ——
    pointerDown(e) {
      if (!open) return false;
      if (ball.ready && ballScreenDist(e.clientX, e.clientY) < 70) {
        flick = { samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
        return true;
      }
      if (grooming_()) {
        combEl.hidden = false;
        combEl.style.left = e.clientX + 'px';
        combEl.style.top = e.clientY + 'px';
        lastPt = { x: e.clientX, y: e.clientY };
        return true;
      }
      return false;
    },
    pointerMove(e) {
      if (flick) {
        flick.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
        if (flick.samples.length > 60) flick.samples.shift();
        const p = screenToFloor(e.clientX, e.clientY);
        if (p) ball.obj.position.set(p.x, 0.12, p.z);
        return true;
      }
      if (grooming_() && lastPt) {
        combEl.style.left = e.clientX + 'px';
        combEl.style.top = e.clientY + 'px';
        if (hitDog(e.clientX, e.clientY)) {
          const dog = getDog();
          if (!grooming) {
            grooming = true;
            groomDist = 0;
            groomFullAt = 0;
            dog.startGroom(selected).then((ok) => { if (!ok) { grooming = false; setSelected(null); } });
          } else {
            groomDist += Math.hypot(e.clientX - lastPt.x, e.clientY - lastPt.y);
            if (groomDist > 60) {
              groomDist = 0;
              const k = dog.groomStroke();
              if (k) heartAt(e.clientX, e.clientY);
              if (selected === 'wipe' && k >= 6) { toast('擦干净啦～'); setSelected(null); }
              else if (k >= 8) {
                // 梳满 8 下以后再多梳 5 秒才算梳好
                if (!groomFullAt) groomFullAt = performance.now();
                if (performance.now() - groomFullAt >= 5000) { toast('梳好啦～'); setSelected(null); }
              }
            }
          }
        }
        lastPt = { x: e.clientX, y: e.clientY };
        return true;
      }
      return false;
    },
    pointerUp(e) {
      if (flick) {
        flick.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
        const p = screenToFloor(e.clientX, e.clientY);
        if (p) ball.pos.set(p.x, 0.15, p.z);
        throwFrom(flick.samples);
        flick = null;
        return true;
      }
      if (grooming_()) {
        combEl.hidden = true;
        lastPt = null;
        return true;
      }
      return false;
    },
    update(dt) {
      stepBall(dt);
      if (ball.ready && !flick && performance.now() - ball.touched > 30000) putBallAway();
      board.visible = isUnlocked();
    },
  };
}
