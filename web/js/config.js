// Konfigurasi awam E-hadir. Kunci "publishable" ini selamat berada di pelayar;
// semua data dilindungi oleh RLS dan fungsi RPC di pelayan.
export const SUPABASE_URL = 'https://fgjhtnpdrjjhplwurulc.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_QoJtY27joENOFj4bvUf5yg_1VljlpAk';
export const EMAIL_DOMAIN = 'ehadir.local';

// ID sekolah → emel dalaman Supabase Auth.
// Jika pengguna menaip emel penuh, guna terus (untuk percubaan dengan akaun sedia ada).
export function idToEmail(id) {
  const v = String(id).trim().toLowerCase();
  return v.includes('@') ? v : `${v}@${EMAIL_DOMAIN}`;
}
