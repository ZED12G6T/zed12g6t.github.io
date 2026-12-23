/* figs.js — حركة رسومات المتجهات: الرسم أول ما تظهر، ومؤشر القيم، والشريحة المتحركة */
(() => {
  const NS = 'http://www.w3.org/2000/svg', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sum = (n, f) => { let s = 0; for (let k = 1; k <= n; k++) s += f(k); return s; };
  const fn = e => { const g = Function('x', 'sum', `with(Math){return ${e}}`); return x => g(x, sum); };   // المعادلات من ملفاتنا نحن (data-fg)
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
  const ease = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
  // يحرك قيمة من a إلى b، ويوقف لو لمس المستخدم الرسمة
  const glide = (st, a, b, ms, step, done) => { const t0 = performance.now(), id = ++st.run; const f = t => { if (id !== st.run) return; const k = Math.min(1, (t - t0) / ms); step(a + (b - a) * ease(k)); k < 1 ? requestAnimationFrame(f) : done && done(); }; requestAnimationFrame(f); };
  const at = (svg, e) => { const m = svg.getScreenCTM(); return { x: (e.clientX - m.e) / m.a, y: (e.clientY - m.f) / m.d }; };

  function tracer(fig, svg, d) {
    const fs = d.f.map(([e, n, c]) => ({ f: fn(e), n, c })), st = { run: 0 }, g = el('g', { class: 'tr' }, svg), H = svg.viewBox.baseVal.height;
    const ln = el('path', { d: `M0 14V${H - 14}` }, g), dots = fs.map(o => el('circle', { r: 5.5, style: `--c:var(${o.c})` }, g));
    const chip = document.createElement('div'); chip.className = 'fg-read'; chip.setAttribute('aria-hidden', 'true'); fig.append(chip);
    const show = on => { g.classList.toggle('on', on); chip.classList.toggle('on', on); };
    const num = (v, u = '') => (Math.abs(v) < .005 ? 0 : v).toFixed(2).replace('-', '−') + u;
    const set = x => {
      x = Math.max(d.a, Math.min(d.b, x)); const px = d.ox + x * d.ux; ln.setAttribute('transform', `translate(${px} 0)`);
      let h = `<span>x = ${d.pi ? num(x / Math.PI, 'π') : num(x)}</span>`;
      fs.forEach((o, i) => { const y = o.f(x), ok = Math.abs(y) < (d.max || 1e3); dots[i].style.display = ok ? '' : 'none'; if (ok) { dots[i].setAttribute('cx', px); dots[i].setAttribute('cy', d.oy - y * d.uy); } h += `<i style="--c:var(${o.c})">${o.n} = ${Math.abs(y) < 50 ? num(y, d.u) : '∞'}</i>`; });
      chip.innerHTML = h;
    };
    const mv = e => { st.run++; set((at(svg, e).x - d.ox) / d.ux); show(true); };
    svg.addEventListener('pointermove', mv); svg.addEventListener('pointerdown', mv);
    svg.addEventListener('pointerleave', () => { st.run++; show(false); });
    return () => { show(true); glide(st, d.a, d.b, 3600, set, () => show(false)); };
  }
  function strip(svg, d) {
    const p = svg.querySelector('.st'), tag = svg.querySelector('.st-l'), lo = fn(d.lo), hi = fn(d.hi), st = { run: 0 }, base = tag && tag.getAttribute('transform'), flat = d.ax === 'y'; let cur = d.at;
    // طرف الشريحة مقصوص من المنحنى نفسه، فتركب عليه بالضبط مهما كان ميله
    const edge = (f, v) => Array.from({ length: 9 }, (_, i) => { const s = v + (i / 8 - .5) * d.w / Math.abs(flat ? d.uy : d.ux); return flat ? [d.ox + f(s) * d.ux, d.oy - s * d.uy] : [d.ox + s * d.ux, d.oy - f(s) * d.uy]; });
    const set = v => {
      cur = v = Math.max(d.a, Math.min(d.b, v));
      p.setAttribute('d', 'M' + [...edge(lo, v), ...edge(hi, v).reverse()].map(q => q.map(n => +n.toFixed(2)).join(' ')).join('L') + 'Z');
      if (tag) tag.setAttribute('transform', `translate(${flat ? 0 : (v - d.at) * d.ux} ${flat ? (d.at - v) * d.uy : 0}) ${base}`);
    };
    set(d.at);
    const mv = e => { st.run++; const q = at(svg, e); set(d.ax === 'y' ? (d.oy - q.y) / d.uy : (q.x - d.ox) / d.ux); };
    svg.addEventListener('pointermove', mv); svg.addEventListener('pointerdown', mv);
    svg.addEventListener('pointerleave', () => glide(st, cur, d.at, 500, set));
    return () => glide(st, d.a, d.b, 2400, set, () => glide(st, d.b, d.at, 900, set));
  }

  const start = () => {
    const figs = [...document.querySelectorAll('.fig.plate')], play = new Map();
    for (const f of figs) {
      if (f.dataset.fg) { const d = JSON.parse(f.dataset.fg), svg = f.querySelector('svg.fg'); play.set(f, d.tr ? tracer(f, svg, d.tr) : strip(svg, d.st)); }
      if (!calm && f.getBoundingClientRect().top > innerHeight * .8) f.classList.add('wait');
    }
    if (calm || !('IntersectionObserver' in window)) return figs.forEach(f => f.classList.remove('wait'));
    const io = new IntersectionObserver(es => es.forEach(e => {
      const f = e.target; f.classList.toggle('live', e.isIntersecting && f.dataset.done === '1');
      if (!e.isIntersecting || f.dataset.done) return;
      f.dataset.done = '0'; const was = f.classList.contains('wait'); f.classList.remove('wait'); if (was) f.classList.add('draw');
      setTimeout(() => { f.classList.remove('draw'); f.dataset.done = '1'; f.classList.add('live'); if (play.has(f)) play.get(f)(); }, was ? 2200 : 700);
    }), { threshold: .35 });
    figs.forEach(f => io.observe(f));
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
