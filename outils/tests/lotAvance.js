// (9.100) Revenu du mois prochain reçu en avance : « sur tes comptes » monte dès le jour reçu, le budget le compte toujours le mois suivant
// Usage : node outils/tests/lotAvance.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const ech = [{ ligne: 5, lib: 'Salaire Boulot', cat: 'Salaire', montant: 1800, freq: 'Mensuel', jour: 1, f: 1, g: 12, h: null, i: null, pause: false },
  { ligne: 6, lib: 'Netflix', cat: 'Streaming', montant: 13.49, freq: 'Mensuel', jour: 14, f: 1, g: 12, h: null, i: null, pause: false }];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const J = B.journal('2026-11-01', '2026-12-15', () => false);
  const { p, errs: e1, PRF } = await B.page(b, '2026-12-15T10:00:00', J, {}, { msJours: 31 }, ech); errs.push(...e1); // (9.125) « Compter pour » tout le mois : réglage à part
  const etat = () => p.evaluate(() => { fermer(); S.tab = 'home'; S.y = 2026; S.m = 12; S.jmode = 'solde'; memo = new Map(); rendre(true); const bl = bilan(2026, 12);
    return { big: +document.querySelector('#big').dataset.v, lbl: document.querySelector('.gauge .lbl').innerText, restant: bl.restant, fin: bl.fin, sc: soldeCalcule(2026, 12), cb: (courbeSolde() || {}).pts ? courbeSolde().pts[0].s : null, cJan: calc(2027, 1).restant }; });
  const av = await etat();
  const ouvrir = () => p.evaluate(() => { ouvrirEch(S.data.echeancier.find(x => x.lib === 'Salaire Boulot'), true); ouvrirSheet(); return document.querySelector('#sheetIn').innerText; });
  const t = await ouvrir();
  ok('A0_replie', /Salaire de janvier déjà reçu \? ›/.test(t) && !/C'EST REÇU/.test(t), t.slice(0, 600));
  await p.click('[data-act="sav-open"]'); const ta = await p.evaluate(() => document.querySelector('#sheetIn').innerText);
  ok('A_bloc', /SALAIRE DE JANVIER REÇU EN AVANCE \?/.test(ta) && /15 décembre/.test(ta) && /C'EST REÇU LE 15 DÉCEMBRE/.test(ta), ta.slice(0, 900));
  const tn = await p.evaluate(() => { ouvrirEch(S.data.echeancier.find(x => x.lib === 'Netflix'), true); rendreForm(); return document.querySelector('#sheetIn').innerText; });
  ok('A2_pasPourUnPrelevement', !/REÇU EN AVANCE/.test(tn), '');
  await ouvrir(); await p.click('[data-act="sav-open"]');
  await p.click('[data-act="sav-j"][data-d="-1"]');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/avance-fiche.png' });
  await p.click('[data-act="sav-ok"]'); await p.waitForTimeout(400);
  const ap = await etat();
  if (SHOTS) await p.screenshot({ path: SHOTS + '/avance-accueil.png' });
  const sa = (PRF.envies || {}).sa || [];
  ok('B_enregistre', sa.length === 1 && sa[0].m === '2027-01' && sa[0].d === '2026-12-14' && sa[0].v === 1800, sa);
  const cbTxt = await p.evaluate(() => document.querySelector('.pbas') ? document.querySelector('.pbas').innerText : '');
  ok('C2_courbe', /sans 1.800.€ reçus en avance pour janvier/.test(cbTxt), cbTxt);
  ok('C_surTesComptes', Math.abs(ap.big - av.big - 1800) < 0.01 && /dont 1.800.€ reçus en avance pour janvier/.test(ap.lbl), { av: av.big, ap: ap.big, lbl: ap.lbl });
  ok('D_restePareil', ap.restant === av.restant && ap.fin === av.fin && ap.sc === av.sc && ap.cb === av.cb && ap.cJan === av.cJan, { av, ap });
  // L : épargne comptée pour janvier : bouton dispo dès le salaire noté (le 15), « sur tes comptes » la retire tout de suite
  const L = await p.evaluate(() => { ouvrirSaisie(null); S.form.type = 'Épargne'; rendreForm(); const chip = !!document.querySelector('[data-act="mois-suiv"]'); fermer();
    S.journal.push({ id: 'tL', row: null, mois: 'Janvier 2027', lib: 'Livret A', cat: 'Livret A', montant: 200, date: '2026-12-15', y: 2027, m: 1, srv: 1 }); memo = new Map();
    S.tab = 'home'; S.y = 2026; S.m = 12; S.jmode = 'solde'; rendre(true); const r = { chip, big: +document.querySelector('#big').dataset.v, lbl: document.querySelector('.gauge .lbl').innerText, tot: avanceTotal(), restant: bilan(2026, 12).restant };
    S.journal = S.journal.filter(e => e.id !== 'tL'); memo = new Map(); rendre(true); return r; });
  ok('L_epargneAnticipee', L.chip && Math.abs(L.big - (ap.big - 200)) < 0.01 && /dont 1.800.€ reçus en avance · 200.€ mis de côté pour janvier/.test(L.lbl) && Math.abs(L.tot - 1600) < 0.01 && L.restant === ap.restant, { L, ap: ap.big });
  const so = await p.evaluate(() => { ouvrirSolde ? ouvrirSolde() : null; return { deja: S.form.salDeja, sal: salaireDejaLa(), txt: document.querySelector('#sheetIn').innerText }; }).catch(e => ({ err: e.message }));
  ok('E_controleSolde', /dont 1.800.€ reçus en avance pour janvier/.test(so.txt || '') && so.deja === true && Math.abs(so.sal - 1800) < 0.01 && /Mon salaire reçu en avance \(1.800.€\) est déjà sur le compte/.test(so.txt || ''), so);
  // F : annuler puis montant différent → écart noté en janvier, au 1er
  const t2 = await ouvrir(); await p.click('[data-act="sav-x"]'); await p.waitForTimeout(200); await p.click('[data-act="sav-open"]');
  const apx = await p.evaluate(() => [prefEnvies().sa.length, avanceTotal()]);
  await p.fill('[data-f="savV"]', '1742.4');
  const f = await p.evaluate(() => { okAvance(); const e = S.journal.filter(x => /^Écart Salaire Boulot/.test(x.lib)); return { e: e.map(x => [x.montant, x.date, x.mois]), tot: avanceTotal(), cJan: calc(2027, 1).restant }; });
  ok('F_montantDifferent', /REÇU EN AVANCE ✓/.test(t2) && /✓ Reçu le/.test(t2) && apx[0] === 0 && apx[1] === 0 && f.e.length === 1 && Math.abs(f.e[0][0] + 57.6) < 0.001 && f.e[0][1] === '2027-01-01' && /Janvier 2027/.test(f.e[0][2]) && Math.abs(f.tot - 1742.4) < 0.01 && Math.abs(av.cJan - f.cJan - 57.6) < 0.01, { t2: t2.slice(0, 300), apx, f, cJan: av.cJan });
  const j = await p.evaluate(() => { const x = S.data.echeancier.find(z => z.lib === 'Salaire Boulot'); ouvrirEch(x, true); S.form.savOpen = true; rendreForm(); annulerAvance(); return { e: S.journal.filter(z => !z.deleted && /^Écart Salaire Boulot/.test(z.lib)).length, cJan: calc(2027, 1).restant }; });
  ok('J_annulerRetireEcart', j.e === 0 && Math.abs(j.cJan - av.cJan) < 0.01, { j, cJan: av.cJan });
  // N (9.103) : reçu en avance 1 742,40 puis « le montant change pour de bon » dès janvier → l'écart suit, rien compté deux fois
  const N = await p.evaluate(() => { const sv = JSON.stringify([S.data.echeancier, S.journal, S.data.prefs.envies, S.queue]); const ecs = () => S.journal.filter(z => !z.deleted && z.y === 2027 && z.m === 1 && /^Écart Salaire Boulot/.test(z.lib)).map(z => z.montant);
    let x = S.data.echeancier.find(z => z.lib === 'Salaire Boulot'); ouvrirEch(x, true); S.form.savOpen = true; S.form.savJ = S.form.savJ || 14; S.form.savV = '1742,4'; okAvance();
    const e0 = ecs(); ouvrirEch(x, true); S.form.nouv = '1750'; S.form.ny = 2027; S.form.nm = 1; nouveauMontant(); memo = new Map();
    const e1 = ecs(), c1 = calc(2027, 1).restant, nb = S.data.echeancier.filter(z => z.lib === 'Salaire Boulot').length;
    const y = S.data.echeancier.find(z => z.lib === 'Salaire Boulot' && z.h === 2027); ouvrirEch(y, true); S.form.montant = '1742,4'; rendreForm(); enregistrerEch(); memo = new Map();
    const e2b = ecs(), c2 = calc(2027, 1).restant, cDec = calc(2026, 12).restant, sa = prefEnvies().sa.map(a => [a.l, a.v, !!a.e]);
    const r = { e0, e1, c1, nb, e2b, c2, cDec, sa, tot: avanceTotal() }; [S.data.echeancier, S.journal, S.data.prefs.envies, S.queue] = JSON.parse(sv); memo = new Map(); return r; });
  const O = await p.evaluate(() => { const sv = JSON.stringify([S.data.echeancier, S.journal, S.data.prefs.envies, S.queue]); const ecs = () => S.journal.filter(z => !z.deleted && z.y === 2027 && z.m === 1 && /^Écart Salaire/.test(z.lib)).map(z => [z.lib, z.montant]);
    let x = S.data.echeancier.find(z => z.lib === 'Salaire Boulot'); ouvrirEch(x, true); S.form.savOpen = true; S.form.savJ = S.form.savJ || 14; S.form.savV = '1742,4'; okAvance();
    ouvrirEch(x, true); S.form.lib = 'Salaire Société'; enregistrerEch(); ouvrirEch(x, true); enregistrerEch(); const ren = [ecs(), prefEnvies().sa.map(a => a.l)];
    ouvrirEch(x, true); enregistrerEch(true); const stop = ecs(); [S.data.echeancier, S.journal, S.data.prefs.envies, S.queue] = JSON.parse(sv); memo = new Map(); return { ren, stop }; });
  ok('O_renommerPuisArreter', O.ren[0].length === 1 && O.ren[0][0][0] === 'Écart Salaire Société janv.' && Math.abs(O.ren[0][0][1] + 57.6) < 0.001 && O.ren[1][0] === 'Salaire Société' && O.stop.length === 0, O);
  // R (9.106, code-donnees) : interrupteur coupé après une avance → renommer puis changer le montant pour de bon : l'écart lié suit toujours
  const Rr = await p.evaluate(() => { const sv = JSON.stringify([S.data.echeancier, S.journal, S.data.prefs.envies, S.queue]); const ecs = () => S.journal.filter(z => !z.deleted && z.y === 2027 && z.m === 1 && /^Écart Salaire/.test(z.lib)).map(z => [z.lib, z.montant]);
    let x = S.data.echeancier.find(z => z.lib === 'Salaire Boulot'); ouvrirEch(x, true); S.form.savOpen = true; S.form.savJ = S.form.savJ || 14; S.form.savV = '1742,4'; okAvance();
    LS.set('avanceOn', false); S.queue = [];
    ouvrirEch(x, true); S.form.lib = 'Salaire X'; enregistrerEch(); memo = new Map(); const ren = ecs(), sa1 = prefEnvies().sa.map(a => a.l), q = S.queue.map(o => o.op);
    x = S.data.echeancier.find(z => z.lib === 'Salaire X'); ouvrirEch(x, true); S.form.nouv = '1742,4'; S.form.ny = 2027; S.form.nm = 1; nouveauMontant(); memo = new Map();
    const apres = ecs(), e = prefEnvies().sa.map(a => !!a.e); LS.del('avanceOn'); [S.data.echeancier, S.journal, S.data.prefs.envies, S.queue] = JSON.parse(sv); memo = new Map(); return { ren, sa1, q, apres, e }; }).catch(e => ({ err: String(e) }));
  ok('R_coupeRenommerMontant', !Rr.err && Rr.ren.length === 1 && Rr.ren[0][0] === 'Écart Salaire X janv.' && Rr.sa1[0] === 'Salaire X' && Rr.q.includes('update') && Rr.apres.length === 0 && Rr.e.every(v => !v), Rr);
  // P (code-donnees) : après relecture du fichier, l'écart a un nouvel id (« r<ligne> ») : il est retrouvé par son libellé
  const P = await p.evaluate(() => { const sv = JSON.stringify([S.data.echeancier, S.journal, S.data.prefs.envies, S.queue]); const ecs = () => S.journal.filter(z => !z.deleted && z.y === 2027 && z.m === 1 && /^Écart Salaire/.test(z.lib)).map(z => z.montant);
    const relu = () => { S.journal = S.journal.filter(z => !z.deleted); const le = S.journal.find(z => /^Écart Salaire/.test(z.lib) && z.y === 2027); if (le) { le.id = 'r900'; le.row = 900; le.srv = pick(le); le.pending = false; } S.queue = []; memo = new Map(); };
    const x = S.data.echeancier.find(z => z.lib === 'Salaire Boulot'), cJ0 = calc(2027, 1).restant;
    ouvrirEch(x, true); S.form.savOpen = true; S.form.savJ = S.form.savJ || 14; S.form.savV = '1742,4'; okAvance(); relu();
    ouvrirEch(x, true); S.form.montant = '1750'; rendreForm(); enregistrerEch(); const a1 = ecs(), q1 = S.queue.map(o => o.op + ':' + o.id); memo = new Map();
    ouvrirEch(x, true); S.form.montant = '1742,4'; rendreForm(); enregistrerEch(); const a2 = ecs(); memo = new Map();
    ouvrirEch(x, true); S.form.montant = '1800'; rendreForm(); enregistrerEch(); S.queue = []; memo = new Map();
    ouvrirEch(x, true); S.form.savOpen = true; S.form.savV = '1742,4'; okAvance(); relu(); ouvrirEch(x, true); enregistrerEch(true); memo = new Map();
    const r = { a1, q1, a2, a3: ecs(), d: Math.round((cJ0 - calc(2027, 1).restant) * 100) / 100 }; [S.data.echeancier, S.journal, S.data.prefs.envies, S.queue] = JSON.parse(sv); memo = new Map(); return r; });
  ok('P_apresRelecture', P.a1.length === 1 && Math.abs(P.a1[0] + 7.6) < 0.001 && P.q1.includes('update:r900') && !P.q1.some(q => q.startsWith('add:')) && P.a2.length === 0 && P.a3.length === 0 && Math.abs(P.d - 1800) < 0.01, P);
  ok('N_montantChangePourDeBon', N.e0.length === 1 && Math.abs(N.e0[0] + 57.6) < 0.001 && N.e1.length === 1 && Math.abs(N.e1[0] + 7.6) < 0.001 && N.nb === 2 && Math.abs(N.c1 - (av.cJan - 57.6)) < 0.01
    && N.e2b.length === 0 && Math.abs(N.c2 - (av.cJan - 57.6)) < 0.01 && Math.abs(N.tot - 1742.4) < 0.01, { N, cJan: av.cJan });
  const M = await p.evaluate(() => { const p0 = prefEnvies(); const p = prefEnvies(); p.sa = []; S.data.prefs.envies = p;
    ouvrirSaisie(null); S.form.type = 'Épargne'; rendreForm(); const chipM = !!document.querySelector('[data-act="mois-suiv"]'); fermer();
    S.journal.push({ id: 'tM', row: null, mois: 'Janvier 2027', lib: 'Livret A', cat: 'Livret A', montant: 200, date: '2026-12-15', y: 2027, m: 1, srv: 1 }); memo = new Map();
    ouvrirSolde(); const cal = soldeCalcule(2026, 12), banque = cal - 200 + 1800; S.form.banque = String(banque).replace('.', ','); S.form.especes = '0'; S.form.salDeja = true;
    const r = { chipM, tot: totalSaisi(), cal, txt: document.querySelector('#sheetIn').innerText };
    S.journal = S.journal.filter(e => e.id !== 'tM'); S.data.prefs.envies = p0; memo = new Map(); fermer(); return r; });
  ok('M_epargneSansSalaire', M.chipM && Math.abs(M.tot - M.cal) < 0.01 && /200.€ mis de côté/.test(M.txt), { tot: M.tot, cal: M.cal, txt: M.txt.slice(0, 900) });
  await p.context().close();
  // G : jour de réception pas encore arrivé → rien ; H : le mois venu, plus rien en plus (Prévu compte le salaire, pas de double)
  const g = await B.page(b, '2026-12-15T10:00:00', J, { envies: { l: [], sa: [{ m: '2027-01', l: 'Salaire Boulot', c: 'Salaire', d: '2026-12-20', v: 1800 }] } }, {}, ech);
  const gv = await g.p.evaluate(() => avanceTotal()); errs.push(...g.errs); await g.ctx.close();
  const h = await B.page(b, '2027-01-03T10:00:00', J, { envies: { l: [], sa: [{ m: '2027-01', l: 'Salaire Boulot', c: 'Salaire', d: '2026-12-20', v: 1800 }] } }, {}, ech);
  const hv = await h.p.evaluate(() => [avanceTotal(), salaireDejaLa() === avanceTotal()]); errs.push(...h.errs); await h.ctx.close();
  const ech20 = [Object.assign({}, ech[0], { jour: 20 })], sa20 = { envies: { l: [], sa: [{ m: '2027-01', l: 'Salaire Boulot', c: 'Salaire', d: '2026-12-18', v: 1800 }] } };
  const i1 = await B.page(b, '2027-01-05T10:00:00', J, sa20, {}, ech20); const iv1 = await i1.p.evaluate(() => avanceTotal()); errs.push(...i1.errs); await i1.ctx.close();
  const i2 = await B.page(b, '2027-01-21T10:00:00', J, sa20, {}, ech20); const iv2 = await i2.p.evaluate(() => avanceTotal()); errs.push(...i2.errs); await i2.ctx.close();
  ok('I_ligneLe20', Math.abs(iv1 - 1800) < 0.01 && iv2 === 0, [iv1, iv2]);
  const kk = await B.page(b, '2026-12-15T10:00:00', J, { envies: { l: [], sa: [{ m: '2027-01', l: 'Salaire Boulot', c: 'Salaire', d: '2026-12-14', v: 1800 }] } }, { prefSecours: { le: 'x', p: { envies: { l: [] } }, vu: 0 } }, ech);
  const kv = await kk.p.evaluate(() => recupDiffs()); errs.push(...kk.errs); await kk.ctx.close();
  ok('K_recupGardeAvance', !kv.includes('envies'), kv);
  ok('G_pasEncore', gv === 0, gv); ok('H_moisVenu', hv[0] === 0, hv);
  // Q (9.106) interrupteur « Reçu en avance » : coupé → pas de bloc, avance ignorée, « Compter pour » seulement les 10 derniers jours ; rallumé → tout revient
  const q = await B.page(b, '2026-12-15T10:00:00', J, { envies: { l: [], sa: [{ m: '2027-01', l: 'Salaire Boulot', c: 'Salaire', d: '2026-12-14', v: 1800 }] } }, { avanceOn: false }, ech);
  const Q = await q.p.evaluate(() => {
    const x = S.data.echeancier.find(e => e.lib === 'Salaire Boulot'), chip = () => blocMoisSuivant({ mode: 'add', type: 'Épargne', y: 2026, m: 12 }) !== '';
    const off = { on: avanceOn(), bloc: blocAvance(x), tot: avanceTotal(), chip: chip() };
    LS.set('regAv', true); ouvrirReglages(); const tgl = !!document.querySelector('[data-act="avanceon"]');
    document.querySelector('[data-act="avanceon"]').click();
    const on = { on: avanceOn(), bloc: blocAvance(x) !== '', tot: avanceTotal(), chip: chip() }; LS.set('msJours', 31); return { off, tgl, on, tout: chip() };
  }).catch(e => ({ err: String(e) })); errs.push(...q.errs); await q.ctx.close();
  ok('Q_interrupteur', Q.off && !Q.off.on && Q.off.bloc === '' && Q.off.tot === 0 && !Q.off.chip && Q.tgl && Q.on.on && Q.on.bloc && Math.abs(Q.on.tot - 1800) < 0.01 && !Q.on.chip && Q.tout, Q); // (9.125) le bouton « Compter pour » ne dépend plus de cet interrupteur, mais du réglage msJours
  // S (audit 12/12) interrupteur coupé (défaut de l'appli commune) : une épargne « Compter pour janvier » du 24/12 est déjà partie du compte → retirée de « sur tes comptes » et du Contrôle du solde
  const sp = await B.page(b, '2026-12-26T10:00:00', J.concat([{ row: 900, mois: 'Janvier 2027', lib: 'Livret A', cat: 'Livret A', montant: 200, date: '2026-12-24' }]), {}, { avanceOn: false }, ech);
  const Sx = await sp.p.evaluate(() => { const tot = avanceTotal(); ouvrirSolde(); const txt = document.querySelector('#sheetIn').innerText; S.form.banque = '1000'; S.form.especes = '0'; const ts = totalSaisi(); fermer(); return { on: avanceOn(), tot, ts, deja: /Déjà passé/.test(txt) }; }).catch(e => ({ err: String(e) }));
  errs.push(...sp.errs); await sp.ctx.close();
  ok('S_coupeEpargneAnticipee', Sx.on === false && Math.abs(Sx.tot + 200) < 0.01 && Math.abs(Sx.ts - 1200) < 0.01 && Sx.deja, Sx);
  await b.close();
  Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK  ' : 'KO  ') + k + (OK[k] ? '' : ' → ' + JSON.stringify(R[k]).slice(0, 900))));
  console.log('VERDICT: ' + (Object.values(OK).every(x => x) ? 'OK' : 'KO')); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune'));
})();
