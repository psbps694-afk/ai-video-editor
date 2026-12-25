import { Rnnoise } from '@shiguredo/rnnoise-wasm'
let lib: Promise<Rnnoise> | null = null
/** RNNoise: removes background noise and also tells where a human voice is (every 10 ms) */
self.onmessage = async (e: MessageEvent<{ id: number; pcm: Float32Array }>) => {
  const { id, pcm } = e.data
  try {
    const R = await (lib ??= Rnnoise.load()), st = R.createDenoiseState(), n = R.frameSize, N = Math.ceil(pcm.length / n), out = new Float32Array(pcm.length), vad = new Float32Array(N), f = new Float32Array(n)
    // the model answers one frame late, so read one extra frame and shift back to stay in sync
    for (let i = 0; i <= N; i++) { f.fill(0); f.set(pcm.subarray(i * n, Math.min(pcm.length, (i + 1) * n))); for (let k = 0; k < n; k++) f[k] *= 32768; const v = st.processFrame(f); if (i > 0) { const o = (i - 1) * n; for (let k = 0; k < n && o + k < out.length; k++) out[o + k] = f[k] / 32768; vad[i - 1] = v } if (i % 400 === 0) postMessage({ id, p: i / N }) }
    st.destroy(); postMessage({ id, out, vad }, { transfer: [out.buffer, vad.buffer] })
  } catch (err) { postMessage({ id, error: String(err) }) }
}
