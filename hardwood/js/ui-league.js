// 시즌: 일정·결과 · 달력 · 리그 경기 · 경기 보고서 · 순위 · NBA컵 · 플레이오프 · 수상 경쟁 · 신생팀
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, Season = HM.Season, Sim = HM.Sim, App = HM.App, I = HM.Icon, Ev = HM.Events, Ch = HM.Charts;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;
  const pc = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '-';
  const sg = v => { const s = v.toFixed(1); return s === '-0.0' ? '0.0' : (v > 0 && s !== '0.0' ? '+' : '') + s; };
  const wdOf = d => '일월화수목금토'[new Date(d + 'T12:00:00Z').getUTCDay()];

  // 전력 차로 본 홈 팀 예상 승률(시뮬레이션 결과에 맞춘 식: 전력 1당 약 1.8점, 홈 이점 약 2.2점, 점수 차 표준편차 14)
  App.winProb = g => {
    const G = G_(), m = (L.strength(G, g.h) - L.strength(G, g.a)) * 1.8 + (g.neutral ? 0 : 2.2), x = m / 14;
    const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  };
  const myProb = (g, tid) => g.h === tid ? App.winProb(g) : 1 - App.winProb(g);
  const probTxt = p => `<span class="num ${p >= 0.6 ? 'goodtx' : p <= 0.4 ? 'badtx' : ''}" title="두 팀 전력과 홈 이점으로 본 예상 승률">${Math.round(p * 100)}%</span>`;

  // ---------- 경기 하나의 기록 ----------
  // 우리 경기·플레이오프는 저장된 것을, 나머지는 이번 시즌 선수별 경기 기록에서 되살린다
  App.gameBox = gid => {
    const G = G_(); if (G.games[gid]) return G.games[gid];
    const g = G.schedule.find(x => x.gid === gid); if (!g || !g.played || G.logsSeason !== G.season) return null;
    const side = (tid, pts) => ({ tid, pts, q: null, st: null, players: [] }), T = [side(g.h, g.hs), side(g.a, g.as)];
    const K = ['pts', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'pf', 'pm'];
    for (const pid in G.logs) for (const r of G.logs[pid]) if (r[0] === gid) { const o = { pid: +pid, gs: r[2], min: r[3] * 6, rat: r[19] / 10 }; K.forEach((k, i) => { o[k] = r[4 + i]; }); T[r[1] === g.h ? 0 : 1].players.push(o); }
    if (!T[0].players.length || !T[1].players.length) return null;
    return { gid, date: g.date, h: g.h, a: g.a, type: g.type, cup: g.cup, neutral: g.neutral, series: g.series, lite: true, res: { teams: T, ot: g.ot || 0, injuries: [], lead: null } };
  };
  const gameHref = g => G_().logsSeason === G_().season || G_().games[g.gid] ? `#/game/${g.gid}` : null;
  const totals = side => { const t = {}; for (const k of ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf']) t[k] = side.players.reduce((s, p) => s + (p[k] || 0), 0); return t; };
  // 어떤 경기의 우리 쪽(또는 한 팀) 최다 득점
  const topOf = (g, tid) => { const b = G_().games[g.gid]; if (!b) return null; const s = b.res.teams[b.h === tid ? 0 : 1]; return s.players.slice().sort((a, c) => c.pts - a.pts)[0] || null; };

  // ---------- 일정·결과 ----------
  function results() {
    const G = G_(), me = G.userTid, games = App.myGames(), months = [...new Set(games.map(g => g.date.slice(0, 7)))], ng = Season.nextUserGame(G);
    if (!games.length) return `<div class="card">${App.empty('일정이 아직 나오지 않았습니다', '새 시즌이 시작되면 일정이 나옵니다.')}</div>`;
    const nextReal = games.find(g => !g.played), def = nextReal ? nextReal.date.slice(0, 7) : months[months.length - 1];
    const cur = App.ui.tabs.fxm === 'all' || months.includes(App.ui.tabs.fxm) ? App.ui.tabs.fxm : def;
    let w = 0, l = 0; const cum = new Map(), mon = {};
    for (const g of games) if (g.played) { const o = App.outcome(g, me); if (g.type === 'reg') { if (o.win) w++; else l++; } cum.set(g.gid, `${w}-${l}`); const m = mon[g.date.slice(0, 7)] = mon[g.date.slice(0, 7)] || [0, 0]; m[o.win ? 0 : 1]++; }
    const rank = {}; for (const c of ['E', 'W']) Season.standings(G, c).forEach((x, i) => { rank[x.t.tid] = i + 1; });
    const row = g => {
      const o = App.outcome(g, me), r = L.rec(G, o.opp.tid), top = g.played ? topOf(g, me) : null, p = top && G.players[top.pid];
      return `<tr class="${nextReal && g.gid === nextReal.gid ? 'me' : ''}"><td class="num">${U.fmtDateShort(g.date)} <span class="faint">${wdOf(g.date)}</span></td><td class="c hide-m">${App.siteTxt(g, me)}</td><td class="two"><span class="show-m faint vsm">${App.vsMark(g, me)}</span>${App.tchip(o.opp)} ${App.tlink(o.opp)} ${App.gameTag(g)}</td><td class="r muted hide-m">${r.w}-${r.l} <span class="faint">${App.confName(o.opp.conf)} ${rank[o.opp.tid]}위</span></td>
        <td>${g.played ? App.resLink(g, me) : g.date === G.date ? '<span class="pill info">오늘</span>' : '<span class="faint hide-m">예정</span>'}<span class="show-m">${g.played ? '' : ` ${probTxt(myProb(g, me))}`}</span></td><td class="r hide-m">${g.played ? '' : probTxt(myProb(g, me))}</td><td class="hide-m">${p ? `${App.plink(p)} <b class="num">${top.pts}</b>점` : ''}</td><td class="r muted">${g.type === 'reg' && g.played ? cum.get(g.gid) : ''}</td></tr>`;
    };
    const shown = cur === 'all' ? games : games.filter(g => g.date.startsWith(cur));
    const chips = `<div class="fbar"><div class="seg" role="group" aria-label="달">${months.map(m => `<button class="${m === cur ? 'on' : ''}" aria-pressed="${m === cur}" data-act="tab" data-group="fxm" data-tab="${m}">${+m.slice(5)}월${mon[m] ? ` <span class="faint">${mon[m][0]}-${mon[m][1]}</span>` : ''}</button>`).join('')}<button class="${cur === 'all' ? 'on' : ''}" data-act="tab" data-group="fxm" data-tab="all">전체</button></div></div>`;
    let lastM = '';
    const body = shown.map(g => { const m = g.date.slice(0, 7), h = cur === 'all' && m !== lastM ? `<tr class="sum"><td colspan="8"><b>${m.slice(0, 4)}년 ${+m.slice(5)}월</b></td></tr>` : ''; lastM = m; return h + row(g); }).join('');
    // 갈래별 성적
    const spl = {}, add = (k, win) => { const s = spl[k] = spl[k] || [0, 0]; s[win ? 0 : 1]++; };
    let prev = null;
    for (const g of games) { if (g.played && g.type === 'reg') { const o = App.outcome(g, me), t = o.opp, u = G.teams[me]; add(g.neutral ? '중립 경기' : o.home ? '홈' : '원정', o.win); add(t.conf === u.conf ? '같은 컨퍼런스' : '다른 컨퍼런스', o.win); if (t.conf === u.conf && t.div === u.div) add('같은 디비전', o.win); if (Math.abs(o.my - o.op) <= 5) add('5점 차 이내', o.win); if (g.ot) add('연장전', o.win); if (prev && U.dayDiff(prev, g.date) === 1) add('이틀 연속 경기', o.win); const or = L.rec(G, t.tid); add(or.w > or.l ? '5할 넘는 팀 상대' : '5할 이하 팀 상대', o.win); } prev = g.date; }
    const order = ['홈', '원정', '중립 경기', '같은 컨퍼런스', '다른 컨퍼런스', '같은 디비전', '5할 넘는 팀 상대', '5할 이하 팀 상대', '5점 차 이내', '연장전', '이틀 연속 경기'].filter(k => spl[k]);
    const soon = games.filter(g => !g.played).slice(0, 8), r = L.rec(G, me);
    App.head({ sub: `${r.w}승 ${r.l}패 · ${ng ? `다음 경기 ${U.fmtDateShort(ng.date)} ${App.siteTxt(ng, me)} ${esc(G.teams[ng.h === me ? ng.a : ng.h].ko)}` : '남은 경기 없음'}` });
    return `<div class="cols"><div class="stack">${chips}<section class="card tight"><div class="tw"><table class="t"><thead><tr><th>날짜</th><th class="c hide-m">장소</th><th>상대</th><th class="r hide-m">상대 성적</th><th>결과<span class="show-m">·예상</span></th><th class="r hide-m" title="전력과 홈 이점으로 본 예상 승률">예상</th><th class="hide-m">우리 최다 득점</th><th class="r">성적</th></tr></thead><tbody>${body}</tbody></table></div></section></div>
      <div class="stack">${soon.length ? App.panel('다가오는 경기', `<table class="t"><tbody>${soon.map(g => { const o = App.outcome(g, me); return `<tr><td class="num">${U.fmtDateShort(g.date)}</td><td class="c">${App.vsMark(g, me)}</td><td>${App.tchip(o.opp)}</td><td style="width:36%"><div class="bar"><i style="width:${Math.round(myProb(g, me) * 100)}%"></i></div></td><td class="r">${probTxt(myProb(g, me))}</td></tr>`; }).join('')}</tbody></table>`, { ic: 'calendar', r: '예상 승률' }) : ''}
      ${App.panel('갈래별 성적', order.length ? `<table class="t"><tbody>${order.map(k => `<tr><td>${k}</td><td class="r num">${spl[k][0]}승 ${spl[k][1]}패</td><td class="r num muted">${pc(spl[k][0], spl[k][1])}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small" style="margin:0">경기를 치르면 홈·원정, 접전 성적이 나옵니다.</p>', { ic: 'chart', r: '정규시즌' })}</div></div>`;
  }

  // ---------- 달력 ----------
  const markOf = G => {
    const c = G.cal || {}, m = {}, put = (d, t, k) => { if (d) (m[d] = m[d] || []).push([t, k]); };
    put(c.open, '개막', 'info'); put(c.deadline, '트레이드 마감', 'warn'); put(c.asg, '올스타전', 'cup'); put(c.end, '정규시즌 끝', 'info'); put(c.draft, '드래프트', 'cup'); put(c.resign, '재계약 기간', 'warn'); put(c.fa, 'FA 시장 개장', 'info');
    if (G.cup) { put(G.cup.dates.qf, 'NBA컵 8강', 'cup'); put(G.cup.dates.sf, 'NBA컵 준결승', 'cup'); put(G.cup.dates.f, 'NBA컵 결승', 'cup'); }
    return m;
  };
  function calendar(arg) {
    const G = G_(), me = G.userTid, first = (G.cal.pre || G.date).slice(0, 7), last = (G.cal.faEnd || G.cal.fa || G.date).slice(0, 7);
    let m = /^\d{4}-\d{2}$/.test(arg || '') ? arg : G.date.slice(0, 7); if (m < first) m = first; if (m > last) m = last;
    const [y, mo] = m.split('-').map(Number), step = n => { const d = new Date(Date.UTC(y, mo - 1 + n, 1)); return d.toISOString().slice(0, 7); };
    const days = new Date(Date.UTC(y, mo, 0)).getUTCDate(), lead = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(), mark = markOf(G), by = {};
    for (const g of App.myGames()) by[g.date] = g;
    let w = 0, l = 0; for (const d in by) if (d.startsWith(m) && by[d].played) { if (App.outcome(by[d], me).win) w++; else l++; }
    const cell = n => {
      const d = `${m}-${String(n).padStart(2, '0')}`, g = by[d], ev = mark[d] || [], o = g && App.outcome(g, me);
      const inner = `<span class="cd">${n}</span>${ev.map(([t, k]) => `<span class="pill ${k}">${t}</span>`).join('')}${g ? `<span class="cg"><span class="faint">${App.vsMark(g, me)}</span> ${App.tchip(o.opp)}</span><span class="hide-m">${App.gameTag(g)}</span>${g.played ? `<span class="cr"><span class="wl ${o.win ? 'w' : 'l'}">${o.win ? '승' : '패'}</span> <span class="num hide-m">${o.my}-${o.op}</span></span>` : `<span class="cr">${probTxt(myProb(g, me))}</span>`}` : ''}`;
      const cls = `cday ${d === G.date ? 'now' : ''} ${d < G.date ? 'past' : ''} ${g ? 'has' : ''}`;
      return g && g.played ? `<a class="${cls}" href="#/game/${g.gid}">${inner}</a>` : `<div class="${cls}">${inner}</div>`;
    };
    App.head({ sub: w + l ? `${mo}월 ${w}승 ${l}패` : `${y}년 ${mo}월` });
    const nav = (t, ic, lab) => t >= first && t <= last ? `<a class="btn sm" href="#/schedule/calendar/${t}" aria-label="${lab}">${I(ic)}</a>` : `<button class="btn sm" disabled aria-label="${lab}">${I(ic)}</button>`;
    return `<div class="fbar">${nav(step(-1), 'left', '이전 달')}<b class="calt">${y}년 ${mo}월</b>${nav(step(1), 'right', '다음 달')}<a class="btn sm" href="#/schedule/calendar/${G.date.slice(0, 7)}">오늘</a><span class="small muted">남은 경기의 숫자는 예상 승률입니다.</span></div>
      <section class="card tight"><div class="cal"><div class="ch">일</div><div class="ch">월</div><div class="ch">화</div><div class="ch">수</div><div class="ch">목</div><div class="ch">금</div><div class="ch">토</div>${'<div class="cday off"></div>'.repeat(lead)}${Array.from({ length: days }, (_, i) => cell(i + 1)).join('')}${'<div class="cday off"></div>'.repeat((7 - (lead + days) % 7) % 7)}</div></section>`;
  }

  // ---------- 리그 경기(하루) ----------
  const gcard = g => {
    const G = G_(), H = G.teams[g.h], V = G.teams[g.a], hw = g.played && g.hs > g.as, href = g.played ? gameHref(g) : null, p = App.winProb(g), mine = g.h === G.userTid || g.a === G.userTid;
    const line = (t, pts, win) => { const r = L.rec(G, t.tid); return `<span class="gl ${g.played ? win ? 'w' : 'l' : ''}">${App.tchip(t)}<span class="nm">${esc(t.ko)}</span>${g.played ? `<b class="num">${pts}</b>` : `<span class="muted num">${r.w}-${r.l}</span>`}</span>`; };
    const inner = `${line(V, g.as, !hw)}${line(H, g.hs, hw)}<span class="gf">${g.played ? `종료${g.ot ? ` · ${g.ot > 1 ? g.ot : ''}연장` : ''}` : `예상 ${esc((p >= 0.5 ? H : V).abbr)} ${Math.round(Math.max(p, 1 - p) * 100)}%`} ${App.gameTag(g)}${g.neutral ? ' <span class="pill">중립</span>' : ''}</span>`;
    return href ? `<a class="gc ${mine ? 'me' : ''}" href="${href}">${inner}</a>` : `<div class="gc ${mine ? 'me' : ''}">${inner}</div>`;
  };
  App.gameCard = gcard;
  function leagueDay(arg) {
    const G = G_(), dates = [...new Set(G.schedule.map(g => g.date))].sort();
    if (!dates.length) return `<div class="card">${App.empty('일정이 아직 나오지 않았습니다')}</div>`;
    const lastPlayed = dates.filter(d => G.schedule.some(g => g.date === d && g.played)).pop();
    const d = dates.includes(arg) ? arg : lastPlayed || dates[0], i = dates.indexOf(d), list = G.schedule.filter(g => g.date === d);
    const strip = dates.slice(Math.max(0, i - 3), Math.max(0, i - 3) + 7);
    App.head({ sub: `${U.fmtDate(d)} · ${list.length}경기` });
    // 이날 가장 빛난 선수
    let best = [];
    if (G.logsSeason === G.season && list.some(g => g.played)) { const ids = new Set(list.map(g => g.gid)); for (const pid in G.logs) for (const r of G.logs[pid]) if (ids.has(r[0])) best.push({ p: G.players[pid], r }); best = best.filter(x => x.p).sort((a, b) => b.r[19] - a.r[19]).slice(0, 10); }
    const nav = (k, ic, lab) => dates[k] ? `<a class="btn sm" href="#/schedule/league/${dates[k]}" aria-label="${lab}">${I(ic)}</a>` : `<button class="btn sm" disabled aria-label="${lab}">${I(ic)}</button>`;
    return `<div class="fbar">${nav(i - 1, 'left', '이전 날')}<div class="seg">${strip.map(x => `<a class="${x === d ? 'on' : ''}" href="#/schedule/league/${x}">${U.fmtDateShort(x)} ${wdOf(x)}</a>`).join('')}</div>${nav(i + 1, 'right', '다음 날')}</div>
      <div class="gcs">${list.map(gcard).join('')}</div>
      ${best.length ? App.panel('이날의 활약', `<div class="tw"><table class="t"><thead><tr><th>선수</th><th class="hide-m">팀</th><th class="r hide-m">분</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th><th class="r">스틸</th><th class="r">블록</th><th class="r hide-m">야투</th><th class="r">평점</th></tr></thead><tbody>${best.map(({ p, r }) => `<tr data-pid="${p.pid}" class="${r[1] === G.userTid ? 'me' : ''}"><td class="two">${App.plink(p)}<div class="show-m small muted">${App.tchip(G.teams[r[1]])} ${Math.round(r[3] / 10)}분 · 야투 ${r[11]}-${r[12]}</div></td><td class="hide-m">${App.tchip(G.teams[r[1]])}</td><td class="r hide-m">${Math.round(r[3] / 10)}</td><td class="r"><b>${r[4]}</b></td><td class="r">${r[5] + r[6]}</td><td class="r">${r[7]}</td><td class="r">${r[8]}</td><td class="r">${r[9]}</td><td class="r hide-m">${r[11]}-${r[12]}</td><td class="r">${App.ratTxt(r[19] / 10)}</td></tr>`).join('')}</tbody></table></div>`, { cls: 'tight', ic: 'star' }) : ''}`;
  }
  S.schedule = (tab, arg) => tab === 'calendar' ? calendar(arg) : tab === 'league' ? leagueDay(arg) : results();

  // ---------- 경기 보고서 ----------
  const boxTable = (side, t) => {
    const G = G_(), rows = side.players.filter(s => s.min > 0).sort((a, b) => b.gs - a.gs || b.min - a.min), dnp = side.players.filter(s => !s.min), tot = totals(side);
    return App.panel(`${App.tchip(t)} ${esc(t.ko)}`, `<div class="tw stick"><table class="t"><thead><tr><th>선수</th><th class="r">분</th><th class="r">득점</th><th class="r">야투</th><th class="r">3점</th><th class="r">자유투</th><th class="r" title="공격 리바운드">공리</th><th class="r">리바</th><th class="r">어시</th><th class="r">스틸</th><th class="r">블록</th><th class="r">턴오버</th><th class="r">파울</th><th class="r" title="출전 중 팀 득실">+/−</th><th class="r">평점</th></tr></thead><tbody>
      ${rows.map((s, i) => { const p = G.players[s.pid], r = s.rat ?? Sim.rating(s); return `<tr data-pid="${s.pid}" class="${i < 5 && s.gs && rows[i + 1] && !rows[i + 1].gs ? 'cutg' : ''}"><td>${p ? App.plink(p) : '-'}${s.gs ? ' <span class="slot">선발</span>' : ''}</td><td class="r">${Math.round(s.min / 60)}</td><td class="r"><b>${s.pts}</b></td><td class="r">${s.fgm}-${s.fga}</td><td class="r">${s.tpm}-${s.tpa}</td><td class="r">${s.ftm}-${s.fta}</td><td class="r">${s.orb}</td><td class="r">${s.orb + s.drb}</td><td class="r">${s.ast}</td><td class="r">${s.stl}</td><td class="r">${s.blk}</td><td class="r">${s.tov}</td><td class="r">${s.pf}</td><td class="r">${s.pm > 0 ? '+' : ''}${s.pm}</td><td class="r">${App.ratTxt(r)}</td></tr>`; }).join('')}
      <tr class="sum"><td><b>합계</b></td><td></td><td class="r"><b>${tot.pts}</b></td><td class="r">${tot.fgm}-${tot.fga}</td><td class="r">${tot.tpm}-${tot.tpa}</td><td class="r">${tot.ftm}-${tot.fta}</td><td class="r">${tot.orb}</td><td class="r">${tot.orb + tot.drb}</td><td class="r">${tot.ast}</td><td class="r">${tot.stl}</td><td class="r">${tot.blk}</td><td class="r">${tot.tov}</td><td class="r">${tot.pf}</td><td></td><td></td></tr></tbody></table></div>${dnp.length ? `<div class="small muted" style="padding:6px 10px">출전하지 않음: ${dnp.map(s => esc(G.players[s.pid]?.name || '')).filter(Boolean).join(', ')}</div>` : ''}`, { cls: 'tight', r: `야투 ${App.pct(tot.fgm, tot.fga)}% · 3점 ${App.pct(tot.tpm, tot.tpa)}% · 자유투 ${App.pct(tot.ftm, tot.fta)}%` });
  };
  App.boxTables = gm => gm.res.teams.slice().reverse().sort((a, b) => (b.tid === G_().userTid) - (a.tid === G_().userTid)).map(s => boxTable(s, G_().teams[s.tid])).join('');
  // 팀 기록 비교(왼쪽 원정, 오른쪽 홈)
  App.gameCompare = (gm, short) => {
    const [H, V] = gm.res.teams, h = totals(H), v = totals(V), pct = (a, b) => b ? a / b * 100 : 0, one = x => x.toFixed(0), p1 = x => x.toFixed(1);
    const rows = [['야투 성공률', pct(v.fgm, v.fga), pct(h.fgm, h.fga), p1], ['3점 성공률', pct(v.tpm, v.tpa), pct(h.tpm, h.tpa), p1], ['3점 성공', v.tpm, h.tpm, one], ['자유투 시도', v.fta, h.fta, one], ['리바운드', v.orb + v.drb, h.orb + h.drb, one], ['공격 리바운드', v.orb, h.orb, one], ['어시스트', v.ast, h.ast, one], ['스틸', v.stl, h.stl, one], ['블록', v.blk, h.blk, one], ['턴오버', v.tov, h.tov, one, true]];
    const box = `<div class="cmps ${gm.h === G_().userTid ? 'mr' : ''}" style="margin-top:0">`; // 내 팀은 어느 쪽에 있든 파란색
    if (short) return `${box}${[0, 1, 4, 6, 9].map(i => rows[i]).map(([l, a, b, f, low]) => App.cmpRow(l, a, b, f, !!low)).join('')}</div>`;
    if (V.st && H.st && V.st.pitp !== undefined) rows.push(['페인트존 득점', V.st.pitp, H.st.pitp, one], ['두 번째 기회 득점', V.st.second, H.st.second, one]);
    return `${box}${rows.map(([l, a, b, f, low]) => App.cmpRow(l, a, b, f, !!low)).join('')}</div>`;
  };
  App.scoreHead = (gm, mid) => {
    const G = G_(), H = G.teams[gm.h], V = G.teams[gm.a], [rh, ra] = gm.res.teams, side = (t, s, win, away) => `<a class="tm ${away ? '' : 'away'}" href="#/team/${t.tid}"><span class="tbadge lg" style="${App.tstyle(t)}">${esc(t.abbr)}</span><div><b>${esc(t.ko)}</b><div class="small muted">${gm.neutral ? '중립' : away ? '원정' : '홈'} · ${App.recTxt(t.tid)}</div></div><span class="pts ${win ? '' : 'lose'}">${s.pts}</span></a>`;
    return `<div class="score">${side(V, ra, ra.pts > rh.pts, true)}<div class="mid">${mid}</div>${side(H, rh, rh.pts > ra.pts, false)}</div>`;
  };
  App.quarterTable = gm => {
    const G = G_(), [rh, ra] = gm.res.teams; if (!rh.q) return '';
    const n = Math.max(rh.q.length, ra.q.length), row = (t, s, o) => `<tr><td>${App.tchip(G.teams[t])}</td>${Array.from({ length: n }, (_, i) => `<td class="r ${(s.q[i] || 0) > (o.q[i] || 0) ? 'win' : ''}">${s.q[i] ?? 0}</td>`).join('')}<td class="r"><b>${s.pts}</b></td></tr>`;
    return `<table class="t qt"><thead><tr><th></th>${Array.from({ length: n }, (_, i) => `<th class="r">${i < 4 ? `${i + 1}Q` : `연장${n > 5 ? i - 3 : ''}`}</th>`).join('')}<th class="r">합계</th></tr></thead><tbody>${row(gm.a, ra, rh)}${row(gm.h, rh, ra)}</tbody></table>`;
  };
  App.flowChart = (gm, h = 210) => gm.flow && gm.flow.length > 4 ? Ch.box('flow', { v: gm.flow, step: 30, len: 2880 + (gm.res && gm.res.ot || 0) * 300, up: { name: G_().teams[gm.h].ko, cls: gm.h === G_().userTid ? 's1' : 's2' }, down: { name: G_().teams[gm.a].ko, cls: gm.h === G_().userTid ? 's2' : 's1' } }, { h, label: '점수 차 흐름', table: false }) : '';
  const bestOf = (gm, n) => gm.res.teams.flatMap(s => s.players.filter(p => p.min > 0).map(p => ({ s: p, tid: s.tid, r: p.rat ?? Sim.rating(p) }))).sort((a, b) => b.r - a.r).slice(0, n);
  App.gameStars = (gm, n = 6) => `<table class="t"><tbody>${bestOf(gm, n).map(({ s, tid, r }) => { const p = G_().players[s.pid]; return p ? `<tr data-pid="${p.pid}"><td>${App.tchip(G_().teams[tid])} ${App.plink(p)}</td><td class="r small">${s.pts}점 ${s.orb + s.drb}리바 ${s.ast}어시</td><td class="r">${App.ratTxt(r)}</td></tr>` : ''; }).join('')}</tbody></table>`;
  S.game = gid => {
    const G = G_(), gm = App.gameBox(+gid);
    if (!gm) return `<div class="card">${App.empty('이 경기의 기록이 없습니다', '경기 기록은 이번 시즌 동안만 보관됩니다.')}</div>`;
    const g = G.schedule.find(x => x.gid === +gid) || gm, tab = App.ui.tabs.game || 'sum', kind = App.gameKind(g), me = G.userTid, mine = g.h === me || g.a === me;
    const V = G.teams[gm.a], H = G.teams[gm.h], tabs = [['sum', '요약'], ['box', '박스스코어']].concat(gm.shots ? [['court', '슛 차트·하이라이트']] : []), cur = tabs.some(t => t[0] === tab) ? tab : 'sum';
    const list = mine ? App.myGames().filter(x => x.played) : G.schedule.filter(x => x.date === gm.date && x.played), at = list.findIndex(x => x.gid === +gid), nb = k => list[k] ? `<a class="btn sm" href="#/game/${list[k].gid}">${k < at ? I('left') + '이전 경기' : '다음 경기' + I('right')}</a>` : '';
    App.head({ title: `${V.ko} ${gm.neutral ? '대' : '@'} ${H.ko}`, short: `${V.abbr} ${gm.neutral ? '대' : '@'} ${H.abbr}`, sub: `${U.fmtDate(gm.date)}${kind ? ` · ${esc(kind)}` : ' · 정규시즌'}`, acts: nb(at - 1) + nb(at + 1) });
    const ot = gm.res.ot, ld = gm.res.lead, day = G.schedule.filter(x => x.date === gm.date && x.gid !== +gid && x.played).slice(0, 6);
    const head = `<section class="card">${App.scoreHead(gm, `<b>경기 종료${ot ? ` (${ot > 1 ? ot + '차 ' : ''}연장)` : ''}</b><span>${App.gameTag(g) || '정규시즌'}</span>`)}</section>`;
    const sum = () => `<div class="cols"><div class="stack">${gm.flow ? App.panel('점수 차 흐름', App.flowChart(gm), { ic: 'chart', r: ld ? `리드 바뀜 ${ld.changes}번 · 최대 리드 ${esc(V.abbr)} ${ld.max[1]}점, ${esc(H.abbr)} ${ld.max[0]}점` : '' }) : ''}${App.panel('팀 기록 비교', `<div class="mhead" style="margin-bottom:8px"><div class="mt l">${App.tchip(V)}</div><div class="mv"></div><div class="mt r">${App.tchip(H)}</div></div>` + App.gameCompare(gm), { ic: 'chart' })}</div>
      <div class="stack">${gm.res.teams[0].q ? App.panel('쿼터별 점수', App.quarterTable(gm), { ic: 'clock' }) : ''}${App.panel('최고 활약', App.gameStars(gm, 8), { ic: 'star', cls: 'tight', r: '평점 순' })}
      ${gm.res.injuries && gm.res.injuries.length ? App.panel('부상', `<ul class="small" style="margin:0;padding-left:18px">${gm.res.injuries.map(x => { const p = G.players[x.pid]; return `<li>${p ? App.plink(p) : ''} ${esc(x.type || '')}${x.days ? ` · 약 ${x.days}일` : ''}</li>`; }).join('')}</ul>`, { ic: 'medic' }) : ''}
      ${day.length ? App.panel('같은 날 다른 경기', `<div class="gcs one">${day.map(gcard).join('')}</div>`, { ic: 'calendar', r: App.more('schedule/league/' + gm.date, '모두 보기') }) : ''}</div></div>`;
    return `${head}${App.newsGame(+gid)}<div class="fbar" style="margin-top:10px">${App.seg('game', tabs, cur)}${gm.lite ? '<span class="small muted">다른 팀 경기는 선수 기록만 보관합니다.</span>' : ''}</div>${cur === 'box' ? `<div class="stack">${App.boxTables(gm)}</div>` : cur === 'court' ? App.boxCourtHtml(gm) : sum()}`;
  };
  App.afters.game = gid => { const gm = G_().games[+gid]; if (gm) App.boxCourtAfter(gm); };

  // ---------- 순위 ----------
  const poSpots = y => y <= 1983 ? 6 : y >= 2021 ? 6 : 8;
  // 남은 경기로 따져 본 확정: in(직행 확정), pi(플레이인 이상 확정), out(탈락 확정)
  function clinch(G, list) {
    const y = G.season, total = 82, n = poSpots(y), last = y >= 2021 ? 10 : n, out = {};
    if (G.phase === 'preseason') return out;
    for (const x of list) {
      const w = x.r.w, max = w + (total - w - x.r.l), over = list.filter(o => o !== x && o.r.w + (total - o.r.w - o.r.l) >= w).length, sure = list.filter(o => o !== x && o.r.w > max).length;
      out[x.t.tid] = over < n ? 'in' : over < last && last > n ? 'pi' : sure >= last ? 'out' : '';
    }
    return out;
  }
  const CL = { in: ['good', '진출'], pi: ['info', '10위'], out: ['bad', '탈락'] };
  const table = (list, opt = {}) => {
    const G = G_(), y = G.season, n = poSpots(y), gb = Season.gamesBehind(list), cl = opt.cut ? clinch(G, list) : {};
    return `<div class="tw"><table class="t st1"><thead><tr><th class="c">#</th><th>팀</th><th class="r">승</th><th class="r">패</th><th class="r pc">승률</th><th class="r" title="1위와의 승차">승차</th><th class="r hide-m ${opt.wide ? '' : 'hide-w'}">홈</th><th class="r hide-m ${opt.wide ? '' : 'hide-w'}">원정</th>${opt.wide ? '<th class="r hide-m">컨퍼런스</th><th class="r hide-m">디비전</th><th class="r hide-m">득점</th><th class="r hide-m">실점</th>' : ''}<th class="r">득실</th><th class="c hide-m">최근 5경기</th><th class="r hide-m">연속</th></tr></thead><tbody>
      ${list.map((x, i) => { const r = x.r, gp = r.w + r.l, d = gp ? (r.pf - r.pa) / gp : 0, c = CL[cl[x.t.tid]]; return `<tr class="${x.t.tid === G.userTid ? 'me' : ''} ${opt.cut && i === n - 1 ? 'cut' : ''} ${opt.cut && y >= 2021 && i === 9 ? 'cut2' : ''}"><td class="c muted">${i + 1}</td><td>${App.tchip(x.t)} ${App.tlink(x.t)}${c ? ` <span class="pill ${c[0]} xs" title="${{ in: '플레이오프 진출 확정', pi: '플레이인 토너먼트 이상 확정', out: '포스트시즌 탈락 확정' }[cl[x.t.tid]]}">${c[1]}</span>` : ''}</td><td class="r"><b>${r.w}</b></td><td class="r">${r.l}</td><td class="r pc">${pc(r.w, r.l)}</td><td class="r">${gb[i] ? gb[i].toFixed(1) : '-'}</td><td class="r hide-m ${opt.wide ? '' : 'hide-w'}">${r.hw}-${r.hl}</td><td class="r hide-m ${opt.wide ? '' : 'hide-w'}">${r.w - r.hw}-${r.l - r.hl}</td>${opt.wide ? `<td class="r hide-m">${r.cw}-${r.cl}</td><td class="r hide-m">${r.dw}-${r.dl}</td><td class="r hide-m">${gp ? (r.pf / gp).toFixed(1) : '-'}</td><td class="r hide-m">${gp ? (r.pa / gp).toFixed(1) : '-'}</td>` : ''}<td class="r ${d > 0.05 ? 'goodtx' : d < -0.05 ? 'badtx' : ''}">${gp ? sg(d) : '-'}</td><td class="c hide-m">${App.dots(r.last, 5)}</td><td class="r hide-m">${r.streak > 0 ? `<span class="goodtx">${r.streak}연승</span>` : r.streak < 0 ? `<span class="badtx">${-r.streak}연패</span>` : '-'}</td></tr>`; }).join('')}</tbody></table></div>`;
  };
  const DIVN = { ATL: '대서양', CEN: '중부', SE: '남동부', MID: '중서부', PAC: '태평양', NW: '북서부', SW: '남서부' };
  function standings() {
    const G = G_(), y = G.season, tab = ['conf', 'div', 'all'].includes(App.ui.tabs.stand) ? App.ui.tabs.stand : 'conf', me = G.teams[G.userTid], r = L.rec(G, G.userTid);
    App.head({ sub: r.w + r.l ? `${App.confName(me.conf)} ${App.confRank(me.tid)}위 · ${r.w}승 ${r.l}패` : U.seasonLabel(y) });
    const order = me.conf === 'W' ? ['W', 'E'] : ['E', 'W'];
    let body = '';
    if (tab === 'conf') body = `<div class="grid g2 stw">${order.map(c => App.panel(`${App.confName(c)} 컨퍼런스`, table(Season.standings(G, c), { cut: true }), { cls: 'tight' })).join('')}</div><p class="small muted" style="margin:8px 2px 0">${y >= 2021 ? '실선 위 6팀은 플레이오프 직행, 점선 위 7~10위는 플레이인 토너먼트로 갑니다.' : `실선 위 ${poSpots(y)}팀이 플레이오프에 갑니다.`}</p>`;
    else if (tab === 'div') {
      const divs = [...new Set(G.teams.map(t => t.conf + '|' + t.div))].sort((a, b) => (a[0] === me.conf ? 0 : 1) - (b[0] === me.conf ? 0 : 1) || a.localeCompare(b));
      body = `<div class="grid g2 stw">${divs.map(d => { const [c, dv] = d.split('|'); return App.panel(`${App.confName(c)} · ${DIVN[dv] || esc(dv)} 디비전`, table(Season.standings(G).filter(x => x.t.conf === c && x.t.div === dv)), { cls: 'tight' }); }).join('')}</div>`;
    } else body = `<section class="card tight">${table(Season.standings(G), { wide: true })}</section>`;
    return `<div class="fbar">${App.seg('stand', [['conf', '컨퍼런스'], ['div', '디비전'], ['all', '리그 전체']], tab)}</div>${body}`;
  }

  // ---------- NBA컵 ----------
  const tline = (tid, extra = '', cls = '') => { const G = G_(), t = tid === null || tid === undefined ? null : G.teams[tid]; return `<div class="s ${cls}"><span>${t ? `${App.tchip(t)} ${App.tko(t)}` : '<span class="faint">미정</span>'}</span><b>${extra}</b></div>`; };
  const cupMatch = g => {
    if (!g) return `<div class="series">${tline(null)}${tline(null)}</div>`;
    const G = G_(), hw = g.played && g.hs > g.as, me = g.h === G.userTid || g.a === G.userTid, inner = `${tline(g.h, g.played ? g.hs : '', g.played ? hw ? 'w' : 'l' : '')}${tline(g.a, g.played ? g.as : '', g.played ? hw ? 'l' : 'w' : '')}`;
    return g.played ? `<a class="series ${me ? 'me' : ''}" href="#/game/${g.gid}">${inner}</a>` : `<div class="series ${me ? 'me' : ''}">${inner}<div class="small muted">${U.fmtDateShort(g.date)}</div></div>`;
  };
  function cup() {
    const G = G_(), c = G.cup;
    const past = Object.keys(G.history).map(Number).filter(y => G.history[y].cup).sort((a, b) => b - a);
    const hist = past.length ? App.panel('지난 우승', `<table class="t"><tbody>${past.map(y => { const h = G.history[y].cup, p = G.players[h.mvp]; return `<tr><td>${U.seasonLabel(y)}</td><td class="two">${App.tchip(G.teams[h.champ])} <b>${esc(h.name || G.teams[h.champ].ko)}</b><div class="show-m small muted">${p ? `MVP ${App.plink(p)}` : ''}</div></td><td class="num r">${esc(h.score || '')}</td><td class="hide-m">${p ? `MVP ${App.plink(p)}` : ''}</td></tr>`; }).join('')}</tbody></table>`, { ic: 'history', cls: 'tight' }) : '';
    if (!c) return `<div class="card">${App.empty(G.season < 2024 ? 'NBA컵은 2023-24 시즌부터 열립니다' : '이번 시즌에는 NBA컵이 없습니다', G.season < 2024 ? '시즌 중 토너먼트로, 조별 리그를 거쳐 중립 구장에서 준결승과 결승을 치릅니다.' : '')}</div>${hist}`;
    const by = id => id === undefined || id === null ? null : Ev.byGid(G, id), ko = c.ko, champ = c.champ !== undefined && c.champ !== null ? G.teams[c.champ] : null, H = (G.history[G.season] || {}).cup;
    App.head({ sub: champ ? `우승 ${esc(champ.ko)}` : ko ? '결선 토너먼트' : `조별 리그 · 8강 ${U.fmtDateShort(c.dates.qf)}` });
    const seeds = ko ? new Set([...ko.seeds.E, ...ko.seeds.W]) : new Set();
    const grp = g => { const rows = Ev.cupStandings(G, g); return App.panel(esc(g.name), `<table class="t"><thead><tr><th>팀</th><th class="r">승</th><th class="r">패</th><th class="r">득실</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.tid === G.userTid ? 'me' : ''}"><td>${App.tchip(G.teams[r.tid])} ${App.tlink(G.teams[r.tid])}${seeds.has(r.tid) ? ` <span class="pill good xs">${i === 0 ? '8강' : '와일드카드'}</span>` : ''}</td><td class="r"><b>${r.w}</b></td><td class="r">${r.l}</td><td class="r">${r.w + r.l ? (r.pf - r.pa > 0 ? '+' : '') + (r.pf - r.pa) : '-'}</td></tr>`).join('')}</tbody></table>`, { cls: 'tight' }); };
    const qf = ko ? ko.qf.map(by) : [null, null, null, null], sf = ko && ko.sf ? ko.sf.map(by) : [null, null], f = ko && ko.f !== undefined ? by(ko.f) : null;
    const E = qf.slice(0, 2), W = qf.slice(2), mvp = H && G.players[H.mvp];
    const br = `<div class="tw"><div class="bracket b5"><div class="bcol" data-l="동부 8강">${E.map(cupMatch).join('')}</div><div class="bcol" data-l="동부 준결승">${cupMatch(sf[0])}</div><div class="bcol fin" data-l="결승 ${U.fmtDateShort(c.dates.f)}(중립)">${cupMatch(f)}${champ ? `<div class="champ">${I('trophy')}<b>${esc(champ.ko)}</b>${mvp ? `<span class="small">MVP ${App.plink(mvp)}</span>` : ''}</div>` : ''}</div><div class="bcol" data-l="서부 준결승">${cupMatch(sf[1])}</div><div class="bcol" data-l="서부 8강">${W.map(cupMatch).join('')}</div></div></div><div class="row small muted hide-m" style="justify-content:space-between;margin-top:6px"><span>동부</span><span>결승 ${U.fmtDateShort(c.dates.f)}(중립)</span><span>서부</span></div>`;
    const night = c.dates.nights.find(d => d >= G.date);
    return `${ko || champ ? App.panel('결선 토너먼트', br, { ic: 'trophy', r: `8강 ${U.fmtDateShort(c.dates.qf)} · 준결승 ${U.fmtDateShort(c.dates.sf)}` }) : `<div class="note">조별 리그 경기는 정규시즌 성적에도 들어갑니다. 각 조 1위 여섯 팀과 컨퍼런스별 와일드카드 한 팀씩, 모두 여덟 팀이 8강에 갑니다.${night ? ` 다음 조별 경기일은 <b>${U.fmtDate(night)}</b>입니다.` : ''}</div>`}
      <div class="grid g3" style="margin-top:10px">${c.groups.map(grp).join('')}</div>${hist ? `<div style="margin-top:10px">${hist}</div>` : ''}`;
  }

  // ---------- 플레이오프 ----------
  const serBox = (s, key, sel) => {
    const G = G_(); if (!s) return '<div class="series"><div class="s faint">미정</div><div class="s faint">미정</div></div>';
    const row = (tid, seed, w) => `<div class="s ${s.done ? s.winner === tid ? 'w' : 'l' : ''}"><span>${seed ? `<span class="faint">${seed}</span> ` : ''}${App.tchip(G.teams[tid])}<span class="show-m sn"> ${App.tko(G.teams[tid])}</span></span><b>${w}</b></div>`;
    return `<a class="series ${s.h === G.userTid || s.a === G.userTid ? 'me' : ''} ${sel === key ? 'on' : ''}" href="#/standings/playoffs/${key}">${row(s.h, s.hs, s.w[0])}${row(s.a, s.as, s.w[1])}</a>`;
  };
  function projected() {
    const G = G_(), y = G.season, n = poSpots(y), pair = n === 6 && y <= 1983 ? [[3, 6], [4, 5]] : [[1, 8], [4, 5], [2, 7], [3, 6]];
    return `<div class="note">플레이오프는 아직 시작되지 않았습니다. 아래는 <b>오늘 순위로 시즌이 끝난다면</b>의 대진입니다.</div><div class="grid g2" style="margin-top:10px">${['E', 'W'].map(c => {
      const st = Season.standings(G, c), t = i => st[i - 1] && st[i - 1].t, nm = i => t(i) ? `<span class="faint">${i}</span> ${App.tchip(t(i))} ${App.tlink(t(i))}` : '-', pi = y >= 2021;
      return App.panel(`${App.confName(c)} 컨퍼런스`, `<table class="t"><tbody>${pair.map(([a, b]) => `<tr><td>${nm(a)}</td><td class="c faint">대</td><td>${pi && b >= 7 ? `<span class="muted">플레이인 ${b === 7 ? '7번' : '8번'} 시드</span>` : nm(b)}</td></tr>`).join('')}${y <= 1983 ? `<tr><td colspan="3" class="muted">1·2번 시드(${[1, 2].map(i => t(i) ? esc(t(i).ko) : '').join(', ')})는 1라운드를 쉽니다</td></tr>` : ''}${pi ? `<tr class="sum"><td colspan="3"><b>플레이인</b></td></tr><tr><td>${nm(7)}</td><td class="c faint">대</td><td>${nm(8)}</td></tr><tr><td>${nm(9)}</td><td class="c faint">대</td><td>${nm(10)}</td></tr>` : ''}</tbody></table>`, { cls: 'tight' });
    }).join('')}</div>`;
  }
  const playinHtml = () => {
    const G = G_(); if (!G.playin) return '';
    const one = (lab, pair, res) => `<tr><td class="muted">${lab}</td><td>${pair && pair[0] !== undefined && pair[0] !== null ? `${App.tchip(G.teams[pair[0]])} <span class="faint">대</span> ${App.tchip(G.teams[pair[1]])}` : '<span class="faint">미정</span>'}</td><td class="r">${res !== null && res !== undefined ? `${App.tchip(G.teams[res])} <span class="wl w">승</span>` : '<span class="faint">예정</span>'}</td></tr>`;
    return App.panel('플레이인 토너먼트', `<div class="grid g2">${['E', 'W'].map(c => { const x = G.playin.conf[c]; return `<div><h3>${App.confName(c)}</h3><table class="t"><tbody>${one('7위 대 8위 → 7번 시드', x.a, x.seed7)}${one('9위 대 10위(진 팀 탈락)', x.b, x.c ? x.c[1] : null)}${one('8번 시드 결정전', x.c, x.seed8)}</tbody></table></div>`; }).join('')}</div>`, { ic: 'ladder' });
  };
  App.bracketHtml = sel => {
    const G = G_(), po = G.playoffs; if (!po) return '';
    const r = po.rounds, idx = (ri, c) => (r[ri] || []).map((s, i) => [s, `${ri}-${i}`]).filter(x => x[0].conf === c), col = (l, n, lab) => `<div class="bcol" data-l="${lab}">${Array.from({ length: n }, (_, i) => l[i] ? serBox(l[i][0], l[i][1], sel) : serBox(null)).join('')}</div>`, n1 = G.season <= 1983 ? 2 : 4;
    const champ = po.champ !== null && po.champ !== undefined ? G.teams[po.champ] : null, H = G.history[G.season] || {}, fm = G.players[H.fmvp];
    return `<div class="tw"><div class="bracket">${col(idx(0, 'E'), n1, '동부 1라운드')}${col(idx(1, 'E'), 2, '동부 2라운드')}${col(idx(2, 'E'), 1, '동부 결승')}<div class="bcol fin" data-l="NBA 파이널">${r[3] && r[3][0] ? serBox(r[3][0], '3-0', sel) : serBox(null)}${champ ? `<div class="champ">${I('trophy')}<b>${esc(champ.ko)}</b>${fm ? `<span class="small">파이널 MVP ${App.plink(fm)}</span>` : ''}</div>` : ''}</div>${col(idx(2, 'W'), 1, '서부 결승')}${col(idx(1, 'W'), 2, '서부 2라운드')}${col(idx(0, 'W'), n1, '서부 1라운드')}</div></div><div class="row small muted hide-m" style="justify-content:space-between;margin-top:6px"><span>동부</span><span>NBA 파이널</span><span>서부</span></div>`;
  };
  function playoffs(sel) {
    const G = G_(), po = G.playoffs;
    if (!po) return (G.playin ? playinHtml() : projected());
    const my = po.rounds.flatMap((l, ri) => l.map((s, i) => [s, `${ri}-${i}`])).filter(x => x[0].h === G.userTid || x[0].a === G.userTid).pop();
    const key = /^\d-\d$/.test(sel || '') ? sel : my ? my[1] : `${po.rounds.length - 1}-0`, [ri, i] = key.split('-').map(Number), s = (po.rounds[ri] || [])[i];
    App.head({ sub: po.champ !== null && po.champ !== undefined ? `우승 ${esc(G.teams[po.champ].ko)}` : esc(Season.roundName(G, po.rounds.length - 1)) });
    let det = '';
    if (s) {
      const games = G.schedule.filter(g => g.type === 'po' && g.series && g.series[0] === ri && g.series[1] === i && g.played), hot = {};
      for (const g of games) { const b = G.games[g.gid]; if (b) for (const t of b.res.teams) for (const p of t.players) if (p.min) { const o = hot[p.pid] = hot[p.pid] || { gp: 0, pts: 0, reb: 0, ast: 0, rat: 0, tid: t.tid }; o.gp++; o.pts += p.pts; o.reb += p.orb + p.drb; o.ast += p.ast; o.rat += p.rat ?? Sim.rating(p); } }
      const lead = Object.entries(hot).map(([pid, o]) => ({ p: G.players[pid], o })).filter(x => x.p && x.o.gp >= Math.max(1, games.length / 2)).sort((a, b) => b.o.rat / b.o.gp - a.o.rat / a.o.gp).slice(0, 8);
      det = `<div class="cols" style="margin-top:10px">${App.panel(`${esc(Season.roundName(G, ri))} · ${esc(G.teams[s.h].ko)} ${s.w[0]}-${s.w[1]} ${esc(G.teams[s.a].ko)}`, games.length ? `<table class="t"><thead><tr><th>경기</th><th>날짜</th><th>원정</th><th class="c">점수</th><th>홈</th></tr></thead><tbody>${games.map((g, k) => `<tr><td>${k + 1}차전</td><td class="num">${U.fmtDateShort(g.date)}</td><td>${App.tchip(G.teams[g.a])}</td><td class="c"><a class="lnk" href="#/game/${g.gid}"><b class="num">${g.as}-${g.hs}</b></a>${g.ot ? ' <span class="faint small">연장</span>' : ''}</td><td>${App.tchip(G.teams[g.h])}</td></tr>`).join('')}</tbody></table>` : App.empty('아직 치른 경기가 없습니다'), { ic: 'ladder', cls: 'tight', r: s.done ? `${esc(G.teams[s.winner].ko)} 승리` : `${s.need}승 먼저` })}
        ${App.panel('시리즈 활약', lead.length ? `<table class="t"><thead><tr><th>선수</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th><th class="r">평점</th></tr></thead><tbody>${lead.map(({ p, o }) => `<tr data-pid="${p.pid}"><td>${App.tchip(G.teams[o.tid])} ${App.plink(p)}</td><td class="r">${(o.pts / o.gp).toFixed(1)}</td><td class="r">${(o.reb / o.gp).toFixed(1)}</td><td class="r">${(o.ast / o.gp).toFixed(1)}</td><td class="r">${App.ratTxt(o.rat / o.gp)}</td></tr>`).join('')}</tbody></table>` : App.empty('기록이 아직 없습니다'), { ic: 'star', cls: 'tight' })}</div>`;
    }
    return App.panel('대진표', App.bracketHtml(key), { ic: 'trophy', r: '시리즈를 누르면 경기별 결과가 나옵니다' }) + det + (G.playin ? `<div style="margin-top:10px">${playinHtml()}</div>` : '');
  }
  S.standings = (tab, arg) => tab === 'cup' ? cup() : tab === 'playoffs' ? playoffs(arg) : standings();

  // ---------- 수상 경쟁 ----------
  const AW = [['mvp', 'MVP', '평점·득점·능력·팀 승률'], ['dpoy', '올해의 수비수', '수비 능력·블록·스틸·팀 승률'], ['roy', '신인왕', '신인의 득점·리바운드·어시스트'], ['smoy', '올해의 식스맨', '벤치에서 나온 선수의 기록'], ['mip', '기량발전상', '지난 시즌까지의 최고 능력보다 얼마나 늘었나']];
  S.awards = () => {
    const G = G_(), y = G.season, H = (G.history[y] || {}), done = H.awards, r = G.teams.map(t => { const x = L.rec(G, t.tid); return x.w + x.l; }), prog = Math.min(1, U.avg(r) / 82);
    const stat = c => `${c.pg('pts').toFixed(1)}점 ${(c.pg('orb') + c.pg('drb')).toFixed(1)}리바 ${c.pg('ast').toFixed(1)}어시`;
    const poms = Object.values(G.players).flatMap(p => (p.awards || []).filter(a => a.s === y && ['POM', 'CUPMVP', 'ASMVP'].includes(a.k)).map(a => ({ p, a }))).sort((a, b) => ((a.a.m || 13) + 6) % 12 - ((b.a.m || 13) + 6) % 12);
    const side = App.panel('이번 시즌 수상', poms.length ? `<table class="t"><tbody>${poms.map(({ p, a }) => `<tr data-pid="${p.pid}"><td class="muted">${a.k === 'POM' ? `${a.m}월의 선수` : a.k === 'CUPMVP' ? 'NBA컵 MVP' : '올스타전 MVP'}</td><td>${App.plink(p)}</td><td class="r">${p.tid >= 0 ? App.tchip(G.teams[p.tid]) : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small" style="margin:0">매달 컨퍼런스별로 이달의 선수를 뽑습니다.</p>', { ic: 'medal', cls: poms.length ? 'tight' : '' });
    const as = H.allStar, asHtml = as ? App.panel('올스타전', `${as.score ? `<p style="margin:0 0 8px">동부 <b class="num">${as.score[0]}</b> : <b class="num">${as.score[1]}</b> 서부${G.players[as.mvp] ? ` · MVP ${App.plink(G.players[as.mvp])}` : ''}</p>` : ''}<div class="grid g2">${['E', 'W'].map(c => `<div><h3>${App.confName(c)}</h3><div class="small asl">${as[c].start.map(id => G.players[id] ? `<div>${App.plink(G.players[id])} <span class="slot">선발</span></div>` : '').join('')}${as[c].bench.map(id => G.players[id] ? `<div>${App.plink(G.players[id])}</div>` : '').join('')}</div></div>`).join('')}</div>`, { ic: 'star' }) : '';
    if (!done && prog < 0.08) { App.head({ sub: '개막 뒤 7경기쯤부터 후보가 나옵니다' }); return `<div class="cols"><div class="card">${App.empty('아직 후보를 고를 만큼 경기를 치르지 않았습니다', '시즌이 진행되면 MVP·신인왕 등 여섯 부문의 후보와 올-NBA 예상이 나옵니다.')}</div><div class="stack">${side}</div></div>`; }
    const race = Season.awardRace(G, done ? 1 : prog), coy = Season.coachRace(G).slice(0, 5), team = App.confRank;
    App.head({ sub: done ? `${U.seasonLabel(y)} 시상 완료` : `시즌 ${Math.round(prog * 100)}% 진행 · 규정 ${Math.floor(race.rule * prog)}경기 이상` });
    const panel = ([k, l, why]) => { const list = race[k].slice(0, 5), lo = race[k][9] ? race[k][9].v : (list[list.length - 1] || {}).v * 0.9, w = done && G.players[done[k]]; return App.panel(l, `${w ? `<div class="awin">${I('medal')}<b>${App.plink(w)}</b> 수상</div>` : ''}${list.length ? `<table class="t"><tbody>${list.map((c, i) => [c, i, k === 'mip' ? `${Math.round(c.before)} → <b>${Math.round(c.p.ovr)}</b>` : k === 'dpoy' ? `${c.pg('stl').toFixed(1)}스틸 ${c.pg('blk').toFixed(1)}블록` : stat(c)]).map(([c, i, sx]) => `<tr data-pid="${c.p.pid}" class="${c.p.tid === G.userTid ? 'me' : ''}"><td class="c muted">${i + 1}</td><td class="two">${App.plink(c.p)} ${App.tchip(G.teams[c.tid])}<div class="show-m small muted">${sx}</div></td><td class="r small hide-m">${sx}</td><td style="width:22%"><div class="bar" title="점수 ${c.v.toFixed(1)}"><i style="width:${Math.round(U.clamp((c.v - lo) / ((list[0].v - lo) || 1), 0.06, 1) * 100)}%"></i></div></td></tr>`).join('')}</tbody></table>` : '<p class="muted small" style="padding:0 12px 10px;margin:0">조건에 맞는 후보가 아직 없습니다.</p>'}`, { cls: 'tight', ic: 'medal', r: why }); };
    const coyP = App.panel('올해의 감독', `${done && done.coy !== undefined ? `<div class="awin">${I('medal')}<b>${esc(G.teams[done.coy].ko)}</b> 감독 수상</div>` : ''}<table class="t"><tbody>${coy.map((c, i) => `<tr class="${c.tid === G.userTid ? 'me' : ''}"><td class="c muted">${i + 1}</td><td class="two">${App.tchip(G.teams[c.tid])} ${App.tlink(G.teams[c.tid])}${c.tid === G.userTid ? ' <span class="slot">나</span>' : ''}<div class="show-m small muted">시즌 전 전력 ${G.teams[c.tid].preRank || '-'}위 → 컨퍼런스 ${team(c.tid)}위</div></td><td class="r small">${c.w}승 ${c.l}패</td><td class="r small muted hide-m">시즌 전 전력 ${G.teams[c.tid].preRank || '-'}위 → 컨퍼런스 ${team(c.tid)}위</td></tr>`).join('')}</tbody></table>`, { cls: 'tight', ic: 'whistle', r: '기대보다 얼마나 더 이겼나' });
    const nba = done ? done.allNba.map(t => t.map(id => G.players[id]).filter(Boolean)) : Season.allNbaTeams(G, race).map(t => t.map(c => c.p));
    const def = done ? (done.allDef || []).map(t => t.map(id => G.players[id]).filter(Boolean)) : [race.dpoy.slice(0, 5), race.dpoy.slice(5, 10)].map(t => t.map(c => c.p));
    const five = (l, i, n) => `<tr><td class="muted">${n} ${i + 1}팀</td><td class="wrap">${l.map(p => `<span class="nb ${p.tid === G.userTid ? 'mine' : ''}">${App.plink(p)}</span>`).join(' ')}</td></tr>`;
    const mine = race.cands.filter(c => c.p.tid === G.userTid && !c.gpOk && c.mpg >= 25 && race.mvp.length && c.mvp >= race.mvp[Math.min(14, race.mvp.length - 1)].mvp);
    return `<div class="grid g2">${AW.map(panel).join('')}${coyP}</div>${mine.length ? `<div class="note" style="margin-top:10px">규정 경기 수가 모자라 후보에서 빠진 우리 선수: ${mine.map(c => `<b>${esc(c.p.name)}</b>(${c.s.gp}경기)`).join(', ')}</div>` : ''}
      <div class="cols" style="margin-top:10px">${App.panel(done ? '올-NBA · 올-디펜시브' : '올-NBA · 올-디펜시브 예상', `<table class="t nbt"><tbody>${nba.map((l, i) => five(l, i, '올-NBA')).join('')}${def.map((l, i) => five(l, i, '올-디펜시브')).join('')}</tbody></table>`, { ic: 'users', cls: 'tight', r: y >= 2024 ? '포지션 구분 없음' : '가드 2·포워드 2·센터 1' })}<div class="stack">${side}${asHtml}</div></div>
      <div class="note" style="margin-top:10px">막대는 1위와 견준 점수입니다. 시즌이 끝날 때 실제 시상도 같은 식으로 정합니다.</div>`;
  };

  // ---------- 신생팀·확장 드래프트 ----------
  S.expansion = () => {
    const G = G_(), y = G.season + 1, rows = Ev.expansionRows(G, y), d = globalThis.HM_DATA, nm = r => r.ko || d.ko[r.row[1]] || r.row[1];
    App.head({ title: '확장 드래프트', sub: rows.length ? `${U.seasonLabel(y)} 새 구단 ${rows.map(nm).map(esc).join(', ')}` : '예정된 새 구단이 없습니다' });
    if (!rows.length) { let next = null; for (let z = y + 1; z <= y + 12 && !next; z++) { const r = Ev.expansionRows(G, z); if (r.length) next = [z, r]; } return `<div class="card">${App.empty('다음 시즌에 들어오는 새 구단이 없습니다', next ? `다음 확장: ${U.seasonLabel(next[0])} 시즌 ${next[1].map(nm).map(esc).join(', ')}` : '')}</div>`; }
    const ps = App.ranked(G, G.userTid), auto = !(G.expProtect && G.expProtect.length), prot = new Set(auto ? Ev.autoProtect(G, G.userTid) : G.expProtect.filter(id => ps.some(p => p.pid === id)).slice(0, Ev.PROTECT));
    const risk = ps.filter(p => !prot.has(p.pid) && p.contract && p.contract.exp >= y);
    return `<div class="note">시즌이 끝나면 새 구단이 다른 팀 선수를 데려갑니다. 한 팀에서 <b>한 명까지</b>, 보호하지 않은 선수 가운데 다음 시즌 계약이 남은 선수가 대상입니다. 우리 팀은 <b>${Ev.PROTECT}명</b>을 보호할 수 있습니다.</div>
      <div class="cols" style="margin-top:10px">${App.panel('보호 선수 고르기', `<div class="tw"><table class="t"><thead><tr><th class="c">보호</th><th>선수</th><th class="c">포지션</th><th class="c">능력</th><th class="r">나이</th><th>계약</th><th class="c">상태</th></tr></thead><tbody>${ps.map(p => { const on = prot.has(p.pid), el = p.contract && p.contract.exp >= y; return `<tr data-pid="${p.pid}"><td class="c"><input type="checkbox" ${on ? 'checked' : ''} ${!on && prot.size >= Ev.PROTECT ? 'disabled' : ''} data-change="expProt" data-pid="${p.pid}" aria-label="${esc(p.name)} 보호"></td><td>${App.plink(p)}${App.flags(p, true)}</td><td class="c">${p.pos}</td><td class="c">${App.ovr(p.ovr)}</td><td class="r">${App.age(p)}</td><td>${App.contractTxt(p)}</td><td class="c">${on ? '<span class="pill good">보호</span>' : el ? '<span class="pill bad">데려갈 수 있음</span>' : '<span class="pill">계약 만료</span>'}</td></tr>`; }).join('')}</tbody></table></div>`, { cls: 'tight', ic: 'users', r: `${prot.size}/${Ev.PROTECT}명${auto ? ' · 코치 추천' : ''}` })}
      <div class="stack">${App.panel('새 구단', rows.map(r => `<div class="row nowrap" style="padding:4px 0"><span class="tbadge" style="background:${esc((r.colors || d.colors[r.row[0]] || ['#456'])[0])};color:${App.textOn((r.colors || d.colors[r.row[0]] || ['#456'])[0])}">${esc(r.row[0])}</span><div><b>${esc(nm(r))}</b><div class="small muted">${App.confName(r.row[3])} · ${DIVN[r.row[4]] || esc(r.row[4])}</div></div></div>`).join(''), { ic: 'flag' })}
      ${App.panel('내줄 수 있는 선수', risk.length ? `<ul class="small" style="margin:0;padding-left:18px">${risk.map(p => `<li>${App.plink(p)} ${Math.round(p.ovr)}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">빼앗길 선수가 없습니다.</p>', { ic: 'warn' })}${auto ? '' : '<button class="btn" data-act="expAuto">코치 추천으로 되돌리기</button>'}</div></div>`;
  };
  A.expProt = el => {
    const G = G_(), id = +el.dataset.pid, cur = G.expProtect && G.expProtect.length ? G.expProtect.slice() : Ev.autoProtect(G, G.userTid);
    G.expProtect = el.checked ? cur.includes(id) ? cur : cur.concat(id).slice(0, Ev.PROTECT) : cur.filter(x => x !== id); App.rerender();
  };
  A.expAuto = () => { G_().expProtect = null; App.rerender(); };
})();
