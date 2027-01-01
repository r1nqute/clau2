// 설정: 저장 · 자동 진행 · 화면과 게임 / 해임과 새 일자리
(function () {
  const HM = globalThis.HM;
  const U = HM.U, L = HM.L, Season = HM.Season, App = HM.App, I = HM.Icon;
  const S = App.screens, A = App.acts, esc = U.esc;
  const G_ = () => App.G, D = () => globalThis.HM_DATA;

  S.settings = tab => tab === 'auto' ? auto() : tab === 'game' ? game() : save();
  function save() { App.head({ title: '저장', sub: '저장 슬롯 10개 · 이 기기와 내 클라우드에 함께 저장합니다' }); return App.saveCardHtml(); }

  // ---------- 자동 진행(턴 끄기) ----------
  const tog = (k, title, desc) => `<label class="opt"><input type="checkbox" ${Season.autoSet(G_())[k] ? 'checked' : ''} data-change="autoTog" data-k="${k}"><span><b>${title}</b><span class="small muted">${desc}</span></span></label>`;
  const sel = (k, opts) => { const v0 = Season.autoSet(G_())[k]; return opts.map(([v, l, d]) => `<label class="opt"><input type="radio" name="auto-${k}" value="${v}" ${(v0 || 'off') === v ? 'checked' : ''} data-change="autoSel" data-k="${k}"><span><b>${l}</b><span class="small muted">${d}</span></span></label>`).join(''); };
  function auto() {
    App.head({ title: '자동 진행', sub: '끈 단계는 코치진이 처리하고 멈추지 않고 넘어갑니다', acts: '<button class="btn sm" data-act="autoPreset" data-p="fast">지루한 부분 모두 자동</button><button class="btn sm" data-act="autoPreset" data-p="full">모두 직접</button>' });
    return `<div class="grid g2">
      ${App.panel('우리 경기 날 멈추기', `<div class="grid">${sel('games', [['all', '모든 경기', '경기마다 멈춥니다'], ['playoffs', '플레이오프만', '정규시즌 경기는 자동으로 치릅니다'], ['none', '멈추지 않음', '모든 경기를 자동으로 치르고, 계속을 누르면 1주일씩 진행합니다']])}</div>`, { ic: 'calendar' })}
      ${App.panel('멈췄을 때 경기 방식', `<div class="grid">${sel('gameMode', [['ask', '매번 묻기', '경기 전 화면에서 고릅니다'], ['live', '바로 생중계', '경기 전 화면 없이 생중계로'], ['quick', '바로 결과', '경기 전 화면 없이 결과만']])}</div>`, { ic: 'play' })}
      ${App.panel('코치에게 맡길 단계', `<div class="grid">${tog('preseason', '프리시즌 건너뛰기', '새 시즌이 오면 바로 개막까지 진행합니다. 로스터가 넘치면 코치가 정리합니다.')}${tog('draft', '드래프트 자동', '우리 지명도 코치가 합니다.')}${tog('resign', '재계약 자동', '계약이 끝나는 선수를 코치가 판단해 재계약하거나 보냅니다.')}${tog('fa', '자유계약 시장 자동', 'FA 기간을 멈추지 않고 넘기며, 코치가 필요한 선수와 계약합니다.')}</div>`, { ic: 'skip' })}
      ${App.panel('드래프트 우선권', `<div class="grid">${sel('draftFirst', [['round1', '1라운드 맨 먼저', '1라운드에서 우리 팀이 가장 먼저 지명합니다'], ['all', '모든 라운드 맨 먼저', '두 라운드 모두 가장 먼저 지명합니다'], ['off', '끄기', '로터리와 성적 순서를 그대로 따릅니다']])}</div><p class="small muted" style="margin:8px 0 0">지명권이 없는 해에는 하나를 받습니다.</p>`, { ic: 'cap' })}
      <div class="span2">${App.panel('알림과 멈춤', `<div class="grid g2">${tog('halftime', '생중계 하프타임 정지', '하프타임에 잠깐 멈춥니다.')}${tog('offers', '트레이드 제안 받기', '끄면 다른 구단이 제안을 보내지 않습니다.')}${tog('minorInjury', '가벼운 부상 알림', '끄면 7일 이상 결장하는 부상만 알립니다.')}${tog('posSugg', '포지션 변경 제안', '기록과 능력치가 다른 포지션에 더 맞는 선수가 보이면 매주 월요일에 제안합니다.')}${tog('watchStop', '관심 선수 알림 때 멈추기', '저장한 조건이나 관심 선수가 시장에 나오면 진행을 멈춥니다.')}</div>`, { ic: 'bell' })}</div>
    </div><p class="note" style="margin-top:10px">위쪽 <b>계속</b> 단추 옆 화살표의 건너뛰기(1주일·트레이드 마감까지·시즌 끝까지·오프시즌 건너뛰기·다음 시즌 개막까지)와 함께 쓰면 더 빨리 진행할 수 있습니다.</p>`;
  }
  A.autoTog = el => { Season.autoSet(G_())[el.dataset.k] = el.checked; App.toast('설정을 바꿨습니다'); App.autosave(); };
  A.autoSel = el => { Season.autoSet(G_())[el.dataset.k] = el.value; App.toast('설정을 바꿨습니다'); App.autosave(); App.rerender(); };
  A.autoPreset = el => {
    const s = Season.autoSet(G_()), fast = el.dataset.p === 'fast';
    Object.assign(s, fast ? { games: 'playoffs', gameMode: 'ask', preseason: true, draft: true, resign: true, fa: true, halftime: false, minorInjury: false } : { games: 'all', gameMode: 'ask', preseason: false, draft: false, resign: false, fa: false, halftime: true, offers: true, minorInjury: true });
    App.toast(fast ? '지루한 부분을 모두 자동으로 바꿨습니다' : '모든 단계를 직접 하도록 바꿨습니다'); App.autosave(); App.rerender();
  };

  // ---------- 화면·게임 ----------
  function game() {
    const G = G_(), d = D(), th = App.themePref(), n = Object.keys(d.players).length;
    App.head({ title: '화면과 게임' });
    const opt = (name, v, cur, l, desc, chg) => `<label class="opt"><input type="radio" name="${name}" value="${v}" ${cur === v ? 'checked' : ''} data-change="${chg}"><span><b>${l}</b>${desc ? `<span class="small muted">${desc}</span>` : ''}</span></label>`;
    return `<div class="cols"><div class="stack">${App.rankOn() ? App.panel('감독 채팅', App.chatSetHtml(), { ic: 'chat' }) : ''}
      ${App.panel('뉴스', App.newsSetHtml(), { ic: 'news' })}
      ${App.panel('화면 테마', `<div class="grid g3">${opt('theme', 'dark', th, `${I('moon', 'sm')} 어둡게`, '', 'theme')}${opt('theme', 'light', th, `${I('sun', 'sm')} 밝게`, '', 'theme')}${opt('theme', 'system', th, '기기 설정 따르기', '', 'theme')}</div>`, { ic: 'sun', r: '위쪽 막대의 단추로도 바꿀 수 있습니다' })}
      ${App.panel('선수 성장 방식', `<div class="grid g2">${opt('progMode', 'real', G.settings.prog, '실제 커리어 따라가기', '실제 기록이 있는 선수는 그 길을 따르고, 기록이 끝나면 잠재력에 따라 자랍니다', 'progMode')}${opt('progMode', 'random', G.settings.prog, '무작위 성장', '모든 선수가 잠재력과 나이, 출전 시간에 따라 매번 다르게 자랍니다', 'progMode')}</div><p class="small muted" style="margin:8px 0 0">바꾸면 다음 시즌부터 적용됩니다.</p>`, { ic: 'chart' })}</div>
      <div class="stack">
      ${App.panel('이 게임', `<div class="kv small"><span>시작 시즌</span><span>${U.seasonLabel(G.startYear)}</span><span>지금 시즌</span><span>${U.seasonLabel(G.season)}</span><span>리그</span><span>${G.teams.filter(t => !(t.since > G.season)).length}개 팀</span><span>저장 슬롯</span><span>${HM.Store.slotOf(G.saveId) || '-'}번</span></div>`, { ic: 'info' })}
      ${App.panel('자료', `<div class="kv small"><span>실제 로스터 기준일</span><span>${d.now ? U.fmtDate(d.now.asOf) : '-'}</span><span>담긴 시즌</span><span>${U.seasonLabel(d.first)} ~ ${U.seasonLabel(d.last)}</span><span>담긴 선수</span><span>${n.toLocaleString()}명</span></div><p class="small muted" style="margin:8px 0 0">선수 능력치는 Basketball-Reference 기록으로 계산했고, 트레이드·부상·지명권은 NBA와 언론 보도를 따랐습니다. 계약 금액은 능력과 그 시즌의 샐러리캡으로 추정한 값입니다. 이 게임은 NBA와 관계없는 팬 제작 시뮬레이션입니다.</p>`, { ic: 'list' })}</div></div>`;
  }
  A.saveNow = () => App.save();
  A.exportSave = async () => {
    const r = await HM.Store.exportFile(G_());
    App.toast(r === 'saved' ? '저장 파일을 내보냈습니다' : r === 'declined' ? '내보내기를 취소했습니다' : '이 화면에서는 파일로 내보낼 수 없습니다. 브라우저에서 열어 보세요', 3500);
  };
  A.toTitle = async () => {
    App.busy(true, '저장하는 중…');
    await App.save(true, true); // 클라우드까지 올린 뒤 나간다
    App.busy(false);
    App.G = null; App.live = null; App._slots = null; App.go('#/title');
  };
  A.autosave = el => { G_().settings.autosave = el.checked; if (el.checked) App.save(true); };
  A.progMode = el => { G_().settings.prog = el.value; App.toast('다음 시즌부터 적용됩니다'); App.autosave(); };
  A.theme = el => { App.setTheme(el.value); };

  // ---------- 해임 ----------
  S.fired = () => {
    const G = G_(), open = G.teams.filter(t => t.tid !== G.fired.team && !(t.since > G.season)).map(t => ({ t, s: L.strength(G, t.tid), r: L.rec(G, t.tid) })).sort((a, b) => a.s - b.s).slice(0, 8), h = Object.keys(G.history).map(Number).filter(y => G.history[y].user), w = U.sum(h.map(y => G.history[y].user.w)), l = U.sum(h.map(y => G.history[y].user.l));
    App.head({ title: '해임되었습니다', sub: `${esc(G.teams[G.fired.team].ko)} 이사회가 동행을 끝냈습니다` });
    return `<div class="cols"><section class="card"><h2>${I('pen')}감독을 찾는 구단</h2><p style="margin:0 0 10px">하지만 농구계는 넓습니다. 새 팀을 고르면 이사회 신뢰 50에서 다시 시작합니다.</p><div class="teams">${open.map(x => `<button class="tpick" data-act="newJob" data-tid="${x.t.tid}"><span class="tbadge" style="${App.tstyle(x.t)}">${esc(x.t.abbr)}</span><span class="info"><b>${App.tko(x.t)}</b><span>전력 ${Math.round(x.s)} · ${x.r.w}승 ${x.r.l}패</span></span></button>`).join('')}</div></section>
      <div class="stack">${App.panel('감독 경력', `<div class="kv small"><span>시즌</span><span>${h.length}</span><span>성적</span><span>${w}승 ${l}패</span><span>우승</span><span>${h.filter(y => G.history[y].user.po >= 4).length}회</span></div>`, { ic: 'person' })}<div class="row"><button class="btn" data-act="toTitle">타이틀로</button></div></div></div>`;
  };
  A.newJob = el => {
    const G = G_(), t = G.teams[+el.dataset.tid], old = G.teams[G.userTid];
    // 옛 팀은 코치가 맡고, 새 팀은 기본 전술·로테이션에서 시작한다
    old.rotation = { auto: true, starters: [], minutes: {} }; old.instr = {};
    G.userTid = t.tid; G.fired = null; G.board.conf = 50;
    t.rotation = { auto: true, starters: [], minutes: {} }; t.instr = {}; t.tacSet = null;
    G.shortlist = Season.shortlist(G).filter(id => G.players[id] && G.players[id].tid !== t.tid);
    Season.msg(G, `${t.ko} 부임`, '새 구단에서 다시 시작합니다. 이사회는 당장 큰 기대를 하지 않습니다.', { type: 'board' });
    G.board.exp = { lv: 1, txt: '팀을 추스르고 미래를 준비하라', rank: 0 };
    App.ui.trade = null; App.autosave(); App.go('#/home');
  };
})();
