export const uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const nowIso = () => new Date().toISOString();

const DAY = 86400000;
export const addDays = (d: Date | string, n: number) => new Date(new Date(d).getTime() + n * DAY);
export const addHours = (d: Date | string, n: number) => new Date(new Date(d).getTime() + n * 3600000);
/** YYYY-MM-DD in the clinic's local time (IST by default). */
export function ymd(d: Date | string = new Date(), tz = 'Asia/Kolkata') {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
}
export function localHour(d: Date | string = new Date(), tz = 'Asia/Kolkata') {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date(d)));
}
/** Build an absolute time for a local date + hour in the clinic timezone (IST has no DST). */
export function atLocal(dateYmd: string, hour: number, minute = 0, offsetMin = 330) {
  const [y, m, d] = dateYmd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour, minute) - offsetMin * 60000);
}
export const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / DAY);

export function money(n: number, cur = '₹') {
  return cur + (Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: n % 1 ? 2 : 0 });
}
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Normalise an Indian mobile number to E.164 (+91XXXXXXXXXX). */
export function normalizePhone(raw: string) {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) return '+91' + digits;
  if (digits.length === 12 && digits.startsWith('91')) return '+' + digits;
  if (digits.length > 10 && raw.trim().startsWith('+')) return '+' + digits;
  return digits ? '+' + digits : '';
}

export function render(body: string, vars: Record<string, string | number | undefined>) {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (vars[k] ?? '').toString());
}

export function ageText(dob?: string) {
  if (!dob) return '';
  const months = Math.floor(daysBetween(dob, new Date().toISOString()) / 30.44);
  if (months < 12) return `${months} mo`;
  const y = Math.floor(months / 12), m = months % 12;
  return m ? `${y} yr ${m} mo` : `${y} yr`;
}
