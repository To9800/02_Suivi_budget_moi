// (9.120) budget annuel dépassé seulement au-delà de l'année, ligne « payées en … comptent pour … » du Journal,
// copie Excel (Réglages), ligne des jeux revendus touchable, livret reconnu au début ou à la fin du libellé
// Usage : node outils/tests/lot120.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  // A : 31/03/2027, Coiffeur 20 €/mois en Annuel (240 €/an), 2 coupes de 32 € → 64 € > 60 € (3 mois) mais < 240 € : TENU, pas « DÉPASSÉ »
  const J = B.journal('2027-01-01', '2027-03-31', () => false, [['2027-01-10', 'Sorties', 32], ['2027-03-10', 'Sorties', 32], ['2027-03-12', 'Restaurants', 10, { lib: 'Japon · LDDS', cat: 'Livret A' }]]);
  let P = await B.page(b, '2027-03-31T12:00:00', J, {}, {}, []); errs.push(...P.errs);
  const a = await P.p.evaluate(() => { const c = S.data.categories.find(x => x.nom === 'Sorties'); c.budget = 20; c.suivi = 'Annuel'; memo = new Map(); cacheCats = null;
    S.tab = 'home'; S.y = 2027; S.m = 3; rendre(true); const x = budgetDe('Sorties', 2027, 3), t = document.body.innerText;
    return { etat: x.etat, reste: Math.round(x.reste), ref: x.ref, bud: x.bud, depasse: /\d DÉPASSÉ/.test((t.match(/MES BUDGETS[^\n]*\n?[^\n]*/) || [''])[0]), serie: serieBudget('Sorties') }; });
  ok('A_annuelTenu', a.etat !== 'bad' && a.reste === 176 && a.ref === 240 && !a.depasse, a);
  // B : 9 coupes (288 €) → dépassé de 48 € sur l'année
  const bb = await P.p.evaluate(() => { for (let i = 0; i < 7; i++) S.journal.push({ id: 'z' + i, row: 900 + i, y: 2027, m: 3, mois: 'Mars 2027', lib: 'Coupe', cat: 'Sorties', montant: 32, date: '2027-03-1' + i });
    memo = new Map(); const x = budgetDe('Sorties', 2027, 3); return { etat: x.etat, reste: Math.round(x.reste) }; });
  ok('B_annuelDepasse', bb.etat === 'bad' && bb.reste === -48, bb);
  // C : livret n'importe où dans le libellé
  const c = await P.p.evaluate(() => [livretDe('Japon · LDDS'), livretDe('LDDS · Japon'), livretDe('Vacances LEP juillet'), livretDe('LEPx'), livretDe('Livret Jeune'), libSansLivret('Japon · Livret A'), libSansLivret('LDDS · Musée  Ghibli · Japon'), libSansLivret('Vacances LEP juillet'), libSansLivret('Vacances · LEP · juillet'), livretDe('Sapin LDDSx LEP')]);
  ok('C_livrets', JSON.stringify(c) === '["LDDS","LDDS","LEP",null,null,"Japon","Musée  Ghibli · Japon","Vacances juillet","Vacances · juillet","LEP"]', c); // (9.135) même règle que le Portefeuille : n'importe où, mot entier, le premier l'emporte
  // F : retrait lié d'une dépense payée par la tirelire (le libellé du retrait = « LDDS · » + libellé de la dépense, gardé tel quel)
  const f = await P.p.evaluate(() => { S.data.categories.push({ ligne: 40, nom: "Retraits d'épargne", groupe: 'Épargne', type: 'Retrait', budget: null, suivi: '' }); cacheCats = null; memo = new Map();
    const T = (S.data.prefs && S.data.prefs.tirelires) || null; const r = [];
    for (const lib of ["Musée  d'Orsay · Japon", 'Train Paris -- Lyon · Japon']) {
      const e = { id: 'd' + r.length, row: 950 + r.length, y: 2027, m: 3, mois: 'Mars 2027', lib, cat: 'Restaurants', montant: 15, date: '2027-03-20' };
      const x = { id: 'r' + r.length, row: 960 + r.length, y: 2027, m: 3, mois: 'Mars 2027', lib: 'LDDS · ' + lib, cat: "Retraits d'épargne", montant: 15, date: '2027-03-20' };
      S.journal.push(e, x); r.push([libSansLivret(x.lib) === e.lib, estRetraitEp(x.cat)]); }
    return r; });
  ok('F_retraitLie', f.every(([a, b]) => a && b), f);
  // D : copie Excel dans Réglages
  const d = await P.p.evaluate(() => { S.data.url = 'https://docs.google.com/spreadsheets/d/ABC_123-x/edit#gid=0'; return urlExport(S.data.url); });
  ok('D_excel', d === 'https://docs.google.com/spreadsheets/d/ABC_123-x/export?format=xlsx', d);
  await P.ctx.close();
  // E : Journal de décembre 2026 : 2 lignes payées en décembre comptées pour janvier → ligne en bas, touchable vers janvier
  const J2 = B.journal('2026-12-01', '2026-12-30', () => false, [['2027-01-01', 'Loyer', 600, { date: '2026-12-29', lib: 'Loyer janvier' }], ['2027-01-01', 'Salaire', 150, { date: '2026-12-28', lib: 'Prime' }]]);
  P = await B.page(b, '2026-12-30T12:00:00', J2, {}, {}, []); errs.push(...P.errs);
  const e = await P.p.evaluate(() => { S.tab = 'journal'; S.y = 2026; S.m = 12; S.filtre = { q: '', cat: null, grp: null }; rendre(true);
    const bt = [...document.querySelectorAll('[data-act="next"]')].find(x => /comptent pour/.test(x.innerText)); const txt = bt ? bt.innerText : ''; if (bt) bt.click(); return { txt, apres: [S.y, S.m] }; });
  ok('E_ligneJournal', /2 lignes datées de décembre comptent pour janvier/.test(e.txt) && e.apres.join() === '2027,1', e);
  await P.ctx.close(); await b.close();
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK  ' : 'NON ') + k));
  console.log('VERDICT: ' + (Object.values(OK).every(x => x) ? 'OK' : 'ÉCHEC'));
  console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
