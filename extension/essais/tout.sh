#!/bin/sh
# Lance les essais demandés (tous par défaut) dans des Chrome séparés, avec de fausses données.
# sh essais/tout.sh [motifs types gestes bulles divers cadres vie grande messageries chargement]
cd "$(dirname "$0")" || exit 1
export VUES="${TMPDIR:-/tmp}/mode-flou-vues" LIRE="${TMPDIR:-/tmp}/mode-flou-lire"
mkdir -p "$VUES"
[ -x "$LIRE" ] && [ "$LIRE" -nt lire.swift ] || swiftc -O lire.swift -o "$LIRE" || exit 1
for essai in ${*:-motifs types gestes bulles divers cadres vie grande messageries chargement}; do
  case $essai in
    motifs) node motifs.test.mjs ;;
    chargement) for x in flux navigations retour reserve ajouts cadres; do node chargement.mjs $x & done; wait ;;
    *) node "$essai.mjs" ;;
  esac > "$VUES/$essai.txt" 2>&1 &
done
wait
for essai in ${*:-motifs types gestes bulles divers cadres vie grande messageries chargement}; do echo "== $essai"; cut -c1-500 "$VUES/$essai.txt" | head -60; done
