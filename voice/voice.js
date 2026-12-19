/* Диктування в поле запитання. Людина нічого не завантажує.
   1. Усередині Claude працює диктування самого Claude.
   2. На власному хостингу (server.js) мову розпізнає наш сервер, це працює в усіх браузерах.
   3. Без сервера беремо розпізнавання самого браузера, якщо воно є. */
const Voice = (() => {
  // адресу сервера можна задати в index.html: <meta name="redagalus-voice" content="https://…">, інакше шукаємо його поруч із сайтом
  const FAR = document.querySelector('meta[name="redagalus-voice"]')?.content.trim() || '', URL_ = new URL('api/voice', FAR ? FAR.replace(/\/*$/, '/') : document.baseURI).href, HERE = new URL('voice/', document.baseURI).href;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // у сторонніх браузерах на iOS розпізнавання оголошене, але не працює (WebKit 239816)
  const alien = /CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|GSA\/|DuckDuckGo|FBAN|FBAV|Instagram|Telegram/.test(navigator.userAgent);
  const mic = !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode);
  const off = !mic || !!window.claude || !FAR && /\.github\.io$/.test(location.hostname) || !/^http/.test(location.protocol);
  try { window.caches?.delete('redagalus-voice-1').catch(() => {}); } catch {} // прибираємо модель, яку колись завантажувала стара версія
  let has = null; // чи є сервер, питаємо один раз
  const server = () => has ||= off ? Promise.resolve(false) : fetch(URL_).then(r => r.ok ? r.json() : 0).then(j => !!j?.ok, () => false);
  const native = () => !!SR && !alien && window.top === window;

  // запис у браузері, розпізнавання на сервері; повертає функцію зупинки
  async function remote({ text, state, fail }) {
    let stream, ctx, node, parts = [], len = 0, dead = 0, busy = 0, sent = 0, speech = 0, quiet = 0, floor = .004, timer; const t0 = performance.now(); fetch(URL_ + '?wake').catch(() => {});
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { fail(/NotAllowed|Security/.test(e.name) ? 'Доступ до мікрофона не надано. Дозвольте його в налаштуваннях браузера.' : 'Мікрофон недоступний на цьому пристрої.'); return null; }
    const close = () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); try { node?.disconnect(); ctx?.close(); } catch {} };
    let lib; try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); [lib] = await Promise.all([import(HERE + 'asr.js'), ctx.audioWorklet.addModule(HERE + 'mic.js')]); if (ctx.state !== 'running') await ctx.resume();
      node = new AudioWorkletNode(ctx, 'redagalus-mic'); ctx.createMediaStreamSource(stream).connect(node);
    } catch { close(); fail('Не вдалося почати запис. Спробуйте ще раз.'); return null; }
    const sr = ctx.sampleRate;
    const ask = async draft => {
      const x = new Float32Array(len); let i = 0; for (const p of parts) { x.set(p, i); i += p.length; } sent = len;
      const y = lib.to16k(x, sr), b = new Int16Array(y.length); for (let k = 0; k < y.length; k++) b[k] = Math.max(-1, Math.min(1, y[k])) * 32767;
      const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/octet-stream', ...draft && { 'x-draft': '1' } }, body: b }); if (!r.ok) throw Error(r.status); return (await r.json()).text;
    };
    node.port.onmessage = ({ data: p }) => {
      if (dead) return; parts.push(p); len += p.length; let e = 0; for (const v of p) e += v * v; e = Math.sqrt(e / p.length);
      const dt = p.length / sr; if (e > Math.max(.01, floor * 3)) { speech += dt; quiet = 0; } else { quiet += dt; floor = floor * .95 + e * .05; }
    };
    const stop = async () => {
      if (dead) return; dead = 1; close();
      if (speech < .15) { state('idle'); fail('Нічого не почув. Натисніть мікрофон і спробуйте ще раз.'); return; }
      state('thinking');
      for (let n = 0; ; n++) try { const t = await ask(); state('idle'); if (t) text(t, 1); else fail('Не розібрав слів. Спробуйте трохи ближче до мікрофона.'); return; }
      catch (e) { if (n < 2 && e.message === '503') { await new Promise(r => setTimeout(r, 1500)); continue; } state('idle'); fail(/503|429/.test(e.message) ? 'Зараз забагато охочих. Спробуйте за хвилину.' : 'Не вдалося розпізнати. Перевірте інтернет і спробуйте ще раз.'); return; }
    };
    state('listening');
    timer = setInterval(() => {
      const s = len / sr;
      if (!busy && speech > .4 && s < 20 && len - sent > sr * 1.2) { busy = 1; ask(1).then(t => { if (!dead && t) text(t, 0); }, () => {}).finally(() => busy = 0); }
      if (speech > .3 && quiet > 2.2 || s > 45 || !speech && performance.now() - t0 > 9000) stop();
    }, 200);
    return stop;
  }

  // розпізнавання самого браузера
  function browser({ text, state, fail, none }) {
    const r = new SR(); let got = 0, over = 0, all = ''; r.lang = 'uk-UA'; r.interimResults = true; r.continuous = false;
    const end = f => { if (over) return; over = 1; clearTimeout(watch); state('idle'); f?.(); };
    r.onresult = e => { got = 1; all = [...e.results].map(x => x[0].transcript).join(' '); text(all, 0); };
    r.onerror = e => { if (e.error === 'no-speech') return end(() => fail('Нічого не почув. Натисніть мікрофон і спробуйте ще раз.')); if (e.error === 'aborted') return end(); if (e.error === 'not-allowed') return end(() => fail('Доступ до мікрофона не надано. Дозвольте його в налаштуваннях браузера.')); end(none); };
    r.onend = () => end(() => got ? text(all, 1) : fail('Нічого не почув. Натисніть мікрофон і спробуйте ще раз.'));
    const watch = setTimeout(() => { if (!got) { try { r.abort(); } catch {} end(none); } }, 9000);
    try { r.start(); state('listening'); } catch { end(none); }
    return () => { try { r.stop(); } catch {} setTimeout(() => end(() => got && text(all, 1)), 1500); };
  }
  return { server, native, remote, browser };
})();
