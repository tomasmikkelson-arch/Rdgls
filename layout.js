/* Перехід між першим екраном і сторінкою «Про Redagalus», рухи помічника й обводка великого слова. */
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
  function go(open, focus) { to = open ? 1 : 0; pages.classList.toggle('open', open); more.setAttribute('aria-expanded', open); sheet.inert = !open; hero.inert = open; more.inert = open;
    if (open) { if (p < .5) Word.show(); q.blur(); } else { sheet.scrollTo({ top: 0, behavior: 'smooth' }); if (p > .5) setTimeout(() => Bot.play('hop'), 620); }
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
    if (!drag.on) { if (Math.abs(dy) < 7) return; if (Math.abs(dx) > Math.abs(dy) || (to ? dy < 0 || sheet.scrollTop > 0 : dy > 0 || !low())) { drag = null; return; } drag.on = 1; drag.y = t.clientY; drag.p = p; cancelAnimationFrame(raf); raf = 0; }
    e.preventDefault(); const H = about.offsetHeight, x = drag.p - (t.clientY - drag.y) / H; p = x < 0 ? x * .25 : x > 1 ? 1 + (x - 1) * .12 : x;
    const dt = e.timeStamp - drag.at; if (dt > 0) drag.s = .7 * -(t.clientY - drag.l) / dt / H * 1000 + .3 * drag.s; drag.l = t.clientY; drag.at = e.timeStamp; draw(); }, { passive: false });
  const drop = e => { if (!drag) return; const d = drag; drag = null; if (!d.on) return; const s = e.timeStamp - d.at > 90 ? 0 : d.s; v = clamp(s, -5, 5); go(Math.abs(s) > .55 ? s > 0 : p > (to ? .72 : .28)); };
  pages.addEventListener('touchend', drop); pages.addEventListener('touchcancel', drop);

  /* Довідка: три вкладки в одній рамці сталої висоти */
  const tabs = [...document.querySelectorAll('#faq [role=tab]')], show = (n, f) => { $('faq').style.setProperty('--t', n); tabs.forEach((t, i) => { const on = i === n, x = $('f' + i); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; x.classList.toggle('on', on); x.inert = !on; }); if (f) tabs[n].focus(); };
  tabs.forEach((t, i) => { t.onclick = () => show(i); t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show((i + d + 3) % 3, 1); } }; });

  /* Велике слово з обводкою, що товщає під вказівником. П'ять шарів світла, рівна сіра лінія під ними, гострі кути.
     Текст стоїть у data-text. Для Redagalus узято контури шрифту KyivType Sans, інше слово код намалює системним жирним шрифтом */
  const Word = (() => {
    const canvas = $('word'), ctx = canvas.getContext('2d'), label = canvas.dataset.text.trim(); canvas.setAttribute('aria-label', label);
    const reference = label === 'Redagalus' ? new Path2D('M66.8 8.1H6V153.4H38.8V102.1H59.6L95.5 153.4H133.7L94.6 97.5Q108.7 92.1 116.5 81.2Q124.3 70.3 124.3 55.2Q124.3 33.2 108.8 20.6Q93.4 8.1 66.8 8.1ZM91.1 56Q91.1 64.7 84.8 70Q78.4 75.3 67.6 75.3H38.8V36.9H67.6Q78.4 36.9 84.8 42.1Q91.1 47.3 91.1 56ZM139 102.3Q139 117.9 146.2 129.9Q153.4 142 166.2 148.7Q179.1 155.4 195.7 155.4Q209.4 155.4 220.5 150.8Q231.6 146.1 238.5 138.5Q245.3 131 247.2 122H218.3Q215.4 126.6 209.5 129.3Q203.6 132 196.3 132Q184.7 132 176.8 125.7Q168.9 119.3 167.1 109.8H249.9Q250.5 105.4 250.5 101.1Q250.5 85.7 243.3 73.5Q236.2 61.2 223.6 54.4Q211.1 47.5 195.7 47.5Q180.1 47.5 167.2 54.6Q154.2 61.6 146.6 74.2Q139 86.7 139 102.3ZM195.1 71.2Q205.3 71.2 212.4 76.5Q219.6 81.8 222.1 90.9H167.7Q170.2 82 177.8 76.6Q185.3 71.2 195.1 71.2ZM255.9 101.5Q255.9 116.8 262.7 129.1Q269.4 141.3 281.1 148.4Q292.9 155.4 307.6 155.4Q317.3 155.4 325.8 151.8Q334.2 148.2 340.4 141.5V153.4H367V6H338.1V59.3Q332.1 53.7 324.3 50.6Q316.5 47.5 307.6 47.5Q292.9 47.5 281.1 54.6Q269.4 61.6 262.7 73.9Q255.9 86.1 255.9 101.5ZM338.7 101.5Q338.7 113.1 331 121Q323.4 128.9 312.2 128.9Q300.7 128.9 293.1 121Q285.4 113.1 285.4 101.5Q285.4 89.9 293.1 82Q300.7 74.1 312.2 74.1Q323.4 74.1 331 82Q338.7 89.9 338.7 101.5ZM372.3 126.4Q372.3 139.9 381.9 147.8Q391.4 155.7 408 155.7Q420.1 155.7 430.8 151.6Q441.5 147.6 448.1 140.5V153.6L484.2 153.4V128H472.2V89.9Q472.2 70.6 459.8 59Q447.5 47.5 426.7 47.5Q406.4 47.5 392.9 57.9Q379.4 68.3 376.9 85.7H403.9Q405.6 78.4 411.3 74.5Q417 70.6 425.5 70.6Q433.8 70.6 439.2 74.2Q444.6 77.8 444.6 83.4Q444.6 87.6 440 89.6Q435.4 91.7 424.7 92.6Q372.3 95.7 372.3 126.4ZM445.8 106.5Q445.8 113.5 441.6 119.7Q437.3 126 430.2 129.7Q423 133.4 414.9 133.4Q408.5 133.4 405 130.8Q401.6 128.3 401.6 123.5Q401.6 117.7 407.3 114.5Q413 111.2 426.1 110.2Q433 109.6 438.5 108.1Q444 106.7 445.8 105.2ZM499.6 164.6Q499.6 179.9 515.5 188.4Q531.3 197 560.2 197Q579.1 197 593.1 192.7Q607.1 188.4 614.6 180.6Q622 172.7 622 161.9Q622 144.9 606.5 136.2Q590.9 127.6 562.7 127.2Q538 126.8 527.2 124.3Q516.4 121.8 516.4 114.6Q516.4 112.3 518.1 110.7Q519.7 109.2 522.6 109.2Q524.9 109.2 527.3 109.9Q529.7 110.6 532.2 111.4Q538.8 113.7 545.5 115.1Q552.1 116.4 563.1 116.4Q589.9 116.4 605.3 107.5Q620.8 98.6 620.8 82.6Q620.8 68.5 609.4 59.6Q598 50.6 577.2 48.3V22.6H547.5V48.6Q527.4 50.8 516.5 59.7Q505.6 68.5 505.6 82.6Q505.6 90.3 509.3 95.9L507.3 96.1Q498.8 97.1 494.2 102.8Q489.6 108.5 489.6 114.6Q489.6 124.7 496.5 131.9Q503.3 139 516 142.2Q508.1 145.7 503.8 151.4Q499.6 157.1 499.6 164.6ZM592.2 161.3Q592.2 167.7 584.1 171Q576 174.3 560.6 174.3Q545.2 174.3 537.3 171Q529.3 167.7 529.3 161.3Q529.3 154.6 537.3 151.1Q545.2 147.6 560.6 147.6Q576 147.6 584.1 151.1Q592.2 154.6 592.2 161.3ZM590.9 82.2Q590.9 88.8 583.5 92.7Q576.2 96.5 563.1 96.5Q549.8 96.5 542.4 92.7Q535.1 88.8 535.1 82.2Q535.1 75.5 542.4 71.7Q549.8 67.9 563.1 67.9Q576.2 67.9 583.5 71.7Q590.9 75.5 590.9 82.2ZM627.4 126.4Q627.4 139.9 637 147.8Q646.5 155.7 663.1 155.7Q675.2 155.7 685.9 151.6Q696.6 147.6 703.2 140.5V153.6L739.3 153.4V128H727.3V89.9Q727.3 70.6 714.9 59Q702.6 47.5 681.8 47.5Q661.5 47.5 648 57.9Q634.5 68.3 632 85.7H659Q660.7 78.4 666.4 74.5Q672.1 70.6 680.6 70.6Q688.9 70.6 694.3 74.2Q699.7 77.8 699.7 83.4Q699.7 87.6 695.1 89.6Q690.5 91.7 679.7 92.6Q627.4 95.7 627.4 126.4ZM700.9 106.5Q700.9 113.5 696.7 119.7Q692.4 126 685.2 129.7Q678.1 133.4 670 133.4Q663.6 133.4 660.1 130.8Q656.7 128.3 656.7 123.5Q656.7 117.7 662.4 114.5Q668.1 111.2 681.2 110.2Q688.1 109.6 693.6 108.1Q699.1 106.7 700.9 105.2ZM744.7 6V153.4H773.6V6ZM779 108.3Q779 122.4 784.7 133.1Q790.4 143.8 800.7 149.6Q810.9 155.4 824.2 155.4Q834.4 155.4 842.9 151.8Q851.4 148.2 857.6 141.5V153.4H884V49.6H855.1V103.8Q855.1 114.6 848.1 121.6Q841 128.7 830.2 128.7Q820.1 128.7 814.1 121.9Q808.2 115.2 808.2 103.8L808 49.6H779ZM889.4 117.7Q891.7 136.8 906.9 146.5Q922.2 156.3 944.4 156.3Q965.6 156.3 979.8 147.6Q994 138.8 994 122.9Q994 112.9 988.2 106.8Q982.4 100.6 972.9 97.3Q963.5 94 949.2 91.1Q945.4 90.3 943.8 90.1Q931.5 87.6 926.9 85.7Q922.2 83.8 922.2 79.3Q922.2 74.3 927.5 72.1Q932.8 69.9 939.4 69.9Q948.5 69.9 955.4 73.6Q962.2 77.2 964.3 84.3H993.8Q991.5 64.9 977 55.8Q962.5 46.7 941.9 46.7Q929.7 46.7 918.6 50Q907.4 53.3 900.5 60.7Q893.5 68.1 893.5 79.5Q893.7 90.1 899.7 96.6Q905.6 103.1 914.8 106.5Q924.1 109.8 938.4 112.7L944.4 113.9Q956 116 960.2 117.8Q964.3 119.5 964.3 123.7Q964.3 129.1 958.3 131.5Q952.3 133.9 944.6 133.9Q934.2 133.9 927.4 129.5Q920.5 125.1 918.9 117.7Z') : null;
    const font = 'bold 322px Arial, Helvetica, sans-serif', pointer = { x: 0, y: 0, goalX: 0, goalY: 0, inside: false, down: false };
    let width, height, ratio, scale, left, top, wordWidth, wordHeight, textX, textY, intensity = 0, pressure = 0, frame = 0, last = 0, demo = false, start = 0;
    function resize() {
      const bounds = canvas.getBoundingClientRect(); width = bounds.width; height = bounds.height; if (!width || !height) return;
      ratio = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      ctx.font = font; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (reference) { wordWidth = 1000; wordHeight = 203; }
      else { const m = ctx.measureText(label); textX = m.actualBoundingBoxLeft; textY = m.actualBoundingBoxAscent; wordWidth = Math.max(1, textX + m.actualBoundingBoxRight); wordHeight = Math.max(1, textY + m.actualBoundingBoxDescent); }
      scale = Math.min(width * .9 / wordWidth, height * .84 / wordHeight); left = (width - wordWidth * scale) / 2; top = (height - wordHeight * scale) / 2; requestDraw(); }
    const stroke = () => { if (reference) ctx.stroke(reference); else ctx.strokeText(label, textX, textY); };
    function paint(px, py, opacity) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, width, height); ctx.translate(left, top); ctx.scale(scale, scale);
      ctx.lineJoin = 'miter'; ctx.miterLimit = 8; ctx.strokeStyle = '#555761'; ctx.lineWidth = 1.05 / scale; stroke(); if (opacity <= 0) return;
      ctx.globalAlpha = opacity;
      for (let layer = 0; layer < 5; layer++) {
        const ink = ctx.createRadialGradient(px, py, 0, px, py, 190 - 31 * layer);
        ink.addColorStop(0, '#ffffff'); ink.addColorStop(.38, '#daebff'); ink.addColorStop(.75, '#a4cfff66'); ink.addColorStop(1, '#ffffff00');
        ctx.strokeStyle = ink; ctx.lineWidth = (1.4 + 1.65 * layer + 3 * pressure) / Math.sqrt(scale); stroke(); } }
    function requestDraw() { if (!frame) frame = requestAnimationFrame(update); }
    function update(now) {
      frame = 0; if (!width || !height) return; const dt = Math.min(.05, Math.max(0, now - last) / 1000); last = now; const follow = still.matches ? 1 : 1 - Math.exp(-16 * dt);
      pointer.x += (pointer.goalX - pointer.x) * follow; pointer.y += (pointer.goalY - pointer.y) * follow; intensity += (Number(pointer.inside) - intensity) * follow; pressure += (Number(pointer.down) - pressure) * (1 - Math.exp(-4 * dt));
      if (demo) { const age = Math.max(0, now - start) / 1000, fade = Math.min(1, Math.max(0, (age - 2.03) / .62)); paint((age * .55 - .06) * wordWidth, (.5 + .21 * Math.sin(age * 4)) * wordHeight, now < start ? 0 : 1 - fade * fade * (3 - 2 * fade)); demo = fade < 1; if (demo) requestDraw(); return; }
      paint((pointer.x - left) / scale, (pointer.y - top) / scale, intensity < .001 ? 0 : intensity);
      if (Math.abs(pointer.goalX - pointer.x) + Math.abs(pointer.goalY - pointer.y) > .05 || Math.abs(Number(pointer.inside) - intensity) > .001 || Math.abs(Number(pointer.down) - pressure) > .001) requestDraw(); }
    function move(e) { if (!e.isPrimary) return; demo = false; const bounds = canvas.getBoundingClientRect(); pointer.goalX = e.clientX - bounds.left; pointer.goalY = e.clientY - bounds.top; if (!pointer.inside) { pointer.x = pointer.goalX; pointer.y = pointer.goalY; } pointer.inside = true; requestDraw(); }
    const leave = () => { pointer.inside = pointer.down = false; requestDraw(); };
    canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', e => { if (!e.isPrimary) return; pointer.down = true; move(e); });
    canvas.addEventListener('pointerup', e => { if (!e.isPrimary) return; pointer.down = false; if (e.pointerType !== 'mouse') leave(); requestDraw(); });
    canvas.addEventListener('pointerleave', leave); canvas.addEventListener('pointercancel', leave); addEventListener('blur', leave); new ResizeObserver(resize).observe(canvas); resize();
    // світло пробігає словом щоразу, коли картка приїхала
    return { show() { if (still.matches) return; demo = true; start = performance.now() + 420; requestDraw(); } };
  })();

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
