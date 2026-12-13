// (9.119) Bouton « TON WRAPPED <an> EST PRÊT » (1er au 15 janvier) : seulement si l'année passée a au moins 3 mois
// Usage : node outils/tests/lotWrapped.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const voir = p => p.evaluate(() => { memo = new Map(); S.progT = 'defis'; const html = vueProgres(); const sa = saisonActuelle(), b = bilanAnnee(2026);
  return { sa: sa && sa.nom, n: b && b.n, bouton: /WRAPPED 2026 EST PRÊT/.test(html) }; });
(async () => {
  const b = await chromium.launch(); const errs = [];
  // A : toute l'année 2026 saisie → bouton le 05/01/2027
  let P = await B.page(b, '2027-01-05T12:00:00', B.journal('2026-01-01', '2027-01-04', () => false), {}, {}, []); errs.push(...P.errs);
  const a = await voir(P.p); ok('A_anneeComplete', a.sa === 'TON WRAPPED 2026 EST PRÊT' && a.bouton, a); await P.ctx.close();
  // B : arrivé mi-décembre 2026 → pas de bouton (1 seul mois)
  P = await B.page(b, '2027-01-05T12:00:00', B.journal('2026-12-15', '2027-01-04', () => false), {}, {}, []); errs.push(...P.errs);
  const c = await voir(P.p); ok('B_nouveauVenu', !c.bouton && (c.sa || '').indexOf('WRAPPED') < 0, c); await P.ctx.close();
  // C : le 16/01/2027 → plus de bouton
  P = await B.page(b, '2027-01-16T12:00:00', B.journal('2026-01-01', '2027-01-15', () => false), {}, {}, []); errs.push(...P.errs);
  const d = await voir(P.p); ok('C_apresLe15', !d.bouton, d); await P.ctx.close();
  await b.close();
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK  ' : 'NON ') + k));
  console.log('VERDICT: ' + (Object.values(OK).every(x => x) ? 'OK' : 'ÉCHEC'));
  console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
