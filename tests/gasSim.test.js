import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createGas } from './support/fakeGas.js';

const SRC = ['sheetModel.js', 'Supabase.gs', 'Template.gs', 'Backup.gs', 'Menu.gs']
  .map(f => readFileSync(new URL('../gas/src/' + f, import.meta.url), 'utf8')).join('\n');

const K1 = '11111111-1111-1111-1111-111111111111', K2 = '22222222-2222-2222-2222-222222222222';
function fixture() {
  return {
    classes: [{ id: K1, form: 1, name: '1 AMANAH', sort: 1 }, { id: K2, form: 2, name: '2 BESTARI', sort: 1 }],
    students: [{ id: 'sa', name: 'ALI', class_id: K1, active: true }, { id: 'sb', name: 'BAKAR', class_id: K1, active: true }, { id: 'sc', name: 'CHONG', class_id: K2, active: true }],
    memberships: [{ student_id: 'sa', class_id: K1, valid_from: '2000-01-01', valid_to: null }, { student_id: 'sb', class_id: K1, valid_from: '2000-01-01', valid_to: null }, { student_id: 'sc', class_id: K2, valid_from: '2000-01-01', valid_to: null }],
    class_days: [{ class_id: K1, date: '2026-12-01' }, { class_id: K1, date: '2026-12-02' }],
    absences: [{ student_id: 'sb', date: '2026-12-01', class_id: K1 }],
    holidays: ['2026-12-25'],
  };
}

let env, db, calls;
function run(fn) { vm.runInContext(fn + '()', env.g); }
// Jalankan seperti pencetus Google: ulang selagi ada pencetus sambungan sekali-jalan.
function runUntilDone(fn, max = 40) {
  run(fn);
  for (let i = 0; i < max; i++) {
    const t = env.triggers.find(t => t.kind === 'once'); if (!t) return;
    env.triggers.splice(env.triggers.indexOf(t), 1); run(t.fn);
  }
  throw new Error('tidak selesai');
}
function setToday(iso) { env.g.Utilities.formatDate = () => iso; }
beforeEach(() => {
  db = fixture(); calls = [];
  env = createGas({ today: '2026-12-03', rpc: (name, args) => { calls.push({ name, args }); if (name === 'sync_export') return db; if (name === 'sync_import') return { imported: args.p_rows.length, conflicts: 0, errors: [] }; return null; } });
  ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SYNC_SECRET'].forEach(k => env.props.set(k, 'x'));
  vm.createContext(env.g); vm.runInContext(SRC, env.g);
});
const file = (form, year = 2026) => env.files.get(env.props.get('FILE_ID_F' + form + '_' + year));
const tab = (form, name, year = 2026) => file(form, year).getSheetByName(name);
const dc = iso => vm.runInContext(`dateColumns(2026).find(function(d){return d.iso==='${iso}'}).col`, env.g);
const idCol = 3 + 365;

describe('Apps Script (simulasi)', () => {
  it('setupTemplates mencipta F1–F5, tab kelas + RUMUSAN, lalu sandar', () => {
    runUntilDone('setupTemplates');
    for (let f = 1; f <= 5; f++) expect(file(f)).toBeTruthy();
    const sh = tab(1, '1 AMANAH');
    expect(sh.get(4, 2)).toBe('ALI'); expect(sh.get(5, 2)).toBe('BAKAR');
    expect(sh.get(4, idCol)).toBe('sa'); expect(sh.get(1, idCol)).toBe(K1);
    expect(sh.get(4, dc('2026-12-01'))).toBe(true);
    expect(sh.get(5, dc('2026-12-01'))).toBe(false);
    expect(sh.get(4, dc('2026-12-03'))).toBe(false); // belum diambil
    expect(file(1).getSheetByName('RUMUSAN KEHADIRAN')).toBeTruthy();
    expect(calls.some(c => c.name === 'sync_report' && c.args.p_ok === true)).toBe(true);
  });

  it('sandaran mengekalkan tanda guru pada hari app down, dan Hantar balik menghantarnya', () => {
    runUntilDone('setupTemplates');
    const sh = tab(1, '1 AMANAH');
    sh.getRange(4, dc('2026-12-03')).setValue(true);  // ALI hadir 3 Dis (app down), BAKAR tidak
    runUntilDone('nightlyBackup');
    expect(sh.get(4, dc('2026-12-03'))).toBe(true);
    run('sendBackToApp');
    const imp = calls.filter(c => c.name === 'sync_import').flatMap(c => c.args.p_rows);
    expect(imp).toEqual([{ class_id: K1, date: '2026-12-03', absent_ids: ['sb'] }]);
  });

  it('murid baharu ditambah di hujung tanpa mengubah susunan', () => {
    runUntilDone('setupTemplates');
    db.students.push({ id: 'sd', name: 'AARON', class_id: K1, active: true });
    db.memberships.push({ student_id: 'sd', class_id: K1, valid_from: '2026-12-02', valid_to: null });
    runUntilDone('nightlyBackup');
    const sh = tab(1, '1 AMANAH');
    expect([sh.get(4, 2), sh.get(5, 2), sh.get(6, 2)]).toEqual(['ALI', 'BAKAR', 'AARON']);
    expect(sh.get(6, dc('2026-12-02'))).toBe(true);
  });

  it('sandaran gagal → lapor dan e-mel amaran', () => {
    env.g.rpc_ = () => { throw new Error('rangkaian'); };
    expect(() => run('nightlyBackup')).toThrow();
    expect(env.mails.length).toBe(1);
    expect(env.mails[0].s).toMatch(/GAGAL/);
  });
});

describe('Semakan 2 — pembetulan', () => {
  it('C1: tahun baharu → fail baharu; fail 2026 tidak disentuh, tanda Jan 2026 tidak dihantar sebagai 2027', () => {
    runUntilDone('setupTemplates');
    const old = tab(1, '1 AMANAH');
    old.getRange(4, dc('2026-01-05')).setValue(true);
    setToday('2027-01-04'); db.class_days = []; db.absences = [];
    runUntilDone('nightlyBackup');
    expect(file(1, 2027)).toBeTruthy();
    expect(file(1, 2027).getId()).not.toBe(file(1).getId());
    expect(old.get(4, dc('2026-01-05'))).toBe(true);
    run('sendBackToApp');
    expect(calls.filter(c => c.name === 'sync_import')).toEqual([]);
  });

  it('C2: tanda Sheet yang berbeza dengan app dihantar sebagai konflik sebelum sandaran menimpanya', () => {
    runUntilDone('setupTemplates');
    const sh = tab(1, '1 AMANAH');
    sh.getRange(4, dc('2026-12-02')).setValue(false);   // app: ALI hadir; Sheet: ALI tidak hadir
    calls.length = 0;
    runUntilDone('nightlyBackup');
    const sent = calls.filter(c => c.name === 'sync_import').flatMap(c => c.args.p_rows);
    expect(sent).toEqual([{ class_id: K1, date: '2026-12-02', absent_ids: ['sa'] }]);
    expect(sh.get(4, dc('2026-12-02'))).toBe(true);      // kini ikut app
  });

  it('C2: lajur Sheet-sahaja TIDAK diimport secara automatik oleh sandaran malam', () => {
    runUntilDone('setupTemplates');
    tab(1, '1 AMANAH').getRange(4, dc('2026-12-03')).setValue(true);
    calls.length = 0;
    runUntilDone('nightlyBackup');
    expect(calls.filter(c => c.name === 'sync_import')).toEqual([]);
  });

  it('I1: had masa dicapai → sambung ikut kelas, semua kelas siap, satu laporan berjaya', () => {
    env.g.TIME_BUDGET_MS = 0;
    runUntilDone('setupTemplates');
    expect(tab(2, '2 BESTARI').get(4, 2)).toBe('CHONG');
    expect(tab(1, '1 AMANAH').get(50, dc('2026-12-01'))).toMatch(/^=COUNTIF/);
    expect(calls.filter(c => c.name === 'sync_report').map(c => c.args.p_ok)).toEqual([true]);
  });

  it('I1: tab separuh siap (tanpa tanda siap) dibina semula', () => {
    runUntilDone('setupTemplates');
    env.props.delete('TAB_DONE_' + K1 + '_2026');
    tab(1, '1 AMANAH').getRange(50, dc('2026-12-01')).setValue('');
    runUntilDone('setupTemplates');
    expect(tab(1, '1 AMANAH').get(50, dc('2026-12-01'))).toMatch(/^=COUNTIF/);
  });

  it('I1: sandaran biasa hanya menulis dari awal bulan lepas', () => {
    runUntilDone('setupTemplates');
    const sh = tab(1, '1 AMANAH');
    sh.getRange(4, dc('2026-06-01')).setValue('X');      // penanda: Jun tidak ditulis semula
    runUntilDone('nightlyBackup');
    expect(sh.get(4, dc('2026-06-01'))).toBe('X');
  });

  it('I2: zon masa fail = Asia/Kuala_Lumpur', () => {
    runUntilDone('setupTemplates');
    expect(file(1).getSpreadsheetTimeZone()).toBe('Asia/Kuala_Lumpur');
  });

  it('I3: Hantar balik minta pengesahan; Tidak → tiada apa dihantar; lajur sedikit ✓ diberi amaran', () => {
    runUntilDone('setupTemplates');
    tab(1, '1 AMANAH').getRange(4, dc('2026-12-03')).setValue(true); // 1/2 ✓
    env.uiAnswer = 'NO'; calls.length = 0;
    run('sendBackToApp');
    expect(calls.filter(c => c.name === 'sync_import')).toEqual([]);
    expect(env.alerts.at(-2)).toMatch(/1 AMANAH.*3\/12.*1 tidak hadir/s); expect(env.alerts.at(-1)).toMatch(/Dibatalkan/);
  });

  it('I4: satu kelas melebihi had → kelas lain tetap disandar, laporan gagal menyebut kelas itu', () => {
    for (let i = 0; i < 46; i++) { db.students.push({ id: 'x' + i, name: 'X' + i, class_id: K1, active: true }); db.memberships.push({ student_id: 'x' + i, class_id: K1, valid_from: '2000-01-01', valid_to: null }); }
    runUntilDone('setupTemplates');
    expect(tab(2, '2 BESTARI').get(4, 2)).toBe('CHONG');
    const rep = calls.filter(c => c.name === 'sync_report').at(-1).args;
    expect(rep.p_ok).toBe(false); expect(rep.p_message).toMatch(/1 AMANAH/);
    expect(env.mails.at(-1).b).toMatch(/1 AMANAH/);
  });

  it('I5: tab kelas dipangkas ke saiz sebenar', () => {
    runUntilDone('setupTemplates');
    const sh = tab(1, '1 AMANAH');
    expect(sh.getMaxColumns()).toBe(idCol);
    expect(sh.getMaxRows()).toBeLessThanOrEqual(55 + 2 + 45);
  });

  it('I6: ralat → pencetus sambungan dibuang; kunci sibuk → cuba semula dijadualkan', () => {
    runUntilDone('setupTemplates');
    env.g.TIME_BUDGET_MS = 0; run('nightlyBackup');          // tinggalkan pencetus sambungan
    env.g.rpc_ = () => { throw new Error('rangkaian'); };
    expect(() => run('nightlyBackup')).toThrow();
    expect(env.triggers.filter(t => t.kind === 'once' && t.fn === 'nightlyBackup')).toEqual([]);
    env.lockOk = false; run('nightlyBackup');
    expect(env.triggers.filter(t => t.kind === 'once' && t.fn === 'nightlyBackup').length).toBe(1);
  });
});
