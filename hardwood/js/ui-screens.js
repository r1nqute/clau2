// 화면들
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, R = HM.Ratings, AI = HM.AI, App = HM.App;
  const esc = U.esc;
  const S = App.screens, A = App.acts;
  const D = () => globalThis.HM_DATA;
  const G_ = () => App.G;


  // ---------- 일정 ----------
  S.schedule = () => {
    const G = G_();
    const games = G.schedule.filter(g => g.h === G.userTid || g.a === G.userTid);
    const byMonth = {};
    for (const g of games) { const m = g.date.slice(0, 7); (byMonth[m] = byMonth[m] || []).push(g); }
    const out = Object.entries(byMonth).map(([m, list]) => {
      const [y, mo] = m.split('-');
      return `<div class="card" style="margin-bottom:12px"><h2>${y}년 ${+mo}월</h2><div class="tw"><table class="t"><tbody>${list.map(g => {
        const home = g.h === G.userTid, opp = G.teams[home ? g.a : g.h];
        let res = '';
        if (g.played) { const my = home ? g.hs : g.as, op = home ? g.as : g.hs; res = `<a class="lnk" href="#/game/${g.gid}"><span class="pill ${my > op ? 'good' : 'bad'}">${my > op ? '승' : '패'}</span> <b class="num">${my}-${op}</b>${g.ot ? ' OT' : ''}</a>`; }
        else res = g.date === G.date ? '<span class="pill info">오늘</span>' : '';
        return `<tr><td class="muted small num">${U.fmtDate(g.date)}</td><td>${g.type === 'po' ? '<span class="pill warn">PO</span> ' : g.type === 'playin' ? '<span class="pill warn">플레이인</span> ' : ''}${home ? 'vs' : '@'} ${App.tchip(opp)} ${App.tlink(opp)}</td><td class="r">${res}</td></tr>`;
      }).join('')}</tbody></table></div></div>`;
    }).join('');
    return `<h1>일정·결과 <span class="muted small">${U.seasonLabel(G.season)}</span></h1>${out || '<div class="empty">일정이 없습니다</div>'}`;
  };

  // ---------- 박스스코어 ----------
  App.boxHtml = (gm) => {
    const G = G_();
    const [th, ta] = [G.teams[gm.h], G.teams[gm.a]];
    const [rh, ra] = gm.res.teams;
    const qn = Math.max(rh.q.length, ra.q.length);
    const qh = Array.from({ length: qn }, (_, i) => i < 4 ? `${i + 1}Q` : `OT${i - 3}`);
    const box = (t, side) => {
      const rows = side.players.filter(s => s.min > 0).sort((a, b) => b.gs - a.gs || b.min - a.min);
      const dnp = side.players.filter(s => !s.min);
      const tot = { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0 };
      for (const s of rows) for (const k in tot) tot[k] += s[k];
      return `<div class="card" style="margin-top:12px"><h2>${App.tchip(t)} ${esc(t.ko)}</h2><div class="tw"><table class="t"><thead><tr><th>선수</th><th class="r">분</th><th class="r">득점</th><th class="r">FG</th><th class="r">3P</th><th class="r">FT</th><th class="r">공리</th><th class="r">리바</th><th class="r">어시</th><th class="r">스틸</th><th class="r">블록</th><th class="r">TO</th><th class="r">파울</th><th class="r">+/-</th><th class="r">평점</th></tr></thead><tbody>
      ${rows.map(s => { const p = G.players[s.pid]; const r = s.rat ?? HM.Sim.rating(s); return `<tr><td>${s.gs ? '' : '<span class="faint">·</span> '}${p ? App.plink(p) : '?'}</td><td class="r">${Math.round(s.min / 60)}</td><td class="r"><b>${s.pts}</b></td><td class="r">${s.fgm}-${s.fga}</td><td class="r">${s.tpm}-${s.tpa}</td><td class="r">${s.ftm}-${s.fta}</td><td class="r">${s.orb}</td><td class="r">${s.orb + s.drb}</td><td class="r">${s.ast}</td><td class="r">${s.stl}</td><td class="r">${s.blk}</td><td class="r">${s.tov}</td><td class="r">${s.pf}</td><td class="r">${s.pm > 0 ? '+' : ''}${s.pm}</td><td class="r"><span class="av ${r >= 8 ? 'a5' : r >= 7 ? 'a4' : r >= 6.3 ? 'a3' : 'a2'}">${r ? r.toFixed(1) : '-'}</span></td></tr>`; }).join('')}
      <tr><td><b>합계</b></td><td></td><td class="r"><b>${tot.pts}</b></td><td class="r">${tot.fgm}-${tot.fga} <span class="faint">${App.pct(tot.fgm, tot.fga)}</span></td><td class="r">${tot.tpm}-${tot.tpa}</td><td class="r">${tot.ftm}-${tot.fta}</td><td class="r">${tot.orb}</td><td class="r">${tot.orb + tot.drb}</td><td class="r">${tot.ast}</td><td class="r">${tot.stl}</td><td class="r">${tot.blk}</td><td class="r">${tot.tov}</td><td class="r">${tot.pf}</td><td></td><td></td></tr>
      </tbody></table></div>${dnp.length ? `<div class="small muted" style="margin-top:6px">출전하지 않음: ${dnp.map(s => esc(G.players[s.pid]?.name || '')).join(', ')}</div>` : ''}</div>`;
    };
    return `<div class="card"><div class="score">
      <div class="tm"><span class="tbadge lg" style="${App.tstyle(th)}">${esc(th.abbr)}</span><div><b>${esc(th.ko)}</b><div class="small muted">홈</div></div><span class="pts" style="margin-left:auto">${rh.pts}</span></div>
      <div class="mid"><b>${gm.res.ot ? `종료(${gm.res.ot > 1 ? gm.res.ot + '차 ' : ''}연장)` : '경기 종료'}</b><span>${U.fmtDate(gm.date)}${gm.type === 'po' ? ' · 플레이오프' : ''}</span></div>
      <div class="tm away"><span class="tbadge lg" style="${App.tstyle(ta)}">${esc(ta.abbr)}</span><div><b>${esc(ta.ko)}</b><div class="small muted">원정</div></div><span class="pts" style="margin-right:auto">${ra.pts}</span></div>
    </div>
    <div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th></th>${qh.map(q => `<th class="r">${q}</th>`).join('')}<th class="r">합계</th></tr></thead><tbody>
      <tr><td>${App.tchip(th)}</td>${qh.map((_, i) => `<td class="r">${rh.q[i] ?? 0}</td>`).join('')}<td class="r"><b>${rh.pts}</b></td></tr>
      <tr><td>${App.tchip(ta)}</td>${qh.map((_, i) => `<td class="r">${ra.q[i] ?? 0}</td>`).join('')}<td class="r"><b>${ra.pts}</b></td></tr>
    </tbody></table></div>
    <div class="small muted" style="margin-top:6px">리드 체인지 ${gm.res.lead?.changes ?? '-'}회 · 최대 리드 ${th.abbr} ${gm.res.lead?.max[0] ?? '-'} / ${ta.abbr} ${gm.res.lead?.max[1] ?? '-'}</div></div>
    ${App.boxCourtHtml ? App.boxCourtHtml(gm) : ''}${box(th, rh)}${box(ta, ra)}`;
  };
  App.afters.game = gid => { if (App.boxCourtAfter) App.boxCourtAfter(G_().games[+gid]); };
  S.game = gid => {
    const gm = G_().games[+gid];
    if (!gm) return '<div class="empty">이 경기의 박스스코어는 보관되어 있지 않습니다(우리 팀 경기와 플레이오프만 이번 시즌 동안 보관됩니다).</div>';
    return `<div class="row" style="margin-bottom:10px"><a class="btn sm" href="#/schedule">← 일정</a></div>` + App.boxHtml(gm);
  };

  // ---------- 순위 ----------
  S.standings = () => {
    const G = G_();
    const tab = App.ui.tabs.stand || (G.playoffs || G.playin ? 'po' : 'conf');
    const tabs = [['conf', '컨퍼런스'], ['div', '디비전'], ['all', '리그 전체'], ['po', '플레이오프']];
    const y = G.season;
    const nPO = y <= 1983 ? 6 : y >= 2021 ? 6 : 8;
    const tbl = (list, cut) => {
      const gb = Season.gamesBehind(list);
      return `<div class="tw"><table class="t"><thead><tr><th>#</th><th>팀</th><th class="r">승</th><th class="r">패</th><th class="r">승률</th><th class="r">게임차</th><th class="r hide-m">홈</th><th class="r hide-m">원정</th><th class="r hide-m">컨퍼런스</th><th class="r">득실</th><th class="r hide-m">연속</th><th class="r hide-m">최근10</th></tr></thead><tbody>
      ${list.map((x, i) => { const r = x.r; const gp = r.w + r.l; return `<tr class="${x.t.tid === G.userTid ? 'me' : ''} ${cut && i === nPO - 1 ? 'cut' : ''} ${cut && y >= 2021 && i === 9 ? 'cut2' : ''}"><td class="muted">${i + 1}</td><td>${App.tchip(x.t)} ${App.tlink(x.t)}</td><td class="r">${r.w}</td><td class="r">${r.l}</td><td class="r">${gp ? (r.w / gp).toFixed(3).replace(/^0/, '') : '-'}</td><td class="r">${gb[i] ? gb[i].toFixed(1) : '-'}</td><td class="r hide-m">${r.hw}-${r.hl}</td><td class="r hide-m">${r.w - r.hw}-${r.l - r.hl}</td><td class="r hide-m">${r.cw}-${r.cl}</td><td class="r">${gp ? ((r.pf - r.pa) / gp > 0 ? '+' : '') + ((r.pf - r.pa) / gp).toFixed(1) : '-'}</td><td class="r hide-m">${r.streak > 0 ? '승' + r.streak : r.streak < 0 ? '패' + (-r.streak) : '-'}</td><td class="r hide-m">${r.last.filter(Boolean).length}-${r.last.filter(v => !v).length}</td></tr>`; }).join('')}</tbody></table></div>`;
    };
    let body = '';
    if (tab === 'conf') body = ['E', 'W'].map(c => `<div class="card" style="margin-bottom:14px"><h2>${c === 'E' ? '동부' : '서부'} 컨퍼런스</h2>${tbl(Season.standings(G, c), true)}<div class="small muted" style="margin-top:6px">실선: 플레이오프 직행${y >= 2021 ? ', 점선: 플레이인(7~10위)' : ''}</div></div>`).join('');
    else if (tab === 'div') {
      const DIVN = { ATL: '대서양', CEN: '중부', SE: '남동부', MID: '중서부', PAC: '태평양', NW: '북서부', SW: '남서부' };
      const divs = [...new Set(G.teams.map(t => t.conf + '|' + t.div))].sort();
      body = `<div class="grid g2">${divs.map(d => { const [c, dv] = d.split('|'); const list = Season.standings(G).filter(x => x.t.conf === c && x.t.div === dv); return `<div class="card"><h2>${c === 'E' ? '동부' : '서부'} · ${DIVN[dv] || dv} 디비전</h2>${tbl(list, false)}</div>`; }).join('')}</div>`;
    } else if (tab === 'all') body = `<div class="card">${tbl(Season.standings(G), false)}</div>`;
    else body = App.bracketHtml();
    return `<h1>순위·플레이오프 <span class="muted small">${U.seasonLabel(y)}</span></h1><div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-group="stand" data-tab="${k}">${l}</button>`).join('')}</div>${body}`;
  };
  App.bracketHtml = () => {
    const G = G_();
    let pi = '';
    if (G.playin) {
      pi = `<div class="card" style="margin-bottom:14px"><h2>플레이인 토너먼트</h2><div class="grid g2">${['E', 'W'].map(c => {
        const x = G.playin.conf[c]; const t = id => id !== null && id !== undefined ? `${App.tchip(G.teams[id])} ${esc(G.teams[id].ko)}` : '미정';
        return `<div><h3>${c === 'E' ? '동부' : '서부'}</h3><div class="small">7위전: ${t(x.a[0])} vs ${t(x.a[1])} → 7번 시드 ${x.seed7 !== null ? t(x.seed7) : '미정'}</div><div class="small">9·10위전: ${t(x.b[0])} vs ${t(x.b[1])}</div><div class="small">8번 시드 결정전: ${x.c ? `${t(x.c[0])} vs ${t(x.c[1])}` : '미정'} → ${x.seed8 !== null ? t(x.seed8) : '미정'}</div></div>`;
      }).join('')}</div></div>`;
    }
    if (!G.playoffs) return pi + '<div class="empty">플레이오프가 아직 시작되지 않았습니다.</div>';
    const po = G.playoffs;
    const ser = s => {
      if (!s) return '<div class="series faint">미정</div>';
      const row = (tid, seed, w, other) => `<div class="s ${s.done ? (s.winner === tid ? 'w' : 'l') : ''}"><span>${seed ? `<span class="faint">${seed}</span> ` : ''}${App.tchip(G.teams[tid])} ${esc(G.teams[tid].abbr)}</span><b>${w}</b></div>`;
      return `<div class="series ${s.h === G.userTid || s.a === G.userTid ? 'me' : ''}">${row(s.h, s.hs, s.w[0])}${row(s.a, s.as, s.w[1])}</div>`;
    };
    const r = po.rounds;
    const conf = (ri, c) => (r[ri] || []).filter(s => s.conf === c);
    const col = (list, n) => `<div class="bcol">${Array.from({ length: n }, (_, i) => ser(list[i])).join('')}</div>`;
    const n1 = G.season <= 1983 ? 2 : 4;
    const html = `<div class="tw"><div class="bracket">
      ${col(conf(0, 'E'), n1)}${col(conf(1, 'E'), 2)}${col(conf(2, 'E'), 1)}${col(r[3] || [], 1)}${col(conf(2, 'W'), 1)}${col(conf(1, 'W'), 2)}${col(conf(0, 'W'), n1)}
    </div></div><div class="row small muted" style="justify-content:space-between;margin-top:6px"><span>← 동부</span><span>${po.champ !== null && po.champ !== undefined ? `🏆 챔피언: <b>${esc(G.teams[po.champ].ko)}</b>` : 'NBA 파이널'}</span><span>서부 →</span></div>`;
    return pi + `<div class="card">${html}</div>`;
  };

  // ---------- 리그 통계 ----------
  S.stats = () => {
    const G = G_();
    const tab = App.ui.tabs.stats || 'lead';
    const po = App.ui.tabs.statsPo === '1' ? 1 : 0;
    const tabs = [['lead', '부문별 리더'], ['players', '선수 기록'], ['teams', '팀 기록']];
    const all = Object.values(G.players).filter(p => p.tid >= -1).map(p => ({ p, l: App.line(p, po) })).filter(x => x.l && x.l.gp > 0);
    const maxGp = Math.max(1, ...G.teams.map(t => { const r = L.rec(G, t.tid); return r.w + r.l; }));
    let body = '';
    if (tab === 'lead') {
      const q = po ? 3 : Math.max(1, Math.floor(maxGp * 0.55));
      const cats = [['득점', x => x.l.pts / x.l.gp], ['리바운드', x => (x.l.orb + x.l.drb) / x.l.gp], ['어시스트', x => x.l.ast / x.l.gp], ['스틸', x => x.l.stl / x.l.gp], ['블록', x => x.l.blk / x.l.gp], ['평점', x => x.l.rat / x.l.gp, 2],
        ['야투율', x => x.l.fga >= (po ? 20 : maxGp * 3) ? x.l.fgm / x.l.fga * 100 : -1], ['3점 성공률', x => x.l.tpa >= (po ? 10 : maxGp * 1.2) ? x.l.tpm / x.l.tpa * 100 : -1], ['자유투 성공률', x => x.l.fta >= (po ? 10 : maxGp * 1.5) ? x.l.ftm / x.l.fta * 100 : -1]];
      body = `<div class="grid g3">${cats.map(([nm, f, d]) => { const list = all.filter(x => x.l.gp >= q && f(x) >= 0).sort((a, b) => f(b) - f(a)).slice(0, 10); return `<div class="card"><h2>${nm}</h2><div class="tw"><table class="t"><tbody>${list.map((x, i) => `<tr class="${x.p.tid === G.userTid ? 'me' : ''}"><td class="muted">${i + 1}</td><td>${App.plink(x.p)} <span class="faint small">${x.p.tid >= 0 ? G.teams[x.p.tid].abbr : ''}</span></td><td class="r"><b>${f(x).toFixed(d || 1)}</b></td></tr>`).join('') || '<tr><td class="muted">기록 없음</td></tr>'}</tbody></table></div></div>`; }).join('')}</div><p class="small muted">규정: ${po ? '3경기' : q + '경기'} 이상 출전</p>`;
    } else if (tab === 'players') {
      const team = App.ui.tabs.statsTeam ?? 'all';
      const list = all.filter(x => team === 'all' || String(x.p.tid) === team).map(x => x.p);
      body = `<div class="row" style="margin-bottom:8px"><select data-change="statsTeam"><option value="all">모든 팀</option>${G.teams.map(t => `<option value="${t.tid}" ${String(t.tid) === team ? 'selected' : ''}>${esc(t.ko)}</option>`).join('')}</select></div><div class="card flat" style="padding:6px">${App.rosterTable('lgstats', list, { tab: 'stats', po })}</div>`;
    } else {
      const rows = G.teams.map(t => {
        const ps = Object.values(G.players).filter(p => p.stats.some(l => l.s === G.season && l.tid === t.tid && l.po === po));
        const tot = { gp: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0 };
        for (const p of ps) for (const l of p.stats) if (l.s === G.season && l.tid === t.tid && l.po === po) for (const k in tot) if (k !== 'gp') tot[k] += l[k];
        const r = L.rec(G, t.tid); const gp = po ? Math.max(1, G.schedule.filter(g => g.type === 'po' && g.played && (g.h === t.tid || g.a === t.tid)).length) : Math.max(1, r.w + r.l);
        return { t, gp, tot, r, opp: po ? null : r.pa / gp };
      });
      const c = (k, label, f, d = 1) => ({ k, label, cls: 'r', v: f, f: x => { const v = f(x); return v === null || isNaN(v) ? '-' : v.toFixed(d); } });
      body = `<div class="card flat" style="padding:6px">${App.table('teamstats', [
        { k: 'team', label: '팀', f: x => `${App.tchip(x.t)} ${App.tlink(x.t)}`, v: x => x.t.ko },
        c('pts', '득점', x => x.tot.pts / x.gp), c('opp', '실점', x => x.opp), c('diff', '득실', x => x.opp === null ? null : x.tot.pts / x.gp - x.opp),
        c('fg', 'FG%', x => x.tot.fgm / x.tot.fga * 100), c('tp', '3P%', x => x.tot.tpm / x.tot.tpa * 100), c('tpa', '3PA', x => x.tot.tpa / x.gp),
        c('reb', '리바', x => (x.tot.orb + x.tot.drb) / x.gp), c('ast', '어시', x => x.tot.ast / x.gp), c('stl', '스틸', x => x.tot.stl / x.gp), c('blk', '블록', x => x.tot.blk / x.gp), c('tov', '턴오버', x => x.tot.tov / x.gp),
      ], rows, { sort: { k: 'diff', dir: -1 }, rowCls: x => x.t.tid === G.userTid ? 'me' : '' })}</div>`;
    }
    return `<h1>리그 통계 <span class="muted small">${U.seasonLabel(G.season)}</span></h1><div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-group="stats" data-tab="${k}">${l}</button>`).join('')}<span class="sp"></span><button class="${po ? '' : 'on'}" data-act="tab" data-group="statsPo" data-tab="0">정규</button><button class="${po ? 'on' : ''}" data-act="tab" data-group="statsPo" data-tab="1">플레이오프</button></div>${body}`;
  };
  A.statsTeam = el => { App.ui.tabs.statsTeam = el.value; App.rerender(); };

  // ---------- 리그·팀 ----------
  S.league = () => {
    const G = G_();
    const rows = G.teams.map(t => ({ t, r: L.rec(G, t.tid), s: L.strength(G, t.tid), pay: F.payroll(G, t.tid, AI.capYear(G)), best: L.roster(G, t.tid).sort((a, b) => b.ovr - a.ovr)[0] }));
    return `<h1>리그·팀</h1><div class="card flat" style="padding:6px">${App.table('league', [
      { k: 'team', label: '팀', f: x => `${App.tchip(x.t)} ${App.tlink(x.t)}`, v: x => x.t.ko },
      { k: 'conf', label: '컨퍼런스', cls: 'c', f: x => x.t.conf === 'E' ? '동부' : '서부', v: x => x.t.conf },
      { k: 'rec', label: '성적', cls: 'r', f: x => `${x.r.w}-${x.r.l}`, v: x => x.r.w - x.r.l },
      { k: 's', label: '전력', cls: 'c', f: x => App.ovr(x.s), v: x => x.s },
      { k: 'best', label: '에이스', f: x => x.best ? `${App.plink(x.best)} ${App.ovr(x.best.ovr)}` : '-', v: x => x.best?.ovr || 0 },
      { k: 'pay', label: '연봉 총액', cls: 'r', f: x => U.money(x.pay), v: x => x.pay },
      { k: 'strat', label: '방향', cls: 'c', f: x => x.t.tid === G.userTid ? '<span class="pill info">우리 팀</span>' : ({ contend: '<span class="pill warn">우승 도전</span>', rebuild: '<span class="pill">리빌딩</span>', mid: '<span class="pill">중위권</span>' }[x.t.strategy]), v: x => x.t.strategy },
    ], rows, { sort: { k: 's', dir: -1 }, rowCls: x => x.t.tid === G.userTid ? 'me' : '' })}</div>`;
  };
  S.team = tid => {
    const G = G_(); const t = G.teams[+tid]; if (!t) return '';
    const tab = App.ui.tabs.team || 'ov';
    const ps = L.roster(G, t.tid);
    const picks = G.picks.filter(k => k.tid === t.tid).sort((a, b) => a.season - b.season || a.round - b.round);
    const hist = Object.entries(t.seasons).filter(([y]) => +y < G.season).sort((a, b) => b[0] - a[0]);
    return `<div class="card"><div class="row nowrap"><span class="tbadge lg" style="${App.tstyle(t)}">${esc(t.abbr)}</span><div style="min-width:0"><h1 style="margin:0">${esc(t.ko)}</h1><div class="muted">${esc(t.name)} · ${App.recTxt(t.tid)} · 연봉 ${U.money(F.payroll(G, t.tid, AI.capYear(G)))}</div></div><span class="sp"></span>${t.tid !== G.userTid ? `<button class="btn pri" data-act="tradeTeam" data-tid="${t.tid}">트레이드</button>` : ''}</div></div>
    <div class="tabs" style="margin-top:12px">${[['ov', '개요'], ['attr', '능력치'], ['stats', '기록'], ['con', '계약']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-group="team" data-tab="${k}">${l}</button>`).join('')}</div>
    <div class="card flat" style="padding:6px">${App.rosterTable('team-' + tab, ps, { tab })}</div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h2>보유 지명권</h2>${picks.map(k => `<span class="pill" style="margin:2px">${k.season} ${k.round}R${k.orig !== t.tid ? ` (${esc(G.teams[k.orig].abbr)})` : ''}</span>`).join('') || '<span class="muted">없음</span>'}</div>
      <div class="card"><h2>지난 시즌</h2>${hist.length ? hist.map(([y, r]) => `<div class="row" style="justify-content:space-between"><span>${U.seasonLabel(+y)}</span><span>${r.w}-${r.l} ${r.po >= 4 ? '🏆' : r.po >= 0 ? `<span class="pill">PO ${['1R', '2R', 'CF', 'F'][r.po] || ''}</span>` : ''}</span></div>`).join('') : `<span class="muted">${t.prevReal ? `시작 직전 실제 시즌: ${t.prevReal[0]}-${t.prevReal[1]}` : '기록 없음'}</span>`}</div>
    </div>`;
  };
  A.tradeTeam = el => { App.ui.trade = { partner: +el.dataset.tid, mine: [], theirs: [], myPicks: [], theirPicks: [] }; App.go('#/trade'); };

  // ---------- 기록실 ----------
  S.history = () => {
    const G = G_(), d = D();
    const ys = Object.keys(G.history).map(Number).filter(y => G.history[y].champ !== undefined).sort((a, b) => b - a);
    const pn = id => id && G.players[id] ? App.plink(G.players[id]) : '-';
    const rows = ys.map(y => {
      const h = G.history[y]; const a = h.awards || {};
      return `<tr><td>${U.seasonLabel(y)}</td><td>${App.tchip(G.teams[h.champ])} <b>${esc(h.champName)}</b> <span class="faint small">${h.score}</span></td><td>${esc(h.runnerName)}</td><td>${pn(a.mvp)}</td><td>${pn(h.fmvp)}</td><td>${pn(a.roy)}</td><td>${pn(a.dpoy)}</td><td>${h.user ? `${h.user.w}-${h.user.l} ${['탈락', '1R', '2R', 'CF', '준우승', '🏆'][h.user.po + 1] || ''}` : ''}</td></tr>`;
    }).join('');
    const realRows = Object.entries(d.champs).filter(([y]) => +y < G.startYear).sort((a, b) => b[0] - a[0]).map(([y, ab]) => {
      const row = d.seasons[y]?.teams.find(r => r[0] === ab);
      return `<tr><td>${U.seasonLabel(+y)}</td><td>${row ? esc(d.ko[row[1]] || row[1]) : esc(ab)}</td></tr>`;
    }).join('');
    const myCareer = ys.map(y => G.history[y].user).filter(Boolean);
    const titles = myCareer.filter(x => x.po >= 4).length;
    return `<h1>기록실</h1>
    <div class="card"><h2>감독 경력 <span class="r">${esc(G.manager.name)}</span></h2><div class="row"><span class="pill">${myCareer.length}시즌</span><span class="pill">${myCareer.reduce((s, x) => s + x.w, 0)}승 ${myCareer.reduce((s, x) => s + x.l, 0)}패</span><span class="pill warn">우승 ${titles}회</span><span class="pill">플레이오프 ${myCareer.filter(x => x.po >= 0).length}회</span></div></div>
    <div class="card" style="margin-top:14px"><h2>게임 속 시즌</h2><div class="tw"><table class="t"><thead><tr><th>시즌</th><th>우승</th><th>준우승</th><th>MVP</th><th>파이널 MVP</th><th>신인왕</th><th>올해의 수비수</th><th>우리 팀</th></tr></thead><tbody>${rows || '<tr><td colspan="8" class="empty">아직 끝난 시즌이 없습니다</td></tr>'}</tbody></table></div></div>
    <div class="card" style="margin-top:14px"><h2>실제 역사 <span class="r">게임 시작 이전 NBA 우승팀</span></h2><div class="tw"><table class="t"><tbody>${realRows}</tbody></table></div></div>`;
  };

  // ---------- 저장·설정 ----------
  S.settings = () => {
    const G = G_();
    const theme = App.themePref();
    return `<h1>저장·설정</h1>
    <div class="grid g2">
      ${App.saveCardHtml()}
      <div class="card"><h2>화면 테마</h2><div class="grid g3">${[['dark', '🌙 다크 모드'], ['light', '☀️ 밝게'], ['system', '📱 기기 설정 따르기']].map(([v, l]) => `<label class="opt"><input type="radio" name="theme" value="${v}" ${theme === v ? 'checked' : ''} data-change="theme"><span><b>${l}</b></span></label>`).join('')}</div>
        <p class="small muted" style="margin-top:8px">위쪽 막대의 🌙/☀️ 단추로도 바로 바꿀 수 있습니다.</p></div>
      ${App.autoCard()}
      <div class="card"><h2>이 게임</h2><div class="kv small"><span>시작 시즌</span><span>${U.seasonLabel(G.startYear)}</span><span>현재 시즌</span><span>${U.seasonLabel(G.season)}</span><span>선수 성장</span><span>${G.settings.prog === 'real' ? '실제 커리어 따라가기' : '무작위 성장'}</span><span>리그</span><span>${G.teams.length}개 팀</span></div>
        <div class="row" style="margin-top:10px"><select data-change="progMode"><option value="real" ${G.settings.prog === 'real' ? 'selected' : ''}>실제 커리어 따라가기</option><option value="random" ${G.settings.prog === 'random' ? 'selected' : ''}>무작위 성장</option></select></div></div>
      <div class="card"><h2>자료</h2><p class="small muted">선수 능력치는 Basketball-Reference 기록(1976-77 ~ 2026-27 시즌 초)을 바탕으로 계산했습니다. 팀·선수 이름은 실제 NBA를 따르지만, 이 게임은 NBA와 관계없는 팬 제작 시뮬레이션입니다. 계약 금액은 실제 계약이 아니라 능력과 당시 샐러리캡으로 추정한 값입니다.</p></div>
    </div>`;
  };
  // 자동 진행(턴 끄기)
  App.autoCard = () => {
    const A = Season.autoSet(G_());
    const tog = (k, title, desc) => `<label class="opt"><input type="checkbox" ${A[k] ? 'checked' : ''} data-change="autoTog" data-k="${k}"><span><b>${title}</b><span class="small muted">${desc}</span></span></label>`;
    const sel = (k, title, opts) => `<div><h3>${title}</h3><div class="grid">${opts.map(([v, l, d]) => `<label class="opt"><input type="radio" name="auto-${k}" value="${v}" ${A[k] === v ? 'checked' : ''} data-change="autoSel" data-k="${k}"><span><b>${l}</b><span class="small muted">${d}</span></span></label>`).join('')}</div></div>`;
    return `<div class="card span2" id="autoCard"><h2>자동 진행(턴 끄기) <span class="r"><button class="btn sm" data-act="autoPreset" data-p="fast">빠르게: 지루한 부분 모두 자동</button> <button class="btn sm" data-act="autoPreset" data-p="full">모두 직접</button></span></h2>
      <p class="small muted">끈 단계는 코치진이 알아서 처리하고 멈추지 않고 넘어갑니다. 위쪽 <b>계속 ▾</b> 메뉴의 건너뛰기(1주일·트레이드 마감까지·시즌 끝까지·오프시즌 건너뛰기·다음 시즌 개막까지)와 함께 쓰세요.</p>
      <div class="grid g2" style="margin-top:10px">
        ${sel('games', '우리 경기 날 멈추기', [['all', '모든 경기', '경기마다 멈춥니다'], ['playoffs', '플레이오프만', '정규시즌 경기는 자동으로 치릅니다'], ['none', '멈추지 않음', '모든 경기를 자동으로 치르고, 계속을 누르면 1주일씩 진행합니다']])}
        ${sel('gameMode', '멈췄을 때 경기 방식', [['ask', '매번 묻기', '경기 전 화면에서 고릅니다'], ['live', '바로 생중계', '경기 전 화면 없이 생중계로'], ['quick', '바로 결과', '경기 전 화면 없이 결과만']])}
      </div>
      <h3 style="margin-top:14px">코치에게 맡길 단계(턴 끄기)</h3>
      <div class="grid g2">
        ${tog('preseason', '프리시즌 건너뛰기', '새 시즌이 오면 바로 개막까지 진행합니다. 로스터가 넘치면 코치가 정리합니다.')}
        ${tog('draft', '드래프트 자동', '우리 지명도 코치가 합니다(대체로 실제 평가 순서를 따릅니다).')}
        ${tog('resign', '재계약 자동', '계약이 끝나는 선수를 코치가 판단해 재계약하거나 보냅니다.')}
        ${tog('fa', '자유계약 시장 자동', 'FA 기간을 멈추지 않고 넘기며, 코치가 필요한 선수와 계약합니다.')}
      </div>
      <h3 style="margin-top:14px">알림·정지</h3>
      <div class="grid g3">
        ${tog('halftime', '생중계 하프타임 정지', '하프타임에 잠깐 멈춥니다.')}
        ${tog('offers', 'AI 트레이드 제안 받기', '끄면 다른 구단이 제안을 보내지 않습니다.')}
        ${tog('minorInjury', '가벼운 부상 알림', '끄면 7일 이상 결장하는 부상만 알립니다.')}
        <div class="opt" style="display:block"><b>🎟️ 드래프트 우선권</b><div class="row" style="margin-top:6px">${[['round1', '1라운드 1순위'], ['all', '모든 라운드 맨 먼저'], ['off', '끄기(로터리대로)']].map(([v, l]) => `<label class="pill" style="cursor:pointer;padding:5px 10px"><input type="radio" name="auto-draftFirst" value="${v}" ${(A.draftFirst || 'off') === v ? 'checked' : ''} data-change="autoSel" data-k="draftFirst"> ${l}</label>`).join('')}</div><span class="small muted">드래프트 날 우리 팀이 먼저 지명합니다. 지명권이 없으면 하나 받습니다.</span></div>
        ${tog('posSugg', '포지션 변경 제안', '기록과 능력치가 다른 포지션에 더 맞는 우리 선수가 보이면 수석 코치가 받은 편지함으로 제안합니다(매주 월요일 점검).')}
        ${tog('watchStop', '관심 FA 알림 때 멈추기', '자유계약 화면에서 저장한 조건이나 ★ 관심 선수가 시장에 나오면 진행을 멈춥니다.')}
      </div></div>`;
  };
  A.autoTog = el => { Season.autoSet(G_())[el.dataset.k] = el.checked; App.toast('설정을 바꿨습니다'); App.autosave(); };
  A.autoSel = el => { Season.autoSet(G_())[el.dataset.k] = el.value; App.toast('설정을 바꿨습니다'); App.autosave(); App.rerender(); };
  A.autoPreset = el => {
    const A2 = Season.autoSet(G_());
    if (el.dataset.p === 'fast') Object.assign(A2, { games: 'playoffs', gameMode: 'ask', preseason: true, draft: true, resign: true, fa: true, halftime: false, minorInjury: false });
    else Object.assign(A2, { games: 'all', gameMode: 'ask', preseason: false, draft: false, resign: false, fa: false, halftime: true, offers: true, minorInjury: true });
    App.toast(el.dataset.p === 'fast' ? '지루한 부분을 모두 자동으로 바꿨습니다' : '모든 단계를 직접 하도록 바꿨습니다'); App.autosave(); App.rerender();
  };
  A.saveNow = () => App.save();
  A.exportSave = async () => {
    const r = await HM.Store.exportFile(G_());
    App.toast(r === 'saved' ? '저장 파일을 내보냈습니다' : r === 'declined' ? '내보내기를 취소했습니다' : '이 화면에서는 파일로 내보낼 수 없습니다. 브라우저에서 열어 보세요', 3500);
  };
  A.toTitle = async () => {
    App.busy(true, '저장하는 중…');
    await App.save(true, true); // 클라우드까지 올린 뒤 나간다
    App.busy(false);
    App.G = null; App.live = null; App._slots = null; App.go('#/title');
  };
  A.autosave = el => { G_().settings.autosave = el.checked; if (el.checked) App.save(true); };
  // 저장 상태·슬롯 목록은 ui-saves.js(App.afters.settings)
  A.progMode = el => { G_().settings.prog = el.value; App.toast('다음 시즌부터 적용됩니다'); };
  A.theme = el => { App.setTheme(el.value); };

  // ---------- 해임 ----------
  S.fired = () => {
    const G = G_();
    const open = G.teams.map(t => ({ t, s: L.strength(G, t.tid) })).sort((a, b) => a.s - b.s).slice(0, 8);
    return `<div class="card" style="max-width:720px;margin:20px auto"><h1>해임되었습니다</h1><p>${esc(G.teams[G.fired.team].ko)} 이사회가 감독님과의 동행을 끝냈습니다. 하지만 농구계는 넓습니다. 감독이 필요한 다른 구단이 있습니다.</p>
      <div class="teams" style="margin-top:12px">${open.filter(x => x.t.tid !== G.fired.team).map(x => `<button class="tpick" data-act="newJob" data-tid="${x.t.tid}"><span class="tbadge" style="${App.tstyle(x.t)}">${esc(x.t.abbr)}</span><span class="info"><b>${esc(x.t.ko)}</b><span>전력 ${Math.round(x.s)}</span></span></button>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button class="btn" data-act="toTitle">타이틀로</button></div></div>`;
  };
  A.newJob = el => {
    const G = G_(); G.userTid = +el.dataset.tid; G.fired = null; G.board.conf = 50;
    for (const t of G.teams) if (t.tid === G.userTid) { t.rotation = { auto: true, starters: [], minutes: {} }; }
    Season.msg(G, `${G.teams[G.userTid].ko} 부임`, '새 구단에서 다시 시작합니다. 이사회는 당장 큰 기대를 하지 않습니다.', { type: 'board' });
    G.board.exp = { lv: 1, txt: '팀을 추스르고 미래를 준비하라', rank: 0 };
    App.autosave(); App.go('#/home');
  };
})();
