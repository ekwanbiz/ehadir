// E-hadir — sandaran malam (20:00 MYT) dan "Hantar balik ke app".
// Tidak pernah menyentuh Sheet asal sekolah: hanya fail F1–F5 (setiap tahun) yang dicipta oleh skrip ini.

// Baca baris murid dari tab kelas (ikut ID tersembunyi, bukan nama) bagi lajur `dates` (boleh bermula di tengah tahun).
function readTab_(sh, dates) {
  var idc = idCol_(dates);
  var names = sh.getRange(FIRST_ROW, 2, CAP, 1).getValues();
  var ids = sh.getRange(FIRST_ROW, idc, CAP, 1).getValues();
  var cells = sh.getRange(FIRST_ROW, dates[0].col, CAP, dates.length).getValues();
  var rows = [];
  for (var i = 0; i < CAP; i++) {
    if (!ids[i][0]) continue;
    rows.push({ studentId: String(ids[i][0]), name: names[i][0], cells: cells[i].map(function (v) { return v === true ? true : (v === false ? false : null); }) });
  }
  return rows;
}

function writeTab_(sh, rows, dates) {
  if (rows.length > CAP) throw new Error(rows.length + ' murid melebihi had ' + CAP + ' baris');
  var idc = idCol_(dates);
  var nm = [], id = [], cells = [];
  for (var i = 0; i < CAP; i++) {
    var r = rows[i];
    nm.push([r ? String(r.name).replace(/ \(TIDAK AKTIF\)$/, '') + (r.active === false ? ' (TIDAK AKTIF)' : '') : '']);
    id.push([r ? r.studentId : '']);
    cells.push(r ? r.cells.map(function (v) { return v === true; }) : dates.map(function () { return false; }));
  }
  sh.getRange(FIRST_ROW, 2, CAP, 1).setValues(nm);
  sh.getRange(FIRST_ROW, idc, CAP, 1).setValues(id);
  sh.getRange(FIRST_ROW, dates[0].col, CAP, dates.length).setValues(cells);
}

function appTakenFor_(data, classId) {
  var s = new Set();
  data.class_days.forEach(function (cd) { if (cd.class_id === classId) s.add(cd.date); });
  return s;
}

function gridFor_(data, classId, dates) {
  return buildGrid({ students: data.students, memberships: data.memberships, classDays: data.class_days, absences: data.absences }, classId, dates);
}

// Tetingkap tulis biasa: dari 1 hari bulan lepas hingga hari ini (merangkumi kunci 7 hari dan kebanyakan isi lepas admin).
function backupWindow_(all, today) {
  var y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1;
  var from = m >= 1 ? y + '-' + ('0' + m).slice(-2) + '-01' : y + '-01-01';
  return all.filter(function (d) { return d.iso >= from && d.iso <= today; });
}

function sortedClasses_(data) {
  return data.classes.slice().sort(function (a, b) { return a.form - b.form || (a.sort || 0) - (b.sort || 0) || (a.name < b.name ? -1 : 1); });
}

function nightlyBackup() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) { scheduleOnce_('nightlyBackup', 5 * 60 * 1000); return; }
  var start = Date.now(), today = todayMY_(), year = Number(today.slice(0, 4));
  try {
    deleteOneOffTriggers_('nightlyBackup');
    scheduleOnce_('nightlyBackup', 7 * 60 * 1000); // pengawas: jika larian ini dibunuh pada 6 minit, ia disambung
    var data = rpc_('sync_export', { p_from: year + '-01-01', p_to: today });
    if (!ensureYearFiles_(year, data, start)) return; // tahun baharu: fail sedang dibina, pengawas menyambung

    var state = (props_().getProperty('BACKUP_STATE') || '').split('|');
    var idx = state[0] === today ? Number(state[1]) : 0;
    var errors = state[0] === today && state[2] ? JSON.parse(state[2]) : [];
    var all = dateColumns(year), win = backupWindow_(all, today), ytd = all.filter(function (d) { return d.iso <= today; });
    var classes = sortedClasses_(data), doneNow = 0;

    for (; idx < classes.length; idx++) {
      if (doneNow > 0 && overBudget_(start)) {
        props_().setProperty('BACKUP_STATE', [today, idx, JSON.stringify(errors)].join('|'));
        deleteOneOffTriggers_('nightlyBackup');
        scheduleOnce_('nightlyBackup', 60 * 1000);
        return;
      }
      var c = classes[idx]; doneNow++;
      try {
        var ss = formFile_(c.form, year), sh = findTab_(ss, c);
        var fullKey = 'FULL_DONE_' + c.id + '_' + year;
        var dates = props_().getProperty(fullKey) ? win : ytd;
        if (!dates.length) continue;
        var existing = readTab_(sh, dates), grid = gridFor_(data, c.id, dates), taken = appTakenFor_(data, c.id);
        // Sebelum menimpa: tanda Sheet yang berbeza dengan app dihantar sebagai konflik untuk admin.
        var diffs = rowsToSend(existing, grid, dates, taken).filter(function (r) { return taken.has(r.date); });
        if (diffs.length) rpc_('sync_import', { p_rows: diffs.map(function (r) { return { class_id: c.id, date: r.date, absent_ids: r.absentIds }; }) });
        writeTab_(sh, mergeIntoSheet(existing, grid, dates, taken), dates);
        props_().setProperty(fullKey, '1');
      } catch (e) {
        errors.push(c.name + ': ' + (e.message || e));
      }
    }

    props_().deleteProperty('BACKUP_STATE');
    deleteOneOffTriggers_('nightlyBackup');
    if (errors.length) {
      var msg = 'Sandaran ' + today + ' siap kecuali ' + errors.length + ' kelas: ' + errors.join('; ');
      rpc_('sync_report', { p_ok: false, p_message: msg });
      alertEmail_('Sandaran E-hadir TIDAK LENGKAP (' + today + ')', msg + '\n\nKelas lain disandar seperti biasa.');
    } else {
      rpc_('sync_report', { p_ok: true, p_message: 'Sandaran ' + today + ' berjaya' });
    }
  } catch (e) {
    deleteOneOffTriggers_('nightlyBackup');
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

// Hantar tanda yang dibuat dalam Sheet (semasa app down) balik ke app, selepas admin mengesahkan senarai.
function sendBackToApp() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) { ui_('Proses lain sedang berjalan. Cuba lagi sebentar.'); return; }
  try {
    var today = todayMY_(), year = Number(today.slice(0, 4));
    var data = rpc_('sync_export', { p_from: year + '-01-01', p_to: today });
    var dates = dateColumns(year).filter(function (d) { return d.iso <= today; });
    var payload = [], lines = [];
    sortedClasses_(data).forEach(function (c) {
      var ss = formFile_(c.form, year), sh = ss && findTab_(ss, c); if (!sh) return;
      var existing = readTab_(sh, dates), taken = appTakenFor_(data, c.id);
      rowsToSend(existing, gridFor_(data, c.id, dates), dates, taken).forEach(function (r) {
        payload.push({ class_id: c.id, date: r.date, absent_ids: r.absentIds });
        var total = existing.length, present = total - r.absentIds.length;
        lines.push((present * 2 < total ? '⚠ ' : '') + c.name + ' — ' + Number(r.date.slice(8)) + '/' + Number(r.date.slice(5, 7)) + ': ' +
          r.absentIds.length + ' tidak hadir daripada ' + total + (taken.has(r.date) ? ' (beza dengan app → Konflik)' : ''));
      });
    });
    if (!payload.length) { ui_('Tiada tanda baharu dalam Sheet untuk dihantar.'); return; }
    var shown = lines.slice(0, 25).join('\n') + (lines.length > 25 ? '\n… dan ' + (lines.length - 25) + ' lagi' : '');
    var ui = SpreadsheetApp.getUi();
    var ok = ui.alert('Hantar ' + payload.length + ' kelas-hari ke app?',
      shown + '\n\n⚠ = kurang separuh murid bertanda hadir. Semak jika ia tersalah tanda.', ui.ButtonSet.YES_NO);
    if (ok !== ui.Button.YES) { ui_('Dibatalkan. Tiada apa dihantar.'); return; }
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
