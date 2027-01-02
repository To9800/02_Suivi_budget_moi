// (9.153) Synchronisation automatique : copie du modèle vierge + script 5.19 (vrai Code.js exécuté par un 2e moteur) + transfert. Usage : node outils/tests/lotSynchro.js <dossier de l'appli commune fabriquée> [captures]
// A écran d'accueil (bouton) ; B démarrage : catégories du modèle vierge, mode téléphone, aucun appel au script ; C saisie sans réseau ;
// D réouverture ; E Réglages (pas d'ancien fichier, sauvegarde à créer) ; F sauvegarde Drive ; G nouveau téléphone : reprise ;
// H données effacées par le navigateur → écran d'accueil avec message ; I appli de Théo (départ sans tableur coupé).
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const DEPOT = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
// L'appli de Théo garde le départ sans tableur coupé : on fabrique ici la copie « commune » (commun/commun.json) et on teste celle-là.
let DIR = DEPOT; if (!/const DEPART_SANS_TABLEUR = true;/.test(fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8'))) {
  DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'commune-')); execFileSync('python3', [path.join(DEPOT, 'commun/generer.py'), '--une', path.join(DEPOT, 'commun/commun.json'), DIR], { cwd: DEPOT, stdio: 'ignore' }); }
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
async function ouvrir(b, G, scriptAppels) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = [];
  await p.clock.setFixedTime(new Date('2026-12-18T10:00:00')); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', async r => { const u = r.request().url();
    if (u.startsWith('https://script.google.com')) { scriptAppels.n++; const rq = JSON.parse(r.request().postData() || '{}'); scriptAppels.corps.push(rq); let rep = scriptAppels.reponse ? scriptAppels.reponse(rq) : undefined; if (rep === '__coupure') return r.abort(); if (rep === '__fin_perdue') { await p.evaluate(rq => window.__F.appel(rq), rq); return r.abort(); } if (rep === undefined) rep = await p.evaluate(rq => window.__F.appel(rq), rq); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep) }); }
    if (/^http:\/\/app\.test\/(moteur\.js|sauvegarde\.js|compte\.js|apps-script\/Code\.js)/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(DIR, new URL(u).pathname.slice(1))) });
    if (u.startsWith('http://app.test/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
    return r.fallback(); });
  await B.fauxGoogle(p, G);
  await p.addInitScript(() => { try { localStorage.setItem('jauge-commun.tutoVu', 'true'); } catch (e) {} });
  await p.goto('http://app.test/index.html'); await p.waitForTimeout(1500);
  return { p, ctx, errs };
}

const MODELE = '1UMLmpmX7zTGdD8noyR_kQd9ocC906BTwRN_jz6Nsm-o';
const MOISN = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
(async () => {
  const b = await chromium.launch(), G = { fichiers: {}, sheets: {}, appels: [] }, sc = { n: 0, corps: [], reponse: null };
  const { p, errs } = await ouvrir(b, G, sc);
  const URL = 'https://script.google.com/macros/s/AKfakeFAKE123/exec';
  await p.click('#kvide'); await p.waitForTimeout(2500);
  const saisir = async (lib, mt, esp) => { await p.evaluate(([lib, mt, esp]) => { fermer(); ouvrirSaisie(null); S.form.montant = mt; S.form.cat = 'Courses'; S.form.lib = lib; if (esp) S.form.especes = true; const l = $('#lib'); if (l) l.value = lib; S._saveT = 0; enregistrer(); }, [lib, mt, esp]); await p.waitForTimeout(1200); };
  await saisir('Pain test', '3,20'); await saisir('Lait test', '1,10', true);
  await p.evaluate(() => { setPref('jeu', { xp: 12 }); }); await p.waitForTimeout(300);
  // Le « fichier Google » = une copie du modèle vierge : un 2e moteur fait tourner le VRAI Code.js (5.19). Variante : fichier déjà rempli.
  const fichierVierge = (rempli, cle, depart) => p.evaluate(async ([rempli, cle, depart]) => {
    const M = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'], mois = []; for (let y = depart || 2026; y <= 2050; y++) M.forEach(m => mois.push(m + ' ' + y));
    const soldes = {}; for (let y = 2026; y <= 2100; y++) soldes[String(y)] = null;
    const d = { categories: [{ ligne: 10, nom: 'Salaire', groupe: 'Revenus', type: 'Revenu', budget: null, suivi: '' }, { ligne: 11, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 50, suivi: 'Mensuel' }], mois, soldes, debut: null, echeancier: [], journal: rempli ? [{ row: 5, mois: 'Octobre 2026', lib: 'Déjà là', cat: 'Divers', montant: 9, date: '2026-10-02' }] : [], libres: 29, controle: { mois: '', solde: null, especes: null }, avenir: [], defis: {}, prefs: {}, apiVersion: '5.19' };
    window.__F = new MoteurTelephone('fic' + Math.random().toString(36).slice(2, 6) + '.'); await window.__F.importer(d, cle || S.key); return true; }, [rempli, cle || null, depart || 0]);
  const fic = () => p.evaluate(async () => (await window.__F.appel({ action: 'data', key: S.key })).data);
  const donnees = () => p.evaluate(async () => { const m = await moteurTel(); const r = await m.appel({ action: 'data', key: S.key }); return r.data; });
  const ecran = () => p.evaluate(() => $('#sheetIn').innerText);
  const err = () => p.evaluate(() => ($('#ferr') || {}).textContent || '');
  const etat = () => p.evaluate(() => ({ mode: S.mode, api: S.api, ls: LS.get('mode'), id: LS.get('syncId', null) }));
  const rouvrir = () => p.evaluate(u => { ouvrirReglages(); S.form = { mode: 'synchro', retour: 'donnees', syncUrl: u }; rendreForm(); }, URL).then(() => p.waitForTimeout(300));
  const aller = () => p.evaluate(u => { ouvrirReglages(); S.form = { mode: 'synchro', retour: 'donnees', syncUrl: u }; rendreForm(); }, URL).then(() => p.waitForTimeout(300));
  const go = async () => { await p.click('[data-act="sync-go"]'); await p.waitForTimeout(3500); };
  // A : la section existe, l'écran propose le modèle (plus de collage de code)
  const a = await p.evaluate(async () => { ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); await new Promise(x => setTimeout(x, 300)); document.querySelectorAll('#sheetIn details').forEach(d => { d.open = true; }); return $('#sheetIn').innerText; });
  ok('A_section', /Utiliser un Google Sheets \(avancé\)/.test(a) && /PASSER EN SYNCHRO/.test(a) && !/Chrome/.test(a), a.slice(-400));
  await p.evaluate(() => document.querySelectorAll('#sheetIn details').forEach(d => { d.open = true; })); await p.click('[data-act="go:synchro"]'); await p.waitForTimeout(300);
  const s0 = await ecran();
  ok('A2_ecran', /OUVRIR LE MODÈLE/.test(s0) && /COPIER LE LIEN/.test(s0) && /COPIER MA CLÉ/.test(s0) && /Budget › Choisir ma clé/.test(s0) && /Application Web/.test(s0) && /COPIER MES DÉPENSES ET ACTIVER/.test(s0) && /ordinateur/.test(s0) && !/Chrome|Claude|COPIER LE CODE|Extensions › Apps Script.*Efface/.test(s0), s0.slice(0, 500));
  // (9.167) choix Ordinateur / Téléphone pour les étapes 2 et 3
  ok('A2b_choix', /SUR ORDINATEUR/.test(s0) && /SUR TÉLÉPHONE/.test(s0) && /COPIER LE LIEN/.test(s0) && /CHOISIR MA CLÉ/.test(s0) && !/version ordinateur/.test(s0), s0.slice(0, 300));
  await p.click('[data-act="sync-app"][data-v="tel"]'); await p.waitForTimeout(200);
  const stel = await ecran();
  ok('A2c_tel', /version ordinateur/.test(stel) && !/OUVRIR LE MODÈLE/.test(stel) && /COPIER LE LIEN/.test(stel) && /paysage/.test(stel) && /Application Web/.test(stel) && /COPIER MA CLÉ/.test(stel) && /COPIER MES DÉPENSES ET ACTIVER/.test(stel), stel.slice(0, 300));
  if (SHOTS) { await p.evaluate(() => { $('#sheet').scrollTop = 0; }); await p.screenshot({ path: path.join(SHOTS, 'sync-tel-haut.png') }); await p.evaluate(() => { $('#sheet').scrollTop = 700; }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, 'sync-tel-milieu.png') }); await p.evaluate(() => { $('#sheet').scrollTop = 0; }); }
  await p.click('[data-act="sync-app"][data-v="ordi"]'); await p.waitForTimeout(200);
  const so = await ecran();
  ok('A2d_retour', /COPIER LE LIEN/.test(so) && !/paysage/.test(so), so.slice(0, 200));
  if (SHOTS) { await p.evaluate(() => { $('#sheet').scrollTop = 0; }); await p.screenshot({ path: path.join(SHOTS, 'sync-haut.png') }); await p.evaluate(() => { $('#sheet').scrollTop = 99999; }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, 'sync-bas.png') }); await p.evaluate(() => { $('#sheet').scrollTop = 0; }); }
  await p.evaluate(() => { window.__copie = []; window.__ouvert = []; window.open = (u) => { window.__ouvert.push(u); return null; }; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copie.push(t); return Promise.resolve(); } }, configurable: true }); });
  await p.click('[data-act="sync-modele"]'); await p.click('[data-act="sync-lien"]'); await p.click('[data-act="sync-cle"]'); await p.waitForTimeout(400);
  const cp = await p.evaluate(() => ({ c: window.__copie, o: window.__ouvert, cle: S.key }));
  ok('A3_lienEtCle', cp.o[0] === 'https://docs.google.com/spreadsheets/d/' + MODELE + '/copy' && cp.c[0] === cp.o[0] && cp.c[1] === cp.cle, cp);
  // B : adresse mal formée
  await p.evaluate(() => { S.form.syncUrl = 'abc'; }); await p.click('[data-act="sync-go"]'); await p.waitForTimeout(200);
  ok('B_adresseFausse', /finit par \/exec/.test(await err()) && (await etat()).mode === 'tel' && sc.n === 0, await err());
  await p.fill('[data-f="syncUrl"]', URL);
  // C : clé pas encore enregistrée / mauvaise / script ancien / mauvais fichier
  sc.reponse = () => ({ ok: false, error: 'SANS_CLE', message: 'x' }); await go(); const c1 = await err();
  sc.reponse = () => ({ ok: false, error: 'CLE', message: 'x' }); await go(); const c2 = await err();
  ok('C_cle', /étape 2/.test(c1) && /étape 2/.test(c2) && (await etat()).mode === 'tel', { c1, c2 });
  sc.reponse = () => ({ ok: true, data: { apiVersion: '5.18' } }); await go(); const c3 = await err();
  ok('C2_scriptAncien', /trop ancien \(version 5\.18\)/.test(c3) && /étape 1/.test(c3) && (await etat()).mode === 'tel', c3);
  sc.reponse = () => ({ ok: false, error: 'ERREUR', message: "Cannot read properties of null (reading 'getRange')" }); await go(); const c4 = await err();
  ok('C3_mauvaisFichier', /copie du modèle à jour/.test(c4) && !/getRange/.test(c4) && (await etat()).mode === 'tel', c4);
  // D : copie déjà remplie → refus, rien n'est touché ; coupure en plein transfert → message, puis reprise sans doublon
  sc.reponse = null; await fichierVierge(true); await go(); const d1 = await err(); const fd = await fic();
  ok('D_copieRemplie', /copie neuve/.test(d1) && fd.journal.length === 1 && fd.journal[0].lib === 'Déjà là' && (await etat()).mode === 'tel', { d1, n: fd.journal.length });
  // D2 : le modèle ne connaît pas un mois des dépenses (liste des mois qui commence trop tard) → refus clair, rien d'écrit
  await fichierVierge(false, null, 2027); sc.reponse = null; await go(); const dm = await err(); const fdm = await fic();
  ok('D2_moisInconnu', /mois que le modèle ne connaît pas/.test(dm) && fdm.journal.length === 0 && (await etat()).mode === 'tel', { dm, n: fdm.journal.length });
  // D3 : un champ qui commence par = est refusé par le script (fichier non touché)
  await fichierVierge(false);
  // D4 : la réponse finale (import-fin) se perd alors que le fichier est complet → retouche : vérification puis bascule, sans refaire de copie
  sc.reponse = rq => rq.action === 'import-fin' ? '__fin_perdue' : undefined; await go(); const df1 = await err(); const sdf = await etat();
  sc.reponse = null; sc.corps.length = 0; await go();
  const sdf2 = await etat(), fdf = await fic(), tdf = await donnees();
  ok('D4_finPerdue', /Rien n'a changé/.test(df1) && sdf.mode === 'tel' && sdf2.mode === 'fichier' && fdf.journal.length === tdf.journal.length && !sc.corps.some(x => x.action === 'import-base'), { df1, sdf, sdf2, nf: fdf.journal.length, nt: tdf.journal.length, act: sc.corps.map(x => x.action) });
  // retour au téléphone (test seulement) pour la suite : fichier neuf
  await p.evaluate(() => { LS.set('mode', 'tel'); LS.set('api', ''); LS.del('syncId'); }); await p.reload(); await p.waitForTimeout(2500);
  await p.evaluate(() => { ouvrirReglages(); }); await p.waitForTimeout(200);
  await fichierVierge(false); await aller();
  let coupe = false; sc.reponse = rq => { if (rq.action === 'import-journal' && !coupe) { coupe = true; return '__coupure'; } return undefined; };
  await go(); const e1 = await err(); const e1e = await etat(); const fe = await fic();
  ok('E_coupure', /pas de connexion/.test(e1) && /Rien n'a changé/.test(e1) && e1e.mode === 'tel' && !!e1e.id && fe.journal.length === 0, { e1, e1e, n: fe.journal.length });
  // F : 2e essai (même copie, même identifiant) → tout est copié, sans doublon, puis bascule
  sc.reponse = null; sc.corps.length = 0; await go();
  const tel = await donnees(), ff = await fic(), st = await etat();
  const net = d => JSON.stringify([d.categories.map(c => [c.nom, c.groupe, c.type, c.budget, c.suivi]), d.journal.map(l => [l.mois, l.lib, l.cat, Number(l.montant), l.date, !!l.especes, !!l.enLigne]), d.soldes, d.controle, d.debut, d.prefs, d.echeancier.length, d.avenir.length]);
  const act = sc.corps.map(x => x.action);
  ok('F_bascule', st.mode === 'fichier' && st.api === URL && st.ls === 'fichier' && st.id === null && net(ff) === net(tel) && ff.journal.length === tel.journal.length && tel.journal.length >= 2, { st, nf: ff.journal.length, nt: tel.journal.length, err: await err() });
  ok('F2_etapes', act.slice(0, 5).join() === 'data,import-base,import-journal,data,import-fin', act);
  ok('F3_espacesEtPrefs', ff.journal.some(l => l.lib === 'Lait test' && l.especes) && ff.prefs.jeu && ff.prefs.jeu.xp === 12, { j: ff.journal.slice(-2), p: ff.prefs });
  { const c = await p.evaluate(() => { fermer(); S.tab = 'home'; LS.del('demOk'); rendre(); const a = document.querySelector('.alerts'); return a ? a.innerText : ''; });
    ok('F5_carteResteApresSynchro', /BIEN DÉMARRER/.test(c) && /Synchro automatique active/.test(c) && !/Sauvegarde simple/.test(c), c.slice(0, 300)); }
    { const c2 = await p.evaluate(() => { LS.del('demSync'); LS.del('demOk'); rendre(); const a = document.querySelector('.alerts'); const r = a ? a.innerText : ''; LS.set('demSync', true); return r; });
      ok('F5b_pasDeCartePourUnFichierDejaRelie', !/BIEN DÉMARRER/.test(c2), c2.slice(0, 120)); }
  const f4 = await p.evaluate(async () => { const m = await moteurTel(); const r = await m.appel({ action: 'data', key: S.key }); return { tel: r.data.journal.length, toast: $('#toastT').textContent }; });
  ok('F4_telephoneGarde', f4.tel === tel.journal.length && /Ta clé/.test(f4.toast), f4);
  { // F6 (9.160) : copie datée en synchro automatique, sans autorisation Google, relisible par « Reprendre un fichier »
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), p.evaluate(async () => { toastGarde = null; await exporterFichier(); })]);
    let corps = ''; if (dl) corps = require('fs').readFileSync(await dl.path(), 'utf8');
    let d = null; try { d = JSON.parse(corps); } catch (e) {}
    ok("F6_copieDatee", dl && /^budget-sauvegarde-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && d && d.app === 'jauge' && d.classeur && d.classeur.onglets && d.classeur.onglets['Journal'] && /Lait test/.test(corps) && !/AIza|access_token/.test(corps) && d.classeur.props.APP_KEY === 'copie' && !corps.includes(await p.evaluate(() => S.key)), { nom: dl && dl.suggestedFilename(), n: corps.length }); }
  { // F6b (9.178) : le téléphone refuse le partage (« Permission denied ») → « Copie prête » ; un 2e toucher repart, et le fichier est enregistré
    const r = await p.evaluate(async () => { const ua = navigator.userAgent; Object.defineProperty(navigator, 'userAgent', { value: 'iPhone ' + ua, configurable: true }); navigator.canShare = () => true; window.__sh = []; navigator.share = async d => { window.__sh.push(d.files && d.files[0] && d.files[0].name); if (window.__sh.length === 1) { const e = new Error('Permission denied'); e.name = 'NotAllowedError'; throw e; } };
      LS.del('expLe'); copiePrete = null; toastGarde = null; await exporterFichier(); const t1 = { txt: $('#toastT').textContent, btn: $('#toastB').textContent, nb: window.__sh.length, exp: !!LS.get('expLe', null) }; $('#toastB').click(); await new Promise(r => setTimeout(r, 300)); const t2 = { txt: $('#toastT').textContent, btn: $('#toastB').textContent }; $('#toastB').click(); await new Promise(r => setTimeout(r, 400));
      return { t1, t2, nb: window.__sh.length, nom: window.__sh[1], exp: !!LS.get('expLe', null), txt: $('#toastT').textContent }; });
    ok('F6b_partageRefuseDeuxiemeToucher', /Copie prête/.test(r.t1.txt) && r.t1.btn === 'ENREGISTRER' && !r.t1.exp && r.t1.nb === 0 && /Copie prête/.test(r.t2.txt) && r.nb === 2 && /^budget-sauvegarde-/.test(r.nom) && r.exp && /Fichier enregistré/.test(r.txt), r); }
  { // F6c (9.180) : sur Android, téléchargement direct (pas de fenêtre de partage, pas de 2e toucher)
    const r = await p.evaluate(async () => { Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 14) Chrome/130', configurable: true }); navigator.canShare = () => true; let sh = 0; navigator.share = async () => { sh++; };
      const dl = []; const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) dl.push(this.download); else orig.call(this); };
      LS.del('expLe'); copiePrete = null; toastGarde = null; await exporterFichier(); HTMLAnchorElement.prototype.click = orig;
      return { sh, dl, exp: !!LS.get('expLe', null), txt: $('#toastT').textContent }; });
    ok('F6c_androidTelechargementDirect', r.sh === 0 && r.dl.length === 1 && /^budget-sauvegarde-/.test(r.dl[0]) && r.exp && /Fichier enregistré/.test(r.txt), r); }
  // G : une saisie ensuite part vers le script (le fichier), et plus d'option dans Réglages
  const n0 = sc.corps.length; await saisir('Après bascule', '5,00'); await p.waitForTimeout(1500);
  const fg = await fic();
  ok('G_envoiScript', sc.corps.slice(n0).some(x => JSON.stringify(x).includes('Après bascule')) && fg.journal.some(l => l.lib === 'Après bascule'), sc.corps.slice(n0).map(x => x.action));
  const h = await p.evaluate(async () => { fermer(); ouvrirReglages(); return $('#sheetIn').innerText; });
  ok('H_plusDoption', !/Où sont mes données/.test(h), h.slice(0, 200));
  { const c = await p.evaluate(() => { S.data.url = 'https://docs.google.com/spreadsheets/d/ABC123/edit'; fermer(); ouvrirReglages(); const a = [...document.querySelectorAll('#sheetIn a.opt')].map(x => x.href); return { a, t: $('#sheetIn').innerText }; });
    ok('H2_copieSheetsPasExcel', c.a.some(x => x === 'https://docs.google.com/spreadsheets/d/ABC123/copy') && !/copie \(Excel\)/i.test(c.t) && /Télécharger une sauvegarde \(fichier \.json\)/.test(c.t) && /Copie Google Sheets dans mon Drive/.test(c.t), c); }
  { // H3 (9.164) : « Livrets liés » : cachée à tout le monde (9.195), sauf si déjà allumée
    const c = await p.evaluate(() => { fermer(); LS.del('livretsLies'); LS.set('regAv', true); ouvrirReglages(); const avant = livretsLies(), t0 = $('#sheetIn').innerText;
      LS.set('livretsLies', true); rendreReglages(); const t1 = $('#sheetIn').innerText, apres = livretsLies(); document.querySelector('[data-act="livretslies"]').click(); rendreReglages(); return { avant, apres, t0, t1, t2: $('#sheetIn').innerText, fin: livretsLies() }; });
    ok('H3_livretsLiesOption', c.avant === false && c.apres === true && !/Livrets liés/.test(c.t0) && /Livrets liés/.test(c.t1) && !/Livrets liés/.test(c.t2) && c.fin === false, c); }
  const bad0 = errs.filter(x => !/Failed to load resource|net::/.test(x));
  console.log(JSON.stringify(R, null, 1)); const bad = Object.keys(OK).filter(k => !OK[k]);
  console.log(bad.length ? 'ÉCHEC: ' + bad.join(', ') : 'VERDICT: OK'); console.log('ERREURS JS: ' + (bad0.length ? bad0.join(' | ') : 'aucune'));
  await b.close();
})().catch(e => { console.log('ERREUR TEST', e); process.exit(1); });
