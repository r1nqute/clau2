// 뉴스 화면: 핫뉴스 · 전체 기사 · 우리 팀 · 단신 · 기사 읽기와 댓글, 그리고 홈의 핫뉴스 칸과 속보 띠
(function () {
  const HM = globalThis.HM, U = HM.U, App = HM.App, Press = HM.Press, I = HM.Icon;
  const S = App.screens, A = App.acts, esc = U.esc, CAT = Press.CAT, G_ = () => App.G;
  const CC = { record: 'gold', award: 'gold', move: 'info', injury: 'bad', post: 'warn', draft: 'good' };
  const when = a => { const n = U.dayDiff(a.d, G_().date); return n <= 0 ? '오늘' : n === 1 ? '어제' : n < 7 ? `${n}일 전` : U.fmtDateShort(a.d); };
  const tags = (a, o = {}) => `<span class="nw-l">${o.now ? `<span class="pill nw-now">${o.now}</span>` : ''}<span class="pill ${CC[a.c] || ''}">${CAT[a.c]}</span>${a.m && !o.mine ? '<span class="pill good">우리 팀</span>' : ''}</span>`;
  const meta = a => `<span class="nw-m">${when(a)}<i>조회 ${Press.num(Press.views(G_(), a))}</i><i>댓글 ${Press.count(G_(), a).toLocaleString()}</i></span>`;
  const keep = s => esc(s).replace(/\d+-\d+/g, m => `<span class="nw">${m}</span>`); // 점수는 줄이 바뀌어도 붙어 있게
  const head = (s, lv = 2) => `<span class="nw-h" role="heading" aria-level="${lv}">${keep(s)}</span>`;

  // ---------- 그림판 ----------
  // 사진 대신 구단 색과 숫자로 만든다. 320×180 그림 하나가 큰 기사와 작은 목록에 함께 쓰인다
  const col = tid => { const t = G_().teams[tid]; return t ? [t.colors[0], t.colors[1] || t.colors[0], App.textOn(t.colors[0]), t.abbr] : ['#2b3644', '#7f8ea0', '#ffffff', '']; };
  const wide = s => [...String(s)].reduce((n, c) => n + (/[\u1100-\uD7A3]/.test(c) ? 0.96 : /[A-Z0-9%$+]/.test(c) ? 0.68 : /[.,:·'\- ]/.test(c) ? 0.33 : 0.58), 0);
  const fit = (s, max, w) => Math.min(max, w / (wide(s) || 1)).toFixed(1);
  const COURT = '<g class="ct" fill="none" stroke="currentColor" stroke-width="3"><path d="M160-160V340M-240 90H560"/><circle cx="160" cy="90" r="58"/><path d="M-60-40C70 0 70 180-60 220M380-40C250 0 250 180 380 220"/></g>';
  const txt = (x, y, s, v, c = '', at = 'start') => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${at}" class="${c}">${esc(v)}</text>`;
  function poster(a, sm) {
    const z = a.z || { t: 'num', v: CAT[a.c], u: '', tid: a.t[0] };
    const wrap = (style, body, more = '') => `<span class="nw-p${sm ? ' sm' : ''}${z.t === 'num' ? '' : ' duo'}" style="${style}" aria-hidden="true">${more}<svg viewBox="0 0 320 180" focusable="false">${body}</svg></span>`;
    if (z.t === 'num') {
      const [c1, c2, x, ab] = col(z.tid), v = String(z.v), ko = /[가-힣]/.test(v), fs = fit(v, sm ? 104 : ko ? 80 : 92, sm ? 264 : 250); // 한글은 숫자보다 아래로 더 내려온다
      return wrap(`--pa:${c1};--pb:${c2};color:${x}`, `${COURT}${sm ? txt(160, 90 + fs * 0.36, fs, v, 'v', 'middle') : `${ab ? txt(26, 40, 18, ab, 'a') : ''}${txt(24, (z.u ? 118 : 130) - (ko ? 6 : 0), fs, v, 'v')}${z.u ? txt(26, 152, fit(z.u, 21, 268), z.u, 'u') : ''}`}`, z.ic && !sm && 24 + fs * wide(v) < 212 ? `<span class="nw-ic">${I(z.ic)}</span>` : ''); // 글자가 길면 그림 기호를 뺀다
    }
    const [a1, a2, ax, an] = col(z.a), [b1, b2, bx, bn] = col(z.b), two = `--pa:${a1};--pb:${b1};--pc:${a2};--pd:${b2}`;
    const at = (x, y, s, v, c, k) => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="middle" fill="${c}" class="${k}">${esc(v)}</text>`, mid = s => `<circle cx="160" cy="90" r="26" class="dot"/>${s}`;
    if (z.t === 'score') {
      const dim = (p, q) => p < q ? 'v lo' : 'v';
      return wrap(two, `${at(82, sm ? 62 : 58, sm ? 34 : 26, an, ax, 'a')}${at(82, sm ? 138 : 130, fit(z.x, sm ? 76 : 68, 126), z.x, ax, dim(z.x, z.y))}${at(238, sm ? 62 : 58, sm ? 34 : 26, bn, bx, 'a')}${at(238, sm ? 138 : 130, fit(z.y, sm ? 76 : 68, 126), z.y, bx, dim(z.y, z.x))}${z.n && !sm ? `<rect x="${160 - wide(z.n) * 8 - 11}" y="148" width="${wide(z.n) * 16 + 22}" height="24" rx="12" class="dot"/>${txt(160, 165, 15, z.n, 'd', 'middle')}` : ''}`);
    }
    const names = at(70, 107, 48, an, ax, 'v') + at(250, 107, 48, bn, bx, 'v');
    if (z.t === 'swap') return wrap(two, `${names}${mid(z.q ? txt(160, 103, 36, '?', 'd', 'middle') : '<path d="M147 84h25m-7-7 7 7-7 7M173 97h-25m7-7-7 7 7 7" class="ar"/>')}`);
    return wrap(two, `${names}${mid(txt(160, 98, 21, 'VS', 'd', 'middle'))}${z.x && !sm ? `<rect x="${160 - wide(z.x) * 8 - 11}" y="148" width="${wide(z.x) * 16 + 22}" height="24" rx="12" class="dot"/>${txt(160, 165, 15, z.x, 'd', 'middle')}` : ''}`);
  }

  // ---------- 기사 묶음 ----------
  const hero = (a, o = {}) => `<a class="nw-hero" href="#/news/${a.i}">${poster(a)}<span class="nw-hb">${tags(a, { now: o.now || (a.w >= 80 && U.dayDiff(a.d, G_().date) <= 1 ? '속보' : '') })}${head(a.h)}<span class="nw-s">${esc(a.s)}</span>${meta(a)}</span></a>`;
  const tile = a => `<a class="nw-c" href="#/news/${a.i}">${poster(a)}<span class="nw-cb">${tags(a)}${head(a.h, 3)}${meta(a)}</span></a>`;
  const row = (a, o = {}) => `<a class="nw-r${o.on ? ' on' : ''}" href="#/news/${a.i}"${o.go ? ' data-act="closeModalGo"' : ''}>${poster(a, 1)}<span class="nw-rb">${head(a.h, 3)}${o.lead ? `<span class="nw-s">${esc(a.s)}</span>` : ''}<span class="nw-f">${tags(a, o)}${meta(a)}</span></span></a>`;
  const rows = (l, o) => `<div class="nw-rs">${l.map(a => row(a, o)).join('')}</div>`;
  const top = (n, cur) => { const l = Press.most(G_(), n); return l.length ? `<ol class="nw-top">${l.map(([a, v], i) => `<li><a href="#/news/${a.i}" class="${a === cur ? 'on' : ''}"><i>${i + 1}</i><span>${keep(a.h)}</span><em>${Press.num(v)}</em></a></li>`).join('')}</ol>` : App.empty('아직 순위가 없습니다'); };
  const topPanel = (n, cur) => App.panel('많이 본 뉴스', top(n, cur), { ic: 'chart', cls: 'tight nw-tp', r: Press.span(G_()) > 7 ? '최근 한 달' : '최근 1주일' });
  const quiet = () => `<section class="card">${App.empty('아직 기사가 없습니다', '계속을 눌러 하루만 지나도 새 기사가 올라옵니다')}</section>`;

  function front() {
    const G = G_(), P = Press.box(G), phone = App.isPhone(), l = Press.hot(G, phone ? 9 : 7), mine = Press.list(G, { mine: 1 }).filter(a => !l.slice(0, 1).includes(a)).slice(0, 5);
    App.head({ title: '핫뉴스', sub: `하드우드 뉴스 · ${U.fmtDate(G.date)}` }); Press.see(G);
    if (!l.length) return `${quiet()}<div style="margin-top:10px">${App.panel('단신', App.newsList(G.news.slice(0, 12)), { ic: 'news', r: App.more('news/brief') })}</div>`;
    return `<div class="nwg"><div class="stack"><section class="card flush">${hero(l[0])}</section>${phone ? `<section class="card tight">${rows(l.slice(1))}</section>` : `<div class="nw-g">${l.slice(1).map(tile).join('')}</div>`}</div>
      <div class="stack">${topPanel(10)}${mine.length ? App.panel('우리 팀 소식', rows(mine, { mine: 1 }), { cls: 'tight', ic: 'club', r: App.more('news/team') }) : ''}${App.panel('단신', App.newsList(G.news.slice(0, 6)), { ic: 'clock', r: App.more('news/brief') })}</div></div>`;
  }
  // 날짜별 목록
  function days(l, o) {
    const by = []; for (const a of l) { if (!by.length || by[by.length - 1][0] !== a.d) by.push([a.d, []]); by[by.length - 1][1].push(a); }
    return by.map(([d, as]) => `<h3 class="dayh">${U.fmtDate(d)}</h3>${rows(as, Object.assign({ lead: 1 }, o))}`).join('');
  }
  function all() {
    const G = G_(), f = App.ui.tabs.nwCat || 'all', l = Press.list(G, { c: f }), has = Object.keys(CAT).filter(c => c === f || Press.list(G, { c }).length);
    App.head({ title: '전체 기사', sub: `남아 있는 기사 ${Press.box(G).a.length}건 · 오래되고 덜 읽힌 기사부터 지웁니다` }); Press.see(G);
    if (!Press.box(G).a.length) return quiet();
    return `<div class="fbar">${App.seg('nwCat', [['all', '전체']].concat(has.map(c => [c, CAT[c]])), f)}</div><div class="nwg"><section class="card nw-ds">${days(l) || App.empty('이 갈래에는 아직 기사가 없습니다')}</section><div class="stack">${topPanel(10)}</div></div>`;
  }
  function team() {
    const G = G_(), t = G.teams[G.userTid], l = Press.list(G, { mine: 1 });
    App.head({ title: '우리 팀 소식', sub: `${esc(t.ko)} 기사 ${l.length}건` });
    return `<div class="nwg"><section class="card nw-ds">${days(l, { mine: 1 }) || App.empty('아직 우리 팀 기사가 없습니다', '경기를 치르면 경기 기사가 올라옵니다')}</section><div class="stack">${topPanel(10)}</div></div>`;
  }

  // ---------- 기사 읽기 ----------
  // 글 속의 선수 이름과 구단 이름에 길을 낸다
  function link(a, s) {
    let h = App.linkNames(s);
    for (const t of a.t) { const T = G_().teams[t]; if (T) h = h.replace(esc(T.ko), `<a class="lnk" href="#/team/${t}">${esc(T.ko)}</a>`); }
    return h;
  }
  function table(tb) {
    const G = G_(), num = tb.h.map((_, i) => tb.r.every(r => /^[\d.,%$+\-–MKB:\s]*$/.test(String(r[i] ?? '')))), cls = i => num[i] ? i ? 'r num' : 'num muted' : tb.r.some(r => String(r[i] ?? '').length > 15) ? 'nw-wr' : ''; // 긴 글이 든 칸은 줄을 바꾼다
    const cell = c => { const m = /^@([pt]):(\d+)$/.exec(c); if (!m) return esc(c ?? ''); if (m[1] === 'p') return App.plinkS(G.players[+m[2]], 15); const t = G.teams[+m[2]]; return t ? `<a href="#/team/${t.tid}" title="${esc(t.ko)}">${App.tchip(t)}</a>` : '-'; };
    return App.panel(esc(tb.t), `<div class="tw"><table class="t"><thead><tr>${tb.h.map((h, i) => `<th class="${num[i] && i ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${tb.r.map(r => `<tr>${r.map((c, i) => `<td class="${cls(i)}">${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, { cls: 'tight' });
  }
  function comments(a) {
    const G = G_(), c = Press.talk(G, a, 8), my = (Press.box(G).my || {})[a.i] || [], lk = App.ui.nwLk = App.ui.nwLk || {};
    const one = (x, i) => { const k = `${a.i}-${i}`, t = x.f >= 0 ? G.teams[x.f] : null, on = lk[k]; return `<div class="nw-cm">${x.id !== undefined ? `<a class="nw-u" href="#/rank/mgr/${x.f}">${esc(x.u)}</a><span class="pill gold">감독</span>` : `<b class="nw-u">${esc(x.u)}</b>`}${t ? `<span class="nw-fan">${App.tchip(t)}${x.id !== undefined ? '' : ' 팬'}</span>` : ''}<p>${esc(x.x)}</p><button class="nw-lk${on ? ' on' : ''}" data-act="nwLike" data-k="${k}" aria-pressed="${!!on}">${I('up', 'sm')}추천 <span>${(x.g + (on ? 1 : 0)).toLocaleString()}</span></button></div>`; };
    const me = x => `<div class="nw-cm mine"><b class="nw-u">${esc(Season().coachName(G))}</b><span class="pill good">나</span><span class="nw-fan">${U.fmtDateShort(x.d)}</span><p>${esc(x.x)}</p>${x.r ? `<div class="nw-re"><b>${esc(x.r[0])}</b><p>${esc(x.r[1])}</p></div>` : ''}</div>`;
    return `<h2>${I('chat')}댓글 <span class="num">${Press.count(G, a).toLocaleString()}</span><span class="r">추천 많은 순서</span></h2>
      <form class="nw-w" data-nw="${a.i}"><input type="text" maxlength="120" placeholder="댓글을 남겨 보세요" autocomplete="off" enterkeyhint="send" aria-label="댓글 쓰기"><button class="btn pri">등록</button></form>
      ${my.slice().reverse().map(me).join('')}${c.list.map(one).join('')}`;
  }
  const Season = () => HM.Season;
  function article(id) {
    const G = G_(), a = Press.find(G, id);
    if (!a) { App.head({ title: '뉴스', sub: '' }); return `<section class="card">${App.empty('보관 기간이 지난 기사입니다', '오래되고 덜 읽힌 기사부터 지웁니다')}<div class="row" style="justify-content:center"><a class="btn" href="#/news">핫뉴스 보기</a></div></section>`; }
    const l = Press.box(G).a, at = l.indexOf(a), nb = (x, ic, n) => x ? `<a class="btn sm" href="#/news/${x.i}" title="${n}">${I(ic)}<span class="hide-m">${n}</span></a>` : '', gm = a.g !== undefined && G.games[a.g], ps = a.p.map(i => G.players[i]).filter(Boolean).slice(0, 5), near = Press.near(G, a, 5);
    App.head({ title: '뉴스', sub: `${Press.by(a)} · ${U.fmtDate(a.d)}`, cur: 'news', acts: nb(l[at - 1], 'left', '다음 기사') + nb(l[at + 1], 'right', '이전 기사') });
    const acts = [gm ? `<a class="btn" href="#/game/${a.g}">${I('ball')}경기 기록 보기</a>` : '', a.c === 'move' && a.k !== 'sign' ? `<a class="btn" href="#/trade">${I('swap')}트레이드 화면</a>` : '', a.c === 'draft' ? `<a class="btn" href="#/draft">${I('cap')}드래프트 화면</a>` : '', a.c === 'post' ? `<a class="btn" href="#/standings/playoffs">${I('trophy')}대진표 보기</a>` : '', App.rankOn() ? `<button class="btn" data-act="nwShare" data-id="${a.i}">${I('chat')}채팅방에 올리기</button>` : ''].filter(Boolean);
    return `<div class="nwg art"><div class="stack"><article class="card nw-a"><div class="nw-ah">${tags(a)}${head(a.h, 1)}<span class="nw-by">${esc(Press.by(a))}<i>${U.fmtDate(a.d)}</i><i>조회 ${Press.num(Press.views(G, a))}</i></span></div>${poster(a)}
        <div class="nw-t"><p class="lead">${link(a, a.s)}</p>${a.b.map(x => `<p>${link(a, x)}</p>`).join('')}</div>${a.tb ? table(a.tb) : ''}${acts.length ? `<div class="row nw-ac">${acts.join('')}</div>` : ''}</article>
      <section class="card nw-cs" id="nwcs">${comments(a)}</section></div>
      <div class="stack">${ps.length ? App.panel('기사 속 선수', `<table class="t"><tbody>${ps.map(p => `<tr data-pid="${p.pid}"><td>${App.plinkS(p, 18)}</td><td class="small muted">${p.pos}</td><td>${p.tid >= 0 ? App.tchip(G.teams[p.tid]) : `<span class="small muted">${App.tname(p.tid)}</span>`}</td><td class="r">${App.ovr(p.ovr)}</td></tr>`).join('')}</tbody></table>`, { cls: 'tight', ic: 'person' }) : ''}
        ${near.length ? App.panel('함께 볼 기사', rows(near), { cls: 'tight', ic: 'news' }) : ''}${topPanel(8, a)}</div></div>`;
  }
  const redo = a => { const e = document.getElementById('nwcs'); if (e) e.innerHTML = comments(a); };
  A.nwLike = el => { const k = el.dataset.k, lk = App.ui.nwLk, a = Press.find(G_(), k.split('-')[0]); lk[k] = !lk[k]; if (a) redo(a); const b = document.querySelector(`#nwcs [data-k="${k}"]`); if (b) b.focus({ preventScroll: true }); };
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-nw]'); if (!f) return; e.preventDefault();
    const a = Press.find(G_(), f.dataset.nw), i = f.querySelector('input'); if (!a || !Press.write(G_(), a, i.value)) return;
    redo(a); App.dirty(); if (!App.phone()) { const n = document.querySelector('#nwcs input'); if (n) n.focus({ preventScroll: true }); }
  });
  // 랭크 모드: 기사를 채팅방에 올리면 다른 감독들이 한마디씩 한다
  A.nwShare = el => { const G = G_(), a = Press.find(G, el.dataset.id); if (!a) return; App.chatShare(a); App.toast('채팅방에 올렸습니다', 1800); };

  S.news = k => k === 'all' ? all() : k === 'team' ? team() : k === 'brief' ? App.newsBrief() : k ? article(k) : front();
  App.newsPoster = poster;

  // ---------- 다른 화면에 붙는 칸 ----------
  App.newsHome = () => {
    const G = G_(), l = Press.hot(G, App.isPhone() ? 4 : 6);
    if (!l.length) return App.panel('리그 소식', App.newsList(G.news.slice(0, 8)), { cls: 'm-news', ic: 'news', r: App.more('news/brief') });
    return App.panel('핫뉴스', `<div class="nw-hm">${hero(l[0])}<div>${rows(l.slice(1))}</div></div>`, { cls: 'm-news flush', ic: 'news', r: App.more('news', '뉴스 더 보기') });
  };
  App.newsFor = (f, n = 3, t = '관련 뉴스') => { const l = Press.list(G_(), f).slice(0, n); return l.length ? App.panel(t, rows(l), { cls: 'tight', ic: 'news' }) : ''; };
  App.newsGame = (gid, go) => { const a = Press.box(G_()).a.find(x => x.g === gid); return a ? `<div class="nw-rs nw-one">${row(a, { go, mine: 1 })}</div>` : ''; };

  // ---------- 속보 띠 ----------
  // 화면 위쪽에 잠깐 떴다가 사라진다. 누르면 기사로 간다
  let ft = null;
  const flash = () => document.getElementById('flash');
  A.nwOff = () => { const e = flash(); if (e) e.classList.remove('on'); };
  App.newsFlash = from => {
    const G = G_(); if (!G || G.settings.newsPop === false || App.modalOpen || ['live', 'title', 'news'].includes(App.route.name)) return;
    const a = Press.box(G).a.filter(x => x.i >= from && x.w >= 78 && U.dayDiff(x.d, G.date) <= 2).sort((x, y) => y.w - x.w)[0]; if (!a) return;
    let e = flash(); if (!e) { e = document.createElement('div'); e.id = 'flash'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.innerHTML = `<a href="#/news/${a.i}"><b>속보</b><span>${esc(a.h)}</span></a><button data-act="nwOff" aria-label="닫기">${I('close')}</button>`;
    requestAnimationFrame(() => e.classList.add('on')); clearTimeout(ft); ft = setTimeout(A.nwOff, 7000);
  };
  const render = App.render; App.render = (...x) => { if (flash() && (!G_() || ['news', 'title', 'live'].includes(App.route.name))) A.nwOff(); return render(...x); };
  const cont = App.cont; App.cont = async mode => { const G = G_(), n = G && Press.box(G).n, r = await cont(mode); if (G && G_() === G) App.newsFlash(n); return r; };
  App.newsSetHtml = () => `<label class="opt"><input type="checkbox" ${G_().settings.newsPop === false ? '' : 'checked'} data-change="nwPop"><span><b>속보 알림</b><span class="small muted">큰 소식이 나오면 화면 위쪽에 잠깐 띄웁니다. 뉴스 화면에서는 언제든 볼 수 있습니다.</span></span></label>`;
  A.nwPop = el => { G_().settings.newsPop = el.checked; if (!el.checked) A.nwOff(); App.toast(el.checked ? '속보를 띄웁니다' : '속보를 띄우지 않습니다'); App.autosave(); };
})();
