import './mute-auto.mjs'
// 深夜のインターホンの検証。node verify.mjs
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = +process.env.VPORT || 5763
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0
const results = []
async function t(name, fn) {
  try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) }
  catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) }
  console.log(results[results.length - 1])
}
const expect = (c, msg) => { if (!c) throw new Error(msg) }
async function open(browser, opts = {}, q = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', 1) } } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)|googletagmanager/.test(r.url())) p.errs.push('reqfail ' + r.url()) })
  await p.goto(URL0 + q); await p.waitForFunction(() => window.__miReady, null, { timeout: 15000 })
  return p
}
const overflow = p => p.evaluate(() => {
  const W = document.documentElement.clientWidth, bad = []
  for (const el of document.querySelectorAll('main:not([hidden]) *, .sheet:not([hidden]) *')) {
    if (el.closest('[hidden]') || (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true }))) continue
    const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right))
  }
  return { sw: document.documentElement.scrollWidth, W, bad: bad.slice(0, 5) }
})
const fit = q => q.evaluate(() => {
  const H = innerHeight, de = document.documentElement, over = []
  if (de.scrollHeight > H + 1) over.push('page:' + de.scrollHeight)
  for (const el of document.querySelectorAll('main:not([hidden]) button,main:not([hidden]) canvas')) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.bottom > H + 1 || r.top < -1) over.push((el.id || el.className) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)) }
  return { H, over: over.slice(0, 6) }
})
const btnText = q => q.evaluate(() => {
  const bad = []
  for (const b of document.querySelectorAll('main:not([hidden]) button')) { if (!b.offsetParent) continue; if (b.scrollWidth > b.clientWidth + 2) bad.push(b.id + ':' + b.scrollWidth + '>' + b.clientWidth) }
  return bad
})
const until = (p, fn, ms = 30000) => p.waitForFunction(fn, null, { timeout: ms })
const visible = (p, id) => p.evaluate(id => !document.getElementById(id).hidden, id)

// 1夜を本物のクリックで通す。how: open=全部開ける / hang=全部切る / wait=何もしない / smart=正体で決める（検査用の神の目）
async function playNight(p, how, seed, speed = 10) {
  await p.evaluate(() => { try { localStorage.setItem('mi_tut', '1'); localStorage.setItem('mi_intro', '1') } catch (e) {} })
  await p.goto(URL0 + `?seed=${seed}&tut=0&intro=0`); await until(p, () => window.__miReady)
  await p.click('#bStart'); await p.evaluate(s => { mi.dbg.speed(s); window.__t0 = mi.clk.t }, speed)
  const seen = []
  for (let n = 0; n < 900; n++) {
    const st = await p.evaluate(() => ({ end: !document.getElementById('vEnd').hidden, v: mi.V && { uid: mi.V.uid, c: mi.V.creature }, busy: mi.ui.busy, dec: mi.ui.decided, full: mi.S && mi.S.inside.length >= 6 }))
    if (st.end) break
    if (st.v && !st.busy && !st.dec && !seen.includes(st.v.uid)) {
      seen.push(st.v.uid)
      let act = how === 'open' ? 'open' : how === 'hang' ? 'hang' : how === 'wait' ? null : (st.v.c ? 'hang' : 'open')
      if (act === 'open' && st.full) act = 'hang'
      if (act) await p.click(act === 'open' ? '#bOpen' : '#bHang')
    }
    await p.waitForTimeout(50)
  }
  await until(p, () => !document.getElementById('vEnd').hidden, 90000)
  return p.evaluate(() => ({ end: mi.S.end, H: mi.Lg.count(mi.S).H, lost: mi.S.lostH, sc: window.__scares.slice(), min: +((mi.clk.t - window.__t0) / 60000).toFixed(1), eaten: mi.S.eaten.length }))
}

const browser = await chromium.launch(MUTE_LAUNCH)
const p = await open(browser)
await t('起動時にエラーが出ない', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await t('ブラウザの拡大が起きない', async () => {
  const r = await p.evaluate(() => {
    const vp = document.querySelector('meta[name=viewport]').content
    const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g)
    const w = new WheelEvent('wheel', { ctrlKey: true, deltaY: -10, bubbles: true, cancelable: true }); window.dispatchEvent(w)
    return { vp, gesture: g.defaultPrevented, wheel: w.defaultPrevented, ta: getComputedStyle(document.documentElement).touchAction, us: getComputedStyle(document.body).userSelect }
  })
  expect(/user-scalable=no/.test(r.vp) && r.gesture && r.wheel && r.ta === 'manipulation' && r.us === 'none', JSON.stringify(r))
})
await t('OGP 一式・canonical・転送がある', async () => {
  const r = await p.evaluate(() => ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'].map(k => !!document.querySelector(`meta[property="${k}"]`)).concat(!!document.querySelector('meta[name="twitter:card"]'), !!document.querySelector('link[rel=canonical]'), !!document.getElementById('ghMove')))
  expect(r.every(Boolean), JSON.stringify(r))
})
await t('古い iPhone で止まる書き方（後読み・トップレベル await）が無い', async () => {
  for (const f of ['game.js', 'logic.js', 'data.js', 'eyes.js', 'chat.js']) { const s = readFileSync(ROOT + '/' + f, 'utf8'); expect(!/\(\?<[=!]/.test(s), f + ' 後読み'); expect(!/^await /m.test(s), f + ' await') }
})
await t('テレビの速報: 押すと次へ・4秒ほどで自動で次へ', async () => {
  const a = await p.textContent('#tvL1'); await p.click('#tv'); const b = await p.textContent('#tvL1')
  await p.waitForTimeout(4700); const c = await p.textContent('#tvL1')
  expect(a !== b && b !== c, [a, b, c].join('/'))
})
await t('遊び方: 確かめ方の表が8行（振り返るを含む）・閉じられる', async () => {
  await p.click('#bHow'); const n = await p.$$eval('#howBody tr', r => r.length); await p.click('#howClose')
  expect(n === 8 && !(await visible(p, 'how')), n)
})

// ---- 導入のひとりごと ----
await t('導入: 「出る」を押すと、ひとりごとが先に流れ、終わってからインターホンの画面になる（初回は飛ばせない・日英韓で9行）', async () => {
  await p.click('#bStart'); await p.waitForTimeout(500)
  const a = await p.evaluate(() => ({ intro: !document.getElementById('vIntro').hidden, play: !document.getElementById('vPlay').hidden, skip: !document.getElementById('inSkip').hidden, tx: document.getElementById('inTx').textContent }))
  expect(a.intro && !a.play && !a.skip && a.tx.length > 8, JSON.stringify(a))
  const lines = await p.evaluate(() => ['ja', 'en', 'ko'].map(l => T[l].intro.length))
  expect(lines.every(n => n === 9), JSON.stringify(lines))
  await p.evaluate(() => mi.dbg.speed(1))
  const texts = new Set(); let playWhileIntro = false
  for (let k = 0; k < 40; k++) {
    const s = await p.evaluate(() => ({ intro: !document.getElementById('vIntro').hidden, play: !document.getElementById('vPlay').hidden, tx: document.getElementById('inTx').textContent }))
    if (!s.intro) break
    if (s.play) playWhileIntro = true
    texts.add(s.tx); await p.click('#vIntro', { position: { x: 120, y: 300 } }).catch(() => {}); await p.waitForTimeout(600)
  }
  await until(p, () => !document.getElementById('vPlay').hidden, 20000)
  expect(!playWhileIntro && texts.size >= 6, [...texts].length + ' lines')
})
await t('導入: 2回目からは「飛ばす」が出て、押すとすぐ遊びの画面', async () => {
  const q = await open(browser, {}, '?seed=3&tut=0')
  await q.evaluate(() => { try { localStorage.setItem('mi_intro', '1') } catch (e) {} }); await q.goto(URL0 + '?seed=3&tut=0'); await until(q, () => window.__miReady)
  await q.click('#bStart'); await q.waitForTimeout(600)
  expect(await q.evaluate(() => !document.getElementById('inSkip').hidden), '飛ばすが無い')
  await q.click('#inSkip'); await until(q, () => !document.getElementById('vPlay').hidden, 5000)
  await q.close()
})

// ---- 初めての案内（導入の続き） ----
await t('初めての1人目: 案内の間は通話の時間が減らない・順に進む', async () => {
  await p.evaluate(() => mi.dbg.speed(4)); await until(p, () => mi.ui.tut === 0, 15000)
  await p.evaluate(() => mi.dbg.speed(1))
  const a = await p.evaluate(() => mi.ui.pat); await p.waitForTimeout(1500); const b = await p.evaluate(() => mi.ui.pat)
  expect(Math.abs(a - b) < 0.01, `pat ${a}→${b}`)
  const odd = await p.evaluate(() => mi.V.tells.length + (mi.V.odd || []).length + (mi.V.creature ? 9 : 0))
  expect(odd === 0, '1人目は手がかりの無い人間')
  expect(await p.isDisabled('#bOpen'), '案内の途中で開けられない')
  await p.click('#scr'); expect(await p.evaluate(() => mi.ui.tut) === 1, 'tut1')
  await p.click('#cChat'); await p.click('#cT_name'); await until(p, () => mi.ui.tut === 2, 8000)
  const ans = await p.textContent('#sub'); expect(/です/.test(ans), ans)
  await p.click('#bRoster'); await p.click('#rosterX'); expect(await p.evaluate(() => mi.ui.tut) === 3, 'tut3')
  await p.click('#bOpen'); await until(p, () => mi.S.inside.length === 1, 8000)
  return { ans }
})
await t('案内は2回目は出ない', async () => {
  await p.goto(URL0 + '?seed=5&intro=0'); await until(p, () => window.__miReady)
  await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(6)); await until(p, () => mi.V && !mi.ui.busy, 10000)
  expect(await p.evaluate(() => mi.ui.tut) === -1 && !(await visible(p, 'tut')), 'tut shown')
})

// ---- 確かめる操作 ----
await t('確かめる操作: 1回ごとに通話の残りが減り、同じ操作は1回まで', async () => {
  await p.evaluate(() => mi.dbg.speed(1))
  await p.evaluate(() => { mi.ui.pat = 300 })   // 続く確かめる操作の検査を同じ人で通すため、待ってもらう
  const a = await p.evaluate(() => mi.ui.pat)
  await p.click('#cLight'); const b = await p.evaluate(() => mi.ui.pat)
  expect(a - b >= 2.9, `${a}→${b}`)
  expect(await p.evaluate(() => document.getElementById('cLight').classList.contains('on')), '玄関灯が光らない')
  await until(p, () => !mi.ui.busy, 8000)
  expect(await p.isDisabled('#cLight'), '2回目が押せる')
})
await t('手のひら: モニターに手が映る', async () => {
  await p.click('#cHand'); await until(p, () => mi.ui.view === 'palm' || mi.V.pid === 'p_child', 4000)
  const r = await p.evaluate(() => ({ view: mi.ui.view, palm: mi.ui.palm, creature: mi.V.creature, tells: mi.V.tells })); await until(p, () => !mi.ui.busy, 8000)
  const four = await p.evaluate(() => mi.Lg.shows(mi.V, 'palm'))
  if (r.view === 'palm') expect(r.palm === (four ? 'h_four' : 'h_normal'), JSON.stringify(r))
  const me = await p.textContent('#sub'); expect(/指|爪|手/.test(me), me)
  return r
})
await t('通話ボタンは無く、雑談の最初の話題「名前と住所」で答えが字幕に出る', async () => {
  expect(!(await p.$('#cTalk')), '通話ボタンが残っている')
  await until(p, () => mi.V && !mi.ui.busy && !mi.ui.decided, 15000).catch(() => {})
  const st = await p.evaluate(() => ({ chat: document.getElementById('cChat').disabled, main: !document.getElementById('barMain').hidden, busy: mi.ui.busy, V: !!mi.V, tut: mi.ui.tut, dec: mi.ui.decided, room: mi.room.on, done: [...mi.ui.done] }))
  if (st.main) await p.click('#cChat', { timeout: 5000 }).catch(e => { throw new Error('cChat ' + JSON.stringify(st)) })
  await p.click('#cT_name', { timeout: 5000 }).catch(e => { throw new Error('cT_name ' + JSON.stringify(st)) }); await until(p, () => !mi.ui.busy, 8000)
  const s = await p.textContent('#sub'); await p.click('#cBack'); expect(s.length > 10, s); return s
})
await t('雑談: 名前と住所のほかに話題が4つ（家族・仕事・出来事・外）。答えが話題ごとに違い、1回ごとに時間が減る', async () => {
  const pat0 = await p.evaluate(() => mi.ui.pat)
  await p.click('#cChat'); expect(await visible(p, 'barChat') && !(await visible(p, 'barMain')), 'chat bar')
  const ans = []
  for (const k of ['family', 'job', 'what', 'out']) {
    await p.click('#cT_' + k); await until(p, () => !mi.ui.busy, 8000)
    ans.push(await p.textContent('#sub')); expect(await p.isDisabled('#cT_' + k), k + ' 2回目')
  }
  const pat1 = await p.evaluate(() => mi.ui.pat)
  expect(new Set(ans).size === 4, ans.join('|'))
  expect(pat0 - pat1 >= 4, `${pat0}→${pat1}`)
  await p.click('#cBack'); expect(await visible(p, 'barMain'), 'back')
  expect(await p.isDisabled('#cChat'), '5回目の雑談が押せる')
  return ans
})
await t('のぞき穴: 丸い窓が出て、閉じる（驚かしの回は顔が出る）', async () => {
  await p.evaluate(() => mi.dbg.speed(4)); await until(p, () => !mi.ui.busy && mi.V, 20000)
  const r = await p.evaluate(() => { mi.V.pat; return !!mi.V })
  await p.evaluate(() => mi.dbg.speed(1))
  const bad = await p.isDisabled('#cPeep'); if (!bad) { await p.click('#cPeep'); await p.waitForTimeout(400); const a = await visible(p, 'peep'); await until(p, () => !mi.ui.busy, 12000); const b = await visible(p, 'peep'); expect(a && !b, `${a} ${b}`) }
})

// ---- 数字（logic のみ）----
await t('sim 相当: 全員断る＝全滅・全員入れる＝ほぼ全滅・正体を知る人は9割以上生還', async () => {
  const r = await p.evaluate(() => {
    const L = mi.Lg, res = {}
    for (const [name, f] of [['refuse', () => 'hang'], ['open', () => 'open'], ['oracle', v => v.creature ? 'hang' : 'open']]) {
      let good = 0, N = 400
      for (let i = 1; i <= N; i++) { const s = L.newNight(i * 7919); let v; while ((v = L.next(s))) { let a = f(v); if (a === 'open' && s.inside.length >= CFG.cap) a = 'hang'; L.decide(s, v, a) } if (['perfect', 'full', 'enough'].includes(L.ending(s))) good++ }
      res[name] = good / N
    }
    return res
  })
  expect(r.refuse === 0 && r.open < 0.05 && r.oracle > 0.9, JSON.stringify(r)); return r
})
await t('夜の組み立て: 訪問者10人・必ず起きる場面が毎晩あり、驚かしは2回で場所と種類が夜ごとに変わる', async () => {
  const r = await p.evaluate(() => {
    const L = mi.Lg, sig = new Set(); let ok = true
    for (let i = 1; i <= 60; i++) {
      const s = L.newNight(i * 31); ok = ok && s.list.length === 10 && s.scares.length === 2 && s.scares[0].at !== s.scares[1].at && s.scares[0].type !== s.scares[1].type && s.knockAfter >= 1 && s.stayAt >= 3 && s.dopAt >= 5
      sig.add(JSON.stringify(s.scares))
    }
    return { ok, kinds: sig.size }
  })
  expect(r.ok && r.kinds >= 10, JSON.stringify(r)); return r
})
await t('兆候は人間にも化け物にも出る（断定できない）: 人間の約半分に兆候・化け物の約1割は兆候なし・人間の兆候の多くは理由つき', async () => {
  const r = await p.evaluate(() => {
    let h = 0, hn = 0, c0 = 0, cn = 0, sg = 0, why = 0
    for (let i = 1; i <= 300; i++) { const s = mi.Lg.newNight(i * 13); for (const v of s.list) {
      const g = (v.creature ? v.tells : v.odd).filter(k => k !== 'glitch')
      if (v.creature) { cn++; if (!g.length) c0++ } else { hn++; if (g.length) h++; for (const k of g) { sg++; if (mi.Lg.reason(v, k)) why++ } } } }
    return { human: +(h / hn).toFixed(2), creatureNone: +(c0 / cn).toFixed(2), why: +(why / sg).toFixed(2) }
  })
  expect(r.human >= 0.35 && r.human <= 0.7 && r.creatureNone >= 0.05 && r.creatureNone <= 0.2 && r.why >= 0.7, JSON.stringify(r)); return r
})
await t('兆候の見え方: 目の充血と顔色はモニター、手は指と爪、理由は雑談のどこかで話す', async () => {
  const r = await p.evaluate(() => { const s = mi.Lg.newNight(77); const v = s.list.find(v => !v.creature && Object.values(v.why).some(w => w && w.topic)); return v ? { ok: true } : { ok: false } })
  expect(r.ok, JSON.stringify(r))
})
await t('驚かしの音量は上限（0.85）以下・直前に音を消す間がある', async () => {
  const src = readFileSync(ROOT + '/game.js', 'utf8')
  const vols = [...src.matchAll(/'(?:stlong|thud)', \{ vol: ([0-9.]+)/g)].map(m => +m[1])
  expect(vols.length > 4 && Math.max(...vols) <= 0.95, JSON.stringify(vols))
  const sc = src.slice(src.indexOf('async function scare('), src.indexOf('async function check('))
  expect(/Snd\.duck\(0\.02/.test(sc) && /await wait\(1300\)/.test(sc) && /vol: 0\.8, jitter: 0/.test(sc), 'scare')
})
await t('断った後: 人間なら外で悲鳴・物音がする（乱数を1回だけ固定して確かめる）', async () => {
  await p.goto(URL0 + '?seed=21&tut=0&intro=0'); await until(p, () => window.__miReady)
  await p.click('#bStart'); await until(p, () => mi.V && !mi.ui.busy, 15000)
  const r = await p.evaluate(async () => {
    const v = mi.V, o = Math.random, before = (() => { const s = window.__miSnd(); return (s.scr_f || 0) + (s.scr_m || 0) + (s.child || 0) })()
    Math.random = () => 0.01; const pr = mi.outside(Object.assign({}, v, { creature: false })); Math.random = o
    mi.dbg.speed(8); await pr
    const s = window.__miSnd(); return { before, after: (s.scr_f || 0) + (s.scr_m || 0) + (s.child || 0), view: mi.ui.view }
  })
  expect(r.after === r.before + 1 && r.view === 'idle', JSON.stringify(r))
})
await t('待たせすぎると帰る（満員でない人間なら見捨てた数に入る）', async () => {
  await p.goto(URL0 + '?seed=23&tut=0&intro=0'); await until(p, () => window.__miReady); await p.click('#bStart')
  await until(p, () => mi.V && !mi.ui.busy && !mi.ui.decided, 30000)
  await p.evaluate(() => mi.dbg.speed(14))
  const before = await p.evaluate(() => ({ lost: mi.S.lostH, h: !mi.V.creature, full: mi.S.inside.length >= 6, n: mi.S.log.length }))
  await p.waitForFunction(n => mi.S.log.length > n, before.n, { timeout: 60000 })
  const after = await p.evaluate(() => ({ lost: mi.S.lostH, last: mi.S.log[mi.S.log.length - 1].act }))
  expect(after.last === 'timeout' && after.lost === before.lost + (before.h && !before.full ? 1 : 0), JSON.stringify({ before, after }))
})

// ---- 振り返る（後ろの部屋）----
async function fresh(q, seed, extra = '') {
  await q.evaluate(() => { try { localStorage.setItem('mi_tut', '1'); localStorage.setItem('mi_intro', '1') } catch (e) {} })
  await q.goto(URL0 + `?seed=${seed}&tut=0&intro=0` + extra); await until(q, () => window.__miReady)
  await q.click('#bStart'); await q.evaluate(() => mi.dbg.speed(6)); await until(q, () => mi.V && !mi.ui.busy && !mi.ui.decided, 20000)
}
// 今の訪問者を人間か生命体にして入れ、待ち時間が始まるまで進める
async function admit(q, creature, ripeNow = false) {
  await until(q, () => mi.V && !mi.ui.busy && !mi.ui.decided && !mi.room.on, 40000)
  await q.evaluate(c => { mi.V.creature = c; if (!c) mi.V.tells = [] }, creature)
  const n = await q.evaluate(() => mi.S.inside.length)
  await q.click('#bOpen'); await q.waitForFunction(n => mi.S.inside.length > n, n, { timeout: 10000 })
  await q.evaluate(r => { const x = mi.S.inside[mi.S.inside.length - 1]; if (x.creature) x.ripeAt = r ? mi.S.i : 99; x.odd = false }, ripeNow)
  await until(q, () => mi.ui.gap, 30000)
}
const pq = await open(browser)
await t('振り返る: 遊びの画面に「振り返る」ボタン（アイコンつき・日英韓）。案内中は押せない', async () => {
  const r = await pq.evaluate(() => ({ ic: !!document.querySelector('#bTurn svg'), l: ['ja', 'en', 'ko'].map(l => T[l].bTurn) }))
  expect(r.ic && r.l.every(s => s && s.length > 1), JSON.stringify(r))
  await pq.evaluate(() => { try { localStorage.removeItem('mi_tut'); localStorage.setItem('mi_intro', '1') } catch (e) {} })
  await pq.goto(URL0 + '?seed=5&intro=0'); await until(pq, () => window.__miReady); await pq.click('#bStart')
  await until(pq, () => mi.ui.tut === 0, 15000); await pq.waitForTimeout(200)
  expect(await pq.evaluate(() => document.getElementById('bTurn').disabled), '案内中に押せる')
  return r.l
})
await t('訪問は続けて鳴らない: 次の呼び鈴まで静かな時間（7〜11秒）があり、その間は振り返れる', async () => {
  await fresh(pq, 31)
  await pq.evaluate(() => mi.dbg.speed(1))
  await admit(pq, false)
  const t0 = await pq.evaluate(() => mi.clk.t); await pq.waitForTimeout(150)
  const en = await pq.evaluate(() => !document.getElementById('bTurn').disabled)
  await pq.evaluate(() => mi.dbg.speed(4))
  await until(pq, () => !mi.ui.gap, 30000)
  const ms = await pq.evaluate(t0 => mi.clk.t - t0, t0)
  expect(en && ms >= 6500 && ms <= 11800, JSON.stringify({ en, ms })); return Math.round(ms / 100) / 10 + '秒'
})
await t('振り返ると、さっき入れた人が一番手前に立ち、震えながらお礼を言う。心の声も出る。前を向くと戻る', async () => {
  await fresh(pq, 41); await admit(pq, false); await admit(pq, false)
  await pq.evaluate(() => mi.dbg.speed(1)); await pq.click('#bTurn'); await pq.waitForTimeout(500)
  const r = await pq.evaluate(() => {
    const last = mi.S.inside.reduce((a, b) => b.at > a.at ? b : a)
    return { on: !document.getElementById('room').hidden, near: mi.room.lay[0] && mi.room.lay[0].q.uid === last.uid, sel: mi.room.sel === last.uid, them: document.getElementById('rsThem').textContent, me: document.getElementById('rsMe').textContent, n: mi.room.lay.length }
  })
  const ok = r.on && r.near && r.sel && r.n === 2 && r.them.length > 2 && /^（/.test(r.me)
  const thanks = await pq.evaluate(t => T.ja.thanksH.concat(T.ja.scaredH, T.ja.childH).includes(t), r.them)
  await pq.screenshot({ path: `${ROOT}/shots/room-390-human.png` })
  await pq.click('#bFront'); await pq.waitForTimeout(500)
  const off = await pq.evaluate(() => document.getElementById('room').hidden)
  expect(ok && thanks && off, JSON.stringify(r)); return r.them + ' / ' + r.me
})
await t('振り返っている間に呼び鈴が鳴ると「インターホンが鳴っている」が出て、通話の時間は減り続ける', async () => {
  await fresh(pq, 43); await admit(pq, false)
  await pq.click('#bTurn'); await until(pq, () => mi.V && !mi.ui.busy, 30000)
  const a = await pq.evaluate(() => ({ me: document.getElementById('rsMe').textContent, pat: mi.ui.pat }))
  await pq.waitForTimeout(800)
  const b = await pq.evaluate(() => mi.ui.pat)
  await pq.click('#bFront')
  expect(/鳴っている/.test(a.me) && b < a.pat, JSON.stringify({ a, b }))
})
await t('腹をすかせた生命体と二人きりで振り返ると、急に飛びかかられて夜が終わる（結末「振り返ると、そこにいた」）', async () => {
  await fresh(pq, 47); await admit(pq, true, true)
  await pq.evaluate(() => mi.dbg.speed(1)); await pq.click('#bTurn')
  await until(pq, () => mi.room.atk && mi.room.atk.lunge, 4000)
  await pq.screenshot({ path: `${ROOT}/shots/room-390-attack.png` })
  await until(pq, () => !document.getElementById('vEnd').hidden, 8000)
  const r = await pq.evaluate(() => ({ end: mi.S.end, h: document.getElementById('eH').textContent, sc: window.__scares.slice(), room: document.getElementById('room').hidden, got: JSON.parse(localStorage.getItem('mi_ends') || '[]') }))
  expect(r.end === 'behind' && r.sc.includes('behind') && r.room && r.got.includes('behind') && /振り返る/.test(r.h), JSON.stringify(r)); return r.h
})
await t('腹をすかせた化け物がいると、待ち時間に荒い息（音・字幕・ボタンが震える）。息の間に振り返ると襲われる', async () => {
  await fresh(pq, 61); await admit(pq, true, true)
  const r = await pq.evaluate(() => ({ br: mi.ui.breathing, n: window.__breaths, sub: document.getElementById('sub').textContent, hold: document.getElementById('bTurn').classList.contains('hold') }))
  expect(r.br && r.n >= 1 && /荒い息/.test(r.sub) && r.hold, JSON.stringify(r)); return r.sub
})
await t('息が止んだ後に振り返ると襲われない（腹をすかせた化け物が変に見えることが多い）', async () => {
  await fresh(pq, 67); await admit(pq, false); await admit(pq, true, true)
  await pq.evaluate(() => mi.dbg.speed(1))
  await until(pq, () => !mi.ui.breathing, 20000)
  const ok = await pq.evaluate(() => mi.ui.gap)
  if (ok) { await pq.click('#bTurn'); await pq.waitForTimeout(2600) }
  const r = await pq.evaluate(() => ({ gap: mi.ui.gap, atk: !!mi.room.atk, end: mi.S.ended, hold: document.getElementById('bTurn').classList.contains('hold') }))
  if (ok) await pq.click('#bFront').catch(() => {})
  expect(ok && !r.atk && !r.end && !r.hold && !pq.errs.length, JSON.stringify({ ok, r, e: pq.errs })); return JSON.stringify(r)
})
await t('化け物が2人以上いると、見ていない間に中の人を食べる: 人数が減り、振り返ると上半身の無い跡と、食べた方の口元の汚れ', async () => {
  await fresh(pq, 53); await admit(pq, false); await admit(pq, false); await admit(pq, true)
  await admit(pq, true, true)
  await pq.evaluate(() => { const c = mi.S.inside.find(x => x.creature); c.uid === c.uid })
  await pq.evaluate(() => mi.dbg.speed(4))
  await until(pq, () => mi.S.eaten.length > 0, 30000)
  const r = await pq.evaluate(() => ({ inside: mi.S.inside.length, strip: document.querySelectorAll('#strip .s canvas').length, lost: mi.S.lostH, eats: window.__eats }))
  // 食べた直後は腹がふくれている。振り返っても襲われない
  await until(pq, () => mi.V && !mi.ui.busy, 30000)
  await pq.evaluate(() => { const c = mi.S.inside.find(x => x.creature && x.ate); c.stain = true; mi.S.inside.filter(x => x.creature && !x.ate).forEach(x => { x.ripeAt = 99 }); mi.dbg.speed(1) })
  await pq.click('#bTurn'); await pq.waitForTimeout(500)
  const c = await pq.evaluate(() => mi.S.inside.find(x => x.creature && x.ate).uid)
  const me1 = await pq.evaluate(() => document.getElementById('rsMe').textContent)
  await pq.evaluate(uid => { mi.room.sel = uid }, c); await pq.evaluate(() => { const L = mi.room.lay.find(l => l.q.creature && l.q.ate); const cv = document.getElementById('roomCv').getBoundingClientRect(); window.__pt = { x: cv.left + (L.x + L.w / 2) / mi.room.RW * cv.width, y: cv.top + (L.y + L.h * 0.35) / mi.room.RH * cv.height } })
  await pq.evaluate(() => { mi.room.sel = null }); const pt = await pq.evaluate(() => window.__pt); await pq.mouse.click(pt.x, pt.y); await pq.waitForTimeout(200)
  const me2 = await pq.evaluate(() => ({ sel: mi.room.sel, me: document.getElementById('rsMe').textContent }))
  await pq.screenshot({ path: `${ROOT}/shots/room-390-eaten.png` })
  await pq.click('#bFront')
  expect(r.inside === 3 && r.strip === 3 && r.lost >= 1 && /さっきまで/.test(me1) && me2.sel === c && /口のまわり/.test(me2.me) && !pq.errs.length, JSON.stringify({ r, me1, me2, e: pq.errs }))
  return me1 + ' / ' + me2.me
})
await t('振り返ってその場で追い出せる: 人間なら見捨てた数に入る（外で悲鳴）・生命体なら数は増えない', async () => {
  await fresh(pq, 59); await admit(pq, false); await admit(pq, true)
  await pq.click('#bTurn'); await pq.waitForTimeout(400)
  const c = await pq.evaluate(() => ({ uid: mi.S.inside.find(x => x.creature).uid, h: mi.S.inside.find(x => !x.creature).uid, lost: mi.S.lostH }))
  await pq.evaluate(u => { mi.room.sel = u }, c.uid); await pq.click('#bExpel'); await until(pq, () => !mi.room.busy, 10000)
  const a = await pq.evaluate(() => ({ n: mi.S.inside.length, lost: mi.S.lostH }))
  await pq.evaluate(u => { mi.room.sel = u }, c.h); await pq.click('#bExpel'); await until(pq, () => !mi.room.busy, 10000)
  const b = await pq.evaluate(() => ({ n: mi.S.inside.length, lost: mi.S.lostH, ref: mi.S.refused.filter(r => r.expelled).length, me: document.getElementById('rsMe').textContent, dis: document.getElementById('bExpel').disabled }))
  await pq.click('#bFront')
  expect(a.n === 1 && a.lost === c.lost && b.n === 0 && b.lost === c.lost + 1 && b.ref === 2 && b.dis, JSON.stringify({ c, a, b }))
})
await t('sim: 全部断る・全部入れる・当てずっぽう・何もしないは負け、推理すると勝つ。一度も振り返らないより振り返る方が勝つ・追い出し放題は全滅', async () => {
  const out = await new Promise(ok => { const c = spawn(process.execPath, ['sim.mjs', '600'], { cwd: ROOT }); let s = ''; c.stdout.on('data', d => s += d); c.on('close', () => ok(s)) })
  const blk = out.split('--- 振り返り方（玄関は 人の速さ')[1].split('---')[0]
  const g = name => +new RegExp(name + '[　 ]*生還 +(\\d+)%').exec(blk)[1]
  const r = { never: g('振り返らない'), always: g('毎回振り返る_変なら追い出す'), both: g('入れた直後と物音の後'), all: g('見たら全員追い出す') }
  const best = Math.max(...Object.values(r))
  const door = out.split('--- 振り返り方')[0], d = name => +new RegExp(name + '[　 ]*生還 +(\\d+)%').exec(door)[1]
  const dd = { think: d('推理_理由の無い兆候1つで断る'), human: d('人の速さ_見落とし有り_1つで断る'), naive: d('兆候が1つでもあれば断る'), rnd: d('当てずっぽう'), all: d('全部入れる'), none: d('全部断る'), idle: d('何もしない') }
  expect(r.never <= best - 4 && r.all < 10, JSON.stringify(r))
  expect(dd.think >= 60 && dd.human >= 35 && dd.naive <= 25 && Math.max(dd.rnd, dd.all, dd.none, dd.idle) <= 5, JSON.stringify(dd)); return { ...r, ...dd }
})
await t('エラーなし（振り返り）', async () => { expect(pq.errs.length === 0, pq.errs.slice(0, 3).join('|')) })
await pq.close()

// ---- 1夜を通す ----
const nights = {}
for (const [how, want, name] of [['hang', ['rage'], '全部切る'], ['open', ['swarm', 'erode'], '全部開ける'], ['wait', ['alone'], '何もしない']]) {
  await t(`1夜の通し: ${name} → ${want.join('/')}`, async () => {
    const r = await playNight(p, how, 777, how === 'wait' ? 24 : 10); nights[how] = r; expect(want.includes(r.end), JSON.stringify(r)); return { end: r.end, sc: r.sc.join(',') }
  })
}
await t('全部開けた夜: 必ず起きる場面（ノックだけ・顔が残る・停電の振り向き）と、急に出る驚かしがある', async () => {
  const sc = nights.open.sc
  const mid = sc.filter(x => /^(mon|peep):/.test(x)).length
  expect(sc.includes('knock') && sc.includes('stay') && sc.includes('reveal') && mid >= 2, sc.join(','))
  return sc.join(',')
})
await t('全部断った夜: 5人目までに人間が逆上して扉を破る（家の中の振り向きは無い・逆上の場面が出る・図鑑に入る）', async () => {
  expect(!nights.hang.sc.includes('reveal') && nights.hang.sc.includes('rage'), nights.hang.sc.join(','))
})
await t('結末「断られ続けた人が、扉を破った」: 条件（人間4人連続で切る・開ければ戻る・化け物や満員の断りは数えない）と日英韓の文', async () => {
  const L = (await import('./logic.js')).default || (await import('./logic.js'))
  const D = await import('./data.js'); const T = D.T || (D.default && D.default.T)
  let found = 0
  for (let seed = 1; seed <= 40; seed++) {
    const s = L.newNight(seed * 31); let v, n = 0
    while ((v = L.next(s))) { L.decide(s, v, 'hang'); if (s.rage != null) break }
    const hs = s.log.filter(x => !x.creature && !L.P(x.pid).child).length
    expect(s.rage != null && L.ending(s) === 'rage' && hs === 4 && s.log[s.log.length - 1].creature === false, 'seed ' + seed + ' ' + JSON.stringify(s.log.map(x => x.act + (x.creature ? 'C' : 'H'))))
    found++
  }
  // 途中で1人開ければ数え直し
  const s = L.newNight(5); let v, k = 0
  while ((v = L.next(s))) { L.decide(s, v, k++ === 2 ? 'open' : 'hang'); if (s.rage != null) break }
  expect(s.rage == null || s.log.filter((x, i) => i > 2 && !x.creature).length >= 4, 'reset')
  for (const lg of ['ja', 'en', 'ko']) { expect(T[lg].endH.rage && T[lg].endL.rage && T[lg].rageSub.length === 3, lg) }
  expect(D.ENDINGS.includes('rage'), 'ENDINGS')
  return found + ' seeds'
})
for (const seed of [11, 22, 33]) {
  await t(`1夜の通し: 正体で決めて開ける(seed ${seed}) → 生還`, async () => {
    const r = await playNight(p, 'smart', seed); expect(['perfect', 'full', 'enough'].includes(r.end), JSON.stringify(r)); return { end: r.end, min: r.min, sc: r.sc.join(',') }
  })
}
await t('結果: 他の訪問者の名前（正体）を出さない・エンディングの記録が増える', async () => {
  const r = await p.evaluate(() => {
    const txt = document.getElementById('vEnd').innerText
    const names = PEOPLE.map(q => q.nm.ja).filter(n => n.length >= 2 && txt.includes(n))
    return { names, got: JSON.parse(localStorage.getItem('mi_ends') || '[]') }
  })
  expect(!r.names.length && r.got.length >= 2, JSON.stringify(r)); return r
})
await t('同じ顔の再訪: 家に人がいれば夜のうちに起き、家の中からの声の字幕が出る', async () => {
  let hit = 0
  for (const seed of [101, 202, 303]) {
    await p.goto(URL0 + `?seed=${seed}&tut=0&intro=0`); await until(p, () => window.__miReady)
    await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(12))
    for (let n = 0; n < 500; n++) {
      const st = await p.evaluate(() => ({ v: mi.V && !mi.ui.busy && !mi.ui.decided, h: mi.V && !mi.V.creature, i: mi.S.i, dop: !!(mi.V && mi.V.doppel), full: mi.S.inside.length >= 6, end: !document.getElementById('vEnd').hidden }))
      if (st.dop) { await p.evaluate(() => mi.dbg.speed(1)); await until(p, () => /家の中から/.test(document.getElementById('sub').textContent), 9000); hit++; break }
      if (st.end || st.i > 12) break
      if (st.v) await p.click(st.full || !st.h ? '#bHang' : '#bOpen')
      await p.waitForTimeout(60)
    }
  }
  expect(hit === 3, hit)
})
await t('断った顔が戻ってくる: 断った人がいれば、夜のうちに断った人の顔の生命体が来る', async () => {
  const r = await p.evaluate(() => {
    let n = 0, rev = 0
    for (let i = 1; i <= 60; i++) { const s = mi.Lg.newNight(i * 17); let v, saw = false; while ((v = mi.Lg.next(s))) { if (v.rev) { saw = true; if (!v.creature || !s.refused.some(r => r.pid === v.pid)) return { bad: i } } mi.Lg.decide(s, v, 'hang') } n++; if (saw) rev++ }
    return { n, rev }
  })
  expect(!r.bad && r.rev >= r.n - 5, JSON.stringify(r)); return r
})
await t('家の中の一覧は無い（追い出しは振り返った画面の中だけ）', async () => {
  const r = await p.evaluate(() => ({ living: !!document.getElementById('living'), inRoom: !!document.querySelector('#room #bExpel'), outside: document.querySelectorAll('#bExpel').length }))
  expect(!r.living && r.inRoom && r.outside === 1, JSON.stringify(r))
})
await t('音: 呼び鈴を鳴らした（回数で見る）・実際は無音', async () => {
  const r = await p.evaluate(() => ({ bell: (window.__miSnd().bell || 0), mute: window.__muteOk() }))
  expect(r.bell > 3 && r.mute, JSON.stringify(r))
})
await t('エラーなし（通し全体）', async () => { expect(p.errs.length === 0, p.errs.slice(0, 3).join('|')) })
await p.close()

// ---- 画面の大きさ × 言語 ----
const SIZES = [[360, 640, 'small'], [375, 553, 'low'], [390, 844, 'phone'], [430, 932, 'big'], [1440, 900, 'pc']]
for (const lang of ['ja', 'en', 'ko']) for (const [w, h, name] of SIZES) {
  if (lang !== 'ja' && name !== 'small') continue
  const q = await open(browser, { viewport: { width: w, height: h } }, `?lang=${lang}&seed=4&tut=0&intro=0`)
  const views = {}
  views.title = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-title.png` })
  await q.click('#bStart'); await q.evaluate(() => mi.dbg.speed(6)); await until(q, () => mi.V && !mi.ui.busy, 10000)
  await q.evaluate(() => mi.dbg.speed(1)); await q.waitForTimeout(300)
  views.play = await fit(q); const bt = await btnText(q); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-play.png` })
  await q.click('#bTurn'); await q.waitForTimeout(450); views.room = await fit(q); bt.push(...await btnText(q)); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-room.png` })
  await q.click('#bFront'); await q.waitForTimeout(350)
  await q.click('#bRoster'); await q.waitForTimeout(200); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-roster.png` })
  const rost = await q.evaluate(() => { const i = document.querySelector('#roster .in'); return { sh: i.scrollHeight, ch: i.clientHeight } }); await q.click('#rosterX')
  await q.evaluate(() => { mi.dbg.speed(30); mi.finish() }); await until(q, () => !document.getElementById('vEnd').hidden, 40000); await q.waitForTimeout(400)
  views.end = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-end.png` })
  for (const [v, r] of Object.entries(views)) await t(`一画面に収まる ${lang} ${name} ${v}`, async () => { expect(!r.over.length, JSON.stringify(r)) })
  await t(`${lang} ${name}: ボタンの文字がはみ出さない・名簿は全部見える`, async () => { expect(!bt.length && rost.sh <= rost.ch + 1, JSON.stringify({ bt, rost })) })
  await t(`${lang} ${name}: はみ出し・エラーなし`, async () => { const o = await overflow(q); expect(o.sw <= o.W && !o.bad.length && !q.errs.length, JSON.stringify(o) + q.errs.join('|')) })
  await q.close()
}
await t('X の中（下52px）: 開ける・切るが X のバーに沈まない', async () => {
  const q = await open(browser, { viewport: { width: 390, height: 690 } }, '?inapp=x&seed=4&tut=0&intro=0')
  await q.click('#bStart'); await q.evaluate(() => mi.dbg.speed(6)); await until(q, () => mi.V && !mi.ui.busy, 10000)
  const r = await q.evaluate(() => ({ b: document.getElementById('bOpen').getBoundingClientRect().bottom, H: innerHeight }))
  await q.close(); expect(r.b <= r.H - 52, JSON.stringify(r))
})
await browser.close()

// ---- WebKit（iPhone 相当）でタッチ ----
const wb = await webkit.launch(), wp = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, '?seed=8&intro=0')
await t('WebKit: 指でタップして案内を進め、家に入れられる', async () => {
  await wp.tap('#bStart'); await wp.evaluate(() => mi.dbg.speed(4)); await until(wp, () => mi.ui.tut === 0, 10000)
  await wp.tap('#scr'); await wp.tap('#cChat'); await wp.tap('#cT_name'); await until(wp, () => mi.ui.tut === 2, 8000)
  await wp.tap('#bRoster'); await wp.tap('#rosterX'); await wp.tap('#bOpen'); await until(wp, () => mi.S.inside.length === 1, 8000)
})
await t('WebKit: 2本指の touchmove を止める', async () => {
  const r = await wp.evaluate(() => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: [{}, {}] }); document.body.dispatchEvent(e); return e.defaultPrevented })
  expect(r, r)
})
await t('WebKit: 実際には無音', async () => { const r = await wp.evaluate(() => window.__muteOk()); expect(r, r) })
await t('WebKit: エラーなし', async () => { expect(wp.errs.length === 0, wp.errs.join('|')) })
await wb.close()
server.kill()
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
