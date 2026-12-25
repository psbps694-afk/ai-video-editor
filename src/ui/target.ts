import { clamp, clipDur, itemDur, pose, spans } from '../core/model'
import { player } from '../core/player'
import { edit, getS, L } from '../core/store'
import type { Base, Clip, Item, Kf, Project } from '../core/types'
export interface Target { type: 'clip' | 'item'; o: Clip | Item; start: number; dur: number }
/** what the tools act on: the selected thing, or the clip under the line */
export function target(p: Project | null = getS().project, clipOnly = false): Target | null { const s = getS().sel; if (!p) return null; if (s?.type === 'item' && !clipOnly) { const o = p.items.find(i => i.id === s.id); if (o) return { type: 'item', o, start: o.start, dur: itemDur(o) } } const ss = spans(p.clips), q = (s?.type === 'clip' && ss.find(x => x.c.id === s.id)) || ss.find(x => player.t < x.e - 1e-6) || ss[ss.length - 1]; return q ? { type: 'clip', o: q.c, start: q.s, dur: q.e - q.s } : null }
export function put(label: string, id: string, f: (o: any) => any, merge = '') { edit(label, p => p.clips.some(c => c.id === id) ? { ...p, clips: p.clips.map(c => c.id === id ? f(c) : c) } : { ...p, items: p.items.map(c => c.id === id ? f(c) : c) }, merge) }
const near = (k: Kf[], t: number) => k.findIndex(q => Math.abs(q.t - t) < .06)
export const tauOf = (t: Target) => clamp(player.t - t.start, 0, t.dur)
/** change place, size or turn. With keyframes on, the change is stored at the line. */
export function setPose(t: Target, ch: Partial<Kf>, merge = '') { const tau = tauOf(t); put(L('Move', 'जगह / साइज़'), t.o.id, (o: Base) => { const now = { ...pose(o, tau), ...ch, t: tau }; if (!o.kf.length) return { ...o, ...Object.fromEntries(Object.entries(ch)) }; const i = near(o.kf, tau), k = [...o.kf]; if (i >= 0) k[i] = { ...now, t: k[i].t }; else k.push(now); k.sort((a, b) => a.t - b.t); return { ...o, kf: k } }, merge) }
export const hasKey = (t: Target) => near(t.o.kf, tauOf(t)) >= 0
export function toggleKey(t: Target) { const tau = tauOf(t); put(L('Keyframe', 'कीफ़्रेम'), t.o.id, (o: Base) => { const i = near(o.kf, tau); if (i >= 0) { const k = o.kf.filter((_, j) => j !== i); return k.length ? { ...o, kf: k } : { ...o, ...(({ x, y, scale, rot, opacity }) => ({ x, y, scale, rot, opacity }))(o.kf[i]), kf: [] } } return { ...o, kf: [...o.kf, { ...pose(o, tau), t: tau }].sort((a, b) => a.t - b.t) } }) }
export { clipDur }
