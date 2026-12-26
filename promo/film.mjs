import '../mute-auto.mjs'   // ブラウザでは音を出さない。音は記録して後から重ねる
// X 用の縦動画（1080x1920・30fps）。node promo/film.mjs   （環境変数 SEED=7 TAG=v1 DRY=1 など）
// B 案「逆上エンド」: 来た人を確かめて全員断る（だんだん操作が早くなる）→ 4人目が扉を破り、キレた顔が画面いっぱいに迫る → 題名
// 字幕は結果の予告1つ。ゲームの本体ファイルは変えない（撮影用の差し込みはこの台本の中だけ）
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve, open, Recorder, mix, encode, inspect, stills } from '../../_shared/promo-film.mjs'
import { TAP_HAND_INIT } from '../../_shared/tap-hand.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const ROOT = new URL('..', import.meta.url).pathname
const SEED = +(process.env.SEED || 7)
const TAG = process.env.TAG || 'v1'
const CAPTION = process.env.CAPTION || '深夜に来た人を<br>全員断り続けた結果'
const TMP = process.env.FRAMES || join(tmpdir(), 'mi-frames-' + TAG); mkdirSync(TMP, { recursive: true })
const OUT_DIR = join(ROOT, 'promo/out'); mkdirSync(OUT_DIR, { recursive: true })
const OUT = join(OUT_DIR, `midnight-intercom-x-${TAG}.mp4`)
const srv = await serve(ROOT, {})
const { b, p, errs } = await open({ chromium, port: srv.port, path: `/?lang=ja&seed=${SEED}&tut=0&intro=0`, ready: '__miReady' })
await p.context().addInitScript(TAP_HAND_INIT)
await p.reload(); await p.waitForFunction(() => window.__miReady, null, { timeout: 60000 }); await p.waitForTimeout(1500)
await p.evaluate(cap => {
  const F = window.__film
  const st = document.createElement('style')
  st.textContent = `#tmSupport,[id*=upport],ins,iframe{display:none!important}
  #__cap{position:fixed;left:0;right:0;top:118px;opacity:0;z-index:60;text-align:center;font:800 27px/1.4 var(--min);color:#f1ecdf;letter-spacing:.08em;-webkit-text-stroke:6px #060707;paint-order:stroke fill;pointer-events:none;white-space:nowrap}
  body.__title #__cap{top:262px}
  #__end{text-align:center;position:fixed;inset:0;z-index:70;background:#060707;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;pointer-events:none}
  #__end small{display:block;font:700 12px var(--mono);letter-spacing:.4em;color:#9fe8b0;opacity:.85;text-align:center;margin-bottom:14px}
  #__end b{display:block;font:800 50px/1.15 var(--min);letter-spacing:.1em;white-space:nowrap;color:#f1ecdf;text-shadow:0 0 18px rgba(200,70,60,.45)}
  #__end p{margin-top:30px;font:700 15px var(--mono);letter-spacing:.12em;color:#c9c6bc;text-align:center}
  #__end p i{display:block;font-style:normal;margin-top:8px;font-size:12px;opacity:.7;letter-spacing:.06em}`
  document.head.appendChild(st); document.body.classList.add('__title')
  F.hookSnd(); F.on()
  const capEl = document.createElement('div'); capEl.id = '__cap'; capEl.innerHTML = cap; document.body.appendChild(capEl)
  const end = document.createElement('div'); end.id = '__end'; end.innerHTML = '<small>MIDNIGHT INTERCOM</small><b>深夜の<br>インターホン</b><p>tom3games.com<i>ブラウザで無料</i></p>'; document.body.appendChild(end)
  const $ = id => document.getElementById(id)
  const tapEl = el => { if (!el) return; const r = el.getBoundingClientRect(); if (!r.width) return; __hand.tap(r.left + r.width / 2, r.top + r.height / 2); el.click() }
  const S = { ph: 'title', k: 0, ff: [], speed: 1, log: [], cur: null, q: [], n: 0 }
  F.S = S
  const note = s => { S.log.push([+F.t().toFixed(2), s]) }
  const setSpeed = n => { if (S.speed !== n) { S.speed = n; mi.dbg.speed(n) } }
  const capFade = (o, ms) => { const c = $('__cap'); c.style.transition = `opacity ${ms}ms`; c.style.opacity = o }
  // 訪問ごとの動き。n 人目 → [ [前の動きから待つコマ数, 動き] ... ]。操作はだんだん早くなる
  const PLAN = [
    [[24, 'zoom'], [36, 'chat'], [30, 'name', 'busy'], [50, 'back'], [14, 'hang']],
    [[18, 'zoom'], [24, 'chat'], [22, 'name', 'busy'], [30, 'back'], [10, 'hang']],
    [[14, 'zoom'], [14, 'hang']],
    [[12, 'hang']],
  ]
  const doAct = a => {
    if (a === 'zoom') tapEl($('scr'))
    else if (a === 'chat') tapEl($('cChat'))
    else if (a === 'name') tapEl($('cT_name'))
    else if (a === 'back') tapEl($('cBack'))
    else if (a === 'hang') { tapEl($('bHang')); note('hang ' + S.n) }
  }
  F.tick = () => {
    const f = F.f
    if (S.ph === 'title') {
      if (f === 2) capFade(1, 200)
      if (f === 40) { document.body.classList.remove('__title'); tapEl($('bStart')); S.ph = 'play'; note('start'); S.t0 = f }
      return false
    }
    const V = mi.V, ui = mi.ui
    if (mi.S.end) {
      if (S.endAt == null) { S.endAt = f; setSpeed(1); note('end ' + mi.S.end) }
      const e = f - S.endAt
      if (e === S.endHold) { const el = $('__end'); el.style.transition = 'opacity .45s'; el.style.opacity = '1' }
      return e > S.endHold + 70
    }
    if (window.__rageShown && S.rageAt == null) { S.rageAt = f; note('rage break'); S.endHold = 80 }
    if (S.endHold == null) S.endHold = 80
    // 字幕は最初の訪問が始まる頃まで出して、消す
    if (S.capOff == null && S.n >= 1 && S.curT && f - S.curT > 70) { S.capOff = f; capFade(0, 400) }
        // 訪問の間（誰もいない）は早送り
    const hasV = V && !ui.decided
    if (!V || ui.decided) { if (!S.q.length) setSpeed(mi.S.rage != null ? 1 : 8) } else setSpeed(1)
    if (V && !ui.busy && !ui.decided && V.uid !== S.cur) {
      S.cur = V.uid; S.curT = f; S.q = (PLAN[S.n] || PLAN[PLAN.length - 1]).map(x => ({ w: x[0], a: x[1], need: x[2] })); S.n++
      note('visit ' + S.n + ' ' + V.pid + (V.creature ? ' C' : ' H')); S.wait = S.q[0] ? S.q[0].w : 0
    }
    if (S.speed > 2) S.ff.push(f)
    if (S.q.length) {
      const s = S.q[0]
      if (s.need === 'busy' && ui.busy) return false
      if (S.wait > 0) { S.wait--; return false }
      if (ui.busy && s.a !== 'hang') return false
      doAct(s.a); S.q.shift(); S.wait = S.q[0] ? S.q[0].w : 0
    }
    return false
  }
}, CAPTION)
const rec = new Recorder(p, TMP)
const t0 = Date.now()
await rec.run(F => F.tick(), { max: 30 * 90 })
const { recs, gains, S, ends } = await p.evaluate(() => ({ recs: __film.rec, gains: __film.gains, S: __film.S, ends: mi.S.end }))
console.log(JSON.stringify({ sec: rec.sec, errs, ends, log: S.log, took: ((Date.now() - t0) / 1000) | 0 }))
await b.close(); srv.close()
writeFileSync(join(TMP, 'recs.json'), JSON.stringify({ recs, S }))
if (process.env.DRY) process.exit(0)
const ffSet = new Set(S.ff)
const wav = join(TMP, 'a.wav')
mix({ rec: recs, gains, dur: rec.sec, root: ROOT, out: wav, skip: e => e.k === 'p' && !/bell/.test(e.url) && ffSet.has(Math.round(e.t * 30)) })
// 山場（扉が破られて怒号）だけを大きく: それまでの音を DROP dB 下げる
const brk = S.log.find(l => l[1] === 'rage break')[0], DROP = +(process.env.DROP || 6)
const wav2 = join(TMP, 'a2.wav')
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', `volume=-${DROP}dB:enable='lt(t,${(brk - 0.05).toFixed(2)})'`, wav2])
encode({ frames: TMP, wav: wav2, out: OUT + '.tmp.mp4', crf: 19 })
// 音は上の山場優先: 全体を揃える loudnorm では前の悲鳴や叩く音も天井まで上がるので、最大が -2 dBFS になる固定の音量に直して作り直す
const mx = execFileSync('ffmpeg', ['-hide_banner', '-i', wav2, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const vd = require_vd(wav2)
function require_vd(f) { const r = execFileSync('sh', ['-c', `ffmpeg -hide_banner -i ${f} -af volumedetect -f null - 2>&1 | grep max_volume`], { encoding: 'utf8' }); return +r.match(/max_volume: (-?[\d.]+)/)[1] }
const gain = -2.5 - vd
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', OUT + '.tmp.mp4', '-i', wav2, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `volume=${gain.toFixed(2)}dB,aresample=48000,alimiter=limit=0.76:level=false`, '-c:a', 'aac_at', '-b:a', '192k', '-ac', '2', '-movflags', '+faststart', '-shortest', OUT])
execFileSync('sh', ['-c', `mv -f ${OUT}.tmp.mp4 ${join(TMP, 'video-only-loudnorm.mp4')}`])
stills(OUT, Array.from({ length: Math.floor(rec.sec / 2) }, (_, i) => i * 2 + 0.3), join(TMP, 's'))
console.log(JSON.stringify(inspect(OUT)))
console.log('stills', TMP, 'ffFrames', ffSet.size, 'break', brk)
