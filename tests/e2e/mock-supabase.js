// Modul tiruan @supabase/supabase-js untuk ujian asap (tiada rangkaian).
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`; // ID mesti berbentuk UUID (router menolak yang lain)
const classes = []; for (let f = 1; f <= 5; f++) ['KAA','A','B','C'].forEach((s, i) => classes.push({ id: U(100 + f * 10 + i), name: `${f}${s}`, form: f, sort: i + 1 }));
const roster = ['ADAM HARRAZ BIN ZULKIFLI','AINA SOFEA BINTI RAHMAN','ARJUN A/L MURUGAN','CHEAH WEI LING','DANIA QISTINA BINTI AZHAR','LIM JUN HAO'].map((n, i) => ({ student_id: U(i), name: n, absent: false, reason: null, note: null }));
window.__calls = [];
const R = {
  get_branding: { logo_data_url: null, school_name: 'SMK Contoh' },
  class_overview: classes.map((c, i) => ({ class_id: c.id, name: c.name, form: c.form, total: 30, absent: i % 3, taken: i % 2 === 0, submitted_at: new Date().toISOString() })),
  list_holidays: [],
  class_roster: roster,
  submit_class_day: { status: 'saved', updated_at: new Date().toISOString() },
  stats_attendance: { school_days: 4, students: 2803, avg_present_pct: 88.2, avg_absent: 330, classes_taken: 40, classes_total: 90, bars: [{ label: 'T1', pct: 90.1 }, { label: 'T2', pct: 78.5 }] },
  stats_students: classes.filter(c => c.form === 1).map(c => ({ class_name: c.name, total: 30, l: 15, p: 15, melayu: 24, cina: 3, india: 2, lain: 1 })),
  admin_login: 'tok-1', admin_status_pin: globalThis.__pinDefault ?? false, admin_logout: null,
  admin_status: { last_backup_at: new Date(Date.now() - 3600e3).toISOString(), last_backup_ok: true, stale: false, conflicts: 1, sync_ready: true },
  admin_absent_list: [{ name: 'LIM JUN HAO', class_name: '1A', reason: 'Sakit', note: null }],
  admin_attention_list: [{ student_id: U(5), name: 'LIM JUN HAO', class_name: '1A', consecutive: 4, total: 11 }],
  admin_get_settings: { lock_days: 7, attention_consecutive: 3, attention_total: 10, alert_email: null, school_name: 'SMK Contoh' },
  admin_list_students: roster.map(r => ({ student_id: r.student_id, name: r.name, gender: 'L', race: 'Melayu', active: true })),
  admin_search_students: [], admin_student_history: [{ date: today, absent: true, reason: 'Sakit', note: null, class_name: '1A' }],
  admin_change_log: [{ at: new Date().toISOString(), action: 'mark', class_name: '1A', student_name: 'LIM JUN HAO', date: today, old: { absent: false }, new: { absent: true, reason: 'Sakit' }, source: 'app' }],
  admin_conflicts: [{ id: 1, class_name: '1A', date: today, student_name: 'ADAM', app_absent: false, sheet_absent: true }],
};
let session = JSON.parse(localStorage.getItem('mock-session') || 'null');
export function createClient() {
  return {
    auth: {
      async signInWithPassword({ email, password }) {
        if (password !== 'betul123') return { error: { message: 'Invalid login credentials' } };
        session = { user: { email } }; localStorage.setItem('mock-session', JSON.stringify(session)); return { data: { session }, error: null };
      },
      async signOut() { session = null; localStorage.removeItem('mock-session'); return {}; },
      async getSession() { return { data: { session } }; },
      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
    },
    // Seperti supabase-js sebenar: rpc() memulangkan "thenable" (ada .then sahaja, tiada .finally).
    rpc(name, args) { window.__calls.push([name, args]); const out = name in R ? { data: R[name], error: null } : { data: null, error: { message: 'tiada mock: ' + name } }; return { then: (ok, bad) => Promise.resolve(out).then(ok, bad) }; },
    from() { const q = { select: () => q, eq: () => q, order: () => q, then: (res) => res({ data: classes, error: null }) }; return q; },
  };
}
