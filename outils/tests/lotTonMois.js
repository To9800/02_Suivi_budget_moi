// (9.188) Mois terminé en vert (fini à 0 ou plus) ou en rouge (en dessous) : en-tête, choix du mois, Stats › Mois. En cours, à venir, vide : neutre.
// Usage : node outils/tests/lotTonMois.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js'); const { chromium } = require('playwright');
let ko = 0; const errsT = []; const ok = (k, v, i) => { if (!v) ko++; console.log((v ? 'OK    · ' : 'ÉCHEC · ') + k + (v ? '' : ' · ' + JSON.stringify(i))); };
(async () => {
  const b = await chromium.launch();
  for (const theme of ['light', 'dark']) {
    const { p, errs } = await B.page(b, '2027-01-02T12:00:00', [], {}, {}, []); await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: theme });
    const poser = () => p.evaluate(() => { S.queue = []; window.rafraichir = async () => {}; S.data.echeancier = []; S.data.avenir = []; const rv = cats().find(c => c.type === 'Revenu').nom, dp = cats().find(c => c.type === 'Dépense').nom;
      S.journal = [[2026, 10, rv, 100], [2026, 10, dp, 100], [2026, 11, rv, 500], [2026, 11, dp, 200], [2026, 12, rv, 100], [2026, 12, dp, 300], [2027, 1, dp, 40]].map(([y, m, cat, montant], i) => ({ id: 't' + i, row: 5 + i, y, m, mois: moisLabel(y, m), date: `${y}-${String(m).padStart(2, '0')}-02`, lib: 'x' + i, cat, montant })); rendre(); });
    await p.waitForTimeout(1500); await poser(); // une fois l'appli au repos : rien ne recharge les données derrière
    const lire = (y, m, tab) => p.evaluate(([y, m, tab]) => { S.y = y; S.m = m; S.tab = tab; rendre(); const c = (x, v) => { const d = document.createElement('i'); d.style.color = v; document.body.appendChild(d); const r = getComputedStyle(d).color; d.remove(); return getComputedStyle(x).color === r; }, l = $('#mlabel');
      return { fin: bilan(y, m).fin, v: c(l, 'var(--okInk)'), r: c(l, 'var(--badInk)'), g: c(l, 'var(--ink2)') }; }, [y, m, tab]);
    for (const t of ['home', 'journal', 'prevu']) { const d = await lire(2026, 12, t), n = await lire(2026, 11, t), z = await lire(2026, 10, t), j = await lire(2027, 1, t), f = await lire(2027, 2, t), e = await lire(2026, 9, t);
      ok(`${theme}_${t}`, d.r && d.fin < 0 && n.v && n.fin > 0 && z.v && z.fin === 0 && j.g && f.g && e.g, { d, n, z, j, f, e }); }
    if (CAP) { await lire(2026, 12, 'home'); await p.waitForTimeout(300); await p.screenshot({ path: `${CAP}/ton-${theme}-acc.png` }); }
    await p.evaluate(() => { S.form = { mode: 'mois', y: 2026 }; rendreForm(); ouvrirSheet(); }); await p.waitForTimeout(350);
    const g = await p.evaluate(() => [...document.querySelectorAll('.mgrid button')].map(x => x.classList.contains('m-ok') ? '+' : x.classList.contains('m-bad') ? '-' : '.').join('')); ok(theme + '_choix', g === '.........++-', g); if (CAP) await p.screenshot({ path: `${CAP}/ton-${theme}-choix.png` });
    await p.evaluate(() => { fermer(); S.tab = 'stats'; S.statsVue = 'mois'; S.y = 2026; S.m = 12; S.navStats = 2026 * 12 + 12; rendre(); }); await p.waitForTimeout(350);
    const s = await p.evaluate(() => ({ p: [...document.querySelectorAll('#plateau .pdef button')].map(x => x.classList.contains('m-ok') ? '+' : x.classList.contains('m-bad') ? '-' : '.').join(''), t: !!document.querySelector('.sec>span.m-bad') })); ok(theme + '_stats', /\+\+-\.\.$/.test(s.p) && s.t, s); if (CAP) await p.screenshot({ path: `${CAP}/ton-${theme}-stats.png` });
    // thèmes animés (or, synthwave, arc-en-ciel) : la couleur du mois reste lisible
    for (const a of ['or', 'synthwave', 'arcenciel']) { await p.evaluate(a => { document.documentElement.dataset.amb = a; }, a); const d = await lire(2026, 12, 'home'), fond = await p.evaluate(() => getComputedStyle($('#mlabel')).webkitTextFillColor !== 'rgba(0, 0, 0, 0)'); ok(`${theme}_${a}`, d.r && fond, d); }
    errsT.push(...errs); await p.close();
  }
  await b.close(); console.log('ERREURS JS: ' + (errsT.length ? errsT.join(' | ') : 'aucune')); console.log('VERDICT: ' + (ko || errsT.length ? 'ÉCHEC' : 'OK'));
})().catch(e => { console.error(e); process.exit(1); });
