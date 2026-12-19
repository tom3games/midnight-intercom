// 1夜の進み方（画面に依らない）。game.js と sim.mjs の両方で使う
;(function (root, G) {
  // ブラウザでは data.js の const は window に載らないので名前で読む
  const D = G || require('./data.js')
  const { CFG, PEOPLE, FILLER } = D
  const TELLS = ['blink', 'breath', 'glitch', 'talk', 'palm', 'light', 'peep']
  const PASSIVE = ['blink', 'breath', 'glitch'], ACTIVE = ['talk', 'palm', 'light', 'peep']
  const CHILD_TELLS = ['glitch', 'talk', 'peep']
  const HUMAN_ODD = [['peep', 0.12], ['glitch', 0.12], ['talk', 0.12], ['light', 0.1]]
  const TOPICS = ['what', 'family', 'like', 'out']

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const pick = (r, a) => a[Math.floor(r() * a.length)]
  function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const P = id => PEOPLE.find(p => p.id === id)

  function roster() {
    const rows = PEOPLE.filter(p => Array.isArray(p.addr)).map(p => ({ addr: p.addr, nm: p.nm })).concat(FILLER)
    rows.push({ addr: CFG.home, home: true })
    rows.sort((a, b) => a.addr[0] - b.addr[0] || a.addr[1] - b.addr[1])
    return rows
  }

  function makeVisitor(r, pid, creature, extra) {
    const p = P(pid), v = Object.assign({ pid, creature, tells: [], patience: CFG.patience[0] + r() * (CFG.patience[1] - CFG.patience[0]) }, extra)
    if (creature) {
      if (p.child) v.tells = shuffle(r, CHILD_TELLS).slice(0, 2)
      else {
        const pas = r() < 0.6 ? [pick(r, PASSIVE)] : []
        v.tells = pas.concat(shuffle(r, ACTIVE).slice(0, 3 - pas.length))
      }
    } else {
      v.odd = []
      if (p.quirk && r() < p.quirk.p) v.odd.push(p.quirk.t)
      for (const [t, pr] of HUMAN_ODD) if (!p.child && !v.odd.includes(t) && r() < pr) v.odd.push(t)
      if (v.odd.length > 2) v.odd.length = 2
    }
    v.talkV = pick(r, ['own', 'echo', 'wrong'])
    if (v.talkV === 'wrong') {
      const others = roster().filter(x => !x.home && !(Array.isArray(p.addr) && x.addr[0] === p.addr[0] && x.addr[1] === p.addr[1]))
      v.wrongAddr = pick(r, others).addr
    }
    v.palmV = pick(r, ['six', 'smooth'])
    const faces = PEOPLE.filter(x => x.id !== pid && !x.child).map(x => x.id)
    v.peepV = p.child ? 'empty' : (r() < 0.5 ? 'empty' : pick(r, faces))
    // 雑談の答えが変になるか（4つの話題ごと）。人間も言い間違える・ぼんやりする。変の種類は画面側で決める
    v.chatOdd = TOPICS.map(() => r() < (creature ? CFG.chatOddC : CFG.chatOddH))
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
    if (opts.tutorial) { list[0].odd = []; list[0].tutorial = true; list[0].chatOdd = [false, false, false, false] }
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
      const q = { uid: v.uid, pid: v.pid, creature: v.creature, doppel: !!v.doppel, looks: 0, at: s.i }
      // 生命体は k 人ぶん後から腹をすかせる（0 なら入ってすぐ）。人間は自分のくせで「変に見える」夜がある
      if (v.creature) { const x = s.r(); q.ripeAt = s.i + (x < CFG.ripe0 ? 0 : x < CFG.ripe0 + CFG.ripe1 ? 1 : 2); q.odd = s.r() < CFG.roomOddC; s.everC++ }
      else q.odd = s.r() < CFG.roomOddH
      s.inside.push(q)
    } else {
      s.refused.push({ pid: v.pid, uid: v.uid })
      if (!v.creature && s.inside.length < CFG.cap) s.lostH++
    }
    return true
  }

  // ---------- 振り返る（家の中） ----------
  // 腹をすかせている生命体（今の間）
  function hungry(s) { return s.inside.filter(q => q.creature && s.i >= q.ripeAt) }
  // 待ち時間の始まり。この間に食べる生命体を決めておく
  function gapStart(s) { s.gapI = s.i; s.caught = [] }
  // 振り返った。腹をすかせた生命体がいれば襲われる（人間がいなければ必ず・いればたまに）。襲われなければ、その間は食べない
  function look(s) {
    for (const q of hungry(s)) {
      if (s.caught.includes(q.uid)) continue
      const humans = s.inside.some(h => !h.creature)
      if (!humans || s.r() < CFG.attackP) { s.dead = q.uid; return { attack: q } }
      s.caught.push(q.uid)
    }
    for (const q of s.inside) q.looks++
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

  const api = { hungry, gapStart, look, eat, expel, TELLS, TOPICS, rng, roster, newNight, next, decide, afterVisit, revealOrder, ending, count, shows, P }
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api
})(typeof window !== 'undefined' ? window : globalThis, typeof CFG !== 'undefined' ? { CFG, PEOPLE, FILLER } : null)
