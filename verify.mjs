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

// 1夜を本物のクリックで通す。how: open=全部開ける / hang=全部切る / wait=何もしない / smart=手がかりで決めて家の中も見る
async function playNight(p, how, seed, speed = 10) {
  await p.evaluate(() => { try { localStorage.setItem('mi_tut', '1') } catch (e) {} })
  await p.goto(URL0 + `?seed=${seed}&tut=0`); await until(p, () => window.__miReady)
  await p.click('#bStart'); await p.evaluate(s => mi.dbg.speed(s), speed)
  const seen = []
  for (let n = 0; n < 600; n++) {
    const st = await p.evaluate(() => ({ end: !document.getElementById('vEnd').hidden, v: mi.V && { uid: mi.V.uid, tells: mi.V.tells }, busy: mi.ui.busy, dec: mi.ui.decided, full: mi.S && mi.S.inside.length >= 8 }))
    if (st.end) break
    if (st.v && !st.busy && !st.dec && !seen.includes(st.v.uid)) {
      seen.push(st.v.uid)
      let act = how === 'open' ? 'open' : how === 'hang' ? 'hang' : how === 'wait' ? null : (st.v.tells.length >= 2 ? 'hang' : 'open')
      if (act === 'open' && st.full) act = 'hang'
      if (act) await p.click(act === 'open' ? '#bOpen' : '#bHang')
      if (how === 'smart') {
        const bad = await p.evaluate(() => mi.S.inside.filter(q => q.creature).map(q => q.uid))
        if (bad.length) { await p.click('#strip'); for (const u of bad) { const b = await p.$(`#livGrid button[data-uid="${u}"]`); if (b) await b.click() } await p.click('#livingX') }
      }
    }
    await p.waitForTimeout(50)
  }
  await until(p, () => !document.getElementById('vEnd').hidden, 60000)
  return p.evaluate(() => ({ end: mi.S.end, H: mi.Lg.count(mi.S).H, lost: mi.S.lostH }))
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
  for (const f of ['game.js', 'logic.js', 'data.js', 'eyes.js']) { const s = readFileSync(ROOT + '/' + f, 'utf8'); expect(!/\(\?<[=!]/.test(s), f + ' 後読み'); expect(!/^await /m.test(s), f + ' await') }
})
await t('テレビの速報: 押すと次へ・4秒ほどで自動で次へ', async () => {
  const a = await p.textContent('#tvL1'); await p.click('#tv'); const b = await p.textContent('#tvL1')
  await p.waitForTimeout(4700); const c = await p.textContent('#tvL1')
  expect(a !== b && b !== c, [a, b, c].join('/'))
})
await t('遊び方: 確かめ方の表が7行・閉じられる', async () => {
  await p.click('#bHow'); const n = await p.$$eval('#howBody tr', r => r.length); await p.click('#howClose')
  expect(n === 7 && !(await visible(p, 'how')), n)
})

// ---- 初めての案内 ----
await t('初めての1人目: 案内の間は通話の時間が減らない・順に進む', async () => {
  await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(4)); await until(p, () => mi.ui.tut === 0)
  await p.evaluate(() => mi.dbg.speed(1))
  const a = await p.evaluate(() => mi.ui.pat); await p.waitForTimeout(1500); const b = await p.evaluate(() => mi.ui.pat)
  expect(Math.abs(a - b) < 0.01, `pat ${a}→${b}`)
  const odd = await p.evaluate(() => mi.V.tells.length + (mi.V.odd || []).length + (mi.V.creature ? 9 : 0))
  expect(odd === 0, '1人目は手がかりの無い人間')
  expect(await p.isDisabled('#bOpen'), '案内の途中で開けられない')
  await p.click('#scr'); expect(await p.evaluate(() => mi.ui.tut) === 1, 'tut1')
  await p.click('#cTalk'); await until(p, () => mi.ui.tut === 2, 8000)
  const ans = await p.textContent('#sub'); expect(/です/.test(ans), ans)
  await p.click('#bRoster'); await p.click('#rosterX'); expect(await p.evaluate(() => mi.ui.tut) === 3, 'tut3')
  await p.click('#bOpen'); await until(p, () => mi.S.inside.length === 1, 8000)
  return { ans }
})
await t('案内は2回目は出ない', async () => {
  await p.goto(URL0 + '?seed=5'); await until(p, () => window.__miReady)
  await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(6)); await until(p, () => mi.V && !mi.ui.busy, 10000)
  expect(await p.evaluate(() => mi.ui.tut) === -1 && !(await visible(p, 'tut')), 'tut shown')
})

// ---- 確かめる操作 ----
await t('確かめる操作: 1回ごとに通話の残りが減り、同じ操作は1回まで', async () => {
  await p.evaluate(() => mi.dbg.speed(1))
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
  if (r.view === 'palm') expect(r.creature && r.tells.includes('palm') ? /six|smooth/.test(r.palm) : /normal|four/.test(r.palm), JSON.stringify(r))
  return r
})
await t('のぞき穴: 丸い窓が出て、閉じる', async () => {
  await p.click('#cPeep'); await p.waitForTimeout(400); const a = await visible(p, 'peep')
  await until(p, () => !mi.ui.busy, 8000); const b = await visible(p, 'peep')
  expect(a && !b, `${a} ${b}`)
})
await t('通話: 名前と住所の答えが字幕に出る', async () => {
  await p.click('#cTalk'); await until(p, () => !mi.ui.busy, 8000)
  const s = await p.textContent('#sub'); expect(s.length > 10, s); return s
})
await t('待たせすぎると帰る（満員でない人間なら見捨てた数に入る）', async () => {
  await p.evaluate(() => mi.dbg.speed(12))
  const before = await p.evaluate(() => ({ lost: mi.S.lostH, h: !mi.V.creature, full: mi.S.inside.length >= 8 }))
  await until(p, () => mi.S.log.some(l => l.act === 'timeout'), 30000)
  const after = await p.evaluate(() => mi.S.lostH)
  expect(after === before.lost + (before.h && !before.full ? 1 : 0), JSON.stringify({ before, after }))
})

// ---- 1夜を通す ----
for (const [how, want, name] of [['hang', ['alone'], '全部切る'], ['open', ['swarm', 'erode'], '全部開ける'], ['wait', ['alone', 'spread'], '何もしない']]) {
  await t(`1夜の通し: ${name} → ${want.join('/')}`, async () => {
    const r = await playNight(p, how, 777, how === 'wait' ? 16 : 10); expect(want.includes(r.end), JSON.stringify(r)); return r
  })
}
for (const seed of [11, 22, 33]) {
  await t(`1夜の通し: 手がかりで決めて家の中も見る(seed ${seed}) → 生還`, async () => {
    const r = await playNight(p, 'smart', seed); expect(['perfect', 'full', 'enough'].includes(r.end), JSON.stringify(r)); return r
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
    await p.goto(URL0 + `?seed=${seed}&tut=0`); await until(p, () => window.__miReady)
    await p.click('#bStart'); await p.evaluate(() => mi.dbg.speed(12))
    for (let n = 0; n < 400; n++) {
      const st = await p.evaluate(() => ({ v: mi.V && !mi.ui.busy && !mi.ui.decided, h: mi.V && !mi.V.creature, i: mi.S.i, dop: !!(mi.V && mi.V.doppel), full: mi.S.inside.length >= 8, end: !document.getElementById('vEnd').hidden }))
      if (st.dop) { await p.evaluate(() => mi.dbg.speed(1)); await until(p, () => /家の中から/.test(document.getElementById('sub').textContent), 9000); hit++; break }
      if (st.end || st.i > 16) break
      if (st.v) await p.click(st.full || !st.h ? '#bHang' : '#bOpen')
      await p.waitForTimeout(60)
    }
  }
  expect(hit === 3, hit)
})
await t('すり替え: 生命体を入れたまま2人進むと、中の人間が1人生命体になる', async () => {
  const r = await p.evaluate(() => {
    const L = mi.Lg, s = L.newNight(9); s.inside = [{ uid: 1, pid: 'p_nurse', creature: false, since: 0, reps: 0 }, { uid: 2, pid: 'p_cook', creature: true, since: 0, reps: 0 }]
    const a = L.afterVisit(s).length, b = L.afterVisit(s).length
    return { a, b, C: L.count(s).C }
  })
  expect(r.a === 0 && r.b === 1 && r.C === 2, JSON.stringify(r))
})
await t('音: 呼び鈴を鳴らした（回数で見る）・実際は無音', async () => {
  const r = await p.evaluate(() => ({ bell: (window.__miSnd().bell || 0), mute: window.__muteOk() }))
  expect(r.bell > 3 && r.mute, JSON.stringify(r))
})
await t('エラーなし（通し全体）', async () => { expect(p.errs.length === 0, p.errs.slice(0, 3).join('|')) })
await p.close()

// ---- 画面の大きさ × 言語 ----
const SIZES = [[360, 640, 'small'], [390, 844, 'phone'], [430, 932, 'big'], [1440, 900, 'pc']]
for (const lang of ['ja', 'en', 'ko']) for (const [w, h, name] of SIZES) {
  if (lang !== 'ja' && name !== 'small') continue
  const q = await open(browser, { viewport: { width: w, height: h } }, `?lang=${lang}&seed=4&tut=0`)
  const views = {}
  views.title = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-title.png` })
  await q.click('#bStart'); await q.evaluate(() => mi.dbg.speed(6)); await until(q, () => mi.V && !mi.ui.busy, 10000)
  await q.evaluate(() => mi.dbg.speed(1)); await q.waitForTimeout(300)
  views.play = await fit(q); const bt = await btnText(q); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-play.png` })
  await q.click('#bRoster'); await q.waitForTimeout(200); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-roster.png` })
  const rost = await q.evaluate(() => { const i = document.querySelector('#roster .in'); return { sh: i.scrollHeight, ch: i.clientHeight } }); await q.click('#rosterX')
  await q.evaluate(() => { mi.dbg.speed(12); mi.finish() }); await until(q, () => !document.getElementById('vEnd').hidden, 20000); await q.waitForTimeout(400)
  views.end = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${lang}-${name}-end.png` })
  for (const [v, r] of Object.entries(views)) await t(`一画面に収まる ${lang} ${name} ${v}`, async () => { expect(!r.over.length, JSON.stringify(r)) })
  await t(`${lang} ${name}: ボタンの文字がはみ出さない・名簿は全部見える`, async () => { expect(!bt.length && rost.sh <= rost.ch + 1, JSON.stringify({ bt, rost })) })
  await t(`${lang} ${name}: はみ出し・エラーなし`, async () => { const o = await overflow(q); expect(o.sw <= o.W && !o.bad.length && !q.errs.length, JSON.stringify(o) + q.errs.join('|')) })
  await q.close()
}
await t('X の中（下52px）: 開ける・切るが X のバーに沈まない', async () => {
  const q = await open(browser, { viewport: { width: 390, height: 690 } }, '?inapp=x&seed=4&tut=0')
  await q.click('#bStart'); await q.evaluate(() => mi.dbg.speed(6)); await until(q, () => mi.V && !mi.ui.busy, 10000)
  const r = await q.evaluate(() => ({ b: document.getElementById('bOpen').getBoundingClientRect().bottom, H: innerHeight }))
  await q.close(); expect(r.b <= r.H - 52, JSON.stringify(r))
})
await browser.close()

// ---- WebKit（iPhone 相当）でタッチ ----
const wb = await webkit.launch(), wp = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, '?seed=8')
await t('WebKit: 指でタップして案内を進め、家に入れられる', async () => {
  await wp.tap('#bStart'); await wp.evaluate(() => mi.dbg.speed(4)); await until(wp, () => mi.ui.tut === 0, 10000)
  await wp.tap('#scr'); await wp.tap('#cTalk'); await until(wp, () => mi.ui.tut === 2, 8000)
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
