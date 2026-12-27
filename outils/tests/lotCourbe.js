// (9.182) Courbe du compte lue au doigt : date, solde, mouvements ; solde du jour = solde de la veille + mouvements ; pas de changement d'onglet ni de mois.
// Usage : node outils/tests/lotCourbe.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const ech = [{ ligne: 5, lib: 'Prêt immobilier classique (3,15 %, fin juil. 2041)', cat: 'Loyer', montant: 583, freq: 'Mensuel', jour: 6, f: 1, g: 12, h: null, i: null, pause: false },
  { ligne: 6, lib: 'Frais bancaires', cat: 'Loyer', montant: 4, freq: 'Mensuel', jour: 28, f: 1, g: 12, h: null, i: null, pause: false }];
(async () => {
  const b = await chromium.launch();
  await Promise.all([[360, 'light'], [412, 'dark']].map(async ([W, theme]) => {
    const { p, errs } = await B.page(b, '2026-12-22T18:30:00', B.journal('2026-11-01', '2026-12-22', () => false, []), {}, {}, ech);
    await p.setViewportSize({ width: W, height: 800 }); await p.emulateMedia({ colorScheme: theme });
    await p.evaluate(() => { if (soldeCalcule(2026, 12) == null) { S.data.soldes = { 2026: 500 }; memo = new Map(); } Object.assign(S, { tab: 'home', y: 2026, m: 12 }); rendre(); document.querySelector('.pbg').scrollIntoView({ block: 'center' }); });
    const c = await p.context().newCDPSession(p), touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const g = await p.evaluate(() => { const r = document.querySelector('.pbg').getBoundingClientRect(); return { x: r.left, w: r.width, y: r.top + r.height / 2, avant: document.querySelector('.pbtop').getBoundingClientRect().height }; });
    const X = j => g.x + g.w * (j - 1) / 30, lu = () => p.evaluate(() => { const r = document.querySelector('.pbread'), c = r.closest('.pbas'); return { lit: c.classList.contains('lit'), t: r.innerText, deborde: r.scrollWidth > r.clientWidth + 1, h: c.querySelector('.pbtop').getBoundingClientRect().height, bas: r.getBoundingClientRect().bottom, g: c.querySelector('.pbg').getBoundingClientRect().top, tab: S.tab, m: S.m }; });
    await touch('touchStart', X(2), g.y); await p.waitForTimeout(60);
    for (const j of [3, 4, 5, 6]) await touch('touchMove', X(j), g.y); await p.waitForTimeout(60);
    const a = await lu(); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `courbe-6-${W}.png`) });
    ok('jour6_' + W, a.lit && /6 DÉCEMBRE/.test(a.t) && /−583/.test(a.t) && !/PRÉVU/.test(a.t) && /et 1 autre/.test(a.t) && !a.deborde && a.h === g.avant && a.bas <= a.g, a);
    for (const j of [12, 20, 22]) await touch('touchMove', X(j), g.y); await p.waitForTimeout(60); const t = await lu();
    await p.evaluate(() => rendre(true)); const rf = await lu(); ok('rafraichi_' + W, rf.lit && rf.t === t.t, rf); // l'appli se rafraîchit, doigt immobile
    ok('auj_' + W, /22 DÉCEMBRE · AUJOURD'HUI/.test(t.t), t);
    for (const j of [25, 28]) await touch('touchMove', X(j), g.y); await p.waitForTimeout(60); const f = await lu(); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `courbe-28-${W}.png`) });
    ok('prevu_' + W, /28 DÉCEMBRE · PRÉVU/.test(f.t) && /Frais bancaires/.test(f.t) && !f.deborde, f);
    await touch('touchEnd'); await p.waitForTimeout(300); const e1 = await lu(); await p.waitForTimeout(1900); const e2 = await lu();
    ok('leve_' + W, e1.lit && !e2.lit && e2.tab === 'home' && e2.m === 12, { e1, e2 });
    await p.touchscreen.tap(X(10), g.y).catch(() => p.mouse.click(X(10), g.y)); await p.waitForTimeout(200); const tp = await lu();
    ok('toucher_' + W, tp.lit && tp.tab === 'home', tp);
    // chaque jour : solde = veille + mouvements (en cours et mois terminé)
    const s = await p.evaluate(() => [12, 11].map(m => { const P = courbeSoldeMois(2026, m); let mx = 0; for (let i = 1; i < P.length; i++) { const q = P[i], v = (q.ev || []).concat(q.jl || []).reduce((t, e) => t + e.v, 0) - (q.bud || 0); mx = Math.max(mx, Math.abs(q.s - P[i - 1].s - v)); } return [P.length, mx]; }));
    ok('sommes_' + W, s[0][0] === 31 && s[1][0] === 30 && s.every(x => x[1] < 0.006), s);
    await p.evaluate(() => document.querySelector('.pbas .pbleg').click()); ok('reste_' + W, (await p.evaluate(() => S.tab)) === 'prevu');
    ok('erreurs_' + W, !errs.length, errs);
  }));
  await b.close();
  console.log(JSON.stringify(OK)); for (const k in OK) if (!OK[k]) console.log(k, JSON.stringify(R[k]));
  console.log('ERREURS JS: ' + (Object.keys(OK).filter(k => k.startsWith('erreurs')).every(k => OK[k]) ? 'aucune' : 'voir plus haut'));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ECHEC'));
})();
