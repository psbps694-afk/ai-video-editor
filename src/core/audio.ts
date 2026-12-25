import { audioOf, RATE } from './media'
import { clamp, clipDur, projDur, spans, speechOnTimeline, srcAt } from './model'
import type { Clip, Media, Project } from './types'
/* ---------- noise removal ---------- */
let wk: Worker | null = null, wid = 0; const wait = new Map<number, { ok: (v: any) => void; no: (e: Error) => void; p?: (v: number) => void }>()
function worker() { if (!wk) { wk = new Worker(new URL('../ai/clean.worker.ts', import.meta.url), { type: 'module' }); wk.onmessage = e => { const w = wait.get(e.data.id); if (!w) return; if (e.data.p !== undefined && !e.data.out) return w.p?.(e.data.p); wait.delete(e.data.id); e.data.error ? w.no(new Error(e.data.error)) : w.ok(e.data) }; wk.onerror = e => { for (const w of wait.values()) w.no(new Error(e.message || 'worker')); wait.clear(); wk = null } } return wk }
const denoise = (pcm: Float32Array, p?: (v: number) => void) => new Promise<{ out: Float32Array; vad: Float32Array }>((ok, no) => { const id = ++wid; wait.set(id, { ok, no, p }); worker().postMessage({ id, pcm }, [pcm.buffer]) })
export const mono = (b: AudioBuffer) => { const o = b.getChannelData(0).slice(); for (let c = 1; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < o.length; i++) o[i] += d[i] } if (b.numberOfChannels > 1) for (let i = 0; i < o.length; i++) o[i] /= b.numberOfChannels; return o }
const cleaned = new Map<string, Promise<{ buf: AudioBuffer; vad: Float32Array } | null>>()
export function cleanVoice(m: Media, p?: (v: number) => void) {
  let r = cleaned.get(m.id); if (r) return r
  r = (async () => { const b = await audioOf(m); if (!b) return null; const dry = mono(b), { out, vad } = await denoise(dry.slice(), p); for (let i = 0; i < out.length; i++) out[i] = out[i] * .94 + dry[i] * .06; const buf = new AudioBuffer({ length: out.length, numberOfChannels: 1, sampleRate: RATE }); buf.copyToChannel(out as Float32Array<ArrayBuffer>, 0); return { buf, vad } })(); cleaned.set(m.id, r); r.catch(() => cleaned.delete(m.id)); return r
}
export const freeAudio = () => { cleaned.clear(); mixKey = ''; mixVal = null }
/* ---------- loudness (ITU BS.1770, gated) ---------- */
export function lufs(chs: Float32Array[], sr = RATE) {
  const bq = (d: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number) => { const o = new Float32Array(d.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y } return o }
  const k = chs.map(c => bq(bq(c, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), 1, -2, 1, -1.99004745483398, .99007225036621)); const B = Math.round(.4 * sr), H = Math.round(.1 * sr), z: number[] = []
  for (let i = 0; i + B <= (k[0]?.length ?? 0); i += H) { let s = 0; for (const c of k) { let q = 0; for (let j = i; j < i + B; j += 2) q += c[j] * c[j]; s += q / (B / 2) } z.push(s) } const L = (v: number) => -.691 + 10 * Math.log10(v + 1e-12); const a = z.filter(v => L(v) > -70); if (!a.length) return -70; const g = L(a.reduce((x, y) => x + y, 0) / a.length) - 10, b = a.filter(v => L(v) > g); return b.length ? L(b.reduce((x, y) => x + y, 0) / b.length) : -70
}
/* ---------- change speed without changing the voice pitch (WSOLA) ---------- */
export function stretch(b: AudioBuffer, map: (t: number) => number, dur: number): AudioBuffer {
  const sr = b.sampleRate, n = Math.max(1, Math.ceil(dur * sr)), out = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: sr }), F = 1536, H = F / 2, S = 420, win = new Float32Array(F).map((_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / F)); const src = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), dst = src.map(() => new Float32Array(n + F)), ref = src[0], len = ref.length; let prev = -1
  for (let o = -H; o < n; o += H) {
    let at = Math.round(map((o + H) / sr) * sr) - H; if (prev >= 0) { const want = prev + H; if (Math.abs(at - want) > 2) { let best = -1e9, bo = 0; for (let d = -S; d <= S; d += 6) { const s = at + d; if (s < 0 || s + H >= len || want + H >= len || want < 0) continue; let c = 0, e = 1e-6; for (let i = 0; i < H; i += 8) { const v = ref[s + i]; c += v * ref[want + i]; e += v * v } c /= Math.sqrt(e); if (c > best) { best = c; bo = d } } at += bo } else at = want }
    prev = at; for (let c = 0; c < src.length; c++) for (let i = 0; i < F; i++) { const q = o + i, s = at + i; if (q >= 0 && q < n && s >= 0 && s < len) dst[c][q] += src[c][s] * win[i] }
  } dst.forEach((d, c) => out.copyToChannel(d.subarray(0, n) as Float32Array<ArrayBuffer>, c)); return out
}
function reversed(b: AudioBuffer) { const o = new AudioBuffer({ length: b.length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate }); for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c).slice().reverse() as Float32Array<ArrayBuffer>, c); return o }
/* ---------- the full mix ---------- */
const sig = (p: Project) => JSON.stringify([p.clips.map(c => [c.media, c.in, c.out, c.speed, c.ramp, c.reverse, c.freeze, c.vol, c.fadeIn, c.fadeOut]), p.items.filter(i => i.kind === 'pip').map(i => { const c = i as Clip & { start: number }; return [c.media, c.in, c.out, c.speed, c.ramp, c.reverse, c.freeze, c.vol, c.start, c.fadeIn, c.fadeOut] }), p.audio, p.sound])
let mixKey = '', mixVal: Promise<AudioBuffer> | null = null
export function mix(p: Project): Promise<AudioBuffer> { const k = p.id + sig(p); if (k === mixKey && mixVal) return mixVal; mixKey = k; const v = build(p); mixVal = v; v.catch(() => { if (mixVal === v) { mixKey = ''; mixVal = null } }); return v }
async function build(p: Project): Promise<AudioBuffer> {
  const dur = Math.max(.1, projDur(p)), ctx = new OfflineAudioContext(2, Math.ceil(dur * RATE), RATE), voice = ctx.createGain(), music = ctx.createGain(), fx = ctx.createGain(), out = ctx.destination
  if (p.sound.voice) { const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85; const mud = ctx.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = 260; mud.Q.value = .9; mud.gain.value = -2.5; const pr = ctx.createBiquadFilter(); pr.type = 'peaking'; pr.frequency.value = 3400; pr.Q.value = .8; pr.gain.value = 3.2; const es = ctx.createBiquadFilter(); es.type = 'peaking'; es.frequency.value = 7600; es.Q.value = 2.2; es.gain.value = -2.2; const cp = ctx.createDynamicsCompressor(); cp.threshold.value = -24; cp.ratio.value = 3; cp.attack.value = .006; cp.release.value = .16; cp.knee.value = 12; const mk = ctx.createGain(); mk.gain.value = .72; voice.connect(hp).connect(mud).connect(pr).connect(es).connect(cp).connect(mk).connect(out) } else voice.connect(out)
  music.connect(out); fx.connect(out)
  const gainFor = (m: Media) => { const a = p.analysis[m.id]; return a?.hasSpeech && a.lufs > -60 ? clamp(Math.pow(10, (-19 - a.lufs) / 20), .25, 14) : 1 }
  const add = async (c: Clip, at: number) => {
    const m = p.media[c.media]; if (!m?.hasAudio || c.vol <= .001 || c.freeze) return; const d = clipDur(c); if (at >= dur) return; let b: AudioBuffer | null = null; if (p.sound.clean && p.analysis[m.id]?.hasSpeech) { try { b = (await cleanVoice(m))?.buf ?? null } catch (e) { console.warn('noise removal failed, using original sound', e) } } b ??= await audioOf(m); if (!b) return
    const s = ctx.createBufferSource(), g = ctx.createGain(), v = c.vol * (p.sound.voice ? gainFor(m) : 1), f = Math.min(.012, d / 4), fi = clamp(c.fadeIn, f, d), fo = clamp(c.fadeOut, f, d); let off = c.in
    if (c.speed === 1 && c.ramp === 'none' && !c.reverse) s.buffer = b; else { const q = c.reverse ? reversed(b) : b, L = b.duration; s.buffer = stretch(q, c.reverse ? t => L - srcAt(c, t) : t => srcAt(c, t), d); off = 0 }
    s.connect(g).connect(p.analysis[m.id]?.hasSpeech ? voice : fx); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + Math.min(fi, d / 2)); g.gain.setValueAtTime(v, Math.max(at + Math.min(fi, d / 2), at + d - fo)); g.gain.linearRampToValueAtTime(0, at + d); s.start(at, Math.max(0, off), d)
  }
  for (const { c, s } of spans(p.clips)) await add(c, s); for (const i of p.items) if (i.kind === 'pip') await add(i, i.start)
  const talk = p.audio.some(a => a.kind === 'music') ? speechOnTimeline(p) : []
  for (const a of p.audio) {
    const m = p.media[a.media]; if (!m || a.vol <= .001 || a.start >= dur) continue; const b = await audioOf(m); if (!b) continue; const d = Math.min(a.dur, dur - a.start), g = ctx.createGain(); if (d <= .01) continue
    const lead = a.kind === 'sfx' ? 0 : .01, fi = Math.min(Math.max(a.fadeIn, lead), d / 2), fo = Math.min(Math.max(a.fadeOut, .01), d / 2); g.gain.setValueAtTime(fi ? 0 : a.vol, a.start); if (fi) g.gain.linearRampToValueAtTime(a.vol, a.start + fi); g.gain.setValueAtTime(a.vol, a.start + d - fo); g.gain.linearRampToValueAtTime(0, a.start + d)
    let tail: AudioNode = g; if (a.kind === 'music' && a.duck && talk.length) { const dk = ctx.createGain(), lo = 1 - p.sound.duck * .9; dk.gain.setValueAtTime(1, 0); let last = 0; for (const [x, y] of talk) { const t0 = Math.max(last, x - .22), t1 = Math.max(t0 + .02, x + .02); dk.gain.setValueAtTime(1, t0); dk.gain.linearRampToValueAtTime(lo, t1); const t2 = Math.max(t1, y + .12); dk.gain.setValueAtTime(lo, t2); last = t2 + .4; dk.gain.linearRampToValueAtTime(1, last) } g.connect(dk); tail = dk }
    tail.connect(a.kind === 'music' ? music : a.kind === 'voice' && p.sound.voice ? voice : fx)
    if (a.loop && a.dur > b.duration - a.in) { const X = Math.min(1.2, b.duration / 4); let at = a.start, off = a.in; while (at < a.start + d) { const len = b.duration - off, s = ctx.createBufferSource(), e = ctx.createGain(); s.buffer = b; if (at > a.start) { e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(1, at + X) } const end = at + len; e.gain.setValueAtTime(1, end - X); e.gain.linearRampToValueAtTime(0, end); s.connect(e).connect(g); s.start(at, off, Math.min(len, a.start + d - at)); at = end - X; off = 0 } }
    else { const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(a.start, a.in, d) }
  }
  const r = await ctx.startRendering(), ch = [r.getChannelData(0), r.getChannelData(1)]; let k = 1; if (p.sound.master) { const l = lufs(ch); if (l > -50) k = clamp(Math.pow(10, (-14 - l) / 20), .1, 6) } limit(ch, k); return r
}
/** look-ahead limiter, peak -1 dB */
function limit(ch: Float32Array[], k: number) { const C = .891, n = ch[0].length, W = 240; let g = 1; const need = new Float32Array(Math.ceil(n / W) + 2).fill(1); for (let i = 0; i < n; i++) { let m = 0; for (const c of ch) { c[i] *= k; const a = Math.abs(c[i]); if (a > m) m = a } if (m > C) { const j = (i / W) | 0; need[j] = Math.min(need[j], C / m) } } for (let j = 0; j < need.length - 1; j++) { const t0 = g, t1 = Math.min(need[j], need[j + 1], g + .012); for (let i = j * W; i < Math.min(n, (j + 1) * W); i++) { const q = Math.min(need[j], t0 + (t1 - t0) * ((i - j * W) / W)); for (const c of ch) c[i] *= q } g = Math.min(t1, 1) } }
/* ---------- music beats ---------- */
export function findBeats(b: AudioBuffer, max = 180): { bpm: number; beats: number[] } {
  const d = mono(b), sr = b.sampleRate, H = Math.round(sr / 100), n = Math.min(Math.floor(d.length / H), max * 100), e = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { let s = 0, l = 0; for (let j = i * H; j < (i + 1) * H; j++) { lp += (d[j] - lp) * .03; l += lp * lp; const h = d[j] - lp; s += h * h } e[i] = Math.log1p(l / H * 4000) + .6 * Math.log1p(s / H * 4000) }
  const o = new Float32Array(n); for (let i = 2; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 2]); let mean = 0; for (const v of o) mean += v / n; for (let i = 0; i < n; i++) o[i] = Math.max(0, o[i] - mean); let bl = 60, bs = -1; for (let lag = 32; lag <= 100; lag++) { let s = 0; for (let i = 0; i + lag * 2 < n; i++) s += o[i] * (o[i + lag] + .5 * o[i + lag * 2]); s *= Math.exp(-.5 * ((Math.log2(lag / 52)) / .7) ** 2); if (s > bs) { bs = s; bl = lag } }
  let P = bl, ph = 0, bp = -1; for (let q = bl - .8; q <= bl + .8; q += .05) for (let s = 0; s < q; s += 1) { let v = 0; for (let x = s; x < n - 1; x += q) v += Math.max(o[Math.round(x)], o[Math.max(0, Math.round(x) - 1)]); v /= n / q; if (v > bp) { bp = v; P = q; ph = s } } const beats: number[] = []; for (let x = ph; x < n; x += P) beats.push(x / 100); return { bpm: Math.round(6000 / P), beats }
}
