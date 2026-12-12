// 电脑里的两个小游戏：扫雷（12 行 9 列、22 个雷）和数独（中等 / 困难，每题只有一个答案）
// 进度存在手机里，关掉再打开可以接着玩
const KEY = 'qxx-games-v2';
const COLS = 9;
const ROWS = 12;
const CELLS = COLS * ROWS;
const MINES = 22;
// 一开始给几个数字：越少越难
const GIVENS = { medium: 28, hard: 24 };
const LEVEL_NAME = { medium: '中等', hard: '困难' };

let store = {};
try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// —— 扫雷 ——
export function around(i) {
  const r = Math.floor(i / COLS);
  const c = i % COLS;
  const out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((dr || dc) && r + dr >= 0 && r + dr < ROWS && c + dc >= 0 && c + dc < COLS) out.push((r + dr) * COLS + c + dc);
  }
  return out;
}
const newMines = () => ({ mines: null, open: [], flags: [], over: null });
// 第一下点的格子和它周围都不放雷
export function layMines(first) {
  const safe = new Set([first, ...around(first)]);
  return shuffle([...Array(CELLS).keys()].filter((i) => !safe.has(i))).slice(0, MINES);
}
export function reveal(g, i) {
  if (g.over || g.open.includes(i) || g.flags.includes(i)) return;
  if (!g.mines) g.mines = layMines(i);
  if (g.mines.includes(i)) { g.over = 'lose'; g.hit = i; return; }
  const open = new Set(g.open);
  const todo = [i];
  while (todo.length) {
    const k = todo.pop();
    if (open.has(k) || g.flags.includes(k)) continue;
    open.add(k);
    if (!around(k).some((m) => g.mines.includes(m))) todo.push(...around(k).filter((m) => !open.has(m)));
  }
  g.open = [...open];
  if (g.open.length === CELLS - MINES) { g.over = 'win'; g.flags = [...g.mines]; }
}

function renderMines(body, onWin) {
  const g = store.mines && store.mines.open ? store.mines : (store.mines = newMines());
  body.innerHTML = '';
  const note = el('p', 'panel-note');
  const board = el('div', 'mine-board');
  const flagBtn = el('button', 'game-btn', '🚩 插旗');
  const again = el('button', 'game-btn', '重新开始');
  flagBtn.type = again.type = 'button';
  let flagMode = false;
  const cells = [];
  function draw() {
    note.textContent = g.over === 'win' ? '通关啦！' : g.over === 'lose' ? '踩到雷了，再来一局吧' : `还剩 ${MINES - g.flags.length} 个雷 · 长按插旗`;
    flagBtn.classList.toggle('on', flagMode);
    cells.forEach((c, i) => {
      const open = g.open.includes(i);
      const mine = g.over === 'lose' && g.mines.includes(i);
      const n = open ? around(i).filter((k) => g.mines.includes(k)).length : 0;
      c.className = 'mine-cell' + (open ? ' open n' + n : '') + (mine ? ' mine' : '') + (g.hit === i ? ' hit' : '');
      c.textContent = mine ? '💣' : g.flags.includes(i) ? '🚩' : n || '';
    });
  }
  const toggleFlag = (i) => {
    if (g.over || g.open.includes(i)) return;
    g.flags = g.flags.includes(i) ? g.flags.filter((k) => k !== i) : [...g.flags, i];
  };
  for (let i = 0; i < CELLS; i++) {
    const c = el('button', 'mine-cell');
    c.type = 'button';
    let timer = 0;
    let held = false;
    let start = null;
    c.onpointerdown = (e) => {
      held = false;
      start = { x: e.clientX, y: e.clientY };
      clearTimeout(timer);
      timer = setTimeout(() => { held = true; toggleFlag(i); save(); draw(); }, 350);
    };
    c.onpointermove = (e) => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) clearTimeout(timer); };
    c.onpointerup = c.onpointercancel = c.onpointerleave = () => clearTimeout(timer);
    c.oncontextmenu = (e) => e.preventDefault();
    c.onclick = () => {
      if (held) { held = false; return; }
      if (g.over) return;
      if (flagMode) toggleFlag(i); else reveal(g, i);
      const won = g.over === 'win';
      save();
      draw();
      if (won) onWin();
    };
    cells.push(c);
    board.appendChild(c);
  }
  flagBtn.onclick = () => { flagMode = !flagMode; draw(); };
  again.onclick = () => { store.mines = newMines(); save(); renderMines(body, onWin); };
  const row = el('div', 'game-row');
  row.append(flagBtn, again);
  body.append(note, board, row);
  draw();
}

// —— 数独 ——
const BOX = (i) => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);
const PEERS = Array.from({ length: 81 }, (_, i) => [...Array(81).keys()].filter((k) => k !== i && (k % 9 === i % 9 || Math.floor(k / 9) === Math.floor(i / 9) || BOX(k) === BOX(i))));
const options = (g, i) => { const used = new Set(PEERS[i].map((k) => g[k])); return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => !used.has(v)); };
// 数一数有几个答案（数到 limit 就停）；fill 为真时把找到的第一个答案填进去
export function solve(g, limit = 2, fill = false) {
  let best = -1;
  let opts = null;
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    const o = options(g, i);
    if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length < 2) break; }
  }
  if (best < 0) return 1;
  let n = 0;
  for (const v of fill ? shuffle(opts) : opts) {
    g[best] = v;
    n += solve(g, limit - n, fill);
    if (fill && n) return n;
    if (n >= limit) break;
  }
  g[best] = 0;
  return n;
}
export function makeSudoku(level) {
  let best = null;
  // 挖到够难为止；运气不好挖不动就换一题再挖
  for (let t = 0; t < 12; t++) {
    const s = digSudoku(level);
    if (!best || s.left < best.left) best = s;
    if (best.left <= GIVENS[level]) break;
  }
  return { level, puzzle: best.puzzle, cells: [...best.puzzle], notes: {}, won: false };
}
function digSudoku(level) {
  const full = Array(81).fill(0);
  solve(full, 1, true);
  const puzzle = [...full];
  let left = 81;
  for (const i of shuffle([...Array(81).keys()])) {
    if (left <= GIVENS[level]) break;
    const v = puzzle[i];
    puzzle[i] = 0;
    if (solve([...puzzle], 2) !== 1) puzzle[i] = v; else left--;
  }
  return { puzzle, left };
}

function renderSudoku(body, level, onWin) {
  store.sudoku = store.sudoku || {};
  const g = store.sudoku[level] || (store.sudoku[level] = makeSudoku(level));
  save();
  body.innerHTML = '';
  const note = el('p', 'panel-note');
  const board = el('div', 'sudoku-board');
  const pad = el('div', 'sudoku-pad');
  const noteBtn = el('button', 'game-btn', '✏️ 草稿');
  const erase = el('button', 'game-btn', '擦掉');
  const again = el('button', 'game-btn', '换一题');
  noteBtn.type = erase.type = again.type = 'button';
  let sel = -1;
  let noting = false;
  const cells = [];
  const clash = (i) => g.cells[i] && PEERS[i].some((k) => g.cells[k] === g.cells[i]);
  function draw() {
    const empty = g.cells.filter((v) => !v).length;
    note.textContent = g.won ? '通关啦！' : empty ? `${LEVEL_NAME[level]} · 还剩 ${empty} 格` : '有数字重复了，红色的地方看一看';
    noteBtn.classList.toggle('on', noting);
    cells.forEach((c, i) => {
      const v = g.cells[i];
      const same = sel >= 0 && v && v === g.cells[sel];
      c.className = 'sudoku-cell' + (g.puzzle[i] ? ' given' : '') + (i === sel ? ' sel' : same ? ' same' : sel >= 0 && PEERS[sel].includes(i) ? ' peer' : '')
        + (clash(i) ? ' bad' : '') + (i % 9 % 3 === 2 && i % 9 < 8 ? ' br' : '') + (Math.floor(i / 9) % 3 === 2 && i < 72 ? ' bb' : '');
      c.innerHTML = '';
      if (v) c.textContent = v;
      else if (g.notes[i]?.length) {
        const box = el('span', 'sudoku-notes');
        for (let k = 1; k <= 9; k++) box.appendChild(el('i', '', g.notes[i].includes(k) ? k : ''));
        c.appendChild(box);
      }
    });
  }
  function put(v) {
    if (g.won || sel < 0 || g.puzzle[sel]) return;
    if (noting && v) {
      if (g.cells[sel]) return;
      const cur = g.notes[sel] || [];
      g.notes[sel] = cur.includes(v) ? cur.filter((k) => k !== v) : [...cur, v];
    } else {
      g.cells[sel] = g.cells[sel] === v ? 0 : v;
      delete g.notes[sel];
      // 填对位置后，同一行 / 列 / 宫里的草稿自动划掉这个数
      if (v) for (const k of PEERS[sel]) if (g.notes[k]) g.notes[k] = g.notes[k].filter((x) => x !== v);
    }
    const won = g.cells.every(Boolean) && !g.cells.some((_, i) => clash(i));
    if (won) g.won = true;
    save();
    draw();
    if (won) onWin();
  }
  for (let i = 0; i < 81; i++) {
    const c = el('button', 'sudoku-cell');
    c.type = 'button';
    c.onclick = () => { sel = i; draw(); };
    cells.push(c);
    board.appendChild(c);
  }
  for (let v = 1; v <= 9; v++) {
    const b = el('button', 'sudoku-key', v);
    b.type = 'button';
    b.onclick = () => put(v);
    pad.appendChild(b);
  }
  noteBtn.onclick = () => { noting = !noting; draw(); };
  erase.onclick = () => put(0);
  again.onclick = () => { delete store.sudoku[level]; renderSudoku(body, level, onWin); };
  const row = el('div', 'game-row');
  row.append(noteBtn, erase, again);
  body.append(note, board, pad, row);
  draw();
}

// show(kind, title) 打开面板并返回放内容的地方；progress() 是“2/3”这样的文字；onWin() 通关一次
export function createGames({ show, progress, onWin }) {
  function menu() {
    const body = show('games', '电脑');
    body.appendChild(el('p', 'panel-note', progress()));
    const list = el('div', 'game-menu');
    const add = (icon, name, sub, fn) => {
      const b = el('button', 'game-item');
      b.type = 'button';
      const info = el('span', 'game-info');
      info.append(el('b', '', name), el('small', '', sub));
      b.append(el('span', 'game-icon', icon), info);
      b.onclick = fn;
      list.appendChild(b);
    };
    const sub = (lv) => { const g = store.sudoku?.[lv]; return g && !g.won && g.cells.some((v, i) => v !== g.puzzle[i]) ? '接着上次的玩' : '每题只有一个答案'; };
    add('💣', '扫雷', store.mines?.open?.length && !store.mines.over ? '接着上次的玩' : `${MINES} 个雷，第一下不会踩雷`, () => renderMines(show('games', '扫雷'), onWin));
    add('🔢', '数独 · 中等', sub('medium'), () => renderSudoku(show('games', '数独'), 'medium', onWin));
    add('🧩', '数独 · 困难', sub('hard'), () => renderSudoku(show('games', '数独'), 'hard', onWin));
    body.appendChild(list);
  }
  return { open: menu };
}
