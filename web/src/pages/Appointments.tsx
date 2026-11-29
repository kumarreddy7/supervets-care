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

  return <div>
    <PageHeader title="Schedule" sub={`${appts.length} appointments · ${counts.waiting} waiting · ${counts.done} done`} actions={<Button icon={<Plus className="size-4" />} onClick={() => setBook({})}>New appointment</Button>} />
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <div className="flex items-center bg-white rounded-xl border border-line h-11">
        <button onClick={() => shift(-1)} className="grid place-items-center w-10 h-full hover:bg-canvas rounded-l-xl" aria-label="Previous day"><ChevronLeft className="size-4" /></button>
        <label className="relative px-2 h-full flex items-center gap-2 text-sm font-semibold cursor-pointer"><CalendarDays className="size-4 text-brand-700" />{dateLong(day)}
          <input type="date" value={day} onChange={e => e.target.value && setDay(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" /></label>
        <button onClick={() => shift(1)} className="grid place-items-center w-10 h-full hover:bg-canvas rounded-r-xl" aria-label="Next day"><ChevronRight className="size-4" /></button>
      </div>
      {day !== todayYmd() && <Button variant="secondary" onClick={() => setDay(todayYmd())}>Today</Button>}
      <Select value={doc} onChange={e => setDoc(e.target.value)} className="w-auto min-w-[160px]"><option value="">All doctors</option>{doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
      <Segmented className="ml-auto hidden md:inline-flex" value={view} onChange={setView} options={[{ value: 'board', label: 'Day board' }, { value: 'list', label: 'List' }]} />
    </div>

    {loading ? <Loading /> : <>
      {/* board on tablet/desktop */}
      <div className={cx(view === 'board' ? 'hidden md:block' : 'hidden')}>
        <Card pad={false} className="overflow-hidden">
          <div className="grid" style={{ gridTemplateColumns: `64px repeat(${(doc ? doctors.filter(d => d.id === doc) : doctors).length}, minmax(0,1fr))` }}>
            <div className="border-b border-line bg-canvas/60" />
            {(doc ? doctors.filter(d => d.id === doc) : doctors).map(d => <div key={d.id} className="border-b border-l border-line bg-canvas/60 px-4 py-3 flex items-center gap-2 font-bold text-sm"><span className="size-2.5 rounded-full" style={{ background: d.color }} />{d.name}
              <span className="ml-auto text-xs font-semibold text-muted">{appts.filter(a => a.staffId === d.id).length}</span></div>)}
            {HOURS.map(h => <Row key={h} h={h} day={day} doctors={doc ? doctors.filter(d => d.id === doc) : doctors} appts={appts} onOpen={setOpen} onBook={(start, staffId) => setBook({ start, staffId })} />)}
          </div>
        </Card>
      </div>
      {/* list everywhere on phones */}
      <div className={cx(view === 'board' ? 'md:hidden' : '')}>
        {appts.length === 0 ? <Card><Empty icon={<CalendarDays className="size-6" />} title="No appointments" sub="Nothing booked for this day." action={<Button onClick={() => setBook({})} icon={<Plus className="size-4" />}>Book one</Button>} /></Card> :
          <div className="space-y-2.5">{appts.map(a => <button key={a.id} onClick={() => setOpen(a)} className="w-full text-left bg-white rounded-2xl border border-line/70 shadow-card p-3.5 flex items-center gap-3 hover:border-brand-200">
            <div className="w-[58px] text-center shrink-0"><div className="font-bold text-sm tabular">{time(a.start)}</div><div className="text-[11px] text-muted">{a.durationMin}m</div></div>
            <span className="w-1 self-stretch rounded-full" style={{ background: a.color }} />
            <PetIcon species={a.species} size={38} />
            <div className="flex-1 min-w-0"><div className="font-semibold truncate">{a.petName} <span className="text-muted font-normal">· {a.clientName}</span></div><div className="text-xs text-muted truncate">{a.type} · {a.doctor}</div></div>
            <StatusBadge map={APPT} s={a.status} />
          </button>)}</div>}
      </div>
    </>}
    <NewAppointment open={!!book} onClose={() => setBook(null)} initial={book || undefined} day={day} />
    <ApptSheet appt={open} onClose={() => setOpen(null)} />
  </div>;
}

function Row({ h, day, doctors, appts, onOpen, onBook }: { h: number; day: string; doctors: any[]; appts: any[]; onOpen: (a: any) => void; onBook: (start: string, staffId: string) => void }) {
  const hourOf = (a: any) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date(a.start)));
  return <>
    <div className="border-b border-line/70 text-[11px] font-semibold text-muted text-right pr-2.5 pt-2">{h > 12 ? h - 12 : h} {h >= 12 ? 'pm' : 'am'}</div>
    {doctors.map(d => {
      const list = appts.filter(a => a.staffId === d.id && hourOf(a) === h);
      return <div key={d.id} className="border-b border-l border-line/70 min-h-[64px] p-1.5 space-y-1.5 group relative">
        {list.map(a => <button key={a.id} onClick={() => onOpen(a)} className={cx('w-full text-left rounded-lg px-2.5 py-1.5 border-l-[3px] text-[13px] transition hover:shadow-card', a.status === 'completed' ? 'bg-gray-50 opacity-70' : a.status === 'no_show' ? 'bg-coral-50' : 'bg-brand-50/60')} style={{ borderColor: a.color }}>
          <div className="flex items-center gap-1.5"><span className="font-bold tabular">{time(a.start)}</span><span className="font-semibold truncate">{a.petName}</span><span className="ml-auto"><StatusBadge map={APPT} s={a.status} /></span></div>
          <div className="text-xs text-muted truncate">{a.type} · {a.clientName}</div>
        </button>)}
        <button onClick={() => onBook(atLocal(day, h, list.length ? 30 : 0).toISOString(), d.id)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-full h-7 rounded-lg border border-dashed border-brand-300 text-brand-700 text-xs font-semibold inline-flex items-center justify-center gap-1"><Plus className="size-3.5" />Book</button>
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
        <Field label="Type"><div className="flex flex-wrap gap-1.5">{TYPES.map(t => <button type="button" key={t} onClick={() => setType(t)} className={cx('h-9 px-3 rounded-full text-[13px] font-semibold border transition', type === t ? 'bg-brand-700 text-white border-brand-700' : 'bg-white border-line hover:border-brand-300')}>{t}</button>)}</div></Field>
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
      {appt.reason && <div className="rounded-xl bg-canvas px-3.5 py-2.5 text-sm"><span className="text-muted">Reason: </span>{appt.reason}</div>}
      <div className="grid grid-cols-3 gap-2">
        <a href={`tel:${appt.clientPhone}`} className="flex flex-col items-center gap-1.5 rounded-xl border border-line py-3 text-xs font-semibold hover:bg-canvas"><Phone className="size-5 text-brand-700" />Call</a>
        <button onClick={remind} disabled={busy} className="flex flex-col items-center gap-1.5 rounded-xl border border-line py-3 text-xs font-semibold hover:bg-canvas"><MessageCircle className="size-5 text-wa" />Send reminder</button>
        <Link to={`/pets/${appt.petId}?visit=${appt.id}`} onClick={onClose} className="flex flex-col items-center gap-1.5 rounded-xl border border-line py-3 text-xs font-semibold hover:bg-canvas"><Stethoscope className="size-5 text-violet-600" />Open record</Link>
      </div>
      {appt.checkedInAt && <p className="text-xs text-muted flex items-center gap-1.5"><Clock className="size-3.5" />Checked in at {time(appt.checkedInAt)}</p>}
      <Field label="Notes"><Textarea defaultValue={appt.notes} onBlur={e => e.target.value !== (appt.notes || '') && mutate('appointments.save', { id: appt.id, petId: appt.petId, staffId: appt.staffId, start: appt.start, durationMin: appt.durationMin, type: appt.type, reason: appt.reason, notes: e.target.value })} placeholder="Front desk notes" /></Field>
    </div>
  </Sheet>;
}
