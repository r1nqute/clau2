// 저장 슬롯 화면: 타이틀의 이어하기, 설정의 슬롯 관리, 슬롯 고르기 창
(function () {
  const HM = globalThis.HM;
  const U = HM.U, App = HM.App, St = HM.Store, I = HM.Icon;
  const esc = U.esc;
  const A = App.acts;
  const N = St.SLOTS;

  // 슬롯 현황: { by: {n: meta}, legacy: [meta], cloud: bool }
  async function slots(localOnly) {
    let list = [];
    const cloud = St.cloud ? await St.cloud.available() : false;
    try { list = localOnly || !cloud ? (await St.list()).map(m => Object.assign({}, m, { slot: St.slotOf(m.id), local: m.updated })) : await St.listAll(); } catch (e) { list = []; }
    const by = {}, legacy = [];
    for (const m of list) { const n = St.slotOf(m.id); if (n >= 1 && n <= N) by[n] = m; else legacy.push(m); }
    App._slots = { by, legacy, cloud };
    return App._slots;
  }
  App.slots = slots;
  const firstEmpty = s => { for (let n = 1; n <= N; n++) if (!s.by[n]) return n; return 0; };
  const where = m => m.cloud && m.local ? `<span class="pill good">${I('cloud', 'sm')}클라우드 · 이 기기</span>` : m.cloud ? `<span class="pill good">${I('cloud', 'sm')}클라우드</span>` : `<span class="pill">${I('device', 'sm')}이 기기</span>`;
  const info = m => `<span class="tbadge" style="${App.tstyle({ colors: m.colors || ['#555555', '#cccccc'] })}">${esc(m.team)}</span>
    <div style="flex:1;min-width:0"><b>${esc(m.name)}</b>${m.rk ? ` <span class="pill xs gold">랭크 ${esc(m.rk)}</span>` : ''}<div class="small muted">${U.seasonLabel(m.season)} · ${U.fmtDate(m.date)} · ${App.phaseTxt(m.phase)}</div>
    <div class="small faint">${new Date(m.updated).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} 저장 ${where(m)}</div></div>`;

  // ---------- 타이틀: 이어하기 ----------
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : m < 10080 ? `${Math.round(m / 1440)}일 전` : new Date(ms).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }); };
  const importBtn = '<label class="btn sm"><input type="file" accept="application/json,.json" style="display:none" data-change="importSave">저장 파일 불러오기</label>';
  // 마지막에 한 게임은 크게, 나머지는 목록으로
  function titleHtml(s) {
    const all = Object.values(s.by).concat(s.legacy).sort((a, b) => (b.updated || 0) - (a.updated || 0)); if (!all.length) return '';
    const no = m => St.slotOf(m.id) ? `슬롯 ${St.slotOf(m.id)}` : '이전 방식 저장', [m, ...rest] = all;
    const row = x => `<div class="slot-row"><span class="slot-no">${St.slotOf(x.id) || '-'}</span>${info(x)}
      <div class="slot-acts"><button class="btn pri sm" data-act="loadSave" data-id="${esc(x.id)}">불러오기</button><button class="btn sm danger" data-act="delSave" data-id="${esc(x.id)}">삭제</button></div></div>`;
    return `<section class="rz" style="${App.tstyle({ colors: m.colors || ['#555555', '#cccccc'] })}"><span class="tbadge lg">${esc(m.team)}</span>
        <div class="rz-i"><b>${esc(m.name)}${m.rk ? ` <span class="pill xs gold">랭크 ${esc(m.rk)}</span>` : ''}</b><span>${U.seasonLabel(m.season)} · ${U.fmtDate(m.date).replace(/^\d+년 /, '')} · ${App.phaseTxt(m.phase)}${m.rec ? ` · ${esc(m.rec)}` : ''}</span><span class="rz-s">${no(m)} · ${ago(m.updated)} 저장${m.cloud ? ` · ${I('cloud', 'sm')} 클라우드` : ''}</span></div>
        <div class="rz-b"><button class="btn pri" data-act="loadSave" data-id="${esc(m.id)}">${I('play')}이어서 하기</button><button class="iconbtn" data-act="delSave" data-id="${esc(m.id)}" aria-label="이 저장 삭제" title="이 저장 삭제">${I('close')}</button></div></section>
      ${rest.length ? `<details class="card rzl" ${rest.length < 3 ? 'open' : ''}><summary>다른 저장 ${rest.length}개<span class="small muted">슬롯 ${Object.keys(s.by).length}/${N} 사용</span></summary><div class="slot-list">${rest.map(row).join('')}</div>${s.legacy.length ? '<p class="small muted" style="margin:8px 0 0">번호가 없는 저장은 불러오면 빈 슬롯으로 옮겨집니다.</p>' : ''}</details>` : ''}`;
  }
  App.afters.title = async () => {
    App.newSeek();
    const el = document.getElementById('saves'); if (!el) return;
    const s0 = await slots(true);
    const note = document.getElementById('savesNote'), say = t => { if (note) note.innerHTML = `<span>${t}</span>${importBtn}`; };
    el.innerHTML = titleHtml(s0); say(`${I('cloud', 'sm')} 클라우드 저장을 확인하는 중…`);
    App.newSlotRender();
    const s = await slots(false);
    if (document.getElementById('saves') !== el) return;
    const err = St.cloud && St.cloud.status().err;
    el.innerHTML = titleHtml(s);
    say(s.cloud ? (err ? `${I('warn', 'sm')} 클라우드 목록을 읽지 못했습니다: ${esc(err)}` : `${I('cloud', 'sm')} 진행할 때마다 이 기기와 클라우드(내 계정에만 보임)에 함께 저장됩니다.`) : `${I('device', 'sm')} 이 화면에서는 브라우저에만 저장됩니다. 브라우저 자료를 지우면 사라지니, 가끔 설정에서 "파일로 내보내기"로 백업하세요.`);
    App.newSlotRender();
  };
  // 새 게임: 저장할 슬롯 고르기
  App.newSlotRender = () => {
    const el = document.getElementById('newSlot'); const s = App._slots; if (!el || !s) return;
    const sel = App.newSel;
    if (!sel.slot || (s.by[sel.slot] && !sel.slotPicked)) sel.slot = firstEmpty(s) || 1;
    el.innerHTML = `<select data-change="newSlotSel" aria-label="저장 슬롯">${Array.from({ length: N }, (_, i) => i + 1).map(n => `<option value="${n}" ${n === sel.slot ? 'selected' : ''}>슬롯 ${n} — ${s.by[n] ? `${esc(s.by[n].team)} ${U.seasonLabel(s.by[n].season)} (덮어씀)` : '비어 있음'}</option>`).join('')}</select>`;
  };
  A.newSlotSel = el => { App.newSel.slot = +el.value; App.newSel.slotPicked = true; };

  // 불러오기(이전 방식 저장은 빈 슬롯으로 옮긴다)
  A.loadSave = async el => {
    const id = el.dataset.id;
    const s = App._slots || await slots(false);
    const hint = Object.values(s.by).concat(s.legacy).find(m => m.id === id);
    App.busy(true, '불러오는 중…');
    let G;
    try { G = await St.loadBest(id, hint); }
    catch (e) { App.busy(false); App.toast('불러오기 실패: ' + e.message, 5000); return; }
    G.saveId = id; // 불러온 자리에 이어서 저장한다
    App.G = G; App.ui = { sorts: {}, tabs: {} }; App.live = null;
    if (G._cloudOlder) { delete G._cloudOlder; App.toast('클라우드의 마지막 저장이 손상되어 바로 앞 저장을 불러왔습니다', 5000); }
    if (!St.slotOf(G.saveId)) {
      const n = firstEmpty(s);
      if (n) {
        G.saveId = St.slotId(n);
        App.busy(true, `${U.josa(`슬롯 ${n}`, '으로/로')} 옮기는 중…`);
        const ok = await App.save(true, true);
        if (ok) { const r = await St.delAll(id); App.toast(`이전 저장을 ${U.josa(`슬롯 ${n}`, '으로/로')} 옮겼습니다${r.ok ? '' : ` (이전 클라우드 사본은 남아 있음: ${r.err})`}`, 4000); }
      } else App.toast('빈 슬롯이 없어 이전 방식 저장으로 계속합니다', 4000);
    }
    App.busy(false);
    App.go('#/home');
  };
  // 지우기: 이 기기와 클라우드 모두
  A.delSave = async el => {
    const id = el.dataset.id;
    const s = App._slots || await slots(false);
    const m = Object.values(s.by).concat(s.legacy).find(x => x.id === id);
    const n = St.slotOf(id);
    if (App.G && App.G.saveId === id) { App.toast('지금 하고 있는 게임의 슬롯은 지울 수 없습니다', 3000); return; }
    const ok = await App.confirm('저장 삭제', `${n ? `슬롯 ${n}` : '이 저장'}${m ? `(${esc(m.name)}, ${U.seasonLabel(m.season)})` : ''}의 내용을 이 기기와 클라우드에서 지울까요? 되돌릴 수 없습니다.`, '삭제');
    if (!ok) return;
    App.busy(true, '지우는 중…');
    const r = await St.delAll(id);
    App.busy(false);
    App.toast(r.ok ? `${U.josa(n ? `슬롯 ${n}` : '저장', '을/를')} 지웠습니다` : `클라우드에서 지우지 못했습니다: ${r.err} — 다시 시도하세요`, r.ok ? 2500 : 6000);
    App._slots = null;
    if (App.route.name === 'settings') App.afters.settings(); else App.render();
  };
  // 슬롯 고르기 창(파일 가져오기 등): 고른 번호 또는 null
  App.pickSlot = (title, note) => new Promise(async res => {
    const s = await slots(false);
    App.modal(title, `${note ? `<p class="small muted">${note}</p>` : ''}<div class="slot-list">${Array.from({ length: N }, (_, i) => i + 1).map(n => `<button class="slot-row slot-pick" data-act="pickSlotGo" data-n="${n}"><span class="slot-no">${n}</span>${s.by[n] ? info(s.by[n]) + '<span class="pill warn">덮어씀</span>' : '<div class="muted" style="flex:1">비어 있음</div>'}</button>`).join('')}</div>`,
      '<button class="btn" data-act="closeModal">취소</button>');
    App._pickRes = res; // 창을 답 없이 닫으면 App.closeModal이 null로 알려 준다
  });
  A.pickSlotGo = async el => {
    const n = +el.dataset.n, s = App._slots, r = App._pickRes;
    App._pickRes = null; App.closeModal();
    if (s && s.by[n] && !await App.confirm('슬롯 덮어쓰기', `슬롯 ${n}의 저장(${esc(s.by[n].name)}) 위에 덮어쓸까요?`, '덮어쓰기')) return r && r(null);
    if (r) r(n);
  };

  // ---------- 설정: 슬롯 관리 ----------
  App.saveCardHtml = () => `<section class="card" id="saveCard"><h2>${I('save')}저장 슬롯<span class="r"><button class="btn pri sm" data-act="saveNow">지금 저장</button> <button class="btn sm" data-act="exportSave">파일로 내보내기</button> <button class="btn sm" data-act="toTitle">타이틀로</button></span></h2>
    <div class="small savest" id="cloudSt">저장 상태 확인 중…</div>
    <label class="ck" style="margin:10px 0 0"><input type="checkbox" ${App.G.settings.autosave !== false ? 'checked' : ''} data-change="autosave"> 진행하거나 무언가 바꿀 때마다 자동 저장</label>
    <p class="note" style="margin:10px 0">지금 게임은 <b>슬롯 ${St.slotOf(App.G.saveId) || '-'}</b>에 자동 저장됩니다. 다른 슬롯에 저장하면 지금 상태의 복사본이 그 슬롯에 남습니다(트레이드 전 같은 되돌아갈 지점). 그 슬롯을 불러오면 거기서부터 이어서 진행합니다.</p>
    <div class="slot-list" id="slotList"><div class="small muted">슬롯을 읽는 중…</div></div></section>`;
  App.afters.settings = async () => {
    const st = document.getElementById('cloudSt'); const box = document.getElementById('slotList');
    if (!st && !box) return;
    const s = await slots(false);
    const G = App.G; if (!G) return;
    const cur = St.slotOf(G.saveId);
    const cs = St.cloud ? St.cloud.status() : { state: 'off' };
    const t = x => x ? new Date(x).toLocaleTimeString('ko-KR') : '';
    if (st && document.body.contains(st)) {
      const local = App.lastSave.localErr ? `<span class="badtx">${I('warn', 'sm')} 이 기기 저장 실패: ${esc(App.lastSave.localErr)}</span>` : `${I('device', 'sm')} 이 기기 저장${App.lastSave.local ? ` · 마지막 ${t(App.lastSave.local)}` : ''}`;
      const cl = !s.cloud ? `${I('warn', 'sm')} 이 화면에서는 클라우드 저장을 쓸 수 없습니다(브라우저에만 저장). 가끔 "파일로 내보내기"로 백업하세요.`
        : cs.state === 'error' ? `<span class="badtx">${I('warn', 'sm')} 클라우드 저장 실패: ${esc(cs.err)}</span> <button class="btn sm" data-act="saveNow">다시 저장</button>`
        : `${I('cloud', 'sm')} 클라우드 저장 켜짐(내 계정에만 보임)${cs.last ? ` · 마지막 ${t(cs.last)}` : ' · 곧 첫 저장'}`;
      st.innerHTML = `${local}<br>${cl}`;
    }
    if (box && document.body.contains(box)) {
      const legacy = s.legacy.filter(m => m.id !== G.saveId);
      box.innerHTML = Array.from({ length: N }, (_, i) => i + 1).map(n => {
        const m = s.by[n];
        const isCur = n === cur;
        const acts = isCur ? `<span class="pill good">지금 게임</span>`
          : `<button class="btn sm" data-act="saveCopy" data-n="${n}">${m ? '여기에 덮어 저장' : '여기에 저장'}</button>${m ? `<button class="btn sm" data-act="slotLoad" data-id="${esc(m.id)}">불러오기</button><button class="btn sm danger" data-act="delSave" data-id="${esc(m.id)}">삭제</button>` : ''}`;
        return `<div class="slot-row ${isCur ? 'cur' : ''}"><span class="slot-no">${n}</span>${m ? info(m) : '<div class="muted" style="flex:1">비어 있음</div>'}<div class="slot-acts">${acts}</div></div>`;
      }).join('') + (legacy.length ? `<h3 style="margin-top:10px">이전 방식 저장</h3>` + legacy.map(m => `<div class="slot-row"><span class="slot-no">-</span>${info(m)}<div class="slot-acts"><button class="btn sm danger" data-act="delSave" data-id="${esc(m.id)}">삭제</button></div></div>`).join('') : '');
    }
  };
  // 지금 상태의 복사본을 다른 슬롯에
  A.saveCopy = async el => {
    const n = +el.dataset.n; const G = App.G; if (!G) return;
    const s = App._slots || await slots(false);
    if (s.by[n]) { const ok = await App.confirm('슬롯 덮어쓰기', `슬롯 ${n}의 저장(${esc(s.by[n].name)}, ${U.seasonLabel(s.by[n].season)})을 지금 상태로 덮어쓸까요?`, '덮어쓰기'); if (!ok) return; }
    App.busy(true, `슬롯 ${n}에 저장하는 중…`);
    await App.save(true);
    const copy = JSON.parse(JSON.stringify(G)); copy.saveId = St.slotId(n);
    let localOk = true; try { await St.save(copy); } catch (e) { localOk = false; }
    const hasCloud = St.cloud ? await St.cloud.available() : false;
    const cloudOk = hasCloud ? await St.cloud.save(copy) : null;
    App.busy(false);
    App.toast(`슬롯 ${n}에 저장했습니다 (${[localOk ? '이 기기 ✓' : '이 기기 ✗', hasCloud ? (cloudOk ? '클라우드 ✓' : '클라우드 ✗ ' + St.cloud.status().err) : null].filter(Boolean).join(' · ')})`, cloudOk === false ? 5000 : 2500);
    App.afters.settings();
  };
  // 다른 슬롯으로 갈아타기(지금 게임은 먼저 저장)
  A.slotLoad = async el => {
    const id = el.dataset.id; const n = St.slotOf(id);
    const ok = await App.confirm('슬롯 불러오기', `지금 게임을 저장하고 ${U.josa(`슬롯 ${n}`, '을/를')} 불러올까요? 이후 자동 저장은 슬롯 ${n}에 됩니다.`, '불러오기');
    if (!ok) return;
    App.busy(true, '저장하는 중…');
    await App.save(true, true);
    App.busy(false);
    App._slots = null;
    await A.loadSave({ dataset: { id } });
  };
})();
