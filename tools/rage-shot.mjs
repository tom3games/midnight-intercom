import '../mute-auto.mjs'
// 逆上エンドを撮る。node tools/rage-shot.mjs 幅 高さ [lang]
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname + '/..'
const PORT = 5771
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const W = +process.argv[2] || 390, H = +process.argv[3] || 844, LANG = process.argv[4] || 'ja'
let shot = 0
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'ja-JP' })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.exposeFunction('__rageShot', async () => { await p.screenshot({ path: `${ROOT}/shots/rage-${W}x${H}-face.png` }); shot = 1 })
await p.addInitScript(() => { localStorage.setItem('mi_tut', '1'); localStorage.setItem('mi_intro', '1') })
await p.goto(`http://localhost:${PORT}/?lang=${LANG}&seed=777&tut=0&intro=0`); await p.waitForFunction(() => window.__miReady)
await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(6))
const seen = []
for (let n = 0; n < 1500; n++) {
  const st = await p.evaluate(() => ({ end: !document.getElementById('vEnd').hidden, rage: !!window.__rageShown, v: mi.V && mi.V.uid, busy: mi.ui.busy, dec: mi.ui.decided }))
  if (st.end) break
  if (st.v != null && !st.busy && !st.dec && !seen.includes(st.v)) { seen.push(st.v); await p.click('#bHang') }
  await p.waitForTimeout(40)
}
await p.waitForTimeout(800); await p.screenshot({ path: `${ROOT}/shots/rage-${W}x${H}-end.png` })
console.log('shot', shot, 'end', await p.evaluate(() => mi.S.end), await p.textContent('#eH'), 'errs', errs)
await b.close(); server.kill()
