# Tests de l'appli Budget : carte

Tout lancer d'un coup (environ 7 minutes) :

```bash
bash outils/tests/tout.sh <dossier de l'appli> <dossier des résultats>
```

Un seul lot : `node outils/tests/<lot>.js <dossier de l'appli> [dossier de captures]` (les `jeu*.js` prennent le chemin d'`index.html`).
Attendu : « VERDICT: OK » (ou « TOUT VERT ») et « ERREURS JS: aucune ». Toujours avec le faux serveur, jamais le vrai fichier.
Les captures vont dans des sous-dossiers ignorés par git : ne jamais les ajouter (dépôt public).

Les noms des fichiers sont gardés tels quels (ils sont cités dans `CLAUDE.md` et l'historique) ; cette carte dit à quoi sert chacun.

## Outillage
| Fichier | Rôle |
|---|---|
| `base.js` | faux serveur, données fixes (`B.page`, `B.journal`), faux Google (`B.fauxGoogle`) |
| `tout.sh` | lance tous les lots (4 à la fois), puis `releve.js`, `generer.sh` et le garde-fou |
| `releve.js` | texte de 19 écrans, 16 fenêtres, calculs des 12 mois : comparer avant/après un rangement (`diff -r`) |
| `generer.sh` | fabrique l'appli commune et vérifie la copie |

## Par thème
**Envois au fichier, hors connexion, script Google**
- `lotX3` envois rejoués, coupure, mémoire pleine, deux fenêtres, correction avant le départ
- `lotG` actualiser malgré des envois bloqués
- `lotA`, `lotF1` envois refusés (« rejets »)
- `codeX3` le script `apps-script/Code.js` dans Node (défis par année, Diagnostic, noms de catégorie)

**Chiffres : bilan, courbe, budgets**
- `lotX1` courbe du solde = fin prévue, épargne nette
- `lotI` budgets de l'accueil, « Où faire des efforts », historique
- `lotErgo` ergonomie 9.87–9.109 (ticket, Journal trié, Stats, budgets annuels)
- `lotGains` gains et reventes liés
- `lotConseils`, `lotJ`, `lotK` conseils budgets, carte « Nouveau mois »
- `lotCatBud`, `lotReglages` catégories et budgets, Réglages

**Saisie**
- `lotH2`, `lotL`, `lotQ`, `lotR`, `lotS` saisie compacte, bouton retour, libellés, recherche
- `lotN` épargne Mettre de côté / Retirer ; `lotN3`, `lotP`, `lotT` Payé pour d'autres
- `lotReel` montant réel et écarts ; `lotAvance` reçu en avance ; `lotMoisSuivant` « Compter pour le mois prochain » ; `lotWrapped` bouton du bilan de l'année en janvier ; `lot120` budget annuel, ligne du Journal, Excel, livrets
- `lot121.js` : Stats « Mes années côte à côte » (fiche d'une catégorie) et « Sur 100 € dépensés » (9.121).
- `lot123.js` : Stats remises en ordre (9.123) : anneau « sur 100 € » Tout / Charges fixes / Courantes, boutons d'année, mois touchable, Bilans dans Stats.
- `lot130.js` : ligne « dont X mis de côté · Y prêtés · Z sur le compte » sous NON DÉPENSÉ (9.130).
- `lot135.js` : budgets à l'année « dépensé / total », vitrine de l'accueil en grand, livret n'importe où dans le libellé (9.135).
- `lot136.js` : option « Écart de solde en dépense » (9.136) : bouton, ligne Divers, base inchangée, Échéancier à venir, début de mois, janvier, ordre des envois, double appui.
- `lot137.js` : journal de l'XP complet, daté et recalculé depuis le fichier (total = XP, 15 gains puis « Voir plus », sans date pour succès et envies) (9.138) et Réglages › Options avancées repliées (9.137).
- `lotF6` espèces ; `lotLivrets` livrets liés (Théo) ; `lotTirSaisie` payé avec une tirelire

**Épargne, objectifs, tirelires**
- `lotO`, `lotX7` objectif d'épargne ; `lotEspRevenu` revenu reçu en espèces ; `lotEnviesOff` liste d'envies masquée ; `lotTirelires` tirelires de projet ; `lotLivret` livret « Déjà dessus » (9.181) ; `lotCourbe` courbe lue au doigt (9.182); `lotJauges` jauges aux couleurs du thème (9.185)

**Jeu**
- `lotX2`, `lotX4`, `lotX5` règles du jeu (preuve d'usage, envies, défis, essentiels)
- `lotV`, `lotV2`, `lotW` jours sans dépense (charges fixes, écarts), journal d'XP
- `lotExclus` « Ne cassent pas mes séries » ; `lotNouv` nouveautés de la collection
- `jeuG1`, `jeuG1-jd`, `jeuG1-niveaux`, `jeuH1` saisons, niveaux, mascotte, écussons
- `lotX6` rappel « Rien noté », voyage ; `lotB` (passation)

**Achats plaisir** : `lotG2-h2`
**Interface générale** : `g3ui` (Réglages, aucune vibration, pas de défilement de côté)
**Départ de zéro, mois d'essai** : `lotZero`
**Mode « données sur ce téléphone »** : `lotTel` (moteur), `lotTel2` (dans l'appli), `lotTel3` (sauvegarde Drive)
**Récupérer mes réglages (Théo)** : `lotRecup`

## Appli commune
Ses réglages de départ diffèrent (pas de livrets, 35 h, montant réel et reçu en avance coupés…) : quelques lots échouent par construction sur la copie (lotLivrets, lotRecup, lotH2, lotTirelires, cas M de lotAvance). Pour tester la copie : remplacer le préfixe `jauge.` par `jauge-commun.` dans une copie des tests.
- `lotPaiement` abonnement Stripe en essai (`stripe.js` = faux Stripe).
- `lotServeur` serveur des comptes (connexions, codes, limites, versions) ; `lotCompte` comptes dans l'appli (plusieurs téléphones, conflits, passage depuis un Google Sheets et retour) ; `serveur.js` = le vrai code du serveur sur une base d'essai (pas un test).
- `lotLangue` (9.193) anglais : textes traduits, données et chiffres identiques, retour au français.
- `lotAcces` (9.192) accessibilité : tailles de texte sans débordement, contraste, clavier, lecteurs d'écran.
- `lotPages` pages publiques (présentation, conditions) : jamais sans responsable ni contact, liens, images, largeur.
- `lotCopie3` (9.191) copie des 3 mois dans Google Drive avec un compte : rythme, coupures, copies jamais réécrites, reprise.
- `lotClaude` accès Claude (connecteur `functions/mcp`) : lecture, ajouts, corrections, refus, conflits, coupure.
- `lotTonMois` mois terminé en vert ou en rouge.
