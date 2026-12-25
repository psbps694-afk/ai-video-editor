import { useSyncExternalStore } from 'react'
import { db } from './db'
import { projDur } from './model'
import type { Lang, Project } from './types'
export type Sel = { type: 'clip' | 'item' | 'audio' | 'caption' | 'trans'; id: string } | null
interface State { project: Project | null; past: { p: Project; label: string }[]; future: { p: Project; label: string }[]; sel: Sel; saved: 'saved' | 'saving' | 'error'; lang: Lang; toast: { id: number; text: string; undo?: boolean; bad?: boolean } | null }
const lang0 = (() => { try { return (localStorage.getItem('lang') as Lang) || (navigator.language.startsWith('hi') ? 'hi' : 'en') } catch { return 'en' as Lang } })()
let S: State = { project: null, past: [], future: [], sel: null, saved: 'saved', lang: lang0, toast: null }
const subs = new Set<() => void>()
export const getS = () => S
export const setS = (p: Partial<State>) => { S = { ...S, ...p }; subs.forEach(f => f()) }
export const useS = <T,>(f: (s: State) => T): T => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb) } }, () => f(S))
export const L = (en: string, hi: string) => S.lang === 'hi' ? hi : en
export const setLang = (l: Lang) => { try { localStorage.setItem('lang', l) } catch { /* private mode */ } document.documentElement.lang = l; setS({ lang: l }) }
let tn = 0, tt = 0
export const toast = (text: string, o: { undo?: boolean; bad?: boolean; ms?: number } = {}) => { const id = ++tn; setS({ toast: { id, text, ...o } }); clearTimeout(tt); tt = window.setTimeout(() => { if (S.toast?.id === id) setS({ toast: null }) }, o.ms ?? (o.undo ? 6000 : 3600)) }
/* ---------- autosave ---------- */
let st = 0
function schedule() { S = { ...S, saved: 'saving' }; clearTimeout(st); st = window.setTimeout(flush, 400) }
export async function flush() { clearTimeout(st); const p = S.project; if (!p) return; try { await db.put('projects', p.id, p); if (S.project === p) setS({ saved: 'saved' }) } catch (e) { setS({ saved: 'error' }); toast(L('Could not save. Your phone storage may be full.', 'सेव नहीं हुआ। फ़ोन की स्टोरेज भर गई होगी।'), { bad: true }); console.warn('save failed', e) } }
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (document.hidden) void flush() }); addEventListener('pagehide', () => void flush()) }
/* ---------- edits. `merge` joins quick repeats (slider drags) into one undo step ---------- */
let lastMerge = '', lastAt = 0
export function edit(label: string, f: (p: Project) => Project, merge = '') {
  const p = S.project; if (!p) return; const n = f(p); if (n === p) return
  const joined = !!merge && merge === lastMerge && Date.now() - lastAt < 900; lastMerge = merge; lastAt = Date.now()
  setS({ project: { ...n, updated: Date.now() }, past: joined ? S.past : [...S.past.slice(-79), { p, label }], future: [] }); fixSel(); schedule()
}
export const endMerge = () => { lastMerge = '' }
/** changes that are not edits (thumbnail, analysis cache) */
export function patch(f: (p: Project) => Project) { const p = S.project; if (!p) return; setS({ project: f(p) }); schedule() }
function fixSel() { const p = S.project, s = S.sel; if (!p || !s) return; const ok = s.type === 'clip' || s.type === 'trans' ? p.clips.some(c => c.id === s.id) : s.type === 'item' ? p.items.some(c => c.id === s.id) : s.type === 'audio' ? p.audio.some(c => c.id === s.id) : true; if (!ok) S = { ...S, sel: null } }
export function undo() { const l = S.past[S.past.length - 1]; if (!l || !S.project) return null; lastMerge = ''; S = { ...S, past: S.past.slice(0, -1), future: [...S.future, { p: S.project, label: l.label }], project: l.p }; fixSel(); setS({}); schedule(); return l.label }
export function redo() { const l = S.future[S.future.length - 1]; if (!l || !S.project) return null; lastMerge = ''; S = { ...S, future: S.future.slice(0, -1), past: [...S.past, { p: S.project, label: l.label }], project: l.p }; fixSel(); setS({}); schedule(); return l.label }
export async function openProject(p: Project) { await flush(); lastMerge = ''; setS({ project: p, past: [], future: [], sel: null, saved: 'saved' }); schedule() }
export async function closeProject() { await flush(); setS({ project: null, past: [], future: [], sel: null }) }
export const durNow = () => S.project ? projDur(S.project) : 0
