import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { TABLES, type Store, type Snapshot, type Settings, type TableName, type Tables, DEFAULT_SETTINGS } from '@svc/core';

/**
 * SQLite-backed store. Rows are kept as JSON documents (one table per entity) and mirrored in memory,
 * which is fast and simple at clinic scale. Every write goes straight to disk.
 */
export class SqliteStore implements Store {
  private db: DatabaseSync;
  private cache = new Map<TableName, Map<string, any>>();
  private settings: Settings = DEFAULT_SETTINGS;
  private depth = 0;

  constructor(file: string) {
    mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
    for (const t of TABLES) {
      this.db.exec(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
      const m = new Map<string, any>();
      for (const r of this.db.prepare(`SELECT id, data FROM ${t}`).all() as { id: string; data: string }[]) m.set(r.id, JSON.parse(r.data));
      this.cache.set(t, m);
    }
    this.db.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    const row = this.db.prepare(`SELECT v FROM kv WHERE k = 'settings'`).get() as { v: string } | undefined;
    if (row) this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(row.v) };
  }

  isEmpty() { return this.cache.get('staff')!.size === 0; }

  load(s: Snapshot) {
    this.tx(() => {
      for (const t of TABLES) for (const r of (s[t] as any[])) this.insert(t, r);
      this.setSettings(s.settings);
    });
  }

  list<T extends TableName>(table: T): Tables[T][] { return [...this.cache.get(table)!.values()]; }
  get<T extends TableName>(table: T, id: string): Tables[T] | undefined { return this.cache.get(table)!.get(id); }
  insert<T extends TableName>(table: T, row: Tables[T]) {
    this.db.prepare(`INSERT OR REPLACE INTO ${table} (id, data) VALUES (?, ?)`).run((row as any).id, JSON.stringify(row));
    this.cache.get(table)!.set((row as any).id, row); return row;
  }
  update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) {
    const cur = this.get(table, id); if (!cur) throw new Error(`Not found: ${table}/${id}`);
    const next = { ...cur, ...patch, updatedAt: new Date().toISOString() } as Tables[T];
    this.db.prepare(`UPDATE ${table} SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(JSON.stringify(next), id);
    this.cache.get(table)!.set(id, next); return next;
  }
  remove(table: TableName, id: string) { this.db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id); this.cache.get(table)!.delete(id); }
  getSettings() { return this.settings; }
  setSettings(s: Settings) { this.settings = s; this.db.prepare(`INSERT OR REPLACE INTO kv (k, v) VALUES ('settings', ?)`).run(JSON.stringify(s)); }

  tx<R>(fn: () => R): R {
    if (this.depth > 0) return fn();
    this.depth++; this.db.exec('BEGIN');
    try { const r = fn(); this.db.exec('COMMIT'); return r; }
    catch (e) { this.db.exec('ROLLBACK'); this.reload(); throw e; }
    finally { this.depth--; }
  }
  /** Re-read everything after a rollback so the cache matches disk. */
  private reload() {
    for (const t of TABLES) {
      const m = new Map<string, any>();
      for (const r of this.db.prepare(`SELECT id, data FROM ${t}`).all() as { id: string; data: string }[]) m.set(r.id, JSON.parse(r.data));
      this.cache.set(t, m);
    }
  }
  backup(file: string) { this.db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`); }
}
