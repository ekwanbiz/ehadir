# Sediakan sandaran Google Sheet (sekali sahaja, ±10 minit)

Sheet kehadiran asal sekolah **tidak disentuh langsung**. Skrip ini mencipta 5 fail baharu (F1–F5) dalam Drive akaun yang menjalankannya.

1. Dalam Google Drive, cipta Google Sheet kosong bernama **E-hadir Kawalan**.
2. Buka **Extensions → Apps Script**. Padam kod contoh, tampal seluruh isi `gas/dist/Kod.gs`, tekan Simpan.
3. Di kiri, **Project Settings** (ikon gear):
   - tandakan *Show "appsscript.json"*, buka fail itu dan gantikan dengan isi `gas/appsscript.json`;
   - di **Script Properties**, tambah 3 baris:
     - `SUPABASE_URL` = alamat projek Supabase
     - `SUPABASE_ANON_KEY` = kunci publishable
     - `SYNC_SECRET` = kod dari app: **Admin → Tetapan → Kod sandaran → Jana kod baharu**
4. Kembali ke Sheet, muat semula. Menu **E-hadir** muncul. Jalankan ikut turutan:
   1. *Semak tetapan* (kali pertama Google minta kebenaran: tekan Allow)
   2. *Sediakan template F1–F5* (±5–10 minit; ia menyambung sendiri jika lama)
   3. *Pasang sandaran harian 8 malam*
5. *Senarai fail F1–F5* memberi pautan kelima-lima fail. Kongsikan dengan guru (Editor) untuk kegunaan semasa app down.

## Jika app down
- Guru tanda terus dalam fail F1–F5 (tab kelas, lajur tarikh hari itu). Lajur hari ini berwarna kuning.
- Bila app pulih, admin buka **E-hadir Kawalan → E-hadir → Hantar balik ke app**.
- Jika tanda dalam Sheet berbeza dengan app, ia masuk ke **Admin → Konflik** untuk dipilih.

## Nota
- Setiap tahun baharu, skrip mencipta set F1–F5 baharu secara automatik pada sandaran pertama Januari. Fail tahun lepas kekal tanpa diubah.
- *Hantar balik ke app* menunjukkan senarai dahulu (kelas, tarikh, bilangan tidak hadir). Tanda ⚠ = kurang separuh kelas bertanda hadir: semak sebelum tekan Yes.
- Sandaran malam tidak memasukkan tanda Sheet ke app secara automatik. Jika tanda Sheet berbeza dengan app untuk hari yang sama, ia dihantar ke Konflik sebelum Sheet dikemas kini.
- Lajur kelabu = hujung minggu / cuti. Google memberi amaran jika disunting.
- Lajur tersembunyi selepas 31 Dis menyimpan ID murid. Jangan padam atau susun semula baris murid.
- Jika sandaran gagal, e-mel amaran dihantar ke e-mel dalam Admin → Tetapan.
