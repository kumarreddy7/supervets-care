import type { Settings, TableName, Tables } from './types';

/** Minimal persistence contract. The server implements it on SQLite, the demo in memory. */
export interface Store {
  list<T extends TableName>(table: T): Tables[T][];
  get<T extends TableName>(table: T, id: string): Tables[T] | undefined;
  insert<T extends TableName>(table: T, row: Tables[T]): Tables[T];
  update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>): Tables[T];
  remove(table: TableName, id: string): void;
  getSettings(): Settings;
  setSettings(s: Settings): void;
  /** Group several writes; implementations may wrap them in a transaction. */
  tx<R>(fn: () => R): R;
}

export const TABLES: TableName[] = [
  'staff', 'clients', 'pets', 'appointments', 'visits', 'vaccinations', 'reminders', 'products', 'batches',
  'moves', 'vendors', 'pos', 'invoices', 'payments', 'templates', 'automations', 'messages', 'notifications',
];

export type Snapshot = { [K in TableName]: Tables[K][] } & { settings: Settings };

export class MemoryStore implements Store {
  data: Snapshot;
  private onChange?: (s: Snapshot) => void;
  constructor(data: Snapshot, onChange?: (s: Snapshot) => void) { this.data = data; this.onChange = onChange; }
  private emit() { this.onChange?.(this.data); }
  list<T extends TableName>(table: T) { return this.data[table] as Tables[T][]; }
  get<T extends TableName>(table: T, id: string) { return (this.data[table] as Tables[T][]).find((r: any) => r.id === id); }
  insert<T extends TableName>(table: T, row: Tables[T]) { (this.data[table] as Tables[T][]).push(row); this.emit(); return row; }
  update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) {
    const rows = this.data[table] as any[]; const i = rows.findIndex(r => r.id === id);
    if (i < 0) throw new Error(`Not found: ${table}/${id}`);
    rows[i] = { ...rows[i], ...patch, updatedAt: new Date().toISOString() }; this.emit(); return rows[i];
  }
  remove(table: TableName, id: string) { (this.data as any)[table] = (this.data[table] as any[]).filter(r => r.id !== id); this.emit(); }
  getSettings() { return this.data.settings; }
  setSettings(s: Settings) { this.data.settings = s; this.emit(); }
  tx<R>(fn: () => R) { return fn(); }
}
