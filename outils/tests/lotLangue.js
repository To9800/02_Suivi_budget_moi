// (9.193) Anglais : tout ce qui s'affiche est traduit, les données restent en français, retour au français à l'identique, rien ne déborde.
// node outils/tests/lotLangue.js <dossier ou index.html> [dossier de captures] ; VOIR=1 liste les textes restés en français.
const path = require('path'), fs = require('fs'); if (!/\.html$/.test(process.argv[2] || '')) process.argv[2] = path.join(process.argv[2] || '.', 'index.html');
const B = require('./base.js'), { chromium } = require('playwright'), DOS = path.dirname(path.resolve(process.argv[2])), CAP = process.argv[3];
const R = {}, ok = (n, v, d) => { R[n] = !!v; console.log((v ? 'ok     ' : 'ÉCHEC ') + n + (v || d === undefined ? '' : ' ' + d)); };
const src = fs.readFileSync(path.join(__dirname, 'releve.js'), 'utf8'), ETATS = [], F = eval(/const FENETRES = (\[[\s\S]*?\]);/.exec(src)[1]);
for (const tab of ['home', 'journal']) ETATS.push({ tab, y: 2026, m: 11 });
for (const v of ['mois', 'tout']) ETATS.push({ tab: 'prevu', y: 2026, m: 11, prevuVue: v });
for (const v of ['mois', 'annee']) ETATS.push({ tab: 'stats', y: 2026, m: 11, statsVue: v });
for (const t of ['defis', 'succes', 'style']) ETATS.push({ tab: 'stats', y: 2026, m: 11, statsVue: 'progres', progT: t });
(async () => {
  const b = await chromium.launch(); let err = [];
  const J = B.journal('2026-01-01', '2026-11-20', k => k.endsWith('7'), [['2026-11-02', 'Sorties', 49.99, { lib: 'Dépense du loyer' }], ['2026-11-03', 'Courses', 9, { lib: 'Chat' }], ['2026-10-21', 'Restaurants', 1300.5], ['2026-11-15', 'Livret A', 100]]);
  const E = [{ ligne: 5, lib: 'Assurance auto', cat: 'Transport', montant: 45, freq: 'Mensuel', jour: 25, f: 1, g: 12, h: null, i: null, pause: false }];
  const ouvrir = async ls => { const r = await B.page(b, '2026-11-20T18:30:00', J, { tirelires: [{ n: 'Cadeaux', o: 2000, d: '2027-06', c: '2026-11', f: false }, { n: 'Tirelire Japon', o: 900, d: '2027-06', c: '2026-11', f: false }], envies: { l: [], pn: ['Avril'] } }, Object.assign({ accCalme: true }, ls), E); err.push(r.errs || []); return r.p; };
  const lire = async (p, cap) => { const out = [], large = [];
    for (const [i, e] of ETATS.entries()) { await p.evaluate(e => { Object.assign(S, e); rendre(); scrollTo(0, 0); }, e); await p.waitForTimeout(180); out.push(await p.evaluate(() => document.body.innerText)); if (cap) { await p.screenshot({ path: `${cap}/en-e${i}.png` }); }
      const d = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (d > 1) large.push(JSON.stringify(e) + ' +' + d); }
    for (const [i, f] of F.entries()) { await p.evaluate(f => { try { (0, eval)(f); } catch (e) { window.__x = String(e); } }, f); await p.waitForTimeout(220); out.push(await p.evaluate(() => $('#sheetIn').innerText)); if (cap) await p.screenshot({ path: `${cap}/en-f${i}.png` });
      const d = await p.evaluate(() => $('#sheet').scrollWidth - $('#sheet').clientWidth); if (d > 1) large.push(f + ' +' + d); await p.evaluate(() => fermer()); await p.waitForTimeout(60); }
    return { out, large }; };
  const calc = p => p.evaluate(() => JSON.stringify([bilan(2026, 11), budgets(2026, 11), faitsJeu && niveauDe ? null : null, S.journal.map(l => [l.lib, l.cat, l.montant])]).slice(0, 2e6)).catch(e => 'X' + e);
  const fr = await ouvrir({}); await fr.setViewportSize({ width: 360, height: 780 }); const A = await lire(fr), cA = await calc(fr);
  ok('francais_rien_charge', await fr.evaluate(() => !window.DICO && document.documentElement.lang === 'fr'));
  const en = await ouvrir({ langue: 'en' }); await en.setViewportSize({ width: 360, height: 780 }); await en.waitForFunction(() => window.traduireTexte, null, { timeout: 8000 }); const C = await lire(en, CAP), cC = await calc(en);
  ok('calculs_et_donnees_identiques', cA === cC && cA[0] !== 'X', cA.slice(0, 200));
  ok('libelle_personnel_intact', /Dépense du loyer/.test(C.out[1]), C.out[1].slice(0, 300));
  const nt = await en.evaluate(() => [...(window.NON_TRADUITS || [])]); const perso = /^(Dépense du loyer|Assurance auto|Livret A)$/i, fran = nt.filter(x => !perso.test(x) && /[éèêàùçôîœ]|(?<!\p{L})(le|la|les|des|du|une?|ton|ta|tes|pour|dans|sur|avec|pas|mois|jours?|ce|ne|à)(?!\p{L})/iu.test(x));
  ok('presque_tout_traduit', fran.length <= 12, fran.length + ' textes');
  if (process.env.VOIR) console.log(fran.join('\n') + '\n-- autres\n' + nt.filter(x => !fran.includes(x)).join(' | '));
  ok('largeur_360', C.large.length <= A.large.length, JSON.stringify(C.large));
  // mêmes chiffres à l'écran (format anglais)
  const nb = (t, en) => (t.match(/\d[\d\u00a0\u202f ,.]*/g) || []).map(x => x.replace(en ? /,(?=\d{3})/g : /[\u00a0\u202f ]/g, '').replace(/[\s.,]+$/, '').replace(',', '.').trim()).filter(x => x.length > 2).sort().join(' ');
  let diff = 0; A.out.slice(0, 2).forEach((t, i) => { if (nb(t) !== nb(C.out[i], true)) { diff++; if (process.env.VOIR) console.log('CHIFFRES', i, '\n', nb(t), '\n', nb(C.out[i], true)); } }); ok('memes_chiffres', !diff, diff);
  const T2 = await en.evaluate(() => { S.tab = 'home'; rendre(); return new Promise(r => setTimeout(() => r({ home: document.querySelector('#view').innerText, t: ['Cadeaux', 'Tirelire Japon', '🐷 Cadeaux · 5 %', 'AVRIL TE DOIT 20 €', 'Payé avec Cadeaux', 'Chat', 'Courses', 'NOVEMBRE 2026'].map(x => traduireTexte(x)) }), 300)); });
  ok('noms_personnels_intacts', JSON.stringify(T2.t) === JSON.stringify(['Cadeaux', 'Tirelire Japon', '🐷 Cadeaux · 5%', 'AVRIL OWES YOU €20', 'Paid with Cadeaux', 'Chat', 'Groceries', 'NOVEMBER 2026']) && /Cadeaux/.test(T2.home) && !/Gifts|Pot Japon/.test(T2.home), JSON.stringify(T2.t) + T2.home.slice(0, 900));
  ok('montant_tape', await en.evaluate(() => numTxt('2,000') === 2000 && numTxt('2,000.50') === 2000.5 && numTxt('12,5') === 12.5 && numMilliers('1,600') === 1600) && await fr.evaluate(() => numTxt('2,000') === 2 && numTxt('12,5') === 12.5));
  const T = await en.evaluate(() => ['LE 7/11', 'par jour jusqu\'au 30', 'le 22', '20,6 k €', '1 LIGNES', ' : ta sauvegarde suffit', '8/10 jours', '0/7 jours · 7 jours'].map(x => traduireTexte(x)));
  ok('dates_et_pluriels', T[0] === 'ON 7 NOV' && /until the 30th/.test(T[1]) && /22nd$/.test(T[2]) && T[3] === '€20.6k' && T[4] === '1 LINE', JSON.stringify(T)); if (process.env.VOIR) console.log(T);
  ok('recherche_en_anglais', await en.evaluate(() => { S.tab = 'journal'; S.filtre = { cat: null, q: 'groceries', grp: null }; rendre(); const n = document.querySelectorAll('#view .jl').length; S.filtre.q = ''; rendre(); return n > 2; }));
  await en.evaluate(() => { ouvrirReglages(); }); await en.waitForTimeout(300); await en.evaluate(() => { document.querySelectorAll('#sheetIn details').forEach(d => d.open = true); if (!document.querySelector('[data-act=langue]')) { const t = [...document.querySelectorAll('#sheetIn [data-act]')].find(e => /Display & comfort/i.test(e.innerText)); if (t) t.click(); } }); await en.waitForTimeout(300);
  ok('choix_visible', await en.evaluate(() => /FRANÇAIS/.test($('#sheetIn').innerHTML)));
  await Promise.all([en.waitForNavigation(), en.evaluate(() => document.querySelector('[data-act="langue"][data-t=""]').click())]); await en.waitForTimeout(900);
  ok('retour_au_francais', await en.evaluate(() => !window.DICO && /ACCUEIL/i.test(document.querySelector('nav').innerText)));
  await b.close(); err = [].concat(...err).filter(e => !/favicon|net::/.test(String(e)));
  console.log('VERDICT: ' + (Object.values(R).every(Boolean) ? 'OK' : 'ÉCHEC')); console.log('ERREURS JS: ' + (err.length ? err.slice(0, 5).join(' | ') : 'aucune'));
})();
