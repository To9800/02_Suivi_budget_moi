// (9.191) Copie des 3 mois : appli commune avec un compte, faux serveur et faux Google Drive.
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const DEPOT = path.resolve(process.argv[2] || '.'), SHOTS = process.argv[3]; process.argv[2] = path.join(DEPOT, 'index.html');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'commune-')); execFileSync('python3', [path.join(DEPOT, 'commun/generer.py'), '--une', path.join(DEPOT, 'commun/commun.json'), DIR], { stdio: 'ignore' });
const { serveur } = require('./serveur.js'), { fauxGoogle } = require('./base.js'), { chromium } = require('playwright'); const OK = {}, errs = [];
const ok = (k, v, i) => { OK[k] = !!v; console.log((v ? 'ok    ' : 'ÉCHEC ') + k + (v ? '' : ' ' + JSON.stringify(i))); };
const GIS = `window.google={accounts:{id:{initialize:o=>{window.__g=o},renderButton:el=>{const b=document.createElement('button');b.className='fauxG';b.textContent='Continuer avec Google';b.onclick=async()=>window.__g.callback({credential:await window.__jeton()});el.appendChild(b)},prompt(){},disableAutoSelect(){}},oauth2:{initTokenClient:c=>({requestAccessToken:o=>{window.__gis=(window.__gis||[]).concat([o]);setTimeout(()=>window.__refus?c.error_callback({type:'popup_closed'}):c.callback({access_token:'j',expires_in:3600}),20)}})}}};`;
(async () => {
  const S = await serveur(DIR), b = await chromium.launch(), G = { fichiers: {}, sheets: {}, appels: [] };
  const tel = async () => { const ctx = await b.newContext({ viewport: { width: 360, height: 780 } }), p = await ctx.newPage(); let ck = null; p.on('pageerror', e => errs.push(e.message)); await p.exposeFunction('__jeton', () => S.jeton('1', 'a@exemple.fr'));
    await p.route('**/*', async r => { const q = r.request(), u = new URL(q.url()); if (u.host !== 'app.test') return r.fulfill({ status: 200, body: '' });
      if (u.pathname.startsWith('/api/')) { const x = await S.appeler(u.pathname.slice(5), q.postData(), ck); if (x.cookie) ck = /=$/.test(x.cookie) ? null : x.cookie; return r.fulfill({ status: x.s, contentType: 'application/json', body: JSON.stringify(x.d) }); }
      const f = path.join(DIR, u.pathname === '/' ? 'index.html' : u.pathname.slice(1)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/json', body: fs.readFileSync(f) }); });
    await fauxGoogle(p, G); await p.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/javascript', body: GIS }));
    await p.addInitScript(() => { try { localStorage.setItem('jauge-commun.tutoVu', 'true'); } catch (e) {} }); p.setDefaultTimeout(8000); await p.goto('http://app.test/index.html'); await p.waitForTimeout(900); return p; };
  const p = await tel(), W = ms => p.waitForTimeout(ms), carte = () => p.evaluate(() => { rendre(); return !!$('#ccopie'); }), vieux = n => p.evaluate(n => { LS.set('copieDepuis', Date.now() - n * 864e5); LS.del('copieVu'); }, n);
  await p.click('#kgoogle .fauxG'); await W(1200);
  await p.evaluate(async () => { for (let i = 1; i <= 6; i++) await (await moteurTel()).appel({ action: 'add', key: S.key, ligne: { mois: moisLabel(S.y, S.m), lib: 'Ligne ' + i, cat: 'Courses', montant: i, date: new Date().toISOString().slice(0, 10), uid: 'u' + i } }); await rafraichir(true); });
  ok('pas_tout_de_suite', !await carte()); await vieux(89); ok('pas_a_89_jours', !await carte()); await vieux(91); ok('carte_a_91_jours', await carte());
  if (SHOTS) for (const t of ['light', 'dark']) { await p.evaluate(t => { document.documentElement.dataset.theme = t; $('#ccopie').scrollIntoView({ block: 'center' }); }, t); await p.screenshot({ path: path.join(SHOTS, 'copie-' + t + '.png') }); }
  ok('tient_en_largeur', await p.evaluate(() => $('#ccopie').scrollWidth <= $('#ccopie').clientWidth + 1));
  await p.click('#ccopie [data-act="copie-plus"]'); ok('plus_tard', !await carte()); await p.evaluate(() => LS.set('copieVu', Date.now() - 8 * 864e5)); ok('revient_apres_une_semaine', await carte());
  await p.click('#ccopie [data-act="dem-sauv"]'); await W(500); ok('sans_google', await p.evaluate(() => $('#sheet').classList.contains('on') && /ENREGISTRER UN FICHIER/.test($('#sheetIn').innerText))); await p.evaluate(() => fermer()); await W(400); await carte();
  // Fenêtre Google fermée, puis panne au milieu : message, rien ne traîne dans le Drive, la carte reste
  const go = async () => { await p.click('#ccopie [data-act="copie-drive"]'); await W(1500); }, nb = () => [Object.keys(G.fichiers).length, Object.keys(G.sheets).length].join();
  await p.evaluate(() => { window.__refus = true; }); await go(); ok('refus_dit', await p.evaluate(() => /Copie pas faite/.test($('#ferrC').textContent)) && nb() === '0,0', nb()); await p.evaluate(() => { window.__refus = false; });
  G.panne = /values:batchUpdate/; await go(); ok('panne_nettoyee', await p.evaluate(() => /Copie pas faite/.test($('#ferrC').textContent) && !LS.get('copieDrive', null)) && Object.keys(G.fichiers).length === 0 && G.appels.filter(x => x === 'DELETE /drive/v3/files/s1').length === 1, [nb(), G.appels.slice(-4)]); G.sheets = {}; ok('carte_reste', await carte());
  // Réseau coupé au milieu : rien ne peut être nettoyé tout de suite, mais la copie suivante le fait
  let coupe = false; await p.route(/googleapis\.com/, r => { if (/values:batchUpdate/.test(r.request().url())) coupe = true; return coupe ? r.abort() : r.fallback(); }); await go(); ok('coupure_dite', nb() === '1,1' && await p.evaluate(() => LS.get('copieFaits', []).length === 2), nb()); await p.unroute(/googleapis\.com/); await fauxGoogle(p, G); G.sheets = {}; await carte();
  await go(); const s1 = Object.values(G.sheets)[0], f1 = Object.values(G.fichiers)[0], J1 = f1 && JSON.parse(f1.contenu);
  ok('copie_faite', nb() === '1,1' && /^Budget · copie du \d/.test(s1.titre) && ['Ligne 1', 'Ligne 6'].every(l => s1.onglets['Dépenses et revenus'].some(x => x[2] === l)) && s1.onglets['Catégories et budgets'].length > 15, [nb(), s1 && s1.titre]);
  ok('technique_complet', J1.archive === true && J1.sheet && J1.classeur.props.APP_KEY === '' && !f1.contenu.includes(await p.evaluate(() => S.key)) && !/cookie|a@exemple/.test(f1.contenu)); ok('carte_partie', !await carte() && await p.evaluate(() => !LS.get('svg', null)));
  // Une dépense ensuite : rien ne part dans le Drive. La copie suivante est un nouveau fichier, la première ne bouge pas
  const a = G.appels.length, c1 = f1.contenu; await p.evaluate(async () => { ouvrirSaisie(null); S.form.montant = '9'; S.form.cat = 'Courses'; S.form.lib = 'Apres'; const l = $('#lib'); if (l) l.value = 'Apres'; S._saveT = 0; enregistrer(); fermer(); }); await W(1500); ok('rien_entre_deux', G.appels.length === a);
  await p.evaluate(() => { const k = LS.get('copieDrive', null); k.t -= 91 * 864e5; LS.set('copieDrive', k); LS.set('copieDepuis', 1); LS.del('copieVu'); }); ok('carte_3_mois_apres', await carte()); await go();
  ok('deuxieme_a_part', nb() === '2,2' && f1.contenu === c1 && Object.values(G.fichiers)[1].contenu.includes('Apres'), nb());
  // Un fichier enregistré compte aussi ; réglages : bouton, date et lien
  await p.evaluate(() => { LS.del('copieDrive'); LS.set('expLe', { t: Date.now(), rev: 1 }); }); ok('fichier_compte', !await carte());
  await p.evaluate(() => { LS.set('copieDrive', { t: Date.now(), url: 'https://docs.google.com/spreadsheets/d/s2' }); ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); }); await W(400); ok('reglages', await p.evaluate(() => /COPIE DANS TON GOOGLE DRIVE/.test($('#sheetIn').innerText) && /Dernière copie/.test($('#sheetIn').innerText) && !!$('#sheetIn a[href*="docs.google"]')));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'copie-reglages.png') });
  // Reprise sans compte, depuis la copie : tout revient, et la copie datée n'est jamais réécrite
  const q = await tel(); await q.evaluate(() => reprendreDepuisVerrou()); await q.waitForTimeout(600); await q.evaluate(() => reprendreDepuisVerrou()); await q.waitForTimeout(1500);
  ok('reprise', await q.evaluate(() => S.journal.filter(e => !e.deleted).length === 7 && !LS.get('svg', null) && !!S.key), await q.evaluate(() => [S.journal.length, $('#kerr0').textContent]));
  // Téléphone sans compte qui avait sa propre sauvegarde : reprendre une copie datée ne réécrit pas cette sauvegarde
  const mien = await q.evaluate(async () => { const s = await sauvegardeTel(); await s.sauver(); return LS.get('svg', null).json; }), avant = G.fichiers[mien].contenu; await p.evaluate(async () => { const s = await sauvegardeTel(); await s.copier('Budget · copie B'); });
  await q.evaluate(async () => { ouvrirReglages(); S.form = { mode: 'donnees' }; rendreForm(); await restaurerDrive(); await restaurerDrive(); await (await sauvegardeTel()).sauver(); }); ok('sauvegarde_d_avant_intacte', G.fichiers[mien].contenu === avant && await q.evaluate(m => LS.get('svg', null).json !== m, mien));
  console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune')); const ko = Object.values(OK).filter(x => !x).length + errs.length; console.log('VERDICT: ' + (ko ? 'ÉCHEC' : 'OK')); await b.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
