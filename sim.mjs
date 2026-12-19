// 遊び方ごとのエンディングの分布。node sim.mjs [夜の数]
// 時間の見積もり: 見ているだけで まばたき5秒・呼吸3秒・乱れ4秒で分かる。確かめる操作は 2.5秒＋CFG.checkCost。名簿を引くのに3秒。雑談1回は 2.2秒＋CFG.chatCost。人の反応の遅れ 1.5秒
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const D = require('./data.js'); Object.assign(globalThis, D)
const L = require('./logic.js')
const N = +process.argv[2] || 400
const ACT = 2.5 + D.CFG.checkCost, LAG = 1.5, ROSTER = 3, CHATT = 2.2 + D.CFG.chatCost

// 振り返りの方針。pre: 待ち時間の始め（食べる前）に振り返るか。post: 物音を聞いた後に振り返るか。sus: 怪しい人を追い出すか
const SEE = 0.8   // 変な所に人が気づく確率
function lookAt(s, pol, rr) {
  const r = L.look(s); if (r) return true
  for (const q of s.inside.slice()) {
    let odd = q.odd || q.stain
    if (odd && rr() > SEE) odd = false
    if (pol.expelAll || (pol.sus && odd)) L.expel(s, q.uid)
  }
  return false
}
function gap(s, pol, admitted, rr) {
  L.gapStart(s)
  if (pol.pre(admitted, s) && lookAt(s, pol, rr)) return 'dead'
  const ev = L.eat(s)
  const heard = ev.length > 0 || rr() < 0.15   // 食べる音と、ただの物音
  if (pol.post && pol.post(heard, s) && lookAt(s, pol, rr)) return 'dead'
  return ev.length
}
let TIME = []
function play(bot, seed, pol = TURN.振り返らない) {
  const s = L.newNight(seed); let v, sec = 35 + 25, looks = 0   // ひとりごと35秒・停電の山場25秒
  const rr = L.rng(seed ^ 0x5bd1e995)
  while ((v = L.next(s))) {
    let t = LAG
    const seen = new Set(), done = new Set(); let chats = 0
    const watch = w => { t += w; if (w >= 5 && L.shows(v, 'blink')) seen.add('blink'); if (w >= 3 && L.shows(v, 'breath')) seen.add('breath'); if (w >= 4 && L.shows(v, 'glitch')) seen.add('glitch') }
    const check = c => { if (done.has(c)) return; done.add(c); t += ACT + (c === 'talk' ? ROSTER : 0); if (L.shows(v, c)) seen.add(c) }
    const chat = () => { if (chats >= 4) return; t += CHATT; if (v.chatOdd[chats]) seen.add('chat'); chats++ }
    let act = bot.decide(v, seen, watch, check, () => t, chat)
    if (t > v.patience) act = 'timeout'
    if (act === 'open' && s.inside.length >= D.CFG.cap) act = 'hang'
    L.decide(s, v, act)
    sec += Math.min(t, v.patience) + 4 + (D.CFG.gap[0] + D.CFG.gap[1]) / 2
    if (gap(s, pol, act === 'open', rr) === 'dead') break
  }
  if (s.dead == null) TIME.push(sec)
  const e = L.ending(s)
  return { end: e, H: L.count(s).H, Cin: L.count(s).C, eaten: s.eaten.length, exH: s.expelled.filter(q => !q.creature).length, exC: s.expelled.filter(q => q.creature).length }
}
const TURN = {
  振り返らない: { pre: () => false },
  毎回振り返る_追い出さない: { pre: () => true },
  毎回振り返る_変なら追い出す: { pre: () => true, sus: true },
  毎回振り返る_物音でも: { pre: () => true, post: h => h, sus: true },
  入れた直後だけ_変なら追い出す: { pre: a => a, sus: true },
  物音の後だけ_変なら追い出す: { pre: () => false, post: h => h, sus: true },
  入れた直後と物音の後: { pre: a => a, post: h => h, sus: true },
  見たら全員追い出す: { pre: a => a, expelAll: true },
}
const left = (t, v) => v.patience - t
const ACTS = ['talk', 'palm', 'light', 'peep']
const sleuth = (need, nchat) => (v, seen, watch, check, t, chat) => {
  if (v.rev) return 'hang'   // 断ったのに戻ってきた顔は入れない（独り言で教える）
  watch(5)
  for (let k = 0; k < nchat; k++) if (left(t(), v) > CHATSAFE) chat()
  for (const c of ACTS) { if (seen.size >= need || left(t(), v) < ACT + 2) break; check(c) }
  return seen.size >= need ? 'hang' : 'open' }
const CHATSAFE = 14
// 人の速さ・見落とし: 見えた手がかりの25%を見落とし、反応も遅い（情報を全部知っている bot を人の基準にしない）
const human = (need, nchat) => (v, seen, watch, check, t, chat) => {
  if (v.rev) return 'hang'
  const hid = new Set(); const add = seen.add.bind(seen)
  const known = new Set()
  seen.add = k => { if (!known.has(k)) { known.add(k); if (Math.random() < 0.25) hid.add(k) } if (!hid.has(k)) add(k); return seen }
  watch(5); watch(3)
  for (let k = 0; k < nchat; k++) if (left(t(), v) > CHATSAFE) chat()
  for (const c of ACTS) { if (seen.size >= need || left(t(), v) < ACT + 4) break; check(c) }
  return seen.size >= need ? 'hang' : 'open' }
const BOTS = {
  推理する_雑談2回: { decide: sleuth(2, 2) },
  推理する_雑談なし: { decide: sleuth(2, 0) },
  推理する_雑談4回: { decide: sleuth(2, 4) },
  人の速さ_見落とし有り_雑談2回: { decide: human(2, 2) },
  人の速さ_見落とし有り_雑談なし: { decide: human(2, 0) },
  ひとつでも怪しければ断る: { decide: sleuth(1, 2) },
  雑談だけ_変が1つで断る: { decide(v, seen, watch, check, t, chat) { for (let k = 0; k < 4; k++) chat(); return seen.has('chat') ? 'hang' : 'open' } },
  見るだけ: { decide(v, seen, watch) { watch(6); return seen.size >= 1 ? 'hang' : 'open' } },
  通話だけ: { decide(v, seen, watch, check) { check('talk'); return seen.size >= 1 ? 'hang' : 'open' } },
  半分に断る: { decide: (v, s, w) => (v.uid % 2 ? 'hang' : 'open') },
  全部入れる: { decide: () => 'open' },
  全部断る: { decide: () => 'hang' },
  何もしない: { decide: (v, s, w) => { w(99); return 'open' } },
}
function run(name, b, pol) {
  const c = {}; let h = 0, ea = 0, exH = 0, exC = 0
  for (let i = 1; i <= N; i++) { const r = play(b, i * 7919, pol); c[r.end] = (c[r.end] || 0) + 1; h += r.H; ea += r.eaten; exH += r.exH; exC += r.exC }
  const good = (c.perfect || 0) + (c.full || 0) + (c.enough || 0)
  console.log(name.padEnd(18, '　'), '生還', String(Math.round(good / N * 100)).padStart(3) + '%', '襲われ', String(Math.round((c.behind || 0) / N * 100)).padStart(3) + '%', '保護', (h / N).toFixed(1), '食べられ', (ea / N).toFixed(2), '追出H/C', (exH / N).toFixed(2) + '/' + (exC / N).toFixed(2), JSON.stringify(c))
}
console.log('--- 玄関の見分け方（振り返らない）')
for (const [name, b] of Object.entries(BOTS)) run(name, b, TURN.振り返らない)
TIME = []
for (const door of ['人の速さ_見落とし有り_雑談2回', '推理する_雑談2回']) {
  console.log('--- 振り返り方（玄関は ' + door + '）')
  for (const [name, pol] of Object.entries(TURN)) run(name, BOTS[door], pol)
  TIME.sort((a, b) => a - b)
  console.log('1夜の長さ（分）中央', (TIME[TIME.length >> 1] / 60).toFixed(1), '10%', (TIME[TIME.length / 10 | 0] / 60).toFixed(1), '90%', (TIME[TIME.length * 0.9 | 0] / 60).toFixed(1), '（襲われた夜を除く）')
  TIME = []
}
