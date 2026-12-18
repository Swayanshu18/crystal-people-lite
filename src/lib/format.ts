const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-11-01" or "2026-11" → "Nov 2026" */
export function monthLabel(m: string, long = false) {
  const [y, mo] = m.split('-').map(Number);
  return `${(long ? LONG : MONTHS)[mo - 1]} ${y}`;
}

/** Current month as "YYYY-MM". */
export function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const fmt1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
