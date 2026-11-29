import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Receipt, ChevronLeft, Trash2, Printer, MessageCircle, Wallet, Minus } from 'lucide-react';
import type { InvoiceLine, PayMethod } from '@svc/core';
import { api, mutate, useApi } from '../lib/api';
import { cx, dateLong, dateShort, inr, phone, time } from '../lib/format';
import { Button, Card, Empty, Field, INV, Input, KV, Loading, PageHeader, Segmented, Select, Sheet, StatusBadge, useAction } from '../ui/kit';
import { PetPicker, ProductSearch, type PickedPet } from '../ui/pickers';

const METHODS: PayMethod[] = ['UPI', 'Cash', 'Card', 'Bank transfer'];

export default function Billing() {
  const [sp] = useSearchParams(); const [status, setStatus] = useState(sp.get('status') || 'all'); const [q, setQ] = useState(''); const nav = useNavigate();
  const { data, loading } = useApi('billing.list', { status, q });
  const sum = useMemo(() => (data || []).reduce((a, i) => ({ total: a.total + i.total, due: a.due + i.balance }), { total: 0, due: 0 }), [data]);
  return <div>
    <PageHeader title="Billing" sub={data ? `${data.length} bills · ${inr(sum.total, true)} billed · ${inr(sum.due, true)} due` : ' '} actions={<Button icon={<Plus className="size-4" />} onClick={() => nav('/billing/new')}>New bill</Button>} />
    <div className="flex flex-col sm:flex-row gap-2 mb-4"><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search client, pet or bill number" className="sm:max-w-sm" />
      <Segmented value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'unpaid', label: 'Unpaid' }, { value: 'partial', label: 'Part paid' }, { value: 'paid', label: 'Paid' }]} /></div>
    {loading ? <Loading /> : !data?.length ? <Card><Empty icon={<Receipt className="size-6" />} title="No bills found" /></Card> :
      <Card pad={false}>
        <div className="hidden md:grid grid-cols-[1fr_1.6fr_1fr_.9fr_.9fr_.9fr] gap-4 px-5 py-3 text-xs font-bold uppercase tracking-wide text-muted border-b border-line"><span>Bill</span><span>Client · pet</span><span>Date</span><span className="text-right">Total</span><span className="text-right">Due</span><span className="text-right">Status</span></div>
        <ul className="divide-y divide-line/70">{data.slice(0, 200).map(i => <li key={i.id}><Link to={`/billing/${i.id}`} className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_1.6fr_1fr_.9fr_.9fr_.9fr] gap-x-4 gap-y-1 px-4 md:px-5 py-3.5 hover:bg-canvas/70 items-center">
          <span className="font-semibold tabular text-sm">{i.number}</span>
          <span className="md:hidden text-right font-bold tabular">{inr(i.total)}</span>
          <span className="text-sm truncate">{i.clientName}{i.petName && <span className="text-muted"> · {i.petName}</span>}</span>
          <span className="md:hidden text-right"><StatusBadge map={INV} s={i.status} /></span>
          <span className="text-sm text-muted">{dateShort(i.date)}</span>
          <span className="hidden md:block text-right font-semibold tabular text-sm">{inr(i.total)}</span>
          <span className={cx('hidden md:block text-right tabular text-sm', i.balance > 0 ? 'text-coral-600 font-semibold' : 'text-muted')}>{i.balance > 0 ? inr(i.balance) : '—'}</span>
          <span className="hidden md:block text-right"><StatusBadge map={INV} s={i.status} /></span>
        </Link></li>)}</ul>
      </Card>}
  </div>;
}

export function NewBill() {
  const [sp] = useSearchParams(); const nav = useNavigate();
  const [picked, setPicked] = useState<PickedPet>(); const [lines, setLines] = useState<InvoiceLine[]>([]); const [discount, setDiscount] = useState(0);
  const [pay, setPay] = useState<{ on: boolean; amount: string; method: PayMethod }>({ on: true, amount: '', method: 'UPI' }); const { busy, run } = useAction();
  useEffect(() => {
    const petId = sp.get('pet'); if (!petId) return;
    api('pets.get', { id: petId }).then(async d => {
      setPicked({ petId, clientId: d.client.id, petName: d.pet.name, clientName: `${d.client.firstName} ${d.client.lastName}`, species: d.pet.species });
      const services = await api('products.list', { filter: 'services' }); const goods = await api('products.list', { filter: 'all' });
      const add: InvoiceLine[] = [];
      if (sp.get('visit')) { const c = services.find(s => s.name === 'Consultation'); if (c) add.push({ productId: c.id, description: c.name, qty: 1, price: c.price, taxRate: c.taxRate }); }
      const vx = sp.get('vaccine'); if (vx) {
        const fee = services.find(s => s.name === 'Vaccination fee'); if (fee) add.push({ productId: fee.id, description: fee.name, qty: 1, price: fee.price, taxRate: fee.taxRate });
        const key = vx.toLowerCase().includes('rabies') ? 'rabisin' : vx.toLowerCase().includes('tricat') || vx.toLowerCase().includes('fvrcp') ? 'tricat' : vx.toLowerCase().includes('kennel') ? 'kc' : 'dhppi';
        const g = goods.find(p => p.name.toLowerCase().includes(key)); if (g) add.push({ productId: g.id, description: g.name, qty: 1, price: g.price, taxRate: g.taxRate });
      }
      setLines(add);
    });
  }, [sp]);
  const sub = lines.reduce((a, l) => a + l.qty * l.price, 0); const tax = lines.reduce((a, l) => a + l.qty * l.price * l.taxRate / 100, 0); const total = Math.round((sub + tax - discount) * 100) / 100;
  const add = (p: any) => setLines(ls => { const i = ls.findIndex(l => l.productId === p.id); if (i >= 0) return ls.map((l, k) => k === i ? { ...l, qty: l.qty + 1 } : l); return [...ls, { productId: p.id, description: p.name, qty: 1, price: p.price, taxRate: p.taxRate }]; });
  const upd = (i: number, patch: Partial<InvoiceLine>) => setLines(ls => ls.map((l, k) => k === i ? { ...l, ...patch } : l));
  const save = () => run(async () => {
    if (!picked) throw new Error('Choose the client and pet');
    const amt = pay.on ? (pay.amount === '' ? total : Number(pay.amount)) : 0;
    const inv = await mutate('billing.create', { clientId: picked.clientId, petId: picked.petId, visitId: sp.get('visit') || undefined, lines, discount, payNow: amt > 0 ? { amount: amt, method: pay.method } : undefined });
    nav(`/billing/${inv.id}`, { replace: true });
  }, 'Bill saved');
  return <div className="max-w-5xl">
    <Link to="/billing" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />Billing</Link>
    <PageHeader title="New bill" />
    <div className="grid lg:grid-cols-[1fr_340px] gap-5 items-start">
      <div className="space-y-4">
        <Card><Field label="Client and pet"><PetPicker value={picked} onChange={setPicked} /></Field></Card>
        <Card>
          <ProductSearch onPick={add} />
          <ul className="mt-3 divide-y divide-line/70">{lines.map((l, i) => <li key={i} className="py-3 grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_100px_90px_32px] gap-x-3 gap-y-2 items-center">
            <div className="min-w-0"><div className="text-sm font-semibold truncate">{l.description}</div><div className="text-xs text-muted">GST {l.taxRate}%</div></div>
            <div className="flex items-center rounded-xl border border-line h-10"><button className="grid place-items-center w-9 h-full" onClick={() => l.qty > 1 ? upd(i, { qty: l.qty - 1 }) : setLines(ls => ls.filter((_, k) => k !== i))} aria-label="Less"><Minus className="size-3.5" /></button>
              <input value={l.qty} onChange={e => upd(i, { qty: Number(e.target.value) || 0 })} inputMode="decimal" className="w-9 text-center text-sm font-semibold outline-none tabular" /><button className="grid place-items-center w-9 h-full" onClick={() => upd(i, { qty: l.qty + 1 })} aria-label="More"><Plus className="size-3.5" /></button></div>
            <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span><Input value={l.price} onChange={e => upd(i, { price: Number(e.target.value) || 0 })} inputMode="decimal" className="h-10 pl-7 tabular" /></div>
            <div className="text-right text-sm font-bold tabular">{inr(l.qty * l.price)}</div>
            <button onClick={() => setLines(ls => ls.filter((_, k) => k !== i))} className="hidden sm:grid place-items-center size-8 rounded-lg text-muted hover:bg-coral-50 hover:text-coral-600" aria-label="Remove"><Trash2 className="size-4" /></button>
          </li>)}</ul>
          {!lines.length && <p className="text-sm text-muted text-center py-6">Search above to add consultations, procedures, medicines or food.</p>}
        </Card>
      </div>
      <Card className="lg:sticky lg:top-24">
        <KV k="Subtotal" v={inr(sub)} /><KV k="GST" v={inr(Math.round(tax * 100) / 100)} />
        <div className="flex items-center justify-between py-2 text-sm border-b border-line/60"><span className="text-muted">Discount</span><div className="relative w-28"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span><Input value={discount || ''} onChange={e => setDiscount(Number(e.target.value) || 0)} inputMode="decimal" className="h-9 pl-7 text-right tabular" /></div></div>
        <div className="flex justify-between items-baseline py-3"><span className="font-semibold">Total</span><span className="text-2xl font-extrabold tabular">{inr(total)}</span></div>
        <div className="rounded-xl bg-canvas p-3.5 space-y-3">
          <label className="flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" checked={pay.on} onChange={e => setPay({ ...pay, on: e.target.checked })} className="size-4 accent-brand-700" />Take payment now</label>
          {pay.on && <><div className="grid grid-cols-2 gap-1.5">{METHODS.map(m => <button key={m} onClick={() => setPay({ ...pay, method: m })} className={cx('h-9 rounded-lg text-[13px] font-semibold border', pay.method === m ? 'bg-white border-brand-500 text-brand-800' : 'border-transparent bg-white/60 text-muted')}>{m}</button>)}</div>
            <Field label="Amount received"><Input value={pay.amount} onChange={e => setPay({ ...pay, amount: e.target.value })} placeholder={String(total)} inputMode="decimal" className="tabular" /></Field></>}
        </div>
        <Button className="w-full mt-4" size="lg" loading={busy} onClick={save} disabled={!lines.length}>Save bill</Button>
        <p className="text-xs text-muted text-center mt-2">Stock is updated and a WhatsApp receipt is sent for payments.</p>
      </Card>
    </div>
  </div>;
}

export function InvoicePage() {
  const { id } = useParams(); const { data, loading } = useApi('billing.get', { id: id! }); const { data: st } = useApi('settings.get');
  const [payOpen, setPayOpen] = useState(false); const { busy, run } = useAction();
  if (loading || !data) return <Loading />;
  const { invoice: i, client, pet, payments } = data; const due = Math.round((i.total - i.paid) * 100) / 100;
  return <div className="max-w-3xl">
    <Link to="/billing" className="no-print inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />Billing</Link>
    <div className="no-print flex flex-wrap gap-2 mb-4">
      {due > 0 && i.status !== 'void' && <Button icon={<Wallet className="size-4" />} onClick={() => setPayOpen(true)}>Record payment</Button>}
      <Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => window.print()}>Print</Button>
      {due > 0 && <Button variant="wa" loading={busy} icon={<MessageCircle className="size-4" />} onClick={() => run(() => mutate('messages.sendTemplate', { templateKey: 'payment_due', related: { type: 'invoice', id: i.id } }), 'Payment reminder sent on WhatsApp')}>Send reminder</Button>}
    </div>
    <Card className="print:shadow-none print:border-0">
      <div className="flex flex-col sm:flex-row justify-between gap-4 pb-5 border-b border-line">
        <div><div className="text-xl font-extrabold">{st?.clinicName}</div><div className="text-sm text-muted">{st?.clinicAddress} · {st?.clinicPhone}</div></div>
        <div className="sm:text-right"><div className="text-xs font-bold uppercase tracking-wide text-muted">Tax invoice</div><div className="text-lg font-bold tabular">{i.number}</div><div className="text-sm text-muted">{dateLong(i.date)}, {time(i.date)}</div><div className="mt-1"><StatusBadge map={INV} s={i.status} /></div></div>
      </div>
      <div className="py-4 text-sm"><span className="text-muted">Billed to </span><Link to={`/clients/${client.id}`} className="font-semibold">{client.firstName} {client.lastName}</Link> · {phone(client.phone)}{pet && <> · for <Link to={`/pets/${pet.id}`} className="font-semibold">{pet.name}</Link></>}</div>
      <table className="w-full text-sm"><thead><tr className="text-left text-xs uppercase tracking-wide text-muted border-b border-line"><th className="py-2 font-bold">Item</th><th className="py-2 font-bold text-right">Qty</th><th className="py-2 font-bold text-right hidden sm:table-cell">Rate</th><th className="py-2 font-bold text-right hidden sm:table-cell">GST</th><th className="py-2 font-bold text-right">Amount</th></tr></thead>
        <tbody>{i.lines.map((l, k) => <tr key={k} className="border-b border-line/60"><td className="py-2.5 pr-2">{l.description}</td><td className="py-2.5 text-right tabular">{l.qty}</td><td className="py-2.5 text-right tabular hidden sm:table-cell">{inr(l.price)}</td><td className="py-2.5 text-right tabular hidden sm:table-cell">{l.taxRate}%</td><td className="py-2.5 text-right tabular font-semibold">{inr(l.qty * l.price)}</td></tr>)}</tbody></table>
      <div className="ml-auto max-w-xs pt-3"><KV k="Subtotal" v={inr(i.subtotal)} /><KV k="GST" v={inr(i.tax)} />{i.discount > 0 && <KV k="Discount" v={`− ${inr(i.discount)}`} />}<KV k="Total" v={<span className="text-lg font-extrabold">{inr(i.total)}</span>} /><KV k="Paid" v={inr(i.paid)} /><KV k="Balance" v={<span className={due > 0 ? 'text-coral-600 font-bold' : ''}>{inr(due)}</span>} /></div>
      {payments.length > 0 && <div className="mt-5 pt-4 border-t border-line"><div className="text-xs font-bold uppercase tracking-wide text-muted mb-2">Payments</div>{payments.map(p => <div key={p.id} className="flex justify-between text-sm py-1"><span>{dateShort(p.date)} · {p.method}</span><span className="tabular font-semibold">{inr(p.amount)}</span></div>)}</div>}
    </Card>
    {i.status !== 'void' && i.paid === 0 && <div className="no-print mt-4 text-right"><button className="text-sm font-semibold text-coral-600" onClick={() => confirm('Void this bill? Stock will be returned.') && run(() => mutate('billing.void', { id: i.id }), 'Bill voided')}>Void bill</button></div>}
    <PaySheet open={payOpen} onClose={() => setPayOpen(false)} invoiceId={i.id} due={due} />
  </div>;
}

function PaySheet({ open, onClose, invoiceId, due }: { open: boolean; onClose: () => void; invoiceId: string; due: number }) {
  const [amount, setAmount] = useState(''); const [method, setMethod] = useState<PayMethod>('UPI'); const { busy, run } = useAction();
  return <Sheet open={open} onClose={onClose} title="Record payment" sub={`${inr(due)} due`} footer={<Button loading={busy} onClick={() => run(async () => { await mutate('billing.pay', { invoiceId, amount: amount === '' ? due : Number(amount), method }); onClose(); }, 'Payment recorded. Receipt sent on WhatsApp.')}>Save payment</Button>}>
    <div className="space-y-4"><div className="grid grid-cols-2 gap-2">{METHODS.map(m => <button key={m} onClick={() => setMethod(m)} className={cx('h-11 rounded-xl text-sm font-semibold border', method === m ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-line')}>{m}</button>)}</div>
      <Field label="Amount"><Input value={amount} onChange={e => setAmount(e.target.value)} placeholder={String(due)} inputMode="decimal" autoFocus /></Field>
      <Select className="hidden" />
    </div>
  </Sheet>;
}
