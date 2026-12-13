// (9.123) Stats remises en ordre : anneau « sur 100 € » (Tout / Charges fixes / Courantes), abonnements, liste en € touchable,
// boutons d'année, mois touchable → Stats › Mois, graphique du non dépensé sans courbe, Bilans dans Stats (plus dans Progrès)
// Usage : node outils/tests/lot123.js <dossier de l'appli> [dossier captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const somme = a => a.reduce((t, x) => t + x, 0);
(async () => {
  const b = await chromium.launch(); const errs = [];
  // 2025 : Loyer 600, Courses 200, Sorties 80, Streaming 10 par mois ; 2026 (jusqu'au 15 décembre) : Loyer 600, Courses 200, Sorties 150, Streaming 10, + Loyer seul en 2025 d'une catégorie absente en 2026 (Bricoles 50 en 2025)
  const ex = []; for (const a of [2025, 2026]) for (let m = 1; m <= 12; m++) { const d = `${a}-${String(m).padStart(2, '0')}-05`;
    if (a === 2026 && m === 12) continue;
    ex.push([d, 'Loyer', 600], [d, 'Courses', 200], [d, 'Sorties', a === 2025 ? 80 : 150], [d, 'Streaming', 10]); if (a === 2025) ex.push([d, 'Bricoles', 50]); }
  const J = B.journal('2025-01-01', '2026-12-14', () => false, ex);
  const P = await B.page(b, '2026-12-15T12:00:00', J, {}, {}, []); errs.push(...P.errs);
  const vue = v => P.p.evaluate(v => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; S.anVue = v; rendre(true);
    const t = document.body.innerText.replace(/[  ]/g, ' '), bloc = (t.match(/OÙ PART L'ARGENT EN 2026[\s\S]*?EN EUROS/) || [''])[0];
    const lignes = [...bloc.matchAll(/\n([^\n]+?)(?: essentiel)?\n(\d+) €(?:\n(\d+) €)?/g)].map(m => [m[1], +m[2], m[3] == null ? null : +m[3]]).filter(l => l[0] !== 'COURANTES');
    return { bloc, lignes, anneau: !!document.querySelector('svg[aria-label="Sur 100 € dépensés"]'), seg: [...document.querySelectorAll('[data-act="anvue"]')].map(x => x.textContent + (x.classList.contains('on') ? '*' : '')) }; }, v);
  // A : vue Tout = 3 familles qui font 100 ; plaisir = Sorties (150 / 960 = 16 %), l'an passé 80 / 940 ≈ 9 %
  const t = await vue('tout');
  const fam = Object.fromEntries(t.lignes.map(l => [l[0], l]));
  ok('A_tout', t.anneau && fam['Charges fixes'] && fam['Essentiels'] && fam['Plaisir'] && somme(t.lignes.map(l => l[1])) === 100 && fam['Plaisir'][1] === 16 && somme(t.lignes.map(l => l[2])) === 100, t.lignes);
  if (CAP) { await P.p.evaluate(() => { const s = [...document.querySelectorAll('.sec')].find(x => /OÙ PART/.test(x.textContent)); s && s.scrollIntoView(); }); await P.p.screenshot({ path: CAP + '/tout.png' }); }
  // B : vue Charges fixes = Loyer + Streaming (100), abonnements écrits
  const f = await vue('fix');
  ok('B_fixes', f.lignes.map(l => l[0]).join() === 'Loyer,Streaming' && somme(f.lignes.map(l => l[1])) === 100 && /Abonnements : 110 € de janvier à fin novembre, soit 1 € sur 100 € de toutes/.test(f.bloc.replace(/\n/g, ' ')), f);
  // C : vue Courantes (départ) = Courses (essentiel) + Sorties ; l'an passé compte aussi Bricoles (reste de l'an passé)
  const c = await vue(undefined);
  ok('C_courantes', c.seg.join() === 'TOUT,CHARGES FIXES,COURANTES*' && c.lignes.map(l => l[0]).join() === 'Courses,Sorties,Autres' && somme(c.lignes.map(l => l[2])) === 100 && somme(c.lignes.map(l => l[1])) === 100 && /essentiel/.test(c.bloc), c);
  if (CAP) { await P.p.evaluate(() => { const s = [...document.querySelectorAll('.sec')].find(x => /OÙ PART/.test(x.textContent)); s && s.scrollIntoView(); }); await P.p.screenshot({ path: CAP + '/courantes.png' }); }
  // D : liste en € touchable (›), ouvre la fiche
  const d = await P.p.evaluate(() => { const bt = document.querySelector('.sbar[data-act="fiche"]'); const fl = /›/.test(bt.textContent); bt.click(); return fl && S.form && S.form.mode === 'fiche'; });
  ok('D_liste', d, d);
  // E : boutons d'année ‹ 2025 et pas de › (année en cours)
  const e = await P.p.evaluate(() => { fermer(); S.anVue = 'cour'; rendre(true); const a = [...document.querySelectorAll('[data-act="an-y"]')].map(x => x.textContent); document.querySelector('[data-act="an-y"]').click(); const y1 = S.y; const a2 = [...document.querySelectorAll('[data-act="an-y"]')].map(x => x.textContent); return { a, y1, a2 }; });
  ok('E_annees', e.a.join() === '‹ 2025' && e.y1 === 2025 && e.a2.join() === '2026 ›', e);
  // F : toucher un mois du graphique → Stats › Mois de ce mois (on reste dans Stats)
  const g = await P.p.evaluate(() => { S.y = 2026; rendre(true); document.querySelector('[data-act="gomois"][data-m="3"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); return { tab: S.tab, v: S.statsVue, m: S.m }; });
  ok('F_mois', g.tab === 'stats' && g.v === 'mois' && g.m === 3, g);
  // G : graphique du non dépensé sans courbe du cumul
  const h = await P.p.evaluate(() => { S.statsVue = 'annee'; rendre(true); const sv = document.querySelector('svg[aria-label="Non dépensé par mois"]'); return sv ? sv.querySelectorAll('path').length : -1; });
  ok('G_sansCourbe', h === 0, h);
  // J (utilisateur) : retour depuis Stats › Mois ouvert par le graphique → Stats › Année
  await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; rendre(true); document.querySelector('[data-act="gomois"][data-m="3"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); armerRetour(); });
  await P.p.evaluate(() => history.back()); await P.p.waitForTimeout(400);
  const jj = await P.p.evaluate(() => ({ tab: S.tab, v: S.statsVue }));
  ok('J_retour', jj.tab === 'stats' && jj.v === 'annee', jj);
  // K (code-donnees) : Stats › ‹ 2025, retour du téléphone → Accueil au mois en cours ; ‹ puis saisie = mois affiché
  await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; rendre(true); document.querySelector('[data-act="an-y"]').click(); armerRetour(); });
  await P.p.evaluate(() => history.back()); await P.p.waitForTimeout(400);
  const kk = await P.p.evaluate(() => { const a = { tab: S.tab, y: S.y, m: S.m, nav: !!S.navStats }; document.querySelector('[data-act="prev"]').click(); ouvrirSaisie(null); a.saisie = S.form.y + '-' + S.form.m; fermer(); return a; });
  ok('K_retourTel', kk.tab === 'home' && kk.y === 2026 && kk.m === 12 && !kk.nav && kk.saisie === '2026-11', kk);
  // H : Bilans dans Stats, plus dans Progrès
  const k = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; rendre(true); const seg = [...document.querySelectorAll('[data-act^="sv:"]')].map(x => x.textContent); S.statsVue = 'bilans'; rendre(true); const bil = /BILANS/.test(document.querySelector('#view').innerText);
    S.statsVue = 'progres'; rendre(true); const pt = [...document.querySelectorAll('.ptabs button')].map(x => x.textContent); return { seg, bil, pt }; });
  ok('H_bilans', k.seg.includes('BILANS') && k.bil && !k.pt.includes('BILANS'), k);
  // I (avocat) : après un saut en 2025 dans Stats, « + » saisit au mois en cours et l'Accueil revient au mois en cours
  const i = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; rendre(true); document.querySelector('[data-act="an-y"]').click(); ouvrirSaisie(null); const f = { y: S.form && S.form.y, m: S.form && S.form.m }; fermer();
    document.querySelector('[data-act="tab:home"]').click(); return { f, y: S.y, m: S.m, tab: S.tab }; });
  ok('I_retourMois', i.y === 2026 && i.m === 12 && i.tab === 'home', i);
  // L (9.124) épargne sur 100 € gagnés (repère 20 €) : Livret A 400 € par mois de 2026 pour 2 000 € de salaire → 20 €, en vert
  const lm = await P.p.evaluate(() => { for (let m = 1; m <= 11; m++) S.journal.push({ id: 'ep' + m, row: 2000 + m, y: 2026, m, mois: 'x', lib: 'Livret A', cat: 'Livret A', montant: 400, date: '2026-' + String(m).padStart(2, '0') + '-02' });
    memo = new Map(); S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; S.anVue = 'tout'; rendre(true); const tA = document.body.innerText.replace(/[\u00a0\u202f]/g, ' '), vertA = !!document.querySelector('.note b.c-ok');
    S.statsVue = 'mois'; S.m = 11; rendre(true); const tM = document.body.innerText.replace(/[\u00a0\u202f]/g, ' ');
    return { a: (tA.match(/🐷 Sur 100 € gagnés[^\n]*/) || [''])[0], vertA, m: (tM.match(/🐷 Sur 100 € gagnés[^\n]*/) || [''])[0], titreM: /OÙ PART L'ARGENT EN NOVEMBRE/.test(tM), entete: /\nnov\.?\s*\n?oct/i.test(tM), anneauM: !!document.querySelector('svg[aria-label="Sur 100 € dépensés"]'), listeM: !!document.querySelector('[data-act="fiche"]') && /EN EUROS/.test(tM) }; });
  ok('L_epargne', /tu en as mis 20 € de côté \(repère : 20 €\)/.test(lm.a) && lm.vertA && /en novembre, tu en as mis 20 € de côté/.test(lm.m), lm);
  ok('M_anneauMois', lm.titreM && lm.anneauM && !lm.listeM, lm);
  await b.close();
  for (const x in OK) console.log((OK[x] ? 'OK ' : 'NON ') + x + ' ' + JSON.stringify(R[x]).slice(0, 500));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
