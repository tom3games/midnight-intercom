// 1夜の進み方（画面に依らない）。game.js と sim.mjs の両方で使う
;(function (root, G) {
  // ブラウザでは data.js の const は window に載らないので名前で読む
  const D = G || require('./data.js')
  const { CFG, PEOPLE, FILLER } = D
  const TELLS = ['blink', 'breath', 'glitch', 'talk', 'palm', 'light', 'peep']
  const PASSIVE = ['blink', 'breath', 'glitch'], ACTIVE = ['talk', 'palm', 'light', 'peep']
  const CHILD_TELLS = ['glitch', 'talk', 'peep']
  const HUMAN_ODD = [['peep', 0.12], ['glitch', 0.12], ['talk', 0.12], ['light', 0.1]]

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const pick = (r, a) => a[Math.floor(r() * a.length)]
  function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const P = id => PEOPLE.find(p => p.id === id)

  // 名簿（番地の順）
  function roster() {
    const rows = PEOPLE.filter(p => Array.isArray(p.addr)).map(p => ({ addr: p.addr, nm: p.nm })).concat(FILLER)
    rows.push({ addr: CFG.home, home: true })
    rows.sort((a, b) => a.addr[0] - b.addr[0] || a.addr[1] - b.addr[1])
    return rows
  }

  // 1人ぶんの「その夜の姿」を決める
  function makeVisitor(r, pid, creature, extra) {
    const p = P(pid), v = Object.assign({ pid, creature, tells: [], patience: CFG.patience[0] + r() * (CFG.patience[1] - CFG.patience[0]) }, extra)
    if (creature) {
      if (p.child) v.tells = shuffle(r, CHILD_TELLS).slice(0, 2)
      else {
        // 見ているだけで分かる変な所は多くて1つ。残りは確かめる操作でしか出ない
        const pas = r() < 0.6 ? [pick(r, PASSIVE)] : []
        v.tells = pas.concat(shuffle(r, ACTIVE).slice(0, 3 - pas.length))
      }
    } else {
      // 人間にも起こる変な所: その人のくせ、または誰にでも起こる事（一歩下がってのぞき穴に入らない・電波で乱れる・慌てて言い間違える・目が反射する）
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
    if (p.child && !creature) v.patience += 6
    return v
  }

  // 1夜を作る。tutorial なら1人目は手がかりの無い人間
  function newNight(seed, opts = {}) {
    const r = rng(seed)
    const adults = shuffle(r, PEOPLE.filter(p => !p.child).map(p => p.id))
    const n = CFG.visitors
    const faces = adults.slice(0, n - 1)
    const withChild = r() < 0.7
    if (withChild) faces.splice(5 + Math.floor(r() * 9), 0, 'p_child'); else faces.push(adults[n - 1])
    // 生命体の席（1人目は練習なら人間）
    let idx = shuffle(r, faces.map((_, i) => i).filter(i => !(opts.tutorial && i === 0)))
    const cre = new Set(idx.slice(0, CFG.creatures))
    const list = faces.map((pid, i) => makeVisitor(r, pid, cre.has(i)))
    if (opts.tutorial) { list[0].odd = []; list[0].tutorial = true }
    const dopAt = 11 + Math.floor(r() * 5)
    return { seed, r, list, i: -1, inside: [], lostH: 0, everC: 0, dopAt, dopDone: false, events: [], log: [], over: null }
  }

  // 次の訪問者（同じ顔の再訪はここで作る）
  function next(s) {
    s.i++
    if (s.i >= s.list.length) return null
    if (!s.dopDone && s.i >= s.dopAt && s.inside.length) {
      s.dopDone = true
      const x = s.inside.filter(q => !q.doppel)[0] || s.inside[0]
      const v = makeVisitor(s.r, x.pid, !x.creature, { doppel: true, twin: x.uid })
      if (!v.creature) v.patience += 4
      s.list[s.i] = v
    }
    const v = s.list[s.i]; v.uid = s.i
    return v
  }

  function count(s) { const c = s.inside.filter(q => q.creature).length; return { H: s.inside.length - c, C: c } }

  // 開ける / 切る / 時間切れ
  function decide(s, v, act) {
    s.log.push({ i: s.i, pid: v.pid, creature: v.creature, act })
    if (act === 'open') {
      if (s.inside.length >= CFG.cap) return false
      s.inside.push({ uid: v.uid, pid: v.pid, creature: v.creature, since: 0, reps: 0, doppel: !!v.doppel })
      if (v.creature) s.everC++
    } else if (!v.creature && s.inside.length < CFG.cap) s.lostH++   // 満員で断るのは数えない
    return true
  }

  // 1人ぶんが終わった後、家の中で起きる事
  function afterVisit(s) {
    const ev = []
    for (const q of s.inside.slice()) {
      if (!q.creature) continue
      q.since++
      if (q.since >= (q.reps ? CFG.replaceAgain : CFG.replaceAfter)) {
        const hs = s.inside.filter(x => !x.creature)
        if (hs.length) {
          const vic = hs[Math.floor(s.r() * hs.length)]
          vic.creature = true; vic.replaced = true; vic.since = 0; vic.reps = 1
          ev.push({ uid: vic.uid, by: q.uid })
        }
        q.since = 0; q.reps++
      }
    }
    if (count(s).C >= 3) s.over = 'swarm'
    return ev
  }

  function expel(s, uid) {
    const k = s.inside.findIndex(q => q.uid === uid); if (k < 0) return null
    const q = s.inside.splice(k, 1)[0]
    if (!q.creature) s.lostH++
    s.log.push({ expel: uid, creature: q.creature })
    return q
  }

  function ending(s) {
    if (s.over) return s.over
    const { H, C } = count(s)
    if (C >= 3) return 'swarm'
    if (H === 0) return 'alone'
    if (C >= 1) return 'erode'
    if (H < CFG.minRescue || s.lostH >= CFG.maxLost) return 'spread'
    if (H >= 7) return s.everC === 0 ? 'perfect' : 'full'
    return 'enough'
  }

  // 手がかりが「見える」か（人間のくせも同じ見え方で出る）
  function shows(v, t) { return v.tells.includes(t) || (v.odd || []).includes(t) }

  const api = { TELLS, rng, roster, newNight, next, decide, afterVisit, expel, ending, count, shows, P }
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api
})(typeof window !== 'undefined' ? window : globalThis, typeof CFG !== 'undefined' ? { CFG, PEOPLE, FILLER } : null)
