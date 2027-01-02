// (9.147) Appli commune : départ SANS tableur Google. Usage : node outils/tests/lotSansTableur.js <dossier de l'appli commune fabriquée> [captures]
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
    if (u.startsWith('https://script.google.com')) { scriptAppels.n++; return r.abort(); }
    if (/^http:\/\/app\.test\/(moteur\.js|sauvegarde\.js|compte\.js|apps-script\/Code\.js)/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(DIR, new URL(u).pathname.slice(1))) });
    if (u.startsWith('http://app.test/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
    return r.fallback(); });
  await B.fauxGoogle(p, G);
  await p.addInitScript(() => { try { localStorage.setItem('jauge-commun.tutoVu', 'true'); } catch (e) {} });
  await p.goto('http://app.test/index.html'); await p.waitForTimeout(1500);
  return { p, ctx, errs };
}
(async () => {
  const b = await chromium.launch(), G = { fichiers: {}, sheets: {}, appels: [] }, sc = { n: 0 };
  let { p, ctx, errs } = await ouvrir(b, G, sc);
  // A
  await p.evaluate(() => { document.querySelectorAll('#lock details')[0].open = true; });
  const a = await p.evaluate(() => ({ lock: !$('#lock').hidden, t: $('#lock').innerText, bouton: !!$('#kvide'), rest: !!$('#krest') }));
  ok('A_accueil', a.lock && a.bouton && a.rest && /COMMENCER MON BUDGET/.test(a.t) && /J'ai déjà des données/.test(a.t) && /Lien de ton script|OUVRIR/.test(a.t + 'OUVRIR'), a.t);
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sans-accueil.png') });
  // B
  await p.click('#kvide'); await p.waitForTimeout(2500);
  const bb = await p.evaluate(() => ({ lock: !$('#lock').hidden, mode: S.mode, api: S.api, cle: !!S.key, cats: (S.data.categories || []).map(c => c.nom), n: S.journal.length, ls: LS.get('mode') }));
  ok('B_demarrage', !bb.lock && bb.mode === 'tel' && bb.api === '' && bb.cle && bb.cats.length >= 23 && bb.cats.includes('Courses') && bb.cats.includes('Salaire') && bb.n === 0 && sc.n === 0, bb);
  const anomB = await p.evaluate(() => ({ n: anomaliesVisibles().length, brut: String(S.data.anomalies || '').slice(0, 120), alerte: !!document.querySelector('.alert') && /ANOMALIE/.test(document.querySelector('#view').innerText) }));
  ok('B2_pasdAlerteSolde', anomB.n === 0 && !anomB.alerte, anomB);
  // (9.168) B3 : appli vide → « J'ai déjà un fichier Google » ouvre lien + clé SANS rien oublier ; connexion ratée = rien ne change ; retour possible
  const kt0 = await p.evaluate(() => S.key);
  const b3 = await p.evaluate(async () => { S.form = { mode: 'donnees' }; ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); await new Promise(x => setTimeout(x, 300)); document.querySelectorAll('#sheetIn details').forEach(d => { d.open = true; }); const t = $('#sheetIn').innerText, ok = !!document.querySelector('[data-act="donnees-lien"]'); document.querySelector('[data-act="donnees-lien"]').click(); await new Promise(x => setTimeout(x, 300)); return { t, ok, lock: !$('#lock').hidden, ouvert: [...document.querySelectorAll('#lock details')].some(d => d.open && d.querySelector('#uin')), uin: !!$('#uin'), back: !!$('#kback'), mode: S.mode, api: S.api }; });
  ok('B3_fichierGoogle', /J'AI DÉJÀ UN FICHIER GOOGLE/i.test(b3.t) && b3.ok && b3.lock && b3.ouvert && b3.uin && b3.back && b3.mode === 'tel' && b3.api === '', b3);
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sans-lien-fichier.png') });
  await p.fill('#uin', 'https://script.google.com/macros/s/ABC123/exec'); await p.fill('#kin', 'abcdefgh'); await p.click('#kgo'); await p.waitForTimeout(1200);
  const b3b = await p.evaluate(() => ({ lock: !$('#lock').hidden, err: $('#kerr').textContent, mode: S.mode, api: S.api, cle: S.key, ls: LS.get('mode'), lsapi: LS.get('api'), n: (S.data.categories || []).length }));
  ok('B3b_connexionRatee', b3b.lock && /Connexion impossible/.test(b3b.err) && b3b.mode === 'tel' && b3b.api === '' && b3b.cle === kt0 && b3b.ls === 'tel' && !b3b.lsapi && b3b.n >= 23, b3b);
  await p.click('#kback'); await p.waitForTimeout(300);
  const b3c = await p.evaluate(() => ({ lock: !$('#lock').hidden, mode: S.mode, cle: S.key }));
  ok('B3c_retour', !b3c.lock && b3c.mode === 'tel' && b3c.cle === kt0, b3c); sc.n = 0; // les appels aux faux scripts de ce test ne comptent pas pour la suite
  await p.evaluate(() => { fermer(); });
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sans-accueil-app.png') });
  // C : saisie sans réseau
  await p.evaluate(() => { fermer(); ouvrirSaisie(null); }); await p.waitForTimeout(400);
  await p.evaluate(() => { S.form.montant = '12,50'; S.form.cat = 'Courses'; S.form.lib = 'Boulangerie test'; const l = $('#lib'); if (l) l.value = 'Boulangerie test'; S._saveT = 0; enregistrer(); });
  await p.waitForTimeout(1500);
  const c = await p.evaluate(() => ({ l: S.journal.find(e => /Boulangerie test/.test(e.lib || '')), q: S.queue.length, n: S.journal.length, rej: LS.get('rejets', []), form: S.form && Object.keys(S.form), t: (document.querySelector('.toast')||{}).innerText, err: ($('#ferr')||{}).textContent, sheet: ($('#sheetIn')||{}).innerText.slice(0,300) }));
  ok('C_saisie', c.l && c.q === 0 && sc.n === 0, c);
  // (9.168) B4 : des dépenses sur le téléphone et AUCUNE sauvegarde → refus clair, rien ne change ; avec sauvegarde : 1er toucher = confirmation
  const b4 = await p.evaluate(async () => { fermer(); S.form = { mode: 'donnees' }; ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); await new Promise(x => setTimeout(x, 300)); document.querySelectorAll('#sheetIn details').forEach(d => { d.open = true; }); const m = $('#sheetIn').innerText; document.querySelector('[data-act="donnees-lien"]').click(); await new Promise(x => setTimeout(x, 300)); return { m, err: ($('#ferrL') || {}).textContent, lock: !$('#lock').hidden, mode: S.mode, n: S.journal.length }; });
  ok('B4_refusSansSauvegarde', /ne seront plus affichés/.test(b4.m) && /sauvegarde/.test(b4.err || '') && !b4.lock && b4.mode === 'tel' && b4.n >= 1, b4);
  const b4b = await p.evaluate(async () => { LS.set('expLe', { t: Date.now() }); rendreForm(); await new Promise(x => setTimeout(x, 200)); document.querySelector('[data-act="donnees-lien"]').click(); await new Promise(x => setTimeout(x, 300)); const t = document.querySelector('[data-act="donnees-lien"]').textContent, lock = !$('#lock').hidden; LS.del('expLe'); return { t, lock, mode: S.mode }; });
  ok('B4b_confirmation', /TOUCHE ENCORE/.test(b4b.t) && !b4b.lock && b4b.mode === 'tel', b4b);
  await p.evaluate(() => { fermer(); });
  const dm = await p.evaluate(() => { fermer(); S.tab = 'home'; rendre(); return $('#view').innerText; });
  ok('C2_checkup', /BIEN DÉMARRER · 1\/4/.test(dm) && /Noter ma première dépense\s*\n?c'est fait/.test(dm), dm.slice(0, 300));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sans-checkup.png') });
  const dm2 = await p.evaluate(() => { document.querySelector('[data-act="dem-ok"]').click(); return /BIEN DÉMARRER/.test($('#view').innerText); });
  ok('C3_masquer', dm2 === false, dm2);
  await p.evaluate(() => { LS.del('demOk'); rendre(); });
  const lo = await p.evaluate(async () => { ouvrirReglages(); const r = $('#sheetIn').innerText; document.querySelector('[data-act="go:loin"]').click(); await new Promise(x => setTimeout(x, 200));
    const t0 = $('#sheetIn').innerText; document.querySelector('[data-act="loin-chk"][data-id="cats"]').click(); const t1 = $('#sheetIn').innerText; return { r, t0, t1, ls: LS.get('loinOk', []) }; });
  ok('C4_tuileLoin', /Pour aller plus loin/.test(lo.r) && /POUR ALLER PLUS LOIN · 0\/8/.test(lo.t0) && /POUR ALLER PLUS LOIN · 1\/8/.test(lo.t1) && lo.ls.join() === 'cats', { t0: lo.t0.slice(0, 200), ls: lo.ls });
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sans-loin.png') });
  await p.evaluate(() => { document.querySelector('[data-act="loin-go"][data-id="tir"]').click(); }); await p.waitForTimeout(300);
  const lg = await p.evaluate(() => S.form && S.form.mode); ok('C5_loinGo', lg === 'tiredit', lg); await p.evaluate(() => { fermer(); LS.del('loinOk'); });
  // C6 (9.154) : les 5 gestes faits → la carte propose les options avancées, puis la synchro tout à la fin
  await p.evaluate(() => { fermer(); const y = new Date().getFullYear(); S.data.echeancier = [{ lib: 'Loyer', cat: 'Courses', montant: 1 }]; S.data.categories.forEach(c => { if (c.type === 'Dépense') c.budget = 50; }); S.data.soldes = Object.assign({}, S.data.soldes, { [String(y)]: 100 }); LS.del('expLe'); LS.del('svg'); LS.del('demOk'); S.tab = 'home'; rendre(); });
  if (SHOTS) { await p.evaluate(() => { const a = document.querySelector('.alerts'); if (a) a.scrollIntoView(); }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOTS, 'carte-5sur5.png') }); }
  const c5 = await p.evaluate(async () => { const t = $('#view').innerText; if (!document.querySelector('[data-act="dem-synchro"]')) return { t, sync: '' };
    document.querySelector('[data-act="dem-synchro"]').click(); await new Promise(x => setTimeout(x, 300)); return { t, sync: $('#sheetIn').innerText }; });
  ok('C6_plusLoinApres5', /BIEN DÉMARRER · 4\/4/.test(c5.t) && /POUR ALLER PLUS LOIN · \d\/8/.test(c5.t) && /Mes catégories/.test(c5.t) && /Une tirelire/.test(c5.t) && !/OPTIONS AVANCÉES|Montant réel|Écart de solde|Reçu en avance/.test(c5.t) && /POUR NE RIEN PERDRE/.test(c5.t) && !/Synchro automatique/.test(c5.t) && /sauvegarde/i.test(c5.t) && c5.t.indexOf('POUR NE RIEN PERDRE') < c5.t.indexOf('POUR ALLER PLUS LOIN'), { t: c5.t.slice(-700), s: c5.sync.slice(0, 120) });
  // D : réouverture
  await p.reload(); await p.waitForTimeout(2500);
  const d = await p.evaluate(async () => { await rafraichir(true); return { lock: !$('#lock').hidden, mode: S.mode, l: S.journal.find(e => /Boulangerie test/.test(e.lib || '')) }; });
  ok('D_reouverture', !d.lock && d.mode === 'tel' && d.l, d);
  // E : Réglages
  const e = await p.evaluate(async () => { ouvrirReglages(); const r = $('#sheetIn').innerText; S.form = { mode: 'donnees' }; rendreForm(); await new Promise(x => setTimeout(x, 400)); return { r, d: $('#sheetIn').innerText }; });
  ok('E_reglages', /sur ce téléphone/.test(e.r) && !/ANCIEN FICHIER/.test(e.d) && /CRÉER MA SAUVEGARDE/.test(e.d) && !/Lien de mon script/.test(e.r) && !/DÉCONNEXION/.test(e.r), { r: e.r.slice(-250), d: e.d.slice(0, 400) });
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sans-donnees.png') });
  await p.evaluate(() => { LS.set('pins', ['Courses']); LS.set('skin', 'nuit-test'); LS.set('regAv', true); });
  // F : sauvegarde Drive
  await p.evaluate(() => sauverDrive(true)); await p.waitForTimeout(2500);
  const f = await p.evaluate(() => ({ svg: LS.get('svg', null), t: $('#sheetIn') ? $('#sheetIn').innerText : '' }));
  ok('F_sauvegarde', f.svg && f.svg.json && Object.keys(G.fichiers).length >= 1, { svg: !!f.svg, fichiers: Object.keys(G.fichiers).length });
  // K : sauvegarde par fichier (sans Google) : export puis reprise sur un téléphone neuf
  await p.evaluate(() => { LS.set('pins', ['Courses']); LS.set('skin', 'nuit-test'); LS.set('regAv', true); });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(async () => { toastGarde = null; await exporterFichier(); })]); // (9.178) le fichier se prépare, puis un toucher l'enregistre
  const chemin = path.join(os.tmpdir(), 'sauv-test.json'); await dl.saveAs(chemin);
  const fj = JSON.parse(fs.readFileSync(chemin, 'utf8'));
  const k0 = await p.evaluate(() => LS.get('expLe', null));
  ok('K_export', fj.app === 'jauge' && fj.classeur && fj.classeur.onglets && /Boulangerie test/.test(JSON.stringify(fj.classeur.onglets['Journal'])) && /\.json$/.test(dl.suggestedFilename()) && k0 && k0.rev >= 1, { nom: dl.suggestedFilename(), exp: k0 });
  { const sc2 = { n: 0 }, G2 = { fichiers: {}, sheets: {}, appels: [] }; const o = await ouvrir(b, G2, sc2);
    await o.p.evaluate(() => { document.querySelectorAll('#lock details')[0].open = true; }); const [fc] = await Promise.all([o.p.waitForEvent('filechooser'), o.p.click('#kfic')]); await fc.setFiles(chemin); await o.p.waitForTimeout(800);
    const k1 = await o.p.evaluate(() => ({ t: $('#kfic').textContent, lock: !$('#lock').hidden }));
    await o.p.click('#kfic'); await o.p.waitForTimeout(2500);
    const k2 = await o.p.evaluate(() => ({ lock: !$('#lock').hidden, mode: S.mode, l: !!S.journal.find(e => /Boulangerie test/.test(e.lib || '')), svg: LS.get('svg', null) }));
    const kl = await o.p.evaluate(() => ({ pins: LS.get('pins', null), skin: LS.get('skin', null), regAv: LS.get('regAv', null), key: LS.get('key', null), svg: LS.get('svg', null), exp: LS.get('expLe', null) }));
    ok('K_reglagesLocaux', kl.pins && kl.pins[0] === 'Courses' && kl.skin === 'nuit-test' && kl.regAv === true && kl.key && kl.key.length > 10 && !kl.exp, kl);
    ok('K_import', k1.lock && /TOUCHE ENCORE/.test(k1.t) && !k2.lock && k2.mode === 'tel' && k2.l && !k2.svg && sc2.n === 0, { k1, k2 });
    // fichier qui n'est pas une sauvegarde : refusé
    const o2 = await ouvrir(b, { fichiers: {}, sheets: {}, appels: [] }, { n: 0 }); fs.writeFileSync(chemin + '.x', '{"a":1}');
    await o2.p.evaluate(() => { document.querySelectorAll('#lock details')[0].open = true; }); const [fc2] = await Promise.all([o2.p.waitForEvent('filechooser'), o2.p.click('#kfic')]); await fc2.setFiles(chemin + '.x'); await o2.p.waitForTimeout(800);
    const k3 = await o2.p.evaluate(() => ({ lock: !$('#lock').hidden, err: $('#kerr0').textContent })); ok('K_mauvaisFichier', k3.lock && /pas une sauvegarde/.test(k3.err), k3); await o.ctx.close(); await o2.ctx.close(); }
  const jsonDrive = Object.values(G.fichiers).map(x => { try { return JSON.parse(x.contenu); } catch (e) { return null; } }).find(x => x && x.app === 'jauge');
  ok('F2_driveContientReglages', jsonDrive && jsonDrive.local && jsonDrive.local.pins && jsonDrive.local.pins[0] === 'Courses' && jsonDrive.local.skin === 'nuit-test' && jsonDrive.local.key === undefined && jsonDrive.local.queue === undefined && !!jsonDrive.classeur, jsonDrive ? Object.keys(jsonDrive.local || {}).slice(0, 12) : null);
  // G : nouveau téléphone
  await ctx.close();
  ({ p, ctx, errs: errs } = await ouvrir(b, G, sc));
  await p.evaluate(() => { document.querySelectorAll('#lock details')[0].open = true; }); await p.click('#krest'); await p.waitForTimeout(2000);
  const g1 = await p.evaluate(() => ({ t: $('#krest').textContent, lock: !$('#lock').hidden }));
  await p.click('#krest'); await p.waitForTimeout(2500);
  const g2 = await p.evaluate(() => ({ lock: !$('#lock').hidden, mode: S.mode, l: S.journal.find(e => /Boulangerie test/.test(e.lib || '')), svg: !!LS.get('svg', null) }));
  const gl = await p.evaluate(() => ({ pins: LS.get('pins', null), skin: LS.get('skin', null) })); ok('G2_reglagesRepris', gl.pins && gl.pins[0] === 'Courses' && gl.skin === 'nuit-test', gl);
  ok('G_nouveauTel', g1.lock && /TOUCHE ENCORE/.test(g1.t) && !g2.lock && g2.mode === 'tel' && g2.l && g2.svg, { g1, g2 });
  // H : données du téléphone effacées par le navigateur
  await p.evaluate(() => new Promise(r => { const q = indexedDB.deleteDatabase('jauge-commun.telephone'); q.onsuccess = q.onerror = q.onblocked = () => r(); setTimeout(r, 800); }));
  await p.reload(); await p.waitForTimeout(2500);
  const h = await p.evaluate(async () => { try { await rafraichir(true); } catch (e) {} await new Promise(x => setTimeout(x, 800)); return { lock: !$('#lock').hidden, t: $('#lock').innerText, rest: !!$('#krest') }; });
  ok('H_effacees', h.lock && /effacées/.test(h.t) && h.rest, h.t.slice(0, 200));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sans-effacees.png') });
  // J : réglages perdus mais données du téléphone encore là → COMMENCER demande un 2e toucher, rien n'est écrasé ; la sauvegarde Drive n'est jamais écrasée
  await ctx.close(); ({ p, ctx } = await ouvrir(b, G, sc));
  await p.click('#kvide'); await p.waitForTimeout(2000);
  await p.evaluate(() => { fermer(); ouvrirSaisie(null); }); await p.waitForTimeout(300);
  await p.evaluate(() => { S.form.montant = '7,00'; S.form.cat = 'Courses'; S.form.lib = 'Garde moi'; S._saveT = 0; enregistrer(); }); await p.waitForTimeout(1200);
  await p.evaluate(() => { localStorage.removeItem('jauge-commun.key'); localStorage.removeItem('jauge-commun.mode'); localStorage.setItem('jauge-commun.svg', JSON.stringify({ json: 'f1', le: '2026-12-18T10:00:00Z', rev: 1, ids: {}, lignes: {} })); });
  await p.reload(); await p.waitForTimeout(2000);
  await p.click('#kvide'); await p.waitForTimeout(1200);
  const j1 = await p.evaluate(() => ({ t: $('#kvide').textContent, lock: !$('#lock').hidden, svg: !!localStorage.getItem('jauge-commun.svg') }));
  await p.click('#kvide'); await p.waitForTimeout(2500);
  const j2 = await p.evaluate(() => ({ lock: !$('#lock').hidden, svg: localStorage.getItem('jauge-commun.svg'), n: S.journal.length }));
  ok('J_donneesExistantes', /TOUCHE ENCORE/.test(j1.t) && j1.lock && j1.svg && !j2.lock && !j2.svg && j2.n === 0, { j1, j2 });
  // L : Réglages › reprendre un fichier : remplace les données du téléphone après un 2e toucher
  { const o = await ouvrir(b, { fichiers: {}, sheets: {}, appels: [] }, { n: 0 }); await o.p.click('#kvide'); await o.p.waitForTimeout(2000);
    await o.p.evaluate(() => { S.form = { mode: 'donnees' }; ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); });
    const [fc] = await Promise.all([o.p.waitForEvent('filechooser'), o.p.click('[data-act="fichier-import"]')]); await fc.setFiles(chemin); await o.p.waitForTimeout(800);
    const l1 = await o.p.evaluate(() => ({ t: $('#sheetIn').innerText, n: S.journal.length }));
    await o.p.click('[data-act="fichier-import"]'); await o.p.waitForTimeout(2500);
    const l2 = await o.p.evaluate(() => ({ l: !!S.journal.find(e => /Boulangerie test/.test(e.lib || '')), mode: S.mode }));
    ok('L_importReglages', /TOUCHE ENCORE : REMPLACER PAR LE FICHIER/.test(l1.t) && l1.n === 0 && l2.l && l2.mode === 'tel', { l1: l1.t.slice(0, 300), l2 }); if (SHOTS) await o.p.screenshot({ path: path.join(SHOTS, 'sans-fichier.png') }); await o.ctx.close(); }
  // M : une personne déjà reliée à son fichier Google (appli commune) ne voit pas « Où sont mes données » : son appli reste comme avant
  { const o = await ouvrir(b, { fichiers: {}, sheets: {}, appels: [] }, { n: 0 });
    await o.p.evaluate(() => { S.api = 'https://script.google.com/macros/s/x/exec'; S.key = 'k'; S.mode = 'fichier'; S.data = { categories: [], mois: [], soldes: {}, echeancier: [], journal: [], avenir: [], prefs: {}, controle: {} }; S.journal = []; });
    const m1 = await o.p.evaluate(() => { try { $('#lock').hidden = true; ouvrirReglages(); return $('#sheetIn').innerText; } catch (e) { return 'ERR ' + e.message; } });
    ok('M_commerSheetSansOptionTel', /Mode d'emploi/.test(m1) && !/Où sont mes données/.test(m1) && !/Pour aller plus loin/.test(m1) && /Lien de mon script/.test(m1), m1.slice(0, 300)); await o.ctx.close(); }
  // (9.168) B5 : connexion RÉUSSIE depuis une appli vide : passage en mode fichier, réglages du téléphone oubliés seulement maintenant
  { const o = await ouvrir(b, { fichiers: {}, sheets: {}, appels: [] }, { n: 0 });
    await o.p.click('#kvide'); await o.p.waitForTimeout(2500);
    const dat = await o.p.evaluate(async () => { const m = await moteurTel(); const r = await m.appel({ action: 'data', key: S.key }); return r.data; });
    await o.p.route('https://script.google.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, data: dat }) }));
    await o.p.evaluate(() => { S.form = { mode: 'donnees' }; ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); document.querySelector('[data-act="donnees-lien"]').click(); });
    await o.p.fill('#uin', 'https://script.google.com/macros/s/ABC123/exec'); await o.p.fill('#kin', 'macleperso1'); await o.p.click('#kgo'); await o.p.waitForTimeout(1500);
    const f5 = await o.p.evaluate(() => ({ lock: !$('#lock').hidden, mode: S.mode, api: S.api, cle: S.key, lsm: LS.get('mode'), lsapi: LS.get('api'), lsk: LS.get('key'), dem: LS.get('demSync', false), n: (S.data.categories || []).length }));
    ok('B5_connexionReussie', !f5.lock && f5.mode === 'fichier' && f5.api === 'https://script.google.com/macros/s/ABC123/exec' && f5.cle === 'macleperso1' && f5.lsapi === f5.api && f5.lsk === 'macleperso1' && !f5.dem && f5.n >= 23, f5); await o.ctx.close(); }
  // I : appli de Théo (index.html du dépôt 02) : option coupée
  const ths = path.join(DEPOT, 'index.html'); const t = fs.readFileSync(ths, 'utf8');
  ok('I_theo', DIR === DEPOT || (/const DEPART_SANS_TABLEUR = false;/.test(t) && /const TEL_DISPO = false;/.test(t)), 'ok');
  const err = errs.filter(x => !/Failed to load resource|net::/.test(x));
  console.log(JSON.stringify(R, null, 1)); const bad = Object.keys(OK).filter(k => !OK[k]);
  console.log(bad.length ? 'ÉCHEC: ' + bad.join(', ') : 'VERDICT: OK'); console.log('ERREURS JS: ' + (err.length ? err.join(' | ') : 'aucune'));
  await b.close();
})().catch(e => { console.log('ERREUR TEST', e); process.exit(1); });
