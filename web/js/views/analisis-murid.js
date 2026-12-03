import { html } from '../ui.js';
import { rpc } from '../api.js';
import { frame } from '../shell.js';
import { tabs } from './analisis-kehadiran.js';

export async function render(root) {
  const main = frame(root, 'analisis');
  let form = Number(localStorage.getItem('ehadir_form_murid') || 1);
  let rows = null, err = null;
  const sum = k => (rows || []).reduce((t, r) => t + r[k], 0);
  const draw = () => {
    main.innerHTML = html`
      <header class="topbar">
        <div class="row"><h1 class="h1">Analisis</h1>${tabs('m')}</div>
        <div class="chips" role="group" aria-label="Pilih tingkatan">${[1, 2, 3, 4, 5].map(n => html`<button class="chip" data-form="${n}" aria-pressed="${n === form}">T${n}</button>`)}</div>
        <div class="kpis">
          ${[['Jumlah murid', 'total'], ['Lelaki', 'l'], ['Perempuan', 'p']].map(([l, k]) => html`<div class="kpi"><span class="muted">${l}</span><span class="v">${rows ? sum(k) : '…'}</span></div>`)}
        </div>
      </header>
      <div class="content narrow">
        ${err ? html`<p class="banner bad" role="alert">${err}</p>` : ''}
        <section class="card">
          ${!rows ? html`<div class="spinner">Memuatkan…</div>` : html`
          <div class="table-wrap"><table class="t">
            <caption style="text-align:left; padding:0 0 8px"><span class="h2">Tingkatan ${form} · ${rows.length} kelas</span>
              <span class="muted" style="display:block">M Melayu · C Cina · I India · LL Lain-lain</span></caption>
            <thead><tr><th scope="col">Kelas</th><th scope="col"><abbr title="Jumlah" style="text-decoration:none">Jum</abbr></th><th scope="col"><abbr title="Lelaki" style="text-decoration:none">L</abbr></th><th scope="col"><abbr title="Perempuan" style="text-decoration:none">P</abbr></th><th scope="col"><abbr title="Melayu" style="text-decoration:none">M</abbr></th><th scope="col"><abbr title="Cina" style="text-decoration:none">C</abbr></th><th scope="col"><abbr title="India" style="text-decoration:none">I</abbr></th><th scope="col"><abbr title="Lain-lain" style="text-decoration:none">LL</abbr></th></tr></thead>
            <tbody>${rows.map(r => html`<tr><th scope="row">${r.class_name}</th><td><b>${r.total}</b></td><td>${r.l}</td><td>${r.p}</td><td>${r.melayu}</td><td>${r.cina}</td><td>${r.india}</td><td>${r.lain}</td></tr>`)}</tbody>
            <tfoot><tr><th scope="row">Jumlah</th>${['total', 'l', 'p', 'melayu', 'cina', 'india', 'lain'].map(k => html`<td>${sum(k)}</td>`)}</tr></tfoot>
          </table></div>`}
        </section>
      </div>`.s;
    main.querySelectorAll('[data-form]').forEach(b => b.onclick = () => { form = Number(b.dataset.form); localStorage.setItem('ehadir_form_murid', form); load(); });
  };
  async function load() {
    rows = null; err = null; draw();
    try { rows = await rpc('stats_students', { p_form: form }); } catch (e) { err = e.message; }
    draw();
  }
  load();
}
