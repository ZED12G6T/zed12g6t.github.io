// مخطط التوصيل: مربعات القوانين موصولة بأسلاك، تختار المطلوب ويضيء الطريق له.
// الاستخدام: <div class="wm" data-map="اسم"></div> وتعريفه في window.WIRING[اسم]:
//   cols: عدد الأعمدة، given: مثال بالأرقام، ask: [[النص، المربع، مربعات المسار (اختياري)]]
//   boxes: [id, عمود, صف (A فوق، B تحت، M بالنص), لون السلك 0-3, الاسم, القانون, ملاحظة, المثال, وسم]
//   en: الاسم الإنجليزي لكل مربع مثل ما يجي في الاختبار
//   wires: [من, إلى, [المحطات], إزاحة الخروج, إزاحة الدخول]
//     المحطة: رقم = المسافة بين العمودين (2 يعني بعد العمود 2)، أو 'm' ممر النص، 'a' فوق الكل، 'b' تحت الكل. ومعها إزاحة بالبكسل.
// على الشاشة العريضة العمود يمشي من اليمين لليسار، وعلى الجوال يصير صف ينزل لتحت، بنفس التعريف.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const TR = { A: 1, B: 2 };

  function build(root, def) {
    const ids = def.boxes.map(b => b[0]);
    const en = id => def.en && def.en[id] ? `<span class="en-name">${def.en[id]}</span>` : '';
    const box = {}, stepOf = {};
    let sel = null;

    const ask = el('div', 'wm-ask', '<b>وش المطلوب؟</b>');
    const askBtns = def.ask.map(([txt, id, via]) => {
      const b = el('button', '', txt); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => pick(sel && sel.btn === b ? null : { id, via, btn: b }));
      ask.append(b); return b;
    });

    const board = el('div', 'wm-board'), grid = el('div', 'wm-grid');
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'wm-svg'); svg.setAttribute('aria-hidden', 'true');
    board.append(svg, grid);
    grid.style.setProperty('--cols', def.cols);

    const steps = el('div', 'wm-steps'); steps.hidden = true;
    steps.append(el('p', 'wm-given', '<b>مثال بالأرقام:</b> ' + def.given));
    const ol = el('ol'); steps.append(ol);

    def.boxes.forEach(([id, col, tr, net, name, tex, note, ex, tag]) => {
      const b = el('button', 'wm-box', `<span class="no" hidden></span>${tag ? `<span class="t">${tag}</span>` : ''}<span class="k">${name}</span>${en(id)}${tex ? `<span class="f">$${tex}$</span>` : ''}`);
      b.type = 'button'; b.style.setProperty('--c', `var(--n${net})`);
      Object.assign(b, { col, tr, net });
      b.addEventListener('click', () => {
        if (sel && sel.id === id) return pick(null);
        const i = def.ask.findIndex(a => a[1] === id);
        pick(i < 0 ? { id } : { id, via: def.ask[i][2], btn: askBtns[i] });
      });
      box[id] = b; grid.append(b);
      const li = el('li', '', `<span class="sn"></span><span class="sd"><b>${name}</b>${en(id)}<small>${note}</small></span><span class="ex">$${ex}$</span>`);
      stepOf[id] = li; ol.append(li);
    });

    root.append(ask, board, steps, el('p', 'wm-hint', 'اضغط على المطلوب أو على أي مربع، ويضيء لك وش تحتاج قبله بالترتيب. اضغط مرة ثانية يرجع كل شي.'));

    // كل اللي يحتاجه المربع قبله
    function need(id, via) {
      const got = new Set();
      (function up(x) {
        if (got.has(x) || (via && !via.includes(x))) return;
        got.add(x); def.wires.forEach(w => { if (w[1] === x) up(w[0]); });
      })(id);
      return ids.filter(x => got.has(x));
    }

    function pick(s) {
      sel = s;
      const path = s ? need(s.id, s.via) : [];
      askBtns.forEach(b => b.setAttribute('aria-pressed', String(!!s && s.btn === b)));
      ids.forEach(id => {
        const i = path.indexOf(id), b = box[id], n = b.querySelector('.no');
        b.classList.toggle('off', !!s && i < 0); b.classList.toggle('goal', !!s && s.id === id);
        n.hidden = i < 0; n.textContent = i + 1;
        stepOf[id].hidden = i < 0; stepOf[id].querySelector('.sn').textContent = i + 1;
      });
      steps.hidden = !s;
      root.path = path;
      draw();
    }

    function draw() {
      const br = board.getBoundingClientRect();
      if (!br.width) return;
      const wide = br.width >= 680;
      root.classList.toggle('wide', wide);
      ids.forEach(id => {
        const b = box[id], { col, tr } = b;
        b.style.gridColumn = wide ? col : (tr === 'M' ? '1 / -1' : TR[tr]);
        b.style.gridRow = wide ? (tr === 'M' ? '1 / -1' : TR[tr]) : col;
        b.style.alignSelf = wide && tr === 'M' ? 'center' : '';
      });
      const o = board.getBoundingClientRect(), R = {};
      // f = اتجاه المشي، c = الاتجاه العرضي
      ids.forEach(id => {
        const r = box[id].getBoundingClientRect();
        R[id] = wide ? { f0: o.right - r.right, f1: o.right - r.left, c0: r.top - o.top, c1: r.bottom - o.top }
                     : { f0: r.top - o.top, f1: r.bottom - o.top, c0: o.right - r.right, c1: o.right - r.left };
      });
      const inCol = c => ids.filter(i => box[i].col === c).map(i => R[i]), inTr = t => ids.filter(i => box[i].tr === t).map(i => R[i]);
      const gut = n => (Math.max(...inCol(n).map(r => r.f1)) + Math.min(...inCol(n + 1).map(r => r.f0))) / 2;
      const A = inTr('A'), B = inTr('B');
      const lane = { m: (Math.max(...A.map(r => r.c1)) + Math.min(...B.map(r => r.c0))) / 2, a: Math.min(...A.map(r => r.c0)), b: Math.max(...B.map(r => r.c1)) };
      const pt = ([f, c]) => wide ? [o.width - f, c] : [o.width - c, f];
      const k = wide ? 1 : .8;

      const path = root.path || [], nets = {};
      const items = def.wires.map(([s, t, via, so = 0, eo = 0]) => {
        const S = R[s], T = R[t], at = (r, x) => (r.c0 + r.c1) / 2 + x * (r.c1 - r.c0);
        let f = S.f1, c = at(S, so); const p = [[f, c]];
        via.forEach(([w, off = 0]) => { if (typeof w === 'number') f = gut(w) + off * k; else c = lane[w] + off * k; p.push([f, c]); });
        const ce = at(T, eo);
        if (Math.abs(ce - c) > .5) { c = ce; p.push([f, c]); }
        p.push([T.f0, c]);
        const on = path.includes(s) && path.includes(t);
        (nets[s] = nets[s] || []).push({ p, on });
        return { s, p, on };
      });
      svg.replaceChildren();
      const add = (cls, d, css) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('class', cls); e.setAttribute('d', d); if (css) e.style.stroke = css; svg.append(e); };
      const D = p => 'M' + p.map(q => pt(q).map(v => v.toFixed(1)).join(' ')).join('L');
      items.sort((x, y) => x.on - y.on);
      ids.forEach(s => {   // كل مربع أسلاكه شبكة وحدة: خلفية تفصلها عن اللي تقطعها، ثم السلك
        const mine = items.filter(i => i.s === s && !i.on), col = `var(--n${box[s].net})`;
        mine.forEach(i => add('halo', D(i.p))); mine.forEach(i => add('w' + (path.length ? ' off' : ''), D(i.p), col));
      });
      ids.forEach(s => {
        const mine = items.filter(i => i.s === s && i.on), col = `var(--n${box[s].net})`;
        mine.forEach(i => add('halo', D(i.p))); mine.forEach(i => add('w on', D(i.p), col)); mine.forEach(i => add('flow', D(i.p)));
      });
      // نقطة لحام عند كل تفرّع من نفس السلك
      Object.entries(nets).forEach(([s, ws]) => {
        const V = [...new Map(ws.flatMap(w => w.p).map(q => [q.map(Math.round).join(), q])).values()];
        V.forEach(v => {
          const dirs = new Set(); let on = false;
          ws.forEach(w => w.p.slice(1).forEach((b, i) => {
            const a = w.p[i], h = Math.abs(a[1] - b[1]) < 1, x = h ? 0 : 1, y = 1 - x;
            if (Math.abs(v[y] - a[y]) > 1) return;
            const lo = Math.min(a[x], b[x]), hi = Math.max(a[x], b[x]);
            if (v[x] < lo - 1 || v[x] > hi + 1) return;
            if (v[x] > lo + 1) dirs.add(x + '-'); if (v[x] < hi - 1) dirs.add(x + '+');
            on = on || w.on;
          }));
          if (dirs.size < 3) return;
          const e = document.createElementNS(NS, 'circle'), [x, y] = pt(v);
          e.setAttribute('cx', x); e.setAttribute('cy', y); e.setAttribute('r', on ? 5.5 : 4.5);
          e.style.fill = `var(--n${box[s].net})`; if (path.length && !on) e.setAttribute('class', 'off');
          svg.append(e);
        });
      });
    }

    pick(null);
    if (window.ResizeObserver) { const ro = new ResizeObserver(draw); ro.observe(board); ids.forEach(i => ro.observe(box[i])); }
    window.addEventListener('load', draw);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  }

  document.querySelectorAll('.wm[data-map]').forEach(r => { const d = (window.WIRING || {})[r.dataset.map]; if (d) build(r, d); });
})();
