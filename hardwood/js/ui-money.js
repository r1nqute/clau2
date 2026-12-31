// 돈: 재정·계약 · 자금·예산 · 리그 재정 · 재정 규정 / 다른 화면에서 함께 쓰는 연봉 표시와 트레이드 돈 계산표
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, AI = HM.AI, App = HM.App, I = HM.Icon, Ch = HM.Charts;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G, cyOf = () => AI.capYear(App.G), my = () => App.G.teams[App.G.userTid];
  const kpis = rows => `<div class="kpis">${rows.map(([a, b, d, cls]) => `<div><h3>${a}</h3><b class="${cls || ''}">${b}</b><div class="small muted">${d || '&nbsp;'}</div></div>`).join('')}</div>`;
  // 백만 달러는 소수 한 자리까지(총액), 규정 금액은 끝자리까지
  const m1 = k => k === undefined || k === null || Number.isNaN(k) ? '-' : Math.abs(k) >= 100000 ? `${k < 0 ? '-' : ''}$${(Math.abs(k) / 1000).toFixed(1)}M` : U.money(k);
  const mx = k => !k ? '$0' : k >= 1000 ? `$${(k / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 })}M` : `$${Math.round(k)}K`;
  App.moneyL = m1;

  // ---------- 연봉 표시 ----------
  App.salOf = (p, y) => { const c = p && p.contract; if (!c) return 0; const k = y ?? cyOf(); return k > c.exp ? (y === undefined ? c.amt : 0) : F.salAt(c, k); };
  App.salTxt = p => !p || !p.contract ? '-' : p.contract.tw ? '투웨이' : U.money(App.salOf(p));
  const OPT = { T: ['구단', 't', '구단 옵션: 이 시즌은 구단이 행사해야 이어집니다'], P: ['선수', 'p', '선수 옵션: 이 시즌은 선수가 남을지 정합니다'] };
  App.optMark = (c, y) => { const o = OPT[F.optAt(c, y)]; return o ? `<span class="optm ${o[1]}" title="${o[2]}">${o[0]}</span>` : ''; };
  const HOW = { min: '최저', bird: '버드 권리', nt: '미드레벨', tp: '사치세 팀 미드레벨', room: '룸 예외', bae: '바이애뉴얼', cap: '캡 여유' };
  App.contractKind = p => { const c = p.contract; return !c ? '' : c.tw ? '투웨이' : c.rookie ? '신인 계약' : HOW[c.how] || (c.amt <= F.minSal(cyOf(), p.yearsPro) * 1.03 ? '최저' : ''); };
  App.contractTxt = p => {
    const c = p.contract; if (!c) return '-';
    if (c.tw) return `투웨이 계약 · ${U.seasonLabel(c.exp)}까지`;
    const o = F.optAt(c, c.exp);
    return `${U.money(App.salOf(p))} · ${U.seasonLabel(c.exp)}까지${o ? `(${o === 'P' ? '선수' : '구단'} 옵션)` : ''}`;
  };
  // 해마다 얼마인지: 선수 화면에서 쓴다
  App.contractYears = p => {
    const c = p.contract, cy = cyOf(); if (!c || c.tw) return '';
    const ys = []; for (let y = Math.min(cy, c.exp); y <= c.exp; y++) ys.push(y);
    const top = Math.max(...ys.map(y => F.salAt(c, y)));
    return `<div class="cyrs">${ys.map(y => `<div><span class="muted">${U.seasonLabel(y)}</span><div class="bar"><i style="width:${Math.max(3, F.salAt(c, y) / top * 100).toFixed(0)}%;background:var(--s1)"></i></div><b class="num">${U.money(F.salAt(c, y))}</b>${App.optMark(c, y)}</div>`).join('')}</div>`;
  };

  // ---------- 기준선 ----------
  // 연봉 총액이 어느 선에 있나
  App.payZone = (y, pay) => !F.hasCap(y) ? ['', '캡 없던 때'] : pay >= F.apron2(y) ? ['bad', '2차 에이프런 초과'] : pay >= F.apron1(y) ? ['bad', y >= 2024 ? '1차 에이프런 초과' : '에이프런 초과'] : pay > F.taxLine(y) ? ['warn', '사치세 팀'] : pay > F.cap(y) ? ['', '캡 초과'] : ['good', '캡 여유'];
  App.zonePill = (y, pay) => { const z = App.payZone(y, pay); return `<span class="pill ${z[0]}">${z[1]}</span>`; };
  const LINES = y => { const out = []; if (F.hasCap(y)) out.push([F.cap(y), '샐러리캡']); if (F.hasTax(y)) out.push([F.taxLine(y), '사치세선']); if (F.apron1(y) < Infinity) out.push([F.apron1(y), y >= 2024 ? '1차 에이프런' : '에이프런']); if (F.apron2(y) < Infinity) out.push([F.apron2(y), '2차 에이프런']); return out; };
  // 눈금 위의 위치로 보여 주는 연봉 총액(점: 지금, 빈 점: 바뀐 뒤, 깃발: 예산)
  App.payGauge = (y, pay, o = {}) => {
    const ln = LINES(y), c = F.cap(y), all = [pay, o.after, o.bud, ...ln.map(x => x[0])].filter(v => v > 0);
    const lo = Math.min(c * 0.94, Math.min(...all) - c * 0.04), hi = Math.max(c * 1.12, Math.max(...all) + c * 0.05), X = v => U.clamp((v - lo) / (hi - lo) * 100, 0, 100);
    const zs = [lo, ...ln.map(x => x[0]), hi], zc = ln.length ? ['z0', 'z1', 'z2', 'z3', 'z4'] : ['z1'];
    const zone = zs.slice(1).map((v, i) => `<i class="${zc[i]}" style="left:${X(zs[i])}%;width:${X(v) - X(zs[i])}%"></i>`).join('');
    const lab = ln.map(([v, t], i) => { const x = X(v); return `<span class="${i % 2 ? 'dn' : 'up'} ${x > 92 ? 'rt' : x < 8 ? 'lt' : ''}" style="left:${x}%"><b>${t}</b>${m1(v)}</span>`; }).join('');
    return `<div class="pgauge" role="img" aria-label="연봉 총액 ${m1(pay)}${ln.map(([v, t]) => `, ${t} ${m1(v)}`).join('')}">${lab}<div class="trk">${zone}${ln.map(([v]) => `<em style="left:${X(v)}%"></em>`).join('')}${o.bud ? `<u style="left:${X(o.bud)}%" title="연봉 예산 ${m1(o.bud)}"></u>` : ''}${o.after && Math.abs(o.after - pay) > 1 ? `<s style="left:${X(o.after)}%" title="바뀐 뒤 ${m1(o.after)}"></s>` : ''}<b style="left:${X(pay)}%" title="지금 ${m1(pay)}"></b></div></div>
      <div class="pgleg small muted"><span><i class="now"></i>지금 <b>${m1(pay)}</b></span>${o.after && Math.abs(o.after - pay) > 1 ? `<span><i class="aft"></i>바뀐 뒤 <b>${m1(o.after)}</b></span>` : ''}${o.bud ? `<span><i class="bud"></i>연봉 예산 <b>${m1(o.bud)}</b></span>` : ''}</div>`;
  };
  // 예산 한 줄: 자유계약·트레이드 화면 위에
  App.budgetKpis = () => {
    const G = G_(), y = cyOf(), b = F.budget(G), pay = AI.payroll(G, G.userTid), left = b.pay - pay, x = F.exc(G, G.userTid, y);
    return [['연봉 예산', left > 0 ? U.money(left) : '없음', `${m1(b.pay)} 중 남은 돈`, left > 0 ? 'goodtx' : 'badtx'], ['트레이드 현금', U.money(b.cash), `리그 한도 ${U.money(F.cashLimit(y))}${x.sent ? ` · 보냄 ${U.money(x.sent)}` : ''}`]];
  };

  // ---------- 계약표(해마다) ----------
  App.contractTable = (tid, o = {}) => {
    const G = G_(), cy = cyOf(), t = G.teams[tid], ps = L.roster(G, tid).sort((a, b) => App.salOf(b, cy) - App.salOf(a, cy) || b.ovr - a.ovr), end = Math.max(cy + 3, Math.min(cy + 5, Math.max(cy, ...ps.map(p => p.contract ? p.contract.exp : 0)))), years = [];
    for (let y = cy; y <= end; y++) years.push(y);
    const dead = (G.dead || []).filter(d => d.tid === tid && d.exp >= cy), totals = years.map(y => F.payroll(G, tid, y)), dn = { stretch: '나눠 내기', buyout: '바이아웃' };
    const tag = p => { const k = App.contractKind(p); return ['투웨이', '신인 계약', '최저'].includes(k) ? ` <span class="pill">${k.replace(' 계약', '')}</span>` : ''; };
    const cell = (p, y) => { const c = p.contract; return c && c.exp >= y && F.salAt(c, y) ? `<td class="r ${c.exp === y ? 'lasty' : ''}">${App.optMark(c, y)}${U.money(F.salAt(c, y))}</td>` : `<td class="r faint">${c && c.tw && c.exp >= y ? '투웨이' : '-'}</td>`; };
    const row = (label, f, cls) => `<tr><td class="muted">${label}</td><td class="hide-m"></td><td></td>${years.map((y, i) => { const v = f(y) - totals[i]; return `<td class="r ${cls ? cls(v) : v >= 0 ? 'goodtx' : 'badtx'}">${Number.isFinite(v) ? (v >= 0 ? U.money(v) : `-${U.money(-v)}`) : '-'}</td>`; }).join('')}${o.own ? '<td></td>' : ''}</tr>`;
    return `<div class="tw stick"><table class="t ctab"><thead><tr><th>선수</th><th class="r hide-m">나이</th><th class="c">능력</th>${years.map(y => `<th class="r">${U.seasonLabel(y)}</th>`).join('')}${o.own ? '<th></th>' : ''}</tr></thead><tbody>
      ${ps.map(p => `<tr data-pid="${p.pid}"><td>${App.plink(p)}${tag(p)}</td><td class="r hide-m">${P.age(p, cy)}</td><td class="c">${App.ovr(p.ovr)}</td>${years.map(y => cell(p, y)).join('')}${o.own ? `<td class="r"><button class="btn sm" data-act="release" data-pid="${p.pid}">방출</button></td>` : ''}</tr>`).join('')}
      ${dead.map(d => `<tr><td class="muted">${esc(d.name)} <span class="pill">방출${dn[d.mode] ? ` · ${dn[d.mode]}` : ''}</span></td><td class="hide-m"></td><td></td>${years.map(y => `<td class="r muted">${d.exp >= y ? U.money(F.salAt(d, y)) : '-'}</td>`).join('')}${o.own ? '<td></td>' : ''}</tr>`).join('')}
      <tr class="sum"><td>합계</td><td class="hide-m"></td><td></td>${totals.map(v => `<td class="r"><b>${m1(v)}</b></td>`).join('')}${o.own ? '<td></td>' : ''}</tr>
      ${F.hasCap(cy) ? row('샐러리캡까지', y => F.cap(y)) : ''}${F.hasTax(cy) ? row('사치세선까지', y => F.taxLine(y)) : ''}</tbody></table></div>`;
  };

  // ---------- 재정·계약 ----------
  S.finance = tab => tab === 'money' ? funds() : tab === 'league' ? league() : tab === 'rules' ? rules() : contracts();
  function contracts() {
    const G = G_(), cy = cyOf(), t = my(), ps = L.roster(G, t.tid), pay = F.payroll(G, t.tid, cy), b = F.budget(G), z = App.payZone(cy, pay), tax = F.taxFor(G, t.tid, cy), cap = F.cap(cy), hr = F.hardRoom(G, t.tid, cy, pay);
    App.head({ sub: `${U.seasonLabel(cy)} 연봉 ${m1(pay)} · ${z[1]}`, acts: `<a class="btn sm hide-m" href="#/fa">${I('pen')}자유계약</a>` });
    const best = F.tools(G, t.tid).filter(e => e.k !== 'min' && e.left > 0).sort((a, c) => c.left - a.left)[0], left = b.pay - pay;
    const kp = [['연봉 총액', m1(pay), pay > cap ? `캡 ${U.money(pay - cap)} 초과` : `캡 여유 ${U.money(cap - pay)}`],
      ['연봉 예산', m1(b.pay), left < 0 ? `${U.money(-left)} 초과` : hr < left ? `하드캡까지 ${U.money(hr)}` : `남은 예산 ${U.money(left)}`, left >= 0 ? '' : 'badtx'],
      F.hasTax(cy) ? ['예상 사치세', tax ? U.money(tax) : '없음', tax ? `사치세선 ${U.money(pay - F.taxLine(cy))} 초과${F.repeater(t, cy) ? ' · 누진 세율' : ''}` : `${U.money(F.taxLine(cy) - pay)} 남음`, tax ? 'badtx' : ''] : ['사치세', '없음', cy < 2003 ? '2002-03 시즌에 생김' : '이 시즌은 걷지 않음'],
      ['쓸 수 있는 예외', best ? U.money(best.left) : '최저 연봉만', best ? best.name : '예산과 캡을 비우면 늘어납니다'], ['트레이드 현금', U.money(b.cash), '선수와 함께 보낼 수 있는 돈']];
    const years = [0, 1, 2, 3, 4].map(i => cy + i), tot = years.map(y => F.payroll(G, t.tid, y)), max = Math.max(...tot, ...years.map(y => F.cap(y))) * 1.03;
    const bars = Ch.bars(years.map((y, i) => ({ label: U.seasonLabel(y), v: tot[i], txt: m1(tot[i]), cls: 's1', ref: F.cap(y), sub: `${ps.filter(p => p.contract && p.contract.exp >= y).length}명` })), { max });
    const real = G.startYear >= 2027 && globalThis.HM_DATA.now && globalThis.HM_DATA.now.money;
    return `${optionPanel()}${resignPanel()}${kpis(kp)}<div class="cols" style="margin-top:10px"><section class="card tight"><h2>${I('pen')}계약 현황<span class="r">${ps.length}/15명</span></h2>${App.contractTable(t.tid, { own: true })}</section>
      <div class="stack">${App.panel('리그 기준선과 우리 연봉', App.payGauge(cy, pay, { bud: b.pay }), { ic: 'ladder', r: App.more('finance/rules', '규정') })}
      ${App.panel('이미 확정된 연봉', bars + '<p class="small muted" style="margin:8px 0 0">세로 선은 그 시즌의 샐러리캡(앞날은 해마다 5% 오른다고 본 예상)입니다.</p>', { ic: 'chart' })}
      <div class="note"><span class="optm p">선수</span> 선수 옵션, <span class="optm t">구단</span> 구단 옵션이 있는 시즌입니다. 노란 밑줄은 계약의 마지막 시즌입니다.<br>${real ? '게임을 시작할 때의 계약은 2026-27 시즌의 <b>실제 계약</b>(해마다 연봉과 옵션)이고, 그 뒤의 계약은 게임 안에서 맺은 것입니다.' : '옛 시즌의 계약은 선수 능력과 그 시즌의 실제 샐러리캡·리그 평균 연봉으로 추정했습니다.'}</div></div></div>`;
  }
  // 구단 옵션을 정할 선수(재계약 기간)
  function optionPanel() {
    const G = G_(), y = G.season + 1; if (G.phase !== 'resign') return '';
    const list = L.roster(G, G.userTid).filter(p => F.optAt(p.contract, y) === 'T'); if (!list.length) return '';
    return `<section class="card tight pinned" style="margin-bottom:10px"><h2>${I('flag')}구단 옵션 결정<span class="r">정하지 않고 넘어가면 행사한 것으로 봅니다</span></h2>${App.table('options', [
      { k: 'name', label: '이름', f: p => App.plink(p), v: p => p.name }, { k: 'pos', label: '포지션', cls: 'c' }, { k: 'age', label: '나이', cls: 'r', v: p => P.age(p, y), f: p => P.age(p, y) },
      { k: 'ovr', label: '능력', cls: 'c', v: p => p.ovr, f: p => App.ovr(p.ovr) }, { k: 'pot', label: '잠재력', cls: 'c', v: p => P.potShown(p, G), f: p => App.stars(P.potShown(p, G)) },
      { k: 'amt', label: `${U.seasonLabel(y)} 연봉`, cls: 'r', v: p => F.salAt(p.contract, y), f: p => `<b>${U.money(F.salAt(p.contract, y))}</b>` }, { k: 'mv', label: '시장 가치', cls: 'r', v: p => F.marketValue(p, y, P.age(p, y)), f: p => U.money(F.marketValue(p, y, P.age(p, y))) },
      { k: 'say', label: '코치 의견', cls: 'c', nosort: true, f: p => AI.optionWorth(G, p, y) ? '<span class="pill good">행사</span>' : '<span class="pill warn">포기</span>' },
      { k: 'act', label: '', nosort: true, f: p => `<span class="acts col"><button class="btn sm pri" data-act="optTake" data-pid="${p.pid}">행사</button><button class="btn sm" data-act="optDrop" data-pid="${p.pid}">포기</button></span>` },
    ], list, { sort: { k: 'amt', dir: -1 }, stick: true, phone: ['amt', 'ovr', 'say'] })}</section>`;
  }
  A.optTake = el => { const G = G_(), p = G.players[+el.dataset.pid]; if (!p) return; AI.takeOption(p, G.season + 1); App.toast(`${p.name}: 구단 옵션을 행사했습니다`); App.autosave(); App.rerender(); };
  A.optDrop = async el => {
    const G = G_(), y = G.season + 1, p = G.players[+el.dataset.pid]; if (!p) return;
    if (!await App.confirm('구단 옵션 포기', `<b>${esc(p.name)}</b> 선수의 ${U.seasonLabel(y)} 시즌 연봉 ${U.money(F.salAt(p.contract, y))}을 내지 않습니다. 계약이 끝나 재계약 대상이 되고, 다시 계약하지 않으면 시장으로 나갑니다.`, '포기')) return;
    AI.dropOption(p, y); App.toast(`${p.name}: 구단 옵션을 포기했습니다`); App.autosave(); App.rerender();
  };
  function resignPanel() {
    const G = G_(), t = my(), cy = cyOf(); if (G.phase !== 'resign') return '';
    const exp = L.roster(G, t.tid).filter(p => p.contract && p.contract.exp <= G.season);
    return `<section class="card tight pinned" style="margin-bottom:10px"><h2>${I('pen')}재계약 대상<span class="r">다음 단계로 넘어가면 재계약하지 않은 선수는 자유계약 선수가 됩니다</span></h2>${exp.length ? App.table('resign', [
      { k: 'name', label: '이름', f: p => App.plink(p), v: p => p.name }, { k: 'pos', label: '포지션', cls: 'c' }, { k: 'age', label: '나이', cls: 'r', v: p => P.age(p, cy), f: p => P.age(p, cy) },
      { k: 'st', label: '위상', cls: 'c', nosort: true, f: p => App.statusPill(p) }, { k: 'ovr', label: '능력', cls: 'c', v: p => p.ovr, f: p => App.ovr(p.ovr) }, { k: 'pot', label: '잠재력', cls: 'c', v: p => P.potShown(p, G), f: p => App.stars(P.potShown(p, G)) },
      { k: 'cur', label: '지난 연봉', cls: 'r', v: p => App.salOf(p), f: p => App.salTxt(p) }, { k: 'ask', label: '요구(첫해)', cls: 'r', v: p => AI.asking(G, p).amt, f: p => { const a = AI.asking(G, p); return `<b>${U.money(a.amt)}</b> × ${a.yrs}년`; } },
      { k: 'mor', label: '사기', cls: 'c', v: p => p.morale ?? 60, f: p => App.moraleIcon(p) }, { k: 'act', label: '', nosort: true, f: p => `<span class="acts col"><button class="btn sm pri" data-act="negotiate" data-pid="${p.pid}">협상</button><button class="btn sm" data-act="letGo" data-pid="${p.pid}">보내기</button></span>` },
    ], exp, { sort: { k: 'ovr', dir: -1 }, stick: true, phone: ['ovr', 'ask'] }) : App.empty('재계약을 기다리는 선수가 없습니다')}<div class="row" style="padding:9px 10px"><button class="btn pri" data-act="cont" data-mode="next">재계약 마치고 자유계약 시장 열기</button></div></section>`;
  }

  // ---------- 자금·예산 ----------
  const chance = p => p >= 0.62 ? ['good', '높음'] : p >= 0.38 ? ['warn', '반반'] : ['bad', '낮음'];
  function funds() {
    const G = G_(), t = my(), y = cyOf(), b = F.budget(G), pay = F.payroll(G, t.tid, y), left = b.pay - pay, x = F.exc(G, t.tid, y), lim = F.cashLimit(y), r = F.shiftRange(G), hr = F.hardRoom(G, t.tid, y, pay);
    App.head({ sub: `${U.seasonLabel(y)} · 연봉 예산 ${m1(b.pay)} · 트레이드 현금 ${U.money(b.cash)}` });
    const fund = `<div class="funds"><div class="fund"><h3>연봉 예산</h3><b>${m1(b.pay)}</b><span class="small muted">${esc(b.txt)}${b.over ? ' · 이미 맺은 계약까지 인정' : ''}</span>
        <div class="bar big"><i style="width:${Math.min(100, pay / b.pay * 100).toFixed(1)}%;background:var(--${left < 0 ? 'bad' : left < F.cap(y) * 0.03 ? 'warn' : 's1'})"></i></div>
        <div class="row small"><span>쓴 돈 <b>${m1(pay)}</b></span><span class="sp"></span><span class="${left >= 0 ? 'goodtx' : 'badtx'}">${left >= 0 ? `남은 돈 <b>${U.money(left)}</b>` : `<b>${U.money(-left)}</b> 초과`}</span></div>${hr < left ? `<div class="small warntx" style="margin-top:4px">하드캡에 걸려 이번 시즌은 ${U.money(hr)}까지만 더 늘릴 수 있습니다</div>` : ''}</div>
      <div class="fund"><h3>트레이드 현금</h3><b>${U.money(b.cash)}</b><span class="small muted">트레이드에 얹어 보낼 수 있는 돈</span>
        <div class="cash2"><div><span class="small">이번 시즌 보낸 현금</span><div class="bar"><i style="width:${(x.sent / lim * 100).toFixed(0)}%;background:var(--s2)"></i></div><span class="small muted">${U.money(x.sent)} / ${U.money(lim)}</span></div><div><span class="small">이번 시즌 받은 현금</span><div class="bar"><i style="width:${(x.recv / lim * 100).toFixed(0)}%;background:var(--s1)"></i></div><span class="small muted">${U.money(x.recv)} / ${U.money(lim)}</span></div></div></div></div>`;
    const ask = k => { const done = b.asked[k], c = chance(F.askChance(G, k)); return `<div class="askb"><div><b>${k === 'pay' ? '연봉 예산 증액' : '트레이드 현금 증액'}</b><div class="small muted">${done ? (done === 'yes' ? '이번 시즌에 이미 늘려 받았습니다' : '이번 시즌에는 거절당했습니다') : `받아들여질 가능성 <span class="pill ${c[0]}">${c[1]}</span>`}</div></div><button class="btn sm pri" data-act="askBudget" data-k="${k}" ${done ? 'disabled' : ''}>요청</button></div>`; };
    const shift = r.hi - r.lo >= 50 ? `<p class="small muted" style="margin:0 0 8px">연봉 예산과 트레이드 현금은 서로 옮길 수 있습니다. 왼쪽으로 밀면 연봉 예산이, 오른쪽으로 밀면 트레이드 현금이 늘어납니다.</p>
      <input type="range" id="fundR" min="${Math.round(r.lo)}" max="${Math.round(r.hi)}" step="50" value="0" style="width:100%" data-input="fundShift" aria-label="예산 조정"><div class="row small" style="margin-top:4px"><span>연봉 예산 <b id="fundP">${m1(b.pay)}</b></span><span class="sp"></span><span>트레이드 현금 <b id="fundC">${U.money(b.cash)}</b></span></div><div class="row" style="margin-top:9px;justify-content:flex-end"><button class="btn sm pri" data-act="fundApply" id="fundOk" disabled>이대로 옮기기</button></div>` : '<p class="small muted" style="margin:0">남은 연봉 예산도 트레이드 현금도 없어 옮길 돈이 없습니다.</p>';
    const tl = F.tools(G, t.tid), own = [{ name: '버드 권리(자기 선수 재계약)', left: null, full: null, yrs: 5, why: '캡을 넘어도 됩니다' }];
    const toolT = `<table class="t"><thead><tr><th>방법</th><th class="r">남은 금액</th><th class="r">최대 기간</th><th class="hide-m">설명</th></tr></thead><tbody>${tl.concat(own).map(e => { const why = e.why || (e.k === 'cap' ? '캡까지 남은 만큼 자유롭게' : e.k === 'min' ? '언제나 가능' : e.left < e.full ? `${U.money(e.full)} 가운데 남은 금액` : '아직 쓰지 않았습니다'); return `<tr><td class="wrap"><b>${e.name}</b><div class="show-m small muted">${why}</div></td><td class="r ${e.left === null ? '' : e.left > 0 ? 'goodtx' : 'faint'}">${e.left === null ? '최고 연봉까지' : e.left > 0 ? U.money(e.left) : '없음'}</td><td class="r">${e.yrs}년</td><td class="small muted wrap hide-m">${why}</td></tr>`; }).join('')}</tbody></table>`;
    const tp = (t.tpe || []).slice().sort((p, q) => q.a - p.a), tpT = tp.length ? `<table class="t"><thead><tr><th class="r">금액</th><th>생긴 까닭</th><th class="r">만료</th></tr></thead><tbody>${tp.map(e => `<tr><td class="r"><b>${U.money(e.a)}</b></td><td class="small">${esc(e.n || '-')} 트레이드</td><td class="r small">${U.fmtDateShort(e.u)} <span class="muted">${U.dayDiff(G.date, e.u)}일</span></td></tr>`).join('')}</tbody></table>` : App.empty('가진 트레이드 예외가 없습니다', '받는 연봉보다 많이 보내는 트레이드를 하면 1년짜리 예외가 생깁니다');
    const now = x.hard ? `<div class="chk no" style="margin:0 0 8px">${I('warn', 'sm')}이번 시즌은 ${x.hard === 1 ? '1차' : '2차'} 에이프런(${m1(x.hard === 1 ? F.apron1(y) : F.apron2(y))})을 넘을 수 없습니다(하드캡)</div>` : '';
    return `${fund}<div class="cols" style="margin-top:10px"><div class="stack">
        ${App.panel('리그 기준선과 우리 연봉', App.payGauge(y, pay, { bud: b.pay }), { ic: 'ladder' })}
        ${App.panel('계약에 쓸 수 있는 방법', now + toolT, { ic: 'pen', cls: 'tight', r: App.more('finance/rules', '규정 보기') })}
        ${App.panel('트레이드 예외', tpT, { ic: 'swap', cls: tp.length ? 'tight' : '', r: tp.length ? `${tp.length}건` : '' })}
        ${pastPanel(t)}
      </div><div class="stack">
        ${App.panel('예산 옮기기', shift, { ic: 'swap' })}
        ${App.panel('이사회에 요청', ask('pay') + ask('cash') + '<p class="small muted" style="margin:8px 0 0">항목마다 시즌에 한 번 요청할 수 있습니다. 거절당하면 신뢰도가 2점 떨어지고, 연봉 예산을 늘려 받고도 목표를 이루지 못하면 시즌 평가에서 4점 더 깎입니다.</p>', { ic: 'club' })}
        ${App.panel(`${U.seasonLabel(G.season)} 예상 손익`, App.ledgerHtml(t.tid), { ic: 'coin', cls: 'tight', r: '시즌이 끝나면 정산합니다' })}
      </div></div>`;
  }
  // 손익표: 수입과 지출을 항목별로
  const INC = [['tv', '전국 중계권 분배금'], ['gate', '입장 수입'], ['local', '지역 중계'], ['spon', '스폰서'], ['etc', '상품·경기장 수입'], ['po', '플레이오프 홈경기'], ['share', '리그 수입 나누기'], ['taxShare', '사치세 분배금'], ['cashIn', '트레이드로 받은 현금']];
  const OUT = [['pay', '선수 연봉'], ['tax', '사치세'], ['floor', '최저 연봉 총액 미달분'], ['opex', '구단 운영비'], ['cashOut', '트레이드로 보낸 현금']];
  App.ledgerHtml = (tid, bk) => {
    const L1 = bk || F.ledger(G_(), tid), top = Math.max(...INC.concat(OUT).map(([k]) => Math.abs(L1[k] || 0)));
    const row = ([k, l], s) => { const v = L1[k]; if (!v) return ''; const plus = (s > 0) === (v > 0); return `<tr><td>${l}</td><td class="lbar"><div class="bar"><i style="width:${(Math.abs(v) / top * 100).toFixed(1)}%;background:var(--${s > 0 ? 's1' : 's2'})"></i></div></td><td class="r ${plus ? '' : 'badtx'}">${plus ? '+' : '-'}${U.money(Math.abs(v))}</td></tr>`; };
    return `<table class="t ledg"><tbody><tr class="sum"><td>수입</td><td></td><td class="r">${m1(L1.rev)}</td></tr>${INC.map(r => row(r, 1)).join('')}<tr class="sum"><td>지출</td><td></td><td class="r">${m1(L1.exp)}</td></tr>${OUT.map(r => row(r, -1).replace('+$', '-$')).join('')}<tr class="sum"><td>손익</td><td></td><td class="r"><b class="${L1.net >= 0 ? 'goodtx' : 'badtx'}">${L1.net >= 0 ? '+' : '-'}${m1(Math.abs(L1.net))}</b></td></tr></tbody></table>`;
  };
  function pastPanel(t) {
    const hist = Object.entries(t.seasons).filter(([, r]) => r.rev).sort((a, b) => b[0] - a[0]).slice(0, 10); if (!hist.length) return App.panel('지난 시즌 손익', App.empty('첫 시즌이 끝나면 정산 결과가 쌓입니다'), { ic: 'history' });
    const asc = hist.slice().reverse();
    const chart = asc.length >= 3 ? Ch.box('line', { x: asc.map(([y]) => U.seasonLabel(+y)), series: [{ name: '수입', cls: 's1', values: asc.map(([, r]) => Math.round(r.rev / 100) / 10) }, { name: '지출', cls: 's2', values: asc.map(([, r]) => Math.round(r.expense / 100) / 10) }] }, { h: 180, xname: '시즌', yname: '백만 달러', label: '시즌별 수입과 지출(백만 달러)', table: false }) : '';
    return App.panel('지난 시즌 손익', `${chart ? `<div style="padding:8px 10px 0">${chart}</div>` : ''}<table class="t"><thead><tr><th>시즌</th><th class="r">수입</th><th class="r">연봉</th><th class="r">사치세</th><th class="r hide-m">지출</th><th class="r">손익</th></tr></thead><tbody>${hist.map(([y, r]) => { const d = r.rev - r.expense, f = r.fin; return `<tr><td>${U.seasonLabel(+y)}</td><td class="r">${m1(r.rev)}</td><td class="r">${f ? m1(f.pay) : '-'}</td><td class="r">${f && f.tax ? U.money(f.tax) : '-'}</td><td class="r hide-m">${m1(r.expense)}</td><td class="r ${d >= 0 ? 'goodtx' : 'badtx'}">${d >= 0 ? '+' : '-'}${U.money(Math.abs(d))}</td></tr>`; }).join('')}</tbody></table>`, { ic: 'history', cls: 'tight' });
  }
  A.fundShift = el => {
    const G = G_(), b = F.budget(G), d = +el.value, p = document.getElementById('fundP'), c = document.getElementById('fundC'), ok = document.getElementById('fundOk');
    if (p) p.textContent = m1(b.pay - d); if (c) c.textContent = U.money(b.cash + d); if (ok) ok.disabled = Math.abs(d) < 25;
  };
  A.fundApply = () => {
    const el = document.getElementById('fundR'); if (!el) return;
    const v = F.shiftBudget(G_(), +el.value); App.toast(v > 0 ? `연봉 예산 ${U.money(v)}을 트레이드 현금으로 옮겼습니다` : `트레이드 현금 ${U.money(-v)}을 연봉 예산으로 옮겼습니다`, 3000);
    App.autosave(); App.rerender();
  };
  A.askBudget = el => {
    const G = G_(), k = el.dataset.k, neg = App.modalOpen && App.neg ? Object.assign({}, App.neg) : null, r = F.askBudget(G, k), what = k === 'pay' ? '연봉 예산' : '트레이드 현금', b = F.budget(G);
    if (r.done) { App.toast('이번 시즌에는 이미 요청했습니다'); return; }
    App.autosave();
    if (neg) { App.toast(r.ok ? `이사회가 연봉 예산을 ${U.money(r.add)} 늘려 주었습니다` : '이사회가 거절했습니다(신뢰도 -2)', 3500); App.neg = neg; App.negDraw && App.negDraw(); return; }
    App.modal(r.ok ? '이사회가 받아들였습니다' : '이사회가 거절했습니다', r.ok ? `<p>${what}을 <b>${U.money(r.add)}</b> 늘려 주기로 했습니다. 이제 <b>${k === 'pay' ? m1(b.pay) : U.money(b.cash)}</b>까지 쓸 수 있습니다.</p>${k === 'pay' ? `<p class="small muted">대신 이번 시즌 목표(${esc((G.board.exp && G.board.exp.txt) || '-')})를 이루지 못하면 신뢰도가 4점 더 떨어집니다.</p>` : ''}` : `<p>지금 성적과 신뢰도로는 ${what}을 더 줄 수 없다고 합니다.</p><p class="small muted">신뢰도가 2점 떨어졌습니다. 다음 시즌에 다시 요청할 수 있습니다.</p>`, '<button class="btn pri" data-act="closeModal">확인</button>');
    App.rerender();
  };

  // ---------- 리그 재정 ----------
  function league() {
    const G = G_(), y = cyOf(), act = G.teams.filter(t => !(t.since > y)), rows = act.map(t => {
      const pay = F.payroll(G, t.tid, y), x = F.exc(G, t.tid, y), tl = F.tools(G, t.tid, pay), ex = tl.filter(e => !['min', 'cap'].includes(e.k)).sort((a, b) => b.left - a.left)[0];
      return { t, pay, room: F.cap(y) - pay, tax: F.taxFor(G, t.tid, y, pay), z: App.payZone(y, pay), ex: ex ? ex.left : 0, exn: ex ? ex.name : '', tpe: Math.max(0, ...(t.tpe || []).map(e => e.a)), ntpe: (t.tpe || []).length, cash: F.cashLimit(y) - x.sent, hard: x.hard, next: F.payroll(G, t.tid, y + 1), rep: F.repeater(t, y) };
    });
    const payers = rows.filter(r => r.tax > 0), pool = U.sum(rows.map(r => r.tax)), top = Math.max(...rows.map(r => r.pay)), under = rows.filter(r => r.room > 0), share = payers.length ? pool * (y >= 2012 ? 0.5 : 1) / Math.max(1, rows.length - payers.length) : 0;
    App.head({ sub: `${U.seasonLabel(y)} · 평균 연봉 ${m1(U.avg(rows.map(r => r.pay)))}` });
    const kp = [['평균 연봉 총액', m1(U.avg(rows.map(r => r.pay))), `우리 ${rows.filter(r => r.pay > F.payroll(G, G.userTid, y)).length + 1}위`], ['캡 여유 구단', `${under.length}곳`, under.length ? under.sort((a, b) => b.room - a.room).slice(0, 3).map(r => r.t.abbr).join(', ') : '없음'],
      F.hasTax(y) ? ['사치세 구단', `${payers.length}곳`, `모두 ${U.money(pool)}`] : ['사치세', '없음', y < 2003 ? '2002-03 시즌에 생김' : '이 시즌은 걷지 않음'], F.hasTax(y) ? ['안 내는 구단의 몫', share ? U.money(share) : '-', '사치세를 똑같이 나눔'] : null].filter(Boolean);
    return `${kpis(kp)}<section class="card tight" style="margin-top:10px">${App.table('lgfin', [
      { k: 'name', label: '구단', f: r => `${App.tchip(r.t)} <a class="lnk" href="#/team/${r.t.tid}/finance">${App.tko(r.t)}</a>`, v: r => r.t.ko },
      { k: 'pay', label: '연봉 총액', cls: 'r', v: r => r.pay, f: r => `<b>${m1(r.pay)}</b>` }, { k: 'bar', label: '', nosort: true, cls: 'pbar hide-m', f: r => `<div class="bar"><i style="width:${(r.pay / top * 100).toFixed(1)}%;background:var(--${r.t.tid === G.userTid ? 's1' : 'sg'})"></i></div>` },
      { k: 'z', label: '상태', cls: 'c', v: r => r.pay, f: r => `<span class="pill ${r.z[0]}">${r.z[1]}</span>${r.hard ? ` <span class="pill bad" title="이번 시즌 ${r.hard === 1 ? '1차' : '2차'} 에이프런을 넘을 수 없습니다">하드캡</span>` : ''}` },
      { k: 'room', label: '캡까지', cls: 'r', v: r => r.room, f: r => `<span class="${r.room >= 0 ? 'goodtx' : 'muted'}">${r.room >= 0 ? U.money(r.room) : `-${U.money(-r.room)}`}</span>` },
      ...(F.hasTax(y) ? [{ k: 'tax', label: '예상 사치세', cls: 'r', v: r => r.tax, f: r => r.tax ? `<span class="badtx">${U.money(r.tax)}</span>${r.rep ? ' <span class="pill" title="최근 네 시즌 가운데 세 번 이상 냈습니다">누진</span>' : ''}` : '<span class="faint">-</span>' }] : []),
      { k: 'ex', label: '남은 예외', cls: 'r', title: '자유계약 선수에게 쓸 수 있는 가장 큰 예외 조항', v: r => r.ex, f: r => r.ex > 0 ? `<span title="${esc(r.exn)}">${U.money(r.ex)}</span>` : '<span class="faint">-</span>' },
      { k: 'tpe', label: '트레이드 예외', cls: 'r', title: '가장 큰 트레이드 예외', v: r => r.tpe, f: r => r.tpe ? `${U.money(r.tpe)}${r.ntpe > 1 ? ` <span class="faint">${r.ntpe}건</span>` : ''}` : '<span class="faint">-</span>' },
      { k: 'cash', label: '보낼 수 있는 현금', cls: 'r', v: r => r.cash, f: r => U.money(r.cash) }, { k: 'next', label: '다음 시즌 확정', cls: 'r', v: r => r.next, f: r => m1(r.next) },
      { k: 'str', label: '방향', cls: 'c', nosort: true, f: r => r.t.tid === G.userTid ? '<span class="pill info">우리 팀</span>' : App.stratPill(r.t) },
    ], rows, { sort: { k: 'pay', dir: -1 }, stick: true, rowCls: r => r.t.tid === G.userTid ? 'me' : '' })}</section>
      <p class="note" style="margin-top:10px">캡 여유나 큰 트레이드 예외가 있는 구단은 연봉을 보내지 않고도 선수를 받을 수 있습니다. 사치세선을 넘은 구단은 연봉을 덜려고 지명권이나 현금을 얹어 선수를 내놓기도 합니다.</p>`;
  }

  // ---------- 재정 규정 ----------
  const pct = v => `${Math.round(v * 1000) / 10}%`;
  function rules() {
    const G = G_(), D = globalThis.HM_DATA, cy = cyOf(), y = +(App.ui.tabs.ruleY || cy), t = my(), sum = [];
    App.head({ sub: `${U.seasonLabel(y)} 시즌 기준${y <= 2027 ? ' · 실제 수치' : ' · 해마다 5% 오른다고 본 예상'}` });
    const ys = []; for (let k = Math.max(cy + 3, 2030); k >= 1985; k--) ys.push(k); if (!ys.includes(cy)) ys.push(cy);
    const pick = `<div class="fbar"><label>시즌 <select data-change="ruleY">${ys.map(k => `<option value="${k}" ${k === y ? 'selected' : ''}>${U.seasonLabel(k)}${k === cy ? ' (지금)' : ''}</option>`).join('')}</select></label></div>`;
    if (!F.hasCap(y)) sum.push('<div class="note" style="margin-bottom:10px">샐러리캡은 1984-85 시즌에 생겼습니다. 그 전에는 연봉 총액에 제한이 없고 트레이드 연봉도 맞추지 않아도 됩니다. 대신 구단이 맡긴 예산 안에서 움직입니다.</div>');
    const line = (n, v, d) => v > 0 && v < Infinity ? `<tr><td class="wrap"><b>${n}</b><div class="show-m small muted">${d}</div></td><td class="r num">${mx(v)}</td><td class="small wrap hide-m">${d}</td></tr>` : '';
    const lines = `<table class="t"><tbody>${line('최저 연봉 총액', F.floorPay(y), '이보다 적게 쓰면 모자란 만큼을 선수들에게 나눠 줍니다')}${F.hasCap(y) ? line('샐러리캡', F.cap(y), '넘지 않은 구단은 남은 만큼 자유롭게 계약합니다. 넘으면 예외 조항으로만 선수를 더합니다') : ''}${F.hasTax(y) ? line('사치세선', F.taxLine(y), '시즌이 끝날 때 넘은 만큼 사치세를 냅니다') : ''}${line(y >= 2024 ? '1차 에이프런' : '에이프런', F.apron1(y), y >= 2024 ? '넘으면 미드레벨 예외가 없고, 트레이드에서 보낸 연봉까지만 받습니다' : '넘으면 큰 미드레벨 예외와 바이애뉴얼 예외를 쓸 수 없습니다')}${line('2차 에이프런', F.apron2(y), `넘으면 사치세 팀 미드레벨 예외도 없고${y >= 2025 ? ', 연봉을 합쳐 더 비싼 선수를 받거나 현금을 보낼 수 없습니다' : ''}`)}</tbody></table>`;
    const up = own => `해마다 최대 ${pct(F.raise(y, own))}`, ex = [];
    if (F.hasCap(y)) {
      ex.push([F.mleName(y), F.mle(y), F.maxYears('nt', y), up(false), y >= 2012 ? '캡은 넘고 에이프런은 넘지 않은 구단' : '캡을 넘은 구단. 여러 선수에게 나눠 써도 됩니다']);
      if (F.tpMle(y)) ex.push(['사치세 팀 미드레벨', F.tpMle(y), F.maxYears('tp', y), up(false), y >= 2024 ? '1차 에이프런을 넘고 2차는 넘지 않은 구단' : '에이프런을 넘은 구단']);
      if (F.roomMle(y)) ex.push(['룸 예외', F.roomMle(y), F.maxYears('room', y), up(false), '캡 여유를 다 쓴 구단']);
      if (F.bae(y)) ex.push(['바이애뉴얼 예외', F.bae(y), 2, up(false), '에이프런 아래 구단, 2년에 한 번']);
      ex.push(['버드 권리', 0, 5, up(true), '자기 선수와의 재계약. 캡을 넘어도 됩니다']);
    }
    const exT = ex.length ? `<table class="t"><thead><tr><th>예외</th><th class="r">금액</th><th class="r">기간</th><th class="hide-m">인상</th><th class="hide-m">쓸 수 있는 구단</th></tr></thead><tbody>${ex.map(e => `<tr><td class="wrap"><b>${e[0]}</b><div class="show-m small muted">${e[4]}</div></td><td class="r num">${e[1] ? mx(e[1]) : '최고 연봉까지'}</td><td class="r">${e[2]}년</td><td class="small hide-m">${e[3]}</td><td class="small wrap hide-m">${e[4]}</td></tr>`).join('')}</tbody></table>` : App.empty('예외 조항이 없던 때입니다');
    // 트레이드
    const tr = F.matchRows(y).map(([a, b]) => `<tr><td>${a}</td><td class="r"><b>${b}</b></td></tr>`).join('');
    const cashL = F.cashLimit(y), trT = `<table class="t"><thead><tr><th>캡을 넘는 구단이 보내는 연봉</th><th class="r">받을 수 있는 연봉</th></tr></thead><tbody>${tr}</tbody></table><ul class="plain small" style="padding:4px 10px 8px">
      <li>받은 뒤에도 캡 아래인 구단은 연봉을 맞추지 않아도 됩니다.</li><li>보낸 연봉이 더 많으면 그 차이만큼 <b>트레이드 예외</b>가 생겨 1년 동안 선수 한 명씩 받을 때 쓸 수 있습니다. 예외끼리는 합칠 수 없습니다.</li>${y >= 2025 ? `
      <li>자유계약에 쓰는 <b>미드레벨(4년)·룸(3년)·바이애뉴얼(2년) 예외</b>로도 선수를 보내지 않고 받을 수 있습니다. 올해 연봉이 남은 예외 안이고 남은 계약이 그 기간 안이어야 합니다. 사치세 팀 미드레벨은 안 됩니다.</li>` : ''}
      <li>현금은 한 시즌에 <b>${mx(cashL)}</b>까지 보낼 수 있고, 받는 것도 따로 ${mx(cashL)}까지입니다.${F.cashMin(y) ? ` 한 번에 ${mx(F.cashMin(y))}부터입니다.` : ''}${y >= 2025 ? ' 2차 에이프런을 넘은 구단은 보낼 수 없습니다.' : ''}</li>
      ${y >= 2024 ? '<li>보낸 것보다 많은 연봉을 받거나 미드레벨·바이애뉴얼 예외를 쓰면 그 시즌은 1차 에이프런이, 현금을 보내거나 사치세 팀 미드레벨을 쓰면 2차 에이프런이 넘을 수 없는 <b>하드캡</b>이 됩니다.</li>' : y >= 2012 ? '<li>큰 미드레벨 예외나 바이애뉴얼 예외를 쓰면 그 시즌은 에이프런이 넘을 수 없는 <b>하드캡</b>이 됩니다.</li>' : ''}</ul>`;
    // 사치세
    let taxT = App.empty(y < 2003 ? '사치세는 2002-03 시즌에 생겼습니다' : '이 시즌은 사치세를 걷지 않았습니다');
    if (F.hasTax(y)) {
      const pay = F.payroll(G, t.tid, cy);
      if (y < 2014) taxT = '<p style="margin:0">사치세선을 넘은 금액 1달러마다 <b>1달러</b>를 냅니다. 걷은 돈은 사치세를 내지 않은 구단이 똑같이 나눠 받습니다.</p>';
      else {
        const size = F.taxRows(y, 1e9, false)[0].amt, a = F.taxRows(y, size * 6, false), b = F.taxRows(y, size * 6, true);
        taxT = `<table class="t"><thead><tr><th>넘은 금액</th><th class="r">1달러마다</th>${y >= 2015 ? '<th class="r">자주 낸 구단</th>' : ''}</tr></thead><tbody>${a.slice(0, 5).map((r, i) => `<tr><td>${mx(size * i)} ~ ${mx(size * (i + 1))}</td><td class="r"><b>$${r.rate.toFixed(2)}</b></td>${y >= 2015 ? `<td class="r">$${b[i].rate.toFixed(2)}</td>` : ''}</tr>`).join('')}</tbody></table><ul class="plain small" style="padding:4px 10px 8px"><li>그 위로는 ${mx(size)}마다 0.50달러씩 더 붙습니다.</li>${y >= 2015 ? '<li>최근 네 시즌 가운데 세 번 이상 낸 구단은 더 높은 세율을 냅니다.</li>' : ''}<li>걷은 돈의 절반은 사치세를 내지 않은 구단이 똑같이 나눠 받습니다.</li>${y === cy ? `<li>우리 구단: ${pay > F.taxLine(y) ? `${U.money(pay - F.taxLine(y))}를 넘어 사치세 <b>${U.money(F.taxFor(G, t.tid, y))}</b>` : `사치세선까지 ${U.money(F.taxLine(y) - pay)} 남음`}</li>` : ''}</ul>`;
      }
    }
    const minT = `<table class="t"><thead><tr><th>경력</th><th class="r">최저 연봉</th><th class="r">첫해 최고 연봉</th></tr></thead><tbody>${[[0, '신인'], [1, '1년'], [2, '2년 이상'], [7, '7년 이상'], [10, '10년 이상']].map(([k, l]) => `<tr><td>${l}</td><td class="r num">${mx(F.minSal(y, k))}</td><td class="r num">${mx(F.maxSal(y, k))}${y >= 1999 ? ` <span class="faint">캡의 ${Math.round(F.maxSal(y, k) / F.cap(y) * 100)}%</span>` : ''}</td></tr>`).join('')}</tbody></table>${y >= 1999 ? '<p class="small muted" style="margin:0;padding:6px 10px">실제 최저 연봉은 10년차까지 계속 오르지만, 베테랑의 1년 계약은 리그가 차액을 대신 내서 구단에는 2년차 금액만 잡힙니다.</p>' : ''}${y < 1999 ? '<p class="small muted" style="margin:0;padding:6px 10px">1999년 전에는 한 선수의 연봉에 상한이 없었습니다. 표의 최고 연봉은 게임에서 쓰는 상한입니다.</p>' : ''}`;
    const rk = [1, 2, 3, 5, 10, 15, 20, 30].map(n => [n, F.rookieDeal(n, y)]), rkT = `<table class="t"><thead><tr><th>지명</th><th class="r">첫해</th><th class="r">${rk[0][1].sal.length}년 총액</th></tr></thead><tbody>${rk.map(([n, c]) => `<tr><td>${n}순위</td><td class="r num">${U.money(c.sal[0])}</td><td class="r num">${U.money(U.sum(c.sal))}</td></tr>`).join('')}</tbody></table>`;
    const cut = `<ul class="plain small"><li><b>그냥 방출</b>: 남은 보장 연봉이 만료 시즌까지 그대로 남습니다. 아직 행사하지 않은 구단 옵션은 주지 않아도 됩니다.</li><li><b>바이아웃</b>: 선수가 일부를 포기하는 만큼 바로 여유가 생깁니다.</li>${y >= 2012 ? '<li><b>스트레치</b>: 남은 총액을 (남은 기간 × 2 + 1)년에 나눠 냅니다. 나눠 내는 돈의 합은 캡의 15%까지입니다.</li>' : ''}<li>방출한 선수가 다른 구단과 계약하면, 새 연봉에서 1년차 최저 연봉을 뺀 금액의 절반만큼 우리가 낼 돈이 줄어듭니다.</li></ul>`;
    // 캡의 역사
    const hy = Object.keys(D.seasons).map(Number).filter(k => k >= 1985), up2 = Math.max(cy + 3, hy[hy.length - 1]), xs = []; for (let k = 1985; k <= up2; k++) xs.push(k);
    const chart = Ch.box('line', { x: xs.map(k => U.seasonLabel(k)), series: [{ name: '샐러리캡', cls: 's1', values: xs.map(k => Math.round(F.cap(k) / 100) / 10) }, { name: '사치세선', cls: 's2', values: xs.map(k => F.hasTax(k) ? Math.round(F.taxLine(k) / 100) / 10 : null) }] }, { h: 220, xname: '시즌', yname: '백만 달러', label: '시즌별 샐러리캡과 사치세선(백만 달러)' });
    return `${pick}${sum.join('')}<div class="cols"><div class="stack">${App.panel('연봉 총액의 기준선', lines, { ic: 'ladder', cls: 'tight' })}
        ${App.panel('캡을 넘어도 쓸 수 있는 예외', exT, { ic: 'pen', cls: 'tight' })}
        ${App.panel('트레이드 연봉 맞추기', trT, { ic: 'swap', cls: 'tight' })}
        ${App.panel('샐러리캡의 변화', chart, { ic: 'chart', r: '백만 달러 · 2027-28부터는 예상' })}
      </div><div class="stack">${App.panel('사치세', taxT, { ic: 'coin', cls: F.hasTax(y) && y >= 2014 ? 'tight' : '' })}
        ${App.panel('최저 연봉과 최고 연봉', minT, { ic: 'person', cls: 'tight' })}
        ${App.panel(y >= 1996 ? '1라운드 신인 연봉표' : '1라운드 신인 연봉(추정)', rkT, { ic: 'cap', cls: 'tight', r: y >= 1999 ? '3·4년째는 구단 옵션' : '' })}
        ${App.panel('방출할 때 남는 돈', cut, { ic: 'close' })}</div></div>`;
  }
  A.ruleY = el => { App.ui.tabs.ruleY = +el.value === cyOf() ? '' : el.value; App.rerender(); };

  // ---------- 트레이드 돈 계산표 ----------
  const HOWT = { match: '연봉 맞교환', cap: '캡 여유로 받음', tpe: '트레이드 예외로 받음', exc: '계약 예외로 받음', free: '제한 없음' };
  // 두 구단의 돈 변화를 나란히. 첫 칸은 우리 팀
  App.dealMoney = (o, meTid = App.G.userTid) => {
    const G = G_(), them = o.a === meTid ? o.b : o.a, M = [meTid, them].map(tid => AI.money(G, o, tid)), y = M[0].T.y, tr = (l, f, cond = true) => cond ? `<tr><td class="muted">${l}</td>${M.map((m, i) => `<td class="r">${f(m, i)}</td>`).join('')}</tr>` : '';
    const dif = v => Math.abs(v) < 1 ? '<span class="faint">그대로</span>' : `<span class="${v > 0 ? 'badtx' : 'goodtx'}">${v > 0 ? '+' : '-'}${U.money(Math.abs(v))}</span>`;
    const b = F.budget(G), any = M.some(m => m.inn || m.out);
    return tr('연봉 총액', m => any ? `<span class="nw">${m1(m.T.pay)} →</span> <b>${m1(m.after)}</b>` : m1(m.T.pay)) + tr('상태', m => App.zonePill(y, m.after), F.hasCap(y)) + tr('받는 방법', m => m.inn ? (m.how === 'exc' ? [...new Set(m.use.map(u => u.e.name || '트레이드 예외'))].join('·') + '로 받음' : HOWT[m.how] || '-') : '<span class="faint">-</span>', any && F.hasCap(y))
      + tr('새 하드캡', m => { const h = m.ok ? F.hardNew(m.T, m, m.send) : 0; return h ? `<span class="badtx" title="이번 시즌은 이 선을 넘을 수 없습니다">${h}차 에이프런</span>` : '<span class="faint">-</span>'; }, M.some(m => m.ok && F.hardNew(m.T, m, m.send)))
      + tr('사치세', m => dif(m.taxNext - m.taxNow), M.some(m => m.taxNext || m.taxNow)) + tr('새 트레이드 예외', m => m.ok && m.make ? `<span class="goodtx">${U.money(m.make)}</span>` : '<span class="faint">-</span>', M.some(m => m.ok && m.make))
      + tr('현금', m => m.send ? `<span class="badtx">-${U.money(m.send)}</span>` : m.recv ? `<span class="goodtx">+${U.money(m.recv)}</span>` : '<span class="faint">-</span>', M.some(m => m.send || m.recv))
      + `<tr><td class="muted">남는 연봉 예산</td><td class="r"><span class="${b.pay - M[0].after >= 0 ? '' : 'badtx'}">${U.money(b.pay - M[0].after)}</span></td><td class="r faint">-</td></tr>`;
  };
  // 현금 칸: 한도와 구단이 맡긴 돈 안에서 고른다
  App.cashMax = (tid, send) => { const G = G_(), y = cyOf(), x = F.exc(G, tid, y), lim = F.cashLimit(y); const v = send ? lim - x.sent : lim - x.recv; return Math.max(0, Math.round(tid === G.userTid && send ? Math.min(v, F.budget(G).cash) : v)); };
})();
