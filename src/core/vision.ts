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
export async function findFaces(src: HTMLCanvasElement) { const d = await faceDetector(); const r = d.detect(src); return r.detections.map(q => ({ x: (q.boundingBox!.originX + q.boundingBox!.width / 2) / src.width, y: (q.boundingBox!.originY + q.boundingBox!.height / 2) / src.height, w: q.boundingBox!.width / src.width, c: q.categories[0]?.score ?? 0 })).sort((a, b) => b.w - a.w) }
