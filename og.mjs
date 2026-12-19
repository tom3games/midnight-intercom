// SNS用サムネ og.png（1200x630）。node og.mjs
// 左にインターホンのモニター（ずぶ濡れの女）と、のぞき穴の六本指の手。右にタイトルと一言
import './mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname
const PORT = 5762
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1200, height: 630 }, locale: 'ja-JP' })
const p = await ctx.newPage()
const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Shippori+Mincho+B1:wght@800&family=Zen+Kaku+Gothic+New:wght@700;900&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#07090d;position:relative;font-family:'Zen Kaku Gothic New'}
.bg{position:absolute;inset:0;background:url(img/bg_porch.webp) center/cover;filter:brightness(.35) saturate(.6) blur(2px)}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(7,9,13,.15) 0%,rgba(7,9,13,.55) 45%,rgba(7,9,13,.97) 62%)}
.mon{position:absolute;left:54px;top:44px;width:430px;height:542px;border-radius:22px;background:#e9e4d8;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.7)}
.scr{position:relative;width:100%;height:100%;border-radius:10px;overflow:hidden;background:#1d2420 radial-gradient(circle at 50% 40%,#3b463e,#101512 75%)}
.scr img{position:absolute;left:50%;bottom:-6px;width:118%;transform:translateX(-50%);filter:grayscale(.55) contrast(1.15) brightness(.92) sepia(.15)}
.noise{position:absolute;inset:0;opacity:.22;mix-blend-mode:overlay;background:repeating-linear-gradient(0deg,#fff 0 1px,transparent 1px 3px)}
.hud{position:absolute;left:12px;right:12px;top:10px;display:flex;justify-content:space-between;color:#e9f0e6;font:700 17px/1 monospace;text-shadow:0 1px 2px #000}
.rec::before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;background:#e33;margin-right:6px}
.cap{position:absolute;left:12px;right:12px;bottom:12px;background:rgba(0,0,0,.6);color:#fff;font-weight:700;font-size:18px;padding:8px 10px;border-radius:4px}
.peep{position:absolute;left:440px;top:250px;width:240px;height:240px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 7px #222,0 0 0 9px #555,0 16px 40px rgba(0,0,0,.8)}
.peep img{width:150%;margin:2% 0 0 -26%;filter:brightness(1.05)}
.tag{position:absolute;left:470px;top:300px;background:#c0262b;color:#fff;font-weight:900;font-size:19px;padding:4px 12px;border-radius:3px;transform:rotate(-4deg);z-index:3}
.t{position:absolute;right:30px;top:0;bottom:0;width:470px;display:flex;flex-direction:column;justify-content:center;align-items:center;color:#f1ede4;text-align:center}
.t .s{font-family:'Shippori Mincho B1';font-weight:800;font-size:40px;letter-spacing:.2em;opacity:.85}
.t .m{font-family:'Shippori Mincho B1';font-weight:800;white-space:nowrap;font-size:76px;line-height:1.05;margin-top:2px;text-shadow:0 0 24px rgba(255,255,255,.18)}
.t .l{margin-top:28px;font-weight:900;font-size:30px;line-height:1.5}
.t .l b{color:#ff5a5a}
.t .k{margin-top:22px;font-weight:700;font-size:21px;color:#b9b3a6;letter-spacing:.06em}
</style></head><body>
<div class="bg"></div><div class="shade"></div>
<div class="mon"><div class="scr"><img src="img/p_whitedress.webp"><div class="noise"></div>
<div class="hud"><span>2:13</span><span class="rec">通話 0:31</span></div>
<div class="cap">ずっと雨の中を歩いてきました</div></div></div>
<div class="peep"><img src="img/h_six.webp"></div>
<div class="t"><div class="s">深夜の</div><div class="m">インターホン</div>
<div class="l">その人は、本当に人間か。<br><b>人だけ</b>を家に入れろ。</div>
<div class="k">深夜2時 ・ 推理ホラー</div></div>
</body></html>`
await p.route('**/og-src.html', r => r.fulfill({ contentType: 'text/html', body: html }))
await p.goto(`http://localhost:${PORT}/og-src.html`)
await p.evaluate(() => document.fonts.ready); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300)
const broken = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.src))
await p.screenshot({ path: ROOT + '/og.png' })
await b.close(); server.kill()
console.log(broken.length ? 'NG 画像が読めない ' + broken : 'ok')
