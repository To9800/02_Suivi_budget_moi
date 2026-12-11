#!/bin/bash
# Garde-fou (11/12/2026) : le compte GitHub « theoperion » s'appelle « To9800 » depuis le 11/12/2026 et
# l'ancienne adresse theoperion.github.io ne redirige PAS. Ce contrôle refuse toute trace de l'ancien nom,
# sauf dans archives/ et dans les phrases qui expliquent le changement de nom (elles contiennent « renomm »).
# Lancé à chaque envoi sur GitHub (.github/workflows/garde-fou.yml) et par outils/tests/tout.sh.
# Usage : bash outils/garde-fou.sh   → « GARDE-FOU: OK » attendu
cd "$(dirname "$0")/.." || exit 1
T=$(git grep -n -i 'theoperion' -- . ':!archives' ':!outils/garde-fou.sh' ':!.github/workflows/garde-fou.yml' | grep -v -i 'renomm')
if [ -n "$T" ]; then
  echo "GARDE-FOU: ÉCHEC · l'ancien nom « theoperion » est revenu (le compte s'appelle To9800) :"
  echo "$T" | cut -c1-200
  exit 1
fi
echo "GARDE-FOU: OK · aucune trace de l'ancien nom theoperion"
