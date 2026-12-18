// (9.147) Import d'un fichier Excel du budget (appli commune sans tableur). Usage : node outils/tests/lotImportXlsx.js <dépôt> [captures]
// Le faux fichier vient de faire_xlsx.py (mêmes cellules que le Google Sheet, aucune donnée réelle).
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const DEPOT = path.resolve(process.argv[2] || '.'); const SHOTS = process.argv[3];
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'commune-')); execFileSync('python3', [path.join(DEPOT, 'commun/generer.py'), '--une', path.join(DEPOT, 'commun/commun.json'), DIR], { cwd: DEPOT, stdio: 'ignore' });
const xl = path.join(DIR, 'faux.xlsx'), att = path.join(DIR, 'faux.json'); execFileSync('python3', [path.join(__dirname, 'faire_xlsx.py'), xl, att]); const A = JSON.parse(fs.readFileSync(att, 'utf8'));
process.argv[2] = path.join(DIR, 'index.html'); const B = require('./base.js'); const { chromium } = require('playwright');
const OK = {}, R = {}; const ok = (k, v, info) => { OK[k] = !!v; R[k] = info; };
const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
async function ouvrir(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = [];
  await p.clock.setFixedTime(new Date('2026-12-18T10:00:00')); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', async r => { const u = r.request().url();
    if (u.startsWith('https://script.google.com')) return r.abort();
    if (/^http:\/\/app\.test\/(moteur\.js|sauvegarde\.js|importxlsx\.js|apps-script\/Code\.js)/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(DIR, new URL(u).pathname.slice(1))) });
    if (u.startsWith('http://app.test/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html }); return r.fallback(); });
  await B.fauxGoogle(p); await p.addInitScript(() => { try { localStorage.setItem('jauge-commun.tutoVu', 'true'); } catch (e) {} });
  await p.goto('http://app.test/index.html'); await p.waitForTimeout(1500); return { p, ctx, errs };
}
(async () => {
  const b = await chromium.launch(); let { p, ctx, errs } = await ouvrir(b);
  await p.evaluate(() => { document.querySelectorAll('#lock details')[0].open = true; }); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#kxls')]); await fc.setFiles(xl); await p.waitForTimeout(1500);
  const a = await p.evaluate(() => ({ t: $('#kxls').textContent, lock: !$('#lock').hidden, e: $('#kerr0').textContent }));
  ok('A_resume', a.lock && new RegExp('IMPORTER ' + A.journal + ' LIGNES DU JOURNAL, ' + A.categories + ' CATÉGORIES, ' + A.echeancier + ' PRÉLÈVEMENTS').test(a.t), a);
  await p.click('#kxls'); await p.waitForTimeout(3000);
  const c = await p.evaluate(() => ({ lock: !$('#lock').hidden, mode: S.mode, api: S.api, nj: S.journal.length, cats: S.data.categories.map(x => x.nom), lidl: S.journal.find(e => /Lidl/.test(e.lib)), resto: S.journal.find(e => /Resto/.test(e.lib)),
    ech: S.data.echeancier.map(e => [e.lib, e.montant, e.jour, !!e.pause]), sol: S.data.soldes, mois: S.data.mois.length, bud: (S.data.categories.find(x => x.nom === 'Courses') || {}).budget, suivi: (S.data.categories.find(x => x.nom === 'Voyages') || {}).suivi }));
  ok('B_import', !c.lock && c.mode === 'tel' && c.api === '' && c.nj === A.journal && c.cats.length === A.categories && !c.cats.some(x => /libre/i.test(x)) && c.ech.length === A.echeancier, { mode: c.mode, nj: c.nj, cats: c.cats, ech: c.ech });
  ok('C_details', c.lidl && c.lidl.especes && c.lidl.date === '2026-11-03' && Math.abs(c.lidl.srv.montant - 54.3) < 1e-9 && c.resto && c.resto.enLigne && c.ech.some(e => e[0] === 'Netflix' && e[3] === true && e[2] === 12) && c.ech.some(e => e[0] === 'Loyer' && e[1] === -650 && e[2] === 5) && c.bud === 300 && c.suivi === 'Annuel' && c.sol['2026'] === 1500.5, c);
  const d = await p.evaluate(() => { const r = S.journal.filter(e => e.srv && e.srv.mois === 'Décembre 2026').map(e => e.srv.montant); return r; });
  ok('D_ligneSansLibelle', d.includes(-3) && d.includes(12.5), d);
  // saisie possible ensuite, et réouverture
  await p.evaluate(() => { fermer(); ouvrirSaisie(null); }); await p.waitForTimeout(300);
  await p.evaluate(() => { S.form.montant = '5'; S.form.cat = 'Courses'; S.form.lib = 'Après import'; S._saveT = 0; enregistrer(); }); await p.waitForTimeout(1200);
  await p.reload(); await p.waitForTimeout(2500);
  const e = await p.evaluate(async () => { await rafraichir(true); return { lock: !$('#lock').hidden, n: S.journal.length, ap: !!S.journal.find(x => /Après import/.test(x.lib)), lidl: !!S.journal.find(x => /Lidl/.test(x.lib)) }; });
  ok('E_apresImport', !e.lock && e.n === A.journal + 1 && e.ap && e.lidl, e);
  if (SHOTS) { await p.evaluate(() => { fermer(); S.tab = 'home'; rendre(); scrollTo(0, 0); }); await p.screenshot({ path: path.join(SHOTS, 'import-accueil.png') }); }
  // Réglages : import avec 2e toucher
  await p.evaluate(() => { ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); });
  const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="xlsx-import"]')]); await fc2.setFiles(xl); await p.waitForTimeout(1200);
  const f1 = await p.evaluate(() => $('#sheetIn').innerText); await p.click('[data-act="xlsx-import"]'); await p.waitForTimeout(2500);
  const f2 = await p.evaluate(() => ({ n: S.journal.length, ap: !!S.journal.find(x => /Après import/.test(x.lib)) }));
  ok('F_reglages', /TOUCHE ENCORE : IMPORTER/.test(f1) && /REMPLACER CE TÉLÉPHONE/.test(f1) && f2.n === A.journal && !f2.ap, { f1: f1.slice(-260), f2 });
  // fichier qui n'est pas un budget
  const o = await ouvrir(b); fs.writeFileSync(path.join(DIR, 'mauvais.xlsx'), 'pas un zip');
  await o.p.evaluate(() => { document.querySelectorAll('#lock details')[0].open = true; }); const [fc3] = await Promise.all([o.p.waitForEvent('filechooser'), o.p.click('#kxls')]); await fc3.setFiles(path.join(DIR, 'mauvais.xlsx')); await o.p.waitForTimeout(1200);
  const g = await o.p.evaluate(() => ({ lock: !$('#lock').hidden, e: $('#kerr0').textContent })); ok('G_mauvaisFichier', g.lock && /Pas importé|pas un fichier Excel|n'est pas/.test(g.e), g);
  // H : fichier abîmé au milieu → message clair, rien n'est importé
  { const buf = fs.readFileSync(xl); const mid = Math.floor(buf.length / 2); for (let i = 0; i < 40; i++) buf[mid + i] = 0x41; fs.writeFileSync(path.join(DIR, 'abime.xlsx'), buf);
    const o3 = await ouvrir(b); await o3.p.evaluate(() => { document.querySelectorAll('#lock details')[0].open = true; });
    const [fc4] = await Promise.all([o3.p.waitForEvent('filechooser'), o3.p.click('#kxls')]); await fc4.setFiles(path.join(DIR, 'abime.xlsx')); await o3.p.waitForTimeout(1500);
    const h = await o3.p.evaluate(() => ({ lock: !$('#lock').hidden, e: $('#kerr0').textContent, t: $('#kxls').textContent })); ok('H_fichierAbime', h.lock && !/TOUCHE ENCORE/.test(h.t) && /Pas importé : fichier Excel abîmé/.test(h.e), h); await o3.ctx.close(); }
  // I : import dans Réglages : jeu, tirelires et envies du téléphone gardés ; refus s'il reste un envoi en attente
  await p.evaluate(async () => { setPref('tirelires', [{ n: 'Voyage test', o: 500, d: '2027-06' }]); await new Promise(x => setTimeout(x, 300)); ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); document.querySelectorAll('.toast,#toast').forEach(x => x.classList.remove('on')); });
  const [fc5] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="xlsx-import"]')]); await fc5.setFiles(xl); await p.waitForTimeout(1200);
  await p.evaluate(() => { S.queue.push({ action: 'add', u: 'x', ligne: {} }); }); await p.click('[data-act="xlsx-import"]'); await p.waitForTimeout(1500);
  const i1 = await p.evaluate(() => ({ err: ($('#ferrF') || {}).textContent, n: S.journal.length })); await p.evaluate(() => { S.queue = []; sauver(); });
  ok('I_envoisEnAttente', /envois en attente/.test(i1.err) && i1.n === A.journal, i1);
  await p.evaluate(() => { fermer(); ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); document.querySelectorAll('.toast,#toast').forEach(x => x.classList.remove('on')); });
  const [fc6] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="xlsx-import"]')]); await fc6.setFiles(xl); await p.waitForTimeout(1200); await p.click('[data-act="xlsx-import"]'); await p.waitForTimeout(2500);
  const i2 = await p.evaluate(() => ({ tir: JSON.stringify(getPref('tirelires', null) || ''), n: S.journal.length })); ok('I_reglagesGardes', /Voyage test/.test(i2.tir) && i2.n === A.journal, i2);
  const err = errs.filter(x => !/Failed to load resource|net::/.test(x));
  console.log(JSON.stringify(R, null, 1)); const bad = Object.keys(OK).filter(k => !OK[k]); console.log(bad.length ? 'ÉCHEC: ' + bad.join(', ') : 'VERDICT: OK'); console.log('ERREURS JS: ' + (err.length ? err.join(' | ') : 'aucune')); await b.close();
})().catch(e => { console.log('ERREUR TEST', String(e.stack).split('\n').slice(0,6).join(' | ')); process.exit(1); });
