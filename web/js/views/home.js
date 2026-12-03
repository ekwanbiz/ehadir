import { html, icon, logo } from '../ui.js';
import { rpc, cachedBranding } from '../api.js';
import { todayMY, formatShortMY, formatTime, isSchoolDay } from '../dates.js';
import { frame } from '../shell.js';
import { outbox, flushOutbox } from '../app.js';

const cache = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

export async function render(root) {
  const main = frame(root, 'home');
  const today = todayMY();
  const b = cachedBranding();
  let form = Number(localStorage.getItem('ehadir_form') || 1);
  let rows = cache.get('ehadir_overview_' + today);
  let holidays = cache.get('ehadir_holidays') || [];
  let offline = false;

  const draw = () => {
    const pend = new Set(outbox.pending().map(p => `${p.class_id}|${p.date}`));
    const hol = holidays.find(h => h.date === today);
    const schoolDay = isSchoolDay(today, new Set(holidays.map(h => h.date)));
    const list = (rows || []).filter(r => r.form === form);
    const done = (rows || []).filter(r => r.taken || pend.has(`${r.class_id}|${today}`)).length;
    const total = (rows || []).length;
    const formDone = list.filter(r => r.taken || pend.has(`${r.class_id}|${today}`)).length;
    main.innerHTML = html`
      <header class="topbar">
        <div class="row">
          <div class="brand">${logo(b)}<div><div class="brand-name">E-hadir</div>
            <div class="brand-sub">${b.school_name ? html`${b.school_name} · ` : ''}${formatShortMY(today)}</div></div></div>
          <a class="icon-btn" href="#/keluar" aria-label="Log keluar" style="color:#fff">${icon('out')}</a>
        </div>
        ${schoolDay ? html`
        <div style="display:flex; flex-direction:column; gap:8px">
          <div class="row" style="font-size:14px; font-weight:600"><span>Kehadiran hari ini</span><span>${done} / ${total} kelas siap</span></div>
          <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-label="Kelas siap"><span style="width:${total ? Math.round(100 * done / total) : 0}%"></span></div>
        </div>
        <div class="chips" role="group" aria-label="Pilih tingkatan">
          ${[1, 2, 3, 4, 5].map(f => html`<button class="chip" data-form="${f}" aria-pressed="${f === form}">T${f}</button>`)}
        </div>` : ''}
      </header>
      <div class="content narrow">
        ${offline ? html`<p class="banner warn" role="status">Tiada internet. Data dipaparkan dari simpanan telefon.</p>` : ''}
        ${pend.size ? html`<p class="banner warn" role="status">${pend.size} kelas belum dihantar — akan dihantar automatik bila ada internet.</p>` : ''}
        ${!schoolDay ? html`<div class="card" style="align-items:center; text-align:center; padding:32px 16px">
            ${icon('cal', 40)}<h1 class="h1">${hol ? html`Hari ini cuti: ${hol.label}` : 'Hari ini hujung minggu'}</h1>
            <p class="muted">Tiada kehadiran perlu diambil.</p></div>`
          : !rows ? html`<div class="spinner">Memuatkan kelas…</div>` : html`
        <div class="row" style="display:flex; justify-content:space-between; align-items:baseline">
          <h1 class="h1">Tingkatan ${form}</h1><span class="muted">${formDone} / ${list.length} siap</span>
        </div>
        <div class="grid2 grid-cards">
          ${list.map(r => {
            const p = pend.has(`${r.class_id}|${today}`);
            return html`<a class="class-card" href="#/kelas/${r.class_id}">
              <span style="display:flex; justify-content:space-between; align-items:center"><span class="name">${r.name}</span>
              ${r.taken ? html`<span class="pill ok">${icon('check', 14, 2.6)}Siap</span>` : p ? html`<span class="pill info">Belum dihantar</span>` : html`<span class="pill abs">Belum</span>`}</span>
              <span class="muted">${r.taken ? `${r.total - r.absent}/${r.total} hadir · ${formatTime(r.submitted_at)}` : 'Ketik untuk tanda'}</span>
            </a>`;
          })}
        </div>`}
      </div>`.s;
    main.querySelectorAll('[data-form]').forEach(btn => btn.onclick = () => {
      form = Number(btn.dataset.form); localStorage.setItem('ehadir_form', form); draw();
    });
  };

  draw();
  try {
    const [ov, hs] = await Promise.all([rpc('class_overview', { p_date: today }), rpc('list_holidays', { p_year: Number(today.slice(0, 4)) })]);
    rows = ov; holidays = hs;
    cache.set('ehadir_overview_' + today, rows); cache.set('ehadir_holidays', holidays);
  } catch (e) {
    if (!rows) throw e;
    offline = true;
  }
  draw();
  const onFlush = () => { if (location.hash === '' || location.hash === '#/') render(root); };
  window.addEventListener('outbox-flushed', onFlush, { once: true });
  flushOutbox();
}
