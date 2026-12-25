import { open, TV, SH } from './lib.mjs'; import fs from 'fs'
const { b, p, errs } = await open('http://127.0.0.1:5173/'); await p.waitForFunction(() => window.__t); await p.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'f'; i.multiple = true; document.body.append(i) })
await p.setInputFiles('#f', [TV + 'talk.mp4', TV + 'talk_land.mp4', TV + 'rotated.mp4', TV + 'green.mp4'])
const r = await p.evaluate(async () => {
  const { media, model, store, exp, vision, audio } = window.__t, F = [...document.querySelector('#f').files], ms = []; for (const f of F) ms.push(await media.importFile(f, 'video'))
  const P = model.newProject('t'); for (const m of ms) P.media[m.id] = m; const A = model.newClip(ms[0], 1, 4), B = model.newClip(ms[1], 2, 5), C = model.newClip(ms[2], 0, 2); B.trans = { type: 'whip', dur: .6 }; B.panOn = true; B.pan = [{ t: 0, x: .68, y: .3 }]; A.bg.mode = 'blur'; C.speed = .5; C.fit = 'blur'
  P.clips = [A, B, C]; const g = { ...model.newPip(ms[3], .5) }; g.key.on = true; g.key.color = '#0adc1e'; P.items = [g, model.newText({ text: 'नमस्ते क्षत्रिय Hello', start: .2, dur: 3, y: -.1, behind: true, size: 150, weight: 800 }), model.newSticker('wow', 1), model.newText({ role: 'name', card: 'bar', text: 'Anil Sharma', sub: 'Maths Teacher', start: 3.2, dur: 3, y: .1, size: 56 })]
  P.look = { ...P.look, lut: 'tealorange', vignette: .4, grain: .3, glow: .3 }; P.words[ms[0].id] = [{ id: 'a', s: 1.2, e: 1.7, t: 'शिक्षा' }, { id: 'b', s: 1.7, e: 2.2, t: 'सबसे', key: true }, { id: 'c', s: 2.2, e: 3, t: 'ज़रूरी है' }]
  window.P = P; const t0 = performance.now(); const bl = await exp.exportMp4(P, { short: 720, fps: 30, onProgress() { }, signal: new AbortController().signal }); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { ms, dur: model.projDur(P), sec: (performance.now() - t0) / 1000, b64: btoa(s), ok4k: await exp.canExport(P, 2160, 30) }
})
fs.writeFileSync(SH + 'engine.mp4', Buffer.from(r.b64, 'base64')); delete r.b64; console.log(JSON.stringify(r)); console.log('errors', errs); await b.close()
