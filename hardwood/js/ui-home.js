// 홈 대시보드 · 리그 소식 · 받은 편지함
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn, Ev = HM.Events, Ch = HM.Charts;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;

  // ---------- 할 일 ----------
  App.todo = () => {
    const G = G_(), out = [], tid = G.userTid, ps = L.roster(G, tid);
    const add = (ic, txt, href, lv = 'info') => out.push({ ic, txt, href, lv });
    for (const m of G.inbox) if (App.isTodo(m)) add(App.fromOf(m).ic, App.plainTitle(m.title), `inbox/${m.id}`, m.type === 'offer' ? 'warn' : 'info');
    if (G.phase === 'draft' && G.draft) add('cap', '드래프트가 진행 중입니다', 'draft', 'warn');
    if (G.phase === 'resign') { const n = ps.filter(p => p.contract && p.contract.exp <= G.season).length; if (n) add('pen', `재계약할 선수 ${n}명이 기다립니다`, 'finance', 'warn'); const w = ps.filter(p => F.optAt(p.contract, G.season + 1) === 'T').length; if (w) add('flag', `구단 옵션을 정할 선수 ${w}명`, 'finance', 'warn'); }
    if (ps.length > 15) add('users', `로스터가 ${ps.length}명입니다. 개막 전까지 15명으로 줄이세요`, 'squad', 'warn');
    const lu = HM.Lineup.lineup(G);
    if (lu.fixed) { const hurt = lu.slots.map(id => G.players[id]).filter(p => p && p.injury && p.injury.days > 0); if (hurt.length) add('board', `지정한 주전 ${hurt.map(p => p.name).join(', ')} 부상 — 코치가 대신 채웁니다`, 'tactics', 'warn'); }
    if (G.expNotice === G.season && Ev.expansionRows(G, G.season + 1).length && !(G.expProtect && G.expProtect.length)) add('flag', '확장 드래프트 보호 선수를 정하세요', 'expansion', 'warn');
    const T = Dyn.team(G, tid);
    if (T.unhappy.length) add('mood', `사기가 떨어진 선수 ${T.unhappy.length}명: ${T.unhappy.slice(0, 2).map(p => p.name).join(', ')}${T.unhappy.length > 2 ? ' 등' : ''}`, 'dynamics', T.unhappy.length >= 3 ? 'warn' : 'info');
    if (G.phase === 'regular' && U.dayDiff(G.date, G.cal.deadline) >= 0 && U.dayDiff(G.date, G.cal.deadline) <= 14) add('swap', `트레이드 마감까지 ${U.dayDiff(G.date, G.cal.deadline)}일`, 'trade', 'info');
    if (ps.length < 15 && ['fa', 'regular', 'preseason'].includes(G.phase)) add('pen', `로스터에 빈자리가 ${15 - ps.length}개 있습니다`, 'fa');
    const un = G.inbox.filter(m => !m.read).length; if (un) add('mail', `읽지 않은 편지 ${un}통`, 'inbox');
    return out;
  };

  // ---------- 다음 경기 ----------
  function nextMatch() {
    const G = G_(), me = G.teams[G.userTid], g = Season.nextUserGame(G);
    if (!g && ['draft', 'resign', 'fa'].includes(G.phase)) return App.panel('다음 일정', steps(), { cls: 'm-next', ic: 'calendar' });
    if (!g) {
      const out = G.phase === 'playoffs' || G.phase === 'playin', left = U.dayDiff(G.date, G.cal.draft);
      const txt = out ? '우리 팀의 시즌은 끝났습니다. 남은 플레이오프를 지켜보며 드래프트를 준비하세요.' : '정규시즌 경기를 모두 마쳤습니다.';
      const link = out ? ['standings/playoffs', '플레이오프 대진'] : ['standings', '순위표'];
      return App.panel('다음 경기', `<div class="empty">${txt}${left > 0 ? `<br>드래프트까지 ${left}일` : ''}<br><a class="btn sm" style="margin-top:10px" href="#/${link[0]}">${link[1]} 열기</a></div>`, { cls: 'm-next', ic: 'ball' });
    }
    const opp = G.teams[g.h === G.userTid ? g.a : g.h], today = Season.userGameToday(G), ro = L.rec(G, opp.tid), rm = L.rec(G, me.tid);
    const rows = App.teamStats(), a = rows.find(x => x.tid === me.tid), b = rows.find(x => x.tid === opp.tid);
    const key = L.roster(G, opp.tid).filter(p => !(p.injury && p.injury.days > 0)).sort((x, y) => y.ovr - x.ovr).slice(0, 3);
    const out = L.roster(G, opp.tid).filter(p => p.injury && p.injury.days > 0 && p.ovr >= 74);
    const ser = g.series ? G.playoffs.rounds[g.series[0]][g.series[1]] : null;
    const prev = App.myGames().filter(x => x.played && (x.h === opp.tid || x.a === opp.tid));
    const team = (t, r, side) => `<div class="mt ${side}"><span class="tbadge lg" style="${App.tstyle(t)}">${esc(t.abbr)}</span><b>${esc(t.ko)}</b><span class="small muted">${r.w}승 ${r.l}패 · ${App.confName(t.conf)} ${App.confRank(t.tid)}위</span>${App.dots(r.last)}</div>`;
    return App.panel(`다음 경기 ${App.gameTag(g)}`, `<div class="mhead">${team(me, rm, 'l')}<div class="mv"><b>${g.neutral ? '중립' : g.h === me.tid ? '홈' : '원정'}</b><span>${today ? '오늘' : `${U.dayDiff(G.date, g.date)}일 뒤`}</span><span class="small muted">${U.fmtDate(g.date).replace(/^\d+년 /, '')}</span>${ser ? `<span class="pill warn">시리즈 ${ser.w[ser.h === me.tid ? 0 : 1]}-${ser.w[ser.h === me.tid ? 1 : 0]}</span>` : ''}</div>${team(opp, ro, 'r')}</div>
      ${a && b ? `<div class="cmps">${App.cmpRow('득점', a.pts, b.pts)}${App.cmpRow('실점', a.opp, b.opp, undefined, true)}${App.cmpRow('야투율', a.fgp, b.fgp, v => v.toFixed(1) + '%')}${App.cmpRow('3점 성공률', a.tpp, b.tpp, v => v.toFixed(1) + '%')}${App.cmpRow('리바운드', a.reb, b.reb)}${App.cmpRow('어시스트', a.ast, b.ast)}</div>` : ''}
      <div class="small" style="margin-top:10px"><span class="muted">상대 핵심</span> ${key.map(p => `${App.plink(p)} ${App.ovr(p.ovr)}`).join(' ')}${out.length ? ` <span class="badtx">결장 ${out.map(p => esc(p.name)).join(', ')}</span>` : ''}${prev.length ? `<br><span class="muted">이번 시즌 맞대결</span> ${prev.slice(-3).map(x => App.resLink(x, me.tid)).join(' · ')}` : ''}</div>
      <div class="row" style="margin-top:12px">${today ? '<button class="btn pri" data-act="cont" data-mode="next">경기 시작</button>' : ''}<a class="btn" href="#/match">경기 브리핑</a><a class="btn" href="#/tactics">전술판</a></div>`, { cls: 'm-next', ic: 'ball' });
  }
  // 오프시즌·개막 전: 앞으로의 단계
  function steps() {
    const G = G_(), c = G.cal, ps = L.roster(G, G.userTid), exp = ps.filter(p => p.contract && p.contract.exp <= G.season).length, ph = G.phase;
    const cup = Ev.cupOn(G) && G.cup && G.cup.dates && G.cup.dates.nights ? G.cup.dates.nights[0] : null;
    const rows = ph === 'preseason' ? [
      [G.date, '프리시즌', ps.length > 15 ? `개막 전까지 로스터를 15명으로 줄여야 합니다(지금 ${ps.length}명)` : '로스터와 전술, 주전을 정합니다', 'tactics', '전술판', 1],
      [c.open, '정규시즌 개막', `목표: ${esc((G.board.exp?.txt || '-').split(' — ')[0])}`, 'schedule', '일정'],
      ...(cup ? [[cup, 'NBA컵 조별리그', '조 1위와 와일드카드가 8강에 오릅니다', 'standings/cup', 'NBA컵']] : []),
      [c.deadline, '트레이드 마감', '이날 뒤로는 트레이드할 수 없습니다', 'trade', '트레이드'], [c.asg, '올스타전', '', 'awards', '시상·올스타'], [c.end, '정규시즌 종료', '', 'standings', '순위'],
    ] : [
      [c.draft, '드래프트', '새 얼굴을 뽑습니다', 'draft', '드래프트', ph === 'draft'],
      [c.resign, '재계약 기간', exp ? `계약이 끝나는 선수 ${exp}명과 먼저 협상합니다` : '계약이 끝나는 우리 선수와 먼저 협상합니다', 'finance', '재정·계약', ph === 'resign'],
      [c.fa, '자유계약 시장 개장', '다른 구단도 매일 선수를 데려갑니다', 'fa', '자유계약', ph === 'fa'],
      [c.faEnd, '시장 마감과 새 시즌 준비', '계약과 능력치가 새 시즌으로 넘어갑니다', 'squad/growth', '성장'],
    ];
    const cur = rows.findIndex(r => r[5]);
    return `<ol class="steps">${rows.filter(r => r[0]).map(([d, l, s, href, go], i) => { const n = U.dayDiff(G.date, d); return `<li class="${i < cur ? 'done' : i === cur ? 'now' : ''}"><i>${i < cur ? I('check', 'sm') : ''}</i><div><b>${l}</b>${s ? `<span class="small muted">${s}</span>` : ''}</div>${i === cur ? `<a class="btn sm pri" href="#/${href}">${go}</a>` : `<span class="small muted num">${U.fmtDateShort(d)}${n > 0 ? ` · ${n}일 뒤` : ''}</span>`}</li>`; }).join('')}</ol>`;
  }
  // 이번 주: 이틀 전부터 여드레 뒤까지
  function weekStrip() {
    const G = G_(), days = Array.from({ length: App.isPhone() ? 7 : 11 }, (_, i) => U.addDays(G.date, i - (App.isPhone() ? 1 : 2)));
    const by = {}; for (const g of App.myGames()) by[g.date] = g;
    const nx = Season.nextUserGame(G); if (nx && nx.virtual) by[nx.date] = by[nx.date] || nx;
    const ev = { [G.cal.deadline]: '트레이드 마감', [G.cal.asg]: '올스타전', [G.cal.open]: '개막', [G.cal.draft]: '드래프트', [G.cal.resign]: '재계약 기간', [G.cal.fa]: 'FA 시장 개장', [G.cal.faEnd]: 'FA 시장 마감' }, off = !['regular', 'playin', 'playoffs'].includes(G.phase);
    return `<div class="week">${days.map(d => {
      const g = by[d], wd = '일월화수목금토'[new Date(d + 'T12:00:00Z').getUTCDay()], opp = g && G.teams[g.h === G.userTid ? g.a : g.h];
      const inner = g ? `<span class="wo">${App.vsMark(g, G.userTid)} ${App.tchip(opp)}</span>${g.played ? App.resHtml(g, G.userTid) : App.gameKind(g) ? `<span class="faint small">${esc(App.gameKind(g))}</span>` : `<span class="faint small">${App.siteTxt(g, G.userTid)}</span>`}` : ev[d] ? `<span class="small"><b>${ev[d]}</b></span>` : `<span class="faint small">${off ? '-' : '휴식'}</span>`;
      const cell = `<b>${wd} <span class="num">${U.fmtDateShort(d)}</span></b>${inner}`;
      return g && g.played && G.games[g.gid] ? `<a class="wd ${d === G.date ? 'now' : ''}" href="#/game/${g.gid}">${cell}</a>` : `<div class="wd ${d === G.date ? 'now' : ''} ${g ? '' : 'off'}">${cell}</div>`;
    }).join('')}</div>`;
  }
  function leaders() {
    const G = G_(), ps = L.roster(G, G.userTid);
    const cats = [['득점', l => l.pts / l.gp], ['리바운드', l => (l.orb + l.drb) / l.gp], ['어시스트', l => l.ast / l.gp], ['스틸', l => l.stl / l.gp], ['블록', l => l.blk / l.gp], ['평점', l => l.rat / l.gp, 2]];
    const max = Math.max(0, ...ps.map(p => App.line(p)?.gp || 0));
    const rows = cats.map(([n, f, d]) => { let b = null, bv = -1; for (const p of ps) { const l = App.line(p); if (!l || l.gp < Math.max(1, max * 0.4)) continue; const v = f(l); if (v > bv) { bv = v; b = p; } } return b ? `<tr data-pid="${b.pid}"><td class="muted">${n}</td><td>${App.plink(b)}</td><td class="r"><b class="num">${bv.toFixed(d || 1)}</b></td></tr>` : ''; }).join('');
    return App.panel('팀 리더', rows ? `<table class="t"><tbody>${rows}</tbody></table>` : App.empty('아직 기록이 없습니다'), { r: App.more('squad', '기록') });
  }

  S.home = () => {
    const G = G_(), t = G.teams[G.userTid], r = L.rec(G, G.userTid), gp = r.w + r.l;
    const conf = Season.standings(G, t.conf), pos = conf.findIndex(x => x.t.tid === t.tid), c = Math.round(G.board.conf), bud = F.budget(G).pay - AI.payroll(G, t.tid);
    App.head({ title: '홈', sub: `${esc(t.ko)} · ${esc(Season.coachName(G))}` });
    const todo = App.todo();
    const from = Math.max(0, Math.min(pos - 3, conf.length - 7));
    const table = `<table class="t"><tbody>${conf.slice(from, from + 7).map((x, i) => `<tr class="${x.t.tid === t.tid ? 'me' : ''}"><td class="muted num" style="width:26px">${from + i + 1}</td><td>${App.tchip(x.t)} ${App.tlink(x.t)}</td><td class="r num">${x.r.w}-${x.r.l}</td><td class="r">${App.dots(x.r.last, 3)}</td></tr>`).join('')}</tbody></table>`;
    const inj = L.roster(G, t.tid).filter(p => p.injury && p.injury.days > 0).sort((a, b) => b.ovr - a.ovr);
    const games = App.myGames().filter(g => g.played && g.type !== 'cup').slice(-20);
    const chart = games.length >= 3 ? Ch.box('columns', {
      x: games.map(g => U.fmtDateShort(g.date)), v: games.map(g => { const o = App.outcome(g, t.tid); return o.my - o.op; }), cls: games.map(g => App.outcome(g, t.tid).win ? 'sw' : 'sl'),
      tx: games.map(g => { const o = App.outcome(g, t.tid); return `${U.fmtDateShort(g.date)} ${App.vsMark(g, t.tid)} ${o.opp.ko}`; }), tip: games.map(g => { const o = App.outcome(g, t.tid); return [[o.win ? 'sw' : 'sl', o.win ? '승' : '패', `${o.my}-${o.op}`]]; }),
      href: games.map(g => G.games[g.gid] ? `#/game/${g.gid}` : ''), legend: [['sw', '승'], ['sl', '패']],
    }, { h: 170, xname: '경기', yname: '점수 차', label: '최근 경기 점수 차', table: false }) : App.empty('세 경기 넘게 치르면 흐름이 보입니다');
    const kp = [
      ['성적', gp ? `${r.w}-${r.l}` : '-', `${App.confName(t.conf)} ${pos + 1}위`],
      ['최근 10경기', r.last.length ? `${r.last.filter(Boolean).length}-${r.last.filter(x => !x).length}` : '-', r.streak > 1 ? `${r.streak}연승 중` : r.streak < -1 ? `${-r.streak}연패 중` : ''],
      ['경기당 득실', gp ? ((r.pf - r.pa) / gp > 0 ? '+' : '') + ((r.pf - r.pa) / gp).toFixed(1) : '-', gp ? `${(r.pf / gp).toFixed(1)}점 넣고 ${(r.pa / gp).toFixed(1)}점 내줌` : ''],
      ['팀 분위기', Dyn.tone(Dyn.team(G, t.tid).avg), `결속 ${Dyn.team(G, t.tid).cohesion}`],
      ['남은 연봉 예산', bud > 0 ? U.money(bud) : '없음', `<a class="lnk" href="#/finance/money">트레이드 현금 ${U.money(F.budget(G).cash)}</a>`],
    ];
    return `<div class="home">
      <div class="kpis wide">${kp.map(([a, b, d]) => `<div><h3>${a}</h3><b>${b}</b><div class="small muted">${d || '&nbsp;'}</div></div>`).join('')}
        <div><h3>이사회 신뢰</h3><b>${c}</b><div class="bar" style="margin-top:5px"><i style="width:${c}%;background:${c < 30 ? 'var(--bad)' : c < 55 ? 'var(--warn)' : 'var(--good)'}"></i></div></div></div>
      ${nextMatch()}
      ${App.rankHome()}
      ${App.panel('할 일', todo.length ? `<div class="todo">${todo.slice(0, 7).map(x => `<a href="#/${x.href}" class="${x.lv}">${I(x.ic)}<span>${esc(x.txt)}</span>${I('right', 'sm')}</a>`).join('')}</div>` : App.empty('급한 일이 없습니다', '계속을 눌러 시간을 진행하세요'), { cls: 'm-todo', ic: 'check', r: `목표: ${esc((G.board.exp?.txt || '-').split(' — ')[0])}` })}
      ${App.panel('받은 편지함', G.inbox.slice(0, 7).map(m => msgRow(m, false)).join('') || App.empty('편지가 없습니다'), { cls: 'm-mail flush', ic: 'mail', r: App.more('inbox') })}
      ${G.phase === 'preseason' ? App.panel('시즌 주요 일정', steps(), { cls: 'm-week', ic: 'calendar', r: App.more('schedule/calendar', '달력') }) : App.panel('이번 주', weekStrip(), { cls: 'm-week', ic: 'calendar', r: App.more('schedule/calendar', '달력') })}
      ${App.panel(`${App.confName(t.conf)} 순위`, table, { cls: 'm-table', r: App.more('standings', '전체') })}
      ${leaders()}
      ${App.panel('최근 경기 점수 차', chart, { cls: 'm-flow', r: App.more('data/trend', '시즌 흐름') })}
      ${App.panel('부상 선수', inj.length ? `<table class="t"><tbody>${inj.slice(0, 6).map(p => `<tr data-pid="${p.pid}"><td>${App.plink(p)}</td><td class="small muted">${esc(p.injury.type)}</td><td class="r"><b class="num">${p.injury.days}일</b></td></tr>`).join('')}</tbody></table>` : App.empty('모두 건강합니다'), { r: App.more('medical', '의무실') })}
      ${App.panel('리그 소식', newsList(G.news.slice(0, 8)), { cls: 'm-news', ic: 'news', r: App.more('news') })}
    </div>`;
  };

  // ---------- 리그 소식 ----------
  const NEWS_T = [['all', '전체'], ['trade', '트레이드'], ['fa', '계약'], ['injury', '부상'], ['perf', '기록'], ['award', '시상'], ['draft', '드래프트'], ['season', '리그']];
  const nIcon = t => ({ trade: 'swap', fa: 'pen', injury: 'medic', perf: 'bolt', award: 'medal', draft: 'cap', champ: 'trophy', retire: 'history', team: 'flag', season: 'ball' }[t] || 'news');
  // 소식 글 속 선수 이름에 링크를 단다(이름이 뚜렷이 맞을 때만)
  let nameIdx = null;
  function linkNames(txt) {
    const G = G_();
    if (!nameIdx || nameIdx.G !== G || nameIdx.n !== Object.keys(G.players).length) { const m = new Map(); for (const p of Object.values(G.players)) if (!m.has(p.name) || p.tid >= 0) m.set(p.name, p); nameIdx = { G, n: Object.keys(G.players).length, m }; }
    return esc(txt).replace(/[A-ZÀ-Ž][\p{L}.'’&;#0-9-]*(?: [A-ZÀ-Žd][\p{L}.'’&;#0-9-]*){1,3}/gu, s => {
      const w = s.split(' '), un = x => x.replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      for (let n = w.length; n >= 2; n--) for (let i = 0; i + n <= w.length; i++) { const part = w.slice(i, i + n).join(' '), p = nameIdx.m.get(un(part)); if (p) return s.replace(part, App.plink(p)); }
      return s;
    });
  }
  App.linkNames = linkNames;
  const newsList = list => list.length ? `<div class="news">${list.map(n => `<div>${I(nIcon(n.type))}<span class="faint small num">${U.fmtDateShort(n.date)}</span><span>${linkNames(App.plainTitle(n.text))}</span></div>`).join('')}</div>` : App.empty('소식이 없습니다');
  App.newsList = newsList;
  S.news = () => {
    const G = G_(), f = App.ui.tabs.news || 'all', t = G.teams[G.userTid], mine = App.ui.tabs.newsMine === '1';
    const hit = n => (f === 'all' || n.type === f || (f === 'season' && ['season', 'team', 'champ', 'retire'].includes(n.type))) && (!mine || n.text.includes(t.ko) || n.text.includes(`${t.abbr} 받음`) || L.roster(G, t.tid).some(p => n.text.includes(p.name)));
    const list = G.news.filter(hit), by = [];
    for (const n of list.slice(0, 200)) { if (!by.length || by[by.length - 1][0] !== n.date) by.push([n.date, []]); by[by.length - 1][1].push(n); }
    App.head({ sub: `최근 소식 ${G.news.length}건` });
    return `<div class="fbar">${App.seg('news', NEWS_T, f)}${App.seg('newsMine', [['0', '리그 전체'], ['1', '우리 팀']], mine ? '1' : '0')}</div>
      ${by.length ? `<section class="card"><h2>${I('news')}${f === 'all' ? '모든 소식' : NEWS_T.find(x => x[0] === f)[1]}</h2>${by.map(([d, ns]) => `<h3 class="dayh">${U.fmtDate(d)}</h3>${newsList(ns)}`).join('')}</section>` : `<section class="card">${App.empty('맞는 소식이 없습니다')}</section>`}`;
  };

  // ---------- 받은 편지함 ----------
  function msgRow(m, on) {
    const f = App.fromOf(m);
    return `<a class="mitem ${m.read ? '' : 'unread'} ${on ? 'on' : ''}" href="#/inbox/${m.id}">${f.team ? `<span class="mava">${App.tchip(f.team)}</span>` : `<span class="mava">${I(f.ic)}</span>`}<div><b>${esc(App.plainTitle(m.title))}</b><span>${esc(f.who)} · ${U.fmtDateShort(m.date)}${App.isTodo(m) ? ' · <em>답장 필요</em>' : ''}</span></div></a>`;
  }
  S.inbox = id => {
    const G = G_(), f = App.ui.tabs.inbox || 'all', phone = App.isPhone();
    const list = G.inbox.filter(m => f === 'all' || (f === 'new' && !m.read) || (f === 'todo' && App.isTodo(m)) || (f === 'coach' && ['coach', 'pos', 'scout', 'injury'].includes(m.type)) || (f === 'board' && ['board', 'contract', 'info'].includes(m.type)));
    const sel = id ? G.inbox.find(m => m.id === +id) : phone ? null : list[0] || null;
    const wasNew = sel && !sel.read;
    if (sel) sel.read = true;
    if (wasNew && f === 'new' && !list.includes(sel)) list.unshift(sel);
    const un = G.inbox.filter(m => !m.read).length, td = G.inbox.filter(App.isTodo).length;
    App.head({ sub: un ? `읽지 않은 편지 ${un}통` : '모두 읽었습니다', acts: `<button class="btn sm" data-act="readAll" ${un ? '' : 'disabled'}>모두 읽음</button>` });
    return `<div class="inbox ${id ? 'open' : ''}">
      <div class="card flush mcol"><div class="fbar in">${App.seg('inbox', [['all', '전체'], ['new', `안 읽음${un ? ' ' + un : ''}`], ['todo', `할 일${td ? ' ' + td : ''}`], ['coach', '코치진'], ['board', '구단']], f)}</div>
        <div class="mlist">${list.slice(0, 150).map(m => msgRow(m, sel && m.id === sel.id)).join('') || App.empty('편지가 없습니다')}</div></div>
      <div class="card mread">${sel ? message(sel) : App.empty('편지를 고르세요')}</div>
    </div>`;
  };
  function message(m) {
    const G = G_(), f = App.fromOf(m), i = G.inbox.indexOf(m);
    let acts = '';
    if (m.type === 'offer' && !m.done && m.offer) acts = offerTable(m.offer) + `<div class="row" style="margin-top:14px"><button class="btn pri" data-act="offerAccept" data-id="${m.id}">수락</button><button class="btn" data-act="offerDecline" data-id="${m.id}">거절</button><button class="btn" data-act="offerEdit" data-id="${m.id}">트레이드 화면에서 고치기</button></div>`;
    if (m.type === 'scout' && m.pids) {
      const still = m.pids.map(x => G.players[x]).filter(p => p && p.tid === -1);
      acts += still.length ? `<div class="row" style="margin-top:14px">${still.map(p => `<button class="btn pri" data-act="negotiate" data-pid="${p.pid}">${esc(p.name)} 협상</button>`).join('')}<button class="btn" data-act="scoutGo" data-id="${m.id}">자유계약 화면에서 보기</button></div>` : `<div class="note" style="margin-top:12px">이 선수들은 이미 시장을 떠났습니다: ${m.pids.map(x => G.players[x]).filter(Boolean).map(p => `${esc(p.name)} → ${p.tid >= 0 ? esc(G.teams[p.tid].ko) : p.tid === -3 ? '은퇴' : '시장 밖'}`).join(', ')}</div>`;
    }
    if (m.type === 'pos') acts += App.posMsgActs(m);
    const p = m.pid && G.players[m.pid];
    if (p) acts += `<div class="pmini">${App.pcard(p)}<div class="row" style="padding:0 10px 10px"><a class="btn sm" href="#/player/${p.pid}">선수 정보</a>${p.tid === G.userTid && (m.type === 'complaint' || m.type === 'talk') ? `<button class="btn sm pri" data-act="talkOpen" data-pid="${p.pid}">면담하기</button>` : ''}</div></div>`;
    const pv = G.inbox[i + 1], nx = G.inbox[i - 1];
    return `<div class="mtop"><a class="btn sm show-m" href="#/inbox">${I('left')}목록</a><span class="sp"></span>${nx ? `<a class="iconbtn sm" href="#/inbox/${nx.id}" title="다음(새) 편지">${I('up')}</a>` : ''}${pv ? `<a class="iconbtn sm" href="#/inbox/${pv.id}" title="이전 편지">${I('down')}</a>` : ''}</div>
      <div class="mhd"><span class="mava lg">${f.team ? `<span class="tbadge" style="${App.tstyle(f.team)}">${esc(f.team.abbr)}</span>` : I(f.ic)}</span><div><h2>${esc(App.plainTitle(m.title))}</h2><span class="small muted">${esc(f.who)} · ${U.fmtDate(m.date)}</span></div></div>
      <div class="mbody">${m.body.replace(/<b>🧠/g, '<b>')}</div>${m.done ? `<div class="note" style="margin-top:12px">${esc(m.done)}</div>` : ''}${acts}`;
  }
  // 트레이드 제안: 받는 것과 주는 것을 표로
  function offerTable(o) {
    const G = G_(), cy = AI.capYear(G), them = G.teams[o.a], me = G.teams[G.userTid];
    const side = (ids, ks, head, cash) => `<div><h3>${head}</h3><table class="t"><tbody>${ids.map(id => G.players[id]).filter(Boolean).map(p => `<tr data-pid="${p.pid}"><td>${App.plink(p)}</td><td class="c">${p.pos}</td><td class="r">${App.age(p)}세</td><td class="c">${App.ovr(p.ovr)}</td><td class="r">${App.salTxt(p)}<div class="small muted">${p.contract ? U.seasonLabel(p.contract.exp) + '까지' : ''}</div></td></tr>`).join('')}${ks.map(id => G.picks.find(k => k.id === id)).filter(Boolean).map(k => `<tr><td colspan="5">${k.season} ${k.round}라운드 지명권 (${esc(G.teams[k.orig].abbr)})</td></tr>`).join('') || (ids.length || cash ? '' : '<tr><td class="muted">없음</td></tr>')}${cash ? `<tr><td colspan="5">현금 <b>${U.money(cash)}</b></td></tr>` : ''}</tbody></table><div class="small muted" style="margin-top:4px">연봉 합계 ${U.money(ids.reduce((s, id) => s + (G.players[id] ? App.salOf(G.players[id], cy) : 0), 0))}</div></div>`;
    const v = AI.tradeDelta(G, o, G.userTid), d = v.gets - v.gives;
    return `<div class="grid g2" style="margin-top:12px">${side(o.ap, o.ak, '받는 것', o.ac)}${side(o.bp, o.bk, '주는 것', o.bc)}</div>
      <table class="t dealt" style="margin-top:10px"><thead><tr><th>${U.seasonLabel(cy)}</th><th class="r">${esc(me.abbr)}</th><th class="r">${esc(them.abbr)}</th></tr></thead><tbody>${App.dealMoney(o)}</tbody></table><div class="note" style="margin-top:10px">${I('report', 'sm')} 수석 코치: ${d > 1.2 ? '우리에게 이득으로 보입니다.' : d > -0.8 ? '서로 주고받는 것이 비슷합니다.' : '우리가 손해를 보는 거래로 보입니다.'}</div>`;
  }
  A.readAll = () => { for (const m of G_().inbox) m.read = true; App.toast('모두 읽음으로 표시했습니다'); App.rerender(); };
  // 제안을 지금 그대로 받을 수 있는지. 안 되면 까닭을 돌려준다
  App.offerProblem = o => {
    const G = G_(), pick = (id, tid) => { const k = G.picks.find(x => x.id === id); return k && k.tid === tid && !k.used; };
    const still = o.ap.every(id => G.players[id] && G.players[id].tid === o.a) && o.bp.every(id => G.players[id] && G.players[id].tid === o.b) && o.ak.every(id => pick(id, o.a)) && o.bk.every(id => pick(id, o.b));
    if (!still) return { gone: '자산 구성이 바뀌어 제안이 무효가 되었습니다.' };
    if (!App.tradeAllowed()) return { why: '지금은 트레이드할 수 없습니다' };
    const errs = AI.tradeCheck(G, o); return errs.length ? { why: errs[0] } : null;
  };
  A.offerAccept = el => {
    const G = G_(), m = G.inbox.find(x => x.id === +el.dataset.id), no = App.offerProblem(m.offer);
    if (no) { if (no.gone) { m.done = no.gone; App.rerender(); } else App.toast(no.why, 4000); return; }
    Season.userTrade(G, m.offer); m.done = '트레이드를 수락했습니다.'; if (App.chatDone) App.chatDone(m.id, m.done);
    App.toast('트레이드 성사!'); App.autosave(); App.rerender();
  };
  A.offerDecline = el => { const m = G_().inbox.find(x => x.id === +el.dataset.id); m.done = '제안을 거절했습니다.'; Season.tell(G_(), 'answered', m.offer, false); if (App.chatDone) App.chatDone(m.id, m.done); App.rerender(); };
  A.offerEdit = el => App.offerEdit(G_().inbox.find(x => x.id === +el.dataset.id).offer);
  App.offerEdit = o => {
    App.ui.trade = { partner: o.a, mine: o.bp.slice(), theirs: o.ap.slice(), myPicks: o.bk.slice(), theirPicks: o.ak.slice(), myCash: o.bc || 0, theirCash: o.ac || 0 };
    App.go('#/trade');
  };
  App.tradeAllowed = () => {
    const G = G_();
    if (G.phase === 'regular' && G.date > G.cal.deadline) return false;
    return !(G.phase === 'playin' || G.phase === 'playoffs');
  };
})();
