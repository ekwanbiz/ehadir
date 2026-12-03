import { html } from '../../ui.js';
import { rpc, adminToken } from '../../api.js';
import { adminPage } from './_page.js';

export async function render(root) {
  const body = adminPage(root, 'admin-attention', 'Murid perlu perhatian');
  body.innerHTML = '<div class="spinner">Mengira…</div>';
  const [rows, set] = await Promise.all([rpc('admin_attention_list', { p_token: adminToken() }), rpc('admin_get_settings', { p_token: adminToken() })]);
  body.innerHTML = html`
    <p class="muted" style="margin:0">Murid yang tidak hadir <b>${set.attention_consecutive}</b> hari sekolah berturut-turut, atau jumlah <b>${set.attention_total}</b> hari tahun ini — hanya sebab "Tanpa sebab" atau "Belum diisi". Ubah had di Tetapan.</p>
    <section class="card">
      ${rows.length ? html`<div class="table-wrap"><table class="t"><thead><tr><th scope="col">Nama</th><th scope="col">Kelas</th><th scope="col">Berturut-turut</th><th scope="col">Jumlah tahun ini</th></tr></thead>
        <tbody>${rows.map(r => html`<tr><td style="text-align:left"><a href="#/admin/murid/${r.student_id}">${r.name}</a></td><td>${r.class_name}</td>
          <td style="${r.consecutive >= set.attention_consecutive ? 'color:var(--abs); font-weight:800' : ''}">${r.consecutive}</td>
          <td style="${r.total >= set.attention_total ? 'color:var(--abs); font-weight:800' : ''}">${r.total}</td></tr>`)}</tbody></table></div>`
        : html`<p class="muted">Tiada murid dalam senarai. ✓</p>`}
    </section>`.s;
}
