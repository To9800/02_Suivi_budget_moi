// Script 5.19 (Code.js, vrai code exécuté par le moteur) : import des données d'un téléphone dans un fichier VIDE.
// A copie exacte · B reprise rejouée sans doublon · C clôture · D fichier non vide refusé · E nom piégé refusé · F gros journal (jusqu'en 2050)
// Usage : node outils/tests/lotImport.js <dossier de l'appli>   → « VERDICT: OK » et « ERREURS JS: aucune »
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; if (!v) R[k] = info; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'app.test') return r.fulfill({ status: 404, body: '' });
    if (u.pathname === '/page-test.html') return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><script src="moteur.js"></script>' });
    const f = path.join(DIR, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  await p.goto('http://app.test/page-test.html');
  const journal = B.journal('2026-10-01', '2026-11-20', k => k.endsWith('3'), [['2026-11-04', 'Restaurants', 32.5, { especes: true }], ['2026-11-06', 'Sorties', 12, { enLigne: true }]]);
  // des trous dans les numéros de ligne : le fichier cible range les lignes à la suite (les numéros ne comptent pas)
  journal.forEach((l, i) => { l.row = 5 + i * 2; });
  const MOIS = [2026, 2027].flatMap(y => B.MOIS.map(m => m + ' ' + y));
  const cats = B.CATS.concat([{ ligne: 21, nom: 'Retraits d\'épargne', groupe: 'Épargne', type: 'Retrait', budget: null, suivi: '' }]);
  const src = { categories: cats, mois: MOIS, soldes: { '2026': 1000, '2027': 250.5 }, debut: '2026-03-01',
    echeancier: [{ ligne: 5, lib: 'Assurance', cat: 'Transport', montant: 45, freq: 'Mensuel', jour: 10, f: 1, g: 12, h: null, i: null, pause: false },
                 { ligne: 7, lib: 'Taxe', cat: 'Bricoles', montant: 300, freq: 'Annuel', jour: 15, f: 10, g: 12, h: 2026, i: null, pause: true }],
    journal, libres: 31 - cats.length, controle: { mois: 'Octobre', solde: 1234.5, especes: 20 },
    avenir: [{ row: 4, mois: 'Décembre 2026', lib: 'Cadeaux', cat: 'Bricoles', montant: 80, fait: false, jour: null }, { row: 5, mois: 'Janvier 2027', lib: 'Vélo', cat: 'Sorties', montant: 200, fait: true, jour: 5 }],
    defis: { '2026-11': { cat: 'Restaurants', montant: 100 } }, prefs: { jeu: { a: 1 }, envies: { l: [] } }, apiVersion: '5.18' };
  const vide = { categories: [{ ligne: 10, nom: 'Salaire', groupe: 'Revenus', type: 'Revenu', budget: null, suivi: '' }, { ligne: 11, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 50, suivi: 'Mensuel' }],
    mois: MOIS, soldes: { '2026': 0, '2027': 0 }, debut: null, echeancier: [], journal: [], libres: 29, controle: { mois: '', solde: null, especes: null }, avenir: [], defis: {}, prefs: {}, apiVersion: '5.19' };

  const res = await p.evaluate(async ({ src, vide }) => {
    const out = {}; const T = new MoteurTelephone('tel.'), F = new MoteurTelephone('fic.');
    await T.importer(src, 'k'); await F.importer(vide, 'k');
    const lire = async M => (await M.appel({ action: 'data', key: 'k' })).data;
    const tel = await lire(T);
    const A = (M, action, x) => M.appel(Object.assign({ action, key: 'k' }, x));
    const base = (id, d) => ({ id, cats: d.categories, soldes: d.soldes, controle: d.controle, debut: d.debut, ech: d.echeancier, avenir: d.avenir, prefs: d.prefs, defis: d.defis });
    const tout = async (M, id, d, taille) => { const r = [await A(M, 'import-base', base(id, d))];
      for (let i = 0; i < d.journal.length; i += taille) r.push(await A(M, 'import-journal', { id, depart: i, lignes: d.journal.slice(i, i + taille) })); return r; };
    const t1 = await tout(F, 'imp1', tel, 40); out.r1 = t1.map(x => x.ok); out.ig = t1[0].ignores;
    const f1 = await lire(F); out.tel = tel; out.f1 = f1;
    out.nbTel = tel.journal.length;
    // B : reprise rejouée (même identifiant) : aucun doublon
    out.r2 = (await tout(F, 'imp1', tel, 25)).map(x => x.ok); out.f2 = await lire(F);
    // C : clôture
    out.fin = await A(F, 'import-fin', { id: 'imp1' });
    out.apresFin = await A(F, 'import-base', base('imp1', tel));
    out.apresFinJ = await A(F, 'import-journal', { id: 'imp1', depart: 0, lignes: [{ mois: 'Octobre 2026', lib: 'x', cat: 'Courses', montant: 1 }] });
    out.autreId = await A(F, 'import-base', base('imp2', tel));
    out.f3 = await lire(F);
    // D : fichier non vide refusé
    const G = new MoteurTelephone('gro.'); await G.importer(Object.assign({}, vide, { journal: [{ row: 5, mois: 'Octobre 2026', lib: 'Déjà là', cat: 'Divers', montant: 9, date: '2026-10-02' }] }), 'k');
    out.nonVide = await A(G, 'import-base', base('imp3', tel)); out.g = await lire(G);
    // E : nom de catégorie piégé
    const H = new MoteurTelephone('hac.'); await H.importer(vide, 'k');
    out.piege = await A(H, 'import-base', Object.assign(base('imp4', tel), { cats: [{ nom: '=HYPERLINK("x")', groupe: 'Divers' }] }));
    out.formuleEch = await A(H, 'import-base', Object.assign(base('imp6', tel), { ech: [{ lib: 'x', cat: '=1+1', montant: 5, freq: 'Mensuel' }] }));
    out.formuleCat = await A(H, 'import-base', Object.assign(base('imp7', tel), { cats: [{ nom: 'Ok', groupe: '=cmd' }] }));
    out.sansId = await A(H, 'import-base', Object.assign(base('', tel), { id: '' }));
    out.jSansBase = await A(H, 'import-journal', { id: 'imp4', depart: 0, lignes: [{ mois: 'Octobre 2026', lib: 'x', cat: 'Courses', montant: 1 }] });
    out.h = await lire(H);
    const H2 = new MoteurTelephone('hac2.'); await H2.importer(vide, 'k'); await A(H2, 'import-base', base('imp8', tel));
    out.formuleJ = await A(H2, 'import-journal', { id: 'imp8', depart: 0, lignes: [{ mois: 'Octobre 2026', lib: 'x', cat: '=1+1', montant: 1 }] });
    out.formuleLib = await A(H2, 'import-journal', { id: 'imp8', depart: 0, lignes: [{ mois: 'Octobre 2026', lib: '=1+1', cat: 'Divers', montant: 1 }] }); out.h2 = await lire(H2);
    out.cleFausse = await H.appel({ action: 'import-base', key: 'zz', id: 'a' });
    // F : gros journal jusqu'en 2050
    const gros = []; for (let i = 0; i < 3200; i++) { const y = 2026 + Math.floor(i / 140), m = (i % 12) + 1; gros.push({ row: 5 + i, mois: ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'][m - 1] + ' ' + Math.min(y, 2050), lib: 'L' + i, cat: 'Courses', montant: 1 + (i % 50) / 10, date: Math.min(y, 2050) + '-' + String(m).padStart(2, '0') + '-15', especes: i % 7 === 0 }); }
    const big = Object.assign({}, tel, { journal: gros });
    const K = new MoteurTelephone('big.'); await K.importer(vide, 'k');
    out.rBig = (await tout(K, 'imp5', big, 1000)).every(x => x.ok); out.k = await lire(K); out.nbBig = gros.length;
    return out;
  }, { src, vide });

  const net = d => ({
    cats: d.categories.map(c => [c.nom, c.groupe, c.type, c.budget, c.suivi]), ech: d.echeancier.map(e => [e.lib, e.cat, e.montant, e.freq, e.jour, e.f, e.g, e.h, e.i, !!e.pause]),
    av: d.avenir.map(a => [a.mois, a.lib, a.cat, a.montant, !!a.fait, a.jour]), j: d.journal.map(l => [l.mois, l.lib, l.cat, Number(l.montant), l.date, !!l.especes, !!l.enLigne]),
    soldes: d.soldes, ctl: d.controle, debut: d.debut, defis: d.defis, prefs: d.prefs, libres: d.libres });
  const J = x => JSON.stringify(net(x));
  ok('A_copieExacte', res.r1.every(Boolean) && J(res.f1) === J(res.tel) && res.nbTel > 20, { r: res.r1, diff: ['cats','ech','av','soldes','ctl','debut','defis','prefs','libres'].filter(k => JSON.stringify(net(res.f1)[k]) !== JSON.stringify(net(res.tel)[k])), j: (() => { const a = net(res.f1).j, b = net(res.tel).j; const i = b.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(a[i])); return [a.length, b.length, i, a[i], b[i]]; })() });
  ok('A2_typeRetrait', res.f1.categories.some(c => c.nom === "Retraits d'épargne" && c.type === 'Retrait') && res.f1.categories.length === res.tel.categories.length, res.f1.categories);
  ok('A3_datesEtPaye', res.f1.journal.some(l => l.especes && l.date === '2026-11-04') && res.f1.journal.some(l => l.enLigne && l.date === '2026-11-06'), { e: res.f1.journal.filter(l => l.especes).slice(0, 2), l: res.f1.journal.filter(l => l.enLigne).slice(0, 2) });
  ok('A4_soldesIgnores', res.ig === 0 && res.f1.soldes['2027'] === 250.5, { ig: res.ig, s: res.f1.soldes });
  ok('B_repriseSansDoublon', res.r2.every(Boolean) && J(res.f2) === J(res.tel) && res.f2.journal.length === res.nbTel, { n: res.f2.journal.length, attendu: res.nbTel });
  ok('C_cloture', res.fin.ok && res.apresFin.error === 'DEJA_FAIT' && !res.apresFinJ.ok && res.autreId.error === 'NON_VIDE' && J(res.f3) === J(res.tel), { fin: res.fin, a: res.apresFin, j: res.apresFinJ, o: res.autreId });
  ok('D_nonVideRefuse', res.nonVide.error === 'NON_VIDE' && res.g.journal.length === 1 && res.g.journal[0].lib === 'Déjà là' && res.g.categories.length === 2, { r: res.nonVide, g: res.g.journal });
  ok('E_piegeEtSansId', res.piege.error === 'INVALIDE' && res.formuleEch.error === 'INVALIDE' && res.formuleCat.error === 'INVALIDE' && res.formuleJ.error === 'INVALIDE' && res.formuleLib.ok && res.h2.journal.some(l => l.lib === '=1+1' && l.cat === 'Divers') && res.sansId.error === 'INVALIDE' && !res.jSansBase.ok && res.h.categories.length === 2 && res.h.journal.length === 0 && res.cleFausse.error === 'CLE', { p: res.piege, s: res.sansId, j: res.jSansBase, c: res.cleFausse });
  ok('F_gros2050', res.rBig && res.k.journal.length === res.nbBig && res.k.journal[3199].mois === 'Août 2048' && res.k.journal[3199].date === '2048-08-15' && res.k.journal.filter(l => l.especes).length === Math.ceil(res.nbBig / 7), { n: res.k.journal.length, der: res.k.journal[res.k.journal.length - 1], i: res.k.journal[3199], esp: res.k.journal.filter(l => l.especes).length });
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
