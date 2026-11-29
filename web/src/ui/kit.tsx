import { createContext, useContext, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { Bird, Cat, CheckCircle2, Dog, Loader2, PawPrint, Rabbit, X, AlertCircle, Inbox } from 'lucide-react';
import { cx, initials } from '../lib/format';

/* ---------------- buttons ---------------- */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'wa' | 'soft';
const btnBase = 'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap';
const btnVariants: Record<BtnVariant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm',
  secondary: 'bg-white text-ink border border-line hover:bg-canvas',
  ghost: 'text-muted hover:bg-black/5 hover:text-ink',
  danger: 'bg-coral-600 text-white hover:bg-coral-500',
  wa: 'bg-wa text-white hover:brightness-95 shadow-sm',
  soft: 'bg-brand-50 text-brand-800 hover:bg-brand-100',
};
const btnSizes = { sm: 'h-9 px-3 text-[13px]', md: 'h-11 px-4 text-sm', lg: 'h-12 px-5 text-[15px]', icon: 'h-10 w-10' };
export function Button({ variant = 'primary', size = 'md', loading, icon, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof btnSizes; loading?: boolean; icon?: ReactNode }) {
  return <button {...p} disabled={p.disabled || loading} className={cx(btnBase, btnVariants[variant], btnSizes[size], className)}>
    {loading ? <Loader2 className="size-4 animate-spin" /> : icon}{children}
  </button>;
}

/* ---------------- surfaces ---------------- */
export function Card({ children, className, pad = true, ...p }: { children: ReactNode; className?: string; pad?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('min-w-0 bg-white rounded-2xl border border-line/70 shadow-card', pad && 'p-4 sm:p-5', className)}>{children}</div>;
}
export function CardHeader({ title, sub, action, icon }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return <div className="flex items-start justify-between gap-3 mb-3">
    <div className="flex items-center gap-2.5 min-w-0">{icon && <span className="grid place-items-center size-8 rounded-lg bg-brand-50 text-brand-700 shrink-0">{icon}</span>}
      <div className="min-w-0"><h3 className="font-bold text-[15px] leading-tight truncate">{title}</h3>{sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}</div></div>
    {action}
  </div>;
}
export function PageHeader({ title, sub, actions, back }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-5">
    <div className="min-w-0">{back}<h1 className="text-[22px] sm:text-[26px] font-extrabold tracking-tight leading-tight">{title}</h1>{sub && <p className="text-sm text-muted mt-1">{sub}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>;
}

/* ---------------- badges ---------------- */
const tones = {
  gray: 'bg-gray-100 text-gray-700', green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15', teal: 'bg-brand-50 text-brand-800 ring-brand-600/15',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20', red: 'bg-coral-50 text-coral-600 ring-coral-500/20', blue: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15', wa: 'bg-[#e7f7ed] text-[#137a3d] ring-[#1fa855]/20',
};
export type Tone = keyof typeof tones;
export function Badge({ tone = 'gray', children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset ring-transparent whitespace-nowrap', tones[tone], className)}>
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
const palette = ['#0b5f58', '#7c3aed', '#ea580c', '#2563eb', '#be185d', '#047857', '#b45309', '#4338ca'];
export function Avatar({ name, color, size = 36 }: { name: string; color?: string; size?: number }) {
  const c = color || palette[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % palette.length];
  return <span className="grid place-items-center rounded-full font-bold text-white shrink-0" style={{ width: size, height: size, background: c, fontSize: size * 0.36 }}>{initials(name) || '?'}</span>;
}
export function PetIcon({ species, size = 40 }: { species?: string; size?: number }) {
  const Icon = species === 'Dog' ? Dog : species === 'Cat' ? Cat : species === 'Rabbit' ? Rabbit : species === 'Bird' ? Bird : PawPrint;
  const bg = species === 'Dog' ? 'bg-amber-50 text-amber-700' : species === 'Cat' ? 'bg-violet-50 text-violet-700' : 'bg-brand-50 text-brand-700';
  return <span className={cx('grid place-items-center rounded-xl shrink-0', bg)} style={{ width: size, height: size }}><Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2} /></span>;
}

/* ---------------- form controls ---------------- */
const inputCls = 'w-full h-11 rounded-xl border border-line bg-white px-3.5 text-[15px] sm:text-sm placeholder:text-gray-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 outline-none transition';
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={cx('block', className)}><span className="block text-[13px] font-semibold text-ink/80 mb-1.5">{label}</span>{children}{hint && <span className="block text-xs text-muted mt-1">{hint}</span>}</label>;
}
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, className)} />;
export const Select = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) =>
  <select {...p} className={cx(inputCls, 'appearance-none pr-9 bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 20 20%27 fill=%27%235f6b69%27%3E%3Cpath d=%27M5.5 7.5 10 12l4.5-4.5%27 stroke=%27%235f6b69%27 stroke-width=%271.6%27 fill=%27none%27 stroke-linecap=%27round%27/%3E%3C/svg%3E")] bg-[length:18px] bg-[right_10px_center] bg-no-repeat', className)}>{children}</select>;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(inputCls, 'h-auto min-h-[88px] py-2.5 leading-relaxed', className)} />;
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
    className={cx('relative inline-flex h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand-600' : 'bg-gray-300')}>
    <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} /></button>;
}
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return <div className={cx('inline-flex p-1 rounded-xl bg-black/[.045] gap-0.5 overflow-x-auto no-scrollbar max-w-full', className)}>
    {options.map(o => <button key={o.value} onClick={() => onChange(o.value)} className={cx('h-8 px-3 rounded-lg text-[13px] font-semibold whitespace-nowrap transition inline-flex items-center gap-1.5', value === o.value ? 'bg-white shadow-sm text-ink' : 'text-muted hover:text-ink')}>
      {o.label}{o.count !== undefined && <span className={cx('text-[11px] tabular rounded-full px-1.5', value === o.value ? 'bg-brand-50 text-brand-700' : 'bg-black/5')}>{o.count}</span>}</button>)}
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
    <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] anim-fade" onClick={onClose} />
    <div role="dialog" aria-modal="true" className={cx('relative w-full bg-white shadow-pop flex flex-col max-h-[92dvh] rounded-t-3xl sm:rounded-2xl anim-sheet sm:anim-pop', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg', 'sm:mx-4')}>
      <div className="sm:hidden mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-gray-200" />
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-line/70">
        <div><h2 className="text-lg font-bold">{title}</h2>{sub && <p className="text-[13px] text-muted mt-0.5">{sub}</p>}</div>
        <button onClick={onClose} className="grid place-items-center size-9 -mr-1 rounded-full hover:bg-black/5 text-muted" aria-label="Close"><X className="size-5" /></button>
      </div>
      <div className="overflow-y-auto scroll-thin px-5 py-4 flex-1">{children}</div>
      {footer && <div className="px-5 py-3.5 border-t border-line/70 flex gap-2 justify-end pb-safe bg-white rounded-b-2xl">{footer}</div>}
    </div>
  </div>, document.body);
}

/* ---------------- misc ---------------- */
export function Empty({ icon, title, sub, action }: { icon?: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center text-center py-10 px-4">
    <span className="grid place-items-center size-12 rounded-2xl bg-brand-50 text-brand-600 mb-3">{icon || <Inbox className="size-6" />}</span>
    <p className="font-semibold">{title}</p>{sub && <p className="text-sm text-muted mt-1 max-w-sm">{sub}</p>}{action && <div className="mt-4">{action}</div>}
  </div>;
}
export const Skeleton = ({ className }: { className?: string }) => <div className={cx('animate-pulse rounded-xl bg-black/[.06]', className)} />;
export function Loading({ rows = 4 }: { rows?: number }) {
  return <div className="space-y-3">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>;
}
export function ErrorNote({ msg }: { msg?: string }) {
  if (!msg) return null; return <div className="flex gap-2 items-start rounded-xl bg-coral-50 text-coral-600 px-3.5 py-2.5 text-sm"><AlertCircle className="size-4 mt-0.5 shrink-0" />{msg}</div>;
}
export function Stat({ label, value, sub, icon, tone = 'teal', onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon: ReactNode; tone?: 'teal' | 'coral' | 'amber' | 'violet' | 'wa' | 'blue'; onClick?: () => void }) {
  const t = { teal: 'bg-brand-50 text-brand-700', coral: 'bg-coral-50 text-coral-600', amber: 'bg-amber-50 text-amber-700', violet: 'bg-violet-50 text-violet-700', wa: 'bg-[#e7f7ed] text-[#137a3d]', blue: 'bg-sky-50 text-sky-700' }[tone];
  return <button onClick={onClick} className="text-left bg-white rounded-2xl border border-line/70 shadow-card p-4 hover:border-brand-200 transition group">
    <div className="flex items-center justify-between"><span className="text-[12.5px] font-semibold text-muted">{label}</span><span className={cx('grid place-items-center size-8 rounded-lg', t)}>{icon}</span></div>
    <div className="mt-2 text-[22px] sm:text-[26px] font-extrabold tracking-tight tabular leading-none">{value}</div>
    {sub && <div className="mt-1.5 text-xs text-muted">{sub}</div>}
  </button>;
}
export function KV({ k, v }: { k: string; v: ReactNode }) {
  return <div className="flex justify-between gap-4 py-2 text-sm border-b border-line/60 last:border-0"><span className="text-muted">{k}</span><span className="font-medium text-right">{v}</span></div>;
}

/* ---------------- toasts ---------------- */
type ToastT = { id: number; msg: string; tone: 'ok' | 'err' };
const ToastCtx = createContext<(msg: string, tone?: 'ok' | 'err') => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, set] = useState<ToastT[]>([]);
  const push = (msg: string, tone: 'ok' | 'err' = 'ok') => { const id = Date.now() + Math.random(); set(x => [...x, { id, msg, tone }]); setTimeout(() => set(x => x.filter(t => t.id !== id)), 3800); };
  return <ToastCtx.Provider value={push}>{children}
    {createPortal(<div className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 flex flex-col gap-2 w-[calc(100%-32px)] max-w-sm pointer-events-none">
      {items.map(t => <div key={t.id} className={cx('anim-sheet pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-pop', t.tone === 'ok' ? 'bg-ink text-white' : 'bg-coral-600 text-white')}>
        {t.tone === 'ok' ? <CheckCircle2 className="size-4 text-brand-300 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}{t.msg}</div>)}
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
        <div className={cx('w-full rounded-t-md transition-all', (highlightLast && i === data.length - 1) || hover === i ? 'bg-brand-600' : 'bg-brand-200')} style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
      </div>)}
    </div>
    {hover !== null && <div className="absolute -top-2 -translate-y-full px-2.5 py-1.5 rounded-lg bg-ink text-white text-xs font-semibold whitespace-nowrap pointer-events-none"
      style={{ left: `clamp(0px, calc(${((hover + 0.5) / data.length) * 100}% - 50px), calc(100% - 110px))` }}>{data[hover].label}: {format(data[hover].value)}</div>}
  </div>;
}
export function Donut({ parts, size = 132 }: { parts: { label: string; value: number; color: string }[]; size?: number }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1; let acc = 0; const r = 52, c = 2 * Math.PI * r;
  return <svg viewBox="0 0 132 132" width={size} height={size} className="-rotate-90">
    <circle cx="66" cy="66" r={r} fill="none" stroke="#eef1ef" strokeWidth="16" />
    {parts.map((p, i) => { const len = (p.value / total) * c; const el = <circle key={i} cx="66" cy="66" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-acc} strokeLinecap="butt" />; acc += len; return el; })}
  </svg>;
}
export function Meter({ value, tone = 'teal' }: { value: number; tone?: 'teal' | 'amber' | 'coral' }) {
  return <div className="h-1.5 rounded-full bg-black/[.06] overflow-hidden"><div className={cx('h-full rounded-full', tone === 'teal' ? 'bg-brand-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-coral-500')} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}
