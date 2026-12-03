// Bingkai app: menu sisi (komputer) + menu bawah (telefon).
import { html, icon, logo } from './ui.js';
import { cachedBranding, adminToken } from './api.js';

const MAIN = [
  { key: 'home', href: '#/', label: 'Kehadiran', icon: 'list' },
  { key: 'analisis', href: '#/analisis/kehadiran', label: 'Analisis', icon: 'chart' },
  { key: 'admin', href: '#/admin', label: 'Admin', icon: 'lock' },
];
const ADMIN = [
  { key: 'admin-today', href: '#/admin', label: 'Hari ini', icon: 'list' },
  { key: 'admin-period', href: '#/admin/analisis', label: 'Analisis kehadiran', icon: 'chart' },
  { key: 'admin-attention', href: '#/admin/perhatian', label: 'Perlu perhatian', icon: 'alert' },
  { key: 'admin-students', href: '#/admin/murid', label: 'Urus murid & kelas', icon: 'users' },
  { key: 'admin-backfill', href: '#/admin/isi-lepas', label: 'Isi tarikh lepas', icon: 'edit' },
  { key: 'admin-holidays', href: '#/admin/cuti', label: 'Hari cuti', icon: 'cal' },
  { key: 'admin-log', href: '#/admin/log', label: 'Log perubahan', icon: 'clock' },
  { key: 'admin-conflicts', href: '#/admin/konflik', label: 'Konflik Sheet', icon: 'swap' },
  { key: 'admin-settings', href: '#/admin/tetapan', label: 'Tetapan', icon: 'cog' },
];

// Pulangkan elemen <main> untuk diisi oleh paparan.
export function frame(root, active) {
  const b = cachedBranding();
  const isAdmin = active.startsWith('admin');
  const top = active.startsWith('admin') ? 'admin' : active;
  const link = (it, on) => html`<a href="${it.href}" aria-current="${on ? 'page' : 'false'}">${icon(it.icon, 20)}<span>${it.label}</span></a>`;
  root.innerHTML = html`
  <div class="shell">
    <aside class="side">
      <div class="brand">${logo(b, 'logo')}<div><div class="brand-name">E-hadir</div>${b.school_name ? html`<div class="brand-sub">${b.school_name}</div>` : ''}</div></div>
      <nav aria-label="Menu utama">
        ${MAIN.map(it => link(it, it.key === top && !(isAdmin && adminToken())))}
        ${isAdmin && adminToken() ? html`<div class="side-label">Admin</div>${ADMIN.map(it => link(it, it.key === active))}` : ''}
      </nav>
      <div style="margin-top:auto"><a href="#/keluar" style="display:flex; align-items:center; gap:10px; color:var(--sub); text-decoration:none; min-height:44px; padding:0 14px">${icon('out', 20)}Log keluar</a></div>
    </aside>
    <div class="view"><main id="main" tabindex="-1"></main></div>
    <nav class="bottom-nav" aria-label="Menu utama">${MAIN.map(it => link(it, it.key === top))}</nav>
  </div>`.s;
  return root.querySelector('#main');
}
