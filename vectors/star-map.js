// star-map.js — كوكبة المادة: المحاضرات نجوم، والخط من نجمة لنجمة يعني "تحتاجها قبلها".
// محاضرة جديدة؟ ضف سطر في STARS: الرقم: [x, y, الاسم القصير تحت النجمة, سطر يشرحها, [المحاضرات اللي قبلها]]. العنوان ينقرأ من القائمة نفسها.
// النجوم الخضراء والحلقة حولها من track.js (تقدمك المحفوظ على جهازك بس).
(function () {
'use strict';
const STARS = {
  1: [318, 48, 'المماسات', 'المنحنى كدالة متجهة، والمتجه اللي يلمسه.', []],
  2: [288, 140, 'الانحناء', 'كم مشيت على المنحنى، وقد إيش ينعطف.', [1]],
  3: [186, 58, 'الانحدار', 'اتجاه أسرع زيادة للدالة، والمشتقة في أي اتجاه.', []],
  4: [180, 172, 'div · curl', 'هل المجال يطلع من النقطة، أو يلف حولها.', [3]],
  5: [58, 48, 'المستطيلات', 'الحجم تحت سطح فوق مستطيل.', []],
  6: [74, 145, 'Type I · II', 'لما تكون حدود المنطقة منحنيات.', [5]],
  7: [36, 240, 'الثلاثي', 'نجمع مكعبات صغيرة داخل مجسم.', [6]],
  8: [96, 304, 'تغيير المتغيرات', 'نحوّل منطقة صعبة لمنطقة سهلة، والجاكوبيان يعدّل المساحة.', [6]],
  9: [312, 232, 'التكامل الخطي', 'نجمع قيمة الدالة على طول منحنى.', [2]],
  10: [240, 288, 'الشغل', 'الشغل اللي يسويه المجال وأنت تمشي على المسار.', [9]],
  11: [178, 376, 'قرين', 'اللف على الحدود يساوي التكامل على المنطقة.', [10, 6]],
  12: [318, 376, 'فورير', 'أي دالة دورية تنكتب بأمواج sin و cos.', []]
};
const host = document.getElementById('star-map'), list = document.querySelector('.list'); if (!host || !list) return;
const ids = Object.keys(STARS).map(Number).filter(n => list.querySelector(`a[href="lecture${n}.html"]`));
const title = n => list.querySelector(`a[href="lecture${n}.html"] b`).textContent;

/* ---------- تقدمك من track.js ---------- */
const prog = {}; let latest = 0, lt = 0;
try { const d = JSON.parse(localStorage.getItem('lec-progress-v1')); if (d && d.pages) for (const n of ids) { const e = d.pages[new URL(`lecture${n}.html`, location.href).pathname]; if (e) { prog[n] = Math.min(1, e.max || 0); if (e.t > lt && prog[n] < .95) { lt = e.t; latest = n; } } } } catch (e) {}
const done = n => (prog[n] || 0) >= .95, count = ids.filter(done).length;

/* ---------- الرسم ---------- */
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
let h = '<defs><radialGradient id="sm-h"><stop offset="0" stop-color="#cfd9ff" stop-opacity=".9"/><stop offset=".35" stop-color="#8fa8ff" stop-opacity=".35"/><stop offset="1" stop-color="#8fa8ff" stop-opacity="0"/></radialGradient></defs>';
for (let i = 0; i < 110; i++) { const x = rnd() * 360, y = rnd() * 430, r = .4 + rnd() * .9, o = .25 + rnd() * .5, d = rnd() * 3.5; h += `<circle${i % 3 ? '' : ` class="sm-tw" style="animation-delay:-${d.toFixed(1)}s"`} cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#dfe5ff" opacity="${o.toFixed(2)}"/>`; }
for (const n of ids) for (const a of STARS[n][4]) { const [x, y] = STARS[a], [u, v] = STARS[n]; h += `<path class="sm-l" data-to="${n}" d="M${x} ${y}Q${(x + u) / 2 + (v - y) * .08} ${(y + v) / 2 - (u - x) * .08} ${u} ${v}"/>`; }
for (const n of ids) {
  const [x, y, s] = STARS[n], p = prog[n] || 0, C = 2 * Math.PI * 15;
  h += `<g class="sm-n${done(n) ? ' done' : ''}" data-n="${n}" tabindex="0" role="button" aria-label="المحاضرة ${n}: ${title(n)}"><circle cx="${x}" cy="${y}" r="27" fill="transparent"/><circle class="halo" cx="${x}" cy="${y}" r="28" fill="url(#sm-h)"/>${p > .03 ? `<circle class="ring" cx="${x}" cy="${y}" r="15" stroke-dasharray="${(C * (done(n) ? 1 : p)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${x} ${y})"/>` : ''}<circle class="core" cx="${x}" cy="${y}" r="11"/><text class="no en-name" x="${x}" y="${y + 4.2}">${n}</text><text class="lb${/[a-z]/i.test(s) ? ' en-name' : ''}" x="${x}" y="${y + 33}">${s}</text></g>`;
}
host.innerHTML = `<div class="sm-tabs" role="group" aria-label="طريقة العرض"><button type="button" data-v="map">الكوكبة</button><button type="button" data-v="list">القائمة</button></div><div class="sm"><svg viewBox="0 0 360 430" role="group" aria-label="خريطة المحاضرات">${h}</svg><div class="sm-info" aria-live="polite"></div></div>`;
const svg = host.querySelector('svg'), info = host.querySelector('.sm-info'), tabs = [...host.querySelectorAll('.sm-tabs button')];

/* ---------- اختيار نجمة ---------- */
const names = a => a.map(n => `${title(n)} (${n})`).join('، ');
function pick(n) {
  const anc = new Set(), up = k => STARS[k][4].forEach(a => { anc.add(a); up(a); }); up(n);
  svg.querySelectorAll('.sm-n').forEach(e => { const k = +e.dataset.n; e.classList.toggle('sel', k === n); e.classList.toggle('anc', anc.has(k)); e.classList.toggle('dim', k !== n && !anc.has(k)); });
  svg.querySelectorAll('.sm-l').forEach(e => { const k = +e.dataset.to; e.classList.toggle('lit', k === n || anc.has(k)); });
  const before = [...anc].sort((a, b) => a - b), after = ids.filter(k => STARS[k][4].includes(n)), p = prog[n] || 0, part = p > .03 && !done(n);
  info.innerHTML = `<h2>${title(n)}</h2><p>${STARS[n][3]}</p><p><b>قبلها:</b> ${before.length ? names(before) : 'ولا شي، تقدر تبدأ فيها.'}</p>${after.length ? `<p><b>تفتح لك:</b> ${names(after)}</p>` : ''}
    <a class="sm-go" href="lecture${n}.html${part ? '#resume' : ''}">${part ? `كمّل المحاضرة ${n}` : done(n) ? `راجع المحاضرة ${n}` : `افتح المحاضرة ${n}`}</a>
    <p class="sm-count">${count === ids.length ? 'خلصت كل النجوم، كفو!' : count ? `خلصت ${count} من ${ids.length}، والنجوم الخضراء هي اللي خلصتها.` : 'كل محاضرة تخلصها تصير نجمتها خضراء.'}</p>`;
}
svg.addEventListener('click', e => { const g = e.target.closest('.sm-n'); if (g) pick(+g.dataset.n); });
svg.addEventListener('keydown', e => { const g = e.target.closest('.sm-n'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+g.dataset.n); } });

/* ---------- كوكبة أو قائمة (ينحفظ اختيارك) ---------- */
function view(v) {
  document.body.classList.toggle('map-view', v === 'map'); host.querySelector('.sm').hidden = v !== 'map'; host.querySelector('.sm').style.display = v === 'map' ? '' : 'none';
  tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
}
tabs.forEach(b => b.addEventListener('click', () => { view(b.dataset.v); try { localStorage.setItem('vec-view', b.dataset.v); } catch (e) {} }));
let v0 = 'map'; try { v0 = localStorage.getItem('vec-view') === 'list' ? 'list' : 'map'; } catch (e) {}
host.hidden = false; view(v0); pick(latest || ids.find(n => !done(n)) || 1);
})();
