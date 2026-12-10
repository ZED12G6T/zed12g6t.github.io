/* =====================================================================
   home.js — خلفية الصفحة الرئيسية: آلاف النقاط تتجمع مخ، ومع النزول تتحول لرمز كل مادة،
   وبعدها مجرة للمرصد وكرة هادية في النهاية. ألوانها تمشي مع وقت الرياض الحقيقي (sky.js).
   كل قسم في الصفحة عليه data-shape يقول وش الشكل: brain, vectors, em, circuits, ethics, econ, report, galaxy, sphere.
   لو المتصفح ما يدعم WebGL، الصفحة تشتغل عادي بخلفية سودا بدون النقاط.
   ===================================================================== */
import * as THREE from 'three';
import { skyAt } from './sky.js';

const TAU = Math.PI * 2;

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

  // 0) مخ
  const brain = build([
    [.84, () => {
      for (;;) {
        const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u);
        const dx = s * Math.cos(a), dy = u, dz = s * Math.sin(a), side = dz >= 0 ? 1 : -1;
        let x = dx * 1.05, y = dy * .8, z = dz * .56;
        if (y < -.28) y = -.28 + (y + .28) * .5;
        y += x * .07;
        const n = vnoise(x * 3.3 + side * 7, y * 3.3, z * 3.3) * .62 + vnoise(x * 6.6, y * 6.6 + 3, z * 6.6 + side * 5) * .38;
        const ridge = 1 - Math.abs(2 * n - 1);
        if (r() > Math.pow(ridge, 2.4) * 1.1) continue;
        const k = 1 + .06 * (ridge - .5);
        return [x * k, y * k + .1, (z + side * .05) * k];
      }
    }],
    [.08, () => { for (;;) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); if (r() < Math.pow(Math.abs(Math.sin(u * 13)), 3)) return [-.62 + s * Math.cos(a) * .34, -.46 + u * .2, s * Math.sin(a) * .5]; } }],
    [.04, () => { const t = r(), a = r() * TAU, rad = .1 * (1 - .3 * t); return [-.28 - t * .12 + Math.cos(a) * rad * .8, -.4 - t * .66, Math.sin(a) * rad]; }],
    [.04, dust(1.9)]
  ]);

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

  return { brain, vectors, em, circuits, ethics, econ, report, galaxy, sphere };
}

// ---------- ألوان حسب وقت اليوم ----------
const PALS = {
  night:   ['#f5c542', '#8b5cf6', '#c8b6ff', '#4f7cff'],
  dawn:    ['#ffb38a', '#ff6fae', '#ffd9c7', '#a98bff'],
  sunrise: ['#ffcf70', '#ff8a5c', '#ffe2b8', '#c79bff'],
  day:     ['#ffd166', '#5cc8ff', '#e8f4ff', '#9b87f5'],
  sunset:  ['#ffb347', '#ff4d8d', '#ffcf9e', '#8b5cf6'],
  dusk:    ['#ff8fb1', '#7c5cff', '#f3c6ff', '#3d6bff']
};

const VERT = `
uniform float uMix, uTime, uSize, uPR, uMouseOn;
uniform vec3 uMouse, uC1, uC2, uC3, uC4;
attribute vec3 aFrom; attribute vec3 aTo; attribute float aRnd; attribute float aKind;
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
  p += vec3(sin(uTime * .9 + aRnd * 40.), cos(uTime * .7 + aRnd * 25.), sin(uTime * .8 + aRnd * 61.)) * .01;
  vec3 dm = p - uMouse; float dd = length(dm);
  p += normalize(dm + vec3(.0001)) * smoothstep(.6, 0., dd) * .3 * uMouseOn;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float sz = uSize * (aKind > .5 ? 1.75 : 1.) * (.5 + aRnd * .8);
  gl_PointSize = sz * uPR / -mv.z;
  float t = clamp(p.y * .3 + .5 + (aRnd - .5) * .85, 0., 1.);
  vec3 c = t < .33 ? mix(uC1, uC2, t / .33) : (t < .66 ? mix(uC2, uC3, (t - .33) / .33) : mix(uC3, uC4, (t - .66) / .34));
  vCol = c;
  vAlpha = (.26 + .44 * aRnd) * (1. - .3 * b) * (aKind > .5 ? 1.25 : 1.);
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

// نص الأزرار فوق لون الوقت: أبيض على الألوان الغامقة، وغامق على الفاتحة
const ON_ACC = { night: '#fff', dusk: '#fff', sunset: '#fff', dawn: '#1a0610', sunrise: '#1f0c02', day: '#04131d' };

/* ---------------- السماء: الألوان تمشي مع وقت الرياض ---------------- */
// المعاينة تقدر تحط window.SKY_NOW (دالة ترجع Date) وترسل حدث sky-preview لما يتغير الوقت.
const skyNow = () => (typeof window.SKY_NOW === 'function' ? window.SKY_NOW() : new Date());
const skyHooks = [];
let SKY = skyAt(skyNow());
function paintPage(s) {
  const p = PALS[s.phase] || PALS.night, st = document.documentElement.style;
  st.setProperty('--acc', p[1]); st.setProperty('--acc2', p[0]); st.setProperty('--on-acc', ON_ACC[s.phase] || '#fff');
  const chip = document.querySelector('.sky-chip');
  if (chip) { chip.dataset.phase = s.phase; const t = chip.querySelector('.t'); if (t) t.textContent = s.label; }
}
function refreshSky() { SKY = skyAt(skyNow()); paintPage(SKY); for (const f of skyHooks) f(SKY); }
paintPage(SKY);
setInterval(refreshSky, 30000);
addEventListener('sky-preview', refreshSky);

/* ---------------- النقاط ---------------- */
const canvas = document.querySelector('.cv');
const narrow = () => innerWidth <= 760;
const phone = narrow() || matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { canvas.remove(); document.documentElement.classList.add('no-gl'); return; }   // بدون WebGL: الصفحة تكمل بخلفية سودا

  const N = phone ? 6500 : 13000;
  const SH = makeShapes(N);
  let PR = Math.min(window.devicePixelRatio || 1, phone ? 1.6 : 1.75);
  renderer.setPixelRatio(PR);
  renderer.setClearColor(0x050507, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 60);

  const geo = new THREE.BufferGeometry();
  const rnd = new Float32Array(N), kind = new Float32Array(N);
  const r = rng(11);
  for (let i = 0; i < N; i++) { rnd[i] = r(); kind[i] = r() < .22 ? 1 : 0; }
  const aFrom = new THREE.BufferAttribute(SH.brain.slice(), 3), aTo = new THREE.BufferAttribute(SH.brain.slice(), 3);
  geo.setAttribute('position', aFrom);
  geo.setAttribute('aFrom', aFrom);
  geo.setAttribute('aTo', aTo);
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const pal0 = PALS[SKY.phase] || PALS.night;
  const uniforms = {
    uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: phone ? 50 : 54 }, uPR: { value: PR },
    uMouse: { value: new THREE.Vector3(9, 9, 9) }, uMouseOn: { value: 0 },
    uC1: { value: new THREE.Color(pal0[0]) }, uC2: { value: new THREE.Color(pal0[1]) }, uC3: { value: new THREE.Color(pal0[2]) }, uC4: { value: new THREE.Color(pal0[3]) }
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const group = new THREE.Group(); group.add(pts); scene.add(group);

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
  let W = 0, H = 0, secs = [];
  const layout = { x: 0, y: 0, s: 1 }, target = { x: 0, y: 0, s: 1 };
  function measure() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.position.set(0, 0, narrow() ? 6.4 : 5.4); camera.updateProjectionMatrix();
    secs = [...document.querySelectorAll('main .sec')].map(s => ({
      top: s.getBoundingClientRect().top + scrollY, h: s.offsetHeight,
      shape: SH[s.dataset.shape] ? s.dataset.shape : 'sphere', hero: s.classList.contains('hero'), end: s.classList.contains('outro')
    }));
  }
  const SCALE = { circuits: .84 };   // الأشكال العريضة تصغر شوي عشان ما تطلع برا الشاشة
  function place(sec) {   // بالكمبيوتر المجسم يسار والكلام يمين، وبالجوال المجسم فوق
    if (!sec) return;
    if (W > 760) { target.x = -1.55 * Math.min(1, W / 1300); target.y = 0; target.s = W < 1000 ? .85 : 1; if (sec.end) { target.x = 0; target.s = .9; } }
    else { target.x = 0; target.y = sec.hero ? 1.15 : 1.3; target.s = .66; if (sec.end) { target.y = .2; target.s = .8; } }
    target.s *= SCALE[sec.shape] || 1;
  }
  measure(); place(secs[0]); Object.assign(layout, target);

  /* ---------- السكرول يقود التحوّل من شكل لشكل ---------- */
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let cur = -1;
  function onScroll() {
    if (!secs.length) return;
    const a = scrollY + H * .5;
    let i = 0; while (i < secs.length - 1 && a >= secs[i + 1].top) i++;
    const s = secs[i], nxt = secs[Math.min(i + 1, secs.length - 1)];
    const m = i === secs.length - 1 ? 0 : smooth(.58, 1, (a - s.top) / s.h);
    if (i !== cur) {
      cur = i;
      aFrom.array.set(SH[s.shape]); aFrom.needsUpdate = true;
      aTo.array.set(SH[nxt.shape]); aTo.needsUpdate = true;
    }
    uniforms.uMix.value = m;
    place(m > .5 ? nxt : s);
  }
  addEventListener('scroll', onScroll, { passive: true });
  let rz = 0;
  const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { measure(); cur = -1; onScroll(); }); };
  addEventListener('resize', onResize);
  addEventListener('load', onResize);              // الخط والصور تغيّر طول الأقسام
  if (document.fonts) document.fonts.ready.then(onResize);
  onScroll();

  /* ---------- المؤشر يبعد النقاط ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, last: 0 };
  const onMove = e => { pointer.tx = e.clientX / W * 2 - 1; pointer.ty = -(e.clientY / H * 2 - 1); pointer.on = 1; pointer.last = performance.now(); };
  if (!calm) { addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onMove, { passive: true }); }
  const v3 = new THREE.Vector3(), dir = new THREE.Vector3();

  /* ---------- الألوان ---------- */
  const palNow = pal0.map(c => new THREE.Color(c)), palTo = pal0.map(c => new THREE.Color(c));
  skyHooks.push(s => (PALS[s.phase] || PALS.night).forEach((c, i) => palTo[i].set(c)));

  /* ---------- لو الجهاز تعب نخفف: أول شي الدقة، بعدها عدد النقاط ---------- */
  let frames = 0, spent = 0, eased = 0;
  function ease() {
    eased++;
    if (eased === 1 && PR > 1) { PR = 1; renderer.setPixelRatio(1); uniforms.uPR.value = 1; renderer.setSize(W, H, false); }
    else geo.setDrawRange(0, Math.floor(N * (eased >= 3 ? .35 : .55)));
  }

  /* ---------- الرسم ---------- */
  let last = performance.now(), visible = !document.hidden, rotY = 0, clock = 0, first = true;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible) return;
    uniforms.uTime.value += calm ? dt * .3 : dt;
    for (const k of ['x', 'y', 's']) layout[k] += (target[k] - layout[k]) * Math.min(1, dt * 3);
    group.position.set(layout.x, layout.y, 0); group.scale.setScalar(layout.s);
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4); pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4);
    if (!calm) clock += dt;
    rotY = Math.sin(clock * .21) * .62;   // يتمايل يمين ويسار بدل ما يلف كامل، عشان الأشكال المسطحة (المجرة والأوراق) ما تختفي من الجنب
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
    renderer.render(scene, camera);
    if (first) { first = false; document.documentElement.classList.add('gl-ready'); }
    // نقيس السرعة بعد أول ثانية: لو أقل من 40 إطار بالثانية تقريباً نخفف (ثلاث مرات بالكثير)
    if (eased < 3 && uniforms.uTime.value > 1) { frames++; spent += dt; if (frames === 90) { if (spent / frames > 1 / 40) ease(); frames = 0; spent = 0; } }
  }
  requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
}

try { start(); } catch (e) { console.error(e); if (canvas) canvas.remove(); document.documentElement.classList.add('no-gl'); }
