/* Redagalus на власному хостингу: роздає сайт і розпізнає диктування.
   Потрібен Node.js 22 або новіший, сторонніх пакетів немає. Запуск: node server.js
   Звук обробляється в пам'яті й ніде не зберігається. */
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), PORT = process.env.PORT || 3000;
const RATE = 16000, MAX_SEC = 46, MAX_BYTES = RATE * 2 * MAX_SEC, MAX_QUEUE = 6, PER_MIN = 60, IDLE = 20 * 60e3;
const TYPES = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };
// інші адреси цього ж сайту, яким можна користуватися диктуванням (через кому у змінній ALLOW_ORIGINS)
const FRIENDS = (process.env.ALLOW_ORIGINS || 'https://tomasmikkelson-arch.github.io').split(',').map(x => x.trim()).filter(Boolean);
// файли сервера й модель назовні не віддаємо
const HIDDEN = /(^|\/)(\.|node_modules|server\.js|package(-lock)?\.json|README\.md|.*\.(bin|wasm|mjs)$)/;

/* розпізнавання: один потік, запити по черзі */
let worker = null, up = null, idle, seq = 0; const waiting = new Map();
function start() {
  clearTimeout(idle); idle = setTimeout(stop, IDLE); idle.unref();
  if (up) return up;
  const w = worker = new Worker(new URL('voice/run.mjs', import.meta.url));
  return up = new Promise((ok, no) => {
    const die = e => { if (worker === w) { worker = up = null; } for (const [id, p] of waiting) if (p.w === w) { waiting.delete(id); p.no(e); } no(e); };
    w.on('message', m => { if (m.ready) return ok(w); const p = waiting.get(m.id); if (!p) return; waiting.delete(m.id); m.error ? p.no(Error(m.error)) : p.ok(m.text); });
    w.on('error', e => { console.error('voice:', e.message); die(e); }); w.on('exit', () => die(Error('worker stopped')));
  });
}
function stop() { if (waiting.size) { idle = setTimeout(stop, 60e3); idle.unref(); return; } worker?.terminate(); worker = up = null; }
async function recognise(pcm) { const w = await start(); return new Promise((ok, no) => { const id = ++seq; waiting.set(id, { ok, no, w }); w.postMessage({ id, pcm }, [pcm]); }); }

/* обмеження на одну адресу, щоб ніхто не зайняв сервер */
const hits = new Map(); setInterval(() => hits.clear(), 60e3).unref();
const ip = q => String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',')[0].trim();
const json = (r, code, o) => { r.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
const own = q => { const o = q.headers.origin; if (!o || FRIENDS.includes(o)) return true; try { const h = new URL(o).host; return h === q.headers.host || h === q.headers['x-forwarded-host']; } catch { return false; } };
let busy = 0;
async function voice(q, r) {
  if (FRIENDS.includes(q.headers.origin)) { r.setHeader('access-control-allow-origin', q.headers.origin); r.setHeader('vary', 'origin'); }
  if (q.method === 'OPTIONS') { r.writeHead(own(q) ? 204 : 403, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, x-draft', 'access-control-max-age': '86400' }); return r.end(); }
  if (q.method === 'GET') { if (/[?&]wake/.test(q.url)) start().catch(() => {}); return json(r, 200, { ok: true }); } // ?wake будить модель, щойно натиснули мікрофон
  if (q.method !== 'POST') return json(r, 405, { error: 'method' });
  if (!own(q)) return json(r, 403, { error: 'origin' });
  const n = (hits.get(ip(q)) || 0) + 1; hits.set(ip(q), n); if (n > PER_MIN) return json(r, 429, { error: 'limit' });
  const draft = q.headers['x-draft'] === '1'; if (busy >= (draft ? 1 : MAX_QUEUE)) return json(r, 503, { error: 'busy' });
  busy++;
  try {
    const bits = []; let len = 0; for await (const b of q) { len += b.length; if (len > MAX_BYTES) { json(r, 413, { error: 'long' }); q.destroy(); return; } bits.push(b); }
    const pcm = new Uint8Array(len - len % 2); pcm.set(Buffer.concat(bits).subarray(0, pcm.length));
    json(r, 200, { text: await recognise(pcm.buffer) });
  } catch (e) { if (!r.headersSent && !r.destroyed) json(r, 500, { error: 'failed' }); console.error('voice:', e.message); } finally { busy--; }
}
async function page(q, r, path) {
  const rel = normalize(decodeURIComponent(path)).replace(/\\/g, '/').replace(/^\/+/, ''); const full = join(ROOT, rel || 'index.html');
  if (rel.includes('..') || HIDDEN.test(rel) || !full.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) { r.writeHead(404); return r.end(); }
  const s = await stat(full).catch(() => null); if (!s?.isFile()) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return r.end('Сторінку не знайдено'); }
  const tag = `"${s.size}-${Math.floor(s.mtimeMs)}"`, head = { 'content-type': TYPES[extname(full)] || 'application/octet-stream', etag: tag, 'cache-control': extname(full) === '.woff2' ? 'public, max-age=31536000' : 'no-cache', 'x-content-type-options': 'nosniff', 'permissions-policy': 'microphone=(self), camera=()', 'referrer-policy': 'strict-origin-when-cross-origin' };
  if (q.headers['if-none-match'] === tag) { r.writeHead(304, head); return r.end(); }
  r.writeHead(200, { ...head, 'content-length': s.size }); if (q.method === 'HEAD') return r.end(); createReadStream(full).pipe(r);
}
http.createServer((q, r) => {
  const path = (q.url || '/').split('?')[0];
  if (path === '/api/voice') return void voice(q, r);
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); }
  page(q, r, path).catch(() => { if (!r.headersSent) r.writeHead(400); r.end(); });
}).listen(PORT, () => console.log('Redagalus: http://localhost:' + PORT));
