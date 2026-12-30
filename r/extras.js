// زر الفاتح والغامق، القفز داخل الفيديو، ورسمة t و T
export function extras(main) {
  const root = document.documentElement, th = main.querySelector('#th'), name = () => { th.textContent = root.classList.contains('lt') ? 'غامق' : 'فاتح'; };
  let redraw = () => {};
  name(); th.addEventListener('click', () => { const on = root.classList.toggle('lt'); try { localStorage.setItem('r-light', on ? '1' : '0'); } catch (e) {} name(); redraw(); });
  main.querySelectorAll('.v button[data-t]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault(); const v = b.closest('.more').querySelector('video'), t = +b.dataset.t, go = () => { v.currentTime = t; v.play().catch(() => {}); };
    v.scrollIntoView({ block: 'center' }); if (v.readyState) go(); else { v.addEventListener('loadedmetadata', go, { once: true }); v.load(); }
  }));
  // القانون الطويل يصغر لين يدخل في الشاشة، والباقي يتمرر بالإصبع
  const fit = box => box.querySelectorAll('.eq').forEach(e => { const k = e.querySelector('.katex'); if (!k || !e.clientWidth) return; k.style.fontSize = ''; const r = e.clientWidth / e.scrollWidth; if (r < .995) k.style.fontSize = Math.max(14, parseFloat(getComputedStyle(k).fontSize) * r * .985) + 'px'; });
  const all = () => fit(main); document.fonts.ready.then(all); addEventListener('resize', all); main.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => d.open && fit(d)));
  const c = main.querySelector('#tc'); if (!c) return;
  const g = c.getContext('2d'), s = main.querySelector('#ts'), o1 = main.querySelector('#t1'), o3 = main.querySelector('#t3'), play = main.querySelector('#tp'), T = 62.8319; let raf = 0, last = 0;
  const frac = u => ({ 0: '0', 0.25: 'π/2', 0.5: 'π', 1: '2π' }[u] || (u * 2).toFixed(2) + 'π');
  redraw = () => {
    const u = +s.value, W = c.clientWidth, H = 230, d = Math.min(3, devicePixelRatio || 1), cs = getComputedStyle(root), k = n => cs.getPropertyValue(n).trim(); if (!W) return;
    if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); } c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const x0 = 34, w = (W - x0 - 34) / 2, y = 122, A = 52, f = x => y - A * Math.cos(2 * Math.PI * (x - x0) / w), x = x0 + w * u;
    const line = (a, b, e, h, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(a, b); g.lineTo(e, h); g.stroke(); }, txt = (t, a, b, col, z) => { g.fillStyle = col; g.font = `700 ${z}px Mono,Consolas,monospace`; g.textAlign = 'center'; g.direction = 'ltr'; g.fillText(t, a, b); };
    const wave = (e, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let q = x0; q <= e; q += 2) g.lineTo(q, f(q)); g.lineTo(e, f(e)); g.stroke(); };
    line(x0 - 14, y, W - 14, y, k('--l'), 2); line(x0, 40, x0, 186, k('--l'), 2); wave(x0 + 2 * w, k('--l'), 3); wave(x, k('--a'), 5); line(x, y, x, f(x), k('--a'), 2);
    g.fillStyle = k('--a'); g.beginPath(); g.arc(x, f(x), 8, 0, 7); g.fill();
    const Y = k('--y'); line(x0, 46, x0 + w, 46, Y, 3); line(x0, 38, x0, 54, Y, 3); line(x0 + w, 38, x0 + w, 54, Y, 3); txt('T = 62.83 ns', x0 + w / 2, 32, Y, 16);
    line(x0, 196, Math.max(x0 + 2, x), 196, k('--a'), 6); txt('t = ' + (u * T).toFixed(1) + ' ns', Math.min(W - 70, Math.max(x0 + 52, (x0 + x) / 2)), 222, k('--a'), 16);
    o1.textContent = (u * T).toFixed(2); o3.textContent = frac(u);
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; play.textContent = '▶'; }, step = n => { s.value = (+s.value + (n - last) / 5000) % 2; last = n; redraw(); raf = requestAnimationFrame(step); };
  s.addEventListener('input', () => { stop(); redraw(); });
  main.querySelectorAll('.tr button[data-u]').forEach(b => b.addEventListener('click', () => { stop(); s.value = b.dataset.u; redraw(); }));
  play.addEventListener('click', () => { if (raf) return stop(); play.textContent = 'II'; last = performance.now(); raf = requestAnimationFrame(step); });
  new ResizeObserver(redraw).observe(c); document.fonts.ready.then(redraw);
}
