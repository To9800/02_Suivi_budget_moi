// (9.135, Théo) Budgets tenus : un budget à l'année montre « X € / Y € EN <an> » (plus « N mois tenus ») ; accueil : chaque badge de la vitrine s'ouvre en grand, avec « changer mes épingles » dessous
// Usage : node outils/tests/lot135.js <dossier de l'appli>
const path = require('path'); const DIR = path.resolve(process.argv[2] || '.');
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js');
const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ex = []; for (let m = 1; m <= 11; m++) ex.push([`2026-${String(m).padStart(2, '0')}-05`, 'Sorties', 30]);
  const P = await B.page(b, '2026-12-14T12:00:00', B.journal('2025-11-01', '2026-12-13', () => false, ex), {}, {}, []); errs.push(...P.errs);
  // A : Sorties en annuel (100 €/mois = 1 200 €/an), 330 € dépensés : « 330 € / 1 200 € EN 2026 », pas de « MOIS TENU » ; Courses (mensuel) garde son compteur
  const a = await P.p.evaluate(() => { const c = S.data.categories.find(x => x.nom === 'Sorties'); c.suivi = 'Annuel'; memo = new Map(); cacheCats = null;
    S.tab = 'stats'; S.statsVue = 'progres'; S.allSeries = true; rendre(true); const t = document.querySelector('#view').innerText.replace(/[  ]/g, ' ');
    const bloc = (t.match(/BUDGETS TENUS[\s\S]*?(?:Ne cassent|$)/) || [''])[0];
    S.tab = 'home'; S.y = 2026; S.m = 12; rendre(true); const h = document.querySelector('#view').innerText.replace(/[  ]/g, ' ');
    const lgS = (h.match(/SORTIES[\s\S]*?(?=COURSES|$)/) || [''])[0];
    return { bloc, sorties: /SORTIES\s*330 € \/ 1 200 €/.test(bloc), pasMois: !/SORTIES\s*\d+ MOIS TENU/.test(bloc), courses: /COURSES\s*\d+ MOIS TENU/.test(bloc), accueil: !/tenu \d/.test(lgS), lgS }; });
  ok('A_annuel', a.sorties && a.pasMois && a.courses && a.accueil, a);
  // B : dépassé → en rouge
  const bb = await P.p.evaluate(() => { S.journal.push({ id: 'z1', row: 990, y: 2026, m: 12, mois: 'Décembre 2026', lib: 'Concert', cat: 'Sorties', montant: 1000, date: '2026-12-10' }); memo = new Map();
    S.tab = 'stats'; S.statsVue = 'progres'; rendre(true); const sp = [...document.querySelectorAll('#view .ticket .tl')].find(x => /^SORTIES/.test(x.innerText)); return { t: sp && sp.innerText, rouge: !!(sp && sp.querySelector('.c-bad')) }; });
  ok('B_annuelDepasse', bb.rouge && /1 330 € \/ 1 200 €/.test((bb.t || '').replace(/[  ]/g, ' ')), bb);
  // C : vitrine de l'accueil : toucher un badge l'ouvre en grand ; « CHANGER MES ÉPINGLES » ouvre la vitrine
  const c = await P.p.evaluate(async () => { const G = badgesGagnes(), s = G.filter(x => x.id.startsWith('s:')).slice(0, 2), e = G.filter(x => x.id.startsWith('e:')).slice(0, 1);
    setPref('jeu', Object.assign({}, getPref('jeu', {}) || {}, { vitrine: [...s, ...e].map(x => x.id) })); S.tab = 'home'; rendre(true);
    const bt = [...document.querySelectorAll('.gauge .vitr .vitb')]; if (!bt.length) return { n: 0 };
    bt[0].click(); await new Promise(r => setTimeout(r, 100)); const pl = document.querySelector('#plein.on'), titre = pl && pl.querySelector('h3').innerText, chg = pl && pl.querySelector('[data-act="plein-vit"]');
    if (chg) chg.click(); await new Promise(r => setTimeout(r, 200));
    return { n: bt.length, titre, nom: s[0] && s[0].nom, chg: !!chg, ferme: !document.querySelector('#plein.on'), vitrine: S.form && S.form.mode === 'vitrine' }; });
  ok('C_vitrineGrand', c.n >= 2 && c.titre === c.nom && c.chg && c.ferme && c.vitrine, c);
  // D (9.135, code-données) livret n'importe où : le retrait d'une tirelire reste lié à sa dépense même avec « LEP » au milieu ; accents retirés à leur place
  const d = await P.p.evaluate(() => ({ r1: retraitDeLib('Frais LEP · Japon', 'Frais LEP · Japon'), r2: retraitDeLib('LDDS · Frais LEP · Japon', 'Frais LEP · Japon'), r3: retraitDeLib('Resto · Japon', 'Resto LEP · Japon'), r4: retraitDeLib('LDDS · Musée · Japon', 'Musée · Japon'),
    l1: livretDuRetrait('Frais LEP · Japon'), l2: livretDuRetrait('LEP · Frais · Japon'), s1: libSansLivret('Vacances livret à juillet'), s2: libSansLivret('Vacances LÉP juillet'), s3: livretDe('Vacances livret à juillet') }));
  ok('D_retraitLie', d.r1 && d.r2 && !d.r3 && d.r4 && d.l1 === null && d.l2 === 'LEP' && d.s1 === 'Vacances juillet' && d.s2 === 'Vacances juillet' && d.s3 === 'Livret A', d);
  for (const k in OK) console.log((OK[k] ? 'OK ' : 'KO ') + k, JSON.stringify(R[k]).slice(0, 400));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'KO'); console.log('ERREURS JS:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
