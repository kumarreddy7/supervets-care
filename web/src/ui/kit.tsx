import { createContext, useContext, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { Bird, Cat, CheckCircle2, Dog, Loader2, PawPrint, Rabbit, X, AlertCircle, Inbox, ArrowUpRight } from 'lucide-react';
import { cx, initials } from '../lib/format';

/* ---------------- buttons ---------------- */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'wa' | 'soft';
const btnBase = 'inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.005em] transition active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap';
const btnVariants: Record<BtnVariant, string> = {
  primary: 'bg-brand-800 text-white hover:bg-brand-900 shadow-[inset_0_1px_0_rgba(255,255,255,.12)]',
  secondary: 'bg-white text-ink border border-line hover:border-ink/25 hover:bg-paper',
  ghost: 'text-muted hover:bg-ink/[.05] hover:text-ink',
  danger: 'bg-coral-600 text-white hover:bg-coral-500',
  wa: 'bg-wa text-white hover:brightness-95',
  soft: 'bg-brand-50 text-brand-800 hover:bg-brand-100',
};
const btnSizes = { sm: 'h-9 px-3.5 text-[13px]', md: 'h-11 px-5 text-[14px]', lg: 'h-12 px-6 text-[15px]', icon: 'h-10 w-10' };
export function Button({ variant = 'primary', size = 'md', loading, icon, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof btnSizes; loading?: boolean; icon?: ReactNode }) {
  return <button {...p} disabled={p.disabled || loading} className={cx(btnBase, btnVariants[variant], btnSizes[size], className)}>
    {loading ? <Loader2 className="size-4 animate-spin" /> : icon}{children}
  </button>;
}

/* ---------------- surfaces ---------------- */
export function Card({ children, className, pad = true, ...p }: { children: ReactNode; className?: string; pad?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('min-w-0 bg-white rounded-2xl border border-line shadow-card', pad && 'p-4 sm:p-6', className)}>{children}</div>;
}
export function CardHeader({ title, sub, action, icon }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return <div className="flex items-start justify-between gap-3 mb-4">
    <div className="flex items-center gap-3 min-w-0">{icon && <span className="grid place-items-center size-9 rounded-full bg-canvas text-brand-700 shrink-0 [&_svg]:size-4">{icon}</span>}
      <div className="min-w-0"><h3 className="display text-[18px] font-[560] leading-tight truncate">{title}</h3>{sub && <p className="text-[12.5px] text-muted mt-0.5">{sub}</p>}</div></div>
    {action}
  </div>;
}
export function PageHeader({ title, sub, actions, back, eyebrow }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; back?: ReactNode; eyebrow?: ReactNode }) {
  return <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-6 sm:mb-8 anim-rise">
    <div className="min-w-0">{back}{eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}<h1 className="text-[28px] sm:text-[36px] leading-[1.08] text-ink">{title}</h1>{sub && <p className="text-[14px] text-muted mt-2 max-w-2xl">{sub}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>}
  </div>;
}

/* ---------------- badges ---------------- */
const tones = {
  gray: 'bg-ink/[.05] text-ink/70', green: 'bg-emerald-50 text-emerald-800 ring-emerald-700/15', teal: 'bg-brand-50 text-brand-800 ring-brand-600/15',
  amber: 'bg-sun-50 text-sun-600 ring-sun-400/30', red: 'bg-coral-50 text-coral-600 ring-coral-500/20', blue: 'bg-sky-50 text-sky-800 ring-sky-600/15',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15', wa: 'bg-[#e7f7ed] text-[#137a3d] ring-[#1fa855]/20',
};
export type Tone = keyof typeof tones;
export function Badge({ tone = 'gray', children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11.5px] font-semibold ring-1 ring-inset ring-transparent whitespace-nowrap', tones[tone], className)}>
    {dot && <span className="size-1.5 rounded-full bg-current opacity-80" />}{children}</span>;
}
export const APPT: Record<string, { label: string; tone: Tone }> = {
  booked: { label: 'Booked', tone: 'gray' }, confirmed: { label: 'Confirmed', tone: 'teal' }, checked_in: { label: 'Waiting', tone: 'amber' }, in_consult: { label: 'In consult', tone: 'violet' },
  completed: { label: 'Done', tone: 'green' }, no_show: { label: 'No show', tone: 'red' }, cancelled: { label: 'Cancelled', tone: 'gray' },
};
export const MSG: Record<string, { label: string; tone: Tone }> = {
  queued: { label: 'Scheduled', tone: 'blue' }, sent: { label: 'Sent', tone: 'gray' }, delivered: { label: 'Delivered', tone: 'teal' }, read: { label: 'Read', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' }, received: { label: 'Reply', tone: 'wa' }, cancelled: { label: 'Cancelled', tone: 'gray' },
};
export const PO: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'gray' }, sent: { label: 'Ordered', tone: 'blue' }, partial: { label: 'Part received', tone: 'amber' }, received: { label: 'Received', tone: 'green' }, cancelled: { label: 'Cancelled', tone: 'gray' },
};
export const INV: Record<string, { label: string; tone: Tone }> = { unpaid: { label: 'Unpaid', tone: 'red' }, partial: { label: 'Part paid', tone: 'amber' }, paid: { label: 'Paid', tone: 'green' }, void: { label: 'Void', tone: 'gray' } };
export const StatusBadge = ({ map, s }: { map: Record<string, { label: string; tone: Tone }>; s: string }) => <Badge tone={map[s]?.tone} dot>{map[s]?.label || s}</Badge>;

/* ---------------- avatars ---------------- */
const palette = ['#1d4f3b', '#7a4fa3', '#c4532c', '#2f6690', '#a63d67', '#3f7d4f', '#a8740f', '#4a5a9c'];
export function Avatar({ name, color, size = 36 }: { name: string; color?: string; size?: number }) {
  const c = color || palette[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % palette.length];
  return <span className="grid place-items-center rounded-full font-bold text-white shrink-0" style={{ width: size, height: size, background: c, fontSize: size * 0.36 }}>{initials(name) || '?'}</span>;
}
export function PetIcon({ species, size = 40 }: { species?: string; size?: number }) {
  const Icon = species === 'Dog' ? Dog : species === 'Cat' ? Cat : species === 'Rabbit' ? Rabbit : species === 'Bird' ? Bird : PawPrint;
  const bg = species === 'Dog' ? 'bg-sun-50 text-sun-600' : species === 'Cat' ? 'bg-violet-50 text-violet-700' : 'bg-brand-50 text-brand-700';
  return <span className={cx('grid place-items-center rounded-full shrink-0', bg)} style={{ width: size, height: size }}><Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2} /></span>;
}

/* ---------------- form controls ---------------- */
const inputCls = 'w-full h-11 rounded-xl border border-line bg-paper px-3.5 text-[16px] sm:text-[14px] placeholder:text-ink/35 hover:border-ink/20 focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 outline-none transition';
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={cx('block', className)}><span className="block text-[12.5px] font-semibold text-ink/70 mb-1.5">{label}</span>{children}{hint && <span className="block text-xs text-muted mt-1">{hint}</span>}</label>;
}
/** Base field classes; a width given by the caller replaces the default full width. */
const fieldCls = (className?: string) => cx(/(^|\s)(w-|min-w-|max-w-)/.test(className || '') && !/(^|\s)w-full/.test(className || '') ? inputCls.replace('w-full ', '') : inputCls, className);
const chevron = { backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath d='M5.5 7.5 10 12l4.5-4.5' stroke='%236c6f68' stroke-width='1.7' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`, backgroundSize: '18px', backgroundPosition: 'right 12px center', backgroundRepeat: 'no-repeat' };
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={fieldCls(className)} />;
export const Select = ({ className, children, style, ...p }: SelectHTMLAttributes<HTMLSelectElement>) =>
  <select {...p} style={{ ...chevron, ...style }} className={cx(fieldCls(className), 'appearance-none pr-10 cursor-pointer')}>{children}</select>;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(fieldCls(className), 'h-auto min-h-[88px] py-2.5 leading-relaxed')} />;
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
    className={cx('relative inline-flex h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand-700' : 'bg-ink/20')}>
    <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} /></button>;
}
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return <div className={cx('inline-flex p-1 rounded-full bg-white border border-line gap-0.5 overflow-x-auto no-scrollbar max-w-full', className)}>
    {options.map(o => <button key={o.value} onClick={() => onChange(o.value)} className={cx('h-8 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition inline-flex items-center gap-1.5', value === o.value ? 'bg-brand-800 text-white' : 'text-muted hover:text-ink hover:bg-ink/[.04]')}>
      {o.label}{o.count !== undefined && <span className={cx('text-[11px] tabular rounded-full px-1.5 min-w-5', value === o.value ? 'bg-white/20 text-white' : 'bg-ink/[.06]')}>{o.count}</span>}</button>)}
  </div>;
}

/* ---------------- sheet: centred dialog on desktop, bottom sheet on phones ---------------- */
export function Sheet({ open, onClose, title, sub, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(<div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
    <div className="absolute inset-0 bg-brand-950/45 backdrop-blur-[3px] anim-fade" onClick={onClose} />
    <div role="dialog" aria-modal="true" className={cx('relative w-full bg-white shadow-pop flex flex-col max-h-[92dvh] rounded-t-[28px] sm:rounded-3xl anim-sheet sm:anim-pop', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg', 'sm:mx-4')}>
      <div className="sm:hidden mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-ink/15" />
      <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-4 sm:pt-5 pb-3">
        <div className="min-w-0"><h2 className="display text-[22px] font-[560] leading-tight">{title}</h2>{sub && <p className="text-[13px] text-muted mt-1">{sub}</p>}</div>
        <button onClick={onClose} className="grid place-items-center size-9 -mr-1 rounded-full bg-canvas hover:bg-line text-ink/70 shrink-0" aria-label="Close"><X className="size-[18px]" /></button>
      </div>
      <div className="overflow-y-auto scroll-thin px-5 sm:px-6 pt-1 pb-5 flex-1">{children}</div>
      {footer && <div className="px-5 sm:px-6 py-3.5 border-t border-line flex flex-wrap gap-2 justify-end pb-safe bg-paper rounded-b-3xl">{footer}</div>}
    </div>
  </div>, document.body);
}

/* ---------------- misc ---------------- */
export function Empty({ icon, title, sub, action }: { icon?: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center text-center py-10 px-4">
    <span className="grid place-items-center size-14 rounded-full bg-canvas text-brand-600 mb-3 ring-8 ring-canvas/50">{icon || <Inbox className="size-6" />}</span>
    <p className="display text-[18px] font-[560]">{title}</p>{sub && <p className="text-sm text-muted mt-1 max-w-sm">{sub}</p>}{action && <div className="mt-4">{action}</div>}
  </div>;
}
export const Skeleton = ({ className }: { className?: string }) => <div className={cx('animate-pulse rounded-2xl bg-ink/[.055]', className)} />;
export function Loading({ rows = 4 }: { rows?: number }) {
  return <div className="space-y-3">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>;
}
export function ErrorNote({ msg }: { msg?: string }) {
  if (!msg) return null; return <div className="flex gap-2 items-start rounded-xl bg-coral-50 text-coral-600 px-3.5 py-2.5 text-sm"><AlertCircle className="size-4 mt-0.5 shrink-0" />{msg}</div>;
}
export function Stat({ label, value, sub, icon, tone = 'teal', onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon: ReactNode; tone?: 'teal' | 'coral' | 'amber' | 'violet' | 'wa' | 'blue'; onClick?: () => void }) {
  const t = { teal: 'text-brand-600', coral: 'text-coral-600', amber: 'text-sun-600', violet: 'text-violet-700', wa: 'text-[#137a3d]', blue: 'text-sky-700' }[tone];
  return <button onClick={onClick} className="text-left bg-white rounded-2xl border border-line p-4 sm:p-5 hover:shadow-lift hover:-translate-y-px transition group min-w-0">
    <div className="flex items-center gap-2"><span className={cx('shrink-0 [&_svg]:size-4', t)}>{icon}</span><span className="text-[12.5px] font-semibold text-muted truncate">{label}</span><ArrowUpRight className="size-4 ml-auto text-ink/25 group-hover:text-ink/60 transition shrink-0" /></div>
    <div className="mt-3 display-num text-[28px] sm:text-[32px] leading-none">{value}</div>
    {sub && <div className="mt-2 text-[12.5px] text-muted">{sub}</div>}
  </button>;
}
export function KV({ k, v }: { k: string; v: ReactNode }) {
  return <div className="flex justify-between gap-4 py-2.5 text-sm border-b border-dashed border-line last:border-0"><span className="text-muted">{k}</span><span className="font-medium text-right">{v}</span></div>;
}

/* ---------------- toasts ---------------- */
type ToastT = { id: number; msg: string; tone: 'ok' | 'err' };
const ToastCtx = createContext<(msg: string, tone?: 'ok' | 'err') => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, set] = useState<ToastT[]>([]);
  const push = (msg: string, tone: 'ok' | 'err' = 'ok') => { const id = Date.now() + Math.random(); set(x => [...x, { id, msg, tone }]); setTimeout(() => set(x => x.filter(t => t.id !== id)), 3800); };
  return <ToastCtx.Provider value={push}>{children}
    {createPortal(<div className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-28 md:bottom-6 flex flex-col gap-2 w-[calc(100%-32px)] max-w-sm pointer-events-none">
      {items.map(t => <div key={t.id} className={cx('anim-sheet pointer-events-auto flex items-center gap-2.5 rounded-full pl-3.5 pr-5 py-3 text-sm font-medium shadow-pop', t.tone === 'ok' ? 'bg-brand-950 text-white' : 'bg-coral-600 text-white')}>
        {t.tone === 'ok' ? <CheckCircle2 className="size-[18px] text-brand-300 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}{t.msg}</div>)}
    </div>, document.body)}
  </ToastCtx.Provider>;
}

/** Run an async action with loading state and toast feedback. */
export function useAction() {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const run = async <R,>(fn: () => Promise<R>, ok?: string): Promise<R | undefined> => {
    setBusy(true);
    try { const r = await fn(); if (ok) toast(ok); return r; } catch (e: any) { toast(e.message || 'Something went wrong', 'err'); return undefined; } finally { setBusy(false); }
  };
  return { busy, run };
}

/* ---------------- charts (plain SVG, no library) ---------------- */
export function BarChart({ data, height = 160, format = (n: number) => String(n), highlightLast }: { data: { label: string; value: number }[]; height?: number; format?: (n: number) => string; highlightLast?: boolean }) {
  const max = Math.max(1, ...data.map(d => d.value)); const [hover, setHover] = useState<number | null>(null);
  return <div className="relative" style={{ height }}>
    <div className="absolute inset-0 flex items-end gap-[3px] sm:gap-1.5">
      {data.map((d, i) => <div key={i} className="flex-1 h-full flex flex-col justify-end items-center group" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
        <div className={cx('w-full rounded-t-[5px] rounded-b-[2px] transition-all', (highlightLast && i === data.length - 1) || hover === i ? 'bg-brand-700' : 'bg-brand-200/80')} style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
      </div>)}
    </div>
    {hover !== null && <div className="absolute -top-2 -translate-y-full px-2.5 py-1.5 rounded-lg bg-brand-950 text-white text-xs font-semibold whitespace-nowrap pointer-events-none"
      style={{ left: `clamp(0px, calc(${((hover + 0.5) / data.length) * 100}% - 50px), calc(100% - 110px))` }}>{data[hover].label}: {format(data[hover].value)}</div>}
  </div>;
}
export function Donut({ parts, size = 132 }: { parts: { label: string; value: number; color: string }[]; size?: number }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1; let acc = 0; const r = 52, c = 2 * Math.PI * r;
  return <svg viewBox="0 0 132 132" width={size} height={size} className="-rotate-90">
    <circle cx="66" cy="66" r={r} fill="none" stroke="#efebe3" strokeWidth="16" />
    {parts.map((p, i) => { const len = (p.value / total) * c; const el = <circle key={i} cx="66" cy="66" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-acc} strokeLinecap="butt" />; acc += len; return el; })}
  </svg>;
}
export function Meter({ value, tone = 'teal' }: { value: number; tone?: 'teal' | 'amber' | 'coral' }) {
  return <div className="h-1.5 rounded-full bg-ink/[.07] overflow-hidden"><div className={cx('h-full rounded-full', tone === 'teal' ? 'bg-brand-600' : tone === 'amber' ? 'bg-sun-400' : 'bg-coral-500')} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}
