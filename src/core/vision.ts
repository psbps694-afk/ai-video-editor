import type { FaceDetector, ImageSegmenter } from '@mediapipe/tasks-vision'
import { url } from './media'
let fs: Promise<any> | null = null, seg: Promise<ImageSegmenter> | null = null, face: Promise<FaceDetector> | null = null
const lib = () => import('@mediapipe/tasks-vision')
const files = async () => fs ??= lib().then(l => l.FilesetResolver.forVisionTasks(url('vision')))
export const segmenter = () => seg ??= (async () => { const l = await lib(), f = await files(); const mk = (d: 'GPU' | 'CPU') => l.ImageSegmenter.createFromOptions(f, { baseOptions: { modelAssetPath: url('models/selfie.tflite'), delegate: d }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true }); return mk('CPU') })().catch(e => { seg = null; throw e })
export const faceDetector = () => face ??= (async () => { const l = await lib(), f = await files(); return l.FaceDetector.createFromOptions(f, { baseOptions: { modelAssetPath: url('models/face.tflite'), delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.5 }) })().catch(e => { face = null; throw e })
let sc: HTMLCanvasElement | null = null
export async function personMask(src: CanvasImageSource): Promise<{ data: Float32Array; w: number; h: number }> {
  const s = await segmenter(); if (!sc) { sc = document.createElement('canvas'); sc.width = sc.height = 256 } const x = sc.getContext('2d', { willReadFrequently: true })!; x.drawImage(src, 0, 0, 256, 256)
  const r = s.segment(sc); const m = r.confidenceMasks![r.confidenceMasks!.length - 1]; const data = m.getAsFloat32Array().slice(), w = m.width, h = m.height; r.close(); return { data, w, h }
}
let fcv: HTMLCanvasElement | null = null
/** looks at the whole picture and at two overlapping square halves, so small faces in tall or wide video are found too */
export async function findFaces(src: HTMLCanvasElement, thorough = true) {
  const d = await faceDetector(), W = src.width, H = src.height, q = Math.min(W, H), L = Math.max(W, H), tiles: [number, number, number][] = L / q < 1.2 ? [[0, 0, q]] : W > H ? [[0, 0, q], [(W - q) / 2, 0, q], [W - q, 0, q]] : [[0, 0, q], [0, (H - q) / 2, q], [0, H - q, q]]; if (thorough) { const h = q * .62; for (const [x, y] of [[(W - h) / 2, H * .08], [(W - h) / 2, H * .34]] as const) if (y + h <= H) tiles.push([x, y, h]) }
  if (!fcv) { fcv = document.createElement('canvas'); fcv.width = fcv.height = 256 } const g = fcv.getContext('2d', { willReadFrequently: true })!; const o: { x: number; y: number; w: number; c: number }[] = []
  for (const [x, y, s] of tiles) { g.drawImage(src, x, y, s, s, 0, 0, 256, 256); for (const r of d.detect(fcv).detections) { const b = r.boundingBox!, z = { x: (x + (b.originX + b.width / 2) / 256 * s) / W, y: (y + (b.originY + b.height / 2) / 256 * s) / H, w: b.width / 256 * s / W, c: r.categories[0]?.score ?? 0 }; const dup = o.find(k => Math.abs(k.x - z.x) < z.w * .5 && Math.abs(k.y - z.y) * H < z.w * W * .6); if (!dup) o.push(z); else if (z.c > dup.c) Object.assign(dup, z) } if (o.length && o[0].c > .75 && thorough === false) break }
  return o.filter(k => k.c > .55).sort((a, b) => b.w - a.w)
}
