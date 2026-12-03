// Sambungan Supabase. Semua data melalui RPC (fungsi pelayan).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0'; // versi tetap: kemas kini luar tidak memecahkan app
import { withTimeout, shouldClearAdmin } from './net.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, idToEmail } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'ehadir-auth' },
});

const MESEJ = {
  'Invalid login credentials': 'ID atau kata laluan salah.',
  'bukan akaun sekolah': 'Akaun ini bukan akaun sekolah.',
  'token admin tidak sah': 'Sesi admin tamat. Masukkan PIN semula.',
  'Failed to fetch': 'Tiada sambungan internet.',
};
const bm = m => Object.entries(MESEJ).find(([k]) => (m || '').includes(k))?.[1] ?? m;

export async function signIn(id, password) {
  const { error } = await sb.auth.signInWithPassword({ email: idToEmail(id), password });
  if (error) throw { code: 'auth', message: bm(error.message) };
}
export const signOut = () => sb.auth.signOut();
export async function session() { return (await sb.auth.getSession()).data.session; }

export async function rpc(name, args = {}) {
  // Had 8 saat: talian lemah tidak membuat butang tergantung (kehadiran kekal dalam baris gilir).
  const { data, error } = await withTimeout(sb.rpc(name, args), 8000);
  if (error) {
    const e = { code: error.code, message: bm(error.message) };
    if (shouldClearAdmin(error.message, args.p_token, sessionStorage.getItem('ehadir_admin_token'))) sessionStorage.removeItem('ehadir_admin_token');
    if (error.message?.includes('PIN lalai')) { sessionStorage.setItem('ehadir_force_pin', '1'); e.message = 'Tukar PIN admin asal dahulu (Admin → Tetapan).'; }
    throw e;
  }
  return data;
}

// Jenama (logo + nama sekolah), disimpan dalam cache untuk paparan pantas & luar talian.
export function cachedBranding() { try { return JSON.parse(localStorage.getItem('ehadir_branding')) || {}; } catch { return {}; } }
export async function loadBranding() {
  try { const b = await rpc('get_branding'); localStorage.setItem('ehadir_branding', JSON.stringify(b)); applyIcon(b); return b; }
  catch { return cachedBranding(); }
}
export function applyIcon(b) {
  if (!b?.logo_data_url) return;
  let l = document.querySelector('link[rel="apple-touch-icon"]');
  if (l) l.href = b.logo_data_url;
  const manifest = { name: 'E-hadir', short_name: 'E-hadir', start_url: location.href.split('#')[0], display: 'standalone',
    background_color: '#13294B', theme_color: '#13294B', icons: [{ src: b.logo_data_url, sizes: '256x256', type: 'image/png', purpose: 'any' }] };
  const m = document.querySelector('link[rel="manifest"]');
  if (m) m.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }));
}

export const adminToken = () => sessionStorage.getItem('ehadir_admin_token');
export const setAdminToken = t => (t ? sessionStorage.setItem('ehadir_admin_token', t) : sessionStorage.removeItem('ehadir_admin_token'));

// Senarai kelas aktif (dibenarkan oleh RLS untuk akaun sekolah).
export async function listClasses() {
  try {
    const { data, error } = await sb.from('classes').select('id,name,form,sort').eq('active', true).order('form').order('sort');
    if (error) throw error;
    localStorage.setItem('ehadir_classes', JSON.stringify(data));
    return data;
  } catch { try { return JSON.parse(localStorage.getItem('ehadir_classes')) || []; } catch { return []; } }
}
