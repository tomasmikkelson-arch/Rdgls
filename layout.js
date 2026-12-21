/* Рухи помічника на першому екрані: дихає, моргає, стежить за вказівником, зрідка підстрибує, підморгує й засинає.
   Сам малюнок і всі рухи лишилися такими, як були до редизайну. Розмітка сторінки живе в index.html, вигляд у ui.css. */
(() => {
  const $ = id => document.getElementById(id), B = document.body, still = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const q = $('q');
  const away = () => ['chat', 'check', 'about', 'arch', 'saving'].some(c => B.classList.contains(c));

  /* Помічник. Стежить за вказівником і полем, а сам зрідка підстрибує, підморгує й роззирається. Якщо торкнутися, жонглює крапками з логотипа.
     Новий рух додають у MOVES: функція отримує частини малюнка й повертає тривалість у мілісекундах */
  const Bot = (() => {
    const el = $('guide'), all = el.querySelector('.all'), eyes = el.querySelector('.eyes'), L = el.querySelector('.l'), Rr = el.querySelector('.r'), dots = [...el.querySelectorAll('.dots circle')], OUT = 'cubic-bezier(.22,1,.3,1)', IO = 'cubic-bezier(.45,0,.55,1)';
    const look = (x, y) => { el.style.setProperty('--ex', x + 'px'); el.style.setProperty('--ey', y + 'px'); el.style.setProperty('--lx', (x * .28).toFixed(1) + 'px'); el.style.setProperty('--ly', (y * .2).toFixed(1) + 'px'); };
    const go1 = (n, k, d, o) => n.animate(k, Object.assign({ duration: d, easing: IO }, o)), mood = (c, on, off) => { setTimeout(() => [L, Rr].forEach(e => e.classList.add(c)), on); setTimeout(() => [L, Rr].forEach(e => e.classList.remove(c)), off); };
    const T = (x, y, sx, sy, r) => `translate(${x}px,${y}px) rotate(${r || 0}deg) scale(${sx},${sy})`;
    const MOVES = {
      hop() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(0, 0, 1.13, .84), offset: .18 }, { transform: T(0, -34, .93, 1.1), offset: .42, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: T(0, 0, 1.14, .84), offset: .66 }, { transform: T(0, -5, .98, 1.03), offset: .82 }, { transform: T(0, 0, 1, 1) }], 920); mood('happy', 200, 900); return 920; },
      wink() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(3, 0, 1, 1, 9), offset: .3 }, { transform: T(3, 0, 1, 1, 9), offset: .68 }, { transform: T(0, 0, 1, 1) }], 1300, { easing: OUT }); setTimeout(() => Rr.classList.add('wink'), 240); setTimeout(() => Rr.classList.remove('wink'), 860); return 1300; },
      juggle() { // три крапки з логотипа ІМІ
        const D = 3600, N = 60; el.querySelector('.dots').animate([{ opacity: 0 }, { opacity: 1, offset: .06 }, { opacity: 1, offset: .93 }, { opacity: 0 }], { duration: D });
        dots.forEach((d, i) => { const K = []; for (let n = 0; n <= N; n++) { const u = n / N * 3 + i / 3, f = u % 1, side = Math.floor(u) % 2 ? -1 : 1, s = Math.min(1, n / 6, (N - n) / 5); K.push({ transform: `translate(${88 + side * (1 - 2 * f) * 62}px,${26 - Math.sin(Math.PI * f) * 62}px) scale(${s})` }); } d.animate(K, { duration: D }); });
        go1(all, Array.from({ length: 13 }, (_, i) => ({ transform: T(i % 2 ? 4 : -4, 0, i % 2 ? 1.02 : 1, i % 2 ? .97 : 1, i % 12 ? (i % 2 ? 3 : -3) : 0) })), D); go1(eyes, Array.from({ length: 13 }, (_, i) => ({ transform: i % 12 ? `translate(${i % 2 ? 11 : -11}px,-15px)` : 'translate(0,0)' })), D); mood('happy', D, D + 700); return D + 700; },
      glance() { go1(eyes, [{ transform: 'translate(0,0)' }, { transform: 'translate(-19px,2px)', offset: .16 }, { transform: 'translate(-19px,2px)', offset: .4 }, { transform: 'translate(19px,-2px)', offset: .56 }, { transform: 'translate(19px,-2px)', offset: .8 }, { transform: 'translate(0,0)' }], 2100, { easing: OUT }); return 2100; },
      yes() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(0, 3, 1.04, .94), offset: .25 }, { transform: T(0, 0, 1, 1), offset: .5 }, { transform: T(0, 3, 1.04, .94), offset: .75 }, { transform: T(0, 0, 1, 1) }], 640); mood('happy', 60, 760); return 760; },
      wake() { go1(all, [{ transform: T(0, 0, 1, 1) }, { transform: T(0, -16, .93, 1.12), offset: .3 }, { transform: T(0, 0, 1.08, .92), offset: .62 }, { transform: T(0, 0, 1, 1) }], 620); mood('wide', 0, 800); return 800; },
    };
    let until = 0, last = '', quiet = performance.now(), naps = 0;
    const on = () => !away() && !document.hidden && !still.matches;
    const play = (n, force) => { const t = performance.now(); if (!on() || !force && t < until) return; until = t + MOVES[n]() + 150; last = n; };
    const stir = () => { quiet = performance.now(); if (naps) { naps = 0; el.classList.remove('dream'); [L, Rr].forEach(e => e.classList.remove('sleep')); play('wake', 1); } };
    const BAG = ['wink', 'hop', 'glance']; let bag = [];
    const next = () => { if (!bag.length) { bag = BAG.slice().sort(() => Math.random() - .5); if (bag[bag.length - 1] === last) bag.unshift(bag.pop()); } return bag.pop(); };
    (function tick() { setTimeout(() => { const calm = performance.now() - quiet; if (on() && !q.value) { if (calm > 45000) { if (!naps) { naps = 1; look(0, 5); el.classList.add('dream'); [L, Rr].forEach(e => e.classList.add('sleep')); } } else if (!naps && calm > 1500) play(next()); } tick(); }, 5200 + Math.random() * 3800); })();
    setTimeout(() => play('wink'), 2600);
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(n => addEventListener(n, stir, { passive: true }));
    // дотик: підстрибне, а через раз пожонглює
    el.addEventListener('click', () => { if (!still.matches && performance.now() > until) play(last === 'hop' ? 'juggle' : 'hop', 1); });
    if (matchMedia('(hover:hover)').matches && !still.matches) addEventListener('pointermove', e => { if (document.activeElement === q && q.value) return; const r = el.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 260); look((dx / l * 18 * k).toFixed(1), (dy / l * 14 * k).toFixed(1)); });
    q.addEventListener('input', () => { look(q.value ? clamp(-15 + q.value.length * .9, -15, 15) : 0, q.value ? 14 : 0); if (/^(привіт|вітаю|добрий день|дякую|hello|привет)[!., )]*$/i.test(q.value)) play('yes', 1); });
    return { play, MOVES };
  })(); window.RedagalusBot = Bot;

  // порожнє місце рамки теж ставить курсор у поле
  const f = $('f'); f.addEventListener('click', e => { if (e.target === f || e.target.classList.contains('tools') || e.target.classList.contains('grow')) q.focus(); });
})();
