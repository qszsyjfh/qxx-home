// 测试面板：只在预览版里有（网址后面加 ?test），正式版完全不包含这段代码
export function mountTestPanel(api) {
  const { dog, pet, events, returnFromWalk, goBed, forceWake } = api;
  const css = document.createElement('style');
  css.textContent = `
    .tp-gear { position: fixed; right: 12px; bottom: 120px; z-index: 50; width: 40px; height: 40px; border-radius: 50%;
      border: 1px solid #c9b8a3; background: #fff8ee; font-size: 20px; }
    .tp { position: fixed; left: 8px; right: 8px; bottom: 8px; max-height: 70vh; overflow: auto; z-index: 51;
      background: #fffdf8; color: #3a2f28; border: 1px solid #e3d6c6; border-radius: 14px; padding: 10px 12px; font-size: 13px; }
    .tp[hidden] { display: none; }
    .tp h3 { margin: 10px 0 6px; font-size: 14px; }
    .tp h3:first-child { margin-top: 0; }
    .tp .row { display: flex; flex-wrap: wrap; gap: 6px; }
    .tp button { padding: 6px 10px; border-radius: 9px; border: 1px solid #d9c8b4; background: #fff; color: #3a2f28; font: inherit; }
    .tp select { width: 100%; padding: 6px; font: inherit; margin-bottom: 6px; }
    .tp label { display: grid; grid-template-columns: 52px 1fr 34px; gap: 6px; align-items: center; margin: 2px 0; }
    .tp .log { white-space: pre-line; color: #8a7a6a; font-size: 12px; max-height: 120px; overflow: auto; }
    .tp .close { position: sticky; top: 0; float: right; }
  `;
  document.head.appendChild(css);
  const gear = document.createElement('button');
  gear.className = 'tp-gear';
  gear.textContent = '⚙';
  const panel = document.createElement('div');
  panel.className = 'tp';
  panel.hidden = true;
  document.body.append(gear, panel);
  gear.onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) render(); };

  const btn = (label, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = async () => { try { await fn(); } catch (e) { alert(e.message); } render(); };
    return b;
  };
  const row = (...kids) => { const r = document.createElement('div'); r.className = 'row'; r.append(...kids); return r; };
  const h = (t) => { const e = document.createElement('h3'); e.textContent = t; return e; };
  const waitIdle = async () => { panel.hidden = true; while (dog.busy) await new Promise((r) => setTimeout(r, 150)); };

  function render() {
    panel.innerHTML = '';
    panel.append(btn('收起', () => { panel.hidden = true; }));
    panel.lastChild.className = 'close';

    // —— 彩蛋 ——
    panel.append(h(`彩蛋（共 ${events.length} 条）`));
    const sel = document.createElement('select');
    for (const e of events) {
      const o = document.createElement('option');
      o.value = e.id;
      o.textContent = `${e.id}${e.rare ? '★' : ''}${e.sad ? '☁' : ''}${e.mud ? '泥' : ''}${e.item ? e.item.emoji : ''} ${e.what}`;
      sel.appendChild(o);
    }
    panel.append(sel, row(
      btn('触发这条彩蛋', async () => {
        const ev = events.find((e) => e.id === sel.value);
        await waitIdle();
        if (!dog.away) dog.startAway();
        await returnFromWalk(ev);
      }),
      btn('随机出门回来', async () => { await waitIdle(); if (!dog.away) dog.startAway(); await returnFromWalk(); }),
      btn('普通溜达（无彩蛋）', async () => { await waitIdle(); if (!dog.away) dog.startAway(); await returnFromWalk(null); }),
      btn('看着它出门（5 秒后回来）', async () => { await waitIdle(); await dog.leave(); await new Promise((r) => setTimeout(r, 5000)); await returnFromWalk(); }),
    ));

    // —— 各种反应 ——
    panel.append(h('反应'), row(
      btn('疯跑 15 秒', async () => { await waitIdle(); dog.zoomies(15); }),
      btn('深夜去睡觉', async () => { await waitIdle(); goBed(); }),
      btn('强制叫醒', () => forceWake()),
      btn('好几天没来', async () => { await waitIdle(); await dog.greet(); }),
      btn('戳 10 下（生气）', async () => { for (let i = 0; i < 10; i++) { dog.poke(); await new Promise((r) => setTimeout(r, 200)); } }),
    ), row(
      btn('脚上带泥（清洁 40）', () => pet.set({ pawMud: true, clean: 40 })),
      btn('脏到要洗澡（清洁 10）', () => pet.set({ pawMud: true, clean: 10 })),
      btn('变干净', () => { pet.set({ pawMud: false, clean: 100 }); dog.clearPrints(); }),
      btn('湿巾和洗澡券各 +2', () => { const inv = { ...pet.get().inventory }; inv.wipe = (inv.wipe || 0) + 2; inv.bath = (inv.bath || 0) + 2; pet.set({ inventory: inv }); }),
      btn('星星 +50', () => pet.addStars(50, 'test', '测试')),
      btn('踩一地泥脚印', async () => { await waitIdle(); pet.set({ pawMud: true, clean: 40 }); await dog.muddyWander(); }),
      btn('小游戏通关 1 次', () => pet.addWin()),
      btn('所有吃的、玩具各 +1', () => { const inv = { ...pet.get().inventory }; for (const k of ['beefCan', 'salmonCan', 'goatMilk', 'pumpkin', 'chickenJerky', 'duckJerky', 'beefCubes', 'fdQuail', 'fdSalmon', 'fdYolk', 'apple', 'blueberry', 'sweetPotato', 'carrot', 'dentalBone', 'yakChew', 'rawhide', 'duckStick', 'cake', 'can']) inv[k] = (inv[k] || 0) + 1; inv.chick = 1; inv.bear = 1; inv.mop = 1; pet.set({ inventory: inv }); }),
      btn('自己叼玩具玩', async () => { await waitIdle(); await dog.playWithToy(); }),
      btn('爱答不理', () => pet.set({ mood: 15, charmedUntil: 0 })),
      btn('心情变好', () => pet.set({ mood: 95 })),
      btn('好感升一级', () => {
        const lv = pet.levelOf();
        if (lv.next !== null) pet.change({ affection: lv.next - pet.get().affection });
      }),
      btn('好感清零', () => pet.set({ affection: 0 })),
    ));

    // —— 状态 ——
    panel.append(h('状态'));
    const s = pet.get();
    for (const [k, name, max] of [['fullness', '饱食', 100], ['mood', '心情', 100], ['clean', '清洁', 100], ['energy', '精力', 100], ['affection', '好感', 500]]) {
      const l = document.createElement('label');
      const out = document.createElement('span');
      out.textContent = Math.round(s[k]);
      const r = document.createElement('input');
      r.type = 'range';
      r.min = 0;
      r.max = max;
      r.step = 1;
      r.value = Math.round(s[k]);
      r.oninput = () => { out.textContent = r.value; pet.set({ [k]: +r.value }); };
      l.append(name, r, out);
      panel.append(l);
    }

    // —— 记录 ——
    const diary = s.diary || [];
    const col = s.collection || [];
    panel.append(h(`日记 ${diary.length} 篇 · 收藏 ${col.length} 件`));
    const log = document.createElement('div');
    log.className = 'log';
    log.textContent = [
      ...diary.slice(-4).map((d) => `📖 ${new Date(d.date).toLocaleString('zh-CN')}  ${d.text}`),
      ...col.slice(-4).map((c) => `${c.emoji} ${c.name}${c.trashed ? '（扔了）' : ''}`),
    ].join('\n') || '还没有';
    panel.append(log);

    // —— 重来 ——
    panel.append(h('重来'), row(
      btn('从信封开始重测（清空所有记录）', () => {
        Object.keys(localStorage).filter((k) => k.startsWith('qxx-')).forEach((k) => localStorage.removeItem(k));
        // 离开页面时别再把旧状态存回去
        localStorage.setItem = () => {};
        pet.stopSaving();
        location.href = location.pathname + '?test';
      }),
    ));
  }
}
