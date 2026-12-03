import { html, icon, toast } from '../../ui.js';
import { rpc, adminToken, listClasses } from '../../api.js';
import { adminPage } from './_page.js';
import { xlsxLib } from '../../export.js';

const RACES = ['Melayu', 'Cina', 'India', 'Lain-lain'];

export async function render(root) {
  const body = adminPage(root, 'admin-students', 'Urus murid & kelas', {
    actions: html`<button class="btn" data-import>${icon('dl', 18)}Import Excel</button><button class="btn primary" data-add>+ Tambah murid</button>` });
  const page = body.closest('.content');
  const tok = adminToken();
  let classes = await listClasses();
  let cls = sessionStorage.getItem('ehadir_admin_class') || classes[0]?.id;
  let list = [], results = null, q = '';

  const draw = () => {
    const c = classes.find(x => x.id === cls);
    body.innerHTML = html`
      <label class="field" style="max-width:420px">Cari murid (seluruh sekolah)
        <span style="position:relative; display:block"><input type="search" data-q value="${q}" placeholder="Taip sebahagian nama" style="width:100%; padding-left:40px">
        <span style="position:absolute; left:12px; top:13px; color:var(--muted)">${icon('search', 20)}</span></span></label>
      ${results ? html`<section class="card"><h2 class="h2">Hasil carian</h2>
        ${results.length ? html`<ul class="plain">${results.map(r => html`<li class="li"><a href="#/admin/murid/${r.student_id}"><b>${r.name}</b></a><span class="muted">${r.class_name}${r.active ? '' : ' · tidak aktif'}</span></li>`)}</ul>` : html`<p class="muted">Tiada padanan.</p>`}
      </section>` : ''}
      <section class="card">
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end">
          <label class="field" style="flex:1; min-width:160px">Kelas
            <select data-cls>${[1, 2, 3, 4, 5].map(f => html`<optgroup label="Tingkatan ${f}">${classes.filter(x => x.form === f).map(x => html`<option value="${x.id}" ${x.id === cls ? 'selected' : ''}>${x.name}</option>`)}</optgroup>`)}</select></label>
          <button class="btn" data-addcls>+ Kelas baharu</button>
          ${c ? html`<button class="btn" data-editcls>Ubah nama kelas</button>` : ''}
        </div>
        <div class="table-wrap"><table class="t"><thead><tr><th scope="col">Nama</th><th scope="col">J</th><th scope="col">Kaum</th><th scope="col"><span class="sr-only">Tindakan</span></th></tr></thead>
          <tbody>${list.map(s => html`<tr style="${s.active ? '' : 'opacity:.5'}"><td style="text-align:left"><a href="#/admin/murid/${s.student_id}">${s.name}</a>${s.active ? '' : ' (tidak aktif)'}</td><td>${s.gender}</td><td>${s.race}</td>
            <td style="white-space:nowrap">${s.active ? html`<button class="btn" data-edit="${s.student_id}" style="min-height:36px; padding:0 10px">Ubah</button> <button class="btn" data-off="${s.student_id}" style="min-height:36px; padding:0 10px">Nyahaktif</button>` : ''}</td></tr>`)}</tbody></table></div>
        <p class="muted" style="margin:0">${list.filter(s => s.active).length} murid aktif</p>
      </section>`.s;
    let timer;
    body.querySelector('[data-q]').oninput = e => { clearTimeout(timer); q = e.target.value; timer = setTimeout(search, 250); };
    body.querySelector('[data-cls]').onchange = e => { cls = e.target.value; sessionStorage.setItem('ehadir_admin_class', cls); loadList(); };
    body.querySelector('[data-addcls]').onclick = () => classDialog();
    body.querySelector('[data-editcls]')?.addEventListener('click', () => classDialog(c));
    body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => studentDialog(list.find(s => s.student_id === b.dataset.edit)));
    body.querySelectorAll('[data-off]').forEach(b => b.onclick = async () => {
      const s = list.find(x => x.student_id === b.dataset.off);
      if (!confirm(`Nyahaktif ${s.name}? Murid tidak akan muncul dalam senarai kehadiran, tetapi rekod lamanya kekal.`)) return;
      await rpc('admin_deactivate_student', { p_token: tok, p_id: s.student_id }); toast('Murid dinyahaktif.'); loadList();
    });
  };

  async function search() {
    if (q.trim().length < 2) { results = null; draw(); return; }
    results = await rpc('admin_search_students', { p_token: tok, p_q: q.trim() });
    draw(); const i = body.querySelector('[data-q]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  }
  async function loadList() { list = cls ? await rpc('admin_list_students', { p_token: tok, p_class: cls }) : []; draw(); }

  function dialog(inner, onSubmit) {
    const d = document.createElement('dialog');
    d.innerHTML = html`<form method="dialog" class="form-grid">${inner}<p class="error" role="alert" hidden></p>
      <div style="display:flex; gap:10px; justify-content:flex-end"><button class="btn" value="cancel" formnovalidate>Batal</button><button class="btn primary" value="ok">Simpan</button></div></form>`.s;
    document.body.appendChild(d); d.showModal();
    const form = d.querySelector('form');
    form.onsubmit = async e => {
      if (e.submitter?.value !== 'ok') { d.close(); d.remove(); return; }
      e.preventDefault();
      try { await onSubmit(form); d.close(); d.remove(); }
      catch (x) { const er = form.querySelector('.error'); er.textContent = x.message; er.hidden = false; }
    };
    d.addEventListener('close', () => d.remove());
  }
  function studentDialog(s) {
    dialog(html`<h2 class="h2">${s ? 'Ubah murid' : 'Tambah murid'}</h2>
      <label class="field">Nama penuh<input name="name" required value="${s?.name ?? ''}"></label>
      <label class="field">Kelas<select name="cls">${classes.map(x => html`<option value="${x.id}" ${x.id === cls ? 'selected' : ''}>${x.name}</option>`)}</select></label>
      <label class="field">Jantina<select name="gender"><option value="L" ${s?.gender === 'L' ? 'selected' : ''}>Lelaki</option><option value="P" ${s?.gender === 'P' ? 'selected' : ''}>Perempuan</option></select></label>
      <label class="field">Kaum<select name="race">${RACES.map(r => html`<option ${s?.race === r ? 'selected' : ''}>${r}</option>`)}</select></label>
      ${s ? html`<p class="muted" style="margin:0">Menukar kelas = pindah kelas mulai hari ini. Rekod lama kekal di kelas lama.</p>` : ''}`,
    async f => {
      if (!f.name.value.trim()) throw new Error('Nama diperlukan.');
      await rpc('admin_upsert_student', { p_token: tok, p_id: s?.student_id ?? null, p_name: f.name.value, p_class_id: f.cls.value, p_gender: f.gender.value, p_race: f.race.value });
      toast(s ? 'Murid dikemas kini.' : 'Murid ditambah.'); loadList();
    });
  }
  function classDialog(c) {
    dialog(html`<h2 class="h2">${c ? 'Ubah kelas' : 'Kelas baharu'}</h2>
      <label class="field">Nama kelas<input name="name" required value="${c?.name ?? ''}" placeholder="cth. 2A"></label>
      <label class="field">Tingkatan<select name="form">${[1, 2, 3, 4, 5].map(n => html`<option value="${n}" ${c?.form === n ? 'selected' : ''}>${n}</option>`)}</select></label>
      <label class="field">Susunan<input name="sort" type="number" min="0" max="99" value="${c?.sort ?? 99}"></label>`,
    async f => {
      await rpc('admin_upsert_class', { p_token: tok, p_id: c?.id ?? null, p_form: Number(f.form.value), p_name: f.name.value, p_sort: Number(f.sort.value) });
      classes = await listClasses(); toast('Kelas disimpan.'); draw();
    });
  }

  page.querySelector('[data-add]').onclick = () => studentDialog(null);
  page.querySelector('[data-import]').onclick = () => {
    dialog(html`<h2 class="h2">Import murid dari Excel</h2>
      <p class="muted" style="margin:0">Lajur: <b>NAMA, KELAS, JANTINA (L/P), KAUM (Melayu/Cina/India/Lain-lain)</b>. <a href="#" data-tpl>Muat turun templat</a></p>
      <label class="field">Fail Excel<input type="file" name="file" accept=".xlsx,.xls,.csv" required></label>
      <div data-preview class="muted"></div>`,
    async f => {
      const X = await xlsxLib();
      const wb = X.read(await f.file.files[0].arrayBuffer());
      const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      const norm = r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.trim().toUpperCase(), String(v).trim()]));
      const data = rows.map(norm).filter(r => r.NAMA).map(r => ({ name: r.NAMA, class_name: r.KELAS, gender: r.JANTINA.toUpperCase().startsWith('P') ? 'P' : 'L',
        race: RACES.find(x => x.toLowerCase() === r.KAUM.toLowerCase()) ?? r.KAUM }));
      if (!data.length) throw new Error('Tiada baris dengan NAMA.');
      if (!confirm(`Import ${data.length} murid?`)) throw new Error('Dibatalkan.');
      const n = await rpc('admin_import_students', { p_token: tok, p_rows: data });
      toast(`${n} murid diimport.`); loadList();
    });
    document.querySelector('dialog [data-tpl]').onclick = async e => {
      e.preventDefault(); const X = await xlsxLib(); const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['NAMA', 'KELAS', 'JANTINA', 'KAUM'], ['NAMA PENUH MURID', '1A', 'L', 'Melayu']]), 'Murid');
      X.writeFile(wb, 'Templat_Murid_E-hadir.xlsx');
    };
  };
  loadList();
}
