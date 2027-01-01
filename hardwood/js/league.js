// 리그 만들기와 선수 도우미
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, R = HM.Ratings, F = HM.Fin;
  const D = () => globalThis.HM_DATA;

  // ---------- 실제 데이터 접근 ----------
  let snapIndex = null;
  function snapsOf(rid) { return (D().snaps[rid]) || []; }
  function snapAt(rid, y) {
    if (!snapIndex) {
      snapIndex = new Map();
      for (const [rid2, list] of Object.entries(D().snaps)) {
        const m = new Map(); for (const s of list) m.set(s[0], s); snapIndex.set(rid2, m);
      }
    }
    const m = snapIndex.get(rid); return m ? m.get(y) || null : null;
  }
  function decodeSnap(s) {
    return { a: R.decode(s[3]), t: { usg: s[4] / 1000, r3: s[5] / 1000, rim: s[6] / 1000, ftr: s[7] / 1000 }, pos: s[2] };
  }
  const snapOvr = s => { const x = decodeSnap(s); return R.ovr(x.a, x.t); };

  // 실제 커리어 최고치(잠재력). 아직 뛰는 젊은 선수는 나이에 따른 성장 몫을 더한다.
  const peakCache = new Map();
  function realPeak(rid) {
    if (peakCache.has(rid)) return peakCache.get(rid);
    const list = snapsOf(rid);
    let best = 0, any = 0;
    for (const s of list) {
      const o = snapOvr(s); any = Math.max(any, o);
      if (s[8] * s[10] / 10 >= 500) best = Math.max(best, o);
    }
    if (!best) best = any - 1;
    const last = list[list.length - 1];
    if (last && last[0] >= D().last - 1) {
      const age = last[19];
      const g = age <= 19 ? 11 : age >= 28 ? 0 : [11, 9, 7.5, 6, 4.5, 3.2, 2, 1, 0.4][age - 19];
      best = Math.max(best, snapOvr(last) + g * (0.6 + 0.8 * U.hrand(rid + 'pk')));
    }
    peakCache.set(rid, best);
    return best;
  }

  // ---------- 선수 도우미 ----------
  const P = {};
  P.update = p => {
    p.o = R.obpm(p.a, p.t); p.d = R.dbpm(p.a);
    p.ovr = Math.round(R.bpmToOvr(p.o + p.d) * 10) / 10;
    if (p.pa < p.ovr) p.pa = p.ovr;
  };
  P.age = (p, y) => Math.floor(y + 0.085 - p.born);
  P.ovr = p => Math.round(p.ovr);
  P.pot = p => Math.round(Math.max(p.ovr, p.pa));
  // AI 감독이 보는 성장 여지: 실제 잠재력(p.pa)은 내 화면과 내 코치만 본다.
  // AI는 누구나 아는 나이, 지금 능력, 지명(예상) 순위로 그 또래의 평균만큼 자란다고 어림한다
  const ROOM = { 18: 8, 19: 7.2, 20: 6.6, 21: 5.5, 22: 3.8, 23: 2.8, 24: 2.4, 25: 2 };
  P.guess = (p, age) => {
    const r = p.prospect && (p.prospect.realPick || p.prospect.mockRank || p.prospect.fakeRank), k = p.draft && p.draft.pick;
    let room = r ? Math.max(3.5, 9.6 - 1.5 * Math.log(r)) : age <= 18 ? 8 : ROOM[age] || 2;
    if (!r && age <= 23) room += !k || k > 30 ? -0.8 : k <= 5 ? 1.5 : k <= 14 ? 0.5 : 0;
    return Math.min(99, p.ovr + room);
  };
  // 화면용 잠재력(실제 잠재력에 선수별 약간의 오차)
  P.potShown = (p, G) => {
    const age = P.age(p, G.season);
    if (age >= 29) return Math.round(p.ovr);
    const noise = (U.hrand(p.pid + 'pot') - 0.5) * (p.tid === G.userTid ? 3 : 6);
    return Math.round(U.clamp(Math.max(p.ovr, p.pa + noise), p.ovr, 99));
  };
  P.stars = v => U.clamp(Math.round((v - 50) / 9 * 2) / 2, 0.5, 5);

  // ---------- 이름 만들기(가상의 신인) ----------
  const FN = ('James John Michael David Chris Marcus Jalen Jaylen Tyrese Darius Malik Isaiah Elijah Caleb Cameron Jordan Trey Devin Andre Jamal Kevin ' +
    'Brandon Justin Tyler Aaron Kyle Ryan Derrick Terrence Damian Dejounte Keegan Bryce Cole Grant Reed Miles Noah Liam Ethan Mason Lucas Owen ' +
    'Nikola Luka Bogdan Dario Jonas Domantas Rudy Evan Nicolas Victor Alperen Lauri Kristaps Dennis Josh Bennedict Amen Ausar Scoot Brice Dyson ' +
    'Jabari Paolo Chet Keyonte Jaden Kobe Tari Jett Kel Taj Zion Ja Desmond Mikal Anfernee Trae Deni Franz Moritz Killian Ousmane Zaccharie ' +
    'Yuki Rui Kai Hyun Min Jae Tae Andrés Mateo Diego Facundo Leandro Santi Joel Pascal Giannis Thanasis Kostas Shai Dillon Fred Kawhi Paul ' +
    'Donovan Kemba Collin Coby Patrick Walker Harrison Quentin Tobias Wendell Marvin DeAndre Gary Gradey Brandin Toumani Khris Kris Tre').split(' ');
  const LN = ('Johnson Williams Brown Jones Davis Miller Wilson Moore Taylor Anderson Thomas Jackson White Harris Martin Thompson Robinson Clark ' +
    'Lewis Walker Allen Young King Wright Scott Green Baker Adams Nelson Hill Mitchell Carter Roberts Turner Phillips Campbell Parker Evans ' +
    'Edwards Collins Stewart Morris Rogers Reed Cook Morgan Bell Murphy Bailey Cooper Richardson Cox Howard Ward Peterson Gray James Watson ' +
    'Brooks Kelly Sanders Price Bennett Wood Barnes Ross Henderson Coleman Jenkins Perry Powell Long Patterson Hughes Washington Butler Simmons ' +
    'Foster Bryant Alexander Russell Griffin Hayes Myers Ford Hamilton Graham Sullivan Wallace West Cole Jordan Reynolds Ellis Harrison Gibson ' +
    'McDonald Marshall Owens Holmes Freeman Wells Webb Tucker Porter Hunter Hicks Crawford Henry Boyd Mason Warren Dixon Ramos Burns Gordon ' +
    'Petrović Jovanović Marković Bogdanović Šarić Valančiūnas Sabonis Dončević Nurkić Hezonja Kalinić Fernández Martínez García Rodríguez López ' +
    'Diallo Traoré Koné Sissoko Ndiaye Diop Okafor Okeke Adebayo Olawale Mensah Nwosu Antetokounmpo Papadopoulos Schröder Wagner Hartenstein ' +
    'Kim Lee Park Choi Yoon Tanaka Watanabe Hachimura Kawamura Zhou Wang Dubois Lefebvre Fournier Coulibaly Sarr Batum Gobert Wembanyama').split(' ');
  function genName(G) {
    for (let i = 0; i < 20; i++) {
      const n = U.pick(FN) + ' ' + U.pick(LN);
      if (!G.nameSet || !G.nameSet[n]) { if (G.nameSet) G.nameSet[n] = 1; return n; }
    }
    return U.pick(FN) + ' ' + U.pick(LN) + ' Jr.';
  }

  const TPL = {
    PG: { ins: 50, mid: 58, tp: 60, ft: 70, pss: 72, hdl: 74, orb: 30, pdef: 60, idef: 30, stl: 62, blk: 28, drb: 35, iq: 58, cmp: 55, ldr: 52, wrk: 58, spd: 74, ath: 58, str: 35, sta: 62 },
    SG: { ins: 55, mid: 60, tp: 62, ft: 70, pss: 52, hdl: 60, orb: 35, pdef: 58, idef: 35, stl: 56, blk: 35, drb: 40, iq: 55, cmp: 55, ldr: 50, wrk: 58, spd: 67, ath: 62, str: 42, sta: 62 },
    SF: { ins: 58, mid: 57, tp: 56, ft: 66, pss: 48, hdl: 50, orb: 45, pdef: 56, idef: 48, stl: 50, blk: 45, drb: 52, iq: 54, cmp: 55, ldr: 50, wrk: 58, spd: 58, ath: 63, str: 52, sta: 62 },
    PF: { ins: 64, mid: 52, tp: 45, ft: 62, pss: 42, hdl: 40, orb: 62, pdef: 45, idef: 60, stl: 42, blk: 60, drb: 66, iq: 54, cmp: 55, ldr: 50, wrk: 58, spd: 46, ath: 62, str: 66, sta: 60 },
    C: { ins: 68, mid: 45, tp: 30, ft: 56, pss: 40, hdl: 32, orb: 72, pdef: 35, idef: 70, stl: 38, blk: 72, drb: 74, iq: 54, cmp: 55, ldr: 50, wrk: 58, spd: 38, ath: 60, str: 74, sta: 58 },
  };
  const HGT = { PG: 189, SG: 196, SF: 201, PF: 206, C: 211 };
  const TEND = { PG: [0.22, 0.45, 0.36, 0.24], SG: [0.21, 0.48, 0.38, 0.24], SF: [0.19, 0.44, 0.46, 0.25], PF: [0.18, 0.33, 0.6, 0.27], C: [0.17, 0.12, 0.8, 0.32] };

  // 가상의 선수 하나 만들기. ovr/pa 목표에 능력치를 맞춘다.
  function genPlayer(G, o) {
    const pos = o.pos || U.wpick(R.POS, [1, 1, 1, 1, 0.9]);
    const tpl = TPL[pos];
    const a = {};
    for (const k of R.KEYS) a[k] = U.clamp(tpl[k] + U.gauss(0, 9), 5, 95);
    const eraTp = (envFor(G.season).tpar || 0.4) / 0.42;
    const [usg, r3, rim, ftr] = TEND[pos];
    const t = {
      usg: U.clamp(usg + (o.ovr - 72) * 0.004 + U.gauss(0, 0.025), 0.1, 0.36),
      r3: U.clamp(r3 * eraTp + U.gauss(0, 0.08) + (a.tp - 55) / 300, 0, 0.85),
      rim: U.clamp(rim + U.gauss(0, 0.08), 0.12, 0.9),
      ftr: U.clamp(ftr + U.gauss(0, 0.07), 0.08, 0.6),
    };
    const tgt = R.ovrToBpm(o.ovr);
    const split = 0.6 + U.gauss(0, 0.08);
    R.fitTo(a, t, tgt * split, tgt * (1 - split));
    const age = o.age ?? 21;
    const hgt = Math.round(HGT[pos] + U.gauss(0, 3.5));
    const p = {
      pid: G.nextPid++, rid: null, name: o.name || genName(G), born: G.season - age - Math.random() * 0.9 + 0.1,
      hgt, wgt: Math.round(hgt * 0.5 - 2 + U.gauss(0, 5)), pos, college: o.college || '', hof: 0,
      draft: null, tid: o.tid ?? -1, a, t, contract: null, injury: null, stats: [], awards: [], morale: 65, dev: 0,
      yearsPro: o.yearsPro || 0, pa: o.pa || o.ovr,
    };
    P.update(p);
    p.pa = Math.max(p.ovr, o.pa || p.ovr);
    return p;
  }

  function bornOf(bio, s) {
    if (bio && bio[1]) {
      const [y, m, d] = bio[1].split('-').map(Number);
      return y + ((m - 1) * 30.4 + d) / 365;
    }
    return s ? s[0] - s[19] - 0.4 : 2000;
  }

  // 실제 선수 만들기(그 시즌 스냅샷 기준)
  function makeReal(G, rid, s, tid) {
    const bio = D().players[rid] || [rid];
    const x = decodeSnap(s);
    const p = {
      pid: G.nextPid++, rid, name: bio[0], born: bornOf(bio, s),
      hgt: bio[2] || HGT[x.pos], wgt: bio[3] || Math.round((bio[2] || HGT[x.pos]) * 0.5), pos: x.pos, college: bio[4] || '', hof: bio[5] || 0,
      draft: bio[8] ? { year: bio[8][0], round: bio[8][1], pick: bio[8][2], abbr: bio[8][3] } : null,
      tid, a: x.a, t: x.t, contract: null, injury: null, stats: [], awards: [], morale: 65, dev: 0,
      yearsPro: Math.max(0, (s[20] || 1) - 1), pa: 0, realFrom: bio[6] || s[0], realTo: bio[7] || s[0],
    };
    if (G.season > s[0]) p.yearsPro += 1; // 지난 시즌 기록으로 만든 선수는 한 해를 더 쉰 셈
    P.update(p);
    p.pa = Math.max(p.ovr, realPeak(rid));
    G.ridMap[rid] = p.pid;
    G.players[p.pid] = p;
    return p;
  }

  function envFor(y) {
    const d = D();
    const s = d.seasons[Math.min(Math.max(y, d.first), d.last)];
    return s ? s.env : d.seasons[d.last].env;
  }

  // ---------- 신인 드래프트 후보 ----------
  function pickCurve(pick) {
    // 지명 순위별 대략적인 신인 능력/잠재력
    const ovr = 74 - Math.log(pick) * 3.2 + U.gauss(0, 2.5);
    const pa = ovr + 4 + Math.max(0, 12 - pick * 0.3) * (0.3 + Math.random() * 0.9) + U.gauss(0, 3);
    return { ovr: U.clamp(ovr, 55, 78), pa: U.clamp(pa, 58, 96) };
  }
  function makeDraftClass(G, year) {
    const d = D();
    const list = d.drafts[year] || [];
    const made = [];
    for (const [pick, round, tm, rid] of list) {
      if (G.ridMap[rid] !== undefined) continue;
      const snaps = snapsOf(rid);
      const bio = d.players[rid] || [rid];
      let p;
      if (snaps.length && snaps[0][0] >= year + 1) {
        const s = snaps[0];
        p = makeReal(G, rid, s, -2);
        const gap = s[0] - (year + 1);
        if (gap > 0) { // 해외 등에서 늦게 데뷔
          const tgt = R.ovrToBpm(Math.max(50, p.ovr - 1.8 * gap)) - (p.o + p.d);
          R.fitTo(p.a, p.t, p.o + tgt * 0.65, p.d + tgt * 0.35); P.update(p);
        }
        p.born = Math.min(p.born, year - 18.5);
      } else if (!snaps.length) {
        const recent = year >= d.last - 1;
        const c = pickCurve(pick);
        const ovr = recent ? c.ovr : U.clamp(c.ovr - 6 - Math.random() * 4, 48, 66);
        const pa = recent ? c.pa : U.clamp(ovr + 3 + Math.random() * 6, 52, 70);
        p = genPlayer(G, { ovr, pa, age: 20 + Math.random() * 2.5, name: bio[0], college: bio[4] || '' });
        p.rid = rid; G.ridMap[rid] = p.pid; p.tid = -2;
        G.players[p.pid] = p;
      } else continue; // 지명 전부터 뛴 경우(드묾)
      p.draft = null;
      p.prospect = { year, realPick: pick, realRound: round, realTeam: tm };
      p.yearsPro = 0;
      made.push(p);
    }
    // 아직 열리지 않은 드래프트: 지금 모의 드래프트에 오른 실제 후보들(순위가 높을수록 좋지만 편차가 있다)
    const mock = !list.length && d.now && d.now.prospects && d.now.prospects[year] || [];
    for (const [rank, name, pos, hgt, wgt, school, age] of mock) {
      const c = pickCurve(rank);
      const p = genPlayer(G, { ovr: c.ovr, pa: c.pa, age: 20, name, pos, college: school });
      p.hgt = hgt; p.wgt = wgt; p.born = year + 0.48 - age;
      p.tid = -2; p.prospect = { year, realPick: null, mockRank: rank };
      G.players[p.pid] = p; made.push(p);
    }
    // 부족하면 가상의 유망주로 채운다(실제 자료가 없는 미래 드래프트 포함)
    const need = Math.max(0, (list.length || mock.length ? 64 : 72) - made.length);
    for (let i = 0; i < need; i++) {
      const known = list.length || mock.length;
      const rank = known ? (mock.length ? 61 : 45) + i : i + 1;
      const c = pickCurve(rank);
      const p = genPlayer(G, { ovr: known ? c.ovr - 3 : c.ovr, pa: known ? c.pa - 4 : c.pa, age: 19.2 + Math.random() * 3.3 });
      p.tid = -2; p.prospect = { year, realPick: null, fakeRank: known ? rank : null };
      G.players[p.pid] = p; made.push(p);
    }
    return made;
  }

  // ---------- 새 리그 ----------
  const BIG = { NYK: 1, LAL: 1, CHI: 0.9, BOS: 0.85, GSW: 0.85, LAC: 0.8, BRK: 0.8, PHI: 0.75, DAL: 0.7, HOU: 0.7, MIA: 0.7, TOR: 0.7, ATL: 0.6, WAS: 0.6, PHO: 0.6, DET: 0.6, DEN: 0.55, MIN: 0.5, OKC: 0.4, POR: 0.5, SAC: 0.45, ORL: 0.5, CLE: 0.5, IND: 0.45, MIL: 0.45, CHO: 0.45, SAS: 0.5, UTA: 0.4, MEM: 0.4, NOP: 0.4 };

  function teamFromRow(row, tid, d) {
    const [abbr, name, fr, conf, div, w, l] = row;
    return {
      tid, abbr, name, ko: d.ko[name] || name, fr, conf, div, colors: d.colors[abbr] || ['#555', '#ccc'],
      tactics: { pace: 1, focus: 'bal', def: 'man', reb: 'bal' }, rotation: { auto: true, starters: [], minutes: {} },
      pop: BIG[fr] ?? 0.5, hype: 0.5, cash: 0, seasons: {}, lastReal: [w, l], strategy: 'mid',
    };
  }

  function create(opt) {
    const d = D();
    const Y = opt.startYear;
    const G = {
      v: 1, startYear: Y, season: Y, phase: 'preseason', date: `${Y - 1}-10-01`, userTid: null,
      manager: { name: opt.managerName || '감독' }, settings: { prog: opt.prog || 'real', autosave: true },
      teams: [], players: {}, ridMap: {}, nextPid: 1, nameSet: {},
      schedule: [], games: {}, picks: [], dead: [], inbox: [], news: [], history: {}, nextMsg: 1,
      board: { conf: 60, exp: null }, playoffs: null, draft: null, fa: null, stats: {}, records: {},
    };
    const rows = d.seasons[Y].teams;
    rows.forEach((row, i) => G.teams.push(teamFromRow(row, i, d)));
    const byAbbr = {}; G.teams.forEach(t => { byAbbr[t.abbr] = t; });
    const byFr = {}; G.teams.forEach(t => { byFr[t.fr] = t; });
    G.userTid = (byAbbr[opt.userAbbr] || G.teams[0]).tid;
    for (const t of G.teams) {
      const prev = d.seasons[Y - 1]?.teams.find(r => r[2] === t.fr);
      t.hype = prev ? U.clamp(prev[5] / (prev[5] + prev[6]) * 1.1 - 0.05, 0.1, 0.95) : 0.5;
      if (prev) t.prevReal = [prev[5], prev[6]];
    }

    // 가장 최근 시즌은 실제 소식(이적·부상·무소속)을 얹는다. roster: 'latest'(기본) / 'open'(개막 당시)
    const now = d.now && d.now.season === Y ? d.now : null;
    const latest = !!now && opt.roster !== 'open';
    const con = now && now.money ? now.money.con : {}; // 실제 계약표: 정식 계약이면 연봉 배열, 투웨이면 0
    if (now) G.rosterBase = latest ? 'latest' : 'open';
    const teamOf = ab => ab ? byAbbr[ab] || byFr[ab] : null;
    const minutesIn = {};
    // 15명을 고를 때의 순서: 그 시즌 출전 시간 + 앞뒤 시즌 출전 시간 일부 + 능력(부상으로 몇 경기만 뛴 주전이 빠지지 않게)
    const minsOf = z => z ? z[8] * z[10] / 10 : 0;
    const keep = (p, list, s, extra = 0) => minsOf(s) + (s ? (s[9] || 0) * 5 : 0) + 0.35 * minsOf(list.find(x => x[0] === Y - 1)) + 0.2 * minsOf(list.find(x => x[0] === Y + 1)) + Math.max(0, p.ovr - 71) * 45 + extra + (con[p.rid] ? (con[p.rid][1] ? 9000 : -600) : 0);
    // 이번 시즌 기록이 없는 선수: 팀에 있지만 못 뛰는 선수(부상 등), 나중에 계약한 선수, 무소속
    const addAbsent = (rid, prev) => {
      const h = now.hold[rid], mv = now.moves[rid], c = con[rid] && con[rid][1] ? con[rid][0] : '';
      if (!h && mv === undefined && !c && !(prev && prev[0] === Y - 1 && prev[19] <= 36 && prev[8] * prev[10] / 10 > 250)) return;
      const team = teamOf(latest && mv !== undefined ? mv : h ? h[0] : c);
      let p;
      if (prev) p = makeReal(G, rid, prev, team ? team.tid : -1);
      else { // 이번에 지명된 신인인데 아직 뛰지 못한 선수
        const bio = d.players[rid] || [rid], dr = bio[8] || [Y - 1, 2, 55, h[0]];
        const k = pickCurve(dr[2]), body = h[3] || [];
        p = genPlayer(G, { ovr: k.ovr, pa: k.pa, age: 20.5 + Math.random() * 1.5, name: bio[0], pos: body[0], college: bio[4] || '', tid: team ? team.tid : -1 });
        if (body[1]) { p.hgt = body[1]; p.wgt = body[2]; }
        if (h[4]) p.born = bornOf([0, h[4]]);
        p.rid = rid; p.draft = { year: dr[0], round: dr[1], pick: dr[2], abbr: dr[3] };
        G.ridMap[rid] = p.pid; G.players[p.pid] = p;
      }
      if (h && h[1] && h[2] > G.date) p.injury = { type: h[1], days: U.dayDiff(G.date, h[2]) };
      if (team) minutesIn[p.pid] = keep(p, snapsOf(rid), null, h && h[1] ? 420 : mv !== undefined ? 200 : 60);
    };
    // 그 시즌에 뛴 선수
    for (const [rid, list] of Object.entries(d.snaps)) {
      if (now && now.gone[rid] !== undefined) continue;
      const s = list.find(x => x[0] === Y);
      if (s) {
        const tms = s[1].split('/');
        let ab = latest ? tms[tms.length - 1] : tms[0];
        if (latest && now.moves[rid] !== undefined) ab = now.moves[rid];
        const team = teamOf(ab);
        const p = makeReal(G, rid, s, team ? team.tid : -1);
        minutesIn[p.pid] = keep(p, list, s);
        continue;
      }
      if (now) { addAbsent(rid, list[list.length - 1]); continue; }
      // 시작 시즌을 통째로 쉰 선수(부상 등): 다음 시즌 팀으로, 시즌 결장 처리
      const prev = list.find(x => x[0] === Y - 1);
      if (!prev) continue;
      const next = list.find(x => x[0] > Y);
      if (next && next[0] <= Y + 2) {
        const team = byFr[(d.seasons[next[0]]?.teams.find(r => r[0] === next[1].split('/')[0]) || [])[2]];
        const p = makeReal(G, rid, prev, team ? team.tid : -1);
        if (team) p.injury = { type: '시즌 결장(장기 부상·개인 사정)', days: U.dayDiff(G.date, `${Y}-06-25`), out: true };
        minutesIn[p.pid] = keep(p, list, null, 300);
      }
    }
    if (now) for (const rid of Object.keys(now.hold)) if (G.ridMap[rid] === undefined && !snapsOf(rid).length) addAbsent(rid, null);

    // 로스터 15명 제한: 실제 출전 시간이 적은 선수부터 자유계약으로
    const cutReal = []; // 실제 계약이 있는데 15명에 들지 못한 선수: 팀이 남은 연봉을 문다
    for (const t of G.teams) {
      const ps = Object.values(G.players).filter(p => p.tid === t.tid).sort((a, b) => (minutesIn[b.pid] || 0) - (minutesIn[a.pid] || 0));
      ps.slice(15).forEach(p => { p.tid = -1; if (con[p.rid] && con[p.rid][1] && latest) cutReal.push([t.tid, p, con[p.rid]]); });
    }
    // 계약(무소속 선수는 계약이 없다)
    for (const p of Object.values(G.players)) { if (p.tid >= 0) initContract(G, p, Y); else p.contract = null; }
    if (now && now.money) {
      realMoney(G, now, latest);
      for (const [tid, p, [, sal, o]] of cutReal) { const n = o && o.includes('T') ? Math.max(1, o.indexOf('T')) : sal.length; G.dead.push({ tid, pid: p.pid, name: p.name, amt: sal[0], y0: Y, sal: sal.slice(0, n), exp: Y + n - 1, mode: 'waive' }); p.lastTid = tid; }
    } else spreadPay(G, Y);
    for (const t of G.teams) t.cash = Math.round(F.cap(Y) * (0.06 + 0.2 * t.pop) / 10) * 10; // 구단이 쌓아 둔 자금
    // 드래프트 지명권(4년치)
    for (const t of G.teams) for (let y = Y; y < Y + 4; y++) addPicks(G, t, y);
    // 최신 시즌: 이미 거래된 지명권의 지금 주인
    if (now && now.picks) for (const [y, rounds] of Object.entries(now.picks)) for (const [rd, own] of Object.entries(rounds)) for (const [from, to] of Object.entries(own)) {
      const k = G.picks.find(x => x.season === +y && x.round === +rd && G.teams[x.orig].abbr === from), t = byAbbr[to];
      if (k && t) k.tid = t.tid;
    }
    // 올 시즌 드래프트 후보
    makeDraftClass(G, Y);
    for (const p of Object.values(G.players)) if (p.tid !== -2) p.yearsPro = p.yearsPro || 0;
    for (const p of Object.values(G.players)) G.nameSet[p.name] = 1;
    return G;
  }

  // 한 시즌의 지명권 두 장(리그 징계로 없어진 1라운드 지명권은 만들지 않는다)
  function addPicks(G, t, y) {
    const lost = D().now && D().now.forfeit && G.startYear === D().now.season && D().now.forfeit[t.abbr] || [];
    for (const rd of [1, 2]) {
      if (rd === 1 && lost.includes(y)) continue;
      if (!G.picks.some(k => k.season === y && k.round === rd && k.orig === t.tid)) G.picks.push({ id: `${y}-${rd}-${t.tid}`, season: y, round: rd, orig: t.tid, tid: t.tid });
    }
  }

  // 자료 기준 시즌의 실제 계약(연봉은 해마다 다르고 옵션이 있다). 표에 없으면 null
  function realContract(p, y) {
    const n = D().now, c = p.rid && n && n.season === y && n.money ? n.money.con[p.rid] : null;
    if (!c) return null;
    if (!c[1]) return { amt: Math.round(F.minSal(y, 0) / 2), exp: y, tw: 1 }; // 투웨이: 신인 최저의 절반
    const dr = p.draft, sal = c[1].slice(), k = { amt: sal[0], exp: y + sal.length - 1, y0: y, sal };
    if (c[2]) k.o = c[2];
    if (dr && dr.round === 1 && y - dr.year <= 4 && sal.length <= 4) k.rookie = true;
    return k;
  }
  // 자료 기준 시즌의 잔여 연봉, 트레이드 예외, 이미 쓴 미드레벨, 오간 현금, 하드캡
  function realMoney(G, now, latest) {
    const M = now.money, Y = now.season, at = ab => G.teams.find(t => t.abbr === ab), open = U.addDays(`${Y - 1}-10-20`, 366);
    for (const [ab, list] of Object.entries(M.dead)) for (const [rid, name, sal] of list) {
      const t = at(ab), pid = G.ridMap[rid]; if (!t || pid !== undefined && G.players[pid].tid === t.tid) continue;
      G.dead.push({ tid: t.tid, pid, name, amt: sal[0], y0: Y, sal: sal.slice(), exp: Y + sal.length - 1, mode: 'waive', off: 1 });
    }
    for (const t of G.teams) {
      const [k, used] = M.mle[t.abbr] || ['nt', 0], cash = M.cash[t.abbr] || [0, 0], x = { y: Y, nt: 0, tp: 0, room: 0, bae: M.bae.used[t.abbr] || 0, under: k === 'room', sent: cash[0], recv: cash[1], hard: M.hard[1].includes(t.abbr) ? 1 : M.hard[2].includes(t.abbr) ? 2 : 0 };
      x[k] = used; t.exc = x;
      t.tpe = (M.tpe[t.abbr] || []).filter(e => latest || e[1] <= open).map(e => ({ a: e[0], u: e[1], n: e[2] }));
      t.baeY = x.bae ? Y : M.bae.last.includes(t.abbr) ? Y - 1 : undefined;
      t.taxY = M.rep.includes(t.abbr) ? [Y - 3, Y - 2, Y - 1] : [];
    }
  }

  // 몸값으로 만든 계약은 강팀·약팀의 연봉 총액 차이가 실제보다 커지므로, 팀마다 리그 평균 쪽으로 당긴다
  function spreadPay(G, y) {
    const c = F.cap(y), r = G.teams.map(t => F.payroll(G, t.tid, y) / c), avg = U.avg(r);
    G.teams.forEach((t, i) => {
      const ps = Object.values(G.players).filter(p => p.tid === t.tid && p.contract && !p.contract.rookie && p.contract.amt > F.minSal(y, p.yearsPro) * 1.3), sum = U.sum(ps.map(p => p.contract.amt)) / c;
      if (!sum) return;
      const k = U.clamp(1 + (avg - r[i]) * 0.42 / sum, 0.6, 1.6);
      for (const p of ps) {
        const q = p.contract, m = U.clamp(k, F.minSal(y, p.yearsPro) / q.amt, Math.max(1, F.maxSal(y, p.yearsPro) * 1.05 / q.amt)), f = v => Math.round(v * m / 10) * 10;
        q.amt = f(q.amt); if (q.sal) q.sal = q.sal.map(f);
      }
    });
  }

  function initContract(G, p, y) {
    if (p.tid === -2) return;
    const real = realContract(p, y);
    if (real) { p.contract = real; return; }
    if (p.rid && D().now && D().now.season === y && D().now.money && G.startYear === y) { p.contract = { amt: F.minSal(y, p.yearsPro), exp: y }; return; }
    const age = P.age(p, y), dr = p.draft, n = dr ? y - dr.year : -1;
    if (dr && dr.round === 1 && n >= 1 && dr.pick <= 30) {
      const c = F.rookieDeal(dr.pick, dr.year + 1);
      if (c.exp >= y) { p.contract = F.sync(c, y); return; }
    }
    if (dr && dr.round === 2 && n >= 1) {
      const c = F.secondDeal(dr.pick, dr.year + 1);
      if (c.exp >= y && p.ovr < 76) { p.contract = F.sync(c, y); return; }
    }
    const mv = F.marketValue(p, y, age);
    const yrs = age <= 24 ? U.randInt(1, 4) : age <= 30 ? U.randInt(1, 5) : age <= 33 ? U.randInt(1, 3) : U.randInt(1, 2);
    const amt = Math.max(F.minSal(y, p.yearsPro), Math.round(mv * (0.7 + Math.random() * 0.5) / 10) * 10);
    p.contract = F.makeContract(y, amt, yrs, Math.min(0.08, F.raise(y, false)));
  }

  // ---------- 조회 ----------
  const L = {};
  L.team = (G, tid) => G.teams[tid];
  L.roster = (G, tid) => Object.values(G.players).filter(p => p.tid === tid);
  L.fas = G => Object.values(G.players).filter(p => p.tid === -1);
  L.prospects = G => Object.values(G.players).filter(p => p.tid === -2);
  L.env = (G) => {
    const base = Object.assign({}, envFor(G.season)); base.y = G.season;
    if (G.lgAdj) {
      if (!G.lgAdj.q || !G.lgAdj.t) { const b = lgBase(G); G.lgAdj.q = G.lgAdj.q || b.q; G.lgAdj.t = b.t; } // 예전 저장에는 없다
      base.lgO = G.lgAdj.o; base.lgD = G.lgAdj.d; base.lgQ = G.lgAdj.q; base.lgT = G.lgAdj.t;
    }
    return base;
  };
  L.tname = (G, tid) => tid >= 0 ? G.teams[tid].ko : tid === -1 ? '자유계약' : tid === -2 ? '드래프트 후보' : '은퇴';
  L.rec = (G, tid, y) => {
    const t = G.teams[tid];
    y = y ?? G.season;
    return t.seasons[y] || (t.seasons[y] = { w: 0, l: 0, hw: 0, hl: 0, pf: 0, pa: 0, cw: 0, cl: 0, dw: 0, dl: 0, streak: 0, last: [], seed: null, po: -1 });
  };
  // 리그 평균 공헌도(경기 엔진 기준점)
  const lgBase = G => HM.Sim.leagueBase(G.teams.map(t => L.roster(G, t.tid).filter(p => !(p.injury && p.injury.days > 0))), G.season);
  L.computeLgAdj = G => { G.lgAdj = lgBase(G); };
  // 전술 효과의 기준점(그 시즌 코트 위 평균 능력)
  L.tacBase = G => { if (!G.lgAdj) L.computeLgAdj(G); else if (!G.lgAdj.t) G.lgAdj.t = lgBase(G).t; return G.lgAdj.t; };
  // 팀 전력(상위 8명 가중)
  L.strength = (G, tid) => {
    const ps = L.roster(G, tid).filter(p => !(p.injury && p.injury.days > 20)).sort((a, b) => b.ovr - a.ovr).slice(0, 10);
    const w = [0.17, 0.155, 0.14, 0.125, 0.11, 0.09, 0.075, 0.06, 0.045, 0.03];
    let s = 0; ps.forEach((p, i) => { s += p.ovr * w[i]; });
    return s;
  };

  HM.L = Object.assign(L, { create, addPicks, makeDraftClass, makeReal, genPlayer, genName, initContract, snapAt, snapsOf, decodeSnap, realPeak, envFor, pickCurve, teamFromRow });
  HM.P = P;
})();
