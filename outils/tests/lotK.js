// Lot H2 : bouton retour (History), saisie compacte, accueil (achats plaisir en bas, plus de lien mode d'emploi),
// taux horaire automatique, courbe « solde prévu » avec un budget annuel dépassé.
// usage : node lotH2.js <copie> [dossier captures] [parties séparées par des virgules : courbe,retour,saisie,accueil,taux]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = process.argv[2], SHOTS = process.argv[3] || path.join(__dirname, 'h2'), PARTS = (process.argv[4] || 'courbe,retour,saisie,accueil,taux').split(',');
fs.mkdirSync(SHOTS, { recursive: true });
const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
const API = (html.match(/const API_DEFAUT = '([^']+)'/) || [])[1];
const MOIS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const J = (row, mois, lib, cat, montant, date) => ({ row, mois: mois + ' 2026', lib, cat, montant, date });
const srv = {
  journal: [
    J(5, 'Août', 'Paie', 'Salaire', 1961, '2026-08-28'), J(6, 'Septembre', 'Paie', 'Salaire', 1961, '2026-09-28'),
    J(7, 'Octobre', 'Paie', 'Salaire', 1961, '2026-10-28'), J(8, 'Novembre', 'Courses', 'Courses', 100, '2026-11-03'),
    // budget annuel Voyage 600 € (50 €/mois) entièrement dépassé en novembre
    J(9, 'Novembre', 'Billets avion', 'Voyage', 650, '2026-11-05'), J(20, 'Novembre', 'Ciné', 'Loisirs', 125, '2026-11-10'), J(41, 'Janvier', 'Paie', 'Salaire', 1961, '2026-01-28'), J(42, 'Février', 'Paie', 'Salaire', 1961, '2026-02-28'), J(43, 'Juillet', 'Paie', 'Salaire', 1961, '2026-07-28'), J(30, 'Juin', 'Escape', 'Escape', 90, '2026-06-10'), J(25, 'Novembre', 'Resto', 'Divers', 10, '2026-11-10'), J(26, 'Octobre', 'Resto', 'Divers', 15, '2026-10-10'), J(27, 'Septembre', 'Resto', 'Divers', 12, '2026-09-10'), J(21, 'Août', 'Ciné', 'Loisirs', 130, '2026-08-10'), J(22, 'Septembre', 'Jeu', 'Loisirs', 90, '2026-09-10'), J(23, 'Octobre', 'Concert', 'Loisirs', 120, '2026-10-10'), J(24, 'Octobre', 'Courses', 'Courses', 280, '2026-10-10')],
  prefs: {}, adds: [], prefsSet: []
};
function donnees() {
  return { categories: [
      { ligne: 10, nom: 'Salaire', groupe: 'Revenus', type: 'Revenu', budget: null, suivi: '' },
      { ligne: 11, nom: 'Courses', groupe: 'Vie courante', type: 'Dépense', budget: 300, suivi: 'Mensuel' },
      { ligne: 12, nom: 'Loisirs', groupe: 'Loisirs', type: 'Dépense', budget: 100, suivi: 'Mensuel' },
      { ligne: 13, nom: 'Voyage', groupe: 'Loisirs', type: 'Dépense', budget: 50, suivi: 'Annuel' },
      { ligne: 15, nom: 'Divers', groupe: 'Divers', type: 'Dépense', budget: 80, suivi: 'Mensuel' },
      { ligne: 16, nom: 'Escape', groupe: 'Loisirs', type: 'Dépense', budget: 20, suivi: 'Annuel' },
      { ligne: 14, nom: 'Loyer', groupe: 'Charges fixes', type: 'Dépense', budget: null, suivi: '' }],
    mois: MOIS.map(m => m + ' 2026').concat(MOIS.map(m => m + ' 2027')), soldes: { '2026': 1000 }, debut: null,
    echeancier: [{ ligne: 5, lib: 'Loyer', cat: 'Loyer', montant: 500, freq: 'Mensuel', jour: 5, f: 1, g: 12, h: null, i: null, pause: false }],
    journal: srv.journal.map(l => Object.assign({}, l)),
    libres: 5, controle: { mois: '', solde: null, especes: null }, avenir: [], defis: {}, prefs: JSON.parse(JSON.stringify(srv.prefs)), url: 'x', apiVersion: '5.11', anomalies: '✅', lu: new Date().toISOString() };
}
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, timezoneId: 'Europe/Paris', hasTouch: false }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.clock.setFixedTime(new Date('2027-01-05T10:00:00+01:00'));
  await p.route('**/*', async r => {
    const u = r.request().url();
    if (u.startsWith('https://script.google.com')) {
      const q = JSON.parse(r.request().postData());
      const un = o => {
        if (o.action === 'data') return { ok: true, data: donnees() };
        if (o.action === 'add') { srv.adds.push(o.ligne); return { ok: true, row: 100 + srv.adds.length }; }
        if (o.action === 'pref-set') { srv.prefsSet.push(o.cle); if (o.valeur == null) delete srv.prefs[o.cle]; else srv.prefs[o.cle] = JSON.parse(JSON.stringify(o.valeur)); return { ok: true }; }
        return { ok: true };
      };
      let res;
      if (q.action === 'lot') { const ops = q.ops || q.lot || q.envois || []; const l = ops.map(o => un(Object.assign({ action: o.action }, o.payload || o))); res = { ok: true, res: l, resultats: l }; } else res = un(q);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(res) });
    }
    if (u.startsWith('http://app.test/')) { const f = path.join(DIR, decodeURIComponent(new URL(u).pathname.slice(1)) || 'index.html'); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.fulfill({ path: path.join(DIR, 'index.html') }); }
    return r.fulfill({ status: 200, body: '' });
  });
  await p.addInitScript(([api]) => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('jauge.key', JSON.stringify('k')); localStorage.setItem('jauge.api', JSON.stringify(api)); localStorage.setItem('jauge.apiDefautVu', JSON.stringify(api)); localStorage.setItem('jauge.tutoVu', 'true'); } }, [API]);
  // page précédente dans l'historique (comme le lanceur du téléphone) pour voir si « retour » quitte l'appli
  await p.addInitScript(() => { window.__conseilsTest = true; }); // (9.108) conseils réservés à 2027+ et rappel trimestriel : ce vieux test garde ses données de 2026
  await p.goto('http://app.test/avant.html'); await p.evaluate(() => { document.body.innerHTML = 'AVANT'; });
  await p.goto('http://app.test/index.html'); await p.waitForTimeout(2500);
  const attendre = async () => { for (let i = 0; i < 60; i++) { if (await p.evaluate(() => !S.queue.length && !S.busy)) return; await p.waitForTimeout(250); } };
  const txt = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/[\s\u00a0\u202f]+/g, ' ').trim() : null; }, s);
  const R = {}, ok = {};
  await p.evaluate(() => { S.tab = 'home'; rendre(); }); await p.waitForTimeout(800);
  R.carte = await txt('.debm'); R.conseils = await p.evaluate(() => conseilsAnnuels().map(o => o.cat + ' ' + o.sens + ' ' + o.v + ' : ' + o.txt));
  await p.screenshot({ path: path.join(SHOTS, 'debm.png') });
  await p.click('.debm [data-act=debm-bud]'); await p.waitForTimeout(600);
  R.feuille = await txt('#sheetIn .consl'); await p.screenshot({ path: path.join(SHOTS, 'conseils.png') });
  await p.click('#sheetIn [data-act=bud-conseil]'); await p.waitForTimeout(400); await attendre();
  R.apres = await p.evaluate(() => ({ loisirs: catMap().Loisirs.budget, conseils: conseilsBudgets().length }));
  await p.click('#sheetIn [data-act=close]').catch(() => {}); await p.waitForTimeout(500);
  R.carte2 = await txt('.debm');
  await p.click('.debm [data-act=debm-x]'); await p.waitForTimeout(300); R.carte3 = await txt('.debm');
  console.log(JSON.stringify(R, null, 1)); console.log('ERREURS JS:', errs.length ? errs : 'aucune');
  await b.close();
})();
