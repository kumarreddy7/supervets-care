import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Check, Send, Syringe, Stethoscope, Phone, X } from 'lucide-react';
import { mutate, useApi } from '../lib/api';
import { cx, dueLabel, todayYmd, relative } from '../lib/format';
import { Badge, Button, Card, Empty, Loading, MSG, PageHeader, PetIcon, Segmented, StatusBadge, useAction } from '../ui/kit';
import { CheckRow } from '../ui/pickers';

export default function Reminders() {
  const [range, setRange] = useState<'7' | '30' | '90'>('30'); const [kind, setKind] = useState<'all' | 'vaccine' | 'followup'>('all');
  const { data, loading } = useApi('reminders.list', { days: Number(range) }); const [sel, setSel] = useState<Set<string>>(new Set()); const { busy, run } = useAction();
  const today = todayYmd();
  const list = (data || []).filter(r => kind === 'all' || (kind === 'vaccine' ? r.kind === 'vaccine' : r.kind !== 'vaccine'));
  const groups = useMemo(() => {
    const g: { key: string; title: string; tone: string; items: typeof list }[] = [
      { key: 'over', title: 'Overdue', tone: 'text-coral-600', items: [] }, { key: 'today', title: 'Due today', tone: 'text-brand-700', items: [] },
      { key: 'week', title: 'This week', tone: 'text-ink', items: [] }, { key: 'later', title: 'Later', tone: 'text-muted', items: [] }];
    const wk = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    list.forEach(r => g[r.dueDate < today ? 0 : r.dueDate === today ? 1 : r.dueDate <= wk ? 2 : 3].items.push(r));
    return g.filter(x => x.items.length);
  }, [list, today]);
  const toggle = (id: string, v: boolean) => setSel(s => { const n = new Set(s); v ? n.add(id) : n.delete(id); return n; });
  const sendable = list.filter(r => sel.has(r.id) && r.optIn);
  return <div className="pb-20">
    <PageHeader title="Reminders" sub="Vaccines and follow-ups. Automatic WhatsApp reminders go out on schedule; send one now if you need to." />
    <div className="flex flex-col sm:flex-row gap-2 mb-4">
      <Segmented value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'vaccine', label: 'Vaccines' }, { value: 'followup', label: 'Follow-ups' }]} />
      <Segmented value={range} onChange={setRange} options={[{ value: '7', label: 'Next 7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />
    </div>
    {loading ? <Loading /> : !groups.length ? <Card><Empty icon={<BellRing className="size-6" />} title="Nothing due" sub="No pending reminders in this range." /></Card> :
      <div className="space-y-5">{groups.map(g => <section key={g.key}>
        <div className="flex items-center justify-between mb-2 px-1"><h2 className={cx('text-sm font-bold', g.tone)}>{g.title} <span className="text-muted font-semibold">· {g.items.length}</span></h2>
          <button className="text-xs font-semibold text-brand-700" onClick={() => setSel(s => { const n = new Set(s); const all = g.items.every(r => n.has(r.id)); g.items.forEach(r => all ? n.delete(r.id) : n.add(r.id)); return n; })}>Select all</button></div>
        <Card pad={false}><ul className="divide-y divide-line/70">{g.items.map(r => <li key={r.id} className={cx('flex items-center gap-3 px-3 sm:px-5 py-3', sel.has(r.id) && 'bg-brand-50/50')}>
          <div className="w-6"><CheckRow checked={sel.has(r.id)} onChange={v => toggle(r.id, v)}>{null}</CheckRow></div>
          <PetIcon species={r.species} size={36} />
          <Link to={`/pets/${r.petId}`} className="flex-1 min-w-0">
            <div className="text-sm font-semibold truncate flex items-center gap-1.5">{r.kind === 'vaccine' ? <Syringe className="size-3.5 text-violet-600 shrink-0" /> : <Stethoscope className="size-3.5 text-sky-600 shrink-0" />}{r.petName} · {r.title}</div>
            <div className="text-xs text-muted truncate">{r.clientName}{!r.optIn && <span className="text-amber-700"> · no WhatsApp consent</span>}{r.lastMessage && <> · last message {relative(r.lastMessage.at)}</>}</div>
          </Link>
          <div className="hidden sm:block">{r.lastMessage && <StatusBadge map={MSG} s={r.lastMessage.status} />}</div>
          <span className={cx('text-xs font-semibold w-20 text-right', r.dueDate < today ? 'text-coral-600' : 'text-muted')}>{dueLabel(r.dueDate, today)}</span>
          <div className="flex">
            <a href={`tel:${r.phone}`} className="p-2 rounded-lg text-muted hover:bg-canvas hidden sm:block" aria-label="Call"><Phone className="size-4" /></a>
            <button onClick={() => run(() => mutate('reminders.setStatus', { id: r.id, status: 'done' }), 'Marked as done')} className="p-2 rounded-lg text-muted hover:bg-emerald-50 hover:text-emerald-700" aria-label="Mark done"><Check className="size-4" /></button>
            <button onClick={() => run(() => mutate('reminders.setStatus', { id: r.id, status: 'cancelled' }), 'Reminder dismissed')} className="p-2 rounded-lg text-muted hover:bg-coral-50 hover:text-coral-600 hidden sm:block" aria-label="Dismiss"><X className="size-4" /></button>
          </div>
        </li>)}</ul></Card>
      </section>)}</div>}
    {sel.size > 0 && <div className="fixed z-30 left-1/2 -translate-x-1/2 bottom-[84px] md:bottom-6 w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-ink text-white shadow-pop px-4 py-3 flex items-center gap-3 animate-[sheet-up_.2s_ease-out]">
      <span className="text-sm font-semibold flex-1">{sel.size} selected{sendable.length < sel.size && <span className="text-white/60 font-normal"> · {sel.size - sendable.length} without consent</span>}</span>
      <button className="text-sm text-white/70 hover:text-white" onClick={() => setSel(new Set())}>Clear</button>
      <Button size="sm" variant="wa" loading={busy} disabled={!sendable.length} icon={<Send className="size-4" />} onClick={() => run(async () => { const r: any = await mutate('reminders.sendNow', { ids: sendable.map(x => x.id) }); setSel(new Set()); return r; }, `WhatsApp reminder queued for ${sendable.length}`)}>Send now</Button>
    </div>}
    <p className="text-xs text-muted mt-5 flex items-center gap-1.5"><Badge tone="wa">Auto</Badge>Vaccine reminders go out 7 days before, on the day, and 7 days after if still not given.</p>
  </div>;
}
