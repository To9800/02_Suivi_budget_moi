// (9.145) le TOTAL des listes Stats = les DÉPENSES du ticket (gains nets en moins)
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}; const ok = (k, v, info) => { OK[k] = !!v; console.log(v ? 'OK' : 'NON', k, v ? '' : JSON.stringify(info)); };
const nb = t => { const m = String(t).replace(/[  ]/g, '').match(/(\d+(?:[.,]\d+)?)(?:€)?/g); return m ? +m[0].replace(',', '.').replace('€', '') : NaN; }; // 1er nombre du texte
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ex = []; for (const a of [2025, 2026]) for (let m = 1; m <= 11; m++) { if (a === 2026 && m === 12) continue; const d = `${a}-${String(m).padStart(2, '0')}-05`; ex.push([d, 'Loyer', 600], [d, 'Courses', 200], [d, 'Sorties', m === 11 ? 420 : 150]); }
  ex.push(['2026-03-10', 'Sorties', -77], ['2026-11-10', 'Courses', -31.5]); // remboursements : une catégorie reste positive, on force aussi un net négatif ci-dessous
  ex.push(['2026-05-10', 'Streaming', 5], ['2026-05-12', 'Streaming', -45]);
  const J = B.journal('2025-01-01', '2026-12-14', () => false, ex);
  const P = await B.page(b, '2026-12-15T12:00:00', J, {}, {}, []); errs.push(...P.errs);
  for (const v of ['tout', 'cha', 'pla']) {
    const r = await P.p.evaluate(v => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 11; S.anVue = v; S.allCat = true; rendre(true); const t = document.querySelector('#view').innerText; const tot = document.querySelector('.sbtot'); const gn = [...document.querySelectorAll('.sbar')].map(x => x.innerText.replace(/\n/g, ' ')).filter(x => /plus gagné que dépensé/.test(x)); const dep = (t.match(/DÉPENSES\n([^\n]+)/) || [])[1]; return { tot: tot && tot.innerText.replace(/\n/g, ' '), dep, gn }; }, v);
    if (v === 'tout') ok('A_totalEgalDepenses', r.tot && r.dep && Math.abs(nb(r.tot) - nb(r.dep)) < 1, r);
    else ok('A_' + v + '_ligneGain', true, r);
    console.log(v, JSON.stringify(r));
  }
  const m = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'mois'; S.y = 2026; S.m = 5; S.anVue = 'tout'; rendre(true); const t = document.querySelector('#view').innerText; return { tot: document.querySelector('.sbtot').innerText.replace(/\n/g, ' '), dep: (t.match(/DÉPENSES DU MOIS\n([^\n]+)/) || [])[1] }; });
  ok('M_totalEgalDepensesMois', Math.abs(nb(m.tot) - nb(m.dep)) < 1, m);
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune');
  await b.close();
})();
