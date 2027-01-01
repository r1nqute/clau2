// 시즌 속 행사: NBA컵, 올스타, 이달의 선수·감독, 확장 드래프트
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, P = HM.P, AI = HM.AI, Sim = HM.Sim;
  const S = () => HM.Season;
  const D = () => globalThis.HM_DATA;
  const nm = (G, tid) => G.teams[tid].ko;
  const wdOnOrAfter = (d, wd) => { for (let i = 0; i < 7; i++) { if (new Date(d + 'T12:00:00Z').getUTCDay() === wd) return d; d = U.addDays(d, 1); } return d; };

  // =====================================================================
  // NBA컵 (2023-24 시즌부터): 조별 리그는 정규시즌 경기를 겸하고, 8강부터는 별도 경기
  // =====================================================================
  const cupOn = G => G.season >= 2024 && G.teams.length >= 30;
  const CUP_KO = { qf: '8강', sf: '준결승', f: '결승' };

  function cupDates(y) {
    const c0 = wdOnOrAfter(`${y - 1}-10-30`, 5); // 10월 말~11월 금요일 다섯 번
    return { nights: [0, 7, 14, 21, 28].map(n => U.addDays(c0, n)), qf: U.addDays(c0, 39), sf: U.addDays(c0, 43), f: U.addDays(c0, 46) };
  }
  // 조 추첨: 지난 시즌 성적으로 바구니를 나누고, 바구니마다 한 팀씩 세 조에 넣는다
  function drawCup(G) {
    const y = G.season;
    const pct = t => { const r = t.seasons[y - 1]; if (r && r.w + r.l) return r.w / (r.w + r.l); if (t.prevReal) return t.prevReal[0] / Math.max(1, t.prevReal[0] + t.prevReal[1]); return 0.3; };
    const groups = [];
    for (const c of ['E', 'W']) {
      const list = G.teams.filter(t => t.conf === c && !(t.since > y)).sort((a, b) => pct(b) - pct(a));
      const gs = ['A', 'B', 'C'].map(k => ({ conf: c, name: `${c === 'E' ? '동부' : '서부'} ${k}조`, tids: [] }));
      for (let i = 0; i < list.length; i += 3) {
        const pot = U.shuffle(list.slice(i, i + 3));
        const order = U.shuffle([0, 1, 2]).sort((a, b) => gs[a].tids.length - gs[b].tids.length);
        pot.forEach((t, k) => gs[order[k]].tids.push(t.tid));
      }
      groups.push(...gs);
    }
    G.cup = { y, groups, dates: cupDates(y), ko: null, champ: null };
  }
  // 일정에 넣을 조별 리그 경기: 밤마다 [홈, 원정] 목록
  function cupPlan(G) {
    if (!cupOn(G)) { G.cup = null; return null; }
    drawCup(G);
    const { nights, qf, sf, f } = G.cup.dates;
    const perNight = nights.map(() => []);
    for (const g of G.cup.groups) {
      // 돌려 붙이기(원형 대진)
      const t = g.tids.slice(); if (t.length % 2) t.push(null);
      const m = t.length;
      for (let r = 0; r < m - 1 && r < nights.length; r++) {
        for (let i = 0; i < m / 2; i++) {
          const a = t[i], b = t[m - 1 - i];
          if (a === null || b === null) continue;
          perNight[r].push((r + i) % 2 ? [a, b] : [b, a]);
        }
        t.splice(1, 0, t.pop());
      }
    }
    return { nights, games: perNight, blackout: [qf, sf, f] };
  }
  const cupGroupGames = G => G.schedule.filter(g => g.cup === 'g');
  // 조 순위: 승수 → 득실차 → 다득점
  function cupStandings(G, group) {
    const row = {}; for (const tid of group.tids) row[tid] = { tid, w: 0, l: 0, pf: 0, pa: 0 };
    for (const g of cupGroupGames(G)) {
      if (!g.played || !row[g.h] || !row[g.a]) continue;
      const hw = g.hs > g.as;
      row[g.h].pf += g.hs; row[g.h].pa += g.as; row[g.a].pf += g.as; row[g.a].pa += g.hs;
      row[hw ? g.h : g.a].w++; row[hw ? g.a : g.h].l++;
    }
    const pc = r => r.w / Math.max(1, r.w + r.l);
    return Object.values(row).sort((a, b) => pc(b) - pc(a) || b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf);
  }
  function insertGame(G, g) {
    let i = G.schedule.findIndex(x => x.date > g.date);
    if (i < 0) i = G.schedule.length;
    G.schedule.splice(i, 0, g);
    return g;
  }
  function koGame(G, stage, h, a, conf, slot) {
    const g = insertGame(G, { gid: G.nextGid++, date: G.cup.dates[stage], h, a, type: 'cup', cup: stage, conf, slot, neutral: stage === 'f', played: false });
    return g.gid;
  }
  const byGid = (G, gid) => G.schedule.find(g => g.gid === gid);
  const winner = g => g.hs > g.as ? g.h : g.a, loser = g => g.hs > g.as ? g.a : g.h;

  function cupAfterDay(G) {
    const c = G.cup; if (!c || c.y !== G.season || c.champ !== null) return;
    if (!c.ko) {
      const gg = cupGroupGames(G);
      if (!gg.length || gg.some(g => !g.played)) return;
      c.ko = { seeds: {}, qf: [], sf: [], f: null };
      const diff = r => r.pf - r.pa;
      for (const conf of ['E', 'W']) {
        const tables = c.groups.filter(g => g.conf === conf).map(g => cupStandings(G, g));
        const win = tables.map(t => t[0]).sort((a, b) => b.w - a.w || diff(b) - diff(a));
        const wild = tables.map(t => t[1]).sort((a, b) => b.w - a.w || diff(b) - diff(a))[0];
        const s = [...win, wild].map(r => r.tid);
        c.ko.seeds[conf] = s;
        c.ko.qf.push(koGame(G, 'qf', s[0], s[3], conf, 0), koGame(G, 'qf', s[1], s[2], conf, 1));
      }
      const mine = ['E', 'W'].some(k => c.ko.seeds[k].includes(G.userTid));
      S().news(G, `NBA컵 8강 확정: ${['E', 'W'].map(k => c.ko.seeds[k].map(t => G.teams[t].abbr).join('·')).join(' / ')}`, { type: 'cup' });
      S().tell(G, 'cup8', c.ko);
      if (mine) S().msg(G, 'NBA컵 8강 진출!', `${U.josa(nm(G, G.userTid), '이/가')} NBA컵 조별 리그를 통과했습니다. 8강은 <b>${U.fmtDate(c.dates.qf)}</b>에 열립니다.<br><a class="lnk" href="#/standings/cup">NBA컵 대진 보기</a>`, { type: 'season' });
      return;
    }
    const all = ids => ids.length && ids.every(id => byGid(G, id).played);
    if (!c.ko.sf.length && all(c.ko.qf)) {
      for (const conf of ['E', 'W']) {
        const w = c.ko.qf.map(id => byGid(G, id)).filter(g => g.conf === conf).map(winner);
        const sd = t => c.ko.seeds[conf].indexOf(t);
        w.sort((a, b) => sd(a) - sd(b));
        c.ko.sf.push(koGame(G, 'sf', w[0], w[1], conf, 0));
      }
      return;
    }
    if (c.ko.sf.length && c.ko.f === null && all(c.ko.sf)) {
      const w = c.ko.sf.map(id => winner(byGid(G, id)));
      const rp = t => { const r = L.rec(G, t); return r.w / Math.max(1, r.w + r.l); };
      w.sort((a, b) => rp(b) - rp(a));
      c.ko.f = koGame(G, 'f', w[0], w[1], 'F', 0);
      if (w.includes(G.userTid)) S().msg(G, 'NBA컵 결승 진출!', `${U.josa(nm(G, G.userTid), '이/가')} NBA컵 결승에 올랐습니다. 결승은 중립 구장에서 <b>${U.fmtDate(c.dates.f)}</b>에 열립니다.`, { type: 'season' });
      return;
    }
    if (c.ko.f !== null && byGid(G, c.ko.f).played) {
      const g = byGid(G, c.ko.f), W = winner(g), Lz = loser(g);
      c.champ = W;
      const box = G.games[g.gid], side = box && box.res.teams.find(t => t.tid === W);
      const best = side && side.players.filter(x => x.min).sort((a, b) => (b.rat || 0) - (a.rat || 0))[0];
      const mvp = best && G.players[best.pid];
      const h = G.history[G.season] = G.history[G.season] || {};
      h.cup = { champ: W, runner: Lz, name: nm(G, W), score: `${Math.max(g.hs, g.as)}-${Math.min(g.hs, g.as)}`, mvp: mvp ? mvp.pid : null };
      for (const p of L.roster(G, W)) p.awards.push({ s: G.season, k: 'CUP' });
      if (mvp) mvp.awards.push({ s: G.season, k: 'CUPMVP' });
      G.teams[W].hype = U.clamp(G.teams[W].hype + 0.04, 0.05, 0.98);
      S().news(G, `NBA컵 우승: ${nm(G, W)} (${h.cup.score} ${nm(G, Lz)}${mvp ? `, MVP ${mvp.name}` : ''})`, { type: 'champ' });
      S().tell(G, 'cup', { w: W, l: Lz, score: h.cup.score, mvp, x: best });
      if (W === G.userTid) {
        G.board.conf = U.clamp(G.board.conf + 6, 0, 100);
        S().msg(G, 'NBA컵 우승!', `${U.josa(nm(G, W), '이/가')} ${U.josa(nm(G, Lz), '을/를')} ${h.cup.score}로 꺾고 <b>NBA컵</b>을 들어 올렸습니다.${mvp ? `<br>대회 MVP: <b>${mvp.name}</b>` : ''}<br>이사회 신뢰도가 올랐습니다.`, { type: 'champ' });
      } else if (Lz === G.userTid) S().msg(G, 'NBA컵 준우승', `결승에서 ${nm(G, W)}에게 졌지만, 이사회는 준우승을 좋게 보고 있습니다.`, { type: 'season' }), G.board.conf = U.clamp(G.board.conf + 2, 0, 100);
    }
  }

  // =====================================================================
  // 올스타: 2월 1일 발표, 2월 중순 휴식기에 경기
  // =====================================================================
  function starScore(G, p) {
    const s = S().seasonLine(p, G.season); if (!s || s.gp < 20) return -1;
    const rec = L.rec(G, p.tid), wp = rec.w / Math.max(1, rec.w + rec.l);
    return (s.rat / s.gp) * 9 + p.ovr * 0.5 + wp * 14 + s.pts / s.gp * 0.5 + (s.ast + s.orb + s.drb) / s.gp * 0.15;
  }
  const starPool = (G, c, days) => Object.values(G.players).filter(p => p.tid >= 0 && G.teams[p.tid].conf === c && !(p.injury && p.injury.days > days))
    .map(p => ({ p, s: starScore(G, p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  function pickAllStars(G) {
    const y = G.season; const out = {};
    for (const c of ['E', 'W']) {
      const pool = starPool(G, c, 25);
      const slot = p => p.pos === 'PG' || p.pos === 'SG' ? 'G' : 'F';
      const start = [], need = { G: 2, F: 3 };
      for (const x of pool) { const k = slot(x.p); if (need[k] > 0) { need[k]--; start.push(x.p); } if (start.length === 5) break; }
      const rest = pool.map(x => x.p).filter(p => !start.includes(p)).slice(0, 7);
      out[c] = { start: start.map(p => p.pid), bench: rest.map(p => p.pid) };
      for (const p of [...start, ...rest]) p.awards.push({ s: y, k: 'AS' });
    }
    const h = G.history[y] = G.history[y] || {};
    h.allStar = out;
    const line = c => `<b>${c === 'E' ? '동부' : '서부'}</b> 선발: ${out[c].start.map(id => G.players[id].name).join(', ')}<br>후보: ${out[c].bench.map(id => G.players[id].name).join(', ')}`;
    const mine = ['E', 'W'].flatMap(c => [...out[c].start, ...out[c].bench]).filter(id => G.players[id].tid === G.userTid);
    S().msg(G, `${y} 올스타 명단 발표`, `${mine.length ? `우리 선수 <b>${mine.map(id => G.players[id].name).join(', ')}</b> 선수가 올스타에 뽑혔습니다!<br><br>` : ''}${line('E')}<br><br>${line('W')}`, { type: 'award', pids: mine });
    for (const id of mine) { const p = G.players[id]; p.morale = U.clamp((p.morale ?? 60) + 8, 0, 100); }
    S().news(G, `${y} 올스타 명단 발표`, { type: 'award' });
    S().tell(G, 'allstar', out);
  }
  function playAllStar(G) {
    const y = G.season, h = G.history[y]; if (!h || !h.allStar || h.allStar.score) return;
    // 다친 선수는 다음 순위 선수로 바꾼다(대체 선수도 올스타로 남는다)
    for (const c of ['E', 'W']) {
      const a = h.allStar[c], ids = [...a.start, ...a.bench];
      const out = ids.filter(id => { const p = G.players[id]; return !p || (p.injury && p.injury.days > 0); });
      if (!out.length) continue;
      const add = starPool(G, c, 0).map(x => x.p).filter(p => !ids.includes(p.pid)).slice(0, out.length);
      a.bench.push(...add.map(p => p.pid)); a.repl = add.map(p => p.pid);
      for (const p of add) {
        p.awards.push({ s: y, k: 'AS' });
        if (p.tid === G.userTid) S().msg(G, `올스타 대체 선발: ${p.name}`, `부상 선수를 대신해 <b>${U.esc(p.name)}</b> 선수가 ${c === 'E' ? '동부' : '서부'} 올스타에 뽑혔습니다.`, { type: 'award', pid: p.pid });
      }
    }
    const team = c => ({ tid: c === 'E' ? -11 : -12, name: c === 'E' ? '동부 올스타' : '서부 올스타', abbr: c === 'E' ? 'EST' : 'WST', players: [...h.allStar[c].start, ...h.allStar[c].bench].map(id => G.players[id]).filter(p => p && !(p.injury && p.injury.days > 0)), tactics: { pace: 2, focus: 'motion', def: 'man', reb: 'bal' }, rotation: { auto: true } });
    const te = team('E'), tw = team('W'); if (te.players.length < 8 || tw.players.length < 8) return;
    const env = L.env(G); env.ortg = (env.ortg || 110) + 14; // 올스타전은 수비가 느슨하다
    const g = new Sim.Game({ home: te, away: tw, env, neutral: true, hca: 0 });
    g.checkInjuries = () => {};
    const res = g.play();
    const w = res.teams[0].pts > res.teams[1].pts ? 0 : 1;
    const best = res.teams[w].players.filter(x => x.min).map(x => ({ x, r: x.pts + x.ast * 1.2 + (x.orb + x.drb) * 0.7 })).sort((a, b) => b.r - a.r)[0].x;
    const mvp = G.players[best.pid];
    h.allStar.score = [res.teams[0].pts, res.teams[1].pts]; h.allStar.mvp = best.pid;
    mvp.awards.push({ s: y, k: 'ASMVP' });
    S().news(G, `올스타전: ${w ? '서부' : '동부'} ${Math.max(...h.allStar.score)}-${Math.min(...h.allStar.score)} 승리, MVP ${mvp.name}(${best.pts}점 ${best.orb + best.drb}리바운드 ${best.ast}어시스트)`, { type: 'award' });
    S().tell(G, 'asg', { w, hi: Math.max(...h.allStar.score), lo: Math.min(...h.allStar.score), mvp, x: best });
  }

  // =====================================================================
  // 이달의 선수·감독 (12~4월 1일, 지난달 성적)
  // =====================================================================
  function monthly(G) {
    const y = G.season, prev = U.addDays(G.date, -1).slice(0, 7);
    const mon = {}; const rec = {};
    // 11월은 10월 개막 뒤 경기까지 함께 센다
    const inMonth = d => d.slice(0, 7) === prev || (prev.endsWith('-11') && d.slice(5, 7) === '10');
    for (const g of G.schedule) if (g.played && g.type === 'reg' && inMonth(g.date)) {
      mon[g.gid] = 1;
      const hw = g.hs > g.as;
      for (const [t, won] of [[g.h, hw], [g.a, !hw]]) { const r = rec[t] = rec[t] || { w: 0, l: 0 }; won ? r.w++ : r.l++; }
    }
    if (!Object.keys(mon).length) return;
    const best = {};
    for (const pid in G.logs || {}) {
      const p = G.players[pid]; if (!p || p.tid < 0) continue;
      const ls = G.logs[pid]; let n = 0, s = 0, pts = 0, reb = 0, ast = 0, won = 0;
      for (const e of ls) { if (!mon[e[0]]) continue; n++; s += e[19] / 10; pts += e[4]; reb += e[5] + e[6]; ast += e[7]; }
      if (n < 8) continue;
      const r = rec[p.tid]; won = r ? r.w / (r.w + r.l) : 0.5;
      const sc = s / n * 9 + pts / n * 0.6 + won * 10;
      const c = G.teams[p.tid].conf;
      if (!best[c] || sc > best[c].sc) best[c] = { sc, p, n, pts: pts / n, reb: reb / n, ast: ast / n };
    }
    const m = +prev.slice(5);
    const coach = {};
    for (const [tid, r] of Object.entries(rec)) { const t = G.teams[tid], w = r.w / (r.w + r.l); const str = w + r.w * 0.002; if (!coach[t.conf] || str > coach[t.conf].str) coach[t.conf] = { str, t, r }; }
    const lines = [];
    for (const c of ['E', 'W']) {
      const b = best[c], k = c === 'E' ? '동부' : '서부';
      if (b) { b.p.awards.push({ s: y, k: 'POM', m }); lines.push(`${k} ${b.p.name}(${G.teams[b.p.tid].abbr}) ${U.fix(b.pts)}점 ${U.fix(b.reb)}리바운드 ${U.fix(b.ast)}어시스트`); }
    }
    S().news(G, `${m}월의 선수: ${lines.join(' / ')}`, { type: 'award' });
    S().tell(G, 'month', { m, best, coach });
    const mine = ['E', 'W'].map(c => best[c]).filter(b => b && b.p.tid === G.userTid)[0];
    if (mine) { mine.p.morale = U.clamp((mine.p.morale ?? 60) + 6, 0, 100); S().msg(G, `${m}월의 선수: ${mine.p.name}`, `<b>${mine.p.name}</b> 선수가 ${G.teams[G.userTid].conf === 'E' ? '동부' : '서부'} 컨퍼런스 이달의 선수로 뽑혔습니다.<br>${m}월 성적: ${mine.n}경기 평균 ${U.fix(mine.pts)}점 ${U.fix(mine.reb)}리바운드 ${U.fix(mine.ast)}어시스트`, { type: 'award', pid: mine.p.pid }); }
    const uc = coach[G.teams[G.userTid].conf];
    if (uc && uc.t.tid === G.userTid && uc.r.w >= 7) {
      G.manager.awards = G.manager.awards || []; G.manager.awards.push({ s: y, k: 'COM', m });
      G.board.conf = U.clamp(G.board.conf + 2, 0, 100);
      S().msg(G, `${m}월의 감독상`, `${U.esc(S().coachName(G))}이 ${uc.t.conf === 'E' ? '동부' : '서부'} 컨퍼런스 이달의 감독으로 뽑혔습니다. (${m}월 ${uc.r.w}승 ${uc.r.l}패)`, { type: 'award' });
    }
  }

  // 하루가 지날 때마다(정규시즌)
  function daily(G) {
    const cal = G.cal || {};
    if (cal.asSel && G.date === cal.asSel) pickAllStars(G);
    if (cal.asg && G.date === cal.asg) playAllStar(G);
    if (/-(12|01|02|03|04)-01$/.test(G.date)) monthly(G);
  }

  // =====================================================================
  // 확장: 실제로 새 구단이 생긴 해(1980-81 댈러스 … 2004-05 샬럿, 2029-30 라스베이거스)
  // =====================================================================
  // 시즌 y에 새로 들어올 구단들
  function expansionRows(G, y) {
    const d = D(), out = [];
    if (y <= d.last && d.seasons[y]) {
      const have = new Set(G.teams.map(t => t.fr));
      for (const r of d.seasons[y].teams) if (!have.has(r[2])) out.push({ row: r });
    }
    for (const e of (d.now && d.now.expansion) || []) if (e.season === y && !G.teams.some(t => t.fr === e.fr)) out.push({ row: [e.abbr, e.name, e.fr, e.conf, e.div, 0, 0, 0], ko: e.ko, colors: e.colors });
    return out;
  }
  const PROTECT = 8;
  const autoProtect = (G, tid) => L.roster(G, tid).slice().sort((a, b) => AI.value(G, b, tid) - AI.value(G, a, tid)).slice(0, PROTECT).map(p => p.pid);
  // 확장이 다가오면 시즌 막판에 알린다(보호 선수를 정할 시간)
  function expansionNotice(G) {
    const rows = expansionRows(G, G.season + 1);
    if (!rows.length || G.expNotice === G.season) return;
    G.expNotice = G.season; G.expProtect = null;
    const names = rows.map(r => r.ko || D().ko[r.row[1]] || r.row[1]).join(', ');
    S().msg(G, `새 구단 창단: ${names}`, `다음 시즌부터 <b>${names}</b>${U.jo(names, '이/가')} 리그에 들어옵니다. 시즌이 끝나면 <b>확장 드래프트</b>가 열려 팀마다 한 명까지 새 구단으로 옮겨 갈 수 있습니다.<br>우리 팀은 <b>${PROTECT}명</b>을 보호할 수 있습니다. 정하지 않으면 코치진이 가치가 높은 선수부터 보호합니다.<br><a class="btn" href="#/expansion">보호 선수 정하기</a>`, { type: 'draft', todo: 'expansion' });
  }
  function runExpansion(G) {
    const y = G.season + 1, d = D();
    const rows = expansionRows(G, y);
    if (!rows.length) return [];
    const old = G.teams.slice();
    const added = rows.map(e => {
      const t = L.teamFromRow(e.row, G.teams.length, d);
      if (e.ko) t.ko = e.ko; if (e.colors) t.colors = e.colors;
      t.since = y; t.hype = 0.4; t.strategy = 'rebuild'; t.expansion = y;
      G.teams.push(t);
      return t;
    });
    // 보호 명단 밖에서, 다음 시즌 계약이 남은 선수를 고른다(한 팀에서 한 명까지)
    const open = {};
    for (const t of old) {
      let prot = t.tid === G.userTid && G.expProtect && G.expProtect.length ? G.expProtect.slice(0, PROTECT) : autoProtect(G, t.tid);
      prot = new Set(prot);
      open[t.tid] = L.roster(G, t.tid).filter(p => !prot.has(p.pid) && p.contract && p.contract.exp >= y);
    }
    const taken = new Set(), picked = [];
    const quota = Math.min(14, Math.floor(old.length / added.length));
    for (let r = 0; r < quota; r++) for (const t of (r % 2 ? added.slice().reverse() : added)) {
      let best = null, bs = -1e9;
      for (const o of old) if (!taken.has(o.tid)) for (const p of open[o.tid]) { const v = AI.value(G, p, t.tid) + p.ovr * 0.02; if (v > bs) { bs = v; best = p; } }
      if (!best) break;
      const from = best.tid;
      taken.add(from); picked.push({ p: best, from, to: t.tid });
      best.lastTid = from; best.tid = t.tid; best.morale = 60;
      const rot = G.teams[from].rotation; if (rot && rot.starters) rot.starters = rot.starters.map(id => id === best.pid ? null : id);
    }
    // 이번 드래프트부터 지명권을 받는다(라운드마다 8순위부터)
    const nNew = added.length;
    for (const rd of [1, 2]) {
      for (const k of G.picks) if (k.season === G.season && k.round === rd && k.slot >= 8) k.slot += nNew;
      added.forEach((t, i) => G.picks.push({ id: `${G.season}-${rd}-${t.tid}`, season: G.season, round: rd, orig: t.tid, tid: t.tid, slot: 8 + i }));
    }
    for (const t of added) for (let s = y; s < y + 3; s++) L.addPicks(G, t, s);
    const lost = picked.filter(x => x.from === G.userTid).map(x => x.p);
    const list = added.map(t => `<b>${t.ko}</b>: ${picked.filter(x => x.to === t.tid).map(x => `${x.p.name}(${G.teams[x.from].abbr})`).join(', ')}`).join('<br><br>');
    S().msg(G, `확장 드래프트 결과: ${added.map(t => t.ko).join(', ')}`, `${lost.length ? `우리 팀에서는 <b>${lost.map(p => p.name).join(', ')}</b> 선수가 떠났습니다.` : '우리 팀에서 떠난 선수는 없습니다.'}<br><br>${list}`, { type: 'draft' });
    S().news(G, `새 구단 창단: ${added.map(t => t.ko).join(', ')} — 확장 드래프트로 ${picked.length}명 지명`, { type: 'team' });
    S().tell(G, 'expansion', added, picked.length);
    G.expProtect = null;
    return added;
  }

  HM.Events = { cupOn, cupDates, cupPlan, cupStandings, cupGroupGames, cupAfterDay, CUP_KO, byGid, daily, pickAllStars, playAllStar, monthly, expansionRows, expansionNotice, runExpansion, autoProtect, PROTECT, wdOnOrAfter };
})();
