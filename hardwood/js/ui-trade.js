// 트레이드: 협상 테이블 · 여러 구단에 제안 돌리기 · 지명권 · 성사된 트레이드
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, R = HM.Ratings, App = HM.App, I = HM.Icon, Adv = HM.Adv;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;

  const blank = partner => ({ partner, mine: [], theirs: [], myPicks: [], theirPicks: [], myCash: 0, theirCash: 0 });
  function tstate() {
    const G = G_();
    if (!App.ui.trade || App.ui.trade.partner === G.userTid || !G.teams[App.ui.trade.partner]) App.ui.trade = blank(G.teams.find(t => t.tid !== G.userTid).tid);
    return (App.ui.trade = Object.assign(blank(App.ui.trade.partner), App.ui.trade));
  }
  // 이미 팀을 떠난 선수와 쓴 지명권은 뺀다
  function clean() {
    const G = G_(), st = tstate(), has = tid => { const s = new Set(AI.livePicks(G, tid).map(k => k.id)); return id => s.has(id); };
    st.mine = st.mine.filter(id => G.players[id]?.tid === G.userTid); st.theirs = st.theirs.filter(id => G.players[id]?.tid === st.partner);
    st.myPicks = st.myPicks.filter(has(G.userTid)); st.theirPicks = st.theirPicks.filter(has(st.partner));
    st.myCash = Math.min(st.myCash || 0, cashTop(true)); st.theirCash = Math.min(st.theirCash || 0, cashTop(false));
    return st;
  }
  // 이 상대와 주고받을 수 있는 현금: 보내는 쪽 한도와 받는 쪽 한도 가운데 작은 쪽
  const cashTop = mine => { const me = G_().userTid, them = App.ui.trade.partner; return mine ? Math.min(App.cashMax(me, true), App.cashMax(them, false)) : Math.min(App.cashMax(them, true), App.cashMax(me, false)); };
  const offerFrom = st => ({ a: G_().userTid, b: st.partner, ap: st.mine.slice(), bp: st.theirs.slice(), ak: st.myPicks.slice(), bk: st.theirPicks.slice(), ac: st.myCash || 0, bc: st.theirCash || 0 });
  const pickOf = id => G_().picks.find(k => k.id === id);
  // 지명권 이름과 예상 순위
  App.pickName = k => `${k.season} ${k.round}라운드${k.slot ? ` ${k.slot}순위` : ''}${k.orig !== k.tid ? ` (${esc(G_().teams[k.orig].abbr)})` : ''}`;
  const pickProj = k => { const n = Math.round(AI.projectedPick(G_(), k)); return k.slot ? `${k.slot}순위 확정` : `예상 ${n}순위`; };
  App.pickProj = pickProj;
  // 거래 상대를 부르는 말: 랭크 모드에서는 그 구단을 맡은 감독의 이름
  App.dealer = tid => { const G = G_(), m = HM.Rank.mgr(G, tid); return m && m.lv !== undefined ? `${HM.Talk.full(m)} (${G.teams[tid].abbr})` : `${G.teams[tid].ko} 단장`; };
  const DIR = { contend: ['우승 도전', 'warn'], mid: ['중위권', ''], rebuild: ['리빌딩', 'info'] };
  const dirPill = t => `<span class="pill ${DIR[t.strategy][1]}">${DIR[t.strategy][0]}</span>`;
  // 트레이드를 할 수 있는 때인가 + 안내
  function windowTxt() {
    const G = G_();
    if (!App.tradeAllowed()) return '마감이 지났습니다 · 플레이오프가 끝난 뒤 다시 열립니다';
    if (G.phase === 'regular') { const d = U.dayDiff(G.date, G.cal.deadline); return d === 0 ? '<b class="warntx">오늘 마감</b>' : `마감 ${U.fmtDateShort(G.cal.deadline)} · ${d}일 남음`; }
    return '지금은 제한 없이 트레이드할 수 있습니다';
  }

  // ---------- 협상 테이블 ----------
  S.trade = tab => tab === 'picks' ? picks() : tab === 'log' ? log() : table();
  function table() {
    const G = G_(), st = clean(), me = G.teams[G.userTid], them = G.teams[st.partner], allowed = App.tradeAllowed(), cy = AI.capYear(G);
    const o = offerFrom(st), any = o.ap.length + o.bp.length + o.ak.length + o.bk.length + (o.ac || o.bc ? 1 : 0), fin = [F.side(G, me.tid, cy), F.side(G, them.tid, cy)];
    App.head({ sub: windowTxt(), acts: `<button class="btn sm" data-act="tradeReset" ${any ? '' : 'disabled'}>비우기</button>` });
    const ps = App.ui.tabs.tradeSide || 'b';
    // 한 팀의 자산 표
    const side = (t, sel, selK, key, keyK) => {
      const list = App.ranked(G, t.tid), ks = AI.livePicks(G, t.tid).sort((a, b) => a.season - b.season || a.round - b.round || AI.projectedPick(G, a) - AI.projectedPick(G, b));
      const r = L.rec(G, t.tid), d = Adv.diagnose(G, t.tid), fx = fin[key === 'mine' ? 0 : 1], tpe = Math.max(0, ...fx.tpe.map(e => e.a)), room = fx.cap - fx.pay, mx = (fx.mx || [])[(fx.mx || []).length - 1];
      return `<section class="card tight tside ${key === 'mine' ? 'a' : 'b'} ${ps === (key === 'mine' ? 'a' : 'b') ? 'cur' : ''}"><h2 style="${App.tstyle(t)}">${App.tchip(t)} ${esc(t.ko)}<span class="r">${r.w}-${r.l} · ${list.length}명</span></h2>
        <div class="tneed">${key === 'theirs' ? dirPill(t) : ''} <span class="small muted">필요한 곳</span> ${d.weak.slice(0, 3).map(x => `<span class="pill bad">${esc(x.label)}</span>`).join(' ') || '<span class="small">두루 고릅니다</span>'}</div>
        <div class="tneed small"><span class="muted">연봉</span> <b class="num">${App.moneyL(fx.pay)}</b> ${App.zonePill(cy, fx.pay)}${room > 0 && F.hasCap(cy) ? ` <span class="muted">캡 여유</span> <b class="num goodtx">${U.money(room)}</b>` : ''}${tpe ? ` <span class="muted" title="보내는 연봉 없이도 이 금액까지 선수 한 명을 받을 수 있습니다">트레이드 예외</span> <b class="num">${U.money(tpe)}</b>` : ''}${room <= 0 && mx && mx.a >= 1000 ? ` <span class="muted" title="보내는 연봉 없이도 이 금액까지, 남은 계약 ${mx.n}년 안쪽의 선수를 받을 수 있습니다${mx.k === 'room' ? '' : '. 쓰면 이번 시즌은 1차 에이프런을 넘을 수 없습니다'}">${esc(mx.name)}</span> <b class="num">${U.money(mx.a)}</b>` : ''}${fx.hard ? ' <span class="pill bad">하드캡</span>' : ''}</div>
        <div class="tw"><table class="t pickt"><thead><tr><th></th><th>선수</th><th class="c">위치</th><th class="r">나이</th><th class="c">능력</th><th class="c hide-w">잠재</th><th class="r">연봉</th><th class="r">만료</th></tr></thead><tbody>
        ${list.map(p => `<tr data-pid="${p.pid}" class="${sel.includes(p.pid) ? 'sel' : ''}"><td><input type="checkbox" id="t-${key}-${p.pid}" aria-label="${esc(p.name)}" data-change="tradeTog" data-key="${key}" data-id="${p.pid}" ${sel.includes(p.pid) ? 'checked' : ''}></td><td class="tnm">${App.plink(p)}${App.injFlag(p)}</td><td class="c">${p.pos}</td><td class="r">${App.age(p)}</td><td class="c">${App.ovr(p.ovr)}</td><td class="c num muted hide-w">${Math.round(P.potShown(p, G))}</td><td class="r">${App.salTxt(p)}</td><td class="r ${p.contract && p.contract.exp <= G.season ? 'warntx' : 'muted'}" title="${esc(App.contractTxt(p))}">${p.contract ? `'${String(p.contract.exp).slice(2)}` : '-'}</td></tr>`).join('')}</tbody></table></div>
        <div class="tpk"><h3>지명권</h3><div class="row">${ks.map(k => `<label class="pickc ${selK.includes(k.id) ? 'on' : ''}"><input type="checkbox" data-change="tradeTog" data-key="${keyK}" data-id="${k.id}" ${selK.includes(k.id) ? 'checked' : ''}><b>${k.season} ${k.round}R</b><span>${k.orig !== k.tid ? esc(G.teams[k.orig].abbr) + ' · ' : ''}${pickProj(k).replace('예상 ', '~')}</span></label>`).join('') || '<span class="muted small">지명권 없음</span>'}</div></div></section>`;
    };
    // 가운데: 주고받는 것과 판단
    const sal = ids => ids.reduce((s, id) => s + App.salOf(G.players[id], cy), 0);
    // 현금 얹기
    const cashRow = (k, mine) => { const max = cashTop(mine), min = F.cashMin(cy), v = st[k], st5 = Math.max(5, Math.round(F.cashLimit(cy) / 85 / 5) * 5); return max >= Math.max(min, st5) ? `<div class="cashr"><label for="c-${k}">${I('coin', 'sm')}현금</label><input type="range" id="c-${k}" min="0" max="${Math.floor(max / st5) * st5}" step="${st5}" value="${v}" data-key="${k}" data-input="tradeCash" data-change="tradeCashSet"><b class="num" id="v-${k}">${v ? U.money(v) : '없음'}</b></div>` : `<div class="cashr off">${I('coin', 'sm')}<span>현금: ${mine ? '더 보낼 수 있는 돈이 없습니다' : '상대가 더 보낼 수 없습니다'}</span></div>`; };
    const items = (ids, ks, key, keyK) => ids.map(id => G.players[id]).map(p => `<div class="deal-i"><span>${App.plink(p)} <span class="small muted">${p.pos} · ${App.age(p)}세 · ${App.salTxt(p)}</span></span>${App.ovr(p.ovr)}<button class="rowmenu" data-act="tradeDrop" data-key="${key}" data-id="${p.pid}" aria-label="빼기">${I('close', 'sm')}</button></div>`).join('')
      + ks.map(pickOf).filter(Boolean).map(k => `<div class="deal-i"><span><b>${App.pickName(k)}</b> <span class="small muted">${pickProj(k)}</span></span><button class="rowmenu" data-act="tradeDrop" data-key="${keyK}" data-id="${k.id}" aria-label="빼기">${I('close', 'sm')}</button></div>`).join('') || '<div class="faint small" style="padding:6px 0">표에서 골라 넣으세요</div>';
    let bar = '', verdict = '<p class="small muted" style="margin:0">주고받을 선수나 지명권을 고르면 상대의 반응과 규정 확인이 여기에 나옵니다.</p>', ready = false;
    if (any) {
      const iss = AI.tradeIssues(G, o), errs = iss.map(e => e.msg), d = AI.tradeDelta(G, o, st.partner), need = d.gives * AI.needK(G, st.partner, me.tid) + 0.15, ratio = need > 0 ? Math.min(1.3, d.gets / need) : 1;
      const u = AI.tradeDelta(G, o, G.userTid), ug = u.gets - u.gives;
      ready = !errs.length;
      const mood = ratio >= 1 ? ['good', '받아들일 만한 조건입니다'] : ratio >= 0.85 ? ['warn', '조금만 더 얹으면 됩니다'] : ratio >= 0.5 ? ['bad', '한참 모자랍니다'] : ['bad', '관심을 보이지 않습니다'];
      const cnt = (p, k, c) => `${p.length ? `${p.length}명` : ''}${k.length ? `${p.length ? '+' : ''}지명권 ${k.length}` : ''}${c ? `${p.length + k.length ? '+' : ''}현금` : ''}` || '없음';
      bar = `<div class="dealbar show-m"><span><b>보냄 ${cnt(o.ap, o.ak, o.ac)} · 받음 ${cnt(o.bp, o.bk, o.bc)}</b><span class="small ${errs.length ? 'badtx' : `${mood[0]}tx`}">${errs.length ? esc(errs[0]) : mood[1]}</span></span><button class="btn sm pri" data-act="dealUp">협상 테이블</button></div>`;
      const before = [L.strength(G, me.tid), L.strength(G, them.tid)], mv = [...o.ap.map(id => [G.players[id], them.tid]), ...o.bp.map(id => [G.players[id], me.tid])], old = mv.map(x => x[0].tid);
      mv.forEach(([p, tid]) => { p.tid = tid; });
      const after = [L.strength(G, me.tid), L.strength(G, them.tid)];
      mv.forEach(([p], i) => { p.tid = old[i]; });
      const n = t => L.roster(G, t.tid).length;
      const chg = (a, b) => { const v = b - a; return `${a.toFixed(1)} → <b class="${v > 0.05 ? 'goodtx' : v < -0.05 ? 'badtx' : ''}">${b.toFixed(1)}</b>`; };
      verdict = `<h3>${esc(App.dealer(them.tid))}의 반응</h3><div class="bar big"><i style="width:${Math.round(Math.min(1, ratio) * 100)}%;background:var(--${mood[0]})"></i></div><p class="${mood[0]}tx" style="margin:5px 0 10px"><b>${mood[1]}</b></p>
        ${errs.length ? errs.map(e => `<div class="chk no">${I('close', 'sm')}${esc(e)}</div>`).join('') : `<div class="chk ok">${I('check', 'sm')}연봉·현금·로스터 규정을 모두 지킵니다</div>`}${iss.some(e => e.tid === me.tid && (e.code === 'bud' || e.code === 'cash')) ? '<p class="small" style="margin:5px 0 0"><a class="lnk" href="#/finance/money">이사회에 예산을 더 요청하거나 옮기기 ›</a></p>' : ''}
        <table class="t dealt" style="margin-top:8px"><thead><tr><th></th><th class="r">${esc(me.abbr)}</th><th class="r">${esc(them.abbr)}</th></tr></thead><tbody>
          <tr><td class="muted">전력</td><td class="r">${chg(before[0], after[0])}</td><td class="r">${chg(before[1], after[1])}</td></tr>
          ${App.dealMoney(o)}
          <tr><td class="muted">인원</td><td class="r">${n(me) - o.ap.length + o.bp.length}명</td><td class="r">${n(them) - o.bp.length + o.ap.length}명</td></tr></tbody></table>
        <p class="small muted" style="margin:8px 0 0">${I('report', 'sm')} 수석 코치: ${ug > 1.2 ? '우리에게 이득입니다. 상대가 받는다면 바로 하시죠.' : ug > -0.8 ? '주고받는 값어치가 비슷합니다.' : '값어치로만 보면 우리가 손해입니다. 꼭 필요한 선수인지 살펴보세요.'}</p>`;
    }
    const onlyMine = (o.ap.length + o.ak.length) && !(o.bp.length + o.bk.length);
    const mid = `<section class="card deal"><h2>${I('swap')}협상 테이블</h2>
      <h3>보내는 것 <span class="muted">${U.money(sal(o.ap))}</span></h3>${items(o.ap, o.ak, 'mine', 'myPicks')}${cashRow('myCash', true)}
      <h3 style="margin-top:10px">받는 것 <span class="muted">${U.money(sal(o.bp))}</span></h3>${items(o.bp, o.bk, 'theirs', 'theirPicks')}${cashRow('theirCash', false)}
      <hr>${verdict}
      <div class="dealb">${onlyMine ? `<button class="btn pri" data-act="shopOpen">${I('search')}여러 구단에 제안 돌리기</button>` : `<button class="btn pri" data-act="tradePropose" ${allowed && any && ready ? '' : 'disabled'}>제안하기</button>`}<button class="btn" data-act="tradeBalance" ${allowed && any ? '' : 'disabled'}>무엇을 원하는지 묻기</button></div></section>`;
    return `${allowed ? '' : `<div class="note warn" style="margin-bottom:10px">${I('warn', 'sm')} 트레이드 마감이 지났거나 포스트시즌 중입니다. 플레이오프가 끝나면(드래프트부터) 다시 할 수 있습니다. 미리 조건을 맞춰 볼 수는 있습니다.</div>`}
      <div class="fbar"><label>상대 구단 <select data-change="tradePartner">${G.teams.filter(t => t.tid !== G.userTid).sort((a, b) => a.ko.localeCompare(b.ko, 'ko')).map(t => `<option value="${t.tid}" ${t.tid === st.partner ? 'selected' : ''}>${esc(t.ko)} (${L.rec(G, t.tid).w}-${L.rec(G, t.tid).l})</option>`).join('')}</select></label>${dirPill(them)}<a class="lnk small" href="#/team/${them.tid}">구단 정보 ›</a>${App.rankOn() ? `<span class="small">감독 ${App.nickLink(them.tid)}</span>` : ''}
        <span class="show-m">${App.seg('tradeSide', [['a', '우리 자산'], ['b', '상대 자산']], ps)}</span></div>
      <div class="tradeg">${side(me, st.mine, st.myPicks, 'mine', 'myPicks')}${mid}${side(them, st.theirs, st.theirPicks, 'theirs', 'theirPicks')}</div>
      <p class="note" style="margin-top:10px">${F.hasCap(cy) ? `캡을 넘는 팀은 ${F.matchTxt(cy, false).replace(/ 받을 수 있습니다$/, '')}만 받을 수 있습니다. 캡 여유나 트레이드 예외${cy >= 2025 ? ', 남은 미드레벨 예외' : ''}가 있으면 연봉을 맞추지 않아도 됩니다.` : F.matchTxt(cy) + '.'} 로스터는 15명을 넘을 수 없습니다. <a class="lnk" href="#/finance/rules">재정 규정 ›</a><br> 리빌딩 팀은 젊은 선수와 지명권을, 우승 도전 팀은 지금 잘하는 선수를 더 높게 칩니다. 우리 선수만 골라 <b>여러 구단에 제안 돌리기</b>를 누르면 어느 구단이 무엇을 내놓을지 한꺼번에 볼 수 있습니다.</p>${bar}`;
  }
  // 협상 테이블이 화면에 보이는 동안에는 아래 요약을 숨긴다
  const bars = App.afters.trade;
  App.afters.trade = (...a) => {
    if (bars) bars(...a);
    const d = document.querySelector('.tradeg .deal'), b = document.querySelector('.dealbar'); if (!d || !b || !globalThis.IntersectionObserver) return;
    const io = new IntersectionObserver(es => { if (!b.isConnected) { io.disconnect(); return; } b.classList.toggle('off', es[es.length - 1].intersectionRatio > 0.25); }, { threshold: [0, 0.25, 0.5] });
    io.observe(d);
  };
  A.dealUp = () => { const d = document.querySelector('.deal'); if (d) d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
  A.tradePartner = el => { const st = tstate(); App.ui.trade = Object.assign(blank(+el.value), { mine: st.mine, myPicks: st.myPicks }); App.rerender(); };
  A.tradeTog = el => {
    const st = tstate(), key = el.dataset.key, id = key.endsWith('Picks') ? el.dataset.id : +el.dataset.id;
    if (el.checked) { if (!st[key].includes(id)) st[key].push(id); } else st[key] = st[key].filter(x => x !== id);
    App.rerender();
  };
  // 현금: 미는 동안은 숫자만 바꾸고, 놓으면 규정과 반응을 다시 계산한다
  const snap = v => { const m = F.cashMin(AI.capYear(G_())); return v > 0 && v < m ? (v < m / 2 ? 0 : m) : v; };
  A.tradeCash = el => { const b = document.getElementById('v-' + el.dataset.key), v = snap(+el.value); if (b) b.textContent = v ? U.money(v) : '없음'; };
  A.tradeCashSet = el => { tstate()[el.dataset.key] = snap(+el.value); App.rerender(); };
  A.tradeDrop = el => { const st = tstate(), key = el.dataset.key; st[key] = st[key].filter(x => String(x) !== el.dataset.id); App.rerender(); };
  A.tradeReset = () => { App.ui.trade = blank(tstate().partner); App.rerender(); };
  A.tradePropose = () => {
    const G = G_(), st = clean(), o = offerFrom(st), t = G.teams[st.partner];
    if (!App.tradeAllowed()) { App.toast('지금은 트레이드할 수 없습니다'); return; }
    const r = AI.aiAccepts(G, o, st.partner);
    if (!r.ok) { App.modal('제안을 거절했습니다', `<p><b>${esc(App.dealer(t.tid))}</b><br>${esc(App.rankOn() ? HM.Talk.line('no', HM.Rank.mgr(G, t.tid), HM.Talk.ctx(G, HM.Rank.mgr(G, t.tid), {})) : r.why)}${App.rankOn() ? `<br><span class="small muted">${esc(r.why)}</span>` : ''}</p>`, '<button class="btn" data-act="closeModal">닫기</button><button class="btn pri" data-act="tradeBalance">무엇을 원하는지 묻기</button>'); return; }
    const txt = Season.tradeText(G, o);
    Season.userTrade(G, o);
    Season.msg(G, `트레이드 성사: ${t.ko}`, txt, { type: 'offer', done: '성사된 트레이드입니다.' });
    App.ui.trade = blank(st.partner);
    App.closeModal();
    App.modal('트레이드 성사', `${sumHtml(o)}<p class="small muted" style="margin:12px 0 0">떠난 선수의 선발 자리와 출전 시간은 비워 두었습니다. 직접 짠 로테이션을 쓴다면 전술 화면에서 확인하세요.</p>`, '<a class="btn" href="#/tactics">전술 보기</a><button class="btn pri" data-act="closeModal">확인</button>');
    App.autosave(); App.rerender();
  };
  A.tradeBalance = () => {
    const G = G_(), st = clean(), o = offerFrom(st);
    App.closeModal();
    const n = AI.balance(G, o, st.partner);
    if (!n) { App.toast('상대가 맞출 수 있는 조합을 찾지 못했습니다', 3000); return; }
    App.ui.trade = { partner: st.partner, mine: n.ap, theirs: n.bp, myPicks: n.ak, theirPicks: n.bk, myCash: n.ac || 0, theirCash: n.bc || 0 };
    App.toast('상대가 원하는 조건으로 채웠습니다. 확인한 뒤 제안하세요', 3000);
    App.rerender();
  };
  // 주고받는 것 요약(창에서 쓴다)
  function sumHtml(o, at, pk) {
    const G = G_();
    const row = (tid, ids, ks, cash) => `<div><h3>${App.tchip(G.teams[tid])} 받는 것</h3>${assetList(ids, ks, at, pk, cash)}</div>`;
    return `<div class="grid g2">${row(o.a, o.bp, o.bk, o.bc)}${row(o.b, o.ap, o.ak, o.ac)}</div>`;
  }
  // 옛 기록이면 그때의 능력(at)과 지명권 이름(pk)으로 보인다
  function assetList(ids, ks, at, pk, cash, sal) {
    const G = G_();
    const kn = id => { const k = pickOf(id), z = pk && pk[id] || (k ? [k.season, k.round, k.orig] : null); return z ? `${z[0]} ${z[1]}라운드 지명권${G.teams[z[2]] ? ` <span class="muted small">(${esc(G.teams[z[2]].abbr)})</span>` : ''}` : `${id.split('-')[0]} ${id.split('-')[1]}라운드 지명권`; };
    const out = ids.map(id => G.players[id]).filter(Boolean).map(p => `<li>${App.plink(p)} ${App.ovr(at && at[p.pid] || p.ovr)}${sal && sal[p.pid] ? ` <span class="muted small num">${U.money(sal[p.pid])}</span>` : ''}</li>`).concat(ks.map(id => `<li>${kn(id)}</li>`), cash ? [`<li>현금 ${U.money(cash)}</li>`] : []);
    return out.length ? `<ul class="assets">${out.join('')}</ul>` : '<span class="faint">없음</span>';
  }

  // ---------- 여러 구단에 제안 돌리기 ----------
  const WANTS = [['best', '가장 좋은 조건'], ['now', '즉시 전력'], ['young', '유망주'], ['picks', '지명권'], ['save', '연봉 줄이기']];
  A.shopOpen = () => { App.ui.tabs.shop = App.ui.tabs.shop || 'best'; shopShow(); };
  A.shopWant = el => { App.ui.tabs.shop = el.dataset.k; shopShow(); };
  function shopShow() {
    const G = G_(), st = clean(), want = App.ui.tabs.shop, list = HM.Deals.shop(G, st.mine, st.myPicks, want).slice(0, 10);
    App._shop = list;
    const give = st.mine.map(id => esc(G.players[id].name)).concat(st.myPicks.map(id => App.pickName(pickOf(id)))).join(', ');
    const chg = x => `<span class="${x.save > 0 ? 'goodtx' : x.save < 0 ? 'badtx' : ''}">${x.save === 0 ? '-' : `${x.save > 0 ? '-' : '+'}${U.money(Math.abs(x.save))}`}</span>`, mind = x => x.gain > 0.4 ? '<span class="pill good">이득</span>' : x.gain > -0.6 ? '<span class="pill">비슷함</span>' : '<span class="pill warn">조금 손해</span>';
    const body = `<p class="small muted" style="margin:0 0 8px">보내는 것: <b>${give}</b></p><div class="fbar"><div class="seg" role="group">${WANTS.map(([k, l]) => `<button class="${want === k ? 'on' : ''}" aria-pressed="${want === k}" data-act="shopWant" data-k="${k}">${l}</button>`).join('')}</div></div>
      ${list.length ? `<div class="tw"><table class="t"><thead><tr><th>구단</th><th>내놓는 것</th><th class="r hide-m">연봉 변화</th><th class="c hide-m">코치 의견</th><th></th></tr></thead><tbody>${list.map((x, i) => `<tr><td>${App.tchip(x.t)} <span class="hide-m">${esc(x.t.ko)}</span><div class="small muted">${DIR[x.t.strategy][0]}</div></td><td class="two">${assetList(x.o.bp, x.o.bk)}<div class="show-m small" style="margin-top:3px">${mind(x)} <span class="muted">연봉</span> ${chg(x)}</div></td><td class="r num hide-m">${chg(x)}</td><td class="c hide-m">${mind(x)}</td><td class="r"><button class="btn sm pri" data-act="shopTake" data-i="${i}">협상하기</button></td></tr>`).join('')}</tbody></table></div>` : App.empty('관심을 보이는 구단이 없습니다', '다른 자산을 더하거나 원하는 것을 바꿔 보세요')}`;
    App.modal('여러 구단에 제안 돌리기', body, '<button class="btn" data-act="closeModal">닫기</button>', { wide: true });
  }
  A.shopTake = el => {
    const x = App._shop && App._shop[+el.dataset.i]; if (!x) return;
    App.ui.trade = { partner: x.t.tid, mine: x.o.ap, theirs: x.o.bp, myPicks: x.o.ak, theirPicks: x.o.bk, myCash: x.o.ac || 0, theirCash: x.o.bc || 0 };
    App.closeModal(); App.toast('조건을 협상 테이블에 올렸습니다. 확인한 뒤 제안하세요', 3000);
    if (App.path() === 'trade') App.rerender(); else App.go('#/trade');
  };

  // ---------- 지명권 ----------
  function picks() {
    const G = G_(), me = G.userTid, live = G.picks.filter(k => k.season >= G.season && !k.used && !k.bonus), rd = +(App.ui.tabs.pickRd || 1);
    const mine = live.filter(k => k.tid === me).sort((a, b) => a.season - b.season || a.round - b.round), gone = live.filter(k => k.orig === me && k.tid !== me).sort((a, b) => a.season - b.season || a.round - b.round);
    const r1 = mine.filter(k => k.round === 1);
    App.head({ sub: `1라운드 ${r1.length}장 · 2라운드 ${mine.length - r1.length}장 보유` });
    const vmax = Math.max(1, ...live.filter(k => k.tid === me).map(k => AI.pickValue(G, k, me)));
    const val = k => `<div class="bar pkv"><i style="width:${Math.round(AI.pickValue(G, k, me) / vmax * 100)}%"></i></div>`;
    const tbl = `<div class="tw"><table class="t"><thead><tr><th>지명권</th><th class="hide-m">원 소속</th><th class="r">순위</th><th>값어치</th><th></th></tr></thead><tbody>${mine.map(k => `<tr><td class="two"><b>${k.season}</b> ${k.round}라운드<div class="show-m small muted">${k.orig === me ? '우리 팀' : `${App.tchip(G.teams[k.orig])} ${esc(G.teams[k.orig].ko)}`}</div></td><td class="hide-m">${k.orig === me ? '<span class="muted">우리 팀</span>' : `${App.tchip(G.teams[k.orig])} ${App.tlink(G.teams[k.orig])}`}</td><td class="r">${pickProj(k)}</td><td>${val(k)}</td><td class="r"><button class="btn sm" data-act="pickToTrade" data-id="${k.id}"><span class="hide-m">트레이드에 </span>넣기</button></td></tr>`).join('') || `<tr><td colspan="5" class="empty">가진 지명권이 없습니다</td></tr>`}</tbody></table></div>`;
    const lost = gone.length ? `<table class="t"><tbody>${gone.map(k => `<tr><td><b>${k.season}</b> ${k.round}라운드</td><td>${App.tchip(G.teams[k.tid])} ${App.tlink(G.teams[k.tid])}</td><td class="r muted">${pickProj(k)}</td></tr>`).join('')}</tbody></table>` : App.empty('내준 지명권이 없습니다');
    // 리그 전체: 누가 누구의 지명권을 가졌나
    const yrs = [...new Set(live.map(k => k.season))].sort((a, b) => a - b), by = {};
    for (const k of live) if (k.round === rd) by[k.orig + '|' + k.season] = k;
    const cell = (t, y) => { const k = by[t.tid + '|' + y]; return !k ? '<span class="pill bad" title="징계로 박탈">박탈</span>' : k.tid === t.tid ? '<span class="own" title="자기 팀 보유"></span>' : App.tchip(G.teams[k.tid]); };
    const count = t => live.filter(k => k.tid === t.tid && k.round === rd).length;
    const grid = `<div class="tw stick"><table class="t"><thead><tr><th>원 소속</th>${yrs.map(y => `<th class="c">${y}</th>`).join('')}<th class="r">보유</th></tr></thead><tbody>${G.teams.slice().sort((a, b) => a.ko.localeCompare(b.ko, 'ko')).map(t => `<tr class="${t.tid === me ? 'me' : ''}"><td>${App.tchip(t)} ${App.tlink(t)}</td>${yrs.map(y => `<td class="c">${t.since && t.since > y ? '-' : cell(t, y)}</td>`).join('')}<td class="r num">${count(t)}</td></tr>`).join('')}</tbody></table></div>`;
    return `<div class="cols"><div class="stack">${App.panel('우리 지명권', tbl, { ic: 'cap', cls: 'tight' })}</div><div class="stack">${App.panel('내준 지명권', lost, { ic: 'swap', cls: gone.length ? 'tight' : '' })}</div></div>
      <section class="card tight" style="margin-top:10px"><h2>${I('grid')}리그 지명권 현황<span class="r">${App.seg('pickRd', [[1, '1라운드'], [2, '2라운드']], rd)}</span></h2>${grid}</section>
      <p class="note" style="margin-top:10px">점은 자기 지명권을 그대로 가진 팀, 팀 이름표는 그 지명권을 지금 가진 팀입니다. 예상 순위는 지금 전력과 성적으로 계산합니다.</p>`;
  }
  A.pickToTrade = el => { const st = tstate(); if (!st.myPicks.includes(el.dataset.id)) st.myPicks.push(el.dataset.id); App.go('#/trade'); };

  // ---------- 성사된 트레이드 ----------
  function log() {
    const G = G_(), all = (G.tradeLog || []).slice().reverse(), who = App.ui.tabs.tlog || 'all', ys = [...new Set(all.map(e => e.season))].sort((a, b) => b - a), y = +(App.ui.tabs.tlogY || ys[0] || G.season);
    const list = all.filter(e => e.season === y && (who === 'all' || e.o.a === G.userTid || e.o.b === G.userTid));
    App.head({ sub: `${U.seasonLabel(y)} · ${list.length}건` });
    const tpe = (e, i) => e.tpe && e.tpe[i] ? `<div class="small muted">트레이드 예외 ${U.money(e.tpe[i])} 생김</div>` : '';
    const card = e => { const [a, b] = [G.teams[e.o.a], G.teams[e.o.b]], mine = a.tid === G.userTid || b.tid === G.userTid; return `<tr class="${mine ? 'me' : ''}"><td class="muted num" style="white-space:nowrap">${U.fmtDateShort(e.date)}</td><td>${App.tchip(a)} ${App.tlink(a)}<div class="recv">${assetList(e.o.bp, e.o.bk, e.at, e.pk, e.o.bc, e.sal)}${tpe(e, 0)}</div></td><td>${App.tchip(b)} ${App.tlink(b)}<div class="recv">${assetList(e.o.ap, e.o.ak, e.at, e.pk, e.o.ac, e.sal)}${tpe(e, 1)}</div></td></tr>`; };
    return `<div class="fbar">${App.seg('tlog', [['all', '리그 전체'], ['me', '우리 팀']], who)}${ys.length > 1 ? `<label>시즌 <select data-change="tlogY">${ys.map(v => `<option value="${v}" ${v === y ? 'selected' : ''}>${U.seasonLabel(v)}</option>`).join('')}</select></label>` : ''}</div>
      <section class="card tight">${list.length ? `<div class="tw"><table class="t tlogt"><thead><tr><th>날짜</th><th>팀과 받은 것</th><th>팀과 받은 것</th></tr></thead><tbody>${list.map(card).join('')}</tbody></table></div>` : App.empty('이 시즌에 성사된 트레이드가 없습니다', '마감일이 가까워지면 다른 구단들도 활발하게 움직입니다')}</section>`;
  }
  A.tlogY = el => { App.ui.tabs.tlogY = el.value; App.rerender(); };
  void R;
})();
