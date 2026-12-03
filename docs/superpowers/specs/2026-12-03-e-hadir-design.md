# E-hadir — Dokumen Reka Bentuk

Tarikh: 3 Disember 2026
Status: **Diluluskan cikgu (3 Dis 2026)**

## 1. Tujuan

E-hadir ialah app untuk mengambil kehadiran murid **satu sekolah**, sekali sehari. Kehadiran diambil oleh guru yang masuk ke kelas pada waktu pertama. App ini mesti cepat, kemas dan membawa identiti sekolah.

Kebimbangan utama cikgu ialah app akan **down**. Sebab itu setiap hari data akan di-backup ke Google Sheet. Kalau app down, guru boleh terus mengambil kehadiran dalam Google Sheet, dan apabila app pulih, data tersebut dibawa balik ke dalam app.

## 2. Matlamat, bukan matlamat, anti-matlamat

**Matlamat**
- Guru boleh mengambil kehadiran satu kelas dalam masa kurang 1 minit menggunakan telefon.
- Admin mendapat analisis dan laporan kehadiran untuk kegunaan dalaman sekolah.
- Kehadiran tidak tergendala walaupun app down, kerana Google Sheet menjadi pelan kecemasan.

**Bukan matlamat**
- Akaun peribadi guru, atau rekod tentang siapa yang menandakan kehadiran.
- Laporan dalam format rasmi luar (APDM/PPD). Laporan hanya untuk dalam sekolah.
- Kehadiran setiap waktu pembelajaran. Kehadiran diambil sekali sehari sahaja.

**Anti-matlamat** (gagal walaupun "berfungsi")
- Rupa yang serabut dan bersemak, atau terlalu banyak skrin dan langkah.
- Data dalam Sheet hilang atau bercanggah tanpa disedari semasa dibawa balik ke app.
- Guru biasa boleh mengubah senarai murid atau melihat paparan admin.

## 3. Keputusan cikgu

### 3.1 Login
- **Satu ID sekolah dan satu kata laluan** dikongsi oleh semua guru (tidak lagi menggunakan login DELIMa/Google — keputusan cikgu 3 Dis). Guru log masuk sekali, dan app mengingatnya sehingga guru log keluar. Admin boleh menukar kata laluan sekolah (selepas PIN).
- App **tidak** merekod siapa yang menandakan kehadiran. Cikgu akan menyemak sendiri dengan jadual waktu.
- **Paparan admin dikunci dengan PIN** yang hanya diketahui pentadbir, di atas login yang sama. PIN boleh ditukar.

### 3.2 Ambil kehadiran
- Satu rekod untuk setiap kelas setiap hari, diambil oleh guru waktu pertama.
- Mana-mana guru boleh memilih mana-mana kelas.

### 3.3 Senarai murid
- Hanya admin (selepas memasukkan PIN) boleh menambah, mengubah atau memadam murid.
- Setiap murid mempunyai: nama, kelas, jantina, kaum.

### 3.4 Analisis
- **Admin (penuh):** peratus hadir, bilangan, dan lain-lain yang logik. Lihat 4.4.
- **Semua guru (tab Analisis):** bahagian Kehadiran (jumlah sahaja) dan bahagian Murid (bilangan murid mengikut jantina dan kaum bagi setiap kelas). Lihat 4.2.

### 3.5 Backup ke Google Sheet
- **Sekali sehari, pukul 8:00 malam** (waktu Malaysia).
- Cikgu menerima akibatnya: kehadiran yang dihantar pada hari yang sama sebelum app down belum ada dalam Sheet, jadi guru perlu menandakannya semula dalam Sheet.
- Semasa app down, guru **mengambil kehadiran terus dalam Sheet** (pilihan B). Selepas app pulih, data dibawa balik ke app.

### 3.6 Teknologi
- **Supabase** (pelan berbayar, dilanggan cikgu) sebagai pangkalan data utama dan login (Supabase Auth, emel + kata laluan; ID sekolah dipetakan secara dalaman kepada satu emel tetap). Projek tidak di-pause dan ada backup harian Supabase, manakala Google Sheet kekal sebagai pelan kecemasan.
- Simpanan data: **hanya murid tidak hadir** + satu rekod "kelas sudah diambil" setiap kelas setiap hari; murid tiada rekod = hadir. Anggaran ~20–30 MB setahun *(keputusan Claude)*.
- **GitHub** untuk kod dan hosting frontend (GitHub Pages).
- **Google Apps Script** dalam Sheet yang disimpan di Drive **akaun DELIMa sekolah** (cadangan Claude, supaya Sheet kekal milik sekolah; boleh ditukar ke akaun Google lain), untuk backup dan untuk membawa data balik ke app.

### 3.7 Rupa
- Bahagian atas app memaparkan **logo + "E-hadir"**, dengan **nama sekolah** sebagai baris kecil di bawahnya (skrin utama telefon, login, menu sisi dashboard dan tajuk laporan Excel/PDF). **Admin mengisi nama sekolah dan memuat naik logo sekolah** dalam paparan admin (disimpan dalam tetapan pangkalan data sebagai imej kecil ≤ 300 KB). Logo yang sama digunakan sebagai ikon app di skrin utama telefon. Sebelum logo dimuat naik, ruang logo dibiarkan kosong.
- Tidak bersemak, dengan UX yang sangat lancar.
- **Dua paparan:** telefon (guru menanda kehadiran) dan **dashboard web untuk komputer** (analisis dan admin). Pada skrin lebar, app memaparkan menu sisi biru tua (Hari ini, Analisis kehadiran, Murid, Perlu perhatian, Urus murid & kelas, Hari cuti, Log perubahan, Tetapan) dengan kad angka, carta, senarai dan jadual dalam satu skrin. Rujukan: artboard "Dashboard web (komputer) · A".
- **Arah rupa dipilih: A "Lencana"**: biru tua #13294B, emas #E3A92B, latar #F4F1EA, hijau hadir #1F7A4D, jingga tidak hadir #B4430E, fon Bricolage Grotesque. Rujukan skrin: https://claude.ai/artifact/HzcYM55iYgpmhre4LCMPoZ (Utama, Tanda, Panel sebab, Siap, Ringkasan).

## 4. Reka bentuk

### 4.1 Login
Skrin login: logo, "E-hadir", medan **ID sekolah** dan **Kata laluan**, dan butang "Log masuk". Tiada login Google/DELIMa, jadi risiko sekatan DELIMa tidak lagi wujud.

### 4.2 Skrin guru (telefon dahulu)
1. **Login:** logo sekolah, "E-hadir", medan ID sekolah dan kata laluan, dan butang "Log masuk".
2. **Utama:** tarikh hari ini dan kad besar untuk setiap kelas, dikumpulkan mengikut tingkatan. Setiap kad menunjukkan status: ✓ hijau "28/30 · 7:52" jika sudah diambil, atau "belum".
3. **Tanda kehadiran:** semua murid secara lalai bertanda **hadir**. Di bahagian atas ada butang **"✓ Semua hadir"** (sekali tekan, semua murid kembali hadir). Guru hanya mengetik murid yang tidak hadir. Butang besar "Hantar" diletakkan di bawah, dengan kiraan langsung seperti "28 hadir · 2 tidak hadir".
4. **Siap:** "Siap ✓ 28/30 hadir · 7:52 pagi", kemudian kembali ke skrin utama.
5. **Analisis** (tab kedua, dahulu dipanggil "Ringkasan"). Tab ini ada dua bahagian: **Kehadiran** dan **Murid**. Bahagian **Kehadiran**: pemilih tempoh yang sama, **Hari / Minggu / Bulan / Pilih tarikh**, dan pemilih skop **Semua sekolah / Tingkatan / Kelas**. Carta dipaparkan ikut skop: Semua memaparkan mengikut tingkatan, Tingkatan memaparkan mengikut kelas, dan Kelas memaparkan mengikut hari. Bahagian **Murid**: guru memilih satu tingkatan (T1–T5), lalu jadual memaparkan setiap kelas dalam tingkatan itu dengan jumlah murid, lelaki (L), perempuan (P) dan kaum (Melayu, Cina, India, Lain-lain), berserta baris jumlah keseluruhan tingkatan. Paparan termasuk peratus hadir sekolah untuk tempoh tersebut, kelas yang sudah dan belum diambil, carta peratus hadir mengikut skop, dan **jumlah sahaja** (murid, purata hadir, tidak hadir). Pecahan kaum dan jantina **tidak** dipaparkan di bahagian Kehadiran.

Jika kelas sudah diambil hari ini, app akan memaparkan "Sudah diambil pada 7:52". Guru masih boleh membetulkannya, dan masa kemas kini terakhir akan disimpan. *(Keputusan pembina/Claude.)*

### 4.3 Status kehadiran
Cikgu mahu **sebab tidak hadir**. Senarai sebab yang ditetapkan cikgu: **1. Sakit, 2. Masalah pengangkutan, 3. Urusan keluarga, 4. Tanpa sebab, 5. Lain-lain.** Murid yang menyertai program sekolah **ditanda hadir sahaja**, tanpa rekod berasingan (keputusan cikgu, supaya mudah). Cara tanda (disahkan cikgu): guru ketik nama murid, lalu **pop kecil** muncul betul-betul di bawah nama itu dengan 6 butang kecil (Sakit, Pengangkutan, Urusan keluarga, Tanpa sebab, Lain-lain, ✓ Hadir). **Satu ketikan** memilih sebab dan menutup pop; tiada butang Simpan. Tujuannya supaya pantas, kerana guru masih perlu mengisi IDME selepas itu; untuk "Lain-lain", **tidak perlu** menulis sebab (catatan tidak wajib; keputusan cikgu 3 Dis). *(Keputusan Claude: jika guru belum tahu sebab, murid boleh ditanda tidak hadir tanpa sebab dan dipaparkan "Belum diisi". Sebab boleh dikemas kini kemudian dari skrin kelas tersebut. Hanya "Tanpa sebab" dan "Belum diisi" dikira dalam "murid perlu perhatian".)* Sheet kekal dengan kotak semak hadir/tidak hadir sahaja, dan sebab hanya disimpan dalam app.

### 4.4 Paparan admin (selepas PIN)
- **Hari ini:** peratus hadir sekolah, senarai kelas yang belum mengambil kehadiran, dan senarai murid yang tidak hadir hari ini.
- **Ikut tempoh**: pemilih tempoh **Hari / Minggu / Bulan / Pilih tarikh** (julat tarikh sendiri), dan pemilih skop **Semua sekolah / Tingkatan / Kelas**. Paparan termasuk peratus hadir mengikut kelas dan mengikut tingkatan, serta carta trend.
- **Murid perlu perhatian:** tidak hadir N hari berturut-turut ATAU jumlah hari tidak hadir ≥ M. Nilai N dan M boleh ditetapkan oleh admin.
- **Rekod seorang murid:** sejarah kehadiran murid tersebut.
- **Muat turun laporan:** Excel dan PDF.
- **Urus murid:** tambah, ubah, pindah kelas, dan padam. Padam ialah *soft delete*, iaitu murid disembunyikan tetapi rekod lamanya kekal. Murid juga boleh dimuat naik secara pukal daripada fail Excel.
- **Urus kelas:** tambah, ubah nama dan susun kelas.
- **Tukar PIN admin** dan **tukar kata laluan sekolah**.
- **Muat naik logo sekolah** dan **isi nama sekolah**.
- **Konflik bawa balik:** senarai rekod yang bercanggah antara app dan Sheet, supaya admin boleh memilih yang betul (lihat 4.6).

### 4.5 Backup (8 malam setiap hari) — berdasarkan template sekolah
Asasnya ialah format fail "F2 - KEHADIRAN" yang sedang digunakan sekolah.

**PENTING:** Google Sheet kehadiran sekolah yang sedia ada (pautan yang cikgu kongsi) **tidak boleh diubah langsung**. Jangan tulis apa-apa ke dalamnya dan jangan sambungkan skrip kepadanya. Jika perlu menggunakannya, **buat salinan (Make a copy)** dan bekerja hanya pada salinan tersebut. Fail Sheet E-hadir ialah salinan atau fail baharu yang mengikut format ini, dan fail asal sekolah kekal seperti sedia ada. Cikgu membenarkan **penambahbaikan**, dengan syarat dua perkara utama kekal: **cara tanda (kotak semak ✓ = hadir)** dan **susunan ikut tarikh (satu lajur bagi setiap hari, Jan hingga Dis)**.

Cadangan penambahbaikan *(keputusan Claude, boleh dibuang)*:
- Lajur hujung minggu dan hari cuti (diambil daripada senarai cuti dalam app) **dikelabukan dan dikunci**, supaya kotak tidak boleh tersilap ditanda. Ini membetulkan masalah "BIL TIDAK HADIR" negatif.
- "BIL SEPATUT HADIR" dan tajuk seperti "JAN (15)" dikira **automatik** daripada hari sekolah, bukan ditaip.
- Lajur BIL dan NAMA dikunci, supaya nama murid tidak terubah.
- Lajur hari ini diserlahkan semasa dibuka, supaya guru terus nampak tempat untuk menanda.
- Murid yang berpindah keluar ditanda kelabu, bukan dipadam, supaya jumlah lama kekal betul.

Struktur:
- **Satu fail Google Sheet bagi setiap tingkatan** (F1–F5 KEHADIRAN). Dalam setiap fail ada **satu tab bagi setiap kelas** (contoh F2: 2KAA, 2A–2R, iaitu 18 kelas dengan 27–35 murid setiap kelas), serta tab **RUMUSAN KEHADIRAN**.
- Tab kelas: BIL, NAMA, kemudian satu lajur bagi setiap hari dari **Jan hingga Dis** (baris bulan, tarikh dan hari). Setiap sel ialah **kotak semak** (✓ = hadir). Di bawah senarai murid ada baris JUMLAH HADIR, PERATUS HADIR dan NAMA GURU, diikuti blok bulanan untuk setiap murid (JUM HADIR, BIL SEPATUT HADIR, BIL TIDAK HADIR, dengan bilangan hari sekolah dalam tajuk seperti "JAN (15)").
- Tab RUMUSAN: jumlah hadir harian bagi setiap kelas, jumlah dan peratus harian, mingguan dan bulanan, serta bilangan murid bagi setiap kelas setiap hari.
- Skrip menanda kotak semak pada lajur tarikh. Penambahbaikan di atas diletakkan sekali sahaja masa template disediakan. App tidak merekod nama guru, jadi baris NAMA GURU dibiarkan kosong dan boleh diisi secara manual jika mahu.
- Skrip dijalankan setiap hari antara pukul 8 dan 9 malam dan menulis semula bulan semasa. Jika satu malam terlepas, larian malam berikutnya akan membetulkannya.
- Murid baharu atau murid yang bertukar kelas: skrip menambah baris murid baharu di hujung senarai, sama seperti cara manual sekarang *(keputusan Claude)*.
- Skrip mengesan baris murid melalui **lajur ID tersembunyi** (nama boleh berulang dalam satu kelas), dan lajur melalui tarikh. Dengan cara ini, jika baris disusun semula, data tidak tersalah tempat *(keputusan Claude)*.

### 4.6 Bawa balik ke app (selepas app down)
- Sheet mempunyai menu **"E-hadir → Hantar balik ke app"**, yang ditekan oleh admin selepas app pulih.
- Skrip menghantar rekod Sheet ke Supabase untuk tarikh dan kelas yang **kosong** dalam app.
- Jika kelas dan tarikh yang sama ada dalam app **dan** dalam Sheet dengan nilai berbeza, rekod tersebut tidak ditimpa. Rekod itu dimasukkan ke dalam senarai konflik untuk dipilih oleh admin dalam paparan admin.

### 4.7 Keselamatan
- Oleh kerana semua guru berkongsi satu akaun, Supabase RLS hanya membenarkan akaun sekolah yang ditetapkan (dan akaun servis Apps Script).
- **PIN admin mesti disahkan di pelayan** (fungsi RPC atau Edge Function), bukan di frontend sahaja. Semua tindakan admin, seperti mengubah murid atau memuat turun senarai nama, mesti melalui laluan yang memerlukan PIN. *(Keputusan Claude.)*
- PIN disimpan dalam bentuk *hash*.
- Disarankan supaya kata laluan akaun sekolah dan PIN ditukar setiap penggal.

## 5. Pendekatan yang dipertimbangkan (backup dan bawa balik)

| | Cara | Kelebihan | Kelemahan |
|---|---|---|---|
| **A — dipilih** | Apps Script dalam Sheet menarik data dari Supabase mengikut jadual | Paling ringkas, semua di satu tempat, dan membaiki diri sendiri | Sheet ketinggalan sehingga backup seterusnya |
| B | App menghantar ke Supabase dan Sheet serentak | Sheet sentiasa terkini | Butang Hantar lebih perlahan, dan dua salinan boleh berbeza tanpa disedari |
| C | Supabase menolak data ke Sheet (webhook) | Terkini, dan guru tidak merasa lambat | Lebih banyak bahagian yang boleh rosak, dan kegagalan tidak disedari |

Cikgu memilih A, dengan jadual **sekali sehari pada pukul 8 malam**. Claude mencadangkan setiap 5 minit, tetapi cikgu memilih sekali sehari.

### 4.11 Tambahan versi pertama (dipersetujui cikgu)
1. **Mod luar talian.** Jika tiada internet, guru masih boleh menanda dan menekan Hantar. Rekod disimpan dalam telefon, dan app memaparkan "Belum dihantar, akan dihantar automatik". Apabila internet kembali, rekod dihantar sendiri. Jika rekod yang sama sudah diubah oleh guru lain semasa luar talian, rekod dengan masa tanda yang lebih lewat digunakan *(keputusan Claude)*.
2. **Amaran backup gagal.** Jika backup pukul 8 malam gagal, emel dihantar ke akaun DELIMa sekolah atau ke emel admin yang ditetapkan.
3. **Pasang di skrin utama (PWA).** Ikon E-hadir boleh dipasang di telefon dan dibuka seperti app biasa, dengan logo sekolah. Ciri ini juga diperlukan untuk mod luar talian.

4. **Isi kehadiran tarikh lepas (admin).** Admin memilih tarikh lepas dan kelas, lalu mengisi atau membetulkan kehadiran. Hari cuti dan hujung minggu tidak boleh dipilih.
5. **Kunci rekod lama.** Rekod yang berusia lebih 7 hari hanya boleh diubah oleh admin. Guru biasa hanya boleh mengubah rekod hari ini hingga 7 hari ke belakang *(nilai 7: keputusan Claude, boleh diubah dalam tetapan)*.
6. **Log perubahan.** Setiap tindakan (hantar, ubah, isi tarikh lepas, bawa balik dari Sheet, tindakan admin) direkodkan bersama masa, kelas, murid, nilai lama, nilai baharu dan sumber (app / luar talian / Sheet / admin). Log ini hanya boleh dibaca oleh admin dan tidak boleh diubah.
7. **Carian murid pantas (admin).** Admin menaip sebahagian nama untuk melihat kelas dan rekod kehadiran murid tersebut.
8. **Status sistem (admin).** Dipaparkan: masa backup terakhir dan sama ada berjaya. Amaran merah dipaparkan jika backup terakhir lebih 26 jam yang lalu.

**Kemudian (bukan versi pertama):** kesan corak tidak hadir, notifikasi ibu bapa, butang "Kongsi ke WhatsApp" untuk senarai kelas yang belum mengambil kehadiran, dan surat amaran automatik.

### 4.12 Data dummy
- Cikgu meminta **data dummy penuh** untuk seluruh sekolah: Tingkatan 1–5, dengan kelas mengikut corak F2 (xKAA, xA–xN, xOP, xP, xR) dan 27–35 murid setiap kelas.
- Setiap murid mempunyai nama penuh gaya Malaysia (contohnya bin/binti, a/l, a/p), jantina, dan kaum (Melayu, Cina, India, Lain-lain), dengan campuran yang realistik.
- Data dummy turut merangkumi rekod kehadiran contoh dari awal tahun hingga kini, supaya analisis boleh diuji.
- Semua data dummy **ditanda sebagai dummy** dan boleh dipadam sekali gus (contohnya melalui butang "Padam semua data dummy" dalam paparan admin, atau melalui skrip). **Cikgu akan memadamnya sendiri** *(cara padam: keputusan Claude)*.

### 4.8 Hari persekolahan
- Sekolah di **Selangor**. Hujung minggu ialah Sabtu dan Ahad, dan hari ini tidak dikira.
- Admin boleh **menanda hari cuti** dalam app, sama ada satu hari atau julat tarikh (cuti umum, cuti penggal, cuti peristiwa). Hari cuti tidak dikira dalam peratus, dalam "berturut-turut", atau dalam "kelas belum diambil".

### 4.9 Skop tahun dan saiz
- **Tahun semasa sahaja.** Laporan tidak perlu memaparkan tahun lepas. Setiap rekod kehadiran tetap menyimpan kelas murid pada hari itu, supaya pindah kelas tidak mengubah laporan lama *(keputusan Claude)*.
- Saiz: **Tingkatan 1–5, kira-kira 650 murid setiap tingkatan (~3,250 murid)**. F2 mempunyai 18 kelas. Backup ditulis bulan semasa sahaja, supaya tidak melebihi had masa Apps Script *(keputusan Claude)*.

### 4.10 Sheet semasa app down
- Guru menanda kehadiran **sama seperti sekarang**, iaitu dengan menanda kotak semak bagi murid yang hadir. Tiada perubahan pada cara kerja.
- Semasa membawa data balik ke app, sesuatu lajur dianggap "diambil" jika sekurang-kurangnya satu kotak bertanda. Lajur yang semuanya kosong dianggap belum diambil atau hari cuti, jadi tidak dibawa ke app *(keputusan Claude)*.
- Backup pukul 8 malam **tidak menimpa** lajur yang diisi guru semasa app down (lajur yang tiada rekod dalam app) *(keputusan Claude)*.
- Nota: dalam fail sedia ada, ada murid yang "BIL TIDAK HADIR" bernilai negatif (contohnya -1), kerana kotak ditanda pada hari bukan sekolah. Masalah ini diselesaikan dengan mengunci lajur cuti (4.5).

## 6. Soalan terbuka

Tiada.

## 7. Diserahkan kepada pembina
- Struktur jadual Supabase yang tepat, dan cara import Excel.
- Pilihan perpustakaan carta dan penjana PDF.
- Butiran visual kecil, mengikut artboard arah A.
