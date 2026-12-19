import './mute-auto.mjs'
// 画面を一通り撮る。node shot.mjs [幅 高さ] [lang]
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = import.meta.dirname; mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = 5761
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const W = +process.argv[2] || 390, H = +process.argv[3] || 844, LANG = process.argv[4] || 'ja'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, locale: 'ja-JP' })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.goto(`http://localhost:${PORT}/?lang=${LANG}&seed=12345`); await p.waitForFunction(() => window.__miReady)
await p.waitForTimeout(600)
const tag = `${W}x${H}-${LANG}`
const snap = async n => { await p.waitForTimeout(120); await p.screenshot({ path: `${ROOT}/shots/${tag}-${n}.png` }) }
await snap('01title')
await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(4)); await p.waitForFunction(() => mi.V && !mi.ui.busy, null, { timeout: 15000 })
await p.evaluate(() => mi.dbg.speed(1)); await p.waitForFunction(() => mi.ui.tut === 0); await p.waitForTimeout(300)
await snap('02tut0')
await p.click('#scr'); await p.waitForTimeout(600); await snap('03zoom')
await p.click('#cTalk'); await p.waitForTimeout(2400); await snap('04talk')
await p.click('#bRoster'); await p.waitForTimeout(300); await snap('05roster')
await p.click('#rosterX'); await p.waitForTimeout(300); await snap('06tut3')
await p.click('#scr'); await p.click('#cHand'); await p.waitForTimeout(1500); await snap('07palm')
await p.waitForTimeout(2000); await p.click('#cLight'); await p.waitForTimeout(800); await snap('08light')
await p.waitForTimeout(2300); await p.click('#cPeep'); await p.waitForTimeout(800); await snap('09peep')
await p.waitForTimeout(2200); await p.click('#bOpen'); await p.evaluate(() => mi.dbg.speed(6))
await p.waitForFunction(() => mi.V && mi.S.i === 1 && !mi.ui.busy, null, { timeout: 20000 }); await p.evaluate(() => mi.dbg.speed(1)); await p.waitForTimeout(400)
await snap('10second')
await p.click('#strip'); await p.waitForTimeout(500); await snap('11living')
await p.click('#livingX')
await p.evaluate(() => { mi.dbg.speed(8) })
// 残りは全部開ける（すぐ生命体だらけになるはず）
for (let k = 0; k < 40; k++) { const st = await p.evaluate(() => ({ v: !!mi.V, busy: mi.ui.busy, end: !document.getElementById('vEnd').hidden })); if (st.end) break; if (st.v && !st.busy) await p.evaluate(() => mi.decide('open')); await p.waitForTimeout(300) }
await p.waitForTimeout(500); await snap('12living-dead')
await p.waitForFunction(() => !document.getElementById('vEnd').hidden, null, { timeout: 30000 }); await p.waitForTimeout(700)
await snap('13end')
console.log('errs', errs)
await b.close(); server.kill()
