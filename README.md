# Jauge : appli de budget

Appli web installable (PWA), en un seul fichier, reliée à un Google Sheet par un script Apps Script.
En ligne : https://to9800.github.io/02_Suivi_budget_moi/

## Carte du dépôt
| Où | Quoi |
|---|---|
| `index.html` | toute l'appli (sommaire en tête du `<script>`, sections balisées `/* ===== TITRE ===== */`) |
| `sw.js` | fonctionnement hors connexion (numéro `CACHE` monté à chaque version) |
| `manifest.json`, `icon-*.png` | installation sur le téléphone |
| `moteur.js`, `sauvegarde.js` | mode « données sur ce téléphone » et sa sauvegarde Drive (en pause) |
| `apps-script/` | le script Google (`Code.js`) lié au fichier |
| `commun/` | fabrication de l'appli commune : `generer.py --une commun/commun.json <dossier>` (+ copier les 3 icônes) ; `mise-a-jour.yml` = modèle de robot, installé nulle part |
| `outils/tests/` | tests automatiques (carte : `outils/tests/README.md`) |
| `outils/garde-fou.sh` | refuse l'ancien nom du compte (lancé à chaque envoi) |
| `.claude/agents/` | les 4 relecteurs (comptable, code-donnees, utilisateur, avocat du diable) |
| `CLAUDE.md` | fiche de travail (les idées, l'historique et les notes personnelles sont dans le dossier `budget/` du dépôt privé `To9800/app_scripts`) |

## Publier
Voir « Publier une version » dans `CLAUDE.md` : monter `VERSION` et `CACHE`, tests (`outils/tests/tout.sh`), relecture, envoi sur `main` des deux dépôts.
