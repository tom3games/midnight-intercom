// 遊び方ごとのエンディングの分布。node sim.mjs [夜の数]
// 時間の見積もり: 見ているだけで まばたき5秒・呼吸3秒・乱れ4秒で分かる。確かめる操作は 2.5秒＋CFG.checkCost。名簿を引くのに3秒。人の反応の遅れ 1.5秒
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const D = require('./data.js'); Object.assign(globalThis, D)
const L = require('./logic.js')
const N = +process.argv[2] || 300
const ACT = 2.5 + D.CFG.checkCost, LAG = 1.5, ROSTER = 3

function play(bot, seed) {
  const s = L.newNight(seed); let v, debt = 0
  while ((v = L.next(s))) {
    let t = debt + LAG; debt = 0
    const seen = new Set(), done = new Set()
    const watch = w => { t += w; if (w >= 5 && L.shows(v, 'blink')) seen.add('blink'); if (w >= 3 && L.shows(v, 'breath')) seen.add('breath'); if (w >= 4 && L.shows(v, 'glitch')) seen.add('glitch') }
    const check = c => { if (done.has(c)) return; done.add(c); t += ACT + (c === 'talk' ? ROSTER : 0); if (L.shows(v, c)) seen.add(c) }
    let act = bot.decide(v, seen, watch, check, () => t, s)
    if (t > v.patience) act = 'timeout'
    if (act === 'open' && s.inside.length >= D.CFG.cap) act = 'hang'
    L.decide(s, v, act)
    L.afterVisit(s); if (s.over) break
    if (bot.inside && s.i % bot.inside === bot.inside - 1 && s.inside.length) {   // 家の中を見に行く（次の人の時間を使う）
      debt = 5
      for (const q of s.inside.slice()) if (q.creature && Math.random() < 0.85) L.expel(s, q.uid)
    }
  }
  return { end: L.ending(s), H: L.count(s).H }
}
const left = (t, v) => v.patience - t
const BOTS = {
  推理する: { inside: 2, decide(v, seen, watch, check, t) {
    watch(5); for (const c of ['talk', 'palm', 'light', 'peep']) { if (seen.size >= 2 || left(t(), v) < ACT + 2) break; check(c) }
    return seen.size >= 2 ? 'hang' : 'open' } },
  推理する_家を見ない: { decide(v, seen, watch, check, t) {
    watch(5); for (const c of ['talk', 'palm', 'light', 'peep']) { if (seen.size >= 2 || left(t(), v) < ACT + 2) break; check(c) }
    return seen.size >= 2 ? 'hang' : 'open' } },
  ひとつでも怪しければ断る: { inside: 4, decide(v, seen, watch, check, t) {
    watch(5); for (const c of ['talk', 'palm', 'light', 'peep']) { if (seen.size >= 1 || left(t(), v) < ACT + 2) break; check(c) }
    return seen.size >= 1 ? 'hang' : 'open' } },
  全部確かめる: { inside: 4, decide(v, seen, watch, check) { watch(5); for (const c of ['talk', 'palm', 'light', 'peep']) check(c); return seen.size >= 2 ? 'hang' : 'open' } },
  見るだけ: { inside: 4, decide(v, seen, watch) { watch(6); return seen.size >= 1 ? 'hang' : 'open' } },
  通話だけ: { inside: 4, decide(v, seen, watch, check) { check('talk'); return seen.size >= 1 ? 'hang' : 'open' } },
  全部入れる: { decide: () => 'open' },
  全部断る: { decide: () => 'hang' },
  何もしない: { decide: (v, s, w) => { w(99); return 'open' } },
}
for (const [name, b] of Object.entries(BOTS)) {
  const c = {}; let h = 0
  for (let i = 1; i <= N; i++) { const r = play(b, i * 7919); c[r.end] = (c[r.end] || 0) + 1; h += r.H }
  const good = (c.perfect || 0) + (c.full || 0) + (c.enough || 0)
  console.log(name.padEnd(14, '　'), '生還', String(Math.round(good / N * 100)).padStart(3) + '%', '保護平均', (h / N).toFixed(1), JSON.stringify(c))
}
