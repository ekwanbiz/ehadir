import { html, icon, logo } from '../ui.js';
import { signIn, cachedBranding } from '../api.js';

export function render(root, { onDone }) {
  const b = cachedBranding();
  root.innerHTML = html`
  <div class="center-page">
    <form class="login-card" novalidate>
      ${logo(b)}
      <div style="text-align:center">
        <h1 class="brand-name" style="color:var(--navy)">E-hadir</h1>
        ${b.school_name ? html`<p class="muted" style="margin:4px 0 0">${b.school_name}</p>` : ''}
      </div>
      <label class="field">ID sekolah
        <input name="sid" autocomplete="username" autocapitalize="none" spellcheck="false" required>
      </label>
      <label class="field">Kata laluan
        <span style="position:relative; display:block">
          <input name="pw" type="password" autocomplete="current-password" required style="width:100%; padding-right:52px">
          <button type="button" class="icon-btn" data-toggle aria-label="Tunjuk kata laluan" style="position:absolute; right:2px; top:2px; color:var(--muted)">${icon('eye')}</button>
        </span>
      </label>
      <p class="error" role="alert" hidden></p>
      <button class="btn primary big" type="submit">Log masuk</button>
    </form>
  </div>`.s;
  const form = root.querySelector('form');
  const err = form.querySelector('.error');
  form.querySelector('[data-toggle]').onclick = e => {
    const pw = form.pw; const show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-label', show ? 'Sembunyi kata laluan' : 'Tunjuk kata laluan');
  };
  form.onsubmit = async e => {
    e.preventDefault();
    err.hidden = true;
    if (!form.sid.value.trim() || !form.pw.value) { err.textContent = 'Isi ID sekolah dan kata laluan.'; err.hidden = false; return; }
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'Sedang log masuk…';
    try { await signIn(form.sid.value, form.pw.value); onDone(); }
    catch (x) { err.textContent = x.message || 'ID atau kata laluan salah.'; err.hidden = false; btn.disabled = false; btn.textContent = 'Log masuk'; }
  };
  form.sid.focus();
}
