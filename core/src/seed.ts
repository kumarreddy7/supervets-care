import type { Snapshot } from './store';
import type { Appointment, ApptType, Client, Invoice, Message, Product, PurchaseOrder, Reminder, Staff, Vaccination, Vendor, Visit, PayMethod, StockMove } from './types';
import { DEFAULT_AUTOMATIONS, DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from './defaults';
import { addDays, atLocal, money, render, round2, ymd } from './util';

/** Deterministic random numbers so the demo looks the same on every load. */
function rng(seed = 42) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); }

const FIRST = ['Aarav', 'Diya', 'Rohan', 'Ananya', 'Vikram', 'Isha', 'Kabir', 'Meera', 'Arjun', 'Sneha', 'Rahul', 'Pooja', 'Aditya', 'Kavya', 'Nikhil', 'Riya', 'Siddharth', 'Neha', 'Karan', 'Tanvi', 'Harsh', 'Aditi', 'Varun', 'Nisha', 'Manish', 'Shreya', 'Yash', 'Priyanka', 'Dev', 'Anjali', 'Sameer', 'Lakshmi', 'Farhan', 'Zoya', 'Gaurav', 'Sana', 'Rajesh', 'Swati', 'Omkar', 'Bhavna'];
const LAST = ['Mehta', 'Shah', 'Iyer', 'Reddy', 'Kulkarni', 'Nair', 'Desai', 'Joshi', 'Patil', 'Rao', 'Kapoor', 'Menon', 'Bhat', 'Gupta', 'Sawant', 'Pillai', 'Chopra', 'Shetty', 'Khan', 'Fernandes'];
const DOGS = ['Bruno', 'Max', 'Coco', 'Simba', 'Leo', 'Bella', 'Rocky', 'Luna', 'Tiger', 'Sheru', 'Oreo', 'Daisy', 'Buddy', 'Milo', 'Zara', 'Shorty', 'Charlie', 'Pepper', 'Toffee', 'Rani'];
const CATS = ['Mittens', 'Kitty', 'Snowy', 'Ginger', 'Shadow', 'Pumpkin', 'Misty', 'Biscuit', 'Cleo', 'Momo'];
const DOG_BREEDS = ['Labrador Retriever', 'Golden Retriever', 'German Shepherd', 'Beagle', 'Shih Tzu', 'Pug', 'Indie', 'Dachshund Miniature', 'Rottweiler', 'Husky', 'Lhasa Apso', 'Cocker Spaniel'];
const CAT_BREEDS = ['Persian', 'Indian Domestic', 'Siamese', 'Maine Coon', 'British Shorthair'];
const AREAS = ['Andheri West', 'Bandra', 'Powai', 'Juhu', 'Goregaon', 'Malad', 'Versova', 'Santacruz', 'Khar', 'Lokhandwala'];
const COMPLAINTS = ['Not eating since 2 days', 'Vomiting', 'Itching and hair loss', 'Limping on hind leg', 'Ear infection', 'Loose motion', 'Annual check-up', 'Skin rash', 'Cough and sneezing', 'Eye discharge', 'Tick infestation', 'Swelling on paw', 'Dental tartar', 'Weight loss'];
const ASSESS: Record<string, string> = { 'Not eating since 2 days': 'Gastritis', 'Vomiting': 'Acute gastroenteritis', 'Itching and hair loss': 'Allergic dermatitis', 'Limping on hind leg': 'Soft tissue injury', 'Ear infection': 'Otitis externa', 'Loose motion': 'Enteritis', 'Annual check-up': 'Healthy', 'Skin rash': 'Pyoderma', 'Cough and sneezing': 'Upper respiratory infection', 'Eye discharge': 'Conjunctivitis', 'Tick infestation': 'Ectoparasites', 'Swelling on paw': 'Interdigital cyst', 'Dental tartar': 'Periodontal disease stage 1', 'Weight loss': 'Under investigation' };

type P = Omit<Product, 'id' | 'createdAt' | 'stock' | 'active'> & { stock: number };
const PRODUCTS: P[] = [
  // services
  ...([['Consultation', 'Consultation', 500], ['Follow-up consultation', 'Consultation', 300], ['Emergency consultation', 'Consultation', 1200], ['Home visit', 'Consultation', 1500],
    ['Vaccination fee', 'Procedures', 200], ['Wound dressing', 'Procedures', 450], ['IV fluid therapy', 'Procedures', 900], ['Spay (female dog)', 'Surgery', 9500], ['Neuter (male dog)', 'Surgery', 7000],
    ['Cat spay', 'Surgery', 6500], ['Dental scaling', 'Surgery', 4500], ['Full grooming (small)', 'Grooming & Spa', 1200], ['Full grooming (large)', 'Grooming & Spa', 1800], ['Medicated bath', 'Grooming & Spa', 800],
    ['Nail clipping', 'Grooming & Spa', 250], ['CBC', 'Lab tests', 650], ['LFT + KFT', 'Lab tests', 1400], ['Skin cytology', 'Lab tests', 500], ['Thyroid profile', 'Lab tests', 1600], ['X-ray (one view)', 'Imaging', 900],
    ['Abdominal ultrasound', 'Imaging', 1800], ['Boarding per day (dog)', 'Boarding', 900], ['Boarding per day (cat)', 'Boarding', 700]] as [string, string, number][])
    .map(([name, category, price], i) => ({ sku: 'SV' + (100 + i), name, category, unit: 'service', kind: 'service' as const, price, cost: 0, taxRate: 18, stock: 0, reorderLevel: 0, reorderQty: 0, tracksExpiry: false })),
  // goods: [name, category, unit, price, cost, stock, reorder, reorderQty, vendorIdx, expiry]
  ...([['Nobivac DHPPi + L', 'Vaccines', 'dose', 750, 420, 18, 10, 30, 0, 1], ['Rabisin anti-rabies', 'Vaccines', 'dose', 450, 210, 6, 10, 30, 0, 1], ['Nobivac Tricat', 'Vaccines', 'dose', 1100, 640, 4, 5, 15, 0, 1],
    ['Nobivac KC (kennel cough)', 'Vaccines', 'dose', 900, 520, 9, 5, 10, 0, 1], ['Drontal Plus (dog) tab', 'Dewormers', 'tab', 220, 120, 64, 30, 100, 4, 1], ['Drontal cat tab', 'Dewormers', 'tab', 190, 95, 12, 20, 60, 4, 1],
    ['Fenbendazole suspension 90 ml', 'Dewormers', 'bottle', 260, 140, 7, 6, 12, 4, 1], ['NexGard 10-25 kg', 'Tick & flea', 'chew', 1050, 760, 22, 12, 36, 1, 1], ['NexGard 4-10 kg', 'Tick & flea', 'chew', 920, 660, 5, 12, 36, 1, 1],
    ['Bravecto 20-40 kg', 'Tick & flea', 'chew', 3400, 2600, 3, 4, 10, 1, 1], ['Frontline Plus spray 100 ml', 'Tick & flea', 'bottle', 1450, 980, 0, 3, 6, 1, 1], ['Amoxyclav 250 mg tab', 'Medicines', 'tab', 32, 14, 140, 60, 200, 5, 1],
    ['Metronidazole 200 mg tab', 'Medicines', 'tab', 9, 3.5, 210, 80, 300, 5, 1], ['Meloxicam oral 10 ml', 'Medicines', 'bottle', 380, 210, 5, 5, 12, 5, 1], ['Ondansetron inj 2 ml', 'Medicines', 'vial', 45, 18, 38, 20, 60, 5, 1],
    ['Ceftriaxone 500 mg inj', 'Medicines', 'vial', 85, 38, 26, 20, 60, 5, 1], ['Ringer lactate 500 ml', 'Medicines', 'bottle', 120, 62, 14, 24, 48, 3, 1], ['Dextrose normal saline 500 ml', 'Medicines', 'bottle', 110, 58, 30, 24, 48, 3, 1],
    ['Otic ear drops 15 ml', 'Medicines', 'bottle', 340, 190, 11, 6, 12, 5, 1], ['Eye drops (Tobramycin)', 'Medicines', 'bottle', 160, 82, 3, 6, 12, 5, 1], ['Liv-52 Pet drops', 'Supplements', 'bottle', 210, 120, 19, 8, 20, 2, 1],
    ['Calcium syrup 200 ml', 'Supplements', 'bottle', 320, 175, 16, 8, 20, 2, 1], ['Omega-3 skin & coat 200 ml', 'Supplements', 'bottle', 680, 410, 8, 6, 12, 2, 1], ['Probiotic sachet', 'Supplements', 'sachet', 45, 21, 90, 40, 120, 2, 1],
    ['Royal Canin Maxi Adult 4 kg', 'Food', 'bag', 3450, 2850, 6, 4, 8, 6, 1], ['Royal Canin Mini Puppy 2 kg', 'Food', 'bag', 1850, 1490, 2, 4, 8, 6, 1], ['Royal Canin Recovery can', 'Food', 'can', 260, 195, 24, 12, 24, 6, 1],
    ['Hill\'s i/d can', 'Food', 'can', 310, 235, 10, 12, 24, 6, 1], ['Whiskas adult 1.2 kg', 'Food', 'bag', 520, 410, 9, 6, 12, 6, 1], ['Medicated shampoo 200 ml', 'Grooming', 'bottle', 560, 310, 13, 6, 12, 7, 1],
    ['Tick shampoo 200 ml', 'Grooming', 'bottle', 420, 240, 4, 6, 12, 7, 1], ['E-collar size M', 'Accessories', 'pc', 450, 220, 6, 4, 10, 7, 0], ['Nylon leash', 'Accessories', 'pc', 380, 170, 11, 5, 10, 7, 0],
    ['Syringe 2 ml', 'Consumables', 'pc', 6, 2.2, 340, 200, 500, 3, 1], ['Syringe 5 ml', 'Consumables', 'pc', 8, 2.9, 160, 200, 500, 3, 1], ['IV cannula 22G', 'Consumables', 'pc', 45, 18, 48, 30, 100, 3, 1],
    ['Surgical gloves (pair)', 'Consumables', 'pair', 25, 9, 120, 100, 300, 3, 1], ['Cotton roll 500 g', 'Consumables', 'roll', 180, 95, 5, 4, 10, 3, 0], ['Crepe bandage 4 inch', 'Consumables', 'pc', 70, 32, 18, 10, 30, 3, 0],
    ['Oxygen cylinder refill', 'Consumables', 'refill', 0, 650, 1, 1, 2, 8, 0]] as [string, string, string, number, number, number, number, number, number, number][])
    .map(([name, category, unit, price, cost, stock, reorderLevel, reorderQty, v, exp], i) => ({ sku: 'SV' + (500 + i), name, category, unit, kind: 'good' as const, price, cost, taxRate: category === 'Food' ? 12 : category === 'Vaccines' || category === 'Medicines' ? 12 : 18, stock, reorderLevel, reorderQty, vendorId: 've' + v, tracksExpiry: !!exp })),
];

const VENDORS: Omit<Vendor, 'id' | 'createdAt'>[] = [
  { name: 'K.K. Pharma', contactPerson: 'Mr. Kishore', phone: '+919820000101', email: 'orders@kkpharma.example', gstin: '27AAACK1234A1Z5', address: 'Dadar, Mumbai', paymentTermsDays: 30, leadTimeDays: 3, rating: 5, active: true, categories: ['Vaccines'] },
  { name: 'Gupta Distributors', contactPerson: 'Anil Gupta', phone: '+919820000102', email: 'anil@guptadist.example', gstin: '27AABCG2345B1Z6', address: 'Masjid Bunder, Mumbai', paymentTermsDays: 21, leadTimeDays: 2, rating: 4, active: true, categories: ['Tick & flea'] },
  { name: 'Elpee Enterprises', contactPerson: 'Leena P.', phone: '+919820000103', email: 'sales@elpee.example', address: 'Andheri East, Mumbai', paymentTermsDays: 15, leadTimeDays: 2, rating: 4, active: true, categories: ['Supplements'] },
  { name: 'Excel Enterprise', contactPerson: 'Sunil', phone: '+919820000104', email: 'excel.ent@example.com', address: 'Kurla, Mumbai', paymentTermsDays: 30, leadTimeDays: 4, rating: 3, active: true, categories: ['Consumables', 'Medicines'] },
  { name: 'Atinav Enterprise', contactPerson: 'Navin', phone: '+919820000105', address: 'Thane', paymentTermsDays: 30, leadTimeDays: 5, rating: 4, active: true, categories: ['Dewormers'] },
  { name: 'Lab Requisites Co.', contactPerson: 'Farida', phone: '+919820000106', email: 'farida@labreq.example', address: 'Vile Parle, Mumbai', paymentTermsDays: 45, leadTimeDays: 3, rating: 4, active: true, categories: ['Medicines'] },
  { name: 'PetFood Wholesale', contactPerson: 'Rakesh', phone: '+919820000107', email: 'rakesh@petfood.example', address: 'Bhiwandi', paymentTermsDays: 7, leadTimeDays: 2, rating: 5, active: true, categories: ['Food'] },
  { name: 'Groom Supplies', contactPerson: 'Tina', phone: '+919820000108', address: 'Malad West, Mumbai', paymentTermsDays: 30, leadTimeDays: 6, rating: 3, active: true, categories: ['Grooming', 'Accessories'] },
  { name: 'Capron Gas', contactPerson: 'Depot', phone: '+919820000109', address: 'Jogeshwari', paymentTermsDays: 15, leadTimeDays: 1, rating: 4, active: true, categories: ['Gas'] },
];

const STAFF: Omit<Staff, 'createdAt'>[] = [
  { id: 'st1', name: 'Dr D Sravya P M', role: 'doctor', phone: '+919800000001', color: '#0f766e', active: true },
  { id: 'st2', name: 'Dr S. Sai Srinivas', role: 'doctor', phone: '+919800000002', color: '#7c3aed', active: true },
  { id: 'st3', name: 'Priya Nair', role: 'frontdesk', phone: '+919800000003', color: '#ea580c', active: true },
  { id: 'st4', name: 'Nisha Rao', role: 'manager', phone: '+919800000004', color: '#2563eb', active: true },
];

export function buildSeed(now = new Date()): Snapshot {
  const r = rng(7); const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const created = (d: Date) => d.toISOString();
  const tz = 'Asia/Kolkata';
  const snap: Snapshot = { staff: [], clients: [], pets: [], appointments: [], visits: [], vaccinations: [], reminders: [], products: [], batches: [], moves: [],
    vendors: [], pos: [], invoices: [], payments: [], templates: [], automations: [], messages: [], notifications: [], settings: { ...DEFAULT_SETTINGS } };
  const longAgo = created(addDays(now, -200));
  snap.staff = STAFF.map(s => ({ ...s, createdAt: longAgo }));
  snap.vendors = VENDORS.map((v, i) => ({ ...v, id: 've' + i, createdAt: longAgo }));
  snap.templates = DEFAULT_TEMPLATES.map((t, i) => ({ ...t, id: 'tp' + i, createdAt: longAgo }));
  snap.automations = DEFAULT_AUTOMATIONS.map((a, i) => ({ ...a, id: 'au' + i, createdAt: longAgo }));
  snap.products = PRODUCTS.map((p, i) => ({ ...p, id: 'pr' + i, active: true, createdAt: longAgo }));
  // batches with expiries for goods that track expiry
  snap.products.filter(p => p.kind === 'good').forEach((p, i) => {
    if (p.stock <= 0) return;
    if (p.tracksExpiry) {
      const a = Math.ceil(p.stock * 0.4), b = p.stock - a;
      const near = i % 6 === 0 ? 25 : i % 9 === 0 ? -5 : 120 + Math.floor(r() * 300);
      snap.batches.push({ id: 'b' + i + 'a', productId: p.id, batchNo: 'B' + (2400 + i), expiry: ymd(addDays(now, near)), qty: a, createdAt: longAgo });
      if (b > 0) snap.batches.push({ id: 'b' + i + 'b', productId: p.id, batchNo: 'B' + (2500 + i), expiry: ymd(addDays(now, 300 + Math.floor(r() * 200))), qty: b, createdAt: longAgo });
    }
    snap.moves.push({ id: 'mo' + i, productId: p.id, qty: p.stock, reason: 'opening', note: 'Opening stock', createdAt: longAgo } as StockMove);
  });

  // clients and pets
  for (let i = 0; i < 64; i++) {
    const first = FIRST[i % FIRST.length], last = LAST[(i * 7) % LAST.length];
    const joined = addDays(now, -Math.floor(r() * 190) - 2);
    const c: Client = { id: 'c' + i, firstName: first, lastName: last, phone: '+9198' + String(20000000 + Math.floor(r() * 79999999)).padStart(8, '0'),
      email: i % 4 === 0 ? undefined : `${first.toLowerCase()}.${last.toLowerCase()}@example.com`, address: `${10 + i}, ${pick(AREAS)}`, city: 'Mumbai',
      whatsappOptIn: i % 9 !== 0, optInAt: created(joined), tags: i % 11 === 0 ? ['VIP'] : [], createdAt: created(joined) };
    snap.clients.push(c);
    const n = r() < 0.25 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const isCat = r() < 0.3;
      const dob = ymd(addDays(now, -Math.floor(120 + r() * 3600)));
      snap.pets.push({ id: `p${i}_${k}`, clientId: c.id, name: isCat ? pick(CATS) : pick(DOGS), species: isCat ? 'Cat' : 'Dog', breed: isCat ? pick(CAT_BREEDS) : pick(DOG_BREEDS),
        sex: r() < 0.5 ? 'Male' : 'Female', dob, color: pick(['Black', 'Brown', 'White', 'Golden', 'Bicolor', 'Grey', 'Tan']), weightKg: isCat ? round2(3 + r() * 3) : round2(5 + r() * 30),
        neutered: r() < 0.5, status: 'active', microchip: r() < 0.3 ? '9000' + Math.floor(r() * 1e11) : undefined, createdAt: c.createdAt });
    }
  }
  // make one pet's birthday today so the birthday automation has something to show
  snap.pets[3].dob = ymd(addDays(now, -365 * 4)).slice(0, 4) + ymd(now).slice(4);

  const services = snap.products.filter(p => p.kind === 'service');
  const goods = snap.products.filter(p => p.kind === 'good' && p.price > 0);
  const svc = (name: string) => services.find(s => s.name === name)!;
  let invNo = 1000;
  const doctors = snap.staff.filter(s => s.role === 'doctor');
  const methods: PayMethod[] = ['UPI', 'UPI', 'Cash', 'Card', 'UPI', 'Bank transfer'];

  // past 200 days of visits
  for (let d = 200; d >= 1; d--) {
    const day = addDays(now, -d); const nVisits = Math.floor(2 + r() * 5);
    for (let v = 0; v < nVisits; v++) {
      const pet = pick(snap.pets); if (pet.createdAt > created(day)) continue;
      const doc = pick(doctors); const hour = 10 + Math.floor(r() * 9); const at = atLocal(ymd(day, tz), hour, pick([0, 15, 30, 45]));
      const complaint = pick(COMPLAINTS); const id = `v${d}_${v}`;
      const appt: Appointment = { id: `ap${d}_${v}`, petId: pet.id, clientId: pet.clientId, staffId: doc.id, start: at.toISOString(), durationMin: 20, type: complaint === 'Annual check-up' ? 'Vaccination' : 'Consultation', status: 'completed', reason: complaint, createdAt: created(addDays(at, -1)) };
      snap.appointments.push(appt);
      const visit: Visit = { id, petId: pet.id, clientId: pet.clientId, staffId: doc.id, appointmentId: appt.id, date: at.toISOString(), complaint,
        subjective: `Owner reports ${complaint.toLowerCase()}.`, objective: 'Alert and responsive. Mucous membranes pink and moist. CRT < 2 sec.', assessment: ASSESS[complaint], plan: 'Medication as prescribed. Review if no improvement.',
        vitals: { weightKg: pet.weightKg, tempF: round2(100.5 + r() * 2), heartRate: Math.floor(80 + r() * 60), respRate: Math.floor(18 + r() * 14) },
        followUpDate: r() < 0.25 ? ymd(addDays(at, 5 + Math.floor(r() * 10))) : undefined, createdAt: at.toISOString() };
      snap.visits.push(visit);
      if (visit.followUpDate) snap.reminders.push({ id: 'rf' + id, petId: pet.id, clientId: pet.clientId, kind: 'followup', title: `Follow-up: ${complaint}`, dueDate: visit.followUpDate, status: visit.followUpDate < ymd(now) && r() < 0.93 ? 'done' : 'pending', sourceId: id, createdAt: at.toISOString() });
      const lines = [{ productId: svc(r() < 0.8 ? 'Consultation' : 'Follow-up consultation').id, description: '', qty: 1, price: 0, taxRate: 18 }];
      if (r() < 0.35) lines.push({ productId: pick(services.filter(s => s.category === 'Lab tests' || s.category === 'Grooming & Spa' || s.category === 'Procedures')).id, description: '', qty: 1, price: 0, taxRate: 18 });
      const ng = Math.floor(r() * 3); for (let g = 0; g < ng; g++) lines.push({ productId: pick(goods).id, description: '', qty: 1 + Math.floor(r() * 3), price: 0, taxRate: 12 });
      if (r() < 0.04) lines.push({ productId: pick(services.filter(s => s.category === 'Surgery')).id, description: '', qty: 1, price: 0, taxRate: 18 });
      const full = lines.map(l => { const p = snap.products.find(x => x.id === l.productId)!; return { ...l, description: p.name, price: p.price, taxRate: p.taxRate }; });
      const subtotal = round2(full.reduce((a, l) => a + l.qty * l.price, 0)); const tax = round2(full.reduce((a, l) => a + l.qty * l.price * l.taxRate / 100, 0));
      const total = round2(subtotal + tax); const unpaid = d < 40 && r() < 0.12; const partial = !unpaid && d < 60 && r() < 0.08;
      const paid = unpaid ? 0 : partial ? round2(total * 0.5) : total;
      const inv: Invoice = { id: 'i' + id, number: 'INV-' + ++invNo, clientId: pet.clientId, petId: pet.id, visitId: id, date: addDays(at, 0.02).toISOString(), lines: full, subtotal, tax, discount: 0, total, paid, status: paid >= total ? 'paid' : paid > 0 ? 'partial' : 'unpaid', createdAt: at.toISOString() };
      snap.invoices.push(inv); visit.invoiceId = inv.id;
      if (paid > 0) snap.payments.push({ id: 'pay' + id, invoiceId: inv.id, clientId: pet.clientId, amount: paid, method: pick(methods), date: inv.date, createdAt: inv.date });
      // outgoing messages history
      const c = snap.clients.find(x => x.id === pet.clientId)!;
      if (c.whatsappOptIn && d < 45) {
        const st = r() < 0.08 ? 'failed' : r() < 0.7 ? 'read' : 'delivered';
        const tpl = snap.templates.find(t => t.key === 'payment_receipt')!;
        if (paid > 0) snap.messages.push({ id: 'mr' + id, direction: 'out', clientId: c.id, toPhone: c.phone, templateKey: tpl.key, automationKey: 'payment_receipt',
          body: render(tpl.body, { client: c.firstName, amount: money(paid), method: 'UPI', invoice: inv.number, balance: money(total - paid), clinic: snap.settings.clinicName }),
          status: st as Message['status'], scheduledAt: inv.date, sentAt: inv.date, deliveredAt: st !== 'failed' ? inv.date : undefined, readAt: st === 'read' ? inv.date : undefined, error: st === 'failed' ? 'Recipient phone number not on WhatsApp' : undefined,
          attempts: 1, dedupeKey: 'payment_receipt:pay' + id, related: { type: 'payment', id: 'pay' + id }, createdAt: inv.date });
        const tpl2 = snap.templates.find(t => t.key === 'appointment_reminder')!;
        const rs = addDays(at, -1).toISOString();
        if (r() < 0.6) snap.messages.push({ id: 'ma' + id, direction: 'out', clientId: c.id, toPhone: c.phone, templateKey: tpl2.key, automationKey: 'appointment_reminder_24h',
          body: render(tpl2.body, { pet: pet.name, clinic: snap.settings.clinicName, date: new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(at), time: new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(at).toLowerCase(), doctor: doc.name }),
          status: 'read', scheduledAt: rs, sentAt: rs, deliveredAt: rs, readAt: rs, attempts: 1, dedupeKey: 'appointment_reminder_24h:' + appt.id, related: { type: 'appointment', id: appt.id }, createdAt: rs });
      }
    }
  }

  // vaccinations with next-due dates spread around today
  snap.pets.forEach((p, i) => {
    const vx = p.species === 'Cat' ? 'Tricat (FVRCP)' : 'DHPPi + L (annual)';
    const dueOffset = Math.floor(-8 + r() * 68); // -8 .. +60 days
    const given = ymd(addDays(now, dueOffset - 365));
    const v: Vaccination = { id: 'vx' + i, petId: p.id, clientId: p.clientId, vaccine: vx, givenOn: given, nextDue: ymd(addDays(now, dueOffset)), batch: 'B' + (2300 + i), staffId: pick(doctors).id, createdAt: created(addDays(now, dueOffset - 365)) };
    snap.vaccinations.push(v);
    snap.reminders.push({ id: 'rv' + i, petId: p.id, clientId: p.clientId, kind: 'vaccine', title: vx, dueDate: v.nextDue!, status: 'pending', sourceId: v.id, createdAt: v.createdAt } as Reminder);
    if (i % 3 === 0) {
      const v2: Vaccination = { id: 'vxr' + i, petId: p.id, clientId: p.clientId, vaccine: 'Anti-rabies', givenOn: given, nextDue: ymd(addDays(now, dueOffset + 3)), staffId: pick(doctors).id, createdAt: v.createdAt };
      snap.vaccinations.push(v2);
      snap.reminders.push({ id: 'rvr' + i, petId: p.id, clientId: p.clientId, kind: 'vaccine', title: 'Anti-rabies', dueDate: v2.nextDue!, status: 'pending', sourceId: v2.id, createdAt: v.createdAt } as Reminder);
    }
  });

  // appointments today and the next 7 days
  const todayYmd = ymd(now, tz); const nowHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now));
  const types: ApptType[] = ['Consultation', 'Vaccination', 'Follow-up', 'Grooming', 'Consultation', 'Lab', 'Dental'];
  for (let d = 0; d <= 7; d++) {
    const dayY = ymd(addDays(now, d), tz); const slots = d === 0 ? 9 : Math.floor(3 + r() * 6);
    const used = new Set<string>();
    for (let k = 0; k < slots; k++) {
      const doc = doctors[k % 2]; const hour = 10 + Math.floor(r() * 9); const min = pick([0, 20, 40]);
      const key = doc.id + hour + ':' + min; if (used.has(key)) continue; used.add(key);
      const start = atLocal(dayY, hour, min); const pet = snap.pets[(d * 11 + k * 5) % snap.pets.length];
      let status: Appointment['status'] = 'booked';
      if (d === 0) status = hour < nowHour - 1 ? (k % 5 === 0 ? 'no_show' : 'completed') : hour <= nowHour ? (k % 2 ? 'in_consult' : 'checked_in') : k % 3 === 0 ? 'confirmed' : 'booked';
      else if (k % 3 === 0) status = 'confirmed';
      snap.appointments.push({ id: `fa${d}_${k}`, petId: pet.id, clientId: pet.clientId, staffId: doc.id, start: start.toISOString(), durationMin: 20, type: pick(types), status,
        reason: pick(COMPLAINTS), checkedInAt: ['checked_in', 'in_consult', 'completed'].includes(status) ? addDays(start, -0.01).toISOString() : undefined, createdAt: created(addDays(now, -3)) });
    }
  }
  void todayYmd;

  // purchase orders
  const po = (n: number, vi: number, status: PurchaseOrder['status'], daysAgo: number, items: [number, number][], paidPct: number): PurchaseOrder => {
    const v = snap.vendors[vi]; const goodsAll = snap.products.filter(p => p.kind === 'good');
    const lines = items.map(([pi, q]) => ({ productId: goodsAll[pi].id, qty: q, unitCost: goodsAll[pi].cost, receivedQty: status === 'received' ? q : status === 'partial' ? Math.floor(q / 2) : 0 }));
    const total = round2(lines.reduce((a, l) => a + l.qty * l.unitCost, 0)); const od = ymd(addDays(now, -daysAgo));
    return { id: 'po' + n, number: 'PO-' + (2000 + n), vendorId: v.id, status, orderDate: od, expectedDate: ymd(addDays(od, v.leadTimeDays)), dueDate: status === 'received' || status === 'partial' ? ymd(addDays(od, v.paymentTermsDays)) : undefined,
      lines, total, paid: round2(total * paidPct), createdAt: created(addDays(now, -daysAgo)) };
  };
  snap.pos = [po(1, 0, 'received', 52, [[0, 30], [1, 30]], 1), po(2, 1, 'received', 40, [[7, 24], [8, 24]], 1), po(3, 3, 'received', 35, [[33, 400], [35, 100], [16, 48]], 0.5),
    po(4, 6, 'received', 20, [[24, 6], [26, 24]], 0), po(5, 5, 'partial', 9, [[11, 200], [12, 300], [13, 10]], 0), po(6, 0, 'sent', 2, [[2, 15], [3, 10]], 0), po(7, 4, 'draft', 0, [[5, 40]], 0)];

  // inbound replies and a few queued/failed messages for the log
  const someClients = snap.clients.filter(c => c.whatsappOptIn).slice(0, 5);
  const replyTexts = ['1', 'Thank you doctor, Bruno is eating well now', 'Can we shift to evening?', '1', 'STOP'];
  someClients.forEach((c, i) => {
    const t = addDays(now, -(i * 0.3 + 0.1)).toISOString();
    snap.messages.push({ id: 'in' + i, direction: 'in', clientId: c.id, toPhone: c.phone, body: replyTexts[i], status: 'received', scheduledAt: t, attempts: 0, createdAt: t });
    if (replyTexts[i] === 'STOP') c.whatsappOptIn = false;
  });
  snap.notifications.push(
    { id: 'n1', kind: 'reply', title: `${someClients[1].firstName} ${someClients[1].lastName} replied on WhatsApp`, body: replyTexts[1], read: false, link: `/whatsapp/chat/${someClients[1].id}`, createdAt: addDays(now, -0.4).toISOString() },
    { id: 'n2', kind: 'stock', title: 'Frontline Plus spray 100 ml is out of stock', body: '0 bottle left, reorder level 3.', read: false, link: '/inventory/' + snap.products.find(p => p.name.startsWith('Frontline'))!.id, createdAt: addDays(now, -1).toISOString() },
    { id: 'n3', kind: 'reply', title: `${someClients[4].firstName} ${someClients[4].lastName} opted out of WhatsApp`, body: 'No further automated messages will be sent.', read: true, link: `/clients/${someClients[4].id}`, createdAt: addDays(now, -1.3).toISOString() });

  // recompute product stock from the visits that consumed goods (keep seeded stock as current on-hand)
  return snap;
}
