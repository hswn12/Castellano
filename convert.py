#!/usr/bin/env python3
"""Convertit un CSV (es,fr,pos,g,lvl,cat,ex,exfr,va) en data/vocab.json.
Options :
  --freq fichier.txt   liste de fréquence (un mot par ligne, du plus au moins fréquent,
                       éventuellement "mot nombre") -> niveau déduit du rang si 'lvl' est vide
  --tatoeba paires.tsv phrases ES <TAB> FR -> exemple ajouté si 'ex' est vide
Usage : python tools/convert.py mots.csv -o data/vocab.json --freq es_50k.txt --tatoeba spa-fra.tsv
"""
import csv, json, re, argparse, unicodedata

def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')

ap = argparse.ArgumentParser()
ap.add_argument('csv'); ap.add_argument('-o', default='data/vocab.json')
ap.add_argument('--merge', action='store_true', help='fusionne dans le fichier -o existant')
ap.add_argument('--freq'); ap.add_argument('--tatoeba')
a = ap.parse_args()

rank = {}
if a.freq:
    for i, l in enumerate(open(a.freq, encoding='utf-8')):
        if l.strip(): rank.setdefault(norm(l.split()[0]), i + 1)

def level(r):  # seuils indicatifs, à ajuster à l'usage
    for lim, lv in ((1500, 'A2'), (3500, 'B1'), (7000, 'B2'), (15000, 'C1')):
        if r <= lim: return lv
    return 'C2'

pairs, idx = [], {}
if a.tatoeba:
    for l in open(a.tatoeba, encoding='utf-8'):
        p = l.rstrip('\n').split('\t')
        if len(p) >= 2 and 4 <= len(p[0].split()) <= 14:
            pairs.append((p[0], p[1], set(re.findall(r'\w+', norm(p[0])))))
    pairs.sort(key=lambda x: len(x[0]))  # phrases courtes d'abord
    for i, (_, _, toks) in enumerate(pairs):
        for t in toks: idx.setdefault(t, []).append(i)

def example(es):
    ks = re.findall(r'\w+', norm(es))
    for i in idx.get(ks[0], []) if ks else []:
        if all(k in pairs[i][2] for k in ks): return pairs[i][0], pairs[i][1]
    return '', ''

txt = open(a.csv, encoding='utf-8-sig').read()
first = txt.split('\n')[0]; delim = '|' if '|' in first else (';' if ';' in first else ',')
out = []
for r in csv.DictReader(txt.splitlines(), delimiter=delim):
    es, fr = r.get('es', '').strip(), r.get('fr', '').strip()
    if not es or not fr: continue
    k = norm(es)
    ex, exfr = r.get('ex', ''), r.get('exfr', '')
    if not ex and pairs: ex, exfr = example(es)
    lvl = (r.get('lvl') or (level(rank[k]) if k in rank else 'C1')).upper()
    out.append({'es': es, 'fr': fr, 'pos': r.get('pos', ''), 'g': r.get('g', ''), 'lvl': lvl,
                'cat': r.get('cat') or 'divers', 'ex': ex, 'exfr': exfr, 'va': r.get('va', '')})
if a.merge:
    old = json.load(open(a.o, encoding='utf-8')); seen = {(w['es'], w['pos']) for w in old}
    out = old + [w for w in out if (w['es'], w['pos']) not in seen]
json.dump(out, open(a.o, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(out), 'mots écrits dans', a.o)
