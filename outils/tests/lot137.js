// (9.137, Théo) Journal d'XP : « Voir le détail » montre d'où vient chaque gain (dates, mois, événements, succès), et chaque détail a autant d'éléments que le compteur
// Usage : node outils/tests/lot137.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const P = await B.page(b, '2026-12-14T15:30:00', B.journal('2026-11-01', '2026-12-13', d => +d.slice(8) % 3 === 0, []), {}, {}, []); errs.push(...P.errs);
  const p = P.p;
  const a = await p.evaluate(() => { S.form = { mode: 'xplog' }; rendreForm(); ouvrirSheet(); const avant = document.querySelectorAll('#sheetIn .xpdet').length, btn = document.querySelector('#sheetIn [data-act="xpdet"]');
    if (!btn) return { btn: false }; const t0 = btn.innerText; btn.click(); const D = [...document.querySelectorAll('#sheetIn .xpdet')].map(x => ({ l: x.previousElementSibling.innerText.split('\n')[0], t: x.innerText }));
    const t1 = document.querySelector('#sheetIn [data-act="xpdet"]').innerText; document.querySelector('#sheetIn [data-act="xpdet"]').click(); return { btn: true, avant, t0, t1, D, apres: document.querySelectorAll('#sheetIn .xpdet').length, ouvert: $('#sheet').classList.contains('on') }; });
  ok('A_bouton', a.btn && a.avant === 0 && /Voir le détail/.test(a.t0) && /Moins/.test(a.t1) && a.apres === 0 && a.ouvert && a.D.length >= 5, { t0: a.t0, t1: a.t1, n: a.D && a.D.length });
  // B : chaque détail compte autant d'éléments que le « N × » de sa ligne
  const bad = (a.D || []).filter(d => { const m = /(\d+) ×/.exec(d.l), n = m ? +m[1] : +(/(\d+)\s*$/.exec(d.l) || [])[1];
    const c = /JOURS SANS/.test(d.l) ? d.t.split(' · ').reduce((t, g) => t + g.split(' : ')[1].split(', ').length, 0) : d.t.split(', ').length; return c !== n; });
  ok('B_comptes', a.D && a.D.length && !bad.length, bad.length ? bad : (a.D || []).map(d => d.l.slice(0, 30) + ' → ' + d.t.slice(0, 50)));
  // C : jours sans dépense = exactement les jours gagnés du jeu
  const c = await p.evaluate(() => { const J = etatJeu().f.J.filter(x => x[1] === true).map(x => x[0]); return { d: detailRecXP('Jours sans dépense courante', etatJeu().f), n: J.length, nov2: J.includes('2026-11-02'), nov3: J.includes('2026-11-03') }; });
  ok('C_jours', /^nov\. : /.test(c.d) && c.nov2 && !c.nov3 && !/ 3,/.test(c.d.split(' · ')[0]), c);
  // D : Réglages › Au quotidien : les 4 options sont repliées sous « Options avancées » et s'ouvrent d'un appui
  const d = await p.evaluate(() => { fermer(); LS.del('regAv'); ouvrirReglages(); const t0 = document.querySelector('#sheetIn').innerText, ferme = !document.querySelector('[data-act="reelon"]') && !document.querySelector('[data-act="msjours"]') && /Options avancées/.test(t0);
    document.querySelector('[data-act="regav"]').click(); const ouv = ['reelon', 'ecartdep', 'avanceon', 'msjours'].every(k => !!document.querySelector('[data-act="' + k + '"]')); return { ferme, ouv }; });
  ok('D_optionsAvancees', d.ferme && d.ouv, d);
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 500));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
