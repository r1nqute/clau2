// 선수단: 명단(보기 다섯 가지) · 뎁스 차트 · 팀 분위기 · 의무실 · 성장 현황 · 방출 · 면담
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn, Ch = HM.Charts, Lu = HM.Lineup;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;
  const ranked = (G, tid) => L.roster(G, tid).slice().sort((a, b) => b.ovr - a.ovr);
  App.ranked = ranked;

  // ---------- 경기별 기록 ----------
  const LOGK = ['gid', 'tid', 'gs', 'min10', 'pts', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'pf', 'pm', 'rat10'];
  let gameMapCache = null;
  function gameMap(G) {
    if (!gameMapCache || gameMapCache.n !== G.schedule.length || gameMapCache.s !== G.season || gameMapCache.G !== G) {
      const m = new Map(); for (const g of G.schedule) m.set(g.gid, g);
      gameMapCache = { m, n: G.schedule.length, s: G.season, G };
    }
    return gameMapCache.m;
  }
  // 선수의 이번 시즌 경기별 기록(옛 순서 → 최근 순서). po: 0 정규, 1 플레이오프, 없으면 모두
  App.gameLog = (p, po) => {
    const G = G_();
    if (!G.logs || G.logsSeason !== G.season) return [];
    const gm = gameMap(G), out = [];
    for (const t of G.logs[p.pid] || []) {
      const o = {}; LOGK.forEach((k, i) => { o[k] = t[i]; });
      const g = gm.get(o.gid); if (!g) continue;
      if (po !== undefined && po !== null && (g.type === 'po' ? 1 : 0) !== po) continue;
      const home = g.h === o.tid;
      o.g = g; o.date = g.date; o.home = home; o.opp = home ? g.a : g.h; o.type = g.type;
      o.my = home ? g.hs : g.as; o.op = home ? g.as : g.hs; o.win = o.my > o.op;
      o.min = o.min10 / 10; o.reb = o.orb + o.drb; o.rat = o.rat10 / 10;
      out.push(o);
    }
    return out;
  };
  App.ratCls = r => r >= 8 ? 'a5' : r >= 7 ? 'a4' : r >= 6.3 ? 'a3' : r >= 5.5 ? 'a2' : 'a1';
  App.ratTxt = r => r ? `<span class="av ${App.ratCls(r)}">${r.toFixed(1)}</span>` : '<span class="faint">-</span>';
  // 최근 폼: 마지막 n경기 평점 칩
  App.formChips = (p, n = 5) => {
    const lg = App.gameLog(p).slice(-n);
    if (!lg.length) return '<span class="faint small">-</span>';
    return `<span class="form">${lg.map(o => `<span class="fchip ${App.ratCls(o.rat)}${o.win ? '' : ' loss'}" title="${U.fmtDateShort(o.date)} ${App.vsMark(o.g, o.tid)} ${esc(G_().teams[o.opp].abbr)} · ${o.pts}점 ${o.reb}리 ${o.ast}어">${o.rat.toFixed(1)}</span>`).join('')}</span>`;
  };
  A.openLog = el => App.go(`#/player/${el.dataset.pid}/log`);

  // ---------- 명단 표 ----------
  App.ATTR_SHORT = { ins: '골밑', mid: '중거', tp: '3점', ft: '자유', pss: '패스', hdl: '핸들', orb: '공리', pdef: '외수', idef: '골수', stl: '스틸', blk: '블록', drb: '수리', iq: 'IQ', cmp: '침착', ldr: '리더', wrk: '성실', spd: '속도', ath: '운동', str: '근력', sta: '지구' };
  const arrow = d => d ? `<span class="dl ${d > 0 ? 'up' : 'dn'}" title="지난 시즌 끝과 비교해 ${d > 0 ? '+' : ''}${d}">${d > 0 ? '▲' : '▼'}</span>` : '';
  App.attrCell = (p, k, dl) => { const v = R.disp(p.a[k]); return `<span class="av ${R.attrClass(v)}">${v}</span>${arrow(dl && dl[k])}`; };
  App.VIEWS = [['ov', '개요'], ['attr', '능력치'], ['stats', '기록'], ['con', '계약'], ['cond', '컨디션']];
  App.rosterTable = (id, players, opt = {}) => {
    const G = G_(), tab = opt.tab || 'ov', po = opt.po || 0, cy = AI.capYear(G);
    const rk = {}; for (const p of players) if (p.tid >= 0 && !rk[p.tid]) rk[p.tid] = ranked(G, p.tid);
    const ln = p => App.line(p, po), per = f => p => { const l = ln(p); return l && l.gp ? f(l) / l.gp : null; };
    const pg = (k, label, f, d = 1, title) => ({ k, label, cls: 'r', title, v: per(f), f: p => { const v = per(f)(p); return v === null ? '<span class="faint">-</span>' : v.toFixed(d); } });
    const pct = (k, label, a, b, title) => ({ k, label, cls: 'r', title, v: p => { const l = ln(p); return l && l[b] ? l[a] / l[b] : null; }, f: p => { const l = ln(p); return l && l[b] ? App.pct(l[a], l[b]) : '<span class="faint">-</span>'; } });
    const c = {
      name: { k: 'name', label: '이름', f: p => `${App.plink(p)}${App.flags(p, opt.own)}`, v: p => p.name },
      team: { k: 'team', label: '팀', f: p => p.tid >= 0 ? App.tchip(G.teams[p.tid]) : '<span class="pill">FA</span>', v: p => p.tid >= 0 ? G.teams[p.tid].abbr : 'zz' },
      pos: { k: 'pos', label: '포지션', cls: 'c', v: p => R.POS.indexOf(p.pos), f: p => p.pos },
      age: { k: 'age', label: '나이', cls: 'r', v: p => App.age(p), f: p => App.age(p) },
      hgt: { k: 'hgt', label: '키', cls: 'r', v: p => p.hgt, f: p => p.hgt },
      ovr: { k: 'ovr', label: '능력', cls: 'c', v: p => p.ovr, f: p => App.ovr(p.ovr) + (opt.own ? App.ovrDelta(p) : '') },
      pot: { k: 'pot', label: '잠재력', cls: 'c', v: p => P.potShown(p, G), f: p => App.stars(P.potShown(p, G)) },
      st: { k: 'st', label: '위상', cls: 'c', v: p => -(Dyn.status(G, p, rk[p.tid])?.rank || 99), f: p => App.statusPill(p, rk[p.tid]) },
      role: { k: 'role', label: '유형', v: p => Dyn.role(G, p)?.ko || '', f: p => `<span class="small">${App.roleTxt(p)}</span>` },
      mor: { k: 'mor', label: '사기', cls: 'c', v: p => p.morale ?? 60, f: p => App.moraleIcon(p) },
      form: { k: 'form', label: '최근 5경기 평점', v: p => Dyn.recentRat(G, p, 5), f: p => `<a data-act="openLog" data-pid="${p.pid}" href="#/player/${p.pid}/log" title="경기별 기록 보기">${App.formChips(p)}</a>` },
      menu: { k: 'menu', label: '', nosort: true, f: p => `<button class="rowmenu" data-act="pmenu" data-pid="${p.pid}" aria-label="${esc(p.name)} 메뉴">${I('caret', 'sm')}</button>` },
    };
    const lead = opt.league ? [c.name, c.team, c.pos, c.age] : [c.name, c.pos, c.age];
    let cols;
    if (tab === 'attr') {
      cols = lead.concat([c.ovr], R.KEYS.map(k => ({ k, label: App.ATTR_SHORT[k], cls: 'c', title: R.LABEL[k], v: p => p.a[k], f: p => App.attrCell(p, k, Dyn.delta(p)) })));
    } else if (tab === 'stats') {
      cols = lead.concat([
        { k: 'gp', label: '경기', cls: 'r', v: p => ln(p)?.gp ?? 0, f: p => ln(p)?.gp ?? 0 },
        { k: 'gs', label: '선발', cls: 'r', v: p => ln(p)?.gs ?? 0, f: p => ln(p)?.gs ?? 0 },
        pg('min', '분', l => l.min), pg('pts', '득점', l => l.pts), pg('reb', '리바', l => l.orb + l.drb), pg('ast', '어시', l => l.ast), pg('stl', '스틸', l => l.stl), pg('blk', '블록', l => l.blk), pg('tov', '턴오버', l => l.tov),
        pct('fgp', 'FG%', 'fgm', 'fga', '야투 성공률'), pct('tpp', '3P%', 'tpm', 'tpa', '3점 성공률'), pct('ftp', 'FT%', 'ftm', 'fta', '자유투 성공률'),
        { k: 'ts', label: 'TS%', cls: 'r', title: '슛 효율: 3점과 자유투까지 넣어 계산한 실질 성공률', v: p => { const l = ln(p); return l && l.fga ? l.pts / (2 * (l.fga + 0.44 * l.fta)) : null; }, f: p => { const l = ln(p); return l && l.fga ? (l.pts / (2 * (l.fga + 0.44 * l.fta)) * 100).toFixed(1) : '<span class="faint">-</span>'; } },
        { k: 'pm', label: '+/-', cls: 'r', title: '코트에 있을 때 경기당 득실', v: per(l => l.pm), f: p => { const v = per(l => l.pm)(p); return v === null ? '<span class="faint">-</span>' : (v > 0 ? '+' : '') + v.toFixed(1); } },
        { k: 'rat', label: '평점', cls: 'r', v: per(l => l.rat), f: p => { const v = per(l => l.rat)(p); return v === null ? '<span class="faint">-</span>' : `<span class="av ${App.ratCls(v)}">${v.toFixed(2)}</span>`; } },
      ]);
    } else if (tab === 'con') {
      const left = p => p.contract ? F.totalOf(p.contract, cy) : 0, mv = p => F.marketValue(p, cy, P.age(p, cy));
      cols = lead.concat([c.ovr,
        { k: 'amt', label: U.seasonLabel(cy), cls: 'r', title: '이번 캡 연도의 연봉', v: p => App.salOf(p), f: p => App.salTxt(p) },
        { k: 'nx', label: U.seasonLabel(cy + 1), cls: 'r', title: '다음 해 연봉', v: p => F.salAt(p.contract, cy + 1), f: p => { const v = F.salAt(p.contract, cy + 1); return v ? `${App.optMark(p.contract, cy + 1)}${U.money(v)}` : '<span class="faint">-</span>'; } },
        { k: 'exp', label: '계약 만료', cls: 'r', v: p => p.contract?.exp || 0, f: p => p.contract ? `${p.contract.exp <= G.season ? '<span class="pill warn">올해</span> ' : ''}${U.seasonLabel(p.contract.exp)}` : '-' },
        { k: 'left', label: '남은 총액', cls: 'r', v: left, f: p => U.money(left(p)) },
        { k: 'val', label: '시장 가치', cls: 'r', v: mv, f: p => U.money(mv(p)) },
        { k: 'gap', label: '가치 대비', cls: 'r', title: '시장 가치에서 연봉을 뺀 값. 클수록 싸게 쓰는 계약', v: p => mv(p) - App.salOf(p), f: p => { const d = mv(p) - App.salOf(p); return `<span class="${d >= 0 ? 'goodtx' : 'badtx'}">${d >= 0 ? '+' : '-'}${U.money(Math.abs(d))}</span>`; } },
        { k: 'typ', label: '종류', cls: 'c', nosort: true, f: p => { const k = App.contractKind(p); return k ? `<span class="pill">${k}</span>` : ''; } },
        c.mor]);
    } else if (tab === 'cond') {
      cols = lead.concat([c.ovr, c.mor,
        { k: 'inj', label: '부상', v: p => p.injury?.days || 0, f: p => p.injury ? `<span class="badtx">${esc(p.injury.type)} · ${p.injury.days}일</span>` : '<span class="goodtx">출전 가능</span>' },
        { k: 'mpg', label: '시즌 분', cls: 'r', v: p => Dyn.mpgOf(G, p) || 0, f: p => { const m = Dyn.mpgOf(G, p); return m === null ? '-' : m.toFixed(1); } },
        { k: 'l7', label: '최근 7일 분', cls: 'r', v: p => App.load(p).min, f: p => { const x = App.load(p); return `${Math.round(x.min)}분 <span class="faint">${x.n}경기</span>`; } },
        { k: 'ld', label: '부상 위험', cls: 'c', v: p => Season.injRisk(G, p), f: p => App.riskPill(p) },
        { k: 'sta', label: '지구력', cls: 'c', v: p => p.a.sta, f: p => App.attrCell(p, 'sta') },
        c.form]);
    } else {
      cols = lead.concat([c.hgt, c.st, c.role, c.mor, c.ovr, c.pot,
        { k: 'gp', label: '경기', cls: 'r', v: p => ln(p)?.gp ?? 0, f: p => ln(p)?.gp ?? 0 },
        pg('min', '분', l => l.min), pg('pts', '득점', l => l.pts), pg('reb', '리바', l => l.orb + l.drb), pg('ast', '어시', l => l.ast),
        { k: 'rat', label: '평점', cls: 'r', v: per(l => l.rat), f: p => { const v = per(l => l.rat)(p); return v === null ? '<span class="faint">-</span>' : `<span class="av ${App.ratCls(v)}">${v.toFixed(2)}</span>`; } },
        c.form,
        { k: 'amt', label: '연봉', cls: 'r', v: p => App.salOf(p), f: p => App.salTxt(p) }]);
    }
    cols.push(c.menu);
    return App.table(id, cols, players, { sort: opt.sort || { k: tab === 'con' ? 'amt' : tab === 'stats' ? 'pts' : 'ovr', dir: -1 }, rowCls: opt.rowCls, limit: opt.limit, stick: true });
  };
  // 최근 7일 출전 부하
  App.load = p => { const G = G_(), from = U.addDays(G.date, -7), lg = App.gameLog(p).filter(o => o.date > from); return { n: lg.length, min: U.sum(lg.map(o => o.min)) }; };
  App.riskPill = p => { const v = Season.injRisk(G_(), p); return `<span class="pill ${v >= 1.25 ? 'bad' : v >= 1.05 ? 'warn' : 'good'}" title="리그 평균을 1로 봤을 때 ${v.toFixed(2)}배">${v >= 1.25 ? '높음' : v >= 1.05 ? '조금 높음' : '낮음'}</span>`; };
  const posHit = (p, f) => !f || f === 'all' || (f === 'G' ? p.pos === 'PG' || p.pos === 'SG' : f === 'F' ? p.pos === 'SF' || p.pos === 'PF' : p.pos === 'C');
  App.posHit = posHit;
  App.POSF = [['all', '전체'], ['G', '가드'], ['F', '포워드'], ['C', '센터']];

  // ---------- 선수단 ----------
  S.squad = () => {
    const G = G_(), tab = App.ui.tabs.squad || 'ov', po = App.ui.tabs.squadPo === '1' ? 1 : 0, pf = App.ui.tabs.squadPos || 'all';
    const all = L.roster(G, G.userTid), ps = all.filter(p => posHit(p, pf)), cy = AI.capYear(G), pay = F.payroll(G, G.userTid, cy);
    const rot = ranked(G, G.userTid).slice(0, 9), left = F.budget(G).pay - pay;
    App.head({ sub: `${all.length}/15명 · 연봉 ${App.moneyL(pay)} · ${left >= 0 ? `남은 예산 ${U.money(left)}` : `예산 ${U.money(-left)} 초과`}`, acts: `<a class="btn sm" href="#/tactics">${I('board')}주전 라인업</a><a class="btn sm hide-m" href="#/scout">${I('scout')}선수 찾기</a>` });
    const kp = [['로테이션 평균', Math.round(U.avg(rot.map(p => p.ovr))), '상위 9명 능력'], ['평균 나이', U.avg(all.map(p => App.age(p))).toFixed(1), `최고 ${Math.max(...all.map(p => App.age(p)))}세 · 최저 ${Math.min(...all.map(p => App.age(p)))}세`], ['평균 키', Math.round(U.avg(rot.map(p => p.hgt))) + 'cm', '상위 9명'], ['계약 만료', all.filter(p => p.contract && p.contract.exp <= G.season).length + '명', '이번 시즌 뒤'], ['부상', all.filter(p => p.injury).length + '명', all.filter(p => p.injury).slice(0, 2).map(p => HM.Sim.shortName(p.name)).join(', ') || '모두 건강']];
    return `<div class="fbar">${App.seg('squad', App.VIEWS, tab)}${App.seg('squadPos', App.POSF, pf)}${tab === 'stats' ? App.seg('squadPo', [['0', '정규시즌'], ['1', '플레이오프']], po) : ''}</div>
      <section class="card tight">${App.rosterTable('squad-' + tab, ps, { tab, po, own: true })}</section>
      <div class="kpis" style="margin-top:10px">${kp.map(([a, b, d]) => `<div><h3>${a}</h3><b>${b}</b><div class="small muted">${d}</div></div>`).join('')}</div>
      <p class="note" style="margin-top:10px">${{ ov: '<b>능력</b>은 100점 만점의 종합치, <b>잠재력</b>은 스카우트가 본 최고 도달치로, AI 감독은 볼 수 없고 우리만 압니다. ▲▼는 이번 시즌 시작과 비교한 변화입니다. <span class="hide-m">이름에 마우스를 올리면 요약이, 오른쪽 단추(또는 끝의 ⌄)를 누르면 선수 메뉴가 나옵니다.</span><span class="show-m">선수 줄을 누르면 요약과 메뉴가 나옵니다.</span>', attr: '능력치는 1~20입니다. ▲▼는 지난 시즌이 끝났을 때와 비교해 오르고 내린 능력치입니다.', stats: 'TS%는 3점과 자유투까지 넣어 계산한 슛 효율, +/-는 코트에 있을 때의 경기당 득실입니다.', con: '시장 가치는 능력·나이와 그 시즌 샐러리캡으로 추정한 값입니다. 가치 대비가 +이면 싸게 쓰는 계약입니다.', cond: '부상 위험은 최근 출전 부하와 나이(32세부터)로 계산하고, 실제 부상 확률에 그대로 쓰입니다. 출전 시간을 줄이면 며칠 안에 내려갑니다.' }[tab]}</p>`;
  };

  // ---------- 뎁스 차트 ----------
  App.depthHtml = tid => {
    const G = G_(), own = tid === G.userTid, dp = HM.Adv.depth(G, tid), slots = own ? Lu.lineup(G).slots : null;
    const ps = ranked(G, tid);
    const order = pos => dp.pos[pos].list.slice().sort((a, b) => (slots ? (slots.indexOf(b.pid) === R.POS.indexOf(pos)) - (slots.indexOf(a.pid) === R.POS.indexOf(pos)) : 0) || b.ovr - a.ovr);
    const col = (pos, i) => {
      const d = dp.pos[pos], list = order(pos), st = slots && slots[i] != null ? G.players[slots[i]] : null;
      if (st && !list.includes(st)) list.unshift(st);
      const cover = ps.filter(p => !list.includes(p)).map(p => ({ p, s: Lu.fit(G, p).score[pos] })).filter(x => x.s >= 62).sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 2);
      const item = (p, k) => `<div class="dc ${k === 0 ? 'first' : ''}"><div class="row nowrap" style="justify-content:space-between">${App.plink(p)}${App.ovr(p.ovr)}</div><div class="row nowrap small muted" style="justify-content:space-between"><span>${k === 0 ? '<b>주전</b>' : slots && slots.includes(p.pid) ? `<b>${R.POS[slots.indexOf(p.pid)]} 주전</b>` : `${k + 1}번째`} · ${App.age(p)}세${p.pos !== pos ? ` · ${p.pos}` : ''}${p.injury ? ` <span class="badtx">부상 ${p.injury.days}일</span>` : ''}</span>${App.stars(P.potShown(p, G))}</div></div>`;
      return `<section class="card depth"><h2>${pos}<span class="muted" style="font-weight:600">${R.POS_KO[pos]}</span><span class="r">${d.short ? '<span class="pill bad">부족</span>' : d.need >= 4 ? '<span class="pill warn">보강 필요</span>' : d.many ? '<span class="pill info">과잉</span>' : '<span class="pill good">충분</span>'}</span></h2>
        ${list.map(item).join('') || '<div class="empty">없음</div>'}
        ${cover.length ? `<div class="cover"><h3>대신 뛸 수 있는 선수</h3>${cover.map(x => `<div class="row nowrap small" style="justify-content:space-between">${App.plink(x.p)}<span class="muted">${x.p.pos} · 적합 ${x.s}</span></div>`).join('')}</div>` : ''}</section>`;
    };
    return `<div class="depths">${R.POS.map(col).join('')}</div>
      <div class="note" style="margin-top:10px">${dp.needs.length ? `보강이 필요한 자리: <b>${dp.needs.map(x => R.POS_KO[x]).join(', ')}</b>. ` : '포지션 균형이 좋습니다. '}주전 평균 능력 ${Math.round(dp.top5)}, 로테이션 기준선(9번째 선수) ${Math.round(dp.cut)}.${own ? ' 주전은 <a class="lnk" href="#/tactics">전술판</a>에서 바꿉니다.' : ''}</div>`;
  };
  S.depth = () => {
    const G = G_();
    App.head({ sub: '포지션별 주전과 후보' });
    const sum = R.POS.map(pos => { const l = L.roster(G, G.userTid).filter(p => p.pos === pos); return { label: R.POS_KO[pos], v: l.length ? Math.max(...l.map(p => p.ovr)) : 0 }; });
    const rk = pos => G.teams.map(t => ({ tid: t.tid, v: Math.max(0, ...L.roster(G, t.tid).filter(p => p.pos === pos).map(p => p.ovr)) })).sort((a, b) => b.v - a.v).findIndex(x => x.tid === G.userTid) + 1;
    return App.depthHtml(G.userTid) + `<div style="margin-top:10px">${App.panel('포지션별 최고 선수 — 리그 순위', Ch.bars(sum.map((x, i) => ({ label: x.label, v: x.v, txt: Math.round(x.v), sub: `${rk(R.POS[i])}위/${G.teams.length}`, cls: 's1' })), { max: 100 }))}</div>`;
  };

  // ---------- 팀 분위기 ----------
  const meter = (label, v, sub) => `<div><h3>${label}</h3><b>${v}</b><div class="bar" style="margin:4px 0 3px"><i style="width:${v}%;background:${v >= 65 ? 'var(--good)' : v >= 45 ? 'var(--warn)' : 'var(--bad)'}"></i></div><div class="small muted">${sub}</div></div>`;
  S.dynamics = () => {
    const G = G_(), T = Dyn.team(G, G.userTid), list = ranked(G, G.userTid), wait = Dyn.teamWait(G);
    App.head({ sub: `팀 사기 ${Dyn.tone(T.avg)} · 결속력 ${T.cohesion}` });
    const chip = p => `<div class="hp"><div>${App.plink(p)} ${App.moraleIcon(p)}</div><span class="small muted">${Dyn.personality(p).ko} · 리더십 ${R.disp(p.a.ldr)}</span></div>`;
    const rows = list.map(p => {
      const m = Dyn.moraleOf(G, p, list), w = Dyn.talkWait(G, p.pid);
      const why = m.items.map(x => `<span class="${x.d > 0.4 ? 'goodtx' : x.d < -0.4 ? 'badtx' : 'muted'}">${x.d > 0.4 ? '▲' : x.d < -0.4 ? '▼' : '·'} ${esc(x.txt)}</span>`).join('<br>');
      return `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}<div class="show-m small">${why}</div></td><td class="c">${App.statusPill(p, list)}</td><td class="c">${App.moraleIcon(p)}</td><td class="hide-m" style="min-width:80px"><div class="bar"><i style="width:${Math.round(m.m)}%;background:${m.m >= 65 ? 'var(--good)' : m.m >= 42 ? 'var(--warn)' : 'var(--bad)'}"></i></div></td><td class="wrap small hide-m">${why}</td><td class="r">${w ? `<span class="faint small">${w}일 뒤</span>` : `<button class="btn sm" data-act="talkOpen" data-pid="${p.pid}">면담</button>`}</td></tr>`;
    }).join('');
    return `<div class="kpis" style="margin-bottom:10px">${meter('팀 사기', T.avg, `좋음 이상 ${T.happy.length}명 · 불만 ${T.unhappy.length}명`)}${meter('결속력', T.cohesion, '사기·함께한 시간·리더·성적')}${meter('라커룸 리더십', T.lead, T.leaders.map(p => HM.Sim.shortName(p.name)).join(', '))}${meter('함께한 시간', T.stay, '두 시즌 넘게 있은 선수 비율')}</div>
      <div class="cols"><div class="stack">
        ${App.panel('선수별 사기와 이유', `<div class="tw"><table class="t"><thead><tr><th>선수</th><th class="c">위상</th><th class="c">사기</th><th class="hide-m"></th><th class="hide-m">이유</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`, { cls: 'tight', ic: 'mood' })}
      </div><div class="stack">
        ${App.panel('팀 미팅', `<p class="small muted">2주에 한 번 열 수 있습니다. 지금 팀 상황에 맞는 말을 고르세요.</p><div class="stack" style="gap:6px">${Dyn.TEAM_TALK.map(([k, l, d]) => `<button class="opt" data-act="teamTalk" data-k="${k}" ${wait ? 'disabled' : ''}><b>${l}</b><span class="small muted">${d}</span></button>`).join('')}</div>${wait ? `<div class="note" style="margin-top:8px">다음 미팅은 ${wait}일 뒤에 열 수 있습니다.</div>` : ''}`, { ic: 'whistle' })}
        ${App.panel('라커룸 서열', `<div class="hier"><div class="tier t1"><h3>팀 리더</h3>${T.leaders.map(chip).join('')}</div><div class="tier t2"><h3>영향력 있는 선수</h3>${T.voices.map(chip).join('')}</div><div class="tier t3"><h3>그 밖의 선수</h3><div class="small">${T.rest.map(p => App.plink(p)).join(', ') || '없음'}</div></div></div>`, { ic: 'ladder' })}
        <div class="note">사기가 '매우 나쁨'(30 미만)이 되면 그 선수의 경기력이 떨어집니다. 출전 시간이 기대에 못 미치거나 팀이 계속 지면 내려가고, 리더십이 좋은 선수가 있으면 팀 미팅의 효과가 커집니다.</div>
      </div></div>`;
  };
  A.teamTalk = el => {
    const r = Dyn.teamMeeting(G_(), el.dataset.k); if (!r) return;
    const half = r.list.length > 6 ? r.list.slice(0, 3).concat(r.list.slice(-3)) : r.list;
    App.modal('팀 미팅', `<p><b>${r.txt}</b></p><p class="small muted">사기 변화 평균 ${r.av > 0 ? '+' : ''}${r.av.toFixed(1)}</p><table class="t"><tbody>${half.map(x => `<tr><td>${App.plink(x.p)}</td><td>${App.moraleIcon(x.p)}</td><td class="r"><span class="${x.d > 0.3 ? 'goodtx' : x.d < -0.3 ? 'badtx' : 'muted'}">${x.d > 0 ? '+' : ''}${x.d.toFixed(1)}</span></td></tr>`).join('')}</tbody></table>`, '<button class="btn pri" data-act="closeModal">확인</button>');
    App.rerender();
  };
  // 개별 면담
  A.talkOpen = el => {
    const G = G_(), p = G.players[+el.dataset.pid]; if (!p || p.tid !== G.userTid) return;
    const m = Dyn.moraleOf(G, p), pe = Dyn.personality(p), w = Dyn.talkWait(G, p.pid), rr = Dyn.recentRat(G, p);
    App.modal(`면담: ${esc(p.name)}`, `<div class="row nowrap" style="gap:12px;align-items:flex-start">${App.moraleIcon(p)}<div><b>${pe.ko}</b> <span class="muted small">${pe.desc}</span><div class="small" style="margin-top:4px">${m.items.map(x => `<span class="${x.d > 0.4 ? 'goodtx' : x.d < -0.4 ? 'badtx' : 'muted'}">${esc(x.txt)}</span>`).join(' · ')}${rr ? ` · 최근 평점 ${rr.toFixed(1)}` : ''}</div></div></div>
      <div class="stack" style="gap:6px;margin-top:12px">${Dyn.TALK.map(([k, l, d]) => `<button class="opt" data-act="talkDo" data-pid="${p.pid}" data-k="${k}" ${w ? 'disabled' : ''}><b>${l}</b><span class="small muted">${d}</span></button>`).join('')}</div>${w ? `<div class="note" style="margin-top:8px">얼마 전에 이야기했습니다. ${w}일 뒤에 다시 부를 수 있습니다.</div>` : ''}`, '<button class="btn" data-act="closeModal">닫기</button>');
  };
  A.talkDo = el => {
    const r = Dyn.playerTalk(G_(), +el.dataset.pid, el.dataset.k); if (!r) return;
    App.modal(`면담: ${esc(r.p.name)}`, `<p>${esc(r.txt)}</p><div class="row">${App.moraleIcon(r.p)} <span>사기 ${App.moraleTxt(r.p.morale)} <b class="${r.d >= 0 ? 'goodtx' : 'badtx'}">${r.d > 0 ? '+' : ''}${r.d.toFixed(1)}</b></span></div>`, '<button class="btn pri" data-act="closeModal">확인</button>');
    App.rerender();
  };

  // ---------- 의무실 ----------
  S.medical = () => {
    const G = G_(), ps = ranked(G, G.userTid), inj = ps.filter(p => p.injury && p.injury.days > 0).sort((a, b) => a.injury.days - b.injury.days);
    const miss = p => App.myGames().filter(g => !g.played && g.date >= G.date && U.dayDiff(G.date, g.date) < p.injury.days).length;
    App.head({ sub: inj.length ? `결장 ${inj.length}명` : '모두 출전할 수 있습니다' });
    const active = ps.filter(p => !(p.injury && p.injury.days > 0)).map(p => ({ p, x: App.load(p) })).sort((a, b) => b.x.min - a.x.min);
    const news = G.inbox.filter(m => m.type === 'injury').slice(0, 10);
    return `<div class="cols"><div class="stack">
      ${App.panel('부상 선수', inj.length ? `<div class="tw"><table class="t"><thead><tr><th>선수</th><th class="c hide-m">위상</th><th class="c">능력</th><th class="hide-m">부상</th><th class="r">남은 기간</th><th class="r">복귀<span class="hide-m"> 예정</span></th><th class="r"><span class="hide-m">놓칠 </span>경기</th></tr></thead><tbody>${inj.map(p => `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}<div class="show-m small muted">${esc(p.injury.type)}</div></td><td class="c hide-m">${App.statusPill(p, ps)}</td><td class="c">${App.ovr(p.ovr)}</td><td class="hide-m">${esc(p.injury.type)}</td><td class="r">${p.injury.days}일</td><td class="r">${U.fmtDateShort(U.addDays(G.date, p.injury.days))}</td><td class="r">${miss(p) || '-'}</td></tr>`).join('')}</tbody></table></div>` : App.empty('다친 선수가 없습니다'), { ic: 'medic', cls: inj.length ? 'tight' : '' })}
      ${App.panel('출전 부하', `<div class="tw"><table class="t"><thead><tr><th>선수</th><th class="r hide-m">나이</th><th class="c hide-m">지구력</th><th class="r">최근 7일</th><th class="r hide-m">경기</th><th class="wbar"></th><th class="c">부상 위험</th></tr></thead><tbody>${active.map(({ p, x }) => `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}<div class="show-m small muted">${App.age(p)}세 · 지구력 ${R.disp(p.a.sta)} · ${x.n}경기</div></td><td class="r hide-m">${App.age(p)}</td><td class="c hide-m">${App.attrCell(p, 'sta')}</td><td class="r">${Math.round(x.min)}분</td><td class="r hide-m">${x.n}</td><td><div class="bar"><i style="width:${Math.min(100, x.min / 180 * 100).toFixed(0)}%;background:var(--s1)"></i></div></td><td class="c">${App.riskPill(p)}</td></tr>`).join('')}</tbody></table></div>`, { cls: 'tight', ic: 'clock', r: '최근 7일 출전 시간' })}
    </div><div class="stack">
      ${App.panel('의무팀 소식', news.length ? `<div class="todo">${news.map(m => `<a href="#/inbox/${m.id}">${I('medic')}<span>${esc(App.plainTitle(m.title))}<br><span class="small muted">${U.fmtDate(m.date)}</span></span></a>`).join('')}</div>` : App.empty('소식이 없습니다'), { ic: 'mail' })}
      <div class="note">부상 위험이 높은 선수는 <a class="lnk" href="#/tactics/rotation">로테이션</a>에서 출전 시간을 줄여 주세요. 최근에 많이 뛰었을수록, 32세를 넘길수록 잘 다칩니다. 가벼운 부상 알림은 <a class="lnk" href="#/settings/auto">설정</a>에서 끌 수 있습니다.</div>
    </div></div>`;
  };

  // ---------- 성장 현황 ----------
  S.growth = () => {
    const G = G_(), ps = ranked(G, G.userTid);
    App.head({ sub: '재능(잠재력)에 따라 스스로 자랍니다' });
    const gain = p => p.ovr - (p.ovrStart ?? p.ovr), look = p => { const a = App.age(p), g = P.potShown(p, G) - p.ovr; return a <= 23 && g >= 8 ? ['크게 성장할 나이', 'good'] : a <= 26 && g >= 4 ? ['더 자랄 여지', 'good'] : a <= 31 ? ['전성기', ''] : a <= 33 ? ['내리막 시작', 'warn'] : ['노쇠', 'bad']; };
    const chips = p => { const d = Dyn.delta(p), e = Object.entries(d).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5); return e.map(([k, v]) => `<span class="pill ${v > 0 ? 'good' : 'bad'}">${R.LABEL[k]} ${v > 0 ? '+' : ''}${v}</span>`).join(' ') || '<span class="faint small">변화 없음</span>'; };
    const rows = ps.slice().sort((a, b) => gain(b) - gain(a)).map(p => { const lk = look(p), m = (p.ovrM || []).map(x => x[1]).concat([p.ovr]); return `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}<div class="show-m small"><span class="${{ good: 'goodtx', warn: 'warntx', bad: 'badtx' }[lk[1]] || 'muted'}">${lk[0]}</span></div></td><td class="r">${App.age(p)}</td><td class="c">${App.ovr(p.ovr)}</td><td class="r"><b class="${gain(p) >= 0.3 ? 'goodtx' : gain(p) <= -0.3 ? 'badtx' : 'muted'}">${gain(p) > 0 ? '+' : ''}${gain(p).toFixed(1)}</b></td><td class="spk">${Ch.spark(m, { w: App.phone() ? 58 : 84 })}</td><td class="c">${App.stars(P.potShown(p, G))}</td><td class="hide-m"><span class="pill ${lk[1]}">${lk[0]}</span></td><td class="hide-m">${chips(p)}</td></tr>`; }).join('');
    const sc = Ch.box('scatter', { points: ps.map(p => ({ x: App.age(p), y: p.ovr, label: HM.Sim.shortName(p.name), name: p.name, me: true, href: `#/player/${p.pid}`, tip: [['', '잠재력', String(P.potShown(p, G))]] })), xl: '나이', yl: '능력', refX: 27, corners: ['젊고 강함', '지금이 전성기', '육성 중', ''] }, { h: 320, label: '나이와 능력 분포' });
    return App.panel('이번 시즌 성장', `<div class="tw"><table class="t"><thead><tr><th>선수</th><th class="r">나이</th><th class="c">능력</th><th class="r"><span class="hide-m">시즌 </span>변화</th><th>월별<span class="hide-m"> 흐름</span></th><th class="c">잠재력</th><th class="hide-m">전망</th><th class="hide-m">지난 시즌 끝과 비교한 능력치</th></tr></thead><tbody>${rows}</tbody></table></div>`, { cls: 'tight', ic: 'up' })
      + `<div style="margin-top:10px">${App.panel('나이와 능력', sc, { ic: 'chart', r: '점선: 27세' })}</div>`;
  };

  // ---------- 방출 ----------
  A.release = el => {
    const G = G_(), p = G.players[+el.dataset.pid], cy = AI.capYear(G), c = p.contract, live = c && c.exp >= cy && !c.tw;
    const opts = AI.releaseOptions(G, p), pay = AI.payroll(G, G.userTid), now = App.salOf(p, cy), bud = F.budget(G).pay, short = { waive: '그냥 방출', buyout: '바이아웃', stretch: '스트레치' };
    const pick = opts.length > 1 ? 1 : 0, size = L.roster(G, G.userTid).length;
    const rows = opts.map((o, i) => { const left = bud - (pay - now + o.now); return `<label class="opt"><input type="radio" name="relmode" value="${o.mode}" ${i === pick ? 'checked' : ''}><span><b>${o.label}</b>
      <span class="small muted">${o.desc || '남는 연봉 없이 바로 내보냅니다.'}</span>${live ? `<span class="optk small"><span>올해 줄어드는 연봉 <em class="${now - o.now > 0 ? 'goodtx' : ''}">${U.money(now - o.now)}</em></span><span>방출 뒤 남는 예산 <em class="${left >= 0 ? '' : 'badtx'}">${left >= 0 ? U.money(left) : `${U.money(-left)} 초과`}</em></span></span>` : ''}</span></label>`; }).join('');
    // 시즌마다 우리 장부에 남는 돈
    const ys = []; if (live) for (let y = cy; y <= Math.max(c.exp, ...opts.map(o => cy + o.sal.length - 1)); y++) ys.push(y);
    const tbl = ys.length ? `<div class="tw"><table class="t" style="margin-top:10px"><thead><tr><th>해마다 남는 돈</th><th class="r">그대로 두면</th>${opts.map(o => `<th class="r">${short[o.mode]}</th>`).join('')}</tr></thead><tbody>${ys.map((y, i) => `<tr><td>${U.seasonLabel(y)}</td><td class="r">${App.optMark(c, y)}${F.salAt(c, y) ? U.money(F.salAt(c, y)) : '-'}</td>${opts.map(o => `<td class="r">${o.sal[i] ? U.money(o.sal[i]) : '<span class="faint">-</span>'}</td>`).join('')}</tr>`).join('')}<tr class="sum"><td>합계</td><td class="r">${U.money(F.totalOf(c, cy))}</td>${opts.map(o => `<td class="r">${U.money(o.total)}</td>`).join('')}</tr></tbody></table></div>` : '';
    App.modal(`선수 방출: ${esc(p.name)}`, `<div class="small muted" style="margin-bottom:8px">${App.contractTxt(p)} · 로스터 ${size}명 → ${size - 1}명 · 지금 남은 연봉 예산 ${U.money(Math.max(0, bud - pay))}</div><div class="grid">${rows}</div>${tbl}
      <p class="small muted" style="margin:8px 0 0">실제 NBA처럼 방출해도 보장된 연봉은 남습니다. 다른 구단이 이 선수와 계약하면 새 연봉의 절반쯤을 돌려받습니다(바이아웃 제외). 트레이드로 보내면 남는 돈이 없습니다.</p>`,
      `<button class="btn" data-act="closeModal">취소</button><button class="btn" data-act="tradeWith" data-pid="${p.pid}">트레이드로 보내기</button><button class="btn pri danger" data-act="releaseDo" data-pid="${p.pid}">방출</button>`);
  };
  A.releaseDo = el => {
    const G = G_(), p = G.players[+el.dataset.pid];
    const mode = (document.querySelector('input[name="relmode"]:checked') || {}).value || 'waive';
    const p0 = AI.payroll(G, G.userTid);
    App.closeModal();
    AI.release(G, p, mode);
    if (G.faSeen) G.faSeen[p.pid] = 1;
    Season.news(G, `${p.name}, ${G.teams[G.userTid].ko}에서 방출`, { type: 'fa' });
    const left = F.budget(G).pay - AI.payroll(G, G.userTid), was = p0 - AI.payroll(G, G.userTid);
    App.toast(`${p.name} 방출 — ${was > 0 ? `연봉 ${U.money(was)} 줄어듦, ` : ''}남은 예산 ${left >= 0 ? U.money(left) : '없음'}`, 3500); App.autosave(); App.rerender();
  };
})();
