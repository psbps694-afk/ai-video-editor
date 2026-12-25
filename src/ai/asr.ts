import { url } from '../core/media'
import { uid } from '../core/model'
import type { Word } from '../core/types'
import { hasDeva, roman } from './hinglish'
export type SpeechLang = 'auto' | 'en' | 'hi' | 'hinglish'
export const MODELS = { fast: { id: 'onnx-community/whisper-tiny_timestamped', mb: 41 }, good: { id: 'onnx-community/whisper-base_timestamped', mb: 77 }, best: { id: 'onnx-community/whisper-small_timestamped', mb: 249 } } as const
export type ModelId = keyof typeof MODELS
/** join speech into parts of up to 27 s, always split in a silent place */
export function partsOf(sp: [number, number][], dur: number): [number, number][] { const o: [number, number][] = []; for (const [a, b] of sp) { const s = Math.max(0, a - .2), e = Math.min(dur, b + .25), l = o[o.length - 1]; if (l && e - l[0] < 27) l[1] = e; else if (e - s < 28) o.push([s, e]); else for (let x = s; x < e; x += 26) o.push([x, Math.min(e, x + 26)]) } return o.filter(p => p[1] - p[0] > .25) }
export const FILL = /^(u+m+|u+h+|e+r+|h+m+m*|a+h+m+|uh-?huh|mm+|अं+|उम्म*|हम्म*|आं+|अम्म*|umm*|ummm*)[.,!?…-]*$/i
export async function transcribe(pcm48: Float32Array, sp: [number, number][], dur: number, lang: SpeechLang, model: ModelId, on: (v: number, s: 'load' | 'listen', mb?: number) => void, signal?: AbortSignal): Promise<{ words: Word[]; lang: 'en' | 'hi' }> {
  const n = Math.floor(pcm48.length / 3), pcm = new Float32Array(n); for (let i = 0; i < n; i++) { const j = i * 3; pcm[i] = ((pcm48[j - 2] ?? 0) + 2 * (pcm48[j - 1] ?? 0) + 3 * pcm48[j] + 2 * (pcm48[j + 1] ?? 0) + (pcm48[j + 2] ?? 0)) / 9 } let pk = 0; for (const v of pcm) pk = Math.max(pk, Math.abs(v)); if (pk > .001 && pk < .5) for (let i = 0; i < n; i++) pcm[i] *= .7 / pk
  const w = new Worker(new URL('./asr.worker.ts', import.meta.url), { type: 'module' }); const parts = partsOf(sp, dur)
  try {
    const r = await new Promise<{ words: { t: string; s: number; e: number }[]; language: 'en' | 'hi' }>((ok, no) => { signal?.addEventListener('abort', () => no(new DOMException('stop', 'AbortError'))); w.onerror = e => no(new Error(e.message || 'speech worker')); w.onmessage = e => { const d = e.data; if (d.error) no(new Error(d.error)); else if (d.words) ok(d); else if (d.load !== undefined) on(Math.min(1, d.load), 'load', d.mb); else if (d.part !== undefined) on(d.part, 'listen'); else if (d.ready) on(0, 'listen') }; const th = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1; w.postMessage({ base: url(''), model: MODELS[model].id, pcm, parts, lang, threads: th }, [pcm.buffer]) })
    return { words: tidy(r.words, sp), lang: r.language }
  } finally { w.terminate() }
}
/** drop words the model imagined in silence, fix order and overlaps */
export function tidy(raw: { t: string; s: number; e: number }[], sp: [number, number][]): Word[] {
  const o: Word[] = []; let rep = 0; for (const r of raw) { const t = r.t.replace(/^[\s♪♫*[\](){}]+|[\s♪♫*[\](){}]+$/g, ''); if (!t || /^[.,!?।-]+$/.test(t)) { if (o.length && /[.!?।]/.test(t)) o[o.length - 1].t += t; continue } const near = sp.some(([a, b]) => r.e > a - .35 && r.s < b + .35); if (!near) continue; const l = o[o.length - 1]; if (l && l.t.toLowerCase() === t.toLowerCase()) { if (++rep > 2) continue } else rep = 0; const s = Math.max(r.s, l ? l.e : 0); const e = Math.max(s + .05, Math.min(r.e, s + 1.6)); o.push({ id: uid(), s, e, t, ...(hasDeva(t) ? { r: roman(t) } : {}) }) } return o
}
export const wordsFromText = (text: string, s: number, e: number): Word[] => { const t = text.trim().split(/\s+/).filter(Boolean), len = t.reduce((n, x) => n + x.length + 1.5, 0); let at = s; return t.map(x => { const d = (e - s) * (x.length + 1.5) / len, w: Word = { id: uid(), s: at, e: at + d * .96, t: x, ...(hasDeva(x) ? { r: roman(x) } : {}) }; at += d; return w }) }
/** the user pasted what was said: spread it over the parts where a voice was heard */
export function alignScript(text: string, sp: [number, number][]): Word[] { const w = text.trim().split(/\s+/).filter(Boolean); if (!w.length || !sp.length) return []; const cost = w.map(x => x.replace(/[^\p{L}\p{M}\p{N}]/gu, '').length + 1.5 + (/[.!?।,]$/.test(x) ? 1.5 : 0)), C = cost.reduce((a, b) => a + b, 0), T = sp.reduce((a, b) => a + b[1] - b[0], 0); const at = (q: number) => { let l = q * T; for (const [a, b] of sp) { if (l <= b - a) return a + l; l -= b - a } return sp[sp.length - 1][1] }; let c = 0; return w.map((x, i) => { const s = at(c / C + 1e-6); c += cost[i]; const e = at((c - .3) / C); return { id: uid(), s, e: e > s && e - s < 2 ? e : s + .3, t: x, ...(hasDeva(x) ? { r: roman(x) } : {}) } }) }
