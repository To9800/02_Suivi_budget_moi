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
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 300));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
