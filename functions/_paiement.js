// ============================================================================================
// PAIEMENT PAR STRIPE, EN ESSAI SEULEMENT (9.194). Aucune carte ne passe ici : la page de paiement et la page client sont chez Stripe.
// - Réglages du projet Cloudflare : secret STRIPE_CLE (clé d'ESSAI, « sk_test_… » ou « rk_test_… ») + variable PAIEMENT_ESSAI (adresses autorisées).
//   Une clé réelle (« live ») est refusée : ouvrir la vente demandera une décision et une modification ici.
// - TARIFS (facultatif) : centimes par mois et par an, « 299,1999 » par défaut. Les prix sont créés tout seuls chez Stripe.
// - L'état de l'abonnement est toujours demandé à Stripe : rien n'est recopié ici, sauf le numéro de client.
// - Aujourd'hui l'abonnement n'ouvre et ne ferme AUCUNE fonction de l'appli.
// ============================================================================================
const API = 'https://api.stripe.com/v1/', VERSION = '2026-12-16.endive', JOUR = 86400, VIVANTS = ['active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete'];
export const TABLE_CLIENTS = 'CREATE TABLE IF NOT EXISTS clients (uid TEXT PRIMARY KEY, client TEXT NOT NULL)';
export const essaiOuvert = env => /^(sk|rk)_test_/.test(String(env.STRIPE_CLE || ''));
const tarifs = env => { const t = String(env.TARIFS || '').split(',').map(Number); return t.length === 2 && t.every(x => Number.isInteger(x) && x >= 50) ? { mois: t[0], an: t[1] } : { mois: 299, an: 1999 }; };
// { a: { b: [x] } } → a[b][0]=x
const plat = (o, p, S) => { for (const [k, v] of Object.entries(o || {})) { const n = p ? p + '[' + k + ']' : k; if (v === undefined || v === null) continue; if (typeof v === 'object') plat(v, n, S); else S.append(n, String(v)); } return S; };
async function stripe(env, methode, chemin, corps, unique) {
  if (!essaiOuvert(env)) throw Object.assign(new Error('Paiement fermé.'), { stripe: true });
  const S = plat(corps, '', new URLSearchParams()).toString(), lit = methode !== 'POST';
  const r = await fetch(API + chemin + (lit && S ? '?' + S : ''), { method: methode, headers: Object.assign({ Authorization: 'Bearer ' + env.STRIPE_CLE, 'Stripe-Version': VERSION }, lit ? {} : { 'Content-Type': 'application/x-www-form-urlencoded' }, unique ? { 'Idempotency-Key': unique } : {}), body: lit ? undefined : S });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('Stripe : ' + (d.error && d.error.message || r.status)), { stripe: true, code: d.error && d.error.code });
  if (d.livemode === true) throw Object.assign(new Error('Réponse réelle refusée : essai seulement.'), { stripe: true });
  return d;
}
const numero = async (DB, uid) => { const r = await DB.prepare('SELECT client FROM clients WHERE uid = ?').bind(uid).first(); return r ? r.client : null; };
async function abonnement(env, client) {
  if (!client) return null;
  let L; try { L = (await stripe(env, 'GET', 'subscriptions', { customer: client, status: 'all', limit: 20 })).data || []; } catch (e) { if (e.code === 'resource_missing') return null; throw e; }
  const V = L.filter(s => VIVANTS.includes(s.status)); return V.find(s => s.status !== 'incomplete') || V[0] || null;
}
const resume = s => { if (!s) return null; const i = s.items.data[0], fin = i.current_period_end, arret = s.cancel_at || (s.cancel_at_period_end ? fin : null);
  return { statut: s.status, formule: i.price.recurring.interval === 'year' ? 'an' : 'mois', prix: i.price.unit_amount, debut: s.start_date * 1000, fin: fin * 1000, arret: arret ? arret * 1000 : null, retractable: retractable(s), retracterAvant: finRetractation(s.start_date) }; };
// Rétractation : 14 jours après le jour de l'achat (heure de Paris), dernier jour entier, repoussé au premier jour ouvrable (week-end, férié). Rend 'AAAA-MM-JJ'.
const jourParis = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
const plusJours = (j, n) => new Date(Date.parse(j + 'T12:00:00Z') + n * JOUR * 1000).toISOString().slice(0, 10);
function paques(a) { const b = Math.floor(a / 100), c = a % 100, d = (19 * (a % 19) + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - c % 4) % 7, m = Math.floor((a % 19 + 11 * d + 22 * e) / 451), x = d + e - 7 * m + 114; return `${a}-0${Math.floor(x / 31)}-${String(x % 31 + 1).padStart(2, '0')}`; }
const ferie = j => ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].includes(j.slice(5)) || [1, 39, 50].some(n => plusJours(paques(+j.slice(0, 4)), n) === j);
export function finRetractation(debut) { let j = plusJours(jourParis(debut * 1000), 14); while ([0, 6].includes(new Date(j + 'T12:00:00Z').getUTCDay()) || ferie(j)) j = plusJours(j, 1); return j; }
const retractable = s => jourParis(Date.now()) <= finRetractation(s.start_date);
async function client(env, DB, c) {
  const n = await numero(DB, c.uid);
  if (n) { try { const k = await stripe(env, 'GET', 'customers/' + n); if (!k.deleted) return n; } catch (e) { if (e.code !== 'resource_missing') throw e; } }
  const k = await stripe(env, 'POST', 'customers', { email: c.email, metadata: { uid: c.uid } }, 'client-' + c.uid + '-' + (n || '')); // clé unique : deux téléphones en même temps = un seul client
  await DB.prepare('INSERT INTO clients (uid, client) VALUES (?, ?) ON CONFLICT (uid) DO UPDATE SET client = excluded.client').bind(c.uid, k.id).run(); return k.id;
}
async function prix(env, formule) { // un tarif changé crée un nouveau prix : les personnes déjà abonnées gardent le leur
  const cle = 'budget_' + formule, v = tarifs(env)[formule], intervalle = formule === 'an' ? 'year' : 'month';
  const p = ((await stripe(env, 'GET', 'prices', { lookup_keys: [cle], active: true })).data || [])[0];
  if (p && p.unit_amount === v && p.currency === 'eur' && p.recurring && p.recurring.interval === intervalle) return p.id;
  return (await stripe(env, 'POST', 'prices', { currency: 'eur', unit_amount: v, recurring: { interval: intervalle }, lookup_key: cle, transfer_lookup_key: true, product_data: { name: 'Budget · formule ' + (formule === 'an' ? 'à l\'année' : 'au mois') } })).id;
}
async function pageClient(env, origine) { // la page client de Stripe : carte, factures, arrêt en fin de période
  const L = (await stripe(env, 'GET', 'billing_portal/configurations', { active: true, limit: 20 })).data || [], d = L.find(x => x.metadata && x.metadata.appli === 'budget-1'); if (d) return d.id;
  return (await stripe(env, 'POST', 'billing_portal/configurations', { default_return_url: origine + '/?paiement=retour', metadata: { appli: 'budget-1' }, features: { invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' }, subscription_update: { enabled: false } } })).id;
}
const refus = (error, message) => ({ ok: false, error, message });
export const connu = async (DB, uid) => !!await numero(DB, uid);
export async function gererAbonnement(DB, q, c, env, req) {
  const origine = new URL(req.url).origin, anglais = q.langue === 'en', locale = anglais ? 'en' : 'fr';
  const s = await abonnement(env, await numero(DB, c.uid));
  if (q.faire === 'payer') {
    if (!['mois', 'an'].includes(q.formule)) return refus('FORMULE', 'Choisis une formule.');
    if (q.conditions !== true) return refus('CONDITIONS', 'Accepte d\'abord les conditions.');
    if (s && s.status !== 'incomplete') return refus('DEJA', 'Tu as déjà un abonnement.');
    const k = await client(env, DB, c), p = await prix(env, q.formule);
    for (const x of (await stripe(env, 'GET', 'checkout/sessions', { customer: k, status: 'open', limit: 20 })).data || []) await stripe(env, 'POST', 'checkout/sessions/' + x.id + '/expire', {}).catch(() => {}); // une seule page de paiement ouverte : jamais deux abonnements
    const an = q.formule === 'an';
    const d = await stripe(env, 'POST', 'checkout/sessions', { mode: 'subscription', customer: k, client_reference_id: c.uid, line_items: [{ price: p, quantity: 1 }], locale, submit_type: 'pay', success_url: origine + '/?paiement=ok', cancel_url: origine + '/?paiement=annule', subscription_data: { metadata: { uid: c.uid } },
      custom_text: { submit: { message: anglais ? `Renews automatically every ${an ? 'year' : 'month'} until you cancel, any time, in Settings. Full refund if you change your mind within 14 days.` : `Renouvelé automatiquement chaque ${an ? 'année' : 'mois'}, résiliable à tout moment dans Réglages. Remboursé en entier si tu changes d'avis sous 14 jours.` } } });
    // Deux téléphones en même temps : une seule page reste ouverte, la même pour les deux
    const O = ((await stripe(env, 'GET', 'checkout/sessions', { customer: k, status: 'open', limit: 20 })).data || []).sort((x, y) => (y.created - x.created) || (x.id < y.id ? 1 : -1)), garde = O[0] || d;
    for (const x of O.slice(1)) await stripe(env, 'POST', 'checkout/sessions/' + x.id + '/expire', {}).catch(() => {});
    return { ok: true, lien: garde.url };
  }
  if (q.faire === 'gerer' || q.faire === 'resilier') {
    const n = await numero(DB, c.uid); if (!n) return refus('VIDE', 'Aucun abonnement.');
    if (q.faire === 'resilier' && (!s || resume(s).arret)) return refus('VIDE', 'Aucun abonnement à résilier.');
    const retour = origine + '/?paiement=retour';
    const d = await stripe(env, 'POST', 'billing_portal/sessions', { customer: n, configuration: await pageClient(env, origine), return_url: retour, locale, flow_data: q.faire === 'resilier' ? { type: 'subscription_cancel', subscription_cancel: { subscription: s.id }, after_completion: { type: 'redirect', redirect: { return_url: retour } } } : undefined });
    return { ok: true, lien: d.url };
  }
  if (q.faire === 'retracter') { // remboursé d'abord, arrêté ensuite : un nouvel essai reprend là où ça s'est arrêté, sans rembourser deux fois
    if (!s) return refus('VIDE', 'Aucun abonnement.'); if (!retractable(s)) return refus('TARD', 'Les 14 jours sont passés. Tu peux résilier.');
    let rendu = 0;
    for (const f of (await stripe(env, 'GET', 'invoices', { subscription: s.id, status: 'paid', limit: 20 })).data || []) {
      if (!(f.amount_paid > 0)) continue;
      for (const p of (await stripe(env, 'GET', 'invoice_payments', { invoice: f.id, status: 'paid' })).data || []) {
        const i = p.payment && (p.payment.payment_intent || p.payment.charge); if (!i) throw Object.assign(new Error('Paiement introuvable, rien n\'est remboursé.'), { stripe: true });
        const id = typeof i === 'string' ? i : i.id;
        try { await stripe(env, 'POST', 'refunds', { [p.payment.payment_intent ? 'payment_intent' : 'charge']: id, reason: 'requested_by_customer' }, 'retract-' + id); } catch (e) { if (e.code !== 'charge_already_refunded') throw e; }
        rendu += p.amount_paid || 0; } }
    await stripe(env, 'DELETE', 'subscriptions/' + s.id);
    return { ok: true, abonnement: null, rendu, le: Date.now(), tarifs: tarifs(env) };
  }
  return { ok: true, abonnement: resume(s), client: !!await numero(DB, c.uid), tarifs: tarifs(env) };
}
// Compte supprimé : l'abonnement s'arrête tout de suite, sinon la carte serait encore débitée. Une erreur ici bloque la suppression.
export async function arreterTout(DB, c, env) {
  const n = await numero(DB, c.uid); if (!n) return; // jamais passé par Stripe : rien à arrêter, même si Stripe est en panne
  for (let i = 0; i < 5; i++) { const s = await abonnement(env, n); if (!s) return; await stripe(env, 'DELETE', 'subscriptions/' + s.id); }
}
