// Tarikh ikut waktu Malaysia. Semua tarikh dalam app ialah rentetan 'YYYY-MM-DD'.
const TZ = 'Asia/Kuala_Lumpur';
const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

export function todayMY(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const parse = iso => new Date(iso + 'T00:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const dayOfWeek = s => parse(s).getUTCDay();

export function isSchoolDay(s, holidays = new Set()) {
  const w = dayOfWeek(s);
  return w !== 0 && w !== 6 && !holidays.has(s);
}

export function formatMY(s) {
  const d = parse(s);
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatShortMY(s) {
  const d = parse(s);
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN_PENDEK[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatRange(from, to) {
  if (from === to) return formatMY(from);
  const a = parse(from), b = parse(to);
  const left = a.getUTCFullYear() === b.getUTCFullYear()
    ? `${a.getUTCDate()} ${BULAN_PENDEK[a.getUTCMonth()]}`
    : `${a.getUTCDate()} ${BULAN_PENDEK[a.getUTCMonth()]} ${a.getUTCFullYear()}`;
  return `${left} – ${b.getUTCDate()} ${BULAN_PENDEK[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
}

export const monthLabel = s => { const d = parse(s); return `${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export function formatTime(ts) {
  return new Intl.DateTimeFormat('ms-MY', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(ts))
    .replace('PG', 'pagi').replace('PTG', 'ptg');
}

export function rangeFor(kind, s) {
  if (kind === 'hari') return { from: s, to: s };
  if (kind === 'minggu') {
    const w = dayOfWeek(s);
    const monday = addDays(s, w === 0 ? -6 : 1 - w);
    return { from: monday, to: addDays(monday, 4) };
  }
  if (kind === 'bulan') {
    const d = parse(s);
    const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
    return { from: iso(first), to: iso(last) };
  }
  throw new Error('jenis tempoh tidak dikenali: ' + kind);
}

// n hari sekolah terakhir (termasuk hari ini jika hari sekolah), terbaharu dahulu.
export function recentSchoolDays(today, holidays = new Set(), n = 7) {
  const out = [];
  for (let d = today; out.length < n; d = addDays(d, -1)) if (isSchoolDay(d, holidays)) out.push(d);
  return out;
}
