// Gabung semua fail gas/src menjadi satu fail untuk ditampal ke Apps Script (Extensions → Apps Script).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const files = ['sheetModel.js', 'Supabase.gs', 'Template.gs', 'Backup.gs', 'Menu.gs'];
const out = '// E-hadir Kawalan — jana oleh scripts/build-gas.mjs. Jangan sunting; sunting gas/src.\n\n' +
  files.map(f => `// ===== ${f} =====\n` + readFileSync(`gas/src/${f}`, 'utf8')).join('\n');
mkdirSync('gas/dist', { recursive: true });
writeFileSync('gas/dist/Kod.gs', out);
console.log('gas/dist/Kod.gs', out.length, 'bytes');
