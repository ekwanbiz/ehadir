# Panduan setup E-hadir (untuk cikgu)

Projek Supabase **e-hadir** sudah dicipta (rantau Singapore).

## 1. Hidupkan login ID + kata laluan
1. Buka https://supabase.com/dashboard → projek **e-hadir**.
2. **Authentication → Sign In / Providers → Email**: pastikan **Enable Email provider** hidup.
3. Matikan **Confirm email** (kita guna ID sekolah, bukan emel sebenar). Tekan **Save**.

## 2. Cipta akaun sekolah
1. **Authentication → Users → Add user → Create new user**.
2. Email: `sekolah@ehadir.local`
3. Password: kata laluan sekolah pilihan cikgu (sekurang-kurangnya 8 aksara).
4. Tandakan **Auto Confirm User**, kemudian **Create user**.

Guru akan log masuk dengan **ID: `sekolah`** dan kata laluan tadi.
Kata laluan boleh ditukar kemudian dalam app (Admin → Tetapan).

> Jangan kongsi kata laluan dalam chat. Cikgu sahaja yang menaipnya di dashboard.
