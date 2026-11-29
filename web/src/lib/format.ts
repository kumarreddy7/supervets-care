const TZ = 'Asia/Kolkata';
export const inr = (n: number | undefined, compact = false) => {
  const v = n || 0;
  if (compact && Math.abs(v) >= 100000) return '₹' + (v / 100000).toFixed(v >= 1000000 ? 1 : 2).replace(/\.0+$/, '') + ' L';
  if (compact && Math.abs(v) >= 1000) return '₹' + (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};
export const dateShort = (d?: string) => d ? new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short' }).format(new Date(d.length === 10 ? d + 'T06:30:00Z' : d)) : '';
export const dateLong = (d?: string) => d ? new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d.length === 10 ? d + 'T06:30:00Z' : d)) : '';
export const time = (d?: string) => d ? new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(d)).replace(' ', ' ').toLowerCase() : '';
export const dateTime = (d?: string) => d ? `${dateShort(d)}, ${time(d)}` : '';
export const phone = (p?: string) => { if (!p) return ''; const d = p.replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : p; };
export function relative(d?: string) {
  if (!d) return ''; const diff = (new Date(d).getTime() - Date.now()) / 60000; const a = Math.abs(diff);
  const s = a < 1 ? 'just now' : a < 60 ? `${Math.round(a)} min` : a < 1440 ? `${Math.round(a / 60)} h` : `${Math.round(a / 1440)} d`;
  return a < 1 ? s : diff < 0 ? `${s} ago` : `in ${s}`;
}
export function dueLabel(ymdStr: string, today: string) {
  const days = Math.round((new Date(ymdStr).getTime() - new Date(today).getTime()) / 86400000);
  if (days === 0) return 'Due today'; if (days === 1) return 'Due tomorrow'; if (days < 0) return `${-days} day${days === -1 ? '' : 's'} overdue`; return `In ${days} days`;
}
export const initials = (name: string) => name.replace(/^Dr\.?\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
export const todayYmd = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const greet = () => { const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date())); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
