import { AudioBufferSource, BufferTarget, CanvasSource, canEncodeAudio, canEncodeVideo, Mp4OutputFormat, Output } from 'mediabunny'
import { registerAacEncoder } from '@mediabunny/aac-encoder'
import { mix } from './audio'
import { RATE } from './media'
import { frameSize, projDur } from './model'
import { Renderer } from './render'
import type { Project } from './types'
export class Cancelled extends Error { constructor() { super('cancelled') } }
export interface ExportOpts { short: number; fps: number; onProgress: (v: number, stage: 'sound' | 'video' | 'finish', left?: number) => void; signal: AbortSignal }
const rate = (w: number, h: number, fps: number) => Math.round(Math.min(45e6, w * h * Math.min(fps, 60) * .135 + 6e5))
export async function canExport(p: Pick<Project, 'aspect'>, short: number, fps: number) { const [w, h] = frameSize(p.aspect, short); try { return await canEncodeVideo('avc', { width: w, height: h, bitrate: rate(w, h, fps), frameRate: fps }) } catch { return false } }
let aac = false
async function readyAudio() { if (!(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: 192000 })) && !aac) { registerAacEncoder(); aac = true } }
export async function exportMp4(p: Project, o: ExportOpts): Promise<Blob> {
  const stop = () => { if (o.signal.aborted) throw new Cancelled() }; const [w, h] = frameSize(p.aspect, o.short), dur = projDur(p), N = Math.max(1, Math.round(dur * o.fps)); if (dur < .05) throw new Error('empty'); o.onProgress(0, 'sound'); const buf = await mix(p); stop(); await readyAudio()
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const r = new Renderer(canvas, Math.max(w, h) > 1920 ? 3840 : 1920); let out: Output<Mp4OutputFormat, BufferTarget> | null = null; const lock = await (navigator as any).wakeLock?.request('screen').catch(() => null)
  try {
    await r.prepare(p); out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }); const v = new CanvasSource(canvas, { codec: 'avc', bitrate: rate(w, h, o.fps), keyFrameInterval: 2, latencyMode: 'quality' }), a = new AudioBufferSource({ codec: 'aac', bitrate: 192000 }); out.addVideoTrack(v, { frameRate: o.fps }); out.addAudioTrack(a); out.setMetadataTags({ title: p.name }); await out.start()
    // sound goes in small pieces beside the picture so memory stays low
    const B = RATE; let ap = 0; const total = Math.min(buf.length, Math.round(N / o.fps * RATE)); const pushAudio = async (until: number) => { while (ap < total && ap / RATE < until) { const n = Math.min(B, total - ap), c = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }); for (let k = 0; k < 2; k++) c.copyToChannel(buf.getChannelData(k).subarray(ap, ap + n), k); await a.add(c); ap += n } }
    const t0 = performance.now(); for (let i = 0; i < N; i++) { stop(); const t = i / o.fps; await r.render(p, Math.min(t + 1e-4, dur - 1e-3), w, h); await v.add(t, 1 / o.fps); if (i % 15 === 0) { await pushAudio(t + 1); r.tidy(); const f = (i + 1) / N, el = (performance.now() - t0) / 1000; o.onProgress(f, 'video', i > 20 ? el / f - el : undefined); await new Promise(q => setTimeout(q, 0)) } }
    await pushAudio(1e9); v.close(); a.close(); o.onProgress(1, 'finish'); stop(); await out.finalize(); return new Blob([out.target.buffer!], { type: 'video/mp4' })
  } catch (e) { try { if (out && out.state !== 'finalized') await out.cancel() } catch { /* already closed */ } throw e } finally { r.destroy(); await lock?.release?.().catch(() => { }) }
}
export async function stillJpg(p: Project, t: number, short = 720): Promise<Blob> { const [w, h] = frameSize(p.aspect, short), c = document.createElement('canvas'), r = new Renderer(c, 1280); try { await r.render(p, t, w, h); return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', .9)) } finally { r.destroy() } }
