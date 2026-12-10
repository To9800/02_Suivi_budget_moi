// (9.57) Saisie REVENU/DÉPENSE : « montant réel » d'une ligne de l'Échéancier → écart automatique (+ ou −), au jour de la ligne, mois de la saisie.
// Usage : node outils/tests/lotReel.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch();
  const ech = [{ ligne: 5, lib: 'Salaire Boulot', cat: 'Salaire', montant: 1800, freq: 'Mensuel', jour: 1, f: 1, g: 12, h: null, i: null, pause: false },
    { ligne: 6, lib: 'Netflix', cat: 'Streaming', montant: 13.49, freq: 'Mensuel', jour: 14, f: 1, g: 12, h: null, i: null, pause: false }];
  const { p, errs } = await B.page(b, '2026-11-27T13:30:00', B.journal('2026-11-01', '2026-11-27', () => false), {}, {}, ech);
  // A : REVENU › Salaire en décembre : la ligne apparaît ; aperçu de l'écart ; OK crée +37,88 € le 1er décembre
  const a = await p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Revenu'; S.form.cat = 'Salaire'; S.form.y = 2026; S.form.m = 12; rendreForm(); return document.querySelector('#sheetIn').innerText; });
  ok('A_ligne', /Salaire Boulot prévu en décembre : 1\s?800,00/.test(a.replace(/\s+/g, ' ')), a.slice(a.indexOf('Salaire Boulot') - 5, a.indexOf('Salaire Boulot') + 80));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'reel-revenu.png') });
  await p.fill('.reelsai', '1837,88');
  const ap = await p.evaluate(() => document.querySelector('.reelh').innerText);
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'reel-apercu.png') });
  const gros = await p.evaluate(() => document.querySelector('#sheetIn .go').textContent);
  await p.click('#sheetIn .go'); // le gros bouton du bas note l'écart quand le champ est rempli
  const e = await p.evaluate(() => { const x = S.journal[S.journal.length - 1]; return [x.lib, x.cat, x.montant, x.date, x.y, x.m, !!S.form]; });
  ok('B_ecartPositif', /\+37,88/.test(ap) && /NOTER L'ÉCART DE \+37,88/.test(gros) && e[1] === 'Salaire' && Math.abs(e[2] - 37.88) < 0.001 && e[3] === '2026-12-01' && e[5] === 12 && /^Écart Salaire Boulot/.test(e[0]), { ap, gros, e });
  // C : DÉPENSE › Streaming en novembre, payé 15,99 → +2,50 le 14 ; payé 10 → −3,49
  const c = await p.evaluate(async () => { const r = [];
    for (const v of ['15,99', '10']) { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Streaming'; rendreForm(); document.querySelector('.reelsai').value = v; document.querySelector('[data-act="reel-saisie"]').click(); const x = S.journal[S.journal.length - 1]; r.push([x.montant, x.date]); }
    return r; });
  ok('C_depense', JSON.stringify(c) === '[[2.5,"2026-11-14"],[-5.99,"2026-11-14"]]', c); // 2e montant réel : seule la différence s'ajoute (total −3,49)
  // C2 : noter deux fois le même montant réel ne double pas l'écart ; un 2e montant différent n'ajoute que la différence
  const c2 = await p.evaluate(() => { const r = []; for (const v of ['1837,88', '1837,88', '1842,4']) { ouvrirSaisie(null); S.form.type = 'Revenu'; S.form.cat = 'Salaire'; S.form.y = 2026; S.form.m = 12; rendreForm(); document.querySelector('.reelsai').value = v; document.querySelector('[data-act="reel-saisie"]').click(); r.push(S.journal.filter(e => e.y === 2026 && e.m === 12 && /^Écart/.test(e.lib)).reduce((t, e) => t + e.montant, 0)); try { fermer(); } catch (x) {} } return r.map(v => Math.round(v * 100) / 100); });
  ok('C2_pasDeDoublon', JSON.stringify(c2) === '[37.88,37.88,42.4]', c2);
  // D : rien si la catégorie n'a pas de ligne d'Échéancier, ou en ÉPARGNE, ou montant vide (pas de ligne créée)
  const d = await p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Courses'; rendreForm(); const r = [!!document.querySelector('.reelsai')];
    S.form.type = 'Revenu'; S.form.cat = 'Salaire'; rendreForm(); const n = S.journal.length; document.querySelector('[data-act="reel-saisie"]').click(); r.push(S.journal.length === n); return r; });
  ok('D_pasDeLigne', d[0] === false && d[1] === true, d);
  // E : l'aide « ? » s'ouvre et ramène à la saisie
  const ee = await p.evaluate(() => { document.querySelector('[data-act="info"][data-k="reel"]').click(); const t = document.querySelector('#sheetIn').innerText; document.querySelector('[data-act="info-retour"]').click(); return [/MONTANT RÉEL/.test(t), S.form.mode, S.form.cat]; });
  ok('E_aide', ee[0] && ee[1] === 'add' && ee[2] === 'Salaire', ee);
  // F (9.58) : un écart ne casse jamais un jour sans dépense, quelle que soit la catégorie (courante ou charge fixe), et n'est pas une preuve de saisie
  const ff = await p.evaluate(() => [casseSerie('Courses', [], 'Écart Navigo nov.'), casseSerie('Courses', [], 'ecart courses'), casseSerie('Loyer', [], 'Écart loyer'), casseSerie('Courses', [], 'Pain'), casseSerie('Loyer', [], 'Loyer'),
    estDepenseSaisie({ cat: 'Courses', date: '2026-11-20', montant: 4, lib: 'Écart Navigo' }), estDepenseSaisie({ cat: 'Courses', date: '2026-11-20', montant: 4, lib: 'Pain' })]);
  ok('F_ecartNeCassePas', JSON.stringify(ff) === '[false,false,false,true,true,false,true]', ff);
  // G (9.60) : toucher la catégorie (sans autre geste) fait apparaître / disparaître l'encadré
  const g = await p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Courses'; rendreForm(); const r = [!!document.querySelector('.reelsai')];
    const st = document.querySelector('#sheetIn [data-act="cat"][data-cat="Streaming"]') || (() => { S.form.all = false; return null; })();
    const clic = n => { const b = document.querySelector(`#sheetIn [data-act="cat"][data-cat="${n}"]`); if (b) b.click(); else { S.form.cat = n; majReelBox(); } };
    clic('Streaming'); r.push(!!document.querySelector('.reelsai')); clic('Courses'); r.push(!!document.querySelector('.reelsai')); return r; });
  ok('G_categorieDirecte', JSON.stringify(g) === '[false,true,false]', g);
  // H (9.61) : ÉPARGNE « compter pour décembre » le 27/11 : rangé en décembre avec la vraie date, novembre ne bouge pas, modifiable
  const h = await p.evaluate(() => { const ep11 = calc(2026, 11).ep, ep12 = calc(2026, 12).ep; ouvrirSaisie(null); S.form.type = 'Épargne'; S.form.sens = 'verser'; S.form.cat = 'Livret A'; rendreForm();
    const r = { bouton: /Compter pour décembre/.test(document.querySelector('#sheetIn').innerText) }; document.querySelector('[data-act="mois-suiv"]').click(); S.form.montant = '200'; S.form.lib = 'LDDS'; S._saveT = 0; enregistrer();
    const e = S.journal[S.journal.length - 1]; memo = new Map(); r.e = [e.mois, e.y, e.m, e.date]; r.nov = Math.round((calc(2026, 11).ep - ep11) * 100) / 100; r.dec = Math.round((calc(2026, 12).ep - ep12) * 100) / 100; r.vue = [S.y, S.m];
    ouvrirSaisie(e); r.edit = [S.form.mode, estPrevu(S.form)]; return r; });
  ok('H_moisSuivant', h.bouton && JSON.stringify(h.e) === '["Décembre 2026",2026,12,"2026-11-27"]' && h.nov === 0 && h.dec === 200 && JSON.stringify(h.vue) === '[2026,11]' && h.edit[0] === 'edit' && h.edit[1] === false, h);
  // I (9.61, relecture) : le 31/12, « compter pour janvier » range en Janvier 2027 (changement d'année), daté du 31/12
  const P2 = await B.page(b, '2026-12-31T18:00:00', B.journal('2026-12-01', '2026-12-31', () => false), {}, {}, ech);
  const i = await P2.p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Épargne'; S.form.sens = 'verser'; S.form.cat = 'Livret A'; rendreForm();
    const r = { bouton: /Compter pour janvier/.test(document.querySelector('#sheetIn').innerText) }; const bt = document.querySelector('[data-act="mois-suiv"]'); if (bt) bt.click(); S.form.montant = '50'; S.form.lib = 'Test'; S._saveT = 0; enregistrer();
    const e = S.journal[S.journal.length - 1]; r.e = [e.mois, e.y, e.m, e.date]; return r; });
  ok('I_finAnnee', i.bouton && JSON.stringify(i.e) === '["Janvier 2027",2027,1,"2026-12-31"]', i);
  errs.push(...P2.errs);
  // J (9.63) : plusieurs lignes de l'Échéancier dans la même catégorie ce mois-là (ex. Remboursement A 40 et Remboursement B 30) → chacune ses propres écarts
  const ech2 = [ech[1]].concat([{ ligne: 7, lib: 'Remboursement A', cat: 'Salaire', montant: 40, freq: 'Mensuel', jour: 5, f: 1, g: 12, h: null, i: null, pause: false },
    { ligne: 8, lib: 'Remboursement B', cat: 'Salaire', montant: 30, freq: 'Mensuel', jour: 2, f: 1, g: 12, h: null, i: null, pause: false },
    { ligne: 10, lib: 'Netflix bis', cat: 'Streaming', montant: 5, freq: 'Mensuel', jour: 14, f: 1, g: 12, h: null, i: null, pause: false },
    { ligne: 9, lib: 'Remboursement B bis', cat: 'Sorties', montant: 10, freq: 'Mensuel', jour: 2, f: 1, g: 12, h: null, i: null, pause: false }]);
  const P3 = await B.page(b, '2026-11-27T13:30:00', B.journal('2026-11-01', '2026-11-27', () => false), {}, {}, ech2);
  const j = await P3.p.evaluate(() => { const r = [], note = (lib, v) => { ouvrirSaisie(null); S.form.type = 'Revenu'; S.form.cat = 'Salaire'; rendreForm();
      const i = [...document.querySelectorAll('.reelsai')].find(z => (S.data.echeancier.find(o => String(o.id) === z.dataset.id) || {}).lib === lib); i.value = v; i.closest('div').querySelector('[data-act="reel-saisie"]').click();
      const t = l => Math.round(S.journal.filter(e => e.m === 11 && e.cat === 'Salaire' && e.lib.startsWith('Écart ' + l + ' ')).reduce((a, e) => a + e.montant, 0) * 100) / 100; r.push([t('Remboursement A'), t('Remboursement B')]); try { fermer(); } catch (x) {} };
    note('Remboursement A', '36,46'); note('Remboursement B', '36'); note('Remboursement A', '36,46'); note('Remboursement B', '30'); return r; });
  ok('J_ecartsParLigne', JSON.stringify(j) === '[[-3.54,0],[-3.54,6],[-3.54,6],[-3.54,0]]', j);
  // K (9.63, relecture) : « Netflix » et « Netflix bis » : l'écart de « Netflix bis » ne compte pas pour « Netflix »
  const kk = await P3.p.evaluate(() => { const note = (lib, v) => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Streaming'; rendreForm();
      const i = [...document.querySelectorAll('.reelsai')].find(z => (S.data.echeancier.find(o => String(o.id) === z.dataset.id) || {}).lib === lib); i.value = v; i.closest('div').querySelector('[data-act="reel-saisie"]').click(); const e = S.journal[S.journal.length - 1]; try { fermer(); } catch (x) {} return [e.lib.slice(0, 18), e.montant]; };
    return [note('Netflix bis', '7'), note('Netflix', '14,49')]; });
  ok('K_prefixe', kk[0][1] === 2 && kk[1][1] === 1 && /^Écart Netflix /.test(kk[1][0]), kk);
  errs.push(...P3.errs);
  // L (9.63) : « Montant réel » coupé dans Réglages → ni encadré dans la saisie, ni « MONTANT RÉEL » dans Prévu ; rallumé → revient
  const l = await p.evaluate(() => { const vu = () => { ouvrirSaisie(null); S.form.type = 'Dépense'; S.form.cat = 'Streaming'; rendreForm(); const a = !!document.querySelector('.reelsai'); fermer();
      const x = S.data.echeancier.find(o => o.cat === 'Streaming'); S.form = { mode: 'ech', id: x.id, ctx: { y: 2026, m: 11 }, lib: x.lib, montant: x.montant, cat: x.cat, freq: 'Mensuel', jour: 14, f: 1, g: 12, all: false, nm: 12, ny: 2026 }; try { rendreForm(); } catch (e) { return [a, 'err ' + e.message]; } const b = /MONTANT RÉEL/.test(document.querySelector('#sheetIn').innerText); fermer(); return [a, b]; };
    LS.set('reelOn', false); const off = vu(); LS.set('reelOn', true); const on2 = vu(); return [off, on2, REEL_DEFAUT]; });
  ok('L_interrupteur', JSON.stringify(l) === '[[false,false],[true,true],true]', l);
  // M (9.64) : rappel le lendemain du jour prévu (ligne « Remb… » le 5 → carte dès le 6), « Noter » ouvre la fiche, disparaît après l'écart ; « Pareil ✓ » masque pour le mois
  const ech3 = [{ ligne: 5, lib: 'Remboursements test', cat: 'Salaire', montant: 40, freq: 'Mensuel', jour: 5, f: 1, g: 12, h: null, i: null, pause: false }];
  const r5 = await B.page(b, '2026-12-05T20:00:00', B.journal('2026-12-01', '2026-12-05', () => false), {}, {}, ech3);
  const m5 = await r5.p.evaluate(() => { LS.set('rapReel', ['Remboursements']); S.tab = 'home'; rendre(true); return !!document.querySelector('.rapreel'); });
  const P6 = await B.page(b, '2026-12-06T09:00:00', B.journal('2026-12-01', '2026-12-05', () => false), {}, {}, ech3);
  const m6 = await P6.p.evaluate(() => { LS.set('rapReel', ['Remboursements']); S.tab = 'home'; rendre(true); const r = [!!document.querySelector('.rapreel'), /prévu 40,00\s€ le 5/.test((document.querySelector('.rapreel') || {}).innerText || '')];
    window.scrollTo(0, 0); return r; });
  if (SHOTS) for (const th of ['light', 'dark']) { await P6.p.evaluate(t => { document.documentElement.dataset.theme = t; }, th); await P6.p.screenshot({ path: path.join(SHOTS, 'rappel-' + th + '.png') }); }
  m6.push(...await P6.p.evaluate(() => { const r = []; document.querySelector('[data-act="rapreel-go"]').click(); r.push(S.form && S.form.mode, /MONTANT RÉEL/.test(document.querySelector('#sheetIn').innerText), /Rappel le 6/.test(document.querySelector('#sheetIn').innerText));
    S.form.reel = '36'; ecartReel(); rendre(true); r.push(!!document.querySelector('.rapreel')); return r; }));
  const P7 = await B.page(b, '2026-12-07T09:00:00', B.journal('2026-12-01', '2026-12-05', () => false), {}, {}, ech3);
  const m7 = await P7.p.evaluate(() => { LS.set('rapReel', ['Remboursements']); S.tab = 'home'; rendre(true); const a = !!document.querySelector('.rapreel'); document.querySelector('[data-act="rapreel-ok"]').click(); const bb = !!document.querySelector('.rapreel');
    LS.set('reelOn', false); LS.del('rapReelVu'); rendre(true); return [a, bb, !!document.querySelector('.rapreel')]; });
  // N (9.64, relecture) : ligne prévue le 31 → rappel du 1er au 7 du mois suivant, pour le mois d'avant ; « Noter » ouvre décembre, curseur dans le champ
  const ech4 = [{ ligne: 5, lib: 'Remboursements fin', cat: 'Salaire', montant: 40, freq: 'Mensuel', jour: 31, f: 1, g: 12, h: null, i: null, pause: false }];
  const P8 = await B.page(b, '2027-01-02T09:00:00', B.journal('2026-12-01', '2027-01-01', () => false), {}, {}, ech4);
  const n8 = await P8.p.evaluate(() => { LS.set('rapReel', ['Remboursements']); S.tab = 'home'; rendre(true); const c = document.querySelector('.rapreel'); const r = [!!c, /le 31 déc/.test(c ? c.innerText : '')];
    document.querySelector('[data-act="rapreel-go"]').click(); return new Promise(res => setTimeout(() => res(r.concat([S.form.ctx.y, S.form.ctx.m, document.activeElement && document.activeElement.dataset.f, /Rappel le lendemain/.test(document.querySelector('#sheetIn').innerText), /MODIFIER LE REVENU/.test(document.querySelector('#sheetIn').innerText)])), 200)); });
  ok('N_dernierJour', JSON.stringify(n8) === '[true,true,2026,12,"reel",true,true]', n8);
  errs.push(...P8.errs);
  ok('M_rappel', m5 === false && JSON.stringify(m6) === '[true,true,"ech",true,true,false]' && JSON.stringify(m7) === '[true,false,false]', { m5, m6, m7 });
  errs.push(...r5.errs, ...P6.errs, ...P7.errs);
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
