/**
 * Marketing: số từng bài quảng cáo 14 ngày gần nhất kèm trạng thái, ngân sách hiện tại,
 * để màn "Việc hôm nay" gợi ý tắt, tăng, giảm, làm content. Dùng metaPages_, metaBase_ ở Marketing.gs.
 */
var META_ADS_DAYS = 14;
var META_FREQ_DAYS = 7;
var META_VIEW_BATCH = 25;
/* ảnh, chữ và đường dẫn xem trước của từng bài; link ảnh của Meta có hạn nên lần cập nhật nào cũng lấy lại */
var META_VIEW_FIELDS = 'preview_shareable_link,creative.thumbnail_width(600).thumbnail_height(600)'
  + '{thumbnail_url,image_url,body,title,video_id,call_to_action_type,instagram_permalink_url,effective_object_story_id,object_story_spec,asset_feed_spec}';

/** một bài → phần để xem trên web. Nội dung nằm ở chỗ khác nhau tùy kiểu bài (ảnh, video, nhiều ảnh, nhiều phiên bản) */
function metaView_(ad) {
  var c = ad.creative || {};
  var spec = c.object_story_spec || {};
  var s = spec.link_data || spec.video_data || spec.photo_data || spec.template_data || {};
  var feed = c.asset_feed_spec || {};
  var first = function (list) { return (list && list[0] && list[0].text) || ''; };
  var view = {
    thumb: c.thumbnail_url || c.image_url || '',
    img: c.image_url || s.image_url || (spec.link_data && spec.link_data.picture) || c.thumbnail_url || '',
    text: c.body || s.message || s.caption || first(feed.bodies),
    title: c.title || s.name || s.title || first(feed.titles),
    cta: c.call_to_action_type || (s.call_to_action && s.call_to_action.type) || '',
    video: Boolean(c.video_id || spec.video_data),
    cards: (s.child_attachments || []).map(function (x) { return x.picture || ''; }).filter(Boolean).slice(0, 10),
    link: ad.preview_shareable_link || '',
    post: c.effective_object_story_id || '',
    ig: c.instagram_permalink_url || '',
  };
  Object.keys(view).forEach(function (k) { if (!view[k] || (view[k].length === 0)) delete view[k]; });
  return view;
}

function metaGet_(url) {
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + prop_('META_TOKEN') }, muteHttpExceptions: true });
  var j = JSON.parse(res.getContentText());
  if (j.error) throw new Error('Meta: ' + j.error.message);
  return j;
}

/** { id bài: view }, hỏi nhiều bài một lượt */
function metaViews_(ids) {
  var root = metaBase_().replace(/act_[^\/]*$/, '');
  var out = {};
  for (var i = 0; i < ids.length; i += META_VIEW_BATCH) {
    var got = metaGet_(root + '?ids=' + ids.slice(i, i + META_VIEW_BATCH).join(',') + '&fields=' + encodeURIComponent(META_VIEW_FIELDS));
    Object.keys(got).forEach(function (id) { out[id] = metaView_(got[id]); });
  }
  return out;
}

/** lượt này không lấy được ảnh của bài nào thì giữ bản của lượt trước */
function metaKeepViews_(ads, old) {
  if (!ads || !old || ads === old) return;
  Object.keys(ads.info).forEach(function (id) {
    if (!ads.info[id].view && old.info[id] && old.info[id].view) ads.info[id].view = old.info[id].view;
  });
}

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
  var out = metaAds_(daily, freq, live);
  try { // lỗi phần ảnh không chặn số của bài
    var views = metaViews_(Object.keys(out.info));
    Object.keys(views).forEach(function (id) { if (out.info[id]) out.info[id].view = views[id]; });
  } catch (e) { out.viewError = String(e && e.message || e); }
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ads: metaAds_, fetch: metaAdsFetch_, view: metaView_, keep: metaKeepViews_ };
}
