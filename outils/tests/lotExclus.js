// (9.79) « Ne cassent pas les séries » : toutes les catégories proposées (essentielles en haut), passé inchangé
// Usage : node outils/tests/lotExclus.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch();
  const { p, errs } = await B.page(b, '2026-12-05T13:30:00', B.journal('2026-11-01', '2026-12-05', () => false), {}, {}, []);
  const r = await p.evaluate(() => {
    const noms = cats().filter(c => estCourante(c.nom) || estFixeManuelle(c.nom)).map(c => c.nom);
    const ess = noms.filter(estEssentielle), autre = noms.filter(n => !estEssentielle(n));
    const plaisir = autre[0], ess1 = noms.filter(estEssentielle1911);
    // A : ancienne liste (avant le 19/11) avec une dépense plaisir → filtrée depuis le 19/11 avec l'ANCIENNE règle
    setPref('jeu', Object.assign({}, getPref('jeu', {}) || {}, { exclus: [ess1[0], plaisir], exH: [['', [ess1[0], plaisir]]] }));
    const a = [exclusSerie('2026-11-10'), exclusSerie('2026-11-25')];
    // B : liste enregistrée après le 19/11 par une ancienne version (sans drapeau) : même tri qu'avant
    setPref('jeu', Object.assign({}, getPref('jeu', {}), { exH: [['', [ess1[0]]], ['2026-11-25', [ess1[0], plaisir]]] }));
    const bb = exclusSerie('2026-11-30');
    // C : nouvel enregistrement avec une dépense plaisir → gardée à partir d'aujourd'hui, pas avant
    enregistrerExclus([ess1[0], plaisir]); const c = [exclusSerie('2026-11-30'), exclusSerie(auj())];
    // D : l'écran montre tout, essentielles d'abord, et on peut cocher une dépense plaisir
    S.form = { mode: 'exclus', ex: exclusSerie().slice() }; rendreForm(); ouvrirSheet();
    const plus0 = [...document.querySelectorAll('[data-act="exclus-tog"]')].length, bt = document.querySelector('[data-act="exclus-plus"]'); if (bt) bt.click();
    const puces = [...document.querySelectorAll('[data-act="exclus-tog"]')].map(x => x.dataset.cat);
    const lbl = [...document.querySelectorAll('#sheetIn .lbl')].map(x => x.innerText);
    return { ess, autre, plaisir, ess1, a, bb, c, puces, lbl, plus0, bt: !!bt };
  });
  ok('A_ancienneListe', r.a[0].includes(r.plaisir) && !r.a[1].includes(r.plaisir), r.a);
  ok('B_ancienneVersion', !r.bb.includes(r.plaisir), r.bb);
  ok('C_libreChoix', !r.c[0].includes(r.plaisir) && r.c[1].includes(r.plaisir), r.c);
  ok('D0_voirPlus', r.bt === false && r.plus0 === r.ess.length + r.autre.length, { plus0: r.plus0 }); // une dépense plaisir déjà cochée (C) → les autres restent visibles
  ok('D_ecran', r.puces.length === r.ess.length + r.autre.length && r.puces.slice(0, r.ess.length).every(n => r.ess.includes(r.plaisir) ? true : r.ess.includes(n)) && r.lbl.length === 2, { puces: r.puces, lbl: r.lbl });
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'exclus.png') });
  const t = await p.evaluate(() => ['Soins & vêtements', 'Frais voiture', 'Bus', 'Entrainement', 'Garde-robe', 'Restaurants & cafés', 'Cantine'].map(n => [n, RE_ESSENTIEL.test(n)]));
  // F : drapeau gardé au 2e enregistrement (relecture comptable) + une dépense plaisir cochée ne sort pas des événements/défis
  const f = await p.evaluate(() => { const ess1 = cats().filter(c => (estCourante(c.nom) || estFixeManuelle(c.nom)) && estEssentielle1911(c.nom)).map(c => c.nom), pl = cats().find(c => estCourante(c.nom) && !estEssentielle(c.nom) && c.suivi !== 'Sans alerte').nom;
    setPref('jeu', Object.assign({}, getPref('jeu', {}), { exH: [['', [ess1[0]]], ['2026-12-01', [ess1[0], pl], 1]] }));
    const avant = exclusSerie('2026-12-03'); enregistrerExclus([pl]); const apres = exclusSerie('2026-12-03');
    return { pl, avant, apres, E: [...essentiels()] }; });
  ok('F_drapeauGarde', f.avant.includes(f.pl) && f.apres.includes(f.pl) && !f.E.includes(f.pl), f);
  // G : plus grosse dépense = une dépense plaisir cochée reste visible (relecture code-donnees)
  const g = await p.evaluate(() => { const pl = cats().find(c => estCourante(c.nom) && !estEssentielle(c.nom) && c.suivi !== 'Sans alerte').nom;
    enregistrerExclus(exclusSerie().concat(pl)); S.journal.push({ id: 'gg1', mois: 'Décembre 2026', y: 2026, m: 12, date: auj(), lib: 'Gros resto', cat: pl, montant: 985, type: 'Dépense' }); memo = new Map();
    const b = bilanMois(2026, 12); return { pl, gros: b.gros && b.gros.lib }; });
  ok('G_grosPlaisir', g.gros === 'Gros resto', g);
  const h = await p.evaluate(() => { enregistrerExclus(exclusSerie().filter(estEssentielle)); S.form = { mode: 'exclus', ex: exclusSerie().slice() }; rendreForm(); ouvrirSheet();
    const n0 = document.querySelectorAll('[data-act="exclus-tog"]').length, bt = document.querySelector('[data-act="exclus-plus"]'); bt && bt.click(); return { n0, bt: !!bt, n1: document.querySelectorAll('[data-act="exclus-tog"]').length }; });
  ok('H_voirPlus', h.bt && h.n1 > h.n0, h);
  // I : renommer une catégorie ne change pas le passé (listes figées), suit le nouveau nom ; tirelire suit ; fusion ne coche pas la catégorie d'arrivée
  const i = await p.evaluate(() => { const c0 = cats().find(c => estCourante(c.nom) && estEssentielle1911(c.nom) && c.suivi !== 'Sans alerte'), pl = cats().find(c => estCourante(c.nom) && !estEssentielle(c.nom) && c.suivi !== 'Sans alerte');
    setPref('jeu', Object.assign({}, getPref('jeu', {}), { exclus: [c0.nom], exH: [['', [c0.nom]]] }));
    setPref('tirelires', [{ n: 'Japon', o: 500, d: null, c: '2026-11', f: false, dc: c0.nom, bp: c0.nom }]);
    setPref('semaines', { '2026-11-16': { cat: c0.nom, montant: 10 } }); const E0 = essentiels().has(c0.nom);
    const av = ['2026-11-10', '2026-11-25', auj()].map(d => exclusSerie(d).includes(c0.nom));
    S.form = { mode: 'catEdit', ancien: c0.nom, nom: 'Zzz bouffe', groupe: c0.groupe }; enregistrerCat();
    const ap = ['2026-11-10', '2026-11-25', auj()].map(d => exclusSerie(d).includes('Zzz bouffe')), t = tirBrut()[0], E1 = essentiels().has('Zzz bouffe'), sem = semaines()['2026-11-16'].cat;
    setPref('tirelires', [Object.assign({}, tirBrut()[0], { bp: pl.nom, dc: pl.nom })]);
    // fusion : une dépense plaisir cochée retirée dans une autre catégorie
    enregistrerExclus(exclusSerie().concat(pl.nom)); const cible = cats().find(c => estCourante(c.nom) && c.nom !== pl.nom && c.nom !== 'Zzz bouffe' && !exclusSerie().includes(c.nom)).nom;
    S.form = { mode: 'catEdit', ancien: pl.nom, cible, arm: true }; retirerCat();
    return { c0: c0.nom, av, ap, t: [t.dc, t.bp], fus: [exclusSerie().includes(pl.nom), exclusSerie().includes(cible)], cible, E: [E0, E1], sem, tf: [tirBrut()[0].dc === cible, tirBrut()[0].bp] }; });
  ok('I_renommage', JSON.stringify(i.av) === JSON.stringify(i.ap) && i.t.join() === 'Zzz bouffe,Zzz bouffe' && i.fus.join() === 'false,false' && i.E.join() === 'true,true' && i.sem === 'Zzz bouffe' && i.tf.join() === 'true,', i);
  // J : 12 renommages successifs : une seule liste au 19/11, la 1re liste gardée, le passé ne bouge pas (relecture code-donnees)
  const jx = await p.evaluate(() => { const c0 = cats().find(c => estCourante(c.nom) && RE_ESSENTIEL_1911.test(c.nom) && c.suivi !== 'Sans alerte'), pl = cats().find(c => estCourante(c.nom) && c.nom !== c0.nom && !estEssentielle1911(c.nom) && !estEssentielle(c.nom) && c.suivi !== 'Sans alerte').nom;
    setPref('jeu', { exclus: [c0.nom, pl], exH: [['', [c0.nom, pl]]] }); const av = exclusSerie('2026-11-10').length;
    let n = c0.nom; for (let k = 1; k <= 12; k++) { S.form = { mode: 'catEdit', ancien: n, nom: 'Ren' + k, groupe: c0.groupe }; enregistrerCat(); n = 'Ren' + k; }
    const H = getPref('jeu', {}).exH; return { pl, c0: c0.nom, av, ap: exclusSerie('2026-11-10'), base: H[0][0], n19: H.filter(x => x[0] === EXCLUS_ESS_DEPUIS).length, apres: exclusSerie(auj()), H }; });
  ok('J_renommages', jx.ap.length === jx.av && jx.ap.includes('Ren12') && jx.base === '' && jx.n19 === 1 && jx.apres.includes('Ren12'), jx);
  ok('E_mots', JSON.stringify(t.map(x => x[1])) === '[true,true,true,false,false,false,true]', t);
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
