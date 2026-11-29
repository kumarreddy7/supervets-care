import type { Store } from './store';
import type {
  Appointment, ApptStatus, Automation, Client, Invoice, InvoiceLine, Message, MoveReason, Notification, Pet,
  PayMethod, Product, PurchaseOrder, Reminder, Staff, Vaccination, Vendor, Visit, MessageTemplate, Settings, ID,
} from './types';
import { addDays, addHours, atLocal, daysBetween, localHour, money, normalizePhone, nowIso, render, round2, uid, ymd } from './util';

/* ------------------------------------------------------------------ helpers */
const fmtDate = (d: string | Date, tz = 'Asia/Kolkata') =>
  new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d));
const fmtTime = (d: string | Date, tz = 'Asia/Kolkata') =>
  new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(d)).toLowerCase();

export const fullName = (c?: Pick<Client, 'firstName' | 'lastName'>) => (c ? `${c.firstName} ${c.lastName}`.trim() : '');
const like = (s: string | undefined, q: string) => (s || '').toLowerCase().includes(q.toLowerCase());
const ins = <T extends { id: string; createdAt: string }>(row: Omit<T, 'id' | 'createdAt'> & Partial<Pick<T, 'id' | 'createdAt'>>, p = '') =>
  ({ ...row, id: row.id || uid(p), createdAt: row.createdAt || nowIso() }) as T;

function notify(s: Store, n: Omit<Notification, 'id' | 'createdAt' | 'read'>) {
  s.insert('notifications', ins<Notification>({ ...n, read: false }, 'n_'));
}
function nextNumber(s: Store, table: 'invoices' | 'pos', prefix: string) {
  const nums = s.list(table).map((r: any) => Number(String(r.number).replace(/\D/g, '')) || 0);
  return prefix + String((nums.length ? Math.max(...nums) : 1000) + 1);
}

/* ------------------------------------------------------------------ settings & staff */
export const settings = {
  get: (s: Store) => s.getSettings(),
  save: (s: Store, patch: Partial<Settings>) => { const cur = s.getSettings(); const next = { ...cur, ...patch, whatsapp: { ...cur.whatsapp, ...(patch.whatsapp || {}) } }; s.setSettings(next); return next; },
};
export const staff = {
  list: (s: Store) => s.list('staff').map(({ pinHash, ...x }) => x),
  save: (s: Store, d: Partial<Staff> & { name: string }) => d.id ? s.update('staff', d.id, d) : s.insert('staff', ins<Staff>({ role: 'doctor', phone: '', color: '#0f766e', active: true, ...d } as any, 's_')),
};

/* ------------------------------------------------------------------ clients & pets */
export const clients = {
  list(s: Store, { q = '', filter = 'all' }: { q?: string; filter?: 'all' | 'optin' | 'no-optin' | 'dues' } = {}) {
    const dues = balances(s);
    return s.list('clients')
      .filter(c => !q || like(fullName(c), q) || like(c.phone, q.replace(/\s/g, '')) || like(c.email, q) ||
        s.list('pets').some(p => p.clientId === c.id && like(p.name, q)))
      .filter(c => filter === 'all' || (filter === 'optin' ? c.whatsappOptIn : filter === 'no-optin' ? !c.whatsappOptIn : (dues[c.id] || 0) > 0))
      .map(c => ({ ...c, pets: s.list('pets').filter(p => p.clientId === c.id), balance: dues[c.id] || 0,
        lastVisit: s.list('visits').filter(v => v.clientId === c.id).map(v => v.date).sort().pop() }))
      .sort((a, b) => (b.lastVisit || b.createdAt).localeCompare(a.lastVisit || a.createdAt));
  },
  get(s: Store, { id }: { id: ID }) {
    const c = s.get('clients', id); if (!c) throw new Error('Client not found');
    return {
      client: c,
      pets: s.list('pets').filter(p => p.clientId === id),
      invoices: s.list('invoices').filter(i => i.clientId === id).sort((a, b) => b.date.localeCompare(a.date)),
      appointments: s.list('appointments').filter(a => a.clientId === id).sort((a, b) => b.start.localeCompare(a.start)),
      messages: s.list('messages').filter(m => m.clientId === id).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)),
      balance: balances(s)[id] || 0,
    };
  },
  save(s: Store, d: Partial<Client> & { firstName: string; phone: string }) {
    const phone = normalizePhone(d.phone);
    if (!phone || phone.length < 12) throw new Error('Enter a valid 10-digit mobile number');
    const dup = s.list('clients').find(c => c.phone === phone && c.id !== d.id);
    if (dup) throw new Error(`This number already belongs to ${fullName(dup)}`);
    if (d.id) {
      const prev = s.get('clients', d.id)!;
      const optInAt = d.whatsappOptIn && !prev.whatsappOptIn ? nowIso() : prev.optInAt;
      return s.update('clients', d.id, { ...d, phone, optInAt });
    }
    return s.insert('clients', ins<Client>({ lastName: '', tags: [], whatsappOptIn: true, ...d, phone, optInAt: d.whatsappOptIn === false ? undefined : nowIso() } as any, 'c_'));
  },
};

export const pets = {
  get(s: Store, { id }: { id: ID }) {
    const pet = s.get('pets', id); if (!pet) throw new Error('Pet not found');
    return {
      pet, client: s.get('clients', pet.clientId)!,
      visits: s.list('visits').filter(v => v.petId === id).sort((a, b) => b.date.localeCompare(a.date)),
      vaccinations: s.list('vaccinations').filter(v => v.petId === id).sort((a, b) => b.givenOn.localeCompare(a.givenOn)),
      reminders: s.list('reminders').filter(r => r.petId === id).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      appointments: s.list('appointments').filter(a => a.petId === id).sort((a, b) => b.start.localeCompare(a.start)),
      invoices: s.list('invoices').filter(i => i.petId === id).sort((a, b) => b.date.localeCompare(a.date)),
    };
  },
  save(s: Store, d: Partial<Pet> & { clientId: ID; name: string }) {
    if (d.id) return s.update('pets', d.id, d);
    return s.insert('pets', ins<Pet>({ species: 'Dog', sex: 'Male', neutered: false, status: 'active', ...d } as any, 'p_'));
  },
};

/* ------------------------------------------------------------------ appointments */
export const appointments = {
  list(s: Store, { from, to, staffId }: { from: string; to: string; staffId?: ID }) {
    return s.list('appointments')
      .filter(a => a.start >= from && a.start < to && (!staffId || a.staffId === staffId))
      .sort((a, b) => a.start.localeCompare(b.start))
      .map(a => decorateAppt(s, a));
  },
  save(s: Store, d: Partial<Appointment> & { petId: ID; staffId: ID; start: string }) {
    const pet = s.get('pets', d.petId); if (!pet) throw new Error('Choose a pet');
    const dur = d.durationMin || 20;
    const clash = s.list('appointments').find(a => a.id !== d.id && a.staffId === d.staffId && !['cancelled', 'no_show'].includes(a.status) &&
      new Date(a.start).getTime() < new Date(d.start).getTime() + dur * 60000 &&
      new Date(d.start).getTime() < new Date(a.start).getTime() + a.durationMin * 60000);
    if (clash) throw new Error(`The doctor already has an appointment at ${fmtTime(clash.start)}`);
    if (d.id) return s.update('appointments', d.id, { ...d, clientId: pet.clientId });
    const appt = s.insert('appointments', ins<Appointment>({ type: 'Consultation', status: 'booked', durationMin: dur, ...d, clientId: pet.clientId } as any, 'a_'));
    if (new Date(appt.start).getTime() > Date.now()) queueEvent(s, 'appointment_booked', { type: 'appointment', id: appt.id });
    return appt;
  },
  setStatus(s: Store, { id, status }: { id: ID; status: ApptStatus }) {
    const patch: Partial<Appointment> = { status };
    if (status === 'checked_in') patch.checkedInAt = nowIso();
    if (status === 'cancelled' || status === 'no_show') cancelQueued(s, 'appointment', id);
    return s.update('appointments', id, patch);
  },
};
function decorateAppt(s: Store, a: Appointment) {
  const pet = s.get('pets', a.petId); const client = s.get('clients', a.clientId); const doc = s.get('staff', a.staffId);
  return { ...a, petName: pet?.name || '', species: pet?.species, clientName: fullName(client), clientPhone: client?.phone, doctor: doc?.name || '', color: doc?.color };
}

/* ------------------------------------------------------------------ visits, vaccines, reminders */
export const visits = {
  save(s: Store, d: Partial<Visit> & { petId: ID; staffId: ID; complaint: string }) {
    const pet = s.get('pets', d.petId)!;
    return s.tx(() => {
      const v = d.id ? s.update('visits', d.id, d) : s.insert('visits', ins<Visit>({ date: nowIso(), vitals: {}, ...d, clientId: pet.clientId } as any, 'v_'));
      if (v.vitals?.weightKg) s.update('pets', pet.id, { weightKg: v.vitals.weightKg });
      if (v.followUpDate && !s.list('reminders').some(r => r.sourceId === v.id && r.kind === 'followup'))
        s.insert('reminders', ins<Reminder>({ petId: pet.id, clientId: pet.clientId, kind: 'followup', title: `Follow-up: ${v.complaint}`, dueDate: v.followUpDate, status: 'pending', sourceId: v.id }, 'r_'));
      if (v.appointmentId) { const ap = s.get('appointments', v.appointmentId); if (ap && ap.status !== 'completed') s.update('appointments', ap.id, { status: 'completed' }); }
      return v;
    });
  },
};

export const vaccinations = {
  add(s: Store, d: { petId: ID; vaccine: string; givenOn?: string; intervalDays?: number; batch?: string; staffId?: ID }) {
    const pet = s.get('pets', d.petId)!; const givenOn = d.givenOn || ymd();
    const nextDue = d.intervalDays ? ymd(addDays(givenOn, d.intervalDays)) : undefined;
    return s.tx(() => {
      s.list('reminders').filter(r => r.petId === pet.id && r.kind === 'vaccine' && r.status === 'pending' && r.title.includes(d.vaccine))
        .forEach(r => { s.update('reminders', r.id, { status: 'done' }); cancelQueued(s, 'reminder', r.id); });
      const v = s.insert('vaccinations', ins<Vaccination>({ ...d, givenOn, nextDue, clientId: pet.clientId }, 'vx_'));
      if (nextDue) s.insert('reminders', ins<Reminder>({ petId: pet.id, clientId: pet.clientId, kind: 'vaccine', title: d.vaccine, dueDate: nextDue, status: 'pending', sourceId: v.id }, 'r_'));
      return v;
    });
  },
};

export const reminders = {
  list(s: Store, { days = 30, status = 'pending' }: { days?: number; status?: Reminder['status'] | 'all' } = {}) {
    const until = ymd(addDays(new Date(), days));
    return s.list('reminders')
      .filter(r => (status === 'all' || r.status === status) && r.dueDate <= until)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map(r => {
        const pet = s.get('pets', r.petId); const c = s.get('clients', r.clientId);
        const last = s.list('messages').filter(m => m.related?.id === r.id).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0];
        return { ...r, petName: pet?.name, species: pet?.species, clientName: fullName(c), phone: c?.phone, optIn: c?.whatsappOptIn, lastMessage: last ? { status: last.status, at: last.sentAt || last.scheduledAt } : undefined };
      });
  },
  setStatus: (s: Store, { id, status }: { id: ID; status: Reminder['status'] }) => { if (status !== 'pending') cancelQueued(s, 'reminder', id); return s.update('reminders', id, { status }); },
  save: (s: Store, d: Partial<Reminder> & { petId: ID; title: string; dueDate: string }) => {
    const pet = s.get('pets', d.petId)!;
    return d.id ? s.update('reminders', d.id, d) : s.insert('reminders', ins<Reminder>({ kind: 'custom', status: 'pending', ...d, clientId: pet.clientId } as any, 'r_'));
  },
  sendNow(s: Store, { ids }: { ids: ID[] }) {
    let queued = 0;
    for (const id of ids) {
      const r = s.get('reminders', id); if (!r) continue;
      const key = r.kind === 'vaccine' ? (r.dueDate < ymd() ? 'vaccine_overdue' : 'vaccine_due') : 'visit_followup';
      if (queueMessage(s, { templateKey: key, related: { type: 'reminder', id }, dedupeKey: `manual:${id}:${Date.now()}`, when: new Date() })) queued++;
    }
    return { queued };
  },
};

/* ------------------------------------------------------------------ products & stock */
export function stockStatus(p: Product): 'ok' | 'low' | 'out' {
  if (p.kind === 'service') return 'ok';
  if (p.stock <= 0) return 'out';
  return p.stock <= p.reorderLevel ? 'low' : 'ok';
}
export const products = {
  list(s: Store, { q = '', filter = 'all', category = '' }: { q?: string; filter?: 'all' | 'low' | 'out' | 'expiring' | 'services'; category?: string } = {}) {
    const warn = ymd(addDays(new Date(), s.getSettings().expiryWarnDays));
    const batches = s.list('batches');
    return s.list('products')
      .filter(p => p.active && (!q || like(p.name, q) || like(p.sku, q)) && (!category || p.category === category))
      .map(p => {
        const bs = batches.filter(b => b.productId === p.id && b.qty > 0);
        const nextExpiry = bs.map(b => b.expiry).filter(Boolean).sort()[0];
        const vendor = p.vendorId ? s.get('vendors', p.vendorId)?.name : undefined;
        return { ...p, status: stockStatus(p), nextExpiry, expiringSoon: !!nextExpiry && nextExpiry <= warn, vendor, value: round2(p.stock * p.cost) };
      })
      .filter(p => filter === 'all' ? p.kind === 'good' : filter === 'services' ? p.kind === 'service' : filter === 'expiring' ? p.expiringSoon : p.kind === 'good' && p.status === filter)
      .sort((a, b) => a.name.localeCompare(b.name));
  },
  get(s: Store, { id }: { id: ID }) {
    const p = s.get('products', id)!;
    return { product: { ...p, status: stockStatus(p) }, batches: s.list('batches').filter(b => b.productId === id).sort((a, b) => (a.expiry || '9').localeCompare(b.expiry || '9')),
      moves: s.list('moves').filter(m => m.productId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50),
      vendor: p.vendorId ? s.get('vendors', p.vendorId) : undefined };
  },
  save(s: Store, d: Partial<Product> & { name: string }) {
    if (d.id) { const { stock, ...rest } = d; return s.update('products', d.id, rest); }
    const p = s.insert('products', ins<Product>({ sku: 'SKU' + Math.floor(Math.random() * 90000 + 10000), category: 'General', unit: 'pc', kind: 'good', price: 0, cost: 0, taxRate: s.getSettings().defaultTaxRate, reorderLevel: 0, reorderQty: 0, tracksExpiry: false, active: true, ...d, stock: 0 } as any, 'pr_'));
    if (d.stock) stock.adjust(s, { productId: p.id, qty: d.stock, reason: 'opening' });
    return p;
  },
  categories: (s: Store) => [...new Set(s.list('products').map(p => p.category))].sort(),
};

export const stock = {
  adjust(s: Store, { productId, qty, reason, note, batchNo, expiry, ref }: { productId: ID; qty: number; reason: MoveReason; note?: string; batchNo?: string; expiry?: string; ref?: string }) {
    return s.tx(() => {
      const p = s.get('products', productId)!;
      if (p.kind === 'service' || !qty) return p;
      if (qty > 0) {
        if (batchNo || expiry) {
          const b = s.list('batches').find(b => b.productId === productId && b.batchNo === (batchNo || '-') && b.expiry === expiry);
          if (b) s.update('batches', b.id, { qty: b.qty + qty });
          else s.insert('batches', ins({ productId, batchNo: batchNo || '-', expiry, qty } as any, 'b_'));
        }
      } else {
        // take from earliest-expiring batches first (FEFO)
        let left = -qty;
        for (const b of s.list('batches').filter(b => b.productId === productId && b.qty > 0).sort((a, b) => (a.expiry || '9').localeCompare(b.expiry || '9'))) {
          if (left <= 0) break; const take = Math.min(b.qty, left); s.update('batches', b.id, { qty: b.qty - take }); left -= take;
        }
      }
      s.insert('moves', ins({ productId, qty, reason, note, ref } as any, 'm_'));
      const before = stockStatus(p);
      const upd = s.update('products', productId, { stock: round2(p.stock + qty) });
      const after = stockStatus(upd);
      if (after !== 'ok' && before === 'ok') notify(s, { kind: 'stock', title: `${p.name} is ${after === 'out' ? 'out of stock' : 'running low'}`, body: `${upd.stock} ${p.unit} left, reorder level ${p.reorderLevel}.`, link: `/inventory/${p.id}` });
      return upd;
    });
  },
  count(s: Store, { productId, counted, note }: { productId: ID; counted: number; note?: string }) {
    const p = s.get('products', productId)!;
    return stock.adjust(s, { productId, qty: round2(counted - p.stock), reason: 'adjustment', note: note || 'Stock count' });
  },
  writeOffBatch(s: Store, { batchId }: { batchId: ID }) {
    const b = s.get('batches', batchId)!;
    if (b.qty <= 0) return b;
    return s.tx(() => {
      const p = s.get('products', b.productId)!;
      s.update('batches', b.id, { qty: 0 });
      s.insert('moves', ins({ productId: p.id, qty: -b.qty, reason: 'expired', note: `Batch ${b.batchNo} written off` } as any, 'm_'));
      return s.update('products', p.id, { stock: round2(p.stock - b.qty) });
    });
  },
  expiring(s: Store) {
    const warn = ymd(addDays(new Date(), s.getSettings().expiryWarnDays));
    return s.list('batches').filter(b => b.qty > 0 && b.expiry && b.expiry <= warn)
      .sort((a, b) => a.expiry!.localeCompare(b.expiry!))
      .map(b => { const p = s.get('products', b.productId)!; return { ...b, productName: p.name, unit: p.unit, value: round2(b.qty * p.cost), expired: b.expiry! < ymd() }; });
  },
  moves(s: Store, { days = 30 }: { days?: number } = {}) {
    const since = addDays(new Date(), -days).toISOString();
    return s.list('moves').filter(m => m.createdAt >= since).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 300)
      .map(m => ({ ...m, productName: s.get('products', m.productId)?.name || '' }));
  },
};

/* ------------------------------------------------------------------ vendors & purchase orders */
export const vendors = {
  list(s: Store, { q = '' }: { q?: string } = {}) {
    const today = ymd();
    return s.list('vendors').filter(v => !q || like(v.name, q) || like(v.contactPerson, q) || like(v.phone, q)).map(v => {
      const pos = s.list('pos').filter(p => p.vendorId === v.id && p.status !== 'cancelled');
      const outstanding = round2(pos.filter(p => p.status === 'received' || p.status === 'partial').reduce((a, p) => a + (p.total - p.paid), 0));
      const overdue = round2(pos.filter(p => (p.status === 'received' || p.status === 'partial') && p.dueDate && p.dueDate < today).reduce((a, p) => a + (p.total - p.paid), 0));
      return { ...v, openPOs: pos.filter(p => p.status === 'sent' || p.status === 'partial' || p.status === 'draft').length, outstanding, overdue,
        products: s.list('products').filter(p => p.vendorId === v.id).length,
        spend90: round2(pos.filter(p => p.orderDate >= ymd(addDays(new Date(), -90))).reduce((a, p) => a + p.total, 0)) };
    }).sort((a, b) => a.name.localeCompare(b.name));
  },
  get(s: Store, { id }: { id: ID }) {
    const v = vendors.list(s).find(x => x.id === id); if (!v) throw new Error('Vendor not found');
    return { vendor: v, pos: s.list('pos').filter(p => p.vendorId === id).sort((a, b) => b.orderDate.localeCompare(a.orderDate)),
      products: products.list(s).filter(p => p.vendorId === id) };
  },
  save(s: Store, d: Partial<Vendor> & { name: string; phone: string }) {
    const phone = normalizePhone(d.phone);
    if (d.id) return s.update('vendors', d.id, { ...d, phone });
    return s.insert('vendors', ins<Vendor>({ paymentTermsDays: 30, leadTimeDays: 3, rating: 4, active: true, categories: [], ...d, phone } as any, 've_'));
  },
};

export const purchasing = {
  suggestions(s: Store) {
    const open = new Map<string, number>();
    s.list('pos').filter(p => p.status === 'draft' || p.status === 'sent' || p.status === 'partial')
      .forEach(p => p.lines.forEach(l => open.set(l.productId, (open.get(l.productId) || 0) + l.qty - l.receivedQty)));
    const items = s.list('products').filter(p => p.active && p.kind === 'good' && p.reorderLevel > 0 && p.stock + (open.get(p.id) || 0) <= p.reorderLevel)
      .map(p => ({ productId: p.id, name: p.name, unit: p.unit, stock: p.stock, reorderLevel: p.reorderLevel, onOrder: open.get(p.id) || 0,
        qty: Math.max(p.reorderQty, p.reorderLevel * 2 - p.stock), unitCost: p.cost, vendorId: p.vendorId || '' }));
    const groups = new Map<string, typeof items>();
    items.forEach(i => groups.set(i.vendorId, [...(groups.get(i.vendorId) || []), i]));
    return [...groups.entries()].map(([vendorId, its]) => ({ vendorId, vendorName: s.get('vendors', vendorId)?.name || 'No preferred vendor', items: its, total: round2(its.reduce((a, i) => a + i.qty * i.unitCost, 0)) }));
  },
  list(s: Store, { status = 'all' }: { status?: string } = {}) {
    return s.list('pos').filter(p => status === 'all' || p.status === status).sort((a, b) => b.orderDate.localeCompare(a.orderDate) || b.number.localeCompare(a.number))
      .map(p => ({ ...p, vendorName: s.get('vendors', p.vendorId)?.name || '', itemCount: p.lines.length }));
  },
  get(s: Store, { id }: { id: ID }) {
    const po = s.get('pos', id)!; const vendor = s.get('vendors', po.vendorId)!;
    return { po, vendor, lines: po.lines.map(l => ({ ...l, name: s.get('products', l.productId)?.name || '', unit: s.get('products', l.productId)?.unit || '', tracksExpiry: !!s.get('products', l.productId)?.tracksExpiry })) };
  },
  save(s: Store, d: Partial<PurchaseOrder> & { vendorId: ID; lines: PurchaseOrder['lines'] }) {
    const v = s.get('vendors', d.vendorId)!;
    const lines = d.lines.filter(l => l.qty > 0).map(l => ({ ...l, receivedQty: l.receivedQty || 0 }));
    if (!lines.length) throw new Error('Add at least one item');
    const total = round2(lines.reduce((a, l) => a + l.qty * l.unitCost, 0));
    if (d.id) return s.update('pos', d.id, { ...d, lines, total });
    const orderDate = d.orderDate || ymd();
    return s.insert('pos', ins<PurchaseOrder>({ number: nextNumber(s, 'pos', s.getSettings().poPrefix), status: 'draft', paid: 0, ...d, lines, total, orderDate,
      expectedDate: d.expectedDate || ymd(addDays(orderDate, v.leadTimeDays)) } as any, 'po_'));
  },
  fromSuggestion(s: Store, { vendorId }: { vendorId: ID }) {
    const g = purchasing.suggestions(s).find(x => x.vendorId === vendorId);
    if (!g || !vendorId) throw new Error('Pick a vendor for these items first');
    return purchasing.save(s, { vendorId, lines: g.items.map(i => ({ productId: i.productId, qty: i.qty, unitCost: i.unitCost, receivedQty: 0 })) });
  },
  send(s: Store, { id }: { id: ID }) {
    const po = s.update('pos', id, { status: 'sent' });
    queueEvent(s, 'purchase_order', { type: 'po', id });
    return po;
  },
  receive(s: Store, { id, lines }: { id: ID; lines: { productId: ID; qty: number; batchNo?: string; expiry?: string; unitCost?: number }[] }) {
    return s.tx(() => {
      const po = s.get('pos', id)!; const v = s.get('vendors', po.vendorId)!;
      const newLines = po.lines.map(l => {
        const r = lines.find(x => x.productId === l.productId);
        if (!r || !r.qty) return l;
        stock.adjust(s, { productId: l.productId, qty: r.qty, reason: 'purchase', ref: po.number, batchNo: r.batchNo, expiry: r.expiry });
        if (r.unitCost && r.unitCost !== l.unitCost) s.update('products', l.productId, { cost: r.unitCost });
        return { ...l, receivedQty: l.receivedQty + r.qty, unitCost: r.unitCost || l.unitCost };
      });
      const done = newLines.every(l => l.receivedQty >= l.qty);
      const total = round2(newLines.reduce((a, l) => a + l.qty * l.unitCost, 0));
      return s.update('pos', id, { lines: newLines, total, status: done ? 'received' : 'partial', receivedAt: nowIso(), dueDate: ymd(addDays(new Date(), v.paymentTermsDays)) });
    });
  },
  pay(s: Store, { id, amount }: { id: ID; amount: number }) { const po = s.get('pos', id)!; return s.update('pos', id, { paid: round2(Math.min(po.total, po.paid + amount)) }); },
  cancel(s: Store, { id }: { id: ID }) { cancelQueued(s, 'po', id); return s.update('pos', id, { status: 'cancelled' }); },
};

/* ------------------------------------------------------------------ billing */
function balances(s: Store) {
  const m: Record<string, number> = {};
  s.list('invoices').filter(i => i.status !== 'void').forEach(i => { m[i.clientId] = round2((m[i.clientId] || 0) + i.total - i.paid); });
  return m;
}
function totals(lines: InvoiceLine[], discount = 0) {
  const subtotal = round2(lines.reduce((a, l) => a + l.qty * l.price, 0));
  const tax = round2(lines.reduce((a, l) => a + l.qty * l.price * (l.taxRate / 100), 0));
  return { subtotal, tax, discount: round2(discount), total: round2(subtotal + tax - discount) };
}
export const billing = {
  list(s: Store, { status = 'all', q = '' }: { status?: string; q?: string } = {}) {
    return s.list('invoices').filter(i => (status === 'all' || i.status === status)).map(i => {
      const c = s.get('clients', i.clientId); const p = i.petId ? s.get('pets', i.petId) : undefined;
      return { ...i, clientName: fullName(c), petName: p?.name, phone: c?.phone, balance: round2(i.total - i.paid) };
    }).filter(i => !q || like(i.clientName, q) || like(i.number, q) || like(i.petName, q)).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  },
  get(s: Store, { id }: { id: ID }) {
    const inv = s.get('invoices', id)!;
    return { invoice: inv, client: s.get('clients', inv.clientId)!, pet: inv.petId ? s.get('pets', inv.petId) : undefined, payments: s.list('payments').filter(p => p.invoiceId === id) };
  },
  create(s: Store, d: { clientId: ID; petId?: ID; visitId?: ID; lines: InvoiceLine[]; discount?: number; payNow?: { amount: number; method: PayMethod } }) {
    const lines = d.lines.filter(l => l.qty > 0 && l.description);
    if (!lines.length) throw new Error('Add at least one item');
    return s.tx(() => {
      const t = totals(lines, d.discount);
      const inv = s.insert('invoices', ins<Invoice>({ number: nextNumber(s, 'invoices', s.getSettings().invoicePrefix), clientId: d.clientId, petId: d.petId, visitId: d.visitId, date: nowIso(), lines, ...t, paid: 0, status: 'unpaid' }, 'i_'));
      for (const l of lines) if (l.productId) stock.adjust(s, { productId: l.productId, qty: -l.qty, reason: 'sale', ref: inv.number });
      if (d.visitId) s.update('visits', d.visitId, { invoiceId: inv.id });
      if (d.payNow?.amount) billing.pay(s, { invoiceId: inv.id, amount: d.payNow.amount, method: d.payNow.method });
      return s.get('invoices', inv.id)!;
    });
  },
  pay(s: Store, { invoiceId, amount, method }: { invoiceId: ID; amount: number; method: PayMethod }) {
    const inv = s.get('invoices', invoiceId)!;
    const amt = round2(Math.min(amount, inv.total - inv.paid)); if (amt <= 0) throw new Error('Nothing due on this invoice');
    const pay = s.insert('payments', ins({ invoiceId, clientId: inv.clientId, amount: amt, method, date: nowIso() } as any, 'pay_'));
    const paid = round2(inv.paid + amt);
    s.update('invoices', invoiceId, { paid, status: paid >= inv.total ? 'paid' : 'partial' });
    if (paid >= inv.total) cancelQueued(s, 'invoice', invoiceId);
    queueEvent(s, 'payment_receipt', { type: 'payment', id: (pay as any).id });
    return pay;
  },
  void(s: Store, { id }: { id: ID }) {
    const inv = s.get('invoices', id)!; if (inv.paid > 0) throw new Error('Refund payments before voiding');
    return s.tx(() => {
      for (const l of inv.lines) if (l.productId) stock.adjust(s, { productId: l.productId, qty: l.qty, reason: 'return', ref: inv.number });
      cancelQueued(s, 'invoice', id);
      return s.update('invoices', id, { status: 'void' });
    });
  },
};

/* ------------------------------------------------------------------ WhatsApp: templates, automations, outbox */
export const templates = {
  list: (s: Store) => s.list('templates'),
  save: (s: Store, d: Partial<MessageTemplate> & { id: ID }) => s.update('templates', d.id, d),
};
export const automationsApi = {
  list(s: Store) {
    const since = addDays(new Date(), -30).toISOString();
    return s.list('automations').map(a => {
      const ms = s.list('messages').filter(m => m.automationKey === a.key && m.scheduledAt >= since);
      return { ...a, sent30: ms.filter(m => ['sent', 'delivered', 'read'].includes(m.status)).length, queued: ms.filter(m => m.status === 'queued').length, failed30: ms.filter(m => m.status === 'failed').length };
    });
  },
  save: (s: Store, d: Partial<Automation> & { id: ID }) => s.update('automations', d.id, d),
};

/** Variables available to templates for a related record. Returns null when the record no longer qualifies. */
function context(s: Store, rel: { type: string; id: ID }): { vars: Record<string, string>; client?: Client; vendor?: Vendor; staffPhone?: string } | null {
  const st = s.getSettings(); const tz = st.timezone;
  const base = { clinic: st.clinicName, clinicPhone: st.clinicPhone };
  if (rel.type === 'appointment') {
    const a = s.get('appointments', rel.id); if (!a || ['cancelled', 'no_show', 'completed'].includes(a.status)) return null;
    const c = s.get('clients', a.clientId); const p = s.get('pets', a.petId);
    return { client: c, vars: { ...base, client: c?.firstName || '', pet: p?.name || '', date: fmtDate(a.start, tz), time: fmtTime(a.start, tz), doctor: s.get('staff', a.staffId)?.name || '', type: a.type.toLowerCase() } };
  }
  if (rel.type === 'reminder') {
    const r = s.get('reminders', rel.id); if (!r || r.status !== 'pending') return null;
    const c = s.get('clients', r.clientId); const p = s.get('pets', r.petId);
    const src = r.sourceId ? (s.get('visits', r.sourceId) as Visit | undefined) : undefined;
    const doc = src ? s.get('staff', src.staffId)?.name : s.list('staff').find(x => x.role === 'doctor')?.name;
    return { client: c, vars: { ...base, client: c?.firstName || '', pet: p?.name || '', vaccine: r.title, date: fmtDate(r.dueDate + 'T06:00:00Z', tz), doctor: doc || 'our doctor' } };
  }
  if (rel.type === 'visit') {
    const v = s.get('visits', rel.id); if (!v) return null;
    const c = s.get('clients', v.clientId); const p = s.get('pets', v.petId);
    return { client: c, vars: { ...base, client: c?.firstName || '', pet: p?.name || '', date: fmtDate(v.date, tz), doctor: s.get('staff', v.staffId)?.name || '' } };
  }
  if (rel.type === 'payment') {
    const pay = s.get('payments', rel.id); if (!pay) return null; const inv = s.get('invoices', pay.invoiceId)!; const c = s.get('clients', pay.clientId);
    return { client: c, vars: { ...base, client: c?.firstName || '', amount: money(pay.amount, st.currency), method: pay.method, invoice: inv.number, balance: money(inv.total - inv.paid, st.currency) } };
  }
  if (rel.type === 'invoice') {
    const inv = s.get('invoices', rel.id); if (!inv || inv.status === 'paid' || inv.status === 'void') return null; const c = s.get('clients', inv.clientId);
    return { client: c, vars: { ...base, client: c?.firstName || '', invoice: inv.number, date: fmtDate(inv.date, tz), balance: money(inv.total - inv.paid, st.currency) } };
  }
  if (rel.type === 'pet') {
    const p = s.get('pets', rel.id); if (!p || p.status !== 'active') return null; const c = s.get('clients', p.clientId);
    return { client: c, vars: { ...base, client: c?.firstName || '', pet: p.name } };
  }
  if (rel.type === 'po') {
    const po = s.get('pos', rel.id); if (!po || po.status === 'cancelled') return null; const v = s.get('vendors', po.vendorId)!;
    const lines = po.lines.map(l => `${s.get('products', l.productId)?.name} × ${l.qty}`).join('; ');
    return { vendor: v, vars: { ...base, vendor: v.contactPerson || v.name, po: po.number, items: String(po.lines.length), amount: money(po.total, st.currency), date: fmtDate((po.expectedDate || ymd()) + 'T06:00:00Z', tz), lines } };
  }
  if (rel.type === 'stockdigest') {
    const low = s.list('products').filter(p => p.kind === 'good' && p.active && p.reorderLevel > 0 && p.stock <= p.reorderLevel);
    if (!low.length) return null;
    const mgr = s.list('staff').find(x => x.role === 'manager' && x.phone);
    return { staffPhone: mgr?.phone, vars: { ...base, count: String(low.length), items: low.slice(0, 15).map(p => `${p.name} (${p.stock})`).join(', ') } };
  }
  return null;
}

/** Move a time out of quiet hours to the next allowed morning. */
export function outOfQuiet(s: Store, when: Date) {
  const { quietStart, quietEnd, timezone } = s.getSettings(); const h = localHour(when, timezone);
  if (h >= quietStart) return atLocal(ymd(addDays(when, 1), timezone), quietEnd);
  if (h < quietEnd) return atLocal(ymd(when, timezone), quietEnd);
  return when;
}

function queueMessage(s: Store, { templateKey, related, dedupeKey, when, automationKey }: { templateKey: string; related: { type: string; id: ID }; dedupeKey: string; when: Date; automationKey?: string }) {
  if (s.list('messages').some(m => m.dedupeKey === dedupeKey)) return null;
  const tpl = s.list('templates').find(t => t.key === templateKey); if (!tpl) return null;
  const ctx = context(s, related); if (!ctx) return null;
  let toPhone = ''; let clientId: string | undefined; let vendorId: string | undefined;
  if (tpl.audience === 'client') { if (!ctx.client || !ctx.client.whatsappOptIn) return null; toPhone = ctx.client.phone; clientId = ctx.client.id; }
  else if (tpl.audience === 'vendor') { if (!ctx.vendor) return null; toPhone = ctx.vendor.phone; vendorId = ctx.vendor.id; }
  else { if (!ctx.staffPhone) return null; toPhone = ctx.staffPhone; }
  const at = tpl.category === 'marketing' || tpl.audience === 'client' ? outOfQuiet(s, when) : when;
  return s.insert('messages', ins<Message>({ direction: 'out', clientId, vendorId, toPhone, templateKey, body: render(tpl.body, ctx.vars), vars: ctx.vars, status: 'queued',
    scheduledAt: at.toISOString(), attempts: 0, dedupeKey, related, automationKey }, 'msg_'));
}

function queueEvent(s: Store, automationKey: string, related: { type: string; id: ID }) {
  const a = s.list('automations').find(x => x.key === automationKey); if (!a || !a.enabled) return null;
  return queueMessage(s, { templateKey: a.templateKey, related, dedupeKey: `${a.key}:${related.id}`, when: new Date(), automationKey: a.key });
}
function cancelQueued(s: Store, type: string, id: ID) {
  s.list('messages').filter(m => m.status === 'queued' && m.related?.type === type && m.related.id === id).forEach(m => s.update('messages', m.id, { status: 'cancelled' }));
}

/**
 * Scan all date-driven automations and queue messages whose send time falls in the look-ahead window.
 * Safe to run any number of times: every message carries a dedupe key.
 */
export function scanAutomations(s: Store, now = new Date()) {
  const tz = s.getSettings().timezone; const created: Message[] = [];
  const winStart = addHours(now, -36).getTime(); const winEnd = addHours(now, 24).getTime();
  const push = (a: Automation, rel: { type: string; id: ID }, sendAt: Date) => {
    const t = sendAt.getTime(); if (t < winStart || t > winEnd) return;
    const m = queueMessage(s, { templateKey: a.templateKey, related: rel, dedupeKey: `${a.key}:${rel.id}`, when: sendAt.getTime() < now.getTime() ? now : sendAt, automationKey: a.key });
    if (m) created.push(m);
  };
  const dateAt = (d: string, a: Automation) => atLocal(ymd(addHours(atLocal(d, 12), a.offsetHours), tz), a.sendAtHour ?? 10);
  for (const a of s.list('automations').filter(x => x.enabled)) {
    switch (a.key) {
      case 'appointment_reminder_24h': case 'appointment_reminder_2h':
        s.list('appointments').filter(x => ['booked', 'confirmed'].includes(x.status)).forEach(x => {
          // skip the 24 h reminder for appointments booked less than 24 h ahead, the confirmation covers it
          if (a.key === 'appointment_reminder_24h' && new Date(x.start).getTime() - new Date(x.createdAt).getTime() < 26 * 3600000) return;
          push(a, { type: 'appointment', id: x.id }, addHours(x.start, a.offsetHours));
        }); break;
      case 'vaccine_due_7d': case 'vaccine_due_day': case 'vaccine_overdue_7d':
        s.list('reminders').filter(r => r.kind === 'vaccine' && r.status === 'pending').forEach(r => push(a, { type: 'reminder', id: r.id }, dateAt(r.dueDate, a))); break;
      case 'visit_followup':
        s.list('reminders').filter(r => r.kind === 'followup' && r.status === 'pending').forEach(r => push(a, { type: 'reminder', id: r.id }, dateAt(r.dueDate, a))); break;
      case 'post_visit_checkin':
        s.list('visits').forEach(v => push(a, { type: 'visit', id: v.id }, dateAt(ymd(v.date, tz), a))); break;
      case 'payment_due_7d':
        s.list('invoices').filter(i => i.status === 'unpaid' || i.status === 'partial').forEach(i => push(a, { type: 'invoice', id: i.id }, dateAt(ymd(i.date, tz), a))); break;
      case 'pet_birthday':
        s.list('pets').filter(p => p.dob && p.status === 'active').forEach(p => {
          const md = p.dob!.slice(5); const year = ymd(now, tz).slice(0, 4);
          const rel = { type: 'pet', id: p.id };
          const sendAt = atLocal(`${year}-${md}`, a.sendAtHour ?? 10); const t = sendAt.getTime();
          if (t < winStart || t > winEnd) return;
          const m = queueMessage(s, { templateKey: a.templateKey, related: rel, dedupeKey: `${a.key}:${p.id}:${year}`, when: t < now.getTime() ? now : sendAt, automationKey: a.key });
          if (m) created.push(m);
        }); break;
      case 'low_stock_digest': {
        const day = ymd(now, tz); const sendAt = atLocal(day, a.sendAtHour ?? 18);
        if (sendAt.getTime() <= winEnd && sendAt.getTime() >= winStart) {
          const m = queueMessage(s, { templateKey: a.templateKey, related: { type: 'stockdigest', id: day }, dedupeKey: `${a.key}:${day}`, when: sendAt.getTime() < now.getTime() ? now : sendAt, automationKey: a.key });
          if (m) created.push(m);
        }
      }
    }
  }
  return created;
}

export interface SendResult { ok: boolean; providerId?: string; error?: string; retryable?: boolean }
export type Sender = (m: Message, tpl?: MessageTemplate) => Promise<SendResult>;
const RETRY_MIN = [5, 30, 120];

/** Send everything due. The sender is the WhatsApp adapter (live or simulated). */
export async function processOutbox(s: Store, send: Sender, now = new Date()) {
  const due = s.list('messages').filter(m => m.direction === 'out' && m.status === 'queued' && new Date(m.scheduledAt).getTime() <= now.getTime());
  let sent = 0, failed = 0;
  for (const m of due) {
    const tpl = s.list('templates').find(t => t.key === m.templateKey);
    let r: SendResult;
    try { r = await send(m, tpl); } catch (e: any) { r = { ok: false, error: String(e?.message || e), retryable: true }; }
    if (r.ok) { s.update('messages', m.id, { status: 'sent', sentAt: nowIso(), providerId: r.providerId, attempts: m.attempts + 1, error: undefined }); sent++; continue; }
    const attempts = m.attempts + 1;
    if (r.retryable !== false && attempts <= RETRY_MIN.length) {
      s.update('messages', m.id, { attempts, error: r.error, scheduledAt: addHours(now, RETRY_MIN[attempts - 1] / 60).toISOString() });
    } else {
      s.update('messages', m.id, { attempts, error: r.error, status: 'failed' }); failed++;
      const c = m.clientId ? s.get('clients', m.clientId) : undefined;
      notify(s, { kind: 'message', title: 'WhatsApp message failed', body: `${c ? fullName(c) : m.toPhone}: ${r.error || 'unknown error'}`, link: '/whatsapp/log' });
    }
  }
  return { sent, failed, due: due.length };
}

export const messages = {
  list(s: Store, { status = 'all', q = '', direction = 'all' }: { status?: string; q?: string; direction?: string } = {}) {
    return s.list('messages').filter(m => (status === 'all' || m.status === status) && (direction === 'all' || m.direction === direction)).map(m => {
      const c = m.clientId ? s.get('clients', m.clientId) : undefined; const v = m.vendorId ? s.get('vendors', m.vendorId) : undefined;
      return { ...m, name: c ? fullName(c) : v ? v.name : 'Staff', templateName: s.list('templates').find(t => t.key === m.templateKey)?.name };
    }).filter(m => !q || like(m.name, q) || like(m.toPhone, q) || like(m.body, q)).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)).slice(0, 500);
  },
  stats(s: Store, { days = 30 }: { days?: number } = {}) {
    const since = addDays(new Date(), -days).toISOString();
    const out = s.list('messages').filter(m => m.direction === 'out' && m.scheduledAt >= since);
    const sent = out.filter(m => ['sent', 'delivered', 'read'].includes(m.status)).length;
    const delivered = out.filter(m => ['delivered', 'read'].includes(m.status)).length;
    const read = out.filter(m => m.status === 'read').length;
    const replies = s.list('messages').filter(m => m.direction === 'in' && m.scheduledAt >= since).length;
    return { sent, delivered, read, failed: out.filter(m => m.status === 'failed').length, queued: s.list('messages').filter(m => m.status === 'queued').length, replies,
      deliveryRate: sent ? Math.round((delivered / sent) * 100) : 0, readRate: sent ? Math.round((read / sent) * 100) : 0 };
  },
  thread(s: Store, { clientId }: { clientId: ID }) {
    return s.list('messages').filter(m => m.clientId === clientId).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  },
  sendText(s: Store, { clientId, body }: { clientId: ID; body: string }) {
    const c = s.get('clients', clientId)!; if (!body.trim()) throw new Error('Type a message');
    const lastIn = s.list('messages').filter(m => m.clientId === clientId && m.direction === 'in').map(m => m.scheduledAt).sort().pop();
    if (!lastIn || Date.now() - new Date(lastIn).getTime() > 24 * 3600000)
      throw new Error('WhatsApp only allows free text within 24 hours of the client\'s last message. Use a template instead.');
    return s.insert('messages', ins<Message>({ direction: 'out', clientId, toPhone: c.phone, body, status: 'queued', scheduledAt: nowIso(), attempts: 0 }, 'msg_'));
  },
  sendTemplate(s: Store, { templateKey, related }: { templateKey: string; related: { type: string; id: ID } }) {
    const m = queueMessage(s, { templateKey, related, dedupeKey: `manual:${templateKey}:${related.id}:${Date.now()}`, when: new Date() });
    if (!m) throw new Error('This client has not opted in to WhatsApp, or the record no longer needs a message');
    return m;
  },
  retry: (s: Store, { id }: { id: ID }) => s.update('messages', id, { status: 'queued', attempts: 0, error: undefined, scheduledAt: nowIso() }),
  cancel: (s: Store, { id }: { id: ID }) => s.update('messages', id, { status: 'cancelled' }),
  /** Delivery status callback from the provider. */
  status(s: Store, { providerId, status, error }: { providerId: string; status: 'delivered' | 'read' | 'failed' | 'sent'; error?: string }) {
    const m = s.list('messages').find(x => x.providerId === providerId); if (!m) return null;
    const order = ['queued', 'sent', 'delivered', 'read'];
    if (status !== 'failed' && order.indexOf(status) <= order.indexOf(m.status)) return m;
    const patch: Partial<Message> = { status };
    if (status === 'delivered') patch.deliveredAt = nowIso();
    if (status === 'read') { patch.readAt = nowIso(); patch.deliveredAt = m.deliveredAt || nowIso(); }
    if (status === 'failed') patch.error = error;
    return s.update('messages', m.id, patch);
  },
  /** Incoming message from a client. Handles STOP / START / 1 / 2 keywords. */
  inbound(s: Store, { from, text, providerId }: { from: string; text: string; providerId?: string }) {
    const phone = normalizePhone(from); const c = s.list('clients').find(x => x.phone === phone);
    const msg = s.insert('messages', ins<Message>({ direction: 'in', clientId: c?.id, toPhone: phone, body: text, status: 'received', scheduledAt: nowIso(), attempts: 0, providerId }, 'msg_'));
    if (!c) { notify(s, { kind: 'reply', title: 'Message from unknown number', body: `${phone}: ${text}`, link: '/whatsapp/log' }); return { action: 'unknown' }; }
    const t = text.trim().toUpperCase();
    if (t === 'STOP' || t === 'UNSUBSCRIBE') { s.update('clients', c.id, { whatsappOptIn: false }); s.list('messages').filter(m => m.clientId === c.id && m.status === 'queued').forEach(m => s.update('messages', m.id, { status: 'cancelled' })); notify(s, { kind: 'reply', title: `${fullName(c)} opted out of WhatsApp`, body: 'No further automated messages will be sent.', link: `/clients/${c.id}` }); return { action: 'opt_out' }; }
    if (t === 'START') { s.update('clients', c.id, { whatsappOptIn: true, optInAt: nowIso() }); return { action: 'opt_in' }; }
    const lastOut = s.list('messages').filter(m => m.clientId === c.id && m.direction === 'out' && m.related).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0];
    if ((t === '1' || t === 'YES') && lastOut?.related?.type === 'appointment') {
      const a = s.get('appointments', lastOut.related.id); if (a && a.status === 'booked') s.update('appointments', a.id, { status: 'confirmed' });
      notify(s, { kind: 'reply', title: `${fullName(c)} confirmed the appointment`, body: text, link: '/appointments' }); return { action: 'confirmed' };
    }
    notify(s, { kind: 'reply', title: `${fullName(c)} replied on WhatsApp`, body: text, link: `/whatsapp/chat/${c.id}` });
    return { action: 'reply', id: msg.id };
  },
};

export const notifications = {
  list: (s: Store) => s.list('notifications').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50),
  markRead: (s: Store, { id }: { id?: ID }) => { s.list('notifications').filter(n => !n.read && (!id || n.id === id)).forEach(n => s.update('notifications', n.id, { read: true })); return true; },
};

/* ------------------------------------------------------------------ dashboard & reports */
export function dashboard(s: Store) {
  const tz = s.getSettings().timezone; const today = ymd(new Date(), tz);
  const dayStart = atLocal(today, 0).toISOString(); const dayEnd = atLocal(ymd(addDays(new Date(), 1), tz), 0).toISOString();
  const appts = appointments.list(s, { from: dayStart, to: dayEnd }).filter(a => a.status !== 'cancelled');
  const invs = s.list('invoices').filter(i => i.status !== 'void');
  const pays = s.list('payments');
  const month = today.slice(0, 7);
  const revenueToday = round2(invs.filter(i => ymd(i.date, tz) === today).reduce((a, i) => a + i.total, 0));
  const collectedToday = round2(pays.filter(p => ymd(p.date, tz) === today).reduce((a, p) => a + p.amount, 0));
  const revenueMonth = round2(invs.filter(i => ymd(i.date, tz).startsWith(month)).reduce((a, i) => a + i.total, 0));
  const lastMonthKey = ymd(addDays(atLocal(month + '-01', 12), -1), tz).slice(0, 7);
  const dayOfMonth = Number(today.slice(8));
  const revenueLastMonthToDate = round2(invs.filter(i => { const d = ymd(i.date, tz); return d.startsWith(lastMonthKey) && Number(d.slice(8)) <= dayOfMonth; }).reduce((a, i) => a + i.total, 0));
  const dues = round2(invs.reduce((a, i) => a + (i.total - i.paid), 0));
  const low = products.list(s, { filter: 'low' }); const out = products.list(s, { filter: 'out' });
  const series: { date: string; revenue: number; visits: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = ymd(addDays(new Date(), -i), tz);
    series.push({ date: d, revenue: round2(invs.filter(x => ymd(x.date, tz) === d).reduce((a, x) => a + x.total, 0)), visits: s.list('visits').filter(v => ymd(v.date, tz) === d).length });
  }
  const remindersWeek = reminders.list(s, { days: 7 });
  const msgToday = s.list('messages').filter(m => m.direction === 'out' && ymd(m.sentAt || m.scheduledAt, tz) === today);
  return {
    today, kpis: {
      appointments: appts.length, checkedIn: appts.filter(a => ['checked_in', 'in_consult', 'completed'].includes(a.status)).length, completed: appts.filter(a => a.status === 'completed').length,
      revenueToday, collectedToday, revenueMonth, revenueLastMonthToDate, dues,
      lowStock: low.length, outOfStock: out.length,
      remindersDue: remindersWeek.length, overdue: remindersWeek.filter(r => r.dueDate < today).length,
      waSentToday: msgToday.filter(m => ['sent', 'delivered', 'read'].includes(m.status)).length, waQueued: s.list('messages').filter(m => m.status === 'queued').length,
      newClientsMonth: s.list('clients').filter(c => ymd(c.createdAt, tz).startsWith(month)).length,
    },
    appointments: appts, staff: s.list('staff').filter(x => x.active && x.role === 'doctor'),
    reminders: remindersWeek.slice(0, 8), lowStock: [...out, ...low].slice(0, 8), series,
    messages: messages.list(s).slice(0, 8), expiring: stock.expiring(s).slice(0, 5),
    suggestions: purchasing.suggestions(s).length,
    unread: s.list('notifications').filter(n => !n.read).length,
  };
}

export function reports(s: Store, { months = 6 }: { months?: number } = {}) {
  const tz = s.getSettings().timezone; const invs = s.list('invoices').filter(i => i.status !== 'void');
  const keys: string[] = []; const d = new Date();
  for (let i = months - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 15); keys.push(ymd(x, tz).slice(0, 7)); }
  const byMonth = keys.map(k => ({ month: k, revenue: round2(invs.filter(i => ymd(i.date, tz).startsWith(k)).reduce((a, i) => a + i.total, 0)),
    invoices: invs.filter(i => ymd(i.date, tz).startsWith(k)).length, visits: s.list('visits').filter(v => ymd(v.date, tz).startsWith(k)).length,
    newClients: s.list('clients').filter(c => ymd(c.createdAt, tz).startsWith(k)).length }));
  const since = keys[0] + '-01';
  const cat = new Map<string, number>(); const prod = new Map<string, { name: string; qty: number; revenue: number }>();
  invs.filter(i => ymd(i.date, tz) >= since).forEach(i => i.lines.forEach(l => {
    const p = l.productId ? s.get('products', l.productId) : undefined; const c = p?.category || 'Other'; const amt = l.qty * l.price;
    cat.set(c, (cat.get(c) || 0) + amt);
    const k = l.productId || l.description; const cur = prod.get(k) || { name: l.description, qty: 0, revenue: 0 }; cur.qty += l.qty; cur.revenue += amt; prod.set(k, cur);
  }));
  const byDoctor = s.list('staff').filter(x => x.role === 'doctor').map(doc => {
    const vs = s.list('visits').filter(v => v.staffId === doc.id && ymd(v.date, tz) >= since);
    const rev = vs.reduce((a, v) => a + (v.invoiceId ? s.get('invoices', v.invoiceId)?.total || 0 : 0), 0);
    return { name: doc.name, color: doc.color, visits: vs.length, revenue: round2(rev) };
  });
  const today = ymd(new Date(), tz);
  const aging = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 } as Record<string, number>;
  invs.filter(i => i.total > i.paid).forEach(i => { const age = daysBetween(ymd(i.date, tz), today); const k = age <= 30 ? '0-30' : age <= 60 ? '31-60' : age <= 90 ? '61-90' : '90+'; aging[k] = round2(aging[k] + i.total - i.paid); });
  const stockValue = round2(s.list('products').filter(p => p.kind === 'good').reduce((a, p) => a + Math.max(0, p.stock) * p.cost, 0));
  const species = new Map<string, number>(); s.list('pets').filter(p => p.status === 'active').forEach(p => species.set(p.species, (species.get(p.species) || 0) + 1));
  return {
    byMonth, byCategory: [...cat.entries()].map(([name, revenue]) => ({ name, revenue: round2(revenue) })).sort((a, b) => b.revenue - a.revenue),
    topProducts: [...prod.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10).map(p => ({ ...p, revenue: round2(p.revenue) })),
    byDoctor, aging, stockValue, species: [...species.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    payMethods: (['Cash', 'UPI', 'Card', 'Bank transfer'] as PayMethod[]).map(m => ({ name: m, amount: round2(s.list('payments').filter(p => p.method === m && ymd(p.date, tz) >= since).reduce((a, p) => a + p.amount, 0)) })),
  };
}

export function search(s: Store, { q }: { q: string }) {
  if (!q || q.length < 2) return { clients: [], pets: [], products: [] };
  const digits = q.replace(/\D/g, '');
  return {
    clients: s.list('clients').filter(c => like(fullName(c), q) || (digits.length >= 3 && c.phone.includes(digits))).slice(0, 6).map(c => ({ id: c.id, name: fullName(c), phone: c.phone })),
    pets: s.list('pets').filter(p => like(p.name, q) || like(p.microchip, q)).slice(0, 6).map(p => ({ id: p.id, name: p.name, species: p.species, owner: fullName(s.get('clients', p.clientId)) })),
    products: s.list('products').filter(p => p.active && (like(p.name, q) || like(p.sku, q))).slice(0, 6).map(p => ({ id: p.id, name: p.name, stock: p.stock, unit: p.unit, kind: p.kind })),
  };
}
