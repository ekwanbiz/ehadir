import { describe, it, expect } from 'vitest';
import { generateDummy } from '../supabase/seed/generate-dummy.mjs';

const REASONS = ['Sakit', 'Masalah pengangkutan', 'Urusan keluarga', 'Tanpa sebab', 'Lain-lain'];
const data = generateDummy();

describe('generateDummy', () => {
  it('membina 90 kelas, 18 setiap tingkatan', () => {
    expect(data.classes).toHaveLength(90);
    const names = data.classes.filter(c => c.form === 2).map(c => c.name);
    expect(names).toEqual(['2KAA','2A','2B','2C','2D','2E','2F','2G','2H','2I','2J','2K','2L','2M','2N','2OP','2P','2R']);
  });
  it('27–35 murid setiap kelas', () => {
    for (const c of data.classes) {
      const n = data.students.filter(s => s.class_id === c.id).length;
      expect(n).toBeGreaterThanOrEqual(27); expect(n).toBeLessThanOrEqual(35);
    }
    expect(data.students.length).toBeGreaterThanOrEqual(2430);
    expect(data.students.length).toBeLessThanOrEqual(3150);
  });
  it('nama penuh, jantina dan kaum sah dengan nisbah realistik', () => {
    const by = r => data.students.filter(s => s.race === r).length / data.students.length;
    expect(by('Melayu')).toBeGreaterThan(0.75); expect(by('Melayu')).toBeLessThan(0.82);
    expect(by('Cina')).toBeGreaterThan(0.10); expect(by('Cina')).toBeLessThan(0.14);
    expect(by('India')).toBeGreaterThan(0.05); expect(by('India')).toBeLessThan(0.09);
    expect(by('Lain-lain')).toBeGreaterThan(0.01); expect(by('Lain-lain')).toBeLessThan(0.04);
    for (const s of data.students) {
      expect(['L', 'P']).toContain(s.gender);
      if (s.race === 'Melayu') expect(s.name).toMatch(s.gender === 'L' ? / BIN / : / BINTI /);
      if (s.race === 'India') expect(s.name).toMatch(s.gender === 'L' ? / A\/L / : / A\/P /);
      expect(s.name.split(' ').length).toBeGreaterThanOrEqual(2);
    }
  });
  it('kehadiran hanya hari bekerja, purata 85–92%, sebab sah', () => {
    for (const d of data.classDays) expect([0, 6]).not.toContain(new Date(d.date + 'T00:00:00Z').getUTCDay());
    const members = {}; for (const s of data.students) members[s.class_id] = (members[s.class_id] || 0) + 1;
    const total = data.classDays.reduce((t, d) => t + members[d.class_id], 0);
    const pct = 1 - data.absences.length / total;
    expect(pct).toBeGreaterThan(0.85); expect(pct).toBeLessThan(0.92);
    for (const a of data.absences) { expect(a.reason === null || REASONS.includes(a.reason)).toBe(true); expect(a.note ?? null).toBe(null); }
  });
  it('deterministik untuk seed yang sama', () => {
    expect(JSON.stringify(generateDummy())).toBe(JSON.stringify(data));
  });
  it('ada sekurang-kurangnya satu kelas dengan nama murid berulang', () => {
    const dup = data.classes.some(c => {
      const ns = data.students.filter(s => s.class_id === c.id).map(s => s.name);
      return new Set(ns).size < ns.length;
    });
    expect(dup).toBe(true);
  });
});
