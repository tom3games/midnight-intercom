import './mute-auto.mjs'
// 作業用: 場面を撮る。node dev.mjs <name>
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const PORT = 5791
const server = spawn(process.execPath, ['server.mjs'], { cwd: import.meta.dirname, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(MUTE_LAUNCH)
const ctx = await b.newContext({ viewport: { width: +process.env.W || 390, height: +process.env.H || 844 }, locale: 'ja-JP' }); await muteContext(ctx)
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
const OUT = process.env.OUT || '/private/tmp/claude-501/s/394227116183/scratchpad/c/'
const shot = n => p.screenshot({ path: OUT + n + '.png' })
await p.goto(`http://localhost:${PORT}/?seed=${process.env.SEED || 4}&tut=0`); await p.waitForFunction(() => window.__miReady)
await p.click('#bStart'); await p.waitForTimeout(1500); await shot('i1')
await p.evaluate(() => mi.dbg.speed(1))
for (let k = 0; k < 4; k++) { await p.click('#vIntro', { position: { x: 100, y: 300 } }).catch(() => {}); await p.waitForTimeout(700) }
await shot('i2')
await p.evaluate(() => mi.dbg.speed(8)); await p.waitForFunction(() => !document.getElementById('vPlay').hidden, null, { timeout: 60000 })
await p.evaluate(() => mi.dbg.speed(1)); await p.waitForFunction(() => mi.V && !mi.ui.busy); await p.waitForTimeout(500); await shot('p1')
await p.click('#cChat'); await p.waitForTimeout(200); await shot('p2')
await p.click('#cT_what'); await p.waitForTimeout(1500); await shot('p3')
console.log(errs.join('\n') || 'no errors')
await b.close(); server.kill()
