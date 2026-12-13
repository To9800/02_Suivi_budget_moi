// (9.118) « 📅 Compter pour le mois prochain » étendu aux revenus et dépenses tapés à la main
// Usage : node outils/tests/lotMoisSuivant.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
// saisie complète par l'interface : type, catégorie, bouton « Compter pour », montant, libellé, ENREGISTRER
const saisir = (p, type, cat, montant, lib, suiv) => p.evaluate(([type, cat, montant, lib, suiv]) => {
  ouvrirSaisie(null); S.form.type = type; S.form.cat = cat; rendreForm();
  const bt = document.querySelector('#sheetIn [data-act="mois-suiv"]'), r = { bouton: bt ? bt.innerText : null };
  if (suiv && bt) bt.click(); r.note = (document.querySelector('#sheetIn').innerText.match(/Rangé dans[^\n]*/) || [''])[0];
  S.form.montant = montant; S.form.lib = lib; S._saveT = 0; enregistrer();
  const e = S.journal[S.journal.length - 1]; memo = new Map(); r.e = [e.mois, e.y, e.m, e.date, e.cat, e.montant]; return r;
}, [type, cat, montant, lib, suiv]);
(async () => {
  const b = await chromium.launch(); const errs = [];
  // A–C : le 29/12/2026, chez Théo (« Reçu en avance » allumé) : prime de 150 € et loyer de 600 € comptés pour janvier
  const J = B.journal('2026-12-01', '2026-12-29', () => false);
  const P = await B.page(b, '2026-12-29T18:00:00', J, {}, {}, []); errs.push(...P.errs);
  const av = await P.p.evaluate(() => { memo = new Map(); const d = calc(2026, 12), j = calc(2027, 1); return { decRev: d.rev, decDep: d.dep, janRev: j.rev, janDep: j.dep, rest: bilan(2026, 12).restant }; });
  const a = await saisir(P.p, 'Revenu', 'Salaire', '150', 'Prime', true);
  ok('A_revenu', a.bouton === '📅 Compter pour janvier' && JSON.stringify(a.e) === '["Janvier 2027",2027,1,"2026-12-29","Salaire",150]' && /Rangé dans janvier/.test(a.note), a);
  if (SHOTS) { await P.p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Loyer'; rendreForm(); document.querySelector('[data-act="mois-suiv"]').click(); }); await P.p.screenshot({ path: SHOTS + '/ms-depense.png' }); await P.p.evaluate(() => fermer()); }
  const c = await saisir(P.p, 'Dépense', 'Loyer', '600', 'Loyer janvier', true);
  ok('B_depense', JSON.stringify(c.e) === '["Janvier 2027",2027,1,"2026-12-29","Loyer",600]', c);
  const ap = await P.p.evaluate(() => { memo = new Map(); S.tab = 'home'; S.y = 2026; S.m = 12; rendre(true); const d = calc(2026, 12), j = calc(2027, 1);
    return { decRev: d.rev, decDep: d.dep, janRev: j.rev, janDep: j.dep, rest: bilan(2026, 12).restant, tot: avanceTotal(), lbl: (document.querySelector('.gauge .lbl') || {}).innerText || '', vue: [S.y, S.m] }; });
  ok('C_moisEnCoursIntact', ap.decRev === av.decRev && ap.decDep === av.decDep && ap.rest === av.rest && Math.round((ap.janRev - av.janRev) * 100) / 100 === 150 && Math.round((ap.janDep - av.janDep) * 100) / 100 === 600, { av, ap });
  ok('C2_surTesComptes', Math.abs(ap.tot - (150 - 600)) < 0.01, ap);
  // D : Contrôle du solde : le détail par sorte
  const d = await P.p.evaluate(() => { ouvrirSolde(); const t = document.querySelector('#sheetIn').innerText; fermer(); return (t.match(/Déjà passé[^\n]*/) || [''])[0]; });
  ok('D_controleSolde', /\+150.€ reçus · −600.€ payés/.test(d), d);
  if (SHOTS) { await P.p.evaluate(() => { fermer(); S.tab = 'home'; rendre(true); }); await P.p.screenshot({ path: SHOTS + '/ms-accueil.png' }); }
  // E : « Payé pour d'autres » : pas de bouton (les parts restent dans le mois en cours)
  const e = await P.p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Restaurants'; S.form.partage = true; rendreForm(); const r = !!document.querySelector('[data-act="mois-suiv"]'); S.form.moisSuiv = true; const k = moisSuivantOK(S.form); fermer(); return [r, k]; });
  ok('E_pasAvecPartage', !e[0] && !e[1], e);
  const et = await P.p.evaluate(() => { const f = { mode: 'add', type: 'Dépense', y: 2026, m: 12, moisSuiv: true, tirDep: 'Japon' }; return [blocMoisSuivant(f) === '', moisSuivantOK(f)]; });
  ok('E2_pasAvecTirelire', et[0] && !et[1], et);
  await P.ctx.close();
  // F : le 31/12 → janvier 2027 (changement d'année), daté du 31/12
  const P2 = await B.page(b, '2026-12-31T20:00:00', B.journal('2026-12-01', '2026-12-31', () => false), {}, {}, []); errs.push(...P2.errs);
  const f = await saisir(P2.p, 'Dépense', 'Sorties', '30', 'Cinéma', true);
  ok('F_finAnnee', f.bouton === '📅 Janv.' && JSON.stringify(f.e) === '["Janvier 2027",2027,1,"2026-12-31","Sorties",30]', f);
  await P2.ctx.close();
  // G : jeu : la sortie de 30 € du 30/12 comptée pour janvier casse le 30/12 (vraie date), pas le 1er janvier ; elle compte dans le budget Sorties de janvier
  const JG = B.journal('2026-12-01', '2027-01-06', () => false, [['2026-12-30', 'Sorties', 30]]).map(x => x.date === '2026-12-30' && x.cat === 'Sorties' ? Object.assign(x, { mois: 'Janvier 2027' }) : x);
  const P3 = await B.page(b, '2027-01-06T10:00:00', JG, {}, {}, []); errs.push(...P3.errs);
  const g = await P3.p.evaluate(() => { memo = new Map(); const jj = Object.fromEntries(joursJeu()); const bd = budgetDe('Sorties', 2027, 1), bdD = budgetDe('Sorties', 2026, 12);
    return { j30: jj['2026-12-30'], j29: jj['2026-12-29'], j01: jj['2027-01-01'], janSorties: bd ? bd.dep : null, decSorties: bdD ? bdD.dep : null }; });
  ok('G_jeuVraieDate', g.j30 === false && g.j29 === true && g.j01 === true && g.janSorties === 30 && !g.decSorties, g);
  await P3.ctx.close();
  // H (9.125, Théo) : le bouton apparaît les derniers jours du mois selon le réglage (10 par défaut ; 5, 15 ou tout le mois), quel que soit « Reçu en avance » ; changer le réglage ne déplace pas une ligne déjà rangée
  const P4 = await B.page(b, '2026-12-15T10:00:00', B.journal('2026-12-01', '2026-12-15', () => false), {}, { avanceOn: false }, []); errs.push(...P4.errs);
  const h = await P4.p.evaluate(() => { const ch = t => msVisible({ mode: 'add', type: t, y: 2026, m: 12 }), T = () => ['Revenu', 'Dépense', 'Épargne'].map(ch);
    const d15 = T(); LS.set('avanceOn', true); const av15 = T(); LS.set('msJours', 31); const tout15 = T(); LS.set('msJours', 10); LS.set('avanceOn', false);
    now = new Date('2026-12-25T10:00:00'); const d25 = T(); LS.set('msJours', 5); const c25 = T(); now = new Date('2026-12-27T10:00:00'); const c27 = T();
    ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Sorties'; rendreForm(); const o3 = document.querySelector('.optrow'), cols3 = getComputedStyle(o3).display === 'flex' && o3.querySelector('.msc') ? o3.children.length : 0; fermer(); now = new Date('2026-12-15T10:00:00');
    ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Sorties'; rendreForm(); const cols2 = getComputedStyle(document.querySelector('.optrow')).gridTemplateColumns.split(' ').length; fermer();
    return { d15, av15, tout15, d25, c25, c27, cols3, cols2 }; });
  ok('H_reglageJours', JSON.stringify(h) === '{"d15":[false,false,false],"av15":[false,false,false],"tout15":[true,true,true],"d25":[true,true,true],"c25":[false,false,false],"c27":[true,true,true],"cols3":3,"cols2":2}', h);
  await P4.ctx.close();
  // I : modifier une ligne déjà comptée pour janvier la garde en janvier (même règle que l'épargne)
  const P5 = await B.page(b, '2026-12-29T18:00:00', B.journal('2026-12-01', '2026-12-29', () => false), {}, {}, []); errs.push(...P5.errs);
  const i = await P5.p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Revenu'; S.form.cat = 'Salaire'; rendreForm(); document.querySelector('[data-act="mois-suiv"]').click(); S.form.montant = '150'; S.form.lib = 'Prime'; S._saveT = 0; enregistrer();
    const e = S.journal[S.journal.length - 1]; ouvrirSaisie(e); S.form.montant = '175'; S._saveT = 0; enregistrer(); const x = S.journal.find(z => z.id === e.id); return [x.mois, x.montant, x.date]; });
  ok('I_modification', JSON.stringify(i) === '["Janvier 2027",175,"2026-12-29"]', i);
  await P5.ctx.close();
  // J–K (relecture comptable) : aide sous le montant sur le budget de janvier, sans « par jour » ; loyer déjà dans Prévu en janvier → avertissement
  const echL = [{ ligne: 5, lib: 'Loyer appart', cat: 'Loyer', montant: 800, freq: 'Mensuel', jour: 5, f: 1, g: 12, h: null, i: null, pause: false }];
  const P6 = await B.page(b, '2026-12-29T18:00:00', B.journal('2026-12-01', '2026-12-29', () => false, [['2026-12-10', 'Sorties', 30]]), {}, {}, echL); errs.push(...P6.errs);
  const jk = await P6.p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Sorties'; S.form.montant = '50'; rendreForm(); majHint(); const h0 = document.querySelector('#hint').innerText;
    document.querySelector('[data-act="mois-suiv"]').click(); majHint(); const h1 = document.querySelector('#hint').innerText; fermer();
    ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Loyer'; rendreForm(); const w0 = /déjà prévu en janvier/.test(document.querySelector('#sheetIn').innerText);
    document.querySelector('[data-act="mois-suiv"]').click(); const w1 = document.querySelector('#sheetIn').innerText.match(/[^\n]*déjà prévu en janvier[^\n]*/); fermer();
    S.journal.push({ id: 'tR', row: null, mois: 'Janvier 2027', lib: 'Retrait livret', cat: 'Livret A', montant: -0, date: '2026-12-29', y: 2027, m: 1, srv: 1 }); return { h0, h1, w0, w1: w1 && w1[0] }; });
  ok('J_aideBudgetJanvier', /il te restera 20.€ ce mois-ci/.test(jk.h0) && /il te restera 50.€ en janvier/.test(jk.h1) && !/par jour/i.test(jk.h1), jk);
  ok('K_dejaPrevu', !jk.w0 && /Loyer appart est déjà prévu en janvier \(800,00 €\)/.test(jk.w1 || ''), jk);
  await P6.ctx.close();
  // N–O–M (relecture code-donnees) : date future = pas de note « Rangé dans » ; flèche de jour sur une ligne de janvier payée le 29/12 ; mois absent du fichier
  const P7 = await B.page(b, '2026-12-12T10:00:00', B.journal('2026-12-01', '2026-12-12', () => false), {}, { msJours: 31 }, []); errs.push(...P7.errs);
  const n = await P7.p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Sorties'; rendreForm(); document.querySelector('[data-act="mois-suiv"]').click();
    document.querySelector('[data-act="fd:1"]').click(); const t = document.querySelector('#sheetIn').innerText; fermer(); return { note: /Rangé dans janvier/.test(t), bouton: /Compter pour janvier/.test(t) }; });
  ok('N_dateFuture', !n.note && !n.bouton, n);
  await P7.ctx.close();
  const JO = B.journal('2026-12-01', '2027-01-06', () => false).concat([{ row: 900, mois: 'Janvier 2027', lib: 'Cinéma', cat: 'Sorties', montant: 30, date: '2026-12-29' }]);
  const P8 = await B.page(b, '2027-01-06T10:00:00', JO, {}, {}, []); errs.push(...P8.errs);
  const o = await P8.p.evaluate(() => { const e = S.journal.find(x => x.row === 900); ouvrirSaisie(e); document.querySelector('[data-act="fd:-1"]').click(); const d1 = S.form.date; S._saveT = 0; enregistrer(); const x = S.journal.find(z => z.row === 900); return [d1, x.date, x.mois]; });
  ok('O_flecheGardeVraieDate', JSON.stringify(o) === '["2026-12-28","2026-12-28","Janvier 2027"]', o);
  await P8.ctx.close();
  const P9 = await B.page(b, '2031-12-29T10:00:00', B.journal('2031-12-01', '2031-12-29', () => false), {}, {}, []); errs.push(...P9.errs);
  const mm = await P9.p.evaluate(() => { const n0 = S.journal.length, q0 = S.queue.length; ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Loyer'; rendreForm(); const bt = document.querySelector('[data-act="mois-suiv"]'); if (bt) bt.click();
    S.form.montant = '600'; S._saveT = 0; enregistrer(); return { err: (document.querySelector('#ferr') || {}).textContent, n: S.journal.length - n0, q: S.queue.length - q0 }; });
  ok('M_moisAbsent', /Janvier 2032 n'existe pas/.test(mm.err || '') && mm.n === 0 && mm.q === 0, mm);
  await P9.ctx.close();
  await b.close();
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK  ' : 'KO  ') + k + (OK[k] ? '' : ' → ' + JSON.stringify(R[k]).slice(0, 900))));
  console.log('VERDICT: ' + (Object.values(OK).every(x => x) ? 'OK' : 'KO')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
