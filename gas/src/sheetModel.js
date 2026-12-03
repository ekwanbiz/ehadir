// E-hadir — model Sheet (fungsi tulen, tiada panggilan Google). Digunakan oleh Apps Script dan diuji dengan Vitest.
// Sel: true = hadir (✓), false = tidak hadir, null = kosong (kelas belum diambil / hari tiada rekod).

var HARI_BM = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
var BULAN_BM = ['JAN', 'FEB', 'MAC', 'APRIL', 'MEI', 'JUN', 'JULAI', 'OGOS', 'SEPT', 'OKT', 'NOV', 'DIS'];
var FIRST_DATE_COL = 3; // lajur C = 1 Jan (A = BIL, B = NAMA)

function isoOf_(d) { return d.toISOString().slice(0, 10); }

function dateColumns(year) {
  var out = [];
  for (var d = new Date(Date.UTC(year, 0, 1)), i = 0; d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1), i++) {
    out.push({ iso: isoOf_(d), col: FIRST_DATE_COL + i, month: d.getUTCMonth() + 1, monthLabel: BULAN_BM[d.getUTCMonth()], day: d.getUTCDate(), dayName: HARI_BM[d.getUTCDay()], dow: d.getUTCDay() });
  }
  return out;
}

function memberOn_(memberships, studentId, classId, iso) {
  for (var i = 0; i < memberships.length; i++) {
    var m = memberships[i];
    if (m.student_id === studentId && m.class_id === classId && m.valid_from <= iso && (!m.valid_to || m.valid_to >= iso)) return true;
  }
  return false;
}

// Bina grid satu kelas untuk senarai tarikh. Murid = sesiapa yang pernah menjadi ahli dalam julat tarikh.
function buildGrid(data, classId, dates) {
  var first = dates[0].iso, last = dates[dates.length - 1].iso;
  var mem = (data.memberships || []).filter(function (m) { return m.class_id === classId && m.valid_from <= last && (!m.valid_to || m.valid_to >= first); });
  var ids = {};
  mem.forEach(function (m) { ids[m.student_id] = true; });
  var byId = {};
  (data.students || []).forEach(function (s) { byId[s.id] = s; });
  var taken = {};
  (data.classDays || []).forEach(function (cd) { if (cd.class_id === classId) taken[cd.date] = true; });
  var absent = {};
  (data.absences || []).forEach(function (a) { absent[a.student_id + '|' + a.date] = true; });
  var rows = Object.keys(ids).filter(function (id) { return byId[id]; }).map(function (id) {
    return {
      studentId: id, name: byId[id].name, active: byId[id].active !== false,
      cells: dates.map(function (d) {
        if (!taken[d.iso] || !memberOn_(mem, id, classId, d.iso)) return null;
        return !absent[id + '|' + d.iso];
      }),
    };
  });
  rows.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : (a.studentId < b.studentId ? -1 : 1); });
  return { rows: rows };
}

// Gabung grid app ke dalam baris Sheet sedia ada.
// Lajur yang ada rekod dalam app ditimpa; lajur lain dikekalkan (mungkin diisi guru semasa app down).
function mergeIntoSheet(existingRows, grid, dates, appTakenIsos) {
  var g = {};
  grid.rows.forEach(function (r) { g[r.studentId] = r; });
  var seen = {};
  var out = existingRows.map(function (r) {
    seen[r.studentId] = true;
    var gr = g[r.studentId];
    return {
      studentId: r.studentId, name: gr ? gr.name : r.name, active: gr ? gr.active : r.active,
      cells: dates.map(function (d, i) { return appTakenIsos.has(d.iso) ? (gr ? gr.cells[i] : null) : r.cells[i]; }),
    };
  });
  grid.rows.forEach(function (r) {
    if (!seen[r.studentId]) out.push({ studentId: r.studentId, name: r.name, active: r.active, cells: r.cells.slice() });
  });
  return out;
}

// Lajur yang diisi dalam Sheet (sekurang-kurangnya satu ✓) tetapi tiada dalam app.
function readTaken(existingRows, dates, appTakenIsos) {
  var out = [];
  dates.forEach(function (d, i) {
    if (appTakenIsos.has(d.iso)) return;
    var any = existingRows.some(function (r) { return r.cells[i] === true; });
    if (!any) return;
    out.push({ date: d.iso, absentIds: existingRows.filter(function (r) { return r.cells[i] !== true; }).map(function (r) { return r.studentId; }) });
  });
  return out;
}

// Baris untuk sync_import: lajur Sheet-sahaja yang diisi, dan lajur app yang diubah dalam Sheet.
// Lajur tanpa sebarang ✓ dianggap kosong dan diabaikan (server yang menentukan konflik).
function rowsToSend(existingRows, grid, dates, appTakenIsos) {
  var g = {};
  grid.rows.forEach(function (r) { g[r.studentId] = r; });
  var out = [];
  dates.forEach(function (d, i) {
    if (!existingRows.some(function (r) { return r.cells[i] === true; })) return;
    if (appTakenIsos.has(d.iso)) {
      var changed = existingRows.some(function (r) {
        var gr = g[r.studentId];
        return gr && gr.cells[i] !== null && (r.cells[i] === true) !== gr.cells[i];
      });
      if (!changed) return;
    }
    out.push({ date: d.iso, absentIds: existingRows.filter(function (r) { return r.cells[i] !== true; }).map(function (r) { return r.studentId; }) });
  });
  return out;
}

function lockedColumns(dates, holidaysSet) {
  return dates.filter(function (d) { return d.dow === 0 || d.dow === 6 || holidaysSet.has(d.iso); }).map(function (d) { return d.col; });
}

function monthSchoolDays(year, month, holidaysSet) {
  return dateColumns(year).filter(function (d) { return d.month === month && d.dow !== 0 && d.dow !== 6 && !holidaysSet.has(d.iso); }).length;
}

if (typeof module !== 'undefined') {
  module.exports = { dateColumns: dateColumns, buildGrid: buildGrid, mergeIntoSheet: mergeIntoSheet, readTaken: readTaken, rowsToSend: rowsToSend,
    lockedColumns: lockedColumns, monthSchoolDays: monthSchoolDays, FIRST_DATE_COL: FIRST_DATE_COL, BULAN_BM: BULAN_BM };
}
