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
import { iconOf, makeToy, makeChew, fillBowl, bagColors, squeak } from './goods.js';
import * as pet from './pet.js';

const FONT = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const BAR_COLORS = { fullness: '#d9945f', mood: '#e58fa7', clean: '#7fb6de', energy: '#9a8cc9' };
const BAR_NAMES = { fullness: '饱食', mood: '心情', clean: '清洁', energy: '精力' };

export function createHome(ctx) {
  const { scene, camera, room, toast, focusOn, resetView, screenToFloor, hitDog, heartAt, getDog, isUnlocked, sendBath, onMop, showWholeRoom } = ctx;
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
      : ball.out ? `按住${ITEMS[ball.kind].name}往外一甩 · 再点一下就收起来`
      : '点一下物品来用 · 点空白处回到房间';
    trayNote.textContent = note;
    tray.classList.toggle('locked', locked);
    // 只放给小柴用的（收藏夹在书桌上，拖把在小柜子旁边）
    // 顺序：吃的 → 磨牙 → 玩具 → 梳子 / 湿巾 / 洗澡券；罐头、湿巾、洗澡券用完了也留着（提醒去小柜子买）
    const ORDER = { food: 0, chew: 1, toy: 2, tool: 3, wipe: 4, bath: 5 };
    const ids = Object.keys(ITEMS)
      .filter((id) => ITEMS[id].kind !== 'book' && id !== 'mop' && ((inv[id] ?? 0) > 0 || ['kibble', 'can', 'wipe', 'bath'].includes(id)))
      .sort((x, y) => ORDER[ITEMS[x].kind] - ORDER[ITEMS[y].kind]);
    const sig = JSON.stringify([ids, ids.map((id) => inv[id]), selected, locked, note, ball.out, ball.kind]);
    if (sig === traySig && !force) return;
    traySig = sig;
    trayList.innerHTML = '';
    for (const id of ids) {
      const tile = document.createElement('button');
      tile.type = 'button';
      const n = inv[id] ?? 0;
      const counted = ['food', 'chew', 'wipe', 'bath'].includes(ITEMS[id].kind);
      tile.className = 'tile' + (n === 0 ? ' empty' : '') + (selected === id || (ball.out && ball.kind === id) ? ' on' : '');
      tile.innerHTML = `${iconOf(id)}<span>${ITEMS[id].name}${counted ? ' ×' + n : ''}</span>`;
      tile.onclick = () => useItem(id, n);
      trayList.appendChild(tile);
    }
  }

  function useItem(id, n) {
    const dog = getDog();
    const item = ITEMS[id];
    if (dog.nightLocked || dog.away) return toast(trayNote.textContent);
    const use1 = (d = -1) => {
      const inv = { ...pet.get().inventory };
      inv[id] = Math.max(0, (inv[id] ?? 0) + d);
      pet.set({ inventory: inv });
    };
    if (item.kind === 'food') {
      if (n === 0) return toast(`${item.name}吃完啦，去小柜子看看吧`);
      if (dog.busy) return toast(`${DOG_NAME}正忙着呢，等一下下`);
      const left = pet.get().bowl;
      if (left && item.taste === 'no') return toast(`碗里还剩着${ITEMS[left].name}，先点一下碗处理掉`);
      use1();
      setSelected(null);
      // 不爱吃的：闻一下就走，剩在碗里（先记下来，中途刷新也不会丢）
      if (item.taste === 'no') pet.set({ bowl: id });
      feeding = true;
      pour(id, !!left).then(() => dog.feed(id, left)).then((r) => {
        if (r === 'refused') toast(`${DOG_NAME}不吃${item.name}，点一下碗可以混点别的或者扔掉`, 4200);
        else if (r === 'picked') toast(`${DOG_NAME}把${ITEMS[left].name}都挑出来剩在碗里了`, 4200);
        else if (left) { pet.set({ bowl: null }); toast(`混在一起，${ITEMS[left].name}也吃光啦`, 3600); }
      }).finally(() => { feeding = false; });
      return;
    }
    if (item.kind === 'chew') {
      if (dog.busy) return toast(`${DOG_NAME}正忙着呢，等一下下`);
      use1();
      setSelected(null);
      toast(`${DOG_NAME}叼着${item.name}去地毯上啃啦`);
      dog.chew(id, makeChew(id));
      return;
    }
    if (id === 'comb') return setSelected(selected === 'comb' ? null : 'comb');
    if (id === 'wipe') {
      if (n === 0) return toast('湿巾用完啦，去小柜子看看吧');
      return setSelected(selected === 'wipe' ? null : 'wipe');
    }
    if (id === 'bath') {
      if (n === 0) return toast('洗澡券用完啦，去小柜子看看吧');
      if (dog.busy) return toast(`${DOG_NAME}正忙着呢，等一下下`);
      setSelected(null);
      return sendBath();
    }
    if (item.kind === 'toy') {
      if (toyBusy === id) return toast(`${DOG_NAME}正叼着${item.name}玩呢`);
      if (ball.out && ball.kind === id) return putBallAway(true);
      if (ball.out && !putBallAway(true)) return;
      if (dog.busy) return toast(`${DOG_NAME}正忙着呢，等一下下`);
      setSelected(null);
      placeBallReady(id);
      return renderTray(true);
    }
  }
  function setSelected(v) {
    if (grooming_() && v !== selected) endGroom();
    const was = selected;
    selected = v;
    combEl.innerHTML = iconOf(v === 'wipe' || v === 'mop' ? v : 'comb');
    if ((v === 'mop') !== (was === 'mop')) {
      mopBar.hidden = v !== 'mop';
      document.body.classList.toggle('mopping', v === 'mop');
      combEl.hidden = true;
      lastPt = null;
      if (v === 'mop') showWholeRoom(); else resetView();
      onMop?.();
    }
    renderTray(true);
  }

  // 拖地的时候，屏幕下面的提示和“拖好了”
  const mopBar = document.createElement('div');
  mopBar.className = 'mop-bar';
  mopBar.hidden = true;
  mopBar.innerHTML = '<span>用手指在地板上来回拖</span><button type="button">拖好了</button>';
  mopBar.querySelector('button').onclick = () => setSelected(null);
  document.body.appendChild(mopBar);

  // —— 倒狗粮：袋子出现在食碗上方，倾斜，狗粮掉进碗里 ——
  let feeding = false;
  // 碗里剩的东西（上次打开网站时剩下的也在）
  function showBowl(id = pet.get().bowl) {
    if (id) fillBowl(room.bowlFood, id);
    room.bowlFood.visible = !!id;
  }
  showBowl();
  function pour(id, mix = false) {
    const [fx, fz] = LAYOUT.bowls.food;
    const bag = new THREE.Group();
    const [color, labelColor] = bagColors(id);
    fillBowl(room.bowlFood, id, mix);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.06, 0.082), new THREE.MeshStandardMaterial({ color: labelColor }));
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
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshStandardMaterial({ color: ITEMS[id]?.color || '#8a5a3a' }));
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
  combEl.innerHTML = iconOf('comb');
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
  const ball = { obj: null, kind: 'ball', pos: new THREE.Vector3(), vel: new THREE.Vector3(), active: false, still: 0, ready: false, out: false, chasing: false, touched: 0, turn: 0, follow: false };
  // 小鸡、小熊的模型（买了才有）；小柴自己叼着玩的时候记在 toyBusy 里
  const toyMeshes = {};
  const toyMesh = (id) => (toyMeshes[id] = toyMeshes[id] || makeToy(id));
  function mopAt(x, y) {
    const p = screenToFloor(x, y);
    if (!p || !getDog().wipePrints(p.x, p.z, 0.2)) return;
    if (!getDog().printCount) { toast('地板擦得亮晶晶～'); setSelected(null); }
  }
  let toyBusy = null;
  const isRound = () => ball.kind === 'ball';
  const R = 0.05;
  function placeBallReady(kind = 'ball') {
    ball.kind = kind;
    const obj = kind === 'ball' ? room.toyBall : toyMesh(kind);
    if (kind === 'ball') scene.attach(obj); else { scene.add(obj); obj.rotation.set(0, 0.6, 0); }
    ball.obj = obj;
    ball.active = false;
    ball.ready = true;
    ball.out = true;
    ball.touched = performance.now();
    ball.pos.set(HOUSE.x - 0.45, R, HOUSE.z + HOUSE.d / 2 + 0.45);
    obj.position.copy(ball.pos);
    if (!isRound()) obj.position.y = 0;
  }
  // 地上的球：可以直接再扔
  function ballLanded() {
    ball.ready = true;
    ball.touched = performance.now();
    ball.pos.copy(ball.obj.position);
    ball.pos.y = R;
    ball.obj.position.copy(ball.pos);
    if (!isRound()) { ball.obj.position.y = 0; ball.obj.rotation.x = 0; ball.obj.rotation.z = 0; }
    if (!open) putBallAway();
  }
  // 收回狗屋（点物品栏的小球 / 离开小窝视角 / 30 秒没人碰）
  function putBallAway(byTap = false) {
    if (!ball.out) return true;
    if (ball.active || ball.chasing || flick) {
      if (byTap) toast(`${DOG_NAME}正在追${ITEMS[ball.kind].name}呢`);
      return false;
    }
    if (ball.kind === 'ball') room.toyBallHome(); else scene.remove(ball.obj);
    ball.out = false;
    ball.ready = false;
    renderTray(true);
    return true;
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
    sp = Math.min(sp, 4.4);
    ball.vel.set(dirX * sp, 1.4 + sp * 0.35, dirZ * sp);
    ball.pos.y = 0.15;
    ball.ready = false;
    ball.nudge = null;
    ball.active = true;
    ball.still = 0;
    // 一扔出去小柴就跟着跑（不想玩的话马上扭头）
    ball.chasing = true;
    if (ball.kind === 'chick') squeak();
    const turn = ++ball.turn;
    ball.follow = true;
    getDog().chaseBall(ball.obj, ball.kind, {
      flying: () => ball.active,
      speed: () => (ball.nudge ? 0.7 : Math.hypot(ball.vel.x, ball.vel.z)),
      stop() { ball.active = false; ball.nudge = null; ball.vel.set(0, 0, 0); },
      dropped() { ball.chasing = false; ballLanded(); lookHome(); }, // 放到地上了，马上就能再扔
    }).then((ok) => {
      if (turn !== ball.turn) return; // 已经又扔了一次
      ball.chasing = false;
      if (!ok) { lookHome(); if (!ball.active) ballLanded(); }
    });
  }
  // 镜头跟着球和小柴走，捡回来再转回家门口；手动拖过画面就不跟了
  function lookHome() {
    if (open && ball.follow) focusOn(getDog().houseView(), 3.2, 0.12);
    ball.follow = false;
  }
  function followBall() {
    if (!open || !ball.follow || !ball.chasing) return;
    const d = getDog().object.position;
    const mid = d.clone().lerp(ball.obj.position, 0.5);
    mid.y = 0.25;
    const apart = Math.hypot(d.x - ball.obj.position.x, d.z - ball.obj.position.z);
    focusOn(mid, THREE.MathUtils.clamp(3.4 - apart * 0.6, 2, 3), 0.08);
  }
  // 球停得太贴墙 / 家具：轻轻滚出来一点，给小柴留站的地方
  function roomyPoint(x, z) {
    const M = 0.07;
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
      .some((a) => isFree(px + Math.sin(a) * 0.31, pz + Math.cos(a) * 0.31));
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
        if (isRound()) {
          ball.obj.rotation.x += (dz / d) * st / R;
          ball.obj.rotation.z -= (dx / d) * st / R;
        }
      }
      ball.obj.position.copy(pos);
      if (!isRound()) ball.obj.position.y = 0;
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
    if (pos.x < -hx) { pos.x = -hx; vel.x = Math.abs(vel.x) * 0.45; }
    if (pos.x > hx) { pos.x = hx; vel.x = -Math.abs(vel.x) * 0.45; }
    if (pos.z < -hz) { pos.z = -hz; vel.z = Math.abs(vel.z) * 0.45; }
    if (pos.z > hz) { pos.z = hz; vel.z = -Math.abs(vel.z) * 0.45; }
    // 家具对球来说是一整面墙（不管飞多高），所以球永远停在小柴够得着的地上
    {
      for (const [x1, z1, x2, z2] of BLOCKS) {
        if (pos.x > x1 && pos.x < x2 && pos.z > z1 && pos.z < z2) {
          const d = [pos.x - x1, x2 - pos.x, pos.z - z1, z2 - pos.z];
          const m = Math.min(...d);
          if (m === d[0]) { pos.x = x1; vel.x = -Math.abs(vel.x) * 0.45; }
          else if (m === d[1]) { pos.x = x2; vel.x = Math.abs(vel.x) * 0.45; }
          else if (m === d[2]) { pos.z = z1; vel.z = -Math.abs(vel.z) * 0.45; }
          else { pos.z = z2; vel.z = Math.abs(vel.z) * 0.45; }
        }
      }
    }
    ball.obj.position.copy(pos);
    if (isRound()) {
      ball.obj.rotation.x += (vel.z * dt) / R;
      ball.obj.rotation.z -= (vel.x * dt) / R;
    } else {
      // 小鸡 / 小熊：在空中翻跟头，落地后慢慢坐正
      ball.obj.position.y = pos.y - R;
      if (pos.y > R + 0.01) { ball.obj.rotation.x += vel.z * dt * 6; ball.obj.rotation.y += dt * 4; }
      else { ball.obj.rotation.x *= Math.max(0, 1 - dt * 8); ball.obj.rotation.z *= Math.max(0, 1 - dt * 8); }
    }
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
    get feeding() { return feeding; },
    showBowl,
    // 点墙边的拖把（拖地不需要小柴在家）
    mop() {
      if (!getDog()?.printCount) return toast('地板很干净，不用拖');
      setSelected('mop');
    },
    use: (id) => useItem(id, pet.get().inventory[id] ?? 0),
    get ball() { return ball; },
    // 小柴自己叼着玩：挑一个买过、现在没被拿出去的毛绒玩具
    toys: {
      pick() {
        const inv = pet.get().inventory || {};
        const ids = ['chick', 'bear'].filter((id) => (inv[id] ?? 0) > 0 && !(ball.out && ball.kind === id));
        if (!ids.length || open) return null;
        const id = ids[Math.floor(Math.random() * ids.length)];
        toyBusy = id;
        return { id, mesh: toyMesh(id) };
      },
      done() { toyBusy = null; },
    },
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
      if (!open && selected !== 'mop') return false;
      if (open && ball.ready && ballScreenDist(e.clientX, e.clientY) < 70) {
        flick = { samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
        return true;
      }
      ball.follow = false;
      if (grooming_() || selected === 'mop') {
        combEl.hidden = false;
        combEl.style.left = e.clientX + 'px';
        combEl.style.top = e.clientY + 'px';
        lastPt = { x: e.clientX, y: e.clientY };
        if (selected === 'mop') mopAt(e.clientX, e.clientY);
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
      if (selected === 'mop' && lastPt) {
        combEl.style.left = e.clientX + 'px';
        combEl.style.top = e.clientY + 'px';
        // 手指划得快的时候，中间的也要擦到
        const steps = Math.ceil(Math.hypot(e.clientX - lastPt.x, e.clientY - lastPt.y) / 10) || 1;
        const from = lastPt;
        lastPt = { x: e.clientX, y: e.clientY };
        for (let i = 1; i <= steps && selected === 'mop'; i++) mopAt(from.x + ((e.clientX - from.x) * i) / steps, from.y + ((e.clientY - from.y) * i) / steps);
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
      if (grooming_() || selected === 'mop') {
        combEl.hidden = true;
        lastPt = null;
        return true;
      }
      return false;
    },
    update(dt) {
      stepBall(dt);
      followBall();
      if (ball.ready && !flick && performance.now() - ball.touched > 30000) putBallAway();
      board.visible = isUnlocked();
    },
  };
}
