import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Phone, MessageCircle, Stethoscope, UserCheck, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { atLocal, addDays, ymd, type ApptStatus, type ApptType } from '@svc/core';
import { mutate, useApi } from '../lib/api';
import { cx, dateLong, phone, time, todayYmd } from '../lib/format';
import { APPT, Button, Card, Empty, Field, Input, Loading, PageHeader, PetIcon, Segmented, Select, Sheet, StatusBadge, Textarea, useAction } from '../ui/kit';
import { PetPicker, type PickedPet } from '../ui/pickers';
import { NewClient } from './Clients';

const TYPES: ApptType[] = ['Consultation', 'Vaccination', 'Follow-up', 'Surgery', 'Grooming', 'Dental', 'Lab', 'Home visit'];
const HOURS = Array.from({ length: 12 }, (_, i) => 9 + i); // 9 am – 8 pm

export default function Appointments() {
  const [day, setDay] = useState(todayYmd()); const [view, setView] = useState<'board' | 'list'>('board'); const [doc, setDoc] = useState('');
  const [book, setBook] = useState<{ start?: string; staffId?: string } | null>(null); const [open, setOpen] = useState<any>(null);
  const from = atLocal(day, 0).toISOString(); const to = atLocal(ymd(addDays(day + 'T12:00:00Z', 1)), 0).toISOString();
  const { data, loading } = useApi('appointments.list', { from, to }); const { data: staff } = useApi('staff.list');
  const doctors = (staff || []).filter(s => s.role === 'doctor' && s.active);
  const appts = (data || []).filter(a => a.status !== 'cancelled' && (!doc || a.staffId === doc));
  const counts = useMemo(() => ({ waiting: appts.filter(a => a.status === 'checked_in').length, done: appts.filter(a => a.status === 'completed').length }), [appts]);
  const shift = (n: number) => setDay(ymd(addDays(day + 'T12:00:00Z', n)));
  const today = todayYmd();
  // a strip of seven days around the chosen one, starting on Monday
  const week = useMemo(() => { const d = new Date(day + 'T12:00:00Z'); const mon = addDays(day + 'T12:00:00Z', -((d.getUTCDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => ymd(addDays(mon, i))); }, [day]);
  const shown = doc ? doctors.filter(d => d.id === doc) : doctors;

  return <div>
    <PageHeader eyebrow={day === today ? 'Today' : dateLong(day)} title="Schedule" sub={`${appts.length} appointment${appts.length === 1 ? '' : 's'} · ${counts.waiting} waiting · ${counts.done} done`} actions={<Button icon={<Plus className="size-4" />} onClick={() => setBook({})}>New appointment</Button>} />

    <div className="rounded-3xl bg-white border border-line p-2 sm:p-2.5 mb-4 flex items-center gap-1 sm:gap-2">
      <button onClick={() => shift(-7)} className="grid place-items-center size-10 rounded-full hover:bg-canvas shrink-0" aria-label="Previous week"><ChevronLeft className="size-[18px]" /></button>
      <div className="flex-1 grid grid-cols-7 gap-1">
        {week.map(w => { const d = new Date(w + 'T12:00:00Z'); const on = w === day; return <button key={w} onClick={() => setDay(w)}
          className={cx('flex flex-col items-center rounded-2xl py-1.5 sm:py-2 transition', on ? 'bg-brand-800 text-white' : 'hover:bg-canvas')}>
          <span className={cx('text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider', on ? 'text-white/65' : 'text-muted')}>{new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(d).slice(0, 3)}</span>
          <span className="display-num text-[19px] sm:text-[22px] leading-tight">{d.getUTCDate()}</span>
          <span className={cx('size-1.5 rounded-full', w === today ? (on ? 'bg-sun-400' : 'bg-coral-500') : 'bg-transparent')} />
        </button>; })}
      </div>
      <button onClick={() => shift(7)} className="grid place-items-center size-10 rounded-full hover:bg-canvas shrink-0" aria-label="Next week"><ChevronRight className="size-[18px]" /></button>
      <label className="hidden sm:grid relative place-items-center size-10 rounded-full bg-canvas hover:bg-line cursor-pointer shrink-0" title="Pick a date"><CalendarDays className="size-[18px] text-brand-700" />
        <input type="date" value={day} onChange={e => e.target.value && setDay(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Pick a date" /></label>
    </div>

    <div className="flex flex-wrap items-center gap-2 mb-5">
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        <Chip on={!doc} onClick={() => setDoc('')}>All doctors</Chip>
        {doctors.map(d => <Chip key={d.id} on={doc === d.id} onClick={() => setDoc(doc === d.id ? '' : d.id)}><span className="size-2 rounded-full" style={{ background: d.color }} />{d.name}</Chip>)}
      </div>
      {day !== today && <Button size="sm" variant="ghost" onClick={() => setDay(today)}>Back to today</Button>}
      <Segmented className="ml-auto hidden md:inline-flex" value={view} onChange={setView} options={[{ value: 'board', label: 'Day board' }, { value: 'list', label: 'List' }]} />
    </div>

    {loading ? <Loading /> : <>
      <div className={cx(view === 'board' ? 'hidden md:block' : 'hidden')}>
        <Card pad={false} className="overflow-hidden">
          <div className="grid" style={{ gridTemplateColumns: `68px repeat(${shown.length}, minmax(0,1fr))` }}>
            <div className="border-b border-line bg-paper" />
            {shown.map(d => <div key={d.id} className="border-b border-l border-line bg-paper px-4 py-3.5 flex items-center gap-2.5">
              <span className="size-2.5 rounded-full" style={{ background: d.color }} /><span className="font-semibold text-[14px] truncate">{d.name}</span>
              <span className="ml-auto text-[12px] font-semibold text-muted bg-white border border-line rounded-full px-2 py-0.5">{appts.filter(a => a.staffId === d.id).length}</span></div>)}
            {HOURS.map(h => <Row key={h} h={h} day={day} doctors={shown} appts={appts} onOpen={setOpen} onBook={(start, staffId) => setBook({ start, staffId })} />)}
          </div>
        </Card>
      </div>
      <div className={cx(view === 'board' ? 'md:hidden' : '')}>
        {appts.length === 0 ? <Card><Empty icon={<CalendarDays className="size-6" />} title="Nothing booked" sub="This day is open. Book a visit or pick another day above." action={<Button onClick={() => setBook({})} icon={<Plus className="size-4" />}>Book one</Button>} /></Card> :
          <ol className="relative space-y-2.5 before:absolute before:left-[35px] before:top-3 before:bottom-3 before:w-px before:bg-line">{appts.map(a => <li key={a.id}><button onClick={() => setOpen(a)} className="relative w-full text-left flex items-center gap-3">
            <div className="w-[72px] shrink-0 flex flex-col items-center"><span className="relative z-10 bg-canvas px-1 text-[13px] font-semibold tabular">{time(a.start)}</span><span className="relative z-10 bg-canvas px-1 text-[11px] text-muted">{a.durationMin} min</span></div>
            <div className={cx('flex-1 min-w-0 bg-white rounded-2xl border border-line p-3 flex items-center gap-3 hover:shadow-lift transition', ['completed', 'no_show'].includes(a.status) && 'opacity-70')} style={{ boxShadow: `inset 3px 0 0 ${a.color}` }}>
              <PetIcon species={a.species} size={38} />
              <div className="flex-1 min-w-0"><div className="font-semibold truncate">{a.petName} <span className="text-muted font-normal">· {a.clientName}</span></div><div className="text-xs text-muted truncate">{a.type} · {a.doctor}{a.reason ? ` · ${a.reason}` : ''}</div></div>
              <StatusBadge map={APPT} s={a.status} />
            </div>
          </button></li>)}</ol>}
      </div>
    </>}
    <NewAppointment open={!!book} onClose={() => setBook(null)} initial={book || undefined} day={day} />
    <ApptSheet appt={open} onClose={() => setOpen(null)} />
  </div>;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={cx('inline-flex items-center gap-2 h-9 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap border transition', on ? 'bg-ink text-white border-ink' : 'bg-white border-line text-ink/75 hover:border-ink/25')}>{children}</button>;
}

function Row({ h, day, doctors, appts, onOpen, onBook }: { h: number; day: string; doctors: any[]; appts: any[]; onOpen: (a: any) => void; onBook: (start: string, staffId: string) => void }) {
  const hourOf = (a: any) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date(a.start)));
  const nowHour = day === todayYmd() ? Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date())) : -1;
  return <>
    <div className={cx('border-b border-line/70 text-[11.5px] font-semibold text-right pr-3 pt-2.5', nowHour === h ? 'text-coral-600' : 'text-muted')}>{h > 12 ? h - 12 : h} {h >= 12 ? 'pm' : 'am'}{nowHour === h && <div className="text-[10px] uppercase tracking-wider">now</div>}</div>
    {doctors.map(d => {
      const list = appts.filter(a => a.staffId === d.id && hourOf(a) === h);
      return <div key={d.id} className={cx('border-b border-l border-line/70 min-h-[68px] p-1.5 space-y-1.5 group relative', nowHour === h && 'bg-coral-50/40')}>
        {list.map(a => <button key={a.id} onClick={() => onOpen(a)} className={cx('w-full text-left rounded-xl px-3 py-2 text-[13px] transition hover:shadow-lift border border-line', a.status === 'completed' ? 'bg-paper opacity-75' : a.status === 'no_show' ? 'bg-coral-50 border-coral-100' : 'bg-white')} style={{ boxShadow: `inset 3px 0 0 ${a.color}` }}>
          <div className="flex items-center gap-1.5"><span className="font-semibold tabular">{time(a.start)}</span><span className="font-semibold truncate">{a.petName}</span><span className="ml-auto"><StatusBadge map={APPT} s={a.status} /></span></div>
          <div className="text-xs text-muted truncate mt-0.5">{a.type} · {a.clientName}</div>
        </button>)}
        <button onClick={() => onBook(atLocal(day, h, list.length ? 30 : 0).toISOString(), d.id)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-full h-8 rounded-xl border border-dashed border-brand-300 text-brand-700 text-xs font-semibold inline-flex items-center justify-center gap-1 bg-brand-50/50"><Plus className="size-3.5" />Book {h > 12 ? h - 12 : h}{list.length ? ':30' : ':00'}</button>
      </div>;
    })}
  </>;
}

export function NewAppointment({ open, onClose, initial, day, pet }: { open: boolean; onClose: () => void; initial?: { start?: string; staffId?: string }; day?: string; pet?: PickedPet }) {
  const { data: staff } = useApi('staff.list'); const doctors = (staff || []).filter(s => s.role === 'doctor');
  const [picked, setPicked] = useState<PickedPet | undefined>(pet); const [newClient, setNewClient] = useState(false);
  const init = initial?.start ? new Date(initial.start) : null;
  const [date, setDate] = useState(init ? ymd(init) : day || todayYmd());
  const [tm, setTm] = useState(init ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(init) : '11:00');
  const [staffId, setStaff] = useState(initial?.staffId || ''); const [type, setType] = useState<ApptType>('Consultation'); const [dur, setDur] = useState(20); const [reason, setReason] = useState('');
  const { busy, run } = useAction();
  const initStart = initial?.start; const initStaff = initial?.staffId;
  useEffect(() => {
    if (!open) return;
    setPicked(pet);
    if (initStart) { const d = new Date(initStart); setDate(ymd(d)); setTm(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)); }
    if (initStaff) setStaff(initStaff);
  }, [open, initStart, initStaff, pet?.petId]); // eslint-disable-line
  const save = () => run(async () => {
    if (!picked) throw new Error('Choose the pet first');
    const [hh, mm] = tm.split(':').map(Number);
    await mutate('appointments.save', { petId: picked.petId, staffId: staffId || doctors[0]?.id, start: atLocal(date, hh, mm).toISOString(), durationMin: dur, type, reason });
    onClose();
  }, 'Appointment booked. WhatsApp confirmation queued.');
  return <>
    <Sheet open={open && !newClient} onClose={onClose} title="New appointment" sub="The client gets a WhatsApp confirmation and reminders automatically." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Book appointment</Button></>}>
      <div className="space-y-4">
        <Field label="Pet"><PetPicker value={picked} onChange={setPicked} onNewClient={() => setNewClient(true)} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Date"><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field><Field label="Time"><Input type="time" step={300} value={tm} onChange={e => setTm(e.target.value)} /></Field></div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Doctor"><Select value={staffId || doctors[0]?.id || ''} onChange={e => setStaff(e.target.value)}>{doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
          <Field label="Length"><Select value={dur} onChange={e => setDur(Number(e.target.value))}>{[10, 15, 20, 30, 45, 60, 90, 120].map(m => <option key={m} value={m}>{m} min</option>)}</Select></Field>
        </div>
        <Field label="Type"><div className="flex flex-wrap gap-1.5">{TYPES.map(t => <button type="button" key={t} onClick={() => setType(t)} className={cx('h-9 px-3 rounded-full text-[13px] font-semibold border transition', type === t ? 'bg-brand-800 text-white border-brand-800' : 'bg-white border-line hover:border-ink/25')}>{t}</button>)}</div></Field>
        <Field label="Reason (optional)"><Input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. vomiting since yesterday" /></Field>
      </div>
    </Sheet>
    <NewClient open={newClient} onClose={() => setNewClient(false)} onCreated={(c, p) => { setPicked({ petId: p.id, clientId: c.id, petName: p.name, clientName: `${c.firstName} ${c.lastName}`, species: p.species }); setNewClient(false); }} />
  </>;
}

export function ApptSheet({ appt, onClose }: { appt: any; onClose: () => void }) {
  const { busy, run } = useAction();
  if (!appt) return null;
  const set = (status: ApptStatus, msg: string) => run(async () => { await mutate('appointments.setStatus', { id: appt.id, status }); onClose(); }, msg);
  const remind = () => run(() => mutate('messages.sendTemplate', { templateKey: 'appointment_reminder', related: { type: 'appointment', id: appt.id } }), 'Reminder sent on WhatsApp');
  const next: { s: ApptStatus; label: string; icon: any; variant?: any }[] =
    appt.status === 'booked' || appt.status === 'confirmed' ? [{ s: 'checked_in', label: 'Check in', icon: UserCheck }] :
    appt.status === 'checked_in' ? [{ s: 'in_consult', label: 'Start consult', icon: Stethoscope }] :
    appt.status === 'in_consult' ? [{ s: 'completed', label: 'Mark done', icon: CheckCircle2 }] : [];
  return <Sheet open onClose={onClose} title={`${appt.petName} · ${appt.type}`} sub={`${dateLong(appt.start)} at ${time(appt.start)} with ${appt.doctor}`}
    footer={<>{['booked', 'confirmed'].includes(appt.status) && <><Button variant="ghost" onClick={() => set('no_show', 'Marked as no show')} icon={<XCircle className="size-4" />}>No show</Button><Button variant="ghost" onClick={() => set('cancelled', 'Appointment cancelled')}>Cancel</Button></>}
      {next.map(n => <Button key={n.s} loading={busy} onClick={() => set(n.s, `${appt.petName}: ${APPT[n.s].label}`)} icon={<n.icon className="size-4" />}>{n.label}</Button>)}</>}>
    <div className="space-y-4">
      <div className="flex items-center gap-3"><PetIcon species={appt.species} size={48} /><div className="flex-1"><div className="font-bold text-lg">{appt.petName}</div><div className="text-sm text-muted">{appt.clientName} · {phone(appt.clientPhone)}</div></div><StatusBadge map={APPT} s={appt.status} /></div>
      {appt.reason && <div className="rounded-2xl bg-sun-50 px-4 py-3 text-sm"><span className="text-sun-600 font-semibold">Reason: </span>{appt.reason}</div>}
      <div className="grid grid-cols-3 gap-2">
        <a href={`tel:${appt.clientPhone}`} className="flex flex-col items-center gap-1.5 rounded-2xl bg-canvas py-3.5 text-xs font-semibold hover:bg-line transition"><Phone className="size-5 text-brand-700" />Call</a>
        <button onClick={remind} disabled={busy} className="flex flex-col items-center gap-1.5 rounded-2xl bg-canvas py-3.5 text-xs font-semibold hover:bg-line transition"><MessageCircle className="size-5 text-wa" />Send reminder</button>
        <Link to={`/pets/${appt.petId}?visit=${appt.id}`} onClick={onClose} className="flex flex-col items-center gap-1.5 rounded-2xl bg-canvas py-3.5 text-xs font-semibold hover:bg-line transition"><Stethoscope className="size-5 text-violet-600" />Open record</Link>
      </div>
      {appt.checkedInAt && <p className="text-xs text-muted flex items-center gap-1.5"><Clock className="size-3.5" />Checked in at {time(appt.checkedInAt)}</p>}
      <Field label="Notes"><Textarea defaultValue={appt.notes} onBlur={e => e.target.value !== (appt.notes || '') && mutate('appointments.save', { id: appt.id, petId: appt.petId, staffId: appt.staffId, start: appt.start, durationMin: appt.durationMin, type: appt.type, reason: appt.reason, notes: e.target.value })} placeholder="Front desk notes" /></Field>
    </div>
  </Sheet>;
}
