/* =====================================================================
   home.js — خلفية الصفحة الرئيسية: آلاف النقاط تتركّب مخ قطعة قطعة، كل قطعة منه مادة،
   ومع النزول (أو لما تضغط على مادة) تتحول لرمز المادة، وبعدها مجرة للمرصد وكرة هادية في النهاية.
   ألوانها تمشي مع وقت الرياض الحقيقي (sky.js)، بدون أصفر.
   كل قسم في الصفحة عليه data-shape يقول وش الشكل: brain, vectors, em, circuits, ethics, econ, report, galaxy, sphere.
   لو المتصفح ما يدعم WebGL، الصفحة تشتغل عادي بخلفية سودا بدون النقاط.
   ===================================================================== */
import * as THREE from 'three';
import { skyAt } from './sky.js';

const TAU = Math.PI * 2;

// قطع المخ = المواد بنفس ترتيبها في الصفحة (0 المتجهات … 5 التقارير)
const LOBE = { parietal: 0, occipital: 1, cerebellum: 2, frontal: 3, stem: 4, temporal: 5 };
// ترتيب التركيب: من تحت لفوق، الجذع أول والجبهة آخر
const BUILD_ORDER = { [LOBE.stem]: 0, [LOBE.cerebellum]: 1, [LOBE.temporal]: 2, [LOBE.occipital]: 3, [LOBE.parietal]: 4, [LOBE.frontal]: 5 };


// ---------- أدوات ----------
function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(i, j, k) {
  let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), L(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
           L(L(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), L(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}

function makeShapes(N) {
  const r = rng(7);
  const g = s => (r() + r() + r() - 1.5) * s;
  const jit = (p, s) => [p[0] + g(s), p[1] + g(s), p[2] + g(s)];
  const seg = (a, b, s = .012) => { const t = r(); return jit([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], s); };
  const cone = (tip, dir, len = .16, rad = .06) => {
    const t = Math.sqrt(r()), a = r() * TAU;
    const d = new THREE.Vector3(...dir).normalize();
    const u = new THREE.Vector3(1, 0, 0); if (Math.abs(d.x) > .9) u.set(0, 1, 0);
    const v1 = new THREE.Vector3().crossVectors(d, u).normalize(), v2 = new THREE.Vector3().crossVectors(d, v1);
    const base = new THREE.Vector3(...tip).addScaledVector(d, -len * t);
    const rr = rad * t;
    base.addScaledVector(v1, Math.cos(a) * rr).addScaledVector(v2, Math.sin(a) * rr);
    return [base.x, base.y, base.z];
  };
  const dust = R => () => { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), rr = R * Math.cbrt(r()); return [s * Math.cos(a) * rr, u * rr, s * Math.sin(a) * rr]; };
  const build = parts => {
    const out = new Float32Array(N * 3); const tot = parts.reduce((s, p) => s + p[0], 0); let i = 0;
    parts.forEach(([wt, fn], pi) => {
      const cnt = pi === parts.length - 1 ? N - i : Math.round(N * wt / tot);
      for (let c = 0; c < cnt && i < N; c++, i++) { const p = fn(); out[i * 3] = p[0]; out[i * 3 + 1] = p[1]; out[i * 3 + 2] = p[2]; }
    });
    // ترتيب عشوائي ثابت: النقاط تطير من كل مكان لما يتغير الشكل
    for (let k = N - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); for (let c = 0; c < 3; c++) { const t = out[k * 3 + c]; out[k * 3 + c] = out[j * 3 + c]; out[j * 3 + c] = t; } }
    return out;
  };


  // 0) المخ: شكل مخ حقيقي من جنب (القدّام = +x)، مقسوم لست قطع: الجبهي، الجداري، الصدغي، القفوي، المخيخ، والجذع.
  //    كل قطعة مزحزحة شوي لبرا وبينها شق فاضي حافته تضوي، فيبان المخ مركّب قطعة قطعة.
  //    وعلى كل قطعة تجاعيد: خطوط ملتوية ممدودة مع اتجاه التلافيف الحقيقي تقريباً.
  //    كل نقطة تعرف قطعتها (LOBE) واتجاهها لبرا (dir)، فلما تأشر على مادة تطلع قطعتها وتضوي.
  const brain = new Float32Array(N * 3), lobe = new Float32Array(N), seam = new Float32Array(N), ldir = new Float32Array(N * 3);
  {
    const segD = (x, y, A, B) => { const vx = B[0] - A[0], vy = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * vx + (y - A[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - A[0] - vx * t, y - A[1] - vy * t); };
    const side = (x, y, A, B) => (B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0]);   // موجب = يسار الخط وأنت ماشي من A لـ B
    // الشقوق الثلاثة بين القطع، كخطوط متعرجة شوي مثل المخ الحقيقي (نقاط من جنب: x لقدّام، y لفوق)
    const SYL = [[.74, -.24], [.42, -.14], [.1, -.04], [-.2, .05], [-.42, .14], [-.58, .26]];   // الجانبي: يفصل الصدغي تحت
    const CEN = [[-.07, .88], [-.01, .62], [.06, .4], [.12, .18], [.2, -.06]];                 // المركزي: بين الجبهي والجداري
    const POC = [[-.55, .68], [-.62, .42], [-.63, .14], [-.57, -.14], [-.5, -.44]];            // حد القفوي من ورا
    const polyD = (x, y, L) => { let m = 9; for (let i = 0; i < L.length - 1; i++) m = Math.min(m, segD(x, y, L[i], L[i + 1])); return m; };
    // قيمة الخط عند نقطة: k=0 نعطيه x ويرجع y، و k=1 نعطيه y ويرجع x (وبرا أطرافه يكمل بنفس قيمة الطرف)
    const at = (L, k, v) => {
      const o = 1 - k;
      for (let i = 0; i < L.length - 1; i++) {
        const A = L[i], B = L[i + 1];
        if ((v - A[k]) * (v - B[k]) <= 0) return A[o] + (B[o] - A[o]) * (v - A[k]) / ((B[k] - A[k]) || 1e-6);
      }
      const first = L[0], lastP = L[L.length - 1];
      return Math.abs(v - first[k]) < Math.abs(v - lastP[k]) ? first[o] : lastP[o];
    };
    const lobeOf = (x, y) => {
      if (x < at(POC, 1, y)) return LOBE.occipital;
      if (x < .74 && y < at(SYL, 0, x)) return LOBE.temporal;
      return x > at(CEN, 1, y) ? LOBE.frontal : LOBE.parietal;
    };
    const OUT = {
      [LOBE.frontal]: [.84, .54], [LOBE.parietal]: [-.41, .91], [LOBE.occipital]: [-.99, .12],
      [LOBE.temporal]: [.43, -.9], [LOBE.cerebellum]: [-.75, -.66], [LOBE.stem]: [0, -1]
    };
    const GAP = .02;
    // التلافيف: خطوط متعرجة شبه متوازية، اتجاهها حسب القطعة (الجبهي والصدغي بالطول، الجداري موازي للشق المركزي)
    // النقاط تتجمع على الخط بين كل تلفيفة والثانية، فتنرسم التجاعيد كخطوط متعرجة مثل المخ الحقيقي
    const GY = { [LOBE.frontal]: .08, [LOBE.temporal]: -.27, [LOBE.parietal]: -1.32, [LOBE.occipital]: .9 };
    const fold = (x, y, z, id, sd) => {
      // نلوي المكان نفسه قبل الخطوط، عشان تتعرج وتتفرع بدل ما تكون متوازية
      const qx = x + (vnoise(x * 2.6 + 1, y * 2.6, z * 2.6 + sd * 4) - .5) * .34, qy = y + (vnoise(x * 2.6 + 9, y * 2.6 + 4, z * 2.6) - .5) * .34;
      const a = GY[id], v = -qx * Math.sin(a) + qy * Math.cos(a);                    // المسافة بعرض التلافيف
      const w = vnoise(x * 3.2 + 5, y * 3.2 + sd * 3, z * 3.2) * 2.4 + vnoise(x * 7, y * 7 + 7, z * 7 + sd * 2) * .9;
      const f = (((v * 7.5 + w) % 1) + 1) % 1;
      return Math.min(f, 1 - f);                                                   // 0 = وسط الشق
    };
    const insideCortex = (x, y, z) => (x / 1.08) ** 2 + ((y - .02) / .8) ** 2 + (z / .6) ** 2 < 1;
    const cortex = () => {
      for (;;) {
        const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u), dx = q * Math.cos(a), dz = q * Math.sin(a), sd = dz >= 0 ? 1 : -1;
        let x = dx * 1.08, y = u * .8, z = dz * .58;
        const bell = Math.exp(-(((x - .1) / .52) ** 2)), yb = -.26 - .24 * bell;   // الصدغي ينزل أكثر من الباقي
        if (y < yb) y = yb + (y - yb) * .45;
        y += x * .06;
        if (x < -.72) { const t = (-.72 - x) / .36; y *= 1 - .22 * t; z *= 1 - .18 * t; }   // القفا مدبب شوي
        z += sd * .035;                                                                    // فراغ بين النصفين
        // الشقوق بين القطع متموجة شوي مو مسطرة
        const wx = x + (vnoise(x * 3 + 2, y * 3, 1.5) - .5) * .07, wy = y + (vnoise(x * 3, y * 3 + 6, 4.5) - .5) * .07;
        const id = lobeOf(wx, wy);
        let d = polyD(wx, wy, POC);
        if (id !== LOBE.occipital) d = Math.min(d, polyD(wx, wy, SYL));
        if (id === LOBE.frontal || id === LOBE.parietal) d = Math.min(d, polyD(wx, wy, CEN));
        if (d < .022) continue;                                                            // الشق بين القطع فاضي
        const edge = d < .055;                                                             // حافة القطعة تضوي
        const f = fold(x, y, z, id, sd), line = f < .07;
        if (!edge && !line && r() > .12) continue;                                         // بين الخطوط نقاط خفيفة بس
        // قدّام تحت: الشق الجانبي يدخل لجوا شوي، فيبان طرف الصدغي منفصل عن الجبهي
        const ds = polyD(wx, wy, SYL), notch = x > .3 ? .1 * Math.exp(-((ds / .08) ** 2)) * Math.min(1, (x - .3) / .4) : 0;
        const k = (line ? .992 : 1) * (1 - notch), o = OUT[id];
        return { p: [x * k + o[0] * GAP, y * k + .06 + o[1] * GAP, z * k], id, s: edge ? 1 : line ? .5 : 0 };
      }
    };
    const cerebellum = () => {
      for (;;) {
        const sgn = r() < .5 ? -1 : 1, u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u);
        const d = [q * Math.cos(a), u, q * Math.sin(a)];
        if (d[2] * sgn < -.5 && r() < .8) continue;
        const p = [-.56 + d[0] * .36, -.5 + d[1] * .2, sgn * .21 + d[2] * .24];
        if (insideCortex(p[0], p[1] - .06, p[2])) continue;
        const f = Math.abs(Math.sin((p[1] - p[0] * .3) * 52));                              // طيّات رفيعة شبه أفقية
        if (f < .5 && r() < .9) continue;
        const o = OUT[LOBE.cerebellum];
        return { p: [p[0] + o[0] * GAP, p[1] + o[1] * GAP, p[2]], id: LOBE.cerebellum, s: f > .97 ? 1 : .3 };
      }
    };
    const stem = () => {
      const t = r(), a = r() * TAU, R = .12 - .04 * t;
      return { p: [-.2 - t * .15 + Math.cos(a) * R * .8, -.4 - t * .64 - GAP, Math.sin(a) * R], id: LOBE.stem, s: 0 };
    };
    const parts = [[.81, cortex], [.13, cerebellum], [.045, stem], [.015, () => ({ p: dust(2)(), id: -1, s: 0 })]];
    let i = 0;
    parts.forEach(([wt, fn], pi) => {
      const cnt = pi === parts.length - 1 ? N - i : Math.round(N * wt);
      for (let c = 0; c < cnt && i < N; c++, i++) {
        const o = fn(), dv = o.id >= 0 ? OUT[o.id] : [0, 0];
        brain[i * 3] = o.p[0]; brain[i * 3 + 1] = o.p[1]; brain[i * 3 + 2] = o.p[2]; lobe[i] = o.id; seam[i] = o.s;
        ldir[i * 3] = dv[0]; ldir[i * 3 + 1] = dv[1];
      }
    });
    for (let k = N - 1; k > 0; k--) {
      const j = Math.floor(r() * (k + 1));
      for (let c = 0; c < 3; c++) {
        let t = brain[k * 3 + c]; brain[k * 3 + c] = brain[j * 3 + c]; brain[j * 3 + c] = t;
        t = ldir[k * 3 + c]; ldir[k * 3 + c] = ldir[j * 3 + c]; ldir[j * 3 + c] = t;
      }
      let t = lobe[k]; lobe[k] = lobe[j]; lobe[j] = t; t = seam[k]; seam[k] = seam[j]; seam[j] = t;
    }
  }

  // 1) المتجهات: محاور + حلزون + مماسات
  const O = [-.75, -.85, -.35];
  const hel = u => [.12 + .55 * Math.cos(u), -.85 + .105 * u, .05 + .55 * Math.sin(u)];
  const helD = u => [-.55 * Math.sin(u), .105, .55 * Math.cos(u)];
  const tang = [2.6, 7.3, 12.1].map(u => { const p = hel(u), d = helD(u), l = Math.hypot(...d); return [p, p.map((v, i) => v + d[i] / l * .5), d]; });
  const vectors = build([
    [.14, () => { const ax = Math.floor(r() * 3), p = [...O]; p[ax] += r() * 1.55; return jit(p, .01); }],
    [.04, () => { const ax = Math.floor(r() * 3), tip = [...O], d = [0, 0, 0]; tip[ax] += 1.7; d[ax] = 1; return cone(tip, d); }],
    [.5, () => jit(hel(r() * 16), .02)],
    [.14, () => { const [a, b] = tang[Math.floor(r() * 3)]; return seg(a, b, .012); }],
    [.06, () => { const [, b, d] = tang[Math.floor(r() * 3)]; return cone(b, d, .14, .055); }],
    [.12, dust(1.8)]
  ]);

  // 2) الكهرومغناطيسية: حلقة تيار وخطوط مجال ثنائي القطب
  const em = build([
    [.12, () => { const a = r() * TAU, b = r() * TAU, R = .28, rr = .03; return [(R + rr * Math.cos(b)) * Math.cos(a), rr * Math.sin(b), (R + rr * Math.cos(b)) * Math.sin(a)]; }],
    [.78, () => {
      const L = [.5, .78, 1.08, 1.4][Math.floor(r() * 4)], ph = Math.floor(r() * 10) * TAU / 10;
      const th = .06 + r() * (Math.PI - .12), rr = L * Math.sin(th) ** 2;
      return jit([rr * Math.sin(th) * Math.cos(ph) * .95, rr * Math.cos(th) * 1.25, rr * Math.sin(th) * Math.sin(ph) * .95], .008);
    }],
    [.1, dust(1.8)]
  ]);

  // 3) الدوائر: حلزون e^{jωt} وظله موجة جيبية + فيزور
  const om = 6.3;
  const cyc = x => [x, .5 * Math.cos(om * (x + 1.3)), .5 * Math.sin(om * (x + 1.3))];
  const circuits = build([
    [.38, () => jit(cyc(-1.3 + r() * 2.45), .015)],
    [.2, () => { const x = -1.3 + r() * 2.45; return jit([x, .5 * Math.cos(om * (x + 1.3)), -.85], .012); }],
    [.06, () => seg([-1.45, 0, 0], [1.4, 0, 0], .008)],
    [.12, () => { const a = r() * TAU; return jit([1.15, .5 * Math.cos(a), .5 * Math.sin(a)], .012); }],
    [.06, () => { const a = om * 2.45; return seg([1.15, 0, 0], [1.15, .5 * Math.cos(a), .5 * Math.sin(a)], .01); }],
    [.06, () => { const x = -1.3 + Math.floor(r() * 9) * .3; const p = cyc(x); return seg(p, [x, p[1], -.85], .006); }],
    [.12, dust(1.8)]
  ]);

  // 4) الأخلاقيات: ميزان
  const bowl = sx => () => { const th = Math.PI * (.62 + r() * .38), a = r() * TAU, R = .36; return jit([sx + R * Math.sin(th) * Math.cos(a), .32 + R * Math.cos(th), R * Math.sin(th) * Math.sin(a)], .008); };
  const ethics = build([
    [.1, () => { const a = r() * TAU; return [Math.cos(a) * .035, -1 + r() * 1.78, Math.sin(a) * .035]; }],
    [.12, () => { const a = r() * TAU, rr = .5 * Math.sqrt(r()); return [Math.cos(a) * rr, -1 + (r() < .3 ? .04 : 0), Math.sin(a) * rr]; }],
    [.1, () => seg([-.98, .66, 0], [.98, .78, 0], .012)],
    [.03, () => { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); return [s * Math.cos(a) * .07, .86 + u * .07, s * Math.sin(a) * .07]; }],
    [.12, () => { const sx = r() < .5 ? -.98 : .98, top = [sx, sx < 0 ? .66 : .78, 0], a = Math.floor(r() * 3) * TAU / 3, R = .36 * Math.sin(Math.PI * .62); return seg(top, [sx + R * Math.cos(a), .32 + .36 * Math.cos(Math.PI * .62), R * Math.sin(a)], .006); }],
    [.2, bowl(-.98)], [.2, bowl(.98)],
    [.13, dust(1.8)]
  ]);

  // 5) الاقتصاد: مخطط تدفق نقدي ومنحنى F = P(1+i)^N
  const xn = n => -1.2 + n * .3, y0 = -.55, hn = n => .12 * Math.pow(1.27, n);
  const econ = build([
    [.06, () => seg([-1.35, y0, 0], [1.3, y0, 0], .008)],
    [.03, () => { const n = Math.floor(r() * 9); return seg([xn(n), y0 - .05, 0], [xn(n), y0 + .05, 0], .005); }],
    [.06, () => r() < .7 ? seg([xn(0), y0, 0], [xn(0), y0 - .5, 0], .01) : cone([xn(0), y0 - .6, 0], [0, -1, 0], .13, .06)],
    [.45, () => { const n = 1 + Math.floor(r() * 8), w = .05, x = xn(n), top = y0 + hn(n); const face = Math.floor(r() * 4), t = r(), y = y0 + r() * hn(n); const o = (t - .5) * 2 * w; return face === 0 ? [x + o, y, w] : face === 1 ? [x + o, y, -w] : face === 2 ? [x + w, y, o] : [x - w, y, o]; }],
    [.07, () => { const n = 1 + Math.floor(r() * 8); return cone([xn(n), y0 + hn(n) + .16, 0], [0, 1, 0], .15, .08); }],
    [.18, () => { for (;;) { const n = r() * 8; if ((n * 4) % 1 < .6) return jit([xn(n), y0 + hn(n) + .28, 0], .01); } }],
    [.15, dust(1.8)]
  ]);

  // 6) التقارير: أوراق وسطور
  const pages = [[-.28, .16, .1], [-.14, .08, .05], [0, 0, 0]];
  const W = 1.25, H = 1.65;
  const report = build([
    [.22, () => {
      for (;;) {
        const [z, dx, dy] = pages[Math.floor(r() * 3)], e = Math.floor(r() * 4), t = r();
        const x = e < 2 ? -W / 2 + t * W : (e === 2 ? -W / 2 : W / 2), y = e < 2 ? (e ? -H / 2 : H / 2) : -H / 2 + t * H;
        if (z === 0 && x > W / 2 - .24 && y > H / 2 - .24) continue; // الزاوية المطوية
        return jit([x + dx, y + dy, z], .006);
      }
    }],
    [.06, () => r() < .5 ? seg([W / 2 - .24, H / 2, 0], [W / 2, H / 2 - .24, 0], .006) : (r() < .5 ? seg([W / 2 - .24, H / 2, 0], [W / 2 - .24, H / 2 - .24, 0], .006) : seg([W / 2 - .24, H / 2 - .24, 0], [W / 2, H / 2 - .24, 0], .006))],
    [.1, () => { const y = .55; return seg([W / 2 - .18, y, .01], [W / 2 - .18 - .7, y, .01], .02); }],
    [.47, () => { const row = Math.floor(r() * 9), y = .35 - row * .12, len = [.9, .85, .55, .88, .8, .4, .86, .7, .5][row]; return seg([W / 2 - .18, y, .01], [W / 2 - .18 - len, y, .01], .008); }],
    [.15, dust(1.8)]
  ]);

  // 7) المرصد: مجرة حلزونية
  const tilt = (p, a = 1.12) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)];
  const galaxy = build([
    [.14, () => tilt([g(.22), g(.12), g(.22)])],
    [.74, () => { const arm = Math.floor(r() * 3), q = Math.pow(r(), .75), rr = .08 + q * 1.3, th = arm * TAU / 3 + 2.9 * Math.log(1 + rr * 3) + g(.35 * (1 - q * .5)); return tilt([Math.cos(th) * rr + g(.05), g(.04), Math.sin(th) * rr + g(.05)]); }],
    [.12, dust(1.9)]
  ]);

  // 8) كرة هادية للنهاية
  const sphere = build([
    [.82, () => { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); return jit([s * Math.cos(a) * 1.05, u * 1.05, s * Math.sin(a) * 1.05], .01); }],
    [.18, dust(1.7)]
  ]);

  return { SH: { brain, vectors, em, circuits, ethics, econ, report, galaxy, sphere }, lobe, seam, ldir };
}

/* ---------------- ألوان حسب وقت اليوم (بدون أصفر) ----------------
   pts = ألوان النقاط من تحت لفوق، acc = لون الأزرار والتقدّم، soft = لون فاتح للعناوين الصغيرة */
const PALS = {
  night:   { pts: ['#6d8bff', '#8b5cf6', '#d9ccff', '#4f6dff'], acc: '#7c5cff', soft: '#c4b5fd' },
  dawn:    { pts: ['#ff8fc7', '#a77bff', '#ffd6ec', '#7c8cff'], acc: '#9b5cf6', soft: '#f5b8e0' },
  sunrise: { pts: ['#ff86b0', '#c06bff', '#ffd9e6', '#8b8dff'], acc: '#a54ff0', soft: '#f9b4d0' },
  day:     { pts: ['#45c4ff', '#5b6cff', '#e6f3ff', '#9a7bff'], acc: '#4f5bff', soft: '#a5c8ff' },
  sunset:  { pts: ['#ff6fae', '#a855f7', '#ffc9e3', '#6366f1'], acc: '#9333ea', soft: '#f0a8d8' },
  dusk:    { pts: ['#c084fc', '#7c5cff', '#f0c4ff', '#3f63ff'], acc: '#6d4aff', soft: '#d8b4fe' }
};

const VERT = `
uniform float uMix, uTime, uSize, uPR, uMouseOn, uIntro, uHi, uHiAmt, uDim, uBrain, uCamZ;
uniform vec3 uMouse, uC1, uC2, uC3, uC4;
attribute vec3 aFrom; attribute vec3 aTo; attribute vec3 aScat;
attribute vec3 aDir;
attribute float aRnd; attribute float aKind; attribute float aLobe; attribute float aDel; attribute float aSeam;
varying vec3 vCol; varying float vAlpha; varying float vKind; varying float vRot;
void main(){
  float d = aRnd * .4;
  float m = clamp((uMix - d) / .6, 0., 1.);
  m = m * m * (3. - 2. * m);
  vec3 p = mix(aFrom, aTo, m);
  float b = sin(m * 3.14159);
  vec3 dir = normalize(p + vec3(.0001));
  p += dir * b * (.2 + aRnd * .55);
  p += vec3(sin(aRnd * 91. + uTime), cos(aRnd * 57. + uTime * .8), sin(aRnd * 33. + uTime * .6)) * b * .18;
  p += vec3(sin(uTime * .9 + aRnd * 40.), cos(uTime * .7 + aRnd * 25.), sin(uTime * .8 + aRnd * 61.)) * .005;
  float part = step(-.5, aLobe) * uBrain;                       // نقطة من قطع المخ وهو ظاهر
  float sel = 1. - step(.5, abs(aLobe - uHi));
  float hi = part * uHiAmt * sel;                                // القطعة المختارة
  float other = part * (1. - sel);
  p += aDir * hi * .16;                                          // وتطلع لبرا شوي
  // التركيب: كل نقطة تطير من بعيد لمكانها، قطعة بعد قطعة
  float ip = clamp((uIntro - aDel) / .5, 0., 1.);
  ip = 1. - pow(1. - ip, 3.);
  p = mix(aScat, p, ip);
  vec3 dm = p - uMouse; float dd = length(dm);
  p += normalize(dm + vec3(.0001)) * smoothstep(.6, 0., dd) * .3 * uMouseOn;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float sz = uSize * (aKind > .5 ? 1.4 : 1.) * (.5 + aRnd * .8) * (1. + .4 * hi);
  gl_PointSize = sz * uPR / -mv.z;
  // كل قطعة من المخ لها درجة لون، عشان تبان القطع؛ وباقي الأشكال تتدرج من تحت لفوق
  float lt = aLobe < .5 ? .02 : aLobe < 1.5 ? .5 : aLobe < 2.5 ? .92 : aLobe < 3.5 ? .33 : aLobe < 4.5 ? .78 : .64;
  float t = clamp(mix(p.y * .3 + .5, lt, .85 * part) + (aRnd - .5) * mix(.7, .14, part), 0., 1.);
  vec3 c = t < .33 ? mix(uC1, uC2, t / .33) : (t < .66 ? mix(uC2, uC3, (t - .33) / .33) : mix(uC3, uC4, (t - .66) / .34));
  vCol = mix(c, vec3(1.), .45 * hi);
  float depth = smoothstep(-uCamZ - .8, -uCamZ + .8, mv.z);   // الجهة البعيدة أخف، عشان الشكل يبان مجسّم
  vAlpha = (.26 + .44 * aRnd) * (1. - .3 * b) * (aKind > .5 ? mix(1.2, .45, part) : 1.);
  float df = mix(.28, .1, part);                                 // نص المخ البعيد أخف بكثير، عشان ما تتلخبط الشقوق
  vAlpha *= (df + (1. - df) * depth) * (1. + aSeam * uBrain * 1.5 + 1.9 * hi) * (1. - uDim * other) * (.15 + .85 * ip);
  vKind = aKind; vRot = aRnd * 6.28 + uTime * (.3 + aRnd);
}`;
const FRAG = `
varying vec3 vCol; varying float vAlpha; varying float vKind; varying float vRot;
float sdTri(vec2 p, float r){ const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r / k; if (p.x + k * p.y > 0.) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.; p.x -= clamp(p.x, -2. * r, 0.); return -length(p) * sign(p.y); }
void main(){
  vec2 c = gl_PointCoord - .5;
  float a;
  if (vKind > .5) {
    float cs = cos(vRot), sn = sin(vRot);
    vec2 q = mat2(cs, -sn, sn, cs) * c;
    a = smoothstep(.06, .0, abs(sdTri(q, .27)));
  } else {
    float d = length(c);
    a = smoothstep(.5, .08, d) * .22 + smoothstep(.15, .0, d) * .95;
  }
  if (a < .01) discard;
  gl_FragColor = vec4(vCol * a * vAlpha, 1.);
}`;
// خطوط رفيعة بين نقاط كل قطعة: تخلي المخ يبان كأنه شبكة مركّبة
const LINE_VERT = `
uniform float uA, uHi, uHiAmt, uCamZ; attribute float aLobe; attribute vec3 aDir; varying float vA;
void main(){
  float hi = uHiAmt * (1. - step(.5, abs(aLobe - uHi)));
  vec4 mv = modelViewMatrix * vec4(position + aDir * hi * .16, 1.);
  gl_Position = projectionMatrix * mv;
  vA = uA * (.2 + .8 * smoothstep(-uCamZ - .8, -uCamZ + .8, mv.z)) * (1. + 2.6 * hi);
}`;
const LINE_FRAG = `uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol * vA, 1.); }`;

/* ---------------- السماء: الألوان تمشي مع وقت الرياض ---------------- */
// المعاينة تقدر تحط window.SKY_NOW (دالة ترجع Date) وترسل حدث sky-preview لما يتغير الوقت.
const skyNow = () => (typeof window.SKY_NOW === 'function' ? window.SKY_NOW() : new Date());
const skyHooks = [];
let SKY = skyAt(skyNow());
const palOf = s => PALS[s.phase] || PALS.night;
function paintPage(s) {
  const p = palOf(s), st = document.documentElement.style;
  st.setProperty('--acc', p.acc); st.setProperty('--soft', p.soft);
  st.setProperty('--g1', p.pts[3]); st.setProperty('--g2', p.pts[1]); st.setProperty('--g3', p.pts[2]);
}
function refreshSky() { SKY = skyAt(skyNow()); paintPage(SKY); for (const f of skyHooks) f(SKY); }
paintPage(SKY);
setInterval(refreshSky, 30000);
addEventListener('sky-preview', refreshSky);

/* ---------------- النقاط ---------------- */
const canvas = document.querySelector('.cv'), main = document.querySelector('main');
// شكل الجوال (المخ فوق والكلام تحته) يتبع عرض main نفسه، نفس @container في home.css.
// كذا «نسخة الكمبيوتر» على الجوال (.dm) تاخذ شكل الجوال بعد ما يتكبّر المحتوى، لأن عرضه الحقيقي يرجع عرض الجوال
const narrow = () => (main ? main.clientWidth : innerWidth) <= 760;
const phone = narrow() || matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { canvas.remove(); document.documentElement.classList.add('no-gl'); return; }   // بدون WebGL: الصفحة تكمل بخلفية سودا

  const N = phone ? 9000 : 18000;
  const { SH, lobe, seam, ldir } = makeShapes(N);
  let PR = Math.min(window.devicePixelRatio || 1, phone ? 1.6 : 1.75);
  renderer.setPixelRatio(PR);
  renderer.setClearColor(0x050507, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 60);

  const r = rng(11);
  const rnd = new Float32Array(N), kind = new Float32Array(N), del = new Float32Array(N), scat = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    rnd[i] = r(); kind[i] = r() < .05 ? 1 : 0;
    del[i] = lobe[i] >= 0 ? BUILD_ORDER[lobe[i]] * .085 + r() * .14 : r() * .5;
    const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), R = 2.4 + r() * 1.8;
    scat[i * 3] = s * Math.cos(a) * R; scat[i * 3 + 1] = u * R * .8; scat[i * 3 + 2] = s * Math.sin(a) * R * .6;
  }
  const geo = new THREE.BufferGeometry();
  const aFrom = new THREE.BufferAttribute(SH.brain.slice(), 3), aTo = new THREE.BufferAttribute(SH.brain.slice(), 3);
  geo.setAttribute('position', aFrom);
  geo.setAttribute('aFrom', aFrom);
  geo.setAttribute('aTo', aTo);
  geo.setAttribute('aScat', new THREE.BufferAttribute(scat, 3));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  geo.setAttribute('aLobe', new THREE.BufferAttribute(lobe, 1));
  geo.setAttribute('aDel', new THREE.BufferAttribute(del, 1));
  geo.setAttribute('aSeam', new THREE.BufferAttribute(seam, 1));
  geo.setAttribute('aDir', new THREE.BufferAttribute(ldir, 3));
  const pal0 = palOf(SKY).pts;
  const uniforms = {
    uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: phone ? 44 : 46 }, uPR: { value: PR },
    uMouse: { value: new THREE.Vector3(9, 9, 9) }, uMouseOn: { value: 0 },
    uIntro: { value: 1.1 }, uHi: { value: -9 }, uHiAmt: { value: 0 }, uDim: { value: 0 }, uBrain: { value: 1 }, uCamZ: { value: 5.4 },
    uC1: { value: new THREE.Color(pal0[0]) }, uC2: { value: new THREE.Color(pal0[1]) }, uC3: { value: new THREE.Color(pal0[2]) }, uC4: { value: new THREE.Color(pal0[3]) }
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const group = new THREE.Group(); group.add(pts); scene.add(group);

  // الشبكة: نختار نقاط من سطح المخ ونوصل كل وحدة بأقرب ثنتين من نفس القطعة ونفس النص
  const lineU = { uA: { value: 0 }, uHi: uniforms.uHi, uHiAmt: uniforms.uHiAmt, uCamZ: uniforms.uCamZ, uCol: { value: new THREE.Color(pal0[2]) } };
  {
    const M = phone ? 300 : 560, nodes = [];
    for (let tries = 0; nodes.length < M && tries < N * 4; tries++) {
      const i = Math.floor(r() * N);
      if (lobe[i] < 0 || lobe[i] === LOBE.stem || seam[i] > .9) continue;
      nodes.push(i);
    }
    const P = SH.brain, seg = [], lob = [], dirs = [], seen = new Set();
    for (const a of nodes) {
      const best = [];
      for (const b of nodes) {
        if (a === b || lobe[a] !== lobe[b] || (P[a * 3 + 2] > 0) !== (P[b * 3 + 2] > 0)) continue;
        const dd = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
        if (dd < .09) best.push([dd, b]);
      }
      best.sort((x, y) => x[0] - y[0]);
      for (const [, b] of best.slice(0, 2)) {
        const key = a < b ? a + ':' + b : b + ':' + a; if (seen.has(key)) continue; seen.add(key);
        seg.push(P[a * 3], P[a * 3 + 1], P[a * 3 + 2], P[b * 3], P[b * 3 + 1], P[b * 3 + 2]); lob.push(lobe[a], lobe[a]);
        dirs.push(ldir[a * 3], ldir[a * 3 + 1], 0, ldir[a * 3], ldir[a * 3 + 1], 0);
      }
    }
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(seg), 3));
    lgeo.setAttribute('aLobe', new THREE.BufferAttribute(new Float32Array(lob), 1));
    lgeo.setAttribute('aDir', new THREE.BufferAttribute(new Float32Array(dirs), 3));
    const lines = new THREE.LineSegments(lgeo, new THREE.ShaderMaterial({ uniforms: lineU, vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    lines.frustumCulled = false; group.add(lines);
  }

  // نجوم بعيدة
  const SN = phone ? 400 : 900, sp = new Float32Array(SN * 3), sr = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), R = 14 + r() * 10; sp[i * 3] = s * Math.cos(a) * R; sp[i * 3 + 1] = u * R; sp[i * 3 + 2] = -Math.abs(s * Math.sin(a) * R); sr[i] = r(); }
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute('aRnd', new THREE.BufferAttribute(sr, 1));
  const smat = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uPR: uniforms.uPR }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uPR; attribute float aRnd; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv; gl_PointSize = (1. + aRnd * 1.6) * uPR; vA = .25 + .55 * (.5 + .5 * sin(uTime * (.6 + aRnd) + aRnd * 40.)); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.8,.82,1.) * smoothstep(.5,.0,d) * vA, 1.); }`
  });
  const stars = new THREE.Points(sgeo, smat); stars.frustumCulled = false; scene.add(stars);

  /* ---------- المقاس: وين كل قسم، ووين المجسم ---------- */
  // W و H = الجزء الظاهر من الشاشة. CW و CH = مقاس اللوحة نفسها: على الجوال اللوحة بطول الشاشة كاملة (100lvh)،
  // أطول من الظاهر لما يكون شريط العنوان طالع، فالرسم لازم ينحسب على مقاسها هي عشان ما يتمطط.
  let W = 0, H = 0, CW = 0, CH = 0, NW = false, secs = [], heroBox = null;   // NW = شكل الجوال
  const layout = { x: 0, y: 0, s: 1 }, target = { x: 0, y: 0, s: 1 };
  const docTop = el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };   // بدون تأثير الحركات
  function measure() {
    W = innerWidth; H = innerHeight;
    const cw = canvas.clientWidth || W, ch = canvas.clientHeight || H;
    if (cw !== CW || ch !== CH) { CW = cw; CH = ch; renderer.setSize(CW, CH, false); }   // شريط العنوان يطلع وينزل وما يتغير مقاس اللوحة
    NW = narrow();
    const cz = NW ? 6.4 : 5.4;
    camera.aspect = CW / CH; camera.position.set(0, 0, cz); camera.updateProjectionMatrix(); uniforms.uCamZ.value = cz;
    // كل المقاسات هنا ببكسل الشاشة. offset* ترجع بمقاس المحتوى قبل التكبير (.dm)، فنضربها في Z
    const Z = main ? main.getBoundingClientRect().width / (main.offsetWidth || 1) || 1 : 1;
    secs = [...document.querySelectorAll('main .sec')].map(el => {
      const r = el.getBoundingClientRect(), c = el.querySelector('.copy');
      return { el, top: r.top + scrollY, h: r.height, left: c ? c.getBoundingClientRect().left : 0, shape: SH[el.dataset.shape] ? el.dataset.shape : 'sphere', hero: el.classList.contains('hero'), end: el.classList.contains('outro') };
    });
    // المساحة الفاضية فوق العنوان (تحت الشريط العلوي): المخ يتمدد فيها على قد ما تسمح
    const h1 = secs[0] && secs[0].hero ? secs[0].el.querySelector('h1') : null, bar = document.querySelector('.top');
    heroBox = h1 ? { top: bar ? bar.getBoundingClientRect().height : 64, bottom: (docTop(h1) - docTop(secs[0].el)) * Z } : null;
  }
  // نص عرض الشكل وهو يتمايل يمين ويسار، ونص طوله (بوحدات المشهد قبل التكبير). نتجاهل أبعد 1.5% من النقاط (الغبار)
  const EXT = {};
  function ext(name) {
    if (EXT[name]) return EXT[name];
    const a = SH[name], xs = [], ys = [], T = .8;   // التمايل .62 وشوي من المؤشر
    for (let i = 0; i < a.length; i += 3) {
      const x = Math.abs(a[i]), y = Math.abs(a[i + 1]), z = Math.abs(a[i + 2]);
      xs.push(Math.atan2(z, x) <= T ? Math.hypot(x, z) : x * Math.cos(T) + z * Math.sin(T)); ys.push(y);
    }
    const q = v => v.sort((p, r) => p - r)[Math.floor(v.length * .985)];
    return (EXT[name] = { rx: q(xs), ry: q(ys) });
  }
  const SCALE = { circuits: .84 };   // الأشكال العريضة تصغر شوي عشان ما تطلع برا الشاشة
  function place(sec) {
    if (!sec) return;
    const half = Math.tan(20 * Math.PI / 180) * camera.position.z;          // نص ارتفاع الشاشة بوحدات المشهد
    if (sec.hero) {                                                            // المخ فوق في النص، والكلام تحته
      const ppu = CH / (2 * half);                                             // كم بكسل في الوحدة
      const top = heroBox ? heroBox.top + 14 : 80, bot = heroBox ? Math.min(heroBox.bottom - (NW ? 14 : 26), H * .82) : H * .6;
      const avail = Math.max(140, bot - top);
      // المخ من فوق (.95) لآخر الجذع (-1.07)، وعرضه وهو يتمايل حوالي 2.5
      const s = Math.min(1.3, avail / (2.02 * ppu), W * .94 / ppu / 2.5);
      target.x = 0; target.s = s; target.y = half - (top + (avail - 2.02 * s * ppu) / 2) / ppu - .95 * s;
    } else if (NW) { target.x = 0; target.y = 1.3; target.s = .66; if (sec.end) { target.y = .2; target.s = .8; } }
    else if (sec.end) { target.x = 0; target.y = 0; target.s = .9; }
    else {
      // الشكل على يسار الكلام. على الشاشات العريضة مكانه وحجمه زي ما هو، وعلى الطويلة (آيباد واقف مثلاً)
      // يصغر ويتوسط المكان الفاضي عشان ما ينقص من طرف الشاشة ولا يدخل في الكلام
      const ppu = CH / (2 * half), halfW = half * camera.aspect, pad = .12;
      const edge = (sec.left - CW / 2) / ppu;   // بداية الكلام من اليسار، بوحدات المشهد
      const { rx, ry } = ext(sec.shape);
      const s = Math.max(.2, Math.min((W < 1000 ? .85 : 1) * (SCALE[sec.shape] || 1), (edge + halfW - 2 * pad) / (2 * rx), (half - pad) / ry));
      const lo = -halfW + pad + s * rx, hi = edge - pad - s * rx;
      target.x = lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, -1.55 * Math.min(1, W / 1300))); target.y = 0; target.s = s;
      return;
    }
    target.s *= SCALE[sec.shape] || 1;
  }
  measure(); place(secs[0]); Object.assign(layout, target);

  /* ---------- السكرول يقود التحوّل من شكل لشكل، والتحوّل نفسه يمشي على مهله ---------- */
  // goal = وين أنت في الصفحة (رقم القسم + نسبة التحوّل للي بعده)، pos = وين التحوّل واصل. pos يلحق goal بهدوء كل إطار.
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const FOLLOW = calm ? 60 : 1.2, JUMP = calm ? .01 : 3;   // سرعة اللحاق، ومدة التحوّل لما تضغط على مادة (بالثواني)
  let cur = -1, shown = { from: 'brain', to: 'brain', mix: 0 }, jump = null, goal = 0, pos = -1;
  function readScroll() {
    const a = scrollY + H * .5;
    let i = 0; while (i < secs.length - 1 && a >= secs[i + 1].top) i++;
    return i + (i === secs.length - 1 ? 0 : smooth(.5, 1, (a - secs[i].top) / secs[i].h));
  }
  function show(p) {
    const i = Math.min(Math.floor(p), secs.length - 1), m = Math.min(1, Math.max(0, p - i));
    const s = secs[i], nxt = secs[Math.min(i + 1, secs.length - 1)];
    if (i !== cur) {
      cur = i;
      aFrom.array.set(SH[s.shape]); aFrom.needsUpdate = true;
      aTo.array.set(SH[nxt.shape]); aTo.needsUpdate = true;
    }
    uniforms.uMix.value = m; shown = { from: s.shape, to: nxt.shape, mix: m };
    place(m > .5 ? nxt : s);
  }
  // من الشكل الظاهر الحين لشكل القسم idx مباشرة (لما تضغط على مادة، أو تنزل مسافة كبيرة مرة وحدة)
  function startJump(idx) {
    const from = shown.mix > .5 ? shown.to : shown.from, to = secs[idx].shape;
    if (from === to) return;
    aFrom.array.set(SH[from]); aFrom.needsUpdate = true;
    aTo.array.set(SH[to]); aTo.needsUpdate = true;
    cur = -1; uniforms.uMix.value = 0; jump = { t: 0, dur: JUMP, from, to, idx };
    place(secs[idx]);
  }
  function endJump() {
    const idx = jump.idx, g = Math.min(Math.floor(goal), secs.length - 1);
    jump = null;
    if (g !== idx && secs[g].shape !== secs[idx].shape) { startJump(g); return; }   // نزلت لمكان ثاني وهو يتحول
    pos = g; show(pos);
  }
  function onScroll() {
    if (!secs.length) return;
    goal = readScroll();
    if (jump) return;
    if (pos < 0) { pos = goal; show(pos); }
    else if (Math.abs(goal - pos) > 1.2) startJump(Math.min(Math.floor(goal), secs.length - 1));
  }
  addEventListener('scroll', onScroll, { passive: true });
  let rz = 0;
  const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { measure(); cur = -1; onScroll(); if (!jump && pos >= 0) show(pos); }); };
  addEventListener('resize', onResize);
  addEventListener('load', onResize);              // الخط والصور تغيّر طول الأقسام
  if (document.fonts) document.fonts.ready.then(onResize);
  onScroll();

  /* ---------- "ينقلني": لما تضغط على مادة، الشكل الحالي يتفكك ويتركّب شكلها ---------- */
  addEventListener('hub-jump', e => {
    const el = e.detail && e.detail.to, idx = secs.findIndex(s => s.el === el);
    if (idx >= 0) startJump(idx);
  });

  /* ---------- المؤشر يبعد النقاط ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, last: 0 };
  const onMove = e => { pointer.tx = e.clientX / CW * 2 - 1; pointer.ty = -(e.clientY / CH * 2 - 1); pointer.on = 1; pointer.last = performance.now(); };
  if (!calm) { addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onMove, { passive: true }); }
  const v3 = new THREE.Vector3(), dir = new THREE.Vector3();

  /* ---------- القطعة المضيئة: تمرّ على القطع وحدة وحدة، وإذا أشّرت على مادة تضوي قطعتها ---------- */
  let hover = -1, cycle = 0, cycleT = 0;
  addEventListener('brain-hi', e => { hover = e.detail ? e.detail.lobe : -1; });
  const tell = n => dispatchEvent(new CustomEvent('brain-cycle', { detail: { lobe: n } }));

  /* ---------- الألوان ---------- */
  const palNow = pal0.map(c => new THREE.Color(c)), palTo = pal0.map(c => new THREE.Color(c));
  skyHooks.push(s => palOf(s).pts.forEach((c, i) => palTo[i].set(c)));

  /* ---------- التركيب أول ما تفتح الصفحة (بس لو أنت فوق عند المخ) ---------- */
  let intro = (!calm && secs[0] && secs[0].hero && scrollY < H * .3) ? 0 : 1.1;
  uniforms.uIntro.value = intro;
  const stopIntro = () => { if (intro < 1.1) { intro = 1.1; uniforms.uIntro.value = intro; } };
  addEventListener('wheel', stopIntro, { passive: true, once: true });
  addEventListener('touchmove', stopIntro, { passive: true, once: true });

  /* ---------- لو الجهاز تعب نخفف: أول شي الدقة، بعدها عدد النقاط ---------- */
  let frames = 0, spent = 0, eased = 0;
  function lighten() {
    eased++;
    if (eased === 1 && PR > 1) { PR = 1; renderer.setPixelRatio(1); uniforms.uPR.value = 1; renderer.setSize(CW, CH, false); }
    else geo.setDrawRange(0, Math.floor(N * (eased >= 3 ? .35 : .55)));
  }

  /* ---------- الرسم ---------- */
  let last = performance.now(), visible = !document.hidden, clock = 0, first = true;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible) return;
    uniforms.uTime.value += calm ? dt * .3 : dt;
    if (intro < 1.1) { intro = Math.min(1.1, intro + dt / 2.6); uniforms.uIntro.value = intro; }
    if (jump) {
      jump.t += dt; const k = Math.min(1, jump.t / jump.dur);
      uniforms.uMix.value = .5 - .5 * Math.cos(Math.PI * k); shown = { from: jump.from, to: jump.to, mix: uniforms.uMix.value };   // منحنى هادي بدون اندفاع بالنص
      if (k >= 1) endJump();
    } else if (pos >= 0 && pos !== goal) {
      pos += (goal - pos) * Math.min(1, dt * FOLLOW);
      if (Math.abs(goal - pos) < 1e-3) pos = goal;
      show(pos);
    }
    // المخ ظاهر قد ايش (عشان الإضاءة والشبكة تختفي وهو يتحول)
    const bv = shown.from === 'brain' ? 1 - shown.mix : shown.to === 'brain' ? shown.mix : 0;
    uniforms.uBrain.value = bv;
    lineU.uA.value = .16 * Math.pow(bv, 3) * smooth(.8, 1.1, intro);
    // القطعة المضيئة
    let hiTo = 0, dimTo = 0;
    if (hover >= 0) { uniforms.uHi.value = hover; hiTo = 1; dimTo = .55; }
    else if (!calm && intro >= 1.1 && bv > .5) {
      cycleT += dt;
      if (cycleT > 2.4) { cycleT = 0; cycle = (cycle + 1) % 6; tell(cycle); }
      uniforms.uHi.value = cycle; hiTo = .5 * Math.sin(Math.min(1, cycleT / 2.4) * Math.PI);
    }
    uniforms.uHiAmt.value += (hiTo - uniforms.uHiAmt.value) * Math.min(1, dt * 6);
    uniforms.uDim.value += (dimTo - uniforms.uDim.value) * Math.min(1, dt * 6);

    for (const k of ['x', 'y', 's']) layout[k] += (target[k] - layout[k]) * Math.min(1, dt * (calm ? 30 : 1.8));   // الشكل ينتقل لمكانه على مهله
    group.position.set(layout.x, layout.y, 0); group.scale.setScalar(layout.s);
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4); pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4);
    if (!calm) clock += dt;
    const rotY = Math.sin(clock * .21) * (.62 - .26 * bv);   // يتمايل يمين ويسار بدل ما يلف كامل، عشان الأشكال المسطحة ما تختفي من الجنب
    group.rotation.set(-pointer.y * .18, rotY + pointer.x * .35, 0);
    if (pointer.last && now - pointer.last > 1600) pointer.on = 0;
    uniforms.uMouseOn.value += (pointer.on - uniforms.uMouseOn.value) * Math.min(1, dt * 3);
    if (pointer.on || uniforms.uMouseOn.value > .01) {
      v3.set(pointer.tx, pointer.ty, .5).unproject(camera); dir.copy(v3).sub(camera.position).normalize();
      v3.copy(camera.position).addScaledVector(dir, -camera.position.z / dir.z);
      group.updateMatrixWorld(); uniforms.uMouse.value.copy(group.worldToLocal(v3));
    }
    for (let i = 0; i < 4; i++) palNow[i].lerp(palTo[i], Math.min(1, dt * 1.5));
    uniforms.uC1.value.copy(palNow[0]); uniforms.uC2.value.copy(palNow[1]); uniforms.uC3.value.copy(palNow[2]); uniforms.uC4.value.copy(palNow[3]);
    lineU.uCol.value.copy(palNow[2]);
    renderer.render(scene, camera);
    if (first) { first = false; document.documentElement.classList.add('gl-ready'); }
    // نقيس السرعة بعد ثانيتين: لو أقل من 40 إطار بالثانية تقريباً نخفف (ثلاث مرات بالكثير)
    if (eased < 3 && uniforms.uTime.value > 2) { frames++; spent += dt; if (frames === 90) { if (spent / frames > 1 / 40) lighten(); frames = 0; spent = 0; } }
  }
  requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
}

try { start(); } catch (e) { console.error(e); if (canvas) canvas.remove(); document.documentElement.classList.add('no-gl'); }
