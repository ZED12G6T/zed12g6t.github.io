/* =====================================================================
   hub.js — الأشياء اللي تعتمد عليك في الصفحة الرئيسية:
   1) بطاقة "كمّل من حيث وقفت" مكان زر "تصفح المواد" (لو فيه محاضرة فتحتها قبل).
   2) دائرة تقدم حول رقم كل محاضرة قريتها، ونقطة على آخر وحدة.
   3) عدد المواد والمحاضرات في أعلى الصفحة يتحسب من القائمة بدل ما يتكتب باليد.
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
  // 1 محاضرة، 2 محاضرتين، 3-10 محاضرات، 11+ محاضرة
  const count = (n, one, two, few) => n === 1 ? `${one} واحدة` : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${one}`;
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
  const subjects = $$('.subj').map(card => {
    const chips = $$('.lects a', card);
    return { card, chips, name: ($('h3', card) || {}).textContent || '', icon: $('.tile svg', card), folder: keyOf($('.tile', card).getAttribute('href')) };
  });
  const chipByKey = new Map();
  for (const s of subjects) s.chips.forEach((a, i) => chipByKey.set(keyOf(a.getAttribute('href')), { a, s, i }));

  /* ---------- 3) العدد في أعلى الصفحة وفي كل بطاقة ---------- */
  function counts() {
    let total = 0;
    for (const s of subjects) {
      total += s.chips.length;
      const c = $('.count', s.card);
      if (c) c.textContent = c.textContent.replace(/^\s*\d+\s+محاضر(ة|ات)(\s+واحدة)?/, count(s.chips.length, 'محاضرة', 'محاضرتين', 'محاضرات'));
    }
    const pill = $('.pill-count .n');
    if (pill) pill.textContent = `${count(subjects.length, 'مادة', 'مادتين', 'مواد')} · ${count(total, 'محاضرة', 'محاضرتين', 'محاضرات')}`;
  }

  /* ---------- 1) و 2) ---------- */
  function lectureInfo(key, e) {
    const hit = chipByKey.get(key);
    const title = (e.title || '').replace(/^ملخص\s+/, '');
    const cut = title.indexOf(' - ');
    const label = hit ? (hit.a.dataset.label || hit.a.getAttribute('aria-label')) : (cut > 0 ? title.slice(0, cut) : title);
    const topic = cut > 0 ? title.slice(cut + 3) : '';
    const s = hit ? hit.s : subjects.find(x => key.startsWith(x.folder));
    return { key, e, hit, label, topic, subject: s ? s.name.trim() : '', icon: s && s.icon, short: hit ? `${s.name.replace(/\s*\(.*\)/, '').trim()} (${/الفصل/.test(label) ? 'ف' : 'م'} ${hit.a.textContent.trim()})` : label };
  }

  function rings(list) {
    for (const s of subjects) for (const a of s.chips) {
      a.classList.remove('seen', 'done', 'last'); a.style.removeProperty('--p');
      if (a.dataset.label) a.setAttribute('aria-label', a.dataset.label);
    }
    list.forEach((x, i) => {
      if (!x.hit) return;
      const p = Math.max(.06, Math.min(1, x.e.max || 0));
      x.hit.a.classList.add('seen'); x.hit.a.style.setProperty('--p', p.toFixed(3));
      if (p >= .95) x.hit.a.classList.add('done');
      if (i === 0) x.hit.a.classList.add('last');
      const base = x.hit.a.dataset.label || x.hit.a.getAttribute('aria-label') || '';
      x.hit.a.dataset.label = base;
      x.hit.a.setAttribute('aria-label', `${base}، قريت ${Math.round(p * 100)}%`);
    });
  }

  function card(list) {
    const old = $('.resume'); if (old) old.remove();
    const cta = $('.hero .cta');
    if (!list.length) { if (cta) cta.hidden = false; return; }
    const x = list[0], e = x.e, done = (e.max || 0) >= .95;
    let go = x.key + '#resume', kicker = 'كمّل من حيث وقفت', btn = 'كمّل', title = `${x.subject} · ${x.label}`;
    let at = e.secName ? `وقفت عند: ${e.secName}` : 'من البداية';
    let pct = Math.round(Math.min(1, e.max || e.pct || 0) * 100);
    if (done) {
      const next = x.hit && x.hit.s.chips[x.hit.i + 1];
      if (next) {
        go = next.getAttribute('href'); kicker = `خلّصت ${x.label}، اللي بعدها`; btn = 'ابدأ';
        title = `${x.subject} · ${next.dataset.label || next.getAttribute('aria-label')}`; at = 'ما فتحتها للحين'; pct = 0;
      } else { go = x.key; kicker = 'خلّصت آخر محاضرة نزلت'; btn = 'راجعها'; at = 'قريتها كاملة'; pct = 100; }
    }
    const more = list.slice(1, 3).map(y => `<a href="${esc(y.key)}#resume">${esc(y.short)}</a>`);
    const el = document.createElement('div');
    el.className = 'resume'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'كمّل من حيث وقفت');
    el.innerHTML = `
      <a class="r-main" href="${esc(go)}">
        <span class="r-tile" aria-hidden="true">${x.icon ? x.icon.outerHTML : ''}</span>
        <span class="r-text">
          <span class="r-k">${esc(kicker)}</span>
          <b class="r-title">${esc(title)}</b>
          ${x.topic && !done ? `<span class="r-topic">${esc(x.topic)}</span>` : ''}
          <span class="r-at">${esc(at)} · ${esc(ago(e.t))}</span>
        </span>
        <span class="r-go">${esc(btn)} <i>←</i></span>
      </a>
      <div class="r-bar" aria-label="قريت ${pct}%"><i><b style="width:${pct}%"></b></i><span>${pct}%</span></div>
      <p class="r-more">${more.length ? `وقبلها: ${more.join(' · ')} · ` : ''}<a href="#subjects">أو تصفّح كل المواد ↓</a></p>`;
    if (cta) { cta.hidden = true; cta.after(el); } else $('.hero').append(el);
  }

  function render() {
    const d = read();
    const list = d ? Object.entries(d.pages).filter(([, e]) => e && e.t).sort((a, b) => b[1].t - a[1].t).map(([k, e]) => lectureInfo(k, e)).filter(x => x.hit || x.subject) : [];
    rings(list); card(list);
  }

  counts();
  render();
  addEventListener('pageshow', ev => { if (ev.persisted) render(); });   // رجعت للصفحة بزر الرجوع
  addEventListener('storage', ev => { if (ev.key === KEY) render(); });   // قريت في تبويب ثاني
  addEventListener('hub-demo', render);                                   // المعاينة غيّرت البيانات
  setInterval(() => { const t = $('.resume .r-at'); if (t) render(); }, 60000);   // "قبل دقيقتين" تتحدث
})();
