# E-hadir

App kehadiran murid satu sekolah (Tingkatan 1–5). Guru waktu pertama tanda sekali sehari; admin (PIN) melihat analisis penuh. Sandaran harian 8 malam ke Google Sheet sebagai pelan kecemasan jika app down.

- **App:** folder `web/` (dipasang automatik ke GitHub Pages bila ujian lulus)
- **Pangkalan data:** Supabase, `supabase/migrations/`
- **Sandaran Google Sheet:** `gas/` — langkah pemasangan di `docs/setup-sheet.md`
- **Reka bentuk:** `docs/superpowers/specs/`

Ujian: `npx vitest run` · `bash scripts/test-db.sh` · `python3 tests/e2e/smoke.py`
