import { describe, it, expect } from 'vitest';
import { todayMY, isSchoolDay, formatMY, formatShortMY, rangeFor } from '../web/js/dates.js';

describe('dates', () => {
  it('todayMY ikut waktu Malaysia', () => {
    expect(todayMY(new Date('2026-12-02T23:30:00Z'))).toBe('2026-12-03');
    expect(todayMY(new Date('2026-12-03T15:59:00Z'))).toBe('2026-12-03');
  });
  it('isSchoolDay', () => {
    expect(isSchoolDay('2026-12-05', new Set())).toBe(false);
    expect(isSchoolDay('2026-12-03', new Set())).toBe(true);
    expect(isSchoolDay('2026-12-03', new Set(['2026-12-03']))).toBe(false);
  });
  it('formatMY', () => {
    expect(formatMY('2026-12-03')).toBe('Khamis, 3 Disember 2026');
    expect(formatShortMY('2026-12-03')).toBe('Khamis, 3 Dis 2026');
  });
  it('rangeFor', () => {
    expect(rangeFor('hari', '2026-12-03')).toEqual({ from: '2026-12-03', to: '2026-12-03' });
    expect(rangeFor('minggu', '2026-12-03')).toEqual({ from: '2026-11-30', to: '2026-12-04' });
    expect(rangeFor('minggu', '2026-12-06')).toEqual({ from: '2026-11-30', to: '2026-12-04' });
    expect(rangeFor('bulan', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
});
