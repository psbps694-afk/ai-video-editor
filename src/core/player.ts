import { mix } from './audio'
import { audioCtx } from './media'
import { projDur } from './model'
import { Renderer } from './render'
import { getS } from './store'
import type { Project } from './types'
/** Plays the project. The sound clock is the master, so picture and sound cannot drift apart. */
export class Player {
  t = 0; playing = false; loading = false; r: Renderer | null = null; error = ''; private src: AudioBufferSourceNode | null = null; private t0 = 0; private at = 0; private raf = 0; private drawing = false; private again = false; private subs = new Set<() => void>(); private timeSubs = new Set<(t: number) => void>(); W = 0; H = 0; private token = 0; fps = 0; private fr = 0; private ft = 0
  attach(canvas: HTMLCanvasElement) { try { this.r = new Renderer(canvas, 1280); this.error = '' } catch (e) { this.error = String(e) } canvas.addEventListener('webglcontextlost', () => { this.pause(); this.error = 'lost'; this.emit() }) }
  detach() { this.pause(); this.r?.destroy(); this.r = null }
  on = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  onTime = (f: (t: number) => void) => { this.timeSubs.add(f); f(this.t); return () => { this.timeSubs.delete(f) } }
  private emit() { this.subs.forEach(f => f()) } private tick() { this.timeSubs.forEach(f => f(this.t)) }
  size(w: number, h: number) { if (w === this.W && h === this.H) return; this.W = w; this.H = h; this.draw() }
  seek(t: number, keep = false) { const d = getS().project ? projDur(getS().project!) : 0; this.t = Math.min(Math.max(0, t), d); if (this.playing && !keep) { void this.start() } else this.draw(); this.tick() }
  draw() { if (this.drawing) { this.again = true; return } const p = getS().project; if (!this.r || !p || !this.W || !p.clips.length) return; this.drawing = true; void this.r.render(p, this.t, this.W, this.H).then(() => { if (this.error && this.error !== 'lost') { this.error = ''; this.emit() } }).catch(e => { const m = String(e?.hi ? e.en : e?.message ?? e); if (m !== this.error) { this.error = m; console.warn('preview', e); this.emit() } }).finally(() => { this.drawing = false; if (!this.playing) this.r?.tidy(); if (this.again) { this.again = false; this.draw() } }) }
  toggle() { this.playing || this.loading ? this.pause() : void this.start() }
  async start() {
    const p = getS().project; if (!p || !p.clips.length) return; const me = ++this.token; const ctx = audioCtx(); const wake = ctx.resume(); this.stopSrc(); if (this.t >= projDur(p) - .05) this.t = 0; this.loading = true; this.emit(); let buf: AudioBuffer
    try { buf = await mix(p); await Promise.race([wake, new Promise(r => setTimeout(r, 600))]) } catch (e) { console.warn('sound', e); if (me === this.token) { this.loading = false; this.error = String(e); this.emit() } return } if (me !== this.token) return
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); this.at = this.t; this.t0 = ctx.currentTime + .06; s.start(this.t0, this.at); this.src = s; this.loading = false; this.playing = true; this.emit(); cancelAnimationFrame(this.raf); this.loop()
  }
  private loop = () => { if (!this.playing) return; const p = getS().project; if (!p) return this.pause(); const ctx = audioCtx(), d = projDur(p); const now = ctx.currentTime - this.t0 - (ctx.outputLatency || 0); this.t = Math.min(d, Math.max(this.at, this.at + now)); if (this.t >= d - .01) { this.pause(); this.t = d; this.draw(); this.tick(); return }
    if (!this.drawing) { this.drawing = true; this.r?.prime(p, this.t); void this.r?.render(p, this.t, this.W, this.H).then(() => { this.fr++; const n = performance.now(); if (n - this.ft > 1000) { this.fps = this.fr * 1000 / (n - this.ft); this.fr = 0; this.ft = n; this.r?.tidy() } }).catch(e => console.warn('play', e)).finally(() => { this.drawing = false }) } this.tick(); this.raf = requestAnimationFrame(this.loop) }
  private stopSrc() { try { this.src?.stop() } catch { /* already ended */ } this.src?.disconnect(); this.src = null }
  pause() { this.token++; const was = this.playing || this.loading; this.playing = this.loading = false; this.stopSrc(); cancelAnimationFrame(this.raf); if (was) { this.emit(); this.draw() } }
  /** after an edit: keep playing with the new sound, or refresh the still picture */
  changed(old: Project | null, now: Project | null) { if (!now) return this.pause(); const d = projDur(now); if (this.t > d) this.t = d; if (this.playing || this.loading) { if (old && (old.clips !== now.clips || old.audio !== now.audio || old.sound !== now.sound || old.items !== now.items)) void this.start() } else this.draw(); this.tick() }
}
export const player = new Player()
