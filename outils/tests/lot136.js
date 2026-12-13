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
  ok('B_noteEnDepense', /Noter les 37 € manquants en dépense \(Divers\)/.test(bb.chip.replace(/[  ]/g, ' ')) && b2.n === 1 && b2.lib === 'Écart de solde' && b2.cat === 'Divers' && b2.montant === 37 && b2.base && b2.juste && b2.q && !b2.sem && b2.ecart, { bb, b2 });
  // C : écart de 10 € seulement, ou écart positif : pas de bouton
  const c = await p.evaluate(() => { ouvrirSolde(); const cal = soldeCalcule(now.getFullYear(), now.getMonth() + 1); S.form.banque = String(Math.round((cal - 10) * 100) / 100).replace('.', ','); majSolde(); const p1 = document.querySelector('#secdep').innerText;
    S.form.banque = String(Math.round((cal + 50) * 100) / 100).replace('.', ','); majSolde(); return [p1, document.querySelector('#secdep').innerText]; });
  ok('C_petitOuPositif', c[0] === '' && c[1] === '', c);
  // D : Réglages : l'interrupteur existe
  const d = await p.evaluate(() => { fermer(); ouvrirReglages(); return /Écart du solde en dépense/.test(document.querySelector('#sheetIn').innerText); });
  ok('D_reglage', d, d);
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 400));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
