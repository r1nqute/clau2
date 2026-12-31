// 선수단 분위기와 선수 보고서: 역할(플레이 유형), 성격, 팀 내 위상, 사기 요인, 팀 미팅·개별 면담, 리그 백분위.
// 경기력에는 사기를 통해서만 영향을 준다(사기 30 미만이면 경기 엔진이 불이익을 준다).
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, P = HM.P, R = HM.Ratings;

  // ---------- 레이더 축: 능력치 20개를 여덟 갈래로 ----------
  const AXES = [
    ['ins', '골밑 득점', a => a.ins],
    ['out', '외곽 슛', a => a.tp * 0.6 + a.mid * 0.4],
    ['play', '플레이메이킹', a => a.pss * 0.6 + a.hdl * 0.4],
    ['iq', '경기 운영', a => a.iq * 0.5 + a.cmp * 0.3 + a.wrk * 0.2],
    ['phy', '신체 능력', a => a.spd * 0.35 + a.ath * 0.4 + a.str * 0.25],
    ['per', '외곽 수비', a => a.pdef * 0.65 + a.stl * 0.35],
    ['rim', '골밑 수비', a => a.idef * 0.55 + a.blk * 0.45],
    ['reb', '리바운드', a => a.orb * 0.35 + a.drb * 0.65],
  ];
  const axesOf = p => AXES.map(x => x[2](p.a));

  // ---------- 플레이 유형(역할) ----------
  const G2 = ['PG', 'SG'], W = ['SG', 'SF', 'PF'], B = ['PF', 'C'];
  const ROLES = [
    ['general', '플로어 제너럴', ['PG'], p => p.a.pss * 0.45 + p.a.hdl * 0.25 + p.a.iq * 0.3, '템포를 조절하고 동료의 슛을 만들어 준다', ['pss', 'hdl', 'iq']],
    ['driver', '돌파형 가드', G2, p => p.a.hdl * 0.3 + p.a.spd * 0.25 + p.a.ins * 0.3 + p.t.rim * 40 * 0.6, '수비를 뚫고 들어가 골밑에서 마무리한다', ['hdl', 'spd', 'ins']],
    ['scorer', '주득점원', ['PG', 'SG', 'SF', 'PF', 'C'], p => p.t.usg * 220 + R.scoring(p.a, p.t) * 0.55, '공격의 1옵션으로 슛을 가장 많이 던진다', ['ins', 'mid', 'tp']],
    ['shooter', '전문 슈터', ['PG', 'SG', 'SF', 'PF'], p => p.a.tp * 0.7 + p.t.r3 * 55 - p.t.usg * 40, '공 없이 움직이며 3점으로 공간을 벌린다', ['tp', 'ft']],
    ['threed', '3&D 윙', W, p => p.a.tp * 0.35 + p.a.pdef * 0.5 + p.a.stl * 0.15 - p.t.usg * 60, '3점과 외곽 수비로 주축을 돕는다', ['tp', 'pdef', 'stl']],
    ['slasher', '슬래셔', W, p => p.a.ins * 0.4 + p.a.ath * 0.35 + p.t.rim * 38, '속공과 컷인으로 림을 공략한다', ['ins', 'ath', 'spd']],
    ['pforward', '포인트 포워드', ['SF', 'PF'], p => p.a.pss * 0.6 + p.a.hdl * 0.3 + p.a.iq * 0.1, '큰 키로 경기를 풀어 주는 볼 핸들러', ['pss', 'hdl']],
    ['stopper', '수비 전문가', ['PG', 'SG', 'SF', 'PF'], p => p.a.pdef * 0.6 + p.a.stl * 0.25 + p.a.ath * 0.15, '상대 에이스를 맡는다', ['pdef', 'stl']],
    ['twoway', '공수 겸장', ['PG', 'SG', 'SF', 'PF', 'C'], p => Math.min(p.o * 2.2 + 50, p.d * 3.4 + 50), '공격과 수비 모두에서 보탬이 된다', ['iq', 'pdef', 'idef']],
    ['stretch', '스트레치 빅', B, p => p.a.tp * 0.6 + p.t.r3 * 50, '외곽으로 나와 골밑을 비워 준다', ['tp', 'mid']],
    ['post', '포스트 득점원', B, p => p.a.ins * 0.45 + p.a.str * 0.25 + p.t.usg * 130, '골밑에서 등지고 공격한다', ['ins', 'str']],
    ['protector', '림 프로텍터', B, p => p.a.blk * 0.5 + p.a.idef * 0.5, '블록과 골밑 수비로 림을 지킨다', ['blk', 'idef']],
    ['board', '리바운더', B, p => p.a.drb * 0.45 + p.a.orb * 0.4 + p.a.str * 0.15, '공격·수비 리바운드를 책임진다', ['orb', 'drb', 'str']],
    ['roller', '림 러너', B, p => p.a.ath * 0.35 + p.a.ins * 0.3 + p.t.rim * 34 - p.t.usg * 50, '스크린 뒤 림으로 달려 쉬운 득점을 올린다', ['ath', 'ins']],
    ['hub', '패싱 빅', B, p => p.a.pss * 0.65 + p.a.iq * 0.25 + p.a.hdl * 0.1, '하이포스트에서 공격의 중심축이 된다', ['pss', 'iq']],
  ];
  // 리그 분포(역할·축별 평균과 표준편차)는 한 달에 한 번만 다시 계산한다
  let dist = null;
  function pool(G) {
    const key = G.season + G.date.slice(5, 7) + '|' + G.teams.length;
    if (dist && dist.key === key && dist.G === G) return dist;
    const all = Object.values(G.players).filter(p => p.tid >= 0 && p.t);
    const ms = xs => { const m = U.avg(xs); return [m, Math.sqrt(U.avg(xs.map(x => (x - m) * (x - m)))) || 1]; };
    const roles = {}, pos = {};
    const [om, os] = ms(all.map(p => p.ovr));
    for (const [k, , ps, f] of ROLES) {
      const list = all.filter(p => ps.includes(p.pos)), [m, s] = ms(list.map(f));
      const cor = U.avg(list.map(p => (f(p) - m) / s * (p.ovr - om) / os)); // 능력 전반과 얼마나 같이 움직이는 역할인가
      roles[k] = [m, s, cor];
    }
    for (const q of R.POS) pos[q] = AXES.map((_, i) => all.filter(p => p.pos === q).map(p => AXES[i][2](p.a)).sort((a, b) => a - b));
    const lg = AXES.map((_, i) => U.avg(all.slice().sort((a, b) => b.ovr - a.ovr).slice(0, G.teams.length * 9).map(p => AXES[i][2](p.a))));
    const attr = {}; for (const q of R.POS) { attr[q] = {}; const ps = all.filter(p => p.pos === q); for (const k of R.KEYS) attr[q][k] = ps.map(p => p.a[k]).sort((a, b) => a - b); }
    dist = { key, G, roles, pos, lg, attr, om, os };
    return dist;
  }
  function roles(G, p) {
    const d = pool(G);
    return ROLES.filter(r => r[2].includes(p.pos)).map(([k, ko, , f, desc, keys]) => {
      const [m, s, cor] = d.roles[k];
      const z = (f(p) - m) / s;
      // 누구에게나 높은 역할(1옵션 등)보다 그 선수만의 특징이 드러나는 역할을 앞에 둔다
      return { k, ko, desc, keys, z, own: z - 0.8 * Math.max(0, cor) * (p.ovr - d.om) / d.os, fit: U.clamp(Math.round(50 + z * 18), 1, 99) };
    }).sort((a, b) => b.own - a.own);
  }
  const role = (G, p) => p.tid === -3 ? null : roles(G, p)[0];
  // 정렬된 배열에서 백분위
  function pctOf(arr, v) { if (!arr.length) return 50; let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; } return Math.round(lo / arr.length * 100); }
  function percentiles(G, p) { const d = pool(G).pos[p.pos]; return AXES.map((x, i) => ({ k: x[0], label: x[1], v: x[2](p.a), pct: U.clamp(pctOf(d[i], x[2](p.a)), 1, 99) })); }
  const leagueAxes = G => pool(G).lg;

  // ---------- 성격 ----------
  function personality(p) {
    const { wrk, ldr, cmp } = p.a;
    if (ldr >= 78 && wrk >= 66) return { k: 'leader', ko: '타고난 리더', desc: '동료들이 믿고 따릅니다. 팀 미팅에서 분위기를 이끕니다.' };
    if (wrk >= 80) return { k: 'pro', ko: '모범적인 프로', desc: '성실하고 자기 관리가 철저합니다. 쓴소리도 약으로 삼습니다.' };
    if (wrk >= 64 && cmp >= 66) return { k: 'steady', ko: '프로다움', desc: '큰 기복 없이 맡은 일을 합니다.' };
    if (cmp >= 78) return { k: 'cool', ko: '침착함', desc: '압박 속에서도 흔들리지 않습니다.' };
    if (ldr >= 70) return { k: 'captain', ko: '주장감', desc: '목소리를 내며 동료를 챙깁니다.' };
    if (wrk <= 40 && cmp <= 45) return { k: 'temper', ko: '다루기 까다로움', desc: '질책에 민감하게 반응합니다.' };
    if (wrk <= 40) return { k: 'casual', ko: '느긋함', desc: '강하게 몰아붙이면 오히려 역효과가 납니다.' };
    if (cmp <= 38) return { k: 'streaky', ko: '감정 기복', desc: '칭찬과 질책 모두에 크게 반응합니다.' };
    if (p.t && p.t.usg >= 0.27) return { k: 'star', ko: '승부사', desc: '공이 자기 손에 있기를 바랍니다. 출전 시간에 민감합니다.' };
    return { k: 'even', ko: '무난함', desc: '특별히 모난 데 없는 성격입니다.' };
  }

  // ---------- 팀 내 위상 ----------
  const STATUS = [
    ['key', '핵심 선수', 34], ['starter', '주전', 28], ['rotation', '로테이션', 18], ['bench', '벤치', 10], ['prospect', '유망주', 8], ['fringe', '전력 외', 0],
  ];
  const stOf = k => { const s = STATUS.find(x => x[0] === k); return { k: s[0], ko: s[1], i: STATUS.indexOf(s) }; };
  // 사기 계산(weeklyMorale)과 같은 기준: 팀 안 능력 순위로 기대 출전 시간을 정한다
  const expMin = i => i < 5 ? 28 : i < 8 ? 18 : i < 10 ? 10 : 0;
  function ranked(G, tid) { return L.roster(G, tid).slice().sort((a, b) => b.ovr - a.ovr); }
  function status(G, p, list) {
    if (p.tid < 0) return null;
    const ps = list || ranked(G, p.tid), i = ps.indexOf(p);
    const young = P.age(p, G.season) <= 23 && p.pa - p.ovr >= 5;
    const s = i <= 1 && p.ovr >= 82 ? 'key' : i < 5 ? 'starter' : i < 9 ? 'rotation' : young ? 'prospect' : i < 12 ? 'bench' : 'fringe';
    return Object.assign(stOf(s), { rank: i + 1, exp: expMin(i) });
  }
  function mpgOf(G, p) { const l = HM.Season.seasonLine(p, G.season, 0); return l && l.gp ? l.min / l.gp : null; }

  // 사기의 이유
  function moraleOf(G, p, list) {
    const m = p.morale ?? 60, items = [];
    if (p.tid < 0) return { m, items };
    const st = status(G, p, list), mpg = mpgOf(G, p), l = HM.Season.seasonLine(p, G.season, 0);
    if (l && l.gp >= 5) {
      const d = mpg - st.exp;
      items.push({ d: U.clamp(d * 0.25, -3, 2), txt: `출전 시간 ${mpg.toFixed(0)}분 (기대 ${st.exp ? st.exp + '분 이상' : '없음'})` });
    } else items.push({ d: 0, txt: '아직 출전 시간을 평가하기 이릅니다' });
    const r = L.rec(G, p.tid), gp = r.w + r.l;
    if (gp >= 5) items.push({ d: (r.w / gp - 0.5) * 3, txt: `팀 성적 ${r.w}승 ${r.l}패` });
    const tk = G.talk && G.talk.p && G.talk.p[p.pid];
    if (tk && U.dayDiff(tk.date, G.date) <= 28) items.push({ d: tk.d, txt: `${U.fmtDateShort(tk.date)} 면담: ${tk.txt}` });
    const pr = G.talk && G.talk.promise && G.talk.promise[p.pid];
    if (pr) items.push({ d: 0, txt: `출전 시간 약속(경기당 ${pr.min}분) — ${U.fmtDateShort(pr.until)}에 확인` });
    return { m, items, exp: st.exp, mpg };
  }

  // ---------- 팀 분위기 ----------
  // 영향력: 리더십, 팀에서 보낸 시간, 실력
  function tenure(G, p) { return new Set(p.stats.filter(l => l.tid === p.tid && !l.po).map(l => l.s)).size + (p.rid && p.yearsPro > 3 && !p.signedDate ? 1 : 0); }
  function influence(G, p) { return p.a.ldr * 0.5 + Math.min(6, tenure(G, p)) * 4 + (p.ovr - 60) * 0.7 + Math.min(12, p.yearsPro || 0) * 1.2; }
  function team(G, tid) {
    const ps = ranked(G, tid);
    const inf = ps.map(p => ({ p, v: influence(G, p) })).sort((a, b) => b.v - a.v);
    const n = ps.length || 1;
    const avg = U.sum(ps.map((p, i) => (p.morale ?? 60) * (i < 8 ? 2 : 1))) / U.sum(ps.map((_, i) => i < 8 ? 2 : 1));
    const r = L.rec(G, tid), gp = r.w + r.l, wp = gp ? r.w / gp : 0.5;
    const stay = ps.filter(p => tenure(G, p) >= 2).length / n;
    const lead = U.avg(inf.slice(0, 3).map(x => x.p.a.ldr));
    const coh = U.clamp(Math.round(avg * 0.45 + stay * 22 + (lead - 50) * 0.35 + (wp - 0.5) * 30 + 14), 1, 99);
    return {
      n, avg: Math.round(avg), cohesion: coh, stay: Math.round(stay * 100), lead: Math.round(lead),
      leaders: inf.slice(0, 2).map(x => x.p), voices: inf.slice(2, 6).map(x => x.p), rest: inf.slice(6).map(x => x.p),
      happy: ps.filter(p => (p.morale ?? 60) >= 70), unhappy: ps.filter(p => (p.morale ?? 60) < 42),
    };
  }
  const tone = v => v >= 80 ? '매우 좋음' : v >= 65 ? '좋음' : v >= 45 ? '보통' : v >= 30 ? '나쁨' : '매우 나쁨';

  // ---------- 미팅·면담 ----------
  const GAP = 14; // 며칠에 한 번
  const talkBox = G => { if (!G.talk) G.talk = { team: null, p: {}, promise: {} }; if (!G.talk.p) G.talk.p = {}; if (!G.talk.promise) G.talk.promise = {}; return G.talk; };
  const waitDays = (G, date) => date ? Math.max(0, GAP - U.dayDiff(date, G.date)) : 0;
  const teamWait = G => waitDays(G, talkBox(G).team);
  const talkWait = (G, pid) => waitDays(G, (talkBox(G).p[pid] || {}).date);
  const TEAM_TALK = [
    ['praise', '칭찬한다', '지금까지 잘해 왔다고 말합니다. 성적이 좋을 때 효과가 큽니다.'],
    ['calm', '다독인다', '흔들리지 말고 우리 농구를 하자고 합니다. 연패 중일 때 어울립니다.'],
    ['demand', '더 요구한다', '이 정도로는 부족하다고 합니다. 성실한 선수는 따르지만 반발도 생깁니다.'],
  ];
  function teamMeeting(G, how) {
    const tk = talkBox(G); if (teamWait(G)) return null;
    const ps = L.roster(G, G.userTid), r = L.rec(G, G.userTid), last = r.last || [];
    const f = last.length ? last.filter(Boolean).length / last.length : 0.5;
    const T = team(G, G.userTid), lead = (T.lead - 55) / 25; // 리더가 좋으면 효과가 커진다
    const out = ps.map(p => {
      const pe = personality(p).k; let d = 0;
      if (how === 'praise') d = (f - 0.45) * 12 + (pe === 'streaky' ? 1.5 : 0);
      else if (how === 'calm') d = (0.55 - f) * 9 + 1.5 + (pe === 'temper' ? 1 : 0);
      else d = (p.a.wrk - 58) / 7 + (f < 0.4 ? 1 : f > 0.65 ? -3 : -0.5) + (pe === 'pro' || pe === 'leader' ? 2 : pe === 'temper' || pe === 'casual' ? -3 : 0);
      d = U.clamp(d + lead + U.gauss(0, 1), -7, 8);
      const b = p.morale ?? 60; p.morale = U.clamp(b + d, 0, 100);
      return { p, d: p.morale - b };
    }).sort((a, b) => b.d - a.d);
    tk.team = G.date;
    const av = U.avg(out.map(x => x.d));
    const txt = av >= 2.5 ? '선수들이 고개를 끄덕이며 라커룸을 나섰습니다.' : av >= 0.6 ? '대체로 받아들이는 분위기였습니다.' : av > -0.6 ? '별다른 반응이 없었습니다.' : '분위기가 더 가라앉았습니다. 때를 잘못 골랐습니다.';
    return { list: out, av, txt };
  }
  const TALK = [
    ['praise', '활약을 칭찬한다', '최근 평점이 좋은 선수에게 효과가 있습니다.'],
    ['warn', '분발을 요구한다', '성실한 선수는 자극을 받고, 아닌 선수는 토라집니다.'],
    ['minutes', '출전 시간을 약속한다', '바로 사기가 오르지만, 4주 뒤 지키지 못하면 크게 떨어집니다.'],
  ];
  function recentRat(G, p, n = 8) { const lg = (G.logsSeason === G.season && G.logs && G.logs[p.pid] || []).slice(-n); return lg.length ? U.avg(lg.map(r => r[19] / 10)) : null; }
  function playerTalk(G, pid, how) {
    const tk = talkBox(G), p = G.players[pid]; if (!p || p.tid !== G.userTid || talkWait(G, pid)) return null;
    const pe = personality(p).k, rr = recentRat(G, p); let d = 0, txt = '';
    if (how === 'praise') {
      d = rr === null ? 1 : (rr - 6.3) * 5 + (pe === 'streaky' ? 2 : 0);
      txt = d >= 3 ? '감독님이 알아봐 주셔서 기쁘다고 합니다.' : d >= 0 ? '고맙다며 담담하게 받아들였습니다.' : '요즘 부진한 걸 자기도 아는데 빈말처럼 들린다고 합니다.';
    } else if (how === 'warn') {
      d = (p.a.wrk - 58) / 6 + (rr !== null && rr < 6 ? 1.5 : rr !== null && rr >= 7 ? -4 : 0) + (pe === 'pro' || pe === 'steady' ? 1.5 : pe === 'temper' || pe === 'casual' ? -4 : 0);
      txt = d >= 2 ? '맞는 말씀이라며 더 뛰겠다고 합니다.' : d >= -1 ? '조용히 듣고 나갔습니다.' : '표정이 굳었습니다. 반발하는 눈치입니다.';
    } else {
      const st = status(G, p), mpg = mpgOf(G, p) || 0, min = Math.min(36, Math.max(st.exp, Math.round(mpg) + 6));
      d = 8; txt = `앞으로 4주 동안 경기당 ${min}분 이상 뛰게 해 주기로 약속했습니다.`;
      tk.promise[pid] = { from: G.date, until: U.addDays(G.date, 28), min };
    }
    d = U.clamp(d + U.gauss(0, 0.8), -9, 10);
    const b = p.morale ?? 60; p.morale = U.clamp(b + d, 0, 100); d = p.morale - b;
    tk.p[pid] = { date: G.date, k: how, d: Math.round(d * 10) / 10, txt };
    return { d, txt, p };
  }
  // 매주 월요일: 약속한 출전 시간을 확인한다
  function checkPromises(G) {
    const tk = G.talk; if (!tk || !tk.promise) return;
    for (const [pid, o] of Object.entries(tk.promise)) {
      const p = G.players[pid];
      if (!p || p.tid !== G.userTid) { delete tk.promise[pid]; continue; }
      if (G.date < o.until) continue;
      delete tk.promise[pid];
      const dateOf = {}; for (const g of G.schedule) if (g.date >= o.from && g.date <= G.date && (g.h === G.userTid || g.a === G.userTid) && g.played) dateOf[g.gid] = 1;
      const n = Object.keys(dateOf).length; if (n < 5) continue;
      const lg = (G.logs && G.logs[pid] || []).filter(r => dateOf[r[0]]);
      const avg = U.sum(lg.map(r => r[3] / 10)) / Math.max(1, lg.length);
      if (p.injury || lg.length < 4) continue; // 다친 기간은 따지지 않는다
      if (avg >= o.min - 3) { p.morale = U.clamp((p.morale ?? 60) + 4, 0, 100); HM.Season.msg(G, `약속을 지켰습니다: ${p.name}`, `지난 4주 동안 ${U.josa(p.name, '은/는')} 경기당 ${avg.toFixed(1)}분을 뛰었습니다(약속 ${o.min}분). 선수의 사기가 올랐습니다.`, { type: 'talk', pid: p.pid }); }
      else { p.morale = U.clamp((p.morale ?? 60) - 14, 0, 100); HM.Season.msg(G, `약속이 깨졌습니다: ${p.name}`, `지난 4주 동안 경기당 ${avg.toFixed(1)}분밖에 뛰지 못했습니다(약속 ${o.min}분). "감독님 말씀을 믿었는데 실망입니다." 사기가 크게 떨어졌습니다.`, { type: 'complaint', pid: p.pid }); }
    }
  }

  // ---------- 선수 보고서 ----------
  const POSKEY = { PG: ['pss', 'hdl', 'tp', 'pdef', 'spd', 'iq'], SG: ['tp', 'mid', 'hdl', 'pdef', 'ath', 'ins'], SF: ['tp', 'ins', 'pdef', 'ath', 'mid', 'drb'], PF: ['ins', 'drb', 'idef', 'str', 'tp', 'orb'], C: ['idef', 'blk', 'drb', 'ins', 'orb', 'str'] };
  function report(G, p) {
    const d = pool(G), at = d.attr[p.pos], F = HM.Fin, AI = HM.AI;
    const rows = R.ATTRS.filter(x => x[0] !== 'ldr' && x[0] !== 'wrk').map(([k, label]) => ({ k, label, v: R.disp(p.a[k]), pct: pctOf(at[k], p.a[k]), key: POSKEY[p.pos].includes(k) }));
    const good = rows.filter(x => x.pct >= 78).sort((a, b) => (b.key - a.key) * 10 + b.pct - a.pct).slice(0, 5);
    const bad = rows.filter(x => x.pct <= (x.key ? 30 : 15)).sort((a, b) => (b.key - a.key) * 20 + a.pct - b.pct).slice(0, 4);
    const pros = good.map(x => ({ txt: `${x.label} ${x.v} — 리그 ${R.POS_KO[p.pos]} 상위 ${Math.max(1, 100 - x.pct)}%`, k: x.k }));
    const cons = bad.map(x => ({ txt: `${x.label} ${x.v} — 같은 포지션 하위 ${Math.max(1, x.pct)}%`, k: x.k }));
    const age = P.age(p, G.season), gap = P.potShown(p, G) - p.ovr;
    if (age <= 24 && gap >= 5) pros.push({ txt: `${age}세, 더 성장할 여지가 큽니다`, k: 'pot' });
    if (age >= 33) cons.push({ txt: `${age}세, 신체 능력이 떨어질 나이입니다`, k: 'age' });
    if (p.contract && p.tid >= 0 && !p.contract.tw) {
      const cy = AI.capYear(G), mv = F.marketValue(p, cy, age), r = p.contract.amt / Math.max(1, mv);
      if (r <= 0.65 && p.ovr >= 72) pros.push({ txt: `연봉(${U.money(p.contract.amt)})이 시장 가치(${U.money(mv)})보다 낮습니다`, k: 'con' });
      if (r >= 1.45 && p.contract.amt > F.minSal(cy) * 2) cons.push({ txt: `연봉(${U.money(p.contract.amt)})이 시장 가치(${U.money(mv)})보다 높습니다`, k: 'con' });
    }
    const pe = personality(p);
    if (['leader', 'pro'].includes(pe.k)) pros.push({ txt: `성격: ${pe.ko}`, k: 'per' });
    if (['temper', 'casual'].includes(pe.k)) cons.push({ txt: `성격: ${pe.ko}`, k: 'per' });
    return { pros, cons, pe };
  }

  // ---------- 성장 기록 ----------
  // 우리 선수의 한 달 단위 능력(지난 30달), 모든 선수의 지난 시즌 끝 능력치(화살표용)
  function monthly(G) {
    const ym = G.date.slice(2, 7);
    for (const p of L.roster(G, G.userTid)) {
      p.ovrM = p.ovrM || [];
      if (p.ovrM.length && p.ovrM[p.ovrM.length - 1][0] === ym) continue;
      p.ovrM.push([ym, Math.round(p.ovr * 10) / 10]);
      if (p.ovrM.length > 30) p.ovrM.shift();
    }
  }
  function baseline(G) { for (const p of Object.values(G.players)) if (p.tid >= -1) p.ab = R.encode(p.a); }
  // 능력치 변화(1~20 눈금): 지난 시즌 끝과 비교
  function delta(p) {
    if (!p.ab) return {};
    if (p._ab !== p.ab) { Object.defineProperty(p, '_ab', { value: p.ab, writable: true, enumerable: false, configurable: true }); Object.defineProperty(p, '_abv', { value: R.decode(p.ab), writable: true, enumerable: false, configurable: true }); }
    const o = p._abv, out = {};
    for (const k of R.KEYS) { const d = R.disp(p.a[k]) - R.disp(o[k]); if (d) out[k] = d; }
    return out;
  }

  // ---------- 점수 흐름(30초 간격 점수 차, 홈 기준) ----------
  function flowOf(plays, ot) {
    if (!plays || !plays.length) return null;
    const len = 2880 + (ot || 0) * 300, out = []; let i = 0, m = 0;
    const at = e => (e.q <= 4 ? e.q * 720 - e.clock : 2880 + (e.q - 4) * 300 - e.clock);
    for (let s = 0; s <= len; s += 30) { while (i < plays.length && at(plays[i]) <= s) { const sc = plays[i].score; if (sc) m = sc[0] - sc[1]; i++; } out.push(m); }
    const last = plays[plays.length - 1].score; if (last) out[out.length - 1] = last[0] - last[1];
    return out;
  }

  HM.Dyn = {
    AXES, axesOf, leagueAxes, percentiles, roles, role, ROLES, personality, STATUS, status, expMin, moraleOf, mpgOf, tenure, influence, team, tone,
    TEAM_TALK, TALK, teamMeeting, playerTalk, teamWait, talkWait, checkPromises, recentRat, report, monthly, baseline, delta, flowOf, pctOf, pool,
  };
})();
