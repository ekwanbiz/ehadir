import { html, toast } from '../../ui.js';
import { rpc, adminToken } from '../../api.js';
import { todayMY, formatMY } from '../../dates.js';
import { adminPage } from './_page.js';

export async function render(root) {
  const body = adminPage(root, 'admin-holidays', 'Hari cuti');
  const y = Number(todayMY().slice(0, 4));
  let list = [], err = '';
  const draw = () => {
    body.innerHTML = html`
      <form class="card" data-f>
        <h2 class="h2">Tambah cuti</h2>
        <div style="display:flex; gap:10px; flex-wrap:wrap">
          <label class="field" style="flex:1; min-width:150px">Dari<input type="date" name="from" required></label>
          <label class="field" style="flex:1; min-width:150px">Hingga<input type="date" name="to" required></label>
          <label class="field" style="flex:2; min-width:200px">Nama cuti<input name="label" required placeholder="cth. Cuti Penggal 1"></label>
        </div>
        ${err ? html`<p class="error" role="alert">${err}</p>` : ''}
        <button class="btn primary" style="align-self:flex-start">Simpan cuti</button>
      </form>
      <section class="card"><h2 class="h2">Senarai cuti ${y}</h2>
        ${list.length ? html`<ul class="plain">${list.map(h => html`<li class="li"><span><b>${formatMY(h.date)}</b> · ${h.label}</span><button class="btn" data-del="${h.date}" style="min-height:36px">Padam</button></li>`)}</ul>` : html`<p class="muted">Belum ada cuti ditetapkan. Hujung minggu (Sabtu, Ahad) sentiasa dikira cuti.</p>`}
      </section>`.s;
    const f = body.querySelector('[data-f]');
    f.onsubmit = async e => {
      e.preventDefault(); err = '';
      try { const n = await rpc('admin_set_holidays', { p_token: adminToken(), p_from: f.from.value, p_to: f.to.value || f.from.value, p_label: f.label.value.trim() }); toast(`${n} hari cuti disimpan.`); load(); }
      catch (x) { err = x.message; draw(); }
    };
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await rpc('admin_delete_holiday', { p_token: adminToken(), p_date: b.dataset.del }); load(); });
  };
  async function load() { list = await rpc('list_holidays', { p_year: y }); draw(); }
  load();
}
