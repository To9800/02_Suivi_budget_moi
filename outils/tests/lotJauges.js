// (9.185) Les 14 jauges suivent les couleurs du thème : aucun fond fixe, traits lisibles sur tous les thèmes et ambiances
const fs = require('fs'), path = require('path'); const APP = path.resolve(process.argv[2] || '.'), CAP = process.argv[3];
process.argv[2] = path.join(APP, 'index.html'); const B = require('./base.js'), { chromium } = require('playwright');
let ko = 0; const ok = (n, c, d) => { if (!c) ko++; console.log((c ? '✅ ' : '❌ ') + n + (d ? ' · ' + d : '')); };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync(process.argv[2], 'utf8');
  const { p, errs } = await B.page(b, '2026-12-30T09:00:00', B.journal('2026-11-01', '2026-12-30', k => k.endsWith('5')), {}, {});
  const cth = [...new Set([...html.matchAll(/data-cth=([a-z]+)/g)].map(x => x[1]))], amb = [...new Set([...html.matchAll(/data-amb=([a-z]+)/g)].map(x => x[1]))].filter(a => a !== 'aucune');
  const r = await p.evaluate(({ cth, amb }) => {
    const d = document.documentElement.dataset, faibles = [], fixes = [], cassees = [];
    const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d', { willReadFrequently: true });
    const px = (...c) => { x.clearRect(0, 0, 1, 1); c.forEach(k => { x.fillStyle = k; x.fillRect(0, 0, 1, 1); }); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const ctr = (a, b) => { const [m, n] = [lum(a), lum(b)].sort((u, v) => v - u); return (m + .05) / (n + .05); };
    const T = [['clair', 'defaut', 'aucune', 'light'], ['sombre', 'defaut', 'aucune', 'dark']]
      .concat(cth.map(c => [c, c, 'aucune', ['kraft', 'poudre', 'sauge', 'menthe'].includes(c) ? 'light' : 'dark']), amb.map(a => [a, 'defaut', a, AMB_SOMBRES.includes(a) ? 'dark' : 'light']));
    const z = document.createElement('div'); document.body.append(z); let n = 0; document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important}</style>');
    for (const [nom, c, a, t] of T) { d.cth = c; d.amb = a; d.theme = t; const cs = getComputedStyle(document.documentElement), papier = cs.getPropertyValue('--paper').trim();
      for (const s of SKINS.filter(s => s.id !== 'classique')) for (const f of [0, .35, 1]) { z.innerHTML = skinSVG(s.id, f, 'var(--ok)', .5); n++;
        const svg = z.querySelector('svg'); if (!svg || /undefined|NaN/.test(svg.outerHTML)) { cassees.push(nom + '/' + s.id); continue; }
        const fond = svg.querySelector('rect[rx="18"]'); if (fond && fond.getAttribute('fill') !== 'var(--card)') fixes.push(s.id);
        const F = fond ? px(papier, getComputedStyle(fond).fill) : px(papier);
        // l'aiguille, les textes et l'arc plein se détachent du fond
        svg.querySelectorAll('.aig path,text,.pulse,.charge').forEach(e => { const q = getComputedStyle(e); const k = [q.fill, q.stroke].find(v => v && v !== 'none' && !v.startsWith('url')); if (!k || /⛽|🌡/.test(e.textContent)) return;
          const v = ctr(px(papier, k), s.id === 'chrono' ? px(papier, cs.getPropertyValue('--soft')) : F); if (v < 2) faibles.push(nom + '/' + s.id + ' ' + e.tagName + ' ' + k + ' ' + v.toFixed(2)); }); } }
    z.remove(); return { n, themes: T.length, fixes: [...new Set(fixes)], cassees, faibles: [...new Set(faibles)] };
  }, { cth, amb });
  ok('toutes les jauges se dessinent', !r.cassees.length && r.themes > 25, r.n + ' dessins, ' + r.themes + ' thèmes');
  ok('aucun fond fixe', !r.fixes.length, r.fixes.join(', '));
  ok('aiguilles, textes et arcs lisibles partout', !r.faibles.length, r.faibles.slice(0, 40).join(' | '));
  if (CAP) { fs.mkdirSync(CAP, { recursive: true }); for (const [a, c, t] of [['noel', 'defaut', 'dark'], ['aucune', 'defaut', 'light'], ['aucune', 'nuit', 'dark'], ['sakura', 'defaut', 'light']]) {
    await p.evaluate(([a, c, t]) => { const d = document.documentElement.dataset; d.amb = a; d.cth = c; d.theme = t; const g = document.querySelector('.gauge svg'); g.outerHTML = skinSVG('reservoir', .3, 'var(--ok)', null); }, [a, c, t]);
    await p.waitForTimeout(1200); await p.screenshot({ path: path.join(CAP, a + '-' + c + '.png') }); } }
  await b.close(); console.log('ERREURS JS: ' + (errs.length ? errs.join(' | ') : 'aucune')); console.log('VERDICT: ' + (ko || errs.length ? 'ÉCHEC' : 'OK')); process.exit(ko || errs.length ? 1 : 0);
})();
