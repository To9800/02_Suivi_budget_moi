// (9.187) Comptes : l'appli commune avec le VRAI code du serveur (serveur.js). Deux téléphones, coupures, conflits, sortie, effacement.
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const DEPOT = path.resolve(process.argv[2] || '.'), SHOTS = process.argv[3];
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'commune-')); execFileSync('python3', [path.join(DEPOT, 'commun/generer.py'), '--une', path.join(DEPOT, 'commun/commun.json'), DIR], { stdio: 'ignore' });
const { serveur } = require('./serveur.js'), { chromium } = require('playwright'); const OK = {}, errs = [];
const ok = (k, v, i) => { OK[k] = !!v; console.log((v ? 'ok    ' : 'ÉCHEC ') + k + (v ? '' : ' ' + JSON.stringify(i))); };
const GIS = `window.google={accounts:{id:{initialize:o=>{window.__g=o},renderButton:(el)=>{const b=document.createElement('button');b.className='fauxG';b.textContent='Continuer avec Google';b.style.cssText='height:40px;width:300px;background:#fff;border:1px solid #ccc;color:#333';b.onclick=()=>window.__jeton().then(j=>window.__g.callback({credential:j}));el.innerHTML='';el.appendChild(b)}}}};`;
(async () => {
  const S = await serveur(DIR), b = await chromium.launch();
  async function tel(sub, email) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), T = { p, ctx, cookie: null, reseau: true, perdre: false, n: 0, sub, email, ferme: false };
    p.on('pageerror', e => errs.push(e.message)); await p.exposeFunction('__jeton', () => S.jeton(T.sub, T.email));
    await p.route('**/*', async r => { const q = r.request(), u = new URL(q.url());
      if (u.host === 'accounts.google.com') return r.fulfill({ contentType: 'text/javascript', body: GIS });
      if (u.host === 'script.google.com') { const rq = JSON.parse(q.postData()); T.script = (T.script || 0) + 1; if (rq.action !== 'data') T.ecrit = (T.ecrit || 0) + 1; return r.fulfill({ contentType: 'application/json', body: JSON.stringify(await T.fichier(rq)) }); }
      if (u.host !== 'app.test') return r.fulfill({ status: 200, body: '' });
      if (u.pathname.startsWith('/api/')) { if (!T.reseau) return r.abort(); T.n++; const nom = u.pathname.slice(5); if (T.ferme) return r.fulfill({ status: 405, body: '' });
        const x = await S.appeler(nom, q.postData(), T.cookie); if (x.cookie) T.cookie = /=$/.test(x.cookie) ? null : x.cookie;
        if (T.perdre && nom === 'ecrire') { T.perdre = false; return r.abort(); } // écrit par le serveur, réponse perdue
        return r.fulfill({ status: x.s, contentType: 'application/json', body: JSON.stringify(x.d) }); }
      const f = path.join(DIR, u.pathname === '/' ? 'index.html' : u.pathname.slice(1)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/json', body: fs.readFileSync(f) }); });
    await p.addInitScript(() => { try { localStorage.setItem('jauge-commun.tutoVu', 'true'); } catch (e) {} });
    p.setDefaultTimeout(8000);
    await p.goto('http://app.test/index.html'); await p.waitForTimeout(900); return T;
  }
  const entrer = async T => { await T.p.click('#kgoogle .fauxG'); await T.p.waitForFunction(() => $('#lock').hidden || $('#kerr0').textContent.startsWith('Pas'), null, { timeout: 8000 }); await T.p.waitForTimeout(500); };
  const ajouter = (T, lib, m) => T.p.evaluate(async ([lib, m]) => { fermer(); ouvrirSaisie(null); S.form.montant = String(m); S.form.cat = 'Courses'; S.form.lib = lib; const l = $('#lib'); if (l) l.value = lib; S._saveT = 0; enregistrer(); fermer(); for (let i = 0; i < 40 && (S.queue.length || S.busy); i++) await new Promise(x => setTimeout(x, 100)); }, [lib, m]);
  const sync = T => T.p.evaluate(async () => { fermer(); const c = await compteTel(); await c.synchro(); await c.synchro(); return c.statut; });
  const libs = T => T.p.evaluate(async () => { const r = await (await moteurTel()).appel({ action: 'data', key: S.key }); return r.data.journal.map(l => l.lib + '=' + l.montant).sort(); });
  const ecran = T => T.p.evaluate(() => S.journal.filter(e => !e.deleted).map(e => e.lib + '=' + e.montant).sort());
  const shot = async (T, n) => { if (SHOTS) await T.p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const eg = (a, c) => JSON.stringify(a) === JSON.stringify([...c].sort());

  const A = await tel('1', 'alix@exemple.fr'); await shot(A, 'cpt-accueil');
  ok('depart_google_seul', await A.p.evaluate(() => { const v = e => !!e && e.offsetParent !== null; return v($('#kgoogle')) && v($('#kplus')) && !v($('#kvide')) && !v($('#uin')) && ($('#kplus').click(), v($('#kvide'))) && ($('#kplus').click(), !v($('#kvide'))); }));
  ok('A_depart', await A.p.evaluate(() => !$('#kcompte').hidden && /SANS COMPTE/.test($('#kvide').textContent)));
  await entrer(A); ok('A_compte_neuf', await A.p.evaluate(() => $('#lock').hidden && S.mode === 'tel' && compteLie() && cats().length > 15));
  await ajouter(A, 'Pain', 2.5); await ajouter(A, 'Lait', 1.2); ok('A_sync', await sync(A) === '');
  ok('A_serveur', (await A.p.evaluate(async () => { const o = await (await compteTel()).lire(); return Object.values(o.classeur.onglets.Journal.v).some(l => l[1] === 'Pain') && o.classeur.props.APP_KEY === ''; })));
  const B = await tel('1', 'alix@exemple.fr'); await entrer(B); ok('B_retrouve', eg(await ecran(B), ['Pain=2.5', 'Lait=1.2']), await ecran(B));
  // Les deux écrivent sans réseau, puis se retrouvent
  A.reseau = B.reseau = false; await ajouter(A, 'Cafe A', 3); await ajouter(B, 'The B', 4);
  await A.p.evaluate(async () => { const e = S.journal.find(x => x.lib === 'Pain'); modifier(e.id); }).catch(() => {}); await A.p.evaluate(() => fermer());
  ok('hors_reseau_statut', await sync(A) === 'attente'); A.reseau = B.reseau = true; await sync(A); await sync(B); await sync(A);
  const V = ['Pain=2.5', 'Lait=1.2', 'Cafe A=3', 'The B=4']; ok('conflit_fusion', eg(await libs(A), V) && eg(await libs(B), V) && eg(await ecran(A), V) && eg(await ecran(B), V), [await libs(A), await libs(B), await ecran(A)]);
  // A supprime une ligne du haut pendant que B modifie (hors réseau) une ligne du bas : la ligne a bougé
  const act = (T, req) => T.p.evaluate(async r => { const m = await moteurTel(); if (r.cherche) { const d = (await m.appel({ action: 'data', key: S.key })).data.journal.find(x => x.lib === r.cherche); r.row = d.row; r.attendu = { mois: d.mois, lib: d.lib, cat: d.cat, montant: d.montant }; if (r.ligne) r.ligne = Object.assign({}, r.attendu, r.ligne); delete r.cherche; } const x = await m.appel(Object.assign({ key: S.key }, r)); await rafraichir(true); return x; }, req);
  B.reseau = false; await act(A, { action: 'delete', cherche: 'Pain', uid: 'd1' }); await act(B, { action: 'update', cherche: 'The B', ligne: { montant: 9 } }); await sync(A); B.reseau = true; await sync(B); await sync(A);
  let W = ['Lait=1.2', 'Cafe A=3', 'The B=9']; ok('ligne_deplacee', eg(await libs(A), W) && eg(await libs(B), W), [await libs(A), await libs(B)]);
  // Même ligne supprimée par A et modifiée par B : B est prévenu, rien d'autre n'est perdu
  B.reseau = false; await act(A, { action: 'delete', cherche: 'Lait', uid: 'd2' }); await act(B, { action: 'update', cherche: 'Lait', ligne: { montant: 7 } }); await act(B, { action: 'add', ligne: { mois: await B.p.evaluate(() => moisLabel(S.y, S.m)), lib: 'Apres', cat: 'Courses', montant: 5, uid: 'u5' } }); await sync(A); B.reseau = true; await sync(B);
  ok('refus_dit', await B.p.evaluate(() => /n'a pas été repris/.test(document.body.innerText) && /Lait/.test($('#toast').innerText)), await B.p.evaluate(() => $('#toast').innerText)); await sync(A);
  W = ['Cafe A=3', 'The B=9', 'Apres=5']; ok('refus_sans_perte', eg(await libs(A), W) && eg(await libs(B), W), [await libs(A), await libs(B)]);
  // Réponse perdue (le serveur a écrit) PUIS écriture de l'autre appareil : pas de doublon
  await ajouter(A, 'Unique', 11); A.perdre = true; await sync(A); await sync(B); await ajouter(B, 'Entre', 6); await sync(B); await ajouter(A, 'Encore', 1); await sync(A); await sync(B);
  W = W.concat(['Unique=11', 'Entre=6', 'Encore=1']); ok('reponse_perdue', eg(await libs(A), W) && eg(await libs(B), W), [await libs(A), await libs(B)]);
  // Suppression perdue, deux lignes identiques : une seule part
  const mois = await A.p.evaluate(() => moisLabel(S.y, S.m)); for (const u of ['x1', 'x2']) await act(A, { action: 'add', ligne: { mois, lib: 'Bus', cat: 'Transport', montant: 2, uid: u } });
  await sync(A); await act(A, { action: 'delete', cherche: 'Bus', uid: 'd3' }); A.perdre = true; await sync(A); await sync(B); await ajouter(B, 'Fin', 8); await sync(B); await sync(A); await sync(B);
  W = W.concat(['Bus=2', 'Fin=8']); ok('suppression_perdue', eg(await libs(A), W) && eg(await libs(B), W), [await libs(A), await libs(B)]);
  // Saisie ouverte : rien ne change sous les doigts
  await ajouter(A, 'Pendant', 1); await sync(A); await B.p.evaluate(() => { ouvrirSaisie(null); S.form.montant = '33'; synchroCompte(); }); await B.p.waitForTimeout(1500);
  ok('saisie_protegee', await B.p.evaluate(() => S.form && S.form.montant === '33' && !S.journal.some(e => e.lib === 'Pendant'))); await B.p.evaluate(() => fermer()); await B.p.waitForTimeout(1500); W = W.concat(['Pendant=1']);
  ok('puis_reprise', eg(await ecran(B), W), await ecran(B));
  // Rechargement
  await A.p.reload(); await A.p.waitForTimeout(2500); ok('rechargement', eg(await ecran(A), W) && await A.p.evaluate(() => compteLie()));
  await A.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); }); await A.p.waitForTimeout(700); ok('ecran_compte', await A.p.evaluate(() => /alix@exemple\.fr/.test($('#sheetIn').innerText) && /À jour/.test($('#sheetIn').innerText)), await A.p.evaluate(() => $('#sheetIn').innerText)); await shot(A, 'cpt-compte');
  // Version d'avant
  S.db.prepare('UPDATE budgets SET le = le - 86400000').run(); await ajouter(A, 'Erreur', 999); await sync(A); await A.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); });
  await A.p.click('[data-act=cpt-ancs]'); await A.p.waitForSelector('[data-act=cpt-anc]'); await A.p.click('[data-act=cpt-anc]'); await A.p.waitForTimeout(800); await A.p.click('[data-act=cpt-anc]'); await A.p.waitForTimeout(1500); await sync(A); await sync(B);
  ok('version_avant', eg(await libs(A), W) && eg(await libs(B), W), [await libs(A), await libs(B)]);
  // Session finie : rien n'est perdu, reconnexion
  A.cookie = null; await ajouter(A, 'Sans session', 2); ok('session_finie', await sync(A) === 'connexion'); await A.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); });
  await A.p.click('#cgoogle .fauxG'); await A.p.waitForTimeout(1500); await sync(A); await sync(B); W = W.concat(['Sans session=2']); ok('reconnexion', eg(await libs(B), W), await libs(B));
  // Téléphone déjà rempli sans compte → choix
  const D = await tel('1', 'alix@exemple.fr'); await D.p.evaluate(() => $('#kvide').click()); await D.p.waitForTimeout(1200); for (let i = 1; i <= 5; i++) await ajouter(D, 'D' + i, i);
  await D.p.evaluate(() => rendre()); ok('carte_abri', await D.p.evaluate(() => !!$('#csauver'))); await shot(D, 'cpt-abri');
  const csv = await D.p.evaluate(() => { S.journal[0].lib = '=1+1;"x'; return texteCSV(); }); ok('csv', csv.startsWith('\ufeff"Date"') && csv.includes('"\'=1+1;""x"') && /;5,00;/.test(csv) && csv.split('\r\n').length === 6, csv); await D.p.evaluate(() => rafraichir(true));
  await D.p.click('#csauver .go'); await D.p.waitForTimeout(400); await D.p.click('#cgoogle .fauxG'); await D.p.waitForTimeout(800); ok('choix', await D.p.evaluate(() => /Lequel veux-tu garder/.test($('#sheetIn').innerText))); await shot(D, 'cpt-choix');
  await D.p.click('[data-v=tel]'); await D.p.click('[data-v=tel]'); ok('choix_2_touchers', (await D.p.evaluate(async () => !(await (await moteurTel()).compte())))); await D.p.waitForTimeout(800); await D.p.click('[data-v=tel]'); await D.p.waitForTimeout(1500); await sync(D); await sync(B);
  ok('choix_tel', eg(await libs(B), ['D1=1', 'D2=2', 'D3=3', 'D4=4', 'D5=5']), await libs(B)); ok('ancien_garde', (await B.p.evaluate(async () => { const c = await compteTel(), L = (await c.demander('anciennes')).liste, o = await c.lire(L[0].version); return Object.values(o.classeur.onglets.Journal.v).some(l => l[1] === 'Sans session'); })));
  const E = await tel('1', 'alix@exemple.fr'); await E.p.evaluate(() => $('#kvide').click()); await E.p.waitForTimeout(1200); await ajouter(E, 'Perso', 1); await E.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); }); await E.p.waitForTimeout(400); await E.p.click('#cgoogle .fauxG'); await E.p.waitForTimeout(800); await E.p.click('[data-v=compte]'); await E.p.waitForTimeout(800); await E.p.click('[data-v=compte]'); await E.p.waitForTimeout(1500);
  ok('choix_compte', eg(await libs(E), ['D1=1', 'D2=2', 'D3=3', 'D4=4', 'D5=5']), await libs(E));
  // Autre compte : étanche
  const F = await tel('2', 'bo@exemple.fr'); await entrer(F); ok('autre_compte_vide', (await libs(F)).length === 0);
  // Tout effacer : le compte garde le budget ; suppression du compte : le téléphone garde le sien
  await E.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); }); await E.p.waitForTimeout(300); if (SHOTS) await E.p.screenshot({ path: path.join(SHOTS, 'cpt-donnees.png'), fullPage: true });
  await E.p.click('[data-act=tout-effacer]'); await E.p.waitForTimeout(800); await E.p.click('[data-act=tout-effacer]'); await E.p.waitForTimeout(2500); ok('tout_effacer', await E.p.evaluate(() => !$('#lock').hidden && !Object.keys(localStorage).some(k => /\.(cache|compte|key)$/.test(k))), await E.p.evaluate(() => Object.keys(localStorage)));
  await entrer(E); ok('effacer_puis_retrouver', eg(await libs(E), ['D1=1', 'D2=2', 'D3=3', 'D4=4', 'D5=5']));
  await F.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); }); await F.p.waitForTimeout(300); await F.p.click('[data-act=cpt-suppr]'); await F.p.waitForTimeout(800); await F.p.click('[data-act=cpt-suppr]'); await F.p.waitForTimeout(800);
  ok('compte_supprime', S.db.prepare("SELECT count(*) n FROM comptes WHERE email = 'bo@exemple.fr'").get().n === 0 && await F.p.evaluate(() => !compteLie() && S.mode === 'tel'));
  // Connexion finie : l'accueil le dit et propose de se reconnecter
  B.cookie = null; await ajouter(B, 'X', 1); await sync(B); ok('accueil_arret', await B.p.evaluate(() => /Sauvegarde arrêtée/.test($('#view').innerText)), await B.p.evaluate(() => $('#view').innerText.slice(0, 300))); await shot(B, 'cpt-arret');
  // Deux appareils déjà remplis, le compte encore vide : le 1er relié n'arrive pas à envoyer, le 2e envoie → le 1er ne perd rien, il choisit
  const rempli = async (T, L) => { await T.p.evaluate(() => $('#kvide').click()); await T.p.waitForTimeout(1200); for (const l of L) await ajouter(T, l, 1); await T.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); }); await T.p.waitForTimeout(500); };
  const H = await tel('5', 'h@exemple.fr'), I = await tel('5', 'h@exemple.fr'); await rempli(H, ['H1', 'H2']); await rempli(I, ['I1']);
  await H.p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /api\/ecrire/.test(String(u)) && !window.__va ? Promise.reject(new TypeError('x')) : f(u, o); });
  await H.p.click('#cgoogle .fauxG'); await H.p.waitForTimeout(1500); await I.p.click('#cgoogle .fauxG'); await I.p.waitForTimeout(1500); await sync(I); await H.p.evaluate(() => { window.__va = true; }); await sync(H);
  ok('rien_remplace', eg(await libs(H), ['H1=1', 'H2=1']) && await H.p.evaluate(() => /déjà un autre budget/.test($('#view').innerText)), await libs(H));
  await H.p.evaluate(() => { S.form = { mode: 'compte' }; rendreForm(); $('#sheet').classList.add('on'); }); await H.p.click('[data-act=cpt-voir]'); await H.p.waitForSelector('[data-v=tel]'); ok('choix_compare', await H.p.evaluate(() => /Dans le compte : 1 ligne, la dernière/.test($('#sheetIn').innerText) && /Sur ce téléphone : 2 lignes/.test($('#sheetIn').innerText)), await H.p.evaluate(() => $('#sheetIn').innerText)); await shot(H, 'cpt-comparer');
  await H.p.click('[data-v=tel]'); await H.p.waitForTimeout(800); await H.p.click('[data-v=tel]'); await H.p.waitForTimeout(1500); await sync(H); await sync(I); ok('choix_apres', eg(await libs(I), ['H1=1', 'H2=1']), await libs(I));
  // Réglage changé des deux côtés : les éléments s'ajoutent
  const pref = (T, v) => act(T, { action: 'pref-set', cle: 'tirelires', valeur: v }), lirePref = T => T.p.evaluate(async () => (await (await moteurTel()).appel({ action: 'data', key: S.key })).data.prefs.tirelires);
  await pref(H, [{ n: 'T1', o: 1 }, { n: 'T0', o: 1 }]); await sync(H); await sync(I); I.reseau = false; await pref(I, [{ n: 'T1', o: 5 }, { n: 'T2', o: 1 }]); await pref(H, [{ n: 'T1', o: 1 }, { n: 'T0', o: 1 }, { n: 'T3', o: 1 }]); await sync(H); I.reseau = true; await sync(I); await sync(H);
  const tt = JSON.stringify((await lirePref(H) || []).map(x => x.n + x.o).sort()); ok('reglage_fusionne', tt === '["T15","T21","T31"]' && JSON.stringify(await lirePref(I)) === JSON.stringify(await lirePref(H)), tt);
  // E-mail : code
  S.env.MAIL_CLE = 'k'; S.env.MAIL_DE = 'a@b.fr'; const J = await tel('6', 'j@exemple.fr'); await shot(J, 'cpt-email'); await J.p.fill('.cxm', 'J@exemple.fr'); await J.p.click('.cxc'); await J.p.waitForSelector('.cx2:not([hidden])'); await shot(J, 'cpt-code'); await J.p.fill('.cxn', '12'); await J.p.click('.cxv'); await J.p.waitForTimeout(300);
  ok('code_court', /6 chiffres/.test(await J.p.textContent('#kerr0'))); await J.p.fill('.cxn', S.mails.at(-1).text.match(/\d{6}/)[0]); await J.p.click('.cxv'); await J.p.waitForFunction(() => $('#lock').hidden); await J.p.waitForTimeout(500); ok('email_entre', await J.p.evaluate(() => compteLie() && LS.get('compte').email === 'j@exemple.fr'));
  // Passage d'un Google Sheets (vrai Code.js dans un 2e moteur) au compte, puis retour
  const K = await tel('7', 'k@exemple.fr'); await K.p.evaluate(() => $('#kvide').click()); await K.p.waitForTimeout(1200); for (const l of ['K1', 'K2', 'K3']) await ajouter(K, l, 2.35); await act(K, { action: 'pref-set', cle: 'tirelires', valeur: [{ n: 'T', o: 3 }] });
  const fich = await K.p.evaluate(async () => (await (await moteurTel()).appel({ action: 'data', key: S.key })).data), Z = await tel('8', 'z@exemple.fr'); await Z.p.evaluate(() => $('#kvide').click()); await Z.p.waitForTimeout(1200); await Z.p.evaluate(async d => { const m = await moteurTel(); await m.importer(d, 'cle-fichier-123'); }, fich);
  const P = await tel('9', 'p@exemple.fr'); P.fichier = rq => Z.p.evaluate(async r => (await moteurTel()).appel(r), rq);
  await P.p.evaluate(() => { LS.set('api', 'https://script.google.com/macros/s/AKx/exec'); LS.set('key', 'cle-fichier-123'); LS.set('mode', 'fichier'); LS.set('livretsLies', true); }); await P.p.reload(); await P.p.waitForTimeout(2000); const FK = ['K1=2.35', 'K2=2.35', 'K3=2.35']; ok('fichier_ouvert', eg(await ecran(P), FK) && await P.p.evaluate(() => S.mode === 'fichier'), await ecran(P));
  const ouvrirC = async () => { await P.p.evaluate(() => { ouvrirReglages(); }); await P.p.waitForTimeout(300); await P.p.click('#sheetIn [data-act="go:compte"]'); await P.p.waitForSelector('#cgoogle .fauxG'); };
  await ouvrirC(); ok('fichier_explique', await P.p.evaluate(() => /n'est pas modifié/.test($('#sheetIn').innerText) && /Livrets liés/.test($('#sheetIn').innerText))); await shot(P, 'cpt-fichier'); const avantE = P.ecrit || 0;
  await P.p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /api\/ecrire/.test(String(u)) && !window.__va ? Promise.reject(new TypeError('x')) : f(u, o); }); await P.p.click('#cgoogle .fauxG'); await P.p.waitForTimeout(2500);
  ok('bascule_ratee', await P.p.evaluate(() => S.mode === 'fichier' && /Rien n'a changé/.test($('#ferr').textContent) && !LS.get('compte', null)), await P.p.evaluate(() => $('#ferr') && $('#ferr').textContent)); await P.p.evaluate(() => { window.__va = true; }); await P.p.click('#cgoogle .fauxG'); await P.p.waitForTimeout(3000);
  ok('bascule', await P.p.evaluate(() => S.mode === 'tel' && compteLie() && !!S.api && livretsLies()) && eg(await ecran(P), FK) && eg(await libs(P), FK) && (P.ecrit || 0) === avantE, [await P.p.evaluate(() => $('#ferr') && $('#ferr').textContent), await ecran(P), P.ecrit, avantE]); await shot(P, 'cpt-bascule');
  await ajouter(P, 'Apres', 4); await sync(P); const Q = await tel('9', 'p@exemple.fr'); await entrer(Q);
  const liv = () => Q.p.evaluate(() => { ouvrirReglages(); LS.set('regAv', true); rendreReglages(); const b = $('#sheetIn [data-act="livretslies"]'); return [livretsLies(), !!b].join(); }), bas = () => Q.p.evaluate(() => $('#sheetIn [data-act="livretslies"]').click()); const l1 = await liv(); await bas(); const l2 = await liv(); S.env.ACCES_CLAUDE = 'p@exemple.fr'; await Q.p.evaluate(() => fermer()); await Q.p.reload(); await Q.p.waitForTimeout(2000); const l3 = await liv(); await bas(); const l4 = await liv(); ok('livrets_2e_tel', l1 === 'true,true' && l2 === 'false,false' && l3 === 'false,true' && l4 === 'true,true', [l1, l2, l3, l4]); S.env.ACCES_CLAUDE = ''; await Q.p.evaluate(() => fermer());
  ok('bascule_autre_tel', eg(await libs(Q), FK.concat(['Apres=4'])) && JSON.stringify(await lirePref(Q)) === '[{"n":"T","o":3}]', await libs(Q)); await P.p.reload(); await P.p.waitForTimeout(2000); ok('bascule_rechargee', eg(await ecran(P), FK.concat(['Apres=4'])) && await P.p.evaluate(() => S.mode === 'tel'));
  await P.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); }); await P.p.waitForTimeout(300); await shot(P, 'cpt-donnees-sheet'); await P.p.evaluate(() => revenirFichier()); await P.p.waitForTimeout(2500); const fz = await Z.p.evaluate(async () => (await (await moteurTel()).appel({ action: 'data', key: 'cle-fichier-123' })).data.journal.map(l => l.lib + '=' + l.montant).sort());
  ok('retour_fichier', eg(fz, FK.concat(['Apres=4'])) && await P.p.evaluate(() => S.mode === 'fichier' && !LS.get('compte', null)), fz);
  await ouvrirC(); await P.p.click('#cgoogle .fauxG'); await P.p.waitForSelector('[data-v=tel]'); ok('fichier_choix', await P.p.evaluate(() => /GARDER MON GOOGLE SHEETS/.test($('#sheetIn').innerText))); await P.p.click('[data-v=tel]'); await P.p.waitForTimeout(800); await P.p.click('[data-v=tel]'); await P.p.waitForTimeout(3000); ok('rebascule', eg(await libs(P), FK.concat(['Apres=4'])) && await P.p.evaluate(() => compteLie()), await P.p.evaluate(() => $('#ferr') && $('#ferr').textContent));
  // Dépense pas envoyée + connexion à un AUTRE compte : refusé, rien n'est perdu
  Q.cookie = null; await ajouter(Q, 'Pas envoyee', 1); await sync(Q); Q.sub = '2b'; Q.email = 'autre@exemple.fr'; await Q.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); }); await Q.p.waitForSelector('#cgoogle .fauxG'); await Q.p.click('#cgoogle .fauxG'); await Q.p.waitForTimeout(800);
  ok('autre_compte_refuse', await Q.p.evaluate(() => /pas encore envoyées à p@exemple/.test($('#ferr').textContent)) && (await libs(Q)).includes('Pas envoyee=1'), await Q.p.evaluate(() => $('#ferr').textContent)); Q.cookie = null;
  // Partie lire son e-mail : au retour, le champ du code est toujours là, même après un rechargement
  await Q.p.fill('#cgoogle .cxm', 'p@exemple.fr'); await Q.p.click('#cgoogle .cxc'); await Q.p.waitForSelector('#cgoogle .cx2:not([hidden])'); await Q.p.evaluate(() => { document.activeElement.blur(); document.dispatchEvent(new Event('visibilitychange')); }); await Q.p.waitForTimeout(900); ok('code_garde', await Q.p.isVisible('#cgoogle .cxn'));
  await Q.p.reload(); await Q.p.waitForTimeout(1800); await Q.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); }); await Q.p.waitForSelector('#cgoogle .cxn'); ok('code_apres_rechargement', await Q.p.isVisible('#cgoogle .cxn')); await Q.p.fill('#cgoogle .cxn', S.mails.at(-1).text.match(/\d{6}/)[0]); await Q.p.click('#cgoogle .cxv'); await Q.p.waitForTimeout(1500); await sync(Q); ok('envoyee_ensuite', await Q.p.evaluate(async () => compteLie() && !compteArrete() && Object.values((await (await compteTel()).lire()).classeur.onglets.Journal.v).some(l => l[1] === 'Pas envoyee')));
  // Deux retraits identiques ici, un autre ailleurs : tout est gardé
  const esp = (T, r) => act(T, { action: 'pref-set', cle: 'especes', valeur: { base: 0, depuis: '2027-01-01', r } }), R = m => ({ d: '2027-01-02', m }); const Y = await tel('9', 'p@exemple.fr'); await entrer(Y); await sync(Q); await sync(Y); Y.reseau = false; await esp(Y, [R(20), R(20)]); await esp(Q, [R(60)]); await sync(Q); Y.reseau = true; await sync(Y);
  ok('retraits_identiques', (await Y.p.evaluate(async () => (await (await moteurTel()).appel({ action: 'data', key: S.key })).data.prefs.especes.r.map(x => x.m).sort().join())) === '20,20,60');
  // Serveur absent : l'appli d'avant, sans compte
  const env = S.env.DB; delete S.env.DB; const G = await tel('3', 'c@exemple.fr'); ok('sans_serveur', await G.p.evaluate(() => $('#kcompte').hidden && $('#kvide').textContent === 'COMMENCER MON BUDGET')); S.env.DB = env;
  await b.close(); const ko = Object.values(OK).filter(x => !x).length; console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune')); console.log('VERDICT: ' + (ko || errs.length ? 'ÉCHEC' : 'OK')); process.exit(ko || errs.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
