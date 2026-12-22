#!/usr/bin/env python3
"""
Build data/prisons.json and data/mail.json from a saved copy of BOP's public
location records.

  python3 scripts/build-prisons.py <facilities_raw.json>

prisons.json: every BOP prison that has no page in data/facilities.json, which
only carries camps, medical centers and holding facilities.
mail.json: the mail address BOP lists for each page on the site, by page id.

Nothing is guessed. Where BOP lists no separate address for a camp, the entry
says so (`shared`), and where the camp's address could belong to a neighbor in
the same complex it is left out.
"""
import json, re, sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
raw = json.load(open(sys.argv[1]))
site = json.load(open(ROOT / 'data/facilities.json'))
notices = json.load(open(ROOT / 'data/prison-notices.json'))

KEEP_UPPER = {'NE', 'NW', 'SE', 'SW', 'N', 'S', 'E', 'W', 'US', 'FM', 'MDL', 'P.O.', 'PMB', 'FSL', 'SCP', 'II'}
# BOP's street field is cut off, run together or abbreviated on these rows.
STREET = {
    'ALF': 'Route 15, 2 miles north of Allenwood', 'ALM': 'Route 15, 2 miles north of Allenwood',
    'ALP': 'Route 15, 2 miles north of Allenwood', 'BTF': 'Old NC Hwy 75', 'BUF': 'Old NC Hwy 75',
    'BUT': 'Old NC Hwy 75', 'FAI': '655 Fairton-Millville Road', 'FTD': '5756 Hartford',
    'GIL': '201 FCI Lane', 'GRE': '100 U.S. Hwy 40', 'LAT': 'La Tuna FCI', 'MIA': '15801 S.W. 137th Avenue',
    'MNA': '3625 FCI Road',
}
SEC = {'Minimum': 'MINIMUM', 'Low': 'LOW', 'Medium': 'MEDIUM', 'High': 'HIGH', 'Administrative': 'ADMIN'}
GENDER = {'male': 'MALE', 'female': 'FEMALE', 'mixed': 'COED'}


def clean(s):
    s = re.sub(r'\s+', ' ', s or '').strip().upper()
    s = re.sub(r'^P\.?\s*O[.,]*\s*BOX\s*', 'P.O. BOX ', s)
    return re.sub(r'^P\.M\.B\s*', 'PMB ', s).strip()


def title(s):
    out = []
    for w in clean(s).split(' '):
        bare = w.strip(',')
        if bare in KEEP_UPPER or re.search(r'\d', w):
            out.append(re.sub(r'(?<=\d)(ST|ND|RD|TH)$', lambda m: m[0].lower(), w))
        elif bare.startswith('MC') and len(bare) > 3:
            out.append('Mc' + w[2:].capitalize())
        else:
            out.append(w.capitalize())
    return ' '.join(out)


def phone(s):
    d = re.sub(r'\D', '', s)
    assert len(d) == 10, s
    return f'({d[:3]}) {d[3:6]}-{d[6:]}'


def name_of(b):
    return re.sub(r'\s+', ' ', b['nameTitle'].replace(' - ', ' ')).strip()


def street_lines(a):
    s1, s2 = clean(a['street']), clean(a['street2'])
    # Two rows carry a description where a street belongs.
    if s2 == 'GENERAL & LEGAL MAIL':
        s2 = ''
    if s1.startswith('METROPOLIT'):
        s1 = ''
    return [x for x in (s1, s2) if x]


def addr(x, kind):
    hit = [a for a in x['phyloc'].get('Addresses', []) if a['addressType'] == kind]
    return hit[0] if hit else None


def envelope(x, a, second):
    b = x['base']
    first = name_of(b).upper()
    return [first, second.upper(), *street_lines(a), f"{clean(a['city'])}, {a['state']} {a['zipCode']}"]


code_of = lambda f: f['bopUrl'].rstrip('/').split('/')[-1].upper()
own_page = {code_of(f) for f in site if f['type'] != 'SCP'}
camps = {code_of(f): f for f in site if f['type'] == 'SCP'}

prisons, mail = [], {}
for code, x in sorted(raw.items()):
    b = x['base']
    if b['type'] == 'FCC' or code in own_page:
        continue
    pop = x['phyloc'].get('Popreport', {})
    units = [r for r in pop.get('BOP', []) if 'CAMP' not in r['Name'].upper()]
    name = name_of(b)
    pid = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    p = {
        'id': pid, 'code': code, 'name': name, 'type': b['type'],
        'security': SEC[b['securityLevel']], 'gender': GENDER[b['gender']],
        'address': STREET.get(code) or title(b['address']), 'city': title(b['city']), 'state': b['state'], 'zip': b['zipCode'],
        'lat': round(float(b['latitude']), 5), 'lng': round(float(b['longitude']), 5),
        'phone': phone(b['phoneNumber']),
        'bopUrl': 'https://www.bop.gov' + b['url'],
    }
    if units:
        p['population'] = sum(r['popCount'] for r in units)
        p['populationAsOf'] = datetime.strptime(pop['DATEMODIFIED'], '%B %d, %Y').strftime('%Y-%m-%d')
    if b['complexCode']:
        p['complex'] = b['complexCode']
        p['complexName'] = name_of(raw[b['complexCode']]['base'])
    if code in camps:
        p['campId'] = camps[code]['id']
    if code in notices:
        p['notice'] = notices[code]
    prisons.append(p)
    entry = {'lines': envelope(x, addr(x, '3'), b['faclTypeDescription'])}
    if code == 'HAF':
        w = addr(x, '6')
        entry['label'] = 'Men'
        entry['also'] = {'label': 'Women', 'lines': envelope(x, w, 'SECURE FEMALE FACILITY')[:2] + ['P.O. BOX 3000'] + envelope(x, w, '')[-1:]}
        assert clean(w['street2']) == 'P.O. BOX 3000'
    mail[pid] = entry

for f in site:
    code = code_of(f)
    if f['status'] == 'CLOSED' or code not in raw:
        continue
    x = raw[code]
    if f['type'] != 'SCP':
        mail[f['id']] = {'lines': envelope(x, addr(x, '3'), x['base']['faclTypeDescription'])}
        continue
    own = addr(x, '6')
    if own:
        mail[f['id']] = {'lines': envelope(x, own, 'SATELLITE PRISON CAMP')}
        continue
    cx = x['base']['complexCode']
    if cx and any(addr(y, '6') for c, y in raw.items() if y['base']['complexCode'] == cx and c != code):
        continue
    mail[f['id']] = {'lines': envelope(x, addr(x, '3'), 'SATELLITE PRISON CAMP'), 'shared': True}

ids = [p['id'] for p in prisons] + [f['id'] for f in site]
assert len(ids) == len(set(ids)), 'duplicate page id'
for n in notices:
    assert any(p['code'] == n for p in prisons), n
json.dump(prisons, open(ROOT / 'data/prisons.json', 'w'), indent=1)
json.dump(mail, open(ROOT / 'data/mail.json', 'w'), indent=1)
print(len(prisons), 'prisons,', len(mail), 'mail addresses')
print('no mail address:', [f['id'] for f in site if f['id'] not in mail and f['status'] != 'CLOSED'])
