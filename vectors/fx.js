/* =====================================================================
   fx.js — المشاهد المتحركة لصفحات المتجهات (مع fx.css). يشتغل بعد lecture.js ولا يعدّل عليه.
   1) غبار المجرّة:   <section class="hero" data-dust="helix">  الشكل من SHAPES تحت
   2) الجبل:          <div class="fx" data-fx="hill"></div>
   3) ليش قرين:       <div class="fx" data-fx="green"></div>
   4) رسم فورير:      <div class="fx" data-fx="epi"></div>
   5) القلم الضوئي:   تلقائي على كل .step لما تنفتح لحالها (زر "الخطوة التالية")
   ===================================================================== */
(function () {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, DPR = Math.min(window.devicePixelRatio || 1, 2), TAU = Math.PI * 2, R = Math.random;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k);
const L = (ar, en) => `<span lang="ar">${ar}</span><span lang="en">${en}</span>`;

/* ---------- حلقة رسم وحدة: ترسم المشهد الظاهر على الشاشة بس ---------- */
const scenes = []; let last = 0, running = false;
function loop(t) {
  const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; let any = false;
  for (const s of scenes) if (s.on) { any = true; s.draw(dt, t / 1000); }
  running = any; if (any) requestAnimationFrame(loop);
}
function scene(cv, draw) {
  const s = { on: false, draw }; scenes.push(s);
  const wake = () => { if (s.on && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
  const fit = () => { const w = cv.clientWidth * DPR | 0, h = cv.clientHeight * DPR | 0; if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } };
  fit(); new ResizeObserver(fit).observe(cv);
  new IntersectionObserver(e => { s.on = e[e.length - 1].isIntersecting; wake(); }, { rootMargin: '40px' }).observe(cv);
}

/* ---------- أدوات WebGL ---------- */
function program(g, vs, fs) {
  const p = g.createProgram();
  for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) {
    const o = g.createShader(k); g.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); g.compileShader(o);
    if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error('fx.js:', g.getShaderInfoLog(o));
    g.attachShader(p, o);
  }
  g.linkProgram(p); const u = {};
  return { p, u: n => n in u ? u[n] : u[n] = g.getUniformLocation(p, n), a: n => g.getAttribLocation(p, n) };
}
/* كاميرا: fx,fy = تكبير الأفقي والعمودي، ox,oy = إزاحة المركز على الشاشة (من -1 إلى 1) */
function camera(c, fx, fy, ox, oy) {
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), N = .1, F = 30, A = (F + N) / (N - F), B = 2 * F * N / (N - F);
  const d = [sy * cp, cy * cp, -sp, c.D], r = [[cy, -sy, 0, 0].map((v, i) => v * fx + ox * d[i]), [sy * sp, cy * sp, cp, 0].map((v, i) => v * fy + oy * d[i]), d.map((v, i) => -A * v + (i === 3 ? B : 0)), d];
  const m = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m[j * 4 + i] = r[i][j]; return m;
}
function dragTurn(cv, c, tap) {
  let s = null;
  cv.addEventListener('pointerdown', e => { s = { x: e.clientX, y: e.clientY, yaw: c.yaw, pitch: c.pitch, mv: false }; });
  cv.addEventListener('pointermove', e => {
    if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.mv && Math.hypot(dx, dy) > 8) { s.mv = true; c.held = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
    if (s.mv) { c.yaw = s.yaw + dx * .008; if (e.pointerType === 'mouse') c.pitch = clamp(s.pitch + dy * .006, .1, 1.45); }
  });
  cv.addEventListener('pointerup', e => { if (s && !s.mv && tap) tap(e); s = null; });
  cv.addEventListener('pointercancel', () => { s = null; });
}
const COL = 'const vec3 X=vec3(.435,.659,1.),Y=vec3(.227,.839,.604),Z=vec3(1.,.56,.333),G=vec3(1.,.824,.478);\n';

/* ---------- سطح الجبل: مشترك بين غبار المحاضرة 3 ومشهد الصعود ---------- */
const BUMPS = [[1.05, .45, .35, 3.2], [.72, -.55, -.2, 4], [-.42, .35, -.68, 5]];
const hill = (x, y) => BUMPS.reduce((s, [a, p, q, w]) => s + a * Math.exp(-((x - p) ** 2 + (y - q) ** 2) * w), 0);
const hillG = (x, y) => BUMPS.reduce((s, [a, p, q, w]) => { const e = -2 * w * a * Math.exp(-((x - p) ** 2 + (y - q) ** 2) * w); return [s[0] + e * (x - p), s[1] + e * (y - q)]; }, [0, 0]);
function climb(x, y) {
  const pts = [[x, y]];
  for (let i = 0; i < 900; i++) { const [a, b] = hillG(x, y), m = Math.hypot(a, b); if (m < .02) break; const s = Math.min(.008, m * .02); x += a / m * s; y += b / m * s; pts.push([x, y]); }
  return pts;
}

/* =====================================================================
   1) غبار المجرّة
   كل شكل = قائمة أجزاء [النسبة من النقاط، دالة ترجع نقطة، اللون]
   الألوان: 0 حسب الارتفاع، 1 ذهبي، 2 أزرق، 3 أخضر، 4 برتقالي، 5 أبيض خافت
   ===================================================================== */
const mixP = (A, B, u) => A.map((v, i) => v + (B[i] - v) * u);
const jit = (p, s) => p.map(v => v + (R() + R() - 1) * s);
const arrow = (A, B, w = .07) => () => {          // سهم: ساق ورأس مخروطي
  const u = R(), d = mixP(B, A, 0).map((v, i) => v - A[i]), len = Math.hypot(...d), n = d.map(v => v / len);
  let e = Math.abs(n[2]) < .9 ? [-n[1], n[0], 0] : [1, 0, 0]; const el = Math.hypot(...e); e = e.map(v => v / el);
  const f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
  if (u < .5) return jit(mixP(A, B, R() * .86), .012);
  const k = R(), t = R() * TAU, r = w * k, h = len - w * 2.6 * k; return A.map((v, i) => v + n[i] * h + (e[i] * Math.cos(t) + f[i] * Math.sin(t)) * r);
};
const box = (x, y, z, a, b, c) => { const k = R() * 12 | 0, u = R(), s = k & 1, t = k >> 1 & 1, v = k >> 2; return v === 0 ? [x + a * u, y + b * s, z + c * t] : v === 1 ? [x + a * s, y + b * u, z + c * t] : [x + a * s, y + b * t, z + c * u]; };
const pickF = a => a[R() * a.length | 0];

const helix = t => [.95 * Math.cos(TAU * 3 * t), .95 * Math.sin(TAU * 3 * t), -1.05 + 2.1 * t];
const bend = x => 1.6 * x * x - .85;
const osc = x => { const s = 3.2 * x, q = Math.sqrt(1 + s * s), r = q ** 3 / 3.2; return { r, c: [x - s / q * r, bend(x) + r / q] }; };
const curt = t => [-1.2 + 2.4 * t, .55 * Math.sin(TAU * t)], curtH = t => .75 + .42 * Math.sin(3 * Math.PI * t + .5);
const low = x => .95 * x * x - .95, high = x => .5 + .22 * Math.sin(2.6 * x + .4), roof = (x, y) => .5 + .22 * x - .18 * y;
const surf5 = (x, y) => 1.25 - .38 * x * x - .55 * y * y + .22 * x;
const blob = t => { const r = .92 + .16 * Math.cos(3 * t + .6); return [1.22 * r * Math.cos(t), .92 * r * Math.sin(t)]; };
const polar = (u, v) => { const r = .42 + .98 * u, a = Math.PI * (.08 + .84 * v); return [-r * Math.cos(a), r * Math.sin(a) - .72, 0]; };
const flat = (u, v) => [-1 + 2 * u, -1 + 2 * v, 0];
const gridOn = map => { const k = (R() * 9 | 0) / 8, u = R(); return R() < .5 ? map(k, u) : map(u, k); };
const cellOn = map => { const s = R() * 4 | 0, u = R(), a = .5, b = .625, c = a + (b - a) * u; const q = s === 0 ? [a, c] : s === 1 ? [b, c] : s === 2 ? [c, a] : [c, b]; return R() < .55 ? map(...q) : map(a + (b - a) * R(), a + (b - a) * R()); };
const fld = (x, y) => { const a = -y * .7 + .35, b = x * .75 + .1, m = Math.hypot(a, b) || 1; return [a / m, b / m]; };
const path10 = t => [-1.05 + 2.1 * t, -.62 + 1.15 * t + .38 * Math.sin(TAU * t), 0];
const sq = (x, n) => { let s = 0; for (let k = 0; k <= n; k++) s += Math.sin((2 * k + 1) * x) / (2 * k + 1); return s; };

const SHAPES = {
  helix: { cap: ['حلزون، والسهم الذهبي هو المماس', 'A helix; the gold arrow is the tangent'], spin: .3, make: () => {
    const t = .66, p = helix(t), a = TAU * 3 * t, v = [-Math.sin(a) * .95, Math.cos(a) * .95, 2.1 / (TAU * 3)];
    return [[.6, () => jit(helix(R()), .018), 0], [.2, () => jit(helix(R()), .1), 0], [.2, arrow(p, p.map((q, i) => q + v[i] * .95), .09), 1]]; } },
  bend: { cap: ['كل ما صغرت الدائرة الملاصقة، زاد الانحناء', 'The smaller the touching circle, the bigger the curvature'], pitch: .12, swing: .55, make: () => {
    const A = osc(0), B = osc(-.33), circ = (o, y) => () => { const t = R() * TAU; return jit([o.c[0] + o.r * Math.cos(t), y, o.c[1] + o.r * Math.sin(t)], .012); };
    const dot = (x, y) => () => jit([x, 0, bend(x)], .035);
    return [[.46, () => { const x = -1.12 + 2.24 * R(); return jit([x, 0, bend(x)], .022); }, 2], [.1, () => { const x = -1.12 + 2.24 * R(); return jit([x, 0, bend(x)], .11); }, 2], [.18, circ(A, 0), 1], [.22, circ(B, 0), 4], [.02, dot(0), 5], [.02, dot(-.33), 5]]; } },
  hill: { cap: ['خطوط المستوى، والمسار الذهبي يمشي مع <span class="ltr">∇f</span>', 'Level curves; the gold path follows ∇f'], pitch: .7, spin: .22, make: () => {
    const lev = () => { for (let i = 0; i < 400; i++) { const x = -1.3 + 2.6 * R(), y = -1.3 + 2.6 * R(); if (x * x + y * y > 1.65) continue; const h = hill(x, y), g = Math.hypot(...hillG(x, y)); if (Math.abs(h * 10 - Math.round(h * 10)) / 10 < .009 * Math.max(g, .12)) return [x, y, h * 1.15 - .45]; } return [0, 0, hill(0, 0) * 1.15 - .45]; };
    const A = climb(-.35, .95), B = climb(.05, -.95), on = P => () => { const [x, y] = pickF(P); return jit([x, y, hill(x, y) * 1.15 - .43], .012); };
    return [[.8, lev, 0], [.1, on(A), 1], [.1, on(B), 1]]; } },
  vortex: { cap: ['مجال يدور، والسهم الذهبي هو اتجاه الـ curl', 'A spinning field; the gold arrow is the curl'], pitch: .62, spin: .75, make: () => {
    const z = r => .5 - .3 / (r + .16), arm = s => { const r = .1 + 1.3 * R() ** .8, a = (R() * 6 | 0) * TAU / 6 - r * 2.6; return jit([r * Math.cos(a), r * Math.sin(a), z(r)], s); };
    const ring = () => { const r = .32 + .27 * (R() * 5 | 0), a = R() * TAU; return jit([r * Math.cos(a), r * Math.sin(a), z(r)], .008); };
    return [[.5, () => arm(.016), 0], [.12, () => arm(.09), 0], [.22, ring, 2], [.16, arrow([0, 0, -.6], [0, 0, 1.25], .11), 1]]; } },
  columns: { cap: ['أعمدة ريمان تحت السطح الذهبي', 'Riemann columns under the gold surface'], pitch: .5, swing: .6, make: () => {
    const nx = 6, ny = 4, a = 2.5 / nx, b = 1.8 / ny, col = () => { const i = R() * nx | 0, j = R() * ny | 0, x = -1.25 + i * a, y = -.9 + j * b; return box(x + .02, y + .02, -.75, a - .04, b - .04, surf5(x + a / 2, y + b / 2)); };
    const top = () => { let x = -1.25 + 2.5 * R(), y = -.9 + 1.8 * R(); if (R() < .5) x = -1.25 + 2.5 * (R() * 9 | 0) / 8; else y = -.9 + 1.8 * (R() * 7 | 0) / 6; return [x, y, surf5(x, y) - .71]; };
    return [[.74, col, 0], [.26, top, 1]]; } },
  region: { cap: ['مجسم قاعدته بين منحنيين: g₁ تحت و g₂ فوق', 'A solid whose base lies between g₁ and g₂'], pitch: .62, swing: .6, make: () => {
    const x = () => -1.1 + 2.2 * R(), zb = -.75, onE = z => () => { const q = x(), y = R() < .5 ? low(q) : high(q); return [q, y, z === null ? roof(q, y) : z]; };
    return [[.13, () => { const q = x(); return jit([q, low(q), zb], .014); }, 2], [.13, () => { const q = x(); return jit([q, high(q), zb], .014); }, 3],
      [.16, () => { const q = -1.1 + 2.2 * (R() * 15 | 0) / 14, y = low(q) + (high(q) - low(q)) * R(); return [q, y, zb]; }, 4],
      [.16, onE(null), 1], [.18, () => { const q = -1.1 + 2.2 * (R() * 15 | 0) / 14, y = low(q) + (high(q) - low(q)) * R(); return [q, y, roof(q, y)]; }, 1],
      [.24, () => { const q = -1.1 + 2.2 * (R() * 15 | 0) / 14, y = R() < .5 ? low(q) : high(q); return [q, y, zb + (roof(q, y) - zb) * R()]; }, 0]]; } },
  cubes: { cap: ['مجسم مقطّع مكعبات صغيرة، والذهبي واحد منها: dV', 'A solid cut into small boxes; the gold one is dV'], pitch: .48, spin: .28, zoom: .84, make: () => {
    const s = .56, c = () => { let i, j, k; do { i = R() * 3 | 0; j = R() * 3 | 0; k = R() * 3 | 0; } while (i === 2 && j === 2 && k === 2); return box(-.98 + i * .66, -.98 + j * .66, -.98 + k * .66, s, s, s); };
    return [[.84, c, 0], [.08, () => box(.62, .62, .62, s, s, s), 1], [.08, () => [.62 + s * R(), .62 + s * R(), .62 + s * R()], 1]]; } },
  warp: { cap: ['نفس المربع الذهبي قبل التحويل وبعده: مساحته تتغير بمقدار <span class="ltr">|J|</span>', 'The same gold cell before and after: its area scales by |J|'], pitch: 1.05, swing: .3, alt: 1, make: k => { const m = k ? polar : flat; return [[.8, () => jit(gridOn(m), .008), k ? 3 : 2], [.2, () => cellOn(m), 1]]; } },
  curtain: { cap: ['ستارة ارتفاعها f واقفة على المنحنى الذهبي C', 'A curtain of height f standing on the gold curve C'], pitch: .42, swing: .65, make: () => {
    const zb = -.75; return [[.2, () => jit([...curt(R()), zb], .016), 1], [.2, () => { const t = R(); return jit([...curt(t), zb + curtH(t)], .012); }, 4], [.6, () => { const t = (R() * 56 | 0) / 55; return [...curt(t), zb + curtH(t) * R()]; }, 0]]; } },
  field: { cap: ['مجال متجهات F، والذهبي هو المسار C', 'A vector field F; the gold line is the path C'], pitch: .85, swing: .4, make: () => {
    const A = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 7; j++) { const x = -1.3 + i * .29, y = -.88 + j * .29, [a, b] = fld(x, y); A.push([arrow([x - a * .1, y - b * .1, 0], [x + a * .13, y + b * .13, 0], .045), a > 0]); }
    const l = A.filter(q => q[1]).map(q => q[0]), r = A.filter(q => !q[1]).map(q => q[0]), e = path10(1), d = path10(.97);
    return [[.38, () => pickF(l)(), 2], [.34, () => pickF(r)(), 3], [.2, () => jit(path10(R()), .018), 1], [.08, arrow(d, [e[0] + (e[0] - d[0]) * 3, e[1] + (e[1] - d[1]) * 3, 0], .09), 1]]; } },
  green: { cap: ['دوّامات داخل المنطقة R، والأزرق حدودها C', 'Small curls inside R; the blue line is its boundary C'], pitch: .85, swing: .45, make: () => {
    const cs = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const x = -1.2 + i * .3, y = -.9 + j * .3, t = Math.atan2(y / .92, x / 1.22), [a, b] = blob(t); if (Math.hypot(x, y) < Math.hypot(a, b) - .17) cs.push([x, y]); }
    const heads = Array.from({ length: 6 }, (_, k) => { const t = k / 6 * TAU, p = blob(t), q = blob(t + .12); return arrow([...p, 0], [...q, 0], .075); });
    return [[.42, () => jit([...blob(R() * TAU), 0], .02), 2], [.1, () => pickF(heads)(), 1], [.44, () => { const [x, y] = pickF(cs), a = R() * 5.4; return [x + .1 * Math.cos(a), y + .1 * Math.sin(a), 0]; }, 4], [.04, () => { const [x, y] = pickF(cs), a = 5.4, k = (R() - .5) * .07, h = (R() - .5) * .07; return [x + .1 * Math.cos(a) + k, y + .1 * Math.sin(a) + h, 0]; }, 4]]; } },
  waves: { cap: ['كل موجة فيها حدود أكثر، وتقرب من الموجة المربعة الذهبية', 'Each wave adds terms and gets closer to the gold square wave'], pitch: .5, swing: .5, make: () => {
    const X = x => x * .4, row = () => { const n = R() * 9 | 0, x = -Math.PI + TAU * R(); return jit([X(x), .95 - n * .2, sq(x, n) * .72], .007); };
    return [[.76, row, 0], [.24, () => { let x = -Math.PI + TAU * R(), z = Math.sign(x) * Math.PI / 4; if (R() < .2) { x = pickF([-Math.PI, 0, Math.PI]); z = (R() * 2 - 1) * Math.PI / 4; } return jit([X(x), -1.05, z * .72], .012); }, 1]]; } }
};

function dust(hero) {
  const sh = SHAPES[hero.dataset.dust]; if (!sh) return;
  const cv = document.createElement('canvas'), g = cv.getContext('webgl2', { antialias: false, alpha: true });
  if (!g) return;                                   // متصفح قديم: رأس الصفحة يبقى مثل ما كان
  const band = document.createElement('div'); band.className = 'dust';
  band.innerHTML = `<div class="d-txt"></div><div class="d-slot"><p class="d-cap">${L(...sh.cap)}</p></div>`;
  cv.setAttribute('aria-hidden', 'true'); band.prepend(cv); hero.prepend(band);
  const txt = band.querySelector('.d-txt'), slot = band.querySelector('.d-slot'), cap = band.querySelector('.d-cap');
  for (const e of [hero.querySelector('.eyebrow'), hero.querySelector('h1')]) if (e) txt.append(e);

  const N = 15000, STAR = 900;
  const cloud = k => { const a = new Float32Array((N + STAR) * 4); let i = 0; const parts = sh.make(k); parts.forEach(([w, f, c], j) => { const end = j === parts.length - 1 ? N : Math.min(N, i + w * N | 0); for (; i < end; i++) { const p = f(); a.set([p[0], p[1], p[2], c], i * 4); } });
    for (; i < N + STAR; i++) { const u = R() * TAU, v = Math.acos(2 * R() - 1), r = 1.9 + 2.2 * R(); a.set([r * Math.sin(v) * Math.cos(u), r * Math.sin(v) * Math.sin(u), r * Math.cos(v), 5], i * 4); } return a; };
  const A0 = cloud(0), stars = new Float32Array(A0);
  for (let i = 0; i < N; i++) { const u = R() * TAU, v = Math.acos(2 * R() - 1), r = 2 + 1.8 * R(); stars.set([r * Math.sin(v) * Math.cos(u), r * Math.sin(v) * Math.sin(u), r * Math.cos(v)], i * 4); }
  const buf = d => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); return b; };
  const B = [buf(A0)]; if (sh.alt) { const d = cloud(1); for (let i = N; i < N + STAR; i++) for (let j = 0; j < 4; j++) d[i * 4 + j] = A0[i * 4 + j]; B.push(buf(d)); }
  const far = buf(stars), rnd = buf(Float32Array.from({ length: (N + STAR) * 3 }, R));
  const P = program(g, `in vec4 a,b;in vec3 r;uniform mat4 M;uniform float k,t,s,near,glow;uniform vec3 m;out vec4 c;${COL}
   vec3 tone(float w,float z){if(w<.5){vec3 q=mix(X,Y,smoothstep(-.85,.05,z));return mix(q,Z,smoothstep(.05,.8,z));}return w<1.5?G:w<2.5?X:w<3.5?Y:w<4.5?Z:vec3(.86,.9,1.);}
   void main(){float q=smoothstep(0.,1.,clamp(k*1.7-r.x*.7,0.,1.)),h=sin(3.14159*q);vec3 p=mix(a.xyz,b.xyz,q);
    float an=h*(.9+r.y*1.6);p.xy=mat2(cos(an),-sin(an),sin(an),cos(an))*p.xy*(1.+h*.4*r.z);p.z+=h*(r.y-.5)*1.1;p+=.006*sin(t*1.4+r*30.);
    gl_Position=M*vec4(p,1.);float w=gl_Position.w;vec2 d=gl_Position.xy/w-m.xy;float f=exp(-dot(d,d)*18.)*m.z;gl_Position.xy+=normalize(d+1e-4)*f*.14*w;
    float gold=step(.5,b.w)*step(b.w,1.5),star=step(4.5,b.w);
    gl_PointSize=s*(1.+r.z*r.z*1.1+gold*.7)*(1.-star*.35)/w*4.2*(1.+glow*3.6);
    vec3 col=mix(tone(a.w,a.z),tone(b.w,b.z),q);float fog=clamp(1.15-(w-near)*.28,.38,1.);
    c=vec4(col*(1.+f*.6),fog*(1.-glow*gold*.45)*mix(.86+.14*r.y,.35+.35*sin(t*1.5+r.x*50.),star));}`,
  `in vec4 c;uniform float glow;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q)*4.;if(d>1.)discard;float e=1.-d,a=glow>.5?c.a*e*e*.016:c.a*min(1.,e*1.9);o=vec4(c.rgb*a,a);}`);
  const cam = { yaw: .55, pitch: sh.pitch === undefined ? .42 : sh.pitch, D: 5 }; let from = far, to = B[0], k = RM ? 1 : 0, hold = 0, phase = 0, side = 0, ma = 0; const m = [9, 9, 0];
  const jump = b => { from = to; to = b; k = RM ? 1 : 0; hold = 0; };
  dragTurn(cv, cam, () => { if (RM) return; if (B.length > 1) { side ^= 1; jump(B[side]); } else { from = far; k = 0; } });   // لمسة: ينتثر ويتجمع من جديد
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); m[0] = (e.clientX - r.left) / r.width * 2 - 1; m[1] = 1 - (e.clientY - r.top) / r.height * 2; ma = 1; });
  for (const v of ['pointerleave', 'pointerup', 'pointercancel']) cv.addEventListener(v, () => { ma = 0; });
  const at = (n, b, z) => { const l = P.a(n); g.bindBuffer(g.ARRAY_BUFFER, b); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, z, g.FLOAT, false, 0, 0); };
  scene(cv, (dt, t) => {
    if (!RM) {
      k = Math.min(1, k + dt / 2.1); if (!cam.held) { if (sh.spin) cam.yaw += dt * sh.spin; else { phase += dt * .55; cam.yaw = Math.sin(phase + .9) * sh.swing; } }
      if (B.length > 1 && k === 1 && (hold += dt) > 2.6) { side ^= 1; jump(B[side]); }
    }
    m[2] += (ma - m[2]) * .12;
    const w = cv.clientWidth, h = cv.clientHeight, sx = slot.offsetLeft + slot.offsetWidth / 2, room = slot.offsetHeight - cap.offsetHeight - 14, sy = slot.offsetTop + room / 2, fit = Math.min(slot.offsetWidth, room + 20) / 2 * cam.D / 1.55 * (sh.zoom || 1);
    g.viewport(0, 0, cv.width, cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.useProgram(P.p);
    at('a', from, 4); at('b', to, 4); at('r', rnd, 3);
    g.uniformMatrix4fv(P.u('M'), false, camera(cam, 2 * fit / w, 2 * fit / h, 2 * sx / w - 1, 1 - 2 * sy / h));
    g.uniform1f(P.u('k'), k); g.uniform1f(P.u('t'), RM ? 0 : t); g.uniform1f(P.u('near'), cam.D - 1.2); g.uniform1f(P.u('s'), 2.5 * DPR * clamp(fit / 620, .8, 1.3)); g.uniform3f(P.u('m'), ...m);
    g.blendEquation(g.FUNC_ADD); g.uniform1f(P.u('glow'), 1); g.drawArrays(g.POINTS, 0, N);          // توهج خفيف تحت
    g.blendEquation(g.MAX); g.uniform1f(P.u('glow'), 0); g.drawArrays(g.POINTS, 0, N + STAR);   // النقاط فوقه بألوانها الصافية
  });
}

/* =====================================================================
   2) اطلع الجبل مع ∇f (المحاضرة 3)
   ===================================================================== */
function hillScene(box) {
  box.innerHTML = `<canvas class="c-hill"></canvas><div class="f-read"><span></span><b></b></div>`;
  const cv = box.querySelector('canvas'), g = cv.getContext('webgl2', { antialias: true }), lab = box.querySelector('.f-read span'), val = box.querySelector('.f-read b');
  if (!g) { box.closest('section').hidden = true; return; }
  const F = 'float f(vec2 p){return ' + BUMPS.map(b => { const c = `vec2(${b[1].toFixed(3)},${b[2].toFixed(3)})`; return `${b[0].toFixed(3)}*exp(-dot(p-${c},p-${c})*${b[3].toFixed(3)})`; }).join('+') + ';}\n';
  const P = program(g, `in vec2 a;uniform mat4 M;out vec2 p;${F}void main(){p=a;gl_Position=M*vec4(a,f(a)-.3,1.);}`,
   `in vec2 p;out vec4 o;${COL}${F}void main(){float r=length(p);if(r>1.3)discard;float h=f(p),e=.01;vec3 n=normalize(vec3(f(p-vec2(e,0))-f(p+vec2(e,0)),f(p-vec2(0,e))-f(p+vec2(0,e)),2.*e));
    float l=.35+.75*max(0.,dot(n,normalize(vec3(-.5,.3,.8))));vec3 c=mix(X*.55,X,smoothstep(-.35,.05,h));c=mix(c,Y,smoothstep(.05,.45,h));c=mix(c,Z,smoothstep(.45,.8,h));c=mix(c,G,smoothstep(.8,1.05,h));
    float q=h*11.,w=fwidth(q),k=1.-smoothstep(.6,1.7,abs(fract(q-.5)-.5)/w);k*=smoothstep(1.2,.3,w);vec3 b=c*l*.36+c*k*.95;o=vec4(mix(vec3(.051,.059,.125),b,smoothstep(1.3,.95,r)),1.);}`);
  const Q = program(g, `in vec4 a;uniform mat4 M;uniform float s;void main(){gl_Position=M*vec4(a.xyz,1.);gl_PointSize=s*(.35+a.w)/gl_Position.w*3.4;}`,
   `out vec4 o;uniform vec3 q;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.;if(r>1.)discard;float k=(1.-r)*(1.-r);o=vec4(mix(q,vec3(1.),k*k),k);}`);
  const n = 150, V = new Float32Array(n * n * 2), I = new Uint32Array((n - 1) ** 2 * 6); let w = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) V.set([-1.3 + 2.6 * i / (n - 1), -1.3 + 2.6 * j / (n - 1)], (j * n + i) * 2);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.set([a, a + 1, a + n, a + 1, a + n + 1, a + n], w); w += 6; }
  const vb = g.createBuffer(), ib = g.createBuffer(), tb = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, V, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.STATIC_DRAW);
  const cam = { yaw: .5, pitch: .72, D: 3.8 }, trails = [], zoom = () => Math.min(cv.clientWidth, cv.clientHeight * 1.12) / 2 * cam.D / 1.22, oy = -.03;
  const drop = (x, y) => { const pts = climb(x, y); trails.push({ pts, k: RM ? pts.length - 1 : 0, c: trails.n = (trails.n || 0) + 1 }); if (trails.length > 5) trails.shift(); };
  dragTurn(cv, cam, e => {                          // نرجّع اللمسة لنقطة على السطح
    const r = cv.getBoundingClientRect(), z0 = zoom(), px = e.clientX - r.left - r.width / 2, py = r.height / 2 - (e.clientY - r.top) - oy * r.height / 2, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    for (let q = cam.D - 2; q < cam.D + 2.2; q += .008) { const X = px * q / z0, Y = py * q / z0, d = q - cam.D, y1 = Y * sp + d * cp, z = Y * cp - d * sp, x = X * cy + y1 * sy, y = -X * sy + y1 * cy; if (Math.hypot(x, y) < 1.25 && z < hill(x, y) - .3) { drop(x, y); return; } }
  });
  drop(.05, -.95); drop(-.35, .95);
  const COLS = [[1, .494, .714], [1, .824, .478], [.7, .8, 1]]; let state = '';
  scene(cv, dt => {
    if (!cam.held && !RM) cam.yaw += dt * .1;
    const z = zoom(), m = camera(cam, 2 * z / cv.clientWidth, 2 * z / cv.clientHeight, 0, oy);
    g.viewport(0, 0, cv.width, cv.height); g.clearColor(.051, .059, .125, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.depthMask(true); g.disable(g.BLEND);
    g.useProgram(P.p); g.bindBuffer(g.ARRAY_BUFFER, vb); let l = P.a('a'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.uniformMatrix4fv(P.u('M'), false, m); g.drawElements(g.TRIANGLES, I.length, g.UNSIGNED_INT, 0);
    g.useProgram(Q.p); g.uniformMatrix4fv(Q.u('M'), false, m); g.uniform1f(Q.u('s'), 7 * DPR * clamp(cv.clientWidth / 700, .75, 1.2)); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE); g.depthMask(false); g.bindBuffer(g.ARRAY_BUFFER, tb); l = Q.a('a'); g.enableVertexAttribArray(l);
    for (const T of trails) { T.k = Math.min(T.pts.length - 1, T.k + dt * 70); const e = T.k | 0, a = []; for (let j = 0; j <= e; j++) { const [x, y] = T.pts[j]; a.push(x, y, hill(x, y) - .285, j === e ? 3.2 : .25); } g.bufferData(g.ARRAY_BUFFER, new Float32Array(a), g.DYNAMIC_DRAW); g.vertexAttribPointer(l, 4, g.FLOAT, false, 0, 0); g.uniform3f(Q.u('q'), ...COLS[T.c % 3]); g.drawArrays(g.POINTS, 0, e + 1); }
    const T = trails[trails.length - 1], end = T.k >= T.pts.length - 1, s = '|∇f| = ' + (end ? 0 : Math.hypot(...hillG(...T.pts[T.k | 0]))).toFixed(2), st = end ? 'e' : 'w';
    if (val.textContent !== s) val.textContent = s;
    if (state !== st) { state = st; lab.innerHTML = end ? L('وصلت القمة، <span class="ltr">∇f</span> صار صفر', 'At the top ∇f is zero') : L('طول <span class="ltr">∇f</span> تحت النقطة', 'Length of ∇f under the dot'); }
  });
}

/* =====================================================================
   3) ليش قرين صحيحة؟ (المحاضرة 11)
   ===================================================================== */
function greenScene(box) {
  box.innerHTML = `<div class="f-cap" aria-live="polite"></div><canvas class="c-green"></canvas><div class="f-bar"><button type="button"></button><label><input type="range" min="0" max="1000" value="0" aria-label="progress"></label></div>`;
  const cv = box.querySelector('canvas'), c = cv.getContext('2d'), gp = box.querySelector('input'), cap = box.querySelector('.f-cap'), btn = box.querySelector('button'), nx = 11, ny = 8; let p = 0, play = false, seen = false, ph = -1;
  const inR = (i, j) => { const x = (i + .5) / nx * 2 - 1, y = (j + .5) / ny * 2 - 1, a = Math.atan2(y, x); return i >= 0 && j >= 0 && i < nx && j < ny && Math.hypot(x, y) < .86 + .13 * Math.cos(3 * a + .6); };
  const cells = [], E = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (inR(i, j)) cells.push([i, j]);
  for (const [i, j] of cells) for (const [a, b, u, v, n, m] of [[0, 0, 1, 0, 0, -1], [1, 0, 1, 1, 1, 0], [1, 1, 0, 1, 0, 1], [0, 1, 0, 0, -1, 0]]) E.push({ i, j, a, b, u, v, inn: inR(i + n, j + m), d: Math.hypot((i + .5 - nx / 2) / nx, (j + .5 - ny / 2) / ny) * 1.6 });
  const txt = [['كل مربع صغير داخل R فيه دوّامة، قيمتها <span class="ltr">∂Q/∂x − ∂P/∂y</span> ضرب مساحته. مجموعهم كلهم هو التكامل الثنائي على R.', 'Every small square inside R has a curl worth ∂Q/∂x − ∂P/∂y times its area. Adding them all gives the double integral over R.'],
    ['بين كل مربعين جارين سهمين على نفس الضلع وبعكس بعض، فيلغون بعض.', 'Two neighbours share an edge with opposite arrows, so those cancel.'],
    ['ما بقى إلا الأضلاع اللي ما لها جار: الحدود C. عشان كذا التكامل على R يساوي اللف على C.', 'Only edges with no neighbour are left: the boundary C. So the integral over R equals going around C.']];
  const label = () => { btn.innerHTML = play ? L('وقّفها', 'Pause') : p >= 1 ? L('من جديد', 'Again') : L('شغّلها', 'Play'); };
  gp.addEventListener('input', () => { play = false; p = gp.value / 1000; label(); });
  btn.addEventListener('click', () => { if (!play && p >= 1) p = 0; play = !play; label(); }); label();
  scene(cv, (dt, t) => {
    if (!seen && box.getBoundingClientRect().top < innerHeight * .7) { seen = true; if (!RM) { play = true; label(); } }
    if (play) { p = Math.min(1, p + dt / 12); gp.value = p * 1000; if (p >= 1) { play = false; label(); } }
    const q = p < .3 ? 0 : p < .72 ? 1 : 2; if (q !== ph) { ph = q; cap.innerHTML = L(...txt[q]); }
    const W = cv.width, H = cv.height, s = Math.min(W / (nx + 1), H / (ny + 1.9)), ox = (W - s * nx) / 2, oy = (H + s * ny) / 2; c.clearRect(0, 0, W, H);
    const fin = ease(clamp((p - .72) / .2)), born = ease(clamp(p / .12 + .35));
    c.fillStyle = `rgba(255,143,85,${.13 * born + .1 * fin})`; for (const [i, j] of cells) c.fillRect(ox + i * s, oy - (j + 1) * s, s + .6, s + .6);
    c.lineCap = 'round';
    for (const e of E) {
      const k = ease(clamp((p - .28) / .34 * 1.6 - e.d * .75)), ins = .17 * (1 - k), al = e.inn ? 1 - ease(clamp((k - .72) / .28)) : 1; if (al <= 0) continue;
      const T = (a, b) => [ox + (e.i + ins + a * (1 - 2 * ins)) * s, oy - (e.j + ins + b * (1 - 2 * ins)) * s], A = T(e.a, e.b), B = T(e.u, e.v), dx = B[0] - A[0], dy = B[1] - A[1], flash = e.inn ? Math.sin(Math.PI * clamp((k - .55) / .45)) : 0;
      const f = e.inn ? 0 : fin, rgb = [255 - 144 * f, 143 + 25 * f, 85 + 170 * f].map(v => v + (255 - v) * flash * .8 | 0);
      if (f > 0) { c.strokeStyle = `rgba(111,168,255,${.22 * f})`; c.lineWidth = s * .34 * f; c.beginPath(); c.moveTo(...A); c.lineTo(...B); c.stroke(); }
      c.strokeStyle = c.fillStyle = `rgba(${rgb},${al * (.6 + .4 * Math.max(f, flash))})`; c.lineWidth = s * (.04 + .05 * f + .05 * flash); c.beginPath(); c.moveTo(...A); c.lineTo(...B); c.stroke();
      const u = RM ? .6 : t * .55 % 1, len = Math.hypot(dx, dy), X = A[0] + dx * u, Y = A[1] + dy * u, h = s * (.11 + .05 * f), ax = dx / len * h, ay = dy / len * h; c.beginPath(); c.moveTo(X + ax, Y + ay); c.lineTo(X - ax * .7 - ay * .8, Y - ay * .7 + ax * .8); c.lineTo(X - ax * .7 + ay * .8, Y - ay * .7 - ax * .8); c.fill();
    }
    if (fin > .01) { c.font = `700 ${s * .66}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = fin; c.fillStyle = '#ffb58d'; c.fillText('R', W / 2, H / 2); c.fillStyle = '#9cc3ff'; c.fillText('C', ox + s * 4.5, oy - s * ny - s * .5); c.globalAlpha = 1; }
  });
}

/* =====================================================================
   4) ارسم، وفورير يعيد رسمتك (المحاضرة 12)
   ===================================================================== */
function epiScene(box) {
  box.innerHTML = `<canvas class="c-epi"></canvas><div class="f-bar"><label>${L('الدوائر', 'Circles')} <input type="range" min="1" max="60" value="6" aria-label="circles"><b>6</b></label>
    <div class="f-row"><button type="button" data-s="heart">${L('قلب', 'Heart')}</button><button type="button" data-s="star">${L('نجمة', 'Star')}</button><button type="button" data-s="flower">${L('وردة', 'Flower')}</button></div></div><div class="f-cap" style="min-height:0;padding:0 18px 14px"></div>`;
  const cv = box.querySelector('canvas'), c = cv.getContext('2d'), N = 256, ek = box.querySelector('input'), kv = box.querySelector('label b'), cap = box.querySelector('.f-cap'); let K = 6, co = [], orig = [], rec = [], tau = 0, ink = null, tot = 1;
  const resample = q => { q = [...q, q[0]]; const D = [0]; for (let i = 1; i < q.length; i++) D.push(D[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const o = []; let j = 0; for (let i = 0; i < N; i++) { const s = D[D.length - 1] * i / N; while (D[j + 1] < s) j++; const k = (s - D[j]) / ((D[j + 1] - D[j]) || 1); o.push([q[j][0] + (q[j + 1][0] - q[j][0]) * k, q[j][1] + (q[j + 1][1] - q[j][1]) * k]); } return o; };
  const mk = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));
  const SH = { heart: () => mk(200, t => [16 * Math.sin(t) ** 3 / 21, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 21]), star: () => mk(10, (t, i) => { const r = i % 2 ? .33 : .82; return [r * Math.sin(t), -r * Math.cos(t)]; }), flower: () => mk(400, t => { const r = .5 + .3 * Math.cos(6 * t); return [r * Math.cos(t), r * Math.sin(t)]; }) };
  const at = t => { let x = co[0].a, y = co[0].b; for (let i = 1; i <= K; i++) { const o = co[i], C = Math.cos(o.k * t), S = Math.sin(o.k * t); x += o.a * C - o.b * S; y += o.a * S + o.b * C; } return [x, y]; };
  function redo() {
    rec = Array.from({ length: 401 }, (_, i) => at(i / 400 * TAU)); kv.textContent = K; const e = co.slice(1, K + 1).reduce((s, o) => s + o.r ** 2, 0) / tot * 100, pc = e > 99.95 ? '99.9+' : e.toFixed(1);
    cap.innerHTML = L(`${K === 1 ? 'دائرة وحدة تغطي' : K === 2 ? 'دائرتين تغطي' : K < 11 ? K + ' دوائر تغطي' : K + ' دائرة تغطي'} <span class="ltr">${pc}%</span> من طاقة الشكل.`, `${K} circle${K > 1 ? 's' : ''} cover ${pc}% of the shape's energy.`);
  }
  function set(q) {
    orig = resample(q); co = [];
    for (let k = -N / 2 + 1; k <= N / 2; k++) { let a = 0, b = 0; for (let n = 0; n < N; n++) { const w = -TAU * k * n / N, C = Math.cos(w), S = Math.sin(w), [x, y] = orig[n]; a += x * C - y * S; b += x * S + y * C; } co.push({ k, a: a / N, b: b / N, r: Math.hypot(a, b) / N }); }
    co = [co.find(o => o.k === 0), ...co.filter(o => o.k).sort((a, b) => b.r - a.r)]; tot = co.slice(1).reduce((s, o) => s + o.r ** 2, 0) || 1; tau = 0; redo();
  }
  ek.addEventListener('input', () => { K = +ek.value; redo(); });
  const bs = [...box.querySelectorAll('[data-s]')], press = k => bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.s === k)); bs.forEach(b => b.addEventListener('click', () => { press(b.dataset.s); set(SH[b.dataset.s]()); }));
  const pt = e => { const r = cv.getBoundingClientRect(), s = Math.min(r.width, r.height) / 2; return [(e.clientX - r.left - r.width / 2) / s, (e.clientY - r.top - r.height / 2) / s]; };
  cv.addEventListener('pointerdown', e => { ink = [pt(e)]; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }); cv.addEventListener('pointermove', e => { if (ink) ink.push(pt(e)); });
  const end = () => { if (ink && ink.length > 12) { press(''); if (K < 20) { K = 20; ek.value = 20; } set(ink); } ink = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  press('heart'); set(SH.heart());
  const cols = ['111,168,255', '58,214,154', '255,143,85'];
  scene(cv, dt => {
    const W = cv.width, H = cv.height, s = Math.min(W, H) / 2, X = x => W / 2 + x * s, Y = y => H / 2 + y * s, line = (q, n) => { c.beginPath(); for (let i = 0; i < n; i++) i ? c.lineTo(X(q[i][0]), Y(q[i][1])) : c.moveTo(X(q[i][0]), Y(q[i][1])); };
    c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    if (ink) { c.strokeStyle = 'rgba(255,210,122,.25)'; c.lineWidth = 12 * DPR; line(ink, ink.length); c.stroke(); c.strokeStyle = '#ffd27a'; c.lineWidth = 3 * DPR; c.stroke(); return; }
    tau += RM ? 0 : dt * .75; const t = RM ? TAU * .8 : Math.min(tau % (TAU * 1.25), TAU);
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2 * DPR; line(orig, N); c.closePath(); c.stroke();
    let x = co[0].a, y = co[0].b;
    for (let i = 1; i <= K; i++) { const o = co[i], C = Math.cos(o.k * t), S = Math.sin(o.k * t), x2 = x + o.a * C - o.b * S, y2 = y + o.a * S + o.b * C; if (o.r * s > 1) { c.strokeStyle = `rgba(${cols[i % 3]},.42)`; c.lineWidth = 1.3 * DPR; c.beginPath(); c.arc(X(x), Y(y), o.r * s, 0, 7); c.stroke(); c.strokeStyle = `rgba(${cols[i % 3]},.95)`; c.lineWidth = 1.8 * DPR; c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(x2), Y(y2)); c.stroke(); } x = x2; y = y2; }
    c.strokeStyle = 'rgba(255,126,182,.2)'; c.lineWidth = 13 * DPR; line(rec, Math.floor(t / TAU * 400) + 1); c.lineTo(X(x), Y(y)); c.stroke(); c.strokeStyle = '#ff9cc8'; c.lineWidth = 3.4 * DPR; c.stroke();
    const gd = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), 16 * DPR); gd.addColorStop(0, '#fff'); gd.addColorStop(.25, 'rgba(255,210,122,.9)'); gd.addColorStop(1, 'rgba(255,210,122,0)'); c.fillStyle = gd; c.beginPath(); c.arc(X(x), Y(y), 16 * DPR, 0, 7); c.fill();
  });
}

/* =====================================================================
   5) القلم الضوئي: لما تنفتح خطوة، معادلاتها تنكتب حرف حرف.
   نحط فوق المعادلة نسخة SVG منها (نفس MathJax)، نرسم حروفها، ثم نشيلها ونرجّع الأصل.
   لمسة على الخطوة تخلّص الكتابة على طول. "كل الخطوات" ما فيها كتابة.
   ===================================================================== */
function lightPen() {
  const steps = [...document.querySelectorAll('.step')]; if (RM || !steps.length) return;
  let svgDoc = null, loading = null, items = null, stop = null;
  const load = () => loading || (loading = (async () => {
    const MJ = window.MathJax; if (!MJ || !MJ.startup || !MJ.startup.promise) { loading = null; return; }
    await MJ.startup.promise; await MJ.loader.load('output/svg'); await MJ.loader.load('output/svg/fonts/tex');
    const { SVG } = MJ._.output.svg_ts, { TeXFont } = MJ._.output.svg.fonts.tex_ts; svgDoc = MJ._.mathjax.mathjax.document(document, { InputJax: MJ.startup.input, OutputJax: new SVG({ fontCache: 'none', font: new TeXFont() }) });
    items = new Map(); for (const it of MJ.startup.document.math) if (it.typesetRoot) items.set(it.typesetRoot, it);
  })().catch(e => { console.error('fx.js pen:', e); }));
  const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); load(); } }, { rootMargin: '900px' });
  document.querySelectorAll('.solve-bar').forEach(b => near.observe(b));

  function write(step) {
    if (stop) stop(); if (!svgDoc) { load(); return; }
    const layers = []; let glyphs = [];
    for (const src of step.querySelectorAll('mjx-container')) {
      if (!src.offsetWidth || !(src.getAttribute('display') === 'true' || src.closest('.r-val'))) continue;
      const it = items.get(src), math = src.querySelector('mjx-math'); if (!it || !math) continue;
      let svg; try { svg = svgDoc.convert(it.math, { display: it.display }).querySelector('svg'); } catch (e) { continue; }
      const vb = svg.viewBox.baseVal; if (!vb || !vb.width) continue;
      const probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0'; math.after(probe);
      src.classList.add('fx-src'); src.style.whiteSpace = 'nowrap'; const o = src.getBoundingClientRect(), r = math.getBoundingClientRect(), base = probe.getBoundingClientRect().bottom; probe.remove(); src.style.whiteSpace = '';
      const k = r.width / vb.width, pen = document.createElement('span'); pen.className = 'fx-pen';
      pen.style.cssText = `left:${r.left - o.left}px;top:${base - o.top + vb.y * k}px;width:${r.width}px;height:${vb.height * k}px`; pen.append(svg); src.append(pen); layers.push([src, pen]);
      const p0 = pen.getBoundingClientRect(), rows = new Map();
      glyphs = glyphs.concat([...svg.querySelectorAll('path,rect,text')].map(e => {
        let row = 0; for (let q = e.parentNode; q && q !== svg; q = q.parentNode) if (q.getAttribute && q.getAttribute('data-mml-node') === 'mtr') row = q; if (row && !rows.has(row)) rows.set(row, rows.size + 1);
        const b = e.getBoundingClientRect(); return { e, pen, row: row ? rows.get(row) : 0, x: b.left - p0.left, r: b.right - p0.left, y: b.top - p0.top, h: b.height };
      }).sort((a, b) => a.row - b.row || a.x - b.x));
    }
    if (!glyphs.length) return;
    const gap = clamp(2000 / glyphs.length, 9, 62), nib = document.createElement('i'), t0 = performance.now(); nib.className = 'fx-nib'; let raf = 0, cur = -1; const wide = new Map();
    const follow = g => { const m = g.pen.closest('.m'); if (!m || m.scrollWidth < m.clientWidth + 6) return; const b = m.getBoundingClientRect(), x = g.pen.getBoundingClientRect().left + g.r, d = x > b.right - 40 ? x - b.right + 40 : x < b.left + 10 ? x - b.left - 10 : 0; if (d) { if (!wide.has(m)) wide.set(m, m.scrollLeft); m.scrollLeft += d; } };   // المعادلة أعرض من الشاشة: نمشي مع القلم
    glyphs.forEach((g, i) => { if (g.e.tagName === 'path') g.e.setAttribute('pathLength', 1); g.e.style.setProperty('--d', i * gap + 'ms'); });
    const tick = now => { const i = Math.min(glyphs.length - 1, (now - t0 - 90) / gap | 0); if (i !== cur && i >= 0) { cur = i; const g = glyphs[i]; if (nib.parentNode !== g.pen) g.pen.append(nib); nib.style.transform = `translate(${g.r}px,${g.y + g.h * (i % 2 ? .8 : .25)}px)`; follow(g); } if (now - t0 > glyphs.length * gap + 520) return stop(); raf = requestAnimationFrame(tick); };
    stop = () => { cancelAnimationFrame(raf); stop = null; step.removeEventListener('click', done); wide.forEach((x, m) => m.scrollTo({ left: x, behavior: 'smooth' }));
      layers.forEach(([s, p]) => { p.remove(); s.classList.remove('fx-src'); }); if (step.classList.contains('final')) { step.classList.add('fx-done'); setTimeout(() => step.classList.remove('fx-done'), 1400); } };
    const done = () => stop && stop(); step.addEventListener('click', done); raf = requestAnimationFrame(tick);
  }
  new MutationObserver(ms => {                      // خطوة وحدة انفتحت = اكتبها. أكثر من وحدة = "كل الخطوات"
    const open = new Set(ms.filter(m => !/\bshown\b/.test(m.oldValue || '') && m.target.classList.contains('shown')).map(m => m.target));
    const shut = ms.some(m => /\bshown\b/.test(m.oldValue || '') && !m.target.classList.contains('shown'));
    if (shut && stop) stop(); if (open.size === 1) write([...open][0]); else if (open.size > 1 && stop) stop();
  }).observe(document.querySelector('main') || document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
}

/* ---------- التشغيل ---------- */
const go = () => {
  const run = (f, ...a) => { try { f(...a); } catch (e) { console.error('fx.js:', f.name, e); } };
  document.querySelectorAll('.hero[data-dust]').forEach(h => run(dust, h));
  const S = { hill: hillScene, green: greenScene, epi: epiScene };
  document.querySelectorAll('.fx[data-fx]').forEach(b => S[b.dataset.fx] && run(S[b.dataset.fx], b));
  run(lightPen);
};
if (document.readyState === 'complete') go(); else document.addEventListener('DOMContentLoaded', go);
})();
