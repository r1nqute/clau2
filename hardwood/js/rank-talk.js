// 상대 감독들의 사람 같은 면: 닉네임·말투·채팅방·1:1 쪽지·경기 중 한마디
// 문장은 rank-lines.js의 말투 사전에서 고르고, 실제 기록(점수·순위·전술·트레이드 손익)을 끼워 넣어 그때 상황에 맞게 말한다
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U, L = HM.L, AI = HM.AI, Sim = HM.Sim, Adv = HM.Adv, Rank = HM.Rank, Hear = HM.Hear;
  const { TONE, SAY, SCENE, COUNTER, NICK, NICK_LV, TAGS, PRO } = HM.Lines;
  const pick = a => a[Math.floor(Math.random() * a.length)], words = s => s.split(' '), coin = p => Math.random() < p;

  // ---------- 감독 만들기 ----------
  // 실력별로 어떤 말투가 많은가(하·중·상·프로)
  const MIX = [
    { newb: 6, yeosi: 2.4, dc: 2.2, uncle: 1.6, pc: 1.4, chung: 1.2, busan: 1, army: 1, caster: 0.8, nice: 0.8, sageuk: 0.6, hot: 0.5 },
    { dc: 2.4, yeosi: 2.2, uncle: 1.6, army: 1.6, busan: 1.6, nice: 1.6, chung: 1.5, caster: 1.2, pc: 1.2, sageuk: 1, hot: 1, cool: 0.5, calc: 0.5 },
    { calc: 2.4, dc: 1.8, army: 1.6, hot: 1.6, nice: 1.4, yeosi: 1.4, sageuk: 1.2, cool: 1.2, busan: 1.2, chung: 1, caster: 1 },
    { cool: 4, calc: 3, hot: 2.2, dc: 1.2, army: 0.8, nice: 0.8, sageuk: 0.6 },
  ];
  const MUST = ['dc', 'yeosi', 'army']; // 어느 방에나 두 명쯤은 있게 한다
  const DOT = { calc: 1, hot: 1, sageuk: 1, cool: 0.5, nice: 0.4 }; // 문장 끝에 마침표를 꼬박꼬박 찍는 정도
  function persona(G, m) {
    const R = G.rank, ms = Object.values(R.mgrs).filter(x => x !== m), cnt = t => ms.filter(x => x.tone === t).length, w = MIX[m.lv], ks = Object.keys(w);
    m.tone = U.wpick(ks, ks.map(k => w[k] / (1 + 1.5 * cnt(k)) * (MUST.includes(k) && cnt(k) < 2 ? 2.5 : 1)));
    m.dot = coin(DOT[m.tone] || 0.15) ? 1 : 0;
    const used = new Set(Object.values(R.who || {}).map(x => x[0]).concat([R.me.nick])), own = words(NICK[m.tone]), lv = m.lv < 3 ? words(NICK_LV[m.lv]) : [];
    for (let i = 0; i < 60; i++) {
      if (m.lv === 3) { m.tag = pick(Object.keys(TAGS)); m.nick = pick(words(PRO)); }
      else m.nick = (coin(0.68) ? pick(own) : pick(lv)) + (i > 15 ? U.randInt(2, 99) : coin(0.14) ? pick(['7', '23', '99', '33', '_', '01']) : '');
      if (!used.has(m.nick)) break;
    }
    m.fr = 0; // 나와의 사이(-10 나쁨 ~ 10 친함)
    (R.who = R.who || {})[m.id] = [m.nick, m.lv, m.tag || '', m.tone];
    return m;
  }
  const full = m => (m.tag ? m.tag + ' ' : '') + m.nick;
  const byId = (G, id) => id === 0 ? G.rank.me : Object.values(G.rank.mgrs).find(m => m.id === id) || null;
  const tidOf = (G, id) => { if (id === 0) return G.userTid; for (const t in G.rank.mgrs) if (G.rank.mgrs[t].id === id) return +t; return -1; };
  const online = (G, m) => U.hrand(`${m.id}|${G.date}|on`) < [0.55, 0.62, 0.72, 0.85][m.lv]; // 오늘 접속해 있나
  const nick2 = (G, tid) => { const t = G.teams[tid]; return t ? t.ko.split(' ').pop() : ''; };
  const sn = p => Sim.shortName(p.name);

  // ---------- 문장 고르기 ----------
  const fill = (s, c) => s.replace(/\{(\w+)(?::([^}]+))?\}/g, (_, k, j) => { const v = c[k] === undefined || c[k] === null ? '' : String(c[k]); return j && v ? U.josa(v, j) : v; }).replace(/ {2,}/g, ' ').trim();
  const used = new Map(); let tick = 0; // 최근에 쓴 문장은 피한다
  const stretch = (s, ch) => s.replace(new RegExp(ch + '{2,}', 'g'), x => ch.repeat(Math.max(2, x.length + U.randInt(-1, 2))));
  function human(s, m) {
    if (m.tone !== 'cool') s = stretch(stretch(s, 'ㅋ'), 'ㅠ');
    return !m.dot && /[^.]\.$/.test(s) ? s.slice(0, -1) : s;
  }
  function line(key, m, c = {}) {
    const src = (SAY[m.tone] || SAY.nice)[key] || SAY.nice[key]; if (!src) return '';
    const list = src.split('|'), fresh = list.filter(x => !(used.get(x) > tick - 80)), s = fresh.length ? pick(fresh) : list.slice().sort((a, b) => (used.get(a) || 0) - (used.get(b) || 0))[0];
    used.set(s, ++tick);
    return human(fill(s, c), m);
  }
  const ctx = (G, m, c) => { const tid = tidOf(G, m.id); return Object.assign({ me: G.rank.me.nick, t: tid >= 0 ? nick2(G, tid) : '' }, c); };
  const L1 = (G, m, key, c) => [m, line(key, m, ctx(G, m, c))];

  // ---------- 채팅방 ----------
  const ROOM = 200, DM = 60, CAP = [0, 5, 9, 15];
  function store(G) { const R = G.rank; if (!R.chat) { R.chat = []; R.dm = {}; R.un = { room: 0 }; R.cm = 600; } if (!R.set) R.set = { talk: 2, lv: 1, ping: 1 }; if (!R.rv) { R.rv = []; R.hot = []; } return R; }
  // 하루 안에서 시각이 조금씩 흐르게 한다
  function clock(G) { const R = store(G); if (R.cd !== G.date) { R.cd = G.date; R.cm = 1060 + U.randInt(0, 150); R.cn = 0; } R.cm = Math.min(1439, R.cm + (R.cm > 1320 ? U.randInt(0, 1) : U.randInt(1, 6))); return R.cm; }
  const seq = R => R.ci = (R.ci || 0) + 1;
  // f: 보낸 이(0 나, -1 알림)
  function post(G, m, text, o = {}) {
    if (!text) return null; const R = store(G); if (!R.set.talk && m && m !== R.me && !o.force) return null;
    const x = { i: seq(R), d: G.date, h: clock(G), f: m ? m.id : -1, x: text }; if (o.to) x.to = o.to; if (o.n) x.n = o.n; // to: 이 감독의 쪽지로 가는 길을 붙인다 · n: 기사 [번호, 제목]
    R.chat.push(x); if (R.chat.length > ROOM) R.chat.splice(0, R.chat.length - ROOM);
    if (!o.live) R.cn = (R.cn || 0) + 1; // 화면을 보는 동안 오가는 잡담은 하루 몫에 넣지 않는다
    if (m !== R.me && !o.quiet) R.un.room = Math.min(99, (R.un.room || 0) + 1);
    return x;
  }
  const room = G => { const R = store(G); return (R.cd !== G.date ? 0 : R.cn || 0) < CAP[R.set.talk]; }; // 하루에 너무 많이 떠들지 않게
  const say = (G, m, key, c) => { if (m && m !== G.rank.me) { const [a, x] = L1(G, m, key, c); return post(G, a, x); } return null; };
  function dm(G, m, text, o = {}) {
    if (!text) return null; const R = store(G), th = R.dm[m.id] = R.dm[m.id] || [], x = Object.assign({ i: seq(R), d: G.date, h: clock(G), m: 0, x: text }, o);
    th.push(x); if (th.length > DM) th.splice(0, th.length - DM);
    if (!x.m) { R.un[m.id] = (R.un[m.id] || 0) + 1; R.lastDm = [m.id, x.i]; }
    return x;
  }
  const unread = G => { const R = store(G); return { room: R.un.room || 0, dm: U.sum(Object.keys(R.un).filter(k => k !== 'room').map(k => R.un[k])) }; };
  const others = (G, not = []) => Object.values(G.rank.mgrs).filter(m => !not.includes(m) && online(G, m));
  const some = (G, not, want) => { const l = others(G, not).filter(m => !want || want.includes(m.tone)); return l.length ? pick(l) : null; };

  // ---------- 감독들끼리 나누는 대화 ----------
  const gp = G => { const r = L.rec(G, G.userTid); return r.w + r.l; };
  const open = G => !(G.phase === 'playin' || G.phase === 'playoffs' || G.phase === 'regular' && G.date > G.cal.deadline);
  const react = (G, not, keys, c) => { const m = some(G, not); return m ? L1(G, m, pick(keys), c) : null; };
  const mgrOf = (G, tid) => G.rank.mgrs[tid] || null, nickOf = (G, tid) => tid === G.userTid ? G.rank.me.nick : (mgrOf(G, tid) || { nick: '' }).nick;
  const tacTxt = t => t.focus && t.focus !== 'bal' ? Adv.TXT.focus[t.focus] : t.def && t.def !== 'man' ? Adv.TXT.def[t.def] : '균형 잡힌 농구';
  const isRv = (G, a, b) => (G.rank.rv || []).some(([x, y]) => x === a && y === b || x === b && y === a);
  // 이야깃거리: 각각 [감독, 문장] 목록을 돌려준다(할 말이 없으면 null)
  const TOPIC = {
    scene(G) { // 미리 짜 둔 짧은 대화
      const R = G.rank, seen = R.sc = R.sc || [], F = HM.Fin, y = AI.capYear(G), c = { me: R.me.nick, dl: G.cal && G.cal.deadline ? `${+G.cal.deadline.slice(5, 7)}월 ${+G.cal.deadline.slice(8)}일` : '', cap: F.hasCap(y) ? U.money(F.cap(y)) : '' };
      for (const i of U.shuffle(SCENE.map((_, k) => k).filter(k => !seen.includes(k))).slice(0, 14)) {
        const sc = SCENE[i], cond = (sc.find(x => !Array.isArray(x)) || {}).if, cast = {}, who = [], out = [];
        if (cond === 'line' && !(G.phase === 'regular' && G.date < G.cal.deadline) || cond === 'money' && !c.cap) continue;
        if (sc.every(x => { if (!Array.isArray(x)) return true; const m = cast[x[0]] || (cast[x[0]] = some(G, who, words(x[0]))); if (!m) return false; if (!who.includes(m)) who.push(m); out.push([m, human(fill(x[1], c), m)]); return true; })) { seen.push(i); if (seen.length > 30) seen.shift(); return out; }
      }
      return null;
    },
    rank(G) {
      if (gp(G) < 8) return null; const m = some(G), tid = m && tidOf(G, m.id); if (!m) return null;
      const r = HM.Season.standings(G, G.teams[tid].conf).findIndex(x => x.t.tid === tid) + 1;
      if (r <= 4) { const a = react(G, [m], ['envy', 'tease', 'ag', 'wow']); return [L1(G, m, 'tHi', { k: r }), a, a && coin(0.4) ? L1(G, m, pick(['thx', 'lol'])) : null]; }
      return r >= 11 ? [L1(G, m, 'tLo', { k: r }), react(G, [m], ['cheer', 'cheer', 'tease', 'lol'])] : null;
    },
    top(G) {
      if (gp(G) < 12) return null; const t = HM.Season.standings(G)[0].t, h = mgrOf(G, t.tid), m = some(G, [h]); if (!m) return null;
      return [L1(G, m, 'tTop', { op: nickOf(G, t.tid), t: nick2(G, t.tid) }), h && online(G, h) ? L1(G, h, 'thx') : react(G, [m, h], ['ag', 'lol'])];
    },
    mvp(G) {
      if (gp(G) < 15) return null; let b = null, k = 0;
      for (const p of Object.values(G.players)) if (p.tid >= 0) { const l = HM.Season.seasonLine(p, G.season); if (l && l.gp > gp(G) * 0.6 && l.pts / l.gp > k) { k = l.pts / l.gp; b = p; } }
      const m = b && some(G); if (!m) return null; const h = mgrOf(G, b.tid), c = { p: sn(b), k: k.toFixed(1) };
      return [L1(G, m, 'tMvp', c), h && h !== m && online(G, h) ? L1(G, h, m.tone === 'hot' ? pick(['tease', 'lol']) : pick(['thx', 'ag'])) : react(G, [m], ['ag', 'wow', 'envy'])];
    },
    power(G) {
      const m = some(G, [], ['calc', 'dc', 'caster', 'army', 'chung', 'sageuk', 'yeosi', 'uncle', 'busan', 'pc', 'nice', 'hot']); if (!m) return null;
      const l = Rank.powerRank(G).slice(0, 5).map(x => x[0]), out = some(G, [m].concat(l.map(t => mgrOf(G, t)))); if (coin(0.3)) [l[3], l[4]] = [l[4], l[3]];
      return [L1(G, m, 'power', { s: l.map((t, i) => `${i + 1}위 ${nick2(G, t)}`).join(', ') + '.' }), out ? L1(G, out, 'noIn') : null, coin(0.5) ? L1(G, m, pick(['lol', 'tease'])) : null];
    },
    vs(G) { // 곧 맞붙는 두 감독
      const to = U.addDays(G.date, 2), gs = G.schedule.filter(g => !g.played && g.date >= G.date && g.date <= to && mgrOf(G, g.h) && mgrOf(G, g.a)).map(g => [mgrOf(G, g.h), mgrOf(G, g.a)]).filter(([a, b]) => online(G, a) && online(G, b));
      if (!gs.length) return null; const rv = gs.filter(([a, b]) => isRv(G, a.id, b.id)); let [a, b] = pick(rv.length ? rv : gs); if (coin(0.5)) [a, b] = [b, a];
      return [L1(G, a, 'vs', { op: b.nick }), L1(G, b, 'vsR', { op: a.nick }), coin(0.35) ? react(G, [a, b], ['lol', 'wow']) : null];
    },
    hot(G) { // 어젯밤 경기 얘기
      const R = G.rank, x = (R.hot || []).filter(g => U.dayDiff(g.d, G.date) <= 2 && !g.u).map(g => [g, mgrOf(G, g.w), mgrOf(G, g.l)]).filter(y => y[1] && y[2]); if (!x.length) return null;
      const [g, w, l] = pick(x), c = { k: g.k, s: g.s }; g.u = 1;
      const a = L1(G, w, g.k <= 3 ? 'winClose' : g.k >= 26 ? 'winBig' : 'win', Object.assign({ p: g.p, fact: g.f[0] }, c)), b = L1(G, l, g.k <= 3 ? 'lossClose' : g.k >= 26 ? 'lossBig' : 'loss', Object.assign({ p: g.p, fact: g.f[1] }, c));
      return (coin(0.5) ? [a, b] : [b, a]).concat([coin(0.3) ? react(G, [w, l], ['lol', 'wow', 'ag']) : null]);
    },
    ask(G) { // 선수 좀 달라고 조르기
      if (!open(G)) return null; const a = others(G).filter(m => m.lv), m = a.length ? pick(a) : null, b = m && some(G, [m]); if (!b) return null;
      const ps = L.roster(G, tidOf(G, b.id)).filter(p => p.ovr >= 77).sort((x, y) => y.ovr - x.ovr).slice(0, 4); if (!ps.length) return null; const c = { p: sn(pick(ps)) };
      return [L1(G, m, 'ask', Object.assign({ op: b.nick }, c)), L1(G, b, 'askNo', c), coin(0.4) ? react(G, [m, b], ['lol', 'tease']) : null];
    },
    block(G) {
      if (!open(G)) return null; const m = some(G), ps = m ? L.roster(G, tidOf(G, m.id)).filter(p => p.ovr >= 72 && p.ovr < 81) : []; if (!ps.length) return null;
      return [L1(G, m, 'block', { p: sn(pick(ps)) }), coin(0.5) ? react(G, [m], ['wow', 'lol', 'ag']) : null];
    },
    tac(G) {
      const a = others(G).filter(m => m.lv <= 1), m = a.length ? pick(a) : null, b = others(G, [m]).filter(x => x.lv >= 2), h = b.length ? pick(b) : null; if (!m || !h) return null; const [tac, ans] = pick(COUNTER);
      return [L1(G, m, 'tQ', { tac }), L1(G, h, 'tA', { ans }), L1(G, m, 'ty')];
    },
    food(G) { const m = some(G); return m ? [L1(G, m, 'tFood'), react(G, [m], ['ag', 'lol', 'tFood'])] : null; },
    tired(G) { const m = some(G); return m ? [L1(G, m, 'tTired'), react(G, [m], ['ag', 'cheer'])] : null; },
    me(G) { // 내 얘기
      const r = L.rec(G, G.userTid), st = r.streak || 0; if (G.phase !== 'regular' || Math.abs(st) < 3) return null;
      const m = some(G), c = { k: Math.abs(st) }; return m ? [L1(G, m, st > 0 ? 'meW' : 'meL', c), react(G, [m], st > 0 ? ['ag', 'envy', 'wow'] : ['cheer', 'ag'])] : null;
    },
    date(G) { // 크리스마스·새해·올스타 휴식기
      const R = G.rank, d = G.date.slice(5), k = d === '12-24' || d === '12-25' ? 'tXmas' : d === '12-31' || d === '01-01' ? 'tNew' : G.phase === 'regular' && G.cal.asb && G.date >= G.cal.asb[0] && G.date <= G.cal.asb[1] ? 'tAs' : '', id = k + G.season; if (!k || R.dt === id) return null;
      R.dt = id; const out = []; for (const m of U.shuffle(others(G)).slice(0, 4)) out.push(L1(G, m, k)); return out;
    },
  };
  // 대화 한 토막을 만든다(아직 방에 올리지는 않는다)
  function chatter(G) {
    const R = store(G), reg = G.phase === 'regular', last = R.tp = R.tp || [], d = TOPIC.date(G); if (d && d.length) return d;
    const w = { scene: 3.2, food: 0.6, tac: 0.9, power: reg || G.phase === 'preseason' ? 0.7 : 0, ask: 1.2, block: 0.6, tired: reg ? 0.5 : 0, rank: reg ? 1.5 : 0, top: reg ? 0.8 : 0, mvp: reg ? 0.7 : 0, vs: reg ? 1.8 : 0, hot: reg || G.phase === 'playoffs' ? 1.6 : 0, me: reg ? 0.8 : 0 };
    for (let i = 0; i < 8; i++) {
      const ks = Object.keys(w).filter(k => w[k] > 0 && (k === 'scene' || !last.includes(k))); if (!ks.length) return null;
      const k = U.wpick(ks, ks.map(x => w[x])), out = (TOPIC[k](G) || []).filter(x => x && x[1]); w[k] = 0;
      if (out.length) { last.push(k); if (last.length > 4) last.shift(); return out; }
    }
    return null;
  }
  const postAll = (G, list) => { for (const [m, x] of list || []) post(G, m, x); };

  // 명단 정리: 방에 남은 글이 가리키는 사람과 지금 감독만 남긴다
  function tidy(G) {
    const R = store(G), keep = new Set(Object.values(R.mgrs).map(m => m.id).concat(R.chat.map(x => x.f)));
    for (const id of Object.keys(R.dm)) if (tidOf(G, +id) < 0) { const th = R.dm[id], last = th[th.length - 1]; if (!last || U.dayDiff(last.d, G.date) > 300) { delete R.dm[id]; delete R.un[id]; } else keep.add(+id); }
    for (const id of Object.keys(R.who || {})) if (!keep.has(+id)) delete R.who[id];
  }

  // ---------- 라이벌 ----------
  // 같은 디비전 안에서 앙숙 몇 쌍을 정한다. 만날 때마다 말이 오간다. 나에게도 한 명 붙는다
  function rivals(G) {
    const R = store(G), M = R.mgrs, by = {}, alive = id => tidOf(G, id) >= 0; R.rv = R.rv.filter(x => x.every(alive));
    for (const t in M) { const d = G.teams[t].conf + G.teams[t].div; (by[d] = by[d] || []).push(M[t]); }
    for (const d of U.shuffle(Object.keys(by))) { if (R.rv.length >= 6) break; const l = U.shuffle(by[d].filter(m => !R.rv.some(x => x.includes(m.id)))); if (l.length > 1) R.rv.push([l[0].id, l[1].id]); }
    if (R.me.rv === undefined || !alive(R.me.rv)) {
      const u = G.teams[G.userTid], l = Object.keys(M).filter(t => G.teams[t].conf === u.conf && G.teams[t].div === u.div).map(t => M[t]), m = l.length ? U.wpick(l, l.map(x => 1 + x.lv + (x.tone === 'hot' ? 2 : 0))) : null;
      if (m) { R.me.rv = m.id; dm(G, m, line('rv', m, ctx(G, m, {}))); }
    }
  }

  // ---------- 일어난 일에 반응하기 ----------
  function hello(G) {
    const R = store(G), ms = U.shuffle(Object.values(R.mgrs).slice()), rk = Rank.powerRank(G).map(x => x[0]), seen = {}; let n = 0;
    post(G, null, `${ms.length + 1}명이 모두 들어왔습니다. 시즌을 시작합니다.`);
    for (const m of ms) { if (n >= 10) break; if (seen[m.tone]) continue; seen[m.tone] = 1; n++; say(G, m, 'hello', { k: rk.indexOf(tidOf(G, m.id)) + 1 }); }
    rivals(G);
  }
  // 승부를 가른 이유를 기록에서 찾는다
  function factOf(res) {
    const sum = t => { const o = { reb: 0, tov: 0, tpm: 0, tpa: 0, ftm: 0 }; for (const x of t.players) { o.reb += x.orb + x.drb; for (const k of ['tov', 'tpm', 'tpa', 'ftm']) o[k] += x[k]; } return o; };
    const a = sum(res.teams[0]), b = sum(res.teams[1]), won = res.teams[0].pts > res.teams[1].pts, W = won ? a : b, Z = won ? b : a, list = [];
    list.push([(W.reb - Z.reb) * 0.9, `리바운드 ${W.reb}-${Z.reb}, 여기서 차이가 났습니다.`], [(Z.tov - W.tov) * 1.3, `턴오버가 ${W.tov}개 대 ${Z.tov}개였습니다.`], [(W.tpm - Z.tpm) * 2.2, `3점이 ${W.tpm}개 대 ${Z.tpm}개였습니다.`], [(W.ftm - Z.ftm) * 0.9, `자유투로만 ${W.ftm}점이 들어갔습니다.`]);
    if (Z.tpa >= 12) list.push([(0.35 - Z.tpm / Z.tpa) * 60, `진 쪽은 3점 ${Z.tpa}개 중 ${Z.tpm}개만 들어갔습니다.`]);
    return list.sort((x, y) => y[0] - x[0])[0][1];
  }
  const topOf = (G, t) => { const x = t.players.slice().sort((a, b) => b.pts - a.pts)[0]; return x && G.players[x.pid] ? [G.players[x.pid], x.pts] : null; };
  function game(G, g, res) {
    const R = store(G), [rh, ra] = res.teams, hw = rh.pts > ra.pts, W = hw ? g.h : g.a, Z = hw ? g.a : g.h, wt = hw ? rh : ra, lt = hw ? ra : rh, k = wt.pts - lt.pts, s = `${wt.pts}-${lt.pts}`, me = G.userTid;
    if (W === me || Z === me) { // 내 경기: 상대가 한마디 남긴다
      const op = W === me ? Z : W, m = R.mgrs[op]; if (!m) return; const won = W === op, tp = topOf(G, wt), key = won ? k <= 4 ? 'winClose' : k >= 24 ? 'winBig' : 'win' : k <= 4 ? 'lossClose' : k >= 24 ? 'lossBig' : 'loss';
      const x = line(key, m, ctx(G, m, { k, s, p: tp ? sn(tp[0]) : '', fact: factOf(res) })), rv = R.me.rv === m.id; g.say = x; // 결과 화면에 보여 준다
      if (coin(g.type === 'po' || rv ? 0.75 : 0.2)) dm(G, m, x, { g: g.gid }); else if (coin(0.25) && room(G)) post(G, m, x);
      const st = L.rec(G, me).streak || 0;
      if (g.type === 'reg' && room(G) && [5, 8, 12, 16, -5, -8].includes(st)) { const q = some(G, [m]); if (q) postAll(G, [L1(G, q, st > 0 ? 'meW' : 'meL', { k: Math.abs(st) }), react(G, [q, m], st > 0 ? ['ag', 'wow', 'envy'] : ['cheer', 'ag'])].filter(Boolean)); }
      return;
    }
    const mw = R.mgrs[W], ml = R.mgrs[Z]; if (!mw || !ml) return; const big = topOf(G, wt), big2 = topOf(G, lt), rv = isRv(G, mw.id, ml.id);
    if (rv || k <= 3 || k >= 26 || mw.lv + ml.lv >= 4 && coin(0.3)) { R.hot.push({ d: g.date, w: W, l: Z, k, s, p: big ? sn(big[0]) : '', f: [factOf(res), factOf(res)] }); if (R.hot.length > 6) R.hot.shift(); }
    if (!room(G)) return;
    if (rv && coin(0.75)) { const h = R.hot[R.hot.length - 1], c = { k, s, p: h.p, fact: h.f[0] }; h.u = 1; say(G, mw, k <= 3 ? 'winClose' : k >= 26 ? 'winBig' : 'win', c); if (coin(0.8)) say(G, ml, k <= 3 ? 'lossClose' : k >= 26 ? 'lossBig' : 'loss', c); return; }
    const star = big2 && (!big || big2[1] > big[1]) ? [big2, ml, Z] : [big, mw, W], third = some(G, [mw, ml]);
    if (star[0] && star[0][1] >= 48 && coin(0.7)) { const c = { p: sn(star[0][0]), k: star[0][1] }; if (coin(0.6)) { say(G, star[1], 'bigMe', c); if (third && coin(0.5)) say(G, third, pick(['wow', 'envy', 'gz']), { n2: star[1].nick }); } else if (third) say(G, third, 'big', Object.assign({ t: nick2(G, star[2]) }, c)); return; }
    if (k >= 36 && coin(0.35)) { if (coin(0.5)) say(G, ml, 'lossBig', { k, s }); else if (third) say(G, third, 'blow', { k, ot: nick2(G, Z), op: ml.nick }); return; }
    if (ml.lv === 3 && mw.lv === 0 && coin(0.4) && third) { say(G, third, 'upset', { op: mw.nick, n2: ml.nick }); if (coin(0.6)) say(G, mw, 'thx'); return; }
    if (g.type === 'reg') for (const [t, m] of [[W, mw], [Z, ml]]) { const st = L.rec(G, t).streak || 0, c = { k: Math.abs(st) }; if ([7, 10, 14].includes(st) && coin(0.6)) { say(G, m, 'streakW', c); if (third) say(G, third, pick(['envy', 'wow', 'tease'])); return; } if ([-7, -11].includes(st) && coin(0.6)) { say(G, m, 'streakL', c); if (third) say(G, third, 'cheer'); return; } }
  }
  const starOf = (G, ids) => ids.map(id => G.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr)[0];
  // 다른 구단끼리의 트레이드
  function trade(G, o, r = {}) {
    const R = store(G), A = R.mgrs[o.a], B = R.mgrs[o.b]; if (!A || !B) return;
    const pa = starOf(G, o.bp), pb = starOf(G, o.ap), d = Rank.fairSide(G, o.bp, o.bk) - Rank.fairSide(G, o.ap, o.ak), best = [pa, pb].filter(Boolean).sort((a, b) => b.ovr - a.ovr)[0]; // d: a쪽이 더 얻은 가치
    if (!best || best.ovr < 76 && coin(0.75)) return;
    const buyA = !pb || pa && pa.ovr >= pb.ovr, by = buyA ? A : B, sl = buyA ? B : A, p = buyA ? pa : pb, c = { p: sn(p), k: Math.max(0.3, Math.abs(r.gain || 1)).toFixed(1) };
    if (p.ovr >= 79 && coin(0.55)) { say(G, by, 'ask', Object.assign({ op: sl.nick }, c)); say(G, sl, 'deal', c); } // 방에서 바로 흥정이 끝난 경우
    if (coin(p.ovr >= 82 ? 0.9 : 0.5)) say(G, by, 'buy', Object.assign({ op: sl.nick }, c));
    if (coin(0.45)) say(G, sl, 'sell', Object.assign({ op: by.nick }, c));
    const t = some(G, [A, B]); if (!t || !coin(Math.abs(d) > 2.5 ? 0.75 : p.ovr >= 82 ? 0.5 : 0.15)) return;
    if (Math.abs(d) > 2.5) say(G, t, 'robbed', { op: (d > 0 ? B : A).nick, n2: (d > 0 ? A : B).nick, p: c.p }); else say(G, t, 'fair', c);
  }
  // 나와 한 트레이드
  function tradeMe(G, o) {
    const op = o.a === G.userTid ? o.b : o.a, m = G.rank.mgrs[op]; if (!m) return;
    const mine = o.a === G.userTid, d = Rank.fairSide(G, mine ? o.ap : o.bp, mine ? o.ak : o.bk) - Rank.fairSide(G, mine ? o.bp : o.ap, mine ? o.bk : o.ak); // 상대가 얻은 것
    m.fr = U.clamp((m.fr || 0) + (d > -1 ? 1.5 : -1), -10, 10);
    dm(G, m, line('yes', m, ctx(G, m, {})), { ok: 1 });
    if (d < -2.5) store(G).regret = { id: m.id, d: U.addDays(G.date, U.randInt(2, 6)) };
    const t = some(G, [m]), b = starOf(G, o.ap.concat(o.bp)); if (!t || !coin(0.7)) return;
    if (Math.abs(d) > 2.5) say(G, t, 'robbed', d < 0 ? { op: m.nick, n2: G.rank.me.nick } : { op: G.rank.me.nick, n2: m.nick }); else if (b) say(G, t, 'fair', { p: sn(b) });
  }
  function sign(G, s) { const m = G.rank.mgrs[s.t.tid]; if (m && s.p.ovr >= 78 && coin(s.p.ovr >= 83 ? 0.8 : 0.35) && room(G)) { say(G, m, 'sign', { p: sn(s.p) }); if (s.p.ovr >= 84 && coin(0.5)) { const t = some(G, [m]); if (t) say(G, t, pick(['envy', 'wow', 'tease'])); } } }
  function hurt(G, p, days) {
    const m = G.rank.mgrs[p.tid]; if (p.ovr < 82 || days < 14 || !room(G)) return; const c = { p: sn(p), k: days, t: nick2(G, p.tid) };
    if (m && coin(0.7)) say(G, m, 'hurt', c); const t = some(G, [m]); if (t && coin(0.5)) say(G, t, coin(0.6) ? 'hurt2' : 'cheer', c);
  }
  function drafted(G, r) { const m = G.rank.mgrs[r.tid], p = G.players[r.pid]; if (m && p && (r.pick <= 3 || coin(0.12))) say(G, m, 'drafted', { p: sn(p), k: r.pick }); }
  function draftDay(G) { for (const m of U.shuffle(others(G)).slice(0, 3)) say(G, m, 'draft'); }
  // 플레이오프 소식. in 진출·탈락, ser 시리즈 끝, champ 우승
  function playoffs(G, kind, x = {}) {
    const R = store(G), M = R.mgrs;
    if (kind === 'in') { const In = new Set(x.in); for (const m of U.shuffle(Object.values(M).slice()).slice(0, 7)) say(G, m, In.has(tidOf(G, m.id)) ? 'po' : 'poMiss'); return; }
    const W = M[x.w], Z = M[x.l];
    if (kind === 'ser') { if (W && coin(0.6)) say(G, W, 'serW', { s: x.s, op: nickOf(G, x.l) }); if (Z && coin(0.6)) say(G, Z, 'serL', { s: x.s, op: nickOf(G, x.w) }); return; }
    if (W) say(G, W, 'champ'); for (const m of U.shuffle(others(G, [W])).slice(0, x.w === G.userTid ? 8 : 5)) say(G, m, 'gz', { n2: nickOf(G, x.w) });
  }
  const left = (G, m, tid) => { post(G, m, line('bye', m, { t: nick2(G, tid) })); post(G, null, `${full(m)} 님이 방을 나갔습니다.`); };
  const joined = (G, m, tid) => { post(G, null, `${full(m)} 님이 ${nick2(G, tid)} 감독으로 들어왔습니다.`); if (coin(0.8)) { say(G, m, 'hello', { k: U.randInt(8, 22) }); const t = some(G, [m]); if (t && coin(0.75)) say(G, t, 'wel', { n2: m.nick }); } };
  const levelUp = (G, m) => { const t = some(G, [m]); if (t) { say(G, t, 'lvup', { n2: m.nick }); if (coin(0.7)) say(G, m, 'thx'); } };

  // 하루에 한 번: 감독들끼리 대화·마감·경기 전 한마디
  function daily(G) {
    const R = store(G), ph = G.phase, lv = R.set.talk;
    if (R.regret && G.date >= R.regret.d) { const m = byId(G, R.regret.id); R.regret = null; if (m) dm(G, m, line('fleece', m, ctx(G, m, {}))); }
    if (ph === 'regular' && G.date < G.cal.deadline && room(G) && [14, 7, 3, 1].includes(U.dayDiff(G.date, G.cal.deadline))) { const m = some(G); if (m) say(G, m, 'line', { k: U.dayDiff(G.date, G.cal.deadline) }); }
    for (let i = 0; i < 2; i++) if (room(G) && coin([0, 0.18, 0.42, 0.8][lv] * (i ? 0.35 : 1))) postAll(G, chatter(G));
    // 다음 경기 상대의 한마디(경기 하루 전)
    const ng = ['regular', 'playin', 'playoffs'].includes(ph) ? HM.Season.nextUserGame(G) : null, id = ng && (ng.gid || ng.date);
    if (!ng || U.dayDiff(G.date, ng.date) > 1 || R.preG === id) return; R.preG = id;
    const op = ng.h === G.userTid ? ng.a : ng.h, m = R.mgrs[op], rv = m && R.me.rv === m.id; if (!m) return;
    if (m.lv === 3 && (R.me.tac || []).length >= 4 && tacTxt(Rank.spied(G)) !== '균형 잡힌 농구' && coin(0.4)) dm(G, m, line('spy', m, ctx(G, m, { tac: tacTxt(Rank.spied(G)) })));
    else if (coin(rv ? 0.75 : 0.13)) { const w = weakOf(G); dm(G, m, line('pre', m, ctx(G, m, { weak: w ? w.label : '리바운드', k: Math.round(U.clamp(0.5 + (Rank.memoPower(G, op) - Rank.memoPower(G, G.userTid)) * 0.03, 0.2, 0.9) * 100) }))); }
  }
  // 기사에 대한 감독들의 반응. 내가 올린 기사(share)와 누군가 퍼 온 큰 기사(press)에 쓴다
  const NKIND = /^(g-(pts|quad|mile|sW|sX|come|tpm|reb|ast|rook|upset|blow)|mvp|cup|asg|retire|rumor|expand|lottery|benchDn|benchUp|dlWrap|power)$/;
  const mood = (G, a, m) => { const own = a.t.includes(tidOf(G, m.id)); return own && ['lose', 'inj', 'crisis'].includes(a.e) ? pick(['cheer', 'ag']) : own && a.e !== 'rumor' ? pick(['thx', 'lol']) : pick(HM.Press.REACT[a.e] || ['ag', 'wow']); };
  function share(G, a) { const out = [], n = U.randInt(2, 3); while (out.length < n) { const m = some(G, out.map(x => x[0])); if (!m) break; out.push(L1(G, m, mood(G, a, m))); } return out; }
  function press(G, a) {
    const R = store(G); if (!NKIND.test(a.k) || a.w < 66 || !room(G) || R.nwD && U.dayDiff(R.nwD, G.date) < 3 || !coin([0, 0.35, 0.6, 0.9][R.set.talk])) return;
    const m = some(G); if (!m) return; R.nwD = G.date; post(G, m, line('news', m, ctx(G, m, {})), { n: [a.i, a.h] });
    for (let i = 0, not = [m]; i < 2; i++) { const x = some(G, not); if (!x || i && coin(0.45)) break; not.push(x); say(G, x, mood(G, a, x)); }
  }
  function weakOf(G) { try { const d = Adv.diagnose(G, G.userTid); return d.weak[0] || d.items.slice().sort((a, b) => b.rank - a.rank)[0]; } catch (e) { return null; } }
  // 나에게 온 트레이드 제안을 쪽지로도 알린다
  function offer(G, o, mid) { const m = G.rank.mgrs[o.a], p = starOf(G, o.bp); if (m) dm(G, m, line('offer', m, ctx(G, m, { p: p ? sn(p) : '지명권' })), { o, mid }); }
  function answered(G, o, ok) { const m = G.rank.mgrs[o.a === G.userTid ? o.b : o.a]; if (m && !ok) dm(G, m, line('no', m, ctx(G, m, {}))); }

  // ---------- 내 말에 답하기 ----------
  // 내 말의 뜻마다 어떤 대답을 하나(두 번째는 채팅방에서 옆 사람이 거드는 말). 뜻은 rank-hear.js가 가린다
  const KEY = {
    gg: ['rGg'], xmas: ['tXmas'], new: ['tNew'], fest: ['rFest'], night: ['rNight'], thx: ['np'], sorry: ['rSorry'], taunt: ['rTaunt', 'lol'], meet: ['rHi'], hi: ['rHi'], fight: ['rFight'], soft: ['rSoft', 'lol'], still: ['rStill', 'ag'], praise: ['thx', 'ag'],
    cheer: ['cheer'], sad: ['cheer'], glad: ['envy', 'wow'], money: ['ag'], wow: ['lol', 'ag'], laugh: ['lol'], fun: ['ag', 'rStill'], food: ['tFood', 'ag'], life: ['rLife'], yes: ['ag'], no: ['tease', 'lol'], hush: ['rHush'], ok: ['rOk'], keep: ['no'], ask: ['rDunno'],
  };
  const TALKY = new Set(['', 'ask', 'praise', 'glad', 'sad', 'wow', 'laugh', 'no', 'yes', 'life', 'still', 'soft', 'rank', 'cheer', 'money', 'tip', 'top']); // 선수 이름과 함께 나오면 그 선수 이야기로 받는다
  // 거래 카드는 늘 '상대가 a, 내가 b'로 맞춘다
  const flip = (G, o) => o.a === G.userTid ? { a: o.b, b: o.a, ap: o.bp, bp: o.ap, ak: o.bk, bk: o.ak, ac: o.bc || 0, bc: o.ac || 0 } : o;
  // 내가 내줄 것을 사람처럼 단순하게 고른다: 선수 한두 명에 지명권 몇 장까지. 상대가 받아들이는 것 가운데 내가 잃는 값이 가장 작은 조건
  function simple(G, tid, p, pk) {
    const me = G.userTid, ps = L.roster(G, me).filter(x => x.contract), ks = AI.livePicks(G, me).sort((a, b) => Rank.fairPick(G, a) - Rank.fairPick(G, b)), v = new Map(ps.map(x => [x.pid, Math.max(0, Rank.fair(G, x))])), top = ps.slice().sort((a, b) => b.ovr - a.ovr)[0], need = p ? Rank.fair(G, p) : Rank.fairPick(G, pk), list = [];
    const firsts = ks.filter(k => k.round === 1), seconds = ks.filter(k => k.round === 2), kset = [[], ...seconds.slice(0, 2).map(k => [k]), seconds.slice(0, 2), ...firsts.slice(0, 4).map(k => [k]), firsts.slice(0, 2), firsts.slice(0, 3)].filter((x, i, a) => a.findIndex(y => y.map(k => k.id).join() === x.map(k => k.id).join()) === i);
    const pset = [[]].concat(ps.map(x => [x])); for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) pset.push([ps[i], ps[j]]);
    for (const a of pset) for (const k of kset) {
      if (!a.length && !k.length || a.length > 1 && k.length > 1) continue; const c = U.sum(a.map(x => v.get(x.pid))) + U.sum(k.map(x => Rank.fairPick(G, x))); if (c < need * 0.7 || c > need * 2.6 + 2) continue;
      list.push([c + (a.length + k.length - 1) * 0.35 + (a.includes(top) && need < v.get(top.pid) * 0.85 ? 6 : 0), a, k]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, a, k] of list.slice(0, 260)) { const o = { a: me, b: tid, ap: a.map(x => x.pid), bp: p ? [p.pid] : [], ak: k.map(x => x.id), bk: pk ? [pk.id] : [] }; if (AI.aiAccepts(G, o, tid).ok) return o; }
    return null;
  }
  // 상대 선수(또는 지명권)를 달라고 했을 때: 그 감독이 받아들일 조건을 만들어 온다
  function askFor(G, tid, p, pk) {
    const m = G.rank.mgrs[tid], c = ctx(G, m, { p: pk ? `${pk.season} 1라운드 지명권` : sn(p) }), S = k => ({ x: line(k, m, c) }); if (!open(G)) return [S('rClosed')];
    let o = simple(G, tid, p, pk); if (!o) { o = AI.balance(G, { a: G.userTid, b: tid, ap: [], bp: p ? [p.pid] : [], ak: [], bk: pk ? [pk.id] : [] }, tid); if (o && (o.bp.length > 3 || o.ap.length + o.ak.length > 4 || Rank.fairSide(G, o.ap, o.ak) - Rank.fairSide(G, o.bp, o.bk) > 2.5)) o = null; } // 너무 복잡하거나 크게 기우는 거래는 없던 일로
    if (!o) return [S(pk ? 'rNoPk' : 'rNo')];
    return ((m.burn || 0) > 0.1 ? [S('rBurn')] : []).concat(Object.assign(S('rAsk'), { o: flip(G, o) }));
  }
  // 내 선수를 내밀었을 때: 무엇을 줄 수 있는지
  function giveFor(G, tid, p) {
    const m = G.rank.mgrs[tid], c = ctx(G, m, { p: sn(p) }); if (!open(G)) return [{ x: line('rClosed', m, c) }];
    const r = HM.Deals.shop(G, [p.pid], [], 'best', tid)[0]; return r ? [{ x: line('rGive', m, c), o: flip(G, r.o) }] : [{ x: line('rPass', m, c) }];
  }
  // 둘을 맞바꾸자고 했을 때: 그대로 되면 그 조건으로, 모자라면 더 필요한 것을 붙여서
  function swap(G, tid, his, mine) {
    const m = G.rank.mgrs[tid], c = ctx(G, m, { p: sn(his) }); if (!open(G)) return [{ x: line('rClosed', m, c) }];
    const o = { a: G.userTid, b: tid, ap: [mine.pid], bp: [his.pid], ak: [], bk: [] }; if (AI.aiAccepts(G, o, tid).ok) return [{ x: line('deal', m, c), o: flip(G, o) }];
    const n = AI.balance(G, o, tid); return n && n.ap.length + n.ak.length <= 4 && n.bp.length <= 3 ? [{ x: line('rAsk', m, c), o: flip(G, n) }] : [{ x: line('rNo', m, c) }];
  }
  // 방금 온 조건이 아쉽다고 하면 지명권을 하나 더 얹어 본다(두 번까지)
  function haggle(G, tid, at) {
    const m = G.rank.mgrs[tid], old = at || (store(G).dm[m.id] || []).filter(x => x.o && !x.m).slice(-1)[0]; if (!old || old.done || !at && U.dayDiff(old.d, G.date) > 3) return null; if (!open(G)) return [{ x: line('rClosed', m, ctx(G, m, {})) }];
    const o = old.o, c = ctx(G, m, {}), up = old.up || 0, ks = up >= 2 ? [] : AI.livePicks(G, tid).filter(k => !o.ak.includes(k.id)).sort((a, b) => Rank.fairPick(G, a) - Rank.fairPick(G, b));
    for (const k of ks.slice(0, 5)) { const n = Object.assign({}, o, { ak: o.ak.concat(k.id) }); if (AI.aiAccepts(G, n, tid).ok) { old.done = '조건이 바뀌었습니다.'; const x = old.mid && G.inbox.find(y => y.id === old.mid); if (x && !x.done) x.done = '쪽지에서 조건이 바뀌었습니다.'; return [{ x: line('rMore', m, Object.assign(c, { p: `${k.season} ${k.round}라운드 지명권` })), o: n, up: up + 1 }]; } }
    return [{ x: line('rLast', m, c) }];
  }
  // 그 포지션의 선수를 찾는다고 했을 때: 내줄 만한 선수가 있으면 조건을 붙여 답한다
  const spare = (G, tid, m) => p => Rank.fair(G, p) / Math.max(0.3, AI.giveValue(G, p, tid)) + U.hrand(m.id + p.name + G.date) * 0.4;
  function seekFor(G, tid, ok) {
    const m = G.rank.mgrs[tid], v = spare(G, tid, m), all = L.roster(G, tid).filter(p => p.contract && ok(p)).sort((a, b) => b.ovr - a.ovr), one = (k, p) => ({ x: line(k, m, ctx(G, m, { p: p ? sn(p) : '' })) }); if (!open(G)) return [one('rClosed')];
    for (const p of all.filter(p => p.ovr >= 70).sort((a, b) => v(b) - v(a)).slice(0, 3)) { const r = askFor(G, tid, p).find(x => x.o); if (r) return [one('rSell', p), r]; }
    return [all[0] ? one('askNo', all[0]) : one('rDunno')];
  }
  const rankOf = (G, tid) => HM.Season.standings(G, G.teams[tid].conf).findIndex(x => x.t.tid === tid) + 1;
  const whenTxt = d => d <= 0 ? '오늘' : d === 1 ? '내일' : `${d}일 뒤`;
  const nextVs = (G, tid) => G.schedule.find(g => !g.played && g.date >= G.date && (g.h === G.userTid || g.a === G.userTid) && (tid === undefined || g.h === tid || g.a === tid));
  const mvpOf = G => { let b = null, k = 0; for (const p of Object.values(G.players)) if (p.tid >= 0) { const l = HM.Season.seasonLine(p, G.season); if (l && l.gp > gp(G) * 0.6 && l.pts / l.gp > k) { k = l.pts / l.gp; b = p; } } return b && gp(G) >= 5 ? { p: sn(b), k: k.toFixed(1), tid: b.tid } : null; };
  const lineLeft = G => open(G) && G.cal && G.cal.deadline && G.date <= G.cal.deadline ? U.dayDiff(G.date, G.cal.deadline) : -1;
  const GIVE = /(줄게|줄 ?테|드릴|드림|줌|주면|보낼|보내 ?드|팔아|팝니다|팔게|팔까|팜|내놓|내놔 ?봅)/, TAKE = /(주세|주시|주실|줘|달라|주라|받|원해|원하|탐나|갖고|얼마)/;
  function twin(t, his, mine) { if (!his || !mine || his.w !== mine.w) return [his, mine]; const h = TAKE.test(t) || !GIVE.test(t) && his.p.ovr >= mine.p.ovr; return h ? [his, null] : [null, mine]; }
  const asks = (t, f) => Hear.DEAL.test(t) && !Hear.NOT.test(t) || !f.rest; // 이름만 썼거나 거래하자는 말인가
  // 1:1 쪽지에 대한 답: [{x 문장, o 거래 카드}]. live: 경기 중에 건넨 말
  function reply(G, tid, text, live) {
    const m = G.rank.mgrs[tid], t = (text || '').trim(), w = Hear.what(t), c = ctx(G, m, {}), one = (k, x = {}) => [{ x: line(k, m, Object.assign({}, c, x)).replace(/다들 /g, '') }], best = L.roster(G, G.userTid).sort((a, b) => b.ovr - a.ovr), like = d => { m.fr = U.clamp((m.fr || 0) + d, -10, 10); };
    if (w === 'swear') { like(-2); return one('swear'); }
    if (w === 'bot') return one('bot');
    if (live) { const k = w === 'meet' || w === 'hi' ? 'lStart' : w === 'wow' ? pick(['lol', 'ag']) : w === 'sad' ? pick(['cheer', 'lol']) : w === '' || w === 'ask' ? 'rOdd' : (KEY[w] || ['rOdd'])[0]; return one(k, w === 'taunt' ? { k: pctOf(G, tid) } : {}); }
    const [his, mine] = twin(t, Hear.find(G, t, [tid]), Hear.find(G, t, [G.userTid]));
    if (his && mine && asks(t, his)) return swap(G, tid, his.p, mine.p);
    if (his && asks(t, his) && (TAKE.test(t) || !GIVE.test(t))) return askFor(G, tid, his.p);
    if (mine && asks(t, mine)) return giveFor(G, tid, mine.p);
    const pos = w !== 'keep' && Hear.seek(t); if (pos) return seekFor(G, tid, pos);
    if (Hear.MORE.test(t) && w !== 'taunt') { const r = haggle(G, tid); if (r) return r; }
    if (his && TALKY.has(w)) return one('rMyP', { p: sn(his.p) });
    if (mine && TALKY.has(w)) return one('rYourP', { p: sn(mine.p) });
    switch (w) {
      case 'line': { const d = lineLeft(G); return d >= 0 ? one('line', { k: d }) : one('rClosed'); }
      case 'pk': { const k = AI.livePicks(G, tid).filter(x => x.round === 1).sort((a, b) => a.season - b.season)[0]; return k ? askFor(G, tid, null, k) : one('rNoPk', { p: '지명권' }); }
      case 'tac': return m.lv <= 1 ? one('rTac', { tac: tacTxt(m.lv ? G.teams[tid].tactics : Object.assign({}, m.style)) }) : one('rTacX');
      case 'tip': { const d = m.lv ? weakOf(G) : null; return d ? one('rTip', { weak: d.label, k: d.rank }) : one('rNoTip'); }
      case 'want': { const ps = best.slice(1, 8).sort((a, b) => AI.value(G, b, tid) * (0.8 + U.hrand(m.id + b.name) * 0.5) - AI.value(G, a, tid) * (0.8 + U.hrand(m.id + a.name) * 0.5)); if (!ps.length) return one('rOdd'); const g = open(G) ? giveFor(G, tid, ps[0]) : []; return one('rWant', { p: sn(ps[0]) }).concat(g[0] && g[0].o ? g : []); }
      case 'sell': return seekFor(G, tid, p => p.ovr >= 72);
      case 'when': { const g = nextVs(G, tid); return g ? one('rWhen', { w: whenTxt(U.dayDiff(G.date, g.date)) }) : one('rWhenNo'); }
      case 'rank': { const k = rankOf(G, tid), r = L.rec(G, tid); return r.w + r.l < 3 ? one('rStill') : one(k <= 8 ? 'tHi' : 'tLo', { k }); }
      case 'mvp': { const b = mvpOf(G); return b ? one('tMvp', b) : one('rDunno'); }
      case 'top': { const a = HM.Season.standings(G)[0].t; return gp(G) < 3 || a.tid === tid ? one('rDunno') : one('tTop', { op: nickOf(G, a.tid), t: nick2(G, a.tid) }); }
      case 'thx': return one('np', { q: best[0] ? sn(best[0]) : '' });
      case 'taunt': like(-1); return one('rTaunt', { k: pctOf(G, tid) });
    }
    if (w === 'gg' || w === 'sorry') like(0.5); else if (w === 'praise') like(0.7); else if (w === 'fight' || w === 'fest') like(0.3);
    return one((KEY[w] || ['rOdd'])[0]);
  }
  const pctOf = (G, tid) => { const r = L.rec(G, tid); return Math.round((r.w + 0.5) / (r.w + r.l + 1) * 100); };
  // 채팅방에서 내가 한 말에 대한 반응: [[감독, 문장, 쪽지로 보낼 답]]
  function roomReply(G, text) {
    const t = (text || '').trim(), w = Hear.what(t), named = Object.values(G.rank.mgrs).find(m => t.includes(m.nick)), out = [], best = L.roster(G, G.userTid).sort((x, y) => y.ovr - x.ovr)[0], base = { q: best ? sn(best) : '', k: 50 }, add = (m, k, x) => { if (!m) return; const l = L1(G, m, k, Object.assign({}, base, x)); if (l && l[1] && !out.some(y => y[1].replace(/[ㅋㅎㅠ~!. ]+/g, '') === l[1].replace(/[ㅋㅎㅠ~!. ]+/g, ''))) out.push(l); };
    if (named) { const r = reply(G, tidOf(G, named.id), t.replace(named.nick, '')), card = r.find(x => x.o); return card ? [[named, line('ag', named, {}), r]] : r.map(x => [named, x.x]); }
    const a = some(G), b = some(G, [a]); if (!a) return out;
    if (w === 'swear' || w === 'bot') { add(a, w); return out; }
    const tids = Object.keys(G.rank.mgrs).map(Number), [his, mine] = twin(t, Hear.find(G, t, tids), Hear.find(G, t, [G.userTid]));
    // 선수 이름을 부르며 거래를 꺼내면 그 선수의 감독이 쪽지로 조건을 보낸다. 내 선수를 내놓으면 관심 있는 감독들이 쪽지를 보낸다
    if (mine && !(his && TAKE.test(t)) && asks(t, mine)) {
      if (!open(G)) { add(a, 'rClosed'); return out; }
      const l = HM.Deals.shop(G, [mine.p.pid], []).filter(x => G.rank.mgrs[x.t.tid]).slice(0, 2); for (const x of l) { const m = G.rank.mgrs[x.t.tid]; out.push([m, line(pick(['wow', 'rWant']), m, { p: sn(mine.p), me: G.rank.me.nick }), [{ x: line('rGive', m, ctx(G, m, { p: sn(mine.p) })), o: flip(G, x.o) }]]); }
      if (!out.length) add(a, 'rPass', { p: sn(mine.p) }); return out;
    }
    if (his && asks(t, his)) { const m = G.rank.mgrs[his.p.tid], r = askFor(G, his.p.tid, his.p), card = r.find(x => x.o); return [card ? [m, line('wow', m, {}), r] : [m, r[0].x]]; }
    const pos = w !== 'keep' && Hear.seek(t); if (pos) { // 포지션을 구한다고 하면 여유가 있는 감독 두 명까지 쪽지를 보낸다
      if (!open(G)) { add(a, 'rClosed'); return out; }
      for (const m of U.shuffle(others(G)).slice(0, 12)) { const r = seekFor(G, tidOf(G, m.id), pos); if (r.length > 1) out.push([m, r[0].x, r.slice(1)]); if (out.length === 2) break; } if (!out.length) add(a, 'rDunno'); return out;
    }
    if (his && TALKY.has(w)) { add(G.rank.mgrs[his.p.tid], 'rMyP', { p: sn(his.p) }); if (b && coin(0.4)) add(some(G, [G.rank.mgrs[his.p.tid]]), 'ag'); return out; }
    if (mine && TALKY.has(w)) { add(a, 'rYourP', { p: sn(mine.p) }); if (coin(0.35)) add(b, 'ag'); return out; }
    switch (w) {
      case 'line': { const d = lineLeft(G); add(a, d >= 0 ? 'line' : 'rClosed', { k: d }); return out; }
      case 'when': { const g = nextVs(G), m = g && mgrOf(G, g.h === G.userTid ? g.a : g.h); if (m) add(m, 'rWhen', { w: whenTxt(U.dayDiff(G.date, g.date)) }); else add(a, 'rDunno'); return out; }
      case 'rank': for (const m of [a, b]) if (m) { const k = rankOf(G, tidOf(G, m.id)); add(m, gp(G) < 3 ? 'rStill' : k <= 8 ? 'tHi' : 'tLo', { k }); if (coin(0.5)) break; } return out;
      case 'mvp': { const x = mvpOf(G); add(a, x ? 'tMvp' : 'rDunno', x || {}); if (x && mgrOf(G, x.tid) && mgrOf(G, x.tid) !== a) add(mgrOf(G, x.tid), 'rMyP', x); return out; }
      case 'top': { const x = HM.Season.standings(G)[0].t, h = mgrOf(G, x.tid), m = h === a ? b : a; if (gp(G) < 3 || !m) { add(a, 'rDunno'); return out; } add(m, 'tTop', { op: nickOf(G, x.tid), t: nick2(G, x.tid) }); if (h) add(h, 'thx'); return out; }
      case 'tip': { const d = weakOf(G), s = others(G).filter(m => m.lv >= 2); if (d && s.length) add(pick(s), 'rTip', { weak: d.label, k: d.rank }); else add(a, 'rNoTip'); return out; }
      case 'tac': add(a, 'rTacX'); if (coin(0.6)) add(b, 'lol'); return out;
      case 'want': case 'sell': case 'pk': { // 누가 거래할 마음이 있나: 한 명이 쪽지를 보낸다
        if (!open(G)) { add(a, 'rClosed'); return out; } for (const m of [a, b]) { if (!m) continue; const r = reply(G, tidOf(G, m.id), t), card = r.find(x => x.o); if (card) return [[m, r[0].x, [card === r[0] ? { x: line('rAsk', m, ctx(G, m, base)), o: card.o } : card]]]; } add(a, 'rDunno'); return out; }
      case '': if (coin(0.85)) add(a, 'rOdd'); if (b && coin(0.25)) add(b, pick(['ag', 'lol'])); return out;
    }
    const [k1, k2] = KEY[w] || ['rOdd']; if (w === 'hush') { add(a, k1); return out; } add(a, (w === 'hi' || w === 'meet') && SAY[a.tone].hey ? 'hey' : k1); if (b && coin(w === 'hi' || w === 'meet' ? 0.7 : 0.45)) add(b, (w === 'hi' || w === 'meet') && SAY[b.tone].hey ? 'hey' : k2 || k1);
    return out;
  }

  HM.Talk = { persona, full, byId, tidOf, online, nick2, TEAM: TAGS, TONE, MIX, line, ctx, post, dm, unread, chatter, TOPIC, rivals, isRv, hello, game, trade, tradeMe, sign, hurt, drafted, draftDay, playoffs, left, joined, levelUp, tidy, daily, press, share, offer, answered, reply, askFor, giveFor, roomReply, tacTxt, weakOf, store, haggle, open, some, sn, factOf, flip };
})();
