// 채팅에서 내 말 알아듣기: 한글로 쓴 선수 이름 찾기, 말뜻(인사·응원·질문…) 가리기
// 이름은 소리로 견준다. 영어 이름과 한글을 소리 단위로 쪼개 나란히 놓고 어긋나는 만큼 벌점을 매겨, 벌점이 아주 작을 때만 이름으로 본다.
// (닿소리만 견주면 "나이스"가 Nance, "배고프다"가 Booker가 된다)
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const L = HM.L, Sim = HM.Sim, P = HM.P;
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[.’']/g, '');

  // ---------- 한글을 소리 단위로 ----------
  const ON = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', VO = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', CO = ' ㄱㄱㄱㄴㄴㄴㄷㄹㄹㄹㄹㄹㄹㄹㄹㅁㅂㅂㅅㅅㅇㅈㅊㅋㅌㅍㅎ', JO = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const SPLIT = { ㅑ: 'yㅏ', ㅒ: 'yㅐ', ㅕ: 'yㅓ', ㅖ: 'yㅔ', ㅛ: 'yㅗ', ㅠ: 'yㅜ', ㅘ: 'wㅏ', ㅙ: 'wㅐ', ㅚ: 'wㅔ', ㅝ: 'wㅓ', ㅞ: 'wㅔ', ㅟ: 'wㅣ', ㅢ: 'ㅣ' };
  // 단위: [종류(C 닿소리, V 홀소리, G 미끄러지는 소리 w·y), 글자, 빼도 되는 벌점]. 받침은 앞에 _를 붙인다
  function koUnits(w) {
    const out = []; let prev = '';
    for (const ch of w) {
      const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) return null;
      const on = ON[Math.floor(c / 588)], vo = VO[Math.floor(c % 588 / 28)], co = CO[c % 28]; if (!' ㄱㄴㄹㅁㅂㅅㅇ'.includes(JO[c % 28])) return null; // 외래어 이름의 받침은 이 일곱 가지뿐이다(있어·먹고 같은 말이 걸러진다)
      const sp = SPLIT[vo] || vo, v = sp.slice(-1), g = sp.length > 1 ? sp[0] : '', open = on === 'ㅇ' && out.length > 0 && prev === 'V';
      if (on !== 'ㅇ') out.push(['C', on, on === 'ㄹ' && prev === '_ㄹ' ? 0 : 1.3]);
      if (on === 'ㅇ' && prev[0] === '_' && prev !== '_ㅇ') out.push(['B', '', 0.25]); // 받침 뒤에 바로 홀소리: 이름에서는 드물다(들어가, 비울게)
      if (g) out.push(['G', g, g === 'y' ? 0.1 : out.length ? 0.15 : 0.3]);
      out.push(['V', v, v === 'ㅡ' ? 0 : open && (v === 'ㅣ' || v === 'ㅜ') ? 0.2 : open && v === 'ㅓ' ? 0.15 : 'ㅈㅊ'.includes(on) && (v === 'ㅣ' || v === 'ㅜ') ? 0.12 : on === 'ㅅ' && (g === 'y' || v === 'ㅣ') ? 0.3 : 0.9, open]);
      prev = 'V'; if (co !== ' ') { out.push(['C', '_' + co, 1.3]); prev = '_' + co; }
    }
    return out;
  }

  // ---------- 영어 이름을 소리 단위로 ----------
  const M = s => Object.fromEntries(s.split(' ').map(x => { const k = x[0] === '_' ? x.slice(0, 2) : x[0]; return [k, +x.slice(k.length) || 0]; }));
  const CONS = {
    b: M('ㅂ ㅃ.3 _ㅂ'), p: M('ㅍ ㅂ.25 ㅃ.1 _ㅂ _ㅍ'), v: M('ㅂ _ㅂ.1'), f: M('ㅍ ㅎ.2 _ㅂ.1 _ㅍ'), m: M('ㅁ _ㅁ'), n: M('ㄴ _ㄴ _ㅇ.35'), N: M('ㄴ _ㄴ _ㅇ'), d: M('ㄷ ㄸ.2 ㅈ.3 _ㅅ.1 _ㄷ'), t: M('ㅌ ㄷ.3 ㄸ.2 ㅊ.25 _ㅅ _ㄷ.1 _ㅌ'),
    s: M('ㅅ ㅆ ㅈ.1 _ㅅ.1'), z: M('ㅈ ㅅ.15 ㅊ.2 _ㅅ.2'), k: M('ㅋ ㄱ.3 ㄲ.1 _ㄱ _ㅋ'), g: M('ㄱ ㄲ.1 _ㄱ'), G: M('ㅈ ㄱ.1 _ㅅ.1 _ㄱ.1'), j: M('ㅈ ㅎ.3'), l: M('ㄹ _ㄹ'), r: M('ㄹ _ㄹ.3'), h: M('ㅎ'),
    C: M('ㅊ ㅋ.15 ㅅ.25 _ㅅ.2 _ㄱ.2'), S: M('ㅅ ㅆ.1'), T: M('ㅅ ㅆ ㄷ ㅌ ㄸ.1 _ㅅ.1'), Z: M('ㅈ ㅊ ㅅ.2'), c: M('ㅅ ㅆ ㅋ.3'),
  };
  const VOW = { a: M('ㅏ ㅐ ㅔ.1 ㅓ ㅗ.3 ㅡ.35'), e: M('ㅔ ㅣ.05 ㅓ ㅐ ㅡ.1 ㅏ.4'), i: M('ㅣ ㅏ.45 ㅓ.3 ㅡ.3 ㅔ.4'), o: M('ㅗ ㅓ ㅏ ㅜ.2 ㅡ.25'), u: M('ㅓ ㅜ ㅏ.15 ㅡ.3 ㅗ.3 ㅣ.4'), y: M('ㅣ ㅏ.45 ㅡ.3') };
  const DIPH = { ㅏㅣ: 'i y ie ei ai uy ye ay ir yr', ㅔㅣ: 'a ai ay ei ey ea e', ㅐㅣ: 'a ai ay', ㅗㅜ: 'o oa ow ou oe', ㅏㅜ: 'ou ow au ao', ㅗㅣ: 'oi oy', ㅣㅓ: 'ear eer ier eir ia', ㅔㅓ: 'er air ear ar aire are', ㅜㅓ: 'oor our oore', ㅣㅏ: 'ia', ㅣㅗ: 'io eo', ㅣㅔ: 'ie' }; // 한글 두 글자가 한 소리인 것
  for (const k in DIPH) DIPH[k] = new Set(DIPH[k].split(' '));
  const TAILE = M('ㅡ ㅔ.05 ㅣ.1 ㅐ.3 ㅓ.5 ㅏ.5'); // 낱말 끝의 소리 안 나는 e
  const PAIR = {
    oo: M('ㅜ ㅗ.1 ㅓ.3'), ou: M('ㅏ ㅜ ㅗ ㅓ'), ow: M('ㅏ ㅗ ㅜ.2'), au: M('ㅗ ㅏ ㅓ'), aw: M('ㅗ ㅓ ㅏ.2'), ea: M('ㅣ ㅔ ㅓ ㅏ.3 ㅐ.1'), ee: M('ㅣ ㅔ.3'), ei: M('ㅣ ㅔ.1 ㅏ.3'), eo: M('ㅗ ㅔ ㅓ.1 ㅣ.2'), ey: M('ㅣ ㅔ.2 ㅐ.3'), ay: M('ㅔ.2 ㅐ.3 ㅏ.3 ㅣ.4'), ai: M('ㅔ.2 ㅏ.3 ㅐ.2 ㅣ.4'), oa: M('ㅗ'), oe: M('ㅗ ㅜ ㅔ.2'),
    oi: M('ㅗ.1 ㅏ.3'), oy: M('ㅗ.3 ㅏ.4'), ew: M('ㅜ'), eu: M('ㅜ ㅔ.1 ㅗ.3'), ue: M('ㅜ ㅔ ㅣ.1'), ui: M('ㅜ ㅣ'), uy: M('ㅏ ㅜ.2'), ie: M('ㅣ ㅏ ㅔ.1'), 'ü': M('ㅜ ㅣ'), 'ö': M('ㅗ ㅔ ㅓ.1'),
  };
  const CODA = { a: M('ㅏ ㅓ'), e: M('ㅓ ㅔ.3 ㅡ.1'), i: M('ㅓ ㅣ.2'), o: M('ㅗ ㅓ'), u: M('ㅓ ㅜ.1'), y: M('ㅓ ㅣ.2') }; // 뒤에 r이 오는 홀소리
  const isV = c => c !== undefined && 'aeiouyüö'.includes(c);
  const cache = new Map();
  function enUnits(name) {
    const hit = cache.get(name); if (hit) return hit;
    let s = name.toLowerCase().normalize('NFC'); const slav = /[čćžšđ]/.test(s), out = [], C = (m, k, t) => out.push(['C', CONS[m], k === undefined ? 1.3 : k, t || m]);
    s = s.replace(/[čćç]/g, 'C').replace(/š|ş/g, 'S').replace(/ž/g, 'Z').replace(/đ/g, 'j').replace(/ğ/g, '').replace(/ı/g, 'i').replace(/ñ/g, 'ny').replace(/ø/g, 'ö').replace(/æ/g, 'ae').replace(/ß/g, 's');
    s = [...s].map(c => 'üöCSZ'.includes(c) ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('').replace(/[^a-züöCSZ]/g, '');
    let i = 0;
    if (/^mc[a-z]/.test(s)) { C('m'); out.push(['V', M('ㅐ ㅏ.05 ㅓ.1'), 0, 1]); C('k', 0.3); i = 2; }
    else if (/^kn/.test(s)) { C('k', 0); i = 1; } else if (s[0] === 's' && /[aeiouy]/.test(s[1])) { out.push(['C', M('ㅅ ㅆ'), 1.3, 's']); i = s[1] === s[0] ? 2 : 1; } else if (/^wr/.test(s)) i = 1; else if (/^ps/.test(s)) i = 1;
    while (i < s.length) {
      const c = s[i], n = s[i + 1], r3 = s.slice(i, i + 3), r2 = s.slice(i, i + 2), last = k => i + k >= s.length;
      if (r2 === 'ew' && isV(s[i + 2])) { out.push(['V', M('ㅜ ㅣ.1 ㅔ.1 ㅓ.1'), 0.7, 1, 'ew'], ['G', 'w', 0]); i += 2; continue; } // 루이스, 유잉, 스프리웰
      if (isV(c) && !(c === 'y' && isV(n))) { // 홀소리 묶음
        let j = i + 1; while (j < s.length && (isV(s[j]) && !(s[j] === 'y' && isV(s[j + 1])) || s[j] === 'w' && !isV(s[j + 1]))) j++;
        const g = s.slice(i, j), r = s[j] === 'r' && (!isV(s[j + 1]) || s.slice(j + 1) === 'e') && s[j + 1] !== 'r';
        let m = PAIR[g] || null; if (!m) { m = {}; for (const ch of g) for (const [k, v] of Object.entries(VOW[ch] || PAIR[ch] || {})) m[k] = Math.min(m[k] ?? 9, v); }
        if (r && g.length === 1 && CODA[g]) m = CODA[g];
        const end = j >= s.length, mute = g === 'e' && end && out.some(x => x[0] === 'V'); if (mute) m = TAILE;
        out.push(['V', m, mute ? 0 : g === 'e' && /^(s|d)$/.test(s.slice(j)) ? 0.1 : g === 'e' ? 0.35 : 0.7, g.length, r ? g + 'r' : g]); i = j; continue;
      }
      if (c === 'w') { if (n === 'h') { C('h', 0); i++; } out.push(['G', 'w', n === 'u' || n === 'o' ? 0.1 : 0.3]); i++; continue; }
      if (c === 'y') { out.push(['G', 'y', 0.2]); i++; continue; }
      if (r3 === 'sch') { C('S'); i += 3; continue; } if (r3 === 'tch') { C('C'); i += 3; continue; }
      if (r2 === 'dg' && /[eiy]/.test(s[i + 2] || '')) { C('G'); i += 2; continue; }
      if (r2 === 'ch') { C('C'); i += 2; continue; } if (r2 === 'sh') { C('S'); i += 2; continue; } if (r2 === 'zh') { C('Z'); i += 2; continue; }
      if (r2 === 'th') { C('T'); i += 2; continue; } if (r2 === 'ph') { C('f'); i += 2; continue; } if (r2 === 'gh' && s[i - 1] !== 'n') { C('g', 0); i += 2; continue; }
      if (r2 === 'ck') { C('k'); i += 2; continue; } if (r2 === 'qu') { C('k'); out.push(['G', 'w', 0.1]); i += 2; continue; }
      if (r2 === 'tz' || r2 === 'ts' && isV(s[i + 2]) || (r2 === 'ds' || r2 === 'ts') && last(2) || r2 === 'dz') { C('Z'); i += 2; continue; }
      if (c === 'x') { C('k', i ? 0.4 : 0); C('s'); i += n === 's' ? 2 : 1; continue; }
      const dbl = n === c ? 1 : 0, nx = s[i + 1 + dbl], pv = s[i - 1];
      if (c === 'c') { /[eiy]/.test(nx || '') ? C('c') : C('k'); }
      else if (c === 'q') C('k');
      else if (c === 'g') C(/[eiy]/.test(nx || '') ? 'G' : 'g', pv === 'n' ? nx && isV(nx) ? 0.4 : 0 : 1.3);
      else if (c === 'n') C(/[gkcqx]/.test(nx || '') ? 'N' : 'n');
      else if (c === 'j') out.push(['C', CONS.j, 1.3, 'j', slav]);
      else if (c === 'h') C('h', i ? 0.1 : 0.6);
      else if (c === 'r') C('r', nx === undefined || !isV(nx) || s.slice(i + 1) === 'e' ? 0 : 1.3);
      else if (c === 'l') C('l', nx === 'k' ? 0.05 : nx && /[mfv]/.test(nx) ? 0.1 : 1.3);
      else if (c === 't') C('t', nx === undefined ? 0.4 : pv === 's' && nx === 'l' ? 0.1 : 1.3);
      else if (c === 'd') C('d', nx !== undefined && !isV(nx) && pv === 'n' ? 0.4 : 1.3);
      else if (c === 'p') C('p', pv === 'm' && nx && !isV(nx) ? 0.15 : 1.3);
      else if (c === 'b') C('b', pv === 'm' && (nx === undefined || !isV(nx) || nx === 'e' && i + 2 + dbl >= s.length) ? 0.1 : 1.3);
      else if (CONS[c]) C(c);
      i += 1 + dbl;
    }
    cache.set(name, out); return out;
  }
  // 둘을 나란히 맞춘 벌점(작을수록 같은 소리)
  function apart(H, E) {
    const n = H.length, m = E.length, INF = 9; let prev = new Array(m + 1).fill(INF), old = null; prev[0] = 0;
    for (let j = 1; j <= m; j++) prev[j] = Math.min(INF, prev[j - 1] + E[j - 1][2]);
    for (let i = 1; i <= n; i++) {
      const h = H[i - 1], cur = new Array(m + 1).fill(INF), two = old && h[0] === 'V' && h[3] && H[i - 2][0] === 'V' ? DIPH[H[i - 2][1] + h[1]] : null; let low = INF;
      for (let j = 0; j <= m; j++) {
        const e = E[j - 1];
        let sk = h[2]; if (h[0] === 'V' && h[3] && sk > 0.1 && e && e[0] === 'V' && e[3] > 1) sk = 0.1; // ia, io처럼 이어진 홀소리는 한글에서 두 글자가 된다
        if (e && e[3] === 'S' && (h[0] === 'G' || h[0] === 'V' && (h[1] === 'ㅣ' || h[1] === 'ㅜ'))) sk = 0; // 내쉬, 보쉬의 '쉬'
        let b = prev[j] + sk;
        if (j) {
          b = Math.min(b, cur[j - 1] + e[2]);
          if (two && (e[0] === 'V' && two.has(e[4]) || e[0] === 'G' && e[1] === 'y' && H[i - 2][1] === 'ㅏ' && h[1] === 'ㅣ')) b = Math.min(b, old[j - 1]); // 브라이언트의 y
          if (h[0] === e[0]) { const x = h[0] === 'G' ? (h[1] === e[1] ? 0 : 0.5) : e[1][h[1]]; b = Math.min(b, prev[j - 1] + (x === undefined ? h[0] === 'V' ? 0.8 : 1.5 : x)); }
          else if (h[0] === 'G' && h[1] === 'y' && e[3] === 'j') b = Math.min(b, prev[j - 1] + (e[4] ? 0 : 0.35)); // 요키치의 J
          else if (h[0] === 'C' && e[0] === 'G' && e[1] === 'w' && h[1] === 'ㅂ') b = Math.min(b, prev[j - 1] + 0.15); // 바그너의 W
        }
        cur[j] = b; if (b < low) low = b;
      }
      if (low > 0.9 && Math.min(...prev) > 0.9) return 9; old = prev; prev = cur;
    }
    return prev[m];
  }
  const size = H => H.filter((x, i) => x[0] === 'C' && !(x[1] === 'ㄹ' && i && H[i - 1][1] === '_ㄹ')).length; // 받침 ㄹ과 이어진 ㄹ은 하나로 센다
  // 한글 낱말과 이름 조각이 같은 소리인가: 벌점(0~0.6) 또는 -1
  function same(w, part) {
    if (w.length < 2 || w.length > 9) return -1; const H = koUnits(w); if (!H) return -1; const E = enUnits(part), n = size(H); if (!E.length || Math.abs(size(E) - n) > 3) return -1;
    const c = apart(H, E); return c <= (n <= 2 ? 0.25 : n === 3 ? 0.45 : 0.6) ? c : -1;
  }

  // ---------- 선수 찾기 ----------
  // 흔히 쓰는 별명과, 소리와 철자가 많이 다른 이름
  const ALIAS = { 아데토쿤보: 'Antetokounmpo', 쿤보: 'Antetokounmpo', 야니스: 'Antetokounmpo', 르브론: 'LeBron James', 릅신: 'LeBron James', 커리: 'Stephen Curry', 스테픈: 'Stephen Curry', 듀란트: 'Kevin Durant', 요키치: 'Nikola Jok', 돈치치: 'Luka Don', 루카: 'Luka Don', 웸반야마: 'Wembanyama', 웸비: 'Wembanyama', 웸비냐마: 'Wembanyama', 샤이: 'Gilgeous-Alexander', 길저스: 'Gilgeous-Alexander', 앤트맨: 'Anthony Edwards', 에드워즈: 'Anthony Edwards', 자모란트: 'Ja Morant', 카와이: 'Kawhi Leonard', 레너드: 'Kawhi Leonard', 조던: 'Michael Jordan', 매직: 'Magic Johnson', 버드: 'Larry Bird', 코비: 'Kobe Bryant', 샤크: "Shaquille O'Neal", 오닐: "O'Neal", 노비츠키: 'Dirk Nowitzki', 덕노: 'Dirk Nowitzki', 유잉: 'Patrick Ewing', 웨이드: 'Dwyane Wade', 아이버슨: 'Allen Iverson', 카림: 'Kareem Abdul-Jabbar', 닥터제이: 'Julius Erving', 티맥: 'Tracy McGrady', 포르징기스: 'Kristaps Porzi', 타운스: 'Karl-Anthony Towns', 플래그: 'Cooper Flagg', 라멜로: 'LaMelo Ball', 자이언: 'Zion Williamson', 그리핀: 'Blake Griffin', 야오밍: 'Yao Ming', 로드맨: 'Dennis Rodman', 드로잔: 'DeMar DeRozan', 할리: 'Haliburton', 밴케로: 'Banchero', 시아캄: 'Siakam', 뱀아데바요: 'Adebayo', 아이재아토마스: 'Isiah Thomas', 아이제아토마스: 'Isiah Thomas', 아테스트: 'World Peace', 고베어: 'Gobert', 고베르: 'Gobert', 주바치: 'Zubac', 아브디야: 'Avdija' };
  // 이름 뒤에 붙는 말을 떼어 낸다: 커리를, 커리는, 커리선수, 커리주세요
  const TAIL = /(한테서|에게서|에서는|에서|에선|에는|엔|이라면|이에요|입니다|인가요|이랑|하고|한테|에게|으로|부터|까지|처럼|같은|말고|대신|정도|보다|이면|라면|인데|예요|인가|이요|이나|선수|감독|씨|님|을|를|이|가|은|는|랑|과|와|로|만|도|요|에|의|야|아|나|면|좀|형|주세요|주실래요|주시면|주십쇼|줘요|줘|주라|팔아요|팔아|파세요|파실래요|팜|얼마예요|얼마에요|얼마|어때요|어때|원해요|원함|탐나요|탐나|트레이드|거래|교환)$/;
  // 이름과 소리가 같거나 비슷한 일상 말
  const STOP = new Set('쉬어 쉬는 바꿔 바꾸 부러워 부럽 자리 영화 노래 뉴스 기사 댓글 소문 이거 그거 저거 이걸 그걸 저걸 이게 그게 저게 이건 그건 저건 있어 없어 있나 있는 없는 작전 체력 가자 가즈아 할래 비싸 하세 별로 빨리 천천 잠시 잠깐 지금 그래 아니 싫어 좋아 지네 지내 오늘 내일 어제 모레 매일 미리 머리 소리 다리 우리 저희 너희 이런 저런 그런 어떤 하나 모두 바로 하루 이제 아마 아까 가끔 조금 많이 너무 정말 진짜 제발 혹시 그냥 같이 다시 나중 마음 매번 이번 저번 다음 먼저 아직 벌써 계속 항상 역시 나이스 하이 바이 파이팅 화이팅 굿모닝 메리 가드 센터 포워드 슈터 벤치 코트 리그 시즌 게임 경기 농구 선수 감독 구단 순위 우승 연승 연패 부상 주전 수비 공격 패스 슛 덩크 리바운드 블록 스틸 파울 팀 지명 드래프트 트레이드 샐러리 연봉 계약 누구 누가 언제 어디 무엇 얼마 어때 어떻게 왜 어느 마감 매물 버튼 저장 채팅 쪽지 사람 인공 학교 회사 시험 방학 주말 아침 점심 저녁 치킨 라면 피자 커피 안녕 감사 미안 죄송 수고 고생 축하 대박 실화 인정 레전드 개추 념글 베스트 포인트 마이너스 플러스'.split(' '));
  // 그 낱말의 여러 모습: 그대로, 붙은 말을 한 번·두 번 뗀 것
  function shapes(w) { const a = [w], b = w.replace(TAIL, ''); if (b.length >= 2 && b !== w) { a.push(b); const c = b.replace(TAIL, ''); if (c.length >= 2 && c !== b) a.push(c); } return a; }
  const bare = p => Sim.shortName(p.name).replace(/ (Jr|Sr)\.?$| I+V?$/g, '');
  const same1 = (w, part) => { const H = koUnits(w); return H ? apart(H, enUnits(part)) <= 0.1 : false; };
  // tids 구단의 선수 가운데 글에 나온 사람. { p, rest 이름을 뺀 나머지 글 } 또는 null
  function find(G, text, tids) {
    const t = plain(text), ps = tids.flatMap(x => L.roster(G, x)), ws = (text.match(/[가-힣]+/g) || []), got = [], add = (p, s, w) => got.push([p, s, w]);
    for (const p of ps) {
      const f = plain(p.name), s = plain(bare(p)); if (f.length > 4 && t.includes(f)) { add(p, 50 + f.length, f); continue; }
      if (s.length >= 3) { const m = t.match(new RegExp(`(?:^|[^a-z])(${s.replace(/[^a-z]/g, '.')})(?![a-z])`)); if (m) { add(p, 30 + s.length, m[1]); continue; } }
      const n = f.split(' ')[0]; if (n.length >= 4 && new RegExp(`(?:^|[^a-z])${n.replace(/[^a-z]/g, '.')}(?![a-z])`).test(t)) add(p, 8 + p.ovr / 20, n);
    }
    const list = ws.map(shapes).map(a => a.some(x => STOP.has(x)) ? [] : a), two = ws.slice(0, -1).map((w, i) => shapes(w + ws[i + 1]));
    for (const a of [...list, ...two]) for (const x of a) { const al = ALIAS[x]; if (al) for (const p of ps) if (plain(p.name).includes(plain(al))) add(p, 28 + x.length, x); }
    if (!got.length) for (const p of ps) {
      const parts = bare(p).split(/[ -]/).filter(x => x.length > 1); if (parts.length > 1) parts.push(parts.join(''));
      const first = p.name.split(' ')[0].split('-')[0]; let b = null;
      list.forEach((a, i) => { for (const x of a) {
        if (i + 1 < ws.length && same(x, first) >= 0) { const y = shapes(ws[i + 1]).concat(ws[i + 1][0]).find(z => z.length === 1 && parts.some(q => same1(z, q))); if (y) b = [p, 18, x + ' ' + y]; }
        for (const q of parts) { const c = same(x, q); if (c >= 0) { const f = i && list[i - 1].some(y => same(y, first) >= 0), s = 12 - c * 10 + (f ? 6 : 0); if (!b || s > b[1]) b = [p, s, f ? ws[i - 1] + ' ' + x : x]; } }
        const c = same(x, first); if (c >= 0 && c <= 0.25 && size(koUnits(x)) >= 3) { const s = 5 - c * 10; if (!b || s > b[1]) b = [p, s, x]; }
      } });
      if (b) got.push(b);
    }
    if (!got.length) return null; got.sort((a, b) => b[1] - a[1] || b[0].ovr - a[0].ovr);
    const [p, , w] = got[0]; let rest = plain(text); for (const x of plain(w).split(' ')) rest = rest.replace(x, ''); rest = rest.replace(/[^가-힣a-zㄱ-ㅎ0-9]/g, ''); for (let i = 0; i < 3; i++) rest = rest.replace(TAIL, '');
    return { p, rest, w };
  }

  // ---------- 말뜻 ----------
  // 거래하자는 말인가(선수 이름과 함께 나왔을 때)
  const DEAL = /(주세|주시|주실|주라|줘|줄래|줄 ?수|달라|달래|내놔|내놓|넘겨|넘기|넘길|팔|파실|파세|파나|파는|파냐|팜|사고 ?싶|살래|살게|살 ?수|삽니다|사겠|얼마|원해|원하|원함|관심|탐나|데려|데리|모셔|영입|트레|거래|교환|바꾸|바꿔|바꿀|맞바|받을|받고|보내|드릴|드림|줄게|줄테|줌|매물|어때|어떠|어떰|가능|ㄱㄴ|ㄱㄱ|구해|구함|구합|협상|제안|딜|갖고|가지고 ?싶)/;
  const NOT = /(안|못|절대|말고) ?.{0,4}(팔|파|보내|보냅|줘|줄|바꾸|바꿔|드려|드립|드릴)/;
  const POS = [[/(포인트 ?가드|포가|1번)/, ['PG']], [/(슈팅 ?가드|슈가|2번)/, ['SG']], [/(스몰 ?포워드|스포|3번)/, ['SF']], [/(파워 ?포워드|파포|4번)/, ['PF']], [/(센터|빅맨|장신|5번)/, ['C']], [/가드/, ['PG', 'SG']], [/포워드/, ['SF', 'PF']], [/슈터/, null]];
  const WISH = /(필요|부족|모자|구해|구합|구함|구하|찾|주세|주실|줘|있어|있나|있으|있음|사고|삽니다|원해|원합|원함|급해|급함|모셔|없어)/;
  // 포지션을 구하는 말: 어떤 선수를 찾나
  const seek = t => { if (!WISH.test(t)) return null; const x = POS.find(([re]) => re.test(t)); return x ? p => x[1] ? x[1].includes(p.pos) : p.a.tp >= 64 : null; };
  // 위에서부터 먼저 맞는 것
  const WHAT = [
    ['swear', /(시발|씨발|병신|ㅅㅂ|ㅂㅅ|지랄|ㅈㄹ|꺼져|닥쳐|미친놈|미친년|새끼)/],
    ['bot', /(ai|에이아이|인공지능|봇|로봇|컴퓨터|사람).{0,8}(야|냐|이야|인가|임|맞|예요|에요|세요|\?)|진짜 사람|몇 ?살|나이가|어디 ?(사|살)|몇 ?학년|학생이|직업이|이름이 ?뭐|본명|^누구(세요|예요|야|임|신가)/i],
    ['line', /마감|트레이드.{0,4}언제/], ['hush', /(그만 ?(해|좀|하)|조용히|시끄|시끄러|말 ?좀 ?줄)/], ['keep', NOT], ['pk', /(지명권|드래프트 ?픽|1라)/],
    ['tac', /(전술|작전|수비 ?방식|템포)/], ['hi', /처음 ?뵙|새로 ?왔/], ['tip', /(제|내|우리) ?팀 ?(어때|어떤|평가|괜찮)|(팁|조언|알려|어떻게 ?(하|해)|약점|뭐가 ?문제|도와|방법|비결|초보|처음)/],
    ['when', /(언제(?!든)|며칠).{0,10}(붙|만나|경기|맞대결)|(붙|만나|경기|맞대결|우리).{0,8}(언제(?!든)|며칠)/], ['rank', /(몇 ?위|몇 ?승|순위 ?(가 ?)?(어|몇|\?)|성적 ?어|승률)/],
    ['mvp', /(mvp|엠비피|득점왕)/i], ['top', /(우승 ?후보|누가 ?우승|우승 ?누|1위 ?누|누가 ?1위|최강)/],
    ['want', /(원해|원하|필요해|필요하|탐나|관심 ?있|누구 ?줄|뭐 ?줄까|누가 좋)/], ['sell', /(팔|누구 ?파|파세요|매물|내놓|정리할|줄 ?수 ?있|살 ?수|거래|트레이드|교환)/],
    ['night', /(안녕히|잘 ?자|굿 ?나잇|굿 ?밤|꿀잠|주무|(내일|나중에|다음에|또) ?(또 ?)?(봐|봬|보자|만나|봅)|이만 ?가|가 ?볼게|갈게|자러|들어가 ?볼|들어갈게|ㅂㅂ|ㅂㅇ|^바이|빠이)/],
    ['gg', /(수고|ㅅㄱ|gg|ㅈㅈ|좋은 ?경기|고생|졌잘싸)/i], ['xmas', /(크리스마스|성탄|산타)/], ['new', /(새해|해피 ?뉴)/], ['fest', /(추석|설날|명절|연휴|조심|건강 ?챙|다치지|(좋은|즐거운|행복한) ?(하루|밤|주말|시간|한 ?주)|잘 ?보내)/],
    ['thx', /(고마|고맙|감사|ㄳ|ㄱㅅ|땡큐)/], ['sorry', /(미안|죄송|ㅈㅅ)/],
    ['taunt', /(못하시|못하네|허접|(^|[^가-힣])쉽네|쉬웠|약하|약해졌|이겨 ?줄|각오|박살|밟아|털어|발라|질 ?준비|덤벼|쫄았|쫄보|쫄지|제 ?겁니다|이길게|이기겠|이깁니다|도망|제 ?꺼|내 ?꺼|두고 ?봐|복수|비켜)/],
    ['meet', /부탁/], ['hi', /(안녕|^하이|ㅎㅇ|반가|방가|헬로|hello|(^|[^a-z])hi([^a-z]|$)|좋은 ?아침|굿 ?모닝|오랜만|잘 ?지내)/i],
    ['fight', /(화이팅|파이팅|홧팅|ㅎㅇㅌ|ㅍㅇㅌ|힘내|응원|아자|우승하(세|자|시)|(플레이오프|플옵) ?(갑|가자|가요)|봄농구|기대|친하게|같이 ?(해|하)|라이벌)/], ['soft', /(살살|봐 ?주|봐 ?줘)/],
    ['still', /(아직|안 ?끝났|끝까지|이제 ?시작|초반|한 ?번 ?더|포기 ?안|해 ?봐야|시즌 ?길|모르는 ?거|다시 ?해)/],
    ['praise', /(잘하|대단|최고|멋지|멋있|축하|ㅊㅋ|ㅊㅊ|부럽|고수|나이스|^굿|쩐다|쩌네|지린다|좋은데요|ㄱㅇㄷ|(님|팀|감독|기세|공격|수비|홈).{0,8}(무섭|강하|강해|세시네|좋네|좋으|잘 ?되)|^(정말 |진짜 |너무 |와 )?(무섭네|무서워|강하|세시네|세네))/],
    ['glad', /연패 ?탈출/], ['cheer', /(리빌딩|유망주|탱킹|내년|쉬어 ?가|드래프트)/], ['money', /(캡|연봉|돈|사치세|비싸)/], ['sad', /((^|[^가-힣])졌|지네|아깝|아까워|아쉽|연패|망했|힘들|슬프|우울|화나|답답|부상|다쳤|아파|아프|안 ?들어가|안 ?돼|안 ?되|못 ?이|탈락|꼴찌|현타|ㅠ|ㅜ|ㄲㅂ|까비|운이 ?없|오심|심판|판정|실책|바닥|무너|약해|문제)/],
    ['glad', /(이겼|이김|이기네|연승|승리|역전|1위|기분 ?좋|신난|올랐|터졌|대승|플옵|플레이오프 ?(가|확)|운이 ?좋)/],
    ['wow', /(대박|실화|헐|소름|미쳤|말도 ?안|이게 ?되|레전드|이건 ?좀|ㄷㄷ|놀랍|어이없|세상에|감동|눈물|버저비터|덩크)/], ['laugh', /^[ㅋㅎ\s~!.]+$|웃기|웃겨/], ['fun', /재밌|재미있|꿀잼/],
    ['food', /(배고|밥|점심|저녁|야식|먹|치킨|라면|떡볶|피자|커피|맛있)/],
    ['keep', /(거절|노딜|싫어|안 ?합니다|안 ?해요?$|못 ?해요?$)/], ['ok', /(잠깐|잠시|기다|빨리|천천히|시작하|나중에|자리 ?비|돌아왔|생각해 ?볼|괜찮아|천만에|상관없|쉴게|올게)/], ['no', /(노인정|아닌데|아니죠|아니거든|글쎄|별로)/], ['life', /(심심|지루|노잼|졸리|졸려|피곤|(비가|눈이) ?(많이 ?)?(오|와|옵|내)|뭐 ?하|뭐해|시험|숙제|학교|회사|출근|퇴근|주말|방학|휴가|바쁘|바빠|날씨|덥|춥|아무도|다들 ?어디|조용하)/],
    ['yes', /^(네+|넵|넹|응+|어|예|ㅇㅇ|ㅇㅋ|ㅇㅈ|ㄹㅇ|그래요?|그럼요?|맞아요?|그렇죠|그렇군요|인정|오케이|ㄴㄴ|아뇨|아니요?|좋아요?|좋네요?|콜|ㄱㄱ|고고|가자|가즈아|렛츠고|알겠.*|저도요?|나도|개추|념글|딜|(진짜|정말|레알|리얼)(요|로|루)?)[\s.!~?ㅋㅎ]*$|좋아하(세요|시|나|냐|니)|(좋네요?|좋아요|좋습니다|좋다|좋음|동의|공감)[\s.!~ㅋㅎ]*$/],
  ];
  const ASK = /(\?|까요?|나요|가요|는지|냐|추천 ?좀)\s*[.~ㅋㅎ]*$|누가|누구|누굴|무슨|무엇|뭐|어디|어느|왜|언제/;
  // 받은 조건이 아쉽다는 말(흥정)
  const MORE = /(별로|더 ?(줘|주|얹|쳐|내)|비싸|부족|모자라|올려|깎|손해|공평|밑지|약하네|아쉬운데|조금만 ?더|좀 ?더|추가)/;
  function what(text) { const t = (text || '').trim(); for (const [k, re] of WHAT) if (re.test(t)) return k; return ASK.test(t) ? 'ask' : ''; }

  HM.Hear = { find, same, what, seek, DEAL, NOT, MORE, plain, shapes, apart, koUnits, enUnits };
})();
