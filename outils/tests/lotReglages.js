// (9.85) Réglages rangés + conseils budgets dans un écran à part + mention « ne casse pas les séries » dans la liste
// Usage : node outils/tests/lotReglages.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch();
  const { p, errs } = await B.page(b, '2026-12-09T13:30:00', B.journal('2026-11-01', '2026-12-09', () => false), {}, {}, []);
  const txt = () => p.evaluate(() => document.querySelector('#sheetIn').innerText);
  const cat = await p.evaluate(() => cats().find(c => VAR.includes(c.groupe) && c.type === 'Dépense' && c.budget > 0).nom);
  // Conseils simulés (un dépassement mensuel)
  await p.evaluate(n => { window.conseilsBudgets = () => [{ cat: n, sens: 'haut', n: 4, sur: 6, moy: 103, actuel: 65, v: 105 }]; window.conseilsAnnuels = () => []; memo = new Map(); }, cat);
  // A : Réglages rangés en blocs, plus d'entrée « Catégories qui ne cassent pas les séries », retrait dans Au quotidien
  await p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); ouvrirSheet(); });
  const reg = await txt();
  const ordre = ['CHAQUE MOIS', 'Contrôle du solde', 'Catégories et budgets', 'Conseils budgets', 'AU QUOTIDIEN', "Retrait d'espèces", 'Achats plaisir', 'Options avancées', 'AFFICHAGE', "Mode d'emploi"].map(x => reg.indexOf(x));
  ok('A_reglagesRanges', ordre.every((v, i) => v >= 0 && (i === 0 || v > ordre[i - 1])) && !/qui ne cassent pas (les|mes) séries/i.test(reg) && !/MON BUDGET/.test(reg), { ordre, reg: reg.slice(0, 600) });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/reglages.png' });
  // B : Catégories et budgets : une ligne vers les conseils, pas les conseils eux-mêmes ; la liste suit tout de suite
  await p.click('.regm[data-act="go:budgets"]'); const t = await txt();
  ok('B_ligneConseils', /1 conseil pour ajuster tes budgets/.test(t) && !/CONSEILS D'APRÈS/.test(t) && !/Passer à/.test(t), { t: t.slice(0, 400) });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/catbud-conseils-ligne.png' });
  // C : la ligne ouvre l'écran des conseils ; « Passer à » y reste ; la flèche revient à Catégories et budgets
  await p.click('[data-act="go:conseils"]'); const tc = await txt();
  const ap = await p.evaluate(() => { window.__ap = []; const a0 = appel; window.appel = (x, y) => { window.__ap.push([x, y]); return a0(x, y); }; return 1; });
  await p.click('[data-act="bud-conseil"]'); const apr = await p.evaluate(n => [S.form.mode, cats().find(c => c.nom === n).budget, window.__ap.map(x => x[0])], cat);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/conseils.png' });
  await p.click('#sheetIn .shead .back');
  const back = await p.evaluate(() => S.form.mode);
  ok('C_ecranConseils', ap && /CONSEILS BUDGETS/.test(tc) && /Passer à 105/.test(tc) && apr[0] === 'conseils' && apr[1] === 105 && apr[2].includes('budget') && back === 'budgets', { tc: tc.slice(0, 300), apr, back });
  // D : sans conseil, ni ligne ni entrée dans les Réglages
  await p.evaluate(() => { window.conseilsBudgets = () => []; S.form = { mode: 'budgets' }; rendreForm(); }); const t0 = await txt();
  await p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); }); const r0 = await txt();
  ok('D_sansConseil', !/conseil/i.test(t0.split('NOUVELLE')[0].split('Touche une catégorie')[0]) && !/Conseils budgets/.test(r0), { t0: t0.slice(0, 300) });
  // E : une catégorie cochée « ne casse pas les séries » est marquée dans la liste, pas les autres
  const ex = await p.evaluate(n => { const L = exclusSerie().filter(x => x !== n).concat([n]); enregistrerExclus(L); memo = new Map(); S.form = { mode: 'budgets' }; rendreForm();
    const ligne = x => { const e = [...document.querySelectorAll('#sheetIn .nm[data-act="cat-open"]')].find(z => z.dataset.cat === x); return e && e.innerText; };
    const autre = cats().find(c => VAR.includes(c.groupe) && c.type === 'Dépense' && !exclusSerie().includes(c.nom));
    return { moi: ligne(n), autre: autre && ligne(autre.nom) }; }, cat);
  ok('E_mentionSeries', ex.moi && /ne casse pas mes séries/.test(ex.moi) && ex.autre && !/ne casse pas/.test(ex.autre), ex);
  // F : la carte Nouveau mois « Ajuster tes budgets » mène droit aux conseils
  await p.evaluate(() => { window.conseilsBudgets = () => [{ cat: cats().find(c => c.budget > 0).nom, sens: 'haut', n: 4, sur: 6, moy: 103, actuel: 65, v: 105 }]; fermer && fermer(); });
  await p.evaluate(() => { const bt = document.createElement('button'); bt.dataset.act = 'debm-bud'; bt.id = 'tstDebm'; document.body.appendChild(bt); });
  await p.evaluate(() => document.getElementById('tstDebm').click()); const fm = await p.evaluate(() => S.form.mode);
  ok('F_nouveauMois', fm === 'conseils', { fm });
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune');
  await b.close();
})();
