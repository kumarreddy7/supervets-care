import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, BarChart3, CalendarDays, Home, LogOut, Menu, MessageCircle, Package, Receipt, Search, Settings, Truck, Users, BellRing, RotateCcw, Grid2x2, X, ChevronRight } from 'lucide-react';
import { api, CLINIC, DEMO, lockClinic, logout, mutate, resetDemo, setDemoRole, useApi, type Me } from '../lib/api';
import { cx, relative } from '../lib/format';
import { Avatar, PetIcon } from '../ui/kit';
import type { Role } from '@svc/core';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/appointments', label: 'Schedule', icon: CalendarDays },
  { to: '/clients', label: 'Clients & Pets', short: 'Clients', icon: Users },
  { to: '/billing', label: 'Billing', icon: Receipt },
  { to: '/reminders', label: 'Reminders', icon: BellRing },
  { to: '/whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/vendors', label: 'Vendors & Orders', short: 'Vendors', icon: Truck },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];
const MOBILE = ['/', '/appointments', '/clients', '/whatsapp'];

function Brand({ compact }: { compact?: boolean }) {
  return <div className="flex items-center gap-2.5">
    <span className="grid place-items-center size-9 rounded-xl bg-brand-700 text-white shadow-sm"><svg viewBox="0 0 64 64" className="size-6" fill="currentColor"><circle cx="22" cy="20" r="6" /><circle cx="42" cy="20" r="6" /><circle cx="13" cy="34" r="5" /><circle cx="51" cy="34" r="5" /><path d="M32 30c-9 0-15 9-15 15 0 5 4 7 8 7 3 0 5-2 7-2s4 2 7 2c4 0 8-2 8-7 0-6-6-15-15-15z" /></svg></span>
    {!compact && <div className="leading-tight"><div className="font-extrabold text-[15px] tracking-tight">SuperVets Care</div><div className="text-[11px] text-muted font-medium">Pet Clinic & Spa</div></div>}
  </div>;
}

export function Shell({ me, children }: { me: Me; children: ReactNode }) {
  const [more, setMore] = useState(false); const [search, setSearch] = useState(false); const loc = useLocation();
  const allowed = NAV.filter(n => !(n.to === '/reports' && me.role === 'frontdesk'));
  useEffect(() => { setMore(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  return <div className="min-h-full">
    {/* desktop sidebar (xl) and tablet rail (md-lg) */}
    <aside className="no-print hidden md:flex fixed inset-y-0 left-0 z-30 flex-col bg-white border-r border-line/70 w-[76px] xl:w-[248px]">
      <div className="h-16 flex items-center px-5 xl:px-5"><span className="xl:hidden"><Brand compact /></span><span className="hidden xl:block"><Brand /></span></div>
      <nav className="flex-1 overflow-y-auto scroll-thin px-3 py-2 space-y-0.5">
        {allowed.map(n => <NavLink key={n.to} to={n.to} end={n.end} title={n.label}
          className={({ isActive }) => cx('flex items-center gap-3 rounded-xl h-11 px-3 text-[14px] font-semibold transition justify-center xl:justify-start', isActive ? 'bg-brand-50 text-brand-800' : 'text-muted hover:bg-black/[.035] hover:text-ink')}>
          {({ isActive }) => <><n.icon className={cx('size-[19px] shrink-0', isActive && 'text-brand-700')} strokeWidth={2.1} /><span className="hidden xl:inline">{n.label}</span></>}
        </NavLink>)}
      </nav>
      <UserBox me={me} />
    </aside>

    <div className="md:pl-[76px] xl:pl-[248px] min-h-full flex flex-col">
      <header className="no-print sticky top-0 z-20 bg-canvas/85 backdrop-blur-md border-b border-line/60">
        <div className="h-14 md:h-16 max-w-[1400px] mx-auto px-4 sm:px-6 flex items-center gap-3">
          <span className="md:hidden"><Brand compact /></span>
          <button onClick={() => setSearch(true)} className="flex-1 min-w-0 max-w-xl h-10 rounded-xl bg-white border border-line/80 flex items-center gap-2.5 px-3.5 text-sm text-muted hover:border-brand-200 transition">
            <Search className="size-4" /><span className="truncate"><span className="sm:hidden">Search</span><span className="hidden sm:inline">Search clients, pets, phone, products</span></span><kbd className="ml-auto hidden lg:inline text-[11px] font-semibold bg-canvas rounded-md px-1.5 py-0.5 border border-line">Ctrl K</kbd>
          </button>
          <Notifications />
          <span className="md:hidden shrink-0"><Avatar name={me.name} size={34} /></span>
        </div>
      </header>
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-28 md:pb-10">{children}</main>
    </div>

    {/* phone bottom bar */}
    <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-line pb-safe">
      <div className="grid grid-cols-5 h-16">
        {NAV.filter(n => MOBILE.includes(n.to)).map(n => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex flex-col items-center justify-center gap-1 text-[11px] font-semibold', isActive ? 'text-brand-700' : 'text-muted')}>
          {({ isActive }) => <><span className={cx('grid place-items-center h-7 w-12 rounded-full transition', isActive && 'bg-brand-50')}><n.icon className="size-[20px]" strokeWidth={2.1} /></span>{n.short || n.label}</>}
        </NavLink>)}
        <button onClick={() => setMore(true)} className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted"><span className="grid place-items-center h-7 w-12"><Grid2x2 className="size-[20px]" /></span>More</button>
      </div>
    </nav>
    {more && <MoreSheet me={me} items={allowed.filter(n => !MOBILE.includes(n.to))} onClose={() => setMore(false)} />}
    {search && <SearchPalette onClose={() => setSearch(false)} />}
  </div>;
}

function UserBox({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  return <div className="relative p-3 border-t border-line/70">
    <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-2.5 rounded-xl p-1.5 hover:bg-black/[.035] justify-center xl:justify-start">
      <Avatar name={me.name} size={34} /><div className="hidden xl:block text-left min-w-0"><div className="text-[13px] font-bold truncate">{me.name}</div><div className="text-[11.5px] text-muted capitalize">{me.role === 'frontdesk' ? 'Front desk' : me.role}</div></div>
    </button>
    {open && <div className="absolute bottom-full left-3 mb-2 w-60 rounded-2xl bg-white shadow-pop border border-line p-2 anim-pop z-40"><UserMenu me={me} /></div>}
  </div>;
}
function UserMenu({ me }: { me: Me }) {
  return <div className="space-y-1">
    {CLINIC && <button onClick={lockClinic} className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-canvas"><LogOut className="size-4" />Lock</button>}
    {DEMO && !CLINIC && <>
      <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted">View as</p>
      {(['manager', 'doctor', 'frontdesk'] as Role[]).map(r => <button key={r} onClick={() => setDemoRole(r)} className={cx('w-full text-left rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-canvas', me.role === r && 'text-brand-700 bg-brand-50')}>{r === 'frontdesk' ? 'Front desk' : r === 'manager' ? 'Practice manager' : 'Doctor'}</button>)}
      <button onClick={() => { if (confirm('Reset all demo data to the starting point?')) resetDemo(); }} className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-canvas text-muted"><RotateCcw className="size-4" />Reset demo data</button>
    </>}
    {!DEMO && <button onClick={logout} className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-canvas"><LogOut className="size-4" />Sign out</button>}
  </div>;
}

function MoreSheet({ me, items, onClose }: { me: Me; items: typeof NAV; onClose: () => void }) {
  return <div className="fixed inset-0 z-40 md:hidden">
    <div className="absolute inset-0 bg-ink/40 anim-fade" onClick={onClose} />
    <div className="absolute bottom-0 inset-x-0 bg-white rounded-t-3xl p-4 pb-safe anim-sheet">
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-gray-200" />
      <div className="flex items-center gap-3 px-1 pb-3 mb-2 border-b border-line"><Avatar name={me.name} /><div><div className="font-bold">{me.name}</div><div className="text-xs text-muted capitalize">{me.role === 'frontdesk' ? 'Front desk' : me.role}</div></div>
        <button onClick={onClose} className="ml-auto grid place-items-center size-9 rounded-full hover:bg-black/5"><X className="size-5" /></button></div>
      <div className="grid grid-cols-3 gap-2">
        {items.map(n => <NavLink key={n.to} to={n.to} className="flex flex-col items-center gap-2 rounded-2xl bg-canvas py-4 text-[12.5px] font-semibold"><n.icon className="size-6 text-brand-700" />{n.short || n.label}</NavLink>)}
      </div>
      <div className="mt-3"><UserMenu me={me} /></div>
    </div>
  </div>;
}

function Notifications() {
  const [open, setOpen] = useState(false); const nav = useNavigate(); const ref = useRef<HTMLDivElement>(null);
  const { data } = useApi('notifications.list');
  const unread = (data || []).filter(n => !n.read).length;
  useEffect(() => { const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  return <div ref={ref} className="relative">
    <button onClick={() => setOpen(o => !o)} className="relative grid place-items-center size-10 rounded-xl bg-white border border-line/80 hover:border-brand-200" aria-label="Notifications">
      <Bell className="size-[18px]" />{unread > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-coral-500 text-white text-[11px] font-bold grid place-items-center ring-2 ring-canvas">{unread}</span>}
    </button>
    {open && <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-32px))] rounded-2xl bg-white shadow-pop border border-line anim-pop overflow-hidden z-40">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line"><span className="font-bold">Notifications</span>{unread > 0 && <button className="text-xs font-semibold text-brand-700" onClick={() => mutate('notifications.markRead', {})}>Mark all read</button>}</div>
      <div className="max-h-[60vh] overflow-y-auto scroll-thin">
        {(data || []).length === 0 && <p className="text-sm text-muted p-6 text-center">You're all caught up.</p>}
        {(data || []).map(n => <button key={n.id} onClick={() => { mutate('notifications.markRead', { id: n.id }); setOpen(false); if (n.link) nav(n.link); }} className={cx('w-full text-left px-4 py-3 flex gap-3 hover:bg-canvas border-b border-line/60 last:border-0', !n.read && 'bg-brand-50/40')}>
          <span className={cx('mt-1.5 size-2 rounded-full shrink-0', n.read ? 'bg-transparent' : 'bg-coral-500')} />
          <div className="min-w-0"><div className="text-sm font-semibold">{n.title}</div><div className="text-[13px] text-muted line-clamp-2">{n.body}</div><div className="text-[11px] text-muted mt-1">{relative(n.createdAt)}</div></div>
        </button>)}
      </div>
    </div>}
  </div>;
}

function SearchPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''); const [res, setRes] = useState<any>(null); const nav = useNavigate();
  useEffect(() => { const t = setTimeout(() => { if (q.length >= 2) api('search', { q }).then(setRes); else setRes(null); }, 120); return () => clearTimeout(t); }, [q]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const go = (to: string) => { onClose(); nav(to); };
  const Row = ({ to, icon, title, sub }: { to: string; icon: ReactNode; title: string; sub: string }) =>
    <button onClick={() => go(to)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-canvas text-left">{icon}<div className="min-w-0 flex-1"><div className="font-semibold text-sm truncate">{title}</div><div className="text-xs text-muted truncate">{sub}</div></div><ChevronRight className="size-4 text-muted" /></button>;
  return <div className="fixed inset-0 z-50 flex items-start justify-center sm:pt-[12vh]">
    <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] anim-fade" onClick={onClose} />
    <div className="relative w-full sm:max-w-xl bg-white sm:rounded-2xl shadow-pop anim-pop h-full sm:h-auto flex flex-col">
      <div className="flex items-center gap-3 px-4 h-14 border-b border-line"><Search className="size-5 text-muted" />
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Name, pet, phone number or product" className="flex-1 h-full outline-none text-[16px] bg-transparent" />
        <button onClick={onClose} className="text-sm font-semibold text-muted px-2">Close</button></div>
      <div className="p-2 sm:max-h-[60vh] overflow-y-auto scroll-thin flex-1">
        {!res && <p className="text-sm text-muted p-6 text-center">Type at least two letters or three digits of a phone number.</p>}
        {res && !res.clients.length && !res.pets.length && !res.products.length && <p className="text-sm text-muted p-6 text-center">No matches for “{q}”.</p>}
        {res?.clients.length > 0 && <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted">Clients</p>}
        {res?.clients.map((c: any) => <Row key={c.id} to={`/clients/${c.id}`} icon={<Avatar name={c.name} size={34} />} title={c.name} sub={c.phone} />)}
        {res?.pets.length > 0 && <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted">Pets</p>}
        {res?.pets.map((p: any) => <Row key={p.id} to={`/pets/${p.id}`} icon={<PetIcon species={p.species} size={34} />} title={p.name} sub={`${p.species} · ${p.owner}`} />)}
        {res?.products.length > 0 && <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted">Products & services</p>}
        {res?.products.map((p: any) => <Row key={p.id} to={p.kind === 'good' ? `/inventory/${p.id}` : '/inventory?tab=services'} icon={<span className="grid place-items-center size-[34px] rounded-xl bg-canvas"><Package className="size-4 text-muted" /></span>} title={p.name} sub={p.kind === 'good' ? `${p.stock} ${p.unit} in stock` : 'Service'} />)}
      </div>
    </div>
  </div>;
}
export { Menu };
