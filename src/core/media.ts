import { ALL_FORMATS, AudioBufferSink, BlobSource, CanvasSink, Input, type InputAudioTrack, type InputVideoTrack } from 'mediabunny'
import { db } from './db'
import { uid } from './model'
import type { Media } from './types'
import manifest from '../audio-manifest.json'
export const MAX_SEC = 120.6
export const RATE = 48000
export const MUSIC = manifest.music, SFX = manifest.sfx
export const url = (p: string) => new URL(p, document.baseURI).href
export class MediaError extends Error { constructor(public en: string, public hi: string) { super(en) } }
export interface RT { blob: Blob; input?: Input; video?: InputVideoTrack; audioTrack?: InputAudioTrack | null; bitmap?: ImageBitmap; audio?: Promise<AudioBuffer | null> }
const rts = new Map<string, Promise<RT>>()
export const builtinMedia = (id: string): Media => { const m = [...MUSIC, ...SFX].find(x => x.id === id)!; return { id: 'b:' + id, kind: 'audio', name: m.en, dur: m.dur, w: 0, h: 0, hasAudio: true, fps: 0, size: 0, builtin: id } }
export const beatInfo = (id: string) => MUSIC.find(m => 'b:' + m.id === id)
export function rt(m: Media): Promise<RT> {
  let r = rts.get(m.id); if (r) return r
  r = (async () => {
    if (m.builtin) { const f = SFX.some(s => s.id === m.builtin) ? 'fx_' + m.builtin : m.builtin; const q = await fetch(url(`audio/${f}.mp3`)); if (!q.ok) throw new Error('missing audio ' + f); return { blob: await q.blob() } }
    const blob = await db.get<Blob>('media', m.id); if (!blob) throw new MediaError('The video file for this project is missing.', 'इस प्रोजेक्ट की वीडियो फ़ाइल नहीं मिली।'); return openRT(blob, m.kind)
  })(); rts.set(m.id, r); r.catch(() => rts.delete(m.id)); return r
}
async function openRT(blob: Blob, kind: Media['kind']): Promise<RT> {
  if (kind === 'image') return { blob, bitmap: await toBitmap(blob) }
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }); const o: RT = { blob, input }
  if (kind === 'video') { o.video = (await input.getPrimaryVideoTrack()) ?? undefined; o.audioTrack = await input.getPrimaryAudioTrack() } return o
}
async function toBitmap(blob: Blob) { const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }); const s = 2048 / Math.max(b.width, b.height); if (s >= 1) return b; const r = await createImageBitmap(b, { resizeWidth: Math.round(b.width * s), resizeHeight: Math.round(b.height * s), resizeQuality: 'high' }); b.close(); return r }
export function dropRT(id?: string) { for (const [k, v] of rts) if (!id || k === id) { rts.delete(k); void v.then(r => { r.input?.dispose(); r.bitmap?.close() }).catch(() => { }) } }
/** check the file, read its facts, keep a copy on the phone */
export async function importFile(file: Blob & { name?: string }, want: Media['kind'], enforceMax = true): Promise<Media> {
  const name = file.name || want; if (!file.size) throw new MediaError('This file is empty.', 'यह फ़ाइल खाली है।'); let m: Media
  if (want === 'image') { let b: ImageBitmap; try { b = await toBitmap(file) } catch { throw new MediaError('This picture cannot be opened. Try JPG or PNG.', 'यह फ़ोटो नहीं खुली। JPG या PNG आज़माएँ।') } m = { id: uid(), kind: 'image', name, dur: 3600, w: b.width, h: b.height, hasAudio: false, fps: 0, size: file.size }; rts.set(m.id, Promise.resolve({ blob: file, bitmap: b })) }
  else if (want === 'audio') { const buf = await decodeAll(file); if (!buf) throw new MediaError('This sound file cannot be opened. Try MP3, M4A or WAV.', 'यह ऑडियो नहीं खुला। MP3, M4A या WAV आज़माएँ।'); m = { id: uid(), kind: 'audio', name, dur: buf.duration, w: 0, h: 0, hasAudio: true, fps: 0, size: file.size }; rts.set(m.id, Promise.resolve({ blob: file, audio: Promise.resolve(buf) })) }
  else {
    let r: RT; try { r = await openRT(file, 'video'); if (!r.video) throw 0 } catch { throw new MediaError('This is not a video the app can read. Try an MP4 or MOV from your gallery.', 'यह वीडियो नहीं पढ़ा जा सका। गैलरी से MP4 या MOV चुनें।') }
    const v = r.video!; const dur = (await r.input!.getDurationFromMetadata([v])) ?? await r.input!.computeDuration([v])
    if (enforceMax && dur > MAX_SEC) { r.input!.dispose(); throw new MediaError(`This video is ${Math.floor(dur / 60)} min ${Math.round(dur % 60)} sec. Please choose one of 2 minutes or less.`, `यह वीडियो ${Math.floor(dur / 60)} मिनट ${Math.round(dur % 60)} सेकंड का है। कृपया 2 मिनट या उससे छोटा चुनें।`) }
    if (!(await v.canDecode())) { const c = await v.getCodec(); r.input!.dispose(); throw new MediaError(`This phone's browser cannot open this video type (${c}). In your camera settings choose "Most compatible" or H.264.`, `यह ब्राउज़र इस तरह का वीडियो (${c}) नहीं खोल सकता। कैमरा सेटिंग में "Most compatible" या H.264 चुनें।`) }
    if (dur < 0.3) throw new MediaError('This video is too short.', 'यह वीडियो बहुत छोटा है।')
    const st = await v.computePacketStats(90); m = { id: uid(), kind: 'video', name, dur, w: await v.getDisplayWidth(), h: await v.getDisplayHeight(), hasAudio: !!r.audioTrack, fps: Math.min(60, Math.round(st.averagePacketRate)) || 30, size: file.size }; rts.set(m.id, Promise.resolve(r))
  }
  try { await db.put('media', m.id, file) } catch { rts.delete(m.id); throw new MediaError('Your phone does not have enough free space for this file.', 'इस फ़ाइल के लिए फ़ोन में जगह कम है।') }
  return m
}
let actx: AudioContext | null = null
export const audioCtx = () => { if (!actx) { actx = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }); try { (navigator as any).audioSession && ((navigator as any).audioSession.type = 'playback') } catch { /* older Safari */ } } return actx }
async function decodeAll(blob: Blob): Promise<AudioBuffer | null> { try { const c = new OfflineAudioContext(2, 1, RATE); return await c.decodeAudioData(await blob.arrayBuffer()) } catch { return null } }
export async function audioOf(m: Media): Promise<AudioBuffer | null> {
  if (!m.hasAudio) return null; const r = await rt(m)
  return r.audio ??= (async () => {
    // stream-decode keeps memory low for big phone videos; the browser's own decoder is the fallback
    if (r.audioTrack) { try { if (await r.audioTrack.canDecode()) { const sink = new AudioBufferSink(r.audioTrack), off = new OfflineAudioContext(2, Math.ceil(m.dur * RATE), RATE); let n = 0; for await (const { buffer, timestamp } of sink.buffers()) { const s = off.createBufferSource(); s.buffer = buffer; s.connect(off.destination); if (timestamp >= 0) s.start(timestamp); else s.start(0, -timestamp); n++ } if (n) return await off.startRendering() } } catch (e) { console.info('stream audio decode failed, using fallback', e) } }
    return decodeAll(r.blob)
  })()
}
/** gives the right picture for any time: forward play is streamed, jumps restart, reverse is cached in small blocks */
export class Reader {
  private it: AsyncGenerator<any> | null = null; private cur: any = null; private nxt: any = null; private sink: CanvasSink; private done = false; private q: Promise<unknown> = Promise.resolve(); used = 0; private rev: { s: number; e: number; f: { timestamp: number; canvas: any }[] } | null = null
  constructor(private track: InputVideoTrack, private w: number, private h: number, private dur: number, private back = false) { this.sink = new CanvasSink(track, { width: w, height: h, fit: 'fill', poolSize: back ? 0 : 4 }) }
  get(t: number): Promise<{ canvas: HTMLCanvasElement; timestamp: number } | null> { const p = this.q.then(() => this.back ? this.getRev(t) : this.fwd(t)); this.q = p.catch(() => { }); return p }
  private async fwd(t: number) {
    t = Math.max(0, Math.min(t, this.dur - 0.001)); if (this.cur && t < this.cur.timestamp - 1e-4 || !this.it || (this.nxt && t > this.nxt.timestamp + 1.2)) await this.restart(t)
    while (this.nxt && this.nxt.timestamp <= t + 1e-4) { this.cur = this.nxt; await this.pull() } return this.cur ?? this.nxt
  }
  private async restart(t: number) { await this.it?.return(undefined); this.it = this.sink.canvases(t); this.done = false; this.cur = null; this.nxt = null; await this.pull(); this.cur = this.nxt; if (this.cur) await this.pull(); else { const f = await this.sink.getCanvas(t) ?? await this.sink.getCanvas(await this.track.getFirstTimestamp()); this.cur = f } }
  private async pull() { const r = await this.it!.next(); this.nxt = r.done ? null : r.value; this.done = !!r.done }
  private async getRev(t: number) {
    t = Math.max(0, Math.min(t, this.dur - 0.001)); if (!this.rev || t < this.rev.s || t >= this.rev.e) { const e = t + 0.12, s = Math.max(0, t - 0.55); const f: any[] = []; for await (const c of this.sink.canvases(s, e)) f.push(c); this.rev = { s, e, f } }
    let r = this.rev.f[0] ?? null; for (const f of this.rev.f) if (f.timestamp <= t + 1e-4) r = f; return r
  }
  async close() { await this.q.catch(() => { }); await this.it?.return(undefined).catch(() => { }); this.it = null; this.cur = this.nxt = this.rev = null }
}
export async function makeReader(m: Media, maxSide: number, back: boolean) { const r = await rt(m); if (!r.video) return null; const k = Math.min(1, maxSide / Math.max(m.w, m.h)); return new Reader(r.video, Math.max(2, Math.round(m.w * k / 2) * 2), Math.max(2, Math.round(m.h * k / 2) * 2), m.dur, back) }
