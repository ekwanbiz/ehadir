import { html, icon } from '../ui.js';
import { rpc, adminToken } from '../api.js';
import { todayMY, formatShortMY, formatTime } from '../dates.js';
import { frame } from '../shell.js';
import { outbox, flushOutbox } from '../app.js';
import { go } from '../router.js';

export const REASONS = [
  { value: 'Sakit', label: 'Sakit' },
  { value: 'Masalah pengangkutan', label: 'Pengangkutan' },
  { value: 'Urusan keluarga', label: 'Urusan keluarga' },
  { value: 'Tanpa sebab', label: 'Tanpa sebab' },
  { value: 'Lain-lain', label: 'Lain-lain' },
];
const label = v => REASONS.find(r => r.value === v)?.label ?? 'Belum diisi';
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };

// params: { id } untuk hari ini, atau { id, date } dari Admin → Isi tarikh lepas.
export async function render(root, params) {
  const backfill = location.hash.startsWith('#/admin');   // Admin → Isi tarikh lepas
  const date = params.date || todayMY();                   // guru: hari ini atau 7 hari sekolah terakhir
  const token = backfill ? adminToken() : null;
  const main = frame(root, backfill ? 'admin-backfill' : 'home');
  root.querySelector('.bottom-nav')?.remove(); // skrin tanda: fokus, butang Hantar tidak dilindungi menu
  const overview = store.get('ehadir_overview_' + date) || [];
  let info = overview.find(r => r.class_id === params.id);
  let roster = store.get(`ehadir_roster_${params.id}_${date}`) || store.get(`ehadir_roster_${params.id}`);
  let offline = false;

  main.innerHTML = '<div class="spinner">Memuatkan murid…</div>';
  try {
    roster = await rpc('class_roster', { p_class: params.id, p_date: date });
    store.set(`ehadir_roster_${params.id}`, roster.map(r => ({ student_id: r.student_id, name: r.name })));
    if (!info || backfill) {
      const ov = await rpc('class_overview', { p_date: date });
      info = ov.find(r => r.class_id === params.id);
    }
  } catch (e) {
    if (!roster) throw e;
    offline = true;
  }
  if (!info) info = { name: 'Kelas', taken: false };

  // Keadaan: student_id → sebab (null = Belum diisi). Tiada kunci = hadir.
  const absent = new Map();
  const queued = outbox.pending().find(p => p.class_id === params.id && p.date === date);
  if (queued) queued.absences.forEach(a => absent.set(a.student_id, a.reason ?? null));
  else roster.filter(r => r.absent).forEach(r => absent.set(r.student_id, r.reason ?? null));
  let open = null;

  const draw = () => {
    const n = roster.length, a = absent.size;
    main.innerHTML = html`
      <header class="topbar">
        <div class="row">
          <div style="display:flex; align-items:center; gap:4px">
            <a class="icon-btn" href="${backfill ? '#/admin/isi-lepas' : '#/'}" aria-label="Kembali" style="margin-left:-10px; color:#fff">${icon('back')}</a>
            <span style="font-size:13px; color:var(--sub)">${formatShortMY(date)}${backfill ? ' · Isi tarikh lepas' : ''}</span>
          </div>
        </div>
        <div class="row" style="align-items:flex-end">
          <h1 style="font-size:30px; font-weight:800">${info.name}</h1>
          <div style="display:flex; align-items:center; gap:10px">
            <span style="font-size:14px; color:var(--sub)">${n} murid</span>
            <button class="btn gold" data-all style="height:40px; min-height:40px; border-radius:999px; padding:0 14px; font-size:14px">${icon('check', 16, 2.6)}Semua hadir</button>
          </div>
        </div>
        <p style="margin:0; font-size:14px; line-height:1.4; color:var(--sub)">Semua murid ditanda <b style="color:#fff">hadir</b>. Ketik nama murid yang tidak hadir.</p>
      </header>
      <div class="content narrow" style="padding-bottom:8px">
        ${offline ? html`<p class="banner warn" role="status">Tiada internet. Kehadiran akan disimpan dalam telefon dan dihantar automatik.</p>` : ''}
        ${info.taken && !queued ? html`<p class="banner info" role="status">Sudah diambil${info.submitted_at ? html` pada ${formatTime(info.submitted_at)}` : ''}. Anda boleh membetulkannya.</p>` : ''}
        ${queued ? html`<p class="banner warn" role="status">Kehadiran kelas ini belum dihantar (menunggu internet).</p>` : ''}
        <div class="list">
          ${roster.map((s, i) => {
            const isAbs = absent.has(s.student_id);
            return html`
            <button class="student ${isAbs ? 'absent' : ''}" data-sid="${s.student_id}" aria-expanded="${open === s.student_id}" aria-haspopup="true">
              <span class="num">${i + 1}</span><span class="nm">${s.name}</span>
              ${isAbs ? html`<span class="status abs">${icon('x', 16, 2.6)}${label(absent.get(s.student_id))}</span>` : html`<span class="status ok">${icon('check', 16, 2.6)}Hadir</span>`}
            </button>
            ${open === s.student_id ? html`
            <div class="popover" role="dialog" aria-label="Sebab tidak hadir ${s.name}">
              <span class="muted" style="font-weight:700">Sebab tidak hadir · ketik sekali</span>
              <div class="chips">
                ${REASONS.map(r => html`<button data-reason="${r.value}" aria-pressed="${absent.get(s.student_id) === r.value}">${r.label}</button>`)}
                <button class="hadir" data-hadir>${icon('check', 16, 2.6)}Hadir</button>
              </div>
            </div>` : ''}`;
          })}
        </div>
      </div>
      <div class="footer-bar narrow">
        <div class="counts" aria-live="polite"><span style="color:var(--ok)">${n - a} hadir</span><span class="muted">·</span><span style="color:var(--abs)">${a} tidak hadir</span></div>
        <button class="btn primary big" data-send>Hantar kehadiran</button>
      </div>`.s;

    main.querySelector('[data-all]').onclick = () => { absent.clear(); open = null; draw(); };
    main.querySelectorAll('[data-sid]').forEach(b => b.onclick = () => {
      const id = b.dataset.sid;
      if (open === id) { open = null; draw(); return; }
      if (!absent.has(id)) absent.set(id, null); // ketik nama = tidak hadir (Belum diisi), pilih sebab dalam pop
      open = id; draw();
      main.querySelector('.popover [data-reason]')?.focus();
    });
    const pop = main.querySelector('.popover');
    if (pop) {
      pop.querySelectorAll('[data-reason]').forEach(b => b.onclick = () => { absent.set(open, b.dataset.reason); const id = open; open = null; draw(); main.querySelector(`[data-sid="${id}"]`)?.focus(); });
      pop.querySelector('[data-hadir]').onclick = () => { absent.delete(open); const id = open; open = null; draw(); main.querySelector(`[data-sid="${id}"]`)?.focus(); };
    }
    main.querySelector('[data-send]').onclick = send;
  };

  async function send() {
    const btn = main.querySelector('[data-send]'); btn.disabled = true; btn.textContent = 'Menghantar…';
    const item = { class_id: params.id, date, absences: [...absent].map(([student_id, reason]) => ({ student_id, reason })),
      marked_at: new Date().toISOString(), source: navigator.onLine ? 'app' : 'offline', token };
    outbox.enqueue(item);
    const r = navigator.onLine ? await outbox.flush() : { results: [] };
    const res = r.results.find(x => x.class_id === params.id && x.date === date);
    sessionStorage.setItem('ehadir_last', JSON.stringify({
      name: info.name, date, total: roster.length, absent: absent.size, at: new Date().toISOString(),
      status: res?.status ?? 'pending', updated_at: res?.updated_at, backfill }));
    go(`/siap/${params.id}`);
  }

  const onKey = e => { if (e.key === 'Escape' && open) { const id = open; open = null; draw(); main.querySelector(`[data-sid="${id}"]`)?.focus(); } };
  const onClick = e => { if (open && !e.target.closest('.popover') && !e.target.closest('[data-sid]')) { open = null; draw(); } };
  document.addEventListener('keydown', onKey);
  document.addEventListener('click', onClick, true);
  window.addEventListener('hashchange', () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick, true); }, { once: true });
  draw();
  flushOutbox();
}
