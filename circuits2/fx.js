/* =====================================================================
   fx.js — الحركة في صفحات تحليل الدوائر 2 (زخرفة فقط، ما تغيّر المحتوى)
   1) شاشة متحركة أعلى المحاضرة: رسمتها من <html data-fx="...">، وكل محاضرة لها فكرتها
   2) المحتوى يطلع بنعومة وانت تنزل
   3) رسومات الأشكال تنرسم قدامك أول ما توصل لها، والمنحنيات الملونة تتوهج في الوضع الليلي
   4) نقاط الشحنات تروح وترجع على أسلاك الدوائر (تيار متردد)
   كل الحركة توقف لو الجهاز مضبوط على "تقليل الحركة"، أو لو العنصر برا الشاشة.
   window.__T (اختياري): ساعة خارجية للتصوير إطار بإطار، مع window.__fxTick().
   ===================================================================== */
(function () {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const T0 = performance.now();
  const manual = () => typeof window.__T === 'number';
  const now = () => (manual() ? window.__T : performance.now() - T0);
  const clamp = p => (p < 0 ? 0 : p > 1 ? 1 : p);
  const ease = p => 1 - Math.pow(1 - p, 3);
  const smooth = p => { p = clamp(p); return p * p * (3 - 2 * p); };
  const D = Math.PI / 180, TAU = 2 * Math.PI;

  /* ---------- حلقة رسم وحدة لكل الحركات ---------- */
  const jobs = new Set();
  let raf = 0;
  function run() { const t = now(); for (const j of [...jobs]) if (j(t) === false) jobs.delete(j); }
  function loop() { raf = 0; run(); if (jobs.size && !manual()) raf = requestAnimationFrame(loop); }
  function add(j) { jobs.add(j); if (!raf && !manual()) raf = requestAnimationFrame(loop); }

  /* ---------- متى يدخل العنصر الشاشة ---------- */
  const once = new Map();            // يشتغل مرة وحدة أول ما يبان
  const live = new Map();            // el -> {on, start}: يشتغل كل ما بان ويوقف لما يختفي
  const visible = el => { const r = el.getBoundingClientRect(); return r.top < innerHeight * 0.96 && r.bottom > innerHeight * 0.02; };
  function fireOnce(el) { const f = once.get(el); if (f) { once.delete(el); f(); } }
  function setLive(el, on) { const s = live.get(el); if (!s || s.on === on) return; s.on = on; if (on) s.start(); }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) fireOnce(e.target);
    setLive(e.target, e.isIntersecting);
  }), { rootMargin: '0px 0px -4% 0px' }) : null;
  function whenSeen(el, f) { once.set(el, f); io ? io.observe(el) : f(); }
  function whileSeen(el, start) { live.set(el, { on: false, start }); io ? io.observe(el) : start(); }
  function poll() {                  // للتصوير: نفحص بأنفسنا بدل ما ننتظر المراقب
    for (const el of [...once.keys()]) if (visible(el)) fireOnce(el);
    for (const el of live.keys()) setLive(el, visible(el));
  }
  window.__fxTick = () => { poll(); run(); };

  /* =================== 1) الشاشة المتحركة =================== */
  const A = '#6fa8ff', B = '#3ad69a', C = '#ff8f55', CU = '#d0866a', WH = '#ffffff';
  const PH = [A, B, C];

  /* أدوات رسم صغيرة */
  function glow(c, col, w, a) {                     // خط بتوهج: مرة عريض شفاف ومرة رفيع
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = col;
    c.globalAlpha = .16 * (a == null ? 1 : a); c.lineWidth = w * 3.4; c.stroke();
    c.globalAlpha = a == null ? .95 : a; c.lineWidth = w; c.stroke(); c.restore();
  }
  function curve(c, x0, x1, f) { c.beginPath(); const s = x1 > x0 ? 2 : -2; for (let x = x0; s > 0 ? x <= x1 : x >= x1; x += s) { const y = f(x); x === x0 ? c.moveTo(x, y) : c.lineTo(x, y); } }
  function seg(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); }
  function arrow(c, x1, y1, x2, y2, col, w, a) {
    seg(c, x1, y1, x2, y2); glow(c, col, w || 2.4, a);
    const L = Math.hypot(x2 - x1, y2 - y1); if (L < 4) return;
    const hx = (x2 - x1) / L, hy = (y2 - y1) / L, px = -hy, py = hx, h = Math.min(9, L * .4);
    c.save(); c.globalAlpha = a == null ? 1 : a; c.fillStyle = col; c.beginPath();
    c.moveTo(x2 + hx * 2, y2 + hy * 2); c.lineTo(x2 - hx * h + px * h * .5, y2 - hy * h + py * h * .5); c.lineTo(x2 - hx * h - px * h * .5, y2 - hy * h - py * h * .5); c.fill(); c.restore();
  }
  function spark(c, x, y, col, r) {
    r = r || 9; const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(.25, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.globalAlpha = .9; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
  }
  function halo(c, x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(208,134,106,${a})`); g.addColorStop(1, 'rgba(208,134,106,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  /* نص بخط الأجهزة، مع رقم صغير تحت (subscript): label(c, 'V', 'rms', ...) */
  function label(c, base, sub, x, y, col, size, align) {
    size = size || 11; c.save(); c.direction = 'ltr'; c.textBaseline = 'alphabetic'; c.fillStyle = col;
    c.font = `600 ${size}px "JetBrains Mono", monospace`; const w1 = c.measureText(base).width;
    c.font = `600 ${Math.round(size * .72)}px "JetBrains Mono", monospace`; const w2 = sub ? c.measureText(sub).width : 0;
    let sx = align === 'center' ? x - (w1 + w2) / 2 : align === 'right' ? x - w1 - w2 : x;
    c.font = `600 ${size}px "JetBrains Mono", monospace`; c.textAlign = 'left'; c.fillText(base, sx, y);
    if (sub) { c.font = `600 ${Math.round(size * .72)}px "JetBrains Mono", monospace`; c.fillText(sub, sx + w1 + .5, y + size * .3); }
    c.restore(); return w1 + w2;
  }
  function dash(c, d) { c.setLineDash(d || []); }

  /* --- فيزورات تلف وكل وحدة ترسم موجتها (ثلاثي الطور، ومعه غير المتزن) --- */
  function phasorWaves(c, W, H, t, mags, angs, sum) {
    const R = H * 0.3, ox = W - R - Math.max(26, W * 0.05), oy = H * 0.5;
    const x0 = ox - R - 16, k = TAU / Math.max(120, W * 0.3), th = (t / 4200) * TAU;
    halo(c, ox, oy, R * 2.4, .15 + .05 * Math.sin(t / 900));
    c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1;
    c.beginPath(); c.arc(ox, oy, R, 0, TAU); c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, r1 = R + 4, r2 = R + (i % 4 ? 7 : 11);
      seg(c, ox + r1 * Math.cos(a), oy - r1 * Math.sin(a), ox + r2 * Math.cos(a), oy - r2 * Math.sin(a)); c.stroke();
    }
    dash(c, [3, 6]); c.strokeStyle = 'rgba(255,255,255,.22)'; seg(c, 10, oy, x0, oy); c.stroke(); dash(c);
    const ang = i => th + angs[i] * D;
    for (let i = 0; i < 3; i++) {
      const a = ang(i), m = mags[i], col = PH[i], tx = ox + R * m * Math.cos(a), ty = oy - R * m * Math.sin(a);
      curve(c, x0, 8, x => oy - R * m * Math.sin(a - k * (x0 - x))); glow(c, col, 2);
      for (let j = 0; j < 14; j++) {                      // ذيل الدوران
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = col; c.globalAlpha = (j / 14) * .5; c.lineWidth = 2.5;
        c.beginPath(); c.arc(ox, oy, R * m, -(a - .9 + j * .9 / 14), -(a - .9 + (j + 1) * .9 / 14), true); c.stroke(); c.restore();
      }
      c.save(); c.globalAlpha = .35; c.strokeStyle = col; c.lineWidth = 1; dash(c, [2, 4]); seg(c, tx, ty, x0, ty); c.stroke(); c.restore();
      arrow(c, ox, oy, tx, ty, col);
      spark(c, x0, ty, col);
    }
    if (sum) {                                            // غير متزن: مجموع التيارات = تيار المحايد
      let sx = 0, sy = 0;
      for (let i = 0; i < 3; i++) {
        const a = ang(i), m = mags[i], nx = sx + m * Math.cos(a), ny = sy + m * Math.sin(a);
        c.save(); c.strokeStyle = PH[i]; c.globalAlpha = .55; c.lineWidth = 1.4; dash(c, [3, 3]);
        seg(c, ox + R * sx, oy - R * sy, ox + R * nx, oy - R * ny); c.stroke(); c.restore();
        sx = nx; sy = ny;
      }
      const pul = .75 + .25 * Math.sin(t / 260);
      arrow(c, ox, oy, ox + R * sx, oy - R * sy, WH, 2.6, pul);
      label(c, 'I', 'n', ox + R * sx + 8, oy - R * sy - 6, WH, 11);
      const mag = Math.hypot(sx, sy), an = Math.atan2(sy, sx);
      curve(c, x0, 8, x => oy - R * mag * Math.sin(an - k * (x0 - x))); glow(c, WH, 1.6, .75);
    }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ox, oy, 3, 0, TAU); c.fill();
  }

  /* --- مثلث القدرة: P أفقي، Q عمودي، S الوتر --- */
  function triangle(c, W, H, th, Ls, opt) {
    const ox = opt && opt.ox != null ? opt.ox : W - 26 - Ls, oy = H - 34;
    const P = Ls * Math.cos(th), Q = Ls * Math.sin(th), px = ox + P, py = oy - Q;
    halo(c, ox + P * .6, oy - Q * .5, Ls * .9, .12);
    c.save(); c.globalAlpha = .1; c.fillStyle = CU; c.beginPath(); c.moveTo(ox, oy); c.lineTo(px, oy); c.lineTo(px, py); c.closePath(); c.fill(); c.restore();
    arrow(c, ox, oy, px, oy, A, 2.4);
    if (Q > 3) arrow(c, px, oy, px, py, C, 2.4);
    arrow(c, ox, oy, px, py, (opt && opt.sCol) || CU, 2.8);
    c.save(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.2; c.beginPath(); c.arc(ox, oy, 26, -th, 0); c.stroke(); c.restore();
    if (Q > 12) { c.save(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.strokeRect(px - 9, oy - 9, 9, 9); c.restore(); }
    label(c, 'P', '', ox + P / 2, oy + 17, A, 11, 'center');
    if (Q > 14) label(c, 'Q', '', px + 8, oy - Q / 2 + 4, C, 11);
    label(c, 'S', '', ox + P / 2 - 14 * Math.sin(th), oy - Q / 2 - 8, (opt && opt.sCol) || CU, 12, 'center');
    label(c, '\u03B8', '', ox + 32, oy - 6, 'rgba(255,255,255,.75)', 10);
    return { ox, oy, px, py, P, Q };
  }
  function meter(c, x, y, w, v, col) {              // شريط معامل القدرة من 0 إلى 1
    c.save(); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x, y, w, 5);
    const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, col); g.addColorStop(1, '#fff');
    c.fillStyle = g; c.globalAlpha = .9; c.fillRect(x, y, w * clamp(v), 5); c.restore();
  }

  const MOTIF = {
    /* المحاضرة 8: القدرة اللحظية = الجهد × التيار، والمساحة فوق الصفر ممتصة وتحته راجعة */
    power: { hud: 'p(t) = v(t)\u00B7i(t)', legend: [['v', '', A], ['i', '', B], ['p', '', CU]], draw(c, W, H, t) {
      const y0 = H * 0.56, amp = H * 0.26, k = TAU / Math.max(150, W * 0.42), ph = t / 1000 * 1.7, th = 50 * D, x0 = 14, x1 = W - 14;
      const v = x => Math.sin(k * x - ph), i = x => .8 * Math.sin(k * x - ph - th), p = x => 1.25 * v(x) * i(x);
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1; seg(c, x0, y0, x1, y0); c.stroke();
      const fillP = (clipTop, col) => {
        c.save(); c.beginPath(); clipTop ? c.rect(0, 0, W, y0) : c.rect(0, y0, W, H); c.clip();
        curve(c, x0, x1, x => y0 - amp * p(x)); c.lineTo(x1, y0); c.lineTo(x0, y0); c.closePath();
        c.globalAlpha = .28; c.fillStyle = col; c.fill(); c.restore();
      };
      fillP(true, CU); fillP(false, A);
      curve(c, x0, x1, x => y0 - amp * v(x)); glow(c, A, 1.5, .75);
      curve(c, x0, x1, x => y0 - amp * i(x)); glow(c, B, 1.5, .75);
      curve(c, x0, x1, x => y0 - amp * p(x)); glow(c, CU, 2.6);
      const yP = y0 - amp * 1.25 * .8 * Math.cos(th) / 2;
      dash(c, [4, 5]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; seg(c, x0, yP, x1, yP); c.stroke(); dash(c);
      label(c, 'P', 'avg', x1 - 4, yP - 6, WH, 11, 'right');
    } },

    /* المحاضرة 9: يمين: القدرة على الحمل وأعلى نقطة عند R_L = R_Th. يسار: الموجة ومربعها والقيمة الفعالة */
    rms: { hud: 'P_max \u00B7 V_rms', legend: [['v', '', A], ['v\u00B2', '', CU], ['P', 'L', B]], draw(c, W, H, t) {
      const xs = W * 0.56;                                   // الفاصل بين الجزئين
      c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1; seg(c, xs, 18, xs, H - 18); c.stroke();
      // نقل أقصى قدرة
      const gx0 = xs + 18, gx1 = W - 16, gy0 = H - 34, gh = H * 0.58, rMax = 4;
      const P = r => 4 * r / Math.pow(1 + r, 2);            // = 1 عند r = 1
      const X = r => gx0 + (gx1 - gx0) * r / rMax;
      c.strokeStyle = 'rgba(255,255,255,.25)'; seg(c, gx0, gy0, gx1, gy0); c.stroke(); seg(c, gx0, gy0, gx0, gy0 - gh - 10); c.stroke();
      c.beginPath(); for (let r = 0; r <= rMax; r += .04) { const x = X(r), y = gy0 - gh * P(r); r ? c.lineTo(x, y) : c.moveTo(x, y); } glow(c, B, 2.2);
      dash(c, [3, 4]); c.strokeStyle = 'rgba(255,255,255,.35)'; seg(c, X(1), gy0, X(1), gy0 - gh); c.stroke(); dash(c);
      const r = 1 + .85 * Math.sin(t / 1300), near = clamp(1 - Math.abs(r - 1) / .25);
      if (near > 0) spark(c, X(1), gy0 - gh, WH, 8 + 10 * near);
      spark(c, X(r), gy0 - gh * P(r), B, 10);
      label(c, 'R', 'L', X(r) - 6, gy0 + 14, 'rgba(255,255,255,.7)', 10, 'center');
      label(c, 'R', 'Th', X(1), gy0 - gh - 8, 'rgba(255,255,255,.75)', 10, 'center');
      // القيمة الفعالة
      const x0 = 14, x1 = xs - 14, k = TAU / Math.max(110, (x1 - x0) * 0.55), ph = t / 1000 * 1.5;
      const vy = H * 0.34, va = H * 0.17, by = H * 0.86, bh = H * 0.34;
      curve(c, x0, x1, x => vy - va * Math.sin(k * x - ph)); glow(c, A, 2);
      c.save(); curve(c, x0, x1, x => by - bh * Math.pow(Math.sin(k * x - ph), 2)); c.lineTo(x1, by); c.lineTo(x0, by); c.closePath();
      c.globalAlpha = .25; c.fillStyle = CU; c.fill(); c.restore();
      curve(c, x0, x1, x => by - bh * Math.pow(Math.sin(k * x - ph), 2)); glow(c, CU, 2);
      dash(c, [4, 4]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.1;
      seg(c, x0, by - bh / 2, x1, by - bh / 2); c.stroke();
      c.strokeStyle = 'rgba(111,168,255,.6)'; seg(c, x0, vy - va / Math.SQRT2, x1, vy - va / Math.SQRT2); c.stroke(); dash(c);
      label(c, 'V', 'rms', x1, vy - va / Math.SQRT2 - 5, A, 10, 'right');
    } },

    /* المحاضرة 10: مثلث القدرة يتنفس، ومعامل القدرة يتغير معه */
    ptri: { hud: 'S = V\u00B7I* = P + jQ', legend: [['P', '', A], ['Q', '', C], ['S', '', CU]], draw(c, W, H, t) {
      const th = (35 + 20 * Math.sin(t / 1800)) * D, Ls = Math.min(H * 0.78, W * 0.5);
      const tr = triangle(c, W, H, th, Ls);
      const pf = Math.cos(th), lx = 16, ly = H * 0.42;
      label(c, 'pf = cos\u03B8', '', lx, ly, 'rgba(255,255,255,.6)', 10);
      label(c, pf.toFixed(2), '', lx, ly + 26, WH, 22);
      meter(c, lx, ly + 36, Math.min(110, tr.ox - lx - 30), pf, CU);
      label(c, '\u03B8 = ' + Math.round(th / D) + '\u00B0', '', lx, ly + 58, 'rgba(255,255,255,.55)', 10);
    } },

    /* المحاضرة 11: المكثف يطلع Q_C لتحت، المثلث ينبطح ومعامل القدرة يوصل 1 */
    pfc: { hud: 'Q_C = V\u00B2 / X_C', legend: [['P', '', A], ['Q', '', C], ['Q', 'C', '#9ad0ff']], draw(c, W, H, t) {
      const per = 6500, u = (t % per) / per, th1 = 36.87 * D, Ls = Math.min(H * 0.78, W * 0.5);
      const g = smooth((u - .22) / .38), fade = u > .9 ? 1 - smooth((u - .9) / .1) : 1;
      const P = Ls * Math.cos(th1), Q1 = Ls * Math.sin(th1), Q2 = Q1 * (1 - g), th2 = Math.atan2(Q2, P);
      c.save(); c.globalAlpha = fade;
      const tr = triangle(c, W, H, th2, Math.hypot(P, Q2), { sCol: g > .98 ? B : CU, ox: W - 66 - P });
      if (g > 0.01) {                                         // سهم المكثف ينزل من رأس المثلث الأصلي
        const x = tr.px + 14, yTop = tr.oy - Q1, yBot = yTop + Q1 * g;
        arrow(c, x, yTop, x, yBot, '#9ad0ff', 2.2);
        c.save(); c.strokeStyle = '#9ad0ff'; c.lineWidth = 2; const cy = (yTop + yBot) / 2;
        seg(c, x + 10, cy - 4, x + 22, cy - 4); c.stroke(); seg(c, x + 10, cy + 4, x + 22, cy + 4); c.stroke(); c.restore();
        c.save(); c.globalAlpha = .25 * (1 - g); c.strokeStyle = CU; c.lineWidth = 1.5; dash(c, [3, 4]);
        seg(c, tr.ox, tr.oy, tr.px, tr.oy - Q1); c.stroke(); c.restore();
      }
      const pf = Math.cos(th2), lx = 16, ly = H * 0.42;
      label(c, 'pf', '', lx, ly, 'rgba(255,255,255,.6)', 10);
      label(c, (0.8).toFixed(2) + ' \u2192 ' + pf.toFixed(2), '', lx, ly + 24, g > .98 ? B : WH, 18);
      meter(c, lx, ly + 34, Math.min(120, tr.ox - lx - 30), pf, g > .98 ? B : CU);
      c.restore();
    } },

    /* المحاضرة 12: ثلاث فيزورات متزنة ترسم موجاتها */
    '3ph': { hud: '3\u03A6 \u00B7 abc \u00B7 120\u00B0', legend: [['v', 'an', A], ['v', 'bn', B], ['v', 'cn', C]], draw(c, W, H, t) {
      phasorWaves(c, W, H, t, [1, 1, 1], [0, -120, 120]);
      label(c, '\u03A3 = 0', '', 14, H * 0.5 - 5, 'rgba(255,255,255,.4)', 10);
    } },

    /* المحاضرة 13: النجمة تتحول دلتا وترجع، ومعها تيار الخط = √3 تيار الطور */
    yd: { hud: 'Y \u21C4 \u0394 \u00B7 Z\u0394 = 3ZY', legend: [['Z', 'a', A], ['Z', 'b', B], ['Z', 'c', C]], draw(c, W, H, t) {
      const r = H * 0.34, cx = W - r - Math.max(30, W * 0.06), cy = H * 0.53, rot = t / 9000;
      const per = 6400, u = (t % per) / per;
      const m = u < .2 ? 0 : u < .45 ? smooth((u - .2) / .25) : u < .7 ? 1 : 1 - smooth((u - .7) / .25);
      const V = [0, 1, 2].map(i => { const a = rot + (90 + i * 120) * D; return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; });
      halo(c, cx, cy, r * 2, .13);
      c.save(); c.font = `700 ${Math.round(r * 1.1)}px "JetBrains Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillStyle = `rgba(255,255,255,${.06 * (1 - m)})`; c.fillText('Y', cx, cy + 2);
      c.fillStyle = `rgba(255,255,255,${.06 * m})`; c.fillText('\u0394', cx, cy + 4); c.restore();
      const L = (p, q, s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
      for (let i = 0; i < 3; i++) {
        const p = L([cx, cy], V[i], m), q = L(V[i], V[(i + 1) % 3], m);
        seg(c, p[0], p[1], q[0], q[1]); glow(c, PH[i], 2.2);
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, an = Math.atan2(q[1] - p[1], q[0] - p[0]);
        c.save(); c.translate(mx, my); c.rotate(an); c.fillStyle = '#0d1013'; c.strokeStyle = PH[i]; c.lineWidth = 1.6;
        c.beginPath(); c.roundRect ? c.roundRect(-13, -6, 26, 12, 3) : c.rect(-13, -6, 26, 12); c.fill(); c.stroke(); c.restore();
      }
      V.forEach((p, i) => { spark(c, p[0], p[1], PH[i], 8); c.fillStyle = '#fff'; c.beginPath(); c.arc(p[0], p[1], 2.4, 0, TAU); c.fill(); });
      if (m < .5) { c.fillStyle = `rgba(255,255,255,${1 - 2 * m})`; c.beginPath(); c.arc(cx, cy, 2.6, 0, TAU); c.fill(); }
      // تيار الخط وتيار الطور: نفس الدوران، بينهم 30° والخط أطول بـ √3
      const R0 = H * 0.15, ox = Math.min(cx - r - R0 * 2.2, W * 0.3), oy = H * 0.45, a = t / 3000 * TAU;
      c.strokeStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(ox, oy, R0 * Math.sqrt(3), 0, TAU); c.stroke();
      arrow(c, ox, oy, ox + R0 * Math.cos(a), oy - R0 * Math.sin(a), WH, 2, .8);
      arrow(c, ox, oy, ox + R0 * Math.sqrt(3) * Math.cos(a - 30 * D), oy - R0 * Math.sqrt(3) * Math.sin(a - 30 * D), CU, 2.4);
      label(c, 'I', 'L', ox + R0 * Math.sqrt(3) * Math.cos(a - 30 * D) * 1.18, oy - R0 * Math.sqrt(3) * Math.sin(a - 30 * D) * 1.18 + 4, CU, 10, 'center');
      label(c, 'I', 'p', ox + R0 * Math.cos(a) * 1.35, oy - R0 * Math.sin(a) * 1.35 + 4, WH, 10, 'center');
    } },

    /* المحاضرة 14: قدرة كل طور تطلع وتنزل، ومجموعها خط ثابت */
    p3: { hud: 'p = p_a + p_b + p_c = 3P', legend: [['p', 'a', A], ['p', 'b', B], ['p', 'c', C]], draw(c, W, H, t) {
      const base = H - 30, top = 34, P = (base - top) / 3, x0 = 52, x1 = W - 14, k = TAU / Math.max(160, W * 0.5), ph = t / 1000 * 1.2;
      const pk = (x, i) => P * (1 - Math.cos(2 * (k * x - ph) - i * 240 * D));
      c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1; seg(c, x0, base, x1, base); c.stroke();
      for (let i = 0; i < 3; i++) { curve(c, x0, x1, x => base - pk(x, i)); glow(c, PH[i], 2); }
      const yS = base - 3 * P;
      seg(c, x0, yS, x1, yS); glow(c, WH, 2.4, .9);
      label(c, '3P', '', x1, yS - 7, WH, 11, 'right');
      // عمود يجمع الثلاث قيم عند المؤشر: دايم يوصل للخط الثابت
      const xc = x0 + (x1 - x0) * (.5 + .4 * Math.sin(t / 2600));
      c.save(); c.strokeStyle = 'rgba(255,255,255,.35)'; dash(c, [2, 4]); seg(c, xc, base, xc, yS); c.stroke(); c.restore();
      let y = base;
      for (let i = 0; i < 3; i++) {
        const h = pk(xc, i); c.save(); c.globalAlpha = .85; c.fillStyle = PH[i]; c.fillRect(16, y - h, 18, h); c.restore();
        spark(c, xc, base - h, PH[i], 7); y -= h;
      }
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.strokeRect(16.5, yS + .5, 17, base - yS - 1);
    } },

    /* المحاضرة 15: أطوار غير متزنة، ومجموعها يطلع تيار في المحايد */
    ub: { hud: 'I_n = I_a + I_b + I_c \u2260 0', legend: [['I', 'a', A], ['I', 'b', B], ['I', 'c', C], ['I', 'n', WH]], draw(c, W, H, t) {
      phasorWaves(c, W, H, t, [1, .62, .84], [0, -105, 140], true);
    } },

    /* المحاضرة 16: التردد يمسح يمين ويسار، والقمة تلمع عند الرنين، وجهد الملف والمكثف يلغون بعض */
    res: { hud: '\u03C9\u2080 = 1/\u221A(LC)', legend: [['V', 'L', A], ['V', 'C', B], ['V', 'R', C], ['I', '', CU]], draw(c, W, H, t) {
      const Q = 5, u = 1 + .48 * Math.sin(t / 2100), hOf = (q, x) => 1 / Math.sqrt(1 + q * q * Math.pow(x - 1 / x, 2));
      // يسار: منحنى الرنين
      const x0 = 18, x1 = W * .62, y0 = H - 34, gh = H * .6, X = x => x0 + (x1 - x0) * (x - .4) / 1.2, h = hOf(Q, u);
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; seg(c, x0, y0, x1, y0); c.stroke();
      const plot = q => { c.beginPath(); for (let x = .4; x <= 1.6; x += .008) { const y = y0 - gh * hOf(q, x); x === .4 ? c.moveTo(X(x), y) : c.lineTo(X(x), y); } };
      plot(1.6); glow(c, CU, 1.2, .35); plot(14); glow(c, CU, 1.2, .35);
      const b = 1 / (2 * Q), r = Math.sqrt(1 + b * b);
      c.save(); c.beginPath(); c.moveTo(X(r - b), y0); for (let x = r - b; x <= r + b; x += .008) c.lineTo(X(x), y0 - gh * hOf(Q, x)); c.lineTo(X(r + b), y0); c.closePath(); c.globalAlpha = .2; c.fillStyle = CU; c.fill(); c.restore();
      plot(Q); glow(c, CU, 2.6);
      dash(c, [3, 5]); c.strokeStyle = 'rgba(255,255,255,.35)'; seg(c, x0, y0 - gh * Math.SQRT1_2, X(r + b), y0 - gh * Math.SQRT1_2); c.stroke(); seg(c, X(1), y0, X(1), y0 - gh); c.stroke(); dash(c);
      label(c, '0.707', '', x0 + 2, y0 - gh * Math.SQRT1_2 - 5, 'rgba(255,255,255,.55)', 9);
      const near = clamp(1 - Math.abs(u - 1) / .09);
      if (near > 0) { halo(c, X(1), y0 - gh, 60, .4 * near); label(c, '\u03C9', '0', X(1), y0 - gh - 9, WH, 12, 'center'); }
      spark(c, X(u), y0 - gh * h, near > .3 ? WH : CU, 9 + 9 * near);
      // يمين: الفيزورات، V_L فوق و V_C تحت، والفرق بينهم يروح عند الرنين
      const ox = W * .74, oy = H * .5, k = H * .3, L = k * h * u * 1.05, K = k * h / u * 1.05, R = Math.min(W - ox - 24, k * 1.3) * h;
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1; dash(c, [2, 5]); seg(c, ox, oy, W - 14, oy); c.stroke(); dash(c);
      arrow(c, ox, oy, ox, oy - L, A); arrow(c, ox, oy, ox, oy + K, B); arrow(c, ox, oy, ox + R, oy, C);
      const net = (L - K) * 2.2;
      if (Math.abs(net) > 3) { c.save(); c.globalAlpha = .8; dash(c, [3, 3]); c.restore(); arrow(c, ox + R, oy, ox + R, oy - net, WH, 1.6, .7); dash(c); }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(ox, oy, 3, 0, TAU); c.fill();
    } }
  };

  function banner() {
    const hero = document.querySelector('.hero');
    const M = MOTIF[document.documentElement.dataset.fx];
    if (!hero || !M) return;
    const box = document.createElement('div');
    box.className = 'fx-banner'; box.setAttribute('aria-hidden', 'true');
    const cv = document.createElement('canvas'); cv.dir = 'ltr'; box.appendChild(cv);
    hero.insertBefore(box, hero.firstChild);
    const cx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, bg = null;

    function size() {
      const r = box.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
      const b = bg.getContext('2d'); b.scale(dpr, dpr);
      const g = b.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e1114'); g.addColorStop(1, '#090b0d');
      b.fillStyle = g; b.fillRect(0, 0, W, H);
      b.strokeStyle = 'rgba(255,255,255,.045)'; b.lineWidth = 1;            // شبكة راسم الإشارة
      for (let x = W % 24 / 2; x < W; x += 24) { b.beginPath(); b.moveTo(x + .5, 0); b.lineTo(x + .5, H); b.stroke(); }
      for (let y = H % 24 / 2; y < H; y += 24) { b.beginPath(); b.moveTo(0, y + .5); b.lineTo(W, y + .5); b.stroke(); }
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;    // نجوم ثابتة
      for (let i = 0; i < 70; i++) { b.fillStyle = `rgba(255,255,255,${.08 + rnd() * .3})`; b.fillRect(rnd() * W, rnd() * H, 1.2, 1.2); }
    }

    function draw(t) {
      const c = cx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.setLineDash([]);
      c.drawImage(bg, 0, 0, W, H);
      c.save(); M.draw(c, W, H, t); c.restore();
      const fd = c.createLinearGradient(0, 0, 40, 0); fd.addColorStop(0, 'rgba(10,12,14,.9)'); fd.addColorStop(1, 'rgba(10,12,14,0)');
      c.fillStyle = fd; c.fillRect(0, 0, 40, H);
      c.save(); c.direction = 'ltr'; c.textAlign = 'left'; c.textBaseline = 'top'; c.font = '600 10px "JetBrains Mono", monospace';
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(M.hud, 14, 12); c.restore();
      let lx = 14;
      M.legend.forEach(([b, s, col]) => { c.fillStyle = col; c.beginPath(); c.arc(lx + 3, H - 14, 3, 0, TAU); c.fill(); lx += 10 + label(c, b, s, lx + 10, H - 10, col, 10) + 14; });
    }

    size();
    addEventListener('resize', () => { size(); draw(calm ? 1600 : now()); });
    if (calm) { draw(1600); return; }
    draw(0);
    whileSeen(box, () => add(t => { const s = live.get(box); if (!s.on) return false; draw(t); }));
  }

  /* =================== 2) المحتوى يطلع وانت تنزل =================== */
  function reveal() {
    let batch = -1e9, n = 0;                                      // اللي يبانون مع بعض يطلعون ورا بعض بفرق بسيط
    document.querySelectorAll('.card > *, .tldr').forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight) return;   // اللي باين من البداية يبقى زي ما هو
      const pos = getComputedStyle(el).position; if (pos === 'fixed' || pos === 'sticky') return;
      el.classList.add('fx-rv');
      whenSeen(el, () => {
        const t = now(); if (t - batch > 140) { batch = t; n = 0; }
        const t0 = t + Math.min(n++, 5) * 70;
        add(t => {
          const p = clamp((t - t0) / 650), e = ease(p);
          el.style.opacity = e; el.style.transform = `translateY(${(1 - e) * 22}px)`;
          if (p < 1) return;
          el.classList.remove('fx-rv'); el.style.opacity = ''; el.style.transform = ''; return false;
        });
      });
    });
  }

  /* =================== 3) الرسومات تنرسم و 4) الشحنات =================== */
  function glowFilter() {                                       // توهج بلون الخط نفسه، لأي لون
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true');
    s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    s.innerHTML = '<defs><filter id="fx-glow" filterUnits="userSpaceOnUse" x="-2000" y="-2000" width="6000" height="6000">' +
      '<feGaussianBlur stdDeviation="2.2" result="b"/><feComponentTransfer in="b" result="g"><feFuncA type="linear" slope=".75"/></feComponentTransfer>' +
      '<feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
    document.body.appendChild(s);
  }
  function figures() {
    document.querySelectorAll('.fig svg').forEach(svg => {
      if (svg.closest('#lab')) return;                              // المعمل رسمه حي أصلًا
      const wires = [...svg.querySelectorAll('path.wire')];
      let flow = null;
      if (wires.length) {
        flow = document.createElementNS(NS, 'g'); flow.setAttribute('class', 'fx-flow'); flow.setAttribute('aria-hidden', 'true');
        wires.forEach(w => { const c = document.createElementNS(NS, 'path'); c.setAttribute('d', w.getAttribute('d')); flow.appendChild(c); });
        wires[wires.length - 1].after(flow);
      }
      const startFlow = t1 => {
        if (!flow) return;
        whileSeen(svg, () => add(t => {
          const s = live.get(svg); if (!s.on) return false;
          flow.style.opacity = (.9 * clamp((t - t1) / 600)).toFixed(3);
          flow.style.strokeDashoffset = (6 * Math.sin(TAU * t / 1500)).toFixed(2);
        }));
      };
      if (calm) { if (flow) flow.style.opacity = .9; return; }
      const r0 = svg.getBoundingClientRect();
      if (!r0.height || r0.top < innerHeight) { startFlow(now()); return; }   // مخفي أو باين من البداية

      const items = [];
      svg.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect, text').forEach(el => {
        if (flow && flow.contains(el)) return;
        const cs = getComputedStyle(el);
        if (el.tagName === 'text' || cs.stroke === 'none' || cs.strokeDasharray !== 'none' || !el.getTotalLength) { items.push({ el, fade: true }); el.style.opacity = 0; return; }
        let L = 0; try { L = el.getTotalLength(); } catch (e) {}
        if (!L) { items.push({ el, fade: true }); el.style.opacity = 0; return; }
        el.style.strokeDasharray = `${L} ${L}`; el.style.strokeDashoffset = L; el.style.opacity = 0;
        items.push({ el, L, ax: el.classList.contains('ax') });
      });
      let i = 0; const n = items.filter(o => !o.fade && !o.ax).length;
      items.forEach(o => { o.d = o.ax ? 0 : o.fade ? 700 : 150 + (i++ / Math.max(1, n)) * 700; o.dur = o.fade ? 500 : 900; });
      whenSeen(svg, () => {
        const t0 = now();
        add(t => {
          let done = true;
          items.forEach(o => {
            const p = clamp((t - t0 - o.d) / o.dur); if (p < 1) done = false;
            if (o.fade) { o.el.style.opacity = ease(p); return; }
            o.el.style.opacity = clamp(p * 5); o.el.style.strokeDashoffset = o.L * (1 - ease(p));
          });
          if (!done) return;
          items.forEach(o => { o.el.style.opacity = ''; o.el.style.strokeDasharray = ''; o.el.style.strokeDashoffset = ''; });
          startFlow(t); return false;
        });
      });
    });
  }

  function init() { glowFilter(); banner(); if (!calm) reveal(); figures(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 30));
  else setTimeout(init, 30);
})();
