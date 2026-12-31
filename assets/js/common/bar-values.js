/* Số nhỏ trên đỉnh cột cho mọi biểu đồ cột (U.chart tự gắn). Cột chồng ghi tổng cả cột; cột ngang ghi ở đầu thanh.
   Cỡ chữ theo bề rộng cột: không đủ chỗ thì xoay dọc, hẹp hơn nữa thì ẩn (xem số bằng cách chạm vào cột).
   Tắt cho một biểu đồ: options.plugins.barValues = false */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  /* tiền ghi gọn (tr, tỷ); số đếm, phần trăm giữ một số lẻ */
  const text = (v, pct, short) => (Math.abs(v) >= 1e4 ? short(v) : (Math.round(v * 10) / 10).toLocaleString('vi-VN') + (pct ? '%' : ''));

  /* slot: chỗ ngang cho một số (px); width: số dài nhất ở cỡ 11px. Trả cỡ chữ và có xoay dọc không, null = ẩn */
  function fit(slot, width) {
    if (slot >= width + 2) return { size: 11, turn: false };
    if (slot >= width * (9 / 11)) return { size: 9, turn: false };
    if (slot >= 12) return { size: 10, turn: true };
    return slot >= 9 ? { size: 8, turn: true } : null;
  }

  function draw(chart) {
    const flat = chart.options.indexAxis === 'y'; // cột ngang
    const bars = chart.data.datasets.map((d, i) => ({ d, i, meta: chart.getDatasetMeta(i) }))
      .filter((x) => x.meta.type === 'bar' && chart.isDatasetVisible(x.i));
    if (!bars.length) return;
    const scaleOf = (x) => chart.scales[flat ? x.meta.xAxisID : x.meta.yAxisID];
    const scale = scaleOf(bars[0]);
    const stacked = !!scale.options.stacked;
    if (stacked && scale.options.max === 100) return; // cột 100%: tổng nào cũng là 100
    const tick = scale.options.ticks.callback;
    const pct = !!tick && String(tick.call(scale, 1, 0, [])).endsWith('%');

    const marks = [];
    if (stacked) {
      chart.data.labels.forEach((_, at) => {
        const on = bars.filter((x) => Number(x.d.data[at]));
        if (!on.length) return;
        const sum = on.reduce((t, x) => t + Number(x.d.data[at]), 0);
        const el = on[0].meta.data[at];
        const end = scale.getPixelForValue(sum);
        marks.push({ v: sum, x: flat ? end : el.x, y: flat ? el.y : end, thick: flat ? el.height : el.width });
      });
    } else {
      for (const x of bars) {
        x.meta.data.forEach((el, at) => {
          const v = Number(x.d.data[at]);
          if (v) marks.push({ v, x: el.x, y: el.y, thick: flat ? el.height : el.width });
        });
      }
    }
    if (!marks.length) return;

    const ctx = chart.ctx;
    const family = root.Chart.defaults.font.family;
    ctx.save();
    ctx.font = '600 11px ' + family;
    for (const m of marks) m.text = text(m.v, pct, SD.u.short);
    const width = Math.max(...marks.map((m) => ctx.measureText(m.text).width));
    /* một bộ cột chồng hoặc một dãy đơn được dùng cả khoảng trống giữa hai cột */
    const groups = stacked ? 1 : bars.length;
    const room = (flat ? chart.chartArea.height : chart.chartArea.width) / chart.data.labels.length / groups;
    const how = flat ? (room >= 11 ? { size: room >= 14 ? 11 : 9, turn: false } : null) : fit(room, width);
    if (how) {
      ctx.font = `600 ${how.size}px ${family}`;
      ctx.fillStyle = root.Chart.defaults.color;
      for (const m of marks) {
        const len = ctx.measureText(m.text).width;
        const down = m.v < 0;
        ctx.save();
        if (flat) {
          ctx.textAlign = down ? 'right' : 'left';
          ctx.textBaseline = 'middle';
          /* sát mép thì ghi lùi vào trong để không bị cắt */
          const x = down ? Math.max(m.x - 4, len) : Math.min(m.x + 4, chart.width - len);
          ctx.fillText(m.text, x, m.y);
        } else if (how.turn) {
          ctx.translate(m.x, down ? m.y + 3 : Math.max(m.y - 3, len + 1));
          ctx.rotate(-Math.PI / 2);
          ctx.textAlign = down ? 'right' : 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(m.text, 0, 0);
        } else {
          ctx.textAlign = 'center';
          ctx.textBaseline = down ? 'top' : 'bottom';
          ctx.fillText(m.text, m.x, down ? m.y + 3 : Math.max(m.y - 3, how.size));
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /* lề trên cần thêm cho số xoay dọc: phần dài hơn khoảng trống đầu trục (grace 10%, chừng 6% chiều cao biểu đồ) */
  const headroom = (len, height) => Math.max(0, Math.ceil(len + 4 - height * 0.06));

  /* trước khi chia chỗ: số sẽ xoay dọc thì chừa lề trên, không để số của cột cao nhất tụt vào trong cột */
  function room(chart) {
    if (chart.options.indexAxis === 'y') return;
    const sets = chart.data.datasets.filter((d, i) => (d.type || chart.config.type) === 'bar' && chart.isDatasetVisible(i));
    if (!sets.length) return;
    const stacked = !!(chart.options.scales.y || {}).stacked;
    const values = stacked ? chart.data.labels.map((_, at) => sets.reduce((t, d) => t + (Number(d.data[at]) || 0), 0)) : sets.flatMap((d) => d.data.map(Number));
    const ctx = chart.ctx;
    ctx.save();
    ctx.font = '600 11px ' + root.Chart.defaults.font.family;
    const width = Math.max(0, ...values.filter(Boolean).map((v) => ctx.measureText(text(v, false, SD.u.short)).width));
    ctx.restore();
    /* 50px: bề rộng trục số, chưa đo được ở bước này */
    const how = width ? fit((chart.width - 50) / chart.data.labels.length / (stacked ? 1 : sets.length), width) : null;
    chart.options.layout.padding = { top: how && how.turn ? headroom((width * how.size) / 11, chart.height) : 0 };
  }

  const plugin = {
    id: 'barValues',
    beforeLayout: (chart, args, opts) => { if (opts !== false) room(chart); },
    afterDatasetsDraw: (chart, args, opts) => { if (opts !== false) draw(chart); },
  };

  /* gắn vào cấu hình biểu đồ có cột; chừa khoảng trống đầu trục giá trị để số không bị cắt */
  function attach(config) {
    const sets = (config.data && config.data.datasets) || [];
    if (!sets.some((d) => (d.type || config.type) === 'bar')) return config;
    const options = (config.options = config.options || {});
    if (options.plugins && options.plugins.barValues === false) return config;
    const axis = options.indexAxis === 'y' ? 'x' : 'y';
    options.scales = options.scales || {};
    const scale = options.scales[axis] || {};
    options.scales[axis] = Object.assign({ grace: options.indexAxis === 'y' ? '14%' : '10%' }, scale);
    config.plugins = [...(config.plugins || []), plugin];
    return config;
  }

  SD.barValues = { attach, fit, text, headroom };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.barValues;
})(typeof window !== 'undefined' ? window : globalThis);
