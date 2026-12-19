/* Знімає звук із мікрофона й віддає його сторінці невеликими порціями */
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(4096); this.n = 0; }
  process(inputs) {
    const c = inputs[0][0]; if (!c) return true;
    for (let i = 0; i < c.length; i++) { this.buf[this.n++] = c[i]; if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice()); this.n = 0; } }
    return true;
  }
}
registerProcessor('redagalus-mic', Mic);
