// Pembantu rangkaian (tulen, boleh diuji).
export function withTimeout(promise, ms) {
  let t;
  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(t)), // sb.rpc hanya "thenable", bukan Promise
    new Promise((_, rej) => { t = setTimeout(() => rej({ code: 'timeout', message: 'Tiada sambungan internet (talian lemah).' }), ms); }),
  ]);
}
// Buang token admin hanya jika ralat datang daripada token yang sedang digunakan.
export const shouldClearAdmin = (msg, sentToken, currentToken) =>
  !!(msg || '').includes('token admin tidak sah') && !!sentToken && sentToken === currentToken;
