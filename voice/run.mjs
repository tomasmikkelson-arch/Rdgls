/* Потік розпізнавання на сервері: один раз складає модель із двох частин і тримає її в пам'яті */
import { parentPort } from 'node:worker_threads';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import * as ort from './ort.wasm.min.mjs';
import { SIZE, transcribe } from './asr.js';
const file = f => readFile(new URL(f, import.meta.url));
ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
ort.env.wasm.wasmBinary = await file('ort-wasm-simd-threaded.wasm');
const tokens = JSON.parse(await file('tokens.json'));
let model = gunzipSync(Buffer.concat([await file('model.0.bin'), await file('model.1.bin')]));
if (model.length !== SIZE) throw Error('model size');
const ses = await ort.InferenceSession.create(new Uint8Array(model.buffer, model.byteOffset, model.length), { executionProviders: ['wasm'], enableCpuMemArena: false }); model = null;
parentPort.on('message', async ({ id, pcm }) => {
  try { const i = new Int16Array(pcm), x = new Float32Array(i.length); for (let k = 0; k < i.length; k++) x[k] = i[k] / 32768; parentPort.postMessage({ id, text: await transcribe(ort, ses, tokens, x, 16000) }); }
  catch (e) { parentPort.postMessage({ id, error: String(e?.message || e) }); }
});
parentPort.postMessage({ ready: 1 });
