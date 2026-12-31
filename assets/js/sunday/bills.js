/* Hóa đơn SUNDAY: mỗi tháng một gói { v, at, month, days: { ngày: [hóa đơn] } }, không nằm trong sales.
   Hóa đơn: [số, giờ, kênh (0 off, 1 ký gửi, 2 online), thu ngân, [[mã, SL, đơn giá, KM, doanh thu, thuế]]].
   Máy giữ ở IndexedDB "bills:YYYY-MM", Drive giữ ở bills-YYYY-MM.json, chỉ tải khi bấm xem. at = mốc lần nhập của tháng trong sales. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const DIRTY = 'unpushed_bills'; // tháng có hóa đơn chưa đẩy được lên Drive
  const key = (m) => 'bills:' + m;
  const cfg = () => (SD.cloud ? SD.cloud.cfg() : null);
  const dirty = () => SD.data.kvGet(DIRTY).then((x) => x || []).catch(() => []);
  const atOf = (S, m) => (S.sales.months[m] || {}).at;

  /* hóa đơn một ngày của các kênh chans; codes (Set mã) thì chỉ lấy hóa đơn có mã đó, hitQ và hit là phần của các mã ấy */
  function of(doc, day, chans, codes) {
    const sum = (list, i) => list.reduce((a, l) => a + l[i], 0);
    return ((doc && doc.days[day]) || []).filter((b) => chans.has(b[2])).map(([no, time, ch, by, lines]) => {
      const hits = codes ? lines.filter((l) => codes.has(l[0])) : lines;
      return { no, time, ch, by, lines, hits: hits.length, hitQ: sum(hits, 1), hit: sum(hits, 4), q: sum(lines, 1), km: sum(lines, 3), rev: sum(lines, 4), tax: sum(lines, 5) };
    }).filter((b) => b.hits);
  }

  /* sau khi nhập file: items là các tháng vừa ghi (có .bills), at là mốc của lần ghi. Trả số tháng đã giữ */
  async function keep(items, at) {
    const list = items.filter((x) => x.bills);
    for (const x of list) await SD.data.kvSet(key(x.month), { v: 1, at, month: x.month, days: x.bills });
    if (list.length && cfg()) await SD.data.kvSet(DIRTY, [...new Set([...(await dirty()), ...list.map((x) => x.month)])]);
    return list.length;
  }

  let sending = null;
  /* đẩy các tháng còn nợ, lỗi thì dừng và giữ lại để lần sau. Gói của lần nhập đã bị bản khác thay thì bỏ */
  function push(S, step) {
    if (!sending) sending = send(S, step).finally(() => { sending = null; });
    return sending;
  }
  async function send(S, step) {
    const s = cfg();
    if (!s) return 0;
    const list = await dirty();
    let sent = 0;
    for (const [i, m] of list.entries()) {
      const doc = await SD.data.kvGet(key(m));
      if (doc && doc.at === atOf(S, m)) {
        if (step) step(i + 1, list.length);
        await SD.data.cloudCall(s.cloudUrl, s.cloudKey, 'put', { what: 'bills-' + m, data: doc });
        sent += 1;
      }
      await SD.data.kvSet(DIRTY, (await dirty()).filter((x) => x !== m));
    }
    return sent;
  }

  /* gói hóa đơn của một tháng: bản trên máy đúng mốc thì dùng luôn, không thì hỏi Drive. stale: của lần nhập khác số đang xem */
  async function load(S, m) {
    const want = atOf(S, m);
    const mine = await SD.data.kvGet(key(m)).catch(() => null);
    if (mine && mine.at === want) return { doc: mine };
    const s = cfg();
    let doc = mine || null, error = null;
    if (s) {
      try {
        const r = await SD.data.cloudCall(s.cloudUrl, s.cloudKey, 'get', { what: 'bills-' + m });
        if (r.data && !(await dirty()).includes(m)) { doc = r.data; await SD.data.kvSet(key(m), doc); }
      } catch (e) { error = e.message; }
    }
    return { doc, error, stale: !!doc && doc.at !== want };
  }

  SD.bills = Object.assign(SD.bills || {}, { of, keep, push, load });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.bills;
})(typeof window !== 'undefined' ? window : globalThis);
