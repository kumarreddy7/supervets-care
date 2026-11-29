# SuperVets Care

Clinic software for SuperVets Pet Clinic and Spa: appointments, patient records, billing, inventory, vendors and purchase orders, reports, and WhatsApp reminders and follow-ups that go out on their own.

Works on phones, tablets and desktops. On a phone the menu sits at the bottom of the screen and forms open as bottom sheets; on a tablet the menu collapses to an icon rail; on a desktop you get the full sidebar.

## What's inside

| Area | What it does |
| --- | --- |
| Home | Today's numbers, today's schedule, 30-day revenue, things that need attention, reminders, low stock, WhatsApp activity |
| Schedule | Day board by doctor (list on phones), booking with clash check, check-in → consult → done, no-show |
| Clients and pets | Search by name, pet or mobile; WhatsApp consent per client; pet record with SOAP notes, vitals, vaccines, reminders, bills |
| Billing | Bills from a visit or vaccine in one tap, GST per line, discounts, part payments, receipts on WhatsApp, print |
| Reminders | Vaccines and follow-ups grouped by overdue / today / this week; send a WhatsApp now in bulk; mark done |
| WhatsApp | 13 automations you can switch on or off, chat view per client, full message log with retry and cancel, template editor with a phone preview |
| Inventory | Stock levels, reorder points, batches and expiry (sold earliest-expiry first), stock counts, write-offs, movement history |
| Vendors | Supplier book, reorder suggestions grouped by vendor, purchase orders sent on WhatsApp, receiving with batch and expiry, payables |
| Reports | Revenue by month, categories, top sellers, doctors, unpaid bills by age, payment methods, species mix |
| Settings | Clinic details, WhatsApp connection, quiet hours, team and roles, PIN change |

Roles: **Practice manager** (everything), **Doctor** (no settings, voids or vendor payments), **Front desk** (as doctor, and no reports).

## Run it

Needs Node.js 22.5 or later (uses the built-in SQLite).

```bash
npm install
npm run build          # builds the web app into web/dist
npm start              # starts the server on http://localhost:8080
```

On first start an empty database is filled with sample data so you can try everything. Every team member's PIN is `1234` until changed (Settings → Your PIN). Start with `SEED_DEMO=false` for an empty clinic.

For development, run `npm run dev:server` and `npm run dev` in two terminals and open http://localhost:5173.

### Single-file demo

`npm run build:demo` produces `web/dist-demo/index.html`, a self-contained copy that runs entirely in the browser with sample data and simulated WhatsApp. Use the menu under your name to switch roles or reset the data.

## Settings on the server

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | HTTP port | `8080` |
| `DATA_DIR` | Where the database and nightly backups live | `./data` |
| `SESSION_SECRET` | Signs login cookies. **Set a long random value in production.** | random at each start |
| `DEFAULT_PIN` | PIN given to staff when the database is first created | `1234` |
| `SEED_DEMO` | `false` to start with an empty clinic | `true` |
| `WA_ACCESS_TOKEN` | WhatsApp Cloud API permanent token | none |
| `WA_PHONE_NUMBER_ID` | Phone number ID, if not entered in Settings | none |
| `WA_VERIFY_TOKEN` | Any string; must match the webhook setup in Meta | none |
| `WA_APP_SECRET` | Meta app secret, used to check webhook signatures | none |
| `WEB_DIR` | Override where the built web app is served from | `web/dist` |

Backups: a copy of the database is written to `DATA_DIR/backups` every night at 1:30 am IST.

## Connecting WhatsApp

Until this is done the app runs in practice mode: messages are created, scheduled and shown as delivered, but nothing reaches clients.

1. In Meta Business Suite create (or open) a WhatsApp Business account and add the clinic number.
2. In developers.facebook.com create an app of type Business and add the WhatsApp product.
3. Create a system user with a permanent token that has `whatsapp_business_messaging` and `whatsapp_business_management`. Put it in `WA_ACCESS_TOKEN`.
4. Copy the Phone number ID and WhatsApp Business account ID into Settings → WhatsApp Business.
5. Webhook: callback URL `https://<your-domain>/api/whatsapp/webhook`, verify token = `WA_VERIFY_TOKEN`. Subscribe to `messages`. Set `WA_APP_SECRET`.
6. Submit the templates listed under WhatsApp → Templates in WhatsApp Manager, using the same names (for example `appointment_reminder_v1`) and named variables (`{{client}}`, `{{pet}}`, …). Utility templates are usually approved within minutes.
7. Switch Settings → Sending mode to **Live**.

How sending works:

- Automations are checked every minute. Each message has a de-duplication key, so nothing is sent twice.
- Nothing is sent between 9 pm and 9 am (changeable). Messages due in that window wait until morning.
- Failed sends retry after 5 minutes, 30 minutes and 2 hours, then the team gets a notification.
- Free-text replies are only allowed within 24 hours of the client's last message, as WhatsApp requires; otherwise use a template.
- Client replies: **STOP** opts out (and cancels anything scheduled), **START** opts back in, **1** or **YES** confirms the next appointment. Any other reply shows up in Chats and as a notification.
- Only clients with WhatsApp consent receive messages.

## Project layout

```
core/     business logic shared by the server and the demo (no framework)
server/   Express API, SQLite storage, scheduler, WhatsApp Cloud API
web/      React app (Vite, Tailwind)
docs/     SYSTEM_DESIGN.md: architecture, data model, automations, roadmap
```

## Deploying

Any host that runs Node works (a small VPS, Railway, Render, Fly). Keep `DATA_DIR` on persistent storage, put the app behind HTTPS (needed for the WhatsApp webhook), and set `SESSION_SECRET`.

```bash
npm ci && npm run build
SESSION_SECRET=... WA_ACCESS_TOKEN=... WA_VERIFY_TOKEN=... WA_APP_SECRET=... DATA_DIR=/var/lib/supervets npm start
```
