# Essais de l'appli téléphone

Un vrai navigateur ouvre l'appli servie en local. Intervals, Open Food Facts, les IA et la reconnaissance vocale sont joués ; l'athlète est inventé.

```bash
cd essais && ./tout.sh
```

Chaque essai écrit ce qu'il voit : relis-le. `tout.sh` signale les arrêts, les erreurs de console et les débordements. Les images vont dans `essais/vues/`, hors du dépôt.

| Essai | Ce qu'il couvre |
|---|---|
| `accueil.cjs "iPhone 14"` | première ouverture, mauvaise clé puis bonne, reprise des données |
| `parler.cjs simple\|cumul\|refus\|absent` | dictée, photo gardée, mélange des deux, envoi des totaux |
| `micro.cjs` | le micro ne s'ouvre jamais sans le champ, et s'arrête même si le téléphone ne répond plus |
| `retours.cjs` | la boîte à retours : ce qui y entre, ce qui est masqué, copie et fichier |
| `scan.cjs` | vrais codes-barres, plat et étiquette lus par une IA gratuite, photo puis voix et voix puis photo, quota, hors ligne |
| `ia.cjs` | clé Claude, photo et voix lues ensemble, pannes, étiquette |
| `oeil.cjs` | la photo qui apprend : une assiette vue trop petite, un nom confondu, l'huile qui ne se voit pas, tout oublier |
| `fusion.cjs`, `redit.cjs` | le même repas dit en plusieurs fois : complété, corrigé, jamais doublé |
| `arrive.cjs` | ce qui est arrivé dans Intervals, relu et renvoyé s'il manque |
| `comprendre.cjs [fichier]` | phrases dictées avec leur réponse attendue : `phrases-repas*.txt` |
| `mots.cjs` | 823 aliments, plats et marques dits seuls, avec la réponse gardée dans `mots.txt` |
| `eau.cjs`, `boire.cjs` | l'eau dite dans une phrase, les boutons, l'envoi |
| `habitudes.cjs`, `precis.cjs` | aliment choisi ou changé, puis retrouvé ; « pareil », « comme d'habitude » |
| `usuels.cjs` | le repas habituel noté d'un geste : ce qui fait une habitude, où le bouton paraît, ce qu'il enregistre |
| `boissons.cjs` | ce qui se boit et apporte du sucre ou du sel : 80 phrases (volume et glucides), les fiches scannées, puis les boissons qui reviennent, notées d'une touche, à la voix, après une séance |
| `pesees.cjs` | le poids au réveil, avant et après une séance : 24 phrases, le calcul de la perte et de ce qu'il faut boire, la fenêtre, le récit, la courbe, l'envoi |
| `acces.cjs` | entre Claude et Fuel : coller une séance d'une touche ; copier l'identifiant et la clé Intervals sans les afficher |
| `moments.cjs` | manger et boire ensemble, rangés avant, pendant et après ; des minimums, jamais « trop » ; les pas et la faim dans la cible ; peu de mots à l'écran |
| `series.cjs` | séries de natation tapées vite : « 1 SV2 / 1 récup », « S2 », « 3x75/25 », « 1'22/21 », « sur les 100 » |
| `pendant.cjs` | « Tu as bu ou mangé pendant ? » : oui, non, plusieurs boissons et gels à la fois, la pesée avec, une boisson notée juste après, deux séances à la suite |
| `exos.cjs` | la grande liste d'exercices : noms uniques, recherche en tapant, une séance écrite puis relue au kilo près |
| `proposer.cjs` | la séance de muscu proposée : sa taille selon la durée, ce qu'elle prend d'abord, ce qu'elle écarte pour chaque zone à ménager |
| `noter-muscu.cjs` | noter sa muscu : la liste, la séance prévue, la montre qui arrive après, l'envoi dans Intervals et dans Strava, l'accord d'écrire |
| `mot.cjs` | un mot déposé par Claude dans le calendrier : annoncé, compris, enregistré, annulé, ignoré, puis effacé lui seul ; « pas de muscu aujourd'hui » |
| `strava-lien.cjs` | relier Strava : la demande d'accord et son retour (dans l'appli, ou à côté), les natations et leurs séries, les pannes, l'oubli après 7 jours, et rien qui parte ailleurs |
| `nageneuve.cjs` | une natation racontée de zéro : 12 phrases, la carte, l'envoi tout seul à Intervals, une seule fois, et pas de double avec Strava |
| `produits.cjs` | un fichier « mes aliments » repris et reconnu à la voix |
| `morceaux.cjs` | échauffement et séance enregistrés à part : la question, la voix, les sensations, ce que reçoit Intervals |
| `seances.cjs` | 120 phrases sur les séances (morceaux, effort, sensations), avec leur réponse : `phrases-seances.txt` |
| `nage.cjs`, `recup.cjs` | séance venue de Strava, natation dite et envoyée ; les récupérations comptées dans la durée |
| `muscu.cjs`, `dire-muscu.cjs` | séries venues d'Intervals, dites ou collées |
| `reseau.cjs` | clé révoquée, pannes, coupure puis retour |
| `maj.cjs` | hors ligne, nouvelle version annoncée puis ouverte, données gardées ; deux versions sorties coup sur coup |
| `ecrans.cjs` | toutes les vues sur quatre tailles, clair et sombre |

Ce qui ne se vérifie que sur un vrai téléphone : la dictée, l'installation et Safari. Avec une vraie clé : la qualité de ce qu'une IA reconnaît.
