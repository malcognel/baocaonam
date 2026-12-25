/**
 * Marketing: số từng bài quảng cáo 14 ngày gần nhất kèm trạng thái, ngân sách hiện tại,
 * để màn "Việc hôm nay" gợi ý tắt, tăng, giảm, làm content. Dùng metaPages_, metaBase_ ở Marketing.gs.
 */
var META_ADS_DAYS = 14;
var META_FREQ_DAYS = 7;

/** daily: insights level=ad theo ngày; freq: insights 7 ngày gộp; live: các bài đang bật */
function metaAds_(daily, freq, live) {
  var days = {};
  var info = {};
  daily.forEach(function (r) {
    var msg = (r.actions || []).filter(function (a) { return a.action_type === META_MSG; })[0];
    (days[r.date_start] = days[r.date_start] || []).push([
      r.ad_id, Number(r.spend || 0), Number(r.impressions || 0), Number(r.inline_link_clicks || 0), Number(msg ? msg.value : 0),
    ]);
    info[r.ad_id] = { name: r.ad_name || '(không tên)', campaign: r.campaign_name || '', objective: r.objective || '', freq: 0, active: false, budget: 0, shared: false };
  });
  freq.forEach(function (r) { if (info[r.ad_id]) info[r.ad_id].freq = Number(r.frequency || 0); });
  live.forEach(function (a) {
    var x = info[a.id];
    if (!x) return;
    var set = (a.adset && a.adset.daily_budget) || 0;
    var camp = (a.campaign && a.campaign.daily_budget) || 0;
    x.active = true;
    x.created = String(a.created_time || '').slice(0, 10);
    x.budget = Number(set || camp); // đồng Việt Nam không có phần lẻ
    x.shared = !set && Boolean(camp); // ngân sách đặt chung ở chiến dịch
  });
  return { days: days, info: info };
}

function metaAdsFetch_(today) {
  var base = metaBase_();
  var range = function (n) { return '&time_range=' + encodeURIComponent(JSON.stringify({ since: metaShift_(today, 1 - n), until: today })); };
  var daily = metaPages_(base + '/insights?level=ad&time_increment=1&limit=500'
    + '&fields=ad_id,ad_name,campaign_name,objective,spend,impressions,inline_link_clicks,actions' + range(META_ADS_DAYS));
  var freq = metaPages_(base + '/insights?level=ad&limit=500&fields=ad_id,frequency' + range(META_FREQ_DAYS));
  var live = metaPages_(base + '/ads?limit=200&effective_status=' + encodeURIComponent('["ACTIVE"]')
    + '&fields=' + encodeURIComponent('id,created_time,adset{daily_budget},campaign{daily_budget}')); // UrlFetchApp không nhận dấu {}
  return metaAds_(daily, freq, live);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ads: metaAds_, fetch: metaAdsFetch_ };
}
