/* Nhãn "số đến ngày nào, cập nhật lúc nào" trên thanh tiêu đề, theo đúng nguồn số của trang đang xem.
   Nguồn tải sau (moments, đơn hàng…) làm phần nội dung vẽ lại thì nhãn tự cập nhật theo. SD.freshness.sources, when có test. */
(function () {
  'use strict';
  const SD = window.SD;

  const sources = (id) => (id === 'accounts' ? []
    : /^total/.test(id) ? ['sales', 'moments']
      : id === 'moments' || /^m-/.test(id) ? ['moments']
        : id === 'inventory' || id === 'stockrep' ? ['inv', 'sales']
          : id === 'data' ? ['sales', 'inv', 'moments']
            : id === 'd-marketing' || id === 'd-hub' ? ['ads', 'orders']
              : id === 'd-customers' ? ['customers', 'orders']
                : id === 'd-products' ? ['products', 'orders']
                  : /^(daily$|d-)/.test(id) ? ['orders']
                    : ['sales']);

  const two = (n) => String(n).padStart(2, '0');
  const dm = (d) => d.slice(8, 10) + '/' + d.slice(5, 7); // 'YYYY-MM-DD' → dd/mm
  /* mốc ISO theo giờ của máy: hôm nay 08:54, hôm qua 17:05, 25/12 16:50 */
  const when = (iso, now = new Date()) => {
    const t = new Date(iso);
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const back = Math.round((day(now) - day(t)) / 86400000);
    return `${back === 0 ? 'hôm nay' : back === 1 ? 'hôm qua' : two(t.getDate()) + '/' + two(t.getMonth() + 1)} ${two(t.getHours())}:${two(t.getMinutes())}`;
  };
  const max = (list) => list.reduce((a, x) => (x > a ? x : a), '');

  /* mỗi nguồn → { name, until: 'YYYY-MM-DD' hoặc '', at: ISO } hoặc null khi chưa có */
  const read = {
    sales: (S) => (S.perms.data && S.M ? { name: 'SUNDAY', until: S.M.asOfSales || '', at: S.sales.updatedAt } : null),
    inv: (S) => (S.perms.data ? { name: 'Tồn kho', until: S.inv.asOf || '', at: S.inv.updatedAt } : null),
    moments: (S) => (S.mom ? { name: 'moments', until: max(Object.keys(S.mom.days)), at: S.mom.updatedAt } : null),
    orders: () => {
      const s = SD.daily && SD.daily.cached && SD.daily.cached();
      return s ? { name: 'Đơn Online', until: max(Object.values(s.orders).map((o) => (o.t || '').slice(0, 10))), at: s.updatedAt } : null;
    },
    ads: async () => { const d = await SD.marketing.api.cached(); return { name: 'Quảng cáo', until: d.to || '', at: d.updatedAt }; },
    customers: async () => ({ name: 'Khách', until: '', at: (await SD.cloudStore.store('customers').cached()).updatedAt }),
    products: async () => ({ name: 'Sản phẩm', until: '', at: (await SD.cloudStore.store('products').cached()).updatedAt }),
  };

  const text = (p) => `${p.name}${p.until ? ' đến ' + dm(p.until) : ''} · cập nhật ${when(p.at)}`;

  /* trả { el, watch(content) } */
  const badge = (S, id) => {
    const el = SD.u.h('div', { class: 'fresh' });
    let timer = null;
    const draw = async () => {
      const parts = await Promise.all(sources(id).map(async (k) => { try { return await read[k](S); } catch (e) { return null; } }));
      const lines = parts.filter((p) => p && p.at).map(text);
      if (el.textContent !== lines.join('')) el.replaceChildren(...lines.map((t) => SD.u.h('span', null, t)));
    };
    draw();
    return {
      el,
      watch: (content) => new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(draw, 300); }).observe(content, { childList: true, subtree: true }),
    };
  };

  SD.freshness = { sources, when, badge };
})();
