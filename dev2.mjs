import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const PORT = 5792
const server = spawn(process.execPath, ['server.mjs'], { cwd: import.meta.dirname, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(MUTE_LAUNCH)
const W = +process.env.W || 390, H = +process.env.H || 844
const ctx = await b.newContext({ viewport: { width: W, height: H }, locale: 'ja-JP' }); await muteContext(ctx)
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
const OUT = '/private/tmp/claude-501/s/394227116183/scratchpad/c/'
const shot = n => p.screenshot({ path: OUT + n + '.png' })
await p.goto(`http://localhost:${PORT}/?seed=${process.env.SEED || 4}&tut=0&intro=0`); await p.waitForFunction(() => window.__miReady)
await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(10))
const want = process.env.OPEN || 'all'
const seen = new Set()
let scareShots = 0
for (let n = 0; n < 3000; n++) {
  const st = await p.evaluate(() => ({ view: mi.ui.view, scare: !!mi.ui.scare, v: mi.V && { uid: mi.V.uid, c: mi.V.creature, busy: mi.ui.busy, dec: mi.ui.decided }, fin: !!(mi.ui.fin && mi.ui.view === 'fin'), end: !document.getElementById('vEnd').hidden, ended: !!mi.S.ended }))
  if (st.ended && !seen.has('slow')) { seen.add('slow'); await p.evaluate(() => mi.dbg.speed(2)) }
  if (st.end) break
  if (st.ended && n % 5 === 0) console.log('v', await p.evaluate(() => mi.ui.view + ' ' + mi.clk.speed + ' ' + mi.clk.paused))
  if (st.scare && scareShots < 3) { scareShots++; await p.evaluate(() => mi.dbg.pause()); await p.evaluate(() => mi.dbg.step(150)); await shot('scare' + scareShots); await p.evaluate(() => mi.dbg.pause(false)) }
  if (st.fin) {
    await p.evaluate(() => { mi.dbg.speed(1); mi.dbg.pause() })
    for (const [ms, nm] of [[500, 'f_sil'], [1000, 'f_lit'], [1400, 'f_eyes'], [700, 'f_lunge'], [500, 'f_lunge2']]) { await p.evaluate(ms => mi.dbg.step(ms), ms); await shot(nm + (seen.size)) }
    seen.add('x'); await p.evaluate(() => { mi.dbg.pause(false); mi.dbg.speed(10) })
    for (let k = 0; k < 400; k++) { const v = await p.evaluate(() => mi.ui.view); if (v !== 'fin' && v !== 'off') break; await p.waitForTimeout(30) }
    if (process.env.ONE) break
  }
  if (st.v && !st.v.busy && !st.v.dec && !seen.has('v' + st.v.uid)) { seen.add('v' + st.v.uid); await p.click(want === 'all' ? '#bOpen' : '#bHang').catch(() => {}) }
  await p.waitForTimeout(40)
}
await shot('end'); console.log(JSON.stringify(await p.evaluate(() => ({ sc: window.__scares, end: mi.S.end, H: mi.Lg.count(mi.S) }))), errs.join('|') || 'no errors')
await b.close(); server.kill()
