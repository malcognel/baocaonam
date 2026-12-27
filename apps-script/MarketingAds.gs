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

/** { id bài: view }, hỏi nhiều bài một lượt. Meta bỏ tham số ?ids= từ v26.0 nên lọc trên danh sách bài của tài khoản */
function metaViews_(ids) {
  var base = metaBase_();
  var out = {};
  for (var i = 0; i < ids.length; i += META_VIEW_BATCH) {
    var filter = JSON.stringify([{ field: 'ad.id', operator: 'IN', value: ids.slice(i, i + META_VIEW_BATCH) }]);
    metaPages_(base + '/ads?limit=' + META_VIEW_BATCH + '&fields=' + encodeURIComponent('id,' + META_VIEW_FIELDS) + '&filtering=' + encodeURIComponent(filter))
      .forEach(function (ad) { out[ad.id] = metaView_(ad); });
  }
  return out;
}

/* bài đăng sẵn được đẩy quảng cáo: Meta trả ảnh đại diện của trang (đường dẫn loại t39.30808-1) thay cho ảnh bài */
var META_AVATAR = /\/t39\.30808-1\//;

function metaOne_(url, token) {
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + (token || prop_('META_TOKEN')) }, muteHttpExceptions: true });
  var j = JSON.parse(res.getContentText());
  if (j.error) throw new Error('Meta: ' + j.error.message);
  return j;
}

/** lấy ảnh thật từ bài đăng. Token cần quyền pages_read_engagement trên trang; thiếu thì trả câu lỗi của Meta */
function metaPostPictures_(info) {
  var root = metaBase_().replace(/\/act_[^/]*$/, '');
  var tokens = {};
  var error = '';
  Object.keys(info).forEach(function (id) {
    var v = info[id].view;
    if (!v || !v.post || !META_AVATAR.test(v.img || v.thumb || '')) return;
    var page = v.post.split('_')[0];
    try {
      if (!(page in tokens)) {
        try { tokens[page] = metaOne_(root + '/' + page + '?fields=access_token').access_token || ''; } catch (e) { tokens[page] = ''; }
      }
      var post = metaOne_(root + '/' + v.post + '?fields=' + encodeURIComponent('full_picture,attachments{subattachments{media}}'), tokens[page]);
      if (!post.full_picture) return;
      v.img = v.thumb = post.full_picture;
      var first = post.attachments && post.attachments.data && post.attachments.data[0];
      var cards = ((first && first.subattachments && first.subattachments.data) || [])
        .map(function (x) { return (x.media && x.media.image && x.media.image.src) || ''; }).filter(Boolean).slice(0, 10);
      if (cards.length) v.cards = cards;
    } catch (e) { error = String(e && e.message || e); }
  });
  return error;
}

/** lượt này không lấy được ảnh của bài nào, hoặc chỉ có logo trang, thì giữ bản của lượt trước */
function metaKeepViews_(ads, old) {
  if (!ads || !old || ads === old) return;
  Object.keys(ads.info).forEach(function (id) {
    var now = ads.info[id].view;
    var was = old.info[id] && old.info[id].view;
    if (!was) return;
    if (!now) { ads.info[id].view = was; return; }
    if (META_AVATAR.test(now.img || now.thumb || '') && !META_AVATAR.test(was.img || was.thumb || '')) {
      now.img = was.img;
      now.thumb = was.thumb;
      if (was.cards) now.cards = was.cards;
    }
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
    var missing = metaPostPictures_(out.info);
    if (missing) out.pictureError = missing;
  } catch (e) { out.viewError = String(e && e.message || e); }
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ads: metaAds_, fetch: metaAdsFetch_, view: metaView_, keep: metaKeepViews_, pictures: metaPostPictures_ };
}
