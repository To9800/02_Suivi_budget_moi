// (9.187) Serveur des comptes seul : connexion, faux jetons, cloisonnement entre comptes, versions, copies, suppression.
const { serveur } = require('./serveur.js'), C = require('crypto'); const OK = {}; const ok = (k, v, i) => { OK[k] = !!v; if (!v) console.log('ÉCHEC', k, JSON.stringify(i)); };
(async () => {
  const S = await serveur(require('path').resolve(process.argv[2] || '.')), A = S.appeler; let r;
  r = await A('etat'); ok('etat_sans_session', r.d.ouvert && r.d.compte === null, r);
  for (const n of ['lire', 'ecrire', 'anciennes', 'supprimer', 'deconnexion']) { r = await A(n, {}); ok('refus_sans_session_' + n, r.s === 401, r); }
  const autre = C.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey, s = Math.floor(Date.now() / 1000);
  const faux = { signature: { cle: autre }, destinataire: { corps: { aud: 'x' } }, emetteur: { corps: { iss: 'https://evil.test' } }, perime: { corps: { exp: s - 5 } }, email: { corps: { email_verified: false } }, sans_exp: { corps: { exp: null } }, algo: { tete: { alg: 'none' } }, cle: { tete: { kid: 'zz' } } };
  for (const k in faux) { r = await A('connexion', { jeton: S.jeton('1', 'a@x.fr', faux[k]) }); ok('faux_' + k, r.s === 401 && !r.cookie, r); }
  for (const j of [null, '', 'a.b.c', 5, {}]) { r = await A('connexion', { jeton: j }); ok('faux_forme_' + JSON.stringify(j), r.s === 401, r); }
  ok('origine', (await A('etat', {}, null, { Origin: 'https://evil.test' })).s === 403); ok('type', (await A('etat', {}, null, { 'Content-Type': 'text/plain' })).s === 403);
  ok('illisible', (await A('etat', '{')).s === 400 && (await A('etat', 'null')).s === 400);
  for (const n of ['constructor', 'toString', '__proto__', 'rien']) { r = await A(n); ok('inconnu_' + n, r.s === 404, r); }
  const a = await A('connexion', { jeton: S.jeton('1', 'a@x.fr') }), b = await A('connexion', { jeton: S.jeton('2', 'b@x.fr') });
  ok('connexion', a.d.ok && a.d.version === 0 && /HttpOnly; Secure; SameSite=Strict/.test(a.sc), a); const ca = a.cookie, cb = b.cookie;
  ok('jeton_pas_en_clair', !S.db.prepare('SELECT jeton FROM sessions').all().some(x => ca.includes(x.jeton)));
  r = await A('ecrire', { base: 0, contenu: 'pA1' }, ca); ok('ecrire1', r.d.version === 1, r);
  r = await A('ecrire', { base: 0, contenu: 'pX' }, ca); ok('double_creation', r.s === 409 && r.d.version === 1, r);
  r = await A('ecrire', { base: 1, contenu: 'pA2' }, ca); ok('ecrire2', r.d.version === 2, r);
  r = await A('ecrire', { base: 1, contenu: 'pVieux' }, ca); ok('vieille_version', r.s === 409 && r.d.version === 2, r);
  ok('contenu', (await A('lire', {}, ca)).d.contenu === 'pA2');
  ok('cloison', (await A('lire', {}, cb)).s === 404 && (await A('etat', {}, cb)).d.version === 0);
  for (const q of [{ base: 2 }, { base: '2', contenu: 'z' }, { base: -1, contenu: 'pa' }, { base: 1.5, contenu: 'pa' }]) ok('invalide_' + JSON.stringify(q), (await A('ecrire', q, ca)).s === 400);
  ok('trop_gros', (await A('ecrire', { base: 2, contenu: 'p' + 'a'.repeat(1600000) }, ca)).s === 413);
  ok('meme_jour_sans_copie', (await A('anciennes', {}, ca)).d.liste.length === 0);
  r = await A('ecrire', { base: 2, contenu: 'pA3', remplace: true }, ca); ok('remplace_garde', r.d.version === 3 && (await A('lire', { version: 2 }, ca)).d.contenu === 'pA2', r);
  ok('copie_cloison', (await A('lire', { version: 2 }, cb)).s === 404);
  let v = 3; for (let i = 0; i < 20; i++) { S.db.exec('UPDATE budgets SET le = le - 86400000; UPDATE anciennes SET le = le - 86400000'); r = await A('ecrire', { base: v, contenu: 'pJ' + i }, ca); v = r.d.version; }
  const L = (await A('anciennes', {}, ca)).d.liste; ok('quatorze_copies', L.length === 14 && L[0].version === v - 1, L);
  const c2 = (await A('connexion', { jeton: S.jeton('1', 'nouveau@x.fr') })); ok('meme_compte', c2.d.compte.uid === a.d.compte.uid && c2.d.compte.email === 'a@x.fr' && c2.d.version === v, c2);
  // E-mail : code, essais, limites ; regroupement des moyens de connexion
  ok('email_ferme', (await A('code', { email: 'e@x.fr' })).s === 404 && (await A('etat')).d.modes.email === false); S.env.MAIL_CLE = 'k'; S.env.MAIL_DE = 'Appli <a@b.fr>'; let tk = null; const IP = n => ({ 'CF-Connecting-IP': '1.1.1.' + n });
  const sansAdresse = () => !S.db.prepare('SELECT cle FROM limites').all().some(x => /@/.test(x.cle));
  const code = () => /\d{6}/.exec(S.mails.at(-1).subject)[0], recul = () => S.db.prepare("UPDATE limites SET fin = 1 WHERE cle LIKE 'min:%'").run();
  for (const m of ['', 'x', 'a@b', 'a b@c.fr', 'a@b.fr\nBcc: z@z.fr', 'a@b.fr,c@d.fr', null, {}]) ok('email_faux_' + JSON.stringify(m), (await A('code', { email: m })).s === 400); ok('rien_envoye', S.mails.length === 0);
  r = await A('code', { email: ' E@X.fr ' }, null, IP(1)); tk = r.d.ticket; ok('code_envoye', r.d.ok && Object.keys(r.d).join() === 'ok,ticket' && S.mails[0].to[0] === 'e@x.fr', r); ok('code_45s', (await A('code', { email: 'e@x.fr' }, null, IP(1))).s === 429);
  const bon = code(), mauvais = bon === '000000' ? '000001' : '000000'; for (let i = 0; i < 4; i++) ok('mauvais' + i, (await A('valider', { ticket: tk, code: mauvais })).s === 401);
  r = await A('valider', { ticket: tk, code: bon }); ok('bon_code', r.d.ok && r.cookie, r); const ue = r.d.compte.uid; ok('code_une_fois', (await A('valider', { ticket: tk, code: bon })).s === 401);
  recul(); tk = (await A('code', { email: 'e@x.fr' }, null, IP(1))).d.ticket; for (let i = 0; i < 5; i++) await A('valider', { ticket: tk, code: code() === '000000' ? '000001' : '000000' }); ok('5_essais', (await A('valider', { ticket: tk, code: code() })).s === 401);
  recul(); tk = (await A('code', { email: 'e@x.fr' }, null, IP(1))).d.ticket; S.db.prepare('UPDATE codes SET expire = 1').run(); ok('code_perime', (await A('valider', { ticket: tk, code: code() })).s === 401);
  for (let i = 0; i < 4; i++) { recul(); r = await A('code', { email: 'e@x.fr' }, null, IP(1)); } ok('5_par_heure', r.s === 429, r);
  for (let i = 0; i < 16; i++) r = await A('code', { email: 'z' + i + '@x.fr' }, null, IP(99)); ok('limite_ip', r.s === 429);
  // Un tiers ne peut ni user le code de quelqu'un, ni bloquer tout le monde
  for (let i = 0; i < 30; i++) await A('valider', { email: 'e@x.fr', code: '123456' }, null, IP(60)); tk = (await A('code', { email: 'e@x.fr' }, null, IP(61))).d.ticket; r = await A('valider', { ticket: tk, code: code() }, null, IP(61)); ok('tiers_verrouille_pas', r.d.ok && r.d.compte.uid === ue, r);
  for (let i = 0; i < 100; i++) await A('code', { email: 'n' + i + '@x.fr' }, null, IP(70)); ok('tiers_bloque_pas', (await A('code', { email: 'autre@x.fr' }, null, IP(71))).d.ok);
  for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) await A('code', { email: 'm' + j + i + '@x.fr' }, null, IP(100 + j)); ok('comptes_prioritaires', (await A('code', { email: 'autre2@x.fr' }, null, IP(72))).s === 429 && (await A('code', { email: 'e@x.fr' }, null, IP(73))).d.ok); S.db.prepare('DELETE FROM limites').run();
  r = await A('connexion', { jeton: S.jeton('77', 'e@x.fr') }); ok('google_boite_externe', r.s === 409 && r.d.error === 'EMAIL_CONNU', r);
  r = await A('connexion', { jeton: S.jeton('78', 'e@x.fr', { corps: { hd: 'x.fr' } }) }); ok('google_meme_compte', r.d.compte && r.d.compte.uid === ue, r);
  await A('connexion', { jeton: S.jeton('79', 'g@gmail.com') }); tk = (await A('code', { email: 'g@gmail.com' }, null, IP(50))).d.ticket; r = await A('valider', { ticket: tk, code: code() }); ok('email_meme_compte', r.d.ok && S.db.prepare("SELECT count(*) n FROM comptes WHERE email = 'g@gmail.com'").get().n === 1, r);
  const ap = { corps: { iss: 'https://appleid.apple.com', aud: 'fr.test', email_verified: 'true' } }; ok('apple_ferme', (await A('connexion', { qui: 'apple', jeton: S.jeton('a1', 'p@privaterelay.appleid.com', ap) })).s === 401); S.env.APPLE_ID = 'fr.test';
  r = await A('connexion', { qui: 'apple', jeton: S.jeton('a1', 'p@privaterelay.appleid.com', ap) }); ok('apple', r.d.ok, r); ok('apple_boite_externe', (await A('connexion', { qui: 'apple', jeton: S.jeton('a2', 'e@x.fr', ap) })).s === 409);
  tk = (await A('code', { email: 'G+a@googlemail.com' }, null, IP(51))).d.ticket; r = await A('valider', { ticket: tk, code: code() }); ok('gmail_points', r.d.compte.email === 'g@gmail.com', r); ok('apple_pas_google', (await A('connexion', { qui: 'apple', jeton: S.jeton('a1', 'p@x.fr') })).s === 401 && (await A('connexion', { jeton: S.jeton('a1', 'p@x.fr', ap) })).s === 401);
  // Livrets liés : le Portefeuille, même compte Google, ne lit que l'épargne
  const cla = { props: { APP_KEY: 'SECRET' }, onglets: { 'Paramètres': { v: { 10: ['Courses', 'Vie', 'Dépense', 300], 11: ['Épargne', 'Épargne', 'Épargne', ''], 12: ["Retraits d'épargne", 'Épargne', 'Retrait', ''] } },
    Journal: { v: { 4: ['Mois'], 5: ['Janvier 2027', 'Pain', 'Courses', 2.5, '', '', '', '', '', '', '', '', { $d: '2027-01-02T00:00:00' }], 7: ['Janvier 2027', 'Livret A', 'Épargne', 200, '', '', '', '', '', '', '', '', { $d: '2027-01-02T00:00:00' }], 8: ['Janvier 2027', 'LEP', "Retraits d'épargne", 50] } },
    'Échéancier': { v: { 5: ['Loyer', 'Courses', 500, 'Mensuel', 5, 1, 12, '', '', ''], 6: ['LDDS', 'Épargne', 100, 'Mensuel', 3, 1, 12, 2026, '', true] } } } };
  const cl = (await A('connexion', { jeton: S.jeton('L1', 'liv@gmail.com') })).cookie; r = await A('ecrire', { base: 0, contenu: 'g' + require('zlib').gzipSync(JSON.stringify({ classeur: cla })).toString('base64') }, cl); ok('liv_ecrit', r.d.ok, r);
  const jl = (sub, aud) => S.jeton(sub, 'liv@gmail.com', { corps: { aud } }), Lv = j => A('livrets', { jeton: j }, null, { Origin: '' });
  ok('liv_ferme', (await Lv(jl('L1', 'script-1'))).s === 401); S.env.APPS_LIEES = 'script-0, script-1'; r = await Lv(jl('L1', 'script-1'));
  ok('liv_lu', r.d.ok && r.d.lignes === 3 && r.d.journal.length === 2 && r.d.journal[0].ligne === 7 && r.d.journal[0].saisi === '2027-01-02' && r.d.journal[1].type === 'Retrait' && r.d.echeancier.length === 1 && r.d.echeancier[0].pause === true && r.d.echeancier[0].ligne === 6, r); ok('liv_rien_dautre', !/Pain|Courses|Loyer|SECRET/.test(JSON.stringify(r.d)) && !r.cookie);
  // Jamais de liste incomplète (le Portefeuille retire ce qu'il ne voit plus) : lignes toutes comptées, montants en texte, classeur abîmé
  let vl = 1; const poser = async f => { const c = JSON.parse(JSON.stringify(cla)); f(c); const w = await A('ecrire', { base: vl, contenu: typeof c.brut === 'string' ? c.brut : 'g' + require('zlib').gzipSync(JSON.stringify({ classeur: c })).toString('base64') }, cl); vl = w.d.version; return Lv(jl('L1', 'script-1')); };
  r = await poser(c => { const v = c.onglets.Journal.v; v[9] = ['Janvier 2027', '', 'Courses', 3]; v[10] = ['', '', '', '']; v[3000] = ['Novembre 2026', 'LDDS', 'epargne ', '1 234,50 €', '', '', '', '', '', '', '', '', { $d: '2026-11-26T23:59:59' }]; });
  ok('liv_complet', r.d.ok && r.d.lignes === 5 && r.d.journal.map(l => l.ligne).join() === '7,8,3000' && r.d.journal[2].montant === 1234.5 && r.d.journal[2].saisi === '2026-11-26', r);
  for (const [k, f] of Object.entries({ journal: c => { delete c.onglets.Journal; }, echeancier: c => { delete c.onglets['Échéancier']; }, parametres: c => { c.onglets['Paramètres'] = {}; }, categories: c => { delete c.onglets['Paramètres'].v[11]; delete c.onglets['Paramètres'].v[12]; }, montant: c => { c.onglets.Journal.v[7][3] = 'abc'; }, montant_ech: c => { c.onglets['Échéancier'].v[6][2] = 'x'; }, abime: c => { c.brut = 'gAAAA'; }, vide: c => { c.brut = 'p{}'; } })) { r = await poser(f); ok('liv_erreur_' + k, r.s === 500 && r.d.ok === false && r.d.message && !r.d.journal, r); }
  { const db = S.env.DB; S.env.DB = null; r = await Lv(jl('L1', 'script-1')); S.env.DB = db; ok('liv_sans_base', r.s === 503 && r.d.ok === false && r.d.message && !r.d.journal, r); }
  r = await poser(() => {}); ok('liv_revenu', r.d.ok && r.d.journal.length === 2, r);
  ok('liv_refus', (await Lv(jl('L1', 'autre'))).s === 401 && (await Lv(jl('L2', 'script-1'))).s === 404 && (await Lv('x')).s === 401); ok('liv_pas_session', (await A('connexion', { jeton: jl('L1', 'script-1') })).s === 401);
  await A('deconnexion', {}, ca); ok('deconnexion', (await A('lire', {}, ca)).s === 401 && (await A('lire', {}, c2.cookie)).d.ok);
  ok('limites_sans_adresse', sansAdresse() && S.db.prepare('SELECT count(*) n FROM limites').get().n > 0);
  await A('ecrire', { base: 0, contenu: 'pB' }, cb); r = await A('supprimer', {}, c2.cookie);
  ok('supprimer', r.d.ok && ['comptes', 'budgets', 'sessions', 'identites', 'anciennes'].every(t => S.db.prepare(`SELECT count(*) n FROM ${t} WHERE uid = ?`).get(a.d.compte.uid).n === 0) && (await A('lire', {}, cb)).d.contenu === 'pB', r);
  S.db.prepare('UPDATE sessions SET expire = 1').run(); ok('session_finie', (await A('lire', {}, cb)).s === 401);
  S.db.prepare('UPDATE comptes SET vu = 1').run(); await A('connexion', { jeton: S.jeton('9', 'c@x.fr') }); ok('inactif_3_ans', S.db.prepare('SELECT count(*) n FROM comptes').get().n === 1 && S.db.prepare('SELECT count(*) n FROM budgets').get().n === 0);
  const sans = await S.onRequest({ request: new Request('http://app.test/api/etat', { method: 'POST', headers: { Origin: 'http://app.test', 'Content-Type': 'application/json' }, body: '{}' }), env: {}, params: { route: ['etat'] } }); ok('ferme_sans_base', (await sans.json()).ouvert === false);
  const ko = Object.values(OK).filter(x => !x).length; console.log(Object.keys(OK).length + ' contrôles'); console.log('ERREURS JS: aucune'); console.log('VERDICT: ' + (ko ? 'ÉCHEC' : 'OK')); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
