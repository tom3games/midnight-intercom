// SNS用サムネ og.png（1200x630）。node og.mjs
// 左: 振り返った部屋（入れた子の口元が黒く濡れている＝実際の遊びの画面）。右: タイトルと一言
import './mute-auto.mjs'
import { muteContext } from './mute.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname
const PORT = +process.env.OGPORT || 5762
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
const until = (p, fn, ms = 30000) => p.waitForFunction(fn, null, { timeout: ms })
const b = await chromium.launch()

// 1) 遊びの画面: 化け物2人が中の人を食べた後に振り返り、食べた方を選ぶ（verify の「食べる」と同じ手順）
const gc = await b.newContext({ locale: 'ja-JP', viewport: { width: 900, height: 1100 }, deviceScaleFactor: 1 })
await muteContext(gc)
const q = await gc.newPage()
await q.goto(URL0); await until(q, () => window.__miReady)
await q.evaluate(() => { localStorage.setItem('mi_tut', '1'); localStorage.setItem('mi_intro', '1') })
await q.goto(URL0 + '?seed=53&tut=0&intro=0'); await until(q, () => window.__miReady)
await q.click('#bStart'); await q.evaluate(() => mi.dbg.speed(6)); await until(q, () => mi.V && !mi.ui.busy && !mi.ui.decided, 20000)
async function admit(creature, ripeNow = false) {
  await until(q, () => mi.V && !mi.ui.busy && !mi.ui.decided && !mi.room.on, 40000)
  await q.evaluate(c => { mi.V.creature = c; if (!c) mi.V.tells = [] }, creature)
  const n = await q.evaluate(() => mi.S.inside.length)
  await q.click('#bOpen'); await q.waitForFunction(n => mi.S.inside.length > n, n, { timeout: 10000 })
  await q.evaluate(r => { const x = mi.S.inside[mi.S.inside.length - 1]; if (x.creature) x.ripeAt = r ? mi.S.i : 99; x.odd = false }, ripeNow)
  await until(q, () => mi.ui.gap, 30000)
}
await admit(false); await admit(false); await admit(true); await admit(true, true)
await q.evaluate(() => mi.dbg.speed(4))
await until(q, () => mi.S.eaten.length > 0, 30000)
await until(q, () => mi.V && !mi.ui.busy, 30000)
await q.evaluate(() => { const c = mi.S.inside.find(x => x.creature && x.ate); c.stain = true; mi.S.inside.filter(x => x.creature && !x.ate).forEach(x => { x.ripeAt = 99 }); mi.dbg.speed(1) })
await q.click('#bTurn'); await q.waitForTimeout(600)
await q.evaluate(() => { mi.room.sel = mi.S.inside.find(x => x.creature && x.ate).uid })
await q.waitForTimeout(400)
const box = await q.evaluate(() => {
  const cv = document.getElementById('roomCv').getBoundingClientRect(), L = mi.room.lay.find(l => l.q.creature && l.q.ate)
  return { cx: cv.left + (L.x + L.w / 2) / mi.room.RW * cv.width, cy: cv.top + (L.y + L.h * 0.3) / mi.room.RH * cv.height, w: cv.width, h: cv.height, top: cv.top }
})
const shot = (await q.locator('#roomCv').screenshot()).toString('base64')
await gc.close()

// 2) 組み立て
const ctx = await b.newContext({ viewport: { width: 1200, height: 630 }, locale: 'ja-JP' })
const p = await ctx.newPage()
const fx = Math.round(box.cx), fy = Math.round(box.cy - box.top)
const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Shippori+Mincho+B1:wght@800&family=Zen+Kaku+Gothic+New:wght@700;900&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#07090d;position:relative;font-family:'Zen Kaku Gothic New'}
.room{position:absolute;left:0;top:0;width:700px;height:630px;overflow:hidden}
.room img{position:absolute;filter:blur(.9px) contrast(1.08);width:${Math.round(box.w * 1.12)}px;left:${Math.round(350 - fx * 1.12)}px;top:${Math.round(300 - fy * 1.12)}px}
.room::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(7,9,13,0) 55%,rgba(7,9,13,.92) 88%,#07090d 100%)}
.say{position:absolute;left:40px;bottom:34px;z-index:2;color:#fff;font-weight:900;font-size:34px;text-shadow:0 2px 8px #000}
.say small{display:block;margin-top:6px;font-weight:700;font-size:22px;color:#a9c4e6}
.t{position:absolute;right:34px;top:0;bottom:0;width:470px;display:flex;flex-direction:column;justify-content:center;align-items:center;color:#f1ede4;text-align:center}
.t .s{font-family:'Shippori Mincho B1';font-weight:800;font-size:40px;letter-spacing:.2em;opacity:.85}
.t .m{font-family:'Shippori Mincho B1';font-weight:800;white-space:nowrap;font-size:76px;line-height:1.05;margin-top:2px;text-shadow:0 0 24px rgba(255,255,255,.18)}
.t .l{margin-top:28px;font-weight:900;font-size:30px;line-height:1.5}
.t .l b{color:#ff5a5a}
.t .k{margin-top:22px;font-weight:700;font-size:21px;color:#b9b3a6;letter-spacing:.06em}
</style></head><body>
<div class="room"><img src="data:image/png;base64,${shot}"></div>
<div class="say">……おなか、いっぱい<small>（口のまわりが、黒く濡れている）</small></div>
<div class="t"><div class="s">深夜の</div><div class="m">インターホン</div>
<div class="l">家に入れた中に、<br><b>人じゃないもの</b>がいる。</div>
<div class="k">深夜2時 ・ 推理ホラー</div></div>
</body></html>`
await p.setContent(html)
await p.evaluate(() => document.fonts.ready); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300)
const broken = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.src.slice(0, 40)))
await p.screenshot({ path: ROOT + '/og.png' })
await b.close(); server.kill()
console.log(broken.length ? 'NG 画像が読めない ' + broken : 'ok')
