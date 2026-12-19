/* Диктування в поле запитання.
   1. Усередині Claude працює диктування самого Claude.
   2. Якщо браузер уміє розпізнавати мову (Safari, Chrome на комп'ютері й Android), беремо його.
   3. Інакше, наприклад у Chrome на iPhone та iPad, пропонуємо власний модуль: модель завантажується один раз,
      лишається в браузері, і голос не залишає пристрій. */
const Voice = (() => {
  const BASE = new URL('voice/', document.baseURI).href, MB = 115, LS = 'redagalus-voice';
  const mem = { get: () => { try { return localStorage.getItem(LS); } catch { return null; } }, set: v => { try { localStorage.setItem(LS, v); } catch {} } };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // у сторонніх браузерах на iOS розпізнавання оголошене, але не працює (WebKit 239816)
  const alien = /CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|GSA\/|DuckDuckGo|FBAN|FBAV|Instagram|Telegram/.test(navigator.userAgent);
  const native = () => !!SR && !alien && window.top === window && mem.get() !== 'own';
  const able = () => !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.Worker && window.DecompressionStream && window.WebAssembly && !window.claude);
  // якщо браузер почистив кеш, знову спитаємо дозволу, а не вантажитимемо мовчки
  try { if (mem.get() === 'own' && window.caches) caches.open('redagalus-voice-1').then(c => c.keys()).then(k => { if (k.length < 2 && !ready) mem.set(''); }).catch(() => {}); } catch {}
  let W, ready = 0, waiting, seq = 0, onText = () => {}, onLoad = () => {};

  function worker() {
    if (W) return W;
    W = new Worker(BASE + 'worker.js', { type: 'module' });
    W.onmessage = ({ data: d }) => {
      if (d.got) onLoad(d.got / d.of, !!d.cached); if (d.stage) onLoad(1, true);
      if (d.ready) { ready = 1; mem.set('own'); waiting?.ok(); }
      if (d.error) { if (d.loading) { W.terminate(); W = null; waiting?.no(Error(d.error)); } else onText({ id: d.id, text: '', fin: 1, error: d.error }); }
      if (d.text != null) onText(d);
    };
    W.onerror = e => { e.preventDefault?.(); W = null; waiting?.no(Error('worker')); };
    return W;
  }
  function load(cb) { onLoad = cb || (() => {}); if (ready) return Promise.resolve(); if (!waiting) { const w = {}; w.p = new Promise((ok, no) => { w.ok = ok; w.no = e => { waiting = null; no(e); }; }); waiting = w; worker().postMessage({ load: 1 }); } return waiting.p; }

  // запис і розпізнавання власним модулем; повертає функцію зупинки
  async function own({ text, state, fail }) {
    let stream, ctx, node, parts = [], len = 0, dead = 0, busy = 0, sent = 0, speech = 0, quiet = 0, floor = .004, t0 = performance.now(), timer;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { fail(/NotAllowed|Security/.test(e.name) ? 'Доступ до мікрофона не надано. Дозвольте його в налаштуваннях браузера.' : 'Мікрофон недоступний на цьому пристрої.'); return () => {}; }
    const close = () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); try { node?.disconnect(); ctx?.close(); } catch {} };
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.audioWorklet.addModule(BASE + 'mic.js'); if (ctx.state !== 'running') await ctx.resume();
      node = new AudioWorkletNode(ctx, 'redagalus-mic'); ctx.createMediaStreamSource(stream).connect(node);
    } catch { close(); fail('Не вдалося почати запис. Спробуйте ще раз.'); return () => {}; }
    const all = () => { const x = new Float32Array(len); let i = 0; for (const p of parts) { x.set(p, i); i += p.length; } return x; };
    const push = fin => { const pcm = all(); busy = 1; sent = len; W.postMessage({ pcm, sr: ctx.sampleRate, id: ++seq, fin }, [pcm.buffer]); };
    node.port.onmessage = ({ data: p }) => {
      if (dead) return; parts.push(p); len += p.length; let e = 0; for (const v of p) e += v * v; e = Math.sqrt(e / p.length);
      const dt = p.length / ctx.sampleRate; if (e > Math.max(.01, floor * 3)) { speech += dt; quiet = 0; } else { quiet += dt; floor = floor * .95 + e * .05; }
    };
    const stop = () => {
      if (dead) return; dead = 1; const sr = ctx.sampleRate; close();
      if (speech < .15) { state('idle'); fail('Нічого не почув. Натисніть мікрофон і спробуйте ще раз.'); return; }
      state('thinking'); load().then(() => { const id = seq + 1; onText = d => { if (d.id !== id) return; state('idle'); if (d.error || !d.text) fail('Не розібрав слів. Спробуйте трохи ближче до мікрофона.'); else text(d.text, 1); }; push(1); }, () => { state('idle'); fail('Модуль диктування не запустився. Оновіть сторінку й спробуйте ще раз.'); });
    };
    state('listening'); load().catch(() => { if (!dead) { dead = 1; close(); state('idle'); fail('Модуль диктування не запустився. Оновіть сторінку й спробуйте ще раз.'); } });
    onText = d => { busy = 0; if (!dead && d.text) text(d.text, 0); };
    timer = setInterval(() => {
      const s = len / ctx.sampleRate; if (ready && !busy && speech > .4 && len - sent > ctx.sampleRate * .9) push(0);
      if (speech > .3 && quiet > 2.2 || s > 45 || !speech && performance.now() - t0 > 9000) stop();
    }, 200);
    return stop;
  }

  // розпізнавання самого браузера
  function browser({ text, state, fail, offer }) {
    const r = new SR(); let got = 0, over = 0, all = ''; r.lang = 'uk-UA'; r.interimResults = true; r.continuous = false;
    const end = f => { if (over) return; over = 1; clearTimeout(watch); state('idle'); f?.(); };
    r.onresult = e => { got = 1; all = [...e.results].map(x => x[0].transcript).join(' '); text(all, 0); };
    r.onerror = e => { if (e.error === 'no-speech') return end(() => fail('Нічого не почув. Натисніть мікрофон і спробуйте ще раз.')); if (e.error === 'aborted') return end(); if (e.error === 'not-allowed') return end(() => fail('Доступ до мікрофона не надано. Дозвольте його в налаштуваннях браузера.')); end(offer); };
    r.onend = () => end(() => got ? text(all, 1) : fail('Нічого не почув. Натисніть мікрофон і спробуйте ще раз.'));
    const watch = setTimeout(() => { if (!got) { try { r.abort(); } catch {} end(offer); } }, 9000);
    try { r.start(); state('listening'); } catch { end(offer); }
    return () => { try { r.stop(); } catch {} setTimeout(() => end(() => got && text(all, 1)), 1500); };
  }
  return { MB, native, able, has: () => ready || mem.get() === 'own', load, own, browser };
})();
