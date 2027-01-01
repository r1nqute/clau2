// 선수 화면(개요·코치 보고서·경기별·시즌 기록·성장·이력)과 선수 비교
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn, Ch = HM.Charts, Lu = HM.Lineup;
  const S = App.screens, A = App.acts, esc = U.esc;
  const D = () => globalThis.HM_DATA;
  const G_ = () => App.G;

  // ---------- 수상 이름 ----------
  App.AWN = { MVP: 'MVP', FMVP: '파이널 MVP', CH: 'NBA 우승', DPOY: '올해의 수비수', ROY: '신인왕', '6MOY': '올해의 식스맨', MIP: '기량발전상', ANBA1: '올-NBA 퍼스트', ANBA2: '올-NBA 세컨드', ANBA3: '올-NBA 서드', ADEF1: '올-디펜시브 퍼스트', ADEF2: '올-디펜시브 세컨드', AS: '올스타', ASMVP: '올스타전 MVP', CUP: 'NBA컵 우승', CUPMVP: 'NBA컵 MVP', POM: '이달의 선수' };
  const AWK = Object.keys(App.AWN), BIG = { MVP: 1, CH: 1, FMVP: 1 };
  // 실제 수상(게임 시작 이전)과 게임 속 수상을 한 목록으로: [시즌, 코드, 실제인가, 달]
  App.awardsOf = p => {
    const G = G_(), raw = p.rid && D().awards[p.rid];
    const real = raw ? raw.split(',').map(x => x.split(':')).filter(([y]) => +y < G.startYear).map(([y, k]) => [+y, k, true]) : [];
    return real.concat(p.awards.map(a => [a.s, a.k, false, a.m]));
  };
  App.awardPills = list => {
    const c = {}; for (const [, k] of list) c[k] = (c[k] || 0) + 1;
    return Object.entries(c).sort((a, b) => AWK.indexOf(a[0]) - AWK.indexOf(b[0])).map(([k, n]) => `<span class="pill ${BIG[k] ? 'warn' : ''}">${BIG[k] ? I('trophy', 'sm') : ''}${App.AWN[k] || k}${n > 1 ? ' ×' + n : ''}</span>`).join(' ');
  };

  // ---------- 제목 막대(모든 탭 공통) ----------
  function head(p) {
    const G = G_(), t = p.tid >= 0 ? G.teams[p.tid] : null, own = p.tid === G.userTid, base = 'player/' + p.pid, n = App.gameLog(p).length;
    const b = (act, txt, ic, cls = '') => `<button class="btn sm ${cls}" data-act="${act}" data-pid="${p.pid}">${ic ? I(ic) : ''}${txt}</button>`;
    const acts = own
      ? (G.phase === 'resign' && p.contract && p.contract.exp <= G.season ? b('negotiate', '재계약 협상', 'pen', 'pri') : b('talkOpen', '면담', 'chat', 'hide-m')) + b('tradeWith', '트레이드', 'swap', 'hide-m')
      : p.tid >= 0 ? b('tradeWith', '트레이드 제안', 'swap', 'pri hide-m') : p.tid === -1 ? b('negotiate', '계약 제안', 'pen', 'pri') : '';
    const star = !own && p.tid !== -3 ? `<button class="iconbtn sm ${App.isShort(p.pid) ? 'on' : ''}" data-act="shortTog" data-pid="${p.pid}" title="${App.isShort(p.pid) ? '관심 선수 해제' : '관심 선수로 등록'}" aria-label="관심 선수">${I('star', 'sm')}</button>` : '';
    App.head({
      title: p.name, team: t || { colors: ['#3a4552', '#6f7c8a'] },
      badge: `<span class="tbadge" style="${t ? App.tstyle(t) : '--c1:#3a4552;--c2:#6f7c8a;--ct:#fff'}">${esc(p.pos)}</span>`,
      sub: `${t ? `<a href="#/team/${t.tid}">${esc(t.ko)}</a>` : App.tname(p.tid)} · ${R.POS_KO[p.pos]} · ${App.age(p)}세 · ${p.hgt}cm ${p.wgt}kg${p.hof ? ' · 명예의 전당' : ''}`,
      tabs: [[base, '개요']].concat(p.tid === -3 ? [] : [[base + '/report', '코치 보고서']], [[base + '/log', '경기별', n || ''], [base + '/career', '시즌 기록'], [base + '/growth', '성장'], [base + '/history', '이력·수상']]),
      acts: acts + star + `<button class="iconbtn sm" data-act="pmenu" data-pid="${p.pid}" title="선수 메뉴" aria-label="선수 메뉴">${I('dots', 'sm')}</button>`,
    });
  }
  S.player = (pid, tab) => {
    const G = G_(), p = G.players[+pid];
    if (!p) return App.empty('선수를 찾을 수 없습니다', '은퇴한 뒤 오래된 선수는 목록에서 정리됩니다.');
    head(p);
    if (p.tid === -3 && tab === 'report') tab = '';
    return ({ report, log, career, growth, history }[tab] || overview)(p);
  };

  // ---------- 개요 ----------
  function strip(p) {
    const G = G_(), pot = P.potShown(p, G), t = p.tid >= 0, cy = AI.capYear(G), age = App.age(p), l = App.line(p);
    const st = t ? Dyn.status(G, p) : null;
    const c = [
      `<div class="ovrbig"><b>${Math.round(p.ovr)}</b><span>능력</span>${App.ovrDelta(p)}</div>`,
      p.tid !== -3 ? `<div class="ovrbig"><b>${pot}</b><span>잠재력</span><div>${App.stars(pot)}</div></div>` : '',
      p.tid !== -3 ? `<div><h3>플레이 유형</h3><b>${App.roleTxt(p)}</b><span class="small muted">${st ? `팀 안에서 ${st.ko}(${st.rank}번째)` : ''}</span></div>` : '',
      p.contract ? `<div><h3>계약</h3><b>${App.salTxt(p)}</b><span class="small muted">${p.contract.exp <= G.season ? `${U.seasonLabel(p.contract.exp)}까지 · <span class="warntx">올해 만료</span>` : p.contract.tw ? '' : `${App.dealTxt(p.contract, Math.max(cy, G.season))} 남음`}</span></div>` : '',
      p.tid !== -3 && p.tid !== -2 ? `<div><h3>시장 가치</h3><b>${U.money(F.marketValue(p, cy, P.age(p, cy)))}</b><span class="small muted">능력·나이로 추정</span></div>` : '',
      t ? `<div><h3>사기</h3><b>${App.moraleIcon(p)} ${App.moraleTxt(p.morale ?? 60)}</b><span class="small muted">${Dyn.personality(p).ko}</span></div>` : '',
      `<div><h3>상태</h3><b>${p.injury ? `<span class="badtx">${esc(p.injury.type)}</span>` : p.tid === -3 ? '은퇴' : '<span class="goodtx">출전 가능</span>'}</b><span class="small muted">${p.injury ? `약 ${p.injury.days}일` : l && l.gp ? `이번 시즌 ${l.gp}경기` : `NBA ${p.yearsPro || 0}년차`}</span></div>`,
    ];
    return `<div class="card phero">${c.join('')}</div>`;
  }
  // 능력치 네 묶음(역할에 중요한 능력치에 표시)
  App.attrsHtml = (p, keys = []) => {
    const dl = Dyn.delta(p);
    return `<div class="attrs">${R.GROUPS.map(([g, gl]) => `<div class="grp"><h3>${gl}</h3>${R.ATTRS.filter(a => a[2] === g).map(([k, lab]) => { const v = R.disp(p.a[k]), d = dl[k]; return `<div class="attr ${keys.includes(k) ? 'key' : ''}"><span>${lab}</span>${d ? `<span class="dl ${d > 0 ? 'up' : 'dn'}" title="지난 시즌 끝과 비교해 ${d > 0 ? '+' : ''}${d}">${d > 0 ? '▲' : '▼'}</span>` : ''}<span class="v ${R.attrClass(v)}">${v}</span></div>`; }).join('')}</div>`).join('')}</div>`;
  };
  const sc20 = v => Math.round(v / 5 * 10) / 10; // 0~99 → 0~20 눈금
  const lineCells = l => `<td class="r">${l.gp}</td><td class="r">${App.pg(l, 'min')}</td><td class="r"><b>${App.pg(l, 'pts')}</b></td><td class="r">${l.gp ? ((l.orb + l.drb) / l.gp).toFixed(1) : '-'}</td><td class="r">${App.pg(l, 'ast')}</td><td class="r">${App.pg(l, 'stl')}</td><td class="r">${App.pg(l, 'blk')}</td><td class="r">${App.pct(l.fgm, l.fga)}</td><td class="r">${App.pct(l.tpm, l.tpa)}</td><td class="r">${App.pct(l.ftm, l.fta)}</td><td class="r">${l.gp ? App.ratTxt(l.rat / l.gp) : '-'}</td>`;
  const lineHead = '<th class="r">경기</th><th class="r">분</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th><th class="r">스틸</th><th class="r">블록</th><th class="r">FG%</th><th class="r">3P%</th><th class="r">FT%</th><th class="r">평점</th>';

  function overview(p) {
    const G = G_(), cy = AI.capYear(G), role = p.tid !== -3 ? Dyn.role(G, p) : null, own = p.tid === G.userTid, base = '#/player/' + p.pid;
    const radar = Ch.box('radar', { axes: Dyn.AXES.map(x => x[1]), max: 20, series: [{ name: HM.Sim.shortName(p.name), cls: 's1', values: Dyn.axesOf(p).map(sc20) }, { name: '리그 로테이션 평균', cls: 'sg', values: Dyn.leagueAxes(G).map(sc20) }] }, { h: 264, label: `${p.name} 능력 분포` });
    const cur = [[0, '정규시즌'], [1, '플레이오프']].map(([po, n]) => { const l = App.line(p, po); return l && l.gp ? `<tr><td>${n}</td>${lineCells(l)}</tr>` : ''; }).join('');
    const lg = App.gameLog(p), aw = App.awardsOf(p);
    const rp = p.tid !== -3 ? Dyn.report(G, p) : null;
    const prospect = p.tid === -2 && p.prospect ? `<div class="note" style="margin-bottom:10px">${I('cap', 'sm')} ${p.prospect.year} 드래프트 후보${p.prospect.mockRank ? ` · 모의 드래프트 <b>${p.prospect.mockRank}순위</b>` : p.prospect.realPick ? ` · <span data-spoil>실제 역사: ${p.prospect.realRound}라운드 ${p.prospect.realPick}순위 (${esc(p.prospect.realTeam)})</span>` : ''}</div>` : '';
    const inf = [['드래프트', p.draft ? `${p.draft.year}년 ${p.draft.round}라운드 ${p.draft.pick}순위 (${esc(p.draft.abbr)})` : p.undrafted ? `${p.undrafted}년 미지명` : p.tid === -2 ? '지명 전' : '정보 없음'], ['출신', p.college ? esc(p.college) : '-'], ['경력', `NBA ${p.yearsPro || 0}년차`], ['공격 공헌', `${p.o >= 0 ? '+' : ''}${p.o.toFixed(1)} <span class="faint">100포제션당</span>`], ['수비 공헌', `${p.d >= 0 ? '+' : ''}${p.d.toFixed(1)} <span class="faint">100포제션당</span>`]];
    const tend = [['공격 점유', p.t.usg / 0.36, `${(p.t.usg * 100).toFixed(0)}%`], ['3점 시도 비중', p.t.r3 / 0.75, `${(p.t.r3 * 100).toFixed(0)}%`], ['골밑 비중(2점 중)', p.t.rim / 0.8, `${(p.t.rim * 100).toFixed(0)}%`], ['자유투 유도', p.t.ftr / 0.5, `${(p.t.ftr * 100).toFixed(0)}`]];
    return `${strip(p)}${prospect}
      <div class="cols"><div class="stack">
        ${App.panel('능력치', App.attrsHtml(p, role ? role.keys : []), { r: `1~20${role ? ` · 띠 표시: ${role.ko}에 중요한 능력` : ''}` })}
        ${cur ? App.panel(`${U.seasonLabel(G.season)} 기록`, `<div class="tw"><table class="t"><thead><tr><th></th>${lineHead}</tr></thead><tbody>${cur}</tbody></table></div>`, { cls: 'tight', r: `<a class="lnk" href="${base}/career">시즌별 ›</a>` }) : ''}
        <div class="grid g2">
          ${rp ? App.panel('코치 한눈 평가', `<ul class="pros">${rp.pros.slice(0, 3).map(x => `<li class="p">${I('plus')}<span>${x.txt}</span></li>`).join('')}${rp.cons.slice(0, 3).map(x => `<li class="c">${I('warn')}<span>${x.txt}</span></li>`).join('')}</ul>${rp.pros.length + rp.cons.length ? '' : App.empty('뚜렷한 강점도 약점도 없습니다')}`, { ic: 'report', r: `<a class="lnk" href="${base}/report">자세히 ›</a>` }) : ''}
          ${App.panel('정보', `<div class="kv">${inf.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>${aw.length ? `<div class="row" style="margin-top:10px;gap:4px">${App.awardPills(aw)}</div>` : ''}`, { ic: 'person' })}
          ${lg.length ? App.panel('최근 경기 평점', Ch.box('line', { x: lg.slice(-15).map(o => U.fmtDateShort(o.date)), tx: lg.slice(-15).map(o => `${U.fmtDateShort(o.date)} ${App.vsMark(o.g, o.tid)} ${G.teams[o.opp].abbr} ${o.win ? '승' : '패'} ${o.my}-${o.op} · ${o.pts}점`), series: [{ name: '평점', cls: 's1', values: lg.slice(-15).map(o => o.rat) }], refs: [{ v: U.avg(lg.map(o => o.rat)), label: '' }] }, { h: 170, label: '최근 15경기 평점', xname: '날짜' }), { ic: 'chart', r: `점선: 시즌 평균 ${U.avg(lg.map(o => o.rat)).toFixed(1)} · <a class="lnk" href="${base}/log">경기별 ›</a>` }) : ''}
          ${App.panel('플레이 성향', Ch.bars(tend.map(([label, v, txt]) => ({ label, v, txt })), { max: 1 }), { ic: 'target' })}
        </div>
      </div><div class="stack">
        ${App.panel('능력 분포', radar)}
        ${App.newsFor({ pid: p.pid })}
        ${p.contract && !p.contract.tw && p.contract.exp >= cy ? App.panel('계약', `${App.contractYears(p)}<div class="kv small" style="margin-top:8px"><span>남은 총액</span><span><b>${U.money(F.totalOf(p.contract, cy))}</b></span>${App.contractKind(p) ? `<span>종류</span><span>${App.contractKind(p)}</span>` : ''}<span>시장 가치</span><span>${U.money(F.marketValue(p, cy, P.age(p, cy)))}</span></div>`, { ic: 'pen', r: p.tid >= 0 ? `<a class="lnk" href="#/${own ? 'finance' : `team/${p.tid}/finance`}">구단 재정 ›</a>` : '' }) : ''}
        ${p.tid !== -3 ? `<section class="card">${App.posFitHtml(p)}${own ? `<div class="row" style="justify-content:center;margin-top:8px">${App.lineupActs(p).join('')}</div>` : ''}</section>` : ''}
      </div></div>`;
  }

  // ---------- 코치 보고서 ----------
  function report(p) {
    const G = G_(), rp = Dyn.report(G, p), roles = Dyn.roles(G, p), pc = Dyn.percentiles(G, p), own = p.tid === G.userTid, cy = AI.capYear(G);
    const li = (xs, cls, ic) => xs.length ? `<ul class="pros">${xs.map(x => `<li class="${cls}">${I(ic)}<span>${x.txt}</span></li>`).join('')}</ul>` : `<p class="muted small">${cls === 'p' ? '눈에 띄는 강점이 없습니다.' : '뚜렷한 약점이 없습니다.'}</p>`;
    // 우리 팀에서의 자리
    const mates = App.ranked(G, G.userTid).filter(x => x !== p), better = mates.filter(x => x.ovr > p.ovr).length, same = mates.filter(x => x.pos === p.pos && x.ovr > p.ovr).length, dp = HM.Adv.depth(G, G.userTid).pos[p.pos];
    const when = better < 5 ? '곧바로 주전으로 쓸 수 있는' : better < 9 ? '로테이션에 들어갈' : P.potShown(p, G) - p.ovr >= 6 ? '당장보다 앞날을 보고 키울' : '벤치 끝자리에 머물';
    let verdict;
    if (own) {
      const st = Dyn.status(G, p), gap = P.potShown(p, G) - p.ovr, over = p.contract && p.contract.amt > F.marketValue(p, cy, P.age(p, cy)) * 1.35;
      verdict = `팀에서 능력 ${st.rank}번째 선수로, 위상은 <b>${st.ko}</b>입니다. ${st.i <= 1 ? '팀의 중심으로 지켜야 할 선수입니다.' : gap >= 6 ? '출전 시간을 주며 키울 만합니다.' : over ? '연봉이 능력보다 높아 트레이드로 정리할 만합니다.' : st.k === 'fringe' ? '로스터 자리가 필요하면 먼저 정리할 후보입니다.' : '지금 역할에 알맞습니다.'}`;
    } else {
      const ask = p.tid === -1 ? AI.asking(G, p, G.userTid) : null;
      verdict = `우리 팀에 오면 ${R.POS_KO[p.pos]} ${same + 1}번째, 전체 ${better + 1}번째로 <b>${when}</b> 선수입니다. ${dp.short || dp.need >= 4 ? '이 자리는 보강이 필요해서 잘 맞습니다.' : dp.many ? '다만 이 자리는 이미 선수가 많습니다.' : ''}${ask ? ` 요구 조건은 ${U.money(ask.amt)}×${ask.yrs}년입니다.` : p.contract ? ` 계약은 ${App.contractTxt(p)}입니다.` : ''}`;
    }
    return `${strip(p)}<div class="cols"><div class="stack">
        ${App.panel('수석 코치 의견', `<p style="margin:0;line-height:1.65">${verdict}</p>`, { ic: 'whistle', r: own ? '우리 선수' : '영입 관점' })}
        <div class="grid g2">${App.panel('강점', li(rp.pros, 'p', 'plus'), { ic: 'up' })}${App.panel('약점', li(rp.cons, 'c', 'warn'), { ic: 'down' })}</div>
        ${App.panel(`리그 ${R.POS_KO[p.pos]} 안에서의 위치`, Ch.bars(pc.map(x => ({ label: x.label, v: x.pct, txt: x.pct, sub: `${sc20(x.v).toFixed(1)}/20`, ref: 50, cls: 's1' })), { max: 100 }) + '<p class="small muted" style="margin:8px 0 0">막대는 같은 포지션 선수 100명 중 몇 명보다 나은지입니다. 세로줄은 중간(50)입니다.</p>', { ic: 'chart' })}
      </div><div class="stack">
        ${App.panel('역할 적합도', roles.slice(0, 7).map((r, i) => `<div class="role"><div class="row nowrap" style="justify-content:space-between"><b>${r.ko}${i === 0 ? ' <span class="pill good">추천</span>' : ''}</b><span class="num">${r.fit}</span></div><div class="bar"><i style="width:${r.fit}%;background:${i === 0 ? 'var(--s1)' : 'var(--sg)'}"></i></div><div class="small muted">${r.desc}</div></div>`).join(''), { ic: 'target' })}
        ${App.panel('성격', `<b>${rp.pe.ko}</b><p class="small muted" style="margin:4px 0 0">${rp.pe.desc}</p><div class="kv small" style="margin-top:8px"><span>리더십</span><span>${App.attrCell(p, 'ldr')}</span><span>성실성</span><span>${App.attrCell(p, 'wrk')}</span><span>침착성</span><span>${App.attrCell(p, 'cmp')}</span></div>`, { ic: 'mood' })}
      </div></div>`;
  }

  // ---------- 경기별 ----------
  function log(p) {
    const G = G_(), po = App.ui.tabs.logPo === '1' ? 1 : 0, all = App.gameLog(p), lg = all.filter(o => (o.type === 'po' ? 1 : 0) === po), nPo = all.filter(o => o.type === 'po').length;
    const seg = `<div class="fbar">${App.seg('logPo', [[0, `정규시즌 ${all.length - nPo}`], [1, `플레이오프 ${nPo}`]], po)}<span class="small muted">결과를 누르면 박스스코어를 봅니다(우리 팀 경기와 플레이오프만 보관)</span></div>`;
    if (!lg.length) return seg + `<div class="card">${App.empty(`${U.seasonLabel(G.season)} 시즌에 ${po ? '플레이오프에서 ' : ''}뛴 경기가 아직 없습니다`, "경기별 기록은 이번 시즌 것만 보관합니다. 지난 시즌은 '시즌 기록'에서 볼 수 있습니다.")}</div>`;
    const avg = arr => { const t = {}; for (const k of ['min', 'pts', 'reb', 'ast', 'fgm', 'fga', 'tpm', 'tpa', 'rat']) t[k] = U.avg(arr.map(o => o[k])); return t; };
    const box = (title, arr) => { const a = avg(arr); return `<div><h3>${title}<span style="float:right">평점 ${App.ratTxt(a.rat)}</span></h3><b>${a.pts.toFixed(1)}<span class="small muted" style="font-weight:600">점 ${a.reb.toFixed(1)}리 ${a.ast.toFixed(1)}어</span></b><div class="small muted">${a.min.toFixed(0)}분 · FG ${App.pct(a.fgm, a.fga)}% · 3P ${App.pct(a.tpm, a.tpa)}%</div></div>`; };
    const best = lg.reduce((m, o) => !m || o.pts > m.pts || (o.pts === m.pts && o.rat > m.rat) ? o : m, null);
    const cnt = n => lg.filter(o => [o.pts, o.reb, o.ast, o.stl, o.blk].filter(x => x >= 10).length >= n).length, w = lg.filter(o => o.win).length, r25 = lg.slice(-25);
    const chart = Ch.box('columns', { x: r25.map(o => U.fmtDateShort(o.date)), tx: r25.map(o => `${U.fmtDateShort(o.date)} ${App.vsMark(o.g, o.tid)} ${G.teams[o.opp].abbr} ${o.win ? '승' : '패'} ${o.my}-${o.op}`), v: r25.map(o => o.pts), cls: r25.map(() => 's1'), tip: r25.map(o => [['s1', '득점', String(o.pts)], ['', '리바운드 · 어시스트', `${o.reb} · ${o.ast}`], ['', '평점', o.rat.toFixed(1)]]), href: r25.map(o => G.games[o.gid] ? '#/game/' + o.gid : null) }, { h: 170, label: '경기별 득점', yname: '득점', xname: '날짜' });
    const col = (k, label, x = {}) => Object.assign({ k, label, cls: 'r' }, x);
    const tbl = App.table('plog', [
      { k: 'date', label: '날짜', v: o => o.date + String(o.gid).padStart(6, '0'), f: o => `<span class="num">${U.fmtDateShort(o.date)}</span>` },
      { k: 'opp', label: '상대', v: o => G.teams[o.opp].abbr, f: o => `${App.vsMark(o.g, o.tid)} ${App.tchip(G.teams[o.opp])}` },
      { k: 'res', label: '결과', v: o => o.my - o.op, f: o => `${App.resLink(o.g, o.tid)} ${App.gameTag(o.g)}` },
      { k: 'gs', label: '선발', cls: 'c', f: o => o.gs ? '●' : '' },
      col('min', '분', { f: o => Math.round(o.min) }), col('pts', '득점', { f: o => `<b>${o.pts}</b>` }), col('reb', '리바'), col('ast', '어시'), col('stl', '스틸'), col('blk', '블록'), col('tov', '턴오버'),
      col('fg', 'FG', { v: o => o.fga ? o.fgm / o.fga : -1, f: o => `${o.fgm}-${o.fga}` }), col('tp', '3P', { v: o => o.tpm, f: o => `${o.tpm}-${o.tpa}` }), col('ft', 'FT', { v: o => o.ftm, f: o => `${o.ftm}-${o.fta}` }), col('pf', '파울'),
      col('pm', '+/-', { f: o => (o.pm > 0 ? '+' : '') + o.pm }), col('rat', '평점', { f: o => App.ratTxt(o.rat) }),
    ], lg.slice().reverse(), { sort: { k: 'date', dir: -1 } });
    return `${seg}<div class="kpis" style="margin-bottom:10px">${box(`시즌 평균 · ${lg.length}경기`, lg)}${box('최근 5경기', lg.slice(-5))}${box('최근 10경기', lg.slice(-10))}<div><h3>최고 경기</h3><b>${best.pts}점 <span class="small muted" style="font-weight:600">${best.reb}리 ${best.ast}어</span></b><div class="small muted">${U.fmtDateShort(best.date)} ${App.vsMark(best.g, best.tid)} ${esc(G.teams[best.opp].ko)}</div></div><div><h3>더블더블 · 트리플더블</h3><b>${cnt(2)} · ${cnt(3)}</b><div class="small muted">출전 경기 ${w}승 ${lg.length - w}패</div></div></div>
      ${App.panel('경기별 득점', chart, { ic: 'chart', r: r25.length < lg.length ? '최근 25경기' : '' })}
      <section class="card tight" style="margin-top:10px">${tbl}</section>`;
  }

  // ---------- 시즌 기록(실제 + 게임 속) ----------
  // 실제 기록 한 줄: 게임 속 기록과 같은 모양(합계)으로 바꾼다
  const realLine = s => ({ s: s[0], team: s[1], real: true, gp: s[8], min: s[10] / 10 * s[8], pts: s[11] / 10 * s[8], reb: s[12] / 10 * s[8], ast: s[13] / 10 * s[8], stl: s[14] / 10 * s[8], blk: s[15] / 10 * s[8], fg: s[16] / 10, tp: s[17] ? s[17] / 10 : null, ft: s[18] / 10 });
  App.careerRows = (p, po = 0) => {
    const G = G_();
    const real = !po && p.rid && D().snaps[p.rid] ? D().snaps[p.rid].filter(s => s[0] < G.startYear).map(realLine) : [];
    const mine = p.stats.filter(l => l.po === po && l.gp).slice().sort((a, b) => a.s - b.s).map(l => ({ s: l.s, tid: l.tid, gp: l.gp, min: l.min, pts: l.pts, reb: l.orb + l.drb, ast: l.ast, stl: l.stl, blk: l.blk, fg: l.fga ? l.fgm / l.fga * 100 : null, tp: l.tpa ? l.tpm / l.tpa * 100 : null, ft: l.fta ? l.ftm / l.fta * 100 : null, rat: l.rat / l.gp }));
    return real.concat(mine);
  };
  // 가장 최근 시즌 기록(이번 시즌에 뛰지 않았으면 지난 기록, 게임 시작 전이면 실제 기록)
  App.lastLine = p => { const r = App.careerRows(p); return r.length ? r[r.length - 1] : null; };
  function career(p) {
    const G = G_(), po = App.ui.tabs.carPo === '1' ? 1 : 0, rows = App.careerRows(p, po), hasPo = p.stats.some(l => l.po && l.gp);
    const seg = `<div class="fbar">${App.seg('carPo', [[0, '정규시즌'], [1, '플레이오프']], po)}${po ? '<span class="small muted">플레이오프는 게임 속 기록만 있습니다</span>' : ''}</div>`;
    if (!rows.length) return seg + `<div class="card">${App.empty(po && !hasPo ? '플레이오프에 나선 적이 없습니다' : '아직 NBA 기록이 없습니다')}</div>`;
    const a1 = (r, k) => (r[k] / r.gp).toFixed(1), pc = v => v === null || v === undefined ? '-' : v.toFixed(1);
    const tr = r => `<tr class="${r.s === G.season ? 'me' : ''}"><td>${U.seasonLabel(r.s)}</td><td>${r.real ? esc(r.team) : App.tchip(G.teams[r.tid])}</td><td class="r">${P.age(p, r.s)}</td><td class="r">${r.gp}</td>${['min', 'pts', 'reb', 'ast', 'stl', 'blk'].map(k => `<td class="r">${k === 'pts' ? `<b>${a1(r, k)}</b>` : a1(r, k)}</td>`).join('')}<td class="r">${pc(r.fg)}</td><td class="r">${pc(r.tp)}</td><td class="r">${pc(r.ft)}</td><td class="r">${r.rat ? App.ratTxt(r.rat) : '<span class="faint">실제</span>'}</td></tr>`;
    const sum = k => U.sum(rows.map(r => r[k])), gp = sum('gp');
    // 시즌별로 묶어 그래프(한 시즌 두 팀이면 합침)
    const ys = [...new Set(rows.map(r => r.s))], per = k => ys.map(y => { const rs = rows.filter(r => r.s === y), g = U.sum(rs.map(r => r.gp)); return g ? U.sum(rs.map(r => r[k])) / g : null; });
    const chart = ys.length > 1 ? App.panel('경기당 기록 흐름', Ch.box('line', { x: ys.map(y => U.seasonLabel(y)), series: [{ name: '득점', cls: 's1', values: per('pts') }, { name: '리바운드', cls: 's2', values: per('reb') }, { name: '어시스트', cls: 's3', values: per('ast') }] }, { h: 220, label: '시즌별 경기당 기록', xname: '시즌', table: false }), { ic: 'chart' }) : '';
    return `${seg}<div class="stack">${chart}${App.panel('시즌별 기록', `<div class="tw"><table class="t"><thead><tr><th>시즌</th><th>팀</th><th class="r">나이</th><th class="r">경기</th><th class="r">분</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th><th class="r">스틸</th><th class="r">블록</th><th class="r">FG%</th><th class="r">3P%</th><th class="r">FT%</th><th class="r">평점</th></tr></thead><tbody>${rows.slice().reverse().map(tr).join('')}
        <tr class="sum"><td>통산</td><td></td><td></td><td class="r">${gp}</td>${['min', 'pts', 'reb', 'ast', 'stl', 'blk'].map(k => `<td class="r">${(sum(k) / gp).toFixed(1)}</td>`).join('')}<td colspan="4" class="r">총 ${Math.round(sum('pts')).toLocaleString('ko-KR')}점 · ${Math.round(sum('reb')).toLocaleString('ko-KR')}리바운드 · ${Math.round(sum('ast')).toLocaleString('ko-KR')}어시스트</td></tr></tbody></table></div>`, { cls: 'tight', r: rows.some(r => r.real) ? `평점 자리의 '실제'는 게임 시작(${U.seasonLabel(G.startYear)}) 이전 기록` : '' })}</div>`;
  }

  // ---------- 성장 ----------
  function growth(p) {
    const G = G_(), hist = p.ovrHist || {}, real = p.rid ? L.snapsOf(p.rid) : [];
    // 실제 역사의 능력치: 게임에서 아직 오지 않은 시즌은 보여 주지 않는다
    const ro = {}; for (const s of real) if (s[0] <= G.season) { const x = L.decodeSnap(s); ro[s[0]] = Math.round(R.ovr(x.a, x.t) * 10) / 10; }
    const ys = [...new Set(Object.keys(ro).map(Number).concat(Object.keys(hist).map(Number), p.tid === -3 ? [] : [G.season]))].filter(y => y <= G.season).sort((a, b) => a - b);
    const mine = ys.map(y => y === G.season && p.tid !== -3 ? p.ovr : hist[y] ?? null), past = ys.map(y => ro[y] ?? null);
    const series = [{ name: '게임 속', cls: 's1', values: mine }];
    if (past.some((v, i) => v !== null && (mine[i] === null || Math.abs(v - mine[i]) > 0.2))) series.push({ name: '실제 역사', cls: 'sg', values: past });
    const lineBox = ys.length > 1 ? Ch.box('line', { x: ys.map(y => `${P.age(p, y)}세`), tx: ys.map(y => `${U.seasonLabel(y)} · ${P.age(p, y)}세`), series, y: [Math.min(50, ...mine.concat(past).filter(v => v !== null)) - 2, 100] }, { h: 260, label: '나이별 능력', xname: '나이' }) : App.empty('비교할 시즌이 아직 없습니다', '시즌이 끝날 때마다 능력이 기록됩니다.');
    const m = p.ovrM || [], mon = m.length > 1 ? App.panel('월별 능력', Ch.box('line', { x: m.map(x => +x[0].slice(3) + '월').concat('지금'), tx: m.map(x => `20${x[0].slice(0, 2)}`.replace(/^20([7-9]\d)$/, '19$1') + `년 ${+x[0].slice(3)}월`).concat('지금'), series: [{ name: '능력', cls: 's1', values: m.map(x => x[1]).concat(p.ovr), area: true }] }, { h: 190, label: '월별 능력', xname: '달' }), { ic: 'chart', r: '우리 팀에 있는 동안' }) : '';
    const dl = Object.entries(Dyn.delta(p)).sort((a, b) => b[1] - a[1]), pot = P.potShown(p, G), age = App.age(p);
    const txt = p.tid === -3 ? '은퇴한 선수입니다.' : age <= 23 ? (pot - p.ovr >= 8 ? '앞으로 몇 시즌 동안 크게 자랄 나이입니다.' : '아직 어리지만 남은 성장 폭은 크지 않습니다.') : age <= 27 ? (pot - p.ovr >= 4 ? '전성기까지 조금 더 오를 수 있습니다.' : '거의 다 자란 상태로 전성기에 들어갑니다.') : age <= 31 ? '전성기입니다. 지금 능력을 몇 시즌 유지할 것으로 보입니다.' : '신체 능력부터 조금씩 떨어질 나이입니다. 기술과 경기 운영은 천천히 떨어집니다.';
    return `${strip(p)}<div class="cols"><div class="stack">${App.panel('나이별 능력', lineBox, { ic: 'chart', r: series.length > 1 ? '실제 역사와 비교' : '' })}${mon}</div><div class="stack">
      ${App.panel('전망', `<p style="margin:0">${txt}</p>${p.tid !== -3 ? `<div class="kv" style="margin-top:8px"><span>지금 능력</span><span>${App.ovr(p.ovr)}</span><span>예상 최고치</span><span>${App.ovr(pot)} ${App.stars(pot)}</span></div>` : ''}<p class="small muted" style="margin:10px 0 0">훈련을 따로 지시하지 않아도 재능(잠재력)과 나이에 따라 매주 조금씩 자랍니다.${G.settings.prog === 'real' && p.rid ? ' 실제 커리어 모드에서는 실제 선수의 성장 곡선을 따릅니다.' : ''}</p>`, { ic: 'up' })}
      ${App.panel('지난 시즌 끝과 비교', dl.length ? `<div>${dl.map(([k, d]) => `<div class="row nowrap" style="justify-content:space-between;padding:3px 0"><span>${R.LABEL[k]}</span><span><span class="av ${R.attrClass(R.disp(p.a[k]))}">${R.disp(p.a[k])}</span> <span class="dl ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</span></span></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">눈금(1~20)이 바뀐 능력치가 없습니다.</p>')}
    </div></div>`;
  }

  // ---------- 이력·수상 ----------
  function history(p) {
    const G = G_(), aw = App.awardsOf(p), ev = {};
    const add = (y, ic, txt, cls = '') => (ev[y] = ev[y] || []).push([ic, txt, cls]);
    if (p.draft) add(p.draft.year, 'cap', `${p.draft.round}라운드 ${p.draft.pick}순위로 ${esc((G.teams.find(t => t.abbr === p.draft.abbr) || {}).ko || p.draft.abbr)} 지명`);
    else if (p.undrafted) add(p.undrafted, 'cap', '드래프트 미지명');
    let prev = null;
    for (const r of App.careerRows(p)) {
      const tm = r.real ? r.team : G.teams[r.tid].abbr, nm = r.real ? esc(r.team) : esc(G.teams[r.tid].ko);
      if (prev && tm.split('/')[0] !== prev) add(r.s, 'swap', `${nm} 유니폼을 입음`);
      prev = tm.split('/').pop();
      add(r.s, 'ball', `${nm} · ${r.gp}경기 ${(r.pts / r.gp).toFixed(1)}점 ${(r.reb / r.gp).toFixed(1)}리바운드 ${(r.ast / r.gp).toFixed(1)}어시스트`, 'faint');
    }
    const byY = {}; for (const a of aw) (byY[a[0]] = byY[a[0]] || []).push(a);
    for (const [y, list] of Object.entries(byY)) add(+y, list.some(a => BIG[a[1]]) ? 'trophy' : 'medal', App.awardPills(list), 'gold');
    const nws = G.news.filter(n => n.text.includes(p.name)).slice(0, 12);
    const ys = Object.keys(ev).map(Number).sort((a, b) => b - a);
    return `<div class="cols"><div class="stack">${App.panel('발자취', ys.length ? `<div class="tl">${ys.map(y => `<div class="tly"><b>${U.seasonLabel(y)}</b><span class="faint small">${P.age(p, y)}세</span><div>${ev[y].map(([ic, t, c]) => `<div class="tle ${c}">${I(ic, 'sm')}<span>${t}</span></div>`).join('')}</div></div>`).join('')}</div>` : App.empty('아직 기록된 발자취가 없습니다'), { ic: 'history' })}</div>
      <div class="stack">${App.panel('수상', aw.length ? `<div class="row" style="gap:5px">${App.awardPills(aw)}</div>` : '<p class="muted small" style="margin:0">아직 받은 상이 없습니다.</p>', { ic: 'medal' })}
      ${App.newsFor({ pid: p.pid }, 4, '이 선수가 나온 기사')}${App.panel('이 선수 소식', nws.length ? `<div class="news">${nws.map(n => `<div>${I('news', 'sm')}<span class="muted small num">${U.fmtDateShort(n.date)}</span><span>${esc(n.text)}</span></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">최근 소식이 없습니다.</p>', { ic: 'news' })}</div></div>`;
  }

  // ---------- 선수 비교(셋까지) ----------
  const cmpList = () => (App.ui.cmp = (App.ui.cmp || []).filter(id => G_().players[id]));
  A.cmpAdd = el => {
    const ids = cmpList(), id = +el.dataset.pid;
    if (!ids.includes(id)) { if (ids.length >= 3) ids.shift(); ids.push(id); }
    if (ids.length >= 2 || App.route.name === 'compare') { if (App.route.name === 'compare') App.rerender(); else App.go('#/compare'); } else App.toast(`${G_().players[id].name} 비교에 담음 — 한 명 더 고르세요`);
  };
  A.cmpDel = el => { App.ui.cmp = cmpList().filter(id => id !== +el.dataset.pid); App.rerender(); };
  A.cmpFind = el => {
    const box = document.getElementById('cmpRes'); if (!box) return;
    const q = el.value.trim().toLowerCase(), G = G_(); if (!q) { box.hidden = true; return; }
    const ps = Object.values(G.players).filter(p => p.tid !== -3 && p.name.toLowerCase().includes(q)).sort((a, b) => b.ovr - a.ovr).slice(0, 8);
    box.innerHTML = ps.map(p => `<a data-act="cmpAdd" data-pid="${p.pid}" role="button" tabindex="0">${p.tid >= 0 ? App.tchip(G.teams[p.tid]) : '<span class="pill">FA</span>'} <b>${esc(p.name)}</b> <span class="small muted">${p.pos} · ${App.age(p)}세</span><span class="sp"></span>${App.ovr(p.ovr)}</a>`).join('') || '<div class="qe">찾는 선수가 없습니다</div>';
    box.hidden = false;
  };
  S.compare = () => {
    const G = G_(), ps = cmpList().map(id => G.players[id]), cls = ['s1', 's2', 's3'];
    App.head({ sub: '셋까지 나란히 놓고 봅니다' });
    const find = `<div class="fbar"><div class="qsearch inpage">${I('search')}<input type="search" id="cmpQ" placeholder="선수 이름으로 추가" autocomplete="off" data-input="cmpFind" aria-label="비교할 선수 찾기"><div class="qres" id="cmpRes" hidden></div></div><span class="small muted">어느 화면에서든 선수를 오른쪽 단추로 누르고 '비교에 담기'를 골라도 됩니다.</span></div>`;
    if (!ps.length) {
      const mine = App.ranked(G, G.userTid).slice(0, 8);
      return find + App.panel('우리 선수부터 시작', `<div class="row">${mine.map(p => `<button class="btn" data-act="cmpAdd" data-pid="${p.pid}">${I('plus')}${esc(p.name)} <span class="muted">${p.pos}</span></button>`).join('')}</div>`, { ic: 'users' });
    }
    const cy = AI.capYear(G), ln = ps.map(p => App.line(p));
    const best = (vals, low) => { const v = vals.filter(x => x !== null && !Number.isNaN(x)); if (v.length < 2) return -1; const m = low ? Math.min(...v) : Math.max(...v); return v.filter(x => x === m).length > 1 ? -1 : vals.indexOf(m); };
    const row = (label, vals, f, low) => { const b = low === undefined ? best(vals) : low === null ? -1 : best(vals, low); return `<tr><td class="muted">${label}</td>${vals.map((v, i) => `<td class="c ${b === i ? 'win' : ''}">${v === null || v === undefined || Number.isNaN(v) ? '-' : f ? f(v, i) : v}</td>`).join('')}</tr>`; };
    const pg = k => ln.map(l => l && l.gp ? (k === 'reb' ? l.orb + l.drb : l[k]) / l.gp : null), pct = (a, b) => ln.map(l => l && l[b] ? l[a] / l[b] * 100 : null);
    const headRow = ps.map((p, i) => `<th class="c"><span class="chleg" style="justify-content:center;margin:0"><span><i class="${cls[i]}"></i></span></span><a class="nm" data-pid="${p.pid}" href="#/player/${p.pid}">${esc(p.name)}</a> <button class="rowmenu" data-act="cmpDel" data-pid="${p.pid}" aria-label="${esc(p.name)} 빼기">${I('close', 'sm')}</button></th>`).join('');
    const sect = t => `<tr class="sum"><td colspan="${ps.length + 1}">${t}</td></tr>`;
    const tbl = `<div class="tw stick"><table class="t cmpt"><thead><tr><th></th>${headRow}</tr></thead><tbody>
      ${sect('기본')}${row('소속', ps.map(p => p.tid), v => v >= 0 ? App.tchip(G.teams[v]) : App.tname(v), null)}${row('포지션', ps.map(p => p.pos), null, null)}${row('나이', ps.map(p => App.age(p)), v => v + '세', null)}${row('키', ps.map(p => p.hgt), v => v + 'cm', null)}${row('유형', ps.map(p => App.roleTxt(p)), null, null)}
      ${row('능력', ps.map(p => Math.round(p.ovr)), v => App.ovr(v))}${row('잠재력', ps.map(p => P.potShown(p, G)), v => `${v} ${App.stars(v)}`)}${row('연봉', ps.map(p => p.contract ? App.salOf(p) : null), v => v ? U.money(v) : '투웨이', true)}${row('계약 만료', ps.map(p => p.contract ? p.contract.exp : null), v => U.seasonLabel(v), null)}${row('시장 가치', ps.map(p => F.marketValue(p, cy, P.age(p, cy))), v => U.money(v))}
      ${sect(`${U.seasonLabel(G.season)} 경기당`)}${row('경기', ln.map(l => l ? l.gp : 0), null, null)}${row('출전 시간', pg('min'), v => v.toFixed(1), null)}${row('득점', pg('pts'), v => v.toFixed(1))}${row('리바운드', pg('reb'), v => v.toFixed(1))}${row('어시스트', pg('ast'), v => v.toFixed(1))}${row('스틸', pg('stl'), v => v.toFixed(1))}${row('블록', pg('blk'), v => v.toFixed(1))}${row('턴오버', pg('tov'), v => v.toFixed(1), true)}${row('야투율', pct('fgm', 'fga'), v => v.toFixed(1) + '%')}${row('3점 성공률', pct('tpm', 'tpa'), v => v.toFixed(1) + '%')}${row('평점', pg('rat'), v => App.ratTxt(v))}
      ${R.GROUPS.map(([g, gl]) => sect(gl) + R.ATTRS.filter(a => a[2] === g).map(([k, lab]) => row(lab, ps.map(p => R.disp(p.a[k])), v => `<span class="av ${R.attrClass(v)}">${v}</span>`)).join('')).join('')}
      </tbody></table></div>`;
    const radar = Ch.box('radar', { axes: Dyn.AXES.map(x => x[1]), max: 20, series: ps.map((p, i) => ({ name: HM.Sim.shortName(p.name), cls: cls[i], values: Dyn.axesOf(p).map(sc20) })) }, { h: 320, label: '선수 능력 비교' });
    return `${find}<div class="cols"><section class="card tight">${tbl}</section><div class="stack">${App.panel('능력 분포', radar, { ic: 'target' })}<div class="note">굵게 칠한 칸이 셋 중 가장 나은 값입니다. 연봉과 턴오버는 낮은 쪽이 낫습니다.</div></div></div>`;
  };

  A.tradeWith = el => {
    const G = G_(), p = G.players[+el.dataset.pid];
    if (p.tid === G.userTid) App.ui.trade = { partner: App.ui.trade?.partner ?? (G.userTid === 0 ? 1 : 0), mine: [p.pid] };
    else App.ui.trade = { partner: p.tid, theirs: [p.pid] };
    App.closeModal(); App.go('#/trade');
  };
})();
