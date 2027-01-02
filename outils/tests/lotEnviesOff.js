// (9.184) Liste d'envies masquée depuis Réglages › Affichage et confort : rien ne reste à l'écran, rien n'est perdu, tout revient.
// Usage : node outils/tests/lotEnviesOff.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const ENV = { l: [{ i: 'a', l: 'Casque', p: 80, c: '', d: '2026-12-01', s: 'att', f: '2026-12-08' }, { i: 'b', l: 'Lampe', p: 30, c: '', d: '2026-11-01', s: 'ren', f: '2026-11-08', x: '2026-11-10' }], ren: { n: 0, eco: 0 }, ach: { n: 0, eco: 0 }, r: {} };
(async () => {
  const b = await chromium.launch();
  await Promise.all([[360, 'light'], [412, 'dark']].map(async ([W, theme]) => {
    const { p, errs } = await B.page(b, '2026-12-13T12:00:00', B.journal('2026-11-01', '2026-12-12', () => false, [['2026-12-08', 'Sorties', 9]]), { envies: ENV }, { regAff: true }, []);
    await p.setViewportSize({ width: W, height: 800 }); await p.emulateMedia({ colorScheme: theme });
    const vue = () => p.evaluate(() => { const T = () => document.querySelector('#sheetIn').innerText, o = {}; try { fermer(); } catch (e) {}
      S.tab = 'home'; rendre(); const ac = document.querySelector('.achb'); o.accueil = !!document.querySelector('[data-act="envies"]'); o.bloc = !!ac; o.eco = /ÉCONOMISÉS/.test(document.querySelector('#view').innerText); o.suite = ac && !ac.querySelector('.sec');
      ouvrirSaisie(null); o.passur = !!document.querySelector('[data-act="env-depuis"]'); rendreTuto(); o.aide = /LISTE D'ENVIES/.test(T()); fermer();
      ouvrirOngletAchats('petits'); o.onglets = [...document.querySelectorAll('.achtabs button')].map(x => x.textContent).join(); o.note = /envie/i.test(T());
      ouvrirReglagesAchats(); o.regl = /envie/i.test(T()); o.retour = S.form.retour; fermer(); ouvrirOngletAchats('envies'); o.mode = S.form.mode; fermer();
      o.loin = loinVus().length; o.xp = etatJeu().xp; o.pref = JSON.stringify(getPref('envies', null)); return o; });
    const inter = async () => { await p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); ouvrirSheet(); }); await p.waitForTimeout(350); const z = p.locator('[data-act="envieson"]'); await z.scrollIntoViewIfNeeded(); if (CAP) await p.screenshot({ path: `${CAP}/env-regl-${W}.png` });
      const h = await z.evaluate(e => { const s = e.parentNode.querySelector('small'); return s.getBoundingClientRect().height; }); await z.click(); await p.waitForTimeout(150); return h; };
    const a = await vue(); ok('allumee_' + W, a.accueil && a.eco && !a.passur && a.aide && a.note && a.regl && a.onglets === 'ENVIES,SEMAINE,PETITS ACHATS' && a.mode === 'envies' && a.loin === 8, a);
    const h = await inter(); ok('une_ligne_' + W, h < 22, h);
    const c = await vue(); if (CAP) { await p.evaluate(() => document.querySelector('.achb').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.screenshot({ path: `${CAP}/env-acc-${W}.png` }); }
    ok('eteinte_' + W, !c.accueil && c.bloc && !c.eco && !c.passur && !c.aide && !c.note && !c.regl && c.onglets === 'SEMAINE,PETITS ACHATS' && c.mode === 'petits' && c.loin === 7, c);
    ok('rien_perdu_' + W, c.xp === a.xp && c.pref === a.pref, { a: a.xp, c: c.xp });
    // enregistrer les réglages « Achats plaisir » avec la liste éteinte ne touche pas aux envies
    await p.evaluate(() => { ouvrirReglagesAchats(); document.querySelector('[data-act="ach-ok"]').click(); }); const l = await p.evaluate(() => JSON.stringify(getPref('envies', {}).l)); ok('reglages_' + W, l === JSON.stringify(ENV.l), l);
    await inter(); const d = await vue(); ok('rallumee_' + W, d.accueil && !d.passur && d.onglets === a.onglets && d.xp === a.xp, d);
    ok('erreurs_' + W, !errs.length, errs);
  }));
  await b.close();
  console.log(JSON.stringify(OK)); for (const k in OK) if (!OK[k]) console.log(k, JSON.stringify(R[k]));
  console.log('ERREURS JS: ' + (Object.keys(OK).filter(k => k.startsWith('erreurs')).every(k => OK[k]) ? 'aucune' : 'voir plus haut'));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ECHEC')); process.exit(Object.values(OK).every(Boolean) ? 0 : 1);
})();
