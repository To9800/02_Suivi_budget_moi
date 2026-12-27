// (9.183) Revenu reçu en espèces : la banque ne bouge pas, les espèces montent ; modification, annulation, ancien contrôle, épargne jamais en espèces.
// Usage : node outils/tests/lotEspRevenu.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
B.CATS.push(...['Autres revenus', 'Revente jeux de société'].map((nom, i) => ({ ligne: 90 + i, nom, groupe: 'Revenus', type: 'Revenu', budget: null, suivi: '' })));
(async () => {
  const b = await chromium.launch();
  await Promise.all([[360, 'light'], [412, 'dark']].map(async ([W, theme]) => {
    const J = B.journal('2026-11-01', '2026-12-20', () => false, []), envois = [];
    const { p, errs } = await B.page(b, '2026-12-27T17:39:00', J, {}, {}, []);
    await p.route('https://script.google.com/**', async r => { const q = JSON.parse(r.request().postData()); // le faux fichier garde vraiment les lignes
      if (q.action !== 'add' && q.action !== 'update') return r.fallback();
      const row = q.action === 'add' ? Math.max(...J.map(l => l.row)) + 1 : q.row, l = Object.assign({ row }, q.ligne); envois.push(q.action + ':' + l.especes);
      const i = J.findIndex(z => z.row === row); if (i >= 0) J[i] = l; else J.push(l);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, row }) }); });
    await p.setViewportSize({ width: W, height: 800 }); await p.emulateMedia({ colorScheme: theme });
    await p.evaluate(() => { LS.set('tutoVu', true); S.data.soldes = Object.assign({ 2026: 500 }, S.data.soldes); setPref('especes', { depuis: '2026-12-15', base: 20, r: [] }); memo = new Map(); Object.assign(S, { tab: 'home', y: 2026, m: 12 }); rendre(); });
    const etat = () => p.evaluate(() => { memo = new Map(); const s = partageSolde(soldeCalcule(2026, 12)); return { esp: s.esp, bq: s.banque }; });
    const lien = () => p.evaluate(() => { const z = document.querySelector('#esprev'); if (!z || !z.offsetParent) return null; const r = z.getBoundingClientRect(); return { t: z.innerText.replace(/\s/g, ' '), h: r.height, dedans: r.left >= 0 && r.right <= innerWidth }; });
    const clic = q => p.evaluate(q => document.querySelector(q).click(), q);
    const e0 = await etat(), garder = async () => { await p.evaluate(() => { S._saveT = 0; }); await clic('[data-act="save"]'); await p.waitForTimeout(200); };
    await p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Revenu'; S.form.cat = 'Autres revenus'; S.form.lib = 'Cadeau Noël'; rendreForm(); });
    const vu = {}; for (const c of ['Salaire', 'Revente jeux de société', 'Autres revenus']) { await clic(`[data-act="cat"][data-cat="${c}"]`); vu[c] = !!(await lien()); }
    ok('seulement_autres_' + W, vu['Autres revenus'] && !vu.Salaire && !vu['Revente jeux de société'], vu);
    const l0 = await lien(); ok('discret_' + W, l0 && /Reçu en espèces \?/.test(l0.t) && l0.h < 36, l0);
    await clic('#esprev'); for (const k of ['5', '0']) await clic(`.pad [data-k="${k}"]`);
    const l1 = await lien(); if (SHOTS) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(SHOTS, `esprev-${W}.png`) }); }
    ok('annonce_' + W, /en poche 20,00 € → 70,00 €/.test(l1.t) && l1.dedans && l1.h < 36, l1);
    await garder(); const e1 = await etat();
    ok('ajout_' + W, e1.esp === 70 && Math.abs(e1.bq - e0.bq) < 0.006, { e0, e1 });
    const ouvrir = i => p.evaluate(i => ouvrirSaisie(trouver(i)), i);
    await p.waitForTimeout(800); await p.evaluate(() => rafraichir(true)); await p.waitForTimeout(500); const er = await etat();
    ok('relu_' + W, envois[0] === 'add:true' && er.esp === 70 && Math.abs(er.bq - e0.bq) < 0.006, { envois, er });
    const id2 = await p.evaluate(() => S.journal.find(e => e.lib === 'Cadeau Noël').id);
    await ouvrir(id2); const l2 = await lien(); ok('modif_annonce_' + W, /en poche 20,00 € → 70,00 €/.test(l2.t), l2);
    await clic('#esprev'); await garder(); const e2 = await etat();
    ok('retire_' + W, e2.esp === 20 && Math.abs(e2.bq - e0.bq - 50) < 0.006, e2);
    await ouvrir(id2); await clic('#esprev'); await garder(); const e3 = await etat();
    ok('remis_' + W, e3.esp === 70 && Math.abs(e3.bq - e0.bq) < 0.006, e3);
    await p.evaluate(() => { S.form = null; });  const ctl = await p.evaluate(() => { S.form = Object.assign({ mode: 'solde', solde: '', especes: '' }); rendreSolde(); return document.querySelector('#sheetIn').innerText.replace(/\s/g, ' '); });
    ok('controle_' + W, /\+50,00 € reçus en espèces/.test(ctl) && !/−-|−−/.test(ctl), ctl.slice(0, 400));
    await p.evaluate(i => { S.form = null; ouvrirSaisie(trouver(i)); S.form.date = '2026-12-10'; rendreForm(); }, id2); const l3 = await lien();
    ok('ancien_' + W, /déjà en poche le 15\/12/.test(l3.t) && l3.dedans, l3);
    await p.evaluate(() => { S.form.type = 'Épargne'; S.form.cat = null; rendreForm(); }); ok('epargne_' + W, (await lien()) === null);
    await p.evaluate(() => { S.form.type = 'Dépense'; S.form.cat = null; rendreForm(); }); ok('depense_' + W, await p.evaluate(() => !document.querySelector('#esprev') && !!document.querySelector('#esphint')));
    // revenu en espèces changé en dépense en espèces : 70 → −30 (50 rendus, 50 dépensés) ; dépense datée avant le contrôle : la poche ne bouge pas
    const hint = () => p.evaluate(() => { rendreForm(); return document.querySelector('#esphint').innerText.replace(/\s/g, ' '); });
    await p.evaluate(i => { ouvrirSaisie(trouver(i)); S.form.type = 'Dépense'; S.form.cat = S.data.categories.find(c => typeDe(c.nom) === 'Dépense').nom; S.form.montant = '15'; }, id2); const h1 = await hint();
    ok('vers_depense_' + W, /70,00 € → 5,00 €/.test(h1), h1);
    await p.evaluate(() => { ouvrirSaisie(null); Object.assign(S.form, { type: 'Dépense', especes: true, montant: '10', date: '2026-12-10' }); }); const h2 = await hint();
    ok('depense_ancienne_' + W, /70,00 € → 70,00 €/.test(h2), h2);
    // « Payé pour d'autres » resté activé puis REVENU : une seule ligne, entière
    await p.evaluate(() => { ouvrirSaisie(null); Object.assign(S.form, { type: 'Revenu', cat: 'Autres revenus', lib: 'Prime test', montant: '90', partage: true, noms: ['Bob'] }); rendreForm(); }); await garder();
    const pr = await p.evaluate(() => S.journal.filter(e => /Prime test/.test(e.lib)).map(e => e.montant)); ok('entier_' + W, pr.join() === '90', pr);
    // espèces activé puis catégorie Salaire : rien d'affiché, rien d'enregistré en espèces
    await p.evaluate(() => { ouvrirSaisie(null); Object.assign(S.form, { type: 'Revenu', cat: 'Autres revenus', lib: 'Paie test', montant: '40', especes: true }); rendreForm(); }); await clic('[data-act="cat"][data-cat="Salaire"]'); const lp = await lien(); await garder();
    const pp = await p.evaluate(() => S.journal.find(e => e.lib === 'Paie test').especes); ok('salaire_banque_' + W, lp === null && pp === false, { lp, pp });
    // lignes déjà en espèces hors « Autres revenus » (catégorie renommée, ou marquée dans le fichier) : corriger le libellé garde la marque
    await p.evaluate(() => { S.journal.push({ id: 'zz', row: 9990, date: '2026-12-26', mois: 'Décembre 2026', lib: 'Kdo', cat: 'Revente jeux de société', montant: 50, especes: true, y: 2026, m: 12, srv: { mois: 'Décembre 2026', lib: 'Kdo', cat: 'Revente jeux de société', montant: 50 } }); }); const k0 = await etat(), n0 = envois.length;
    await ouvrir('zz'); const lk = await lien(); await p.evaluate(() => { S.form.lib = 'Kdo 2'; document.querySelector('#lib').value = 'Kdo 2'; }); await garder(); const k1 = await etat(); await p.waitForTimeout(500);
    ok('marque_gardee_' + W, lk && k0.esp === k1.esp && k0.bq === k1.bq && envois.slice(n0).includes('update:true'), { lk, k0, k1, envois });
    ok('erreurs_' + W, !errs.length, errs);
  }));
  await b.close();
  console.log(JSON.stringify(OK)); for (const k in OK) if (!OK[k]) console.log(k, JSON.stringify(R[k]));
  console.log('ERREURS JS: ' + (Object.keys(OK).filter(k => k.startsWith('erreurs')).every(k => OK[k]) ? 'aucune' : 'voir plus haut'));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ECHEC'));
  process.exit(Object.values(OK).every(Boolean) ? 0 : 1);
})();
