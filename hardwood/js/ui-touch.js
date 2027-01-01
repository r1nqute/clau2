// 휴대폰: 넓은 표(이름 칸 고정·가장자리 흐림·민 자리 기억), 줄을 눌러 여는 선수 메뉴,
// 내리면 접히는 위 막대, 아래에서 올라오는 창, 기기의 뒤로 단추
(function () {
  const HM = globalThis.HM, App = HM.App;
  const mq = window.matchMedia ? window.matchMedia(App.PHONE) : { matches: false };
  App.phone = () => mq.matches;
  if (mq.addEventListener) mq.addEventListener('change', () => { untuck(); if (App.G && !App.live && !App.typing()) App.rerender(); });

  // ---------- 표 ----------
  // 더 볼 칸이 남은 쪽 가장자리를 흐리게 한다
  const edge = tw => { const left = tw.scrollLeft, more = tw.scrollWidth - tw.clientWidth - left; tw.classList.toggle('mr', more > 3); tw.classList.toggle('ml', left > 3); };
  App.polish = root => {
    if (!root) return;
    for (const tw of root.querySelectorAll('.tw')) {
      const t = tw.querySelector('table.t');
      if (!t || !tw.clientWidth) continue;
      // 옆으로 밀리는 표는 첫 칸(이름·시즌·날짜)을 붙여 둔다
      if (mq.matches && tw.scrollWidth > tw.clientWidth + 3 && !tw.classList.contains('stick') && !t.classList.contains('pickt')) {
        const c = t.rows[0] && t.rows[0].cells[0];
        if (c && c.offsetWidth > 30 && c.offsetWidth < tw.clientWidth * 0.52) tw.classList.add('stick');
      }
      // 단추가 있는 끝 칸은 오른쪽에 붙여 밀지 않아도 누를 수 있게 한다
      const b = t.tBodies[0] && t.tBodies[0].rows[0], z = b && b.cells.length > 2 && b.cells[b.cells.length - 1];
      tw.classList.toggle('stickr', !!(z && mq.matches && tw.scrollWidth > tw.clientWidth + 3 && z.querySelector('button.btn,a.btn') && z.offsetWidth + (tw.classList.contains('stick') ? b.cells[0].offsetWidth : 0) < tw.clientWidth * 0.82));
      edge(tw);
    }
    // 옆으로 밀리는 단추 묶음은 고른 단추가 보이게 옮긴다
    if (mq.matches) for (const s of root.querySelectorAll('.seg')) { const on = s.scrollWidth > s.clientWidth + 2 && s.querySelector('.on'); if (on) s.scrollLeft = Math.max(0, on.offsetLeft - s.offsetLeft - (s.clientWidth - on.offsetWidth) / 2); }
  };
  // 다시 그려도 옆으로 민 자리와 목록의 자리를 지킨다(정렬한 표는 처음으로)
  const KEEP = '.tw,.mlist,.pkr,.hl-list';
  App.keepPos = root => { const xs = root ? [...root.querySelectorAll(KEEP)].map(e => [e.scrollLeft, e.scrollTop]) : []; const sorted = App._sorted; App._sorted = null; return () => { const now = root ? [...root.querySelectorAll(KEEP)] : []; if (now.length !== xs.length) return; now.forEach((e, i) => { if (xs[i][1]) e.scrollTop = xs[i][1]; if (xs[i][0] && !(sorted && e.querySelector('#' + CSS.escape('tbl-' + sorted)))) e.scrollLeft = xs[i][0]; }); }; };

  // ---------- 위 막대: 내리면 접고, 올리면 편다 ----------
  let lastY = 0;
  function untuck() { const a = document.getElementById('app'); if (a) a.classList.remove('tuck'); lastY = window.scrollY; }
  App.untuck = untuck;
  document.addEventListener('scroll', e => {
    const el = e.target;
    if (el.classList && el.classList.contains('tw')) { edge(el); return; }
    if (el !== document || !mq.matches) return;
    const y = Math.max(0, window.scrollY), a = document.getElementById('app'); if (!a) return;
    if (App.modalOpen || App.route.name === 'live' || document.getElementById('top')?.classList.contains('searching')) { lastY = y; return; }
    if (y < 70 || y < lastY - 10) { a.classList.remove('tuck'); lastY = y; }
    else if (y > lastY + 10) { if (y + window.innerHeight < document.documentElement.scrollHeight - 4) a.classList.add('tuck'); lastY = y; }
  }, { passive: true, capture: true });

  // ---------- 표의 줄을 누르면 ----------
  document.addEventListener('click', e => {
    if (e.defaultPrevented || !App.G) return;
    const tr = e.target.closest('tr[data-pid]');
    if (!tr || e.target.closest('a,button,input,select,label,summary,[data-act],[data-change]')) return;
    const box = tr.querySelector('input[type=checkbox]:not(:disabled)');
    if (box) { box.click(); return; } // 고르는 표는 줄 어디를 눌러도 골라진다
    if (!mq.matches || String(window.getSelection && window.getSelection()).length) return;
    const p = App.G.players[+tr.dataset.pid];
    if (p && App.openMenu) App.openMenu(p, e.clientX, e.clientY);
  });

  // ---------- 창: 머리를 아래로 끌어 닫기 ----------
  let drag = null;
  document.addEventListener('touchstart', e => {
    const h = e.target.closest('#modal .mh'); if (!h || !mq.matches || e.target.closest('button')) return;
    drag = { box: h.closest('.box'), y: e.touches[0].clientY, d: 0, t: Date.now() };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!drag) return; drag.d = Math.max(0, e.touches[0].clientY - drag.y); drag.box.style.transform = `translateY(${drag.d}px)`; drag.box.style.transition = 'none';
  }, { passive: true });
  const drop = () => { if (!drag) return; const { box, d, t } = drag; drag = null; box.style.transition = ''; box.style.transform = ''; if (d > 110 || d > 40 && d / (Date.now() - t) > 0.6) App.closeModal(); };
  document.addEventListener('touchend', drop); document.addEventListener('touchcancel', drop);

  // ---------- 기기의 뒤로 단추 ----------
  // 창이나 메뉴가 떠 있으면 그것부터 닫고, 아니면 앞 화면으로 간다.
  // 창을 열 때 기록에 빈 자리(hwLayer)를 하나 넣어 두고, 쓰지 않은 빈 자리는 지나갈 때 건너뛴다.
  let ghost = false;
  const menuOpen = () => document.getElementById('side')?.classList.contains('open');
  App.layer = () => { if (ghost || !mq.matches) return; try { history.pushState({ hwLayer: 1 }, ''); ghost = true; } catch (e) { /* 막힌 틀에서는 그냥 둔다 */ } };
  App.leftLayer = () => { ghost = false; };
  window.addEventListener('popstate', e => {
    const st = e.state || {}, was = ghost; ghost = !!st.hwLayer;
    if (App.modalOpen) { App.closeModal(); return; }
    if (menuOpen()) { document.getElementById('side').classList.remove('open'); return; }
    if (App.menuShown && App.menuShown()) { App.hideCard(); return; }
    if (was && !st.hwLayer && App.useHash && location.hash !== '#/' + App.path()) return; // 뒤로 간 것이 아니라 링크를 눌러 다른 화면으로 간 것
    if (ghost || was) { ghost = false; try { history.back(); } catch (x) { /* 무시 */ } if (!st.hw) return; }
    if (!App.useHash && st.hw !== undefined) App.goState(st.hw);
  });
})();
