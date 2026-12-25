import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './ui/ui.css'
import { flush, L } from './core/store'
import { App } from './ui/App'
if (new URLSearchParams(location.search).has('test')) void import('./debug')
class Guard extends Component<{ children: ReactNode }, { e: unknown }> { state = { e: null as unknown }; static getDerivedStateFromError(e: unknown) { return { e } } componentDidCatch(e: unknown) { console.error('app crash', e); void flush() } render() { return this.state.e ? <div className="work" style={{ height: '100dvh' }}><h1>{L('Something broke', 'कुछ टूट गया')}</h1><p>{L('Your project is saved.', 'आपका प्रोजेक्ट सेव है।')}</p><p className="small mut">{String(this.state.e)}</p><button className="btn p" onClick={() => location.reload()}>{L('Open again', 'फिर से खोलें')}</button></div> : this.props.children } }
createRoot(document.getElementById('root')!).render(<Guard><App /></Guard>)
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', async () => { try { const had = !!navigator.serviceWorker.controller; await navigator.serviceWorker.register('./sw.js'); void navigator.serviceWorker.ready.then(r => setTimeout(() => r.active?.postMessage('fill'), 2500)); if (had) { const up = async () => { const r = await navigator.serviceWorker.getRegistration(); const go = () => { if (r?.waiting && document.querySelector('.home') && !document.querySelector('.full')) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); r.waiting.postMessage('now') } }; go(); r?.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', go)); setInterval(go, 20000) }; void up() }
  if (!had && !crossOriginIsolated) navigator.serviceWorker.addEventListener('controllerchange', () => { // one quiet reload on the very first visit turns on multi-core speech
  if (!sessionStorage.getItem('iso') && !document.querySelector('.full,.stage')) { sessionStorage.setItem('iso', '1'); location.reload() } }) } catch (e) { console.info('offline mode is not available', e) } })
