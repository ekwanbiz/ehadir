import { html } from '../../ui.js';
import { rpc, adminToken } from '../../api.js';
import { formatShortMY } from '../../dates.js';
import { adminPage } from './_page.js';

export async function render(root, { id }) {
  const body = adminPage(root, 'admin-students', 'Rekod murid');
  body.innerHTML = '<div class="spinner">Memuatkan…</div>';
  const rows = await rpc('admin_student_history', { p_token: adminToken(), p_student: id });
  const abs = rows.filter(r => r.absent);
  const pctv = rows.length ? (100 * (rows.length - abs.length) / rows.length).toFixed(1) : '—';
  body.innerHTML = html`
    <a href="#/admin/murid" class="btn" style="align-self:flex-start">← Senarai murid</a>
    <div class="kpis">
      <div class="kpi"><span class="muted">Hari direkod</span><span class="v">${rows.length}</span></div>
      <div class="kpi"><span class="muted">Hadir</span><span class="v" style="color:var(--ok)">${pctv}%</span></div>
      <div class="kpi"><span class="muted">Tidak hadir</span><span class="v" style="color:var(--abs)">${abs.length}</span></div>
    </div>
    <section class="card"><h2 class="h2">Hari tidak hadir (tahun ini)</h2>
      ${abs.length ? html`<div class="table-wrap"><table class="t"><thead><tr><th scope="col">Tarikh</th><th scope="col">Kelas</th><th scope="col">Sebab</th></tr></thead>
        <tbody>${abs.map(r => html`<tr><td style="text-align:left">${formatShortMY(r.date)}</td><td>${r.class_name}</td><td>${r.reason ?? 'Belum diisi'}</td></tr>`)}</tbody></table></div>`
        : html`<p class="muted">Tiada.</p>`}
    </section>`.s;
}
