// E-hadir — sediakan 5 fail Sheet (F1–F5) mengikut format "F2 - KEHADIRAN", dengan penambahbaikan.
// Susun atur setiap tab kelas:
//   Baris 1: label bulan | Baris 2: BIL, NAMA, tarikh (format "d") | Baris 3: nama hari
//   Baris 4..(3+CAP): murid (kotak semak) | lajur tersembunyi selepas 31 Dis: ID murid (baris 1 = ID kelas)
//   Baris SUM_ROW: JUMLAH HADIR, +1: PERATUS HADIR, +2: NAMA GURU | MONTH_ROW..: blok bulanan
var CAP = 45, FIRST_ROW = 4;
var SUM_ROW = FIRST_ROW + CAP + 1, MONTH_ROW = SUM_ROW + 5;
var NAVY = '#13294B', GOLD = '#E3A92B', GREY = '#D9D9D9';

// Lajur ID tersembunyi: selepas 31 Dis (bergantung pada tahun, bukan senarai tarikh yang dihantar).
function idCol_(dates) { return FIRST_DATE_COL + dateColumns(Number(dates[0].iso.slice(0, 4))).length; }
function colA1_(c) { var s = ''; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - m) / 26); } return s; }

var TIME_BUDGET_MS = 4.5 * 60 * 1000; // had selamat dalam 6 minit Apps Script

function fileKey_(form, year) { return 'FILE_ID_F' + form + '_' + year; }
function formFile_(form, year) {
  var id = props_().getProperty(fileKey_(form, year));
  return id ? SpreadsheetApp.openById(id) : null;
}
function overBudget_(start) { return Date.now() - start >= TIME_BUDGET_MS; }

// Bina fail F1–F5 bagi satu tahun. Setiap tahun mendapat fail sendiri (fail tahun lepas tidak disentuh).
// Pulangkan true jika semua siap; false jika masa habis (pemanggil menjadualkan sambungan).
function ensureYearFiles_(year, data, start) {
  var holidays = new Set(data.holidays), dates = dateColumns(year), builtNow = 0;
  for (var form = 1; form <= 5; form++) {
    var key = fileKey_(form, year), ss = formFile_(form, year);
    if (!ss) {
      ss = SpreadsheetApp.create('F' + form + ' - KEHADIRAN ' + year + ' (E-hadir)');
      ss.setSpreadsheetTimeZone('Asia/Kuala_Lumpur');
      props_().setProperty(key, ss.getId());
    }
    var classes = data.classes.filter(function (c) { return c.form === form; });
    var built = false;
    for (var i = 0; i < classes.length; i++) {
      var c = classes[i], doneKey = 'TAB_DONE_' + c.id + '_' + year;
      if (props_().getProperty(doneKey) && findTab_(ss, c)) continue;
      if (builtNow > 0 && overBudget_(start)) return false; // sentiasa maju sekurang-kurangnya satu tab
      var half = findTab_(ss, c); if (half) ss.deleteSheet(half); // tab separuh siap: bina semula
      buildClassTab_(ss, c, dates, holidays);
      props_().setProperty(doneKey, '1'); built = true; builtNow++;
    }
    if (built || !ss.getSheetByName('RUMUSAN KEHADIRAN')) buildSummaryTab_(ss, classes, dates);
    var first = ss.getSheets()[0]; if (first && (first.getName() === 'Sheet1' || first.getName() === 'Helaian1') && ss.getSheets().length > 1) ss.deleteSheet(first);
  }
  return true;
}

function findTab_(ss, c) { return ss.getSheetByName(c.name); }

function setupTemplates() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) { scheduleOnce_('setupTemplates', 5 * 60 * 1000); return; }
  var done;
  try {
    var start = Date.now(), today = todayMY_(), year = Number(today.slice(0, 4));
    var data = rpc_('sync_export', { p_from: today, p_to: today });
    deleteOneOffTriggers_('setupTemplates');
    done = ensureYearFiles_(year, data, start);
    if (!done) { scheduleOnce_('setupTemplates', 60 * 1000); ui_toast_('Template sedang dibina. Ia menyambung sendiri — tunggu beberapa minit.'); return; }
  } finally { lock.releaseLock(); }
  scheduleOnce_('nightlyBackup', 60 * 1000); // sandaran pertama sebagai larian berasingan
  ui_toast_('Template F1–F5 siap. Sandaran pertama bermula dalam 1 minit.');
}

function ui_toast_(msg) { try { SpreadsheetApp.getActive().toast(msg); } catch (e) { Logger.log(msg); } }

function buildClassTab_(ss, c, dates, holidays) {
  var sh = ss.insertSheet(c.name);
  var nCols = idCol_(dates);
  if (sh.getMaxColumns() < nCols) sh.insertColumnsAfter(sh.getMaxColumns(), nCols - sh.getMaxColumns());
  var maxRow = MONTH_ROW + 2 + CAP;
  if (sh.getMaxRows() < maxRow) sh.insertRowsAfter(sh.getMaxRows(), maxRow - sh.getMaxRows());
  // Pangkas baris/lajur lebihan supaya fail ringan dibuka di telefon (had 10 juta sel setiap fail).
  if (sh.getMaxRows() > maxRow) sh.deleteRows(maxRow + 1, sh.getMaxRows() - maxRow);
  if (sh.getMaxColumns() > nCols) sh.deleteColumns(nCols + 1, sh.getMaxColumns() - nCols);
  var last = colA1_(FIRST_DATE_COL + dates.length - 1);

  // Kepala
  var r1 = [['', c.name]], r2 = [['BIL', 'NAMA']], r3 = [['', '']];
  sh.getRange(1, 1, 3, 2).setValues([r1[0], r2[0], r3[0]]);
  sh.getRange(1, FIRST_DATE_COL, 3, dates.length).setValues([
    dates.map(function (d) { return d.day === 1 ? d.monthLabel + '-' + d.iso.slice(0, 4) : ''; }),
    dates.map(function (d) { return new Date(d.iso + 'T00:00:00+08:00'); }),
    dates.map(function (d) { return d.dayName; }),
  ]);
  sh.getRange(2, FIRST_DATE_COL, 1, dates.length).setNumberFormat('d');
  sh.getRange(1, 1, 3, nCols).setFontWeight('bold').setBackground(NAVY).setFontColor('#FFFFFF').setHorizontalAlignment('center');
  sh.getRange(1, nCols).setValue(c.id); // ID kelas (lajur tersembunyi)
  sh.getRange(FIRST_ROW, 1, CAP, 1).setValues(Array.from({ length: CAP }, function (_, i) { return [i + 1]; }));
  sh.getRange(FIRST_ROW, FIRST_DATE_COL, CAP, dates.length).insertCheckboxes();

  // Ringkasan harian
  sh.getRange(SUM_ROW, 2, 3, 1).setValues([['JUMLAH HADIR'], ['PERATUS HADIR'], ['NAMA GURU']]).setFontWeight('bold');
  var sumF = [], pctF = [];
  dates.forEach(function (d) {
    var L = colA1_(d.col), rng = L + FIRST_ROW + ':' + L + (FIRST_ROW + CAP - 1);
    sumF.push('=COUNTIF(' + rng + ',TRUE)');
    pctF.push('=IF(COUNTIF(' + rng + ',TRUE)=0,0,ROUND(100*COUNTIF(' + rng + ',TRUE)/COUNTA($B$' + FIRST_ROW + ':$B$' + (FIRST_ROW + CAP - 1) + '),2))');
  });
  sh.getRange(SUM_ROW, FIRST_DATE_COL, 2, dates.length).setFormulas([sumF, pctF]);

  // Blok bulanan: setiap bulan 3 lajur (JUM HADIR, BIL SEPATUT HADIR, BIL TIDAK HADIR)
  var hdr1 = ['', ''], hdr2 = ['BIL', 'NAMA'];
  for (var m = 1; m <= 12; m++) {
    hdr1.push(BULAN_BM[m - 1] + ' (' + monthSchoolDays(Number(dates[0].iso.slice(0, 4)), m, holidays) + ')', '', '');
    hdr2.push('JUM HADIR', 'BIL SEPATUT HADIR', 'BIL TIDAK HADIR');
  }
  sh.getRange(MONTH_ROW, 1, 2, hdr1.length).setValues([hdr1, hdr2]).setFontWeight('bold').setBackground('#EEF2F9');
  var rows = [];
  for (var i = 0; i < CAP; i++) {
    var r = FIRST_ROW + i, row = ['=A' + r, '=B' + r];
    for (var mm = 1; mm <= 12; mm++) {
      var md = dates.filter(function (d) { return d.month === mm; });
      var rng = colA1_(md[0].col) + r + ':' + colA1_(md[md.length - 1].col) + r;
      var hc = colA1_(3 + (mm - 1) * 3), sc = colA1_(4 + (mm - 1) * 3), tr = MONTH_ROW + 2 + i;
      row.push('=IF($B' + r + '="","",COUNTIF(' + rng + ',TRUE))',
        '=IF($B' + r + '="","",' + monthSchoolDays(Number(dates[0].iso.slice(0, 4)), mm, holidays) + ')',
        '=IF($B' + r + '="","",MAX(0,' + sc + tr + '-' + hc + tr + '))');
    }
    rows.push(row);
  }
  sh.getRange(MONTH_ROW + 2, 1, CAP, rows[0].length).setFormulas(rows);

  // Penambahbaikan: lajur hujung minggu/cuti kelabu + amaran jika disunting; lajur hari ini diserlah; BIL/NAMA dilindungi.
  paintLockedColumns_(sh, dates, holidays);
  var todayRule = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=C$2=TODAY()')
    .setBackground('#FFF3D6').setRanges([sh.getRange(FIRST_ROW, FIRST_DATE_COL, CAP, dates.length)]).build();
  sh.setConditionalFormatRules([todayRule]);
  sh.hideColumns(nCols);
  sh.setFrozenRows(3); sh.setFrozenColumns(2);
  sh.setColumnWidth(2, 320); sh.setColumnWidths(FIRST_DATE_COL, dates.length, 34);
}

function paintLockedColumns_(sh, dates, holidays) {
  var locked = new Set(lockedColumns(dates, holidays));
  var bg = [[]];
  dates.forEach(function (d) { bg[0].push(locked.has(d.col) ? GREY : null); });
  var rows = []; for (var i = 0; i < CAP; i++) rows.push(bg[0]);
  sh.getRange(FIRST_ROW, FIRST_DATE_COL, CAP, dates.length).setBackgrounds(rows);
  sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
  var p = sh.protect().setDescription('E-hadir: hanya hari sekolah boleh ditanda').setWarningOnly(true);
  var open = [], startCol = null;
  dates.forEach(function (d, i) {
    var ok = !locked.has(d.col);
    if (ok && startCol === null) startCol = d.col;
    if ((!ok || i === dates.length - 1) && startCol !== null) {
      var endCol = ok ? d.col : d.col - 1;
      open.push(sh.getRange(FIRST_ROW, startCol, CAP, endCol - startCol + 1)); startCol = null;
    }
  });
  open.push(sh.getRange(SUM_ROW + 2, FIRST_DATE_COL, 1, dates.length)); // NAMA GURU boleh diisi
  p.setUnprotectedRanges(open);
}

function buildSummaryTab_(ss, classes, dates) {
  var sh = ss.getSheetByName('RUMUSAN KEHADIRAN') || ss.insertSheet('RUMUSAN KEHADIRAN');
  sh.clear();
  var n = classes.length;
  if (sh.getMaxColumns() < dates.length + 1) sh.insertColumnsAfter(sh.getMaxColumns(), dates.length + 1 - sh.getMaxColumns());
  sh.getRange(1, 2, 3, dates.length).setValues([
    dates.map(function (d) { return d.day === 1 ? d.monthLabel : ''; }),
    dates.map(function (d) { return new Date(d.iso + 'T00:00:00+08:00'); }),
    dates.map(function (d) { return d.dayName; })]);
  sh.getRange(2, 2, 1, dates.length).setNumberFormat('d');
  sh.getRange(2, 1).setValue('KELAS');
  var f = classes.map(function (c) {
    return [c.name].concat(dates.map(function (d) { return "='" + c.name + "'!" + colA1_(d.col) + SUM_ROW; }));
  });
  sh.getRange(4, 1, n, 1).setValues(f.map(function (r) { return [r[0]]; }));
  sh.getRange(4, 2, n, dates.length).setFormulas(f.map(function (r) { return r.slice(1); }));
  var tot = ['JUMLAH KEHADIRAN HARIAN'], pct = ['PERATUS KEHADIRAN HARIAN'], enrol = ['BILANGAN MURID'];
  dates.forEach(function (d, i) {
    var L = colA1_(i + 2);
    tot.push('=SUM(' + L + '4:' + L + (3 + n) + ')');
    enrol.push('=' + classes.map(function (c) { return "COUNTA('" + c.name + "'!$B$" + FIRST_ROW + ":$B$" + (FIRST_ROW + CAP - 1) + ')'; }).join('+'));
    pct.push('=IF(' + L + (4 + n) + '=0,0,ROUND(100*' + L + (4 + n) + '/' + L + (6 + n) + ',2))');
  });
  sh.getRange(4 + n, 1, 3, tot.length).setFormulas([tot, pct, enrol]);
  sh.getRange(1, 1, 3, dates.length + 1).setFontWeight('bold').setBackground(NAVY).setFontColor('#FFFFFF');
  sh.getRange(4 + n, 1, 3, dates.length + 1).setFontWeight('bold').setBackground('#EEF2F9');
  sh.setFrozenRows(3); sh.setFrozenColumns(1);
  ss.setActiveSheet(sh); ss.moveActiveSheet(ss.getNumSheets());
}

function scheduleOnce_(fn, ms) { ScriptApp.newTrigger(fn).timeBased().after(ms).create(); }
function deleteOneOffTriggers_(fn) {
  // Kekalkan pencetus harian 20:00; buang pencetus sambungan sekali-jalan.
  var daily = props_().getProperty('DAILY_TRIGGER_ID');
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === fn && t.getUniqueId() !== daily) ScriptApp.deleteTrigger(t);
  });
}
