// 전술: 전술판(전술 세 벌 저장 + 주전 라인업) · 로테이션 · 개인 지시 · 상대 분석
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, Season = HM.Season, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn, Lu = HM.Lineup, Adv = HM.Adv, Sim = HM.Sim, Ch = HM.Charts;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;
  const me = () => G_().teams[G_().userTid];
  const healthy = G => L.roster(G, G.userTid).filter(p => !(p.injury && p.injury.days > 0));
  const eff = v => Math.abs(v) < 0.05 ? '±0' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`;

  const TAC = {
    pace: [[0, '느리게', '하프코트에서 공을 오래 돌립니다. 체력 소모가 적습니다.'], [1, '보통', '균형 잡힌 템포.'], [2, '빠르게', '속공과 얼리 오펜스. 포제션이 늘고 체력 소모가 큽니다.']],
    focus: [['bal', '균형', '선수 성향대로 고르게 공격합니다.'], ['in', '골밑 공략', '페인트존 공격을 늘립니다. 골밑 마무리가 좋아야 합니다.'], ['out', '외곽·3점', '3점 시도를 늘립니다. 슈터가 많아야 효과가 납니다.'], ['motion', '모션 오펜스', '공을 돌려 빈 선수를 찾습니다. 패스가 좋아야 합니다.'], ['star', '에이스 중심', '가장 뛰어난 선수에게 공격을 몰아줍니다.']],
    def: [['man', '대인 방어', '기본 수비.'], ['zone', '지역 방어', '골밑을 지키고 3점을 내줍니다. 상대 슈터가 약할 때 좋습니다.'], ['press', '전면 압박', '턴오버를 노리지만 체력 소모가 크고, 볼핸들러가 좋은 팀에는 뚫립니다.']],
    reb: [['bal', '보통', '상황에 맞춰 들어갑니다.'], ['crash', '공격 리바운드 가담', '두 번째 기회를 노리는 대신 상대 속공을 내줍니다.'], ['back', '백코트 우선', '공격 리바운드를 포기하고 상대 속공을 막습니다.']],
  };
  App.TAC = TAC;
  const TNAME = { pace: '템포', focus: '공격', def: '수비', reb: '리바운드' };
  App.tacTxt = t => `${Adv.TXT.focus[t.focus]} · ${Adv.TXT.def[t.def]} · 템포 ${Adv.TXT.pace[t.pace]}`;

  // ---------- 전술 세 벌 ----------
  // t.tacSet = {cur, list:[{name, tac}×3]}  지금 쓰는 전술(t.tactics)이 list[cur]의 내용이다
  App.tacSet = t => {
    if (!t.tacSet) { const b = () => ({ pace: 1, focus: 'bal', def: 'man', reb: 'bal' }); t.tacSet = { cur: 0, list: [{ name: '기본', tac: null }, { name: '공격', tac: Object.assign(b(), { pace: 2, focus: 'out' }) }, { name: '수비', tac: Object.assign(b(), { pace: 0, reb: 'back' }) }] }; }
    t.tacSet.list[t.tacSet.cur].tac = Object.assign({}, t.tactics);
    return t.tacSet;
  };
  A.tacSlot = el => { const t = me(), s = App.tacSet(t), i = +el.dataset.i; s.cur = i; Object.assign(t.tactics, s.list[i].tac); App.toast(`'${s.list[i].name}' 전술로 바꿨습니다`); App.rerender(); };
  A.tacName = el => { const s = App.tacSet(me()); s.list[s.cur].name = el.value.trim().slice(0, 12) || `전술 ${s.cur + 1}`; App.rerender(); };
  A.setTac = el => { me().tactics[el.dataset.key] = el.dataset.key === 'pace' ? +el.value : el.value; App.toast('전술을 바꿨습니다'); App.rerender(); };

  function board() {
    const G = G_(), t = me(), tac = t.tactics, set = App.tacSet(t), rt = Adv.recommendTactics(G, G.userTid);
    const chip = (k, v) => { const o = k !== 'pace' && rt.opts[k].find(x => String(x.v) === String(v)); return o ? `<span class="ef ${o.eff > 0.15 ? 'goodtx' : o.eff < -0.15 ? 'badtx' : 'muted'}" title="평균적인 상대를 만났을 때 100포제션당 득실">${eff(o.eff)}</span>` : k === 'pace' && String(rt.rec.pace) === String(v) ? '<span class="ef goodtx">추천</span>' : ''; };
    const group = key => App.panel(TNAME[key], `<div class="tacs">${TAC[key].map(([v, l, d]) => `<label class="opt"><input type="radio" name="tac-${key}" value="${v}" ${String(tac[key]) === String(v) ? 'checked' : ''} data-change="setTac" data-key="${key}"><span><b>${l}${chip(key, v)}</b><span class="small muted">${d}</span></span></label>`).join('')}</div>`, { ic: { pace: 'clock', focus: 'ball', def: 'person', reb: 'up' }[key] });
    const diff = ['focus', 'def', 'reb', 'pace'].filter(k => String(rt.rec[k]) !== String(tac[k]));
    App.head({ sub: esc(App.tacTxt(tac)), acts: `<a class="btn sm" href="#/tactics/opponent">${I('target')}상대 분석</a>` });
    return `<div class="fbar"><div class="seg" role="group" aria-label="전술 세 벌">${set.list.map((s, i) => `<button class="${i === set.cur ? 'on' : ''}" data-act="tacSlot" data-i="${i}" aria-pressed="${i === set.cur}">${esc(s.name)}</button>`).join('')}</div>
        <label>이름 <input type="text" maxlength="12" value="${esc(set.list[set.cur].name)}" data-change="tacName" style="width:110px" aria-label="전술 이름"></label><span class="small muted">전술을 세 벌까지 만들어 두고 한 번에 바꿀 수 있습니다. 경기 중에도 바꿀 수 있습니다.</span></div>
      <div class="cols tb"><div class="stack">${App.lineupCard()}</div><div class="stack">
        ${App.panel('코치 추천', diff.length ? `<p style="margin:0 0 8px">${diff.map(k => `${TNAME[k]}: ${Adv.TXT[k][tac[k]]} → <b>${Adv.TXT[k][rt.rec[k]]}</b>`).join('<br>')}</p><button class="btn pri sm" data-act="mgrApplyTac">추천대로 바꾸기</button>${rt.gain > 0.05 ? ` <span class="small muted">100포제션당 약 +${rt.gain.toFixed(1)}점</span>` : ''}` : '<p style="margin:0">지금 전술이 우리 선수들에게 잘 맞습니다.</p>', { ic: 'whistle', r: '평균적인 상대 기준' })}
        ${group('focus')}</div></div>
      <div class="grid g3" style="margin-top:10px">${group('def')}${group('pace')}${group('reb')}</div>
      <div class="note" style="margin-top:10px">이름 옆 숫자는 평균적인 상대를 만났을 때 그 선택이 100포제션당 몇 점 이득(+)·손해(−)인지입니다. 상대에 따라 달라지니 경기 전에는 <a class="lnk" href="#/tactics/opponent">상대 분석</a>을 보세요.</div>`;
  }

  // ---------- 로테이션 ----------
  function rotation() {
    const G = G_(), t = me(), rot = t.rotation, ps = App.ranked(G, G.userTid), ok = healthy(G), fixed = Lu.fixedIds(G);
    const auto = Sim.autoRotation(ok, G.phase === 'playoffs', fixed, G.season), st = Lu.lineup(G).slots;
    const mins = p => rot.auto ? auto.minutes[p.pid] || 0 : +rot.minutes[p.pid] || 0;
    const total = rot.auto ? 240 : U.sum(ps.map(mins)), list = ps.slice().sort((a, b) => ((b.injury ? 0 : 1) - (a.injury ? 0 : 1)) || (st.includes(b.pid) - st.includes(a.pid)) || mins(b) - mins(a));
    const row = p => {
      const m = mins(p), inj = p.injury && p.injury.days > 0, i = st.indexOf(p.pid), av = Dyn.mpgOf(G, p);
      return `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}${App.flags(p, true)}<div class="show-m small muted">${p.pos} · 지구력 ${R.disp(p.a.sta)}${av === null ? '' : ` · 평균 ${av.toFixed(1)}분`}</div></td><td class="c hide-m">${p.pos}</td><td class="c">${App.ovr(p.ovr)}</td><td class="c hide-m">${App.attrCell(p, 'sta')}</td><td class="c ${rot.auto ? '' : 'hide-m'}">${App.riskPill(p)}</td>
        <td class="wbar ${rot.auto ? '' : 'hide-m'}"><div class="mbar" title="48분 가운데 ${Math.round(m)}분"><i class="${i >= 0 ? 'on' : ''}" style="width:${(m / 48 * 100).toFixed(1)}%"></i></div></td>
        <td class="r">${rot.auto ? `<b>${Math.round(m)}</b>` : inj ? '<span class="faint">부상</span>' : `<span class="step"><button data-act="rotStep" data-pid="${p.pid}" data-d="-2" aria-label="${esc(p.name)} 2분 줄이기">−</button><input type="number" min="0" max="48" value="${Math.round(m)}" data-change="rotMin" data-pid="${p.pid}" aria-label="${esc(p.name)} 목표 출전 시간"><button data-act="rotStep" data-pid="${p.pid}" data-d="2" aria-label="${esc(p.name)} 2분 늘리기">+</button></span>`}</td><td class="r muted hide-m">${av === null ? '-' : av.toFixed(1)}</td></tr>`;
    };
    App.head({ sub: rot.auto ? '코치가 출전 시간을 정합니다' : `합계 ${Math.round(total)}분 / 240분` });
    return `<div class="fbar"><div class="seg" role="group"><button class="${rot.auto ? 'on' : ''}" data-act="rotMode" data-v="1">코치에게 맡기기</button><button class="${rot.auto ? '' : 'on'}" data-act="rotMode" data-v="0">직접 정하기</button></div>
        ${rot.auto ? '' : `<span class="pill ${Math.abs(total - 240) <= 2 ? 'good' : 'warn'}">합계 ${Math.round(total)}분 / 240분</span><button class="btn sm" data-act="rotFill">코치 추천 시간으로</button><button class="btn sm" data-act="rotNorm">240분에 맞추기</button>`}</div>
      <section class="card tight"><div class="tw"><table class="t"><thead><tr><th>선수</th><th class="c hide-m">포지션</th><th class="c">능력</th><th class="c hide-m">지구력</th><th class="c ${rot.auto ? '' : 'hide-m'}">부상 위험</th><th class="${rot.auto ? '' : 'hide-m'}">48분 중</th><th class="r">${rot.auto ? '예상 분' : '목표 분'}</th><th class="r hide-m">시즌 평균</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div></section>
      <div class="note" style="margin-top:10px">${rot.auto ? `코치가 능력과 지구력에 맞춰 시간을 나눕니다${fixed ? '(선발은 전술판에서 직접 고른 대로)' : ''}. 플레이오프에서는 주전이 더 오래 뜁니다.` : '목표 시간의 합계가 240분(5명×48분)이 되면 가장 정확합니다. 체력·파울·점수 차에 따라 실제 시간은 조금 달라지고, 다친 선수는 자동으로 빠집니다.'} 선발은 <a class="lnk" href="#/tactics">전술판</a>에서 고릅니다.</div>`;
  }
  const setManual = () => {
    const G = G_(), t = me(), lu = Lu.lineup(G), a = Sim.autoRotation(healthy(G), false, lu.slots.filter(x => x != null), G.season);
    t.rotation = { auto: false, fix: true, slots: true, starters: lu.slots, minutes: Object.fromEntries(Object.entries(a.minutes).map(([k, v]) => [k, Math.round(v)])) };
  };
  A.rotMode = el => {
    const G = G_(), t = me(), lu = Lu.lineup(G); // 선발 설정은 출전 시간 방식과 상관없이 유지한다
    if (el.dataset.v === '1') t.rotation = lu.fixed ? { auto: true, fix: true, slots: true, starters: lu.slots, minutes: {} } : { auto: true, starters: [], minutes: {} };
    else if (t.rotation.auto) setManual();
    App.rerender();
  };
  A.rotFill = () => { setManual(); App.rerender(); };
  A.rotNorm = () => {
    const rot = me().rotation, tot = U.sum(Object.values(rot.minutes).map(v => +v || 0)) || 1;
    for (const k in rot.minutes) rot.minutes[k] = Math.min(48, Math.round((+rot.minutes[k] || 0) * 240 / tot));
    App.rerender();
  };
  A.rotMin = el => { me().rotation.minutes[+el.dataset.pid] = U.clamp(Math.round(+el.value) || 0, 0, 48); App.rerender(); };
  A.rotStep = el => { const m = me().rotation.minutes, id = +el.dataset.pid; m[id] = U.clamp((+m[id] || 0) + +el.dataset.d, 0, 48); App.rerender(); };

  // ---------- 개인 지시 ----------
  const ORD = [['u', '공격 점유', '공을 얼마나 맡길지', ['줄이기', '보통', '늘리기']], ['t', '3점 슛', '3점을 얼마나 던질지', ['자제', '보통', '적극']], ['d', '돌파', '골밑으로 얼마나 파고들지', ['자제', '보통', '적극']]];
  const ordOf = (t, p) => Object.assign({ u: 0, t: 0, d: 0 }, (t.instr || {})[p.pid]);
  // 코치 추천: 공격력이 좋은 선수에게 공을 몰고, 슛·돌파는 잘하는 선수만 늘린다
  function adviseOrders(G) {
    const five = Adv.rotation(G, G.userTid).ps.slice(0, 9), out = {}, avgO = U.avg(five.map(p => p.o));
    for (const p of five) {
      const u = p.o > avgO + 2.2 ? 1 : p.o < avgO - 1.6 && p.t.usg > 0.16 ? -1 : 0, t = p.a.tp >= 74 ? 1 : p.a.tp <= 50 && p.t.r3 >= 0.2 ? -1 : 0, d = p.a.ins >= 74 ? 1 : p.a.ins <= 48 ? -1 : 0;
      if (u || t || d) out[p.pid] = { u, t, d };
    }
    return out;
  }
  const ordEff = (G, ins) => Sim.instrTermFor(Lu.lineup(G).slots.filter(x => x != null).map(id => ({ p: G.players[id], ins: ins[id] || null })));
  function orders() {
    const G = G_(), t = me(), ins = t.instr || {}, st = Lu.lineup(G).slots, rot = Adv.rotation(G, G.userTid), ps = App.ranked(G, G.userTid).sort((a, b) => (st.includes(b.pid) - st.includes(a.pid)) || (rot.minutes[b.pid] || 0) - (rot.minutes[a.pid] || 0));
    const now = ordEff(G, ins), adv = adviseOrders(G), best = ordEff(G, adv), n = ps.filter(p => { const o = ordOf(t, p); return o.u || o.t || o.d; }).length, ok = 'utd'.includes(App.ui.tabs.ordK || '-') ? App.ui.tabs.ordK : 'u';
    const cell = (p, [k, l, , names]) => { const v = ordOf(t, p)[k]; return `<td class="c k-${k}"><span class="seg ord" role="group" aria-label="${esc(p.name)} ${l}">${[-1, 0, 1].map(x => `<button class="${v === x ? 'on' : ''}" aria-pressed="${v === x}" data-act="ord" data-pid="${p.pid}" data-k="${k}" data-v="${x}">${names[x + 1]}</button>`).join('')}</span></td>`; };
    App.head({ sub: n ? `지시한 선수 ${n}명 · 주전 기준 100포제션당 ${eff(now)}점` : '지시 없음 — 선수들이 성향대로 뜁니다', acts: `<button class="btn sm" data-act="ordAdvise">${I('whistle')}코치 추천대로</button>${n ? '<button class="btn sm" data-act="ordClear">모두 지우기</button>' : ''}` });
    return `<div class="kpis" style="margin-bottom:10px"><div><h3>지금 지시의 효과</h3><b class="${now > 0.05 ? 'goodtx' : now < -0.05 ? 'badtx' : ''}">${eff(now)}</b><div class="small muted">주전 다섯, 100포제션당 득점</div></div><div><h3>코치 추천을 따르면</h3><b>${eff(best)}</b><div class="small muted">${best > now + 0.05 ? '더 나아집니다' : '지금과 비슷하거나 못합니다'}</div></div><div><h3>공격 1옵션</h3><b style="font-size:15px;line-height:1.6">${esc(ps.filter(p => st.includes(p.pid)).sort((a, b) => b.t.usg - a.t.usg)[0]?.name || '-')}</b><div class="small muted">주전 중 공격 점유 최고</div></div></div>
      <div class="show-m" style="margin-bottom:8px">${App.seg('ordK', ORD.map(o => [o[0], o[1]]), ok)}</div>
      <section class="card tight"><div class="tw"><table class="t ordt" data-k="${ok}"><thead><tr><th>선수</th><th class="c">능력</th><th class="hide-m">유형</th><th class="c k-u" title="${ORD[0][2]}">공격 점유</th><th class="c k-t">3점<span class="hide-m"> 능력</span></th><th class="c k-t" title="${ORD[1][2]}">3점 슛</th><th class="c k-d">마무리<span class="hide-m"> 능력</span></th><th class="c k-d" title="${ORD[2][2]}">돌파</th></tr></thead><tbody>
      ${ps.map(p => `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}${App.flags(p, true)}<div class="show-m small muted">${App.roleTxt(p)}</div></td><td class="c">${App.ovr(p.ovr)}</td><td class="small hide-m">${App.roleTxt(p)}</td>${cell(p, ORD[0])}<td class="c k-t">${App.attrCell(p, 'tp')}</td>${cell(p, ORD[1])}<td class="c k-d">${App.attrCell(p, 'ins')}</td>${cell(p, ORD[2])}</tr>`).join('')}</tbody></table></div></section>
      <div class="note" style="margin-top:10px">공격 점유를 늘리면 그 선수가 슛을 더 많이 던지고, 줄이면 동료에게 돌아갑니다. 3점과 돌파는 <b>그 능력이 평균보다 좋을 때만</b> 늘리는 편이 이득입니다. 지시는 우리 팀 모든 경기에 바로 적용됩니다.</div>`;
  }
  A.ord = el => {
    const t = me(), id = +el.dataset.pid, p = G_().players[id]; t.instr = t.instr || {};
    const o = ordOf(t, p); o[el.dataset.k] = +el.dataset.v;
    if (o.u || o.t || o.d) t.instr[id] = o; else delete t.instr[id];
    App.rerender();
  };
  A.ordAdvise = () => { me().instr = adviseOrders(G_()); App.toast('코치 추천 지시를 내렸습니다'); App.rerender(); };
  A.ordClear = () => { me().instr = {}; App.toast('개인 지시를 모두 지웠습니다'); App.rerender(); };

  // ---------- 상대 분석 ----------
  function opponent(tid) {
    const G = G_(), ng = Season.nextUserGame(G), nx = ng ? (ng.h === G.userTid ? ng.a : ng.h) : null;
    const opp = tid !== undefined && G.teams[+tid] && +tid !== G.userTid ? +tid : nx;
    App.head({ sub: nx !== null ? `다음 상대: ${esc(G.teams[nx].ko)} (${U.fmtDateShort(ng.date)})` : '남은 경기가 없습니다' });
    const soon = []; for (const g of App.myGames()) { if (g.played) continue; const o = g.h === G.userTid ? g.a : g.h; if (!soon.includes(o)) soon.push(o); if (soon.length >= 6) break; }
    if (nx !== null && !soon.includes(nx)) soon.unshift(nx);
    const pick = `<div class="fbar"><label>상대 <select data-change="oppPick" aria-label="분석할 팀">${G.teams.filter(t => t.tid !== G.userTid).sort((a, b) => a.ko.localeCompare(b.ko, 'ko')).map(t => `<option value="${t.tid}" ${t.tid === opp ? 'selected' : ''}>${esc(t.ko)}</option>`).join('')}</select></label>${soon.length ? '<span class="small muted">다가오는 상대</span>' + soon.slice(0, 6).map(o => `<a href="#/tactics/opponent/${o}" title="${esc(G.teams[o].ko)}">${App.tchip(G.teams[o])}</a>`).join('') : ''}</div>`;
    if (opp === null) return pick + `<div class="card">${App.empty('분석할 상대가 없습니다')}</div>`;
    const t = G.teams[opp], ts = App.teamStats(), a = ts.find(x => x.tid === G.userTid), b = ts.find(x => x.tid === opp), n = ts.length;
    const cmp = a && b && a.gp >= 3 && b.gp >= 3 ? `<div class="mhead" style="margin-bottom:8px"><div class="mt l"><span class="tbadge" style="${App.tstyle(me())}">${esc(me().abbr)}</span></div><div class="mv"><span class="muted small">경기당 기록</span></div><div class="mt r"><span class="tbadge" style="${App.tstyle(t)}">${esc(t.abbr)}</span></div></div><div class="cmps" style="margin-top:0">${[['득점', 'pts'], ['실점', 'opp', 1], ['템포', 'pace'], ['슛 효율(eFG%)', 'efg'], ['3점 시도', 'tpa'], ['3점 성공률', 'tpp'], ['리바운드', 'reb'], ['어시스트', 'ast'], ['턴오버', 'tov', 1]].map(([l, k, low]) => App.cmpRow(`${l} <span class="faint">(${a.rank[k]}위·${b.rank[k]}위)</span>`, a[k], b[k], undefined, !!low)).join('')}</div>` : App.empty('두 팀 모두 세 경기를 치르면 기록을 비교합니다');
    const h2h = App.myGames().filter(g => g.played && (g.h === opp || g.a === opp)).slice(-6).reverse();
    const ps = App.ranked(G, opp).slice(0, 9);
    const roster = `<div class="tw"><table class="t"><thead><tr><th>선수</th><th class="c hide-m">포지션</th><th class="c">능력</th><th class="hide-m">유형</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th><th class="r">평점</th></tr></thead><tbody>${ps.map(p => { const l = App.line(p); return `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}${App.flags(p)}<div class="show-m small muted">${p.pos} · ${App.roleTxt(p)}</div></td><td class="c hide-m">${p.pos}</td><td class="c">${App.ovr(p.ovr)}</td><td class="small hide-m">${App.roleTxt(p)}</td><td class="r">${App.pg(l, 'pts')}</td><td class="r">${l && l.gp ? ((l.orb + l.drb) / l.gp).toFixed(1) : '-'}</td><td class="r">${App.pg(l, 'ast')}</td><td class="r">${l && l.gp ? App.ratTxt(l.rat / l.gp) : '-'}</td></tr>`; }).join('')}</tbody></table></div>`;
    const avgA = tid2 => { const q = App.ranked(G, tid2).slice(0, 8); return Dyn.AXES.map((_, i) => Math.round(U.avg(q.map(p => Dyn.axesOf(p)[i])) / 5 * 10) / 10); };
    const radar = Ch.box('radar', { axes: Dyn.AXES.map(x => x[1]), max: 16, series: [{ name: me().ko, cls: 's1', values: avgA(G.userTid) }, { name: t.ko, cls: 's2', values: avgA(opp) }] }, { h: 270, label: '두 팀 로테이션 능력 비교' });
    return `${pick}<div class="cols"><div class="stack">${App.panel('수석 코치 분석', App.matchupHtml(opp), { ic: 'whistle' })}${App.panel(`${esc(t.ko)} 주요 선수`, roster, { cls: 'tight', ic: 'users', r: `<a class="lnk" href="#/team/${opp}">팀 화면 ›</a>` })}</div>
      <div class="stack">${App.panel('기록 비교', cmp, { ic: 'chart', r: a && b ? `괄호는 리그 순위(${n}팀)` : '' })}${App.panel('로테이션 능력 비교', radar, { ic: 'target', r: '상위 8명 평균' })}
      ${App.panel('이번 시즌 맞대결', h2h.length ? `<table class="t"><tbody>${h2h.map(g => `<tr><td class="num">${U.fmtDateShort(g.date)}</td><td>${App.siteTxt(g, G.userTid)}</td><td>${App.resLink(g, G.userTid)} ${App.gameTag(g)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small" style="margin:0">아직 만나지 않았습니다.</p>', { ic: 'history' })}</div></div>`;
  }
  A.oppPick = el => App.go('#/tactics/opponent/' + el.value);

  S.tactics = (tab, arg) => tab === 'rotation' ? rotation() : tab === 'orders' ? orders() : tab === 'opponent' ? opponent(arg) : board();
})();
