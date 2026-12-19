// 1夜の進み方（画面に依らない）。game.js と sim.mjs の両方で使う
;(function (root, G) {
  // ブラウザでは data.js の const は window に載らないので名前で読む
  const D = G || require('./data.js')
  const { CFG, PEOPLE, FILLER } = D
  const SIGNS = D.SIGNS || ['eyes', 'pale', 'nails', 'palm', 'light', 'talk']
  const TELLS = SIGNS.concat(['glitch'])
  const RAND_H = ['eyes', 'pale', 'nails']   // 人間にたまたま出る兆候（理由つき）。palm・light・talk は人のくせ（大工・眼鏡・酔っ払いなど）で出る
  const TOPICS = ['family', 'job', 'what', 'out']   // 雑談の話題。名前と住所は check('talk')
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const pick = (r, a) => a[Math.floor(r() * a.length)]
  function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const P = id => PEOPLE.find(p => p.id === id)

  function roster() {
    const rows = PEOPLE.filter(p => Array.isArray(p.addr)).map(p => ({ addr: p.addr, nm: p.nm, id: p.id })).concat(FILLER.map((f, k) => Object.assign({ fk: k }, f)))
    rows.push({ addr: CFG.home, home: true })
    rows.sort((a, b) => a.addr[0] - b.addr[0] || a.addr[1] - b.addr[1])
    return rows
  }

  const nOf = (r, w) => { let x = r(), k = 0; while (k < w.length - 1 && x >= w[k]) { x -= w[k]; k++ } return k }
  // 兆候は人間にも化け物にも出る。人間の兆候には理由があり（雑談の話題のどれかで話す・無いこともある）、くせ（大工の指・眼鏡・酔っ払い）は見れば分かる。
  // 化け物は兆候0〜3個で、理由を言わない。だから「理由の付かない兆候が重なるほど怪しい」が推理になる
  function makeVisitor(r, pid, creature, extra) {
    const p = P(pid), v = Object.assign({ pid, creature, tells: [], odd: [], why: {}, patience: CFG.patience[0] + r() * (CFG.patience[1] - CFG.patience[0]) }, extra)
    const can = p.child ? ['eyes', 'pale', 'talk'] : SIGNS
    if (creature) v.tells = shuffle(r, can).slice(0, nOf(r, CFG.signC))
    else {
      if (p.quirk && r() < p.quirk.p) { v.odd.push(p.quirk.t); v.why[p.quirk.t] = 'seen' }
      for (const k of shuffle(r, RAND_H).slice(0, p.child ? 0 : nOf(r, CFG.signH))) if (!v.odd.includes(k) && v.odd.length < 2) {
        v.odd.push(k); v.why[k] = r() < CFG.reasonP ? { topic: pick(r, ['family', 'job', 'what']), n: Math.floor(r() * 2) } : null
      }
    }
    v.glitch = r() < (creature ? CFG.glitchC : CFG.glitchH) || (!creature && p.quirk && p.quirk.t === 'glitch')
    if (v.glitch && !v.odd.includes('glitch') && !creature) v.odd.push('glitch')
    if (v.glitch && creature) v.tells.push('glitch')
    const talky = v.tells.includes('talk') || v.odd.includes('talk')
    v.talkV = pick(r, ['own', 'echo', 'wrong'])
    const others = roster().filter(x => !x.home && !(Array.isArray(p.addr) && x.addr[0] === p.addr[0] && x.addr[1] === p.addr[1]))
    v.wrongAddr = pick(r, others).addr
    v.palmV = 'four'
    v.chatOdd = TOPICS.map(() => r() < (talky ? CFG.chatOddT : CFG.chatOddN))
    v.chatKind = TOPICS.map(() => pick(r, ['echo', 'shift', 'vague']))
    if (p.child && !creature) v.patience += 6
    return v
  }

  function newNight(seed, opts = {}) {
    const r = rng(seed)
    const adults = shuffle(r, PEOPLE.filter(p => !p.child).map(p => p.id))
    const n = CFG.visitors
    const faces = adults.slice(0, n - 1)
    if (r() < 0.7) faces.splice(4 + Math.floor(r() * 5), 0, 'p_child'); else faces.push(adults[n - 1])
    // 毎晩必ず起きる場面の席（夜ごとに少しずれる）
    const knockAfter = 1 + Math.floor(r() * 2), stayAt = 3 + Math.floor(r() * 2), dopAt = 5 + Math.floor(r() * 2), revAt = 8
    const idx = shuffle(r, faces.map((_, i) => i).filter(i => !(opts.tutorial && i === 0) && i !== dopAt))
    const cre = new Set(idx.slice(0, CFG.creatures))
    const list = faces.map((pid, i) => makeVisitor(r, pid, cre.has(i)))
    if (opts.tutorial) { list[0].odd = []; list[0].glitch = false; list[0].tutorial = true; list[0].chatOdd = TOPICS.map(() => false) }
    // 急に出る驚かし（山場の停電とは別に毎晩2回。場所と種類は夜ごとに変わる）
    const pool = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(i => i !== stayAt && i !== dopAt && i !== revAt))
    const types = shuffle(r, ['peep', 'lunge', 'idle'])
    const scares = [{ at: pool[0], type: types[0] }, { at: pool[1], type: types[1] }]
    return { seed, r, list, i: -1, inside: [], refused: [], lostH: 0, everC: 0, knockAfter, stayAt, dopAt, revAt, scares, dopDone: false, revDone: false, events: [], log: [], over: null, lastChat: '', eaten: [], expelled: [], caught: [], dead: null }
  }

  function revenant(s) {
    const x = s.refused.slice().reverse().find(q => !P(q.pid).child)
    if (!x) return null
    s.revDone = true
    const v = makeVisitor(s.r, x.pid, true, { rev: true }); return v
  }

  function next(s) {
    s.i++
    if (s.i >= s.list.length) return null
    if (s.i === s.dopAt && !s.dopDone) {
      s.dopDone = true
      const x = s.inside.filter(q => !q.doppel)[0] || s.inside[0]
      if (x) {
        const v = makeVisitor(s.r, x.pid, !x.creature, { doppel: true, twin: x.uid })
        if (!v.creature) v.patience += 4
        s.list[s.i] = v
      } else { const v = revenant(s); if (v) s.list[s.i] = v }
    }
    if (s.i === s.revAt && !s.revDone) { const v = revenant(s); if (v) s.list[s.i] = v }
    const v = s.list[s.i]; v.uid = s.i
    return v
  }

  function count(s) { const c = s.inside.filter(q => q.creature).length; return { H: s.inside.length - c, C: c } }

  function decide(s, v, act) {
    s.log.push({ i: s.i, pid: v.pid, creature: v.creature, act })
    if (act === 'open') {
      if (s.inside.length >= CFG.cap) return false
      const q = { uid: v.uid, pid: v.pid, creature: v.creature, doppel: !!v.doppel, looks: 0, at: s.i, signs: (v.creature ? v.tells : v.odd).filter(k => k !== 'glitch'), why: v.why }
      // 生命体は k 人ぶん後から腹をすかせる（0 なら入ってすぐ）。人間は自分のくせで「変に見える」夜がある
      if (v.creature) { const x = s.r(); q.ripeAt = s.i + (x < CFG.ripe0 ? 0 : x < CFG.ripe0 + CFG.ripe1 ? 1 : 2); q.odd = s.r() < CFG.roomOddC; s.everC++ }
      else q.odd = s.r() < CFG.roomOddH
      s.inside.push(q)
      s.streak = 0; s.streakH = 0
    } else {
      s.streak = (s.streak || 0) + 1
      if (!v.creature && !P(v.pid).child) s.streakH = (s.streakH || 0) + 1
      // 人間を開けないまま続けて切ると、4人目が逆上して扉を破る（枠が満杯の時の断りは数えない）
      if (act === 'hang' && !v.creature && !P(v.pid).child && s.inside.length < CFG.cap && s.streakH >= CFG.rageH && s.rage == null) s.rage = v.uid
      s.refused.push({ pid: v.pid, uid: v.uid })
      if (!v.creature && s.inside.length < CFG.cap) s.lostH++
    }
    return true
  }

  // ---------- 振り返る（家の中） ----------
  // 腹をすかせている生命体（今の間）
  // 化け物が2人以上いるか、人間がいない時だけ腹をすかせる（1人だけなら停電まで大人しい）
  function hungry(s) {
    const c = s.inside.filter(q => q.creature), h = s.inside.length - c.length
    return c.length >= 2 || (c.length && !h) ? c.filter(q => s.i >= q.ripeAt) : []
  }
  // 待ち時間の始まり。この間に食べる生命体を決めておく
  // 腹をすかせた化け物がいる間は、待ち時間の前半に後ろから荒い息が聞こえる（息の間に見ると襲われることがある）
  function gapStart(s) { s.gapI = s.i; s.caught = []; s.breath = s.inside.some(q => q.creature && s.i >= q.ripeAt); return s.breath }
  // 振り返った。腹をすかせた生命体がいれば襲われる（人間がいなければ必ず・いればたまに）。襲われなければ、その間は食べない
  // late: 息が止んだ後に見た（襲われない）
  function look(s, late) {
    // 息の間に見られた時は、腹をすかせていれば1人でも飛びかかることがある（食べるのは2人以上の時だけ）
    for (const q of late ? [] : s.inside.filter(q => q.creature && s.i >= q.ripeAt)) {
      if (s.caught.includes(q.uid)) continue
      const humans = s.inside.some(h => !h.creature)
      if (!humans || s.r() < CFG.attackP) { s.dead = q.uid; return { attack: q } }
      s.caught.push(q.uid)
    }
    for (const q of s.inside) {
      q.looks++
      // 息が止んだ後に見ると、腹をすかせた化け物は様子がおかしい（よだれ・こちらを見ている）ことが多い
      if (late && q.creature && s.i >= q.ripeAt && !q.odd) q.odd = s.r() < CFG.ripeOdd
    }
    return null
  }
  // 見ていない間に食べる。食べられた人は家の中から消え、見捨てた数に入る
  function eat(s) {
    const out = []
    for (const q of hungry(s)) {
      if (s.caught.includes(q.uid)) continue
      const hs = s.inside.filter(h => !h.creature)
      if (!hs.length) continue
      const vic = hs[Math.floor(s.r() * hs.length)]
      s.inside.splice(s.inside.indexOf(vic), 1)
      s.eaten.push({ pid: vic.pid, uid: vic.uid, by: q.uid, at: s.i }); s.lostH++
      q.ate = (q.ate || 0) + 1; q.ripeAt = s.i + CFG.sated
      // 残った人の様子: 食べた方は口元が汚れて見えやすい。そばの人間も服が汚れて見えることがある
      q.stain = s.r() < CFG.stainC
      for (const h of s.inside) if (!h.creature && !h.stain) h.stain = s.r() < CFG.stainH
      out.push({ vic, by: q })
    }
    return out
  }
  // 振り返った時に追い出す。人間を追い出すと見捨てた数に入る
  function expel(s, uid) {
    const k = s.inside.findIndex(q => q.uid === uid); if (k < 0) return null
    const q = s.inside.splice(k, 1)[0]
    s.refused.push({ pid: q.pid, uid: q.uid, expelled: true }); s.expelled.push(q)
    if (!q.creature) s.lostH++
    return q
  }

  // 1人ぶんが終わった後、家の中の物音（中の人の正体とは関係なく起きる）
  function afterVisit(s) { return s.inside.length && s.r() < 0.3 ? [{ creak: true }] : [] }

  // 5時半の停電で、家の中のカメラに映す順（先頭は人間にして山場を後ろへ）
  function revealOrder(s) {
    const a = shuffle(s.r, s.inside), k = a.findIndex(q => !q.creature)
    if (k > 0) { const t = a[0]; a[0] = a[k]; a[k] = t }
    return a
  }

  function ending(s) {
    const { H, C } = count(s)
    if (s.rage != null) return 'rage'
    if (s.dead != null) return 'behind'
    if (C >= 2) return 'swarm'
    if (C === 1) return 'erode'
    if (H === 0) return 'alone'
    if (H < CFG.minRescue || s.lostH >= CFG.maxLost) return 'spread'
    if (s.lostH === 0) return 'perfect'
    if (s.lostH === 1) return 'full'
    return 'enough'
  }

  function shows(v, t) { return v.tells.includes(t) || (v.odd || []).includes(t) }
  // 兆候に理由が付くか（人間だけ）。'seen' は見れば分かるくせ。{topic} はその雑談で話す
  function reason(v, k) { return v.creature ? null : v.why[k] || null }

  const api = { reason, SIGNS, hungry, gapStart, look, eat, expel, TELLS, TOPICS, rng, roster, newNight, next, decide, afterVisit, revealOrder, ending, count, shows, P }
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api
})(typeof window !== 'undefined' ? window : globalThis, typeof CFG !== 'undefined' ? { CFG, PEOPLE, FILLER } : null)
