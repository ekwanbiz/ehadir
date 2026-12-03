// E-hadir — sandaran malam (20:00 MYT) dan "Hantar balik ke app".
// Tidak pernah menyentuh Sheet asal sekolah: hanya fail F1–F5 yang dicipta oleh setupTemplates.

function formFile_(form) {
  var id = props_().getProperty('FILE_ID_F' + form);
  return id ? SpreadsheetApp.openById(id) : null;
}

// Baca baris murid dari tab kelas (ikut ID tersembunyi, bukan nama).
function readTab_(sh, dates) {
  var idc = idCol_(dates);
  var names = sh.getRange(FIRST_ROW, 2, CAP, 1).getValues();
  var ids = sh.getRange(FIRST_ROW, idc, CAP, 1).getValues();
  var cells = sh.getRange(FIRST_ROW, FIRST_DATE_COL, CAP, dates.length).getValues();
  var rows = [];
  for (var i = 0; i < CAP; i++) {
    if (!ids[i][0]) continue;
    rows.push({ studentId: String(ids[i][0]), name: names[i][0], cells: cells[i].map(function (v) { return v === true ? true : (v === false ? false : null); }) });
  }
  return rows;
}

function writeTab_(sh, rows, dates) {
  if (rows.length > CAP) throw new Error('Kelas ' + sh.getName() + ' ada ' + rows.length + ' murid (had ' + CAP + ').');
  var idc = idCol_(dates);
  var nm = [], id = [], cells = [];
  for (var i = 0; i < CAP; i++) {
    var r = rows[i];
    nm.push([r ? r.name + (r.active === false ? ' (TIDAK AKTIF)' : '') : '']);
    id.push([r ? r.studentId : '']);
    cells.push(r ? r.cells.map(function (v) { return v === true; }) : dates.map(function () { return false; }));
  }
  sh.getRange(FIRST_ROW, 2, CAP, 1).setValues(nm);
  sh.getRange(FIRST_ROW, idc, CAP, 1).setValues(id);
  sh.getRange(FIRST_ROW, FIRST_DATE_COL, CAP, dates.length).setValues(cells);
}

function appTakenFor_(data, classId) {
  var s = new Set();
  data.class_days.forEach(function (cd) { if (cd.class_id === classId) s.add(cd.date); });
  return s;
}

function nightlyBackup() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return;
  var today = todayMY_(), state = props_().getProperty('BACKUP_STATE') || '';
  var startForm = state.indexOf(today + '|') === 0 ? Number(state.split('|')[1]) : 1;
  var start = Date.now();
  try {
    if (!props_().getProperty('FILE_ID_F1')) throw new Error('Template belum disediakan. Jalankan "Sediakan template" dahulu.');
    var year = Number(today.slice(0, 4));
    var data = rpc_('sync_export', { p_from: year + '-01-01', p_to: today });
    var all = dateColumns(year), dates = all.filter(function (d) { return d.iso <= today; });
    var holidays = new Set(data.holidays);
    for (var form = startForm; form <= 5; form++) {
      var ss = formFile_(form); if (!ss) continue;
      data.classes.filter(function (c) { return c.form === form; }).forEach(function (c) {
        var sh = ss.getSheetByName(c.name);
        if (!sh) { buildClassTab_(ss, c, all, holidays, data); sh = ss.getSheetByName(c.name); buildSummaryTab_(ss, data.classes.filter(function (x) { return x.form === form; }), all); }
        var grid = buildGrid({ students: data.students, memberships: data.memberships, classDays: data.class_days, absences: data.absences }, c.id, dates);
        var merged = mergeIntoSheet(readTab_(sh, dates), grid, dates, appTakenFor_(data, c.id));
        writeTab_(sh, merged, dates);
      });
      if (Date.now() - start > 4.5 * 60 * 1000 && form < 5) {
        props_().setProperty('BACKUP_STATE', today + '|' + (form + 1));
        ScriptApp.newTrigger('nightlyBackup').timeBased().after(60 * 1000).create();
        return;
      }
    }
    props_().deleteProperty('BACKUP_STATE');
    deleteOneOffTriggers_('nightlyBackup');
    rpc_('sync_report', { p_ok: true, p_message: 'Sandaran ' + today + ' berjaya' });
  } catch (e) {
    try { rpc_('sync_report', { p_ok: false, p_message: String(e.message || e) }); } catch (ignored) {}
    alertEmail_('Sandaran E-hadir GAGAL (' + today + ')', 'Ralat: ' + (e.message || e) + '\n\nSila buka fail "E-hadir Kawalan" dan jalankan "Sandar sekarang". Jika app tidak dapat dibuka, guru boleh menanda terus dalam fail F1–F5.');
    throw e;
  } finally { lock.releaseLock(); }
}

function alertEmail_(subject, body) {
  var to = null;
  try { to = rpc_('sync_alert_email'); } catch (e) {}
  if (!to) to = Session.getEffectiveUser().getEmail();
  if (to) MailApp.sendEmail(to, subject, body);
}

// Hantar tanda yang dibuat dalam Sheet (semasa app down) balik ke app. Konflik pergi ke admin.
function sendBackToApp() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) { ui_('Proses lain sedang berjalan. Cuba lagi sebentar.'); return; }
  try {
    var today = todayMY_(), year = Number(today.slice(0, 4));
    var data = rpc_('sync_export', { p_from: year + '-01-01', p_to: today });
    var dates = dateColumns(year).filter(function (d) { return d.iso <= today; });
    var payload = [];
    for (var form = 1; form <= 5; form++) {
      var ss = formFile_(form); if (!ss) continue;
      data.classes.filter(function (c) { return c.form === form; }).forEach(function (c) {
        var sh = ss.getSheetByName(c.name); if (!sh) return;
        var grid = buildGrid({ students: data.students, memberships: data.memberships, classDays: data.class_days, absences: data.absences }, c.id, dates);
        rowsToSend(readTab_(sh, dates), grid, dates, appTakenFor_(data, c.id)).forEach(function (r) {
          payload.push({ class_id: c.id, date: r.date, absent_ids: r.absentIds });
        });
      });
    }
    if (!payload.length) { ui_('Tiada tanda baharu dalam Sheet untuk dihantar.'); return; }
    var imp = 0, conf = 0, errs = [];
    for (var i = 0; i < payload.length; i += 200) {
      var res = rpc_('sync_import', { p_rows: payload.slice(i, i + 200) });
      imp += res.imported; conf += res.conflicts; errs = errs.concat(res.errors);
    }
    ui_('Siap.\n• ' + imp + ' kelas-hari dimasukkan ke app\n• ' + conf + ' perbezaan dihantar ke admin (menu Konflik)' +
      (errs.length ? '\n• ' + errs.length + ' ralat: ' + errs.slice(0, 3).map(function (e) { return e.date + ' ' + e.error; }).join('; ') : ''));
  } finally { lock.releaseLock(); }
}

function ui_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

function deleteOneOffTriggers_(fn) {
  // Kekalkan pencetus harian 20:00; buang pencetus sambungan sekali-jalan.
  var daily = props_().getProperty('DAILY_TRIGGER_ID');
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === fn && t.getUniqueId() !== daily) ScriptApp.deleteTrigger(t);
  });
}
