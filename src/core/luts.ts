/* All looks are written here as colour maths by this project (CC0). No LUT files were copied from anywhere. */
type V = [number, number, number]
const cl = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
const lum = (c: V) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const ss = (a: number, b: number, x: number) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x) }
interface R { sh?: V; mid?: V; hl?: V; con?: number; piv?: number; sat?: number; lift?: number; gain?: number; gam?: number; bw?: V; hue?: (h: number, s: number) => [number, number]; mix?: number[] }
/** one recipe engine: matrix -> contrast -> split tone -> saturation */
function make(r: R) {
  return (c: V): V => {
    let [a, b, d] = c; if (r.mix) { const m = r.mix;[a, b, d] = [a * m[0] + b * m[1] + d * m[2], a * m[3] + b * m[4] + d * m[5], a * m[6] + b * m[7] + d * m[8]] }
    if (r.bw) { const y = a * r.bw[0] + b * r.bw[1] + d * r.bw[2]; a = b = d = y }
    let o: V = [a, b, d]; const p = r.piv ?? 0.42, k = r.con ?? 1; o = o.map(v => { v = Math.pow(cl(v), 1 / (r.gam ?? 1)); const s = v < p ? p * Math.pow(v / p, k) : 1 - (1 - p) * Math.pow((1 - v) / (1 - p), k); return (r.lift ?? 0) + s * ((r.gain ?? 1) - (r.lift ?? 0)) }) as V
    const y = lum(o), s = 1 - ss(0, 0.5, y), h = ss(0.45, 1, y), m = 1 - s - h
    o = o.map((v, i) => v + s * (r.sh?.[i] ?? 0) + m * (r.mid?.[i] ?? 0) + h * (r.hl?.[i] ?? 0)) as V
    const y2 = lum(o), st = r.sat ?? 1; o = o.map(v => y2 + (v - y2) * st) as V
    if (r.hue) { const mx = Math.max(...o), mn = Math.min(...o), dl = mx - mn; if (dl > 1e-4) { let hh = mx === o[0] ? ((o[1] - o[2]) / dl + 6) % 6 : mx === o[1] ? (o[2] - o[0]) / dl + 2 : (o[0] - o[1]) / dl + 4; const [nh, ks] = r.hue(hh * 60, dl); const q = dl * ks, x = q * (1 - Math.abs((nh / 60) % 2 - 1)), i = Math.floor(((nh / 60) % 6 + 6) % 6); const t: V = i === 0 ? [q, x, 0] : i === 1 ? [x, q, 0] : i === 2 ? [0, q, x] : i === 3 ? [0, x, q] : i === 4 ? [x, 0, q] : [q, 0, x]; const yy = lum(o), yt = lum(t); o = t.map(v => v + yy - yt) as V } }
    return [cl(o[0]), cl(o[1]), cl(o[2])]
  }
}
export interface Lut { id: string; en: string; hi: string; f: (c: V) => V; group: 'film' | 'clean' | 'mood' | 'mono' }
const near = (h: number, c: number, w: number) => { const d = Math.abs(((h - c + 540) % 360) - 180); return d < w ? 1 - d / w : 0 }
export const LUTS: Lut[] = [
  { id: 'tealorange', en: 'Teal & Orange', hi: 'टील ऑरेंज', group: 'film', f: make({ sh: [-.05, .012, .055], hl: [.05, .012, -.05], con: 1.2, sat: 1.08, hue: (h, s) => [h + near(h, 230, 60) * -28, 1] }) },
  { id: 'blockbuster', en: 'Blockbuster', hi: 'ब्लॉकबस्टर', group: 'film', f: make({ sh: [-.045, .0, .04], mid: [.012, 0, -.01], hl: [.04, .02, -.03], con: 1.38, sat: .94, lift: .015 }) },
  { id: 'goldenhour', en: 'Golden Hour', hi: 'सुनहरी शाम', group: 'film', f: make({ mid: [.045, .018, -.035], hl: [.05, .025, -.06], con: 1.08, sat: 1.12 }) },
  { id: 'softfilm', en: 'Soft Film', hi: 'सॉफ़्ट फ़िल्म', group: 'film', f: make({ lift: .055, gain: .96, sh: [.0, .012, .02], hl: [.025, .015, -.02], con: 1.08, sat: .9 }) },
  { id: 'print', en: 'Movie Print', hi: 'मूवी प्रिंट', group: 'film', f: make({ mix: [1.08, -.05, -.03, -.03, 1.05, -.02, -.02, -.06, 1.08], con: 1.26, lift: .02, sh: [0, .01, .012], hl: [.02, .008, -.025], sat: .98 }) },
  { id: 'fadedgold', en: 'Faded Gold', hi: 'फीका सोना', group: 'film', f: make({ lift: .08, gain: .95, mid: [.03, .015, -.03], con: 1.02, sat: .8 }) },
  { id: 'greennoir', en: 'Green City', hi: 'हरा शहर', group: 'film', f: make({ sh: [-.03, .03, .005], mid: [-.01, .018, -.012], con: 1.25, sat: .82 }) },
  { id: 'sunkissed', en: 'Sun Kissed', hi: 'धूप', group: 'film', f: make({ gam: 1.08, hl: [.045, .03, -.03], mid: [.025, .008, -.012], sat: 1.15 }) },
  { id: 'natural', en: 'Natural Pro', hi: 'नैचुरल प्रो', group: 'clean', f: make({ con: 1.1, sat: 1.06, hl: [.008, .004, -.004] }) },
  { id: 'brightclean', en: 'Bright & Clean', hi: 'साफ़ उजला', group: 'clean', f: make({ gam: 1.14, con: 1.08, sat: 1.05, hl: [0, .004, .01] }) },
  { id: 'crispwhite', en: 'Crisp White', hi: 'क्रिस्प वाइट', group: 'clean', f: make({ gam: 1.08, con: 1.18, sat: .96, mid: [-.008, 0, .014] }) },
  { id: 'softskin', en: 'Soft Skin', hi: 'सॉफ़्ट स्किन', group: 'clean', f: make({ gam: 1.1, con: .96, sat: .98, mid: [.018, .004, .004], lift: .015 }) },
  { id: 'vividpop', en: 'Vivid Pop', hi: 'चटक रंग', group: 'clean', f: make({ con: 1.22, sat: 1.4 }) },
  { id: 'product', en: 'Product Shine', hi: 'प्रोडक्ट शाइन', group: 'clean', f: make({ gam: 1.05, con: 1.24, sat: 1.16, sh: [-.008, 0, .014] }) },
  { id: 'greenfields', en: 'Green Fields', hi: 'हरे खेत', group: 'clean', f: make({ con: 1.1, sat: 1.1, hue: (h) => [h + near(h, 80, 50) * 22, 1 + near(h, 110, 60) * .3] }) },
  { id: 'moonlight', en: 'Moonlight', hi: 'चाँदनी', group: 'mood', f: make({ gam: .86, sh: [-.03, -.005, .06], mid: [-.04, -.005, .05], con: 1.12, sat: .72 }) },
  { id: 'coldsteel', en: 'Cold Steel', hi: 'ठंडा स्टील', group: 'mood', f: make({ sh: [-.02, .005, .03], mid: [-.025, 0, .025], hl: [-.02, .005, .02], con: 1.26, sat: .62 }) },
  { id: 'dusty', en: 'Dusty Road', hi: 'धूल भरी राह', group: 'mood', f: make({ mid: [.03, .012, -.03], hl: [.02, .01, -.035], con: 1.22, sat: .66, lift: .03 }) },
  { id: 'neon', en: 'Neon Night', hi: 'नियॉन रात', group: 'mood', f: make({ sh: [.025, -.035, .085], hl: [.03, -.015, .04], con: 1.24, sat: 1.28 }) },
  { id: 'rosy', en: 'Rosy', hi: 'गुलाबी', group: 'mood', f: make({ gam: 1.06, mid: [.035, -.012, .014], hl: [.025, -.005, .008], con: 1.02, sat: 1.02 }) },
  { id: 'retro90', en: 'Retro 90s', hi: 'रेट्रो 90s', group: 'mood', f: make({ lift: .07, gain: .97, sh: [.02, 0, .045], hl: [.04, .025, -.045], con: 1.12, sat: 1.12 }) },
  { id: 'crossprocess', en: 'Cross Process', hi: 'क्रॉस प्रोसेस', group: 'mood', f: c => { const s = (v: number, k: number) => cl(v < .5 ? .5 * Math.pow(v * 2, k) : 1 - .5 * Math.pow(2 - v * 2, k)); return [s(c[0], 1.4), s(c[1], 1.15), .1 + .78 * c[2]] } },
  { id: 'bwclassic', en: 'Black & White', hi: 'ब्लैक & वाइट', group: 'mono', f: make({ bw: [.34, .54, .12], con: 1.18 }) },
  { id: 'bwnoir', en: 'Noir', hi: 'नोआर', group: 'mono', f: make({ bw: [.45, .45, .1], con: 1.7, piv: .4 }) },
  { id: 'sepia', en: 'Old Photo', hi: 'पुरानी फ़ोटो', group: 'mono', f: make({ bw: [.35, .5, .15], lift: .05, gain: .95, mid: [.06, .02, -.05], hl: [.03, .015, -.05], sh: [.03, .01, -.01], con: 1.05 }) },
]
export const lutById = (id: string) => LUTS.find(l => l.id === id)
export const LN = 33
export function bake(f: (c: V) => V, n = LN) { const d = new Uint8Array(n * n * n * 4); let i = 0; for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { const o = f([r / (n - 1), g / (n - 1), b / (n - 1)]); d[i++] = o[0] * 255 + .5; d[i++] = o[1] * 255 + .5; d[i++] = o[2] * 255 + .5; d[i++] = 255 } return d }
/** reads a standard .cube file (3D, or 1D turned into 3D). Throws a clear message for bad files. */
export function parseCube(text: string): { size: number; data: Uint8Array } {
  let n = 0, one = false; const lo: V = [0, 0, 0], hi: V = [1, 1, 1], v: number[] = []
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim(); if (!l || l[0] === '#') continue; const w = l.split(/\s+/)
    if (w[0] === 'LUT_3D_SIZE') n = +w[1]; else if (w[0] === 'LUT_1D_SIZE') { n = +w[1]; one = true } else if (w[0] === 'DOMAIN_MIN') for (let i = 0; i < 3; i++) lo[i] = +w[i + 1]; else if (w[0] === 'DOMAIN_MAX') for (let i = 0; i < 3; i++) hi[i] = +w[i + 1]
    else if (/^[-+.\d]/.test(w[0])) { if (w.length < 3) throw new Error('bad line'); v.push(+w[0], +w[1], +w[2]) }
  }
  if (!n || n < 2 || (!one && n > 65) || v.length !== (one ? n : n ** 3) * 3 || v.some(x => !Number.isFinite(x))) throw new Error('This is not a valid .cube file')
  const N = one ? 33 : n, d = new Uint8Array(N ** 3 * 4); let i = 0
  const at1 = (x: number, c: number) => { x = cl((x - lo[c]) / (hi[c] - lo[c])) * (n - 1); const a = Math.floor(x), b = Math.min(n - 1, a + 1); return v[a * 3 + c] + (v[b * 3 + c] - v[a * 3 + c]) * (x - a) }
  if (one) for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { d[i++] = cl(at1(r / (N - 1), 0)) * 255 + .5; d[i++] = cl(at1(g / (N - 1), 1)) * 255 + .5; d[i++] = cl(at1(b / (N - 1), 2)) * 255 + .5; d[i++] = 255 }
  else for (let k = 0; k < v.length; k += 3) { for (let c = 0; c < 3; c++) d[i++] = cl(v[k + c]) * 255 + .5; d[i++] = 255 }
  return { size: N, data: d }
}
