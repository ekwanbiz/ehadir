// Pemilih tempoh (Hari/Minggu/Bulan/Pilih tarikh) + skop (Semua/Tingkatan/Kelas), dikongsi guru & admin.
import { html } from '../ui.js';
import { todayMY, rangeFor, formatRange } from '../dates.js';

const KEY = 'ehadir_filters';
export function loadFilters() {
  const t = todayMY();
  let f; try { f = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
  return f || { kind: 'minggu', from: rangeFor('minggu', t).from, to: rangeFor('minggu', t).to, scope: 'semua', scopeId: '' };
}
export const saveFilters = f => sessionStorage.setItem(KEY, JSON.stringify(f));

export function filtersHtml(f, classes, { light = false } = {}) {
  const kinds = [['hari', 'Hari'], ['minggu', 'Minggu'], ['bulan', 'Bulan'], ['pilih', 'Pilih tarikh']];
  const scopeVal = f.scope === 'semua' ? 'semua' : `${f.scope}:${f.scopeId}`;
  const year = todayMY().slice(0, 4);
  return html`
  <div class="${light ? 'light' : ''}" style="display:flex; flex-direction:column; gap:10px">
    <div class="seg" role="group" aria-label="Tempoh analisis">
      ${kinds.map(([k, l]) => html`<button data-kind="${k}" aria-pressed="${f.kind === k}" style="${k === 'pilih' ? 'flex:1.5' : ''}">${l}</button>`)}
    </div>
    ${f.kind === 'pilih' ? html`
    <div style="display:flex; gap:8px; flex-wrap:wrap">
      <label class="field" style="flex:1; min-width:140px; ${light ? '' : 'color:#fff'}">Dari<input type="date" data-from value="${f.from}" min="${year}-01-01" max="${year}-12-31"></label>
      <label class="field" style="flex:1; min-width:140px; ${light ? '' : 'color:#fff'}">Hingga<input type="date" data-to value="${f.to}" min="${year}-01-01" max="${year}-12-31"></label>
    </div>` : ''}
    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap">
      <label class="sr-only" for="scope">Skop</label>
      <select id="scope" data-scope style="height:44px; padding:0 10px; border-radius:12px; border:1px solid ${light ? 'var(--line)' : 'rgba(255,255,255,.3)'}; background:${light ? '#fff' : 'var(--navy)'}; color:${light ? 'var(--ink)' : '#fff'}; font-weight:700; flex:1; min-width:150px">
        <option value="semua" ${scopeVal === 'semua' ? 'selected' : ''}>Semua sekolah</option>
        <optgroup label="Tingkatan">${[1, 2, 3, 4, 5].map(n => html`<option value="tingkatan:${n}" ${scopeVal === `tingkatan:${n}` ? 'selected' : ''}>Tingkatan ${n}</option>`)}</optgroup>
        <optgroup label="Kelas">${classes.map(c => html`<option value="kelas:${c.name}" ${scopeVal === `kelas:${c.name}` ? 'selected' : ''}>${c.name}</option>`)}</optgroup>
      </select>
      <span style="font-size:14px; font-weight:600; ${light ? 'color:var(--muted)' : 'color:var(--sub)'}">${formatRange(f.from, f.to)}</span>
    </div>
    <p class="error" data-ferr role="alert" hidden>Tarikh mula mesti sebelum tarikh akhir.</p>
  </div>`;
}

// Pasang pengendali; onChange(f) dipanggil bila sah.
export function bindFilters(scopeEl, f, onChange) {
  scopeEl.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => {
    const k = b.dataset.kind; f.kind = k;
    if (k !== 'pilih') Object.assign(f, rangeFor(k, todayMY()));
    saveFilters(f); onChange(f);
  });
  const sel = scopeEl.querySelector('[data-scope]');
  if (sel) sel.onchange = () => { const [s, id] = sel.value.split(':'); f.scope = s; f.scopeId = id || ''; saveFilters(f); onChange(f); };
  const from = scopeEl.querySelector('[data-from]'), to = scopeEl.querySelector('[data-to]');
  const err = scopeEl.querySelector('[data-ferr]');
  const dates = () => {
    if (!from.value || !to.value) return;
    if (from.value > to.value) { err.hidden = false; return; }
    err.hidden = true; f.from = from.value; f.to = to.value; saveFilters(f); onChange(f);
  };
  if (from) { from.onchange = dates; to.onchange = dates; }
}

export const scopeLabel = f => f.scope === 'semua' ? 'Semua sekolah' : f.scope === 'tingkatan' ? `Tingkatan ${f.scopeId}` : f.scopeId;
