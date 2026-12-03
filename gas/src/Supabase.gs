// E-hadir — panggilan RPC Supabase dari Apps Script (anon key + SYNC_SECRET; tiada service_role).
function props_() { return PropertiesService.getScriptProperties(); }
function cfg_(k) {
  var v = props_().getProperty(k);
  if (!v) throw new Error('Script Property "' + k + '" belum diisi (Project Settings → Script Properties).');
  return v;
}
function rpc_(name, args) {
  var res = UrlFetchApp.fetch(cfg_('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: cfg_('SUPABASE_ANON_KEY'), Authorization: 'Bearer ' + cfg_('SUPABASE_ANON_KEY') },
    payload: JSON.stringify(Object.assign({ p_secret: cfg_('SYNC_SECRET') }, args || {})),
  });
  var code = res.getResponseCode(), body = res.getContentText();
  if (code >= 300) throw new Error('Supabase ' + name + ' gagal (' + code + '): ' + body.slice(0, 300));
  return body ? JSON.parse(body) : null;
}
function todayMY_() { return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd'); }
