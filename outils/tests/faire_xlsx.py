# Fabrique un faux budget Excel (mêmes onglets et cellules que le Google Sheet de l'appli) + le résultat attendu. Aucune donnée réelle.
# Usage : python3 faire_xlsx.py <sortie.xlsx> <attendu.json>
import sys, json, datetime, openpyxl
wb = openpyxl.Workbook(); par = wb.active; par.title = 'Paramètres'
jou = wb.create_sheet('Journal'); ech = wb.create_sheet('Échéancier'); av = wb.create_sheet('À venir'); wb.create_sheet('Diagnostic')
CATS = [('Épargne','Épargne','Épargne',None,''),('Salaire','Revenus','Revenu',None,''),('Logement','Charges fixes','Dépense',None,''),('Courses','Vie courante','Dépense',300,'Sans alerte'),
        ('Restaurants & cafés','Vie courante','Dépense',80,'Mensuel'),('Voyages','Loisirs','Dépense',1200,'Annuel'),('Catégorie libre 3','','Dépense',None,'Annuel')]
for i, c in enumerate(CATS):
    for k, v in enumerate(c): par.cell(10 + i, 1 + k, v if v not in (None, '') else ('-' if k == 3 else None))
MOIS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']
mois = [m + ' ' + str(a) for a in (2026, 2027) for m in MOIS]
for i, m in enumerate(mois): par.cell(4 + i, 14, m)
par['A52'] = 2026; par['B52'] = 1500.5; par['A53'] = 2027
par['B43'] = 'Novembre 2026'; par['B44'] = 1234.56
jou['A4'], jou['B4'], jou['C4'], jou['D4'], jou['M4'], jou['N4'] = 'Mois', 'Libellé', 'Catégorie', 'Montant', 'Saisi le', 'Payé en'
J = [('Novembre 2026','Salaire','Salaire',2000,datetime.date(2026,11,1),None),('Novembre 2026','Courses Lidl','Courses',54.3,datetime.date(2026,11,3),'Espèces'),
     ('Novembre 2026','Resto','Restaurants & cafés',27.9,datetime.date(2026,11,8),'En ligne'),('Décembre 2026','Courses','Courses',12.5,datetime.date(2026,12,2),None)]
for i, j in enumerate(J):
    r = 5 + i
    for k, v in enumerate(j[:4]): jou.cell(r, 1 + k, v)
    jou.cell(r, 13, j[4]).number_format = 'dd/mm/yyyy'
    if j[5]: jou.cell(r, 14, j[5])
jou['A10'], jou['C10'], jou['D10'] = 'Décembre 2026', 'Courses', -3   # ligne sans libellé : doit être gardée
ech['A4'] = 'Libellé'
E = [('Loyer','Logement',-650,'Mensuel',5),('Salaire','Salaire',2000,'Mensuel',1),('Netflix','Abonnements',-13.49,'Mensuel',12)]
for i, e in enumerate(E):
    for k, v in enumerate(e): ech.cell(5 + i, 1 + k, v)
ech['J7'] = True
av['A4'], av['B4'], av['C4'], av['D4'], av['E4'] = 'Décembre 2026', 'Cadeau', 'Cadeaux', 40, False
wb.save(sys.argv[1])
json.dump({'journal': len(J) + 1, 'categories': len([c for c in CATS if 'libre' not in c[0]]), 'echeancier': len(E), 'mois': len(mois), 'avenir': 1,
           'solde2026': 1500.5, 'ctl': 1234.56, 'especes': 'Courses Lidl', 'enLigne': 'Resto', 'date': ['Courses Lidl', '2026-11-03'], 'pause': 'Netflix'}, open(sys.argv[2], 'w'))
