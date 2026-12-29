# Fuel Intervals

Une appli de nutrition et de musculation pour sports d'endurance, reliée à [Intervals.icu](https://intervals.icu).

Tu dis ce que tu as mangé et bu, tu photographies ton plat, ou le code-barres d'un produit. L'appli mêle ce que tu dis et ce qu'elle voit, et retient tes aliments et tes quantités. Si tu corriges ce que la photo a vu, elle s'en souvient pour la fois d'après. Elle lit tes séances dans Intervals et répond à une question : est-ce que c'est suffisant, avant, pendant et après l'entraînement ?

## Installer

Ouvre l'adresse de l'appli sur ton téléphone, puis :

- **iPhone** : dans Safari, Partager, puis « Sur l'écran d'accueil ».
- **Android** : dans Chrome, menu, puis « Installer l'application ».

Elle s'ouvre ensuite en plein écran, même sans réseau. Les mises à jour arrivent toutes seules : l'appli prévient quand une nouvelle version est prête.

## Tes données

Repas, photos, réglages et clés restent sur ton téléphone. Il n'y a ni serveur, ni compte, ni mesure d'audience, et rien de personnel dans ce dépôt.

- Avec ta clé Intervals, l'appli lit tes séances, ton plan et ton poids, et range là-bas tes totaux de repas, ton effort ressenti, tes sensations et tes natations. Si tu as enregistré ton échauffement à part et que tu le lui dis, elle le marque et le nomme aussi. L'envoi se coupe dans le Profil.
- Un code-barres se lit sur le téléphone. Seul son numéro part, chez Open Food Facts.
- Pour lire un plat ou une étiquette, tu relies une IA avec ta clé : [Groq](https://console.groq.com/keys), gratuite, 100 photos par jour ; [OpenRouter](https://openrouter.ai/keys), gratuite, 50 par jour ; ou Claude, payante à l'usage. La photo et ce que tu en dis partent chez elle. Sans clé, rien n'y va.
- La boîte à retours note ce que l'appli n'a pas compris et ses bugs. Elle reste sur le téléphone : tu choisis de la copier, et à qui tu la donnes.

Un téléphone perdu, ce sont des données perdues : le Profil propose une sauvegarde.

## Ce que valent les chiffres

La page « Méthode » de l'appli donne chaque règle, sa source et sa solidité, et compare les calculs à des athlètes mesurés dans des études publiées. Ce n'est pas un avis médical.

## Licences

- Aliments : table [Ciqual](https://ciqual.anses.fr/) 2025, Anses, licence ouverte Etalab.
- Produits d'effort (`produits.json`) : [Open Food Facts](https://fr.openfoodfacts.org/), licence [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), complétés par les étiquettes des marques. Ce fichier se partage sous la même licence.
- Produits scannés : fiches lues dans [Open Food Facts](https://fr.openfoodfacts.org/), même licence.
- Lecture des codes-barres (`tiers/`) : [zxing-wasm](https://github.com/Sec-ant/zxing-wasm), [licence MIT](tiers/LICENCE-zxing-wasm.txt), et [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp), [licence Apache 2.0](tiers/LICENCE-zxing-cpp.txt).
- Police Barlow : [licence OFL](polices/OFL.txt).
- `claude-sdk.js` : [SDK d'Anthropic](https://github.com/anthropics/anthropic-sdk-typescript), licence Apache 2.0.

Fuel Intervals n'est lié ni à Intervals.icu, ni à Strava, ni à Open Food Facts, ni à Groq, ni à OpenRouter, ni à Anthropic.
