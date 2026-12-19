import './mute-auto.mjs'
// 作業用: 停電の山場を直接呼んで、時刻を止めながら撮る
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const PORT = 5793
const server = spawn(process.execPath, ['server.mjs'], { cwd: import.meta.dirname, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(MUTE_LAUNCH)
const W = +process.env.W || 390, H = +process.env.H || 844
const ctx = await b.newContext({ viewport: { width: W, height: H }, locale: 'ja-JP' }); await muteContext(ctx)
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
const OUT = process.env.OUT || '/private/tmp/claude-501/s/394227116183/scratchpad/c/'
const shot = n => p.screenshot({ path: OUT + n + '.png' })
await p.goto(`http://localhost:${PORT}/?seed=4&tut=0&intro=0`); await p.waitForFunction(() => window.__miReady)
await p.click('#bStart'); await p.waitForFunction(() => mi.V && !mi.ui.busy)
await p.evaluate(() => { mi.S.inside = [{ uid: 1, pid: 'p_office', creature: false }, { uid: 2, pid: 'p_carpenter', creature: true }, { uid: 3, pid: 'p_nurse', creature: true }]; mi.finish(); mi.dbg.pause() })
const step = ms => p.evaluate(ms => mi.dbg.step(ms), ms)
await step(3000)   // 停電 → 暗転
let k = 0
for (let i = 0; i < 60 && k < 14; i++) {
  await step(400)
  const f = await p.evaluate(() => mi.ui.view === 'fin' ? ((mi.clk.t - mi.ui.fin.t0) / 1000).toFixed(1) + ':' + mi.ui.fin.q.creature : null)
  if (f && [0, 2, 4, 5, 6, 7, 8].includes(Math.round(parseFloat(f) / 0.4)) && k < 14) { await shot('fin_' + (k++) + '_' + f.replace(':', '_')) }
}
console.log(errs.join('|') || 'no errors', k)
await b.close(); server.kill()
