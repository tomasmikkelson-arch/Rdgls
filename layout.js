/* Перехід між першим екраном і сторінкою «Про Redagalus», рухи помічника, світло й хвиля на великому слові. */
(() => {
  const $ = id => document.getElementById(id), B = document.body, still = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const pages = $('pages'), hero = $('hero'), about = $('about'), sheet = $('sheet'), more = $('more'), q = $('q'), peek = () => more.offsetHeight;
  const away = () => B.classList.contains('chat') || B.classList.contains('check');

  /* Картка їде за пружиною, тому рух не обривається, навіть якщо передумати на півдорозі */
  let p = 0, v = 0, to = 0, raf = 0, t0 = 0, drag = null;
  const draw = () => pages.style.setProperty('--p', p.toFixed(4));
  function step(t) { const dt = Math.min(.032, (t - t0) / 1000 || .016); t0 = t; for (let i = 0; i < 2; i++) { v += ((to - p) * 95 - v * 18.6) * dt / 2; p += v * dt / 2; }
    if (Math.abs(to - p) < .0006 && Math.abs(v) < .004) { p = to; v = 0; raf = 0; draw(); return; } draw(); raf = requestAnimationFrame(step); }
  const run = () => { if (still.matches) { p = to; v = 0; return draw(); } if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(step); } };
  function go(open, focus) { to = open ? 1 : 0; pages.classList.toggle('open', open); more.setAttribute('aria-expanded', open); sheet.inert = !open; hero.inert = open; more.inert = open;
    if (open) { q.blur(); shine(); } else { sheet.scrollTo({ top: 0, behavior: 'smooth' }); if (p > .5) setTimeout(() => Bot.play('hop'), 620); }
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
    if (!drag.on) { if (Math.abs(dy) < 7) return; if (Math.abs(dx) > Math.abs(dy) || (to ? dy < 0 || sheet.scrollTop > 0 : dy > 0 || !low())) { drag = null; return; } drag.on = 1; drag.y = t.clientY; drag.p = p; cancelAnimationFrame(raf); raf = 0; shine(); }
    e.preventDefault(); const H = about.offsetHeight - peek(), x = drag.p - (t.clientY - drag.y) / H; p = x < 0 ? x * .25 : x > 1 ? 1 + (x - 1) * .12 : x;
    const dt = e.timeStamp - drag.at; if (dt > 0) drag.s = .7 * -(t.clientY - drag.l) / dt / H * 1000 + .3 * drag.s; drag.l = t.clientY; drag.at = e.timeStamp; draw(); }, { passive: false });
  const drop = e => { if (!drag) return; const d = drag; drag = null; if (!d.on) return; const s = e.timeStamp - d.at > 90 ? 0 : d.s; v = clamp(s, -5, 5); go(Math.abs(s) > .55 ? s > 0 : p > (to ? .72 : .28)); };
  pages.addEventListener('touchend', drop); pages.addEventListener('touchcancel', drop);

  /* Довідка: три вкладки в одній рамці сталої висоти */
  const tabs = [...document.querySelectorAll('#faq [role=tab]')], show = (n, f) => { $('faq').style.setProperty('--t', n); tabs.forEach((t, i) => { const on = i === n, x = $('f' + i); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; x.classList.toggle('on', on); x.inert = !on; }); if (f) tabs[n].focus(); };
  tabs.forEach((t, i) => { t.onclick = () => show(i); t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show((i + d + 3) % 3, 1); } }; });

  /* Велике слово. Літери піднімаються назустріч вказівнику, за ним іде світло. Якщо нікого немає, зрідка пробігає хвиля */
  const word = $('word'), LIT = ['gA', 'gB', 'gC', 'gD'].map($), MID = [70, 195, 312, 428, 556, 683, 760, 832, 942], Y = MID.map(() => 0), V = MID.map(() => 0);
  const g = { x: -400, y: 100 }, c = { x: -400, y: 100 }; let hand = 0, lit = 0, sweep = 0, lt = 0, idle = 0;
  function glow(t) { lit = 0; const dt = Math.min(.032, (t - lt) / 1000 || .016); lt = t; if (away() || document.hidden) return;
    let wave = -999; if (!hand) { if (sweep) { const k = (t - sweep) / 2600; if (k < 1) { wave = -160 + 1320 * k; g.x = wave; g.y = 70; } else { sweep = 0; g.x = -400; c.x = c.x > 1100 ? -400 : c.x; } } else if (to) { g.x = 500 + 430 * Math.sin(t / 2600); g.y = 100 + 40 * Math.sin(t / 1700); } }
    const k = 1 - Math.exp(-dt * (hand || sweep ? 13 : 4)); c.x += (g.x - c.x) * k; c.y += (g.y - c.y) * k; LIT.forEach(e => { e.setAttribute('cx', c.x.toFixed(1)); e.setAttribute('cy', c.y.toFixed(1)); });
    let live = hand || sweep || to || Math.abs(g.x - c.x) > 1; const top = to ? 12 : 30;
    for (let i = 0; i < 9; i++) { const d = hand ? (MID[i] - g.x) / 105 : (MID[i] - wave) / 120, aim = hand || sweep ? top * Math.exp(-d * d) : 0; for (let n = 0; n < 2; n++) { V[i] += ((aim - Y[i]) * 210 - V[i] * 17) * dt / 2; Y[i] += V[i] * dt / 2; } if (Math.abs(Y[i]) > .05 || Math.abs(V[i]) > .05) live = 1; word.style.setProperty('--y' + i, Y[i].toFixed(2)); }
    if (live) lit = requestAnimationFrame(glow); }
  function shine() { if (still.matches) return; if (!lit) { lt = performance.now(); lit = requestAnimationFrame(glow); } }
  const invite = () => { clearTimeout(idle); idle = setTimeout(() => { if (!away() && !document.hidden && !hand && !to && p < .02 && !B.classList.contains('typed')) { c.x = -260; sweep = performance.now(); shine(); } invite(); }, 7500); };
  if (!still.matches) { setTimeout(() => { if (!to && !away()) { c.x = -260; sweep = performance.now(); shine(); } }, 1300); invite(); }
  pages.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !drag) return; const r = word.getBoundingClientRect(), was = hand; hand = e.clientY > r.top - (to ? 50 : 46) && e.clientY < r.bottom + 40 ? 1 : 0; if (hand) { sweep = 0; g.x = 1000 * (e.clientX - r.left) / r.width; g.y = 206 * (e.clientY - r.top) / r.height; if (!was && c.x < -200) c.x = g.x; shine(); } else if (was && !to) { g.x = c.x; g.y = -420; } });
  ['pointerleave', 'pointerup', 'pointercancel'].forEach(n => pages.addEventListener(n, e => { if (n === 'pointerleave' || e.pointerType === 'touch') { if (hand && !to) g.y = -420; hand = 0; } }));

  /* Помічник. Стежить за вказівником і полем, а сам підстрибує, підморгує, перекидається, ховається й жонглює крапками з логотипа.
     Новий рух додають у MOVES: функція отримує частини малюнка й повертає тривалість у мілісекундах */
  const Bot = (() => {
    const el = $('guide'), all = el.querySelector('.all'), eyes = el.querySelector('.eyes'), L = el.querySelector('.l'), Rr = el.querySelector('.r'), dots = [...el.querySelectorAll('.dots circle')], OUT = 'cubic-bezier(.22,1,.3,1)', IO = 'cubic-bezier(.45,0,.55,1)';
    const look = (x, y) => { el.style.setProperty('--ex', x + 'px'); el.style.setProperty('--ey', y + 'px'); el.style.setProperty('--lx', (x * .28).toFixed(1) + 'px'); el.style.setProperty('--ly', (y * .2).toFixed(1) + 'px'); };
    const go1 = (n, k, d, o) => n.animate(k, Object.assign({ duration: d, easing: IO }, o)), mood = (c, on, off) => { setTimeout(() => [L, Rr].forEach(e => e.classList.add(c)), on); setTimeout(() => [L, Rr].forEach(e => e.classList.remove(c)), off); };
    const T = (x, y, sx, sy, r) => `translate(${x}px,${y}px) rotate(${r || 0}deg) scale(${sx},${sy})`;
    const MOVES = {
      hop() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(0, 0, 1.13, .84), offset: .18 }, { transform: T(0, -34, .93, 1.1), offset: .42, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: T(0, 0, 1.14, .84), offset: .66 }, { transform: T(0, -5, .98, 1.03), offset: .82 }, { transform: T(0, 0, 1, 1) }], 920); mood('happy', 200, 900); return 920; },
      wink() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(3, 0, 1, 1, 9), offset: .3 }, { transform: T(3, 0, 1, 1, 9), offset: .68 }, { transform: T(0, 0, 1, 1) }], 1300, { easing: OUT }); setTimeout(() => Rr.classList.add('wink'), 240); setTimeout(() => Rr.classList.remove('wink'), 860); return 1300; },
      peek() { // ховається, визирає одним оком і вискакує
        go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(0, 0, 1.22, .34), offset: .16 }, { transform: T(0, 0, 1.2, .36), offset: .4 }, { transform: T(0, 0, 1.1, .62), offset: .5 }, { transform: T(0, 0, 1.1, .62), offset: .68 }, { transform: T(0, -20, .9, 1.16), offset: .82 }, { transform: T(0, 0, 1.07, .92), offset: .92 }, { transform: T(0, 0, 1, 1) }], 2300);
        go1(eyes, [{ transform: 'translate(0,0)' }, { transform: 'translate(0,-14px)', offset: .2 }, { transform: 'translate(-16px,-14px)', offset: .52 }, { transform: 'translate(16px,-14px)', offset: .66 }, { transform: 'translate(0,0)', offset: .8 }, { transform: 'translate(0,0)' }], 2300); mood('happy', 1820, 2500); return 2500; },
      roll() { // перекид убік і назад
        const r = { transformOrigin: '88px 74px' }; go1(all, [{ ...r, transform: T(0, 0, 1, 1, 0) }, { ...r, transform: T(-8, 0, 1.04, .97, -14), offset: .14 }, { ...r, transform: T(58, 0, 1, 1, 180), offset: .42, easing: 'linear' }, { ...r, transform: T(96, 0, 1, 1, 360), offset: .58 }, { ...r, transform: T(102, 0, 1.03, .97, 372), offset: .66 }, { ...r, transform: T(0, 0, 1, 1, 0) }], 2400); mood('happy', 1500, 2500); return 2500; },
      juggle() { // три крапки з логотипа ІМІ
        const D = 3600, N = 60; el.querySelector('.dots').animate([{ opacity: 0 }, { opacity: 1, offset: .06 }, { opacity: 1, offset: .93 }, { opacity: 0 }], { duration: D });
        dots.forEach((d, i) => { const K = []; for (let n = 0; n <= N; n++) { const u = n / N * 3 + i / 3, f = u % 1, side = Math.floor(u) % 2 ? -1 : 1, s = Math.min(1, n / 6, (N - n) / 5); K.push({ transform: `translate(${88 + side * (1 - 2 * f) * 62}px,${26 - Math.sin(Math.PI * f) * 62}px) scale(${s})` }); } d.animate(K, { duration: D }); });
        go1(all, Array.from({ length: 13 }, (_, i) => ({ transform: T(i % 2 ? 4 : -4, 0, i % 2 ? 1.02 : 1, i % 2 ? .97 : 1, i % 12 ? (i % 2 ? 3 : -3) : 0) })), D); go1(eyes, Array.from({ length: 13 }, (_, i) => ({ transform: i % 12 ? `translate(${i % 2 ? 11 : -11}px,-15px)` : 'translate(0,0)' })), D); mood('happy', D, D + 700); return D + 700; },
      glance() { go1(eyes, [{ transform: 'translate(0,0)' }, { transform: 'translate(-19px,2px)', offset: .16 }, { transform: 'translate(-19px,2px)', offset: .4 }, { transform: 'translate(19px,-2px)', offset: .56 }, { transform: 'translate(19px,-2px)', offset: .8 }, { transform: 'translate(0,0)' }], 2100, { easing: OUT }); return 2100; },
      yes() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(0, 3, 1.04, .94), offset: .25 }, { transform: T(0, 0, 1, 1), offset: .5 }, { transform: T(0, 3, 1.04, .94), offset: .75 }, { transform: T(0, 0, 1, 1) }], 640); mood('happy', 60, 760); return 760; },
      dizzy() { go1(eyes, [{ transform: 'rotate(0deg)', transformOrigin: '90px 76px' }, { transform: 'rotate(1080deg)', transformOrigin: '90px 76px' }], 1700, { easing: 'cubic-bezier(.2,.6,.3,1)' }); go1(all, [0, -9, 8, -7, 6, -4, 3, 0].map(r => ({ transform: T(r * .8, 0, 1, 1, r) })), 2300); mood('sleep', 1650, 2300); return 2400; },
      wake() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(0, -16, .93, 1.12), offset: .3 }, { transform: T(0, 0, 1.08, .92), offset: .62 }, { transform: T(0, 0, 1, 1) }], 620); mood('wide', 0, 800); return 800; },
    };
    let until = 0, last = '', quiet = performance.now(), naps = 0, taps = [];
    const on = () => !away() && !document.hidden && !still.matches && p < .4;
    const play = (n, force) => { const t = performance.now(); if (!on() || !force && t < until) return; until = t + MOVES[n]() + 150; last = n; };
    const stir = () => { quiet = performance.now(); if (naps) { naps = 0; el.classList.remove('dream'); [L, Rr].forEach(e => e.classList.remove('sleep')); play('wake', 1); } };
    const BAG = ['wink', 'hop', 'glance', 'peek', 'juggle', 'roll']; let bag = [];
    const next = () => { if (!bag.length) { bag = BAG.slice().sort(() => Math.random() - .5); if (bag[bag.length - 1] === last) bag.unshift(bag.pop()); } return bag.pop(); };
    (function tick() { setTimeout(() => { const calm = performance.now() - quiet; if (on() && !q.value) { if (calm > 45000) { if (!naps) { naps = 1; look(0, 5); el.classList.add('dream'); [L, Rr].forEach(e => e.classList.add('sleep')); } } else if (!naps && calm > 1500) play(next()); } tick(); }, 5200 + Math.random() * 3800); })();
    setTimeout(() => play('wink'), 2600);
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(n => addEventListener(n, stir, { passive: true }));
    // дотик: різні трюки, а якщо тицяти без упину, закрутиться голова
    el.addEventListener('click', () => { if (still.matches) return; const t = performance.now(); taps = taps.filter(x => t - x < 1600); taps.push(t); if (taps.length > 3) { taps = []; play('dizzy', 1); } else if (t > until) play(taps.length % 2 ? ['hop', 'roll', 'juggle', 'peek'].filter(n => n !== last)[Math.floor(Math.random() * 3)] : 'hop', 1); });
    if (matchMedia('(hover:hover)').matches && !still.matches) pages.addEventListener('pointermove', e => { if (document.activeElement === q && q.value) return; const r = el.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 260); look((dx / l * 18 * k).toFixed(1), (dy / l * 14 * k).toFixed(1)); });
    q.addEventListener('input', () => { look(q.value ? clamp(-15 + q.value.length * .9, -15, 15) : 0, q.value ? 14 : 0); if (/^(привіт|вітаю|добрий день|дякую|hello|привет)[!., )]*$/i.test(q.value)) play('yes', 1); });
    return { play, MOVES };
  })(); window.RedagalusBot = Bot;

  // підказки відкриваються одразу під полем; порожнє місце рамки теж ставить курсор
  const f = $('f'), place = () => $('dock').style.setProperty('--sug', f.offsetTop + f.offsetHeight + 8 + 'px'); new ResizeObserver(place).observe(f); place();
  f.addEventListener('click', e => { if (e.target === f) q.focus(); });
  // пішли в розмову: картка тихо повертається на місце
  new MutationObserver(() => { if (away() && (to || p)) { cancelAnimationFrame(raf); raf = 0; p = v = 0; go(false); p = 0; draw(); } }).observe(B, { attributes: true, attributeFilter: ['class'] });
  draw();
})();
