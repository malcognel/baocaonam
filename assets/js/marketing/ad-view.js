/* Xem một bài quảng cáo: ảnh nhỏ cạnh tên, thẻ ảnh và nội dung khi rê chuột, đường dẫn xem bản thật trên Meta.
   view = doc.ads.info[id].view (MarketingAds.gs): { thumb, img, text, title, cta, video, cards, link, post, ig } */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;

  const CTA = { MESSAGE_PAGE: 'Gửi tin nhắn', SEND_MESSAGE: 'Gửi tin nhắn', SHOP_NOW: 'Mua ngay', ORDER_NOW: 'Đặt hàng', LEARN_MORE: 'Tìm hiểu thêm', BUY_NOW: 'Mua ngay', SIGN_UP: 'Đăng ký' };
  /* đường dẫn lấy từ dữ liệu: chỉ nhận https của Meta */
  const safe = (url) => (/^https:\/\/([\w-]+\.)*(facebook\.com|fb\.me|instagram\.com)\//i.test(url || '') ? url : null);

  /* ảnh hỏng (link Meta hết hạn) thì để ô trống */
  const image = (src, cls, alt) => {
    const h = SD.u.h;
    if (!/^https:\/\//i.test(src || '')) return h('span', { class: cls + ' adimg-none', 'aria-hidden': 'true' });
    const el = h('img', { class: cls, src, alt: alt || '', loading: 'lazy', referrerpolicy: 'no-referrer' });
    el.addEventListener('error', () => el.replaceWith(h('span', { class: cls + ' adimg-none', title: 'Ảnh hết hạn, bấm "Cập nhật ngay"' })));
    return el;
  };

  M.adThumb = (view) => (view ? image(view.thumb || view.img, 'adthumb') : null);

  /* full: trong popup thì hiện hết chữ và có đường dẫn; khi rê chuột thì rút gọn */
  M.adCard = (view, full) => {
    if (!view) return null;
    const h = SD.u.h;
    const links = [[safe(view.link), 'Xem bản xem trước của Meta'], [safe(view.post ? 'https://www.facebook.com/' + view.post : ''), 'Mở bài trên Facebook'], [safe(view.ig), 'Mở bài trên Instagram']]
      .filter(([url]) => url).map(([url, label]) => h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener noreferrer' }, label));
    return h('div', { class: 'adcard' + (full ? ' full' : '') },
      view.text ? h('div', { class: 'adcard-text' }, view.text) : null,
      view.cards && view.cards.length > 1 ? h('div', { class: 'adcard-cards' }, view.cards.map((src) => image(src, 'adcard-one'))) : image(view.img || view.thumb, 'adcard-img', view.title),
      view.title || view.cta || view.video ? h('div', { class: 'adcard-foot' }, h('b', null, view.title || (view.video ? 'Bài video' : '')), CTA[view.cta] ? h('span', null, CTA[view.cta]) : null) : null,
      full && links.length ? h('div', { class: 'adcard-links' }, links) : null);
  };

  /* hộp khi rê chuột: thẻ bài, rồi nhận xét nếu có */
  M.adTip = (view, advice) => (view || advice ? Object.assign({ level: 'info', title: '' }, advice, { node: M.adCard(view), cls: view ? 'ad' : '' }) : null);

  /* ô tên bài trong bảng: ảnh nhỏ + tên tô màu theo nhận xét; rê chuột hoặc Tab tới thì xem, bấm thì mở popup */
  M.adName = (ad, advice, onOpen) => {
    const U = SD.u;
    const info = M.adTip(ad.view, advice);
    const el = U.h('span', { class: 'adname', tabindex: '0', role: 'button' }, M.adThumb(ad.view), U.h('span', { class: 'tip open ' + (advice ? advice.level : '') }, ad.name));
    const show = () => { if (info) U.tipAt(el, info); };
    const press = (e) => { e.stopPropagation(); e.preventDefault(); U.tipHide(el); onOpen(); };
    el.addEventListener('mouseenter', show);
    el.addEventListener('focus', show);
    el.addEventListener('mouseleave', () => U.tipHide(el));
    el.addEventListener('blur', () => U.tipHide(el));
    el.addEventListener('click', press);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') press(e); });
    return el;
  };
})();
