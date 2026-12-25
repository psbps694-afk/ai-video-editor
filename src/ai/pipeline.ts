import { cleanVoice, mono } from '../core/audio'
import { audioOf } from '../core/media'
import { getS } from '../core/store'
import type { Analysis, Project, Word } from '../core/types'
import { analyse, AV } from './analyse'
import { type SpeechLang, transcribe } from './asr'
import { autoEdit, isFiller, type Opts, rawScore } from './autoedit'
import { AiError, aiListen, type Prov } from './providers'
export type Stage = 'sound' | 'picture' | 'load' | 'listen' | 'edit'
export interface RunOpts extends Opts { lang: SpeechLang; words: boolean; cloud?: Prov | null; signal?: AbortSignal; skipWords?: AbortSignal; on: (s: Stage, v: number, mb?: number) => void; onCloudFail?: (e: AiError) => void }
export const aborted = (e: unknown) => (e as Error)?.name === 'AbortError'
/** listen to the words of one video. Always falls back to the on-device model. */
export async function hear(p: Project, id: string, a: Analysis, o: Pick<RunOpts, 'lang' | 'cloud' | 'on' | 'onCloudFail' | 'signal' | 'skipWords'>, pcm0?: Float32Array | null): Promise<{ words: Word[]; a: Analysis }> {
  const m = p.media[id]; let words: Word[] = [], lang: string = o.lang, asr: Analysis['asr'] = 'done', note = ''
  if (!a.hasSpeech) return { words, a }
  const sig = new AbortController(); const kill = () => sig.abort(); o.signal?.addEventListener('abort', kill); o.skipWords?.addEventListener('abort', kill); if (o.signal?.aborted || o.skipWords?.aborted) kill()
  const raw = pcm0 ?? mono((await audioOf(m))!); let done = false; if (o.cloud) try { o.on('listen', .3); words = await aiListen(o.cloud, raw, m.dur, o.lang); done = true } catch (e) { o.onCloudFail?.(e instanceof AiError ? e : new AiError('other', String(e))) }
  if (!done) try { let pcm = raw; if (a.noise > .55) { const c = await cleanVoice(m); if (c) { const d = c.buf.getChannelData(0); pcm = raw.slice(); for (let i = 0; i < pcm.length; i++) pcm[i] = d[i] * .75 + raw[i] * .25 } } const r = await transcribe(pcm, a.speech, m.dur, o.lang, (v, s, mb) => o.on(s, v, mb), sig.signal); words = r.words; lang = r.lang } catch (e) { if (aborted(e)) { if (o.signal?.aborted) throw e; asr = 'skipped' } else { asr = 'failed'; note = String((e as Error)?.message ?? e); console.warn('speech to text failed', e) } }
  const talk = a.speech.reduce((x, s) => x + s[1] - s[0], 0) || 1; return { words, a: { ...a, asr, asrNote: note, lang, fillers: words.filter(isFiller).length, wpm: Math.round(words.length / talk * 60) } }
}
export async function autoRun(p0: Project, styleId: string, o: RunOpts): Promise<Project> {
  let p = { ...p0 }; for (const id of [...new Set(p.clips.map(c => c.media))]) { const m = p.media[id]; if (m.kind !== 'video') continue; let a = p.analysis[id], pcm: Float32Array | null = null; if (!a || a.v !== AV) { const r = await analyse(m, (v, s) => o.on(s, v), o.signal); a = r.a; pcm = r.pcm } if (o.words && a.hasSpeech && (a.asr !== 'done' || (a.lang !== undefined && !(p.words[id]?.length)))) { const r = await hear(p, id, a, o, pcm); a = r.a; if (r.words.length) p = { ...p, words: { ...p.words, [id]: r.words } } } p = { ...p, analysis: { ...p.analysis, [id]: a } } }
  if (o.signal?.aborted) throw new DOMException('stop', 'AbortError'); o.on('edit', .5); const before = rawScore(p); const r = autoEdit(p, styleId, o); r.scoreBefore = p0.scoreBefore ?? before; o.on('edit', 1); return r
}
export const pref = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem('pref:' + k); return v ? JSON.parse(v) : d } catch { return d } }
export const setPref = (k: string, v: unknown) => { try { localStorage.setItem('pref:' + k, JSON.stringify(v)) } catch { /* private mode */ } }
export const defLang = (): SpeechLang => pref<SpeechLang>('speech', /^(hi|en-IN)/.test(navigator.language) || Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Kolkata' || Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Calcutta' ? 'hinglish' : 'en')
void getS
