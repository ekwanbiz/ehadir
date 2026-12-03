// Halaman admin: bingkai + menu admin mendatar (telefon) + kandungan.
import { html, icon } from '../../ui.js';
import { frame } from '../../shell.js';

const ITEMS = [
  ['admin-today', '#/admin', 'Hari ini'], ['admin-period', '#/admin/analisis', 'Analisis'], ['admin-attention', '#/admin/perhatian', 'Perhatian'],
  ['admin-students', '#/admin/murid', 'Murid & kelas'], ['admin-backfill', '#/admin/isi-lepas', 'Isi lepas'], ['admin-holidays', '#/admin/cuti', 'Cuti'],
  ['admin-log', '#/admin/log', 'Log'], ['admin-conflicts', '#/admin/konflik', 'Konflik'], ['admin-settings', '#/admin/tetapan', 'Tetapan'],
];

export function adminPage(root, key, title, { actions = '' } = {}) {
  const main = frame(root, key);
  main.innerHTML = html`
    <nav class="admin-tabs" aria-label="Menu admin">
      ${ITEMS.map(([k, h, l]) => html`<a href="${h}" aria-current="${k === key ? 'page' : 'false'}">${l}</a>`)}
    </nav>
    <div class="content">
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-end; gap:12px">
        <div><h1 style="font-size:28px; font-weight:800">${title}</h1><p class="muted" style="margin:4px 0 0">Paparan admin ${icon('lock', 14)}</p></div>
        <div style="display:flex; gap:8px; flex-wrap:wrap">${actions}</div>
      </div>
      <div data-body style="display:flex; flex-direction:column; gap:16px"></div>
    </div>`.s;
  return main.querySelector('[data-body]');
}
