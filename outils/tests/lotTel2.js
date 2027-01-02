// Mode « données sur ce téléphone » dans l'appli (phase 2) :
// A passage (copie vérifiée) ; B saisie au doigt SANS réseau, enregistrée tout de suite ; C réouverture : la saisie est là,
// mode gardé ; D modification et suppression ; E Réglages › Où sont mes données ; F retour au fichier (le fichier, intact, revient) ;
// G passage refusé s'il reste des envois en attente.
// Usage : node outils/tests/lotTel2.js <dossier de l'appli> [dossier captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };

(async () => {
  const b = await chromium.launch();
  const journal = B.journal('2026-10-01', '2026-11-20', k => k.endsWith('3'));
  const { p, errs } = await B.page(b, '2026-11-20T18:30:00', journal, {}, {}, []); await B.fauxGoogle(p);
  let reseau = true, appelsScript = 0;
  let renvoyees = 0;
  let lentData = false, renvoisPendant = 0;
  await p.route('https://script.google.com/**', async r => { appelsScript++; const pd = r.request().postData() || ''; if (/Boulangerie modifi/.test(pd)) renvoyees++; if (/Pendant retour/.test(pd)) renvoisPendant++;
    if (lentData && /"action":"data"/.test(pd)) await new Promise(x => setTimeout(x, 2500)); return reseau ? r.fallback() : r.abort(); });
  const n0 = journal.length;
  // G : envoi en attente → passage refusé, rien ne change
  const g = await p.evaluate(async () => { S.queue.push({ action: 'add', u: 'x', ligne: {} }); S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); await passerTelephone(); const r = { mode: S.mode, err: $('#ferr').textContent }; S.queue = []; sauver(); fermer(); return r; });
  ok('G_refusEnAttente', g.mode === 'fichier' && /en attente/.test(g.err), g);
  // A : passage
  const a = await p.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); const avant = document.querySelector('#sheetIn').innerText; await passerTelephone(); return { mode: S.mode, avant, n: S.journal.length, dep: LS.get('telDepuis', null) }; });
  ok('A_passage', a.mode === 'tel' && a.n === n0 && a.dep && a.dep.rev >= 1 && /PASSER SUR CE TÉLÉPHONE/.test(a.avant), { mode: a.mode, n: a.n, dep: a.dep });
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'tel-toast.png') });
  // B : plus de réseau du tout, saisie au doigt
  reseau = false; const avantScript = appelsScript;
  await p.evaluate(() => { fermer(); ouvrirSaisie(null); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { S.form.montant = '12,50'; S.form.cat = 'Courses'; $('#lib').value = 'Boulangerie test'; S.form.lib = 'Boulangerie test'; });
  await p.evaluate(() => enregistrer()); await p.waitForTimeout(1500);
  const bb = await p.evaluate(() => ({ ligne: S.journal.find(e => /Boulangerie test/.test(e.lib || '')), q: S.queue.length, n: S.journal.length }));
  ok('B_saisieSansReseau', bb.ligne && bb.q === 0 && bb.n === n0 + 1 && appelsScript === avantScript, { b: bb, script: appelsScript - avantScript });
  // C : réouverture de l'appli (toujours sans réseau)
  await p.reload(); await p.waitForTimeout(2500);
  const c = await p.evaluate(async () => { await rafraichir(true); return { mode: S.mode, ligne: S.journal.find(e => /Boulangerie test/.test(e.lib || '')), n: S.journal.length, q: S.queue.length }; });
  ok('C_reouverture', c.mode === 'tel' && c.ligne && c.ligne.row && c.n === n0 + 1 && c.q === 0, c);
  // C2 (9.97) : essai arrêté (TEL_DISPO false) → bandeau en haut de l'accueil, qui ouvre « Où sont mes données »
  const c2 = await p.evaluate(async () => { fermer(); S.tab = 'home'; rendre(); const el = document.querySelector('[data-act="dem-sauv"].alert'); const t = el ? el.innerText : '';
    if (el) el.click(); await new Promise(x => setTimeout(x, 200)); const r = { t, ouvert: S.form && S.form.mode === 'donnees' && document.querySelector('#sheet').classList.contains('on'), dispo: TEL_DISPO }; fermer(); return r; });
  ok('C2_bandeau', c2.dispo || (/n'est plus relié à ton fichier/.test(c2.t) && /REVENIR À MON FICHIER/.test(c2.t) && c2.ouvert), c2);
  if (SHOTS) { await p.evaluate(() => { S.tab = 'home'; rendre(); scrollTo(0, 0); }); await p.screenshot({ path: path.join(SHOTS, 'tel-bandeau.png') }); }
  // D : modification puis suppression
  const d = await p.evaluate(async () => {
    const e = S.journal.find(x => /Boulangerie test/.test(x.lib || '')); ouvrirSaisie(e); S.form.lib = 'Boulangerie modifiée'; S._saveT = 0; enregistrer();
    await new Promise(r => setTimeout(r, 1500)); await rafraichir(true);
    const m = S.journal.find(x => /Boulangerie modifiée/.test(x.lib || ''));
    const v = S.journal.find(x => x.lib === 'Bus'); const nAv = S.journal.length;
    ouvrirSaisie(v); document.querySelector('[data-act="del"]').click(); await new Promise(r => setTimeout(r, 100)); document.querySelector('[data-act="del"]').click();
    await new Promise(r => setTimeout(r, 1500)); await rafraichir(true);
    return { m: !!m, q: S.queue.length, rej: (LS.get('rejets', []) || []).length, nAv, nAp: S.journal.length };
  }).catch(e => ({ err: e.message }));
  ok('D_modifSuppr', d.m && d.q === 0 && d.rej === 0 && d.nAp === d.nAv - 1, d);
  // E : Réglages
  const e = await p.evaluate(async () => { ouvrirReglages(); const r = document.querySelector('#sheetIn').innerText; S.form = { mode: 'donnees' }; rendreForm(); await new Promise(x => setTimeout(x, 300)); return { r, d: document.querySelector('#sheetIn').innerText }; });
  ok('E_reglages', /Où sont mes données/.test(e.r) && /sur ce téléphone/.test(e.r) && !/Lien de mon script/.test(e.r) && /changement/.test(e.d), { r: e.r.slice(-300), d: e.d });
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'tel-donnees.png') });
  // F2 : retour demandé SANS réseau → refusé, on reste sur le téléphone, rien ne change
  reseau = false;
  const f2 = await p.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 100)); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 2500)); return { mode: S.mode, ls: LS.get('mode', ''), err: ($('#ferr') || {}).textContent || '', q: S.queue.length }; });
  ok('F2_retourSansReseau', f2.mode === 'tel' && f2.ls === 'tel' && /Retour pas fait/.test(f2.err) && f2.q === 0, f2);
  // F3 : une dépense saisie PENDANT la lecture du retour → retour annulé, la dépense reste sur le téléphone
  reseau = true; lentData = true;
  const f3 = await p.evaluate(async () => {
    S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 100));
    document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 500));
    fermer(); ouvrirSaisie(null); S.form.montant = '9,90'; S.form.cat = 'Courses'; S.form.lib = 'Pendant retour'; S._saveT = 0; enregistrer();
    await new Promise(x => setTimeout(x, 3500));
    const m = await moteurTel(); const d = (await m.appel({ action: 'data', key: S.key })).data;
    return { mode: S.mode, ls: LS.get('mode', ''), surTel: d.journal.some(l => l.lib === 'Pendant retour'), q: S.queue.length };
  });
  lentData = false;
  ok('F3_saisiePendantRetour', f3.mode === 'tel' && f3.ls === 'tel' && f3.surTel && f3.q === 0, f3);
  // F : retour au fichier (réseau revenu) : on retrouve le fichier tel quel
  const f = await p.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 100)); const arme = document.querySelector('#sheetIn').innerText; document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 2500)); return { arme, mode: S.mode, n: S.journal.length, boul: S.journal.some(x => /Boulangerie/.test(x.lib || '')), toast: document.querySelector('#toastT').textContent }; });
  f.renvoyees = renvoyees; // la dépense saisie sur le téléphone repart vers le fichier (le faux serveur ne la garde pas)
  f.renvoisPendant = renvoisPendant;
  ok('F_retourFichier', f.mode === 'fichier' && /TOUCHE ENCORE/.test(f.arme) && renvoyees === 1 && renvoisPendant === 1 && /2 dépenses saisies sur le téléphone y sont renvoyées/.test(f.toast || '') && /À vérifier dans ton fichier/.test(f.toast || '') && /Bus 2,00/.test(f.toast || ''), f);
  // H : saisie faite PENDANT la copie (fichier lent) → passage annulé, la saisie part bien au fichier
  {
    const { p: q, errs: e2, ctx } = await B.page(b, '2026-11-20T18:30:00', B.journal('2026-10-01', '2026-11-20', k => k.endsWith('3')), {}, {}, []);
    let lent = false; await B.fauxGoogle(q);
    let envoisPendant = 0;
    await q.route('https://script.google.com/**', async r => { const pd = r.request().postData() || '{}', d = JSON.parse(pd); if (/Pendant/.test(pd) && d.action !== 'data') envoisPendant++; if (lent && d.action === 'data') await new Promise(x => setTimeout(x, 2000)); return r.fallback(); });
    lent = true;
    const h = await q.evaluate(async () => {
      S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet();
      const pr = passerTelephone();
      await new Promise(x => setTimeout(x, 300)); fermer(); ouvrirSaisie(null); S.form.montant = '7'; S.form.cat = 'Courses'; S.form.lib = 'Pendant'; enregistrer();
      await pr; await new Promise(x => setTimeout(x, 2500));
      return { mode: S.mode, q: S.queue.length, rejets: (LS.get('rejets', []) || []).length, err: ($('#ferr') || {}).textContent };
    }).catch(err => ({ err: err.message }));
    h.envoisAuFichier = envoisPendant; // le faux serveur ne garde pas les ajouts : on vérifie l'envoi lui-même
    ok('H_saisiePendantCopie', h.mode === 'fichier' && h.q === 0 && h.rejets === 0 && envoisPendant === 1, h);
    errs.push(...e2); await ctx.close();
  }
  // I : deux fenêtres de l'appli ouvertes en mode téléphone : aucune saisie n'efface l'autre
  {
    const { p: pa, errs: e3, ctx } = await B.page(b, '2026-11-20T18:30:00', B.journal('2026-10-01', '2026-11-20', k => k.endsWith('3')), {}, {}, []);
    await B.fauxGoogle(pa); await pa.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); await passerTelephone(); });
    const fs = require('fs'); const servir = pg => pg.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'app.test') return r.fulfill({ status: 200, body: '' });
      const f = path.join(DIR, u.pathname === '/' ? 'index.html' : u.pathname.slice(1)); return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
    const pb = await ctx.newPage(); await servir(pb); pb.on('pageerror', x => e3.push(x.message)); await pb.clock.setFixedTime(new Date('2026-11-20T18:30:00'));
    await pb.goto('http://app.test/index.html'); await pb.waitForTimeout(2500);
    const ajoute = (pg, lib) => pg.evaluate(async lib => { await rafraichir(true); fermer(); ouvrirSaisie(null); S.form.montant = '3'; S.form.cat = 'Courses'; S.form.lib = lib; S._saveT = 0; enregistrer(); await new Promise(x => setTimeout(x, 1500)); }, lib);
    await ajoute(pa, 'FenetreA'); await ajoute(pb, 'FenetreB');
    const pc = await ctx.newPage(); await servir(pc); await pc.clock.setFixedTime(new Date('2026-11-20T18:30:00')); await pc.goto('http://app.test/index.html'); await pc.waitForTimeout(2500);
    const i = await pc.evaluate(async () => { await rafraichir(true); const L = S.journal.filter(x => /^Fenetre/.test(x.lib || '')); return { mode: S.mode, libs: L.map(x => x.lib + '@' + x.row) }; });
    ok('I_deuxFenetres', i.mode === 'tel' && i.libs.length === 2 && new Set(i.libs.map(x => x.split('@')[1])).size === 2, i);
    errs.push(...e3); await ctx.close();
  }
  // J : données du téléphone effacées → retour automatique au fichier, jamais bloqué
  {
    const { p: pj, errs: e4, ctx } = await B.page(b, '2026-11-20T18:30:00', B.journal('2026-10-01', '2026-11-20', k => k.endsWith('3')), {}, {}, []);
    await B.fauxGoogle(pj); await pj.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); await passerTelephone(); });
    await pj.evaluate(() => new Promise(ok => { const q = indexedDB.deleteDatabase('jauge.telephone'); q.onsuccess = q.onerror = q.onblocked = () => ok(); }));
    await pj.reload(); await pj.waitForTimeout(3000);
    const j = await pj.evaluate(async () => { await rafraichir(true); return { mode: S.mode, lock: !document.querySelector('#lock').hidden, n: S.journal.length, toast: document.querySelector('#toastT').textContent }; });
    ok('J_donneesEffacees', j.mode === 'fichier' && !j.lock && j.n > 0 && /effacées/.test(j.toast) && /sauvegarde Drive/.test(j.toast), j);
    errs.push(...e4); await ctx.close();
  }
  // K (9.98, vécu par Théo le 10/12) : appareil resté longtemps sur une vieille copie ; entre-temps le fichier a changé
  // (une ligne renommée, une supprimée, un réglage modifié ailleurs). Au retour : rien d'ancien n'est renvoyé (gardé de côté,
  // « Tout supprimer »), seule la saisie faite sur l'appareil part ; un réglage n'est renvoyé que s'il a changé sur l'appareil.
  for (const sansP0 of [false, true]) {
    const jk = B.journal('2026-10-01', '2026-11-20', k => k.endsWith('3'));
    const { p: pk, errs: e5, ctx } = await B.page(b, '2026-11-20T18:30:00', jk, { objectifs: { v: 'fichier' } }, {}, []);
    await B.fauxGoogle(pk); let ajouts = [], prefSets = [];
    await pk.route('https://script.google.com/**', r => { const d = JSON.parse(r.request().postData() || '{}'); if (d.action === 'add') ajouts.push(JSON.stringify(d)); if (d.action === 'pref-set') prefSets.push(d.cle); return r.fallback(); });
    await pk.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); await passerTelephone(); });
    // sur l'appareil : une saisie du jour + un réglage changé (objectifs) ; dans le fichier : 1 ligne renommée, 1 supprimée, un autre réglage (escalier) changé
    await pk.evaluate(async () => { fermer(); ouvrirSaisie(null); S.form.montant = '4'; S.form.cat = 'Courses'; S.form.lib = 'Saisie appareil'; S._saveT = 0; enregistrer(); await new Promise(x => setTimeout(x, 1500)); setPref('objectifs', { v: 'appareil' }); await new Promise(x => setTimeout(x, 800)); });
    const iBus = jk.findIndex(l => l.lib === 'Bus'); jk[iBus] = Object.assign({}, jk[iBus], { lib: 'Bus renommé' }); const iPain = jk.findIndex(l => l.lib === 'Pain'); jk.splice(iPain, 1);
    if (sansP0) await pk.evaluate(() => { const d = LS.get('telDepuis', null); delete d.p0; LS.set('telDepuis', d); });
    ajouts = []; prefSets = [];
    const k = await pk.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 100)); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 3000));
      const rj = LS.get('rejets', []), toastT = document.querySelector('#toastT').textContent; S.form = { mode: 'file', arm: false }; rendreForm(); ouvrirSheet(); const ecran = document.querySelector('#sheetIn').innerText;
      document.querySelector('[data-act="rejet-tout"]').click(); const arme = document.querySelector('#sheetIn').innerText; document.querySelector('[data-act="rejet-tout"]').click();
      return { mode: S.mode, rj: rj.map(r => r.lib), toast: toastT, ecran: /TOUT SUPPRIMER \(2\)/.test(ecran), arme: /TOUCHE ENCORE : SUPPRIMER LES 2/.test(arme), apres: LS.get('rejets', []).length, dep: LS.get('telDepuis', null) }; });
    k.ajouts = ajouts.map(x => JSON.parse(x).ligne && JSON.parse(x).ligne.lib || x.slice(0, 80)); k.prefSets = prefSets;
    const bon = k.mode === 'fichier' && k.rj.length === 2 && k.rj.includes('Bus') && k.rj.includes('Pain') && ajouts.length === 1 && /Saisie appareil/.test(ajouts[0])
      && /gardées de côté/.test(k.toast) && k.ecran && k.arme && k.apres === 0 && k.dep === null
      && (sansP0 ? prefSets.length === 0 : prefSets.length === 1 && prefSets[0] === 'objectifs');
    ok(sansP0 ? 'K2_vieilleCopieSansP0' : 'K1_vieilleCopie', bon, k);
    errs.push(...e5); await ctx.close();
  }
  // K3 (relecture code-donnees) : sur l'appareil, une dépense oubliée datée d'HIER + le montant d'une ancienne ligne corrigé
  // → les deux repartent au fichier (ce sont de vraies saisies de l'appareil), rien de côté, l'ancienne version « à vérifier ».
  // K4 : passage d'avant la 9.98 (ni j0 ni p0) → règle de secours par la date : la ligne d'hier est gardée de côté, jamais perdue.
  for (const ancien of [false, true]) {
    const jk = B.journal('2026-10-01', '2026-11-20', k => k.endsWith('3'));
    const { p: pk, errs: e6, ctx } = await B.page(b, '2026-11-20T18:30:00', jk, {}, {}, []);
    await B.fauxGoogle(pk); let ajouts = [];
    await pk.route('https://script.google.com/**', r => { const d = JSON.parse(r.request().postData() || '{}'); if (d.action === 'add') ajouts.push(JSON.stringify(d)); return r.fallback(); });
    await pk.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); await passerTelephone(); });
    await pk.evaluate(async () => { fermer(); ouvrirSaisie(null); S.form.montant = '6'; S.form.cat = 'Courses'; S.form.lib = 'Oubli hier'; S.form.date = '2026-11-19'; S._saveT = 0; enregistrer(); await new Promise(x => setTimeout(x, 1500));
      const v = S.journal.find(x => x.lib === 'Pain' && x.mois === 'Novembre 2026'); ouvrirSaisie(v); S.form.montant = '1,50'; S._saveT = 0; enregistrer(); await new Promise(x => setTimeout(x, 1500)); });
    if (ancien) await pk.evaluate(() => { const d = LS.get('telDepuis', null); delete d.j0; delete d.p0; LS.set('telDepuis', d); });
    ajouts = [];
    const k = await pk.evaluate(async () => { S.form = { mode: 'donnees' }; rendreForm(); ouvrirSheet(); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 100)); document.querySelector('[data-act="donnees-fichier"]').click(); await new Promise(x => setTimeout(x, 3000));
      return { mode: S.mode, rj: LS.get('rejets', []).map(r => r.lib + ' ' + r.montant), toast: document.querySelector('#toastT').textContent }; });
    k.ajouts = ajouts.map(x => { const d = JSON.parse(x); return d.ligne ? d.ligne.lib + ' ' + d.ligne.montant : x.slice(0, 60); });
    const bon = ancien
      ? k.mode === 'fichier' && k.rj.some(x => /^Oubli hier/.test(x)) && k.rj.some(x => /^Pain 1\.5/.test(x)) && ajouts.length === 0
      : k.mode === 'fichier' && k.rj.length === 0 && ajouts.length === 2 && k.ajouts.some(x => /^Oubli hier/.test(x)) && k.ajouts.some(x => /^Pain 1\.5/.test(x)) && /À vérifier/.test(k.toast) && /Pain 1,00/.test(k.toast);
    ok(ancien ? 'K4_passageAncien' : 'K3_saisiesAppareil', bon, k);
    errs.push(...e6); await ctx.close();
  }
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
