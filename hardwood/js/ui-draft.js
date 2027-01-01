// 드래프트: 지명 진행판과 후보 순위 · 로터리 · 지난 드래프트
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, Season = HM.Season, AI = HM.AI, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G, D = () => globalThis.HM_DATA;

  // 스카우트가 본 예상 능력(오차가 있다)
  App.scoutOvr = p => { const e = (U.hrand(p.pid + 'so') - 0.5) * 6; return [Math.round(p.ovr + e - 2), Math.round(p.ovr + e + 2)]; };
  S.draft = tab => tab === 'lottery' ? lottery() : tab === 'history' ? history() : board();

  // ---------- 진행판 ----------
  function board() {
    const G = G_(), dr = G.phase === 'draft' ? G.draft : null, pros = L.prospects(G), showReal = App.ui.tabs.draftReal === '1', pf = App.ui.tabs.draftPos || 'all', phone = App.isPhone();
    const done = dr && dr.idx >= dr.order.length, cur = dr && !done ? G.picks.find(k => k.id === dr.order[dr.idx]) : null, myTurn = !!cur && cur.tid === G.userTid;
    const mock = pros.some(p => p.prospect && p.prospect.mockRank), real = pros.some(p => p.prospect && p.prospect.realPick), need = HM.Adv.depth(G, G.userTid).needs;
    App.head({ title: `${G.season} 드래프트`, sub: dr ? (done ? '모든 지명이 끝났습니다' : myTurn ? '<b>우리 차례입니다</b>' : `${dr.idx + 1}순위 지명 중`) : G.lottery ? '로터리가 끝났습니다. 드래프트를 기다립니다' : `후보 ${pros.length}명 · 정규시즌이 끝나면 로터리를 합니다` });
    const rank = new Map(pros.slice().sort((a, b) => AI.draftScore(G, b, G.userTid) - AI.draftScore(G, a, G.userTid)).map((p, i) => [p.pid, i + 1]));
    const cols = [
      { k: 'rank', label: '순위', cls: 'r', title: '우리 스카우트의 순위', v: p => rank.get(p.pid), f: p => rank.get(p.pid) },
      { k: 'name', label: '이름', f: p => App.plink(p), v: p => p.name },
      { k: 'pos', label: '포지션', cls: 'c', v: p => R.POS.indexOf(p.pos), f: p => `${p.pos}${need.includes(p.pos) ? ' <span class="flag good" title="우리 팀에 부족한 자리">필요</span>' : ''}` },
      { k: 'age', label: '나이', cls: 'r', v: p => P.age(p, G.season + 1), f: p => P.age(p, G.season + 1) }, { k: 'hgt', label: '키', cls: 'r', title: '키(cm)' },
      { k: 'col', label: '출신', f: p => `<span class="small">${esc(p.college || '-')}</span>`, v: p => p.college || '' },
      { k: 'role', label: '유형', cls: dr || showReal ? 'hide-w' : '', v: p => Dyn.role(G, p)?.ko || '', f: p => `<span class="small">${App.roleTxt(p)}</span>` },
      { k: 'ovr', label: '예상 능력', cls: 'c', v: p => p.ovr, f: p => { const [a, b] = App.scoutOvr(p); return `<span class="num">${a}~${b}</span>`; } },
      { k: 'pot', label: '잠재력', cls: 'c', v: p => P.potShown(p, G), f: p => App.stars(P.potShown(p, G)) },
    ];
    if (mock) cols.push({ k: 'mock', label: '모의', cls: 'r', title: '실제 모의 드래프트 순위', v: p => p.prospect?.mockRank || 99, f: p => p.prospect?.mockRank ? p.prospect.mockRank : '<span class="faint">-</span>' });
    if (showReal && real) cols.push({ k: 'real', label: '실제 지명', cls: 'r', v: p => p.prospect?.realPick || 99, f: p => p.prospect?.realPick ? `${p.prospect.realPick}순위 <span class="muted">${esc(p.prospect.realTeam)}</span>` : '<span class="faint">-</span>' });
    if (dr && !done) cols.splice(phone && myTurn ? 2 : cols.length, 0, { k: 'act', label: '', nosort: true, f: p => myTurn ? `<button class="btn sm pri" data-act="draftPick" data-pid="${p.pid}">지명</button>` : '' });
    else cols.push({ k: 'act', label: '', nosort: true, f: p => App.starBtn(p) });
    // 휴대폰: 이름 바로 뒤에 능력과 잠재력
    if (phone) for (const k of ['pot', 'ovr']) { const i = cols.findIndex(c => c.k === k), [c] = cols.splice(i, 1); cols.splice(cols.findIndex(z => z.k === 'name') + 1 + (dr && !done && myTurn ? 1 : 0), 0, c); }
    // 휴대폰: 순위와 이름, 포지션·나이·키를 한 칸에 모아 옆으로 밀지 않아도 되게 한다
    if (phone) {
      const drop = ['name', 'pos', 'age', 'hgt', 'col', 'role'], one = { k: 'rank', label: '후보', cls: 'two', v: p => rank.get(p.pid), f: p => `<span class="rk num">${rank.get(p.pid)}</span>${App.plink(p)}${need.includes(p.pos) ? ' <span class="flag good">필요</span>' : ''}<div class="small muted">${p.pos} · ${P.age(p, G.season + 1)}세 · ${p.hgt}cm · ${App.roleTxt(p)}${App.isShort(p.pid) ? ' · <span class="warntx">관심</span>' : ''}</div>` };
      const rest = cols.filter(c => c.k !== 'rank' && !drop.includes(c.k) && !(c.k === 'act' && !myTurn)); cols.length = 0; cols.push(one, ...rest);
    }
    const list = pros.filter(p => App.posHit(p, pf));
    const table = `<div class="fbar">${App.seg('draftPos', App.POSF, pf)}${real ? `<label><input type="checkbox" ${showReal ? 'checked' : ''} data-change="draftReal">실제 역사의 지명 순위 보기</label>` : ''}<span class="small muted">후보 ${list.length}명</span></div><section class="card tight">${App.table('draft', cols, list, { sort: { k: 'rank', dir: 1 }, stick: true, rowCls: p => App.isShort(p.pid) ? 'short' : '' })}</section>`;
    const mine = G.picks.filter(k => k.tid === G.userTid && k.season === G.season && !k.used).sort((a, b) => a.round - b.round || (a.slot || 99) - (b.slot || 99));
    const needBox = App.panel('우리 팀에 필요한 자리', need.length ? `<div class="row">${need.map(x => `<span class="pill bad">${R.POS_KO[x]}</span>`).join('')}</div><p class="small muted" style="margin:8px 0 0">뎁스 차트에서 주전감이 모자라거나 뒤를 받칠 선수가 없는 자리입니다.</p>` : '<p class="small muted" style="margin:0">급한 자리는 없습니다. 가장 좋은 재능을 고르세요.</p>', { ic: 'ladder' });
    let side, first = '';
    if (dr) {
      const upc = dr.order.slice(dr.idx, dr.idx + 12).map((id, i) => { const k = G.picks.find(x => x.id === id); return `<div class="pko ${k.tid === G.userTid ? 'me' : ''}"><b class="num">${dr.idx + i + 1}</b>${App.tchip(G.teams[k.tid])}<span>${esc(G.teams[k.tid].ko)}</span>${k.orig !== k.tid ? `<span class="faint small">${esc(G.teams[k.orig].abbr)}</span>` : ''}</div>`; }).join('');
      const nextMine = dr.order.findIndex((id, i) => i > dr.idx && G.picks.find(x => x.id === id).tid === G.userTid);
      const clock = done ? `<section class="card clock"><h2>${I('cap')}드래프트 종료</h2><p style="margin:0 0 10px">모든 구단의 지명이 끝났습니다. 다음은 재계약 기간입니다.</p><button class="btn pri" data-act="draftFinish">드래프트 마치기</button></section>`
        : `<section class="card clock" style="${App.tstyle(G.teams[cur.tid])}"><div class="ck1"><span class="tbadge" style="${App.tstyle(G.teams[cur.tid])}">${esc(G.teams[cur.tid].abbr)}</span><div><span class="small">${cur.round}라운드 전체 ${dr.idx + 1}순위</span><b>${esc(G.teams[cur.tid].ko)}</b></div></div>
          ${myTurn ? '<p>후보 표에서 <b>지명</b>을 누르세요.</p>' : `<p>${nextMine > 0 ? `우리 차례는 ${nextMine + 1}순위입니다(${nextMine - dr.idx}번 뒤).` : '남은 우리 지명권이 없습니다.'}</p>`}
          <div class="row"><button class="btn ${myTurn ? '' : 'pri'}" data-act="draftAuto" ${myTurn ? 'disabled' : ''}>${nextMine > 0 || myTurn ? '우리 차례까지' : '끝까지 보기'}</button><button class="btn" data-act="draftAll">${myTurn || nextMine > 0 ? '남은 지명 모두 코치에게' : '끝까지 자동'}</button></div></section>`;
      if (phone) first = clock; // 휴대폰에서는 누구 차례인지부터 보인다
      side = (phone ? '' : clock) + (upc ? App.panel('다음 지명', upc, { ic: 'clock', cls: 'tight' }) : '') + (dr.results.length ? App.panel('지명 결과', `<div class="pkr">${dr.results.slice().reverse().map(r => resRow(r.pick, G.teams[r.tid], G.players[r.pid], showReal && r.real ? `실제 ${r.real}순위` : '', r.tid === G.userTid)).join('')}</div>`, { ic: 'list', cls: 'tight', r: `${dr.results.length}명` }) : '') + needBox;
    } else {
      const top = G.lottery ? G.lottery.order.slice(0, 5).map((t, i) => `<div class="pko ${t === G.userTid ? 'me' : ''}"><b class="num">${i + 1}</b>${App.tchip(G.teams[t])}<span>${esc(G.teams[t].ko)}</span></div>`).join('') : '';
      const od = G.lottery ? null : odds(G), star = pros.filter(p => App.isShort(p.pid)).sort((a, b) => rank.get(a.pid) - rank.get(b.pid));
      const view = od ? App.panel('오늘 순위로 본 로터리', od.rows.slice().sort((a, b) => b.first - a.first).slice(0, 6).map(r => { const k = G.picks.find(z => z.season === G.season && z.round === 1 && z.orig === r.tid && !z.bonus); return `<div class="pko ${k && k.tid === G.userTid ? 'me' : ''}">${App.tchip(G.teams[r.tid])}<span>${esc(G.teams[r.tid].ko)}</span>${k && k.tid !== r.tid ? `<span class="small muted">→ ${esc(G.teams[k.tid].abbr)}</span>` : ''}<b class="num">${(r.first * 100).toFixed(1)}%</b></div>`; }).join(''), { ic: 'medal', cls: 'tight', r: App.more('draft/lottery', '1순위 확률') }) : '';
      const fav = star.length ? App.panel('관심 후보', star.slice(0, 8).map(p => `<div class="pko"><b class="num">${rank.get(p.pid)}</b><span>${App.plink(p)}</span><span class="small muted">${p.pos}</span>${App.stars(P.potShown(p, G))}</div>`).join(''), { ic: 'star', cls: 'tight' }) : '';
      side = App.panel('우리 지명권', mine.length ? mine.map(k => `<div class="pko"><b>${k.round}R</b>${k.orig !== G.userTid ? App.tchip(G.teams[k.orig]) : ''}<span>${App.pickProj(k)}</span></div>`).join('') : App.empty('올해 지명권이 없습니다', '트레이드로 얻을 수 있습니다'), { ic: 'cap', cls: mine.length ? 'tight' : '', r: App.more('trade/picks', '모든 지명권') }) + (top ? App.panel('로터리 결과', top, { ic: 'medal', cls: 'tight', r: App.more('draft/lottery', '자세히') }) : '') + needBox + fav + view;
    }
    return `${first}<div class="cols"${first ? ' style="margin-top:10px"' : ''}><div>${table}<p class="note" style="margin-top:10px">예상 능력과 잠재력은 스카우트 평가라 오차가 있습니다. 잠재력은 우리만 보고, AI 감독은 모릅니다. ${mock ? '아직 열리지 않은 드래프트라 지금 모의 드래프트에 오른 실제 후보들로 채웠고, 능력은 순위로 추정했습니다.' : real ? '실제 역사에 있던 드래프트라 실제 선수들이 나옵니다. 다른 팀들은 대체로 실제 지명 순서를 참고하지만 그대로 따르지는 않습니다.' : '실제 자료가 없는 미래 드래프트라 가상의 선수들입니다.'}</p></div><div class="stack">${side}</div></div>`;
  }
  const resRow = (pick, t, p, extra, me) => `<div class="pko ${me ? 'me' : ''}"><b class="num">${pick}</b>${t ? App.tchip(t) : ''}<span>${p ? App.plink(p) : '-'}</span><span class="small muted">${p ? p.pos : ''}</span>${extra ? `<span class="faint small">${extra}</span>` : ''}</div>`;
  A.draftReal = el => { App.ui.tabs.draftReal = el.checked ? '1' : '0'; App.rerender(); };
  A.draftPick = el => {
    const G = G_(), p = G.players[+el.dataset.pid];
    Season.draftPlayer(G, p.pid);
    App.toast(`${U.josa(p.name, '을/를')} 지명했습니다`, 2600);
    Season.draftUntilUser(G);
    App.autosave(); App.rerender();
  };
  A.draftAuto = () => { const G = G_(); if (G.phase !== 'draft') return; const r = Season.draftUntilUser(G); App.autosave(); App.rerender(); if (r === 'user') App.toast('우리 차례입니다! 선수를 지명하세요'); };
  A.draftAll = () => {
    const G = G_();
    while (Season.draftUntilUser(G) !== 'done') { const pool = L.prospects(G); if (!pool.length) { G.draft.idx++; continue; } Season.draftPlayer(G, AI.aiDraftPick(G, G.userTid, pool).pid); }
    App.autosave(); App.rerender();
  };
  A.draftFinish = () => { const G = G_(); Season.finishDraft(G); App.autosave(); App.go('#/finance'); };

  // ---------- 로터리 ----------
  const RULES = [
    [1984, '동전 던지기', '각 컨퍼런스에서 성적이 가장 나쁜 두 팀이 동전을 던져 1·2순위를 정합니다. 나머지는 성적 역순입니다.'],
    [1989, '균등 추첨', '플레이오프에 못 간 모든 팀이 같은 확률로 뽑습니다(1987년부터는 상위 3순위만).'],
    [2018, '가중 추첨', '성적이 나쁠수록 1순위 확률이 높습니다. 상위 3순위까지만 뽑고 나머지는 성적 역순입니다.'],
    [2026, '확률 평탄화', '최하위 세 팀의 1순위 확률이 14%로 같습니다. 상위 4순위까지 뽑습니다.'],
    [9999, '3-2-1 방식', '플레이인까지 떨어진 16팀이 추첨합니다. 플레이인에 못 간 팀은 공 3개(가장 나쁜 세 팀은 2개), 9·10번 시드는 2개, 7·8번 시드전에서 진 팀은 1개입니다. 한 팀의 지명권은 1순위를 두 해 연속, 5순위 안을 세 해 연속 받을 수 없고, 걸리면 받을 수 있는 첫 순위로 밀립니다.'],
  ];
  let memo = {};
  function odds(G) { const key = `${G.season}|${G.date}|${G.phase}`; if (memo.G !== G || memo.key !== key) memo = { G, key, v: Season.lotteryOdds(G, 4000) }; return memo.v; }
  function lottery() {
    const G = G_(), y = G.season, lt = G.lottery, rule = RULES.find(r => y <= r[0]), pc = v => `${(v * 100).toFixed(1)}%`;
    App.head({ title: `${y} 드래프트 로터리`, sub: rule[1] });
    const own = t => G.picks.find(k => k.season === y && k.round === 1 && k.orig === t && !k.bonus), to = t => { const k = own(t); return k && k.tid !== t ? ` <span class="small muted">→ ${App.tchip(G.teams[k.tid])}</span>` : k ? '' : ' <span class="pill bad">박탈</span>'; };
    let main;
    if (lt) {
      const rows = lt.order.slice(0, lt.pre.length).map((t, i) => { const pre = lt.pre.indexOf(t) + 1, d = pre - (i + 1); return `<tr class="${(own(t) || {}).tid === G.userTid ? 'me' : ''}"><td class="r"><b class="num big">${i + 1}</b></td><td class="two">${App.tchip(G.teams[t])} ${App.tlink(G.teams[t])}${to(t)}<div class="show-m small muted">${App.recTxt(t)}${lt.balls ? ` · 공 ${lt.balls[t]}개` : ''}</div></td><td class="r hide-m">${App.recTxt(t)}</td><td class="r muted">${pre}번째</td>${lt.balls ? `<td class="r hide-m">${lt.balls[t]}개</td>` : ''}<td class="r">${lt.odds && lt.odds[t] !== undefined ? lt.odds[t].toFixed(1) + '%' : '-'}</td><td class="c">${d > 0 ? `<span class="dl up">▲${d}</span>` : d < 0 ? `<span class="dl dn">▼${-d}</span>` : '<span class="faint">-</span>'}</td></tr>`; }).join('');
      main = `<section class="card tight"><h2>${I('medal')}추첨 결과<span class="r">${esc(lt.info)}</span></h2><div class="tw"><table class="t"><thead><tr><th class="r">순위</th><th>팀</th><th class="r hide-m">성적</th><th class="r">추첨 전</th>${lt.balls ? '<th class="r hide-m">공</th>' : ''}<th class="r">1순위<span class="hide-m"> 확률</span></th><th class="c">변화</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
    } else {
      const o = odds(G), max = Math.max(...o.rows.map(r => r.first), 0.01), lm = o.limits, lim = t => !lm ? '' : lm.top5.includes(t) ? ' <span class="flag warn" title="두 해 연속 5순위 안이어서 올해는 6순위부터">5순위 안 불가</span>' : lm.first.includes(t) ? ' <span class="flag warn" title="지난해 1순위여서 올해는 2순위부터">1순위 불가</span>' : '';
      main = `<section class="card tight"><h2>${I('medal')}오늘 순위로 추첨한다면<span class="r">같은 추첨을 4,000번 해 본 결과</span></h2><div class="tw"><table class="t"><thead><tr><th class="r">#</th><th>팀</th><th class="r hide-m">성적</th>${o.rows[0] && o.rows[0].balls !== null ? '<th class="r hide-m">공</th>' : ''}<th class="r">1순위</th><th class="hide-m"></th><th class="r">${o.top}순위 안</th><th class="r">평균 순위</th></tr></thead><tbody>${o.rows.map((r, i) => `<tr class="${(own(r.tid) || {}).tid === G.userTid ? 'me' : ''}"><td class="r muted">${i + 1}</td><td class="two">${App.tchip(G.teams[r.tid])} ${App.tlink(G.teams[r.tid])}${to(r.tid)}${lim(r.tid)}<div class="show-m small muted">${App.recTxt(r.tid)}${r.balls !== null ? ` · 공 ${r.balls}개` : ''}</div></td><td class="r hide-m">${App.recTxt(r.tid)}</td>${r.balls !== null ? `<td class="r hide-m">${r.balls}개</td>` : ''}<td class="r"><b>${pc(r.first)}</b></td><td class="hide-m" style="width:22%"><div class="bar"><i style="width:${Math.round(r.first / max * 100)}%"></i></div></td><td class="r">${pc(r.top)}</td><td class="r">${r.avg.toFixed(1)}</td></tr>`).join('')}</tbody></table></div></section>`;
    }
    const hist = G.lotHist || {}, real = (D().now && D().now.lotHist) || {}, ys = [...new Set([...Object.keys(hist), ...Object.keys(real)].map(Number))].filter(v => v < y || (v === y && lt)).sort((a, b) => b - a).slice(0, 12);
    const chip = (v, yr) => hist[yr] ? App.tchip(G.teams[v]) : (() => { const t = G.teams.find(x => x.abbr === v); return t ? App.tchip(t) : `<span class="pill">${esc(v)}</span>`; })();
    const past = ys.length ? `<table class="t"><thead><tr><th>해</th><th>1~5순위</th></tr></thead><tbody>${ys.map(v => `<tr><td>${v}</td><td><span class="row" style="gap:5px">${(hist[v] || real[v]).map(x => chip(x, v)).join('')}</span></td></tr>`).join('')}</tbody></table>` : App.empty('아직 치른 로터리가 없습니다');
    return `<div class="cols"><div class="stack">${main}</div><div class="stack">${App.panel('이 시즌의 방식', `<h3>${rule[1]}</h3><p style="margin:0">${rule[2]}</p>`, { ic: 'info' })}${App.panel('지난 로터리', past, { ic: 'history', cls: ys.length ? 'tight' : '' })}
      ${App.panel('방식의 변화', `<table class="t"><tbody>${RULES.map(([to2, n], i) => `<tr class="${rule[1] === n ? 'me' : ''}"><td class="muted num">${i ? RULES[i - 1][0] + 1 : ''}~${to2 === 9999 ? '' : to2}</td><td>${n}</td></tr>`).join('')}</tbody></table>`, { ic: 'clock', cls: 'tight' })}</div></div>`;
  }

  // ---------- 지난 드래프트 ----------
  function history() {
    const G = G_(), d = D(), inGame = [...new Set(Object.values(G.players).filter(p => p.draft && p.draft.year >= G.startYear && p.draft.tid !== undefined).map(p => p.draft.year))];
    const ys = [...new Set([...inGame, ...Object.keys(d.drafts).map(Number).filter(y => y < G.startYear)])].sort((a, b) => b - a);
    const y = ys.includes(+App.ui.tabs.dhY) ? +App.ui.tabs.dhY : ys[0];
    App.head({ sub: y ? `${y}년 · ${inGame.includes(y) ? '우리 게임의 드래프트' : '실제 역사'}` : '' });
    if (!y) return App.panel('지난 드래프트', App.empty('아직 치른 드래프트가 없습니다'), { ic: 'history' });
    const sel = `<div class="fbar"><label>연도 <select data-change="dhY">${ys.map(v => `<option value="${v}" ${v === y ? 'selected' : ''}>${v}${inGame.includes(v) ? '' : ' (실제)'}</option>`).join('')}</select></label><button class="btn sm" data-act="dhGo" data-y="${ys[ys.indexOf(y) + 1] || ''}" ${ys.indexOf(y) < ys.length - 1 ? '' : 'disabled'}>${I('left', 'sm')}이전 해</button><button class="btn sm" data-act="dhGo" data-y="${ys[ys.indexOf(y) - 1] || ''}" ${ys.indexOf(y) > 0 ? '' : 'disabled'}>다음 해${I('right', 'sm')}</button></div>`;
    let rows;
    if (inGame.includes(y)) {
      rows = Object.values(G.players).filter(p => p.draft && p.draft.year === y && p.draft.tid !== undefined).sort((a, b) => a.draft.pick - b.draft.pick).map(p => {
        const car = p.stats.filter(l => !l.po).reduce((s, l) => ({ gp: s.gp + l.gp, pts: s.pts + l.pts, reb: s.reb + l.orb + l.drb, ast: s.ast + l.ast }), { gp: 0, pts: 0, reb: 0, ast: 0 });
        return `<tr class="${p.draft.tid === G.userTid ? 'me' : ''}" data-pid="${p.pid}"><td class="r num">${p.draft.pick}</td><td>${App.tchip(G.teams[p.draft.tid])}</td><td class="two">${App.plink(p)}<div class="show-m small muted">${p.pos} · 지금 ${p.tid >= 0 ? esc(G.teams[p.tid].abbr) : App.tname(p.tid)}</div></td><td class="c hide-m">${p.pos}</td><td class="hide-m">${p.tid >= 0 ? App.tchip(G.teams[p.tid]) : `<span class="muted small">${App.tname(p.tid)}</span>`}</td><td class="c">${p.tid === -3 ? '-' : App.ovr(p.ovr)}</td><td class="r">${car.gp || '-'}</td><td class="r">${car.gp ? (car.pts / car.gp).toFixed(1) : '-'}</td><td class="r">${car.gp ? (car.reb / car.gp).toFixed(1) : '-'}</td><td class="r">${car.gp ? (car.ast / car.gp).toFixed(1) : '-'}</td></tr>`;
      }).join('');
      rows = `<table class="t"><thead><tr><th class="r">순위</th><th><span class="hide-m">지명 </span>팀</th><th>선수</th><th class="c hide-m">포지션</th><th class="hide-m">지금 소속</th><th class="c">능력</th><th class="r">경기</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th></tr></thead><tbody>${rows}</tbody></table>`;
    } else {
      const AW = { MVP: 'MVP', FMVP: '파이널 MVP', DPOY: '수비수상', ROY: '신인왕', '6MOY': '식스맨상', MIP: '기량발전상' };
      const aw = rid => { const c = {}; for (const x of (d.awards[rid] || '').split(',')) { const k = x.split(':')[1]; if (k === 'AS') c.AS = (c.AS || 0) + 1; else if (k === 'CH') c.CH = (c.CH || 0) + 1; else if (AW[k]) c[k] = (c[k] || 0) + 1; } return c; };
      rows = `<table class="t"><thead><tr><th class="r">순위</th><th><span class="hide-m">지명 </span>팀</th><th>선수</th><th class="hide-m">출신</th><th class="c hide-m">NBA 경력</th><th>주요 이력</th></tr></thead><tbody>${(d.drafts[y] || []).map(([pick, round, tm, rid]) => {
        const b = d.players[rid] || [rid], c = aw(rid), pid = G.ridMap && G.ridMap[rid], p = pid !== undefined ? G.players[pid] : null, ab = tm === 'CHA' && y >= 2014 ? 'CHO' : tm, row = d.seasons[y] && d.seasons[y].teams.find(t => t[0] === ab) || d.seasons[y + 1] && d.seasons[y + 1].teams.find(t => t[0] === ab);
        const out = [b[5] ? '<span class="pill warn">명예의 전당</span>' : '', c.MVP ? `<span class="pill good">MVP ${c.MVP}회</span>` : '', c.AS ? `<span class="pill">올스타 ${c.AS}회</span>` : '', c.CH ? `<span class="pill">우승 ${c.CH}회</span>` : '', c.ROY ? '<span class="pill">신인왕</span>' : ''].filter(Boolean).join(' ');
        const car = b[6] ? `${U.seasonLabel(b[6])} ~${b[7] >= G.startYear - 1 ? '' : ` ${U.seasonLabel(b[7])}`}` : `<span class="faint">${y >= G.startYear - 2 ? '데뷔 전' : '뛰지 못함'}</span>`;
        return `<tr><td class="r num">${pick}</td><td title="${row ? esc(d.ko[row[1]] || row[1]) : ''}">${row ? `<span class="tchip" style="${App.tstyle({ colors: d.colors[ab] || ['#555555', '#cccccc'] })}">${esc(ab)}</span>` : esc(tm)}</td><td class="two">${p ? App.plink(p) : `<b>${esc(b[0])}</b>`}<div class="show-m small muted">${[esc(b[4] || ''), car].filter(Boolean).join(' · ')}</div></td><td class="small hide-m">${esc(b[4] || '-')}</td><td class="c num hide-m">${car}</td><td class="wrap">${out || '<span class="faint">-</span>'}</td></tr>`;
      }).join('')}</tbody></table>`;
    }
    return `${sel}<section class="card tight"><div class="tw">${rows}</div></section>`;
  }
  A.dhY = el => { App.ui.tabs.dhY = el.value; App.rerender(); };
  A.dhGo = el => { if (el.dataset.y) { App.ui.tabs.dhY = el.dataset.y; App.rerender(); } };
})();
