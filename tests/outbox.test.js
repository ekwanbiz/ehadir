import { describe, it, expect, vi } from 'vitest';
import { createOutbox } from '../web/js/outbox.js';

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const item = (cls, date, abs = []) => ({ class_id: cls, date, absences: abs, marked_at: new Date().toISOString(), source: 'offline' });

describe('outbox', () => {
  it('item baharu untuk kelas/tarikh sama menggantikan yang lama', () => {
    const ob = createOutbox(mem(), vi.fn());
    ob.enqueue(item('c1', '2026-12-03', [{ student_id: 'a' }]));
    ob.enqueue(item('c1', '2026-12-03', [{ student_id: 'b' }]));
    expect(ob.pending()).toHaveLength(1);
    expect(ob.pending()[0].absences[0].student_id).toBe('b');
  });
  it('ralat rangkaian: item kekal', async () => {
    const ob = createOutbox(mem(), vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    ob.enqueue(item('c1', '2026-12-03'));
    expect(await ob.flush()).toEqual({ sent: 0, stale: 0, rejected: 0, failed: 1, results: [] });
    expect(ob.pending()).toHaveLength(1);
  });
  it('berjaya: baris gilir kosong', async () => {
    const ob = createOutbox(mem(), vi.fn().mockResolvedValue({ status: 'saved' }));
    ob.enqueue(item('c1', '2026-12-03'));
    const r = await ob.flush();
    expect(r.sent).toBe(1);
    expect(ob.pending()).toHaveLength(0);
  });
  it('stale: item dibuang dan dikira', async () => {
    const ob = createOutbox(mem(), vi.fn().mockResolvedValue({ status: 'stale', updated_at: 'x' }));
    ob.enqueue(item('c1', '2026-12-03'));
    const r = await ob.flush();
    expect(r.stale).toBe(1);
    expect(ob.pending()).toHaveLength(0);
  });
  it('flush serentak tidak menghantar dua kali', async () => {
    let resolve; const send = vi.fn(() => new Promise(r => { resolve = r; }));
    const ob = createOutbox(mem(), send);
    ob.enqueue(item('c1', '2026-12-03'));
    const a = ob.flush(); const b = ob.flush();
    resolve({ status: 'saved' });
    await Promise.all([a, b]);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('item yang diganti semasa dihantar tidak hilang (dihantar dalam flush yang sama)', async () => {
    let first = true, resolveFirst;
    const send = vi.fn(() => first ? (first = false, new Promise(r => { resolveFirst = r; })) : Promise.resolve({ status: 'saved' }));
    const ob = createOutbox(mem(), send);
    ob.enqueue(item('c1', '2026-12-03', [{ student_id: 'a' }]));
    const p = ob.flush();
    ob.enqueue(item('c1', '2026-12-03', [{ student_id: 'b' }]));
    resolveFirst({ status: 'saved' }); await p;
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].absences[0].student_id).toBe('b');
    expect(ob.pending()).toHaveLength(0);
  });
});
