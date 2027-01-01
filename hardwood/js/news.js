// 뉴스 엔진: 리그에서 실제로 벌어진 일을 기사로 쓴다(HM.Press). 화면은 js/ui-news.js
// 기사 한 건: { i 번호, d 날짜, c 갈래, k 종류, w 화제성(0~100), h 제목, s 첫 문단, b [문단], p [선수], t [구단], m 우리 팀 기사, z 그림, tb 표, g 경기 번호, e 댓글 분위기 }
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, P = HM.P, F = HM.Fin, AI = HM.AI, Sim = HM.Sim, R = HM.Ratings, clamp = U.clamp;
  const S = () => HM.Season, D = () => globalThis.HM_DATA;
  const KEEP = 70; // 기사 전문을 남겨 두는 수(저장 크기)
  const CAT = { game: '경기', record: '기록', move: '이적', injury: '부상', story: '기획', post: '플레이오프', draft: '드래프트', award: '시상' };
  const DESK = { game: '경기팀', record: '기록팀', move: '이적시장팀', injury: '현장팀', story: '분석팀', post: '플레이오프 특별취재팀', draft: '스카우트팀', award: '기록팀' };

  // ---------- 이름과 말 ----------
  // 조사: 괄호와 따옴표는 건너뛰고 그 앞말의 받침을 본다. 금액은 '달러'로 읽는다
  const J = (w, pair) => { const s = String(w), b = s.replace(/\s*\([^()]*\)$/, '').replace(/['’”"!?…]+$/, ''); return s + U.jo(/\$[\d.]+[MKB]?$/.test(b) ? '달러' : b || s, pair); };
  // 다 쓴 문장을 마지막으로 고른다: 숫자 뒤 '로/으로', 영문 이름 뒤 '다/이다'
  const neat = s => s.replace(/(\d)(?:으로|로)(?=[ ,.…]|$)/g, (m, d) => J(d, '으로/로')).replace(/([A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'’.-]*)(\([^()]*\))?(?:이다|다)(?=[.…]|$)/g, (m, w, q) => J(w + (q || ''), '이다/다')).replace(/ {2,}/g, ' ').trim();
  const nm = (G, t) => G.teams[t].ko;
  const words = (G, t) => nm(G, t).split(' ');
  const nk = (G, t) => { const w = words(G, t); return w.length < 2 ? w[0] : /트레일블레이저스|팀버울브스/.test(w[1]) ? w[0] : w.slice(1).join(' '); }; // 보스턴 셀틱스 → 셀틱스
  const city = (G, t) => { const w = words(G, t); return w[0] === 'LA' ? nm(G, t) : w[0]; };
  const sn = p => Sim.shortName(p.name);
  const pk = (seed, arr) => { const a = arr.filter(Boolean); return a[Math.floor(U.hrand(seed) * a.length)]; };
  const dd = d => { const [, m, x] = d.split('-').map(Number); return `${m}월 ${x}일`; };
  const conf = c => c === 'E' ? '동부' : '서부';
  const pos = (G, t) => { const c = G.teams[t].conf; return `${conf(c)} ${S().standings(G, c).findIndex(x => x.t.tid === t) + 1}위`; };
  const wl = (G, t) => { const r = L.rec(G, t); return `${r.w}승 ${r.l}패`; };
  const wp = (G, t) => { const r = L.rec(G, t); return r.w + r.l ? r.w / (r.w + r.l) : 0.5; };
  const gpOf = (G, t) => { const r = L.rec(G, t); return r.w + r.l; };
  const off = G => ['draft', 'resign', 'fa'].includes(G.phase);
  const reb = x => x.orb + x.drb;
  const line = x => [`${x.pts}점`, reb(x) >= 5 && `${reb(x)}리바운드`, x.ast >= 5 && `${x.ast}어시스트`, x.blk >= 4 && `${x.blk}블록`, x.stl >= 4 && `${x.stl}스틸`].filter(Boolean).join(' ');
  const avg = s => `평균 ${U.fix(s.pts / s.gp)}점 ${U.fix(reb(s) / s.gp)}리바운드 ${U.fix(s.ast / s.gp)}어시스트`;
  const who = (G, p) => `${p.name}(${R.POS_KO[p.pos]}, ${P.age(p, G.season)}세)`;
  const dur = n => n < 14 ? `${n}일` : n < 60 ? `${Math.round(n / 7)}주` : `${Math.round(n / 30)}개월`;
  const list = (a, pair = '과/와') => a.length < 2 ? a.join('') : a.length === 2 ? `${J(a[0], pair)} ${a[1]}` : a.join(', ');
  // 감독 이름: 랭크 모드는 별명, 우리 팀은 정한 이름. 모르면 빈 글
  function boss(G, t) {
    if (G.mode === 'rank' && HM.Rank.on(G)) { const m = t === G.userTid ? G.rank.me : HM.Rank.mgr(G, t); return m ? `${m.nick || (HM.Talk && HM.Talk.full ? HM.Talk.full(m) : '')}` : ''; }
    const n = t === G.userTid ? (G.manager && G.manager.name || '').trim() : ''; return n === '감독' ? '' : n;
  }
  const mgr = (G, t) => { const b = boss(G, t); return !b || /감독$/.test(b) ? b : `${b} 감독`; }; // '김감독'처럼 이미 감독으로 끝나면 덧붙이지 않는다
  const bossOf = (G, t) => { const b = mgr(G, t); return b ? `${J(b, '이/가')} 이끄는 ` : ''; };
  const ends = s => /^이번/.test(s) ? '기록 중이다' : '기록했다';
  const nth = n => n === 1 ? '가장' : n === 2 ? '두 번째로' : n === 3 ? '세 번째로' : `${n}번째로`;
  // 요즘 성적 한 줄(…어시스트 로 끝난다). 이번 시즌이 없으면 지난 시즌
  function form(G, p) {
    const a = S().seasonLine(p, G.season); if (a && a.gp >= 3) return `${off(G) ? '지난' : '이번'} 시즌 ${a.gp}경기에서 ${avg(a)}`;
    const b = S().seasonLine(p, G.season - 1); if (b && b.gp >= 5) return `지난 시즌 ${b.gp}경기에서 ${avg(b)}`;
    const z = p.rid && L.snapAt(p.rid, G.season - 1);
    return z && z[8] >= 5 ? `지난 시즌 ${z[8]}경기에서 평균 ${(z[11] / 10).toFixed(1)}점 ${(z[12] / 10).toFixed(1)}리바운드 ${(z[13] / 10).toFixed(1)}어시스트` : '';
  }
  // 리그 전체에서 몇 번째로 강한가
  function powRank(G) { const key = `${G.date}|${G.phase}|${(G.tradeLog || []).length}`; if (pw.G !== G || pw.key !== key) { pw.G = G; pw.key = key; pw.v = HM.Rank.powerRank(G); } return pw.v; }
  const pw = {};
  const rankOf = (G, t) => powRank(G).findIndex(x => x[0] === t) + 1;

  // ---------- 통산 기록(정규시즌) ----------
  const past = new Map();
  function before(G, p) { // 게임을 시작하기 전까지의 실제 기록 합계
    const key = `${G.startYear}|${p.rid}`; if (past.has(key)) return past.get(key);
    const o = { ok: !p.realFrom || p.realFrom >= D().first, gp: 0, pts: 0, reb: 0, ast: 0, yrs: 0 };
    if (p.rid) for (const z of L.snapsOf(p.rid)) if (z[0] < G.startYear) { o.gp += z[8]; o.pts += z[8] * z[11] / 10; o.reb += z[8] * z[12] / 10; o.ast += z[8] * z[13] / 10; o.yrs++; }
    past.set(key, o); return o;
  }
  function career(G, p) {
    const o = Object.assign({}, before(G, p)), ys = new Set();
    for (const l of p.stats) if (!l.po) { o.gp += l.gp; o.pts += l.pts; o.reb += l.orb + l.drb; o.ast += l.ast; ys.add(l.s); }
    o.yrs += ys.size; for (const k of ['pts', 'reb', 'ast']) o[k] = Math.round(o[k]); return o;
  }
  const honors = (G, p) => { const raw = p.rid && D().awards[p.rid], c = {}; if (raw) for (const x of raw.split(',')) { const [y, k] = x.split(':'); if (+y < G.startYear) c[k] = (c[k] || 0) + 1; } for (const a of p.awards) c[a.k] = (c[a.k] || 0) + 1; return c; };
  const MILE = { pts: [[10000, 50], [15000, 56], [20000, 68], [25000, 78], [30000, 88], [35000, 93], [40000, 97], [45000, 99]], reb: [[10000, 66], [15000, 86]], ast: [[10000, 80]], gp: [[1000, 46], [1500, 76]] };
  const MKO = { pts: '득점', reb: '리바운드', ast: '어시스트', gp: '경기 출전' };
  const big = n => n >= 10000 ? `${Math.floor(n / 10000)}만${n % 10000 ? ` ${(n % 10000).toLocaleString()}` : ''}` : n.toLocaleString();
  // 우승 연도(실제 역사 + 게임 속). 자료에 없는 1969년까지는 여기 적는다
  const PRE = { BOS: [1957, 1959, 1960, 1961, 1962, 1963, 1964, 1965, 1966, 1968, 1969], LAL: [1949, 1950, 1952, 1953, 1954], GSW: [1947, 1956], PHI: [1955, 1967], ATL: [1958], SAC: [1951] };
  const titles = (G, t) => { const d = D(), fr = G.teams[t].fr, ab = G.teams[t].abbr, ys = Object.entries(d.champs).filter(([y, x]) => { const row = d.seasons[y] && d.seasons[y].teams.find(z => z[0] === x); return +y < G.startYear && (row ? row[2] === fr : x === fr || x === ab); }).map(([y]) => +y); ys.push(...(PRE[fr] || [])); for (const y in G.history) if (G.history[y].champ === t) ys.push(+y); return ys.sort((a, b) => b - a); };

  // ---------- 기사 상자 ----------
  const box = G => G.press || (G.press = { n: 1, a: [], f: {}, seen: 0, top: [] });
  const age = (G, a) => Math.max(0, U.dayDiff(a.d, G.date));
  const heat = (G, a) => a.w * 1.3 - 6.5 * age(G, a); // 큰 소식은 며칠 더 머문다
  function add(G, x) {
    const B = box(G), a = Object.assign({ i: B.n++, d: G.date }, x);
    a.p = [...new Set((a.p || []).filter(Boolean).map(p => p.pid || p))]; a.t = [...new Set((a.t || []).filter(t => t >= 0))];
    if (a.t.includes(G.userTid)) { a.m = 1; a.w += 6; }
    a.w = Math.round(clamp(a.w, 20, a.k === 'champ' ? 100 : 98)); a.h = neat(a.h); a.s = neat(a.s); a.b = (a.b || []).map(x => x ? neat(x) : '').filter(Boolean);
    for (const k of ['g', 'tb', 'z', 'e']) if (a[k] === undefined) delete a[k];
    B.a.unshift(a); B.a.sort((p, q) => p.d < q.d ? 1 : p.d > q.d ? -1 : q.i - p.i);
    if (B.a.length > KEEP) { let lo = null, lv = 1e9; for (const z of B.a) { const v = z.w - 5 * age(G, z) + (z.m ? 14 : 0); if (v <= lv) { lv = v; lo = z; } } B.a.splice(B.a.indexOf(lo), 1); }
    // 시즌 10대 뉴스를 고를 제목만 따로 모은다
    if (a.w >= 62 && a.k !== 'review') { (B.top = B.top || []).push([a.d, a.w, a.h, a.c]); if (B.top.length > 40) { B.top.sort((p, q) => q[1] - p[1]); B.top.length = 30; } }
    if (G.mode === 'rank' && HM.Talk && HM.Talk.press) HM.Talk.press(G, a);
    return a;
  }

  // =====================================================================
  // 경기 기사: 하루치를 모아 두었다가(순위가 다 반영된 뒤) 큰 것만 쓴다
  // =====================================================================
  let Q = null;
  const CUPK = { qf: '8강', sf: '준결승', f: '결승' };
  const RND = [0, 5, 11, 20];
  function game(G, g, res) {
    if (!Q || Q.G !== G) Q = { G, L: [] };
    const f = box(G).f, mine = g.h === G.userTid || g.a === G.userTid, iw = res.teams[0].pts > res.teams[1].pts ? 0 : 1, W = res.teams[iw].tid, X = res.teams[1 - iw].tid, mar = res.teams[iw].pts - res.teams[1 - iw].pts, fl = [];
    const add_ = (k, w, o) => fl.push(Object.assign({ k, w }, o));
    for (const side of [0, 1]) for (const x of res.teams[side].players) {
      if (!x.min) continue; const p = G.players[x.pid]; if (!p) continue;
      const rb = reb(x), dbl = [x.pts, rb, x.ast, x.stl, x.blk].filter(v => v >= 10).length, fame = p.ovr >= 88 ? 8 : p.ovr >= 84 ? 5 : p.ovr >= 80 ? 2 : 0, o = { p, x, side, won: side === iw };
      let k = '', w = 0, n = 0;
      if (x.pts >= 50) { k = 'pts'; w = 74 + (x.pts - 50) * 1.6; n = x.pts; }
      else if (dbl >= 4) { k = 'quad'; w = 94; }
      else if (dbl >= 3 && x.pts >= 40) { k = 'td'; w = 70; }
      else if (x.tpm >= 10) { k = 'tpm'; w = 60 + (x.tpm - 10) * 5; n = x.tpm; }
      else if (rb >= 25) { k = 'reb'; w = 62 + (rb - 25) * 3; n = rb; }
      else if (x.ast >= 20) { k = 'ast'; w = 64 + (x.ast - 20) * 4; n = x.ast; }
      else if (x.blk >= 9) { k = 'blk'; w = 60 + (x.blk - 9) * 5; n = x.blk; }
      else if (x.stl >= 8) { k = 'stl'; w = 60 + (x.stl - 8) * 5; n = x.stl; }
      else if (x.pts >= 45) { k = 'pts'; w = 54 + (x.pts - 45) * 2.5; n = x.pts; }
      else if (p.yearsPro === 0 && x.pts >= 33) { k = 'rook'; w = 54 + (x.pts - 33) * 2; n = x.pts; }
      else if (dbl >= 3 && x.pts >= 30) { k = 'td'; w = 48; }
      if (k) add_(k, w + fame - (o.won ? 0 : 4), Object.assign({ n }, o));
      // 통산 기록
      if (g.type === 'reg' && (p.yearsPro >= 5 || !p.rid)) {
        const c = career(G, p); if (!c.ok) continue;
        for (const key in MILE) { const v = key === 'gp' ? 1 : key === 'reb' ? rb : x[key]; for (const [T, mw] of MILE[key]) if (c[key] >= T && c[key] - v < T && (key !== 'gp' || p.ovr >= 76 || T > 1000)) { add_('mile', mw + fame, Object.assign({}, o, { n: T, key })); (f.mile = f.mile || {})[`${p.pid}${key}`] = T; } }
      }
    }
    const back = res.lead ? res.lead.max[1 - iw] : 0, po = g.type === 'po' ? g.series[0] : -1;
    if (g.type === 'reg') {
      const st = f.st = f.st || {}, a = st[W] || 0, b = st[X] || 0, nw = a > 0 ? a + 1 : 1, nx = b < 0 ? b - 1 : -1; st[W] = nw; st[X] = nx;
      if ([7, 10, 12, 15, 18, 20, 23, 26, 30].includes(nw) || (W === G.userTid && nw === 5)) add_('sW', 50 + (nw - 7) * 3, { n: nw });
      if ([8, 11, 14, 17, 20, 25].includes(-nx) || (X === G.userTid && nx === -5)) add_('sX', 46 + (-nx - 8) * 2.5, { n: -nx });
      if (b >= 8) add_('eW', 46 + b * 1.6, { n: b });
      if (a <= -9) add_('eL', 42 + -a * 1.3, { n: -a });
      const n = Math.min(gpOf(G, W), gpOf(G, X));
      if (n >= 20) {
        const gap = wp(G, X) - wp(G, W); if (gap >= 0.42) add_('upset', 50 + (gap - 0.42) * 60);
        if (n >= 28 && wp(G, W) >= 0.68 && wp(G, X) >= 0.68) add_('clash', 50);
      }
    }
    if (mar >= 36) add_('blow', 48 + (mar - 36) * 1.4);
    if (back >= 21) add_('come', 50 + (back - 21) * 2.6, { n: back });
    if (res.ot >= 2) add_('ot', 52 + (res.ot - 2) * 13, { n: res.ot });
    const base = po >= 0 ? 38 + RND[po] : g.type === 'playin' ? 46 : g.type === 'cup' ? (g.cup === 'f' ? 0 : 42) : 0;
    add_('plain', Math.max(base, mine ? 32 : 0));
    fl.sort((x, y) => y.w - x.w);
    let w = fl[0].w + (fl[0].k !== 'plain' ? po >= 0 ? 6 + RND[po] * 0.6 : g.type !== 'reg' ? 5 : 0 : 0);
    if (mine && fl[0].k === 'plain') w += (mar >= 25 ? 4 : mar <= 3 ? 3 : 0) + (back >= 12 ? 5 : 0);
    if (!mine && w < 45) return;
    Q.L.push({ g, res, iw, W, X, mar, back, fl, w, mine, po });
  }
  function flush(G) {
    const q = Q; Q = null; if (!q || q.G !== G || !q.L.length) return;
    q.L.sort((a, b) => b.w - a.w); let n = 0;
    for (const e of q.L) {
      if (e.ser && (e.fl[0].k === 'plain' || e.w < 78)) continue; // 시리즈를 끝낸 경기는 시리즈 기사로
      if (!e.mine) { if (n >= (e.po >= 0 ? 2 : 1) && e.w < 70) continue; n++; }
      writeGame(G, e);
    }
  }
  const tot = s => { const o = {}; for (const k of ['fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk']) o[k] = U.sum(s.players.map(x => x[k])); return o; };
  const byGame = s => s.players.filter(x => x.min).sort((a, b) => worth(b) - worth(a)), worth = x => x.pts + reb(x) * 0.6 + x.ast * 0.9 + (x.stl + x.blk) * 1.6;
  // 경기 흐름을 한두 문장으로
  function flow(G, e, sd) {
    const { res, iw, W, X, back, mar } = e, a = res.teams[iw].q, b = res.teams[1 - iw].q, cum = n => U.sum(a.slice(0, n)) - U.sum(b.slice(0, n)), T = nk(G, W), O = nk(G, X), out = [];
    let bq = 0; for (let i = 1; i < 4; i++) if (a[i] - b[i] > a[bq] - b[bq]) bq = i;
    const q = `${bq + 1}쿼터`, qs = `${a[bq]}-${b[bq]}`;
    if (res.ot) { const t = U.sum(a.slice(0, 4)); out.push(`두 팀은 4쿼터까지 ${t}-${t}로 맞섰다. ${J(T, '이/가')} ${res.ot > 1 ? `${res.ot}차까지 간 ` : ''}연장에서 ${U.sum(a.slice(4))}-${U.sum(b.slice(4))}로 앞서며 웃었다.`); }
    else if (back >= 14) out.push(pk(sd + 'f', [`${J(T, '은/는')} 한때 ${back}점 차까지 끌려갔지만 ${q}를 ${qs}로 압도하며 흐름을 바꿨다.`, `초반은 ${O}의 분위기였다. ${back}점까지 벌어졌던 차이는 ${q}에 사라졌다. ${J(T, '이/가')} 이 쿼터를 ${qs}로 가져갔다.`]));
    else if (cum(1) >= 11) out.push(pk(sd + 'f', [`승부는 일찍 기울었다. ${J(T, '이/가')} 1쿼터를 ${a[0]}-${b[0]}로 앞서며 달아났고, ${J(O, '은/는')} 끝내 따라붙지 못했다.`, `${J(T, '은/는')} 1쿼터부터 ${a[0]}-${b[0]}로 몰아붙였다.`]));
    else if (cum(3) <= 4 && a[3] - b[3] >= 4) out.push(`3쿼터까지는 ${cum(3) === 0 ? '동점' : cum(3) > 0 ? `${J(T, '이/가')} ${cum(3)}점 앞선` : `${J(O, '이/가')} ${-cum(3)}점 앞선`} 팽팽한 경기였다. ${J(T, '은/는')} 4쿼터를 ${a[3]}-${b[3]}로 이기며 승부를 갈랐다.`);
    else if (mar <= 5) out.push(pk(sd + 'f', ['마지막 1분까지 승자를 알 수 없는 접전이었다.', `${J(O, '이/가')} 끝까지 따라붙었지만 ${J(T, '이/가')} 마지막 공격을 지켜 냈다.`]));
    else out.push(pk(sd + 'f', [`승부처는 ${q}였다. ${J(T, '이/가')} 이 쿼터를 ${qs}로 앞서며 차이를 벌렸다.`, `${J(T, '은/는')} ${q}에 ${qs}로 앞서며 주도권을 쥐었다.`]));
    if (res.lead && res.lead.changes >= 16) out.push(`역전만 ${res.lead.changes}차례 나온 경기였다.`);
    return out.join(' ');
  }
  // 진 팀이 진 까닭
  function why(tw, tx) {
    const r = [], rw = tw.orb + tw.drb, rx = tx.orb + tx.drb;
    if (tx.tpa >= 14 && tx.tpm / tx.tpa < 0.27) r.push(`3점슛 ${tx.tpa}개 가운데 ${tx.tpm}개만 들어간 외곽이 아쉬웠다`);
    if (tx.tov - tw.tov >= 6) r.push(`턴오버 ${tx.tov}개가 발목을 잡았다`);
    if (rw - rx >= 12) r.push(`리바운드에서 ${rx}-${rw}로 크게 밀렸다`);
    if (tx.fta - tx.ftm >= 11) r.push(`자유투를 ${tx.fta - tx.ftm}개나 놓쳤다`);
    if (!r.length && tw.fgm / Math.max(1, tw.fga) >= 0.54) r.push(`야투율 ${Math.round(tw.fgm / tw.fga * 100)}%를 내준 수비가 버티지 못했다`);
    if (!r.length && tx.fgm / Math.max(1, tx.fga) <= 0.41) r.push(`야투율이 ${Math.round(tx.fgm / tx.fga * 100)}%에 머물렀다`);
    return r;
  }
  const shots = x => { const a = `야투 ${x.fga}개 가운데 ${x.fgm}개를 넣었${x.tpm >= 4 ? `고, 3점슛도 ${x.tpm}개를 꽂았` : ''}다.`; return x.ftm >= 10 ? `${a} 자유투로도 ${x.ftm}점을 보탰다.` : a; };
  const boxRows = (G, r, n) => byGame(r).slice(0, n).map(x => ['@p:' + x.pid, '@t:' + r.tid, String(Math.round(x.min / 60)), String(x.pts), String(reb(x)), String(x.ast), `${x.fgm}-${x.fga}`, `${x.tpm}-${x.tpa}`]);
  const boxTb = (G, rw, rx) => ({ t: '주요 선수 기록', h: ['선수', '팀', '분', '득점', '리바', '어시', '야투', '3점'], r: boxRows(G, rw, 4).concat(boxRows(G, rx, 3)) });

  const HEAD = {
    pts: c => c.won ? c.n >= 60 ? [`역사적인 밤…${c.P} ${c.n}점`, `${J(c.P, '이/가')} 해냈다, 무려 ${c.n}점`] : [`${c.P} ${c.n}점 폭발…${c.O} 수비 무너졌다`, `막을 수 없었다…${c.P} ${c.n}점`, `${c.P} 혼자 ${c.n}점, ${c.T} 승리 책임졌다`, `${c.n}점, ${c.P}의 밤이었다`] : [`${c.P} ${c.n}점 쏟아부었지만…${c.T} 패배`, `빛바랜 ${c.n}점…${c.P} 홀로 분투`],
    quad: c => [`쿼드러플더블! ${c.P}, 꿈의 기록을 썼다`],
    td: c => [`${c.P}, ${c.x.pts}점 트리플더블…못 하는 게 없다`, `${c.P} 트리플더블 쇼…${c.L}`],
    tpm: c => [`쏘면 들어갔다…${c.P} 3점슛 ${c.n}개`, `${c.P} 3점슛 ${c.n}방…손끝이 뜨거웠다`],
    reb: c => [`${c.P} 리바운드 ${c.n}개, 골밑을 지배했다`, `튀면 전부 ${c.P} 손에…리바운드 ${c.n}개`],
    ast: c => [`${c.P} 어시스트 ${c.n}개…동료들을 춤추게 했다`],
    blk: c => [`${c.P} 블록 ${c.n}개…림 앞에 벽을 세웠다`],
    stl: c => [`${c.P} 스틸 ${c.n}개…손이 보이지 않았다`],
    rook: c => [`무서운 신인 ${c.P}, ${c.n}점 쏟아 냈다`, `신인이 ${c.n}점…${c.P}, 이름을 알렸다`],
    mile: c => c.key === 'gp' ? [`${c.P}, 통산 ${big(c.n)}경기 출전…꾸준함의 이름`] : [`${c.P}, 통산 ${big(c.n)}${MKO[c.key]} 돌파`, `대기록 세운 ${c.P}…통산 ${big(c.n)}${MKO[c.key]}`],
    sW: c => [`멈출 줄 모르는 ${c.W}, ${c.n}연승`, `${c.W} ${c.n}연승 질주…적수가 없다`, `${c.n}연승! ${J(c.W, '이/가')} 리그를 흔든다`],
    sX: c => [`${c.X} ${c.n}연패 늪…출구가 안 보인다`, `${c.X} 또 졌다…어느새 ${c.n}연패`],
    eW: c => [`${c.X} ${c.n}연승 마감…${J(c.W, '이/가')} 멈춰 세웠다`, `${c.n}연승 제동…${c.W}, ${J(c.X, '을/를')} 막아섰다`],
    eL: c => [`${c.W} 드디어 웃었다…${c.n}연패 탈출`, `길었던 ${c.n}연패 끝…${c.W} 승리의 맛`],
    upset: c => [`이변! ${c.W}, 강호 ${c.X} 잡았다`, `${c.X} 덜미 잡혔다…${c.W} 깜짝 승리`],
    clash: c => [`강팀끼리 붙었다…${J(c.W, '이/가')} 먼저 웃었다`, `미리 보는 큰 경기…${c.W}, ${c.X} 제압`],
    blow: c => [`${c.mar}점 차 대승…${c.W}, ${c.X} 압도`, `일방적이었다…${c.W} ${c.mar}점 차 승리`],
    come: c => [`${c.n}점 차 뒤집었다…${c.W} 대역전극`, `포기는 없었다…${c.W}, ${c.n}점 차 역전승`],
    ot: c => [`${c.n}차 연장 혈투…끝까지 버틴 ${c.W}`, `${c.n}차 연장까지…${c.W}, ${J(c.X, '을/를')} 따돌렸다`],
  };
  function plainHead(G, e, c, sd) {
    const { g, res, W, X, mar, back, po, mine } = e, me = G.userTid, st = (box(G).f.st || {})[me] || 0;
    if (po >= 0) {
      const s = G.playoffs.rounds[po][g.series[1]], no = s.games.indexOf(g.gid) + 1, a = s.w[W === s.h ? 0 : 1], b = s.w[W === s.h ? 1 : 0], fin = po === 3 ? '파이널 ' : '';
      if (no === 1) return pk(sd, [`${c.W}, ${fin}1차전 기선 제압`, `${c.W} 먼저 웃었다…${fin}1차전 승리`]);
      if (a === s.need - 1 && b < s.need - 1) return po === 3 ? `우승까지 1승…${c.W}, 파이널 ${a}-${b} 리드` : `${c.W} 시리즈 ${a}-${b}…한 걸음 남았다`;
      if (b === s.need - 1) return a === b ? `벼랑 끝에서 살아났다…${c.W}, 승부를 ${no + 1}차전으로` : `${c.W} 기사회생…${fin}${no}차전 잡았다`;
      return a === b ? `${c.W} 반격…${fin}시리즈 ${a}-${b} 원점` : `${c.W}, ${fin}${no}차전 승리…시리즈 ${a}-${b}`;
    }
    if (g.type === 'playin') return g.slot === 'a' ? `${c.W}, 7번 시드 확보…플레이오프 직행` : g.slot === 'c' ? `${c.W} 막차 탔다…8번 시드로 플레이오프` : `${c.W}, ${c.X} 꺾고 희망 이어 갔다`;
    if (g.type === 'cup') return `${c.W}, NBA컵 ${g.cup === 'sf' ? '결승' : '4강'} 진출`;
    if (!mine) return `${c.W}, ${c.X} 꺾었다`;
    const top = byGame(res.teams[W === me ? e.iw : 1 - e.iw])[0], P0 = sn(G.players[top.pid]);
    if (W === me) return st >= 3 && U.hrand(sd) < 0.6 ? pk(sd, [`${c.W} ${st}연승, ${c.X}도 넘었다`, `${c.W}, ${c.X} 잡고 ${st}연승`]) : mar >= 20 ? `${c.W}, ${c.X} 완파…${mar}점 차 승리` : back >= 12 ? `${c.W}, ${back}점 차 뒤집고 역전승` : mar <= 3 ? `${c.W} 진땀승…${c.X}에 ${mar}점 차 신승` : pk(sd, [`${P0} ${top.pts}점…${c.W}, ${c.X} 제압`, `${c.W}, ${c.X} 꺾고 시즌 ${L.rec(G, me).w}승째`, `${P0} 앞장선 ${c.W}, ${c.X} 눌렀다`]);
    return st <= -3 && U.hrand(sd) < 0.6 ? `${c.X} ${-st}연패…${c.W}에도 졌다` : mar <= 3 ? `아쉬운 ${mar}점…${c.X}, ${c.W}에 석패` : mar >= 20 ? `${c.X}, ${c.W}에 ${mar}점 차 완패` : pk(sd, [`${P0} ${top.pts}점에도…${c.X}, ${c.W}에 패배`, `${c.X}, ${c.W}에 덜미`, `${c.W}에 막힌 ${c.X}, 시즌 ${L.rec(G, me).l}패째`]);
  }
  const TAC = { focus: { bal: '균형', in: '골밑 공략', out: '외곽·3점', motion: '모션 오펜스', star: '에이스 중심' }, def: { man: '대인 방어', zone: '지역 방어', press: '전면 압박' } };
  function writeGame(G, e) {
    const { g, res, iw, W, X, mar, mine, po } = e, sd = `${G.season}|${g.gid}|`, rw = res.teams[iw], rx = res.teams[1 - iw], A = e.fl[0], me = G.userTid, f = box(G).f;
    const c = { W: nk(G, W), X: nk(G, X), mar, n: A.n, key: A.key }; if (A.p) { const T = A.won ? W : X; Object.assign(c, { P: sn(A.p), x: A.x, L: line(A.x), won: A.won, T: nk(G, T), O: nk(G, T === W ? X : W) }); }
    const h = HEAD[A.k] ? pk(sd + 'h', HEAD[A.k](c)) : plainHead(G, e, c, sd + 'h'), sc = `${rw.pts}-${rx.pts}`;
    const kind = po >= 0 ? `${S().roundName(G, po)} ${G.playoffs.rounds[po][g.series[1]].games.indexOf(g.gid) + 1}차전` : g.type === 'playin' ? '플레이인 토너먼트' : g.type === 'cup' ? `NBA컵 ${CUPK[g.cup] || ''}` : g.cup === 'g' ? 'NBA컵 조별 리그' : '정규시즌';
    const where = g.neutral ? '중립 구장에서' : W === g.h ? '안방에서' : `${city(G, g.h)} 원정에서`, b = [];
    let s;
    if (A.p) {
      const T = A.won ? W : X, O = A.won ? X : W;
      s = A.k === 'mile' ? `${J(`${nm(G, T)}의 ${A.p.name}`, '이/가')} ${dd(g.date)} ${nk(G, O)}전에서 정규시즌 통산 ${big(A.n)}${J(MKO[A.key], '을/를')} 넘어섰다. 이날 기록은 ${J(line(A.x), '이다/다')}. 팀은 ${A.won ? `${sc}로 이겼다` : `${rx.pts}-${rw.pts}로 졌다`}.`
        : `${J(`${nm(G, T)}의 ${A.p.name}`, '이/가')} ${dd(g.date)} 열린 ${J(nk(G, O), '과/와')}의 ${kind} 경기에서 ${J(line(A.x), '을/를')} 올렸다. ${A.won ? `${J(nk(G, T), '은/는')} ${sc}로 이겼다.` : `하지만 팀은 ${rx.pts}-${rw.pts}로 졌다.`}`;
      const old = (G.logs && G.logs[A.p.pid] || []).filter(x => x[0] !== g.gid), bits = [shots(A.x)];
      if (A.x.pts >= 30 && old.length >= 8 && old.every(x => x[4] < A.x.pts)) bits.push('개인 시즌 최다 득점이다.');
      if (A.x.pts >= 45 && A.x.pts > ((f.hi || {}).v || 0)) { if (f.hi && g.type === 'reg' && U.dayDiff(G.cal.open, g.date) >= 21) bits.push(`이번 시즌 리그 한 경기 최다 기록이기도 하다(종전 ${f.hi.v}점).`); }
      if (A.k === 'mile') { const k = career(G, A.p), q = honors(G, A.p); bits.push(`${J(`데뷔 ${k.yrs}번째 시즌`, '을/를')} 보내는 ${J(sn(A.p), '은/는')} 통산 ${big(k.gp)}경기에서 ${big(k.pts)}점, ${big(k.reb)}리바운드, ${big(k.ast)}어시스트를 쌓았다.${q.AS ? ` 올스타에는 ${q.AS}번 뽑혔다.` : ''}`); }
      b.push(`${J(A.p.name, '은/는')} ${Math.round(A.x.min / 60)}분을 뛰며 ${bits.join(' ')}`);
    } else if (A.k === 'sX') s = `${J(nm(G, X), '이/가')} ${dd(g.date)} ${J(nm(G, W), '과/와')}의 경기에서 ${rx.pts}-${rw.pts}로 졌다. ${A.n}경기를 내리 졌다.`;
    else s = pk(sd + 's', [`${J(nm(G, W), '이/가')} ${dd(g.date)} ${where} ${J(nm(G, X), '을/를')} ${sc}로 꺾었다.`, `${dd(g.date)} 열린 ${kind} 경기에서 ${J(nm(G, W), '이/가')} ${J(nm(G, X), '을/를')} ${sc}로 눌렀다.`, `${J(nm(G, W), '은/는')} ${dd(g.date)} ${where} 열린 ${J(nm(G, X), '과/와')}의 ${kind} 경기에서 ${sc}로 이겼다.`])
      + (A.k === 'sW' ? ` ${A.n}연승이다.` : A.k === 'eW' ? ` ${J(nk(G, X), '은/는')} ${A.n}연승 행진을 멈췄다.` : A.k === 'eL' ? ` ${A.n}연패를 끊은 값진 승리다.` : '');
    if (A.x && A.x.pts >= 45 || e.fl.some(x => x.k === 'pts')) { const t = e.fl.find(x => x.k === 'pts'); if (t && g.type === 'reg' && t.n > ((f.hi || {}).v || 0)) f.hi = { v: t.n, p: t.p.pid }; }
    b.push(flow(G, e, sd));
    // 이긴 팀에서 뒤를 받친 선수들
    const wt = byGame(rw).filter(x => !A.p || x.pid !== A.p.pid).slice(0, 2), N = x => G.players[x.pid].name;
    b.push(pk(sd + 'w', [`${J(N(wt[0]), '이/가')} ${J(line(wt[0]), '으로/로')} ${A.p && A.won ? '뒤를 받쳤고' : '공격을 이끌었고'}, ${J(N(wt[1]), '은/는')} ${J(line(wt[1]), '을/를')} 보탰다.`, `${nk(G, W)}에서는 ${J(N(wt[0]), '이/가')} ${line(wt[0])}, ${J(N(wt[1]), '이/가')} ${J(line(wt[1]), '을/를')} 기록했다.`]));
    const xt = byGame(rx).find(x => !A.p || x.pid !== A.p.pid), tw = tot(rw), tx = tot(rx), ys = why(tw, tx);
    b.push(`${J(nk(G, X), '은/는')} ${J(N(xt), '이/가')} ${J(line(xt), '으로/로')} 맞섰지만 ${ys[0] ? `${ys[0]}.` : pk(sd + 'y', mar <= 6 ? ['마지막 힘이 모자랐다.', '마지막 슛이 말을 듣지 않았다.', '끝내 한 걸음이 모자랐다.'] : ['흐름을 되돌리지는 못했다.', '혼자서는 역부족이었다.', '벌어진 점수를 좁히지 못했다.', '팀의 패배를 막지 못했다.'])}${ys[1] ? ` ${ys[1]}.` : ''}`);
    // 순위·시리즈
    if (po >= 0) {
      const z = G.playoffs.rounds[po][g.series[1]], a = z.w[W === z.h ? 0 : 1], q = z.w[W === z.h ? 1 : 0];
      b.push(a >= z.need ? `시리즈는 ${J(nk(G, W), '이/가')} ${a}승 ${q}패로 가져갔다.` : `시리즈 전적은 ${a === q ? `${a}승 ${q}패로 균형을 이뤘다` : a > q ? `${J(nk(G, W), '이/가')} ${a}승 ${q}패로 앞서 있다` : `${J(nk(G, X), '이/가')} ${q}승 ${a}패로 앞서 있다`}. ${z.need}번을 먼저 이기면 다음 라운드에 오른다.`.replace(po === 3 ? '다음 라운드에 오른다' : '\u0000', '챔피언이 된다'));
    } else if (g.type === 'reg') {
      const t = mine ? me : W, r = L.rec(G, t), sk = (f.st || {})[t] || 0, nx = mine ? S().nextUserGame(G) : null, op = nx ? nx.h === me ? nx.a : nx.h : -1;
      b.push(`${J(nk(G, t), '은/는')} ${J(`${r.w}승 ${r.l}패(${pos(G, t)})`, '이/가')} 됐다.${Math.abs(sk) >= 3 && !['sW', 'sX'].includes(A.k) ? ` ${sk > 0 ? `${sk}연승` : `${-sk}연패`} 중이다.` : ''}${nx && op >= 0 ? ` 다음 경기는 ${dd(nx.date)} ${nx.h === me ? '안방에서 만나는' : '원정에서 만나는'} ${nm(G, op)}전이다.` : ''}`);
    }
    if (mine && g.type !== 'cup') { const t = G.teams[me].tactics, by = mgr(G, me); if (t && (t.focus !== 'bal' || t.def !== 'man')) b.splice(b.length - 1, 0, `${by ? J(by, '이/가') : J(nk(G, me), '이/가')} 들고나온 전술은 ${J(TAC.focus[t.focus], '과/와')} ${J(TAC.def[t.def], '이었다/였다')}.`); }
    const rec = A.p && !['plain', 'rook'].includes(A.k) && po < 0;
    add(G, { d: g.date, c: po >= 0 || g.type === 'playin' ? 'post' : rec ? 'record' : 'game', k: 'g-' + A.k, w: e.w, h, s, b, g: G.games[g.gid] ? g.gid : undefined, p: [A.p, ...byGame(rw).slice(0, 2), ...byGame(rx).slice(0, 1)], t: [W, X], tb: boxTb(G, rw, rx),
      z: A.p ? { t: 'num', v: A.k === 'mile' ? big(A.n) : A.k === 'td' || A.k === 'quad' ? String(A.x.pts) : String(A.n), u: A.k === 'mile' ? '통산 ' + MKO[A.key] : { tpm: '3점슛', reb: '리바운드', ast: '어시스트', blk: '블록', stl: '스틸' }[A.k] || '득점', tid: A.won ? W : X } : { t: 'score', a: W, b: X, x: rw.pts, y: rx.pts },
      e: A.p ? 'star' : mine ? W === me ? 'win' : 'lose' : { sX: 'lose', eL: 'win', sW: 'win', come: 'upset', upset: 'upset', ot: 'upset' }[A.k] || 'game' });
  }
  HM.PressParts = { U, L, P, F, AI, Sim, R, J, S, D, CAT, DESK, nm, nk, city, sn, pk, dd, conf, pos, wl, wp, gpOf, off, reb, line, avg, who, dur, list, boss, mgr, bossOf, form, ends, nth, powRank, rankOf, career, honors, big, titles, box, age, heat, add, flush, byGame, queue: () => Q, KEEP };
  HM.Press = { CAT, DESK, game, box, heat, age };
})();
