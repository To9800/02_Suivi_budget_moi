// (9.181) Tirelire « Livret » avec « Déjà dessus » : le montant compte dans le livret, jamais dans le Journal, l'épargne du mois ni le solde.
// Usage : node outils/tests/lotLivret.js <dossier de l'appli> [captures]
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
B.CATS.push({ ligne: 20, nom: "Retraits d'épargne", groupe: 'Épargne', type: 'Retrait', budget: null, suivi: '' });
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch();
  for (const [largeur, theme] of [[360, 'light'], [412, 'dark']]) {
    const { p, errs } = await B.page(b, '2026-12-22T18:30:00', B.journal('2026-12-01', '2026-12-22', () => false, []), {}, {}, []);
    await p.setViewportSize({ width: largeur, height: 800 }); await p.emulateMedia({ colorScheme: theme });
    const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `liv-${n}-${largeur}.png`) }); };
    const r = await p.evaluate(async () => { const w = () => new Promise(x => setTimeout(x, 120)), q = s => document.querySelector(s), r = {};
      const epAvant = epNetMois(2026, 12), solAvant = soldeCalcule(2026, 12), nj = S.journal.length;
      Object.assign(S, { tab: 'stats', statsVue: 'progres', progT: 'defis' }); rendre();
      q('[data-act="tir-new"]').click(); await w(); q('[data-act="tir-type"][data-v="1"]').click(); await w();
      const tape = (id, v) => { const i = q(id); i.value = v; i.dispatchEvent(new Event('input')); };
      tape('#tirn', 'Livret Jeune'); tape('#tiri', '1 600'); r.form = q('#sheetIn').innerText; return Object.assign(r, { epAvant, solAvant, nj }); });
    await shot('creation');
    const c = await p.evaluate(async () => { const w = () => new Promise(x => setTimeout(x, 120)), q = s => document.querySelector(s);
      q('[data-act="tir-ok"]').click(); await w(); const t = tirelires()[0];
      return { t, total: etatTirelire(t).total, ep: epNetMois(2026, 12), sol: soldeCalcule(2026, 12), nj: S.journal.length, xp: nbTirRecompenses(), vue: q('#view').innerText }; });
    ok('creation_' + largeur, c.t.liv && c.t.ini === 1600 && c.total === 1600 && c.ep === r.epAvant && c.sol === r.solAvant && c.nj === r.nj && /Livret Jeune/.test(c.vue) && /1\s?600/.test(c.vue), { t: c.t, total: c.total, ep: [r.epAvant, c.ep], sol: [r.solAvant, c.sol] });
    await shot('liste');
    const d = await p.evaluate(async () => { const w = () => new Promise(x => setTimeout(x, 120)), q = s => document.querySelector(s);
      q('[data-act="tir-voir"]').click(); await w(); return q('#sheetIn').innerText; });
    ok('detail_' + largeur, /sur ce livret/.test(d) && /Déjà là 1\s?600/.test(d) && !/SES DÉPENSES|SON IMAGE|SON DE LA|OBJECTIF/.test(d), d);
    await shot('detail');
    const e = await p.evaluate(async () => { const w = () => new Promise(x => setTimeout(x, 120)), q = s => document.querySelector(s);
      q('[data-act="tir-retirer"]').click(); await w(); S.form.montant = '100'; rendreForm(); const lib = S.form.lib;
      q('#sheetIn [data-act="save"], #sheetIn .go').click(); await w(); await w();
      const t = tirelires()[0]; return { lib, total: etatTirelire(t).total, ep: epNetMois(2026, 12), sol: soldeCalcule(2026, 12) }; });
    ok('retrait_' + largeur, e.total === 1500 && e.ep === r.epAvant - 100 && Math.abs(e.sol - r.solAvant - 100) < 0.01, e);
    const f = await p.evaluate(async () => { const w = () => new Promise(x => setTimeout(x, 120)), q = s => document.querySelector(s);
      const nj = S.journal.length, sol = soldeCalcule(2026, 12);
      S.form = { mode: 'tirdetail', n: 'Livret Jeune' }; rendreForm(); ouvrirSheet(); await w(); q('[data-act="tir-corr"]').click(); await w();
      q('#tircorr').value = '1 524,50'; q('[data-act="tir-corr-ok"]').click(); await w();
      return { total: etatTirelire(tirelires()[0]).total, memes: S.journal.length === nj && soldeCalcule(2026, 12) === sol }; });
    ok('correction_' + largeur, f.total === 1524.5 && f.memes, f);
    // Envois : l'erreur réseau est en français tant que l'envoi attend, et disparaît quand tout est parti
    const g = await p.evaluate(() => { const q = S.queue; const o = { op: 'pref', u: 'zz' }; S.queue = [o]; essaiRate(o, 'Load failed', true); S.form = { mode: 'file', arm: false };
      rendreFile(); const a = document.querySelector('#sheetIn').innerText; S.queue = []; rendreFile(); const b = document.querySelector('#sheetIn').innerText; S.queue = q; return { a, b }; });
    ok('envois_' + largeur, /connexion coupée/.test(g.a) && !/Load failed/.test(g.a) && /Si ça bloque/.test(g.a) && /Rien en attente/.test(g.b) && !/Dernière erreur|Si ça bloque/.test(g.b), g);
    // Lignes déjà notées ce mois-ci au même nom (versement 200 €) : pas comptées deux fois ; « 1.600 » = 1 600 ; dépense puis suppression
    const h = await p.evaluate(async () => { const w = () => new Promise(x => setTimeout(x, 120)), q = s => document.querySelector(s), r = {};
      window.livretsLies = () => false; const V = catsDuType('Épargne', 'verser')[0].nom;
      S.journal.push({ id: 'dj1', row: 900, date: '2026-12-05', mois: moisLabel(2026, 12), lib: 'Livret A', cat: V, montant: 200, y: 2026, m: 12, srv: {} }); memo = new Map();
      S.form = { mode: 'tiredit', liv: true, n: 'Livret A', i: '1.600' }; rendreForm(); ouvrirSheet(); q('[data-act="tir-ok"]').click(); await w();
      const T = () => tirelires().find(t => t.n === 'Livret A'); r.cree = T() ? etatTirelire(T()).total : q('#ferr').textContent;
      q('#view') && (S.form = { mode: 'tirdetail', n: 'Livret A' }, rendreForm(), ouvrirSheet()); q('[data-act="tir-fin"]').click(); await w(); r.ferme = T().f; q('[data-act="tir-fin"]').click(); await w(); r.rouvert = !T().f && etatTirelire(T()).total; return r; });
    ok('dejaNote_' + largeur, h.cree === 1600 && h.ferme === true && h.rouvert === 1600, h);
    ok('erreurs_' + largeur, !errs.length, errs);
    await p.close();
  }
  await b.close();
  console.log(JSON.stringify(OK)); for (const k in OK) if (!OK[k]) console.log(k, JSON.stringify(R[k]));
  console.log('ERREURS JS: ' + (Object.keys(OK).filter(k => k.startsWith('erreurs')).every(k => OK[k]) ? 'aucune' : 'voir plus haut'));
  console.log('VERDICT: ' + (Object.values(OK).every(Boolean) ? 'OK' : 'ECHEC'));
})();
