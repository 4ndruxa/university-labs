// Посилання на PDF-звіти лабораторних робіт.
// Файл у public/reports/ → 'reports/назва.pdf'; зовнішній файл → повна адреса https://…
// Порожній рядок — кнопка «Звіт ще не готовий».
export const REPORTS: Record<string, string> = {
  'maid/lab1': 'reports/maid-lab1.pdf',
  'maid/lab2': 'reports/maid-lab2.pdf',
  'maid/lab3': 'reports/maid-lab3.pdf',
  'maid/lab4': '',
  'maid/lab5': 'reports/maid-lab5.pdf',
  'maid/lab6': '',
  'maid/sr': 'reports/maid-sr.pdf',
  'tnps/pr1': 'reports/tnps-pr1.pdf',
  'tnps/pr2': 'reports/tnps-pr2.pdf',
  'tnps/lr2': 'reports/tnps-lr2.pdf',
  'tnps/pr3': 'reports/tnps-pr3.pdf',
  'tnps/pr4': 'reports/tnps-pr4.pdf',
  'tnps/lr3': 'reports/tnps-lr3.pdf',
  'tnps/kpiz': 'reports/tnps-kpiz.pdf',
  'usr/tm': 'reports/usr-tm.pdf',
}
