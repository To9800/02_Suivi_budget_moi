// (9.194) Abonnement par Stripe en essai : l'appli commune avec le faux Stripe de stripe.js. Paiement, double page, résiliation, rétractation, suppression du compte, pannes, clé réelle refusée.
// D'après lotCompte : l'appli commune avec le VRAI code du serveur (serveur.js). Deux téléphones, coupures, conflits, sortie, effacement.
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
      if (/stripe\.com$/.test(u.host)) { T.stripe = u.href; return r.fulfill({ contentType: 'text/html', body: '<h1>Page Stripe</h1>' }); }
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

  const X = S.stripe, abo = (T, q) => S.appeler('abo', q || {}, T.cookie), fen = async T => { await T.p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'compte' }; rendreForm(); }); await T.p.waitForTimeout(400); }, txt = T => T.p.evaluate(() => $('#sheetIn').innerText);
  const revenir = async (T, r) => { await T.p.goto('http://app.test/index.html?paiement=' + r); await T.p.waitForFunction(() => S.form && S.form.mode === 'abo' && S.form.d, null, { timeout: 9000 }); await T.p.waitForTimeout(400); };
  // Fermé par défaut, fermé aux autres, clé réelle refusée
  const A = await tel('1', 'alix@exemple.fr'); await entrer(A); await ajouter(A, 'Pain', 2); await sync(A);
  await fen(A); ok('ferme_sans_reglage', !/ABONNEMENT/.test(await txt(A)) && (await abo(A)).s === 404);
  S.env.PAIEMENT_ESSAI = 'alix@exemple.fr'; S.env.STRIPE_CLE = 'sk_live_abc'; ok('cle_reelle_refusee', (await abo(A)).s === 404 && !(await S.appeler('etat', {}, A.cookie)).d.paiement && !X.appels.length);
  S.env.STRIPE_CLE = 'sk_test_abc'; const Z = await tel('2', 'zoe@exemple.fr'); await entrer(Z); ok('ferme_aux_autres', (await abo(Z)).s === 404 && !(await S.appeler('etat', {}, Z.cookie)).d.paiement);
  S.env.PAIEMENT_ESSAI = '*'; ok('jamais_tout_le_monde', (await abo(A)).s === 404); S.env.PAIEMENT_ESSAI = 'alix@exemple.fr';
  ok('sans_session', (await S.appeler('abo', { faire: 'payer', formule: 'an', conditions: true })).s === 401);
  // Écran et paiement
  await A.p.reload(); await A.p.waitForTimeout(1200); await fen(A); await A.p.click('[data-act="go:abo"]'); await A.p.waitForFunction(() => S.form.d); await A.p.waitForTimeout(300); let t = await txt(A); await shot(A, 'abo-choix');
  ok('choix', /19,99 €/.test(t) && /1,67 € par mois/.test(t) && /44 % de moins/.test(t) && /Renouvelé automatiquement chaque année/.test(t) && /14 jours pour changer d'avis/.test(t), t); ok('case_pas_cochee', await A.p.evaluate(() => !$('[data-act="abo-c"]').checked && $('[data-act="abo-payer"]').disabled));
  await A.p.click('[data-act="abo-f"][data-v="mois"]'); ok('formule_mois', /2,99 €/.test(await txt(A))); await A.p.click('[data-act="abo-f"][data-v="an"]');
  ok('conditions_exigees', (await abo(A, { faire: 'payer', formule: 'an' })).d.error === 'CONDITIONS' && (await abo(A, { faire: 'payer', formule: 'x', conditions: true })).d.error === 'FORMULE');
  await A.p.click('[data-act="abo-c"]'); await A.p.waitForTimeout(150); ok('case_cochee', await A.p.evaluate(() => $('[data-act="abo-c"]').checked)); await A.p.click('[data-act="abo-payer"]'); await A.p.waitForTimeout(900);
  const pages = () => Object.values(X.pages), P1 = pages()[0]; ok('page_stripe', A.stripe === P1.url && P1.line_items[0].quantity === '1' && X.prix[P1.line_items[0].price].unit_amount === 1999 && P1.submit_type === 'pay' && P1.locale === 'fr' && /chaque année/.test(P1.custom_text.submit.message), P1);
  await revenir(A, 'annule'); ok('abandon', /rien n'a été débité/.test(await txt(A)));
  const r2 = await abo(A, { faire: 'payer', formule: 'mois', conditions: true }), r3 = await abo(A, { faire: 'payer', formule: 'an', conditions: true }); ok('une_seule_page_ouverte', r2.d.ok && r3.d.ok && pages().filter(p => p.status === 'open').length === 1 && Object.keys(X.clients).length === 1 && Object.keys(X.prix).length === 2);
  X.payer(pages().find(p => p.status === 'open').id); await revenir(A, 'ok'); t = await txt(A); await shot(A, 'abo-actif'); ok('abonne', /Merci/.test(t) && /Prochain paiement/.test(t) && /RÉSILIER MON CONTRAT/.test(t) && /ME RÉTRACTER ICI/.test(t), t); ok('adresse_nettoyee', !/paiement/.test(A.p.url()));
  ok('pas_deux_abonnements', (await abo(A, { faire: 'payer', formule: 'an', conditions: true })).d.error === 'DEJA'); ok('budget_intact', JSON.stringify(await libs(A)) === '["Pain=2"]');
  S.db.prepare('UPDATE comptes SET vu = 1').run(); await ajouter(Z, 'Thé', 1); await entrer(await tel('3', 'nina@exemple.fr')); ok('menage_epargne_abonne', !!S.db.prepare("SELECT 1 x FROM comptes WHERE email = 'alix@exemple.fr'").get() && !S.db.prepare("SELECT 1 x FROM comptes WHERE email = 'zoe@exemple.fr'").get());
  // Gérer, résilier
  await A.p.click('[data-act="abo-resilier"]'); await A.p.waitForTimeout(700); const pl = Object.values(X.portails)[0], a1 = Object.values(X.abos)[0]; ok('resilier', A.stripe === pl.url && pl.flow_data.type === 'subscription_cancel' && pl.flow_data.subscription_cancel.subscription === a1.id && Object.values(X.confs)[0].features.subscription_cancel.mode === 'at_period_end', pl);
  a1.cancel_at_period_end = true; await revenir(A, 'retour'); t = await txt(A); await shot(A, 'abo-resilie'); ok('resilie', /Résilié/.test(t) && /Plus aucun paiement ensuite/.test(t) && !/RÉSILIER MON/.test(t), t); ok('resilier_deux_fois', (await abo(A, { faire: 'resilier' })).d.error === 'VIDE');
  await abo(A, { faire: 'gerer' }); ok('une_seule_config', Object.keys(X.confs).length === 1); a1.cancel_at_period_end = false; a1.cancel_at = a1.items.data[0].current_period_end; ok('resilie_autre_forme', !!(await abo(A)).d.abonnement.arret); a1.cancel_at = null;
  // Rétractation : panne après le remboursement, puis nouvel essai, un seul remboursement
  X.panne = /DELETE/; const rp = await abo(A, { faire: 'retracter' }); X.panne = null; ok('retractation_panne', rp.s === 502 && Object.keys(X.remb).length === 1 && a1.status === 'active');
  await revenir(A, 'retour'); await A.p.click('[data-act="abo-retracter"]'); await A.p.waitForTimeout(200); ok('confirmation', /CONFIRMER LA RÉTRACTATION/.test(await txt(A)) && a1.status === 'active'); await A.p.waitForTimeout(750); await A.p.click('[data-act="abo-retracter"]'); await A.p.waitForTimeout(900); t = await txt(A); await shot(A, 'abo-retracte');
  ok('retracte', a1.status === 'canceled' && Object.keys(X.remb).length === 1 && Object.values(X.remb)[0].amount === 1999 && /Rétractation enregistrée/.test(t) && /19,99 € te seront rendus/.test(t), t);
  // Nouvel abonnement, 14 jours passés, tarif changé, paiement en échec
  const r4 = await abo(A, { faire: 'payer', formule: 'mois', conditions: true }); const a2 = X.payer(pages().find(p => p.status === 'open').id); a2.start_date -= 30 * 86400; ok('trop_tard', (await abo(A, { faire: 'retracter' })).d.error === 'TARD' && a2.status === 'active' && !(await abo(A)).d.abonnement.retractable);
  a2.status = 'past_due'; await revenir(A, 'retour'); ok('paiement_rate', /paiement n'est pas passé/.test(await txt(A)) && /CHANGER MA CARTE/.test(await txt(A)) && !/Merci/.test(await txt(A))); S.env.TARIFS = '399,2999'; ok('ancien_prix_garde', (await abo(A)).d.abonnement.prix === 299 && (await abo(A)).d.tarifs.an === 2999);
  // Supprimer le compte arrête l'abonnement ; si Stripe ne répond pas, rien n'est supprimé
  X.panne = /DELETE/; const s1 = await S.appeler('supprimer', {}, A.cookie); X.panne = null; ok('suppression_bloquee', s1.s === 502 && a2.status === 'past_due' && !!S.db.prepare("SELECT 1 x FROM comptes WHERE email = 'alix@exemple.fr'").get());
  const s2 = await S.appeler('supprimer', {}, A.cookie); ok('suppression_arrete', s2.d.ok && a2.status === 'canceled' && !S.db.prepare('SELECT COUNT(*) n FROM clients').get().n);
  // Client effacé chez Stripe (remise à zéro de l'essai) : on repart proprement ; réponse réelle refusée
  const A2 = await tel('1', 'alix@exemple.fr'); await entrer(A2); await abo(A2, { faire: 'payer', formule: 'an', conditions: true }); X.clients = {}; const r5 = await abo(A2, { faire: 'payer', formule: 'an', conditions: true }); ok('client_efface', r5.d.ok && Object.keys(X.clients).length === 1, r5.d); ok('nouveau_tarif', X.prix[pages().pop().line_items[0].price].unit_amount === 2999);
  // En anglais : aucun texte français sur les deux écrans
  X.payer(pages().filter(p => p.status === 'open').pop().id); await A2.p.evaluate(() => LS.set('langue', 'en')); await revenir(A2, 'retour'); await A2.p.waitForTimeout(900); const e1 = await txt(A2); await shot(A2, 'abo-en1');
  for (const s of Object.values(X.abos)) s.status = 'canceled'; await revenir(A2, 'annule'); await A2.p.waitForTimeout(900); const e2t = await txt(A2); await shot(A2, 'abo-en2'); ok('anglais', !/[éèàêç]| le | de | ta | ton | par /i.test(e1 + e2t), e1 + '\n----\n' + e2t);
  // Retiré de la liste d'essai : une personne déjà cliente peut encore voir et résilier, plus payer ; clé enlevée : la suppression du compte est refusée plutôt que de laisser courir l'abonnement
  S.env.PAIEMENT_ESSAI = ''; ok('cliente_garde_acces', (await abo(A2)).d.ok && (await abo(A2, { faire: 'payer', formule: 'an', conditions: true })).s === 404); S.env.PAIEMENT_ESSAI = 'alix@exemple.fr';
  const cle = S.env.STRIPE_CLE; S.env.STRIPE_CLE = ''; ok('sans_cle_pas_de_suppression', (await S.appeler('supprimer', {}, A2.cookie)).s === 502); S.env.STRIPE_CLE = cle;
  { const { finRetractation: F } = await import(require('url').pathToFileURL(path.join(S.tmp, '_paiement.js')).href), D = x => F(Date.parse(x) / 1000);
    const v = ['2027-01-02T10:00:00Z', '2027-01-04T23:30:00Z', '2027-04-22T08:00:00Z', '2027-12-11T08:00:00Z', '2050-04-02T08:00:00Z', '2027-03-15T08:00:00Z'].map(D); ok('fin_retractation', v.join() === '2027-01-18,2027-01-19,2027-05-07,2027-12-27,2050-04-18,2027-03-30', v); }
  // Deux téléphones paient en même temps (compte neuf) : un seul client, une seule page ouverte
  { const N = await tel('7', 'duo@exemple.fr'); await entrer(N); S.env.PAIEMENT_ESSAI += ', duo@exemple.fr'; const f0 = X.fetch, nc = Object.keys(X.clients).length; X.fetch = async (u, o) => { await new Promise(r => setTimeout(r, 15)); const r = await f0(u, o); await new Promise(r => setTimeout(r, 15)); return r; };
    const L = await Promise.all(['an', 'mois', 'an'].map(formule => abo(N, { faire: 'payer', formule, conditions: true }))); X.fetch = f0; const ou = pages().filter(p => p.status === 'open' && X.clients[p.customer] && X.clients[p.customer].email === 'duo@exemple.fr');
    ok('deux_telephones', Object.keys(X.clients).length === nc + 1 && ou.length === 1 && L.every(x => x.d.ok) && L.some(x => x.d.lien === ou[0].url), [Object.keys(X.clients).length - nc, ou.length, L.map(x => x.d)]);
    await N.p.goto('http://app.test/index.html?paiement=retour'); await N.p.waitForFunction(() => S.data && $('#lock').hidden); await N.p.evaluate(() => { ouvrirSaisie(null); S.form.montant = '12'; }); await N.p.waitForTimeout(1500); ok('saisie_pas_remplacee', await N.p.evaluate(() => S.form && S.form.mode === 'add' && S.form.montant === '12')); }
  X.reel = true; ok('reponse_reelle_refusee', (await abo(A2)).s === 502); X.reel = false;
  await b.close(); console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune')); process.exit(Object.values(OK).every(Boolean) ? 0 : 1);
})().catch(e => { console.log('VERDICT: ÉCHEC ' + e.stack); process.exit(1); });
