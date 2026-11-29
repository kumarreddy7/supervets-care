import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Stethoscope, Syringe, Receipt, Pencil, AlertTriangle, Thermometer, Weight, HeartPulse, Wind, BellRing, Check, Plus, MessageCircle } from 'lucide-react';
import { VACCINES, ageText, addDays, ymd } from '@svc/core';
import { mutate, useApi, type Me } from '../lib/api';
import { cx, dateLong, dateShort, dueLabel, inr, phone, time, todayYmd } from '../lib/format';
import { Badge, Button, Card, Empty, Field, INV, Input, Loading, PetIcon, Segmented, Select, Sheet, StatusBadge, Textarea, useAction } from '../ui/kit';
import { PetAppointmentButton, PetForm } from './Clients';

export default function PetPage({ me }: { me: Me }) {
  const { id } = useParams(); const [sp, setSp] = useSearchParams(); const nav = useNavigate();
  const { data, loading } = useApi('pets.get', { id: id! });
  const [tab, setTab] = useState<'record' | 'vaccines' | 'reminders' | 'bills'>('record');
  const [visit, setVisit] = useState(false); const [vacc, setVacc] = useState(false); const [edit, setEdit] = useState(false);
  useEffect(() => { if (sp.get('visit')) { setVisit(true); } }, [sp]);
  if (loading || !data) return <Loading />;
  const { pet, client } = data; const today = todayYmd();
  const due = data.reminders.filter(r => r.status === 'pending');
  return <div>
    <Link to={`/clients/${client.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />{client.firstName} {client.lastName}</Link>
    <Card className="mb-5">
      <div className="flex flex-col xl:flex-row xl:items-center gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <PetIcon species={pet.species} size={64} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap"><h1 className="text-[30px] sm:text-[34px] leading-tight">{pet.name}</h1>{pet.status !== 'active' && <Badge>{pet.status}</Badge>}
              <button onClick={() => setEdit(true)} className="text-muted hover:text-ink" aria-label="Edit pet"><Pencil className="size-4" /></button></div>
            <p className="text-sm text-muted">{[pet.species, pet.breed, pet.sex, pet.dob && ageText(pet.dob), pet.color].filter(Boolean).join(' · ')}</p>
            <p className="text-sm mt-0.5"><Link to={`/clients/${client.id}`} className="font-semibold hover:underline">{client.firstName} {client.lastName}</Link> <span className="text-muted">· {phone(client.phone)}</span>{client.whatsappOptIn && <MessageCircle className="inline size-3.5 text-wa ml-1.5 -mt-0.5" />}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2">
          {me.role !== 'frontdesk' && <Button icon={<Stethoscope className="size-4" />} onClick={() => setVisit(true)}>New visit</Button>}
          <Button variant="secondary" icon={<Syringe className="size-4" />} onClick={() => setVacc(true)}>Vaccine</Button>
          <PetAppointmentButton pet={pet} client={client} />
          <Button variant="secondary" icon={<Receipt className="size-4" />} onClick={() => nav(`/billing/new?pet=${pet.id}`)}>Bill</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
        {[{ l: 'Weight', v: pet.weightKg ? `${pet.weightKg} kg` : '—', i: Weight }, { l: 'Microchip', v: pet.microchip || '—', i: Check }, { l: 'Neutered', v: pet.neutered ? 'Yes' : 'No', i: Check }, { l: 'Last visit', v: data.visits[0] ? dateShort(data.visits[0].date) : '—', i: Stethoscope }]
          .map(x => <div key={x.l} className="rounded-xl bg-canvas px-3.5 py-2.5"><div className="text-[11.5px] text-muted font-semibold">{x.l}</div><div className="text-sm font-bold truncate">{x.v}</div></div>)}
      </div>
      {pet.allergies && <div className="mt-3 flex gap-2 rounded-xl bg-coral-50 text-coral-600 px-3.5 py-2.5 text-sm font-medium"><AlertTriangle className="size-4 mt-0.5 shrink-0" />{pet.allergies}</div>}
      {due.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{due.slice(0, 4).map(r => <Badge key={r.id} tone={r.dueDate < today ? 'red' : 'amber'} dot>{r.title}: {dueLabel(r.dueDate, today)}</Badge>)}</div>}
    </Card>

    <Segmented className="mb-4" value={tab} onChange={setTab} options={[{ value: 'record', label: 'Medical record', count: data.visits.length }, { value: 'vaccines', label: 'Vaccines', count: data.vaccinations.length }, { value: 'reminders', label: 'Reminders', count: due.length }, { value: 'bills', label: 'Bills', count: data.invoices.length }]} />

    {tab === 'record' && <div className="space-y-3">
      {data.visits.length === 0 && <Card><Empty icon={<Stethoscope className="size-6" />} title="No visits recorded yet" /></Card>}
      {data.visits.map(v => <Card key={v.id}>
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div><div className="font-bold">{v.complaint}</div><div className="text-xs text-muted">{dateLong(v.date)} at {time(v.date)}</div></div>
          <div className="flex gap-2">{v.followUpDate && <Badge tone="blue">Follow-up {dateShort(v.followUpDate)}</Badge>}{v.invoiceId ? <Link to={`/billing/${v.invoiceId}`}><Badge tone="green">Billed</Badge></Link> : <Link to={`/billing/new?pet=${pet.id}&visit=${v.id}`}><Badge tone="amber">Not billed</Badge></Link>}</div>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          {v.vitals.weightKg && <Vital i={Weight} l={`${v.vitals.weightKg} kg`} />}{v.vitals.tempF && <Vital i={Thermometer} l={`${v.vitals.tempF} °F`} />}
          {v.vitals.heartRate && <Vital i={HeartPulse} l={`${v.vitals.heartRate} bpm`} />}{v.vitals.respRate && <Vital i={Wind} l={`${v.vitals.respRate} /min`} />}
        </div>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
          {[['Subjective', v.subjective], ['Objective', v.objective], ['Assessment', v.assessment], ['Plan', v.plan]].filter(x => x[1]).map(([k, val]) => <div key={k}><dt className="text-[11.5px] font-bold uppercase tracking-wide text-muted">{k}</dt><dd className="mt-0.5 leading-relaxed">{val}</dd></div>)}
        </dl>
      </Card>)}
    </div>}

    {tab === 'vaccines' && <Card pad={false}>
      <ul className="divide-y divide-line/70">{data.vaccinations.map(v => <li key={v.id} className="px-4 py-3 flex items-center gap-3">
        <span className="grid place-items-center size-9 rounded-xl bg-violet-50 text-violet-700"><Syringe className="size-4" /></span>
        <div className="flex-1 min-w-0"><div className="text-sm font-semibold">{v.vaccine}</div><div className="text-xs text-muted">Given {dateShort(v.givenOn)}{v.batch ? ` · batch ${v.batch}` : ''}</div></div>
        {v.nextDue && <Badge tone={v.nextDue < today ? 'red' : 'teal'}>Next {dateShort(v.nextDue)}</Badge>}</li>)}
        {!data.vaccinations.length && <Empty title="No vaccines recorded" />}</ul>
    </Card>}

    {tab === 'reminders' && <Reminders pet={pet} list={data.reminders} />}

    {tab === 'bills' && <Card pad={false}><ul className="divide-y divide-line/70">{data.invoices.map(i => <li key={i.id}><Link to={`/billing/${i.id}`} className="px-4 py-3 flex items-center gap-3 hover:bg-canvas"><Receipt className="size-4 text-muted" /><div className="flex-1 min-w-0"><div className="text-sm font-semibold">{i.number} · {dateShort(i.date)}</div><div className="text-xs text-muted truncate">{i.lines.map(l => l.description).join(', ')}</div></div><div className="text-right"><div className="text-sm font-bold tabular">{inr(i.total)}</div><StatusBadge map={INV} s={i.status} /></div></Link></li>)}
      {!data.invoices.length && <Empty title="No bills" />}</ul></Card>}

    <VisitForm open={visit} onClose={() => { setVisit(false); if (sp.get('visit')) setSp({}); }} pet={pet} me={me} appointmentId={sp.get('visit') || undefined} />
    <VaccineForm open={vacc} onClose={() => setVacc(false)} pet={pet} me={me} />
    {edit && <PetForm open pet={pet} clientId={client.id} onClose={() => setEdit(false)} />}
  </div>;
}

const Vital = ({ i: I, l }: { i: any; l: string }) => <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-canvas text-xs font-semibold"><I className="size-3.5 text-muted" />{l}</span>;

function Reminders({ pet, list }: { pet: any; list: any[] }) {
  const [add, setAdd] = useState(false); const [f, set] = useState({ title: '', dueDate: ymd(addDays(new Date(), 30)) }); const { busy, run } = useAction(); const today = todayYmd();
  return <Card>
    <div className="flex justify-between items-center mb-2"><p className="text-sm text-muted">Pending reminders are sent automatically on WhatsApp.</p><Button size="sm" variant="soft" icon={<Plus className="size-4" />} onClick={() => setAdd(true)}>Add</Button></div>
    <ul className="divide-y divide-line/70">{list.map(r => <li key={r.id} className="py-3 flex items-center gap-3">
      <BellRing className={cx('size-4', r.status === 'pending' ? 'text-brand-700' : 'text-muted')} />
      <div className="flex-1 min-w-0"><div className={cx('text-sm font-semibold', r.status !== 'pending' && 'line-through text-muted')}>{r.title}</div><div className="text-xs text-muted">{dateShort(r.dueDate)} · {r.kind}</div></div>
      {r.status === 'pending' ? <><Badge tone={r.dueDate < today ? 'red' : 'gray'}>{dueLabel(r.dueDate, today)}</Badge><Button size="sm" variant="ghost" onClick={() => run(() => mutate('reminders.setStatus', { id: r.id, status: 'done' }), 'Marked done')}>Done</Button></> : <Badge>{r.status}</Badge>}
    </li>)}{!list.length && <Empty title="No reminders" />}</ul>
    <Sheet open={add} onClose={() => setAdd(false)} title="Custom reminder" footer={<Button loading={busy} onClick={() => run(async () => { await mutate('reminders.save', { petId: pet.id, title: f.title, dueDate: f.dueDate, kind: 'custom' }); setAdd(false); }, 'Reminder added')}>Save</Button>}>
      <div className="space-y-3"><Field label="What"><Input value={f.title} onChange={e => set({ ...f, title: e.target.value })} placeholder="e.g. Deworming" /></Field><Field label="Due on"><Input type="date" value={f.dueDate} onChange={e => set({ ...f, dueDate: e.target.value })} /></Field></div>
    </Sheet>
  </Card>;
}

function VisitForm({ open, onClose, pet, me, appointmentId }: { open: boolean; onClose: () => void; pet: any; me: Me; appointmentId?: string }) {
  const { data: staff } = useApi('staff.list'); const nav = useNavigate();
  const empty = { complaint: '', subjective: '', objective: '', assessment: '', plan: '', weightKg: pet.weightKg || '', tempF: '', heartRate: '', respRate: '', followUp: '', staffId: me.role === 'doctor' ? me.id : '' };
  const [f, set] = useState<any>(empty); const { busy, run } = useAction();
  const up = (k: string) => (e: any) => set({ ...f, [k]: e.target.value });
  const save = (bill: boolean) => run(async () => {
    if (!f.complaint) throw new Error('Enter the reason for visit');
    const num = (x: any) => x === '' ? undefined : Number(x);
    const v = await mutate('visits.save', { petId: pet.id, staffId: f.staffId || staff?.find(s => s.role === 'doctor')?.id!, appointmentId, complaint: f.complaint, subjective: f.subjective, objective: f.objective, assessment: f.assessment, plan: f.plan,
      vitals: { weightKg: num(f.weightKg), tempF: num(f.tempF), heartRate: num(f.heartRate), respRate: num(f.respRate) }, followUpDate: f.followUp || undefined });
    set(empty); onClose(); if (bill) nav(`/billing/new?pet=${pet.id}&visit=${v.id}`);
  }, 'Visit saved');
  const quick = [7, 14, 30];
  return <Sheet open={open} onClose={onClose} wide title={`New visit · ${pet.name}`} sub="Subjective, objective, assessment and plan" footer={<><Button variant="secondary" onClick={() => save(false)} loading={busy}>Save</Button><Button onClick={() => save(true)} loading={busy} icon={<Receipt className="size-4" />}>Save and bill</Button></>}>
    <div className="space-y-4">
      <div className="grid sm:grid-cols-[1.6fr_1fr] gap-3"><Field label="Reason for visit"><Input value={f.complaint} onChange={up('complaint')} placeholder="e.g. Vomiting since morning" autoFocus /></Field>
        <Field label="Doctor"><Select value={f.staffId} onChange={up('staffId')}><option value="">Select</option>{(staff || []).filter(s => s.role === 'doctor').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Field label="Weight (kg)"><Input inputMode="decimal" value={f.weightKg} onChange={up('weightKg')} /></Field><Field label="Temp (°F)"><Input inputMode="decimal" value={f.tempF} onChange={up('tempF')} /></Field>
        <Field label="Heart rate"><Input inputMode="numeric" value={f.heartRate} onChange={up('heartRate')} /></Field><Field label="Resp. rate"><Input inputMode="numeric" value={f.respRate} onChange={up('respRate')} /></Field>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <Field label="Subjective (history from owner)"><Textarea value={f.subjective} onChange={up('subjective')} /></Field>
        <Field label="Objective (exam findings)"><Textarea value={f.objective} onChange={up('objective')} /></Field>
        <Field label="Assessment (diagnosis)"><Textarea value={f.assessment} onChange={up('assessment')} /></Field>
        <Field label="Plan (treatment, medicines)"><Textarea value={f.plan} onChange={up('plan')} /></Field>
      </div>
      <Field label="Follow-up" hint="A WhatsApp follow-up goes to the owner on this date at 10 am.">
        <div className="flex flex-wrap gap-2 items-center">{quick.map(d => { const v = ymd(addDays(new Date(), d)); return <button type="button" key={d} onClick={() => set({ ...f, followUp: f.followUp === v ? '' : v })} className={cx('h-9 px-3 rounded-full text-[13px] font-semibold border', f.followUp === v ? 'bg-brand-700 text-white border-brand-700' : 'bg-white border-line')}>{d} days</button>; })}
          <Input type="date" value={f.followUp} onChange={up('followUp')} className="w-auto" /></div>
      </Field>
    </div>
  </Sheet>;
}

function VaccineForm({ open, onClose, pet, me }: { open: boolean; onClose: () => void; pet: any; me: Me }) {
  const list = VACCINES[pet.species] || VACCINES.Other;
  const [f, set] = useState({ vaccine: list[0].name, givenOn: todayYmd(), interval: list[0].intervalDays, batch: '', bill: true }); const { busy, run } = useAction(); const nav = useNavigate();
  return <Sheet open={open} onClose={onClose} title={`Vaccinate ${pet.name}`} sub="The next dose is scheduled and the owner is reminded on WhatsApp." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
    <Button loading={busy} onClick={() => run(async () => { await mutate('vaccinations.add', { petId: pet.id, vaccine: f.vaccine, givenOn: f.givenOn, intervalDays: f.interval, batch: f.batch, staffId: me.role === 'doctor' ? me.id : undefined }); onClose(); if (f.bill) nav(`/billing/new?pet=${pet.id}&vaccine=${encodeURIComponent(f.vaccine)}`); }, 'Vaccine recorded')}>Save</Button></>}>
    <div className="space-y-3.5">
      <Field label="Vaccine"><div className="grid gap-2">{list.map(v => <button type="button" key={v.name} onClick={() => set({ ...f, vaccine: v.name, interval: v.intervalDays })} className={cx('text-left rounded-xl border px-3.5 py-2.5 flex items-center justify-between', f.vaccine === v.name ? 'border-brand-500 bg-brand-50' : 'border-line')}>
        <span className="text-sm font-semibold">{v.name}</span><span className="text-xs text-muted">next in {v.intervalDays >= 365 ? '1 year' : `${v.intervalDays} days`}</span></button>)}</div></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Given on"><Input type="date" value={f.givenOn} onChange={e => set({ ...f, givenOn: e.target.value })} /></Field><Field label="Batch no."><Input value={f.batch} onChange={e => set({ ...f, batch: e.target.value })} /></Field></div>
      <Field label="Next dose due" hint={`Reminder on ${dateShort(ymd(addDays(f.givenOn + 'T12:00:00Z', f.interval)))}`}><Select value={f.interval} onChange={e => set({ ...f, interval: Number(e.target.value) })}>{[21, 28, 90, 180, 365, 730, 1095].map(d => <option key={d} value={d}>{d < 365 ? `${d} days` : `${d / 365} year${d > 365 ? 's' : ''}`}</option>)}</Select></Field>
      <label className="flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" checked={f.bill} onChange={e => set({ ...f, bill: e.target.checked })} className="size-4 accent-brand-700" />Create the bill next</label>
    </div>
  </Sheet>;
}
