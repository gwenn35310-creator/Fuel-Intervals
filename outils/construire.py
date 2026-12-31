#!/usr/bin/env python3
"""Fabrique la page du téléphone à partir de celle de la version Claude, puis numérote la version.

    python3 outils/construire.py [--claude DOSSIER]

claude/index.html et claude/style.css sont la source commune. Ce script en tire index.html, style.css et sw.js à la racine,
avec ce qui change au téléphone : textes, polices locales, sécurité, boutons Parler et Photo, fenêtres en plus.
--claude DOSSIER recopie aussi les fichiers de la version Claude dans ce dossier.
"""
import hashlib, json, pathlib, re, shutil, sys

R = pathlib.Path(__file__).resolve().parent.parent
COMMUNS = 'moteur boissons pesees nage coros assiettes calcul preuves graphes donnees vues jour exos exos-base strava muscu-dite muscu muscu-vues muscu-app entendre saisie roles habitudes oeil fusion journee noter nage-app pesees-app pendant transfert recit app'.split()
TELEPHONE = 'socle retours intervals strava-tel ia scan tel'.split()
DONNEES = ['courants.json', 'produits.json', 'aliments.json']


def remplacer(t, liste, ou):
    for a, b, *n in liste:
        n = n[0] if n else 1
        if t.count(a) != n:
            sys.exit(f'{ou} : trouvé {t.count(a)} fois au lieu de {n} : {a[:120]!r}')
        t = t.replace(a, b)
    return t


def picto(d):
    return '<svg class="picto" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' + d + '</svg>'


MICRO = picto('<path d="M12 3.2a2.9 2.9 0 0 0-2.9 2.9v5.2a2.9 2.9 0 0 0 5.8 0V6.1A2.9 2.9 0 0 0 12 3.2zM6.3 11.2a5.7 5.7 0 0 0 11.4 0M12 16.9v3.6M9 20.5h6"/>')
CAMERA = picto('<path d="M3.5 8.2h3.6l1.7-2.7h6.4l1.7 2.7h3.6v10.9h-17z"/><circle cx="12" cy="13.3" r="3.5"/>')
CROIX = picto('<path d="M6 6l12 12M18 6L6 18"/>')
CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' https://intervals.icu https://www.strava.com https://world.openfoodfacts.org https://api.groq.com https://openrouter.ai https://api.anthropic.com; manifest-src 'self'; worker-src 'self'; form-action 'none'; base-uri 'none'"
CHAMP = 'autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"'

TETE = f'''<meta charset="utf-8">
<meta name="version" content="__VERSION__">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<title>Fuel Intervals</title>
<meta name="description" content="Tes repas et ta muscu, reliés à Intervals.icu. Parle ou prends en photo : l'appli dit si tu manges assez avant, pendant et après l'entraînement.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<meta name="theme-color" content="#8A1745" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#4A0F29" media="(prefers-color-scheme: dark)">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Fuel">
<meta name="format-detection" content="telephone=no">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icones/icone.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icones/apple-180.png">
<link rel="stylesheet" href="polices/polices.css">
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="tel.css">'''

BAS = f'''<div class="voixphoto-bas"><button type="button" data-a="t-parler" aria-label="Parler : dire ce que j'ai mangé">{MICRO}</button><label for="t-camera" aria-label="Prendre mon repas en photo">{CAMERA}</label></div>'''

FENETRES = f'''<input type="file" id="t-camera" accept="image/*" capture="environment" hidden>

<!-- ───────── Relier Intervals ───────── -->
<dialog id="d-acces" aria-labelledby="tl-titre">
  <div class="d-tete"><h2 id="tl-titre">Relier Claude</h2><button type="button" data-a="fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps">
    <p>Claude pourra ranger dans Intervals une séance écrite dans Strava. Dans son formulaire sécurisé, colle ces deux valeurs :</p>
    <ol class="etapes-i"><li><b class="num">1</b><span>Dans la première case, l'identifiant.<br><button class="btn" type="button" data-a="t-acces-id">Copier l'identifiant</button></span></li><li><b class="num">2</b><span>Dans la deuxième, ta clé.<br><button class="btn" type="button" data-a="t-acces-cle">Copier ma clé</button></span></li></ol>
    <p class="info" id="tl-info" role="status"></p>
  </div>
</dialog>

<dialog id="d-cle" aria-labelledby="tc-titre">
  <div class="d-tete"><h2 id="tc-titre">Relier Intervals</h2><button type="button" data-a="fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps">
    <ol class="etapes-i"><li><b class="num">1</b><span>Ouvre les <a href="https://intervals.icu/settings" target="_blank" rel="noopener">réglages d'Intervals</a>.</span></li><li><b class="num">2</b><span>Descends jusqu'à <b>Paramètres développeur</b>, et copie ta <b>clé API</b>.</span></li><li><b class="num">3</b><span>Reviens ici et colle-la.</span></li></ol>
    <div class="champ"><label for="tc-cle">Ta clé</label><input id="tc-cle" {CHAMP}></div>
    <p class="info" id="tc-info" role="status"></p>
  </div>
  <div class="d-pied"><button class="btn fin" type="button" id="tc-delier" data-a="t-cle-delier" style="justify-self:start" hidden>Délier</button><button class="btn" type="button" id="tc-ok" data-a="t-cle-ok" style="grid-column:2">Coller</button></div>
</dialog>

<!-- ───────── Relier Strava ───────── -->
<dialog id="d-strava" aria-labelledby="ts-titre">
  <div class="d-tete"><h2 id="ts-titre">Relier Strava</h2><button type="button" data-a="fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps">
    <p class="si-ecrire">Fuel n'écrira que le nom et le détail de tes séances de muscu. Touche <b>Autoriser</b>, et laisse toutes les cases cochées chez Strava.</p>
    <div class="sauf-ecrire"><p>À faire une seule fois, avec un abonnement Strava. Tes natations restent sur ton téléphone, 7 jours au plus, et ne vont nulle part.</p>
    <ol class="etapes-i"><li><b class="num">1</b><span>Ouvre la <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener">page des clés de Strava</a> et crée une application. Nom : <b>Fuel perso</b>. Pour le site et le domaine, colle ces deux adresses.</span></li></ol>
    <div class="rang"><button class="btn creux" type="button" data-a="t-strava-site">Copier le site</button><button class="btn creux" type="button" data-a="t-strava-domaine">Copier le domaine</button><button class="btn fin" type="button" id="ts-safari" data-a="t-strava-page" hidden>Ça plante ? Copier la page pour Safari</button></div>
    <ol class="etapes-i"><li><b class="num">2</b><span>Strava te donne un <b>ID client</b> et un <b>secret client</b>. Mets-les ici.</span></li></ol>
    <div class="champ"><label for="ts-id">ID client</label><input id="ts-id" inputmode="numeric" {CHAMP}></div>
    <div class="champ"><label for="ts-secret">Secret client</label><input id="ts-secret" {CHAMP}></div>
    <div class="rang"><button class="btn creux" type="button" data-a="t-strava-coller">Coller le secret</button></div>
    <ol class="etapes-i"><li><b class="num">3</b><span>Touche <b>Autoriser</b>, et laisse les cases cochées chez Strava.</span></li></ol></div>
    <p class="info" id="ts-info" role="status"></p>
    <details id="ts-retour"><summary>Ça n'est pas revenu dans Fuel ?</summary><p style="margin-top:12px">Passe par Safari : colle-y cette adresse, et accepte. La page te donne un code à mettre ici.</p><div class="rang" style="margin-top:10px"><button class="btn creux" type="button" data-a="t-strava-adresse">Copier l'adresse</button></div><div class="champ" style="margin-top:12px"><label for="ts-code">Le code affiché sur l'autre page</label><input id="ts-code" {CHAMP}></div><div class="rang" style="margin-top:10px"><button class="btn creux" type="button" data-a="t-strava-code">Utiliser ce code</button></div></details>
  </div>
  <div class="d-pied"><span></span><button class="btn" type="button" data-a="t-strava-ok" style="grid-column:2">Autoriser</button></div>
</dialog>
<dialog id="d-strava-code" aria-labelledby="tk-titre">
  <div class="d-tete"><h2 id="tk-titre">Strava est d'accord</h2><button type="button" data-a="fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps">
    <p>Il reste à le dire à Fuel, sur ton écran d'accueil. Copie ce code. Dans Fuel : <b>Profil</b>, <b>Relier Strava</b>, « Ça n'est pas revenu dans Fuel ? », et colle-le.</p>
    <div class="champ"><label for="tk-code">Code</label><input id="tk-code" readonly></div>
    <p class="info" id="tk-info" role="status"></p>
  </div>
  <div class="d-pied"><span></span><button class="btn" type="button" data-a="t-strava-copier" style="grid-column:2">Copier le code</button></div>
</dialog>

<!-- ───────── Photos lues par une IA ───────── -->
<dialog id="d-ia" aria-labelledby="ti-titre">
  <div class="d-tete"><h2 id="ti-titre">Lire tes photos</h2><button type="button" data-a="t-ia-fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps">
    <p>Une IA regarde ton plat, reconnaît les aliments et estime les quantités. Celle de <b>Groq</b> est gratuite, sans carte bancaire : 100 photos par jour.</p>
    <ol class="etapes-i"><li><b class="num">1</b><span>Ouvre <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com</a> et connecte-toi avec Google ou GitHub.</span></li><li><b class="num">2</b><span>Touche <b>Create API Key</b>, écris un nom, puis touche <b>Submit</b>. Copie la clé tout de suite : elle commence par <b>gsk_</b>.</span></li><li><b class="num">3</b><span>Reviens ici et colle-la.</span></li></ol>
    <p class="repere" id="ti-safari" hidden><b>Sur iPhone :</b> avant de te connecter, touche la boussole en bas à droite. La page s'ouvre dans Safari, et la connexion y passe.</p>
    <p class="info">Si la page se perd après la connexion, touche à nouveau le lien. C'est Groq avec un q : Grok, l'IA de X, c'est autre chose.</p>
    <p class="info">La photo et ta phrase partent chez Groq pour être lues. Groq dit ne pas les garder, sauf pour dépanner son service ou vérifier un abus.</p>
    <details><summary>Une autre IA</summary><p>Une clé <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">OpenRouter</a> marche aussi : gratuite, 50 photos par jour, mais certains de ses modèles peuvent apprendre de ce que tu envoies.</p><p>Une clé <a href="https://platform.claude.com/" target="_blank" rel="noopener">Claude</a> est payante à la lecture, et ton abonnement Claude ne la couvre pas.</p>
    <fieldset class="choix-modele"><legend>Avec une clé Claude, quel modèle ?</legend>
      <label class="coche petite"><input type="radio" name="ti-modele" value="claude-opus-5-6" checked> <span><b>Opus</b>, le plus fiable. Compte 2 à 5 centimes par photo.</span></label>
      <label class="coche petite"><input type="radio" name="ti-modele" value="claude-haiku-5-5"> <span><b>Haiku</b>, bien moins cher : moins d'un demi-centime par photo. À vérifier davantage.</span></label></fieldset></details>
    <div class="champ"><label for="ti-cle">Ta clé</label><input id="ti-cle" {CHAMP} placeholder="gsk_…"></div>
    <p class="info" id="ti-info" role="status"></p>
  </div>
  <div class="d-pied"><span></span><button class="btn" type="button" id="ti-ok" data-a="t-ia-ok">Coller</button></div>
</dialog>

<!-- ───────── Reprendre des données ───────── -->
<dialog id="d-donnees" aria-labelledby="td-titre">
  <div class="d-tete"><h2 id="td-titre">Reprendre des données</h2><button type="button" data-a="fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps">
    <p>Ouvre le fichier enregistré depuis Ravito ou depuis cette appli, ou colle le texte copié. Ce que tu as déjà noté ici reste.</p>
    <label class="btn jaune grand" for="td-fichier">Ouvrir un fichier</label><input type="file" id="td-fichier" accept=".txt,.json,text/plain,application/json" hidden>
    <div class="champ"><label for="td-texte">Ou le texte copié</label><textarea id="td-texte" rows="3" {CHAMP}></textarea></div>
    <p class="info" id="td-info" role="status"></p>
  </div>
  <div class="d-pied"><span></span><button class="btn" type="button" id="td-ok" data-a="t-donnees-ok">Coller</button></div>
</dialog>

<!-- ───────── Boîte à retours ───────── -->
<dialog id="d-retours" aria-labelledby="tr-titre">
  <div class="d-tete"><h2 id="tr-titre">Boîte à retours</h2><button type="button" data-a="t-retours-fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps">
    <div class="champ"><label for="tr-note">Quelque chose cloche ?</label><textarea id="tr-note" rows="3" placeholder="Le micro s'ouvre, mais rien ne s'écrit."></textarea></div>
    <div class="voixphoto"><button class="btn jaune" type="button" id="tr-micro" data-a="t-retours-micro" hidden>{MICRO}<span>Parler</span></button></div>
    <p class="info" id="tr-info" role="status"></p>
    <div id="tr-liste"></div>
  </div>
  <div class="d-pied"><button class="btn fin" type="button" id="tr-fichier" data-a="t-retours-fichier" style="justify-self:start">En fichier</button><button class="btn" type="button" id="tr-copier" data-a="t-retours-copier">Tout copier</button></div>
</dialog>

<!-- ───────── Une photo en grand ───────── -->
<dialog id="d-photo" aria-labelledby="tp-titre">
  <div class="d-tete"><h2 id="tp-titre">Photo</h2><button type="button" data-a="t-photo-fermer" aria-label="Fermer">{CROIX}</button></div>
  <div class="d-corps"><img id="tp-image" alt="Ton repas en photo"><div class="champ"><label for="tp-type">C'est mon</label><select id="tp-type"></select></div><button class="btn creux" type="button" id="tp-lire" data-a="t-photo-lire" hidden>Lire la photo</button></div>
  <div class="d-pied"><button class="btn fin" type="button" data-a="t-photo-oter" style="justify-self:start">Supprimer</button><button class="btn" type="button" data-a="t-photo-dire">{MICRO}Dire ce qu'il y a dedans</button></div>
</dialog>

<!-- ───────── Accueil ───────── -->
<dialog id="d-accueil" aria-labelledby="ta-titre" tabindex="-1" autofocus>
  <div class="accueil-t"><img src="icones/icone.svg" alt="" width="64" height="64"><h2 id="ta-titre"></h2></div>
  <div class="d-corps" id="ta-corps"></div>
  <div class="d-pied"><button class="btn fin" type="button" id="ta-suite" data-a="t-suite" style="justify-self:start"></button><div id="ta-bouton"></div></div>
</dialog>

<div class="bulle maj" id="t-maj" role="status" hidden><span>Une nouvelle version est prête</span><button type="button" data-a="t-maj">L'ouvrir</button></div>
'''

INDEX = [
    ('<a class="marque" href="#jour">Ravito</a>', '<a class="marque" href="#jour">Fuel<span> Intervals</span></a>'),
    ('title="Relire Coros"><i></i><span>Coros…</span>', 'title="Relire Intervals"><i></i><span>Intervals…</span>'),
    ("Tes séances et ton plan Intervals.icu arrivent par Coros.", "Tes séances et ton plan arrivent d'Intervals."),
    ('  <button class="btn" type="button" data-a="noter">Noter</button>\n  <a href="#exercices" data-p="m" hidden>', '  ' + BAS + '\n  <a href="#exercices" data-p="m" hidden>'),
    ("Coros remplit ce qu'il connaît. Ce que tu écris ici passe avant, et s'enregistre tout seul.", "Intervals remplit ce qu'il connaît. Ce que tu écris ici passe avant, et s'enregistre tout seul."),
    ('<option value="">Comme dans Coros</option>', '<option value="">Comme dans Intervals</option>'),
    # le bouton « Copier mes données » n'a de sens que dans la version Claude
    (re.compile(r'    <section id="p-emporter">.*?</section>\n', re.S), ''),
    ('<section><h2>Connexions</h2>', '<section id="p-appli"><h2>Ton appli</h2>'),
    (re.compile(r'<div class="rang" style="margin-top:16px"><button class="btn creux" type="button" data-a="actualiser">Relire Coros</button><claude-share hidden>.*?</claude-share>'), '<div class="rang" style="margin-top:16px">'),
    # saisie : parler et prendre en photo passent devant
    ('<div class="rang"><button class="btn" type="button" id="dr-envoyer" data-a="dr-envoyer">Envoyer</button><label class="btn creux" id="dr-photo-l" for="dr-photo" hidden>Photo</label><input type="file" id="dr-photo" multiple hidden><button class="btn creux" type="button" id="dr-micro" data-a="dr-micro" hidden>Dicter</button><button class="btn fin" type="button" id="dr-sauter" data-a="dr-sauter" hidden>Mes séances d\'abord</button></div>',
     '<div class="rang"><button class="btn" type="button" id="dr-envoyer" data-a="dr-envoyer">Envoyer</button><button class="btn fin" type="button" id="dr-sauter" data-a="dr-sauter" hidden>Mes séances d\'abord</button></div>'),
    ('      <div id="dr-memo" hidden></div>', f'      <div class="voixphoto"><button class="btn jaune" type="button" id="dr-micro" data-a="dr-micro" hidden>{MICRO}<span>Parler</span></button><label class="btn creux" id="dr-photo-l" for="dr-photo" hidden>{CAMERA}<span>Photo</span></label><input type="file" id="dr-photo" accept="image/*" multiple hidden></div>\n      <div id="dr-memo" hidden></div>'),
    ('      <div class="vignettes" id="f-photos" hidden></div>', f'      <div class="voixphoto"><button class="btn creux" type="button" id="f-micro" data-a="dicter" hidden>{MICRO}<span>Parler</span></button><label class="btn creux" id="f-photo-l" for="f-photo" hidden>{CAMERA}<span>Photo</span></label><input type="file" id="f-photo" accept="image/*" multiple hidden></div>\n      <div class="vignettes" id="f-photos" hidden></div>'),
    ('<button class="btn" type="button" id="f-lire" data-a="lire">Lire avec Claude</button><label class="btn creux" id="f-photo-l" for="f-photo" hidden>Photo</label><input type="file" id="f-photo" multiple hidden><button class="btn creux" type="button" id="f-micro" data-a="dicter" hidden>Dicter</button>',
     '<button class="btn" type="button" id="f-lire" data-a="lire">Lire avec Claude</button>'),
    ('<button class="btn creux" type="button" id="dn-micro" data-a="dn-micro" hidden>Dicter</button>', f'<button class="btn jaune" type="button" id="dn-micro" data-a="dn-micro" hidden>{MICRO}<span>Parler</span></button>'),
    ('id="dn-fichier" data-a="dn-fichier" hidden>Fichier pour Intervals</button>', 'id="dn-fichier" data-a="dn-fichier" hidden>Envoyer à Intervals</button>'),
    (re.compile(r'<p class="info" id="dn-aide" hidden>.*?</p>'), '<p class="info" id="dn-aide" hidden>Chaque longueur et chaque repos partent dans Intervals. Si la séance y est déjà venue de Strava, la nouvelle devrait prendre sa place : vérifie-le la première fois.</p>'),
    ('<button class="btn creux" type="button" id="dm-micro" data-a="m-micro" hidden>Dicter</button>', f'<button class="btn jaune" type="button" id="dm-micro" data-a="m-micro" hidden>{MICRO}<span>Parler</span></button>'),
    # méthode
    ("La natation vient de Strava quand Coros ne l'a pas. Strava n'en donne pas les calories : elles sont estimées d'après tes séries, ou d'après la distance si tu ne les décris pas.", "Strava interdit à Intervals de transmettre ses séances. L'appli n'en voit que l'heure, et te demande ce que c'était.</li>\n      <li>Une natation sans calories est estimée d'après tes séries, ou d'après la distance si tu ne les décris pas."),
    ("Si un mot lui échappe, Claude lit le message entier.", "Si un mot lui échappe, elle te le dit. Avec une clé Claude, il lit alors le message entier."),
    ("Photo : Claude reconnaît l'aliment ou lit l'étiquette, mais il devine mal les quantités.", "Photo : elle reste sur ton téléphone pendant 90 jours. Un code-barres suffit à trouver le produit, dans Open Food Facts : compare avec l'emballage, des bénévoles remplissent ces fiches. Avec une IA reliée, l'appli reconnaît aussi les aliments d'un plat, mais elle devine mal les quantités."),
    ("Ce que tu écris passe donc avant ce qu'il devine. La photo n'est pas gardée.", "Ce que tu dis passe donc avant ce qu'elle devine."),
    ('<h2>Hexis et Ravito, côté calcul</h2>', '<h2>Hexis et cette appli, côté calcul</h2>'),
    ('<th>Hexis</th><th>Ravito</th>', '<th>Hexis</th><th>Fuel Intervals</th>'),
    ('data-l="Ravito"', 'data-l="Fuel Intervals"', 5),
    ('Séances faites : calories Coros.', 'Séances faites : calories de ta montre.'),
    ('Ravito ajoute les courbes', "L'appli ajoute les courbes"),
    ("Lues dans Strava, ou dans tes notes quand Strava n'a pas les séries.", "Lues dans Intervals quand une appli comme Hevy les y envoie, sinon dans ce que tu dis ou colles."),
    ('    <section><h2>Ce que tu notes</h2>', '''    <section><h2>Où vont tes données</h2><ul class="points">
      <li>Repas, photos, réglages et clés restent sur ton téléphone. L'appli n'a ni serveur, ni compte, ni mesure d'audience.</li>
      <li>Avec ta clé, elle parle directement à Intervals.icu : elle y lit tes séances, ton plan et ton poids, et y range tes totaux de repas, ton effort ressenti et tes sensations. Si tu dis qu'une activité était ton échauffement, elle la marque et la renomme aussi. Tu peux couper l'envoi dans le Profil.</li>
      <li>Un code-barres se lit sur ton téléphone. Seul son numéro part, chez Open Food Facts, pour trouver le produit.</li>
      <li>Avec une IA reliée, la photo et ce que tu en dis partent chez elle : Groq, OpenRouter ou Anthropic, selon ta clé. Sans clé, rien n'y va.</li>
      <li>La boîte à retours reste sur ton téléphone. Elle ne part que si tu la copies.</li>
      <li>Téléphone perdu, données perdues : fais une sauvegarde de temps en temps, dans le Profil.</li></ul></section>
    <section><h2>Ce que tu notes</h2>'''),
]


def page():
    t = (R / 'claude/index.html').read_text(encoding='utf8')
    t, n = re.subn(r'<meta charset="utf-8">.*?<link rel="stylesheet" href="style.css">', lambda m: TETE, t, flags=re.S)
    assert n == 1, 'en-tête'
    for x in INDEX:
        if isinstance(x[0], str):
            t = remplacer(t, [x], 'index.html')
        else:
            t, n = x[0].subn(lambda m: x[1], t)
            assert n == 1, (x[0].pattern[:80], n)
    reste = [m for m in re.findall(r'[^<>]*(?:Coros|Ravito)[^<>]*', t)]
    assert not reste, reste
    t = remplacer(t, [('<div class="bulle" id="bulle"', FENETRES + '\n<div class="bulle" id="bulle"')], 'index.html')
    t, n = re.subn(r'(?:<script src="[^"]+"></script>\n)+', lambda m: ''.join(f'<script src="{f}.js"></script>\n' for f in scripts()), t)
    assert n == 1, 'scripts'
    return t


def scripts():
    l = ['socle', 'retours'] + COMMUNS
    i = l.index('donnees') + 1
    l[i:i] = ['intervals', 'strava-tel', 'ia', 'scan']
    l.insert(l.index('app'), 'tel')
    return l


def feuille():
    """light-dark() manque aux iPhone d'avant iOS 17.5 : chaque paire devient une variable, changée par le thème du téléphone."""
    t = (R / 'claude/style.css').read_text(encoding='utf8')
    paires = []

    def une(m):
        p = (m[1].strip(), m[2].strip())
        if p not in paires:
            paires.append(p)
        return f'var(--c{paires.index(p)})'
    t = re.sub(r'light-dark\(((?:[^(),]|\([^)]*\))+),((?:[^()]|\([^)]*\))+)\)', une, t)
    assert 'light-dark(' not in t
    clair = ' '.join(f'--c{i}: {a};' for i, (a, _) in enumerate(paires))
    sombre = ' '.join(f'--c{i}: {b};' for i, (_, b) in enumerate(paires))
    t = re.sub(r':root\[data-theme=light\] \{[^}]*\} :root\[data-theme=dark\] \{[^}]*\}\n', '', t)
    return f'/* Fabriqué par outils/construire.py à partir de claude/style.css. */\n:root {{ {clair} }}\n@media (prefers-color-scheme: dark) {{ :root {{ {sombre} }} }}\n' + t.replace('/* Ravito. ', '/* Fuel Intervals. ')


# chargés à la première utilisation : le SDK de Claude, le lecteur de codes-barres
PLUS_TARD = ['claude-sdk.js', 'tiers/zxing.js', 'tiers/zxing.wasm']


def principal():
    html = page()
    (R / 'index.html').write_text(html, encoding='utf8')
    (R / 'style.css').write_text(feuille(), encoding='utf8')
    fichiers = ['index.html', 'style.css', 'tel.css', 'polices/polices.css', 'manifest.webmanifest'] + [f + '.js' for f in scripts()] + DONNEES + sorted(str(p.relative_to(R)) for d in ('polices', 'icones') for p in (R / d).iterdir() if p.suffix in ('.woff2', '.svg', '.png'))
    h = hashlib.sha256()
    for f in fichiers + ['outils/sw.modele.js'] + PLUS_TARD:
        h.update(f.encode() + (R / f).read_bytes())
    v = h.hexdigest()[:8]
    sw = (R / 'outils/sw.modele.js').read_text(encoding='utf8').replace('__VERSION__', v).replace('__FICHIERS__', json.dumps(['./'] + fichiers, ensure_ascii=False))
    (R / 'sw.js').write_text(sw, encoding='utf8')
    (R / 'index.html').write_text(html.replace('__VERSION__', v), encoding='utf8')
    print('version', v, ':', len(fichiers), 'fichiers')
    if '--verifier' in sys.argv:  # avant la mise en ligne : aucun fichier oublié
        d = pathlib.Path(sys.argv[sys.argv.index('--verifier') + 1])
        absents = [f for f in fichiers + PLUS_TARD + ['sw.js'] if not (d / f).is_file()]
        if absents:
            sys.exit(f'Il manque dans {d} : ' + ', '.join(absents))
        print('rien ne manque dans', d)
    if '--claude' in sys.argv:
        d = pathlib.Path(sys.argv[sys.argv.index('--claude') + 1])
        for f in [f + '.js' for f in COMMUNS] + DONNEES:
            shutil.copyfile(R / f, d / f)
        for f in ('index.html', 'style.css'):
            shutil.copyfile(R / 'claude' / f, d / f)
        print('version Claude recopiée dans', d)


principal()
