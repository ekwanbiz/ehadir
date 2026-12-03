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
beforeEach(() => {
  db = fixture(); calls = [];
  env = createGas({ today: '2026-12-03', rpc: (name, args) => { calls.push({ name, args }); if (name === 'sync_export') return db; if (name === 'sync_import') return { imported: args.p_rows.length, conflicts: 0, errors: [] }; return null; } });
  ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SYNC_SECRET'].forEach(k => env.props.set(k, 'x'));
  vm.createContext(env.g); vm.runInContext(SRC, env.g);
});
const tab = (form, name) => env.files.get(env.props.get('FILE_ID_F' + form)).getSheetByName(name);
const dc = iso => vm.runInContext(`dateColumns(2026).find(function(d){return d.iso==='${iso}'}).col`, env.g);
const idCol = 3 + 365;

describe('Apps Script (simulasi)', () => {
  it('setupTemplates mencipta F1–F5, tab kelas + RUMUSAN, lalu sandar', () => {
    run('setupTemplates');
    for (let f = 1; f <= 5; f++) expect(env.props.get('FILE_ID_F' + f)).toBeTruthy();
    const sh = tab(1, '1 AMANAH');
    expect(sh.get(4, 2)).toBe('ALI'); expect(sh.get(5, 2)).toBe('BAKAR');
    expect(sh.get(4, idCol)).toBe('sa'); expect(sh.get(1, idCol)).toBe(K1);
    expect(sh.get(4, dc('2026-12-01'))).toBe(true);
    expect(sh.get(5, dc('2026-12-01'))).toBe(false);
    expect(sh.get(4, dc('2026-12-03'))).toBe(false); // belum diambil
    expect(env.files.get(env.props.get('FILE_ID_F1')).getSheetByName('RUMUSAN KEHADIRAN')).toBeTruthy();
    expect(calls.some(c => c.name === 'sync_report' && c.args.p_ok === true)).toBe(true);
  });

  it('sandaran mengekalkan tanda guru pada hari app down, dan Hantar balik menghantarnya', () => {
    run('setupTemplates');
    const sh = tab(1, '1 AMANAH');
    sh.getRange(4, dc('2026-12-03')).setValue(true);  // ALI hadir 3 Dis (app down), BAKAR tidak
    run('nightlyBackup');
    expect(sh.get(4, dc('2026-12-03'))).toBe(true);
    run('sendBackToApp');
    const imp = calls.filter(c => c.name === 'sync_import').flatMap(c => c.args.p_rows);
    expect(imp).toEqual([{ class_id: K1, date: '2026-12-03', absent_ids: ['sb'] }]);
  });

  it('murid baharu ditambah di hujung tanpa mengubah susunan', () => {
    run('setupTemplates');
    db.students.push({ id: 'sd', name: 'AARON', class_id: K1, active: true });
    db.memberships.push({ student_id: 'sd', class_id: K1, valid_from: '2026-12-02', valid_to: null });
    run('nightlyBackup');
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
