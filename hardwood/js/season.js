// 시즌 진행: 일정, 경기 기록, 순위, 플레이인·플레이오프, 시상, 드래프트, 오프시즌
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, AI = HM.AI, Sim = HM.Sim, Prog = HM.Prog;
  const D = () => globalThis.HM_DATA;

  // ---------- 자동 진행(턴 끄기) 설정 ----------
  const AUTO_DEFAULT = { games: 'all', gameMode: 'ask', preseason: false, draft: false, resign: false, fa: false, halftime: true, offers: true, minorInjury: true, watchStop: true, draftFirst: 'round1', posSugg: true };
  // 매니저 모드 설정
  function mgrSet(G) {
    G.settings.mgr = Object.assign({ on: true, live: true, auto: false, report: true }, G.settings.mgr || {});
    return G.settings.mgr;
  }
  function autoSet(G) {
    G.settings.auto = Object.assign({}, AUTO_DEFAULT, G.settings.auto || {});
    return G.settings.auto;
  }

  // ---------- 관심 FA 알림(스카우트 조건·관심 선수) ----------
  // 조건: { id, name, on, pos:[..], minOvr, minPot, minAge, maxAge, maxAsk($M), attr, attrMin(1~20) }
  function watchList(G) { return G.watch || (G.watch = []); }
  function shortlist(G) { return G.shortlist || (G.shortlist = []); }
  function matchWatch(G, p, w) {
    if (w.pos && w.pos.length && !w.pos.includes(p.pos)) return false;
    if (w.minOvr && p.ovr < w.minOvr) return false;
    if (w.minPot && P.potShown(p, G) < w.minPot) return false;
    const age = P.age(p, AI.capYear(G));
    if (w.maxAge && age > w.maxAge) return false;
    if (w.minAge && age < w.minAge) return false;
    if (w.attr && w.attrMin && HM.Ratings.disp(p.a[w.attr]) < w.attrMin) return false;
    if (w.maxAsk && AI.asking(G, p).amt > w.maxAsk * 1000) return false;
    return true;
  }
  // 지금 우리가 계약할 수 있는 형편인지
  function signNote(G) {
    const n = L.roster(G, G.userTid).length, cy = AI.capYear(G), room = AI.capRoom(G, G.userTid), b = F.budget(G), left = b.pay - AI.payroll(G, G.userTid);
    const parts = [];
    if (n >= 15) parts.push('<b class="warntx">로스터가 꽉 찼습니다(15명)</b> — 계약하려면 먼저 한 명을 방출하거나 트레이드하세요.');
    if (room <= 0) parts.push(`<b class="warntx">샐러리캡 여유가 없습니다</b> — ${F.tools(G, G.userTid).filter(e => e.k !== 'min' && e.left > 0).map(e => `${e.name}(${U.money(e.left)}) 이하나 `).slice(0, 1).join('')}최저 연봉(${U.money(F.minSal(cy))})으로만 제안할 수 있습니다.`);
    else parts.push(`캡 여유 ${U.money(room)}`);
    parts.push(left > 0 ? `연봉 예산은 ${U.money(left)} 남았습니다.` : '<b class="warntx">연봉 예산을 다 썼습니다</b> — 최저 연봉 계약만 할 수 있습니다.');
    return `<div class="small muted">${parts.join('<br>')}</div>`;
  }
  // 이 선수가 걸리는 알림(조건 이름들)
  function watchHits(G, p) {
    const why = [];
    if (shortlist(G).includes(p.pid)) why.push('★ 관심 선수');
    for (const w of watchList(G)) if (w.on !== false && matchWatch(G, p, w)) why.push(w.name);
    return why;
  }
  function watchSummary(w) {
    const R = HM.Ratings, parts = [];
    parts.push(w.pos && w.pos.length ? w.pos.join('·') : '모든 포지션');
    if (w.minOvr) parts.push(`능력 ${w.minOvr}+`);
    if (w.minPot) parts.push(`잠재력 ${w.minPot}+`);
    if (w.minAge || w.maxAge) parts.push(`${w.minAge || ''}~${w.maxAge || ''}세`);
    if (w.attr && w.attrMin) parts.push(`${R.LABEL[w.attr]} ${w.attrMin}+`);
    if (w.maxAsk) parts.push(`요구 $${w.maxAsk}M 이하`);
    return parts.join(' · ');
  }
  // 시장에 새로 나온 선수 중 알림 대상을 찾아 받은 편지함으로 알린다
  const RESERVE_DAYS = 5;
  function scanFA(G) {
    const fas = L.fas(G);
    if (!G.faSeen) { G.faSeen = {}; for (const p of fas) G.faSeen[p.pid] = 1; return []; }
    const now = {}, hits = [];
    for (const p of fas) {
      now[p.pid] = 1;
      if (G.faSeen[p.pid] || p.lastTid === G.userTid) continue;
      const why = watchHits(G, p);
      if (why.length) { hits.push({ p, why }); p.reserveUntil = U.addDays(G.date, RESERVE_DAYS); }
    }
    G.faSeen = now;
    if (!hits.length) return hits;
    hits.sort((a, b) => b.p.ovr - a.p.ovr);
    const cy = AI.capYear(G);
    const li = hits.map(({ p, why }) => {
      const ask = AI.asking(G, p);
      const prev = p.lastTid !== undefined && p.lastTid >= 0 ? ` · 전 소속 ${G.teams[p.lastTid].ko}` : p.undrafted ? ' · 드래프트 미지명' : '';
      return `<li><a class="lnk" href="#/player/${p.pid}">${U.esc(p.name)}</a> ${p.pos} · ${P.age(p, cy)}세 · 능력 ${Math.round(p.ovr)} · 잠재력 ${P.potShown(p, G)} · 요구 ${U.money(ask.amt)}×${ask.yrs}년${prev}<br><span class="small muted">맞은 조건: ${why.map(U.esc).join(', ')}</span></li>`;
    }).join('');
    const first = hits[0].p;
    msg(G, `관심 FA 등장: ${first.name}${hits.length > 1 ? ` 외 ${hits.length - 1}명` : ''}`,
      `알림 조건에 맞는 선수가 자유계약 시장에 나왔습니다. <b>${U.fmtDateShort(U.addDays(G.date, RESERVE_DAYS))}까지 ${RESERVE_DAYS}일 동안 우선 협상 기간</b>이라 다른 팀이 데려가지 못합니다.<ul>${li}</ul>${signNote(G)}`, { type: 'scout', pids: hits.map(h => h.p.pid) });
    return hits;
  }

  // ---------- 메시지 ----------
  function msg(G, title, body, o = {}) {
    G.inbox.unshift(Object.assign({ id: G.nextMsg++, date: G.date, title, body, read: false, type: 'info' }, o));
    if (G.inbox.length > 250) G.inbox.length = 250;
  }
  function news(G, text, o = {}) {
    G.news.unshift(Object.assign({ date: G.date, text }, o));
    if (G.news.length > 400) G.news.length = 400;
  }
  // 일어난 일을 기사(HM.Press)와 랭크 모드의 감독 채팅(HM.Talk)에 알린다
  function tell(G, k, ...a) { const A = HM.Press, B = G.mode === 'rank' ? HM.Talk : null; if (A && A[k]) A[k](G, ...a); if (B && B[k]) B[k](G, ...a); }
  // 우리 구단이 낀 트레이드를 마무리한다
  function userTrade(G, o) { AI.execTrade(G, o); news(G, tradeText(G, o), { type: 'trade' }); tell(G, 'tradeMe', o); }
  // 감독 호칭: 이름을 정하지 않았으면 '감독님'
  const coachName = G => { const n = (G.manager && G.manager.name || '').trim(); return !n || n === '감독' ? '감독님' : /감독님?$/.test(n) ? n.replace(/님?$/, '님') : `${n} 감독님`; }; // 이름이 '…감독'으로 끝나면 겹쳐 부르지 않는다
  const T = (G, tid) => G.teams[tid];
  const nm = (G, tid) => G.teams[tid].ko;

  // ---------- 달력 ----------
  function firstWeekdayOnOrAfter(dateStr, wd) {
    let d = dateStr;
    for (let i = 0; i < 7; i++) { if (new Date(d + 'T12:00:00Z').getUTCDay() === wd) return d; d = U.addDays(d, 1); }
    return dateStr;
  }
  function calendar(y) {
    const asg = firstWeekdayOnOrAfter(y === 2027 ? '2027-02-21' : `${y}-02-${y >= 2015 ? '14' : '08'}`, 0); // 올스타전(일요일)
    return {
      pre: `${y - 1}-10-01`,
      open: firstWeekdayOnOrAfter(`${y - 1}-10-${y >= 2018 ? 19 : 22}`, 2),
      end: firstWeekdayOnOrAfter(`${y}-04-10`, 0),
      asSel: `${y}-02-01`, asg,
      asb: [U.addDays(asg, -2), U.addDays(asg, 3)],
      deadline: U.addDays(asg, y >= 2018 ? -10 : 4), // 2017-18부터는 올스타전 열흘 전, 그전에는 올스타전 직후 목요일
      draft: `${y}-06-25`,
      resign: `${y}-06-30`,
      fa: `${y}-07-01`,
      faEnd: `${y}-09-30`,
    };
  }

  // ---------- 일정 만들기 ----------
  function genSchedule(G) {
    const n = G.teams.length, per = 82;
    let cnt, rem, ok = false;
    for (let attempt = 0; attempt < 60 && !ok; attempt++) {
      cnt = Array.from({ length: n }, () => new Array(n).fill(0));
      rem = new Array(n).fill(per - 2 * (n - 1));
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) cnt[i][j] = 2;
      const capOf = (i, j) => {
        const a = G.teams[i], b = G.teams[j];
        if (a.div === b.div && a.conf === b.conf) return n <= 24 ? 7 : n <= 27 ? 6 : 5;
        if (a.conf === b.conf) return n <= 24 ? 6 : n <= 27 ? 5 : 4;
        return n <= 24 ? 4 : 3;
      };
      ok = true;
      let guard = 0;
      while (rem.some(r => r > 0) && guard++ < 5000) {
        let i = 0; for (let k = 1; k < n; k++) if (rem[k] > rem[i] || (rem[k] === rem[i] && Math.random() < 0.5)) i = k;
        const cand = [];
        for (let j = 0; j < n; j++) {
          if (j === i || rem[j] <= 0 || cnt[i][j] >= capOf(i, j)) continue;
          const a = G.teams[i], b = G.teams[j];
          const pri = (a.div === b.div && a.conf === b.conf ? 3 : a.conf === b.conf ? 2 : 1) + rem[j] / 50 + Math.random() * 0.8 - cnt[i][j] * 0.3;
          cand.push([pri, j]);
        }
        if (!cand.length) { ok = false; break; }
        cand.sort((x, y) => y[0] - x[0]);
        const j = cand[0][1];
        cnt[i][j]++; cnt[j][i]++; rem[i]--; rem[j]--;
      }
      if (rem.some(r => r !== 0)) ok = false;
    }
    // 경기 목록(홈·원정 나누기)
    const games = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const c = cnt[i][j];
      const hi = Math.floor(c / 2) + (c % 2 && Math.random() < 0.5 ? 1 : 0);
      for (let k = 0; k < c; k++) games.push(k < hi ? [i, j] : [j, i]);
    }
    U.shuffle(games);
    // 날짜 배정
    const cal = G.cal;
    const plan = HM.Events ? HM.Events.cupPlan(G) : null; // NBA컵(2023-24~)
    const days = [];
    for (let d = cal.open; d <= cal.end; d = U.addDays(d, 1)) if (!(d >= cal.asb[0] && d <= cal.asb[1]) && !(plan && plan.blackout.includes(d))) days.push(d);
    const left = new Array(n).fill(0); games.forEach(([h, a]) => { left[h]++; left[a]++; });
    const last = new Array(n).fill(-9), last2 = new Array(n).fill(-9);
    let pool = games.slice();
    // 컵 조별 리그 경기는 이미 만든 맞대결 가운데 하나를 그 밤으로 옮긴 것(82경기에 포함)
    const forced = {};
    if (plan) plan.nights.forEach((d, i) => {
      const di = days.indexOf(d); if (di < 0) return;
      forced[di] = [];
      for (const [h, a] of plan.games[i]) {
        let k = pool.findIndex(g => g[0] === h && g[1] === a);
        if (k < 0) k = pool.findIndex(g => g[0] === a && g[1] === h);
        if (k >= 0) forced[di].push(pool.splice(k, 1)[0]);
      }
    });
    const forcedOn = (di, t) => !!forced[di] && forced[di].some(g => g[0] === t || g[1] === t);
    const sched = [];
    let gid = 1;
    for (let di = 0; di < days.length || pool.length; di++) {
      const day = di < days.length ? days[di] : U.addDays(cal.end, di - days.length + 1);
      const daysLeft = Math.max(1, days.length - di);
      const target = Math.ceil(pool.length / daysLeft * (di >= days.length ? 3 : 1));
      const busy = new Set();
      pool.sort((x, y) => (left[y[0]] + left[y[1]]) - (left[x[0]] + left[x[1]]) + (Math.random() - 0.5) * 6);
      const rest = [];
      let made = 0;
      const put = (h, a, extra) => {
        busy.add(h); busy.add(a); made++;
        for (const t of [h, a]) { last2[t] = last[t]; last[t] = di; left[t]--; }
        sched.push(Object.assign({ gid: gid++, date: day, h, a, type: 'reg', played: false }, extra));
      };
      for (const [h, a] of forced[di] || []) put(h, a, { cup: 'g' });
      for (const g of pool) {
        const [h, a] = g;
        // 사흘 연속 경기는 만들지 않는다(내일 컵 경기가 잡힌 팀도 살핀다)
        const tired = t => (last[t] === di - 1 && last2[t] === di - 2) || (last[t] === di - 1 && forcedOn(di + 1, t)) || (forcedOn(di + 1, t) && forcedOn(di + 2, t));
        if (made < target && !busy.has(h) && !busy.has(a) && !tired(h) && !tired(a)) put(h, a);
        else rest.push(g);
      }
      pool = rest;
      if (di > days.length + 60) break;
    }
    sched.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : x.gid - y.gid);
    G.schedule = sched;
    G.nextGid = gid;
  }

  // ---------- 새 시즌 준비 ----------
  function setupSeason(G, first) {
    const y = G.season, d = D();
    G.cal = calendar(y);
    G.phase = 'preseason';
    G.date = G.cal.pre;
    G.playoffs = null; G.playin = null; G.draft = null; G.lottery = null;
    G.games = {};
    if (!first) {
      // 실제 연고 이전·팀 이름 변경
      if (y <= d.last && d.seasons[y]) {
        for (const t of G.teams) {
          const row = d.seasons[y].teams.find(r => r[2] === t.fr);
          if (row) { t.conf = row[3]; t.div = row[4]; } // 지구 재편성
          if (row && (row[0] !== t.abbr || row[1] !== t.name)) {
            const old = t.ko;
            t.abbr = row[0]; t.name = row[1]; t.ko = d.ko[row[1]] || row[1]; t.colors = d.colors[row[0]] || t.colors;
            news(G, `${old} → ${t.ko}: 연고지 이전·팀명 변경`, { type: 'team' });
            if (t.tid === G.userTid) msg(G, '구단 이름이 바뀌었습니다', `우리 구단은 이번 시즌부터 <b>${t.ko}</b>(${t.name})로 불립니다.`, { type: 'board' });
          }
        }
      }
      L.makeDraftClass(G, y);
      for (const t of G.teams) L.addPicks(G, t, y + 3);
    }
    for (const t of G.teams) L.rec(G, t.tid);
    // 선수 시즌 시작 상태
    for (const p of Object.values(G.players)) {
      if (p.tid < -1) continue;
      p.ovrStart = p.ovr;
      if (!p.ovrHist) p.ovrHist = {};
      p.ovrHist[y] = Math.round(p.ovr);
    }
    if (G.mode === 'rank') HM.Rank.sync(G);
    AI.setStrategies(G);
    for (const t of G.teams) {
      if (t.tid === G.userTid) continue;
      AI.trimRoster(G, t.tid, 15); AI.fillRoster(G, t.tid, 13); AI.aiTactics(G, t);
    }
    genSchedule(G);
    if (first && !G.talentRef) G.talentRef = Prog.measure(G);
    if (first && HM.Dyn) { HM.Dyn.baseline(G); HM.Dyn.monthly(G); }
    L.computeLgAdj(G);
    setExpectation(G);
    G.dead = (G.dead || []).filter(x => x.exp >= y);
  }

  const EXP = [
    { lv: 1, txt: '리빌딩 — 유망주를 키우고 미래를 준비하라' },
    { lv: 2, txt: '5할 승률 근처에서 플레이오프를 다퉈 보라' },
    { lv: 3, txt: '플레이오프에 진출하라' },
    { lv: 4, txt: '컨퍼런스 결승까지 올라가라' },
    { lv: 5, txt: '파이널 진출, 그 이상 — 우승에 도전하라' },
  ];
  // 전력 순위로 본 이번(다음) 시즌 목표 단계
  function expLevel(G, tid = G.userTid) {
    const n = G.teams.length;
    const ranked = G.teams.map(t => ({ tid: t.tid, s: L.strength(G, t.tid) })).sort((a, b) => b.s - a.s);
    const r = ranked.findIndex(x => x.tid === tid) / n;
    return { n, ranked, lv: r < 0.1 ? 5 : r < 0.24 ? 4 : r < 0.47 ? 3 : r < 0.7 ? 2 : 1 };
  }
  // 새 게임 화면에서 미리 보여 줄 구단의 목표
  function goalFor(G, tid) { const { n, ranked, lv } = expLevel(G, tid); return { n, lv, rank: ranked.findIndex(x => x.tid === tid) + 1, txt: EXP[lv - 1].txt }; }
  function setExpectation(G) {
    const { n, ranked, lv } = expLevel(G);
    ranked.forEach((x, i) => { G.teams[x.tid].preRank = i + 1; }); // 시즌 전 전력 순위(올해의 감독 계산에 쓴다)
    G.board.exp = { lv, txt: EXP[lv - 1].txt, rank: ranked.findIndex(x => x.tid === G.userTid) + 1 };
    const b = F.reviewBudget(G, lv);
    msg(G, `${U.seasonLabel(G.season)} 시즌 구단 수뇌부의 기대`,
      `구단주와 이사회는 이번 시즌 <b>${EXP[lv - 1].txt}</b>는 목표를 세웠습니다.<br>프리시즌 전력 평가는 리그 ${n}개 팀 중 <b>${G.board.exp.rank}위</b>입니다.<br>현재 이사회 신뢰도: ${Math.round(G.board.conf)}/100<br><br>${b.up ? `목표가 높아진 만큼 연봉 예산도 <b>${U.money(b.up)}</b> 늘었습니다.<br>` : ''}${budgetTxt(G)}`, { type: 'board' });
  }
  // 이사회가 맡긴 돈을 한눈에
  function budgetTxt(G) {
    const b = F.budget(G), pay = AI.payroll(G, G.userTid), left = b.pay - pay;
    return `<b>감독님께 맡긴 예산(${U.seasonLabel(b.y)})</b><br>연봉 예산 <b>${U.money(b.pay)}</b> — ${b.txt}. 지금 연봉 총액 ${U.money(pay)}, ${left >= 0 ? `남은 예산 <b>${U.money(left)}</b>` : `<span class="warntx">${U.money(-left)} 초과</span>`}<br>트레이드에 쓸 현금 <b>${U.money(b.cash)}</b>`;
  }

  // ---------- 경기 ----------
  // 뛸 수 있는 선수가 여덟 명이 안 되면 최저 연봉으로 긴급 계약한다(부상 구제 조항)
  function ensurePlayable(G, tid) {
    const fit = () => L.roster(G, tid).filter(p => !(p.injury && p.injury.days > 0)).length;
    const add = [];
    for (let i = 0; i < 8 && fit() < 8; i++) {
      const fa = L.fas(G).filter(x => !(x.injury && x.injury.days > 0) && !AI.reserved(G, x)).sort((a, b) => b.ovr - a.ovr)[0];
      let p = fa;
      if (!p) { p = L.genPlayer(G, { ovr: 62 + Math.random() * 5, pa: 66, age: 23 + Math.random() * 6, tid }); G.players[p.pid] = p; }
      AI.sign(G, p, tid, F.minSal(G.season, p.yearsPro), 1, { tool: 'min', own: false }); add.push(p);
    }
    if (add.length && tid === G.userTid) msg(G, '부상 구제 긴급 계약', `뛸 수 있는 선수가 모자라 최저 연봉으로 <b>${add.map(p => p.name).join(', ')}</b> 선수와 시즌 끝까지 계약했습니다. 로스터가 15명을 넘으면 부상자가 돌아올 때 정리하세요.`, { type: 'contract' });
    return add;
  }
  // 부상 위험(1 = 리그 평균): 최근 출전 부하(하루마다 13%씩 줄어드는 출전 시간 합)와 나이
  const LOAD_KEEP = 0.87;
  function injRisk(G, p) { return Math.round(U.clamp(0.72 + U.clamp(((p.ld || 0) - 60) / 170, 0, 0.75) + Math.max(0, P.age(p, G.season) - 31) * 0.04, 0.7, 2) * 100) / 100; }
  function gameTeam(G, tid, playoffs, opp) {
    const t = G.teams[tid];
    ensurePlayable(G, tid);
    const players = L.roster(G, tid).filter(p => !(p.injury && p.injury.days > 0));
    for (const p of players) { p.moralePen = (p.morale ?? 60) < 30 ? 0.8 : 0; p.injK = injRisk(G, p); }
    const src = { tid, name: t.ko, abbr: t.abbr, players, tactics: t.tactics, rotation: tid === G.userTid ? t.rotation : { auto: true }, instr: tid === G.userTid ? t.instr : null };
    return G.mode === 'rank' ? HM.Rank.plan(G, src, opp, playoffs) : src; // 랭크 모드: 상대 감독의 수준만큼 준비해 나온다
  }
  function hcaFor(y) { return y <= 1990 ? 3.6 : y <= 2010 ? 3.1 : 2.4; }
  function makeGame(G, g, live) {
    const po = g.type === 'po';
    const M = mgrSet(G);
    const coach = M.on && M.auto;
    return new Sim.Game({ home: gameTeam(G, g.h, po, g.a), away: gameTeam(G, g.a, po, g.h), env: L.env(G), playoffs: po, live, hca: hcaFor(G.season), neutral: !!g.neutral,
      autoCoach: [coach && g.h === G.userTid, coach && g.a === G.userTid], brain: G.mode === 'rank' ? [HM.Rank.brainOf(G, g.h), HM.Rank.brainOf(G, g.a)] : null, hands: live ? g.h === G.userTid ? 0 : g.a === G.userTid ? 1 : -1 : -1, record: g.h === G.userTid || g.a === G.userTid });
  }

  const INJ = [
    [0.62, 1, 7, ['발목 염좌', '허리 통증', '무릎 타박상', '손가락 탈구', '엉덩이 타박상', '종아리 경련', '독감', '뇌진탕 증세', '발목 통증']],
    [0.25, 8, 30, ['햄스트링 염좌', '사타구니 부상', '발목 인대 손상', '손목 골절', '무릎 염좌', '어깨 탈구', '갈비뼈 타박상']],
    [0.10, 31, 90, ['발 골절', '무릎 반월판 손상', '종아리 근육 파열', '손 골절', '허리 디스크']],
    [0.03, 120, 300, ['전방십자인대 파열', '아킬레스건 파열', '슬개건 파열']],
  ];
  function injure(G, p) {
    const r = Math.random();
    let acc = 0, band = INJ[0];
    for (const b of INJ) { acc += b[0]; if (r < acc) { band = b; break; } }
    const days = U.randInt(band[1], band[2]);
    p.injury = { type: U.pick(band[3]), days };
    if (p.tid === G.userTid && (days >= 7 || autoSet(G).minorInjury)) msg(G, `부상: ${p.name}`, `${p.name} 선수가 <b>${p.injury.type}</b>로 약 <b>${days}일</b> 결장할 전망입니다.`, { type: 'injury', pid: p.pid });
    if (p.ovr >= 84 && days >= 14) news(G, `${p.name}(${nm(G, p.tid)}) ${p.injury.type}, 약 ${days}일 결장`, { type: 'injury' });
    if (p.tid >= 0) tell(G, 'hurt', p, days);
    if (days >= 120) { p.a.ath = Math.max(1, p.a.ath - U.randInt(2, 6)); p.a.spd = Math.max(1, p.a.spd - U.randInt(1, 4)); P.update(p); }
  }

  function addLine(p, season, tid, po) {
    for (let i = p.stats.length - 1; i >= 0; i--) {
      const l = p.stats[i];
      if (l.s === season && l.tid === tid && l.po === po) return l;
      if (l.s < season) break;
    }
    const l = { s: season, tid, po, gp: 0, gs: 0, min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0, rat: 0 };
    p.stats.push(l);
    return l;
  }
  const KEYS = ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm'];

  function record(G, g, res) {
    const po = g.type === 'po' ? 1 : 0;
    const [rh, ra] = res.teams;
    g.played = true; g.hs = rh.pts; g.as = ra.pts; g.ot = res.ot;
    const hw = rh.pts > ra.pts;
    const W = hw ? g.h : g.a, Lz = hw ? g.a : g.h;
    if (g.type === 'reg') {
      const rw = L.rec(G, W), rl = L.rec(G, Lz);
      rw.w++; rl.l++;
      if (hw) { rw.hw++; } else { rl.hl++; }
      const tw = T(G, W), tl = T(G, Lz);
      if (tw.conf === tl.conf) { rw.cw++; rl.cl++; if (tw.div === tl.div) { rw.dw++; rl.dl++; } }
      rw.streak = rw.streak > 0 ? rw.streak + 1 : 1; rl.streak = rl.streak < 0 ? rl.streak - 1 : -1;
      rw.last.push(1); rl.last.push(0); if (rw.last.length > 10) rw.last.shift(); if (rl.last.length > 10) rl.last.shift();
      const recH = L.rec(G, g.h), recA = L.rec(G, g.a);
      recH.pf += rh.pts; recH.pa += ra.pts; recA.pf += ra.pts; recA.pa += rh.pts;
    }
    // 선수 기록
    for (const side of res.teams) {
      for (const s of side.players) {
        const p = G.players[s.pid]; if (!p) continue;
        if (!s.min) continue;
        const r = Sim.rating(s); s.rat = r;
        p.ld = Math.round(((p.ld || 0) + s.min / 60) * 10) / 10;
        if (g.type !== 'cup') {
          const l = addLine(p, G.season, side.tid, po);
          l.gp++; l.gs += s.gs; l.min += s.min / 60;
          for (const k of KEYS) l[k] += s[k];
          l.rat += r || 0;
        }
        // 경기별 기록(이번 시즌만 보관): [gid, tid, 선발, 분×10, 득점, 공리, 수리, 어시, 스틸, 블록, 턴오버, FGM, FGA, 3PM, 3PA, FTM, FTA, 파울, +/-, 평점×10]
        if (!G.logs || G.logsSeason !== G.season) { G.logs = {}; G.logsSeason = G.season; }
        (G.logs[s.pid] = G.logs[s.pid] || []).push([g.gid, side.tid, s.gs, Math.round(s.min / 6), s.pts, s.orb, s.drb, s.ast, s.stl, s.blk, s.tov, s.fgm, s.fga, s.tpm, s.tpa, s.ftm, s.fta, s.pf, s.pm, Math.round((r || 0) * 10)]);
        // 화제의 기록
        const reb = s.orb + s.drb;
        const dd = [s.pts, reb, s.ast, s.stl, s.blk].filter(x => x >= 10).length;
        if (s.pts >= 50) news(G, `${p.name}(${nm(G, side.tid)}) ${s.pts}점 폭발!`, { type: 'perf' });
        else if (dd >= 3 && (s.pts >= 25 || p.tid === G.userTid)) news(G, `${p.name}(${nm(G, side.tid)}) 트리플더블: ${s.pts}점 ${reb}리바운드 ${s.ast}어시스트`, { type: 'perf' });
      }
    }
    for (const pid of res.injuries) { const p = G.players[pid]; if (p) injure(G, p); }
    // 우리 경기는 슛 차트와 하이라이트를 함께 보관한다(장면 기록 전체는 버린다)
    let shots = null, hl = null, flow = null;
    if (res.plays && HM.HL) {
      const nameOf = pid => G.players[pid] ? Sim.shortName(G.players[pid].name) : '?';
      shots = HM.HL.compactShots(res.plays);
      hl = HM.HL.compactHl(HM.HL.top(HM.HL.analyze(res.plays, nameOf, s => G.teams[s === 0 ? g.h : g.a].abbr), 10));
      flow = HM.Dyn ? HM.Dyn.flowOf(res.plays, res.ot) : null;
      delete res.plays;
    }
    if (g.h === G.userTid || g.a === G.userTid || po || g.type === 'playin' || g.type === 'cup') G.games[g.gid] = Object.assign({ gid: g.gid, date: g.date, h: g.h, a: g.a, type: g.type, res }, g.cup ? { cup: g.cup } : {}, g.neutral ? { neutral: 1 } : {}, shots ? { shots, hl } : {}, flow ? { flow } : {});
    if (G.mode === 'rank') HM.Rank.afterGame(G, g, res);
    tell(G, 'game', g, res);
    if (G.userTid === g.h || G.userTid === g.a) {
      G.lastUserGame = g.gid;
      // 팬 열기
      const t = T(G, G.userTid); const won = (g.h === G.userTid) === hw;
      t.hype = U.clamp(t.hype + (won ? 0.006 : -0.006), 0.05, 0.98);
    }
  }

  function playGameQuick(G, g) {
    const game = makeGame(G, g, false);
    const res = game.play();
    record(G, g, res);
    return res;
  }

  // ---------- 순위 ----------
  function standings(G, conf) {
    const list = G.teams.filter(t => (!conf || t.conf === conf) && !(t.since > G.season)).map(t => ({ t, r: L.rec(G, t.tid) }));
    list.sort((x, y) => {
      const px = x.r.w / Math.max(1, x.r.w + x.r.l), py = y.r.w / Math.max(1, y.r.w + y.r.l);
      if (py !== px) return py - px;
      if (y.r.w !== x.r.w) return y.r.w - x.r.w;
      return (y.r.pf - y.r.pa) - (x.r.pf - x.r.pa);
    });
    return list;
  }
  function gamesBehind(list) {
    const top = list[0]?.r; if (!top) return [];
    return list.map(x => ((top.w - x.r.w) + (x.r.l - top.l)) / 2);
  }

  // ---------- 플레이인·플레이오프 ----------
  function bestOf(G, round) {
    const y = G.season;
    if (y <= 1983) return round === 0 ? 3 : 7;
    if (y <= 2002) return round === 0 ? 5 : 7;
    return 7;
  }
  function startPostseason(G) {
    const y = G.season;
    const confs = ['E', 'W'];
    const seeds = {};
    for (const c of confs) seeds[c] = standings(G, c).map(x => x.t.tid);
    G.seeds = seeds;
    for (const c of confs) seeds[c].forEach((tid, i) => { L.rec(G, tid).seed = i + 1; });
    if (y >= 2021) {
      G.phase = 'playin';
      G.playin = { conf: {} };
      confs.forEach((c, i) => {
        const s = seeds[c];
        // 화요일 동부, 수요일 서부, 금요일 8번 시드 결정전
        G.playin.conf[c] = { a: [s[6], s[7]], b: [s[8], s[9]], c: null, seed7: null, seed8: null, out: [], d1: U.addDays(G.date, i), d2: U.addDays(G.date, 3) };
      });
      msg(G, '정규시즌 종료', regSeasonSummary(G) + '<br>이제 <b>플레이인 토너먼트</b>가 열립니다(각 컨퍼런스 7~10위).', { type: 'season' });
    } else {
      msg(G, '정규시즌 종료', regSeasonSummary(G), { type: 'season' });
      startPlayoffs(G);
    }
    regularAwards(G);
  }
  function regSeasonSummary(G) {
    const r = L.rec(G, G.userTid);
    const conf = T(G, G.userTid).conf;
    const pos = standings(G, conf).findIndex(x => x.t.tid === G.userTid) + 1;
    return `${U.josa(nm(G, G.userTid), '은/는')} <b>${r.w}승 ${r.l}패</b>로 ${conf === 'E' ? '동부' : '서부'} 컨퍼런스 <b>${pos}위</b>로 정규시즌을 마쳤습니다.`;
  }
  function playoffTeams(G) {
    const y = G.season; const n = y <= 1983 ? 6 : 8;
    const res = {};
    for (const c of ['E', 'W']) {
      if (G.playin) {
        const pi = G.playin.conf[c];
        res[c] = G.seeds[c].slice(0, 6).concat([pi.seed7, pi.seed8]);
      } else res[c] = G.seeds[c].slice(0, n);
    }
    return res;
  }
  function startPlayoffs(G) {
    G.phase = 'playoffs';
    const teams = playoffTeams(G);
    const y = G.season;
    const rounds = [[]];
    for (const c of ['E', 'W']) {
      const s = teams[c];
      if (y <= 1983) {
        rounds[0].push(series(G, s[2], s[5], 3, 6, c, 0), series(G, s[3], s[4], 4, 5, c, 0));
      } else {
        rounds[0].push(series(G, s[0], s[7], 1, 8, c, 0), series(G, s[3], s[4], 4, 5, c, 0), series(G, s[2], s[5], 3, 6, c, 0), series(G, s[1], s[6], 2, 7, c, 0));
      }
    }
    G.playoffs = { rounds, cur: 0, byes: y <= 1983 ? { E: teams.E.slice(0, 2), W: teams.W.slice(0, 2) } : null, champ: null };
    // 첫 라운드는 다음 토요일과 일요일에 나눠 시작한다
    const sat = firstWeekdayOnOrAfter(G.date, 6);
    rounds[0].forEach((s2, i) => { s2.next = U.addDays(sat, i % 2); });
    // 플레이인을 거치면 7·8번 시드가 순위와 달라진다
    for (const c of ['E', 'W']) teams[c].forEach((tid, i) => { const r = L.rec(G, tid); r.po = 0; r.seed = i + 1; });
    tell(G, 'playoffs', 'in', { in: teams.E.concat(teams.W) });
    // 드래프트 로터리
    doLottery(G);
    const inPO = teams.E.includes(G.userTid) || teams.W.includes(G.userTid);
    msg(G, '플레이오프 대진 확정', inPO ? `${U.josa(nm(G, G.userTid), '이/가')} 플레이오프에 진출했습니다! 대진표를 확인하세요.` : `아쉽게도 ${U.josa(nm(G, G.userTid), '은/는')} 플레이오프에 오르지 못했습니다. 드래프트 로터리 결과를 확인하세요.`, { type: 'season' });
    news(G, `${U.seasonLabel(y)} 플레이오프 개막`, { type: 'season' });
  }
  function series(G, h, a, hs, as, conf, round) {
    return { h, a, hs, as, conf, round, w: [0, 0], need: Math.ceil(bestOf(G, round) / 2), games: [], done: false, winner: null };
  }
  const HOME_PATTERN = { 3: [1, 0, 1], 5: [1, 1, 0, 0, 1], 7: [1, 1, 0, 0, 1, 0, 1] };
  function todayPostseasonGames(G) {
    const today = G.schedule.filter(g => g.date === G.date && (g.type === 'po' || g.type === 'playin'));
    if (today.length) return;
    if (G.phase === 'playin') {
      for (const c of ['E', 'W']) {
        const pi = G.playin.conf[c];
        if (G.date < (pi.aDone ? pi.d2 : pi.d1)) continue; // 아직 경기 날이 아니다
        if (!pi.aDone) { addGame(G, pi.a[0], pi.a[1], 'playin', { pi: c, slot: 'a' }); addGame(G, pi.b[0], pi.b[1], 'playin', { pi: c, slot: 'b' }); }
        else if (pi.c && !pi.cDone) addGame(G, pi.c[0], pi.c[1], 'playin', { pi: c, slot: 'c' });
      }
    } else if (G.phase === 'playoffs') {
      for (const s of G.playoffs.rounds[G.playoffs.cur]) {
        if (s.done || s.next > G.date) continue;
        const home = seriesHome(s);
        addGame(G, home, home === s.h ? s.a : s.h, 'po', { series: [G.playoffs.cur, G.playoffs.rounds[G.playoffs.cur].indexOf(s)] });
      }
    }
  }
  // 시리즈 다음 경기의 홈 팀(0-0이면 상위 시드)
  function seriesHome(s, k = s.w[0] + s.w[1]) { return HOME_PATTERN[s.need * 2 - 1][k] ? s.h : s.a; }
  // 오늘 열릴 포스트시즌 경기가 있나
  function postDue(G) {
    if (G.phase === 'playin') return ['E', 'W'].some(c => { const pi = G.playin.conf[c]; return pi.aDone ? pi.c && !pi.cDone && !(G.date < pi.d2) : !(G.date < pi.d1); });
    if (G.phase === 'playoffs') return G.playoffs.rounds[G.playoffs.cur].some(s => !s.done && !(s.next > G.date));
    return true;
  }
  // 우리 팀 다음 경기(플레이오프는 시리즈 일정에서 미리 계산한 것)
  function nextUserGame(G) {
    const u = G.userTid;
    const g = G.schedule.find(x => !x.played && (x.h === u || x.a === u) && x.date >= G.date);
    if (g) return g;
    if (G.phase === 'playin') {
      for (const c of ['E', 'W']) {
        const pi = G.playin.conf[c];
        const mk = (pair, date) => ({ date: date || G.date, h: pair[0], a: pair[1], type: 'playin', virtual: true });
        if (!pi.aDone) { for (const pr of [pi.a, pi.b]) if (pr.includes(u)) return mk(pr, pi.d1); }
        else if (pi.c && !pi.cDone && pi.c.includes(u)) return mk(pi.c, pi.d2);
      }
    }
    if (G.phase === 'playoffs') {
      const s = G.playoffs.rounds[G.playoffs.cur].find(x => !x.done && (x.h === u || x.a === u));
      if (s) { const h = seriesHome(s); return { date: s.next && s.next > G.date ? s.next : G.date, h, a: h === s.h ? s.a : s.h, type: 'po', virtual: true, series: [G.playoffs.cur, G.playoffs.rounds[G.playoffs.cur].indexOf(s)] }; }
    }
    return null;
  }
  function addGame(G, h, a, type, extra) {
    const g = Object.assign({ gid: G.nextGid++, date: G.date, h, a, type, played: false }, extra);
    G.schedule.push(g);
    return g;
  }
  function afterPostseasonGame(G, g) {
    const hw = g.hs > g.as;
    const W = hw ? g.h : g.a, Lz = hw ? g.a : g.h;
    if (g.type === 'playin') {
      const pi = G.playin.conf[g.pi];
      if (g.slot === 'a') { pi.seed7 = W; pi.aLoser = Lz; }
      if (g.slot === 'b') { pi.bWinner = W; pi.out.push(Lz); }
      if (g.slot === 'c') { pi.seed8 = W; pi.out.push(Lz); pi.cDone = true; }
      if (pi.seed7 !== null && pi.bWinner !== undefined && !pi.c) { pi.aDone = true; pi.c = [pi.aLoser, pi.bWinner]; }
      return;
    }
    const [ri, si] = g.series;
    const s = G.playoffs.rounds[ri][si];
    s.games.push(g.gid);
    s.w[W === s.h ? 0 : 1]++;
    // 다음 경기는 이틀 뒤, 결승전 이동일은 사흘 뒤
    const played = s.w[0] + s.w[1];
    s.next = U.addDays(g.date, ri === 3 && played < s.need * 2 - 1 && seriesHome(s) !== seriesHome(s, played - 1) ? 3 : 2);
    if (s.w[0] >= s.need || s.w[1] >= s.need) {
      s.done = true; s.winner = s.w[0] >= s.need ? s.h : s.a;
      const loser = s.winner === s.h ? s.a : s.h;
      L.rec(G, s.winner).po = Math.max(L.rec(G, s.winner).po, ri + 1);
      const rname = roundName(G, ri);
      news(G, `${rname}: ${nm(G, s.winner)} ${Math.max(...s.w)}-${Math.min(...s.w)} ${nm(G, loser)}`, { type: 'po' });
      if (ri < 3) tell(G, 'playoffs', 'ser', { w: s.winner, l: loser, s: `${Math.max(...s.w)}-${Math.min(...s.w)}`, r: ri });
      if (s.winner === G.userTid) msg(G, `${rname} 통과!`, `${U.josa(nm(G, G.userTid), '이/가')} ${U.josa(nm(G, loser), '을/를')} ${Math.max(...s.w)}승 ${Math.min(...s.w)}패로 꺾었습니다.`, { type: 'season' });
      if (loser === G.userTid) msg(G, `${rname} 탈락`, `${nm(G, G.userTid)}의 시즌이 ${nm(G, s.winner)}에게 막혀 끝났습니다(${Math.min(...s.w)}승 ${Math.max(...s.w)}패).`, { type: 'season' });
    }
  }
  function roundName(G, ri) {
    return ['플레이오프 1라운드', '컨퍼런스 준결승', '컨퍼런스 결승', 'NBA 파이널'][ri];
  }
  function advancePostseason(G) {
    if (G.phase === 'playin') {
      const all = ['E', 'W'].every(c => G.playin.conf[c].cDone);
      if (all) {
        for (const c of ['E', 'W']) for (const tid of G.playin.conf[c].out) if (tid === G.userTid) msg(G, '플레이인 탈락', '플레이인 토너먼트에서 탈락했습니다.', { type: 'season' });
        startPlayoffs(G);
      }
      return;
    }
    const po = G.playoffs;
    const round = po.rounds[po.cur];
    if (!round.every(s => s.done)) return;
    if (po.cur === 3) return finishPlayoffs(G, round[0]);
    const next = [];
    // 첫 라운드 대진에 적힌 시드를 쓴다(예전 저장은 순위가 시드로 남아 있을 수 있다)
    const seedOf = tid => { const s = po.rounds[0].find(x => x.h === tid || x.a === tid); return s ? (s.h === tid ? s.hs : s.as) || L.rec(G, tid).seed : L.rec(G, tid).seed; };
    const win = s => s.winner;
    if (po.cur === 0) {
      for (const c of ['E', 'W']) {
        const r = round.filter(s => s.conf === c);
        if (G.season <= 1983) {
          // 1·2번 시드가 기다린다
          const w = r.map(win).sort((a, b) => seedOf(a) - seedOf(b));
          const [b1, b2] = po.byes[c];
          next.push(series(G, b1, w[1], 1, seedOf(w[1]), c, 1), series(G, b2, w[0], 2, seedOf(w[0]), c, 1));
          for (const t of [b1, b2]) L.rec(G, t).po = Math.max(L.rec(G, t).po, 1);
        } else {
          next.push(mk(G, win(r[0]), win(r[1]), c, 1), mk(G, win(r[2]), win(r[3]), c, 1));
        }
      }
    } else if (po.cur === 1) {
      for (const c of ['E', 'W']) { const r = round.filter(s => s.conf === c); next.push(mk(G, win(r[0]), win(r[1]), c, 2)); }
    } else if (po.cur === 2) {
      const [e, w] = [round.find(s => s.conf === 'E'), round.find(s => s.conf === 'W')];
      const a = win(e), b = win(w);
      const ra = L.rec(G, a), rb = L.rec(G, b);
      const aFirst = ra.w / (ra.w + ra.l) >= rb.w / (rb.w + rb.l);
      next.push(series(G, aFirst ? a : b, aFirst ? b : a, 0, 0, 'F', 3));
    }
    const start = U.addDays(G.date, 2);
    next.forEach((x, i) => { x.next = U.addDays(start, next.length > 1 ? i % 2 : 1); });
    po.rounds.push(next); po.cur++;
    function mk(G2, x, y, c, r) { const [h, a] = seedOf(x) <= seedOf(y) ? [x, y] : [y, x]; return series(G2, h, a, seedOf(h), seedOf(a), c, r); }
  }

  function finishPlayoffs(G, fin) {
    const y = G.season;
    const champ = fin.winner, runner = fin.winner === fin.h ? fin.a : fin.h;
    G.playoffs.champ = champ;
    L.rec(G, champ).po = 4;
    // 파이널 MVP: 우승팀 파이널 경기 평점
    const tally = {};
    for (const gid of fin.games) {
      const gm = G.games[gid]; if (!gm) continue;
      const side = gm.res.teams.find(t => t.tid === champ);
      for (const s of side.players) { if (!s.min) continue; tally[s.pid] = (tally[s.pid] || 0) + (s.rat || 0) * 2 + s.pts * 0.3; }
    }
    const fmvp = +Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];
    const h = G.history[y] = G.history[y] || {};
    Object.assign(h, { champ, runner, fmvp, champName: nm(G, champ), runnerName: nm(G, runner), score: `${Math.max(...fin.w)}-${Math.min(...fin.w)}` });
    if (fmvp && G.players[fmvp]) G.players[fmvp].awards.push({ s: y, k: 'FMVP' });
    for (const p of L.roster(G, champ)) p.awards.push({ s: y, k: 'CH' });
    news(G, `${nm(G, champ)}, ${U.seasonLabel(y)} NBA 챔피언! (${h.score}, 파이널 MVP ${fmvp ? G.players[fmvp].name : '-'})`, { type: 'champ' });
    if (champ === G.userTid) msg(G, 'NBA 챔피언!', `축하합니다! ${U.josa(nm(G, champ), '이/가')} ${U.josa(nm(G, runner), '을/를')} ${h.score}로 꺾고 <b>NBA 우승</b>을 차지했습니다.<br>파이널 MVP: ${fmvp ? G.players[fmvp].name : '-'}`, { type: 'champ' });
    tell(G, 'playoffs', 'champ', { w: champ, l: runner, s: h.score, fmvp });
    endSeason(G);
  }

  // ---------- 시상 ----------
  function seasonLine(p, y, po = 0) {
    const ls = p.stats.filter(l => l.s === y && l.po === po);
    if (!ls.length) return null;
    const t = { gp: 0, gs: 0, min: 0, rat: 0 }; for (const k of KEYS) t[k] = 0;
    for (const l of ls) { t.gp += l.gp; t.gs += l.gs; t.min += l.min; t.rat += l.rat; for (const k of KEYS) t[k] += l[k]; }
    t.tid = ls[ls.length - 1].tid;
    return t;
  }
  // 지난 시즌까지의 최고 능력. 게임을 시작하기 전 시즌은 실제 기록에서 가져온다(복귀한 스타가 기량발전상을 받지 않게 '최고'와 견준다)
  const bestBefore = (G, p, y) => {
    let m = 0;
    for (const k in p.ovrHist || {}) if (+k < y) m = Math.max(m, p.ovrHist[k]);
    if (p.rid) for (const z of L.snapsOf(p.rid)) if (z[0] < G.startYear) { const x = L.decodeSnap(z); m = Math.max(m, HM.Ratings.ovr(x.a, x.t)); }
    return m;
  };
  // 수상 후보를 점수 순으로 세운다. prog: 시즌이 지난 비율(0~1) — 시즌 중에는 규정 경기 수를 그만큼 줄여 같은 잣대로 본다
  function awardRace(G, prog = 1) {
    const y = G.season, need = n => prog >= 1 ? n : Math.max(3, Math.floor(n * prog)), cands = [];
    const rule = y >= 2024 ? 65 : 82 * 0.7; // 2023-24부터 65경기 규정
    for (const p of Object.values(G.players)) {
      const s = seasonLine(p, y); if (!s || s.gp < need(20)) continue;
      const tid = p.tid >= 0 ? p.tid : s.tid;
      const rec = L.rec(G, tid); const wp = rec.w / Math.max(1, rec.w + rec.l);
      const pg = k => s[k] / s.gp;
      const mvp = (s.rat / s.gp) * 9 + p.ovr * 0.55 + wp * 28 + pg('pts') * 0.45 + (pg('ast') + pg('orb') + pg('drb')) * 0.15;
      cands.push({ p, s, tid, wp, pg, mvp, mpg: s.min / s.gp, gpOk: s.gp >= need(rule) });
    }
    const rank = (arr, f) => arr.map(c => ({ c, v: f(c) })).sort((a, b) => b.v - a.v).map(x => Object.assign({ v: x.v }, x.c));
    const elig = cands.filter(c => c.gpOk && c.mpg >= 20);
    return {
      rule, elig, cands,
      mvp: rank(elig, c => c.mvp),
      dpoy: rank(elig.filter(c => c.mpg >= 26), c => Math.max(c.p.a.idef, c.p.a.pdef) * 0.12 + c.pg('blk') * 1.8 + c.pg('stl') * 1.4 + c.pg('drb') * 0.25 + c.p.d * 1.4 + c.wp * 5 + Math.min(36, c.mpg) * 0.35),
      roy: rank(cands.filter(c => c.p.yearsPro === 0 && c.s.gp >= need(40)), c => c.pg('pts') + c.pg('orb') + c.pg('drb') + c.pg('ast') * 1.2 + c.p.ovr * 0.25),
      smoy: rank(cands.filter(c => c.s.gs < c.s.gp * 0.35 && c.s.gp >= need(50)), c => c.pg('pts') + (c.pg('orb') + c.pg('drb') + c.pg('ast')) * 0.5 + c.p.ovr * 0.15),
      mip: rank(cands.filter(c => c.s.gp >= need(y >= 2024 ? 65 : 50) && c.p.yearsPro >= 1 && (c.before = bestBefore(G, c.p, y))), c => (c.p.ovr - c.before) * 1.5 + c.pg('pts') * 0.15),
    };
  }
  // 올-NBA 세 팀: 2022-23까지는 가드 2·포워드 2·센터 1, 2023-24부터는 포지션 없이
  function allNbaTeams(G, race) {
    const pool = race.mvp.slice(0, 40), teams = [[], [], []], used = new Set();
    if (G.season < 2024) {
      const slot = c => (c.p.pos === 'PG' || c.p.pos === 'SG') ? 'G' : c.p.pos === 'C' ? 'C' : 'F';
      for (let t = 0; t < 3; t++) {
        const need = { G: 2, F: 2, C: 1 };
        for (const c of pool) { if (used.has(c.p.pid)) continue; const s = slot(c); if (need[s] > 0) { need[s]--; teams[t].push(c); used.add(c.p.pid); } }
      }
    } else pool.slice(0, 15).forEach((c, i) => teams[Math.floor(i / 5)].push(c));
    return teams;
  }
  function regularAwards(G) {
    const y = G.season, race = awardRace(G), aw = {};
    for (const k of ['mvp', 'dpoy', 'roy', 'smoy', 'mip']) aw[k] = race[k][0];
    const dlist = race.dpoy.slice(0, 10), teams = allNbaTeams(G, race);
    const h = G.history[y] = G.history[y] || {};
    const id = c => c ? c.p.pid : null;
    h.awards = { mvp: id(aw.mvp), dpoy: id(aw.dpoy), roy: id(aw.roy), smoy: id(aw.smoy), mip: id(aw.mip), allNba: teams.map(t => t.map(c => c.p.pid)), allDef: [dlist.slice(0, 5).map(id), dlist.slice(5, 10).map(id)] };
    // 올해의 감독: 시즌 전 전력 평가보다 얼마나 더 이겼나
    const coy = coachOfYear(G);
    if (coy) {
      h.awards.coy = coy.tid;
      if (coy.tid === G.userTid) { (G.manager.awards = G.manager.awards || []).push({ s: y, k: 'COY' }); G.board.conf = U.clamp(G.board.conf + 4, 0, 100); }
    }
    const give = (c, k) => { if (c) c.p.awards.push({ s: y, k }); };
    give(aw.mvp, 'MVP'); give(aw.dpoy, 'DPOY'); give(aw.roy, 'ROY'); give(aw.smoy, '6MOY'); give(aw.mip, 'MIP');
    teams.forEach((t, i) => t.forEach(c => give(c, 'ANBA' + (i + 1))));
    dlist.forEach((c, i) => give(c, i < 5 ? 'ADEF1' : 'ADEF2'));
    const line = (label, c) => c ? `<li>${label}: <b>${c.p.name}</b> (${nm(G, c.tid)}) — ${U.fix(c.pg('pts'))}점 ${U.fix(c.pg('orb') + c.pg('drb'))}리바운드 ${U.fix(c.pg('ast'))}어시스트</li>` : '';
    msg(G, `${U.seasonLabel(y)} 정규시즌 시상`, `<ul>${line('MVP', aw.mvp)}${line('올해의 수비수', aw.dpoy)}${line('신인왕', aw.roy)}${line('식스맨', aw.smoy)}${line('기량발전상', aw.mip)}${coy ? `<li>올해의 감독: <b>${coy.tid === G.userTid ? U.esc(coachName(G)) : nm(G, coy.tid) + ' 감독'}</b> (${coy.w}승 ${coy.l}패)</li>` : ''}</ul>`, { type: 'award' });
    if (aw.mvp) news(G, `MVP: ${aw.mvp.p.name}(${nm(G, aw.mvp.tid)})`, { type: 'award' });
    tell(G, 'awards', aw, teams, coy ? coy.tid : null);
  }

  function coachRace(G) {
    const list = G.teams.filter(t => !(t.since > G.season)).map(t => {
      const r = L.rec(G, t.tid); const wp = r.w / Math.max(1, r.w + r.l);
      const exp = t.preRank ? 0.76 - 0.52 * (t.preRank - 1) / Math.max(1, G.teams.length - 1) : 0.5;
      return { tid: t.tid, w: r.w, l: r.l, s: (wp - exp) * 1.1 + wp * 0.45 + (r.seed === 1 ? 0.03 : 0) };
    });
    return list.sort((a, b) => b.s - a.s);
  }
  const coachOfYear = G => coachRace(G)[0] || null;

  // ---------- 로터리·드래프트 ----------
  // 시대별 방식: 동전 던지기(~1984) → 균등 추첨(1985~89) → 가중 추첨(1990~2018) → 확률 평탄화(2019~26) → 3-2-1 방식(2027~)

  // 추첨 대상과 공 수. 플레이인이 끝나기 전에는 지금 순위로 가정한다(8번 시드가 7·8번전에서 진다고 본다)
  function lotteryField(G) {
    const y = G.season, all = standings(G).map(x => x.t.tid).reverse(), v321 = y >= 2027, balls = {}; // 나쁜 팀부터
    let inPO;
    if (v321) {
      for (const c of ['E', 'W']) {
        const pi = G.playin && G.playin.conf[c], sd = G.playin ? G.seeds[c] : standings(G, c).map(x => x.t.tid);
        for (const t of sd.slice(10)) balls[t] = 3;
        for (const t of pi ? pi.b : sd.slice(8, 10)) balls[t] = 2;
        balls[pi && pi.aLoser !== undefined && pi.aLoser !== null ? pi.aLoser : sd[7]] = 1;
      }
      all.filter(t => balls[t] === 3).slice(0, 3).forEach(t => { balls[t] = 2; }); // 성적이 가장 나쁜 세 팀은 하나를 잃는다
    } else {
      const n = y <= 1983 ? 6 : 8, over = G.phase !== 'regular' && G.phase !== 'preseason', now = c => standings(G, c).slice(0, n).map(x => x.t.tid);
      const pot = over ? playoffTeams(G) : { E: now('E'), W: now('W') };
      inPO = new Set(['E', 'W'].flatMap(c => pot[c].map((t, i) => t === undefined || t === null ? G.seeds[c][i] : t)));
    }
    const lotto = all.filter(t => v321 ? balls[t] : !inPO.has(t));
    return { y, all, v321, balls: v321 ? balls : null, lotto, rest: all.filter(t => !lotto.includes(t)) };
  }
  // 한 번 뽑기: 지명 순서와 방식 이름
  function drawOrder(G, f) {
    const { y, v321, balls, lotto } = f;
    let order = lotto.slice(), info = '';
    if (y <= 1984) {
      // 각 컨퍼런스 꼴찌끼리 동전 던지기
      const worstE = lotto.find(t => T(G, t).conf === 'E'), worstW = lotto.find(t => T(G, t).conf === 'W');
      if (worstE !== undefined && worstW !== undefined) {
        const first = Math.random() < 0.5 ? worstE : worstW, second = first === worstE ? worstW : worstE;
        order = [first, second].concat(lotto.filter(t => t !== first && t !== second));
        info = '동전 던지기(각 컨퍼런스 최하위 팀)';
      }
    } else if (v321) {
      info = '3-2-1 방식(16팀 추첨, 최하위 세 팀은 공 2개·12순위 보장)';
      const worst = lotto.slice(0, 3), remain = lotto.slice(), drawn = [];
      for (let k = 1; remain.length; k++) {
        const low = remain.filter(t => worst.includes(t));
        const cand = k <= 12 && low.length >= 12 - k + 1 ? low : remain; // 최하위 세 팀은 12순위 밖으로 밀리지 않는다
        const t = U.wpick(cand, cand.map(x => balls[x]));
        drawn.push(t); remain.splice(remain.indexOf(t), 1);
      }
      // 연속 상위 지명 제한: 걸린 팀은 받을 수 있는 첫 순위까지 밀리고, 뒤 팀이 한 칸씩 올라온다
      const no = f.limits || (f.limits = lastTops(G));
      order = [];
      while (drawn.length) {
        const k = order.length + 1, i = drawn.findIndex(t => !(k === 1 && no.first.includes(t)) && !(k <= 5 && no.top5.includes(t)));
        order.push(drawn.splice(Math.max(0, i), 1)[0]);
      }
    } else {
      const n = lotto.length;
      let w, draws;
      if (y <= 1989) { w = lotto.map(() => 1); draws = y <= 1986 ? n : 3; info = '균등 확률 추첨'; }
      else if (y <= 1993) { w = lotto.map((_, i) => Math.max(1, n - i)); draws = 3; info = '가중 확률 추첨(최하위 팀이 가장 많은 공)'; }
      else if (y <= 2018) { const base = [250, 199, 156, 119, 88, 63, 43, 28, 17, 11, 8, 7, 6, 5]; w = lotto.map((_, i) => base[Math.min(i, 13)]); draws = 3; info = '가중 확률 추첨(상위 3순위)'; }
      else { const base = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5]; w = lotto.map((_, i) => base[Math.min(i, 13)]); draws = 4; info = '가중 확률 추첨(상위 4순위)'; }
      const winners = [];
      const remain = lotto.slice(), rw = w.slice();
      for (let k = 0; k < Math.min(draws, n); k++) {
        const pick = U.wpick(remain.map((_, i) => i), rw);
        winners.push(remain[pick]); remain.splice(pick, 1); rw.splice(pick, 1);
      }
      order = winners.concat(lotto.filter(t => !winners.includes(t)));
    }
    return { order, info };
  }
  // 추첨 전망: 같은 뽑기를 여러 번 해 보고 1순위·상위 지명 확률과 평균 순위를 낸다
  function lotteryOdds(G, n = 3000, dist = null) {
    const f = lotteryField(G), top = f.y >= 2027 ? 5 : f.y >= 2019 ? 4 : 3, acc = {};
    let info = '';
    for (const t of f.lotto) acc[t] = { tid: t, first: 0, top: 0, sum: 0, balls: f.balls ? f.balls[t] : null };
    for (let i = 0; i < n; i++) { const r = drawOrder(G, f); info = r.info; if (dist) r.order.forEach((t, k) => { (dist[t] = dist[t] || Array(r.order.length).fill(0))[k]++; }); r.order.forEach((t, k) => { const a = acc[t]; if (!k) a.first++; if (k < top) a.top++; a.sum += k + 1; }); }
    return { info, top, limits: f.limits || null, rows: f.lotto.map(t => { const a = acc[t]; return { tid: t, balls: a.balls, first: a.first / n, top: a.top / n, avg: a.sum / n }; }) };
  }
  function doLottery(G) {
    const y = G.season, f = lotteryField(G), { all, v321, balls, lotto, rest } = f, odds = {};
    for (const r of lotteryOdds(G, 2000).rows) odds[r.tid] = Math.round(r.first * 1000) / 10;
    const { order, info } = drawOrder(G, f);
    (G.lotHist = G.lotHist || {})[y] = order.slice(0, 5);
    const full = order.concat(rest);
    // 3-2-1 방식의 2라운드는 추첨 순서를 뒤집어 시작한다
    const r2 = v321 ? order.slice().reverse().concat(rest) : all.slice();
    G.lottery = { order: full, info, pre: lotto, balls, odds };
    for (const k of G.picks) if (k.season === y) {
      k.slot = (k.round === 1 ? full : r2).indexOf(k.orig) + 1;
    }
    const userSlots = G.picks.filter(k => k.season === y && k.tid === G.userTid).sort((a, b) => a.round - b.round || a.slot - b.slot);
    news(G, `${y} 드래프트 로터리: 1순위 ${nm(G, full[0])}`, { type: 'draft' });
    tell(G, 'lottery');
    msg(G, `${y} 드래프트 로터리 결과`, `방식: ${info}<br>1순위 지명권: <b>${nm(G, full[0])}</b><br>2순위: ${nm(G, full[1])}<br>3순위: ${nm(G, full[2])}` +
      (userSlots.length ? `<br><br>우리 구단 지명권: ${userSlots.map(k => `${k.round}라운드 ${k.slot}순위${k.orig !== G.userTid ? `(${nm(G, k.orig)} 원 지명권)` : ''}`).join(', ')}` : '<br><br>우리 구단은 올해 지명권이 없습니다.'), { type: 'draft' });
  }

  // 연속 상위 지명 제한에 걸리는 팀: 지난해 1순위, 최근 두 해 연속 5순위 안
  function lastTops(G) {
    const y = G.season, h = G.lotHist || {}, real = (D().now && D().now.lotHist) || {};
    const get = yr => h[yr] || (real[yr] || []).map(ab => (G.teams.find(t => t.abbr === ab) || {}).tid);
    const a = get(y - 1), b = get(y - 2);
    return { first: a.slice(0, 1), top5: a.slice(0, 5).filter(t => b.slice(0, 5).includes(t)) };
  }

  function startDraft(G) {
    const y = G.season;
    let picks = G.picks.filter(k => k.season === y).sort((a, b) => a.round - b.round || a.slot - b.slot);
    // 드래프트 우선권: 우리 지명을 라운드 맨 앞으로(1라운드 지명권이 없으면 하나 받는다)
    const pr = autoSet(G).draftFirst;
    let prNote = '';
    if (pr && pr !== 'off') {
      const rounds = pr === 'all' ? [1, 2] : [1];
      for (const rd of rounds) {
        if (!picks.some(k => k.round === rd && k.tid === G.userTid)) {
          const bonus = { id: `${y}-${rd}-bonus`, season: y, round: rd, orig: G.userTid, tid: G.userTid, slot: 0, bonus: true };
          G.picks.push(bonus); picks.push(bonus);
        }
      }
      const out = [];
      for (const rd of [1, 2]) {
        const r = picks.filter(k => k.round === rd);
        const mine = rounds.includes(rd) ? r.filter(k => k.tid === G.userTid) : [];
        out.push(...mine, ...r.filter(k => !mine.includes(k)));
      }
      picks = out;
      prNote = `<br><br><b>드래프트 우선권</b>: 우리 팀이 ${pr === 'all' ? '각 라운드' : '1라운드'} 맨 먼저 지명합니다(설정에서 바꿀 수 있습니다).`;
    }
    G.draft = { year: y, order: picks.map(k => k.id), idx: 0, results: [] };
    G.phase = 'draft'; G.date = G.date < G.cal.draft ? G.cal.draft : U.addDays(G.date, 1);
    // 이제부터 연봉은 다음 시즌 기준으로 센다
    for (const p of Object.values(G.players)) if (p.contract) F.sync(p.contract, y + 1);
    for (const x of G.dead || []) F.sync(x, y + 1);
    AI.setStrategies(G);
    F.setBudget(G, y + 1, expLevel(G).lv);
    msg(G, `${U.seasonLabel(y + 1)} 시즌 예산`, `이사회가 다음 시즌 예산을 정했습니다.<br><br>${budgetTxt(G)}<br><br>연봉 예산과 트레이드 현금은 <a class="lnk" href="#/finance/money">자금·예산</a> 화면에서 서로 옮기거나 늘려 달라고 요청할 수 있습니다.`, { type: 'board' });
    marketNews(G);
    tell(G, 'draftDay');
    msg(G, `${y} NBA 드래프트`, '드래프트 날입니다. <b>드래프트</b> 화면에서 우리 차례에 선수를 지명하세요. 유망주 목록과 스카우팅 평가를 참고하세요.' + prNote, { type: 'draft' });
  }
  function draftPlayer(G, pid) {
    const dr = G.draft;
    const pk = G.picks.find(k => k.id === dr.order[dr.idx]);
    const p = G.players[pid];
    const y = dr.year;
    const overall = dr.idx + 1;
    p.tid = pk.tid;
    p.draft = { year: y, round: pk.round, pick: overall, abbr: T(G, pk.tid).abbr, tid: pk.tid };
    p.contract = pk.round === 1 ? F.rookieDeal(Math.min(30, overall), y + 1) : F.secondDeal(overall, y + 1);
    p.yearsPro = 0; p.morale = 70;
    pk.used = true; // 쓴 지명권은 더 거래할 수 없다
    dr.results.push({ pick: overall, round: pk.round, tid: pk.tid, pid, real: p.prospect?.realPick || null });
    if (pk.tid === G.userTid) msg(G, `드래프트: ${p.name} 지명`, `${pk.round}라운드 ${dr.order.slice(0, dr.idx + 1).filter(id => (G.picks.find(k => k.id === id) || {}).round === pk.round).length}순위(전체 ${overall}순위)${pk.bonus ? ' · 우선권 보너스 지명' : ''}로 <b>${p.name}</b>(${p.pos}, ${P.age(p, y + 1)}세)를 지명했습니다.${p.prospect?.realPick ? `<br><small>실제 역사에서는 ${p.prospect.realPick}순위 지명</small>` : ''}`, { type: 'draft', pid });
    if (pk.tid === G.userTid) F.coverBudget(G);
    if (overall <= 3) news(G, `${y} 드래프트 ${overall}순위: ${p.name} → ${nm(G, pk.tid)}`, { type: 'draft' });
    tell(G, 'drafted', dr.results[dr.results.length - 1]);
    dr.idx++;
  }
  // 사용자 차례까지(또는 끝까지) AI가 지명
  function draftUntilUser(G) {
    const dr = G.draft;
    while (dr.idx < dr.order.length) {
      const pk = G.picks.find(k => k.id === dr.order[dr.idx]);
      if (pk.tid === G.userTid) return 'user';
      const pool = L.prospects(G);
      if (!pool.length) { dr.idx++; continue; }
      draftPlayer(G, AI.aiDraftPick(G, pk.tid, pool).pid);
    }
    return 'done';
  }
  function finishDraft(G) {
    const y = G.season;
    for (const p of L.prospects(G)) { p.tid = -1; p.contract = null; p.undrafted = y; delete p.prospect; }
    for (const p of Object.values(G.players)) if (p.draft && p.draft.year === y) delete p.prospect;
    G.picks = G.picks.filter(k => k.season > y);
    for (const t of G.teams) L.addPicks(G, t, y + 4);
    G.phase = 'resign'; G.date = G.date < G.cal.resign ? G.cal.resign : U.addDays(G.date, 1); heal(G);
    optionNews(G, AI.decideOptions(G));
    scanFA(G);
    const exp = L.roster(G, G.userTid).filter(p => p.contract && p.contract.exp <= y);
    msg(G, '재계약 기간', exp.length ? `계약이 끝나는 선수가 ${exp.length}명 있습니다: ${exp.map(p => p.name).join(', ')}.<br><b>재정·계약</b> 화면에서 재계약 여부를 정하세요. 다음 단계로 넘어가면 재계약하지 않은 선수는 자유계약 시장에 나갑니다.` : '올해 계약이 끝나는 선수가 없습니다.', { type: 'contract' });
  }

  // 옵션 결과 알림: 우리 선수는 편지로, 이름난 선수는 뉴스로
  function optionNews(G, list) {
    const y = G.season + 1, mine = list.filter(x => x.tid === G.userTid), wait = L.roster(G, G.userTid).filter(p => F.optAt(p.contract, y) === 'T');
    const li = x => `<li><a class="lnk" href="#/player/${x.p.pid}">${U.esc(x.p.name)}</a> — ${x.by === 'P' ? (x.stay ? `선수 옵션을 써서 남습니다(${U.money(F.salAt(x.p.contract, y))})` : '<b class="warntx">선수 옵션을 거절하고 시장에 나옵니다</b>') : x.stay ? '구단 옵션을 행사했습니다' : '구단 옵션을 포기했습니다'}</li>`;
    if (mine.length || wait.length) msg(G, '계약 옵션', `${mine.length ? `<ul>${mine.map(li).join('')}</ul>` : ''}${wait.length ? `구단 옵션을 정할 선수가 <b>${wait.length}명</b> 있습니다: ${wait.map(p => `<a class="lnk" href="#/player/${p.pid}">${U.esc(p.name)}</a>(${U.money(F.salAt(p.contract, y))})`).join(', ')}.<br><b>재정·계약</b> 화면에서 행사하거나 포기하세요. 그냥 넘어가면 모두 행사합니다.` : ''}`, { type: 'contract' });
    const out = list.filter(x => !x.stay && x.by === 'P' && x.p.ovr >= 79).sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 8);
    if (out.length) news(G, `선수 옵션을 거절하고 FA로: ${out.map(x => x.p.name).join(', ')}`, { type: 'fa' });
  }

  // 코치에게 맡긴 드래프트: 남은 지명을 모두 끝낸다
  function autoDraftAll(G) {
    while (draftUntilUser(G) === 'user') {
      const pool = L.prospects(G);
      if (!pool.length) { G.draft.idx++; continue; }
      draftPlayer(G, AI.aiDraftPick(G, G.userTid, pool).pid);
    }
    finishDraft(G);
  }
  // 코치에게 맡긴 재계약
  function autoResignUser(G) {
    optionNews(G, AI.decideOptions(G, true));
    const { kept, left } = AI.resignTeam(G, G.teams[G.userTid]);
    if (kept.length || left.length) msg(G, '코치진 재계약 결과', (kept.length ? `재계약: ${kept.map(p => `<b>${p.name}</b>(${U.money(p.contract.amt)}×${p.contract.exp - G.season}년)`).join(', ')}<br>` : '') + (left.length ? `떠난 선수: ${left.map(p => p.name).join(', ')}` : ''), { type: 'contract' });
  }

  // ---------- 시즌 마무리 ----------
  function endSeason(G) {
    const y = G.season;
    const t = T(G, G.userTid);
    const r = L.rec(G, G.userTid);
    // 이사회 평가
    const lv = G.board.exp?.lv || 3;
    const wp = r.w / Math.max(1, r.w + r.l);
    const ach = r.po >= 4 ? 6 : r.po >= 3 ? 5 : r.po >= 2 ? 4 : r.po >= 0 ? 3 : wp >= 0.5 ? 2 : wp >= 0.24 ? 1 : 0;
    let delta = ach >= lv ? 6 + (ach - lv) * 8 : -(lv - ach) * 11;
    if (r.po >= 4) delta = Math.max(delta, 25);
    if (lv === 1 && wp >= 0.3) delta = Math.max(delta, 2);
    const books = G.teams.map(tm => F.ledger(G, tm.tid, y)), mine = books[G.userTid], bud = t.budget && t.budget.y === y ? t.budget : null;
    if (mine.tax > 0 && ach < lv) delta -= 4;
    if (bud && bud.extra && ach < lv) delta -= 4; // 예산을 더 받아 가고도 목표를 못 이뤘다
    G.board.conf = U.clamp(G.board.conf + delta, 0, 100);
    // 재정: 이익의 일부는 구단 자금으로 쌓이고, 손실은 그대로 빠진다
    for (const tm of G.teams) {
      const rr = L.rec(G, tm.tid), bk = books[tm.tid], cap = F.cap(y);
      rr.rev = bk.rev; rr.expense = bk.exp; rr.fin = bk;
      if (bk.tax > 0) tm.taxY = (tm.taxY || []).filter(k => k > y - 6 && k !== y).concat(y);
      tm.cash = Math.round(U.clamp((tm.cash || 0) + (bk.net > 0 ? bk.net * 0.15 : bk.net), -cap, cap * 0.6));
      tm.hype = U.clamp(tm.hype * 0.6 + (rr.w / Math.max(1, rr.w + rr.l)) * 0.4 + (rr.po >= 2 ? 0.05 : 0), 0.05, 0.98);
    }
    const h = G.history[y] = G.history[y] || {};
    h.user = { tid: G.userTid, w: r.w, l: r.l, po: r.po, conf: Math.round(G.board.conf), exp: lv };
    h.standings = G.teams.map(tm => { const rr = L.rec(G, tm.tid); return [tm.tid, rr.w, rr.l, rr.po, tm.ko, tm.abbr]; });
    const poTxt = ['플레이오프 진출 실패', '플레이오프 1라운드 탈락', '컨퍼런스 준결승 탈락', '컨퍼런스 결승 탈락', '파이널 준우승', 'NBA 우승'][r.po + 1];
    msg(G, `${U.seasonLabel(y)} 시즌 평가`,
      `성적: <b>${r.w}승 ${r.l}패</b>, ${poTxt}<br>목표: ${G.board.exp?.txt || '-'}<br>이사회 평가: ${delta >= 0 ? '만족' : '불만'} (${delta >= 0 ? '+' : ''}${delta}) → 신뢰도 <b>${Math.round(G.board.conf)}</b>/100` +
      `<br><br><b>재정 결산</b><br>수입 ${U.money(mine.rev)} · 지출 ${U.money(mine.exp)} → ${mine.net >= 0 ? `<b class="goodtx">${U.money(mine.net)} 흑자</b>` : `<b class="badtx">${U.money(-mine.net)} 적자</b>`}` +
      (mine.tax ? `<br>사치세 납부 <b>${U.money(mine.tax)}</b>` : mine.taxShare ? `<br>사치세 분배금 <b>${U.money(mine.taxShare)}</b>을 받았습니다(낸 팀 ${mine.payers}곳).` : ''), { type: 'board' });
    if (G.board.conf <= 12) {
      G.fired = { season: y, team: G.userTid };
      msg(G, '해임 통보', `이사회는 더 이상 감독님을 신뢰하지 않습니다. ${nm(G, G.userTid)} 감독직에서 해임되었습니다.`, { type: 'board' });
    } else if (G.board.conf <= 30) {
      msg(G, '이사회 경고', '이사회의 신뢰가 바닥에 가깝습니다. 다음 시즌에도 기대에 못 미치면 자리를 지키기 어려울 것입니다.', { type: 'board' });
    }
    // 은퇴
    const retired = Prog.retirements(G);
    const gone = retired.filter(p => p.lastTid === G.userTid && p.leftNow);
    for (const p of retired) delete p.leftNow;
    if (G.mode === 'rank') HM.Rank.endSeason(G);
    if (retired.length) tell(G, 'retired', retired);
    if (gone.length) msg(G, `은퇴: ${gone.map(p => p.name).join(', ')}`, `우리 팀의 ${gone.map(p => `<a class="lnk" href="#/player/${p.pid}">${U.esc(p.name)}</a>(${P.age(p, y)}세)`).join(', ')} 선수가 유니폼을 벗기로 했습니다. 남은 계약은 정리됩니다.`, { type: 'contract', pids: gone.map(p => p.pid) });
    if (retired.length) news(G, `은퇴: ${retired.filter(p => p.ovr >= 78 || p.hof).slice(0, 8).map(p => p.name).join(', ') || retired.slice(0, 5).map(p => p.name).join(', ')} 등 ${retired.length}명`, { type: 'retire' });
    if (HM.Events) HM.Events.runExpansion(G); // 다음 시즌에 새 구단이 들어오면 확장 드래프트
    startDraft(G);
  }

  // 재계약 단계를 넘긴다(사용자가 처리하지 않은 만료 선수는 시장으로)
  function endResign(G) {
    const y = G.season;
    for (const p of L.roster(G, G.userTid)) {
      if (F.optAt(p.contract, y + 1) === 'T') AI.takeOption(p, y + 1); // 정하지 않은 구단 옵션은 행사한 것으로
      if (p.contract && p.contract.exp <= y) { p.lastTid = G.userTid; p.tid = -1; p.contract = null; }
    }
    const keep = Object.values(G.players).filter(p => p.tid >= 0 && p.tid !== G.userTid && p.ovr >= 84 && p.contract && p.contract.exp <= y);
    const left = AI.aiResign(G);
    for (const p of keep) if (p.tid >= 0 && p.contract && p.contract.exp > y) tell(G, 'sign', { t: G.teams[p.tid], p, amt: p.contract.amt, stay: true });
    for (const t of G.teams) if (t.tid !== G.userTid) AI.trimRoster(G, t.tid, 15);
    const big = left.filter(p => p.ovr >= 82).slice(0, 8);
    if (big.length) news(G, `FA 시장 주요 선수: ${big.map(p => p.name).join(', ')}`, { type: 'fa' });
    G.phase = 'fa'; G.date = G.date < G.cal.fa ? G.cal.fa : U.addDays(G.date, 1); heal(G);
    const added = Prog.injectEntrants(G, y + 1);
    for (const p of added) if (p.tid >= 0) news(G, `${p.name}, ${nm(G, p.tid)} 합류`, { type: 'fa' });
    scanFA(G);
    msg(G, '자유계약 시장 개장', `자유계약 시장이 열렸습니다. <b>자유계약</b> 화면에서 선수에게 계약을 제안하세요.<br>샐러리캡(${U.seasonLabel(y + 1)}): ${U.money(F.cap(y + 1))}, 우리 팀 다음 시즌 연봉 총액: ${U.money(F.payroll(G, G.userTid, y + 1))}`, { type: 'contract' });
  }

  function newSeason(G) {
    G.logs = {}; G.logsSeason = G.season + 1;
    G.season++;
    const y = G.season;
    if (HM.Dyn) HM.Dyn.baseline(G); // 지난 시즌 끝 능력치(화살표 비교용)
    Prog.developAll(G);
    Prog.normalize(G);
    for (const p of Object.values(G.players)) {
      if (p.tid >= -1) { p.morale = U.clamp((p.morale ?? 60) * 0.5 + 32, 20, 90); }
      delete p.ld;
    }
    setupSeason(G, false);
    if (G.mode === 'rank') HM.Rank.newSeason(G);
    tell(G, 'opening');
    const u = L.roster(G, G.userTid);
    msg(G, `${U.seasonLabel(y)} 시즌 프리시즌`, `새 시즌이 시작됩니다. 선수들의 능력치가 바뀌었습니다(${G.settings.prog === 'real' ? '실제 커리어 흐름 반영' : '무작위 성장'}).<br>현재 로스터 ${u.length}명. 개막 전까지 로스터를 15명 이하로 맞추세요.`, { type: 'season' });
  }

  // ---------- 하루 진행 ----------
  function userGameToday(G) {
    if (!['regular', 'playin', 'playoffs'].includes(G.phase)) return null;
    if (G.phase !== 'regular') todayPostseasonGames(G);
    return G.schedule.find(g => g.date === G.date && !g.played && (g.h === G.userTid || g.a === G.userTid)) || null;
  }

  // 오늘 경기를 모두 치르고 하루를 넘긴다. userResult: 사용자가 생중계로 치른 결과
  function day(G, userResult, opts = {}) {
    if (!G.healAt) G.healAt = G.phase === 'fa' ? G.cal.fa : G.date;
    const from = G.date, r = dayInner(G, userResult, opts);
    heal(G);
    if (G.date !== from && !G.fired) { if (G.mode === 'rank') HM.Rank.daily(G); tell(G, 'daily'); }
    if (r !== 'wait' && r !== 'roster') scanFA(G);
    return r;
  }
  function dayInner(G, userResult, opts = {}) {
    if (G.fired) return 'fired';
    const ph = G.phase;
    if (ph === 'preseason') {
      const nd = U.addDays(G.date, 1);
      if (nd >= G.cal.open) {
        // 개막: 사용자 로스터 확인
        const n = L.roster(G, G.userTid).length;
        if (n > 15 && opts.autoRoster) {
          const cut = AI.trimRoster(G, G.userTid, 15);
          msg(G, '로스터 정리', `개막 로스터를 15명으로 맞추느라 코치진이 ${cut.map(p => p.name).join(', ')} 선수를 방출했습니다.`, { type: 'contract' });
        } else if (n > 15) return 'roster';
        if (n < 12) { const add = AI.fillRoster(G, G.userTid, 12); msg(G, '로스터 보충', `로스터가 12명보다 적어 최저 연봉으로 ${add.map(p => p.name).join(', ')} 선수와 계약했습니다.`, { type: 'contract' }); }
        G.phase = 'regular'; G.date = G.cal.open;
        L.computeLgAdj(G);
        msg(G, '정규시즌 개막', `${U.seasonLabel(G.season)} 정규시즌이 개막했습니다. 82경기 대장정의 시작입니다.`, { type: 'season' });
        return 'phase';
      }
      G.date = nd;
      if (Math.random() < 0.05) AI.faDay(G, 0.5);
      if (G.mode === 'rank') rankMarket(G);
      return 'day';
    }
    if (ph === 'regular' || ph === 'playin' || ph === 'playoffs') {
      if (ph !== 'regular') todayPostseasonGames(G);
      const today = G.schedule.filter(g => g.date === G.date && !g.played);
      for (const g of today) {
        if (userResult && (g.h === G.userTid || g.a === G.userTid)) { record(G, g, userResult); }
        else playGameQuick(G, g);
        if (g.type === 'po' || g.type === 'playin') afterPostseasonGame(G, g);
      }
      if (ph === 'regular' && HM.Events) HM.Events.cupAfterDay(G);
      dailyUpdates(G);
      if (ph === 'regular') {
        const nxt = G.schedule.find(g => !g.played);
        if (!nxt) { G.date = U.addDays(G.date, 2); startPostseason(G); return 'phase'; }
        G.date = U.addDays(G.date, 1);
        // 다음 경기일까지 빈 날을 건너뛴다(올스타 휴식기 등). 빈 날에도 하루치 일(부상 회복·행사)은 한 번씩 한다
        while (G.date < nxt.date) { dailyUpdates(G); G.date = U.addDays(G.date, 1); }
        return 'day';
      }
      const before = G.phase;
      advancePostseason(G);
      if (G.phase === 'draft') return 'phase';
      G.date = U.addDays(G.date, 1);
      for (let i = 0; i < 12 && !postDue(G); i++) { dailyUpdates(G); G.date = U.addDays(G.date, 1); } // 시리즈 사이 쉬는 날
      return before !== G.phase ? 'phase' : 'day';
    }
    if (ph === 'fa') {
      marketNews(G);
      const signed = AI.faDay(G, G.date <= U.addDays(G.cal.fa, 10) ? 1 : 0.4, !!opts.autoUser);
      for (const s2 of signed) if (s2.t.tid === G.userTid) msg(G, `코치진 영입: ${s2.p.name}`, `자유계약 시장에서 <b>${s2.p.name}</b>(${s2.p.pos}, 능력 ${Math.round(s2.p.ovr)}) 선수와 ${U.money(s2.amt)}×${s2.p.contract.exp - G.season}년 계약했습니다.`, { type: 'contract', pid: s2.p.pid });
      for (const s of signed) { if (s.p.ovr >= 80) news(G, `FA: ${s.p.name} → ${s.t.ko} (${U.money(s.amt)}×${s.p.contract.exp - G.season}년)`, { type: 'fa' }); tell(G, 'sign', s); }
      G.date = U.addDays(G.date, 1);
      if (G.date > G.cal.faEnd) { newSeason(G); return 'phase'; }
      return 'day';
    }
    return 'wait';
  }

  // 부상 회복: 달력이 넘어간 날수만큼 줄인다(경기가 없는 날, 프리시즌, 여름에도)
  function heal(G) {
    const n = G.healAt ? U.dayDiff(G.healAt, G.date) : 0;
    G.healAt = G.date;
    if (n <= 0) return;
    const off = ['draft', 'resign', 'fa', 'preseason'].includes(G.phase);
    for (const p of Object.values(G.players)) {
      if (!p.injury || !(p.injury.days > 0)) continue;
      p.injury.days -= n;
      if (p.injury.days > 0) continue;
      if (!off && p.tid >= 0) tell(G, 'back', p);
      if (p.tid === G.userTid) msg(G, `복귀: ${p.name}`, `${p.name} 선수가 ${p.injury.type}에서 회복해 ${off ? '정상 훈련을 시작했습니다' : '출전할 수 있습니다'}.`, { type: 'injury', pid: p.pid });
      p.injury = null;
    }
  }

  function dailyUpdates(G) {
    const monday = new Date(G.date + 'T12:00:00Z').getUTCDay() === 1;
    for (const p of Object.values(G.players)) {
      if (p.ld) { p.ld = Math.round(p.ld * LOAD_KEEP * 10) / 10; if (p.ld < 1) delete p.ld; }
    }
    if (HM.Dyn && G.date.endsWith('-01')) HM.Dyn.monthly(G);
    if (monday) { // 자연 성장·포지션 변경 제안은 매주 월요일
      Prog.naturalTick(G);
      if (HM.Dyn) HM.Dyn.checkPromises(G);
      if (HM.Lineup) HM.Lineup.posCheck(G);
    }
    if (G.phase === 'regular') {
      const beforeDeadline = G.date <= G.cal.deadline;
      // AI: 부상으로 사람이 모자라면 자유계약 영입
      for (const t of G.teams) {
        if (t.tid === G.userTid) continue;
        const ps = L.roster(G, t.tid);
        const healthy = ps.filter(p => !(p.injury && p.injury.days > 0)).length;
        if (healthy < 10 && ps.length < 15) {
          const fa = L.fas(G).filter(x => !AI.reserved(G, x)).sort((a, b) => b.ovr - a.ovr)[0];
          if (fa) AI.sign(G, fa, t.tid, F.minSal(G.season, fa.yearsPro), 1, { tool: 'min' });
        }
      }
      if (beforeDeadline) marketNews(G);
      if (/-(12-15|01-15)$/.test(G.date)) AI.setStrategies(G); // 성적을 보고 살 팀과 팔 팀이 갈린다
      // 우리에게 오는 제안: 일주일이 지나거나 마감이 지나면 거둬 간다(답하지 않은 제안이 새 제안을 막지 않게)
      for (const m of G.inbox) if (m.type === 'offer' && m.offer && !m.done && (!beforeDeadline || U.dayDiff(m.date, G.date) > 7)) m.done = '일주일 안에 답하지 않아 상대가 제안을 거둬들였습니다.';
      if (beforeDeadline && autoSet(G).offers && Math.random() < (U.dayDiff(G.date, G.cal.deadline) <= 14 ? 0.12 : 0.035) * (G.mode === 'rank' ? 1.6 : 1) && !G.inbox.some(m => m.type === 'offer' && !m.done)) {
        const o = HM.Deals.offerToUser(G);
        if (o) { msg(G, `트레이드 제안: ${nm(G, o.a)}`, tradeText(G, o, true), { type: 'offer', offer: o }); tell(G, 'offer', o, G.inbox[0].id); }
      }
      if (G.date === G.cal.deadline) msg(G, '트레이드 마감', '오늘로 트레이드 마감입니다. 플레이오프가 끝날 때까지 트레이드를 할 수 없습니다.', { type: 'info' });
      const inn = Math.random() < 0.2 ? AI.faDay(G, 0.3) : (AI.faTick(G), []);
      if (Math.random() < 0.32 && G.date < U.addDays(G.cal.end, -5)) { const c = AI.churn(G); if (c) inn.push(c); }
      for (const s of inn) if (s.p.ovr >= 71.5) news(G, `계약: ${s.p.name} → ${s.t.ko} (${s.amt <= F.minSal(G.season, s.p.yearsPro) * 1.05 ? '최저 연봉' : U.money(s.amt)})${s.out ? `, ${s.out.name} 방출` : ''}`, { type: 'fa' });
      for (const s of inn) tell(G, 'sign', s);
      // 주간: 사기
      if (monday) weeklyMorale(G);
      if (HM.Events) {
        HM.Events.daily(G);
        if (G.date.endsWith('-03-01')) HM.Events.expansionNotice(G);
      }
      // 중간 평가
      if (G.date.endsWith('-01-15')) midCheck(G);
      // 매니저 모드: 월간 코치 보고서
      const M = mgrSet(G);
      if (M.on && M.report && G.date.endsWith('-01') && HM.Adv) {
        try { msg(G, `코치 보고서 — ${+G.date.slice(5, 7)}월`, HM.Adv.reportHtml(G), { type: 'coach' }); } catch (e) { /* 보고서는 건너뛴다 */ }
      }
    }
  }

  // 그날 성사된 다른 구단들의 트레이드를 소식에 올린다
  function marketNews(G) { if (HM.Deals) for (const o of HM.Deals.marketDay(G)) { news(G, tradeText(G, o), { type: 'trade' }); tell(G, 'trade', o); } if (G.mode === 'rank') rankMarket(G); }
  const rankMarket = G => { for (const r of HM.Rank.huntDay(G)) { news(G, tradeText(G, r.o), { type: 'trade' }); tell(G, 'trade', r.o, r); } };
  function tradeText(G, o, forUser) {
    const pl = ids => ids.map(id => G.players[id]).map(p => `${p.name}(${Math.round(p.ovr)})`).join(', ');
    const pk = ids => ids.map(id => { const k = G.picks.find(x => x.id === id); return `${k.season} ${k.round}라운드 지명권(${G.teams[k.orig].abbr})`; }).join(', ');
    const side = (ps, ks, cash) => [pl(ps), pk(ks), cash ? `현금 ${U.money(cash)}` : ''].filter(Boolean).join(', ') || '없음';
    if (forUser) return `${U.josa(nm(G, o.a), '이/가')} 트레이드를 제안했습니다.<br><br><b>받는 것:</b> ${side(o.ap, o.ak, o.ac)}<br><b>주는 것:</b> ${side(o.bp, o.bk, o.bc)}`;
    return `트레이드: ${nm(G, o.a)} ⇄ ${nm(G, o.b)} — ${G.teams[o.a].abbr} 받음: ${side(o.bp, o.bk, o.bc)} / ${G.teams[o.b].abbr} 받음: ${side(o.ap, o.ak, o.ac)}`;
  }

  function weeklyMorale(G) {
    for (const t of G.teams) {
      const ps = L.roster(G, t.tid).sort((a, b) => b.ovr - a.ovr);
      const rec = L.rec(G, t.tid); const wp = rec.w / Math.max(1, rec.w + rec.l);
      ps.forEach((p, i) => {
        const s = seasonLine(p, G.season); if (!s || s.gp < 5) return;
        const mpg = s.min / s.gp;
        const exp = i < 5 ? 28 : i < 8 ? 18 : i < 10 ? 10 : 0;
        let m = p.morale ?? 60;
        m += U.clamp((mpg - exp) * 0.25, -3, 2) + (wp - 0.5) * 3;
        m += (62 - m) * 0.05;
        p.morale = U.clamp(m, 0, 100);
        if (t.tid === G.userTid && p.morale < 30 && p.complained !== G.season && P.age(p, G.season) >= 22) {
          p.complained = G.season;
          msg(G, `불만: ${p.name}`, `${p.name} 선수가 출전 시간에 불만을 드러냈습니다. "저는 더 뛸 수 있는 선수입니다."<br>사기가 낮으면 경기력과 재계약 의사에 영향이 갑니다.`, { type: 'complaint', pid: p.pid });
        }
      });
    }
  }

  function midCheck(G) {
    const r = L.rec(G, G.userTid); const wp = r.w / Math.max(1, r.w + r.l);
    const lv = G.board.exp?.lv || 3;
    const need = [0, 0.25, 0.45, 0.52, 0.6, 0.66][lv];
    if (wp < need - 0.12) msg(G, '이사회: 시즌 중간 점검', `현재 ${r.w}승 ${r.l}패. 이사회는 지금 성적이 목표(${G.board.exp.txt})에 크게 못 미친다고 우려하고 있습니다.`, { type: 'board' });
    else if (wp > need + 0.1) msg(G, '이사회: 시즌 중간 점검', `현재 ${r.w}승 ${r.l}패. 이사회는 기대 이상의 성적에 만족하고 있습니다.`, { type: 'board' });
  }

  // 시작 직후 초기 메시지
  function welcome(G) {
    if (HM.Press && !G.press) HM.Press.opening(G); // 첫 시즌 전망 기사
    const t = T(G, G.userTid);
    const ps = L.roster(G, G.userTid).sort((a, b) => b.ovr - a.ovr);
    const prev = t.prevReal ? `지난 시즌 실제 성적은 ${t.prevReal[0]}승 ${t.prevReal[1]}패였습니다.` : '';
    msg(G, `${t.ko}에 오신 것을 환영합니다`,
      `${U.esc(coachName(G))}, ${U.seasonLabel(G.season)} 시즌 <b>${t.ko}</b>의 지휘봉을 잡으셨습니다. ${prev}<br><br>핵심 선수: ${ps.slice(0, 3).map(p => `<b>${p.name}</b>(${Math.round(p.ovr)})`).join(', ')}<br><br>` +
      '왼쪽 메뉴에서 선수단·전술·일정을 확인하고, 위의 <b>계속</b> 단추로 시간을 진행하세요. 경기 날에는 생중계로 지휘하거나 결과만 볼 수 있습니다.', { type: 'board' });
  }

  // 옛 버전에서 만든 저장에 없는 값을 채운다(불러올 때마다 부르고, 이미 있으면 그대로 둔다)
  function upgrade(G) {
    const c = G && G.cal;
    if (c && c.asb && !c.asg) { // 올스타전은 휴식기의 일요일, 명단은 20일 전(지났으면 다음 날)
      let d = c.asb[0]; for (let i = 0; i < 7; i++) { const x = U.addDays(c.asb[0], i); if (x > c.asb[1]) break; if (new Date(x + 'T12:00:00Z').getUTCDay() === 0) { d = x; break; } }
      c.asg = d; c.asSel = U.addDays(d, -20);
      if (G.phase === 'regular' && c.asSel <= G.date && G.date < U.addDays(d, -2)) c.asSel = U.addDays(G.date, 1);
    }
    for (const h of Object.values((G && G.history) || {})) if (h && h.awards && !h.awards.allDef) h.awards.allDef = [];
    if (G) { G.news = G.news || []; if (HM.Press) HM.Press.box(G); if (G.mode === 'rank' && !(G.rank && G.rank.mgrs && G.rank.me)) { delete G.mode; delete G.rank; } }
    return G;
  }

  HM.Season = {
    upgrade, goalFor, coachName, nextUserGame, postDue, seriesHome, coachOfYear, coachRace, awardRace, allNbaTeams, doLottery, lotteryOdds, lastTops, ensurePlayable, dailyUpdates, startPostseason, startPlayoffs, endSeason,
    calendar, genSchedule, setupSeason, standings, gamesBehind, userGameToday, day, makeGame, record, playGameQuick, afterPostseasonGame,
    startDraft, draftPlayer, draftUntilUser, finishDraft, endResign, newSeason, autoSet, autoDraftAll, autoResignUser,
    watchList, shortlist, matchWatch, watchHits, watchSummary, scanFA, mgrSet, injure, injRisk, seasonLine, msg, news, welcome, roundName, tradeText, tell, userTrade, bestOf, KEYS, playoffTeams,
  };
})();
