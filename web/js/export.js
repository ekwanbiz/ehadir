// Muat turun laporan Excel / PDF. Pustaka dimuat bila perlu sahaja.
const load = src => new Promise((res, rej) => {
  if (document.querySelector(`script[src="${src}"]`)) return res();
  const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Gagal memuat pustaka. Semak internet.'));
  document.head.appendChild(s);
});
const XLSX_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
export async function xlsxLib() { await load(XLSX_SRC); return window.XLSX; }

export async function toXlsx(sheets, filename) {
  const X = await xlsxLib();
  const wb = X.utils.book_new();
  sheets.forEach(s => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(s.rows), s.name.slice(0, 31)));
  X.writeFile(wb, filename);
}

export async function toPdf({ title, subtitle, head, body }, filename) {
  await load('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  await load('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
  const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFontSize(15); doc.text(title, 40, 50);
  doc.setFontSize(10); doc.setTextColor(90); doc.text(subtitle || '', 40, 68);
  doc.autoTable({ head: [head], body, startY: 84, styles: { fontSize: 9 }, headStyles: { fillColor: [19, 41, 75] } });
  doc.save(filename);
}
