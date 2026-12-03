// Baris gilir luar talian: kehadiran disimpan dalam telefon dan dihantar bila ada internet.
const KEY = 'ehadir_outbox';
const keyOf = it => `${it.class_id}|${it.date}`;

export function createOutbox(storage, sendFn) {
  const read = () => { try { return JSON.parse(storage.getItem(KEY)) || []; } catch { return []; } };
  const write = list => storage.setItem(KEY, JSON.stringify(list));
  let running = null;

  function enqueue(item) {
    const list = read().filter(x => keyOf(x) !== keyOf(item));
    list.push({ ...item, _v: Date.now() + Math.random() });
    write(list);
  }

  async function run() {
    const res = { sent: 0, stale: 0, failed: 0, results: [] };
    for (const it of read()) {
      try {
        const r = await sendFn(it);
        // Buang hanya versi yang dihantar; versi lebih baharu (diganti semasa menghantar) kekal.
        write(read().filter(x => !(keyOf(x) === keyOf(it) && x._v === it._v)));
        if (r?.status === 'stale') res.stale++; else res.sent++;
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

  return { enqueue, flush, pending: read };
}
