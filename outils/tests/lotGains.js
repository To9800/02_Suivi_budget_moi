// (9.110) Gains liés : « Gains <nom> » (revenu) se déduit du budget <nom> ; ✕ sur « Où faire des efforts ».
// Usage : node outils/tests/lotGains.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
B.CATS.push({ ligne: 21, nom: 'Gains sorties', groupe: 'Revenus', type: 'Revenu', budget: null, suivi: '' }, { ligne: 22, nom: 'Revente restaurants', groupe: 'Revenus', type: 'Revenu', budget: null, suivi: '' });
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const run = async (extra, ls) => { const r = await B.page(b, '2026-12-12T13:00:00', B.journal('2026-11-01', '2026-12-12', () => false, extra), {}, ls || {}); errs.push(...r.errs); return r; };
  // A : 10 + 30 misés, 30 gagnés → net 10 ; argent restant identique à « tout en revenu »
  let { p, ctx } = await run([['2026-12-03', 'Sorties', 10], ['2026-12-05', 'Gains sorties', 30], ['2026-12-06', 'Sorties', 30]]);
  const a = await p.evaluate(() => { const x = budgets(S.y, S.m).find(o => o.c.nom === 'Sorties'), c = calc(S.y, S.m); return { dep: x.dep, g: x.g, etat: x.etat, restant: c.restant, rev: c.rev, vr: c.vr, txt: [...document.querySelectorAll('.brow')].map(e => e.innerText.replace(/\s+/g, ' ')).find(t => /SORTIES/i.test(t)) }; });
  ok('A_net', Math.abs(a.dep - 10) < 0.01 && Math.abs(a.g - 30) < 0.01 && a.etat === 'ok' && /mises 40 € · gains 30 € · net 10 €/.test(a.txt.replace(/[  ]/g, ' ')), a);
  // H : toucher le budget → Journal de l'année avec les gains et le bilan (9.111)
  const H = await p.evaluate(() => { S.filtre.cat = 'Sorties'; S.filtre.q = ''; S.tab = 'journal'; rendre(); return document.querySelector('main, #app, body').innerText.replace(/[\s  ]+/g, ' '); });
  ok('H_bilan_annee', /MISES 2026 −40,00/.test(H) && /GAINS 2026 \+30,00/.test(H) && /BILAN 2026 −10,00/.test(H), H.slice(H.indexOf('MISES'), H.indexOf('MISES') + 160));
  await ctx.close();
  // I : « Revente restaurants » : achats − reventes, mots adaptés (9.111)
  ({ p, ctx } = await run([['2026-12-03', 'Restaurants', 60], ['2026-12-05', 'Revente restaurants', 80]]));
  const I = await p.evaluate(() => { const x = budgets(S.y, S.m).find(o => o.c.nom === 'Restaurants'); return { dep: x.dep, txt: [...document.querySelectorAll('.brow')].map(e => e.innerText.replace(/[\s  ]+/g, ' ')).find(t => /RESTAURANTS/i.test(t)) }; });
  ok('I_revente', I.dep === -20 && /achats 60 € · reventes 80 € · \+20 € récupérés/.test(I.txt), I);
  await ctx.close();
  ({ p, ctx } = await run([['2026-12-03', 'Sorties', 10], ['2026-12-05', 'Salaire', 30], ['2026-12-06', 'Sorties', 30]]));
  const a0 = await p.evaluate(() => calc(S.y, S.m).restant); ok('B_restant_inchange', Math.abs(a0 - a.restant) < 0.01, { sansLien: a0, avecLien: a.restant });
  await ctx.close();
  // C : gains > mises → « +20 € gagnés », barre à 0, pas d'erreur
  ({ p, ctx } = await run([['2026-12-03', 'Sorties', 10], ['2026-12-05', 'Gains sorties', 30]]));
  const c = await p.evaluate(() => ({ txt: [...document.querySelectorAll('.brow')].map(e => e.innerText.replace(/\s+/g, ' ')).find(t => /SORTIES/i.test(t)), w: [...document.querySelectorAll('.brow')].find(e => /SORTIES/i.test(e.innerText)).querySelector('.bar i').style.width }));
  ok('C_gagne', /\+20 € gagnés/.test(c.txt.replace(/[  ]/g, ' ')) && c.w === '0%', c);
  await ctx.close();
  // D : la mise casse toujours la journée (jours sans dépense) : le 3 décembre n'est pas un jour calme
  ({ p, ctx } = await run([['2026-12-03', 'Sorties', 10], ['2026-12-03', 'Gains sorties', 30]]));
  const d = await p.evaluate(() => { const J = joursJeu(), x = J.find(o => o[0] === '2026-12-03'), y = J.find(o => o[0] === '2026-12-04'); return { d3: x && x[1], d4: y && y[1] }; });
  ok('D_mise_casse_le_jour', d.d3 === false && d.d4 === true, d);
  // F : renommer « Sorties » en « Soirées » → « Gains sorties » devient « Gains soirées », le lien reste
  const F = await p.evaluate(() => { S.form = { ancien: 'Sorties', nom: 'Soirées', groupe: 'Loisirs' }; enregistrerCat(); memo = new Map(); const x = budgets(S.y, S.m).find(o => o.c.nom === 'Soirées');
    return { noms: cats().map(c => c.nom).filter(n => /soir|sort/i.test(n)), dep: x && x.dep, g: x && x.g, envois: S.queue.filter(o => o.action === 'cat-edit').map(o => (o.payload || o).ancien + '→' + (o.payload || o).nom) }; });
  ok('F_renommage_suivi', F.noms.includes('Gains soirées') && F.dep === 10 - 30 && F.g === 30 && F.envois.length === 2, F);
  await ctx.close();
  // G : gain programmé dans Prévu (Échéancier) : budget 100 inchangé, net 50 − 30 = 20
  { const r = await B.page(b, '2026-12-12T13:00:00', B.journal('2026-11-01', '2026-12-12', () => false, [['2026-12-03', 'Sorties', 50]]), {}, {}, [{ ligne: 5, lib: 'Gain prévu', cat: 'Gains sorties', montant: 30, freq: 'Mensuel', jour: 2, f: 12, g: 12, h: 2026, i: 2026, pause: false }]); errs.push(...r.errs);
    const G = await r.p.evaluate(() => { const x = budgets(S.y, S.m).find(o => o.c.nom === 'Sorties'); return { bud: x.bud, dep: x.dep, g: x.g }; });
    ok('G_gain_prevu', G.bud === 100 && G.dep === 20 && G.g === 30, G);
    const J = await r.p.evaluate(() => { S.filtre.cat = 'Sorties'; S.filtre.q = ''; S.tab = 'journal'; rendre(); return document.body.innerText.replace(/[\s\u00a0\u202f]+/g, ' '); });
    ok('J_gain_prevu_recap', /\+ 30,00 € de gains versés par Prévu/.test(J), J.slice(J.indexOf('BILAN'), J.indexOf('BILAN') + 200)); await r.ctx.close(); }
  // K (9.114) : bilan depuis l'année d'avant, « revendu » sur la ligne d'achat, bouton « Revendu ? »
  { const r = await B.page(b, '2026-12-12T13:00:00', B.journal('2025-11-01', '2026-12-12', () => false, []), {}, {}); errs.push(...r.errs);
    const K = await r.p.evaluate(async () => { const v0 = (() => { S.y = 2026; S.filtre.cat = 'Restaurants'; S.filtre.q = ''; S.tab = 'journal'; rendre(); return /DEPUIS/.test(document.body.innerText); })();
      S.journal.push({ id: 'k1', row: 991, y: 2025, m: 12, mois: 'Décembre 2025', lib: 'Catan', cat: 'Restaurants', montant: 40, date: '2025-12-10' }, { id: 'k2', row: 992, y: 2026, m: 12, mois: 'Décembre 2026', lib: 'catan', cat: 'Revente restaurants', montant: 25, date: '2026-12-05' });
      memo = new Map(); S.y = 2026; rendre(); const t26 = document.body.innerText.replace(/[\s\u00a0\u202f]+/g, ' ');
      const att = (() => { let n = 0; S.journal.forEach(x => { if (!x.deleted && x.y <= 2026 && (x.cat === 'Restaurants' || x.cat === 'Revente restaurants')) n += x.cat === 'Restaurants' ? -x.montant : x.montant; }); return n; })();
      S.y = 2025; S.filtre.cat = 'Restaurants'; rendre(); const t25 = document.body.innerText.replace(/[\s\u00a0\u202f]+/g, ' ');
      S.y = 2026; S.m = 12; S.form = { mode: 'fiche', cat: 'Restaurants' }; ouvrirSheet(); rendreFiche(); const fi = document.querySelector('#sheetIn').innerText.replace(/[\s\u00a0\u202f]+/g, ' '); const fr = fi.slice(fi.indexOf('♻'), fi.indexOf('♻') + 60); fermer();
      ouvrirSaisie(S.journal.find(x => x.id === 'k1')); const bt = !!document.querySelector('[data-act=revendu]'); document.querySelector('[data-act=revendu]').click(); await new Promise(z => setTimeout(z, 200));
      const f = { type: S.form.type, cat: S.form.cat, lib: S.form.lib, mode: S.form.mode, y: S.form.y, m: S.form.m };
      ouvrirSaisie(S.journal.find(x => x.id === 'k2')); const bt2 = !!document.querySelector('[data-act=revendu]');
      return { fr, fi: fi.slice(fi.indexOf('BILAN'), fi.indexOf('BILAN') + 120), v0, t26: t26.slice(t26.indexOf('ACHATS'), t26.indexOf('ACHATS') + 200), att, t25: t25.slice(t25.indexOf('Catan'), t25.indexOf('Catan') + 120), bt, f, bt2 }; });
    const fe = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2).replace('.', ',');
    ok('K_depuis', !K.v0 && new RegExp('DEPUIS 2025 \\(2 ANS\\) ' + fe(K.att).replace('+', '\\+')).test(K.t26), K);
    ok('K_stats', /BILAN NET 2026 \+25,00/.test(K.fi) && /DEPUIS 2025 \(2 ANS\)/.test(K.fi), K.fi);
    ok('K_revendus', /1 objet revendu · 25 € récupérés en 2026/.test(K.fr), K.fr);
    ok('K_revendu_ligne', /revendu 25 € · coût 15 €/i.test(K.t25), K.t25);
    ok('K_bouton', K.bt && !K.bt2 && K.f.type === 'Revenu' && K.f.cat === 'Revente restaurants' && K.f.lib === 'Catan' && K.f.mode === 'add' && K.f.y === 2026 && K.f.m === 12, K.f);
    await r.ctx.close(); }
  // E : ✕ sur « Où faire des efforts », retour si un nouveau budget dérape
  ({ p, ctx } = await run([['2026-12-03', 'Sorties', 90]]));
  const e1 = await p.evaluate(() => !!document.querySelector('.efforts [data-act=eff-x]'));
  await p.click('.efforts [data-act=eff-x]'); await p.waitForTimeout(400);
  const e2 = await p.evaluate(() => !!document.querySelector('.efforts'));
  await p.evaluate(() => { S.journal.push({ row: 999, y: 2026, m: 12, mois: 'Décembre 2026', lib: 'Resto', cat: 'Restaurants', montant: 140, date: '2026-12-10' }); memo = new Map(); rendre(true); }); await p.waitForTimeout(400);
  const e3 = await p.evaluate(() => (document.querySelector('.efforts') || {}).innerText || '');
  ok('E_croix', e1 && !e2 && /Restaurants/.test(e3), { e1, e2, e3 });
  await ctx.close();
  console.log(JSON.stringify(R, null, 1)); console.log(JSON.stringify(OK));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC'); console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
