// (9.112) Saisie DÉPENSE Voyages / Biens personnels : « 🐷 PAYÉ AVEC UNE TIRELIRE ? » seulement s'il y a une tirelire en cours.
// Usage : node outils/tests/lotTirSaisie.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
B.CATS.push({ ligne: 20, nom: "Retraits d'épargne", groupe: 'Épargne', type: 'Retrait', budget: null, suivi: '' }, { ligne: 21, nom: 'Voyages', groupe: 'Loisirs', type: 'Dépense', budget: 50, suivi: 'Annuel' }, { ligne: 22, nom: 'Biens personnels', groupe: 'Divers', type: 'Dépense', budget: 30, suivi: 'Annuel' });
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const extra = [['2026-11-10', 'Livret A', 300, { lib: 'Livret A · Japon' }]];
  const ouvre = async prefs => { const r = await B.page(b, '2026-12-12T13:00:00', B.journal('2026-11-01', '2026-12-12', () => false, extra), prefs, {}); errs.push(...r.errs); return r; };
  const choisir = (p, cat) => p.evaluate(cat => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.all = true; rendreForm(); document.querySelector(`#sheetIn [data-act=cat][data-cat="${cat}"]`).click();
    return { chips: [...document.querySelectorAll('#tirpick [data-act=tir-dep-pick]')].map(e => e.dataset.n), txt: (document.querySelector('#tirpick') || {}).innerText || '' }; }, cat);
  // A : tirelire Japon en cours → proposée pour Voyages et Biens personnels, pas pour Restaurants
  let { p, ctx } = await ouvre({ tirelires: [{ n: 'Japon', o: 2000, d: '2027-06', c: '2026-11', f: false }, { n: 'Vélo', o: 500, c: '2026-11', f: true }] });
  const a1 = await choisir(p, 'Voyages'); await p.evaluate(() => fermer());
  const a2 = await choisir(p, 'Biens personnels'); await p.evaluate(() => fermer());
  const a3 = await choisir(p, 'Restaurants');
  ok('A_proposee', JSON.stringify(a1.chips) === '["Japon"]' && /PAYÉ AVEC UNE TIRELIRE/.test(a1.txt) && JSON.stringify(a2.chips) === '["Japon"]' && a3.chips.length === 0, { a1, a2, a3 });
  // B : toucher Japon → même chemin que 💸 Dépenser : dépense + retrait, argent du mois inchangé
  const bb = await p.evaluate(() => { fermer(); ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.all = true; rendreForm(); document.querySelector('#sheetIn [data-act=cat][data-cat="Voyages"]').click();
    document.querySelector('#tirpick [data-act=tir-dep-pick]').click(); const r = { tirDep: S.form.tirDep, bandeau: /Payé avec ta tirelire/.test(document.querySelector('#sheetIn').innerText), chipsApres: document.querySelectorAll('#tirpick [data-act=tir-dep-pick]').length };
    memo = new Map(); const r0 = calc(2026, 12).restant, n0 = S.journal.length; S.form.montant = '15'; S.form.lib = 'Musée'; S._saveT = 0; enregistrer(); memo = new Map();
    r.lignes = S.journal.slice(n0).map(e => [e.lib, e.cat, e.montant]); r.restant = Math.round((calc(2026, 12).restant - r0) * 100) / 100; return r; });
  ok('B_paye_tirelire', bb.tirDep === 'Japon' && bb.bandeau && bb.chipsApres === 0 && bb.lignes.length === 2 && bb.lignes[0][1] === 'Voyages' && bb.lignes[1][1] === "Retraits d'épargne" && bb.restant === 0, bb);
  await ctx.close();
  // C : aucune tirelire en cours (seulement terminée) → rien proposé
  ({ p, ctx } = await ouvre({ tirelires: [{ n: 'Vélo', o: 500, c: '2026-11', f: true }] }));
  const c = await choisir(p, 'Voyages'); ok('C_sans_tirelire', c.chips.length === 0 && !c.txt, c);
  await ctx.close();
  console.log(JSON.stringify(R, null, 1)); console.log(JSON.stringify(OK));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC'); console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
