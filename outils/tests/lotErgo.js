// (9.87) Ergonomie : ticket « ARGENT RESTANT », budgets restés à leur place, Journal trié par date,
// boutons de la tirelire, 5 dernières lignes + « Voir les N lignes », fiche Prévu (montant et lien), options de la saisie.
// Usage : node outils/tests/lotErgo.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
B.CATS.push({ ligne: 20, nom: "Retraits d'épargne", groupe: 'Épargne', type: 'Retrait', budget: null, suivi: '' });
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch();
  const extra = [];
  for (let i = 1; i <= 8; i++) extra.push(['2026-11-' + String(i + 1).padStart(2, '0'), 'Livret A', 10 * i, { lib: 'Livret A · Japon' }]);
  const ech = [{ ligne: 5, lib: 'Loyer', cat: B.CATS.find(c => c.type === 'Dépense').nom, montant: 500, freq: 'Mensuel', jour: 3, f: 1, g: 12, h: null, i: null, pause: false }];
  const prefs = { tirelires: [{ n: 'Japon', o: 2000, d: '2027-06', c: '2026-11', f: false }] };
  const { p, errs } = await B.page(b, '2026-12-09T13:30:00', B.journal('2026-11-01', '2026-12-09', () => false, extra), prefs, {}, ech);
  if (SHOTS) await p.setViewportSize({ width: 390, height: 844 });
  // A : ticket « ARGENT RESTANT », budgets toujours après le ticket
  const acc = await p.evaluate(() => document.querySelector('main, #app, body').innerText);
  const iT = acc.indexOf('TICKET DU MOIS'), iB = acc.indexOf('MES BUDGETS');
  ok('A_ticketEtBudgets', /ARGENT RESTANT/.test(acc.slice(iT, iT + 600)) && iT >= 0 && iB > iT, { iT, iB });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/accueil.png', fullPage: true });
  // B : Journal d'un mois trié par date (une ligne saisie après mais datée avant reste en dessous)
  const ord = await p.evaluate(() => { S.journal.push({ id: 'x1', row: 9999, y: 2026, m: 12, date: '2026-12-01', lib: 'Tardif', cat: S.journal[0].cat, montant: 3 }); S.y = 2026; S.m = 12;
    return lignesMois().map(x => x.e.date || ''); });
  ok('B_journalParDate', ord.length > 2 && ord.every((d, i) => i === 0 || (ord[i - 1] || '') >= d), { ord: ord.slice(0, 12) });
  // B2 : lignes en attente en haut, ligne « mois prochain » (datée du mois d'avant) rangée au 1er (9.88), sans date en bas, rien perdu ; recherche toutes années triée
  const b2 = await p.evaluate(() => { const c = S.journal[0].cat, L = [{ id: 'p1', row: null, pending: true, date: '2026-12-09', lib: 'PENDAUJ' }, { id: 'p2', row: null, pending: true, date: '2026-12-02', lib: 'PENDAVANT' }, { id: 'p3', row: 3, date: null, lib: 'SANSDATE' }, { id: 'p4', row: null, pending: true, date: '2026-11-28', lib: 'MOISSUIV' }];
    L.forEach(x => S.journal.push(Object.assign({ y: 2026, m: 12, cat: c, montant: 5 }, x))); S.journal.push({ id: 'v1', row: 5, y: 2025, m: 3, date: '2025-03-04', lib: 'Zorglub ancien', cat: c, montant: 2 }, { id: 'v2', row: 6, y: 2026, m: 12, date: '2026-12-05', lib: 'Zorglub récent', cat: c, montant: 2 });
    S.filtre.q = ''; const l = lignesMois(), ids = l.map(x => x.e.id), n = S.journal.filter(e => !e.deleted && e.y === 2026 && e.m === 12 && okFiltre(e.cat)).length;
    S.filtre.q = 'zorglub'; const q = lignesMois().map(x => x.e.y); S.filtre.q = '';
    return { n, nl: l.length, uniq: new Set(ids).size === ids.length, haut: l[0].e.lib, dernier: l[l.length - 1].e.lib, apres: l.slice(l.findIndex(x => x.e.lib === 'MOISSUIV') + 1, -1).map(x => x.e.date), avant: l.slice(0, l.findIndex(x => x.e.lib === 'MOISSUIV')).map(x => x.e.date), q }; });
  ok('B2_journalCasLimites', b2.n === b2.nl && b2.uniq && b2.haut === 'PENDAUJ' && b2.dernier === 'SANSDATE' && b2.apres.every(d => d === '2026-12-01') && b2.avant.every(d => d >= '2026-12-01') && b2.q.join() === '2026,2025', b2);
  // C : tirelire : 3 gros boutons, explication visible, « Comptent » dans le « ? », 5 lignes puis « Voir les 8 lignes »
  await p.evaluate(() => { S.tirTout = false; S.form = { mode: 'tirdetail', n: 'Japon' }; rendreForm(); ouvrirSheet(); });
  const td = await p.evaluate(() => { const bs = ['tir-verser', 'tir-retirer', 'tir-depenser'].map(a => document.querySelector(`#sheetIn [data-act="${a}"]`).getBoundingClientRect().height);
    const t = document.querySelector('#sheetIn').innerText; return { bs, expl: /Retirer = remettre sur ton compte/.test(t), comptent: /Comptent :/.test(t), info: !!INFOS.tirLignes && /Comptent/.test(INFOS.tirLignes[1]),
      lignes: document.querySelectorAll('#sheetIn [data-act="tir-ligne"]').length, voir: (document.querySelector('#sheetIn [data-act="tir-tout"]') || {}).innerText }; });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/tirelire.png', fullPage: true });
  await p.evaluate(() => document.querySelector('#sheetIn [data-act="tir-tout"]').click());
  const tout = await p.evaluate(() => [document.querySelectorAll('#sheetIn [data-act="tir-ligne"]').length, document.querySelector('#sheetIn [data-act="tir-tout"]').innerText]);
  ok('C_tirelire', td.bs.every(h => h >= 44) && td.expl && !td.comptent && td.info && td.lignes === 5 && /Voir les 8 lignes/.test(td.voir) && tout[0] === 8 && /moins/.test(tout[1]), { td, tout });
  // D : fiche Prévu d'une ligne existante : « MONTANT », avertissement mois passés, lien vers « LE MONTANT CHANGE POUR DE BON »
  await p.evaluate(() => { fermer(); ouvrirEch(S.data.echeancier[0]); });
  const fp = await p.evaluate(() => { const t = document.querySelector('#sheetIn').innerText; return { habituel: /CHANGE TOUS LES MOIS/.test(t), passe: /modifie aussi les mois passés/.test(t), lien: !!document.querySelector('[data-act="vers-nouv"]'), cible: !!document.getElementById('nouvpour') }; });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/prevu.png' });
  await p.evaluate(() => document.querySelector('[data-act="vers-nouv"]').click()); await p.waitForTimeout(700);
  const vis = await p.evaluate(() => { const r = document.getElementById('nouvpour').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; });
  // nouvelle ligne : pas d'avertissement
  const neu = await p.evaluate(() => { fermer(); ouvrirEch(null); return /mois passés/.test(document.querySelector('#sheetIn').innerText); });
  ok('D_fichePrevu', !fp.habituel && fp.passe && fp.lien && fp.cible && vis && !neu, { fp, vis, neu });
  // E (9.90) : saisie DÉPENSE : une seule ligne « Payé pour d'autres » | « Espèces » (pointillés) ; retrait seulement avec Espèces ; retrait noté → retour à la dépense
  await p.evaluate(() => { fermer(); ouvrirSaisie(null); S.form.type = 'Dépense'; rendreForm(); });
  const op = await p.evaluate(() => { const a = document.querySelector('#sheetIn [data-act="partage"]'), e = document.querySelector('#sheetIn [data-act="esp"]'), ra = a.getBoundingClientRect(), re = e.getBoundingClientRect();
    return { memeLigne: Math.abs(ra.top - re.top) < 2, ordre: ra.left < re.left, dash: getComputedStyle(e).borderStyle, retrait: !!document.querySelector('#sheetIn [data-act="ret-go"]'), optl: !!document.querySelector('#sheetIn .optl') }; });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/saisie.png' });
  await p.evaluate(() => { S.form.montant = '15'; S.form.cat = cats().find(c => VAR.includes(c.groupe) && c.type === 'Dépense').nom; document.querySelector('#sheetIn [data-act="esp"]').click(); });
  const avec = await p.evaluate(() => ({ lien: !!document.querySelector('#esphint [data-act="ret-go"]'), txt: document.querySelector('#esphint').innerText }));
  if (SHOTS) await p.screenshot({ path: SHOTS + '/saisie-especes.png' });
  await p.evaluate(() => document.querySelector('#esphint [data-act="ret-go"]').click());
  const sol = await p.evaluate(() => S.form.mode);
  await p.evaluate(() => { const i = document.getElementById('rm'); i.value = '50'; i.dispatchEvent(new Event('input', { bubbles: true })); S.form.rm = '50'; document.querySelector('#sheetIn [data-act="ret-ok"]').click(); });
  const ret = await p.evaluate(() => ({ mode: S.form && S.form.mode, montant: S.form && S.form.montant, esp: S.form && S.form.especes, poche: etatEspeces().esp }));
  const croix = await p.evaluate(() => { document.querySelector('#esphint [data-act="ret-go"]').click(); const back = !!document.querySelector('#sheetIn .shead .back'); fermer(); const r = { mode: S.form && S.form.mode, montant: S.form && S.form.montant, back, reste: S.retourSaisie }; return r; });
  R.croix = croix; if (!(croix.mode === 'add' && croix.montant === '15' && !croix.back && !croix.reste)) OK.E_croix = false; else OK.E_croix = true;
  ok('E_options', op.memeLigne && op.ordre && /dashed/.test(op.dash) && !op.retrait && !op.optl && avec.lien && sol === 'solde' && ret.mode === 'add' && ret.montant === '15' && ret.esp === true && ret.poche >= 50, { op, avec, sol, ret });
  // F (9.91) : échelle des graphiques, part d'un abonnement, comparaison des années, phrase sous les budgets
  await p.evaluate(() => { fermer(); S.tab = 'home'; rendre(); });
  const touche = await p.evaluate(() => /Dépenses courantes [^/\n]+ \/ [^·\n]+ · /.test(document.body.innerText) && !/Touche un budget pour voir son détail/.test(document.body.innerText) && /Touche un budget pour voir ses lignes/.test(INFOS.budgets[1]));
  const ab = await p.evaluate(async () => {
    const e = S.data.echeancier[0]; enregistrerPartAbo('', 'Inconnu', 5); enregistrerPartAbo('', e.lib, 100);
    const lm = moisAnnee(S.y); const g1 = graphMois(lm), g2 = graphEpargne(lm);
    return { axe1: (g1.match(/class="axe"/g) || []).length, axe2: (g2.match(/class="axe"/g) || []).length, part: partAbo(e), inc: prefEnvies().ab.Inconnu, pasA: pasAxe(1500), k: [kEur(500), kEur(1500), kEur(-500), kEur(2000)].join('|') };
  });
  await p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; rendre(); });
  if (SHOTS) await p.screenshot({ path: SHOTS + '/stats-annee.png', fullPage: true });
  ok('F_echelle', touche && ab.axe1 >= 3 && ab.axe2 >= 2 && ab.part === 100 && ab.inc === undefined && ab.pasA === 500 && ab.k === '500|1,5k|−500|2k', { touche, ab });
  // G (9.91) : « ma part » par le vrai chemin de la fiche Prévu
  const g = await p.evaluate(() => {
    const st = prefEnvies(); st.pn = ['Max']; setPref('envies', st);
    const x = { id: 'abo1', ligne: 9, srv: null, lib: 'Canal+', cat: 'Streaming', montant: 15.99, freq: 'Mensuel', jour: 5, f: 1, g: 12, h: null, i: null, pause: false };
    S.data.echeancier.push(x);
    const save = part => { ouvrirEch(x); S.form.part = part; enregistrerEch(false); const err = (document.querySelector('#ferr') || {}).textContent || ''; const ab = JSON.stringify(prefEnvies().ab); fermer(); return { err, ab }; };
    const r = {};
    r.a = save('8,5'); ouvrirEch(x); r.relu = S.form.part; fermer();
    r.b = save('15,99'); r.c = save('abc');
    ouvrirEch(x); S.form.lib = 'Canal Plus'; S.form.part = '8,5'; enregistrerEch(false); fermer(); r.d = JSON.stringify(prefEnvies().ab);
    memoNom('Léa'); r.e = JSON.stringify(prefEnvies().ab); r.pn = prefEnvies().pn.join(',');
    r.f = save('');
    save('6'); ouvrirEch(x); S.form.arm = true; document.querySelector('#sheetIn [data-act="ech-del"]').click(); r.g = JSON.stringify(prefEnvies().ab);
    return r;
  });
  ok('G_partFiche', g.a.ab === '{"Loyer":100,"Canal+":8.5}' && g.relu === '8,5' && /plus petite/.test(g.b.err) && g.b.ab === g.a.ab && /tape un montant/.test(g.c.err) && g.c.ab === g.a.ab
    && g.d === '{"Loyer":100,"Canal Plus":8.5}' && g.e === g.d && /Max/.test(g.pn) && g.f.ab === '{"Loyer":100}' && g.g === '{"Loyer":100}', g);
  // H (9.92) : Journal filtré = récap de l'année par mois ; abonnements en cours / terminés ; % vs moyenne dans le mois
  const hh = await p.evaluate(() => {
    const cat = S.journal.find(e => !e.deleted && e.y === 2026 && e.m === 11 && (catMap()[e.cat] || {}).type === 'Dépense').cat;
    S.y = 2026; S.m = 12; S.filtre = { cat, q: '', grp: null }; S.tab = 'journal'; rendre();
    window.scrollTo(0, document.querySelector('#liste').offsetTop - 80);
    const t = document.querySelector('#liste').innerText, n = S.journal.filter(e => !e.deleted && e.y === 2026 && e.cat === cat).length;
    const j = { tot: /TOTAL SAISI 2026/.test(t), nov: /NOVEMBRE/.test(t), dec: /DÉCEMBRE/.test(t), jan: /JANVIER/.test(t), lignes: document.querySelectorAll('#liste .jl').length, n, ordre: t.indexOf('DÉCEMBRE') < t.indexOf('NOVEMBRE') };
    S.data.echeancier.push({ id: 'ab-f', ligne: 30, srv: null, lib: 'Vieux abo', cat: 'Streaming', montant: 9.99, freq: 'Mensuel', jour: 3, f: 1, g: 6, h: 2026, i: 2026, pause: false },
      { id: 'ab-c', ligne: 31, srv: null, lib: 'YouTube Famille', cat: 'Streaming', montant: 29.99, freq: 'Mensuel', jour: 3, f: 1, g: 12, h: 2026, i: null, pause: false });
    enregistrerPartAbo('', 'YouTube Famille', 5);
    S.filtre = { cat: null, q: '', grp: null }; S.tab = 'stats'; S.statsVue = 'annee'; rendre();
    const sec = () => { const x = document.body.innerText, i = x.indexOf('MES ABONNEMENTS'); return x.slice(i, i + 700); };
    const a1 = sec(); document.querySelector('[data-act="abo-finis"]').click(); const a2 = sec();
    S.statsVue = 'mois'; S.y = 2026; S.m = 11; rendre(); const mo = document.body.innerText;
    return { j, a1, a2, pctMois: /VS TA MOYENNE/.test(mo) && /[+−-]\d+ %/.test(mo.slice(mo.indexOf('PAR CATÉGORIE'))) };
  });
  if (SHOTS) { await p.evaluate(() => { while (S.form) fermer(); S.statsVue = 'mois'; S.m = 11; rendre(); }); await p.screenshot({ path: SHOTS + '/mois.png', fullPage: true }); await p.evaluate(() => { S.filtre = { cat: S.journal.find(e => e.y === 2026 && e.m === 11 && (catMap()[e.cat] || {}).type === 'Dépense').cat, q: '', grp: null }; S.tab = 'journal'; rendre(); }); await p.screenshot({ path: SHOTS + '/recap.png', fullPage: true }); await p.evaluate(() => { S.filtre = { cat: null, q: '', grp: null }; S.tab = 'stats'; S.statsVue = 'annee'; rendre(); }); await p.evaluate(() => { const e = [...document.querySelectorAll('.sec')].find(x => /ABONNEMENTS/.test(x.innerText)); scrollTo(0, e.offsetTop - 60); }); await p.screenshot({ path: SHOTS + '/abos.png' }); }
  ok('H_recapEtAbos', hh.j.tot && hh.j.nov && hh.j.dec && !hh.j.jan && hh.j.ordre && hh.j.lignes === hh.j.n
    && /TA PART/.test(hh.a1) && /YouTube Famille/.test(hh.a1) && /5,00 €\/mois/.test(hh.a1) && /sur 29,99/.test(hh.a1) && !/Vieux abo/.test(hh.a1) && /Terminés en 2026 : 1/.test(hh.a1)
    && /Vieux abo/.test(hh.a2) && hh.pctMois, hh);
  // I (9.93) : revue de Stats
  const ii = await p.evaluate(() => {
    while (S.form) fermer();
    const r = {};
    r.alerte = alertes().filter(a => /YouTube Famille/.test(a.txt)).map(a => a.txt);
    const ma = moisAnnee(2026); r.decPale = ma[11].reel === false && ma[10].reel === true;
    S.y = 2026; S.m = 12; S.tab = 'stats'; S.statsVue = 'annee'; rendre(); const an = document.body.innerText;
    r.motND = /NON DÉPENSÉ CHAQUE MOIS/.test(an) && !/CE QUI RESTE/.test(an); r.moisTermines = /Mois terminés seulement : de janvier à fin novembre/.test(an);
    S.statsVue = 'mois'; rendre(); const mo = document.body.innerText; r.memeDate = /VS NOVEMBRE AU 9/.test(mo) && /mois pas fini/.test(mo);
    r.fix = !!document.querySelector('[data-act="mois-fix"]'); document.querySelector('[data-act="mois-fix"]').click(); r.fixOuvert = /CHARGES ET ABONNEMENTS ▴/.test(document.body.innerText);
    const cat = S.journal.find(e => e.y === 2026 && e.m === 11 && estCourante(e.cat)).cat;
    document.querySelector(`[data-act="fiche"][data-cat="${cat}"]`).click();
    const fi = document.querySelector('#sheetIn').innerText; r.fiche = !/PLUS GROSSES LIGNES/.test(fi) && /MOYENNE \(\d+ MOIS\)/.test(fi) && /VOIR TOUTES LES LIGNES DE 2026/.test(fi);
    r.ficheMoy = (moyCat(cat, 12) || {}).v; r.ficheTxt = fi.slice(0, 300); fermer();
    r.defi = msgDefiFerme(12);
    return r;
  });
  ok('I_revueStats', !ii.alerte.length && ii.decPale && ii.motND && ii.moisTermines && ii.memeDate && ii.fix && ii.fixOuvert && ii.fiche && ii.defi === 'Prochain : du 1er au 5 janvier', ii);
  // J (9.107) budget annuel : mini-jauge du mois = dépensé ce mois / (annuel ÷ 12), orange au-dessus, jamais rouge
  const jj = await p.evaluate(() => ({ a: jaugeMois({ annuel: 960, mois: 30 }), b: jaugeMois({ annuel: 960, mois: 100 }), c: jaugeMois({ annuel: 0, mois: 5 }) }));
  ok('J_jaugeMoisAnnuel', /width:37\.5%/.test(jj.a) && !/haut/.test(jj.a) && /width:100%/.test(jj.b) && /mjg haut/.test(jj.b) && jj.c === '', jj);
  console.log(JSON.stringify(R, null, 1));
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC');
  console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune');
  await b.close();
})();
