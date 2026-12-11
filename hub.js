/* =====================================================================
   hub.js — الأشياء اللي تعتمد عليك في الصفحة الرئيسية:
   1) "كمّل من حيث وقفت": زر وسطر تحته يقول وين وقفت (لو فيه محاضرة فتحتها قبل).
   2) حالة كل محاضرة: خلصتها، أو قريت جزء (النسبة)، و"وقفت هنا" على آخر وحدة، و"جديد" على أحدث وحدة.
   3) أزرار المواد فوق: تضوّي قطعة المادة في المخ، ولما تضغطها تنقلك للمادة بدل ما تنزل.
   4) ظهور المادة وانت توصل لها، وترقيم المواد.
   البيانات يحفظها track.js في localStorage على جهازك بس.
   ===================================================================== */
(function () {
  'use strict';
  const KEY = 'lec-progress-v1';
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function read() {
    if (window.HUB_DEMO !== undefined) return window.HUB_DEMO;           // المعاينة تحط بيانات تجريبية
    try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.pages ? d : null; } catch (e) { return null; }
  }
  const keyOf = href => { try { let p = new URL(href, location.href).pathname; if (!/\.html?$/.test(p) && !p.endsWith('/')) p += '.html'; return p; } catch (e) { return href; } };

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
  for (const s of subjects) s.rows.forEach((a, i) => {
    a.style.setProperty('--i', i);
    rowByKey.set(keyOf(a.getAttribute('href')), { a, s, i, href: a.getAttribute('href'), n: (($('.no', a) || {}).textContent || '').trim(), t: (($('.tt', a) || {}).textContent || '').trim() });
  });

  /* ---------- الترقيم، وشريط التقدّم المقسّم، وتقسيم اسم المادة لكلمات (للظهور) ---------- */
  subjects.forEach((s, i) => {
    const no = $('.idx .no', s.sec), of = $('.idx .of', s.sec);
    if (no) no.textContent = String(i + 1).padStart(2, '0');
    if (of) of.textContent = '/ ' + String(subjects.length).padStart(2, '0');
    const rows = $('.rows', s.sec);
    if (rows && !$('.seg', s.sec)) {
      const seg = document.createElement('div'); seg.className = 'seg'; seg.setAttribute('aria-hidden', 'true');
      seg.innerHTML = s.rows.map(() => '<i></i>').join(''); rows.before(seg); s.seg = $$('i', seg);
    }
    const a = $('h2 a', s.sec);
    if (a && !$('.w', a)) a.innerHTML = a.textContent.trim().split(/\s+/).map((w, k) => `<span class="w" style="--w:${k}">${esc(w)}</span>`).join(' ');
  });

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
      x.a.classList.remove('done', 'part', 'here'); x.a.style.removeProperty('--p'); x.a.removeAttribute('data-pct'); x.a.removeAttribute('aria-label');
    }
    const seen = new Set();
    for (const x of list) {
      if (!x.hit || seen.has(x.key)) continue;
      seen.add(x.key);
      const p = Math.min(1, x.e.max || 0), a = x.hit.a, pc = Math.round(p * 100);
      if (p >= .95) a.classList.add('done');
      else { a.classList.add('part'); a.style.setProperty('--p', Math.max(.04, p).toFixed(3)); a.dataset.pct = Math.max(1, pc); }
      a.setAttribute('aria-label', `${x.hit.s.unit} ${x.hit.n}: ${x.hit.t}، ${p >= .95 ? 'خلصتها' : `قريت ${pc}%`}`);
    }
    const top = list[0];
    if (top && top.hit && (top.e.max || 0) < .95) top.hit.a.classList.add('here');
    for (const s of subjects) {
      if (s.seg) s.rows.forEach((a, i) => {
        const g = s.seg[i]; g.className = ['done', 'part', 'here'].filter(c => a.classList.contains(c)).join(' ');
        g.style.setProperty('--p', a.style.getPropertyValue('--p') || 0);
      });
      const done = s.rows.filter(a => a.classList.contains('done')).length;
      const chip = $(`.subnav a[href="#${s.sec.id}"]`);
      if (chip) chip.style.setProperty('--sp', s.rows.length ? (done / s.rows.length).toFixed(3) : 0);
    }
  }

  /* ---------- 1) كمّل من حيث وقفت ---------- */
  const ctas = $('.hero .ctas'), pri = $('.hero .ctas .pri'), line = $('.hero .resume'), pill = $('.top .pill');
  function resume(list) {
    if (!pri) return;
    if (!list.length) { if (ctas) ctas.hidden = true; if (line) line.hidden = true; if (pill) pill.hidden = true; return; }
    const x = list[0], e = x.e, p = Math.min(1, e.max || e.pct || 0), short = x.s ? x.s.short : '';
    const unit = x.s ? x.s.unit : 'المحاضرة';
    let go = x.key + '#resume', btn, text, pct = Math.round(p * 100);
    if (p < .95) {
      btn = x.hit ? `كمّل ${short} · ${x.hit.n}` : `كمّل ${short || 'من حيث وقفت'}`;
      text = `${x.hit ? '' : `«${esc(x.topic)}» · `}وقفت عند «${esc(e.secName || 'البداية')}» · ${esc(ago(e.t))} · <bdi dir="ltr">${pct}%</bdi>`;
    } else {
      const next = x.hit && x.hit.s.rows[x.hit.i + 1], nx = next && rowByKey.get(keyOf(next.getAttribute('href')));
      if (nx) {
        go = nx.href; pct = 0;
        btn = `ابدأ ${short} · ${nx.n}`;
        text = `خلّصت ${unit} ${esc(x.hit.n)} ${esc(ago(e.t))}، اللي بعدها «${esc(nx.t)}»`;
      } else {
        go = x.key; pct = 100;
        btn = `راجع ${short}${x.hit ? ` · ${x.hit.n}` : ''}`;
        text = x.hit ? `خلّصت آخر ${unit === 'الفصل' ? 'فصل' : 'محاضرة'} نزلت · ${esc(ago(e.t))}` : `«${esc(x.topic)}» · قريتها كاملة · ${esc(ago(e.t))}`;
      }
    }
    pri.setAttribute('href', go); pri.textContent = btn + ' ←';
    if (ctas) ctas.hidden = false;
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

  /* ---------- 3) ينقلك للمادة: الكلام يختفي لحظة، والنقاط تتفكك وتتركّب شكل المادة (home.js) ---------- */
  function go(target) {
    const sec = target.classList.contains('sec') ? target : $('.sec', target) || target;
    dispatchEvent(new CustomEvent('hub-jump', { detail: { to: sec } }));
    const land = () => { window.scrollTo({ top: sec.getBoundingClientRect().top + scrollY, behavior: 'instant' }); };
    if (calm) { land(); return; }
    document.body.classList.add('jumping');
    setTimeout(() => { land(); requestAnimationFrame(() => document.body.classList.remove('jumping')); }, 260);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1)), t = id && document.getElementById(id);
    if (!t) return;
    e.preventDefault(); go(t);
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  });

  // أزرار المواد وقطع المخ
  const chips = $$('.subnav a[data-lobe]');
  const hi = n => dispatchEvent(new CustomEvent('brain-hi', { detail: { lobe: n } }));
  chips.forEach(c => {
    const n = +c.dataset.lobe;
    c.addEventListener('pointerenter', () => hi(n)); c.addEventListener('focus', () => hi(n));
    c.addEventListener('pointerleave', () => hi(-1)); c.addEventListener('blur', () => hi(-1));
  });
  addEventListener('brain-cycle', e => chips.forEach(c => c.classList.toggle('glow', +c.dataset.lobe === e.detail.lobe)));

  /* ---------- 4) الظهور ---------- */
  function reveal() {
    const els = $$('main .copy, .rows .row');
    if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); $$('.subj h2').forEach(h => h.classList.add('on')); return; }
    const io = new IntersectionObserver(es => {
      let k = 0;
      es.forEach(en => { if (en.isIntersecting) { en.target.style.setProperty('--k', k++); en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: .12 });
    els.forEach(el => io.observe(el));
    // اسم المادة يظهر من جديد كل ما توصل لها
    const ho = new IntersectionObserver(es => es.forEach(en => en.target.classList.toggle('on', en.isIntersecting)), { threshold: .6 });
    $$('.subj h2').forEach(h => ho.observe(h));
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
  }

  render();
  reveal();
  if (location.hash && location.hash !== '#resume') { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) setTimeout(() => go(t), 400); }
  addEventListener('pageshow', ev => { if (ev.persisted) render(); });   // رجعت للصفحة بزر الرجوع
  addEventListener('storage', ev => { if (ev.key === KEY) render(); });   // قريت في تبويب ثاني
  addEventListener('hub-demo', render);                                   // المعاينة غيّرت البيانات
  setInterval(() => { if (line && !line.hidden) render(); }, 60000);      // "قبل دقيقتين" تتحدث
})();
