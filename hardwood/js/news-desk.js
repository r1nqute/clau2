// 뉴스 편집국: 이적·부상·플레이오프·드래프트·시상·은퇴 기사와 매주 나오는 기획 기사
(function () {
  const HM = globalThis.HM = globalThis.HM || {}, Press = HM.Press;
  const { U, L, P, F, AI, Sim, R, J, S, D, nm, nk, city, sn, pk, dd, conf, pos, wl, wp, gpOf, off, reb, line, avg, who, dur, list, boss, mgr, bossOf, form, ends, nth, powRank, rankOf, career, honors, big, titles, box, age, add, flush, queue } = HM.PressParts;
  const clamp = U.clamp;
  const POSN = p => R.POS_KO[p.pos];
  const star = p => p.ovr >= 88 ? '리그를 대표하는 스타' : p.ovr >= 84 ? '올스타급 선수' : p.ovr >= 80 ? '주전급 핵심 선수' : p.ovr >= 76 ? '믿을 만한 주전감' : '전력에 보탬이 될 선수';
  const ros = (G, t) => L.roster(G, t).slice().sort((a, b) => b.ovr - a.ovr);
  const yrsOf = (G, p) => p.contract ? p.contract.exp - AI.capYear(G) + 1 : 0;

  // =====================================================================
  // 이적: 트레이드 · 계약 · 이적설
  // =====================================================================
  const pick_ = (G, id) => { const k = G.picks.find(x => x.id === id); return k ? { k, txt: `${k.season} ${k.round}라운드 지명권` } : { k: null, txt: '지명권' }; };
  // 거래에서 t가 받는 것
  function got(G, o, t) { const A = t === o.a; return { ps: (A ? o.bp : o.ap).map(id => G.players[id]).sort((a, b) => b.ovr - a.ovr), ks: (A ? o.bk : o.ak), cash: (A ? o.bc : o.ac) || 0 }; }
  const goods = (G, x) => { const a = x.ps.map(p => p.name); const n1 = x.ks.map(id => pick_(G, id)), f = n1.filter(z => z.k && z.k.round === 1).length, s = n1.length - f; if (f) a.push(f > 1 ? `1라운드 지명권 ${f}장` : n1.find(z => z.k && z.k.round === 1).txt); if (s) a.push(s > 1 ? `2라운드 지명권 ${s}장` : n1.find(z => !z.k || z.k.round !== 1).txt); if (x.cash) a.push(`현금 ${U.money(x.cash)}`); return a.length ? a.join(', ') : '양도 권리'; };
  const GRADE = r => r > 0.2 ? 'A' : r > 0.08 ? 'A-' : r > -0.05 ? 'B+' : r > -0.16 ? 'B' : r > -0.3 ? 'C+' : 'C';
  const WANT = { contend: '우승을 노리고 던진 승부수다', mid: '순위 싸움에 힘을 보태려는 움직임이다', rebuild: '다음 시대를 이끌 얼굴을 찾은 셈이다' };
  function trade(G, o, r, mine) {
    const ga = got(G, o, o.a), gb = got(G, o, o.b), all = ga.ps.concat(gb.ps).sort((a, b) => b.ovr - a.ovr), top = all[0]; if (!top) return;
    const dst = ga.ps.includes(top) ? o.a : o.b, src = dst === o.a ? o.b : o.a, gd = dst === o.a ? ga : gb, gs = dst === o.a ? gb : ga, me = o.a === G.userTid || o.b === G.userTid;
    const n1 = gs.ks.filter(id => { const k = pick_(G, id).k; return k && k.round === 1; }).length, q = gs.ps[0];
    let w = top.ovr >= 90 ? 92 : top.ovr >= 86 ? 84 : top.ovr >= 82 ? 72 : top.ovr >= 79 ? 60 : top.ovr >= 76 ? 48 : 34; if (n1 >= 2) w += 6; if (q && q.ovr >= 82) w += 6;
    if (me) w = Math.max(w, 52); if (w < 46) return;
    const f = box(G).f, sd = `${G.date}|${top.pid}|`, Pn = sn(top), T = nk(G, dst), O = nk(G, src), rum = f.rum && f.rum[top.pid], old = rum && U.dayDiff(rum.d, G.date) <= 70 && rum.to.includes(dst) ? rum : null;
    const h = q && q.ovr >= 79 && top.ovr - q.ovr <= 5 ? pk(sd, [`${Pn}↔${sn(q)} 맞트레이드 성사`, `초대형 맞교환…${Pn} ${T}로, ${sn(q)} ${O}로`.replace('초대형 ', top.ovr >= 86 ? '초대형 ' : '')])
      : top.ovr >= 86 ? pk(sd, [`초대형 트레이드! ${Pn}, ${T}행`, `${Pn}, ${O} 떠난다…행선지는 ${T}`, `판이 흔들린다…${T}, ${Pn} 전격 영입`])
        : n1 >= 2 ? `${T}, 1라운드 지명권 ${n1}장 내주고 ${J(Pn, '을/를')} 잡았다`
          : pk(sd, [`${Pn}, ${O} 떠나 ${T}로`, `${T}, ${Pn} 영입…전력 보강`, `${T} 움직였다…${Pn} 트레이드로 합류`, `${O}-${T} 트레이드 합의…${Pn} 이동`]);
    const b = [], fm = form(G, top), cy = AI.capYear(G), yr = yrsOf(G, top);
    b.push(`${pk(sd + 'c', ['거래의 중심은', '가장 큰 이름은', '이번 거래의 얼굴은'])} ${J(who(G, top), '이다/다')}. ${fm ? `${J(fm, '을/를')} 기록한 ${J(star(top), '이다/다')}. ` : ''}${top.contract ? `연봉은 ${U.money(F.salAt(top.contract, cy) || top.contract.amt)}이고, 계약은 ${yr > 1 ? `${U.seasonLabel(top.contract.exp)} 시즌까지 ${yr}년 남았다` : '이번 시즌으로 끝난다'}.` : ''}`);
    if (old) b.push(`하드우드 뉴스가 ${dd(old.d)} 전한 영입설이 현실이 됐다.`);
    const sA = G.teams[dst].strategy, sB = G.teams[src].strategy, rd = rankOf(G, dst), rs = rankOf(G, src), on = gpOf(G, dst) >= 10 && !off(G), by = bossOf(G, dst);
    b.push(`${by}${on ? `${J(T, '은/는')} ${wl(G, dst)}로 ${pos(G, dst)}에 있다. ` : `${J(T, '으로/로')}서는 `}${top.ovr >= 79 ? WANT[sA] || WANT.mid : ros(G, dst).indexOf(top) < 5 ? '주전 한 자리를 채우려는 선택이다' : '벤치를 두껍게 하려는 선택이다'}. 거래 뒤 전력은 리그 ${rd}위로 평가된다.`);
    const young = gs.ps.filter(p => P.age(p, G.season) <= 24)[0];
    b.push(`${J(O, '은/는')} ${n1 ? `1라운드 지명권 ${n1 > 1 ? `${n1}장을` : '을'} 챙겼다`.replace('지명권 을', '지명권을') : young ? `${P.age(young, G.season)}세 ${J(young.name, '을/를')} 얻었다` : gs.ps.length ? `${J(gs.ps[0].name, '을/를')} 받아 로스터를 다시 짠다` : '연봉 부담을 덜었다'}. ${sB === 'rebuild' ? '다음 시대를 준비하는 구단의 방향이 뚜렷해졌다' : sB === 'contend' ? '우승권을 지키면서 약점을 메우겠다는 계산이다' : '균형을 다시 맞추려는 선택으로 보인다'}. 전력은 리그 ${rs}위다.`);
    // 평가: 값어치를 리그 눈으로 비교한다
    const val = x => U.sum(x.ps.map(p => Math.max(0, HM.Rank.fair(G, p)))) + U.sum(x.ks.map(id => { const k = pick_(G, id).k; return k ? HM.Rank.fairPick(G, k) : 0.2; })) + x.cash / 40000, va = val(ga), vb = val(gb), m = Math.max(1.5, (va + vb) / 2), g1 = GRADE((va - vb) / m), g2 = GRADE((vb - va) / m);
    const W = g1 === g2 ? null : va > vb ? o.a : o.b, tb = { t: '하드우드 뉴스의 평가', h: ['구단', '받은 것', '평가'], r: [['@t:' + o.a, goods(G, ga), g1], ['@t:' + o.b, goods(G, gb), g2]] };
    b.push(W === null ? '양쪽 모두 원하는 것을 얻은 거래로 평가한다.' : pk(sd + 'g', [`첫 평가는 ${nk(G, W)} 쪽에 조금 더 후하다. 물론 답은 코트가 내놓는다.`, `계산기를 두드려 보면 ${J(nk(G, W), '이/가')} 조금 앞선다.`, `당장의 저울은 ${nk(G, W)} 쪽으로 살짝 기운다.`, `값어치만 놓고 보면 ${nk(G, W)}에 유리한 거래다.`]));
    add(G, { c: 'move', k: mine ? 'tradeMe' : 'trade', w, h, s: `${J(nm(G, src), '과/와')} ${J(nm(G, dst), '이/가')} 트레이드에 합의했다. ${J(T, '은/는')} ${J(goods(G, gd), '을/를')} 받고, ${J(O, '은/는')} ${J(goods(G, gs), '을/를')} 받는다.`, b, p: [top, q, ...all.slice(1, 4)], t: [dst, src], tb, z: { t: 'swap', a: src, b: dst }, e: 'trade' });
  }
  Press.trade = (G, o, r) => trade(G, o, r, false);
  Press.tradeMe = (G, o) => trade(G, o, null, true);

  Press.sign = (G, s) => {
    const p = s.p, t = s.t.tid, me = t === G.userTid, f = box(G).f, fa = G.phase === 'fa' || G.phase === 'preseason'; if (!p.contract) return;
    let w = p.ovr >= 90 ? 90 : p.ovr >= 86 ? 82 : p.ovr >= 82 ? 70 : p.ovr >= 79 ? 58 : p.ovr >= 77 ? 48 : 0; if (me && p.ovr >= 70) w = Math.max(w, 42 + (p.ovr - 70) * 1.4);
    const q = f.sg && f.sg[0] === G.date ? f.sg : f.sg = [G.date, 0]; if (w < 46 && !me || !w) return; if (!me && w < 74) { if (q[1] >= 3) return; q[1]++; }
    const cy = AI.capYear(G), yr = yrsOf(G, p), total = F.totalOf(p.contract, cy), T = nk(G, t), Pn = sn(p), sd = `${G.date}|${p.pid}s`, back = s.stay || p.lastTid === t, i = ros(G, t).indexOf(p), fm = form(G, p), same = ros(G, t).filter(x => x.pos === p.pos && x.ovr > p.ovr).length;
    const h = back ? pk(sd, [`${Pn}, ${T}에 남는다…${yr}년 ${U.money(total)}`, `${T}, ${Pn} 붙잡았다`]) : p.ovr >= 86 ? pk(sd, [`최대어 ${Pn}의 선택은 ${T}`, `${Pn}, ${T}행…${yr}년 ${U.money(total)}`]) : pk(sd, [`${Pn}, ${T}와 ${yr}년 계약`.replace(`${T}와`, J(T, '과/와')), `${T}, FA ${Pn} 영입`, `${Pn}, ${T} 유니폼 입는다`]);
    const b = [`${fm ? `${J(Pn, '은/는')} ${J(fm, '을/를')} 기록했다. ` : ''}${p.lastTid >= 0 && !back && G.teams[p.lastTid] ? `직전 소속팀은 ${J(nm(G, p.lastTid), '이다/다')}. ` : ''}${J(star(p), '으로/로')} 꼽힌다.`];
    b.push(`${bossOf(G, t)}${T}에서 ${nth(i + 1)} 능력이 높은 선수다. ${same === 0 ? `${POSN(p)} 자리의 주전을 맡을 것으로 보인다.` : same === 1 ? `${POSN(p)} 자리에서 뒤를 받치거나 함께 뛸 전망이다.` : '벤치에서 출발해 기회를 노릴 것으로 보인다.'} 계약 뒤 팀 연봉은 ${U.money(F.payroll(G, t, cy))}, 전력은 리그 ${rankOf(G, t)}위다.`);
    if (s.out) b.push(`자리를 만들기 위해 ${J(s.out.name, '은/는')} 팀을 떠난다.`);
    add(G, { c: 'move', k: 'sign', w, h, s: s.stay ? `${J(who(G, p), '이/가')} ${J(nm(G, t), '과/와')} 재계약했다. ${yr > 1 ? `기간은 ${yr}년, 총액은 ${J(U.money(total), '이다/다')}.` : `${U.money(F.salAt(p.contract, cy) || p.contract.amt)}에 한 시즌을 더 뛴다.`}` : `${fa ? '자유계약 선수 ' : ''}${J(who(G, p), '이/가')} ${J(nm(G, t), '과/와')} 계약했다. ${yr > 1 ? `기간은 ${yr}년, 총액은 ${J(U.money(total), '이다/다')}.` : `${U.money(F.salAt(p.contract, cy) || p.contract.amt)}에 한 시즌을 뛴다.`}`, b, p: [p, s.out], t: [t, back ? -1 : p.lastTid ?? -1], z: { t: 'num', v: U.money(total), u: `${yr}년 계약`, tid: t }, e: 'sign' });
  };
  // 우리 구단이 받은 실제 제안은 이적설로 새어 나간다
  Press.offer = (G, o) => {
    const w1 = o.bp.map(id => G.players[id]).sort((a, b) => b.ovr - a.ovr)[0]; if (!w1 || w1.ovr < 73) return;
    const A = nk(G, o.a), me = nk(G, o.b), g1 = o.ap.map(id => G.players[id]).sort((a, b) => b.ovr - a.ovr)[0];
    add(G, { c: 'move', k: 'rumor', w: 44 + (w1.ovr - 73) * 1.5, h: pk(G.date + w1.pid, [`[이적설] ${A}, ${sn(w1)} 영입 타진`, `[이적설] ${sn(w1)} 노리는 ${A}…${me}의 선택은`]), s: `${J(nm(G, o.a), '이/가')} ${nm(G, o.b)}에 ${w1.name} 트레이드를 제안한 것으로 알려졌다.`,
      b: [`${J(A, '은/는')} ${g1 ? `${J(g1.name, '을/를')} 포함한 조건을 건넸다` : '지명권을 앞세운 조건을 건넸다'}. ${gpOf(G, o.a) >= 10 ? `${wl(G, o.a)}로 ${pos(G, o.a)}에 있는 ${J(A, '은/는')} ${POSN(w1)} 보강을 급한 일로 꼽아 왔다.` : ''}`, `${form(G, w1) ? `${J(sn(w1), '은/는')} ${J(form(G, w1), '을/를')} ${ends(form(G, w1))}. ` : ''}칼자루는 ${me} 쪽이 쥐고 있다. 답은 일주일 안에 나올 것으로 보인다.`], p: [w1, g1], t: [o.b, o.a], z: { t: 'swap', a: o.b, b: o.a, q: 1 }, e: 'rumor' });
  };
  // 시장에 도는 이야기: 팔 만한 팀의 스타와 살 만한 팀
  function rumor(G) {
    const f = box(G).f; f.rum = f.rum || {};
    const sell = G.teams.filter(t => t.tid !== G.userTid && !(t.since > G.season) && (t.strategy === 'rebuild' || wp(G, t.tid) <= 0.36)), c = [];
    for (const t of sell) for (const p of L.roster(G, t.tid)) if (p.ovr >= 79 && P.age(p, G.season) >= 25 && !(p.injury && p.injury.days > 40) && !(f.rum[p.pid] && U.dayDiff(f.rum[p.pid].d, G.date) < 45)) c.push(p);
    if (!c.length) return; c.sort((a, b) => b.ovr - a.ovr);
    const p = c[Math.floor(Math.random() * Math.min(4, c.length))], buy = G.teams.filter(t => t.tid !== p.tid && t.tid !== G.userTid && wp(G, t.tid) >= 0.52).map(t => ({ t: t.tid, n: Math.max(0, ...L.roster(G, t.tid).filter(x => x.pos === p.pos).map(x => x.ovr)) })).filter(x => x.n < p.ovr).sort((a, b) => a.n - b.n).slice(0, 2).map(x => x.t); if (!buy.length) return;
    f.rum[p.pid] = { d: G.date, to: buy }; const T = nk(G, p.tid), Pn = sn(p), sd = G.date + p.pid, left = U.dayDiff(G.date, G.cal.deadline);
    add(G, { c: 'move', k: 'rumor', w: 46 + (p.ovr - 79) * 2.2 + (left <= 14 ? 6 : 0), h: pk(sd, [`[이적설] ${Pn} 시장에 나오나…${buy.map(t => nk(G, t)).join('·')} 관심`, `[이적설] ${buy.map(t => nk(G, t)).join('·')}, ${Pn} 주시`, `[이적설] 흔들리는 ${T}…${Pn} 거취에 눈길`]), s: `${nm(G, p.tid)}의 ${J(p.name, '을/를')} 둘러싼 이야기가 이적시장에서 커지고 있다.`,
      b: [`${J(T, '은/는')} ${wl(G, p.tid)}로 ${pos(G, p.tid)}까지 처졌다. 지명권과 젊은 선수를 모으는 쪽으로 방향을 튼다면 ${J(Pn, '은/는')} 가장 값나가는 카드다.`, `${J(list(buy.map(t => nm(G, t)), '과/와'), '이/가')} 관심 구단으로 꼽힌다. ${buy.length > 1 ? '두 팀 모두' : '이 팀은'} ${POSN(p)} 자리가 약점으로 지적돼 왔다.`, `${form(G, p) ? `${J(Pn, '은/는')} ${J(form(G, p), '을/를')} ${ends(form(G, p))}. ` : ''}${left > 0 ? `트레이드 마감까지는 ${left}일 남았다.` : ''}`], p: [p], t: [p.tid, ...buy], z: { t: 'swap', a: p.tid, b: buy[0], q: 1 }, e: 'rumor' });
  }

  // =====================================================================
  // 부상과 복귀
  // =====================================================================
  const PART = { '전방십자인대 파열': '무릎', '아킬레스건 파열': '아킬레스건', '슬개건 파열': '무릎' };
  Press.hurt = (G, p, days) => {
    const t = p.tid, me = t === G.userTid, rk = ros(G, t).indexOf(p) + 1, f = box(G).f; let w = 0;
    if (p.ovr >= 80 && days >= 7) w = 38 + (p.ovr - 80) * 2.2 + Math.min(28, days / 4);
    if (me && rk <= 8 && days >= 7) w = Math.max(w, 40 + Math.min(20, days / 5) + Math.max(0, 5 - rk) * 2);
    if (w < 44 || !p.injury) return;
    (f.out = f.out || {})[p.pid] = G.date;
    const inj = p.injury.type, back = U.addDays(G.date, days), gone = back > U.addDays(G.cal.end, 65), late = !gone && back > G.cal.end, T = nk(G, t), Pn = sn(p), sd = G.date + p.pid, len = dur(days);
    const h = gone ? pk(sd, [`${Pn} ${PART[inj] || inj} 쓰러졌다…사실상 시즌 아웃`.replace('쓰러졌다', '다쳤다'), `${T} 날벼락…${Pn} 시즌 마감`]) : late ? `${Pn} ${inj}…정규시즌 안 복귀 어렵다` : pk(sd, [`${T} 비상…${Pn} ${len} 결장`, `${Pn} ${inj}, ${len} 쉰다`, `${Pn} 이탈…${T} 어쩌나`]);
    const sub = ros(G, t).filter(x => x !== p && !(x.injury && x.injury.days > 0) && (x.pos === p.pos || Math.abs(R.POS.indexOf(x.pos) - R.POS.indexOf(p.pos)) === 1)).sort((a, b) => (b.pos === p.pos) * 3 + b.ovr - (a.pos === p.pos) * 3 - a.ovr)[0];
    const miss = G.schedule.filter(g => !g.played && g.date >= G.date && g.date < back && (g.h === t || g.a === t) && g.type !== 'cup').length, fm = form(G, p);
    add(G, { c: 'injury', k: 'hurt', w, h, s: `${nm(G, t)}의 ${J(who(G, p), '이/가')} ${J(inj, '으로/로')} ${gone ? '이번 시즌을 마감한다' : `약 ${len} 동안 자리를 비운다`}.`, b: [
      `${fm ? `${J(Pn, '은/는')} ${J(fm, '을/를')} ${/^이번/.test(fm) ? '기록하고 있었다' : '기록했다'}. ` : ''}팀에서 ${nth(rk)} 능력이 높은 선수다.`,
      `${sub ? `빈자리는 ${J(sub.name, '이/가')} 메울 것으로 보인다. ` : ''}${!gone && miss ? `복귀 예정일은 ${dd(back)}이고, 그때까지 팀은 정규시즌 ${miss}경기를 치른다.` : ''}`,
      gpOf(G, t) >= 8 ? `${bossOf(G, t)}${J(T, '은/는')} ${wl(G, t)}로 ${pos(G, t)}에 있다. ${G.teams[t].strategy === 'contend' ? '우승을 바라보던 팀에는 뼈아픈 소식이다.' : wp(G, t) >= 0.5 ? '순위 싸움에도 영향이 불가피하다.' : '갈 길 바쁜 팀에 악재가 겹쳤다.'}` : ''], p: [p, sub], t: [t], z: { t: 'num', v: gone ? '시즌 아웃' : len, u: inj, tid: t, ic: 'medic' }, e: 'inj' });
  };
  Press.back = (G, p) => {
    const f = box(G).f, d = f.out && f.out[p.pid]; if (!d) return; delete f.out[p.pid]; if (p.tid < 0 || !['regular', 'playin', 'playoffs'].includes(G.phase)) return;
    const n = U.dayDiff(d, G.date); if (n < 14 && p.tid !== G.userTid) return; const T = nk(G, p.tid), fm = form(G, p);
    add(G, { c: 'injury', k: 'back', w: 36 + Math.max(0, p.ovr - 78) * 1.7 + Math.min(10, n / 12), h: pk(G.date + p.pid, [`${Pn_(p)} 돌아왔다…${T} 천군만마`, `기다림 끝…${Pn_(p)} ${dur(n)} 만에 복귀`, `${Pn_(p)}, ${dur(n)} 만에 다시 코트로`, `${T} 숨통 트인다…${Pn_(p)} 복귀`, `${Pn_(p)} 복귀 신고…달라질 ${T}`]), s: `${nm(G, p.tid)}의 ${J(p.name, '이/가')} 부상을 털고 돌아왔다. ${dd(d)} 다친 뒤 ${dur(n)} 만이다.`, b: [fm ? `${J(Pn_(p), '은/는')} ${J(fm, '을/를')} ${ends(fm)}.` : '', `${J(T, '은/는')} ${wl(G, p.tid)}로 ${pos(G, p.tid)}에 있다. 핵심 선수가 돌아오면서 선수 운용에도 숨통이 트였다.`], p: [p], t: [p.tid], z: { t: 'num', v: '복귀', u: Pn_(p), tid: p.tid, ic: 'bolt' }, e: 'back' });
  };
  const Pn_ = p => sn(p);

  // =====================================================================
  // 플레이오프
  // =====================================================================
  // 전력 차로 본 시리즈 승률(홈 이점 포함 경기 승률 → 먼저 need승)
  function serOdds(G, a, b, need) { const d = HM.Rank.power(G, a) - HM.Rank.power(G, b), q = U.sigmoid((d + 0.4) / 6.6); let p = 0; const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }; for (let l = 0; l < need; l++) p += C(need - 1 + l, l) * Math.pow(q, need) * Math.pow(1 - q, l); return p; }
  const serAvg = (G, s, tid) => { const m = {}; for (const gid of s.games) { const g = G.games[gid]; if (!g) continue; const sd = g.res.teams.find(t => t.tid === tid); if (sd) for (const x of sd.players) if (x.min) { const o = m[x.pid] = m[x.pid] || { gp: 0, pts: 0, orb: 0, drb: 0, ast: 0 }; o.gp++; for (const k of ['pts', 'orb', 'drb', 'ast']) o[k] += x[k]; } } return Object.entries(m).filter(([, o]) => o.gp * 2 > s.games.length).sort((a, b) => (b[1].pts + reb(b[1]) * 0.6 + b[1].ast * 0.9) / b[1].gp - (a[1].pts + reb(a[1]) * 0.6 + a[1].ast * 0.9) / a[1].gp).map(([id, o]) => ({ p: G.players[id], o })); };
  Press.playoffs = (G, k, x) => {
    const y = G.season, me = G.userTid;
    if (k === 'in') {
      const r = G.playoffs.rounds[0], tops = ['E', 'W'].map(c => S().playoffTeams(G)[c][0]), fav = x.in.slice().sort((a, b) => HM.Rank.power(G, b) - HM.Rank.power(G, a)), inn = x.in.includes(me);
      const odd = r.map(s => ({ s, p: serOdds(G, s.h, s.a, s.need) })), tight = odd.slice().sort((a, b) => Math.abs(a.p - 0.5) - Math.abs(b.p - 0.5))[0];
      return add(G, { c: 'post', k: 'poIn', w: 74, h: pk(y + 'in', [`${U.seasonLabel(y)} 플레이오프 대진 확정…1번 시드 ${J(nk(G, tops[0]), '과/와')} ${nk(G, tops[1])}`, `봄의 잔치가 시작된다…플레이오프 대진표 나왔다`]), s: `${U.seasonLabel(y)} 플레이오프 대진이 정해졌다. 동부 1번 시드는 ${nm(G, tops[0])}, 서부 1번 시드는 ${J(nm(G, tops[1]), '이다/다')}.`, b: [
        `하드우드 뉴스 전력 지수가 꼽은 우승 후보는 ${J(list(fav.slice(0, 3).map(t => nm(G, t))), '이다/다')}.`, `첫 라운드에서 가장 팽팽한 대진은 ${nk(G, tight.s.h)}-${nk(G, tight.s.a)}전이다. ${J(nk(G, tight.p >= 0.5 ? tight.s.h : tight.s.a), '이/가')} 올라갈 확률은 ${Math.round(Math.max(tight.p, 1 - tight.p) * 100)}%로 계산됐다.`, inn ? `${J(nm(G, me), '은/는')} ${L.rec(G, me).seed}번 시드로 무대에 선다.` : `${J(nm(G, me), '은/는')} 이번 봄에 쉬어 간다.`],
        t: [...tops, inn ? me : -1], tb: { t: '1라운드 예상', h: ['상위 시드', '하위 시드', '상위 시드가 올라갈 확률'], r: odd.map(o => ['@t:' + o.s.h, '@t:' + o.s.a, `${Math.round(o.p * 100)}%`]) }, z: { t: 'vs', a: tops[0], b: tops[1], x: '플레이오프' }, e: 'preview' });
    }
    if (k === 'ser') {
      const s = G.playoffs.rounds[x.r].find(z => (z.h === x.w && z.a === x.l) || (z.h === x.l && z.a === x.w)), [a, b] = x.s.split('-').map(Number), W = nk(G, x.w), X = nk(G, x.l), sw = s.h === x.w ? s.hs : s.as, sx = s.h === x.w ? s.as : s.hs, up = sw - sx, sweep = b === 0, full = b === s.need - 1, next = ['컨퍼런스 준결승', '컨퍼런스 결승', 'NBA 파이널'][x.r], sd = `${y}${x.w}${x.r}`, me_ = [x.w, x.l].includes(me);
      const q = queue(); if (q) for (const e of q.L) if (e.g.type === 'po' && e.W === x.w && e.X === x.l) e.ser = 1;
      const aw = serAvg(G, s, x.w), ax = serAvg(G, s, x.l), h = x.r === 2 ? pk(sd, [`${W}, 파이널 간다…${X} 꺾고 ${conf(s.conf)} 정상`, `${conf(s.conf)} 챔피언은 ${W}…${a}승 ${b}패로 파이널 진출`]) : up >= 4 ? pk(sd, [`이변! ${sw}번 시드 ${W}, ${sx}번 시드 ${X} 무너뜨렸다`, `${X} 탈락 충격…${W} ${next} 진출`]) : sweep ? pk(sd, [`${W} 전승으로 ${next}…${X} 압도`, `빗자루 꺼냈다…${W}, ${X}에 ${a}전 전승`]) : full ? `끝장 승부 끝에 웃었다…${W}, ${X} 꺾고 ${next}` : pk(sd, [`${W}, ${X} 제압…${next} 진출`, `${W} ${a}승 ${b}패로 ${next} 안착`]);
      const T = z => `${J(z.p.name, '은/는')} 시리즈 ${z.o.gp}경기에서 ${avg(z.o)}`;
      return add(G, { c: 'post', k: 'poSer', w: 58 + x.r * 8 + (up >= 4 ? 8 + up : 0) + (full ? 4 : 0), h, s: `${J(nm(G, x.w), '이/가')} ${J(nm(G, x.l), '을/를')} ${a}승 ${b}패로 꺾고 ${next}에 올랐다.`, b: [aw[0] ? `${J(T(aw[0]), '을/를')} 올리며 시리즈를 이끌었다.${aw[1] ? ` ${J(aw[1].p.name, '도/도')} ${J(avg(aw[1].o), '으로/로')} 힘을 보탰다.` : ''}` : '', ax[0] ? `${X}에서는 ${J(ax[0].p.name, '이/가')} ${J(avg(ax[0].o), '을/를')} 남겼지만 시즌은 여기까지였다.` : '', me_ ? x.w === me ? `${bossOf(G, me)}${J(W, '은/는')} ${next}에서 다음 상대를 기다린다.` : `${bossOf(G, me)}${J(X, '은/는')} ${wl(G, me)}의 정규시즌과 이번 봄을 돌아보며 여름을 준비한다.` : `${J(W, '은/는')} ${next}에서 다음 상대를 만난다.`],
        p: [aw[0] && aw[0].p, aw[1] && aw[1].p, ax[0] && ax[0].p], t: [x.w, x.l], z: { t: 'score', a: x.w, b: x.l, x: a, y: b, n: '시리즈' }, e: up >= 4 ? 'upset' : x.l === me ? 'lose' : 'win' });
    }
    if (k === 'champ') {
      const q = queue(); if (q) for (const e of q.L) if (e.po === 3) e.ser = 1;
      const fin = G.playoffs.rounds[3][0], aw = serAvg(G, fin, x.w), M = x.fmvp && G.players[x.fmvp], m = M && aw.find(z => z.p === M), ys = titles(G, x.w), past = ys.filter(v => v !== y), W = nk(G, x.w), seas = U.seasonLabel(y), n = past.length + 1, [a, b] = x.s.split('-').map(Number);
      let pw = 0, pl = 0; for (const r of G.playoffs.rounds) for (const s of r) { if (s.h === x.w) { pw += s.w[0]; pl += s.w[1]; } else if (s.a === x.w) { pw += s.w[1]; pl += s.w[0]; } }
      const rep = past[0] === y - 1, mine = x.w === me, by = mgr(G, x.w);
      return add(G, { c: 'post', k: 'champ', w: 100, h: pk(y + 'ch', [`${W}, ${seas} NBA 챔피언!`, `정상에 섰다…${W} ${n > 1 ? `통산 ${n}번째 우승` : '첫 우승'}`, rep ? `왕조의 시작인가…${W} 2년 연속 우승` : `${W}의 시즌이었다…파이널 ${a}승 ${b}패로 우승`]), s: `${J(nm(G, x.w), '이/가')} 파이널에서 ${J(nm(G, x.l), '을/를')} ${a}승 ${b}패로 꺾고 ${seas} 시즌 챔피언이 됐다.`, b: [
        m ? `파이널 MVP는 ${M.name}다. ${J(avg(m.o), '을/를')} 기록하며 마지막까지 팀을 끌고 갔다.` : '', `정규시즌 ${wl(G, x.w)}, 플레이오프 ${pw}승 ${pl}패. ${rep ? '지난 시즌에 이어 다시 정상에 섰다.' : past.length ? `${past[0]}년 뒤 ${y - past[0]}년 만의 우승이다.` : '구단 역사에서 처음 오른 정상이다.'}`,
        aw.length > 2 ? `${J(list(aw.filter(z => z.p !== M).slice(0, 2).map(z => z.p.name)), '도/도')} 빼놓을 수 없는 주역이다.` : '', mine ? `${by || '감독'}의 이름도 구단 역사에 남게 됐다.` : by ? `${J(by, '은/는')} 리그 맨 위에 자기 이름을 새겼다.` : '', `${J(nm(G, x.l), '은/는')} 한 걸음이 모자랐다.`],
        p: [M, ...aw.slice(0, 3).map(z => z.p)], t: [x.w, x.l], tb: aw.length ? { t: '파이널 평균 기록', h: ['선수', '경기', '득점', '리바', '어시'], r: aw.slice(0, 6).map(z => ['@p:' + z.p.pid, String(z.o.gp), U.fix(z.o.pts / z.o.gp), U.fix(reb(z.o) / z.o.gp), U.fix(z.o.ast / z.o.gp)]) } : undefined, z: { t: 'num', v: 'CHAMPIONS', u: seas, tid: x.w, ic: 'trophy' }, e: 'champ' });
    }
  };

  // =====================================================================
  // 시상·올스타·컵
  // =====================================================================
  Press.awards = (G, aw, teams, coy) => {
    const y = G.season, seas = U.seasonLabel(y), M = aw.mvp, pg = c => `평균 ${U.fix(c.pg('pts'))}점 ${U.fix(c.pg('orb') + c.pg('drb'))}리바운드 ${U.fix(c.pg('ast'))}어시스트`;
    if (M) { const n = honors(G, M.p).MVP || 1; add(G, { c: 'award', k: 'mvp', w: 88, h: pk(y + 'mvp', [`${seas} MVP는 ${sn(M.p)}${n > 1 ? `…통산 ${n}번째` : ''}`, n > 1 ? `또 ${sn(M.p)}…${n}번째 MVP` : `${sn(M.p)}, 생애 첫 MVP`]), s: `${J(`${nm(G, M.tid)}의 ${M.p.name}`, '이/가')} ${seas} 정규시즌 MVP로 뽑혔다.`, b: [`${M.s.gp}경기에서 ${J(pg(M), '을/를')} 기록했고, 팀은 ${wl(G, M.tid)}를 거뒀다.`, n > 1 ? `통산 ${n}번째 MVP다.` : '처음으로 리그에서 가장 높은 개인상을 손에 넣었다.', `${nk(G, M.tid)}의 다음 목표는 우승이다.`], p: [M.p], t: [M.tid], z: { t: 'num', v: 'MVP', u: sn(M.p), tid: M.tid, ic: 'medal' }, e: 'award' }); }
    const rows = [['올해의 수비수', aw.dpoy], ['신인왕', aw.roy], ['올해의 식스맨', aw.smoy], ['기량발전상', aw.mip]].filter(x => x[1]), me = rows.concat([['MVP', M]]).filter(x => x[1] && x[1].tid === G.userTid);
    if (rows.length) add(G, { c: 'award', k: 'awards', w: 60 + (me.length ? 4 : 0), h: aw.roy ? `신인왕 ${sn(aw.roy.p)}, 수비수상 ${sn((aw.dpoy || aw.roy).p)}…시즌 시상 발표` : `${seas} 정규시즌 시상 발표`, s: `${seas} 정규시즌의 주인공들이 정해졌다.`, b: [rows.map(([k, c]) => `${k}은 ${c.p.name}(${nk(G, c.tid)})`.replace('수비수은', '수비수는')).join(', ') + '에게 돌아갔다.', aw.roy ? `신인왕 ${J(aw.roy.p.name, '은/는')} ${J(pg(aw.roy), '을/를')} 기록했다.` : '', coy !== undefined && coy !== null ? `올해의 감독은 ${mgr(G, coy) ? `${mgr(G, coy)}(${nk(G, coy)})` : `${nk(G, coy)} 감독`}이다. 개막 전 예상을 가장 크게 뛰어넘었다.` : ''],
      p: rows.map(x => x[1].p), t: rows.map(x => x[1].tid), tb: { t: '정규시즌 시상', h: ['상', '선수', '팀', '득점', '리바', '어시'], r: [['MVP', M], ...rows].filter(x => x[1]).map(([k, c]) => [k, '@p:' + c.p.pid, '@t:' + c.tid, U.fix(c.pg('pts')), U.fix(c.pg('orb') + c.pg('drb')), U.fix(c.pg('ast'))]) }, z: { t: 'num', v: '시상', u: seas, tid: (aw.roy || M).tid, ic: 'medal' }, e: 'award' });
    if (teams && teams[0] && teams[0].length) add(G, { c: 'award', k: 'allnba', w: 54, h: `올-NBA 퍼스트 팀 발표…${list(teams[0].slice(0, 2).map(c => sn(c.p)))} 등 5명`, s: `${seas} 올-NBA 팀이 발표됐다. 퍼스트 팀은 ${teams[0].map(c => c.p.name).join(', ')}다.`, b: [`세컨드 팀에는 ${teams[1].map(c => c.p.name).join(', ')}, 서드 팀에는 ${J(teams[2].map(c => c.p.name).join(', '), '이/가')} 이름을 올렸다.`], p: teams[0].map(c => c.p), t: teams[0].map(c => c.tid), tb: { t: '올-NBA 팀', h: ['팀', '선수', '소속'], r: teams.flatMap((z, i) => z.map(c => [['퍼스트', '세컨드', '서드'][i], '@p:' + c.p.pid, '@t:' + c.tid])) }, z: { t: 'num', v: 'ALL-NBA', u: seas, tid: teams[0][0].tid, ic: 'star' }, e: 'award' });
  };
  Press.allstar = (G, out) => {
    const y = G.season, N = c => out[c].start.map(id => G.players[id]), all = ['E', 'W'].flatMap(c => [...out[c].start, ...out[c].bench]).map(id => G.players[id]), mine = all.filter(p => p.tid === G.userTid), first = all.filter(p => (honors(G, p).AS || 0) <= 1);
    const snub = Object.values(G.players).filter(p => p.tid >= 0 && !all.includes(p) && !(p.injury && p.injury.days > 20)).map(p => ({ p, s: S().seasonLine(p, y) })).filter(x => x.s && x.s.gp >= 25).sort((a, b) => b.s.rat / b.s.gp - a.s.rat / a.s.gp)[0];
    add(G, { c: 'award', k: 'allstar', w: 70, h: mine.length ? `올스타 명단 발표…${nk(G, G.userTid)}에서는 ${list(mine.slice(0, 2).map(sn))}${mine.length > 2 ? ` 등 ${mine.length}명` : ''}` : `${y} 올스타 24명 확정…첫 선발 ${first.length}명`, s: `${y} 올스타전에 나설 24명이 정해졌다. 동부 선발은 ${N('E').map(p => p.name).join(', ')}, 서부 선발은 ${N('W').map(p => p.name).join(', ')}다.`, b: [first.length ? `${list(first.slice(0, 3).map(p => p.name))}${first.length > 3 ? ` 등 ${first.length}명` : ''}은 처음으로 올스타가 됐다.`.replace(/([^명])은 처음/, (m, c) => J(c, '은/는') + ' 처음') : '처음 뽑힌 선수는 없다.', snub ? `가장 아쉬운 이름은 ${nk(G, snub.p.tid)}의 ${snub.p.name}다. ${J(avg(snub.s), '을/를')} 기록하고도 명단에 들지 못했다.` : '', `올스타전은 ${dd(G.cal.asg)}에 열린다.`], p: [...mine, ...N('E').slice(0, 2), ...N('W').slice(0, 2)], t: mine.length ? [G.userTid] : [N('E')[0].tid, N('W')[0].tid], tb: { t: '선발 명단', h: ['컨퍼런스', '선수', '소속'], r: ['E', 'W'].flatMap(c => N(c).map(p => [conf(c), '@p:' + p.pid, '@t:' + p.tid])) }, z: { t: 'num', v: 'ALL-STAR', u: String(y), tid: N('E')[0].tid, ic: 'star' }, e: 'award' });
  };
  Press.asg = (G, o) => add(G, { c: 'award', k: 'asg', w: 62, h: `${o.w ? '서부' : '동부'} ${o.hi}-${o.lo} 승리…올스타전 MVP ${sn(o.mvp)}`, s: `올스타전에서 ${o.w ? '서부' : '동부'}가 ${o.hi}-${o.lo}로 이겼다. MVP는 ${line(o.x)}를 올린 ${o.mvp.name}다.`.replace(/(점|스틸|블록)를 올린/, '$1을 올린'), b: [`${J(o.mvp.name, '은/는')} ${Math.round(o.x.min / 60)}분 동안 별들의 무대를 지배했다.`, `리그는 짧은 휴식을 마치고 후반기에 들어간다.`], p: [o.mvp], t: [o.mvp.tid], z: { t: 'num', v: String(o.x.pts), u: '올스타전 MVP', tid: o.mvp.tid, ic: 'star' }, e: 'star' });
  Press.month = (G, o) => {
    const b = ['E', 'W'].map(c => o.best[c]).filter(Boolean); if (!b.length) return; const c0 = ['E', 'W'].map(c => o.coach[c]).filter(Boolean), me = b.some(x => x.p.tid === G.userTid) || c0.some(x => x.t.tid === G.userTid && x.r.w >= 7);
    add(G, { c: 'award', k: 'month', w: me ? 52 : 44, h: `${o.m}월의 선수는 ${list(b.map(x => sn(x.p)))}`, s: `${o.m}월 리그를 달군 선수는 ${list(b.map(x => `${x.p.name}(${nk(G, x.p.tid)})`))}였다.`, b: b.map(x => `${J(x.p.name, '은/는')} ${x.n}경기에서 평균 ${U.fix(x.pts)}점 ${U.fix(x.reb)}리바운드 ${U.fix(x.ast)}어시스트를 기록했다.`).concat(c0.length ? `팀 성적으로는 ${list(c0.map(x => `${nk(G, x.t.tid)}(${x.r.w}승 ${x.r.l}패)`))}가 가장 뜨거웠다.` : ''), p: b.map(x => x.p), t: b.map(x => x.p.tid), z: { t: 'num', v: `${o.m}월`, u: '이달의 선수', tid: b[0].p.tid, ic: 'medal' }, e: 'star' });
  };
  Press.cup8 = (G, k) => { const all = [...k.seeds.E, ...k.seeds.W], me = all.includes(G.userTid); add(G, { c: 'game', k: 'cup8', w: 48, h: me ? `${nk(G, G.userTid)}, NBA컵 8강 진출` : `NBA컵 8강 확정…${list([k.seeds.E[0], k.seeds.W[0]].map(t => nk(G, t)))} 1번 시드`, s: `NBA컵 조별 리그가 끝나고 8강이 가려졌다.`, b: [`동부에서는 ${k.seeds.E.map(t => nk(G, t)).join(', ')}, 서부에서는 ${J(k.seeds.W.map(t => nk(G, t)).join(', '), '이/가')} 올라왔다.`, `8강은 ${dd(G.cup.dates.qf)}에 시작하고, 결승은 ${dd(G.cup.dates.f)} 중립 구장에서 열린다.`], t: me ? [G.userTid] : [k.seeds.E[0], k.seeds.W[0]], tb: { t: 'NBA컵 8강 대진', h: ['컨퍼런스', '상위 시드', '하위 시드'], r: ['E', 'W'].flatMap(c => [[0, 3], [1, 2]].map(([a, b]) => [conf(c), '@t:' + k.seeds[c][a], '@t:' + k.seeds[c][b]])) }, z: ((c, i) => i < 0 ? { t: 'vs', a: k.seeds.E[0], b: k.seeds.W[0], x: 'NBA컵' } : { t: 'vs', a: G.userTid, b: k.seeds[c][3 - i], x: 'NBA컵 8강' })(k.seeds.E.includes(G.userTid) ? 'E' : 'W', all.indexOf(G.userTid) % 4), e: 'preview' }); };
  Press.cup = (G, o) => { const q = queue(); if (q) for (const e of q.L) if (e.g.type === 'cup' && e.g.cup === 'f') e.ser = 1; const W = nk(G, o.w); add(G, { c: 'game', k: 'cup', w: 72, h: `NBA컵은 ${W}의 것…${nk(G, o.l)}에 ${o.score} 승리`, s: `${J(nm(G, o.w), '이/가')} 중립 구장에서 열린 NBA컵 결승에서 ${J(nm(G, o.l), '을/를')} ${o.score}로 꺾고 우승했다.`, b: [o.mvp ? `대회 MVP는 ${o.mvp.name}다. 결승에서 ${o.x ? J(line(o.x), '을/를') : '맹활약을'} ${o.x ? '올렸다' : '펼쳤다'}.` : '', `${bossOf(G, o.w)}${J(W, '은/는')} 시즌의 첫 트로피를 들어 올렸다. 정규시즌 성적은 ${wl(G, o.w)}다.`], p: [o.mvp], t: [o.w, o.l], z: { t: 'num', v: 'NBA컵', u: '우승', tid: o.w, ic: 'trophy' }, e: o.l === G.userTid ? 'lose' : 'champ' }); };

  // =====================================================================
  // 드래프트와 은퇴
  // =====================================================================
  Press.lottery = G => {
    const y = G.season, o = G.lottery, own = i => { const k = G.picks.find(x => x.season === y && x.round === 1 && x.slot === i); return k ? k.tid : o.order[i - 1]; }, T = own(1), orig = o.order[0], was = o.pre.indexOf(orig) + 1, pros = L.prospects(G).sort((a, b) => AI.draftScore(G, b, -1) - AI.draftScore(G, a, -1)), best = pros[0];
    add(G, { c: 'draft', k: 'lottery', w: T === G.userTid ? 84 : 64, h: was >= 6 ? `${nk(G, T)} 행운 터졌다…${y} 드래프트 1순위` : `${y} 드래프트 1순위는 ${nk(G, T)}`, s: `${y} 드래프트 로터리에서 ${J(nm(G, orig), '이/가')} 1순위를 뽑았다.${T !== orig ? ` 지명권은 트레이드로 이미 ${nm(G, T)}에 넘어가 있다.` : ''}`, b: [`1순위 확률은 ${o.odds[orig] ?? '-'}%였다. 2순위는 ${nm(G, own(2))}, 3순위는 ${J(nm(G, own(3)), '이/가')} 가져갔다.`, best ? `올해 가장 높은 평가를 받는 후보는 ${best.name}(${POSN(best)})다.` : '', `드래프트는 ${dd(G.cal.draft)}에 열린다.`], p: [best], t: [T, own(2), own(3)], tb: { t: '로터리 결과', h: ['순위', '지명 팀', '1순위 확률'], r: o.order.slice(0, Math.min(14, o.pre.length)).map((t, i) => [String(i + 1), '@t:' + own(i + 1), o.odds[t] !== undefined ? `${o.odds[t]}%` : '-']) }, z: { t: 'num', v: '1순위', u: `${y} 드래프트`, tid: T, ic: 'cap' }, e: 'draft' });
  };
  Press.draftDay = G => {
    const y = G.season, pros = L.prospects(G).sort((a, b) => AI.draftScore(G, b, -1) - AI.draftScore(G, a, -1)).slice(0, 10), first = G.picks.find(k => k.id === G.draft.order[0]); if (!pros.length || !first) return;
    add(G, { c: 'draft', k: 'mock', w: 62, h: `드래프트의 날…${nk(G, first.tid)}의 선택은 ${sn(pros[0])}?`, s: `${y} 드래프트가 열린다. 첫 지명권은 ${nm(G, first.tid)}가 갖고 있다.`.replace(/(.)가 갖고/, (m, c) => J(c, '이/가') + ' 갖고'), b: [`스카우트들이 가장 높게 보는 후보는 ${pros[0].name}(${POSN(pros[0])}, ${pros[0].hgt}cm)다.${pros[1] ? ` ${J(pros[1].name, '이/가')} 그 뒤를 쫓는다.` : ''}`], p: pros.slice(0, 3), t: [first.tid], tb: { t: '하드우드 뉴스 후보 순위', h: ['순위', '선수', '포지션', '키', '출신'], r: pros.map((p, i) => [String(i + 1), '@p:' + p.pid, p.pos, `${p.hgt}cm`, p.college || '-']) }, z: { t: 'num', v: 'DRAFT', u: String(y), tid: first.tid, ic: 'cap' }, e: 'draft' });
  };
  Press.drafted = (G, r) => {
    const p = G.players[r.pid], y = G.draft.year, me = r.tid === G.userTid, T = nk(G, r.tid), Pn = sn(p), sd = y + 'd' + r.pick;
    if (r.pick === 1 || me) add(G, { c: 'draft', k: 'pick', w: r.pick === 1 ? 84 : r.round === 1 ? 58 : 44, h: r.pick === 1 ? pk(sd, [`전체 1순위 ${Pn}, ${T} 유니폼 입었다`, `${T}의 선택은 ${Pn}…${y} 드래프트 1순위`]) : `${T}, 전체 ${r.pick}순위로 ${Pn} 지명`, s: `${J(nm(G, r.tid), '이/가')} ${y} 드래프트 전체 ${r.pick}순위로 ${p.name}(${POSN(p)}, ${P.age(p, y + 1)}세)를 뽑았다.`, b: [`키 ${p.hgt}cm의 ${J(p.name, '은/는')} ${p.college ? `${p.college} 출신이다. ` : ''}${p.pa >= 88 ? '리그를 대표할 재목으로 꼽힌다.' : p.pa >= 82 ? '주전으로 자랄 가능성이 크다는 평가다.' : p.pa >= 76 ? '꾸준히 키우면 제 몫을 할 선수로 평가된다.' : '벤치에서 시작해 자리를 잡아야 한다.'}`, `${J(T, '은/는')} 지난 시즌 ${wl(G, r.tid)}를 기록했다.`], p: [p], t: [r.tid], z: { t: 'num', v: `${r.pick}순위`, u: Pn, tid: r.tid, ic: 'cap' }, e: 'draft' });
    const dr = G.draft; if (dr.idx < dr.order.length - 1) return;
    // 모든 지명이 끝났다: 총정리
    const res = dr.results, cls = res.map(x => G.players[x.pid]), rk = cls.slice().sort((a, b) => b.pa * 0.65 + b.ovr * 0.35 - a.pa * 0.65 - a.ovr * 0.35), steal = res.filter(x => x.pick >= 15 && rk.indexOf(G.players[x.pid]) < 14).sort((a, b) => b.pick - rk.indexOf(G.players[b.pid]) - a.pick + rk.indexOf(G.players[a.pid]))[0], mine = res.filter(x => x.tid === G.userTid);
    add(G, { c: 'draft', k: 'draftAll', w: 60, h: steal ? `${y} 드래프트 총정리…최고의 횡재는 ${steal.pick}순위 ${sn(G.players[steal.pid])}` : `${y} 드래프트 총정리…상위 10명은 이 얼굴들`, s: `${y} 드래프트가 ${res.length}번의 지명을 끝으로 막을 내렸다.`, b: [steal ? `하드우드 뉴스가 꼽은 횡재는 전체 ${steal.pick}순위로 ${nk(G, steal.tid)}에 간 ${G.players[steal.pid].name}다. 평가로는 로터리 안쪽 감이라는 이야기를 들었다.` : '', mine.length ? `${J(nk(G, G.userTid), '은/는')} ${J(list(mine.map(x => `${x.pick}순위 ${G.players[x.pid].name}`)), '을/를')} 데려왔다.` : `${J(nk(G, G.userTid), '은/는')} 이번 드래프트에서 지명권이 없었다.`], p: [res[0] && res[0].pid, steal && steal.pid].map(id => G.players[id]), t: [res[0].tid, steal ? steal.tid : -1], tb: { t: '상위 10순위', h: ['순위', '팀', '선수', '포지션'], r: res.slice(0, 10).map(x => [String(x.pick), '@t:' + x.tid, '@p:' + x.pid, G.players[x.pid].pos]) }, z: { t: 'num', v: 'DRAFT', u: `${y} 총정리`, tid: res[0].tid, ic: 'cap' }, e: 'draft' });
  };
  Press.retired = (G, rl) => {
    const c = rl.map(p => { const k = career(G, p), q = honors(G, p); return { p, k, q, s: k.pts / 900 + (q.MVP || 0) * 14 + (q.FMVP || 0) * 8 + (q.CH || 0) * 3 + (q.AS || 0) * 2.4 + (p.hof ? 8 : 0) }; }).sort((a, b) => b.s - a.s);
    c.slice(0, 3).forEach((x, i) => {
      if (x.s < 26) return; const { p, k, q } = x, T = G.teams[p.lastTid ?? p.stats.slice(-1)[0]?.tid], big_ = [q.MVP && `정규시즌 MVP ${q.MVP}회`, q.CH && `우승 ${q.CH}회`, q.FMVP && `파이널 MVP ${q.FMVP}회`, q.AS && `올스타 ${q.AS}회`, q.DPOY && `올해의 수비수 ${q.DPOY}회`].filter(Boolean);
      add(G, { c: 'story', k: 'retire', w: 58 + Math.min(34, x.s * 0.5), h: [x.s >= 50 ? `${sn(p)} 은퇴…한 시대가 저문다` : `${sn(p)} 은퇴…팬들과 마지막 인사`, `안녕, ${sn(p)}…${P.age(p, G.season)}세에 코트와 작별`, `${sn(p)}, 유니폼을 벗다`][(G.season + i) % 3], s: `${J(p.name, '이/가')} ${k.ok && k.yrs > 1 ? `${k.yrs}시즌의 ` : ''}선수 생활을 마친다.${T ? ` 마지막 팀은 ${T.ko}였다.` : ''}`, b: [`${k.ok ? `정규시즌 ${big(k.gp)}경기에 나서 ${big(k.pts)}점, ${big(k.reb)}리바운드, ${big(k.ast)}어시스트를 남겼다.` : ''}${big_.length ? ` ${big_.join(', ')}. 숫자만으로도 어떤 선수였는지 알 수 있다.` : ''}`, x.s >= 50 ? '명예의 전당은 시간문제로 보인다.' : '팬들은 그의 마지막 걸음에 박수를 보냈다.'], p: [p], t: [T ? T.tid : -1], z: { t: 'num', v: k.ok ? `${k.yrs}시즌` : '은퇴', u: sn(p), tid: T ? T.tid : -1, ic: 'history' }, e: 'retire' });
    });
  };

  // =====================================================================
  // 매주·정해진 날의 기획 기사
  // =====================================================================
  const prog = G => clamp(U.avg(G.teams.filter(t => !(t.since > G.season)).map(t => gpOf(G, t.tid))) / 82, 0.05, 1);
  function power(G) {
    const f = box(G).f, gp = prog(G) * 82, k = clamp(gp / 40, 0.15, 1), sc = G.teams.filter(t => !(t.since > G.season)).map(t => { const r = L.rec(G, t.tid), l = r.last.length ? r.last.filter(Boolean).length / r.last.length : 0.5; return { t: t.tid, s: HM.Rank.power(G, t.tid) * (1 - k * 0.45) + (wp(G, t.tid) - 0.5) * 22 * k + (l - 0.5) * 3 }; }).sort((a, b) => b.s - a.s), now = {}, was = f.pow || null; sc.forEach((x, i) => { now[x.t] = i + 1; }); f.pow = now;
    const mv = x => was && was[x.t] ? was[x.t] - now[x.t] : 0, up = sc.slice().sort((a, b) => mv(b) - mv(a))[0], dn = sc.slice().sort((a, b) => mv(a) - mv(b))[0], me = sc.find(x => x.t === G.userTid), A = sc[0].t, rows = sc.slice(0, 10); if (me && !rows.includes(me)) rows.push(me);
    const ch = was && was[A] !== 1, arrow = n => n > 0 ? `▲${n}` : n < 0 ? `▼${-n}` : '-', b = [`1위는 ${bossOf(G, A)}${J(nm(G, A), '이다/다')}. ${wl(G, A)}로 ${pos(G, A)}에 있고, ${list(ros(G, A).slice(0, 2).map(p => p.name))}의 존재감이 여전하다.`];
    if (was && mv(up) >= 3) b.push(`가장 크게 뛴 팀은 ${J(nm(G, up.t), '이다/다')}. ${mv(up)}계단 올라 ${now[up.t]}위가 됐다.`); if (was && mv(dn) <= -3) b.push(`${J(nm(G, dn.t), '은/는')} ${-mv(dn)}계단 떨어져 ${now[dn.t]}위로 밀렸다.`);
    if (me) b.push(`${J(nm(G, me.t), '은/는')} ${now[me.t]}위에 자리했다${was && mv(me) ? `(지난번보다 ${Math.abs(mv(me))}계단 ${mv(me) > 0 ? '상승' : '하락'})` : ''}.`);
    const h = ch ? `[파워랭킹] 1위가 바뀌었다…${nk(G, A)} 정상` : was && mv(up) >= 5 ? `[파워랭킹] ${nk(G, up.t)} ${mv(up)}계단 급상승` : pk(G.date + 'pw', [`[파워랭킹] 여전히 ${nk(G, A)}…추격하는 ${nk(G, sc[1].t)}`, `[파워랭킹] ${list(sc.slice(0, 2).map(x => nk(G, x.t)))}, 그들만의 경쟁`]);
    add(G, { c: 'story', k: 'power', w: ch ? 54 : 46, h, s: `하드우드 뉴스가 전력과 성적, 최근 흐름을 합쳐 매긴 순위다.`, b, t: [A, mv(up) >= 3 ? up.t : -1, mv(dn) <= -3 ? dn.t : -1].slice(0, 3), tb: { t: '파워랭킹', h: ['순위', '팀', '성적', '변동'], r: rows.map(x => [String(now[x.t]), '@t:' + x.t, `${L.rec(G, x.t).w}-${L.rec(G, x.t).l}`, was ? arrow(mv(x)) : '-']) }, z: { t: 'num', v: 'TOP 10', u: '파워랭킹', tid: A, ic: 'ladder' }, e: 'rank' });
  }
  function race(G, key) {
    const r = S().awardRace(G, prog(G))[key].slice(0, 5), f = box(G).f; if (r.length < 3) return; const old = (f.race || {})[key], A = r[0], B = r[1], chg = old && old !== A.p.pid; (f.race = f.race || {})[key] = A.p.pid;
    const roy = key === 'roy', ko = roy ? '신인왕' : 'MVP', gap = (A.v - B.v), st = c => `평균 ${U.fix(c.pg('pts'))}점 ${U.fix(c.pg('orb') + c.pg('drb'))}리바운드 ${U.fix(c.pg('ast'))}어시스트`, mine = r.find(c => c.tid === G.userTid && c !== A);
    add(G, { c: 'story', k: key + 'Race', w: (roy ? 42 : 50) + (chg ? 6 : 0), h: chg ? `[${ko} 레이스] 선두가 바뀌었다…${sn(A.p)} 1위` : gap < 1.2 ? `[${ko} 레이스] ${sn(A.p)}냐 ${sn(B.p)}냐…안갯속 경쟁` : pk(G.date + key, [`[${ko} 레이스] ${sn(A.p)} 독주`, `[${ko} 레이스] 앞서가는 ${sn(A.p)}, 뒤쫓는 ${sn(B.p)}`]), s: `${roy ? '신인왕' : '정규시즌 MVP'} 경쟁에서 ${nk(G, A.tid)}의 ${J(A.p.name, '이/가')} 가장 앞서 있다.`, b: [`${J(A.p.name, '은/는')} ${A.s.gp}경기에서 ${J(st(A), '을/를')} 기록 중이다.${roy ? '' : ` 팀은 ${wl(G, A.tid)}로 ${pos(G, A.tid)}다.`}`, `2위는 ${B.p.name}(${nk(G, B.tid)}), 3위는 ${r[2].p.name}(${nk(G, r[2].tid)})다.${gap < 1.2 ? ' 1위와 2위의 차이는 거의 없다.' : ''}`, mine ? `${J(nk(G, G.userTid), '은/는')} ${J(mine.p.name, '이/가')} ${r.indexOf(mine) + 1}위에 이름을 올렸다.` : ''], p: r.slice(0, 3).map(c => c.p), t: [A.tid, B.tid], tb: { t: `${ko} 레이스`, h: ['순위', '선수', '팀', '득점', '리바', '어시'], r: r.map((c, i) => [String(i + 1), '@p:' + c.p.pid, '@t:' + c.tid, U.fix(c.pg('pts')), U.fix(c.pg('orb') + c.pg('drb')), U.fix(c.pg('ast'))]) }, z: { t: 'num', v: ko, u: sn(A.p), tid: A.tid, ic: 'medal' }, e: roy ? 'rook' : 'mvp' });
  }
  // 이 주의 선수: 지난 이레 동안의 기록
  function week(G) {
    const from = U.addDays(G.date, -7), ids = new Set(G.schedule.filter(g => g.played && g.date >= from && g.date < G.date && g.type === 'reg').map(g => g.gid)), c = [];
    for (const pid in G.logs || {}) { const p = G.players[pid]; if (!p || p.tid < 0) continue; const o = { gp: 0, pts: 0, orb: 0, drb: 0, ast: 0, r: 0 }; for (let i = G.logs[pid].length - 1; i >= 0 && o.gp < 6; i--) { const e = G.logs[pid][i]; if (!ids.has(e[0])) break; o.gp++; o.pts += e[4]; o.orb += e[5]; o.drb += e[6]; o.ast += e[7]; o.r += e[19]; } if (o.gp >= 2) c.push({ p, o, s: o.r / o.gp + o.pts / o.gp * 0.6 + o.gp }); }
    c.sort((a, b) => b.s - a.s); const A = c[0]; if (!A) return; const B = c.find(x => x.p.tid === G.userTid && x !== A);
    add(G, { c: 'story', k: 'week', w: 42 + Math.max(0, A.o.pts / A.o.gp - 30), h: pk(G.date + 'wk', [`이 주의 선수 ${sn(A.p)}…평균 ${U.fix(A.o.pts / A.o.gp)}점`, `${sn(A.p)} 일주일 내내 뜨거웠다`]), s: `지난 일주일 리그에서 가장 뜨거웠던 선수는 ${nm(G, A.p.tid)}의 ${A.p.name}다.`, b: [`${A.o.gp}경기에서 ${J(avg(A.o), '을/를')} 기록했다.`, c[1] ? `${c[1].p.name}(${nk(G, c[1].p.tid)}), ${c[2].p.name}(${nk(G, c[2].p.tid)})도 눈에 띄는 한 주를 보냈다.` : '', B ? `${nk(G, G.userTid)}에서는 ${J(B.p.name, '이/가')} ${J(avg(B.o), '을/를')} 올렸다.` : ''], p: [A.p, c[1] && c[1].p, B && B.p], t: [A.p.tid], tb: { t: '지난 일주일 기록', h: ['선수', '팀', '경기', '득점', '리바', '어시'], r: c.slice(0, 5).map(x => ['@p:' + x.p.pid, '@t:' + x.p.tid, String(x.o.gp), U.fix(x.o.pts / x.o.gp), U.fix(reb(x.o) / x.o.gp), U.fix(x.o.ast / x.o.gp)]) }, z: { t: 'num', v: U.fix(A.o.pts / A.o.gp), u: '주간 평균 득점', tid: A.p.tid }, e: 'star' });
  }
  function leaders(G) {
    const need = prog(G) * 82 * 0.6, c = Object.values(G.players).filter(p => p.tid >= 0).map(p => ({ p, s: S().seasonLine(p, G.season) })).filter(x => x.s && x.s.gp >= need), top = (f, n = 3) => c.slice().sort((a, b) => f(b.s) / b.s.gp - f(a.s) / a.s.gp).slice(0, n), pt = top(s => s.pts), rb = top(reb), as = top(s => s.ast); if (pt.length < 3) return;
    const gap = pt[0].s.pts / pt[0].s.gp - pt[1].s.pts / pt[1].s.gp, v = (x, f) => U.fix(f(x.s) / x.s.gp);
    add(G, { c: 'record', k: 'leaders', w: 42, h: gap < 0.8 ? `득점왕 경쟁 뜨겁다…${list(pt.slice(0, 2).map(x => sn(x.p)))} 단 ${gap.toFixed(1)}점 차` : `득점 선두 ${sn(pt[0].p)}, 평균 ${v(pt[0], s => s.pts)}점`, s: `득점 부문에서 ${J(pt[0].p.name, '이/가')} 평균 ${v(pt[0], s => s.pts)}점으로 1위를 달리고 있다.`, b: [`${J(pt[1].p.name, '이/가')} ${v(pt[1], s => s.pts)}점, ${J(pt[2].p.name, '이/가')} ${v(pt[2], s => s.pts)}점으로 뒤를 쫓는다.`, `리바운드는 ${rb[0].p.name}(${v(rb[0], reb)}개), 어시스트는 ${as[0].p.name}(${v(as[0], s => s.ast)}개)가 가장 많다.`], p: [pt[0].p, pt[1].p, rb[0].p, as[0].p], t: [pt[0].p.tid], tb: { t: '부문별 선두', h: ['부문', '선수', '팀', '평균'], r: [['득점', pt, s => s.pts], ['리바운드', rb, reb], ['어시스트', as, s => s.ast], ['스틸', top(s => s.stl), s => s.stl], ['블록', top(s => s.blk), s => s.blk]].flatMap(([k, a, f]) => a.slice(0, 2).map(x => [k, '@p:' + x.p.pid, '@t:' + x.p.tid, v(x, f)])) }, z: { t: 'num', v: v(pt[0], s => s.pts), u: '평균 득점 1위', tid: pt[0].p.tid }, e: 'mvp' });
  }
  // 예상을 뒤집은 팀과 무너진 팀
  function story(G, bad) {
    const act = G.teams.filter(t => !(t.since > G.season) && t.preRank).sort((a, b) => wp(G, b.tid) - wp(G, a.tid)), now = new Map(act.map((t, i) => [t.tid, i + 1])), c = act.map(t => ({ t: t.tid, d: t.preRank - now.get(t.tid), pre: t.preRank })).filter(x => bad ? x.d <= -8 && x.pre <= 14 : x.d >= 8 && now.get(x.t) <= 14).sort((a, b) => bad ? a.d - b.d : b.d - a.d), f = box(G).f, x = c.find(z => (f.story || [])[bad ? 1 : 0] !== z.t); if (!x) return;
    f.story = f.story || [-1, -1]; f.story[bad ? 1 : 0] = x.t; const T = nk(G, x.t), ps = ros(G, x.t), grow = ps.filter(p => p.ovrStart).sort((a, b) => b.ovr - b.ovrStart - a.ovr + a.ovrStart)[0], s1 = ps.map(p => ({ p, s: S().seasonLine(p, G.season) })).filter(z => z.s && z.s.gp >= 8).sort((a, b) => b.s.pts / b.s.gp - a.s.pts / a.s.gp)[0], r = L.rec(G, x.t), net = (r.pf - r.pa) / Math.max(1, r.w + r.l), inj = ps.filter(p => p.injury && p.injury.days > 7 && p.ovr >= 76);
    add(G, { c: 'story', k: bad ? 'fall' : 'rise', w: bad ? 50 : 54, h: bad ? pk(G.date + x.t, [`무너진 기대…${T}에 무슨 일이`, `개막 전 ${x.pre}위 평가가 무색하다…${T} 부진`]) : pk(G.date + x.t, [`아무도 예상 못 했다…${T} 돌풍`, `개막 전 ${x.pre}위에서 지금 ${now.get(x.t)}위…${T}의 반란`]), s: bad ? `개막 전 전력 ${x.pre}위로 꼽혔던 ${J(nm(G, x.t), '이/가')} ${wl(G, x.t)}로 ${pos(G, x.t)}에 머물러 있다.` : `개막 전 전력 ${x.pre}위로 평가받던 ${J(nm(G, x.t), '이/가')} ${wl(G, x.t)}로 ${pos(G, x.t)}에 올라 있다.`, b: [
      `경기당 득실은 ${net >= 0 ? '+' : ''}${net.toFixed(1)}점이다. ${bad ? net > -1 ? '운이 따르지 않은 면도 있다. 접전에서 자주 졌다.' : '내용으로도 밀리고 있다는 뜻이다.' : net > 2.5 ? '내용까지 좋다. 반짝 돌풍이 아니라는 뜻이다.' : '접전에 강한 면모가 순위를 끌어올렸다.'}`, s1 ? `${J(s1.p.name, '이/가')} ${J(avg(s1.s), '으로/로')} 팀을 ${bad ? '떠받치고 있지만 혼자서는 버겁다' : '이끈다'}.` : '', bad ? inj.length ? `${J(list(inj.slice(0, 2).map(p => p.name)), '이/가')} 다친 것도 컸다.` : '부상 핑계도 대기 어렵다.' : grow && grow.ovr - grow.ovrStart >= 1.5 ? `${P.age(grow, G.season)}세 ${grow.name}의 성장도 눈에 띈다.` : '', mgr(G, x.t) ? `${mgr(G, x.t)}의 ${bad ? '고민이 깊어지고 있다' : '운영도 다시 평가받고 있다'}.` : ''], p: [s1 && s1.p, bad ? inj[0] : grow], t: [x.t], z: { t: 'num', v: `${x.pre}→${now.get(x.t)}`, u: '예상 순위와 지금', tid: x.t }, e: bad ? 'lose' : 'win' });
  }
  // 우리 감독 이야기: 이사회 신뢰와 성적이 뚜렷할 때만
  function bench(G) {
    const f = box(G).f, me = G.userTid, c = Math.round(G.board.conf), w = wp(G, me), T = nk(G, me), who_ = mgr(G, me) || `${T} 감독`; if (gpOf(G, me) < 18 || f.bench && U.dayDiff(f.bench, G.date) < 45) return;
    const good = c >= 74 && w >= 0.58, bad = c <= 33; if (!good && !bad) return; f.bench = G.date; const ps = ros(G, me).slice(0, 2);
    add(G, { c: 'story', k: good ? 'benchUp' : 'benchDn', w: good ? 48 : 54, h: good ? pk(G.date + 'b', [`${J(T, '을/를')} 바꿔 놓은 사람…${who_}`, `${who_}의 계산이 맞아떨어지고 있다`]) : pk(G.date + 'b', [`흔들리는 벤치…${T} 이사회의 시선이 차갑다`, `${who_}, 시험대에 올랐다`]), s: good ? `${J(nm(G, me), '이/가')} ${wl(G, me)}로 ${pos(G, me)}를 달리면서 벤치를 향한 평가도 높아지고 있다.` : `${nm(G, me)} 이사회의 신뢰가 흔들리고 있다. 팀은 ${wl(G, me)}로 ${pos(G, me)}다.`, b: [good ? `${J(list(ps.map(p => p.name)), '을/를')} 중심으로 한 선수 운용이 자리를 잡았다. 이사회 신뢰도는 ${c}점이다.` : `이사회 신뢰도는 ${c}점까지 내려왔다. 구단이 세운 목표는 ${J(`'${(G.board.exp && G.board.exp.txt || '').split(' — ')[0]}'`, '이었다/였다')}.`, good ? '남은 숙제는 큰 경기에서도 이 흐름을 지키는 것이다.' : '다음 몇 경기가 분위기를 바꿀 기회다.'], p: ps, t: [me], z: { t: 'num', v: `${c}점`, u: '이사회 신뢰', tid: me, ic: good ? 'mood' : 'warn' }, e: good ? 'mine' : 'crisis' });
  }
  function deadline(G, wrap) {
    const y = G.season, left = U.dayDiff(G.date, G.cal.deadline);
    if (!wrap) { const buy = powRank(G).slice(0, 3).map(x => x[0]), sell = G.teams.filter(t => t.strategy === 'rebuild' && !(t.since > y)).sort((a, b) => wp(G, a.tid) - wp(G, b.tid)).slice(0, 3).map(t => t.tid); return add(G, { c: 'move', k: 'dlPre', w: 56, h: `트레이드 마감 ${left}일 앞…누가 사고 누가 파나`, s: `트레이드 마감(${dd(G.cal.deadline)})이 ${left}일 앞으로 다가왔다.`, b: [`살 팀으로는 ${J(list(buy.map(t => nm(G, t))), '이/가')} 꼽힌다. 우승에 가까운 만큼 마지막 조각을 찾고 있다.`, sell.length ? `${J(list(sell.map(t => nm(G, t))), '은/는')} 지명권을 받고 선수를 내줄 수 있는 팀으로 거론된다.` : ''], t: [...buy.slice(0, 2), sell[0] ?? -1], z: { t: 'num', v: `D-${left}`, u: '트레이드 마감', tid: buy[0], ic: 'swap' }, e: 'trade' }); }
    const log = (G.tradeLog || []).filter(x => x.season === y && U.dayDiff(x.date, G.date) <= 15), c = log.map(x => { const ps = x.o.ap.concat(x.o.bp).map(id => G.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr); return { x, p: ps[0] }; }).filter(z => z.p).sort((a, b) => b.p.ovr - a.p.ovr), n = {}; for (const z of log) for (const t of [z.o.a, z.o.b]) n[t] = (n[t] || 0) + 1; const busy = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    add(G, { c: 'move', k: 'dlWrap', w: 70, h: c[0] && c[0].p.ovr >= 80 ? `트레이드 시장 닫혔다…가장 큰 이동은 ${sn(c[0].p)}` : `트레이드 마감…보름 동안 ${log.length}건 성사`, s: `${y} 트레이드 시장이 문을 닫았다. 마감 전 보름 동안 ${log.length}건이 이뤄졌다.`, b: [c[0] ? `가장 큰 이름은 ${c[0].p.name}다. 지금은 ${nm(G, c[0].p.tid >= 0 ? c[0].p.tid : c[0].x.o.a)} 소속이다.` : '큰 움직임은 없었다.', busy && busy[1] >= 2 ? `가장 바빴던 팀은 ${busy[1]}건을 성사시킨 ${J(nm(G, +busy[0]), '이다/다')}.` : '', '이제 남은 일은 지금 있는 선수들로 끝까지 가는 것이다.'], p: c.slice(0, 3).map(z => z.p), t: [c[0] ? c[0].p.tid : -1, busy ? +busy[0] : -1], tb: c.length ? { t: '마감 전 주요 이동', h: ['날짜', '선수', '지금 팀'], r: c.slice(0, 8).map(z => [U.fmtDateShort(z.x.date), '@p:' + z.p.pid, z.p.tid >= 0 ? '@t:' + z.p.tid : '자유계약']) } : undefined, z: { t: 'num', v: `${log.length}건`, u: '마감 전 보름', tid: c[0] && c[0].p.tid >= 0 ? c[0].p.tid : G.userTid, ic: 'swap' }, e: 'trade' });
  }
  // 시즌 전망: 새 게임을 시작했을 때와 해마다 프리시즌에
  Press.opening = G => {
    const y = G.season, B = box(G), seas = U.seasonLabel(y); for (const k of ['st', 'hi', 'pow', 'race', 'story', 'out', 'rum', 'bench', 'wk', 'fin', 'fa']) delete B.f[k]; B.top = []; B.f.last = G.date;
    const pr = powRank(G).map(x => x[0]), me = pr.indexOf(G.userTid) + 1, A = pr[0], d = D(), last = y - 1 >= G.startYear ? (G.history[y - 1] || {}).champ : (G.teams.find(t => titles(G, t.tid)[0] === y - 1) || {}).tid, kid = Object.values(G.players).filter(p => p.tid >= 0 && P.age(p, y) <= 23 && p.yearsPro >= 1 && p.ovr < 84).sort((a, b) => b.pa - b.ovr + b.ovr * 0.35 - (a.pa - a.ovr + a.ovr * 0.35)).slice(0, 3), rook = Object.values(G.players).filter(p => p.tid >= 0 && p.yearsPro === 0).sort((a, b) => b.ovr + b.pa * 0.5 - a.ovr - a.pa * 0.5)[0], ps = ros(G, A).slice(0, 2);
    void d;
    add(G, { c: 'story', k: 'preview', w: 78, h: pk(y + 'op', [`${seas} 시즌 전망…우승 후보 1순위는 ${nk(G, A)}`, `누가 ${nk(G, A)}를 막을까…${seas} 시즌 미리 보기`.replace(`${nk(G, A)}를`, J(nk(G, A), '을/를'))]), s: `${seas} 시즌이 ${dd(G.cal.open)} 막을 올린다. 하드우드 뉴스 전력 지수 1위는 ${J(nm(G, A), '이다/다')}.`, b: [`${J(list(ps.map(p => `${p.name}(${Math.round(p.ovr)})`)), '을/를')} 앞세운 ${J(nk(G, A), '이/가')} 가장 앞서 있고, ${J(list(pr.slice(1, 4).map(t => nm(G, t))), '이/가')} 뒤를 쫓는다.`, last !== undefined ? last === A ? `지난 시즌 챔피언이기도 한 ${J(nk(G, last), '은/는')} 2년 연속 우승을 노린다.` : `디펜딩 챔피언 ${J(nm(G, last), '은/는')} 전력 ${pr.indexOf(last) + 1}위로 평가된다.` : '', kid.length ? `올 시즌 한 단계 올라설 얼굴로는 ${J(list(kid.map(p => p.name)), '이/가')} 꼽힌다.` : '', rook ? `신인 가운데서는 ${nk(G, rook.tid)}의 ${J(rook.name, '이/가')} 가장 먼저 눈에 들어온다.` : ''], p: [...ps, kid[0], rook], t: [A, pr[1], last ?? -1], tb: { t: '개막 전 전력 순위', h: ['순위', '팀', '핵심 선수'], r: pr.slice(0, 10).map((t, i) => [String(i + 1), '@t:' + t, ros(G, t).slice(0, 2).map(sn).join(', ')]) }, z: { t: 'vs', a: A, b: pr[1], x: seas }, e: 'preview' });
    preseason(G, pr);
    const mine = ros(G, G.userTid), g = G.board.exp && G.board.exp.txt ? G.board.exp.txt.split(' — ')[0] : '', by = mgr(G, G.userTid), weak = HM.Adv ? HM.Adv.depth(G, G.userTid).needs : [];
    add(G, { c: 'story', k: 'mine', w: 52, h: pk(y + 'me', [`[팀 미리 보기] ${nk(G, G.userTid)}, 올 시즌은 다를까`, `[팀 미리 보기] 전력 ${me}위 ${nk(G, G.userTid)}의 과제`]), s: `${J(nm(G, G.userTid), '이/가')} ${by ? `${J(by, '과/와')} 함께 ` : ''}새 시즌을 준비한다. 개막 전 전력은 리그 ${me}위로 평가된다.`, b: [`중심은 ${J(list(mine.slice(0, 3).map(p => `${p.name}(${Math.round(p.ovr)})`)), '이다/다')}.${g ? ` 이사회가 내건 목표는 ${J(`'${g}'`, '이다/다')}.` : ''}`, weak.length ? `약점으로는 ${list(weak.map(k => R.POS_KO[k]))} 자리가 꼽힌다. 개막 전에 손을 볼 시간은 아직 있다.` : '포지션마다 쓸 선수가 갖춰져 있다는 점은 강점이다.'], p: mine.slice(0, 3), t: [G.userTid], z: { t: 'num', v: `${me}위`, u: '개막 전 전력', tid: G.userTid }, e: 'mine' });
  };
  // 개막 전 볼거리: 수상 후보, 신인, 컨퍼런스 순위 예상, 계약 마지막 해, 팀 연봉
  function preseason(G, pr) {
    const y = G.season, me = G.userTid, all = Object.values(G.players).filter(p => p.tid >= 0), lead = p => L.roster(G, p.tid).every(x => x.ovr <= p.ovr) ? 1.5 : 0;
    const mv = all.filter(p => !(p.injury && p.injury.days > 30)).map(p => ({ p, v: p.ovr + lead(p) - (pr.indexOf(p.tid) + 1) * 0.14 })).sort((a, b) => b.v - a.v).slice(0, 6).map(x => x.p), was = mv.find(p => (p.awards || []).some(a => a.s === y - 1 && a.k === 'MVP') || p.rid && (D().awards[p.rid] || '').split(',').includes(`${y - 1}:MVP`));
    if (mv.length > 4) add(G, { c: 'story', k: 'mvpPre', w: 57, h: pk(y + 'mp', [`MVP는 누구 손에…${sn(mv[0])}부터 ${sn(mv[4])}까지`, `시즌 전 MVP 후보 1순위는 ${sn(mv[0])}`]), s: `${J(nm(G, mv[0].tid), '의/의')} ${J(mv[0].name, '이/가')} 개막을 앞둔 MVP 전망에서 맨 앞에 섰다.`, b: [form(G, mv[0]) ? `${J(sn(mv[0]), '은/는')} ${J(form(G, mv[0]), '을/를')} 기록했다.` : '', `${J(list([mv[1], mv[2]].map(p => `${p.name}(${nk(G, p.tid)})`)), '이/가')} 바로 뒤에서 기회를 노린다.`, was && was !== mv[0] ? `지난 시즌 수상자 ${J(was.name, '은/는')} ${mv.indexOf(was) + 1}위로 꼽혔다.` : was ? '지난 시즌에 이은 연속 수상에 도전한다.' : ''], p: mv.slice(0, 5), t: [mv[0].tid, mv[1].tid], tb: { t: '개막 전 MVP 후보', h: ['순위', '선수', '팀', '나이', '능력'], r: mv.map((p, i) => [String(i + 1), '@p:' + p.pid, '@t:' + p.tid, String(P.age(p, y)), String(Math.round(p.ovr))]) }, z: { t: 'num', v: 'MVP', u: '개막 전 후보', tid: mv[0].tid, ic: 'medal' }, e: 'mvp' });
    const rk = all.filter(p => p.yearsPro === 0).sort((a, b) => b.ovr + b.pa * 0.3 - a.ovr - a.pa * 0.3).slice(0, 7), pn = p => p.draft && p.draft.year === y - 1 && p.draft.pick ? `${p.draft.pick}순위` : '-';
    if (rk.length > 3) add(G, { c: 'story', k: 'rookPre', w: 46, h: pk(y + 'rp', [`새 얼굴이 온다…가장 먼저 볼 신인은 ${sn(rk[0])}`, `신인왕 경쟁 미리 보기…${list(rk.slice(0, 2).map(sn))}`]), s: `${J(`${nk(G, rk[0].tid)}의 ${rk[0].name}`, '을/를')} 비롯한 신인들이 첫 시즌을 준비하고 있다.`, b: [`${J(rk[0].name, '은/는')} ${rk[0].hgt}cm ${POSN(rk[0])}다. ${pn(rk[0]) !== '-' ? `지난 드래프트에서 전체 ${pn(rk[0])}로 뽑혔다.` : ''}`, `${J(list(rk.slice(1, 3).map(p => `${p.name}(${nk(G, p.tid)})`)), '도/도')} 곧바로 출전 시간을 받을 것으로 보인다.`], p: rk.slice(0, 4), t: [rk[0].tid, rk[1].tid], tb: { t: '주목할 신인', h: ['선수', '팀', '포지션', '지명', '능력'], r: rk.map(p => ['@p:' + p.pid, '@t:' + p.tid, p.pos, pn(p), String(Math.round(p.ovr))]) }, z: { t: 'num', v: 'ROOKIE', u: U.seasonLabel(y), tid: rk[0].tid, ic: 'star' }, e: 'rook' });
    const cf = G.teams[me].conf, cs = pr.filter(t => G.teams[t].conf === cf), mine = cs.indexOf(me) + 1, cut = Math.min(8, cs.length - 1);
    add(G, { c: 'story', k: 'confPre', w: 44, h: `${conf(cf)} 순위 예상…${nk(G, cs[0])} 1위, ${J(nk(G, me), '은/는')} ${mine}위`.replace(cs[0] === me ? `${nk(G, me)} 1위, ${J(nk(G, me), '은/는')} 1위` : '\u0000', `맨 위에 ${nk(G, me)}`), s: `하드우드 뉴스 분석팀이 전력으로 ${conf(cf)} 컨퍼런스 순위를 미리 매겼다. 1위는 ${J(nm(G, cs[0]), '이다/다')}.`, b: [`플레이오프 막차를 탈 8위 자리에는 ${J(nm(G, cs[cut - 1]), '이/가')} 놓였고, ${J(nm(G, cs[cut]), '이/가')} 바로 아래에서 기다린다.`, `${J(nm(G, me), '은/는')} ${mine}위로 예상됐다. ${mine <= 3 ? '기대가 큰 만큼 부담도 크다.' : mine <= cut ? '봄 농구를 바라볼 만한 전력이라는 평가다.' : '예상을 뒤집는 것은 이제 벤치와 선수들의 몫이다.'}`], t: [me, cs[0]], tb: { t: `${conf(cf)} 예상 순위`, h: ['순위', '팀', '핵심 선수'], r: cs.map((t, i) => [String(i + 1), '@t:' + t, ros(G, t).slice(0, 2).map(sn).join(', ')]) }, z: { t: 'num', v: `${mine}위`, u: `${conf(cf)} 예상`, tid: me, ic: 'ladder' }, e: 'rank' });
    const wk = all.filter(p => p.ovr >= 79 && p.contract && p.contract.exp === y).sort((a, b) => b.ovr - a.ovr).slice(0, 8);
    if (wk.length > 2) add(G, { c: 'move', k: 'walkPre', w: 45, h: `계약 마지막 해에 들어선 스타들…${sn(wk[0])} 거취는`, s: `이번 시즌을 끝으로 계약이 끝나는 스타가 적지 않다. 가장 큰 이름은 ${nk(G, wk[0].tid)}의 ${J(wk[0].name, '이다/다')}.`, b: [`${J(list(wk.slice(1, 3).map(p => `${p.name}(${nk(G, p.tid)})`)), '도/도')} 다음 여름 시장의 주인공이 될 수 있다.`, '구단으로서는 잡을지, 마감 전에 움직일지 정해야 한다.'], p: wk.slice(0, 4), t: [wk[0].tid, wk[1].tid], tb: { t: '이번 시즌 뒤 계약이 끝나는 선수', h: ['선수', '팀', '나이', '올 시즌 연봉'], r: wk.map(p => ['@p:' + p.pid, '@t:' + p.tid, String(P.age(p, y)), U.money(F.salAt(p.contract, y) || p.contract.amt)]) }, z: { t: 'num', v: `${y}`, u: '계약이 끝나는 해', tid: wk[0].tid, ic: 'pen' }, e: 'sign' });
    const pay = G.teams.filter(t => !(t.since > y)).map(t => [t.tid, F.payroll(G, t.tid, y)]).sort((a, b) => b[1] - a[1]), tax = F.hasTax(y) ? pay.filter(x => x[1] > F.taxLine(y)).length : 0, mi = pay.findIndex(x => x[0] === me) + 1;
    add(G, { c: 'story', k: 'payPre', w: 40, h: `연봉 총액 1위는 ${nk(G, pay[0][0])}…${U.money(pay[0][1])}`, s: `${U.seasonLabel(y)} 시즌 선수 연봉에 가장 많은 돈을 쓰는 팀은 ${J(nm(G, pay[0][0]), '이다/다')}.`, b: [`2위는 ${nm(G, pay[1][0])}(${U.money(pay[1][1])}), 3위는 ${J(`${nm(G, pay[2][0])}(${U.money(pay[2][1])})`, '이다/다')}.`, tax ? `지금 연봉이 사치세 기준선을 넘는 팀은 ${tax}곳이다.` : F.hasCap(y) ? `이번 시즌 샐러리캡은 ${J(U.money(F.cap(y)), '이다/다')}.` : '', `${J(nm(G, me), '은/는')} ${U.money(pay[mi - 1][1])}로 ${mi}위에 있다.`], t: [pay[0][0], me], tb: { t: '연봉 총액', h: ['순위', '팀', '연봉'], r: pay.slice(0, 10).map(([t, v], i) => [String(i + 1), '@t:' + t, U.money(v)]) }, z: { t: 'num', v: U.money(pay[0][1]), u: '연봉 총액 1위', tid: pay[0][0], ic: 'coin' }, e: 'rank' });
  }
  function seasonEnd(G) {
    const y = G.season, E = S().standings(G, 'E'), W = S().standings(G, 'W'), best = [E[0], W[0]].sort((a, b) => b.r.w - a.r.w)[0], worst = E.concat(W).sort((a, b) => a.r.w - b.r.w)[0], me = G.userTid;
    add(G, { c: 'story', k: 'regEnd', w: 62, h: `정규시즌 끝…${nk(G, best.t.tid)} ${best.r.w}승으로 전체 1위`, s: `${U.seasonLabel(y)} 정규시즌이 끝났다. ${J(nm(G, best.t.tid), '이/가')} ${best.r.w}승 ${best.r.l}패로 가장 높은 승률을 남겼다.`, b: [`동부는 ${nm(G, E[0].t.tid)}, 서부는 ${J(nm(G, W[0].t.tid), '이/가')} 1번 시드를 차지했다.`, `가장 낮은 곳에는 ${J(nm(G, worst.t.tid), '이/가')} 섰다(${worst.r.w}승 ${worst.r.l}패).`, `${J(nm(G, me), '은/는')} ${wl(G, me)}, ${pos(G, me)}로 시즌을 마쳤다.`], t: [best.t.tid, me], z: { t: 'num', v: `${best.r.w}승`, u: '정규시즌 1위', tid: best.t.tid }, e: 'rank' });
  }
  // 여름: 시장 전망과 10대 뉴스
  function summer(G) {
    const B = box(G), y = G.season, fa = L.fas(G).sort((a, b) => b.ovr - a.ovr).slice(0, 8);
    if (fa[0] && fa[0].ovr >= 76) add(G, { c: 'move', k: 'faPre', w: 74, h: `FA 시장 열렸다…최대어는 ${sn(fa[0])}`, s: `자유계약 시장이 문을 열었다. 가장 큰 이름은 ${fa[0].lastTid >= 0 && G.teams[fa[0].lastTid] ? `${nk(G, fa[0].lastTid)}에서 나온 ` : ''}${fa[0].name}다.`, b: [`${form(G, fa[0]) ? `${J(sn(fa[0]), '은/는')} ${J(form(G, fa[0]), '을/를')} 기록했다. ` : ''}${fa.length > 2 ? `${J(list(fa.slice(1, 4).map(p => p.name)), '도/도')} 새 팀을 찾는다.` : ''}`, `새 시즌 샐러리캡은 ${J(U.money(F.cap(y + 1)), '이다/다')}. 여유가 있는 팀들이 먼저 움직일 것으로 보인다.`], p: fa.slice(0, 4), t: [fa[0].lastTid ?? -1], tb: { t: '주요 자유계약 선수', h: ['순위', '선수', '포지션', '나이', '직전 팀'], r: fa.map((p, i) => [String(i + 1), '@p:' + p.pid, p.pos, String(P.age(p, y)), p.lastTid >= 0 && G.teams[p.lastTid] ? '@t:' + p.lastTid : '-']) }, z: { t: 'num', v: 'FA', u: `${y} 여름`, tid: fa[0].lastTid >= 0 ? fa[0].lastTid : G.userTid, ic: 'pen' }, e: 'sign' });
    const cn = {}, top = (B.top || []).slice().sort((a, b) => b[1] - a[1]).filter((x, i, a) => a.findIndex(z => z[2] === x[2]) === i && (cn[x[3]] = (cn[x[3]] || 0) + 1) <= 3).slice(0, 10); if (top.length >= 5) add(G, { c: 'story', k: 'review', w: 60, h: `${U.seasonLabel(y)} 시즌 10대 뉴스`, s: `한 시즌 동안 가장 많은 눈길을 끈 소식을 모았다.`, b: [`첫손에 꼽힌 소식은 ${J(`'${top[0][2]}'`, '이었다/였다')}.`], t: [(G.history[y] || {}).champ ?? -1, G.userTid], tb: { t: '10대 뉴스', h: ['순위', '날짜', '소식'], r: top.map((x, i) => [String(i + 1), U.fmtDateShort(x[0]), x[2]]) }, z: { t: 'num', v: 'TOP 10', u: U.seasonLabel(y), tid: (G.history[y] || {}).champ ?? G.userTid, ic: 'news' }, e: 'recap' });
  }
  Press.expansion = (G, ts, n) => add(G, { c: 'story', k: 'expand', w: 80, h: `새 식구가 온다…${list(ts.map(t => t.ko))} 창단`, s: `${J(list(ts.map(t => t.ko)), '이/가')} 다음 시즌부터 리그에 들어온다. 확장 드래프트로 ${n}명을 뽑아 첫 선수단을 꾸렸다.`, b: ['기존 구단들은 보호 명단에 넣지 못한 선수를 한 명씩 떠나보냈다.'], t: ts.map(t => t.tid), z: { t: 'num', v: 'NEW', u: ts[0].ko, tid: ts[0].tid, ic: 'flag' }, e: 'preview' });

  // ---------- 하루를 마칠 때 ----------
  Press.daily = G => {
    flush(G);
    const f = box(G).f, from = f.last || U.addDays(G.date, -1), to = G.date, c = G.cal || {}; f.last = to; if (from >= to) return;
    const hit = d => d && from < d && d <= to, y = G.season; let mon = false; for (let d = U.addDays(from, 1), i = 0; d <= to && i < 14; d = U.addDays(d, 1), i++) if (new Date(d + 'T12:00:00Z').getUTCDay() === 1) mon = true;
    if (G.phase === 'regular') {
      if (mon && prog(G) * 82 >= 5) { const k = f.wk = (f.wk || 0) + 1; [power, week, g => race(g, 'mvp'), leaders, power, week, g => race(g, 'roy'), g => race(g, 'mvp')][(k - 1) % 8](G); }
      if (hit(`${y - 1}-12-12`) || hit(`${y}-02-27`)) story(G, false); if (hit(`${y - 1}-12-27`) || hit(`${y}-03-14`)) story(G, true); if (hit(`${y}-01-18`)) { story(G, false); story(G, true); }
      if (hit(U.addDays(c.deadline, -8))) deadline(G, false); if (hit(U.addDays(c.deadline, 1))) deadline(G, true);
      if (to >= `${y - 1}-12-08` && to < c.deadline && Math.random() < (U.dayDiff(to, c.deadline) <= 14 ? 0.3 : 0.15) && !(f.rl && U.dayDiff(f.rl, to) < 4)) { f.rl = to; rumor(G); }
      if (mon) bench(G);
    }
    if (['playin', 'playoffs'].includes(G.phase) && f.fin !== y) { f.fin = y; seasonEnd(G); }
    if (G.phase === 'fa' && f.fa !== y) { f.fa = y; summer(G); }
  };
})();
