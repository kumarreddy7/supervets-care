# SuperVets Care – System Design

Version 1.0 · November 2026

## 1. Purpose

SuperVets Care is the clinic's own practice management app. It replaces the daily-use parts of the current portal with a faster, simpler tool that works the same on a phone, a tablet at the front desk and a desktop in the consulting room, and adds what the current setup lacks:

- WhatsApp messages that go out on their own: appointment reminders, vaccine reminders, visit follow-ups, receipts and payment nudges.
- A real home dashboard with the numbers the clinic looks at every day.
- Inventory that actually drives reordering, with batches and expiry.
- Vendor management with purchase orders, receiving and payables.

The review of the current portal (490 screens, see `SuperVets_Portal_Feature_Reference.docx`) showed that most daily work happens in about 25 screens. The new app is built around those, and keeps the rest out of the way.

## 2. Goals and non-goals

**Goals**

1. Any common task in three taps or fewer from the dashboard.
2. Fully responsive from 320 px phones to 2560 px monitors. No sideways scrolling.
3. WhatsApp-first communication, with opt-in, opt-out, quiet hours and a full message log.
4. Stock that is always right: every sale, purchase, adjustment and expiry is a stock movement.
5. One codebase that runs as a hosted app (server + database) and as a self-contained demo.

**Non-goals for v1**

- Lab analyser integrations (IDEXX, Antech, DCU devices). Results are attached as files.
- E-commerce, accounting exports (Navision, YonYou), payment gateway links.
- Multi-clinic stock transfers. The data model has `clinicId` so this can come later.

## 3. Users and roles

| Role | Typical work | Access |
|---|---|---|
| Doctor | Consults, medical notes, vaccines, prescriptions | Clinical, own schedule, view billing |
| Front desk | Appointments, registration, billing, WhatsApp | Everything except settings and reports |
| Practice manager | Everything above plus stock, vendors, reports, settings | Full |

## 4. Architecture

```
            Phone / Tablet / Desktop browser (installable PWA)
                              │
                     React single-page app
              (routes, screens, responsive layout)
                              │  api client
              ┌───────────────┴────────────────┐
              │                                │
       HTTP transport                    Local transport
   (hosted: /api/rpc/*)           (demo: runs the same core
              │                     in the browser, data in
              ▼                     localStorage)
     Node.js server (Express)
       ├─ RPC router  ── calls ──►  @svc/core  (business logic, shared)
       ├─ Auth (staff PIN / password, signed session cookie)
       ├─ Scheduler (every 5 min): automations → outbox
       ├─ WhatsApp sender: outbox → Meta WhatsApp Cloud API
       └─ Webhook: delivery status + incoming replies
              │
          SQLite (WAL) ── upgrade path: PostgreSQL
```

**Why this shape**

- All business rules live once, in `core/`. The server and the offline demo both call the same functions, so behaviour never drifts.
- `core` talks to a small `Store` interface (`list`, `get`, `insert`, `update`, `remove`). The server implements it on SQLite; the demo implements it in memory with localStorage. Moving to PostgreSQL only means writing one more `Store`.
- SQLite in WAL mode comfortably handles a clinic of this size (about 150 invoices and 300 messages a month, 3,000 products). Daily file backup is a single copy.
- A single RPC endpoint (`POST /api/rpc/:method`) keeps the client and server in lock-step and avoids hand-writing dozens of REST routes.

## 5. Data model

| Entity | Key fields |
|---|---|
| Staff | name, role, phone, colour, active |
| Client | name, phone (E.164), email, address, WhatsApp opt-in, opt-in date, tags, balance |
| Pet | client, name, species, breed, sex, date of birth, colour, weight, microchip, neutered, status |
| Appointment | pet, client, doctor, start, duration, type, status, reason, reminder flags |
| Visit | pet, doctor, date, complaint, SOAP (subjective, objective, assessment, plan), vitals, follow-up date |
| Vaccination | pet, vaccine, given on, next due, batch, doctor |
| Reminder | pet, client, kind (vaccine, follow-up, deworming, custom), due date, status, source |
| Product | SKU, name, category, unit, price, cost, tax %, stock, reorder level, reorder qty, preferred vendor, tracks expiry |
| Batch | product, batch no, expiry, quantity |
| Stock movement | product, quantity (+/-), reason (sale, purchase, adjustment, damage, expired, return), reference, staff |
| Vendor | name, contact, phone, email, GSTIN, payment terms, lead time, rating |
| Purchase order | vendor, status (draft, sent, partly received, received, cancelled), dates, lines, total, paid |
| Invoice | client, pet, visit, lines, subtotal, tax, discount, total, paid, status |
| Payment | invoice, amount, method (cash, UPI, card, bank), date |
| Message template | key, category (utility / marketing), language, body with `{{variables}}`, Meta template name |
| Automation | key, enabled, timing (e.g. 24 h before), template |
| Message | client, phone, template, rendered text, status (queued, sent, delivered, read, failed, replied), scheduled time, related record, direction |
| Notification | in-app alert for staff (low stock, failed message, client reply) |

## 6. WhatsApp design

### 6.1 Channel

Meta WhatsApp Cloud API, called directly from the server (no middleman fees). An official Business Solution Provider (Gupshup, Interakt, AiSensy, WATI) can be swapped in behind the same `WhatsAppSender` interface if the clinic prefers one.

Setup the clinic does once: a Meta Business account, a WhatsApp Business phone number, a permanent access token, and approval of the message templates listed below. Credentials are entered in Settings and stored only on the server.

### 6.2 Rules

- Messages the clinic starts must use pre-approved templates. Free-form text is allowed only within 24 hours of the client's last message.
- Only clients with WhatsApp opt-in receive automated messages. Opt-in is captured at registration (checkbox, date stored).
- Replying **STOP** opts the client out immediately; **START** opts back in.
- Replying **1** or **YES** to an appointment reminder marks the appointment confirmed; **2** asks the front desk to call back.
- Quiet hours (default 9 pm to 9 am IST): messages due in that window wait until 9 am.
- De-duplication: one message per automation per related record, ever.
- Failed sends retry 3 times (5 min, 30 min, 2 h), then raise a staff notification.

### 6.3 Automations (v1)

| Automation | Trigger | Default timing | Template |
|---|---|---|---|
| Booking confirmation | Appointment created | Immediately | `appointment_booked` |
| Appointment reminder | Upcoming appointment | 24 h before, and 2 h before | `appointment_reminder` |
| Vaccine due | Vaccination next-due date | 7 days before, and on the day | `vaccine_due` |
| Overdue vaccine | Vaccine not given | 7 days after due | `vaccine_overdue` |
| Visit follow-up | Visit completed with follow-up date | On follow-up date, 10 am | `visit_followup` |
| Post-visit check-in | Visit completed | 3 days after | `post_visit_checkin` |
| Receipt | Payment recorded | Immediately | `payment_receipt` |
| Payment due | Invoice unpaid | 7 days after invoice | `payment_due` |
| Pet birthday | Pet date of birth | On the day, 10 am | `pet_birthday` (marketing) |
| Purchase order to vendor | PO marked sent | Immediately | `purchase_order` |
| Low stock alert to manager | Stock falls below reorder level | Daily digest, 6 pm | `low_stock_digest` |

### 6.4 Flow

```
event or schedule ─► core.automations.scan() ─► Message(status=queued, scheduledAt)
scheduler tick (5 min) ─► due + not quiet hours ─► WhatsAppSender.send()
   ├─ ok   ─► status=sent, wamid stored
   └─ fail ─► retry policy ─► after 3 fails: status=failed + staff notification
Meta webhook ─► statuses: delivered / read / failed
             ─► incoming text: STOP / START / 1 / 2 / free text ─► Message(direction=in) + notification
```

## 7. Inventory and vendor design

- Every change to stock is a **stock movement**. Product stock is the sum of movements, cached on the product for speed.
- Sales from invoices deduct stock automatically, oldest-expiry batch first (FEFO).
- **Reorder suggestions**: products at or below reorder level, quantity = reorder qty (or enough to reach 2× reorder level), grouped by preferred vendor. One click turns a group into a draft PO.
- **Purchase order lifecycle**: draft → sent (WhatsApp/email to vendor) → partly received → received. Receiving captures batch number and expiry per line and creates purchase movements.
- **Payables**: each PO has a due date from vendor payment terms; vendor page shows outstanding and overdue amounts.
- **Expiry**: batches expiring within 60 days are flagged; expired batches can be written off in one step (creates `expired` movements).
- **Stock count**: enter counted quantity, the app creates the difference as an adjustment with a reason.

## 8. Dashboard

Top row cards: today's appointments (with checked-in count), revenue today and this month, outstanding dues, low-stock items, WhatsApp messages sent today with delivery rate.

Below: today's schedule as a timeline per doctor with status chips; reminders due this week; low stock list with "create PO"; revenue for the last 30 days; recent WhatsApp activity and client replies.

## 9. UX and responsive design

- **Layout**: desktop uses a fixed sidebar; tablets (768–1199 px) use a slim icon rail; phones use a bottom tab bar (Home, Schedule, Clients, Stock, More) and a top bar with search.
- **Tables** turn into stacked cards below 768 px. Forms become a single column. Dialogs become bottom sheets on phones.
- **Touch**: all targets at least 44 px; primary action always reachable with the thumb.
- **Look**: calm off-white surfaces, deep teal brand colour, warm coral accent for alerts, generous spacing, one typeface (Plus Jakarta Sans), soft 12–16 px radii, subtle shadows. Status uses colour plus text, never colour alone.
- **Accessibility**: WCAG AA contrast, visible focus rings, labels on every input, keyboard navigation on desktop.
- **Speed**: global search (clients, pets, phone numbers, products) from every screen; recently viewed items.
- **PWA**: installable on Android and iOS home screens, works full-screen.

## 10. Security and privacy

- Staff sign in with their own account; sessions in signed, HTTP-only cookies; idle timeout 12 h.
- Role checks on every RPC method on the server.
- WhatsApp token and webhook secret only in server settings; webhook requests verified with the app secret signature.
- Client phone numbers and medical data never leave the server except to Meta when a message is sent.
- Daily database backup with 30-day retention.

## 11. Delivery plan

| Phase | Scope |
|---|---|
| 1 (this build) | Dashboard, clients and pets, appointments, visits and vaccines, billing, inventory, vendors and POs, WhatsApp automations, templates, log, settings, responsive UI, demo mode |
| 2 | Connect the live WhatsApp number and get templates approved; import clients, pets and products from the current portal (CSV exports); staff accounts |
| 3 | Lab file attachments, prescriptions PDF, inpatient / boarding, reports pack, browser push notifications for staff |

## 12. Running it

See `README.md` in the project root.
