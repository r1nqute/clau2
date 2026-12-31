// 차트: 꺾은선·레이더·산점도·득실 기둥·점수 흐름·가로 막대·작은 선.
// 색은 CSS 토큰(--s1~3, --good/--bad)으로만 칠하므로 밝은/어두운 화면이 바뀌어도 다시 그릴 필요가 없다.
// 쓰는 법: HTML 문자열 속에 Charts.box('line', 자료, 옵션)을 넣고 화면에 붙인 뒤 Charts.mount(뿌리)를 부른다.
(function () {
  const HM = globalThis.HM = globalThis.HM || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reg = {};
  let seq = 0;
  const C = {};
  const n1 = v => Math.round(v * 10) / 10;
  const num = v => v === null || v === undefined || Number.isNaN(v) ? '-' : String(n1(v));

  // ---------- 자리 만들기 ----------
  C.box = (type, data, opt = {}) => {
    const id = 'c' + (++seq);
    reg[id] = { type, data, opt, hits: [], mode: 'x' };
    return `${legend(type, data, opt)}<div class="ch ch-${type}" data-chart="${id}" tabindex="0" role="img" aria-label="${esc(opt.label || '차트')}" style="height:${opt.h || 210}px"></div>${opt.table === false ? '' : table(type, data, opt)}`;
  };
  C.mount = root => {
    (root || document).querySelectorAll('[data-chart]').forEach(el => draw(el));
  };
  // 화면을 새로 그리기 전에: 사라질 차트를 잊는다
  C.reset = () => { for (const k in reg) delete reg[k]; hide(); };
  function draw(el) {
    const r = reg[el.dataset.chart]; if (!r) return;
    const w = el.clientWidth, h = r.opt.h || 210;
    if (w < 40) return; // 숨은 탭: 보일 때 다시 부른다
    if (r.w === w && el.firstChild) return;
    r.w = w; r.h = h; r.hits = [];
    el.innerHTML = (DRAW[r.type] || (() => ''))(r, w, h);
  }

  function legend(type, d, opt) {
    let items = [];
    if (opt.legend === false) return '';
    if ((type === 'line' || type === 'radar') && d.series.length >= 2) items = d.series.map(s => [s.cls, s.name]);
    else if (type === 'flow') items = [[d.up.cls, d.up.name + ' 앞섬'], [d.down.cls, d.down.name + ' 앞섬']];
    else if (type === 'columns' && d.legend) items = d.legend;
    else if (type === 'scatter' && d.legend) items = d.legend;
    return items.length ? `<div class="chleg">${items.map(([c, t]) => `<span><i class="${c}"></i>${esc(t)}</span>`).join('')}</div>` : '';
  }
  // 차트와 같은 값의 표(눌러서 펼침)
  function table(type, d, opt) {
    let head = [], rows = [];
    const f = opt.fmt || num;
    if (type === 'line') { head = [opt.xname || ''].concat(d.series.map(s => s.name)); rows = d.x.map((x, i) => [x].concat(d.series.map(s => s.values[i] === null || s.values[i] === undefined ? '-' : f(s.values[i])))); }
    else if (type === 'radar') { head = [''].concat(d.series.map(s => s.name)); rows = d.axes.map((a, i) => [a].concat(d.series.map(s => f(s.values[i])))); }
    else if (type === 'scatter') { head = ['', d.xl, d.yl]; rows = d.points.map(p => [p.name || p.label, (d.xf || num)(p.x), (d.yf || num)(p.y)]); }
    else if (type === 'columns') { head = [opt.xname || '', opt.yname || '']; rows = d.x.map((x, i) => [x, f(d.v[i])]); }
    else return '';
    return `<details class="chtab"><summary>표로 보기</summary><div class="tw"><table class="t"><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'r' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }

  // ---------- 눈금 ----------
  function ticks(min, max, n = 4) {
    const span = max - min || 1, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw)));
    const st = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw) || 10 * p;
    const out = [];
    for (let v = Math.ceil(min / st - 1e-9) * st; v <= max + 1e-9; v += st) out.push(Math.abs(v) < 1e-9 ? 0 : +v.toFixed(6));
    return out;
  }
  const extent = (vals, pad = 0.08) => {
    const v = vals.filter(x => x !== null && x !== undefined && !Number.isNaN(x));
    if (!v.length) return [0, 1];
    let a = Math.min(...v), b = Math.max(...v);
    if (a === b) { a -= 1; b += 1; }
    const s = (b - a) * pad;
    return [a - s, b + s];
  };
  // 글자 폭 어림(한글은 넓게)
  const tw = (s, px = 11) => [...String(s)].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? px : px * 0.56), 0);

  const DRAW = {};

  // ---------- 꺾은선 ----------
  // {x:[글], series:[{name,cls,values,area}], refs:[{v,label}], y:[min,max]}
  DRAW.line = (r, W, H) => {
    const d = r.data, o = r.opt, f = o.fmt || num;
    const all = d.series.flatMap(s => s.values).concat((d.refs || []).map(x => x.v));
    let [lo, hi] = d.y || extent(all);
    const tk = ticks(lo, hi, 4);
    const L0 = 8 + Math.max(...tk.map(t => tw(f(t))), 16), R0 = 44, T0 = 12, B0 = 24;
    const pw = W - L0 - R0, ph = H - T0 - B0, n = d.x.length;
    const X = i => L0 + (n <= 1 ? pw / 2 : pw * i / (n - 1));
    const Y = v => T0 + ph - (v - lo) / (hi - lo || 1) * ph;
    let g = tk.map(t => `<line class="grid" x1="${L0}" x2="${W - R0}" y1="${n1(Y(t))}" y2="${n1(Y(t))}"/><text class="ax" x="${L0 - 6}" y="${n1(Y(t) + 4)}" text-anchor="end">${esc(f(t))}</text>`).join('');
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / (Math.max(...d.x.map(x => tw(x)), 20) + 14)))));
    g += d.x.map((x, i) => (i % every === 0 && (n - 1 - i >= every || i === n - 1)) || i === n - 1 ? `<text class="ax" x="${n1(Math.max(tw(x) / 2 + 2, Math.min(W - tw(x) / 2 - 2, X(i))))}" y="${H - 6}" text-anchor="middle">${esc(x)}</text>` : '').join('');
    g += (d.refs || []).map(z => `<line class="ref" x1="${L0}" x2="${W - R0}" y1="${n1(Y(z.v))}" y2="${n1(Y(z.v))}"/>`).join('');
    const refTxt = (d.refs || []).map(z => `<text class="rl" x="${L0 + 4}" y="${n1(Y(z.v) - 5)}">${esc(z.label)}</text>`).join(''); // 선 위에 얹는다
    const ends = [];
    d.series.slice().sort((a, b) => (b.cls === 'sg') - (a.cls === 'sg')).forEach(s => { // 회색(비교용)은 밑에 깐다
      let path = '', pen = false, last = -1;
      s.values.forEach((v, i) => { if (v === null || v === undefined) { pen = false; return; } path += `${pen ? 'L' : 'M'}${n1(X(i))} ${n1(Y(v))}`; pen = true; last = i; });
      if (s.area && last > 0) { const first = s.values.findIndex(v => v !== null && v !== undefined); g += `<path class="area ${s.cls}" d="${path}L${n1(X(last))} ${T0 + ph}L${n1(X(first))} ${T0 + ph}Z"/>`; }
      g += `<path class="ln ${s.cls}" d="${path}"/>`;
      // 띄엄띄엄 있는 값은 점으로도
      if (n <= 16) s.values.forEach((v, i) => { if (v !== null && v !== undefined) g += `<circle class="pt ${s.cls}" cx="${n1(X(i))}" cy="${n1(Y(v))}" r="${i === last ? 4.5 : 4}"/>`; });
      else if (last >= 0) g += `<circle class="pt ${s.cls}" cx="${n1(X(last))}" cy="${n1(Y(s.values[last]))}" r="4.5"/>`;
      if (last >= 0) { const e = { y: Y(s.values[last]), x: X(last), t: f(s.values[last]) }, dup = ends.findIndex(z => z.t === e.t && Math.abs(z.y - e.y) < 6); if (dup >= 0) ends[dup] = e; else ends.push(e); }
    });
    // 끝 값 이름표: 서로 겹치면 띄운다
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    g += ends.map(e => `<text class="vl" x="${n1(e.x + 9)}" y="${n1(e.y + 4)}">${esc(e.t)}</text>`).join('') + refTxt;
    r.mode = 'x';
    r.hits = d.x.map((x, i) => ({ x: X(i), y: T0, title: (d.tx && d.tx[i]) || x, rows: d.series.map(s => [s.cls, s.name, s.values[i] === null || s.values[i] === undefined ? '-' : f(s.values[i])]), href: d.href && d.href[i] })).filter(h => h.rows.some(z => z[2] !== '-'));
    r.band = [T0, T0 + ph];
    return svg(W, H, g);
  };

  // ---------- 레이더 ----------
  // {axes:[글], max, series:[{name,cls,values}]}  첫 시리즈의 값을 축 이름 옆에 적는다
  DRAW.radar = (r, W, H) => {
    const d = r.data, f = r.opt.fmt || num, n = d.axes.length, max = d.max || 20;
    const side = Math.max(...d.axes.map((a, i) => Math.abs(Math.cos(-Math.PI / 2 + i * 2 * Math.PI / n)) > 0.25 ? tw(a, 11.5) : 0));
    const cx = W / 2, cy = H / 2 + 2, R = Math.max(40, Math.min(W / 2 - side - 16, H / 2 - 28));
    const solo = d.series.filter(s => s.cls !== 'sg').length === 1; // 주인공이 하나일 때만 축 옆에 값을 적는다
    const P = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n, k = R * Math.max(0, Math.min(1, v / max)); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; };
    let g = [0.25, 0.5, 0.75, 1].map(k => `<polygon class="ring" points="${d.axes.map((_, i) => P(i, max * k).map(n1).join(',')).join(' ')}"/>`).join('');
    g += d.axes.map((_, i) => { const [x, y] = P(i, max); return `<line class="grid" x1="${n1(cx)}" y1="${n1(cy)}" x2="${n1(x)}" y2="${n1(y)}"/>`; }).join('');
    for (const s of d.series.slice().reverse()) {
      g += `<polygon class="rad ${s.cls}" points="${s.values.map((v, i) => P(i, v).map(n1).join(',')).join(' ')}"/>`;
      if (s.cls !== 'sg') g += s.values.map((v, i) => { const [x, y] = P(i, v); return `<circle class="pt ${s.cls}" cx="${n1(x)}" cy="${n1(y)}" r="4"/>`; }).join('');
    }
    g += d.axes.map((a, i) => {
      const ang = -Math.PI / 2 + i * 2 * Math.PI / n, x = cx + Math.cos(ang) * (R + 12), y = cy + Math.sin(ang) * (R + 14);
      const an = Math.cos(ang) > 0.25 ? 'start' : Math.cos(ang) < -0.25 ? 'end' : 'middle', v = solo ? esc(f(d.series[0].values[i])) : '';
      if (an === 'middle' || !v) return `<text class="rx" x="${n1(x)}" y="${n1(y + 4)}" text-anchor="${an}">${esc(a)}${v ? ` <tspan class="rv">${v}</tspan>` : ''}</text>`;
      return `<text class="rx" x="${n1(x)}" y="${n1(y - 3)}" text-anchor="${an}">${esc(a)}<tspan class="rv" x="${n1(x)}" dy="14">${v}</tspan></text>`;
    }).join('');
    r.mode = 'xy'; r.reach = 60;
    r.hits = d.axes.map((a, i) => { const [x, y] = P(i, Math.max(...d.series.map(s => s.values[i]))); return { x, y, title: a, rows: d.series.map(s => [s.cls, s.name, f(s.values[i])]) }; });
    return svg(W, H, g);
  };

  // ---------- 산점도 ----------
  // {points:[{x,y,label,name,me,lab,cls,href}], xl, yl, refX, refY, flipY, corners:[왼위,오위,왼아래,오아래]}
  DRAW.scatter = (r, W, H) => {
    const d = r.data, xf = d.xf || num, yf = d.yf || num;
    const [x0, x1] = d.x || extent(d.points.map(p => p.x), 0.1), [y0, y1] = d.y || extent(d.points.map(p => p.y), 0.12);
    const ty = ticks(y0, y1, 4), tx = ticks(x0, x1, Math.max(2, Math.min(6, Math.floor(W / 90))));
    const L0 = 10 + Math.max(...ty.map(t => tw(yf(t))), 18), R0 = 14, T0 = 20, B0 = 38;
    const pw = W - L0 - R0, ph = H - T0 - B0;
    const X = v => L0 + (v - x0) / (x1 - x0) * pw;
    const Y = v => { const k = (v - y0) / (y1 - y0) * ph; return d.flipY ? T0 + k : T0 + ph - k; };
    let g = ty.map(t => `<line class="grid" x1="${L0}" x2="${W - R0}" y1="${n1(Y(t))}" y2="${n1(Y(t))}"/><text class="ax" x="${L0 - 6}" y="${n1(Y(t) + 4)}" text-anchor="end">${esc(yf(t))}</text>`).join('')
      + tx.map(t => `<text class="ax" x="${n1(X(t))}" y="${H - 22}" text-anchor="middle">${esc(xf(t))}</text>`).join('')
      + `<text class="an" x="${W - R0}" y="${H - 5}" text-anchor="end">${esc(d.xl)} →</text><text class="an" x="4" y="11">${d.flipY ? '↓' : '↑'} ${esc(d.yl)}</text>`;
    if (d.refX !== undefined) g += `<line class="ref" x1="${n1(X(d.refX))}" x2="${n1(X(d.refX))}" y1="${T0}" y2="${T0 + ph}"/>`;
    if (d.refY !== undefined) g += `<line class="ref" x1="${L0}" x2="${W - R0}" y1="${n1(Y(d.refY))}" y2="${n1(Y(d.refY))}"/>`;
    if (d.corners) g += [[L0 + 6, T0 + 13, 'start'], [W - R0 - 6, T0 + 13, 'end'], [L0 + 6, T0 + ph - 7, 'start'], [W - R0 - 6, T0 + ph - 7, 'end']].map((c, i) => d.corners[i] ? `<text class="cor" x="${c[0]}" y="${c[1]}" text-anchor="${c[2]}">${esc(d.corners[i])}</text>` : '').join('');
    const pts = d.points.map(p => ({ p, x: X(p.x), y: Y(p.y) }));
    g += pts.slice().sort((a, b) => (a.p.me ? 1 : 0) - (b.p.me ? 1 : 0)).map(q => `<circle class="pt ${q.p.me ? 's1' : q.p.cls || 'sg'}" cx="${n1(q.x)}" cy="${n1(q.y)}" r="${q.p.me ? 7 : 5}"/>`).join('');
    // 이름표: 우리 것과 눈에 띄는 것만, 서로 겹치면 뺀다
    const used = pts.filter(q => q.p.me).map(q => [q.x - 7, q.y - 7, q.x + 7, q.y + 7]);
    const fits = b => b[0] >= L0 - 4 && b[2] <= W - 2 && !used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]);
    for (const q of pts.filter(z => z.p.me || z.p.lab).sort((a, b) => (b.p.me ? 1 : 0) - (a.p.me ? 1 : 0))) {
      const w = tw(q.p.label, q.p.me ? 12 : 11) + 8;
      const spots = [[q.x + 9, q.y - 6, q.x + 9 + w, q.y + 7, 'start', q.x + 9, q.y + 4], [q.x - 9 - w, q.y - 6, q.x - 9, q.y + 7, 'end', q.x - 9, q.y + 4], [q.x - w / 2, q.y - 22, q.x + w / 2, q.y - 9, 'middle', q.x, q.y - 11], [q.x - w / 2, q.y + 9, q.x + w / 2, q.y + 22, 'middle', q.x, q.y + 19]];
      const s = spots.find(fits); if (!s) continue;
      used.push(s); g += `<text class="pl${q.p.me ? ' me' : ''}" x="${n1(s[5])}" y="${n1(s[6])}" text-anchor="${s[4]}">${esc(q.p.label)}</text>`;
    }
    r.mode = 'xy'; r.reach = 34;
    r.hits = pts.map(q => ({ x: q.x, y: q.y, title: q.p.name || q.p.label, rows: [['', d.xl, xf(q.p.x)], ['', d.yl, yf(q.p.y)]].concat(q.p.tip || []), href: q.p.href }));
    return svg(W, H, g);
  };

  // ---------- 득실 기둥(0 위·아래) ----------
  // {x:[글], v:[수], cls:[글], tip:[[..]], href:[]}
  DRAW.columns = (r, W, H) => {
    const d = r.data, f = r.opt.fmt || num, n = d.v.length;
    const m = Math.max(4, ...d.v.map(v => Math.abs(v || 0))), lo = d.v.some(v => v < 0) ? -m * 1.08 : 0, hi = d.v.some(v => v > 0) || lo === 0 ? m * 1.08 : 0;
    const tk = ticks(lo, hi, 4), L0 = 10 + Math.max(...tk.map(t => tw(f(t))), 16), R0 = 8, T0 = 10, B0 = 22;
    const pw = W - L0 - R0, ph = H - T0 - B0, slot = pw / Math.max(n, 1), bw = Math.max(2, Math.min(24, slot - 2));
    const Y = v => T0 + (hi - v) / (hi - lo || 1) * ph;
    let g = tk.map(t => `<line class="${t === 0 ? 'base' : 'grid'}" x1="${L0}" x2="${W - R0}" y1="${n1(Y(t))}" y2="${n1(Y(t))}"/><text class="ax" x="${L0 - 6}" y="${n1(Y(t) + 4)}" text-anchor="end">${esc(f(t))}</text>`).join('');
    d.v.forEach((v, i) => {
      if (v === null || v === undefined) return;
      const x = L0 + slot * i + (slot - bw) / 2, h = Math.max(1.5, Math.abs(Y(v) - Y(0))), rr = Math.min(4, bw / 2, h), y = v >= 0 ? Y(0) - h : Y(0);
      const p = v >= 0 ? `M${n1(x)} ${n1(y + h)}V${n1(y + rr)}q0 ${-rr} ${rr} ${-rr}h${n1(bw - 2 * rr)}q${rr} 0 ${rr} ${rr}V${n1(y + h)}Z` : `M${n1(x)} ${n1(y)}V${n1(y + h - rr)}q0 ${rr} ${rr} ${rr}h${n1(bw - 2 * rr)}q${rr} 0 ${rr} ${-rr}V${n1(y)}Z`;
      g += `<path class="col ${(d.cls && d.cls[i]) || 's1'}" d="${p}"/>`;
    });
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / 46))));
    g += d.x.map((x, i) => i % every === 0 ? `<text class="ax" x="${n1(L0 + slot * (i + 0.5))}" y="${H - 5}" text-anchor="middle">${esc(x)}</text>` : '').join('');
    r.mode = 'x'; r.band = [T0, T0 + ph];
    r.hits = d.v.map((v, i) => ({ x: L0 + slot * (i + 0.5), y: T0, title: (d.tx && d.tx[i]) || d.x[i], rows: (d.tip && d.tip[i]) || [[(d.cls && d.cls[i]) || 's1', r.opt.yname || '', f(v)]], href: d.href && d.href[i] }));
    return svg(W, H, g);
  };

  // ---------- 점수 흐름 ----------
  // {v:[점수 차(앞 팀 기준)], step:초, len:총 초, up:{name,cls}, down:{name,cls}}
  DRAW.flow = (r, W, H) => {
    const d = r.data, m = Math.max(6, ...d.v.map(Math.abs)) * 1.12, len = d.len || (d.v.length - 1) * d.step;
    const L0 = 34, R0 = 10, T0 = 10, B0 = 22, pw = W - L0 - R0, ph = H - T0 - B0;
    const X = s => L0 + pw * Math.min(1, s / len), Y = v => T0 + ph / 2 - v / m * ph / 2;
    const tk = ticks(-m, m, 4);
    let g = tk.map(t => `<line class="${t === 0 ? 'base' : 'grid'}" x1="${L0}" x2="${W - R0}" y1="${n1(Y(t))}" y2="${n1(Y(t))}"/><text class="ax" x="${L0 - 6}" y="${n1(Y(t) + 4)}" text-anchor="end">${Math.abs(t)}</text>`).join('');
    const bounds = []; for (let s = 720; s < len - 1; s += s < 2880 ? 720 : 300) bounds.push(s);
    g += bounds.map(s => `<line class="grid" x1="${n1(X(s))}" x2="${n1(X(s))}" y1="${T0}" y2="${T0 + ph}"/>`).join('');
    const starts = [0].concat(bounds);
    g += starts.map((s, i) => { const e = bounds[i] || len; return `<text class="ax" x="${n1((X(s) + X(e)) / 2)}" y="${H - 5}" text-anchor="middle">${i < 4 ? i + 1 + '쿼터' : '연장' + (i > 4 ? i - 3 : '')}</text>`; }).join('');
    const area = sign => {
      let p = `M${n1(X(0))} ${n1(Y(0))}`;
      d.v.forEach((v, i) => { const k = sign > 0 ? Math.max(0, v) : Math.min(0, v); const pk = i ? (sign > 0 ? Math.max(0, d.v[i - 1]) : Math.min(0, d.v[i - 1])) : 0; p += `L${n1(X(i * d.step))} ${n1(Y(pk))}L${n1(X(i * d.step))} ${n1(Y(k))}`; });
      return p + `L${n1(X((d.v.length - 1) * d.step))} ${n1(Y(0))}Z`;
    };
    g += `<path class="fill ${d.up.cls}" d="${area(1)}"/><path class="fill ${d.down.cls}" d="${area(-1)}"/>`;
    r.mode = 'x'; r.band = [T0, T0 + ph];
    const clock = s => { const q = s < 2880 ? Math.min(3, Math.floor(s / 720)) : 4 + Math.floor((s - 2880) / 300); const end = q < 4 ? (q + 1) * 720 : 2880 + (q - 3) * 300; const rem = Math.max(0, end - s); return `${q < 4 ? q + 1 + '쿼터' : '연장'} ${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`; };
    r.hits = d.v.map((v, i) => ({ x: X(i * d.step), y: T0, title: clock(Math.min(i * d.step, len)), rows: [[v > 0 ? d.up.cls : v < 0 ? d.down.cls : 'sg', v > 0 ? d.up.name : v < 0 ? d.down.name : '동점', v ? `+${Math.abs(v)}` : '']] }));
    return svg(W, H, g);
  };
  const svg = (W, H, g) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${g}<g class="cur"></g></svg>`;

  // ---------- 가로 막대(HTML) ----------
  // rows: [{label(html), v, txt, cls, sub}] opt:{max, ref}
  C.bars = (rows, opt = {}) => {
    const max = opt.max || Math.max(1e-9, ...rows.map(r => r.v || 0));
    return `<div class="hbars">${rows.map(r => `<div class="hb"><span class="hl">${r.label}</span><span class="ht"><i class="${r.cls || 's1'}" style="width:${Math.max(0, Math.min(100, (r.v || 0) / max * 100)).toFixed(1)}%"></i>${r.ref !== undefined ? `<u style="left:${Math.max(0, Math.min(100, r.ref / max * 100)).toFixed(1)}%"></u>` : ''}</span><b class="num">${r.txt ?? num(r.v)}</b>${r.sub !== undefined ? `<span class="hs">${r.sub}</span>` : ''}</div>`).join('')}</div>`;
  };
  // ---------- 글 옆 작은 선 ----------
  C.spark = (vals, opt = {}) => {
    const v = vals.filter(x => x !== null && x !== undefined); const w = opt.w || 72, h = opt.h || 20;
    if (v.length < 2) return '';
    const [a, b] = extent(v, 0.1);
    const pt = v.map((x, i) => `${n1(2 + (w - 6) * i / (v.length - 1))} ${n1(h - 2 - (x - a) / (b - a) * (h - 4))}`);
    const [lx, ly] = pt[pt.length - 1].split(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path class="ln ${opt.cls || 's1'}" d="M${pt.join('L')}"/><circle class="pt ${opt.cls || 's1'}" cx="${lx}" cy="${ly}" r="2.5"/></svg>`;
  };

  // ---------- 말풍선 ----------
  let tipEl = null, curId = null, curI = -1;
  function hide() {
    if (tipEl) tipEl.hidden = true;
    document.querySelectorAll && document.querySelectorAll('.ch .cur').forEach(g => { g.innerHTML = ''; });
    curId = null; curI = -1;
  }
  function show(el, r, i) {
    const h = r.hits[i]; if (!h) return hide();
    if (!tipEl || !tipEl.isConnected) { tipEl = document.createElement('div'); tipEl.id = 'chtip'; document.body.appendChild(tipEl); }
    if (curId !== el.dataset.chart || curI !== i) {
      curId = el.dataset.chart; curI = i;
      tipEl.textContent = '';
      const b = document.createElement('b'); b.textContent = h.title; tipEl.appendChild(b);
      for (const [c, name, val] of h.rows) {
        const row = document.createElement('div');
        const k = document.createElement('i'); k.className = c || 'none'; row.appendChild(k);
        const s = document.createElement('span'); s.textContent = name; row.appendChild(s);
        const v = document.createElement('strong'); v.textContent = val; row.appendChild(v);
        tipEl.appendChild(row);
      }
      document.querySelectorAll('.ch .cur').forEach(g => { g.innerHTML = ''; });
      const cur = el.querySelector('.cur');
      if (cur) cur.innerHTML = r.mode === 'x' ? `<line class="cross" x1="${n1(h.x)}" x2="${n1(h.x)}" y1="${r.band[0]}" y2="${r.band[1]}"/>` : `<circle class="halo" cx="${n1(h.x)}" cy="${n1(h.y)}" r="11"/>`;
    }
    tipEl.hidden = false;
    const box = el.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    let x = box.left + h.x + 14, y = box.top + (r.mode === 'x' ? 8 : h.y - t.height - 10);
    if (x + t.width > innerWidth - 8) x = box.left + h.x - t.width - 14;
    if (x < 8) x = 8;
    if (y < 8) y = box.top + h.y + 16;
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.min(y, innerHeight - t.height - 8) + 'px';
  }
  function nearest(r, x, y) {
    let bi = -1, bd = Infinity;
    r.hits.forEach((h, i) => { const dd = r.mode === 'x' ? Math.abs(h.x - x) : Math.hypot(h.x - x, h.y - y); if (dd < bd) { bd = dd; bi = i; } });
    return r.mode === 'xy' && bd > (r.reach || 30) ? -1 : bi;
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    const over = e => {
      const el = e.target.closest && e.target.closest('[data-chart]');
      if (!el) { if (curId) hide(); return; }
      const r = reg[el.dataset.chart]; if (!r || !r.hits.length) return;
      const b = el.getBoundingClientRect(), i = nearest(r, e.clientX - b.left, e.clientY - b.top);
      if (i < 0) { hide(); el.style.cursor = ''; return; }
      show(el, r, i); el.style.cursor = r.hits[i].href ? 'pointer' : '';
    };
    document.addEventListener('pointermove', over, { passive: true });
    document.addEventListener('pointerdown', over, { passive: true });
    document.addEventListener('scroll', () => { if (curId) hide(); }, { passive: true, capture: true });
    document.addEventListener('click', e => {
      const el = e.target.closest && e.target.closest('[data-chart]'); if (!el || curI < 0) return;
      const h = (reg[el.dataset.chart] || { hits: [] }).hits[curI];
      if (h && h.href && HM.App) { hide(); HM.App.go(h.href); }
    });
    document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-chart]'); if (el && el.matches(':focus-visible')) { const r = reg[el.dataset.chart]; if (r && r.hits.length) show(el, r, r.mode === 'x' ? r.hits.length - 1 : 0); } });
    document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-chart]')) hide(); });
    document.addEventListener('keydown', e => {
      const el = e.target.closest && e.target.closest('[data-chart]'); if (!el) return;
      const r = reg[el.dataset.chart]; if (!r || !r.hits.length) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(el, r, (Math.max(0, curI) + (e.key === 'ArrowRight' ? 1 : -1) + r.hits.length) % r.hits.length); }
      else if (e.key === 'Escape') hide();
      else if (e.key === 'Enter' && curI >= 0 && r.hits[curI].href && HM.App) HM.App.go(r.hits[curI].href);
    });
    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { hide(); C.mount(document); }, 150); });
  }

  HM.Charts = C;
})();
