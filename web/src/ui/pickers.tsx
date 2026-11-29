import { useEffect, useState } from 'react';
import { Search, Check, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { cx, phone } from '../lib/format';
import { Avatar, PetIcon, Input } from './kit';

export interface PickedPet { petId: string; clientId: string; petName: string; clientName: string; species?: string }

/** Search a client by name / phone / pet, then choose one of their pets. */
export function PetPicker({ value, onChange, onNewClient }: { value?: PickedPet; onChange: (p?: PickedPet) => void; onNewClient?: () => void }) {
  const [q, setQ] = useState(''); const [list, setList] = useState<any[]>([]);
  useEffect(() => { const t = setTimeout(() => api('clients.list', { q }).then(r => setList(r.slice(0, 8))), 150); return () => clearTimeout(t); }, [q]);
  if (value) return <div className="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/50 p-3">
    <PetIcon species={value.species} size={38} /><div className="flex-1 min-w-0"><div className="font-bold">{value.petName}</div><div className="text-xs text-muted">{value.clientName}</div></div>
    <button type="button" onClick={() => onChange(undefined)} className="text-sm font-semibold text-brand-700 px-2">Change</button></div>;
  return <div>
    <div className="relative"><Search className="size-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" /><Input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Owner name, pet or mobile number" className="pl-10" /></div>
    <div className="mt-2 rounded-xl border border-line divide-y divide-line/70 max-h-72 overflow-y-auto scroll-thin">
      {list.map(c => <div key={c.id} className="p-2.5">
        <div className="flex items-center gap-2.5 px-1"><Avatar name={c.firstName + ' ' + c.lastName} size={28} /><div className="text-sm font-semibold">{c.firstName} {c.lastName}</div><div className="text-xs text-muted ml-auto">{phone(c.phone)}</div></div>
        <div className="flex flex-wrap gap-1.5 mt-2 pl-9">
          {c.pets.map((p: any) => <button type="button" key={p.id} onClick={() => onChange({ petId: p.id, clientId: c.id, petName: p.name, clientName: `${c.firstName} ${c.lastName}`, species: p.species })}
            className="inline-flex items-center gap-1.5 h-8 pl-1 pr-3 rounded-full border border-line bg-white hover:border-brand-400 hover:bg-brand-50 text-[13px] font-semibold"><PetIcon species={p.species} size={24} />{p.name}</button>)}
        </div>
      </div>)}
      {!list.length && <p className="text-sm text-muted p-4 text-center">No clients found.</p>}
    </div>
    {onNewClient && <button type="button" onClick={onNewClient} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700"><Plus className="size-4" />New client and pet</button>}
  </div>;
}

/** Product / service search with stock hints. */
export function ProductSearch({ onPick, goodsOnly, placeholder = 'Add an item or service' }: { onPick: (p: any) => void; goodsOnly?: boolean; placeholder?: string }) {
  const [q, setQ] = useState(''); const [all, setAll] = useState<any[]>([]); const [open, setOpen] = useState(false);
  useEffect(() => { Promise.all([api('products.list', { filter: 'all' }), goodsOnly ? Promise.resolve([]) : api('products.list', { filter: 'services' })]).then(([g, s]) => setAll([...s, ...g])); }, [goodsOnly]);
  const list = all.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.sku.toLowerCase().includes(q.toLowerCase())).slice(0, 30);
  return <div className="relative">
    <Search className="size-4 text-muted absolute left-3.5 top-[22px] -translate-y-1/2" />
    <Input value={q} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={e => { setQ(e.target.value); setOpen(true); }} placeholder={placeholder} className="pl-10" />
    {open && <div className="absolute z-10 mt-1 w-full rounded-xl bg-white border border-line shadow-pop max-h-72 overflow-y-auto scroll-thin">
      {list.map(p => <button type="button" key={p.id} onMouseDown={e => e.preventDefault()} onClick={() => { onPick(p); setQ(''); setOpen(false); }} className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-canvas text-left">
        <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{p.name}</div><div className="text-xs text-muted">{p.category}{p.kind === 'good' && <> · <span className={cx(p.status !== 'ok' && 'text-coral-600 font-semibold')}>{p.stock} {p.unit} in stock</span></>}</div></div>
        <div className="text-sm font-semibold tabular">₹{p.price.toLocaleString('en-IN')}</div>
      </button>)}
      {!list.length && <p className="text-sm text-muted p-4">Nothing matches.</p>}
    </div>}
  </div>;
}

export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3 text-left w-full">
    <span className={cx('grid place-items-center size-5 rounded-md border-2 transition shrink-0', checked ? 'bg-brand-600 border-brand-600 text-white' : 'border-gray-300 bg-white')}>{checked && <Check className="size-3.5" strokeWidth={3} />}</span>{children}</button>;
}
