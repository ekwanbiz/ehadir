// Penjana data dummy E-hadir (deterministik). Semua baris ditanda is_dummy = true.
// Guna: node supabase/seed/generate-dummy.mjs > supabase/seed/dummy.sql
import { pathToFileURL } from 'node:url';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SUFFIX = ['KAA', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'OP', 'P', 'R'];
const MALAY_M = ['MUHAMMAD ADAM', 'AHMAD HAZIQ', 'AMIRUL HAKIM', 'MUHAMMAD AQIL', 'IRFAN DANISH', 'HARIS IMAN', 'MUHAMMAD FAREEZ', 'AIMAN HAKIMI', 'DANIAL HAIKAL', 'NAUFAL ZAHIN', 'MUHAMMAD ARIF', 'AFIQ IRFAN', 'HAZIQ ZIKRI', 'AMMAR ZUHAIR', 'RAYYAN ISKANDAR', 'ADIB AFIF', 'MUHAMMAD HAFIZ', 'FIKRI AQASHAH', 'NAJMI DANIAL', 'ZHAFRAN ARIF'];
const MALAY_F = ['NUR AISYAH', 'AINA SOFEA', 'DANIA QISTINA', 'NUR ALYA', 'HANIS MAISARAH', 'SITI NUR IMAN', 'ALYA BATRISYIA', 'NUR QAISARA', 'IRDINA SOFIA', 'AFRINA HUMAIRA', 'NURUL IZZAH', 'AQILAH NAJWA', 'PUTERI DAMIA', 'NUR FARAHIN', 'ARISSA ZULAIKHA', 'SYAZA ADRIANA', 'NUR HANNAH', 'AIN NADHIRAH', 'ZARA ALEESYA', 'NUR SAFIYYAH'];
const MALAY_FATHER = ['ZULKIFLI', 'RAHMAN', 'AZHAR', 'ISMAIL', 'ROSLI', 'FAUZI', 'JAMAL', 'SAIFUL', 'HASHIM', 'KAMARUDDIN', 'MOHD NOR', 'ABDULLAH', 'OTHMAN', 'SALLEH', 'YUSOF', 'IBRAHIM', 'RAZAK', 'HAMZAH', 'ZAINAL', 'MUSTAFA'];
const CHINESE_SURNAME = ['TAN', 'LIM', 'LEE', 'WONG', 'CHONG', 'NG', 'CHEAH', 'ONG', 'TEH', 'GOH', 'LOW', 'YAP', 'CHAN', 'KOH', 'LAU'];
const CHINESE_GIVEN_M = ['WEI JIE', 'JUN HAO', 'ZHI HAO', 'KAI XIANG', 'YI HENG', 'JIA WEI', 'CHEN YU', 'HAO RAN', 'YU XUAN', 'ZI HONG'];
const CHINESE_GIVEN_F = ['WEI LING', 'XIN YI', 'JIA XIN', 'HUI MIN', 'YU TING', 'SHU QI', 'XUE ER', 'ZI YING', 'MEI QI', 'JING WEN'];
const INDIAN_M = ['ARJUN', 'KAVIN', 'SHARVIN', 'DHARSHAN', 'PRAVIN', 'THINESH', 'RISHI', 'KISHEN', 'SANJAY', 'HARISH'];
const INDIAN_F = ['KAVITHA', 'DIVYA', 'SHALINI', 'PRIYA', 'THARSHINI', 'NIVETHA', 'KIRTHANA', 'YAMINI', 'SARANYA', 'HARINI'];
const INDIAN_FATHER = ['MURUGAN', 'SELVAM', 'RAJU', 'KUMAR', 'SUBRAMANIAM', 'RAMASAMY', 'GOVINDASAMY', 'KRISHNAN', 'MUNIANDY', 'PERUMAL'];
const OTHER_M = ['JUSTIN ANAK JIMBAU', 'DANIEL ANAK JOHN', 'BRYAN MOJUNTIN', 'AARON GANAU', 'MICHAEL ANAK LANGAT'];
const OTHER_F = ['GRACE ANAK UNDING', 'FELICIA JOSEPH', 'SHERYL ANAK MAWAN', 'CLARISSA GIMBANG', 'VANESSA ANAK BALANG'];
const REASONS = [['Sakit', 0.45], ['Masalah pengangkutan', 0.12], ['Urusan keluarga', 0.13], ['Tanpa sebab', 0.12], ['Lain-lain', 0.08], [null, 0.10]];

function uuid(rand) {
  const h = [...Array(32)].map(() => Math.floor(rand() * 16).toString(16)).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function generateDummy({ seed = 2026, from = '2026-01-12', to = '2026-12-03' } = {}) {
  const rand = mulberry32(seed);
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const pickW = list => { let r = rand(), acc = 0; for (const [v, w] of list) { acc += w; if (r < acc) return v; } return list[list.length - 1][0]; };

  const classes = [];
  for (let form = 1; form <= 5; form++) {
    SUFFIX.forEach((s, i) => classes.push({ id: uuid(rand), form, name: `${form}${s}`, sort: i + 1 }));
  }

  const makeName = (race, gender) => {
    if (race === 'Melayu') return `${pick(gender === 'L' ? MALAY_M : MALAY_F)} ${gender === 'L' ? 'BIN' : 'BINTI'} ${pick(MALAY_FATHER)}`;
    if (race === 'Cina') return `${pick(CHINESE_SURNAME)} ${pick(gender === 'L' ? CHINESE_GIVEN_M : CHINESE_GIVEN_F)}`;
    if (race === 'India') return `${pick(gender === 'L' ? INDIAN_M : INDIAN_F)} ${gender === 'L' ? 'A/L' : 'A/P'} ${pick(INDIAN_FATHER)}`;
    return pick(gender === 'L' ? OTHER_M : OTHER_F);
  };

  const students = [];
  for (const c of classes) {
    const n = 27 + Math.floor(rand() * 9);
    for (let i = 0; i < n; i++) {
      const gender = rand() < 0.5 ? 'L' : 'P';
      const race = pickW([['Melayu', 0.785], ['Cina', 0.12], ['India', 0.07], ['Lain-lain', 0.025]]);
      students.push({ id: uuid(rand), name: makeName(race, gender), class_id: c.id, gender, race, risk: rand() < 0.08 ? 0.25 : 0.08 });
    }
  }
  // Pastikan sekurang-kurangnya satu nama berulang dalam satu kelas (untuk ujian pemetaan Sheet).
  const first = students.filter(s => s.class_id === classes[0].id);
  first[1].name = first[0].name; first[1].gender = first[0].gender; first[1].race = first[0].race;

  const classDays = [], absences = [];
  const end = new Date(to + 'T00:00:00Z');
  for (let d = new Date(from + 'T00:00:00Z'); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const iso = d.toISOString().slice(0, 10);
    for (const c of classes) {
      classDays.push({ class_id: c.id, date: iso });
    }
    for (const s of students) {
      if (rand() < s.risk) absences.push({ student_id: s.id, date: iso, class_id: s.class_id, reason: pickW(REASONS), note: null });
    }
  }
  for (const s of students) delete s.risk;
  return { classes, students, classDays, absences };
}

const q = v => (v === null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);

export function toSql(data) {
  const out = ['-- Data dummy E-hadir (dijana). Padam melalui Admin → Tetapan → "Padam semua data dummy".', 'begin;'];
  const chunk = (rows, n = 500) => { const r = []; for (let i = 0; i < rows.length; i += n) r.push(rows.slice(i, i + n)); return r; };
  for (const part of chunk(data.classes))
    out.push(`insert into classes(id, form, name, sort, is_dummy) values\n${part.map(c => `(${q(c.id)},${c.form},${q(c.name)},${c.sort},true)`).join(',\n')};`);
  for (const part of chunk(data.students))
    out.push(`insert into students(id, name, class_id, gender, race, is_dummy) values\n${part.map(s => `(${q(s.id)},${q(s.name)},${q(s.class_id)},${q(s.gender)},${q(s.race)},true)`).join(',\n')};`);
  for (const part of chunk(data.classDays, 2000))
    out.push(`insert into class_days(class_id, date, source) values\n${part.map(d => `(${q(d.class_id)},${q(d.date)},'app')`).join(',\n')};`);
  for (const part of chunk(data.absences, 2000))
    out.push(`insert into absences(student_id, date, class_id, reason) values\n${part.map(a => `(${q(a.student_id)},${q(a.date)},${q(a.class_id)},${q(a.reason)})`).join(',\n')};`);
  out.push('commit;');
  return out.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.stdout.write(toSql(generateDummy()) + '\n');
}
