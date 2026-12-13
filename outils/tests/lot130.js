// (9.130, Théo) Stats › Année : sous NON DÉPENSÉ, « dont X mis de côté · Y pris sur (ou restés sur) ton compte courant » ; la somme refait le non dépensé
// Usage : node outils/tests/lot130.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const n = t => +String(t).replace(/[^\d,−-]/g, '').replace(',', '.').replace('−', '-');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [k, liv, att] of [['A_pris', 1400, /dont 15 400 € mis de côté · 2 287 € pris sur ton compte courant/], ['B_restes', 1000, /dont 11 000 € mis de côté · 2 113 € restés sur ton compte courant/], ['C_sansEpargne', 0, /dont 13 113 € restés sur ton compte courant/]]) {
    const ex = []; for (let m = 1; m <= 11; m++) { const d = `2026-${String(m).padStart(2, '0')}-05`; ex.push([d, 'Loyer', 600], [d, 'Courses', 200]); if (liv) ex.push([d, 'Livret A', liv]); }
    const P = await B.page(b, '2026-12-13T12:00:00', B.journal('2026-01-01', '2026-12-12', () => false, ex), {}, {}, []); errs.push(...P.errs);
    const t = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; rendre(); const z = document.querySelector('#view .ndou'); return { ou: z ? z.innerText.replace(/\s+/g, ' ') : '', nd: [...document.querySelectorAll('#view .tl.tot')].map(x => x.innerText)[0] || '' }; });
    ok(k, att.test(t.ou.replace(/ |\xa0/g, ' ')) && /13 113,00/.test(t.nd.replace(/ |\xa0/g, ' ')), t); await P.p.context().close();
  }
  // (comptable) prêt remboursé, prêt versé, retraits > versements : la ligne refait le non dépensé et la barre fait toujours 100
  const run = async (ex) => { const P = await B.page(b, '2026-12-13T12:00:00', B.journal('2025-01-01', '2026-12-12', () => false, []), {}, {}, []); errs.push(...P.errs);
    const t = await P.p.evaluate(ex => { const cs = S.data.categories;
      cs.push({ ligne: 30, nom: 'Prêt à Marc', groupe: 'Épargne', type: 'Épargne', budget: null, suivi: '' }, { ligne: 31, nom: 'Remboursement prêt', groupe: 'Épargne', type: 'Retrait', budget: null, suivi: '' }, { ligne: 32, nom: 'Retrait livret', groupe: 'Épargne', type: 'Retrait', budget: null, suivi: '' });
      ex.forEach(([y, m, cat, mt], i) => S.journal.push({ id: 'x' + i, row: 900 + i, y, m, cat, lib: cat, montant: mt, date: y + '-' + String(m).padStart(2, '0') + '-05' }));
      memo = new Map(); S.tab = 'stats'; S.statsVue = 'annee'; S.anVue = 'tout'; S.y = 2026; rendre(); const q = s => [...document.querySelectorAll(s)].map(x => x.innerText.replace(/\s+/g, ' ').replace(/ |\xa0/g, ' '));
      return { ou: q('#view .ndou')[0] || '', barre: q('#view .bgagn + .note')[0] || '' }; }, ex); await P.p.context().close(); return t; };
  const L = []; for (let m = 1; m <= 11; m++) L.push([2026, m, 'Loyer', 600]);
  const somme = t => [...t.matchAll(/(\d+) € (dépensés|mis de côté|retirés de l'épargne|prêtés ou avancés|remboursés par tes proches|pris sur le compte|sur le compte)/g)].reduce((a, x) => a + (/retirés|remboursés|pris/.test(x[2]) ? -x[1] : +x[1]), 0);
  const d1 = await run([...L, [2026, 3, 'Remboursement prêt', 300]]);
  ok('D_pretRembourse', /300 € remboursés par tes proches · 15 613 € restés sur ton compte courant \(janvier à fin novembre\)/.test(d1.ou) && somme(d1.barre) === 100, d1);
  const d2 = await run([...L, [2026, 3, 'Prêt à Marc', 300]]);
  ok('E_pretVerse', /300 € prêtés ou avancés · 15 013 € restés/.test(d2.ou) && somme(d2.barre) === 100, d2);
  const d3 = await run([...L, [2026, 2, 'Livret A', 200], [2026, 4, 'Retrait livret', 1400]]);
  ok('F_retraitsSup', /1 200 € retirés de l'épargne · 16 513 € restés/.test(d3.ou) && somme(d3.barre) === 100 && /75 € sur le compte/.test(d3.barre), d3);
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 300));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
