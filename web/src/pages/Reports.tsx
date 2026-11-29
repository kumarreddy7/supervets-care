import { useState } from 'react';
import { BarChart3, Users, Wallet, Package, PawPrint, Stethoscope, CreditCard, Printer } from 'lucide-react';
import { useApi } from '../lib/api';
import { inr } from '../lib/format';
import { BarChart, Button, Card, CardHeader, Donut, Loading, Meter, PageHeader, Segmented } from '../ui/kit';

const PALETTE = ['#1d4f3b', '#e06a3f', '#ecb63f', '#7a4fa3', '#2f6690', '#82b598', '#a8a397', '#a63d67'];
const monthName = (k: string) => new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(k + '-15'));

export default function Reports() {
  const [months, setMonths] = useState<'3' | '6' | '12'>('6');
  const { data: r, loading } = useApi('reports', { months: Number(months) });
  if (loading || !r) return <Loading rows={6} />;
  const total = r.byMonth.reduce((a, m) => a + m.revenue, 0); const visits = r.byMonth.reduce((a, m) => a + m.visits, 0);
  const newClients = r.byMonth.reduce((a, m) => a + m.newClients, 0); const dues = Object.values(r.aging).reduce((a, n) => a + n, 0);
  const catTotal = r.byCategory.reduce((a, c) => a + c.revenue, 0); const payTotal = r.payMethods.reduce((a, p) => a + p.amount, 0);
  const docMax = Math.max(1, ...r.byDoctor.map(d => d.revenue)); const spTotal = r.species.reduce((a, s) => a + s.count, 0);
  return <div className="space-y-5">
    <PageHeader title="Reports" sub={`Last ${months} months`} actions={<><Segmented value={months} onChange={setMonths} options={[{ value: '3', label: '3 mo' }, { value: '6', label: '6 mo' }, { value: '12', label: '12 mo' }]} /><Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => print()} className="hidden sm:inline-flex">Print</Button></>} />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[['Revenue', inr(total, true), `${inr(visits ? total / visits : 0)} per visit`], ['Visits', visits.toLocaleString('en-IN'), `${Math.round(visits / Number(months))} a month`], ['New clients', newClients, `${Math.round(newClients / Number(months))} a month`], ['Outstanding', inr(dues, true), `${inr(r.aging['90+'] || 0, true)} older than 90 days`]].map(([k, v, s]) => <Card key={k as string} className="!p-4"><div className="text-xs font-semibold text-muted">{k}</div><div className="display-num text-[30px] leading-none mt-2.5">{v}</div><div className="text-xs text-muted mt-0.5">{s}</div></Card>)}
    </div>
    <div className="grid lg:grid-cols-[1.6fr_1fr] gap-5">
      <Card><CardHeader title="Revenue by month" icon={<BarChart3 className="size-4" />} />
        <BarChart data={r.byMonth.map(m => ({ label: monthName(m.month), value: m.revenue }))} format={n => inr(n)} height={200} highlightLast />
        <div className="grid mt-2 text-[11px] text-muted text-center" style={{ gridTemplateColumns: `repeat(${r.byMonth.length}, minmax(0, 1fr))` }}>{r.byMonth.map(m => <span key={m.month}>{monthName(m.month)}</span>)}</div>
      </Card>
      <Card><CardHeader title="Where revenue comes from" icon={<Package className="size-4" />} />
        <div className="flex items-center gap-5"><Donut parts={r.byCategory.slice(0, 7).map((c, i) => ({ label: c.name, value: c.revenue, color: PALETTE[i] }))} size={128} />
          <ul className="flex-1 space-y-1.5 text-sm min-w-0">{r.byCategory.slice(0, 7).map((c, i) => <li key={c.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full shrink-0" style={{ background: PALETTE[i] }} /><span className="truncate flex-1">{c.name}</span><span className="tabular text-muted">{Math.round((c.revenue / (catTotal || 1)) * 100)}%</span></li>)}</ul></div>
      </Card>
    </div>
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
      <Card><CardHeader title="Top sellers" icon={<BarChart3 className="size-4" />} />
        <ol className="space-y-2.5">{r.topProducts.map((p, i) => <li key={p.name} className="flex items-center gap-3 text-sm"><span className="w-5 text-muted font-bold tabular">{i + 1}</span><span className="flex-1 truncate font-medium">{p.name}</span><span className="text-xs text-muted tabular">{p.qty}×</span><span className="tabular font-semibold w-20 text-right">{inr(p.revenue, true)}</span></li>)}</ol>
      </Card>
      <Card><CardHeader title="Doctors" icon={<Stethoscope className="size-4" />} />
        <ul className="space-y-4">{r.byDoctor.map(d => <li key={d.name}><div className="flex justify-between text-sm mb-1.5"><span className="font-semibold">{d.name}</span><span className="tabular text-muted">{d.visits} visits · <span className="text-ink font-semibold">{inr(d.revenue, true)}</span></span></div>
          <div className="h-2 rounded-full bg-canvas overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(d.revenue / docMax) * 100}%`, background: d.color }} /></div></li>)}</ul>
      </Card>
      <Card><CardHeader title="Unpaid bills by age" icon={<Wallet className="size-4" />} />
        <ul className="space-y-3">{Object.entries(r.aging).map(([k, v]) => <li key={k}><div className="flex justify-between text-sm mb-1"><span className="text-muted">{k} days</span><span className="tabular font-semibold">{inr(v)}</span></div><Meter value={dues ? (v / dues) * 100 : 0} tone={k === '0-30' ? 'teal' : k === '31-60' ? 'amber' : 'coral'} /></li>)}</ul>
      </Card>
      <Card><CardHeader title="Payment methods" icon={<CreditCard className="size-4" />} />
        <ul className="space-y-3">{r.payMethods.map((p, i) => <li key={p.name}><div className="flex justify-between text-sm mb-1"><span>{p.name}</span><span className="tabular font-semibold">{inr(p.amount, true)} <span className="text-muted font-normal">· {Math.round((p.amount / (payTotal || 1)) * 100)}%</span></span></div>
          <div className="h-2 rounded-full bg-canvas overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(p.amount / (payTotal || 1)) * 100}%`, background: PALETTE[i] }} /></div></li>)}</ul>
      </Card>
      <Card><CardHeader title="Patients by species" icon={<PawPrint className="size-4" />} />
        <div className="flex items-center gap-5"><Donut parts={r.species.map((s, i) => ({ label: s.name, value: s.count, color: PALETTE[i] }))} size={112} />
          <ul className="flex-1 space-y-1.5 text-sm">{r.species.map((s, i) => <li key={s.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: PALETTE[i] }} /><span className="flex-1">{s.name}</span><span className="tabular text-muted">{s.count} · {Math.round((s.count / (spTotal || 1)) * 100)}%</span></li>)}</ul></div>
      </Card>
      <Card><CardHeader title="Growth" icon={<Users className="size-4" />} />
        <BarChart data={r.byMonth.map(m => ({ label: monthName(m.month), value: m.newClients }))} format={n => `${n} new clients`} height={120} />
        <div className="flex justify-between text-sm mt-3"><span className="text-muted">Stock value on hand</span><span className="font-bold tabular">{inr(r.stockValue)}</span></div>
      </Card>
    </div>
  </div>;
}
