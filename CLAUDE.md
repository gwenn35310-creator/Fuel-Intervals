# Fuel Intervals : repères pour la suite

## Ce que fait l'appli
Une appli de nutrition et de musculation pour sports d'endurance, à installer sur le téléphone. On dit ce qu'on a mangé et bu (voix, clavier, photo). Elle lit les séances dans Intervals.icu et répond : est-ce suffisant avant, pendant et après l'entraînement ? Elle renvoie ensuite les totaux et les ressentis à Intervals.

Elle existe en deux versions, avec le même code :
- **téléphone** : ce dépôt, en ligne sur GitHub Pages. Gratuite, sans Claude. Codes-barres lus sans clé ; plats et étiquettes lus par une IA que l'athlète relie : Groq (gratuite), OpenRouter (gratuite) ou Claude (payante).
- **Claude** : la page « Ravito », privée. Claude y lit les photos et la voix. Ses données passent au téléphone par un fichier (Profil, « Enregistrer en fichier »).

## Avec quoi elle est codée
HTML, CSS et JavaScript simples : ni framework, ni compilation, ni serveur. Données dans IndexedDB, hors ligne par service worker, voix par le navigateur, appels directs à l'API d'Intervals. Aliments : table Ciqual 2025, 210 produits d'effort, et les produits scannés. Lecteur de codes-barres : `tiers/` (zxing-wasm, copié tel quel). Un script Python fabrique la page, les essais tournent avec Playwright.

- `.js` à la racine : le code commun. Chaque fichier s'annonce en tête.
- Comprendre une phrase, dans l'ordre : `boissons.js` (les eaux mal dictées et les mélanges dans une bouteille, remis en millilitres), `entendre.js` (ce que la dictée déforme), `journee.js` (qui va dans quel repas), `saisie.js` (l'aliment et la quantité), `habitudes.js` (ce que l'athlète mange d'habitude, et `courants` : ses repas refaits, notés d'un geste).
- `jour.js` : l'écran Jour. Quatre chiffres en haut, puis les séances : celles qui s'enchaînent (moins de 30 minutes) forment une suite, avec un seul avant, pendant, après (`J.moments`, dans `calcul.js`). Chaque case montre ce qui a été mangé et bu. Le reste est derrière « Détails » : ce qui est déplié est gardé dans `voir`, dans `app.js`. Une seule question à la fois par suite.
- La fiche « Ajouter » (`noter.js`) : manger et boire ensemble, un seul champ pour écrire et chercher. Que des boissons, sans repas choisi : elles restent à part (`boisson`). `placer` trouve l'heure et le repas quand on part d'une case ; `ou` dit « avant ta natation de 15 h 48 ».
- La fiche « Pendant » (`pendant.js`) : une séance finie demande d'abord « Tu as bu ou mangé pendant ? ». Non : `seances/<id>.rienPris`, et la case dit « Rien pris ». Oui : trois rangées qui défilent (boire, gels, à manger), une touche par prise, les produits de l'athlète d'abord (`rayons`), et sa pesée avant et après au même endroit, car ce qui a été bu plus la perte donnent la sueur. Une seule prise par séance : ce qui s'ajoute la rejoint. Une boisson notée juste après la séance peut la rejoindre (« C'était pendant »). Ensuite viennent l'effort, puis les sensations.
- Une séance prévue à une heure passée d'une heure, et que la montre n'a pas envoyée, devient « à confirmer » : oui, plus tard, non.
- L'eau d'une touche porte son heure (`boireEau`, dans `app.js`) : c'est un repas de type `boisson`, ou `pendant` si une séance prévue est en cours. Deux prises en un quart d'heure n'en font qu'une. Le total écrit ou dicté pour la journée reste dans `jours/<date>.eau`.
- `boissons.js`, aussi : les boissons qui reviennent (`habituelles`), proposées dans « Boire ». Une boisson prise seule est un repas de type `boisson` : elle compte dans l'eau, les glucides, la récupération et les totaux envoyés, mais ne remplace aucun repas. Un bidon d'effort rejoint la séance en cours ou finie depuis peu.
- `pesees.js` et `pesees-app.js` : le poids au réveil (`jours/<date>.poids`, envoyé à Intervals), avant et après une séance (`seances/<id>.pesee`, `chaleur`). À boire après : la perte plus un tiers, plus la moitié si une séance suit dans les 6 h ; ce chiffre remplace la sueur estimée dans « Boire ». Sans poids d'avant, le réveil sert de repère, et c'est dit. Les cinq dernières mesures corrigent la sueur prévue, à la chaleur d'un côté, le reste de l'autre (`ratio`), et la piscine à part. Dite avec une pesée au retour, l'eau est celle de la séance, pas de la journée. Dans « Ton poids », une séance finie depuis peu passe avant le réveil : un poids de séance y avait été noté comme poids du réveil.
- `nage.js` : lire des séries, même tapées vite (`repartir` : « 6 x 200 : 1 SV2 / 1 récup / 1 all in » ; « S2 », « 3x75/25 », « 1'22/21 », « sur les 100 » : `essais/series.cjs`), et `raconter` : une natation dite de zéro (heure, durée, mètres, séries). Enregistrée avec `partir`, elle s'envoie seule à Intervals après 10 secondes, le temps d'annuler. Pas si Strava l'y a déjà mise. Quand elle en revient, elle remplace celle écrite ici, qui lui laisse ses notes.
- `roles.js` : une séance enregistrée en plusieurs morceaux (échauffement, séance, retour au calme), et les sensations de 1 à 5. La question ne se pose que pour deux sorties du même sport à la suite : moins de deux heures d'écart, aucun autre sport entre les deux, et pas une séance prévue pour chacune. Le morceau principal prend la séance prévue ; Intervals reçoit `icu_rpe`, `feel` (1 la meilleure), `sub_type` (`WARMUP`, `COOLDOWN`), un nom, et `paired_event_id`.
- `fusion.js` : le même repas dit en plusieurs fois, ou dit et photographié. Le dit l'emporte, la photo donne les quantités qui manquent, rien n'est doublé.
- `oeil.js` : ce que la photo apprend de l'athlète. Chaque ligne venue d'une photo garde `oeil` (le mot de l'IA, ses grammes, l'aliment trouvé) à côté de ce qui est enregistré ; tout se recalcule en relisant les repas. Quantités : une correction par aliment, puis par sorte, puis en tout, et la portion habituelle si elle est régulière. Noms : proposé après une correction, remplacé après deux. Un seul vrai poids règle le reste de l'assiette. Si tu changes la consigne de `ia.js`, augmente son `VERSION` : les quantités apprises sur l'ancienne ne valent plus, et l'appli relit d'elle-même les trois dernières photos corrigées.
- `retours.js` : la boîte à retours (Profil, ou « Quelque chose cloche ? » dans le récit). L'appli y note les phrases pas comprises, les corrections, ce que l'IA a vu, les refus d'Intervals, les bugs et les derniers gestes. L'athlète copie, puis colle ici. Pour noter autre chose : `SRC.retour(genre, valeurs)`, et une ligne dans `decrire`.
- `scan.js` : le code-barres d'une photo, puis la fiche Open Food Facts. `ia.js` : la photo lue par l'IA reliée ; la consigne est courte, les aliments sont retrouvés sur place.
- `socle.js`, `retours.js`, `intervals.js`, `ia.js`, `scan.js`, `tel.js`, `tel.css` : seulement le téléphone.
- `claude/index.html` et `claude/style.css` : la source des deux pages.
- `index.html`, `style.css` et `sw.js` à la racine sont **fabriqués** : ne les modifie pas à la main.

## Les cibles
Énergie = (repos + à côté du sport + séances × 1,06) ÷ 0,9. À côté du sport : 28 % du repos, plus 0,35 kcal par kilo pour 1 000 pas (ceux de la montre, séances retirées ; sinon 8 000). L'habitude est la médiane des quatre dernières semaines, anciennes séances retirées aussi. Les pas du jour ne comptent que s'ils la dépassent déjà. Corrigé le 30 décembre : l'ancien calcul était trop bas pour un gros volume d'entraînement, loin des 68 kcal par kilo et par jour mesurées en moyenne chez les athlètes d'endurance (Heydenreich 2017). Sur le Tour d'Espagne, l'écart avec l'eau marquée passe de −9 à −3 %. Réglage « J'ai souvent faim » : + 10 % (`faim`). Des séances enchaînées comptent comme une seule longue pour ce qu'il faut prendre pendant.

Une cible est un minimum : l'appli ne dit jamais « trop », n'affiche pas « 45 / 0 g », et ne range pas un repas en « Haut » ou « Bas ». Ça se lisait comme un reproche. Pour l'eau, le seul avertissement vise trop d'un coup (plus de 2,7 l en trois heures, sueur en plus : Noakes 2001), pas un gros total.

## Quand l'athlète dit « lis ma séance »
Il tape ses natations dans Strava, et Strava interdit à Intervals de les transmettre : Fuel ne les voit pas. Claude, lui, peut les lire et les ranger dans Intervals. Fuel les y trouve ensuite tout seul.
1. Lis-la avec le connecteur Strava (`search_activities`, `sport_types: ["Swim"]`, ou `list_activities`). Sans précision, prends la dernière séance tapée à la main. S'il te la dicte, pas besoin de Strava.
2. Garde ses séries telles quelles : Fuel lit ses abréviations. S'il reste une ligne ambiguë, réécris-la : SV2, au seuil ; allure 400, VO2 ; all in, à fond. N'invente ni ressenti ni sensation.
3. Écris la fiche hors du dépôt, puis `node outils/seance.cjs fiche.json`. Il montre ce qu'il a compris, et refuse si les mètres ne tombent pas juste.
4. `--envoyer` l'envoie, sans doubler celle qui y est déjà, puis relit ce qu'Intervals a gardé. Dis-le-lui en une phrase. Ne publie rien ailleurs.
5. Si Intervals refuse la clé : un texte à coller dans Fuel, seul dans un bloc de code. « J'ai nagé à 7h15 pendant 60 minutes, 3000 m : 200 libre, 5 x 100 seuil en 1'20, 100 récup… ». Dans Fuel : « Ajouter à manger ou à boire », « Toute la journée », **Coller**, puis « Tout enregistrer ». Fuel l'envoie lui-même à Intervals, sauf si Strava l'y a déjà mise.

La clé est un secret réseau de l'environnement « Fuel Intervals » pour `intervals.icu` : identifiant `API_KEY`, mot de passe la clé. `node outils/seance.cjs --essai` dit si elle marche. Sinon, passe par le formulaire sécurisé (`request_credential`), jamais par la conversation. Dans Fuel, Profil, « Relier Claude » copie les deux valeurs exactes à y coller. Elle est acceptée depuis le 30 décembre, une fois les deux valeurs copiées depuis Fuel. Si l'athlète refait sa clé, il faut la remettre à deux endroits : dans Fuel et dans ce formulaire. Avec elle, lis librement ; n'écris dans son compte que la séance qu'il te demande. L'envoi par `seance.cjs` n'a encore été vérifié que contre un faux Intervals.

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

## Ce qui marche (30 décembre 2026)
- Vérifié sur un vrai iPhone, avant le 29 décembre : installation, dictée, lien avec Intervals, lecture des séances, reprise des données par fichier. Le 29 décembre : clé Groq reliée, en passant par Safari. La connexion à Groq plante dans la fenêtre que l'appli ouvre.
- Confirmé par l'athlète sur son vrai compte Intervals, le 29 décembre : une séance coupée en deux y est bien rangée. Il l'a dit en gros ; les sensations et l'association au plan n'ont pas été regardées une par une.
- Vérifié le 30 décembre dans son vrai compte Intervals, en le lisant : les totaux de repas (calories, glucides, protéines, lipides), l'eau en litres, les ressentis, les sensations, le rôle d'échauffement, l'association au plan, les natations envoyées par Fuel avec leurs séries, et un poids du réveil.
- Vérifié seulement en essai : la relecture de ce qui est arrivé (Profil, « Vérifier ce qui est arrivé ») ; codes-barres, plats et étiquettes lus par une IA (réponses jouées) ; hors ligne ; mise à jour. Sur l'iPhone, « L'ouvrir » a paru sans effet le 29 décembre : rejoué ici, il ouvrait une version intermédiaire quand deux étaient sorties coup sur coup. Il ouvre maintenant la plus récente et le dit. La version suivante est bien arrivée sur le téléphone, sans qu'on sache si c'est par ce bouton.
- Photo d'un plat, mesurée le 29 décembre avec la vraie IA gratuite (Groq) sur 10 plats pesés de Nutrition5k : elle reconnaît bien les aliments, mais se trompe de 34 % sur le poids de l'assiette. Elle les voit toutes de la même taille : les petites gonflées de 24 %, les grosses réduites de 22 %. Changer la consigne n'y fait rien : volume d'abord, 32 % ; place et épaisseur de chaque aliment, 43 % ; et ce modèle ne réfléchit pas quand il y a une image. Un seul vrai poids donné par l'athlète ramène l'erreur de 40 à 19 % (7 plats, lus trois fois). D'où `oeil.js`, qui le demande et s'en souvient. Confirmé par l'athlète le même jour, sur son téléphone et avec la vraie IA : la photo tombe plus juste. Il l'a dit en gros, sans chiffres.
- La question « pendant » et sa fiche : vérifiées en essai (`essais/pendant.cjs`), puis utilisées par l'athlète le 30 décembre sur son téléphone. Il l'a dit en gros. Dans Intervals, le poids du réveil corrigé est bien arrivé, et l'eau de la séance n'y est comptée qu'une fois. La pesée avant et après reste sur le téléphone : elle se voit dans « Semaine », « Ta sueur, mesurée ».
- Codes-barres : 124 fiches sur 125 produits français donnent un aliment complet ; aucun faux code sur 90 images sans code.
- Manger et boire d'un seul geste, rangés avant, pendant et après (`essais/moments.cjs`). À la voix aussi : « avant la muscu 500 ml d'eau et une banane, pendant 750 ml, après un shaker ». « À 16 h j'ai bu 500 ml » garde son heure.
- Écran Jour, sur une vraie journée de quatre séances : 226 mots au lieu de 697, et une page 2,5 fois plus courte. Pas encore vu par l'athlète.
- Boire : repère du jour, boutons (250, 500, 750 ml et 1 L), total écrit ou dicté, moyenne de la semaine. À la voix, « j'ai bu un bidon de 750 » est de l'eau ; pendant une séance, ou avec du sucre, un bidon reste une boisson d'effort. Autres boissons (Saint-Yorre et jus de raisin, coca, bidon à 60 g) : sur trois lots neufs, 72 phrases sur 94 justes à la première lecture ; 80 sont gardées dans `essais/boissons.cjs`, toutes justes. Un soda scanné compte aussi comme boisson. « Ceinture » est ce que la dictée entend pour Saint-Yorre. Sodium des eaux : colonne sodium de Ciqual, pas sa colonne sel, qui ne compte que le chlorure de sodium.
- Voix sans Claude : `essais/comprendre.cjs` note des phrases dictées avec leur réponse attendue. Dernière mesure, sur 40 phrases bavardes jamais vues (série 9) : 31 entièrement justes à la première lecture, contre 6 avec le code du 28 décembre. Les phrases ratées sont ensuite corrigées et restent dans le banc : pour une nouvelle mesure honnête, écris-en de nouvelles. `essais/mots.cjs` garde aussi 823 aliments et plats dits seuls. Pour les séances (morceaux, effort, sensations), `essais/seances.cjs` : 15 phrases neuves sur 20 justes à la première lecture, à la cinquième série.
- Mémoire : un aliment corrigé, ou choisi quand il n'est pas trouvé, revient avec les mêmes mots. Sans quantité, l'appli propose la médiane de l'athlète. Un repas noté deux fois, à un aliment près, se renote d'un geste (« Comme d'habitude ») ; sinon le dernier de la semaine (« Comme hier », « Comme lundi »).
- Poids : 30 phrases neuves sur 47 comprises à la première lecture, toutes ensuite. Natation racontée de zéro : 13 sur 16, toutes ensuite.
- Limite connue : les séances venues de Strava arrivent vides dans l'API d'Intervals, car Strava interdit de les transmettre. Ça touche surtout les natations tapées à la main dans Strava ; celles d'une montre reliée à Intervals arrivent entières. L'appli demande alors ce que c'était, ou estime l'heure d'après les habitudes.

## Ce qui reste à faire
1. Pour chiffrer les progrès de la photo sur ses vraies assiettes, la boîte à retours donne ce qui a été vu et ce qui a été enregistré (« Enregistré : pâtes 250 → 480 »). Pour mesurer un autre modèle : Nutrition5k, plats photographiés de dessus et pesés, sur `storage.googleapis.com/nutrition5k_dataset`. Ses poids sont sûrs, ses noms d'aliments moins.
   Les IA gratuites changent leurs modèles et leurs limites : `LIBRES`, dans `ia.js`, date du 29 décembre 2026.
2. Phrases que l'appli comprend mal chez son athlète (la boîte à retours qu'on te colle les contient) : les réécrire sans rien de personnel dans `essais/phrases-repas.txt`, puis corriger la règle, pas la phrase.
3. « Mes aliments » : le code-barres fait le plus gros. Pour une liste d'étiquettes, recopier les valeurs dans une liste, puis `node outils/mes-aliments.cjs liste.json mes-aliments.txt`. Le fichier s'ouvre dans le Profil, « Reprendre des données ». Il ne va pas dans le dépôt.

## Règles
- Dépôt public : jamais de donnée personnelle, de clé ni de vraie séance.
- Tout en français, tutoiement, phrases courtes, pas d'emoji. Le moins de mots possible à l'écran : une explication va derrière « Détails ».
- Toute valeur venue d'ailleurs passe par `esc()` ou `textContent`.
- Aucun appel réseau hors `intervals.icu`, `world.openfoodfacts.org`, `api.groq.com`, `openrouter.ai` et `api.anthropic.com` : la politique de sécurité de la page le bloque (`CSP`, dans `outils/construire.py`).
- Safari 16.4 au minimum : pas de `light-dark()` dans la page du téléphone (le script le remplace), pas de lookbehind.
- Chaque chiffre affiché a sa source dans `preuves.js`. Ne cite rien que tu n'as pas vérifié.
- Ne change ni l'identifiant du manifeste ni le nom de la base (`fuel-intervals`) : les téléphones perdraient leurs données.
