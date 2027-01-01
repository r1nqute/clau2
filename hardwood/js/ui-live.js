// 경기 날: 경기 전 브리핑 · 생중계 · 결과 요약
// 폰에서는 한 손으로 쓰게 짠다: 점수판은 위에, 단추는 아래 막대에, 가운데는 코트·중계·기록·전술 탭
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, Season = HM.Season, App = HM.App, R = HM.Ratings, Adv = HM.Adv, Dyn = HM.Dyn, HL = HM.HL, I = HM.Icon;
  const esc = U.esc;
  const S = App.screens, A = App.acts;
  const G_ = () => App.G;
  const POSN = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };
  const TNAME = { focus: '공격', def: '수비', pace: '템포', reb: '리바운드' };
  const hurt = p => p.injury && p.injury.days > 0;
  const tacLabel = (k, v) => (App.TAC[k].find(x => String(x[0]) === String(v)) || [])[1] || '-';
  // 전술 네 가지를 단추로(브리핑·생중계 공용)
  const tacRows = (tac, act) => Object.keys(TNAME).map(k => `<div class="tq"><span>${TNAME[k]}</span><div class="chips">${App.TAC[k].map(([v, l, d]) => `<button class="${String(tac[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(tac[k]) === String(v)}" title="${esc(d)}" data-act="${act}" data-key="${k}" data-v="${v}">${l}</button>`).join('')}</div></div>`).join('');
  // 바뀐 것만 다시 그린다(누르는 중에 단추가 새로 그려지면 폰에서 누름이 사라진다)
  const fill = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };

  // ---------- 경기 전 브리핑 ----------
  App.preMatch = () => App.go('#/match');
  // 예상 선발을 자리 순서로
  function five(tid) {
    const G = G_(), lu = tid === G.userTid && HM.Lineup ? HM.Lineup.lineup(G) : null, at = {};
    if (lu && lu.fixed) lu.slots.forEach((id, i) => { if (id != null) at[id] = i; });
    const slot = p => at[p.pid] ?? POSN[p.pos] ?? 2;
    return Adv.starters(G, tid).slice().sort((a, b) => slot(a) - slot(b) || a.hgt - b.hgt);
  }
  const perGame = p => { const s = App.line(p), v = s && s.gp ? [App.pg(s, 'pts'), ((s.orb + s.drb) / s.gp).toFixed(1), App.pg(s, 'ast')] : null; return v ? `<i class="hide-m">${v[0]}점 ${v[1]}리바 ${v[2]}어시</i><i class="show-m">${v.join(' · ')}</i>` : `${R.POS_KO[p.pos] || p.pos} · ${App.age(p)}세`; };
  function duel(me, op) {
    const a = five(me), b = five(op), pos = ['PG', 'SG', 'SF', 'PF', 'C'];
    const cell = (p, r) => p ? `<div class="dp ${r ? 'r' : ''}"><b>${App.plinkS(p)}</b><span>${perGame(p)}</span></div>` : '<div class="dp faint">미정</div>';
    return pos.map((ps, i) => {
      const x = a[i], y = b[i], d = x && y ? Math.round(x.ovr) - Math.round(y.ovr) : 0;
      return `<div class="duel">${cell(x)}${x ? App.ovr(x.ovr) : '<span></span>'}<div class="dm"><b>${ps}</b><span class="${d > 0 ? 'goodtx' : d < 0 ? 'badtx' : 'faint'}">${d > 0 ? '+' + d : d < 0 ? '−' + -d : '같음'}</span></div>${y ? App.ovr(y.ovr) : '<span></span>'}${cell(y, true)}</div>`;
    }).join('');
  }
  function stakes(g) {
    const G = G_();
    if (g.type === 'po') { const s = G.playoffs.rounds[g.series[0]][g.series[1]], me = s.h === G.userTid ? 0 : 1, w = s.w[me], l = s.w[1 - me]; return `${Season.roundName(G, g.series[0])} ${s.w[0] + s.w[1] + 1}차전 · 시리즈 ${w}-${l}${w === s.need - 1 && l === s.need - 1 ? ' · 마지막 승부' : w === s.need - 1 ? ' · 이기면 통과' : l === s.need - 1 ? ' · 지면 탈락' : ''}`; }
    if (g.type === 'playin') return g.slot === 'a' ? '플레이인 · 이기면 7번 시드' : g.slot === 'b' ? '플레이인 · 지면 탈락' : '플레이인 · 이기면 8번 시드';
    return '';
  }
  S.match = () => {
    const G = G_(), today = Season.userGameToday(G), g = today || Season.nextUserGame(G), me = G.teams[G.userTid];
    App.head({ title: '경기 브리핑', tabs: [], full: !!today });
    if (!g) return `<section class="card">${App.empty('남은 경기가 없습니다', '다음 일정은 홈에서 확인하세요.')}</section>`;
    const op = G.teams[g.h === me.tid ? g.a : g.h], home = g.h === me.tid, rm = L.rec(G, me.tid), ro = L.rec(G, op.tid), p = home ? App.winProb(g) : 1 - App.winProb(g);
    App.head({ sub: `${U.fmtDate(g.date)} · ${g.neutral ? '중립 경기장' : home ? '홈 경기' : '원정 경기'}` });
    const last = tid => App.myGames(tid).reduce((m, x) => x.played && x.date < g.date && (!m || x.date > m.date) ? x : m, null);
    const rest = tid => { const x = last(tid); if (!x) return '-'; const n = U.dayDiff(x.date, g.date) - 1; return n < 1 ? '<span class="badtx">연전</span>' : n + '일'; };
    const ten = r => { const x = (r.last || []).slice(-10); return x.length ? `${x.filter(Boolean).length}승 ${x.length - x.filter(Boolean).length}패` : '-'; };
    const streak = r => r.streak > 0 ? `<span class="goodtx">${r.streak}연승</span>` : r.streak < 0 ? `<span class="badtx">${-r.streak}연패</span>` : '-';
    const site = (r, h) => h ? `${r.hw}승 ${r.hl}패` : `${r.w - r.hw}승 ${r.l - r.hl}패`;
    const out = tid => L.roster(G, tid).filter(hurt).sort((a, b) => b.ovr - a.ovr), om = out(me.tid), oo = out(op.tid);
    const prev = App.myGames().filter(x => x.played && (x.h === op.tid || x.a === op.tid)), stats = App.teamStats(), a = stats.find(x => x.tid === me.tid), b = stats.find(x => x.tid === op.tid);
    const side = (t, r) => `<div class="mt"><span class="tbadge lg" style="${App.tstyle(t)}">${esc(t.abbr)}</span><b>${esc(t.ko)}</b><span class="small muted">${r.w}승 ${r.l}패 · ${App.confName(t.conf)} ${App.confRank(t.tid)}위</span>${App.dots(r.last)}</div>`;
    const st = stakes(g), pct = Math.round(p * 100);
    const line = (l, x, y) => `<div class="tri"><b>${x}</b><span>${l}</span><b>${y}</b></div>`;
    const who = list => list.length ? list.map(x => `<div>${App.plink(x)} <span class="small muted">${x.pos} ${Math.round(x.ovr)}</span><span class="small badtx">${esc(x.injury.type)} · ${x.injury.days}일</span></div>`).join('') : '<div class="muted small">없음</div>';
    const M = Season.mgrSet(G);
    return `<section class="card mx-hero">
        <div class="mx-top">${st ? `<span class="pill warn">${st}</span>` : App.gameTag(g)}<span class="small muted">${today ? '오늘' : U.dayDiff(G.date, g.date) + '일 뒤'} · ${U.fmtDate(g.date).replace(/^\d+년 /, '')}</span></div>
        <div class="mhead">${side(me, rm)}<div class="mv"><b>${g.neutral ? '중립' : home ? '홈' : '원정'}</b><span class="small muted">vs</span></div>${side(op, ro)}</div>
        <div class="mx-prob" title="두 팀 전력과 홈 이점으로 본 예상 승률"><b>${pct}%</b><i><u style="width:${pct}%"></u></i><b>${100 - pct}%</b><span>예상 승률</span></div>
        ${today ? `<div class="mx-go"><button class="btn" data-act="quickGame">${I('skip')}결과만 보기</button><button class="btn pri" data-act="liveGame">${I('play')}생중계로 지휘</button></div>` : ''}
      </section>${App.rankMatch(g, op.tid)}
      <div class="cols tb"><div class="stack">
        ${App.panel('선발 맞대결', duel(me.tid, op.tid), { ic: 'users', cls: 'tight', r: '<span class="show-m">득점·리바·어시</span> <a class="lnk" href="#/tactics">주전 바꾸기 ›</a>' })}
        ${a && b ? App.panel('팀 비교', `<div class="cmps" style="margin-top:0">${App.cmpRow('득점', a.pts, b.pts)}${App.cmpRow('실점', a.opp, b.opp, undefined, true)}${App.cmpRow('야투율', a.fgp, b.fgp, v => v.toFixed(1) + '%')}${App.cmpRow('3점 성공률', a.tpp, b.tpp, v => v.toFixed(1) + '%')}${App.cmpRow('리바운드', a.reb, b.reb)}${App.cmpRow('어시스트', a.ast, b.ast)}</div>`, { ic: 'chart', r: '경기당' }) : ''}
        ${App.panel('결장', `<div class="outs"><div><span class="small muted">${App.tchip(me)}</span>${who(om)}</div><div><span class="small muted">${App.tchip(op)}</span>${who(oo)}</div></div>`, { ic: 'medic' })}
      </div><div class="stack">
        ${M.on && App.matchupHtml ? App.panel('코치 분석', App.matchupHtml(op.tid), { ic: 'whistle', cls: 'mx-co' }) : ''}
        ${App.panel('우리 전술', tacRows(me.tactics, 'mxTac') + `<p class="small muted" style="margin:8px 0 0">출전 시간 ${me.rotation.auto ? '코치 자동' : '직접 설정'} · <a class="lnk" href="#/tactics/rotation">로테이션</a> · <a class="lnk" href="#/tactics/orders">개인 지시</a></p>`, { ic: 'board' })}
        ${App.panel('두 팀 상황', line('휴식', rest(me.tid), rest(op.tid)) + line('최근 10경기', ten(rm), ten(ro)) + line('연속', streak(rm), streak(ro)) + (g.neutral ? '' : line(home ? '홈·원정 성적' : '원정·홈 성적', site(rm, home), site(ro, !home))) + (prev.length ? `<div class="small" style="margin-top:8px"><span class="muted">이번 시즌 맞대결</span> ${prev.slice(-4).map(x => App.resLink(x, me.tid)).join(' · ')}</div>` : ''), { ic: 'calendar' })}
      </div></div>`;
  };
  A.mxTac = el => {
    const t = G_().teams[G_().userTid], k = el.dataset.key;
    t.tactics[k] = k === 'pace' ? +el.dataset.v : el.dataset.v; App.tacSet(t);
    App.autosave(); App.rerender();
  };
  A.quickGame = () => {
    const G = G_();
    const g = Season.userGameToday(G);
    App.closeModal();
    if (!g) return;
    Season.day(G);
    App.autosave();
    if (App.route.name === 'match') App.go('#/home'); else App.rerender();
    App.showResult(g);
  };

  // ---------- 점수판(결과 창) ----------
  // 왼쪽이 원정, 오른쪽이 홈(중립 경기도 같은 차례)
  const board = (g, mid) => {
    const G = G_(), H = G.teams[g.h], V = G.teams[g.a], side = (t, s, o, away) => `<div class="tm ${away ? '' : 'away'}"><span class="tbadge lg" style="${App.tstyle(t)}">${esc(t.abbr)}</span><div><b>${esc(t.ko)}</b><div class="small muted">${App.recTxt(t.tid)}</div></div><span class="pts ${s < o ? 'lose' : ''}">${s}</span></div>`;
    return `<div class="score">${side(V, g.as, g.hs, true)}<div class="mid">${mid}</div>${side(H, g.hs, g.as, false)}</div>`;
  };
  App.showResult = (g, live) => {
    const G = G_(), my = G.userTid, o = App.outcome(g, my), win = o.win, gm = G.games[g.gid], r = L.rec(G, my), conf = G.teams[my].conf;
    const facts = [];
    if (g.type === 'po') { const s = G.playoffs.rounds[g.series[0]][g.series[1]], k = s.h === my ? 0 : 1; facts.push(`${Season.roundName(G, g.series[0])} 시리즈 ${s.w[k]}-${s.w[1 - k]}${s.done ? s.winner === my ? ' · 통과' : ' · 탈락' : ''}`); }
    else if (g.type !== 'playin') { facts.push(`${r.w}승 ${r.l}패`, `${App.confName(conf)} ${App.confRank(my)}위`); if (Math.abs(r.streak) > 1) facts.push(r.streak > 0 ? `${r.streak}연승` : `${-r.streak}연패`); }
    const kind = App.gameKind(g); if (kind && g.type !== 'po') facts.unshift(esc(kind));
    const others = G.schedule.filter(x => x.date === g.date && x.played && x.gid !== g.gid).slice(0, 12);
    const small = x => { const hw = x.hs > x.as; return `<a href="#/game/${x.gid}" data-act="closeModalGo" >${App.tchip(G.teams[x.a])}<b class="${hw ? 'faint' : ''}">${x.as}</b><b class="${hw ? '' : 'faint'}">${x.hs}</b>${App.tchip(G.teams[x.h])}</a>`; };
    const inj = gm && gm.res.injuries ? gm.res.injuries.filter(x => G.players[x.pid] && G.players[x.pid].tid === my) : [];
    App.modal(win ? '승리' : '패배', `<div class="res ${win ? 'w' : 'l'}">
        ${board(g, `<b>${g.ot ? g.ot > 1 ? g.ot + '차 연장' : '연장' : '종료'}</b><span>${U.fmtDateShort(g.date)}</span>`)}
        <div class="res-f">${facts.map(x => `<span>${x}</span>`).join('')}</div>${App.rankResult(g)}${App.newsGame(g.gid, true)}
        ${gm ? `<div class="res-g"><div>${App.quarterTable(gm)}${App.flowChart(gm, 130)}<h3>활약</h3>${App.gameStars(gm, 5)}</div>
          <div><h3>팀 비교</h3><div class="mhead" style="margin-bottom:4px"><div class="mt l">${App.tchip(G.teams[g.a])}</div><div class="mv"></div><div class="mt r">${App.tchip(G.teams[g.h])}</div></div>${App.gameCompare(gm, true)}
          ${inj.length ? `<h3>부상</h3><div class="small">${inj.map(x => `${App.plink(G.players[x.pid])} <span class="badtx">${esc(x.type || '')}${x.days ? ` · 약 ${x.days}일` : ''}</span>`).join('<br>')}</div>` : ''}
          ${others.length ? `<h3>같은 날 결과</h3><div class="res-o">${others.map(small).join('')}</div>` : ''}</div></div>` : ''}</div>`,
      `<a class="btn" href="#/game/${g.gid}" data-act="${live ? 'liveBox' : 'closeModalGo'}">경기 보고서</a>${live ? '<button class="btn pri" data-act="liveDone">계속</button>' : '<button class="btn pri" data-act="cont" data-mode="next">계속</button>'}`, { wide: true });
  };

  // ---------- 생중계: 진행 ----------
  const SPEEDS = { 1: 1100, 2: 520, 3: 200, 4: 55 }, SPNAME = ['', '느리게', '보통', '빠르게', '아주 빠르게'];
  A.liveGame = () => {
    const G = G_();
    const g = Season.userGameToday(G);
    App.closeModal();
    if (!g) return;
    const game = Season.makeGame(G, g, true);
    App.live = { g, game, speed: G.settings.liveSpeed || 2, paused: false, side: g.h === G.userTid ? 0 : 1, shown: 0, finished: false, half: false, tab: 'court', box: App.isPhone() ? 'me' : 'op', feed: 'all', sub: null };
    App.rankLive(App.live);
    App.go('#/live');
    setTimeout(() => App.resumeLive(), 300);
  };
  App.pauseLive = () => { if (App.live) { App.live.paused = true; clearTimeout(App.live.timer); App.live.timer = null; } };
  // 한 포제션씩: 엔진이 한 포제션을 치르고 → 코트에서 그 장면을 재생하고 → 끝나면 중계 글·기록을 갱신
  App.resumeLive = () => {
    const lv = App.live; if (!lv || lv.finished) return;
    lv.paused = false; lv.sub = null;
    clearTimeout(lv.timer);
    const chain = lv.chain = (lv.chain || 0) + 1;
    const alive = () => App.live === lv && !lv.paused && !lv.finished && lv.chain === chain;
    const tick = async () => {
      if (!alive()) return;
      if (lv.animP) await lv.animP; // 앞 장면이 아직 재생 중이면 기다린다
      if (!alive()) return;
      lv.game.next();
      const anim = App.livePlay ? App.livePlay() : null;
      if (anim) { lv.animP = anim; await anim; if (lv.animP === anim) lv.animP = null; }
      if (App.live !== lv || lv.chain !== chain || lv.finished) return;
      if (lv.game.done) return finishLive();
      // 하프타임에 잠깐 멈춘다
      if (!lv.half && lv.game.q === 3) { lv.half = true; if (Season.autoSet(G_()).halftime) { lv.paused = true; liveUpdate(true); halftime(); return; } }
      liveUpdate();
      if (!alive()) return;
      lv.timer = setTimeout(tick, anim ? 150 : SPEEDS[lv.speed]);
    };
    liveUpdate(true);
    lv.timer = setTimeout(tick, 250);
  };
  function finishLive() {
    const lv = App.live; const G = G_();
    lv.finished = true; clearTimeout(lv.timer); lv.sub = null;
    if (App.stopPlay) App.stopPlay();
    const res = lv.game.result();
    Season.day(G, res);
    App.autosave();
    liveUpdate(true);
    setTimeout(() => { if (App.live === lv && App.route.name === 'live' && !App.modalOpen) App.showResult(lv.g, true); }, 500);
  }
  // 지금까지의 경기를 보고서 부품이 읽는 모양으로
  function snap(lv) {
    const game = lv.game, all = Dyn.flowOf(game.plays, Math.max(0, game.q - 4));
    return { gid: lv.g.gid, h: lv.g.h, a: lv.g.a, neutral: lv.g.neutral, res: game.result(), flow: all ? game.done ? all : all.slice(0, Math.floor(game.elapsed / 30) + 1) : null };
  }
  function halftime() {
    const lv = App.live, G = G_(), gm = snap(lv), g = { h: lv.g.h, a: lv.g.a, hs: lv.game.score[0], as: lv.game.score[1] }, tips = lv.tips || [];
    App.modal('하프타임', `<div class="res">${board(g, '<b>전반 끝</b>')}<div class="res-g"><div>${App.quarterTable(gm)}<h3>전반 활약</h3>${App.gameStars(gm, 5)}</div><div><h3>전반 비교</h3>${App.gameCompare(gm, true)}</div></div>
      ${tips.length ? `<h3>코치 조언</h3><div class="tips">${tips.map(t => `<div>${I(t.kind === 'sub' ? 'swap' : t.kind === 'time' ? 'clock' : 'board')}<span>${esc(t.txt)}</span></div>`).join('')}</div>` : ''}</div>`,
      '<button class="btn" data-act="lvHalfTac">전술·교체</button><button class="btn pri" data-act="liveResume">후반 시작</button>', { wide: true });
  }
  A.lvHalfTac = () => { App.closeModal(); if (App.live) { App.live.tab = 'sub'; tabTo('sub'); } };

  // ---------- 생중계: 화면 ----------
  const TABS = [['court', '코트'], ['feed', '중계'], ['stat', '기록'], ['sub', '교체'], ['tac', '작전']];
  S.live = () => {
    const lv = App.live; const G = G_();
    if (!lv) return App.empty('진행 중인 경기가 없습니다');
    const H = G.teams[lv.g.h], V = G.teams[lv.g.a], me = G.teams[G.userTid], op = lv.side ? H : V;
    App.head({ title: `${V.ko} ${lv.g.neutral ? '대' : '@'} ${H.ko}`, sub: `${U.fmtDate(lv.g.date)} · ${esc(App.gameKind(lv.g) || '정규시즌')}`, tabs: [], live: true });
    const p = (tabs, title, body, cls = '', r = '') => `<section class="card lvp ${tabs.split(' ').map(t => 'p-' + t).join(' ')} ${cls}">${title ? `<h2>${title}${r ? `<span class="r">${r}</span>` : ''}</h2>` : ''}${body}</section>`;
    const seg = (act, items, cur) => `<div class="seg" role="group">${items.map(([k, l]) => `<button class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}" data-act="${act}" data-k="${k}">${l}</button>`).join('')}</div>`;
    return `<div class="lv" id="lv" data-tab="${lv.tab}">
      <section class="lv-score" id="lv-score"></section>${lv.op ? '<div class="lv-op" id="lv-op"></div>' : ''}
      <div class="lv-tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" aria-selected="${k === lv.tab}" class="${k === lv.tab ? 'on' : ''}" data-act="lvTab" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="lv-grid">
        <div class="lv-l">
          ${p('sub', `${App.tchip(me)}선수 교체`, '<div id="lv-court"></div>', 'tight lv-sub', '<span id="lv-tf"></span>')}
          ${p('tac', `${I('board')}작전 지시`, '<div id="lv-tac"></div>')}
        </div>
        <div class="lv-m">
          ${p('court', '', `${App.courtHtml('lv-viz')}<div class="lv-cf"><span class="small" id="lv-shotstat"></span><select id="lvShotFilter" data-change="shotFilter" aria-label="슛 표시">${[['all', '두 팀 슛'], ['1', V.abbr], ['0', H.abbr]].map(([v, l]) => `<option value="${v}" ${(lv.shotFilter || 'all') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`, 'lv-ct')}
          <div class="lvp p-court show-m" id="lv-mini"></div>
          ${p('feed', `${I('chat')}중계`, '<div class="feed" id="lv-feed"></div>', 'tight', seg('lvFeed', [['all', '전체'], ['score', '득점'], ['bench', '벤치']], lv.feed))}
        </div>
        <div class="lv-r">
          <section class="card lvp p-sub p-tac" id="lv-coach" hidden></section>
          ${p('stat', `${I('users')}선수 기록`, '<div id="lv-box"></div>', 'tight', seg('lvBox', [['me', me.abbr], ['op', op.abbr]], lv.box))}
          ${p('stat', `${I('chart')}팀 비교`, '<div id="lv-team"></div>')}
          ${p('stat', `${I('chart')}점수 차 흐름`, '<div id="lv-flow"></div>')}
          ${p('feed', `${I('star')}하이라이트`, '<div class="hl-list" id="lv-hl"></div>', 'lv-hlp', `<button class="btn sm" data-act="liveReel">${I('play', 'sm')}이어 보기</button>`)}
        </div>
      </div>
      <div class="lv-bar" id="lv-ctrl"></div>
    </div>`;
  };
  App.afters.live = () => liveUpdate(true);

  const clockTxt = c => `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`;
  function scoreHtml(lv) {
    const G = G_(), game = lv.game, clock = Math.max(0, Math.round(game.clock));
    const q = game.done ? '경기 종료' : game.q <= 4 ? `${game.q}쿼터` : game.q > 5 ? `${game.q - 4}차 연장` : '연장';
    const run = game.run && game.run.pts >= 7 ? `<em class="${game.run.side === lv.side ? 'good' : 'bad'}">${esc(G.teams[game.T[game.run.side].tid].abbr)} ${game.run.pts}-0</em>` : '';
    const tm = (s, away) => {
      const T = game.T[s], t = G.teams[T.tid], ld = game.score[s] < game.score[1 - s] ? 'lose' : '';
      return `<div class="tm ${away ? '' : 'away'}"><span class="tbadge" style="${App.tstyle(t)}">${esc(t.abbr)}</span><div class="nm"><b>${App.tko(t)}</b><span class="${T.tfouls >= 5 ? 'warntx' : ''}">파울 ${T.tfouls}<i class="hide-m">${T.tfouls >= 5 ? ' (보너스 허용)' : ''}</i></span>${game.done ? '' : `<span>작전 ${game.timeoutsLeft(s)}</span>`}</div><b class="pts ${ld}" data-s="${s}">${game.score[s]}</b></div>`;
    };
    return `<button class="lv-x show-m" data-act="lvExit" aria-label="중계에서 나가기">${I('left')}</button>${tm(1, true)}<div class="mid"><b>${q}</b>${game.done ? '' : `<span class="num">${clockTxt(clock)}</span>`}${run}</div>${tm(0, false)}`;
  }
  function barHtml(lv) {
    const game = lv.game;
    if (lv.finished) {
      const w = game.score[lv.side] > game.score[1 - lv.side];
      return `<div class="lb-end"><span class="pill ${w ? 'good' : 'bad'}">${w ? '승리' : '패배'}</span><a class="btn" href="#/game/${lv.g.gid}" data-act="liveBox">경기 보고서</a><button class="btn pri" data-act="liveDone">계속</button></div>`;
    }
    const n = subN(lv), m = n ? 'hide-m' : 'show-m', hm = n ? 'hide-m' : '';
    const left = game.timeoutsLeft(lv.side), clutch = game.q < 4 || (game.q === 4 && game.clock > 300), b = (act, ic, txt, x = '', cls = '') => `<button class="lb ${cls}" data-act="${act}" ${x}>${I(ic)}<span>${txt}</span></button>`;
    return `${n ? `<button class="lb show-m" data-act="lvSubNo">${I('close')}<span>취소</span></button><button class="lb go show-m" data-act="lvSubOk">${I('check')}<span>${n}명 교체 적용</span></button>` : ''}${b('livePause', lv.paused ? 'play' : 'pause', lv.paused ? '재개' : '멈춤', '', `${hm} ${lv.paused ? 'go' : ''}`)}
      ${b('liveSpeed', 'clock', SPNAME[lv.speed], 'aria-label="중계 빠르기 바꾸기"', m === 'show-m' ? m : 'off')}
      <div class="seg hide-m" role="group" aria-label="중계 빠르기">${[1, 2, 3, 4].map(s => `<button class="${lv.speed === s ? 'on' : ''}" aria-pressed="${lv.speed === s}" data-act="liveSpeed" data-s="${s}" title="숫자 키 ${s}">${SPNAME[s]}</button>`).join('')}</div>
      ${b('liveTime', 'whistle', `작전 시간 ${left}`, left ? 'title="두 팀이 조금 쉬고, 상대의 연속 득점을 끊고, 다음 공격을 짜고 나옵니다"' : 'disabled', hm)}
      ${b('lvTab', 'swap', '선수 교체', 'data-k="sub"', m === 'show-m' ? m : 'off')}
      ${b('lvSkipMenu', 'skip', '건너뛰기', '', m === 'show-m' ? m : 'off')}
      <span class="sp hide-m"></span>
      ${b('liveSkip', 'skip', '다음 쿼터로', 'data-to="q"', 'hide-m')}${clutch ? b('liveSkip', 'skip', '4쿼터 막판으로', 'data-to="clutch"', 'hide-m') : ''}${b('liveEnd', 'skip', '끝까지', '', 'hide-m')}`;
  }
  const evRow = e => {
    const G = G_(), lv = App.live, t = e.side < 0 ? null : G.teams[lv.game.T[e.side].tid];
    return `<div class="ev ${e.kind}"><span class="tm">${e.q <= 4 ? e.q + 'Q' : 'OT'} ${clockTxt(e.clock)}</span>${t ? App.tchip(t) : '<i></i>'}<span class="tx">${esc(App.plainTitle(e.text))}</span><span class="sc">${e.score[1]}-${e.score[0]}</span></div>`;
  };
  const FEED = { all: () => true, score: e => ['three', 'score', 'ft', 'period'].includes(e.kind), bench: e => ['sub', 'coach', 'time', 'bad', 'period'].includes(e.kind) };
  // 중계 글은 새로 나온 줄만 위에 붙인다(읽던 자리가 밀리지 않게)
  function feedUpdate(el, lv) {
    const log = lv.game.log, f = FEED[lv.feed] || FEED.all;
    if (el._k !== lv.feed || !(el._n <= log.length)) { el._k = lv.feed; el._n = log.length; el.innerHTML = log.filter(f).slice(-160).reverse().map(evRow).join('') || '<div class="empty small">아직 기록이 없습니다</div>'; return; }
    const add = log.slice(el._n).filter(f); el._n = log.length;
    if (!add.length) return;
    if (el.firstElementChild && el.firstElementChild.classList.contains('empty')) el.innerHTML = '';
    const h0 = el.scrollHeight, top = el.scrollTop;
    el.insertAdjacentHTML('afterbegin', add.reverse().map(evRow).join(''));
    if (top > 4) el.scrollTop = top + el.scrollHeight - h0;
    while (el.childElementCount > 200) el.lastElementChild.remove();
  }
  const subN = lv => lv.sub ? lv.sub.five.filter(id => !lv.game.T[lv.side].court.some(r => r.p.pid === id)).length : 0;
  // 선수 교체 표: 코트 선수와 벤치 선수를 차례로 누르면 자리가 바뀐다
  const bar = e => `<span class="energy ${e < 0.6 ? 'low' : e < 0.8 ? 'mid' : ''}" title="체력 ${Math.round(e * 100)}%"><i style="width:${Math.round(e * 100)}%"></i></span>`;
  function lineupHtml(lv) {
    const t = lv.game.T[lv.side], now = t.court.map(r => r.p.pid), cur = lv.sub ? lv.sub.five : now, sel = lv.sub ? lv.sub.sel : null, by = {}; for (const r of t.roster) by[r.p.pid] = r;
    const row = r => {
      const id = r.p.pid, on = cur.includes(id), was = now.includes(id), mark = on !== was ? `<em class="${on ? 'in' : 'ou'}">${on ? 'IN' : 'OUT'}</em>` : r.out ? `<em class="ou">${r.hurt ? '부상' : '퇴장'}</em>` : '';
      return `<button class="lr ${on ? 'on' : ''} ${sel === id ? 'sel' : ''}" data-act="lvPick" data-pid="${id}" aria-pressed="${sel === id}" ${r.out || lv.finished ? 'disabled' : ''}><span class="ps">${r.pp}</span><span class="nm"><span>${esc(r.nm)}</span>${mark}</span>${bar(r.energy)}<span class="n ${r.fouls >= 5 ? 'badtx' : r.fouls >= 4 ? 'warntx' : ''}">${r.fouls}</span><b class="n">${r.s.pts}</b><span class="n">${r.s.orb + r.s.drb}</span><span class="n">${r.s.ast}</span></button>`;
    };
    const five = cur.map(id => by[id]).filter(Boolean).sort((a, b) => POSN[a.pp] - POSN[b.pp]), bench = t.roster.filter(r => !cur.includes(r.p.pid)).sort((a, b) => a.out - b.out || b.target - a.target), n = subN(lv);
    const hint = sel === null ? '코트 선수와 벤치 선수를 차례로 누르세요' : cur.includes(sel) ? '들어갈 벤치 선수를 누르세요' : '나올 코트 선수를 누르세요';
    return `${lv.finished ? '' : `<div class="lr-h show-m small">${n && sel === null ? `${n}명을 바꿨습니다. 아래에서 적용을 누르세요` : hint}</div>`}<div class="lr h"><span>위치</span><span>코트</span><span>체력</span><span class="n">파울</span><span class="n">득점</span><span class="n">리바</span><span class="n">어시</span></div>${five.map(row).join('')}<div class="lr h"><span></span><span>벤치</span></div>${bench.map(row).join('')}
      <div class="lr-f">${lv.finished ? '' : n ? `<b>${n}명 교체</b><button class="btn sm" data-act="lvSubNo">취소</button><button class="btn sm pri" data-act="lvSubOk">적용</button>` : `<span class="small muted">${hint}</span>`}</div>
      ${lv.finished ? '' : `<label class="row small lr-l"><input type="checkbox" data-change="lvLock" ${t.lockCourt ? 'checked' : ''}> 코치 자동 교체 끄기 — 내가 고른 다섯 명을 계속 기용</label>`}`;
  }
  function boxHtml(lv) {
    const me = lv.box !== 'op', t = lv.game.T[me ? lv.side : 1 - lv.side], rows = t.roster.filter(r => r.min > 0 || r.onCourt).sort((a, b) => b.onCourt - a.onCourt || b.min - a.min);
    return `<div class="tw"><table class="t bx"><thead><tr><th>선수</th><th class="r">분</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th><th class="r">야투</th><th class="r">3점</th><th class="r">파울</th><th class="r" title="출전 중 팀 득실">+/−</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.onCourt ? 'onc' : ''} ${r.onCourt && rows[i + 1] && !rows[i + 1].onCourt ? 'cutg' : ''}"><td>${esc(r.nm)}</td><td class="r">${Math.round(r.min / 60)}</td><td class="r"><b>${r.s.pts}</b></td><td class="r">${r.s.orb + r.s.drb}</td><td class="r">${r.s.ast}</td><td class="r">${r.s.fgm}-${r.s.fga}</td><td class="r">${r.s.tpm}-${r.s.tpa}</td><td class="r ${r.fouls >= 5 ? 'badtx' : ''}">${r.fouls}</td><td class="r">${r.s.pm > 0 ? '+' : ''}${r.s.pm}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function miniHtml(lv) {
    const tip = !lv.finished && (lv.tips || [])[0];
    return `${tip ? `<div class="lv-tip">${I('whistle')}<span>${esc(tip.txt)}</span><button class="btn sm pri" data-act="tipApply" data-id="${esc(tip.id)}">적용</button></div>` : ''}<div class="feed mini">${lv.game.log.filter(e => e.kind !== 'sub').slice(-7).reverse().map(evRow).join('')}</div>`;
  }
  // 화면을 누르고 있는 동안에는 단추와 표를 새로 그리지 않는다(누른 단추가 사라지면 누름도 사라진다)
  const hold = ms => { if (App.live) App.live.hold = ms ? performance.now() + ms : 0; };
  App.liveHeld = () => !!App.live && performance.now() < (App.live.hold || 0);
  document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.lv')) hold(1500); }, true);
  document.addEventListener('pointerup', () => hold(80), true);
  for (const k of ['pointercancel', 'click']) document.addEventListener(k, () => hold(0), true);
  function liveUpdate(force) {
    const lv = App.live;
    if (App.coachUpdate) App.coachUpdate(); // 코치 조언(기록 탭이 가려져 있어도 조언 목록은 새로 만든다)
    if (App.liveCourt) App.liveCourt();
    if (!lv || App.route.name !== 'live') return;
    const $ = id => document.getElementById(id), seen = id => { const e = $(id); return e && e.offsetParent !== null ? e : null; };
    fill($('lv-score'), scoreHtml(lv)); App.rankLiveTick(lv);
    const f = seen('lv-feed'); if (f) feedUpdate(f, lv);
    if (!force && App.liveHeld()) { clearTimeout(lv.later); lv.later = setTimeout(() => { if (App.live === lv) liveUpdate(); }, 120); return; }
    fill($('lv-ctrl'), barHtml(lv));
    let e;
    if ((e = seen('lv-mini'))) fill(e, miniHtml(lv));
    if ((e = seen('lv-court'))) fill(e, lineupHtml(lv));
    if ((e = seen('lv-box'))) fill(e, boxHtml(lv));
    const my = lv.game.T[lv.side], op = lv.game.T[1 - lv.side];
    fill($('lv-tf'), esc(App.tacTxt(my.tac)));
    if ((e = seen('lv-tac'))) fill(e, tacRows(my.tac, 'lvTac') + `<p class="small muted" style="margin:8px 0 0">상대는 ${esc(tacLabel('focus', op.tac.focus))} 공격, ${esc(tacLabel('def', op.tac.def))}, 템포 ${esc(tacLabel('pace', op.tac.pace))}입니다.</p>`);
    if (seen('lv-team') || seen('lv-flow')) {
      const gm = snap(lv);
      if ((e = seen('lv-team'))) fill(e, `${App.quarterTable(gm)}${App.gameCompare(gm)}`);
      if ((e = seen('lv-flow')) && e._n !== (gm.flow || []).length) { e._n = (gm.flow || []).length; e.innerHTML = App.flowChart(gm, 150) || '<p class="small muted" style="margin:0">몇 분 지나면 그려집니다.</p>'; HM.Charts.mount(e); }
    }
    // 코치가 할 말이 있으면 그 탭에 점을 찍는다
    for (const k of ['sub', 'tac']) { const tb = document.querySelector(`.lv-tabs [data-k="${k}"]`); if (tb) tb.classList.toggle('dot', !lv.finished && (lv.tips || []).some(t => (t.kind === 'sub') === (k === 'sub'))); }
  }
  App.liveUpdate = liveUpdate;
  function tabTo(k) {
    const lv = App.live, el = document.getElementById('lv'); if (!lv || !el) return;
    lv.tab = k; el.dataset.tab = k;
    el.querySelectorAll('.lv-tabs button').forEach(b => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    window.scrollTo(0, 0); liveUpdate(true);
  }
  App.liveTab = tabTo;

  // ---------- 생중계: 단추 ----------
  A.lvTab = el => tabTo(el.dataset.k);
  A.lvFeed = el => { App.live.feed = el.dataset.k; el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); liveUpdate(true); };
  A.lvBox = el => { App.live.box = el.dataset.k; el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); liveUpdate(true); };
  A.lvExit = () => { const lv = App.live; if (lv && lv.finished) return A.liveDone(); App.pauseLive(); App.go('#/home'); App.toast('중계를 멈췄습니다. 아래 "생중계로" 단추로 돌아갈 수 있습니다', 3000); };
  A.livePause = () => { const lv = App.live; if (lv.paused) App.resumeLive(); else { App.pauseLive(); liveUpdate(true); } };
  A.liveSpeed = el => {
    const lv = App.live; lv.speed = el.dataset.s ? +el.dataset.s : lv.speed % 4 + 1;
    G_().settings.liveSpeed = lv.speed; liveUpdate(true);
  };
  A.liveTime = () => {
    const lv = App.live; if (!lv || lv.finished || !lv.game.timeout(lv.side)) return;
    App.pauseLive(); if (App.isPhone()) tabTo('tac'); else liveUpdate(true);
    App.toast('작전 시간입니다. 전술과 선수를 바꾸고 재개를 누르세요', 3000);
  };
  // 지루한 구간 건너뛰기: 다음 쿼터 / 4쿼터 막판 / 끝까지. 건너뛰는 동안 작전 시간은 코치가 부른다
  function rush(stop) {
    const lv = App.live, game = lv.game, hands = game.hands; let guard = 0;
    App.pauseLive(); if (App.stopPlay) App.stopPlay();
    game.hands = -1; while (!game.done && !stop(game) && guard++ < 3000) game.next(); game.hands = hands;
  }
  A.lvSkipMenu = () => {
    const lv = App.live, game = lv.game, was = !lv.paused; App.pauseLive(); liveUpdate(true); lv.skipRun = was;
    const b = (act, to, t, d) => `<button class="opt" data-act="${act}" data-to="${to}"><b>${t}</b>${d ? `<span class="muted small">${d}</span>` : ''}</button>`;
    App.modal('건너뛰기', `<div class="opts">${b('liveSkip', 'q', game.q < 4 ? `${game.q + 1}쿼터까지` : '이 쿼터 끝까지', '')}${game.q < 4 || (game.q === 4 && game.clock > 300) ? b('liveSkip', 'clutch', '4쿼터 막판까지', '5분 남았을 때 멈춰 보여 줍니다') : ''}${b('liveEnd', '', '경기 끝까지', '결과를 바로 봅니다')}</div>`);
  };
  A.liveEnd = () => { App.closeModal(); rush(() => false); finishLive(); };
  A.liveSkip = el => {
    const lv = App.live, game = lv.game, run = lv.skipRun !== undefined ? lv.skipRun : !lv.paused, q0 = game.q, toQ = el.dataset.to === 'q';
    lv.skipRun = undefined; App.closeModal();
    rush(toQ ? g => g.q !== q0 : g => g.q >= 4 && g.clock <= 300);
    if (game.q >= 3) lv.half = true;
    if (game.done) return finishLive();
    game.say(-1, toQ ? `${game.q <= 4 ? game.q + '쿼터' : '연장'} 시작까지 건너뜀` : '4쿼터 막판까지 건너뜀', 'period');
    if (run) App.resumeLive(); else liveUpdate(true);
  };
  A.liveBox = el => { App.closeModal(); App.go(el.getAttribute('href')); };
  A.liveDone = () => { App.closeModal(); App.live = null; App.go('#/home'); };
  A.liveResume = () => { App.closeModal(); App.resumeLive(); };
  A.lvTac = el => {
    const lv = App.live, G = G_(), k = el.dataset.key, v = k === 'pace' ? +el.dataset.v : el.dataset.v, my = lv.game.T[lv.side], t = G.teams[G.userTid];
    if (lv.finished || my.tac[k] === v) return;
    my.tac[k] = v; t.tactics[k] = v; App.tacSet(t);
    lv.game.say(lv.side, `감독 지시: ${TNAME[k]} — ${tacLabel(k, v)}`, 'coach');
    liveUpdate(true);
  };
  A.lvPick = el => {
    const lv = App.live; if (!lv || lv.finished) return;
    const t = lv.game.T[lv.side], pid = +el.dataset.pid, now = t.court.map(r => r.p.pid);
    if (!lv.sub) { lv.sub = { five: now.slice(), sel: null, run: !lv.paused }; if (!lv.paused) App.pauseLive(); }
    const s = lv.sub, inn = id => s.five.includes(id);
    if (s.sel === null) s.sel = pid;
    else if (s.sel === pid) s.sel = null;
    else if (inn(s.sel) === inn(pid)) s.sel = pid;
    else { const out = inn(pid) ? pid : s.sel, come = out === pid ? s.sel : pid; s.five = s.five.map(x => x === out ? come : x); s.sel = null; }
    if (s.sel === null && s.five.every(id => now.includes(id))) return A.lvSubNo();
    liveUpdate(true);
  };
  A.lvSubNo = () => { const lv = App.live, run = lv.sub && lv.sub.run; lv.sub = null; if (run) App.resumeLive(); else liveUpdate(true); };
  A.lvSubOk = () => {
    const lv = App.live, t = lv.game.T[lv.side], s = lv.sub; if (!s) return;
    const five = s.five.map(id => t.roster.find(r => r.p.pid === id)).filter(r => r && !r.out);
    if (five.length !== 5) { App.toast('다섯 명을 채워 주세요'); return; }
    lv.game.setCourt(t, five);
    t.holdUntil = lv.game.elapsed + 240; // 직접 바꾼 다섯 명은 4분쯤 코치가 건드리지 않는다
    lv.sub = null; lv.reform = true;
    App.toast(t.lockCourt ? '교체했습니다. 이 다섯 명을 계속 기용합니다' : '교체했습니다. 4분쯤 지나면 코치가 다시 관리합니다', 2600);
    if (s.run) App.resumeLive(); else liveUpdate(true);
  };
  A.lvLock = el => { const lv = App.live; lv.game.T[lv.side].lockCourt = el.checked; App.toast(el.checked ? '코치가 선수를 바꾸지 않습니다' : '코치가 체력과 파울을 보고 교체합니다'); };
  // 컴퓨터: 스페이스바 멈춤·재개, 숫자 1~4 빠르기
  document.addEventListener('keydown', e => {
    if (!App.live || App.live.finished || App.route.name !== 'live' || App.modalOpen || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); A.livePause(); }
    if (/^[1-4]$/.test(e.key)) A.liveSpeed({ dataset: { s: e.key } });
  });
  void HL;
})();
