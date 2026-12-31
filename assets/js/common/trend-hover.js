/* Hộp rê chuột và nút "Cách đọc" của trang Xu hướng & mùa vụ. Phần tính ở trend-notes.js, hộp ở tip.js.
   const H = SD.vc.trendHover(ser, { metric, noteOf, gross }) rồi H.cell(ô, tháng) hoặc H.chart('line' | 'cum') */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;
  const V = SD.vc;

  V.trendGuide = (notes) => U.tip('ⓘ Cách đọc', { level: 'info', title: 'Cần lưu ý khi xem', notes });

  V.trendHover = (ser, o) => {
    const T = SD.trendNotes.build(ser, o.metric, o.noteOf);
    /* lũy kế luôn là cộng dồn, kể cả khi đang xem chỉ số bình quân/ngày */
    const C = o.metric === 'd' ? SD.trendNotes.build(ser, 'r', o.noteOf) : T;
    const fmt = (v) => (o.metric === 'q' ? U.int(v) : U.vnd(v) + ' đ');

    const against = (c) => {
      if (c.miss) return h('span', { class: 'mute' }, c.miss);
      if (c.total === undefined) return [fmt(c.base), ' · ', U.delta(c.perDay), o.metric === 'd' ? null : ' BQ/ngày'];
      const differs = Math.abs((c.total || 0) - (c.perDay || 0)) >= 0.0005;
      return [fmt(c.base), ' · ', U.delta(c.total), differs ? [' (BQ/ngày ', U.delta(c.perDay), ')'] : null];
    };

    /* các dòng so sánh của một tháng; withYtd = false khi hộp đã ghi lũy kế ở trên */
    const rows = (m, withYtd) => {
      const prev = T.against(m, 1), last = T.against(m, 12), ytd = withYtd && m.slice(5) !== '01' && C.ytd(m), avg = T.avg12(m);
      return [
        [`Tháng trước (${U.monthVN(prev.key)})`, against(prev)],
        [`Cùng kỳ (${U.monthVN(last.key)})`, against(last)],
        ytd ? [`Lũy kế T1–T${Number(m.slice(5))} so cùng kỳ`, U.delta(ytd.pct)] : null,
        avg !== null ? ['So bình quân 12 tháng trước', U.delta(avg)] : null,
      ].filter(Boolean);
    };

    const monthInfo = (s) => ({
      level: 'info', title: `${U.monthVN(s.m)}: ${fmt(T.value(s))}${o.metric === 'd' ? '/ngày' : ''}${o.gross && o.metric !== 'q' ? ' ' + SD.vat.word() : ''}`,
      rows: [o.gross ? [SD.vat.Alt(), U.vnd(s.gross) + ' đ'] : null, ...rows(s.m, true)].filter(Boolean),
      notes: T.notes(s.m),
    });

    /* biểu đồ theo tháng, mỗi đường một năm: mỗi năm một dòng, chi tiết và lưu ý theo năm mới nhất đang có số */
    const chartInfo = (points, kind) => {
      const month = String(points[0].dataIndex + 1).padStart(2, '0');
      const have = points.filter((p) => p.parsed.y !== null && T.at(p.dataset.label + '-' + month));
      if (!have.length) return null;
      const lines = have.map((p) => {
        const m = p.dataset.label + '-' + month;
        const ytd = kind === 'cum' ? C.ytd(m) : null;
        const value = kind === 'cum' && o.metric === 'd' ? U.vnd(p.parsed.y) + ' đ' : fmt(p.parsed.y);
        return [h('span', null, h('i', { class: 'tipdot', style: { background: p.dataset.borderColor } }), p.dataset.label),
          [value, ytd ? [' · so cùng kỳ ', U.delta(ytd.pct)] : null]];
      });
      const m = have[have.length - 1].dataset.label + '-' + month;
      return {
        level: 'info', title: (kind === 'cum' ? 'Lũy kế đến tháng ' : 'Tháng ') + Number(month),
        rows: lines, head: U.monthVN(m) + ' so với', more: rows(m, kind !== 'cum'), notes: T.notes(m),
      };
    };

    const chart = (kind) => ({
      enabled: false,
      external: ({ chart: c, tooltip }) => {
        const cv = c.canvas;
        const show = () => {
          const info = tooltip.opacity && tooltip.dataPoints ? chartInfo(tooltip.dataPoints, kind) : null;
          if (!info) return U.tipHide(cv);
          const r = cv.getBoundingClientRect();
          const x = r.left + tooltip.caretX + 14, y = r.top + tooltip.caretY;
          return U.tipAt(cv, info, { left: x, top: y, bottom: y }, tooltip.dataPoints[0].dataIndex);
        };
        /* đã cuộn hoặc bấm ra ngoài rồi quay lại đúng điểm cũ thì biểu đồ không gọi lại, phải tự mở */
        if (!cv.tipBound) { cv.tipBound = true; cv.addEventListener('pointermove', () => cv.tipShow()); cv.addEventListener('pointerup', () => cv.tipShow()); }
        cv.tipShow = show;
        show();
      },
    });

    return { cell: (td, s) => U.tipOn(td, monthInfo(s)), chart };
  };
})();
