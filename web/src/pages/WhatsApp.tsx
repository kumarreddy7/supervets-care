import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MessageCircle, Send, CheckCheck, Check, Clock, AlertCircle, RotateCw, X, ChevronLeft, Zap, FileText, Wifi, WifiOff, Search, Reply, ChevronRight } from 'lucide-react';
import type { Me } from '../lib/api';
import { mutate, useApi } from '../lib/api';
import { cx, dateTime, initials, phone, relative, time } from '../lib/format';
import { Avatar, Badge, Button, Card, CardHeader, Empty, Field, Input, Loading, MSG, PageHeader, Segmented, Select, Sheet, StatusBadge, Textarea, Toggle, useAction } from '../ui/kit';

const SAMPLE: Record<string, string> = { clinic: 'SuperVets Pet Clinic and Spa', clinic_phone: '+91 75065 62266', client: 'Anjali', pet: 'Bruno', date: 'Mon, 1 Dec', time: '11:30 am', doctor: 'Dr D Sravya P M', type: 'consultation', vaccine: 'Rabies booster', amount: '₹1,850', method: 'UPI', invoice: 'INV-1042', balance: '₹0', vendor: 'Ramesh', po: 'PO-0031', items: '6', count: '4', lines: '• Drontal Plus x 20\n• Nexgard 10-25kg x 12' };
const fill = (body: string) => body.replace(/\{\{(\w+)\}\}/g, (_, k) => SAMPLE[k] ?? `[${k}]`);

function Tabs({ active }: { active: string }) {
  const nav = useNavigate();
  return <Segmented className="mb-4" value={active} onChange={v => nav(v === 'overview' ? '/whatsapp' : `/whatsapp/${v}`)} options={[{ value: 'overview', label: 'Automations' }, { value: 'chats', label: 'Chats' }, { value: 'log', label: 'Message log' }, { value: 'templates', label: 'Templates' }]} />;
}

function Tick({ s }: { s: string }) {
  if (s === 'read') return <CheckCheck className="size-3.5 text-sky-500" />;
  if (s === 'delivered') return <CheckCheck className="size-3.5 text-muted" />;
  if (s === 'sent') return <Check className="size-3.5 text-muted" />;
  if (s === 'failed') return <AlertCircle className="size-3.5 text-coral-500" />;
  if (s === 'queued') return <Clock className="size-3.5 text-muted" />;
  return null;
}

export default function WhatsApp({ me }: { me: Me }) {
  const { data: st } = useApi('messages.stats', { days: 30 }); const { data: autos, loading } = useApi('automations.list'); const { data: settings } = useApi('settings.get');
  const { run } = useAction(); const canEdit = me.role === 'manager';
  const live = settings?.whatsapp.mode === 'live';
  const groups: [string, string[]][] = [['Appointments', ['appointment_booked', 'appointment_reminder_24h', 'appointment_reminder_2h']], ['Vaccines and follow-ups', ['vaccine_due_7d', 'vaccine_due_day', 'vaccine_overdue_7d', 'visit_followup', 'post_visit_checkin']], ['Payments', ['payment_receipt', 'payment_due_7d']], ['Clinic and suppliers', ['pet_birthday', 'purchase_order', 'low_stock_digest']]];
  return <div>
    <PageHeader title="WhatsApp" sub="Reminders, follow-ups and receipts that send themselves" />
    <Tabs active="overview" />
    <div className={cx('rounded-2xl p-4 sm:p-5 mb-5 flex flex-col sm:flex-row sm:items-center gap-3', live ? 'bg-[#e7f7ed]' : 'bg-amber-50')}>
      <span className={cx('grid place-items-center size-11 rounded-2xl shrink-0', live ? 'bg-wa text-white' : 'bg-amber-100 text-amber-700')}>{live ? <Wifi className="size-5" /> : <WifiOff className="size-5" />}</span>
      <div className="flex-1"><div className="font-bold">{live ? `Connected to WhatsApp Business · ${settings?.whatsapp.displayNumber}` : 'Practice mode: messages are simulated'}</div>
        <div className="text-sm text-muted">{live ? 'Messages go out through the WhatsApp Cloud API. Quiet hours are respected.' : 'Everything works end to end, but nothing reaches clients until the clinic number is connected in Settings.'}</div></div>
      {canEdit && <Link to="/settings#whatsapp"><Button variant={live ? 'secondary' : 'primary'} size="sm">{live ? 'Settings' : 'Connect number'}</Button></Link>}
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
      {[['Sent, 30 days', st?.sent ?? '—', ''], ['Delivered', st ? `${st.deliveryRate}%` : '—', `${st?.delivered ?? 0} messages`], ['Read', st ? `${st.readRate}%` : '—', `${st?.read ?? 0} messages`], ['Client replies', st?.replies ?? '—', ''], ['Scheduled', st?.queued ?? '—', st?.failed ? `${st.failed} failed` : 'none failed']].map(([k, v, s], i) => <Card key={i} className={cx('!p-4', i === 4 && 'col-span-2 lg:col-span-1')}><div className="text-xs font-semibold text-muted">{k}</div><div className="display-num text-[30px] leading-none mt-2.5">{v}</div>{s && <div className={cx('text-xs mt-0.5', String(s).includes('failed') && !String(s).startsWith('none') ? 'text-coral-600 font-semibold' : 'text-muted')}>{s}</div>}</Card>)}
    </div>
    {loading ? <Loading /> : <div className="grid lg:grid-cols-2 gap-5">{groups.map(([title, keys]) => <Card key={title}>
      <CardHeader title={title} icon={<Zap className="size-4" />} />
      <ul className="divide-y divide-line/70">{keys.map(k => autos!.find(a => a.key === k)).filter(Boolean).map(a => <li key={a!.id} className="py-3 flex items-start gap-3">
        <div className="flex-1 min-w-0"><div className="text-sm font-semibold">{a!.name}</div><div className="text-xs text-muted">{a!.description}</div>
          <div className="text-[11px] text-muted mt-1">{a!.sent30} sent in 30 days{a!.queued ? ` · ${a!.queued} scheduled` : ''}{a!.failed30 ? <span className="text-coral-600 font-semibold"> · {a!.failed30} failed</span> : ''}</div></div>
        <Toggle checked={a!.enabled} onChange={v => canEdit ? run(() => mutate('automations.save', { id: a!.id, enabled: v }), v ? `${a!.name} turned on` : `${a!.name} paused`) : undefined} />
      </li>)}</ul>
    </Card>)}</div>}
    {!canEdit && <p className="text-xs text-muted mt-4">Only the practice manager can switch automations on or off.</p>}
    <p className="text-xs text-muted mt-4">Messages are never sent between {settings?.quietStart ?? 21}:00 and {String(settings?.quietEnd ?? 9).padStart(2, '0')}:00. Anything due in that window waits until the morning. Clients who reply STOP are opted out automatically.</p>
  </div>;
}

export function Log() {
  const [sp] = useSearchParams(); const [status, setStatus] = useState<any>(sp.get('status') || 'all'); const [q, setQ] = useState('');
  const { data, loading } = useApi('messages.list', { status, q }); const { run } = useAction(); const [open, setOpen] = useState<any>(null);
  return <div>
    <PageHeader title="WhatsApp" sub="Every message sent, scheduled or received" />
    <Tabs active="log" />
    <div className="flex flex-col sm:flex-row gap-2 mb-4">
      <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, number or text" className="sm:max-w-xs" />
      <Segmented value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'queued', label: 'Scheduled' }, { value: 'read', label: 'Read' }, { value: 'failed', label: 'Failed' }, { value: 'received', label: 'Replies' }]} />
    </div>
    {loading ? <Loading /> : !data?.length ? <Card><Empty icon={<MessageCircle className="size-6" />} title="No messages" /></Card> :
      <Card pad={false}><ul className="divide-y divide-line/70">{data.map(m => <li key={m.id}><button onClick={() => setOpen(m)} className="w-full text-left flex items-start gap-3 px-4 sm:px-5 py-3 hover:bg-canvas/70">
        <span className={cx('mt-0.5 grid place-items-center size-9 rounded-full shrink-0', m.direction === 'in' ? 'bg-[#e7f7ed] text-wa' : 'bg-canvas text-muted')}>{m.direction === 'in' ? <Reply className="size-4" /> : <Send className="size-4" />}</span>
        <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{m.name}<span className="text-muted font-normal"> · {m.direction === 'in' ? 'reply' : m.templateName || 'Text message'}</span></div>
          <div className="text-xs text-muted line-clamp-1">{m.body}</div>{m.error && <div className="text-xs text-coral-600 mt-0.5">{m.error}</div>}</div>
        <div className="text-right shrink-0"><StatusBadge map={MSG} s={m.status} /><div className="text-[11px] text-muted mt-1">{m.status === 'queued' ? `at ${dateTime(m.scheduledAt)}` : relative(m.sentAt || m.scheduledAt)}</div></div>
      </button></li>)}</ul></Card>}
    {open && <Sheet open onClose={() => setOpen(null)} title={open.name} sub={`${phone(open.toPhone)} · ${open.templateName || (open.direction === 'in' ? 'Reply' : 'Text')}`}
      footer={<>{open.clientId && <Link to={`/whatsapp/chat/${open.clientId}`}><Button variant="secondary">Open chat</Button></Link>}
        {open.status === 'failed' && <Button icon={<RotateCw className="size-4" />} onClick={() => run(async () => { await mutate('messages.retry', { id: open.id }); setOpen(null); }, 'Queued to retry')}>Retry</Button>}
        {open.status === 'queued' && <Button variant="danger" icon={<X className="size-4" />} onClick={() => run(async () => { await mutate('messages.cancel', { id: open.id }); setOpen(null); }, 'Message cancelled')}>Cancel message</Button>}</>}>
      <div className="rounded-2xl bg-[#efeae2] p-4"><div className={cx('max-w-[90%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap shadow-sm', open.direction === 'in' ? 'bg-white' : 'bg-[#d9fdd3] ml-auto')}>{open.body}</div></div>
      <div className="mt-4 text-sm space-y-1.5">
        {[['Scheduled', open.scheduledAt], ['Sent', open.sentAt], ['Delivered', open.deliveredAt], ['Read', open.readAt]].filter(x => x[1]).map(([k, v]) => <div key={k} className="flex justify-between"><span className="text-muted">{k}</span><span className="font-medium">{dateTime(v)}</span></div>)}
        {open.attempts > 0 && <div className="flex justify-between"><span className="text-muted">Attempts</span><span className="font-medium">{open.attempts}</span></div>}
        {open.error && <p className="text-coral-600 pt-1">{open.error}</p>}
      </div>
    </Sheet>}
  </div>;
}

export function Chats() {
  const { data, loading } = useApi('messages.list', {}); const [q, setQ] = useState(''); const nav = useNavigate();
  const convos = useMemo(() => {
    const m = new Map<string, any>();
    (data || []).filter(x => x.clientId).forEach(x => { const c = m.get(x.clientId!); if (!c) m.set(x.clientId!, { clientId: x.clientId, name: x.name, last: x, unread: x.direction === 'in' ? 1 : 0, done: x.direction !== 'in' }); else if (!c.done) { if (x.direction === 'in') c.unread++; else c.done = true; } });
    return [...m.values()].filter(c => !q || c.name.toLowerCase().includes(q.toLowerCase()));
  }, [data, q]);
  return <div>
    <PageHeader title="WhatsApp" sub="Conversations with clients" />
    <Tabs active="chats" />
    <div className="relative mb-4 sm:max-w-sm"><Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search clients" className="pl-10" /></div>
    {loading ? <Loading /> : <Card pad={false}><ul className="divide-y divide-line/70">{convos.slice(0, 80).map(c => <li key={c.clientId}><button onClick={() => nav(`/whatsapp/chat/${c.clientId}`)} className="w-full text-left flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-canvas/70">
      <Avatar name={c.name} size={42} />
      <div className="flex-1 min-w-0"><div className="flex justify-between gap-2"><span className="text-sm font-semibold truncate">{c.name}</span><span className={cx('text-[11px] shrink-0', c.unread ? 'text-wa font-bold' : 'text-muted')}>{relative(c.last.sentAt || c.last.scheduledAt)}</span></div>
        <div className="flex items-center gap-1.5 text-xs text-muted">{c.last.direction === 'out' && <Tick s={c.last.status} />}<span className="truncate">{c.last.body}</span>{c.unread > 0 && <span className="ml-auto grid place-items-center min-w-5 h-5 px-1.5 rounded-full bg-wa text-white text-[11px] font-bold">{c.unread}</span>}</div></div>
    </button></li>)}{!convos.length && <Empty title="No conversations yet" />}</ul></Card>}
  </div>;
}

export function Chat() {
  const { clientId } = useParams(); const { data: c } = useApi('clients.get', { id: clientId! }); const { data: msgs, loading } = useApi('messages.thread', { clientId: clientId! });
  const [text, setText] = useState(''); const [tpl, setTpl] = useState(false); const { busy, run } = useAction(); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs?.length]);
  const lastIn = (msgs || []).filter(m => m.direction === 'in').pop();
  const open24 = !!lastIn && Date.now() - new Date(lastIn.scheduledAt).getTime() < 24 * 3600000;
  const send = () => run(async () => { await mutate('messages.sendText', { clientId: clientId!, body: text }); setText(''); }, 'Message queued');
  let lastDay = '';
  return <div className="flex flex-col h-[calc(100dvh-8.5rem)] md:h-[calc(100dvh-7rem)] -mb-4">
    <div className="flex items-center gap-3 pb-3">
      <Link to="/whatsapp/chats" className="p-2 -ml-2 rounded-xl hover:bg-white" aria-label="Back"><ChevronLeft className="size-5" /></Link>
      {c && <><Avatar name={`${c.client.firstName} ${c.client.lastName}`} size={40} /><div className="flex-1 min-w-0"><Link to={`/clients/${c.client.id}`} className="font-bold hover:underline truncate block">{c.client.firstName} {c.client.lastName}</Link><div className="text-xs text-muted">{phone(c.client.phone)} · {c.pets.map(p => p.name).join(', ')}</div></div>
        {!c.client.whatsappOptIn && <Badge tone="amber">Not opted in</Badge>}</>}
    </div>
    <div className="flex-1 overflow-y-auto scroll-thin rounded-2xl bg-[#efeae2] p-3 sm:p-5 space-y-1.5" style={{ backgroundImage: 'radial-gradient(rgba(0,0,0,.035) 1px, transparent 1px)', backgroundSize: '14px 14px' }}>
      {loading ? <Loading /> : !msgs?.length ? <div className="text-center text-sm text-muted py-10">No messages with this client yet.</div> : msgs.map(m => {
        const day = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(m.sentAt || m.scheduledAt)); const showDay = day !== lastDay; lastDay = day;
        return <div key={m.id}>
          {showDay && <div className="text-center my-3"><span className="text-[11px] font-semibold bg-white/90 text-muted px-2.5 py-1 rounded-lg shadow-sm">{day}</span></div>}
          <div className={cx('flex', m.direction === 'out' ? 'justify-end' : 'justify-start')}>
            <div className={cx('max-w-[85%] sm:max-w-[70%] rounded-xl px-3 pt-2 pb-1.5 text-[14px] leading-snug shadow-sm whitespace-pre-wrap', m.direction === 'out' ? 'bg-[#d9fdd3] rounded-tr-sm' : 'bg-white rounded-tl-sm', m.status === 'cancelled' && 'opacity-50')}>
              {m.body}
              <div className="flex items-center justify-end gap-1 mt-0.5 text-[10.5px] text-muted">{m.status === 'queued' && <span>scheduled ·</span>}{m.status === 'cancelled' && <span>cancelled ·</span>}{time(m.sentAt || m.scheduledAt)}{m.direction === 'out' && <Tick s={m.status} />}</div>
            </div>
          </div>
        </div>;
      })}
      <div ref={end} />
    </div>
    <div className="pt-3">
      {open24 ? <div className="flex items-end gap-2">
        <Button variant="secondary" size="icon" onClick={() => setTpl(true)} aria-label="Send a template"><FileText className="size-4" /></Button>
        <Textarea value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (text.trim()) send(); } }} placeholder="Type a message" className="!min-h-[44px] h-11 max-h-32 flex-1 resize-none" rows={1} />
        <Button variant="wa" size="icon" loading={busy} onClick={send} disabled={!text.trim()} aria-label="Send"><Send className="size-4" /></Button>
      </div> : <div className="rounded-2xl bg-white border border-line p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="text-sm text-muted flex-1">The 24 hour reply window is closed. WhatsApp only allows approved templates until the client writes back.</p>
        <Button variant="wa" icon={<FileText className="size-4" />} onClick={() => setTpl(true)}>Send a template</Button>
      </div>}
    </div>
    {tpl && c && <TemplateSend client={c} onClose={() => setTpl(false)} />}
  </div>;
}

function TemplateSend({ client, onClose }: { client: any; onClose: () => void }) {
  const { data: rem } = useApi('reminders.list', { days: 60 });
  const options = [
    ...client.appointments.filter((a: any) => a.start > new Date().toISOString() && ['booked', 'confirmed'].includes(a.status)).map((a: any) => ({ key: 'appointment_reminder', related: { type: 'appointment', id: a.id }, label: `Appointment reminder · ${client.pets.find((p: any) => p.id === a.petId)?.name || 'pet'}, ${dateTime(a.start)}` })),
    ...(rem || []).filter(r => r.clientId === client.client.id).map(r => ({ key: r.kind === 'vaccine' ? (r.dueDate < new Date().toISOString().slice(0, 10) ? 'vaccine_overdue' : 'vaccine_due') : 'visit_followup', related: { type: 'reminder', id: r.id }, label: `${r.kind === 'vaccine' ? 'Vaccine reminder' : 'Follow-up'} · ${r.petName}, ${r.title}` })),
    ...client.invoices.filter((i: any) => i.status === 'unpaid' || i.status === 'partial').map((i: any) => ({ key: 'payment_due', related: { type: 'invoice', id: i.id }, label: `Payment reminder · ${i.number}` })),
    ...client.pets.map((p: any) => ({ key: 'pet_birthday', related: { type: 'pet', id: p.id }, label: `Birthday wishes · ${p.name}` })),
  ];
  const [pick, setPick] = useState(0); const { busy, run } = useAction();
  return <Sheet open onClose={onClose} title="Send a template" sub="Approved WhatsApp templates can be sent any time" footer={<Button variant="wa" loading={busy} disabled={!options.length} icon={<Send className="size-4" />} onClick={() => run(async () => { const o = options[pick]; await mutate('messages.sendTemplate', { templateKey: o.key, related: o.related }); onClose(); }, 'Template queued')}>Send</Button>}>
    {options.length ? <Field label="What is it about?"><Select value={pick} onChange={e => setPick(Number(e.target.value))}>{options.map((o, i) => <option key={i} value={i}>{o.label}</option>)}</Select></Field>
      : <p className="text-sm text-muted">There is nothing to remind this client about right now.</p>}
  </Sheet>;
}

export function Templates({ me }: { me: Me }) {
  const { data, loading } = useApi('templates.list'); const [edit, setEdit] = useState<any>(null);
  return <div>
    <PageHeader title="WhatsApp" sub="Message templates. Changes to live templates need Meta approval before they go out." />
    <Tabs active="templates" />
    {loading ? <Loading /> : <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{data!.map(t => <button key={t.id} onClick={() => setEdit(t)} className="text-left">
      <Card className="h-full hover:shadow-pop transition">
        <div className="flex items-start justify-between gap-2 mb-3"><div><div className="font-bold">{t.name}</div><div className="text-xs text-muted">{t.metaName} · {t.audience}</div></div><Badge tone={t.category === 'marketing' ? 'violet' : 'teal'}>{t.category}</Badge></div>
        <div className="rounded-xl bg-[#efeae2] p-2.5"><div className="rounded-lg bg-[#d9fdd3] px-2.5 py-2 text-[12.5px] leading-snug whitespace-pre-wrap line-clamp-6">{fill(t.body)}</div></div>
        <div className="flex items-center justify-between mt-3 text-xs"><span className={cx('font-semibold', t.approved ? 'text-emerald-700' : 'text-amber-700')}>{t.approved ? 'Approved' : 'Pending approval'}</span><span className="text-brand-700 font-semibold inline-flex items-center">{me.role === 'manager' ? 'Edit' : 'View'}<ChevronRight className="size-3.5" /></span></div>
      </Card></button>)}</div>}
    {edit && <TemplateEditor t={edit} canEdit={me.role === 'manager'} onClose={() => setEdit(null)} />}
  </div>;
}

function TemplateEditor({ t, canEdit, onClose }: { t: any; canEdit: boolean; onClose: () => void }) {
  const [body, setBody] = useState(t.body); const [name, setName] = useState(t.name); const { busy, run } = useAction();
  const vars = [...new Set((t.body.match(/\{\{(\w+)\}\}/g) || []).concat(body.match(/\{\{(\w+)\}\}/g) || []))] as string[];
  return <Sheet open onClose={onClose} wide title={t.name} sub={`${t.metaName} · ${t.language.toUpperCase()}`} footer={canEdit ? <><Button variant="secondary" onClick={onClose}>Close</Button><Button loading={busy} onClick={() => run(async () => { await mutate('templates.save', { id: t.id, body, name, approved: body === t.body ? t.approved : false }); onClose(); }, 'Template saved')}>Save</Button></> : undefined}>
    <div className="grid md:grid-cols-2 gap-5">
      <div className="space-y-3.5">
        <Field label="Name"><Input value={name} onChange={e => setName(e.target.value)} disabled={!canEdit} /></Field>
        <Field label="Message" hint={body !== t.body ? 'Edited templates go back to Meta for approval.' : undefined}><Textarea value={body} onChange={e => setBody(e.target.value)} className="min-h-[220px] font-mono text-[13px]" disabled={!canEdit} /></Field>
        <div className="flex flex-wrap gap-1.5">{vars.map(v => <button key={v} type="button" disabled={!canEdit} onClick={() => setBody((b: string) => b + v)} className="text-xs font-mono px-2 py-1 rounded-lg bg-canvas border border-line hover:border-brand-400">{v}</button>)}</div>
      </div>
      <div>
        <div className="text-xs font-semibold text-muted mb-2">Preview with sample details</div>
        <div className="mx-auto w-full max-w-[300px] rounded-[2rem] border-[6px] border-ink bg-[#efeae2] overflow-hidden shadow-pop">
          <div className="bg-[#075e54] text-white px-3 py-2.5 flex items-center gap-2"><span className="grid place-items-center size-7 rounded-full bg-white/20 text-[10px] font-bold">{initials(SAMPLE.clinic)}</span><div className="text-[12px] font-semibold leading-tight">{SAMPLE.clinic}<div className="text-[10px] font-normal opacity-80">Business account</div></div></div>
          <div className="p-3 min-h-[260px]"><div className="rounded-lg rounded-tl-sm bg-white px-2.5 py-2 text-[12.5px] leading-snug whitespace-pre-wrap shadow-sm">{fill(body)}<div className="text-right text-[10px] text-muted mt-1">11:02 am</div></div></div>
        </div>
      </div>
    </div>
  </Sheet>;
}

