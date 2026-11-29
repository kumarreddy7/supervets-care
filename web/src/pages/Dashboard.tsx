import { useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { CalendarDays, IndianRupee, Wallet, PackageX, MessageCircle, BellRing, ArrowUpRight, ArrowDownRight, Plus, Receipt, ChevronRight, UserCheck, Stethoscope, CheckCircle2, Coffee, TrendingUp, Sparkles } from 'lucide-react';
import type { ApptStatus } from '@svc/core';
import { mutate, useApi, type Me } from '../lib/api';
import { cx, dateShort, dueLabel, greet, inr, relative, time } from '../lib/format';
import { APPT, Badge, BarChart, Button, Card, CardHeader, Empty, Loading, MSG, PetIcon, Segmented, StatusBadge, useAction } from '../ui/kit';
import { ApptSheet, NewAppointment } from './Appointments';

type Lane = 'next' | 'waiting' | 'consult' | 'done';
const LANES: { key: Lane; label: string; hint: string; match: string[]; step?: { to: ApptStatus; label: string; icon: typeof UserCheck } }[] = [
  { key: 'next', label: 'Arriving', hint: 'Booked for today', match: ['booked', 'confirmed'], step: { to: 'checked_in', label: 'Check in', icon: UserCheck } },
  { key: 'waiting', label: 'Waiting room', hint: 'Checked in', match: ['checked_in'], step: { to: 'in_consult', label: 'Start consult', icon: Stethoscope } },
  { key: 'consult', label: 'With the doctor', hint: 'In consult now', match: ['in_consult'], step: { to: 'completed', label: 'Done', icon: CheckCircle2 } },
  { key: 'done', label: 'Seen', hint: 'Finished or missed', match: ['completed', 'no_show'] },
];

export default function Dashboard({ me }: { me: Me }) {
  const { data: d, loading } = useApi('dashboard'); const nav = useNavigate(); const [book, setBook] = useState(false); const [open, setOpen] = useState<any>(null);
  const [lane, setLane] = useState<Lane | null>(null);
  const lanes = useMemo(() => Object.fromEntries(LANES.map(l => [l.key, (d?.appointments || []).filter(a => l.match.includes(a.status))])) as Record<Lane, any[]>, [d]);
  if (loading || !d) return <Loading rows={6} />;
  const k = d.kpis; const trend = k.revenueLastMonthToDate ? Math.round(((k.revenueMonth - k.revenueLastMonthToDate) / k.revenueLastMonthToDate) * 100) : 0;
  const first = /^Dr\b/.test(me.name) ? 'Dr ' + (me.name.replace(/^Dr\.?\s*/, '').split(' ').find(w => w.replace('.', '').length > 1) || me.name) : me.name.split(' ')[0];
  const phoneLane: Lane = lane || (lanes.waiting.length ? 'waiting' : lanes.consult.length ? 'consult' : 'next');
  const attention = [
    { show: k.overdue > 0, to: '/reminders', tone: 'coral', n: k.overdue, text: `vaccine or follow-up reminder${k.overdue > 1 ? 's are' : ' is'} overdue` },
    { show: k.outOfStock > 0, to: '/inventory?filter=out', tone: 'coral', n: k.outOfStock, text: `product${k.outOfStock > 1 ? 's are' : ' is'} out of stock` },
    { show: d.suggestions > 0, to: '/vendors/reorder', tone: 'sun', n: d.suggestions, text: `vendor order${d.suggestions > 1 ? 's' : ''} ready to place from low stock` },
    { show: d.expiring.length > 0, to: '/inventory?tab=expiry', tone: 'sun', n: d.expiring.length, text: `batch${d.expiring.length > 1 ? 'es' : ''} expiring soon` },
    { show: d.unread > 0, to: '/whatsapp/log', tone: 'brand', n: d.unread, text: `unread notification${d.unread > 1 ? 's' : ''}` },
  ].filter(x => x.show);
  const left = lanes.next.length + lanes.waiting.length + lanes.consult.length;

  return <div className="space-y-6 sm:space-y-8">
    <section className="anim-rise flex flex-col lg:flex-row lg:items-end justify-between gap-5">
      <div>
        <p className="eyebrow">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
        <h1 className="mt-2 text-[34px] sm:text-[46px] leading-[1.02]">{greet()}, <span className="italic text-brand-700">{first}</span></h1>
        <p className="text-[15px] text-muted mt-3 max-w-xl">{k.appointments ? <>{left ? <><b className="text-ink font-semibold">{left} pet{left > 1 ? 's' : ''}</b> still to see today</> : 'Everyone booked today has been seen'}{lanes.waiting.length ? <>, <b className="text-coral-600 font-semibold">{lanes.waiting.length} waiting</b> right now</> : ''}.</> : 'No appointments booked for today yet.'}</p>
      </div>
      <div className="flex gap-2"><Button size="lg" icon={<Plus className="size-[18px]" />} onClick={() => setBook(true)}>New appointment</Button><Button size="lg" variant="secondary" icon={<Receipt className="size-[18px]" />} onClick={() => nav('/billing/new')}>New bill</Button></div>
    </section>

    {/* key numbers as one ribbon */}
    <section className="anim-rise grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 rounded-3xl bg-white border border-line overflow-hidden [&>*]:border-line [&>*]:border-b [&>*]:border-r">
      <Figure label="Appointments" value={k.appointments} sub={`${k.completed} seen · ${Math.max(0, k.checkedIn - k.completed)} in clinic`} icon={CalendarDays} onClick={() => nav('/appointments')} />
      <Figure label="Billed today" value={inr(k.revenueToday, true)} sub={`${inr(k.collectedToday, true)} collected`} icon={IndianRupee} onClick={() => nav('/billing')} />
      <Figure label="This month" value={inr(k.revenueMonth, true)} sub={<span className={cx('inline-flex items-center gap-0.5 font-semibold', trend >= 0 ? 'text-brand-600' : 'text-coral-600')}>{trend >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(trend)}% on last month</span>} icon={TrendingUp} onClick={() => nav(me.role === 'frontdesk' ? '/billing' : '/reports')} />
      <Figure label="Dues" value={inr(k.dues, true)} sub="Owed by clients" icon={Wallet} tone="coral" onClick={() => nav('/billing?status=unpaid')} />
      <Figure label="To reorder" value={k.lowStock + k.outOfStock} sub={`${k.outOfStock} out of stock`} icon={PackageX} tone="sun" onClick={() => nav('/inventory?filter=low')} />
      <Figure label="WhatsApp" value={k.waSentToday} sub={`sent today · ${k.waQueued} scheduled`} icon={MessageCircle} tone="wa" onClick={() => nav('/whatsapp')} />
    </section>

    <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-6">
      {/* the live clinic queue */}
      <Card pad={false} className="anim-rise overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-4">
          <div><h2 className="display text-[22px] font-[560]">Clinic queue</h2><p className="text-[13px] text-muted mt-0.5">Move each pet along with one tap. Tap a card for the full visit.</p></div>
          <Link to="/appointments" className="text-[13px] font-semibold text-brand-700 inline-flex items-center gap-0.5 hover:underline">Full schedule<ChevronRight className="size-4" /></Link>
        </div>
        {d.appointments.length === 0 ? <Empty icon={<Coffee className="size-6" />} title="A quiet day so far" sub="Book an appointment or add a walk-in to start the queue." action={<Button onClick={() => setBook(true)} icon={<Plus className="size-4" />}>Book one</Button>} /> : <>
          <div className="md:hidden px-5 pb-3"><Segmented value={phoneLane} onChange={setLane} options={LANES.map(l => ({ value: l.key, label: l.label.replace('With the doctor', 'Consult').replace('Waiting room', 'Waiting'), count: lanes[l.key].length }))} /></div>
          <div className="grid md:grid-cols-3 border-t border-line md:divide-x divide-line">
            {LANES.slice(0, 3).map(l => <div key={l.key} className={cx('min-w-0 p-3 sm:p-4', l.key !== phoneLane && 'hidden md:block', l.key === 'waiting' && 'md:bg-sun-50/50')}>
              <div className="hidden md:flex items-baseline justify-between px-1 mb-3"><span className="text-[13px] font-semibold">{l.label}</span><span className="display-num text-[20px] text-ink/70">{lanes[l.key].length}</span></div>
              <div className="space-y-2">
                {lanes[l.key].map(a => <QueueCard key={a.id} a={a} step={l.step} onOpen={() => setOpen(a)} />)}
                {!lanes[l.key].length && <p className="text-[13px] text-muted text-center py-8 rounded-2xl border border-dashed border-line">{l.key === 'next' ? 'No one else booked' : l.key === 'waiting' ? 'Waiting room is empty' : 'No consult running'}</p>}
              </div>
            </div>)}
          </div>
          <div className={cx('border-t border-line px-5 sm:px-6 py-3.5', phoneLane !== 'done' && 'hidden md:block')}>
            <div className="flex items-center gap-2 flex-wrap"><span className="text-[13px] font-semibold mr-1">Seen today</span>
              {lanes.done.length ? lanes.done.map(a => <button key={a.id} onClick={() => setOpen(a)} className={cx('inline-flex items-center gap-1.5 h-8 pl-1 pr-3 rounded-full border text-[12.5px] font-medium', a.status === 'no_show' ? 'border-coral-100 bg-coral-50 text-coral-600' : 'border-line bg-paper')}>
                <PetIcon species={a.species} size={24} />{a.petName}<span className="text-muted">{time(a.start)}</span></button>) : <span className="text-[13px] text-muted">Nobody yet</span>}
            </div>
          </div>
        </>}
      </Card>

      <div className="space-y-6 min-w-0">
        <div className="anim-rise relative rounded-3xl bg-brand-900 text-white p-5 sm:p-6 overflow-hidden">
          <div className="absolute inset-0 grain pointer-events-none" />
          <div className="relative flex items-center gap-2.5 mb-4"><Sparkles className="size-[18px] text-sun-400" /><h2 className="display text-[20px] font-[560]">Needs attention</h2></div>
          <div className="relative space-y-1.5">
            {attention.map((x, i) => <Link key={i} to={x.to} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 bg-white/[.06] hover:bg-white/[.12] transition text-[13.5px]">
              <span className={cx('display-num text-[20px] min-w-7 text-center', x.tone === 'coral' ? 'text-coral-100' : x.tone === 'sun' ? 'text-sun-400' : 'text-brand-200')}>{x.n}</span>
              <span className="flex-1 text-white/85 leading-snug">{x.text}</span><ChevronRight className="size-4 text-white/40" /></Link>)}
            {!attention.length && <p className="text-[13.5px] text-white/70">Nothing waiting on you. Stock, reminders and messages are all in order.</p>}
          </div>
        </div>
        <Card className="anim-rise">
          <CardHeader title="Last 30 days" sub={`${inr(d.series.reduce((a, x) => a + x.revenue, 0), true)} billed · ${d.series.reduce((a, x) => a + x.visits, 0)} visits`} />
          <BarChart data={d.series.map(x => ({ label: dateShort(x.date), value: x.revenue }))} format={n => inr(n)} height={120} highlightLast />
          <div className="flex justify-between text-[11px] text-muted mt-2"><span>{dateShort(d.series[0].date)}</span><span>Today</span></div>
        </Card>
      </div>
    </div>

    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
      <Card>
        <CardHeader title="Due this week" sub={`${k.remindersDue} vaccines and follow-ups`} icon={<BellRing />} action={<Link to="/reminders" className="text-[13px] font-semibold text-brand-700">All</Link>} />
        <ul className="-mx-2">{d.reminders.map(r => <li key={r.id}><Link to={`/pets/${r.petId}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-canvas">
          <PetIcon species={r.species} size={34} /><div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{r.petName} · {r.title}</div><div className="text-xs text-muted truncate">{r.clientName}</div></div>
          <span className={cx('text-xs font-semibold whitespace-nowrap', r.dueDate < d.today ? 'text-coral-600' : 'text-muted')}>{dueLabel(r.dueDate, d.today)}</span></Link></li>)}
          {!d.reminders.length && <Empty title="Nothing due this week" />}</ul>
      </Card>
      <Card>
        <CardHeader title="Running low" sub="At or below reorder level" icon={<PackageX />} action={<Link to="/vendors/reorder" className="text-[13px] font-semibold text-brand-700">Reorder</Link>} />
        <ul className="-mx-2">{d.lowStock.map(p => <li key={p.id}><Link to={`/inventory/${p.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-canvas">
          <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{p.name}</div><div className="text-xs text-muted truncate">{p.vendor || 'No vendor'} · reorder at {p.reorderLevel}</div></div>
          <Badge tone={p.status === 'out' ? 'red' : 'amber'}>{p.stock} {p.unit}</Badge></Link></li>)}
          {!d.lowStock.length && <Empty title="Stock looks healthy" />}</ul>
      </Card>
      <Card className="md:col-span-2 xl:col-span-1">
        <CardHeader title="WhatsApp" sub="Latest messages in and out" icon={<MessageCircle />} action={<Link to="/whatsapp/log" className="text-[13px] font-semibold text-brand-700">Log</Link>} />
        <ul className="-mx-2">{d.messages.map(m => <li key={m.id} className="flex items-start gap-3 rounded-2xl px-2 py-2">
          <span className={cx('mt-0.5 grid place-items-center size-[34px] rounded-full shrink-0', m.direction === 'in' ? 'bg-[#e7f7ed] text-wa' : 'bg-canvas text-muted')}><MessageCircle className="size-4" /></span>
          <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{m.direction === 'in' ? `${m.name} replied` : `${m.templateName || 'Message'} · ${m.name}`}</div><div className="text-xs text-muted truncate">{m.body}</div></div>
          <div className="text-right shrink-0"><StatusBadge map={MSG} s={m.status} /><div className="text-[11px] text-muted mt-1">{relative(m.sentAt || m.scheduledAt)}</div></div></li>)}
          {!d.messages.length && <Empty title="No messages yet" />}</ul>
      </Card>
    </div>
    <NewAppointment open={book} onClose={() => setBook(false)} />
    <ApptSheet appt={open} onClose={() => setOpen(null)} />
  </div>;
}

function Figure({ label, value, sub, icon: Icon, tone = 'brand', onClick }: { label: string; value: React.ReactNode; sub: React.ReactNode; icon: typeof CalendarDays; tone?: 'brand' | 'coral' | 'sun' | 'wa'; onClick: () => void }) {
  const t = { brand: 'text-brand-600', coral: 'text-coral-600', sun: 'text-sun-600', wa: 'text-wa' }[tone];
  return <button onClick={onClick} className="group text-left p-4 sm:p-5 hover:bg-paper transition min-w-0 -mb-px -mr-px">
    <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted"><Icon className={cx('size-4 shrink-0', t)} /><span className="truncate">{label}</span><ArrowUpRight className="size-3.5 ml-auto text-ink/0 group-hover:text-ink/40 transition" /></div>
    <div className="mt-3 display-num text-[28px] sm:text-[34px] leading-none">{value}</div>
    <div className="mt-2 text-[12px] text-muted truncate">{sub}</div>
  </button>;
}

function QueueCard({ a, step, onOpen }: { a: any; step?: { to: ApptStatus; label: string; icon: typeof UserCheck }; onOpen: () => void }) {
  const { busy, run } = useAction();
  const go = (e: React.MouseEvent) => { e.stopPropagation(); if (step) run(() => mutate('appointments.setStatus', { id: a.id, status: step.to }), `${a.petName}: ${APPT[step.to].label}`); };
  const waited = a.status === 'checked_in' && a.checkedInAt ? Math.round((Date.now() - new Date(a.checkedInAt).getTime()) / 60000) : null;
  return <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => e.key === 'Enter' && onOpen()} className="group rounded-2xl bg-white border border-line p-3 hover:shadow-lift hover:border-ink/15 transition cursor-pointer">
    <div className="flex items-start gap-3">
      <PetIcon species={a.species} size={40} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2"><span className="font-semibold truncate">{a.petName}</span><span className="ml-auto text-[12px] font-semibold tabular text-ink/70 shrink-0">{time(a.start)}</span></div>
        <div className="text-[12.5px] text-muted truncate">{a.clientName}</div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-muted min-w-0"><span className="size-2 rounded-full shrink-0" style={{ background: a.color }} /><span className="truncate">{a.type} · {a.doctor}</span></div>
      </div>
    </div>
    {a.reason && <p className="mt-2 text-[12.5px] text-ink/75 bg-canvas rounded-xl px-2.5 py-1.5 line-clamp-2">{a.reason}</p>}
    {step && <div className="mt-2.5 flex items-center gap-2">
      {waited !== null && <span className={cx('text-[11.5px] font-semibold', waited > 20 ? 'text-coral-600' : 'text-muted')}>Waiting {waited < 1 ? 'just now' : `${waited} min`}</span>}
      <button onClick={go} disabled={busy} className="ml-auto inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-brand-800 text-white text-[12.5px] font-semibold hover:bg-brand-900 disabled:opacity-60 transition"><step.icon className="size-3.5" />{step.label}</button>
    </div>}
  </div>;
}
