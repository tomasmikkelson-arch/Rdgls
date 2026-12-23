/* Redagalus на власному хостингу: роздає сайт.
   Потрібен Node.js 22 або новіший, сторонніх пакетів немає. Запуск: node server.js */
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), PORT = process.env.PORT || 3000;
const TYPES = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };
// файли сервера назовні не віддаємо
const HIDDEN = /(^|\/)(\.|node_modules|server\.js|package(-lock)?\.json|README\.md|.*\.(bin|wasm|mjs)$)/;

async function page(q, r, path) {
  const rel = normalize(decodeURIComponent(path)).replace(/\\/g, '/').replace(/^\/+/, ''); const full = join(ROOT, rel || 'index.html');
  if (rel.includes('..') || HIDDEN.test(rel) || !full.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) { r.writeHead(404); return r.end(); }
  const s = await stat(full).catch(() => null); if (!s?.isFile()) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return r.end('Сторінку не знайдено'); }
  const tag = `"${s.size}-${Math.floor(s.mtimeMs)}"`, head = { 'content-type': TYPES[extname(full)] || 'application/octet-stream', etag: tag, 'cache-control': extname(full) === '.woff2' ? 'public, max-age=31536000' : 'no-cache', 'x-content-type-options': 'nosniff', 'permissions-policy': 'microphone=(), camera=()', 'referrer-policy': 'strict-origin-when-cross-origin' };
  if (q.headers['if-none-match'] === tag) { r.writeHead(304, head); return r.end(); }
  r.writeHead(200, { ...head, 'content-length': s.size }); if (q.method === 'HEAD') return r.end(); createReadStream(full).pipe(r);
}
http.createServer((q, r) => {
  const path = (q.url || '/').split('?')[0];
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); }
  page(q, r, path).catch(() => { if (!r.headersSent) r.writeHead(400); r.end(); });
}).listen(PORT, () => console.log('Redagalus: http://localhost:' + PORT));
