import { html, icon, pct } from '../../ui.js';
import { rpc, adminToken } from '../../api.js';
import { todayMY, formatMY, formatTime } from '../../dates.js';
import { adminPage } from './_page.js';

export function statusBox(st) {
  if (!st) return '';
  const bad = st.stale || st.last_backup_ok === false;
  return html`<div class="banner ${bad ? 'bad' : 'info'}" role="status" style="display:flex; gap:10px; align-items:center; flex-wrap:wrap">
    ${icon(bad ? 'alert' : 'check', 18, 2.4)}
    <span>${!st.sync_ready ? 'Backup Google Sheet belum disambung (Tetapan → Backup).'
      : st.last_backup_at ? html`Backup terakhir: ${formatMY(st.last_backup_at.slice(0, 10))}, ${formatTime(st.last_backup_at)} ${st.last_backup_ok ? '✓' : '— GAGAL'}${st.stale ? ' — lebih 26 jam!' : ''}` : 'Backup belum pernah berjalan.'}</span>
    ${st.conflicts ? html`<a href="#/admin/konflik" style="font-weight:800">${st.conflicts} konflik perlu disemak</a>` : ''}
  </div>`;
}

export async function render(root) {
  const body = adminPage(root, 'admin-today', 'Hari ini');
  const t = todayMY(), tok = adminToken();
  body.innerHTML = '<div class="spinner">Memuatkan…</div>';
  const [st, ov, abs, s] = await Promise.all([
    rpc('admin_status', { p_token: tok }), rpc('class_overview', { p_date: t }),
    rpc('admin_absent_list', { p_token: tok, p_date: t }), rpc('stats_attendance', { p_from: t, p_to: t, p_scope: 'semua', p_scope_id: null })]);
  const belum = ov.filter(r => !r.taken);
  body.innerHTML = html`
    ${sessionStorage.getItem('ehadir_force_pin') ? html`<p class="banner warn" role="alert">PIN admin masih PIN asal. <a href="#/admin/tetapan">Tukar PIN sekarang</a>.</p>` : ''}
    ${statusBox(st)}
    <p class="muted" style="margin:0">${formatMY(t)}</p>
    <div class="kpis">
      <div class="kpi"><span class="muted">Hadir hari ini</span><span class="v" style="color:var(--navy)">${pct(s.avg_present_pct)}</span><span class="muted">kelas yang sudah diambil</span></div>
      <div class="kpi"><span class="muted">Kelas siap</span><span class="v">${ov.length - belum.length} / ${ov.length}</span></div>
      <div class="kpi"><span class="muted">Tidak hadir hari ini</span><span class="v" style="color:var(--abs)">${abs.length}</span></div>
      <div class="kpi"><span class="muted">Kelas belum diambil</span><span class="v" style="color:${belum.length ? 'var(--abs)' : 'var(--ok)'}">${belum.length}</span></div>
    </div>
    <div class="row-wrap">
      <section class="card"><h2 class="h2">Kelas belum diambil</h2>
        ${belum.length ? html`<ul class="plain">${belum.map(r => html`<li class="li"><b>${r.name}</b><span class="pill abs">Belum</span></li>`)}</ul>` : html`<p class="muted">Semua kelas sudah diambil. ✓</p>`}
      </section>
      <section class="card" style="flex:2 1 360px"><h2 class="h2">Murid tidak hadir hari ini</h2>
        ${abs.length ? html`<div class="table-wrap"><table class="t"><thead><tr><th scope="col">Nama</th><th scope="col">Kelas</th><th scope="col">Sebab</th></tr></thead>
          <tbody>${abs.map(a => html`<tr><td style="text-align:left">${a.name}</td><td>${a.class_name}</td><td>${a.reason ?? 'Belum diisi'}</td></tr>`)}</tbody></table></div>`
          : html`<p class="muted">Tiada.</p>`}
      </section>
    </div>`.s;
}
