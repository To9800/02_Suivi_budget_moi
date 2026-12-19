// (9.123) Stats remises en ordre : anneau « sur 100 € » (Tout / Charges fixes / Courantes), abonnements, liste en € touchable,
// boutons d'année, mois touchable → Stats › Mois ; (9.125) vues Tout / Charges / Plaisir, barre « sur 100 € gagnés », courbe du cumul, bilans en bas d'Année et de Mois, Stats sans barre du haut
// Usage : node outils/tests/lot123.js <dossier de l'appli> [dossier captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const somme = a => a.reduce((t, x) => t + x, 0);
(async () => {
  const b = await chromium.launch(); const errs = [];
  // 2025 : Loyer 600, Courses 200, Sorties 80, Streaming 10 par mois ; 2026 (jusqu'au 15 décembre) : Loyer 600, Courses 200, Sorties 150, Streaming 10, + Loyer seul en 2025 d'une catégorie absente en 2026 (Bricoles 50 en 2025)
  const ex = []; for (const a of [2025, 2026]) for (let m = 1; m <= 12; m++) { const d = `${a}-${String(m).padStart(2, '0')}-05`;
    if (a === 2026 && m === 12) continue;
    ex.push([d, 'Loyer', 600], [d, 'Courses', 200], [d, 'Sorties', a === 2025 ? 80 : 150], [d, 'Streaming', 10]); if (a === 2025) ex.push([d, 'Bricoles', 50]); }
  const J = B.journal('2025-01-01', '2026-12-14', () => false, ex);
  const P = await B.page(b, '2026-12-15T12:00:00', J, {}, {}, []); errs.push(...P.errs);
  const vue = v => P.p.evaluate(v => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; S.anVue = v; rendre(true);
    const t = document.body.innerText.replace(/[  ]/g, ' '), bloc = (t.match(/OÙ PART L'ARGENT EN 2026[\s\S]*?(?:SUR 100 € GAGNÉS|EN EUROS)/) || [''])[0];
    const lignes = [...bloc.matchAll(/\n([^\n]+?)(?: essentiel)?\n(\d+) €(?:\n(\d+) €)?/g)].map(m => [m[1], +m[2], m[3] == null ? null : +m[3]]).filter(l => !/^[A-ZÉÈ ]+$/.test(l[0]));
    return { bloc, lignes, anneau: !!document.querySelector('svg[aria-label="Sur 100 € dépensés"]'), seg: [...document.querySelectorAll('.anpills [data-act="anvue"]')].map(x => x.textContent + (x.classList.contains('on') ? '*' : '')) }; }, v);
  // A : vue Tout = 3 familles qui font 100 ; plaisir = Sorties (150 / 960 = 16 %), l'an passé 80 / 940 ≈ 9 %
  const t = await vue('tout');
  const fam = Object.fromEntries(t.lignes.map(l => [l[0], l]));
  ok('A_tout', t.anneau && fam['Charges fixes'] && fam['Charges du quotidien'] && fam['Plaisir'] && somme(t.lignes.map(l => l[1])) === 100 && fam['Plaisir'][1] === 16 && somme(t.lignes.map(l => l[2])) === 100, t.lignes);
  if (CAP) { await P.p.evaluate(() => { const s = [...document.querySelectorAll('.sec')].find(x => /OÙ PART/.test(x.textContent)); s && s.scrollIntoView(); }); await P.p.screenshot({ path: CAP + '/tout.png' }); }
  // B (9.125) : vue Charges = Loyer + Courses (ne casse pas les séries) + Streaming (100), abonnements écrits
  const f = await vue('cha');
  const tf = await P.p.evaluate(() => document.body.innerText.replace(/[\u00a0\u202f]/g, ' '));
  ok('B_charges', f.lignes.map(l => l[0]).join() === 'Loyer,Courses,Streaming' && somme(f.lignes.map(l => l[1])) === 100 && /Abonnements : 110 € · 1 € sur 100 € dépensés/.test(tf.replace(/\n/g, ' ')), f);
  // C (9.125) : départ = Tout ; vue Plaisir = Sorties ; l'an passé compte aussi Bricoles (reste de l'an passé) ; plus de mot « essentiel »
  const c0 = await vue(undefined), c = await vue('pla');
  ok('C_plaisir', c0.seg.join() === 'TOUT*,CHARGES,PLAISIR' && c.lignes.map(l => l[0]).join() === 'Sorties,Autres' && somme(c.lignes.map(l => l[2])) === 100 && somme(c.lignes.map(l => l[1])) === 100 && !/essentiel/i.test(c.bloc + c0.bloc), { c0, c });
  if (CAP) { await P.p.evaluate(() => { const s = [...document.querySelectorAll('.sec')].find(x => /OÙ PART/.test(x.textContent)); s && s.scrollIntoView(); }); await P.p.screenshot({ path: CAP + '/courantes.png' }); }
  // D : liste en € touchable (›), ouvre la fiche
  const d = await P.p.evaluate(() => { const bt = document.querySelector('.sbar[data-act="fiche"]'); const fl = /›/.test(bt.textContent); bt.click(); return fl && S.form && S.form.mode === 'fiche'; });
  ok('D_liste', d, d);
  // E (9.126) : plateau flottant des années 2025 · 2026 (rien après l'année en cours)
  const e = await P.p.evaluate(() => { fermer(); S.anVue = 'cour'; rendre(true); const a = [...document.querySelectorAll('#plateau [data-act="an-y"]')].map(x => x.textContent); document.querySelector('[data-act="an-y"]').click(); const y1 = S.y; const a2 = [...document.querySelectorAll('#plateau [data-act="an-y"]')].map(x => x.textContent); return { a, y1, a2 }; });
  ok('E_annees', e.a.join() === '2025,2026' && e.y1 === 2025 && e.a2.join() === '2025,2026', e);
  // F : toucher un mois du graphique → Stats › Mois de ce mois (on reste dans Stats)
  const g = await P.p.evaluate(() => { S.y = 2026; rendre(true); document.querySelector('[data-act="gomois"][data-m="3"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); return { tab: S.tab, v: S.statsVue, m: S.m }; });
  ok('F_mois', g.tab === 'stats' && g.v === 'mois' && g.m === 3, g);
  // G (9.125) : la courbe du cumul revient, sa valeur écrite au bout ; « ? » à la place des textes d'explication
  const h = await P.p.evaluate(() => { S.statsVue = 'annee'; S.y = 2026; S.anVue = 'tout'; rendre(true); const sv = document.querySelector('svg[aria-label="Non dépensé par mois et cumul depuis janvier"]'), t = document.querySelector('#view').innerText;
    return { p: sv ? sv.querySelectorAll('path').length : -1, val: sv ? [...sv.querySelectorAll('text')].map(x => x.textContent).filter(x => /^[+−]/.test(x)) : [], q: document.querySelectorAll('#view .qi').length, txt: /Non dépensé » =|À passer en revue|Trait : ta moyenne|Exemple 20/.test(t) }; });
  ok('G_courbe', h.p >= 1 && h.val.length === 1 && h.q >= 4 && !h.txt, h);
  // J (utilisateur) : retour depuis Stats › Mois ouvert par le graphique → Stats › Année
  await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; rendre(true); document.querySelector('[data-act="gomois"][data-m="3"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); armerRetour(); });
  await P.p.evaluate(() => history.back()); await P.p.waitForTimeout(400);
  const jj = await P.p.evaluate(() => ({ tab: S.tab, v: S.statsVue }));
  ok('J_retour', jj.tab === 'stats' && jj.v === 'annee', jj);
  // K (code-donnees) : Stats › ‹ 2025, retour du téléphone → Accueil au mois en cours ; ‹ puis saisie = mois affiché
  await P.p.evaluate(() => { PILE.length = 0; S.tab = 'home'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; rendre(true); S.tab = 'stats'; rendre(true); document.querySelector('[data-act="an-y"]').click(); armerRetour(); }); // (9.143) arrivé de l'accueil
  await P.p.evaluate(() => history.back()); await P.p.waitForTimeout(400);
  const kk = await P.p.evaluate(() => { const a = { tab: S.tab, y: S.y, m: S.m, nav: !!S.navStats }; document.querySelector('[data-act="prev"]').click(); ouvrirSaisie(null); a.saisie = S.form.y + '-' + S.form.m; fermer(); return a; });
  ok('K_retourTel', kk.tab === 'home' && kk.y === 2026 && kk.m === 12 && !kk.nav && kk.saisie === '2026-11', kk);
  // H (9.125) : 3 onglets, bilans des années en bas d'Année, bilans des mois en bas de Mois, rien dans Progrès ; pas de barre du haut dans Stats
  const k = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; rendre(true); const seg = [...document.querySelectorAll('[data-act^="sv:"]')].map(x => x.textContent), tA = document.querySelector('#view').innerText, hd = getComputedStyle(document.querySelector('header')).display;
    S.statsVue = 'mois'; rendre(true); const tM = document.querySelector('#view').innerText;
    S.statsVue = 'progres'; rendre(true); const pt = [...document.querySelectorAll('.ptabs button')].map(x => x.textContent); S.tab = 'home'; rendre(); const hh = getComputedStyle(document.querySelector('header')).display; return { seg, an: /BILANS DES ANNÉES/.test(tA), mo: /BILANS DES MOIS/.test(tM), pt, hd, hh }; });
  ok('H_bilans', k.seg.join() === 'ANNÉE,MOIS,PROGRÈS' && k.an && k.mo && !k.pt.includes('BILANS') && k.hd === 'none' && k.hh !== 'none', k);
  // N (9.126) : plateau des mois (5 autour du mois choisi) dans Stats ; en quittant Stats, retour au mois en cours
  const nn = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'mois'; S.y = 2026; S.m = 12; rendre(true); const a = [...document.querySelectorAll('[data-act="mo-y"]')].map(x => x.textContent.trim());
    document.querySelector('[data-act="mo-y"][data-d="-1"]').click(); const m1 = S.m, t = /NOVEMBRE 2026/.test(document.querySelector('#view').innerText); document.querySelector('[data-act="tab:journal"]').click(); return { a, m1, t, y: S.y, m: S.m }; });
  ok('N_flechesMois', nn.a.join() === '‹,Oct.,Nov.,Déc.,Janv. 2027,Févr.,›' && nn.m1 === 11 && nn.t && nn.y === 2026 && nn.m === 12, nn);
  // I (avocat) : après un saut en 2025 dans Stats, « + » saisit au mois en cours et l'Accueil revient au mois en cours
  const i = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; rendre(true); document.querySelector('[data-act="an-y"]').click(); ouvrirSaisie(null); const f = { y: S.form && S.form.y, m: S.form && S.form.m }; fermer();
    document.querySelector('[data-act="tab:home"]').click(); return { f, y: S.y, m: S.m, tab: S.tab }; });
  ok('I_retourMois', i.y === 2026 && i.m === 12 && i.tab === 'home', i);
  // I2 (code-donnees 9.125) : Mois ‹ (novembre), Année ‹ 2025 puis › 2026, « + » → saisie au mois en cours et Accueil en décembre
  const i2 = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'mois'; S.y = 2026; S.m = 12; S.navStats = 0; rendre(true); document.querySelector('[data-act="mo-y"][data-d="-1"]').click();
    document.querySelector('[data-act="sv:annee"]').click(); document.querySelector('[data-act="an-y"][data-d="-1"]').click(); document.querySelector('[data-act="an-y"][data-d="1"]').click();
    ouvrirSaisie(null); const f = { y: S.form.y, m: S.form.m }; fermer(); document.querySelector('[data-act="tab:home"]').click(); return { f, y: S.y, m: S.m }; });
  ok('I2_flechesPuisSaisie', i2.f.y === 2026 && i2.f.m === 12 && i2.y === 2026 && i2.m === 12, i2);
  // Q (9.131, Théo) le camembert en haut d'Année et de Mois, le bilan plus bas ; glisser sur le camembert : Tout → Charges → Plaisir, ailleurs : change d'onglet
  const qq = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; S.anVue = 'tout'; rendre(true); const t = document.querySelector('#view').innerText, iO = t.indexOf("OÙ PART L'ARGENT"), iB = t.indexOf('2026 EN CHIFFRES'), iC = t.indexOf('COMPARAISON DES ANNÉES'), iG = t.indexOf('SUR 100 € GAGNÉS');
    S.statsVue = 'mois'; rendre(true); const tm = document.querySelector('#view').innerText, mO = tm.indexOf("OÙ PART L'ARGENT"), mB = tm.indexOf('DÉCEMBRE EN CHIFFRES'), mP = tm.indexOf('PAR CATÉGORIE');
    S.statsVue = 'annee'; S.anVue = 'tout'; rendre(true); const g = []; for (const k of [1, 1, 1, -1, 1, 1, 1, 1, -1, -1]) { glisserVers(k); g.push(S.statsVue[0] + ':' + S.anVue); } S.statsVue = 'annee'; S.anVue = 'tout';
    return { an: iO >= 0 && iO < iG && iG < iB && iB < iC, mo: mO >= 0 && mO < mP && mP < mB, g: g.join() }; });
  ok('Q_ordreGlisser', qq.an && qq.mo && qq.g === 'a:cha,a:pla,m:tout,a:pla,m:tout,m:cha,m:pla,p:tout,m:pla,m:cha', qq);
  // P (9.126, Théo) plateau : saut de 2 mois, seulement dans Année et Mois, jamais ailleurs ni sous la saisie ; bas de page dégagé
  const pp = await P.p.evaluate(() => { S.tab = 'stats'; S.statsVue = 'mois'; S.y = 2026; S.m = 12; S.navStats = 0; rendre(true); document.querySelector('#plateau [data-act="mo-y"][data-d="-2"]').click(); const r = { ym: S.y + '-' + S.m, nav: !!S.navStats, pad: document.body.classList.contains('avecplateau') };
    S.statsVue = 'progres'; rendre(true); r.prog = document.querySelector('#plateau').innerHTML; S.statsVue = 'mois'; rendre(true); ouvrirSaisie(null); r.sheet = getComputedStyle(document.querySelector('#plateau')).display; fermer();
    S.y = 2026; S.m = 12; S.tab = 'home'; rendre(); r.home = document.querySelector('#plateau').innerHTML; r.pad2 = document.body.classList.contains('avecplateau'); return r; });
  ok('P_plateau', pp.ym === '2026-10' && pp.nav && pp.pad && pp.prog === '' && pp.sheet === 'none' && pp.home === '' && !pp.pad2, pp);
  // O (9.126, Théo) toucher une part de l'anneau : dans TOUT, Plaisir ouvre la vue Plaisir ; dans Plaisir, une catégorie ouvre sa fiche
  const oo = await P.p.evaluate(() => { fermer(); S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.anVue = 'tout'; rendre(true); const b = [...document.querySelectorAll('button.lgann')].find(x => /Plaisir/.test(x.textContent)); b.click(); const v = S.anVue;
    const arc = document.querySelector('svg[aria-label="Sur 100 € dépensés"] circle[data-act="fiche"]'); arc.dispatchEvent(new MouseEvent('click', { bubbles: true })); const r = { v, fiche: S.form && S.form.mode === 'fiche' && S.form.cat }; fermer(); return r; });
  ok('O_toucherAnneau', oo.v === 'pla' && oo.fiche === 'Sorties', oo);
  // L (9.124) épargne sur 100 € gagnés (repère 20 €) : Livret A 400 € par mois de 2026 pour 2 000 € de salaire → 20 €, en rose ; (9.171) la barre est sous la liste et le TOTAL, avant « Mois par mois » (Année) / après le TOTAL (Mois)
  const lm = await P.p.evaluate(() => { for (let m = 1; m <= 11; m++) S.journal.push({ id: 'ep' + m, row: 2000 + m, y: 2026, m, mois: 'x', lib: 'Livret A', cat: 'Livret A', montant: 400, date: '2026-' + String(m).padStart(2, '0') + '-02' });
    memo = new Map(); S.tab = 'stats'; S.statsVue = 'annee'; S.y = 2026; S.m = 12; S.anVue = 'tout'; rendre(true); const tA = document.body.innerText.replace(/[\u00a0\u202f]/g, ' '), vertA = !!document.querySelector('.note b.c-ep'), ordA = (() => { const i = tA.indexOf('TOTAL'), k = tA.indexOf('SUR 100 € GAGNÉS'), j = tA.indexOf('MOIS PAR MOIS'); return i > 0 && k > i && j > k; })();
    S.statsVue = 'mois'; S.m = 11; rendre(true); const tM = document.body.innerText.replace(/[\u00a0\u202f]/g, ' '), ordM = (() => { const t = document.querySelector('.sbtot'), g = document.querySelector('.bgagn'); return !!t && !!g && !!(t.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING); })();
    return { ordA, ordM, a: (tA.match(/[^\n]*dépensés · [^\n]*mis de côté[^\n]*/) || [''])[0], vertA, barre: !!document.querySelector('.bgagn'), m: (tM.match(/[^\n]*mis de côté[^\n]*/) || [''])[0], titreM: /OÙ PART L'ARGENT EN NOVEMBRE/.test(tM), entete: /\nnov\.?\s*\n?oct/i.test(tM), anneauM: !!document.querySelector('svg[aria-label="Sur 100 € dépensés"]'), listeM: !!document.querySelector('[data-act="fiche"]') && /EN EUROS/.test(tM) }; });
  ok('L_epargne', /48 € dépensés · 20 € mis de côté 👏 · 32 € sur le compte/.test(lm.a) && lm.vertA && lm.ordA && lm.ordM && lm.barre && /20 € mis de côté/.test(lm.m) && !/\(novembre\)/.test(lm.m), lm);
  if (CAP) { await P.p.evaluate(() => { S.statsVue = 'annee'; S.y = 2026; S.m = 12; rendre(true); const g = document.querySelector('.bgagn'); g && g.scrollIntoView({ block: 'center' }); }); await P.p.waitForTimeout(300); await P.p.screenshot({ path: CAP + '/barre-annee.png' });
    await P.p.evaluate(() => { S.statsVue = 'mois'; S.m = 11; rendre(true); const g = document.querySelector('.bgagn'); g && g.scrollIntoView({ block: 'center' }); }); await P.p.waitForTimeout(300); await P.p.screenshot({ path: CAP + '/barre-mois.png' }); }
  ok('M_anneauMois', lm.titreM && lm.anneauM && !lm.listeM, lm);
  await b.close();
  for (const x in OK) console.log((OK[x] ? 'OK ' : 'NON ') + x + ' ' + JSON.stringify(R[x]).slice(0, 500));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
