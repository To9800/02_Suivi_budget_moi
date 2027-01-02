#!/bin/bash
# Test du fabricant de copies (commun/generer.py), surtout du mode « --une » qui fabrique l'appli commune (Mon_Budget :
# Clément, Devlin, Johanna, cousines) à partir de commun/commun.json. Ne touche à aucun vrai dépôt.
# (30/11/2026 : plus aucune copie personnelle — Clément et Devlin sont passés sur l'appli commune.)
# Usage : bash outils/tests/generer.sh [dossier contenant 02_Suivi_budget_moi]   → « VERDICT: OK » attendu
R=$(cd "${1:-$(dirname "$0")/../../..}" && pwd); T=$(mktemp -d); KO=0
[ -d "$R/02_Suivi_budget_moi" ] || { echo "non concerné : $R/02_Suivi_budget_moi absent"; exit 0; }
ok() { echo "OK    · $1"; }; ko() { echo "ÉCHEC · $1"; KO=1; }
cp -r "$R/02_Suivi_budget_moi" "$T/"
G="$T/02_Suivi_budget_moi/commun/generer.py"; J="$T/02_Suivi_budget_moi/commun/commun.json"
FICH="index.html sw.js langue.js langue-en.js moteur.js sauvegarde.js compte.js functions/api/[[route]].js functions/mcp/[[route]].js functions/_script.js functions/_paiement.js manifest.json apps-script/Code.js"
# (a) mode habituel : sans copie personnelle, il ne doit rien casser
python3 "$G" "$T" > /dev/null && ok "mode habituel sans erreur" || ko "mode habituel en échec"
# (b) mode --une avec les réglages de l'appli commune : tous les fichiers, préfixes de l'appli commune, sans lien ni livrets de Théo
mkdir "$T/a" && python3 "$G" --une "$J" "$T/a" > /dev/null && { for f in $FICH; do [ -s "$T/a/$f" ] || ko "--une : $f manquant"; done
  grep -q "'jauge-commun.' + k" "$T/a/index.html" && grep -q "const API_DEFAUT = '';" "$T/a/index.html" && grep -q "const LIVRETS_LIES = false;" "$T/a/index.html" && grep -q "const REEL_DEFAUT = false;" "$T/a/index.html" && ok "--une : appli commune fabriquée (préfixe, sans lien, sans livrets)" || ko "--une : réglages de l'appli commune absents"; } || ko "--une en échec"
# (c) réglages contenant une valeur de Théo → refus, rien d'écrit
for cas in "titre|Budget theo""perion.github.io" "lien_script|https://script.google.com/macros/s/AKfycbzdbw1TzpRU16ftWHzSf04CE_Y6lfvfH08uuHF1na_uz97gCLdYr5fylt8F_QvUQBwRzQ/exec" "prefixe_stockage|jauge." "prefixe_cache|jauge-v"; do
  k=${cas%%|*}; v=${cas#*|}; mkdir -p "$T/c" && rm -rf "$T/c"/*
  python3 -c "import json,sys; d=json.load(open(sys.argv[1])); d[sys.argv[2]]=sys.argv[3]; json.dump(d,open(sys.argv[4],'w'))" "$J" "$k" "$v" "$T/r.json"
  python3 "$G" --une "$T/r.json" "$T/c" > /dev/null 2>&1; code=$?
  [ $code -ne 0 ] && [ -z "$(ls -A "$T/c")" ] && ok "refus si $k = valeur de Théo ou ancien nom (rien d'écrit)" || ko "$k = valeur de Théo accepté (code $code)"
done
# (d) réglage manquant → refus propre, rien d'écrit
python3 -c "import json,sys; d=json.load(open(sys.argv[1])); d.pop('titre'); json.dump(d,open(sys.argv[2],'w'))" "$J" "$T/r2.json"
rm -rf "$T/d" && mkdir "$T/d" && python3 "$G" --une "$T/r2.json" "$T/d" > /dev/null 2>&1; [ $? -ne 0 ] && [ -z "$(ls -A "$T/d")" ] && ok "réglage manquant : arrêt sans rien écrire" || ko "réglage manquant mal géré"
rm -rf "$T"; [ $KO = 0 ] && echo "VERDICT: OK" || { echo "VERDICT: ÉCHEC"; exit 1; }
