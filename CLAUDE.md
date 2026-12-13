# Budget « Jauge » : fiche pour Claude

Fiche courte, lue automatiquement. Elle ne parle **que** de l'appli Budget. **Notes privées** (depuis le 13/12/2026, ce dépôt est public) : dossier `budget/` du dépôt **privé** `To9800/app_scripts` (l'ajouter à la conversation avec `add_repo` si besoin ; ne toucher qu'à ce dossier) : `IDEES.md`, `FICHE_PRIVEE.md` (cousines, modèle vierge, appli commune, identifiants Drive), `archives/` (ancienne fiche du 23/11, détail de chaque version). Ne rien écrire de personnel ici.

## But
L'appli de budget de Théo (PWA, un seul fichier `index.html`, appelée « Jauge »), reliée à **son** Google Sheet par **son** script Apps Script. **Plus aucune copie personnelle** : Clément (25/11) et Devlin (29/11) sont passés sur l'appli commune `Mon_Budget` ; `commun/personnes.json` est vide (dépôt 06 de Devlin à archiver ou supprimer par Théo). Théo garde **sa** Jauge (pas l'appli commune). Hébergement : GitHub Pages (`main`), **adresse https://to9800.github.io/02_Suivi_budget_moi/ depuis le 11/12/2026** (compte GitHub `theoperion` renommé `To9800` ; l'ancienne adresse theoperion.github.io ne suit pas ; dépôts `To9800/…`, les vieux noms redirigent pour git mais pas pour l'API : ouvrir les prochaines conversations sur To9800/…). Appli commune (Cloudflare) : adresse inchangée.

## Règles de travail
- Théo est **non technique** : Claude fait tout, lui parle en français simple, sans jargon, ne lui demande aucune manipulation technique.
- Claude propose → Théo valide (« go ») → Claude construit, teste, publie directement en ligne (pas de bêta).
- Toujours finir par : version publiée, tests passés, explication courte avec un exemple chiffré, et **quels agents ont relu et pourquoi** (une ligne).
- **Idées** : toute idée non finalisée sur le Budget va dans `budget/IDEES.md` du dépôt privé app_scripts (jamais dans cette fiche). Ne la lire que si Théo le demande. Une idée qui concerne une autre appli va dans le dépôt de cette appli.
- Cette conversation ne s'occupe que du Budget : un autre sujet → renvoyer Théo vers la bonne conversation.
- Économiser les crédits : agents seulement selon le tableau plus bas ; pour un petit changement, tester seulement l'écran concerné.
- Pas de tâche programmée sans demande explicite de Théo, une seule à la fois.

## Où est quoi
| Fichier | Rôle |
|---|---|
| `index.html` | toute l'appli. `const VERSION = '9.126'` |
| `moteur.js` | (phase 2) mode « données sur ce téléphone » : `Code.js` tel quel exécuté dans le téléphone sur une imitation du tableur (IndexedDB `<préfixe>telephone`), chargé seulement en mode téléphone. Colonne C des catégories déduite du groupe. Écriture confirmée seulement une fois enregistrée (sinon OCCUPE, rien d'appliqué) |
| `sauvegarde.js` | (phase 2) sauvegarde dans le Drive de la personne (Google Identity Services, accès `drive.file`, ID client `GOOGLE_CLIENT_ID` du projet Google Cloud « Jauge budget » de Théo, en mode test) : fichier technique JSON (reprise complète) + copie datée par jour (7 gardées) + Google Sheet « Jauge · sauvegarde » (mêmes onglets, valeurs seulement ; écrire puis effacer ce qui dépasse). Accès Google 1 h : automatique pendant 1 h après un geste, sinon bouton + rappel (12 h) |
| `sw.js` | hors connexion. `const CACHE = PREFIXE + 'NN'` : +1 à chaque version |
| `apps-script/Code.js` | le script Google (`VERSION_API` 5.18 depuis le 12/12, défis par année et Diagnostic protégé ; 5.17 du 05/12 : soldes au 1er janvier lus A52:B200 ; en ligne chez Théo depuis le 13/12), `.clasp.json` = script de Théo |
| `commun/personnes.json`, `commun/generer.py` | réglages et fabrication des copies 05/06 (remplacements exacts, s'arrête si un motif manque). `generer.py --une <reglages.json> <dossier>` : une seule copie (utilisé par le robot) |
| `commun/mise-a-jour.yml` | modèle de robot GitHub, **installé nulle part** (Théo, 24/11 : Clément se gère seul après son transfert, sans mises à jour). À proposer seulement si une personne transférée demande à recevoir les nouveautés : copié dans son `.github/workflows/` avec un `reglages.json`, il prend chaque nuit `main` de 02 et fabrique sa copie. **Tout nouveau fichier de l'appli (icônes comprises) doit être ajouté à `fabriquer()` de `generer.py`**, sinon les copies ne le reçoivent pas. Ne jamais casser `--une` (test : `outils/tests/generer.sh`, lancé par `tout.sh`). Tout nouveau réglage lu avec une valeur par défaut (`p.get(…, défaut)`) : on ne peut plus modifier le `reglages.json` d'une personne transférée, une clé manquante bloquerait ses mises à jour |
| `outils/tests/*.js` | tests Playwright avec faux serveur ; carte par thème : `outils/tests/README.md` |
| `README.md` | carte du dépôt |
| `.claude/agents/` | les agents de relecture (voir plus bas) |

## Publier une version
1. Modifier `index.html` (et `Code.js` si besoin) dans 02 ; monter `VERSION` et `CACHE`.
2. Syntaxe : extraire le `<script>` et `node --check`. Tests (plus bas). Regarder les captures.
3. Relecture par les agents selon le tableau.
4. Commit dans 02, `python3 commun/generer.py` (06 cloné à côté de 02), commit dans 06, pousser les 2 **directement sur `main`** (accord de Théo du 24/11 : pas de demande de fusion, même si l'environnement cloud impose une branche de travail).
5. Vérifier GitHub Pages (Actions « pages build and deployment » ; si bloqué en « queued », pousser un petit commit).
- **Script Google** (seulement si `Code.js` change) : monter `VERSION_API`, puis `clasp push` + `clasp deploy -i <id>` pour chacun (adresse inchangée ; `clasp login --no-localhost` avec le compte de Théo). Id de Théo : `AKfycbzdbw1TzpRU16ftWHzSf04CE_Y6lfvfH08uuHF1na_uz97gCLdYr5fylt8F_QvUQBwRzQ` ; les autres dans `commun/personnes.json`. Migration « une seule fois » = drapeau dans les propriétés du script.

## Tests
- `node outils/tests/<lot>.js <dossier de l'appli> [captures]` (Playwright global, pas de npm). lotX1 chiffres, lotX2/X4/X5 jeu, lotX3 envois, `codeX3.js` Code.js dans Node, `g3ui.js` interface (« TOUT VERT »), `jeu*.js` prennent le chemin d'`index.html`.
- Attendu : « VERDICT: OK » et **« ERREURS JS: aucune »**. Jamais contre le vrai serveur (bloqué dans le cloud).
- **Tout d'un coup** (24/11) : `bash outils/tests/tout.sh <appli> <dossier résultats>` lance tous les lots + `releve.js` (texte de 19 écrans, 16 fenêtres, calculs des 12 mois). Pour un changement qui ne doit rien changer à l'écran : lancer sur l'ancienne version (`git archive HEAD | tar -x -C …`) et la nouvelle, puis `diff -r` (seuls des identifiants aléatoires de lotG2-h2 peuvent différer). Les captures des tests (sous-dossiers de `outils/tests/`) sont ignorées par `.gitignore` : ne jamais les mettre dans le dépôt (public).
- Mode téléphone : `lotTel3.js` (sauvegarde avec le faux Google de `base.js` : `B.fauxGoogle(page)`), `lotTel.js` (moteur seul : aller-retour, 16 écritures, rechargement, panne d'enregistrement), `lotTel2.js` (dans l'appli : passage, saisie sans réseau, réouverture, retour au fichier), `node outils/tests/releve.js index.html <sortie> tel` doit donner le même relevé que sans `tel` (seule la page Réglages diffère).
- **Garde-fou (11/12)** : `outils/garde-fou.sh` (à chaque envoi via `.github/workflows/garde-fou.yml`, et dans `tout.sh`) refuse l'ancien nom `theoperion` hors `archives/` et hors phrases sur le renommage (« renomm ») ; `generer.py` refuse aussi de fabriquer une copie qui le contient.
- Appli commune : `generer.sh` vérifie sa fabrication ; pour tester la copie, remplacer le préfixe `jauge.` par `jauge-commun.` dans une copie des tests.

## Notions du code
- `calc(y, m)` : bilan d'un mois (Journal + Échéancier) ; `bilan(y, m)` ajoute la fin prévue (`resteBudgets`, budgets des jours restants) ; `budgets(y, m)` (annuel suivi sur l'année et **dépassé seulement au-delà du total de l'année** depuis la 9.120 : `ref` = annuel, `bud` = part des mois écoulés gardée pour le repère ; « Sans alerte » = essentiel).
- Épargne : nette = versements − retraits (`estRetraitEp` reconnaît aussi un revenu « retrait … épargne/livret/LEP »). Catégories « prêt » : pas de l'épargne, mais dans le solde.
- Préférences synchronisées (clés `PREFS_OK_`, ~8 000 caractères max) : tirelires, voyages, escalier, semaines, objectifs, jeu, especes, envies (`pn`/`px` = prénoms de « Payé pour d'autres »).
- Mode téléphone : `S.mode` ('fichier' | 'tel', LS `mode`), `api()` va vers `moteurTel()` ; Réglages › « Où sont mes données » (visible si `TEL_DISPO` ou déjà en mode téléphone), passage refusé s'il reste des envois, copie vérifiée par `resumeDonnees` avant de basculer ; retour au fichier (`revenirFichier`) : lit téléphone ET fichier d'abord (échec → reste sur le téléphone), renvoie les dépenses du téléphone absentes du fichier, signale celles du fichier modifiées/supprimées sur le téléphone, renvoie les réglages changés. `TEL_DISPO = false` depuis la 9.45 : **Théo a arrêté l'essai le 24/11** (il préfère son fichier : tableau de bord, aucune autorisation Google à renouveler ; la sauvegarde Drive n'est automatique que 1 h après un geste). Mode gardé tel quel pour plus tard (Devlin, vente). Passage = accord Google → copie vérifiée (`resumeDonnees` + `moisCompatibles`) → première sauvegarde → bascule. Données du téléphone effacées → retour au fichier + proposition de reprendre la sauvegarde. Moteur : type de catégorie gardé tel qu'importé (recalculé si nom/groupe changent, même règle que la formule Paramètres!C du fichier : Revenus→Revenu ; Épargne→« Retrait » si le nom commence par « retrait », sinon Épargne ; sinon Dépense), mois prolongés jusqu'à décembre de l'an prochain. Alertes « anomalies » recalculées par `anomalies()` de moteur.js d'après les formules Journal!A3 et colonne L lues dans le fichier de Théo le 24/11 (doublon possible, déjà dans l'Échéancier à 10 % près, montant inhabituel ≥ 1 000 €, incohérences de l'Échéancier, solde au 1er janvier, rappels) ; année vérifiée = année en cours (dans le fichier : Paramètres!J20 « Annee » = YEAR(TODAY()) quand Tableau de bord!J2 = « Année en cours », réglage par défaut chez Théo et dans le modèle vierge : rien à changer en janvier).
- Journal : colonne M « Saisi le », N « Payé en » (Espèces).
- **Détail de chaque version (9.48 → 9.126)** : `budget/archives/HISTORIQUE_VERSIONS_2026-12.md` du dépôt privé app_scripts (à lire avant de toucher une fonction ci-dessous). Repères :
  - Livrets liés (9.48, Théo seulement, `LIVRETS_LIES`) : livret au **début ou à la fin** du libellé depuis la 9.120 (mot entier, début d'abord ; exactement `lbLivret_` du Portefeuille ; « n'importe où » voulu par Théo : à faire des deux côtés en même temps, voir les idées), recopié par le script du Portefeuille (dépôt app_scripts, `LienBudget.js`). **Règle `livretDe()` partagée : ne jamais la changer sans changer l'autre.**
  - Tirelires (9.49–9.76) : préférence `tirelires` ; rattachement par le dernier morceau du libellé après « · » ; virement programmé, 💸 Dépenser (dépense + retrait lié `retraitLie`), budget payé par la tirelire (`bp`, `catsPayeesTir`). Test `lotTirelires`.
  - Montant réel (9.57, 9.63, 9.64) : `ecartReel`, `dejaEcart` (par ligne), rappel `blocRappelReel` ; interrupteur `reelOn` (coupé dans l'appli commune).
  - Compter pour le mois prochain (9.61, 9.102, **9.118 revenus et dépenses**) : ligne rangée au mois suivant (colonne A) avec sa vraie date (colonne M) ; `moisSuivantOK`, `ymSaisie`, `mvtsAnticipes`, `txtMvts` ; bouton visible les `msJours()` derniers jours (réglage local, 10 par défaut, depuis la 9.125 ; avant : tout le mois si `avanceOn()`) ; pas avec Payé pour d'autres ni tirelire. Test `lotMoisSuivant`.
  - Reçu en avance (9.100–9.106) : préférence `envies.sa`, `avanceSal`, `recalerAvances`, interrupteur `avanceOn` (coupé dans l'appli commune). Test `lotAvance`.
  - Départ de zéro et mois d'essai (9.77–9.78) : `premierMois`, `departMois`, `avantDebut` ; rien ne compte au jeu avant la 1re dépense (`premiereSaisie`). Test `lotZero`.
  - Séries (9.79–9.86) : « Ne casse pas mes séries » au libre choix, historique daté `exH` (jamais refiltré), règle du 19/11 figée (`estEssentielle1911`), renommage suivi (`renommerLocal`, alias `al`). Test `lotExclus`.
  - Catégories et budgets (9.83–9.85), conseils budgets à partir de 2027 (9.108, 9.110 : tous les 2 mois). Tests `lotCatBud`, `lotReglages`, `lotConseils`.
  - Ergonomie et Stats (9.87–9.109, 9.113) : voir l'archive. Test `lotErgo`.
  - Retour d'une vieille copie (9.97–9.99) : `bandeauTel`, `telDepuis` (`p0`, `j0`), « Récupérer mes réglages » (`prefSecours`, jusqu'au 31/01/2027, Théo seulement). Tests `lotTel2`, `lotRecup`.
  - Plus d'alerte « Doublon possible » (9.104) : retirée des formules du fichier et de `anomalies()` ; l'appli masque celle d'un vieux fichier.
  - Gains et reventes liés (9.110–9.115) : « Gains X » / « Revente(s) X » (revenu) déduits du budget X (`gainsLies`, `lieDe`, `RE_LIE`), « ♻ Revendu ? », bilan depuis la 1re année (jamais sur l'accueil). Test `lotGains`.
  - Stats 9.121 : « Mes années côte à côte » (`anneesCote`, fiche d'une catégorie) et « Sur 100 € dépensés » (`surCent`, `centPile`, Stats › Année). 9.122 : recherche par montant (`okMontantQ`, « 42 » = 42,00 à 42,99) et ligne « Dont abonnements » dans Sur 100 €. Test `lot121`.
  - Stats remises en ordre (9.123) : `blocOuPart` (anneau « sur 100 € » TOUT = `familleDe` fixe/essentiel/plaisir · CHARGES FIXES · COURANTES (départ, `S.anVue`), an passé en petit, liste en € filtrée), boutons d'année `an-y` (+ `S.navStats` : retour au mois en cours en quittant Stats, saisie au mois en cours), `gomois` → Stats › Mois (retour → Année, `S.retourAnnee`), graphique du non dépensé sans courbe, **Bilans dans Stats** (`contenuBilans`, onglet `sv:bilans`, plus dans Progrès). 9.124 : même anneau dans Stats › Mois (`o.mois`, comparé au mois d'avant) et ligne 🐷 « sur 100 € gagnés, X mis de côté (repère 20 €) » (`o.ep`, épargne nette `epN` ÷ revenus). 9.125 (Théo, 13/12) : Stats sans barre du haut (`body.sanshaut`), 3 onglets ANNÉE · MOIS (flèches `mo-y`) · PROGRÈS ; anneau TOUT · CHARGES · PLAISIR (`familleDe` : fixe = FIX ; quotidien = essentiels ou `exclusSerie` ; plaisir = le reste) ; barre `barreGagnes` (dépensés · de côté · prêtés/avancés · restés, repère 20) ; bilans en bas d'Année (`contenuBilans('annees')`) et de Mois ; courbe du cumul revenue (réduite, valeur au bout) ; « ? » au lieu des paragraphes (INFOS ouPart, gagnes, ndMois, abos, compAns, parCat) ; `navStats` = mois ou année différent du mois en cours. Saisie : « 📅 Janv. » compact sur la ligne Espèces (`chipMoisSuivant`, `msVisible`), réglage local `msJours` (5/10/15/31 derniers jours, défaut 10, ne commande que l'affichage) ; « ? » de NOUVELLE LIGNE par type (`TUTO_TYPE`) ; « Pas sûr ? » en carte ; envies sans courses/restos/cadeaux (`okE`). Tests `lot123`, `lotMoisSuivant` (H). 9.126 : anneau et légende touchables (`anneauSVG(…, acts)`, `.lgann` : TOUT → vue CHARGES/PLAISIR, sinon fiche de la catégorie) ; mois de l'en-tête plus discret (gris si mois en cours, `.mlabel.cours`, sinon couleur d'accent) ; **plateau flottant** `#plateau` (hors de `#view`, rempli par `rendre()` depuis `S._plateau` = `plateauStats(v)`) seulement dans Stats › Année (années avec données jusqu'à l'année en cours, rien s'il n'y en a qu'une) et Mois (‹ + 5 mois + ›, `mo-y` accepte un saut de plusieurs mois), fondu aux bords (`fg`/`fd`), caché sous une fenêtre, exclu du glisser ; plus de rangées `.anav`. Test `lot123` (E, N, P, O).
  - Bilan de l'année (9.119) : bouton « TON WRAPPED <an> EST PRÊT » (onglet Progrès › Défis, 1er au 15 janvier) seulement si `bilanAnnee(an-1).n >= 3`. Test `lotWrapped`.
  - Envois (9.116–9.117) : copie locale allégée (`srvPlie`), contenu figé au 1er départ (`op.envL`), ajout gardé avec son contenu (`o.l`), deux fenêtres (`S_vus`, `fileAEnregistrer` : seuls les ajouts d'une autre fenêtre sont gardés). Test `lotX3`.
- **Fichiers Google** (détail dans l'archive) : fichiers jusqu'à 2100 (05/12) ; fichier de Théo modifié le 08/12 (Coiffeur), le 11/12 (alerte doublon) et le 12/12 (Cantine → Courses, Revente jeux de société), chaque fois après une sauvegarde ; Spliit (05/12) : Échéancier ligne 41. Leçon : après une modification directe du fichier, l'appli ne relit pas tant qu'une fenêtre est ouverte → dire à Théo de tirer l'accueil vers le bas.
- Mises à jour : le service worker prend les fichiers frais, l'appli se recharge seule au retour au premier plan, jamais pendant une saisie. Bouton retour : ne fait jamais sortir de l'appli.
- Jeu : 100 niveaux, 10 rangs, récompense à chaque niveau ; succès = la réalité. Carte « Nouveau mois » du 1er au 7.

## Décisions de Théo (ne pas revenir dessus sans lui)
- Pas de vibrations, pas d'« achat en ligne ». Petit achat = moins de 20 €. Les 5 boutons du haut restent tels quels (sauf dans Stats, sans barre du haut depuis la 9.125, demandé par Théo le 13/12). Mode d'emploi seulement dans Réglages.
- Taux horaire : salaire moyen 3 mois ÷ (heures/semaine × 52/12) ; 38 h 40 pour Théo, 35 h par défaut (`HEURES_SEMAINE_DEFAUT`).
- Saisie : montant d'abord, puis libellé ; « Entrée » enregistre. Prêts à des proches : DÉPENSE › « Payé pour d'autres ». « Autres revenus » = vrais revenus, jamais un retrait d'épargne.
- Un retrait d'épargne n'est jamais un revenu ; ticket et bilans montrent l'épargne **nette** et une ligne « PRÊTS À DES PROCHES ».
- Jours sans dépense : une charge fixe saisie à la main casse la journée ; **une ligne « Écart … » ne casse jamais un jour, quelle que soit la catégorie** (décision du 27/11, `estEcart`, sans tenir compte des majuscules/accents), et n'est pas une preuve de saisie (règle des 7 jours, mois saisi) ; l'Échéancier jamais ; un jour ne compte qu'une fois terminé.
- Jeu (9.33) : jour sans dépense, événement, saison ou défi de la semaine comptent seulement s'il y a une dépense saisie dans les 7 jours autour ; envie abandonnée +10 XP si mûre, après 7 jours et dès 20 €, 2 par semaine ; défi du mois lancé du 1er au 5 (plafond ≥ 10 % sous le budget) ; « ne cassent pas les séries » = essentiels seulement (depuis le 19/11/2026) ; restes mis de côté 25 XP/mois ; « Budgets tenus » = 3 mois verts.
- « Compter pour le mois prochain » (Théo, 12/12, extension aux revenus/dépenses prévue le 16/12) : une dépense comptée pour le mois suivant casse **uniquement le jour où elle a été payée** (vraie date) pour les jours sans dépense et les séries ; elle compte dans le budget et les défis du mois suivant.
- Écarté (12/12) : catégorie unique « Reventes » pour tout (Théo garde « Revente jeux de société » ; un jeu vidéo ou disque revendu → Autres revenus) ; rappel « ce jeu, tu le revends ? » ; passer à 40 catégories.
- Écarté : mettre de côté chaque mois pour les budgets annuels ; regrouper toutes les applis en une grande appli (23/11).

## Agents (4 au plus, propres au Budget)
Méthode de création (la même pour tous les dépôts) : besoin réel → rôle en une phrase → 5 à 8 points de contrôle validés par Théo → interdits (lire/tester, ne rien modifier) → réponse ✅/⚠/« non concerné » avec preuve → quand l'appeler → **essai avec une erreur cachée** dans une copie, consigne corrigée s'il la rate.

| Agent | Rôle | État |
|---|---|---|
| `comptable` | chaque montant juste et partout pareil, le jeu suit les règles | ✅ essai réussi (23/11) |
| `code-donnees` | rien ne casse, aucune saisie perdue, copies 05/06 bonnes | ✅ essai réussi (23/11) |
| `utilisateur` | Théo au téléphone comprend tout du premier coup (captures clair + sombre) | ✅ essai réussi (24/11) |
| `avocat-du-diable` | conteste chaque idée ou gros changement (avant construction, et toute liste d'idées avant de la présenter à Théo) | ✅ essai réussi (24/11) |

| Changement | Qui relit |
|---|---|
| texte ou petit affichage | personne (Claude teste l'écran) |
| nouvel écran ou geste | utilisateur |
| calcul ou jeu | comptable + code-donnees |
| envois, réglages synchronisés, mise à jour | code-donnees |
| gros changement, nouvelle fonction | les 4 |

Théo peut toujours demander « le conseil » (les 4).

**Modèle et effort des relecteurs (règle de Théo du 11/12/2026)** : Fable (`model: "fable"`) seulement pour la chasse en profondeur (failles de sécurité : clés, dépôt public, accès aux données d'un autre ; pertes ou doublons de données ; cas limites de dates ; contre-expertise des points rouges d'un audit) ; Opus effort élevé (`model: "opus", effort: "high"`) pour l'avocat du diable et tout ce qui anticipe l'avenir ; Opus effort moyen (`model: "opus", effort: "medium"`) pour le reste (ergonomie, textes, règles, performance, petites corrections). Fable use le quota ~2× plus vite : si le quota le bloque, relancer en Opus effort élevé et le dire à Théo. **Horizon : tourner sans personne jusqu'en 2050** : toute relecture vérifie dates, quotas et croissance des données jusqu'à 2050.

## En cours / à faire
- **Cousines, modèle vierge et appli commune** (`To9800/Mon_Budget`, Cloudflare, préfixe `jauge-commun.`, mise à jour à la main seulement quand Théo le demande : `python3 commun/generer.py --une commun/commun.json /home/user/Mon_Budget` + copier les 3 icônes) : détail, identifiants et **aide-mémoire « Modèle vierge »** (à rappeler à Théo à chaque nouveau Code.js) dans `budget/FICHE_PRIVEE.md` du dépôt privé.
- **Script Google 5.18 en ligne chez Théo et dans le modèle vierge depuis le 13/12** (Claude dans Chrome ; défis rangés par année, Diagnostic protégé, noms de catégorie refusés s'ils commencent par = + - @) ; adresse inchangée). Prochain Code.js : même méthode (prompt pour Claude dans Chrome : coller le code, Gérer les déploiements › crayon › Nouvelle version), puis l'aide-mémoire « Modèle vierge ». Devlin : script en 5.16 ; son ancien déploiement du 19/11 archivé par Théo le 13/12 (le déploiement « Mon budget » du 29/11 sert à l'appli commune).
- Historique (transfert de Clément et Devlin, mode téléphone, nettoyage 9.42) et idées des autres applis à déplacer : `budget/archives/` du dépôt privé.
- Tests : lotX3 vérifie depuis le 23/11 qu'une saisie hors connexion n'est jamais abandonnée (cas H).
