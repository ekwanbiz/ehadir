import { describe, it, expect, vi } from 'vitest';
import { route, match } from '../web/js/router.js';
import { createOutbox } from '../web/js/outbox.js';
import { withTimeout, shouldClearAdmin } from '../web/js/net.js';
import { recentSchoolDays } from '../web/js/dates.js';

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const item = (cls, date) => ({ class_id: cls, date, absences: [], marked_at: new Date().toISOString(), source: 'offline' });
const U = '0b7a2a4e-1c3d-4e5f-8a9b-0c1d2e3f4a5b';

describe('C1: parameter laluan disahkan', () => {
  route('/kelas/:id', () => 'mark');
  route('/kelas/:id/:date', () => 'mark');
  it('UUID sah diterima', () => expect(match('#/kelas/' + U)?.params.id).toBe(U));
  it('muatan HTML ditolak', () => expect(match('#/kelas/%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E')).toBe(null));
  it('tarikh mesti yyyy-mm-dd', () => {
    expect(match(`#/kelas/${U}/2026-12-02`)?.params.date).toBe('2026-12-02');
    expect(match(`#/kelas/${U}/%3Cb%3E`)).toBe(null);
  });
});

describe('I1/I3: outbox', () => {
  it('status ditolak (locked/holiday/future) disimpan dalam senarai gagal dan dilaporkan', async () => {
    const ob = createOutbox(mem(), vi.fn().mockResolvedValue({ status: 'locked' }));
    ob.enqueue(item('c1', '2026-11-01'));
    const r = await ob.flush();
    expect(r.rejected).toBe(1); expect(r.sent).toBe(0);
    expect(ob.pending()).toHaveLength(0);
    expect(ob.failed()).toEqual([expect.objectContaining({ class_id: 'c1', date: '2026-11-01', status: 'locked' })]);
    ob.clearFailed(); expect(ob.failed()).toEqual([]);
  });
  it('item yang ditambah semasa menghantar turut dihantar dalam flush yang sama', async () => {
    let ob;
    const send = vi.fn().mockImplementation(async it => { if (it.class_id === 'c1') ob.enqueue(item('c2', '2026-12-03')); return { status: 'saved' }; });
    ob = createOutbox(mem(), send);
    ob.enqueue(item('c1', '2026-12-03'));
    const r = await ob.flush();
    expect(r.sent).toBe(2); expect(ob.pending()).toHaveLength(0);
  });
});

describe('I3: had masa rangkaian', () => {
  it('janji yang tergantung ditolak selepas had', async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise(() => {}), 8000);
    vi.advanceTimersByTime(8001);
    await expect(p).rejects.toThrow(/Tiada sambungan/);
    vi.useRealTimers();
  });
  it('janji pantas tidak terjejas', async () => expect(await withTimeout(Promise.resolve(5), 8000)).toBe(5));
});

describe('I2: token admin hanya dibuang jika token yang sama', () => {
  it('ralat dari token lama dalam baris gilir tidak membuang token semasa', () =>
    expect(shouldClearAdmin('token admin tidak sah', 'lama', 'baharu')).toBe(false));
  it('ralat dari token semasa membuangnya', () =>
    expect(shouldClearAdmin('token admin tidak sah', 'baharu', 'baharu')).toBe(true));
  it('ralat lain tidak membuang', () => expect(shouldClearAdmin('lain', 'baharu', 'baharu')).toBe(false));
});

describe('I6: guru boleh pilih 7 hari sekolah terakhir', () => {
  it('langkau hujung minggu dan cuti, hari ini dahulu', () =>
    expect(recentSchoolDays('2026-12-03', new Set(['2026-12-01']), 4)).toEqual(['2026-12-03', '2026-12-02', '2026-11-30', '2026-11-27']));
});

describe('withTimeout dengan "thenable" (sb.rpc bukan Promise sebenar)', () => {
  it('menerima objek yang hanya ada .then', async () => {
    const thenable = { then: (res) => res(7) };
    expect(await withTimeout(thenable, 8000)).toBe(7);
  });
});
