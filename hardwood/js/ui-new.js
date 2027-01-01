// 타이틀·새 게임
// 시즌과 팀을 고르면 그 자리에서 실제로 시작할 리그를 만들어 전력·연봉·핵심 선수를 보여 준다(시작하면 그 리그를 그대로 쓴다)
// 폰에서는 팀을 누르면 아래에서 창이 올라오고, 컴퓨터에서는 오른쪽 칸에 나온다
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, F = HM.Fin, P = HM.P, App = HM.App, Season = HM.Season, I = HM.Icon;
  const esc = U.esc;
  const S = App.screens, A = App.acts;
  const D = () => globalThis.HM_DATA;

  const NOTES = {
    1978: 'ABA 합병 직후의 리그', 1980: '3점슛 도입 · 매직과 버드의 데뷔', 1985: '조던의 데뷔 시즌', 1988: '쇼타임 레이커스의 2연패', 1991: '불스 왕조의 시작',
    1992: '드림팀의 해', 1996: '72승 불스', 1997: '전설의 96 드래프트 신인들', 1999: '파업으로 단축된 시즌(게임에선 82경기)', 2000: '샤크와 코비', 2003: '르브론 드래프트의 해',
    2004: '르브론의 데뷔 · 말론과 페이턴이 합류한 레이커스', 2008: '빅3 셀틱스', 2011: '노비츠키의 우승', 2013: '히트 빅3 2연패', 2016: '73승 워리어스와 클리블랜드의 기적', 2017: '듀란트의 워리어스 합류',
    2020: '버블 시즌', 2021: '플레이인 토너먼트 도입', 2024: '웸반야마의 첫 시즌', 2026: '쿠퍼 플래그의 데뷔', 2027: '지금 진행 중인 시즌',
  };
  // 바로 고르기
  const QUICK = [[2027, '지금'], [2017, '듀란트의 워리어스'], [2016, '73승 워리어스'], [2013, '히트 빅3'], [2008, '빅3 셀틱스'], [2004, '르브론의 데뷔'], [2000, '샤크와 코비'], [1996, '72승 불스'], [1992, '드림팀의 해'], [1985, '조던의 데뷔'], [1980, '매직과 버드의 데뷔'], [1978, '첫 시즌']];

  App.newSel = App.newSel || { mode: 'normal', nick: '', year: null, abbr: null, name: '', prog: 'real', roster: 'latest', conf: 'all', sort: 'name' };

  // 시작할 리그: 시즌·로스터마다 하나만 만들어 두고, 게임을 시작할 때 꺼내 쓴다
  let base = null;
  function league(sel) {
    const key = sel.year + '|' + (hasLatest(sel.year) ? sel.roster : '');
    if (!base || base.key !== key) {
      const G = L.create({ startYear: sel.year, managerName: '감독', prog: 'real', roster: sel.roster });
      const str = G.teams.map(t => [t.tid, L.strength(G, t.tid)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
      base = { key, G, rank: Object.fromEntries(str.map((id, i) => [id, i + 1])) };
    }
    return base;
  }
  const hasLatest = y => !!(D().now && D().now.season === y);
  const starN = (r, n) => { const x = (r - 1) / n; return x < 0.1 ? 5 : x < 0.25 ? 4 : x < 0.5 ? 3 : x < 0.75 ? 2 : 1; };
  const champ = y => { const d = D(), ab = d.champs[y], r = (d.seasons[y] || d.seasons[d.first]).teams.find(x => x[0] === ab); return r ? d.ko[r[1]] || r[1] : ''; };

  function seasonNote(sel, B) {
    const e = D().seasons[sel.year].env, c = champ(sel.year - 1);
    return `<div class="ng-note">${NOTES[sel.year] ? `<b>${NOTES[sel.year]}</b>` : ''}<span>${B.G.teams.length}개 팀</span>${c ? `<span>지난 시즌 우승 ${esc(c)}</span>` : ''}<span>한 팀 평균 ${(e.pace * e.ortg / 100).toFixed(0)}점</span><span>${e.tpar ? `슛 100개 중 3점 ${Math.round(e.tpar * 100)}개` : '3점슛 없음'}</span></div>`;
  }
  function tiles(sel, B) {
    const G = B.G, list = G.teams.filter(t => sel.conf === 'all' || t.conf === sel.conf).sort((a, b) => sel.sort === 'str' ? B.rank[a.tid] - B.rank[b.tid] : a.ko.localeCompare(b.ko, 'ko'));
    return list.map(t => {
      const ace = L.roster(G, t.tid).sort((a, b) => b.ovr - a.ovr)[0];
      return `<button class="tpick ${t.abbr === sel.abbr ? 'on' : ''}" aria-pressed="${t.abbr === sel.abbr}" data-act="newTeam" data-abbr="${t.abbr}"><span class="tbadge" style="${App.tstyle(t)}">${esc(t.abbr)}</span>
        <span class="info"><b title="${esc(t.ko)}">${esc(t.ko.slice(t.ko.lastIndexOf(' ') + 1))}</b><span>${App.starBar(starN(B.rank[t.tid], G.teams.length), `전력 ${B.rank[t.tid]}위`)}${t.prevReal ? ` ${t.prevReal[0]}-${t.prevReal[1]}` : ''}</span><span class="hide-m">${ace ? esc(ace.name) : ''}</span></span></button>`;
    }).join('');
  }

  // 맡길 예산: 그 팀 감독이 됐다고 치고 이사회 기준으로 계산한다
  function budgetOf(G, tid, lv) {
    const keep = [G.userTid, G.board.exp], t = G.teams[tid];
    G.userTid = tid; G.board.exp = { lv };
    const b = Object.assign({}, F.budget(G));
    delete t.budget; G.userTid = keep[0]; G.board.exp = keep[1];
    return b;
  }
  function brief(sel, B) {
    const G = B.G, t = G.teams.find(x => x.abbr === sel.abbr); if (!t) return '';
    const y = sel.year, ps = L.roster(G, t.tid).sort((a, b) => b.ovr - a.ovr), goal = Season.goalFor(G, t.tid), pay = F.payroll(G, t.tid, y), b = budgetOf(G, t.tid, goal.lv), age = U.avg(ps.map(p => P.age(p, y)));
    const hurt = ps.filter(p => p.injury && p.injury.days > 0), pk = r => G.picks.filter(k => k.tid === t.tid && k.round === r).length, kpi = (l, v, s) => `<div><span>${l}</span><b>${v}</b><i>${s}</i></div>`;
    const over = F.hasTax(y) ? pay - F.taxLine(y) : 0, room = F.hasCap(y) ? F.cap(y) - pay : 0, capTxt = room > 0 ? `캡 여유 ${U.money(room)}` : over > 0 ? `사치세선 +${U.money(over)}` : F.hasCap(y) ? '캡 초과' : '샐러리캡이 없던 때';
    return `<div class="ngb">
      <div class="ngb-h" style="${App.tstyle(t)}"><span class="tbadge lg">${esc(t.abbr)}</span><div><b>${esc(t.ko)}</b><span>${esc(t.name)} · ${t.conf === 'E' ? '동부' : '서부'}</span></div></div>
      <div class="ngb-k">${kpi('전력', `${goal.rank}위`, `${goal.n}개 팀 중`)}${kpi('지난 시즌', t.prevReal ? `${t.prevReal[0]}-${t.prevReal[1]}` : '-', '실제 성적')}${kpi('평균 나이', age.toFixed(1), `${ps.length}명`)}${kpi('연봉 총액', U.money(pay), capTxt)}</div>
      <div class="ngb-g">${I('flag')}<span><b>${goal.txt}</b><br><span class="muted">맡길 돈: 연봉 예산 ${U.money(b.pay)} · 트레이드 현금 ${U.money(b.cash)}</span></span></div>
      <table class="t ngb-t"><tbody>${ps.slice(0, 7).map(p => `<tr><td class="muted">${p.pos}</td><td><b>${esc(p.name)}</b>${p.injury && p.injury.days > 0 ? ` <span class="badtx">${I('medic', 'sm')}</span>` : ''}</td><td class="r muted">${P.age(p, y)}세</td><td class="r muted">${p.contract ? U.money(p.contract.amt) : '-'}</td><td class="r">${App.ovr(p.ovr)}</td></tr>`).join('')}</tbody></table>
      <div class="small muted">${hurt.length ? `부상 ${hurt.map(p => esc(p.name)).join(', ')} · ` : ''}앞으로 4년 지명권: 1라운드 ${pk(1)}장, 2라운드 ${pk(2)}장</div></div>`;
  }
  const options = sel => `<div class="ngo">
      <label class="ngo-n ngo-nick" ${sel.mode === 'rank' ? '' : 'hidden'}><span>닉네임</span><input type="text" maxlength="12" value="${esc(sel.nick)}" placeholder="채팅방에서 쓸 이름" data-input="newNick" autocomplete="off"></label>
      <label class="ngo-n"><span>감독 이름</span><input type="text" maxlength="20" value="${esc(sel.name)}" placeholder="감독" data-input="newName" autocomplete="off"></label>
      <div class="ngo-p" role="radiogroup" aria-label="선수 성장 방식"><span>선수 성장</span>
        <label class="opt"><input type="radio" name="prog" value="real" ${sel.prog === 'real' ? 'checked' : ''} data-change="newProg"><span><b>실제 커리어 따라가기</b><span class="small muted">실존 선수가 현실의 성장·노쇠 곡선을 따릅니다. 앞으로의 드래프트에도 실제 선수가 나옵니다.</span></span></label>
        <label class="opt"><input type="radio" name="prog" value="random" ${sel.prog === 'random' ? 'checked' : ''} data-change="newProg"><span><b>무작위 성장</b><span class="small muted">시작한 뒤로 역사가 갈라집니다. 잠재력과 나이에 따라 성장이 정해집니다.</span></span></label></div>
      <label class="ngo-n"><span>저장할 곳</span><span id="newSlot"><select disabled><option>슬롯 확인 중…</option></select></span></label></div>`;
  function side(sel, B) {
    if (!sel.abbr) return `<div class="ng-hint">${I('users')}<b>맡을 팀을 고르세요</b><span class="muted">전력, 연봉, 핵심 선수, 구단의 목표가 여기에 나옵니다.</span></div>`;
    return `${brief(sel, B)}${options(sel)}<button class="btn pri big" data-act="newStart">이 팀으로 시작</button>`;
  }

  S.title = () => {
    const d = D(), sel = App.newSel;
    if (!sel.year) sel.year = d.last;
    const B = league(sel);
    if (!B.G.teams.some(t => t.abbr === sel.abbr)) sel.abbr = null;
    const years = []; for (let y = d.last; y >= d.first; y--) years.push(y);
    const seg = (act, items, cur, label) => `<div class="seg" role="group" aria-label="${label}">${items.map(([k, l]) => `<button class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}" data-act="${act}" data-k="${k}">${l}</button>`).join('')}</div>`;
    return `<div class="title"><header class="th"><div class="thw"><div class="ball"></div><div class="tht"><h1>하드우드 매니저</h1><p>${U.seasonLabel(d.first)}부터 ${U.seasonLabel(d.last)}까지, 실제 NBA 기록으로 시작하는 농구 감독 게임</p></div>${App.themeBtn()}</div></header>
      <div class="wrap">
      <div id="saves"></div>
      <section class="card ng"><h2>${I('ball')}새 게임</h2>${App.modePick(sel)}
        <div class="ng-g"><div class="ng-l"><div class="ng-top">
          <label class="ng-y"><span>시작 시즌</span><select data-change="newYear">${years.map(y => `<option value="${y}" ${y === sel.year ? 'selected' : ''}>${U.seasonLabel(y)}${NOTES[y] ? ' — ' + NOTES[y] : ''}</option>`).join('')}</select></label>
          <div class="chips ng-q" aria-label="바로 고르기">${QUICK.filter(q => q[0] >= d.first && q[0] <= d.last).map(([y, l]) => `<button class="${y === sel.year ? 'on' : ''}" aria-pressed="${y === sel.year}" data-act="newQuick" data-y="${y}">${U.seasonLabel(y)} <span>${l}</span></button>`).join('')}</div>
          ${hasLatest(sel.year) ? `<div class="ng-ro">${seg('newRoster', [['latest', '최신 로스터'], ['open', '개막 당시']], sel.roster, '로스터 기준')}<span class="small muted">${sel.roster === 'open' ? '2026년 10월 개막 때 로스터입니다. 그 뒤의 트레이드와 계약은 없었던 것으로 합니다.' : `${U.fmtDate(d.now.asOf).replace(/ \(.\)$/, '')}까지의 이적과 부상을 반영해 시즌 첫날부터 시작합니다.`}</span></div>` : ''}
          ${seasonNote(sel, B)}
        </div>
          <div class="fbar ng-f">${seg('newConf', [['all', '전체'], ['E', '동부'], ['W', '서부']], sel.conf, '컨퍼런스')}${seg('newSort', [['name', '이름순'], ['str', '전력순']], sel.sort, '정렬')}</div>
          <div class="teams" id="ngTeams">${tiles(sel, B)}</div></div>
          ${App.isPhone() ? '' : `<aside class="ng-r" id="ngSide">${side(sel, B)}</aside>`}
        </div>
      </section>
      <div id="savesNote" class="ng-foot small muted"></div>
      <p class="ng-foot small muted">선수 능력치는 Basketball-Reference 기록으로 계산했습니다. 자료 기준일 ${U.fmtDate(d.now.asOf).replace(/ \(.\)$/, '')}. NBA와 관계없는 팬 제작 게임입니다.</p>
    </div></div>`;
  };
  // 이어하기 목록은 ui-saves.js(App.afters.title)
  const again = () => { const y = window.scrollY; App.render(); window.scrollTo(0, y); };
  A.newYear = el => { App.newSel.year = +el.value; again(); };
  A.newQuick = el => { App.newSel.year = +el.dataset.y; again(); };
  // 고른 시즌 단추가 보이게 가로 줄을 맞춘다(폰)
  App.newSeek = () => { const q = document.querySelector('.ng-q'), on = q && q.querySelector('.on'); if (on) q.scrollLeft = Math.max(0, on.offsetLeft - q.offsetLeft - 12); };
  A.newRoster = el => { App.newSel.roster = el.dataset.k; again(); };
  const retile = () => { const sel = App.newSel; document.getElementById('ngTeams').innerHTML = tiles(sel, league(sel)); };
  const press = el => el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); });
  A.newConf = el => { App.newSel.conf = el.dataset.k; press(el); retile(); };
  A.newSort = el => { App.newSel.sort = el.dataset.k; press(el); retile(); };
  A.newTeam = el => {
    const sel = App.newSel, B = league(sel); sel.abbr = el.dataset.abbr;
    document.querySelectorAll('#ngTeams .tpick').forEach(b => { const on = b.dataset.abbr === sel.abbr; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const box = document.getElementById('ngSide');
    if (box) box.innerHTML = side(sel, B);
    else App.modal(`${U.seasonLabel(sel.year)} 시즌`, `${brief(sel, B)}${options(sel)}`, '<button class="btn" data-act="closeModal">다른 팀</button><button class="btn pri" data-act="newStart">이 팀으로 시작</button>');
    App.newSlotRender();
  };
  A.newName = el => { App.newSel.name = el.value; };
  A.newProg = el => { App.newSel.prog = el.value; };
  // 폰과 컴퓨터 배치가 바뀌면(태블릿 돌리기 등) 다시 그린다
  window.matchMedia(App.PHONE).addEventListener('change', () => { if (App.route.name === 'title' && globalThis.HM_DATA && !App.modalOpen && !App.typing()) again(); });

  A.newStart = async () => {
    const sel = App.newSel;
    if (!sel.abbr) return;
    const sl = App._slots || await App.slots(false);
    const n = sel.slot || 1;
    if (sl.by[n]) {
      const ok = await App.confirm('슬롯 덮어쓰기', `슬롯 ${n}에 있는 저장(${esc(sl.by[n].name)}, ${U.seasonLabel(sl.by[n].season)})을 덮어쓰고 새 게임을 시작할까요?`, '덮어쓰기');
      if (!ok) return;
    }
    App.closeModal();
    App.busy(true, '리그를 만드는 중…');
    await App.sleep(30);
    try {
      const G = league(sel).G; base = null; // 보여 준 리그를 그대로 쓴다. 다음 새 게임은 새로 만든다
      G.userTid = G.teams.find(t => t.abbr === sel.abbr).tid;
      G.manager.name = (sel.name || '').trim() || '감독'; G.settings.prog = sel.prog;
      Season.setupSeason(G, true);
      if (sel.mode === 'rank') HM.Rank.start(G, { nick: sel.nick || sel.name });
      Season.welcome(G);
      Season.scanFA(G);
      G.saveId = HM.Store.slotId(n);
      App.G = G;
      App.ui = { sorts: {}, tabs: {} }; App.live = null;
      App._slots = null; sel.slotPicked = false;
      await App.save(true, true);
    } catch (e) { console.error(e); base = null; App.busy(false); App.toast('리그를 만들지 못했습니다: ' + e.message, 5000); return; }
    App.busy(false);
    App.go(sel.mode === 'rank' ? '#/rank' : '#/inbox'); if (sel.mode === 'rank') App.rankIntro();
  };
  // 불러오기·지우기는 ui-saves.js
  A.importSave = el => {
    const f = el.files && el.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      try {
        const G = HM.Store.parseImport(r.result);
        const n = await App.pickSlot('가져온 게임을 둘 슬롯', '파일에서 가져온 게임을 어느 슬롯에 저장할까요?');
        if (!n) return;
        G.saveId = HM.Store.slotId(n);
        App.G = G; App.ui = { sorts: {}, tabs: {} }; App.live = null; App._slots = null;
        App.busy(true, '저장하는 중…'); await App.save(true, true); App.busy(false);
        App.go('#/home');
      } catch (e) { App.toast('불러오기 실패: ' + e.message, 4000); }
    };
    r.readAsText(f);
    el.value = '';
  };
})();
