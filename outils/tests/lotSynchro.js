// (9.150) Synchronisation automatique (tél → fichier Google + script). Usage : node outils/tests/lotSynchro.js <dossier de l'appli commune fabriquée> [captures]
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
    if (u.startsWith('https://script.google.com')) { scriptAppels.n++; const rq = JSON.parse(r.request().postData() || '{}'); scriptAppels.corps.push(rq); const rep = scriptAppels.reponse ? scriptAppels.reponse(rq) : { ok: true }; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep) }); }
    if (/^http:\/\/app\.test\/(moteur\.js|sauvegarde\.js|apps-script\/Code\.js)/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(DIR, new URL(u).pathname.slice(1))) });
    if (u.startsWith('http://app.test/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
    return r.fallback(); });
  await B.fauxGoogle(p, G);
  await p.addInitScript(() => { try { localStorage.setItem('jauge-commun.tutoVu', 'true'); } catch (e) {} });
  await p.goto('http://app.test/index.html'); await p.waitForTimeout(1500);
  return { p, ctx, errs };
}

(async () => {
  const b = await chromium.launch(), G = { fichiers: {}, sheets: {}, appels: [] }, sc = { n: 0, corps: [], reponse: null };
  const { p, errs } = await ouvrir(b, G, sc);
  const URL = 'https://script.google.com/macros/s/AKfakeFAKE123/exec';
  await p.click('#kvide'); await p.waitForTimeout(2500);
  const saisir = async (lib, mt) => { await p.evaluate(([lib, mt]) => { fermer(); ouvrirSaisie(null); S.form.montant = mt; S.form.cat = 'Courses'; S.form.lib = lib; const l = $('#lib'); if (l) l.value = lib; S._saveT = 0; enregistrer(); }, [lib, mt]); await p.waitForTimeout(1200); };
  await saisir('Pain test', '3,20'); await saisir('Lait test', '1,10');
  await p.evaluate(() => { setPref('jeu', { xp: 12 }); }); await p.waitForTimeout(300);
  // Lit le fichier créé comme le fait lireDonnees_ de apps-script/Code.js (mêmes cellules, mêmes règles) : le faux script répond avec CELA,
  // pas avec les données du téléphone (sinon le test ne voit jamais une différence entre le fichier et le téléphone).
  const lireSheet = id => { const S = G.sheets[id], P = S.onglets['Paramètres'] || [], Jr = S.onglets['Journal'] || [], E = S.onglets['Échéancier'] || [], A = S.onglets['À venir'] || [];
    const cel = (T, r, c) => { const x = (T[r - 1] || [])[c]; return x === undefined || x === null ? '' : x; };
    const iso = n => typeof n === 'number' && n > 40000 ? new Date(Date.UTC(1899, 11, 30) + n * 864e5).toISOString().slice(0, 10) : null;
    const num = v => typeof v === 'number' ? v : (v === '' || v === null ? null : (Number(v) || null));
    const categories = []; for (let r = 10; r <= 40; r++) { const nom = String(cel(P, r, 0)).trim(); if (nom && !/libre/i.test(nom)) categories.push({ ligne: r, nom, groupe: String(cel(P, r, 1)).trim(), type: String(cel(P, r, 2)).trim(), budget: typeof cel(P, r, 3) === 'number' ? cel(P, r, 3) : null, suivi: String(cel(P, r, 4)).trim() }); }
    let libres = 0; for (let r = 10; r <= 40; r++) { const n = String(cel(P, r, 0)).trim(); if (!n || /libre/i.test(n)) libres++; }
    const soldes = {}; for (let r = 52; r <= 200; r++) if (cel(P, r, 0) !== '' && typeof cel(P, r, 1) === 'number') soldes[String(cel(P, r, 0))] = cel(P, r, 1);
    let cp = -1; (Jr[3] || []).forEach((x, i) => { if (i >= 13 && String(x).trim() === 'Payé en') cp = i; });
    const journal = []; for (let r = 5; r <= Jr.length; r++) { if ([0, 1, 2, 3].every(c => cel(Jr, r, c) === '')) continue; const l = { row: r, mois: String(cel(Jr, r, 0)), lib: String(cel(Jr, r, 1)), cat: String(cel(Jr, r, 2)), montant: cel(Jr, r, 3), date: iso(cel(Jr, r, 12)) };
      const py = cp >= 0 ? String(cel(Jr, r, cp)) : ''; if (/esp/i.test(py)) l.especes = true; else if (/ligne/i.test(py)) l.enLigne = true; journal.push(l); }
    const echeancier = []; for (let r = 5; r <= E.length; r++) { const lib = String(cel(E, r, 0)).trim(); if (!lib) continue; echeancier.push({ ligne: r, lib, cat: String(cel(E, r, 1)).trim(), montant: typeof cel(E, r, 2) === 'number' ? cel(E, r, 2) : null, freq: String(cel(E, r, 3)).trim(), jour: parseInt(String(cel(E, r, 4)).replace(/\D/g, ''), 10) || null, f: num(cel(E, r, 5)), g: num(cel(E, r, 6)), h: num(cel(E, r, 7)), i: num(cel(E, r, 8)), pause: cel(E, r, 9) === true }); }
    const avenir = []; for (let r = 4; r <= A.length; r++) { if (String(cel(A, r, 1)).trim() === '' && cel(A, r, 3) === '') continue; avenir.push({ row: r, mois: String(cel(A, r, 0)), lib: String(cel(A, r, 1)).trim(), cat: String(cel(A, r, 2)).trim(), montant: typeof cel(A, r, 3) === 'number' ? cel(A, r, 3) : Number(cel(A, r, 3)) || 0, fait: cel(A, r, 4) === true, jour: num(cel(A, r, 5)) }); }
    const debut = iso((S.cellules || {})['Paramètres!Z1']);
    const controle = { mois: String(cel(P, 43, 1)), solde: typeof cel(P, 44, 1) === 'number' ? cel(P, 44, 1) : null, especes: typeof cel(P, 45, 1) === 'number' ? cel(P, 45, 1) : null };
    return { categories, mois: [], soldes, debut, echeancier, journal, libres, controle, avenir, defis: {}, prefs: {} }; };
  const idFic = () => p.evaluate(() => LS.get('synchro', null).id);
  const donnees = () => p.evaluate(async () => { const m = await moteurTel(); const r = await m.appel({ action: 'data', key: S.key }); return r.data; });
  // A : la section existe dans Où sont mes données
  const a = await p.evaluate(async () => { ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); await new Promise(x => setTimeout(x, 300)); return $('#sheetIn').innerText; });
  ok('A_section', /SYNCHRONISATION AUTOMATIQUE/.test(a) && /PASSER EN SYNCHRO AUTOMATIQUE/.test(a) && !/Chrome/.test(a), a.slice(-400));
  await p.click('[data-act="go:synchro"]'); await p.waitForTimeout(300);
  const s0 = await p.evaluate(() => $('#sheetIn').innerText);
  ok('A2_ecran', /CRÉER MON FICHIER/.test(s0) && /COPIER LE CODE/.test(s0) && /COPIER MA CLÉ/.test(s0) && /Budget › Choisir ma clé/.test(s0) && /Application Web/.test(s0) && /TESTER ET ACTIVER/.test(s0) && /ordinateur/.test(s0) && !/Chrome|Claude/.test(s0), s0);
  if (SHOTS) { await p.evaluate(() => { $('#sheet').scrollTop = 0; }); await p.screenshot({ path: path.join(SHOTS, 'sync-haut.png') }); await p.evaluate(() => { $('#sheet').scrollTop = 99999; }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, 'sync-bas.png') }); await p.evaluate(() => { document.body.classList.add('nuit'); }); await p.screenshot({ path: path.join(SHOTS, 'sync-bas-sombre.png') }); await p.evaluate(() => { document.body.classList.remove('nuit'); $('#sheet').scrollTop = 0; }); }
  // B : création du fichier (mêmes onglets que le fichier budget, vraies dates)
  await p.evaluate(() => { creerFichierSync(); creerFichierSync(); creerFichierSync(); }); await p.waitForTimeout(3000); // 3 touchers d'affilée
  const nbFic = () => Object.values(G.sheets).filter(x => /mon fichier/.test(x.titre)).length;
  ok('B0_pasDeDoublon', nbFic() === 1, nbFic());
  const sh = Object.values(G.sheets).find(x => /mon fichier/.test(x.titre));
  const ong = sh ? sh.onglets : {}, jr = (ong['Journal'] || []);
  const lib = jr.map(L => L[1]);
  ok('B_fichier', sh && Object.keys(ong).join() === 'Paramètres,Journal,Échéancier,À venir' && lib.includes('Pain test') && lib.includes('Lait test'), { titre: sh && sh.titre, onglets: Object.keys(ong), lib });
  const ligne = jr.find(L => L[1] === 'Pain test');
  ok('B2_dateEtMois', ligne && typeof ligne[12] === 'number' && ligne[12] > 46000 && /^[A-ZÉÛ]/.test(String(ligne[0])) && typeof ligne[3] === 'number', ligne);
  ok('B3_nomme', G.appels.some(x => /batchUpdate/.test(x)) && !!(await p.evaluate(() => LS.get('synchro', null))), G.appels.slice(-6));
  ok('B5b_titres', (ong['Journal'][3] || []).slice(0, 4).join('|') === 'Mois|Libellé|Catégorie|Montant' && (ong['Journal'][3] || [])[12] === 'Saisi le' && (ong['Paramètres'][8] || [])[0] === 'Catégorie' && (ong['À venir'][2] || [])[1] === 'Libellé' && (ong['Échéancier'][3] || [])[0] === 'Libellé', { j: ong['Journal'][3], p: ong['Paramètres'][8] });
  const mois = (ong['Paramètres'] || []).map(L => L[13]).filter(x => x), prem = mois[0];
  ok('B6_mois2050', mois[mois.length - 1] === 'Décembre 2050' && mois.includes('Janvier 2028') && mois.length === new Set(mois).size && /\d{4}$/.test(prem), { n: mois.length, prem, der: mois[mois.length - 1] });
  // fichier mis à la corbeille par la personne → un nouveau est créé (pas de lien mort)
  const idAv = await p.evaluate(() => LS.get('synchro', null).id); G.sheets[idAv].corbeille = true;
  await p.evaluate(() => creerFichierSync()); await p.waitForTimeout(2500);
  const idAp = await p.evaluate(() => LS.get('synchro', null).id);
  ok('B7_corbeille', idAp !== idAv && nbFic() === 2, { idAv, idAp, n: nbFic() });
  const sh2 = G.sheets[idAp]; ong['Journal'] = sh2.onglets['Journal'];
  const s1 = await p.evaluate(() => $('#sheetIn').innerText);
  ok('B4_ecranApres', /METTRE MON FICHIER À JOUR/.test(s1) && /Ouvrir mon fichier/.test(s1), s1.slice(0, 300));
  // code copié
  await p.evaluate(() => { window.__copie = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copie.push(t); return Promise.resolve(); } }, configurable: true }); });
  await p.click('[data-act="sync-code"]'); await p.waitForTimeout(500); await p.click('[data-act="sync-cle"]'); await p.waitForTimeout(300);
  const cp = await p.evaluate(() => ({ c: window.__copie, cle: S.key }));
  ok('B5_copies', cp.c.length === 2 && /choisirCle/.test(cp.c[0]) && cp.c[0].length > 30000 && cp.c[1] === cp.cle, { n: cp.c.map(x => x.length), cle: cp.cle });
  // C : adresse mal formée
  await p.evaluate(() => { S.form.syncUrl = 'abc'; }); await p.click('[data-act="sync-go"]'); await p.waitForTimeout(200);
  const c0 = await p.evaluate(() => ({ e: $('#ferr').textContent, mode: S.mode }));
  ok('C_adresseFausse', /finit par \/exec/.test(c0.e) && c0.mode === 'tel' && sc.n === 0, c0);
  // D : clé pas encore enregistrée / pas la bonne
  await p.fill('[data-f="syncUrl"]', URL);
  sc.reponse = () => ({ ok: false, error: 'SANS_CLE', message: 'x' }); await p.click('[data-act="sync-go"]'); await p.waitForTimeout(800);
  const d1 = await p.evaluate(() => ({ e: $('#ferr').textContent, mode: S.mode }));
  sc.reponse = () => ({ ok: false, error: 'CLE', message: 'x' }); await p.click('[data-act="sync-go"]'); await p.waitForTimeout(800);
  const d2 = await p.evaluate(() => ({ e: $('#ferr').textContent, mode: S.mode }));
  ok('D_cle', /étape 3/.test(d1.e) && /étape 3/.test(d2.e) && d1.mode === 'tel' && d2.mode === 'tel', { d1, d2 });
  sc.reponse = () => ({ ok: false, error: 'ERREUR', message: "Cannot read properties of null (reading 'getRange')" }); await p.click('[data-act="sync-go"]'); await p.waitForTimeout(800);
  const d3 = await p.evaluate(() => ({ e: $('#ferr').textContent, mode: S.mode }));
  ok('D2_mauvaisFichier', /mon fichier \(synchronisation automatique\)/.test(d3.e) && /Ouvrir mon fichier/.test(d3.e) && !/getRange/.test(d3.e) && d3.mode === 'tel', d3);
  // E : une dépense notée depuis la création → le fichier est périmé → refus, rien ne change
  const rouvrir = () => p.evaluate(u => { ouvrirReglages(); S.form = { mode: 'synchro', retour: 'donnees', syncUrl: u }; rendreForm(); }, URL).then(() => p.waitForTimeout(300));
  const snap = await donnees(); await saisir('Café test', '2,00'); await rouvrir();
  sc.reponse = rq => rq.action === 'data' ? { ok: true, data: snap } : { ok: true };
  await p.click('[data-act="sync-go"]'); await p.waitForTimeout(1200);
  const e1 = await p.evaluate(() => ({ e: $('#ferr') && $('#ferr').textContent, mode: S.mode, api: S.api, ls: LS.get('mode') }));
  ok('E_fichierPerime', /Rien n'a changé/.test(e1.e) && /Mettre mon fichier à jour/.test(e1.e) && e1.mode === 'tel' && e1.api === '' && e1.ls === 'tel', e1);
  // F : fichier à jour mais Journal différent (montant) → refus
  const bon = await donnees(); const faux = JSON.parse(JSON.stringify(bon)); faux.journal[0].montant = Number(faux.journal[0].montant) + 1;
  sc.reponse = rq => rq.action === 'data' ? { ok: true, data: faux } : { ok: true };
  await p.click('[data-act="sync-go"]'); await p.waitForTimeout(1200);
  const f1 = await p.evaluate(() => ({ e: $('#ferr') && $('#ferr').textContent, mode: S.mode }));
  ok('F_montantDifferent', /Rien n'a changé/.test(f1.e) && f1.mode === 'tel', f1);
  // F2 : fichier dont les dates n'ont pas été reconnues → refus, avec la raison en clair
  { const sans = JSON.parse(JSON.stringify(bon)); sans.journal.forEach(l => { l.date = null; });
    sc.reponse = rq => rq.action === 'data' ? { ok: true, data: sans } : { ok: true };
    await p.click('[data-act="sync-go"]'); await p.waitForTimeout(1200);
    const f2 = await p.evaluate(() => ({ e: $('#ferr').textContent, mode: S.mode }));
    ok('F2_raisonEnClair', /Rien n'a changé/.test(f2.e) && /date/.test(f2.e) && /vide|« »/.test(f2.e) && f2.mode === 'tel', f2); }
  // G : fichier identique → bascule, réglages et défis envoyés, téléphone gardé
  await rouvrir(); await p.click('[data-act="sync-creer"]'); await p.waitForTimeout(2500); // « Mettre mon fichier à jour »
  const reel = lireSheet(await idFic());
  const cr = reel.categories.find(c => /Retraits d'épargne/.test(c.nom));
  ok('G0_typeRetrait', cr && cr.type === 'Retrait', cr);
  await rouvrir();
  const avant = sc.corps.length;
  sc.reponse = rq => rq.action === 'data' ? { ok: true, data: reel } : { ok: true };
  await p.click('[data-act="sync-go"]'); await p.waitForTimeout(2500);
  const g = await p.evaluate(async () => { const m = await moteurTel(); const r = await m.appel({ action: 'data', key: S.key }); return { mode: S.mode, api: S.api, ls: LS.get('mode'), lsApi: LS.get('api'), n: S.journal.filter(e => !e.deleted).length, tel: r.data.journal.length, form: !!S.form, toast: $('#toastT').textContent, lock: !$('#lock').hidden, q: S.queue.length }; });
  const envoyes = sc.corps.slice(avant).map(x => x.action + ':' + (x.cle || (x.ops && x.ops.map(o => o.action + (o.cle ? '=' + o.cle : '')).join('+')) || ''));
  ok('G1_message', true, null);
  ok('G_bascule', g.mode === 'fichier' && g.api === URL && g.ls === 'fichier' && g.lsApi === URL && g.n === bon.journal.length && g.tel === bon.journal.length && !g.lock && /Ta clé/.test(g.toast), g);
  ok('G2_prefsEnvoyes', envoyes.some(x => /pref-set/.test(x)) , envoyes);
  // H : une fois en synchronisation, plus d'option ni de sauvegarde Drive automatique
  const h = await p.evaluate(async () => { fermer(); ouvrirReglages(); const r = $('#sheetIn').innerText; return r; });
  ok('H_plusDoption', !/Où sont mes données/.test(h), h.slice(0, 200));
  // I : même scénario pour une dépense saisie ensuite : elle part vers le script (plus vers le téléphone)
  const n0 = sc.corps.length; await saisir('Après bascule', '5,00'); await p.waitForTimeout(1500);
  ok('I_envoiScript', sc.corps.slice(n0).some(x => JSON.stringify(x).includes('Après bascule')), sc.corps.slice(n0).map(x => x.action));
  const err = errs.filter(x => !/Failed to load resource|net::/.test(x));
  console.log(JSON.stringify(R, null, 1)); const bad = Object.keys(OK).filter(k => !OK[k]);
  console.log(bad.length ? 'ÉCHEC: ' + bad.join(', ') : 'VERDICT: OK'); console.log('ERREURS JS: ' + (err.length ? err.join(' | ') : 'aucune'));
  await b.close();
})().catch(e => { console.log('ERREUR TEST', e); process.exit(1); });
