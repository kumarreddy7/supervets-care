import { useEffect, useState } from 'react';
import { Delete, Loader2, LockKeyhole } from 'lucide-react';
import type { Me } from '../lib/api';
import { login, staffForLogin, unlockClinic } from '../lib/api';
import { cx } from '../lib/format';
import { Avatar } from '../ui/kit';

const ROLE = { doctor: 'Doctor', frontdesk: 'Front desk', manager: 'Practice manager' } as const;

export default function Login({ onIn }: { onIn: (me: Me) => void }) {
  const [staff, setStaff] = useState<{ id: string; name: string; role: keyof typeof ROLE; color: string }[]>([]);
  const [who, setWho] = useState<string | null>(null); const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { staffForLogin().then(setStaff).catch(() => setErr('Cannot reach the server')); }, []);
  const person = staff.find(s => s.id === who);
  const press = (d: string) => { if (busy) return; setErr(''); setPin(p => (p + d).slice(0, 6)); };
  useEffect(() => {
    if (pin.length < 4 || !who) return;
    const t = setTimeout(async () => {
      setBusy(true);
      try { onIn(await login(who, pin)); } catch (e: any) { setErr(e.message || 'Wrong PIN'); setPin(''); } finally { setBusy(false); }
    }, pin.length >= 6 ? 0 : 450);
    return () => clearTimeout(t);
  }, [pin, who]); // eslint-disable-line
  useEffect(() => {
    if (!who) return;
    const k = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') setPin(p => p.slice(0, -1)); else if (e.key === 'Escape') { setWho(null); setPin(''); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [who, busy]); // eslint-disable-line
  return <div className="min-h-dvh grid lg:grid-cols-[1.05fr_1fr] bg-canvas">
    <div className="hidden lg:flex flex-col justify-between p-12 bg-brand-900 text-white relative overflow-hidden">
      <div className="absolute inset-0 grain pointer-events-none" /><div className="relative flex items-center gap-3 display text-[22px] font-[600]"><Paw className="size-11 p-2 rounded-full bg-sun-400 text-brand-950" />SuperVets Care</div>
      <div className="relative z-10 max-w-md"><h1 className="text-[52px] leading-[1.04]">Every pet, every visit, every reminder. <span className="italic text-sun-400">In one place.</span></h1>
        <p className="mt-4 text-white/75 text-lg">Appointments, records, billing and stock, with WhatsApp reminders that go out on their own.</p></div>
      <p className="relative text-sm text-white/60">SuperVets Pet Clinic and Spa</p>
      <Paw className="absolute -right-16 -bottom-20 size-[420px] text-white/[.05] rotate-[-18deg]" />
    </div>
    <div className="flex items-center justify-center p-5 sm:p-10">
      <div className="w-full max-w-sm">
        <div className="lg:hidden flex items-center gap-3 display text-[22px] font-[600] mb-10 text-brand-900"><Paw className="size-11 p-2 rounded-full bg-brand-900 text-sun-400" />SuperVets Care</div>
        {!person ? <>
          <h2 className="display text-[32px] font-[560] leading-tight">Who's signing in?</h2>
          <p className="text-sm text-muted mt-1 mb-6">Tap your name, then enter your PIN.</p>
          <div className="grid gap-2.5">{staff.map(s => <button key={s.id} onClick={() => { setWho(s.id); setPin(''); setErr(''); }} className="flex items-center gap-3 rounded-full bg-white border border-line pl-2 pr-5 py-2 text-left hover:shadow-lift hover:border-ink/15 transition">
            <Avatar name={s.name} color={s.color} size={42} /><div><div className="font-bold">{s.name}</div><div className="text-xs text-muted">{ROLE[s.role]}</div></div></button>)}
            {!staff.length && !err && <Loader2 className="size-6 animate-spin text-muted mx-auto my-8" />}</div>
          {err && <p className="text-sm text-coral-600 mt-4">{err}</p>}
        </> : <div className="text-center">
          <button onClick={() => { setWho(null); setPin(''); }} className="text-sm font-semibold text-brand-700 mb-6">Not you?</button>
          <div className="flex justify-center"><Avatar name={person.name} color={person.color} size={64} /></div>
          <h2 className="display text-[26px] font-[560] mt-3">{person.name}</h2>
          <p className="text-sm text-muted">Enter your PIN</p>
          <div className={cx('flex justify-center gap-3 my-6', err && 'animate-[shake_.35s]')}>{[0, 1, 2, 3].map(i => <span key={i} className={cx('size-3.5 rounded-full transition', i < pin.length ? 'bg-brand-800 scale-110' : 'bg-ink/15')} />)}</div>
          <p className="h-5 text-sm text-coral-600 mb-2">{busy ? <Loader2 className="size-4 animate-spin inline text-muted" /> : err}</p>
          <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <Key key={d} onClick={() => press(d)}>{d}</Key>)}
            <span /><Key onClick={() => press('0')}>0</Key>
            <Key onClick={() => setPin(p => p.slice(0, -1))} aria-label="Delete"><Delete className="size-5" /></Key>
          </div>
        </div>}
      </div>
    </div>
  </div>;
}

const Key = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} className="h-16 rounded-full bg-white border border-line display text-[26px] font-[500] grid place-items-center active:scale-95 active:bg-brand-50 transition hover:border-ink/20" />;
export function Paw({ className }: { className?: string }) {
  return <svg viewBox="0 0 64 64" className={className} fill="currentColor" aria-hidden><circle cx="22" cy="20" r="6" /><circle cx="42" cy="20" r="6" /><circle cx="13" cy="34" r="5" /><circle cx="51" cy="34" r="5" /><path d="M32 30c-9 0-15 9-15 15 0 5 4 7 8 7 3 0 5-2 7-2s4 2 7 2c4 0 8-2 8-7 0-6-6-15-15-15z" /></svg>;
}

/** Clinic build: one passphrase opens the clinic's records in this browser. */
export function Unlock({ onIn }: { onIn: (me: Me) => void }) {
  const [pass, setPass] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); if (!pass || busy) return; setBusy(true); setErr('');
    try { onIn(await unlockClinic(pass.trim())); } catch (x: any) { setErr(x.message || 'Could not open the records'); setBusy(false); }
  };
  return <div className="min-h-dvh grid lg:grid-cols-[1.05fr_1fr] bg-canvas">
    <div className="hidden lg:flex flex-col justify-between p-12 bg-brand-900 text-white relative overflow-hidden"><div className="absolute inset-0 grain pointer-events-none" />
      <div className="relative flex items-center gap-3 display text-[22px] font-[600]"><Paw className="size-11 p-2 rounded-full bg-sun-400 text-brand-950" />SuperVets Care</div>
      <h1 className="relative text-[52px] leading-[1.04] max-w-md">Good care starts with <span className="italic text-sun-400">a good record.</span></h1>
      <p className="relative text-sm text-white/60">SuperVets Pet Clinic and Spa</p>
      <Paw className="absolute -right-16 -bottom-20 size-[420px] text-white/[.05] rotate-[-18deg]" />
    </div>
    <div className="grid place-items-center p-5 sm:p-10">
    <form onSubmit={go} className="w-full max-w-sm">
      <div className="lg:hidden flex items-center gap-3 display text-[22px] font-[600] mb-10 text-brand-900"><Paw className="size-11 p-2 rounded-full bg-brand-900 text-sun-400" />SuperVets Care</div>
      <span className="grid place-items-center size-12 rounded-full bg-brand-50 text-brand-700 mb-4"><LockKeyhole className="size-5" /></span>
      <h2 className="display text-[32px] font-[560] leading-tight">Clinic records</h2>
      <p className="text-sm text-muted mt-1 mb-6">Enter the clinic passphrase to open client and pet records on this device.</p>
      <input type="password" autoFocus autoComplete="current-password" value={pass} onChange={e => { setPass(e.target.value); setErr(''); }} placeholder="Passphrase"
        className={cx('w-full h-12 rounded-full border bg-white px-5 text-base outline-none focus-visible:outline-none focus:ring-4 focus:ring-brand-500/15 focus:border-brand-500', err ? 'border-coral-500 animate-[shake_.35s]' : 'border-line')} />
      <p className="h-5 text-sm text-coral-600 mt-2">{err}</p>
      <button disabled={busy || !pass} className="mt-2 w-full h-12 rounded-full bg-brand-800 hover:bg-brand-900 text-white font-semibold disabled:opacity-60 flex items-center justify-center gap-2 transition">{busy && <Loader2 className="size-4 animate-spin" />}{busy ? 'Opening' : 'Open'}</button>
      <p className="text-xs text-muted mt-6">Changes you make are kept on this device, locked with the same passphrase.</p>
    </form>
    </div>
  </div>;
}
