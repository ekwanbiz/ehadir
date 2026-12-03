import { html, toast } from '../../ui.js';
import { rpc, adminToken } from '../../api.js';
import { formatShortMY } from '../../dates.js';
import { adminPage } from './_page.js';

export async function render(root) {
  const body = adminPage(root, 'admin-conflicts', 'Konflik Google Sheet');
  const load = async () => {
    const rows = await rpc('admin_conflicts', { p_token: adminToken() });
    body.innerHTML = html`
      <p class="muted" style="margin:0">Muncul apabila data yang dibawa balik dari Google Sheet berbeza dengan data dalam app. Pilih yang betul untuk setiap murid.</p>
      <section class="card">${rows.length ? html`<div class="table-wrap"><table class="t">
        <thead><tr><th scope="col">Tarikh</th><th scope="col">Kelas</th><th scope="col">Murid</th><th scope="col">Dalam app</th><th scope="col">Dalam Sheet</th><th scope="col"><span class="sr-only">Pilih</span></th></tr></thead>
        <tbody>${rows.map(r => html`<tr><td style="text-align:left">${formatShortMY(r.date)}</td><td>${r.class_name}</td><td>${r.student_name}</td>
          <td>${r.app_absent ? 'Tidak hadir' : 'Hadir'}</td><td>${r.sheet_absent ? 'Tidak hadir' : 'Hadir'}</td>
          <td style="white-space:nowrap"><button class="btn" data-id="${r.id}" data-sheet="0" style="min-height:36px">Guna app</button> <button class="btn primary" data-id="${r.id}" data-sheet="1" style="min-height:36px">Guna Sheet</button></td></tr>`)}</tbody></table></div>`
        : html`<p class="muted">Tiada konflik. ✓</p>`}</section>`.s;
    body.querySelectorAll('[data-id]').forEach(b => b.onclick = async () => {
      await rpc('admin_resolve_conflict', { p_token: adminToken(), p_id: Number(b.dataset.id), p_use_sheet: b.dataset.sheet === '1' });
      toast('Konflik diselesaikan.'); load();
    });
  };
  await load();
}
