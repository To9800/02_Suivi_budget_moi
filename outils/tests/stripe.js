// Faux Stripe pour les tests : mêmes adresses, mêmes noms de champs et mêmes formes de réponse que la version 2026-12-16.endive (bibliothèque officielle « stripe » 23.4). Tout champ inconnu est refusé, comme chez Stripe.
function fauxStripe() {
  let n = 0; const id = p => p + '_' + (++n), T = { clients: {}, prix: {}, pages: {}, abos: {}, factures: {}, remb: {}, confs: {}, portails: {}, cles: {}, appels: [], panne: null, maintenant: () => Math.floor(Date.now() / 1000) };
  const lire = s => { const o = {}; for (const [k, v] of new URLSearchParams(s)) { const c = k.replace(/\]/g, '').split('['); let x = o; c.forEach((p, i) => { if (i === c.length - 1) x[p] = v; else x = x[p] = x[p] || {}; }); } return o; };
  const ko = (code, message, s = 400) => { throw { s, d: { error: { code, message } } }; }, liste = L => ({ object: 'list', data: L, has_more: false });
  const champs = (q, ok) => { for (const k of Object.keys(q)) if (!ok.includes(k)) ko('parameter_unknown', 'Received unknown parameter: ' + k); };
  const R = {
    'GET customers/:': (q, i) => T.clients[i] || ko('resource_missing', 'No such customer', 404),
    'POST customers': q => { champs(q, ['email', 'metadata']); const c = { id: id('cus'), email: q.email, metadata: q.metadata }; return T.clients[c.id] = c; },
    'GET subscriptions': q => { champs(q, ['customer', 'status', 'limit']); if (!T.clients[q.customer]) ko('resource_missing', 'No such customer'); return liste(Object.values(T.abos).filter(a => a.customer === q.customer).reverse()); },
    'DELETE subscriptions/:': (q, i) => { const a = T.abos[i]; if (!a || a.status === 'canceled') ko('resource_missing', 'No such subscription', 404); a.status = 'canceled'; return a; },
    'GET prices': q => { champs(q, ['lookup_keys', 'active']); return liste(Object.values(T.prix).filter(p => Object.values(q.lookup_keys).includes(p.lookup_key))); },
    'POST prices': q => { champs(q, ['currency', 'unit_amount', 'recurring', 'lookup_key', 'transfer_lookup_key', 'product_data']); if (!q.product_data.name) ko('parameter_missing', 'name'); Object.values(T.prix).forEach(p => { if (p.lookup_key === q.lookup_key) { if (q.transfer_lookup_key !== 'true') ko('x', 'lookup key déjà pris'); p.lookup_key = null; } }); const p = { id: id('price'), currency: q.currency, unit_amount: +q.unit_amount, recurring: q.recurring, lookup_key: q.lookup_key }; return T.prix[p.id] = p; },
    'GET checkout/sessions': q => { champs(q, ['customer', 'status', 'limit']); return liste(Object.values(T.pages).filter(p => p.customer === q.customer && p.status === q.status)); },
    'POST checkout/sessions/:/expire': (q, i) => { T.pages[i].status = 'expired'; return T.pages[i]; },
    'POST checkout/sessions': q => { champs(q, ['mode', 'customer', 'client_reference_id', 'line_items', 'locale', 'submit_type', 'success_url', 'cancel_url', 'subscription_data', 'custom_text']); if (!T.prix[q.line_items[0].price]) ko('resource_missing', 'No such price'); if (q.custom_text.submit.message.length > 1200) ko('x', 'trop long'); const p = { id: id('cs_test'), status: 'open', created: T.maintenant(), ...q }; p.url = 'https://checkout.stripe.com/c/pay/' + p.id; return T.pages[p.id] = p; },
    'GET billing_portal/configurations': q => { champs(q, ['active', 'limit']); return liste(Object.values(T.confs)); },
    'POST billing_portal/configurations': q => { champs(q, ['default_return_url', 'metadata', 'features']); champs(q.features, ['invoice_history', 'payment_method_update', 'subscription_cancel', 'subscription_update', 'customer_update']); const c = { id: id('bpc'), ...q }; return T.confs[c.id] = c; },
    'POST billing_portal/sessions': q => { champs(q, ['customer', 'configuration', 'return_url', 'locale', 'flow_data']); if (!T.confs[q.configuration]) ko('resource_missing', 'conf'); if (q.flow_data) { champs(q.flow_data, ['type', 'subscription_cancel', 'after_completion']); const a = T.abos[q.flow_data.subscription_cancel.subscription]; if (!a || a.cancel_at_period_end) ko('x', 'déjà résilié'); } const p = { id: id('bps'), ...q }; p.url = 'https://billing.stripe.com/p/session/' + p.id; return T.portails[p.id] = p; },
    'GET invoices': q => { champs(q, ['subscription', 'status', 'limit']); return liste(Object.values(T.factures).filter(f => f.subscription === q.subscription)); },
    'GET invoice_payments': q => { champs(q, ['invoice', 'status']); const f = T.factures[q.invoice]; return liste([{ id: id('inpay'), amount_paid: f.amount_paid, status: 'paid', payment: { type: 'payment_intent', payment_intent: f.pi } }]); },
    'POST refunds': q => { champs(q, ['payment_intent', 'charge', 'reason']); if (T.remb[q.payment_intent]) ko('charge_already_refunded', 'déjà remboursé'); const f = Object.values(T.factures).find(f => f.pi === q.payment_intent); if (!f) ko('resource_missing', 'pi'); return T.remb[q.payment_intent] = { id: id('re'), amount: f.amount_paid }; }
  };
  T.fetch = async (u, o = {}) => {
    const url = new URL(u), ch = url.pathname.replace('/v1/', ''), m = o.method || 'GET', q = lire(m === 'POST' ? o.body : url.search), e = o.headers || {}; T.appels.push(m + ' ' + ch);
    if (!/^Bearer (sk|rk)_test_/.test(e.Authorization) || e['Stripe-Version'] !== '2026-12-16.endive') return new Response('{"error":{"message":"clé"}}', { status: 401 });
    if (T.panne && T.panne.test(m + ' ' + ch)) return new Response('{"error":{"message":"panne"}}', { status: 500 });
    const k = e['Idempotency-Key']; if (k && T.cles[k]) return new Response(JSON.stringify(T.cles[k]));
    for (const [r, f] of Object.entries(R)) { const [rm, rc] = r.split(' '), x = new RegExp('^' + rc.replace(':', '([^/]+)') + '$').exec(ch); if (rm !== m || !x) continue;
      try { const d = Object.assign({ livemode: !!T.reel }, f(q, x[1])); if (k) T.cles[k] = d; return new Response(JSON.stringify(d)); } catch (z) { if (!z.d) throw z; return new Response(JSON.stringify(z.d), { status: z.s }); } }
    return new Response('{"error":{"message":"adresse inconnue ' + m + ' ' + ch + '"}}', { status: 404 });
  };
  // La personne paie sur la page Stripe / résilie dans sa page client
  T.payer = i => { const p = T.pages[i]; if (p.status !== 'open') throw new Error('page fermée'); p.status = 'complete'; const x = T.prix[p.line_items[0].price], t = T.maintenant(), a = { id: id('sub'), customer: p.customer, status: 'active', start_date: t, cancel_at: null, cancel_at_period_end: false, items: { data: [{ current_period_end: t + (x.recurring.interval === 'year' ? 365 : 30) * 86400, price: x }] } }; T.abos[a.id] = a; const f = { id: id('in'), subscription: a.id, amount_paid: x.unit_amount, pi: id('pi') }; T.factures[f.id] = f; return a; };
  return T;
}
module.exports = { fauxStripe };
