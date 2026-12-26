/* Nhận xét xanh đỏ và đề xuất cho các bảng quảng cáo. Không đụng DOM.
   Mỗi hàm trả về null (bình thường, không tô màu) hoặc { level: 'good'|'warn'|'bad'|'info', title, why, todo }.
   So với trung bình của chính mình trong cùng kỳ, không dùng số trung bình ngành. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.marketing || (SD.marketing = {});

  /* ngưỡng đề xuất, chốt lại với agency rồi sửa ở đây */
  const T = { dear: 1.5, cheap: 0.7, noResult: 2, minSpend: 100000, minResults: 3, minImpr: 1000, ctrLow: 0.7, ctrHigh: 1.3, worse: 0.3, better: -0.2, manyAds: 5, near: 1.1 };
  const UNIT = { msgs: 'tin nhắn', clicks: 'lượt bấm' };
  const money = (n) => Math.round(n).toLocaleString('vi-VN') + ' đ';
  const pct = (v, d = 1) => (v * 100).toFixed(d).replace('.', ',') + '%';
  const times = (a, b) => (a / b).toFixed(1).replace('.', ',') + ' lần';
  const say = (level, title, why, todo) => ({ level, title, why, todo });
  const ratio = (a, b) => (b ? a / b : null);

  /* trung bình của các bài đang xem: giá mỗi kết quả theo mục tiêu, và CTR chung */
  function averages(rows) {
    const add = (list, k) => list.reduce((a, r) => a + r[k], 0);
    const of = (goal) => { const list = rows.filter((r) => r.goal === goal); return ratio(add(list, 'spend'), add(list, goal)); };
    return { msgs: of('msgs'), clicks: of('clicks'), ctr: ratio(add(rows, 'clicks'), add(rows, 'impr')) };
  }

  const ctrState = (r, avg) => {
    if (r.ctr === null || !avg.ctr || r.impr < T.minImpr) return null;
    return r.ctr <= T.ctrLow * avg.ctr ? 'low' : r.ctr >= T.ctrHigh * avg.ctr ? 'high' : null;
  };

  const stopped = (r) => !!r.run && r.run !== 'on';
  const STOPPED = { idle: 'Đã ngừng tiêu tiền', off: 'Đã tắt' };

  /* kết luận cho cả bài (gắn vào tên bài). Bài không còn chạy thì không đề nghị gì, chỉ giữ số lúc chạy để rút kinh nghiệm */
  function ad(r, avg) {
    const x = judgeAd(r, avg);
    if (!stopped(r)) return x;
    return say('info', STOPPED[r.run] + ', không cần nhắc tắt', x ? `Số lúc chạy: ${x.title}. ${x.why}` : '', '');
  }

  function judgeAd(r, avg) {
    const goal = r.goal, mean = goal && avg[goal], res = goal ? r[goal] : null, unit = UNIT[goal];
    const cost = res ? r.spend / res : null;
    if (mean && !res && r.spend >= Math.max(T.minSpend, T.noResult * mean)) {
      return say('bad', 'Nên tắt hoặc làm lại', `Đã chi ${money(r.spend)} (gấp ${times(r.spend, mean)} giá một ${unit} trung bình) mà chưa có ${unit} nào.`,
        'Tắt bài. Chạy lại với ảnh hoặc 3 giây mở đầu khác, hoặc tệp khác; mỗi lần chỉ đổi một thứ để biết cái nào ăn.');
    }
    if (r.spend < T.minSpend) return say('info', 'Chưa đủ số để kết luận', `Mới chi ${money(r.spend)}.`, 'Để chạy thêm 1–2 ngày, đừng chỉnh khi máy còn đang học.');
    if (mean && res && cost >= T.dear * mean) {
      return say('bad', `Giá mỗi ${unit} đắt`, `${money(cost)}, gấp ${times(cost, mean)} trung bình ${money(mean)}.`,
        ctrState(r, avg) === 'low' ? 'Người xem lướt qua: đổi ảnh bìa, 3 giây đầu, dòng tiêu đề; thử 2–3 bản song song.'
          : 'Bấm ổn mà ít ra kết quả: xem lại lời kêu gọi, câu chào tự động, giá hoặc ưu đãi ghi trong bài, và tệp nhắm.');
    }
    if (mean && res >= T.minResults && cost <= T.cheap * mean) {
      if (r.key && !r.qty) {
        return say('warn', 'Rẻ nhưng chưa ra đơn', `${res} ${unit}, ${money(cost)} mỗi cái, nhưng sản phẩm chưa bán được trong kỳ.`,
          'Đừng tăng tiền vội. Kiểm tốc độ trả lời inbox, cách chốt, tồn đúng màu và cỡ, giá so với sàn.');
      }
      return say('good', 'Đang hiệu quả, tăng được', `${money(cost)} mỗi ${unit}, rẻ hơn trung bình ${money(mean)}.`,
        'Tăng ngân sách 20%, chờ 48–72 giờ rồi mới tăng tiếp. Không sửa bài đang thắng; muốn thử tệp mới thì nhân bản.');
    }
    if (r.key && !r.qty && r.spend >= 3 * T.minSpend) {
      return say('warn', 'Chi mà sản phẩm chưa bán', `Đã chi ${money(r.spend)}, sản phẩm chưa có đơn trong kỳ.`, 'Xem gộp 3–7 ngày; nếu vẫn không ra đơn thì chuyển tiền sang sản phẩm đang bán.');
    }
    if (r.change !== null && r.change >= T.worse) {
      return say('warn', 'Giá đang tăng', `Đắt hơn ${pct(r.change, 0)} so với 7 ngày trước đó.`, 'Dấu hiệu nội dung mòn hoặc tệp bão hòa: chuẩn bị bài thay, chưa cần tắt nếu vẫn dưới trung bình.');
    }
    return null;
  }

  /* nhận xét cho một ô số trong bảng Theo bài */
  function adCell(key, r, avg) {
    const x = judgeCell(key, r, avg);
    return x && stopped(r) ? Object.assign({}, x, { todo: '' }) : x;
  }

  function judgeCell(key, r, avg) {
    if (key === 'ctr') {
      const s = ctrState(r, avg);
      if (!s) return null;
      return s === 'low' ? say('bad', 'CTR thấp', `${pct(r.ctr, 2)}, trung bình ${pct(avg.ctr, 2)}. Hiển thị nhiều mà ít người bấm.`, 'Đổi hình mở đầu và tiêu đề; kiểm lại tệp có đúng người cần mua không.')
        : say('good', 'CTR cao', `${pct(r.ctr, 2)}, trung bình ${pct(avg.ctr, 2)}. Nội dung đang hút.`, 'Giữ góc nội dung này, làm thêm biến thể cùng kiểu cho sản phẩm khác.');
    }
    if (key === 'cpmsg' || key === 'cpc') {
      const goal = key === 'cpmsg' ? 'msgs' : 'clicks';
      if (r.goal !== goal || !avg[goal] || !r[goal] || r.spend < T.minSpend) return null;
      const cost = r.spend / r[goal], why = `${money(cost)}, trung bình ${money(avg[goal])}.`;
      if (cost >= T.dear * avg[goal]) return say('bad', 'Đắt', why, 'So với bài rẻ nhất cùng sản phẩm xem khác gì ở hình, lời và tệp.');
      return cost <= T.cheap * avg[goal] && r[goal] >= T.minResults ? say('good', 'Rẻ', why, 'Ứng viên để tăng ngân sách nếu sản phẩm ra đơn.') : null;
    }
    if (key === 'change' && r.change !== null) {
      if (r.change >= T.worse) return say('bad', 'Giá tăng so 7 ngày', `Đắt hơn ${pct(r.change, 0)}.`, 'Theo dõi 2–3 ngày; còn tăng thì thay nội dung.');
      return r.change <= T.better ? say('good', 'Giá giảm so 7 ngày', `Rẻ hơn ${pct(-r.change, 0)}.`, 'Đang tốt lên, giữ nguyên, đừng chỉnh.') : null;
    }
    if (key === 'qty' && r.key) {
      if (r.qty) return say('good', 'Sản phẩm có bán', `Bán ${r.qty} trong kỳ (tính chung mọi nguồn, không chắc từ bài này).`, '');
      return r.spend >= T.minSpend ? say('bad', 'Sản phẩm chưa bán', 'Trong kỳ chưa có đơn nào có sản phẩm này.', 'Xem tồn kho, giá và hội thoại inbox trước khi chi thêm.') : null;
    }
    if (key === 'colorSold' && r.colorSold === 0 && r.qty > 0) {
      return say('warn', 'Khách mua màu khác', `Sản phẩm bán ${r.qty} nhưng không có màu ${r.color} trong bài.`, 'Làm bài cho đúng màu đang bán, hoặc kiểm màu trong bài còn hàng không.');
    }
    return null;
  }

  /* một dòng bảng Theo sản phẩm; ceil là trần CIR (0.15) hoặc null */
  function product(r, ceil) {
    const x = judgeProduct(r, ceil);
    return x && r.ads && r.running === 0 ? Object.assign({}, x, { todo: 'Các bài của sản phẩm này không còn chạy, không còn gì để cắt.' }) : x;
  }

  function judgeProduct(r, ceil) {
    if (r.verdict === 'waste') {
      return say(r.spend >= T.minSpend ? 'bad' : 'warn', 'Chi mà chưa bán', `${r.ads} bài, chi ${money(r.spend)}, ${Math.round(r.msgs)} tin nhắn, chưa có đơn.`,
        r.msgs >= T.minResults ? 'Có người hỏi mà không mua: đọc lại hội thoại xem vướng giá, cỡ, màu hay ship, và nhắn lại trong 24 giờ.'
          : 'Ít người hỏi: đổi hình, góc quay, ưu đãi; không cải thiện thì dồn tiền sang sản phẩm đang bán.');
    }
    if (r.verdict === 'free') return say('warn', 'Bán được mà chưa chạy bài', `Bán ${r.qty} sản phẩm, không có bài nào ghi tên.`, 'Cơ hội rẻ: thử 1–2 bài ngân sách nhỏ bằng ảnh thật và phản hồi khách, theo dõi 3–5 ngày.');
    if (r.verdict !== 'ok' || !ceil || r.cir === null) return null;
    const why = `Chi / doanh thu ${pct(r.cir)}, trần ${pct(ceil, 0)}.`;
    const crowd = r.ads >= T.manyAds ? ` Đang có ${r.ads} bài cùng sản phẩm, dễ tranh nhau một tệp: gộp lại.` : '';
    if (r.cir <= ceil) return say('good', 'Trong trần', why, 'Giữ. Muốn tăng doanh số thì nâng ngân sách 20% mỗi 2–3 ngày và canh tỷ lệ này.' + crowd);
    return say(r.cir <= ceil * T.near ? 'warn' : 'bad', 'Vượt trần', why, 'Cắt bài đắt nhất của sản phẩm này, dồn tiền vào 1–2 bài tốt.' + crowd);
  }

  /* CIR của một kênh, một ngày hoặc một tháng so với trần */
  function cir(value, ceil, kind, missing) {
    if (!ceil || value === null || value === undefined) return null;
    const why = `${pct(value)}, trần ${pct(ceil, 0)}.` + (missing ? ' Còn thiếu số Shopee Ads nên số thật cao hơn.' : '');
    if (value <= ceil) return missing ? say('info', 'Chưa kết luận được', why, 'Nhập Shopee Ads ở nút "Mục tiêu tháng".') : say('good', 'Trong trần', why, '');
    const todo = kind === 'day' ? 'Một ngày vượt chưa đáng lo vì khách hay nhắn hôm nay, mua vài ngày sau. Ba ngày liền thì xem bảng Theo bài và cắt bài đắt.'
      : kind === 'month' ? 'Xem lại tháng đó chạy sản phẩm, chiến dịch gì; đừng lặp lại phần ăn tiền mà không ra đơn.'
        : 'Vào "Theo ngày", xem bài đắt và sản phẩm chi mà chưa bán, cắt trước rồi mới nghĩ đến tăng tiền.';
    return say(value <= ceil * T.near ? 'warn' : 'bad', 'Vượt trần', why, todo);
  }

  /* giá mỗi tin so với trung bình kỳ: ngày trong tháng, hoặc chiến dịch nhắn tin */
  function price(value, mean, results) {
    if (!mean || value === null || value === undefined || results < T.minResults) return null;
    const why = `${money(value)} mỗi tin, trung bình ${money(mean)}.`;
    if (value >= (1 + T.worse) * mean) return say('bad', 'Tin nhắn đắt', why, 'Tìm bài kéo giá lên, thay nội dung hoặc giảm ngân sách bài đó.');
    return value <= (1 + T.better) * mean ? say('good', 'Tin nhắn rẻ', why, 'Xem hôm đó hay chiến dịch đó chạy gì để nhân lại.') : null;
  }

  M.advice = { T, averages, ad, adCell, product, cir, price };
  if (typeof module !== 'undefined' && module.exports) module.exports = M.advice;
})(typeof window !== 'undefined' ? window : globalThis);
