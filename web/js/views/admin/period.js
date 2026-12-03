import { html, icon, pct } from '../../ui.js';
import { rpc, listClasses, cachedBranding } from '../../api.js';
import { formatRange } from '../../dates.js';
import { adminPage } from './_page.js';
import { loadFilters, filtersHtml, bindFilters, scopeLabel } from '../_filters.js';
import { barsHtml, barsTitle } from '../analisis-kehadiran.js';
import { toXlsx, toPdf } from '../../export.js';

export async function render(root) {
  const btn = (k, l) => html`<button class="btn" data-exp="${k}">${icon('dl', 18)}${l}</button>`;
  const body = adminPage(root, 'admin-period', 'Analisis kehadiran', { actions: html`${btn('xlsx', 'Excel')}${btn('pdf', 'PDF')}` });
  const page = body.closest('.content');
  const f = loadFilters();
  const classes = await listClasses();
  let data = null, err = null;
  const draw = () => {
    body.innerHTML = html`
      ${filtersHtml(f, classes, { light: true })}
      ${err ? html`<p class="banner bad" role="alert">${err}</p>` : ''}
      <div class="kpis">
        <div class="kpi"><span class="muted">Purata hadir</span><span class="v" style="color:var(--navy)">${data ? pct(data.avg_present_pct) : '…'}</span><span class="muted">${formatRange(f.from, f.to)}</span></div>
        <div class="kpi"><span class="muted">Jumlah murid</span><span class="v">${data?.students ?? '…'}</span><span class="muted">${scopeLabel(f)}</span></div>
        <div class="kpi"><span class="muted">Purata tidak hadir sehari</span><span class="v" style="color:var(--abs)">${data?.avg_absent ?? '…'}</span><span class="muted">murid</span></div>
        <div class="kpi"><span class="muted">Hari sekolah</span><span class="v">${data?.school_days ?? '…'}</span></div>
      </div>
      <section class="card"><div style="display:flex; justify-content:space-between; align-items:baseline"><h2 class="h2">${barsTitle(f)}</h2><span class="muted">Jingga = bawah 80%</span></div>
        ${data ? barsHtml(data.bars) : html`<div class="spinner">Mengira…</div>`}</section>`.s;
    bindFilters(body, f, load);
  };
  async function load() {
    data = null; err = null; draw();
    try { data = await rpc('stats_attendance', { p_from: f.from, p_to: f.to, p_scope: f.scope, p_scope_id: f.scopeId || null }); }
    catch (e) { err = e.message; }
    draw();
  }
  page.querySelectorAll('[data-exp]').forEach(b => b.onclick = async () => {
    if (!data) return;
    const school = cachedBranding().school_name || 'E-hadir';
    const title = `${school} · Laporan Kehadiran · ${scopeLabel(f)}`;
    const sub = `${formatRange(f.from, f.to)} · Purata hadir ${pct(data.avg_present_pct)} · ${data.school_days} hari sekolah · ${data.students} murid`;
    const head = [barsTitle(f).split(' · ')[0].replace('Ikut ', '').replace(/^\w/, c => c.toUpperCase()), 'Peratus hadir'];
    const rows = data.bars.map(x => [x.label, x.pct === null ? '' : `${x.pct}%`]);
    const fname = `E-hadir_${scopeLabel(f).replace(/\s+/g, '')}_${f.from}_${f.to}`;
    b.disabled = true;
    try {
      if (b.dataset.exp === 'xlsx') await toXlsx([{ name: 'Laporan', rows: [[title], [sub], [], head, ...rows] }], fname + '.xlsx');
      else await toPdf({ title, subtitle: sub, head, body: rows }, fname + '.pdf');
    } catch (e) { alert(e.message); }
    b.disabled = false;
  });
  load();
}
