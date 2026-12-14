// (9.137–9.138, Théo) Journal de l'XP complet, daté et recalculé depuis le fichier ; Réglages › Options avancées repliées
// Usage : node outils/tests/lot137.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const P = await B.page(b, '2026-12-14T15:30:00', B.journal('2026-11-01', '2026-12-13', d => +d.slice(8) % 3 === 0, []), {}, {}, []); errs.push(...P.errs);
  const p = P.p;
  // A (9.138) journal de l'XP recalculé depuis le fichier : total = XP, du plus récent au plus ancien, rien ne vient du journal du téléphone
  const a = await p.evaluate(() => { LS.set('xpLog', []); const e = etatJeu(), j = journalXP(e), L = j.L;
    return { xp: e.xp, somme: L.reduce((t, x) => t + x.v, 0) + j.sd.reduce((t, x) => t + x.v, 0), n: L.length, trie: L.every((x, i) => !i || L[i - 1].j >= x.j), futur: L.some(x => x.j > auj()),
      jours: L.filter(x => /^Journée du /.test(x.t)).length, nj: e.rec.find(r => r[0] === 'Jours sans dépense courante')[3], prem: L[0], suc: j.sd.filter(x => /^Succès/.test(x.t)).length, ns: e.succes.filter(s => s.ok).length }; });
  ok('A_journalComplet', a.xp > 0 && a.somme === a.xp && a.n > 15 && a.trie && !a.futur && a.jours === a.nj && a.suc === a.ns && a.prem.t === 'Journée du 13 déc. sans dépense' && a.prem.j === '2026-12-14', a);
  // B : écran : 15 gains, « Voir plus » montre tout, « Voir le détail » n'existe plus ; jour du 3 nov. (avec dépense) absent
  const bb = await p.evaluate(() => { S.allXp = false; S.form = { mode: 'xplog' }; rendreForm(); ouvrirSheet(); const tk = () => document.querySelector('#xpjournal').nextElementSibling.querySelectorAll('.tl').length, n0 = tk();
    const plus = document.querySelector('#sheetIn [data-act="xplog"]'), t0 = plus && plus.innerText; plus.click(); const t = document.querySelector('#sheetIn').innerText;
    return { n0, n1: tk(), t0, det: !!document.querySelector('[data-act="xpdet"]'), sd: /SANS DATE/.test(t), j3: /Journée du 3 nov\./.test(t), j2: /Journée du 2 nov\. sans dépense/.test(t), tel: /SUR CE TÉLÉPHONE/.test(t) }; });
  ok('B_ecran', bb.n0 === 15 && bb.n1 > 15 && /Voir plus \(\d+\)/.test(bb.t0) && !bb.det && bb.sd && !bb.j3 && bb.j2 && !bb.tel, bb);
  // D : Réglages › Au quotidien : les 4 options sont repliées sous « Options avancées » et s'ouvrent d'un appui
  const d = await p.evaluate(() => { fermer(); LS.del('regAv'); ouvrirReglages(); const t0 = document.querySelector('#sheetIn').innerText, ferme = !document.querySelector('[data-act="reelon"]') && !document.querySelector('[data-act="msjours"]') && /Options avancées/.test(t0);
    document.querySelector('[data-act="regav"]').click(); const ouv = ['reelon', 'ecartdep', 'avanceon', 'msjours'].every(k => !!document.querySelector('[data-act="' + k + '"]')); return { ferme, ouv }; });
  ok('D_optionsAvancees', d.ferme && d.ouv, d);
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 500));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
