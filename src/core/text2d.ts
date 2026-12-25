import type { CapLine } from './model'
import { clamp } from './model'
import { db } from './db'
import type { Captions, Fx, StickerItem, TextItem } from './types'
export const FONTS: { id: string; name: string; weight: number; fb: string; tag: string }[] = [
  { id: 'Poppins', name: 'Poppins', weight: 700, fb: '', tag: 'अ A' }, { id: 'Baloo 2', name: 'Baloo', weight: 800, fb: '', tag: 'अ A' }, { id: 'Mukta', name: 'Mukta', weight: 800, fb: '', tag: 'अ A' }, { id: 'Teko', name: 'Teko', weight: 600, fb: '', tag: 'अ A' },
  { id: 'Anton', name: 'Anton', weight: 400, fb: '"Teko",', tag: 'A' }, { id: 'Bebas Neue', name: 'Bebas', weight: 400, fb: '"Teko",', tag: 'A' }, { id: 'Playfair Display', name: 'Playfair', weight: 600, fb: '"Rozha One",', tag: 'A' }, { id: 'Rozha One', name: 'Rozha', weight: 400, fb: '', tag: 'अ A' },
  { id: 'Kalam', name: 'Kalam', weight: 700, fb: '', tag: 'अ A' }, { id: 'Noto Sans Devanagari', name: 'Noto', weight: 800, fb: '', tag: 'अ A' },
  { id: 'Hind', name: 'Hind', weight: 700, fb: '', tag: 'अ A' },
  { id: 'Yatra One', name: 'Yatra One', weight: 400, fb: '', tag: 'अ A' },
  { id: 'Khand', name: 'Khand', weight: 700, fb: '', tag: 'अ A' },
  { id: 'Laila', name: 'Laila', weight: 700, fb: '', tag: 'अ A' },
  { id: 'Modak', name: 'Modak', weight: 400, fb: '', tag: 'अ A' },
  { id: 'Amita', name: 'Amita', weight: 700, fb: '', tag: 'अ A' },
  { id: 'Martel', name: 'Martel', weight: 800, fb: '', tag: 'अ A' },
  { id: 'Tillana', name: 'Tillana', weight: 800, fb: '', tag: 'अ A' },
  { id: 'Rajdhani', name: 'Rajdhani', weight: 700, fb: '', tag: 'अ A' },
  { id: 'Eczar', name: 'Eczar', weight: 800, fb: '', tag: 'अ A' },
  { id: 'Khula', name: 'Khula', weight: 800, fb: '', tag: 'अ A' },
  { id: 'Kurale', name: 'Kurale', weight: 400, fb: '', tag: 'अ A' },
  { id: 'Gotu', name: 'Gotu', weight: 400, fb: '', tag: 'अ A' },
  { id: 'Noto Serif Devanagari', name: 'Noto Serif Devanagari', weight: 800, fb: '', tag: 'अ A' },
  { id: 'Montserrat', name: 'Montserrat', weight: 800, fb: '"Hind",', tag: 'A' },
  { id: 'Oswald', name: 'Oswald', weight: 700, fb: '"Khand",', tag: 'A' },
  { id: 'Bangers', name: 'Bangers', weight: 400, fb: '"Modak",', tag: 'A' },
  { id: 'Pacifico', name: 'Pacifico', weight: 400, fb: '"Amita",', tag: 'A' },
  { id: 'Lobster', name: 'Lobster', weight: 400, fb: '"Yatra One",', tag: 'A' },
  { id: 'Permanent Marker', name: 'Permanent Marker', weight: 400, fb: '"Kalam",', tag: 'A' },
  { id: 'Caveat', name: 'Caveat', weight: 700, fb: '"Kalam",', tag: 'A' },
  { id: 'Luckiest Guy', name: 'Luckiest Guy', weight: 400, fb: '"Modak",', tag: 'A' },
  { id: 'Righteous', name: 'Righteous', weight: 400, fb: '"Baloo 2",', tag: 'A' },
  { id: 'Archivo Black', name: 'Archivo Black', weight: 400, fb: '"Khula",', tag: 'A' },
  { id: 'Lilita One', name: 'Lilita One', weight: 400, fb: '"Baloo 2",', tag: 'A' },
  { id: 'Dancing Script', name: 'Dancing Script', weight: 700, fb: '"Amita",', tag: 'A' },
  { id: 'Orbitron', name: 'Orbitron', weight: 800, fb: '"Rajdhani",', tag: 'A' },
]
const fdef = (id: string) => FONTS.find(f => f.id === id) ?? FONTS[0]
export const fontCss = (id: string, px: number, w?: number) => { const f = fdef(id); return `${w && f.weight !== 400 ? w : f.weight} ${Math.max(1, px).toFixed(2)}px "${f.id}",${f.fb}"Noto Sans Devanagari",sans-serif` }
/* ---------- fonts the person brings from outside ---------- */
let mine: Promise<void> | null = null
const reg = async (id: string, name: string, data: ArrayBuffer) => { const f = new FontFace(id, data); await f.load(); document.fonts.add(f); if (!FONTS.some(q => q.id === id)) FONTS.unshift({ id, name, weight: 400, fb: '', tag: 'my' }) }
export const loadMyFonts = () => mine ??= (async () => { for (const k of await db.keys('kv')) if (String(k).startsWith('font:')) { const r = await db.get<{ name: string; data: ArrayBuffer }>('kv', String(k)); if (r) await reg(String(k).slice(5), r.name, r.data).catch(e => console.warn('font', e)) } })().catch(e => { console.warn('my fonts', e) })
export async function addMyFont(file: File) { if (file.size > 15e6) throw new Error('big'); await loadMyFonts(); const id = 'my' + Date.now().toString(36), name = file.name.replace(/\.\w+$/, '').slice(0, 24), data = await file.arrayBuffer(); await reg(id, name, data); await db.put('kv', 'font:' + id, { name, data }); return id }
export async function removeMyFont(id: string) { await db.del('kv', 'font:' + id); const i = FONTS.findIndex(f => f.id === id); if (i >= 0) FONTS.splice(i, 1) }
/* ---------- letter effects, shared by captions and text ---------- */
function fxText(x: C2, s: string, X: number, Y: number, px: number, col: string, fx: Fx, c2: string) {
  x.save(); x.lineJoin = 'round'; x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0
  if (fx === 'neon') { x.shadowColor = c2; x.fillStyle = c2; for (const b of [.55, .3, .14]) { x.shadowBlur = px * b; x.fillText(s, X, Y) } x.shadowBlur = px * .06; x.fillStyle = col; x.fillText(s, X, Y) }
  else if (fx === 'hollow') { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = px * .12; x.strokeStyle = col; x.lineWidth = Math.max(1.5, px * .055); x.strokeText(s, X, Y) }
  else if (fx === '3d') { x.fillStyle = c2; for (let k = 7; k > 0; k--) x.fillText(s, X + k * px * .013, Y + k * px * .017); x.fillStyle = col; x.fillText(s, X, Y) }
  else if (fx === 'grad') { x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = px * .06; x.strokeText(s, X, Y); const g = x.createLinearGradient(0, Y - px * .45, 0, Y + px * .4); g.addColorStop(0, col); g.addColorStop(1, c2); x.fillStyle = g; x.fillText(s, X, Y) }
  else if (fx === 'sticker') { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = px * .1; x.shadowOffsetY = px * .05; x.strokeStyle = c2; x.lineWidth = px * .3; x.strokeText(s, X, Y); x.shadowColor = 'transparent'; x.fillStyle = col; x.fillText(s, X, Y) }
  else { x.strokeStyle = c2; x.lineWidth = px * .3; x.strokeText(s, X, Y); x.strokeStyle = '#0b0b0d'; x.lineWidth = px * .13; x.strokeText(s, X, Y); x.fillStyle = col; x.fillText(s, X, Y) }
  x.restore()
}
const loaded = new Set<string>()
export async function ensureFonts(ids: string[]) { await loadMyFonts(); await Promise.all([...new Set(ids), 'Noto Sans Devanagari'].filter(i => !loaded.has(i)).map(async id => { const f = fdef(id); const ws = f.weight === 400 ? [400] : [f.weight, 500]; await Promise.all(ws.map(w => document.fonts.load(`${w} 40px "${id}"`, 'Aअक्षि₹'))); if (f.fb) await document.fonts.load(`40px ${f.fb.slice(0, -1)}`, 'Aअ'); loaded.add(id) })) }
export const fontsReady = (ids: string[]) => ids.every(i => loaded.has(i))
type C2 = CanvasRenderingContext2D
const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = clamp(Math.ceil(w), 1, 4096); c.height = clamp(Math.ceil(h), 1, 4096); return c }
const probe = mk(4, 4).getContext('2d')!
const hexA = (h: string, a: number) => { const n = parseInt(h.slice(1, 7), 16) || 0; return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})` }
export const lumOf = (h: string) => { const n = parseInt(h.slice(1, 7), 16) || 0; return ((n >> 16 & 255) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255 }
const graphemes = (s: string): string[] => { const S = (Intl as any).Segmenter; return S ? [...new S('hi', { granularity: 'grapheme' }).segment(s)].map((x: any) => x.segment) : s.match(/.[\u0900-\u0903\u093a-\u094f\u0951-\u0957\u200c\u200d]*/gsu) ?? [] }
function wrap(ctx: C2, text: string, max: number) { const out: string[] = []; for (const para of text.split('\n')) { let line = ''; for (const w of para.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (line && ctx.measureText(t).width > max) { out.push(line); line = w } else line = t } out.push(line) } return out }
export interface Drawn { canvas: HTMLCanvasElement; w: number; h: number; full?: boolean }
const cache = new Map<string, Drawn>()
export const clearTextCache = () => cache.clear()
/** W,H = frame size in pixels. chars = letters to show for the typing effect. */
export function drawTextItem(it: TextItem, W: number, H: number, chars = -1): Drawn {
  const key = JSON.stringify([it.text, it.sub, it.font, it.size, it.color, it.bg, it.bgAlpha, it.stroke, it.strokeW, it.shadow, it.weight, it.upper, it.align, it.role, it.card, it.accent, it.wrap, it.fx, it.c2, W, H, chars]); const hit = cache.get(key); if (hit) return hit
  const U = Math.min(W, H) / 1080, px = it.size * U, ac = it.accent ?? '#F6B42C'; let txt = it.upper ? it.text.toUpperCase() : it.text; const card = it.card ?? 'plain'; let r: Drawn
  if (it.role === 'intro' || it.role === 'outro') r = drawCard(it, txt, W, H, U, ac)
  else if (it.role === 'name') {
    probe.font = fontCss(it.font, px); const w1 = probe.measureText(txt).width; probe.font = fontCss(it.font === 'Playfair Display' ? 'Poppins' : it.font, px * .56, 500); const sub = it.sub ?? '', w2 = probe.measureText(sub).width, pad = px * .5, bw = Math.max(w1, w2) + pad * 2.6, bh = px * (sub ? 2.35 : 1.6) + pad * .4
    const c = mk(bw + 8, bh + 8), x = c.getContext('2d')!; x.textBaseline = 'alphabetic'
    if (card === 'box') { x.fillStyle = ac; x.beginPath(); x.roundRect(4, 4, bw, bh, px * .2); x.fill(); x.fillStyle = lumOf(ac) > .55 ? '#111' : '#fff' }
    else if (card === 'line') { x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = px * .3; x.fillStyle = ac; x.fillRect(4, bh * .1, px * .09, bh * .8); x.fillStyle = it.color }
    else { x.fillStyle = 'rgba(12,14,18,.82)'; x.beginPath(); x.roundRect(4, 4, bw, bh, px * .16); x.fill(); x.fillStyle = ac; x.beginPath(); x.roundRect(4, 4, px * .2, bh, [px * .16, 0, 0, px * .16]); x.fill(); x.fillStyle = it.color }
    x.font = fontCss(it.font, px); x.fillText(txt, pad * 1.3, pad * .2 + px * 1.12); x.font = fontCss(it.font === 'Playfair Display' ? 'Poppins' : it.font, px * .56, 500); x.globalAlpha = .85; if (sub) x.fillText(sub, pad * 1.3, pad * .2 + px * 1.98); r = { canvas: c, w: c.width, h: c.height }
  } else {
    probe.font = fontCss(it.font, px, it.weight); const track = card === 'cinema' ? px * .16 : 0; (probe as any).letterSpacing = track + 'px'; const lines = wrap(probe, txt, W * (it.wrap ?? .88)); const lw = lines.map(l => probe.measureText(l).width); (probe as any).letterSpacing = '0px'
    const lh = px * (/[\u0900-\u097f]/.test(txt) ? 1.42 : 1.2), boxed = it.bgAlpha > 0 || card === 'marker' || card === 'stamp', padX = boxed ? px * .38 : px * .2, padY = boxed ? px * .2 : px * .14, ex = Math.max(it.strokeW * U, px * (it.fx ? .5 : .22)) + 4, tw = Math.max(...lw, 1), extra = card === 'cinema' ? px * .7 : card === 'underline' ? px * .3 : 0
    const c = mk(tw + padX * 2 + ex * 2, lines.length * lh + padY * 2 + ex * 2 + extra), x = c.getContext('2d')!; x.font = fontCss(it.font, px, it.weight); x.textBaseline = 'middle'; x.lineJoin = 'round'; (x as any).letterSpacing = track + 'px'
    const lx = (i: number) => ex + padX + (it.align === 'left' ? 0 : it.align === 'right' ? tw - lw[i] : (tw - lw[i]) / 2), ly = (i: number) => ex + padY + (card === 'cinema' ? extra / 2 : 0) + lh * (i + .5)
    if (card === 'marker') lines.forEach((l, i) => { if (!l) return; x.fillStyle = ac; x.save(); x.translate(lx(i) - padX * .7, ly(i)); x.rotate(-.012); x.beginPath(); x.roundRect(0, -lh * .47, lw[i] + padX * 1.4, lh * .94, px * .08); x.fill(); x.restore() })
    else if (card === 'stamp') { x.fillStyle = ac; x.fillRect(ex, ex, tw + padX * 2, lines.length * lh + padY * 2) }
    else if (it.bgAlpha > 0) { x.fillStyle = hexA(it.bg, it.bgAlpha); x.beginPath(); x.roundRect(ex, ex, tw + padX * 2, lines.length * lh + padY * 2, px * .22); x.fill() }
    if (card === 'cinema') { x.fillStyle = ac; const y0 = ex + px * .1, y1 = c.height - ex - px * .1, m = c.width / 2, q = Math.min(tw * .3, px * 3); x.fillRect(m - q, y0, q * 2, Math.max(2, px * .035)); x.fillRect(m - q, y1, q * 2, Math.max(2, px * .035)) }
    let n = chars < 0 ? 1e9 : chars
    lines.forEach((l, i) => { const g = chars < 0 ? null : graphemes(l), s = g ? g.slice(0, Math.max(0, n)).join('') : l; if (g) n -= g.length; if (!s) return; if (it.fx && card === 'plain') return fxText(x, s, lx(i), ly(i), px, it.color, it.fx, it.c2 ?? '#111111'); if (it.shadow > 0 && !boxed) { x.shadowColor = `rgba(0,0,0,${it.shadow})`; x.shadowBlur = px * .16; x.shadowOffsetY = px * .04 } if (it.strokeW > 0) { x.strokeStyle = it.stroke; x.lineWidth = it.strokeW * U * 2; x.strokeText(s, lx(i), ly(i)); x.shadowColor = 'transparent' } x.fillStyle = (card === 'marker' || card === 'stamp') ? (lumOf(ac) > .55 ? '#111318' : '#ffffff') : it.color; x.fillText(s, lx(i), ly(i)); x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0 })
    if (card === 'underline') { x.strokeStyle = ac; x.lineWidth = px * .11; x.lineCap = 'round'; const y = ly(lines.length - 1) + lh * .52, a = lx(lines.length - 1), w = lw[lines.length - 1]; x.beginPath(); x.moveTo(a, y + px * .05); x.quadraticCurveTo(a + w * .5, y - px * .08, a + w, y + px * .02); x.stroke() }
    r = { canvas: c, w: c.width, h: c.height }
  }
  if (cache.size > 90) cache.delete(cache.keys().next().value!); cache.set(key, r); return r
}
function drawCard(it: TextItem, txt: string, W: number, H: number, U: number, ac: string): Drawn {
  const c = mk(W, H), x = c.getContext('2d')!, px = it.size * U; x.fillStyle = it.bg; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W * .5, H * .42, 0, W * .5, H * .42, Math.max(W, H) * .7); g.addColorStop(0, hexA(ac, .2)); g.addColorStop(1, hexA(ac, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H)
  x.font = fontCss(it.font, px); x.textAlign = 'center'; x.textBaseline = 'middle'; const lines = wrap(x, txt, W * .82), lh = px * (/[\u0900-\u097f]/.test(txt) ? 1.42 : 1.2), sub = it.sub ?? ''; const y0 = H / 2 - lines.length * lh / 2 - (sub ? px * .5 : 0); x.fillStyle = it.color; lines.forEach((l, i) => x.fillText(l, W / 2, y0 + lh * (i + .5)))
  x.fillStyle = ac; x.fillRect(W / 2 - px, y0 + lines.length * lh + px * .22, px * 2, Math.max(3, px * .07)); if (sub) { const sp = px * .5; x.font = fontCss(it.font === 'Playfair Display' ? 'Poppins' : it.font, sp, 500); x.fillStyle = it.color; x.globalAlpha = .9; wrap(x, sub, W * .84).forEach((l, i) => x.fillText(l, W / 2, y0 + lines.length * lh + px * .9 + i * sp * 1.35)) } return { canvas: c, w: W, h: H, full: true }
}
/* ---------- captions ---------- */
let capC: HTMLCanvasElement | null = null, capK = ''
export function drawCaption(line: CapLine, cap: Captions, t: number, W: number, H: number): { canvas: HTMLCanvasElement; w: number; h: number; ver: string } {
  const U = Math.min(W, H) / 1080, px = cap.size * U, act = (() => { let i = -1; line.words.forEach((w, k) => { if (t >= w.s - .02) i = k }); return i })(); const w0 = line.words[Math.max(0, act)]; const ph = cap.anim === 'none' ? 1 : clamp((t - (act <= 0 ? line.s : w0.s)) / .14, 0, 1), q = Math.round(ph * 5) / 5, prog = cap.style === 'karaoke' ? Math.round(clamp((t - w0.s) / Math.max(.08, w0.e - w0.s), 0, 1) * 8) / 8 : 0
  const key = JSON.stringify([line.id, line.words.map(w => [w.t, w.key]), act, q, prog, cap, W, H]); const deva = line.words.some(w => /[\u0900-\u097f]/.test(w.t)), lh = px * (deva ? 1.5 : 1.28), ch = Math.ceil(lh * 3 + px), cw = W; if (key === capK && capC) return { canvas: capC, w: cw, h: ch, ver: key }
  if (!capC) capC = mk(cw, ch); if (capC.width !== cw || capC.height !== ch) { capC.width = cw; capC.height = ch } const x = capC.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch); capK = key
  x.font = fontCss(cap.font, px); x.textBaseline = 'middle'; x.lineJoin = 'round'; const T = line.words.map(w => cap.upper ? w.t.toUpperCase() : w.t), ww = T.map(s => x.measureText(s).width), sp = px * (cap.style === 'bar' ? .4 : cap.style === 'bold' ? .42 : .3); const rows: number[][] = [[]]; let rw = 0
  T.forEach((_, i) => { const r = rows[rows.length - 1]; if (r.length && rw + sp + ww[i] > W * .86) { rows.push([i]); rw = ww[i] } else { rw += (r.length ? sp : 0) + ww[i]; r.push(i) } }); if (rows.length === 2) { let bi = -1, bw = 1e9; for (let k = 1; k < T.length; k++) { const A = ww.slice(0, k).reduce((x, y) => x + y + sp, -sp), B = ww.slice(k).reduce((x, y) => x + y + sp, -sp); if (Math.max(A, B) < bw) { bw = Math.max(A, B); bi = k } } if (bi > 0) { rows[0] = T.map((_, i) => i).slice(0, bi); rows[1] = T.map((_, i) => i).slice(bi) } }
  const rowW = rows.map(r => r.reduce((s, i) => s + ww[i], 0) + sp * (r.length - 1)); const fitK = Math.min(1, W * .92 / Math.max(...rowW), 3 / rows.length)
  const intro = act <= 0 ? q : 1; x.translate(cw / 2, ch / 2 + (cap.anim === 'up' ? (1 - intro) * px * .5 : 0)); x.scale(fitK, fitK); if (cap.anim === 'fade' || cap.anim === 'up') x.globalAlpha = Math.max(.02, intro)
  const top = -rows.length * lh / 2
  if (cap.style === 'box') { const m = Math.max(...rowW) + px * .9; x.fillStyle = hexA(cap.box ?? '#0e121a', cap.box ? .95 : .84); x.beginPath(); x.roundRect(-m / 2, top - px * .14, m, rows.length * lh + px * .28, px * .3); x.fill() }
  rows.forEach((r, ri) => {
    let cx = -rowW[ri] / 2; const y = top + lh * (ri + .5); for (const i of r) {
      const on = i === act, w = line.words[i], past = i < act; x.save(); x.translate(cx + ww[i] / 2, y); let col = w.key ? cap.hi : cap.color, stroke = 0, sh = 0
      if (cap.style === 'bold') { stroke = px * .17; sh = .5; if (on) col = cap.hi; const k = cap.anim === 'pop' ? (on ? 1 + .09 * Math.sin(q * Math.PI * .5) : 1) * (i > act ? .96 : 1) : 1; x.scale(k, k); if (i > act) x.globalAlpha *= .92 }
      else if (cap.style === 'bar') { stroke = 0; sh = .75; if (on) { x.fillStyle = cap.hi; const k = cap.anim === 'none' ? 1 : .8 + .2 * q; x.beginPath(); x.roundRect(-(ww[i] / 2 + px * .16) * k, -lh * .46 * k, (ww[i] + px * .32) * k, lh * .92 * k, px * .16); x.fill(); col = lumOf(cap.hi) > .55 ? '#111318' : '#ffffff'; sh = 0 } else col = cap.color; if (!on) stroke = px * .05 }
      else if (cap.style === 'box') { col = on || w.key ? cap.hi : cap.color; if (!on && !past) x.globalAlpha *= .75 }
      else if (cap.style === 'serif') { sh = .95; stroke = px * .035; if (i > act) x.globalAlpha *= .55; else if (on) x.globalAlpha *= Math.max(.6, q) }
      else if (cap.style === 'karaoke') { sh = .7; stroke = px * .08; col = cap.color } else { sh = .85; stroke = px * .05 }
      const left = -ww[i] / 2; if (cap.fx && !(cap.style === 'bar' && on)) { fxText(x, T[i], left, 0, px, on || w.key ? cap.hi : cap.color, cap.fx, cap.c2 ?? '#111111'); x.restore(); cx += ww[i] + sp; continue } if (sh) { x.shadowColor = `rgba(0,0,0,${sh})`; x.shadowBlur = px * .18; x.shadowOffsetY = px * .05 } if (stroke) { x.strokeStyle = 'rgba(0,0,0,.95)'; x.lineWidth = stroke * 1.2; x.strokeText(T[i], left, 0); x.shadowColor = 'transparent' } x.fillStyle = col; x.fillText(T[i], left, 0); x.shadowColor = 'transparent'
      if (cap.style === 'karaoke' && (past || on)) { x.beginPath(); x.rect(left - px * .1, -lh, (ww[i] + px * .2) * (past ? 1 : prog), lh * 2); x.clip(); x.fillStyle = cap.hi; x.fillText(T[i], left, 0) } x.restore(); cx += ww[i] + sp
    }
  }); return { canvas: capC, w: cw, h: ch, ver: key }
}
/* ---------- stickers: our own drawings ---------- */
type P = (x: C2, c: string) => void
const poly = (x: C2, pts: number[]) => { x.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? x.lineTo(pts[i], pts[i + 1]) : x.moveTo(pts[i], pts[i + 1]); x.closePath() }
const starP = (x: C2, n: number, R: number, r: number) => { const p: number[] = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R; p.push(Math.cos(a) * q, Math.sin(a) * q) } poly(x, p) }
const fill = (x: C2, c: string) => { x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 22; x.stroke(); x.fillStyle = c; x.fill() }
const word = (x: C2, s: string, c: string, px: number) => { x.font = fontCss('Baloo 2', px); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = c; x.fillText(s, 0, px * .06) }
const line = (x: C2, c: string, w: number, f: () => void) => { x.lineCap = 'round'; x.lineJoin = 'round'; for (const [s, k] of [['#fff', w + 20], [c, w]] as const) { x.strokeStyle = s; x.lineWidth = k; x.beginPath(); f(); x.stroke() } }
export const STICKERS: { id: string; en: string; hi: string; d: P }[] = [
  { id: 'arrow', en: 'Arrow', hi: 'तीर', d: (x, c) => line(x, c, 26, () => { x.moveTo(-95, -70); x.quadraticCurveTo(20, -95, 70, 60); x.moveTo(15, 35); x.lineTo(74, 72); x.lineTo(98, 5) }) },
  { id: 'star', en: 'Star', hi: 'तारा', d: (x, c) => { starP(x, 5, 105, 48); fill(x, c) } },
  { id: 'heart', en: 'Heart', hi: 'दिल', d: x => { x.beginPath(); x.moveTo(0, 90); x.bezierCurveTo(-150, -10, -85, -120, 0, -45); x.bezierCurveTo(85, -120, 150, -10, 0, 90); fill(x, '#EF3E5B') } },
  { id: 'fire', en: 'Fire', hi: 'आग', d: x => { x.beginPath(); x.moveTo(0, 100); x.bezierCurveTo(-100, 100, -95, 0, -45, -35); x.bezierCurveTo(-40, -5, -20, -5, -15, -20); x.bezierCurveTo(-25, -65, 5, -95, 20, -105); x.bezierCurveTo(20, -55, 90, -25, 80, 40); x.bezierCurveTo(75, 80, 45, 100, 0, 100); fill(x, '#F4511E'); x.beginPath(); x.moveTo(5, 92); x.bezierCurveTo(-50, 90, -45, 35, 0, 0); x.bezierCurveTo(5, 25, 50, 35, 42, 65); x.bezierCurveTo(38, 85, 22, 92, 5, 92); x.fillStyle = '#FFC93C'; x.fill() } },
  { id: 'tick', en: 'Right', hi: 'सही', d: x => { x.beginPath(); x.arc(0, 0, 98, 0, 7); fill(x, '#1FA35C'); x.strokeStyle = '#fff'; x.lineWidth = 26; x.lineCap = 'round'; x.beginPath(); x.moveTo(-46, 4); x.lineTo(-12, 38); x.lineTo(50, -34); x.stroke() } },
  { id: 'cross', en: 'Wrong', hi: 'गलत', d: x => { x.beginPath(); x.arc(0, 0, 98, 0, 7); fill(x, '#DE3B3B'); x.strokeStyle = '#fff'; x.lineWidth = 26; x.lineCap = 'round'; x.beginPath(); x.moveTo(-38, -38); x.lineTo(38, 38); x.moveTo(38, -38); x.lineTo(-38, 38); x.stroke() } },
  { id: 'circle', en: 'Circle', hi: 'घेरा', d: (x, c) => line(x, c, 16, () => { x.ellipse(0, 0, 112, 78, -.12, -.6, 5.9) }) },
  { id: 'underline', en: 'Underline', hi: 'रेखा', d: (x, c) => line(x, c, 18, () => { x.moveTo(-112, 0); x.quadraticCurveTo(0, -22, 112, -4); x.moveTo(-70, 28); x.quadraticCurveTo(10, 10, 84, 22) }) },
  { id: 'wow', en: 'WOW', hi: 'वाह', d: (x, c) => { starP(x, 12, 118, 86); fill(x, c); word(x, 'WOW!', '#14181c', 58) } },
  { id: 'vaah', en: 'Vaah', hi: 'वाह!', d: x => { starP(x, 14, 118, 90); fill(x, '#E4572E'); word(x, 'वाह!', '#fff', 68) } },
  { id: 'new', en: 'NEW', hi: 'नया', d: x => { x.beginPath(); x.roundRect(-108, -56, 216, 112, 26); fill(x, '#DE3B3B'); word(x, 'NEW', '#fff', 76) } },
  { id: 'idea', en: 'Idea', hi: 'आइडिया', d: x => { x.beginPath(); x.arc(0, -22, 66, .75 * Math.PI, 2.25 * Math.PI); x.lineTo(28, 62); x.lineTo(-28, 62); x.closePath(); fill(x, '#FFD23F'); x.fillStyle = '#5b6470'; x.beginPath(); x.roundRect(-28, 66, 56, 30, 10); x.fill(); line(x, '#F6B42C', 10, () => { x.moveTo(-104, -40); x.lineTo(-84, -36); x.moveTo(104, -40); x.lineTo(84, -36); x.moveTo(-66, -104); x.lineTo(-54, -88); x.moveTo(66, -104); x.lineTo(54, -88) }) } },
  { id: 'question', en: 'Question', hi: 'सवाल', d: (x, c) => { x.beginPath(); x.arc(0, 0, 98, 0, 7); fill(x, c); word(x, '?', '#14181c', 170) } },
  { id: 'bell', en: 'Bell', hi: 'घंटी', d: x => { x.beginPath(); x.moveTo(-88, 52); x.quadraticCurveTo(-58, 28, -58, -20); x.bezierCurveTo(-58, -100, 58, -100, 58, -20); x.quadraticCurveTo(58, 28, 88, 52); x.closePath(); fill(x, '#F6B42C'); x.beginPath(); x.arc(0, 72, 22, 0, 7); x.fillStyle = '#C98A12'; x.fill() } },
  { id: 'like', en: 'Like', hi: 'लाइक', d: x => { x.beginPath(); x.roundRect(-100, -10, 46, 98, 10); fill(x, '#2C6BED'); x.beginPath(); x.moveTo(-40, 0); x.lineTo(-2, -92); x.bezierCurveTo(38, -96, 34, -50, 22, -14); x.lineTo(78, -14); x.quadraticCurveTo(102, -10, 96, 20); x.lineTo(80, 72); x.quadraticCurveTo(74, 88, 54, 88); x.lineTo(-40, 88); x.closePath(); fill(x, '#3D7DFF') } },
  { id: 'follow', en: 'Follow', hi: 'फ़ॉलो', d: x => { x.beginPath(); x.roundRect(-118, -44, 236, 88, 44); fill(x, '#111820'); word(x, '+ FOLLOW', '#fff', 46) } },
  { id: 'rupee', en: 'Rupee', hi: 'रुपया', d: x => { x.beginPath(); x.arc(0, 0, 98, 0, 7); fill(x, '#E0A526'); x.beginPath(); x.arc(0, 0, 78, 0, 7); x.strokeStyle = '#8f6306'; x.lineWidth = 7; x.stroke(); word(x, '₹', '#5a3d00', 120) } },
  { id: 'burst', en: 'Burst', hi: 'चमक', d: (x, c) => line(x, c, 18, () => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; x.moveTo(Math.cos(a) * 52, Math.sin(a) * 52); x.lineTo(Math.cos(a) * 104, Math.sin(a) * 104) } }) },
]
const stc = new Map<string, Drawn>()
export function drawSticker(id: string, color: string): Drawn { const k = id + color; let d = stc.get(k); if (d) return d; const c = mk(300, 300), x = c.getContext('2d')!; x.translate(150, 150); (STICKERS.find(s => s.id === id) ?? STICKERS[0]).d(x, color); d = { canvas: c, w: 300, h: 300 }; stc.set(k, d); return d }
export const stickerUsesColor = (i: StickerItem) => ['arrow', 'star', 'circle', 'underline', 'wow', 'question', 'burst'].includes(i.sticker)
export const countChars = (s: string) => graphemes(s).length
