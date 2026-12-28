# Fuel Intervals

Une appli de nutrition et de musculation pour sports d'endurance, reliée à [Intervals.icu](https://intervals.icu).

Tu dis ce que tu as mangé et bu, ou tu le prends en photo. L'appli retient tes aliments et tes quantités. L'appli lit tes séances dans Intervals et répond à une question : est-ce que c'est suffisant, avant, pendant et après l'entraînement ?

## Installer

Ouvre l'adresse de l'appli sur ton téléphone, puis :

- **iPhone** : dans Safari, Partager, puis « Sur l'écran d'accueil ».
- **Android** : dans Chrome, menu, puis « Installer l'application ».

Elle s'ouvre ensuite en plein écran, même sans réseau. Les mises à jour arrivent toutes seules : l'appli prévient quand une nouvelle version est prête.

## Tes données

Repas, photos, réglages et clés restent sur ton téléphone. Il n'y a ni serveur, ni compte, ni mesure d'audience, et rien de personnel dans ce dépôt.

- Avec ta clé Intervals, l'appli lit tes séances, ton plan et ton poids, et range là-bas tes totaux de repas, tes ressentis et tes natations. L'envoi se coupe dans le Profil.
- Avec une clé Claude, facultative et payante à l'usage, la photo ou la phrase à lire part chez Anthropic. Sans elle, rien n'y va.

Un téléphone perdu, ce sont des données perdues : le Profil propose une sauvegarde.

## Ce que valent les chiffres

La page « Méthode » de l'appli donne chaque règle, sa source et sa solidité, et compare les calculs à des athlètes mesurés dans des études publiées. Ce n'est pas un avis médical.

## Licences

- Aliments : table [Ciqual](https://ciqual.anses.fr/) 2025, Anses, licence ouverte Etalab.
- Produits d'effort (`produits.json`) : [Open Food Facts](https://fr.openfoodfacts.org/), licence [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), complétés par les étiquettes des marques. Ce fichier se partage sous la même licence.
- Police Barlow : [licence OFL](polices/OFL.txt).
- `claude-sdk.js` : [SDK d'Anthropic](https://github.com/anthropics/anthropic-sdk-typescript), licence Apache 2.0.

Fuel Intervals n'est lié ni à Intervals.icu, ni à Strava, ni à Anthropic.
