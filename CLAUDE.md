# Fuel Intervals : repères pour la suite

## Ce que fait l'appli
Une appli de nutrition et de musculation pour sports d'endurance, à installer sur le téléphone. On dit ce qu'on a mangé (voix, clavier, photo). Elle lit les séances dans Intervals.icu et répond : est-ce suffisant avant, pendant et après l'entraînement ? Elle renvoie ensuite les totaux et les ressentis à Intervals.

Elle existe en deux versions, avec le même code :
- **téléphone** : ce dépôt, en ligne sur GitHub Pages. Gratuite, sans Claude, sauf avec une clé payante pour lire les photos.
- **Claude** : la page « Ravito », privée. Claude y lit les photos et la voix. Ses données passent au téléphone par un fichier (Profil, « Enregistrer en fichier »).

## Avec quoi elle est codée
HTML, CSS et JavaScript simples : ni framework, ni compilation, ni serveur. Données dans IndexedDB, hors ligne par service worker, voix par le navigateur, appels directs à l'API d'Intervals. Aliments : table Ciqual 2025 et 210 produits d'effort. Un script Python fabrique la page, les essais tournent avec Playwright.

- `.js` à la racine : le code commun. Chaque fichier s'annonce en tête.
- `socle.js`, `intervals.js`, `ia.js`, `tel.js`, `tel.css` : seulement le téléphone.
- `claude/index.html` et `claude/style.css` : la source des deux pages.
- `index.html`, `style.css` et `sw.js` à la racine sont **fabriqués** : ne les modifie pas à la main.

## Comment la lancer
```bash
python3 -m http.server 8000
```
Puis ouvre `http://localhost:8000`. Après chaque changement de code :
```bash
python3 outils/construire.py
```
Sans cette commande, les téléphones ne voient pas la nouvelle version. `--claude DOSSIER` recopie aussi la version Claude. Un envoi sur `main` met en ligne tout seul. Essais :
```bash
cd essais && ./tout.sh
```

## Ce qui marche (28 décembre 2026)
- Vérifié sur un vrai iPhone : installation, dictée, lien avec Intervals, lecture des séances, reprise des données par fichier.
- Vérifié seulement en essai : envoi des totaux et des ressentis à Intervals, envoi d'une natation, photos lues avec une clé Claude, mise à jour, hors ligne.
- Limite connue : les séances venues de Strava arrivent vides dans l'API d'Intervals. L'appli demande alors ce que c'était, ou estime l'heure d'après les habitudes.

## Ce qui reste à faire
1. **Hydratation** (pas commencée dans le code) : noter ce qu'on boit dans la journée, comprendre « j'ai bu 2,5 litres », afficher un repère du jour, l'envoyer à Intervals (`hydrationVolume`, en litres d'après deux projets tiers, à confirmer). La sueur des séances est déjà estimée : `eauHeure` dans `moteur.js`. Base : 2,5 L par jour pour un homme et 2 L pour une femme, eau des aliments comprise (EFSA 2010, 10.2903/j.efsa.2010.1459).
2. **Voix plus précise sans Claude** (`journee.js`, `saisie.js`) : mots mal entendus, aliment inconnu à choisir d'un geste, « pareil que ce midi ».
3. **Aliments habituels** : retenir l'aliment et la quantité de chacun, et importer un fichier « mes aliments » préparé à partir de photos d'étiquettes.
4. Vérifier sur un vrai compte ce qui n'a été vu qu'en essai.

## Règles
- Dépôt public : jamais de donnée personnelle, de clé ni de vraie séance.
- Tout en français, tutoiement, phrases courtes, pas d'emoji.
- Toute valeur venue d'ailleurs passe par `esc()` ou `textContent`.
- Aucun appel réseau hors `intervals.icu` et `api.anthropic.com` : la politique de sécurité de la page le bloque.
- Safari 16.4 au minimum : pas de `light-dark()` dans la page du téléphone (le script le remplace), pas de lookbehind.
- Chaque chiffre affiché a sa source dans `preuves.js`. Ne cite rien que tu n'as pas vérifié.
- Ne change ni l'identifiant du manifeste ni le nom de la base (`fuel-intervals`) : les téléphones perdraient leurs données.
