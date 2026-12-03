import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
// Apps Script tiada modul: muat fail seperti skrip biasa, ambil module.exports.
const sandbox = { module: { exports: {} } };
vm.runInNewContext(readFileSync(new URL('../gas/src/sheetModel.js', import.meta.url), 'utf8'), sandbox);
const M = sandbox.module.exports;

const dates2026 = M.dateColumns(2026);
const col = iso => dates2026.find(d => d.iso === iso);
const dec = dates2026.filter(d => d.iso.startsWith('2026-12'));

describe('dateColumns', () => {
  it('1 Jan di lajur C, 365 hari', () => {
    expect(dates2026[0]).toMatchObject({ iso: '2026-01-01', col: 3, dayName: 'KHAMIS' });
    expect(dates2026).toHaveLength(365);
    expect(col('2026-12-31').col).toBe(367);
  });
});

describe('buildGrid', () => {
  const data = {
    students: [{ id: 'a', name: 'ALI', active: true }, { id: 'b', name: 'ALI', active: true }, { id: 'c', name: 'BALA', active: true }],
    memberships: [
      { student_id: 'a', class_id: 'K1', valid_from: '2000-01-01', valid_to: null },
      { student_id: 'b', class_id: 'K1', valid_from: '2000-01-01', valid_to: null },
      { student_id: 'c', class_id: 'K1', valid_from: '2000-01-01', valid_to: '2026-12-14' },
      { student_id: 'c', class_id: 'K2', valid_from: '2026-12-15', valid_to: null },
    ],
    classDays: [{ class_id: 'K1', date: '2026-12-02' }, { class_id: 'K1', date: '2026-12-16' }],
    absences: [{ student_id: 'b', date: '2026-12-02', class_id: 'K1' }],
  };
  const g = M.buildGrid(data, 'K1', dec);
  const cell = (sid, iso) => g.rows.find(r => r.studentId === sid).cells[dec.findIndex(d => d.iso === iso)];
  it('tidak hadir = false, hadir = true, belum diambil = null', () => {
    expect(cell('a', '2026-12-02')).toBe(true);
    expect(cell('b', '2026-12-02')).toBe(false);
    expect(cell('a', '2026-12-03')).toBe(null);
  });
  it('nama sama dipetakan ikut ID', () => {
    expect(g.rows.filter(r => r.name === 'ALI').map(r => r.studentId).sort()).toEqual(['a', 'b']);
  });
  it('murid pindah: sel selepas pindah kosong di kelas lama', () => {
    expect(cell('c', '2026-12-02')).toBe(true);
    expect(cell('c', '2026-12-16')).toBe(null);
  });
});

describe('mergeIntoSheet & readTaken', () => {
  const dates = dec.slice(0, 4); // 1–4 Dis
  const existing = [
    { studentId: 'a', name: 'ALI', cells: [null, null, true, null] },   // 3 Dis diisi guru dalam Sheet
    { studentId: 'b', name: 'ALI', cells: [null, true, false, null] },  // 2 Dis lama dalam Sheet
  ];
  const grid = { rows: [
    { studentId: 'a', name: 'ALI', cells: [null, true, null, null] },
    { studentId: 'b', name: 'ALI', cells: [null, false, null, null] },
    { studentId: 'n', name: 'NEW', cells: [null, true, null, null] },
  ] };
  const app = new Set(['2026-12-02']);
  const out = M.mergeIntoSheet(existing, grid, dates, app);
  it('lajur app menimpa; lajur Sheet-sahaja dikekalkan; murid baharu di hujung', () => {
    expect(out.map(r => r.studentId)).toEqual(['a', 'b', 'n']);
    expect(out[1].cells[1]).toBe(false);           // 2 Dis ikut app
    expect(out[0].cells[2]).toBe(true);            // 3 Dis kekal (diisi guru)
    expect(out[1].cells[2]).toBe(false);
  });
  it('readTaken: hanya lajur Sheet yang ada sekurang-kurangnya satu ✓', () => {
    const t = M.readTaken(existing, dates, app);
    expect(t).toEqual([{ date: '2026-12-03', absentIds: ['b'] }]);
  });
});

describe('monthSchoolDays & lockedColumns', () => {
  it('Februari 2026 = 20 hari bekerja', () => expect(M.monthSchoolDays(2026, 2, new Set())).toBe(20));
  it('cuti mengurangkan kiraan', () => expect(M.monthSchoolDays(2026, 2, new Set(['2026-02-02']))).toBe(19));
  it('lajur dikunci: hujung minggu + cuti', () => {
    const cols = M.lockedColumns(dec.slice(0, 7), new Set(['2026-12-02']));
    expect(cols).toEqual([col('2026-12-02').col, col('2026-12-05').col, col('2026-12-06').col]);
  });
});

describe('rowsToSend', () => {
  const dates = dec.slice(0, 3); // 1–3 Dis
  const grid = { rows: [
    { studentId: 'a', name: 'A', cells: [true, true, null] },
    { studentId: 'b', name: 'B', cells: [true, false, null] },
  ] };
  const app = new Set(['2026-12-01', '2026-12-02']);
  it('hantar lajur Sheet-sahaja dan lajur app yang diubah dalam Sheet sahaja', () => {
    const existing = [
      { studentId: 'a', name: 'A', cells: [true, true, true] },   // 1 Dis sama; 2 Dis sama; 3 Dis Sheet-sahaja
      { studentId: 'b', name: 'B', cells: [true, true, false] },  // 2 Dis diubah dalam Sheet (b hadir)
    ];
    expect(M.rowsToSend(existing, grid, dates, app)).toEqual([
      { date: '2026-12-02', absentIds: [] },
      { date: '2026-12-03', absentIds: ['b'] },
    ]);
  });
  it('lajur app yang dikosongkan dalam Sheet tidak dihantar', () => {
    const existing = [
      { studentId: 'a', name: 'A', cells: [false, true, null] },
      { studentId: 'b', name: 'B', cells: [false, false, null] },
    ];
    expect(M.rowsToSend(existing, grid, dates, app)).toEqual([]);
  });
});
