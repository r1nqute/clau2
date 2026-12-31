// 코치 보고: 팀 진단 · 영입·방출 조언 · 매니저 모드 / 상대 분석과 생중계 코치 조언(공용)
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, App = HM.App, R = HM.Ratings, Adv = HM.Adv, I = HM.Icon, Dyn = HM.Dyn, Ch = HM.Charts;
  const esc = U.esc;
  const S = App.screens, A = App.acts;
  const G_ = () => App.G;
  const M_ = () => Season.mgrSet(G_());
  const TXT = Adv.TXT;
  const effTxt = e => `${e >= 0 ? '+' : ''}${e.toFixed(1)}`;
  const PART = { focus: '공격', def: '수비', reb: '리바운드', pace: '템포' };
  const changed = rt => ['focus', 'def', 'reb', 'pace'].filter(k => String(rt.rec[k]) !== String(rt.cur[k]));
  const kpis = rows => `<div class="kpis">${rows.map(([a, b, d, cls]) => `<div><h3>${a}</h3><b class="${cls || ''}">${b}</b><div class="small muted">${d || '&nbsp;'}</div></div>`).join('')}</div>`;

  S.manager = tab => tab === 'moves' ? moves() : tab === 'mode' ? mode() : report();

  // ---------- 팀 진단 ----------
  // 코치가 지금 가장 먼저 말할 것들: [아이콘, 급한 정도, 글, 바로 가기]
  function remarks(G, tid, dg, dp, rt) {
    const out = [], ps = L.roster(G, tid), names = l => l.map(p => esc(p.name)).join(', ');
    if (dp.needs.length) out.push(['users', 'warn', `<b>${dp.needs.map(x => R.POS_KO[x]).join(', ')}</b> 자리가 얇습니다. 주전감이 모자라거나 뒤를 받칠 선수가 없습니다.`, 'manager/moves', '영입 조언']);
    if (dg.weak.length) out.push(['target', 'warn', `약점은 <b>${dg.weak.slice(0, 3).map(w => w.label).join(', ')}</b>입니다. ${dg.weak[0].rank >= dg.n - 1 ? `${U.josa(dg.weak[0].label, '은/는')} 리그 최하위권입니다.` : '이 부분을 채울 선수를 찾아 보세요.'}`, 'scout', '선수 검색']);
    if (dg.strong.length) out.push(['star', 'good', `강점은 <b>${dg.strong.slice(0, 3).map(w => w.label).join(', ')}</b>입니다. 전술도 이쪽을 살리는 편이 좋습니다.`, 'tactics', '전술판']);
    const ch = changed(rt); if (ch.length && rt.gain > 0.05) out.push(['board', 'info', `전술을 바꾸면 100포제션당 약 <b>${rt.gain.toFixed(1)}점</b> 이득으로 봅니다(${ch.map(k => `${PART[k]} ${TXT[k][rt.rec[k]]}`).join(', ')}).`]);
    const hurt = ps.filter(p => p.injury && p.injury.days >= 7).sort((a, b) => b.ovr - a.ovr); if (hurt.length) out.push(['medic', 'warn', `${names(hurt.slice(0, 3))}${hurt.length > 3 ? ` 외 ${hurt.length - 3}명` : ''} 선수가 부상으로 빠져 있습니다.`, 'medical', '의무실']);
    const tired = ['regular', 'playin', 'playoffs'].includes(G.phase) ? ps.map(p => ({ p, x: App.load(p) })).filter(o => o.x.min >= 150).sort((a, b) => b.x.min - a.x.min) : [];
    if (tired.length) out.push(['bolt', 'warn', `최근 이레 동안 ${U.josa(esc(tired[0].p.name), '이/가')} ${Math.round(tired[0].x.min)}분을 뛰었습니다. 쉬게 하지 않으면 다칠 위험이 커집니다.`, 'tactics/rotation', '로테이션']);
    const T = Dyn.team(G, tid); if (T.unhappy.length) out.push(['mood', 'warn', `${names(T.unhappy.slice(0, 2))}${T.unhappy.length > 2 ? ` 외 ${T.unhappy.length - 2}명` : ''} 선수의 사기가 떨어져 있습니다.`, 'dynamics', '팀 분위기']);
    if (!out.length) out.push(['check', 'good', '지금은 급히 손볼 곳이 없습니다. 이대로 가도 좋습니다.']);
    return out.slice(0, 6);
  }
  function tacTable(rt) {
    const row = k => `<tr><td><b>${PART[k]}</b></td><td>${TXT[k][rt.cur[k]]}</td><td>${String(rt.cur[k]) === String(rt.rec[k]) ? '<span class="muted">유지</span>' : `<b>${TXT[k][rt.rec[k]]}</b>`}</td><td class="small wrap">${k === 'pace' ? esc(rt.pace.why) : rt.opts[k].map(o => `<span class="pill ${o.v === rt.rec[k] ? 'good' : ''}">${TXT[k][o.v]} ${effTxt(o.eff)}</span>`).join(' ')}</td></tr>`;
    return `<div class="tw"><table class="t"><thead><tr><th></th><th>지금</th><th>추천</th><th>선택지별 효과</th></tr></thead><tbody>${['focus', 'def', 'reb', 'pace'].map(row).join('')}</tbody></table></div>
      <div class="row" style="padding:10px"><button class="btn pri" data-act="mgrApplyTac" ${changed(rt).length ? '' : 'disabled'}>추천 전술 적용</button><span class="small muted">숫자는 리그 평균 상대에게 100포제션당 몇 점 이득인지입니다. 경기 엔진과 같은 식으로 계산합니다.</span></div>`;
  }
  function report() {
    const G = G_(), tid = G.userTid, dg = Adv.diagnose(G, tid), dp = Adv.depth(G, tid), rt = Adv.recommendTactics(G, tid), n = dg.n, it = k => dg.items.find(x => x.k === k);
    const ng = Season.nextUserGame(G), opp = ng ? (ng.h === tid ? ng.a : ng.h) : null;
    App.head({ sub: `수석 코치 · ${U.fmtDate(G.date)} 기준`, acts: `<a class="btn sm" href="#/tactics/opponent">${I('whistle')}상대 분석</a>` });
    const rk = (l, x, s) => [l, `${x.rank}위`, s || `리그 ${n}팀 가운데`, x.tag === 'good' ? 'goodtx' : x.tag === 'bad' ? 'badtx' : ''];
    const kp = [rk('공격력', it('off')), rk('수비력', it('def')), rk('벤치 깊이', it('bench'), `6~9번째 선수 평균 ${Math.round(it('bench').val)}`), ['부족한 자리', dp.needs.length ? dp.needs.join(' · ') : '없음', `주전 평균 ${Math.round(dp.top5)} · 로테이션 기준 ${Math.round(dp.cut)}`, dp.needs.length ? 'warntx' : 'goodtx'], ['추천 전술 이득', rt.gain > 0.05 ? effTxt(rt.gain) : '-', rt.gain > 0.05 ? '100포제션당 점수' : '지금 전술이 무난합니다', rt.gain > 0.05 ? 'goodtx' : '']];
    const say = `<div class="adv">${remarks(G, tid, dg, dp, rt).map(([ic, lv, txt, href, go]) => `<div class="${lv}">${I(ic)}<span>${txt}</span>${href ? `<a class="lnk" href="#/${href}">${go} ›</a>` : ''}</div>`).join('')}</div>`;
    const cats = dg.items.filter(x => !['off', 'def', 'bench'].includes(x.k)).sort((a, b) => a.rank - b.rank);
    const bars = Ch.bars(cats.map(x => ({ label: x.label, v: n + 1 - x.rank, txt: `${x.rank}위`, cls: 's1', sub: x.tag === 'good' ? '강점' : x.tag === 'bad' ? '약점' : '' })), { max: n });
    const depth = `<table class="t"><tbody>${R.POS.map(pos => { const d = dp.pos[pos], l = d.list.slice().sort((a, b) => b.ovr - a.ovr); return `<tr><td class="c" style="width:44px"><b>${pos}</b></td><td class="wrap"><span class="nbt">${l.slice(0, 4).map(p => `${App.plink(p)}${App.injFlag(p)} <span class="muted num">${Math.round(p.ovr)}</span>`).map(x => `<span style="white-space:nowrap;margin-right:10px">${x}</span>`).join(' ') || '<span class="faint">없음</span>'}</span></td><td class="r">${d.short ? '<span class="pill bad">부족</span>' : d.need >= 4 ? '<span class="pill warn">보강 필요</span>' : d.many ? '<span class="pill info">과잉</span>' : '<span class="pill good">충분</span>'}</td></tr>`; }).join('')}</tbody></table>`;
    const last = G.inbox.filter(m => m.type === 'coach').slice(0, 5);
    return `${kpis(kp)}<div class="cols" style="margin-top:10px"><div class="stack">${App.panel('코치 한마디', say, { ic: 'whistle' })}
      ${App.panel('전술 추천', tacTable(rt), { ic: 'board', cls: 'tight', r: App.more('tactics', '전술판') })}
      ${App.panel('포지션 뎁스', depth, { ic: 'users', cls: 'tight', r: App.more('depth', '뎁스 차트') })}</div>
      <div class="stack">${App.panel('능력별 리그 순위', bars + '<p class="small muted" style="margin:8px 0 0">출전 시간으로 가중한 로테이션 평균입니다. 막대가 길수록 순위가 높습니다.</p>', { ic: 'chart' })}
      ${opp !== null ? App.panel('다음 상대', `<div class="row nowrap"><span class="tbadge" style="${App.tstyle(G.teams[opp])}">${esc(G.teams[opp].abbr)}</span><div style="min-width:0;flex:1"><b>${esc(G.teams[opp].ko)}</b><div class="small muted">${U.fmtDate(ng.date)} · ${App.siteTxt(ng, tid)} ${App.recTxt(opp)}</div></div><a class="btn sm" href="#/tactics/opponent">분석</a></div>`, { ic: 'calendar' }) : ''}
      ${last.length ? App.panel('지난 코치 편지', `<div class="todo">${last.map(m => `<a href="#/inbox/${m.id}">${I('report')}<span>${esc(App.plainTitle(m.title))}<br><span class="small muted">${U.fmtDate(m.date)}</span></span>${I('right', 'sm')}</a>`).join('')}</div>`, { ic: 'mail' }) : ''}</div></div>`;
  }

  // ---------- 영입·방출 조언 ----------
  function moves() {
    const G = G_(), tid = G.userTid, cy = AI.capYear(G), size = L.roster(G, tid).length, pay = AI.payroll(G, tid), left0 = F.budget(G).pay - pay, dp = Adv.depth(G, tid), dg = Adv.diagnose(G, tid), can = App.tradeAllowed();
    App.head({ sub: '우리 약점과 포지션 뎁스를 보고 코치가 고른 선수들입니다' });
    const fa = Adv.faTargets(G), tr = Adv.tradesCached(G), rel = Adv.releaseCands(G), why = r => `<td class="small wrap why hide-m">${r.map(esc).join(' · ')}</td>`, sub = (a, r) => `<div class="show-m small muted">${a}</div><div class="show-m small">${r.map(esc).join(' · ')}</div>`;
    const left = U.dayDiff(G.date, G.cal.deadline), big = F.tools(G, tid, pay).filter(e => e.k !== 'min' && e.left > 0).sort((a, b) => b.left - a.left)[0];
    const kp = [['로스터', `${size}/15명`, size >= 15 ? '먼저 한 자리를 비워야 합니다' : `${15 - size}자리 남음`, size > 15 ? 'badtx' : ''], ['남은 연봉 예산', left0 > 0 ? U.money(left0) : '없음', big ? `${big.name} ${U.money(big.left)}까지` : `최저 연봉 ${U.money(F.minSal(cy))}만`, left0 > 0 ? 'goodtx' : 'badtx'], ['채울 자리', dp.needs.length ? dp.needs.join(' · ') : '없음', dg.weak.length ? `약점: ${dg.weak.slice(0, 2).map(w => w.label).join(', ')}` : '뚜렷한 약점 없음'], ['트레이드', can ? '가능' : '기간 아님', can && G.phase === 'regular' && left >= 0 ? `마감까지 ${left}일` : can ? '제한 없음' : '시즌이 끝나면 다시 열립니다', can ? 'goodtx' : 'warntx']];
    const pkg = x => {
      const k = x.pkg, give = k.ap.map(id => `${esc(G.players[id].name)} <span class="muted num">${Math.round(G.players[id].ovr)}</span>`).concat(k.ak.map(id => { const z = G.picks.find(q => q.id === id); return `${z.season} ${z.round}R`; })), extra = k.bp.filter(id => id !== x.p.pid).map(id => esc(G.players[id].name));
      return `${give.join(', ') || '-'}${extra.length ? ` <span class="faint">(함께 받음: ${extra.join(', ')})</span>` : ''}`;
    };
    const faT = fa.length ? `<div class="tw stick"><table class="t"><thead><tr><th>선수</th><th class="c hide-m">위치</th><th class="r hide-m">나이</th><th class="c">능력</th><th class="c hide-m">잠재력</th><th class="r">요구</th><th class="hide-m">고른 이유</th><th></th></tr></thead><tbody>${fa.map(x => `<tr data-pid="${x.p.pid}"><td class="two">${App.plink(x.p)}${sub(`${x.p.pos} · ${P.age(x.p, cy)}세 · ${App.stars(P.potShown(x.p, G))}`, x.reasons)}</td><td class="c hide-m">${x.p.pos}</td><td class="r hide-m">${P.age(x.p, cy)}</td><td class="c">${App.ovr(x.p.ovr)}</td><td class="c hide-m">${App.stars(P.potShown(x.p, G))}</td><td class="r">${U.money(x.ask.amt)} × ${x.ask.yrs}년</td>${why(x.reasons)}<td class="r"><button class="btn sm pri" data-act="negotiate" data-pid="${x.p.pid}" ${x.can ? '' : 'disabled title="로스터나 예산·예외 조항이 모자랍니다"'}>협상</button></td></tr>`).join('')}</tbody></table></div>` : App.empty('지금 시장에는 로테이션을 끌어올릴 선수가 없습니다', '조건을 정해 두면 맞는 선수가 나올 때 알려 드립니다');
    // 트레이드 묶음은 찾는 데 시간이 걸려 화면을 먼저 보여 주고 채운다
    if (!tr) setTimeout(() => { if (App.G !== G || App.route.name !== 'manager' || App.route.params[0] !== 'moves') return; Adv.tradeTargets(G); App.rerender(); }, 60);
    const trT = !tr ? `<div class="wait small muted" role="status">${I('clock', 'sm')} 상대가 받아 줄 묶음을 찾고 있습니다…</div>` : tr.length ? `<div class="tw stick"><table class="t"><thead><tr><th>선수</th><th class="hide-m">팀</th><th class="c hide-m">위치</th><th class="r hide-m">나이</th><th class="c">능력</th><th class="r">연봉</th><th class="hide-m">우리가 보낼 것(예상)</th><th class="hide-m">고른 이유</th><th></th></tr></thead><tbody>${tr.map(x => `<tr data-pid="${x.p.pid}"><td class="two">${App.plink(x.p)}<div class="show-m small muted">${App.tchip(x.team)} ${x.p.pos} · ${P.age(x.p, G.season)}세</div><div class="show-m small"><span class="muted">보낼 것</span> ${pkg(x)}</div><div class="show-m small muted">${x.reasons.map(esc).join(' · ')}</div></td><td class="hide-m">${App.tchip(x.team)}</td><td class="c hide-m">${x.p.pos}</td><td class="r hide-m">${P.age(x.p, G.season)}</td><td class="c">${App.ovr(x.p.ovr)}</td><td class="r">${App.salTxt(x.p)}</td><td class="small wrap why hide-m">${pkg(x)}</td>${why(x.reasons)}<td class="r"><button class="btn sm pri" data-act="mgrTrade" data-pid="${x.p.pid}" ${can ? '' : 'disabled'}>준비</button></td></tr>`).join('')}</tbody></table></div>` : App.empty(can ? '지금은 추천할 트레이드가 없습니다' : '지금은 트레이드 기간이 아닙니다', can ? '우리 전력이 오르면서 상대도 받아 줄 묶음만 추천합니다' : '');
    const relT = rel.length ? `<div class="tw stick"><table class="t"><thead><tr><th>선수</th><th class="c hide-m">위치</th><th class="r hide-m">나이</th><th class="c">능력</th><th class="r">연봉</th><th class="r hide-m">방출 부담</th><th class="hide-m">고른 이유</th><th></th></tr></thead><tbody>${rel.map(x => `<tr data-pid="${x.p.pid}"><td class="two">${App.plink(x.p)}${sub(`${x.p.pos} · ${App.age(x.p)}세${x.dead ? ` · 방출 부담 ${U.money(x.dead)}` : ''}`, x.reasons)}</td><td class="c hide-m">${x.p.pos}</td><td class="r hide-m">${App.age(x.p)}</td><td class="c">${App.ovr(x.p.ovr)}</td><td class="r">${App.salTxt(x.p)}</td><td class="r hide-m">${x.dead ? U.money(x.dead) : '-'}</td>${why(x.reasons)}<td class="r"><span class="acts col"><button class="btn sm" data-act="tradeWith" data-pid="${x.p.pid}" ${can ? '' : 'disabled'}>트레이드</button><button class="btn sm danger" data-act="release" data-pid="${x.p.pid}">방출</button></span></td></tr>`).join('')}</tbody></table></div>` : App.empty('정리할 선수가 없습니다');
    const core = Adv.coreOf(G, tid).map(id => G.players[id]).filter(Boolean);
    return `${kpis(kp)}<div class="stack" style="margin-top:10px">${App.panel('자유계약에서', faT, { ic: 'pen', cls: 'tight', r: App.more('fa', '시장 전체') })}
      ${App.panel('트레이드로', trT, { ic: 'swap', cls: 'tight', r: App.more('trade', '트레이드 협상') })}
      ${App.panel('정리 후보', relT, { ic: 'users', cls: 'tight', r: App.more('squad', '선수단') })}
      <div class="note">트레이드는 상대가 받아 줄 묶음을 실제로 맞춰 보고, 그 거래로 우리 전력이 오르는 경우만 보여 줍니다. <b>준비</b>를 누르면 그 묶음이 협상 화면에 채워집니다. 우리 핵심${core.length ? `(${core.map(p => App.plink(p)).join(', ')})` : ''}은 묶음에 넣지 않습니다.</div></div>`;
  }

  // ---------- 매니저 모드(켜고 끄기) ----------
  function mode() {
    const G = G_(), M = M_(), logs = G.inbox.filter(m => m.type === 'coach').slice(0, 8);
    App.head({ sub: M.on ? '켜짐 — 코치가 경기 전과 경기 중에 조언합니다' : '꺼짐' });
    const tog = (k, l, d) => `<label class="opt"><input type="checkbox" id="mgr-${k}" ${M[k] ? 'checked' : ''} ${k !== 'on' && k !== 'report' && !M.on ? 'disabled' : ''} data-change="mgrTog" data-k="${k}"><span><b>${l}</b><span class="small muted">${d}</span></span></label>`;
    return `<div class="cols"><div class="stack">${App.panel('매니저 모드', `<div class="grid" style="gap:10px">${tog('on', '매니저 모드 켜기', '경기 전 화면에 상대 분석을 보여 주고, 경기 중 조언을 받을 수 있게 합니다.')}${tog('live', '경기 중 코치 조언', '생중계에서 교체와 전술 조언을 띄웁니다. 단추 하나로 적용합니다.')}${tog('auto', '코치에게 경기 운영 맡기기', '코치가 경기 중에 조언을 바로 적용합니다. 결과만 보는 경기에도 쓰입니다.')}${tog('report', '월간 코치 보고서', '매달 1일 받은 편지함으로 보고서를 보냅니다.')}</div>`, { ic: 'whistle' })}
      <div class="note">단계를 건너뛰거나 알림을 줄이는 설정은 <a class="lnk" href="#/settings/auto">자동 진행</a>에 있습니다.</div></div>
      <div class="stack">${App.panel('코치가 하는 일', `<ul class="plain"><li><b>팀 진단</b> — 로테이션 능력을 리그와 견줘 강점과 약점을 찾습니다.</li><li><b>영입·방출 조언</b> — 약점과 뎁스에 맞는 선수, 받아 줄 만한 트레이드 묶음, 정리할 선수를 고릅니다.</li><li><b>경기 전</b> — 상대 핵심과 약점을 짚고 전술을 추천합니다.</li><li><b>경기 중</b> — 파울 트러블, 체력, 점수 차를 보고 교체와 전술 변경을 권합니다.</li></ul>`, { ic: 'info' })}
      ${App.panel('코치 편지', logs.length ? `<div class="todo">${logs.map(m => `<a href="#/inbox/${m.id}">${I('report')}<span>${esc(App.plainTitle(m.title))}<br><span class="small muted">${U.fmtDate(m.date)}</span></span>${I('right', 'sm')}</a>`).join('')}</div>` : App.empty('아직 받은 보고서가 없습니다'), { ic: 'mail' })}</div></div>`;
  }
  A.mgrTog = el => { M_()[el.dataset.k] = el.checked; App.autosave(); App.rerender(); };
  A.mgrApplyTac = () => {
    const G = G_(), rt = Adv.recommendTactics(G, G.userTid);
    Object.assign(G.teams[G.userTid].tactics, rt.rec);
    App.toast('추천 전술을 적용했습니다'); App.autosave(); App.rerender();
  };
  A.mgrTrade = el => {
    const G = G_(), p = G.players[+el.dataset.pid];
    App.ui.trade = { partner: p.tid, theirs: [p.pid] };
    const o = { a: G.userTid, b: p.tid, ap: [], bp: [p.pid], ak: [], bk: [] };
    const n = AI.balance(G, o, p.tid, Adv.coreOf(G, G.userTid));
    if (n) App.ui.trade = { partner: p.tid, mine: n.ap, theirs: n.bp, myPicks: n.ak, theirPicks: n.bk };
    App.go('#/trade');
    App.toast(n ? '상대가 원할 만한 조건으로 채웠습니다. 확인하고 제안하세요' : '상대가 맞출 조합을 찾지 못했습니다. 직접 골라 보세요', 3500);
  };

  // ---------- 상대 분석(상대 분석 화면·경기 전 공용) ----------
  App.matchupHtml = oppTid => {
    const G = G_(), mu = Adv.matchup(G, oppTid), t = G.teams[oppTid], rt = mu.rt, ch = changed(rt);
    const notes = mu.notes.slice(0, 6).map(x => `<div class="${x.good ? 'good' : 'warn'}">${I(x.good ? 'check' : 'warn')}<span>${esc(x.txt)}</span></div>`).join('');
    return `<div class="row nowrap" style="gap:10px"><span class="tbadge" style="${App.tstyle(t)}">${esc(t.abbr)}</span><div style="min-width:0"><b>${esc(t.ko)}</b> <span class="small muted">${App.recTxt(oppTid)} · ${TXT.focus[mu.tac.focus]} 공격, ${TXT.def[mu.tac.def]} 수비</span>
      <div class="small" style="margin-top:2px"><span class="muted">핵심</span> ${mu.key.map(p => `${App.plink(p)} ${App.ovr(p.ovr)}`).join(' ')}${mu.out.length ? ` <span class="badtx">결장 ${mu.out.map(p => esc(p.name)).join(', ')}</span>` : ''}</div></div></div>
      <div class="adv" style="margin-top:8px">${notes || `<div>${I('info')}<span>두드러진 강점이나 약점이 없는 팀입니다.</span></div>`}</div>
      <div class="note" style="margin-top:8px"><b>코치 추천</b> ${ch.length ? ch.map(k => `${PART[k]} ${TXT[k][rt.cur[k]]} → <b>${TXT[k][rt.rec[k]]}</b>`).join(' · ') : '지금 전술 그대로 가도 좋습니다.'}<br><span class="small muted">${esc(rt.pace.why)}${rt.gain > 0.05 ? ` 추천대로면 100포제션당 약 ${rt.gain.toFixed(1)}점 이득입니다.` : ''}</span>
      ${ch.length ? `<div style="margin-top:6px"><button class="btn sm pri" data-act="mgrApplyVs" data-opp="${oppTid}">이 상대에 맞춰 전술 적용</button></div>` : ''}</div>`;
  };
  A.mgrApplyVs = el => {
    const G = G_(), rt = Adv.recommendTactics(G, G.userTid, +el.dataset.opp);
    Object.assign(G.teams[G.userTid].tactics, rt.rec);
    App.toast('상대에 맞춘 전술을 적용했습니다');
    App.autosave();
    App.rerender();
  };

  // ---------- 생중계 코치 조언 ----------
  App.coachUpdate = () => {
    const el = document.getElementById('lv-coach'), lv = App.live; if (!el || !lv) return;
    const M = M_();
    if (!M.on || !M.live) { el.hidden = true; lv.tips = []; return; }
    el.hidden = false;
    const put = html => { if (el._h !== html && !App.liveHeld()) { el._h = html; el.innerHTML = html; } }; // 누르는 중에는 단추를 새로 그리지 않는다
    const hd = r => `<h2>${I('whistle')}코치 조언${r ? `<span class="r">${r}</span>` : ''}</h2>`;
    if (lv.finished) { lv.tips = []; put(hd() + '<p class="small muted" style="margin:0">경기가 끝났습니다.</p>'); return; }
    const game = lv.game, side = lv.side, dismissed = lv.dismissed || (lv.dismissed = {});
    const tips = Adv.liveTips(game, side).filter(t => !dismissed[t.id]).slice(0, 3);
    lv.tips = tips;
    const auto = !!game.autoCoach[side];
    const recent = game.log.filter(e => e.kind === 'coach' && e.side === side).slice(-2).reverse();
    put(`${hd(`<label class="row small" style="gap:6px"><input type="checkbox" id="coachAuto" ${auto ? 'checked' : ''} data-change="coachAuto">코치에게 맡기기</label>`)}
      ${tips.length ? `<div class="tips">${tips.map(t => `<div>${I(t.kind === 'sub' ? 'swap' : t.kind === 'time' ? 'clock' : 'board')}<span>${esc(t.txt)}</span><button class="btn sm pri" data-act="tipApply" data-id="${esc(t.id)}">적용</button><button class="iconbtn sm" data-act="tipDismiss" data-id="${esc(t.id)}" aria-label="이 조언 닫기">${I('close', 'sm')}</button></div>`).join('')}</div>` : `<p class="small muted" style="margin:0">${auto ? '코치가 경기를 지켜보며 필요할 때 조정합니다.' : '지금은 특별히 바꿀 것이 없습니다.'}</p>`}
      ${recent.length ? `<div class="small muted" style="margin-top:6px">${recent.map(e => esc(App.plainTitle(e.text))).join('<br>')}</div>` : ''}`);
  };
  A.tipApply = el => {
    const lv = App.live; if (!lv || !lv.tips) return;
    const t = lv.tips.find(x => x.id === el.dataset.id); if (!t) return;
    (lv.dismissed || (lv.dismissed = {}))[t.id] = 1;
    if (t.kind === 'time') return A.liveTime(); // 멈추고 작전 화면으로
    t.act();
    lv.game.say(lv.side, `코치 조언 적용: ${t.txt}`, 'coach');
    const tac = lv.game.T[lv.side].tac; Object.assign(G_().teams[G_().userTid].tactics, { pace: tac.pace, focus: tac.focus, def: tac.def, reb: tac.reb });
    App.toast('적용했습니다');
    App.liveUpdate(true);
  };
  A.tipDismiss = el => { const lv = App.live; (lv.dismissed || (lv.dismissed = {}))[el.dataset.id] = 1; App.liveUpdate(true); };
  A.coachAuto = el => { const lv = App.live; lv.game.autoCoach[lv.side] = el.checked; App.coachUpdate(); };
})();
