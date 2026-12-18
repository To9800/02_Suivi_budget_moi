// ============================================================================================
// SAUVEGARDE DANS LE GOOGLE DRIVE DE LA PERSONNE (phase 2, mode « données sur ce téléphone »)
// - Connexion Google dans l'appli (Google Identity Services), accès limité aux fichiers CRÉÉS PAR L'APPLI (drive.file) :
//   l'appli ne voit rien d'autre du Drive. Aucun serveur entre le téléphone et le Drive : personne d'autre ne voit les données.
// - Deux fichiers dans le Drive : un Google Sheet « Jauge · sauvegarde » (mêmes onglets que le fichier budget, valeurs
//   seulement) pour lire ses données, et un fichier technique (JSON) pour tout restaurer sur un nouveau téléphone.
// - Google ne donne l'accès que pour 1 h : pendant ce temps la sauvegarde suit chaque changement ; ensuite il faut un geste
//   (bouton « Sauvegarder ») pour le renouveler.
// Chargé seulement en mode téléphone (comme moteur.js).
// ============================================================================================
(function () {
  'use strict';
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const NOM_SHEET = 'Jauge · sauvegarde', NOM_JSON = 'Jauge · sauvegarde technique (ne pas modifier).json';
  const ONGLETS = ['Journal', 'Échéancier', 'Paramètres', 'À venir'];
  // Noms lisibles des onglets du Google Sheet de copie (le classeur du téléphone garde les noms du fichier budget).
  const TITRES = { 'Journal': 'Dépenses et revenus', 'Échéancier': 'Prélèvements', 'Paramètres': 'Catégories et budgets', 'À venir': 'À venir' };
  const pad = n => String(n).padStart(2, '0');

  let gisPromesse = null;
  function chargerGIS() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return gisPromesse || (gisPromesse = new Promise((ok, ko) => {
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => ok(); s.onerror = () => { gisPromesse = null; ko(new Error('Connexion à Google impossible (pas de réseau ?)')); };
      document.head.appendChild(s);
    }));
  }

  // Grille de valeurs d'un onglet imité (moteur.js) : mêmes lignes et colonnes que le fichier, dates en jj/mm/aaaa.
  function grille(o, nom, serie) {
    const der = Object.keys(o.v).reduce((m, k) => Math.max(m, +k), 0), larg = o.c;
    const num = d => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
    const val = x => x && typeof x === 'object' && x.$d ? (serie ? num(x.$d) : x.$d.slice(8, 10) + '/' + x.$d.slice(5, 7) + '/' + x.$d.slice(0, 4)) : (x === undefined || x === null ? '' : x);
    // Même règle que moteur.js (typeDe) et que la formule Paramètres!C du fichier : « Retrait » si le nom d'une catégorie d'Épargne commence par « retrait »
    const type = (g, nom) => !g ? '' : g === 'Revenus' ? 'Revenu' : g === 'Épargne' ? (/^retrait/.test(String(nom || '').toLowerCase()) ? 'Retrait' : 'Épargne') : 'Dépense';
    const G = [];
    for (let r = 1; r <= der; r++) {
      const L = (o.v[r] || []).map(val); while (L.length < larg) L.push('');
      if (nom === 'Paramètres' && r >= 10 && r <= 40) L[2] = type(String(L[1] || '').trim(), L[0]); // colonne « Type » (formule dans le fichier)
      G.push(L.slice(0, larg));
    }
    return G.length ? G : [['']];
  }

  // Mise en page LISIBLE d'un onglet pour le Google Sheet de copie (jamais relu par l'appli) :
  // { rows : lignes à écrire (1re = titres), larg : largeur de chaque colonne (px), euro / date : colonnes à formater,
  //   sections : lignes (0 = 1re) de titre de bloc }
  function lisible(o, nom) {
    const base = grille(o, nom);
    const val = (r, c) => { const x = (o.v[r] || [])[c]; return x && typeof x === 'object' && x.$d ? x.$d : (x === undefined || x === null ? '' : x); };
    const serie = d => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
    const der = Object.keys(o.v).reduce((m, k) => Math.max(m, +k), 0);
    const vide = x => x === '' || x === undefined || x === null;
    const R = { rows: [], larg: [], euro: [], date: [], sections: [] };
    if (nom === 'Journal') {
      let cp = -1; (o.v[4] || []).forEach((x, i) => { if (i >= 13 && String(x).trim() === 'Payé en') cp = i; });
      R.rows.push(['Date', 'Mois compté', 'Libellé', 'Catégorie', 'Montant', 'Payé en']);
      for (let r = 5; r <= der; r++) {
        if ([0, 1, 2, 3].every(c => vide(val(r, c)))) continue;
        const d = val(r, 12);
        R.rows.push([/^\d{4}-\d\d-\d\d/.test(d) ? serie(String(d).slice(0, 10)) : '', val(r, 0), val(r, 1), val(r, 2), val(r, 3), cp >= 0 ? val(r, cp) : '']);
      }
      R.larg = [95, 130, 230, 190, 95, 95]; R.date = [0]; R.euro = [4];
    } else if (nom === 'Échéancier') {
      R.rows.push(['Libellé', 'Catégorie', 'Montant', 'Fréquence', 'Jour du mois', 'Premier mois', 'Dernier mois', 'Depuis (année)', 'Jusqu\'à (année)', 'En pause']);
      for (let r = 5; r <= der; r++) {
        if (vide(val(r, 0)) || String(val(r, 0)).trim() === '') continue;
        R.rows.push([val(r, 0), val(r, 1), val(r, 2), val(r, 3), val(r, 4), val(r, 5), val(r, 6), val(r, 7), val(r, 8), val(r, 9) === true ? 'Oui' : '']);
      }
      R.larg = [230, 190, 95, 95, 100, 110, 110, 110, 120, 80]; R.euro = [2];
    } else if (nom === 'Paramètres') {
      R.rows.push(['Catégorie', 'Groupe', 'Type', 'Budget', 'Suivi du budget']);
      for (let r = 10; r <= 40; r++) {
        const n = String(val(r, 0)).trim(); if (!n || /libre/i.test(n)) continue;
        R.rows.push([n, val(r, 1), base[r - 1] ? base[r - 1][2] : '', val(r, 3), val(r, 4)]);
      }
      const soldes = []; for (let r = 52; r <= der; r++) if (!vide(val(r, 0)) && typeof val(r, 1) === 'number') soldes.push([val(r, 0), val(r, 1)]);
      if (soldes.length) { R.rows.push([''], ['SOLDE AU 1ER JANVIER DE CHAQUE ANNÉE']); R.sections.push(R.rows.length - 1); R.rows.push(['Année', 'Solde']); R.sections.push(R.rows.length - 1); soldes.forEach(x => R.rows.push(x)); }
      const ct = [val(43, 1), val(44, 1), val(45, 1)];
      if (ct.some(x => !vide(x))) { R.rows.push([''], ['DERNIER CONTRÔLE DU SOLDE']); R.sections.push(R.rows.length - 1); R.rows.push(['Mois contrôlé', ct[0]], ['Solde du compte', ct[1]], ['Espèces', ct[2]]); }
      R.larg = [200, 170, 110, 110, 150]; R.euro = [3];
    } else {
      R.rows.push(['Mois', 'Libellé', 'Catégorie', 'Montant', 'Fait', 'Jour du mois']);
      for (let r = 4; r <= der; r++) {
        if (String(val(r, 1)).trim() === '' && vide(val(r, 3))) continue;
        R.rows.push([val(r, 0), val(r, 1), val(r, 2), val(r, 3), val(r, 4) === true ? 'Oui' : '', val(r, 5)]);
      }
      R.larg = [130, 230, 190, 95, 70, 100]; R.euro = [3];
    }
    return R;
  }

  function Sauvegarde(opt) {
    // opt : { clientId, LS, moteur: () => Promise<MoteurTelephone> }
    const B = this, LS = opt.LS;
    let jeton = null, expire = 0, client = null, attente = null, enCours = Promise.resolve();
    B.precharger = () => chargerGIS();
    B.etat = () => LS.get('svg', null);              // { sheet, sheetUrl, json, ids: {onglet: id}, lignes: {onglet: n}, le, rev, compte }
    B.connecte = () => !!(jeton && Date.now() < expire - 60000);
    B.aJour = rev => { const e = B.etat(); return !!(e && e.rev === rev); };

    // Demander l'accès (avec un geste de la personne : bouton). Première fois : écran de choix du compte et d'accord.
    B.connecter = async (premiere) => {
      await chargerGIS();
      return new Promise((ok, ko) => {
        const fin = r => { if (r && r.access_token) { jeton = r.access_token; expire = Date.now() + (Number(r.expires_in) || 3600) * 1000; ok(true); } else ko(new Error(r && (r.error_description || r.error) || 'accès refusé')); };
        client = google.accounts.oauth2.initTokenClient({ client_id: opt.clientId, scope: SCOPE, callback: fin, error_callback: e => ko(new Error(e && (e.message || e.type) || 'fenêtre Google fermée')) });
        const e = B.etat();
        client.requestAccessToken(Object.assign({ prompt: premiere ? 'consent' : '' }, e && e.compte ? { login_hint: e.compte } : {}));
      });
    };

    async function g(url, init) {
      const r = await fetch(url, Object.assign({}, init, { headers: Object.assign({ Authorization: 'Bearer ' + jeton }, (init && init.headers) || {}) }));
      if (r.status === 401) { jeton = null; throw new Error('accès Google expiré'); }
      if (!r.ok) { let t = ''; try { t = (await r.json()).error.message; } catch (e) {} throw new Error('Google ' + r.status + (t ? ' · ' + t : '')); }
      return r.status === 204 ? null : r.json();
    }

    // Une sauvegarde complète : fichier technique puis Google Sheet. Rien n'est écrit dans le téléphone sauf la date.
    // Les sauvegardes passent l'une après l'autre (bouton pendant une sauvegarde automatique : pas de mélange).
    B.sauver = () => (enCours = enCours.then(faire, faire));
    async function faire() {
      if (!B.connecte()) throw new Error('pas connecté au Drive');
      const M = await opt.moteur(), C = M.instantane(); if (!C) throw new Error('aucune donnée sur ce téléphone');
      const e = Object.assign({ ids: {}, lignes: {} }, B.etat() || {});
      // 1) fichier technique (JSON complet)
      const corps = JSON.stringify({ app: 'jauge', format: 1, sauve: new Date().toISOString(), sheet: e.sheet || null, sheetUrl: e.sheetUrl || null, ids: e.ids, lignes: e.lignes, local: opt.local ? opt.local() : undefined, classeur: C });
      const json = await (e.json
        ? g('https://www.googleapis.com/upload/drive/v3/files/' + e.json + '?uploadType=media&fields=id', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: corps })
          .catch(err => { if (/ 404/.test(err.message)) { e.json = null; return null; } throw err; })
        : null) || (e.json ? { id: e.json } : await creerJSON(corps));
      e.json = json.id;
      // Une seule copie de sécurité (remise à jour au plus une fois par semaine) : si une écriture abîmait le fichier principal, il reste
      // une copie de moins de 7 jours. Les anciennes copies datées (une par jour, avant la 9.150) sont supprimées.
      if (!e.copieLe || Date.now() - new Date(e.copieLe).getTime() > 6 * 864e5) {
        try {
          if (e.copie) await g('https://www.googleapis.com/upload/drive/v3/files/' + e.copie + '?uploadType=media&fields=id', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: corps }).catch(err => { if (/ 404/.test(err.message)) e.copie = null; else throw err; });
          if (!e.copie) e.copie = (await creerJSON(corps, 'Jauge · copie de sécurité (ne pas modifier).json', { jauge: 'copie' })).id;
          e.copieLe = new Date().toISOString();
          const q = encodeURIComponent("appProperties has { key='jauge' and value='copie' } and trashed=false");
          const L = await g('https://www.googleapis.com/drive/v3/files?q=' + q + '&pageSize=100&fields=files(id)');
          for (const f of (L.files || [])) if (f.id !== e.copie) await g('https://www.googleapis.com/drive/v3/files/' + f.id, { method: 'DELETE' }).catch(() => {});
        } catch (err) { /* la copie n'empêche jamais la sauvegarde */ }
      }
      // 2) Google Sheet lisible (créé une fois, puis vidé et réécrit)
      if (e.sheet) { try { await g('https://sheets.googleapis.com/v4/spreadsheets/' + e.sheet + '?fields=spreadsheetId'); } catch (err) { if (/ 404/.test(err.message)) e.sheet = null; else throw err; } }
      if (!e.sheet) {
        const s = await g('https://sheets.googleapis.com/v4/spreadsheets', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ properties: { title: NOM_SHEET, locale: 'fr_FR', timeZone: 'Europe/Paris' }, sheets: ONGLETS.map(t => ({ properties: { title: TITRES[t], gridProperties: { rowCount: 1000, columnCount: 26 } } })) }) });
        e.sheet = s.spreadsheetId; e.sheetUrl = s.spreadsheetUrl; e.ids = {}; e.lignes = {};
        s.sheets.forEach((x, i) => { e.ids[ONGLETS[i]] = x.properties.sheetId; e.lignes[ONGLETS[i]] = x.properties.gridProperties.rowCount; });
        // Le fichier technique doit connaître ce Sheet (sinon une reprise en créerait un 2e) : on le réécrit une fois
        await g('https://www.googleapis.com/upload/drive/v3/files/' + e.json + '?uploadType=media&fields=id', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ app: 'jauge', format: 1, sauve: new Date().toISOString(), sheet: e.sheet, sheetUrl: e.sheetUrl, ids: e.ids, lignes: e.lignes, local: opt.local ? opt.local() : undefined, classeur: C }) });
      }
      const G = {}; ONGLETS.forEach(t => { G[t] = lisible(C.onglets[t] || { v: {}, c: 1 }, t); });
      // Mise en page : noms lisibles, titres en gras, 1re ligne figée, largeurs, € et dates (se refait à chaque sauvegarde : un vieux Sheet se met à jour tout seul)
      const nL = t => G[t].rows.length, rq = [], rn = [];
      ONGLETS.forEach(t => {
        const id = e.ids[t]; if (id == null) return;
        if (nL(t) + 200 > (e.lignes[t] || 1000)) { e.lignes[t] = nL(t) + 700; rn.push({ updateSheetProperties: { properties: { sheetId: id, gridProperties: { rowCount: e.lignes[t], columnCount: 26 } }, fields: 'gridProperties.rowCount,gridProperties.columnCount' } }); }
        rn.push({ updateSheetProperties: { properties: { sheetId: id, title: TITRES[t], gridProperties: { frozenRowCount: 1 } }, fields: 'title,gridProperties.frozenRowCount' } });
        rq.push({ repeatCell: { range: { sheetId: id, startRowIndex: 0 }, cell: {}, fields: 'userEnteredFormat' } });
        rq.push({ repeatCell: { range: { sheetId: id, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { backgroundColor: { red: .17, green: .17, blue: .17 }, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } }, verticalAlignment: 'MIDDLE' } }, fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)' } });
        G[t].euro.forEach(c => rq.push({ repeatCell: { range: { sheetId: id, startRowIndex: 1, startColumnIndex: c, endColumnIndex: c + 1 }, cell: { userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern: '#,##0.00 "€"' }, horizontalAlignment: 'RIGHT' } }, fields: 'userEnteredFormat(numberFormat,horizontalAlignment)' } }));
        G[t].date.forEach(c => rq.push({ repeatCell: { range: { sheetId: id, startRowIndex: 1, startColumnIndex: c, endColumnIndex: c + 1 }, cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' }, horizontalAlignment: 'LEFT' } }, fields: 'userEnteredFormat(numberFormat,horizontalAlignment)' } }));
        G[t].sections.forEach(r => rq.push({ repeatCell: { range: { sheetId: id, startRowIndex: r, endRowIndex: r + 1 }, cell: { userEnteredFormat: { backgroundColor: { red: .9, green: .9, blue: .9 }, textFormat: { bold: true } } }, fields: 'userEnteredFormat(backgroundColor,textFormat)' } }));
        G[t].larg.forEach((w, c) => rq.push({ updateDimensionProperties: { range: { sheetId: id, dimension: 'COLUMNS', startIndex: c, endIndex: c + 1 }, properties: { pixelSize: w }, fields: 'pixelSize' } }));
      });
      // Noms des onglets d'abord (indispensable pour écrire au bon endroit), puis les couleurs : une erreur de mise en forme ne bloque jamais la sauvegarde.
      const bu = r => g('https://sheets.googleapis.com/v4/spreadsheets/' + e.sheet + ':batchUpdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: r }) });
      if (rn.length) await bu(rn);
      if (rq.length) { try { await bu(rq); } catch (err) { if (/ 401| 403/.test(err.message) || /expiré/.test(err.message)) throw err; } }
      const q = n => "'" + TITRES[n].replace(/'/g, "''") + "'";
      // Écrire d'abord, effacer ensuite seulement ce qui dépasse : une coupure au milieu ne laisse jamais le Sheet vide.
      for (const t of ONGLETS) { // par paquets de 1 500 lignes : une requête Sheets trop grosse échouerait dans quelques années
        const R = G[t].rows.map(L => L.concat(Array(Math.max(0, 26 - L.length)).fill('')).slice(0, 26));
        for (let k = 0; k < R.length; k += 1500) await g('https://sheets.googleapis.com/v4/spreadsheets/' + e.sheet + '/values:batchUpdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valueInputOption: 'RAW', data: [{ range: q(t) + '!A' + (k + 1), values: R.slice(k, k + 1500) }] }) });
      }
      await g('https://sheets.googleapis.com/v4/spreadsheets/' + e.sheet + '/values:batchClear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ranges: ONGLETS.map(t => q(t) + '!A' + (nL(t) + 1) + ':Z') }) });
      e.le = new Date().toISOString(); e.rev = C.rev;
      LS.set('svg', e);
      return e;
    }
    async function creerJSON(corps, nom, props) {
      const sep = 'jauge' + Math.random().toString(36).slice(2);
      const meta = { name: nom || NOM_JSON, mimeType: 'application/json', appProperties: props || { jauge: 'sauvegarde' } };
      const body = '--' + sep + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + sep + '\r\nContent-Type: application/json\r\n\r\n' + corps + '\r\n--' + sep + '--';
      return g('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + sep }, body });
    }

    // Retrouver la dernière sauvegarde technique dans le Drive (nouveau téléphone) : { sauve, classeur } ou null
    B.lireDrive = async () => {
      if (!B.connecte()) throw new Error('pas connecté au Drive');
      const q = encodeURIComponent("appProperties has { key='jauge' and value='sauvegarde' } and trashed=false");
      const L = await g('https://www.googleapis.com/drive/v3/files?q=' + q + '&orderBy=modifiedTime desc&pageSize=1&fields=files(id,modifiedTime)');
      if (!L.files || !L.files.length) return null;
      const d = await g('https://www.googleapis.com/drive/v3/files/' + L.files[0].id + '?alt=media');
      if (!d || d.app !== 'jauge' || !d.classeur || !d.classeur.onglets) throw new Error('sauvegarde illisible');
      return Object.assign(d, { id: L.files[0].id });
    };

    // (9.150) Fichier de synchronisation automatique : un Google Sheet dans LE MÊME FORMAT que le fichier budget d'origine (le script
    // Google le lit tel quel), rempli avec les données du téléphone. Avec un identifiant : le même fichier est remis à jour.
    const MOIS_NOMS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    // Le script refuse un mois absent de la colonne N de Paramètres : on l'écrit jusqu'en décembre 2050 (le script lit toute la colonne).
    function prolongerMois(rows) {
      let r0 = -1, y = 0, m = -1;
      for (let r = 3; r < rows.length; r++) { const x = rows[r][13]; if (x) { const k = String(x).split(' '); if (MOIS_NOMS.indexOf(k[0]) >= 0 && +k[1]) { r0 = r; m = MOIS_NOMS.indexOf(k[0]); y = +k[1]; } } }
      if (r0 < 0) { r0 = 2; y = new Date().getFullYear(); m = -1; }
      while (y < 2050 || (y === 2050 && m < 11)) {
        m++; if (m > 11) { m = 0; y++; } r0++;
        while (rows.length <= r0) rows.push([]);
        while (rows[r0].length < 14) rows[r0].push('');
        rows[r0][13] = MOIS_NOMS[m] + ' ' + y;
      }
    }
    // Titres au-dessus des données, comme dans le fichier budget d'origine. Le script ne lit jamais ces lignes (Journal et Échéancier dès la ligne 5,
    // À venir dès la ligne 4, catégories A10:E40) ; une case déjà remplie n'est jamais écrasée.
    const TITRES_LIGNES = { 'Journal': [4, ['Mois', 'Libellé', 'Catégorie', 'Montant'], 14], 'Échéancier': [4, ['Libellé', 'Catégorie', 'Montant', 'Fréquence', 'Jour du mois', 'Premier mois', 'Dernier mois', 'Depuis (année)', "Jusqu'à (année)", 'En pause'], 10],
      'Paramètres': [9, ['Catégorie', 'Groupe', 'Type', 'Budget', 'Suivi du budget'], 5], 'À venir': [3, ['Mois', 'Libellé', 'Catégorie', 'Montant', 'Fait', 'Jour du mois'], 6] };
    function poserTitres(G) {
      Object.keys(TITRES_LIGNES).forEach(t => { const [lig, noms] = TITRES_LIGNES[t], R = G[t]; while (R.length < lig) R.push([]); const L = R[lig - 1];
        noms.forEach((n, i) => { while (L.length <= i) L.push(''); if (L[i] === '' || L[i] === undefined) L[i] = n; }); });
    }
    // Écrit des lignes par paquets de 1 500 (une requête Sheets trop grosse échouerait dans quelques années)
    async function ecrireParPaquets(id, base, q, parOnglet) {
      for (const t of Object.keys(parOnglet)) {
        const R = parOnglet[t];
        for (let k = 0; k < R.length; k += 1500) await g(base + '/' + id + '/values:batchUpdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valueInputOption: 'RAW', data: [{ range: q(t) + '!A' + (k + 1), values: R.slice(k, k + 1500) }] }) });
      }
    }
    B.creerFichier = async (id) => {
      if (!B.connecte()) throw new Error('pas connecté au Drive');
      const M = await opt.moteur(), C = M.instantane(); if (!C) throw new Error('aucune donnée sur ce téléphone');
      const noms = ['Paramètres', 'Journal', 'Échéancier', 'À venir'], G = {}; noms.forEach(t => { G[t] = C.onglets[t] ? grille(C.onglets[t], t, true) : [['']]; });
      prolongerMois(G['Paramètres']);
      poserTitres(G);
      const q = n => "'" + n.replace(/'/g, "''") + "'", base = 'https://sheets.googleapis.com/v4/spreadsheets';
      let url = null, ids = {};
      if (id) { // fichier déjà créé : on le retrouve (supprimé ou à la corbeille → on en crée un autre)
        try {
          const f = await g('https://www.googleapis.com/drive/v3/files/' + id + '?fields=trashed');
          if (f && f.trashed) id = null;
          else { const r = await g(base + '/' + id + '?fields=spreadsheetUrl,sheets.properties'); url = r.spreadsheetUrl; (r.sheets || []).forEach(x => { ids[x.properties.title] = x.properties.sheetId; }); }
        } catch (err) { if (/ 404/.test(err.message)) id = null; else throw err; }
      }
      const bu = r => g(base + '/' + id + ':batchUpdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: r }) });
      if (!id) {
        const s = await g(base, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ properties: { title: 'Jauge · mon fichier (synchronisation automatique)', locale: 'fr_FR', timeZone: 'Europe/Paris' },
            sheets: noms.map(t => ({ properties: { title: t, gridProperties: { rowCount: Math.max(1000, G[t].length + 500), columnCount: 26 } } })) }) });
        id = s.spreadsheetId; url = s.spreadsheetUrl; s.sheets.forEach(x => { ids[x.properties.title] = x.properties.sheetId; });
      } else {
        const grands = noms.filter(t => ids[t] != null && G[t].length > 900).map(t => ({ updateSheetProperties: { properties: { sheetId: ids[t], gridProperties: { rowCount: G[t].length + 500, columnCount: 26 } }, fields: 'gridProperties.rowCount,gridProperties.columnCount' } }));
        if (grands.length) await bu(grands);
      }
      const jour = C.debut ? Math.round((Date.UTC(+C.debut.slice(0, 4), +C.debut.slice(5, 7) - 1, +C.debut.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5) : null;
      // Écrire d'abord, effacer ensuite seulement ce qui dépasse : une coupure ne laisse jamais le fichier vide
      await ecrireParPaquets(id, base, q, G);
      if (jour != null) await g(base + '/' + id + '/values:batchUpdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valueInputOption: 'RAW', data: [{ range: q('Paramètres') + '!Z1', values: [[jour]] }] }) }); // date de départ de l'Échéancier (plage « DebutEcheancier » lue par le script)
      await g(base + '/' + id + '/values:batchClear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ranges: noms.map(t => q(t) + '!A' + (G[t].length + 1) + ':Y') }) });
      // Dates en vraies dates, puis plage nommée : sans bloquer si Google refuse (l'appli compare dates et date de départ avant de basculer)
      const fmtDate = (sid, l0, l1, c0, c1) => ({ repeatCell: { range: { sheetId: sid, startRowIndex: l0, endRowIndex: l1, startColumnIndex: c0, endColumnIndex: c1 }, cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } } }, fields: 'userEnteredFormat.numberFormat' } });
      const rq = [];
      if (ids['Journal'] != null) rq.push(fmtDate(ids['Journal'], 4, undefined, 12, 13));
      Object.keys(TITRES_LIGNES).forEach(t => { if (ids[t] == null) return; const [lig, , larg] = TITRES_LIGNES[t];
        rq.push({ repeatCell: { range: { sheetId: ids[t], startRowIndex: lig - 1, endRowIndex: lig, startColumnIndex: 0, endColumnIndex: larg }, cell: { userEnteredFormat: { backgroundColor: { red: .17, green: .17, blue: .17 }, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } }, fields: 'userEnteredFormat(backgroundColor,textFormat)' } }); });
      if (jour != null && ids['Paramètres'] != null) rq.push(fmtDate(ids['Paramètres'], 0, 1, 25, 26));
      if (rq.length) { try { await bu(rq); } catch (err) { /* mise en forme seulement */ } }
      if (jour != null && ids['Paramètres'] != null) { try { await bu([{ addNamedRange: { namedRange: { name: 'DebutEcheancier', range: { sheetId: ids['Paramètres'], startRowIndex: 0, endRowIndex: 1, startColumnIndex: 25, endColumnIndex: 26 } } } }]); } catch (err) { /* déjà là (fichier remis à jour) */ } }
      return { id, url };
    };
    // Sauvegarde automatique après un changement : regroupée (20 s), seulement si l'accès Google est encore valable.
    B.planifier = (fait) => {
      clearTimeout(attente);
      attente = setTimeout(async () => {
        if (!B.connecte()) { if (fait) fait(false, 'accès Google à renouveler'); return; }
        try { await B.sauver(); if (fait) fait(true); } catch (err) { if (fait) fait(false, err.message); }
      }, opt.delai == null ? 20000 : opt.delai);
    };
  }
  window.SauvegardeDrive = Sauvegarde;
})();
