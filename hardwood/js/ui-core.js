// 화면 뼈대: 상태, 라우터, 표, 모달, 계속 단추
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, R = HM.Ratings;
  const esc = U.esc;

  const App = {
    G: null, route: { name: 'title', params: [] }, ui: { sorts: {}, tabs: {} }, screens: {}, acts: {}, afters: {},
    live: null,
  };
  HM.App = App;

  // ---------- 작은 도우미 ----------
  // 팀 바탕색 밝기에 따라 글자색을 고른다
  const lum = hex => { const h = String(hex).replace('#', ''); if (h.length < 6) return 0.3; const c = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  App.textOn = c1 => lum(c1) > 0.33 ? '#111111' : '#ffffff';
  App.tstyle = t => `--c1:${t.colors[0]};--c2:${t.colors[1]};--ct:${App.textOn(t.colors[0])}`;
  App.tchip = (t, txt) => t ? `<span class="tchip" style="${App.tstyle(t)}">${esc(txt || t.abbr)}</span>` : '';
  // 구단 이름: 폰에서는 연고지를 빼고 별칭만(셀틱스, 워리어스)
  const NICK = { 트레일블레이저스: '블레이저스', 세븐티식서스: '식서스' };
  App.tko = t => { const i = t.ko.lastIndexOf(' '), n = NICK[t.ko.slice(i + 1)]; return n ? `<span class="hide-m">${esc(t.ko)}</span><span class="show-m">${n}</span>` : i > 0 ? `<span class="hide-m">${esc(t.ko.slice(0, i + 1))}</span>${esc(t.ko.slice(i + 1))}` : esc(t.ko); };
  App.tlink = t => t ? `<a class="lnk" href="#/team/${t.tid}">${App.tko(t)}</a>` : '-';
  App.tname = tid => tid >= 0 ? App.G.teams[tid].ko : tid === -1 ? '자유계약' : tid === -2 ? '드래프트 후보' : '은퇴';
  App.plink = (p, txt) => p ? `<a class="lnk nm" data-pid="${p.pid}" href="#/player/${p.pid}">${esc(txt || p.name)}</a>` : '-';
  // 좁은 칸: 폰에서 긴 이름은 앞을 줄인다(S. Mamukelashvili)
  App.plinkS = (p, max = 14) => App.plink(p, p && App.phone() && p.name.length > max ? HM.Sim.shortName(p.name) : undefined);
  App.ovrCls = v => v >= 90 ? 'o5' : v >= 82 ? 'o4' : v >= 75 ? 'o3' : v >= 68 ? 'o2' : 'o1';
  App.ovr = v => `<span class="ovr ${App.ovrCls(v)}">${Math.round(v)}</span>`;
  // 별점: 별 다섯 개를 두 색으로 나눠 칠한다(반 별 글자가 없는 기기에서도 보이게)
  App.starBar = (n, title) => `<span class="stars" style="--p:${n * 20}%"${title !== undefined ? ` title="${title}"` : ''} role="img" aria-label="별 ${n}개">★★★★★</span>`;
  App.stars = v => App.starBar(P.stars(v), Math.round(v));
  App.age = p => P.age(p, App.G.season);
  App.injTag = p => p.injury && p.injury.days > 0 ? `<span class="pill bad" title="${esc(p.injury.type)}">부상 ${p.injury.days}일</span>` : '';
  App.moraleTag = p => {
    const m = p.morale ?? 60;
    return m >= 75 ? '<span class="pill good">사기 높음</span>' : m < 35 ? '<span class="pill bad">사기 낮음</span>' : '';
  };
  App.moraleTxt = m => m >= 80 ? '매우 좋음' : m >= 65 ? '좋음' : m >= 45 ? '보통' : m >= 30 ? '나쁨' : '매우 나쁨';
  App.phaseTxt = ph => ({ preseason: '프리시즌', regular: '정규시즌', playin: '플레이인', playoffs: '플레이오프', draft: '드래프트', resign: '재계약 기간', fa: '자유계약 시장' }[ph] || ph);
  App.recTxt = (tid, y) => { const r = L.rec(App.G, tid, y); return `${r.w}승 ${r.l}패`; };
  App.line = (p, po = 0, y) => Season.seasonLine(p, y ?? App.G.season, po);
  App.pg = (l, k, d = 1) => l && l.gp ? (l[k] / l.gp).toFixed(d) : '-';
  App.pct = (a, b) => b ? (a / b * 100).toFixed(1) : '-';

  // ---------- 테마(다크 모드) ----------
  // 휴대폰 배치를 쓰는 화면(눕힌 큰 휴대폰 포함). css/app.css의 @media와 같은 조건이어야 한다
  App.PHONE = '(max-width: 860px), (max-width: 960px) and (max-height: 480px)';
  // 글을 넣는 중인지: 화면 키보드로 높이가 바뀌어도 다시 그리지 않는다
  App.typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  App.themePref = () => { try { return localStorage.getItem('hw-theme') || 'dark'; } catch (e) { return 'dark'; } };
  App.isDark = () => { const t = App.themePref(); return t === 'dark' || (t === 'system' && !!(mq && mq.matches)); };
  App.applyTheme = () => {
    const t = App.themePref();
    if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    m.content = App.isDark() ? '#1a2129' : '#ffffff';
    document.querySelectorAll('[data-act="themeToggle"]').forEach(b => { b.innerHTML = HM.Icon(App.isDark() ? 'sun' : 'moon'); b.title = App.isDark() ? '밝은 화면으로' : '다크 모드로'; });
  };
  App.setTheme = v => { try { localStorage.setItem('hw-theme', v); } catch (e) { /* 무시 */ } App.applyTheme(); };
  App.acts.themeToggle = () => { App.setTheme(App.isDark() ? 'light' : 'dark'); App.toast(App.isDark() ? '다크 모드' : '밝은 화면'); if (App.route.name === 'settings') App.rerender(); };
  App.themeBtn = () => `<button class="iconbtn" data-act="themeToggle" title="${App.isDark() ? '밝은 화면으로' : '다크 모드로'}" aria-label="테마 바꾸기">${HM.Icon(App.isDark() ? 'sun' : 'moon')}</button>`;
  if (mq && mq.addEventListener) mq.addEventListener('change', () => App.applyTheme());

  // ---------- 정렬되는 표 ----------
  // cols: [{k, label, cls, f(row)->html, v(row)->정렬값, title}]
  App.table = (id, cols, rows, opt = {}) => {
    const st = App.ui.sorts[id] || opt.sort || null;
    // 휴대폰에서는 정렬한 칸과 꼭 봐야 할 칸(opt.phone)을 이름 바로 옆으로 옮겨 밀지 않고도 보이게 한다
    if (opt.stick && App.phone()) { const at = opt.lead || 1, rest = cols.slice(at), pri = [...new Set([st && st.k, ...(opt.phone || [])])].map(k => rest.find(c => c.k === k)).filter(Boolean); cols = [...cols.slice(0, at), ...pri, ...rest.filter(c => !pri.includes(c))]; }
    let list = rows.slice();
    if (st) {
      const c = cols.find(x => x.k === st.k);
      if (c) {
        const get = c.v || (r => r[c.k]);
        list.sort((a, b) => {
          let x = get(a), y = get(b);
          if (x === undefined || x === null || x === '-' || Number.isNaN(x)) x = st.dir > 0 ? Infinity : -Infinity;
          if (y === undefined || y === null || y === '-' || Number.isNaN(y)) y = st.dir > 0 ? Infinity : -Infinity;
          if (typeof x === 'string' || typeof y === 'string') return String(x).localeCompare(String(y), 'ko') * st.dir;
          return (x - y) * st.dir;
        });
      }
    }
    if (opt.limit) list = list.slice(0, opt.limit);
    // 긴 표는 폰에서 60줄씩: 붙여 둔 칸이 수백 줄이면 휴대폰이 버벅인다
    let rest = 0; if (opt.stick && App.phone()) { const n = 60 * (1 + (App._more[id] || 0)); if (list.length > n + 10) { rest = list.length - n; list = list.slice(0, n); } }
    const head = cols.map(c => `<th class="${c.cls || ''} ${st && st.k === c.k ? 'sorted' : ''}" ${c.nosort ? '' : `data-sort="${id}|${c.k}"`} title="${esc(c.title || '')}">${c.label}${st && st.k === c.k ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('');
    const body = list.map((r, i) => `<tr class="${opt.rowCls ? opt.rowCls(r, i) : ''}"${r.pid !== undefined && r.a ? ` data-pid="${r.pid}"` : ''}>${cols.map(c => `<td class="${c.cls || ''}">${c.f ? c.f(r, i) : esc(r[c.k] ?? '')}</td>`).join('')}</tr>`).join('');
    return `<div class="tw${opt.stick ? ' stick' : ''}"><table class="t" id="tbl-${id}"><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="${cols.length}" class="empty">없음</td></tr>`}</tbody></table></div>${rest ? `<div class="tmore"><button class="btn" data-act="tblMore" data-id="${id}">더 보기 <span class="muted">${rest}${list[0].pid !== undefined && list[0].a ? '명' : '개'} 남음</span></button></div>` : ''}`;
  };
  App._more = {}; // 표마다 더 펼친 횟수(화면을 옮기면 처음으로)
  App.acts.tblMore = el => { App._more[el.dataset.id] = (App._more[el.dataset.id] || 0) + 1; App.rerender(); };

  // ---------- 모달·알림·진행 ----------
  App.modal = (title, body, foot = '', opt = {}) => {
    const m = document.getElementById('modal');
    App.hideCard && App.hideCard();
    if (App.modalOpen) settle(); // 다른 창이 덮으면 앞서 기다리던 답은 취소로 친다
    m.innerHTML = `<div class="box ${opt.wide ? 'wide' : ''}" role="dialog" aria-modal="true" tabindex="-1"><div class="mh"><b>${title}</b><button class="x" data-act="closeModal" aria-label="닫기">${HM.Icon('close')}</button></div><div class="mb">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div>`;
    m.classList.add('on');
    App.modalOpen = true;
    HM.Charts.mount(m); App.polish(m); App.layer();
    const f = m.querySelector('.mf .btn.pri') || m.firstChild; if (f && f.focus) f.focus({ preventScroll: true });
  };
  // 창이 답 없이 닫히면(✕·바깥 누르기·Esc) 기다리던 쪽에 '취소'를 돌려준다
  function settle() {
    const c = App._confirmRes, k = App._pickRes; App._confirmRes = null; App._pickRes = null;
    if (c) c(false); if (k) k(null);
  }
  App.closeModal = () => { const m = document.getElementById('modal'); m.classList.remove('on'); m.innerHTML = ''; App.modalOpen = false; settle(); };
  App.toast = (t, ms = 2200) => {
    const el = document.getElementById('toast'); el.textContent = t; el.classList.add('on');
    clearTimeout(App._tt); App._tt = setTimeout(() => el.classList.remove('on'), ms);
  };
  App.busy = (on, text = '', frac = null) => {
    const b = document.getElementById('busy');
    if (!on) { b.classList.remove('on'); return; }
    b.innerHTML = `<div class="box"><b>${esc(text)}</b>${frac !== null ? `<div class="bar"><i style="width:${Math.round(frac * 100)}%"></i></div>` : ''}</div>`;
    b.classList.add('on');
  };
  App.confirm = (title, body, okText = '확인') => new Promise(res => {
    App.modal(title, body, `<button class="btn" data-act="confirmNo">취소</button><button class="btn pri" data-act="confirmYes">${okText}</button>`);
    App._confirmRes = res;
  });
  App.acts.confirmYes = () => { const r = App._confirmRes; App._confirmRes = null; App.closeModal(); r && r(true); };
  App.acts.confirmNo = () => App.closeModal();
  App.acts.closeModal = () => App.closeModal();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  App.sleep = sleep;

  // ---------- 틀 ---------- 메뉴·제목 막대·찾기·선수 카드는 ui-frame.js
  App.contLabel = () => {
    const G = App.G;
    if (G.fired) return '새 구단 고르기';
    if (App.live && !App.live.finished) return '생중계로';
    if (G.phase === 'draft') return '드래프트 진행';
    if (G.phase === 'resign') return 'FA 시장 열기';
    if (G.phase === 'preseason') return '개막까지';
    if (G.phase === 'fa') return '다음 날';
    const ug = Season.userGameToday(G);
    if (ug && stopForGame(G, Season.autoSet(G), 'next', ug)) return App.route.name === 'match' ? '생중계 시작' : '경기 시작';
    return '계속';
  };

  App.render = () => {
    const root = document.getElementById('root');
    const G = App.G;
    HM.Charts.reset(); App.hideCard && App.hideCard();
    if (!G || App.route.name === 'title') {
      App.clubColors(null); if (App.chatDock) App.chatDock();
      root.innerHTML = `<div id="main-title">${App.screens.title()}</div>`;
      App.afters.title && App.afters.title();
      return;
    }
    if (App.route.name === 'live' && !App.live) App.route = { name: 'home', params: [] };
    const scroll = window.scrollY, focus = App.keepScroll ? focusKey() : null;
    const fn = App.screens[App.route.name] || App.screens.home;
    App._head = {};
    let html;
    try { html = fn(...App.route.params); } catch (e) { console.error(e); html = `<div class="card"><h2>화면을 그리지 못했습니다</h2><pre class="small">${esc(e.stack || e)}</pre></div>`; }
    if (!document.getElementById('app')) root.innerHTML = App.skeleton();
    App.drawFrame();
    const main = document.getElementById('main'), restore = App.keepScroll ? App.keepPos(main) : null;
    main.className = 'r-' + App.route.name;
    main.innerHTML = html;
    const af = App.afters[App.route.name]; if (af) af(...App.route.params);
    HM.Charts.mount(main);
    if (restore) restore(); App.polish(main);
    if (App.keepScroll) window.scrollTo(0, scroll); else { window.scrollTo(0, 0); App.untuck(); }
    if (focus) { const el = document.querySelector(focus); if (el) el.focus({ preventScroll: true }); }
    App.keepScroll = false;
  };
  // 다시 그린 뒤에도 키보드 초점이 같은 단추에 남게 한다
  function focusKey() {
    const el = document.activeElement;
    if (!el || el === document.body || !el.closest('#main,#sub')) return null;
    if (el.id) return '#' + CSS.escape(el.id);
    const at = [...el.attributes].filter(x => x.name.startsWith('data-') || x.name === 'href' || x.name === 'value' && el.type === 'radio');
    return at.length ? el.tagName.toLowerCase() + at.map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('') : null;
  }
  App.rerender = () => { App.keepScroll = true; App.render(); };
  // 화면 이동: 단독 실행이면 주소의 #/화면, 다른 페이지 안(아티팩트 등)이면 페이지 안에서만 옮긴다
  let framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  App.useHash = !framed;
  function parseHash(hs) {
    const h = String(hs ?? location.hash).replace(/^#\/?/, '');
    const [name, ...params] = h.split('/');
    return { name: name || (App.G ? 'home' : 'title'), params: params.map(decodeURIComponent) };
  }
  const H = { stack: [], pos: -1, nav: false };
  function record(r) {
    const key = '#/' + [r.name, ...r.params.map(encodeURIComponent)].join('/');
    if (H.nav) { H.nav = false; if (H.stack[H.pos] === key) return; }
    if (H.stack[H.pos] === key) return;
    H.stack = H.stack.slice(0, H.pos + 1); H.stack.push(key);
    if (H.stack.length > 80) H.stack.shift();
    H.pos = H.stack.length - 1;
  }
  App.canBack = () => H.pos > 0;
  App.canFwd = () => H.pos < H.stack.length - 1;
  App.acts.histBack = () => { if (!App.canBack()) return; H.pos--; H.nav = true; App.go(H.stack[H.pos]); };
  App.acts.histFwd = () => { if (!App.canFwd()) return; H.pos++; H.nav = true; App.go(H.stack[H.pos]); };
  function routeTo(h) {
    App.route = parseHash(h); App._more = {};
    if (App.route.name !== 'title') record(App.route);
    const side = document.getElementById('side'); if (side) side.classList.remove('open');
    if (App.live && App.route.name !== 'live' && App.live.timer) App.pauseLive && App.pauseLive();
    App.render();
  }
  App.goState = h => { H.nav = false; routeTo(App.G ? h || '#/home' : '#/title'); };
  App.go = h => {
    if (!App.useHash) { routeTo(h); App.leftLayer(); try { history.pushState({ hw: h }, ''); } catch (e) { /* 막힌 틀 */ } return; }
    App.leftLayer();
    if (location.hash === h) { H.nav = false; App.render(); } else location.hash = h;
  };
  window.addEventListener('hashchange', () => { if (App.useHash) routeTo(location.hash); });
  // 페이지 안 이동: #/로 시작하는 링크를 가로챈다
  document.addEventListener('click', e => {
    if (App.useHash || e.defaultPrevented) return;
    const a = e.target.closest('a[href^="#/"]');
    if (!a || a.closest('[data-act]') && a.dataset.act) return;
    e.preventDefault();
    App.go(a.getAttribute('href'));
  }, true);

  // ---------- 이벤트 위임 ----------
  document.addEventListener('click', e => {
    const th = e.target.closest('th[data-sort]');
    if (th) {
      const [id, k] = th.dataset.sort.split('|');
      const cur = App.ui.sorts[id];
      App.ui.sorts[id] = { k, dir: cur && cur.k === k ? -cur.dir : -1 };
      if (App.phone()) App._sorted = id;
      App.rerender();
      return;
    }
    const el = e.target.closest('[data-act]');
    if (!el) {
      if (e.target.id === 'modal') App.closeModal();
      return;
    }
    const fn = App.acts[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el, e); App.dirty(); }
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-change]');
    if (el && App.acts[el.dataset.change]) { App.acts[el.dataset.change](el, e); App.dirty(); }
  });
  document.addEventListener('input', e => {
    const el = e.target.closest('[data-input]');
    if (el && App.acts[el.dataset.input]) App.acts[el.dataset.input](el, e);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && App.modalOpen) App.closeModal();
  });
  App.acts.tab = el => { App.ui.tabs[el.dataset.group] = el.dataset.tab; App.rerender(); };
  // 글을 써서 보내는 칸(채팅·댓글). 링크로 열면 틀 안이라 브라우저가 폼 제출을 막을 수 있어서, 제출이 아니라 단추의 click으로 받는다.
  // 글자판의 보내기(엔터)도 브라우저가 이 단추의 click으로 바꿔 주고, 한글을 조합하는 중의 엔터는 알아서 거른다
  App.onSend = (sel, fn) => {
    const run = (e, f) => { if (!f || e.defaultPrevented) return; e.preventDefault(); fn(f, f.querySelector('input')); };
    document.addEventListener('click', e => { const b = e.target.closest(sel + ' button'); if (b) run(e, b.form); });
    document.addEventListener('submit', e => run(e, e.target.closest(sel)));
  };

  // ---------- 저장 ----------
  // 이 기기에는 바로, 클라우드에는 1분에 한 번 모아서(앱을 내리거나 닫을 때·직접 저장할 때는 바로) 올린다
  let cloudTimer = null, lastCloud = 0, dirtyTimer = null;
  const CLOUD_EVERY = 60000;
  App.lastSave = { local: 0, localErr: '' };
  async function cloudRun() {
    clearTimeout(cloudTimer); cloudTimer = null;
    const G = App.G; if (!G || !HM.Store.cloud) return false;
    lastCloud = Date.now();
    const ok = await HM.Store.cloud.save(G);
    const st = HM.Store.cloud.status();
    if (!ok && st.state === 'error' && !App._cloudWarned) { App._cloudWarned = true; App.toast('클라우드 저장 실패: ' + st.err, 5000); }
    if (ok) App._cloudWarned = false;
    App.saveStatus();
    return ok;
  }
  App.cloudSave = now => {
    if (!App.G || !HM.Store.cloud) return Promise.resolve(false);
    if (now) return cloudRun();
    if (!cloudTimer) cloudTimer = setTimeout(cloudRun, Math.max(0, CLOUD_EVERY - (Date.now() - lastCloud)));
    return null;
  };
  // quiet: 알림 없이, cloudNow: 클라우드에도 바로(끝날 때까지 기다림)
  App.save = async (quiet, cloudNow) => {
    const G = App.G; if (!G) return false;
    let localOk = true;
    try { await HM.Store.save(G); App.lastSave = { local: Date.now(), localErr: '' }; }
    catch (e) { localOk = false; App.lastSave.localErr = e.message; }
    let cloudOk = null;
    const hasCloud = HM.Store.cloud ? await HM.Store.cloud.available() : false;
    if (hasCloud && (cloudNow || !quiet)) cloudOk = await App.cloudSave(true); else if (hasCloud) App.cloudSave(false);
    if (!localOk && !hasCloud) App.toast('저장 실패: ' + App.lastSave.localErr, 4000);
    if (!quiet) {
      const where = [localOk ? '이 기기 ✓' : '이 기기 ✗', hasCloud ? (cloudOk ? '클라우드 ✓' : '클라우드 ✗') : null].filter(Boolean).join(' · ');
      App.toast(`슬롯 ${HM.Store.slotOf(G.saveId) || '-'}에 저장했습니다 (${where})${hasCloud && !cloudOk ? ' — ' + HM.Store.cloud.status().err : ''}`, hasCloud && !cloudOk ? 5000 : 2500);
    }
    App.saveStatus();
    return localOk || !!cloudOk;
  };
  App.saveStatus = () => { if (App.route && App.route.name === 'settings' && App.afters.settings) App.afters.settings(); };
  App.autosave = () => { clearTimeout(dirtyTimer); dirtyTimer = null; if (App.G && App.G.settings.autosave !== false) App.save(true); };
  // 단추·선택으로 무언가 바꾸면 잠시 뒤 자동 저장(여러 번 눌러도 한 번)
  App.dirty = () => {
    if (!App.G || App.G.settings.autosave === false) return;
    clearTimeout(dirtyTimer);
    dirtyTimer = setTimeout(() => { dirtyTimer = null; if (App.G && !App.running) App.save(true); }, 1500);
  };
  // 앱을 내리거나 닫을 때(휴대폰은 beforeunload가 거의 안 온다)
  App.flushSave = () => { if (!App.G || App.G.settings.autosave === false) return; clearTimeout(dirtyTimer); dirtyTimer = null; HM.Store.save(App.G).catch(() => { }); App.cloudSave(true); };

  // ---------- 계속 ----------
  App.acts.contMenu = () => {
    const G = App.G; if (G.fired) return App.go('#/fired');
    const inSeason = ['regular', 'playin', 'playoffs'].includes(G.phase);
    const off = ['draft', 'resign', 'fa'].includes(G.phase);
    const opts = [];
    if (inSeason) {
      opts.push(['next', '다음 경기까지', '우리 경기 날 멈춥니다(설정에 따라)']);
      opts.push(['day', '하루', '하루만 진행합니다']);
      opts.push(['week', '1주일 건너뛰기', '우리 경기도 자동으로 치릅니다']);
      opts.push(['month', '1개월 건너뛰기', '']);
      if (G.phase === 'regular' && G.date <= G.cal.deadline) opts.push(['deadline', '트레이드 마감까지', `${U.fmtDateShort(G.cal.deadline)}까지 자동`]);
      if (G.phase === 'regular') opts.push(['season', '정규시즌 끝까지', '플레이오프 직전까지 모두 자동']);
      opts.push(['post', '시즌 끝까지', '플레이오프까지 모두 자동(드래프트 직전에서 멈춤)']);
      opts.push(['nextseason', '다음 시즌 개막까지', '플레이오프·드래프트·재계약·FA를 모두 코치에게 맡기고 건너뜁니다']);
    } else if (off) {
      if (G.phase === 'fa') { opts.push(['day', '하루', '']); opts.push(['week', '1주일', '']); }
      opts.push(['offseason', '오프시즌 건너뛰기', '남은 드래프트·재계약·FA를 코치에게 맡기고 프리시즌으로']);
      opts.push(['nextseason', '다음 시즌 개막까지', '오프시즌을 모두 건너뛰고 개막일로']);
    } else if (G.phase === 'preseason') {
      opts.push(['next', '개막까지', '']); opts.push(['day', '하루', '']);
    }
    if (!opts.length) opts.push(['next', App.contLabel(), '']);
    App.modal('진행 방식', `<div class="opts">${opts.map(o => `<button class="opt" data-act="cont" data-mode="${o[0]}"><b>${o[1]}</b>${o[2] ? `<span class="muted small">${o[2]}</span>` : ''}</button>`).join('')}</div>
      <div class="row" style="margin-top:12px"><a class="lnk small" href="#/settings/auto" data-act="closeModalGo">자동 진행(턴 끄기) 설정 ›</a></div>`);
  };
  App.acts.closeModalGo = el => { App.closeModal(); App.go(el.getAttribute('href')); };

  App.acts.cont = el => App.cont(el.dataset.mode || 'next');

  // 우리 경기 날 멈출지
  function stopForGame(G, A, mode, ug) {
    if (mode !== 'next' && mode !== 'day') return false;
    if (A.games === 'none') return false;
    if (A.games === 'playoffs' && ug.type === 'reg') return false;
    return true;
  }
  App.startUserGame = ug => {
    const A = Season.autoSet(App.G);
    if (A.gameMode === 'live' || App.route.name === 'match') return App.acts.liveGame(); // 브리핑을 보고 있으면 바로 시작
    if (A.gameMode === 'quick') return App.acts.quickGame();
    return App.preMatch(ug);
  };

  App.cont = async (mode = 'next') => {
    const G = App.G;
    App.closeModal();
    if (App.running) return;
    if (G.fired) return App.go('#/fired');
    const A = Season.autoSet(G);
    const skipOff = mode === 'offseason' || mode === 'nextseason';
    // 직접 처리하는 드래프트·재계약
    if (G.phase === 'draft' && !A.draft && !skipOff) {
      if (App.route.name !== 'draft') { App.go('#/draft'); return; }
      return App.acts.draftAuto();
    }
    if (G.phase === 'resign' && !A.resign && !skipOff) {
      const exp = L.roster(G, G.userTid).filter(p => p.contract && p.contract.exp <= G.season);
      if (exp.length) {
        const ok = await App.confirm('자유계약 시장으로', `재계약하지 않은 선수 ${exp.length}명(${exp.map(p => esc(p.name)).join(', ')})은 자유계약 선수가 됩니다. 계속할까요?`, '계속');
        if (!ok) return;
      }
      const sb = G.inbox.filter(m => m.type === 'scout').length;
      Season.endResign(G);
      App.autosave();
      const fresh = G.inbox.filter(m => m.type === 'scout').length > sb;
      if (!A.fa || (fresh && A.watchStop)) { App.go('#/fa'); if (fresh) App.scoutModal(); return; }
    }
    App.running = true;
    const startPhase = G.phase, startSeason = G.season;
    const noGameStops = A.games === 'none' || (A.games === 'playoffs' && G.phase === 'regular');
    const limit = { day: 1, week: 7, month: 30 }[mode] || (mode === 'next' && noGameStops && G.phase === 'regular' ? 7 : 9999);
    const autoUser = A.fa || skipOff;
    const autoRoster = A.preseason || skipOff || A.games === 'none';
    let days = 0, lastYield = Date.now();
    let w = 0, l = 0;
    const offersBefore = G.inbox.filter(m => m.type === 'offer' && !m.done).length;
    const scoutBefore = G.inbox.filter(m => m.type === 'scout').length;
    const scoutNew = () => G.inbox.filter(m => m.type === 'scout').length > scoutBefore;
    const countGame = () => {
      const g = G.lastUserGame && G.schedule.find(x => x.gid === G.lastUserGame);
      if (g && g.played && g !== countGame.last) { countGame.last = g; const home = g.h === G.userTid; if ((home ? g.hs : g.as) > (home ? g.as : g.hs)) w++; else l++; }
    };
    let stopReason = null;
    try {
      while (true) {
        if (G.fired) break;
        // 코치에게 맡긴 단계는 그 자리에서 처리
        if (G.phase === 'draft') {
          if (A.draft || skipOff) { Season.autoDraftAll(G); continue; }
          break;
        }
        if (G.phase === 'resign') {
          if (A.resign || skipOff) { Season.autoResignUser(G); Season.endResign(G); continue; }
          break;
        }
        const ug = Season.userGameToday(G);
        if (ug && stopForGame(G, A, mode, ug)) { stopReason = { game: ug }; break; }
        const r = Season.day(G, null, { autoUser, autoRoster });
        countGame();
        if (r === 'roster') { stopReason = 'roster'; break; }
        if (r === 'wait') break;
        days++;
        if (r === 'phase') {
          const ph = G.phase;
          let keep = false;
          if (mode === 'post') keep = ph === 'playin' || ph === 'playoffs';
          else if (mode === 'offseason') keep = ph !== 'preseason' || A.preseason;
          else if (mode === 'nextseason') keep = ph !== 'regular';
          else if (mode === 'next') keep = (ph === 'fa' && A.fa) || (ph === 'preseason' && A.preseason) || (ph === 'draft' && A.draft) || (ph === 'resign' && A.resign);
          if (mode === 'offseason' && ph === 'regular') keep = false;
          if (!keep) break;
        }
        if (A.watchStop && scoutNew()) { stopReason = 'scout'; break; }
        if (mode === 'deadline' && G.date > G.cal.deadline) break;
        if (mode === 'next' && G.phase === 'fa' && !A.fa && days >= 1) break;
        if (days >= limit) break;
        if ((mode === 'next' || mode === 'day') && G.inbox.filter(m => m.type === 'offer' && !m.done).length > offersBefore) break;
        if (Date.now() - lastYield > 120) {
          const frac = limit < 9999 ? Math.min(1, days / limit) : null;
          App.busy(true, `${U.fmtDate(G.date)} · ${App.phaseTxt(G.phase)} 진행 중…`, frac);
          await sleep(0);
          lastYield = Date.now();
        }
      }
    } catch (e) { console.error(e); App.toast('오류: ' + e.message, 5000); }
    App.running = false;
    App.busy(false);
    App.autosave();
    if (G.fired) return App.go('#/fired');
    if (stopReason === 'roster') {
      App.modal('로스터 초과', `개막을 앞두고 로스터가 ${L.roster(G, G.userTid).length}명입니다. 15명 이하로 줄여야 정규시즌을 시작할 수 있습니다.<br><br>선수단 화면에서 선수를 방출하거나 트레이드하세요. (설정에서 <b>프리시즌 건너뛰기</b>를 켜면 코치진이 알아서 정리합니다.)`, '<button class="btn pri" data-act="goSquad">선수단으로</button>');
      App.rerender();
      return;
    }
    if (w + l > 1) App.toast(`${days}일 진행 · 우리 팀 ${w}승 ${l}패`, 3000);
    if (stopReason === 'scout' || (A.watchStop && scoutNew() && !stopReason)) { App.rerender(); return App.scoutModal(); }
    if (stopReason && stopReason.game) { App.render(); return App.startUserGame(stopReason.game); }
    if (G.phase === 'draft' && startPhase !== 'draft') return App.go('#/draft');
    if (G.phase === 'resign' && startPhase !== 'resign') return App.go('#/finance');
    if (G.phase === 'fa' && startPhase !== 'fa') return App.go('#/fa');
    if (G.phase !== startPhase && (G.phase === 'playoffs' || G.phase === 'playin')) return App.go('#/standings/playoffs');
    if (G.season !== startSeason && (G.phase === 'preseason' || G.phase === 'regular')) return App.go('#/inbox');
    App.rerender();
  };
  App.acts.goSquad = () => { App.closeModal(); App.go('#/squad'); };
  // 관심 FA 알림 창
  App.scoutModal = () => {
    const G = App.G;
    const m = G.inbox.find(x => x.type === 'scout');
    if (!m) return;
    m.read = true;
    App.modal('관심 FA가 시장에 나왔습니다', `<div class="mbody">${m.body}</div>`,
      `<button class="btn" data-act="cont" data-mode="next">계속 진행</button><button class="btn pri" data-act="scoutGo" data-id="${m.id}">자유계약 화면에서 보기</button>`);
  };

  // 받은 편지함 읽지 않은 중요 메시지
  App.markRead = id => { const m = App.G.inbox.find(x => x.id === id); if (m) m.read = true; };
})();
