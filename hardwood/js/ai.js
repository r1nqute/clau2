// AI 단장: 선수 가치, 트레이드, 자유계약, 재계약, 드래프트, 로스터 관리
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin;

  const OFF = ['draft', 'resign', 'fa'];
  // 계약·연봉 계산의 기준 시즌(오프시즌이면 다음 시즌)
  const capYear = F.capYear;
  const payroll = (G, tid) => F.payroll(G, tid, capYear(G));
  const salOf = (G, p) => p.contract ? F.salAt(p.contract, capYear(G)) || p.contract.amt : 0;

  // ---------- 가치 ----------
  // opt.see: 내 코치가 나에게 조언할 때만 실제 잠재력을 본다. AI 감독은 나이와 순위로 어림한 값(P.guess)을 쓴다
  // opt.raw: 연봉이 몸값보다 훨씬 많은 계약은 마이너스(떠안는 쪽이 대가를 바란다)까지 그대로 돌려준다
  function value(G, p, tid, opt = {}) {
    const y = G.season;
    const age = P.age(p, y);
    const strat = opt.strat || (tid >= 0 ? G.teams[tid].strategy : 'mid');
    let v = p.ovr;
    const pot = opt.see ? Math.max(p.ovr, p.pa) : P.guess(p, age);
    if (age <= 24) v += (pot - p.ovr) * (strat === 'rebuild' ? 0.6 : strat === 'contend' ? 0.3 : 0.45);
    else if (age <= 26) v += (pot - p.ovr) * 0.2;
    if (age >= 30) v -= (age - 29) * (strat === 'rebuild' ? 2.0 : strat === 'contend' ? 0.6 : 1.1);
    if (strat === 'contend' && age >= 25 && age <= 32) v += 1;
    let base = Math.pow(Math.max(0, v - 62) / 10, 2.6);
    if (!opt.noContract && p.contract) {
      // 앞으로 남은 해마다 시장 가치와 연봉의 차이(캡 대비)
      const cy = capYear(G), yrs = Math.min(4, Math.max(1, p.contract.exp - cy + 1)), mv = F.marketValue(p, cy, age) / F.cap(cy);
      let surplus = 0;
      for (let i = 0; i < yrs; i++) surplus += mv - (F.salAt(p.contract, cy + i) || p.contract.amt) / F.cap(cy + i);
      base += surplus * (strat === 'rebuild' ? 5.6 : 3.6);
    }
    const cut = p.injury ? hurtCut(G, p, strat) : 0;
    if (cut) base *= base > 0 ? 1 - cut : 1 + cut * 0.4;
    base = Math.max(opt.raw ? -3 : 0.03, base);
    return G.mode === 'rank' && tid >= 0 ? HM.Rank.see(G, p, tid, base, opt) : base; // 랭크 모드: 감독마다 보는 눈이 다르다
  }
  // 부상으로 못 뛰는 몫: 이번(여름이면 다음) 시즌에서 빠지는 비율만큼 깎는다. 우승을 노리는 팀과 계약이 끝나 가는 선수일수록 크다
  let hurtMemo = {};
  function hurtCut(G, p, strat) {
    const d = p.injury.days; if (!(d > 20)) return 0;
    if (hurtMemo.at !== G.date + G.phase) {
      const y = OFF.includes(G.phase) ? G.season + 1 : G.season, open = `${y - 1}-10-21`, from = G.date > open ? G.date : open;
      hurtMemo = { at: G.date + G.phase, wait: U.dayDiff(G.date, from), left: Math.max(30, U.dayDiff(from, `${y}-05-31`)) };
    }
    const miss = U.clamp((d - hurtMemo.wait) / hurtMemo.left, 0, 1), last = !p.contract || p.contract.exp <= capYear(G);
    return U.clamp(miss * (last ? 0.75 : strat === 'contend' ? 0.6 : strat === 'rebuild' ? 0.2 : 0.4) + (d > 200 ? 0.08 : 0), 0, 0.85);
  }

  // 지금 구단에서 연달아 뛴 시즌 수(게임 기록 + 게임 시작 전 실제 기록)
  let tenMemo = {};
  function tenure(G, p) {
    if (p.tid < 0) return 0;
    if (tenMemo.G !== G || tenMemo.s !== G.season) tenMemo = { G, s: G.season, at: {} };
    const hit = tenMemo.at[p.pid]; if (hit && hit[0] === p.tid) return hit[1];
    let n = 1, y = G.season - 1, on = true;
    for (; on && y >= G.startYear; y--) {
      const ls = p.stats.filter(l => l.s === y && !l.po);
      if (!ls.length || ls.some(l => l.tid !== p.tid)) on = false; else n++;
    }
    if (on && p.rid) {
      const d = globalThis.HM_DATA, fr = G.teams[p.tid].fr, list = L.snapsOf(p.rid);
      for (; on; y--) {
        const s = list.find(x => x[0] === y), tm = s && s[1].split('/'), row = tm && tm.length === 1 && d.seasons[y] && d.seasons[y].teams.find(r => r[0] === tm[0]);
        if (!row || row[2] !== fr) on = false; else n++;
      }
    }
    tenMemo.at[p.pid] = [p.tid, n];
    return n;
  }
  // 최근 세 시즌 안에 MVP나 파이널 MVP를 받은 선수(게임 시작 전은 실제 수상, 그 뒤는 게임 안의 수상)
  function honored(G, p) {
    const big = k => k === 'MVP' || k === 'FMVP';
    if ((p.awards || []).some(a => big(a.k) && a.s >= G.season - 3)) return true;
    const real = p.rid && globalThis.HM_DATA.awards[p.rid];
    return !!real && real.split(',').some(x => big(x.slice(5)) && +x.slice(0, 4) < G.startYear && +x.slice(0, 4) >= G.season - 3);
  }
  // 프랜차이즈 스타: 오래 뛴 간판 선수는 능력값 이상으로 아낀다
  function icon(G, p) {
    if (p.tid < 0 || p.ovr < 78) return 1;
    const n = tenure(G, p), star = n >= 2 && honored(G, p);
    if (n < 4 && !star) return 1;
    let up = 0; for (const id in G.players) { const q = G.players[id]; if (q.tid === p.tid && q.ovr > p.ovr) up++; }
    if (n >= 8 && (p.ovr >= 82 || up <= 1)) return 1.55;
    if (star && up <= 1) return 1.45;
    if (up === 0 && (n >= 5 && p.ovr >= 84 || p.ovr >= 90)) return 1.28;
    if (up === 0) return 1.18;
    return n >= 6 && up <= 1 ? 1.12 : 1;
  }
  // 내줄 때의 값: 우리에게 쓸모가 적어도 시장에서(우승을 노리는 팀에서도) 받을 수 있는 값보다 헐값에 내주지는 않는다
  function giveValue(G, p, tid, see) {
    const raw = strat => value(G, p, -1, { raw: true, strat, see }), fl = G.mode === 'rank' ? HM.Rank.floorOf(G, tid) : 1, own = Math.max(value(G, p, tid, { raw: true, see }), 0.85 * fl * raw('mid'), 0.8 * fl * raw('contend'));
    if (own <= 0) return own * 0.6; // 부담스러운 계약은 조금 손해를 보고라도 넘기고 싶어 한다
    return Math.max(0.03, tid >= 0 && tid === p.tid ? own * icon(G, p) : own);
  }

  // 지명권 가치: 예상 순위로(순위는 하루에 한 번만 계산해 둔다)
  let rankMemo = {};
  function projectedPick(G, pk) {
    if (pk.slot) return pk.slot + (pk.round - 1) * 30;
    const n = G.teams.length, key = `${G.date}|${G.phase}|${(G.tradeLog || []).length}|${pk.season === G.season}`;
    if (rankMemo.G !== G || rankMemo.key !== key) {
      const ranks = G.teams.map(t => ({ tid: t.tid, s: L.strength(G, t.tid) + (pk.season === G.season ? recPct(G, t.tid) * 15 : 0) })).sort((a, b) => a.s - b.s);
      rankMemo = { G, key, at: {} };
      ranks.forEach((x, i) => { rankMemo.at[x.tid] = i + 1; });
    }
    return rankMemo.at[pk.orig] + (pk.round - 1) * n;
  }
  // 지금 거래할 수 있는 지명권(이미 쓴 것은 뺀다)
  const livePicks = (G, tid) => G.picks.filter(k => k.tid === tid && k.season >= G.season && !k.used);
  function recPct(G, tid) { const r = L.rec(G, tid); return r.w + r.l ? r.w / (r.w + r.l) - 0.5 : 0; }
  function pickValue(G, pk, tid) {
    const pos = projectedPick(G, pk);
    let v = pos <= 1 ? 9 : pos <= 3 ? 7.5 - (pos - 2) * 0.8 : pos <= 30 ? Math.max(0.9, 6.2 * Math.pow(0.9, pos - 3)) : Math.max(0.15, 0.7 * Math.pow(0.93, pos - 30));
    const ahead = pk.season - G.season;
    v *= Math.pow(0.88, Math.max(0, ahead));
    if (ahead > 0) v = v * 0.7 + 2.0 * 0.3 * (pk.round === 1 ? 1 : 0.15); // 먼 미래는 평균으로
    const strat = tid >= 0 ? G.teams[tid].strategy : 'mid';
    v *= strat === 'rebuild' ? 1.35 : strat === 'contend' ? 0.75 : 1;
    return G.mode === 'rank' && tid >= 0 ? HM.Rank.seePick(G, pk, tid, v) : v;
  }
  // 트레이드에서 받는 쪽이 주는 것의 몇 배를 바라나
  const needK = (G, tid, other) => G.mode === 'rank' ? HM.Rank.needOf(G, tid, other) : 1.06;

  // ---------- 트레이드 ----------
  // offer: { a: tidA, b: tidB, ap: [pid], bp: [pid], ak: [pickId], bk: [pickId], ac: 현금, bc: 현금 }  (a가 보내는 것 ap/ak/ac, b가 보내는 것 bp/bk/bc)
  // 한쪽에서 본 돈의 흐름
  function money(G, o, tid) {
    const A = tid === o.a, out = (A ? o.ap : o.bp).map(id => G.players[id]).filter(Boolean), inn = (A ? o.bp : o.ap).map(id => G.players[id]).filter(Boolean), T = F.side(G, tid);
    const r = F.fits(T, out.map(p => salOf(G, p)), inn.map(p => salOf(G, p)), false, inn.map(p => p.contract ? p.contract.exp - T.y + 1 : 1));
    r.T = T; r.send = (A ? o.ac : o.bc) || 0; r.recv = (A ? o.bc : o.ac) || 0;
    r.taxNow = F.taxFor(G, tid, T.y, T.pay); r.taxNext = F.taxFor(G, tid, T.y, r.after);
    return r;
  }
  // 연봉 총액이 바뀔 때 사치세 부담의 변화(+는 손해). 우승을 노리는 팀은 덜 따진다
  function taxCost(G, tid, now, next) {
    const y = capYear(G); if (!F.hasTax(y) || Math.max(now, next) <= F.taxLine(y)) return 0;
    return U.clamp((F.taxFor(G, tid, y, next) - F.taxFor(G, tid, y, now)) / F.cap(y) * (G.teams[tid].strategy === 'contend' ? 2.2 : 3.5), -2.5, 6);
  }
  function tradeIssues(G, o) {
    const errs = [], off = OFF.includes(G.phase);
    const add = (tid, code, msg) => errs.push({ tid, code, msg: `${G.teams[tid].ko}${code === 'over' || code === 'few' ? ' ' : ': '}${msg}` });
    for (const [tid, out, inn] of [[o.a, o.ap, o.bp], [o.b, o.bp, o.ap]]) {
      const n = L.roster(G, tid).length, after = n - out.length + inn.length;
      if (after > 15 && inn.length >= out.length) add(tid, 'over', '로스터가 15명을 넘습니다');
      if (after < 12 && !off && after < n) add(tid, 'few', '로스터가 12명보다 적어집니다');
    }
    if (off) for (const id of [...o.ap, ...o.bp]) { const p = G.players[id]; if (!p.contract || p.contract.exp < capYear(G)) errs.push({ tid: p.tid, code: 'exp', msg: `${p.name}: 계약이 끝나는 선수는 트레이드할 수 없습니다` }); }
    for (const tid of [o.a, o.b]) {
      const m = money(G, o, tid);
      if (!m.ok) add(tid, m.code, F.whyTxt(m.T, m));
      const c = F.cashErr(G, tid, m.send, m.recv, m.after);
      if (c) add(tid, 'cash', c);
    }
    if (!o.ap.length && !o.bp.length && !o.ak.length && !o.bk.length) errs.push({ code: 'none', msg: o.ac || o.bc ? '현금만 주고받을 수는 없습니다' : '트레이드할 자산이 없습니다' });
    return errs;
  }
  const tradeCheck = (G, o) => tradeIssues(G, o).map(e => e.msg);
  // tid 입장에서 받는 가치 - 주는 가치
  function tradeDelta(G, o, tid) {
    const gets = tid === o.a ? { p: o.bp, k: o.bk } : { p: o.ap, k: o.ak };
    const gives = tid === o.a ? { p: o.ap, k: o.ak } : { p: o.bp, k: o.bk };
    const see = tid === G.userTid; // 우리 쪽 셈(수석 코치)만 실제 잠재력을 안다
    const pv = ids => ids.reduce((s, id) => s + value(G, G.players[id], tid, { raw: true, see }), 0);
    const kv = ids => ids.reduce((s, id) => s + pickValue(G, G.picks.find(x => x.id === id), tid), 0);
    // 받는 선수가 많으면 로스터 자리 값어치를 깎는다(2대1 남용 방지)
    const extra = Math.max(0, gets.p.length - gives.p.length);
    const getsV = pv(gets.p) + kv(gets.k);
    const recvPlayers = gets.p.map(id => value(G, G.players[id], tid, { see })).sort((a, b) => b - a);
    const filler = recvPlayers.slice(1).reduce((s, x) => s + x * 0.25, 0) * (extra > 0 ? 1 : 0);
    const m = money(G, o, tid), d = { gets: getsV - filler + F.cashValue(m.T.y, m.recv), gives: gives.p.reduce((s, id) => s + giveValue(G, G.players[id], tid, see), 0) + kv(gives.k) + F.cashValue(m.T.y, m.send) };
    const cost = taxCost(G, tid, m.T.pay, m.after);
    if (cost < 0) d.gets -= cost; else d.gives += cost;
    d.tax = m.taxNext - m.taxNow; d.icon = Math.max(1, ...gives.p.map(id => icon(G, G.players[id])));
    return d;
  }
  function aiAccepts(G, o, aiTid) {
    const errs = tradeCheck(G, o);
    if (errs.length) return { ok: false, why: errs[0] };
    if ([...o.ak, ...o.bk].some(id => { const k = G.picks.find(x => x.id === id); return !k || k.used; })) return { ok: false, why: '이미 쓴 지명권은 거래할 수 없습니다.' };
    const d = tradeDelta(G, o, aiTid);
    const need = d.gives * needK(G, aiTid, aiTid === o.a ? o.b : o.a) + 0.15;
    if (d.gets >= need) return { ok: true, d };
    const gap = need - d.gets;
    const why = d.icon >= 1.5 && gap > 0.4 ? '프랜차이즈 스타라서 웬만한 제안에는 내주지 않겠답니다.' : gap > d.gives * 0.5 ? '터무니없는 제안이라며 웃어넘깁니다.' : gap > 1 ? '받는 쪽이 한참 모자랍니다.' : '조금만 더 얹어 주면 생각해 보겠답니다.';
    return { ok: false, why, d };
  }
  function execTrade(G, o) {
    const cy = capYear(G), ma = money(G, o, o.a), mb = money(G, o, o.b), names = ids => ids.map(id => G.players[id].name).join(', ');
    const nA = names(o.ap), nB = names(o.bp);
    for (const id of o.ap) { G.players[id].tid = o.b; G.players[id].morale = 55; }
    for (const id of o.bp) { G.players[id].tid = o.a; G.players[id].morale = 55; }
    for (const id of o.ak) G.picks.find(x => x.id === id).tid = o.b;
    for (const id of o.bk) G.picks.find(x => x.id === id).tid = o.a;
    // 돈: 현금, 트레이드 예외
    const ra = F.settleTrade(G, o.a, ma, ma.send, ma.recv, nA), rb = F.settleTrade(G, o.b, mb, mb.send, mb.recv, nB);
    // 떠난 선수만 선발·출전 시간에서 빼고, 나머지 설정은 그대로 둔다
    for (const [t, gone] of [[o.a, o.ap], [o.b, o.bp]]) {
      const r = G.teams[t].rotation; if (!r || !r.starters) continue;
      r.starters = r.starters.map(id => gone.includes(id) ? null : id);
      if (r.minutes) for (const id of gone) delete r.minutes[id];
      if (G.teams[t].instr) for (const id of gone) delete G.teams[t].instr[id];
    }
    // 기록: 그때의 능력·연봉과 지명권 이름을 함께 남긴다(나중에 선수·지명권이 바뀌어도 그대로 보이게)
    const at = {}, sal = {}; for (const id of [...o.ap, ...o.bp]) { at[id] = Math.round(G.players[id].ovr); sal[id] = F.salAt(G.players[id].contract, cy); }
    const pk = {}; for (const id of [...o.ak, ...o.bk]) { const k = G.picks.find(x => x.id === id); pk[id] = [k.season, k.round, k.orig]; }
    (G.tradeLog = G.tradeLog || []).push({ date: G.date, season: G.season, o: { a: o.a, b: o.b, ap: o.ap.slice(), bp: o.bp.slice(), ak: o.ak.slice(), bk: o.bk.slice(), ac: ma.send, bc: mb.send }, at, sal, pk, tpe: [ra.made, rb.made] });
    if (G.tradeLog.length > 400) G.tradeLog.splice(0, G.tradeLog.length - 400);
    if (G.mode === 'rank') HM.Rank.afterTrade(G, o);
  }
  // AI가 균형을 맞추려 요구하는 것(사용자 → AI)
  // protect: 사용자 쪽에서 내주지 않을 선수
  function balance(G, o, aiTid, protect = []) {
    const userTid = aiTid === o.a ? o.b : o.a;
    const userGives = userTid === o.a ? 'ap' : 'bp', userGivesK = userTid === o.a ? 'ak' : 'bk';
    const aiGives = userTid === o.a ? 'bp' : 'ap';
    const n = U.deepCopy(o);
    const sal = p => salOf(G, p), total = ids => ids.reduce((s, id) => s + sal(G.players[id]), 0), PAY = ['sal', 'bud', 'hard', 'agg'];
    for (let i = 0; i < 10; i++) {
      const r = aiAccepts(G, n, aiTid);
      if (r.ok) return n;
      const errs = tradeIssues(G, n), bad = tid => errs.some(e => e.tid === tid && PAY.includes(e.code));
      const userOut = total(n[userGives]), userIn = total(n[aiGives]);
      if (errs.some(e => e.code === 'cash')) return null;
      // 1) 우리가 받는 연봉이 너무 많다: 연봉을 맞출 선수를 더 보낸다
      if (bad(userTid)) {
        const need = F.matchNeed(F.side(G, userTid), userIn) - userOut;
        const pool = L.roster(G, userTid).filter(p => !n[userGives].includes(p.pid) && p.contract && !protect.includes(p.pid));
        const fit = pool.filter(p => sal(p) >= need).sort((a, b) => value(G, a, userTid) - value(G, b, userTid))[0];
        const pick = fit || pool.sort((a, b) => sal(b) / (value(G, b, userTid) + 0.5) - sal(a) / (value(G, a, userTid) + 0.5))[0];
        if (!pick) return null;
        n[userGives].push(pick.pid);
        continue;
      }
      // 2) 상대가 받는 연봉이 너무 많다: 상대가 연봉을 더 돌려보낸다
      if (bad(aiTid)) {
        const need = F.matchNeed(F.side(G, aiTid), userOut) - userIn;
        const pool = L.roster(G, aiTid).filter(p => !n[aiGives].includes(p.pid) && p.contract);
        const fit = pool.filter(p => sal(p) >= need).sort((a, b) => value(G, a, aiTid) - value(G, b, aiTid))[0];
        const pick = fit || pool.sort((a, b) => sal(b) - sal(a))[0];
        if (!pick) return null;
        n[aiGives].push(pick.pid);
        continue;
      }
      // 3) 로스터가 넘치면 그쪽에서 보낼 선수(가치 낮은 순)를 더한다
      const over = errs.find(e => e.code === 'over');
      if (over) {
        const side = over.tid, key = side === aiTid ? aiGives : userGives;
        const low = L.roster(G, side).filter(p => !n[key].includes(p.pid) && !(side === userTid && protect.includes(p.pid))).sort((a, b) => value(G, a, side) - value(G, b, side))[0];
        if (!low) return null;
        n[key].push(low.pid);
        continue;
      }
      if (errs.length) return null;
      // 4) 가치가 모자라면 우리 자산 중 모자란 만큼에 가장 가까운 것을 더한다
      const d = tradeDelta(G, n, aiTid);
      const gap = d.gives * needK(G, aiTid, userTid) + 0.15 - d.gets;
      const assets = [];
      for (const p of L.roster(G, userTid)) if (!n[userGives].includes(p.pid) && !protect.includes(p.pid)) assets.push({ kind: 'p', id: p.pid, v: value(G, p, aiTid) });
      for (const pk of livePicks(G, userTid)) if (!n[userGivesK].includes(pk.id)) assets.push({ kind: 'k', id: pk.id, v: pickValue(G, pk, aiTid) });
      const cand = assets.filter(x => x.v >= gap * 0.6).sort((a, b) => a.v - b.v)[0] || assets.sort((a, b) => b.v - a.v)[0];
      if (!cand) return null;
      if (cand.kind === 'p') n[userGives].push(cand.id); else n[userGivesK].push(cand.id);
    }
    return aiAccepts(G, n, aiTid).ok ? n : null;
  }

  // ---------- 자유계약 ----------
  // AI가 맺는 계약의 해마다 인상 폭
  const stdRaise = (y, own) => Math.min(F.raise(y, own), y < 1996 ? 0.12 : 0.08);
  // 시즌 중에는 구단마다 남은 돈이 최저 연봉과 예외 조항뿐이라 시장 값이 크게 떨어진다
  const inSeason = G => ['preseason', 'regular', 'playin', 'playoffs'].includes(G.phase);
  function seasonCut(G) {
    if (!inSeason(G) || !G.cal) return 1;
    const n = U.dayDiff(G.cal.open, G.date);
    return n <= 0 ? 0.6 : U.clamp(0.5 - n / 500, 0.16, 0.5);
  }
  function asking(G, p) {
    const cy = capYear(G);
    const age = P.age(p, cy);
    let amt = F.marketValue(p, cy, age);
    // 기분: 좋으면 덜, 나쁘면 더
    amt *= 1 + (60 - (p.morale ?? 60)) / 400;
    const min = F.minSal(cy, p.yearsPro), cut = seasonCut(G);
    if (p.faDays) amt *= Math.max(cut < 1 ? 0.4 : 0.55, 1 - p.faDays * 0.012); // 오래 못 구하면 낮춘다
    if (cut < 1) { amt = min + Math.max(0, amt - min) * cut; if (amt < min * 1.5) amt = min; }
    amt = Math.max(min, Math.round(amt / 10) * 10);
    const yrs = cut < 1 ? (age <= 25 ? 2 : 1) : age <= 25 ? 4 : age <= 29 ? 3 : age <= 32 ? 2 : 1;
    return { amt, yrs };
  }
  // 팀 매력(선수 입장)
  function teamAppeal(G, tid, p) {
    const t = G.teams[tid];
    const rec = t.seasons[G.season] || {};
    const wp = rec.w + rec.l ? rec.w / (rec.w + rec.l) : t.hype;
    // 이 팀에서의 역할(로스터 내 순위)
    const better = L.roster(G, tid).filter(x => x.ovr > p.ovr).length;
    const role = better < 3 ? 0.08 : better < 5 ? 0.05 : better < 8 ? 0 : -0.08;
    return (wp - 0.5) * 0.3 + (t.hype - 0.5) * 0.1 + (t.pop - 0.5) * 0.08 + role;
  }
  // 제안 판단: 점수 1 이상이면 수락. o: { raise 해마다 인상률, opt 마지막 해 옵션('P' 선수, 'T' 구단) }
  function offerScore(G, p, tid, amt, yrs, o = {}) {
    const ask = asking(G, p), cy = capYear(G), own = tid === p.tid || tid === p.lastTid, std = stdRaise(cy, own), mid = (yrs - 1) / 2;
    let s = amt * (1 + (o.raise ?? std) * mid) / (1 + std * mid) / ask.amt;
    s += teamAppeal(G, tid, p);
    if (own) s += (p.morale ?? 60) >= 60 ? 0.06 : (p.morale ?? 60) < 40 ? -0.12 : 0;
    s -= Math.abs(yrs - ask.yrs) * 0.025;
    if (yrs > 1 && o.opt === 'P') s += 0.035; else if (yrs > 1 && o.opt === 'T') s -= 0.05;
    return s;
  }
  function capRoom(G, tid) { const cy = capYear(G); return F.cap(cy) - payroll(G, tid); }
  // 이 조건으로 계약할 수 있나. { ok, tool, code, msg }  o: { own, yp, yrs, pay }
  function signCheck(G, tid, amt, o = {}) {
    const cy = capYear(G), pay = o.pay ?? payroll(G, tid), x = F.exc(G, tid, cy), after = pay + amt, min = amt <= F.minSal(cy, o.yp) * 1.0001;
    const tool = F.toolFor(G, tid, amt, Object.assign({}, o, { pay }));
    // 바이아웃이나 나눠 내기로 내보낸 선수를 같은 시즌에 싸게 다시 데려오지는 못한다
    const cut = o.pid !== undefined && (G.dead || []).find(d => d.pid === o.pid && d.tid === tid && d.y0 === cy && (d.mode === 'buyout' || d.mode === 'stretch'));
    if (cut) return { ok: false, tool, code: 'cut', msg: `${cut.mode === 'buyout' ? '바이아웃' : '나눠 내기'}로 내보낸 선수는 이번 시즌에 다시 계약할 수 없습니다` };
    if (!tool) {
      const best = F.tools(G, tid, pay).filter(e => e.k !== 'min' && e.left > 0).sort((a, b) => b.left - a.left)[0], fit = F.toolFor(G, tid, amt, Object.assign({}, o, { pay, yrs: 1 }));
      return { ok: false, code: fit ? 'yrs' : 'cap', msg: fit ? `${F.toolName(fit, cy)}로는 ${F.maxYears(fit, cy)}년까지만 계약할 수 있습니다` : best ? `지금은 ${best.name} ${U.money(best.left)}까지만 제안할 수 있습니다` : '캡 여유와 예외 조항이 없어 최저 연봉으로만 제안할 수 있습니다' };
    }
    if (x.hard && after > (x.hard === 1 ? F.apron1(cy) : F.apron2(cy))) return { ok: false, tool, code: 'hard', msg: `이번 시즌은 ${x.hard === 1 ? '1차' : '2차'} 에이프런 하드캡(${U.money(x.hard === 1 ? F.apron1(cy) : F.apron2(cy))})을 넘을 수 없습니다` };
    if (!min && after > F.payLimit(G, tid, cy)) return { ok: false, tool, code: 'bud', msg: `구단이 정한 연봉 예산(${U.money(F.payLimit(G, tid, cy))})을 넘습니다` };
    return { ok: true, tool };
  }
  // 간단히: 가능하면 쓰는 수단 이름, 아니면 false
  function canSign(G, tid, amt, own, o = {}) { const r = signCheck(G, tid, amt, Object.assign({ own }, o)); return r.ok ? r.tool : false; }
  // 관심 FA 알림을 받은 선수는 며칠 동안 AI가 데려가지 않는다(사용자 우선 협상)
  const reserved = (G, p) => !!(p.reserveUntil && G.date <= p.reserveUntil);
  // o: { own, tool, raise, opt }
  function sign(G, p, tid, amt, yrs, o = {}) {
    const cy = capYear(G), own = o.own ?? (p.lastTid === tid || p.tid === tid);
    const tool = o.tool || F.toolFor(G, tid, amt, { own, yp: p.yearsPro, yrs }) || 'min';
    F.useTool(G, tid, tool, amt);
    p.tid = tid; p.contract = F.makeContract(cy, amt, yrs, tool === 'min' ? 0 : o.raise ?? stdRaise(cy, own), o.opt);
    p.contract.how = tool;
    p.faDays = 0; p.morale = Math.max(p.morale ?? 60, 62);
    p.signedDate = G.date;
    setOff(G, p);
    return tool;
  }
  // 방출했던 선수가 새 팀과 계약하면, 전 구단이 물던 잔여 연봉이 줄어든다(새 연봉에서 1년차 최저 연봉을 뺀 금액의 절반)
  function setOff(G, p) {
    const cy = capYear(G);
    for (const d of G.dead || []) {
      if (d.pid !== p.pid || d.tid === p.tid || d.mode === 'buyout' || d.off || d.exp < cy || !p.contract) continue;
      const sal = []; let saved = 0;
      for (let y = cy; y <= d.exp; y++) { const now = F.salAt(d, y), cut = Math.min(now, Math.max(0, (F.salAt(p.contract, y) - F.minSal(y, 1)) * 0.5)); sal.push(Math.round(now - cut)); saved += cut; }
      if (saved < F.cap(cy) * 0.0003) continue;
      d.sal = sal; d.y0 = cy; d.amt = sal[0]; d.off = Math.round(saved);
      if (d.tid === G.userTid && HM.Season) HM.Season.msg(G, `방출 정산: ${p.name}`, `방출했던 <b>${U.esc(p.name)}</b> 선수가 ${G.teams[p.tid].ko}와 계약했습니다. 새 연봉에서 1년차 최저 연봉을 뺀 금액의 절반만큼 우리가 낼 잔여 연봉이 줄어, 모두 <b>${U.money(saved)}</b>를 아꼈습니다.`, { type: 'fa', pid: p.pid });
    }
  }

  // 사치세선 바로 아래의 구단은 최저 연봉 계약으로도 선을 넘지 않으려 한다. 이미 넘었으면 우승을 노리는 구단만 더 쓴다
  const dodges = (G, t, pay, add) => { const cy = capYear(G); return F.hasTax(cy) && t.strategy !== 'contend' && pay + add > F.taxLine(cy); };
  // AI 팀들이 자유계약 선수와 계약(하루치). 좋은 선수부터 자기에게 맞는 팀을 고른다.
  function faDay(G, intensity = 1, includeUser = false) {
    const cy = capYear(G);
    const signed = [];
    const perTeam = {};
    const fas = L.fas(G).sort((a, b) => b.ovr - a.ovr).slice(0, 70);
    const depthOf = {}, payOf = {};
    for (const t of G.teams) { depthOf[t.tid] = L.roster(G, t.tid).sort((a, b) => b.ovr - a.ovr); payOf[t.tid] = payroll(G, t.tid); }
    for (const p of fas) {
      if (reserved(G, p)) continue; // 사용자 우선 협상 기간
      if (p.tid !== -1) continue;
      if (Math.random() > 0.45 * intensity + (p.faDays > 14 ? 0.2 : 0)) continue;
      const ask = asking(G, p);
      const cands = [];
      for (const t of G.teams) {
        if ((t.tid === G.userTid && !includeUser) || (perTeam[t.tid] || 0) >= 2) continue;
        const dep = depthOf[t.tid];
        const n = dep.length;
        const worst = dep[n - 1];
        const tenth = dep[Math.min(9, n - 1)];
        const full = n >= 15;
        if (full && !(worst && p.ovr >= worst.ovr + 4 && p.ovr >= 74)) continue;
        if (n >= 13 && tenth && p.ovr < tenth.ovr - 1) continue;
        const own = p.lastTid === t.tid, b = G.mode === 'rank' ? HM.Rank.bid(G, t, p, ask.amt, dep) : null;
        if (G.mode === 'rank' && !b) continue; // 랭크 모드: 감독이 나서지 않는다
        let how = false, yrs = ask.yrs, amt = b ? Math.round(b.amt / 10) * 10 : ask.amt;
        for (; yrs >= 1 && !how; yrs--) { how = canSign(G, t.tid, amt, own, { yp: p.yearsPro, yrs, pay: payOf[t.tid], pid: p.pid }); if (!how && amt > ask.amt) { amt = ask.amt; yrs++; } }
        if (!how || t.tid !== G.userTid && n >= 13 && how === 'min' && dodges(G, t, payOf[t.tid], amt)) continue;
        yrs++;
        cands.push({ t, amt, yrs, how, s: offerScore(G, p, t.tid, amt, yrs) + Math.random() * 0.1 + (b ? b.s : 0), full });
      }
      if (!cands.length) continue;
      cands.sort((a, b) => b.s - a.s);
      const c = cands[0];
      if (c.s < 0.92) continue;
      if (c.full) release(G, cheapest(G, c.t.tid), 'auto');
      sign(G, p, c.t.tid, c.amt, c.yrs, { tool: c.how });
      perTeam[c.t.tid] = (perTeam[c.t.tid] || 0) + 1;
      depthOf[c.t.tid] = L.roster(G, c.t.tid).sort((a, b) => b.ovr - a.ovr); payOf[c.t.tid] = payroll(G, c.t.tid);
      signed.push({ p, t: c.t, amt: c.amt });
    }
    // 아무도 데려가지 않는 선수: 최저 연봉으로라도(로스터 13명 미만 팀)
    for (const t of G.teams) {
      if (t.tid === G.userTid && !includeUser) continue;
      if (L.roster(G, t.tid).length < 13 && Math.random() < 0.5 * intensity) {
        const p = L.fas(G).filter(x => !reserved(G, x)).sort((a, b) => b.ovr - a.ovr)[0];
        if (p) { sign(G, p, t.tid, F.minSal(cy, p.yearsPro), 1, { tool: 'min' }); signed.push({ p, t, amt: p.contract.amt }); }
      }
    }
    faTick(G);
    return signed;
  }
  // 시즌 중 벤치 끝자리 교체: 시장에 남은 더 나은 선수를 최저 연봉으로 데려오고, 만료를 앞둔 맨 끝 선수를 내보낸다
  function churn(G) {
    const cy = capYear(G), min = p => F.minSal(cy, p.yearsPro);
    const pool = L.fas(G).filter(p => !reserved(G, p) && !(p.injury && p.injury.days > 7) && asking(G, p).amt <= min(p) * 1.05).sort((a, b) => b.ovr - a.ovr).slice(0, 14);
    if (!pool.length) return null;
    const recent = p => p.signedDate && U.dayDiff(p.signedDate, G.date) < 30;
    let who = U.shuffle(G.teams.filter(x => x.tid !== G.userTid));
    if (G.mode === 'rank') who = who.map(t => [t, HM.Rank.lvOf(G, t.tid) * 0.5 + Math.random()]).sort((a, b) => b[1] - a[1]).map(x => x[0]); // 시장을 자주 보는 감독이 먼저 채 간다
    for (const t of who.slice(0, 8)) {
      const ps = L.roster(G, t.tid).sort((a, b) => a.ovr - b.ovr), full = ps.length >= 15;
      const out = ps.slice(0, 3).find(p => P.age(p, G.season) >= 23 && p.contract && p.contract.exp <= cy && F.salAt(p.contract, cy) <= min(p) * 2.5 && !recent(p));
      if (full && !out) continue;
      const floor = full ? out.ovr + 3 : (ps[2] || ps[0]).ovr, at = pos => ps.filter(x => x.pos === pos).length;
      const p = pool.filter(x => x.ovr >= floor && x.lastTid !== t.tid).sort((a, b) => (b.ovr - at(b.pos) * 1.2) - (a.ovr - at(a.pos) * 1.2))[0];
      if (!p) continue;
      if (dodges(G, t, payroll(G, t.tid), min(p))) continue;
      const how = canSign(G, t.tid, min(p), false, { yp: p.yearsPro, yrs: 1, pid: p.pid }); if (!how) continue;
      if (full) release(G, out, 'waive');
      sign(G, p, t.tid, min(p), 1, { tool: how });
      return { p, t, amt: p.contract.amt, out: full ? out : null };
    }
    return null;
  }
  const faTick = G => { for (const p of L.fas(G)) p.faDays = (p.faDays || 0) + 1; };

  // 재계약: 한 팀의 만료 선수를 정한다. 반환: { kept, left }
  const worthOf = (G, p, y) => { const age = P.age(p, y); return F.cap(y) * F.shareFor(p.ovr + (age <= 24 ? (P.guess(p, age) - p.ovr) * 0.4 : 0), y); };
  function resignTeam(G, t) {
    const y = G.season;
    const kept = [], left = [], user = t.tid === G.userTid, limit = F.payLimit(G, t.tid, y + 1);
    const exp = L.roster(G, t.tid).filter(p => p.contract && p.contract.exp <= y);
    for (const p of exp.sort((a, b) => b.ovr - a.ovr)) {
      const ask = asking(G, p);
      const v = value(G, p, t.tid, { noContract: true });
      const pay = F.payroll(G, t.tid, y + 1), min = ask.amt <= F.minSal(y + 1, p.yearsPro) * 1.0001;
      const want = ask.amt <= worthOf(G, p, y + 1) * (G.mode === 'rank' ? HM.Rank.payUp(G, t.tid) : 1.15) && (min || pay + ask.amt <= limit || !user && p.ovr >= 84 && pay + ask.amt <= limit * 1.12) && v > 0.2;
      if (want && Math.random() < (G.mode === 'rank' ? HM.Rank.keepK(G, t.tid) : 0.85) && offerScore(G, p, t.tid, ask.amt, ask.yrs) >= 0.95) {
        p.contract = F.makeContract(y + 1, ask.amt, ask.yrs, min ? 0 : stdRaise(y + 1, true)); p.contract.how = min ? 'min' : 'bird';
        kept.push(p);
      } else { p.lastTid = t.tid; p.tid = -1; p.contract = null; left.push(p); }
    }
    return { kept, left };
  }
  // AI 팀 전체 재계약. 반환: 떠난 선수 목록
  function aiResign(G) {
    const left = [];
    for (const t of G.teams) if (t.tid !== G.userTid) left.push(...resignTeam(G, t).left);
    return left;
  }
  // 옵션: 재계약 기간이 시작될 때 다음 시즌 옵션을 정한다. 구단 옵션은 AI 구단만(우리 구단은 감독이 정한다)
  function optionWorth(G, p, y) { return F.salAt(p.contract, y) <= worthOf(G, p, y) * 1.1 || p.contract.rookie && p.ovr + (P.age(p, y) <= 24 ? (P.guess(p, P.age(p, y)) - p.ovr) * 0.5 : 0) >= 70; }
  function takeOption(p, y) { const c = p.contract, i = y - c.y0; c.o = c.o.slice(0, i) + '.' + c.o.slice(i + 1); }
  function dropOption(p, y) { const c = p.contract; c.exp = y - 1; }
  function decideOptions(G, auto) {
    const y = G.season + 1, out = [];
    for (const p of Object.values(G.players)) {
      if (p.tid < 0) continue;
      const by = F.optAt(p.contract, y); if (!by) continue;
      if (by === 'P') {
        // 선수 옵션: 시장에 나가면 더 받을 수 있으면 거절한다
        const mv = F.marketValue(p, y, P.age(p, y)), stay = F.salAt(p.contract, y) >= mv * ((p.morale ?? 60) < 40 ? 1.08 : 0.92);
        if (stay) takeOption(p, y); else dropOption(p, y);
        out.push({ p, by, stay, tid: p.tid });
      } else if (p.tid !== G.userTid || auto) {
        const stay = optionWorth(G, p, y) && !(!p.contract.rookie && p.ovr < 80 && F.payroll(G, p.tid, y) > F.payLimit(G, p.tid, y) * 1.03);
        if (stay) takeOption(p, y); else dropOption(p, y);
        out.push({ p, by, stay, tid: p.tid });
      }
    }
    return out;
  }

  // ---------- 드래프트 ----------
  function draftScore(G, p, tid) {
    const sk = G.mode === 'rank' ? HM.Rank.scoutK(G, tid) : 1, pa = tid === G.userTid ? p.pa : P.guess(p, P.age(p, G.season)), scout = 0.65 * pa + 0.35 * p.ovr + (U.hrand(p.pid + 's' + tid) - 0.5) * 7 * sk;
    const rp = p.prospect && (p.prospect.realPick || p.prospect.mockRank || p.prospect.fakeRank), k = sk < 0.3 ? 0.2 : sk < 0.8 ? 0.4 : 0.55; // 눈이 좋은 감독일수록 예상 순위보다 제 평가를 믿는다
    if (rp) return (70 - rp) * k + scout * (1 - k);
    return scout;
  }
  function aiDraftPick(G, tid, pool) {
    let best = null, bs = -1e9;
    for (const p of pool) { const s = draftScore(G, p, tid); if (s > bs) { bs = s; best = p; } }
    return best;
  }

  // ---------- 로스터·전술 ----------
  // 구단의 기본 전술: 리그 평균보다 잘하는 것을 살린다. 감독 취향이 조금 섞여 구단마다 색이 다르다
  function aiTactics(G, t) {
    const ps = L.roster(G, t.tid); if (!ps.length) return;
    const B = L.tacBase(G), me = [HM.Sim.profile(ps, HM.Sim.autoRotation(ps, false, null, G.season).minutes)], op = [{ a: B, ovr: B.top }], M = HM.Sim.MIX, term = HM.Sim.tacticTermFor;
    const mood = k => (U.hrand(`${t.abbr}|${G.season}|${k}`) - 0.5) * 1.1, best = (list, f) => list.map(v => [v, f(v) + mood(v)]).sort((a, b) => b[1] - a[1])[0][0];
    const own = (focus, reb) => U.sum(M.def.map(([d, w]) => w * term(me, op, { focus, reb }, { def: d, reb: 'bal' }, B))), their = (def, reb) => U.sum(M.off.map(([f, w]) => w * term(op, me, { focus: f, reb: 'bal' }, { def, reb }, B)));
    const spd = me[0].a.spd - B.spd;
    t.tactics = {
      pace: spd + mood('pace') * 3 >= 3 ? 2 : spd + mood('pace') * 3 <= -3 ? 0 : 1,
      focus: best(['bal', 'in', 'out', 'motion', 'star'].filter(f => f !== 'out' || G.season >= 1988), f => own(f, 'bal') + (f === 'bal' ? 0.35 : 0)),
      def: best(['man', 'zone', 'press'], d => -their(d, 'bal') - (d === 'press' ? 0.35 : 0) + (d === 'man' ? 0.35 : 0)),
      reb: best(['bal', 'crash', 'back'], r => own('bal', r) - their('man', r) + (r === 'bal' ? 0.3 : 0)),
    };
  }
  function setStrategies(G) {
    const ranked = G.teams.map(t => ({ t, s: L.strength(G, t.tid) + recPct(G, t.tid) * 14 })).sort((a, b) => b.s - a.s);
    ranked.forEach((x, i) => {
      if (x.t.tid === G.userTid) return;
      x.t.strategy = i < 9 ? 'contend' : i >= ranked.length - 9 ? 'rebuild' : 'mid';
    });
  }
  // 내보내기 좋은 선수(쓸모가 적고 남은 계약도 작은 순)
  function cheapest(G, tid) {
    const cy = capYear(G), key = p => value(G, p, tid, { noContract: true }) + F.totalOf(p.contract, cy) / F.cap(cy) * 6;
    return L.roster(G, tid).sort((a, b) => key(a) - key(b))[0];
  }
  // 13~15명으로 맞춘다. 사용자 팀은 opts.user로만.
  function fillRoster(G, tid, min = 13) {
    const cy = capYear(G);
    const out = [];
    while (L.roster(G, tid).length < min) {
      const fa = L.fas(G).filter(x => !reserved(G, x)).sort((a, b) => b.ovr - a.ovr)[0];
      if (!fa) {
        const p = L.genPlayer(G, { ovr: 62 + Math.random() * 5, pa: 66, age: 23 + Math.random() * 6, tid });
        G.players[p.pid] = p; p.contract = { amt: F.minSal(cy, 0), exp: cy, how: 'min' }; out.push(p); continue;
      }
      sign(G, fa, tid, F.minSal(cy, fa.yearsPro), 1, { tool: 'min' }); out.push(fa);
    }
    return out;
  }
  function trimRoster(G, tid, max = 15) {
    const out = [];
    while (L.roster(G, tid).length > max) { const p = cheapest(G, tid); release(G, p, 'auto'); out.push(p); }
    return out;
  }
  // 방출 방법: waive(그대로) / buyout(선수가 일부 포기) / stretch(나눠 내기, 2012~)
  function releaseOptions(G, p) {
    const cy = capYear(G), c = p.contract;
    if (!c || c.exp < cy || c.tw) return [{ mode: 'waive', label: c && c.tw ? '투웨이 계약 해지' : '방출', now: 0, total: 0, yrs: 0, sal: [] }];
    // 아직 행사하지 않은 구단 옵션 해는 줄 필요가 없다
    let end = c.exp; for (let y = cy + 1; y <= c.exp; y++) if (F.optAt(c, y) === 'T') { end = y - 1; break; }
    const sal = []; for (let y = cy; y <= end; y++) sal.push(F.salAt(c, y));
    const yrs = sal.length, amt = sal[0], total = U.sum(sal), age = P.age(p, cy);
    const mv = F.marketValue(p, cy, age);
    // 나이가 많거나 몸값보다 많이 받는 선수일수록, 다른 팀에서 뛰고 싶어 더 많이 포기한다
    const give = U.clamp(0.12 + Math.max(0, age - 29) * 0.03 + (amt > mv * 1.2 ? 0.12 : 0) + (p.ovr < 72 ? 0.06 : 0), 0.08, 0.45);
    const opts = [
      { mode: 'waive', label: '그냥 방출(웨이브)', now: amt, total, yrs, sal, desc: '남은 연봉 전액이 계약 만료까지 캡에 남습니다. 선수가 다른 팀과 계약하면 새 연봉의 일부만큼 줄어듭니다.' },
      { mode: 'buyout', label: `바이아웃 합의 (선수가 ${Math.round(give * 100)}% 포기)`, now: Math.round(amt * (1 - give)), total: Math.round(total * (1 - give)), yrs, give, sal: sal.map(v => Math.round(v * (1 - give))), desc: '남은 연봉 일부를 덜 주고 내보냅니다. 줄어든 만큼 캡과 예산에 바로 여유가 생깁니다.' },
    ];
    if (cy >= 2012) {
      const n = yrs * 2 + 1, per = Math.round(total / n);
      // 나눠 내는 잔여 연봉의 합은 캡의 15%를 넘을 수 없다
      const held = (G.dead || []).filter(d => d.tid === p.tid && d.mode === 'stretch' && d.exp >= cy).reduce((s, d) => s + F.salAt(d, cy), 0);
      if (held + per <= F.cap(cy) * 0.15) opts.push({ mode: 'stretch', label: `스트레치 조항 (${n}년에 나눠 냄)`, now: per, total, yrs: n, sal: Array(n).fill(per), desc: '총액은 같지만 해마다 내는 몫이 작아져 올해 캡 여유가 커집니다.' });
    }
    return opts;
  }
  function release(G, p, mode = 'waive') {
    const cy = capYear(G);
    if (p.contract && p.contract.exp >= cy && p.tid >= 0) {
      const all = releaseOptions(G, p), big = all[0].total > F.cap(cy) * 0.04;
      const o = all.find(x => x.mode === (mode === 'auto' ? big ? (all[2] ? 'stretch' : 'buyout') : 'waive' : mode)) || all[0];
      if (o.total > 0) G.dead.push({ tid: p.tid, pid: p.pid, name: p.name, amt: o.sal[0], exp: cy + o.sal.length - 1, y0: cy, sal: o.sal.slice(), mode: o.mode });
    }
    p.lastTid = p.tid; p.tid = -1; p.contract = null; p.faDays = 0;
  }

  HM.AI = {
    value, tenure, icon, pickValue, needK, projectedPick, tradeCheck, tradeIssues, tradeDelta, taxCost, money, aiAccepts, execTrade, balance, giveValue,
    livePicks, reserved, releaseOptions, asking, offerScore, teamAppeal, signCheck, canSign, sign, stdRaise, faDay, faTick, churn, aiResign, resignTeam, capRoom, capYear, payroll,
    decideOptions, optionWorth, takeOption, dropOption, draftScore, aiDraftPick, aiTactics, setStrategies, fillRoster, trimRoster, release,
  };
})();
