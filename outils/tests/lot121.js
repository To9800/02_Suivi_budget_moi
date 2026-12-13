// (9.121) Stats : « Mes années côte à côte » (fiche d'une catégorie) et « Sur 100 € dépensés » (Stats › Année)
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
  const c = await P.p.evaluate(() => { fermer(); S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; rendre(true); const t = document.body.innerText;
    const bloc = (t.match(/SUR 100 € DÉPENSÉS[\s\S]*?voici où ils sont partis[^\n]*/) || [''])[0];
    const v = [...bloc.matchAll(/(\d+) €/g)].map(m => +m[1]); return { bloc, v }; });
  const somme = arr => arr.reduce((t, x) => t + x, 0);
  // les montants de 2026 (gras) sont aux positions paires après le titre (« SUR 100 € » compte 1)
  const vals = c.v.slice(1, -1); const m26 = vals.filter((_, i) => i % 2 === 0), m25 = vals.filter((_, i) => i % 2 === 1);
  ok('C_cent', somme(m26) === 100 && (m25.length === 0 || somme(m25) === 100) && /2025/.test(c.bloc), c);
  if (CAP) { await P.p.evaluate(() => { const s = [...document.querySelectorAll('.sec')].find(x => /SUR 100/.test(x.textContent)); s && s.scrollIntoView(); }); await P.p.screenshot({ path: CAP + '/cent.png' }); }
  // E (relecture) : l'an passé avait aussi du Loyer (900 €) absent cette année → à droite Sorties ≈ 10 €, pas 100 €
  const e = await P.p.evaluate(() => { S.journal = S.journal.filter(x => !(x.y === 2025)); S.journal.push({ id: 'l1', row: 990, y: 2025, m: 1, mois: 'Janvier 2025', lib: 'Sorties', cat: 'Sorties', montant: 100, date: '2025-01-05' }, { id: 'l2', row: 991, y: 2025, m: 1, mois: 'Janvier 2025', lib: 'Loyer', cat: 'Loyer', montant: 900, date: '2025-01-05' });
    memo = new Map(); S.y = 2026; rendre(true); const t = (document.body.innerText.match(/SUR 100 € DÉPENSÉS[\s\S]*?voici/) || [''])[0]; return t.replace(/\n/g, ' '); });
  ok('E_restePasse', /Sorties \d+ € 10 €/.test(e) && !/ 1 €/.test(e), e);
  const vide = await P.p.evaluate(() => { S.journal = S.journal.filter(e => e.y === 2027); memo = new Map(); S.form = { mode: 'fiche', cat: 'Sorties' }; rendreForm(); ouvrirSheet(); return anneesCote('Sorties') + '|' + [...new Set(S.journal.map(e => e.y))].join(','); });
  ok('D_uneAnnee', /^\|/.test(vide), vide);
  await b.close();
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'NON ') + k + ' ' + JSON.stringify(R[k]).slice(0, 400));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
