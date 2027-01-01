// AI 랭크 모드 화면: 로비 · 랭킹 · 전적 · 감독 프로필, 그리고 경기 전·경기 중·경기 뒤에 끼워 넣는 상대 감독 칸
(function () {
  const HM = globalThis.HM, U = HM.U, L = HM.L, App = HM.App, Talk = HM.Talk, Rank = HM.Rank, I = HM.Icon, Season = HM.Season, Ch = HM.Charts;
  const S = App.screens, A = App.acts, esc = U.esc, LV = Rank.LV, TONE = HM.Lines.TONE;
  const on = App.rankOn, R_ = () => Talk.store(App.G), fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
  const lvShow = () => R_().set.lv !== 0;
  const LVC = ['', 'info', 'warn', 'gold'];
  const LVSAY = ['눈대중으로 트레이드하고, 상대가 누구든 늘 같은 농구를 합니다.', '기본은 압니다. 팀에 맞는 전술 하나를 정해 두고 씁니다.', '상대에 맞춰 전술을 고르고, 쿼터마다 다시 봅니다. 손해 보는 거래는 안 합니다.', '리그의 모든 선수 값을 계산해 거래하고, 내 전술을 미리 살펴보고, 경기 중에도 몇 포제션 만에 받아칩니다.'];
  const lvPill = lv => `<span class="pill lvp-${lv} ${LVC[lv]}">${LV[lv].full}</span>`;
  const sign = d => `<b class="num ${d > 0 ? 'goodtx' : d < 0 ? 'badtx' : 'muted'}">${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}</b>`;
  const pct = (w, l) => w + l ? Math.round(w / (w + l) * 100) + '%' : '-';

  // ---------- 계급 문장 ----------
  // 육각 방패에 계급만큼 산 모양 줄을 쌓는다
  const TC = [['#8a5a3b', '#c99670'], ['#6f7c8a', '#c3ccd6'], ['#9a7410', '#f0c14b'], ['#17807a', '#63d8cb'], ['#2a5fc0', '#8dbcff'], ['#6d3bb8', '#c7a2ff'], ['#a3282e', '#ffb35c']];
  App.tierMark = (rp, px = 40) => {
    const t = Rank.tier(rp), [a, b] = TC[t.i], n = Math.min(3, 1 + Math.floor(t.i / 2)), up = Array.from({ length: n }, (_, i) => `<path d="M13 ${29 - i * 6.5 + (n - 1) * 2} 24 ${21 - i * 6.5 + (n - 1) * 2} 35 ${29 - i * 6.5 + (n - 1) * 2}" fill="none" stroke="${b}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    return `<svg class="tmk" width="${px}" height="${px}" viewBox="0 0 48 48" role="img" aria-label="${t.txt}"><path d="M24 2 43 12v17c0 9-8.500 14-19 17C13.500 43 5 38 5 29V12z" fill="${a}" stroke="${b}" stroke-width="2"/>${up}${t.i % 2 ? `<circle cx="24" cy="${37}" r="2.600" fill="${b}"/>` : ''}</svg>`;
  };
  const tierTxt = rp => Rank.tier(rp).txt;
  const tierBar = rp => { const t = Rank.tier(rp), k = U.clamp((rp - t.lo) / (t.hi - t.lo), 0, 1); return `<div class="bar tb"><i style="width:${Math.round(k * 100)}%;background:${TC[t.i][1]}"></i></div><div class="small muted">${t.next ? `${t.next[0]}까지 ${fmt(t.next[1] - rp)}점` : '가장 높은 계급입니다'}</div>`; };
  const who = tid => { const G = App.G; if (tid === G.userTid) return App.mgrWho(0); const m = Rank.mgr(G, tid); return m ? App.mgrWho(m.id) : { nick: '-', lv: 0, tid }; };
  const nick = (tid, cls = '') => tid === App.G.userTid ? `<b class="nk me ${cls}">${esc(R_().me.nick)}</b>` : `<a class="nkl ${cls}" href="#/rank/mgr/${tid}">${App.nickHtml(who(tid))}</a>`;
  App.nickLink = nick;
  const online = tid => tid === App.G.userTid || Talk.online(App.G, Rank.mgr(App.G, tid));
  const posOf = tid => { const l = Rank.ladder(App.G); return l.findIndex(x => x.tid === tid) + 1; };

  // ---------- 감독 카드(채팅에서 이름을 눌렀을 때) ----------
  function facts(tid) {
    const G = App.G, m = Rank.mgr(G, tid), r = L.rec(G, tid), rv = R_().me.rv === m.id, kv = (a, b) => `<span>${a}</span><span>${b}</span>`;
    return `<div class="kv mgr-kv">${kv('랭크', `<b>${tierTxt(m.rp)}</b> <span class="num muted">${fmt(m.rp)}점 · ${posOf(tid)}위</span>`)}${lvShow() ? kv('수준', lvPill(m.lv)) : ''}${kv('이번 시즌', `${r.w}승 ${r.l}패`)}${kv('나와 맞대결', `${m.vs ? `${m.vs[0]}승 ${m.vs[1]}패` : '아직 없음'}${rv ? ' <span class="pill bad">라이벌</span>' : ''}`)}${kv('말투', `${TONE[m.tone][0]} <span class="muted">— ${TONE[m.tone][1]}</span>`)}${kv('취향', Rank.TASTE[m.taste].say)}</div>`;
  }
  App.mgrCard = tid => { const G = App.G, t = G.teams[tid], m = Rank.mgr(G, tid); return `<div class="mgr-c">${App.tierMark(m.rp, 52)}<div><b>${esc(t.ko)}</b><div class="small muted">${online(tid) ? '접속 중' : '자리 비움'} · ${m.since < G.season ? `${G.season - m.since + 1}시즌째` : '이번 시즌부터'}</div></div></div>${facts(tid)}`; };

  // ---------- 로비 ----------
  function nextCard() {
    const G = App.G, g = ['preseason', 'regular', 'playin', 'playoffs'].includes(G.phase) ? Season.nextUserGame(G) : null;
    if (!g || g.h === undefined) return App.panel('다음 상대', App.empty('지금은 잡힌 경기가 없습니다'), { ic: 'ball', cls: 'rq2' });
    const op = g.h === G.userTid ? g.a : g.h, m = Rank.mgr(G, op), t = G.teams[op], n = U.dayDiff(G.date, g.date), st = Rank.stake(G, G.userTid, op, g.type === 'po');
    return App.panel('다음 상대', `<div class="rk-op">${App.tierMark(m.rp, 46)}<div class="ct-b"><b>${nick(op)}</b><span>${App.tchip(t)} ${esc(t.ko)} · ${tierTxt(m.rp)} ${fmt(m.rp)}</span></div></div>
      <div class="rk-st"><span>이기면 ${sign(st[0])}</span><span>지면 ${sign(-Math.abs(st[1]))}</span><span class="muted">맞대결 ${m.vs ? `${m.vs[0]}승 ${m.vs[1]}패` : '처음'}</span></div>
      <div class="row"><a class="btn sm pri" href="#/match">경기 브리핑</a><button class="btn sm" data-act="chatTo" data-id="${m.id}">${I('chat', 'sm')}쪽지</button></div>`, { ic: 'ball', cls: 'rq2', r: `${n ? `${n}일 뒤` : '오늘'} · ${g.neutral ? '중립' : g.h === G.userTid ? '홈' : '원정'}` });
  }
  const ladderRows = (list, from, me) => list.map((x, i) => { const r = L.rec(App.G, x.tid); return `<tr class="${x.tid === me ? 'me' : ''}"><td class="r num muted">${from + i + 1}</td><td class="nmc">${App.tierMark(x.m.rp, 22)}${nick(x.tid)}</td><td>${App.tchip(App.G.teams[x.tid])}</td><td class="r num">${r.w}-${r.l}</td><td class="r num"><b>${fmt(x.m.rp)}</b></td></tr>`; }).join('');
  function lobby() {
    const G = App.G, R = R_(), me = R.me, ld = Rank.ladder(G), pos = ld.findIndex(x => x.tid === G.userTid), from = Math.max(0, Math.min(pos - 3, ld.length - 7)), gp = me.w + me.l, log = me.log.slice(-8).reverse();
    const byLv = [3, 2, 1, 0].map(k => [k, ld.filter(x => x.tid !== G.userTid && x.m.lv === k)]), rv = me.rv !== undefined ? Talk.tidOf(G, me.rv) : -1, tk = R.chat.filter(x => x.f !== -1).slice(-5);
    App.head({ title: 'AI 랭크', sub: `${U.seasonLabel(G.season)} · 나를 뺀 ${ld.length - 1}명은 모두 AI 감독` });
    const line = x => { const op = G.teams[x.op]; return `<tr><td class="num muted">${U.fmtDateShort(x.date)}</td><td><span class="${x.won ? 'goodtx' : 'badtx'}"><b>${x.won ? '승' : '패'}</b></span></td><td>${op ? App.tchip(op) : ''} ${esc(x.nick)}</td><td class="r">${sign(x.d)}</td></tr>`; };
    const P1 = `<section class="card rk-me rq1"><div class="rk-h">${App.tierMark(me.rp, 76)}<div class="ct-b"><span class="small muted">${esc(G.teams[G.userTid].ko)}</span><b class="rk-n">${esc(me.nick)}</b><span><b>${tierTxt(me.rp)}</b> <span class="num">${fmt(me.rp)}점</span></span></div></div>
        ${tierBar(me.rp)}
        <div class="rk-k"><div><h3>랭킹</h3><b>${pos + 1}위</b><span class="small muted">${ld.length}명 중</span></div><div><h3>통산</h3><b>${me.w}승 ${me.l}패</b><span class="small muted">승률 ${pct(me.w, me.l)}</span></div><div><h3>최고 점수</h3><b class="num">${fmt(me.peak)}</b><span class="small muted">${tierTxt(me.peak)}</span></div></div>
        ${gp < 10 ? `<p class="small muted" style="margin:8px 0 0">처음 열 경기는 배치 경기입니다. 점수가 크게 움직입니다(${gp}/10).</p>` : ''}</section>`;
    const near = App.panel('내 주변 순위', `<div class="tw"><table class="t rk-t"><tbody>${ladderRows(ld.slice(from, from + 7), from, G.userTid)}</tbody></table></div>`, { cls: 'tight rq3', ic: 'ladder', r: App.more('rank/table', '전체 랭킹') });
    const talk = App.panel('감독 채팅', `<div class="rk-chat">${tk.map(x => { const w = App.mgrWho(x.f); return `<div><b>${esc(w.nick)}</b> ${esc(x.x)}</div>`; }).join('') || '<div class="muted">아직 조용합니다</div>'}</div><a class="btn sm" href="#/chat" style="margin-top:8px">${I('chat', 'sm')}채팅방 열기</a>`, { ic: 'chat', cls: 'rq4', r: '<span data-onl></span>' });
    const recent = App.panel('최근 전적', log.length ? `<div class="tw"><table class="t rk-t"><tbody>${log.map(line).join('')}</tbody></table></div>` : App.empty('아직 치른 경기가 없습니다'), { cls: log.length ? 'tight rq5' : 'rq5', ic: 'history', r: App.more('rank/log', '모든 전적') });
    const rival = rv >= 0 ? App.panel('내 라이벌', `<div class="rk-op">${App.tierMark(Rank.mgr(G, rv).rp, 46)}<div class="ct-b"><b>${nick(rv)}</b><span>${App.tchip(G.teams[rv])} ${esc(G.teams[rv].ko)}</span></div></div><p class="small muted" style="margin:8px 0">${TONE[Rank.mgr(G, rv).tone][0]} · 맞대결 ${(v => v ? `${v[0]}승 ${v[1]}패` : '아직 없음')(Rank.mgr(G, rv).vs)}</p><button class="btn sm" data-act="chatTo" data-id="${me.rv}">${I('chat', 'sm')}쪽지</button>`, { ic: 'bolt', cls: 'rq6' }) : '';
    return `<div class="rlobby"><div class="stack">${P1}${talk}</div><div class="stack">${nextCard()}${recent}</div><div class="stack">${near}${rival}</div>
      <div class="rk-all">${App.panel('이번 시즌 참가자', lvShow() ? byLv.map(([k, l]) => `<div class="rk-lv"><div class="rk-lh">${lvPill(k)}<b>${l.length}명</b><span class="small muted">${LVSAY[k]}</span></div><div class="rk-ps">${l.map(x => `<a href="#/rank/mgr/${x.tid}">${App.tchip(G.teams[x.tid])}<span>${App.nickHtml(who(x.tid))}</span></a>`).join('')}</div></div>`).join('') + '<p class="small muted" style="margin:10px 0 0">능력치를 몰래 올려 주는 일은 없습니다. 모두 같은 규칙으로 하고, 선수 보는 눈과 거래, 계약, 전술 판단만 다릅니다. 수준은 시작할 때 구단에 무작위로 나눕니다.</p>' : `<div class="rk-ps">${ld.filter(x => x.tid !== G.userTid).map(x => `<a href="#/rank/mgr/${x.tid}">${App.tchip(G.teams[x.tid])}<span>${App.nickHtml(who(x.tid))}</span></a>`).join('')}</div>`, { ic: 'users', r: `<button class="lnk bare" data-act="chatSet">수준 ${lvShow() ? '숨기기' : '보이기'}</button>` })}</div>
    </div>`;
  }

  // ---------- 랭킹 ----------
  function table() {
    const G = App.G, R = R_(), ld = Rank.ladder(G), f = (R.fame || []).slice().reverse();
    App.head({ title: 'AI 랭크', sub: `감독 ${ld.length}명의 랭크 점수` });
    const rows = ld.map((x, i) => { const r = L.rec(G, x.tid), me = x.tid === G.userTid, m = x.m, st = L.rec(G, x.tid).streak || 0; return `<tr class="${me ? 'me' : ''}"><td class="r num">${i + 1}</td><td class="nmc">${App.tierMark(m.rp, 24)}${nick(x.tid)}${online(x.tid) ? '<em class="onl" title="접속 중"></em>' : ''}</td><td class="r num"><b>${fmt(m.rp)}</b></td><td class="hide-m">${tierTxt(m.rp)}</td><td>${App.tchip(G.teams[x.tid])}<span class="hide-m"> ${App.tlink(G.teams[x.tid])}</span></td><td class="r num">${r.w}-${r.l}</td><td class="r hide-m">${st > 1 ? `<span class="goodtx">${st}연승</span>` : st < -1 ? `<span class="badtx">${-st}연패</span>` : '<span class="faint">-</span>'}</td>${lvShow() ? `<td class="lvc">${me ? '' : `<span class="hide-m">${lvPill(m.lv)}</span><span class="show-m"><span class="pill ${LVC[m.lv]}">${LV[m.lv].ko}</span></span>`}</td>` : ''}<td class="r num hide-m">${me ? '' : m.vs ? `${m.vs[0]}-${m.vs[1]}` : '<span class="faint">-</span>'}</td></tr>`; }).join('');
    return `<section class="card tight"><div class="tw"><table class="t rk-t full"><thead><tr><th class="r">#</th><th>감독</th><th class="r">점수</th><th class="hide-m">계급</th><th>구단</th><th class="r">성적</th><th class="r hide-m">흐름</th>${lvShow() ? '<th class="lvc">수준</th>' : ''}<th class="r hide-m" title="내가 이긴 경기-진 경기">나와</th></tr></thead><tbody>${rows}</tbody></table></div></section>
      ${f.length ? `<div style="margin-top:10px">${App.panel('지난 시즌 최종 랭킹', `<div class="tw"><table class="t"><thead><tr><th>시즌</th><th>우승</th><th>랭킹 1위</th><th>2위</th><th>3위</th><th class="r">나</th></tr></thead><tbody>${f.map(x => { const nm = y => y ? `${App.tchip(G.teams[y[0]])} ${esc((y[3] ? y[3] + ' ' : '') + y[1])}` : '-'; return `<tr><td class="num">${U.seasonLabel(x.s)}</td><td>${nm(x.c)}</td>${[0, 1, 2].map(i => `<td>${nm(x.top[i])}</td>`).join('')}<td class="r num">${x.me[0]}위</td></tr>`; }).join('')}</tbody></table></div>`, { cls: 'tight', ic: 'trophy' })}</div>` : ''}`;
  }

  // ---------- 전적 ----------
  function logPage() {
    const G = App.G, me = R_().me, lg = me.log, h = (me.hist || []).slice().reverse();
    App.head({ title: 'AI 랭크', sub: `통산 ${me.w}승 ${me.l}패 · 최고 ${fmt(me.peak)}점` });
    const c = lg.slice(-60), chart = c.length >= 4 ? Ch.box('line', { x: c.map(x => U.fmtDateShort(x.date)), tx: c.map(x => `${U.fmtDateShort(x.date)} ${x.nick} 상대 ${x.won ? '승' : '패'}`), series: [{ name: '내 점수', cls: 's1', values: c.map(x => Math.round(x.rp)) }], refs: [{ v: Rank.tier(me.rp).lo, label: Rank.tier(me.rp).ko }] }, { h: 200, label: '랭크 점수 변화', xname: '경기', yname: '점수', fmt: v => fmt(v) }) : App.empty('네 경기 넘게 치르면 점수 흐름이 그려집니다');
    const by = lvShow() ? [3, 2, 1, 0].map(k => { const l = lg.filter(x => x.lv === k), w = l.filter(x => x.won).length; return `<div><h3>${LV[k].full}</h3><b>${w}승 ${l.length - w}패</b><span class="small muted">${pct(w, l.length - w)}</span></div>`; }).join('') : '';
    return `<div class="cols"><div class="stack">${App.panel('점수 흐름', chart, { ic: 'chart', r: `최근 ${c.length}경기` })}
      ${App.panel('경기별 전적', lg.length ? `<div class="tw"><table class="t rk-t"><thead><tr><th>날짜</th><th>결과</th><th>상대</th><th class="r">점수</th><th class="r">변화</th><th class="r hide-m">경기 뒤</th></tr></thead><tbody>${lg.slice().reverse().slice(0, 82).map(x => { const gm = G.games[x.gid], g = gm && G.schedule.find(y => y.gid === x.gid), o = g && App.outcome(g, G.userTid); return `<tr><td class="num muted">${U.fmtDateShort(x.date)}</td><td><b class="${x.won ? 'goodtx' : 'badtx'}">${x.won ? '승' : '패'}</b>${x.po ? ' <span class="pill xs">PO</span>' : ''}</td><td>${G.teams[x.op] ? App.tchip(G.teams[x.op]) : ''} ${esc(x.nick)}</td><td class="r num">${o ? `<a class="lnk" href="#/game/${x.gid}">${o.my}-${o.op}</a>` : '-'}</td><td class="r">${sign(x.d)}</td><td class="r num hide-m">${fmt(x.rp)}</td></tr>`; }).join('')}</tbody></table></div>` : App.empty('아직 치른 경기가 없습니다'), { cls: lg.length ? 'tight' : '', ic: 'history' })}</div>
      <div class="stack">${by ? App.panel('수준별 전적', `<div class="rk-k four">${by}</div>`, { ic: 'target', r: `최근 ${lg.length}경기` }) : ''}
      ${App.panel('시즌별', h.length ? `<div class="tw"><table class="t"><thead><tr><th>시즌</th><th>구단</th><th class="r">성적</th><th class="r">점수</th><th class="r">랭킹</th></tr></thead><tbody>${h.map(x => `<tr><td class="num">${U.seasonLabel(x.s)}</td><td>${App.tchip(G.teams[x.tid])}</td><td class="r num">${x.w}-${x.l}</td><td class="r num">${fmt(x.rp)}</td><td class="r num">${x.pos}위</td></tr>`).join('')}</tbody></table></div>` : App.empty('시즌이 끝나면 기록이 남습니다'), { cls: h.length ? 'tight' : '', ic: 'calendar' })}</div></div>`;
  }

  // ---------- 감독 프로필 ----------
  function profile(tid) {
    const G = App.G, m = Rank.mgr(G, tid), t = G.teams[tid]; if (!m || !t) return App.empty('없는 감독입니다'); if (tid === G.userTid) return lobby();
    const gs = App.myGames().filter(g => g.played && (g.h === tid || g.a === tid)), nx = App.myGames().find(g => !g.played && (g.h === tid || g.a === tid)), hs = (m.hs || []).slice().reverse(), best = L.roster(G, tid).sort((a, b) => b.ovr - a.ovr).slice(0, 5), tac = (R_().last || {})[tid] || (m.lv ? t.tactics : m.style);
    App.head({ title: Talk.full(m), sub: `${t.ko} 감독 · ${tierTxt(m.rp)} ${fmt(m.rp)}점`, team: t, acts: `<button class="btn sm pri" data-act="chatTo" data-id="${m.id}">${I('chat')}쪽지</button><button class="btn sm" data-act="tradeTeam" data-tid="${tid}">${I('swap')}트레이드</button><a class="btn sm" href="#/team/${tid}">${I('club')}구단</a>` });
    return `<div class="cols"><div class="stack">
      <section class="card"><div class="rk-h">${App.tierMark(m.rp, 76)}<div class="ct-b"><span class="small muted">${App.tchip(t)} ${esc(t.ko)}</span><b class="rk-n">${App.nickHtml(who(tid))}</b><span>${online(tid) ? '<em class="onl"></em> 접속 중' : '자리 비움'}</span></div></div>${tierBar(m.rp)}${facts(tid)}${lvShow() ? `<p class="note" style="margin:10px 0 0">${LVSAY[m.lv]}</p>` : ''}</section>
      ${App.panel('나와 치른 경기', gs.length ? `<div class="tw"><table class="t"><tbody>${gs.slice().reverse().map(g => { const o = App.outcome(g, G.userTid); return `<tr><td class="num muted">${U.fmtDateShort(g.date)}</td><td>${App.vsMark(g, G.userTid)}</td><td><b class="${o.win ? 'goodtx' : 'badtx'}">${o.win ? '승' : '패'}</b> <a class="lnk num" href="#/game/${g.gid}">${o.my}-${o.op}</a></td><td class="r">${g.rp ? sign(g.rp) : ''}</td></tr>${g.say ? `<tr class="sayr"><td></td><td colspan="3" class="muted">“${esc(g.say)}”</td></tr>` : ''}`; }).join('')}</tbody></table></div>` : App.empty('이번 시즌에는 아직 만나지 않았습니다', nx ? `다음 맞대결 ${U.fmtDate(nx.date).replace(/^\d+년 /, '')}` : ''), { cls: gs.length ? 'tight' : '', ic: 'ball', r: gs.length && nx ? `다음 ${U.fmtDateShort(nx.date)}` : '' })}
      </div><div class="stack">
      ${App.panel('즐겨 쓰는 전술', `<div class="kv"><span>공격</span><span>${App.TAC.focus.find(x => x[0] === tac.focus)[1]}</span><span>수비</span><span>${App.TAC.def.find(x => x[0] === tac.def)[1]}</span><span>템포</span><span>${App.TAC.pace.find(x => String(x[0]) === String(tac.pace))[1]}</span><span>리바운드</span><span>${App.TAC.reb.find(x => x[0] === tac.reb)[1]}</span></div><p class="small muted" style="margin:8px 0 0">${m.lv >= 2 ? '상대에 따라 바꿉니다. 지난 경기에서 쓴 전술입니다.' : '상대가 바뀌어도 거의 그대로 씁니다.'}</p>`, { ic: 'board' })}
      ${App.panel('핵심 선수', `<table class="t"><tbody>${best.map(p => `<tr><td class="muted">${p.pos}</td><td>${App.plink(p)}</td><td class="r">${App.ovr(p.ovr)}</td></tr>`).join('')}</tbody></table>`, { cls: 'tight', ic: 'users' })}
      ${hs.length ? App.panel('지난 시즌', `<div class="tw"><table class="t"><thead><tr><th>시즌</th><th class="r">성적</th><th class="r">랭킹</th></tr></thead><tbody>${hs.map(x => `<tr><td class="num">${U.seasonLabel(x[0])}</td><td class="r num">${x[1]}-${x[2]}</td><td class="r num">${x[4]}위</td></tr>`).join('')}</tbody></table></div>`, { cls: 'tight', ic: 'history' }) : ''}
      </div></div>`;
  }
  S.rank = (tab, x) => !on() ? App.empty('AI 랭크 모드에서 쓰는 화면입니다', '타이틀 화면의 새 게임에서 AI 랭크를 고르세요') : tab === 'table' ? table() : tab === 'log' ? logPage() : tab === 'mgr' ? profile(+x) : lobby();
  App.afters.rank = () => App.chatRefresh();

  // 홈 화면의 랭크 칸
  App.rankHome = () => {
    if (!on()) return ''; const G = App.G, R = R_(), me = R.me, tk = R.chat.filter(x => x.f > 0).slice(App.phone() ? -3 : -9), ld = Rank.ladder(G);
    return App.panel('AI 랭크', `<div class="rk-h sm">${App.tierMark(me.rp, 46)}<div class="ct-b"><b>${esc(me.nick)}</b><span>${tierTxt(me.rp)} <b class="num">${fmt(me.rp)}</b>점 · ${posOf(G.userTid)}위 <span class="muted">/ ${ld.length}명</span></span></div></div>${tierBar(me.rp)}<div class="rk-chat" style="margin-top:8px">${tk.map(x => `<div><b>${esc(App.mgrWho(x.f).nick)}</b> ${esc(x.x)}</div>`).join('') || '<div class="muted">채팅방이 조용합니다</div>'}</div>`, { cls: 'm-rank', ic: 'medal', r: `${App.more('chat', '채팅')} ${App.more('rank', '로비')}` });
  };

  // ---------- 처음 만나는 자리 ----------
  App.rankIntro = () => {
    const G = App.G, ld = Rank.ladder(G).filter(x => x.tid !== G.userTid), cnt = [0, 1, 2, 3].map(k => ld.filter(x => x.m.lv === k).length), pros = ld.filter(x => x.m.lv === 3);
    App.modal('AI 랭크 시작', `<div class="rk-in"><p>감독 ${ld.length}명이 모두 들어왔습니다. 수준은 구단 전력과 상관없이 무작위로 나뉘었습니다.</p>
      <div class="rk-k four">${[3, 2, 1, 0].map(k => `<div><h3>${LV[k].full}</h3><b>${cnt[k]}명</b></div>`).join('')}</div>
      <h3>프로게이머가 맡은 구단</h3><div class="rk-ps">${pros.map(x => `<span>${App.tchip(G.teams[x.tid])}<span>${App.nickHtml(who(x.tid))}</span></span>`).join('')}</div>
      <p class="small muted" style="margin:12px 0 0">감독들은 채팅방에서 서로 말을 주고받고, 쪽지로 트레이드를 제안합니다. 말을 걸면 대답합니다.</p></div>`, '<button class="btn" data-act="rkIntroChat">채팅방 먼저 보기</button><button class="btn pri" data-act="closeModal">시작</button>');
  };
  A.rkIntroChat = () => { App.closeModal(); App.go('#/chat'); };

  // ---------- 경기 전 ----------
  App.rankMatch = (g, op) => {
    if (!on()) return ''; const G = App.G, m = Rank.mgr(G, op), me = R_().me; if (!m) return ''; const st = Rank.stake(G, G.userTid, op, g.type === 'po'), last = (R_().dm[m.id] || []).filter(x => !x.m && !x.o).slice(-1)[0], word = last && U.dayDiff(last.d, G.date) <= 2 ? last.x : '';
    return `<section class="card rk-vs"><div class="rk-p">${App.tierMark(me.rp, 40)}<div class="ct-b"><b class="nk me">${esc(me.nick)}</b><span>${tierTxt(me.rp)} ${fmt(me.rp)}</span></div></div>
      <div class="rk-pt"><span>이기면 ${sign(st[0])}</span><span>지면 ${sign(-Math.abs(st[1]))}</span></div>
      <div class="rk-p r">${App.tierMark(m.rp, 40)}<div class="ct-b"><b>${nick(op)}</b><span>${tierTxt(m.rp)} ${fmt(m.rp)}${R_().me.rv === m.id ? ' · 라이벌' : ''}</span></div></div>
      ${word ? `<div class="rk-w"><span>${esc(m.nick)}</span><p>${esc(word)}</p><button class="btn sm" data-act="chatTo" data-id="${m.id}">${I('chat', 'sm')}답하기</button></div>` : ''}</section>`;
  };

  // ---------- 경기 중 ----------
  // 상대 감독이 경기를 보며 한마디씩 한다. 전술을 바꾸면 눈치챌 수 있게 알린다
  const QUICK = ['잘 부탁드려요', '나이스', '와 이건 좀', 'ㅋㅋㅋ', '아직 안 끝났습니다', 'ㅅㄱㅅㄱ'];
  App.rankLive = lv => {
    if (!on()) return; const G = App.G, op = lv.side ? lv.g.h : lv.g.a, m = Rank.mgr(G, op); if (!m) return; lv.op = { m, tid: op, list: [], q: [], busy: 0, at: 0, n: 0, run: 0, key: {} };
    lv.game.onBrain = (side, ch, tac) => {
      if (side === lv.side || lv.finished) return; const txt = ch.map(k => k === 'focus' ? HM.Adv.TXT.focus[tac.focus] : HM.Adv.TXT.def[tac.def]).filter(Boolean); if (!txt.length) return;
      lv.game.say(side, `상대 전술 변화: ${txt.join(', ')}`, 'coach'); if (Math.random() < 0.75) speak(lv, 'lTac', { tac: txt[txt.length - 1] }, 1);
    };
    setTimeout(() => speak(lv, 'lStart', {}, 1), 1600);
  };
  function speak(lv, key, c, force) {
    const o = lv.op, now = performance.now(); if (!o || App.live !== lv || !R_().set.talk || !force && (now - o.at < 14000 || o.n >= 12)) return;
    o.at = now; o.n++; say(lv, Talk.line(key, o.m, Talk.ctx(App.G, o.m, c || {})));
  }
  // 상대는 한 번에 한 마디씩 쓴다. 쓰는 중에 할 말이 또 생기면 뒤에 줄을 세운다
  function say(lv, x) { if (!x) return; lv.op.q.push(x); if (!lv.op.busy) type(lv); }
  function type(lv) {
    const o = lv.op, x = o.q.shift(); if (!x) return; o.busy = 1; draw(lv);
    setTimeout(() => { if (App.live !== lv) return; o.busy = 0; o.list.push([0, x]); o.nu = 1; draw(lv); type(lv); }, U.clamp(500 + x.length * 40, 700, 2200));
  }
  App.rankLiveTick = lv => {
    const o = lv && lv.op, g = lv && lv.game; if (!o || lv.finished) return; const me = lv.side, mg = g.score[1 - me] - g.score[me], rn = g.run;
    if (g.q === 3 && !o.key.half) { o.key.half = 1; speak(lv, mg >= 0 ? 'lHalfW' : 'lHalfL', { k: Math.abs(mg) }, 1); }
    else if (g.q >= 4 && g.clock <= 150 && Math.abs(mg) <= 6 && !o.key.clutch) { o.key.clutch = 1; speak(lv, 'lClutch', {}, 1); }
    else if (rn && rn.pts >= 9 && o.run !== `${rn.side}${g.q}`) { o.run = `${rn.side}${g.q}`; speak(lv, rn.side === me ? 'lRunMe' : 'lRun', { k: rn.pts }); }
    draw(lv);
  };
  function draw(lv) {
    const el = document.getElementById('lv-op'), o = lv.op; if (!el || !o) return; if (App.liveHeld()) { clearTimeout(o.later); o.later = setTimeout(() => { if (App.live === lv) draw(lv); }, 150); return; } const last = o.list[o.list.length - 1], t = App.G.teams[o.tid];
    const h = `<button class="lo-h" data-act="lvTalk" aria-expanded="${!!o.open}">${App.tchip(t)}<b>${App.nickHtml(App.mgrWho(o.m.id))}</b><span class="lo-x ${last && last[0] ? 'mine' : ''}">${o.busy ? '<span class="dots"><i></i><i></i><i></i></span>' : last ? (last[0] ? '나: ' : '') + esc(last[1]) : '<span class="muted">말을 걸어 보세요</span>'}</span>${I('chat', 'sm')}</button>${o.open ? `<div class="lo-l">${o.list.slice(-6).map(([mine, x]) => `<p class="${mine ? 'mine' : ''}">${esc(x)}</p>`).join('')}</div><div class="lo-q">${QUICK.map(x => `<button data-act="lvSay" data-x="${x}">${x}</button>`).join('')}</div>` : ''}`;
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  App.rankLiveDraw = draw;
  A.lvTalk = () => { const o = App.live.op; o.open = !o.open; draw(App.live); };
  A.lvSay = el => {
    const lv = App.live, o = lv.op, x = el.dataset.x; o.list.push([1, x]); draw(lv); clearTimeout(o.ans); // 잇달아 누르면 마지막 말에 답한다
    o.ans = setTimeout(() => { if (App.live !== lv) return; const r = Talk.reply(App.G, o.tid, x, 1)[0]; if (r) say(lv, r.x); }, 500);
  };

  // ---------- 경기 뒤 ----------
  App.rankResult = g => {
    if (!on() || g.rp === undefined) return ''; const G = App.G, me = R_().me, op = g.h === G.userTid ? g.a : g.h, m = Rank.mgr(G, op), was = Rank.tier(me.rp - g.rp), now = Rank.tier(me.rp), up = now.i * 10 - now.div - was.i * 10 + was.div;
    return `<div class="rk-r">${App.tierMark(me.rp, 44)}<div class="ct-b"><b>${now.txt} <span class="num">${fmt(me.rp)}</span> ${sign(g.rp)}</b><span>${up && now.txt !== was.txt ? `<span class="${now.i > was.i || now.i === was.i && up > 0 ? 'goodtx' : 'badtx'}">${was.txt}에서 ${now.i > was.i || now.i === was.i && up > 0 ? '올라왔습니다' : '내려왔습니다'}</span>` : `랭킹 ${posOf(G.userTid)}위`}</span></div>${m && g.say ? `<div class="rk-q"><span>${App.nickHtml(App.mgrWho(m.id))}</span><p>${esc(g.say)}</p></div>` : ''}</div>`;
  };

  // ---------- 새 게임: 모드 고르기 ----------
  App.modePick = sel => `<div class="ngm" role="radiogroup" aria-label="게임 모드">
      <label class="opt"><input type="radio" name="gmode" value="normal" ${sel.mode !== 'rank' ? 'checked' : ''} data-change="newMode"><span><b>일반 모드</b><span class="small muted">컴퓨터 구단과 겨루며 팀을 이끕니다.</span></span></label>
      <label class="opt"><input type="radio" name="gmode" value="rank" ${sel.mode === 'rank' ? 'checked' : ''} data-change="newMode"><span><b>AI 랭크 모드</b><span class="small muted">나를 뺀 모든 구단을 하·중·상·프로게이머 AI 감독이 맡습니다. 랭크 점수를 겨루고, 채팅방에서 떠들고, 쪽지로 거래합니다.</span></span></label></div>`;
  A.newMode = el => { const sel = App.newSel; sel.mode = el.value; document.querySelectorAll('.ngo-nick').forEach(e => { e.hidden = el.value !== 'rank'; }); document.querySelectorAll('.ngo-real').forEach(e => { e.hidden = el.value === 'rank'; }); };
  A.newNick = el => { App.newSel.nick = el.value; };
})();
