// 구단: 개요 · 재정과 계약 · 구단 역사 / 기록실: 시즌별 기록 · 실제 역사 · 감독 프로필
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, App = HM.App, I = HM.Icon, Ch = HM.Charts, Dyn = HM.Dyn;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G, D = () => globalThis.HM_DATA;
  const kpis = rows => `<div class="kpis">${rows.map(([a, b, d, cls]) => `<div><h3>${a}</h3><b class="${cls || ''}">${b}</b><div class="small muted">${d || '&nbsp;'}</div></div>`).join('')}</div>`;
  const PO = ['플레이오프 실패', '1라운드', '컨퍼런스 준결승', '컨퍼런스 결승', '준우승', '우승'];
  const poPill = po => po >= 4 ? `<span class="pill warn">${I('trophy', 'sm')}우승</span>` : po === 3 ? '<span class="pill good">준우승</span>' : `<span class="${po < 0 ? 'faint' : ''}">${PO[po + 1] || '-'}</span>`;
  // 신뢰도 구간
  const trust = c => c >= 75 ? ['good', '굳건함'] : c >= 50 ? ['good', '신뢰함'] : c >= 31 ? ['warn', '지켜보는 중'] : c >= 13 ? ['bad', '흔들림'] : ['bad', '해임 직전'];
  App.trustOf = trust;
  // 실제 역사 속 우승(1970년부터)
  function realTitles(t, before) {
    const d = D();
    return Object.entries(d.champs).filter(([y, ab]) => { const row = d.seasons[y] && d.seasons[y].teams.find(z => z[0] === ab); return +y < before && (row ? row[2] === t.fr : ab === t.fr || ab === t.abbr); }).map(([y]) => +y).sort((a, b) => b - a);
  }

  // ---------- 구단 개요 ----------
  S.club = tab => tab === 'history' ? clubHistory() : club();
  function club() {
    const G = G_(), t = G.teams[G.userTid], c = Math.round(G.board.conf), tr = trust(c), e = G.board.exp || {}, cy = AI.capYear(G), pay = F.payroll(G, t.tid, cy), bud = F.budget(G), ps = App.ranked(G, t.tid), r = L.rec(G, t.tid), n = G.teams.length;
    const rk = f => G.teams.filter(x => f(x) > f(t)).length + 1, gp = r.w + r.l;
    App.head({ title: t.ko, badge: `<span class="tbadge" style="${App.tstyle(t)}">${esc(t.abbr)}</span>`, sub: `${esc(t.name)} · ${App.confName(t.conf)} 컨퍼런스`, acts: `<a class="btn sm" href="#/team/${t.tid}">${I('info')}구단 정보</a>` });
    const kp = [['이사회 신뢰', c, tr[1], tr[0] + 'tx'], ['시즌 목표', `<span class="ktxt">${esc(e.txt || '-')}</span>`, e.rank ? `개막 전 전력 ${e.rank}위` : ''], ['팬 열기', Math.round(t.hype * 100), `리그 ${rk(x => x.hype)}위 / ${n}팀`], ['시장 규모', Math.round(t.pop * 100), `리그 ${rk(x => x.pop)}위`], ['구단 자금', U.money(t.cash || 0), `리그 ${rk(x => x.cash || 0)}위 · 이익의 일부가 쌓입니다`, (t.cash || 0) < 0 ? 'badtx' : ''], ['연봉 예산', App.moneyL(bud.pay), bud.pay >= pay ? `남은 돈 ${U.money(bud.pay - pay)}` : `${U.money(pay - bud.pay)} 초과`, bud.pay >= pay ? '' : 'badtx']];
    // 이사회가 보는 지금
    const pr = App.confRank(t.tid), wp = gp ? r.w / gp : 0.5, goal = [0, 0.24, 0.42, 0.55, 0.62, 0.68][e.lv || 3], on = wp - goal;
    const say = gp < 10 ? '아직 시즌 초반입니다. 이사회는 조금 더 지켜보겠다고 합니다.' : on > 0.08 ? '기대를 웃도는 성적에 이사회가 크게 만족하고 있습니다.' : on > -0.04 ? '목표에 맞는 걸음입니다. 이대로만 가면 됩니다.' : on > -0.15 ? '목표보다 조금 처져 있습니다. 반등이 필요합니다.' : '기대에 한참 못 미칩니다. 이대로 끝나면 자리가 위험할 수 있습니다.';
    const hist = Object.keys(G.history).map(Number).filter(y => G.history[y].user && G.history[y].user.tid === t.tid).sort((a, b) => a - b);
    const board = `<div class="bar big"><i style="width:${c}%;background:var(--${tr[0]})"></i></div><div class="bmarks small muted"><span style="left:12%">12 해임</span><span style="left:30%">30 경고</span></div><p style="margin:0 0 6px">${say}</p><div class="kv small"><span>지금 성적</span><span>${gp ? `${r.w}승 ${r.l}패 · ${App.confName(t.conf)} ${pr}위` : '개막 전'}</span><span>이번 시즌 목표</span><span>${esc(e.txt || '-')}</span>${hist.length ? `<span>지난 시즌 평가</span><span>신뢰 ${G.history[hist[hist.length - 1]].user.conf} · ${PO[G.history[hist[hist.length - 1]].user.po + 1]}</span>` : ''}</div>`;
    // 선수단 구성: 나이대와 계약 만료
    const AG = [['23세 이하', 0, 23], ['24~27세', 24, 27], ['28~31세', 28, 31], ['32세 이상', 32, 99]], ages = AG.map(([l, a, b]) => { const g = ps.filter(p => App.age(p) >= a && App.age(p) <= b); return { label: l, v: g.length, txt: `${g.length}명`, cls: 's1', sub: g.length ? `평균 능력 ${Math.round(U.avg(g.map(p => p.ovr)))}` : '' }; });
    const yrs = [0, 1, 2, 3, 4].map(i => cy + i), ex = yrs.map(y => ps.filter(p => p.contract && p.contract.exp === y));
    const exT = `<table class="t"><thead><tr><th><span class="hide-m">끝나는 </span>시즌</th><th class="r">인원</th><th class="r">연봉</th><th>선수</th></tr></thead><tbody>${yrs.map((y, i) => ex[i].length ? `<tr><td>${U.seasonLabel(y)}</td><td class="r">${ex[i].length}명</td><td class="r">${U.money(U.sum(ex[i].map(p => App.salOf(p, y))))}</td><td class="small wrap">${ex[i].slice(0, 4).map(p => App.plink(p, HM.Sim.shortName(p.name))).join(', ')}${ex[i].length > 4 ? ` 외 ${ex[i].length - 4}명` : ''}</td></tr>` : '').join('')}</tbody></table>`;
    const rt = realTitles(t, G.startYear), gt = Object.keys(G.history).map(Number).filter(y => G.history[y].champ === t.tid).sort((a, b) => b - a), top = ps.slice().sort((a, b) => App.salOf(b) - App.salOf(a)).slice(0, 5);
    return `${kpis(kp)}<div class="cols" style="margin-top:10px"><div class="stack">${App.panel('이사회', board, { ic: 'club', r: `<span class="pill ${tr[0]}">${tr[1]}</span>` })}
      ${App.panel('계약이 끝나는 시점', exT, { ic: 'pen', cls: 'tight', r: App.more('finance', '재정·계약') })}
      ${App.panel('이번 시즌 예상 손익', App.ledgerHtml(t.tid), { ic: 'coin', cls: 'tight', r: App.more('finance/money', '자금·예산') })}</div>
      <div class="stack">${App.panel('나이 구성', Ch.bars(ages, { max: Math.max(5, ...ages.map(x => x.v)) }), { ic: 'users', r: `평균 ${U.avg(ps.map(p => App.age(p))).toFixed(1)}세` })}
      ${App.panel('최고 연봉', `<table class="t"><tbody>${top.map(p => `<tr data-pid="${p.pid}"><td>${App.plink(p)}</td><td class="c">${App.ovr(p.ovr)}</td><td class="r">${U.money(App.salOf(p))}</td><td class="r muted small">${p.contract ? U.seasonLabel(p.contract.exp) : ''}</td></tr>`).join('')}</tbody></table>`, { ic: 'coin', cls: 'tight' })}
      ${App.panel('우승', gt.length || rt.length ? `<div class="row">${gt.map(y => `<span class="pill warn">${I('trophy', 'sm')}${U.seasonLabel(y)}</span>`).join('')}${rt.slice(0, 12).map(y => `<span class="pill" title="실제 역사">${U.seasonLabel(y)}</span>`).join('')}</div><p class="small muted" style="margin:8px 0 0">${gt.length ? '금색은 우리 게임에서 이룬 우승, ' : ''}회색은 1970년 이후 실제 역사의 우승입니다.</p>` : App.empty('1970년 이후 우승이 없습니다', '첫 우승의 주인공이 되어 보세요'), { ic: 'trophy', r: App.more('club/history', '구단 역사') })}</div></div>`;
  }

  // ---------- 구단 역사 ----------
  // 구단 통산 기록: 실제 역사(게임 시작 전)와 게임 속 기록을 더한다. 여러 팀에서 뛴 시즌은 팀 수로 나눈다
  const KA = [['pts', '득점', l => l.pts, 11], ['reb', '리바운드', l => l.orb + l.drb, 12], ['ast', '어시스트', l => l.ast, 13], ['gp', '경기', l => l.gp, -1]], realAll = {};
  function allTime(t) {
    const G = G_(), d = D(), key = `${t.fr}|${G.startYear}`;
    if (!realAll[key]) {
      const ab = {}, m = realAll[key] = {};
      for (let y = d.first; y < G.startYear; y++) { const row = d.seasons[y] && d.seasons[y].teams.find(z => z[2] === t.fr); if (row) ab[y] = row[0]; }
      for (const [rid, list] of Object.entries(d.snaps)) for (const s of list) {
        if (!ab[s[0]]) continue; const tm = s[1].split('/'); if (!tm.includes(ab[s[0]])) continue;
        const e = m[rid] || (m[rid] = { gp: 0, pts: 0, reb: 0, ast: 0 }), g = s[8] / tm.length; e.gp += g; for (const [k, , , i] of KA) if (i > 0) e[k] += g * s[i] / 10;
      }
    }
    const m = {}; for (const [rid, e] of Object.entries(realAll[key])) m[rid] = { name: d.players[rid] ? d.players[rid][0] : rid, v: Object.assign({}, e) };
    for (const p of Object.values(G.players)) {
      const ls = p.stats.filter(l => l.tid === t.tid && !l.po), id = p.rid && m[p.rid] ? p.rid : p.rid || 'g' + p.pid; if (!ls.length && !m[id]) continue;
      const e = m[id] || (m[id] = { name: p.name, v: { gp: 0, pts: 0, reb: 0, ast: 0 } }); e.p = p; for (const [k, , f] of KA) e.v[k] += U.sum(ls.map(f));
    }
    return Object.values(m);
  }
  const clubHistory = () => {
    const G = G_(), t = G.teams[G.userTid], h = clubHist(t);
    App.head({ sub: h.names.length > 1 ? `옛 이름: ${h.names.filter(x => x !== t.ko).map(esc).join(', ')}` : `${esc(t.name)}` });
    return h.html;
  };
  App.clubHistHtml = t => clubHist(t).html;
  function clubHist(t) {
    const G = G_(), d = D(), rows = App.teamHistRows(t), mine = t.tid === G.userTid;
    // 실제 성적(게임 시작 전) + 게임 속 성적
    const pts = [];
    for (let y = d.first; y < G.startYear; y++) { const row = d.seasons[y] && d.seasons[y].teams.find(z => z[2] === t.fr); if (row && row[5] + row[6] > 0) pts.push({ y, wp: row[5] / (row[5] + row[6]), w: row[5], l: row[6], real: true, name: d.ko[row[1]] || row[1] }); }
    for (const [y, r] of Object.entries(t.seasons)) if (r.w + r.l >= 20 && (+y < G.season || !['preseason', 'regular'].includes(G.phase))) pts.push({ y: +y, wp: r.w / (r.w + r.l), w: r.w, l: r.l, real: false, name: t.ko, po: r.po });
    pts.sort((a, b) => a.y - b.y);
    const real = pts.filter(p => p.real), rt = realTitles(t, G.startYear), best = pts.slice().sort((a, b) => b.wp - a.wp)[0], worst = pts.slice().sort((a, b) => a.wp - b.wp)[0], names = [...new Set(real.map(p => p.name))];
    const xs = pts.map(p => p.y), cut = real.length;
    const chart = pts.length > 2 ? Ch.box('line', { x: xs.map(y => `${y}`), tx: pts.map(p => `${U.seasonLabel(p.y)} ${p.name} ${p.w}승 ${p.l}패`), series: [{ name: '실제 역사', cls: 'sg', values: pts.map(p => p.real ? Math.round(p.wp * 1000) / 10 : null) }, { name: '우리 게임', cls: mine ? 's1' : 's2', values: pts.map((p, i) => !p.real || (i === cut - 1 && pts.length > cut) ? Math.round(p.wp * 1000) / 10 : null) }].filter(s => s.values.some(v => v !== null)), refs: [{ v: 50, label: '5할' }] }, { h: 230, xname: '시즌', yname: '승률(%)', label: '시즌별 승률' }) : App.empty('기록이 쌓이면 승률 그래프가 나옵니다');
    const tot = allTime(t);
    const lead = KA.map(([k, l]) => { const top = tot.slice().sort((a, b) => b.v[k] - a.v[k]).slice(0, 8).filter(x => x.v[k] >= 1); return App.panel(`통산 ${l}`, top.length ? `<table class="t"><tbody>${top.map((x, i) => `<tr ${x.p ? `data-pid="${x.p.pid}"` : ''} class="${x.p && x.p.tid === t.tid ? 'me' : ''}"><td class="muted num">${i + 1}</td><td>${x.p ? App.plink(x.p) : `<span class="nw">${esc(x.name)}</span>`}</td><td class="r num"><b>${Math.round(x.v[k]).toLocaleString()}</b></td></tr>`).join('')}</tbody></table>` : App.empty('기록 없음'), { cls: 'tight lead3' }); }).join('');
    const w = U.sum(pts.map(p => p.w)), l = U.sum(pts.map(p => p.l));
    const html = `${kpis([['1978년 이후 성적', `${w.toLocaleString()}-${l.toLocaleString()}`, w + l ? `승률 ${(w / (w + l) * 100).toFixed(1)}%` : ''], ['우승', `${rt.length + Object.keys(G.history).filter(y => G.history[y].champ === t.tid).length}회`, rt.length ? `실제 ${rt.length}회(1970년~)` : '실제 역사 없음'], ['최고 시즌', best ? `${best.w}-${best.l}` : '-', best ? U.seasonLabel(best.y) : ''], ['최악 시즌', worst ? `${worst.w}-${worst.l}` : '-', worst ? U.seasonLabel(worst.y) : '']])}
      <div style="margin-top:10px">${App.panel('시즌별 승률', chart, { ic: 'chart', r: pts.length > cut ? '회색은 실제 역사, 색이 있는 선은 우리 게임' : '게임 시작 전의 실제 성적' })}</div>
      <div class="grid g4" style="margin-top:10px">${lead}</div><p class="small muted" style="margin:6px 2px 0">통산 기록은 1977-78 시즌부터의 실제 기록(시즌 평균 × 경기 수)에 게임 속 기록을 더한 값이라 공식 기록과 조금 다를 수 있습니다. 지금 이 구단에 있는 선수는 색으로 표시합니다.</p>
      <div class="cols" style="margin-top:10px">${App.panel('게임 속 시즌', rows ? `<div class="tw"><table class="t"><thead><tr><th>시즌</th><th class="r">성적</th><th class="r">득실</th><th class="c">시드</th><th>플레이오프</th></tr></thead><tbody>${rows}</tbody></table></div>` : App.empty('아직 끝난 시즌이 없습니다'), { ic: 'calendar', cls: rows ? 'tight' : '' })}
      ${App.panel('실제 우승', rt.length ? `<div class="row">${rt.map(y => `<span class="pill">${U.seasonLabel(y)}</span>`).join('')}</div>` : App.empty('1970년 이후 우승이 없습니다'), { ic: 'trophy', r: '게임 시작 전까지' })}</div>`;
    return { html, names };
  }

  // ---------- 재계약하지 않기 ---------- 재정 화면은 ui-money.js
  A.letGo = async el => {
    const G = G_(), p = G.players[+el.dataset.pid];
    if (!await App.confirm('재계약하지 않기', `<b>${esc(p.name)}</b> 선수를 자유계약 시장으로 보낼까요?`, '보내기')) return;
    p.lastTid = G.userTid; p.tid = -1; p.contract = null; if (G.faSeen) G.faSeen[p.pid] = 1;
    App.toast(`${U.josa(p.name, '을/를')} 보냈습니다`); App.autosave(); App.rerender();
  };

  // ---------- 기록실 ----------
  S.history = arg => arg === 'real' ? realHistory() : arg && G_().history[+arg] ? seasonPage(+arg) : seasons();
  const pn = id => id !== undefined && id !== null && G_().players[id] ? App.plink(G_().players[id]) : '<span class="faint">-</span>';
  const doneYears = G => Object.keys(G.history).map(Number).filter(y => G.history[y].champ !== undefined).sort((a, b) => b - a);
  function seasons() {
    const G = G_(), ys = doneYears(G);
    App.head({ sub: ys.length ? `${U.seasonLabel(ys[ys.length - 1])}부터 ${ys.length}시즌` : `${U.seasonLabel(G.startYear)}에 시작했습니다` });
    if (!ys.length) return `${App.panel('시즌별 기록', App.empty('아직 끝난 시즌이 없습니다', '파이널이 끝나면 우승팀과 수상자가 여기에 남습니다'), { ic: 'history' })}<p class="note" style="margin-top:10px">게임을 시작하기 전의 NBA는 <a class="lnk" href="#/history/real">실제 역사</a>에서 볼 수 있습니다.</p>`;
    const cnt = {}; for (const y of ys) { const c = G.history[y].champ; cnt[c] = (cnt[c] || 0) + 1; }
    const multi = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6), max = multi[0][1];
    return `<section class="card tight"><div class="tw stick"><table class="t"><thead><tr><th>시즌</th><th>우승</th><th>준우승</th><th>MVP</th><th>파이널 MVP</th><th>올해의 수비수</th><th>신인왕</th>${ys[0] >= 2024 ? '<th>NBA컵</th>' : ''}<th>우리 팀</th></tr></thead><tbody>${ys.map(y => { const h = G.history[y], a = h.awards || {}; return `<tr class="${h.champ === G.userTid ? 'me' : ''}"><td><a class="lnk" href="#/history/${y}"><b>${U.seasonLabel(y)}</b></a></td><td>${App.tchip(G.teams[h.champ])} <b>${esc(h.champName)}</b> <span class="faint small">${h.score}</span></td><td>${App.tchip(G.teams[h.runner])} ${esc(h.runnerName)}</td><td>${pn(a.mvp)}</td><td>${pn(h.fmvp)}</td><td>${pn(a.dpoy)}</td><td>${pn(a.roy)}</td>${ys[0] >= 2024 ? `<td>${h.cup && h.cup.champ !== undefined ? App.tchip(G.teams[h.cup.champ]) : '<span class="faint">-</span>'}</td>` : ''}<td>${h.user ? `${App.tchip(G.teams[h.user.tid])} ${h.user.w}-${h.user.l} ${poPill(h.user.po)}` : ''}</td></tr>`; }).join('')}</tbody></table></div></section>
      <div class="cols" style="margin-top:10px">${App.panel('가장 많이 우승한 팀', Ch.bars(multi.map(([t, n]) => ({ label: esc(G.teams[t].ko), v: n, txt: `${n}회`, cls: +t === G.userTid ? 's1' : 'sg' })), { max }), { ic: 'trophy' })}<div class="note">시즌을 누르면 모든 수상자와 최종 순위를 볼 수 있습니다. 게임을 시작하기 전의 기록은 <a class="lnk" href="#/history/real">실제 역사</a>에 있습니다.</div></div>`;
  }
  function seasonPage(y) {
    const G = G_(), h = G.history[y], a = h.awards || {}, ys = doneYears(G).slice().reverse(), i = ys.indexOf(y), u = h.user;
    App.head({ title: `${U.seasonLabel(y)} 시즌`, sub: h.champName ? `우승 ${esc(h.champName)} (${h.score})` : '', acts: `${i > 0 ? `<a class="btn sm" href="#/history/${ys[i - 1]}">${I('left')}이전 시즌</a>` : ''}${i >= 0 && i < ys.length - 1 ? `<a class="btn sm" href="#/history/${ys[i + 1]}">다음 시즌${I('right')}</a>` : ''}` });
    const kv = rows => `<table class="t"><tbody>${rows.filter(r => r[1]).map(([l, v, x]) => `<tr><td class="muted">${l}</td><td>${v}${x ? `<div class="show-m small muted">${x}</div>` : ''}</td><td class="r small muted hide-m">${x || ''}</td></tr>`).join('')}</tbody></table>`, team5 = ids => ids && ids.length ? `<span class="nbt">${ids.map(pn).join(' ')}</span>` : '', st = c => (h.standings || []).filter(r => G.teams[r[0]] && G.teams[r[0]].conf === c).sort((p, q) => q[1] - p[1]);
    const line = id => { const p = G.players[id]; const l = p && Season.seasonLine(p, y, 0); return l && l.gp ? `${(l.pts / l.gp).toFixed(1)}점 ${((l.orb + l.drb) / l.gp).toFixed(1)}리바 ${(l.ast / l.gp).toFixed(1)}어시` : ''; };
    const tbl = c => { const rows = st(c); return App.panel(`${App.confName(c)} 컨퍼런스`, rows.length ? `<table class="t"><thead><tr><th>#</th><th>팀</th><th class="r">승</th><th class="r">패</th><th>플레이오프</th></tr></thead><tbody>${rows.map((r, k) => `<tr class="${r[0] === G.userTid ? 'me' : ''}"><td class="muted num">${k + 1}</td><td>${App.tchip(G.teams[r[0]], r[5])} ${esc(r[4])}</td><td class="r"><b>${r[1]}</b></td><td class="r">${r[2]}</td><td class="small nw">${r[3] >= 3 ? poPill(r[3]) : r[3] === 2 && App.isPhone() ? '컨퍼 결승' : r[3] >= 0 ? App.poTxt(r[3]) : '<span class="faint">-</span>'}</td></tr>`).join('')}</tbody></table>` : App.empty('기록 없음'), { cls: 'tight' }); };
    const dr = Object.values(G.players).filter(p => p.draft && p.draft.year === y && p.draft.tid !== undefined).sort((p, q) => p.draft.pick - q.draft.pick).slice(0, 5);
    return `<div class="cols"><div class="stack">${App.panel('개인상', kv([['MVP', pn(a.mvp), line(a.mvp)], ['파이널 MVP', pn(h.fmvp), ''], ['올해의 수비수', pn(a.dpoy), line(a.dpoy)], ['신인왕', pn(a.roy), line(a.roy)], ['올해의 식스맨', pn(a.smoy), line(a.smoy)], ['기량발전상', pn(a.mip), line(a.mip)], ['올해의 감독', a.coy !== undefined && a.coy !== null ? `${App.tchip(G.teams[a.coy])} ${esc(G.teams[a.coy].ko)}` : '', '']]), { ic: 'medal', cls: 'tight' })}
      ${App.panel('올-NBA · 올-디펜시브', kv([...(a.allNba || []).map((x, k) => [`올-NBA ${k + 1}팀`, team5(x)]), ...(a.allDef || []).map((x, k) => [`올-디펜시브 ${k + 1}팀`, team5(x)])]), { ic: 'users', cls: 'tight' })}
      <div class="grid g2">${tbl('E')}${tbl('W')}</div></div>
      <div class="stack">${App.panel('파이널', `<div class="champ" style="margin:0">${I('trophy')}<span class="tbadge" style="${App.tstyle(G.teams[h.champ])}">${esc(G.teams[h.champ].abbr)}</span><b>${esc(h.champName)}</b><span class="small muted">${esc(h.runnerName)}에 ${h.score} 승리</span></div>`, { ic: 'trophy' })}
      ${u ? App.panel('우리 팀', `<div class="kv small"><span>팀</span><span>${App.tchip(G.teams[u.tid])} ${esc(G.teams[u.tid].ko)}</span><span>성적</span><span><b>${u.w}승 ${u.l}패</b></span><span>플레이오프</span><span>${poPill(u.po)}</span><span>이사회 신뢰</span><span>${u.conf}</span></div>`, { ic: 'club' }) : ''}
      ${h.cup && h.cup.champ !== undefined ? App.panel('NBA컵', `<div class="kv small"><span>우승</span><span>${App.tchip(G.teams[h.cup.champ])} ${esc(h.cup.name || G.teams[h.cup.champ].ko)}</span><span>결승</span><span>${App.tchip(G.teams[h.cup.runner])} ${h.cup.score}</span><span>MVP</span><span>${pn(h.cup.mvp)}</span></div>`, { ic: 'trophy' }) : ''}
      ${h.allStar ? App.panel('올스타전', `<div class="kv small"><span>결과</span><span>동부 ${h.allStar.score ? h.allStar.score.join('-') : ''} 서부</span><span>MVP</span><span>${pn(h.allStar.mvp)}</span><span>동부 선발</span><span class="nbt">${(h.allStar.E.start || []).map(pn).join(' ')}</span><span>서부 선발</span><span class="nbt">${(h.allStar.W.start || []).map(pn).join(' ')}</span></div>`, { ic: 'star' }) : ''}
      ${dr.length ? App.panel(`${y} 드래프트`, `<table class="t"><tbody>${dr.map(p => `<tr data-pid="${p.pid}"><td class="muted num">${p.draft.pick}</td><td>${App.tchip(G.teams[p.draft.tid])}</td><td>${App.plink(p)}</td></tr>`).join('')}</tbody></table>`, { ic: 'cap', cls: 'tight', r: App.more('draft/history', '모든 지명') }) : ''}</div></div>`;
  }
  // 실제 역사: 게임 시작 전까지의 우승팀과 수상자
  let realBy = null;
  function byYear() {
    if (realBy) return realBy;
    realBy = {};
    for (const [rid, s] of Object.entries(D().awards)) for (const x of s.split(',')) { const [y, c] = x.split(':'); ((realBy[y] = realBy[y] || {})[c] = realBy[y][c] || []).push(rid); }
    return realBy;
  }
  function realHistory() {
    const G = G_(), d = D(), by = byYear(), ys = Object.keys(d.champs).map(Number).filter(y => y < G.startYear).sort((a, b) => b - a);
    App.head({ sub: `${ys.length ? `${U.seasonLabel(ys[ys.length - 1])} ~ ${U.seasonLabel(ys[0])}` : ''} · 게임을 시작하기 전의 NBA` });
    const who = (y, c) => { const r = by[y] && by[y][c]; if (!r) return '<span class="faint">-</span>'; return r.map(rid => { const pid = G.ridMap[rid], p = pid !== undefined ? G.players[pid] : null; return p ? App.plink(p) : esc((d.players[rid] || [rid])[0]); }).join(', '); };
    const chip = (y, ab) => { const c = d.colors[ab]; return `<span class="tchip" style="${App.tstyle({ colors: c || ['#555555', '#cccccc'] })}">${esc(ab)}</span>`; };
    const nameOf = (y, ab) => { const row = d.seasons[y] && d.seasons[y].teams.find(z => z[0] === ab); return row ? d.ko[row[1]] || row[1] : (() => { const t = G.teams.find(z => z.abbr === ab); return t ? t.ko : ab; })(); };
    const best = y => { const s = d.seasons[y]; if (!s) return '<span class="faint">-</span>'; const r = s.teams.slice().sort((a, b) => b[5] / (b[5] + b[6]) - a[5] / (a[5] + a[6]))[0]; return `${chip(y, r[0])} ${r[5]}-${r[6]}`; };
    return `<section class="card tight"><div class="tw stick"><table class="t"><thead><tr><th>시즌</th><th>우승</th><th>MVP</th><th>파이널 MVP</th><th>올해의 수비수</th><th>신인왕</th><th>정규시즌 1위</th></tr></thead><tbody>${ys.map(y => `<tr><td><b>${U.seasonLabel(y)}</b></td><td>${chip(y, d.champs[y])} ${esc(nameOf(y, d.champs[y]))}</td><td>${who(y, 'MVP')}</td><td>${who(y, 'FMVP')}</td><td>${who(y, 'DPOY')}</td><td>${who(y, 'ROY')}</td><td>${best(y)}</td></tr>`).join('')}</tbody></table></div></section>
      <p class="note" style="margin-top:10px">Basketball-Reference의 실제 기록입니다. 파란 이름은 지금 게임 속에 있는 선수입니다.</p>`;
  }

  // ---------- 감독 프로필 ----------
  S.profile = () => {
    const G = G_(), t = G.teams[G.userTid], ys = Object.keys(G.history).map(Number).filter(y => G.history[y].user).sort((a, b) => a - b), us = ys.map(y => Object.assign({ y }, G.history[y].user));
    const over = us.length && us[us.length - 1].y === G.season, r = L.rec(G, G.userTid), cur = over ? { w: 0, l: 0 } : r, w = U.sum(us.map(x => x.w)) + cur.w, l = U.sum(us.map(x => x.l)) + cur.l;
    const AWK = { COM: '이달의 감독', COY: '올해의 감독' }, aw = G.manager.awards || [], c = Math.round(G.board.conf), tr = trust(c), trades = (G.tradeLog || []).filter(e => e.o.a === G.userTid || e.o.b === G.userTid).length;
    const dr = Object.values(G.players).filter(p => p.draft && p.draft.tid === G.userTid && p.draft.year >= G.startYear).sort((a, b) => b.ovr - a.ovr);
    const best = us.slice().sort((a, b) => b.w / (b.w + b.l) - a.w / (a.w + a.l))[0], nm = (G.manager.name || '').trim();
    App.head({ title: nm && nm !== '감독' ? nm : '감독 프로필', sub: `${esc(t.ko)} 감독 · ${us.length + (over ? 0 : 1)}번째 시즌` });
    const kp = [['통산 성적', `${w}-${l}`, w + l ? `승률 ${(w / (w + l) * 100).toFixed(1)}%` : '첫 경기 전'], ['우승', `${us.filter(x => x.po >= 4).length}회`, `파이널 ${us.filter(x => x.po >= 3).length}회`], ['플레이오프', `${us.filter(x => x.po >= 0).length}회`, us.length ? `${us.length}시즌 가운데` : ''], ['올해의 감독', `${aw.filter(x => x.k === 'COY').length}회`, `이달의 감독 ${aw.filter(x => x.k === 'COM').length}회`], ['최고 시즌', best ? `${best.w}-${best.l}` : '-', best ? U.seasonLabel(best.y) : '']];
    const chart = us.length >= 2 ? Ch.box('line', { x: us.map(x => U.seasonLabel(x.y)), series: [{ name: '이사회 신뢰', cls: 's1', values: us.map(x => x.conf) }], refs: [{ v: 30, label: '경고' }, { v: 12, label: '해임' }] }, { h: 190, xname: '시즌', yname: '신뢰도', label: '이사회 신뢰 변화' }) : `<div class="bar big"><i style="width:${c}%;background:var(--${tr[0]})"></i></div><p style="margin:8px 0 0">지금 신뢰도는 <b>${c}</b>(${tr[1]})입니다. 시즌이 쌓이면 변화를 그래프로 보여 줍니다.</p>`;
    return `${kpis(kp)}<div class="cols" style="margin-top:10px"><div class="stack">
      ${App.panel('시즌별 성적', us.length ? `<div class="tw"><table class="t"><thead><tr><th>시즌</th><th>팀</th><th class="r">성적</th><th class="r">승률</th><th>플레이오프</th><th>받은 상</th><th class="r">이사회 신뢰</th></tr></thead><tbody>${us.slice().reverse().map(x => `<tr><td><a class="lnk" href="#/history/${x.y}">${U.seasonLabel(x.y)}</a></td><td>${App.tchip(G.teams[x.tid])}</td><td class="r"><b>${x.w}</b>-${x.l}</td><td class="r">${(x.w / Math.max(1, x.w + x.l)).toFixed(3).slice(1)}</td><td>${poPill(x.po)}</td><td>${aw.filter(z => z.s === x.y).map(z => `<span class="pill ${z.k === 'COY' ? 'warn' : ''}">${AWK[z.k] || z.k}${z.m ? ` ${z.m}월` : ''}</span>`).join(' ')}</td><td class="r">${x.conf}</td></tr>`).join('')}</tbody></table></div>` : App.empty('첫 시즌을 치르는 중입니다', '시즌이 끝나면 성적과 평가가 남습니다'), { ic: 'calendar', cls: us.length ? 'tight' : '' })}
      ${App.panel('이사회 신뢰', chart, { ic: 'club', r: `<span class="pill ${tr[0]}">${tr[1]}</span>` })}</div>
      <div class="stack">${App.panel('기본 정보', `<label class="fld2">이름<input type="text" id="mgrName" maxlength="20" value="${esc(nm)}" placeholder="감독" data-change="mgrName"></label><div class="kv small" style="margin-top:10px"><span>지금 팀</span><span>${App.tchip(t)} ${esc(t.ko)}</span><span>시작 시즌</span><span>${U.seasonLabel(G.startYear)}</span><span>거친 팀</span><span>${[...new Set([...us.map(x => x.tid), G.userTid])].map(x => App.tchip(G.teams[x])).join(' ')}</span><span>성사시킨 트레이드</span><span>${trades}건</span><span>뽑은 신인</span><span>${dr.length}명</span></div>`, { ic: 'person' })}
      ${aw.length ? App.panel('받은 상', `<div class="tl">${aw.slice().reverse().slice(0, 12).map(z => `<div class="tle ${z.k === 'COY' ? 'gold' : ''}">${I('medal')}<span>${U.seasonLabel(z.s)} ${AWK[z.k] || z.k}${z.m ? ` (${z.m}월)` : ''}</span></div>`).join('')}</div>`, { ic: 'medal' }) : ''}
      ${dr.length ? App.panel('내가 뽑은 선수', `<table class="t"><tbody>${dr.slice(0, 8).map(p => `<tr data-pid="${p.pid}"><td class="muted num">${p.draft.year}</td><td>${App.plink(p)}</td><td class="r small muted">${p.draft.pick}순위</td><td class="c">${p.tid === -3 ? '은퇴' : App.ovr(p.ovr)}</td></tr>`).join('')}</tbody></table>`, { ic: 'cap', cls: 'tight' }) : ''}</div></div>`;
  };
  A.mgrName = el => { const G = G_(); G.manager.name = el.value.trim() || '감독'; App.toast('감독 이름을 바꿨습니다'); App.autosave(); App.rerender(); };
  void Dyn;
})();
