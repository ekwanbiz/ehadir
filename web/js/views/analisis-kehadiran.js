import { html, pct } from '../ui.js';
import { rpc, listClasses } from '../api.js';
import { frame } from '../shell.js';
import { loadFilters, filtersHtml, bindFilters, scopeLabel } from './_filters.js';

export const tabs = active => html`
  <nav aria-label="Jenis analisis" class="seg" style="width:220px">
    <a href="#/analisis/kehadiran" aria-current="${active === 'k' ? 'page' : 'false'}" style="flex:1; height:36px; display:flex; align-items:center; justify-content:center; border-radius:9px; font-weight:700; font-size:14px; text-decoration:none; ${active === 'k' ? 'background:var(--gold); color:var(--navy)' : 'color:#fff'}">Kehadiran</a>
    <a href="#/analisis/murid" aria-current="${active === 'm' ? 'page' : 'false'}" style="flex:1; height:36px; display:flex; align-items:center; justify-content:center; border-radius:9px; font-weight:700; font-size:14px; text-decoration:none; ${active === 'm' ? 'background:var(--gold); color:var(--navy)' : 'color:#fff'}">Murid</a>
  </nav>`;

export function barsHtml(bars) {
  if (!bars?.length) return html`<p class="muted">Tiada data untuk tempoh ini.</p>`;
  return html`<div class="bars">${bars.map(b => html`
    <div class="bar ${b.pct !== null && b.pct < 80 ? 'low' : ''}"><span class="lbl">${b.label}</span>
      <span class="track" role="img" aria-label="${b.label} ${pct(b.pct)}"><span class="fill" style="width:${b.pct ?? 0}%"></span></span>
      <span class="pct">${pct(b.pct)}</span></div>`)}</div>`;
}

export const barsTitle = f => f.scope === 'semua' ? 'Ikut tingkatan' : f.scope === 'tingkatan' ? `Ikut kelas · T${f.scopeId}` : `Ikut hari · ${f.scopeId}`;

export async function render(root) {
  const main = frame(root, 'analisis');
  const f = loadFilters();
  const classes = await listClasses();
  let data = null, err = null;

  const draw = () => {
    main.innerHTML = html`
      <header class="topbar">
        <div class="row"><h1 class="h1">Analisis</h1>${tabs('k')}</div>
        ${filtersHtml(f, classes)}
        <div class="kpis">
          <div class="kpi"><span class="muted">${f.kind === 'hari' ? 'Hadir hari ini' : 'Purata hadir'}</span><span class="v">${data ? pct(data.avg_present_pct) : '…'}</span></div>
          <div class="kpi"><span class="muted">${f.kind === 'hari' ? 'Kelas siap' : 'Hari sekolah'}</span><span class="v">${data ? (f.kind === 'hari' ? html`${data.classes_taken}<span style="font-size:16px; color:var(--sub)"> / ${data.classes_total}</span>` : data.school_days) : '…'}</span></div>
        </div>
      </header>
      <div class="content narrow">
        ${err ? html`<p class="banner bad" role="alert">${err}</p>` : ''}
        <section class="card"><div style="display:flex; justify-content:space-between; align-items:baseline"><h2 class="h2">${barsTitle(f)}</h2><span class="muted">Jingga = bawah 80%</span></div>
          ${data ? barsHtml(data.bars) : html`<div class="spinner">Mengira…</div>`}</section>
        <section class="card"><h2 class="h2">Jumlah · ${scopeLabel(f)}</h2>
          <div style="display:flex; gap:8px">
            ${[['Murid', data?.students, 'var(--ink)'], ['Purata hadir', data ? data.students - (data.avg_absent ?? 0) : null, 'var(--ok)'], ['Tidak hadir', data?.avg_absent, 'var(--abs)']].map(([l, v, c]) =>
              html`<div style="flex:1; background:var(--bg); border-radius:12px; padding:10px 12px"><div class="muted">${l}</div><div style="font-size:24px; font-weight:800; color:${c}">${v ?? '—'}</div></div>`)}
          </div>
          <p class="muted" style="margin:0">Purata sehari dalam tempoh dipilih.</p>
        </section>
      </div>`.s;
    bindFilters(main.querySelector('.topbar'), f, load);
  };
  async function load() {
    data = null; err = null; draw();
    try { data = await rpc('stats_attendance', { p_from: f.from, p_to: f.to, p_scope: f.scope, p_scope_id: f.scopeId || null }); }
    catch (e) { err = e.message; }
    draw();
  }
  load();
}
