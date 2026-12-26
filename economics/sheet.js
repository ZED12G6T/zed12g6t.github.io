// sheet.js — مع sheet.css: الفهرس الجانبي، زر كل الحلول، ورسمة MARR. يُحمَّل بعد econ.js (lecture.js يبني الشريط والحلول قبله وقت DOMContentLoaded).
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  function tabs() {
    const t = $('.mode-tabs'), acts = $('.topbar .tb-actions');
    if (t && acts) acts.before(t);
    // الشريط مخفي هنا في الشاشة العريضة (الفهرس الجانبي بداله)، فزر الوضع يرجع لفوق
    const sw = $('.bar-acts'); if (sw && acts) acts.prepend(sw);
  }

  // زر واحد يفتح ويقفل كل الحلول (نفس زر آخر الصفحة)، فوق وفي الفهرس
  function openAll() {
    const main = $('#toggle-all'); if (!main) return;
    const btns = [];
    const make = cls => { const b = document.createElement('button'); b.className = 'btn small ' + cls; b.type = 'button'; b.addEventListener('click', () => main.click()); btns.push(b); return b; };
    const hero = $('.hero'); if (hero) hero.append(make('open-all'));
    const side = $('.side'); if (side) side.append(make('side-all'));
    const paint = () => { const open = $$('ol.solve > .step').every(s => s.classList.contains('shown')); btns.forEach(b => { b.textContent = open ? 'اقفل كل الحلول' : 'افتح كل الحلول'; }); };
    paint(); document.addEventListener('click', () => setTimeout(paint));
  }

  function side() {
    const secs = $$('main section[data-nav]'); if (!secs.length) return;
    const nav = document.createElement('nav'); nav.className = 'side'; nav.setAttribute('aria-label', 'أقسام الصفحة');
    const ol = document.createElement('ol');
    secs.forEach(s => {
      const ex = s.querySelector('.ex-badge'), h = s.querySelector('h2'), li = document.createElement('li'), a = document.createElement('a');
      li.className = ex ? 'ex' : 'sec'; a.href = '#' + s.id;
      a.textContent = ex ? ex.textContent.replace('مثال ', '') + '. ' + h.textContent.replace(/\s*\([^)]*\)\s*$/, '') : s.dataset.nav.split('|')[0];
      if (ex) a.title = h.textContent;
      li.append(a); ol.append(li);
    });
    nav.append(ol); $('main').before(nav);
    const links = $$('a', ol);
    // القسم الحالي: آخر قسم وصل ثلث الشاشة. نحسبه كمان لما يتغير طول الصفحة (فتح حل)
    let cur = null, tick = 0;
    const mark = () => {
      tick = 0; const line = innerHeight * .3, now = secs.filter(s => s.getBoundingClientRect().top <= line).pop();
      if (now === cur) return; cur = now;
      links.forEach((a, k) => {
        const on = secs[k] === cur; a.classList.toggle('on', on);
        if (!on) return a.removeAttribute('aria-current');
        a.setAttribute('aria-current', 'true');
        const t = a.offsetTop; if (t < ol.scrollTop || t > ol.scrollTop + ol.clientHeight - 40) ol.scrollTop = t - ol.clientHeight / 2;
      });
    };
    const ask = () => { tick = tick || requestAnimationFrame(mark); };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); new ResizeObserver(ask).observe($('main'));
  }

  // PW للفرق مع MARR: <div class="marr-lab" data-a="استثمار,سنوي" data-b="…" data-n="4" data-marr="10">
  function marr(box) {
    const [a, b] = ['a', 'b'].map(k => box.dataset[k].split(',').map(Number)), n = +box.dataset.n;
    const pa = i => i ? (1 - (1 + i) ** -n) / i : n, tab = i => Math.round(pa(i) * 1e4) / 1e4, pw = ([I, A], i) => -I + A * pa(i), d = i => pw(b, i) - pw(a, i);
    const small = box.clientWidth < 520, W = small ? 400 : 720, H = 300, x0 = small ? 50 : 62, x1 = W - 20, y0 = 16, y1 = 262, MAX = .2, hi = 4000, lo = -2500;
    const X = i => x0 + i / MAX * (x1 - x0), Y = v => y0 + (hi - v) / (hi - lo) * (y1 - y0);
    let l = 0, h = 1; for (let k = 0; k < 50; k++) { const m = (l + h) / 2; d(m) > 0 ? l = m : h = m; }
    const root = l, path = (f, t) => Array.from({ length: 61 }, (_, k) => f + (t - f) * k / 60).map((i, k) => (k ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(d(i)).toFixed(1)).join('');
    const num = v => (v < 0 ? '−' : '') + Math.abs(Math.round(v)).toLocaleString('en-US');
    box.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="منحنى PW للفرق ينزل كل ما زاد MARR، ويقطع الصفر عند ${(root * 100).toFixed(1)} بالمية">
        ${[4000, 2000, -2000].map(v => `<path class="grid" d="M${x0} ${Y(v)}H${x1}"/><text x="${x0 - 8}" y="${Y(v) + 5}" text-anchor="end">${num(v)}</text>`).join('')}
        <path class="good" d="${path(0, root)}L${X(0)} ${Y(0)}Z"/><path class="bad" d="${path(root, MAX)}L${X(MAX)} ${Y(0)}Z"/>
        <path class="zero" d="M${x0} ${Y(0)}H${x1}"/><text x="${x0 - 8}" y="${Y(0) + 5}" text-anchor="end">0</text>
        ${[0, 5, 10, 15, 20].map(p => `<text x="${X(p / 100)}" y="${y1 + 24}" text-anchor="middle">${p}%</text>`).join('')}
        <path class="curve" d="${path(0, MAX)}"/>
        <text class="b ar" x="${X(.031)}" y="${Y(900)}" text-anchor="middle">نختار B</text><text class="b ar" x="${X(.183)}" y="${Y(-700)}" text-anchor="middle">B يخسر</text>
        <text class="ar" x="${X(.158)}" y="${Y(0) - 12}" text-anchor="middle">IRR للفرق = \u2066${(root * 100).toFixed(1)}%\u2069</text>
        <path class="at"/><circle class="dot" r="7"/>
      </svg>
      <input type="range" min="0" max="20" step="0.1" value="${box.dataset.marr}" aria-label="MARR بالمية">
      <dl class="marr-out"><div><dt>MARR</dt><dd dir="ltr"></dd></div><div><dt>PW لـ A</dt><dd dir="ltr"></dd></div><div><dt>PW لـ B</dt><dd dir="ltr"></dd></div><div><dt>PW للفرق</dt><dd dir="ltr"></dd></div><p class="say" aria-live="polite"></p></dl>`;
    box.style.setProperty('--x0', x0 / W * 100 + '%'); box.style.setProperty('--x1', (W - x1) / W * 100 + '%');
    const svg = $('svg', box), inp = $('input', box), dd = $$('dd', box), say = $('.say', box);
    const draw = () => {
      const i = +inp.value / 100, v = d(i), A = -a[0] + a[1] * tab(i), B = -b[0] + b[1] * tab(i);
      $('.at', svg).setAttribute('d', `M${X(i)} ${y0}V${y1 + 6}`); $('.dot', svg).setAttribute('cx', X(i)); $('.dot', svg).setAttribute('cy', Y(v));
      [(+inp.value).toFixed(1) + '%', num(A), num(B), num(B - A)].forEach((t, k) => { dd[k].textContent = t; dd[k].classList.toggle('neg', t[0] === '−'); });
      const none = Math.max(A, B) < 0;
      say.textContent = none ? 'ولا واحد يغطي MARR' : v >= 0 ? 'نختار B' : 'نختار A'; say.classList.toggle('none', none);
    };
    const drag = e => { const r = svg.getBoundingClientRect(), i = ((e.clientX - r.left) / r.width * W - x0) / (x1 - x0) * MAX * 100; inp.value = Math.min(20, Math.max(0, i)); draw(); };
    svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); drag(e); });
    svg.addEventListener('pointermove', e => { if (e.buttons) drag(e); });
    inp.addEventListener('input', draw); draw();
  }

  $$('.marr-lab').forEach(marr);
  document.addEventListener('DOMContentLoaded', () => { tabs(); side(); openAll(); });
})();
