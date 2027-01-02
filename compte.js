// ============================================================================================
// COMPTE (appli commune) : Google, e-mail (code à 6 chiffres) ou Apple ; budget gardé sur le serveur de l'appli et retrouvé sur un autre appareil.
// L'appli travaille toujours sur la copie du téléphone (moteur.js) : tout marche sans réseau. Ce fichier envoie et reprend.
// Google et Apple ne servent qu'à savoir QUI se connecte (adresse e-mail) : aucun accès au Drive, aux mails ou aux fichiers.
// ============================================================================================
(function () {
  'use strict';
  const attendre = ms => new Promise(ok => setTimeout(ok, ms));
  const enB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  // Contenu envoyé : « g » + gzip en base64, ou « p » + texte simple sur un vieux téléphone.
  async function plier(o) {
    const t = JSON.stringify(o); if (typeof CompressionStream === 'undefined') return 'p' + t;
    return 'g' + enB64(new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()));
  }
  async function deplier(s) {
    if (s[0] === 'p') return JSON.parse(s.slice(1));
    if (typeof DecompressionStream === 'undefined') throw new Error('téléphone trop ancien pour lire ce budget');
    const u = Uint8Array.from(atob(s.slice(1)), c => c.charCodeAt(0));
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }

  function Compte(opt) {
    // opt : { clientId, moteur, local, libre: () => l'appli peut changer de données maintenant, change: refus => rafraîchir l'écran, etat: () => réafficher }
    const B = this; let rates = 0, minuteur = null, enCours = null, encore = false;
    B.statut = ''; // '' à jour ou inconnu, 'attente' (réseau), 'connexion' (session finie), 'erreur'
    B.demander = async (nom, q) => {
      let r; try { r = await fetch('api/' + nom, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', cache: 'no-store', body: JSON.stringify(q || {}) }); }
      catch (e) { const x = new Error('pas de réseau'); x.code = 'RESEAU'; throw x; }
      let d; try { d = await r.json(); } catch (e) { const x = new Error('le serveur ne répond pas'); x.code = 'SERVEUR'; throw x; }
      if (!d || !d.ok) { const x = new Error((d && d.message) || 'le serveur ne répond pas'); x.code = (d && d.error) || 'SERVEUR'; x.version = d && d.version; throw x; }
      if (nom === 'etat') B.paiement = !!(d.compte && d.paiement); // (9.194) paiement d'essai ouvert à ce compte
      if (nom === 'etat') B.claude = !!(d.compte && d.claude); // (9.189) option « Accès Claude » ouverte à ce compte
      return d;
    };
    B.modes = { google: true };
    B.ouvert = async () => { if (typeof DecompressionStream === 'undefined' || typeof CompressionStream === 'undefined') return false; // vieux téléphone (iOS avant 16.4) : pas de compte, l'appli marche sans
      try { const d = await B.demander('etat'); if (d.modes) B.modes = d.modes; return !!d.ouvert; } catch (e) { return false; } };

    const script = (src, pret) => new Promise((ok, ko) => { if (pret()) return ok(); const s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = () => ok(); s.onerror = () => { s.remove(); ko(new Error('pas de réseau')); }; document.head.appendChild(s); });
    // Remplit « el » avec les moyens de connexion branchés sur le serveur ; fait(réponse) une fois connecté.
    B.connexion = async (el, fait, rate) => {
      if (!B.modes.lu) { await B.ouvert(); B.modes.lu = true; } if (!el.isConnected) return;
      const M = B.modes, S_ = 'width:100%;margin-top:8px';
      el.innerHTML = '<div class="cxg" style="display:flex;justify-content:center;min-height:44px"></div>' + (M.apple ? `<button class="ghost cxa" style="${S_}">CONTINUER AVEC APPLE</button>` : '')
        + (M.email ? `<div class="cxe"><div class="muted" style="text-align:center;font-size:12px;margin:12px 0 4px">ou</div><input class="libin cxm" type="email" inputmode="email" autocomplete="email" maxlength="200" placeholder="Ton adresse e-mail" aria-label="Ton adresse e-mail" style="margin:0">
          <button class="ghost cxc" style="${S_}">RECEVOIR UN CODE</button><div class="cx2" hidden><p class="muted" style="font-size:12px;margin:10px 0 6px">Code envoyé. Regarde aussi dans les indésirables.</p>
          <input class="libin cxn" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="Code à 6 chiffres" aria-label="Code à 6 chiffres" style="margin:0"><button class="go cxv" style="${S_}">ME CONNECTER</button></div></div>` : '');
      const $e = c => el.querySelector(c), essai = async (b, fn) => { if (b) b.disabled = true; try { await fn(); } catch (e) { rate(e); } finally { if (b) b.disabled = false; } };
      if (M.email) {
        const m = $e('.cxm'), n = $e('.cxn'), c = $e('.cxc'), v = $e('.cxv'), demander = () => essai(c, async () => { rate(null); const d = await B.demander('code', { email: m.value }); opt.memo({ email: m.value, ticket: d.ticket, t: Date.now() }); suite(); n.value = ''; n.focus(); });
        const suite = () => { $e('.cx2').hidden = false; c.textContent = 'RENVOYER UN CODE'; }, M0 = opt.memo();
        if (M0 && Date.now() - M0.t < 600000) { m.value = M0.email; suite(); } // partie lire son e-mail, la personne retrouve le champ du code
        const valider = () => essai(v, async () => { rate(null); const d = await B.demander('valider', { ticket: (opt.memo() || {}).ticket, code: n.value }); opt.memo(null); await fait(d); });
        c.onclick = demander; v.onclick = valider; m.onkeydown = e => { if (e.key === 'Enter') demander(); }; n.onkeydown = e => { if (e.key === 'Enter') valider(); };
      }
      if (M.apple) $e('.cxa').onclick = ev => essai(ev.currentTarget, async () => {
        if (!window.AppleID) throw new Error('Apple ne répond pas, réessaie.');
        AppleID.auth.init({ clientId: M.apple, scope: 'email', redirectURI: location.origin + '/', usePopup: true });
        let d; try { d = await AppleID.auth.signIn(); } catch (e) { if (e && /popup_closed|cancel/.test(e.error || '')) return; throw new Error('Apple n\'a pas répondu, réessaie.'); }
        await fait(await B.demander('connexion', { qui: 'apple', jeton: d.authorization.id_token })); });
      if (M.apple) script('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/fr_FR/appleid.auth.js', () => window.AppleID).catch(() => {});
      await script('https://accounts.google.com/gsi/client', () => window.google && google.accounts && google.accounts.id);
      const g = $e('.cxg'); if (!g || !g.isConnected) return;
      google.accounts.id.initialize({ client_id: opt.clientId, ux_mode: 'popup', auto_select: false, callback: x => essai(null, async () => fait(await B.demander('connexion', { jeton: x.credential }))) });
      google.accounts.id.renderButton(g, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', locale: typeof langue === 'function' && langue() || 'fr', width: Math.min(360, Math.max(220, g.clientWidth || 300)) });
    };

    B.lire = async (version, uid) => { const d = await B.demander('lire', Object.assign(version ? { version } : {}, uid ? { uid } : {})); const o = await deplier(d.contenu); if (!o || !o.classeur || !o.classeur.onglets) throw new Error('budget du compte illisible'); return Object.assign(o, { version: d.version, le: d.le }); };
    // Une synchro à la fois ; une demande arrivée pendant la synchro en relance une derrière.
    B.synchro = () => { if (enCours) { encore = true; return enCours; }
      clearTimeout(minuteur); enCours = (async () => { let n = 0; do { encore = false; await tour(); } while (encore && ++n < 5); })()
        .then(() => { B.statut = ''; B.erreur = ''; rates = 0; }, e => { B.statut = e.code === 'RESEAU' ? 'attente' : e.code === 'CONNEXION' ? 'connexion' : e.code === 'OCCUPE' ? '' : 'erreur'; B.erreur = e.message; if (!['CONNEXION', 'CHOIX', 'TROP_GROS'].includes(e.code)) B.planifier(Math.min(3600000, 60000 * Math.pow(2, rates++))); })
        .finally(() => { enCours = null; opt.etat(); }); return enCours; };
    B.planifier = ms => { clearTimeout(minuteur); minuteur = setTimeout(() => B.synchro(), ms == null ? 3000 : ms); };
    async function tour() {
      const M = await opt.moteur();
      for (let k = 0; k < 6; k++) {
        const c = await M.compte(); if (!c) { if (!opt.relie()) return; const x = new Error('Reconnecte-toi à ton compte.'); x.code = 'CONNEXION'; throw x; }
        const s = await B.demander('etat'); if (!s.ouvert) { const x = new Error('le serveur ne répond pas'); x.code = 'SERVEUR'; throw x; }
        if (!s.compte || s.compte.uid !== c.uid) { const x = new Error('Reconnecte-toi à ton compte.'); x.code = 'CONNEXION'; throw x; }
        if (!c.rempl && s.version > c.v) {
          const o = await B.lire(0, c.uid);
          // Jamais envoyé d'ici, et le compte a déjà un budget venu d'ailleurs : on ne remplace rien sans demander.
          if (!c.v && !((o.classeur.vus || {})[c.app] >= 0) && !opt.vide(await M.classeur())) { opt.choix({ compte: s.compte, version: s.version, le: s.le }); const x = new Error('deux budgets différents'); x.code = 'CHOIX'; throw x; }
          for (let i = 0; !opt.libre(); i++) { if (i > 240) { const x = new Error('saisie en cours'); x.code = 'OCCUPE'; throw x; } await attendre(500); } // jamais sous les doigts de la personne
          const f = await M.fusionner(o.classeur, o.version); if (!f) continue;
          await opt.change(f.refus); if (!f.reste) return; continue;
        }
        if (!c.rempl && !c.n && c.v) return;
        const e = await M.aEnvoyer(); if (!e) return;
        try { const r = await B.demander('ecrire', { uid: c.uid, base: e.rempl ? s.version : e.v, remplace: !!e.rempl, contenu: await plier({ app: 'jauge', format: 1, local: opt.local(), classeur: e.C }) }); await M.envoye(r.version, e.seq, e.rempl); }
        catch (x) { if (x.code !== 'VERSION') throw x; } // écrit entre-temps par un autre appareil : on reprend sa version
      }
      throw new Error('trop d\'appareils écrivent en même temps');
    }
  }
  window.CompteJauge = Compte;
})();
