// sky.js — وين الشمس والقمر الحين فوق الرياض، وألوان السماء حسب ارتفاع الشمس.
// حسابات فلكية تقريبية بدون أي مكتبة: الخطأ دقيقة أو دقيقتين في أوقات الشروق والغروب، وهذا يكفي للمشهد.
// يستخدمه home.js. للمعاينة: لو فيه window.SKY_NOW (دالة ترجع Date) المشهد يمشي على وقتها بدل الوقت الحقيقي.

export const RIYADH = { lat: 24.7136, lon: 46.6753, tz: 'Asia/Riyadh' };

const D = Math.PI / 180;
const sin = x => Math.sin(x * D), cos = x => Math.cos(x * D);
const norm = x => ((x % 360) + 360) % 360;
const days = date => date.getTime() / 864e5 - 10957.5;          // أيام من J2000.0

function sunEcl(n) {
  const L = norm(280.460 + 0.9856474 * n), g = norm(357.528 + 0.9856003 * n);
  return norm(L + 1.915 * sin(g) + 0.020 * sin(2 * g));
}
function moonEcl(n) {
  const T = n / 36525;
  const lon = 218.32 + 481267.881 * T
    + 6.29 * sin(135.0 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T)
    + 0.66 * sin(235.7 + 890534.22 * T) + 0.21 * sin(269.9 + 954397.74 * T)
    - 0.19 * sin(357.5 + 35999.05 * T) - 0.11 * sin(186.5 + 966404.03 * T);
  const lat = 5.13 * sin(93.3 + 483202.02 * T) + 0.28 * sin(228.2 + 960400.89 * T)
    - 0.28 * sin(318.3 + 6003.15 * T) - 0.17 * sin(217.6 - 407332.21 * T);
  const par = 0.9508 + 0.0518 * cos(135.0 + 477198.87 * T) + 0.0095 * cos(259.3 - 413335.36 * T)
    + 0.0078 * cos(235.7 + 890534.22 * T) + 0.0028 * cos(269.9 + 954397.74 * T);
  return { lon: norm(lon), lat, par };
}
// من إحداثيات دائرة البروج إلى ارتفاع وسمت (السمت من الشمال مع عقارب الساعة)
function horizon(n, lon, lat, place) {
  const e = 23.439 - 4e-7 * n;
  const ra = Math.atan2(sin(lon) * cos(e) - Math.tan(lat * D) * sin(e), cos(lon)) / D;
  const dec = Math.asin(sin(lat) * cos(e) + cos(lat) * sin(e) * sin(lon)) / D;
  const H = norm(280.46061837 + 360.98564736629 * n + place.lon - ra);
  const alt = Math.asin(sin(place.lat) * sin(dec) + cos(place.lat) * cos(dec) * cos(H)) / D;
  const az = norm(Math.atan2(-sin(H) * cos(dec), sin(dec) * cos(place.lat) - cos(dec) * sin(place.lat) * cos(H)) / D);
  return { alt, az };
}

export function sunAt(date, place = RIYADH) {
  const n = days(date);
  return horizon(n, sunEcl(n), 0, place);
}
export function moonAt(date, place = RIYADH) {
  const n = days(date), m = moonEcl(n), s = sunEcl(n);
  const h = horizon(n, m.lon, m.lat, place);
  h.alt -= m.par * cos(h.alt);                                    // اختلاف المنظر: القمر قريب
  const el = Math.acos(cos(m.lat) * cos(m.lon - s)) / D;           // البعد الزاوي عن الشمس
  h.illum = (1 - cos(el)) / 2;                                     // نسبة الجزء المضيء
  h.waxing = norm(m.lon - s) < 180;                                // يكبر (أول الشهر) ولا يصغر
  return h;
}

// أول شروق أو غروب بعد الوقت المعطى (الشمس تقطع -0.833°)
export function nextSunEvent(date, place = RIYADH) {
  const H0 = -0.833, step = 10 * 60e3;
  let t = date.getTime(), a = sunAt(date, place).alt - H0;
  for (let i = 0; i < 6 * 30; i++) {
    const t2 = t + step, b = sunAt(new Date(t2), place).alt - H0;
    if ((a < 0) !== (b < 0)) {
      let lo = t, hi = t2;
      for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if ((sunAt(new Date(m), place).alt - H0 < 0) === (a < 0)) lo = m; else hi = m; }
      return { type: a < 0 ? 'rise' : 'set', at: new Date((lo + hi) / 2) };
    }
    t = t2; a = b;
  }
  return null;
}

// ---------------------------------------------------------------- الألوان حسب ارتفاع الشمس
// السماء والنجوم تطلع كما هي (بدون تحويل)، والباقي يتحول لمساحة الألوان الخطية في home.js.
const K = [
  // h: ارتفاع الشمس · top/hor: أعلى السماء والأفق · band: وهج الأفق · glow/ga: وهج جهة الشمس وقوته
  // fog/fd: الضباب وكثافته · wat/far: البحيرة قريب وبعيد · hs/hg/hi: ضوء السماء والأرض وقوته
  // kc/ki: الضوء الرئيسي (قمر بالليل، شمس بالنهار) · stars/fly/gm: النجوم واليراعات وتوهج النباتات
  // halo: هالة النجمة · wash: تغميق خلف النص · exp: التعريض
  { h: -18, top: '#020305', hor: '#0b111c', band: '#0d0f1a', glow: '#141d38', ga: 0,   fog: '#070910', fd: .011,  wat: '#121f2d', far: '#303848', hs: '#5c6c8e', hg: '#1a2234', hi: .6,  kc: '#c4d2ff', ki: 1.7, stars: 1,   fly: 1,   gm: 1,   halo: '#9fb4ff', wash: 0,   exp: 1.05 },
  { h: -11, top: '#03060f', hor: '#121c36', band: '#141a30', glow: '#3a3f73', ga: .35, fog: '#0b0f1c', fd: .011,  wat: '#15233a', far: '#384464', hs: '#5f6f94', hg: '#1c2338', hi: .65, kc: '#c4d2ff', ki: 1.6, stars: .8,  fly: 1,   gm: 1,   halo: '#a4b6ff', wash: .1,  exp: 1.05 },
  { h: -6,  top: '#0a1432', hor: '#2f3f78', band: '#2a3466', glow: '#b06a86', ga: .75, fog: '#1d2546', fd: .0105, wat: '#1d2d52', far: '#56608f', hs: '#7a7fb0', hg: '#262640', hi: .75, kc: '#d6c8ff', ki: 1.5, stars: .35, fly: .9,  gm: .95, halo: '#c4b4ff', wash: .3,  exp: 1.05 },
  { h: -2,  top: '#16265a', hor: '#5f5a8e', band: '#4a3c5c', glow: '#ff8a56', ga: 1,   fog: '#3a3558', fd: .01,   wat: '#283a66', far: '#8a7698', hs: '#a08cc0', hg: '#2c2840', hi: .85, kc: '#ffb48a', ki: 1.6, stars: .08, fly: .75, gm: .85, halo: '#ffc49a', wash: .45, exp: 1.04 },
  { h: 2,   top: '#24407e', hor: '#b98a8e', band: '#5a4038', glow: '#ffa45e', ga: 1,   fog: '#6c6a86', fd: .009,  wat: '#304a78', far: '#b89a9c', hs: '#c4a4b8', hg: '#33303c', hi: 1,   kc: '#ffb070', ki: 2.1, stars: 0,   fly: .5,  gm: .7,  halo: '#ffd0a0', wash: .55, exp: 1.02 },
  { h: 7,   top: '#2f5ea6', hor: '#d7b49a', band: '#4a4038', glow: '#ffcd8c', ga: .8,  fog: '#8e98ae', fd: .008,  wat: '#2f5684', far: '#b6b4bc', hs: '#b8c4dc', hg: '#3a3a36', hi: 1.15, kc: '#ffd2a0', ki: 2.4, stars: 0,  fly: .3,  gm: .55, halo: '#ffe2bc', wash: .62, exp: 1.0 },
  { h: 16,  top: '#2d68b4', hor: '#a9c8e4', band: '#38404a', glow: '#fff1d6', ga: .5,  fog: '#9db6d0', fd: .007,  wat: '#2a5c8a', far: '#9ab8d4', hs: '#bcd6f4', hg: '#3d4436', hi: 1.3, kc: '#fff0dc', ki: 2.6, stars: 0,   fly: .18, gm: .45, halo: '#eef4ff', wash: .68, exp: 1.0 },
  { h: 35,  top: '#2a62ae', hor: '#b4d2ec', band: '#343c46', glow: '#ffffff', ga: .35, fog: '#a8c2dc', fd: .0065, wat: '#28598a', far: '#a4c0dc', hs: '#c4dcf8', hg: '#404636', hi: 1.35, kc: '#fff6ea', ki: 2.7, stars: 0,  fly: .15, gm: .4,  halo: '#ffffff', wash: .7,  exp: 1.0 }
];
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const KEYS = K.map(k => Object.fromEntries(Object.entries(k).map(([n, v]) => [n, typeof v === 'string' ? hex(v) : v])));

export function palette(h) {
  let i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  let f = (h - a.h) / (b.h - a.h); f = Math.min(1, Math.max(0, f)); f = f * f * (3 - 2 * f);
  const out = {};
  for (const n in a) out[n] = Array.isArray(a[n]) ? a[n].map((v, j) => v + (b[n][j] - v) * f) : a[n] + (b[n] - a[n]) * f;
  return out;
}

export function phaseOf(sun) {
  const morning = sun.az < 180;
  if (sun.alt < -12) return 'night';
  if (sun.alt < -4) return morning ? 'dawn' : 'dusk';
  if (sun.alt < 8) return morning ? 'sunrise' : 'sunset';
  return 'day';
}
export const PHASE_AR = { night: 'ليل', dawn: 'فجر', sunrise: 'شروق', day: 'نهار', sunset: 'غروب', dusk: 'شفق' };

// "6:27 ص" بتوقيت الرياض
export function clockAr(date) {
  let h, m;
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: RIYADH.tz, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    h = +p.find(x => x.type === 'hour').value; m = p.find(x => x.type === 'minute').value;
  } catch (e) { const d = new Date(date.getTime() + 3 * 3600e3); h = d.getUTCHours(); m = String(d.getUTCMinutes()).padStart(2, '0'); }
  return `${h % 12 || 12}:${m} ${h < 12 ? 'ص' : 'م'}`;
}

// كل اللي يحتاجه المشهد في لحظة وحدة
export function skyAt(date) {
  const sun = sunAt(date), moon = moonAt(date), ev = nextSunEvent(date);
  const phase = phaseOf(sun);
  const label = `${PHASE_AR[phase]}` + (ev ? ` · ${ev.type === 'rise' ? 'تطلع الشمس' : 'تغيب الشمس'} ${clockAr(ev.at)}` : '');
  return { date, sun, moon, phase, label, next: ev, pal: palette(sun.alt) };
}
