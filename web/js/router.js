// Penghala hash ringkas: #/laluan/:param
const routes = [];
// Parameter yang dikenali mesti ikut format (elak teks pelik dari pautan masuk ke halaman).
const GUARD = {
  id: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  date: /^\d{4}-\d{2}-\d{2}$/,
};
export function route(pattern, load) {
  const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ re, keys, load });
}
export function match(hash) {
  const path = (hash || '#/').replace(/^#/, '') || '/';
  for (const r of routes) {
    const m = path.match(r.re);
    if (!m) continue;
    let params;
    try { params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])); } catch { return null; }
    if (r.keys.some(k => GUARD[k] && !GUARD[k].test(params[k]))) return null;
    return { load: r.load, params, path };
  }
  return null;
}
export const go = path => { location.hash = '#' + path; };
