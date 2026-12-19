/* Від звуку до тексту: ознаки (80 мел-смуг, як у NVIDIA NeMo) і розшифрування CTC.
   У браузері звідси береться лише to16k, решта працює на сервері (run.mjs). */
const N = 512, WIN = 400, HOP = 160, MEL = 80;
export const SIZE = 132445134; // модель після розпакування, байтів

// зниження частоти дискретизації до 16 кГц із фільтром
export function to16k(x, sr) {
  if (sr === 16000) return x;
  const r = sr / 16000, n = Math.floor(x.length / r), out = new Float32Array(n), cut = Math.min(1, 1 / r) * .95, half = Math.ceil(12 * Math.max(1, r));
  for (let i = 0; i < n; i++) {
    const c = i * r, a = Math.ceil(c - half), b = Math.floor(c + half); let s = 0, w = 0;
    for (let k = a; k <= b; k++) { const d = k - c, z = Math.PI * d * cut, v = (d ? Math.sin(z) / z : 1) * (.5 + .5 * Math.cos(Math.PI * d / half)); w += v; if (k >= 0 && k < x.length) s += x[k] * v; }
    out[i] = s / w;
  }
  return out;
}

// мел-фільтри Слейні
const bank = (() => {
  const hz2mel = f => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27), mel2hz = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
  const top = hz2mel(8000), pts = Array.from({ length: MEL + 2 }, (_, i) => mel2hz(top * i / (MEL + 1)));
  return Array.from({ length: MEL }, (_, m) => { const [l, c, h] = pts.slice(m, m + 3), row = []; for (let k = 0; k <= N / 2; k++) { const f = k * 16000 / N, v = Math.max(0, Math.min((f - l) / (c - l), (h - f) / (h - c))); if (v > 0) row.push([k, v * 2 / (h - l)]); } return row; });
})();
const hann = Float64Array.from({ length: WIN }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (WIN - 1)));
const cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sin = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
const rev = Uint16Array.from({ length: N }, (_, i) => parseInt(i.toString(2).padStart(9, '0').split('').reverse().join(''), 2));
function fft(re, im) {
  for (let i = 0; i < N; i++) if (rev[i] > i) { const j = rev[i]; let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, st = N / s; for (let i = 0; i < N; i += s) for (let j = 0; j < h; j++) { const c = cos[j * st], d = -sin[j * st], a = i + j, b = a + h, r = re[b] * c - im[b] * d, m = re[b] * d + im[b] * c; re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m; } }
}
export function features(x) {
  const T = 1 + Math.floor(x.length / HOP), out = new Float32Array(MEL * T), re = new Float64Array(N), im = new Float64Array(N), off = (N - WIN) / 2;
  const at = i => { if (i < 0 || i >= x.length) return 0; return x[i] - (i ? .97 * x[i - 1] : 0); };
  for (let t = 0; t < T; t++) {
    re.fill(0); im.fill(0); const s = t * HOP - N / 2;
    for (let i = 0; i < WIN; i++) re[off + i] = at(s + off + i) * hann[i];
    fft(re, im);
    for (let m = 0; m < MEL; m++) { let e = 0; for (const [k, v] of bank[m]) e += v * (re[k] * re[k] + im[k] * im[k]); out[m * T + t] = Math.log(e + 2 ** -24); }
  }
  for (let m = 0; m < MEL; m++) { let a = 0, d = 0; for (let t = 0; t < T; t++) a += out[m * T + t]; a /= T; for (let t = 0; t < T; t++) d += (out[m * T + t] - a) ** 2; d = Math.sqrt(d / Math.max(1, T - 1)) + 1e-5; for (let t = 0; t < T; t++) out[m * T + t] = (out[m * T + t] - a) / d; }
  return { data: out, T };
}
// дозволяємо лише українські, російські й англійські склади, решта мов моделі тут заважала б
const allow = i => i === 2560 || i >= 1280 && i < 1792 || i >= 512 && i < 768;
export function decode(lp, dims, tokens) {
  const [, T, V] = dims; let prev = -1, s = '';
  for (let t = 0; t < T; t++) { let b = 2560, v = -1e9; for (let i = 0; i < V; i++) if (allow(i) && lp[t * V + i] > v) { v = lp[t * V + i]; b = i; } if (b !== prev && b !== 2560 && tokens[b] !== '<unk>') s += tokens[b]; prev = b; }
  return s.replace(/▁/g, ' ').replace(/\s+([.,?])/g, '$1').replace(/,+([.?])/g, '$1').replace(/\s+/g, ' ').replace(/(?<=[а-яіїєґ])['`](?=[а-яіїєґ])/gi, '’').trim();
}
export async function transcribe(ort, ses, tokens, pcm, sr) {
  const x = to16k(pcm, sr); if (x.length < 4800) return '';
  // по чверть секунди тиші з боків, щоб не губилися перші й останні звуки
  const p = new Float32Array(x.length + 8000); p.set(x, 4000);
  const { data, T } = features(p), r = await ses.run({ audio_signal: new ort.Tensor('float32', data, [1, MEL, T]), length: new ort.Tensor('int64', BigInt64Array.of(BigInt(T)), [1]) });
  return decode(r.logprobs.data, r.logprobs.dims, tokens);
}
