/* Độ rộng menu trái trên máy tính: kéo tay nắm ở mép phải để co giãn, bấm « hoặc kéo hẹp quá thì thu thành cột biểu tượng.
   Nhớ theo máy (localStorage bcn_side). Từ 1100 px trở xuống menu là ngăn kéo nên không dùng. SD.sideFit có test. */
(function () {
  'use strict';
  const SD = window.SD;
  const KEY = 'bcn_side';
  const DEF = 248, MIN = 210, MAX = 380, SNAP = 160, RAIL = 72;

  /* x: bề rộng đang kéo tới; prev: bề rộng trước đó, giữ lại để mở ra như cũ */
  SD.sideFit = (x, prev) => (x < SNAP ? { w: prev, mini: true } : { w: Math.min(MAX, Math.max(MIN, Math.round(x))), mini: false });
  if (typeof document === 'undefined') return;

  const { h } = SD.u;
  let state = { w: DEF, mini: false };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.w) state = { w: SD.sideFit(Math.max(s.w, SNAP), DEF).w, mini: !!s.mini }; } catch (e) { /* lựa chọn hỏng thì dùng mặc định */ }

  const say = () => (state.mini ? 'Mở rộng menu' : 'Thu gọn menu');
  const paint = () => {
    const root = document.documentElement;
    root.style.setProperty('--side-w', (state.mini ? RAIL : state.w) + 'px');
    root.classList.toggle('side-mini', state.mini);
    document.querySelectorAll('.side-tgl').forEach((b) => { b.textContent = state.mini ? '»' : '«'; b.title = say(); b.setAttribute('aria-label', say()); });
  };
  /* lưu rồi báo đổi cỡ để thanh lọc ghim và biểu đồ vẽ lại đúng chỗ */
  const set = (next) => {
    state = next;
    paint();
    localStorage.setItem(KEY, JSON.stringify(state));
    dispatchEvent(new Event('resize'));
  };

  SD.sideToggle = () => h('button', { class: 'side-tgl', type: 'button', title: say(), 'aria-label': say(), onclick: () => set({ w: state.w, mini: !state.mini }) }, state.mini ? '»' : '«');

  SD.sideGrip = () => {
    const grip = h('div', { class: 'side-grip', role: 'separator', 'aria-orientation': 'vertical', tabindex: '0', 'aria-label': 'Đổi độ rộng menu', title: 'Kéo để đổi độ rộng, bấm đúp để về mặc định' });
    grip.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      const left = document.querySelector('.app > .side').getBoundingClientRect().left;
      const move = (ev) => { state = SD.sideFit(ev.clientX - left, state.w); paint(); };
      const up = () => { grip.removeEventListener('pointermove', move); set(state); };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up, { once: true });
      grip.addEventListener('pointercancel', up, { once: true });
    });
    grip.addEventListener('dblclick', () => set({ w: DEF, mini: false }));
    grip.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -24, ArrowRight: 24 }[e.key];
      if (!step) return;
      e.preventDefault();
      set(state.mini ? { w: state.w, mini: step < 0 } : SD.sideFit(state.w + step < MIN && step < 0 ? 0 : state.w + step, state.w));
    });
    return grip;
  };
  paint();
})();
