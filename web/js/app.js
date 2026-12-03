// Titik mula E-hadir.
import { sb, session, signOut, rpc, loadBranding, adminToken, setAdminToken } from './api.js';
import { route, match, go } from './router.js';
import { createOutbox } from './outbox.js';
import { toast, esc } from './ui.js';

const root = document.getElementById('app');

export const outbox = createOutbox(localStorage, it =>
  rpc('submit_class_day', { p_class: it.class_id, p_date: it.date, p_absences: it.absences, p_marked_at: it.marked_at, p_source: it.source, p_token: it.token ?? null }));

export async function flushOutbox() {
  if (!outbox.pending().length || !navigator.onLine) return;
  const r = await outbox.flush();
  if (r.sent || r.stale || r.rejected) window.dispatchEvent(new CustomEvent('outbox-flushed', { detail: r }));
  if (r.stale) toast('Satu kelas telah dikemas kini oleh guru lain. Semak semula.', 4000);
  if (r.rejected) toast(`${r.rejected} rekod tidak diterima (dikunci/cuti). Lihat senarai di halaman utama.`, 6000);
}

route('/', () => import('./views/home.js'));
route('/kelas/:id', () => import('./views/mark.js'));
route('/kelas/:id/:date', () => import('./views/mark.js'));
route('/siap/:id', () => import('./views/done.js'));
route('/analisis/kehadiran', () => import('./views/analisis-kehadiran.js'));
route('/analisis/murid', () => import('./views/analisis-murid.js'));
route('/admin', () => import('./views/admin/today.js'));
route('/admin/analisis', () => import('./views/admin/period.js'));
route('/admin/perhatian', () => import('./views/admin/attention.js'));
route('/admin/murid', () => import('./views/admin/students.js'));
route('/admin/murid/:id', () => import('./views/admin/student.js'));
route('/admin/isi-lepas', () => import('./views/admin/backfill.js'));
route('/admin/isi-lepas/:id/:date', () => import('./views/mark.js'));
route('/admin/cuti', () => import('./views/admin/holidays.js'));
route('/admin/log', () => import('./views/admin/log.js'));
route('/admin/konflik', () => import('./views/admin/conflicts.js'));
route('/admin/tetapan', () => import('./views/admin/settings.js'));

let loggedIn = false;
async function render() {
  const hash = location.hash || '#/';
  if (hash === '#/keluar') {
    if (adminToken()) { try { await rpc('admin_logout', { p_token: adminToken() }); } catch {} }
    setAdminToken(null); await signOut(); loggedIn = false; location.hash = '#/'; return;
  }
  if (!loggedIn) {
    const s = await session();
    if (!s) {
      const m = await import('./views/login.js');
      m.render(root, { onDone: async () => { loggedIn = true; await loadBranding(); render(); } });
      return;
    }
    loggedIn = true; loadBranding();
  }
  const m = match(hash);
  if (!m) { go('/'); return; }
  // Laluan admin memerlukan PIN.
  if (m.path.startsWith('/admin') && !adminToken()) {
    const gate = await import('./views/admin/gate.js');
    gate.render(root, { onDone: render });
    return;
  }
  // PIN lalai: pelayan menyekat semua fungsi admin sehingga PIN ditukar.
  if (m.path.startsWith('/admin') && m.path !== '/admin/tetapan' && sessionStorage.getItem('ehadir_force_pin')) { go('/admin/tetapan'); return; }
  try {
    const view = await m.load();
    await view.render(root, m.params);
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="center-page"><div class="login-card"><p class="error" role="alert">${esc((e && e.message) || 'Ralat tidak dijangka.')}</p><a class="btn primary" href="#/">Kembali</a></div></div>`;
  }
  root.querySelector('#main')?.focus({ preventScroll: true });
}

window.addEventListener('hashchange', render);
window.addEventListener('online', flushOutbox);
setInterval(flushOutbox, 60000);
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { loggedIn = false; } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render().then(flushOutbox);
