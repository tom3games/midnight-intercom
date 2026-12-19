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
function lookAt(s, pol, rr, late) {
  const r = L.look(s, late); if (r) return true
  for (const q of s.inside.slice()) {
    let odd = q.odd || q.stain
    if (odd && rr() > SEE) odd = false
    if (pol.expelAll || (pol.sus && odd)) L.expel(s, q.uid)
  }
  return false
}
function gap(s, pol, admitted, rr) {
  const br = L.gapStart(s)
  if (pol.pre(admitted, s, br) && lookAt(s, pol, rr)) return 'dead'
  const ev = L.eat(s)
  const heard = ev.length > 0 || rr() < 0.15   // 食べる音と、ただの物音
  if (pol.post && pol.post(heard, s, br, admitted) && lookAt(s, pol, rr, true)) return 'dead'
  return ev.length
}
let TIME = []
function play(bot, seed, pol = TURN.振り返らない) {
  const s = L.newNight(seed); let v, sec = 35 + 25, looks = 0   // ひとりごと35秒・停電の山場25秒
  const rr = L.rng(seed ^ 0x5bd1e995)
  while ((v = L.next(s))) {
    let t = bot.lag || LAG, roster = false
    const seen = new Set(), known = new Set(), done = new Set()
    const sign = k => { if (L.shows(v, k) && Math.random() >= (bot.miss || 0)) { seen.add(k); if (L.reason(v, k) === 'seen') known.add(k) } }
    const api = {
      watch(w) { t += w; if (w >= 3) { sign('eyes'); sign('pale') } if (w >= 4 && v.glitch) seen.add('glitch') },
      check(c) { if (done.has(c)) return; done.add(c); t += ACT + (c === 'talk' ? (bot.roster || ROSTER) : 0)
        if (c === 'palm') { sign('palm'); sign('nails') } else sign(c) },
      chat(k) { if (done.has(k)) return; done.add(k); t += CHATT; const i = L.TOPICS.indexOf(k)
        if (v.chatOdd[i]) sign('talk')
        for (const g of L.SIGNS) { const w = L.reason(v, g); if (w && w.topic === k) known.add(g) } },
      left: () => v.patience - t, seen, known,
      bad: () => [...seen].filter(k => k !== 'glitch' && !known.has(k)).length,
    }
    let act = bot.decide(v, api)
    if (t > v.patience) act = 'timeout'
    if (act === 'open' && s.inside.length >= D.CFG.cap) act = 'hang'
    L.decide(s, v, act)
    if (s.rage != null) break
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
  息が無い時だけ始めに見る: { pre: (a, s, br) => !br, sus: true },
  息が止んでから見る: { pre: () => false, post: (h, s, br) => br || h, sus: true },
  息を聞き分ける: { pre: (a, s, br) => !br, post: (h, s, br) => br || h, sus: true },
  見たら全員追い出す: { pre: a => a, expelAll: true },
}
// 推理: 見る→手→明かり→名前と住所→雑談で理由を探す（時間が残る間）。理由の付かない兆候が th 個以上で断る
const think = (th, o = {}) => Object.assign({ decide(v, a) {
  if (v.rev) return 'hang'   // 断ったのに戻ってきた顔は入れない（ひとりごとで教える）
  a.watch(4)
  for (const c of ['palm', 'light', 'talk']) { if (a.left() < ACT + 6) break; a.check(c) }
  for (const k of ['what', 'family', 'job']) { if (!a.bad() || a.left() < CHATT + 3) break; a.chat(k) }
  return a.bad() >= th ? 'hang' : 'open' } }, o)
const BOTS = {
  推理_理由の無い兆候2つで断る: think(2),
  推理_理由の無い兆候1つで断る: think(1),
  人の速さ_見落とし有り_1つで断る: think(1, { lag: 4, roster: 6, miss: 0.2 }),
  人の速さ_見落とし有り_2つで断る: think(2, { lag: 4, roster: 6, miss: 0.2 }),
  兆候が1つでもあれば断る: { decide(v, a) { a.watch(4); a.check('palm'); a.check('light'); a.check('talk'); return [...a.seen].filter(k => k !== 'glitch').length ? 'hang' : 'open' } },
  当てずっぽう: { decide: () => Math.random() < 0.5 ? 'hang' : 'open' },
  全部入れる: { decide: () => 'open' },
  全部断る: { decide: () => 'hang' },
  何もしない: { decide: (v, a) => { a.watch(99); return 'open' } },
}
function run(name, b, pol) {
  const c = {}; let h = 0, ea = 0, exH = 0, exC = 0
  for (let i = 1; i <= N; i++) { const r = play(b, i * 7919, pol); c[r.end] = (c[r.end] || 0) + 1; h += r.H; ea += r.eaten; exH += r.exH; exC += r.exC }
  const good = (c.perfect || 0) + (c.full || 0) + (c.enough || 0)
  console.log(name.padEnd(18, '　'), '生還', String(Math.round(good / N * 100)).padStart(3) + '%', '襲われ', String(Math.round((c.behind || 0) / N * 100)).padStart(3) + '%', '逆上', String(Math.round((c.rage || 0) / N * 100)).padStart(3) + '%', '保護', (h / N).toFixed(1), '食べられ', (ea / N).toFixed(2), '追出H/C', (exH / N).toFixed(2) + '/' + (exC / N).toFixed(2), JSON.stringify(c))
}
console.log('--- 玄関の見分け方（振り返らない）')
for (const [name, b] of Object.entries(BOTS)) run(name, b, TURN.振り返らない)
TIME = []
for (const door of ['人の速さ_見落とし有り_1つで断る', '推理_理由の無い兆候1つで断る']) {
  console.log('--- 振り返り方（玄関は ' + door + '）')
  for (const [name, pol] of Object.entries(TURN)) run(name, BOTS[door], pol)
  TIME.sort((a, b) => a - b)
  console.log('1夜の長さ（分）中央', (TIME[TIME.length >> 1] / 60).toFixed(1), '10%', (TIME[TIME.length / 10 | 0] / 60).toFixed(1), '90%', (TIME[TIME.length * 0.9 | 0] / 60).toFixed(1), '（襲われた夜を除く）')
  TIME = []
}
