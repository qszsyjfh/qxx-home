// 墙上的留言板：两个人都能写和回复，存在数据库里；只有 xmww 能在管理页删
import * as sync from './sync.js';

const SEEN = 'qxx-board-seen';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const timeText = (t) => { const d = new Date(t); const y = d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}年`; return `${y}${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const NAME = { qq: '我', xmww: 'xmww' };
const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
export const errorText = (e) => ({ pass: '口令换过了，要重新输入', locked: '口令试太多次了，过 10 分钟再来', unset: 'xmww 还没有设好口令', offline: '网络连不上' }[e] || '没成功');

// show(kind, title) 打开面板并返回内容容器；isOpen(kind)；connect(done) 去输口令；onUnread(有没有新留言)
export function createBoard({ show, isOpen, connect, toast, onUnread }) {
  let items = [];
  let more = false;
  let reply = null;
  let draft = '';      // 没发出去的字先留着，关掉面板也不丢
  let sending = null;  // 正在发 / 没发成功的那条：重发时用同一个编号，不会变成两条
  let latest = 0;
  let toasted = 0;
  const seen = () => { try { return Number(localStorage.getItem(SEEN) || 0); } catch { return 0; } };

  function merge(page, older = false) {
    const low = page.items.length ? page.items.at(-1).id : 0;
    // 最新一页范围里，xmww 删掉的也要从这里消失
    const keep = older ? items : items.filter((m) => page.more && m.id < low);
    const had = new Set(page.items.map((m) => m.id));
    if (older || !keep.length) more = page.more;
    items = [...keep.filter((m) => !had.has(m.id)), ...page.items].sort((a, b) => b.id - a.id);
    const last = Math.max(0, ...items.filter((m) => m.who === 'xmww').map((m) => m.id));
    latest = Math.max(latest, last);
    if (isOpen('board') && last > seen()) { try { localStorage.setItem(SEEN, last); } catch {} }
    onUnread(latest > seen());
  }
  // 每次同步时知道 xmww 最新的留言编号
  function notice(id) {
    latest = Math.max(latest, id);
    const unread = latest > seen();
    onUnread(unread);
    if (unread && toasted < latest && !isOpen('board')) { toasted = latest; toast('墙上有 xmww 的新留言', 3600); }
  }

  let ui = null;
  function drawList() {
    if (!ui || !isOpen('board')) return;
    ui.list.replaceChildren(...items.map((m) => {
      const note = el('div', 'msg ' + m.who);
      const head = el('div', 'msg-head');
      head.append(el('b', '', NAME[m.who]), el('span', '', timeText(m.at)));
      note.appendChild(head);
      if (m.re) note.appendChild(el('div', 'msg-re', `${NAME[m.re.who]}：${m.re.text}`));
      note.append(el('p', '', m.text), button('msg-reply', '回复', () => { reply = m; drawReply(); ui.input.focus(); }));
      return note;
    }));
    if (!items.length) ui.list.appendChild(el('p', 'panel-empty', '墙上还空着，写第一张吧'));
    ui.more.hidden = !more;
  }
  function drawReply() {
    ui.re.hidden = !reply;
    ui.re.replaceChildren();
    if (reply) ui.re.append(el('span', '', `回复 ${NAME[reply.who]}：${reply.text.slice(0, 30)}`), button('', '取消', () => { reply = null; drawReply(); }));
  }
  async function load(before = null) {
    const mine = ui;
    const r = await sync.api('qq_board', { p_before: before });
    if (mine !== ui || !isOpen('board')) return;
    if (r.error) {
      if (r.error === 'pass') return open();
      ui.state.replaceChildren(el('span', '', errorText(r.error)), button('game-btn', '再试一次', () => { ui.state.replaceChildren(el('span', '', '正在打开…')); load(before); }));
      ui.state.hidden = false;
      return;
    }
    ui.state.hidden = true;
    merge(r, before !== null);
    drawList();
  }
  async function send() {
    const text = ui.input.value.trim();
    if (!text || ui.send.disabled) return;
    if (!sending || sending.text !== text || sending.reply !== (reply?.id ?? null)) sending = { id: crypto.randomUUID(), text, reply: reply?.id ?? null };
    const mine = ui;
    ui.send.disabled = true;
    ui.msg.textContent = '正在贴上去…';
    const r = await sync.api('qq_post', { p_id: sending.id, p_body: text, p_reply: sending.reply });
    mine.send.disabled = false;
    if (r.error) { mine.msg.textContent = `${errorText(r.error)}，还没贴上去，字都留着，再点一次“贴上去”`; return; }
    sending = null;
    if (draft.trim() === text) draft = '';
    if (mine.input.value.trim() === text) mine.input.value = '';
    reply = null;
    merge(r);
    mine.msg.textContent = '贴好啦';
    if (mine === ui && isOpen('board')) { count(); drawReply(); drawList(); }
  }
  const count = () => { const n = ui.input.value.length; ui.count.textContent = n > 400 ? `${n}/500` : ''; };

  function open() {
    const body = show('board', '留言板');
    ui = null;
    if (sync.status() === 'off' || sync.status() === 'wrong') {
      body.appendChild(el('p', 'panel-empty', sync.status() === 'wrong' ? '口令换过了，要重新输入' : '输入你们俩的口令\n就能在这里互相留言'));
      body.appendChild(button('shop-buy wide', '输入口令', () => connect(open)));
      return;
    }
    const form = el('form', 'msg-form');
    const input = el('textarea');
    input.maxLength = 500;
    input.rows = 3;
    input.placeholder = '写点什么给 xmww';
    input.value = draft;
    const row = el('div', 'msg-row');
    const sendBtn = el('button', 'shop-buy', '贴上去');
    sendBtn.type = 'submit';
    ui = { input, send: sendBtn, re: el('div', 'msg-replying'), count: el('span', 'msg-count'), msg: el('span', 'msg-status'), state: el('div', 'stars-link'), list: el('div', 'msg-list'), more: button('game-btn wide', '看更早的', () => load(items.at(-1)?.id ?? null)) };
    input.oninput = () => { draft = input.value; ui.msg.textContent = ''; count(); };
    form.onsubmit = (e) => { e.preventDefault(); send(); };
    row.append(ui.msg, ui.count, sendBtn);
    form.append(ui.re, input, row);
    ui.state.appendChild(el('span', '', '正在打开…'));
    ui.state.hidden = items.length > 0;
    body.append(form, ui.state, ui.list, ui.more);
    ui.more.hidden = true;
    drawReply();
    if (items.length) drawList();
    load();
  }
  // 开着的时候每 8 秒看看有没有新的
  setInterval(() => { if (isOpen('board') && ui && !document.hidden && !ui.send.disabled && ui.state.hidden) load(); }, 8000);
  return { open, notice };
}
