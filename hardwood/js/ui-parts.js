// 여러 화면이 함께 쓰는 조각: 메시지 보낸 사람, 경기 표시, 성적 점, 선수 상태 아이콘, 비교 막대
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, P = HM.P, Season = HM.Season, R = HM.Ratings, App = HM.App, I = HM.Icon, Dyn = HM.Dyn, Ev = HM.Events;
  const esc = U.esc;

  // ---------- 메시지 종류 → 보낸 사람 ----------
  const FROM = {
    board: ['club', '이사회'], info: ['info', '구단 사무국'], injury: ['medic', '의무팀'], season: ['ball', '리그 사무국'], award: ['medal', '리그 사무국'],
    draft: ['cap', '스카우트팀'], contract: ['pen', '계약 담당'], offer: ['swap', '상대 구단'], complaint: ['chat', '선수'], talk: ['chat', '선수'], champ: ['trophy', '리그 사무국'],
    scout: ['bell', '스카우트팀'], coach: ['report', '수석 코치'], pos: ['report', '수석 코치'], cup: ['trophy', '리그 사무국'], team: ['flag', '리그 사무국'], trade: ['swap', '리그 사무국'], fa: ['pen', '리그 사무국'], retire: ['history', '리그 사무국'], perf: ['bolt', '리그 소식'],
  };
  App.fromOf = m => {
    const f = FROM[m.type] || FROM.info, G = App.G;
    if (m.type === 'offer' && m.offer) return { ic: f[0], who: `${G.teams[m.offer.a].ko} 단장`, team: G.teams[m.offer.a] };
    if ((m.type === 'complaint' || m.type === 'talk') && m.pid && G.players[m.pid]) return { ic: f[0], who: G.players[m.pid].name };
    return { ic: f[0], who: f[1] };
  };
  // 답을 기다리는 메시지인가
  App.isTodo = m => !m.done && (m.type === 'offer' && !!m.offer || m.type === 'pos' && (m.pid === undefined || App.G.players[m.pid]?.tid === App.G.userTid));

  // ---------- 경기 ----------
  // 정규시즌이 아닌 경기의 이름표
  App.gameKind = g => {
    if (g.type === 'po') { const G = App.G, s = g.series; return s ? Season.roundName(G, s[0]) : '플레이오프'; }
    if (g.type === 'playin') return '플레이인';
    if (g.type === 'cup') return `NBA컵 ${Ev.CUP_KO[g.cup] || ''}`.trim();
    if (g.cup === 'g') return 'NBA컵 조별';
    return '';
  };
  App.gameTag = g => { const k = App.gameKind(g); return k ? `<span class="pill ${g.type === 'po' || g.type === 'playin' ? 'warn' : 'cup'}">${esc(k)}</span>` : ''; };
  App.siteTxt = (g, tid) => g.neutral ? '중립' : g.h === tid ? '홈' : '원정';
  App.vsMark = (g, tid) => g.neutral ? 'N' : g.h === tid ? 'vs' : '@';
  // 우리 쪽에서 본 결과
  App.outcome = (g, tid) => { const home = g.h === tid, my = home ? g.hs : g.as, op = home ? g.as : g.hs; return { home, opp: App.G.teams[home ? g.a : g.h], my, op, win: my > op }; };
  App.resHtml = (g, tid) => { const o = App.outcome(g, tid); return `<span class="wl ${o.win ? 'w' : 'l'}">${o.win ? '승' : '패'}</span> <b class="num">${o.my}-${o.op}</b>${g.ot ? `<span class="faint small"> ${g.ot > 1 ? g.ot : ''}OT</span>` : ''}`; };
  App.resLink = (g, tid) => App.G.games[g.gid] ? `<a class="lnk" href="#/game/${g.gid}">${App.resHtml(g, tid)}</a>` : App.resHtml(g, tid);
  App.myGames = (tid = App.G.userTid) => App.G.schedule.filter(g => g.h === tid || g.a === tid);
  // 최근 승패 점(왼쪽이 옛 경기)
  App.dots = (last, n = 5) => last && last.length ? `<span class="wdots" title="최근 ${Math.min(n, last.length)}경기">${last.slice(-n).map(w => `<i class="${w ? 'w' : 'l'}">${w ? '승' : '패'}</i>`).join('')}</span>` : '<span class="faint small">-</span>';
  App.confName = c => c === 'E' ? '동부' : '서부';
  App.confRank = tid => { const t = App.G.teams[tid]; return Season.standings(App.G, t.conf).findIndex(x => x.t.tid === tid) + 1; };

  // ---------- 팀 기록 ----------
  // 팀별 경기당 기록과 100포제션당 득점·실점(오펜시브·디펜시브 레이팅)
  let tsc = null;
  App.teamStats = (po = 0) => {
    const G = App.G, key = G.season + '|' + G.date + '|' + po + '|' + (G.lastUserGame || 0);
    if (tsc && tsc.key === key && tsc.G === G) return tsc.rows;
    const K = ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf'];
    const by = G.teams.map(t => ({ t, tid: t.tid, gp: 0, pa: 0, s: Object.fromEntries(K.map(k => [k, 0])) }));
    for (const p of Object.values(G.players)) for (const l of p.stats) if (l.s === G.season && l.po === po && by[l.tid]) for (const k of K) by[l.tid].s[k] += l[k];
    for (const g of G.schedule) {
      if (!g.played || (po ? g.type !== 'po' : g.type !== 'reg')) continue;
      by[g.h].gp++; by[g.a].gp++; by[g.h].pa += g.as; by[g.a].pa += g.hs;
    }
    const rows = by.filter(x => x.gp > 0).map(x => {
      const s = x.s, gp = x.gp, poss = s.fga + 0.44 * s.fta - s.orb + s.tov;
      return { t: x.t, tid: x.tid, gp, s, pts: s.pts / gp, opp: x.pa / gp, diff: (s.pts - x.pa) / gp, pace: poss / gp, ortg: s.pts / poss * 100, drtg: x.pa / poss * 100, net: (s.pts - x.pa) / poss * 100,
        efg: (s.fgm + 0.5 * s.tpm) / Math.max(1, s.fga) * 100, tovp: s.tov / poss * 100, orbp: s.orb / Math.max(1, s.fga - s.fgm) * 100, ftr: s.ftm / Math.max(1, s.fga) * 100,
        fgp: s.fgm / Math.max(1, s.fga) * 100, tpp: s.tpm / Math.max(1, s.tpa) * 100, tpa: s.tpa / gp, reb: (s.orb + s.drb) / gp, ast: s.ast / gp, stl: s.stl / gp, blk: s.blk / gp, tov: s.tov / gp };
    });
    // 부문별 순위(low: 작을수록 좋은 것)
    const low = { opp: 1, drtg: 1, tov: 1, tovp: 1 };
    for (const k of ['pts', 'opp', 'diff', 'pace', 'ortg', 'drtg', 'net', 'efg', 'tovp', 'orbp', 'ftr', 'fgp', 'tpp', 'tpa', 'reb', 'ast', 'stl', 'blk', 'tov']) {
      rows.slice().sort((a, b) => low[k] ? a[k] - b[k] : b[k] - a[k]).forEach((r, i) => { (r.rank = r.rank || {})[k] = i + 1; });
    }
    tsc = { key, G, rows };
    return rows;
  };
  App.rankTxt = (r, n) => `<span class="rk ${r <= Math.ceil(n * 0.2) ? 'top' : r > Math.floor(n * 0.8) ? 'low' : ''}">${r}위</span>`;

  // ---------- 선수 ----------
  App.moraleIcon = p => {
    const m = p.morale ?? 60, k = m >= 80 ? 5 : m >= 65 ? 4 : m >= 45 ? 3 : m >= 30 ? 2 : 1;
    const mouth = { 5: 'M6 11.4c1.6 3 6.4 3 8 0', 4: 'M6.6 12c1.5 1.8 5.3 1.8 6.8 0', 3: 'M6.8 12.6h6.4', 2: 'M6.8 13.4c1.4-1.6 5-1.6 6.4 0', 1: 'M6.2 14c1.6-2.8 6-2.8 7.6 0' }[k];
    return `<span class="mor m${k}" title="사기 ${App.moraleTxt(m)}(${Math.round(m)})"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="M7.4 8h.1M12.6 8h.1${mouth}"/></svg><span class="sr">${App.moraleTxt(m)}</span></span>`;
  };
  // 이름 옆 상태: 주전 자리, 부상, 계약 만료
  App.injFlag = p => p.injury && p.injury.days > 0 ? `<span class="flag bad" title="${esc(p.injury.type)}, 약 ${p.injury.days}일">${I('medic')}${p.injury.days}</span>` : '';
  App.flags = (p, own) => {
    const G = App.G, out = [];
    if (own && App.starterSlot) { const i = App.starterSlot(p.pid); if (i >= 0) out.push(`<span class="slot" title="주전 ${R.POS_KO[R.POS[i]]}">${R.POS[i]}</span>`); }
    out.push(App.injFlag(p));
    if (p.tid >= 0 && p.contract && p.contract.exp <= G.season && G.phase !== 'fa') out.push('<span class="flag warn" title="이번 시즌 뒤 계약 만료">만료</span>');
    return out.join('');
  };
  App.roleTxt = p => { const r = Dyn.role(App.G, p); return r ? `<span title="${esc(r.desc)}">${r.ko}</span>` : '-'; };
  App.statusPill = (p, list) => { const s = Dyn.status(App.G, p, list); return s ? `<span class="st s-${s.k}">${s.ko}</span>` : ''; };
  // 능력 변화: 이번 시즌 시작 대비
  App.ovrDelta = p => { const d = p.ovr - (p.ovrStart ?? p.ovr); return Math.abs(d) >= 0.5 ? `<span class="dl ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${Math.max(1, Math.abs(Math.round(d)))}</span>` : ''; };

  // ---------- 두 팀 비교 줄 ----------
  App.cmpRow = (label, a, b, fmt = v => v.toFixed(1), lowBetter = false) => {
    const better = a === b ? 0 : (a > b) !== lowBetter ? -1 : 1, tot = Math.abs(a) + Math.abs(b) || 1;
    const wa = Math.max(8, Math.min(92, Math.abs(a) / tot * 100));
    return `<div class="cmp"><b class="${better < 0 ? 'on' : ''}">${fmt(a)}</b><span>${label}</span><b class="${better > 0 ? 'on' : ''}">${fmt(b)}</b><i><u class="a ${better < 0 ? 'on' : ''}" style="width:${wa.toFixed(0)}%"></u><u class="b ${better > 0 ? 'on' : ''}"></u></i></div>`;
  };
  App.empty = (txt, sub = '') => `<div class="empty">${txt}${sub ? `<br><span class="small">${sub}</span>` : ''}</div>`;
  App.isPhone = () => window.matchMedia('(max-width: 860px)').matches;
  // 본문 속 이모지는 메시지 엔진에서만 쓴다 → 제목에서 뗀다
  App.plainTitle = s => String(s).replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '');
})();
