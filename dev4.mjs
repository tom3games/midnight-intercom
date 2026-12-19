import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const PORT = 5794
const server = spawn(process.execPath, ['server.mjs'], { cwd: import.meta.dirname, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(MUTE_LAUNCH)
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' }); await muteContext(ctx)
const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message))
await p.goto(`http://localhost:${PORT}/?seed=21&tut=0&intro=0`); await p.waitForFunction(() => window.__miReady)
await p.evaluate(() => { window.__rnd = Math.random; Math.random = () => 0.01 })
await p.click('#bStart')
for (let i = 0; i < 12; i++) { console.log(await Promise.race([p.evaluate(() => JSON.stringify({ v: mi.V && { c: mi.V.creature, pid: mi.V.pid }, busy: mi.ui.busy, view: mi.ui.view, t: mi.clk.t | 0 })), new Promise(r => setTimeout(() => r('HANG'), 3000))])); await p.waitForTimeout(700) }
await b.close(); server.kill()
