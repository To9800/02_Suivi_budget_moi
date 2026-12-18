// (9.143) bouton retour = écran d'avant (pile des écrans)
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}; const ok = (k, v, info) => { OK[k] = !!v; if (!v) console.log('KO', k, JSON.stringify(info)); else console.log('OK', k); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ex = []; for (let m = 1; m <= 11; m++) { const d = `2026-${String(m).padStart(2, '0')}-05`; ex.push([d, 'Loyer', 600], [d, 'Courses', 200], [d, 'Sorties', 150]); }
  const J = B.journal('2026-01-01', '2026-12-14', () => false, ex);
  const P = await B.page(b, '2026-12-15T12:00:00', J, {}, {}, []); errs.push(...P.errs);
  const go = f => P.p.evaluate(f);
  await go(() => { SVGElement.prototype.click = function () { this.dispatchEvent(new MouseEvent('click', { bubbles: true })); }; });
  const etat = () => go(() => ({ tab: S.tab, sv: S.statsVue, y: S.y, m: S.m, cat: S.filtre.cat, toast: !!document.querySelector('.toast,#toast')?.textContent }));
  const retour = () => go(() => { try { history.replaceState(null, ''); } catch (e) {} dispatchEvent(new PopStateEvent('popstate')); return { tab: S.tab, sv: S.statsVue, y: S.y, m: S.m, nav: S.navStats }; });
  await go(() => { S.tab = 'home'; rendre(true); });
  await go(() => { document.querySelector('[data-act="tab:journal"]').click(); });
  await go(() => { S.statsVue = 'annee'; S.y = 2026; document.querySelector('[data-act="tab:stats"]').click(); });
  await go(() => { document.querySelector('[data-act="gomois"]').click(); });
  const a0 = await etat(); ok('A0_mois', a0.tab === 'stats' && a0.sv === 'mois', a0);
  const r1 = await retour(); ok('A1_retourAnnee', r1.tab === 'stats' && r1.sv === 'annee', r1);
  const r2 = await retour(); ok('A2_retourJournal', r2.tab === 'journal', r2);
  const r3 = await retour(); ok('A3_retourAccueil', r3.tab === 'home', r3);
  const r4 = await retour(); ok('A4_resteAccueil', r4.tab === 'home', r4);
  // B : filtre du Journal (accueil → ticket « charges » → journal filtré → retour = accueil) et mois navigué dans Stats
  await go(() => { document.querySelector('[data-act="grp:fix"]') && document.querySelector('[data-act="grp:fix"]').click(); });
  const b0 = await etat(); const bR = await retour(); ok('B_filtreRetourAccueil', b0.tab === 'journal' && !!b0.cat === false && bR.tab === 'home' && !(await go(() => S.filtre.grp)), { b0, bR });
  // C : changer de mois avec les flèches ne crée pas d'écran ; retour depuis Stats Année = accueil
  await go(() => { S.statsVue = 'annee'; document.querySelector('[data-act="tab:stats"]').click(); });
  await go(() => { document.querySelector('[data-act="sv:mois"]') && document.querySelector('[data-act="sv:mois"]').click(); });
  await go(() => { const f = document.querySelector('[data-act="mo-y"]'); f && f.click(); });
  const c1 = await retour(); ok('C1_moisPuisAnnee', c1.tab === 'stats' && c1.sv === 'annee', c1);
  const c2 = await retour(); ok('C2_accueil', c2.tab === 'home', c2);
  // D : fenêtre ouverte : le retour ferme la fenêtre d'abord, sans changer d'écran
  await go(() => { document.querySelector('[data-act="tab:journal"]').click(); });
  await go(() => { ouvrirSaisie(null); });
  const d1 = await retour(); const d2 = await go(() => ({ sheet: document.querySelector('#sheet').classList.contains('on'), tab: S.tab }));
  ok('D_fermeFenetre', !d2.sheet && d2.tab === 'journal', d2);
  const d3 = await retour(); ok('D2_puisAccueil', d3.tab === 'home', d3);
  // F : revenir à l'accueil par l'onglet vide la pile : un retour = le message, jamais un écran déjà quitté
  await go(() => { for (const t of ['journal', 'home', 'stats', 'home']) document.querySelector('[data-act="tab:' + t + '"]').click(); });
  const f1 = await retour(); const f2 = await go(() => PILE.length); ok('F_accueilVidePile', f1.tab === 'home' && f2 === 0, { f1, f2 });
  // E : pile bornée
  const e = await go(() => { for (let i = 0; i < 80; i++) { S.tab = i % 2 ? 'prevu' : 'journal'; rendre(true); } return PILE.length; });
  ok('E_pileBornee', e <= 30, e);
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune');
  await b.close();
})();
