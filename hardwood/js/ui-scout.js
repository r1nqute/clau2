// 스카우팅: 선수 검색 · 관심 선수
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;

  App.isShort = pid => Season.shortlist(G_()).includes(pid);
  App.starBtn = p => `<button class="iconbtn sm star ${App.isShort(p.pid) ? 'on' : ''}" data-act="shortTog" data-pid="${p.pid}" aria-pressed="${App.isShort(p.pid)}" title="${App.isShort(p.pid) ? '관심 선수에서 빼기' : '관심 선수로 등록'}">${I('star')}</button>`;
  A.shortTog = el => {
    const G = G_(), list = Season.shortlist(G), pid = +el.dataset.pid, i = list.indexOf(pid);
    if (i >= 0) list.splice(i, 1); else list.push(pid);
    App.toast(i >= 0 ? '관심 선수에서 뺐습니다' : '관심 선수로 등록했습니다. 시장에 나오면 알려 드립니다', 2600);
    App.autosave(); App.rerender();
  };

  // ---------- 선수 검색 ----------
  const sc = () => App.ui.sc || (App.ui.sc = { who: 'other', view: 'ov' });
  const NUM = ['minOvr', 'minPot', 'minAge', 'maxAge', 'maxAmt', 'attrMin', 'attr2Min'];
  // 자주 찾는 조건
  const PRE = {
    now: ['즉시 전력', { minOvr: 77 }], young: ['유망주', { maxAge: 23, minPot: 80 }], three: ['3점 슈터', { attr: 'tp', attrMin: 15 }], rim: ['림 보호', { attr: 'blk', attrMin: 14, attr2: 'idef', attr2Min: 14 }],
    lock: ['외곽 수비', { attr: 'pdef', attrMin: 16 }], pg: ['볼 핸들러', { attr: 'hdl', attrMin: 15, attr2: 'pss', attr2Min: 15 }], exp: ['올해 계약 만료', { exp: '1' }], cheap: ['저평가 계약', { cheap: '1' }],
  };
  const setCond = c => { const o = sc(); App.ui.sc = Object.assign({ who: o.who, view: o.view, pos: o.pos }, c); };
  A.scPre = el => { const o = sc(); setCond(o.pre === el.dataset.k ? {} : Object.assign({ pre: el.dataset.k }, PRE[el.dataset.k][1])); App.rerender(); };
  A.scSet = el => { const o = sc(), k = el.dataset.k; o[k] = el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value; delete o.pre; App.rerender(); };
  A.scReset = () => { setCond({}); App.rerender(); };
  function found() {
    const G = G_(), o = sc(), cy = AI.capYear(G), n = k => o[k] !== undefined && o[k] !== '' ? +o[k] : null;
    const all = Object.values(G.players).filter(p => p.tid >= -1 && (o.who === 'fa' ? p.tid === -1 : o.who === 'other' ? p.tid !== G.userTid : o.who === 'team' ? p.tid >= 0 && p.tid !== G.userTid : true));
    const q = (o.q || '').trim().toLowerCase();
    return { all, list: all.filter(p => {
      if (q && !p.name.toLowerCase().includes(q)) return false;
      if (!App.posHit(p, o.pos)) return false;
      if (n('minOvr') !== null && Math.round(p.ovr) < n('minOvr')) return false;
      if (n('minPot') !== null && P.potShown(p, G) < n('minPot')) return false;
      const age = App.age(p);
      if (n('minAge') !== null && age < n('minAge')) return false;
      if (n('maxAge') !== null && age > n('maxAge')) return false;
      const pay = p.contract ? App.salOf(p) : AI.asking(G, p).amt;
      if (n('maxAmt') !== null && pay > n('maxAmt') * 1000) return false;
      if (o.exp && !(p.contract && p.contract.exp <= G.season)) return false;
      if (o.cheap && !(p.contract && F.marketValue(p, cy, P.age(p, cy)) > p.contract.amt * 1.35 && p.ovr >= 73)) return false;
      if (o.attr && n('attrMin') !== null && R.disp(p.a[o.attr]) < n('attrMin')) return false;
      if (o.attr2 && n('attr2Min') !== null && R.disp(p.a[o.attr2]) < n('attr2Min')) return false;
      return true;
    }) };
  }
  S.scout = tab => tab === 'watch' ? watch() : search();
  function search() {
    const o = sc(), { all, list } = found();
    App.head({ sub: `${all.length}명 중 <b>${list.length}명</b>`, acts: `<a class="btn sm" href="#/scout/watch">${I('star')}관심 선수 ${Season.shortlist(G_()).length}</a>` });
    const num = (k, ph, w = 62) => `<input type="number" id="sc-${k}" inputmode="numeric" placeholder="${ph}" style="width:${w}px" value="${esc(o[k] ?? '')}" data-change="scSet" data-k="${k}">`;
    const attr = (k, km) => `<span class="fld"><select id="sc-${k}" data-change="scSet" data-k="${k}" aria-label="능력치 조건"><option value="">능력치 조건</option>${R.ATTRS.map(([a, l]) => `<option value="${a}" ${o[k] === a ? 'selected' : ''}>${l}</option>`).join('')}</select>${o[k] ? num(km, '1~20', 58) + '<span class="muted">이상</span>' : ''}</span>`;
    const who = [['other', '우리 팀 밖'], ['team', '다른 구단'], ['fa', '자유계약'], ['all', '리그 전체']];
    const seg = (k, items, cur) => `<div class="seg" role="group">${items.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" data-act="scSeg" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const any = NUM.some(k => o[k]) || o.attr || o.attr2 || o.exp || o.cheap || o.q;
    return `<div class="fbar">${seg('who', who, o.who)}${seg('pos', App.POSF, o.pos || 'all')}${seg('view', App.VIEWS.filter(v => v[0] !== 'cond'), o.view)}</div>
      <section class="card finder"><div class="row"><span class="fld"><input type="search" id="sc-q" placeholder="이름" value="${esc(o.q || '')}" data-change="scSet" data-k="q" style="width:120px"></span>
        <span class="fld">능력 ${num('minOvr', '최소')}</span><span class="fld">잠재력 ${num('minPot', '최소')}</span><span class="fld">나이 ${num('minAge', '부터', 58)}~${num('maxAge', '까지', 58)}</span><span class="fld">연봉 ${num('maxAmt', '최대', 62)}<span class="muted">$M</span></span>
        ${attr('attr', 'attrMin')}${o.attr ? attr('attr2', 'attr2Min') : ''}
        <label class="fld ck"><input type="checkbox" ${o.exp ? 'checked' : ''} data-change="scSet" data-k="exp">올해 계약 만료</label>${any ? '<button class="btn sm" data-act="scReset">조건 지우기</button>' : ''}</div>
        <div class="row pres"><span class="small muted">자주 찾는 조건</span>${Object.entries(PRE).map(([k, v]) => `<button class="btn sm ${o.pre === k ? 'on' : ''}" aria-pressed="${o.pre === k}" data-act="scPre" data-k="${k}">${v[0]}</button>`).join('')}</div></section>
      <section class="card tight">${list.length ? App.rosterTable('scout-' + o.view, list, { tab: o.view, league: true, limit: 120, rowCls: p => p.tid === G_().userTid ? 'me' : App.isShort(p.pid) ? 'short' : '' }) : App.empty('조건에 맞는 선수가 없습니다', '조건을 조금 풀어 보세요')}</section>
      <p class="note" style="margin-top:10px">${list.length > 120 ? '정렬한 순서로 120명까지 보여 줍니다. ' : ''}<span class="hide-m">줄 끝의 ⌄(또는 이름 위 오른쪽 단추)를</span><span class="show-m">선수 줄을</span> 누르면 비교·관심 등록·트레이드 제안을 바로 할 수 있습니다. 시장에 새로 나오는 선수를 자동으로 살피려면 <a class="lnk" href="#/fa/alerts">영입 알림</a>을 쓰세요.</p>`;
  }
  A.scSeg = el => { sc()[el.dataset.k] = el.dataset.v; App.rerender(); };

  // ---------- 관심 선수 ----------
  function watch() {
    const G = G_(), cy = AI.capYear(G), list = Season.shortlist(G).map(id => G.players[id]).filter(p => p && p.tid !== -3);
    App.head({ sub: `${list.length}명 · 자유계약 시장에 나오면 받은 편지함으로 알려 드립니다`, acts: `<a class="btn sm" href="#/scout">${I('scout')}선수 찾기</a><a class="btn sm hide-m" href="#/fa/alerts">${I('bell')}영입 알림</a>` });
    if (!list.length) return App.panel('관심 선수', App.empty('아직 관심 선수가 없습니다', '선수 검색이나 선수 화면에서 별을 누르면 여기에 모입니다'), { ic: 'star' });
    const how = p => {
      if (p.tid === G.userTid) return '<span class="pill good">우리 선수</span>';
      if (p.tid === -1) { const a = AI.asking(G, p); return `<span class="pill good">시장에 있음</span> <span class="small">${U.money(a.amt)} × ${a.yrs}년</span>`; }
      if (p.tid === -2) return '<span class="pill">드래프트 후보</span>';
      return p.contract && p.contract.exp <= G.season ? '<span class="pill warn">올해 계약 만료</span>' : '<span class="pill">트레이드로만</span>';
    };
    const act = p => (p.tid === -1 ? `<button class="btn sm pri" data-act="negotiate" data-pid="${p.pid}">협상</button>` : p.tid >= 0 && p.tid !== G.userTid ? `<button class="btn sm" data-act="tradeWith" data-pid="${p.pid}">트레이드</button>` : '') + App.starBtn(p);
    const cols = [
      { k: 'name', label: '이름', f: p => App.plink(p) + App.flags(p), v: p => p.name }, { k: 'team', label: '소속', f: p => p.tid >= 0 ? App.tchip(G.teams[p.tid]) : `<span class="pill">${p.tid === -1 ? 'FA' : '신인'}</span>`, v: p => p.tid },
      { k: 'pos', label: '포지션', cls: 'c', v: p => R.POS.indexOf(p.pos), f: p => p.pos }, { k: 'age', label: '나이', cls: 'r', v: p => App.age(p), f: p => App.age(p) },
      { k: 'ovr', label: '능력', cls: 'c', v: p => p.ovr, f: p => App.ovr(p.ovr) + App.ovrDelta(p) }, { k: 'pot', label: '잠재력', cls: 'c', v: p => P.potShown(p, G), f: p => App.stars(P.potShown(p, G)) },
      { k: 'form', label: '최근 5경기 평점', v: p => Dyn.recentRat(G, p, 5), f: p => App.formChips(p) },
      { k: 'amt', label: '연봉', cls: 'r', v: p => App.salOf(p), f: p => App.salTxt(p) }, { k: 'exp', label: '계약 만료', cls: 'r', v: p => p.contract?.exp || 0, f: p => p.contract ? U.seasonLabel(p.contract.exp) : '-' },
      { k: 'val', label: '시장 가치', cls: 'r', v: p => F.marketValue(p, cy, P.age(p, cy)), f: p => U.money(F.marketValue(p, cy, P.age(p, cy))) },
      { k: 'how', label: '영입 방법', nosort: true, f: how }, { k: 'act', label: '', nosort: true, f: p => `<span class="acts">${act(p)}</span>` },
    ];
    // 관심 선수가 나온 최근 리그 소식
    const names = list.map(p => p.name), hits = G.news.filter(n => names.some(x => n.text.includes(x))).slice(0, 8);
    return `<section class="card tight">${App.table('short', cols, list, { sort: { k: 'ovr', dir: -1 }, stick: true })}</section>
      ${hits.length ? `<div style="margin-top:10px">${App.panel('관심 선수 소식', App.newsList(hits), { ic: 'news' })}</div>` : ''}`;
  }
  void L;
})();
