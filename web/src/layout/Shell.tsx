import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, BarChart3, CalendarDays, Home, LogOut, Menu, MessageCircle, Package, Receipt, Search, Settings, Truck, Users, BellRing, RotateCcw, X, ChevronRight, Plus, CalendarPlus, UserPlus, FilePlus2, Send, CornerDownLeft, LayoutGrid, ChevronsUpDown } from 'lucide-react';
import { api, CLINIC, DEMO, lockClinic, logout, mutate, resetDemo, setDemoRole, useApi, type Me } from '../lib/api';
import { cx, phone, relative } from '../lib/format';
import { Avatar, PetIcon } from '../ui/kit';
import { NewAppointment } from '../pages/Appointments';
import { NewClient } from '../pages/Clients';
import type { Role } from '@svc/core';

type NavItem = { to: string; label: string; short?: string; icon: typeof Home; end?: boolean };
const GROUPS: { label: string; items: NavItem[] }[] = [
  { label: 'Front desk', items: [
    { to: '/', label: 'Today', icon: Home, end: true },
    { to: '/appointments', label: 'Schedule', icon: CalendarDays },
    { to: '/clients', label: 'Clients & pets', short: 'Clients', icon: Users },
    { to: '/billing', label: 'Billing', icon: Receipt },
  ] },
  { label: 'Care & outreach', items: [
    { to: '/reminders', label: 'Reminders', icon: BellRing },
    { to: '/whatsapp', label: 'WhatsApp', icon: MessageCircle },
  ] },
  { label: 'Stock', items: [
    { to: '/inventory', label: 'Inventory', icon: Package },
    { to: '/vendors', label: 'Vendors & orders', short: 'Vendors', icon: Truck },
  ] },
  { label: 'Clinic', items: [
    { to: '/reports', label: 'Reports', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
  ] },
];
const PHONE_TABS = ['/', '/appointments', '/clients'];
const roleName = (r: Role) => r === 'frontdesk' ? 'Front desk' : r === 'manager' ? 'Practice manager' : 'Doctor';

/** Things people start most often, reachable from the New button, the phone plus button and the command bar. */
type Quick = 'appt' | 'client';
function useQuickActions(open: (q: Quick) => void) {
  const nav = useNavigate();
  return [
    { key: 'appt', label: 'Appointment', hint: 'Book a visit and send the WhatsApp confirmation', icon: CalendarPlus, run: () => open('appt') },
    { key: 'bill', label: 'Bill', hint: 'Charge a client for a visit, medicines or a service', icon: FilePlus2, run: () => nav('/billing/new') },
    { key: 'client', label: 'Client and pet', hint: 'Register a new pet parent with their first pet', icon: UserPlus, run: () => open('client') },
    { key: 'wa', label: 'WhatsApp message', hint: 'Open the inbox and write to a client', icon: Send, run: () => nav('/whatsapp/chats') },
  ];
}

function Mark({ className }: { className?: string }) {
  return <svg viewBox="0 0 64 64" className={className} fill="currentColor" aria-hidden><circle cx="22" cy="20" r="6" /><circle cx="42" cy="20" r="6" /><circle cx="13" cy="34" r="5" /><circle cx="51" cy="34" r="5" /><path d="M32 30c-9 0-15 9-15 15 0 5 4 7 8 7 3 0 5-2 7-2s4 2 7 2c4 0 8-2 8-7 0-6-6-15-15-15z" /></svg>;
}

export function Shell({ me, children }: { me: Me; children: ReactNode }) {
  const [more, setMore] = useState(false); const [search, setSearch] = useState(false); const [create, setCreate] = useState(false);
  const [quick, setQuick] = useState<Quick | null>(null); const loc = useLocation();
  const groups = useMemo(() => GROUPS.map(g => ({ ...g, items: g.items.filter(n => !(n.to === '/reports' && me.role === 'frontdesk')) })), [me.role]);
  const flat = groups.flatMap(g => g.items);
  const actions = useQuickActions(q => { setCreate(false); setSearch(false); setQuick(q); });
  useEffect(() => { setMore(false); setCreate(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); }
      else if (!typing && e.key === '/' && !document.querySelector('[role=dialog]')) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const path = loc.pathname.startsWith('/pets') ? '/clients' : loc.pathname;
  const current = flat.filter(n => n.end ? path === n.to : path.startsWith(n.to)).sort((a, b) => b.to.length - a.to.length)[0];

  return <div className="min-h-full">
    {/* sidebar: full on desktop, icon rail on tablets */}
    <aside className="no-print hidden md:flex fixed inset-y-0 left-0 z-30 flex-col bg-brand-900 text-white w-[84px] xl:w-[264px]">
      <div className="absolute inset-0 grain pointer-events-none" />
      <div className="relative h-[72px] flex items-center justify-center xl:justify-start xl:px-6 gap-3 shrink-0">
        <span className="grid place-items-center size-10 rounded-full bg-sun-400 text-brand-950"><Mark className="size-[22px]" /></span>
        <div className="hidden xl:block leading-tight"><div className="display text-[19px] font-[600]">SuperVets</div><div className="text-[11px] text-white/55 font-medium tracking-wide">Pet Clinic & Spa</div></div>
      </div>
      <div className="relative px-3 xl:px-4 pb-2">
        <CreateMenu actions={actions} open={create} setOpen={setCreate} />
      </div>
      <nav className="relative flex-1 overflow-y-auto no-scrollbar px-3 xl:px-4 py-2">
        {groups.map(g => <div key={g.label} className="mb-3">
          <p className="hidden xl:block px-3 pt-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[.12em] text-white/40">{g.label}</p>
          <div className="xl:hidden mx-auto my-2 h-px w-8 bg-white/10 first:hidden" />
          {g.items.map(n => <NavLink key={n.to} to={n.to} end={n.end} title={n.label}
            className={({ isActive }) => cx('relative flex flex-col xl:flex-row items-center gap-1 xl:gap-3 rounded-2xl xl:rounded-full py-2 xl:py-0 xl:h-10 xl:px-3 text-[10.5px] xl:text-[14px] font-medium transition mb-0.5',
              isActive ? 'bg-white text-brand-900' : 'text-white/70 hover:bg-white/[.07] hover:text-white')}>
            {({ isActive }) => <><n.icon className="size-[19px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} /><span className="xl:hidden leading-none">{n.short || n.label.split(' ')[0]}</span><span className="hidden xl:inline">{n.label}</span></>}
          </NavLink>)}
        </div>)}
      </nav>
      <UserBox me={me} />
    </aside>

    <div className="md:pl-[84px] xl:pl-[264px] min-h-full flex flex-col">
      <header className="no-print sticky top-0 z-20 bg-canvas/80 backdrop-blur-xl">
        <div className="h-16 md:h-[72px] max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center gap-2.5 sm:gap-3">
          <span className="md:hidden grid place-items-center size-10 rounded-full bg-brand-900 text-sun-400 shrink-0"><Mark className="size-[22px]" /></span>
          <div className="md:hidden min-w-0 flex-1 leading-tight"><div className="display text-[18px] font-[600] truncate">{current?.label || 'SuperVets'}</div></div>
          <button onClick={() => setSearch(true)} className="hidden md:flex flex-1 min-w-0 max-w-[520px] h-11 rounded-full bg-white border border-line items-center gap-2.5 px-4 text-[14px] text-muted hover:border-ink/20 transition">
            <Search className="size-[18px]" /><span className="truncate">Find a client, pet, phone number or product</span><kbd className="ml-auto hidden lg:inline text-[11px] font-semibold text-ink/50 bg-canvas rounded-full px-2 py-0.5">/</kbd>
          </button>
          <div className="hidden md:block flex-1" />
          <button onClick={() => setSearch(true)} className="md:hidden grid place-items-center size-10 rounded-full bg-white border border-line shrink-0" aria-label="Search"><Search className="size-[18px]" /></button>
          <Notifications />
        </div>
      </header>
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 pt-3 sm:pt-5 pb-32 md:pb-12">{children}</main>
    </div>

    {/* phone tab bar with a centre plus */}
    <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 pb-safe pointer-events-none">
      <div className="mx-3 mb-3 pointer-events-auto rounded-[26px] bg-brand-900 text-white shadow-pop grid grid-cols-5 h-[66px] items-center px-1 relative overflow-hidden">
        <div className="absolute inset-0 grain pointer-events-none" />
        {flat.filter(n => PHONE_TABS.includes(n.to)).slice(0, 2).map(n => <Tab key={n.to} n={n} />)}
        <div className="relative grid place-items-center"><button onClick={() => setCreate(true)} aria-label="Create" className="grid place-items-center size-12 rounded-full bg-sun-400 text-brand-950 shadow-lg active:scale-95 transition"><Plus className="size-6" strokeWidth={2.4} /></button></div>
        {flat.filter(n => PHONE_TABS.includes(n.to)).slice(2).map(n => <Tab key={n.to} n={n} />)}
        <button onClick={() => setMore(true)} className="relative flex flex-col items-center justify-center gap-1 text-[10.5px] font-medium text-white/65"><LayoutGrid className="size-[21px]" strokeWidth={1.8} />More</button>
      </div>
    </nav>
    {create && <div className="md:hidden"><ActionSheet actions={actions} onClose={() => setCreate(false)} /></div>}
    {more && <MoreSheet me={me} groups={groups} onClose={() => setMore(false)} />}
    {search && <CommandBar onClose={() => setSearch(false)} pages={flat} actions={actions} />}
    <NewAppointment open={quick === 'appt'} onClose={() => setQuick(null)} />
    {quick === 'client' && <NewClient open onClose={() => setQuick(null)} />}
  </div>;
}

function Tab({ n }: { n: NavItem }) {
  return <NavLink to={n.to} end={n.end} className={({ isActive }) => cx('relative flex flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition', isActive ? 'text-sun-400' : 'text-white/65')}>
    {({ isActive }) => <><n.icon className="size-[21px]" strokeWidth={isActive ? 2.3 : 1.8} />{n.short || n.label}</>}
  </NavLink>;
}

type Action = ReturnType<typeof useQuickActions>[number];
function CreateMenu({ actions, open, setOpen }: { actions: Action[]; open: boolean; setOpen: (v: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, [open, setOpen]);
  return <div ref={ref} className="relative hidden md:block">
    <button onClick={() => setOpen(!open)} className="w-full h-11 rounded-full bg-sun-400 text-brand-950 font-semibold text-[14px] flex items-center justify-center gap-2 hover:bg-sun-100 transition" aria-label="Create">
      <Plus className="size-5" strokeWidth={2.4} /><span className="hidden xl:inline">New</span>
    </button>
    {open && <div className="absolute left-0 top-full mt-2 w-[300px] rounded-3xl bg-white text-ink shadow-pop border border-line p-2 anim-pop z-40">
      {actions.map(a => <button key={a.key} onClick={() => { setOpen(false); a.run(); }} className="w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-canvas text-left">
        <span className="grid place-items-center size-10 rounded-full bg-brand-50 text-brand-700 shrink-0"><a.icon className="size-[18px]" /></span>
        <span className="min-w-0"><span className="block text-[14px] font-semibold">{a.label}</span><span className="block text-[12px] text-muted leading-snug">{a.hint}</span></span>
      </button>)}
    </div>}
  </div>;
}

function ActionSheet({ actions, onClose }: { actions: Action[]; onClose: () => void }) {
  return <div className="fixed inset-0 z-40">
    <div className="absolute inset-0 bg-brand-950/45 backdrop-blur-[2px] anim-fade" onClick={onClose} />
    <div className="absolute bottom-0 inset-x-0 bg-white rounded-t-[28px] p-4 pb-safe anim-sheet">
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/15" />
      <div className="flex items-center justify-between px-1 mb-3"><h2 className="display text-[22px] font-[560]">Start something new</h2>
        <button onClick={onClose} className="grid place-items-center size-9 rounded-full bg-canvas" aria-label="Close"><X className="size-[18px]" /></button></div>
      <div className="grid grid-cols-2 gap-2.5 pb-3">
        {actions.map(a => <button key={a.key} onClick={() => { onClose(); a.run(); }} className="flex flex-col items-start gap-3 rounded-3xl bg-canvas p-4 text-left active:scale-[.98] transition">
          <span className="grid place-items-center size-11 rounded-full bg-brand-800 text-white"><a.icon className="size-5" /></span>
          <span className="text-[15px] font-semibold leading-tight">{a.label}</span>
        </button>)}
      </div>
    </div>
  </div>;
}

function UserBox({ me }: { me: Me }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, [open]);
  return <div ref={ref} className="relative p-3 xl:p-4">
    <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-3 rounded-2xl p-2 bg-white/[.06] hover:bg-white/[.1] justify-center xl:justify-start transition">
      <Avatar name={me.name} size={36} color="#34795a" /><div className="hidden xl:block text-left min-w-0 flex-1"><div className="text-[13.5px] font-semibold truncate">{me.name}</div><div className="text-[11.5px] text-white/55">{roleName(me.role)}</div></div>
      <ChevronsUpDown className="hidden xl:block size-4 text-white/40" />
    </button>
    {open && <div className="absolute bottom-full left-3 mb-2 w-64 rounded-3xl bg-white text-ink shadow-pop border border-line p-2 anim-pop z-40"><UserMenu me={me} /></div>}
  </div>;
}
function UserMenu({ me }: { me: Me }) {
  const item = 'w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[14px] font-medium hover:bg-canvas text-left';
  return <div className="space-y-0.5">
    {CLINIC && <button onClick={lockClinic} className={item}><LogOut className="size-4" />Lock records</button>}
    {DEMO && !CLINIC && <>
      <p className="eyebrow px-3 pt-2 pb-1">View as</p>
      {(['manager', 'doctor', 'frontdesk'] as Role[]).map(r => <button key={r} onClick={() => setDemoRole(r)} className={cx(item, me.role === r && 'text-brand-800 bg-brand-50')}>{roleName(r)}</button>)}
      <button onClick={() => { if (confirm('Reset all demo data to the starting point?')) resetDemo(); }} className={cx(item, 'text-muted')}><RotateCcw className="size-4" />Reset demo data</button>
    </>}
    {!DEMO && <button onClick={logout} className={item}><LogOut className="size-4" />Sign out</button>}
  </div>;
}

function MoreSheet({ me, groups, onClose }: { me: Me; groups: typeof GROUPS; onClose: () => void }) {
  return <div className="fixed inset-0 z-40 md:hidden">
    <div className="absolute inset-0 bg-brand-950/45 backdrop-blur-[2px] anim-fade" onClick={onClose} />
    <div className="absolute bottom-0 inset-x-0 bg-white rounded-t-[28px] pb-safe anim-sheet max-h-[88dvh] overflow-y-auto">
      <div className="sticky top-0 bg-white pt-2.5 px-4 rounded-t-[28px]"><div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/15" />
        <div className="flex items-center gap-3 pb-3 border-b border-line"><Avatar name={me.name} size={42} /><div className="min-w-0"><div className="font-semibold truncate">{me.name}</div><div className="text-xs text-muted">{roleName(me.role)}</div></div>
          <button onClick={onClose} className="ml-auto grid place-items-center size-9 rounded-full bg-canvas" aria-label="Close"><X className="size-[18px]" /></button></div></div>
      <div className="px-4 pt-2">
        {groups.map(g => <div key={g.label} className="mt-3">
          <p className="eyebrow px-1 mb-2">{g.label}</p>
          <div className="grid grid-cols-3 gap-2">
            {g.items.map(n => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex flex-col items-center gap-2 rounded-2xl py-4 text-[12.5px] font-semibold text-center', isActive ? 'bg-brand-800 text-white' : 'bg-canvas')}>
              {({ isActive }) => <><n.icon className={cx('size-[22px]', isActive ? 'text-sun-400' : 'text-brand-700')} strokeWidth={1.9} />{n.short || n.label}</>}</NavLink>)}
          </div>
        </div>)}
        <div className="mt-4 mb-4 border-t border-line pt-2"><UserMenu me={me} /></div>
      </div>
    </div>
  </div>;
}

function Notifications() {
  const [open, setOpen] = useState(false); const nav = useNavigate(); const ref = useRef<HTMLDivElement>(null);
  const { data } = useApi('notifications.list');
  const unread = (data || []).filter(n => !n.read).length;
  useEffect(() => { const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  return <div ref={ref} className="relative shrink-0">
    <button onClick={() => setOpen(o => !o)} className="relative grid place-items-center size-10 md:size-11 rounded-full bg-white border border-line hover:border-ink/20 transition" aria-label="Notifications">
      <Bell className="size-[18px]" />{unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-coral-500 text-white text-[11px] font-bold grid place-items-center ring-2 ring-canvas">{unread}</span>}
    </button>
    {open && <div className="absolute right-0 mt-2 w-[min(380px,calc(100vw-32px))] rounded-3xl bg-white shadow-pop border border-line anim-pop overflow-hidden z-40">
      <div className="flex items-center justify-between px-5 py-4 border-b border-line"><span className="display text-[18px] font-[560]">Notifications</span>{unread > 0 && <button className="text-[13px] font-semibold text-brand-700" onClick={() => mutate('notifications.markRead', {})}>Mark all read</button>}</div>
      <div className="max-h-[60vh] overflow-y-auto scroll-thin p-1.5">
        {(data || []).length === 0 && <p className="text-sm text-muted p-6 text-center">You're all caught up.</p>}
        {(data || []).map(n => <button key={n.id} onClick={() => { mutate('notifications.markRead', { id: n.id }); setOpen(false); if (n.link) nav(n.link); }} className={cx('w-full text-left px-3.5 py-3 flex gap-3 rounded-2xl hover:bg-canvas', !n.read && 'bg-sun-50/70')}>
          <span className={cx('mt-1.5 size-2 rounded-full shrink-0', n.read ? 'bg-transparent' : 'bg-coral-500')} />
          <div className="min-w-0"><div className="text-sm font-semibold">{n.title}</div><div className="text-[13px] text-muted line-clamp-2">{n.body}</div><div className="text-[11px] text-muted mt-1">{relative(n.createdAt)}</div></div>
        </button>)}
      </div>
    </div>}
  </div>;
}

/** Search records, jump to any screen, or start a new task, all from one box. */
function CommandBar({ onClose, pages, actions }: { onClose: () => void; pages: NavItem[]; actions: Action[] }) {
  const [q, setQ] = useState(''); const [res, setRes] = useState<any>(null); const [sel, setSel] = useState(0); const nav = useNavigate();
  useEffect(() => { const t = setTimeout(() => { if (q.length >= 2) api('search', { q }).then(setRes); else setRes(null); }, 120); return () => clearTimeout(t); }, [q]);
  const go = (to: string) => { onClose(); nav(to); };
  const needle = q.trim().toLowerCase();
  type Item = { key: string; group: string; icon: ReactNode; title: string; sub?: string; run: () => void };
  const items: Item[] = [
    ...actions.filter(a => !needle || ('new ' + a.label).toLowerCase().includes(needle)).map(a => ({ key: 'a' + a.key, group: 'Start', icon: <span className="grid place-items-center size-9 rounded-full bg-brand-50 text-brand-700"><a.icon className="size-4" /></span>, title: 'New ' + a.label.toLowerCase(), sub: a.hint, run: () => { onClose(); a.run(); } })),
    ...(res?.clients || []).map((c: any) => ({ key: 'c' + c.id, group: 'Clients', icon: <Avatar name={c.name} size={36} />, title: c.name, sub: phone(c.phone), run: () => go(`/clients/${c.id}`) })),
    ...(res?.pets || []).map((p: any) => ({ key: 'p' + p.id, group: 'Pets', icon: <PetIcon species={p.species} size={36} />, title: p.name, sub: `${p.species} · ${p.owner}`, run: () => go(`/pets/${p.id}`) })),
    ...(res?.products || []).map((p: any) => ({ key: 'g' + p.id, group: 'Products & services', icon: <span className="grid place-items-center size-9 rounded-full bg-canvas"><Package className="size-4 text-muted" /></span>, title: p.name, sub: p.kind === 'good' ? `${p.stock} ${p.unit} in stock` : 'Service', run: () => go(p.kind === 'good' ? `/inventory/${p.id}` : '/inventory?tab=services') })),
    ...pages.filter(n => !needle || n.label.toLowerCase().includes(needle)).map(n => ({ key: 'n' + n.to, group: 'Go to', icon: <span className="grid place-items-center size-9 rounded-full bg-canvas"><n.icon className="size-4 text-ink/70" /></span>, title: n.label, run: () => go(n.to) })),
  ];
  useEffect(() => { setSel(0); }, [q, res]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(items.length - 1, s + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
      else if (e.key === 'Enter' && items[sel]) { e.preventDefault(); items[sel].run(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => { document.querySelector(`[data-cmd="${sel}"]`)?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  let last = '';
  return <div className="fixed inset-0 z-50 flex items-start justify-center sm:pt-[10vh]">
    <div className="absolute inset-0 bg-brand-950/45 backdrop-blur-[3px] anim-fade" onClick={onClose} />
    <div role="dialog" aria-modal="true" className="relative w-full sm:max-w-[620px] bg-white sm:rounded-3xl shadow-pop anim-pop h-full sm:h-auto flex flex-col overflow-hidden">
      <div className="flex items-center gap-3 px-5 h-16 border-b border-line"><Search className="size-5 text-brand-700" />
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search records or type a command" className="flex-1 h-full outline-none focus-visible:outline-none text-[17px] bg-transparent placeholder:text-ink/35" />
        <button onClick={onClose} className="text-[13px] font-semibold text-muted px-2.5 h-8 rounded-full bg-canvas">Esc</button></div>
      <div className="p-2 sm:max-h-[56vh] overflow-y-auto scroll-thin flex-1">
        {needle.length >= 2 && res && !res.clients.length && !res.pets.length && !res.products.length && <p className="text-sm text-muted px-4 py-3">No clients, pets or products match “{q}”.</p>}
        {items.map((it, i) => { const head = it.group !== last; last = it.group; return <div key={it.key}>
          {head && <p className="eyebrow px-3 pt-3 pb-1.5">{it.group}</p>}
          <button data-cmd={i} onMouseMove={() => setSel(i)} onClick={it.run} className={cx('w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-left', sel === i && 'bg-canvas')}>
            {it.icon}<div className="min-w-0 flex-1"><div className="font-semibold text-[14px] truncate">{it.title}</div>{it.sub && <div className="text-[12.5px] text-muted truncate">{it.sub}</div>}</div>
            {sel === i ? <CornerDownLeft className="size-4 text-ink/40" /> : <ChevronRight className="size-4 text-ink/25" />}
          </button></div>; })}
      </div>
      <div className="hidden sm:flex items-center gap-4 px-5 py-2.5 border-t border-line bg-paper text-[12px] text-muted"><span>↑ ↓ to move</span><span>Enter to open</span><span className="ml-auto">Type a name, pet or phone number</span></div>
    </div>
  </div>;
}
export { Menu };
