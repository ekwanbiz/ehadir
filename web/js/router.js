// Penghala hash ringkas: #/laluan/:param
const routes = [];
export function route(pattern, load) {
  const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ re, keys, load });
}
export function match(hash) {
  const path = (hash || '#/').replace(/^#/, '') || '/';
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) return { load: r.load, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])), path };
  }
  return null;
}
export const go = path => { location.hash = '#' + path; };
