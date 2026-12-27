/* =====================================================================
   lecture.js — محرك صفحات ملخص المحاضرات (مشترك لكل المحاضرات)
   يُحمَّل في <head> قبل MathJax. صفحة المحاضرة فيها المحتوى بس،
   وهذا الملف يبني الباقي: الشريط العلوي، الفهرس، أزرار الحل خطوة بخطوة،
   التحقق من الإجابات، الاختبار، البطاقات، المختبر، الثيم واللغة.
   ===================================================================== */
(function () {
  'use strict';
  const root = document.documentElement;

  /* ---------- 1) الثيم واللغة قبل الرسم (بدون وميض) ---------- */
  try {
    const th = localStorage.getItem('lec-theme');
    if (th === 'light' || th === 'dark') root.setAttribute('data-theme', th);
    if (localStorage.getItem('lec-lang') === 'en' && !root.hasAttribute('data-ar-only')) { root.lang = 'en'; root.dir = 'ltr'; }
  } catch (e) {}

  /* ---------- حفظ مكانك في المحاضرة، عشان الصفحة الرئيسية ترجعك له (track.js) ---------- */
  try {
    const s = document.createElement('script');
    s.src = new URL('track.js?v=1', document.currentScript.src).href;
    document.head.appendChild(s);
  } catch (e) {}

  /* ---------- 2) إعداد MathJax: يطبع المعادلات بعد ما نبني الصفحة ---------- */
  let markReady;
  const ready = new Promise(r => { markReady = r; });
  window.MathJax = {
    loader: { load: ['[tex]/html'] },
    tex: {
      packages: { '[+]': ['html'] },
      inlineMath: [['$', '$'], ['\\(', '\\)']],
      displayMath: [['$$', '$$'], ['\\[', '\\]']],
      processEscapes: true,
      macros: { X: ['\\class{vx}{#1}', 1], Y: ['\\class{vy}{#1}', 1], Z: ['\\class{vz}{#1}', 1] }
    },
    chtml: { scale: 1.02 },
    startup: {
      ready() {
        MathJax.startup.defaultReady();
        MathJax.startup.input[0].preFilters.add(({ math }) => { math.math = airRows(math.math); });
      },
      pageReady: () => ready.then(() => window.MathJax.startup.defaultPageReady())
    }
  };
  // الحل اللي على أكثر من سطر: السطر اللي فيه كسر ياخذ 6pt زيادة فوقه وتحته، عشان المقام ما يلصق في البسط اللي تحته
  function airRows(tex) {
    return tex.replace(/(\\begin\{(gathered|aligned)\})([\s\S]*?)(\\end\{\2\})/g, (all, open, env, body, close) => {
      if (/\\begin\{/.test(body)) return all;   // مصفوفة أو حالات جوّا المعادلة: نتركها
      const parts = body.split(/(\\\\(?:\[[^\]]*\])?)/), tall = s => /\\[dt]?frac/.test(s || '');
      for (let i = 1; i < parts.length; i += 2) {
        if (!tall(parts[i - 1]) && !tall(parts[i + 1])) continue;
        const gap = parts[i].match(/\[([\d.]+)pt\]/);
        if (gap || parts[i] === '\\\\') parts[i] = `\\\\[${6 + (gap ? +gap[1] : 0)}pt]`;
      }
      return open + parts.join('') + close;
    });
  }

  /* ---------- أدوات ---------- */
  const L = (ar, en) => `<span lang="ar">${ar}</span><span lang="en">${en}</span>`;
  const T = v => Array.isArray(v) ? L(v[0], v[1]) : v;                    // [ar, en] أو نص مشترك
  const pipe = s => { const [a, e] = String(s).split('|'); return L(a, e === undefined ? a : e); };  // "عربي|English"
  const isEn = () => root.lang === 'en';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const typeset = els => {
    if (!window.MathJax || !MathJax.typesetPromise) return null;
    (els || []).forEach(glueMath);
    return MathJax.typesetPromise(els).catch(() => {});
  };

  /* ---------- المعادلة ووحدتها قطعة وحدة ----------
     في السطر العربي «$P = 5$ W» تطلع W قبل المعادلة، و«$a$ $= b$» تنقلب. نلفها بـ <bdi dir="ltr"> فتبقى مرتبة. */
  const MATH = String.raw`\$(?:\\[\s\S]|[^$\\])+\$`;
  const RUN = new RegExp(String.raw`\\[\s\S]|((?:\bpf\s*)?${MATH}(?:\s*${MATH})*(?:\s?[A-Za-zΩ°%]{1,4}(?:\/[A-Za-z]{1,2})?(?![A-Za-z]))?)`, 'g');
  function glueMath(box) {
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) {
      const t = walk.currentNode, up = t.parentElement;
      if (t.data.includes('$') && !up.closest('bdi, .m, script, style, textarea, code, svg, mjx-container') && up.closest('[lang]').lang === 'ar') nodes.push(t);
    }
    nodes.forEach(t => {
      const out = document.createDocumentFragment(); let at = 0;
      for (const m of t.data.matchAll(RUN)) {
        if (!m[1] || new RegExp(`^${MATH}$`).test(m[1])) continue;   // معادلة لحالها ما تحتاج
        const b = document.createElement('bdi'); b.dir = 'ltr'; b.textContent = m[1];
        out.append(t.data.slice(at, m.index), b); at = m.index + m[1].length;
      }
      if (at) { out.append(t.data.slice(at)); t.replaceWith(out); }
    });
  }
  const hooks = { theme: [], lang: [] };
  window.Lec = { L, T, isEn, onTheme: f => hooks.theme.push(f), onLang: f => hooks.lang.push(f) };

  /* ---------- الثيم ---------- */
  function theme() {
    return root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  function paintTheme() {   // شكل الزر (شمس/قمر) يتبع data-now، ولونه وحركته في lecture.css
    const b = document.getElementById('theme-btn'); if (!b) return;
    const dark = theme() === 'dark';
    b.dataset.now = dark ? 'dark' : 'light';
    b.setAttribute('aria-label', dark ? 'الوضع الفاتح / Light mode' : 'الوضع الغامق / Dark mode');
  }
  function setTheme(next) {
    root.classList.add('theme-switch'); root.setAttribute('data-theme', next); void root.offsetHeight;
    // الزر يتحرك بعد ما يرجع الانتقال، لأن theme-switch يوقف كل الانتقالات
    requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.remove('theme-switch'); paintTheme(); }));
    try { localStorage.setItem('lec-theme', next); } catch (e) {}
    hooks.theme.forEach(f => f());
  }
  // الوضع الجديد ينفتح دائرة من الزر نفسه
  function toggleTheme() {
    const next = theme() === 'dark' ? 'light' : 'dark', b = document.getElementById('theme-btn').getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = swap('theme', () => setTheme(next));
    if (vt) vt.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  }

  /* ---------- تبديل الصفحة بأنميشن (View Transitions). المتصفح القديم أو «تقليل الحركة»: يبدّل على طول ---------- */
  function swap(kind, change) {
    if (reduceMotion || !document.startViewTransition) { change(); return null; }
    root.dataset.vt = kind;
    const vt = document.startViewTransition(change), done = () => { if (swap.last === vt) delete root.dataset.vt; };
    swap.last = vt; vt.ready.catch(() => {}); vt.finished.then(done, done);
    return vt;
  }

  /* ---------- اللغة ---------- */
  let titleAr = '';
  function applyLang(l) {
    root.lang = l; root.dir = l === 'en' ? 'ltr' : 'rtl';
    try { localStorage.setItem('lec-lang', l); } catch (e) {}
    const b = document.getElementById('lang-btn');
    if (b) { b.dataset.now = l; b.setAttribute('aria-label', l === 'en' ? 'اقرأ بالعربي' : 'Read in English'); }
    document.title = l === 'en' && root.dataset.titleEn ? root.dataset.titleEn : titleAr;
    const nav = window.renderNav || window.renderNavigation;   // اسم الدالة يختلف بين نسخ nav.js
    if (nav) nav();
    hooks.lang.forEach(f => f());
  }
  // طول الصفحة يتغير مع اللغة، فنرجّع القسم اللي تقراه لنفس مكانه في الشاشة
  function toggleLang() {
    inkEnd();
    const sec = currentSection(), top = sec && sec.getBoundingClientRect().top;
    applyLang(isEn() ? 'ar' : 'en');
    if (sec) scrollBy({ top: sec.getBoundingClientRect().top - top, behavior: 'instant' });
    if (!reduceMotion) try { inkWrite(); } catch (e) { inkEnd(); console.error('lecture.js: inkWrite', e); }
  }

  /* ---------- الكلام ينكتب بعد تبديل اللغة ----------
     نفس فكرة الرسمات: كل كلمة باينة في الشاشة تنرسم حدودها بخط (SVG فوق الصفحة)، ثم يطلع الكلام الأصلي مكانها.
     السطور تبدأ ورا بعض من فوق، وكل سطر يمشي باتجاه القراءة. الكلمات ملفوفة مؤقتاً بـ <ink-w>، و inkEnd يرجّع النص مثل ما كان. */
  let inkEnd = () => {};
  function inkWrite() {
    const NS = 'http://www.w3.org/2000/svg', rtl = root.dir === 'rtl', H = innerHeight, W = root.clientWidth;
    const about = new Map();   // عن كل عنصر: وش يقصه، وهل هو ثابت في الشاشة، وعنوانه المتدرج، وهل هو مخفي
    const info = el => {
      if (el === root || !el) return { l: 0, r: W, t: 0, b: H };
      let o = about.get(el); if (o) return o;
      const up = info(el.parentElement), cs = getComputedStyle(el); o = { ...up };
      if (cs.opacity === '0' || cs.visibility === 'hidden') o.off = true;
      if (cs.position === 'fixed' || cs.position === 'sticky') o.pin = true;
      if (cs.webkitBackgroundClip === 'text') o.grad = o.grad || el;
      if (cs.overflowX !== 'visible' && cs.display !== 'inline') { const q = el.getBoundingClientRect(); o.l = Math.max(o.l, q.left); o.r = Math.min(o.r, q.right); }
      about.set(el, o); return o;
    };
    const seen = (r, o) => r.width > 0 && r.bottom > o.t && r.top < o.b && r.right > o.l + 2 && r.left < o.r - 2;

    // 1) نقيس كل الكلام والمعادلات الباينة قبل ما نغيّر شي
    const texts = [], bits = [], range = document.createRange();
    for (const span of document.querySelectorAll(`body [lang="${root.lang}"]`)) {
      const box = span.getBoundingClientRect(); if (!box.width || box.bottom < 0 || box.top > H) continue;
      const walk = document.createTreeWalker(span, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, n =>
        n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : n.localName === 'mjx-container' ? NodeFilter.FILTER_ACCEPT
          : /^(svg|canvas|script|style|select|video)$/i.test(n.localName) || (n.lang && n.lang !== root.lang) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP);
      while (walk.nextNode()) {
        const n = walk.currentNode;
        if (n.nodeType === 1) { const r = n.getBoundingClientRect(), o = info(n.parentElement); if (seen(r, o) && !o.off) bits.push({ el: n, r, o }); continue; }
        if (n.parentElement.closest('mjx-container') || !n.data.trim()) continue;
        const o = info(n.parentElement); if (o.off) continue;
        const words = [];
        for (const m of n.data.matchAll(/\S+/g)) {
          range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
          const r = range.getBoundingClientRect(); if (seen(r, o)) words.push({ at: m.index, s: m[0], r, o });
        }
        if (words.length) texts.push({ n, words, cs: getComputedStyle(n.parentElement) });
      }
    }
    const all = [...texts.flatMap(t => t.words), ...bits]; if (!all.length) return;

    // 2) وقت كل كلمة: رقم سطرها، ثم مكانها في السطر. الثابت في الشاشة (البار) ما له خط، فيطلع على طول
    const tops = [...new Set(all.map(w => Math.round((w.r.top + w.r.height / 2) / 14)))].sort((a, b) => a - b), lineOf = new Map(tops.map((t, i) => [t, i]));
    const perLine = Math.min(45, 600 / tops.length);
    all.forEach(w => { w.d = w.o.pin ? -320 : lineOf.get(Math.round((w.r.top + w.r.height / 2) / 14)) * perLine + (rtl ? W - w.r.right : w.r.left) / W * 340; });

    // 3) الخطوط: كلمة = <text>، بنفس خط الأصل ومكانه. كل فقرة في SVG لحالها عشان ما تنعاد الشاشة كلها مع كل حركة
    const layer = document.createElement('div'); layer.className = 'ink'; layer.setAttribute('aria-hidden', 'true');
    const ctx = document.createElement('canvas').getContext('2d'), rise = new Map(), undo = [];
    for (const { n, words, cs } of texts) {
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, size = parseFloat(cs.fontSize);
      if (!rise.has(font)) { ctx.font = font; rise.set(font, ctx.measureText('ع').fontBoundingBoxAscent); }
      const inked = words.filter(w => !w.o.pin && !/\p{Extended_Pictographic}/u.test(w.s));
      if (inked.length) {
        const x0 = Math.min(...inked.map(w => w.r.left)) - 12, y0 = Math.min(...inked.map(w => w.r.top)) - 10;
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('width', Math.max(...inked.map(w => w.r.right)) - x0 + 12); svg.setAttribute('height', Math.max(...inked.map(w => w.r.bottom)) - y0 + 10);
        svg.style.cssText = `left:${x0 + scrollX}px;top:${y0 + scrollY}px;color:${words[0].o.grad ? 'var(--accent)' : cs.color};--len:${size * 5}px`;
        for (const w of inked) {
          const t = document.createElementNS(NS, 'text'), ar = /[\u0600-\u06FF]/.test(w.s);
          t.setAttribute('x', (ar ? w.r.right : w.r.left) - x0); t.setAttribute('y', w.r.top - y0 + rise.get(font));
          t.style.cssText = `direction:${ar ? 'rtl' : 'ltr'};font-style:${cs.fontStyle};font-weight:${cs.fontWeight};font-size:${cs.fontSize};letter-spacing:${cs.letterSpacing};--d:${w.d | 0}ms`;
          t.style.setProperty('font-family', cs.fontFamily, 'important'); t.textContent = w.s; svg.append(t);
        }
        layer.append(svg);
      }
      // 4) الكلام الأصلي: كل كلمة تنتظر خطها. العنوان المتدرج يطلع كله مرة وحدة، لأن لونه من خلفيته
      const g = words[0].o.grad;
      if (g) { if (!undo.some(u => u.g === g)) { g.classList.add('ink-wait'); g.style.setProperty('--d', Math.max(...words.map(w => w.d)) + 'ms'); undo.push({ g, f: () => { g.classList.remove('ink-wait'); g.style.removeProperty('--d'); } }); } continue; }
      const parts = []; let at = 0;
      for (const w of words) {
        if (w.at > at) parts.push(document.createTextNode(n.data.slice(at, w.at)));
        const b = document.createElement('ink-w'); b.className = 'ink-wait'; b.style.setProperty('--d', (w.d | 0) + 'ms'); b.textContent = w.s; parts.push(b); at = w.at + w.s.length;
      }
      if (at < n.data.length) parts.push(document.createTextNode(n.data.slice(at)));
      n.replaceWith(...parts);
      undo.push({ f: () => { if (parts[0].parentNode) { parts[0].before(n); parts.forEach(p => p.remove()); } } });
    }
    bits.forEach(({ el, d }) => { el.classList.add('ink-wait'); el.style.setProperty('--d', (d - 200 | 0) + 'ms'); undo.push({ f: () => { el.classList.remove('ink-wait'); el.style.removeProperty('--d'); } }); });
    document.body.append(layer);
    const timer = setTimeout(() => inkEnd(), Math.max(...all.map(w => w.d)) + 800);
    inkEnd = () => { clearTimeout(timer); inkEnd = () => {}; undo.forEach(u => u.f()); layer.remove(); };
  }

  /* ---------- القسم الحالي: آخر قسم وصل ثلث الشاشة، وآخر الصفحة = آخر قسم ---------- */
  let secs = [];
  function currentSection() {
    if (scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 4) return secs[secs.length - 1];
    let cur = null;
    for (const s of secs) if (s.offsetHeight && s.getBoundingClientRect().top <= innerHeight * .35) cur = s;
    return cur;
  }

  /* ---------- الهيكل: الشريط العلوي + الفهرس + التذييل ---------- */
  function chrome() {
    const main = document.querySelector('main') || document.body;
    secs = $$('main section[data-nav]');
    const arOnly = root.hasAttribute('data-ar-only');
    let emOnly = false;   // جاي من الرابط المنفصل /em/ : الشعار يرجع له بدل الرئيسية
    try { emOnly = localStorage.getItem('em-only') === '1'; } catch (e) {}
    const pills = secs.map(s => `<a href="#${s.id}">${pipe(s.dataset.nav)}</a>`).join('');
    main.insertAdjacentHTML('beforebegin', `
<div id="progress" aria-hidden="true"><i></i></div>
<header class="topbar">
  <div class="brand"><a href="${emOnly ? '../em/' : '../'}" style="color:inherit;text-decoration:none">${L('ملخصات المحاضرات ·', 'Lecture summaries ·')}</a> <b>${root.dataset.topic || ''}</b></div>
  <div class="tb-actions">
    <select id="lecture-select" aria-label="Lecture" onchange="if (this.value) location.href = this.value"></select>
  </div>
</header>
<div class="pills"><div class="pills-bar">
  <nav class="pills-in" id="pills" aria-label="Sections"><i class="pill-on" aria-hidden="true"></i>${pills}</nav>
  <div class="bar-acts">
    ${arOnly ? '' : '<button type="button" class="sw-lang" id="lang-btn" dir="ltr" title="Language / اللغة"><i></i><span>EN</span><span>ع</span></button>'}
    <button type="button" class="sw-theme" id="theme-btn" title="المظهر / Theme"><svg viewBox="0 0 24 24" aria-hidden="true"><mask id="moon-cut"><rect width="24" height="24" fill="#fff"/><circle class="cut" cx="12" cy="12" r="7" fill="#000"/></mask><circle class="disc" cx="12" cy="12" r="8" mask="url(#moon-cut)"/><g class="rays"><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/></g></svg></button>
  </div>
</div></div>`);
    main.insertAdjacentHTML('afterend', `
<footer class="foot">
  <button class="btn small" id="toggle-all">${L('📖 إظهار/إخفاء كل الحلول', '📖 Show/hide all solutions')}</button>
  <button class="btn small" onclick="window.print()">${L('🖨️ طباعة', '🖨️ Print')}</button>
  <span class="ltr">${root.dataset.topic || ''}</span>
</footer>`);
    const lb = document.getElementById('lang-btn');
    if (lb) lb.addEventListener('click', toggleLang);
    document.getElementById('theme-btn').addEventListener('click', toggleTheme);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { paintTheme(); hooks.theme.forEach(f => f()); });

    progressLine(main);
    sectionBar(main);
  }

  /* ---------- خط التقدم فوق ----------
     عجلة الماوس تقفز بالصفحة قفزات، فالخط ما يتبعها مباشرة: نابض يسحبه لمكانه بنعومة. */
  function progressLine(main) {
    const line = document.querySelector('#progress i');
    let goal = 0, x = 0, v = 0, last = 0, raf = 0;   // x و goal بالبكسل
    const draw = () => { const w = root.clientWidth; line.style.transform = `scaleX(${Math.max(0, Math.min(1, x / w))})`; };
    const step = now => {
      let dt = Math.min(.05, (now - last) / 1000); last = now;
      for (; dt > 0; dt -= .004) { const h = Math.min(dt, .004); v += ((goal - x) * 110 - v * 12.5) * h; x += v * h; }
      const still = Math.abs(goal - x) < .1 && Math.abs(v) < 1;
      if (still) { x = goal; v = 0; }
      draw(); raf = still ? 0 : requestAnimationFrame(step);
    };
    const aim = () => {
      goal = Math.max(0, Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight))) * root.clientWidth;
      if (reduceMotion) { x = goal; draw(); }
      else if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    };
    addEventListener('scroll', aim, { passive: true }); addEventListener('resize', aim);
    new ResizeObserver(aim).observe(main);
  }

  /* ---------- شريط الأقسام: التحديد (.pill-on) ينزلق لحاله للقسم اللي وصلت له ----------
     الطرف اللي قدام أسرع من اللي ورا (--l و --r)، فيتمدد وهو يمشي ثم يلم. */
  function sectionBar(main) {
    const box = document.getElementById('pills'), on = box.querySelector('.pill-on'), links = $$('a', box);
    let cur = null, tick = 0, locked = false, timer = 0;
    const place = slide => {
      const a = cur && links[secs.indexOf(cur)];
      on.classList.toggle('show', !!a); if (!a) return;
      const left = a.offsetLeft, right = box.clientWidth - left - a.offsetWidth, was = parseFloat(on.style.left);
      slide = slide && !isNaN(was);
      on.classList.toggle('snap', !slide);
      on.style.setProperty('--l', left < was ? '.26s' : '.5s'); on.style.setProperty('--r', left < was ? '.5s' : '.26s');
      on.style.left = left + 'px'; on.style.right = right + 'px';
      if (!slide) { void on.offsetWidth; on.classList.remove('snap'); }
    };
    const center = smooth => {   // يحرك الشريط بس، والصفحة ما تنلمس
      const a = links[secs.indexOf(cur)]; if (!a) return;
      const r = a.getBoundingClientRect(), b = box.getBoundingClientRect();
      box.scrollBy({ left: (r.left + r.width / 2) - (b.left + b.width / 2), behavior: smooth && !reduceMotion ? 'smooth' : 'instant' });
    };
    const go = s => {
      if (s === cur) return;
      const first = !cur; cur = s;
      links.forEach((a, i) => { const y = secs[i] === cur; a.classList.toggle('active', y); if (y) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      place(!first); center(true);
    };
    const mark = () => { tick = 0; if (!locked) go(currentSection()); };
    const ask = () => { tick = tick || requestAnimationFrame(mark); };
    const free = () => { locked = false; clearTimeout(timer); };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
    new ResizeObserver(ask).observe(main);
    // ضغطت قسم: التحديد يروح له مباشرة، وما يوقف عند الأقسام اللي تمر عليها الصفحة
    links.forEach((a, i) => a.addEventListener('click', () => { free(); locked = true; go(secs[i]); timer = setTimeout(free, 'onscrollend' in window ? 3000 : 1200); }));
    addEventListener('scrollend', () => { if (locked) requestAnimationFrame(free); });
    ['wheel', 'touchmove'].forEach(e => addEventListener(e, free, { passive: true }));
    // عرض الأزرار يتغير مع الخط والمعادلات واللغة: نعيد التحديد لمكانه بدون حركة
    const ro = new ResizeObserver(() => place(false)); links.forEach(a => ro.observe(a)); ro.observe(box);
    hooks.lang.push(() => { place(false); center(false); });
  }

  /* ---------- رأس القسم: <section class="card" data-num="01"><h2>..</h2><p class="sub">..</p> ---------- */
  function sectionHeads() {
    $$('section.card[data-num]').forEach(sec => {
      const h = sec.querySelector(':scope > h2'); if (!h) return;
      const sub = h.nextElementSibling && h.nextElementSibling.classList.contains('sub') ? h.nextElementSibling : null;
      const head = document.createElement('div'); head.className = 'sec-head';
      head.innerHTML = `<span class="sec-num">${sec.dataset.num}</span><div></div>`;
      sec.insertBefore(head, h); head.lastChild.append(h); if (sub) head.lastChild.append(sub);
    });
  }

  /* ---------- الحل خطوة بخطوة: <ol class="solve"> <li class="step">… ---------- */
  const solvers = [];
  function steppers() {
    $$('ol.solve').forEach(ol => {
      const steps = [...ol.children].filter(li => li.classList.contains('step'));
      let num = steps[0] && steps[0].classList.contains('read') ? 0 : 1;
      steps.forEach(s => {
        const n = document.createElement('span'); n.className = 'step-n';
        n.textContent = s.classList.contains('final') ? '✓' : num++;
        s.prepend(n);
        $$('.left', s).forEach(p => { p.innerHTML = `${L('باقي:', 'Left:')} <b>${p.innerHTML}</b>`; });
        $$('.result', s).forEach(r => {
          const lab = r.dataset.label ? pipe(r.dataset.label) : L('الجواب', 'Answer');
          // جواب فيه كلام عربي ينقرأ من اليمين، والمعادلة لحالها تبقى من اليسار
          const ar = [...r.childNodes].filter(n => n.lang !== 'en').map(n => n.textContent).join(' ').replace(new RegExp(MATH, 'g'), '');
          r.innerHTML = `<span class="r-label">${lab}</span><span class="r-val${/[\u0621-\u064A]/.test(ar) ? ' say' : ''}">${r.innerHTML}</span>`;
        });
      });
      const start = ol.dataset.start === 'solution' ? L('أبي الحل', 'Show solution') : L('ابدأ الحل ←', 'Start solving →');
      const bar = document.createElement('div'); bar.className = 'solve-bar';
      bar.innerHTML = `<button class="btn primary"></button><button class="btn">${L('كل الخطوات', 'All steps')}</button><button class="btn">↺</button><span class="dots">${steps.map(() => '<i></i>').join('')}</span>`;
      ol.before(bar);
      const [next, all, reset] = bar.querySelectorAll('button'), dots = [...bar.querySelectorAll('.dots i')];
      let k = 0;
      const render = () => {
        steps.forEach((s, i) => s.classList.toggle('shown', i < k));
        dots.forEach((d, i) => d.classList.toggle('on', i < k));
        next.innerHTML = k === 0 ? start : k < steps.length ? L('الخطوة التالية ←', 'Next step →') : L('✓ انتهى الحل', '✓ Done');
        next.disabled = k >= steps.length; all.hidden = k >= steps.length; reset.hidden = k === 0;
      };
      next.addEventListener('click', () => {
        if (k >= steps.length) return;
        k++; render();
        steps[k - 1].scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      });
      all.addEventListener('click', () => { k = steps.length; render(); });
      reset.addEventListener('click', () => { k = 0; render(); });
      solvers.push({ set(open) { k = open ? steps.length : 0; render(); }, isOpen: () => k === steps.length });
      render();
    });
    const t = document.getElementById('toggle-all');
    if (t) t.addEventListener('click', () => { const open = solvers.some(s => !s.isOpen()); solvers.forEach(s => s.set(open)); });
  }

  /* ---------- التحقق من الجواب: <div class="check" data-answer="9/2"></div> ----------
     يقبل أرقام وكسور وتعابير فيها π و e: "pi/2" ، "8π" ، "pi*(1-1/e)" ، "(e-e^-1)/4" */
  function parseAnswer(s) {
    s = String(s).trim().toLowerCase()
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[٫,]/g, '.').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-')
      .replace(/\s+/g, '').replace(/^=/, '').replace(/pi|π/g, 'P');
    s = s.replace(/(\d|\)|P|e)(?=[(Pe])/g, '$1*').replace(/\)(?=\d)/g, ')*');   // ضرب ضمني: 2π ، π(…)
    if (!s || !/^[\d.+\-*/^()Pe]+$/.test(s)) return NaN;   // أرقام وعمليات بس — ما فيه أي كود
    try {
      const v = Function('"use strict";return (' + s.replace(/\^/g, '**').replace(/P/g, '(Math.PI)').replace(/e/g, '(Math.E)') + ')')();
      return typeof v === 'number' && isFinite(v) ? v : NaN;
    } catch (e) { return NaN; }
  }
  function checks() {
    $$('.check[data-answer]').forEach(box => {
      box.innerHTML = `<input type="text" inputmode="decimal" placeholder="= ?" aria-label="answer"><button class="btn small">${L('تحقق', 'Check')}</button><span class="check-msg"></span>`;
      const input = box.querySelector('input'), btn = box.querySelector('button'), msg = box.querySelector('.check-msg');
      const target = parseAnswer(box.dataset.answer);
      const run = () => {
        const v = parseAnswer(input.value);
        if (isNaN(v)) { msg.className = 'check-msg no'; msg.innerHTML = L('اكتب رقم أو تعبير مثل 3/4 أو π/2', 'Type a number or an expression like 3/4 or pi/2'); return; }
        const ok = Math.abs(v - target) < 1e-3 * Math.max(1, Math.abs(target));
        msg.className = 'check-msg ' + (ok ? 'ok' : 'no');
        msg.innerHTML = ok ? L('✓ صح! ممتاز', '✓ Correct!') : L('✗ مو صحيح — جرّب مرة ثانية أو افتح التلميح', '✗ Not quite — try again or open the hint');
      };
      btn.addEventListener('click', run);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    });
    // التلميح: <details class="hint"><p>..</p></details> — العنوان يُضاف تلقائياً
    $$('details.hint').forEach(d => {
      if (!d.querySelector('summary')) d.insertAdjacentHTML('afterbegin', `<summary>${L('💡 تلميح', '💡 Hint')}</summary>`);
    });
  }

  /* ---------- الاختبار: <div class="quiz"> <div class="q" data-answer="2"> <p>سؤال</p> <button>..</button>×4 <p class="q-why">السبب</p> ---------- */
  function quiz() {
    $$('.quiz').forEach(qz => {
      const qs = $$('.q', qz); let score = 0;
      qs.forEach((q, i) => {
        const p = q.querySelector(':scope > p:not(.q-why)'); if (p) { p.classList.add('q-text'); p.insertAdjacentHTML('afterbegin', `<span class="qn">${i + 1}</span>`); }
        const opts = document.createElement('div'); opts.className = 'opts';
        $$(':scope > button', q).forEach(b => { b.className = 'opt'; opts.append(b); });
        const why = q.querySelector('.q-why');
        why ? why.before(opts) : q.append(opts);
        const correct = (+q.dataset.answer || 1) - 1;
        if (why) why.insertAdjacentHTML('afterbegin', '<span class="verdict"></span>');
        opts.addEventListener('click', e => {
          const b = e.target.closest('.opt'); if (!b || b.disabled) return;
          const all = $$('.opt', opts), j = all.indexOf(b), ok = j === correct;
          all.forEach((o, idx) => { o.disabled = true; if (idx === correct) o.classList.add('correct'); else if (idx === j) o.classList.add('wrong'); });
          if (ok) score++;
          if (why) { why.className = 'q-why ' + (ok ? 'ok' : 'no'); why.querySelector('.verdict').innerHTML = ok ? L('✓ صح! ', '✓ Correct! ') : L('✗ لا. ', '✗ No. '); }
          qz.querySelector('.score .val').textContent = score;
        });
      });
      qz.insertAdjacentHTML('beforeend', `<div class="score"><span>${L('نتيجتك:', 'Your score:')} <span class="val">0</span> <span class="ltr">/ ${qs.length}</span></span><button class="btn small">${L('🔄 من جديد', '🔄 Start over')}</button></div>`);
      qz.querySelector('.score button').addEventListener('click', () => {
        score = 0; qz.querySelector('.score .val').textContent = '0';
        $$('.opt', qz).forEach(o => { o.disabled = false; o.classList.remove('correct', 'wrong'); });
        $$('.q-why', qz).forEach(w => { w.className = 'q-why'; });
      });
    });
  }

  /* ---------- البطاقات: <div class="cards"> <div class="flash"><div>وجه</div><div>ظهر</div></div> ---------- */
  function cards() {
    $$('.cards').forEach(box => {
      box.classList.add('flash-grid');
      const all = $$('.flash', box), N = all.length;
      all.forEach((c, i) => {
        const [f, b] = [...c.children];
        c.tabIndex = 0; c.setAttribute('role', 'button');
        c.innerHTML = `<div class="flash-in"><div class="face front"><span class="fnum">${i + 1} / ${N}</span><div>${f ? f.innerHTML : ''}</div><span class="hint">${L('المس للجواب ↻', 'tap ↻')}</span></div><div class="face back"><div>${b ? b.innerHTML : ''}</div><div class="fk"><button type="button" data-k="1">${L('✓ عرفتها', '✓ Got it')}</button><button type="button" data-k="0">${L('↻ أعيدها', '↻ Again')}</button></div></div></div>`;
      });
      box.insertAdjacentHTML('beforebegin', `<div class="flash-bar"><button class="btn small">${L('🔀 خلط', '🔀 Shuffle')}</button><div class="fprog"><span>${L('عرفت', 'Known')} <b>0</b> / ${N}</span><i><i></i></i></div></div>`);
      const bar = box.previousElementSibling;
      const count = () => { const k = $$('.flash.known', box).length; bar.querySelector('b').textContent = k; bar.querySelector('i i').style.width = (N ? k / N * 100 : 0) + '%'; bar.classList.toggle('done', k === N); };
      bar.querySelector('button').addEventListener('click', () => {
        const items = [...box.children];
        for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
        items.forEach(c => { c.classList.remove('flipped'); box.append(c); });
      });
      box.addEventListener('click', e => {
        const k = e.target.closest('.fk button'), c = e.target.closest('.flash');
        if (!c) return;
        if (k) { c.classList.toggle('known', k.dataset.k === '1'); c.classList.remove('flipped'); count(); return; }
        c.classList.toggle('flipped');
      });
      box.addEventListener('keydown', e => { if (e.target.closest('.fk')) return; if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.flash'); if (c) { e.preventDefault(); c.classList.toggle('flipped'); } } });
    });
  }

  /* ---------- القانون اللي يتكلم ----------
     <section class="card talk"> ... <div class="talk-eq">\[ \class{tk t1 vx}{..} ... \]</div>
       <ol class="talk-key"><li data-c="x" data-label="∮ C">شرح الجزء 1</li> ...</ol>
     كل جزء tN في المعادلة يقابل li رقم N. الألوان: x y z a(البنفسجي) g(الذهبي) p(الوردي) */
  function talk() {
    $$('.talk').forEach(box => {
      const eq = box.querySelector('.talk-eq'), items = $$('.talk-key > li', box);
      if (!eq || !items.length) return;
      const col = li => `var(--t${li.dataset.c || 'a'})`;
      eq.insertAdjacentHTML('afterend', `<div class="talk-chips">${items.map((li, i) => `<button type="button" data-i="${i}" style="--c:${col(li)}"><span class="ltr">${li.dataset.label}</span></button>`).join('')}</div><div class="talk-say" aria-live="polite">${L('المس أي جزء من القانون، أو اضغط ▶ وخلّه يشرح لك جزء جزء.', 'Tap any part of the formula, or press ▶ for a guided tour.')}</div><button type="button" class="btn small talk-play">${L('▶ اشرح لي القانون', '▶ Explain it to me')}</button>`);
      const chips = box.querySelector('.talk-chips'), say = box.querySelector('.talk-say'), play = box.querySelector('.talk-play');
      let timer = null;
      const pick = i => {
        box.classList.add('act');
        $$('.tk.on', eq).forEach(e => e.classList.remove('on'));
        $$('.t' + (i + 1), eq).forEach(e => e.classList.add('on'));
        $$('button', chips).forEach((b, j) => b.classList.toggle('on', j === i));
        say.style.setProperty('--c', col(items[i]));
        say.innerHTML = `<b class="ltr">${items[i].dataset.label}</b><div>${items[i].innerHTML}</div>`;
        say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop');
      };
      const stop = () => { clearInterval(timer); timer = null; play.classList.remove('on'); };
      play.addEventListener('click', () => {
        if (timer) { stop(); return; }
        let i = 0; pick(0); play.classList.add('on');
        timer = setInterval(() => { if (++i >= items.length) { stop(); box.classList.remove('act'); $$('.on', eq).forEach(e => e.classList.remove('on')); $$('button', chips).forEach(b => b.classList.remove('on')); return; } pick(i); }, 4200);
      });
      chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { stop(); pick(+b.dataset.i); } });
      eq.addEventListener('click', e => {
        for (let el = e.target; el && el !== eq; el = el.parentElement) {
          const m = [...el.classList].map(c => /^t(\d+)$/.exec(c)).find(Boolean);
          if (m && items[m[1] - 1]) { stop(); pick(m[1] - 1); return; }
        }
      });
    });
  }

  /* ---------- المختبر ثلاثي الأبعاد: <div class="lab"></div> + window.LAB_PRESETS ---------- */
  function lab() {
    const host = document.querySelector('div.lab'), P = window.LAB_PRESETS;
    if (!host || !P) return;
    host.innerHTML = `
<div class="lab-controls">
  <div class="field" style="flex:1 1 260px"><label>${L('الدالة والجسم', 'Function and solid')}</label><select></select></div>
  <div class="field"><label>${L('عدد التقسيمات لكل محور', 'Divisions per axis')} · <span class="rv">n = 6</span></label><input type="range" min="2" max="14" value="6"></div>
  <div style="display:flex;gap:8px"><button class="btn primary"></button><button class="btn">↺</button></div>
</div>
<div class="stage"><canvas aria-label="3D box model"></canvas><div class="readout"></div><div class="drag-hint">${L('↔ اسحب للتدوير', '↔ drag to rotate')}</div></div>
<div class="scale">${L('$f$ صغيرة', 'small $f$')}<i></i>${L('$f$ كبيرة', 'large $f$')}</div>
<div class="callout key lab-order"></div>`;
    const sel = host.querySelector('select'), nIn = host.querySelector('input[type=range]'), nVal = host.querySelector('.rv');
    const [playBtn, resetBtn] = host.querySelectorAll('.lab-controls button');
    const cv = host.querySelector('canvas'), ctx = cv.getContext('2d');
    const readout = host.querySelector('.readout'), orderBox = host.querySelector('.lab-order');
    let key = Object.keys(P)[0], n = 6, cells = [], cum = [], shown = 0, playing = false, raf = 0;
    let yaw = -2.2, pitch = 0.42, W = 0, H = 0, d = {}, dV = 1, fmin = 0, fmax = 1, occ = null;
    Object.keys(P).forEach(k => { const o = document.createElement('option'); o.value = k; sel.append(o); });

    function build() {
      const p = P[key], b = p.box, ord = p.order.split('');   // [داخلي، أوسط، خارجي]
      d = { x: (b.x[1] - b.x[0]) / n, y: (b.y[1] - b.y[0]) / n, z: (b.z[1] - b.z[0]) / n };
      dV = d.x * d.y * d.z; cells = []; cum = [0];
      const idx = {};
      for (let a = 0; a < n; a++) for (let m = 0; m < n; m++) for (let c = 0; c < n; c++) {
        idx[ord[2]] = a; idx[ord[1]] = m; idx[ord[0]] = c;
        const x = b.x[0] + (idx.x + .5) * d.x, y = b.y[0] + (idx.y + .5) * d.y, z = b.z[0] + (idx.z + .5) * d.z;
        let frac = 1;   // صناديق الحافة تنحسب بنسبة الجزء اللي داخل الجسم
        if (p.inside) {
          let hit = 0; const S = 4;
          for (let u = 0; u < S; u++) for (let w = 0; w < S; w++) for (let t = 0; t < S; t++)
            if (p.inside(b.x[0] + (idx.x + (u + .5) / S) * d.x, b.y[0] + (idx.y + (w + .5) / S) * d.y, b.z[0] + (idx.z + (t + .5) / S) * d.z)) hit++;
          frac = hit / (S * S * S);
          if (!frac) continue;
        }
        const v = p.f(x, y, z);
        cells.push({ i: idx.x, j: idx.y, k: idx.z, x, y, z, v, row: a * n + m, vis: frac >= .5 });
        cum.push(cum[cum.length - 1] + v * frac * dV);
      }
      const vis = cells.filter(c => c.vis);
      fmin = Math.min(...vis.map(c => c.v)); fmax = Math.max(...vis.map(c => c.v));
      occ = new Uint8Array(n * n * n);
    }
    const css = name => getComputedStyle(root).getPropertyValue(name).trim();
    const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const v = parseInt(h, 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
    const STOPS = [[255, 226, 140], [255, 140, 90], [196, 45, 95]];
    const cmap = t => { t = Math.max(0, Math.min(1, t)); const s = t * 2, i = Math.min(1, Math.floor(s)), u = s - i; return STOPS[i].map((c, q) => c + (STOPS[i + 1][q] - c) * u); };

    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
      W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
    }
    function draw() {
      if (!W || !H || !cells.length) return;
      const p = P[key], b = p.box;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const rot = (x, y, z) => { const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return [x1, y1 * cp - z * sp, y1 * sp + z * cp]; };   // [أفقي، عمق، رأسي]
      const ext = 1.28, pts = [];
      for (const X of b.x) for (const Y of b.y) for (const Z of b.z) pts.push(rot(X, Y, Z));
      pts.push(rot(b.x[1] * ext, 0, 0), rot(0, b.y[1] * ext, 0), rot(0, 0, b.z[1] * ext));
      const minX = Math.min(...pts.map(q => q[0])), maxX = Math.max(...pts.map(q => q[0]));
      const minU = Math.min(...pts.map(q => q[2])), maxU = Math.max(...pts.map(q => q[2]));
      const pad = 34, s = Math.min((W - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxU - minU));
      const ox = W / 2 - s * (minX + maxX) / 2, oy = H / 2 + s * (minU + maxU) / 2;
      const scr = (x, y, z) => { const r = rot(x, y, z); return [ox + s * r[0], oy - s * r[2]]; };
      ctx.clearRect(0, 0, W, H);
      const ink3 = css('--ink-3'), col = { x: css('--cx'), y: css('--cy'), z: css('--cz') };
      if (p.inside) {   // الصندوق المحيط
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = ink3; ctx.globalAlpha = .55; ctx.lineWidth = 1;
        const C = []; for (const X of b.x) for (const Y of b.y) for (const Z of b.z) C.push([X, Y, Z]);
        for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++)
          if ([0, 1, 2].filter(q => C[i][q] !== C[j][q]).length === 1) { const a = scr(...C[i]), e = scr(...C[j]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...e); ctx.stroke(); }
        ctx.restore();
      }
      ctx.lineWidth = 1.6; ctx.font = '600 13px JetBrains Mono, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      [['x', [b.x[1] * ext, 0, 0]], ['y', [0, b.y[1] * ext, 0]], ['z', [0, 0, b.z[1] * ext]]].forEach(([nm, tip]) => {
        const a = scr(0, 0, 0), e = scr(...tip);
        ctx.strokeStyle = col[nm]; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...e); ctx.stroke();
        const dx = e[0] - a[0], dy = e[1] - a[1], len = Math.hypot(dx, dy) || 1;
        ctx.fillStyle = col[nm]; ctx.fillText(nm, e[0] + dx / len * 12, e[1] + dy / len * 12);
      });
      occ.fill(0);
      for (let q = 0; q < shown; q++) { const c = cells[q]; if (c.vis) occ[c.i + n * (c.j + n * c.k)] = 1; }
      const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], Lv = [-0.35, -0.55, 0.76];
      const faces = DIRS.map(dir => { const r = rot(...dir); return { dir, vis: r[1] < 0, sh: 0.58 + 0.42 * Math.max(0, r[0] * Lv[0] + r[1] * Lv[1] + r[2] * Lv[2]) }; }).filter(f => f.vis);
      const list = cells.slice(0, shown).filter(c => c.vis).map(c => ({ c, depth: rot(c.x, c.y, c.z)[1] })).sort((a, e) => e.depth - a.depth);
      const curRow = playing && shown > 0 ? cells[shown - 1].row : -1;
      const hl = hexRgb(col[p.order[0]]), flat = fmax - fmin < 1e-9;
      ctx.lineWidth = n > 9 ? 0.4 : 0.7; ctx.lineJoin = 'round';
      for (const { c } of list) {
        const base = c.row === curRow ? hl : flat ? [124, 131, 255] : cmap((c.v - fmin) / (fmax - fmin));
        const x0 = b.x[0] + c.i * d.x, x1 = x0 + d.x, y0 = b.y[0] + c.j * d.y, y1 = y0 + d.y, z0 = b.z[0] + c.k * d.z, z1 = z0 + d.z;
        for (const { dir, sh } of faces) {
          const ni = c.i + dir[0], nj = c.j + dir[1], nk = c.k + dir[2];
          if (ni >= 0 && nj >= 0 && nk >= 0 && ni < n && nj < n && nk < n && occ[ni + n * (nj + n * nk)]) continue;
          let Q;
          if (dir[0]) { const X = dir[0] > 0 ? x1 : x0; Q = [[X, y0, z0], [X, y1, z0], [X, y1, z1], [X, y0, z1]]; }
          else if (dir[1]) { const Y = dir[1] > 0 ? y1 : y0; Q = [[x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1]]; }
          else { const Z = dir[2] > 0 ? z1 : z0; Q = [[x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z]]; }
          ctx.beginPath(); Q.forEach((v, t) => { const s2 = scr(...v); t ? ctx.lineTo(...s2) : ctx.moveTo(...s2); }); ctx.closePath();
          ctx.fillStyle = `rgb(${base.map(v => Math.round(v * sh)).join(',')})`; ctx.fill();
          ctx.strokeStyle = 'rgba(20,15,35,.28)'; ctx.stroke();
        }
      }
      const sum = cum[shown], done = shown === cells.length;
      readout.innerHTML =
        `<div><span class="k">n = </span><span class="v">${n}</span><span class="k"> → ${p.inside ? cells.filter(c => c.vis).length + ' / ' + n ** 3 : n ** 3} boxes</span></div>` +
        `<div><span class="k">ΔV = </span><span class="v">${dV.toFixed(4)}</span></div>` +
        `<div><span class="k">Σ f·ΔV = </span><span class="v">${sum.toFixed(4)}</span>${done ? '' : '<span class="k"> …</span>'}</div>` +
        `<div><span class="k">exact = </span><span class="ok">${p.exactTxt || p.exact}</span></div>` +
        (done ? `<div><span class="k">|error| = </span><span class="v">${Math.abs(sum - p.exact).toFixed(4)}</span></div>` : '');
    }
    function writeOrder() {
      if (P[key].note) { orderBox.innerHTML = T(P[key].note); typeset([orderBox]); return; }   // شرح خاص بدل شرح الترتيب
      const [a, m, o] = P[key].order.split(''), v = c => `<b class="v${c}">${c}</b>`;
      const dv = `<span class="ltr" style="font-family:var(--f-mono)">d${a} d${m} d${o}</span>`;
      orderBox.innerHTML = `<strong>${L('▶ زر التشغيل يبني الجسم بنفس ترتيب التكامل', '▶ Play builds the solid in the order of integration')} ${dv}:</strong> ` +
        L(`أول شي <b>صف</b> على ${v(a)} (التكامل الداخلي — لونه مميز وهو ينبني)، الصفوف تصنع <b>طبقة</b> على ${v(m)} (الأوسط)، والطبقات تصنع <b>الجسم كامل</b> على ${v(o)} (الخارجي).`,
          `first a <b>row</b> along ${v(a)} (the inner integral — highlighted while it's built), rows stack into a <b>slab</b> along ${v(m)} (middle), and slabs stack into the <b>whole solid</b> along ${v(o)} (outer).`);
    }
    const setPlay = () => { playBtn.innerHTML = playing ? L('⏸ إيقاف', '⏸ Pause') : L('▶ ابنِ الجسم', '▶ Build it'); };
    function tick() {
      if (!playing) return;
      shown = Math.min(cells.length, shown + Math.max(1, Math.ceil(cells.length / 160)));
      if (shown >= cells.length) { playing = false; setPlay(); draw(); return; }
      draw(); raf = requestAnimationFrame(tick);
    }
    function stop() { playing = false; cancelAnimationFrame(raf); setPlay(); }
    function rebuild() { stop(); build(); shown = cells.length; writeOrder(); draw(); }
    playBtn.addEventListener('click', () => {
      if (playing) { stop(); draw(); return; }
      if (reduceMotion) { shown = cells.length; draw(); return; }
      if (shown >= cells.length) shown = 0;
      playing = true; setPlay(); tick();
    });
    resetBtn.addEventListener('click', () => { stop(); shown = cells.length; draw(); });
    sel.addEventListener('change', () => { key = sel.value; rebuild(); });
    nIn.addEventListener('input', () => { n = +nIn.value; nVal.textContent = 'n = ' + n; rebuild(); });
    let drag = null;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      yaw -= (e.clientX - drag.x) * 0.01;
      pitch = Math.max(0.05, Math.min(1.35, pitch + (e.clientY - drag.y) * 0.008));
      drag = { x: e.clientX, y: e.clientY }; draw();
    });
    ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drag = null; }));
    new ResizeObserver(resize).observe(cv);
    const relabel = () => { [...sel.options].forEach(o => { const l = P[o.value].label; o.textContent = Array.isArray(l) ? l[isEn() ? 1 : 0] : l; }); setPlay(); writeOrder(); draw(); };
    window.Lec.onLang(relabel); window.Lec.onTheme(draw);
    build(); shown = cells.length; relabel();
  }

  /* ---------- مختبر التحويل (المستوى الجديد ↔ xy): <div class="maplab"></div> + window.MAP_PRESETS ----------
     كل preset: label=[عربي, English]، names=['u','v']، a و b = مدى المتغيرين الجديدين، da و db = حجم الخلية،
     fwd(a,b) → [x,y]، inv(x,y) → [a,b]، inside(a,b) = شرط R′، region = رؤوس R′، view = {x:[..], y:[..]}،
     edges = [{from, to, cls:'e1', src:'u = v', dst:'y = 0', srcAt:[a,b], dstAt:[x,y]}]،
     ticks = {src:[[قيمة, 'نص', 'x'|'y']], dst:[..]}، J(a,b)، Jtxt(J)، arrow = ['سطر', ..]، sel = [i,j]،
     fit = 'same' (نفس المقياس للوحتين عشان المساحات تنقارن بالعين) أو 'free' */
  function maplab() {
    const host = document.querySelector('.maplab'), P = window.MAP_PRESETS;
    if (!host || !P) return;
    const W = 320, H = 250, PAD = 30;
    host.innerHTML = `
<div class="seg">${Object.keys(P).map(k => `<button data-k="${k}">${T(P[k].label)}</button>`).join('')}</div>
<div class="ml-panels">
  <figure class="ml-panel"><figcaption></figcaption><svg viewBox="0 0 ${W} ${H}" role="img"></svg></figure>
  <div class="ml-arrow"><span></span><b>→</b></div>
  <figure class="ml-panel"><figcaption></figcaption><svg viewBox="0 0 ${W} ${H}" role="img"></svg></figure>
</div>
<div class="ml-read"></div>`;
    const caps = host.querySelectorAll('figcaption'), svgs = host.querySelectorAll('.ml-panel svg');
    const arrow = host.querySelector('.ml-arrow span'), read = host.querySelector('.ml-read');
    let p, cell, tA, tB;
    const fit = (xr, yr, uniform, s) => {
      let sx = (W - 2 * PAD) / (xr[1] - xr[0]), sy = (H - 2 * PAD) / (yr[1] - yr[0]);
      if (uniform) sx = sy = Math.min(sx, sy);
      if (s) sx = sy = s;
      const ox = W / 2 - sx * (xr[0] + xr[1]) / 2, oy = H / 2 + sy * (yr[0] + yr[1]) / 2;
      return { s: sx, to: (x, y) => [ox + sx * x, oy - sy * y], from: (X, Y) => [(X - ox) / sx, (oy - Y) / sy] };
    };
    const lerp = (A, B, n) => Array.from({ length: n + 1 }, (_, k) => [A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n]);
    const ring = (poly, n) => poly.flatMap((A, k) => lerp(A, poly[(k + 1) % poly.length], n).slice(0, -1));
    const F = q => p.fwd(q[0], q[1]);
    const d = (arr, t, close) => 'M' + arr.map(q => t.to(q[0], q[1]).map(v => v.toFixed(1)).join(' ')).join('L') + (close ? 'Z' : '');
    const area = arr => Math.abs(arr.reduce((s, q, k) => { const r = arr[(k + 1) % arr.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
    const counts = () => [Math.round((p.a[1] - p.a[0]) / p.da), Math.round((p.b[1] - p.b[0]) / p.db)];
    const f1 = v => v.toFixed(1);

    function grid() {   // خطوط الشبكة داخل R′، كنقاط في المستوى الجديد
      const out = [], [na, nb] = counts();
      const keep = line => { let run = []; for (const q of line) { if (p.inside(q[0], q[1])) run.push(q); else { if (run.length > 1) out.push(run); run = []; } } if (run.length > 1) out.push(run); };
      for (let i = 0; i <= na; i++) { const a = p.a[0] + i * p.da; keep(lerp([a, p.b[0]], [a, p.b[1]], 96)); }
      for (let j = 0; j <= nb; j++) { const b = p.b[0] + j * p.db; keep(lerp([p.a[0], b], [p.a[1], b], 96)); }
      return out;
    }
    function axes(t, xr, yr, nx, ny, ticks) {
      const x0 = Math.min(Math.max(0, xr[0]), xr[1]), y0 = Math.min(Math.max(0, yr[0]), yr[1]);
      const [L1, Y0] = t.to(xr[0], y0), [R1] = t.to(xr[1], y0), [X0, B1] = t.to(x0, yr[0]), [, T1] = t.to(x0, yr[1]);
      let s = `<path class="ax" d="M${f1(L1 - 8)} ${f1(Y0)}H${f1(R1 + 10)}M${f1(X0)} ${f1(B1 + 8)}V${f1(T1 - 10)}"/>` +
        `<text x="${f1(R1 + 14)}" y="${f1(Y0 + 4)}">${nx}</text><text x="${f1(X0)}" y="${f1(T1 - 14)}" text-anchor="middle">${ny}</text>`;
      (ticks || []).forEach(([v, lab, ax]) => {
        const [X, Y] = ax === 'x' ? t.to(v, y0) : t.to(x0, v);
        s += ax === 'x' ? `<text class="tick" x="${f1(X)}" y="${f1(Y + 14)}" text-anchor="middle">${lab}</text>`
                        : `<text class="tick" x="${f1(X - 6)}" y="${f1(Y + 4)}" text-anchor="end">${lab}</text>`;
      });
      return s;
    }
    function drawStatic() {
      let sa = `<path class="tint a" d="${d(p.region, tA, true)}"/>`, sb = `<path class="tint a" d="${d(ring(p.region, 60).map(F), tB, true)}"/>`;
      grid().forEach(l => { sa += `<path class="gl" d="${d(l, tA)}"/>`; sb += `<path class="gl" d="${d(l.map(F), tB)}"/>`; });
      sa += axes(tA, p.a, p.b, p.names[0], p.names[1], p.ticks && p.ticks.src);
      sb += axes(tB, p.view.x, p.view.y, 'x', 'y', p.ticks && p.ticks.dst);
      (p.edges || []).forEach(e => {   // كل ضلع بلونه في اللوحتين، عشان تشوف مين صار مين
        const line = lerp(e.from, e.to, 48), [x1, y1] = tA.to(...e.srcAt), [x2, y2] = tB.to(...e.dstAt);
        sa += `<path class="sk ${e.cls}" d="${d(line, tA)}"/><text class="lbl" x="${f1(x1)}" y="${f1(y1)}" text-anchor="middle">${e.src}</text>`;
        sb += `<path class="sk ${e.cls}" d="${d(line.map(F), tB)}"/><text class="lbl" x="${f1(x2)}" y="${f1(y2)}" text-anchor="middle">${e.dst}</text>`;
      });
      svgs[0].innerHTML = sa + '<g class="cellg"></g>';
      svgs[1].innerHTML = sb + '<g class="cellg"></g>';
    }
    function drawCell() {
      const [i, j] = cell, a0 = p.a[0] + i * p.da, b0 = p.b[0] + j * p.db, a1 = a0 + p.da, b1 = b0 + p.db;
      const box = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], img = ring(box, 24).map(F);
      svgs[0].querySelector('.cellg').innerHTML = `<path class="ml-cell" d="${d(box, tA, true)}"/>`;
      svgs[1].querySelector('.cellg').innerHTML = `<path class="ml-cell" d="${d(img, tB, true)}"/>`;
      const sA = p.da * p.db, dA = area(img), [n1, n2] = p.names, J = Math.abs(p.J((a0 + a1) / 2, (b0 + b1) / 2));
      read.innerHTML =
        `<div><span class="k">${L('مساحة الخلية في المستوى الجديد', 'Cell area in the new plane')}</span><span class="v">Δ${n1}·Δ${n2} = ${sA.toFixed(4)}</span></div>` +
        `<div><span class="k">${L('مساحة صورتها في المستوى xy', 'Area of its image in the xy-plane')}</span><span class="v">ΔA = ${dA.toFixed(4)}</span></div>` +
        `<div class="hl"><span class="k">${L('النسبة بينهم = |J| (سعر التحويل)', 'Their ratio = |J| (the exchange rate)')}</span><span class="v">${(dA / sA).toFixed(3)} ≈ ${p.Jtxt ? p.Jtxt(J) : '|J| = ' + J.toFixed(3)}</span></div>`;
    }
    const toSvg = (svg, e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    function pick(q) {
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) return;
      const [na, nb] = counts(), i = Math.floor((q[0] - p.a[0]) / p.da), j = Math.floor((q[1] - p.b[0]) / p.db);
      if (i < 0 || j < 0 || i >= na || j >= nb || (i === cell[0] && j === cell[1])) return;
      cell = [i, j]; drawCell();
    }
    ['pointermove', 'pointerdown'].forEach(ev => {
      svgs[0].addEventListener(ev, e => pick(tA.from(...toSvg(svgs[0], e))));
      svgs[1].addEventListener(ev, e => pick(p.inv(...tB.from(...toSvg(svgs[1], e)))));
    });
    svgs.forEach(svg => {   // الأسهم تحرك الخلية من الكيبورد
      svg.tabIndex = 0;
      svg.addEventListener('keydown', e => {
        const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
        if (!k) return;
        e.preventDefault();
        const [na, nb] = counts();
        cell = [Math.min(na - 1, Math.max(0, cell[0] + k[0])), Math.min(nb - 1, Math.max(0, cell[1] + k[1]))];
        drawCell();
      });
    });
    function use(k) {
      p = P[k]; cell = (p.sel || [0, 0]).slice();
      host.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
      let a = fit(p.a, p.b, p.fit !== 'free'), b = fit(p.view.x, p.view.y, true);
      if (p.fit === 'same') { const s = Math.min(a.s, b.s); a = fit(p.a, p.b, true, s); b = fit(p.view.x, p.view.y, true, s); }
      tA = a; tB = b;
      caps[0].innerHTML = `${L('المستوى الجديد', 'New plane')} <span class="ltr">(${p.names.join(', ')})</span>`;
      caps[1].innerHTML = `${L('المستوى الأصلي', 'Original plane')} <span class="ltr">(x, y)</span>`;
      arrow.innerHTML = (p.arrow || []).join('<br>');
      drawStatic(); drawCell();
    }
    host.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) use(b.dataset.k); });
    use(Object.keys(P)[0]);
  }

  /* ---------- شجرة القوانين: زر يفتحها + خطوط بين البطاقات ---------- */
  function ftree() {
    $$('.ftree').forEach(box => {
      const btn = box.querySelector('.ft-btn'), body = box.querySelector('.ft-body'), ft = box.querySelector('.ft');
      if (!btn || !body || !ft) return;
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'ft-lines'); ft.prepend(svg);
      const draw = () => {
        if (body.hidden) return;
        const r = ft.getBoundingClientRect(); svg.innerHTML = '';
        $$('.ft-n[data-from]', ft).forEach(n => n.dataset.from.split(' ').filter(Boolean).forEach(id => {
          const p = ft.querySelector(`.ft-n[data-id="${id}"]`); if (!p) return;
          const a = p.getBoundingClientRect(), b = n.getBoundingClientRect();
          const x1 = (a.left + a.right) / 2 - r.left, y1 = a.bottom - r.top, x2 = (b.left + b.right) / 2 - r.left, y2 = b.top - r.top;
          if (y2 <= y1 + 4) return;   // نفس السطر بعد الالتفاف: بدون خط
          const m = (y1 + y2) / 2, path = document.createElementNS(NS, 'path');
          path.setAttribute('d', `M${x1} ${y1} C${x1} ${m} ${x2} ${m} ${x2} ${y2}`); svg.append(path);
        }));
      };
      if (window.ResizeObserver) new ResizeObserver(draw).observe(ft); else addEventListener('resize', draw);
      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', () => {
        const open = body.hidden; body.hidden = !open; box.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (open) { draw(); body.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    });
  }

  /* ---------- التشغيل ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    titleAr = document.title;
    root.dataset.titleAr = titleAr;   // track.js يحفظ العنوان العربي حتى لو الصفحة بالإنجليزي
    const steps = [chrome, sectionHeads, steppers, checks, quiz, cards, talk, lab, maplab, ftree];
    steps.forEach(f => { try { f(); } catch (e) { console.error('lecture.js:', f.name, e); } });
    paintTheme();
    applyLang(isEn() ? 'en' : 'ar');
    glueMath(document.body);
    markReady();
  });
})();
