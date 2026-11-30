/**
 * TrulyDerma CSV Export & Formula Injection Prevention Utility
 *
 * Implements RFC 4180 escaping and mitigates CSV Injection (CWE-1236):
 * Any value beginning with '=', '+', '-', '@', '\t', or '\r' is prefixed
 * with a single apostrophe (') to neutralize formula execution in
 * spreadsheet software (Microsoft Excel, LibreOffice, Google Sheets).
 *
 * @param {unknown} val - Raw database or user input value
 * @returns {string} - Escaped and neutralized CSV cell string
 */
export function sanitizeCsv(val) {
  if (val === null || val === undefined) return "";
  let str = String(val).replace(/"/g, '""');
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str}"`;
}
