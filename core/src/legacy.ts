import type { Client, Pet, Product, Batch, Vendor, Vaccination, Reminder, Staff } from './types';
import type { Snapshot } from './store';
import { DEFAULT_AUTOMATIONS, DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from './defaults';

/** Records exported from the previous clinic software (see scripts/convert_legacy.py). */
export interface LegacyExport {
  clients: Client[];
  pets: (Pet & { lastVaccination?: string; lastVisit?: string })[];
  products: Product[]; batches: Batch[]; vendors: Vendor[];
  staff?: Staff[];
}

export const CLINIC_STAFF: Staff[] = [
  { id: 'st1', name: 'Dr D Sravya P M', role: 'doctor', phone: '', color: '#0f766e', active: true, createdAt: '2020-01-01T00:00:00.000Z' },
];

const addYear = (ymd: string) => { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + 1); return d.toISOString().slice(0, 10); };

/** Builds a working clinic from an export: no appointments or bills yet, annual vaccine reminders from the last vaccination date. */
export function snapshotFromLegacy(l: LegacyExport, now = new Date()): Snapshot {
  const at = now.toISOString(); const old = '2020-01-01T00:00:00.000Z';
  const vaccinations: Vaccination[] = []; const reminders: Reminder[] = [];
  const pets: Pet[] = l.pets.map(({ lastVaccination, lastVisit, ...p }) => {
    if (lastVaccination && p.status === 'active') {
      const v: Vaccination = { id: 'vx' + p.id, petId: p.id, clientId: p.clientId, vaccine: 'Annual vaccination', givenOn: lastVaccination, nextDue: addYear(lastVaccination), staffId: 'st1', createdAt: lastVaccination + 'T00:00:00.000Z' };
      vaccinations.push(v);
      reminders.push({ id: 'rm' + p.id, petId: p.id, clientId: p.clientId, kind: 'vaccine', title: 'Annual vaccination', dueDate: v.nextDue!, status: 'pending', sourceId: v.id, createdAt: at });
    }
    void lastVisit;
    return p;
  });
  return {
    staff: l.staff?.length ? l.staff : CLINIC_STAFF,
    clients: l.clients, pets, appointments: [], visits: [], vaccinations, reminders,
    products: l.products, batches: l.batches, moves: [], vendors: l.vendors, pos: [], invoices: [], payments: [],
    templates: DEFAULT_TEMPLATES.map((t, i) => ({ ...t, id: 'tp' + i, createdAt: old })),
    automations: DEFAULT_AUTOMATIONS.map((a, i) => ({ ...a, id: 'au' + i, createdAt: old })),
    messages: [], notifications: [], settings: { ...DEFAULT_SETTINGS },
  };
}
