// Sheet palsu yang cukup untuk menjalankan skrip E-hadir dalam Node (tanpa Google).
const chain = (target) => new Proxy(target, { get: (t, k) => (k in t ? t[k] : () => proxyNoop) });
const proxyNoop = new Proxy(function () {}, { get: () => () => proxyNoop, apply: () => proxyNoop });

function makeSheet(name) {
  const cells = new Map(); // "r,c" -> value
  const key = (r, c) => r + ',' + c;
  const sh = {
    name, maxRows: 1000, maxCols: 26, hidden: new Set(),
    getName: () => sh.name,
    getMaxColumns: () => sh.maxCols, getMaxRows: () => sh.maxRows,
    insertColumnsAfter: (_, n) => { sh.maxCols += n; }, insertRowsAfter: (_, n) => { sh.maxRows += n; },
    deleteRows: (r, n) => { sh.maxRows -= n; }, deleteColumns: (c, n) => { sh.maxCols -= n; },
    hideColumns: (c) => sh.hidden.add(c),
    clear: () => cells.clear(),
    get: (r, c) => cells.get(key(r, c)),
    getProtections: () => [],
    protect: () => chain({ setUnprotectedRanges: () => proxyNoop }),
    getRange(r, c, nr = 1, nc = 1) {
      if (r < 1 || c < 1 || r + nr - 1 > sh.maxRows || c + nc - 1 > sh.maxCols) throw new Error(`julat luar had ${r},${c},${nr},${nc} pada ${sh.name}`);
      const set = (vals) => {
        if (vals.length !== nr || vals.some(row => row.length !== nc)) throw new Error(`saiz tidak padan ${nr}x${nc} vs ${vals.length}x${vals[0]?.length}`);
        vals.forEach((row, i) => row.forEach((v, j) => cells.set(key(r + i, c + j), v)));
        return rng;
      };
      const rng = chain({
        setValues: set, setFormulas: set,
        setValue: (v) => set([[v]]),
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = cells.get(key(r + i, c + j)); return v === undefined ? '' : v; })),
        insertCheckboxes: () => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) cells.set(key(r + i, c + j), false); return rng; },
        setBackgrounds: (b) => { if (b.length !== nr || b[0].length !== nc) throw new Error('saiz latar'); return rng; },
      });
      return rng;
    },
  };
  return chain(sh);
}

function makeSpreadsheet(id, title) {
  const sheets = [makeSheet('Sheet1')];
  const ss = {
    id, title, sheets, tz: 'America/New_York',
    setSpreadsheetTimeZone: (z) => { ss.tz = z; }, getSpreadsheetTimeZone: () => ss.tz,
    getId: () => id,
    getSheets: () => sheets.slice(),
    getSheetByName: (n) => sheets.find(s => s.getName() === n) || null,
    insertSheet: (n) => { if (ss.getSheetByName(n)) throw new Error('tab sudah wujud ' + n); const s = makeSheet(n); sheets.push(s); return s; },
    deleteSheet: (s) => sheets.splice(sheets.indexOf(s), 1),
    getNumSheets: () => sheets.length,
  };
  return chain(ss);
}

export function createGas({ rpc, today, uiAnswer = 'YES', lockOk = true }) {
  let env;
  const files = new Map(); const props = new Map(); const mails = []; const alerts = []; const triggers = [];
  let n = 0;
  const g = {
    module: { exports: {} }, console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)), deleteProperty: k => props.delete(k) }) },
    SpreadsheetApp: {
      create: (t) => { const ss = makeSpreadsheet('file' + (++n), t); files.set(ss.getId(), ss); return ss; },
      openById: (id) => files.get(id),
      getUi: () => ({ alert: (a, b, btn) => { alerts.push(b === undefined ? a : a + '\n' + b); return btn ? env.uiAnswer : 'OK'; }, ButtonSet: { YES_NO: 'YES_NO' }, Button: { YES: 'YES', NO: 'NO' } }),
      getActive: () => null,
      newConditionalFormatRule: () => proxyNoop,
      ProtectionType: { SHEET: 'SHEET' },
    },
    ScriptApp: {
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: (t) => { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); },
      newTrigger: (fn) => { const spec = { fn, kind: 'once' }; const b = chain({
        timeBased: () => b, after: (ms) => { spec.after = ms; return b; }, everyDays: () => { spec.kind = 'daily'; return b; },
        create: () => { const t = { ...spec, getHandlerFunction: () => fn, getUniqueId: () => 'u' + (++n) }; triggers.push(t); return t; } }); return b; },
    },
    LockService: { getScriptLock: () => ({ tryLock: () => env.lockOk, releaseLock: () => {} }) },
    MailApp: { sendEmail: (to, s, b) => mails.push({ to, s, b }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@test' }) },
    Utilities: { formatDate: () => today },
    Logger: { log: () => {} },
    UrlFetchApp: { fetch: (url, opt) => { const name = url.split('/').pop(); const body = rpc(name, JSON.parse(opt.payload)); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(body) }; } },
  };
  env = { g, files, props, mails, alerts, triggers, uiAnswer, lockOk };
  return env;
}
