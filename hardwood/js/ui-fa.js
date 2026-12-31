// 자유계약: 시장 · 예정 FA · 영입 알림 · 계약 협상
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;

  // ---------- 협상 창(자유계약·재계약) ----------
  A.negotiate = el => {
    const G = G_(), p = G.players[+el.dataset.pid]; if (!p) return;
    const own = p.tid === G.userTid;
    if (!own && p.tid !== -1) { App.toast('이미 다른 팀과 계약한 선수입니다', 3000); return; }
    const ask = AI.asking(G, p), cy = AI.capYear(G);
    App.neg = { pid: p.pid, amt: ask.amt, yrs: ask.yrs, own };
    const max = Math.max(ask.amt, F.maxSal(cy, p.yearsPro || 0)), min = F.minSal(cy), room = AI.capRoom(G, G.userTid), t = G.teams[G.userTid], st = Dyn.role(G, p);
    const l = App.lastLine(p), n = L.roster(G, G.userTid).length, mv = F.marketValue(p, cy, P.age(p, cy));
    App.modal(`${own ? '재계약' : '계약'} 협상`, `
      <div class="negh">${App.ovr(p.ovr)}<div style="flex:1;min-width:0"><b class="nmx">${esc(p.name)}</b><div class="small muted">${R.POS_KO[p.pos]} · ${P.age(p, cy)}세 · ${p.hgt}cm · ${st ? st.ko : ''}</div></div><div class="r small"><span class="muted">잠재력</span><br>${App.stars(P.potShown(p, G))}</div></div>
      <div class="kv small" style="margin:10px 0"><span>선수의 요구</span><span><b>${U.money(ask.amt)} × ${ask.yrs}년</b></span><span>시장 가치</span><span>${U.money(mv)}</span>${l ? `<span>${l.s === G.season ? '이번 시즌' : U.seasonLabel(l.s)} 기록</span><span class="num">${l.gp}경기 ${App.pg(l, 'pts')}점 ${App.pg(l, 'reb')}리바 ${App.pg(l, 'ast')}어시${l.rat ? ` · 평점 ${l.rat.toFixed(1)}` : ''}</span>` : ''}<span>기분</span><span>${App.moraleTxt(p.morale ?? 60)}</span></div>
      <div class="row nowrap"><span>연봉</span><span class="sp"></span><b id="negAmt" class="negamt">${U.money(ask.amt)}</b></div>
      <input type="range" min="${min}" max="${max}" step="${Math.max(10, Math.round((max - min) / 200 / 10) * 10)}" value="${ask.amt}" style="width:100%" data-input="negAmt" aria-label="연봉">
      <div class="row" style="margin-top:8px"><span>계약 기간</span><span class="sp"></span><div class="seg">${[1, 2, 3, 4, 5].map(y => `<button class="${y === ask.yrs ? 'on' : ''}" data-act="negYrs" data-y="${y}">${y}년</button>`).join('')}</div></div>
      <div id="negMood" style="margin-top:12px"></div>
      <div class="note" style="margin-top:12px">${own ? '버드 권리: 우리 선수와의 재계약은 샐러리캡을 넘어도 됩니다.' : `로스터 ${n}/15명 · 캡 여유 ${U.money(Math.max(0, room))}${cy >= 1999 ? ` · 미드레벨 예외 ${t.mleUsed ? '사용함' : U.money(F.mle(cy)) + ' 사용 가능'}` : ''} · 최저 연봉 ${U.money(min)} 계약은 캡이 없어도 됩니다.`}</div>`,
      '<button class="btn" data-act="closeModal">취소</button><button class="btn pri" data-act="negSubmit">제안</button>');
    mood();
  };
  const scoreOf = (G, n) => { const p = G.players[n.pid]; return AI.offerScore(G, p, G.userTid, n.amt, n.yrs) - (p.annoy || 0) * 0.03; };
  function mood() {
    const G = G_(), n = App.neg, el = document.getElementById('negMood'); if (!el) return;
    const s = scoreOf(G, n), can = AI.canSign(G, G.userTid, n.amt, n.own), k = s >= 1 ? ['good', '만족할 만한 조건입니다'] : s >= 0.95 ? ['warn', '조금 더 필요해 보입니다'] : s >= 0.8 ? ['bad', '받아들이지 않을 것 같습니다'] : ['bad', '모욕으로 여길 금액입니다'];
    const cy = AI.capYear(G), after = AI.capRoom(G, G.userTid) - n.amt + (n.own && G.players[n.pid].contract && G.players[n.pid].contract.exp >= cy ? G.players[n.pid].contract.amt : 0);
    el.innerHTML = `<div class="bar big"><i style="width:${Math.round(U.clamp((s - 0.6) / 0.45, 0.04, 1) * 100)}%;background:var(--${k[0]})"></i></div><div class="row" style="margin-top:6px"><b class="${k[0]}tx">${k[1]}</b><span class="sp"></span><span class="small muted">계약 뒤 캡 여유 ${after >= 0 ? U.money(after) : `없음(${U.money(-after)} 초과)`}</span></div>${can ? (can === 'mle' ? '<div class="small muted" style="margin-top:4px">미드레벨 예외를 쓰는 계약입니다(시즌에 한 번).</div>' : '') : '<div class="chk no" style="margin-top:6px">샐러리캡 여유가 없습니다. 최저 연봉이나 미드레벨 예외 안의 금액만 됩니다.</div>'}`;
    const a = document.getElementById('negAmt'); if (a) a.textContent = `${U.money(n.amt)} × ${n.yrs}년`;
  }
  A.negAmt = el => { App.neg.amt = +el.value; mood(); };
  A.negYrs = el => { App.neg.yrs = +el.dataset.y; document.querySelectorAll('[data-act="negYrs"]').forEach(b => b.classList.toggle('on', b === el)); mood(); };
  A.negSubmit = () => {
    const G = G_(), n = App.neg, p = G.players[n.pid];
    if (!n.own && p.tid !== -1) { App.closeModal(); App.toast('그사이 다른 팀과 계약했습니다', 3000); App.rerender(); return; }
    if (!n.own && L.roster(G, G.userTid).length >= 15) { App.toast('로스터가 꽉 찼습니다(15명). 먼저 한 명을 내보내세요', 3000); return; }
    if (!AI.canSign(G, G.userTid, n.amt, n.own)) { App.toast('샐러리캡 여유가 없습니다. 최저 연봉이나 미드레벨 예외 금액으로 제안하세요', 3500); return; }
    const s = scoreOf(G, n);
    if (s >= 1 || (s >= 0.97 && Math.random() < 0.5)) {
      if (n.own) { p.contract = { amt: n.amt, exp: G.season + n.yrs }; p.morale = Math.max(p.morale ?? 60, 65); }
      else AI.sign(G, p, G.userTid, n.amt, n.yrs);
      p.annoy = 0;
      Season.news(G, `${n.own ? '재계약' : 'FA'}: ${p.name} → ${G.teams[G.userTid].ko} (${U.money(n.amt)}×${n.yrs}년)`, { type: 'fa' });
      App.closeModal();
      App.modal('계약 합의', `<p><b>${esc(p.name)}</b> 선수가 <b>${U.money(n.amt)} × ${n.yrs}년</b> 계약에 합의했습니다.</p><p class="small muted">${U.seasonLabel(p.contract.exp)} 시즌까지 우리 팀에서 뜁니다.</p>`, `<a class="btn" href="#/player/${p.pid}">선수 정보</a><button class="btn pri" data-act="closeModal">확인</button>`);
      App.autosave(); App.rerender();
    } else {
      p.annoy = (p.annoy || 0) + 1;
      const ask = AI.asking(G, p);
      App.toast(`${p.name}: "${s < 0.85 ? '진지한 제안이 아니군요.' : `${U.money(ask.amt)} 정도는 받아야겠습니다.`}"`, 3500);
      App.autosave(); mood();
    }
  };

  // ---------- 거르기 = 알림 조건 ----------
  const faf = () => App.ui.faf || (App.ui.faf = {});
  function asWatch() {
    const f = faf(), w = {};
    if (f.pos) w.pos = [f.pos];
    for (const k of ['minOvr', 'minPot', 'minAge', 'maxAge', 'maxAsk', 'attrMin']) if (f[k] !== undefined && f[k] !== '' && +f[k] > 0) w[k] = +f[k];
    if (f.attr && w.attrMin) w.attr = f.attr; else delete w.attrMin;
    return w;
  }
  const hasF = () => Object.keys(asWatch()).length > 0;
  const bellOf = p => { const why = Season.watchHits(G_(), p).filter(x => !x.startsWith('★')); return why.length ? `<span class="flag warn" title="${esc(why.join(', '))}">${I('bell')}</span>` : ''; };
  function bar() {
    const f = faf(), num = (k, ph, w = 60) => `<input type="number" id="faf-${k}" inputmode="numeric" placeholder="${ph}" style="width:${w}px" value="${esc(f[k] ?? '')}" data-change="fafSet" data-k="${k}">`;
    return `<section class="card finder"><div class="row">
      <span class="fld"><select id="faf-pos" data-change="fafSet" data-k="pos" aria-label="포지션"><option value="">모든 포지션</option>${R.POS.map(x => `<option value="${x}" ${f.pos === x ? 'selected' : ''}>${x} · ${R.POS_KO[x]}</option>`).join('')}</select></span>
      <span class="fld">능력 ${num('minOvr', '최소')}</span><span class="fld">잠재력 ${num('minPot', '최소')}</span><span class="fld">나이 ${num('minAge', '부터', 58)}~${num('maxAge', '까지', 58)}</span><span class="fld">요구 연봉 ${num('maxAsk', '최대', 62)}<span class="muted">$M</span></span>
      <span class="fld"><select id="faf-attr" data-change="fafSet" data-k="attr" aria-label="능력치 조건"><option value="">능력치 조건</option>${R.ATTRS.map(([k, l]) => `<option value="${k}" ${f.attr === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${f.attr ? num('attrMin', '1~20', 58) + '<span class="muted">이상</span>' : ''}</span>
      ${hasF() ? '<button class="btn sm" data-act="fafReset">조건 지우기</button>' : ''}<span class="sp"></span>
      <button class="btn sm pri" data-act="watchFromFilter" ${hasF() ? '' : 'disabled'} title="조건에 맞는 선수가 새로 나오면 알려 줍니다">${I('bell')}이 조건으로 알림 받기</button></div></section>`;
  }
  A.fafSet = el => { faf()[el.dataset.k] = el.value; App.rerender(); };
  A.fafReset = () => { App.ui.faf = {}; App.rerender(); };
  A.watchFromFilter = () => {
    const G = G_(), w = asWatch(); if (!Object.keys(w).length) return;
    w.id = Date.now(); w.on = true; w.name = Season.watchSummary(w);
    Season.watchList(G).push(w);
    const now = L.fas(G).filter(p => Season.matchWatch(G, p, w)).length;
    App.toast(`알림 조건을 저장했습니다${now ? ` · 지금 시장에 맞는 선수 ${now}명` : ''}`, 3000);
    App.autosave(); App.rerender();
  };
  A.watchTog = el => { const w = Season.watchList(G_()).find(x => x.id === +el.dataset.id); if (w) w.on = el.checked; App.autosave(); App.rerender(); };
  A.watchDel = el => { const G = G_(); G.watch = Season.watchList(G).filter(x => x.id !== +el.dataset.id); App.autosave(); App.rerender(); };
  A.watchName = el => { const w = Season.watchList(G_()).find(x => x.id === +el.dataset.id); if (w) w.name = el.value.trim() || Season.watchSummary(w); App.autosave(); };
  A.watchShow = el => {
    const w = Season.watchList(G_()).find(x => x.id === +el.dataset.id); if (!w) return;
    App.ui.faf = { pos: w.pos && w.pos[0] || '', minOvr: w.minOvr || '', minPot: w.minPot || '', minAge: w.minAge || '', maxAge: w.maxAge || '', maxAsk: w.maxAsk || '', attr: w.attr || '', attrMin: w.attrMin || '' };
    App.ui.tabs.fa = 'market'; App.go('#/fa');
  };
  A.faWatchOnly = el => { App.ui.faWatchOnly = el.checked; App.rerender(); };
  A.faShowAll = () => { App.ui.faf = {}; App.ui.faWatchOnly = false; App.rerender(); };
  A.faFocusClear = () => { App.ui.faFocus = null; App.rerender(); };
  A.watchStopTog = el => { Season.autoSet(G_()).watchStop = el.checked; App.autosave(); };
  // 알림에서 자유계약 화면으로: 거르기를 풀고, 알림 받은 선수를 맨 위에
  App.openScout = msgId => {
    const G = G_(), m = G.inbox.find(x => x.id === msgId) || G.inbox.find(x => x.type === 'scout');
    App.ui.faFocus = m && m.pids ? { pids: m.pids.slice(), msgId: m.id } : null;
    App.ui.faf = {}; App.ui.faWatchOnly = false; App.ui.tabs.fa = 'market';
    if (m) m.read = true;
    App.closeModal();
    App.go('#/fa');
  };
  A.scoutGo = el => App.openScout(+el.dataset.id);

  // ---------- 시장 ----------
  S.fa = tab => tab === 'alerts' ? alerts() : market();
  function market() {
    const G = G_(), cy = AI.capYear(G), room = AI.capRoom(G, G.userTid), me = G.teams[G.userTid], n = L.roster(G, me.tid).length, tab = App.ui.tabs.fa === 'soon' ? 'soon' : 'market';
    const fas = L.fas(G), soon = Object.values(G.players).filter(p => p.tid >= 0 && p.tid !== G.userTid && p.contract && p.contract.exp <= G.season), fw = asWatch(), pass = p => Season.matchWatch(G, p, fw);
    const dep = HM.Adv.depth(G, me.tid), need = dep.needs;
    App.head({ sub: G.phase === 'fa' ? '시장이 열렸습니다. 다른 구단도 매일 선수를 데려갑니다' : `시장에 ${fas.length}명 · 시즌 중에도 계약할 수 있습니다`, acts: `<a class="btn sm" href="#/fa/alerts">${I('bell')}영입 알림 ${Season.watchList(G).filter(w => w.on !== false).length}</a>` });
    const base = [
      { k: 'name', label: '이름', f: p => `${App.plink(p)}${App.flags(p)}${bellOf(p)}`, v: p => p.name },
      { k: 'pos', label: '포지션', cls: 'c', v: p => R.POS.indexOf(p.pos), f: p => `${p.pos}${need.includes(p.pos) ? ' <span class="flag good" title="우리 팀에 부족한 자리">필요</span>' : ''}` },
      { k: 'age', label: '나이', cls: 'r', v: p => P.age(p, cy), f: p => P.age(p, cy) }, { k: 'hgt', label: '키', cls: 'r' },
      { k: 'role', label: '유형', v: p => Dyn.role(G, p)?.ko || '', f: p => `<span class="small">${App.roleTxt(p)}</span>` },
      { k: 'ovr', label: '능력', cls: 'c', v: p => p.ovr, f: p => App.ovr(p.ovr) }, { k: 'pot', label: '잠재력', cls: 'c', v: p => P.potShown(p, G), f: p => App.stars(P.potShown(p, G)) },
    ];
    // 마지막으로 뛴 시즌의 기록(이번 시즌이 아니면 흐리게)
    const memo = new Map(), last = p => { if (!memo.has(p)) memo.set(p, App.lastLine(p)); return memo.get(p); };
    const per = (k, label) => ({ k, label, cls: 'r', title: '가장 최근 시즌의 경기당 기록', v: p => { const l = last(p); return l ? l[k] / l.gp : -1; }, f: p => { const l = last(p); return l ? `<span class="${l.s === G.season ? '' : 'muted'}" title="${U.seasonLabel(l.s)}${l.real ? ' 실제 기록' : ''}, ${l.gp}경기">${(l[k] / l.gp).toFixed(1)}</span>` : '<span class="faint">-</span>'; } });
    const stat = [per('pts', '득점'), per('reb', '리바'), per('ast', '어시')];
    const attr = fw.attr ? [{ k: 'attrv', label: R.LABEL[fw.attr], cls: 'c', v: p => p.a[fw.attr], f: p => App.attrCell(p, fw.attr) }] : [];
    const only = App.ui.faWatchOnly, seg = App.seg('fa', [['market', `시장 ${fas.length}`], ['soon', `예정 FA ${soon.length}`]], tab);
    let body;
    if (tab === 'market') {
      const list = fas.filter(pass).filter(p => !only || Season.watchHits(G, p).length), hidden = fas.length - list.length;
      const app = p => { const v = AI.teamAppeal(G, me.tid, p); return v > 0.08 ? '<span class="pill good">높음</span>' : v > -0.02 ? '<span class="pill">보통</span>' : '<span class="pill bad">낮음</span>'; };
      body = (hidden && (hasF() || only) ? `<div class="note" style="margin-bottom:8px">조건${only ? '(알림·관심 선수만)' : ''} 때문에 ${hidden}명이 숨겨져 있습니다. <a class="lnk" data-act="faShowAll">모두 보기</a></div>` : '') + `<section class="card tight">${App.table('fa', base.concat(attr, stat, [
        { k: 'ask', label: '요구', cls: 'r', v: p => AI.asking(G, p).amt, f: p => { const a = AI.asking(G, p); return `${U.money(a.amt)} × ${a.yrs}년`; } },
        { k: 'int', label: '우리 팀 관심', cls: 'c', v: p => AI.teamAppeal(G, me.tid, p), f: app },
        { k: 'act', label: '', nosort: true, f: p => `<span class="acts"><button class="btn sm pri" data-act="negotiate" data-pid="${p.pid}">협상</button>${App.starBtn(p)}</span>` }]), list, { sort: { k: 'ovr', dir: -1 }, stick: true, rowCls: p => App.isShort(p.pid) ? 'short' : '' })}</section>`;
    } else {
      body = `<section class="card tight">${App.table('soon', base.concat(attr, stat, [
        { k: 'team', label: '소속', f: p => App.tchip(G.teams[p.tid]), v: p => G.teams[p.tid].abbr }, { k: 'amt', label: '지금 연봉', cls: 'r', v: p => p.contract.amt, f: p => U.money(p.contract.amt) },
        { k: 'mor', label: '사기', cls: 'c', v: p => p.morale ?? 60, f: p => App.moraleIcon(p) }, { k: 'act', label: '', nosort: true, f: p => App.starBtn(p) }]), soon.filter(pass), { sort: { k: 'ovr', dir: -1 }, limit: 150, stick: true, rowCls: p => App.isShort(p.pid) ? 'short' : '' })}</section>
        <p class="note" style="margin-top:10px">${U.seasonLabel(G.season)} 시즌이 끝나면 계약이 끝나는 다른 팀 선수들입니다. 재계약하지 못하면 시장에 나옵니다. 별을 눌러 관심 선수로 두면 시장에 나오는 날 알려 드립니다.</p>`;
    }
    const kp = [['로스터', `${n}/15명`, n >= 15 ? '먼저 한 자리를 비워야 합니다' : `${15 - n}자리 남음`], ['캡 여유', room > 0 ? U.money(room) : '없음', room > 0 ? `연봉 ${U.money(F.payroll(G, me.tid, cy))}` : `${U.money(-room)} 초과`], ['미드레벨 예외', cy < 1999 ? '없던 시절' : me.mleUsed ? '사용함' : U.money(F.mle(cy)), cy < 1999 ? '1999년에 생김' : '캡을 넘어도 한 번'], ['최저 연봉', U.money(F.minSal(cy)), '캡이 없어도 가능'], ['부족한 자리', need.length ? need.slice(0, 2).map(x => R.POS_KO[x]).join(', ') : '없음', '뎁스 차트 기준']];
    return pinned() + `<div class="kpis" style="margin-bottom:10px">${kp.map(([a, b, d]) => `<div><h3>${a}</h3><b>${b}</b><div class="small muted">${d}</div></div>`).join('')}</div>
      <div class="fbar">${seg}${tab === 'market' ? `<label><input type="checkbox" id="faWatchOnly" ${only ? 'checked' : ''} data-change="faWatchOnly">알림 조건·관심 선수만</label>` : ''}</div>${bar()}<div>${body}</div>`;
  }
  // 알림에서 넘어왔으면 그 선수들을 맨 위에 고정해서 보여 준다
  function pinned() {
    const G = G_(), cy = AI.capYear(G), focus = App.ui.faFocus;
    if (!focus || !focus.pids || !focus.pids.length) return '';
    const rows = focus.pids.map(id => G.players[id]).filter(Boolean).map(p => {
      const ask = p.tid === -1 ? AI.asking(G, p) : null, left = p.reserveUntil && G.date <= p.reserveUntil ? U.dayDiff(G.date, p.reserveUntil) + 1 : 0;
      const where = p.tid === -1 ? `<span class="pill good">시장에 있음</span>${left ? ` <span class="pill warn">우선 협상 ${left}일 남음</span>` : ''}`
        : p.tid >= 0 ? `<span class="pill bad">이미 계약</span> ${App.tchip(G.teams[p.tid])} ${esc(G.teams[p.tid].ko)}${p.signedDate ? ` <span class="faint small">(${U.fmtDateShort(p.signedDate)})</span>` : ''}` : p.tid === -3 ? '<span class="pill">은퇴</span>' : '<span class="pill">시장 밖</span>';
      return `<tr data-pid="${p.pid}"><td>${App.plink(p)}</td><td class="c">${p.pos}</td><td class="r">${P.age(p, cy)}</td><td class="c">${App.ovr(p.ovr)}</td><td class="c">${App.stars(P.potShown(p, G))}</td><td>${where}</td><td class="r">${ask ? `${U.money(ask.amt)} × ${ask.yrs}년` : '-'}</td><td class="r">${p.tid === -1 ? `<button class="btn sm pri" data-act="negotiate" data-pid="${p.pid}">협상</button>` : ''}</td></tr>`;
    }).join('');
    return `<section class="card tight pinned" style="margin-bottom:10px"><h2>${I('bell')}알림 받은 선수<span class="r"><button class="btn sm" data-act="faFocusClear">닫기</button></span></h2><div class="tw"><table class="t"><thead><tr><th>선수</th><th class="c">포지션</th><th class="r">나이</th><th class="c">능력</th><th class="c">잠재력</th><th>지금 상태</th><th class="r">요구</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><p class="small muted" style="margin:0;padding:7px 10px">알림 받은 선수는 5일 동안 다른 팀이 데려가지 못합니다(우선 협상 기간).</p></section>`;
  }

  // ---------- 영입 알림 ----------
  function alerts() {
    const G = G_(), watch = Season.watchList(G), A2 = Season.autoSet(G), on = watch.filter(w => w.on !== false).length;
    App.head({ sub: `조건 ${watch.length}개 · 켜진 것 ${on}개` });
    const got = G.inbox.filter(m => m.type === 'scout').slice(0, 6);
    const list = watch.length ? watch.map(w => { const now = L.fas(G).filter(p => Season.matchWatch(G, p, w)).length; return `<div class="wrow ${w.on === false ? 'off' : ''}"><input type="checkbox" id="w-on-${w.id}" ${w.on !== false ? 'checked' : ''} data-change="watchTog" data-id="${w.id}" title="켜기/끄기" aria-label="알림 켜기"><div class="wx"><input type="text" id="w-name-${w.id}" value="${esc(w.name)}" data-change="watchName" data-id="${w.id}" aria-label="조건 이름"><div class="small muted">${esc(Season.watchSummary(w))}</div></div><button class="btn sm" data-act="watchShow" data-id="${w.id}">시장에 ${now}명</button><button class="iconbtn sm" data-act="watchDel" data-id="${w.id}" title="조건 지우기">${I('close')}</button></div>`; }).join('') : App.empty('아직 저장한 알림 조건이 없습니다', '위에서 조건을 고르고 "이 조건으로 알림 받기"를 누르세요');
    return `${bar()}<div class="cols"><div class="stack">${App.panel('저장한 조건', list, { ic: 'bell', r: `<label class="ck"><input type="checkbox" id="watchStop" ${A2.watchStop ? 'checked' : ''} data-change="watchStopTog"> 알림이 오면 진행 멈추기</label>` })}</div>
      <div class="stack">${App.panel('최근 알림', got.length ? `<div class="news">${got.map(m => `<div>${I('bell')}<span class="faint small num">${U.fmtDateShort(m.date)}</span><a class="lnk" href="#/inbox/${m.id}">${esc(App.plainTitle(m.title))}</a></div>`).join('')}</div>` : App.empty('아직 온 알림이 없습니다'), { ic: 'mail' })}
        <div class="note">포지션·능력·잠재력·나이·요구 연봉·능력치 조건에 맞는 선수가 <b>지금 계약할 수 있는 상태</b>로 시장에 나오면 받은 편지함으로 알려 드립니다. 재계약 결렬, 방출, 드래프트 미지명, 실제 선수 합류 때 모두 확인합니다. <a class="lnk" href="#/scout/watch">관심 선수</a>도 같은 방식으로 알립니다.</div></div></div>`;
  }
})();
