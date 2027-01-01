// 경기 엔진: 포제션 단위로 경기를 굴린다. 생중계(한 포제션씩)와 즉시 결과 모두 같은 코드를 쓴다.
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, R = HM.Ratings;
  const { clamp, sigmoid, logit } = U;

  const POSN = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };
  // 골밑·중거리 기준 성공률. 3점이 드물던 시절에는 골밑 밖 2점에 가까운 거리의 슛이 많이 섞여 차이가 작다.
  const BASE = e => { const k = clamp(((e.tpar || 0) - 0.2) / 0.15, 0, 1); return { rim: 0.55 + 0.05 * k, mid: 0.45 - 0.05 * k }; };
  const FOULC = { rim: 3, mid: 1, three: 0.35 };
  const PTS = { rim: 2, mid: 2, three: 3 };
  const STRENGTH = 1.38, CAL = 0.039;
  // 공격을 많이 떠안을수록 어려운 슛이 섞여 성공률이 내려간다(LOAD). SHARE는 공격이 스타에게 몰리는 정도, FTR은 파울 유도 보정.
  const LOAD = 1.6, SHARE = 1.2, FTR = 1.12;
  const BLK = { rim: 0.17, mid: 0.07, three: 0.02 };
  const ASTB = { rim: 0.47, mid: 0.52, three: 0.78 };
  // 능력치는 그 시즌 선수들 사이의 백분위 눈금이다. 같은 눈금이 실제로 36분에 몇 개였는지로 되돌려 리바운드·스틸·블록·어시스트를 나눈다.
  // 앞은 1990년대까지, 뒤는 2015년 이후의 실제 기록에서 잰 값
  const QX = [18, 22, 30, 38, 46, 54, 62, 69, 75, 81, 86, 89, 92, 94, 95, 96, 99];
  const Q36 = {
    orb: [[.45, .54, .81, 1.11, 1.49, 1.91, 2.29, 2.62, 2.89, 3.12, 3.38, 3.66, 3.95, 4.18, 4.83, 5.8, 6.9], [.33, .39, .58, .72, .90, 1.07, 1.36, 1.73, 2.22, 2.72, 3.23, 3.69, 4.10, 4.54, 5.3, 5.9, 6.9]],
    drb: [[1.55, 1.78, 2.25, 2.62, 3.04, 3.61, 4.35, 5.11, 5.70, 6.18, 6.64, 7.04, 7.60, 8.1, 8.5, 9.7, 11.2], [2.2, 2.51, 3.09, 3.50, 3.90, 4.28, 4.85, 5.44, 6.06, 6.62, 7.20, 7.86, 8.70, 9.5, 10.3, 11.3, 12.8]],
    stl: [[.48, .55, .74, .89, 1.00, 1.13, 1.27, 1.41, 1.55, 1.70, 1.85, 2.03, 2.28, 2.46, 2.74, 3.18, 3.6], [.50, .57, .74, .85, .95, 1.05, 1.15, 1.24, 1.35, 1.46, 1.62, 1.73, 1.90, 2.08, 2.29, 2.64, 3.0]],
    blk: [[.06, .08, .17, .24, .33, .45, .60, .76, .98, 1.24, 1.56, 1.88, 2.35, 2.8, 3.56, 4.85, 6.0], [.09, .13, .23, .31, .41, .49, .62, .75, .94, 1.17, 1.44, 1.70, 2.03, 2.35, 2.87, 3.56, 4.4]],
    pss: [[.90, 1.05, 1.45, 1.85, 2.25, 2.63, 3.07, 3.72, 4.39, 5.39, 6.30, 7.23, 8.30, 8.97, 10.5, 12.1, 13.5], [1.0, 1.14, 1.57, 1.85, 2.20, 2.55, 3.09, 3.78, 4.51, 5.36, 6.25, 7.25, 8.35, 9.1, 10.4, 10.9, 12.0]],
  };
  const QAVG = { stl: [1.30, 1.16], blk: [.79, .72], pss: [3.74, 3.74], rim: [.36, .46] }; // 리그 평균 선수(기준을 모를 때)
  // 한 선수가 기록을 나눠 갖는 몫. 어시스트는 자기 슛에는 줄 수 없으므로 공을 많이 던지는 선수의 몫을 그만큼 키운다.
  const weightsOf = (p, m) => {
    const orb = q36('orb', p.a.orb, m), drb = q36('drb', p.a.drb, m), ex = 1 + 0.1 * m;
    return { orb: Math.pow(orb, ex), drb: Math.pow(drb, ex), stl: q36('stl', p.a.stl, m), blk: q36('blk', p.a.blk, m), pss: q36('pss', p.a.pss, m) * 0.8 / (1 - clamp(p.t.usg, 0.08, 0.4)) };
  };
  const eraMix = y => clamp(((y || 2020) - 1998) / 17, 0, 1);
  const mixOf = (v, m) => v[0] + (v[1] - v[0]) * m;
  function q36(k, v, m) {
    let i = 1; while (i < QX.length - 1 && v > QX[i]) i++;
    const f = clamp((v - QX[i - 1]) / (QX[i] - QX[i - 1]), 0, 1), [A, B] = Q36[k];
    return mixOf([A[i - 1] + (A[i] - A[i - 1]) * f, B[i - 1] + (B[i] - B[i - 1]) * f], m);
  }
  // 리그 평균(출전 시간 가중). o·d는 공헌도 기준점, q는 스틸·블록·어시스트 비율과 골밑 슛 비중의 기준
  function leagueBase(rosters, y) {
    const m = eraMix(y), s = { o: 0, d: 0, stl: 0, blk: 0, pss: 0, rim: 0 }, tb = { top: 0 }; let n = 0, n2 = 0, nt = 0;
    for (const k of TACK) tb[k] = 0;
    for (const ps of rosters) {
      const rot = autoRotation(ps, false, null, y);
      if (ps.length) { const f = profile(ps, rot.minutes); nt++; tb.top += f.ovr; for (const k of TACK) tb[k] += f.a[k]; }
      for (const p of ps) {
        const w = rot.minutes[p.pid] || 0; if (!w) continue;
        const w2 = w * p.t.usg * (1 - p.t.r3);
        n += w; n2 += w2; s.o += p.o * w; s.d += p.d * w; s.rim += p.t.rim * w2;
        for (const k of ['stl', 'blk', 'pss']) s[k] += q36(k, p.a[k], m) * w;
      }
    }
    const r3 = v => Math.round(v * 1000) / 1000;
    for (const k in tb) tb[k] = Math.round(tb[k] / (nt || 1) * 10) / 10;
    return { t: nt ? tb : Object.assign({}, TACB), o: s.o / (n || 1) * 5, d: s.d / (n || 1) * 5, q: { stl: r3(s.stl / (n || 1)), blk: r3(s.blk / (n || 1)), pss: r3(s.pss / (n || 1)), rim: r3(s.rim / (n2 || 1)) } };
  }
  // 리그 전체의 어시스트·스틸·블록 수가 그 시즌 기록과 맞게 하는 계수
  function ratesOf(e) {
    const m = eraMix(e.y), Q = e.lgQ || {}, q = k => Q[k] || mixOf(QAVG[k], m);
    const tp = e.tpp > 0 ? e.tpar || 0 : 0, p2 = e.p2 || 0.5, pace = e.pace || 98, b = BASE(e), ri = clamp(q('rim'), 0.2, 0.8);
    const dl = p2 - ri * b.rim - (1 - ri) * b.mid, pr = b.rim + dl, pm = b.mid + dl; // 골밑·중거리의 평균 성공률
    const m2 = p2 * (1 - tp), m3 = (e.tpp || 0) * tp;
    const fga = (e.ortg || 108) * pace / 100 / (2 * m2 + 3 * m3 + (e.ftp || 0.76) * (e.ftr || 0.3)), to = (e.tov || 0.135) * pace * 1.08;
    return {
      m,
      stl: (e.stl || to * 0.56) / to / (5 * q('stl')),
      blk: (e.blk || fga * 0.057) / (fga * ((1 - tp) * (ri * (1 - pr) * BLK.rim + (1 - ri) * (1 - pm) * BLK.mid) + (tp - m3) * BLK.three)) / (5 * q('blk')) * 1.08, // 파울로 끝난 슛은 블록이 될 수 없다
      ast: (e.ast || fga * 0.29) / (fga * ((1 - tp) * (ri * pr * ASTB.rim + (1 - ri) * pm * ASTB.mid) + m3 * ASTB.three)) / (4 * q('pss')) * 1.03,
    };
  }
  // 선수별 지시 -1 / 0 / +1: 공격 비중, 3점 시도, 돌파
  const NOINS = {}, USE_K = [0.68, 1, 1.4], THREE_K = [0.6, 1, 1.35], DRIVE_K = [0.72, 1, 1.32];

  // 팀 안 능력 순위별 출전 시간(실제 기록에 맞춤). 2010년대 중반부터 주전의 시간을 줄이고 벤치를 넓게 쓴다.
  const TPL_OLD = [36.5, 34, 31.5, 29, 26.5, 23.5, 20.5, 17, 13, 8.5], TPL_NEW = [33.5, 31.5, 29.5, 27.5, 26, 23.5, 21, 18.5, 15.5, 13.5];
  const STA_BASE = [85, 80, 76, 72, 70, 67, 65, 62, 59, 55]; // 그 순위 선수의 평균 지구력
  const template = y => { const k = clamp(((y || 2010) - 2011) / 7, 0, 1); return TPL_OLD.map((v, i) => v + (TPL_NEW[i] - v) * k); };
  const TEMPLATE_PO = [39, 37, 35, 33, 31, 23, 18, 14, 10];

  // 다섯 명을 PG~C 순서로 세웠을 때 원래 자리에서 벗어난 정도(칸 수의 제곱합). 실제 선발 5명은 평균 0.5
  const SLOT = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };
  const misfit = five => { const a = five.map(p => SLOT[p.pos] ?? 2).sort((x, y) => x - y); let c = 0; for (let i = 0; i < a.length; i++) c += (a[i] - i) ** 2; return c; };

  // 자동 로테이션: 선발 5명과 출전 시간 목표
  // fixed: 사용자가 고정한 선발(빈 자리는 코치가 채운다), year: 시즌(시대별 출전 시간)
  function autoRotation(players, playoffs, fixed, year) {
    const list = players.slice().sort((a, b) => b.ovr - a.ovr);
    const fx = (fixed || []).map(id => list.find(p => p.pid === id)).filter(Boolean).slice(0, 5);
    const top = list.filter(p => !fx.includes(p)).slice(0, 9);
    const need = Math.min(5 - fx.length, top.length);
    let best = null, bestScore = -1e9;
    // 능력 합에서 자리가 겹치는 만큼 뺀다(세기는 1982~2026년 927개 팀의 실제 선발과 가장 잘 맞는 값)
    const lineScore = five => five.reduce((x, p) => x + p.ovr, 0) - 1.5 * misfit(five);
    const pickN = (from, k, acc) => {
      if (acc.length === k) { const five = fx.concat(acc); const s = lineScore(five); if (s > bestScore) { bestScore = s; best = five; } return; }
      for (let i = from; i < top.length; i++) { acc.push(top[i]); pickN(i + 1, k, acc); acc.pop(); }
    };
    pickN(0, need, []);
    if (!best) best = fx.concat(top.slice(0, need));
    best = best.slice().sort((a, b) => b.ovr - a.ovr);
    const starters = best.map(p => p.pid);
    const order = best.slice().concat(list.filter(p => !starters.includes(p.pid)));
    const tpl = playoffs ? TEMPLATE_PO : template(year);
    const minutes = {};
    let tot = 0;
    order.forEach((p, i) => {
      let m = tpl[i] || 0;
      if (m) m += clamp((p.a.sta - (STA_BASE[i] || 55)) * 0.2, -5, 3); // 지구력
      if (i < 5 && i > 0 && order[0].ovr - p.ovr > 14) m -= 2;
      m = clamp(m, 0, 42);
      minutes[p.pid] = m; tot += m;
    });
    // 240분에 맞춘다
    const k = 240 / (tot || 1);
    for (const id in minutes) minutes[id] = clamp(minutes[id] * k, 0, 42);
    return { starters, minutes };
  }

  // 전술 기준점: 그 시즌 코트 위 다섯 명의 평균 능력(leagueBase가 리그마다 잰다). 재지 못했을 때는 2010년대 평균
  const TACB = { ins: 52, tp: 36, pss: 62.5, idef: 50.5, hdl: 51.5, spd: 58, orb: 56.5, top: 81 };
  const TACK = ['ins', 'tp', 'pss', 'idef', 'hdl', 'spd', 'orb'];
  // 공격 전술과 수비 전술의 상성(공격 쪽 이득, 100포제션당 점수). 가로로도 세로로도 더하면 0에 가까워 리그 평균은 그대로다
  const MATCH = {
    bal: { man: 0, zone: 0, press: 0 },
    in: { man: 0.6, zone: -1.6, press: -0.5 }, // 지역 방어는 골밑을 잠근다
    out: { man: -0.8, zone: 1.6, press: 0 }, // 지역 방어는 바깥이 빈다
    motion: { man: -0.7, zone: 0.6, press: 1.5 }, // 빠른 패스가 압박을 뚫는다
    star: { man: 0.9, zone: -0.6, press: -1.1 }, // 1대1에는 강하고, 여럿이 에워싸면 막힌다
  };
  // 상대 전술을 모를 때 쓰는 비율
  const MIX = { off: [['bal', 0.3], ['in', 0.18], ['out', 0.18], ['motion', 0.17], ['star', 0.17]], def: [['man', 0.6], ['zone', 0.22], ['press', 0.18]] };
  // 전술이 공격 효율(100포제션당 득점)에 주는 효과. O: 공격 다섯 명, D: 수비 다섯 명(선수 객체), B: 그 시즌 기준점
  // 팀의 능력이 리그 평균보다 얼마나 좋은지로 정해지고, 한쪽으로 치우치는 값(0.25)이 늘 든다
  function tacticTermFor(O, D, offTac, defTac, B = TACB) {
    const n = (arr, k, c) => { let s = 0; for (const p of arr) s += p.a[k]; return clamp((s / (arr.length || 1) - B[k]) / 40 * c, -2.6, 2.6); };
    let x = (MATCH[offTac.focus] || MATCH.bal)[defTac.def] || 0;
    switch (offTac.focus) {
      case 'in': x += n(O, 'ins', 6.5) - 0.25; break;
      case 'out': x += n(O, 'tp', 4.8) - 0.25; break;
      case 'motion': x += n(O, 'pss', 6) - 0.25; break;
      case 'star': {
        let top = 0; for (const p of O) if (p.ovr > top) top = p.ovr;
        x += clamp((top - B.top) / 6.5, -2.6, 2.6) - 0.25; break;
      }
    }
    switch (defTac.def) {
      case 'zone': x += n(O, 'tp', 3.6) - n(D, 'idef', 3) + 0.15; break;
      case 'press': x += n(O, 'hdl', 6) - n(D, 'spd', 4) + 0.15; break;
    }
    // 리바운드: 공격 가담은 두 번째 기회를 늘리지만(공격 리바운드 능력만큼) 상대 속공을 내준다(상대가 빠를수록 크다).
    // 백코트 우선은 두 번째 기회를 버리는 대신 상대 속공을 막는다.
    if (offTac.reb === 'crash') x += 0.75 + n(O, 'orb', 4.5);
    if (offTac.reb === 'back') x -= 0.55 + n(O, 'orb', 3);
    if (defTac.reb === 'crash') x += 0.9 + n(O, 'spd', 3);
    if (defTac.reb === 'back') x -= 0.45 + n(O, 'spd', 5);
    return x;
  }
  // 출전 시간으로 가중한 팀 평균. 전술 효과는 능력치에 비례하므로 이 평균 하나로 경기 전체의 기댓값을 셀 수 있다
  function profile(players, minutes) {
    const a = {}; let n = 0, top = null, sec = null;
    for (const k of TACK) a[k] = 0;
    for (const p of players) {
      const m = minutes[p.pid] || 0; if (!m) continue;
      n += m; for (const k of TACK) a[k] += p.a[k] * m;
      if (!top || p.ovr > top.p.ovr) { sec = top; top = { p, m }; } else if (!sec || p.ovr > sec.p.ovr) sec = { p, m };
    }
    for (const k of TACK) a[k] /= n || 1;
    const q = top ? Math.min(1, top.m / 48) : 0;
    return { a, ovr: top ? top.p.ovr * q + (sec ? sec.p.ovr : top.p.ovr) * (1 - q) : TACB.top };
  }

  // 선수별 지시가 공격 효율(100포제션당 득점)에 주는 효과: 공격력이 좋은 선수에게 몰수록 오르고, 아무나 쏘게 하면 내려간다
  function instrTermFor(O, B = TACB) {
    let w0 = 0, w1 = 0, a = 0, b = 0, x = 0, any = false;
    for (const r of O) {
      const I = r.ins || NOINS; if (I.u || I.t || I.d) any = true;
      const u0 = r.p.t.usg, u1 = u0 * USE_K[(I.u || 0) + 1];
      w0 += u0; w1 += u1; a += u0 * r.p.o; b += u1 * r.p.o;
      // 3점·돌파를 늘리는 것은 그 능력이 리그 평균보다 좋을 때만, 줄이는 것은 나쁠 때만 이득이다
      if (I.t) x += I.t * (r.p.a.tp - B.tp) / 40 * 0.45 - 0.04;
      if (I.d) x += I.d * (r.p.a.ins - B.ins) / 40 * 0.55 - 0.04;
    }
    if (!any) return 0;
    return clamp((b / (w1 || 1) - a / (w0 || 1)) * 0.55, -1.6, 1.6) + clamp(x, -1.2, 1.2) - 0.1;
  }

  const FIRST = { 'Yao Ming': 'Yao', 'Yi Jianlian': 'Yi', 'Wang Zhizhi': 'Wang', 'Sun Yue': 'Sun', 'Zhou Qi': 'Zhou', 'Yang Hansen': 'Yang', 'Ha Seung-Jin': 'Ha' }; // 성을 앞에 쓰는 이름
  function shortName(name) {
    if (FIRST[name]) return FIRST[name];
    const parts = String(name).split(' ');
    if (parts.length <= 1) return name;
    const last = parts[parts.length - 1];
    if (/^(Jr\.?|Sr\.?|II|III|IV)$/.test(last) && parts.length > 2) return parts[parts.length - 2] + ' ' + last;
    return last;
  }

  class Game {
    // opt: { home:{tid,name,abbr,players,tactics,rotation}, away:{...}, env, playoffs, live, hca }
    constructor(opt) {
      this.env = opt.env;
      this.k = ratesOf(opt.env);
      this.playoffs = !!opt.playoffs;
      this.live = !!opt.live;
      this.hca = opt.hca ?? 3;
      this.neutral = !!opt.neutral;
      this.rubber = opt.rubber ?? 0.003;
      this.autoCoach = opt.autoCoach || [false, false];
      this.brain = opt.brain || null; // 랭크 모드: 상대 감독이 경기 중에 스스로 대응하는 정도(0 없음, 2 상, 3 프로)
      this.hands = opt.hands ?? -1; // 사람이 직접 지휘하는 쪽(작전 시간을 스스로 부른다)
      this.run = { side: -1, pts: 0 }; // 지금 이어지는 연속 득점
      this.record = !!opt.record || this.live; // 장면 기록(코트 시각화·하이라이트)
      this.plays = [];
      this.possCount = 0;
      this.T = [this.prepTeam(opt.home, 0), this.prepTeam(opt.away, 1)];
      this.q = 1; this.clock = 720; this.elapsed = 0;
      this.score = [0, 0];
      this.qScore = [[0, 0, 0, 0], [0, 0, 0, 0]];
      this.poss = Math.random() < 0.5 ? 0 : 1;
      this.firstPoss = this.poss;
      this.done = false;
      this.log = [];
      this.injuries = [];
      this.lead = { changes: 0, max: [0, 0], last: 0 };
      // 이름 겹침 확인
      const counts = {};
      for (const t of this.T) for (const s of t.roster) { const sn = shortName(s.p.name); counts[sn] = (counts[sn] || 0) + 1; }
      for (const t of this.T) for (const s of t.roster) { const sn = shortName(s.p.name); s.nm = counts[sn] > 1 ? s.p.name : sn; }
      if (this.live) this.say(-1, `경기 시작! ${this.T[this.poss].name} 공격으로 시작합니다.`);
    }

    prepTeam(src, side) {
      const avail = src.players.filter(p => !(p.injury && p.injury.days > 0));
      const ins = src.instr || {};
      const tac = Object.assign({ pace: 1, focus: 'bal', def: 'man', reb: 'bal' }, src.tactics || {});
      let rot = src.rotation;
      const ids = new Set(avail.map(p => p.pid));
      let starters, minutes;
      // 사용자가 고정한 선발(출전 시간은 코치 자동이어도 선발은 지킨다)
      const fixed = rot && rot.starters && (rot.fix || !rot.auto) ? rot.starters.filter(id => id != null && ids.has(id)) : null;
      if (!rot || rot.auto || !rot.starters) {
        ({ starters, minutes } = autoRotation(avail, this.playoffs, rot && rot.fix ? fixed : null, this.env.y));
      } else {
        starters = fixed.slice();
        minutes = {};
        let tot = 0;
        for (const p of avail) { minutes[p.pid] = rot.minutes?.[p.pid] ?? 0; tot += minutes[p.pid]; }
        const auto = autoRotation(avail, this.playoffs, fixed, this.env.y);
        if (starters.length < 5) for (const id of auto.starters) if (starters.length < 5 && !starters.includes(id)) starters.push(id);
        if (tot < 200) for (const id in auto.minutes) minutes[id] = Math.max(minutes[id] || 0, auto.minutes[id] * (240 - tot) / 240);
        const sum = Object.values(minutes).reduce((a, b) => a + b, 0) || 1;
        for (const id in minutes) minutes[id] = minutes[id] * 240 / sum;
      }
      // 선발 자리(PG~C)를 정해 두었으면 그 자리로 매치업을 짠다
      const slotPos = {};
      if (fixed && rot.slots) rot.starters.forEach((id, i) => { if (id != null && i < 5) slotPos[id] = R.POS[i]; });
      const roster = avail.map(p => ({
        p, side, nm: p.name, pp: slotPos[p.pid] || p.pos, min: 0, energy: 1, fouls: 0, out: false, onCourt: false, starter: starters.includes(p.pid),
        target: minutes[p.pid] || 0, ins: ins[p.pid] || null,
        w: weightsOf(p, this.k.m),
        s: { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0 },
      }));
      const court = roster.filter(r => r.starter).slice(0, 5);
      for (const r of roster) if (court.length < 5 && !court.includes(r)) court.push(r);
      for (const r of court) r.onCourt = true;
      return {
        tid: src.tid, name: src.name, abbr: src.abbr, tac, roster, court, side,
        tfouls: 0, timeouts: 7, manualSubs: null,
        st: { fb: 0, pitp: 0, second: 0, tovPts: 0, bigLead: 0 },
      };
    }

    // 구조화된 장면 하나(슛·리바운드·턴오버·자유투). 좌표는 하프코트 피트(골대 25, 5.25)
    rec(ev) {
      if (!this.record) return;
      ev.q = this.q; ev.clock = Math.max(0, Math.round(this.clock)); ev.score = this.score.slice(); ev.i = this.plays.length;
      this.plays.push(ev);
    }
    shotLoc(type) {
      const deg = d => d * Math.PI / 180;
      let dist, th;
      if (type === 'rim') { dist = 0.5 + Math.random() * 3.5; th = -80 + Math.random() * 160; }
      else if (type === 'mid') { dist = 8 + Math.random() * 13; th = -75 + Math.random() * 150; }
      else {
        th = -88 + Math.random() * 176;
        if (Math.abs(th) > 68) { const sgn = th > 0 ? 1 : -1; return { x: +(25 + sgn * (22 + Math.random() * 1.3)).toFixed(1), y: +(1 + Math.random() * 12).toFixed(1) }; }
        dist = 23.9 + Math.random() * 2.8;
      }
      return { x: +(25 + dist * Math.sin(deg(th))).toFixed(1), y: +Math.max(1, 5.25 + dist * Math.cos(deg(th))).toFixed(1) };
    }

    say(side, text, kind) {
      if (!this.live) return;
      this.log.push({ q: this.q, clock: Math.max(0, Math.round(this.clock)), side, text, kind: kind || '', score: this.score.slice() });
    }

    // ---------- 능력치 보조 ----------
    oVal(r) { return r.p.o - (1 - r.energy) * 7 - (r.p.moralePen || 0); }
    dVal(r) { return r.p.d - (1 - r.energy) * 4; }

    tempo(t) { return t.tac.pace === 2 ? 0.92 : t.tac.pace === 0 ? 1.09 : 1; }

    tacticTerm(off, def) {
      const B = this.env.lgT;
      return tacticTermFor(off.court.map(r => r.p), def.court.map(r => r.p), off.tac, def.tac, B) + instrTermFor(off.court, B);
    }

    // ---------- 포제션 하나 ----------
    step() {
      if (this.done) return;
      const off = this.T[this.poss], def = this.T[1 - this.poss];
      // 남은 시간이 거의 없으면 제대로 된 공격이 안 된다: 그대로 끝나거나 멀리서 급히 던진다
      this.heave = false;
      if (this.clock < 3.2) {
        if (Math.random() > this.clock / 4.5) { this.tick(this.clock); return this.endPoss(); }
        this.heave = true;
      }
      const meanDur = 2880 / (2 * (this.env.pace || 98)) * (this.tempo(off) * 0.7 + this.tempo(def) * 0.3);
      let dur = clamp(meanDur * (0.55 + 0.9 * Math.random()), 3, 24);
      const margin = this.score[off.side] - this.score[def.side];
      // 막판 고의 파울: 뒤진 팀이 공격 제한 시간(24초) 안에 공을 되찾을 수 없을 때만 끊는다
      const foulAt = margin >= 7 ? 50 : margin >= 4 ? 38 : margin === 3 ? 27 : 24;
      if (this.q >= 4 && margin > 0 && margin <= 9 && this.clock <= foulAt && this.clock > 2) {
        dur = Math.min(this.clock, 2 + Math.random() * 5);
        this.tick(dur);
        this.rec({ t: 'poss', side: off.side, o: off.court.map(r => r.p.pid), d: def.court.map(r => r.p.pid) });
        const fouler = U.wpick(def.court, def.court.map(r => 1 / (1 + r.fouls)));
        this.foul(fouler);
        const shooter = U.wpick(off.court, off.court.map(r => r.p.t.usg));
        this.say(def.side, `${fouler.nm} 작전상 파울`);
        if (this.freeThrows(off, def, shooter, 2, true) && this.clock > 0) this.runPossession(off, def);
        return this.endPoss();
      }
      // 막판 시계 관리: 동점·근소하게 뒤지면 마지막 슛, 앞서면 시간을 다 쓴다
      this.forceThree = false;
      if (this.q >= 4 && this.clock <= 24) {
        if (margin <= 0 && margin >= -3) dur = Math.max(0, this.clock - 1 - Math.random() * 2);
        else if (margin > 0) dur = Math.min(this.clock, 20 + Math.random() * 4);
        if (margin === -3) this.forceThree = true;
      }
      if (dur > this.clock) dur = this.clock;
      this.tick(dur);
      // 장면 재생용: 이 포제션의 공격·수비 다섯 명
      this.rec({ t: 'poss', side: off.side, o: off.court.map(r => r.p.pid), d: def.court.map(r => r.p.pid) });
      this.runPossession(off, def);
      return this.endPoss();
    }

    endPoss() {
      this.T[this.poss].ato = 0;
      this.poss = 1 - this.poss;
      this.possCount++;
      const q0 = this.q;
      if (this.clock <= 0.01) this.endPeriod();
      if (!this.done && this.q === q0) { this.coachTimeout(0); this.coachTimeout(1); }
      // 코치에게 맡긴 쪽은 쿼터가 바뀔 때와 12포제션마다 조정한다
      if (!this.done && HM.Adv && (this.q !== q0 || this.possCount % 12 === 0)) {
        for (const side of [0, 1]) if (this.autoCoach[side]) HM.Adv.autoAdjust(this, side);
      }
      if (!this.done && this.brain && (this.q !== q0 || this.possCount % 8 === 0)) { HM.Rank.watch(this); for (const side of [0, 1]) if (this.brain[side]) HM.Rank.live(this, side, this.brain[side]); }
      if (!this.done) { this.subs(this.T[0]); this.subs(this.T[1]); }
    }

    // ---------- 작전 시간 ----------
    // 한 경기 7번, 4쿼터에는 4번까지, 마지막 3분에는 2번까지. 연장은 2번씩 새로 받는다
    timeoutsLeft(side) { const t = this.T[side]; return this.done ? 0 : this.q === 4 && this.clock <= 180 ? Math.min(t.timeouts, 2 - (t.lateTO || 0)) : t.timeouts; }
    // 부르면 두 팀 다섯 명이 조금 쉬고, 상대의 연속 득점이 끊기고, 부른 팀은 다음 공격을 짜서 나온다
    timeout(side) {
      if (this.timeoutsLeft(side) < 1) return false;
      const t = this.T[side];
      t.timeouts--; if (this.q === 4 && this.clock <= 180) t.lateTO = (t.lateTO || 0) + 1;
      for (const x of this.T) for (const r of x.court) r.energy = Math.min(1, r.energy + 0.03);
      t.ato = 1;
      this.say(side, `${t.name} 작전 시간${this.run.side === 1 - side && this.run.pts >= 7 ? ` — ${this.run.pts}-0으로 밀리던 흐름을 끊습니다` : ''} (${this.timeoutsLeft(side)}번 남음)`, 'time');
      this.run = { side: -1, pts: 0 };
      return true;
    }
    // 코치가 부르는 작전 시간: 상대가 몰아칠 때, 그리고 막판 마지막 공격 앞에서
    coachTimeout(side) {
      if (side === this.hands && !this.autoCoach[side]) return;
      const t = this.T[side], r = this.run, m = this.score[side] - this.score[1 - side];
      if (r.side === 1 - side && r.pts >= 8 && (this.q >= 4 || t.timeouts > 3) && Math.random() < (r.pts >= 12 ? 0.9 : 0.4)) this.timeout(side);
      else if (this.q >= 4 && this.clock <= 24 && this.clock > 3 && this.poss === side && m <= 0 && m >= -3) this.timeout(side);
    }

    tick(sec) {
      sec = Math.min(sec, this.clock);
      this.clock -= sec; this.elapsed += sec;
      for (const t of this.T) {
        const press = t.tac.def === 'press' ? 1.2 : 1;
        const tempo = t.tac.pace === 2 ? 1.08 : t.tac.pace === 0 ? 0.94 : 1;
        for (const r of t.roster) {
          if (r.onCourt) {
            r.min += sec;
            r.energy = Math.max(0.3, r.energy - sec * 0.00056 * (1.65 - r.p.a.sta / 100) * press * tempo);
          } else r.energy = Math.min(1, r.energy + sec * 0.0012);
        }
      }
    }

    endPeriod() {
      if (this.live) this.say(-1, this.q <= 4 ? `${this.q}쿼터 종료 (${this.T[0].abbr} ${this.score[0]} : ${this.score[1]} ${this.T[1].abbr})` : `연장 ${this.q - 4}차 종료`, 'period');
      if (this.q >= 4 && this.score[0] !== this.score[1]) { this.done = true; return; }
      this.q++;
      this.run = { side: -1, pts: 0 }; // 쿼터 사이에 흐름이 끊긴다
      this.clock = this.q <= 4 ? 720 : 300;
      if (this.q > 4) { this.qScore[0].push(0); this.qScore[1].push(0); }
      for (const t of this.T) {
        t.tfouls = 0; t.ato = 0;
        if (this.q === 4) t.timeouts = Math.min(t.timeouts, 4); else if (this.q > 4) t.timeouts = 2;
        for (const r of t.roster) r.energy = Math.min(1, r.energy + (this.q === 3 ? 0.3 : 0.1));
      }
      this.poss = (this.q === 2 || this.q === 3) ? 1 - this.firstPoss : this.firstPoss;
      if (this.q > 4) this.poss = Math.random() < 0.5 ? 0 : 1;
    }

    addPts(side, n, r) {
      this.score[side] += n;
      if (this.run.side === side) this.run.pts += n; else this.run = { side, pts: n };
      const qi = this.q - 1;
      this.qScore[side][qi] = (this.qScore[side][qi] || 0) + n;
      r.s.pts += n;
      for (const x of this.T[side].court) x.s.pm += n;
      for (const x of this.T[1 - side].court) x.s.pm -= n;
      const lead = this.score[0] - this.score[1];
      const sign = Math.sign(lead);
      if (sign !== 0 && this.lead.last !== 0 && sign !== this.lead.last) this.lead.changes++;
      if (sign !== 0) this.lead.last = sign;
      if (lead > this.lead.max[0]) this.lead.max[0] = lead;
      if (-lead > this.lead.max[1]) this.lead.max[1] = -lead;
    }

    foul(r) {
      r.s.pf++; r.fouls++;
      this.T[r.side].tfouls++;
      if (r.fouls >= 6) {
        r.out = true;
        this.say(r.side, `${r.nm} 6반칙 퇴장`, 'bad');
      }
    }

    // 목표 득점 효율(포제션당 점수)
    target(off, def) {
      let o = 0, d = 0;
      for (const r of off.court) o += this.oVal(r);
      for (const r of def.court) d += this.dVal(r);
      const e = this.env;
      let t = e.ortg / 100 + CAL + STRENGTH * ((o - (e.lgO || 0)) - (d - (e.lgD || 0))) / 100;
      if (!this.neutral) t += (off.side === 0 ? 1 : -1) * this.hca / 200;
      t += this.tacticTerm(off, def) / 100;
      if (off.ato) t += 0.04; // 작전 시간 뒤 짜고 나온 공격
      // 크게 앞선 쪽은 느슨해지고 뒤진 쪽은 몰아친다
      const m = this.score[off.side] - this.score[def.side];
      t -= this.rubber * clamp(m, -30, 30);
      return clamp(t, 0.6, 1.6);
    }

    // 슛을 고르는 사람과 슛 종류, 기대값 계산에 쓰는 표
    shotTable(off, def) {
      const O = off.court, D = def.court;
      const So = O.slice().sort((a, b) => POSN[a.pp] - POSN[b.pp]);
      const Sd = D.slice().sort((a, b) => POSN[a.pp] - POSN[b.pp]);
      const bestRim = D.reduce((m, r) => Math.max(m, r.p.a.idef), 0);
      const e = this.env;
      const tpBase = e.tpp > 0 ? e.tpp : 0.30, base = BASE(e);
      const late = this.q >= 4 && this.clock < 150 && Math.abs(this.score[0] - this.score[1]) <= 6;
      const f3 = (off.tac.focus === 'out' ? 1.25 : off.tac.focus === 'in' ? 0.8 : 1) * (def.tac.def === 'zone' ? 1.12 : 1);
      const fr = (off.tac.focus === 'in' ? 1.18 : off.tac.focus === 'out' ? 0.9 : 1) * (def.tac.def === 'zone' ? 0.88 : 1) * (def.tac.def === 'press' ? 1.06 : 1);
      const star = off.tac.focus === 'star';
      const motion = off.tac.focus === 'motion';
      const rows = [];
      let usum = 0;
      for (let i = 0; i < So.length; i++) {
        const r = So[i], a = r.p.a, t = r.p.t;
        const mdef = Sd[i] || Sd[0];
        const I = r.ins || NOINS;
        let u = Math.pow(t.usg, star ? 1.45 : motion ? 1.02 : SHARE) * (0.6 + 0.4 * r.energy) * USE_K[(I.u || 0) + 1];
        usum += u;
        let s3 = t.r3 * f3 * THREE_K[(I.t || 0) + 1]; if (e.tpp === 0) s3 = 0;
        s3 = clamp(s3, 0, 0.92);
        let sr = (1 - s3) * clamp(t.rim * fr * DRIVE_K[(I.d || 0) + 1], 0.05, 0.95);
        let sm = 1 - s3 - sr;
        const fatigue = -(1 - r.energy) * 0.45;
        const clutch = late ? (a.cmp - 55) / 45 * 0.12 : 0;
        const rimDef = 0.6 * mdef.p.a.idef + 0.4 * bestRim;
        const load = -LOAD * (t.usg - 0.2);
        const L = {
          rim: logit(base.rim) + load + (a.ins - 55) / 45 * 0.5 - (rimDef - 55) / 45 * 0.35 + fatigue + clutch,
          mid: logit(base.mid) + load + (a.mid - 55) / 45 * 0.5 - (mdef.p.a.pdef - 55) / 45 * 0.25 + fatigue + clutch,
          three: logit(tpBase) + 0.12 + load + (a.tp - 55) / 45 * 0.5 - (mdef.p.a.pdef - 55) / 45 * 0.22 + fatigue + clutch,
        };
        const cs = sr * FOULC.rim + sm * FOULC.mid + s3 * FOULC.three || 1;
        const fbase = t.ftr * FTR / 2.2 / cs;
        const f = { rim: Math.min(0.45, fbase * FOULC.rim), mid: Math.min(0.3, fbase * FOULC.mid), three: Math.min(0.1, fbase * FOULC.three) };
        const q = clamp(0.40 + 0.0055 * a.ft, 0.3, 0.95);
        rows.push({ r, u, sh: { rim: sr, mid: sm, three: s3 }, L, f, q, mdef });
      }
      for (const row of rows) row.u /= usum;
      return rows;
    }

    // λ(로짓 보정)에 따른 기대 득점
    expPPP(rows, lam, tov, oreb) {
      let S = 0, M = 0;
      for (const row of rows) {
        for (const k of ['rim', 'mid', 'three']) {
          const sh = row.sh[k]; if (sh <= 0) continue;
          const p = sigmoid(row.L[k] + lam), f = row.f[k], v = PTS[k];
          const pts = p * (v + f * row.q) + (1 - p) * f * v * row.q;
          S += row.u * sh * pts;
          M += row.u * sh * (1 - p) * (1 - f);
        }
      }
      return (1 - tov) * S / (1 - (1 - tov) * M * oreb) + 0.02;
    }

    runPossession(off, def) {
      const O = off.court, D = def.court;
      const e = this.env;
      const rows = this.shotTable(off, def);
      const avg = (arr, k) => arr.reduce((s, r) => s + r.p.a[k], 0) / arr.length;
      const hdlU = rows.reduce((s, row) => s + row.u * row.r.p.a.hdl, 0);
      let tovL = logit(clamp(e.tov || 0.135, 0.08, 0.2)) + (avg(D, 'stl') - 55) / 45 * 0.3 - (hdlU - 55) / 45 * 0.35 - (avg(O, 'iq') - 55) / 45 * 0.15;
      if (def.tac.def === 'press') tovL += 0.18;
      if (off.tac.pace === 2) tovL += 0.05;
      const tov = sigmoid(tovL);
      let orebL = logit(clamp(e.orb || 0.28, 0.15, 0.4)) + (avg(O, 'orb') - 55) / 45 * 0.9 - (avg(D, 'drb') - 55) / 45 * 0.9;
      if (off.tac.reb === 'crash') orebL += 0.3;
      if (off.tac.reb === 'back') orebL -= 0.3;
      const oreb = sigmoid(orebL);
      // λ 찾기
      const tgt = this.target(off, def);
      let lo = -3, hi = 3;
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        if (this.expPPP(rows, mid, tov, oreb) < tgt) lo = mid; else hi = mid;
      }
      const lam = (lo + hi) / 2 - (this.heave ? 1.5 : 0);
      this.cycle(off, def, rows, lam, this.heave ? 0.02 : tov, oreb, 0);
    }

    cycle(off, def, rows, lam, tov, oreb, n) {
      const O = off.court, D = def.court;
      // 턴오버
      if (Math.random() < (n ? tov * 0.6 : tov)) {
        const row = U.wpick(rows, rows.map(x => x.u * (130 - x.r.p.a.hdl)));
        const r = row.r; r.s.tov++;
        let st = null;
        if (Math.random() < clamp(this.k.stl * D.reduce((s, x) => s + x.w.stl, 0), 0.2, 0.9)) {
          st = U.wpick(D, D.map(x => x.w.stl));
          st.s.stl++;
          this.say(off.side, `${r.nm} 턴오버 (스틸: ${st.nm})`, 'tov');
        } else this.say(off.side, `${r.nm} 턴오버`, 'tov');
        this.rec({ t: 'tov', side: off.side, pid: r.p.pid, stl: st ? st.p.pid : null });
        return;
      }
      // 슈팅 아닌 파울(보너스면 자유투)
      if (Math.random() < 0.045) {
        const fouler = U.wpick(D, D.map(x => 140 - x.p.a.iq));
        this.foul(fouler);
        if (this.T[def.side].tfouls >= 5) {
          const row = U.wpick(rows, rows.map(x => x.u));
          this.say(def.side, `${fouler.nm} 파울 — 보너스 자유투`);
          this.afterFT(this.freeThrows(off, def, row.r, 2, true), off, def, rows, lam, tov, oreb, n);
          return;
        }
        this.tick(2);
      }
      const row = this.forceThree ? U.wpick(rows, rows.map(x => x.u * Math.pow(x.r.p.a.tp, 2))) : U.wpick(rows, rows.map(x => x.u));
      const r = row.r;
      let type = U.wpick(['rim', 'mid', 'three'], [row.sh.rim * (n ? 1.6 : 1), row.sh.mid, row.sh.three * (n ? 0.7 : 1)]);
      if ((this.forceThree || (this.heave && !n)) && this.env.tpp > 0) type = 'three';
      const fouled = Math.random() < row.f[type];
      const p = sigmoid(row.L[type] + lam + (n && type === 'rim' ? 0.15 : 0));
      const made = Math.random() < p;
      const v = PTS[type];
      const loc = this.record ? this.shotLoc(type) : null;
      if (made) {
        r.s.fgm++; r.s.fga++; if (type === 'three') { r.s.tpm++; r.s.tpa++; }
        this.addPts(off.side, v, r);
        if (n) off.st.second += v;
        if (type === 'rim') off.st.pitp += 2;
        // 어시스트
        const others = O.filter(x => x !== r);
        const pAst = clamp(ASTB[type] * this.k.ast * others.reduce((s, x) => s + x.w.pss, 0) + (off.tac.focus === 'motion' ? 0.06 : 0) - (n ? 0.25 : 0), 0.05, 0.95);
        let ast = null;
        if (others.length && Math.random() < pAst) {
          ast = U.wpick(others, others.map(x => Math.pow(x.w.pss, 1.12)));
          ast.s.ast++;
        }
        const dunk = type === 'rim' && r.p.a.ath > 72 && r.p.hgt >= 198 && Math.random() < 0.45;
        this.rec(Object.assign({ t: 'shot', side: off.side, pid: r.p.pid, type, made: true, pts: v, ast: ast ? ast.p.pid : null, dunk, put: !!n && type === 'rim', and1: fouled }, loc));
        if (this.live) {
          const verb = type === 'three' ? '3점슛 성공!' : type === 'mid' ? '중거리 점프슛 성공' : (dunk ? '덩크!' : n ? '풋백 득점' : '골밑 득점');
          this.say(off.side, `${r.nm} ${verb}${ast ? ` (어시스트 ${ast.nm})` : ''}`, type === 'three' ? 'three' : 'score');
        }
        if (fouled) {
          const fl = row.mdef; this.foul(fl);
          this.say(def.side, `앤드원! ${fl.nm} 파울`);
          this.afterFT(this.freeThrows(off, def, r, 1, true), off, def, rows, lam, tov, oreb, n);
        }
        return;
      }
      if (fouled) {
        const fl = type === 'rim' ? U.wpick(D, D.map(x => x === row.mdef ? 3 : x.p.a.idef / 40)) : row.mdef;
        this.foul(fl);
        this.rec(Object.assign({ t: 'shot', side: off.side, pid: r.p.pid, type, made: false, fouled: true }, loc));
        this.say(def.side, `${fl.nm} 슈팅 파울 — ${r.nm} 자유투 ${v}개`);
        this.afterFT(this.freeThrows(off, def, r, v, true), off, def, rows, lam, tov, oreb, n);
        return;
      }
      r.s.fga++; if (type === 'three') r.s.tpa++;
      // 블록
      let blocked = false;
      if (Math.random() < Math.min(0.6, BLK[type] * this.k.blk * D.reduce((s, x) => s + x.w.blk, 0))) {
        const b = U.wpick(D, D.map(x => Math.pow(x.w.blk, 1.08)));
        b.s.blk++; blocked = b;
        this.say(def.side, `${b.nm} 블록! (${r.nm}의 ${type === 'three' ? '3점슛' : '슛'})`, 'block');
      } else if (this.live) {
        this.say(off.side, `${r.nm} ${type === 'three' ? '3점슛 빗나감' : type === 'mid' ? '점프슛 실패' : '레이업 실패'}`, 'miss');
      }
      this.rec(Object.assign({ t: 'shot', side: off.side, pid: r.p.pid, type, made: false, blk: blocked ? blocked.p.pid : null }, loc));
      this.rebound(off, def, rows, lam, tov, oreb * (blocked ? 0.75 : 1) * (type === 'three' ? 1.08 : 1), n);
    }

    rebound(off, def, rows, lam, tov, oreb, n) {
      const O = off.court, D = def.court;
      if (Math.random() < oreb && n < 3) {
        const rb = U.wpick(O, O.map(x => x.w.orb));
        if (Math.random() < 0.93) rb.s.orb++;
        this.rec({ t: 'reb', side: off.side, pid: rb.p.pid, off: true });
        this.say(off.side, `${rb.nm} 공격 리바운드`, 'oreb');
        this.tick(Math.min(this.clock, 2 + Math.random() * 4));
        if (this.clock <= 0) return;
        this.cycle(off, def, rows, lam, tov, oreb, n + 1);
      } else {
        const rb = U.wpick(D, D.map(x => x.w.drb));
        if (Math.random() < 0.905) rb.s.drb++;
        this.rec({ t: 'reb', side: def.side, pid: rb.p.pid, off: false });
      }
    }

    // 자유투 k개. 마지막 것이 빗나가 공격 리바운드를 잡으면 true를 돌려준다(공격 계속)
    freeThrows(off, def, r, k, liveBall) {
      let made = 0, last = false;
      const q = clamp(0.40 + 0.0055 * r.p.a.ft + (this.q >= 4 && this.clock < 120 ? (r.p.a.cmp - 60) / 45 * 0.03 : 0), 0.3, 0.96);
      for (let i = 0; i < k; i++) {
        r.s.fta++;
        last = Math.random() < q;
        if (last) { r.s.ftm++; made++; this.addPts(off.side, 1, r); }
      }
      this.rec({ t: 'ft', side: off.side, pid: r.p.pid, k, made });
      if (this.live) this.say(off.side, `${r.nm} 자유투 ${k}개 중 ${made}개 성공`, 'ft');
      if (!liveBall || last) return false;
      // 마지막 자유투 실패: 리바운드 다툼
      if (Math.random() < 0.12) {
        const rb = U.wpick(off.court, off.court.map(x => x.w.orb));
        rb.s.orb++;
        this.rec({ t: 'reb', side: off.side, pid: rb.p.pid, off: true });
        this.say(off.side, `${rb.nm} 공격 리바운드`, 'oreb');
        return true;
      }
      const rb = U.wpick(def.court, def.court.map(x => x.w.drb));
      if (Math.random() < 0.905) rb.s.drb++;
      this.rec({ t: 'reb', side: def.side, pid: rb.p.pid, off: false });
      return false;
    }
    // 자유투 뒤 공격 리바운드를 잡았으면 이어서 공격한다
    afterFT(kept, off, def, rows, lam, tov, oreb, n) {
      if (!kept || n >= 3) return;
      this.tick(Math.min(this.clock, 2 + Math.random() * 4));
      if (this.clock > 0) this.cycle(off, def, rows, lam, tov, oreb, n + 1);
    }

    // ---------- 선수 교체 ----------
    subs(t) {
      const remainQ = this.clock;
      const elapsed = this.elapsed;
      const margin = this.score[t.side] - this.score[1 - t.side];
      const late = this.q >= 4 && remainQ <= 300 && Math.abs(margin) <= 12;
      const garbage = this.q >= 4 && ((remainQ <= 480 && Math.abs(margin) >= 24) || (remainQ <= 300 && Math.abs(margin) >= 18));
      const avail = t.roster.filter(r => !r.out);
      if (avail.length < 5) {
        // 다섯이 안 되면 퇴장 선수라도 넣는다
        for (const r of t.roster) if (avail.length < 5 && !avail.includes(r)) avail.push(r);
      }
      // 수동 교체 요청
      if (t.manualSubs) {
        const want = t.manualSubs.map(id => avail.find(r => r.p.pid === id)).filter(Boolean);
        t.manualSubs = null;
        if (want.length === 5) return this.setCourt(t, want);
      }
      if (t.lockCourt && t.court.every(r => !r.out)) return;
      // 코치나 감독이 방금 바꾼 다섯 명은 잠시 그대로 둔다
      if (t.holdUntil && this.elapsed < t.holdUntil && t.court.every(r => !r.out)) return;
      const score = r => {
        const tw = r.target / 4;
        const exp = r.target / 48 * (elapsed / 60);
        const deficit = exp - r.min / 60;
        let s = tw + deficit * 1.1 + (r.energy - 0.85) * 32;
        if (r.onCourt) s += 1.8;
        if (late) s += tw * 1.2 - (r.energy - 0.85) * 18;
        if (garbage && r.target >= 26) s -= 18;
        if (garbage && r.target < 12) s += 4;
        if (r.target <= 0.5 && !garbage) s -= 20;
        const fq = this.q <= 4 ? this.q : 4;
        if (!late && this.q < 4 && r.fouls >= fq + 1) s -= 7;
        return s;
      };
      const ranked = avail.map(r => ({ r, s: score(r) })).sort((a, b) => b.s - a.s);
      let pick = ranked.slice(0, 5).map(x => x.r);
      const isG = r => r.p.pos === 'PG' || r.p.pos === 'SG' || r.p.a.hdl >= 72;
      const isB = r => r.p.pos === 'C' || r.p.pos === 'PF' || r.p.hgt >= 208;
      if (!pick.some(isG)) { const c = ranked.slice(5).find(x => isG(x.r)); if (c) pick[4] = c.r; }
      if (!pick.some(isB)) { const c = ranked.slice(5).find(x => isB(x.r)); if (c) pick[pick.length - 1 === 4 && isG(pick[4]) ? 3 : 4] = c.r; }
      this.setCourt(t, pick);
    }

    setCourt(t, pick) {
      const outs = t.court.filter(r => !pick.includes(r));
      const ins = pick.filter(r => !t.court.includes(r));
      if (!outs.length) return;
      for (const r of outs) r.onCourt = false;
      for (const r of ins) r.onCourt = true;
      t.court = pick.slice();
      if (this.live && ins.length) this.say(t.side, `교체: ${ins.map(r => r.nm).join(', ')} 투입 / ${outs.map(r => r.nm).join(', ')} 벤치`, 'sub');
    }

    // 부상 확인(경기 후 리그에서 반영)
    checkInjuries() {
      for (const t of this.T) {
        let hurt = false;
        for (const r of t.court) if (!r.out && Math.random() < 0.00023 * (r.p.injK || 1)) {
          r.out = true; r.hurt = true; hurt = true;
          this.injuries.push(r.p.pid);
          this.say(t.side, `${r.nm} 부상으로 코트를 떠납니다`, 'bad');
        }
        if (hurt && !this.done) this.subs(t);
      }
    }

    play() {
      let guard = 0;
      while (!this.done && guard++ < 2000) { this.step(); this.checkInjuries(); }
      return this.result();
    }

    // 생중계용: 한 포제션 진행
    next() {
      if (this.done) return null;
      const before = this.log.length;
      this.step(); this.checkInjuries();
      return this.log.slice(before);
    }

    result() {
      const teams = this.T.map(t => ({
        tid: t.tid,
        pts: this.score[t.side],
        q: this.qScore[t.side].slice(),
        players: t.roster.map(r => Object.assign({ pid: r.p.pid, min: Math.round(r.min), gs: r.starter ? 1 : 0 }, r.s)),
        st: t.st,
      }));
      const res = { teams, ot: Math.max(0, this.q - 4), injuries: this.injuries, lead: this.lead, plays: this.record ? this.plays : null };
      if (this.brain) res.tac = HM.Rank.mainTac(this); // 랭크 모드: 가장 오래 쓴 전술(다음 상대가 참고한다)
      return res;
    }
  }

  // FM식 평점(게임 스코어 기반, 4.0~10.0)
  function rating(s) {
    if (!s.min) return null;
    const gmsc = s.pts + 0.4 * s.fgm - 0.7 * s.fga - 0.4 * (s.fta - s.ftm) + 0.7 * s.orb + 0.3 * s.drb + s.stl + 0.7 * s.ast + 0.7 * s.blk - 0.4 * s.pf - s.tov;
    const perMin = s.min / 60;
    return clamp(6.0 + gmsc / 9 + (s.pm || 0) / 50 - (perMin < 8 ? 0.2 : 0), 3.5, 10);
  }

  HM.Sim = { Game, autoRotation, leagueBase, rating, shortName, tacticTermFor, instrTermFor, profile, MATCH, MIX, TACB };
})();
