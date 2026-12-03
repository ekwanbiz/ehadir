import { html } from '../../ui.js';
import { rpc } from '../../api.js';
import { todayMY, addDays, isSchoolDay, formatMY } from '../../dates.js';
import { adminPage } from './_page.js';

export async function render(root) {
  const body = adminPage(root, 'admin-backfill', 'Isi kehadiran tarikh lepas');
  const t = todayMY();
  const holidays = new Set((await rpc('list_holidays', { p_year: Number(t.slice(0, 4)) })).map(h => h.date));
  let date = sessionStorage.getItem('ehadir_backfill_date') || addDays(t, -1);
  let rows = null, msg = '';
  const draw = () => {
    body.innerHTML = html`
      <p class="muted" style="margin:0">Untuk kelas yang terlupa ditanda, atau pembetulan rekod lebih 7 hari. Hanya hari sekolah.</p>
      <label class="field" style="max-width:260px">Tarikh<input type="date" data-date value="${date}" max="${t}" min="${t.slice(0, 4)}-01-01"></label>
      ${msg ? html`<p class="banner warn" role="alert">${msg}</p>` : ''}
      ${rows ? html`<section class="card"><h2 class="h2">${formatMY(date)}</h2>
        ${[1, 2, 3, 4, 5].map(f => html`<h3 class="muted" style="margin:6px 0 0">Tingkatan ${f}</h3>
          <div class="grid2 grid-cards">${rows.filter(r => r.form === f).map(r => html`<a class="class-card" href="#/admin/isi-lepas/${r.class_id}/${date}" style="min-height:70px">
            <span style="display:flex; justify-content:space-between; align-items:center"><span class="name" style="font-size:18px">${r.name}</span>
            ${r.taken ? html`<span class="pill ok">Ada</span>` : html`<span class="pill abs">Kosong</span>`}</span></a>`)}</div>`)}
      </section>` : ''}`.s;
    body.querySelector('[data-date]').onchange = e => { date = e.target.value; sessionStorage.setItem('ehadir_backfill_date', date); load(); };
  };
  async function load() {
    msg = ''; rows = null;
    if (!date || date > t) msg = 'Pilih tarikh hari ini atau sebelumnya.';
    else if (!isSchoolDay(date, holidays)) msg = 'Tarikh ini hujung minggu atau hari cuti.';
    else rows = await rpc('class_overview', { p_date: date });
    draw();
  }
  load();
}
