import { html, icon } from '../ui.js';
import { formatTime, todayMY } from '../dates.js';
import { outbox } from '../app.js';

export function render(root, params) {
  const last = JSON.parse(sessionStorage.getItem('ehadir_last') || '{}');
  const pending = outbox.pending().some(p => p.class_id === params.id);
  const st = pending ? 'pending' : last.status;
  const back = last.backfill ? '#/admin/isi-lepas' : '#/';
  const msg = {
    saved: html`Kehadiran <b style="color:#fff">${last.name}</b> dihantar pada ${formatTime(last.at)}`,
    pending: html`Kehadiran <b style="color:#fff">${last.name}</b> disimpan dalam telefon. Akan dihantar automatik bila ada internet.`,
    stale: html`Kehadiran ${last.name} telah dikemas kini oleh guru lain${last.updated_at ? html` pada ${formatTime(last.updated_at)}` : ''}. Semak semula.`,
    locked: html`Rekod lebih 7 hari hanya boleh diubah oleh admin (Admin → Isi tarikh lepas).`,
    holiday: html`Hari ini hari cuti — kehadiran tidak disimpan.`,
    future: html`Tarikh belum tiba — kehadiran tidak disimpan.`,
  }[st] ?? html`Kehadiran ${last.name} dihantar.`;
  const ok = st === 'saved' || st === 'pending';
  root.innerHTML = html`
  <div class="done-page">
    <main id="main" tabindex="-1">
      <div class="done-mark" role="img" aria-label="${ok ? 'Berjaya' : 'Perhatian'}" style="${ok ? '' : 'background:#F7C873'}">${icon(ok ? 'check' : 'alert', 60, 2.8)}</div>
      <h1 style="font-size:34px; font-weight:800">${st === 'saved' ? 'Siap!' : st === 'pending' ? 'Disimpan' : 'Perhatian'}</h1>
      <p style="margin:0; font-size:18px; color:var(--sub); max-width:420px">${msg}</p>
      ${ok ? html`<div style="display:flex; gap:12px; margin-top:8px">
        <div class="kpi" style="background:rgba(255,255,255,.1); border:none; min-width:110px"><span class="v">${last.total - last.absent}</span><span style="font-size:13px; color:var(--sub)">hadir</span></div>
        <div class="kpi" style="background:rgba(255,255,255,.1); border:none; min-width:110px"><span class="v" style="color:#F7C873">${last.absent}</span><span style="font-size:13px; color:var(--sub)">tidak hadir</span></div>
      </div>` : ''}
    </main>
    <footer style="padding:16px 20px calc(28px + env(safe-area-inset-bottom)); display:flex; flex-direction:column; gap:10px; max-width:560px; width:100%; margin:0 auto">
      <a class="btn gold big" href="${back}">Kembali ke senarai kelas</a>
      <a class="btn big" href="#/${last.backfill ? `admin/isi-lepas/${params.id}/${last.date}` : `kelas/${params.id}${last.date && last.date !== todayMY() ? '/' + last.date : ''}`}" style="background:transparent; color:#fff; border-color:rgba(255,255,255,.3)">${st === 'stale' ? 'Buka semula' : `Ubah kehadiran ${last.name}`}</a>
    </footer>
  </div>`.s;
}
