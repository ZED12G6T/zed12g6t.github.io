/* =====================================================================
   hub.js — الأشياء اللي تعتمد عليك في الصفحة الرئيسية:
   1) "كمّل من حيث وقفت": الزر الأساسي وسطر تحته يقول وين وقفت (لو فيه محاضرة فتحتها قبل).
   2) جنب كل محاضرة: ✓ لو خلصتها، أو شريط تقدّم لو قريت جزء، و"وقفت هنا" على آخر وحدة.
   3) الأعداد وترقيم المواد و"أحدث محاضرة" تنحسب من القائمة في index.html بدل ما تنكتب باليد.
   4) ظهور الكلام بهدوء وانت تنزل.
   البيانات يحفظها track.js في localStorage على جهازك بس.
   ===================================================================== */
(function () {
  'use strict';
  const KEY = 'lec-progress-v1';
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

  function read() {
    if (window.HUB_DEMO !== undefined) return window.HUB_DEMO;           // المعاينة تحط بيانات تجريبية
    try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.pages ? d : null; } catch (e) { return null; }
  }
  const keyOf = href => { try { let p = new URL(href, location.href).pathname; if (!/\.html?$/.test(p) && !p.endsWith('/')) p += '.html'; return p; } catch (e) { return href; } };

  /* ---------- العربي ---------- */
  // 1 محاضرة واحدة، 2 محاضرتين، 3-10 محاضرات، 11+ محاضرة
  const count = (n, one, two, few, single) => n === 1 ? (single || `${one} واحدة`) : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${one}`;
  const lecCount = (n, unit) => unit === 'الفصل' ? count(n, 'فصل', 'فصلين', 'فصول', 'فصل واحد') : count(n, 'محاضرة', 'محاضرتين', 'محاضرات');
  function ago(t) {
    const s = (Date.now() - t) / 1000, m = Math.round(s / 60), h = Math.round(s / 3600);
    const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((day0(new Date()) - day0(new Date(t))) / 864e5);
    if (s < 60) return 'الحين';
    if (m < 60) return m === 1 ? 'قبل دقيقة' : m === 2 ? 'قبل دقيقتين' : m <= 10 ? `قبل ${m} دقايق` : `قبل ${m} دقيقة`;
    if (h < 24 && days === 0) return h === 1 ? 'قبل ساعة' : h === 2 ? 'قبل ساعتين' : h <= 10 ? `قبل ${h} ساعات` : `قبل ${h} ساعة`;
    if (days <= 1) return 'أمس';
    if (days === 2) return 'قبل يومين';
    if (days <= 10) return `قبل ${days} أيام`;
    if (days <= 30) return `قبل ${days} يوم`;
    return 'من أكثر من شهر';
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- القائمة من الصفحة نفسها ---------- */
  const subjects = $$('.subj').map(sec => {
    const link = $('h2 a', sec), name = ((link || $('h2', sec) || {}).textContent || '').trim();
    return { sec, name, short: sec.dataset.short || name, unit: sec.dataset.unit || 'المحاضرة', rows: $$('.rows .row', sec), folder: link ? keyOf(link.getAttribute('href')) : '' };
  });
  const rowByKey = new Map();
  for (const s of subjects) s.rows.forEach((a, i) => rowByKey.set(keyOf(a.getAttribute('href')), {
    a, s, i, href: a.getAttribute('href'), n: (($('.no', a) || {}).textContent || '').trim(), t: (($('.tt', a) || {}).textContent || '').trim()
  }));

  /* ---------- 3) الأعداد والترقيم و"أحدث" ---------- */
  function counts() {
    let total = 0;
    subjects.forEach((s, i) => {
      total += s.rows.length;
      const c = $('.count', s.sec); if (c) c.textContent = lecCount(s.rows.length, s.unit);
      const no = $('.idx .no', s.sec), of = $('.idx .of', s.sec);
      if (no) no.textContent = String(i + 1).padStart(2, '0');
      if (of) of.textContent = '/ ' + String(subjects.length).padStart(2, '0');
      const L = $('.latest', s.sec), nw = s.rows.find(a => a.classList.contains('new')) || s.rows[s.rows.length - 1];
      if (L && nw) L.innerHTML = ` · أحدث ${s.unit === 'الفصل' ? 'فصل' : 'محاضرة'}: <b>${esc(($('.tt', nw) || nw).textContent.trim())}</b>`;
    });
    const n = $('.eyebrow .n');
    if (n) n.textContent = `${count(subjects.length, 'مادة', 'مادتين', 'مواد')} · ${count(total, 'محاضرة', 'محاضرتين', 'محاضرات')}`;
  }

  /* ---------- وش هالصفحة اللي فتحتها؟ ---------- */
  function info(key, e) {
    const hit = rowByKey.get(key);
    const s = hit ? hit.s : subjects.find(x => x.folder && key.startsWith(x.folder));
    const title = (e.title || '').replace(/^ملخص\s+/, '').trim();
    const cut = title.indexOf(' - ');
    return { key, e, hit, s, topic: hit ? hit.t : (cut > 0 ? title.slice(cut + 3) : title) };
  }

  /* ---------- 2) حالة كل محاضرة ---------- */
  function marks(list) {
    for (const x of rowByKey.values()) {
      x.a.classList.remove('done', 'part', 'here'); x.a.style.removeProperty('--p'); x.a.removeAttribute('aria-label');
    }
    const seen = new Set();
    for (const x of list) {
      if (!x.hit || seen.has(x.key)) continue;
      seen.add(x.key);
      const p = Math.min(1, x.e.max || 0), a = x.hit.a;
      if (p >= .95) a.classList.add('done');
      else { a.classList.add('part'); a.style.setProperty('--p', Math.max(.06, p).toFixed(3)); }
      a.setAttribute('aria-label', `${x.hit.s.unit} ${x.hit.n}: ${x.hit.t}، قريت ${Math.round(p * 100)}%`);
    }
    const top = list[0];
    if (top && top.hit && (top.e.max || 0) < .95) top.hit.a.classList.add('here');
    for (const s of subjects) {
      const r = $('.read', s.sec); if (!r) continue;
      const done = s.rows.filter(a => a.classList.contains('done')).length;
      r.textContent = !done ? '' : done === s.rows.length ? ' · خلّصتها كلها' : ` · خلّصت ${done === 1 ? 'وحدة' : done === 2 ? 'ثنتين' : done} منها`;
    }
  }

  /* ---------- 1) كمّل من حيث وقفت ---------- */
  const pri = $('.hero .ctas .pri'), ghost = $('.hero .ctas .ghost'), line = $('.hero .resume'), pill = $('.top .pill');
  const def = pri && ghost ? { pri: [pri.getAttribute('href'), pri.textContent], ghost: [ghost.getAttribute('href'), ghost.textContent] } : null;
  function resume(list) {
    if (!def) return;
    if (!list.length) {
      pri.setAttribute('href', def.pri[0]); pri.textContent = def.pri[1];
      ghost.setAttribute('href', def.ghost[0]); ghost.textContent = def.ghost[1];
      if (line) line.hidden = true; if (pill) pill.hidden = true;
      return;
    }
    const x = list[0], e = x.e, p = Math.min(1, e.max || e.pct || 0), short = x.s ? x.s.short : '';
    const unit = x.s ? x.s.unit : 'المحاضرة';
    let go = x.key + '#resume', btn, text, pct = Math.round(p * 100);
    if (p < .95) {
      btn = x.hit ? `كمّل ${short} · ${x.hit.n} ←` : `كمّل ${short || 'من حيث وقفت'} ←`;
      text = `${x.hit ? '' : `«${esc(x.topic)}» · `}وقفت عند «${esc(e.secName || 'البداية')}» · ${esc(ago(e.t))} · <bdi dir="ltr">${pct}%</bdi>`;
    } else {
      const next = x.hit && x.hit.s.rows[x.hit.i + 1], nx = next && rowByKey.get(keyOf(next.getAttribute('href')));
      if (nx) {
        go = nx.href; pct = 0;
        btn = `ابدأ ${short} · ${nx.n} ←`;
        text = `خلّصت ${unit} ${esc(x.hit.n)} ${esc(ago(e.t))}، اللي بعدها «${esc(nx.t)}»`;
      } else {
        go = x.key; pct = 100;
        btn = `راجع ${short}${x.hit ? ` · ${x.hit.n}` : ''} ←`;
        text = x.hit ? `خلّصت آخر ${unit === 'الفصل' ? 'فصل' : 'محاضرة'} نزلت · ${esc(ago(e.t))}` : `«${esc(x.topic)}» · قريتها كاملة · ${esc(ago(e.t))}`;
      }
    }
    pri.setAttribute('href', go); pri.textContent = btn;
    ghost.setAttribute('href', '#subjects'); ghost.textContent = 'تصفح المواد ↓';
    if (line) {
      line.innerHTML = `${pct ? `<span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span>` : ''}<span>${text}</span>`;
      line.hidden = false;
    }
    if (pill) { pill.setAttribute('href', go); pill.hidden = false; }
  }

  function render() {
    const d = read();
    const list = d ? Object.entries(d.pages).filter(([, e]) => e && e.t).sort((a, b) => b[1].t - a[1].t).map(([k, e]) => info(k, e)).filter(x => x.hit || x.s) : [];
    marks(list); resume(list);
  }

  /* ---------- 4) الظهور ---------- */
  function reveal() {
    const els = $$('main .copy, .rows .row');
    if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12 });
    els.forEach(el => io.observe(el));
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
  }

  counts();
  render();
  reveal();
  addEventListener('pageshow', ev => { if (ev.persisted) render(); });   // رجعت للصفحة بزر الرجوع
  addEventListener('storage', ev => { if (ev.key === KEY) render(); });   // قريت في تبويب ثاني
  addEventListener('hub-demo', render);                                   // المعاينة غيّرت البيانات
  setInterval(() => { if (line && !line.hidden) render(); }, 60000);      // "قبل دقيقتين" تتحدث
})();
