import type { Adj, AudioItem, Captions, Clip, Item, Look, Media, Project, RampId, StickerItem, TextItem, VideoItem, Word, Kf, Aspect } from './types'
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3)
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => t * t * (3 - 2 * t)
export const zeroAdj = (): Adj => ({ brightness: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0 })
export const zeroLook = (): Look => ({ ...zeroAdj(), lut: 'none', lutAmt: 0.8, grain: 0, glow: 0, vignette: 0, bars: 0 })
export const newClip = (m: Media, i = 0, o = m.dur): Clip => ({
  id: uid(), media: m.id, in: i, out: o, speed: 1, ramp: 'none', reverse: false, freeze: 0, x: 0, y: 0, scale: 1, rot: 0, opacity: 1, kf: [], blend: 'normal',
  flip: false, crop: { l: 0, t: 0, r: 0, b: 0 }, fit: 'fill', fix: zeroAdj(), adj: zeroAdj(), vol: 1, fadeIn: 0, fadeOut: 0,
  bg: { mode: 'none', amt: 0.6, color: '#1b2a3a' }, key: { on: false, color: '#00d040', sim: 0.35, smooth: 0.12 },
  mask: { shape: 'none', size: 0.8, feather: 0.05, invert: false, x: 0, y: 0 }, trans: { type: 'none', dur: 0.4 }, pan: [], panOn: false,
})
export const newPip = (m: Media, start: number): VideoItem => ({ ...newClip(m, 0, m.kind === 'image' ? 4 : m.dur), kind: 'pip', start, scale: 0.42, x: 0.22, y: -0.24, fit: 'black' })
export const newText = (p: Partial<TextItem> = {}): TextItem => ({
  id: uid(), kind: 'text', start: 0, dur: 3, text: 'Text', font: 'Poppins', size: 84, color: '#ffffff', bg: '#000000', bgAlpha: 0, stroke: '#000000', strokeW: 0, shadow: 0.5, weight: 700,
  upper: false, align: 'center', anim: 'pop', animOut: 'fade', behind: false, role: 'text', x: 0, y: 0, scale: 1, rot: 0, opacity: 1, kf: [], blend: 'normal', ...p,
})
export const newSticker = (sticker: string, start: number, p: Partial<StickerItem> = {}): StickerItem => ({ id: uid(), kind: 'sticker', start, dur: 2.5, sticker, color: '#F6B42C', anim: 'pop', animOut: 'fade', x: 0.2, y: -0.2, scale: 1, rot: 0, opacity: 1, kf: [], blend: 'normal', ...p })
export const newAudio = (kind: AudioItem['kind'], m: Media, start: number, p: Partial<AudioItem> = {}): AudioItem => ({ id: uid(), kind, media: m.id, start, in: 0, dur: m.dur, vol: kind === 'music' ? 0.5 : 1, fadeIn: kind === 'music' ? 0.6 : 0, fadeOut: kind === 'music' ? 1.6 : 0, loop: kind === 'music', duck: kind === 'music', ...p })
export const defCaptions = (): Captions => ({ on: true, style: 'bold', font: 'Poppins', size: 66, color: '#ffffff', hi: '#FFD43B', y: 0.24, script: 'orig', words: 4, upper: false, anim: 'pop' })
export const newProject = (name: string): Project => ({
  id: uid(), v: 1, name, created: Date.now(), updated: Date.now(), aspect: '9:16', styleId: '', media: {}, clips: [], items: [], audio: [], words: {}, captions: defCaptions(), look: zeroLook(), bgColor: '#000000',
  sound: { clean: true, voice: true, duck: 0.75, master: true }, analysis: {}, brand: { name: '', role: '' }, customLuts: {},
})
/* ---------- speed ---------- */
export const RAMPS: Record<RampId, [number, number][]> = {
  none: [[0, 1], [1, 1]], montage: [[0, 1], [0.3, 3], [0.5, 0.6], [0.7, 0.6], [0.85, 3], [1, 1]], hero: [[0, 2.6], [0.35, 2.6], [0.5, 0.45], [0.75, 0.45], [1, 1.6]],
  bullet: [[0, 3], [0.35, 3], [0.45, 0.4], [0.6, 0.4], [0.7, 3], [1, 3]], jump: [[0, 1], [0.4, 1], [0.5, 4], [0.6, 1], [1, 1]], flashin: [[0, 4], [0.45, 1], [1, 1]], flashout: [[0, 1], [0.55, 1], [1, 4]],
}
const tabs = new Map<RampId, Float64Array>(); const N = 256
function rampTab(id: RampId) {
  let t = tabs.get(id); if (t) return t
  const p = RAMPS[id] ?? RAMPS.none; const sp = (u: number) => { let i = 1; while (i < p.length - 1 && u > p[i][0]) i++; const [a, sa] = p[i - 1], [b, sb] = p[i]; return lerp(sa, sb, ease(clamp((u - a) / (b - a || 1), 0, 1))) }
  t = new Float64Array(N + 1); for (let i = 0; i < N; i++) t[i + 1] = t[i] + 1 / N / sp((i + 0.5) / N); tabs.set(id, t); return t
}
type Spd = Pick<Clip, 'in' | 'out' | 'speed' | 'ramp' | 'reverse' | 'freeze'>
export const clipDur = (c: Spd) => c.freeze > 0 ? c.freeze : Math.max(0.03, (c.out - c.in) / c.speed * rampTab(c.ramp)[N])
/** clip-local timeline seconds -> source seconds. Works a little outside the clip too (used by transitions). */
export function srcAt(c: Spd, tau: number) {
  if (c.freeze > 0) return c.in
  const L = c.out - c.in, d = clipDur(c); let u: number
  if (c.ramp === 'none' || tau <= 0 || tau >= d) u = tau <= 0 ? tau * c.speed / L : tau >= d ? 1 + (tau - d) * c.speed / L : tau / d
  else { const tab = rampTab(c.ramp), x = tau / d * tab[N]; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (tab[m] <= x) a = m; else b = m } u = (a + (x - tab[a]) / (tab[b] - tab[a])) / N }
  return c.reverse ? c.out - u * L : c.in + u * L
}
/** source seconds -> clip-local timeline seconds */
export function tauAt(c: Spd, s: number) {
  if (c.freeze > 0) return 0
  let u = clamp((s - c.in) / (c.out - c.in || 1), 0, 1); if (c.reverse) u = 1 - u
  const tab = rampTab(c.ramp), i = Math.min(N - 1, Math.floor(u * N)); return lerp(tab[i], tab[i + 1], u * N - i) / tab[N] * clipDur(c)
}
export interface Span { c: Clip; s: number; e: number; i: number }
const spanCache = new WeakMap<Clip[], Span[]>()
export function spans(clips: Clip[]): Span[] { let r = spanCache.get(clips); if (r) return r; let t = 0; r = clips.map((c, i) => { const d = clipDur(c); const o = { c, s: t, e: t + d, i }; t += d; return o }); spanCache.set(clips, r); return r }
export const projDur = (p: Project) => { const s = spans(p.clips); return s.length ? s[s.length - 1].e : 0 }
export const spanAt = (p: Project, t: number) => { const s = spans(p.clips); return s.find(x => t < x.e - 1e-6) ?? s[s.length - 1] }
export const itemDur = (i: Item) => i.kind === 'pip' ? clipDur(i) : i.dur
export const ratio = (a: Aspect) => ({ '9:16': 9 / 16, '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5 })[a]
export function frameSize(a: Aspect, short: number): [number, number] { const r = ratio(a); const e = (n: number) => Math.round(n / 2) * 2; return r >= 1 ? [e(short * r), short] : [short, e(short / r)] }
/* ---------- keyframes ---------- */
export function pose(b: { x: number; y: number; scale: number; rot: number; opacity: number; kf: Kf[] }, tau: number): Kf {
  const k = b.kf; if (!k.length) return { t: tau, x: b.x, y: b.y, scale: b.scale, rot: b.rot, opacity: b.opacity }
  if (tau <= k[0].t) return k[0]; const z = k[k.length - 1]; if (tau >= z.t) return z
  let i = 1; while (k[i].t < tau) i++; const a = k[i - 1], c = k[i], u = ease((tau - a.t) / (c.t - a.t || 1))
  return { t: tau, x: lerp(a.x, c.x, u), y: lerp(a.y, c.y, u), scale: lerp(a.scale, c.scale, u), rot: lerp(a.rot, c.rot, u), opacity: lerp(a.opacity, c.opacity, u) }
}
export function panAt(c: Clip, s: number) {
  const p = c.pan; if (!c.panOn || !p.length) return { x: 0.5, y: 0.5 }; if (s <= p[0].t) return p[0]; const z = p[p.length - 1]; if (s >= z.t) return z
  let a = 0, b = p.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (p[m].t <= s) a = m; else b = m } const u = (s - p[a].t) / (p[b].t - p[a].t || 1); return { x: lerp(p[a].x, p[b].x, u), y: lerp(p[a].y, p[b].y, u) }
}
/* ---------- captions come from words in source time, so they always follow every cut ---------- */
export interface CapWord { id: string; s: number; e: number; t: string; key: boolean; src: Word; media: string }
export interface CapLine { id: string; s: number; e: number; words: CapWord[] }
export function timelineWords(p: Project): CapWord[] {
  const out: CapWord[] = []
  for (const { c, s } of spans(p.clips)) {
    if (c.reverse || c.freeze) continue; const ws = p.words[c.media]; if (!ws) continue
    for (const w of ws) { const m = (w.s + w.e) / 2; if (m < c.in || m >= c.out) continue; const a = s + tauAt(c, Math.max(w.s, c.in)), b = s + tauAt(c, Math.min(w.e, c.out)); out.push({ id: w.id, s: a, e: Math.max(b, a + 0.05), t: p.captions.script === 'latin' && w.r ? w.r : w.t, key: !!w.key, src: w, media: c.media }) }
  }
  return out
}
let capKey: [unknown, unknown, unknown] = [0, 0, 0], capVal: CapLine[] = []
export function capLines(p: Project): CapLine[] {
  if (capKey[0] === p.clips && capKey[1] === p.words && capKey[2] === p.captions) return capVal
  // words are first grouped by pauses and full stops, then shared out evenly so no single word is left alone
  const max = p.captions.words, lines: CapLine[] = [], runs: CapWord[][] = [[]]
  for (const w of timelineWords(p)) { const r = runs[runs.length - 1], l = r[r.length - 1]; if (l && (w.s - l.e > 0.55 || /[.?!।]$/.test(l.t))) runs.push([w]); else r.push(w) }
  for (const r of runs) { if (!r.length) continue; const len = r.reduce((n, x) => n + x.t.length + 1, 0), k = Math.min(r.length, Math.max(Math.ceil(r.length / max), Math.ceil(len / (max * 7.5)))); let at = 0; for (let g = 0; g < k; g++) { const want = len * (g + 1) / k; const cur: CapWord[] = []; let c = r.slice(0, at).reduce((n, x) => n + x.t.length + 1, 0); while (at < r.length && r.length - at > k - g - 1 && cur.length < max && (g === k - 1 && r.length - at <= max || !cur.length || c + (r[at].t.length + 1) / 2 <= want)) { c += r[at].t.length + 1; cur.push(r[at++]) } if (cur.length) lines.push({ id: cur[0].id + cur[0].s.toFixed(2), s: cur[0].s, e: cur[cur.length - 1].e, words: cur }) } while (at < r.length) { const cur = r.slice(at, at + max); at += cur.length; lines.push({ id: cur[0].id + cur[0].s.toFixed(2), s: cur[0].s, e: cur[cur.length - 1].e, words: cur }) } }
  for (let i = 0; i < lines.length; i++) { const n = lines[i + 1]; lines[i].e = Math.min(lines[i].e + 0.35, n ? n.s : 1e9, Math.max(projDur(p), lines[i].e)) }
  capKey = [p.clips, p.words, p.captions]; capVal = lines; return lines
}
/* ---------- keep overlays stuck to the same moment when the main track changes ---------- */
export function withRipple(p: Project, clips: Clip[]): Project {
  const old = spans(p.clips), nw = spans(clips), od = projDur(p), nd = nw.length ? nw[nw.length - 1].e : 0
  const map = (t: number) => {
    if (t >= od - 0.02) return nd; const o = old.find(x => t < x.e - 1e-6) ?? old[old.length - 1]; if (!o) return t; const src = srcAt(o.c, t - o.s)
    let best = nw.find(x => x.c.id === o.c.id && src >= x.c.in - 1e-3 && src <= x.c.out + 1e-3) ?? nw.find(x => x.c.media === o.c.media && src >= x.c.in - 1e-3 && src <= x.c.out + 1e-3)
    if (best) return best.s + (o.c.freeze || best.c.freeze ? Math.min(t - o.s, clipDur(best.c)) : tauAt(best.c, src))
    const later = nw.find(x => old.findIndex(y => y.c.id === x.c.id) > o.i); return later ? later.s : clamp(t, 0, nd)
  }
  const full = (s: number, d: number) => s < 0.05 && s + d > od - 0.1
  const items = p.items.map(it => { const d = itemDur(it); if (full(it.start, d) && it.kind !== 'pip') return { ...it, dur: nd } as Item; let s = map(it.start); if (it.kind !== 'pip') { const atEnd = it.start + d >= od - 0.05; const dd = Math.min(d, nd); s = atEnd ? Math.max(0, nd - dd) : Math.min(s, Math.max(0, nd - 0.3)); return { ...it, start: s, dur: Math.max(0.3, Math.min(dd, nd - s)) } as Item } return { ...it, start: Math.min(s, Math.max(0, nd - 0.3)) } })
  const audio = p.audio.map(a => { if (a.kind === 'music') { const f = full(a.start, a.dur); const s = f ? 0 : map(a.start); return { ...a, start: s, dur: f ? nd : Math.max(0.3, Math.min(a.dur, nd - s)) } } return { ...a, start: clamp(map(a.start), 0, Math.max(0, nd - 0.05)) } })
  return { ...p, clips, items, audio }
}
export const speechOnTimeline = (p: Project): [number, number][] => {
  const o: [number, number][] = []
  for (const { c, s } of spans(p.clips)) { const an = p.analysis[c.media]; if (!an || c.vol <= 0.01 || c.freeze || !an.hasSpeech) continue; for (const [a, b] of an.speech) { if (b <= c.in || a >= c.out) continue; const x = s + tauAt(c, clamp(a, c.in, c.out)), y = s + tauAt(c, clamp(b, c.in, c.out)); o.push([Math.min(x, y), Math.max(x, y)]) } }
  for (const a of p.audio) if (a.kind === 'voice') o.push([a.start, a.start + a.dur])
  o.sort((a, b) => a[0] - b[0]); const m: [number, number][] = []; for (const x of o) { const l = m[m.length - 1]; if (l && x[0] - l[1] < 0.45) l[1] = Math.max(l[1], x[1]); else m.push([x[0], x[1]]) } return m
}
export const fmt = (t: number) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}` }
