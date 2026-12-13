// (9.121) « Mes années côte à côte » (fiche d'une catégorie) ; (9.122) recherche par montant. « Sur 100 € » : voir lot123
// Usage : node outils/tests/lot121.js <dossier de l'appli> [dossier captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  // 2025 et 2026 complètes + 2027 jusqu'au 15 mars ; Sorties : 50 € par mois en 2025, 60 € en 2026, 70 € en 2027
  const ex = []; for (const [a, v] of [[2025, 50], [2026, 60], [2027, 70]]) for (let m = 1; m <= (a === 2027 ? 3 : 12); m++) ex.push([`${a}-${String(m).padStart(2, '0')}-05`, 'Sorties', v]);
  const J = B.journal('2025-01-01', '2027-03-14', () => false, ex);
  const P = await B.page(b, '2027-03-15T12:00:00', J, {}, {}, []); errs.push(...P.errs);
  const a = await P.p.evaluate(() => { S.y = 2027; S.m = 3; S.form = { mode: 'fiche', cat: 'Sorties' }; rendreForm(); ouvrirSheet(); const t = $('#sheetIn').innerText;
    return { t: (t.match(/MES ANNÉES[\s\S]*?à la même période[^\n]*/) || [''])[0], n: (t.match(/^20\d\d/gm) || []).length }; });
  ok('A_cote', /600/.test(a.t) && /720/.test(a.t) && /2027/.test(a.t) && /fin février : 140 € en 2027, 120 € en 2026 à la même période \(\+17 %\)/.test(a.t.replace(/ | /g, ' ')), a);
  if (CAP) { await P.p.waitForTimeout(600); await P.p.evaluate(() => { const s = [...document.querySelectorAll('#sheetIn .sec')].find(x => /CÔTE/.test(x.textContent)); s && s.scrollIntoView(); }); await P.p.screenshot({ path: CAP + '/fiche.png' }); }
  await P.p.evaluate(() => fermer());
  const vide = await P.p.evaluate(() => { S.journal = S.journal.filter(e => e.y === 2027); memo = new Map(); S.form = { mode: 'fiche', cat: 'Sorties' }; rendreForm(); ouvrirSheet(); return anneesCote('Sorties') + '|' + [...new Set(S.journal.map(e => e.y))].join(','); });
  ok('D_uneAnnee', /^\|/.test(vide), vide);
  // F (9.122) recherche par montant : « 42,90 » exact, « 42 » = 42,00 à 42,99, « 4 » ne prend pas 42
  const f = await P.p.evaluate(() => { S.journal.push({ id: 'm1', row: 995, y: 2027, m: 2, mois: 'Février 2027', lib: 'Fnac', cat: 'Sorties', montant: 42.9, date: '2027-02-02' }, { id: 'm2', row: 996, y: 2026, m: 5, mois: 'Mai 2026', lib: 'Gare', cat: 'Sorties', montant: 42, date: '2026-05-02' });
    const n = q => { S.filtre = { q, cat: null, grp: null }; return lignesMois().filter(x => x.e.id === 'm1' || x.e.id === 'm2').map(x => x.e.id).sort().join(','); };
    return [n('42,90'), n('42.9'), n('42'), n('4'), n('42,90 €'), n('fnac')]; });
  ok('F_montant', JSON.stringify(f) === '["m1","m1","m1,m2","","m1","m1"]', f);
  await b.close();
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'NON ') + k + ' ' + JSON.stringify(R[k]).slice(0, 400));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
