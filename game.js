// 深夜のインターホン 本体
;(function () {
  'use strict'
  const $ = id => document.getElementById(id)
  const Lg = window.Logic
  const qs = new URLSearchParams(location.search)
  let lang = qs.get('lang') || (() => { try { return localStorage.getItem('mi_lang') } catch (e) { return null } })() || (/^ko/.test(navigator.language) ? 'ko' : /^ja/.test(navigator.language) ? 'ja' : 'en')
  if (!T[lang]) lang = 'en'
  const tx = () => T[lang]
  const LI = { ja: 0, en: 1, ko: 2 }
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} } }

  // ---------- 時計（止められる・早送りできる。検証で台本どおりに進めるため） ----------
  const clk = { t: 0, last: performance.now(), paused: false, speed: +qs.get('speed') || 1, tasks: [] }
  function wait(ms) { return new Promise(ok => clk.tasks.push({ at: clk.t + ms, ok })) }
  function advance(dt) {
    clk.t += dt
    for (let k = 0; k < clk.tasks.length; k++) { const q = clk.tasks[k]; if (q.at <= clk.t) { clk.tasks.splice(k--, 1); q.ok() } }
  }

  // ---------- 素材 ----------
  const IMG = {}, SKIN = {}
  const imgNames = ['bg_living', 'bg_porch', 'bg_dawn', 'bg_dark', 'h_normal', 'h_four', 'h_six', 'h_smooth'].concat(PEOPLE.map(p => p.id))
  const first = ['bg_living', 'bg_porch']
  let loaded = 0
  function loadImg(n) {
    return new Promise(ok => {
      const im = new Image(); im.decoding = 'async'
      im.onload = () => { IMG[n] = im; loaded++; bar(); ok() }
      im.onerror = () => { loaded++; bar(); ok() }
      im.src = 'img/' + n + '.webp?v=1'
    })
  }
  function bar() { const b = document.querySelector('#ldBar i'); if (b) b.style.width = Math.min(100, loaded / first.length * 100) + '%' }
  const EYE = n => (window.EYES && EYES[n]) || [0.43, 0.215, 0.57, 0.215, 0.05]
  // まぶたの色: 目の少し下（頬）の色を拾う
  function skin(n) {
    if (SKIN[n]) return SKIN[n]
    const im = IMG[n]; if (!im) return '#c9a58c'
    try {
      const c = document.createElement('canvas'); c.width = 24; c.height = 24; const x = c.getContext('2d')
      const e = EYE(n), w = im.naturalWidth, h = im.naturalHeight
      x.drawImage(im, ((e[0] + e[2]) / 2 - e[4]) * w, (e[1] + e[4] * 1.2) * h, e[4] * 2 * w, e[4] * w, 0, 0, 24, 24)
      const d = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, k = 0
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; k++ }
      SKIN[n] = k ? `rgb(${r / k | 0},${g / k | 0},${b / k | 0})` : '#c9a58c'
    } catch (e) { SKIN[n] = '#c9a58c' }
    return SKIN[n]
  }

  // ---------- 音 ----------
  Snd.def({
    bell: ['snd/bell.mp3', 'snd/bell2.mp3'], knock: ['snd/knock_a.mp3', 'snd/knock_b.mp3', 'snd/knock_c.mp3'],
    unlock: 'snd/unlock.mp3', key: 'snd/key1.mp3', close: 'snd/dclose1.mp3', thud: ['snd/heavy1.mp3', 'snd/heavy2.mp3'],
    st: ['snd/st1.mp3', 'snd/st2.mp3', 'snd/st3.mp3'], stlong: 'snd/stlong.mp3', away: ['snd/stepw1.mp3', 'snd/stepw2.mp3'], inStep: ['snd/stepi1.mp3', 'snd/stepi2.mp3'], breath: 'snd/breath.mp3',
    rooster: 'snd/rooster.mp3', doorbreak: 'snd/doorbreak.mp3', roar: 'voice/roar.mp3',
    scr_f: 'voice/scr_f.mp3?v=2', scr_m: 'voice/scr_m.mp3?v=2', out_f: 'voice/out_f.mp3', in_f: 'voice/in_f.mp3', out_m: 'voice/out_m.mp3', in_m: 'voice/in_m.mp3', child: 'voice/child.mp3', scr_c: 'voice/scr_c.mp3',
  })
  let muted = store.get('mi_mute', false); Snd.setMute(muted)
  function bed(on) {
    if (on) { Snd.loop('amb', 'snd/amb_night.mp3', 0.22); Snd.loop('fridge', 'snd/fridge.mp3', 0.12); Snd.loop('clock', 'snd/clock.mp3', 0.09) }
    else { Snd.loop('amb', null); Snd.loop('fridge', null); Snd.loop('clock', null) }
  }
  window.__miSnd = () => Snd.played

  // ---------- 文言 ----------
  function applyLang() {
    const t = tx(); document.documentElement.lang = lang
    $('tH1').textContent = t.title1; $('tH2').textContent = t.title2; $('tSub').textContent = t.sub; $('bStartT').textContent = t.start
    $('langCode').textContent = lang.toUpperCase(); $('ldTx').textContent = t.loading
    $('cHandT').textContent = t.bHand; $('cLightT').textContent = t.bLight; $('cPeepT').textContent = t.bPeep; $('cChatT').textContent = t.bChat
    for (const k of ['name'].concat(Lg.TOPICS)) $('cT_' + k + 'T').textContent = t.tpc[k]
    $('cBackT').textContent = t.bBack; $('inSkip').textContent = t.skip; $('inHint').textContent = t.tapNext
    $('bTurnT').textContent = t.bTurn; $('bFrontT').textContent = t.bFront; $('bExpelT').textContent = t.bExpel
    if (room.on && S) showLines()
    $('bOpenT').textContent = t.bOpen; $('bHangT').textContent = t.bHang; $('bRosterT').textContent = t.bRoster
    $('rosterH').textContent = t.rosterH
    $('howH').textContent = t.how; $('howClose').textContent = t.close; $('bAgain').textContent = t.again
    $('howRule').innerHTML = t.rule.map(r => `<li>${r}</li>`).join('')
    $('howHead').innerHTML = t.howHead.map(h => `<th>${h}</th>`).join('')
    $('howBody').innerHTML = t.howRows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')
    $('howNote').textContent = t.howNote; $('eSavedT').textContent = t.saved
    tvShow(tvI, false); renderRoster(); renderEnds()
  }
  const addrLabel = a => a === 'koban' ? tx().koban : a ? tx().chome(a[0], a[1]) : ''
  function renderRoster() {
    const li = LI[lang], inf = r => r.id ? INFO[r.id].fam[li] + '・' + INFO[r.id].job[li].replace(/^(an?) /, '') : r.fk != null ? FILLER_INFO[r.fk][li] + '・' + FILLER_JOB[r.fk][li] : ''
    const pol = PEOPLE.find(p => p.addr === 'koban')
    $('rosterList').innerHTML = Lg.roster().map(r => `<div${r.home ? ' class="home"' : ''}><b>${tx().chome(r.addr[0], r.addr[1])}</b><span>${r.home ? tx().home : r.nm[lang]}</span>${r.home ? '' : `<small>${inf(r)}</small>`}</div>`).join('') +
      `<div><b>${tx().koban}</b><span>${pol.nm[lang]}</span><small>${inf({ id: pol.id })}</small></div>`
  }
  function renderEnds() {
    const got = store.get('mi_ends', [])
    $('tEnds').innerHTML = ENDINGS.map(e => `<i class="${got.includes(e) ? 'on' : ''}"></i>`).join('')
  }

  // ---------- タイトルのテレビ ----------
  let tvI = 0, tvTimer = 0
  function tvShow(i, flip = true) {
    const s = tx().tv[i]; tvI = i
    $('tvH').textContent = s[0]; $('tvL1').textContent = s[1]; $('tvL2').textContent = s[2]
    $('tvDots').innerHTML = tx().tv.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')
    const tv = $('tv'); if (flip) { tv.classList.remove('flip'); void tv.offsetWidth; tv.classList.add('flip') }
    tvTimer = 0
  }
  $('tv').addEventListener('click', () => tvShow((tvI + 1) % 4))

  // ---------- 画面 ----------
  const VIEWS = ['vTitle', 'vIntro', 'vPlay', 'vEnd']
  function show(id) { for (const v of VIEWS) $(v).hidden = v !== id; scr = id }
  let scr = 'vTitle'
  const mon = $('mon'), mx = mon.getContext('2d'), MW = 480
  let MH = 360
  const noise = []
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'); c.width = 160; c.height = 120; const x = c.getContext('2d'), d = x.createImageData(160, 120)
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; d.data[i + 3] = 255 }
    x.putImageData(d, 0, 0); noise.push(c)
  }
  const fxc = document.createElement('canvas'), fxx = fxc.getContext('2d')

  let S = null, V = null
  const ui = { view: 'off', zoom: 0, zoomT: 0, light: 0, palm: null, pat: 0, busy: false, done: new Set(), chatDone: new Set(), leave: 0, enter: 0, off: 0, glitchAt: 0, glitchOn: 0, blinkAt: 0, blinkOn: 0, hurried: 0, crowd: null, tut: -1, scare: null, stay: false, fin: null, sc: null, clockFix: '' }
  window.__scares = []

  // 泥と黒い爪（手の上の方＝指先に濃く）
  function dirt(x, W, H) {
    x.save(); x.globalCompositeOperation = 'multiply'
    for (let i = 0; i < 46; i++) { const a = (i * 97 % 360) / 57.3, rr = ((i * 53) % 100) / 100, px = W * (0.2 + 0.6 * ((i * 37) % 100) / 100), py = H * (0.08 + 0.5 * rr * rr)
      x.fillStyle = `rgba(${60 + i % 3 * 10},${42 + i % 4 * 6},30,${0.35 + (i % 5) * 0.08})`; x.beginPath(); x.ellipse(px, py, W * (0.012 + (i % 4) * 0.008), H * (0.01 + (i % 3) * 0.008), a, 0, 7); x.fill() }
    x.restore()
  }
  function cover(x, im, w, h, ox = 0, oy = 0) {
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s
    x.drawImage(im, (w - iw) / 2 + ox, (h - ih) / 2 + oy, iw, ih)
  }
  function personRect(pid) {
    const im = IMG[pid], r = im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : 1.5
    if (r > 1.3) { const w = Math.min(MH * 1.55 * 2 / 3, MW * 1.1), h = w * 1.5; return { x: (MW - w) / 2, y: MH * 0.05 - h * 0.08, w, h } }
    const h = MH * 0.98, w = h / r; return { x: (MW - w) / 2, y: MH * 0.06, w, h }
  }
  function stillFor(v) { return ui.stay || (v.creature && v.tells.includes('breath')) || (!v.creature && (v.odd || []).includes('breath')) }
  function noBlink(v) { return ui.stay || (v.creature && v.tells.includes('blink')) }

  function drawPerson(x, pid, R, t, still, blinkShut, lightOn, eyeshine, fx) {
    const im = IMG[pid]; if (!im) { x.fillStyle = '#101211'; x.beginPath(); x.ellipse(R.x + R.w / 2, R.y + R.h * 0.25, R.w * 0.16, R.h * 0.12, 0, 0, 7); x.fill(); x.fillRect(R.x + R.w * 0.2, R.y + R.h * 0.36, R.w * 0.6, R.h); return }
    const br = still ? 0 : Math.sin(t / 1000 * Math.PI * 2 / (ui.pat < 8 && !still ? 1.6 : 3.2))
    const dy = br * 2.4, sy = 1 + br * 0.007, dx = still ? 0 : Math.sin(t / 1000 * 0.7) * 1.4
    x.save(); x.translate(R.x + R.w / 2 + dx, R.y + R.h + dy); x.scale(1, sy); x.drawImage(im, -R.w / 2, -R.h, R.w, R.h); x.restore()
    const e = EYE(pid), ex = i => R.x + R.w * e[i] + dx, ey = i => R.y + dy + (R.h * e[i]) * sy - R.h * (sy - 1), ew = R.w * e[4]
    if (fx && fx.pale) {   // 顔色が悪い: 顔のあたりの色を抜いて青白く
      x.save(); x.globalCompositeOperation = 'color'; x.fillStyle = 'rgba(200,214,228,.85)'; x.beginPath(); x.ellipse((ex(0) + ex(2)) / 2, ey(1) + ew * 0.6, ew * 2.6, ew * 3.2, 0, 0, 7); x.fill(); x.restore()
    }
    if (fx && fx.eyes) {   // 目の充血
      x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(230,70,70,.75)'
      for (const i of [0, 2]) { x.beginPath(); x.ellipse(ex(i), ey(i + 1), ew * 0.55, ew * 0.3, 0, 0, 7); x.fill() }
      x.restore()
    }
    if (blinkShut) {
      x.fillStyle = skin(pid)
      for (const i of [0, 2]) { x.beginPath(); x.ellipse(ex(i), ey(i + 1), ew * 0.62, ew * 0.38, 0, 0, 7); x.fill() }
      x.strokeStyle = 'rgba(30,20,15,.7)'; x.lineWidth = Math.max(1, ew * 0.08)
      for (const i of [0, 2]) { x.beginPath(); x.moveTo(ex(i) - ew * 0.5, ey(i + 1) + ew * 0.06); x.quadraticCurveTo(ex(i), ey(i + 1) + ew * 0.2, ex(i) + ew * 0.5, ey(i + 1) + ew * 0.06); x.stroke() }
    }
    if (lightOn && eyeshine) {
      for (const i of [0, 2]) {
        const g = x.createRadialGradient(ex(i), ey(i + 1), 0, ex(i), ey(i + 1), ew * 0.32)
        g.addColorStop(0, 'rgba(235,255,225,1)'); g.addColorStop(0.35, 'rgba(170,255,190,.85)'); g.addColorStop(1, 'rgba(120,255,160,0)')
        x.fillStyle = g; x.beginPath(); x.arc(ex(i), ey(i + 1), ew * 0.32, 0, 7); x.fill()
      }
    }
  }

  // 化け物の顔。目の中心を (cx,cy)・目の間隔を eyeD にして描く。o: {open 口の開き0〜1, tilt, hand}
  function monster(x, pid, cx, cy, eyeD, o = {}) {
    const im = IMG[pid]; if (!im) return
    const e = EYE(pid), iw = im.naturalWidth, ih = im.naturalHeight
    const k = eyeD / ((e[2] - e[0]) * iw), mx0 = (e[0] + e[2]) / 2 * iw, my0 = (e[1] + e[3]) / 2 * ih
    x.save(); x.translate(cx, cy); if (o.tilt) x.rotate(o.tilt)
    x.drawImage(im, -mx0 * k, -my0 * k, iw * k, ih * k)
    const D = eyeD, my = 1.04 * D, op = o.open == null ? 1 : o.open
    // 裂けた口: 頬まで伸びる。上の縁に歯
    x.fillStyle = '#16000a'; x.beginPath()
    x.moveTo(-0.95 * D, my - 0.42 * D)
    x.quadraticCurveTo(0, my - 0.02 * D - 0.12 * D * op, 0.95 * D, my - 0.42 * D)
    x.quadraticCurveTo(0.7 * D, my + (0.2 + 0.62 * op) * D, 0, my + (0.28 + 0.7 * op) * D)
    x.quadraticCurveTo(-0.7 * D, my + (0.2 + 0.62 * op) * D, -0.95 * D, my - 0.42 * D)
    x.fill()
    x.fillStyle = '#e9e4d2'
    for (let i = -6; i <= 6; i++) {
      const bx = i * 0.13 * D, by = my - 0.08 * D - 0.11 * D * op + Math.abs(i) * 0.045 * D - (Math.abs(i) > 3 ? Math.abs(i) * 0.04 * D : 0)
      x.beginPath(); x.moveTo(bx - 0.05 * D, by); x.lineTo(bx + 0.05 * D, by); x.lineTo(bx, by + 0.2 * D * (0.5 + op * 0.5)); x.fill()
    }
    // 光る目
    for (const sx of [-1, 1]) {
      x.fillStyle = '#020403'; x.beginPath(); x.ellipse(sx * D / 2, 0, 0.2 * D, 0.14 * D, 0, 0, 7); x.fill()
      const g = x.createRadialGradient(sx * D / 2, 0, 0, sx * D / 2, 0, 0.42 * D)
      g.addColorStop(0, 'rgba(245,255,235,1)'); g.addColorStop(0.3, 'rgba(160,255,185,.9)'); g.addColorStop(1, 'rgba(110,255,150,0)')
      x.fillStyle = g; x.beginPath(); x.arc(sx * D / 2, 0, 0.42 * D, 0, 7); x.fill()
      x.fillStyle = '#031006'; x.fillRect(sx * D / 2 - 0.02 * D, -0.1 * D, 0.04 * D, 0.2 * D)
    }
    if (o.hand && IMG.h_six) { const hw = 1.7 * D, hh = hw * 2 / 3; x.globalAlpha = 0.95; x.rotate(-0.25); x.drawImage(IMG.h_six, -hw * 0.2, 0.55 * D, hw, hh); x.globalAlpha = 1 }
    x.restore()
  }
  // 急に出る驚かしの1コマ。r: 0〜1の進み（最初の0.12で一気に寄る）
  function scareFrame(x, W, H, t, sc) {
    const el = (t - sc.t0) / 1000, p = Math.min(1, el / 0.12), ease = 1 - (1 - p) * (1 - p)
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H)
    const sh = el < 0.7 ? (Math.random() - 0.5) * 7 : 0
    monster(x, sc.pid, W / 2 + sh, H * 0.4 + sh, W * (0.16 + 0.32 * ease), { open: 0.6 + 0.4 * Math.abs(Math.sin(el * 30)), tilt: sc.tilt })
    if (el < 0.07) { x.fillStyle = 'rgba(255,255,255,.65)'; x.fillRect(0, 0, W, H) }
    x.globalAlpha = 0.18; x.drawImage(noise[(t / 40 | 0) % 4], 0, 0, W, H); x.globalAlpha = 1
  }

  function drawMon(t) {
    const x = mx
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
    x.fillStyle = '#030404'; x.fillRect(0, 0, MW, MH)
    if (ui.view === 'off') return
    if (ui.view === 'idle') { osd(x, t, false); if (ui.scare && ui.scare.on === 'mon') scareFrame(x, MW, MH, t, ui.scare); return }
    if (ui.view === 'fin') { drawFin(x, t); return }
    const lit = ui.light > 0
    if (ui.view === 'palm' && IMG[ui.palm]) {
      cover(x, IMG[ui.palm], MW, MH)
      if (ui.nails) dirt(x, MW, MH)
    } else if (ui.view === 'crowd') {
      if (IMG.bg_porch) cover(x, IMG.bg_porch, MW, MH)
      x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, MW, MH)
      ui.crowd.forEach((c, k) => { const R = { x: c.x, y: c.y, w: c.s * 2 / 3, h: c.s }; x.globalAlpha = c.a; drawPerson(x, c.pid, R, t + k * 400, true, false, true, true) })
      x.globalAlpha = 1
    } else {
      if (IMG.bg_porch) cover(x, IMG.bg_porch, MW, MH)
      const v = V
      if (v && ui.view !== 'porch') {
        const R = personRect(v.pid), z = 1 + (ui.zoomT) * 1.25
        const e = EYE(v.pid), cx = R.x + R.w * (e[0] + e[2]) / 2, cy = R.y + R.h * e[1]
        x.save()
        x.translate(MW / 2, MH * 0.42); x.scale(z, z); x.translate(-(MW / 2 + (cx - MW / 2) * ui.zoomT), -(MH * 0.42 + (cy - MH * 0.42) * ui.zoomT))
        if (ui.enter) { const k = ui.enter; x.translate(MW / 2, MH); x.scale(1 + k * 0.35, 1 + k * 0.35); x.translate(-MW / 2, -MH) }
        if (!LgP(v).child) {
          const ox = ui.leave * (v.uid % 2 ? 1 : -1) * MW * 0.9
          x.translate(ox, 0)
          drawPerson(x, v.pid, R, t, stillFor(v), ui.blinkOn > 0 && !noBlink(v), lit, Lg.shows(v, 'light'), { eyes: Lg.shows(v, 'eyes'), pale: Lg.shows(v, 'pale') })
        }
        x.restore()
      }
    }
    if (lit) { x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,196,120,.26)'; x.fillRect(0, 0, MW, MH); x.globalCompositeOperation = 'source-over' }
    else { x.fillStyle = 'rgba(8,24,14,.22)'; x.fillRect(0, 0, MW, MH) }
    if (ui.glitchOn > 0) {
      for (let k = 0; k < 5; k++) { const y = Math.random() * MH, h = 6 + Math.random() * 26, o = (Math.random() - 0.5) * 60; x.drawImage(mon, 0, y, MW, h, o, y, MW, h) }
      x.fillStyle = 'rgba(255,0,170,.10)'; x.fillRect(0, Math.random() * MH, MW, 14 + Math.random() * 30)
      x.fillStyle = 'rgba(0,255,140,.08)'; x.fillRect(0, Math.random() * MH, MW, 10 + Math.random() * 20)
    }
    x.globalAlpha = 0.11; x.imageSmoothingEnabled = false; x.drawImage(noise[(t / 50 | 0) % 4], 0, 0, MW, MH); x.imageSmoothingEnabled = true; x.globalAlpha = 1
    const g = x.createRadialGradient(MW / 2, MH / 2, MH * 0.35, MW / 2, MH / 2, MH * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.65)'); x.fillStyle = g; x.fillRect(0, 0, MW, MH)
    if (ui.off > 0) { const h = MH * (1 - ui.off); x.fillStyle = '#000'; x.fillRect(0, 0, MW, (MH - h) / 2); x.fillRect(0, MH - (MH - h) / 2, MW, (MH - h) / 2) }
    osd(x, t, ui.view === 'cam' && !ui.leave && !ui.stay)
    if (ui.scare && ui.scare.on === 'mon') scareFrame(x, MW, MH, t, ui.scare)
  }

  // 5時半の停電後、家の中のカメラ。暗闇に立つ人が、こちらを向く
  function drawFin(x, t) {
    const f = ui.fin, el = (t - f.t0) / 1000, q = f.q
    if (IMG.bg_living) cover(x, IMG.bg_living, MW, MH)
    x.fillStyle = 'rgba(1,9,5,.86)'; x.fillRect(0, 0, MW, MH)
    if (q) {
      const R = personRect(q.pid), tu = Math.min(1, Math.max(0, (el - 1.0) / 0.4))   // 振り向き
      const lit = el >= 1.2
      if (fxc.width !== MW || fxc.height !== MH) { fxc.width = MW; fxc.height = MH }
      fxx.clearRect(0, 0, MW, MH)
      const sq = Math.abs(Math.cos(tu * Math.PI))
      fxx.save(); fxx.translate(MW / 2, 0); fxx.scale(el < 1.0 ? 1 : (tu < 1 ? Math.max(0.04, sq) : 1), 1); fxx.translate(-MW / 2, 0)
      const creature = q.creature, shut = !creature && el > 2.2 && ((el * 1000 | 0) % 2600) < 140
      drawPerson(fxx, q.pid, R, t, creature, shut, false, false)
      fxx.restore()
      if (!lit) { fxx.globalCompositeOperation = 'source-atop'; fxx.fillStyle = 'rgba(0,0,0,.93)'; fxx.fillRect(0, 0, MW, MH); fxx.globalCompositeOperation = 'source-over' }
      else { fxx.globalCompositeOperation = 'source-atop'; fxx.fillStyle = `rgba(0,0,0,${Math.max(0.35, 0.8 - (el - 1.2) * 0.5)})`; fxx.fillRect(0, 0, MW, MH); fxx.globalCompositeOperation = 'source-over' }
      const lunge = creature && el > 2.5
      if (!lunge) {
        x.drawImage(fxc, 0, 0)
        if (creature && el > 1.6) {   // 暗い中で目だけが先に光る
          const e = EYE(q.pid), a = Math.min(1, (el - 1.6) / 0.6)
          for (const i of [0, 2]) { const ex = R.x + R.w * e[i], ey = R.y + R.h * e[i + 1], r = R.w * e[4] * 0.55
            const g = x.createRadialGradient(ex, ey, 0, ex, ey, r); g.addColorStop(0, `rgba(240,255,235,${a})`); g.addColorStop(0.4, `rgba(150,255,180,${a * 0.8})`); g.addColorStop(1, 'rgba(110,255,150,0)')
            x.fillStyle = g; x.beginPath(); x.arc(ex, ey, r, 0, 7); x.fill() }
        }
      } else {
        const p = Math.min(1, (el - 2.5) / 0.22), e = EYE(q.pid)
        const sh = (Math.random() - 0.5) * 6 * (el < 3.2 ? 1 : 0)
        x.fillStyle = '#000'; x.fillRect(0, 0, MW, MH)
        monster(x, q.pid, MW / 2 + sh, MH * 0.4 + sh, MW * (0.2 + 0.3 * p), { open: 0.55 + 0.45 * Math.abs(Math.sin(el * 26)), tilt: f.tilt })
        if (el < 2.57) { x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(0, 0, MW, MH) }
      }
    }
    x.fillStyle = 'rgba(30,255,120,.07)'; x.fillRect(0, 0, MW, MH)
    x.globalAlpha = 0.16; x.imageSmoothingEnabled = false; x.drawImage(noise[(t / 50 | 0) % 4], 0, 0, MW, MH); x.imageSmoothingEnabled = true; x.globalAlpha = 1
    const g = x.createRadialGradient(MW / 2, MH / 2, MH * 0.3, MW / 2, MH / 2, MH * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); x.fillStyle = g; x.fillRect(0, 0, MW, MH)
    osd(x, t, false); x.font = '600 15px ui-monospace,Menlo,monospace'; x.fillStyle = '#d8f5df'; x.fillText('CAM ' + (f.n || 1) + ' / ' + (f.of || 1), MW - 96, 12)
  }
  function clockStr() {
    if (ui.clockFix) return ui.clockFix
    const m = S ? 120 + Math.min(209, Math.round((S.i < 0 ? 0 : S.i) * 21 + (ui.callT || 0) / 1000 * 0.4)) : 120
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
  }
  function osd(x, t, call) {
    x.font = '600 17px ui-monospace,Menlo,monospace'; x.textBaseline = 'top'
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(8, 8, 76, 24); x.fillStyle = '#d8f5df'; x.fillText(clockStr(), 14, 12)
    if (call && V) {
      const s = Math.max(0, Math.ceil(ui.pat)), w = 104
      x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(MW - w - 8, 8, w, 24)
      x.fillStyle = ui.pat < 8 ? '#ffb4a6' : '#d8f5df'; x.fillText(`${tx().call} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, MW - w - 2, 12)
      if (ui.tut < 0 || ui.tut > 3) { x.fillStyle = '#e5483d'; x.beginPath(); x.arc(MW - w - 20, 20, 5, 0, 7); x.fill() }
    }
    if (ui.zoomT > 0.5 && ui.view === 'cam') { x.strokeStyle = 'rgba(216,245,223,.7)'; x.lineWidth = 2; x.strokeRect(MW - 46, MH - 40, 30, 22); x.fillStyle = '#d8f5df'; x.font = '600 12px ui-monospace,monospace'; x.fillText('x2', MW - 40, MH - 35) }
  }
  const LgP = v => Lg.P(v.pid)

  function drawPeep(t) {
    const c = $('peepCv'), x = c.getContext('2d'), W = 360, v = V
    x.fillStyle = '#000'; x.fillRect(0, 0, W, W)
    if (IMG.bg_porch) { x.save(); x.translate(W / 2, W / 2); x.scale(1.3, 1.3); x.rotate(0.02); x.translate(-W / 2, -W / 2); cover(x, IMG.bg_porch, W, W, 0, 30); x.restore() }
    x.fillStyle = 'rgba(40,24,6,.45)'; x.fillRect(0, 0, W, W)
    const p = LgP(v), who = p.child ? (v.creature && v.tells.includes('peep') ? null : 'p_child') : Lg.shows(v, 'peep') ? (v.peepV === 'empty' ? null : v.peepV) : v.pid
    if (who) {
      const im = IMG[who]
      if (im) {
        const h = who === 'p_child' ? W * 1.15 : W * 1.5, w = h * 2 / 3
        x.save(); x.translate(W / 2, W * (who === 'p_child' ? 0.98 : 1.18)); x.scale(1, 0.82); x.drawImage(im, -w / 2, -h, w, h); x.restore()
      }
    }
    const g = x.createRadialGradient(W / 2, W / 2, W * 0.18, W / 2, W / 2, W * 0.5); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(0, 0, W, W)
    if (ui.scare && ui.scare.on === 'peep') scareFrame(x, W, W, t, ui.scare)
  }

  // 家の中の人（顔の寄り）。上の「入っている人」の帯にだけ使う（正体は出さない）
  function drawFace(c, q) {
    const x = c.getContext('2d'), W = c.width, H = c.height, im = IMG[q.pid]
    x.fillStyle = '#0a0b0c'; x.fillRect(0, 0, W, H)
    if (!im) return
    const e = EYE(q.pid), iw = im.naturalWidth, ih = im.naturalHeight
    const sw = iw * 0.5, sh = sw * H / W, sx = iw * (e[0] + e[2]) / 2 - sw / 2, sy = ih * e[1] - sh * 0.4
    x.drawImage(im, sx, sy, sw, sh, 0, 0, W, H)
    x.fillStyle = 'rgba(10,20,40,.25)'; x.fillRect(0, 0, W, H)
  }
  function renderStrip() {
    const st = $('strip'); st.innerHTML = ''
    for (let k = 0; k < CFG.cap; k++) {
      const d = document.createElement('div'); d.className = 's'
      const q = S && S.inside[k]
      if (q) { const c = document.createElement('canvas'); c.width = 52; c.height = 68; drawFace(c, q); d.appendChild(c) }
      st.appendChild(d)
    }
    $('bOpen').disabled = ui.busy || !V || (S && S.inside.length >= CFG.cap)
  }

  // ---------- 1人ぶんの流れ ----------
  function setSub(me, them, cls) {
    $('sub').innerHTML = (me ? `<span class="me">${esc(me)}</span>` : '') + (them ? `<span${cls ? ` class="${cls}"` : ''}>${esc(them)}</span>` : '')
  }
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
  function setChecks(on) {
    const lock = ui.tut >= 0 && ui.tut < 3
    for (const [id, k] of [['cHand', 'palm'], ['cLight', 'light'], ['cPeep', 'peep']]) $(id).disabled = !on || ui.done.has(k) || lock
    $('cChat').disabled = !on || (lock && ui.tut !== 1) || (ui.chatDone.size >= Lg.TOPICS.length && ui.done.has('talk'))
    $('cT_name').disabled = !on || ui.done.has('talk') || (lock && ui.tut !== 1)
    for (const k of Lg.TOPICS) $('cT_' + k).disabled = !on || lock || ui.chatDone.has(k)
    $('cBack').disabled = false
    $('bHang').disabled = !on || lock
    $('bOpen').disabled = !on || (S && S.inside.length >= CFG.cap) || lock
  }
  function chatMode(b) { $('barMain').hidden = b; $('barChat').hidden = !b; $('bar').classList.toggle('chat', b); if (b && ui.tut === 1) tutStep(1) }

  function answer(v) {
    const p = LgP(v), L = lang, nm = p.nm[L]
    if (v.creature && v.tells.includes('talk')) {
      if (p.child || v.talkV === 'echo') return ODD_TALK.echo[L]()
      if (v.talkV === 'own') return ODD_TALK.own[L](nm)
      return ODD_TALK.wrong[L](nm, tx().chome(v.wrongAddr[0], v.wrongAddr[1]))
    }
    if (!v.creature && (v.odd || []).includes('talk')) {
      if (p.a) return p.a[L]
      return OK_TALK[L](nm, tx().chome(v.wrongAddr[0], v.wrongAddr[1]))
    }
    if (p.child) return p.a[L]
    if (!p.addr) return p.a ? p.a[L] : nm
    return OK_TALK[L](nm, addrLabel(p.addr))
  }
  // 雑談の答え。変な答え（生命体は多く・人間は少し）: 前の人の言葉をなぞる・別の話に飛ぶ・ぼんやりする
    function chatLine(v, k) {
    const idx = Lg.TOPICS.indexOf(k), li = LI[lang], p = LgP(v), t = tx(), I = INFO[p.id]
    const base = key => key === 'out' ? t.outA[(v.uid + 1) % 4] : key === 'job' ? (p.child ? t.childJob : t.jobA((I.jobA || I.job)[li].replace(/^(an?) /, (m, a) => lang === 'en' ? a + ' ' : ''))) : CHAT[p.id][key === 'what' ? 0 : 1][li]
    // 人間は兆候の理由を、どこかの話題で話す（化け物は話さない）
    const why = Lg.SIGNS.filter(g => (v.odd || []).includes(g)).map(g => Lg.reason(v, g)).filter(w => w && w !== 'seen' && w.topic === k)
    const own = why.length ? why.map(w => REASON[Lg.SIGNS.filter(g => Lg.reason(v, g) === w)[0]][w.n][li]).join(' ') : base(k)
    if (why.length || !v.chatOdd[idx]) { S.lastChat = own; return own }
    let kind = v.chatKind[idx]
    if (kind === 'echo' && S.lastChat && S.lastChat !== own) return S.lastChat
    if (kind === 'shift' || kind === 'echo') { const o = Lg.TOPICS.filter(q => q !== k && q !== 'out')[(v.uid + idx) % 2]; return base(o) }
    return v.creature ? t.vagueC : t.vagueH
  }
  async function chat(k) {
    if (!V || ui.busy || ui.decided || ui.chatDone.has(k)) return
    const v = V, my = token, t = tx()
    ui.chatDone.add(k); ui.busy = true; setChecks(false)
    if (!(ui.tut >= 0 && ui.tut <= 1)) ui.pat -= CFG.chatCost
    setSub(t.chatQ[k], '…'); await wait(800); if (my !== token) return
    setSub(t.chatQ[k], chatLine(v, k)); await wait(1500); if (my !== token) return
    ui.busy = false; setChecks(true)
  }

  let token = 0
  async function visit(v) {
    const my = ++token
    V = v; ui.done = new Set(); ui.chatDone = new Set(); ui.zoom = 0; ui.light = 0; ui.leave = 0; ui.enter = 0; ui.off = 0; ui.view = 'cam'; ui.pat = v.patience; ui.callT = 0; ui.hurried = 0; ui.stay = false
    ui.blinkAt = clk.t + 800 + Math.random() * 1800; ui.glitchAt = clk.t + 1200 + Math.random() * 1500
    ui.decided = false; ui.busy = true; setChecks(false); chatMode(false)
    ui.sc = S.scares.find(s => s.at === S.i && !s.done) || null
    ui.lungeAt = ui.sc && ui.sc.type === 'lunge' ? 9000 + Math.random() * 7000 : 0
    Snd.play('bell', { vol: 0.85, jitter: 0 })
    setSub('', '')
    if (room.on && !room.atk) { $('rsMe').textContent = tx().turnBell; $('bTurn').classList.remove('cue') }
    renderStrip()
    await wait(900); if (my !== token) return
    ui.busy = false; setChecks(true)
    const p = LgP(v)
    if (p.child) { Snd.play('child', { vol: 0.9 }) }
    if (v.rev) { Snd.play('knock', { vol: 0.8 }); setSub('', tx().revLine) } else setSub('', p.plea[lang])
    if (v.tutorial) tutStep(0)
    if (v.doppel) {
      if (lang === 'ja' && p.sex !== 'c') Snd.play('out_' + p.sex, { vol: 0.95, jitter: 0 })
      await wait(3600); if (my !== token || ui.decided) return
      const twin = S.inside.find(q => q.uid === v.twin)
      if (twin) {
        if (lang === 'ja' && p.sex !== 'c') Snd.play('in_' + p.sex, { vol: 0.8, dest: 'muf', jitter: 0 })
        const st = $('strip').children[S.inside.indexOf(twin)]; if (st) { st.style.outline = '2px solid #e8a43a'; setTimeout(() => { st.style.outline = '' }, 2600) }
        setSub('', inside(lang), 'in')
      }
    }
  }
  const inside = l => ({ ja: '（家の中から）……誰が、来たんですか？', en: '(from inside the house) ……Who\'s at the door?', ko: '(집 안에서) ……누가 왔어요?' })[l]

  // 急に出る驚かし。直前に音を消して間を置き、顔が画面いっぱいに出る。音量は上限 0.8
  async function scare(on, sc) {
    if (sc) sc.done = true
    const my = token
    window.__scares.push(on + ':' + (sc ? sc.type : 'x'))
    Snd.duck(0.02, 2.4)
    await wait(1300)
    const ids = PEOPLE.filter(p => !p.child && (!V || p.id !== V.pid)).map(p => p.id)
    ui.scare = { on, pid: ids[Math.floor(Math.random() * ids.length)], t0: clk.t, tilt: (Math.random() - 0.5) * 0.5 }
    Snd.play('stlong', { vol: 0.8, jitter: 0 }); Snd.play('thud', { vol: 0.8, jitter: 0 })
    document.body.classList.add('shake')
    await wait(850)
    ui.scare = null; document.body.classList.remove('shake')
    $('dark').style.opacity = 1; await wait(120); $('dark').style.opacity = 0
  }

  async function check(k) {
    if (!V || ui.busy || ui.done.has(k) || ui.decided) return
    const v = V, my = token
    ui.done.add(k); ui.busy = true; setChecks(false); if (k !== 'talk') chatMode(false)   // 名前と住所は雑談の中から聞くので、雑談の並びのまま
    if (!(ui.tut >= 0 && ui.tut <= 1)) ui.pat -= CFG.checkCost
    const p = LgP(v), t = tx()
    if (k === 'talk') {
      setSub(t.ask, '…'); await wait(1300); if (my !== token) return
      setSub(t.ask, answer(v))
      if (ui.tut === 1) tutStep(2)
      await wait(900)
    } else if (k === 'palm') {
      setSub(t.askHand, '…'); await wait(800); if (my !== token) return
      if (p.child) { setSub(t.askHand, '……'); await wait(1600) }
      else {
        ui.palm = Lg.shows(v, 'palm') ? 'h_four' : 'h_normal'; ui.nails = Lg.shows(v, 'nails')
        ui.view = 'palm'; Snd.play('st', { vol: 0.18 })
        setSub(t.palmQ, '')
        await wait(1100); if (my !== token) return
        const said = Lg.reason(v, 'palm') === 'seen' && p.q ? p.q[lang] : ''
        setSub(ui.palm === 'h_four' ? t.palmFour : ui.nails ? t.palmNails : t.palmOk, said)
        await wait(2200); if (my !== token) return
        ui.view = 'cam'
      }
    } else if (k === 'light') {
      Snd.play('key', { vol: 0.5, rate: 1.4 }); ui.light = 1; $('cLight').classList.add('on')
      await wait(2700); if (my !== token) return
      ui.light = 0; $('cLight').classList.remove('on')
    } else if (k === 'peep') {
      Snd.play('inStep', { vol: 0.6 })
      $('peep').hidden = false; peepOn = true
      if (ui.sc && ui.sc.type === 'peep' && !ui.sc.done) { await wait(900); if (my !== token) return; await scare('peep', ui.sc); if (my !== token) return; await wait(500) }
      else await wait(2600)
      if (my !== token) return
      $('peep').hidden = true; peepOn = false
    }
    if (my !== token) return
    ui.busy = false; setChecks(true)
  }
  let peepOn = false

  // 外に残された人。人間を断ると悲鳴が聞こえやすい。生命体も人の声をまねるので、聞こえても人間とは限らない
  async function outside(v) {
    const human = !v.creature, p = LgP(v)
    ui.view = 'porch'
    const hit = Math.random() < (human ? 0.75 : 0.35)
    if (hit) {
      await wait(500)
      if (p.sex === 'c') Snd.play('scr_c', { vol: 0.7, dest: 'muf' }); else Snd.play('scr_' + p.sex, { vol: 0.6, dest: 'muf', jitter: 0 })
      ui.glitchOn = 1; await wait(500); Snd.play('thud', { vol: 0.5, dest: 'muf' }); await wait(700)
      ui.glitchOn = 0; Snd.play('thud', { vol: 0.35, dest: 'muf', delay: 0.2 }); await wait(700)
    } else { Snd.play('away', { vol: 0.35, dest: 'muf' }); await wait(1600) }
    ui.view = 'idle'
  }

  async function decide(act) {
    if (!V || ui.decided) return
    if (act === 'open' && S.inside.length >= CFG.cap) return
    if (ui.tut >= 0 && ui.tut < 3) return
    const v = V; ui.decided = true; token++; ui.busy = true; setChecks(false); chatMode(false)
    $('peep').hidden = true; peepOn = false; ui.light = 0; $('cLight').classList.remove('on')
    if (ui.tut === 3) tutDone()
    const stay = S.i === S.stayAt
    if (act === 'open') {
      Snd.play('unlock', { vol: 0.9 }); setSub('', '')
      if (!stay) for (let k = 0; k <= 10; k++) { ui.enter = k / 10; await wait(45) }
      else await wait(500)
      ui.enter = 0
      Lg.decide(S, v, 'open')
      if (!stay) ui.view = 'idle'
      Snd.play('close', { vol: 0.7, delay: 0.3 }); Snd.play('inStep', { vol: 0.5, delay: 0.8 }); Snd.play('inStep', { vol: 0.45, delay: 1.2 })
    } else if (act === 'hang') {
      setSub('', '')
      if (!stay) for (let k = 0; k <= 8; k++) { ui.off = k / 8; await wait(30) }
      ui.off = 0
      Lg.decide(S, v, 'hang')
      if (!stay) ui.view = 'idle'
      Snd.play('away', { vol: 0.35, delay: 0.7, dest: 'muf' }); Snd.play('away', { vol: 0.3, delay: 1.25, dest: 'muf' })
    } else {
      setSub('', '')
      if (!stay) { for (let k = 0; k <= 30; k++) { ui.leave = k / 30; await wait(40) } ui.leave = 0; ui.view = 'idle' }
      Lg.decide(S, v, 'timeout')
      Snd.play('away', { vol: 0.3, dest: 'muf' })
    }
    if (act === 'hang' && S.rage === v.uid) return rageEnd(v)
    renderStrip()
    if (stay) {
      // 帰った（入れた）はずの顔が、モニターに残っている
      ui.stay = true; ui.view = 'cam'; Snd.duck(0.03, 4.2); window.__scares.push('stay')
      await wait(3600)
      ui.glitchOn = 1; Snd.play('stlong', { vol: 0.35, jitter: 0 }); Snd.play('thud', { vol: 0.6 }); await wait(260)
      ui.glitchOn = 0; ui.stay = false; ui.view = 'idle'
    }
    V = null; renderStrip()
    if (ui.sc && ui.sc.type === 'idle' && !ui.sc.done) { await wait(700 + Math.random() * 1200); await scare('mon', ui.sc) }
    else if (ui.sc && !ui.sc.done && ui.sc.at === S.i) {   // 使われなかった驚かし（のぞかない・すぐ決めた）は、次の人の後ろへ回す。最後の人ならその場で
      let k = S.i + 1; while (k < S.list.length && S.scares.some(q => !q.done && q.at === k)) k++
      if (k >= S.list.length) { await wait(800); await scare('mon', ui.sc) } else { ui.sc.done = true; S.scares.push({ at: k, type: 'idle' }) }
    }
    afterVisit(v, act)
  }


  // 断られ続けた人間が逆上して扉を破る。叩く→沈黙→破られて、顔が画面いっぱいに迫る
  async function rageEnd(v) {
    token++; S.ended = true; ui.busy = true; setChecks(false); chatMode(false); ui.gap = false
    const sub = tx().rageSub
    window.__scares.push('rage')
    // 2026-12-20 キレた顔の寄り（art/genrage.sh で作った img/r_*.webp）。扉が破られるまでの数秒で読む。読めなければ今の顔を寄せて使う
    const rIm = new Image(); rIm.src = 'img/r_' + v.pid.slice(2) + '.webp'
    ui.off = 0; ui.view = 'cam'; V = v; bed(false)
    await wait(900)
    setSub('', sub[0]); Snd.play('knock', { vol: 0.8 }); await wait(1300)
    setSub('', sub[1])
    for (let k = 0; k < 6; k++) { Snd.play('knock', { vol: 0.75 + k * 0.05 }); if (k > 2) document.body.classList.add('shake'); await wait(560 - k * 70) }
    setSub('', sub[2])
    for (let k = 0; k < 3; k++) { Snd.play('thud', { vol: 0.95, jitter: 0 }); document.body.classList.add('shake'); await wait(260); document.body.classList.remove('shake'); await wait(210 - k * 40) }
    // 沈黙。音が全部消え、モニターが落ちる
    document.body.classList.remove('shake'); setSub('', ''); Snd.duck(0.01, 6)
    ui.view = 'off'; V = null; await wait(2300)
    // 破られる
    const rg = $('rage'), cv = $('rageCv'), x = cv.getContext('2d'), im = IMG[v.pid], e = EYE(v.pid)
    const W = cv.width = 360, H = cv.height = Math.round(360 * (innerHeight / innerWidth))
    rg.hidden = false
    const t0 = performance.now(); let run = true
    const draw = () => {
      if (!run) return
      const a = (performance.now() - t0) / 1000
      const k = Math.min(1, a / 0.16), ease = 1 - (1 - k) * (1 - k) * (1 - k)
      x.fillStyle = '#050000'; x.fillRect(0, 0, W, H)
      if (rIm.complete && rIm.naturalWidth) {   // 画面全体に叩きつけ、ゆっくり迫る
        const z = (a < 0.1 ? 1.5 - 0.45 * (1 - (1 - a / 0.1) ** 3) : 1.05 + (a - 0.1) * 0.05) , s = Math.max(W / rIm.naturalWidth, H / rIm.naturalHeight) * z
        const dw = rIm.naturalWidth * s, dh = rIm.naturalHeight * s, j = 18 * (1 - Math.min(1, a / 1.4))
        x.drawImage(rIm, (W - dw) / 2 + (Math.random() - 0.5) * j, (H - dh) / 2 + (Math.random() - 0.5) * j, dw, dh)
      } else if (im && im.naturalWidth) {
        const iw = im.naturalWidth, ih = im.naturalHeight, span = Math.max(0.04, e[2] - e[0]) * iw
        const cx = (e[0] + e[2]) / 2 * iw, cy = e[1] * ih + span * 0.85
        const sw = span * (7.5 - 4.4 * ease - a * 0.45), sh = sw * H / W
        const j = 14 * (1 - Math.min(1, a / 1.4))
        x.drawImage(im, cx - sw / 2, cy - sh * 0.5, sw, sh, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j, W, H)
      }
      x.fillStyle = `rgba(150,0,0,${0.42 - ease * 0.16})`; x.globalCompositeOperation = 'multiply'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'
      if (a < 0.12) { x.fillStyle = `rgba(255,255,255,${0.9 - a * 7})`; x.fillRect(0, 0, W, H) }
      const g = x.createRadialGradient(W / 2, H * 0.45, W * 0.2, W / 2, H * 0.45, W * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.85)'); x.fillStyle = g; x.fillRect(0, 0, W, H)
      requestAnimationFrame(draw)
    }
    Snd.duck(1, 0.1); Snd.play('doorbreak', { vol: 1, jitter: 0 }); Snd.play('thud', { vol: 0.95, jitter: 0 }); Snd.play('roar', { vol: 1, jitter: 0, delay: 0.08 })
    document.body.classList.add('shake'); draw(); window.__rageShown = true
    await wait(2300); window.__rageShot && await window.__rageShot()
    await wait(300); document.body.classList.remove('shake')
    const d = $('dark'); d.style.transition = 'opacity .25s'; d.style.opacity = 1; await wait(500)
    run = false; rg.hidden = true; $('roster').hidden = true; d.style.opacity = 0; d.style.transition = ''
    showEnd('rage')
  }

  async function afterVisit(v, act) {
    if (act !== 'open') await outside(v)
    const ev = Lg.afterVisit(S)
    await wait(600)
    if (ev.length) { Snd.play('inStep', { vol: 0.45, dest: 'muf' }); await wait(700); Snd.play('thud', { vol: 0.5, dest: 'muf' }); await flicker(); await wait(500) }
    if (S.i === S.knockAfter) await knockScene()
    if (S.ended) return
    if (!(await gap())) return
    if (S.ended) return
    if (S.i + 1 >= S.list.length) return finish()
    const nv = Lg.next(S); visit(nv)
  }
  async function flicker() {
    const d = $('dark')
    for (const [o, ms] of [[0.85, 70], [0, 90], [0.9, 120], [0.2, 60], [0.95, 220], [0, 0]]) { d.style.opacity = o; await wait(ms) }
  }
  // 誰も映っていないのに、ノックだけが続く。止んだあと、ノックは家の中から
  async function knockScene() {
    window.__scares.push('knock')
    ui.view = 'porch'; ui.busy = true; setChecks(false)
    Snd.play('bell', { vol: 0.8, jitter: 0 }); await wait(1400)
    for (let k = 0; k < 6; k++) { Snd.play('knock', { vol: 0.55 + k * 0.07 }); await wait(780 - k * 80) }
    Snd.duck(0.03, 4); ui.view = 'porch'; await wait(2600)
    Snd.play('knock', { vol: 0.5, dest: 'muf', jitter: 0 }); await wait(500); Snd.play('inStep', { vol: 0.5, dest: 'muf' })
    await flicker(); ui.view = 'idle'; await wait(500)
  }

  // ---------- 振り返る（後ろの部屋。入れた人がそこに立っている） ----------
  const room = { on: false, sel: null, RW: 480, RH: 720, atk: null, fade: null, busy: false, lay: [], seen: 0, lines: {}, last: false }
  const rcv = $('roomCv'), rx = rcv.getContext('2d'), rfx = document.createElement('canvas'), rfxx = rfx.getContext('2d')
  window.__room = room
  function canTurn() { return scr === 'vPlay' && !!S && !S.ended && !room.on && ui.tut < 0 && !starting && (ui.gap || (!!V && !ui.busy && !ui.decided)) }
  function fitRoom() {
    const w = rcv.clientWidth || innerWidth, h = rcv.clientHeight || innerHeight
    room.RW = Math.round(Math.max(360, Math.min(900, w))); room.RH = Math.round(room.RW * h / w)
    if (rcv.width !== room.RW) rcv.width = room.RW
    if (rcv.height !== room.RH) rcv.height = room.RH
    if (rfx.width !== room.RW || rfx.height !== room.RH) { rfx.width = room.RW; rfx.height = room.RH }
  }
  const BACK = [0.22, 0.78, 0.5, 0.36, 0.64]
  // 最後に入れた人が一番近く（すぐ後ろ）に立つ。ほかの人は奥。人間は2回目からソファの高さに座る。変な生命体は見るたびに近づく
  function roomLayout() {
    const RW = room.RW, RH = room.RH
    const ppl = S.inside.slice().sort((a, b) => b.at - a.at)
    if (room.atk) { const k = ppl.indexOf(room.atk.q); if (k > 0) { ppl.splice(k, 1); ppl.unshift(room.atk.q) } }
    return ppl.map((q, k) => {
      const im = IMG[q.pid], ar = im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : 1.07, tall = ar > 1.3
      let w, bottom, cx
      if (k === 0) { w = tall ? Math.min(RW * 0.62, RH * 0.82 / ar) : Math.min(RW * 0.98, RH * 0.7 / ar); bottom = RH * (tall ? 1.0 : 1.04); cx = RW * 0.54 }
      else {
        w = RW * (tall ? 0.2 : 0.3); bottom = RH * 0.6; cx = RW * BACK[(k - 1) % BACK.length]
        if (!q.creature && q.looks > 1) bottom += w * ar * 0.1
        if (q.creature && q.odd) { const g = 1 + Math.min(4, q.looks) * 0.13; w *= g; bottom += RH * 0.05 * Math.min(4, q.looks) }
      }
      const h = w * ar
      return { q, x: cx - w / 2, y: bottom - h, w, h, near: k === 0 }
    })
  }
  // 食べられた跡: 上半身が無く、胴の下だけが暗がりに残る。床に黒い溜まり（直接の描写はしない）
  function drawRemains(x, e, k) {
    const RW = room.RW, RH = room.RH, im = IMG[e.pid]; if (!im) return
    const cx = RW * [0.3, 0.72, 0.5][k % 3], fy = RH * (0.74 + (k % 2) * 0.05), w = RW * 0.34, ar = im.naturalHeight / im.naturalWidth, h = w * ar
    x.fillStyle = 'rgba(22,3,5,.85)'; x.beginPath(); x.ellipse(cx, fy, w * 0.62, w * 0.12, 0, 0, 7); x.fill()
    x.save(); x.beginPath()
    const top = fy - h * 0.3
    x.moveTo(cx - w / 2, fy); for (let i = 0; i <= 10; i++) x.lineTo(cx - w / 2 + w * i / 10, top + ((i * 37 + e.uid * 13) % 11) * h * 0.012); x.lineTo(cx + w / 2, fy); x.closePath(); x.clip()
    x.drawImage(im, cx - w / 2, fy - h * 0.98, w, h)
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(2,4,8,.8)'; x.fillRect(cx - w, top - 10, w * 2, h)
    x.restore()
    x.fillStyle = 'rgba(14,2,4,.9)'; x.beginPath(); x.ellipse(cx, top + h * 0.02, w * 0.42, w * 0.05, 0, 0, 7); x.fill()
  }
  function stainAt(x, q, R) {
    const e = EYE(q.pid), D = (e[2] - e[0]) * R.w, cx = R.x + R.w * (e[0] + e[2]) / 2, cy = R.y + R.h * e[1]
    x.fillStyle = 'rgba(34,4,6,.55)'
    if (q.creature) { const my = cy + D * 1.02
      x.save(); x.globalCompositeOperation = 'multiply'
      for (const [ox, oy, rx, ry] of [[0, 0, .3, .07], [-.18, .05, .1, .05], [.16, .04, .12, .05], [-.08, .1, .035, .22], [.1, .09, .03, .16], [.02, .12, .025, .3]]) { x.beginPath(); x.ellipse(cx + ox * D, my + oy * D + ry * D * 0.5, rx * D, ry * D, 0, 0, 7); x.fill() }
      x.restore() }
    else { const sy = R.y + R.h * 0.82; for (const [ox, oy, r] of [[-.3, 0, .4], [-.1, .2, .25]]) { x.beginPath(); x.ellipse(cx + ox * D, sy + oy * D, r * D, r * D * .6, 0, 0, 7); x.fill() } }
  }
  function drawRoom(t) {
    const x = rx, RW = room.RW, RH = room.RH
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
    if (room.atk && room.atk.lunge) { scareFrame(x, RW, RH, t, { pid: room.atk.q.pid, t0: room.atk.lunge, tilt: room.atk.tilt }); return }
    x.fillStyle = '#020306'; x.fillRect(0, 0, RW, RH)
    if (IMG.bg_living) cover(x, IMG.bg_living, RW, RH)
    x.fillStyle = 'rgba(0,3,10,.5)'; x.fillRect(0, 0, RW, RH)
    S.eaten.forEach((e, k) => drawRemains(x, e, k))
    const lay = room.lay = roomLayout()
    for (let k = lay.length - 1; k >= 0; k--) {
      const L = lay[k], q = L.q, still = q.creature, sel = room.sel === q.uid
      rfxx.setTransform(1, 0, 0, 1, 0, 0); rfxx.globalCompositeOperation = 'source-over'; rfxx.clearRect(0, 0, RW, RH)
      const R = { x: L.x + (!q.creature ? Math.sin(t / 1000 * 38 + q.uid) * L.w * 0.004 : 0), y: L.y, w: L.w, h: L.h }
      const blink = !q.creature && ((t + q.uid * 777) % 3300) < 130
      if (room.fade && room.fade.uid === q.uid) rfxx.globalAlpha = Math.max(0, 1 - (t - room.fade.t0) / 800)
      drawPerson(rfxx, q.pid, R, t, still, blink, false, false, { eyes: q.signs.includes('eyes'), pale: q.signs.includes('pale') })
      rfxx.globalAlpha = 1
      if (q.stain) stainAt(rfxx, q, R)
      // 絵の四角い背景が見えないよう、体の形の楕円でぼかして切り抜く
      rfxx.globalCompositeOperation = 'destination-in'
      rfxx.save(); rfxx.translate(R.x + R.w / 2, R.y + R.h * (L.near ? 0.62 : 0.55)); rfxx.scale(1, 1.25)
      const mg = rfxx.createRadialGradient(0, 0, R.w * (L.near ? 0.3 : 0.2), 0, 0, R.w * (L.near ? 0.62 : 0.5)); mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(1, 'rgba(0,0,0,0)')
      rfxx.fillStyle = mg; rfxx.fillRect(-R.w, -R.h, R.w * 2, R.h * 2); rfxx.restore()
      rfxx.globalCompositeOperation = 'source-atop'
      rfxx.fillStyle = `rgba(0,4,12,${(L.near ? 0.42 : 0.62) - (sel ? 0.16 : 0)})`; rfxx.fillRect(0, 0, RW, RH)
      rfxx.fillStyle = 'rgba(60,90,140,.12)'; rfxx.fillRect(0, 0, RW, RH)
      x.drawImage(rfx, 0, 0)
    }
    x.globalAlpha = 0.1; x.imageSmoothingEnabled = false; x.drawImage(noise[(t / 60 | 0) % 4], 0, 0, RW, RH); x.imageSmoothingEnabled = true; x.globalAlpha = 1
    const g = x.createRadialGradient(RW / 2, RH * 0.45, RH * 0.25, RW / 2, RH * 0.45, RH * 0.8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)'); x.fillStyle = g; x.fillRect(0, 0, RW, RH)
  }
  const pickR = a => a[Math.floor(Math.random() * a.length)]
  // 振り返った時の台詞（入れた人）と、主人公の心の声。同じ回の間は変わらない
  function roomLines(q) {
    const t = tx(), key = (q ? q.uid : 'x') + ':' + room.look + ':' + lang
    if (room.lines[key]) return room.lines[key]
    let them = '', me
    if (!q) me = S.eaten.length ? t.innerBody : t.innerEmpty
    else {
      const p = Lg.P(q.pid), scared = S.eaten.some(e => e.at >= S.i - 1)
      if (p.child) them = pickR(t.childH)
      else if (q.creature) them = q.ate && Math.random() < 0.5 ? pickR(t.fullC) : scared && Math.random() < 0.5 ? pickR(t.scaredH) : Math.random() < 0.5 ? pickR(t.thanksC) : pickR(t.thanksH)
      else {
        const g = q.signs.find(k => q.why && q.why[k] && q.why[k] !== 'seen')
        them = scared ? pickR(t.scaredH) : g && Math.random() < 0.6 ? REASON[g][q.why[g].n][LI[lang]] : pickR(t.thanksH)
      }
      const vis = q.signs.includes('eyes') ? t.innerEyes : q.signs.includes('pale') ? t.innerPale : ''
      me = q.stain ? (q.creature ? t.innerStain : t.innerStainH) : q.odd ? pickR(t.innerOdd) : vis && Math.random() < 0.6 ? vis : pickR(t.innerH)
      if (room.newBody && !room.bodyShown) { me = t.innerBody + ' ' + me; room.bodyShown = true }
    }
    return (room.lines[key] = [them, me])
  }
  function showLines() {
    const q = S.inside.find(x => x.uid === room.sel) || null
    const [a, b] = roomLines(q)
    $('rsThem').textContent = a; $('rsMe').textContent = b
    $('bExpel').disabled = !q || room.busy || !!room.atk
  }
  async function turn() {
    if (!canTurn()) return
    room.on = true; ui.turned = true; room.atk = null; room.fade = null; room.busy = false; room.look = (room.look || 0) + 1
    room.newBody = S.eaten.length > room.seen; room.bodyShown = false; room.seen = S.eaten.length
    fitRoom(); $('room').hidden = false; void $('room').offsetWidth; $('room').classList.add('on'); fitRoom()
    Snd.play('inStep', { vol: 0.4 })
    // 荒い息が聞こえている間に振り返ると、腹をすかせた化け物に襲われることがある。息が止んだ後や、待ち時間の外なら襲われない
    const r = Lg.look(S, !(ui.gap && ui.breathing))
    if (r && r.attack) return attack(r.attack)
    const lay = roomLayout(); room.sel = lay.length ? lay[0].q.uid : null
    showLines()
  }
  function closeRoom() { room.on = false; ui.turned = false; room.atk = null; room.fade = null; $('room').classList.remove('on'); $('room').hidden = true }
  async function front() {
    if (!room.on || room.atk || room.busy) return
    $('room').classList.remove('on'); room.busy = true; await wait(250); room.busy = false; closeRoom()
  }
  // 腹をすかせた生命体を見た。すぐか、少し間を置いて飛びかかる。直前は音を消す
  async function attack(q) {
    token++; S.ended = true; ui.busy = true; setChecks(false); chatMode(false); V = null; ui.gap = false
    Snd.duck(0.02, 4); bed(false)
    room.atk = { q, delay: Math.random() < 0.5 ? 350 : 1300 + Math.random() * 900, tilt: (Math.random() - 0.5) * 0.4 }
    room.sel = q.uid; $('rsThem').textContent = ''; $('rsMe').textContent = ''; $('bExpel').disabled = true; $('bFront').disabled = true
    await wait(room.atk.delay)
    room.atk.lunge = clk.t; window.__scares.push('behind')
    Snd.play('stlong', { vol: 0.85, jitter: 0 }); Snd.play('thud', { vol: 0.85, jitter: 0 }); document.body.classList.add('shake')
    await wait(1100); document.body.classList.remove('shake')
    const d = $('dark'); d.style.opacity = 1; await wait(900)
    closeRoom(); $('bFront').disabled = false; d.style.opacity = 0
    $('roster').hidden = true
    showEnd('behind')
  }
  async function expelSel() {
    if (!room.on || room.busy || room.atk) return
    const q = S.inside.find(x => x.uid === room.sel); if (!q) return
    room.busy = true; $('bExpel').disabled = true
    const t = tx(), p = Lg.P(q.pid)
    $('rsThem').textContent = q.creature ? t.expelC : t.expelH; $('rsMe').textContent = ''
    Snd.play('unlock', { vol: 0.8 })
    room.fade = { uid: q.uid, t0: clk.t }
    await wait(1000); if (!room.on) return
    Lg.expel(S, q.uid); room.fade = null; renderStrip()
    Snd.play('close', { vol: 0.75 })
    await wait(600)
    if (!q.creature && Math.random() < 0.75) { if (p.sex === 'c') Snd.play('scr_c', { vol: 0.6, dest: 'muf' }); else Snd.play('scr_' + p.sex, { vol: 0.5, dest: 'muf', jitter: 0 }); await wait(500); Snd.play('thud', { vol: 0.45, dest: 'muf' }) }
    else Snd.play('away', { vol: 0.35, dest: 'muf' })
    await wait(700)
    room.busy = false
    const lay = roomLayout(); room.sel = lay.length ? lay[0].q.uid : null
    showLines()
  }
  rcv.addEventListener('click', e => {
    if (!room.on || room.atk || room.busy) return
    const r = rcv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * room.RW, py = (e.clientY - r.top) / r.height * room.RH
    // 奥の人を先に当てる（手前の人は大きいので最後）
    const hit = room.lay.slice(1).find(L => px > L.x + L.w * 0.15 && px < L.x + L.w * 0.85 && py > L.y && py < L.y + L.h) || (room.lay[0] && px > room.lay[0].x && px < room.lay[0].x + room.lay[0].w && py > room.lay[0].y ? room.lay[0] : null)
    if (hit && hit.q.uid !== room.sel) { room.sel = hit.q.uid; showLines() }
  })
  $('bTurn').onclick = () => turn(); $('bFront').onclick = () => front(); $('bExpel').onclick = () => expelSel()

  // 訪問と訪問の間の静かな時間。後ろの部屋で物音がする。見ていない間に、腹をすかせた生命体が中の人を食べる
  async function gap() {
    ui.gap = true; const br = Lg.gapStart(S); ui.breathing = br
    const len = (CFG.gap[0] + Math.random() * (CFG.gap[1] - CFG.gap[0])) * 1000
    const eatAt = len * (0.4 + Math.random() * 0.35), noiseAt = Math.random() < 0.5 ? len * (0.15 + Math.random() * 0.7) : -1
    // 腹をすかせた化け物がいる時は、食べるまで後ろから荒い息が聞こえる（見る前に聞かせる）
    let bs = null
    const stopBreath = () => { if (ui.breathing) { $('bTurn').classList.remove('hold'); if (!room.on) setSub('', '') } ui.breathing = false; if (bs && bs.g) { try { const c = Snd.ctx, g = bs.g.gain; g.setTargetAtTime(0, c.currentTime, 0.15); bs.s.stop(c.currentTime + 0.6) } catch (e) {} } bs = null }
    if (br) { const s = Snd.play('breath', { vol: 0.55, dest: 'muf', jitter: 0, offset: Math.random() * 10 }); bs = s ? { s, g: s.__g } : null; window.__breaths = (window.__breaths || 0) + 1; $('bTurn').classList.add('hold'); if (!room.on) setSub('', tx().breathSub, 'breath') }
    if (room.on) { const r = Lg.look(S, !br); if (r && r.attack) { stopBreath(); attack(r.attack); return false } }
    let el = 0, ate = false, noised = false
    const cue = () => { const b = $('bTurn'); b.classList.add('cue'); setTimeout(() => b.classList.remove('cue'), 3500) }
    while (el < len) {
      await wait(250); el += 250
      if (S.ended) { stopBreath(); return false }
      if (!ate && el >= eatAt) {
        ate = true; stopBreath()
        if (!room.on) { const ev = Lg.eat(S); if (ev.length) { window.__eats = (window.__eats || 0) + ev.length; Snd.play('thud', { vol: 0.5, dest: 'muf' }); Snd.play('inStep', { vol: 0.35, dest: 'muf', delay: 0.35 }); renderStrip(); cue() } }
      }
      if (!noised && noiseAt >= 0 && el >= noiseAt) { noised = true; if (!room.on) { Snd.play(Math.random() < 0.5 ? 'inStep' : 'thud', { vol: 0.3, dest: 'muf' }); cue() } }
    }
    ui.gap = false
    return true
  }

  // ---------- 終わり: 5時半の停電 ----------
  async function finish() {
    if (S.ended) return; S.ended = true
    if (room.on) closeRoom(); ui.gap = false
    token++; V = null; ui.busy = true; setChecks(false); chatMode(false); ui.stay = false
    const end = Lg.ending(S); setSub('', '')
    // 停電。音が全部消え、モニターが家の中のカメラに切り替わる
    ui.clockFix = '5:30'; ui.view = 'idle'
    bed(false); Snd.play('thud', { vol: 0.9 }); Snd.play('close', { vol: 0.6, delay: 0.1 })
    const d = $('dark'); d.style.transition = 'none'; d.style.opacity = 1; await wait(1900)
    Snd.play('key', { vol: 0.5, rate: 0.7 }); d.style.transition = ''; d.style.opacity = 0; ui.view = 'off'; await wait(1100)
    const order = Lg.revealOrder(S)
    let n = 0
    for (const q of order) {
      n++
      ui.fin = { q, t0: clk.t, n, of: order.length, tilt: (q.uid % 2 ? 1 : -1) * 0.2, hand: q.uid % 3 === 0 }
      ui.view = 'fin'
      if (q.creature) {
        Snd.play('inStep', { vol: 0.5, dest: 'muf' })
        await wait(2500); window.__scares.push('reveal')
        Snd.play('stlong', { vol: 0.85, jitter: 0 }); Snd.play('thud', { vol: 0.85, jitter: 0 }); document.body.classList.add('shake')
        await wait(1100); document.body.classList.remove('shake')
        ui.view = 'off'; await wait(900)
      } else {
        Snd.play('inStep', { vol: 0.35, dest: 'muf' })
        await wait(3000); ui.view = 'off'; await wait(500)
      }
    }
    if (!order.length) { ui.fin = { q: null, t0: clk.t, n: 1, of: 1 }; ui.view = 'fin'; await wait(2200); ui.view = 'off'; await wait(500) }
    if (end === 'spread' || end === 'alone') {
      // 断った人たちが玄関に集まる。目が光っている。玄関が破られる
      const seen = S.refused.map(r => r.pid).filter(id => !Lg.P(id).child)
      const ids = (seen.length ? seen : PEOPLE.slice(0, 6).map(p => p.id)).slice(-7)
      ui.crowd = ids.map((pid, k) => ({ pid, x: 20 + (k * 67) % 420 - 20, y: MH * 0.08 + (k % 3) * 22, s: MH * (0.9 - (k % 3) * 0.12), a: 0.55 + (k % 2) * 0.2 }))
      ui.view = 'crowd'
      for (let k = 0; k < 6; k++) { Snd.play('knock', { vol: 0.5 + k * 0.08 }); await wait(700 - k * 90) }
      Snd.play('thud', { vol: 0.95 }); Snd.play('thud', { vol: 0.9, delay: 0.25 }); Snd.play('stlong', { vol: 0.7 }); document.body.classList.add('shake')
      await wait(1300); document.body.classList.remove('shake'); ui.view = 'off'; await wait(700)
    } else if (GOOD[end]) {
      ui.clockFix = ''; ui.view = 'idle'; Snd.play('rooster', { vol: 0.6, delay: 0.6, dest: 'muf' })
      await wait(2600)
    } else { await wait(600) }
    $('roster').hidden = true
    showEnd(end)
  }
  function showEnd(end) {
    const t = tx(), H = Lg.count(S).H
    const got = store.get('mi_ends', []); if (!got.includes(end)) { got.push(end); store.set('mi_ends', got) }
    $('vEnd').style.backgroundImage = `url(img/${GOOD[end] ? 'bg_dawn' : 'bg_dark'}.webp?v=1)`
    $('eTime').textContent = GOOD[end] ? '6:00' : '5:31'
    { const eh = $('eH'); eh.textContent = ''; t.endH[end].replace(/([、，,])/g, '$1|').split('|').forEach(w => { const sp = document.createElement('span'); sp.style.display = 'inline-block'; sp.textContent = w; eh.appendChild(sp) }) } $('eL').textContent = t.endL[end]
    $('eN').textContent = H
    $('eDots').innerHTML = Array.from({ length: CFG.cap }, (_, k) => `<i class="${k < H ? 'on' : ''}"></i>`).join('')
    $('eEnds').innerHTML = `<span>${t.found} ${got.length}/${ENDINGS.length}</span>` + ENDINGS.map(e => `<i class="${got.includes(e) ? 'on' : ''}${e === end ? ' now' : ''}"></i>`).join('')
    S.end = end; bed(false)
    show('vEnd'); renderEnds()
    window.TM && TM.end && TM.end(H, !!GOOD[end])
    lockTap()
  }
  let tapLock = 0
  function lockTap() { tapLock = performance.now() + 500 }
  const ok = () => performance.now() > tapLock

  // ---------- 初めての案内 ----------
  function tutStep(n) {
    if (n === 0 && ui.zoom) n = 1
    ui.tut = n; const el = $('tut')
    const tgt = [$('scr'), $('barChat').hidden ? $('cChat') : $('cT_name'), $('bRoster'), $('dec')][n]
    el.hidden = false; el.querySelector('.tx').textContent = tx().tut[n]
    const r = tgt.getBoundingClientRect(), f = el.querySelector('.f'), b = el.querySelector('.tx')
    f.style.left = (r.left + r.width / 2 - 22) + 'px'; f.style.top = (r.top + r.height / 2 - 22) + 'px'
    b.style.left = Math.max(8, Math.min(innerWidth - 220, r.left + r.width / 2 - 90)) + 'px'
    b.style.top = (n === 2 ? r.bottom + 10 : r.top - 40) + 'px'
    setChecks(true)
  }
  function tutDone() { ui.tut = -1; $('tut').hidden = true; store.set('mi_tut', 1); setChecks(!ui.decided) }

  // ---------- 導入: 「出る」を押したあとのひとりごと。語りが終わってからインターホンの画面がアップになる ----------
  let introGo = null, introSkip = false
  async function intro() {
    const first = !store.get('mi_intro', 0), t = tx()
    show('vIntro'); introSkip = false
    const mini = $('inMini'), st = $('inStage'), tx_ = $('inTx')
    st.classList.remove('zoom'); mini.classList.remove('ring'); tx_.classList.remove('on')
    $('inSkip').hidden = first
    for (let i = 0; i < t.intro.length && !introSkip; i++) {
      tx_.classList.remove('on'); await wait(300)
      tx_.textContent = t.intro[i]; tx_.classList.add('on')
      const tap = new Promise(ok => { introGo = ok }), t0 = clk.t
      const need = 600
      await Promise.race([wait(2400 + t.intro[i].length * 85), tap.then(() => wait(0))])
      introGo = null
      void need; void t0
    }
    store.set('mi_intro', 1)
    if (!introSkip) {
      tx_.classList.remove('on')
      // 鳴る → 画面が寄る
      Snd.play('bell', { vol: 0.85, jitter: 0 }); mini.classList.add('ring'); await wait(900)
      const r = mini.getBoundingClientRect(); st.style.setProperty('--ox', (r.left + r.width / 2) + 'px'); st.style.setProperty('--oy', (r.top + r.height / 2) + 'px'); void st.offsetWidth
      st.classList.add('zoom'); $('inVig').style.opacity = 0; await wait(1300)
    }
    $('inVig').style.opacity = ''
  }
  $('vIntro').addEventListener('click', e => { if (e.target.id === 'inSkip') { introSkip = true; if (introGo) introGo(); return } if (introGo && performance.now() > introTap) { introTap = performance.now() + 450; introGo() } })
  let introTap = 0

  // ---------- 始める ----------
  let starting = false
  async function start() {
    if (starting) return; starting = true
    try {
      Snd.init(); bed(true)
      const seed = +qs.get('seed') || (Date.now() % 1e9)
      const tutorial = !store.get('mi_tut', 0) && qs.get('tut') !== '0'
      S = Lg.newNight(seed, { tutorial }); ui.clockFix = ''; ui.fin = null; ui.scare = null
      closeRoom(); ui.gap = false; room.seen = 0; room.lines = {}; room.look = 0; window.__eats = 0
      window.__scares = []
      window.TM && TM.start && TM.start()
      ui.view = 'idle'; ui.tut = -1; setSub('', ''); setChecks(false); chatMode(false)
      if (qs.get('intro') !== '0') await intro()
      show('vPlay'); renderStrip()
      await wait(1500)
      visit(Lg.next(S))
    } finally { starting = false }
  }

  // ---------- 操作 ----------
  $('bStart').onclick = () => { if (ok()) start() }
  $('bAgain').onclick = () => { if (ok()) start() }
  $('scr').addEventListener('click', () => {
    if (!V || ui.view !== 'cam') return
    ui.zoom = ui.zoom ? 0 : 1
    if (ui.tut === 0) tutStep(1)
  })
  $('cT_name').onclick = () => check('talk'); $('cHand').onclick = () => check('palm'); $('cLight').onclick = () => check('light'); $('cPeep').onclick = () => check('peep')
  $('cChat').onclick = () => { if (!$('cChat').disabled) chatMode(true) }; $('cBack').onclick = () => chatMode(false)
  for (const k of Lg.TOPICS) $('cT_' + k).onclick = () => chat(k)
  $('bOpen').onclick = () => decide('open'); $('bHang').onclick = () => decide('hang')
  $('peep').onclick = () => {}
  $('bRoster').onclick = () => { $('roster').hidden = false; if (ui.tut === 2) { $('tut').hidden = true } }
  $('rosterX').onclick = $('roster').onclick = e => { if (e.target !== $('roster') && e.currentTarget === $('roster')) return; $('roster').hidden = true; if (ui.tut === 2) tutStep(3) }
  $('bHow').onclick = () => { $('how').hidden = false }
  $('howClose').onclick = () => { $('how').hidden = true }
  function setMute(m) { muted = m; store.set('mi_mute', m); Snd.setMute(m); document.querySelectorAll('.wave').forEach(e => e.style.display = m ? 'none' : ''); document.querySelectorAll('.xx').forEach(e => e.style.display = m ? '' : 'none') }
  $('bMute').onclick = () => { Snd.init(); setMute(!muted) }; $('bMute2').onclick = () => setMute(!muted)
  $('bLang').onclick = e => { const m = $('langMenu'), r = $('bLang').getBoundingClientRect(); m.hidden = !m.hidden; m.style.left = Math.max(8, r.left) + 'px'; m.style.top = Math.max(8, r.top - 140) + 'px'; e.stopPropagation() }
  $('langMenu').addEventListener('click', e => { const l = e.target.dataset.l; if (!l) return; lang = l; store.set('mi_lang', l); try { localStorage.setItem('mi_lang', l) } catch (er) {} applyLang(); $('langMenu').hidden = true })
  document.addEventListener('click', e => { if (!$('langMenu').hidden && !e.target.closest('#langMenu')) $('langMenu').hidden = true })
  $('bPost').onclick = () => {
    const t = tx(), u = 'https://tom3games.com/play/midnight-intercom/'
    const s = t.shareTx(t.endH[S.end].replace(/\|/g, ''), Lg.count(S).H) + '\n' + t.tag
    window.TM && TM.share && TM.share('x')
    window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(((t, c) => /\n#[^\n]*$/.test(t) ? t.replace(/\n(#[^\n]*)$/, '\n' + c + '\n$1') : t + '\n' + c)(s, ({ ja: '作', ko: '제작' }[(document.documentElement.lang || '').slice(0, 2)] || 'by') + ' @ktomo_dev')) + '&url=' + encodeURIComponent(u), '_blank')
  }
  // PC のキー
  addEventListener('keydown', e => {
    if (scr !== 'vPlay') return
    const k = e.key.toLowerCase()
    if (k === 't' || k === 'b') { if (room.on) front(); else turn(); return }
    if (room.on) { if (k === 'x') expelSel(); return }
    if (!$('barChat').hidden && /^[1-6]$/.test(k)) { if (k === '1') check('talk'); else if (k === '6') chatMode(false); else chat(Lg.TOPICS[+k - 2]) } else if (k === '1') chatMode(true); else if (k === '2') check('palm'); else if (k === '3') check('light'); else if (k === '4') check('peep')
    else if (k === 'z' || k === ' ') $('scr').click(); else if (k === 'o') decide('open'); else if (k === 'h') decide('hang')
    else if (k === 'r') $('bRoster').click(); else if (k === 'escape') { $('roster').hidden = true }
  })
  $('grill').innerHTML = '<i></i>'.repeat(9)

  // モニターの縦横比を置き場所に合わせる（横長4:3〜縦長3:4）。X の中で高さが変わっても毎フレーム見る
  let fitKey = ''
  function fitScreen() {
    const b = $('scrBox'), w = b.clientWidth, h = b.clientHeight; if (!w || !h) return
    const k = w + 'x' + h; if (k === fitKey) return; fitKey = k
    const ar = Math.max(0.75, Math.min(4 / 3, h / w))
    const sw = Math.min(w, h / ar), sh = sw * ar
    const sc = $('scr'); sc.style.width = sw + 'px'; sc.style.height = sh + 'px'
    MH = Math.round(MW * ar); if (mon.height !== MH) mon.height = MH
  }
  // ---------- 毎フレーム ----------
  function frame(now) {
    const dt = Math.min(100, now - clk.last); clk.last = now
    if (!clk.paused) step(dt * clk.speed)
    requestAnimationFrame(frame)
  }
  function step(dt) {
    advance(dt)
    const t = clk.t
    if (scr === 'vTitle') { tvTimer += dt; if (tvTimer > 4200) tvShow((tvI + 1) % 4) }
    if (scr === 'vPlay') {
      fitScreen()
      ui.zoomT += ((ui.zoom ? 1 : 0) - ui.zoomT) * Math.min(1, dt / 120)
      if (V && ui.view !== 'idle' && !ui.decided) {
        ui.callT += dt
        if (!(ui.tut >= 0 && ui.tut <= 3)) {
          ui.pat -= dt / 1000
          if (ui.pat < 9 && ui.hurried === 0) { ui.hurried = 1; Snd.play('knock', { vol: 0.55 }); if (!V.doppel && !V.rev) setSub('', tx().hurry[V.uid % 4]) }
          if (ui.pat < 4 && ui.hurried === 1) { ui.hurried = 2; Snd.play('knock', { vol: 0.8 }) }
          if (ui.pat <= 0) decide('timeout')
          // 急に顔が出る（のぞき穴・停電とは別の1回）
          if (ui.sc && ui.sc.type === 'lunge' && !ui.sc.done && ui.callT > ui.lungeAt && ui.pat > 10 && !ui.scare && ui.view === 'cam' && !room.on) scare('mon', ui.sc)
        }
        if (t > ui.blinkAt) { ui.blinkOn = 1; if (t > ui.blinkAt + 140) { ui.blinkOn = 0; ui.blinkAt = t + 2200 + Math.random() * 2600 } }
        if (V && Lg.shows(V, 'glitch') && ui.view === 'cam') {
          if (t > ui.glitchAt) { if (!ui.glitchOn) Snd.play('st', { vol: 0.25 }); ui.glitchOn = 1; if (t > ui.glitchAt + 380) { ui.glitchOn = 0; ui.glitchAt = t + 1700 + Math.random() * 1800 } }
        } else if (ui.view !== 'porch' && !ui.stay) ui.glitchOn = 0
      }
      drawMon(t)
      if (peepOn && V) drawPeep(t)
      if (room.on) { fitRoom(); drawRoom(t) }
      const can = canTurn(); if (can !== room.last) { room.last = can; $('bTurn').disabled = !can }
    }
  }

  // ---------- 読み込み ----------
  const ld = $('ldCv').getContext('2d')
  let ldOn = true
  ;(function ldAnim() { if (!ldOn) return; const d = ld.createImageData(80, 56); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 200; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 } ld.putImageData(d, 0, 0); requestAnimationFrame(ldAnim) })()
  window.__jsUp = true
  applyLang(); setMute(muted); tvShow(0, false)
  const ready = () => { if (!ldOn) return; ldOn = false; $('loading').style.display = 'none'; window.__miReady = true }
  Promise.all(first.map(loadImg)).then(() => { ready(); imgNames.filter(n => !first.includes(n)).forEach(loadImg) })
  setTimeout(ready, 12000)
  requestAnimationFrame(frame)

  // ---------- 検証用の窓口 ----------
  window.mi = {
    get S() { return S }, get V() { return V }, ui, clk, Lg,
    dbg: { pause(b = true) { clk.paused = b }, step(ms) { step(ms) }, speed(x) { clk.speed = x } },
    start, check, chat, decide, finish, outside, turn, front, expelSel, room, canTurn, lang: () => lang,
    rect(id) { const r = $(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } },
  }
})()
