// (9.83) Un seul écran « Catégories et budgets » + fiche unique (budget, nom, groupe, « Ne casse pas mes séries »)
// Usage : node outils/tests/lotCatBud.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch();
  const { p, errs } = await B.page(b, '2026-12-09T13:30:00', B.journal('2026-11-01', '2026-12-09', () => false), {}, {}, []);
  const txt = () => p.evaluate(() => document.querySelector('#sheetIn').innerText);
  await p.evaluate(() => { window.__ap = []; const a0 = appel; window.appel = (x, y) => { window.__ap.push([x, JSON.parse(JSON.stringify(y || {}))]); return a0(x, y); }; });
  const file = () => p.evaluate(() => { const l = window.__ap.slice(); window.__ap = []; return l; });
  // A : Réglages → une seule entrée, l'écran montre toutes les catégories avec leur budget
  await p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); ouvrirSheet(); });
  const reg = await txt(); await p.click('.regm[data-act="go:budgets"]'); const t = await txt();
  const a = await p.evaluate(() => { const v = cats().find(c => VAR.includes(c.groupe) && c.budget > 0), fx = cats().find(c => c.groupe === 'Charges fixes'), rv = cats().find(c => c.type === 'Revenu'); return { v: v.nom, vb: v.budget, fx: fx.nom, rv: rv.nom }; });
  ok('A_ecranUnique', /Catégories et budgets/.test(reg) && !/Catégories et favorites/.test(reg) && t.includes(a.fx) && t.includes(a.rv) && t.includes(a.v) && /NOUVELLE CATÉGORIE/.test(t) && /MARGE/.test(t), { reg: reg.slice(0, 300), t: t.slice(0, 500), a });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/catbud-ecran.png', fullPage: false });
  // B : fiche d'une catégorie existante → budget modifié, sans renommage (pas de cat-edit)
  await p.click(`[data-act="cat-open"][data-cat="${a.v}"]`); const tf = await txt();
  await p.fill('[data-f="budget"]', '123'); await p.click('[data-act="cat-suivi"][data-t="Mensuel"]'); await p.click('[data-act="cat-save"]');
  const bq = await file(), bc = await p.evaluate(n => { const c = cats().find(x => x.nom === n); return [c.budget, c.suivi, S.form && S.form.mode]; }, a.v);
  ok('B_budgetDansFiche', /BUDGET PAR MOIS/.test(tf) && /Ne casse pas mes séries/.test(tf) && bc[0] === 123 && bc[1] === 'Mensuel' && bc[2] === 'budgets' && bq.some(x => x[0] === 'budget' && x[1].nom === a.v && x[1].budget === 123) && !bq.some(x => x[0] === 'cat-edit'), { bq, bc, tf: tf.slice(0, 300) });
  // C : renommer + changer le budget dans la même fiche → cat-edit puis budget sous le nouveau nom
  await p.click(`[data-act="cat-open"][data-cat="${a.v}"]`); await p.fill('[data-f="nom"]', 'Nouveau nom'); await p.fill('[data-f="budget"]', '50'); await p.click('[data-act="cat-save"]');
  const cq = (await file()).map(x => x[0] + ':' + (x[1].nom || '')); 
  ok('C_renommerEtBudget', cq.join('|').includes('cat-edit:Nouveau nom|budget:Nouveau nom'), cq);
  // D : nouvelle catégorie « Coiffure » → case cochée toute seule, comptée à partir d'aujourd'hui seulement
  await p.click('[data-act="cat-new"]'); await p.fill('[data-f="nom"]', 'Coiffure'); await p.click('[data-act="cat-g"][data-t="Vie courante"]');
  const dOn = await p.evaluate(() => document.querySelector('#catEx').classList.contains('on'));
  await p.fill('[data-f="budget"]', '20'); await p.click('[data-act="cat-save"]');
  const d = await p.evaluate(() => ({ auj: exclusSerie(auj()).includes('Coiffure'), hier: exclusSerie('2026-12-08').includes('Coiffure'), c: cats().find(c => c.nom === 'Coiffure') }));
  const dq = await file();
  ok('D_nouvelleEssentielle', dOn && d.auj && !d.hier && d.c && d.c.budget === 20 && dq.some(x => x[0] === 'cat-add' && x[1].nom === 'Coiffure' && x[1].budget === 20), { dOn, d });
  // E : nouvelle catégorie plaisir → case décochée ; la personne peut la cocher quand même
  await p.click('[data-act="cat-new"]'); await p.fill('[data-f="nom"]', 'Bowling'); await p.click('[data-act="cat-g"][data-t="Loisirs"]');
  const eOff = await p.evaluate(() => !document.querySelector('#catEx').classList.contains('on'));
  await p.click('#catEx'); await p.fill('[data-f="nom"]', 'Bowling du jeudi'); const eOn = await p.evaluate(() => document.querySelector('#catEx').classList.contains('on'));
  await p.click('[data-act="cat-save"]');
  ok('E_plaisirLibreChoix', eOff && eOn && await p.evaluate(() => exclusSerie(auj()).includes('Bowling du jeudi')), { eOff, eOn });
  // F : décocher une catégorie existante → retirée d'aujourd'hui, le passé ne bouge pas
  await p.click('[data-act="cat-open"][data-cat="Coiffure"]'); await p.click('#catEx'); await p.click('[data-act="cat-save"]');
  ok('F_decocher', await p.evaluate(() => !exclusSerie(auj()).includes('Coiffure') && !exclusSerie('2026-12-08').includes('Coiffure')), null);
  // G : charge fixe → ni budget, ni case des séries
  await p.click(`[data-act="cat-open"][data-cat="${a.fx}"]`); const tg = await txt();
  ok('G_chargeFixe', !/BUDGET PAR MOIS/.test(tg) && !/Ne casse pas mes séries/.test(tg), tg.slice(0, 200));
  await p.click('[data-act="go:budgets"]');
  // H : budget incorrect refusé
  await p.click('[data-act="cat-open"][data-cat="Bowling du jeudi"]'); await p.fill('[data-f="budget"]', 'abc'); await p.click('[data-act="cat-save"]');
  ok('H_budgetIncorrect', /Budget incorrect/.test(await txt()), null);
  // I : retirer une catégorie sans ligne → retour à l'écran unique
  await p.click('[data-act="cat-del"]'); await p.click('[data-act="cat-del"]'); const ti = await txt();
  ok('I_retirer', /MARGE/.test(ti) && !ti.includes('Bowling du jeudi'), ti.slice(0, 200));
  // K : ouvrir puis enregistrer sans rien toucher → rien n'est envoyé, même pour une catégorie au suivi vide (comptée en mensuel)
  await file(); const kc = await p.evaluate(() => { const c = cats().find(x => VAR.includes(x.groupe) && x.type === 'Dépense' && !x.suivi); if (c) { c.budget = 300; memo = new Map(); } return c && c.nom; });
  const kav = await p.evaluate(n => budgets(2026, 12).find(x => x.cat === n || x.nom === n), kc);
  await p.click(`[data-act="cat-open"][data-cat="${kc}"]`); const kt = await txt(); const kon = await p.evaluate(() => document.querySelector('[data-act="cat-suivi"].on').dataset.t);
  await p.click('[data-act="cat-save"]'); const kq = await file();
  const kap = await p.evaluate(n => { const c = cats().find(x => x.nom === n); return [c.budget, c.suivi]; }, kc);
  ok('K_rienSansToucher', kc && kq.length === 0 && kon === 'Mensuel' && kap[0] === 300 && kap[1] === '' && kt.indexOf('BUDGET PAR MOIS') < kt.indexOf('GROUPE'), { kc, kq, kon, kap, kav: JSON.stringify(kav || null).slice(0, 120) });
  // L : Entrée dans le champ budget enregistre ; la liste revient à la même place
  await p.evaluate(() => { $('#sheet').scrollTop = 200; }); const y0 = await p.evaluate(() => $('#sheet').scrollTop);
  await p.click(`[data-act="cat-open"][data-cat="${kc}"]`); const lhaut = await p.evaluate(() => $('#sheet').scrollTop); await p.fill('[data-f="budget"]', '45'); await p.press('[data-f="budget"]', 'Enter'); await p.waitForTimeout(100);
  const lq = await file(), ly = await p.evaluate(() => [$('#sheet').scrollTop, S.form && S.form.mode]);
  ok('L_entreeEtPlace', lq.some(x => x[0] === 'budget' && x[1].budget === 45 && x[1].suivi === 'Mensuel') && ly[1] === 'budgets' && Math.abs(ly[0] - y0) < 2 && y0 > 50 && lhaut === 0, { lq, ly, y0, lhaut }); // (9.84) la fiche s'ouvre en haut
  // J : ★ et flèches restent sur l'écran unique
  const j0 = await p.evaluate(() => cats().filter(c => c.groupe === 'Vie courante').map(c => c.nom));
  await p.click(`[data-act="cat-mv"][data-cat="${j0[1]}"][data-d="-1"]`); await p.click(`[data-act="pin"][data-cat="${j0[0]}"]`);
  const j1 = await p.evaluate(() => ({ l: cats().filter(c => c.groupe === 'Vie courante').map(c => c.nom), pins: LS.get('pins', []), mode: S.form.mode }));
  ok('J_ordreEtEpingle', j1.l[0] === j0[1] && j1.pins.includes(j0[0]) && j1.mode === 'budgets', { j0, j1 });
  if (SHOTS) { await p.click('[data-act="cat-new"]'); await p.fill('[data-f="nom"]', 'Coiffeur'); await p.click('[data-act="cat-g"][data-t="Vie courante"]'); await p.screenshot({ path: SHOTS + '/catbud-fiche.png' }); }
  // M : hors connexion, renommer + budget + case → au retour du réseau, cat-edit part seul et avant le budget, la file se vide
  { const { p: q, errs: e2 } = await B.page(b, '2026-12-09T13:30:00', B.journal('2026-11-01', '2026-12-09', () => false), {}, {}, []);
    await q.waitForTimeout(1500); let coupe = true; const recu = [];
    await q.route('https://script.google.com/**', async r => { if (coupe) return r.abort('internetdisconnected'); const x = JSON.parse(r.request().postData());
      recu.push(x.action === 'lot' ? 'LOT[' + x.ops.map(o => o.action + ':' + (o.nom || '')).join(',') + ']' : x.action + ':' + (x.nom || ''));
      const rep = x.action === 'lot' ? { ok: true, res: x.ops.map(() => ({ ok: true })) } : { ok: true };
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x.action === 'data' ? { ok: false, error: 'SERVEUR', message: 'x' } : rep) }); });
    const q1 = await q.evaluate(() => { ouvrirCat('Sorties'); S.form.nom = 'Sorties ciné'; S.form.budget = '80'; S.form.ex = true; enregistrerCat(); return S.queue.map(o => (o.action || o.op) + ':' + ((o.payload || {}).nom || '')); });
    await q.waitForTimeout(2500); coupe = false; await q.evaluate(() => { S.queue.forEach(o => o.prochain = 0); pomper(); }); await q.waitForTimeout(5000);
    const q3 = await q.evaluate(() => S.queue.length), iE = recu.findIndex(x => x.startsWith('cat-edit:Sorties ciné')), iB = recu.findIndex(x => x.includes('budget:Sorties ciné'));
    ok('M_horsConnexion', q1.indexOf('cat-edit:Sorties ciné') >= 0 && q1.indexOf('cat-edit:Sorties ciné') < q1.indexOf('budget:Sorties ciné') && iE >= 0 && iB > iE && q3 === 0 && !e2.length, { q1, recu, q3 }); }
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune');
  await b.close();
})();
