// (9.127, Théo) fenêtre « Achats plaisir » à 3 onglets : chaque ligne de l'accueil ouvre son onglet (🎈 → SEMAINE, plus les réglages),
// onglet SEMAINE = plaisirs depuis lundi (même total que l'accueil), réglages en bas avec retour à l'onglet d'où l'on vient
// Usage : node outils/tests/lotAch3.js <dossier de l'appli> [dossier captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  // dimanche 13/12/2026 : lundi = 07/12 ; Sorties 9 (mar. 08), Bricoles 7 (jeu. 10) ; Sorties 30 le 06/12 (semaine d'avant, hors compte) ; Courses 40 (pas du plaisir)
  const J = B.journal('2026-12-01', '2026-12-12', () => false, [['2026-12-08', 'Sorties', 9], ['2026-12-10', 'Bricoles', 7], ['2026-12-06', 'Sorties', 30], ['2026-12-09', 'Courses', 40]]);
  const P = await B.page(b, '2026-12-13T12:00:00', J, {}, {}, []); errs.push(...P.errs); const p = P.p;
  const t = () => p.evaluate(() => document.querySelector('#sheetIn').innerText);
  const onglet = () => p.evaluate(() => { const o = document.querySelector('#sheetIn .achtabs .on'); return o ? o.textContent : ''; });
  // A : 🎈 ouvre SEMAINE (et plus les réglages) ; total = celui de l'accueil
  const acc = await p.evaluate(() => { S.tab = 'home'; rendre(); const l = document.querySelector('[data-act="semaine"]'); return l ? l.innerText.replace(/\n/g, ' ') : ''; });
  await p.click('[data-act="semaine"]'); await p.waitForTimeout(300);
  const a = { acc, on: await onglet(), t: await t(), tabs: await p.evaluate(() => [...document.querySelectorAll('#sheetIn .achtabs button')].map(x => x.textContent)) };
  ok('A_semaine', /16\s€\s\/\s/.test(acc) && a.on === 'SEMAINE' && /DEPUIS LE 7\/12/.test(a.t) && /16\s€/.test(a.t) && !/TAUX HORAIRE NET/.test(a.t) && a.tabs.join() === 'ENVIES,SEMAINE,PETITS ACHATS', a);
  // B : la liste de la semaine (2 lignes, pas celle du 06/12 ni les courses)
  const lb = await p.evaluate(() => [...document.querySelectorAll('#sheetIn [data-act="edit"]')].map(x => x.innerText.replace(/\s+/g, ' ')));
  ok('B_lignes', lb.length === 2 && /jeu\. 10\/12/.test(lb[0]) && /mar\. 8\/12/.test(lb[1]), lb);
  if (CAP) await p.screenshot({ path: CAP + '/ach3-semaine.png' });
  // C : changer d'onglet sans refermer
  await p.click('#sheetIn [data-act="ach-tab"][data-v="petits"]'); await p.waitForTimeout(200);
  const c1 = { on: await onglet(), ouvert: await p.evaluate(() => document.querySelector('#sheet').classList.contains('on')) };
  await p.click('#sheetIn [data-act="ach-tab"][data-v="envies"]'); await p.waitForTimeout(200);
  const c2 = { on: await onglet(), t: /METTRE EN LISTE D'ENVIES/.test(await t()) };
  ok('C_onglets', c1.on === 'PETITS ACHATS' && c1.ouvert && c2.on === 'ENVIES' && c2.t, { c1, c2 });
  if (CAP) await p.screenshot({ path: CAP + '/ach3-envies.png' });
  // D : réglages en bas → retour à l'onglet d'où l'on vient (bouton ‹ et après ENREGISTRER)
  await p.click('#sheetIn [data-act="ach-tab"][data-v="semaine"]'); await p.click('#sheetIn [data-act="achats-reglages"]'); await p.waitForTimeout(200);
  const d0 = /TAUX HORAIRE NET/.test(await t());
  await p.click('#sheetIn .back'); await p.waitForTimeout(200); const d1 = await onglet();
  await p.click('#sheetIn [data-act="achats-reglages"]'); await p.click('#sheetIn [data-act="ach-ok"]'); await p.waitForTimeout(300); const d2 = await onglet();
  ok('D_reglages', d0 && d1 === 'SEMAINE' && d2 === 'SEMAINE', { d0, d1, d2 });
  // G (utilisateur) : retour du téléphone dans les réglages → l'onglet de départ, pas l'accueil
  await p.evaluate(() => armerRetour()); await p.click('#sheetIn [data-act="achats-reglages"]'); await p.waitForTimeout(200);
  await p.evaluate(() => history.back()); await p.waitForTimeout(400);
  const g = { on: await onglet(), ouvert: await p.evaluate(() => document.querySelector('#sheet').classList.contains('on')) };
  ok('G_retourTel', g.on === 'SEMAINE' && g.ouvert, g);
  // E : 🛒 et 💭 de l'accueil ouvrent leurs onglets
  await p.evaluate(() => fermer()); await p.click('.achb [data-act="petits"]'); await p.waitForTimeout(200); const e1 = await onglet();
  await p.evaluate(() => fermer()); await p.click('.achb [data-act="envies"]'); await p.waitForTimeout(200); const e2 = await onglet();
  ok('E_accueil', e1 === 'PETITS ACHATS' && e2 === 'ENVIES', { e1, e2 });
  // F : enveloppe à 0 € → pas d'onglet SEMAINE
  const f = await p.evaluate(() => { const pe = prefEnvies(); pe.r = Object.assign({}, pe.r, { env: 0 }); const ev0 = enveloppePlaisir; enveloppePlaisir = () => Object.assign(ev0(), { env: 0 }); ouvrirOngletAchats('envies', true); const r = [...document.querySelectorAll('#sheetIn .achtabs button')].map(x => x.textContent).join(); enveloppePlaisir = ev0; return r; });
  ok('F_sansEnveloppe', f === 'ENVIES,PETITS ACHATS', f);
  // H (9.128, Théo) petits achats et envies : seulement des objets (ni courses, restos, sorties, voyages, cadeaux, cinéma)
  const hh = await p.evaluate(() => { const c = catMap(), add = (nom, groupe) => { c[nom] = { nom, groupe, type: 'Dépense' }; };
    add('Biens personnels', 'Divers'); add('Voyages', 'Loisirs'); add('Sorties & cinéma', 'Loisirs'); add('Jeux vidéo', 'Loisirs'); add('Cadeaux', 'Divers'); add('Restaurants & cafés', 'Vie courante'); add('Paris sportifs', 'Loisirs'); add('Divers', 'Divers');
    return ['Bricoles', 'Biens personnels', 'Jeux vidéo', 'Sorties', 'Sorties & cinéma', 'Voyages', 'Cadeaux', 'Courses', 'Restaurants & cafés', 'Paris sportifs', 'Divers'].filter(estCatAchat).join(); });
  ok('H_physique', hh === 'Bricoles,Biens personnels,Jeux vidéo', hh);
  // I (9.129, Théo) une ligne « Cadeau… » ne compte pas dans la semaine plaisir, même rangée dans une catégorie plaisir
  const ii = await p.evaluate(() => { const av = enveloppePlaisir().dep; S.journal.push({ id: 'cx', y: 2026, m: 12, date: '2026-12-11', cat: 'Sorties', lib: 'Cadeaux Noël Léo', montant: 15.5 }); memo = new Map(); const ap = enveloppePlaisir().dep; S.journal.pop(); memo = new Map(); return { av, ap }; });
  ok('I_cadeauSemaine', ii.av === 16 && ii.ap === 16, ii);
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 400));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
