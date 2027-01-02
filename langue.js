// LANGUES (9.193) : l'appli reste écrite en français ; ce fichier traduit seulement ce qui est AFFICHÉ.
// Les données (libellés, catégories, mois), les calculs et le script Google ne changent jamais : on peut revenir au français à tout moment.
// Chargé seulement si une autre langue est choisie. Le dictionnaire (langue-en.js) donne window.DICO = { code, mots: { français: traduction } } ;
// {0}, {1}… y tiennent la place de ce que l'appli calcule. Fabrication et contrôle du dictionnaire : outils/langues/.
(() => {
  const D = window.DICO; if (!D) return;
  const net = s => s.replace(/\s+/g, ' ').trim(), bas = s => s.toLowerCase(), TROU = /\{(\d+)\}/g, lettres = s => (s.replace(TROU, '').match(/\p{L}/gu) || []).length;
  const EX = new Map(), MIN = new Map(), MOTIFS = [], esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mettre = (f, t) => { if (!EX.has(f)) EX.set(f, t); if (!MIN.has(bas(f))) MIN.set(bas(f), t); };
  const sep = [];
  for (const [f, t] of Object.entries(D.mots)) {
    if (!/\{\d+\}/.test(f)) { mettre(f, t); continue; }
    const ordre = [...f.matchAll(TROU)].map(m => +m[1]), fixes = f.split(/\{\d+\}/), long = fixes.reduce((a, b) => b.length > a.length ? b : a, '').trim();
    MOTIFS.push({ re: new RegExp('^' + fixes.map(x => esc(net(' ' + x + ' ') ? x : x)).join('(.*?)') + '$', 'su'), t, ordre, long, n: lettres(f) });
    // L'appli met souvent du gras au milieu d'une phrase : chaque morceau doit pouvoir être traduit seul
    const o2 = [...t.matchAll(TROU)].map(m => +m[1]); if (o2.join() === ordre.join()) { const e = t.split(/\{\d+\}/); fixes.forEach((x, i) => { if (lettres(x) > 1 && net(e[i])) sep.push([net(x), net(e[i])]); }); }
  }
  sep.forEach(([f, t]) => { if (f.length > 3) mettre(f, t); });
  MOTIFS.sort((a, b) => b.n - a.n);
  // ----- nombres et dates
  const nombre = (s, d) => s.replace(/[ \u00a0\u202f]/g, ',') + (d ? '.' + d.slice(1) : '');
  const NB = '(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+)(,\\d+)?';
  const chiffres = s => s.replace(new RegExp('(^|[^\\d,.])' + NB + '[ \\u00a0\\u202f]?€', 'g'), (_, a, n, d) => a + '€' + nombre(n, d)).replace(/(^|[^\d€,.])(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+),(\d{1,2})(?![\d,])/g, (_, a, n, d) => a + nombre(n, ',' + d)).replace(/(\d)[ \u00a0]%/g, '$1%');
  const MO = D.dates || {}, motDate = new RegExp('(?<![\\p{L}])(' + Object.keys(MO).sort((a, b) => b.length - a.length).map(esc).join('|') + ')(?![\\p{L}])', 'giu');
  const casse = (m, t) => m.length > 1 && m === m.toUpperCase() && m !== m.toLowerCase() ? t.toUpperCase() : t;
  const date = s => { if (!motDate.test(s)) { motDate.lastIndex = 0; return null; } motDate.lastIndex = 0; const reste = s.replace(motDate, '').replace(/\b1er\b/gi, '').replace(/(?<!\p{L})(le|au|du|et|de)(?!\p{L})/giu, ''); if (/\p{L}/u.test(reste)) return null;
    return s.replace(/\b1er\b/gi, '1').replace(/(?<!\p{L})(le|au|du|et|de)\s+(?=\d|\p{L})/giu, (m, w) => casse(w, { le: 'on', au: 'to', du: 'from', et: 'and', de: 'of' }[bas(w)]) + ' ').replace(motDate, m => casse(m, MO[bas(m)])); };
  // ----- une phrase
  const memo = new Map();
  function phrase(s, prof) {
    let r = EX.get(s); if (r !== undefined) return r;
    const b = bas(s); r = MIN.get(b); if (r !== undefined) return casse(s, r);
    if (!/\p{L}/u.test(s)) return null;
    if (/^(le|au|du)?\s*\d{1,2}\/\d{1,2}(\/\d+)?$/i.test(s)) return s.replace(/^(le|au|du)\s*/i, (m, w) => casse(w, { le: 'on', au: 'to', du: 'from' }[bas(w)]) + ' ');
    const d = date(s); if (d) return d;
    if (prof > 3) return null;
    for (const m of MOTIFS) { if (m.long && !s.includes(m.long)) continue; const x = m.re.exec(s); if (!x) continue;
      const P = m.ordre.map((_, i) => x[i + 1]); let sur = true;
      const T = P.map(p => { const q = net(p); if (!q || !/\p{L}{2}/u.test(q)) return p; const t = phrase(q, prof + 1); if (t === null) { sur = false; return p; } return p.replace(q, () => t); });
      if (!sur && m.n < 6) continue; // motif trop court : jamais sur un texte écrit par la personne
      const v = {}; m.ordre.forEach((k, i) => { v[k] = T[i]; }); return m.t.replace(TROU, (_, k) => v[k] === undefined ? '' : v[k]); }
    for (const c of [' · ', ' › ', ' : ']) if (s.includes(c)) { let ok = false; const q = s.split(c).map(x => { const t = phrase(x.trim(), prof + 1); if (t !== null) ok = true; return t === null ? x : t; }); if (ok) return q.join(c === ' : ' ? ': ' : c); }
    const e = /^([^\p{L}\d]+)(.+?)([^\p{L}\d]*)$/su.exec(s) || /^()(.+?)([^\p{L}\d]+)$/su.exec(s); if (e && e[2] !== s) { const t = phrase(e[2].trim(), prof + 1); if (t !== null) return e[1] + t + e[3].replace(/ ([:;!?])/, '$1'); }
    return null;
  }
  const traduire = s => { const k = net(s); if (!k) return s; let r = memo.get(k); if (r === undefined) { const t = phrase(k, 0); if (t === null && /\p{L}{3}/u.test(k)) (window.NON_TRADUITS = window.NON_TRADUITS || new Set()).add(k); r = chiffres(t === null ? k : t); if (memo.size > 6000) memo.clear(); memo.set(k, r); } return r === k ? s : /^\s*/.exec(s)[0] + r + /\s*$/.exec(s)[0]; };
  // ----- la page
  const SAUTE = 'script,style,textarea,[data-brut]', PERSO = '.jl .l>div:first-child', fait = new WeakMap(), ATT = ['aria-label', 'placeholder', 'title', 'alt'];
  function texte(n) { const s = n.data; if (fait.get(n) === s || !/[\p{L}\d]/u.test(s) && s !== ',') return; const p = n.parentElement; if (!p || p.closest(SAUTE)) return;
    const t = p.closest(PERSO) ? s : p.closest('.pad') && s === ',' ? '.' : traduire(s); if (t !== s) n.data = t; fait.set(n, t); }
  const faitA = new WeakMap();
  function attributs(e) { for (const a of ATT) { const s = e.getAttribute(a); if (!s) continue; const o = faitA.get(e) || {}; if (o[a] === s) continue; const t = traduire(s); o[a] = t; faitA.set(e, o); if (t !== s) e.setAttribute(a, t); } }
  function arbre(r) { if (r.nodeType === 3) return texte(r); if (r.nodeType !== 1) return; attributs(r); const w = document.createTreeWalker(r, 5); while (w.nextNode()) { const n = w.currentNode; if (n.nodeType === 3) texte(n); else attributs(n); } }
  window.traduireTexte = traduire;
  document.documentElement.lang = D.code; arbre(document.body);
  new MutationObserver(L => { for (const m of L) { if (m.type === 'childList') m.addedNodes.forEach(arbre); else if (m.type === 'characterData') texte(m.target); else attributs(m.target); } }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATT });
})();
