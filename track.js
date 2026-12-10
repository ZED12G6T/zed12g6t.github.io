/* =====================================================================
   track.js — يحفظ وين وقفت في المحاضرة، عشان الصفحة الرئيسية ترجعك لنفس المكان.
   يحمّله lecture.js لكل صفحات المحاضرات (والمحاضرة 7 في المتجهات تحمّله بنفسها).
   كل شي ينحفظ في localStorage على جهازك بس، ما يطلع لأي مكان.
   الرابط اللي ينتهي بـ #resume يرجعك لآخر قسم كنت فيه، بعد ما تخلص المعادلات والخطوط.
   ===================================================================== */
(function () {
  'use strict';
  const KEY = 'lec-progress-v1', MAX = 80;
  let store;
  try { store = window.localStorage; store.getItem(KEY); } catch (e) { return; }   // التخزين مقفل: نطلع بهدوء

  const root = document.documentElement;
  const path = (() => { let p = location.pathname; if (!/\.html?$/.test(p) && !p.endsWith('/')) p += '.html'; return p; })();
  const read = () => { try { const d = JSON.parse(store.getItem(KEY)); if (d && d.pages) return d; } catch (e) {} return { v: 1, pages: {} }; };
  function write(d) {
    const keys = Object.keys(d.pages);
    if (keys.length > MAX) keys.sort((a, b) => d.pages[b].t - d.pages[a].t).slice(MAX).forEach(k => delete d.pages[k]);
    try { store.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }

  /* ---------- وين أنا الحين؟ ---------- */
  const clean = s => (s || '').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '').trim();
  const sections = () => [...document.querySelectorAll('main section[id]')].filter(s => s.offsetHeight > 0);
  const topOf = el => el.getBoundingClientRect().top + scrollY;
  function nameOf(sec) {   // اسم القسم بالعربي: من زر الفهرس، وإلا من عنوان القسم
    let el = null;
    try { el = document.querySelector(`#pills a[href="#${CSS.escape(sec.id)}"]`); } catch (e) {}
    el = el || sec.querySelector('h2, h1');
    if (!el) return '';
    const ar = el.querySelector('[lang="ar"]');
    return clean((ar || el).textContent).slice(0, 60);
  }
  function where() {
    const line = scrollY + innerHeight * .3, h = document.documentElement;
    const pct = Math.min(1, Math.max(0, scrollY / Math.max(1, h.scrollHeight - innerHeight)));
    let cur = null;
    for (const s of sections()) { if (topOf(s) <= line) cur = s; else break; }
    if (!cur) return { sec: '', name: '', within: 0, pct };
    return { sec: cur.id, name: nameOf(cur), within: Math.min(1, Math.max(0, (line - topOf(cur)) / Math.max(1, cur.offsetHeight))), pct };
  }

  /* ---------- الحفظ: مرة كل ثانية بالكثير، ولما تطلع من الصفحة ---------- */
  let armed = false, last = 0, timer = 0;
  function save() {
    clearTimeout(timer); timer = 0; last = Date.now();
    const d = read(), old = d.pages[path] || {}, w = where();
    d.pages[path] = {
      title: root.dataset.titleAr || document.title, sec: w.sec, secName: w.name,
      within: +w.within.toFixed(3), pct: +w.pct.toFixed(3), max: +Math.max(old.max || 0, w.pct).toFixed(3), t: Date.now()
    };
    write(d);
  }
  function soon() { if (armed && !timer) timer = setTimeout(save, Math.max(0, 1000 - (Date.now() - last))); }
  function arm() { if (armed) return; armed = true; save(); }
  addEventListener('scroll', () => { if (!armed && !restoring) arm(); else soon(); }, { passive: true });
  addEventListener('pagehide', () => { if (armed) save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && armed) save(); });

  /* ---------- الرجوع لنفس المكان (#resume) ---------- */
  let restoring = location.hash === '#resume', touched = false;
  const stop = () => { touched = true; };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => addEventListener(t, stop, { passive: true, once: true }));

  const wait = ms => new Promise(r => setTimeout(r, ms));
  function mathDone() {   // ننتظر MathJax يخلص، لأن المعادلات تغيّر طول الصفحة
    if (!document.querySelector('script[src*="mathjax"]')) return Promise.resolve();
    return new Promise(res => {
      const t0 = Date.now();
      (function poll() {
        const MJ = window.MathJax;
        if (MJ && MJ.startup && MJ.startup.promise) return MJ.startup.promise.then(res, res);
        if (Date.now() - t0 > 6000) return res();
        setTimeout(poll, 100);
      })();
    });
  }
  function jump(e) {
    const sec = e.sec && document.getElementById(e.sec);
    const y = sec ? topOf(sec) + e.within * sec.offsetHeight - innerHeight * .3
                  : e.pct * (document.documentElement.scrollHeight - innerHeight);
    scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }
  function toast(text) {
    const t = document.createElement('div');
    t.textContent = text; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;top:72px;left:50%;transform:translate(-50%,-6px);z-index:9999;padding:8px 16px;border-radius:999px;' +
      'background:rgba(12,14,21,.92);color:#f4f2ec;font-size:.9rem;border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 30px rgba(0,0,0,.35);' +
      'opacity:0;transition:opacity .3s,transform .3s;pointer-events:none;max-width:90vw;text-align:center';
    document.body.append(t);
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translate(-50%,0)'; });
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, 2600);
  }
  async function resume() {
    history.replaceState(null, '', location.pathname + location.search);   // نشيل #resume من الرابط
    const e = read().pages[path];
    if (e && (e.sec || e.pct > .02)) {
      await Promise.race([Promise.all([mathDone(), document.fonts ? document.fonts.ready : null]), wait(6500)]);
      if (!touched) {
        jump(e);
        toast(e.secName ? `كمّل من «${e.secName}»` : 'كمّل من حيث وقفت');
        // الصور ممكن تغيّر الطول بعد التحميل: نعدّل مرة ثانية لو ما لمست الصفحة
        const again = () => { if (!touched) jump(e); };
        if (document.readyState === 'complete') setTimeout(again, 600); else addEventListener('load', () => setTimeout(again, 100), { once: true });
      }
    }
    setTimeout(() => { restoring = false; arm(); }, 1200);
  }

  function init() {
    if (restoring) resume();
    else setTimeout(arm, 4000);   // فتحتها وجلست 4 ثواني أو نزلت: تنحسب
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
