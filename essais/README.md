# Essais de l'appli téléphone

Un vrai navigateur ouvre l'appli servie en local. Intervals, l'API Claude et la reconnaissance vocale sont joués ; l'athlète est inventé.

```bash
cd essais && ./tout.sh
```

Chaque essai écrit ce qu'il voit : relis-le. `tout.sh` signale les arrêts, les erreurs de console et les débordements. Les images vont dans `essais/vues/`, hors du dépôt.

| Essai | Ce qu'il couvre |
|---|---|
| `accueil.cjs "iPhone 14"` | première ouverture, mauvaise clé puis bonne, reprise des données |
| `parler.cjs simple\|cumul\|refus\|absent` | dictée, photo gardée, mélange des deux, envoi des totaux |
| `ia.cjs` | clé Claude, photo et voix lues ensemble, pannes, étiquette |
| `comprendre.cjs [fichier]` | phrases dictées avec leur réponse attendue : `phrases-repas*.txt` |
| `mots.cjs` | 823 aliments, plats et marques dits seuls, avec la réponse gardée dans `mots.txt` |
| `eau.cjs`, `boire.cjs` | l'eau dite dans une phrase, les boutons, l'envoi |
| `habitudes.cjs`, `precis.cjs` | aliment choisi ou changé, puis retrouvé ; « pareil », « comme d'habitude » |
| `produits.cjs` | un fichier « mes aliments » repris et reconnu à la voix |
| `nage.cjs` | séance venue de Strava, natation dite et envoyée |
| `muscu.cjs`, `dire-muscu.cjs` | séries venues d'Intervals, dites ou collées |
| `reseau.cjs` | clé révoquée, pannes, coupure puis retour |
| `maj.cjs` | hors ligne, nouvelle version annoncée puis ouverte, données gardées |
| `ecrans.cjs` | toutes les vues sur quatre tailles, clair et sombre |

Ce qui ne se vérifie que sur un vrai téléphone : la dictée, l'installation et Safari.
