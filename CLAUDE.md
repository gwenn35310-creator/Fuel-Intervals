# Fuel Intervals : repères pour la suite

Appli installable, sans serveur ni étape de compilation. Chaque envoi sur `main` la met en ligne sur GitHub Pages (`.github/workflows/mise-en-ligne.yml`), si la version a bien été fabriquée. Le dépôt est public : n'y mets jamais de donnée personnelle, de clé ni de vraie séance.

## Où est quoi
- Fichiers `.js` à la racine : le code commun au téléphone et à la version qui tourne dans Claude. Chacun s'annonce en tête.
- `socle.js`, `intervals.js`, `ia.js`, `tel.js`, `tel.css` : seulement le téléphone (stockage, dictée, API Intervals, lecture des photos, accueil).
- `claude/index.html` et `claude/style.css` : la page de la version Claude, source des deux pages.
- `index.html`, `style.css` et `sw.js` à la racine sont **fabriqués**. Ne les modifie pas à la main.

## Après chaque changement
```bash
python3 outils/construire.py
```
Sans cette commande, les téléphones ne voient pas la nouvelle version : c'est elle qui change le numéro et la liste des fichiers gardés hors ligne. `--claude DOSSIER` recopie aussi la version Claude.

Les essais sont dans `essais/` (Playwright, faux Intervals, athlète inventé). Voir `essais/README.md`.

## Règles
- Tout en français, tutoiement, phrases courtes, pas d'emoji.
- Toute valeur venue d'ailleurs passe par `esc()` ou `textContent`.
- Aucun appel réseau hors `intervals.icu` et `api.anthropic.com` : la politique de sécurité de la page le bloque.
- Safari 16.4 au minimum : pas de `light-dark()` dans la page du téléphone (le script le remplace), pas de lookbehind.
- Chaque chiffre affiché a sa source dans `preuves.js`. Ne cite rien que tu n'as pas vérifié.
- Ne change pas l'identifiant du manifeste ni le nom de la base (`fuel-intervals`) : les téléphones perdraient leurs données.
