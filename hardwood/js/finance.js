// 연봉·샐러리캡·사치세·예외 조항·구단 예산. 금액 단위는 천 달러.
// 시즌 번호는 끝나는 해(2027 = 2026-27). 2027까지는 실제 수치, 그 뒤는 캡이 해마다 5%씩 오른다고 보고 같은 비율로 늘린다.
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const U = HM.U;

  // ---------- 시즌별 수치 ----------
  // 실제 샐러리캡(1984-85 도입 이전은 당시 평균 연봉으로 맞춘 가상 캡)
  const CAP = {
    1978: 1900, 1979: 2100, 1980: 2300, 1981: 2600, 1982: 2900, 1983: 3200, 1984: 3400, 1985: 3600, 1986: 4233, 1987: 4945,
    1988: 6164, 1989: 7232, 1990: 9802, 1991: 11871, 1992: 12500, 1993: 14000, 1994: 15175, 1995: 15964, 1996: 23000, 1997: 24363,
    1998: 26900, 1999: 30000, 2000: 34000, 2001: 35500, 2002: 42500, 2003: 40271, 2004: 43840, 2005: 43870, 2006: 49500, 2007: 53135,
    2008: 55630, 2009: 58680, 2010: 57700, 2011: 58044, 2012: 58044, 2013: 58044, 2014: 58679, 2015: 63065, 2016: 70000, 2017: 94143,
    2018: 99093, 2019: 101869, 2020: 109140, 2021: 109140, 2022: 112414, 2023: 123655, 2024: 136021, 2025: 140588, 2026: 154647, 2027: 164961,
  };
  // 사치세선(2002-03 시행, 2004-05는 걷지 않음)
  const TAX = {
    2003: 52900, 2004: 54600, 2006: 61700, 2007: 65420, 2008: 67865, 2009: 71150, 2010: 69920, 2011: 70307, 2012: 70307, 2013: 70307, 2014: 71748, 2015: 76829,
    2016: 84740, 2017: 113287, 2018: 119266, 2019: 123733, 2020: 132627, 2021: 132627, 2022: 136606, 2023: 150267, 2024: 165294, 2025: 170814, 2026: 187895, 2027: 200428,
  };
  const APRON1 = { 2018: 125266, 2019: 129817, 2020: 138928, 2021: 138928, 2022: 143002, 2023: 156983, 2024: 172346, 2025: 178132, 2026: 195945, 2027: 209015 };
  const APRON2 = { 2024: 182794, 2025: 188931, 2026: 207824, 2027: 221686 };
  // 미드레벨 예외: 사치세선 아래(nt) / 사치세 팀(tp) / 캡 여유를 쓴 팀(room), 바이애뉴얼(bae)
  const NT = {
    1999: 1750, 2000: 2000, 2001: 2250, 2002: 4538, 2003: 4546, 2004: 4917, 2005: 4903, 2006: 5000, 2007: 5215, 2008: 5356, 2009: 5585, 2010: 5854, 2011: 5765, 2012: 5000, 2013: 5000,
    2014: 5150, 2015: 5305, 2016: 5464, 2017: 5628, 2018: 8406, 2019: 8641, 2020: 9258, 2021: 9258, 2022: 9536, 2023: 10490, 2024: 12405, 2025: 12822, 2026: 14104, 2027: 15044,
  };
  const TP = { 2012: 3000, 2013: 3090, 2014: 3183, 2015: 3278, 2016: 3376, 2017: 3477, 2018: 5192, 2019: 5337, 2020: 5718, 2021: 5718, 2022: 5890, 2023: 6479, 2024: 5000, 2025: 5168, 2026: 5685, 2027: 6064 };
  const ROOM = { 2012: 2500, 2013: 2575, 2014: 2652, 2015: 2732, 2016: 2814, 2017: 2898, 2018: 4328, 2019: 4449, 2020: 4767, 2021: 4767, 2022: 4910, 2023: 5401, 2024: 7723, 2025: 7983, 2026: 8781, 2027: 9366 };
  const BAE = {
    1999: 1000, 2000: 1100, 2001: 1200, 2002: 1300, 2003: 1400, 2004: 1500, 2005: 1600, 2006: 1672, 2007: 1750, 2008: 1830, 2009: 1910, 2010: 1990, 2011: 2080, 2012: 1900, 2013: 1957,
    2014: 2016, 2015: 2077, 2016: 2139, 2017: 2203, 2018: 3290, 2019: 3382, 2020: 3623, 2021: 3623, 2022: 3732, 2023: 4105, 2024: 4516, 2025: 4668, 2026: 5134, 2027: 5477,
  };
  // 한 시즌에 트레이드로 보내거나 받을 수 있는 현금(보내기와 받기를 따로 센다)
  const CASH = { 2012: 3000, 2013: 3000, 2014: 3200, 2015: 3300, 2016: 3400, 2017: 3500, 2018: 5100, 2019: 5243, 2020: 5617, 2021: 5617, 2022: 5785, 2023: 6363, 2024: 7005, 2025: 7240, 2026: 7964, 2027: 8495 };
  // 확장 트레이드 예외의 가운데 구간 금액
  const MID = { 2024: 7500, 2025: 7752, 2026: 8527, 2027: 9096 };
  // 1라운드 신인 연봉(2026년 지명 기준, 120%): 첫해와 4년째(구단 옵션). 둘째 해 +5%, 셋째 해 +10%
  const RS1 = [14748, 13195, 11850, 10684, 9675, 8787, 8022, 7349, 6755, 6417, 6096, 5792, 5502, 5227, 4965, 4717, 4481, 4257, 4066, 3903, 3747, 3597, 3453, 3315, 3182, 3077, 2988, 2970, 2948, 2927];
  const RS4 = [20457, 18318, 16476, 14867, 13483, 12256, 11206, 10282, 9467, 9000, 8899, 8779, 8649, 8516, 8373, 7961, 7571, 7203, 6888, 6620, 6566, 6509, 6446, 6378, 6305, 6102, 5930, 5897, 5854, 5812];

  const LAST = 2027;
  function cap(y) {
    if (CAP[y]) return CAP[y];
    if (y < 1978) return CAP[1978];
    return Math.round(CAP[LAST] * Math.pow(1.05, y - LAST));
  }
  const grow = y => y > LAST ? cap(y) / CAP[LAST] : 1;
  const from = (T, y, none) => T[y] !== undefined ? T[y] : y > LAST ? Math.round(T[LAST] * grow(y)) : none;
  const r5 = v => Math.round(v / 5) * 5;

  const hasCap = y => y >= 1985;
  const hasTax = y => y >= 2003 && y !== 2005;
  const taxLine = y => from(TAX, y, Infinity);
  const apron1 = y => y >= 2012 && y < 2018 ? TAX[y] + 4000 : from(APRON1, y, Infinity);
  const apron2 = y => from(APRON2, y, Infinity);
  // 1999년 이전에는 미드레벨이 없었다: 1996~98은 100만 달러 예외, 그 전은 결원 보충 규정을 캡의 4%로 본다
  const mle = y => y >= 1999 ? from(NT, y, 0) : y >= 1996 ? 1000 : r5(cap(y) * 0.04);
  const mleName = y => y >= 1999 ? '미드레벨 예외' : y >= 1996 ? '100만 달러 예외' : '결원 보충 예외';
  const tpMle = y => from(TP, y, 0);
  const roomMle = y => from(ROOM, y, 0);
  const bae = y => from(BAE, y, 0);
  const cashLimit = y => y >= 2012 ? from(CASH, y, 0) : y >= 1999 ? 3000 : r5(cap(y) * 0.05);
  const cashMin = y => y >= 2024 ? 110 : 0;
  const floorPay = y => !hasCap(y) ? 0 : Math.round(cap(y) * (y >= 2013 ? 0.9 : y === 2012 ? 0.85 : 0.75));

  // 최저 연봉: 경력 0·1·2년 이상(3년 이상 베테랑의 1년 계약은 2년차 금액만 캡에 잡힌다)
  const MIN = [0.00823, 0.01325, 0.01485];
  function minSal(y, yp = 2) { return y >= 1999 ? r5(cap(y) * MIN[Math.min(2, Math.max(0, yp))]) : r5(cap(y) * 0.012); }
  // 한 선수가 받을 수 있는 상한(경력 7년·10년에 오른다). 1999년 이전에는 상한 규정이 없었다
  function maxSal(y, yrs) {
    const share = y < 1999 ? (yrs >= 10 ? 0.62 : yrs >= 7 ? 0.5 : 0.4) : yrs >= 10 ? 0.35 : yrs >= 7 ? 0.30 : 0.25;
    return Math.round(cap(y) * share);
  }
  // 해마다 오를 수 있는 폭(첫해 연봉 기준): 자기 선수(버드) / 남의 선수
  function raise(y, own) {
    if (y >= 2018) return own ? 0.08 : 0.05;
    if (y >= 2012) return own ? 0.075 : 0.045;
    if (y >= 2006) return own ? 0.105 : 0.08;
    if (y >= 1999) return own ? 0.125 : 0.10;
    return own ? 0.20 : 0.15;
  }
  // 계약 방법마다 맺을 수 있는 가장 긴 기간(화면에서 다루는 5년까지)
  function maxYears(tool, y) {
    if (tool === 'min') return 2;
    if (tool === 'bae') return 2;
    if (tool === 'tp') return y >= 2024 ? 2 : 3;
    if (tool === 'room') return y >= 2024 ? 3 : 2;
    if (tool === 'bird') return 5;
    return y >= 2012 ? 4 : 5;
  }

  // ---------- 몸값 ----------
  // OVR → 캡 대비 몸값(2026-27 실제 계약 460여 건에 맞춘 곡선)
  const TABLE = [[58, 0.0105], [64, 0.0125], [67, 0.018], [69, 0.026], [70, 0.032], [71, 0.043], [72, 0.056], [73, 0.069], [74, 0.083], [75, 0.103], [76, 0.128], [77, 0.15], [78, 0.17], [80, 0.212], [82, 0.255], [84, 0.29], [86, 0.32], [89, 0.345], [93, 0.35], [99, 0.36]];
  const lin = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * (x - a) / (c - a); } return T[T.length - 1][1]; };
  // 시대마다 다른 연봉 수준: 리그 평균 연봉 총액 / 샐러리캡(소프트캡이 느슨하던 2000년 무렵이 가장 높다)
  // 1991-92~2013-14는 실제 리그 평균 연봉 총액, 나머지는 추정
  const LEVEL = [[1978, 1.0], [1985, 1.05], [1992, 1.095], [1993, 1.135], [1995, 1.389], [1996, 1.086], [1997, 1.138], [1998, 1.216], [1999, 1.23], [2000, 1.333], [2001, 1.461], [2002, 1.265], [2003, 1.43],
    [2004, 1.316], [2005, 1.348], [2006, 1.278], [2007, 1.217], [2008, 1.237], [2010, 1.2], [2013, 1.158], [2014, 1.153], [2016, 1.1], [2017, 1.06], [2018, 1.15], [2020, 1.17], [2022, 1.2], [2027, 1.2]];
  // 그 수준에 맞추는 몸값 배율
  const PAYK = [[1978, 1.14], [1980, 1.33], [1985, 1.42], [1988, 1.52], [1990, 1.53], [1993, 1.475], [1995, 1.8], [1996, 1.34], [1997, 1.41], [1998, 1.6], [1999, 1.76], [2000, 2.03], [2001, 2.4], [2002, 2.1], [2003, 2.43],
    [2004, 2.0], [2005, 2.07], [2006, 1.99], [2007, 1.84], [2008, 1.87], [2010, 1.63], [2012, 1.55], [2014, 1.47], [2016, 1.34], [2017, 1.39], [2018, 1.41], [2020, 1.34], [2022, 1.35], [2024, 1.38], [2026, 1.24]];
  const shareFor = (ovr, y) => lin(TABLE, ovr) * (y ? lin(PAYK, y) : 1);
  // 나이가 들면 앞으로의 내림세만큼 깎아 본다
  const ageCut = age => age <= 30 ? 0 : Math.min(4, age - 30) * 0.55 + Math.max(0, age - 34) * 0.9;
  // 시장 가치(연봉 요구액)
  function marketValue(p, y, age) {
    let v = p.ovr;
    if (age <= 24) v += (HM.P.guess(p, age) - p.ovr) * 0.35; // 시장도 실제 잠재력은 모른다
    v -= ageCut(age);
    let amt = cap(y) * shareFor(v, y);
    const yrs = p.yearsPro || 0;
    amt = Math.min(amt, maxSal(y, yrs));
    return Math.max(minSal(y, yrs), Math.round(amt / 10) * 10);
  }

  // ---------- 계약 ----------
  // contract = { amt: 기준 시즌 연봉, exp: 끝나는 시즌, sal?: 해마다 연봉, y0?: sal의 첫 시즌, o?: 해마다 옵션('T' 구단, 'P' 선수, '.' 없음), rookie?, tw?(투웨이) }
  function makeContract(y, amt, yrs, rate = 0, opt = '') {
    const c = { amt, exp: y + yrs - 1 };
    if (yrs > 1 && rate) { c.y0 = y; c.sal = []; for (let i = 0; i < yrs; i++) c.sal.push(Math.round(amt * (1 + rate * i) / 5) * 5); c.sal[0] = amt; }
    if (yrs > 1 && opt) { c.y0 = y; c.o = '.'.repeat(yrs - 1) + opt; }
    return c;
  }
  function salAt(c, y) {
    if (!c || y > c.exp || c.tw) return 0; // 투웨이 계약은 연봉 총액에 잡히지 않는다
    if (!c.sal) return c.amt;
    const i = y - c.y0;
    return c.sal[Math.max(0, Math.min(i, c.sal.length - 1))] || 0;
  }
  const optAt = (c, y) => c && c.o && y <= c.exp && y >= c.y0 && c.o[y - c.y0] !== '.' ? c.o[y - c.y0] || '' : '';
  // 기준 시즌이 바뀌면 amt를 그 시즌 연봉으로 맞춘다(이미 끝난 계약은 마지막 연봉을 남긴다)
  function sync(c, y) { if (c && c.sal) c.amt = salAt(c, Math.min(y, c.exp)); return c; }
  const totalOf = (c, y) => { let s = 0; for (let k = y; c && k <= c.exp; k++) s += salAt(c, k); return s; };
  // 1라운드 신인 계약: 4년(3·4년째 구단 옵션). 1995년 이전 지명은 신인 연봉표가 없어 조금 높게 잡는다
  function rookieDeal(pick, y) {
    const i = Math.min(30, Math.max(1, pick)) - 1, k = cap(y) / CAP[LAST] * (y < 1996 ? 1.25 : 1), yr = y >= 1999 || y < 1996 ? 4 : 3;
    const s1 = RS1[i] * k, sal = [s1, s1 * 1.05, s1 * 1.10, RS4[i] * k].slice(0, yr).map(v => Math.max(minSal(y, 0), r5(v)));
    return { amt: sal[0], exp: y + yr - 1, rookie: true, y0: y, sal, o: y >= 2006 ? '..TT' : y >= 1999 ? '...T' : '....'.slice(0, yr) };
  }
  // 2라운드 이후: 최저 연봉 2~3년
  function secondDeal(pick, y) {
    const yr = pick <= 45 ? 3 : 2, sal = [0, 1, 2].slice(0, yr).map(i => minSal(y + i, i));
    return { amt: sal[0], exp: y + yr - 1, y0: y, sal, o: y >= 2006 && yr === 3 ? '..T' : undefined };
  }
  const rookieScale = (pick, y) => pick > 30 ? minSal(y, 0) : rookieDeal(pick, y).amt;

  function payroll(G, tid, season) {
    let s = 0;
    const y = season ?? G.season;
    for (const pid in G.players) {
      const p = G.players[pid];
      if (p.tid === tid && p.contract && p.contract.exp >= y) s += salAt(p.contract, y);
    }
    return s + deadMoney(G, tid, y);
  }
  function deadMoney(G, tid, y) {
    let s = 0;
    for (const d of G.dead || []) if (d.tid === tid && d.exp >= y) s += salAt(d, y);
    return s;
  }
  // 계약·연봉 계산의 기준 시즌(오프시즌이면 다음 시즌)
  const capYear = G => G.phase === 'draft' || G.phase === 'resign' || G.phase === 'fa' ? G.season + 1 : G.season;

  // ---------- 사치세 ----------
  // 최근 네 시즌 가운데 세 번 이상 낸 팀은 누진 세율(2014-15부터)
  const repeater = (t, y) => y >= 2015 && (t.taxY || []).filter(k => k >= y - 4 && k < y).length >= 3;
  function taxRows(y, over, rep) {
    if (!hasTax(y) || !(over > 0)) return [];
    if (y < 2014) return [{ amt: over, rate: 1, tax: over }];
    const b = y >= 2026 ? from(TP, y, 0) : y === 2025 ? 5168 : 5000;
    const rate = i => y >= 2026 ? (rep ? [3, 3.25, 5.5, 6.75] : [1, 1.25, 3.5, 4.75])[Math.min(i, 3)] + Math.max(0, i - 3) * 0.5
      : [1.5, 1.75, 2.5, 3.25][Math.min(i, 3)] + Math.max(0, i - 3) * 0.5 + (rep ? 1 : 0);
    const rows = [];
    for (let i = 0, left = over; left > 0; i++, left -= b) { const a = Math.min(b, left); rows.push({ amt: a, rate: rate(i), tax: a * rate(i) }); }
    return rows;
  }
  const taxBill = (y, over, rep) => Math.round(taxRows(y, over, rep).reduce((s, r) => s + r.tax, 0));
  const taxFor = (G, tid, y, pay) => hasTax(y) ? taxBill(y, (pay ?? payroll(G, tid, y)) - taxLine(y), repeater(G.teams[tid], y)) : 0;

  // ---------- 예외 조항 ----------
  // t.exc: 이번 캡 연도에 쓴 예외와 오간 현금 / t.tpe: 트레이드 예외 [{a 금액, u 만료일, n 선수}] / t.baeY: 바이애뉴얼을 마지막으로 쓴 시즌
  function exc(G, tid, y = capYear(G)) {
    const t = G.teams[tid];
    if (!t.exc || t.exc.y !== y) {
      t.exc = { y, nt: t.mleUsed ? mle(y) : 0, tp: 0, room: 0, bae: 0, under: false, sent: 0, recv: 0, hard: 0 };
      delete t.mleUsed;
    }
    if (!t.tpe) t.tpe = [];
    if (t.tpe.length && t.tpe.some(e => e.u < G.date || e.a < 1)) t.tpe = t.tpe.filter(e => e.u >= G.date && e.a >= 1);
    return t.exc;
  }
  const TOOL = { min: '최저 연봉', bird: '버드 권리(자기 선수)', cap: '캡 여유', nt: '미드레벨 예외', tp: '사치세 팀 미드레벨', room: '룸 예외', bae: '바이애뉴얼 예외' };
  const toolName = (k, y) => k === 'nt' ? mleName(y) : TOOL[k] || k;
  // 팀이 지금 쓸 수 있는 계약 수단과 남은 금액
  function tools(G, tid, pay0) {
    const y = capYear(G), t = G.teams[tid], x = exc(G, tid, y), pay = pay0 ?? payroll(G, tid, y), room = cap(y) - pay, out = [];
    const a1 = apron1(y), a2 = apron2(y);
    const add = (k, left, full, why) => out.push({ k, name: toolName(k, y), left: Math.max(0, Math.round(left)), full, yrs: maxYears(k, y), why: why || '' });
    if (room > 0) add('cap', room, room);
    if (x.under) { if (roomMle(y)) add('room', roomMle(y) - x.room, roomMle(y)); }
    else {
      const ntLeft = mle(y) - x.nt - x.tp;
      if (y >= 2012) {
        add('nt', x.hard === 2 || pay >= a1 || x.tp > 0 ? 0 : Math.min(ntLeft, a1 - pay), mle(y), pay >= a1 ? '1차 에이프런을 넘어 쓸 수 없습니다' : x.nt >= mle(y) ? '다 썼습니다' : '');
        add('tp', x.nt > 0 ? 0 : pay >= a2 ? 0 : Math.min(tpMle(y) - x.tp, a2 - pay), tpMle(y), pay >= a2 ? '2차 에이프런을 넘어 쓸 수 없습니다' : x.nt > 0 ? '미드레벨 예외를 이미 썼습니다' : '');
      } else add('nt', ntLeft, mle(y));
      if (bae(y)) add('bae', t.baeY === y - 1 || pay >= a1 ? 0 : Math.min(bae(y) - x.bae, a1 - pay), bae(y), t.baeY === y - 1 ? '지난 시즌에 써서 올해는 없습니다(2년에 한 번)' : pay >= a1 ? '1차 에이프런을 넘어 쓸 수 없습니다' : '');
    }
    add('min', minSal(y), minSal(y));
    return out;
  }
  // 이 금액·기간으로 계약할 수 있는 방법. 없으면 false. o: { own 자기 선수, yp 경력, yrs 기간, pay 지금 연봉 총액 }
  function toolFor(G, tid, amt, o = {}) {
    const y = capYear(G), yrs = o.yrs || 1;
    if (amt <= minSal(y, o.yp) * 1.0001 && (yrs <= 2 || o.own)) return 'min';
    if (o.own) return 'bird';
    const pay = o.pay ?? payroll(G, tid, y), L = tools(G, tid, pay), at = k => L.find(e => e.k === k), can = k => { const e = at(k); return e && e.left >= amt && yrs <= e.yrs; };
    const x = G.teams[tid].exc, capL = at('cap');
    // 예외 조항 몫보다 여유가 크면 캡 여유부터, 아니면 예외부터 쓴다(예외를 남겨 두는 편이 이롭다)
    if (can('cap') && (x.under || y < 1999 || capL.left > mle(y) - x.nt + bae(y) * 0.5)) return 'cap';
    for (const k of ['bae', 'tp', 'nt', 'room']) {
      if (k === 'tp' && can('nt') && pay + amt <= taxLine(y)) continue; // 사치세선 아래면 큰 쪽을 쓴다
      if (can(k)) return k;
    }
    if (can('cap')) return 'cap';
    if (amt <= minSal(y, o.yp) * 1.0001) return 'min';
    return false;
  }
  function useTool(G, tid, k, amt) {
    const y = capYear(G), t = G.teams[tid], x = exc(G, tid, y);
    if (k === 'cap') { if (y >= 1999) { x.under = true; t.tpe = []; } }
    else if (k === 'nt') { x.nt += amt; if (y >= 2012) x.hard = 1; }
    else if (k === 'tp') { x.tp += amt; if (y >= 2024 && !x.hard) x.hard = 2; }
    else if (k === 'room') x.room += amt;
    else if (k === 'bae') { x.bae += amt; t.baeY = y; if (y >= 2012) x.hard = 1; }
  }

  // ---------- 트레이드 연봉 맞추기 ----------
  // 캡을 넘는 팀이 out만큼 보내고 받을 수 있는 최대 연봉. tight: 1차 에이프런 위, taxed: 사치세 팀
  function matchMax(y, out, tight, taxed) {
    if (!hasCap(y)) return Infinity;
    if (y >= 2024) {
      if (tight) return y === 2024 ? out * 1.1 : out;
      const m = from(MID, y, 0);
      return out <= m - 250 ? out * 2 + 250 : out <= 4 * (m - 250) ? out + m : out * 1.25 + 250;
    }
    if (y >= 2012) {
      if (taxed) return out * 1.25 + 100;
      const lo = y >= 2018 ? 6533 : 9800;
      return out <= lo ? out * (y >= 2018 ? 1.75 : 1.5) + 100 : out <= 19600 ? out + 5000 : out * 1.25 + 100;
    }
    return out * (y >= 2006 ? 1.25 : 1.15) + Math.min(100, cap(y) * 0.005);
  }
  // 규정 화면용: 보내는 연봉 구간마다 받을 수 있는 최대 연봉
  function matchRows(y) {
    const M = k => `$${+(k / 1000).toFixed(2)}M`;
    if (!hasCap(y)) return [['제한 없음', '맞추지 않아도 됩니다']];
    if (y >= 2024) { const m = from(MID, y, 0); return [[`${M(m - 250)}까지`, '200% + $250K'], [`${M(m - 250)} ~ ${M(4 * (m - 250))}`, `보낸 연봉 + ${M(m)}`], [`${M(4 * (m - 250))} 넘게`, '125% + $250K'], ['1차 에이프런을 넘는 구단', y === 2024 ? '110%' : '100%']]; }
    if (y >= 2012) { const lo = y >= 2018 ? 6533 : 9800; return [[`${M(lo)}까지`, `${y >= 2018 ? 175 : 150}% + $100K`], [`${M(lo)} ~ $19.6M`, '보낸 연봉 + $5M'], ['$19.6M 넘게', '125% + $100K'], ['사치세를 내는 구단', '125% + $100K']]; }
    return [['금액과 상관없이', `${y >= 2006 ? 125 : 115}% + ${U.money(Math.min(100, cap(y) * 0.005))}`]];
  }
  const matchTxt = (y, tight) => !hasCap(y) ? '샐러리캡이 없던 때라 연봉을 맞추지 않아도 됩니다'
    : y >= 2024 ? (tight ? `1차 에이프런을 넘는 팀은 보내는 연봉의 ${y === 2024 ? 110 : 100}%까지만 받을 수 있습니다` : '보내는 연봉의 200%(적을 때)에서 125%(많을 때)까지 받을 수 있습니다')
      : y >= 2018 ? '보내는 연봉의 175%(적을 때)에서 125%(많을 때)까지, 사치세 팀은 125%까지' : y >= 2012 ? '보내는 연봉의 150%(적을 때)에서 125%(많을 때)까지, 사치세 팀은 125%까지' : `보내는 연봉의 ${y >= 2006 ? 125 : 115}%까지`;
  // 한 팀의 지금 형편(트레이드 검사용)
  const MXK = ['nt', 'room', 'bae'];
  function side(G, tid, y = capYear(G)) {
    const t = G.teams[tid], x = exc(G, tid, y), b = tid === G.userTid ? budget(G) : null, pay = payroll(G, tid, y);
    // 2024-25부터는 미드레벨·바이애뉴얼·룸 예외로도 트레이드 선수를 받는다(올해 연봉과 남은 기간이 예외 한도 안일 때)
    const mx = y >= 2025 ? tools(G, tid, pay).filter(e => MXK.includes(e.k) && e.left > 0).map(e => ({ k: e.k, a: e.left, n: e.yrs, name: e.name })).sort((p, q) => p.a - q.a) : [];
    return { tid, y, pay, cap: cap(y), tax: taxLine(y), a1: apron1(y), a2: apron2(y), hard: x.hard, tpe: t.tpe, mx, bud: b && b.y === y ? b.pay : undefined };
  }
  const sum = a => { let s = 0; for (const v of a) s += v; return s; };
  const max0 = a => { let m = 0; for (const v of a) if (v > m) m = v; return m; };
  // outs/ins: 연봉 배열. 규정에 맞는지, 어떤 방법으로 받는지, 새 트레이드 예외가 생기는지
  // yrs: 받는 선수들의 남은 계약 연수(예외 조항으로 받을 때의 기간 제한)
  function fits(T, outs, ins, noTpe, yrs) {
    const y = T.y, out = sum(outs), inn = sum(ins), after = T.pay - out + inn, r = { ok: true, out, inn, after, how: 'match', use: [], make: 0, max: Infinity, code: '' };
    const bad = code => { r.ok = false; r.code = code; return r; };
    if (inn > out) {
      if (T.bud !== undefined && after > T.bud) return bad('bud');
      if (T.hard && after > (T.hard === 1 ? T.a1 : T.a2)) return bad('hard');
    }
    if (!hasCap(y)) { r.how = 'free'; return r; }
    if (after <= T.cap) { r.how = 'cap'; return r; }
    const tight = y >= 2024 && after > T.a1, big = max0(outs);
    if (y >= 2025 && after > T.a2 && outs.length > 1 && max0(ins) > big) return bad('agg');
    r.max = matchMax(y, out, tight, after > T.tax);
    if (inn > r.max) {
      // 트레이드 예외로 받을 수 있는 선수를 뺀 나머지가 맞으면 된다
      const pad = y >= 2024 && !tight ? 250 : 100, list = noTpe ? [] : T.tpe.filter(e => !tight || e.u >= `${y}-07-01`).map(e => ({ e, left: e.a + pad })).concat(tight || !T.mx ? [] : T.mx.map(e => ({ e, left: e.a, n: e.n })));
      let best = null;
      const go = (i, rest, used) => {
        if (best && used.length >= best.length) return;
        if (rest <= r.max) { best = used.slice(); return; }
        if (i >= order.length) return;
        const v = order[i].v;
        for (const c of list) if (c.left >= v && (!c.n || order[i].n <= c.n)) { c.left -= v; used.push({ e: c.e, amt: v }); go(i + 1, rest - v, used); used.pop(); c.left += v; }
        go(i + 1, rest, used);
      };
      const order = ins.map((v, i) => ({ v, n: yrs && yrs[i] || 1 })).sort((a, b) => b.v - a.v);
      if (list.length) go(0, inn, []);
      if (!best) return bad('sal');
      r.use = best; r.how = best.some(u => u.e.k) ? 'exc' : 'tpe';
    }
    const matched = inn - sum(r.use.map(u => u.amt));
    if (matched < out && T.pay > T.cap) { const m = Math.min(out - matched, big); if (m >= T.cap * 0.0005) r.make = Math.round(m); }
    return r;
  }
  // inn을 받으려면 적어도 얼마를 보내야 하나
  function matchNeed(T, inn) {
    let lo = 0, hi = inn;
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (fits(T, m ? [m] : [], [inn], true).ok) hi = m; else lo = m; }
    return hi;
  }
  const whyTxt = (T, r) => ({
    bud: `구단이 정한 연봉 예산(${U.money(T.bud)})을 넘습니다`,
    hard: `이번 시즌 넘을 수 없는 ${T.hard === 1 ? '1차' : '2차'} 에이프런 하드캡(${U.money(T.hard === 1 ? T.a1 : T.a2)})에 걸립니다`,
    agg: '2차 에이프런을 넘는 팀은 여러 선수의 연봉을 합쳐 더 비싼 선수를 받을 수 없습니다',
    sal: `받는 연봉 ${U.money(r.inn)}이 한도 ${U.money(r.max)}를 넘습니다(${matchTxt(T.y, T.y >= 2024 && r.after > T.a1)})`,
  })[r.code] || '';
  // 현금: 보내는 쪽 send, 받는 쪽 recv. 문제가 있으면 까닭
  function cashErr(G, tid, send, recv, after) {
    const y = capYear(G), x = exc(G, tid, y), lim = cashLimit(y);
    if (send > 0) {
      if (y >= 2025 && after > apron2(y)) return '2차 에이프런을 넘는 팀은 트레이드에 현금을 보낼 수 없습니다';
      if (send < cashMin(y)) return `현금은 ${U.money(cashMin(y))} 이상이어야 합니다`;
      if (x.sent + send > lim) return `이번 시즌 보낼 수 있는 현금 한도(${U.money(lim)})를 넘습니다. 남은 한도 ${U.money(lim - x.sent)}`;
      if (tid === G.userTid) { const b = budget(G); if (b && send > b.cash) return `구단이 맡긴 트레이드 현금(${U.money(b.cash)})보다 많습니다`; }
    }
    if (recv > 0 && x.recv + recv > lim) return `이번 시즌 받을 수 있는 현금 한도(${U.money(lim)})를 넘습니다. 남은 한도 ${U.money(lim - x.recv)}`;
    return '';
  }
  // 이 트레이드로 새로 걸리는 하드캡(1: 1차 에이프런, 2: 2차 에이프런, 0: 없음)
  function hardNew(T, r, send) {
    if (T.y < 2024 || T.hard === 1) return 0;
    const one = r.how !== 'cap' && r.how !== 'free' && (r.inn > r.out && r.how === 'match' || r.use.some(u => u.e.k ? u.e.k !== 'room' : u.e.u < `${T.y}-07-01`));
    return one ? 1 : send && T.y >= 2025 && !T.hard ? 2 : 0;
  }
  // 트레이드 뒤 돈 정리: 예외 사용·생성, 현금, 하드캡
  function settleTrade(G, tid, r, send, recv, outNames) {
    const y = capYear(G), t = G.teams[tid], x = exc(G, tid, y), res = { made: 0, used: 0 }, hard = hardNew({ y, hard: x.hard }, r, send);
    for (const u of r.use) { if (u.e.k) useTool(G, tid, u.e.k, u.amt); else u.e.a = Math.max(0, u.e.a - u.amt); res.used += u.amt; }
    if (hard) x.hard = hard;
    if (r.make && hasCap(y)) { t.tpe.push({ a: r.make, u: U.addDays(G.date, 365), n: outNames }); res.made = r.make; if (t.tpe.length > 14) t.tpe.sort((a, b) => b.a - a.a).length = 14; }
    // 캡 여유로만 받을 수 있던 트레이드: 그 팀은 이제 캡 여유를 쓰는 팀이다(예외 조항은 포기한 것으로 본다)
    if (r.how === 'cap' && y >= 1999 && !x.under && !x.nt && !x.tp && !x.bae && r.inn > matchMax(y, r.out, false, false)) { x.under = true; t.tpe = []; }
    if (send) { x.sent += send; t.cash = (t.cash || 0) - send; }
    if (recv) { x.recv += recv; t.cash = (t.cash || 0) + recv; }
    if (tid === G.userTid) { const b = budget(G); b.cash = Math.max(0, b.cash - send + recv); }
    return res;
  }

  // ---------- 구단 예산(이사회가 감독에게 맡기는 돈) ----------
  // 이사회는 규정의 선(캡, 사치세선, 1·2차 에이프런)에 맞춰 상한을 정한다
  function lines(y) {
    const c = cap(y), lv = lin(LEVEL, y), T = hasTax(y) ? taxLine(y) : c * lv, A1 = apron1(y) < Infinity ? apron1(y) : Math.max(T * 1.045, c * lv * 1.05), A2 = apron2(y) < Infinity ? apron2(y) : Math.max(A1 * 1.058, c * lv * 1.17);
    const tx = hasTax(y), a1 = y >= 2012, a2 = y >= 2024;
    return [
      { v: c * 1.08, t: '샐러리캡보다 조금 위까지' }, { v: T * 0.97, t: tx ? '사치세선 아래로 여유 있게' : '리그 평균쯤' }, { v: T, t: tx ? '사치세선까지' : '리그 평균보다 조금 위까지' },
      { v: A1, t: a1 ? '1차 에이프런까지(사치세 감수)' : tx ? '사치세를 조금 내더라도' : '상위권 구단 수준까지' }, { v: A2, t: a2 ? '2차 에이프런까지(사치세 감수)' : tx ? '사치세를 꽤 내더라도' : '리그 최상위 수준까지' },
      { v: A2 * 1.05, t: a2 ? '2차 에이프런을 넘어서도' : '돈을 아끼지 않고' },
    ].map(l => ({ v: Math.round(l.v / 10) * 10, t: l.t }));
  }
  function budgetLevel(G, tid, y, lv) {
    const t = G.teams[tid], conf = tid === G.userTid ? G.board.conf : 60;
    return U.clamp(Math.round((lv || 3) - 1 + ((t.pop ?? 0.5) - 0.55) * 2 + (conf - 60) / 40 + U.clamp((t.cash || 0) / cap(y), -0.5, 0.5) * 0.8), 0, 5);
  }
  const lvOf = G => G.board && G.board.exp ? G.board.exp.lv : 3;
  function setBudget(G, y, lv = lvOf(G)) {
    const t = G.teams[G.userTid], i = budgetLevel(G, t.tid, y, lv), l = lines(y)[i], held = payroll(G, t.tid, y);
    const n = Object.values(G.players).filter(p => p.tid === t.tid && p.contract && p.contract.exp >= y).length;
    // 이미 맺은 계약과 13명을 채우는 최저 계약은 언제나 인정한다
    const need = held + Math.max(0, 13 - n) * minSal(y), pay = Math.round(Math.max(l.v, need) / 10) * 10;
    const share = U.clamp(0.35 + 0.45 * (t.pop ?? 0.5) + (G.board.conf - 60) / 200 + i * 0.03, 0.25, 1);
    const cash = Math.max(0, Math.round(Math.min(cashLimit(y) * share, cashLimit(y) - exc(G, t.tid, y).sent) / 50) * 50);
    t.budget = { y, pay, cash, i, txt: l.t, over: need > l.v, pay0: pay, cash0: cash, asked: {} };
    return t.budget;
  }
  // 새 시즌 목표가 정해지면 다시 본다: 줄이지는 않고, 더 높은 선이 맞으면 올린다
  function reviewBudget(G, lv) {
    const y = capYear(G), t = G.teams[G.userTid];
    if (!t.budget || t.budget.y !== y) { setBudget(G, y, lv); return { up: 0 }; }
    const b = t.budget, i = budgetLevel(G, t.tid, y, lv), l = lines(y)[i];
    if (i <= b.i || l.v <= b.pay) return { up: 0 };
    const up = l.v - b.pay; b.pay = l.v; b.pay0 = l.v; b.i = i; b.txt = l.t;
    return { up };
  }
  // 지명한 신인의 계약처럼 감독이 피할 수 없는 연봉은 예산에서 인정한다
  function coverBudget(G) { const b = budget(G), p = payroll(G, G.userTid, b.y); if (p > b.pay) { b.pay = p; b.over = true; } }
  // 하드캡에 걸린 시즌에 더 늘릴 수 있는 연봉(걸리지 않았으면 Infinity)
  function hardRoom(G, tid, y = capYear(G), pay) { const x = exc(G, tid, y); return x.hard ? Math.max(0, (x.hard === 1 ? apron1(y) : apron2(y)) - (pay ?? payroll(G, tid, y))) : Infinity; }
  function budget(G) {
    const t = G.teams[G.userTid], y = capYear(G);
    if (!t) return null;
    if (!t.budget || t.budget.y !== y) setBudget(G, y);
    return t.budget;
  }
  // AI 구단이 감당하는 연봉 상한
  function payLimit(G, tid, y = capYear(G)) {
    if (tid === G.userTid) { const b = budget(G); return b.y === y ? b.pay : lines(y)[2].v; }
    const t = G.teams[tid], i = t.strategy === 'contend' ? (t.pop >= 0.7 ? 4 : 3) : t.strategy === 'rebuild' ? 1 : 2;
    return lines(y)[i].v - (i === 2 && hasTax(y) ? 2 * minSal(y, 3) : 0); // 사치세를 내지 않으려는 구단은 최저 연봉 두 명 몫을 남겨 둔다
  }
  // 증액 요청이 받아들여질 가능성: 성적, 신뢰도, 시장 크기, 이미 받은 예산
  function askChance(G, kind) {
    const b = budget(G), t = G.teams[G.userTid], r = t.seasons[G.season] || {}, n = (r.w || 0) + (r.l || 0), wp = n >= 10 ? r.w / n - 0.5 : ((t.preRank ? 1 - t.preRank / G.teams.length : 0.5) - 0.5) * 0.5;
    return U.clamp(0.42 + (G.board.conf - 60) / 80 + wp * 0.9 + ((t.pop ?? 0.5) - 0.55) * 0.4 - (kind === 'pay' && b.i >= 4 ? 0.25 : 0), 0.05, 0.92);
  }
  // 증액 요청(시즌에 한 번): 성적과 신뢰가 좋으면 다음 선까지 올려 준다
  function askBudget(G, kind) {
    const b = budget(G), y = b.y;
    if (b.asked[kind]) return { ok: false, done: true };
    const p = askChance(G, kind), ok = Math.random() < p;
    b.asked[kind] = ok ? 'yes' : 'no';
    if (!ok) { G.board.conf = U.clamp(G.board.conf - 2, 0, 100); return { ok: false, p }; }
    if (kind === 'cash') { const x = exc(G, G.userTid, y), add = Math.max(0, Math.min(Math.round(cashLimit(y) * 0.35 / 50) * 50, cashLimit(y) - x.sent - b.cash)); b.cash += add; return { ok: true, add, p }; }
    const next = lines(y).find(l => l.v > b.pay + 100), to = Math.max(b.pay + Math.round(cap(y) * 0.03 / 10) * 10, next ? next.v : 0), add = Math.min(to - b.pay, Math.round(cap(y) * 0.07 / 10) * 10);
    b.pay += add; b.extra = (b.extra || 0) + add;
    return { ok: true, add, p };
  }
  // 예산 조정: 연봉 예산과 트레이드 현금을 서로 옮긴다. d > 0이면 연봉 → 현금
  function shiftRange(G) {
    const b = budget(G), y = b.y, x = exc(G, G.userTid, y), room = b.pay - payroll(G, G.userTid, y);
    return { lo: -b.cash, hi: Math.max(0, Math.min(room, cashLimit(y) - x.sent - b.cash)) };
  }
  function shiftBudget(G, d) {
    const b = budget(G), { lo, hi } = shiftRange(G), v = Math.round(U.clamp(d, lo, hi));
    b.pay -= v; b.cash += v;
    return v;
  }

  // ---------- 구단 살림 ----------
  // 구단 평균 수입과 그 가운데 전국 중계권 분배금(캡 대비, 공개된 리그 수입으로 본 추정)
  const REV = [[1978, 1.9], [1988, 1.9], [1995, 2.25], [2005, 2.4], [2011, 2.25], [2016, 2.8], [2019, 2.87], [2022, 2.92], [2024, 2.8], [2026, 2.95]];
  const TV = [[1978, 0.28], [1986, 0.42], [1990, 0.58], [1998, 0.64], [2003, 0.6], [2009, 0.53], [2016, 0.47], [2017, 0.86], [2019, 0.87], [2025, 0.74], [2026, 0.92], [2036, 1.02]];
  const market = t => 0.35 + 0.95 * (t.pop ?? 0.5) + 0.35 * (t.hype ?? 0.5);
  function ledger(G, tid, y = G.season) {
    const t = G.teams[tid], c = cap(y), m = market(t) / (U.avg(G.teams.map(market)) || 1), rest = (lin(REV, y) - lin(TV, y)) * c, k = U.clamp((y - 1985) / 20, 0, 1), x = t.exc && t.exc.y === y ? t.exc : { sent: 0, recv: 0 };
    const w = [0.55 - 0.25 * k, 0.08 + 0.13 * k, 0.2 - 0.05 * k, 0.17 + 0.17 * k], gate = rest * w[0] * m;
    const home = y === G.season ? G.schedule.filter(g => g.type === 'po' && g.h === tid && g.played).length : 0;
    const pay = payroll(G, tid, y), over = hasTax(y) ? Math.max(0, pay - taxLine(y)) : 0, tax = taxBill(y, over, repeater(t, y));
    const taxes = hasTax(y) ? G.teams.map(q => taxFor(G, q.tid, y)) : [], payers = taxes.filter(v => v > 0).length, pool = U.sum(taxes);
    const L = {
      tv: lin(TV, y) * c, gate, spon: rest * w[1] * m, local: rest * w[2] * m, etc: rest * w[3] * m, po: home * gate / 41 * 1.8,
      share: rest * (1 - m) * (y >= 2012 ? 0.25 : 0.06), taxShare: tax || !payers ? 0 : pool * (y >= 2012 ? 0.5 : 1) / Math.max(1, G.teams.length - payers), cashIn: x.recv,
      pay, tax, floor: Math.max(0, floorPay(y) - pay), opex: lin(REV, y) * c * (0.2 + 0.11 * m), cashOut: x.sent,
    };
    for (const q in L) L[q] = Math.round(L[q]);
    L.rev = L.tv + L.gate + L.spon + L.local + L.etc + L.po + L.share + L.taxShare + L.cashIn;
    L.exp = L.pay + L.tax + L.floor + L.opex + L.cashOut;
    L.net = L.rev - L.exp; L.perGame = Math.round(gate / 41); L.payers = payers; L.pool = Math.round(pool);
    return L;
  }

  // 현금의 값어치(트레이드 셈용): 리그 한도만큼의 현금이면 2라운드 상위 지명권쯤
  const cashValue = (y, k) => k / cap(y) * 15;

  HM.Fin = {
    cap, hasCap, hasTax, minSal, maxSal, taxLine, apron1, apron2, mle, mleName, tpMle, roomMle, bae, cashLimit, cashMin, floorPay, raise, maxYears, shareFor, marketValue,
    makeContract, salAt, optAt, sync, totalOf, rookieDeal, secondDeal, rookieScale, payroll, deadMoney, capYear, repeater, taxRows, taxBill, taxFor,
    exc, tools, toolFor, useTool, toolName, matchMax, matchRows, matchTxt, matchNeed, side, fits, whyTxt, cashErr, settleTrade, cashValue,
    lines, setBudget, reviewBudget, coverBudget, hardNew, hardRoom, budget, payLimit, askChance, askBudget, shiftRange, shiftBudget, ledger, market,
  };
})();
