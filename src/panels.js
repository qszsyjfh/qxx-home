// 小柜子（商店）、日记本、收藏夹：从屏幕下方升起的面板
import { ITEMS, SHOP, DOG_NAME } from './config.js';
import { iconOf } from './goods.js';
import * as pet from './pet.js';
import * as sync from './sync.js';
import { createBoard, errorText } from './board.js';

const WEEK = '日一二三四五六';
const dateText = (t) => { const d = new Date(t); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]}`; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

const timeText = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const signed = (n) => (n > 0 ? '+' : '−') + Math.abs(n);

export function createPanels({ openSheet, toast, onDiaryBought, onBowl, useFood, onUnread, events = [] }) {
  const wrap = document.getElementById('panel');
  const card = wrap.querySelector('.panel');
  const titleEl = document.getElementById('panelTitle');
  const body = document.getElementById('panelBody');
  let current = null;
  const close = () => { wrap.hidden = true; current = null; card.className = 'panel'; };
  document.getElementById('panelClose').onclick = close;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  function show(kind, title) {
    current = kind;
    card.className = 'panel ' + kind;
    titleEl.textContent = title;
    body.innerHTML = '';
    body.scrollTop = 0;
    wrap.hidden = false;
  }

  // —— 小柜子 ——
  // 玩具买过一个就不卖了；日记本只卖一次
  const soldOut = (id) => {
    const s = pet.get();
    if (ITEMS[id].kind === 'book') return !!s.owned?.[id];
    if (ITEMS[id].kind === 'toy' || ITEMS[id].kind === 'tool') return (s.inventory?.[id] ?? 0) > 0;
    return false;
  };
  let shopTab = 'dog';
  function openShop(tab = 'dog') {
    show('shop', '小柜子');
    shopTab = tab;
    if (tab === 'qq') loadRewards(); else renderShop();
  }
  function shopTabs() {
    body.innerHTML = '';
    const tabs = el('div', 'tabs');
    for (const [id, name] of [['dog', `给${DOG_NAME}的`], ['qq', '给 qq 的']]) {
      const b = el('button', id === shopTab ? 'on' : '', name);
      b.type = 'button';
      b.onclick = () => openShop(id);
      tabs.appendChild(b);
    }
    body.appendChild(tabs);
  }

  // —— 给 qq 的奖励：xmww 在管理页上架，用星星换 ——
  let rewards = null;
  let swap = null; // 没换成功的那次：再点时用同一个编号，不会扣两次
  async function loadRewards() {
    renderRewards(rewards ? '' : '正在打开…');
    if (sync.status() === 'off' || sync.status() === 'wrong') return;
    const r = await sync.api('qq_rewards', {});
    if (!r.error) rewards = r;
    if (current === 'shop' && shopTab === 'qq') renderRewards(r.error ? `${errorText(r.error)}，等一下再试` : '');
  }
  function renderRewards(note = '') {
    shopTabs();
    if (sync.status() === 'off' || sync.status() === 'wrong') {
      body.appendChild(el('p', 'panel-empty', sync.status() === 'wrong' ? '口令换过了，要重新输入' : '输入你们俩的口令\n就能看到 xmww 给你准备的奖励'));
      const b = el('button', 'shop-buy wide', '输入口令');
      b.type = 'button';
      b.onclick = () => openConnect(() => openShop('qq'));
      body.appendChild(b);
      return;
    }
    const have = pet.get().stars;
    body.appendChild(el('p', 'panel-note', note || `你有 ⭐ ${have} 颗星星 · 换了以后 xmww 会收到通知`));
    if (!rewards) return;
    const list = el('div', 'shop-list');
    for (const w of rewards.rewards) {
      const row = el('div', 'shop-item');
      const info = el('div', 'shop-info');
      info.appendChild(el('b', '', w.name));
      if (w.note) info.appendChild(el('span', 'shop-desc', w.note));
      const b = el('button', 'shop-buy' + (have < w.price ? ' poor' : ''), `⭐ ${w.price}`);
      b.type = 'button';
      b.onclick = () => askSwap(w);
      row.append(el('div', 'shop-icon gift', '🎁'), info, b);
      list.appendChild(row);
    }
    if (!rewards.rewards.length) list.appendChild(el('p', 'panel-empty', 'xmww 还没有上架奖励'));
    body.appendChild(list);
    if (!rewards.mine.length) return;
    body.appendChild(el('p', 'panel-note mine', '换过的'));
    for (const m of rewards.mine) {
      const row = el('div', 'stars-row');
      const info = el('div', 'stars-why');
      info.append(el('b', '', m.name), el('small', '', `${timeText(m.at)} · ⭐ ${m.price}`));
      row.append(info, el('span', 'swap-state' + (m.done ? ' done' : ''), m.done ? '兑现啦' : '等 xmww 兑现'));
      body.appendChild(row);
    }
  }
  function askSwap(w) {
    const have = pet.get().stars;
    if (have < w.price) return toast(`星星还不够，还差 ${w.price - have} 颗`);
    openSheet(`换「${w.name}」吗？`, `要用掉 ⭐ ${w.price} 颗星星`, [
      { label: '换', onClick: async () => {
        if (swap?.busy) return;
        if (!swap || swap.reward !== w.id) swap = { reward: w.id, id: crypto.randomUUID() };
        swap.busy = true;
        toast('正在换…');
        const r = await sync.redeem(swap.id, w.id, w.price);
        swap.busy = false;
        if (r.error) {
          if (r.error !== 'offline') swap = null;
          toast({ gone: '这个奖励刚刚下架了', changed: '价格刚刚变了，再看一看', poor: '星星不够了' }[r.error] || `${errorText(r.error)}，再试一次`, 3600);
          if (current === 'shop' && shopTab === 'qq' && r.error !== 'offline') loadRewards();
          return;
        }
        swap = null;
        rewards = r;
        toast(`换好啦！已经告诉 xmww 你要「${w.name}」了`, 4200);
        if (current === 'shop' && shopTab === 'qq') renderRewards();
      } },
      { label: '再想想', ghost: true },
    ]);
  }

  function renderShop() {
    const s = pet.get();
    shopTabs();
    body.appendChild(el('p', 'panel-note', `你有 ⭐ ${s.stars} 颗星星 · 照顾${DOG_NAME}就能攒星星`));
    const list = el('div', 'shop-list');
    for (const { id, price, desc } of SHOP) {
      const it = ITEMS[id];
      if (!it || soldOut(id)) continue;
      const row = el('div', 'shop-item');
      const icon = el('div', 'shop-icon');
      icon.innerHTML = iconOf(id);
      const info = el('div', 'shop-info');
      const have = s.inventory?.[id] ?? 0;
      info.appendChild(el('b', '', it.name));
      if (desc) info.appendChild(el('span', 'shop-desc', desc));
      if (have && ['food', 'chew', 'wipe', 'bath'].includes(it.kind)) info.appendChild(el('span', 'shop-have', `物品栏里还有 ${have} 个`));
      const btn = el('button', 'shop-buy', `⭐ ${price}`);
      btn.type = 'button';
      if (s.stars < price) btn.classList.add('poor');
      btn.onclick = () => buy(id, price);
      row.append(icon, info, btn);
      list.appendChild(row);
    }
    body.appendChild(list);
  }
  function buy(id, price) {
    const it = ITEMS[id];
    if (pet.get().stars < price) return toast(`星星还不够，还差 ${price - pet.get().stars} 颗`);
    openSheet(`买${it.name}吗？`, `要用掉 ⭐ ${price} 颗星星`, [
      { label: '买', onClick: () => {
        if (pet.get().stars < price || soldOut(id)) return;
        if (!pet.addStars(-price, 'buy', `买了${it.name}`)) return;
        if (it.kind === 'book') {
          pet.set({ owned: { ...(pet.get().owned || {}), [id]: Date.now() } });
          onDiaryBought?.();
          toast('日记本放在书桌上啦，点一下就能翻开');
        } else {
          const inv = { ...pet.get().inventory };
          inv[id] = (inv[id] ?? 0) + 1;
          pet.set({ inventory: inv });
          if (id === 'mop') { onDiaryBought?.(); toast('拖把靠在小柜子旁边啦，点一下就能拖地', 3600); }
          else toast(`买好啦，${it.name}放进${DOG_NAME}的物品栏了`);
        }
        if (current === 'shop' && shopTab === 'dog') renderShop();
      } },
      { label: '再想想', ghost: true },
    ]);
  }

  // —— 日记本：小柴写的所有日记，最新的在最上面 ——
  function openDiary() {
    show('diary', `${DOG_NAME}的日记`);
    const diary = [...(pet.get().diary || [])].reverse();
    if (!diary.length) {
      body.appendChild(el('p', 'panel-empty', `还没有日记哦\n${DOG_NAME}出门溜达回来会写`));
      return;
    }
    body.appendChild(el('p', 'panel-note', `一共 ${diary.length} 篇`));
    for (const d of diary) {
      const page = el('div', 'diary-page');
      page.append(el('div', 'diary-date', dateText(d.date)), el('p', 'diary-text', d.text));
      body.appendChild(page);
    }
  }

  // —— 收藏夹：从小柴身上摘下来、收好的东西 ——
  function openCollection() {
    show('collection', '收藏夹');
    const all = pet.get().collection || [];
    const kept = all.filter((c) => !c.trashed).reverse();
    if (!kept.length) {
      body.appendChild(el('p', 'panel-empty', `还没有收藏哦\n${DOG_NAME}出门偶尔会带东西回来\n把它身上的东西摘下来就会收进这里`));
      return;
    }
    const thrown = all.length - kept.length;
    body.appendChild(el('p', 'panel-note', `收好了 ${kept.length} 件${thrown ? ` · 扔掉了 ${thrown} 件` : ''}`));
    const grid = el('div', 'col-grid');
    const detail = el('div', 'col-detail');
    detail.hidden = true;
    kept.forEach((c, i) => {
      const cell = el('button', 'col-cell');
      cell.type = 'button';
      cell.append(el('span', 'col-emoji', c.emoji || '🎁'), el('span', 'col-name', c.name));
      cell.onclick = () => {
        grid.querySelectorAll('.col-cell').forEach((x) => x.classList.toggle('on', x === cell && !cell.classList.contains('on')));
        if (!cell.classList.contains('on')) { detail.hidden = true; return; }
        const ev = events.find((e) => e.id === c.event);
        detail.innerHTML = '';
        detail.append(el('b', '', `${c.emoji || '🎁'} ${c.name}`), el('span', 'col-date', `${dateText(c.date)} 带回来的`));
        if (ev?.what) detail.appendChild(el('p', '', ev.what));
        detail.hidden = false;
      };
      grid.appendChild(cell);
      void i;
    });
    body.append(grid, detail);
  }

  // —— 星星：最近 15 条记录 + 和 xmww 连上 ——
  function openStars() {
    show('stars', '星星');
    renderStars();
  }
  function renderStars() {
    const s = pet.get();
    body.innerHTML = '';
    body.appendChild(el('p', 'stars-total', `⭐ ${s.stars}`));
    const st = sync.status();
    const link = el('div', 'stars-link');
    link.appendChild(el('span', '', { ok: '已经和 xmww 连上了', waiting: '暂时连不上，星星先记在手机里', wrong: '口令换过了，要重新输入', off: '还没有和 xmww 连上' }[st]));
    if (st === 'off' || st === 'wrong') {
      const b = el('button', 'game-btn', '输入口令');
      b.type = 'button';
      b.onclick = () => openConnect();
      link.appendChild(b);
    }
    body.appendChild(link);
    body.appendChild(el('p', 'panel-note', '最近 15 条记录'));
    const log = s.starLog.slice(-15).reverse();
    if (!log.length) return body.appendChild(el('p', 'panel-empty', '还没有记录'));
    for (const e of log) {
      const row = el('div', 'stars-row');
      const info = el('div', 'stars-why');
      info.append(el('b', '', e.admin ? `xmww${e.n > 0 ? '送的' : '扣的'}${e.why ? '：' + e.why : ''}` : e.why || '星星'), el('small', '', timeText(e.t)));
      row.append(info, el('span', 'stars-n' + (e.n < 0 ? ' minus' : ''), signed(e.n)));
      body.appendChild(row);
    }
  }
  function openConnect(done = openStars) {
    show('stars', '和 xmww 连上');
    body.appendChild(el('p', 'panel-note', '输入你们俩的口令，星星、留言板和奖励就都连上了。只用输入一次。'));
    const form = el('form', 'pass-form');
    const input = el('input');
    input.type = 'text';
    input.name = 'qxx-words';
    input.placeholder = '口令';
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    const msg = el('p', 'pass-msg');
    const b = el('button', 'shop-buy', '连上');
    b.type = 'submit';
    form.append(input, b);
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!input.value.trim() || b.disabled) return;
      b.disabled = true;
      msg.textContent = '正在连…';
      const err = await sync.connect(input.value);
      b.disabled = false;
      if (!err) { if (current === 'stars') done(); return toast('连上啦'); }
      msg.textContent = { pass: '口令不对，再看一看', locked: '试太多次了，过 10 分钟再来', unset: 'xmww 还没有设好口令', offline: '网络连不上，等一下再试' }[err] || '没连上，等一下再试';
    };
    body.append(form, msg);
  }
  pet.onChange(() => { if (current === 'stars' && !body.querySelector('.pass-form')) renderStars(); });
  sync.onStatus(() => { if (current === 'stars' && !body.querySelector('.pass-form')) renderStars(); });

  // —— 垃圾桶：扔掉过的东西，只能看 ——
  function openTrash() {
    show('trash', '垃圾桶');
    const s = pet.get();
    const list = [
      ...s.collection.filter((c) => c.trashed).map((c) => ({ date: c.date, name: c.name, emoji: c.emoji })),
      ...s.trash.map((c) => ({ date: c.date, name: ITEMS[c.id]?.name || c.id, icon: c.id })),
    ].sort((a, b) => b.date - a.date);
    if (!list.length) return body.appendChild(el('p', 'panel-empty', '空空的，还没扔过东西'));
    body.appendChild(el('p', 'panel-note', `一共扔掉了 ${list.length} 件`));
    for (const c of list) {
      const row = el('div', 'stars-row');
      const icon = el('span', 'trash-icon', c.icon ? undefined : c.emoji || '🎁');
      if (c.icon) icon.innerHTML = iconOf(c.icon);
      const info = el('div', 'stars-why');
      info.append(el('b', '', c.name), el('small', '', `${dateText(c.date)} 扔掉的`));
      row.append(icon, info);
      body.appendChild(row);
    }
  }

  // —— 碗里剩的东西：混点别的 / 扔掉 ——
  function openBowl() {
    const id = pet.get().bowl;
    if (!id) return;
    const name = ITEMS[id].name;
    openSheet(`碗里还剩着${name}`, `${DOG_NAME}不爱吃这个。混进它喜欢的零食里，说不定就吃了`, [
      { label: '混点别的', onClick: openMix },
      { label: '扔掉', ghost: true, onClick: () => {
        pet.set({ bowl: null, trash: [...pet.get().trash, { id, date: Date.now() }].slice(-200) });
        onBowl();
        toast(`${name}扔进垃圾桶了`);
      } },
      { label: '先放着', ghost: true },
    ]);
  }
  function openMix() {
    const s = pet.get();
    show('shop', '混点什么呢');
    const list = el('div', 'shop-list');
    for (const [id, it] of Object.entries(ITEMS)) {
      const n = s.inventory[id] ?? 0;
      if (it.kind !== 'food' || it.taste === 'no' || (!it.unlimited && n < 1)) continue;
      const row = el('div', 'shop-item');
      const icon = el('div', 'shop-icon');
      icon.innerHTML = iconOf(id);
      const info = el('div', 'shop-info');
      info.appendChild(el('b', '', it.name));
      if (!it.unlimited) info.appendChild(el('span', 'shop-have', `还有 ${n} 个`));
      const b = el('button', 'shop-buy', '混进去');
      b.type = 'button';
      b.onclick = () => { close(); useFood(id); };
      row.append(icon, info, b);
      list.appendChild(row);
    }
    body.appendChild(list);
  }

  // 给小游戏用：打开一个空面板
  const openBlank = (kind, title) => { show(kind, title); return body; };

  const board = createBoard({ show: openBlank, isOpen: (kind) => current === kind, connect: openConnect, toast, onUnread: (v) => onUnread?.(v) });

  return { openBoard: board.open, boardNotice: board.notice, openShop, openDiary, openCollection, openStars, openConnect, openTrash, openBowl, openBlank, close, get isOpen() { return !wrap.hidden; } };
}
