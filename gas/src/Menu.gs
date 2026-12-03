// E-hadir — menu dalam fail "E-hadir Kawalan".
function onOpen() {
  SpreadsheetApp.getUi().createMenu('E-hadir')
    .addItem('1. Semak tetapan', 'checkSetup')
    .addItem('2. Sediakan template F1–F5', 'setupTemplates')
    .addItem('3. Pasang sandaran harian 8 malam', 'installDailyTrigger')
    .addSeparator()
    .addItem('Sandar sekarang', 'nightlyBackup')
    .addItem('Hantar balik ke app', 'sendBackToApp')
    .addItem('Senarai fail F1–F5 tahun ini', 'listFiles')
    .addToUi();
}

function checkSetup() {
  var missing = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SYNC_SECRET'].filter(function (k) { return !props_().getProperty(k); });
  if (missing.length) { ui_('Belum diisi dalam Script Properties: ' + missing.join(', ')); return; }
  var d = rpc_('sync_export', { p_from: todayMY_(), p_to: todayMY_() });
  ui_('Sambungan OK. ' + d.classes.length + ' kelas, ' + d.students.length + ' murid ditemui.');
}

function installDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'nightlyBackup') ScriptApp.deleteTrigger(t); });
  var t = ScriptApp.newTrigger('nightlyBackup').timeBased().everyDays(1).atHour(20).nearMinute(0).inTimezone('Asia/Kuala_Lumpur').create();
  props_().setProperty('DAILY_TRIGGER_ID', t.getUniqueId());
  ui_('Sandaran harian dipasang: setiap hari sekitar 8:00–8:15 malam.');
}

function listFiles() {
  var lines = [], year = Number(todayMY_().slice(0, 4));
  for (var f = 1; f <= 5; f++) {
    var id = props_().getProperty(fileKey_(f, year));
    lines.push('F' + f + ': ' + (id ? 'https://docs.google.com/spreadsheets/d/' + id : '(belum)'));
  }
  ui_(lines.join('\n'));
}
