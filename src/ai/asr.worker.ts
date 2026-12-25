import { env, pipeline } from '@huggingface/transformers'
let pipe: any = null, name = ''
self.onmessage = async (e: MessageEvent<{ base: string; model: string; pcm: Float32Array; parts: [number, number][]; local: boolean; language: 'en' | 'hi'; threads: number }>) => {
  const { base, model, pcm, parts, language, local, threads } = e.data
  try {
    env.allowLocalModels = false; env.allowRemoteModels = true; env.useBrowserCache = !local; env.remoteHost = local ? base : 'https://huggingface.co/'; env.remotePathTemplate = local ? 'models/{model}/' : '{model}/resolve/{revision}/'; const w = (env.backends.onnx as any).wasm; w.wasmPaths = { mjs: base + 'ort/ort-wasm-simd-threaded.mjs', wasm: base + 'ort/ort-wasm-simd-threaded.wasm' }; w.numThreads = threads; w.proxy = false
    if (!pipe || name !== model) { const got = new Map<string, [number, number]>(); pipe = await pipeline('automatic-speech-recognition', model, { dtype: 'q8', device: 'wasm', progress_callback: (x: any) => { if (x.status === 'progress' && x.total) { got.set(x.file, [x.loaded, x.total]); let a = 0, b = 0; for (const [l, t] of got.values()) { a += l; b += t } postMessage({ load: a / Math.max(b, 2e7), mb: b / 1e6 }) } } }); name = model }
    postMessage({ ready: 1 })
    let done = 0; const all = parts.reduce((s, p) => s + p[1] - p[0], 0), words: { t: string; s: number; e: number }[] = []
    for (const [a, b] of parts) { const r = await pipe(pcm.slice(a * 16000 | 0, b * 16000 | 0), { return_timestamps: 'word', language, task: 'transcribe', no_repeat_ngram_size: 6, max_new_tokens: Math.min(440, 40 + Math.ceil((b - a) * 14)) }); for (const c of r.chunks ?? []) { const t = String(c.text).trim(); if (!t) continue; const s = a + (c.timestamp[0] ?? 0), en = a + (c.timestamp[1] ?? (c.timestamp[0] ?? 0) + .3); words.push({ t, s, e: Math.max(s + .04, Math.min(en, b + .2)) }) } done += b - a; postMessage({ part: done / all }) }
    postMessage({ words, language })
  } catch (err) { postMessage({ error: String((err as Error)?.message ?? err) }) }
}
