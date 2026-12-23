// Завантажує файли сайту в ізольований контекст Node у тому самому порядку, що й index.html (спільне для експорту, адаптера й замірів)
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export function loadEngine({ seed = 1, root = ROOT } = {}) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
  const load = files.slice(0, files.indexOf('pipeline.js') + 1).filter(f => !/^(icons\.js|voice\/voice\.js)$/.test(f));
  let s = seed; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const M = Object.create(Math, { random: { value: rnd } });
  const ctx = vm.createContext({ console, Math: M, Date, setTimeout, clearTimeout, TextEncoder, TextDecoder, document: { querySelector: () => null }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  vm.runInContext(load.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n') + '\n;this.Engine=Engine;this.Pipeline=Pipeline;this.Archive=Archive;this.Intent=Intent;this.Safety=typeof Safety==="undefined"?null:Safety;this.Contract=typeof Contract==="undefined"?null:Contract;this.TOPICS=TOPICS;this.Envelope=Envelope;', ctx);
  ctx.Archive.use('archive/', p => fs.promises.readFile(path.join(root, 'archive', p), 'utf8').then(t => /\.json$/.test(p) ? JSON.parse(t) : t));
  if (ctx.Contract) { const E0 = ctx.Engine; E0.contract = t => ctx.Contract.of(E0.prepare(t), t); }
  return { ctx, E: ctx.Engine, P: ctx.Pipeline, run: c => vm.runInContext(c, ctx), seed: n => { s = n; }, reset: () => { ctx.Engine.reset(1); s = 1; } };
}
