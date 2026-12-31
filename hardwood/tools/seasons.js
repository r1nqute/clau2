// 시즌 규칙 점검: 여러 시작 연도를 끝까지 돌리며 일정·플레이오프·로터리·확장·지명권·로스터가 어긋나지 않는지 본다.
// 쓰는 법: node tools/seasons.js 1980:2 2004 2026:2 …   (시작 시즌[:시즌 수])   마지막에 '문제 없음'이 나오면 통과
const { HM, D } = require('./load.js');
const { U, L, AI, Season, Events } = HM;
const bad = [];
const check = (ok, txt) => { if (!ok) { bad.push(txt); console.log('  ✗', txt); } };
const diff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

function checkSchedule(G) {
  const y = G.season, tag = `[${y}]`;
  const reg = G.schedule.filter(g => g.type === 'reg');
  const cnt = {}, home = {}, days = {};
  for (const g of reg) for (const t of [g.h, g.a]) { cnt[t] = (cnt[t] || 0) + 1; (days[t] = days[t] || []).push(g.date); }
  for (const g of reg) home[g.h] = (home[g.h] || 0) + 1;
  const act = G.teams.filter(t => !(t.since > y));
  check(act.every(t => cnt[t.tid] === 82), `${tag} 82경기가 아닌 팀: ${act.filter(t => cnt[t.tid] !== 82).map(t => t.abbr + cnt[t.tid])}`);
  check(act.every(t => Math.abs(home[t.tid] - 41) <= 6), `${tag} 홈 경기 수가 치우친 팀: ${act.filter(t => Math.abs(home[t.tid] - 41) > 6).map(t => t.abbr + home[t.tid])}`);
  let twice = 0, three = 0;
  for (const t of Object.keys(days)) { const d = days[t]; for (let i = 1; i < d.length; i++) { if (d[i] === d[i - 1]) twice++; if (i > 1 && diff(d[i - 2], d[i]) === 2) three++; } }
  check(!twice, `${tag} 같은 날 두 경기 ${twice}번`);
  check(three <= 12, `${tag} 사흘 연속 경기 ${three}번`);
  check(!reg.some(g => g.date >= G.cal.asb[0] && g.date <= G.cal.asb[1]), `${tag} 올스타 휴식기에 경기가 있다`);
  check(reg[reg.length - 1].date <= U.addDays(G.cal.end, 6), `${tag} 정규시즌이 너무 늦게 끝난다 ${reg[reg.length - 1].date}`);
  if (Events.cupOn(G)) {
    const c = {}; for (const g of Events.cupGroupGames(G)) for (const t of [g.h, g.a]) c[t] = (c[t] || 0) + 1;
    check(act.every(t => c[t.tid] === (G.cup.groups.find(x => x.tids.includes(t.tid)).tids.length - 1)), `${tag} 컵 조별 리그 경기 수 ${JSON.stringify(c)}`);
  }
}
// 시드는 1라운드 대진 그대로 끝까지 가야 한다(플레이인을 거친 7·8번 포함)
function checkSeeds(G, tag) {
  for (const c of ['E', 'W']) {
    const first = {}; if (G.playoffs.byes) G.playoffs.byes[c].forEach((t, i) => { first[t] = i + 1; });
    G.playoffs.rounds.forEach((r, i) => r.filter(s => s.conf === c).forEach(s => {
      for (const [t, k] of [[s.h, s.hs], [s.a, s.as]]) {
        if (i === 0) first[t] = k;
        check(first[t] === k && G.teams[t].seasons[G.season].seed === k, `${tag} ${G.teams[t].abbr} 시드가 ${first[t]}번에서 ${k}번으로 바뀐다(기록 ${G.teams[t].seasons[G.season].seed})`);
      }
    }));
    check(new Set(Object.values(first)).size === Object.keys(first).length, `${tag} ${c} 시드가 겹친다 ${JSON.stringify(first)}`);
  }
}
function run(Y, n, prog) {
  const row = D.seasons[Y].teams[Y % D.seasons[Y].teams.length];
  const G = L.create({ startYear: Y, userAbbr: row[0], managerName: '점검', prog });
  Season.setupSeason(G, true); Season.welcome(G);
  for (let k = 0; k < n; k++) {
    const y = G.season, tag = `[${y}]`;
    checkSchedule(G);
    let guard = 0, preTeams = G.teams.length;
    const seen = {};
    while (G.season === y && guard++ < 1500) {
      if (G.fired) { G.fired = null; G.board.conf = 50; }
      if (G.phase === 'draft') {
        if (G.playoffs) checkSeeds(G, tag);
        const orders = G.draft.order.map(id => G.picks.find(p => p.id === id));
        const lost = (D.now.forfeit && Y === D.now.season) ? Object.values(D.now.forfeit).filter(l => l.includes(y)).length : 0;
        const bonus = orders.filter(p => p.bonus).length;
        check(orders.length - bonus === G.teams.length * 2 - lost, `${tag} 드래프트 지명 수 ${orders.length - bonus} (팀 ${G.teams.length})`);
        for (const rd of [1, 2]) { const s = orders.filter(p => p.round === rd && !p.bonus).map(p => p.slot).sort((a, b) => a - b); check(new Set(s).size === s.length, `${tag} ${rd}라운드 순번이 겹친다 ${s}`); }
        Season.autoDraftAll(G); continue;
      }
      if (G.phase === 'resign') { Season.endResign(G); continue; }
      const r = Season.day(G);
      if (r === 'roster') AI.trimRoster(G, G.userTid, 15);
      if (G.phase === 'playoffs' || G.phase === 'draft') seen.last = seen.last && G.phase === 'draft' ? seen.last : G.date;
    }
    check(G.season === y + 1, `${tag} 시즌이 끝나지 않는다 (${G.phase} ${G.date})`);
    const h = G.history[y];
    check(h && h.champ !== undefined, `${tag} 우승 팀이 없다`);
    check(h.allStar && ['E', 'W'].every(c => h.allStar[c].start.length === 5 && h.allStar[c].bench.length >= 7) && h.allStar.score, `${tag} 올스타 ${JSON.stringify(h.allStar)}`);
    if (y >= 2024) check(h.cup && h.cup.champ !== undefined, `${tag} NBA컵 우승 팀이 없다`);
    check(seen.last <= `${y}-06-24`, `${tag} 결승이 너무 늦게 끝난다 ${seen.last}`);
    const real = D.seasons[y + 1] && D.seasons[y + 1].teams.length;
    if (real) check(G.teams.length === real, `${tag} 다음 시즌 팀 수 ${G.teams.length} ≠ 실제 ${real}`);
    if (G.teams.length > preTeams) console.log(`  ${y + 1} 새 구단: ${G.teams.slice(preTeams).map(t => `${t.ko}(${t.conf}/${t.div}, ${L.roster(G, t.tid).length}명, 전력 ${L.strength(G, t.tid).toFixed(1)})`).join(', ')}`);
    for (const t of G.teams) { const m = L.roster(G, t.tid).length; if (t.tid !== G.userTid) check(m >= 13 && m <= 15, `${tag} ${t.abbr} 로스터 ${m}명`); }
    for (const t of G.teams) for (let s = G.season; s < G.season + 4; s++) for (const rd of [1, 2]) {
      const c = G.picks.filter(p => p.orig === t.tid && p.season === s && p.round === rd).length;
      const lost = rd === 1 && Y === D.now.season && D.now.forfeit[t.abbr] && D.now.forfeit[t.abbr].includes(s);
      check(c === (lost ? 0 : 1), `${tag} ${t.abbr} ${s} ${rd}라운드 지명권 ${c}장`);
    }
    check(!G.picks.some(p => p.used), `${tag} 쓴 지명권이 남아 있다`);
    const asN = Object.values(G.players).filter(p => p.awards.some(a => a.s === y && a.k === 'AS')).length;
    check(asN >= 24 && asN <= 34, `${tag} 올스타 ${asN}명`);
    const u = h.user;
    console.log(`${tag} 우승 ${h.champName} ${h.score} / 우리 ${u.w}-${u.l} / 결승 끝 ${seen.last}${h.cup ? ` / 컵 ${h.cup.name}` : ''} / 1순위 ${G.teams[G.lotHist[y][0]].abbr} / 팀 ${G.teams.length}`);
  }
}
const args = process.argv.slice(2);
for (const a of (args.length ? args : ['2004:1'])) { const [y, n, prog] = a.split(':'); run(+y, +(n || 1), prog || 'real'); }
console.log(bad.length ? `문제 ${bad.length}건` : '문제 없음');
process.exit(bad.length ? 1 : 0);
