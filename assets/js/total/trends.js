/* Tổng quan chung · Xu hướng & mùa vụ: SUNDAY + moments theo tháng, chưa VAT; vẽ bằng common/trends.js. */
(function () {
  'use strict';
  const SD = window.SD;
  const flt = { metric: 'r', src: new Set(SD.total.SOURCES.map((s) => s.k)), groups: null };
  const NAMES = { sd: 'SUNDAY', mo: 'moments' };

  /* mỗi tháng một dòng. Hai chuỗi có số ngày dữ liệu khác nhau nên bình quân/ngày tính riêng từng chuỗi rồi cộng,
     days là số ngày quy đổi (tổng / bình quân) để các phép so theo ngày ra đúng con số đó */
  function monthly(S) {
    const T = SD.total;
    const mom = S.mom ? Object.keys(S.mom.days).map((k) => k.slice(0, 7)) : [];
    return [...new Set([...S.M.months, ...mom])].sort().map((m) => {
      const row = T.monthRow(S, m, flt);
      if (!row.all) return null;
      const r = row.all.x;
      const perDay = T.daily(T.sumRows([row]), 'all', 'x');
      return {
        m, r, q: 0, gross: row.all.r, perDay, days: perDay ? r / perDay : row.sdDays || row.moDays, dataDays: Math.max(row.sdDays, row.moDays), partial: row.partial,
        dayText: row.notes.join(', '), src: Object.keys(NAMES).filter((k) => row[k]).join('+'),
        sd: row.sd ? row.sd.x : null, mo: row.mo ? row.mo.x : null,
      };
    }).filter(Boolean);
  }

  /* lưu ý riêng của một tháng trong hộp rê chuột */
  function noteOf(s) {
    const out = [];
    const both = SD.total.hasChan(flt) && flt.src.has('mo') && !flt.groups; // đang chọn cả hai chuỗi
    if (both && !s.src.includes('+')) out.push(`Tháng này chỉ có ${NAMES[s.src]}.`);
    if (s.src.includes('sd') && s.m < '2026-01') out.push('SUNDAY trước 01/2026 là số ước tính (số trong file chia 1,08).');
    return out;
  }

  (SD.views = SD.views || {})['total-trends'] = (S) => {
    const U = SD.u;
    const { h } = U;
    const V = SD.vc;
    const root = U.h('div');
    let failed = null;
    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      if (failed) root.append(V.banner('warn', 'Không tải được dữ liệu moments: ' + failed + '. Số bên dưới chỉ có SUNDAY.'));
      else if (!S.mom) root.append(V.banner('info', 'Đang tải dữ liệu moments… Số bên dưới tạm thời chỉ có SUNDAY.'));
      const part = (k) => ({ k, label: NAMES[k], num: true, get: (r) => r.s[k], fmt: (v) => (v === null ? '–' : U.vnd(v)) });
      const all = flt.src.size === SD.total.SOURCES.length && !flt.groups;
      const clear = all ? null : V.clearBtn(() => { flt.src = new Set(SD.total.SOURCES.map((s) => s.k)); flt.groups = null; draw(); });
      root.append(V.filterCard(SD.total.sourceRow(S, flt, draw, clear),
        V.filterSum(h('span', { class: 'mute' }, 'Chọn một cửa hàng hoặc kênh thì mọi biểu đồ và bảng bên dưới chỉ tính nguồn đó. moments không có nhóm hàng SUNDAY.'))));
      const months = monthly(S);
      if (!months.length) { root.append(V.banner('info', 'Không có dữ liệu cho bộ lọc đang chọn.')); return; }
      const who = SD.total.sourceName(flt);
      const label = who === 'Tất cả' ? 'SUNDAY + moments' : who;
      const scope = label + (flt.groups ? `, ${flt.groups.size} nhóm hàng` : '');
      const both = months.some((s) => s.sd !== null) && months.some((s) => s.mo !== null);
      V.trendReport(root, { months, metric: flt.metric, metrics: ['r', 'd'], onMetric: (k) => { flt.metric = k; draw(); },
        note: scope + ', chưa VAT. Ô có dấu * là tháng chưa đủ ngày.', gross: true, csv: 'tong-doanh-thu-theo-thang', noteOf,
        guide: both ? ['Số gộp SUNDAY và moments, chưa VAT.', 'Tháng chỉ có một chuỗi không được so với tháng có cả hai; cột So với năm trước chỉ tính các tháng so được.'] : [`Chỉ tính ${scope}, chưa VAT.`],
        extraCols: both ? [part('sd'), part('mo')] : [] });
    };
    draw();
    if (!S.mom) {
      SD.loadMoments(S).then(() => { if (root.isConnected) draw(); })
        .catch((e) => { failed = SD.data.getSettings().cloudKey ? e.message : 'chưa đăng nhập Drive'; if (root.isConnected) draw(); });
    }
    return root;
  };
})();
