import { GL, type Draw } from './gl'
import { makeReader, Reader, rt } from './media'
import { capLines, clamp, clipDur, itemDur, panAt, pose, spans, srcAt } from './model'
import { countChars, drawCaption, drawSticker, drawTextItem, ensureFonts, fontsReady } from './text2d'
import { personMask } from './vision'
import { db } from './db'
import type { AnimId, Clip, Media, Project, StickerItem, TextItem } from './types'
interface Frame { canvas: TexImageSource & CanvasImageSource; w: number; h: number; ts: number }
/** One renderer is used for both the preview and the export, so they always match. */
export class Renderer {
  g: GL; private readers = new Map<string, Promise<Reader | null>>(); private masks = new Map<string, { ts: number; data: Float32Array; w: number; h: number }>(); private last = new Map<string, number>(); segFailed = false; showCaptions = true
  constructor(public canvas: HTMLCanvasElement | OffscreenCanvas, public maxSide: number) { this.g = new GL(canvas) }
  fonts(p: Project) { const f = [p.captions.font, ...p.items.flatMap(i => i.kind === 'text' ? [i.font] : [])]; if (p.items.some(i => i.kind === 'sticker')) f.push('Baloo 2'); return f }
  async prepare(p: Project) { const f = this.fonts(p); if (!fontsReady(f)) await ensureFonts(f); for (const id of Object.keys(p.customLuts)) if (!this.g.hasLut(id)) { const d = await db.get<Uint8Array>('media', 'lut:' + id); if (d) this.g.addLut(id, d, p.customLuts[id].size) } }
  private reader(key: string, m: Media, c: Clip) { const k = key + (c.reverse ? 'r' : ''); let r = this.readers.get(k); this.last.set(k, performance.now()); if (!r) { r = makeReader(m, this.maxSide, c.reverse); this.readers.set(k, r); r.catch(() => this.readers.delete(k)) } return r }
  private async frame(p: Project, c: Clip, tau: number): Promise<Frame | null> { const m = p.media[c.media]; if (!m) return null; if (m.kind === 'image') { const b = (await rt(m)).bitmap!; return { canvas: b, w: b.width, h: b.height, ts: 0 } } const r = await (await this.reader(c.id, m, c))?.get(srcAt(c, tau)); return r ? { canvas: r.canvas, w: r.canvas.width, h: r.canvas.height, ts: r.timestamp } : null }
  /** open the next clip early so cuts play without a stop */
  prime(p: Project, t: number) { for (const s of spans(p.clips)) if (s.s > t && s.s < t + 0.9) void this.frame(p, s.c, 0).catch(() => { }) }
  tidy(all = false) { const now = performance.now(); for (const [k, t] of this.last) if (all || now - t > 2500) { this.last.delete(k); const r = this.readers.get(k); this.readers.delete(k); void r?.then(x => x?.close()).catch(() => { }) } }
  private async mask(id: string, f: Frame) { let m = this.masks.get(id); if (m && m.ts === f.ts) return m; if (this.segFailed) return null; try { const n = await personMask(f.canvas); if (m && Math.abs(f.ts - m.ts) < 0.12 && m.data.length === n.data.length) for (let i = 0; i < n.data.length; i++) n.data[i] = n.data[i] * .68 + m.data[i] * .32; m = { ...n, ts: f.ts }; this.masks.set(id, m); return m } catch (e) { this.segFailed = true; console.warn('person cutout is not available', e); return null } }
  private place(p: Project, c: Clip, f: Frame, tau: number, main: boolean): Draw {
    const { w: W, h: H } = this.g, k = pose(c, tau), n = Math.round(k.rot / 90), exact = Math.abs(k.rot - n * 90) < .01, quarter = exact ? ((n % 4) + 4) % 4 : 0, cw = Math.max(.05, 1 - c.crop.l - c.crop.r), chh = Math.max(.05, 1 - c.crop.t - c.crop.b); let sw = f.w * cw, sh = f.h * chh; if (quarter % 2) [sw, sh] = [sh, sw]
    const cover = main && c.fit === 'fill', s = (cover ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) * k.scale, w = sw * s, h = sh * s; let x = W / 2 + k.x * W, y = H / 2 + k.y * H
    if (main && c.panOn && !quarter && c.pan.length) { const q = panAt(c, srcAt(c, tau)), px = c.flip ? 1 - q.x : q.x, mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - H) / 2); x += clamp((.5 - (px - c.crop.l) / cw) * w, -mx, mx); y += clamp((.5 - (q.y - c.crop.t) / chh) * h - H * .1, -my, my) }
    return { tex: null as unknown as WebGLTexture, iw: f.w, ih: f.h, x, y, w, h, rot: exact ? 0 : k.rot * Math.PI / 180, quarter, opacity: k.opacity, flip: c.flip, crop: [c.crop.l, c.crop.t, c.crop.r, c.crop.b], blend: c.blend, key: c.key.on ? c.key : undefined, mask: c.mask.shape !== 'none' ? c.mask : undefined }
  }
  private async clip(p: Project, c: Clip, tau: number, main: boolean, into: string, live: Set<string>, needMask = false) {
    const g = this.g, f = await this.frame(p, c, tau); if (!f) return null; const bgBit = c.bg.mode === 'image' && c.bg.media && p.media[c.bg.media] ? (await rt(p.media[c.bg.media])).bitmap : null; const m = c.bg.mode !== 'none' || needMask ? await this.mask(c.id, f) : null
    return () => {
      const isImg = p.media[c.media].kind === 'image', tk = 'c' + c.id; live.add(tk); const d = this.place(p, c, f, tau, main); d.tex = g.tex(tk, f.canvas, f.w, f.h, isImg ? c.media : undefined)
      const lut = c.lut ?? { id: p.look.lut, amt: p.look.lutAmt }, L = lut.id !== 'none' ? g.lut(lut.id) : null, a = c.adj, b = p.look
      d.grade = { fix: c.fix, adj: { brightness: a.brightness + b.brightness, contrast: a.contrast + b.contrast, saturation: a.saturation + b.saturation, temperature: a.temperature + b.temperature, tint: a.tint + b.tint }, lut: L?.t ?? null, lutN: L?.n ?? 2, lutAmt: lut.amt }
      if (m) { live.add('m' + c.id); d.seg = g.tex('m' + c.id, { data: m.data, w: m.w, h: m.h }, m.w, m.h) }
      const base = d; if (main && c.fit === 'blur') { const bt = g.blurred('fitbg', d.tex, f.w, f.h, 1), k = Math.max(g.w / d.w, g.h / d.h) * 1.08; g.draw(into, { ...base, tex: bt, x: g.w / 2, y: g.h / 2, w: d.w * k, h: d.h * k, mask: undefined, key: undefined, blend: 'normal', opacity: .55 * d.opacity, seg: undefined, segMode: 0 }) }
      if (c.bg.mode !== 'none' && m) { d.segMode = { remove: 1, blur: 2, color: 3, image: 4 }[c.bg.mode]; d.segAmt = clamp(c.bg.amt * 1.6, .15, 1); d.bgCol = c.bg.color; if (c.bg.mode === 'blur') d.blur = g.blurred('b' + c.id, d.tex, f.w, f.h, c.bg.amt); if (c.bg.mode === 'image') { if (bgBit) { live.add('g' + c.bg.media); d.bgImg = g.tex('g' + c.bg.media, bgBit, bgBit.width, bgBit.height, 1); d.bgAR = bgBit.width / bgBit.height } else d.segMode = 0 } }
      g.draw(into, d); return d
    }
  }
  private busy: Promise<unknown> = Promise.resolve()
  render(p: Project, t: number, w: number, h: number): Promise<void> { const r = this.busy.then(() => this.go(p, t, w, h)); this.busy = r.catch(() => { }); return r }
  private async go(p: Project, t: number, w: number, h: number) {
    const g = this.g; if (g.lost || g.gl.isContextLost()) throw new Error('context lost'); await this.prepare(p); const live = new Set<string>(); const ss = spans(p.clips), dur = ss.length ? ss[ss.length - 1].e : 0; t = clamp(t, 0, Math.max(0, dur - 1e-4)); const cur = ss.find(x => t < x.e - 1e-6) ?? ss[ss.length - 1]
    let A: (typeof ss)[0] | null = null, B: (typeof ss)[0] | null = cur ?? null, u = 0; for (let i = 1; i < ss.length; i++) { const tr = ss[i].c.trans; if (tr.type === 'none') continue; const hf = Math.min(tr.dur, (ss[i].e - ss[i].s) * .9, (ss[i - 1].e - ss[i - 1].s) * .9) / 2; if (Math.abs(t - ss[i].s) < hf) { A = ss[i - 1]; B = ss[i]; u = (t - ss[i].s + hf) / (2 * hf); break } }
    const vis = p.items.filter(i => t >= i.start - 1e-6 && t < i.start + itemDur(i) - 1e-6), behind = vis.some(i => i.kind === 'text' && i.behind)
    const [fa, fb, ...pips] = await Promise.all([A ? this.clip(p, A.c, t - A.s, true, 'tA', live) : null, B ? this.clip(p, B.c, t - B.s, true, A ? 'tB' : 'a0', live, behind) : null, ...vis.filter(i => i.kind === 'pip').map(i => this.clip(p, i as Clip, t - i.start, false, 'a0', live))])
    g.size(w, h); g.clear('a0', p.bgColor); let main: Draw | null = null
    if (A && B) { g.clear('tA', p.bgColor); g.clear('tB', p.bgColor); fa?.(); main = fb?.() ?? null; g.mix('tA', 'tB', 'a0', B.c.trans.type, u, B.i * 3.7) } else main = fb?.() ?? null
    pips.forEach(f => f?.()); const L = p.look; if (L.glow > 0 || L.vignette > 0 || L.grain > 0 || L.bars > 0) g.post('a0', L.glow, L.vignette, L.grain, L.bars, t)
    if (behind && main?.seg) { g.copy('a0', 'pm'); for (const i of vis) if (i.kind === 'text' && i.behind) this.overlay(i, t, live); g.clear('mk', '#000000'); g.draw('mk', { ...main, maskOnly: true, segMode: 0, grade: undefined, key: undefined, mask: undefined, blend: 'normal' }); g.behind('pm', 'a0', 'mk', 'a0') }
    for (const i of vis) if (i.kind !== 'pip' && !(i.kind === 'text' && i.behind && main?.seg)) this.overlay(i, t, live)
    const card = vis.some(i => i.kind === 'text' && (i.role === 'intro' || i.role === 'outro'))
    if (this.showCaptions && p.captions.on && !card) { const l = capLines(p).find(x => t >= x.s - .02 && t < x.e); if (l) { const c = drawCaption(l, p.captions, t, w, h); live.add('cap'); g.draw('a0', { tex: g.tex('cap', c.canvas, c.w, c.h, c.ver), iw: c.w, ih: c.h, x: w / 2, y: clamp(h / 2 + p.captions.y * h, c.h * .3, h - c.h * .34), w: c.w, h: c.h, rot: 0, opacity: 1 }) } }
    g.show('a0'); g.dropTex(live)
  }
  private overlay(i: TextItem | StickerItem, t: number, live: Set<string>) {
    const g = this.g, W = g.w, H = g.h, tau = t - i.start, k = pose(i, tau), rest = i.dur - tau; let x = W / 2 + k.x * W, y = H / 2 + k.y * H, sc = k.scale, op = k.opacity, rot = k.rot, chars = -1; const full = i.kind === 'text' && (i.role === 'intro' || i.role === 'outro')
    const fx = (a: AnimId, v: number, out: boolean) => { const e = 1 - Math.pow(1 - v, 3); if (v >= 1 || a === 'none') return; if (a === 'fade' || full) op *= v; else if (a === 'pop') { const b = out ? e : 1 + 2.2 * Math.pow(v - 1, 3) + 1.2 * Math.pow(v - 1, 2); sc *= Math.max(.01, b); op *= Math.min(1, v * 3) } else if (a === 'up') { y += (1 - e) * H * .07; op *= v } else if (a === 'down') { y -= (1 - e) * H * .07; op *= v } else if (a === 'left') { x -= (1 - e) * W * .5; op *= Math.min(1, v * 2) } else if (a === 'zoom') { sc *= 1.6 - .6 * e; op *= v } else op *= v }
    if (i.anim === 'type' && i.kind === 'text' && !full) { const n = countChars(i.text), T = Math.min(i.dur * .6, n * .055); if (tau < T) chars = Math.floor(tau / T * n) + 1 } else if (i.anim === 'wiggle') { rot += Math.sin(tau * 9) * 6; fx('pop', clamp(tau / .3, 0, 1), false) } else fx(i.anim, clamp(tau / .38, 0, 1), false); fx(i.animOut, clamp(rest / .28, 0, 1), true)
    const d = i.kind === 'text' ? drawTextItem(i, W, H, chars) : drawSticker(i.sticker, i.color), U = Math.min(W, H) / 1080, z = i.kind === 'sticker' ? U : 1, key = 'o' + i.id; live.add(key); const ver = i.kind === 'text' ? d.canvas : i.sticker + i.color
    g.draw('a0', { tex: g.tex(key, d.canvas, d.canvas.width, d.canvas.height, ver), iw: d.w, ih: d.h, x, y, w: d.w * sc * z, h: d.h * sc * z, rot: rot * Math.PI / 180, opacity: op, blend: i.blend })
  }
  /** box of an item on screen, 0..1 – used for touch */
  boxOf(p: Project, id: string, t: number) { const i = p.items.find(q => q.id === id); if (!i) return null; const W = this.g.w || 360, H = this.g.h || 640, k = pose(i, t - i.start); let w: number, h: number; if (i.kind === 'pip') { const m = p.media[i.media]; if (!m) return null; const cw = m.w * (1 - i.crop.l - i.crop.r), ch = m.h * (1 - i.crop.t - i.crop.b), s = Math.min(W / cw, H / ch); w = cw * s; h = ch * s } else { const d = i.kind === 'text' ? drawTextItem(i, W, H) : drawSticker(i.sticker, i.color), z = i.kind === 'sticker' ? Math.min(W, H) / 1080 : 1; w = d.w * z; h = d.h * z } return { x: .5 + k.x, y: .5 + k.y, w: w * k.scale / W, h: h * k.scale / H, rot: k.rot } }
  destroy() { this.tidy(true); this.g.destroy() }
}
export { clipDur }
