/* Bốn ô chỉ số đầu trang Khách hàng: so với cùng ngày tháng trước; ô "Đang mua" kèm biểu đồ theo tháng (tối đa 12 tháng có đơn) */
(function () {
  'use strict';
  const SD = window.SD;
  const C = SD.customers;

  const count = (list) => ({ all: list.length, repeat: list.filter((c) => c.orders > 1).length, active: list.filter((c) => c.status === 'active').length });

  /* data: C.build của hôm nay; orders, items: đầu vào của nó */
  C.kpis = (data, orders, items, today) => {
    const U = SD.u;
    const K = SD.compare;
    const V = SD.vc;
    const first = orders.reduce((a, r) => (!a || r.d < a ? r.d : a), '');
    const now = count(data.list);
    const at = (date) => count(C.buildAt(orders, items, date).list);
    const before = K.monthBack(today) || K.addDays(today, -30);
    const past = first && first <= before ? at(before) : null;
    const points = [];
    for (let i = 11; i >= 1; i--) {
      const end = K.addDays(K.monthBack(today.slice(0, 7) + '-01', i - 1), -1); // ngày cuối của tháng cách đây i tháng
      if (first && end >= first) points.push(at(end));
    }
    points.push(now);
    const card = (title, key, more) => V.kpi(Object.assign({ title, value: U.int(now[key]) },
      past ? { delta: K.change(now[key], past[key]), cmpText: `so ${U.dateS(before)}` } : {}, more));
    return V.kpiGrid({ marginBottom: '14px' },
      card('Số khách', 'all'),
      card('Mua từ 2 đơn', 'repeat'),
      card('Đang mua', 'active', { sub: 'có đơn trong 90 ngày', spark: U.spark(points.map((p) => p.active)) }), // hai số kia chỉ tăng dần nên không vẽ
      V.kpi({ title: 'Đơn không gắn được khách', value: U.int(data.hidden + data.noPhone), sub: `${U.int(data.hidden)} bị che số · ${U.int(data.noPhone)} không có số` }));
  };

  /* hai cột cho danh sách khách: chi 90 ngày gần nhất so 90 ngày trước đó, và chi theo tháng trong 12 tháng */
  C.trendCols = (today) => {
    const K = SD.compare;
    const memo = new WeakMap();
    const of = (c) => memo.get(c) || memo.set(c, C.trend(c.history, today)).get(c);
    return [K.deltaCol('chg', 'Δ 90 ngày', (c) => (c && c.history ? K.change(of(c).cur, of(c).base || (of(c).cur ? 0 : undefined)) : undefined)),
      K.sparkCol('Chi 12 tháng', (c) => of(c).months)];
  };
})();
