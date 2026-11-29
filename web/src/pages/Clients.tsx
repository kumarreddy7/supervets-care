import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Users, Phone, Mail, MapPin, MessageCircle, ChevronLeft, Receipt, CalendarDays, Pencil, ChevronRight } from 'lucide-react';
import type { Client, Pet, Species } from '@svc/core';
import { mutate, useApi } from '../lib/api';
import { cx, dateShort, dateTime, inr, phone } from '../lib/format';
import { APPT, Avatar, Badge, Button, Card, Empty, Field, INV, Input, KV, Loading, MSG, PageHeader, PetIcon, Segmented, Select, Sheet, StatusBadge, Textarea, Toggle, useAction } from '../ui/kit';
import { ageText } from '@svc/core';
import { NewAppointment } from './Appointments';

export default function Clients() {
  const [q, setQ] = useState(''); const [filter, setFilter] = useState<'all' | 'optin' | 'no-optin' | 'dues'>('all'); const [add, setAdd] = useState(false); const nav = useNavigate();
  const { data, loading } = useApi('clients.list', { q, filter });
  return <div>
    <PageHeader title="Clients & pets" sub={data ? `${data.length} client${data.length === 1 ? '' : 's'}` : ' '} actions={<Button icon={<Plus className="size-4" />} onClick={() => setAdd(true)}>New client</Button>} />
    <div className="flex flex-col sm:flex-row gap-2 mb-4">
      <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, pet or mobile" className="sm:max-w-sm" />
      <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'optin', label: 'On WhatsApp' }, { value: 'no-optin', label: 'Not opted in' }, { value: 'dues', label: 'With dues' }]} />
    </div>
    {loading ? <Loading /> : !data?.length ? <Card><Empty icon={<Users className="size-6" />} title="No clients found" /></Card> :
      <Card pad={false}>
        <div className="hidden lg:grid grid-cols-[2fr_1.6fr_1.2fr_1fr_.9fr_24px] gap-4 px-5 py-3 text-xs font-bold uppercase tracking-wide text-muted border-b border-line"><span>Client</span><span>Pets</span><span>Mobile</span><span>Last visit</span><span className="text-right">Balance</span><span /></div>
        <ul className="divide-y divide-line/70">{data.map(c => <li key={c.id}>
          <button onClick={() => nav(`/clients/${c.id}`)} className="w-full text-left px-4 lg:px-5 py-3.5 hover:bg-canvas/70 grid grid-cols-[1fr_auto] lg:grid-cols-[2fr_1.6fr_1.2fr_1fr_.9fr_24px] gap-x-4 gap-y-1.5 items-center">
            <div className="flex items-center gap-3 min-w-0"><Avatar name={`${c.firstName} ${c.lastName}`} /><div className="min-w-0"><div className="font-semibold truncate">{c.firstName} {c.lastName}</div>
              <div className="text-xs text-muted flex items-center gap-1.5">{c.whatsappOptIn ? <span className="inline-flex items-center gap-1 text-wa font-semibold"><MessageCircle className="size-3" />WhatsApp</span> : <span>No WhatsApp</span>}{c.tags.map(t => <Badge key={t} tone="violet">{t}</Badge>)}</div></div></div>
            <div className="lg:hidden text-right">{c.balance > 0 ? <span className="text-sm font-bold text-coral-600">{inr(c.balance)}</span> : <span className="text-xs text-muted">{c.lastVisit ? dateShort(c.lastVisit) : 'New'}</span>}</div>
            <div className="flex flex-wrap gap-1.5 col-span-2 lg:col-span-1">{c.pets.map(p => <span key={p.id} className="inline-flex items-center gap-1.5 h-7 pl-0.5 pr-2.5 rounded-full bg-canvas text-[12.5px] font-semibold"><PetIcon species={p.species} size={24} />{p.name}</span>)}</div>
            <div className="hidden lg:block text-sm tabular">{phone(c.phone)}</div>
            <div className="hidden lg:block text-sm text-muted">{c.lastVisit ? dateShort(c.lastVisit) : 'No visits'}</div>
            <div className={cx('hidden lg:block text-right text-sm font-semibold tabular', c.balance > 0 ? 'text-coral-600' : 'text-muted')}>{c.balance > 0 ? inr(c.balance) : '—'}</div>
            <ChevronRight className="hidden lg:block size-4 text-muted" />
          </button></li>)}</ul>
      </Card>}
    <NewClient open={add} onClose={() => setAdd(false)} onCreated={c => { setAdd(false); nav(`/clients/${c.id}`); }} />
  </div>;
}

export function NewClient({ open, onClose, onCreated, client }: { open: boolean; onClose: () => void; onCreated?: (c: Client, p: Pet) => void; client?: Client }) {
  const edit = !!client;
  const [f, set] = useState<any>(client || { firstName: '', lastName: '', phone: '', email: '', address: '', city: 'Mumbai', whatsappOptIn: true });
  const [pet, setPet] = useState<any>({ name: '', species: 'Dog', breed: '', sex: 'Male', dob: '' });
  const { busy, run } = useAction();
  const up = (k: string) => (e: any) => set({ ...f, [k]: e.target.value });
  const save = () => run(async () => {
    if (!f.firstName) throw new Error('Enter the client\'s name');
    const c = await mutate('clients.save', { ...f, tags: f.tags || [] });
    if (edit) { onClose(); return; }
    if (!pet.name) throw new Error('Enter the pet\'s name');
    const p = await mutate('pets.save', { ...pet, clientId: c.id, dob: pet.dob || undefined });
    onCreated?.(c, p);
  }, edit ? 'Client updated' : 'Client and pet added');
  return <Sheet open={open} onClose={onClose} title={edit ? 'Edit client' : 'New client'} sub={edit ? undefined : 'Owner details and their first pet. More pets can be added later.'} wide
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{edit ? 'Save' : 'Add client'}</Button></>}>
    <div className="grid md:grid-cols-2 gap-x-6 gap-y-4">
      <div className="space-y-3.5">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">Owner</p>
        <div className="grid grid-cols-2 gap-3"><Field label="First name"><Input value={f.firstName} onChange={up('firstName')} autoFocus /></Field><Field label="Last name"><Input value={f.lastName} onChange={up('lastName')} /></Field></div>
        <Field label="Mobile (WhatsApp)"><Input inputMode="tel" value={f.phone} onChange={up('phone')} placeholder="98200 12345" /></Field>
        <Field label="Email (optional)"><Input type="email" value={f.email} onChange={up('email')} /></Field>
        <div className="grid grid-cols-[1.6fr_1fr] gap-3"><Field label="Address"><Input value={f.address} onChange={up('address')} /></Field><Field label="City"><Input value={f.city} onChange={up('city')} /></Field></div>
        <div className="flex items-start gap-3 rounded-xl bg-[#effaf3] p-3.5"><Toggle checked={f.whatsappOptIn} onChange={v => set({ ...f, whatsappOptIn: v })} label="WhatsApp consent" />
          <div className="text-sm"><div className="font-semibold">Send updates on WhatsApp</div><div className="text-muted text-xs mt-0.5">Client agreed to receive reminders, receipts and follow-ups. They can reply STOP anytime.</div></div></div>
      </div>
      {!edit && <div className="space-y-3.5">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">Pet</p>
        <Field label="Pet name"><Input value={pet.name} onChange={e => setPet({ ...pet, name: e.target.value })} /></Field>
        <Field label="Species"><div className="flex flex-wrap gap-1.5">{(['Dog', 'Cat', 'Rabbit', 'Bird', 'Other'] as Species[]).map(s => <button type="button" key={s} onClick={() => setPet({ ...pet, species: s })} className={cx('h-9 px-3 rounded-full text-[13px] font-semibold border inline-flex items-center gap-1.5', pet.species === s ? 'bg-brand-700 text-white border-brand-700' : 'bg-white border-line')}>{s}</button>)}</div></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Breed"><Input value={pet.breed} onChange={e => setPet({ ...pet, breed: e.target.value })} /></Field>
          <Field label="Sex"><Select value={pet.sex} onChange={e => setPet({ ...pet, sex: e.target.value })}><option>Male</option><option>Female</option></Select></Field></div>
        <Field label="Date of birth" hint="Used for age, vaccine schedules and birthday wishes."><Input type="date" value={pet.dob} onChange={e => setPet({ ...pet, dob: e.target.value })} /></Field>
      </div>}
    </div>
  </Sheet>;
}

export function ClientPage() {
  const { id } = useParams(); const { data, loading } = useApi('clients.get', { id: id! }); const [edit, setEdit] = useState(false); const [addPet, setAddPet] = useState(false); const [tab, setTab] = useState<'pets' | 'bills' | 'visits' | 'messages'>('pets');
  const { run } = useAction();
  if (loading || !data) return <Loading />;
  const c = data.client;
  return <div>
    <Link to="/clients" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />Clients</Link>
    <div className="grid lg:grid-cols-[340px_1fr] gap-5">
      <div className="space-y-4">
        <Card>
          <div className="flex items-center gap-3.5"><Avatar name={`${c.firstName} ${c.lastName}`} size={56} /><div className="min-w-0 flex-1"><h1 className="text-[26px] leading-tight truncate">{c.firstName} {c.lastName}</h1><p className="text-sm text-muted">Client since {dateShort(c.createdAt)}</p></div>
            <Button variant="ghost" size="icon" onClick={() => setEdit(true)} aria-label="Edit"><Pencil className="size-4" /></Button></div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <a href={`tel:${c.phone}`} className="h-11 rounded-full border border-line inline-flex items-center justify-center gap-2 text-sm font-semibold hover:bg-canvas"><Phone className="size-4 text-brand-700" />Call</a>
            <Link to={`/whatsapp/chat/${c.id}`} className="h-11 rounded-full bg-wa text-white inline-flex items-center justify-center gap-2 text-sm font-semibold"><MessageCircle className="size-4" />WhatsApp</Link>
          </div>
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center gap-2.5"><Phone className="size-4 text-muted" />{phone(c.phone)}</div>
            {c.email && <div className="flex items-center gap-2.5 min-w-0"><Mail className="size-4 text-muted shrink-0" /><span className="truncate">{c.email}</span></div>}
            {c.address && <div className="flex items-center gap-2.5"><MapPin className="size-4 text-muted" />{c.address}{c.city ? `, ${c.city}` : ''}</div>}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-canvas px-3.5 py-3">
            <div><div className="text-sm font-semibold">WhatsApp updates</div><div className="text-xs text-muted">{c.whatsappOptIn ? `Opted in ${c.optInAt ? dateShort(c.optInAt) : ''}` : 'Not receiving automated messages'}</div></div>
            <Toggle checked={c.whatsappOptIn} onChange={v => run(() => mutate('clients.save', { ...c, whatsappOptIn: v }), v ? 'WhatsApp turned on' : 'WhatsApp turned off')} label="WhatsApp updates" /></div>
        </Card>
        <Card><KV k="Balance due" v={<span className={data.balance > 0 ? 'text-coral-600 font-bold' : ''}>{inr(data.balance)}</span>} /><KV k="Invoices" v={data.invoices.length} /><KV k="Appointments" v={data.appointments.length} /><KV k="Messages" v={data.messages.length} /></Card>
      </div>
      <div>
        <Segmented className="mb-4" value={tab} onChange={setTab} options={[{ value: 'pets', label: 'Pets', count: data.pets.length }, { value: 'visits', label: 'Appointments', count: data.appointments.length }, { value: 'bills', label: 'Bills', count: data.invoices.length }, { value: 'messages', label: 'Messages', count: data.messages.length }]} />
        {tab === 'pets' && <div className="grid sm:grid-cols-2 gap-3">
          {data.pets.map(p => <Link key={p.id} to={`/pets/${p.id}`} className="bg-white rounded-2xl border border-line p-4 flex items-center gap-3.5 hover:shadow-lift transition">
            <PetIcon species={p.species} size={52} /><div className="flex-1 min-w-0"><div className="display text-[20px] font-[560]">{p.name}</div><div className="text-sm text-muted truncate">{p.breed || p.species} · {p.sex}{p.dob ? ` · ${ageText(p.dob)}` : ''}</div>
              <div className="text-xs text-muted mt-0.5">{p.weightKg ? `${p.weightKg} kg` : ''}{p.neutered ? ' · Neutered' : ''}</div></div><ChevronRight className="size-5 text-muted" /></Link>)}
          <button onClick={() => setAddPet(true)} className="rounded-2xl border-2 border-dashed border-line p-4 flex items-center justify-center gap-2 text-sm font-semibold text-brand-700 hover:border-brand-300 min-h-[88px]"><Plus className="size-4" />Add pet</button>
        </div>}
        {tab === 'visits' && <Card pad={false}><ul className="divide-y divide-line/70">{data.appointments.map(a => <li key={a.id} className="px-4 py-3 flex items-center gap-3"><CalendarDays className="size-4 text-muted" /><div className="flex-1 min-w-0"><div className="text-sm font-semibold">{dateTime(a.start)} · {a.type}</div><div className="text-xs text-muted truncate">{data.pets.find(p => p.id === a.petId)?.name}{a.reason ? ` · ${a.reason}` : ''}</div></div><StatusBadge map={APPT} s={a.status} /></li>)}
          {!data.appointments.length && <Empty title="No appointments yet" />}</ul></Card>}
        {tab === 'bills' && <Card pad={false}><ul className="divide-y divide-line/70">{data.invoices.map(i => <li key={i.id}><Link to={`/billing/${i.id}`} className="px-4 py-3 flex items-center gap-3 hover:bg-canvas"><Receipt className="size-4 text-muted" /><div className="flex-1 min-w-0"><div className="text-sm font-semibold">{i.number} · {dateShort(i.date)}</div><div className="text-xs text-muted truncate">{i.lines.map(l => l.description).join(', ')}</div></div><div className="text-right"><div className="text-sm font-bold tabular">{inr(i.total)}</div><StatusBadge map={INV} s={i.status} /></div></Link></li>)}
          {!data.invoices.length && <Empty title="No bills yet" />}</ul></Card>}
        {tab === 'messages' && <Card pad={false}><ul className="divide-y divide-line/70">{data.messages.slice(0, 40).map(m => <li key={m.id} className="px-4 py-3 flex gap-3"><MessageCircle className={cx('size-4 mt-0.5 shrink-0', m.direction === 'in' ? 'text-wa' : 'text-muted')} /><div className="flex-1 min-w-0"><div className="text-sm">{m.body}</div><div className="text-xs text-muted mt-1">{dateTime(m.sentAt || m.scheduledAt)}</div></div><StatusBadge map={MSG} s={m.status} /></li>)}
          {!data.messages.length && <Empty title="No messages yet" />}</ul></Card>}
      </div>
    </div>
    {edit && <NewClient open client={c} onClose={() => setEdit(false)} />}
    <PetForm open={addPet} onClose={() => setAddPet(false)} clientId={c.id} />
  </div>;
}

export function PetForm({ open, onClose, clientId, pet }: { open: boolean; onClose: () => void; clientId: string; pet?: Pet }) {
  const [f, set] = useState<any>(pet || { name: '', species: 'Dog', breed: '', sex: 'Male', dob: '', color: '', weightKg: '', microchip: '', neutered: false, allergies: '' });
  const { busy, run } = useAction();
  const up = (k: string) => (e: any) => set({ ...f, [k]: e.target.value });
  return <Sheet open={open} onClose={onClose} title={pet ? `Edit ${pet.name}` : 'Add pet'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => run(async () => { if (!f.name) throw new Error('Enter a name'); await mutate('pets.save', { ...f, clientId, weightKg: f.weightKg ? Number(f.weightKg) : undefined, dob: f.dob || undefined }); onClose(); }, 'Saved')}>Save</Button></>}>
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3"><Field label="Name"><Input value={f.name} onChange={up('name')} /></Field><Field label="Species"><Select value={f.species} onChange={up('species')}>{['Dog', 'Cat', 'Rabbit', 'Bird', 'Hamster', 'Guinea pig', 'Turtle', 'Other'].map(s => <option key={s}>{s}</option>)}</Select></Field></div>
      <div className="grid grid-cols-2 gap-3"><Field label="Breed"><Input value={f.breed} onChange={up('breed')} /></Field><Field label="Sex"><Select value={f.sex} onChange={up('sex')}><option>Male</option><option>Female</option></Select></Field></div>
      <div className="grid grid-cols-2 gap-3"><Field label="Date of birth"><Input type="date" value={f.dob || ''} onChange={up('dob')} /></Field><Field label="Weight (kg)"><Input inputMode="decimal" value={f.weightKg || ''} onChange={up('weightKg')} /></Field></div>
      <div className="grid grid-cols-2 gap-3"><Field label="Colour"><Input value={f.color || ''} onChange={up('color')} /></Field><Field label="Microchip"><Input value={f.microchip || ''} onChange={up('microchip')} /></Field></div>
      <Field label="Allergies / alerts"><Textarea value={f.allergies || ''} onChange={up('allergies')} placeholder="e.g. Allergic to penicillin, aggressive when muzzled" /></Field>
      <label className="flex items-center gap-3 text-sm font-semibold"><Toggle checked={!!f.neutered} onChange={v => set({ ...f, neutered: v })} />Neutered / spayed</label>
    </div>
  </Sheet>;
}

export function PetAppointmentButton({ pet, client }: { pet: Pet; client: Client }) {
  const [open, setOpen] = useState(false);
  return <><Button variant="secondary" icon={<CalendarDays className="size-4" />} onClick={() => setOpen(true)}>Book</Button>
    <NewAppointment open={open} onClose={() => setOpen(false)} pet={{ petId: pet.id, clientId: client.id, petName: pet.name, clientName: `${client.firstName} ${client.lastName}`, species: pet.species }} /></>;
}
