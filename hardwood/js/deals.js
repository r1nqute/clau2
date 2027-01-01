// 이적 시장: 서로 이득인 트레이드 조합 찾기 — AI끼리, 우리에게 오는 제안, 여러 구단에 제안 돌리기
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, AI = HM.AI;
  const OFF = { draft: 1, resign: 1, fa: 1 };

  // 한 팀의 형편: ros는 지금 트레이드할 수 있는 선수(계약이 끝난 선수는 뺀다), fx는 연봉 규정 검사용
  const side = (G, tid) => { const cy = AI.capYear(G), all = L.roster(G, tid), fx = F.side(G, tid, cy); return { tid, y: cy, all, ros: all.filter(p => p.contract && p.contract.exp >= cy), n: all.length, pay: fx.pay, cap: fx.cap, fx }; };
  const amt = p => p.contract ? p.contract.amt : 0;
  const within = (from, to, d) => !!from && U.dayDiff(from, to) <= d;

  // T가 받는 것(getP 선수, getK 지명권)의 대가로 pool·picks에서 내줄 수 있는 규정 안의 조합을 모두 훑는다
  // each({ps, ks, out}) — 가치 판단은 부르는 쪽이 한다
  function packages(G, T, O, getP, getK, pool, pickSets, each) {
    const m = getP.length, ins = getP.map(amt), floor = OFF[G.phase] ? 0 : 12;
    const test = ps => {
      const k = ps.length, outs = ps.map(amt);
      const nT = T.n - k + m, nO = O.n - m + k;
      if (nT > 15 || nO > 15 || nT < Math.min(floor, T.n) || nO < Math.min(floor, O.n)) return;
      const f = F.fits(T.fx, outs, ins, k > 1); if (!f.ok || !F.fits(O.fx, ins, outs, k > 1).ok) return;
      for (const ks of pickSets) if (k + ks.length) each(ps, ks, f.out, f);
    };
    test([]);
    for (let i = 0; i < pool.length; i++) {
      test([pool[i]]);
      for (let j = i + 1; j < pool.length; j++) {
        test([pool[i], pool[j]]);
        for (let q = j + 1; q < pool.length; q++) test([pool[i], pool[j], pool[q]]);
      }
    }
  }
  // 지명권 묶음: 없음, 2라운드, 1라운드, 1+2라운드, 1라운드 둘
  function pickSets(G, tid, max1 = 2) {
    const ks = AI.livePicks(G, tid).filter(k => !k.bonus && !(G.phase === 'draft' && k.season === G.season)).sort((a, b) => a.season - b.season);
    const r1 = ks.filter(k => k.round === 1), r2 = ks.filter(k => k.round === 2);
    const near = r1[0], far = r1.length > 1 ? r1[r1.length - 1] : null, sec = r2[0];
    const out = [[]];
    if (sec) out.push([sec]);
    if (near && max1 > 0) { out.push([near]); if (sec) out.push([near, sec]); }
    if (far && max1 > 0) out.push([far]);
    if (near && far && max1 > 1) out.push([near, far]);
    return out;
  }

  // ---------- 자리 맞음 ----------
  // 그 자리에서 몇 번째로 잘하는 선수가 되나: 주전이면 더 값을 치고, 자리가 겹치면 덜 친다
  function fitIn(T, p, minus = []) {
    const same = T.all.filter(x => x.pos === p.pos && x.pid !== p.pid && !minus.includes(x)).map(x => x.ovr).sort((a, b) => b - a);
    return p.ovr > (same[0] || 0) ? 1.14 : p.ovr > (same[1] || 0) ? 1.05 : 0.9;
  }
  const fitOut = (T, p) => { const r = T.all.filter(x => x.pos === p.pos && x.ovr > p.ovr).length; return r === 0 ? 1.08 : r === 1 ? 1 : 0.88; };

  // ---------- AI끼리 ----------
  const times = (v, k) => v > 0 ? v * k : v; // 부담스러운 계약(마이너스)은 자리와 상관없이 그대로
  const pickTeam = (list, w) => { const i = U.wpick(list.map((_, k) => k), list.map(w)); return list[i]; };
  const form = (G, t) => { const r = L.rec(G, t.tid); return r.w + r.l > 9 ? r.w / (r.w + r.l) - 0.5 : 0; };
  function aiTrade(G) {
    // 랭크 모드의 프로게이머는 아무 거래에나 끼지 않고 따로 사냥한다(Rank.hunt)
    const ai = G.teams.filter(t => t.tid !== G.userTid && !(G.mode === 'rank' && HM.Rank.lvOf(G, t.tid) === 3));
    // 최근에 옮긴 선수는 다시 내보내지 않는다
    const moved = new Set();
    for (const e of (G.tradeLog || []).slice(-60)) if (within(e.date, G.date, 75)) for (const id of [...e.o.ap, ...e.o.bp]) moved.add(id);
    const fresh = p => moved.has(p.pid) || within(p.signedDate, G.date, 60);
    // 오래 못 뛰는 선수를 즉시 전력으로 사지는 않는다(오프시즌에는 개막까지 나을 부상이면 괜찮다)
    const hurt = p => p.injury && p.injury.days > (OFF[G.phase] ? 110 : 25);
    const roll = Math.random();
    if (roll > 0.8) { const o = dump(G, p => fresh(p)); if (o) return o; }
    if (roll < 0.62) {
      // 1) 우승 도전 팀이 리빌딩 팀의 즉시 전력을 데려온다
      const con = pickTeam(ai, t => (t.strategy === 'contend' ? 3 : t.strategy === 'mid' ? 1 : 0.05) * (1 + 1.5 * form(G, t)));
      const reb = pickTeam(ai.filter(t => t !== con), t => (t.strategy === 'rebuild' ? 3 : t.strategy === 'mid' ? 0.8 : 0.03) * (1 - 1.5 * form(G, t)));
      return deal(G, con, reb, p => P.age(p, G.season) >= 26 && p.ovr >= 72.5 && !hurt(p) && !fresh(p), fresh);
    }
    // 2) 자리가 겹치는 두 팀이 선수를 맞바꾼다
    const A = pickTeam(ai, () => 1), B = pickTeam(ai.filter(t => t !== A), () => 1);
    return deal(G, A, B, p => p.ovr >= 71 && !hurt(p) && !fresh(p), fresh);
  }
  // buyer가 seller의 선수 한 명을 노린다. 둘 다 이득이라고 보는 조합이 있으면 성사시킨다
  function deal(G, buyer, seller, want, skip) {
    const X = side(G, buyer.tid), Y = side(G, seller.tid);
    X.fx.mx = []; Y.fx.mx = []; // 미드레벨 예외는 대개 자유계약에 남겨 둔다(연봉을 떠안는 거래에서만 쓴다)
    const cand = Y.ros.filter(want).map(p => {
      const star = p.ovr >= 86 ? 0.06 : p.ovr >= 82 ? 0.35 : 1; // 간판 선수는 좀처럼 나오지 않는다
      return { p, s: (times(AI.value(G, p, X.tid, { raw: true }), fitIn(X, p)) / Math.max(0.2, times(AI.giveValue(G, p, Y.tid), fitOut(Y, p)))) * star * (0.7 + Math.random() * 0.6) };
    }).filter(c => c.s > 0.75).sort((a, b) => b.s - a.s).slice(0, 4);
    const sets = pickSets(G, X.tid), kvX = new Map(), kvY = new Map();
    for (const k of new Set(sets.flat())) { kvX.set(k, AI.pickValue(G, k, X.tid)); kvY.set(k, AI.pickValue(G, k, Y.tid)); }
    for (const { p } of cand) {
      const getX = times(AI.value(G, p, X.tid, { raw: true }), fitIn(X, p)), giveY = times(AI.giveValue(G, p, Y.tid), fitOut(Y, p));
      const pool = X.ros.filter(x => !skip(x)).map(x => ({ x, g: times(AI.giveValue(G, x, X.tid), fitOut(X, x)), r: times(AI.value(G, x, Y.tid, { raw: true }), fitIn(Y, x, [p])) }))
        .filter(o => o.g < getX).sort((a, b) => b.r / (b.g + 0.4) - a.r / (a.g + 0.4)).slice(0, 12);
      const by = new Map(pool.map(o => [o.x, o]));
      let best = null, bs = 0;
      const inP = amt(p);
      packages(G, X, Y, [p], [], pool.map(o => o.x), sets, (ps, ks, out) => {
        // 사치세가 늘고 주는 것도 셈에 넣는다
        let g = AI.taxCost(G, X.tid, X.pay, X.pay - out + inP), r = -AI.taxCost(G, Y.tid, Y.pay, Y.pay - inP + out), top = 0;
        for (const x of ps) { const o = by.get(x); g += o.g; r += o.r; if (o.r > top) top = o.r; }
        if (ps.length > 1) r -= (r - top) * 0.25; // 자리 하나에 여러 명을 받으면 덜 친다
        for (const k of ks) { g += kvX.get(k); r += kvY.get(k); }
        const sx = getX - g * 1.03 - 0.05, sy = r - giveY * 1.03 - 0.05;
        if (sx <= 0 || sy <= 0) return;
        const s = Math.min(sx / (getX + 0.3), sy / (giveY + 0.3)) * (0.6 + Math.random() * 0.8) - ps.length * 0.02 - ks.length * 0.03;
        if (!best || s > bs) { best = { ps, ks, sx }; bs = s; }
      });
      if (!best) continue;
      const o = { a: X.tid, b: Y.tid, ap: best.ps.map(x => x.pid), bp: [p.pid], ak: best.ks.map(k => k.id), bk: [] };
      if (AI.tradeCheck(G, o).length) continue;
      if (Math.random() < 0.35) addCash(G, o, best.sx * 0.5);
      AI.execTrade(G, o);
      return o;
    }
    return null;
  }
  // 실제처럼 세 건에 한 건쯤은 현금이 함께 오간다(11만 달러의 형식적인 금액부터 한도까지). o.a가 보낸다
  const CASH = [0.013, 0.03, 0.06, 0.09, 0.13, 0.13, 0.18, 0.24, 0.35, 0.5, 0.75, 1];
  function addCash(G, o, room) {
    const y = AI.capYear(G), lim = F.cashLimit(y);
    for (let i = 0; i < 4; i++) {
      const k = Math.max(F.cashMin(y), Math.round(lim * U.pick(CASH) / 10) * 10);
      if (F.cashValue(y, k) > room) continue;
      o.ac = k; if (!AI.tradeCheck(G, o).length) return k;
      delete o.ac;
    }
    return 0;
  }
  // 연봉을 덜어 내려는 구단이 캡 여유나 트레이드 예외가 있는 구단에 선수를 넘긴다. 떠안는 대가로 지명권·현금을 얹는다
  // 받는 쪽 로스터가 15명이면 최저 연봉 선수 한 명을 돌려보낸다. only: 이 구단들에만 제안(성사시키지 않고 제안만 돌려준다)
  function dump(G, skip, only) {
    const cy = AI.capYear(G), cap = F.cap(cy), tax = F.hasTax(cy) ? F.taxLine(cy) : Infinity;
    // 사치세는 시즌이 끝날 때의 연봉으로 매기므로, 조금 넘은 구단은 마감 직전에 선 아래로 내려가려 한다
    const near = G.phase === 'regular' && U.dayDiff(G.date, G.cal.deadline) <= 12, lim = near ? 1 : 1.02;
    const over = G.teams.filter(t => t.tid !== G.userTid).map(t => { const pay = F.payroll(G, t.tid, cy); return { t, by: pay - Math.min(F.payLimit(G, t.tid, cy), tax * lim), just: near && pay > tax && pay < tax + cap * 0.06 }; }).filter(x => x.by > (near ? 0 : cap * 0.008));
    if (!over.length) return null;
    const X = side(G, pickTeam(over, x => x.by + (x.just ? cap * 0.08 : 0)).t.tid);
    const cand = X.ros.filter(p => !skip(p) && p.ovr < 84 && amt(p) > cap * 0.019 && !p.contract.rookie).map(p => ({ p, g: AI.giveValue(G, p, X.tid) }))
      .map(c => Object.assign(c, { s: AI.taxCost(G, X.tid, X.pay, X.pay - amt(c.p)) * -1 + amt(c.p) / cap * 2.5 - c.g + (X.pay > tax && X.pay - amt(c.p) <= tax ? 0.35 : 0) })).filter(c => c.s > 0.12).sort((a, b) => b.s - a.s).slice(0, 4);
    if (!cand.length) return null;
    const sets = pickSets(G, X.tid, 1), to = U.shuffle((only || G.teams.filter(t => t.tid !== G.userTid && t.tid !== X.tid)).slice());
    if (G.mode === 'rank') to.sort((a, b) => (HM.Rank.lvOf(G, b.tid) >= 2) - (HM.Rank.lvOf(G, a.tid) >= 2)); // 눈 밝은 감독이 먼저 알아챈다
    for (const c of cand) for (const t of to) {
      const Y = side(G, t.tid);
      const q = Y.n > 14 ? Y.ros.filter(x => !skip(x) && x.ovr < 72 && amt(x) < F.minSal(cy) * 2.2).sort((a, b) => AI.value(G, a, t.tid) - AI.value(G, b, t.tid))[0] : null, bk = q ? [amt(q)] : [];
      if (Y.n > 14 && !q || !q && X.n < 13) continue;
      if (!F.fits(Y.fx, bk, [amt(c.p)], false, [c.p.contract.exp - cy + 1]).ok || Y.pay + amt(c.p) - (bk[0] || 0) > F.payLimit(G, t.tid, cy)) continue;
      const need = 0.22 - AI.value(G, c.p, t.tid, { raw: true }) + (q ? AI.giveValue(G, q, t.tid) : 0);
      const pay = sets.map(ks => ({ ks, x: U.sum(ks.map(k => AI.pickValue(G, k, X.tid))), y: U.sum(ks.map(k => AI.pickValue(G, k, t.tid))) })).filter(q => q.y >= need && q.x < c.s).sort((a, b) => a.x - b.x)[0];
      if (!pay) continue;
      const o = { a: X.tid, b: t.tid, ap: [c.p.pid], bp: q ? [q.pid] : [], ak: pay.ks.map(k => k.id), bk: [] };
      if (AI.tradeCheck(G, o).length) continue;
      if (Math.random() < 0.6) addCash(G, o, Math.max(0.12, (c.s - pay.x) * 0.5));
      if (only) return o;
      AI.execTrade(G, o);
      return o;
    }
    return null;
  }
  // 그날의 이적 시장: 마감이 가까울수록 활발하다. 성사된 트레이드 목록을 돌려준다
  function marketDay(G) {
    let mean = 0;
    if (G.phase === 'regular') {
      if (G.date > G.cal.deadline) return [];
      const left = U.dayDiff(G.date, G.cal.deadline);
      mean = left <= 1 ? 7 : left <= 4 ? 3 : left <= 14 ? 0.75 : left <= 60 ? 0.14 : 0.03;
    } else if (G.phase === 'fa') mean = U.dayDiff(G.cal.fa, G.date) <= 14 ? 0.55 : 0.12;
    else if (G.phase === 'draft') mean = 6;
    mean *= (G.season >= 2015 ? 1.8 : 1.5) * (G.mode === 'rank' ? 0.7 : 1); // 요즘은 한 해에 마흔 건 안팎, 예전에는 서른 건 안팎이 성사됐다
    // 연봉을 덜어 내는 거래는 시장이 열린 동안 꾸준히 나온다
    const out = [], rush = G.phase === 'regular' && U.dayDiff(G.date, G.cal.deadline) <= 12;
    for (let i = rush ? 2 : 1; i > 0; i--) if (Math.random() < (G.phase === 'fa' ? 0.4 : rush ? 0.6 : 0.05)) { const o = dump(G, p => within(p.signedDate, G.date, 60)); if (o) { out.push(o); if (!rush) return out; } }
    let n = Math.floor(mean) + (Math.random() < mean % 1 ? 1 : 0);
    while (n-- > 0) { const o = aiTrade(G); if (o) out.push(o); }
    return out;
  }

  // ---------- 우리에게 오는 제안 ----------
  function offerToUser(G) {
    const user = G.userTid, me = side(G, user);
    // 캡 여유나 큰 트레이드 예외가 있으면, 연봉을 덜려는 구단이 대가를 얹어 선수를 떠넘기려 한다
    if (Math.random() < (me.cap - me.pay > me.cap * 0.03 || me.fx.tpe.some(e => e.a > me.cap * 0.03) ? 0.4 : me.fx.mx.some(e => e.a > me.cap * 0.03) ? 0.15 : 0)) { const o = dump(G, () => false, [G.teams[user]]); if (o) return o; }
    const mine = me.ros.filter(p => p.ovr >= 71 && !(p.injury && p.injury.days > 30) && !within(p.signedDate, G.date, 45));
    if (!mine.length) return null;
    for (let tries = 0; tries < 5; tries++) {
      const target = U.pick(mine), T = side(G, U.pick(G.teams.filter(t => t.tid !== user)).tid);
      const r = bestFor(G, T, me, [target], [], { spread: 0.5 });
      // 우리가 크게 손해 보는 제안은 보내지 않는다
      if (!r || r.gain <= -0.35 - r.lose * 0.12) continue;
      const o = { a: T.tid, b: user, ap: r.ps.map(p => p.pid), bp: [target.pid], ak: r.ks.map(k => k.id), bk: [] };
      if (!AI.aiAccepts(G, o, T.tid).ok) continue;
      // 현금을 얹어 오기도 한다
      if (Math.random() < 0.45) { const d = AI.tradeDelta(G, o, T.tid); if (addCash(G, o, Math.max(0.1, d.gets - d.gives * AI.needK(G, T.tid, user) - 0.1)) && !AI.aiAccepts(G, o, T.tid).ok) delete o.ac; }
      return o;
    }
    return null;
  }
  // T가 우리 자산(getP, getK)의 대가로 내놓을 가장 좋은 조합. want: 무엇을 더 원하나
  const WANT = {
    best: () => 1,
    now: (p, y) => p ? 0.55 + U.clamp((p.ovr - 70) / 16, 0, 1.1) : 0.45,
    young: (p, y) => p ? (P.age(p, y) <= 24 ? 1.45 : P.age(p, y) <= 26 ? 1 : 0.4) : 0.9,
    picks: p => p ? 0.4 : 1.7,
    save: p => p ? 1 : 1,
  };
  function bestFor(G, T, me, getP, getK, opt = {}) {
    const y = G.season, w = WANT[opt.want] || WANT.best, nk = AI.needK(G, T.tid, me.tid);
    let gT = getP.reduce((s, p) => s + AI.value(G, p, T.tid, { raw: true }), 0) + getK.reduce((s, k) => s + AI.pickValue(G, k, T.tid), 0);
    const tops = getP.map(p => AI.value(G, p, T.tid)).sort((a, b) => b - a), rest = tops.slice(1).reduce((s, x) => s + x, 0);
    const lose = getP.reduce((s, p) => s + AI.value(G, p, me.tid, { raw: true }), 0) + getK.reduce((s, k) => s + AI.pickValue(G, k, me.tid), 0);
    const inAmt = getP.reduce((s, p) => s + amt(p), 0);
    const pool = T.ros.map(x => ({ x, g: AI.giveValue(G, x, T.tid), r: times(AI.value(G, x, me.tid, { raw: true }), w(x, y) * (opt.spread ? 1 : fitIn(me, x, getP))) }))
      .filter(o => o.g * nk < gT + 0.2).sort((a, b) => b.r - a.r).slice(0, 14);
    const by = new Map(pool.map(o => [o.x, o])), sets = pickSets(G, T.tid);
    const kT = new Map(), kM = new Map();
    for (const k of new Set(sets.flat())) { kT.set(k, AI.pickValue(G, k, T.tid)); kM.set(k, AI.pickValue(G, k, me.tid) * w(null, y)); }
    let best = null, bs = -1e9;
    packages(G, T, me, getP, getK, pool.map(o => o.x), sets, (ps, ks, out) => {
      let g = 0, r = 0, top = 0;
      for (const x of ps) { const o = by.get(x); g += o.g; r += o.r; if (o.r > top) top = o.r; }
      if (ps.length > getP.length) r -= (r - top) * 0.25;
      for (const k of ks) { g += kT.get(k); r += kM.get(k); }
      const got = getP.length > ps.length ? gT - rest * 0.25 : gT;
      const tT = AI.taxCost(G, T.tid, T.pay, T.pay - out + inAmt), tM = AI.taxCost(G, me.tid, me.pay, me.pay - inAmt + out);
      if (got - tT < g * nk + 0.15) return;
      let s = r - tM * 0.6 + (opt.want === 'save' ? (inAmt - out) / T.cap * 14 : 0);
      if (opt.spread) s *= 1 - Math.random() * opt.spread;
      if (s > bs) { bs = s; best = { ps, ks, out, score: s }; }
    });
    if (!best) return null;
    const real = best.ps.reduce((s, p) => s + AI.value(G, p, me.tid, { raw: true }), 0) + best.ks.reduce((s, k) => s + AI.pickValue(G, k, me.tid), 0);
    return Object.assign(best, { gain: real - lose, lose, inAmt });
  }
  // 여러 구단에 제안 돌리기: 구단마다 가장 좋은 대답 하나씩, 좋은 순서로
  function shop(G, pids, pickIds, want = 'best', only = -1) {
    const me = side(G, G.userTid), getP = pids.map(id => G.players[id]).filter(Boolean), getK = pickIds.map(id => G.picks.find(k => k.id === id)).filter(Boolean);
    if (!getP.length && !getK.length) return [];
    const out = [];
    for (const t of G.teams) {
      if (t.tid === G.userTid || only >= 0 && t.tid !== only) continue;
      const r = bestFor(G, side(G, t.tid), me, getP, getK, { want });
      if (!r) continue;
      const o = { a: G.userTid, b: t.tid, ap: pids.slice(), bp: r.ps.map(p => p.pid), ak: pickIds.slice(), bk: r.ks.map(k => k.id) };
      if (AI.aiAccepts(G, o, t.tid).ok) out.push({ t, o, gain: r.gain, score: r.score, save: r.inAmt - r.out });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  HM.Deals = { aiTrade, dump, marketDay, offerToUser, shop, packages, side, pickSets };
})();
