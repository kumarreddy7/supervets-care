import express from 'express';
import { createHmac, scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSeed, call, DENY, messages, methods, processOutbox, scanAutomations, type MethodName, type Staff } from '@svc/core';
import { SqliteStore } from './db.js';
import { cloudSender, parseWebhook, simulatedSender, verifySignature } from './whatsapp.js';

const PORT = Number(process.env.PORT || 8080);
const DATA = resolve(process.env.DATA_DIR || './data');
const SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) console.warn('SESSION_SECRET not set: sessions will reset on restart.');

const store = new SqliteStore(join(DATA, 'supervets.db'));
if (store.isEmpty()) {
  const seed = process.env.SEED_DEMO === 'false' ? { ...buildSeed(), clients: [], pets: [], appointments: [], visits: [], vaccinations: [], reminders: [], invoices: [], payments: [], messages: [], notifications: [], pos: [] } : buildSeed();
  const pin = hashPin(process.env.DEFAULT_PIN || '1234');
  seed.staff = seed.staff.map(s => ({ ...s, pinHash: pin }));
  store.load(seed);
  console.log(`Database created with ${process.env.SEED_DEMO === 'false' ? 'base' : 'demo'} data. Default staff PIN: ${process.env.DEFAULT_PIN ? '(from DEFAULT_PIN)' : '1234'}`);
}

/* ---------- auth: staff PIN + signed cookie ---------- */
function hashPin(pin: string) { const salt = randomBytes(16).toString('hex'); return salt + ':' + scryptSync(pin, salt, 32).toString('hex'); }
function checkPin(pin: string, stored?: string) {
  if (!stored) return false; const [salt, h] = stored.split(':'); const a = Buffer.from(h, 'hex'); const b = scryptSync(pin, salt, 32);
  return a.length === b.length && timingSafeEqual(a, b);
}
const sign = (v: string) => v + '.' + createHmac('sha256', SECRET).update(v).digest('base64url');
function readSession(cookie?: string): Staff | undefined {
  const raw = cookie?.split(/;\s*/).find(c => c.startsWith('svc='))?.slice(4); if (!raw) return;
  const [payload] = raw.split('.'); if (sign(payload) !== raw) return;
  const { id, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()); if (Date.now() > exp) return;
  const s = store.get('staff', id); return s?.active ? s : undefined;
}

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin'); next(); });

/* ---------- WhatsApp webhook (raw body for signature check) ---------- */
app.get('/api/whatsapp/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === process.env.WA_VERIFY_TOKEN) return res.send(req.query['hub.challenge']);
  res.sendStatus(403);
});
app.post('/api/whatsapp/webhook', express.raw({ type: '*/*', limit: '1mb' }), (req, res) => {
  if (!verifySignature(req.body, req.header('x-hub-signature-256'))) return res.sendStatus(401);
  const { statuses, incoming } = parseWebhook(JSON.parse(req.body.toString() || '{}'));
  store.tx(() => { statuses.forEach(s => messages.status(store, s)); incoming.forEach(m => messages.inbound(store, m)); });
  res.sendStatus(200);
});

app.use(express.json({ limit: '2mb' }));

app.get('/api/staff', (_req, res) => res.json(store.list('staff').filter(s => s.active).map(s => ({ id: s.id, name: s.name, role: s.role, color: s.color }))));
const attempts = new Map<string, { n: number; until: number }>();
app.post('/api/login', (req, res) => {
  const { staffId, pin } = req.body || {}; const key = req.ip + staffId; const a = attempts.get(key);
  if (a && a.until > Date.now()) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  const s = store.get('staff', staffId);
  if (!s || !s.active || !checkPin(String(pin || ''), s.pinHash)) {
    const n = (a?.n || 0) + 1; attempts.set(key, { n, until: n >= 5 ? Date.now() + 5 * 60000 : 0 });
    return res.status(401).json({ error: 'Wrong PIN' });
  }
  attempts.delete(key);
  const payload = Buffer.from(JSON.stringify({ id: s.id, exp: Date.now() + 12 * 3600000 })).toString('base64url');
  res.setHeader('Set-Cookie', `svc=${sign(payload)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${12 * 3600}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  res.json({ id: s.id, name: s.name, role: s.role });
});
app.post('/api/logout', (_req, res) => { res.setHeader('Set-Cookie', 'svc=; Path=/; Max-Age=0'); res.json({ ok: true }); });
app.get('/api/me', (req, res) => { const s = readSession(req.headers.cookie); s ? res.json({ id: s.id, name: s.name, role: s.role }) : res.status(401).json({ error: 'Signed out' }); });
app.post('/api/pin', (req, res) => {
  const s = readSession(req.headers.cookie); if (!s) return res.status(401).json({ error: 'Signed out' });
  const { current, next } = req.body || {}; if (!checkPin(String(current), s.pinHash)) return res.status(400).json({ error: 'Current PIN is wrong' });
  if (!/^\d{4,8}$/.test(String(next))) return res.status(400).json({ error: 'PIN must be 4 to 8 digits' });
  store.update('staff', s.id, { pinHash: hashPin(String(next)) }); res.json({ ok: true });
});

app.post('/api/rpc/:method', (req, res) => {
  const user = readSession(req.headers.cookie); if (!user) return res.status(401).json({ error: 'Signed out' });
  const name = req.params.method as MethodName;
  if (!(name in methods)) return res.status(404).json({ error: 'Unknown action' });
  if (DENY[user.role]?.test(name)) return res.status(403).json({ error: 'Your role cannot do this' });
  try {
    const out = store.tx(() => call(store, name, req.body));
    res.json({ data: out });
    if (/^(appointments\.save|billing\.(create|pay)|po\.send|reminders\.sendNow|messages\.(send|retry))/.test(name)) tick();
  } catch (e: any) { res.status(400).json({ error: e?.message || 'Something went wrong' }); }
});

/* ---------- static web app ---------- */
const web = resolve(process.env.WEB_DIR || fileURLToPath(new URL('../../web/dist', import.meta.url)));
if (existsSync(web)) {
  app.use(express.static(web, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(web, 'index.html')));
}

/* ---------- scheduler ---------- */
let running = false;
async function tick() {
  if (running) return; running = true;
  try {
    const live = store.getSettings().whatsapp.mode === 'live';
    store.tx(() => scanAutomations(store));
    const r = await processOutbox(store, live ? cloudSender(store) : simulatedSender);
    if (!live) {
      // simulated delivery receipts so the log behaves like production
      for (const m of store.list('messages').filter(m => m.direction === 'out' && (m.status === 'sent' || m.status === 'delivered') && m.providerId?.startsWith('sim.'))) {
        const age = Date.now() - new Date(m.sentAt || m.scheduledAt).getTime();
        if (m.status === 'sent' && age > 20000) messages.status(store, { providerId: m.providerId!, status: 'delivered' });
        else if (m.status === 'delivered' && age > 90000 && m.id.charCodeAt(m.id.length - 1) % 3) messages.status(store, { providerId: m.providerId!, status: 'read' });
      }
    }
    if (r.due) console.log(`[outbox] due ${r.due}, sent ${r.sent}, failed ${r.failed}`);
  } catch (e) { console.error('[scheduler]', e); } finally { running = false; }
}
setInterval(tick, 60_000); setTimeout(tick, 3000);

/* ---------- nightly backup ---------- */
setInterval(() => {
  const d = new Date(); if (d.getUTCHours() !== 20 || d.getUTCMinutes() > 0) return; // 01:30 IST
  mkdirSync(join(DATA, 'backups'), { recursive: true });
  try { store.backup(join(DATA, 'backups', `supervets-${d.toISOString().slice(0, 10)}.db`)); } catch (e) { console.error('[backup]', e); }
}, 60_000);

app.listen(PORT, () => console.log(`SuperVets Care running on http://localhost:${PORT}`));
