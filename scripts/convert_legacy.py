"""Convert exports from the old TheVetBuddy portal into a SuperVets Care import file.

Usage: python3 scripts/convert_legacy.py <raw-folder> <out.json>

The raw folder holds: patients.json, clients.csv, stock.json, vendors.json, goods_services.txt.
The output holds clients, pets, products, batches and vendors. Keep it private: it contains client data.
"""
import csv, io, json, re, sys
from datetime import datetime, timezone

raw, out = sys.argv[1], sys.argv[2]
now = datetime.now(timezone.utc).isoformat()
MON = {m: i for i, m in enumerate(['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], 1)}

def date(s):
    """'Nov 28 2026', 'Sep 28, 2026' or '28, Nov 26' -> '2026-11-28' (or None)."""
    s = (s or '').replace(',', ' ').split()
    try:
        if len(s) == 3 and s[0][:3].lower() in MON: return f"{int(s[2]):04d}-{MON[s[0][:3].lower()]:02d}-{int(s[1]):02d}"
        if len(s) == 3 and s[1][:3].lower() in MON:
            y = int(s[2]); y = y + 2000 if y < 100 else y
            return f"{y:04d}-{MON[s[1][:3].lower()]:02d}-{int(s[0]):02d}"
    except ValueError: pass
    return None

def phone(p):
    d = re.sub(r'\D', '', p or '')
    if len(d) == 10: return '+91' + d
    if len(d) == 12 and d.startswith('91'): return '+' + d
    return ('+' + d) if d else ''

def clean_name(n):
    n = re.sub(r'^[.\s]+|[.\s"]+$', '', n or '').strip()
    return re.sub(r'\s+', ' ', n)

def title(s): return ' '.join(w[:1].upper() + w[1:] for w in (s or '').split())

SPECIES = {'Canine': 'Dog', 'Feline': 'Cat', 'Rabbit': 'Rabbit', 'Avian': 'Bird', 'Turtle': 'Turtle', 'Hamster': 'Hamster', 'Guinea Pig': 'Guinea pig'}

# ---------------- clients and pets (from the patient register, which carries phone numbers)
P = json.load(open(f'{raw}/patients.json'))['patients']
H = P[0]; ix = {h: i for i, h in enumerate(H)}
clients, pets, by_key = [], [], {}
for r in P[1:]:
    g = lambda k: r[ix[k]] if k in ix and ix[k] < len(r) else ''
    cname = clean_name(g('Client')); ph = phone(g('Phone No'))
    key = (cname.lower(), ph)
    if key not in by_key:
        parts = cname.split(' ', 1)
        email = g('Email'); email = '' if 'vetportmail' in email else email
        c = {'id': f'c{len(clients)+1}', 'firstName': title(parts[0]), 'lastName': title(parts[1]) if len(parts) > 1 else '', 'phone': ph,
             'email': email or None, 'whatsappOptIn': bool(ph), 'tags': [], 'createdAt': (date(g("Patient's First Activation Date")) or now[:10]) + 'T00:00:00.000Z'}
        if not c['email']: del c['email']
        by_key[key] = c; clients.append(c)
    c = by_key[key]
    sex = g('Gender'); sex = sex if sex in ('Male', 'Female') else 'Male'
    pets.append({'id': f"p{g('Patient ID')}", 'clientId': c['id'], 'name': title(g('Patient')), 'species': SPECIES.get(g('Species'), 'Other'),
                 'breed': g('Breed') or None, 'sex': sex, 'dob': date(g('Birth Date')), 'neutered': False,
                 'status': 'deceased' if g('Status') == 'Deceased' else 'active', 'allergies': g('Patient Alert') or None,
                 'lastVaccination': date(g('Last Vaccination Date')), 'lastVisit': date(g("Patients's Last Activation Date")),
                 'createdAt': (date(g("Patient's First Activation Date")) or now[:10]) + 'T00:00:00.000Z'})

# ---------------- vendors
V = json.load(open(f'{raw}/vendors.json'))
vendors = []
for r in V[1:]:
    if len(r) < 8 or not r[1].strip(): continue
    vendors.append({'id': f've{len(vendors)+1}', 'name': r[1].strip(), 'phone': phone(r[2]), 'email': r[4] or None, 'address': ', '.join(x for x in (r[5], r[6]) if x) or None,
                    'contactPerson': r[7] or None, 'paymentTermsDays': 30, 'leadTimeDays': 3, 'rating': 4, 'active': True, 'categories': [], 'createdAt': now})

# ---------------- products (goods with stock + priced services)
kinds = {}
for line in open(f'{raw}/goods_services.txt', encoding='utf-8', errors='ignore').read().splitlines()[1:]:
    p = line.split('|')
    if len(p) >= 6: kinds[p[1].strip().lower()] = (p[2], p[3], float(p[4] or 0), float(p[5] or 0))
CAT = {'Drug': 'Medicines', 'Food': 'Food', 'Lab': 'Lab tests', 'Vaccine': 'Vaccines', 'Grooming': 'Grooming & Spa', 'Others': 'Other'}
S = json.load(open(f'{raw}/stock.json'))
products, batches, seen = [], [], {}
for r in S[1:]:
    m = re.match(r'(.*) \((Active|Inactive)\)$', r[0]); body, status = (m.group(1), m.group(2)) if m else (r[0], 'Active')
    parts = body.rsplit(' - ', 2)
    name, unit, cat = (parts[0], parts[1].replace('per ', ''), parts[2]) if len(parts) == 3 else (body, 'pc', 'Other')
    cat = re.sub(r'\bconcum\b', 'Consum', cat, flags=re.I); cat = ' '.join(w if w.isupper() and len(w) <= 3 else w.capitalize() for w in cat.split())
    if status != 'Active': continue
    qty = float(r[6] or 0); cost = float(r[5] or 0); price = float(r[7] or 0)
    k = name.strip().lower()
    if k in seen:
        p = seen[k]; p['stock'] = round(p['stock'] + qty, 2)
    else:
        info = kinds.get(k)
        p = {'id': f'pr{len(products)+1}', 'sku': f'SV{1000+len(products)}', 'name': name.strip(), 'category': CAT.get(info[1], cat) if info else cat,
             'unit': unit.strip() or 'pc', 'kind': 'good', 'price': price, 'cost': cost, 'taxRate': 12, 'stock': qty, 'reorderLevel': 0, 'reorderQty': 0,
             'tracksExpiry': r[1] == 'True' or bool(r[4]), 'active': True, 'createdAt': now}
        seen[k] = p; products.append(p)
    if r[3] or r[4]:
        batches.append({'id': f'b{len(batches)+1}', 'productId': p['id'], 'batchNo': r[3] or '-', 'expiry': date(r[4]), 'qty': qty, 'createdAt': now})
for name, (kind, cat, cost, fee) in kinds.items():
    if kind == 'Service' and fee > 0:
        products.append({'id': f'pr{len(products)+1}', 'sku': f'SV{1000+len(products)}', 'name': title(name), 'category': CAT.get(cat, cat), 'unit': 'service',
                         'kind': 'service', 'price': fee, 'cost': cost, 'taxRate': 18, 'stock': 0, 'reorderLevel': 0, 'reorderQty': 0,
                         'tracksExpiry': False, 'active': True, 'createdAt': now})

def strip(o): return {k: v for k, v in o.items() if v is not None}
data = {'source': 'TheVetBuddy export', 'exportedAt': now, 'clients': clients, 'pets': [strip(p) for p in pets],
        'vendors': [strip(v) for v in vendors], 'products': products, 'batches': [strip(b) for b in batches]}
json.dump(data, open(out, 'w'), indent=1)
print(f"{len(clients)} clients, {len(pets)} pets, {len(vendors)} vendors, {sum(p['kind']=='good' for p in products)} goods "
      f"({sum(p['stock']>0 for p in products)} in stock), {sum(p['kind']=='service' for p in products)} priced services, {len(batches)} batches")
