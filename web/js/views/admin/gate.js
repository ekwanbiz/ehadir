import { html, icon, logo } from '../../ui.js';
import { rpc, setAdminToken, cachedBranding } from '../../api.js';

export function render(root, { onDone }) {
  let pin = '', err = '', busy = false;
  const draw = () => {
    root.innerHTML = html`
    <div class="center-page">
      <div class="login-card" style="gap:18px">
        ${logo(cachedBranding())}
        <div style="text-align:center"><h1 class="h1" style="color:var(--navy)">Paparan admin</h1><p class="muted" style="margin:4px 0 0">Masukkan PIN admin</p></div>
        <div class="pin-dots" aria-label="${pin.length} digit dimasukkan" role="status">${[0, 1, 2, 3, 4, 5].map(i => html`<span class="${i < pin.length ? 'on' : ''}"></span>`)}</div>
        ${err ? html`<p class="error" role="alert" style="text-align:center; margin:0">${err}</p>` : ''}
        <div class="pinpad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => html`<button data-d="${d}" ${busy ? 'disabled' : ''}>${d}</button>`)}
          <button data-back aria-label="Padam satu digit" ${busy ? 'disabled' : ''}>⌫</button>
          <button data-d="0" ${busy ? 'disabled' : ''}>0</button>
          <button data-ok aria-label="Masuk" ${busy ? 'disabled' : ''} style="background:var(--navy); color:#fff">${icon('check', 24, 2.6)}</button>
        </div>
        <a class="btn" href="#/">Kembali</a>
      </div>
    </div>`.s;
    root.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { if (pin.length < 8) { pin += b.dataset.d; err = ''; draw(); } });
    root.querySelector('[data-back]').onclick = () => { pin = pin.slice(0, -1); draw(); };
    root.querySelector('[data-ok]').onclick = submit;
  };
  async function submit() {
    if (pin.length < 6) { err = 'PIN sekurang-kurangnya 6 digit.'; draw(); return; }
    busy = true; draw();
    try {
      const tok = await rpc('admin_login', { p_pin: pin });
      if (!tok) { err = 'PIN salah.'; pin = ''; busy = false; draw(); return; }
      setAdminToken(tok);
      if (await rpc('admin_status_pin', { p_token: tok })) sessionStorage.setItem('ehadir_force_pin', '1');
      onDone();
    } catch (e) {
      err = e.message?.includes('15 minit') ? 'Terlalu banyak cubaan. Cuba lagi selepas 15 minit.' : e.message;
      pin = ''; busy = false; draw();
    }
  }
  const onKey = e => {
    if (!root.querySelector('.pinpad')) { document.removeEventListener('keydown', onKey); return; }
    if (/^\d$/.test(e.key) && pin.length < 8) { pin += e.key; err = ''; draw(); }
    else if (e.key === 'Backspace') { pin = pin.slice(0, -1); draw(); }
    else if (e.key === 'Enter') submit();
  };
  document.addEventListener('keydown', onKey);
  draw();
}
