import { html } from '../../ui.js';
import { rpc, adminToken } from '../../api.js';
import { todayMY, addDays, formatShortMY, formatTime } from '../../dates.js';
import { adminPage } from './_page.js';

const ACT = { mark: 'Tanda', sheet_import: 'Dari Sheet', resolve_conflict: 'Selesai konflik', backup: 'Backup', move_student: 'Pindah kelas',
  add_student: 'Tambah murid', edit_student: 'Ubah murid', deactivate_student: 'Nyahaktif murid', import_students: 'Import murid', upsert_class: 'Kelas',
  set_holidays: 'Cuti', delete_holiday: 'Padam cuti', set_setting: 'Tetapan', change_pin: 'Tukar PIN', change_school_password: 'Tukar kata laluan',
  delete_dummy: 'Padam data dummy', rotate_sync_secret: 'Kunci backup baharu', deactivate_class: 'Nyahaktif kelas' };
const st = v => !v ? '' : v.absent === false ? 'Hadir' : v.absent ? (v.reason ?? 'Tidak hadir (belum diisi)') : '';
const SRC = { app: 'app', offline: 'luar talian', sheet: 'Sheet', admin: 'admin' };

export async function render(root) {
  const body = adminPage(root, 'admin-log', 'Log perubahan');
  let from = addDays(todayMY(), -7), to = todayMY(), rows = null;
  const draw = () => {
    body.innerHTML = html`
      <div style="display:flex; gap:10px; flex-wrap:wrap">
        <label class="field">Dari<input type="date" data-from value="${from}"></label>
        <label class="field">Hingga<input type="date" data-to value="${to}"></label>
      </div>
      <section class="card">${!rows ? html`<div class="spinner">Memuatkan…</div>` : rows.length ? html`<div class="table-wrap"><table class="t">
        <thead><tr><th scope="col">Masa</th><th scope="col">Tindakan</th><th scope="col">Kelas</th><th scope="col">Murid</th><th scope="col">Perubahan</th><th scope="col">Sumber</th></tr></thead>
        <tbody>${rows.map(r => html`<tr><td style="text-align:left; white-space:nowrap">${formatShortMY(r.at.slice(0, 10))}, ${formatTime(r.at)}</td><td>${ACT[r.action] ?? r.action}</td><td>${r.class_name ?? ''}</td>
          <td>${r.student_name ?? ''}</td><td>${r.action === 'mark' || r.action === 'resolve_conflict' ? `${st(r.old)} → ${st(r.new)}` : ''}${r.date && r.action !== 'mark' ? ` (${r.date})` : ''}</td><td>${SRC[r.source] ?? r.source ?? ''}</td></tr>`)}</tbody></table></div>`
        : html`<p class="muted">Tiada perubahan dalam tempoh ini.</p>`}</section>`.s;
    body.querySelector('[data-from]').onchange = e => { from = e.target.value; load(); };
    body.querySelector('[data-to]').onchange = e => { to = e.target.value; load(); };
  };
  async function load() { rows = null; draw(); rows = await rpc('admin_change_log', { p_token: adminToken(), p_from: from, p_to: to }); draw(); }
  load();
}
