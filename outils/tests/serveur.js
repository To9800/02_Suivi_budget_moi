// Faux Cloudflare pour les tests : le VRAI code du serveur (functions/api) avec une base SQLite en mémoire et de vrais jetons signés.
// serveur() → { appeler(nom, corps, cookie, entetes), jeton(sub, email, modifs), db, onRequest, env }
const path = require('path'), { DatabaseSync } = require('node:sqlite'), C = require('crypto'), { pathToFileURL } = require('url');
const fs = require('fs'), os = require('os');
const ORIGINE = 'http://app.test', CLIENT = '744152701006-9cm0gsv6sr23ipgq02jikgo5ccacrit4.apps.googleusercontent.com';
function d1(db) {
  const prep = (sql, v = []) => ({ bind: (...x) => prep(sql, x), run: async () => { const r = db.prepare(sql).run(...v); return { meta: { changes: Number(r.changes) } }; },
    first: async () => db.prepare(sql).get(...v) || null, all: async () => ({ results: db.prepare(sql).all(...v) }), sync: () => { const r = db.prepare(sql).run(...v); return { meta: { changes: Number(r.changes) } }; } });
  return { prepare: s => prep(s), batch: async L => { db.exec('BEGIN'); try { const r = L.map(x => x.sync()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
async function serveur(DIR) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'srv-')); fs.cpSync(path.join(DIR, 'functions'), tmp, { recursive: true }); fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  const { onRequest } = await import(pathToFileURL(path.join(tmp, 'api/[[route]].js')).href);
  // Accès Claude : seulement avec une copie fabriquée par generer.py (functions/_script.js)
  const M = fs.existsSync(path.join(tmp, '_script.js')) ? (await import(pathToFileURL(path.join(tmp, 'mcp/[[route]].js')).href)).onRequest : null;
  const mcp = async (lien, corps, methode) => { const u = new URL(lien), r = await M({ request: new Request(u, Object.assign({ method: methode || 'POST' }, methode ? {} : { headers: { 'Content-Type': 'application/json' }, body: typeof corps === 'string' ? corps : JSON.stringify(corps) })), env, params: { route: u.pathname.split('/').slice(2) } }), t = await r.text(); return { s: r.status, d: t ? JSON.parse(t) : null }; };
  const k = C.generateKeyPairSync('rsa', { modulusLength: 2048 }), jwk = Object.assign(k.publicKey.export({ format: 'jwk' }), { kid: 'k1' });
  const mails = [], stripe = require('./stripe.js').fauxStripe();
  globalThis.fetch = async (u, o) => { if (String(u) === 'https://api.resend.com/emails') { mails.push(JSON.parse(o.body)); return new Response('{}', { status: mails.panne ? 500 : 200 }); }
    if (String(u).startsWith('https://api.stripe.com/v1/')) return stripe.fetch(u, o);
    if (!/oauth2\/v3\/certs|appleid\.apple\.com\/auth\/keys/.test(String(u))) throw new Error('réseau interdit ' + u); return new Response(JSON.stringify({ keys: [jwk] })); };
  const db = new DatabaseSync(':memory:'), env = { DB: d1(db) }, b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const jeton = (sub, email, m = {}) => { const s = Math.floor(Date.now() / 1000), t = b(Object.assign({ alg: 'RS256', kid: 'k1' }, m.tete)) + '.' + b(Object.assign({ iss: 'https://accounts.google.com', aud: CLIENT, sub, email, email_verified: true, iat: s, exp: s + 3600 }, m.corps));
    return t + '.' + C.sign('sha256', Buffer.from(t), m.cle || k.privateKey).toString('base64url'); };
  const appeler = async (nom, corps, cookie, entetes) => { const r = await onRequest({ request: new Request(ORIGINE + '/api/' + nom, { method: 'POST', headers: Object.assign({ Origin: ORIGINE, 'Content-Type': 'application/json' }, cookie ? { Cookie: cookie } : {}, entetes), body: typeof corps === 'string' ? corps : JSON.stringify(corps || {}) }), env, params: { route: nom.split('/') } });
    const sc = r.headers.get('set-cookie'); return { s: r.status, d: await r.json(), cookie: sc ? sc.split(';')[0] : null, sc }; };
  return { tmp, mcp, stripe, mails, appeler, jeton, db, onRequest, env };
}
module.exports = { serveur };
