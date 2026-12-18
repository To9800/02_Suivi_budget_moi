// (9.147) Import d'un fichier Excel (.xlsx) du budget (Google Sheets › Télécharger › Excel) : lu dans le téléphone, rien n'est envoyé.
// Lit les mêmes cellules que lireDonnees_() de apps-script/Code.js et rend la même forme de données.
// Usage : const data = await LireXlsx(arrayBuffer)   (rejette avec un message en français si ce n'est pas un budget)
(function () {
  const TITRE_PAYE = 'Payé en', COL_DATE = 13, COL_PAYE = 14;
  async function dezipper(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf); let fin = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
    if (fin < 0) throw new Error("ce fichier n'est pas un fichier Excel (.xlsx)");
    const n = v.getUint16(fin + 10, true); let p = v.getUint32(fin + 16, true); const F = {}, dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('fichier Excel abîmé');
      const meth = v.getUint16(p + 10, true), csz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const nom = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
      if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(nom)) continue;
      const d0 = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), brut = u8.subarray(d0, d0 + csz);
      if (meth === 0) F[nom] = dec.decode(brut);
      else if (meth === 8) { try { const s = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw')); F[nom] = dec.decode(await new Response(s).arrayBuffer()); } catch (e) { throw new Error('fichier Excel abîmé : retélécharge-le depuis Google Sheets'); } }
    }
    return F;
  }
  const xml = t => { const d = new DOMParser().parseFromString(t, 'application/xml'); if (d.querySelector('parsererror')) throw new Error('fichier Excel abîmé : retélécharge-le depuis Google Sheets'); return d; };
  const MOIS_FR = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  // Un mois écrit comme une vraie date dans le fichier (ex. 01/01/2026 au format « mmmm aaaa ») arrive en nombre : on le remet en « Janvier 2026 ».
  const moisTexte = v => { if (typeof v === 'number' && v > 36000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return MOIS_FR[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); } return v == null ? '' : String(v); };
  const colN = s => { let n = 0; for (const c of s) n = n * 26 + c.charCodeAt(0) - 64; return n; };
  function feuille(txt, SS) {
    const R = {}; xml(txt).querySelectorAll('c').forEach(c => {
      const m = /^([A-Z]+)(\d+)$/.exec(c.getAttribute('r') || ''); if (!m) return;
      const t = c.getAttribute('t'), ve = c.querySelector('v'); let val = null;
      if (t === 'inlineStr') val = Array.from(c.querySelectorAll('t')).map(x => x.textContent).join('');
      else if (ve) { const s = ve.textContent; val = t === 's' ? (SS[+s] == null ? '' : SS[+s]) : t === 'b' ? s === '1' : (t === 'str' || t === 'e') ? s : (s === '' ? null : Number(s)); }
      if (val === null || (t === 'e')) return;
      (R[+m[2]] || (R[+m[2]] = {}))[colN(m[1])] = val;
    }); return R;
  }
  const iso = serial => { const d = new Date(Math.round((serial - 25569) * 86400000)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  const txt = v => (v == null ? '' : String(v)).trim();
  const num = v => typeof v === 'number' ? v : (v === '' || v == null ? null : (Number(v) || null));
  window.LireXlsx = async function (buf) {
    if (typeof DecompressionStream === 'undefined') throw new Error('ton téléphone est trop ancien pour lire un fichier Excel (iPhone : iOS 16.4 ou plus récent)');
    const F = await dezipper(buf); if (!F['xl/workbook.xml']) throw new Error("ce fichier n'est pas un fichier Excel (.xlsx)");
    const SS = F['xl/sharedStrings.xml'] ? Array.from(xml(F['xl/sharedStrings.xml']).querySelectorAll('si')).map(si => Array.from(si.querySelectorAll('t')).map(x => x.textContent).join('')) : [];
    const rel = {}; xml(F['xl/_rels/workbook.xml.rels'] || '<r/>').querySelectorAll('Relationship').forEach(r => { rel[r.getAttribute('Id')] = r.getAttribute('Target'); });
    const wb = xml(F['xl/workbook.xml']), S = {};
    wb.querySelectorAll('sheet').forEach(s => { const id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'), tg = String(rel[id] || '').replace(/^\/?(xl\/)?/, ''), f = F['xl/' + tg]; if (f) S[s.getAttribute('name')] = () => feuille(f, SS); });
    if (!S['Paramètres'] || !S['Journal'] || !S['Échéancier']) throw new Error("ce fichier ne ressemble pas à un budget de l'appli (onglets Paramètres, Journal et Échéancier attendus)");
    const par = S['Paramètres'](), jou = S['Journal'](), ech = S['Échéancier'](), av = S['À venir'] ? S['À venir']() : {};
    const c = (L, r, k) => (L[r] || {})[k];
    const categories = []; for (let r = 10; r <= 40; r++) { const nom = txt(c(par, r, 1)); if (!nom || /libre/i.test(nom)) continue; const b = c(par, r, 4);
      categories.push({ ligne: r, nom, groupe: txt(c(par, r, 2)), type: txt(c(par, r, 3)), budget: typeof b === 'number' ? b : null, suivi: txt(c(par, r, 5)) }); }
    if (!categories.length) throw new Error("aucune catégorie trouvée dans l'onglet Paramètres");
    const mois = []; Object.keys(par).map(Number).filter(r => r >= 4).sort((a, b) => a - b).forEach(r => { const m = txt(moisTexte(c(par, r, 14))); if (m) mois.push(m); });
    const soldes = {}; for (let r = 52; r <= 200; r++) { const a = c(par, r, 1), s = c(par, r, 2); if (a != null && a !== '' && typeof s === 'number') soldes[String(a)] = s; }
    const echeancier = []; Object.keys(ech).map(Number).filter(r => r >= 5).sort((a, b) => a - b).forEach(r => { const L = ech[r], lib = txt(L[1]); if (!lib) return;
      echeancier.push({ ligne: r, lib, cat: txt(L[2]), montant: typeof L[3] === 'number' ? L[3] : null, freq: txt(L[4]), jour: parseInt(String(L[5] == null ? '' : L[5]).replace(/\D/g, ''), 10) || null, f: num(L[6]), g: num(L[7]), h: num(L[8]), i: num(L[9]), pause: L[10] === true }); });
    let colP = 0; for (let k = COL_PAYE; k <= COL_PAYE + 40; k++) if (txt(c(jou, 4, k)) === TITRE_PAYE) { colP = k; break; }
    const journal = []; Object.keys(jou).map(Number).filter(r => r >= 5).sort((a, b) => a - b).forEach(r => { const L = jou[r];
      if ((L[1] == null || L[1] === '') && (L[2] == null || L[2] === '') && (L[3] == null || L[3] === '') && (L[4] == null || L[4] === '')) return;
      const l = { row: r, mois: moisTexte(L[1]), lib: String(L[2] == null ? '' : L[2]), cat: String(L[3] == null ? '' : L[3]), montant: L[4] == null ? '' : L[4], date: typeof L[COL_DATE] === 'number' ? iso(L[COL_DATE]) : (/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(txt(L[COL_DATE])) ? RegExp.$3 + '-' + RegExp.$2 + '-' + RegExp.$1 : null) };
      const p = colP ? txt(L[colP]) : ''; if (/^esp[eè]ces$/i.test(p)) l.especes = true; else if (/^en\s*ligne$/i.test(p)) l.enLigne = true;
      journal.push(l); });
    const avenir = []; Object.keys(av).map(Number).filter(r => r >= 4).sort((a, b) => a - b).forEach(r => { const L = av[r]; if (txt(L[2]) === '' && (L[4] == null || L[4] === '')) return;
      avenir.push({ row: r, mois: txt(moisTexte(L[1])), lib: txt(L[2]), cat: txt(L[3]), montant: typeof L[4] === 'number' ? L[4] : Number(L[4]) || 0, fait: L[5] === true, jour: num(L[6]) }); });
    const controle = { mois: txt(c(par, 43, 2)), solde: typeof c(par, 44, 2) === 'number' ? c(par, 44, 2) : null, especes: typeof c(par, 45, 2) === 'number' ? c(par, 45, 2) : null };
    return { categories, mois, soldes, debut: null, echeancier, journal, libres: 0, controle, avenir, defis: {}, prefs: {}, url: '', lu: new Date().toISOString() };
  };
})();
