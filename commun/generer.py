#!/usr/bin/env python3
"""Fabrique l’appli de Devlin (Clément a été retiré le 25/11/2026 : son appli n’est plus touchée) à partir de l'appli de Théo (le modèle).

Usage : python3 commun/generer.py [chemin_du_dossier_des_depots]
   ou : python3 commun/generer.py --une <reglages.json> <dossier_de_sortie>
        (une seule copie, réglages lus dans un fichier : utilisé par la mise à jour automatique
         du dépôt d'une personne qui héberge elle-même son appli, voir commun/mise-a-jour.yml)
Chaque remplacement doit trouver exactement le nombre attendu d'occurrences, sinon rien n'est écrit.
Les deux copies sont fabriquées en mémoire et contrôlées (plus aucune trace des réglages de Théo)
avant d'écrire le moindre fichier : si l'une échoue, aucune n'est écrite.
"""
import json, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
MODELE = os.path.dirname(ICI)                       # dépôt de Théo
UNE = len(sys.argv) == 4 and sys.argv[1] == '--une'
if UNE:   # une seule personne : ses réglages, écrits directement dans le dossier de sortie
    P = {'une': json.load(open(sys.argv[2], encoding='utf-8'))}
    RACINE = None
else:
    RACINE = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(MODELE)
    P = json.load(open(os.path.join(ICI, 'personnes.json'), encoding='utf-8'))

def lire(nom): return open(os.path.join(MODELE, nom), encoding='utf-8').read()

def remplacer(txt, motif, rempl, n=1, regex=False):
    trouve = len(re.findall(motif, txt)) if regex else txt.count(motif)
    if trouve != n: raise SystemExit(f'Modèle inattendu : « {motif[:60]} » trouvé {trouve} fois au lieu de {n}')
    return re.sub(motif, lambda m: rempl, txt) if regex else txt.replace(motif, rempl)

def script_serveur(code):
    """(9.189) Le vrai Code.js + le tableur imité de moteur.js, en un module pour le serveur (Cloudflare interdit de compiler du texte à la volée)."""
    m = lire('moteur.js'); i = m.index('  const MOIS = ['); j = m.index('  // Le script Google, chargé une fois')
    k = m.index('  function etendreMois(C) {'); k2 = m.index('\n  }\n', k) + 5
    noms = ['SpreadsheetApp', 'PropertiesService', 'CacheService', 'LockService', 'Utilities', 'ContentService', 'Logger', 'console']
    return ('// Fabriqué par commun/generer.py à partir de moteur.js et apps-script/Code.js : ne pas modifier ici.\nconst $services = (() => {\n' + m[i:j] + m[k:k2] + '  return { services, etendreMois };\n})(), { services, etendreMois } = $services;\nlet $S = null;\n'
            + ''.join(f'const {n} = new Proxy({{}}, {{ get: (_, k) => $S.{n}[k] }});\n' for n in noms) + code
            + '\nexport function jouer(C, req) { $S = services(C); SS_ = null; UIDS_ = null; UIDS_SALE_ = false; return traiter_(JSON.parse(JSON.stringify(req))); }\nexport { etendreMois };\n')

def echapper(t): return t.replace('&', '&amp;').replace('<', '&lt;')

def fabriquer(p):
    html = lire('index.html')
    html = remplacer(html, '<title>Budget</title>', f'<title>{p["titre"]}</title>')
    html = remplacer(html, r"const API_DEFAUT = '[^']*';", f"const API_DEFAUT = '{p['lien_script']}';", regex=True)
    html = remplacer(html, "'jauge.' + k", f"'{p['prefixe_stockage']}' + k", n=4)
    html = remplacer(html, 'const REEL_DEFAUT = true;', f'const REEL_DEFAUT = {"true" if p.get("montant_reel", False) else "false"};')   # (9.63) montant réel : désactivé par défaut hors Théo
    html = remplacer(html, "const RAPPELS_DEFAUT = ['Remboursements Spliit'];", 'const RAPPELS_DEFAUT = [];')   # (9.64) rappels par défaut : Théo seulement
    html = remplacer(html, 'const SAL_AVANCE = true;', f'const SAL_AVANCE = {"true" if p.get("sal_avance", False) else "false"};')   # (9.100) revenu reçu en avance ; (9.106) valeur par défaut de l'interrupteur Réglages › Reçu en avance (appli commune : coupé)
    html = remplacer(html, 'const RECUP_PREFS = true;', f'const RECUP_PREFS = {"true" if p.get("recup_prefs", False) else "false"};')   # (9.99) écran Récupérer mes réglages : Théo seulement
    html = remplacer(html, 'const LIVRETS_LIES = true;', f'const LIVRETS_LIES = {"true" if p.get("livrets_lies", False) else "false"};')   # lien livrets → Portefeuille : Théo seulement
    html = remplacer(html, 'const DEPART_SANS_TABLEUR = false;', f'const DEPART_SANS_TABLEUR = {"true" if p.get("sans_tableur", False) else "false"};')   # (9.147) départ sans Google Sheets : appli commune seulement
    html = remplacer(html, "const MODELE_VIERGE = '';", "const MODELE_VIERGE = '" + str(p.get('modele_vierge', '')).replace("'", '') + "';")   # (9.153) modèle vierge à copier (synchro automatique) : appli commune seulement
    html = remplacer(html, 'const TEL_DISPO = false;', f'const TEL_DISPO = {"true" if p.get("tel_dispo", False) else "false"};')   # (9.147) option « Où sont mes données » rallumée : appli commune seulement
    html = remplacer(html, 'const COMPTE_DISPO = false;', f'const COMPTE_DISPO = {"true" if p.get("compte_dispo", False) else "false"};')   # (9.187) comptes sur le serveur Cloudflare : appli commune seulement
    html = remplacer(html, 'const DEBUTANT = false;', f'const DEBUTANT = {"true" if p.get("debutant", False) else "false"};')   # premiers jours simplifiés : version d'essai seulement
    html = remplacer(html, 'const ECRAN_BUDGETS = false;', f'const ECRAN_BUDGETS = {"true" if p.get("ecran_budgets", False) else "false"};')   # nouvel écran « Mes budgets » : version d'essai seulement
    public = bool(p.get('responsable') and p.get('contact'))   # pages publiques : jamais sans responsable ni contact (RGPD)
    html = remplacer(html, 'const PAGES_PUBLIQUES = false;', f'const PAGES_PUBLIQUES = {"true" if public else "false"};')
    html = remplacer(html, r'const HEURES_SEMAINE_DEFAUT = [0-9.]+;', f'const HEURES_SEMAINE_DEFAUT = {p.get("heures_semaine", 35)};', regex=True)
    jd = '[' + ', '.join(f"['{a}', '{b}']" for a, b in p['jd_defaut']) + ']'   # jours avec dépenses non saisies (voyage)
    html = remplacer(html, "const JD_DEFAUT = [['2026-11-07', '2026-11-15']];", f'const JD_DEFAUT = {jd};')
    jr = '[' + ', '.join(f"['{a}', '{b}']" for a, b in p.get('jd_retires', [])) + ']'   # périodes à retirer une seule fois de la préférence
    html = remplacer(html, "const JD_RETIRES = [];", f'const JD_RETIRES = {jr};')
    sw = remplacer(lire('sw.js'), "const PREFIXE = 'jauge-v';", f"const PREFIXE = '{p['prefixe_cache']}';")
    man = remplacer(lire('manifest.json'), '"name": "Jauge · mon budget"', f'"name": "{p["nom_appli"]}"')
    man = remplacer(man, '"short_name": "Jauge",', f'"short_name": "{p["nom_court"]}",')
    gs = lire('apps-script/Code.js')
    gs = remplacer(gs, ' * BUDGET · API du budget (Apps Script)', f' * BUDGET · API {p["nom_script"]} (Apps Script)')
    gs = remplacer(gs, "const ID_FICHIER = '';", f"const ID_FICHIER = '{p['id_fichier']}'; // {p['commentaire_fichier']}")
    clasp = remplacer(lire('apps-script/.clasp.json'), r'"scriptId": "[^"]*"', f'"scriptId": "{p["script_id"]}"', regex=True)
    site = {}
    if public:
        D = os.path.join(ICI, 'site')
        for f in sorted(os.listdir(os.path.join(D, 'presentation'))): site['presentation/' + f] = open(os.path.join(D, 'presentation', f), 'rb').read()
        site['decouvrir.html'] = lire('commun/site/decouvrir.html')
        site['conditions.html'] = remplacer(remplacer(lire('commun/site/conditions.html'), '@@EDITEUR@@', echapper(p['responsable'])), '@@CONTACT@@', echapper(p['contact']))
    return {**site, 'index.html': html, 'sw.js': sw, 'moteur.js': lire('moteur.js'), 'sauvegarde.js': lire('sauvegarde.js'), 'compte.js': lire('compte.js'), 'langue.js': lire('langue.js'), 'langue-en.js': lire('langue-en.js'), 'functions/api/[[route]].js': lire('functions/api/[[route]].js'), 'functions/mcp/[[route]].js': lire('functions/mcp/[[route]].js'), 'functions/_script.js': script_serveur(gs), 'functions/_paiement.js': lire('functions/_paiement.js'), 'confidentialite.html': remplacer(remplacer(lire('commun/confidentialite.html'), '@@RESPONSABLE@@', (echapper(p['responsable']) + ' · ') if public else ''), '@@CONTACT@@', p.get('contact', "Demande à la personne qui t'a donné l'appli : c'est elle qui s'en occupe.")), 'manifest.json': man, 'apps-script/Code.js': gs,
            'apps-script/appsscript.json': lire('apps-script/appsscript.json'), 'apps-script/.clasp.json': clasp}

# Valeurs propres à Théo qui ne doivent JAMAIS rester dans une copie
TRACES = [(r"""['"]jauge\.""", "préfixe de stockage de Théo (jauge.)"),
          (r'38\.67', "heures par semaine de Théo (38.67)"),
          (re.escape('AKfycbzdbw1TzpRU16ftWHzSf04CE_Y6lfvfH08uuHF1na_uz97gCLdYr5fylt8F_QvUQBwRzQ'), "id de déploiement du script de Théo"),
          (r"'jauge-v'", "préfixe de cache de Théo (jauge-v)"),
          (re.escape('1yoZbbWBADnowe6eiwLnk_D5wMIkyAEFNrRtombhPq8qKs5PKRv1CQaGl'), "scriptId du script de Théo"),
          (r'(?i)theoperion', "ancien nom du compte GitHub (theoperion, renommé To9800 le 11/12/2026 : l'ancienne adresse ne marche plus)")]

def controler(cle, fichiers):
    for nom, txt in fichiers.items():
        if isinstance(txt, bytes): continue   # images et polices
        for motif, quoi in TRACES:
            t = re.search(motif, txt)
            if t:
                ligne = txt.count('\n', 0, t.start()) + 1
                raise SystemExit(f'Copie {cle} : il reste une trace de Théo ({quoi}) dans {nom}, ligne {ligne}. Rien n\'a été écrit.')

COPIES = []
for cle, p in P.items():
    if cle.startswith('_'): continue
    fichiers = fabriquer(p)
    controler(cle, fichiers)
    COPIES.append((cle, p, fichiers))
# Tout est vérifié pour les deux copies : on peut écrire.
for cle, p, fichiers in COPIES:
    dest = os.path.abspath(sys.argv[3]) if UNE else os.path.join(RACINE, p['depot'])
    for nom, txt in fichiers.items():
        chemin = os.path.join(dest, nom); os.makedirs(os.path.dirname(chemin), exist_ok=True)
        open(chemin, 'wb').write(txt if isinstance(txt, bytes) else txt.encode('utf-8'))
    print(f'{cle} : {len(fichiers)} fichiers écrits dans {dest}')
