// is the exported file the same as the preview? + English speech with the Hinglish tool + update + abandoned project
import { open, TV, SH } from './lib.mjs'; import fs from 'fs'; import { execSync } from 'child_process'
const { b, p, errs } = await open('http://127.0.0.1:4180/ai-video-editor/?test', { timeout: 100000 }); await p.waitForTimeout(1800)
await p.setInputFiles('input[data-pick="video/*"]', TV + 'short5.mp4'); await p.waitForSelector('.sty'); await p.click('.full .ib'); await p.waitForSelector('.drop'); await p.waitForTimeout(500); console.log('abandoned projects left:', await p.locator('.proj').count(), 'media:', await p.evaluate(() => window.__t.db.keys('media').then(k => k.length)))
await p.setInputFiles('input[data-pick="video/*"]', TV + 'talk.mp4'); await p.waitForSelector('.sty'); await p.click('.sty:has-text("Viral Reel")'); await p.click('.chip:text-is("Hinglish")'); await p.click('button:has-text("Edit my video")'); await p.waitForSelector('[data-testid=preview]'); await p.waitForTimeout(800)
console.log('english voice + hinglish tool:', await p.evaluate(() => window.__t.model.capLines(window.__t.store.getS().project).map(l => l.words.map(w => w.t).join(' ')).join(' / ')))
await p.evaluate(() => { const s = window.__t.store; s.edit('x', q => ({ ...q, look: { ...q.look, grain: 0 }, clips: q.clips })) }); const ts = [.9, 3.3, 6.02, 9.5]
const pv = await p.evaluate(async ts => { const { player, store } = window.__t, o = []; for (const t of ts) { await player.r.render(store.getS().project, t, 720, 1280); o.push(document.querySelector('[data-testid=preview]').toDataURL('image/png').split(',')[1]) } return o }, ts); pv.forEach((x, i) => fs.writeFileSync(`${SH}pv${i}.png`, Buffer.from(x, 'base64')))
await p.click('button:has-text("Export")'); await p.click('.chip:text-is("720p")'); await p.click('text=Make video'); await p.waitForSelector('[data-testid=exported]', { timeout: 300000 }); const [d] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Save")')]); await d.saveAs(SH + 'match.mp4')
for (let i = 0; i < ts.length; i++) execSync(`ffmpeg -y -loglevel error -i ${SH}match.mp4 -vf "select=eq(n\\,${Math.round(ts[i] * 30)})" -frames:v 1 ${SH}ex${i}.png`)
console.log(execSync(`python3 -c "
import cv2,numpy as np
r=[]
for i in range(4):
  a=cv2.imread('${SH}pv%d.png'%i).astype(float);b=cv2.imread('${SH}ex%d.png'%i).astype(float);r.append(cv2.PSNR(a.astype(np.uint8),b.astype(np.uint8)))
print('preview vs export PSNR dB',[round(x,1) for x in r]);cv2.imwrite('${SH}sheet.png',np.vstack([np.hstack([cv2.resize(cv2.imread('${SH}%s%d.png'%(k,i)),(270,480)) for i in range(4)]) for k in('pv','ex')]))"`).toString())
await p.click('button:has-text("Choose another size")'); await p.click('.chip:has-text("Title, tags")'); await p.waitForFunction(() => document.querySelectorAll('img[alt^=Thumb]').length === 3); await p.waitForTimeout(300); await p.screenshot({ path: SH + 'post.png' }); console.log((await p.locator('.cl p').allTextContents()).join('\n- ')); console.log(errs.filter(e => !/XNNPACK/.test(e))); await b.close()
