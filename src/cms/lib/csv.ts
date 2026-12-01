// CSV for spreadsheets (Excel, Google Sheets, Numbers). Every cell is quoted, with inner quotes doubled, so commas and line breaks
// stay inside their cell; rows end in \r\n; the file starts with a UTF-8 byte order mark so Excel reads accents right.
//
// Formula injection (OWASP "CSV Injection"): a spreadsheet runs a cell that starts with = + - @ (or a tab or a carriage return
// followed by one) as a formula, which can run commands or send data elsewhere when the file is opened. Contact messages come from a
// public form, so any such cell gets a leading apostrophe: the spreadsheet then shows it as text.

const FORMULA_START = /^[=+\-@\t\r]/

export function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value)
  // NUL has no place in a text cell (and some readers stop at it)
  text = text.replace(/\u0000/g, '')
  if (FORMULA_START.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv(header: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  return '\uFEFF' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
