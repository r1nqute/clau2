// 감독 채팅: 전체 채팅방과 1:1 쪽지. 컴퓨터에서는 오른쪽 아래 창, 폰에서는 한 화면
// 화면을 보고 있는 동안에는 감독들이 알아서 말을 주고받는다(다른 창을 보거나 날짜가 넘어가는 동안에는 쉰다)
(function () {
  const HM = globalThis.HM, U = HM.U, L = HM.L, App = HM.App, AI = HM.AI, Talk = HM.Talk, Rank = HM.Rank, I = HM.Icon, Season = HM.Season;
  const S = App.screens, A = App.acts, esc = U.esc, R_ = () => Talk.store(App.G);
  const on = App.rankOn = () => !!(App.G && App.G.mode === 'rank' && App.G.rank);
  const keep = v => { try { if (v === undefined) return localStorage.getItem('hw-chat'); localStorage.setItem('hw-chat', v); } catch (e) { /* 막힌 저장소 */ } return null; };
  const C = App.chat = { open: null, k: 'room', q: [], typing: {}, t: null, dm: 0 };

  // ---------- 누구 ----------
  const who = id => { const G = App.G, R = R_(); if (!id) return { id: 0, nick: R.me.nick, tid: G.userTid, lv: -1, tag: '' }; const w = (R.who || {})[id] || ['나간 감독', 0, '', 'nice']; return { id, nick: w[0], lv: w[1], tag: w[2], tid: Talk.tidOf(G, id) }; };
  App.mgrWho = who;
  const face = w => w.tid >= 0 ? App.tchip(App.G.teams[w.tid]) : '<span class="tchip gone">-</span>';
  const pro = w => w.lv === 3 && R_().set.lv !== 0 ? '<i class="pro">PRO</i>' : '';
  App.nickHtml = w => `<span class="nk">${w.tag ? `<span class="tg">${esc(w.tag)}</span> ` : ''}${esc(w.nick)}</span>${pro(w)}`;
  const hm = h => `${String(Math.floor(h / 60)).padStart(2, '0')}:${String(h % 60).padStart(2, '0')}`;
  const day = d => U.fmtDate(d).replace(/^\d+년 /, '');
  const unDm = () => Talk.unread(App.G).dm;
  // 쪽지는 수로, 채팅방의 새 글은 점으로 알린다
  App.chatBadge = () => { const u = Talk.unread(App.G); return `<span class="badge${u.dm ? '' : ' dot'}" data-chatn ${u.dm || u.room ? '' : 'hidden'}>${u.dm ? u.dm > 99 ? '99+' : u.dm : ''}</span>`; };

  // ---------- 글 한 줄 ----------
  // 거래 카드: o.a가 상대, o.b가 우리(받는 것은 ap·ak·ac)
  function card(m, id) {
    const G = App.G, o = m.o, pl = ids => ids.map(x => G.players[x]).filter(Boolean).map(p => `<li>${App.ovr(p.ovr)}<span>${App.plink(p, p.name.length > 14 ? HM.Sim.shortName(p.name) : undefined)}<i>${p.pos} · ${App.age(p)}세${p.contract ? ' · ' + U.money(p.contract.amt) : ''}</i></span></li>`).join(''), pk = ids => ids.map(x => G.picks.find(k => k.id === x)).filter(Boolean).map(k => `<li>${I('cap')}<span>${App.pickName(k)}<i>${App.pickProj(k)}</i></span></li>`).join(''), cash = v => v ? `<li>${I('coin')}<span>현금 ${U.money(v)}</span></li>` : '';
    const side = (t, ps, ks, c) => `<div><b>${t}</b><ul>${pl(ps) + pk(ks) + cash(c) || '<li><i></i><span class="muted">없음</span></li>'}</ul></div>`;
    let judge = ''; if (!m.done && !(App.offerProblem(o) || {}).gone) { const v = AI.tradeDelta(G, o, G.userTid), d = v.gets - v.gives; judge = `<p class="small muted">수석 코치: ${d > 1.2 ? '우리에게 이득입니다.' : d > -0.8 ? '주고받는 것이 비슷합니다.' : '우리가 손해로 보입니다.'}</p>`; }
    return `<div class="cm-o">${side('받는 것', o.ap, o.ak, o.ac)}${side('주는 것', o.bp, o.bk, o.bc)}${judge}${m.done ? `<p class="small done">${esc(m.done)}</p>` : `<div class="row"><button class="btn sm pri" data-act="chatOk" data-id="${id}" data-i="${m.i}">수락</button><button class="btn sm" data-act="chatNo" data-id="${id}" data-i="${m.i}">거절</button>${(m.up || 0) < 2 ? `<button class="btn sm" data-act="chatMore" data-id="${id}" data-i="${m.i}">더 요구</button>` : ''}<button class="btn sm" data-act="chatEdit" data-id="${id}" data-i="${m.i}">고쳐서 제안</button></div>`}</div>`;
  }
  // 기사 카드
  const clip = m => m.n ? `<a class="cm-nw" href="#/news/${m.n[0]}">${I('news')}<span><i>하드우드 뉴스</i>${esc(m.n[1])}</span></a>` : '';
  function row(m, prev, k) {
    const room = k === 'room', f = room ? m.f : m.m ? 0 : +k, pf = prev ? room ? prev.f : prev.m ? 0 : +k : null;
    const sep = !prev || prev.d !== m.d ? `<div class="cm-d"><span>${day(m.d)}</span></div>` : '', same = !sep && pf === f && m.h - prev.h < 12 && !prev.o && !prev.n;
    if (f === -1) return `${sep}<div class="cm sys"><span>${esc(m.x)}</span>${m.to ? ` <button class="lnk" data-act="chatTo" data-id="${m.to}">쪽지 보기</button>` : ''}</div>`;
    if (!f) return `${sep}<div class="cm me${same ? ' same' : ''}"><time>${hm(m.h)}</time><div><p>${esc(m.x)}</p>${clip(m)}</div></div>`;
    const w = who(f);
    return `${sep}<div class="cm${same ? ' same' : ''}">${same ? '<span></span>' : `<button class="cm-a" data-act="chatWho" data-id="${f}" aria-label="${esc(w.nick)} 정보">${face(w)}</button>`}<div>${same ? '' : `<div class="cm-n"><button data-act="chatWho" data-id="${f}">${App.nickHtml(w)}</button><time>${hm(m.h)}</time></div>`}<p>${esc(m.x)}</p>${clip(m)}${m.o ? card(m, k) : ''}</div></div>`;
  }

  // ---------- 그리기 ----------
  // 새 글만 아래에 덧붙인다. 위쪽을 읽고 있으면 자리를 지키고 단추로 알린다
  const atEnd = (el, d) => el.scrollHeight - el.scrollTop - el.clientHeight < d;
  const grow = window.ResizeObserver ? new ResizeObserver(es => { for (const { target: el } of es) if (el._end) el.scrollTop = el.scrollHeight; }) : null; // 글자판·아래 메뉴 때문에 높이가 바뀌어도 맨 아래를 보고 있었으면 그대로
  function paint(el, whole) {
    const R = R_(), k = el.dataset.k, list = k === 'room' ? R.chat : R.dm[k] || [], done = list.filter(m => m.done).length, first = whole || el._i === undefined || el._d !== done, near = whole || el._i === undefined || atEnd(el, 90), y = el.scrollTop;
    if (el._i === undefined && grow) grow.observe(el); el._d = done; // 앞에 온 거래 카드가 닫혔으면 처음부터 다시 그린다
    const old = el.querySelector('.cm-t'); if (old) old.remove();
    if (first) { el.innerHTML = list.length ? '' : `<div class="empty small">${k === 'room' ? '아직 조용합니다' : gone(k) ? '나눈 말이 없습니다' : '아직 나눈 말이 없습니다. 인사를 건네거나, 선수 이름이나 포지션을 대고 거래를 물어보세요'}</div>`; el._i = 0; }
    const from = list.findIndex(m => m.i > el._i);
    if (from >= 0) {
      const em = el.querySelector(':scope > .empty'); if (em) em.remove();
      el.insertAdjacentHTML('beforeend', list.slice(from).map((m, j) => row(m, list[from + j - 1], k)).join('')); el._i = list[list.length - 1].i;
      while (el.childElementCount > 300) el.firstElementChild.remove();
    }
    const t = C.typing[k]; if (t) el.insertAdjacentHTML('beforeend', `<div class="cm-t">${esc(who(t).nick)}<span><i></i><i></i><i></i></span></div>`);
    const more = el.parentNode.querySelector('.cl-new'); if (near) el.scrollTop = el.scrollHeight; else if (first) el.scrollTop = y; el._end = near;
    if (more) more.hidden = near || from < 0 && more.hidden;
    if (near && !document.hidden) { if (k === 'room') R.un.room = 0; else delete R.un[k]; }
  }
  document.addEventListener('scroll', e => { const el = e.target; if (!el.classList || !el.classList.contains('cl')) return; el._end = atEnd(el, 40); if (el._end) { const b = el.parentNode.querySelector('.cl-new'); if (b && !b.hidden) { b.hidden = true; refresh(); } } }, { passive: true, capture: true });
  A.chatDown = el => { const c = el.parentNode.querySelector('.cl'); c.scrollTop = c.scrollHeight; el.hidden = true; refresh(); };
  const logs = () => [...document.querySelectorAll('.cl')].filter(e => e.offsetParent !== null);
  const roomSeen = () => logs().some(e => e.dataset.k === 'room');
  const SAYS = { room: ['ㅎㅇ', 'ㅅㄱㅅㄱ', 'ㅋㅋㅋㅋ', '팁 좀 주세요', '다들 저녁 드셨어요?'], dm: ['안녕하세요', '좋은 경기였습니다', '제 약점 좀 알려 주세요', '이번엔 제가 이깁니다', '혹시 AI인가요?'] };
  const gone = k => k !== 'room' && k !== 'dm' && !Talk.byId(App.G, +k); // 방을 떠난 감독
  const view = k => `<div class="cv"><div class="cw"><div class="cl" data-k="${k}" role="log" aria-live="off" tabindex="0"></div><button class="cl-new" data-act="chatDown" hidden>새 글 ${I('down', 'sm')}</button></div>
    ${gone(k) ? '<p class="cc-x">방을 떠난 감독에게는 쪽지를 보낼 수 없습니다.</p></div>' : say(k)}`;
  const say = k => `
    <div class="cc-q">${k === 'room' ? `<button class="t" data-act="chatPick" data-w="sell" data-k="room">${I('swap', 'sm')}선수 내놓기</button>` : `<button class="t" data-act="chatPick" data-w="ask" data-k="${k}">${I('swap', 'sm')}선수 달라고 하기</button><button class="t" data-act="chatPick" data-w="give" data-k="${k}">내 선수 내밀기</button>`}${SAYS[k === 'room' ? 'room' : 'dm'].map(x => `<button data-act="chatSay" data-k="${k}" data-x="${x}">${x}</button>`).join('')}</div>
    <form class="cc-f" data-chat="${k}"><input type="text" maxlength="120" placeholder="${k === 'room' ? '말하기 (예: 슈터 구해요)' : '쪽지 쓰기 (예: 센터 구해요)'}" autocomplete="off" enterkeyhint="send" aria-label="${k === 'room' ? '모두에게 말하기' : '쪽지 쓰기'}"><button class="btn pri">보내기</button></form></div>`;
  // 쪽지 목록: 최근에 말한 순서, 그 아래에 아직 말하지 않은 감독
  function threads(cur) {
    const G = App.G, R = R_(), ids = Object.keys(R.dm).filter(id => R.dm[id].length).sort((a, b) => R.dm[b][R.dm[b].length - 1].i - R.dm[a][R.dm[a].length - 1].i), rest = Object.values(R.mgrs).filter(m => !(R.dm[m.id] || []).length).sort((a, b) => b.rp - a.rp);
    const one = (id, txt, at, un) => { const w = who(+id), m = Talk.byId(G, +id); return `<a class="ct-r${String(cur) === String(id) ? ' on' : ''}${un ? ' un' : ''}" href="#/chat/${id}" data-act="chatTo" data-id="${id}">${face(w)}<span class="ct-b"><b>${App.nickHtml(w)}${m && Talk.online(G, m) ? '<em class="onl" title="접속 중"></em>' : ''}</b><span>${esc(txt)}</span></span><span class="ct-e"><time>${at}</time>${un ? `<span class="badge">${un}</span>` : ''}</span></a>`; };
    return `<div class="ct">${ids.map(id => { const m = R.dm[id][R.dm[id].length - 1]; return one(id, (m.m ? '나: ' : '') + m.x + (m.o ? ' [거래 제안]' : ''), m.d === G.date ? hm(m.h) : U.fmtDateShort(m.d), R.un[id]); }).join('')}${rest.length ? `<h3>${ids.length ? '아직 말하지 않은 감독' : '감독을 골라 말을 걸어 보세요'}</h3>${rest.map(m => one(m.id, `${G.teams[Talk.tidOf(G, m.id)].ko} · ${Rank.tier(m.rp).txt}`, '', 0)).join('')}` : ''}</div>`;
  }
  const dmHead = (id, back) => { const G = App.G, w = who(+id), m = Talk.byId(G, +id); return `<div class="dm-h">${back ? `<button class="iconbtn sm" data-act="chatTab" data-k="dm" aria-label="쪽지 목록">${I('left')}</button>` : ''}${face(w)}<span class="ct-b"><b>${App.nickHtml(w)}</b><span>${m ? `${Rank.tier(m.rp).txt} ${m.rp}점 · ${m.vs ? `나와 ${m.vs[0]}승 ${m.vs[1]}패` : '아직 맞붙지 않음'}` : '이 방을 떠났습니다'}</span></span><button class="iconbtn sm" data-act="chatWho" data-id="${id}" aria-label="감독 정보" title="감독 정보">${I('person')}</button></div>`; };

  // ---------- 컴퓨터: 오른쪽 아래 창 ----------
  function dock() {
    let d = document.getElementById('dock'); const G = App.G, show = on() && !['title', 'chat', 'live'].includes(App.route.name) && !App.phone() && !G.fired;
    document.body.classList.toggle('hasdock', show); document.body.classList.toggle('chatpg', on() && App.route.name === 'chat');
    if (!show) { if (d) { d.hidden = true; d._k = null; } return; }
    if (C.open === null) { const v = keep(); C.open = v ? v === 'open' : innerWidth >= 1500; }
    if (!d) { d = document.createElement('aside'); d.id = 'dock'; d.setAttribute('aria-label', '감독 채팅'); document.body.appendChild(d); }
    d.hidden = false; d.className = C.open ? 'open' : 'min';
    const k = `${G.saveId}|${C.open}|${C.k}`; if (d._k === k) return refresh(); d._k = k;
    d.innerHTML = C.open ? `<div class="dk-h">${I('chat')}<div class="seg" role="group"><button class="${C.k === 'room' ? 'on' : ''}" aria-pressed="${C.k === 'room'}" data-act="chatTab" data-k="room">전체</button><button class="${C.k !== 'room' ? 'on' : ''}" aria-pressed="${C.k !== 'room'}" data-act="chatTab" data-k="dm">쪽지 <span data-dmn></span></button></div><span class="small muted" data-onl></span><span class="sp"></span><button class="iconbtn sm" data-act="chatSet" aria-label="채팅 설정" title="채팅 설정">${I('gear')}</button><a class="iconbtn sm" href="#/chat${C.k === 'room' ? '' : '/' + C.k}" aria-label="크게 보기" title="크게 보기">${I('expand')}</a><button class="iconbtn sm" data-act="chatTog" aria-label="접기" title="접기">${I('down')}</button></div>
      ${C.k === 'dm' ? '<div class="ct-w" data-ct></div>' : `${C.k === 'room' ? '' : dmHead(C.k, true)}${view(C.k)}`}` : `<button class="dk-bar" data-act="chatTog" aria-label="감독 채팅 열기">${I('chat')}<span class="dk-l"></span>${App.chatBadge()}${I('up', 'sm')}</button>`;
    refresh();
  }
  App.chatDock = dock;
  // 떠 있는 채팅 화면을 모두 지금 상태로 맞춘다
  function refresh(whole) {
    if (!on()) return; const G = App.G, R = R_(), me = R.me;
    for (const el of logs()) paint(el, whole);
    for (const el of document.querySelectorAll('[data-ct]')) { const h = threads(el.dataset.cur); if (el._h !== h) { el._h = h; const y = el.scrollTop; el.innerHTML = h; el.scrollTop = y; } }
    const n = unDm(); document.querySelectorAll('[data-dmn]').forEach(e => { e.textContent = n || ''; });
    document.querySelectorAll('[data-onl]').forEach(e => { e.textContent = `접속 ${Object.values(R.mgrs).filter(m => Talk.online(G, m)).length + 1}명`; });
    document.querySelectorAll('[data-chatn]').forEach(e => { e.outerHTML = App.chatBadge(); });
    const l = document.querySelector('.dk-l'), m = l && R.chat[R.chat.length - 1]; if (m) l.innerHTML = m.f === -1 ? esc(m.x) : `<b>${esc(m.f ? who(m.f).nick : me.nick)}</b> ${esc(m.x)}`;
  }
  App.chatRefresh = refresh;
  const frame = App.drawFrame; App.drawFrame = () => { frame(); dock(); ping(); };
  // 새 쪽지가 왔으면 한 줄로 알린다(쪽지를 보고 있을 때와 다른 알림이 떠 있을 때는 빼고)
  function ping() {
    if (!on()) return; const R = R_(), x = R.lastDm, was = C.dm; C.dm = x ? x[1] : 0; if (!x || C.G !== App.G) { C.G = App.G; return; }
    if (x[1] <= was || !R.un[x[0]] || R.set.ping === 0 || App.route.name === 'chat' || App.route.name === 'live' || document.getElementById('toast').classList.contains('on')) return;
    const m = (R.dm[x[0]] || []).slice(-1)[0]; if (m) App.toast(`${who(x[0]).nick}: ${m.x}`, 2800);
  }
  A.chatTog = () => { C.open = !C.open; keep(C.open ? 'open' : 'min'); if (C.open && C.k !== 'room' && C.k !== 'dm' && !Talk.byId(App.G, +C.k)) C.k = 'room'; dock(); if (C.open) pump(1500); };
  A.chatTab = el => { C.k = el.dataset.k; if (App.route.name === 'chat') return App.go(C.k === 'room' ? '#/chat' : '#/chat/' + C.k); dock(); if (C.k === 'room') pump(1500); };
  // 어디서든 그 감독과의 쪽지를 연다
  App.openDm = id => { App.closeModal(); C.k = String(id); if (App.phone() || App.route.name === 'chat') return App.go('#/chat/' + id); C.open = true; keep('open'); dock(); const i = document.querySelector('#dock .cc-f input'); if (i) i.focus({ preventScroll: true }); };
  A.chatTo = el => App.openDm(+el.dataset.id);

  // ---------- 한 화면 ----------
  S.chat = id => {
    const G = App.G; if (!on()) return App.empty('AI 랭크 모드에서 쓰는 화면입니다');
    const phone = App.phone(), R = R_(), k = !id ? 'room' : id === 'dm' ? 'dm' : String(+id), w = k !== 'room' && k !== 'dm' ? who(+k) : null, n = unDm(); C.k = k;
    App.head({ title: '감독 채팅', short: w ? w.nick : '채팅', sub: `접속 중인 감독 ${Object.values(R.mgrs).filter(m => Talk.online(G, m)).length + 1}명`, tabs: [['chat', '전체 채팅'], ['chat/dm', '쪽지', n]], cur: k === 'room' ? 'chat' : 'chat/dm', acts: `<button class="btn sm" data-act="chatSet">${I('gear')}설정</button>` });
    const list = '<div class="ct-w" data-ct data-cur="' + k + '"></div>', body = w ? dmHead(k, phone) + view(k) : view('room');
    if (phone) return k === 'dm' ? `<section class="card cpg">${list}</section>` : `<section class="card cpg">${body}</section>`;
    return `<div class="cgrid"><section class="card cpg"><a class="ct-r all${k === 'room' ? ' on' : ''}" href="#/chat">${I('users')}<span class="ct-b"><b>전체 채팅</b><span>${Object.keys(R.mgrs).length + 1}명이 있는 방</span></span></a>${list}</section><section class="card cpg">${k === 'dm' ? App.empty('왼쪽에서 감독을 고르세요', '트레이드를 물어보거나 안부를 나눌 수 있습니다') : body}</section></div>`;
  };
  App.afters.chat = id => { refresh(); if (!id) pump(1200); };
  // 폰 글자판이 올라오면 남은 높이에 맞춘다
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (App.route.name !== 'chat' || !App.phone() || window.visualViewport.scale > 1.01) return; document.documentElement.style.setProperty('--vvh', Math.round(window.visualViewport.height) + 'px'); window.scrollTo(0, 0); for (const el of logs()) el.scrollTop = el.scrollHeight; });

  // ---------- 저절로 오가는 말 ----------
  const pace = m => ({ cool: 0.7, calc: 0.9, uncle: 1.35, newb: 1.1, chung: 1.2 }[m.tone] || 1), wait = (m, x) => U.clamp(450 + x.length * 46, 650, 2900) * pace(m);
  const pump = ms => { clearTimeout(C.t); C.t = setTimeout(step, ms); };
  const gap = () => (roomSeen() ? 7000 + Math.random() * 12000 : 50000 + Math.random() * 50000) * [1, 1.7, 1, 0.55][R_().set.talk];
  function step() {
    const G = App.G; if (!on() || App.running || document.hidden || App.route.name === 'title') return pump(3000);
    const R = R_(); if (C.q.length && C.q[0].G !== G) { C.q = []; C.typing = {}; }
    if (!C.q.length) {
      if (!R.set.talk || G.fired) return pump(9000);
      let c = null; try { c = Talk.chatter(G); } catch (e) { console.error(e); }
      if (!c || !c.length) return pump(20000); C.q = c.map(([m, x]) => ({ G, m, x }));
    }
    const it = C.q[0];
    if (!it.typed) { it.typed = 1; C.typing.room = it.m.id; refresh(); return pump(wait(it.m, it.x)); }
    delete C.typing.room; C.q.shift(); Talk.post(G, it.m, it.x, { live: 1, force: it.re });
    if (it.card) { for (const r of it.card) Talk.dm(G, it.m, r.x, r.o ? { o: r.o, up: r.up } : {}); Talk.post(G, null, `${Talk.full(it.m)} 님이 쪽지를 보냈습니다.`, { to: it.m.id, live: 1, quiet: 1 }); App.dirty(); }
    refresh(); pump(C.q.length ? 500 + Math.random() * 1500 : gap());
  }
  pump(4000);

  // ---------- 내가 보내기 ----------
  async function answer(m, fn) { // 쪽지의 답: 잠깐 읽고, 쓰는 시간을 두고 보낸다
    const G = App.G, k = String(m.id), here = () => App.G === G && on();
    await App.sleep(350 + Math.random() * 800); if (!here()) return;
    let list = []; try { list = fn(); } catch (e) { console.error(e); }
    for (const r of list) {
      if (!r.x) continue; C.typing[k] = m.id; refresh(); await App.sleep(wait(m, r.x)); if (!here()) return;
      delete C.typing[k]; Talk.dm(G, m, r.x, r.o ? { o: r.o, up: r.up } : {}); refresh();
      if (G.rank.un[k]) App.toast(`${m.nick}: ${r.x}`, 2800); await App.sleep(220);
    }
    App.dirty();
  }
  function send(k, text, fn) {
    text = String(text).trim().slice(0, 160); if (!text || !on()) return; const G = App.G, R = R_();
    if (k === 'room') {
      Talk.post(G, R.me, text, { live: 1 }); refresh();
      setTimeout(() => { if (App.G !== G) return; let l = []; try { l = Talk.roomReply(G, text); } catch (e) { console.error(e); } C.q = l.filter(x => x[1]).map(([m, x, c]) => ({ G, m, x, card: c, re: 1 })); delete C.typing.room; pump(C.q.length ? 300 : gap()); }, 400 + Math.random() * 600);
    } else {
      const m = Talk.byId(G, +k), tid = Talk.tidOf(G, +k); if (!m || tid < 0) return App.toast('이미 방을 떠난 감독입니다');
      Talk.dm(G, m, text, { m: 1 }); refresh(); answer(m, fn || (() => Talk.reply(G, tid, text)));
    }
    for (const el of logs()) if (el.dataset.k === String(k)) el.scrollTop = el.scrollHeight;
    App.dirty();
  }
  App.chatSend = send;
  // 기사 화면에서 채팅방에 올리기
  App.chatShare = a => { if (!on()) return; const G = App.G; Talk.post(G, R_().me, '이 기사 보셨나요?', { live: 1, n: [a.i, a.h] }); C.q = Talk.share(G, a).filter(x => x[1]).map(([m, x]) => ({ G, m, x, re: 1 })); delete C.typing.room; refresh(); pump(900); App.dirty(); };
  App.onSend('form[data-chat]', (f, i) => { send(f.dataset.chat, i.value); i.value = ''; });
  // 보내기를 눌러도 글자판이 닫히지 않게: 입력 칸이 초점을 잃으면 아래 막대가 나타나며 단추가 밀려 누름이 빗나간다
  const STAY = '.cc-f button, .nw-w button, .cc-q button[data-act="chatSay"]', PRESS = 'button, a, [data-act]', writing = () => { const a = document.activeElement; return App.route.name === 'chat' && a && a.closest && a.closest('.cc-f') ? a : null; };
  document.addEventListener('mousedown', e => { const t = e.target; if (t.closest && (t.closest(STAY) || writing() && t.closest(PRESS))) e.preventDefault(); });
  // 글 쓰는 중에 다른 단추를 누르면 그 일을 먼저 하고 글자판을 닫는다(먼저 닫으면 화면이 밀려 엉뚱한 곳이 눌린다)
  document.addEventListener('click', e => { const a = writing(); if (a && e.target !== a && e.target.closest && e.target.closest(PRESS) && !e.target.closest(STAY)) a.blur(); });
  A.chatSay = el => send(el.dataset.k, el.dataset.x);
  // 선수를 골라 달라고 하거나 내밀기
  A.chatPick = el => {
    const G = App.G, { w, k } = el.dataset, tid = w === 'ask' ? Talk.tidOf(G, +k) : G.userTid; if (tid < 0) return App.toast('이미 방을 떠난 감독입니다');
    const ps = L.roster(G, tid).sort((a, b) => b.ovr - a.ovr), ks = w === 'ask' ? AI.livePicks(G, tid).filter(x => x.round === 1).sort((a, b) => a.season - b.season).slice(0, 4) : [], at = `data-act="chatPickGo" data-w="${w}" data-k="${k}"`;
    App.modal(w === 'ask' ? `${esc(who(+k).nick)} 감독의 선수` : '내 선수', `${Talk.open(G) ? '' : '<p class="note">지금은 트레이드 기간이 아닙니다. 물어볼 수는 있지만 거래는 시즌이 끝난 뒤에 됩니다.</p>'}<div class="opts cpk">${ps.map(p => `<button class="opt" ${at} data-pid="${p.pid}">${App.ovr(p.ovr)}<b>${esc(p.name)}</b><span class="small muted">${p.pos} · ${App.age(p)}세 · ${p.contract ? U.money(p.contract.amt) : '-'}</span></button>`).join('')}${ks.map(x => `<button class="opt" ${at} data-pk="${x.id}">${I('cap')}<b>${App.pickName(x)}</b></button>`).join('')}</div>`);
  };
  A.chatPickGo = el => {
    const G = App.G, { w, k } = el.dataset, p = el.dataset.pid ? G.players[+el.dataset.pid] : null, pk = el.dataset.pk ? G.picks.find(x => String(x.id) === el.dataset.pk) : null; App.closeModal(); if (!p && !pk) return;
    if (w === 'sell') return send('room', `${p.name} 선수 관심 있으신 분 계신가요?`);
    const tid = Talk.tidOf(G, +k);
    if (w === 'ask') send(k, p ? `${p.name} 선수 혹시 주실 수 있나요?` : `${App.pickName(pk).replace(/<[^>]+>/g, '')} 지명권은 어떠세요?`, () => Talk.askFor(G, tid, p, pk)); else send(k, `${p.name} 선수는 어떠세요?`, () => Talk.giveFor(G, tid, p));
  };

  // ---------- 거래 카드 ----------
  const find = el => { const R = R_(), m = (R.dm[el.dataset.id] || []).find(x => x.i === +el.dataset.i); return m && !m.done ? m : null; };
  // 편지함의 제안과 쪽지의 카드는 같은 것이다: 한쪽에서 답하면 다른 쪽도 닫는다
  App.chatDone = (mid, txt) => { if (!on()) return; const R = R_(); for (const id in R.dm) for (const m of R.dm[id]) if (m.mid === mid && m.o) m.done = txt; refresh(true); };
  const close = (m, txt) => { m.done = txt; const x = m.mid && App.G.inbox.find(y => y.id === m.mid); if (x && !x.done) x.done = txt; };
  A.chatOk = async el => {
    const G = App.G, m = find(el); if (!m) return; const o = m.o, mgr = Talk.byId(G, +el.dataset.id);
    let no = App.offerProblem(o); if (!no && !m.mid && m.d !== G.date && !AI.aiAccepts(G, o, o.a).ok) no = { gone: '그사이 상대의 마음이 바뀌어 없던 일이 되었습니다.' };
    if (!mgr) no = { gone: '상대 감독이 방을 떠나 없던 일이 되었습니다.' };
    if (no) { if (no.gone) { close(m, no.gone); refresh(true); } else App.toast(no.why, 4000); return; }
    const ok = await App.confirm('이 조건으로 트레이드할까요?', `${o.ap.map(id => esc(G.players[id].name)).concat(o.ak.map(id => App.pickName(G.picks.find(k => k.id === id)))).join(', ') || '없음'} 을(를) 받고<br>${o.bp.map(id => esc(G.players[id].name)).concat(o.bk.map(id => App.pickName(G.picks.find(k => k.id === id)))).join(', ') || '없음'} 을(를) 보냅니다.`, '트레이드');
    if (!ok || App.G !== G || m.done) return;
    close(m, '트레이드가 성사되었습니다.'); Season.userTrade(G, o); App.toast('트레이드 성사!'); App.autosave(); App.rerender(); refresh(true);
  };
  const MORE = ['조금만 더 얹어 주세요', '지명권 하나 더 주시면 생각해 볼게요', '조건이 조금 아쉬운데 더 안 될까요?'];
  A.chatMore = el => { const m = find(el), G = App.G, id = el.dataset.id, tid = Talk.tidOf(G, +id), t = MORE[Math.floor(Math.random() * MORE.length)]; if (m) send(id, t, () => Talk.haggle(G, tid, m) || Talk.reply(G, tid, '안녕하세요')); };
  A.chatNo = el => { const m = find(el); if (!m) return; close(m, '거절했습니다.'); Talk.answered(App.G, m.o, false); refresh(true); };
  A.chatEdit = el => { const m = find(el); if (m) App.offerEdit(m.o); };

  // ---------- 감독 정보 창 · 설정 ----------
  A.chatWho = el => { const G = App.G, id = +el.dataset.id, w = who(id), m = Talk.byId(G, id); if (!m || w.tid < 0) return App.toast('이미 방을 떠난 감독입니다'); App.modal(App.nickHtml(w), App.mgrCard(w.tid), `<a class="btn" href="#/rank/mgr/${w.tid}" data-act="closeModalGo">자세히</a><button class="btn pri" data-act="chatTo" data-id="${id}">쪽지 쓰기</button>`); };
  const TALKS = [[0, '끄기'], [1, '적게'], [2, '보통'], [3, '많이']];
  App.chatSetHtml = () => { const s = R_().set; return `<div class="cset"><div><b>감독들의 잡담</b><div class="seg" role="group">${TALKS.map(([v, l]) => `<button class="${s.talk === v ? 'on' : ''}" aria-pressed="${s.talk === v}" data-act="chatAmt" data-v="${v}">${l}</button>`).join('')}</div></div>
    <label class="row"><input type="checkbox" data-change="chatOpt" data-k="ping" ${s.ping !== 0 ? 'checked' : ''}> 쪽지가 오면 화면 아래에 알리기</label>
    <label class="row"><input type="checkbox" data-change="chatOpt" data-k="lv" ${s.lv !== 0 ? 'checked' : ''}> 상대 감독의 수준(하·중·상·프로) 보여 주기</label>
    <p class="small muted">채팅방의 감독은 모두 AI입니다. 말투는 사람마다 다르고, 실제 경기와 순위, 트레이드를 보고 말합니다.</p></div>`; };
  A.chatSet = () => App.modal('채팅 설정', App.chatSetHtml(), '<button class="btn pri" data-act="closeModal">닫기</button>');
  A.chatAmt = el => { R_().set.talk = +el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); pump(3000); App.autosave(); };
  A.chatOpt = el => { R_().set[el.dataset.k] = el.checked ? 1 : 0; App.autosave(); if (!App.modalOpen) App.rerender(); else refresh(true); };
})();
