// (9.77, 9.78 mois d'essai décembre 2026) Départ de zéro : modèle vierge déc. 2026 → 2100, appli commune ouverte le 15/12/2026 puis le 03/01/2027.
// Usage : python3 commun/generer.py --une commun/commun.json <dossier> ; node outils/tests/lotZero.js <dossier> <captures>
// Départ de zéro : fichier vide (modèle 2027 → 2100), appli commune, 15/12/2026 puis 03/01/2027
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const APP = process.argv[2], OUT = process.argv[3] || require('os').tmpdir();
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8'), PRE = (html.match(/'(jauge[a-z-]*\.)' \+ k/) || [, 'jauge.'])[1];
const MOIS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const C = (ligne, nom, groupe, type, budget, suivi) => ({ ligne, nom, groupe, type, budget, suivi });
const CATS = [C(10,'Épargne','Épargne','Épargne',null,''),C(11,'Salaire','Revenus','Revenu',null,''),C(12,'Autres revenus','Revenus','Revenu',null,''),C(13,'Logement','Charges fixes','Dépense',null,''),C(14,'Assurances','Charges fixes','Dépense',null,''),C(15,'Transport','Charges fixes','Dépense',null,''),C(16,'Énergie','Charges fixes','Dépense',null,''),C(17,'Télécom','Charges fixes','Dépense',null,''),C(18,'Santé & soins','Charges fixes','Dépense',null,''),C(19,'Banque & impôts','Charges fixes','Dépense',null,''),C(20,'Abonnements','Abonnements','Dépense',null,''),C(21,'Courses','Vie courante','Dépense',null,'Sans alerte'),C(22,'Restaurants & cafés','Vie courante','Dépense',null,'Mensuel'),C(23,'Soins & vêtements','Vie courante','Dépense',null,'Annuel'),C(24,'Biens personnels','Vie courante','Dépense',null,'Annuel'),C(25,'Sorties & loisirs','Loisirs','Dépense',null,'Mensuel'),C(26,'Voyages','Loisirs','Dépense',null,'Annuel'),C(27,'Cadeaux','Loisirs','Dépense',null,'Annuel'),C(28,'Divers','Divers','Dépense',null,'Annuel'),C(29,'Avances (on me doit)','Avances','Dépense',null,'Sans alerte'),C(30,"Retraits d'épargne",'Épargne','Retrait',null,'')];
const ETAT = { journal: [], ech: [], prefs: {}, soldes: {}, row: 5, erow: 5, appels: [] };
const data = () => ({ categories: CATS, mois: ['Décembre 2026'].concat(Array.from({ length: 74 }, (_, i) => 2027 + i).flatMap(y => MOIS.map(m => m + ' ' + y))), soldes: ETAT.soldes, debut: '2027-01-01', echeancier: ETAT.ech, journal: ETAT.journal, libres: 10, controle: { mois: '', solde: null, especes: null }, avenir: [], defis: {}, prefs: ETAT.prefs, url: 'x', apiVersion: '5.17', anomalies: '✅ Aucune anomalie dans les saisies', lu: new Date().toISOString() });
(async () => { const b = await chromium.launch(); const R = {};
  const ouvrir = async (date, theme) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.clock.setFixedTime(new Date(date));
    await p.route('**/*', async r => { const u = r.request().url();
      if (u.startsWith('https://script.google.com')) { const q = JSON.parse(r.request().postData() || '{}'); ETAT.appels.push(q.action); let rep = { ok: true };
        if (q.action === 'pref-set') ETAT.prefs[q.cle] = q.valeur;
        if (q.action === 'add') { const L = q.ligne || q; if (!data().mois.includes(L.mois)) rep = { ok: false, error: 'INVALIDE', message: 'Mois inconnu' }; else { ETAT.journal.push(Object.assign({}, L, { row: ETAT.row })); rep = { ok: true, row: ETAT.row++ }; } }
        if (q.action === 'ech-save') { ETAT.ech.push(Object.assign({}, q.e || q.ligne, { ligne: ETAT.erow })); rep = { ok: true, row: ETAT.erow++ }; }
        if (q.action === 'solde-dep') ETAT.soldes[String(q.annee)] = q.valeur;
        if (q.action === 'data') rep = { ok: true, data: JSON.parse(JSON.stringify(data())) };
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep) }); }
      const f = u.replace('http://app.test/', ''); if (u.startsWith('http://app.test/') && f && fs.existsSync(path.join(APP, f.split('?')[0])) && f !== 'index.html') return r.fulfill({ status: 200, body: fs.readFileSync(path.join(APP, f.split('?')[0])) });
      if (u.startsWith('http://app.test/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
      return r.fulfill({ status: 200, body: '' }); });
    await p.addInitScript(([th, PRE]) => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); const s = (k, v) => localStorage.setItem(PRE + k, JSON.stringify(v)); s('key', 'k'); s('api', 'https://script.google.com/macros/s/X/exec'); s('apiDefautVu', 'x'); s('tutoVu', true); if (th) document.documentElement.dataset.theme = th; } }, [theme, PRE]);
    await p.goto('http://app.test/index.html'); await p.waitForTimeout(2500); return { p, ctx, errs }; };
  const txt = p => p.evaluate(() => document.querySelector('#view').innerText.replace(/\s+/g, ' ').slice(0, 600));
  // 1) 15 décembre 2026 : première ouverture
  let { p, ctx, errs } = await ouvrir('2026-12-15T10:00:00');
  R.accueilDec = await txt(p); await p.screenshot({ path: OUT + '/1-accueil-dec.png' });
  R.moisAffiche = await p.evaluate(() => [S.y, S.m]);
  // saisie en décembre 2026
  R.saisieDec = await p.evaluate(async () => { ouvrirSaisie(null); S.form.montant = '12'; S.form.cat = 'Courses'; S.form.lib = 'Essai'; S._saveT = 0; enregistrer(); const e = (document.querySelector('#ferr') || {}).textContent || ''; await new Promise(r => setTimeout(r, 1500)); return [e, S.journal.map(x => [x.mois, x.lib])]; });
  R.accueilDecApres = await p.evaluate(() => { S.tab = 'home'; rendre(true); return document.querySelector('#view').innerText.replace(/\s+/g, ' ').slice(0, 900); }); await p.screenshot({ path: OUT + '/2b-accueil-dec-apres.png' });
  await p.screenshot({ path: OUT + '/2-saisie-dec.png' }); await p.evaluate(() => { try { fermer(); } catch (e) {} });
  // aller sur janvier 2027 et programmer le salaire
  R.janvVue = await p.evaluate(() => { S.y = 2027; S.m = 1; S.tab = 'prevu'; rendre(true); return document.querySelector('#view').innerText.replace(/\s+/g, ' ').slice(0, 300); });
  await p.screenshot({ path: OUT + '/3-prevu-janv.png' });
  R.ech = await p.evaluate(async () => { ouvrirEch(null); Object.assign(S.form, { lib: 'Salaire', montant: '1800', cat: 'Salaire', jour: 1, f: 1, h: 2027 }); try { enregistrerEch(); } catch (e) { return 'ERR ' + e.message; } await new Promise(r => setTimeout(r, 1500)); return [S.data.echeancier.length, (document.querySelector('#ferr') || {}).textContent || ''] ; });
  // budgets dans Réglages
  R.budgets = await p.evaluate(() => { S.form = { mode: 'budgets' }; rendreBudgets(); ouvrirSheet(); const t = document.querySelector('#sheetIn').innerText.replace(/\s+/g, ' ').slice(0, 300); fermer(); return t; });
  // tirelire
  R.tir = await p.evaluate(() => { S.form = { mode: 'tiredit', n: 'Voyage', cd: 'Voyages' }; rendreForm(); ouvrirSheet(); document.querySelector('#sheetIn [data-act="tir-ok"]').click(); const t = tirelires().map(x => [x.n, x.c, x.bp]); try { fermer(); } catch (e) {} return t; });
  R.soldeUI = await p.evaluate(() => { S.form = { mode: 'reglages' }; rendreForm(); ouvrirSheet(); const t = document.querySelector('#sheetIn').innerText.replace(/\s+/g, ' ').slice(0, 900); fermer(); return t; });
  R.err1 = errs.slice(); await ctx.close();
  // 2) 3 janvier 2027
  ({ p, ctx, errs } = await ouvrir('2027-01-03T10:00:00'));
  R.accueilJanv = await txt(p); await p.screenshot({ path: OUT + '/4-accueil-janv.png' });
  R.saisieJanv = await p.evaluate(async () => { ouvrirSaisie(null); S.form.montant = '12'; S.form.cat = 'Courses'; S.form.lib = 'Pain'; S._saveT = 0; enregistrer(); await new Promise(r => setTimeout(r, 1500)); return [S.journal.map(e => [e.mois, e.lib, e.montant, !!e.pending])]; });
  await p.evaluate(() => { S.tab = 'home'; rendre(true); }); await p.screenshot({ path: OUT + '/5-accueil-apres.png' });
  for (const t of ['journal', 'prevu', 'stats']) { await p.evaluate(t => { S.tab = t; rendre(true); }, t); await p.screenshot({ path: OUT + '/6-' + t + '.png' }); }
  R.err2 = errs.slice(); R.appels = ETAT.appels.filter(a => a !== 'data'); R.etat = { journal: ETAT.journal.length, ech: ETAT.ech.length, soldes: ETAT.soldes };
  const OK = { carte: /TON BUDGET DÉMARRE EN JANVIER 2027/.test(R.accueilDec), saisieDec: !R.saisieDec[0] && R.saisieDec[1].length === 1 && R.saisieDec[1][0][0] === 'Décembre 2026', entrainement: /t'entraîner/.test(R.accueilDec) && /TON BUDGET DÉMARRE EN JANVIER 2027/.test(R.accueilDecApres),  salaire: R.ech[0] === 1, tirelire: R.tir.length === 1, saisieJanv: R.saisieJanv[0].length === 2 && R.saisieJanv[0][1][0] === 'Janvier 2027', erreurs: !R.err1.length && !R.err2.length, pasDeSoldeDec: !/Indisponible/.test(R.accueilDec) };
  console.log(JSON.stringify(R, null, 1)); Object.keys(OK).forEach(k => console.log((OK[k] ? 'OK    · ' : 'ÉCHEC · ') + k));
  console.log('VERDICT:', Object.values(OK).every(Boolean) ? 'OK' : 'ÉCHEC'); console.log('ERREURS JS:', R.err1.concat(R.err2).length ? R.err1.concat(R.err2) : 'aucune'); await b.close(); })();
