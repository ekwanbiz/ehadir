// Baris gilir luar talian: kehadiran disimpan dalam telefon dan dihantar bila ada internet.
const KEY = 'ehadir_outbox';
const FAILED = 'ehadir_outbox_failed';
const keyOf = it => `${it.class_id}|${it.date}`;

export function createOutbox(storage, sendFn) {
  const read = () => { try { return JSON.parse(storage.getItem(KEY)) || []; } catch { return []; } };
  const write = list => storage.setItem(KEY, JSON.stringify(list));
  const readFailed = () => { try { return JSON.parse(storage.getItem(FAILED)) || []; } catch { return []; } };
  let running = null;

  function enqueue(item) {
    const list = read().filter(x => keyOf(x) !== keyOf(item));
    list.push({ ...item, _v: Date.now() + Math.random() });
    write(list);
  }

  async function run() {
    const res = { sent: 0, stale: 0, rejected: 0, failed: 0, results: [] };
    const tried = new Set();
    // Ulang sehingga tiada item baharu: item yang ditambah semasa menghantar turut dihantar.
    for (let next; (next = read().find(x => !tried.has(x._v)));) {
      const it = next; tried.add(it._v);
      try {
        const r = await sendFn(it);
        // Buang hanya versi yang dihantar; versi lebih baharu (diganti semasa menghantar) kekal.
        write(read().filter(x => !(keyOf(x) === keyOf(it) && x._v === it._v)));
        if (r?.status === 'saved') res.sent++;
        else if (r?.status === 'stale') res.stale++;
        else {
          // Ditolak pelayan (dikunci, cuti, masa depan): jangan hilang senyap — simpan untuk dipaparkan.
          res.rejected++;
          storage.setItem(FAILED, JSON.stringify([...readFailed(), { class_id: it.class_id, date: it.date, status: r?.status ?? 'unknown', at: new Date().toISOString() }]));
        }
        res.results.push({ class_id: it.class_id, date: it.date, ...r });
      } catch {
        res.failed++;
      }
    }
    return res;
  }

  function flush() {
    if (!running) running = run().finally(() => { running = null; });
    return running;
  }

  return { enqueue, flush, pending: read, failed: readFailed, clearFailed: () => storage.setItem(FAILED, '[]') };
}
