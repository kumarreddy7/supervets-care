import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { unseal, seal } from './vault';
import { buildSeed, call, MemoryStore, snapshotFromLegacy, type LegacyExport, processOutbox, scanAutomations, messages as msgSvc, DENY, type Args, type MethodName, type Result, type Snapshot, type Role, type Message } from '@svc/core';

declare const __DEMO__: boolean;
export const DEMO = __DEMO__;
declare const __CLINIC__: boolean;
/** Clinic build: real records, sealed with a passphrase, opened in the browser. */
export const CLINIC = __CLINIC__;

export interface Me { id: string; name: string; role: Role }

/* ---------------- tiny event bus so every screen refreshes after a change ---------------- */
let version = 0; const subs = new Set<() => void>();
export const invalidate = () => { version++; subs.forEach(f => f()); };
const useVersion = () => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => version);

/* ---------------- demo transport: the real business logic, running in the browser ---------------- */
const KEY = 'supervets-care-demo-v3';
let demo: MemoryStore | null = null;
function demoStore() {
  if (demo) return demo;
  if (CLINIC) throw new ApiError('Locked', 401);
  let snap: Snapshot | null = null;
  try { const raw = localStorage.getItem(KEY); if (raw) snap = JSON.parse(raw); } catch { /* storage unavailable */ }
  if (!snap) snap = buildSeed();
  let t: any;
  demo = new MemoryStore(snap, s => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } }, 400); });
  return demo;
}
export function resetDemo() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } demo = null; invalidate(); }

let demoRole: Role = 'doctor';
export const demoUser = (): Me => {
  if (CLINIC) { const s = demoStore().list('staff')[0]; return { id: s.id, name: s.name, role: 'manager' }; }
  const s = demoStore().list('staff').find(x => x.role === demoRole)!; return { id: s.id, name: s.name, role: s.role };
};

/* ---------------- clinic build: unlock the sealed records ---------------- */
const CLINIC_KEY = 'supervets-clinic-v1';
export async function unlockClinic(pass: string): Promise<Me> {
  let saved: any = null; try { const raw = localStorage.getItem(CLINIC_KEY); if (raw) saved = JSON.parse(raw); } catch { /* storage unavailable */ }
  let snap: Snapshot, key: CryptoKey, box: any;
  if (saved) { box = saved; ({ value: snap, key } = await unseal<Snapshot>(saved, pass)); }
  else {
    const r = await fetch('./clinic.enc', { cache: 'no-store' }); if (!r.ok) throw new Error('Clinic records are not available');
    box = await r.json(); const o = await unseal<LegacyExport>(box, pass); key = o.key; snap = snapshotFromLegacy(o.value);
  }
  let t: any;
  const save = async (s: Snapshot) => { try { localStorage.setItem(CLINIC_KEY, JSON.stringify(await seal(s, key, box.salt, box.iter))); } catch { /* full or blocked */ } };
  demo = new MemoryStore(snap, s => { clearTimeout(t); t = setTimeout(() => save(s), 800); });
  if (!saved) await save(snap);
  invalidate(); return demoUser();
}
export function lockClinic() { demo = null; location.reload(); }
export function setDemoRole(r: Role) { demoRole = r; invalidate(); dispatchEvent(new Event('svc:role')); }

/** Demo WhatsApp: everything "sends", numbers ending 000 fail, receipts arrive a few seconds later. */
async function demoTick() {
  const s = demoStore();
  scanAutomations(s);
  const r = await processOutbox(s, async (m: Message) => m.toPhone.endsWith('000') ? { ok: false, error: 'Recipient phone number not on WhatsApp', retryable: false } : { ok: true, providerId: 'sim.' + m.id });
  for (const m of s.list('messages').filter(m => m.providerId?.startsWith('sim.') && (m.status === 'sent' || m.status === 'delivered'))) {
    const age = Date.now() - new Date(m.sentAt || m.scheduledAt).getTime();
    if (m.status === 'sent' && age > 4000) msgSvc.status(s, { providerId: m.providerId!, status: 'delivered' });
    else if (m.status === 'delivered' && age > 12000 && m.id.charCodeAt(m.id.length - 1) % 3) msgSvc.status(s, { providerId: m.providerId!, status: 'read' });
  }
  if (r.sent || r.failed) invalidate();
}
if (DEMO && !CLINIC) { setTimeout(demoTick, 1500); setInterval(demoTick, 5000); }

/* ---------------- public API ---------------- */
export class ApiError extends Error { status: number; constructor(m: string, s: number) { super(m); this.status = s; } }

export async function api<M extends MethodName>(method: M, args?: Args<M>): Promise<Awaited<Result<M>>> {
  if (DEMO) {
    if (DENY[demoRole]?.test(method)) throw new ApiError('Your role cannot do this', 403);
    // structuredClone keeps React from mutating the store by accident
    return structuredClone(call(demoStore(), method, (args ?? {}) as any)) as any;
  }
  const res = await fetch(`/api/rpc/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args ?? {}), credentials: 'same-origin' });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) { window.dispatchEvent(new Event('svc:signed-out')); }
  if (!res.ok) throw new ApiError(json.error || 'Something went wrong', res.status);
  return json.data;
}

/** Run a change, then refresh every open screen. */
export async function mutate<M extends MethodName>(method: M, args?: Args<M>) {
  const r = await api(method, args); invalidate();
  if (DEMO && /^(appointments\.save|billing\.(create|pay)|po\.send|reminders\.sendNow|messages\.)/.test(method)) setTimeout(demoTick, 600);
  return r;
}

export function useApi<M extends MethodName>(method: M, args?: Args<M>, opts: { skip?: boolean } = {}) {
  const v = useVersion(); const key = JSON.stringify(args ?? {});
  const [state, set] = useState<{ data?: Awaited<Result<M>>; error?: string; loading: boolean }>({ loading: true });
  const seq = useRef(0);
  const load = useCallback(() => {
    if (opts.skip) return; const n = ++seq.current;
    api(method, args).then(d => n === seq.current && set({ data: d, loading: false }), e => n === seq.current && set(s => ({ ...s, error: e.message, loading: false })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, key, opts.skip]);
  useEffect(() => { load(); }, [load, v]);
  return { ...state, reload: load };
}

/* ---------------- session (hosted mode) ---------------- */
export async function fetchMe(): Promise<Me | null> {
  if (CLINIC && !demo) return null;
  if (DEMO) return demoUser();
  const r = await fetch('/api/me', { credentials: 'same-origin' }); return r.ok ? r.json() : null;
}
export async function login(staffId: string, pin: string): Promise<Me> {
  const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ staffId, pin }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
}
export async function logout() { if (!DEMO) await fetch('/api/logout', { method: 'POST' }); location.href = '/'; }
export async function staffForLogin(): Promise<{ id: string; name: string; role: Role; color: string }[]> {
  const r = await fetch('/api/staff'); return r.json();
}
