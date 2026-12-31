// 자료: 데이터 허브(팀 분석·선수 효율·시즌 흐름) · 리그 통계 · 구단 목록 · 팀 화면
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, Season = HM.Season, AI = HM.AI, App = HM.App, I = HM.Icon, Dyn = HM.Dyn, Ch = HM.Charts, Adv = HM.Adv;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G;
  const sg = v => { const s = v.toFixed(1); return s === '-0.0' ? '0.0' : (v > 0 && s !== '0.0' ? '+' : '') + s; };
  const TS = l => l.pts / (2 * (l.fga + 0.44 * l.fta) || 1) * 100;

  // 팀별로 상대가 우리에게 남긴 기록(정규시즌). 이번 시즌 경기별 기록에서 모은다
  let osc = null;
  App.oppStats = () => {
    const G = G_(), key = `${G.season}|${G.date}|${G.lastUserGame || 0}`; if (osc && osc.key === key && osc.G === G) return osc.by;
    const by = {}; if (!G.logs || G.logsSeason !== G.season) return by;
    const gm = new Map(); for (const g of G.schedule) if (g.type === 'reg' && g.played) gm.set(g.gid, g);
    for (const pid in G.logs) for (const r of G.logs[pid]) { const g = gm.get(r[0]); if (!g) continue; const t = g.h === r[1] ? g.a : g.h, o = by[t] = by[t] || { orb: 0, drb: 0, tov: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0 }; o.orb += r[5]; o.drb += r[6]; o.tov += r[10]; o.fgm += r[11]; o.fga += r[12]; o.tpm += r[13]; o.tpa += r[14]; o.ftm += r[15]; o.fta += r[16]; }
    osc = { key, G, by }; return by;
  };
  // 데이터 허브용 팀 지표: [갈래, 키, 이름, 설명, 낮을수록 좋은가]
  const M = [
    ['공격', 'ortg', '공격 효율', '100번 공격할 때 넣는 점수'], ['공격', 'efg', '슛 효율', '3점의 값어치를 더해 계산한 야투율(eFG%)'], ['공격', 'tovp', '턴오버 비율', '100번 공격할 때 턴오버', 1], ['공격', 'orbp', '공격 리바운드 비율', '놓친 슛 가운데 다시 잡은 비율'], ['공격', 'ftr', '자유투 생산', '야투 시도 100번당 자유투 득점'], ['공격', 'tpr', '3점 비중', '전체 슛 가운데 3점 비율'], ['공격', 'astr', '어시스트 비율', '성공한 야투 가운데 어시스트를 받은 비율'],
    ['수비', 'drtg', '수비 효율', '100번 수비할 때 내주는 점수', 1], ['수비', 'oefg', '상대 슛 효율', '상대 eFG%', 1], ['수비', 'otov', '상대 턴오버 비율', '상대가 100번 공격할 때 턴오버'], ['수비', 'drbp', '수비 리바운드 비율', '상대가 놓친 슛을 잡아낸 비율'], ['수비', 'oftr', '상대 자유투 허용', '상대 야투 100번당 자유투 득점', 1], ['수비', 'otpp', '상대 3점 성공률', '', 1], ['수비', 'blkstl', '스틸+블록', '경기당'],
    ['경기 방식', 'pace', '템포', '경기당 공격 횟수'], ['경기 방식', 'net', '순 효율', '공격 효율 − 수비 효율'],
  ];
  App.hubRows = () => {
    const rows = App.teamStats(), op = App.oppStats();
    if (!rows.length || rows[0].hub) return rows;
    for (const r of rows) {
      const s = r.s, o = op[r.tid] || null; r.hub = true;
      r.tpr = s.tpa / Math.max(1, s.fga) * 100; r.astr = s.ast / Math.max(1, s.fgm) * 100; r.blkstl = r.stl + r.blk;
      if (o) { const poss = o.fga + 0.44 * o.fta - o.orb + o.tov; r.oefg = (o.fgm + 0.5 * o.tpm) / Math.max(1, o.fga) * 100; r.otov = o.tov / Math.max(1, poss) * 100; r.drbp = s.drb / Math.max(1, s.drb + o.orb) * 100; r.oftr = o.ftm / Math.max(1, o.fga) * 100; r.otpp = o.tpm / Math.max(1, o.tpa) * 100; }
    }
    for (const [, k, , , low] of M) rows.filter(r => r[k] !== undefined).sort((a, b) => low ? a[k] - b[k] : b[k] - a[k]).forEach((r, i) => { r.rank[k] = i + 1; });
    return rows;
  };

  // ---------- 슛 분포 지도(육각형) ----------
  const HX = 15, zoneOf = s => { const [x, y, , , k] = s; if (k === 0) return 0; if (k === 2) return y <= 14.2 && Math.abs(x - 25) >= 21.4 ? 3 : 4; return Math.abs(x - 25) <= 8 && y <= 19 ? 1 : 2; };
  const ZN = ['골밑', '페인트존 점퍼', '중거리', '코너 3점', '정면·45도 3점'];
  App.shotMap = (shots, base) => {
    const zb = ZN.map(() => [0, 0]), z = ZN.map(() => [0, 0]);
    for (const s of base) { const k = zb[zoneOf(s)]; k[0]++; k[1] += s[2]; }
    const hex = {}; for (const s of shots) {
      const k = zoneOf(s); z[k][0]++; z[k][1] += s[2];
      const w = HX * Math.sqrt(3), X = s[0] * 10, Y = s[1] * 10, rowN = Math.round(Y / (HX * 1.5)), c = Math.round((X - (rowN % 2 ? w / 2 : 0)) / w), id = rowN + ',' + c;
      const h = hex[id] = hex[id] || { x: c * w + (rowN % 2 ? w / 2 : 0), y: rowN * HX * 1.5, n: 0, m: 0, zd: {} }; h.n++; h.m += s[2]; h.zd[k] = (h.zd[k] || 0) + 1;
    }
    const hs = Object.values(hex), big = hs.map(h => h.n).sort((a, b) => b - a)[Math.floor(hs.length * 0.04)] || 1, out = [];
    for (const h of hs) {
      if (h.n < Math.max(1, shots.length / 900)) continue;
      const k = +Object.keys(h.zd).sort((a, b) => h.zd[b] - h.zd[a])[0], zp = zb[k][0] ? zb[k][1] / zb[k][0] : 0.45, own = (z[k][1] + 40 * zp) / (z[k][0] + 40), p = (h.m + 16 * own) / (h.n + 16), d = (p - zp) * 100, c = d > 6 ? 'p2' : d > 2 ? 'p1' : d < -6 ? 'n2' : d < -2 ? 'n1' : 'z';
      const r = HX * Math.max(0.3, Math.min(1, Math.sqrt(h.n / big))), pt = [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i + 30); return `${(h.x + r * Math.cos(a)).toFixed(1)},${(h.y + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
      out.push(`<polygon class="hx ${c}" points="${pt}"><title>${ZN[k]} · ${h.n}번 던져 ${h.m}번 성공(${Math.round(h.m / h.n * 100)}%)</title></polygon>`);
    }
    const tot = shots.length || 1;
    return `<div class="smap"><div><svg viewBox="0 0 500 380" class="court flat" role="img" aria-label="슛 분포 지도"><g class="hxs">${out.join('')}</g><g class="cl2" fill="none"><rect x="1" y="1" width="498" height="378"/><rect x="170" y="1" width="160" height="189"/><circle cx="250" cy="190" r="60"/><path d="M30,1 L30,142 A237.5,237.5 0 0 0 470,142 L470,1"/><line x1="220" y1="40" x2="280" y2="40"/><circle cx="250" cy="52.5" r="7.5"/></g></svg>
        <div class="hxl small muted"><span>적게</span><i class="hz" style="width:6px;height:6px"></i><i class="hz" style="width:10px;height:10px"></i><i class="hz" style="width:14px;height:14px"></i><span>많이 던짐</span><span class="sp"></span><span>안 들어감</span><i class="n2"></i><i class="n1"></i><i class="z"></i><i class="p1"></i><i class="p2"></i><span>잘 들어감</span></div></div>
      <table class="t"><thead><tr><th>구역</th><th class="r">비중</th><th class="r">성공률</th><th class="r" title="우리 경기에서 두 팀이 던진 슛 전체의 성공률과 비교">평균 대비</th></tr></thead><tbody>${ZN.map((n, i) => { const p = z[i][0] ? z[i][1] / z[i][0] * 100 : null, b = zb[i][0] ? zb[i][1] / zb[i][0] * 100 : null; return `<tr><td>${n}</td><td class="r">${Math.round(z[i][0] / tot * 100)}%</td><td class="r">${p === null ? '-' : p.toFixed(1) + '%'}</td><td class="r ${p !== null && b !== null ? p - b > 1 ? 'goodtx' : p - b < -1 ? 'badtx' : 'muted' : ''}">${p === null || b === null ? '-' : sg(p - b)}</td></tr>`; }).join('')}</tbody></table></div>`;
  };

  // ---------- 데이터 허브: 팀 분석 ----------
  const few = G => { const r = L.rec(G, G.userTid); return r.w + r.l < 3; };
  const later = () => `<div class="card">${App.empty('세 경기를 치르면 분석이 나옵니다', '팀 효율, 상대 슛 허용, 슛 분포를 리그 전체와 비교합니다.')}</div>`;
  function hubTeam() {
    const G = G_(), me = G.userTid; if (few(G)) return later();
    const rows = App.hubRows(), n = rows.length, my = rows.find(r => r.tid === me), av = k => U.avg(rows.filter(r => r[k] !== undefined).map(r => r[k]));
    const vsT = App.ui.tabs.dvs !== undefined && rows.some(r => String(r.tid) === App.ui.tabs.dvs && r.tid !== me) ? rows.find(r => String(r.tid) === App.ui.tabs.dvs) : null;
    const pct20 = (r, k) => r.rank[k] ? 1 + (n - r.rank[k]) / (n - 1) * 19 : 10, AX = [['슛 효율', 'efg'], ['볼 관리', 'tovp'], ['공격 리바', 'orbp'], ['자유투', 'ftr'], ['슛 저지', 'oefg'], ['턴오버 유도', 'otov'], ['수비 리바', 'drbp'], ['파울 관리', 'oftr']];
    const series = [{ name: my.t.ko, cls: 's1', values: AX.map(a => pct20(my, a[1])) }].concat(vsT ? [{ name: vsT.t.ko, cls: 's2', values: AX.map(a => pct20(vsT, a[1])) }] : [{ name: '리그 중간', cls: 'sg', values: AX.map(() => 10.5) }]);
    const radar = Ch.box('radar', { axes: AX.map(a => a[0]), max: 20, series }, { h: 300, label: '팀 유형', fmt: v => `${Math.max(1, Math.round(n - (v - 1) / 19 * (n - 1)))}위` });
    const sc = Ch.box('scatter', { points: rows.map(r => ({ x: r.ortg, y: r.drtg, label: r.t.abbr, name: r.t.ko, me: r.tid === me, lab: r.rank.net <= 4 || r.rank.net > n - 3 || vsT === r, cls: vsT === r ? 's2' : 'sg', href: `#/team/${r.tid}`, tip: [['', '순 효율', sg(r.net)]] })), xl: '공격 효율', yl: '수비 효율(위로 갈수록 좋음)', flipY: true, refX: av('ortg'), refY: av('drtg'), corners: ['수비로 버티는 팀', '강팀', '재건이 필요한 팀', '공격으로 이기는 팀'] }, { h: 320, label: '공격 효율과 수비 효율' });
    const table = g => `<table class="t hub"><thead><tr><th>${g}</th><th class="r">${esc(my.t.abbr)}</th>${vsT ? `<th class="r">${esc(vsT.t.abbr)}</th>` : ''}<th class="r">리그 평균</th><th class="r">순위</th><th></th></tr></thead><tbody>${M.filter(m => m[0] === g && my[m[1]] !== undefined).map(([, k, l, why]) => `<tr><td title="${esc(why)}">${l}</td><td class="r"><b>${my[k].toFixed(1)}</b></td>${vsT ? `<td class="r">${vsT[k].toFixed(1)}</td>` : ''}<td class="r muted">${av(k).toFixed(1)}</td><td class="r">${App.rankTxt(my.rank[k], n)}</td><td style="width:26%"><div class="bar"><i class="${my.rank[k] <= n * 0.2 ? 'good' : my.rank[k] > n * 0.8 ? 'bad' : ''}" style="width:${Math.round((n - my.rank[k] + 1) / n * 100)}%"></i></div></td></tr>`).join('')}</tbody></table>`;
    // 우리 경기의 슛
    const gs = App.myGames().filter(g => g.played && G.games[g.gid] && G.games[g.gid].shots), side = App.ui.tabs.dshot === 'opp' ? 'opp' : 'my', mine = [], opp = [];
    for (const g of gs) for (const s of G.games[g.gid].shots) ((g.h === me ? 0 : 1) === s[3] ? mine : opp).push(s);
    const best = M.filter(m => my.rank[m[1]] && m[1] !== 'pace' && m[1] !== 'tpr').sort((a, b) => my.rank[a[1]] - my.rank[b[1]]), txt = l => l.map(m => `<b>${m[2]}</b>(${my.rank[m[1]]}위)`).join(', ');
    App.head({ sub: `순 효율 ${sg(my.net)} · 리그 ${my.rank.net}위` });
    const kp = [['공격 효율', my.ortg.toFixed(1), my.rank.ortg], ['수비 효율', my.drtg.toFixed(1), my.rank.drtg], ['순 효율', sg(my.net), my.rank.net], ['템포', my.pace.toFixed(1), my.rank.pace], ['경기당 득점', my.pts.toFixed(1), my.rank.pts], ['경기당 실점', my.opp.toFixed(1), my.rank.opp]];
    return `<div class="kpis">${kp.map(([a, b, r]) => `<div><h3>${a}</h3><b>${b}</b><div class="small">${App.rankTxt(r, n)} <span class="muted">/ ${n}팀</span></div></div>`).join('')}</div>
      <div class="fbar" style="margin-top:10px"><label>비교할 팀 <select data-change="dvs" aria-label="비교할 팀"><option value="">리그 평균</option>${G.teams.filter(t => t.tid !== me).sort((a, b) => a.ko.localeCompare(b.ko, 'ko')).map(t => `<option value="${t.tid}" ${vsT && vsT.tid === t.tid ? 'selected' : ''}>${esc(t.ko)}</option>`).join('')}</select></label><span class="small muted">강점 ${txt(best.slice(0, 3))} · 약점 ${txt(best.slice(-3).reverse())}</span></div>
      <div class="grid g2">${App.panel('팀 유형', radar, { ic: 'target', r: '부문별 리그 순위(바깥이 1위)' })}${App.panel('공격과 수비', sc, { ic: 'chart', r: '점선은 리그 평균' })}
      ${App.panel('공격 지표', table('공격'), { ic: 'ball', cls: 'tight' })}${App.panel('수비 지표', table('수비'), { ic: 'person', cls: 'tight' })}</div>
      <div style="margin-top:10px">${App.panel('슛 분포', mine.length > 60 ? App.shotMap(side === 'my' ? mine : opp, mine.concat(opp)) : App.empty('경기를 더 치르면 슛 분포가 나옵니다'), { ic: 'target', r: `${App.seg('dshot', [['my', '우리 공격'], ['opp', '우리 수비(상대 슛)']], side)}` })}</div>`;
  }
  A.dvs = el => { App.ui.tabs.dvs = el.value; App.rerender(); };

  // ---------- 데이터 허브: 선수 효율 ----------
  // 선수의 고급 기록(정규 0 / 플레이오프 1)
  App.advLine = (p, po = 0) => {
    const l = App.line(p, po); if (!l || !l.gp || !l.min) return null;
    const ts = App.teamStats(po).find(r => r.tid === (l.tid >= 0 ? l.tid : p.tid)), k36 = 36 / l.min, use = l.fga + 0.44 * l.fta + l.tov;
    return { l, gp: l.gp, mpg: l.min / l.gp, ts: l.fga ? TS(l) : null, efg: l.fga ? (l.fgm + 0.5 * l.tpm) / l.fga * 100 : null, usg: ts ? use * (ts.gp * 48) / (l.min * (ts.s.fga + 0.44 * ts.s.fta + ts.s.tov)) * 100 : null, atr: l.tov ? l.ast / l.tov : l.ast, p36: l.pts * k36, r36: (l.orb + l.drb) * k36, a36: l.ast * k36, d36: (l.stl + l.blk) * k36, tpr: l.fga ? l.tpa / l.fga * 100 : 0, ftr: l.fga ? l.fta / l.fga * 100 : 0, pm48: l.pm / l.min * 48, rat: l.rat / l.gp };
  };
  App.advTable = (id, players, opt = {}) => {
    const G = G_(), m = new Map(players.map(p => [p.pid, App.advLine(p, opt.po || 0)])), x = p => m.get(p.pid) || {};
    const c = (k, label, title, d = 1, f) => ({ k, label, title, cls: 'r', v: p => x(p)[k] ?? null, f: p => { const v = x(p)[k]; return v === null || v === undefined ? '<span class="faint">-</span>' : f ? f(v) : v.toFixed(d); } });
    return App.table(id, [{ k: 'name', label: '이름', f: p => App.plink(p) + (opt.league ? '' : App.flags(p, opt.own)), v: p => p.name }].concat(opt.league ? [{ k: 'team', label: '팀', v: p => p.tid >= 0 ? G.teams[p.tid].abbr : 'zz', f: p => p.tid >= 0 ? App.tchip(G.teams[p.tid]) : '<span class="pill">FA</span>' }] : [], [{ k: 'pos', label: '포지션', cls: 'c', v: p => HM.Ratings.POS.indexOf(p.pos), f: p => p.pos }, { k: 'ovr', label: '능력', cls: 'c', v: p => p.ovr, f: p => App.ovr(p.ovr) },
      c('gp', '경기', '', 0), c('mpg', '분', '경기당 출전 시간'), c('usg', '점유율', '코트에 있을 때 팀 공격 가운데 자기가 끝낸 비율(%)'), c('ts', 'TS%', '3점과 자유투까지 넣은 실질 슛 효율'), c('efg', 'eFG%', '3점의 값어치를 더한 야투율'), c('tpr', '3점 비중', '슛 가운데 3점 비율(%)', 0), c('ftr', '자유투 비중', '야투 시도 100번당 자유투 시도', 0), c('atr', '어시/턴', '턴오버 하나당 어시스트'), c('p36', '득점36', '36분당 득점'), c('r36', '리바36', '36분당 리바운드'), c('a36', '어시36', '36분당 어시스트'), c('d36', '스틸블록36', '36분당 스틸+블록'), c('pm48', '±48', '48분당 팀 득실', 1, v => `<span class="${v > 1 ? 'goodtx' : v < -1 ? 'badtx' : ''}">${sg(v)}</span>`), c('rat', '평점', '', 2, v => `<span class="av ${App.ratCls(v)}">${v.toFixed(2)}</span>`)]), players.filter(p => m.get(p.pid)), { sort: opt.sort || { k: 'mpg', dir: -1 }, limit: opt.limit, stick: true, rowCls: opt.rowCls });
  };
  const DSC = {
    eff: ['점유율과 효율', '공격 점유율(%)', '실질 슛 효율(TS%)', p => { const a = App.advLine(p); return a && a.usg !== null && a.ts !== null ? [a.usg, a.ts] : null; }, ['아껴 쓰는 효율형', '효율 좋은 주득점원', '역할이 작은 선수', '많이 던지는 비효율형']],
    two: ['공격과 수비', '공격 기여(100포제션당)', '수비 기여(100포제션당)', p => [p.o, p.d], ['수비 전문', '공수 겸장', '', '공격 전문']],
    ast: ['득점과 패스', '36분당 득점', '36분당 어시스트', p => { const a = App.advLine(p); return a ? [a.p36, a.a36] : null; }, ['패스 먼저', '득점도 패스도', '', '득점 먼저']],
    age: ['나이와 능력', '나이', '능력', p => [App.age(p), p.ovr], ['지금도 뛰어난 유망주', '노련한 주축', '', '']],
    val: ['연봉과 능력', '연봉(백만 달러)', '능력', p => p.contract ? [p.contract.amt / 1000, p.ovr] : null, ['알짜 계약', '제값 하는 스타', '', '부담되는 계약']],
  };
  function hubPlayers() {
    const G = G_(), k = DSC[App.ui.tabs.dsc] ? App.ui.tabs.dsc : 'eff', pf = App.ui.tabs.dpos || 'all', d = DSC[k];
    const need = k === 'eff' || k === 'ast'; if (need && few(G)) App.ui.tabs.dsc = 'two';
    const minMp = need ? 14 : 0, pool = Object.values(G.players).filter(p => p.tid >= 0 && App.posHit(p, pf)).filter(p => { if (!need) return p.ovr >= 70 || p.tid === G.userTid; const l = App.line(p); return l && l.gp >= 3 && (l.min / l.gp >= minMp); });
    const pts = pool.map(p => ({ p, v: d[3](p) })).filter(x => x.v && x.v.every(v => Number.isFinite(v)));
    const top = new Set(pts.filter(x => x.p.tid !== G.userTid).sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 8).map(x => x.p.pid)), xs = pts.map(x => x.v[0]), ys = pts.map(x => x.v[1]);
    const ch = pts.length > 5 ? Ch.box('scatter', { points: pts.map(({ p, v }) => ({ x: v[0], y: v[1], label: HM.Sim.shortName(p.name), name: `${p.name} (${G.teams[p.tid].abbr})`, me: p.tid === G.userTid, lab: top.has(p.pid), href: `#/player/${p.pid}`, tip: [['', '능력', Math.round(p.ovr)]] })), xl: d[1], yl: d[2], refX: U.avg(xs), refY: U.avg(ys), corners: d[4] }, { h: App.isPhone() ? 340 : 440, label: d[0], table: false }) : App.empty('경기를 더 치르면 나옵니다');
    App.head({ sub: `리그 ${pts.length}명 · 우리 팀 ${pts.filter(x => x.p.tid === G.userTid).length}명` });
    return `<div class="fbar">${App.seg('dsc', Object.entries(DSC).map(([a, b]) => [a, b[0]]), k)}${App.seg('dpos', App.POSF, pf)}</div>
      ${App.panel(d[0], ch, { ic: 'chart', r: '파란 점이 우리 선수, 점선은 평균' })}
      <div style="margin-top:10px">${App.panel('우리 선수 효율', App.advTable('advmy', L.roster(G, G.userTid), { own: true }), { ic: 'users', cls: 'tight', r: '정규시즌' })}</div>
      <div class="note" style="margin-top:10px">점유율은 코트에 있을 때 팀 공격을 얼마나 책임졌는지, TS%는 던진 만큼 넣었는지를 봅니다. 점유율이 높으면서 TS%도 평균 위라면 공격을 더 맡겨도 좋습니다. 맡길 양은 <a class="lnk" href="#/tactics/orders">개인 지시</a>에서 정합니다.</div>`;
  }

  // ---------- 데이터 허브: 시즌 흐름 ----------
  function hubTrend() {
    const G = G_(), me = G.userTid; if (few(G)) return later();
    const reg = App.myGames().filter(g => g.played && g.type === 'reg'), t = G.teams[me], phone = App.isPhone(), y = G.season;
    // 5할 기준 승패 차: 우리 / 컨퍼런스 1위 / 직행 마지막 자리
    const conf = G.teams.filter(x => x.conf === t.conf).map(x => x.tid), st = Season.standings(G, t.conf), cut = y >= 2021 ? 6 : y <= 1983 ? 6 : 8, first = st[0].t.tid, sixth = (st[cut - 1] || st[st.length - 1]).t.tid;
    const lines = [[me, 's1']].concat(first !== me ? [[first, 's2']] : [[st[1].t.tid, 's2']], sixth !== me && sixth !== first ? [[sixth, 'sg']] : []);
    const days = [...new Set(G.schedule.filter(g => g.played && g.type === 'reg').map(g => g.date))].sort(), marks = days.filter((d, i) => i % 7 === 6 || i === days.length - 1);
    const diff = {}; for (const [tid] of lines) { let v = 0, i = 0; const gs = G.schedule.filter(g => g.played && g.type === 'reg' && (g.h === tid || g.a === tid)); diff[tid] = marks.map(d => { while (i < gs.length && gs[i].date <= d) { v += App.outcome(gs[i], tid).win ? 1 : -1; i++; } return v; }); }
    void conf;
    const flow = Ch.box('line', { x: marks.map(U.fmtDateShort), series: lines.map(([tid, cls]) => ({ name: G.teams[tid].ko, cls, values: diff[tid] })), refs: [{ v: 0, label: '5할' }] }, { h: 240, label: '5할 기준 승패 차', fmt: v => (v > 0 ? '+' : '') + Math.round(v) });
    const last = reg.slice(phone ? -20 : -41), mg = last.map(g => { const o = App.outcome(g, me); return o.my - o.op; });
    const cols = Ch.box('columns', { x: last.map(g => U.fmtDateShort(g.date)), v: mg, cls: mg.map(v => v > 0 ? 'sw' : 'sl'), tx: last.map(g => `${U.fmtDateShort(g.date)} ${App.vsMark(g, me)} ${App.outcome(g, me).opp.ko}`), tip: last.map((g, i) => [[mg[i] > 0 ? 'sw' : 'sl', mg[i] > 0 ? '승' : '패', `${App.outcome(g, me).my}-${App.outcome(g, me).op}`]]), href: last.map(g => `#/game/${g.gid}`), legend: [['sw', '이긴 경기'], ['sl', '진 경기']] }, { h: 200, label: '경기별 점수 차', fmt: v => (v > 0 ? '+' : '') + Math.round(v), table: false });
    // 10경기 이동 평균 공수 효율
    const eff = reg.map(g => { const b = G.games[g.gid]; if (!b) return null; const [a, c] = b.h === me ? b.res.teams : [b.res.teams[1], b.res.teams[0]], ps = s => { const z = k => U.sum(s.players.map(p => p[k] || 0)); return z('fga') + 0.44 * z('fta') - z('orb') + z('tov'); }; return { o: a.pts, d: c.pts, po: ps(a), pd: ps(c) }; }).filter(Boolean);
    const roll = k => eff.map((_, i) => { if (i < 4) return null; const w = eff.slice(Math.max(0, i - 9), i + 1); return k === 'o' ? U.sum(w.map(z => z.o)) / U.sum(w.map(z => z.po)) * 100 : U.sum(w.map(z => z.d)) / U.sum(w.map(z => z.pd)) * 100; });
    const lg = App.teamStats(), base = U.sum(lg.map(r => r.s.pts)) / U.sum(lg.map(r => r.pace * r.gp)) * 100;
    const ef = eff.length >= 6 ? Ch.box('line', { x: eff.map((_, i) => `${i + 1}경기`), series: [{ name: '공격 효율', cls: 's1', values: roll('o') }, { name: '수비 효율(낮을수록 좋음)', cls: 's2', values: roll('d') }], refs: [{ v: base, label: '리그 평균' }] }, { h: 240, label: '최근 10경기 공수 효율' }) : App.empty('여섯 경기를 치르면 나옵니다');
    const mo = {}; for (const g of reg) { const m = g.date.slice(0, 7), o = App.outcome(g, me), x = mo[m] = mo[m] || { w: 0, l: 0, f: 0, a: 0, h: [0, 0] }; if (o.win) x.w++; else x.l++; x.f += o.my; x.a += o.op; if (o.home && !g.neutral) x.h[o.win ? 0 : 1]++; }
    const best = reg.slice().sort((a, b) => { const x = App.outcome(a, me), z = App.outcome(b, me); return (z.my - z.op) - (x.my - x.op); });
    const gl = g => `<tr><td class="num">${U.fmtDateShort(g.date)}</td><td>${App.vsMark(g, me)} ${App.tchip(App.outcome(g, me).opp)}</td><td class="r">${App.resLink(g, me)}</td></tr>`;
    const r = L.rec(G, me), exp = Math.pow(r.pf, 13.91) / (Math.pow(r.pf, 13.91) + Math.pow(r.pa, 13.91)) * (r.w + r.l);
    App.head({ sub: `${r.w}승 ${r.l}패 · 득실로 본 기대 승수 ${exp.toFixed(1)}승` });
    return `<div class="cols"><div class="stack">${App.panel('5할 기준 승패 차', flow, { ic: 'chart', r: `${App.confName(t.conf)} 1위·${cut}위 팀과 비교` })}${App.panel('경기별 점수 차', cols, { ic: 'ball', r: `최근 ${last.length}경기` })}${App.panel('공수 효율 흐름', ef, { ic: 'target', r: '최근 10경기 평균' })}</div>
      <div class="stack">${App.panel('운과 실력', `<div class="kv"><span>실제 성적</span><span><b>${r.w}승 ${r.l}패</b></span><span>득실로 본 기대 성적</span><span>${exp.toFixed(1)}승 ${(r.w + r.l - exp).toFixed(1)}패</span></div><p class="small muted" style="margin:8px 0 0">${r.w - exp > 2 ? '접전을 많이 이겨 득실보다 좋은 성적입니다. 이 흐름이 계속되기는 어렵습니다.' : r.w - exp < -2 ? '득실에 비해 접전을 많이 졌습니다. 성적이 오를 여지가 있습니다.' : '성적이 경기 내용과 잘 맞습니다.'}</p>`, { ic: 'info' })}
      ${App.panel('월별 성적', `<table class="t"><thead><tr><th>달</th><th class="r">성적</th><th class="r">득점</th><th class="r">실점</th><th class="r">득실</th></tr></thead><tbody>${Object.entries(mo).map(([m, x]) => { const n = x.w + x.l; return `<tr><td>${+m.slice(5)}월</td><td class="r">${x.w}-${x.l}</td><td class="r">${(x.f / n).toFixed(1)}</td><td class="r">${(x.a / n).toFixed(1)}</td><td class="r ${x.f >= x.a ? 'goodtx' : 'badtx'}">${sg((x.f - x.a) / n)}</td></tr>`; }).join('')}</tbody></table>`, { ic: 'calendar', cls: 'tight' })}
      ${App.panel('가장 큰 승리와 패배', `<table class="t"><tbody>${best.slice(0, 3).map(gl).join('')}${best.slice(-3).reverse().map(gl).join('')}</tbody></table>`, { ic: 'bolt', cls: 'tight' })}</div></div>`;
  }
  S.data = tab => tab === 'players' ? hubPlayers() : tab === 'trend' ? hubTrend() : hubTeam();

  // ---------- 리그 통계 ----------
  S.stats = () => {
    const G = G_(), tab = ['lead', 'players', 'teams'].includes(App.ui.tabs.stats) ? App.ui.tabs.stats : 'lead', po = App.ui.tabs.statsPo === '1' ? 1 : 0, pf = App.ui.tabs.statsPos || 'all', rk = App.ui.tabs.statsRk === '1';
    const all = Object.values(G.players).filter(p => p.tid >= -1 && App.posHit(p, pf) && (!rk || p.yearsPro === 0)).map(p => ({ p, l: App.line(p, po) })).filter(x => x.l && x.l.gp > 0);
    const maxGp = Math.max(1, ...G.teams.map(t => { const r = L.rec(G, t.tid); return r.w + r.l; }));
    let body = '';
    if (tab === 'lead') {
      const q = po ? 3 : Math.max(1, Math.floor(maxGp * 0.55)), g = f => x => f(x.l) / x.l.gp;
      const cats = [['득점', g(l => l.pts)], ['리바운드', g(l => l.orb + l.drb)], ['어시스트', g(l => l.ast)], ['스틸', g(l => l.stl)], ['블록', g(l => l.blk)], ['출전 시간', g(l => l.min)], ['3점 성공', g(l => l.tpm)], ['야투율', x => x.l.fga >= (po ? 20 : maxGp * 3) ? x.l.fgm / x.l.fga * 100 : -1], ['3점 성공률', x => x.l.tpa >= (po ? 10 : maxGp * 1.2) ? x.l.tpm / x.l.tpa * 100 : -1], ['자유투 성공률', x => x.l.fta >= (po ? 10 : maxGp * 1.5) ? x.l.ftm / x.l.fta * 100 : -1], ['슛 효율(TS%)', x => x.l.fga >= (po ? 20 : maxGp * 5) ? TS(x.l) : -1], ['평점', g(l => l.rat), 2]];
      const board = ([nm, f, d]) => { const list = all.filter(x => x.l.gp >= q && f(x) > 0).sort((a, b) => f(b) - f(a)), top = list.slice(0, 7), mine = list.map((x, i) => [x, i]).filter(([x, i]) => x.p.tid === G.userTid && i >= 7).slice(0, 1), row = (x, i) => `<tr data-pid="${x.p.pid}" class="${x.p.tid === G.userTid ? 'me' : ''}"><td class="c muted">${i + 1}</td><td>${App.plink(x.p)}</td><td>${x.p.tid >= 0 ? App.tchip(G.teams[x.p.tid]) : ''}</td><td class="r"><b>${f(x).toFixed(d || 1)}</b></td></tr>`; return App.panel(nm, top.length ? `<table class="t"><tbody>${top.map(row).join('')}${mine.map(([x, i]) => row(x, i)).join('')}</tbody></table>` : '<p class="muted small" style="margin:0">기록이 없습니다.</p>', { cls: top.length ? 'tight' : '' }); };
      body = `<div class="grid g4 lead">${cats.map(board).join('')}</div><p class="small muted" style="margin:8px 2px 0">규정: ${q}경기 이상 출전, 성공률 부문은 정해진 시도 수 이상. 우리 선수가 7위 밖이면 마지막 줄에 따로 보여 줍니다.</p>`;
    } else if (tab === 'players') {
      const team = App.ui.tabs.statsTeam ?? 'all', view = App.ui.tabs.statsView === 'adv' ? 'adv' : 'std', lim = App.ui.tabs.statsAll === '1' ? undefined : 100, list = all.filter(x => team === 'all' || String(x.p.tid) === team).map(x => x.p);
      const cls = p => p.tid === G.userTid ? 'me' : '';
      body = `<div class="fbar">${App.seg('statsView', [['std', '기본 기록'], ['adv', '효율 기록']], view)}<select data-change="statsTeam" aria-label="팀"><option value="all">모든 팀</option>${G.teams.map(t => `<option value="${t.tid}" ${String(t.tid) === team ? 'selected' : ''}>${esc(t.ko)}</option>`).join('')}</select>${list.length > 100 ? `<button class="btn sm" data-act="tab" data-group="statsAll" data-tab="${lim ? '1' : '0'}">${lim ? `${list.length}명 모두 보기` : '100명만 보기'}</button>` : ''}</div>
        <section class="card tight">${view === 'adv' ? App.advTable('lgadv', list, { po, league: true, limit: lim, sort: { k: 'p36', dir: -1 }, rowCls: cls }) : App.rosterTable('lgstats', list, { tab: 'stats', po, league: true, limit: lim, rowCls: cls })}</section>`;
    } else {
      const rows = po ? App.teamStats(1) : App.hubRows(), c = (k, label, title, d = 1) => ({ k, label, title, cls: 'r', v: x => x[k] ?? null, f: x => x[k] === undefined ? '-' : x[k].toFixed(d) });
      const view = App.ui.tabs.statsView === 'adv' && !po ? 'adv' : 'std', nm = { k: 'team', label: '팀', f: x => `${App.tchip(x.t)} ${App.tlink(x.t)}`, v: x => x.t.ko };
      body = `${po ? '' : `<div class="fbar">${App.seg('statsView', [['std', '기본 기록'], ['adv', '효율 기록']], view)}</div>`}<section class="card tight">${App.table('teamstats-' + view, view === 'adv' ? [nm, c('ortg', '공격 효율', '100번 공격할 때 득점'), c('drtg', '수비 효율', '100번 수비할 때 실점'), c('net', '순 효율', '공격 효율 − 수비 효율'), c('pace', '템포', '경기당 공격 횟수'), c('efg', 'eFG%', ''), c('tovp', '턴오버%', ''), c('orbp', '공리%', '공격 리바운드 비율'), c('ftr', '자유투', '야투 100번당 자유투 득점'), c('oefg', '상대 eFG%', ''), c('otov', '상대 턴오버%', ''), c('drbp', '수리%', '수비 리바운드 비율'), c('oftr', '상대 자유투', '')]
        : [nm, c('gp', '경기', '', 0), c('pts', '득점', ''), c('opp', '실점', ''), c('diff', '득실', ''), c('fgp', 'FG%', ''), c('tpp', '3P%', ''), c('tpa', '3점 시도', ''), c('reb', '리바', ''), c('ast', '어시', ''), c('stl', '스틸', ''), c('blk', '블록', ''), c('tov', '턴오버', '')], rows, { sort: { k: view === 'adv' ? 'net' : 'diff', dir: -1 }, rowCls: x => x.t.tid === G.userTid ? 'me' : '', stick: true })}</section>`;
    }
    App.head({ sub: `${U.seasonLabel(G.season)} ${po ? '플레이오프' : '정규시즌'}` });
    return `<div class="fbar">${App.seg('stats', [['lead', '부문별 순위'], ['players', '선수 기록'], ['teams', '팀 기록']], tab)}${App.seg('statsPo', [['0', '정규시즌'], ['1', '플레이오프']], po)}${tab !== 'teams' ? App.seg('statsPos', App.POSF, pf) + `<button class="btn sm ${rk ? 'on' : ''}" aria-pressed="${rk}" data-act="tab" data-group="statsRk" data-tab="${rk ? '0' : '1'}">신인만</button>` : ''}</div>${body}`;
  };
  A.statsTeam = el => { App.ui.tabs.statsTeam = el.value; App.rerender(); };

  // ---------- 구단 목록 ----------
  App.STRAT = { contend: ['warn', '우승 도전'], rebuild: ['', '리빌딩'], mid: ['info', '중위권'] };
  App.stratPill = t => t.tid === G_().userTid ? '<span class="pill good">우리 팀</span>' : `<span class="pill ${(App.STRAT[t.strategy] || App.STRAT.mid)[0]}">${(App.STRAT[t.strategy] || App.STRAT.mid)[1]}</span>`;
  S.league = () => {
    const G = G_(), cy = AI.capYear(G), titles = {}; for (const y in G.history) if (G.history[y].champ !== undefined) titles[G.history[y].champ] = (titles[G.history[y].champ] || 0) + 1;
    const rows = G.teams.map(t => { const ps = App.ranked(G, t.tid), r = L.rec(G, t.tid); return { t, r, s: L.strength(G, t.tid), pay: F.payroll(G, t.tid, cy), best: ps[0], age: U.avg(ps.slice(0, 9).map(p => App.age(p))), pks: AI.livePicks(G, t.tid).filter(k => k.round === 1).length }; });
    App.head({ sub: `${rows.length}개 구단` });
    return `<section class="card tight">${App.table('league', [
      { k: 'team', label: '구단', f: x => `${App.tchip(x.t)} ${App.tlink(x.t)}`, v: x => x.t.ko },
      { k: 'conf', label: '컨퍼런스', cls: 'c', f: x => App.confName(x.t.conf), v: x => x.t.conf },
      { k: 'rec', label: '성적', cls: 'r', f: x => `${x.r.w}-${x.r.l}`, v: x => x.r.w - x.r.l },
      { k: 's', label: '전력', cls: 'c', title: '로테이션 선수들의 능력을 출전 시간으로 가중한 값', f: x => App.ovr(x.s), v: x => x.s },
      { k: 'best', label: '에이스', f: x => x.best ? `${App.plink(x.best)} ${App.ovr(x.best.ovr)}` : '-', v: x => x.best?.ovr || 0 },
      { k: 'age', label: '평균 나이', cls: 'r', title: '상위 9명', f: x => x.age.toFixed(1), v: x => x.age },
      { k: 'pay', label: '연봉 총액', cls: 'r', f: x => U.money(x.pay), v: x => x.pay },
      { k: 'room', label: '캡 여유', cls: 'r', f: x => { const v = F.cap(cy) - x.pay; return `<span class="${v >= 0 ? 'goodtx' : 'muted'}">${U.money(v)}</span>`; }, v: x => F.cap(cy) - x.pay },
      { k: 'pks', label: '1라운드 지명권', cls: 'r', title: '앞으로 쓸 수 있는 1라운드 지명권 수', f: x => x.pks, v: x => x.pks },
      { k: 'tac', label: '전술', f: x => `<span class="small">${Adv.TXT.focus[x.t.tactics.focus]} · ${Adv.TXT.def[x.t.tactics.def]}</span>`, v: x => x.t.tactics.focus },
      { k: 'strat', label: '방향', cls: 'c', f: x => App.stratPill(x.t), v: x => x.t.strategy },
      { k: 'ch', label: '우승', cls: 'r', title: '게임 속 우승', f: x => titles[x.t.tid] || '-', v: x => titles[x.t.tid] || 0 },
    ], rows, { sort: { k: 's', dir: -1 }, rowCls: x => x.t.tid === G.userTid ? 'me' : '', stick: true })}</section>`;
  };

  // ---------- 팀 화면 ----------
  App.poTxt = po => po >= 4 ? '우승' : ({ 0: '1라운드', 1: '2라운드', 2: '컨퍼런스 결승', 3: '준우승' }[po] || '탈락');
  App.pickTxt = (k, G = G_()) => `${k.season} ${k.round}라운드${k.orig !== k.tid ? ` <span class="faint">(${esc(G.teams[k.orig].abbr)})</span>` : ''}`;
  App.teamHistRows = t => {
    const G = G_(); return Object.entries(t.seasons).filter(([y]) => +y < G.season || G.phase === 'draft' || G.phase === 'resign' || G.phase === 'fa').sort((a, b) => b[0] - a[0]).map(([y, r]) => `<tr><td>${U.seasonLabel(+y)}</td><td class="r"><b>${r.w}</b>-${r.l}</td><td class="r">${r.w + r.l ? sg((r.pf - r.pa) / (r.w + r.l)) : '-'}</td><td class="c">${r.seed ? r.po >= 0 ? `${r.seed}번 시드` : `${r.seed}위` : '-'}</td><td>${r.po >= 4 ? `<span class="pill warn">${I('trophy')}우승</span>` : r.po >= 0 ? App.poTxt(r.po) : '<span class="muted">플레이오프 탈락</span>'}</td></tr>`).join('');
  };
  S.team = (tid, tab) => {
    const G = G_(), t = G.teams[+tid]; if (!t) return `<div class="card">${App.empty('없는 구단입니다')}</div>`;
    const me = t.tid === G.userTid, ps = App.ranked(G, t.tid), cy = AI.capYear(G), pay = F.payroll(G, t.tid, cy), r = L.rec(G, t.tid), base = `team/${t.tid}`, own = AI.livePicks(G, t.tid).sort((a, b) => a.season - b.season || a.round - b.round), mk = Math.round(F.cap(cy) - pay);
    App.head({ title: t.ko, team: t, badge: `<span class="tbadge" style="${App.tstyle(t)}">${esc(t.abbr)}</span>`, sub: `${esc(t.name)} · ${App.confName(t.conf)} ${r.w + r.l ? App.confRank(t.tid) + '위 · ' : ''}${r.w}승 ${r.l}패`, tabs: [[base, '개요'], [`${base}/squad`, '선수단', ps.length], [`${base}/schedule`, '일정'], [`${base}/finance`, '계약·지명권'], [`${base}/history`, '역사']], acts: me ? `<a class="btn sm" href="#/squad">${I('users')}내 선수단</a>` : `<button class="btn sm" data-act="tradeTeam" data-tid="${t.tid}">${I('swap')}트레이드 협상</button><a class="btn sm hide-m" href="#/tactics/opponent/${t.tid}">${I('target')}전력 분석</a>` });
    if (tab === 'squad') { const v = App.ui.tabs.team && App.VIEWS.some(x => x[0] === App.ui.tabs.team) ? App.ui.tabs.team : 'ov'; return `<div class="fbar">${App.seg('team', App.VIEWS, v)}</div><section class="card tight">${App.rosterTable('team-' + v, ps, { tab: v, own: me })}</section>`; }
    if (tab === 'schedule') { const gs = App.myGames(t.tid), row = g => { const o = App.outcome(g, t.tid); return `<tr><td class="num">${U.fmtDateShort(g.date)}</td><td class="c hide-m">${App.siteTxt(g, t.tid)}</td><td class="two"><span class="show-m faint vsm">${App.vsMark(g, t.tid)}</span>${App.tchip(o.opp)} ${App.tlink(o.opp)} ${App.gameTag(g)}</td><td class="r">${g.played ? `<a class="lnk" href="#/game/${g.gid}">${App.resHtml(g, t.tid)}</a>` : `<span class="muted">예상 ${Math.round((g.h === t.tid ? App.winProb(g) : 1 - App.winProb(g)) * 100)}%</span>`}</td></tr>`; }, done = gs.filter(g => g.played).reverse(), soon = gs.filter(g => !g.played); return `<div class="grid g2">${App.panel('다가오는 경기', soon.length ? `<table class="t"><tbody>${soon.slice(0, 20).map(row).join('')}</tbody></table>` : App.empty('남은 경기가 없습니다'), { ic: 'calendar', cls: 'tight', r: `${soon.length}경기` })}${App.panel('지난 경기', done.length ? `<table class="t"><tbody>${done.slice(0, 30).map(row).join('')}</tbody></table>` : App.empty('치른 경기가 없습니다'), { ic: 'history', cls: 'tight', r: `최근 ${Math.min(30, done.length)}경기` })}</div>`; }
    if (tab === 'finance') {
      const x = F.exc(G, t.tid, cy), tax = F.taxFor(G, t.tid, cy, pay), ex = F.tools(G, t.tid, pay).filter(e => !['cap', 'min'].includes(e.k)).sort((a, b) => b.left - a.left)[0], tp = (t.tpe || []).slice().sort((a, b) => b.a - a.a);
      const kp = [['연봉 총액', App.moneyL(pay), `${U.seasonLabel(cy)} · ${App.payZone(cy, pay)[1]}`], F.hasCap(cy) ? [mk >= 0 ? '캡 여유' : '캡 초과', U.money(Math.abs(mk)), `샐러리캡 ${App.moneyL(F.cap(cy))}`, mk >= 0 ? 'goodtx' : ''] : ['샐러리캡', '없음', '1984-85 시즌에 생김'], F.hasTax(cy) ? ['예상 사치세', tax ? U.money(tax) : '없음', `사치세선 ${App.moneyL(F.taxLine(cy))}`, tax ? 'badtx' : ''] : ['사치세', '없음', cy < 2003 ? '2002-03 시즌에 생김' : '이 시즌은 걷지 않음'],
        ['남은 예외 조항', ex && ex.left ? U.money(ex.left) : '없음', ex && ex.left ? ex.name : ''], ['보낼 수 있는 현금', U.money(F.cashLimit(cy) - x.sent), x.recv ? `받은 현금 ${U.money(x.recv)}` : '이번 시즌 한도'], ['1라운드 지명권', `${own.filter(k => k.round === 1).length}장`, `2라운드 ${own.filter(k => k.round === 2).length}장`]];
      return `<div class="kpis" style="margin-bottom:10px">${kp.map(([a, b, d, c]) => `<div><h3>${a}</h3><b class="${c || ''}">${b}</b><div class="small muted">${d || '&nbsp;'}</div></div>`).join('')}</div>
        <div class="cols"><section class="card tight"><h2>${I('pen')}계약 현황<span class="r">${ps.length}명</span></h2>${App.contractTable(t.tid)}</section><div class="stack">${App.panel('기준선', App.payGauge(cy, pay), { ic: 'ladder' })}
        ${tp.length ? App.panel('트레이드 예외', `<table class="t"><tbody>${tp.map(e => `<tr><td class="r"><b>${U.money(e.a)}</b></td><td class="small">${esc(e.n || '-')}</td><td class="r small muted">${U.fmtDate(e.u)}까지</td></tr>`).join('')}</tbody></table>`, { ic: 'swap', cls: 'tight', r: '보내는 연봉 없이 받을 수 있는 금액' }) : ''}
        ${App.panel('보유 지명권', own.length ? `<div class="pks">${own.map(k => `<span class="pill ${k.round === 1 ? 'info' : ''}">${App.pickTxt(k)}</span>`).join('')}</div>` : '<p class="muted small" style="margin:0">없음</p>', { ic: 'cap', r: '괄호는 원래 주인' })}</div></div>`;
    }
    if (tab === 'history') { const rows = App.teamHistRows(t), real = Object.entries(globalThis.HM_DATA.champs).filter(([y, ab]) => +y < G.startYear && (globalThis.HM_DATA.seasons[y]?.teams.find(z => z[0] === ab) || [])[2] === t.fr).map(([y]) => +y).sort((a, b) => b - a); return `<div class="cols">${App.panel('게임 속 시즌', rows ? `<table class="t"><thead><tr><th>시즌</th><th class="r">성적</th><th class="r">득실</th><th class="c">시드</th><th>플레이오프</th></tr></thead><tbody>${rows}</tbody></table>` : App.empty('아직 끝난 시즌이 없습니다', t.prevReal ? `시작 직전 실제 시즌: ${t.prevReal[0]}승 ${t.prevReal[1]}패` : ''), { ic: 'history', cls: rows ? 'tight' : '' })}${App.panel('실제 우승', real.length ? `<div class="pks">${real.map(y => `<span class="pill warn">${I('trophy')}${U.seasonLabel(y)}</span>`).join('')}</div>` : '<p class="muted small" style="margin:0">1977-78 시즌부터 게임 시작 전까지 우승이 없습니다.</p>', { ic: 'trophy', r: '1978년부터 게임 시작 전까지' })}</div>`; }
    // 개요
    const ts = App.teamStats().find(x => x.tid === t.tid), n = App.teamStats().length, dg = Adv.diagnose(G, t.tid), hurt = ps.filter(p => p.injury && p.injury.days > 0), rot = Adv.rotation(G, t.tid), five = rot.starters.map(id => G.players[id]).filter(Boolean);
    const kp = [['성적', `${r.w}-${r.l}`, r.w + r.l ? `${App.confName(t.conf)} ${App.confRank(t.tid)}위` : '개막 전'], ['전력', Math.round(L.strength(G, t.tid)), `리그 ${G.teams.map(x => L.strength(G, x.tid)).filter(v => v > L.strength(G, t.tid)).length + 1}위`], ['순 효율', ts && ts.gp >= 3 ? sg(ts.net) : '-', ts && ts.gp >= 3 ? `공격 ${ts.rank.ortg}위 · 수비 ${ts.rank.drtg}위` : ''], ['연봉 총액', App.moneyL(pay), App.payZone(cy, pay)[1]], ['방향', App.stratPill(t), esc(App.tacTxt(t.tactics))]];
    return `<div class="kpis">${kp.map(([a, b, c]) => `<div><h3>${a}</h3><b>${b}</b><div class="small muted">${c}</div></div>`).join('')}</div>
      <div class="cols" style="margin-top:10px"><div class="stack">${App.panel('주전과 주요 선수', `<table class="t"><thead><tr><th>선수</th><th class="c hide-m">포지션</th><th class="c">능력</th><th class="hide-m">유형</th><th class="r hide-m">분</th><th class="r">득점</th><th class="r">리바</th><th class="r">어시</th><th class="r">평점</th></tr></thead><tbody>${ps.slice(0, 10).map(p => { const l = App.line(p); return `<tr data-pid="${p.pid}"><td class="two">${App.plink(p)}${five.includes(p) ? ' <span class="slot">선발</span>' : ''}${App.flags(p)}<div class="show-m small muted">${p.pos} · ${App.roleTxt(p)}${l && l.gp ? ` · ${App.pg(l, 'min')}분` : ''}</div></td><td class="c hide-m">${p.pos}</td><td class="c">${App.ovr(p.ovr)}</td><td class="small hide-m">${App.roleTxt(p)}</td><td class="r hide-m">${App.pg(l, 'min')}</td><td class="r">${App.pg(l, 'pts')}</td><td class="r">${l && l.gp ? ((l.orb + l.drb) / l.gp).toFixed(1) : '-'}</td><td class="r">${App.pg(l, 'ast')}</td><td class="r">${l && l.gp ? App.ratTxt(l.rat / l.gp) : '-'}</td></tr>`; }).join('')}</tbody></table>`, { ic: 'users', cls: 'tight', r: App.more(`${base}/squad`) })}
        ${App.panel('최근 경기', (l => l.length ? `<table class="t"><tbody>${l.map(g => { const o = App.outcome(g, t.tid); return `<tr><td class="num">${U.fmtDateShort(g.date)}</td><td>${App.vsMark(g, t.tid)} ${App.tchip(o.opp)} ${App.gameTag(g)}</td><td class="r"><a class="lnk" href="#/game/${g.gid}">${App.resHtml(g, t.tid)}</a></td></tr>`; }).join('')}</tbody></table>` : App.empty('치른 경기가 없습니다'))(App.myGames(t.tid).filter(g => g.played).slice(-6).reverse()), { ic: 'calendar', cls: 'tight', r: App.more(`${base}/schedule`) })}</div>
      <div class="stack">${App.panel('강점과 약점', Ch.bars(dg.items.map(x => ({ label: x.label, v: dg.n + 1 - x.rank, txt: `${x.rank}위`, cls: x.tag === 'good' ? 'sw' : x.tag === 'bad' ? 'sl' : 'sg' })), { max: dg.n }), { ic: 'target', r: `리그 ${dg.n}팀 중` })}
        ${App.panel('부상자', hurt.length ? `<table class="t"><tbody>${hurt.map(p => `<tr data-pid="${p.pid}"><td>${App.plink(p)}</td><td class="small">${esc(p.injury.type)}</td><td class="r">${p.injury.days}일</td></tr>`).join('')}</tbody></table>` : '<p class="muted small" style="margin:0">부상자가 없습니다.</p>', { ic: 'medic', cls: hurt.length ? 'tight' : '' })}</div></div>`;
  };
  A.tradeTeam = el => { App.ui.trade = { partner: +el.dataset.tid }; App.go('#/trade'); };
})();
