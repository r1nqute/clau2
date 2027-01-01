// 화면 틀: 왼쪽 메뉴 · 제목 막대 · 하위 탭 · 찾기 · 선수 미리보기 카드 · 선수 메뉴(오른쪽 단추)
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, R = HM.Ratings, AI = HM.AI, App = HM.App, I = HM.Icon, Dyn = HM.Dyn;
  const A = App.acts, esc = U.esc;

  // ---------- 메뉴 구성 ----------
  // 묶음 → 항목 {k, ic, t, subs:[[주소, 이름]]}  주소의 앞부분이 맞는 항목이 켜진다
  const MENU = [
    ['AI 랭크', [ // 랭크 모드에서만 보인다
      { ic: 'medal', t: '랭크', subs: [['rank', '로비'], ['rank/table', '랭킹'], ['rank/log', '내 전적']] },
      { ic: 'chat', t: '감독 채팅', subs: [['chat', '감독 채팅']], badge: 'chat' },
    ], 1],
    ['팀', [
      { ic: 'home', t: '홈', subs: [['home', '홈']] },
      { ic: 'news', t: '뉴스', subs: [['news', '핫뉴스'], ['news/all', '전체 기사'], ['news/team', '우리 팀'], ['news/brief', '단신']], badge: 'news' },
      { ic: 'mail', t: '받은 편지함', subs: [['inbox', '받은 편지함']], badge: 'inbox' },
      { ic: 'users', t: '선수단', subs: [['squad', '선수단'], ['depth', '뎁스 차트'], ['dynamics', '팀 분위기'], ['medical', '의무실'], ['growth', '성장 현황']] },
      { ic: 'board', t: '전술', subs: [['tactics', '전술판'], ['tactics/rotation', '로테이션'], ['tactics/orders', '개인 지시'], ['tactics/opponent', '상대 분석']] },
      { ic: 'report', t: '코치 보고', subs: [['manager', '코치 보고'], ['manager/moves', '영입·방출 조언'], ['manager/mode', '매니저 모드']] },
      { ic: 'chart', t: '데이터 허브', subs: [['data', '팀 분석'], ['data/players', '선수 효율'], ['data/trend', '시즌 흐름']] },
    ]],
    ['시즌', [
      { ic: 'calendar', t: '일정', subs: [['schedule', '일정·결과'], ['schedule/calendar', '달력'], ['schedule/league', '리그 경기']], also: ['game', 'live', 'match'] },
      { ic: 'trophy', t: '리그', subs: [['standings', '순위'], ['standings/cup', 'NBA컵'], ['standings/playoffs', '플레이오프'], ['awards', '수상 경쟁'], ['stats', '통계'], ['league', '구단']], also: ['expansion'] },
    ]],
    ['선수 이동', [
      { ic: 'scout', t: '스카우팅', subs: [['scout', '선수 검색'], ['scout/watch', '관심 선수'], ['compare', '선수 비교']] },
      { ic: 'swap', t: '트레이드', subs: [['trade', '트레이드 협상'], ['trade/picks', '지명권'], ['trade/log', '성사된 트레이드']] },
      { ic: 'pen', t: '자유계약', subs: [['fa', '자유계약 시장'], ['fa/alerts', '영입 알림']], badge: 'fa' },
      { ic: 'cap', t: '드래프트', subs: [['draft', '드래프트'], ['draft/lottery', '로터리'], ['draft/history', '지난 드래프트']], badge: 'draft' },
    ]],
    ['구단', [
      { ic: 'club', t: '구단', subs: [['club', '구단 개요'], ['club/history', '구단 역사']] },
      { ic: 'coin', t: '재정', subs: [['finance', '재정·계약'], ['finance/money', '자금·예산'], ['finance/league', '리그 재정'], ['finance/rules', '재정 규정']], badge: 'finance' },
      { ic: 'history', t: '기록실', subs: [['history', '시즌별 기록'], ['history/real', '실제 역사'], ['profile', '감독 프로필']] },
      { ic: 'gear', t: '저장·설정', subs: [['settings', '저장'], ['settings/auto', '자동 진행'], ['settings/game', '화면·게임']] },
    ]],
  ];
  const ranked = () => !!(App.rankOn && App.rankOn()), menu = () => MENU.filter(g => !g[2] || ranked());
  const ITEMS = MENU.flatMap(g => g[1].map(it => { it.rk = g[2]; return it; })), items_ = () => ITEMS.filter(it => !it.rk || ranked());
  const shown = s => s[0] !== 'standings/cup' || !App.G || App.G.season >= 2024; // NBA컵은 2023-24 시즌에 생겼다
  App.path = () => [App.route.name, ...App.route.params].join('/');
  // 지금 주소에 맞는 메뉴 항목과 하위 탭
  function locate(path) {
    let best = null;
    for (const it of items_()) {
      for (const s of it.subs) if ((path === s[0] || path.startsWith(s[0] + '/')) && (!best || s[0].length > best.sub.length)) best = { it, sub: s[0] };
      for (const a of it.also || []) if (path === a || path.startsWith(a + '/')) best = best || { it, sub: '' };
    }
    return best;
  }
  function badgeOf(k) {
    const G = App.G;
    if (k === 'chat') return App.chatBadge();
    if (k === 'news') { const n = HM.Press.fresh(G); return n ? `<span class="badge ok">${n > 99 ? '99+' : n}</span>` : ''; }
    if (k === 'inbox') { const n = G.inbox.filter(m => !m.read).length; return n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''; }
    if (k === 'draft') return G.phase === 'draft' ? '<span class="badge">지금</span>' : '';
    if (k === 'finance') return G.phase === 'resign' ? '<span class="badge">재계약</span>' : '';
    if (k === 'fa') return G.phase === 'fa' ? '<span class="badge ok">개장</span>' : G.inbox.some(m => m.type === 'scout' && !m.read) ? '<span class="badge">알림</span>' : '';
    return '';
  }

  // ---------- 구단 색 ----------
  App.clubColors = t => {
    const st = document.documentElement.style;
    if (!t) { ['--club', '--club2', '--clubt'].forEach(k => st.removeProperty(k)); return; }
    st.setProperty('--club', t.colors[0]); st.setProperty('--club2', t.colors[1] || t.colors[0]); st.setProperty('--clubt', App.textOn(t.colors[0]));
  };
  const barStyle = t => t ? `--club:${t.colors[0]};--club2:${t.colors[1] || t.colors[0]};--clubt:${App.textOn(t.colors[0])}` : '';

  // ---------- 화면이 정하는 제목 ----------
  // App.head({title, sub, badge(html), team(색), tabs:[[주소, 이름, 수]], acts(html)})
  App.head = h => { App._head = Object.assign(App._head || {}, h); };

  App.sideMini = () => { try { return localStorage.getItem('hw-side') === 'mini'; } catch (e) { return false; } };
  A.sideMini = () => { try { localStorage.setItem('hw-side', App.sideMini() ? 'full' : 'mini'); } catch (e) { /* 무시 */ } document.getElementById('app')?.classList.toggle('mini', App.sideMini()); App.drawFrame(); HM.Charts.mount(document); };

  const contHtml = () => `<div class="cont"><button data-act="cont" data-mode="next" title="계속 (스페이스바)"><span>${App.contLabel()}</span>${I('play')}</button><button class="more" data-act="contMenu" aria-label="진행 방식" title="진행 방식">${I('caret')}</button></div>`;

  App.skeleton = () => `<div id="app" class="${App.sideMini() ? 'mini' : ''}">
      <nav id="side" class="nav" aria-label="메뉴"></nav>
      <header id="top"></header>
      <div id="sub"></div>
      <main id="main"></main>
      <div id="bottombar"></div>
      <div id="sideb" data-act="menuClose"></div>
    </div>`;
  A.menuClose = () => document.getElementById('side')?.classList.remove('open');

  // 틀의 내용만 갈아 끼운다(왼쪽 메뉴의 스크롤 위치가 남는다)
  App.drawFrame = () => {
    const G = App.G, t = G.teams[G.userTid], h = App._head || {}, path = App.path();
    const at = locate(path), r = L.rec(G, G.userTid);
    App.clubColors(t);
    const mini = App.sideMini(), app = document.getElementById('app');
    app.classList.toggle('full', !!h.full); app.classList.toggle('inlive', !!h.live); // 경기 화면: 폰에서 아래 막대를 경기 단추로 바꾼다
    document.getElementById('side').innerHTML = `
      <a class="sclub" href="#/club" style="${App.tstyle(t)}" title="${esc(t.ko)}"><span class="tbadge" style="${App.tstyle(t)}">${esc(t.abbr)}</span><span class="meta"><b>${esc(t.ko)}</b><span>${r.w}승 ${r.l}패</span></span></a>
      <div class="navs">${menu().map(([g, items]) => `<div class="grp"><span>${g}</span></div>` + items.map(it => `<a href="#/${it.subs[0][0]}" class="${at && at.it === it ? 'on' : ''}" ${at && at.it === it ? 'aria-current="page"' : ''} title="${it.t}">${I(it.ic)}<span class="tx">${it.t}</span>${it.badge ? badgeOf(it.badge) : ''}</a>`).join('')).join('')}</div>
      <button class="sfold" data-act="sideMini" title="${mini ? '메뉴 펼치기' : '메뉴 접기'}">${I(mini ? 'right' : 'left')}<span class="tx">메뉴 접기</span></button>`;
    // 제목 막대
    const sub = at && at.it.subs.find(s => s[0] === at.sub);
    const title = h.title || (sub ? sub[1] : at ? at.it.t : '하드우드 매니저');
    const top = document.getElementById('top');
    top.setAttribute('style', barStyle(h.team));
    top.classList.remove('searching');
    top.innerHTML = `
      <button class="menu-btn" data-act="menu" aria-label="메뉴">${I('menu')}</button>
      <div class="histbtns"><button class="hbtn" data-act="histBack" ${App.canBack() ? '' : 'disabled'} aria-label="뒤로" title="뒤로">${I('left')}</button><button class="hbtn fwd" data-act="histFwd" ${App.canFwd() ? '' : 'disabled'} aria-label="앞으로" title="앞으로">${I('right')}</button></div>
      <div class="pgt">${h.badge || ''}<div class="pgx"><h1>${h.short ? `<span class="hide-m">${esc(title)}</span><span class="show-m">${esc(h.short)}</span>` : esc(title)}</h1><div class="pgs"><span class="hide-m">${h.sub !== undefined ? h.sub : esc(`${t.ko} · ${U.seasonLabel(G.season)}`)}</span><span class="show-m">${U.fmtDate(G.date).replace(/^\d+년 /, '').replace(/ (\(.\))$/, '<span class="hide-xs"> $1</span>')} · ${App.phaseTxt(G.phase)}</span></div></div></div>
      <div class="qsearch">${I('search')}<input type="search" id="qs" placeholder="선수·팀 찾기  ( / )" autocomplete="off" data-input="qsearch" aria-label="선수·팀 찾기"><div class="qres" id="qres" hidden></div></div>
      <div class="topdate"><b>${U.fmtDate(G.date)}</b><span>${U.seasonLabel(G.season)} · ${App.phaseTxt(G.phase)}</span></div>
      <button class="iconbtn qbtn" data-act="qsToggle" aria-label="찾기">${I('search')}</button>
      ${App.themeBtn()}${h.live ? '' : contHtml()}`;
    // 하위 탭과 화면 단추
    const tabs = h.tabs || (at && at.it.subs.length > 1 ? at.it.subs.filter(shown) : []);
    let cur = h.cur || '';
    if (!cur) for (const x of tabs) if ((path === x[0] || path.startsWith(x[0] + '/')) && x[0].length > cur.length) cur = x[0];
    const sb = document.getElementById('sub');
    sb.innerHTML = (tabs.length ? `<nav class="stabs" aria-label="하위 화면">${tabs.map(x => `<a href="#/${x[0]}" class="${x[0] === cur ? 'on' : ''}">${esc(x[1])}${x[2] ? `<i>${x[2]}</i>` : ''}</a>`).join('')}</nav>` : '') + (h.acts ? `<div class="pacts">${h.acts}</div>` : '');
    sb.classList.toggle('empty', !tabs.length && !h.acts);
    const on = sb.querySelector('.stabs .on'), sc = on && on.parentNode; if (on && on.offsetLeft - sc.offsetLeft + on.offsetWidth > sc.clientWidth) sc.scrollLeft = on.offsetLeft - sc.offsetLeft - (sc.clientWidth - on.offsetWidth) / 2;
    // 휴대폰 아래 막대
    const quick = [['home', 'home', '홈'], ranked() ? ['chat', 'chat', '채팅'] : ['inbox', 'mail', '편지함'], ['squad', 'users', '선수단'], ['tactics', 'board', '전술']], me = App.route.name;
    document.getElementById('bottombar').innerHTML = `<div class="quick">${quick.map(([k, ic, l]) => `<a href="#/${k}" class="${me === k ? 'on' : ''}">${I(ic)}<span>${l}</span>${k === 'inbox' || k === 'chat' ? badgeOf(k) : ''}</a>`).join('')}<button class="menu-b" data-act="menu">${I('menu')}<span>메뉴</span></button></div>${contHtml()}`;
  };

  // ---------- 안쪽 선택 단추(정규/플레이오프 등) ----------
  App.seg = (group, items, cur) => `<div class="seg" role="group">${items.map(([k, l]) => `<button class="${String(cur) === String(k) ? 'on' : ''}" aria-pressed="${String(cur) === String(k)}" data-act="tab" data-group="${group}" data-tab="${k}">${l}</button>`).join('')}</div>`;
  // 판넬: 제목 띠 + 내용
  // 표는 좁은 화면에서 칸 안에서만 옆으로 밀리게 감싼다
  const wrapT = b => b.includes('<table') && !b.includes('class="tw') ? b.replace(/<table[\s\S]*?<\/table>/g, m => `<div class="tw">${m}</div>`) : b;
  App.panel = (title, body, opt = {}) => `<section class="card ${opt.cls || ''}"${opt.id ? ` id="${opt.id}"` : ''}><h2>${opt.ic ? I(opt.ic) : ''}${title}${opt.r ? `<span class="r">${opt.r}</span>` : ''}</h2>${wrapT(body)}</section>`;
  App.more = (href, txt = '모두 보기') => `<a class="lnk" href="#/${href}">${txt} ›</a>`;

  // ---------- 빠른 찾기(선수·팀·화면) ----------
  A.qsearch = el => {
    const box = document.getElementById('qres'); if (!box) return;
    const q = el.value.trim().toLowerCase();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    const G = App.G;
    const pages = items_().flatMap(it => it.subs.filter(shown).map(s => [it, s])).filter(([it, s]) => s[1].includes(q) || it.t.includes(q)).slice(0, 4);
    const teams = G.teams.filter(t => t.ko.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.abbr.toLowerCase() === q).slice(0, 4);
    const players = Object.values(G.players).filter(p => p.name.toLowerCase().includes(q))
      .sort((a, b) => ((a.tid < 0) - (b.tid < 0)) || ((a.tid === -3) - (b.tid === -3)) || b.ovr - a.ovr).slice(0, 8);
    const where = p => p.tid >= 0 ? App.tchip(G.teams[p.tid]) : `<span class="pill">${p.tid === -1 ? 'FA' : p.tid === -2 ? '드래프트' : '은퇴'}</span>`;
    box.innerHTML = (teams.length ? '<div class="qh">팀</div>' + teams.map(t => `<a href="#/team/${t.tid}">${App.tchip(t)} <b>${esc(t.ko)}</b> <span class="small muted">${esc(t.name)}</span></a>`).join('') : '')
      + (players.length ? '<div class="qh">선수</div>' + players.map(p => `<a href="#/player/${p.pid}">${where(p)} <b>${esc(p.name)}</b> <span class="small muted">${p.pos} · ${App.age(p)}세</span><span class="sp"></span>${p.tid !== -3 ? App.ovr(p.ovr) : ''}</a>`).join('') : '')
      + (pages.length ? '<div class="qh">화면</div>' + pages.map(([it, s]) => `<a href="#/${s[0]}">${I(it.ic)} <b>${s[1]}</b> <span class="small muted">${it.t}</span></a>`).join('') : '')
      || '<div class="qe">찾는 것이 없습니다</div>';
    box.hidden = false;
  };
  A.qsToggle = () => {
    const top = document.getElementById('top'); if (!top) return;
    top.classList.toggle('searching');
    if (top.classList.contains('searching')) setTimeout(() => document.getElementById('qs')?.focus(), 0);
  };
  document.addEventListener('click', e => {
    const box = document.getElementById('qres');
    if (box && !box.hidden && !e.target.closest('.qsearch')) { box.hidden = true; document.getElementById('top')?.classList.remove('searching'); }
  });
  A.menu = () => { if (document.getElementById('side')?.classList.toggle('open')) App.layer(); };
  document.addEventListener('click', e => { // 열린 메뉴 바깥을 누르면 닫는다
    const s = document.getElementById('side');
    if (s && s.classList.contains('open') && !e.target.closest('#side') && !e.target.closest('.menu-btn,.menu-b')) s.classList.remove('open');
  });

  // ---------- 단축키 ----------
  const typing = el => /INPUT|SELECT|TEXTAREA/.test(el.tagName) || el.isContentEditable;
  document.addEventListener('keydown', e => {
    const qs = document.getElementById('qs');
    if (qs && e.target === qs) {
      if (e.key === 'Enter') { const a = document.querySelector('#qres a'); if (a) { e.preventDefault(); App.go(a.getAttribute('href')); } }
      if (e.key === 'Escape') { qs.value = ''; A.qsearch(qs); qs.blur(); document.getElementById('top')?.classList.remove('searching'); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || App.modalOpen || typing(e.target)) return;
    if (e.key === '/' && qs) { e.preventDefault(); if (getComputedStyle(qs.parentNode).display === 'none') A.qsToggle(); else qs.focus(); }
    // 스페이스바: 계속(단추 위가 아닐 때, 생중계 화면이 아닐 때)
    if (e.key === ' ' && App.G && !App.running && App.route.name !== 'live' && App.route.name !== 'title' && !e.target.closest('button,a,[role="button"],summary,[tabindex]')) { e.preventDefault(); App.cont('next'); }
  });

  // ---------- 선수 미리보기 카드 ----------
  App.pcard = p => {
    const G = App.G, t = p.tid >= 0 ? G.teams[p.tid] : null, l = App.line(p), pot = P.potShown(p, G);
    const role = p.tid !== -3 ? Dyn.role(G, p) : null, st = t ? Dyn.status(G, p) : null;
    return `<div class="pc-h" style="${t ? App.tstyle(t) : '--c1:#3a4552;--c2:#6f7c8a;--ct:#fff'}"><b>${esc(p.name)}</b><span>${t ? esc(t.ko) : App.tname(p.tid)}</span></div>
      <div class="pc-b"><div class="row nowrap" style="justify-content:space-between"><span>${R.POS_KO[p.pos]} · ${App.age(p)}세 · ${p.hgt}cm</span>${App.ovr(p.ovr)}</div>
      <div class="kv small" style="margin-top:6px">${role ? `<span>유형</span><span>${role.ko}</span>` : ''}${st ? `<span>위상</span><span>${st.ko}</span>` : ''}${p.tid !== -3 ? `<span>잠재력</span><span>${App.stars(pot)}</span>` : ''}
        ${l && l.gp ? `<span>이번 시즌</span><span class="num">${App.pg(l, 'pts')}점 ${((l.orb + l.drb) / l.gp).toFixed(1)}리 ${App.pg(l, 'ast')}어 · 평점 ${(l.rat / l.gp).toFixed(1)}</span>` : ''}
        ${p.contract ? `<span>계약</span><span>${App.contractTxt(p)}</span>` : ''}${p.injury ? `<span>부상</span><span class="badtx">${esc(p.injury.type)} ${p.injury.days}일</span>` : ''}</div></div>`;
  };
  let pcT = null, pcEl = null;
  const pcHide = () => { clearTimeout(pcT); if (pcEl) pcEl.hidden = true; };
  App.hideCard = () => { pcHide(); ctxHide(); };
  const canHover = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  document.addEventListener('mouseover', e => {
    if (!canHover.matches || !App.G) return;
    const a = e.target.closest('a.nm[data-pid]');
    if (!a) { if (!e.target.closest('#pcard')) pcHide(); return; }
    clearTimeout(pcT);
    pcT = setTimeout(() => {
      const p = App.G && App.G.players[+a.dataset.pid]; if (!p || !a.isConnected) return;
      if (!pcEl || !pcEl.isConnected) { pcEl = document.createElement('div'); pcEl.id = 'pcard'; document.body.appendChild(pcEl); }
      pcEl.innerHTML = App.pcard(p); pcEl.hidden = false;
      const b = a.getBoundingClientRect(), c = pcEl.getBoundingClientRect();
      pcEl.style.left = Math.max(8, Math.min(b.left, innerWidth - c.width - 8)) + 'px';
      pcEl.style.top = (b.bottom + 6 + c.height > innerHeight ? Math.max(8, b.top - c.height - 6) : b.bottom + 6) + 'px';
    }, 380);
  });
  document.addEventListener('scroll', e => { pcHide(); if (!(ctx && e.target.nodeType === 1 && ctx.contains(e.target)) && !App.phone()) ctxHide(); }, { passive: true, capture: true });

  // ---------- 선수 메뉴 ----------
  App.pmenu = p => {
    const G = App.G, own = p.tid === G.userTid, it = [];
    it.push(['info', '선수 정보', `href="#/player/${p.pid}"`]);
    if (p.tid !== -3 && p.tid !== -2) it.push(['report', '코치 보고서', `href="#/player/${p.pid}/report"`]);
    it.push(['ladder', '비교에 담기', `data-act="cmpAdd" data-pid="${p.pid}"`]);
    if (own) {
      it.push(['chat', '면담하기', `data-act="talkOpen" data-pid="${p.pid}"`]);
      it.push(['swap', '트레이드 카드로', `data-act="tradeWith" data-pid="${p.pid}"`]);
      if (G.phase === 'resign' && p.contract && p.contract.exp <= G.season) it.push(['pen', '재계약 협상', `data-act="negotiate" data-pid="${p.pid}"`]);
      it.push(['close', '방출', `data-act="release" data-pid="${p.pid}"`, 'danger']);
    } else {
      if (p.tid >= 0) it.push(['swap', '트레이드 제안', `data-act="tradeWith" data-pid="${p.pid}"`]);
      if (p.tid === -1) it.push(['pen', '계약 제안', `data-act="negotiate" data-pid="${p.pid}"`]);
      if (p.tid !== -3) it.push(['star', App.isShort(p.pid) ? '관심 선수 해제' : '관심 선수로 등록', `data-act="shortTog" data-pid="${p.pid}"`]);
    }
    return it;
  };
  App.pmenuHtml = p => App.pmenu(p).map(([ic, l, at, cls]) => at.startsWith('href') ? `<a class="${cls || ''}" ${at}>${I(ic)}${l}</a>` : `<button class="${cls || ''}" ${at}>${I(ic)}${l}</button>`).join('');
  let ctx = null, ctxb = null;
  function ctxHide() { if (ctx) ctx.hidden = true; if (ctxb) ctxb.hidden = true; }
  App.menuShown = () => !!(ctx && !ctx.hidden);
  App.openMenu = (p, x, y) => {
    pcHide();
    if (!ctx || !ctx.isConnected) { ctxb = document.createElement('div'); ctxb.id = 'ctxb'; ctxb.hidden = true; document.body.appendChild(ctxb); ctx = document.createElement('div'); ctx.id = 'ctx'; document.body.appendChild(ctx); }
    // 휴대폰은 아래에서 올라오는 창에 요약과 할 일을 함께 담는다
    if (App.phone()) { ctx.innerHTML = `${App.pcard(p)}<div class="cta">${App.pmenuHtml(p)}</div>`; ctx.hidden = false; ctxb.hidden = false; ctx.removeAttribute('style'); App.layer(); return; }
    ctx.innerHTML = `<div class="cth">${esc(p.name)}</div>${App.pmenuHtml(p)}`; ctx.hidden = false;
    const c = ctx.getBoundingClientRect();
    ctx.style.left = Math.max(8, Math.min(x, innerWidth - c.width - 8)) + 'px'; ctx.style.top = Math.max(8, Math.min(y, innerHeight - c.height - 8)) + 'px';
  };
  document.addEventListener('contextmenu', e => {
    const a = e.target.closest('[data-pid].nm, tr[data-pid]'); if (!a || !App.G) return;
    const p = App.G.players[+a.dataset.pid]; if (!p) return;
    e.preventDefault(); App.openMenu(p, e.clientX, e.clientY);
  });
  document.addEventListener('click', e => { if (ctx && !ctx.hidden && !e.target.closest('[data-act="pmenu"]')) setTimeout(ctxHide, 0); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { ctxHide(); pcHide(); } });
  A.pmenu = el => { const p = App.G.players[+el.dataset.pid], b = el.getBoundingClientRect(); if (p) App.openMenu(p, b.right - 190, b.bottom + 4); };
})();
