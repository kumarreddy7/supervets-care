import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Truck, ChevronLeft, ChevronRight, Phone, Mail, Star, Send, PackageCheck, Wallet, X, ShoppingCart, MessageCircle, Trash2 } from 'lucide-react';
import { mutate, useApi } from '../lib/api';
import { cx, dateShort, inr, phone, todayYmd } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, KV, Loading, PageHeader, PO, Segmented, Select, Sheet, StatusBadge, Textarea, useAction } from '../ui/kit';
import { ProductSearch } from '../ui/pickers';

function Tabs({ active }: { active: 'vendors' | 'orders' | 'reorder' }) {
  const nav = useNavigate(); const { data: sug } = useApi('po.suggestions');
  return <Segmented className="mb-4" value={active} onChange={v => nav(v === 'vendors' ? '/vendors' : `/vendors/${v}`)}
    options={[{ value: 'vendors', label: 'Vendors' }, { value: 'orders', label: 'Purchase orders' }, { value: 'reorder', label: 'Reorder', count: sug?.reduce((a, g) => a + g.items.length, 0) }]} />;
}

export default function Vendors() {
  const [q, setQ] = useState(''); const [add, setAdd] = useState(false); const nav = useNavigate();
  const { data, loading } = useApi('vendors.list', { q });
  const owed = (data || []).reduce((a, v) => a + v.outstanding, 0); const overdue = (data || []).reduce((a, v) => a + v.overdue, 0);
  return <div>
    <PageHeader title="Vendors" sub={`${(data || []).length} suppliers · ${inr(owed, true)} payable${overdue ? `, ${inr(overdue, true)} overdue` : ''}`} actions={<><Button variant="secondary" icon={<ShoppingCart className="size-4" />} onClick={() => nav('/vendors/po/new')}>New order</Button><Button icon={<Plus className="size-4" />} onClick={() => setAdd(true)}>Add vendor</Button></>} />
    <Tabs active="vendors" />
    <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search vendor, contact or phone" className="mb-4 sm:max-w-sm" />
    {loading ? <Loading /> : !data?.length ? <Card><Empty icon={<Truck className="size-6" />} title="No vendors yet" action={<Button onClick={() => setAdd(true)}>Add vendor</Button>} /></Card> :
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{data.map(v => <Link key={v.id} to={`/vendors/${v.id}`} className="block">
        <Card className="h-full hover:shadow-pop hover:-translate-y-0.5 transition">
          <div className="flex items-start gap-3">
            <span className="grid place-items-center size-11 rounded-2xl bg-brand-50 text-brand-700 shrink-0"><Truck className="size-5" /></span>
            <div className="flex-1 min-w-0"><div className="font-bold truncate">{v.name}</div><div className="text-xs text-muted truncate">{v.contactPerson || 'No contact'} · {phone(v.phone)}</div>
              <div className="flex flex-wrap gap-1 mt-2">{v.categories.slice(0, 3).map(c => <Badge key={c}>{c}</Badge>)}</div></div>
            <span className="flex items-center gap-0.5 text-xs font-bold text-amber-600"><Star className="size-3.5 fill-current" />{v.rating}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-line text-center">
            <div><div className="text-[11px] text-muted font-semibold">Open orders</div><div className="font-bold tabular">{v.openPOs}</div></div>
            <div><div className="text-[11px] text-muted font-semibold">Payable</div><div className={cx('font-bold tabular', v.overdue ? 'text-coral-600' : '')}>{inr(v.outstanding, true)}</div></div>
            <div><div className="text-[11px] text-muted font-semibold">90-day spend</div><div className="font-bold tabular">{inr(v.spend90, true)}</div></div>
          </div>
        </Card></Link>)}</div>}
    <VendorForm open={add} onClose={() => setAdd(false)} />
  </div>;
}

export function VendorForm({ open, onClose, vendor }: { open: boolean; onClose: () => void; vendor?: any }) {
  const [f, set] = useState<any>(vendor ? { ...vendor, categories: vendor.categories.join(', ') } : { name: '', contactPerson: '', phone: '', email: '', gstin: '', address: '', paymentTermsDays: 30, leadTimeDays: 3, rating: 4, categories: '' });
  const { busy, run } = useAction(); const up = (k: string) => (e: any) => set({ ...f, [k]: e.target.value });
  const save = () => run(async () => {
    if (!f.name || !f.phone) throw new Error('Name and phone are needed');
    const { openPOs, outstanding, overdue, products, spend90, ...rest } = f;
    await mutate('vendors.save', { ...rest, paymentTermsDays: Number(f.paymentTermsDays) || 0, leadTimeDays: Number(f.leadTimeDays) || 0, rating: Number(f.rating) || 0, categories: String(f.categories).split(',').map((x: string) => x.trim()).filter(Boolean) });
    onClose();
  }, 'Vendor saved');
  return <Sheet open={open} onClose={onClose} wide title={vendor ? 'Edit vendor' : 'Add vendor'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
    <div className="grid sm:grid-cols-2 gap-3.5">
      <Field label="Business name" className="sm:col-span-2"><Input value={f.name} onChange={up('name')} /></Field>
      <Field label="Contact person"><Input value={f.contactPerson} onChange={up('contactPerson')} /></Field>
      <Field label="WhatsApp / phone" hint="Purchase orders are sent here"><Input value={f.phone} onChange={up('phone')} inputMode="tel" /></Field>
      <Field label="Email"><Input value={f.email || ''} onChange={up('email')} type="email" /></Field>
      <Field label="GSTIN"><Input value={f.gstin || ''} onChange={up('gstin')} /></Field>
      <Field label="Address" className="sm:col-span-2"><Input value={f.address || ''} onChange={up('address')} /></Field>
      <Field label="Payment terms (days)"><Input value={f.paymentTermsDays} onChange={up('paymentTermsDays')} inputMode="numeric" /></Field>
      <Field label="Delivery lead time (days)"><Input value={f.leadTimeDays} onChange={up('leadTimeDays')} inputMode="numeric" /></Field>
      <Field label="Supplies" hint="Comma separated, e.g. Vaccines, Food"><Input value={f.categories} onChange={up('categories')} /></Field>
      <Field label="Rating"><Select value={f.rating} onChange={up('rating')}>{[5, 4, 3, 2, 1].map(r => <option key={r} value={r}>{r} star{r > 1 ? 's' : ''}</option>)}</Select></Field>
    </div>
  </Sheet>;
}

export function VendorPage() {
  const { id } = useParams(); const { data, loading } = useApi('vendors.get', { id: id! }); const [edit, setEdit] = useState(false); const nav = useNavigate();
  if (loading || !data) return <Loading />;
  const v = data.vendor;
  return <div>
    <Link to="/vendors" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />Vendors</Link>
    <PageHeader title={v.name} sub={v.categories.join(' · ') || 'Supplier'} actions={<><Button variant="secondary" onClick={() => setEdit(true)}>Edit</Button><Button icon={<ShoppingCart className="size-4" />} onClick={() => nav(`/vendors/po/new?vendor=${v.id}`)}>New order</Button></>} />
    <div className="grid lg:grid-cols-[320px_1fr] gap-5">
      <Card>
        <div className="flex gap-2 mb-4"><a href={`tel:${v.phone}`} className="flex-1"><Button variant="secondary" className="w-full" icon={<Phone className="size-4" />}>Call</Button></a><a href={`https://wa.me/${v.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex-1"><Button variant="wa" className="w-full" icon={<MessageCircle className="size-4" />}>WhatsApp</Button></a></div>
        <KV k="Contact" v={v.contactPerson || '—'} /><KV k="Phone" v={phone(v.phone)} />{v.email && <KV k="Email" v={<a href={`mailto:${v.email}`} className="text-brand-700 inline-flex items-center gap-1"><Mail className="size-3.5" />{v.email}</a>} />}
        <KV k="GSTIN" v={v.gstin || '—'} /><KV k="Payment terms" v={`${v.paymentTermsDays} days`} /><KV k="Lead time" v={`${v.leadTimeDays} days`} />
        <KV k="Payable" v={<span className={v.overdue ? 'text-coral-600' : ''}>{inr(v.outstanding)}</span>} /><KV k="Overdue" v={inr(v.overdue)} /><KV k="Spend, 90 days" v={inr(v.spend90)} />
        {v.address && <p className="text-sm text-muted mt-3">{v.address}</p>}
      </Card>
      <div className="space-y-5">
        <Card pad={false}><div className="px-5 pt-5"><CardHeader title="Purchase orders" sub={`${data.pos.length} in total`} /></div>
          <POList pos={data.pos.map(p => ({ ...p, vendorName: v.name, itemCount: p.lines.length }))} hideVendor /></Card>
        <Card><CardHeader title="Products supplied" sub={`${data.products.length} items`} />
          <ul className="divide-y divide-line/70">{data.products.map(p => <li key={p.id}><Link to={`/inventory/${p.id}`} className="flex items-center justify-between py-2.5 text-sm hover:text-brand-700"><span className="font-semibold truncate">{p.name}</span><span className="flex items-center gap-3 shrink-0"><span className="text-muted tabular">{inr(p.cost)}</span><Badge tone={p.status === 'ok' ? 'green' : p.status === 'low' ? 'amber' : 'red'}>{p.stock} {p.unit}</Badge></span></Link></li>)}
            {!data.products.length && <p className="text-sm text-muted py-3">No products linked to this vendor.</p>}</ul></Card>
      </div>
    </div>
    {edit && <VendorForm open vendor={v} onClose={() => setEdit(false)} />}
  </div>;
}

function POList({ pos, hideVendor }: { pos: any[]; hideVendor?: boolean }) {
  const today = todayYmd();
  if (!pos.length) return <Empty title="No purchase orders" />;
  return <ul className="divide-y divide-line/70">{pos.map(p => {
    const due = p.total - p.paid; const late = (p.status === 'received' || p.status === 'partial') && due > 0 && p.dueDate && p.dueDate < today;
    return <li key={p.id}><Link to={`/vendors/po/${p.id}`} className="flex items-center gap-3 px-4 sm:px-5 py-3.5 hover:bg-canvas/70">
      <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{p.number}{!hideVendor && <span className="text-muted font-normal"> · {p.vendorName}</span>}</div>
        <div className="text-xs text-muted">{dateShort(p.orderDate)} · {p.itemCount} item{p.itemCount > 1 ? 's' : ''}{p.status === 'sent' && p.expectedDate ? ` · expected ${dateShort(p.expectedDate)}` : ''}{late ? <span className="text-coral-600 font-semibold"> · payment overdue</span> : ''}</div></div>
      <div className="text-right"><div className="text-sm font-bold tabular">{inr(p.total)}</div>{due > 0 && p.status !== 'draft' && p.status !== 'sent' && p.status !== 'cancelled' && <div className="text-[11px] text-muted">{inr(due)} to pay</div>}</div>
      <StatusBadge map={PO} s={p.status} /><ChevronRight className="size-4 text-muted hidden sm:block" />
    </Link></li>;
  })}</ul>;
}

export function Orders() {
  const [status, setStatus] = useState<any>('all'); const nav = useNavigate();
  const { data, loading } = useApi('po.list', { status });
  return <div>
    <PageHeader title="Vendors" sub="Purchase orders" actions={<Button icon={<Plus className="size-4" />} onClick={() => nav('/vendors/po/new')}>New order</Button>} />
    <Tabs active="orders" />
    <Segmented className="mb-4" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'sent', label: 'Ordered' }, { value: 'partial', label: 'Part received' }, { value: 'received', label: 'Received' }]} />
    {loading ? <Loading /> : <Card pad={false}><POList pos={data || []} /></Card>}
  </div>;
}

export function Reorder() {
  const { data, loading } = useApi('po.suggestions'); const { busy, run } = useAction(); const nav = useNavigate();
  return <div>
    <PageHeader title="Vendors" sub="Items at or below their reorder level, grouped by preferred vendor" />
    <Tabs active="reorder" />
    {loading ? <Loading /> : !data?.length ? <Card><Empty icon={<PackageCheck className="size-6" />} title="Nothing to reorder" sub="Every tracked item is above its reorder level, or already on order." /></Card> :
      <div className="space-y-4">{data.map(g => <Card key={g.vendorId || 'none'}>
        <CardHeader title={g.vendorName} sub={`${g.items.length} item${g.items.length > 1 ? 's' : ''} · about ${inr(g.total)}`} icon={<Truck className="size-4" />}
          action={g.vendorId ? <Button size="sm" loading={busy} icon={<ShoppingCart className="size-4" />} onClick={() => run(async () => { const po: any = await mutate('po.fromSuggestion', { vendorId: g.vendorId }); nav(`/vendors/po/${po.id}`); }, 'Draft order created')}>Create order</Button> : <Badge tone="amber">Set a vendor on these items</Badge>} />
        <div className="overflow-x-auto -mx-1"><table className="w-full text-sm min-w-[480px]"><thead><tr className="text-xs text-muted text-left"><th className="font-semibold py-1.5 px-1">Item</th><th className="font-semibold text-right px-1">In stock</th><th className="font-semibold text-right px-1">Reorder at</th><th className="font-semibold text-right px-1">On order</th><th className="font-semibold text-right px-1">Suggested</th></tr></thead>
          <tbody>{g.items.map(i => <tr key={i.productId} className="border-t border-line/70"><td className="py-2 px-1"><Link to={`/inventory/${i.productId}`} className="font-semibold hover:underline">{i.name}</Link></td><td className={cx('text-right px-1 tabular font-semibold', i.stock <= 0 ? 'text-coral-600' : 'text-amber-700')}>{i.stock}</td><td className="text-right px-1 tabular text-muted">{i.reorderLevel}</td><td className="text-right px-1 tabular text-muted">{i.onOrder || '—'}</td><td className="text-right px-1 tabular font-bold">{i.qty} {i.unit}</td></tr>)}</tbody></table></div>
      </Card>)}</div>}
  </div>;
}

export function NewPO() {
  const [sp] = useSearchParams(); const nav = useNavigate(); const { data: vendors } = useApi('vendors.list');
  const [vendorId, setVendor] = useState(sp.get('vendor') || ''); const [lines, setLines] = useState<{ productId: string; name: string; unit: string; qty: number; unitCost: number }[]>([]);
  const [notes, setNotes] = useState(''); const [expected, setExpected] = useState(''); const { busy, run } = useAction();
  const { data: vend } = useApi('vendors.get', { id: vendorId }, { skip: !vendorId });
  useEffect(() => { if (vend && !lines.length) setLines(vend.products.filter(p => p.status !== 'ok').map(p => ({ productId: p.id, name: p.name, unit: p.unit, qty: p.reorderQty || 1, unitCost: p.cost }))); }, [vend]); // eslint-disable-line
  const total = lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
  const save = (send: boolean) => run(async () => {
    if (!vendorId) throw new Error('Pick a vendor');
    const po: any = await mutate('po.save', { vendorId, notes, expectedDate: expected || undefined, lines: lines.map(l => ({ productId: l.productId, qty: l.qty, unitCost: l.unitCost, receivedQty: 0 })) });
    if (send) await mutate('po.send', { id: po.id });
    nav(`/vendors/po/${po.id}`, { replace: true });
  }, send ? 'Order sent to vendor' : 'Draft saved');
  return <div className="max-w-3xl">
    <Link to="/vendors/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />Purchase orders</Link>
    <PageHeader title="New purchase order" />
    <Card className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Vendor"><Select value={vendorId} onChange={e => { setVendor(e.target.value); setLines([]); }}><option value="">Choose a vendor</option>{(vendors || []).map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</Select></Field>
        <Field label="Expected delivery" hint={vend ? `Usually ${vend.vendor.leadTimeDays} days` : undefined}><Input type="date" value={expected} onChange={e => setExpected(e.target.value)} /></Field>
      </div>
      <ProductSearch goodsOnly placeholder="Add an item to order" onPick={p => setLines(ls => ls.some(l => l.productId === p.id) ? ls : [...ls, { productId: p.id, name: p.name, unit: p.unit, qty: p.reorderQty || 1, unitCost: p.cost }])} />
      {lines.length ? <ul className="divide-y divide-line/70 border border-line rounded-xl">{lines.map((l, i) => <li key={l.productId} className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 px-3 py-2.5">
        <div className="flex-1 min-w-[140px] text-sm font-semibold">{l.name}</div>
        <label className="flex items-center gap-1.5 text-xs text-muted">Qty<Input value={l.qty} onChange={e => setLines(ls => ls.map((x, j) => j === i ? { ...x, qty: Number(e.target.value) || 0 } : x))} className="w-20 h-9 text-right" inputMode="decimal" /></label>
        <label className="flex items-center gap-1.5 text-xs text-muted">₹<Input value={l.unitCost} onChange={e => setLines(ls => ls.map((x, j) => j === i ? { ...x, unitCost: Number(e.target.value) || 0 } : x))} className="w-24 h-9 text-right" inputMode="decimal" /></label>
        <span className="w-24 text-right text-sm font-bold tabular">{inr(l.qty * l.unitCost)}</span>
        <button onClick={() => setLines(ls => ls.filter((_, j) => j !== i))} className="p-1.5 rounded-lg text-muted hover:bg-coral-50 hover:text-coral-600" aria-label="Remove"><Trash2 className="size-4" /></button>
      </li>)}</ul> : <p className="text-sm text-muted text-center py-6 border border-dashed border-line rounded-xl">{vendorId ? 'Search above to add items.' : 'Choose a vendor. Low stock items from that vendor are added for you.'}</p>}
      <Field label="Note to vendor"><Textarea value={notes} onChange={e => setNotes(e.target.value)} className="min-h-[64px]" /></Field>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line">
        <div className="text-lg font-extrabold tabular">Total {inr(total)}</div>
        <div className="flex gap-2"><Button variant="secondary" loading={busy} onClick={() => save(false)}>Save draft</Button><Button variant="wa" loading={busy} icon={<Send className="size-4" />} onClick={() => save(true)}>Send on WhatsApp</Button></div>
      </div>
    </Card>
  </div>;
}

export function POPage() {
  const { id } = useParams(); const { data, loading } = useApi('po.get', { id: id! }); const { busy, run } = useAction();
  const [recv, setRecv] = useState(false); const [pay, setPay] = useState(false);
  if (loading || !data) return <Loading />;
  const { po, vendor, lines } = data; const due = po.total - po.paid;
  return <div className="max-w-4xl">
    <Link to="/vendors/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />Purchase orders</Link>
    <PageHeader title={<span className="flex items-center gap-3">{po.number}<StatusBadge map={PO} s={po.status} /></span>} sub={<Link to={`/vendors/${vendor.id}`} className="hover:underline">{vendor.name}</Link>}
      actions={<>
        {(po.status === 'draft' || po.status === 'sent') && <Button variant="ghost" icon={<X className="size-4" />} onClick={() => confirm('Cancel this order?') && run(() => mutate('po.cancel', { id: po.id }), 'Order cancelled')}>Cancel</Button>}
        {po.status === 'draft' && <Button variant="wa" loading={busy} icon={<Send className="size-4" />} onClick={() => run(() => mutate('po.send', { id: po.id }), 'Order sent to vendor')}>Send on WhatsApp</Button>}
        {(po.status === 'sent' || po.status === 'partial') && <Button icon={<PackageCheck className="size-4" />} onClick={() => setRecv(true)}>Receive stock</Button>}
        {(po.status === 'received' || po.status === 'partial') && due > 0 && <Button variant="secondary" icon={<Wallet className="size-4" />} onClick={() => setPay(true)}>Record payment</Button>}
      </>} />
    <div className="grid sm:grid-cols-4 gap-3 mb-5">
      {[['Ordered', dateShort(po.orderDate)], ['Expected', po.expectedDate ? dateShort(po.expectedDate) : '—'], ['Payment due', po.dueDate ? dateShort(po.dueDate) : '—'], ['Balance', inr(due)]].map(([k, v]) => <Card key={k} className="!p-4"><div className="text-xs text-muted font-semibold">{k}</div><div className="font-bold mt-0.5 tabular">{v}</div></Card>)}
    </div>
    <Card pad={false}>
      <div className="overflow-x-auto"><table className="w-full text-sm min-w-[520px]">
        <thead><tr className="text-xs text-muted text-left border-b border-line"><th className="font-semibold px-5 py-3">Item</th><th className="font-semibold text-right px-3">Ordered</th><th className="font-semibold text-right px-3">Received</th><th className="font-semibold text-right px-3">Unit cost</th><th className="font-semibold text-right px-5">Amount</th></tr></thead>
        <tbody>{lines.map(l => <tr key={l.productId} className="border-b border-line/60"><td className="px-5 py-3"><Link to={`/inventory/${l.productId}`} className="font-semibold hover:underline">{l.name}</Link></td><td className="text-right px-3 tabular">{l.qty} {l.unit}</td><td className={cx('text-right px-3 tabular font-semibold', l.receivedQty >= l.qty ? 'text-emerald-700' : l.receivedQty ? 'text-amber-700' : 'text-muted')}>{l.receivedQty}</td><td className="text-right px-3 tabular">{inr(l.unitCost)}</td><td className="text-right px-5 tabular font-semibold">{inr(l.qty * l.unitCost)}</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={4} className="text-right px-3 py-3 font-semibold">Total</td><td className="text-right px-5 font-extrabold tabular">{inr(po.total)}</td></tr>{po.paid > 0 && <tr><td colSpan={4} className="text-right px-3 pb-3 text-muted">Paid</td><td className="text-right px-5 pb-3 tabular text-muted">{inr(po.paid)}</td></tr>}</tfoot>
      </table></div>
      {po.notes && <p className="text-sm text-muted px-5 pb-5">Note: {po.notes}</p>}
    </Card>
    {recv && <ReceiveSheet onClose={() => setRecv(false)} po={po} lines={lines} />}
    <PayVendor open={pay} onClose={() => setPay(false)} po={po} />
  </div>;
}

function ReceiveSheet({ onClose, po, lines }: { onClose: () => void; po: any; lines: any[] }) {
  const open = lines.filter(l => l.receivedQty < l.qty);
  const [rows, setRows] = useState(open.map(l => ({ productId: l.productId, qty: l.qty - l.receivedQty, batchNo: '', expiry: '', unitCost: l.unitCost })));
  const { busy, run } = useAction(); const upd = (i: number, k: string, v: any) => setRows(rs => rs.map((r, j) => j === i ? { ...r, [k]: v } : r));
  return <Sheet open onClose={onClose} wide title="Receive stock" sub={`${po.number} · stock is added as you save`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} icon={<PackageCheck className="size-4" />} onClick={() => run(async () => { await mutate('po.receive', { id: po.id, lines: rows.map(r => ({ ...r, qty: Number(r.qty) || 0, unitCost: Number(r.unitCost) || undefined, batchNo: r.batchNo || undefined, expiry: r.expiry || undefined })) }); onClose(); }, 'Stock received')}>Save</Button></>}>
    <div className="space-y-3">{open.map((l, i) => <div key={l.productId} className="rounded-xl border border-line p-3.5">
      <div className="flex justify-between text-sm mb-2.5"><span className="font-semibold">{l.name}</span><span className="text-muted">{l.receivedQty} of {l.qty} received</span></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Field label="Qty now"><Input value={rows[i].qty} onChange={e => upd(i, 'qty', e.target.value)} inputMode="decimal" /></Field>
        <Field label="Unit cost"><Input value={rows[i].unitCost} onChange={e => upd(i, 'unitCost', e.target.value)} inputMode="decimal" /></Field>
        {l.tracksExpiry && <><Field label="Batch"><Input value={rows[i].batchNo} onChange={e => upd(i, 'batchNo', e.target.value)} /></Field><Field label="Expiry"><Input type="date" value={rows[i].expiry} onChange={e => upd(i, 'expiry', e.target.value)} /></Field></>}
      </div></div>)}</div>
  </Sheet>;
}

function PayVendor({ open, onClose, po }: { open: boolean; onClose: () => void; po: any }) {
  const [amt, setAmt] = useState(''); const { busy, run } = useAction(); const due = po.total - po.paid;
  return <Sheet open={open} onClose={onClose} title="Record vendor payment" sub={`${inr(due)} outstanding`} footer={<Button loading={busy} onClick={() => run(async () => { const n = Number(amt || due); if (!n) throw new Error('Enter an amount'); await mutate('po.pay', { id: po.id, amount: n }); setAmt(''); onClose(); }, 'Payment recorded')}>Save</Button>}>
    <Field label="Amount paid (₹)"><Input autoFocus value={amt} placeholder={String(due)} onChange={e => setAmt(e.target.value)} inputMode="decimal" /></Field>
  </Sheet>;
}
