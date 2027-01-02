#!/usr/bin/env python3
"""Assemble langue-en.js à partir de fr.json (extraire.js) et des traductions en*.json ; signale ce qui manque ou casse les {n}."""
import json, re, sys, glob, os
# Usage : assembler.py <dossier de fr.json et en*.json> langue-en.js   |   assembler.py --complements langue-en.js (ajoute seulement complements-en.json)
d = sys.argv[1]; comp = d == '--complements'; fr = [] if comp else json.load(open(d + '/fr.json')); T = {}
for f in sorted(glob.glob(d + '/en[0-9]*.json')): T.update(json.load(open(f)))
mots, mal, manque = {}, [], 0
if comp: s = open(sys.argv[2]).read(); mots = json.loads(s[s.index(', mots: ') + 8:s.rindex(' };')])
for i, x in enumerate(fr):
    if str(i) not in T: manque += 1; continue
    t = T[str(i)]
    if t is None or t == x: continue
    if sorted(re.findall(r'\{\d+\}', x)) != sorted(re.findall(r'\{\d+\}', t)): mal.append((i, x, t)); continue
    mots[x] = t
M = 'janvier January,février February,mars March,avril April,mai May,juin June,juillet July,août August,septembre September,octobre October,novembre November,décembre December,janv. Jan,févr. Feb,fév. Feb,avr. Apr,juil. Jul,sept. Sep,oct. Oct,nov. Nov,déc. Dec,janv Jan,févr Feb,fév Feb,avr Apr,juil Jul,sept Sep,oct Oct,nov Nov,déc Dec,lundi Monday,mardi Tuesday,mercredi Wednesday,jeudi Thursday,vendredi Friday,samedi Saturday,dimanche Sunday,lun. Mon,mar. Tue,mer. Wed,jeu. Thu,ven. Fri,sam. Sat,dim. Sun,aujourd\'hui today,hier yesterday,demain tomorrow'
dates = dict(x.split(' ') for x in M.split(','))
sup = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'complements-en.json')
if os.path.exists(sup): mots.update(json.load(open(sup)))
open(sys.argv[2], 'w').write("// Dictionnaire anglais de l'affichage (voir langue.js) : fabriqué par outils/langues/assembler.py\nwindow.DICO = { code: 'en', dates: " + json.dumps(dates, ensure_ascii=False) + ", mots: " + json.dumps(mots, ensure_ascii=False, indent=0) + " };\n")
print(len(mots), 'textes ·', manque, 'manquants ·', len(mal), 'repères cassés'); [print(*m, sep=' | ') for m in mal[:40]]
