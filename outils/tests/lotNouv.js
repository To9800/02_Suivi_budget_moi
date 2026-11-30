// (9.62) Pastille « nouveautés » de l'accueil + plus grosse dépense sans les essentiels
// Usage : node outils/tests/lotNouv.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch();
  const { p, errs } = await B.page(b, '2026-11-27T13:30:00', B.journal('2026-11-01', '2026-11-27', () => false), {}, {}, []);
  // A : un élément débloqué jamais vu → pastille ; toucher → Stats › Progrès › Style ; la pastille ne revient pas
  const a = await p.evaluate(async () => { const e = etatJeu(), L = tousCosm().filter(o => o.niv > 1 && debloque(o, e.niv));
    if (!L.length) return { vide: true, niv: e.niv };
    LS.set('cosmVus', L.slice(1).map(o => o.t + ':' + o.id)); LS.del('cosmAnn'); S.tab = 'home'; rendre(true);
    const r = { avant: !!document.querySelector('[data-act="nouv-go"]'), txt: (document.querySelector('[data-act="nouv-go"]') || {}).innerText };
    return r; });
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'nouv-accueil.png') });
  const a2 = await p.evaluate(() => { const bt = document.querySelector('[data-act="nouv-go"]'); if (bt) bt.click(); const r = [S.tab, S.progT, !!document.querySelector('.nbadge')]; S.tab = 'home'; rendre(true); r.push(!!document.querySelector('[data-act="nouv-go"]')); return r; });
  ok('A_pastille', a.avant && /1 nouveauté/.test(a.txt) && JSON.stringify(a2) === `["stats","style",true,false]`, { a, a2 });
  // B : plus grosse dépense = hors essentiels (Courses exclu des séries)
  const g = await p.evaluate(() => { const ex = exclusSerie(); S.journal.push({ id: 'zz1', mois: 'Novembre 2026', y: 2026, m: 11, date: '2026-11-20', lib: 'Gros plein', cat: ex[0] || 'Courses', montant: 999, type: 'Dépense' }, { id: 'zz2', mois: 'Novembre 2026', y: 2026, m: 11, date: '2026-11-21', lib: 'Resto', cat: Object.keys(calc(2026, 11).par).find(n => estCourante(n) && !ex.includes(n)) || 'Sorties', montant: 61, type: 'Dépense' });
    memo = new Map(); const b = bilanMois(2026, 11); return { ex, gros: b.gros && [b.gros.lib, b.gros.montant] }; });
  ok('B_grosSansEssentiels', g.ex.length && g.gros && g.gros[0] === 'Resto', g);
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
