// (9.108) Conseils budgets : seulement à partir de janvier 2027 (2026 ignoré) ; calculés chaque mois (Réglages › Conseils budgets) ;
// carte « Nouveau mois » : rappel tous les 2 mois (9.110 : janvier, mars, mai…), dès 2 mois de 2027.
// Usage : node outils/tests/lotConseils.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  // Courses (budget 300 €/mois) dépassées tous les mois : 400 € le 10 de chaque mois, de juillet 2026 à juin 2027
  const extra = []; for (let y = 2026, m = 7; y * 12 + m <= 2027 * 12 + 6; m === 12 ? (y++, m = 1) : m++) extra.push([y + '-' + String(m).padStart(2, '0') + '-10', 'Courses', 400]);
  const J = fin => B.journal('2026-07-01', fin, () => false, extra.filter(e => e[0] < fin));
  const etat = async (date) => { const { p, errs: e } = await B.page(b, date, J(date.slice(0, 10)), {}, {});
    await p.evaluate(() => { S.tab = 'home'; rendre(); }); await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({ cb: conseilsBudgets().map(c => c.cat + ':' + c.sens + ':' + c.sur), n: nbConseils(),
      carte: !!document.querySelector('.debm'), bud: !!document.querySelector('.debm [data-act=debm-bud]') }));
    errs.push(...e); await p.context().close(); return r; };
  const a = await etat('2026-12-12T10:00:00'); ok('A_2026_aucun', a.cb.length === 0 && a.n === 0, a);
  const a2 = await etat('2027-01-03T10:00:00'); ok('A2_janvier2027_rappel_sans_conseil', a2.cb.length === 0 && a2.bud, a2);
  const c = await etat('2027-02-10T10:00:00'); ok('B_un_mois_2027_aucun', c.cb.length === 0, c);
  const d = await etat('2027-03-03T10:00:00'); ok('C_mars_conseil_et_carte', d.cb.includes('Courses:haut:2') && d.carte && d.bud, d);
  const e = await etat('2027-04-03T10:00:00'); ok('D_avril_conseil_sans_carte', e.cb.includes('Courses:haut:3') && e.n > 0 && !e.bud, e);
  const f = await etat('2027-07-02T10:00:00'); ok('E_juillet_carte', f.cb.includes('Courses:haut:6') && f.bud, f);
  const f2 = await etat('2027-06-02T10:00:00'); ok('E2_juin_sans_carte', f2.cb.includes('Courses:haut:5') && !f2.bud, f2);
  console.log(JSON.stringify(R, null, 1)); console.log(JSON.stringify(OK));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC'); console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
