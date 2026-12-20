/* Перехід між першим екраном і карткою «Про Redagalus», очі помічника, світло на великому слові. */
(() => {
  const $ = id => document.getElementById(id), B = document.body, still = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const pages = $('pages'), hero = $('hero'), about = $('about'), sheet = $('sheet'), more = $('more'), q = $('q');
  const away = () => B.classList.contains('chat') || B.classList.contains('check');

  /* Картка їде за пружиною, тому рух не обривається, навіть якщо передумати на півдорозі */
  let p = 0, v = 0, to = 0, raf = 0, t0 = 0, drag = null;
  const draw = () => pages.style.setProperty('--p', p.toFixed(4));
  function step(t) { const dt = Math.min(.032, (t - t0) / 1000 || .016); t0 = t; for (let i = 0; i < 2; i++) { v += ((to - p) * 95 - v * 18.6) * dt / 2; p += v * dt / 2; }
    if (Math.abs(to - p) < .0006 && Math.abs(v) < .004) { p = to; v = 0; raf = 0; draw(); return; } draw(); raf = requestAnimationFrame(step); }
  const run = () => { if (still.matches) { p = to; v = 0; return draw(); } if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(step); } };
  const seen = () => about.classList.add('seen');
  function go(open, focus) { to = open ? 1 : 0; pages.classList.toggle('open', open); more.setAttribute('aria-expanded', open); sheet.inert = !open; hero.inert = open; more.inert = open;
    if (open) { seen(); q.blur(); shine(); } else sheet.scrollTo({ top: 0, behavior: 'smooth' });
    if (focus) (open ? $('backUp') : more).focus({ preventScroll: true }); run(); }
  more.onclick = e => go(true, e.detail === 0); $('backUp').onclick = e => go(false, e.detail === 0);
  addEventListener('keydown', e => { if (away()) return; if (e.key === 'Escape' && to && !document.querySelector('.pop')) go(false, true); else if (e.key === 'PageDown' && !to && e.target !== q) { e.preventDefault(); go(true, true); } else if (e.key === 'PageUp' && to && sheet.scrollTop <= 0) { e.preventDefault(); go(false, true); } });

  // коліщатко й тачпад: один жест, один екран
  let sum = 0, lock = 0, quiet;
  const low = () => hero.scrollTop + hero.clientHeight >= hero.scrollHeight - 2;
  pages.addEventListener('wheel', e => { if (away() || e.ctrlKey || e.target.closest('#sug') || e.target === q && q.scrollHeight > q.clientHeight + 2) return;
    clearTimeout(quiet); quiet = setTimeout(() => { sum = 0; lock = 0; }, 140);
    if (lock) { if (!to || sheet.scrollHeight <= sheet.clientHeight + 2) e.preventDefault(); return; }
    const d = e.deltaY * (e.deltaMode === 1 ? 16 : 1); if (to ? d > 0 || sheet.scrollTop > 0 : d < 0 || !low()) { sum = 0; return; }
    e.preventDefault(); sum += d; if (Math.abs(sum) > 24) { lock = 1; go(!to); } }, { passive: false });

  // палець веде картку за собою
  pages.addEventListener('touchstart', e => { if (away() || e.touches.length > 1 || e.target.closest('#sug') || document.activeElement === q) return; const t = e.touches[0]; drag = { x: t.clientX, y: t.clientY, p, on: 0, l: t.clientY, at: e.timeStamp, s: 0 }; }, { passive: true });
  pages.addEventListener('touchmove', e => { if (!drag) return; const t = e.touches[0], dy = t.clientY - drag.y, dx = t.clientX - drag.x;
    if (!drag.on) { if (Math.abs(dy) < 7) return; if (Math.abs(dx) > Math.abs(dy) || (to ? dy < 0 || sheet.scrollTop > 0 : dy > 0 || !low())) { drag = null; return; } drag.on = 1; drag.y = t.clientY; drag.p = p; cancelAnimationFrame(raf); raf = 0; seen(); }
    e.preventDefault(); const H = about.offsetHeight - more.offsetHeight, x = drag.p - (t.clientY - drag.y) / H; p = x < 0 ? x * .25 : x > 1 ? 1 + (x - 1) * .12 : x;
    const dt = e.timeStamp - drag.at; if (dt > 0) drag.s = .7 * -(t.clientY - drag.l) / dt / H * 1000 + .3 * drag.s; drag.l = t.clientY; drag.at = e.timeStamp; draw(); }, { passive: false });
  const drop = e => { if (!drag) return; const d = drag; drag = null; if (!d.on) return; const s = e.timeStamp - d.at > 90 ? 0 : d.s; v = clamp(s, -5, 5); go(Math.abs(s) > .55 ? s > 0 : p > (to ? .72 : .28)); };
  pages.addEventListener('touchend', drop); pages.addEventListener('touchcancel', drop);

  /* Довідка: три вкладки в одній рамці сталої висоти */
  const tabs = [...document.querySelectorAll('#faq [role=tab]')], show = (n, f) => { $('faq').style.setProperty('--t', n); tabs.forEach((t, i) => { const on = i === n, x = $('f' + i); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; x.classList.toggle('on', on); x.inert = !on; }); if (f) tabs[n].focus(); };
  tabs.forEach((t, i) => { t.onclick = () => show(i); t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show((i + d + 3) % 3, 1); } }; });

  /* Світло на слові: іде за вказівником, а без нього повільно пливе саме */
  const word = $('word'), G = [$('light'), $('haze')], c = { x: 500, y: 100, a: 0 }, g = { x: 500, y: 100 }; let hand = 0, lit = 0;
  function glow(t) { lit = 0; if (!to && p < .02 || away()) { c.a = 0; return; }
    if (!hand) { g.x = 500 + 430 * Math.sin(t / 2600); g.y = 100 + 40 * Math.sin(t / 1700); }
    const k = hand ? .16 : .05; c.x += (g.x - c.x) * k; c.y += (g.y - c.y) * k; c.a += ((hand ? 1 : .62) - c.a) * .06;
    G.forEach(e => { e.setAttribute('cx', c.x.toFixed(1)); e.setAttribute('cy', c.y.toFixed(1)); }); word.style.setProperty('--lit', c.a.toFixed(3)); lit = requestAnimationFrame(glow); }
  function shine() { if (still.matches) return word.style.setProperty('--lit', .6); if (!lit) lit = requestAnimationFrame(glow); }
  sheet.addEventListener('pointermove', e => { const r = word.getBoundingClientRect(); hand = e.clientY > r.top - 60; if (hand) { g.x = 1000 * (e.clientX - r.left) / r.width; g.y = 206 * (e.clientY - r.top) / r.height; } });
  ['pointerleave', 'pointerup', 'pointercancel'].forEach(n => sheet.addEventListener(n, e => { if (n === 'pointerleave' || e.pointerType === 'touch') hand = 0; }));

  /* Помічник стежить за вказівником, а коли ви пишете, дивиться в поле */
  const guide = $('guide'), look = (x, y) => { guide.style.setProperty('--ex', x + 'px'); guide.style.setProperty('--ey', y + 'px'); };
  if (matchMedia('(hover:hover)').matches && !still.matches) hero.addEventListener('pointermove', e => { if (document.activeElement === q && q.value) return; const r = guide.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 260); look((dx / l * 17 * k).toFixed(1), (dy / l * 13 * k).toFixed(1)); });
  q.addEventListener('input', () => look(q.value ? clamp(-14 + q.value.length * .9, -14, 14) : 0, q.value ? 13 : 0));

  // підказки відкриваються одразу під полем; порожнє місце рамки теж ставить курсор
  const f = $('f'), place = () => $('dock').style.setProperty('--sug', f.offsetTop + f.offsetHeight + 8 + 'px'); new ResizeObserver(place).observe(f); place();
  f.addEventListener('click', e => { if (e.target === f) q.focus(); });
  // пішли в розмову: картка тихо повертається на місце
  new MutationObserver(() => { if (away() && (to || p)) { cancelAnimationFrame(raf); raf = 0; p = v = 0; go(false); p = 0; draw(); } }).observe(B, { attributes: true, attributeFilter: ['class'] });
  draw();
})();
