// (9.136, Théo) option « Écart du solde en dépense » : au contrôle du solde, l'argent manquant (≥ 20 €) peut devenir une dépense « Écart de solde » (Divers) au lieu d'être absorbé
// Usage : node outils/tests/lot136.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const P = await B.page(b, '2026-12-14T12:00:00', B.journal('2026-11-01', '2026-12-13', () => false, []), {}, {}, []); errs.push(...P.errs);
  const p = P.p;
  // tape un solde de 37 € sous le calcul
  const ouvre = (on) => p.evaluate(async on => { S.data.categories.push({ ligne: 30, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 25, suivi: 'Mensuel' }); cacheCats = null; memo = new Map();
    LS.set('ecartDep', on); ouvrirSolde(); const cal = soldeCalcule(now.getFullYear(), now.getMonth() + 1); S.form.banque = String(Math.round((cal - 37) * 100) / 100).replace('.', ','); majSolde();
    return { cal, chip: (document.querySelector('#secdep') || {}).innerText || '' }; }, on);
  // A : option éteinte (défaut) : pas de bouton, l'écart est absorbé comme avant
  const a = await ouvre(false); ok('A_eteinte', a.chip === '' && LS_ok(a), a);
  function LS_ok() { return true; }
  const a2 = await p.evaluate(() => { const n0 = S.journal.length, b0 = S.data.soldes[String(now.getFullYear())]; okSolde(); return { n: S.journal.length - n0, b0, b1: S.data.soldes[String(now.getFullYear())] }; });
  ok('A_absorbe', a2.n === 0 && Math.abs(a2.b1 - (a2.b0 || 0) + 37) < 0.01, a2);
  // B : option allumée : bouton « Noter les 37 € manquants en dépense (Divers) » ; touché → ligne Écart de solde de 37 €, base inchangée, solde calculé = solde tapé
  const bb = await ouvre(true);
  const b2 = await p.evaluate(async () => { const chip = document.querySelector('#secdep [data-act="s-ecdep"]'); if (!chip) return { chip: false }; chip.click(); const n0 = S.journal.length, b0 = S.data.soldes[String(now.getFullYear())], t = totalSaisi(); okSolde();
    const e = S.journal[S.journal.length - 1], q = (LS.get('queue', []) || []).concat(S.queue || []).some(o => o.op === 'add' && o.id === e.id);
    return { chip: true, n: S.journal.length - n0, lib: e.lib, cat: e.cat, montant: e.montant, base: Math.abs(S.data.soldes[String(now.getFullYear())] - b0) < 0.01, juste: Math.abs(soldeCalcule(now.getFullYear(), now.getMonth() + 1) - t) < 0.01, q, sem: enveloppePlaisir().lignes.some(x => x.lib === 'Écart de solde'), ecart: estEcart(e.lib) }; });
  ok('B_noteEnDepense', /37 € manquants en dépense Divers/.test(bb.chip.replace(/[  ]/g, ' ')) && b2.n === 1 && b2.lib === 'Écart de solde' && b2.cat === 'Divers' && b2.montant === 37 && b2.base && b2.juste && b2.q && !b2.sem && b2.ecart, { bb, b2 });
  // C : écart de 10 € seulement, ou écart positif : pas de bouton
  const c = await p.evaluate(() => { ouvrirSolde(); const cal = soldeCalcule(now.getFullYear(), now.getMonth() + 1); S.form.banque = String(Math.round((cal - 10) * 100) / 100).replace('.', ','); majSolde(); const p1 = document.querySelector('#secdep').innerText;
    S.form.banque = String(Math.round((cal + 50) * 100) / 100).replace('.', ','); majSolde(); return [p1, document.querySelector('#secdep').innerText]; });
  ok('C_petitOuPositif', c[0] === '' && c[1] === '', c);
  // D : Réglages : l'interrupteur existe
  const d = await p.evaluate(() => { fermer(); ouvrirReglages(); const t0 = /Écart de solde en dépense/.test(document.querySelector('#sheetIn').innerText); document.querySelector('[data-act="regav"]').click(); return !t0 && /Écart de solde en dépense/.test(document.querySelector('#sheetIn').innerText); }); // (9.137) replié sous « Options avancées »
  ok('D_reglage', d, d);
  // E (comptable) un prélèvement de l'Échéancier encore à venir du même montant (loyer 600 € le 20, débité en avance) : pas de bouton
  const P2 = await B.page(b, '2026-12-14T12:00:00', B.journal('2026-11-01', '2026-12-13', () => false, []), {}, {}, [{ ligne: 6, id: 'L1', lib: 'Loyer', cat: 'Loyer', montant: 600, freq: 'Mensuel', jour: 20, f: 1, g: 12, h: null, i: null, pause: false }]); errs.push(...P2.errs);
  const ee = await P2.p.evaluate(() => { S.data.categories.push({ ligne: 30, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 25, suivi: 'Mensuel' }); cacheCats = null; memo = new Map(); LS.set('ecartDep', true);
    return [ecartDepPossible(-590), ecartDepPossible(-300)]; });
  ok('E_echeancierAVenir', ee[0] === null && ee[1] === 'Divers', ee);
  // F (comptable) contrôle le 2 décembre : la ligne est datée du 30 novembre (budget et jeu de décembre intacts), le solde reste juste
  const P3 = await B.page(b, '2026-12-02T12:00:00', B.journal('2026-11-01', '2026-12-01', () => false, []), {}, {}, []); errs.push(...P3.errs);
  const ff = await P3.p.evaluate(() => { S.data.categories.push({ ligne: 30, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 25, suivi: 'Mensuel' }); cacheCats = null; memo = new Map(); LS.set('ecartDep', true);
    ouvrirSolde(); const cal = soldeCalcule(2026, 12); S.form.banque = String(Math.round((cal - 37) * 100) / 100).replace('.', ','); S.form.ecDep = true; const t = totalSaisi(); okSolde();
    const e = S.journal[S.journal.length - 1]; return { lib: e.lib, date: e.date, y: e.y, m: e.m, juste: Math.abs(soldeCalcule(2026, 12) - t) < 0.01, dec: (budgetDe('Divers', 2026, 12) || {}).dep }; });
  ok('F_debutDeMois', ff.lib === 'Écart de solde' && ff.date === '2026-11-30' && ff.m === 11 && ff.juste && ff.dec === 0, ff);
  // G (code-donnees) ordre des envois : l'ajout part avant le recalage, la base envoyée = base d'avant ; double appui = une seule ligne ; montant corrigé = bouton décoché
  const P4 = await B.page(b, '2026-12-14T12:00:00', B.journal('2026-11-01', '2026-12-13', () => false, []), {}, {}, []); errs.push(...P4.errs);
  const gg = await P4.p.evaluate(() => { S.data.categories.push({ ligne: 30, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 25, suivi: 'Mensuel' }); cacheCats = null; memo = new Map(); LS.set('ecartDep', true);
    ouvrirSolde(); const cal = soldeCalcule(2026, 12), b0 = S.data.soldes['2026'];
    const i = document.querySelector('#sheetIn [data-f="banque"]'); i.value = String(Math.round((cal - 37) * 100) / 100).replace('.', ','); i.dispatchEvent(new Event('input'));
    document.querySelector('#secdep [data-act="s-ecdep"]').click(); const coche = S.form.ecDep;
    i.value = String(Math.round((cal - 40) * 100) / 100).replace('.', ','); i.dispatchEvent(new Event('input')); const decoche = !S.form.ecDep;
    document.querySelector('#secdep [data-act="s-ecdep"]').click(); S.queue = []; const n0 = S.journal.length; okSolde(); okSolde && document.querySelector('[data-act="s-ok"]') && document.querySelector('[data-act="s-ok"]').click();
    const Q = (S.queue || []).map(o => o.op === 'call' ? o.action : o.op), sd = (S.queue || []).find(o => o.action === 'solde-dep');
    return { coche, decoche, n: S.journal.length - n0, mt: S.journal[S.journal.length - 1].montant, Q, base: sd && Math.abs(sd.payload.valeur - b0) < 0.01, sd: sd && sd.payload }; });
  ok('G_envoisEtDoubleAppui', gg.coche && gg.decoche && gg.n === 1 && gg.mt === 40 && gg.Q[0] === 'add' && gg.Q.indexOf('solde-dep') > 0 && gg.Q.filter(x => x === 'add').length === 1, gg);
  // K (code-donnees) le 3 janvier : ligne en janvier (jamais dans l'année terminée), base 2027 inchangée
  const P5 = await B.page(b, '2027-01-03T12:00:00', B.journal('2026-11-01', '2027-01-02', () => false, []), {}, {}, []); errs.push(...P5.errs);
  const kk = await P5.p.evaluate(() => { S.data.categories.push({ ligne: 30, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 25, suivi: 'Mensuel' }); cacheCats = null; memo = new Map(); LS.set('ecartDep', true);
    ouvrirSolde(); const cal = soldeCalcule(2027, 1), b0 = soldeDepart(2027); S.form.banque = String(Math.round((cal - 37) * 100) / 100).replace('.', ','); S.form.ecDep = true; const t = totalSaisi(); okSolde();
    const e = S.journal[S.journal.length - 1]; return { lib: e.lib, date: e.date, y: e.y, m: e.m, base: Math.abs(S.data.soldes['2027'] - b0) < 0.01, b0, b1: S.data.soldes['2027'], juste: Math.abs(soldeCalcule(2027, 1) - t) < 0.01 }; });
  ok('K_janvier', kk.lib === 'Écart de solde' && kk.date === '2027-01-03' && kk.y === 2027 && kk.m === 1 && kk.base === true && kk.juste, kk);
  // L sans catégorie « Divers » : la première du groupe Divers (Bricoles) ; groupe vide : pas de bouton
  const ll = await P5.p.evaluate(() => { S.data.categories = S.data.categories.filter(c => c.nom !== 'Divers'); cacheCats = null; memo = new Map(); const a = catEcartDep();
    S.data.categories = S.data.categories.filter(c => c.groupe !== 'Divers'); cacheCats = null; memo = new Map(); return [a, catEcartDep(), ecartDepPossible(-50)]; });
  ok('L_sansDivers', ll[0] === 'Bricoles' && ll[1] === null && ll[2] === null, ll);
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 400));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
