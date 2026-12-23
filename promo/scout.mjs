import '../mute-auto.mjs'
// 下見: 方針ごとに夜を早送りで通し、来た人と結末を数える（映像は撮らない）。node promo/scout.mjs hang 1 30
import { createRequire } from 'node:module'
import { serve, open } from '../../_shared/promo-film.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const ROOT = new URL('..', import.meta.url).pathname
const mode = process.argv[2] || 'hang', a = +process.argv[3] || 1, z = +process.argv[4] || a
const srv = await serve(ROOT, {})
for (let seed = a; seed <= z; seed++) {
  const { b, p, errs } = await open({ chromium, port: srv.port, path: `/?lang=ja&seed=${seed}&tut=0&intro=0`, ready: '__miReady', gpu: false })
  await p.evaluate(() => { __film.on(); document.getElementById('bStart').click() })
  const r = await p.evaluate(async mode => {
    const F = __film, tt = [], seq = [], seen = new Set(); let f = 0
    mi.dbg.speed(1)
    for (; f < 30 * 900; f++) {
      for (let q = 0; q < 4; q++) { F.adv(1000 / 30); await Promise.resolve(); await Promise.resolve() }
      const V = mi.V
      if (V && !mi.ui.busy && !mi.ui.decided && !seen.has(V.uid)) {
        seen.add(V.uid); const P = V.pid
        seq.push((V.creature ? 'C:' : 'H:') + P + '@' + (f / 30 * 4).toFixed(0))
        const act = mode === 'hang' ? 'hang' : mode === 'A' ? (seen.size <= 3 ? 'open' : 'hang') : (V.creature ? 'hang' : 'open')
        document.getElementById(act === 'open' ? 'bOpen' : 'bHang').click()
      }
      if (mode === 'A' && !mi.V && mi.canTurn() && !mi.room.on && f % 50 === 0) { document.getElementById('bTurn').click(); tt.push('T@' + (f * 4 / 30).toFixed(0)) }
      if (mode === 'A' && mi.room.on && f % 70 === 0) { document.getElementById('bFront').click() }
      if (!document.getElementById('vEnd').hidden) break
    }
    return { tt: tt.length, seq, end: mi.S.end, t: (f * 4 / 30).toFixed(0), inside: mi.S.inside.map(q => (q.creature ? 'C' : 'H') + q.pid) }
  }, mode)
  console.log(seed, JSON.stringify(r), errs.slice(0, 2))
  await b.close()
}
srv.close()
