// (9.99) Récupérer mes réglages : copie de l'appareil (LS pref_<clé>) ≠ fichier → l'écran montre la différence et laisse choisir
// Usage : node outils/tests/lotRecup.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const T = 'x'.repeat(3000); // tirages assez longs : le jeu ne réécrit pas la préférence à l'ouverture
const vieux = { tirages: T, jd: [], jdMig: 2, exclus: ['Loyer'], exH: [['2026-11-19', ['Loyer']]], vitrine: ['a'] };
const recent = { tirages: 'y', jd: [], jdMig: 2, exclus: ['Loyer', 'Transport'], exH: [['2026-11-19', ['Loyer']], ['2026-12-05', ['Loyer', 'Transport'], 1]], al: { Bus2: 'Transport' } };
const tirF = [{ n: 'Japon', o: 1000, c: '2026-11' }], tirT = [{ n: 'Japon', o: 1000, c: '2026-11' }, { n: 'Vélo', o: 300, c: '2026-12' }];
(async () => {
  const b = await chromium.launch();
  const J = B.journal('2026-11-01', '2026-12-10', () => false);
  const { p, errs, PRF } = await B.page(b, '2026-12-10T13:30:00', J, { jeu: vieux, tirelires: tirF, envies: { l: [] } }, { pref_jeu: recent, pref_tirelires: tirT, pref_envies: { l: [] } }, []);
  const txt = () => p.evaluate(() => document.querySelector('#sheetIn').innerText);
  await p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); ouvrirSheet(); });
  const reg = await txt();
  const auto = await p.evaluate(() => JSON.stringify(seriesDe(LS.get('pref_jeu'))) === JSON.stringify(seriesDe(S.data.prefs.jeu)));
  ok('A0_secoursAvantReecriture', auto, 'la copie vivante a bien été réécrite au chargement (vitrine), la copie de secours doit tenir');
  ok('A_entree', /Récupérer mes réglages/.test(reg) && /2 réglages différents/.test(reg), reg.slice(reg.indexOf('MON FICHIER'), reg.indexOf('MON FICHIER') + 200));
  await p.click('[data-act="go:recup"]'); const t = await txt();
  if (SHOTS) await p.screenshot({ path: SHOTS + '/recup.png', fullPage: true });
  ok('B_ecran', /séries/.test(t) && /en plus : Loyer, Transport/.test(t) && /liste du 05\/12/.test(t) && /en plus : Vélo/.test(t) && !/Achats plaisir/.test(t) && !/La liste de cet appareil est plus ancienne/.test(t), t);
  const av = await p.evaluate(() => exclusSerie('2026-12-06'));
  await p.click('[data-act="recup-prendre"][data-k="jeu"]'); await p.waitForTimeout(400);
  const ap = await p.evaluate(() => ({ ex: exclusSerie('2026-12-06'), ex1: exclusSerie('2026-11-25'), al: getPref('jeu').al, vit: getPref('jeu').vitrine, tir: getPref('jeu').tirages.length }));
  const t2 = await txt();
  ok('C_prendreJeu', !av.includes('Transport') && ap.ex.includes('Transport') && !ap.ex1.includes('Transport') && ap.al.Bus2 === 'Transport' && ap.tir === 3000
    && PRF.jeu && PRF.jeu.exH.length === 2 && PRF.jeu.tirages.length === 3000 && !/séries/.test(t2) && /Vélo/.test(t2), { av, ap, prf: PRF.jeu && PRF.jeu.exH });
  await p.click('[data-act="recup-garder"][data-k="tirelires"]'); await p.waitForTimeout(300);
  const t3 = await txt(); const d = await p.evaluate(() => ({ ls: Object.keys(LS.get('prefSecours').p).length, srv: getPref('tirelires').length }));
  await p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); }); const reg2 = await txt();
  ok('D_garderFichier', /Tout est pareil/.test(t3) && d.ls === 0 && d.srv === 1 && PRF.tirelires.length === 1 && !/Récupérer mes réglages/.test(reg2), { t3, d });
  await p.context().close();
  // E : appareil avec une liste plus ancienne que le fichier → prévenu
  const e = await B.page(b, '2026-12-10T13:30:00', J, { jeu: Object.assign({}, recent, { tirages: T }) }, { pref_jeu: vieux }, []);
  await e.p.evaluate(() => { S.form = { mode: 'recup' }; rendreForm(); ouvrirSheet(); }); const te = await e.p.evaluate(() => document.querySelector('#sheetIn').innerText);
  ok('E_plusAncienne', /La liste de cet appareil est plus ancienne/.test(te) && /en moins : Loyer, Transport/.test(te), te);
  errs.push(...e.errs); await e.ctx.close();
  // F : après le 31/01/2027, plus d'entrée
  const f = await B.page(b, '2027-02-02T13:30:00', J, { jeu: vieux }, { pref_jeu: recent }, []);
  await f.p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); ouvrirSheet(); }); const tf = await f.p.evaluate(() => document.querySelector('#sheetIn').innerText);
  ok('F_finie', !/Récupérer mes réglages/.test(tf), ''); errs.push(...f.errs); await f.ctx.close();
  await b.close();
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK  ' : 'KO  ') + k + (OK[k] ? '' : ' → ' + JSON.stringify(R[k]).slice(0, 900))));
  console.log('VERDICT: ' + (Object.values(OK).every(x => x) ? 'OK' : 'KO')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
