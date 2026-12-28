#!/bin/bash
# Lance tous les essais, trois à la fois, et ne montre que ce qui cloche.
cd "$(dirname "$0")"; mkdir -p vues; rm -f s-*.txt
printf '%s\n' 'accueil|iPhone 14' 'accueil|Pixel 7' 'parler|simple' 'parler|cumul' 'parler|refus' 'parler|absent' 'ia|' 'nage|' 'donnees|' 'transfert|' 'eau|' 'habitudes|' 'comprendre|' 'comprendre|phrases-repas-2.txt' 'comprendre|phrases-repas-3.txt' 'comprendre|phrases-repas-4.txt' 'comprendre|phrases-repas-5.txt' 'mots|' 'boire|' 'precis|' 'produits|' 'muscu|' 'dire-muscu|' 'reseau|' 'maj|' 'ecrans|' | xargs -P 3 -I{} bash -c 'x="{}"; n=${x%%|*}; a=${x#*|}; f="s-$n-${a// /}.txt"; if [ -n "$a" ]; then timeout -k 3 90 node $n.cjs "$a"; else timeout -k 3 90 node $n.cjs; fi > "$f" 2>&1; c=$?; [ $c -eq 0 ] || echo "ARRÊT avec le code $c" >> "$f"; echo "$n $a : code $c"'
echo; grep -n "ARRÊT\|ERREUR\|✗\|dépasse :\|petit :\|CONSOLE \[ " s-*.txt && echo "à regarder" || echo "rien à signaler"
