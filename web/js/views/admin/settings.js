import { html, toast } from '../../ui.js';
import { rpc, adminToken, loadBranding, cachedBranding } from '../../api.js';
import { adminPage } from './_page.js';

// Kecilkan logo ke 256 px (PNG) supaya ringan.
async function shrink(file) {
  const img = await createImageBitmap(file);
  const s = Math.min(1, 256 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

export async function render(root) {
  const body = adminPage(root, 'admin-settings', 'Tetapan');
  const tok = adminToken();
  const force = sessionStorage.getItem('ehadir_force_pin');
  // PIN lalai: pelayan hanya membenarkan tukar PIN, jadi jangan panggil fungsi admin lain.
  const set = force ? {} : await rpc('admin_get_settings', { p_token: tok });
  const st = force ? {} : await rpc('admin_status', { p_token: tok });
  const b = cachedBranding();
  let secret = null;
  const card = (title, inner, key) => html`<form class="card" data-form="${key}"><h2 class="h2">${title}</h2>${inner}<p class="error" role="alert" hidden></p></form>`;
  const draw = () => {
    body.innerHTML = html`
      ${force ? html`<p class="banner warn" role="alert">PIN admin asal (123456) diketahui umum. Tukar PIN dahulu sebelum menggunakan paparan admin.</p>` : ''}
      <div class="row-wrap">
        ${card('Tukar PIN admin', html`
          <label class="field">PIN semasa<input name="old" inputmode="numeric" autocomplete="off" required></label>
          <label class="field">PIN baharu (6–8 digit)<input name="new" inputmode="numeric" autocomplete="off" pattern="[0-9]{6,8}" required></label>
          <button class="btn primary" style="align-self:flex-start">Tukar PIN</button>`, 'pin')}
        ${card('Kata laluan sekolah', html`
          <p class="muted" style="margin:0">Kata laluan yang dikongsi semua guru. Selepas ditukar, semua telefon perlu log masuk semula.</p>
          <label class="field">Kata laluan baharu (min. 8 aksara)<input name="p1" type="password" autocomplete="new-password" minlength="8" required></label>
          <label class="field">Taip sekali lagi<input name="p2" type="password" autocomplete="new-password" minlength="8" required></label>
          <button class="btn primary" style="align-self:flex-start">Tukar kata laluan</button>`, 'pw')}
      </div>
      <div class="row-wrap">
        ${card('Identiti sekolah', html`
          <label class="field">Nama sekolah<input name="name" value="${set.school_name ?? ''}" maxlength="120"></label>
          <label class="field">Logo sekolah (PNG/JPG)<input name="logo" type="file" accept="image/*"></label>
          ${b.logo_data_url ? html`<img src="${b.logo_data_url}" alt="Logo semasa" style="width:64px; height:64px; object-fit:contain">` : ''}
          <button class="btn primary" style="align-self:flex-start">Simpan</button>`, 'brand')}
        ${card('Peraturan', html`
          <label class="field">Guru boleh ubah rekod sehingga (hari ke belakang)<input name="lock" type="number" min="0" max="60" value="${set.lock_days}"></label>
          <label class="field">Perlu perhatian: tidak hadir berturut-turut (hari)<input name="n" type="number" min="1" max="200" value="${set.attention_consecutive}"></label>
          <label class="field">Perlu perhatian: jumlah tidak hadir setahun (hari)<input name="m" type="number" min="1" max="200" value="${set.attention_total}"></label>
          <label class="field">Emel amaran jika backup gagal<input name="email" type="email" value="${set.alert_email ?? ''}"></label>
          <button class="btn primary" style="align-self:flex-start">Simpan</button>`, 'rules')}
      </div>
      <div class="row-wrap">
        ${card('Backup Google Sheet', html`
          <p class="muted" style="margin:0">${st.sync_ready ? 'Kunci backup sudah ditetapkan.' : 'Belum disambung.'} Jana kunci baharu dan tampal dalam Script Properties (SYNC_SECRET) projek Apps Script. Kunci lama akan berhenti berfungsi.</p>
          ${secret ? html`<p class="banner info" style="word-break:break-all"><b>Kunci baharu (salin sekarang, tidak akan dipaparkan lagi):</b><br><code>${secret}</code></p>
            <button type="button" class="btn" data-copy>Salin kunci</button>` : ''}
          <button class="btn" style="align-self:flex-start">Jana kunci backup baharu</button>`, 'sync')}
        ${card('Padam semua data dummy', html`
          <p class="muted" style="margin:0">Memadam semua kelas, murid dan kehadiran contoh. Data sebenar tidak terjejas. Tindakan ini <b>tidak boleh dibatalkan</b>.</p>
          <label class="field">Taip PADAM untuk sahkan<input name="confirm" autocomplete="off"></label>
          <button class="btn danger" style="align-self:flex-start">Padam data dummy</button>`, 'dummy')}
      </div>`.s;
    if (force) body.querySelectorAll('[data-form]:not([data-form="pin"])').forEach(f => f.remove());
    const forms = Object.fromEntries([...body.querySelectorAll('[data-form]')].map(f => [f.dataset.form, f]));
    const guard = (f, fn) => f && (f.onsubmit = async e => {
      e.preventDefault(); const err = f.querySelector('.error'); err.hidden = true;
      const btn = f.querySelector('button:not([type=button])'); btn.disabled = true;
      try { await fn(f); } catch (x) { err.textContent = x.message; err.hidden = false; }
      btn.disabled = false;
    });
    guard(forms.pin, async f => {
      if (!/^\d{6,8}$/.test(f.new.value)) throw new Error('PIN mesti 6 hingga 8 digit.');
      if (!(await rpc('admin_change_pin', { p_token: tok, p_old: f.old.value, p_new: f.new.value }))) throw new Error('PIN semasa salah.');
      sessionStorage.removeItem('ehadir_force_pin'); toast('PIN ditukar.'); render(root);
    });
    guard(forms.pw, async f => {
      if (f.p1.value !== f.p2.value) throw new Error('Kata laluan tidak sama.');
      if (!(await rpc('admin_set_school_password', { p_token: tok, p_new: f.p1.value }))) throw new Error('Kata laluan sekurang-kurangnya 8 aksara.');
      toast('Kata laluan sekolah ditukar.'); f.reset();
    });
    guard(forms.brand, async f => {
      await rpc('admin_set_setting', { p_token: tok, p_key: 'school_name', p_value: f.name.value.trim() || null });
      if (f.logo.files[0]) await rpc('admin_set_setting', { p_token: tok, p_key: 'logo_data_url', p_value: await shrink(f.logo.files[0]) });
      await loadBranding(); toast('Identiti sekolah disimpan.'); render(root);
    });
    guard(forms.rules, async f => {
      await rpc('admin_set_setting', { p_token: tok, p_key: 'lock_days', p_value: Number(f.lock.value) });
      await rpc('admin_set_setting', { p_token: tok, p_key: 'attention_consecutive', p_value: Number(f.n.value) });
      await rpc('admin_set_setting', { p_token: tok, p_key: 'attention_total', p_value: Number(f.m.value) });
      await rpc('admin_set_setting', { p_token: tok, p_key: 'alert_email', p_value: f.email.value.trim() || null });
      toast('Peraturan disimpan.');
    });
    guard(forms.sync, async () => { secret = await rpc('admin_rotate_sync_secret', { p_token: tok }); draw(); });
    body.querySelector('[data-copy]')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(secret); toast('Disalin.'); } catch { toast('Salin secara manual.'); } });
    guard(forms.dummy, async f => {
      if (f.confirm.value.trim() !== 'PADAM') throw new Error('Taip PADAM (huruf besar) untuk sahkan.');
      const n = await rpc('admin_delete_dummy', { p_token: tok });
      toast(`${n} murid dummy dipadam.`); f.reset();
    });
  };
  draw();
}
