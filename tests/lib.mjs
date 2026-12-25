import { createRequire } from 'module'; const require = createRequire('/opt/npm-tools/'); const { chromium } = require('playwright')
export const TV = '/home/claude/tv/', SH = '/home/claude/shots/'
export async function open(url, o = {}) {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined
  const b = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
  const c = await b.newContext({ viewport: o.viewport ?? { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['microphone'], locale: 'en-IN', ...o.ctx }); const p = await c.newPage(); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (process.env.V) console.log('[' + m.type() + ']', m.text().slice(0, 300)) }); p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.setDefaultTimeout(o.timeout ?? 60000); await p.goto(url); return { b, c, p, errs }
}
