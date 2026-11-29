import { useNavigate, Link } from 'react-router-dom';
import { CalendarDays, IndianRupee, Wallet, PackageX, MessageCircle, BellRing, ArrowUpRight, ArrowDownRight, Plus, Receipt, ChevronRight, AlertTriangle, Clock } from 'lucide-react';
import { useApi, type Me } from '../lib/api';
import { cx, dateShort, dueLabel, greet, inr, relative, time } from '../lib/format';
import { APPT, Badge, BarChart, Button, Card, CardHeader, Empty, Loading, MSG, PetIcon, Stat, StatusBadge } from '../ui/kit';
import { useState } from 'react';
import { NewAppointment } from './Appointments';

export default function Dashboard({ me }: { me: Me }) {
  const { data: d, loading } = useApi('dashboard'); const nav = useNavigate(); const [book, setBook] = useState(false);
  if (loading || !d) return <Loading rows={6} />;
  const k = d.kpis; const trend = k.revenueLastMonthToDate ? Math.round(((k.revenueMonth - k.revenueLastMonthToDate) / k.revenueLastMonthToDate) * 100) : 0;
  const first = /^Dr\b/.test(me.name) ? 'Dr ' + (me.name.replace(/^Dr\.?\s*/, '').split(' ').find(w => w.replace('.', '').length > 1) || me.name) : me.name.split(' ')[0];
  const upcoming = d.appointments.filter(a => !['completed', 'no_show'].includes(a.status));
  return <div className="space-y-5 sm:space-y-6">
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div><p className="text-sm font-semibold text-brand-700">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
        <h1 className="text-[24px] sm:text-[30px] font-extrabold tracking-tight">{greet()}, {first}</h1>
        <p className="text-sm text-muted mt-0.5">{k.appointments ? `${k.appointments} appointments today, ${k.checkedIn} checked in so far.` : 'No appointments booked for today yet.'}</p></div>
      <div className="flex gap-2"><Button icon={<Plus className="size-4" />} onClick={() => setBook(true)}>New appointment</Button><Button variant="secondary" icon={<Receipt className="size-4" />} onClick={() => nav('/billing/new')} className="hidden sm:inline-flex">New bill</Button></div>
    </div>

    <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
      <Stat label="Today's appointments" value={k.appointments} sub={`${k.completed} done · ${k.checkedIn - k.completed > 0 ? k.checkedIn - k.completed : 0} in clinic`} icon={<CalendarDays className="size-4" />} onClick={() => nav('/appointments')} />
      <Stat label="Billed today" value={inr(k.revenueToday, true)} sub={`${inr(k.collectedToday, true)} collected`} icon={<IndianRupee className="size-4" />} tone="violet" onClick={() => nav('/billing')} />
      <Stat label="This month" value={inr(k.revenueMonth, true)} sub={<span className={cx('inline-flex items-center gap-0.5 font-semibold', trend >= 0 ? 'text-emerald-700' : 'text-coral-600')}>{trend >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(trend)}% vs last month</span>} icon={<IndianRupee className="size-4" />} tone="blue" onClick={() => nav('/reports')} />
      <Stat label="Outstanding dues" value={inr(k.dues, true)} sub="Across all clients" icon={<Wallet className="size-4" />} tone="coral" onClick={() => nav('/billing?status=unpaid')} />
      <Stat label="Stock to reorder" value={k.lowStock + k.outOfStock} sub={`${k.outOfStock} out of stock`} icon={<PackageX className="size-4" />} tone="amber" onClick={() => nav('/inventory?filter=low')} />
      <Stat label="WhatsApp today" value={k.waSentToday} sub={`${k.waQueued} scheduled`} icon={<MessageCircle className="size-4" />} tone="wa" onClick={() => nav('/whatsapp')} />
    </div>

    <div className="grid lg:grid-cols-[1.55fr_1fr] gap-5">
      <Card>
        <CardHeader title="Today's schedule" sub={`${upcoming.length} still to see`} icon={<Clock className="size-4" />} action={<Link to="/appointments" className="text-sm font-semibold text-brand-700 inline-flex items-center">Open<ChevronRight className="size-4" /></Link>} />
        {d.appointments.length === 0 ? <Empty title="No appointments today" sub="Book one, or share your WhatsApp number so clients can request a slot." /> :
          <ul className="divide-y divide-line/70 -mx-1">
            {d.appointments.map(a => <li key={a.id}><Link to={`/pets/${a.petId}`} className="flex items-center gap-3 px-1 py-2.5 rounded-xl hover:bg-canvas">
              <div className="w-[62px] shrink-0 text-right"><div className="text-sm font-bold tabular">{time(a.start)}</div><div className="text-[11px] text-muted">{a.durationMin} min</div></div>
              <span className="w-1 self-stretch rounded-full" style={{ background: a.color }} />
              <PetIcon species={a.species} size={36} />
              <div className="flex-1 min-w-0"><div className="font-semibold truncate">{a.petName} <span className="text-muted font-normal">· {a.clientName}</span></div><div className="text-xs text-muted truncate">{a.type} · {a.doctor}{a.reason ? ` · ${a.reason}` : ''}</div></div>
              <StatusBadge map={APPT} s={a.status} />
            </Link></li>)}
          </ul>}
      </Card>

      <div className="space-y-5 min-w-0">
        <Card>
          <CardHeader title="Revenue, last 30 days" sub={`${inr(d.series.reduce((a, x) => a + x.revenue, 0), true)} billed · ${d.series.reduce((a, x) => a + x.visits, 0)} visits`} icon={<IndianRupee className="size-4" />} />
          <BarChart data={d.series.map(x => ({ label: dateShort(x.date), value: x.revenue }))} format={n => inr(n)} height={132} highlightLast />
          <div className="flex justify-between text-[11px] text-muted mt-2"><span>{dateShort(d.series[0].date)}</span><span>Today</span></div>
        </Card>
        <Card>
          <CardHeader title="Needs attention" icon={<AlertTriangle className="size-4" />} />
          <div className="space-y-2">
            {[
              { show: k.overdue > 0, to: '/reminders', tone: 'coral', text: `${k.overdue} vaccine or follow-up reminders are overdue` },
              { show: k.outOfStock > 0, to: '/inventory?filter=out', tone: 'coral', text: `${k.outOfStock} product${k.outOfStock > 1 ? 's are' : ' is'} out of stock` },
              { show: d.suggestions > 0, to: '/vendors/reorder', tone: 'amber', text: `${d.suggestions} vendor order${d.suggestions > 1 ? 's' : ''} suggested from low stock` },
              { show: d.expiring.length > 0, to: '/inventory?tab=expiry', tone: 'amber', text: `${d.expiring.length} batch${d.expiring.length > 1 ? 'es' : ''} expiring soon` },
              { show: d.unread > 0, to: '/whatsapp/log', tone: 'teal', text: `${d.unread} unread notification${d.unread > 1 ? 's' : ''}` },
            ].filter(x => x.show).map((x, i) => <Link key={i} to={x.to} className="flex items-center gap-3 rounded-xl px-3 py-2.5 bg-canvas hover:bg-brand-50/60 text-sm font-medium">
              <span className={cx('size-2 rounded-full', x.tone === 'coral' ? 'bg-coral-500' : x.tone === 'amber' ? 'bg-amber-500' : 'bg-brand-500')} />{x.text}<ChevronRight className="size-4 text-muted ml-auto" /></Link>)}
          </div>
        </Card>
      </div>
    </div>

    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
      <Card>
        <CardHeader title="Reminders this week" sub={`${k.remindersDue} due or overdue`} icon={<BellRing className="size-4" />} action={<Link to="/reminders" className="text-sm font-semibold text-brand-700">All</Link>} />
        <ul className="space-y-1">{d.reminders.map(r => <li key={r.id}><Link to={`/pets/${r.petId}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-canvas">
          <PetIcon species={r.species} size={32} /><div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{r.petName} · {r.title}</div><div className="text-xs text-muted truncate">{r.clientName}</div></div>
          <span className={cx('text-xs font-semibold whitespace-nowrap', r.dueDate < d.today ? 'text-coral-600' : 'text-muted')}>{dueLabel(r.dueDate, d.today)}</span></Link></li>)}
          {!d.reminders.length && <Empty title="Nothing due this week" />}</ul>
      </Card>
      <Card>
        <CardHeader title="Low stock" sub="At or below reorder level" icon={<PackageX className="size-4" />} action={<Link to="/vendors/reorder" className="text-sm font-semibold text-brand-700">Reorder</Link>} />
        <ul className="space-y-1">{d.lowStock.map(p => <li key={p.id}><Link to={`/inventory/${p.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-canvas">
          <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{p.name}</div><div className="text-xs text-muted">{p.vendor || 'No vendor'} · reorder at {p.reorderLevel}</div></div>
          <Badge tone={p.status === 'out' ? 'red' : 'amber'}>{p.stock} {p.unit}</Badge></Link></li>)}
          {!d.lowStock.length && <Empty title="Stock looks healthy" />}</ul>
      </Card>
      <Card className="md:col-span-2 xl:col-span-1">
        <CardHeader title="WhatsApp activity" icon={<MessageCircle className="size-4" />} action={<Link to="/whatsapp/log" className="text-sm font-semibold text-brand-700">Log</Link>} />
        <ul className="space-y-1">{d.messages.map(m => <li key={m.id} className="flex items-start gap-3 rounded-xl px-2 py-2">
          <span className={cx('mt-0.5 grid place-items-center size-8 rounded-full shrink-0', m.direction === 'in' ? 'bg-[#e7f7ed] text-wa' : 'bg-canvas text-muted')}><MessageCircle className="size-4" /></span>
          <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{m.direction === 'in' ? `${m.name} replied` : `${m.templateName || 'Message'} · ${m.name}`}</div><div className="text-xs text-muted truncate">{m.body}</div></div>
          <div className="text-right shrink-0"><StatusBadge map={MSG} s={m.status} /><div className="text-[11px] text-muted mt-1">{relative(m.sentAt || m.scheduledAt)}</div></div></li>)}</ul>
      </Card>
    </div>
    <NewAppointment open={book} onClose={() => setBook(false)} />
  </div>;
}
