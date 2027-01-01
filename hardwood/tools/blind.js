// AI가 실제 잠재력을 보지 않는지 점검: node tools/blind.js
// 모든 선수의 잠재력(p.pa)을 바꿔치기해도 AI의 값·계약·지명·예상이 그대로여야 하고, 내 코치의 셈은 달라져야 한다
const { HM } = require('./load.js'), { L, P, AI, Season, Rank, U } = HM; let bad = 0;
for (const [y, prog] of [[2027, 'random'], [2004, 'real'], [1985, 'real']]) for (const mode of ['normal', 'rank']) {
  const mk = () => { const G = L.create({ startYear: y, userAbbr: 'BOS', managerName: '감독', prog, roster: 'latest' }); Season.setupSeason(G, true); if (mode === 'rank') Rank.start(G, { nick: '나' }); return G; };
  const G = mk(), ps = Object.values(G.players), ai = G.teams.filter(t => t.tid !== G.userTid);
  const look = H => { const out = {}, put = (k, v) => { out[k] = (out[k] || '') + '|' + (+v).toFixed(4); };
    for (const p of Object.values(H.players)) {
      for (const t of ai) { if (p.tid >= 0) { put('value', AI.value(H, p, t.tid, { raw: true })); put('give', AI.giveValue(H, p, t.tid)); } else if (p.prospect) put('draft', AI.draftScore(H, p, t.tid)); }
      if (p.tid >= 0) { put('몸값', HM.Fin.marketValue(p, AI.capYear(H), P.age(p, H.season))); if (H.mode === 'rank') { put('fair', Rank.fair(H, p)); put('앞날', Rank.fairNext(H, p)); put('다음 능력', Rank.nextOvr(H, p)); } }
      if (p.prospect) put('내 스카우트', AI.draftScore(H, p, H.userTid));
    }
    for (const p of L.roster(H, H.userTid)) put('내 코치', AI.value(H, p, H.userTid, { see: true })); return out; };
  const a = look(G), H = JSON.parse(JSON.stringify(G)); for (const p of Object.values(H.players)) p.pa = Math.min(99, p.ovr + U.hrand(p.pid + 'x') * 30);
  const b = look(H);
  for (const k in a) { const same = a[k] === b[k], mine = k.startsWith('내 '); if (same === mine) { bad++; console.log('실패', y, mode, k, mine ? '잠재력을 못 본다' : '잠재력이 샌다'); } }
  console.log(y, prog, mode, '선수', ps.length, '확인', Object.keys(a).join(', '));
}
console.log(bad ? `실패 ${bad}` : '통과: AI는 잠재력을 보지 않고, 내 스카우트와 코치만 본다'); process.exitCode = bad ? 1 : 0;
