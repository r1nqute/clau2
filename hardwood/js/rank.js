// AI 랭크 모드: 나를 뺀 모든 구단을 상대 감독(AI)이 맡는다. 수준은 하·중·상·프로게이머 네 단계이고 구단에 무작위로 나눈다.
// 숨은 능력치 보너스는 없다. 모두 같은 규칙으로 하고, 오직 판단(선수 보는 눈·트레이드·계약·드래프트·전술·경기 중 대응)만 다르다.
// 이 파일은 감독과 판단, 랭크 점수를 맡는다. 말투와 채팅은 rank-talk.js, 화면은 ui-rank.js
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, AI = HM.AI, Sim = HM.Sim, Adv = HM.Adv;
  const clamp = U.clamp;

  // noise: 선수 값을 잘못 보는 정도, taste: 취향에 휘둘리는 정도, pay: 계약 값어치를 이해하는 정도, need: 트레이드에서 바라는 이문,
  // floor: 시장 값을 아는 정도(헐값에 내주지 않는 바닥), scout: 드래프트 눈의 흐림, miss: 그날 접속하지 않을 확률
  const LV = [
    { k: 0, ko: '하', full: '하', noise: 0.30, taste: 1, pay: 0.35, need: 1.0, floor: 0.5, scout: 2.3, miss: 0.4, keep: 0.72, rp: [820, 1250] },
    { k: 1, ko: '중', full: '중', noise: 0.15, taste: 0.5, pay: 0.9, need: 1.06, floor: 0.85, scout: 1, miss: 0.15, keep: 0.85, rp: [1250, 1650] },
    { k: 2, ko: '상', full: '상', noise: 0.06, taste: 0.2, pay: 1, need: 1.1, floor: 1, scout: 0.5, miss: 0.05, keep: 0.93, rp: [1650, 2050] },
    { k: 3, ko: '프로', full: '프로게이머', noise: 0, taste: 0, pay: 1, need: 1.15, floor: 1.08, scout: 0.1, miss: 0, keep: 0.98, rp: [2250, 2650] },
  ];
  const on = G => !!(G && G.mode === 'rank' && G.rank);
  const mgr = (G, tid) => on(G) ? tid === G.userTid ? G.rank.me : G.rank.mgrs[tid] || null : null;
  // 상대 감독의 수준(0~3). 랭크 모드가 아니거나 내 구단이면 -1
  const lvOf = (G, tid) => { if (!G || G.mode !== 'rank' || tid < 0 || tid === G.userTid || !G.rank) return -1; const m = G.rank.mgrs[tid]; return m ? m.lv : -1; };

  // ---------- 선수 보는 눈 ----------
  // 같은 감독은 한 시즌 동안 같은 선수를 같은 눈으로 본다(볼 때마다 값이 달라지지 않는다)
  const z = s => (U.hrand(s) + U.hrand(s + '~') + U.hrand('~' + s) - 1.5) * 1.63; // 대략 표준정규
  const TASTE = {
    star: { ko: '이름값', say: '이름난 스타를 좋아합니다', f: p => p.ovr >= 84 ? 1.3 : p.ovr < 74 ? 0.75 : 1 },
    young: { ko: '유망주', say: '어린 유망주를 모읍니다', f: (p, a) => a <= 23 ? 1.4 : a >= 30 ? 0.72 : 1 },
    vet: { ko: '베테랑', say: '검증된 베테랑을 믿습니다', f: (p, a) => a >= 30 ? 1.45 : a <= 22 ? 0.75 : 1 },
    score: { ko: '득점력', say: '점수 많이 넣는 선수를 높이 칩니다', f: p => p.t.usg >= 0.25 ? 1.35 : p.t.usg < 0.17 ? 0.8 : 1 },
    def: { ko: '수비', say: '수비수를 아낍니다', f: p => p.d >= 1 ? 1.35 : p.d < -1 ? 0.8 : 1 },
    pick: { ko: '지명권', say: '지명권을 모읍니다', f: () => 0.94, k: 1.5 },
    big: { ko: '장신', say: '키 큰 선수를 좋아합니다', f: p => p.hgt >= 208 ? 1.3 : p.hgt <= 193 ? 0.84 : 1 },
    three: { ko: '3점슛', say: '3점 잘 쏘는 선수를 모읍니다', f: p => p.a.tp >= 72 ? 1.3 : p.a.tp < 50 ? 0.84 : 1 },
  };
  const memo = { G: null, s: 0, at: new Map() };
  function eye(G, p, tid, m) {
    if (memo.G !== G || memo.s !== G.season) { memo.G = G; memo.s = G.season; memo.at.clear(); }
    const key = m.id * 100000 + p.pid, hit = memo.at.get(key); if (hit !== undefined) return hit;
    const lv = LV[m.lv], t = TASTE[m.taste];
    let x = Math.exp(lv.noise * clamp(z(`${m.id}|${p.pid}|${G.season}`), -2, 2));
    if (t && lv.taste) x *= 1 + (t.f(p, P.age(p, G.season)) - 1) * lv.taste;
    memo.at.set(key, x);
    return x;
  }
  // 그 감독이 보는 선수의 값(AI.value가 부른다)
  function see(G, p, tid, v, opt) {
    if (G.mode !== 'rank' || tid < 0) return v;
    const lv = lvOf(G, tid); if (lv < 0 || lv === 3) return v;
    void opt;
    return v > 0 ? v * eye(G, p, tid, G.rank.mgrs[tid]) : v * LV[lv].pay; // 나쁜 계약이 짐이라는 것을 초보는 잘 모른다
  }
  function seePick(G, pk, tid, v) {
    if (G.mode !== 'rank' || tid < 0) return v;
    const lv = lvOf(G, tid); if (lv < 0 || lv === 3) return v;
    const m = G.rank.mgrs[tid], t = TASTE[m.taste];
    return v * Math.exp(LV[lv].noise * 0.9 * clamp(z(`${m.id}|k${pk.id}`), -2, 2)) * (t && t.k ? 1 + (t.k - 1) * LV[lv].taste : 1);
  }
  // 계약(연봉 대비 값어치)을 얼마나 셈에 넣나
  const payEye = (G, tid) => { const lv = lvOf(G, tid); return lv < 0 ? 1 : LV[lv].pay; };

  // ---------- 팀의 힘 ----------
  // 경기 엔진이 쓰는 그대로: 100포제션당 득실 = 1.38 × Σ(출전 비율 × (공격 기여 + 수비 기여))
  const bpm = p => p.o + p.d;
  const W_OLD = [36.5, 34, 31.5, 29, 26.5, 23.5, 20.5, 17, 13, 8.5].map(x => x / 48), W_NEW = [33.5, 31.5, 29.5, 27.5, 26, 23.5, 21, 18.5, 15.5, 13.5].map(x => x / 48);
  const weights = y => { const k = clamp((y - 2011) / 7, 0, 1); return W_OLD.map((v, i) => v + (W_NEW[i] - v) * k); };
  const fit = (G, p) => !(p.injury && p.injury.days > 25);
  // vals: 기여도를 큰 순서로 늘어놓은 것
  function powerOf(vals, w) { let s = 0; for (let i = 0; i < w.length; i++) s += w[i] * (i < vals.length ? vals[i] : -4.5); return s * 1.38; }
  const power = (G, tid) => powerOf(L.roster(G, tid).filter(p => fit(G, p)).map(bpm).sort((a, b) => b - a), weights(G.season));
  const powerRank = G => G.teams.map(t => [t.tid, power(G, t.tid)]).sort((a, b) => b[1] - a[1]);

  // ---------- 경기 계획 ----------
  const FOC = ['bal', 'in', 'out', 'motion', 'star'], DEF = ['man', 'zone', 'press'], REB = ['bal', 'crash', 'back'];
  const BASE = { pace: 1, focus: 'bal', def: 'man', reb: 'bal' };
  const term = (O, D, o, d, B) => Sim.tacticTermFor(O, D, o, d, B);
  // 상대 전술에 맞서는 가장 좋은 전술. A·B는 선수 목록(평균만 쓰므로 평균 선수 한 명이어도 된다)
  // noise: 판단이 빗나가는 정도(수준이 낮을수록 크다)
  function respond(A, B, opTac, base, opt = {}) {
    let b = null, bs = -1e9; const off = () => opt.noise ? (Math.random() - 0.5) * 2 * opt.noise : 0;
    for (const reb of REB) {
      let f = null, fs = -1e9, d = null, ds = -1e9;
      for (const focus of FOC) { const x = term(A, B, { focus, reb }, opTac, base) + off(); if (x > fs) { fs = x; f = focus; } }
      for (const def of DEF) {
        if (def === 'press' && opt.noPress) continue;
        const x = -term(B, A, opTac, { def, reb }, base) - (def === 'press' ? 0.35 : 0) + off(); // 압박은 체력을 더 쓴다
        if (x > ds) { ds = x; d = def; }
      }
      if (fs + ds > bs) { bs = fs + ds; b = { focus: f, def: d, reb }; }
    }
    return { tac: b, s: bs };
  }
  const worth = (A, B, t, o, base) => term(A, B, t, o, base) - term(B, A, o, t, base) - (t.def === 'press' ? 0.35 : 0);
  function bestTactics(G, me, op, opTac, lead, noise) {
    const b = respond([me], [op], opTac, L.tacBase(G), { noise }).tac;
    b.pace = lead >= 3 ? 2 : lead <= -3 ? 0 : 1; // 강한 쪽은 포제션을 늘리고, 약한 쪽은 줄여 이변을 노린다
    return b;
  }
  // 선수별 지시: 잘하는 것을 더 하게, 못하는 것은 덜 하게. 에이스가 혼자 다 쏘지는 않게 몰아주기는 아껴 쓴다
  function orders(G, players, minutes, full) {
    const B = L.tacBase(G), out = {}, rot = players.filter(p => minutes[p.pid] > 8), m = U.sum(rot.map(p => p.o * minutes[p.pid])) / (U.sum(rot.map(p => minutes[p.pid])) || 1);
    for (const p of rot) {
      const dt = p.a.tp - B.tp, dd = p.a.ins - B.ins, t = dt >= 6 ? 1 : dt <= -6 && p.t.r3 > 0.05 ? -1 : 0, d = dd >= 5 ? 1 : dd <= -5 ? -1 : 0;
      let u = 0;
      if (full) u = p.o < m - 0.8 ? -1 : p.o > m + 0.9 && p.t.usg < 0.3 ? 1 : 0;
      if (t || d || u) out[p.pid] = { u, t, d };
    }
    return out;
  }
  // 한 경기의 준비. src: season.js가 만든 팀 정보(선수·전술·로테이션). 감독 수준에 맞게 바꿔 돌려준다
  function plan(G, src, oppTid, po) {
    const lv = lvOf(G, src.tid); if (lv < 0) return src;
    const m = G.rank.mgrs[src.tid], y = G.season;
    if (lv === 0) { // 초보: 상대와 상관없이 늘 하던 대로, 에이스는 쉬지 않고, 눈에 띄는 선수 위주로
      const list = src.players.slice().sort((a, b) => b.ovr * eyeSm(G, b, m) - a.ovr * eyeSm(G, a, m)), tpl = [41, 38, 35, 32, 29, 24, 19, 14, 8], minutes = {};
      list.forEach((p, i) => { minutes[p.pid] = tpl[i] || 0; });
      src.rotation = { auto: false, starters: list.slice(0, 5).map(p => p.pid), minutes };
      src.tactics = Object.assign({}, BASE, m.style);
      return src;
    }
    if (lv === 1) return src; // 보통: 팀에 맞는 전술 하나를 시즌 내내 쓴다(AI.aiTactics)
    const rot = Sim.autoRotation(src.players, po, null, y), minutes = rot.minutes, ot = G.teams[oppTid];
    const opp = L.roster(G, oppTid).filter(p => !(p.injury && p.injury.days > 0)), orot = Sim.autoRotation(opp, po, null, y).minutes;
    const me = Sim.profile(src.players, minutes), op = Sim.profile(opp, orot), lead = memoPower(G, src.tid) - memoPower(G, oppTid);
    const opTac = oppTid === G.userTid && lv === 3 ? spied(G) : Object.assign({}, BASE, G.rank.last && G.rank.last[oppTid] || ot.tactics);
    src.tactics = bestTactics(G, me, op, opTac, lead, lv === 3 ? 0 : 0.9);
    src.instr = orders(G, src.players, minutes, lv === 3);
    return src;
  }
  const eyeSm = (G, p, m) => 1 + 0.06 * clamp(z(`${m.id}|${p.pid}|${G.season}`), -2, 2);
  // 팀의 힘은 하루에 한 번만 계산해 둔다
  let pw = { key: '', at: {} };
  function memoPower(G, tid) { const key = `${G.date}|${G.phase}|${(G.tradeLog || []).length}`; if (pw.G !== G || pw.key !== key) pw = { G, key, at: {} }; return pw.at[tid] ?? (pw.at[tid] = power(G, tid)); }
  // 프로는 내가 최근 경기에서 쓴 전술을 보고 온다(경기마다 기록해 둔 것 가운데 가장 자주 쓴 것)
  function spied(G) {
    const seen = G.rank.me.tac || [], base = Object.assign({}, BASE, G.teams[G.userTid].tactics);
    if (!seen.length) return base;
    const out = {}; for (const k of ['pace', 'focus', 'def', 'reb']) { const c = {}; for (const t of seen) c[t[k]] = (c[t[k]] || 0) + 1; const v = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; out[k] = k === 'pace' ? +v : v; }
    return out;
  }

  // ---------- 경기 중 대응 ----------
  // 상(2): 쿼터가 바뀔 때 전술을 다시 보고, 접전 막판에는 지금 가장 좋은 다섯 명을 쓴다
  // 프로(3): 몇 포제션마다 코트 위 열 명과 상대가 지금 쓰는 전술을 보고 맞받아친다
  const brainOf = (G, tid) => { const lv = lvOf(G, tid); return lv >= 2 ? lv : 0; };
  const isG = r => r.p.pos === 'PG' || r.p.pos === 'SG' || r.p.a.hdl >= 72, isB = r => r.p.pos === 'C' || r.p.pos === 'PF' || r.p.hgt >= 208;
  // 지금 이 순간 가장 강한 다섯 명(체력까지 셈한 공격·수비 기여). 볼핸들러와 빅맨은 한 명씩 지킨다
  function bestFive(game, t) {
    const v = r => game.oVal(r) + game.dVal(r), av = t.roster.filter(r => !r.out).sort((a, b) => v(b) - v(a)); if (av.length < 5) return null;
    const pick = av.slice(0, 5), rest = av.slice(5);
    if (!pick.some(isG)) { const c = rest.find(isG); if (c) pick[4] = c; }
    if (!pick.some(isB)) { const c = rest.find(isB); if (c) pick[isG(pick[4]) && pick.filter(isG).length === 1 ? 3 : 4] = c; }
    return pick;
  }
  function live(game, side, lv) {
    const seen = game._brain || (game._brain = [{}, {}]), S = seen[side], my = game.T[side], op = game.T[1 - side], margin = game.score[side] - game.score[1 - side], newQ = S.q !== game.q; S.q = game.q;
    const close = game.q >= 4 && game.clock <= (lv === 3 ? 330 : 240) && Math.abs(margin) <= 11;
    if (close) { const five = bestFive(game, my); if (five) { game.setCourt(my, five); my.holdUntil = game.elapsed + 90; } } // 접전 막판: 가장 강한 다섯 명
    if (!S.me) { const min = t => Object.fromEntries(t.roster.map(r => [r.p.pid, r.target])); S.me = [Sim.profile(my.roster.map(r => r.p), min(my))]; S.op = [Sim.profile(op.roster.map(r => r.p), min(op))]; S.pace0 = my.tac.pace; }
    // 앞서면 시간을 쓰고, 뒤지면 서두른다
    if (game.q >= 4 && game.clock <= 420) my.tac.pace = margin >= 5 ? 0 : margin <= -7 ? 2 : 1;
    // 전술은 상대가 바꿨을 때와 막판에만 다시 고른다. 눈치채는 데 시간이 조금 걸린다
    const key = `${op.tac.focus}${op.tac.def}${op.tac.reb}`;
    if (lv === 3 ? !close && S.key === key : !newQ || game.q === 1) { S.due = 0; return; }
    if (lv === 3 && !close && S.key) { if (!S.due) S.due = game.possCount + U.randInt(4, 14); if (game.possCount < S.due) return; }
    S.key = key; S.due = 0;
    const A = close ? my.court.map(r => r.p) : S.me, B = close ? op.court.map(r => r.p) : S.op, base = game.env.lgT, was = { focus: my.tac.focus, def: my.tac.def };
    const r = respond(A, B, op.tac, base, { noPress: avgE(my) < 0.72, noise: lv === 3 ? 0 : 0.9 });
    if (r.s > worth(A, B, my.tac, op.tac, base) + 0.25) Object.assign(my.tac, r.tac);
    const ch = ['focus', 'def'].filter(k => my.tac[k] !== was[k]);
    if (ch.length) { S.changes = (S.changes || 0) + 1; if (game.live && game.onBrain) game.onBrain(side, ch, my.tac, was); }
  }
  const avgE = t => U.avg(t.court.map(r => r.energy));
  // 두 팀이 어떤 전술을 얼마나 썼는지 세어 둔다
  function watch(game) { const c = game._use || (game._use = [{}, {}]); for (const t of game.T) { const k = `${t.tac.pace}|${t.tac.focus}|${t.tac.def}|${t.tac.reb}`; c[t.side][k] = (c[t.side][k] || 0) + 1; } }
  const mainTac = game => [0, 1].map(s => { const c = (game._use || [])[s], k = c && Object.entries(c).sort((a, b) => b[1] - a[1])[0], t = game.T[s].tac; if (!k) return { pace: t.pace, focus: t.focus, def: t.def, reb: t.reb }; const [pace, focus, def, reb] = k[0].split('|'); return { pace: +pace, focus, def, reb }; });

  // ---------- 이적 시장 ----------
  const OFF = { draft: 1, resign: 1, fa: 1 };
  // 시장 값: 누구의 취향도 섞이지 않은 값(하루에 한 번 계산)
  const fm = { G: null, key: '', m: new Map() };
  function fair(G, p) { const key = `${G.date}|${G.phase}`; if (fm.G !== G || fm.key !== key) { fm.G = G; fm.key = key; fm.m.clear(); } let v = fm.m.get(p.pid); if (v === undefined) fm.m.set(p.pid, v = AI.value(G, p, -1, { raw: true, strat: 'mid' })); return v; }
  const fairPick = (G, k) => AI.pickValue(G, k, -1);
  // 앞을 내다본 값: 한 해 뒤의 능력과 나이로 다시 매긴 시장 값(프로·상위 감독만 본다). 나이 든 선수는 비싸 보여도 곧 떨어진다
  const nx = { G: null, s: 0, o: new Map(), key: '', v: new Map() };
  function nextOvr(G, p) { const k = p.pid * 128 + Math.round(p.ovr); if (nx.G !== G || nx.s !== G.season) { nx.G = G; nx.s = G.season; nx.o.clear(); nx.key = ''; } let v = nx.o.get(k); if (v === undefined) nx.o.set(k, v = HM.Prog.expectNext(G, p)); return v; }
  function fairNext(G, p) {
    nextOvr(G, p); const key = `${G.date}|${G.phase}`; if (nx.key !== key) { nx.key = key; nx.v.clear(); }
    let v = nx.v.get(p.pid); if (v !== undefined) return v;
    const q = Object.create(p); q.ovr = nextOvr(G, p); q.pa = Math.max(q.ovr, p.pa); q.born = p.born - 1;
    nx.v.set(p.pid, v = AI.value(G, q, -1, { raw: true, strat: 'mid' })); return v;
  }
  const fairSide = (G, ps, ks) => U.sum(ps.map(id => fair(G, G.players[id]))) + U.sum(ks.map(id => fairPick(G, G.picks.find(k => k.id === id))));
  // 트레이드를 받아들일 때 바라는 몫: 수준이 높을수록 이문을 남기려 하고, 내게 당한 적이 있으면 더 깐깐해진다
  function needOf(G, tid, other) {
    const lv = lvOf(G, tid); if (lv < 0) return 1.06;
    return LV[lv].need + (other === G.userTid ? clamp(G.rank.mgrs[tid].burn || 0, 0, 0.5) : 0);
  }
  const floorOf = (G, tid) => { const lv = lvOf(G, tid); return lv < 0 ? 1 : LV[lv].floor; };
  // 트레이드가 끝난 뒤: 손해 본 감독은 기억한다
  function afterTrade(G, o) {
    if (!on(G)) return;
    for (const [me, op, gp, gk, lp, lk] of [[o.a, o.b, o.bp, o.bk, o.ap, o.ak], [o.b, o.a, o.ap, o.ak, o.bp, o.bk]]) {
      const m = mgr(G, me); if (!m) continue;
      const d = fairSide(G, gp, gk) - fairSide(G, lp, lk);
      if (me !== G.userTid && op === G.userTid) m.burn = clamp((m.burn || 0) + (d < -0.6 ? Math.min(0.2, -d * 0.03) : d > 0.6 ? -0.05 : 0), 0, 0.5);
      m.tg = Math.round(((m.tg || 0) + d) * 10) / 10; m.tn = (m.tn || 0) + 1; // 이번 시즌 트레이드 손익과 건수
    }
  }

  // 프로와 상위 감독의 사냥: 남들이 잘못 매긴 값을 찾아 전력과 자산을 함께 불린다
  // U = 전력 이득 × a + 자산 이득 × b − 사치세. 상대가 스스로 받아들이는 거래만 한다(같은 규칙)
  // far: 앞날(다음 시즌)을 얼마나 셈에 넣나
  const HUNT = [null, null, { n: 4, max: 5, a: 1.9, b: 1, min: 0.9, top: 2, far: 0.35 }, { n: 10, max: 16, a: 2.1, b: 1, min: 0.45, top: 4, far: 0.5 }];
  // 전력 계산에 쓰는 기여도: 여름에는 다음 시즌 예상치로, 시즌 중에는 지금과 다음을 섞어서
  function bpmAt(G, p, lv) { const k = OFF[G.phase] ? (lv === 3 ? 1 : 0.5) : lv === 3 ? 0.25 : 0.1; return bpm(p) * (1 - k) + HM.Ratings.ovrToBpm(nextOvr(G, p)) * k; }
  function hunt(G, tid, opt = {}) {
    const lv = lvOf(G, tid), H = HUNT[lv]; if (!H) return null;
    const D = HM.Deals, m = G.rank.mgrs[tid], y = G.season, off = OFF[G.phase], W = weights(y), X = D.side(G, tid);
    if ((m.tn || 0) >= H.max) return null;
    const win = G.teams[tid].strategy === 'contend' || powerRank(G).findIndex(x => x[0] === tid) < 12, al = win ? H.a : H.a * 0.6, be = H.b;
    const fv = p => fair(G, p) * (1 - H.far) + fairNext(G, p) * H.far; // 이 감독이 보는 진짜 값
    const moved = opt.moved || movedSet(G), fresh = p => moved.has(p.pid) || p.signedDate && U.dayDiff(p.signedDate, G.date) < 60, hurt = p => p.injury && p.injury.days > (off ? 90 : 12);
    const vals = X.all.filter(p => !(p.injury && p.injury.days > (off ? 110 : 40))).map(p => [p.pid, bpmAt(G, p, lv)]).sort((a, b) => b[1] - a[1]);
    // 뺄 선수(out)와 더할 값(add, 큰 순서)으로 전력을 다시 센다
    const pow = (out, add) => { let s = 0, i = 0, j = 0, n = 0; while (n < W.length) { while (i < vals.length && out.includes(vals[i][0])) i++; const a = i < vals.length ? vals[i][1] : -4.5, b = j < add.length ? add[j] : -99; if (b >= a) { s += W[n] * b; j++; } else { s += W[n] * a; i++; } n++; } return s * 1.38; };
    const base = pow([], []), P0 = [];
    const ppl = G.teams.filter(t => t.tid !== tid && t.tid !== G.userTid && m.lastTo !== t.tid), wt = [3, 1.6, 0.6, 0.2];
    for (let i = 0; i < H.n && ppl.length; i++) { const k = U.wpick(ppl.map((_, q) => q), ppl.map(t => wt[lvOf(G, t.tid)] || 1)); P0.push(ppl.splice(k, 1)[0]); }
    const keepK = pickSetsOf(G, tid, 2), kx = new Map(); for (const k of new Set(keepK.flat())) kx.set(k, fairPick(G, k));
    const mine = X.ros.filter(p => !fresh(p)).map(p => ({ p, f: fv(p), c: al * (base - pow([p.pid], [])) + be * fv(p) }));
    const star = Math.max(...X.all.map(p => p.ovr));
    let best = null;
    const keep = (u, o, gain) => { if (u > H.min + (m.tn || 0) * 0.04 && (!best || u > best.u)) best = { u, o, gain }; };
    for (const t of P0) {
      const Y = D.side(G, t.tid), need = needOf(G, t.tid, tid), ny = lvOf(G, t.tid);
      // 1) 사기: 저쪽이 값을 낮춰 보는 선수를, 저쪽이 높게 보는 내 자산으로
      const tg = Y.ros.filter(p => !fresh(p) && !hurt(p) && p.ovr >= 70).map(p => { const g = AI.giveValue(G, p, t.tid); return { p, g, s: (al * (pow([], [bpmAt(G, p, lv)]) - base) + be * fv(p)) / (Math.max(0, g) + 0.7) }; }).sort((a, b) => b.s - a.s).slice(0, H.top);
      const pool = mine.map(x => ({ x: x.p, f: x.f, c: x.c, v: AI.value(G, x.p, t.tid, { raw: true }) })).filter(o => o.v > -0.5).sort((a, b) => b.v / (b.c + 0.6) - a.v / (a.c + 0.6)).slice(0, 9), by = new Map(pool.map(o => [o.x, o]));
      const ky = new Map(); for (const k of kx.keys()) ky.set(k, AI.pickValue(G, k, t.tid));
      for (const { p, g } of tg) {
        const b1 = bpmAt(G, p, lv), f1 = fv(p), inA = p.contract.amt; let lastPs = null, dp = 0;
        D.packages(G, X, Y, [p], [], pool.map(o => o.x), keepK, (ps, ks, out) => {
          let v = 0, top = 0, c = 0; for (const x of ps) { const o = by.get(x); v += o.v; c += o.f; if (o.v > top) top = o.v; }
          if (ps.length > 1) v -= (v - top) * 0.25;
          for (const k of ks) { v += ky.get(k); c += kx.get(k); }
          if (v - AI.taxCost(G, Y.tid, Y.pay, Y.pay - inA + out) < g * need + 0.15) return;
          if (lastPs !== ps) { lastPs = ps; dp = pow(ps.map(x => x.pid), [b1]) - base; }
          keep(al * dp + be * (f1 - c) - AI.taxCost(G, X.tid, X.pay, X.pay - out + inA) * 0.7 - 0.06 * (ps.length + ks.length), { a: X.tid, b: Y.tid, ap: ps.map(x => x.pid), bp: [p.pid], ak: ks.map(k => k.id), bk: [] }, dp);
        });
      }
      // 2) 팔기: 저쪽이 지나치게 좋아하는 내 선수를 여러 자산과 바꾼다
      if (ny > 1) continue;
      const sell = mine.filter(x => x.p.ovr < star || !win).map(x => ({ x: x.p, f: x.f, v: AI.value(G, x.p, t.tid, { raw: true }) })).filter(o => o.v > 1.2).sort((a, b) => b.v / (b.f + 0.8) - a.v / (a.f + 0.8)).slice(0, 2);
      if (!sell.length) continue;
      const yp = Y.ros.filter(p => !fresh(p) && !hurt(p)).map(p => ({ x: p, g: AI.giveValue(G, p, t.tid), f: fv(p), b: bpmAt(G, p, lv) })).sort((a, b) => (b.f + Math.max(0, b.b) * 0.8) / (Math.max(0, b.g) + 0.6) - (a.f + Math.max(0, a.b) * 0.8) / (Math.max(0, a.g) + 0.6)).slice(0, 8), yby = new Map(yp.map(o => [o.x, o])), ys = pickSetsOf(G, t.tid, 2);
      const yk = new Map(); for (const k of new Set(ys.flat())) yk.set(k, [AI.pickValue(G, k, t.tid), fairPick(G, k)]);
      for (const { x, f, v } of sell) D.packages(G, Y, X, [x], [], yp.map(o => o.x), ys, (ps, ks, out) => {
        let g = 0, c = 0; for (const q of ps) { const o = yby.get(q); g += o.g; c += o.f; } for (const k of ks) { const z = yk.get(k); g += z[0]; c += z[1]; }
        const inA = x.contract.amt;
        if (v - AI.taxCost(G, Y.tid, Y.pay, Y.pay - out + inA) < g * need + 0.15) return;
        const dp = pow([x.pid], ps.map(q => yby.get(q).b).sort((a, b) => b - a)) - base;
        keep(al * dp + be * (c - f) - AI.taxCost(G, X.tid, X.pay, X.pay - inA + out) * 0.7 - 0.06 * (ps.length + ks.length), { a: X.tid, b: Y.tid, ap: [x.pid], bp: ps.map(q => q.pid), ak: [], bk: ks.map(k => k.id) }, dp);
      });
    }
    if (!best || AI.tradeCheck(G, best.o).length || !AI.aiAccepts(G, best.o, best.o.b).ok) return null;
    AI.execTrade(G, best.o); m.lastTo = best.o.b;
    return best;
  }
  const pickSetsOf = (G, tid, n) => HM.Deals.pickSets(G, tid, n);
  // 최근에 옮긴 선수는 다시 내보내지 않는다
  function movedSet(G) { const s = new Set(); for (const e of (G.tradeLog || []).slice(-60)) if (U.dayDiff(e.date, G.date) <= 75) for (const id of [...e.o.ap, ...e.o.bp]) s.add(id); return s; }
  // 그날 사냥에 나설 감독들. 성사된 거래 목록을 돌려준다
  function huntDay(G) {
    if (!on(G)) return [];
    const ph = G.phase, left = ph === 'regular' ? U.dayDiff(G.date, G.cal.deadline) : 99; if (left < 0) return [];
    const k = ph === 'preseason' ? (G.season === G.startYear ? 0.5 : 0.3) : ph === 'regular' ? left <= 2 ? 0.5 : left <= 14 ? 0.18 : 0.045 : ph === 'fa' ? 0.12 : ph === 'draft' ? 1 : 0, out = [];
    if (!k) return out;
    let moved = null;
    for (const t of U.shuffle(G.teams.slice())) {
      const lv = lvOf(G, t.tid); if (lv < 2 || Math.random() > (lv === 3 ? k : k * 0.4)) continue;
      moved = moved || movedSet(G);
      const r = hunt(G, t.tid, { moved }); if (r) { out.push(r); moved = null; }
    }
    return out;
  }

  // ---------- 자유계약·재계약·드래프트 ----------
  // 자유계약 선수에게 내미는 조건. null이면 나서지 않는다. dep: 능력 순 로스터
  function bid(G, t, p, ask, dep) {
    const lv = lvOf(G, t.tid); if (lv < 0) return { amt: ask, s: 0 };
    const m = G.rank.mgrs[t.tid], x = LV[lv];
    if (x.miss && U.hrand(`${m.id}|${G.date}`) < x.miss) return null; // 오늘은 접속하지 않았다
    if (lv === 3) {
      // 앞날까지 본 기여도로 지금 로테이션 끝자리보다 얼마나 나은지 따져, 꼭 필요한 선수에게는 웃돈을 준다
      const n = dep.length, g = bpmAt(G, p, 3) - (n > 7 ? dep.map(q => bpmAt(G, q, 3)).sort((a, b) => b - a)[7] : -3);
      if (n >= 13 && g < 0) return null;
      return { amt: ask * (1 + clamp(g * 0.05, 0, 0.2)), s: 0.05 + clamp(g * 0.02, 0, 0.1) };
    }
    const e = eye(G, p, t.tid, m);
    if (lv === 0) return e < 0.8 ? null : { amt: ask * (1 + clamp((e - 1) * 0.5, 0, 0.18) + Math.random() * 0.1), s: 0 };
    return { amt: ask * (1 + Math.random() * 0.04), s: lv === 2 ? 0.02 : 0 };
  }
  const keepK = (G, tid) => { const lv = lvOf(G, tid); return lv < 0 ? 0.85 : LV[lv].keep; };
  const payUp = (G, tid) => [1.45, 1.18, 1.15, 1.22][lvOf(G, tid)] || 1.15; // 몸값보다 얼마까지 더 주고 붙잡나
  const scoutK = (G, tid) => { const lv = lvOf(G, tid); return lv < 0 ? 1 : LV[lv].scout; };

  // ---------- 감독 명단 ----------
  // 수준 비율: 프로 14%, 상 25%, 중 34%, 나머지 하(조금씩 흔들린다). 어느 구단에 앉을지는 무작위
  function deal4(n) {
    const near = (k, lo) => Math.max(lo, Math.round(n * k) + U.randInt(-1, 1)), pro = near(0.14, 2), hi = near(0.25, 3), mid = near(0.34, 4), out = [];
    for (let i = 0; i < n; i++) out.push(i < pro ? 3 : i < pro + hi ? 2 : i < pro + hi + mid ? 1 : 0);
    return U.shuffle(out);
  }
  function newMgr(G, lv) {
    const R = G.rank, L0 = LV[lv], m = {
      id: R.nid++, lv, taste: U.pick(Object.keys(TASTE)), rp: U.randInt(L0.rp[0], L0.rp[1]), since: G.season,
      style: { focus: U.pick(['bal', 'in', 'out', 'motion', 'star']), def: U.pick(['man', 'man', 'zone', 'press']), reb: U.pick(['bal', 'bal', 'crash', 'back']), pace: U.pick([1, 1, 2, 0]) },
    };
    m.peak = m.rp;
    if (HM.Talk) HM.Talk.persona(G, m); else m.nick = `감독${m.id}`;
    return m;
  }
  // 랭크 모드 시작: 나를 뺀 모든 구단에 감독을 앉힌다
  function start(G, o = {}) {
    G.mode = 'rank';
    G.rank = { v: 1, nid: 1, me: { id: 0, nick: (o.nick || '').trim().slice(0, 12) || '나', rp: 1200, peak: 1200, tac: [], w: 0, l: 0, hist: [], log: [] }, mgrs: {}, last: {}, gone: [] };
    const ts = G.teams.filter(t => t.tid !== G.userTid), lv = deal4(ts.length);
    ts.forEach((t, i) => { G.rank.mgrs[t.tid] = newMgr(G, lv[i]); });
    if (HM.Talk) HM.Talk.hello(G);
    return G.rank;
  }
  // ---------- 시즌 사이: 결산·들고남·성장 ----------
  const SHARE = [0.27, 0.34, 0.25, 0.14], QUIT = [0.22, 0.12, 0.06, 0.08], GROW = [0.14, 0.07, 0.025];
  // 빈자리에는 지금 모자란 수준의 감독이 들어온다(몇 시즌이 지나도 네 수준이 골고루 남는다)
  function fillLv(G) { const ms = Object.values(G.rank.mgrs), c = [0, 0, 0, 0]; for (const m of ms) c[m.lv]++; return U.wpick([0, 1, 2, 3], SHARE.map((k, i) => Math.max(0.05, k * ms.length - c[i] + 0.4))); }
  function replace(G, tid, lv) {
    const R = G.rank, old = R.mgrs[tid]; if (old && HM.Talk) HM.Talk.left(G, old, tid);
    if (old) { delete R.mgrs[tid]; (R.gone = R.gone || []).push([old.id, G.season]); if (R.gone.length > 40) R.gone.shift(); }
    const m = R.mgrs[tid] = newMgr(G, lv === undefined ? fillLv(G) : lv); if (HM.Talk) HM.Talk.joined(G, m, tid); return m;
  }
  // 시즌이 끝났다: 우승·준우승 보너스를 주고 최종 순위를 남긴다
  function endSeason(G) {
    if (!on(G)) return; const R = G.rank, y = G.season, h = G.history[y] || {};
    for (const [tid, b] of [[h.champ, 60], [h.runner, 30]]) { const m = tid === undefined ? null : mgr(G, tid); if (m) { m.rp += b; m.peak = Math.max(m.peak || 0, m.rp); } }
    const ld = ladder(G), pos = tid => ld.findIndex(x => x.tid === tid) + 1, me = R.me, r = L.rec(G, G.userTid), nm = tid => { const m = mgr(G, tid); return m ? [tid, m.nick, m.lv === undefined ? -1 : m.lv, m.tag || '', Math.round(m.rp)] : null; };
    (me.hist = me.hist || []).push({ s: y, rp: me.rp, pos: pos(G.userTid), n: ld.length, w: r.w, l: r.l, po: r.po, tid: G.userTid }); if (me.hist.length > 30) me.hist.shift();
    for (const t in R.mgrs) { const m = R.mgrs[t], q = L.rec(G, +t); (m.hs = m.hs || []).push([y, q.w, q.l, q.po, pos(+t)]); if (m.hs.length > 6) m.hs.shift(); }
    (R.fame = R.fame || []).push({ s: y, c: h.champ === undefined ? null : nm(h.champ), top: ld.slice(0, 3).map(x => nm(x.tid)), me: [pos(G.userTid), me.rp] }); if (R.fame.length > 30) R.fame.shift();
    if (HM.Talk) HM.Talk.post(G, null, `${U.seasonLabel(y)} 시즌이 끝났습니다. 최종 랭킹 ${ld.slice(0, 3).map((x, i) => `${i + 1}위 ${x.m.tag ? x.m.tag + ' ' : ''}${x.m.nick}`).join(', ')}.`);
  }
  // 새 시즌: 점수를 가운데로 조금 당기고, 그만두는 사람과 실력이 느는 사람이 생긴다
  function newSeason(G) {
    if (!on(G)) return; const R = G.rank, me = R.me, T = HM.Talk;
    me.rp = Math.round(1400 + (me.rp - 1400) * 0.75); me.tac = []; R.last = {};
    for (const t of Object.keys(R.mgrs)) {
      const m = R.mgrs[t], last = (m.hs || [])[m.hs ? m.hs.length - 1 : 0], bad = last && last[1] + last[2] && last[1] / (last[1] + last[2]) < 0.35;
      m.tn = 0; m.tg = 0; m.st = 0; m.burn = (m.burn || 0) * 0.5; delete m.lastTo;
      if (m.since < G.season && Math.random() < QUIT[m.lv] * (bad ? 1.5 : 0.9)) { replace(G, +t); continue; }
      if (m.lv < 3 && Math.random() < GROW[m.lv] * (bad ? 0.5 : 1)) {
        m.lv++; if (m.lv === 3 && T) { m.tag = U.pick(Object.keys(T.TEAM)); T.post(G, null, `${m.nick} 님이 ${T.TEAM[m.tag]}에 입단해 프로게이머가 되었습니다.`); }
        if (R.who && R.who[m.id]) { R.who[m.id][1] = m.lv; R.who[m.id][2] = m.tag || ''; } if (T) T.levelUp(G, m);
      }
      const b = LV[m.lv].rp; m.rp = Math.round(m.rp * 0.6 + (b[0] + b[1]) / 2 * 0.4);
    }
    if (T) { T.rivals(G); T.tidy(G); }
  }
  // 시즌 중에도 연패에 지친 감독이 한두 명 나간다
  function daily(G) {
    if (!on(G) || G.phase !== 'regular' || !/-(12-18|02-20)$/.test(G.date)) return;
    const l = Object.keys(G.rank.mgrs).filter(t => { const m = G.rank.mgrs[t], r = L.rec(G, +t); return m.lv <= 1 && r.w + r.l > 15 && (r.w / (r.w + r.l) < 0.27 || (m.st || 0) <= -7); });
    if (l.length && Math.random() < 0.6) replace(G, +U.pick(l));
  }
  // 새로 생긴 구단에도 감독을 앉힌다
  function sync(G) { if (on(G)) for (const t of G.teams) if (t.tid !== G.userTid && !G.rank.mgrs[t.tid]) G.rank.mgrs[t.tid] = newMgr(G, fillLv(G)); }

  // ---------- 랭크 점수 ----------
  // 체스식 점수. 농구는 한 경기의 운이 커서 점수 차가 커도 기대 승률이 천천히 벌어지게 한다
  const SCALE = 1800, expect = (a, b) => 1 / (1 + Math.pow(10, (b - a) / SCALE));
  const TIERS = [['브론즈', 0], ['실버', 1000], ['골드', 1300], ['플래티넘', 1600], ['다이아', 1900], ['마스터', 2200], ['챌린저', 2500]];
  function tier(rp) {
    let i = 0; while (i + 1 < TIERS.length && rp >= TIERS[i + 1][1]) i++;
    const lo = i ? TIERS[i][1] : 700, hi = i + 1 < TIERS.length ? TIERS[i + 1][1] : 3000, div = i >= 5 ? 0 : 4 - Math.min(3, Math.floor(clamp((rp - lo) / (hi - lo), 0, 0.999) * 4));
    return { i, ko: TIERS[i][0], div, txt: TIERS[i][0] + (div ? ` ${div}` : ''), lo, hi, next: i + 1 < TIERS.length ? TIERS[i + 1] : null };
  }
  const ladder = G => [G.userTid, ...Object.keys(G.rank.mgrs).map(Number)].filter(tid => !(G.teams[tid].since > G.season)).map(tid => ({ tid, m: mgr(G, tid) })).sort((a, b) => b.m.rp - a.m.rp);
  // 이 경기에 걸린 점수: [이기면, 지면]
  function stake(G, a, b, po) {
    const A = mgr(G, a), B = mgr(G, b), me = a === G.userTid, k = (me ? (A.w + A.l < 10 ? 56 : 36) : 16) * (po ? 1.5 : 1), e = expect(A.rp, B.rp);
    return [Math.max(1, Math.round(k * (1 - e))), -Math.max(1, Math.round(k * e))];
  }
  function afterGame(G, g, res) {
    if (!on(G) || g.type === 'cup' && g.noRank) return;
    const hw = res.teams[0].pts > res.teams[1].pts, po = g.type === 'po', d = [g.h, g.a].map((t, i) => stake(G, t, i ? g.h : g.a, po)[(i === 0) === hw ? 0 : 1]);
    [g.h, g.a].forEach((t, i) => {
      const m = mgr(G, t), won = (i === 0) === hw; if (!m) return;
      m.rp = Math.max(300, m.rp + d[i]); if (m.rp > (m.peak || 0)) m.peak = m.rp;
      m.st = won ? Math.max(0, m.st || 0) + 1 : Math.min(0, m.st || 0) - 1;
      const tac = (res.tac || [])[i]; if (tac) { G.rank.last[t] = tac; if (t === G.userTid) { m.tac.push(tac); if (m.tac.length > 5) m.tac.shift(); } }
    });
    const ui = g.h === G.userTid ? 0 : g.a === G.userTid ? 1 : -1; if (ui < 0) return;
    const me = G.rank.me, op = ui ? g.h : g.a, om = G.rank.mgrs[op], won = (ui === 0) === hw;
    if (won) me.w++; else me.l++;
    if (om) { om.vs = om.vs || [0, 0]; om.vs[won ? 0 : 1]++; }
    me.log.push({ date: g.date, s: G.season, gid: g.gid, op, nick: om ? om.nick : '', lv: om ? om.lv : 1, d: d[ui], rp: me.rp, won: won ? 1 : 0, po: po ? 1 : 0 }); if (me.log.length > 120) me.log.shift();
    g.rp = d[ui];
  }

  HM.Rank = { LV, TASTE, on, mgr, lvOf, see, seePick, payEye, eye, bpm, weights, powerOf, power, powerRank, memoPower, plan, brainOf, live, watch, mainTac, respond, worth, bestFive, bestTactics, orders, spied,
    fair, fairPick, fairSide, fairNext, nextOvr, bpmAt, needOf, floorOf, afterTrade, hunt, huntDay, bid, keepK, payUp, scoutK, start, sync, newMgr, fillLv, expect, tier, TIERS, ladder, stake, afterGame, endSeason, newSeason, daily, replace };
})();
