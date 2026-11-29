import { useEffect, useState } from 'react';
import { Building2, MessageCircle, Users, Plus, KeyRound, ShieldCheck, Clock, Copy } from 'lucide-react';
import type { Me } from '../lib/api';
import { DEMO, mutate, useApi } from '../lib/api';
import { phone } from '../lib/format';
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, Loading, PageHeader, Segmented, Select, Sheet, Toggle, useAction, useToast } from '../ui/kit';

const ROLE = { doctor: 'Doctor', frontdesk: 'Front desk', manager: 'Practice manager' } as const;

export default function Settings({ me }: { me: Me }) {
  const { data, loading } = useApi('settings.get'); const [f, set] = useState<any>(null); const { busy, run } = useAction();
  useEffect(() => { if (data) set(structuredClone(data)); }, [data]);
  const can = me.role === 'manager';
  if (loading || !f) return <Loading />;
  const up = (k: string) => (e: any) => set({ ...f, [k]: e.target.value });
  const wa = (k: string, v: any) => set({ ...f, whatsapp: { ...f.whatsapp, [k]: v } });
  const save = () => run(() => mutate('settings.save', { ...f, quietStart: Number(f.quietStart), quietEnd: Number(f.quietEnd), defaultTaxRate: Number(f.defaultTaxRate), expiryWarnDays: Number(f.expiryWarnDays) }), 'Settings saved');
  const hook = `${location.origin}/api/whatsapp/webhook`;
  return <div className="max-w-4xl space-y-5">
    <PageHeader title="Settings" sub={can ? undefined : 'Only the practice manager can change these.'} actions={can && <Button loading={busy} onClick={save}>Save changes</Button>} />
    <Card><CardHeader title="Clinic" icon={<Building2 className="size-4" />} />
      <fieldset disabled={!can} className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Clinic name"><Input value={f.clinicName} onChange={up('clinicName')} /></Field>
        <Field label="Phone"><Input value={f.clinicPhone} onChange={up('clinicPhone')} /></Field>
        <Field label="Address" className="sm:col-span-2"><Input value={f.clinicAddress} onChange={up('clinicAddress')} /></Field>
        <Field label="Default GST %"><Select value={f.defaultTaxRate} onChange={up('defaultTaxRate')}>{[0, 5, 12, 18].map(t => <option key={t} value={t}>{t}%</option>)}</Select></Field>
        <Field label="Warn about expiry (days ahead)"><Input value={f.expiryWarnDays} onChange={up('expiryWarnDays')} inputMode="numeric" /></Field>
        <Field label="Invoice prefix"><Input value={f.invoicePrefix} onChange={up('invoicePrefix')} /></Field>
        <Field label="Purchase order prefix"><Input value={f.poPrefix} onChange={up('poPrefix')} /></Field>
      </fieldset>
    </Card>
    <Card id="whatsapp"><CardHeader title="WhatsApp Business" icon={<MessageCircle className="size-4" />} action={<Badge tone={f.whatsapp.mode === 'live' ? 'wa' : 'amber'} dot>{f.whatsapp.mode === 'live' ? 'Live' : 'Practice mode'}</Badge>} />
      <fieldset disabled={!can} className="space-y-4">
        <Field label="Sending mode"><Segmented value={f.whatsapp.mode} onChange={v => wa('mode', v)} options={[{ value: 'simulated', label: 'Practice (no real messages)' }, { value: 'live', label: 'Live' }]} /></Field>
        <div className="grid sm:grid-cols-2 gap-3.5">
          <Field label="Phone number ID" hint="From Meta Business Suite, WhatsApp, API setup"><Input value={f.whatsapp.phoneNumberId} onChange={e => wa('phoneNumberId', e.target.value)} placeholder="e.g. 1098765432101234" /></Field>
          <Field label="WhatsApp Business account ID"><Input value={f.whatsapp.businessAccountId} onChange={e => wa('businessAccountId', e.target.value)} /></Field>
          <Field label="Number clients see"><Input value={f.whatsapp.displayNumber} onChange={e => wa('displayNumber', e.target.value)} placeholder="+91 75065 62266" /></Field>
        </div>
        <div className="rounded-xl bg-canvas p-4 text-sm space-y-2">
          <div className="font-semibold flex items-center gap-2"><ShieldCheck className="size-4 text-brand-700" />Access token and webhook</div>
          <p className="text-muted">For safety the access token is never stored in the app. It is set on the server as <code className="font-mono text-ink">WA_ACCESS_TOKEN</code>, with <code className="font-mono text-ink">WA_VERIFY_TOKEN</code> and <code className="font-mono text-ink">WA_APP_SECRET</code>. Paste this callback URL into the Meta app's webhook settings and subscribe to <em>messages</em>:</p>
          <CopyLine text={hook} />
        </div>
        <div className="grid sm:grid-cols-2 gap-3.5">
          <Field label="Quiet hours start" hint="No messages after this hour"><Select value={f.quietStart} onChange={up('quietStart')}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}</Select></Field>
          <Field label="Quiet hours end" hint="Held messages go out from this hour"><Select value={f.quietEnd} onChange={up('quietEnd')}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}</Select></Field>
        </div>
      </fieldset>
    </Card>
    <Staff can={can} />
    {!DEMO && <PinCard />}
    <p className="text-xs text-muted flex items-center gap-1.5"><Clock className="size-3.5" />Times are shown in India Standard Time. The server takes a full backup every night at 1:30 am.</p>
  </div>;
}

function CopyLine({ text }: { text: string }) {
  const toast = useToast();
  return <div className="flex items-center gap-2 rounded-lg bg-white border border-line px-3 py-2"><code className="font-mono text-[12.5px] flex-1 truncate">{text}</code>
    <button type="button" onClick={() => { navigator.clipboard?.writeText(text); toast('Copied'); }} className="p-1 rounded text-muted hover:text-ink" aria-label="Copy"><Copy className="size-4" /></button></div>;
}

function Staff({ can }: { can: boolean }) {
  const { data } = useApi('staff.list'); const [edit, setEdit] = useState<any>(null);
  return <Card><CardHeader title="Team" sub="Each person signs in with their own 4-digit PIN" icon={<Users className="size-4" />} action={can && <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setEdit({ name: '', role: 'doctor', phone: '', color: '#1d4f3b', active: true })}>Add</Button>} />
    <ul className="divide-y divide-line/70">{(data || []).map(s => <li key={s.id} className="flex items-center gap-3 py-3">
      <Avatar name={s.name} color={s.color} size={38} />
      <div className="flex-1 min-w-0"><div className="text-sm font-semibold">{s.name}{!s.active && <span className="text-muted font-normal"> · inactive</span>}</div><div className="text-xs text-muted">{ROLE[s.role]}{s.phone ? ` · ${phone(s.phone)}` : ''}</div></div>
      {can && <Button size="sm" variant="ghost" onClick={() => setEdit(s)}>Edit</Button>}
    </li>)}</ul>
    {edit && <StaffForm s={edit} onClose={() => setEdit(null)} />}
  </Card>;
}

function StaffForm({ s, onClose }: { s: any; onClose: () => void }) {
  const [f, set] = useState(s); const { busy, run } = useAction();
  return <Sheet open onClose={onClose} title={s.id ? 'Edit team member' : 'Add team member'} sub={s.id ? undefined : 'New members sign in with the default PIN and should change it.'} footer={<Button loading={busy} onClick={() => run(async () => { if (!f.name) throw new Error('Enter a name'); await mutate('staff.save', f); onClose(); }, 'Saved')}>Save</Button>}>
    <div className="space-y-3.5">
      <Field label="Name"><Input value={f.name} onChange={e => set({ ...f, name: e.target.value })} /></Field>
      <Field label="Role"><Select value={f.role} onChange={e => set({ ...f, role: e.target.value })}>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="Mobile" hint="Used for staff alerts such as the low stock digest"><Input value={f.phone} onChange={e => set({ ...f, phone: e.target.value })} inputMode="tel" /></Field>
      <Field label="Calendar colour"><div className="flex gap-2">{['#1d4f3b', '#7a4fa3', '#a63d67', '#c4532c', '#2f6690', '#a8740f', '#3f7d4f'].map(c => <button key={c} type="button" onClick={() => set({ ...f, color: c })} className="size-8 rounded-full ring-offset-2" style={{ background: c, boxShadow: f.color === c ? `0 0 0 2px white, 0 0 0 4px ${c}` : undefined }} aria-label={c} />)}</div></Field>
      <label className="flex items-center gap-3 text-sm font-semibold"><Toggle checked={f.active} onChange={v => set({ ...f, active: v })} />Active</label>
    </div>
  </Sheet>;
}

function PinCard() {
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const { busy, run } = useAction();
  return <Card><CardHeader title="Your PIN" icon={<KeyRound className="size-4" />} />
    <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
      <Field label="Current PIN"><Input type="password" inputMode="numeric" maxLength={6} value={cur} onChange={e => setCur(e.target.value)} autoComplete="current-password" /></Field>
      <Field label="New PIN"><Input type="password" inputMode="numeric" maxLength={6} value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" /></Field>
      <Button loading={busy} onClick={() => run(async () => {
        if (!/^\d{4,6}$/.test(next)) throw new Error('Use 4 to 6 digits');
        const r = await fetch('/api/pin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current: cur, next }) });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not change PIN');
        setCur(''); setNext('');
      }, 'PIN changed')}>Change PIN</Button>
    </div>
  </Card>;
}
