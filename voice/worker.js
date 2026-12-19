/* Окремий потік: завантажує модель один раз, тримає її в кеші браузера й розпізнає мову */
import * as ort from './ort.wasm.min.mjs';
import { SIZE, transcribe } from './asr.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;
const STORE = 'redagalus-voice-1', PARTS = ['model.0.bin', 'model.1.bin'].map(f => new URL(f, import.meta.url).href), TOTAL = 98560796;
let ses, tokens;
async function part(url, seen) {
  let c; try { c = await caches.open(STORE); const hit = await c.match(url); if (hit) { const b = await hit.blob(); postMessage({ got: seen + b.size, of: TOTAL, cached: 1 }); return b; } } catch {}
  const r = await fetch(url); if (!r.ok) throw Error('http ' + r.status);
  const rd = r.body.getReader(), bits = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); n += value.length; postMessage({ got: seen + n, of: TOTAL }); }
  const b = new Blob(bits); try { await c?.put(url, new Response(b)); } catch {}
  return b;
}
async function load() {
  tokens = await (await fetch(new URL('tokens.json', import.meta.url))).json();
  const blobs = []; let n = 0; for (const u of PARTS) { const b = await part(u, n); blobs.push(b); n += b.size; }
  postMessage({ stage: 'start' });
  let model = new Uint8Array(SIZE), at = 0; const rd = new Blob(blobs).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; model.set(value, at); at += value.length; }
  if (at !== SIZE) { try { await caches.delete(STORE); } catch {} throw Error('size'); }
  ses = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], enableCpuMemArena: false }); model = null;
}
onmessage = async ({ data: d }) => {
  try {
    if (d.load) { if (!ses) await load(); postMessage({ ready: 1 }); }
    if (d.pcm) postMessage({ id: d.id, fin: d.fin, text: await transcribe(ort, ses, tokens, d.pcm, d.sr) });
  } catch (e) { postMessage({ error: String(e && e.message || e), id: d.id, loading: !!d.load }); }
};
