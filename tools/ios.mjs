// iOS シミュレーターの Safari で タイトル→1夜→結末→もう一回 を通す。node tools/ios.mjs <udid> <url>
import { writeFileSync, mkdirSync } from 'node:fs'
const U = process.argv[2], URL0 = process.argv[3]
mkdirSync('shots', { recursive: true })
const api = async (m, p, b) => { const r = await fetch('http://localhost:4723' + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => ({})); return j.value }
const s = await api('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': U } } })
const sid = s.sessionId; if (!sid) { console.log('no session', JSON.stringify(s)); process.exit(1) }
const S = p => '/session/' + sid + p
const exec = (js, args = []) => api('POST', S('/execute/sync'), { script: js, args })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const shot = async name => { const b64 = await api('GET', S('/screenshot')); writeFileSync('shots/ios_' + name + '.png', Buffer.from(b64, 'base64')) }
const fit = () => exec('return [document.documentElement.scrollHeight, innerHeight, innerWidth].join(",")')
const out = {}
await api('POST', S('/url'), { url: URL0 })
await exec(`window.__errs=[];addEventListener('error',e=>__errs.push(e.message));localStorage.setItem('mi_mute','true')`)
await api('POST', S('/url'), { url: URL0 + '?r=' + Date.now() })
for (let i = 0; i < 40; i++) { if (await exec('return !!window.__miReady')) break; await sleep(500) }
out.ready = await exec('return !!window.__miReady'); out.ua = (await exec('return navigator.userAgent')).slice(0, 60); out.fitTitle = await fit()
await shot('title')
await api('POST', S('/url'), { url: URL0 + '?tut=0&intro=0&seed=5' })
for (let i = 0; i < 40; i++) { if (await exec('return !!window.__miReady')) break; await sleep(500) }
await exec(`window.__errs=[];addEventListener('error',e=>__errs.push(e.message));localStorage.setItem('mi_tut','1');localStorage.setItem('mi_intro','1')`)
await exec(`document.getElementById('bStart').click()`); await sleep(1500)
await exec('mi.dbg.speed(8)')
let n = 0, turned = 0, shotPlay = false
for (let i = 0; i < 600; i++) {
  const st = await exec(`return JSON.stringify({end:!document.getElementById('vEnd').hidden, can:!!(mi.V&&!mi.ui.busy&&!mi.ui.decided&&!mi.room.on), gap:!!mi.ui.gap, room:!!mi.room.on})`)
  const o = JSON.parse(st)
  if (o.end) break
  if (o.room) { await sleep(600); if (!shotPlay) {} await exec(`document.getElementById('bFront').click()`); continue }
  if (o.can) { if (!shotPlay) { out.fitPlay = await fit(); await shot('play'); shotPlay = true } await exec(`document.getElementById('${n % 3 === 2 ? 'bHang' : 'bOpen'}').click()`); n++ }
  else if (o.gap && turned < 2 && n >= 2) { await exec(`mi.dbg.speed(1);document.getElementById('bTurn').click()`); await sleep(900); if (turned === 0) await shot('room'); await exec(`document.getElementById('bFront').click();mi.dbg.speed(8)`); turned++ }
  await sleep(250)
}
out.visitors = n; out.turned = turned
await exec('mi.dbg.speed(1)'); await sleep(2500)
out.end = await exec(`return !document.getElementById('vEnd').hidden ? (mi.S.end + ' / ' + document.getElementById('eH').textContent) : 'not ended'`)
out.fitEnd = await fit()
await shot('end')
await exec(`document.getElementById('bAgain').click()`); await sleep(2000)
out.retry = await exec(`return document.getElementById('vEnd').hidden`)
await shot('again')
out.errs = await exec('return window.__errs')
console.log(JSON.stringify(out, null, 1))
await api('DELETE', S(''))
