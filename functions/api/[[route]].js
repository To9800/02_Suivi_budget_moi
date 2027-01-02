// ============================================================================================
// SERVEUR DES COMPTES (Cloudflare Pages Functions + base D1 liée sous le nom « DB »)
// - Connexion : Google ou Apple (jeton d'identité vérifié ici : signature, destinataire, durée) ou code à 6 chiffres envoyé par e-mail,
//   puis un cookie de session. Aucun mot de passe. La même adresse vérifiée retrouve le même compte, quel que soit le moyen.
// - Réglages du projet Cloudflare : base « DB » ; e-mail : secret MAIL_CLE (Resend) + variable MAIL_DE ; Apple : variable APPLE_ID.
//   Un moyen sans réglage n'est pas proposé (« modes » dans la réponse « etat »).
// - Un budget par compte : une copie complète, numérotée. Une écriture faite à partir d'un vieux numéro est REFUSÉE (409) :
//   le téléphone reprend alors la version récente et rejoue ses changements dessus (moteur.js, fusionner).
// - Filet de sécurité : la dernière version de chaque jour modifié est gardée (14 au plus).
// - Sans base liée, tout répond « fermé » : l'appli cache alors la connexion et marche comme avant.
// ============================================================================================
import { TABLE_CLIENTS, essaiOuvert, gererAbonnement, arreterTout, connu } from '../_paiement.js';
const CLIENT_ID = '744152701006-9cm0gsv6sr23ipgq02jikgo5ccacrit4.apps.googleusercontent.com';
const COOKIE = '__Host-jauge-session', SESSION_J = 180, INACTIF_J = 3 * 365, GARDEES = 14, TAILLE_MAX = 1500000, JOUR = 86400000;
const TABLES = [
  TABLE_CLIENTS,
  'CREATE TABLE IF NOT EXISTS comptes (uid TEXT PRIMARY KEY, email TEXT NOT NULL, boite TEXT NOT NULL UNIQUE, cree INTEGER NOT NULL, vu INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS identites (cle TEXT PRIMARY KEY, uid TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS identites_uid ON identites (uid)',
  'CREATE TABLE IF NOT EXISTS codes (ticket TEXT PRIMARY KEY, email TEXT NOT NULL, empreinte TEXT NOT NULL, expire INTEGER NOT NULL, essais INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS limites (cle TEXT PRIMARY KEY, n INTEGER NOT NULL, fin INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS acces (jeton TEXT PRIMARY KEY, uid TEXT NOT NULL UNIQUE, cree INTEGER NOT NULL, vu INTEGER, photo INTEGER, traces TEXT)',
  'CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, uid TEXT NOT NULL, expire INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS sessions_uid ON sessions (uid)',
  'CREATE TABLE IF NOT EXISTS budgets (uid TEXT PRIMARY KEY, version INTEGER NOT NULL, le INTEGER NOT NULL, contenu TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS anciennes (uid TEXT NOT NULL, version INTEGER NOT NULL, le INTEGER NOT NULL, contenu TEXT NOT NULL, PRIMARY KEY (uid, version))'
];
const rep = (o, statut, plus) => new Response(JSON.stringify(o), { status: statut || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, plus || {}) });
const non = (error, message, statut, plus) => rep(Object.assign({ ok: false, error, message }, plus || {}), statut || 400);
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const hasard = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const empreinte = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const jour = t => Math.floor(t / JOUR);

let tablesPretes = null; const trousseaux = {};
export function preparerTables(DB) {
  return tablesPretes || (tablesPretes = DB.batch(TABLES.map(t => DB.prepare(t))).catch(e => { tablesPretes = null; throw e; }));
}
// Clés publiques de Google ou d'Apple, relues au plus une fois par minute pour un identifiant inconnu, sinon une fois par heure.
async function clePublique(url, kid) {
  const t = trousseaux[url] || (trousseaux[url] = { cles: null, le: 0 }), trouve = () => t.cles && t.cles.find(k => k.kid === kid), age = Date.now() - t.le;
  if (!t.cles || age > 3600000 || (!trouve() && age > 60000)) {
    const r = await fetch(url); if (!r.ok) throw new Error('clés publiques indisponibles');
    t.cles = (await r.json()).keys || []; t.le = Date.now();
  }
  return trouve();
}
const EMETTEURS = {
  google: { cles: 'https://www.googleapis.com/oauth2/v3/certs', iss: ['accounts.google.com', 'https://accounts.google.com'], aud: () => CLIENT_ID },
  apple: { cles: 'https://appleid.apple.com/auth/keys', iss: ['https://appleid.apple.com'], aud: env => env.APPLE_ID }
};
// « portefeuille » : autre appli de la même personne, qui se présente avec le même compte Google (identifiants permis : variable APPS_LIEES).
EMETTEURS.portefeuille = Object.assign({}, EMETTEURS.google, { aud: env => String(env.APPS_LIEES || '').split(/[\s,]+/).filter(Boolean) });
// Jeton d'identité : renvoie { cle, email, sur } ou null. Aucun champ n'est cru avant la vérification de la signature.
async function lireJeton(env, qui, t) {
  const E = EMETTEURS[qui], aud = [].concat(E.aud(env) || []), p = String(t || '').split('.'); if (!aud.length || p.length !== 3 || t.length > 5000) return null;
  let tete, corps;
  try { tete = JSON.parse(new TextDecoder().decode(b64(p[0]))); if (tete.alg !== 'RS256') return null; } catch (e) { return null; }
  const k = await clePublique(E.cles, tete.kid); if (!k) return null;
  try {
    const cle = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cle, b64(p[2]), new TextEncoder().encode(p[0] + '.' + p[1]))) return null;
    corps = JSON.parse(new TextDecoder().decode(b64(p[1])));
  } catch (e) { return null; }
  const s = Date.now() / 1000, email = adresse(corps.email);
  if (!aud.includes(corps.aud) || !E.iss.includes(corps.iss) || !(corps.exp > s) || !(corps.iat < s + 300) || !corps.sub || !email) return null;
  if (corps.email_verified !== true && corps.email_verified !== 'true') return null;
  // « sûr » : Google gère lui-même cette boîte (gmail.com ou domaine professionnel Google). Sinon l'adresse a pu changer de main depuis.
  return { cle: qui + ':' + corps.sub, email, sur: qui === 'apple' ? /@(privaterelay\.appleid|icloud|me|mac)\.com$/.test(email) : /@gmail\.com$/.test(email) || !!corps.hd };
}
const adresse = e => { e = String(e || '').trim().toLowerCase(); return e.length <= 200 && /^[^\s@<>",;:\\()[\]]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e) ? e : null; };
// Une seule boîte derrière plusieurs écritures : chez Gmail, les points et ce qui suit « + » ne comptent pas.
const boite = a => { const [n, d] = a.split('@'); return /^(gmail|googlemail)\.com$/.test(d) ? n.split('+')[0].replace(/\./g, '') + '@gmail.com' : a; };
// Compteur d'essais : false si la limite est atteinte pendant la période. Une seule requête : pas de course entre deux demandes.
export async function permis(DB, cle, max, duree) {
  const t = Date.now(), r = await DB.prepare('INSERT INTO limites (cle, n, fin) VALUES (?, 1, ?) ON CONFLICT (cle) DO UPDATE SET n = CASE WHEN fin < ? THEN 1 ELSE n + 1 END, fin = CASE WHEN fin < ? THEN excluded.fin ELSE fin END RETURNING n').bind(cle, t + duree, t, t).first();
  return r.n <= max;
}
const reseau = ip => ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; // IPv6 : tout le bloc de la box, pas une seule adresse
const adresseReseau = req => empreinte('ip' + reseau(req.headers.get('CF-Connecting-IP') || '') + new Date().toISOString().slice(0, 10)); // jamais gardée en clair
async function envoyerCode(env, a, code) {
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.MAIL_CLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_DE, to: [a], subject: code + ' : ton code de connexion', text: 'Ton code de connexion : ' + code + '\n\nTape-le dans l\'appli. Il marche pendant 10 minutes.\nNe le donne à personne. Si tu n\'as rien demandé, ignore ce message.' }) });
  if (!r.ok) throw new Error('e-mail refusé ' + r.status);
}
// Ouvre la session d'une identité vérifiée ; crée le compte à la première visite.
async function entrer(DB, g) {
  const t = Date.now(); let c = await DB.prepare('SELECT c.uid, c.email FROM identites i JOIN comptes c ON c.uid = i.uid WHERE i.cle = ?').bind(g.cle).first();
  if (!c) {
    const deja = await DB.prepare('SELECT uid, email FROM comptes WHERE boite = ?').bind(boite(g.email)).first();
    if (deja && !g.sur) return non('EMAIL_CONNU', 'Cette adresse a déjà un compte : connecte-toi avec un code par e-mail.', 409);
    if (!deja) await DB.prepare('INSERT INTO comptes (uid, email, boite, cree, vu) VALUES (?, ?, ?, ?, ?) ON CONFLICT (boite) DO NOTHING').bind(hasard(16), g.email, boite(g.email), t, t).run();
    c = await DB.prepare('SELECT uid, email FROM comptes WHERE boite = ?').bind(boite(g.email)).first();
    await DB.prepare('INSERT INTO identites (cle, uid) VALUES (?, ?) ON CONFLICT (cle) DO NOTHING').bind(g.cle, c.uid).run();
  }
  const brut = hasard(32);
  await DB.batch([DB.prepare('INSERT INTO sessions (jeton, uid, expire) VALUES (?, ?, ?)').bind(await empreinte(brut), c.uid, t + SESSION_J * JOUR),
    DB.prepare('UPDATE comptes SET vu = ? WHERE uid = ?').bind(t, c.uid), DB.prepare('DELETE FROM sessions WHERE expire < ?').bind(t),
    DB.prepare('DELETE FROM codes WHERE expire < ?').bind(t), DB.prepare('DELETE FROM limites WHERE fin < ?').bind(t)]);
  // Ménage au passage : comptes sans aucune visite depuis 3 ans (annoncé dans la page de confidentialité)
  const vieux = (await DB.prepare('SELECT uid FROM comptes WHERE vu < ? AND uid NOT IN (SELECT uid FROM clients) LIMIT 20').bind(t - INACTIF_J * JOUR).all()).results || [];
  for (const v of vieux) await effacer(DB, v.uid);
  const b = await DB.prepare('SELECT version, le FROM budgets WHERE uid = ?').bind(c.uid).first();
  return rep({ ok: true, compte: c, version: b ? b.version : 0, le: b ? b.le : null }, 200, cookie(brut, SESSION_J * 86400));
}
const cookie = (v, age) => ({ 'Set-Cookie': `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });
async function session(DB, req) {
  const m = new RegExp('(?:^|;\\s*)' + COOKIE + '=([0-9a-f]{64})(?:;|$)').exec(req.headers.get('Cookie') || ''); if (!m) return null;
  const jeton = await empreinte(m[1]); // seule l'empreinte est gardée : une copie de la base ne permet pas de se connecter
  const r = await DB.prepare('SELECT c.uid, c.email, c.boite, c.vu, s.expire FROM sessions s JOIN comptes c ON c.uid = s.uid WHERE s.jeton = ? AND s.expire > ?').bind(jeton, Date.now()).first();
  return r ? Object.assign({ jeton, brut: m[1] }, r) : null;
}

// Accès Claude (functions/mcp) : réservé aux adresses de la variable ACCES_CLAUDE (ou « * » pour tout le monde)
const dansListe = (v, b) => String(v || '').split(/[\s,]+/).some(x => x.includes('@') && boite(x.toLowerCase()) === b);
export const accesPermis = (env, b) => /(^|[\s,])\*([\s,]|$)/.test(String(env.ACCES_CLAUDE || '')) || dansListe(env.ACCES_CLAUDE, b);
const essaiPermis = async (env, DB, c) => essaiOuvert(env) && (dansListe(env.PAIEMENT_ESSAI, c.boite) || await connu(DB, c.uid)); // paiement d'essai : adresses nommées, jamais tout le monde ; une personne déjà cliente peut toujours résilier
export async function plierContenu(o) {
  const u = new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let b = ''; for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return 'g' + btoa(b);
}
export async function ouvrirContenu(s) {
  const t = s[0] === 'p' ? s.slice(1) : await new Response(new Blob([b64(s.slice(1))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  return JSON.parse(t);
}
// Lignes des seules catégories « Épargne » et « Retrait » : journal (mois, libellé, type, montant, saisi le) et virements programmés.
// Les numéros de ligne sont ceux du classeur. Le Portefeuille RETIRE ce qu'il ne voit plus : au moindre doute, une erreur, jamais une liste incomplète.
function epargne(C) {
  const O = C && C.onglets || {}, ko = m => { throw Object.assign(new Error(m), { lecture: true }); };
  ['Paramètres', 'Journal', 'Échéancier'].forEach(n => { if (!O[n] || !O[n].v || typeof O[n].v !== 'object') ko('onglet « ' + n + ' » manquant'); });
  const date = x => x && x.$d ? String(x.$d).slice(0, 10) : x == null || x === '' ? null : x, L = n => Object.entries(O[n].v).map(([k, v]) => [+k, v || []]).sort((a, b) => a[0] - b[0]);
  const nom = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), type = {};
  L('Paramètres').forEach(([k, v]) => { if (k >= 10 && k <= 40 && nom(v[0]) && (v[2] === 'Épargne' || v[2] === 'Retrait')) type[nom(v[0])] = v[2]; });
  if (!Object.keys(type).length) ko('aucune catégorie d\'épargne');
  const T = c => type[nom(c)], M = (x, n, k) => { const t = String(x == null ? '' : x).replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.'), m = Number(t); if (!Number.isFinite(m)) ko('montant illisible, ' + n + ' ligne ' + k); return m; };
  const J = L('Journal').filter(([k, v]) => k >= 5 && v.slice(0, 4).some(x => x !== '' && x != null)); // toutes les lignes remplies, toutes catégories
  return { lignes: J.length, journal: J.filter(([k, v]) => v[1] && T(v[2])).map(([k, v]) => ({ ligne: k, mois: v[0], lib: v[1], type: T(v[2]), montant: M(v[3], 'Journal', k), saisi: date(v[12]) })),
    echeancier: L('Échéancier').filter(([k, v]) => k >= 5 && v[0] && T(v[1])).map(([k, v]) => ({ ligne: k, lib: v[0], type: T(v[1]), montant: M(v[2], 'Échéancier', k), freq: v[3], jour: v[4], premier: date(v[5]), dernier: date(v[6]), depuis: date(v[7]), jusque: date(v[8]), pause: !!v[9] })) };
}
const SANS_COMPTE = {
  async etat(DB, q, req, env) {
    const modes = { google: true, email: !!(env.MAIL_CLE && env.MAIL_DE), apple: env.APPLE_ID || null };
    const c = await session(DB, req); if (!c) return rep({ ok: true, ouvert: true, modes, compte: null });
    const t = Date.now(); let plus = {};
    if (jour(c.vu) !== jour(t)) { // une fois par jour : le compte est actif, la session est prolongée
      await DB.batch([DB.prepare('UPDATE comptes SET vu = ? WHERE uid = ?').bind(t, c.uid), DB.prepare('UPDATE sessions SET expire = ? WHERE jeton = ?').bind(t + SESSION_J * JOUR, c.jeton)]);
      plus = cookie(c.brut, SESSION_J * 86400);
    }
    const b = await DB.prepare('SELECT version, le FROM budgets WHERE uid = ?').bind(c.uid).first();
    return rep({ ok: true, ouvert: true, modes, claude: accesPermis(env, c.boite), paiement: await essaiPermis(env, DB, c), compte: { uid: c.uid, email: c.email }, version: b ? b.version : 0, le: b ? b.le : null }, 200, plus);
  },
  async connexion(DB, q, req, env) {
    if (!await permis(DB, 'cx:' + await adresseReseau(req), 60, 3600000)) return non('TROP', 'Trop de connexions. Réessaie dans une heure.', 429);
    const g = await lireJeton(env, q.qui === 'apple' ? 'apple' : 'google', typeof q.jeton === 'string' ? q.jeton : ''); return g ? entrer(DB, g) : non('JETON', 'Connexion refusée, réessaie.', 401);
  },
  // Livrets liés : le Portefeuille vient lire UNIQUEMENT les mouvements d'épargne du budget (lecture seule, aucune session ouverte).
  async livrets(DB, q, req, env) {
    const g = await lireJeton(env, 'portefeuille', typeof q.jeton === 'string' ? q.jeton : ''); if (!g) return non('JETON', 'Connexion refusée.', 401);
    const b = await DB.prepare('SELECT b.version, b.le, b.contenu FROM identites i JOIN budgets b ON b.uid = i.uid WHERE i.cle = ?').bind(g.cle.replace('portefeuille:', 'google:')).first();
    if (!b) return non('VIDE', 'Aucun budget pour ce compte Google.', 404);
    let d; try { d = epargne((await ouvrirContenu(b.contenu)).classeur); } catch (e) { return non('ILLISIBLE', 'Lecture incomplète : ' + (e && e.lecture ? e.message : 'budget illisible') + '. Rien n\'est envoyé.', 500); }
    return rep(Object.assign({ ok: true, version: b.version, le: b.le }, d));
  },
  // Code à 6 chiffres : 10 minutes, 5 essais. Il ne marche qu'avec le « ticket » rendu à l'appareil qui l'a demandé :
  // un tiers ne peut ni l'essayer, ni l'user. La réponse est la même que l'adresse ait déjà un compte ou non.
  async code(DB, q, req, env) {
    const a = adresse(q.email); if (!env.MAIL_CLE || !env.MAIL_DE) return non('FERME', 'Connexion par e-mail indisponible.', 404);
    if (!a) return non('EMAIL', 'Vérifie ton adresse e-mail.');
    const ip = await adresseReseau(req), b = boite(a), k = await empreinte('mail' + b), H = 3600000, tard = () => non('TROP', 'Trop de demandes. Réessaie plus tard ou connecte-toi avec Google.', 429);
    if (!await permis(DB, 'min:' + k + ip, 1, 45000)) return non('TROP', 'Un code vient de partir. Attends un peu avant d\'en redemander.', 429);
    if (!await permis(DB, 'ip:' + ip, 12, JOUR) || !await permis(DB, 'mail:' + k + ip, 5, H) || !await permis(DB, 'mailj:' + k, 20, JOUR)) return tard();
    // E-mails du jour : un tiers est réservé aux personnes qui ont déjà un compte
    const max = Number(env.MAIL_MAX) || 90, connu = await DB.prepare('SELECT 1 x FROM comptes WHERE boite = ?').bind(b).first();
    if (!connu && !await permis(DB, 'jourN', Math.floor(max * 2 / 3), JOUR)) return tard(); if (!await permis(DB, 'jour', max, JOUR)) return tard();
    let n; do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= 4294000000); const code = String(n % 1000000).padStart(6, '0'), ticket = hasard(16);
    await DB.batch([DB.prepare('DELETE FROM codes WHERE expire < ?').bind(Date.now()), DB.prepare('DELETE FROM limites WHERE fin < ?').bind(Date.now())]); // rien ne traîne, même si personne ne se connecte ensuite
    await DB.prepare('INSERT INTO codes (ticket, email, empreinte, expire, essais) VALUES (?, ?, ?, ?, 0)').bind(ticket, a, await empreinte(ticket + ':' + code), Date.now() + 600000).run();
    await envoyerCode(env, a, code); return rep({ ok: true, ticket });
  },
  async valider(DB, q) {
    const ticket = String(q.ticket || ''), code = String(q.code || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(code)) return non('CODE', 'Le code a 6 chiffres.');
    const r = await DB.prepare('UPDATE codes SET essais = essais + 1 WHERE ticket = ? AND expire > ? AND essais < 5 RETURNING empreinte, email').bind(ticket, Date.now()).first(); // l'essai est compté AVANT la comparaison
    if (!r) return non('CODE', 'Ce code ne marche plus : demandes-en un nouveau.', 401);
    if (r.empreinte !== await empreinte(ticket + ':' + code)) return non('CODE', 'Ce n\'est pas le bon code.', 401);
    const u = await DB.prepare('DELETE FROM codes WHERE ticket = ?').bind(ticket).run(); if (!u.meta.changes) return non('CODE', 'Ce code a déjà servi.', 401);
    return entrer(DB, { cle: 'email:' + boite(r.email), email: r.email, sur: true });
  }
};
const effacer = (DB, uid) => DB.batch(['anciennes', 'budgets', 'acces', 'clients', 'sessions', 'identites', 'comptes'].map(t => DB.prepare(`DELETE FROM ${t} WHERE uid = ?`).bind(uid)));
export const AVEC_COMPTE = {
  async lire(DB, q, c) {
    const b = q.version ? await DB.prepare('SELECT version, le, contenu FROM anciennes WHERE uid = ? AND version = ?').bind(c.uid, Number(q.version) || 0).first()
      : await DB.prepare('SELECT version, le, contenu FROM budgets WHERE uid = ?').bind(c.uid).first();
    return b ? rep({ ok: true, version: b.version, le: b.le, contenu: b.contenu }) : non('VIDE', 'Aucun budget dans ce compte.', 404);
  },
  async ecrire(DB, q, c) {
    const base = Number(q.base), t = Date.now();
    if (!Number.isInteger(base) || base < 0 || typeof q.contenu !== 'string' || !/^[gp][\s\S]+/.test(q.contenu)) return non('INVALIDE', 'Envoi incomplet.');
    if (q.contenu.length > TAILLE_MAX) return non('TROP_GROS', 'Budget trop gros pour le serveur.', 413);
    let r;
    if (base === 0) r = await DB.prepare('INSERT INTO budgets (uid, version, le, contenu) VALUES (?, 1, ?, ?) ON CONFLICT (uid) DO NOTHING').bind(c.uid, t, q.contenu).run();
    else {
      // D'abord la photo de la veille (ou de l'instant si on remplace tout), puis l'écriture, dans la même transaction.
      const garder = q.remplace === true ? '' : ` AND CAST(le / ${JOUR} AS INTEGER) < ${jour(t)}`;
      const L = await DB.batch([
        DB.prepare(`INSERT INTO anciennes (uid, version, le, contenu) SELECT uid, version, le, contenu FROM budgets WHERE uid = ? AND version = ?${garder} ON CONFLICT DO NOTHING`).bind(c.uid, base),
        DB.prepare('UPDATE budgets SET version = version + 1, le = ?, contenu = ? WHERE uid = ? AND version = ?').bind(t, q.contenu, c.uid, base),
        DB.prepare(`DELETE FROM anciennes WHERE uid = ? AND (CAST(le / ${JOUR} AS INTEGER) NOT IN (SELECT DISTINCT CAST(le / ${JOUR} AS INTEGER) j FROM anciennes WHERE uid = ? ORDER BY j DESC LIMIT ${GARDEES}) OR version NOT IN (SELECT version FROM anciennes WHERE uid = ? ORDER BY version DESC LIMIT ${GARDEES * 3}))`).bind(c.uid, c.uid, c.uid)]); // 14 jours différents (Claude peut ajouter une copie par jour)
      r = L[1];
    }
    if (!r.meta.changes) { const b = await DB.prepare('SELECT version FROM budgets WHERE uid = ?').bind(c.uid).first(); return non('VERSION', 'Une version plus récente existe.', 409, { version: b ? b.version : 0 }); }
    return rep({ ok: true, version: base + 1, le: t });
  },
  async anciennes(DB, q, c) {
    return rep({ ok: true, liste: (await DB.prepare('SELECT version, le FROM anciennes WHERE uid = ? ORDER BY version DESC').bind(c.uid).all()).results || [] });
  },
  // Accès Claude : sans « faire », son état ; « activer » rend le lien UNE seule fois (il remplace le précédent) ; « couper » l'arrête tout de suite.
  async claude(DB, q, c, env, req) {
    if (q.faire === 'couper') await DB.prepare('DELETE FROM acces WHERE uid = ?').bind(c.uid).run(); // couper reste toujours possible
    else if (!accesPermis(env, c.boite)) return non('FERME', 'Option pas disponible.', 404);
    if (q.faire === 'activer') { const code = hasard(32);
      await DB.prepare('INSERT INTO acces (jeton, uid, cree) VALUES (?, ?, ?) ON CONFLICT (uid) DO UPDATE SET jeton = excluded.jeton, cree = excluded.cree, vu = NULL').bind(await empreinte(code), c.uid, Date.now()).run();
      return rep({ ok: true, actif: true, lien: new URL(req.url).origin + '/mcp/' + code }); }
    const a = await DB.prepare('SELECT cree, vu, traces FROM acces WHERE uid = ?').bind(c.uid).first();
    return rep({ ok: true, actif: !!a, cree: a && a.cree, vu: a && a.vu, traces: a ? JSON.parse(a.traces || '[]') : [] });
  },
  async deconnexion(DB, q, c) { await DB.prepare('DELETE FROM sessions WHERE jeton = ?').bind(c.jeton).run(); return rep({ ok: true }, 200, cookie('', 0)); },
  // Abonnement (functions/_paiement.js), en essai : sans « faire », son état ; payer, gerer et resilier rendent une page Stripe ; retracter rembourse.
  async abo(DB, q, c, env, req) {
    if (!await essaiPermis(env, DB, c) || (q.faire === 'payer' && !dansListe(env.PAIEMENT_ESSAI, c.boite))) return non('FERME', 'Option pas disponible.', 404);
    if (!await permis(DB, 'abo:' + c.uid, 60, 3600000)) return non('TROP', 'Trop de demandes. Réessaie dans une heure.', 429);
    try { const d = await gererAbonnement(DB, q, c, env, req); return rep(d, d.ok ? 200 : 400); } catch (e) { if (!e.stripe) throw e; console.error('abo : ' + e.message); return non('STRIPE', e.message, 502); }
  },
  async supprimer(DB, q, c, env) {
    try { await arreterTout(DB, c, env); } catch (e) { console.error('supprimer : ' + e.message); return non('STRIPE', 'Ton abonnement n\'a pas pu être arrêté, donc rien n\'est supprimé. Réessaie dans un moment.', 502); }
    await DB.prepare('DELETE FROM codes WHERE email = ?').bind(c.email).run(); await effacer(DB, c.uid); return rep({ ok: true }, 200, cookie('', 0)); }
};

export async function onRequest({ request, env, params }) {
  const nom = [].concat(params.route || []).join('/');
  if (request.method !== 'POST') return non('METHODE', 'Demande non prévue.', 405);
  // Seules les pages de l'appli peuvent appeler le serveur
  // « livrets » est appelé par un script Google, sans cookie : le jeton fait foi, pas l'origine
  if ((nom !== 'livrets' && request.headers.get('Origin') !== new URL(request.url).origin) || !/^application\/json/.test(request.headers.get('Content-Type') || '')) return non('ORIGINE', 'Demande refusée.', 403);
  if (!env.DB) return nom === 'livrets' ? non('FERME', 'Serveur des comptes indisponible.', 503) : rep({ ok: true, ouvert: false });
  try {
    if (Number(request.headers.get('Content-Length') || 0) > TAILLE_MAX * 1.2) return non('TROP_GROS', 'Envoi trop gros.', 413);
    const t = await request.text(); if (t.length > TAILLE_MAX * 1.2) return non('TROP_GROS', 'Envoi trop gros.', 413);
    let q; try { q = JSON.parse(t); } catch (e) { return non('INVALIDE', 'Envoi illisible.'); }
    if (!q || typeof q !== 'object') return non('INVALIDE', 'Envoi illisible.');
    await preparerTables(env.DB);
    if (Object.hasOwn(SANS_COMPTE, nom)) return await SANS_COMPTE[nom](env.DB, q, request, env);
    if (!Object.hasOwn(AVEC_COMPTE, nom)) return non('INCONNU', 'Demande inconnue.', 404);
    const c = await session(env.DB, request); if (!c) return non('CONNEXION', 'Reconnecte-toi à ton compte.', 401);
    if (q.uid && q.uid !== c.uid) return non('CONNEXION', 'Reconnecte-toi à ton compte.', 401); // l'appareil est relié à un autre compte que la session
    return await AVEC_COMPTE[nom](env.DB, q, c, env, request);
  } catch (e) { console.error(nom + ' : ' + (e && e.message || e)); return non('SERVEUR', 'Le serveur ne répond pas, nouvel essai plus tard.', 500); }
}
