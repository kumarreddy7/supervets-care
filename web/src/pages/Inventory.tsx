import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Package, ChevronLeft, ArrowDownLeft, ArrowUpRight, ClipboardCheck, AlertTriangle, ShoppingCart, ChevronRight } from 'lucide-react';
import type { MoveReason } from '@svc/core';
import { mutate, useApi } from '../lib/api';
import { cx, dateShort, dateTime, inr } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, KV, Loading, Meter, PageHeader, Segmented, Select, Sheet, Textarea, Toggle, useAction } from '../ui/kit';

const STATUS = { ok: { label: 'In stock', tone: 'green' }, low: { label: 'Low', tone: 'amber' }, out: { label: 'Out', tone: 'red' } } as const;
const REASONS: Record<MoveReason, string> = { sale: 'Sold', purchase: 'Received', adjustment: 'Stock count', damage: 'Damaged', expired: 'Expired', return: 'Returned', opening: 'Opening stock' };

export default function Inventory() {
  const [sp, setSp] = useSearchParams(); const tab = sp.get('tab') || 'stock'; const nav = useNavigate();
  const [filter, setFilter] = useState<any>(sp.get('filter') || 'all'); const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [add, setAdd] = useState(false);
  const { data, loading } = useApi('products.list', { q, filter: tab === 'services' ? 'services' : filter, category: cat });
  const { data: cats } = useApi('products.categories');
  const { data: all } = useApi('products.list', { filter: 'all' });
  const value = (all || []).reduce((a, p) => a + Math.max(0, p.stock) * p.cost, 0);
  const counts = { low: (all || []).filter(p => p.status === 'low').length, out: (all || []).filter(p => p.status === 'out').length, exp: (all || []).filter(p => p.expiringSoon).length };
  return <div>
    <PageHeader title="Inventory" sub={`${(all || []).length} products · stock value ${inr(value, true)}`} actions={<><Button variant="secondary" icon={<ShoppingCart className="size-4" />} onClick={() => nav('/vendors/reorder')}>Reorder</Button><Button icon={<Plus className="size-4" />} onClick={() => setAdd(true)}>Add product</Button></>} />
    <Segmented className="mb-4" value={tab} onChange={v => setSp({ tab: v })} options={[{ value: 'stock', label: 'Stock' }, { value: 'expiry', label: 'Expiry', count: counts.exp }, { value: 'moves', label: 'Movements' }, { value: 'services', label: 'Services' }]} />
    {tab === 'expiry' ? <Expiry /> : tab === 'moves' ? <Moves /> : <>
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or SKU" className="sm:max-w-xs" />
        <Select value={cat} onChange={e => setCat(e.target.value)} className="sm:w-48"><option value="">All categories</option>{(cats || []).map(c => <option key={c}>{c}</option>)}</Select>
        {tab === 'stock' && <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'low', label: 'Low', count: counts.low }, { value: 'out', label: 'Out', count: counts.out }, { value: 'expiring', label: 'Expiring', count: counts.exp }]} />}
      </div>
      {loading ? <Loading /> : !data?.length ? <Card><Empty icon={<Package className="size-6" />} title="Nothing here" /></Card> :
        <Card pad={false}>
          <div className="hidden lg:grid grid-cols-[2.2fr_1fr_1.3fr_.8fr_.8fr_.9fr_20px] gap-4 px-5 py-3 text-xs font-bold uppercase tracking-wide text-muted border-b border-line"><span>Product</span><span>Category</span><span>{tab === 'services' ? '' : 'Stock'}</span><span className="text-right">Price</span><span className="text-right">{tab === 'services' ? '' : 'Cost'}</span><span>{tab === 'services' ? '' : 'Vendor'}</span><span /></div>
          <ul className="divide-y divide-line/70">{data.map(p => <li key={p.id}>
            <button onClick={() => tab !== 'services' && nav(`/inventory/${p.id}`)} className="w-full text-left grid grid-cols-[1fr_auto] lg:grid-cols-[2.2fr_1fr_1.3fr_.8fr_.8fr_.9fr_20px] gap-x-4 gap-y-1.5 px-4 lg:px-5 py-3.5 hover:bg-canvas/70 items-center">
              <div className="min-w-0"><div className="font-semibold text-sm truncate">{p.name}</div><div className="text-xs text-muted">{p.sku}{p.expiringSoon && <span className="text-amber-700 font-semibold"> · expires {dateShort(p.nextExpiry)}</span>}</div></div>
              <div className="lg:hidden text-right">{tab === 'services' ? <span className="font-semibold text-sm tabular">{inr(p.price)}</span> : <Badge tone={STATUS[p.status].tone}>{p.stock} {p.unit}</Badge>}</div>
              <div className="hidden lg:block text-sm text-muted">{p.category}</div>
              <div className="hidden lg:block">{tab !== 'services' && <div className="flex items-center gap-2.5"><span className="text-sm font-semibold tabular w-16">{p.stock} <span className="text-muted font-normal text-xs">{p.unit}</span></span><div className="flex-1 max-w-24"><Meter value={p.reorderLevel ? (p.stock / (p.reorderLevel * 2.5)) * 100 : 100} tone={p.status === 'ok' ? 'teal' : p.status === 'low' ? 'amber' : 'coral'} /></div></div>}</div>
              <div className="hidden lg:block text-right text-sm tabular">{inr(p.price)}</div>
              <div className="hidden lg:block text-right text-sm tabular text-muted">{tab !== 'services' && inr(p.cost)}</div>
              <div className="hidden lg:block text-sm text-muted truncate">{p.vendor}</div>
              {tab !== 'services' ? <ChevronRight className="hidden lg:block size-4 text-muted" /> : <span className="hidden lg:block" />}
            </button></li>)}</ul>
        </Card>}
    </>}
    <ProductForm open={add} onClose={() => setAdd(false)} />
  </div>;
}

function Expiry() {
  const { data, loading } = useApi('stock.expiring'); const { run } = useAction();
  if (loading) return <Loading />;
  if (!data?.length) return <Card><Empty icon={<ClipboardCheck className="size-6" />} title="No batches expiring in the next 60 days" /></Card>;
  return <Card pad={false}><ul className="divide-y divide-line/70">{data.map(b => <li key={b.id} className="px-4 sm:px-5 py-3.5 flex items-center gap-3">
    <span className={cx('grid place-items-center size-9 rounded-xl shrink-0', b.expired ? 'bg-coral-50 text-coral-600' : 'bg-amber-50 text-amber-700')}><AlertTriangle className="size-4" /></span>
    <div className="flex-1 min-w-0"><Link to={`/inventory/${b.productId}`} className="text-sm font-semibold hover:underline">{b.productName}</Link><div className="text-xs text-muted">Batch {b.batchNo} · {b.qty} {b.unit} · {inr(b.value)}</div></div>
    <Badge tone={b.expired ? 'red' : 'amber'}>{b.expired ? 'Expired' : 'Expires'} {dateShort(b.expiry)}</Badge>
    {b.expired && <Button size="sm" variant="secondary" onClick={() => confirm(`Write off ${b.qty} ${b.unit} of ${b.productName}?`) && run(() => mutate('stock.writeOffBatch', { batchId: b.id }), 'Batch written off')}>Write off</Button>}
  </li>)}</ul></Card>;
}

function Moves() {
  const { data, loading } = useApi('stock.moves', { days: 30 });
  if (loading) return <Loading />;
  return <Card pad={false}><ul className="divide-y divide-line/70">{(data || []).map(m => <li key={m.id} className="px-4 sm:px-5 py-3 flex items-center gap-3">
    <span className={cx('grid place-items-center size-8 rounded-lg shrink-0', m.qty > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-coral-50 text-coral-600')}>{m.qty > 0 ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}</span>
    <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{m.productName}</div><div className="text-xs text-muted">{REASONS[m.reason]}{m.ref ? ` · ${m.ref}` : ''}{m.note ? ` · ${m.note}` : ''}</div></div>
    <div className="text-right"><div className={cx('text-sm font-bold tabular', m.qty > 0 ? 'text-emerald-700' : 'text-ink')}>{m.qty > 0 ? '+' : ''}{m.qty}</div><div className="text-[11px] text-muted">{dateTime(m.createdAt)}</div></div>
  </li>)}{!data?.length && <Empty title="No stock movements in the last 30 days" />}</ul></Card>;
}

export function ProductPage() {
  const { id } = useParams(); const { data, loading } = useApi('products.get', { id: id! }); const [adj, setAdj] = useState<'in' | 'out' | 'count' | null>(null); const [edit, setEdit] = useState(false);
  if (loading || !data) return <Loading />;
  const p = data.product;
  return <div>
    <Link to="/inventory" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink mb-3"><ChevronLeft className="size-4" />Inventory</Link>
    <PageHeader title={p.name} sub={`${p.sku} · ${p.category}`} actions={<><Button variant="secondary" onClick={() => setEdit(true)}>Edit</Button><Button variant="secondary" icon={<ClipboardCheck className="size-4" />} onClick={() => setAdj('count')}>Count</Button><Button variant="secondary" icon={<ArrowUpRight className="size-4" />} onClick={() => setAdj('out')}>Remove</Button><Button icon={<ArrowDownLeft className="size-4" />} onClick={() => setAdj('in')}>Add stock</Button></>} />
    <div className="grid lg:grid-cols-[320px_1fr] gap-5">
      <div className="space-y-4">
        <Card>
          <div className="flex items-baseline justify-between"><span className="text-sm text-muted font-semibold">On hand</span><Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge></div>
          <div className="text-4xl font-extrabold tabular mt-1">{p.stock} <span className="text-base text-muted font-semibold">{p.unit}</span></div>
          <div className="mt-3"><Meter value={p.reorderLevel ? (p.stock / (p.reorderLevel * 2.5)) * 100 : 100} tone={p.status === 'ok' ? 'teal' : p.status === 'low' ? 'amber' : 'coral'} /></div>
          <div className="mt-4"><KV k="Reorder at" v={`${p.reorderLevel} ${p.unit}`} /><KV k="Reorder qty" v={`${p.reorderQty} ${p.unit}`} /><KV k="Selling price" v={inr(p.price)} /><KV k="Purchase cost" v={inr(p.cost)} /><KV k="Margin" v={p.price ? `${Math.round(((p.price - p.cost) / p.price) * 100)}%` : '—'} /><KV k="GST" v={`${p.taxRate}%`} /><KV k="Vendor" v={data.vendor ? <Link to={`/vendors/${data.vendor.id}`} className="text-brand-700">{data.vendor.name}</Link> : '—'} /></div>
        </Card>
      </div>
      <div className="space-y-4">
        {p.tracksExpiry && <Card><CardHeader title="Batches" sub="Sold earliest-expiry first" />
          <ul className="divide-y divide-line/70">{data.batches.map(b => <li key={b.id} className="py-2.5 flex items-center justify-between text-sm"><span className="font-semibold">{b.batchNo}</span><span className="text-muted">{b.expiry ? `Expires ${dateShort(b.expiry)}` : 'No expiry'}</span><span className="tabular font-semibold">{b.qty} {p.unit}</span></li>)}
            {!data.batches.length && <p className="text-sm text-muted py-3">No batch details recorded.</p>}</ul></Card>}
        <Card><CardHeader title="Recent movements" />
          <ul className="divide-y divide-line/70">{data.moves.map(m => <li key={m.id} className="py-2.5 flex items-center gap-3 text-sm"><span className={cx('font-bold tabular w-14', m.qty > 0 ? 'text-emerald-700' : '')}>{m.qty > 0 ? '+' : ''}{m.qty}</span><span className="flex-1 truncate">{REASONS[m.reason]}{m.ref ? ` · ${m.ref}` : ''}{m.note ? ` · ${m.note}` : ''}</span><span className="text-xs text-muted">{dateTime(m.createdAt)}</span></li>)}
            {!data.moves.length && <p className="text-sm text-muted py-3">No movements yet.</p>}</ul></Card>
      </div>
    </div>
    <AdjustSheet mode={adj} onClose={() => setAdj(null)} product={p} />
    {edit && <ProductForm open product={p} onClose={() => setEdit(false)} />}
  </div>;
}

function AdjustSheet({ mode, onClose, product }: { mode: 'in' | 'out' | 'count' | null; onClose: () => void; product: any }) {
  const [qty, setQty] = useState(''); const [reason, setReason] = useState<MoveReason>('damage'); const [note, setNote] = useState(''); const [batchNo, setBatch] = useState(''); const [expiry, setExpiry] = useState('');
  const { busy, run } = useAction();
  if (!mode) return null;
  const save = () => run(async () => {
    const n = Number(qty); if (!qty || isNaN(n)) throw new Error('Enter a quantity');
    if (mode === 'count') await mutate('stock.count', { productId: product.id, counted: n, note });
    else await mutate('stock.adjust', { productId: product.id, qty: mode === 'in' ? n : -n, reason: mode === 'in' ? 'purchase' : reason, note, batchNo: batchNo || undefined, expiry: expiry || undefined });
    setQty(''); setNote(''); onClose();
  }, 'Stock updated');
  return <Sheet open onClose={onClose} title={mode === 'in' ? 'Add stock' : mode === 'out' ? 'Remove stock' : 'Stock count'} sub={`${product.name} · ${product.stock} ${product.unit} on hand`} footer={<Button loading={busy} onClick={save}>Save</Button>}>
    <div className="space-y-3.5">
      <Field label={mode === 'count' ? 'Counted quantity' : 'Quantity'} hint={mode === 'count' && qty ? `Difference: ${Number(qty) - product.stock > 0 ? '+' : ''}${Math.round((Number(qty) - product.stock) * 100) / 100}` : undefined}><Input autoFocus value={qty} onChange={e => setQty(e.target.value)} inputMode="decimal" /></Field>
      {mode === 'out' && <Field label="Reason"><Select value={reason} onChange={e => setReason(e.target.value as MoveReason)}><option value="damage">Damaged</option><option value="expired">Expired</option><option value="adjustment">Used in clinic</option><option value="return">Returned to vendor</option></Select></Field>}
      {mode === 'in' && product.tracksExpiry && <div className="grid grid-cols-2 gap-3"><Field label="Batch no."><Input value={batchNo} onChange={e => setBatch(e.target.value)} /></Field><Field label="Expiry"><Input type="date" value={expiry} onChange={e => setExpiry(e.target.value)} /></Field></div>}
      <Field label="Note"><Textarea value={note} onChange={e => setNote(e.target.value)} className="min-h-[64px]" /></Field>
    </div>
  </Sheet>;
}

export function ProductForm({ open, onClose, product }: { open: boolean; onClose: () => void; product?: any }) {
  const { data: vendors } = useApi('vendors.list'); const { data: cats } = useApi('products.categories');
  const [f, set] = useState<any>(product || { name: '', category: 'Medicines', unit: 'pc', kind: 'good', price: '', cost: '', taxRate: 12, stock: '', reorderLevel: '', reorderQty: '', vendorId: '', tracksExpiry: true });
  const { busy, run } = useAction(); const up = (k: string) => (e: any) => set({ ...f, [k]: e.target.value });
  const num = (x: any) => Number(x) || 0;
  return <Sheet open={open} onClose={onClose} wide title={product ? 'Edit product' : 'Add product or service'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => run(async () => { if (!f.name) throw new Error('Enter a name'); await mutate('products.save', { ...f, price: num(f.price), cost: num(f.cost), taxRate: num(f.taxRate), stock: num(f.stock), reorderLevel: num(f.reorderLevel), reorderQty: num(f.reorderQty), vendorId: f.vendorId || undefined }); onClose(); }, 'Saved')}>Save</Button></>}>
    <div className="grid sm:grid-cols-2 gap-3.5">
      {!product && <Field label="Type" className="sm:col-span-2"><Segmented value={f.kind} onChange={v => set({ ...f, kind: v })} options={[{ value: 'good', label: 'Product (tracked stock)' }, { value: 'service', label: 'Service / fee' }]} /></Field>}
      <Field label="Name" className="sm:col-span-2"><Input value={f.name} onChange={up('name')} /></Field>
      <Field label="Category"><Input list="cats" value={f.category} onChange={up('category')} /><datalist id="cats">{(cats || []).map(c => <option key={c} value={c} />)}</datalist></Field>
      <Field label="Unit"><Input value={f.unit} onChange={up('unit')} placeholder="tab, bottle, dose" /></Field>
      <Field label="Selling price (₹)"><Input value={f.price} onChange={up('price')} inputMode="decimal" /></Field>
      <Field label="GST %"><Select value={f.taxRate} onChange={up('taxRate')}>{[0, 5, 12, 18, 28].map(t => <option key={t} value={t}>{t}%</option>)}</Select></Field>
      {f.kind === 'good' && <>
        <Field label="Purchase cost (₹)"><Input value={f.cost} onChange={up('cost')} inputMode="decimal" /></Field>
        <Field label="Preferred vendor"><Select value={f.vendorId || ''} onChange={up('vendorId')}><option value="">None</option>{(vendors || []).map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</Select></Field>
        {!product && <Field label="Opening stock"><Input value={f.stock} onChange={up('stock')} inputMode="decimal" /></Field>}
        <Field label="Reorder when stock reaches"><Input value={f.reorderLevel} onChange={up('reorderLevel')} inputMode="decimal" /></Field>
        <Field label="Reorder quantity"><Input value={f.reorderQty} onChange={up('reorderQty')} inputMode="decimal" /></Field>
        <label className="flex items-center gap-3 text-sm font-semibold sm:col-span-2"><Toggle checked={f.tracksExpiry} onChange={v => set({ ...f, tracksExpiry: v })} />Track batch numbers and expiry dates</label>
      </>}
    </div>
  </Sheet>;
}
