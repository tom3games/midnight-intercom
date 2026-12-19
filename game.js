// 深夜のインターホン 本体
;(function () {
  'use strict'
  const $ = id => document.getElementById(id)
  const Lg = window.Logic
  const qs = new URLSearchParams(location.search)
  let lang = qs.get('lang') || (() => { try { return localStorage.getItem('mi_lang') } catch (e) { return null } })() || (/^ko/.test(navigator.language) ? 'ko' : /^ja/.test(navigator.language) ? 'ja' : 'en')
  if (!T[lang]) lang = 'en'
  const tx = () => T[lang]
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
    st: ['snd/st1.mp3', 'snd/st2.mp3', 'snd/st3.mp3'], stlong: 'snd/stlong.mp3', away: ['snd/stepw1.mp3', 'snd/stepw2.mp3'], inStep: ['snd/stepi1.mp3', 'snd/stepi2.mp3'],
    rooster: 'snd/rooster.mp3',
    out_f: 'voice/out_f.mp3', in_f: 'voice/in_f.mp3', out_m: 'voice/out_m.mp3', in_m: 'voice/in_m.mp3', child: 'voice/child.mp3',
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
    $('cTalkT').textContent = t.bTalk; $('cHandT').textContent = t.bHand; $('cLightT').textContent = t.bLight; $('cPeepT').textContent = t.bPeep
    $('bOpenT').textContent = t.bOpen; $('bHangT').textContent = t.bHang; $('bRosterT').textContent = t.bRoster
    $('rosterH').textContent = t.rosterH; $('livingH').textContent = t.livingH; $('livEmpty').textContent = t.empty
    $('howH').textContent = t.how; $('howClose').textContent = t.close; $('bAgain').textContent = t.again
    $('howRule').innerHTML = t.rule.map(r => `<li>${r}</li>`).join('')
    $('howHead').innerHTML = t.howHead.map(h => `<th>${h}</th>`).join('')
    $('howBody').innerHTML = t.howRows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')
    $('howNote').textContent = t.howNote; $('eSavedT').textContent = t.saved
    tvShow(tvI, false); renderRoster(); renderEnds()
  }
  const addrLabel = a => a === 'koban' ? tx().koban : a ? tx().chome(a[0], a[1]) : ''
  function renderRoster() {
    $('rosterList').innerHTML = Lg.roster().map(r => `<div${r.home ? ' class="home"' : ''}><b>${tx().chome(r.addr[0], r.addr[1])}</b><span>${r.home ? tx().home : r.nm[lang]}</span></div>`).join('') +
      `<div><b>${tx().koban}</b><span>${PEOPLE.find(p => p.addr === 'koban').nm[lang]}</span></div>`
  }
  function renderEnds() {
    const got = store.get('mi_ends', [])
    $('tEnds').innerHTML = ENDINGS.map(e => `<i class="${got.includes(e) ? 'on' : ''}"></i>`).join('')
  }

  // ---------- タイトルのテレビ（広告の読み込みを待つ間に世界を説明する。手で送れる・待たせない） ----------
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
  function show(id) { for (const v of ['vTitle', 'vPlay', 'vEnd']) $(v).hidden = v !== id; scr = id }
  let scr = 'vTitle'
  const mon = $('mon'), mx = mon.getContext('2d'), MW = 480
  let MH = 360
  const noise = []
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'); c.width = 160; c.height = 120; const x = c.getContext('2d'), d = x.createImageData(160, 120)
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; d.data[i + 3] = 255 }
    x.putImageData(d, 0, 0); noise.push(c)
  }

  // 遊ぶ状態
  let S = null, V = null   // 夜・今の訪問者
  const ui = { view: 'off', zoom: 0, zoomT: 0, light: 0, palm: null, pat: 0, busy: false, done: new Set(), leave: 0, enter: 0, off: 0, glitchAt: 0, glitchOn: 0, blinkAt: 0, blinkOn: 0, hurried: 0, crowd: null, tut: -1 }

  function cover(x, im, w, h, ox = 0, oy = 0) {
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s
    x.drawImage(im, (w - iw) / 2 + ox, (h - ih) / 2 + oy, iw, ih)
  }
  // 人の絵の置き方（モニターの中の位置）
  // 絵の縦横比に合わせる。正方形に近い絵（胸から上）は、頭の上を少しあけて下は画面の外まで
  function personRect(pid) {
    const im = IMG[pid], r = im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : 1.5
    if (r > 1.3) { const w = Math.min(MH * 1.55 * 2 / 3, MW * 1.1), h = w * 1.5; return { x: (MW - w) / 2, y: MH * 0.05 - h * 0.08, w, h } }
    const h = MH * 0.98, w = h / r; return { x: (MW - w) / 2, y: MH * 0.06, w, h }
  }

  function stillFor(v) { return v.tells.includes('breath') }
  function noBlink(v) { return v.tells.includes('blink') }

  function drawPerson(x, pid, R, t, still, blinkShut, lightOn, eyeshine) {
    const im = IMG[pid]; if (!im) { x.fillStyle = '#101211'; x.beginPath(); x.ellipse(R.x + R.w / 2, R.y + R.h * 0.25, R.w * 0.16, R.h * 0.12, 0, 0, 7); x.fill(); x.fillRect(R.x + R.w * 0.2, R.y + R.h * 0.36, R.w * 0.6, R.h); return }
    const br = still ? 0 : Math.sin(t / 1000 * Math.PI * 2 / (ui.pat < 8 && !still ? 1.6 : 3.2))
    const dy = br * 2.4, sy = 1 + br * 0.007, dx = still ? 0 : Math.sin(t / 1000 * 0.7) * 1.4
    x.save(); x.translate(R.x + R.w / 2 + dx, R.y + R.h + dy); x.scale(1, sy); x.drawImage(im, -R.w / 2, -R.h, R.w, R.h); x.restore()
    const e = EYE(pid), ex = i => R.x + R.w * e[i] + dx, ey = i => R.y + dy + (R.h * e[i]) * sy - R.h * (sy - 1), ew = R.w * e[4]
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
    return { ex: ex(0) / 2 + ex(2) / 2, ey: ey(1) }
  }

  function drawMon(t) {
    const x = mx
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
    x.fillStyle = '#030404'; x.fillRect(0, 0, MW, MH)
    if (ui.view === 'off') return
    if (ui.view === 'idle') { osd(x, t, false); return }
    const lit = ui.light > 0
    if (ui.view === 'palm' && IMG[ui.palm]) {
      cover(x, IMG[ui.palm], MW, MH)
    } else if (ui.view === 'crowd') {
      if (IMG.bg_porch) cover(x, IMG.bg_porch, MW, MH)
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, MW, MH)
      ui.crowd.forEach((c, k) => { const R = { x: c.x, y: c.y, w: c.s * 2 / 3, h: c.s }; x.globalAlpha = c.a; drawPerson(x, c.pid, R, t + k * 400, true, false, false, false) })
      x.globalAlpha = 1
    } else {
      // 玄関
      if (IMG.bg_porch) cover(x, IMG.bg_porch, MW, MH)
      // 人（ズームは目のあたりを中心に）
      const v = V, R = personRect(v.pid)
      const z = 1 + (ui.zoomT) * 1.25
      const e = EYE(v.pid), cx = R.x + R.w * (e[0] + e[2]) / 2, cy = R.y + R.h * e[1]
      x.save()
      x.translate(MW / 2, MH * 0.42); x.scale(z, z); x.translate(-(MW / 2 + (cx - MW / 2) * ui.zoomT), -(MH * 0.42 + (cy - MH * 0.42) * ui.zoomT))
      if (ui.enter) { const k = ui.enter; x.translate(MW / 2, MH); x.scale(1 + k * 0.35, 1 + k * 0.35); x.translate(-MW / 2, -MH) }
      if (!LgP(v).child) {
        const ox = ui.leave * (v.uid % 2 ? 1 : -1) * MW * 0.9
        x.translate(ox, 0)
        drawPerson(x, v.pid, R, t, stillFor(v), ui.blinkOn > 0 && !noBlink(v), lit, Lg.shows(v, 'light'))
      }
      x.restore()
    }
    if (lit) { x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,196,120,.26)'; x.fillRect(0, 0, MW, MH); x.globalCompositeOperation = 'source-over' }
    else { x.fillStyle = 'rgba(8,24,14,.22)'; x.fillRect(0, 0, MW, MH) }
    // 映像の裂け（手がかり）
    if (ui.glitchOn > 0) {
      for (let k = 0; k < 5; k++) { const y = Math.random() * MH, h = 6 + Math.random() * 26, o = (Math.random() - 0.5) * 60; x.drawImage(mon, 0, y, MW, h, o, y, MW, h) }
      x.fillStyle = 'rgba(255,0,170,.10)'; x.fillRect(0, Math.random() * MH, MW, 14 + Math.random() * 30)
      x.fillStyle = 'rgba(0,255,140,.08)'; x.fillRect(0, Math.random() * MH, MW, 10 + Math.random() * 20)
    }
    // 安いカメラ: ノイズ・周辺の暗さ・走査線
    x.globalAlpha = 0.11; x.imageSmoothingEnabled = false; x.drawImage(noise[(t / 50 | 0) % 4], 0, 0, MW, MH); x.imageSmoothingEnabled = true; x.globalAlpha = 1
    const g = x.createRadialGradient(MW / 2, MH / 2, MH * 0.35, MW / 2, MH / 2, MH * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.65)'); x.fillStyle = g; x.fillRect(0, 0, MW, MH)
    if (ui.off > 0) { const h = MH * (1 - ui.off); x.fillStyle = '#000'; x.fillRect(0, 0, MW, (MH - h) / 2); x.fillRect(0, MH - (MH - h) / 2, MW, (MH - h) / 2) }
    osd(x, t, ui.view === 'cam' && !ui.leave)
  }
  function clockStr() {
    const m = S ? 120 + Math.min(239, Math.round((S.i < 0 ? 0 : S.i) * 11.6 + (ui.callT || 0) / 1000 * 0.25)) : 120
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
  }
  function osd(x, t, call) {
    x.font = '600 17px ui-monospace,Menlo,monospace'; x.textBaseline = 'top'
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(8, 8, 76, 24); x.fillStyle = '#d8f5df'; x.fillText(clockStr(), 14, 12)
    if (call && V) {
      const s = Math.max(0, Math.ceil(ui.pat)), w = 104
      x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(MW - w - 8, 8, w, 24)
      x.fillStyle = ui.pat < 8 ? '#ffb4a6' : '#d8f5df'; x.fillText(`${tx().call} 0:${String(s).padStart(2, '0')}`, MW - w - 2, 12)
      if (ui.tut < 0 || ui.tut > 3) { x.fillStyle = '#e5483d'; x.beginPath(); x.arc(MW - w - 20, 20, 5, 0, 7); x.fill() }
    }
    if (ui.zoomT > 0.5 && ui.view === 'cam') { x.strokeStyle = 'rgba(216,245,223,.7)'; x.lineWidth = 2; x.strokeRect(MW - 46, MH - 40, 30, 22); x.fillStyle = '#d8f5df'; x.font = '600 12px ui-monospace,monospace'; x.fillText('x2', MW - 40, MH - 35) }
  }
  const LgP = v => Lg.P(v.pid)

  // のぞき穴（ドアから直接見る。真上から見下ろす広角）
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
  }

  // 家の中の人（顔の寄り）。中の生命体はまばたきしない・息をしない
  const blinkClock = {}
  function drawFace(c, q, t, dead) {
    const x = c.getContext('2d'), W = c.width, H = c.height, im = IMG[q.pid]
    x.fillStyle = '#0a0b0c'; x.fillRect(0, 0, W, H)
    if (!im) return
    const e = EYE(q.pid), iw = im.naturalWidth, ih = im.naturalHeight
    const sw = iw * 0.5, sh = sw * H / W, sx = iw * (e[0] + e[2]) / 2 - sw / 2, sy = ih * e[1] - sh * 0.4
    const still = q.creature, br = still ? 0 : Math.sin(t / 1000 * Math.PI * 2 / 3.4 + q.uid)
    x.drawImage(im, sx, sy + br * ih * 0.002, sw, sh, 0, 0, W, H)
    const k = W / sw, ex = i => (iw * e[i] - sx) * k, ey = i => (ih * e[i] - sy - br * ih * 0.002) * k, ew = iw * e[4] * k
    const bc = blinkClock[q.uid] || (blinkClock[q.uid] = { at: t + 1000 + Math.random() * 2500 })
    let shut = false
    if (!still) { if (t > bc.at) { if (t > bc.at + 140) bc.at = t + 2000 + Math.random() * 2800; else shut = true } }
    if (shut || dead) {
      x.fillStyle = dead ? '#000' : skin(q.pid)
      for (const i of [0, 2]) { x.beginPath(); x.ellipse(ex(i), ey(i + 1), ew * (dead ? 0.55 : 0.62), ew * (dead ? 0.5 : 0.38), 0, 0, 7); x.fill() }
    }
    x.fillStyle = 'rgba(10,20,40,.25)'; x.fillRect(0, 0, W, H)
  }
  function renderStrip() {
    const st = $('strip'); st.innerHTML = ''
    for (let k = 0; k < CFG.cap; k++) {
      const d = document.createElement('div'); d.className = 's'
      const q = S && S.inside[k]
      if (q) { const c = document.createElement('canvas'); c.width = 52; c.height = 68; drawFace(c, Object.assign({}, q, { creature: false }), 0); d.appendChild(c) }
      st.appendChild(d)
    }
    $('bOpen').disabled = ui.busy || !V || (S && S.inside.length >= CFG.cap)
  }
  let livDead = false
  function renderLiving() {
    const g = $('livGrid'); g.innerHTML = ''
    $('livEmpty').hidden = !!(S && S.inside.length)
    if (!S) return
    for (const q of S.inside) {
      const t = document.createElement('div'); t.className = 't'
      const c = document.createElement('canvas'); c.width = 120; c.height = 160; c.dataset.uid = q.uid; t.appendChild(c)
      const n = document.createElement('div'); n.className = 'nm'; n.textContent = Lg.P(q.pid).nm[lang]; t.appendChild(n)
      const b = document.createElement('button'); b.textContent = tx().out; b.dataset.uid = q.uid
      b.onclick = () => expel(q.uid); if (livDead) b.disabled = true; t.appendChild(b)
      g.appendChild(t)
    }
  }
  function expel(uid) {
    if (!S || S.over) return
    const q = Lg.expel(S, uid); if (!q) return
    Snd.play('close', { vol: 0.8 }); Snd.play('inStep', { vol: 0.5, delay: 0.2 })
    renderLiving(); renderStrip()
  }

  // ---------- 1人ぶんの流れ ----------
  function setSub(me, them, cls) {
    $('sub').innerHTML = (me ? `<span class="me">${esc(me)}</span>` : '') + (them ? `<span${cls ? ` class="${cls}"` : ''}>${esc(them)}</span>` : '')
  }
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
  function setChecks(on) {
    for (const [id, k] of [['cTalk', 'talk'], ['cHand', 'palm'], ['cLight', 'light'], ['cPeep', 'peep']]) $(id).disabled = !on || ui.done.has(k) || (ui.tut >= 0 && ui.tut < 3 && !(ui.tut === 1 && k === 'talk'))
    $('bHang').disabled = !on || (ui.tut >= 0 && ui.tut < 3)
    $('bOpen').disabled = !on || (S && S.inside.length >= CFG.cap) || (ui.tut >= 0 && ui.tut < 3)
  }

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

  let token = 0
  async function visit(v) {
    const my = ++token
    V = v; ui.done = new Set(); ui.zoom = 0; ui.light = 0; ui.leave = 0; ui.enter = 0; ui.off = 0; ui.view = 'cam'; ui.pat = v.patience; ui.callT = 0; ui.hurried = 0
    ui.blinkAt = clk.t + 800 + Math.random() * 1800; ui.glitchAt = clk.t + 1200 + Math.random() * 1500
    ui.decided = false; ui.busy = true; setChecks(false)
    Snd.play('bell', { vol: 0.85, jitter: 0 })
    setSub('', '')
    renderStrip()
    await wait(900); if (my !== token) return
    ui.busy = false; setChecks(true)
    const p = LgP(v)
    if (p.child) { Snd.play('child', { vol: 0.9 }) }
    setSub('', p.plea[lang])
    if (v.tutorial) tutStep(0)
    // 同じ顔がもう家の中にいる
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

  async function check(k) {
    if (!V || ui.busy || ui.done.has(k) || ui.decided) return
    const v = V, my = token
    ui.done.add(k); ui.busy = true; setChecks(false)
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
        ui.palm = v.creature && v.tells.includes('palm') ? (v.palmV === 'six' ? 'h_six' : 'h_smooth') : (v.odd || []).includes('palm') ? 'h_four' : 'h_normal'
        ui.view = 'palm'; Snd.play('st', { vol: 0.18 })
        if (p.q && ui.palm === 'h_four') setSub(t.askHand, p.q[lang])
        await wait(2400); if (my !== token) return
        ui.view = 'cam'
      }
    } else if (k === 'light') {
      Snd.play('key', { vol: 0.5, rate: 1.4 }); ui.light = 1; $('cLight').classList.add('on')
      await wait(2700); if (my !== token) return
      ui.light = 0; $('cLight').classList.remove('on')
    } else if (k === 'peep') {
      Snd.play('inStep', { vol: 0.6 })
      $('peep').hidden = false; peepOn = true
      await wait(2600); if (my !== token) return
      $('peep').hidden = true; peepOn = false
    }
    if (my !== token) return
    ui.busy = false; setChecks(true)
  }
  let peepOn = false

  async function decide(act) {
    if (!V || ui.decided) return
    if (act === 'open' && S.inside.length >= CFG.cap) return
    if (ui.tut >= 0 && ui.tut < 3) return
    const v = V; ui.decided = true; token++; ui.busy = true; setChecks(false)
    $('peep').hidden = true; peepOn = false; ui.light = 0; $('cLight').classList.remove('on')
    if (ui.tut === 3) tutDone()
    if (act === 'open') {
      Snd.play('unlock', { vol: 0.9 }); setSub('', '')
      for (let k = 0; k <= 10; k++) { ui.enter = k / 10; await wait(45) }
      ui.view = 'idle'; ui.enter = 0
      Lg.decide(S, v, 'open')
      Snd.play('close', { vol: 0.7, delay: 0.3 }); Snd.play('inStep', { vol: 0.5, delay: 0.8 }); Snd.play('inStep', { vol: 0.45, delay: 1.2 })
    } else if (act === 'hang') {
      setSub('', '')
      for (let k = 0; k <= 8; k++) { ui.off = k / 8; await wait(30) }
      ui.view = 'idle'; ui.off = 0
      Lg.decide(S, v, 'hang')
      Snd.play('away', { vol: 0.35, delay: 0.7, dest: 'muf' }); Snd.play('away', { vol: 0.3, delay: 1.25, dest: 'muf' })
    } else {
      setSub('', '')
      for (let k = 0; k <= 30; k++) { ui.leave = k / 30; await wait(40) }
      ui.view = 'idle'; ui.leave = 0
      Lg.decide(S, v, 'timeout')
      Snd.play('away', { vol: 0.3, dest: 'muf' })
    }
    V = null; renderStrip(); if (!$('living').hidden) renderLiving()
    afterVisit()
  }

  async function afterVisit() {
    const ev = Lg.afterVisit(S)
    await wait(1400 + Math.random() * 1200)
    if (ev.length) {
      // 家の中で何かが起きた（物音・明かりのちらつき）
      Snd.duck(0.3, 2.5); Snd.play('thud', { vol: 0.9, dest: 'muf' }); Snd.play('thud', { vol: 0.7, dest: 'muf', delay: 0.35 })
      await flicker(); $('strip').classList.remove('shake'); void $('strip').offsetWidth; $('strip').classList.add('shake')
      await wait(1200)
    }
    if (S.over) return finish()
    await wait(800 + Math.random() * 1400)
    if (S.i + 1 >= S.list.length) return finish()
    const nv = Lg.next(S); visit(nv)
  }
  async function flicker() {
    const d = $('dark')
    for (const [o, ms] of [[0.85, 70], [0, 90], [0.9, 120], [0.2, 60], [0.95, 220], [0, 0]]) { d.style.opacity = o; await wait(ms) }
  }

  // ---------- 終わり ----------
  async function finish() {
    if (S.ended) return; S.ended = true
    token++; V = null; ui.busy = true; setChecks(false)
    const end = Lg.ending(S)
    if (GOOD[end]) {
      ui.view = 'idle'; S.i = 20; Snd.play('rooster', { vol: 0.6, delay: 0.6, dest: 'muf' })
      await wait(2600)
    } else if (end === 'swarm' || end === 'erode') {
      livDead = false; renderLiving(); $('living').hidden = false
      await wait(1400)
      livDead = true; renderLiving(); Snd.play('stlong', { vol: 0.6 }); Snd.play('thud', { vol: 1 })
      await wait(2200); await flicker(); await wait(600)
    } else {
      // 断った人たちが、玄関に集まっている
      const seen = S.log.filter(l => l.act && l.act !== 'open').map(l => l.pid).filter(id => !Lg.P(id).child)
      const ids = (seen.length ? seen : PEOPLE.slice(0, 6).map(p => p.id)).slice(-7)
      ui.crowd = ids.map((pid, k) => ({ pid, x: 20 + (k * 67) % 420 - 20, y: MH * 0.08 + (k % 3) * 22, s: MH * (0.9 - (k % 3) * 0.12), a: 0.55 + (k % 2) * 0.2 }))
      ui.view = 'crowd'
      for (let k = 0; k < 5; k++) { Snd.play('knock', { vol: 0.5 + k * 0.1 }); await wait(700 - k * 90) }
      await wait(900); ui.view = 'off'; await wait(700)
    }
    $('living').hidden = true; $('roster').hidden = true
    showEnd(end)
  }
  function showEnd(end) {
    const t = tx(), H = Lg.count(S).H
    const got = store.get('mi_ends', []); if (!got.includes(end)) { got.push(end); store.set('mi_ends', got) }
    $('vEnd').style.backgroundImage = `url(img/${GOOD[end] ? 'bg_dawn' : 'bg_dark'}.webp?v=1)`
    $('eTime').textContent = end === 'swarm' ? clockStr() : '6:00'
    $('eH').textContent = t.endH[end]; $('eL').textContent = t.endL[end]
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
    const tgt = [$('scr'), $('cTalk'), $('bRoster'), $('dec')][n]
    el.hidden = false; el.querySelector('.tx').textContent = tx().tut[n]
    const r = tgt.getBoundingClientRect(), f = el.querySelector('.f'), b = el.querySelector('.tx')
    f.style.left = (r.left + r.width / 2 - 22) + 'px'; f.style.top = (r.top + r.height / 2 - 22) + 'px'
    b.style.left = Math.max(8, Math.min(innerWidth - 220, r.left + r.width / 2 - 90)) + 'px'
    b.style.top = (n === 2 ? r.bottom + 10 : r.top - 40) + 'px'
    setChecks(true)
  }
  function tutDone() { ui.tut = -1; $('tut').hidden = true; store.set('mi_tut', 1); setChecks(!ui.decided) }

  // ---------- 始める ----------
  async function start() {
    Snd.init(); bed(true)
    const seed = +qs.get('seed') || (Date.now() % 1e9)
    const tutorial = !store.get('mi_tut', 0) && qs.get('tut') !== '0'
    S = Lg.newNight(seed, { tutorial }); livDead = false
    show('vPlay'); renderStrip(); ui.view = 'idle'; ui.tut = -1; setChecks(false); setSub('', '')
    window.TM && TM.start && TM.start()
    await wait(1800)
    visit(Lg.next(S))
  }

  // ---------- 操作 ----------
  $('bStart').onclick = () => { if (ok()) start() }
  $('bAgain').onclick = () => { if (ok()) start() }
  $('scr').addEventListener('click', () => {
    if (!V || ui.view !== 'cam') return
    ui.zoom = ui.zoom ? 0 : 1
    if (ui.tut === 0) tutStep(1)
  })
  $('cTalk').onclick = () => check('talk'); $('cHand').onclick = () => check('palm'); $('cLight').onclick = () => check('light'); $('cPeep').onclick = () => check('peep')
  $('bOpen').onclick = () => decide('open'); $('bHang').onclick = () => decide('hang')
  $('peep').onclick = () => {}
  $('bRoster').onclick = () => { $('roster').hidden = false; if (ui.tut === 2) { $('tut').hidden = true } }
  $('rosterX').onclick = $('roster').onclick = e => { if (e.target !== $('roster') && e.currentTarget === $('roster')) return; $('roster').hidden = true; if (ui.tut === 2) tutStep(3) }
  $('strip').onclick = () => { renderLiving(); $('living').hidden = false }
  $('livingX').onclick = $('living').onclick = e => { if (e.target !== $('living') && e.currentTarget === $('living')) return; if (!livDead) $('living').hidden = true }
  $('bHow').onclick = () => { $('how').hidden = false }
  $('howClose').onclick = () => { $('how').hidden = true }
  function setMute(m) { muted = m; store.set('mi_mute', m); Snd.setMute(m); document.querySelectorAll('.wave').forEach(e => e.style.display = m ? 'none' : ''); document.querySelectorAll('.xx').forEach(e => e.style.display = m ? '' : 'none') }
  $('bMute').onclick = () => { Snd.init(); setMute(!muted) }; $('bMute2').onclick = () => setMute(!muted)
  $('bLang').onclick = e => { const m = $('langMenu'), r = $('bLang').getBoundingClientRect(); m.hidden = !m.hidden; m.style.left = Math.max(8, r.left) + 'px'; m.style.top = Math.max(8, r.top - 140) + 'px'; e.stopPropagation() }
  $('langMenu').addEventListener('click', e => { const l = e.target.dataset.l; if (!l) return; lang = l; store.set('mi_lang', l); try { localStorage.setItem('mi_lang', l) } catch (er) {} applyLang(); $('langMenu').hidden = true })
  document.addEventListener('click', e => { if (!$('langMenu').hidden && !e.target.closest('#langMenu')) $('langMenu').hidden = true })
  $('bPost').onclick = () => {
    const t = tx(), u = 'https://tom3games.com/play/midnight-intercom/'
    const s = t.shareTx(t.endH[S.end], Lg.count(S).H) + '\n' + t.tag
    window.TM && TM.share && TM.share('x')
    window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(((t, c) => /\n#[^\n]*$/.test(t) ? t.replace(/\n(#[^\n]*)$/, '\n' + c + '\n$1') : t + '\n' + c)(s, ({ ja: '作', ko: '제작' }[(document.documentElement.lang || '').slice(0, 2)] || 'by') + ' @ktomo_dev')) + '&url=' + encodeURIComponent(u), '_blank')
  }
  // PC のキー
  addEventListener('keydown', e => {
    if (scr !== 'vPlay') return
    const k = e.key.toLowerCase()
    if (k === '1') check('talk'); else if (k === '2') check('palm'); else if (k === '3') check('light'); else if (k === '4') check('peep')
    else if (k === 'z' || k === ' ') $('scr').click(); else if (k === 'o') decide('open'); else if (k === 'h') decide('hang')
    else if (k === 'r') $('bRoster').click(); else if (k === 'i') $('strip').click(); else if (k === 'escape') { $('roster').hidden = true; if (!livDead) $('living').hidden = true }
  })
  $('grill').innerHTML = '<i></i>'.repeat(18)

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
  let lastLiv = 0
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
        // 通話の残り時間（初めの案内の間は減らない）
        if (!(ui.tut >= 0 && ui.tut <= 3)) {
          ui.pat -= dt / 1000
          if (ui.pat < 9 && ui.hurried === 0) { ui.hurried = 1; Snd.play('knock', { vol: 0.55 }); if (!V.doppel) setSub('', tx().hurry[V.uid % 4]) }
          if (ui.pat < 4 && ui.hurried === 1) { ui.hurried = 2; Snd.play('knock', { vol: 0.8 }) }
          if (ui.pat <= 0) decide('timeout')
        }
        // まばたき
        if (t > ui.blinkAt) { ui.blinkOn = 1; if (t > ui.blinkAt + 140) { ui.blinkOn = 0; ui.blinkAt = t + 2200 + Math.random() * 2600 } }
        // 映像の裂け（手がかり。人間の雨の夜も同じ）
        if (V && Lg.shows(V, 'glitch') && ui.view === 'cam') {
          if (t > ui.glitchAt) { if (!ui.glitchOn) Snd.play('st', { vol: 0.25 }); ui.glitchOn = 1; if (t > ui.glitchAt + 380) { ui.glitchOn = 0; ui.glitchAt = t + 1700 + Math.random() * 1800 } }
        } else ui.glitchOn = 0
      }
      drawMon(t)
      if (peepOn && V) drawPeep(t)
      if (!$('living').hidden && t - lastLiv > 33) { lastLiv = t; for (const c of $('livGrid').querySelectorAll('canvas')) { const q = S.inside.find(x => x.uid === +c.dataset.uid); if (q) drawFace(c, q, t, livDead && q.creature) } }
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
    start, check, decide, expel, finish, lang: () => lang,
    rect(id) { const r = $(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } },
  }
})()
