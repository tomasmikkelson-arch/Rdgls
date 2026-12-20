#!/usr/bin/env python3
"""Збирає regdata.js з таблиць у data/: Мапа 2026-II, Білий список 2026-I, реєстр людей і ролей, організації.
Запуск: python3 tools/registry.py  (із кореня репозиторію)."""
import csv, json, os, re

D = os.path.join(os.path.dirname(__file__), '..', 'data')
rd = lambda f: list(csv.reader(open(os.path.join(D, f), encoding='utf-8'), delimiter=';'))[1:]

TYPE = {'онлайн-медіа': 'o', 'телебачення': 't', 'радіо': 'r', 'центр розслідувань': 'i'}
maps = []
for r in rd('mapa_2026-II.csv'):
    t = TYPE.get(r[2].strip())
    assert t, r[2]
    maps.append([int(r[0]), r[1].strip(), t, 'n' if r[3].startswith('загальнонац') else 'r'])

wl = [r[1].strip() for r in rd('bilyj_spysok_2026-I.csv')]

people = {}
for r in rd('reiestr_liudej.csv'):
    n, org, cat, role, reg, src, date, st = [x.strip() for x in r[:8]]
    if not n or 'Внутрішнє повідомлення' in st or not src.startswith('http'):
        continue
    hist = 1 if re.search(r'(Історичн|історичн)', st + cat) else 0
    people.setdefault(n, []).append([org, cat, role, reg, src, date, hist])

orgs = []
for r in rd('organizacii.csv'):
    n, al, cat, url, what, st, date = [x.strip() for x in r[:7]]
    al = [a.strip() for a in al.split(';') if a.strip()]
    kind = 'h' if re.search('історичн', st + cat) else 'c' if re.search('кандидат|не донор', st) else 'k'
    orgs.append([n, al, cat, url, what, st, kind])

out = ['/* Згенеровано tools/registry.py з таблиць у data/. Не редагувати вручну. Перевірено 20.12.2026 */',
       'const REGDATA = ' + json.dumps({'date': '20.12.2026', 'mapEd': '2026-II', 'wlEd': '2026-I', 'map': maps, 'wl': wl,
                                       'people': [[n, rows] for n, rows in people.items()], 'orgs': orgs}, ensure_ascii=False, separators=(',', ':')) + ';', '']
open(os.path.join(D, '..', 'regdata.js'), 'w', encoding='utf-8').write('\n'.join(out))
c = {k: sum(1 for m in maps if m[2] == k) for k in 'otri'}
print('Мапа', len(maps), c, 'нац', sum(m[3] == 'n' for m in maps), '| БС', len(wl), '| людей', len(people), 'ролей', sum(len(v) for v in people.values()), '| орг', len(orgs), {k: sum(o[6] == k for o in orgs) for k in 'kch'})
