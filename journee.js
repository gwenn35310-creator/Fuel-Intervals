/* journee.js : range une journée racontée d'un trait.
   « À 8 h 80 g de flocons d'avoine, à midi 250 g de pâtes, pendant le vélo 2 gels » → trois repas, avec leur moment et leur heure.
   Les aliments eux-mêmes sont lus ensuite par saisie.js. Ce qui reste douteux est signalé (sur: false) et laissé à Claude. Aucun accès à la page ici. */
(function (racine) {
'use strict';
const { plat, enChiffres, MOTNB } = racine.Saisie, { redire, muet, horsSujet } = racine.Entendre;
const deux = n => String(n).padStart(2, '0'), hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return deux(Math.floor(m / 60)) + ':' + deux(m % 60); };

/* ───────── Les heures dites, toutes écrites « 8h30 » ───────── */
const NB = '(\\d{1,2}|' + MOTNB + '(?:[ -]' + MOTNB + ')*)', vers = x => /^\d/.test(x) ? +x : enChiffres(x.toLowerCase());
const MINUTES = '(?:cinquante|quarante|trente|vingt)[ -]cinq|cinquante|quarante|trente|vingt|quinze|dix|cinq';
const reste = x => ({ quart: -15, dix: -10, vingt: -20, cinq: -5 }[x]);
function chiffrer(texte) {
  const ecrit = (h, m, fin) => { let t = h * 60 + m; if (/soir|apr/i.test(fin || '') && h < 12) t += 720; return Math.floor(t / 60) % 24 + 'h' + deux(((t % 60) + 60) % 60); };
  return String(texte).normalize('NFC').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/[’`´]/g, '\'').replace(/\u00a0|\u202f/g, ' ').replace(/\bminuit\b(?! (?:et|moins|trente|quinze))/gi, '23h59')
    .replace(/\b(midi|minuit)(?: et (demie?|quart)| (trente|quinze|30|15)| moins (?:le )?(quart|dix|vingt|cinq))(?![\w])/gi, (x, b, p, c, r) => ecrit(/midi/i.test(b) ? 12 : 24, r ? reste(r.toLowerCase()) : p ? (/^d/i.test(p) ? 30 : 15) : vers(c)))
    .replace(new RegExp('\\b' + NB + ' ?(?:h|heures?|:(?=\\d\\d))(?:([0-5]\\d)(?!\\d| ?(?:g|gr|grammes?|ml|millilitres?|cl|centilitres?|kg|kilos?)\\b)| ([0-5][05])(?!\\d| ?(?:g|gr|grammes?|ml|millilitres?|cl|centilitres?|kg|kilos?)\\b)| et (demie?|quart)| moins (?:le )?(quart|dix|vingt|cinq)| (' + MINUTES + ')(?=[ ,.;:\\n]|$)(?! (?:g|gr|grammes?|ml|millilitres?|cl|centilitres?|kg|kilos?|tranches?|oeufs?|gels?|yaourts?|bananes?)\\b))?( du matin| du soir| de l\'apr[eè]s[- ]midi)?(?![\\w])', 'gi'),
      (x, h, m1, m2, p, r, l, fin) => { const H = vers(h), L = l ? vers(l) : 0, m = m1 || m2; return H > 24 || L > 59 ? x : ecrit(H, m ? +m : p ? (/^d/i.test(p) ? 30 : 15) : r ? reste(r.toLowerCase()) : L, fin) + (/matin/i.test(fin || '') ? ' ' : ''); });
}

/* ───────── Les moments ───────── */
const S_MOTS = 'seance|sortie|entrainement|effort|sport|enchainement|brick|velo|cyclisme|home[ -]?trainer|ht|vtt|gravel|course(?: a pied)?|footing|cap|fractionne|running|run|jogging|trail|piste|natation|nage|piscine|muscu(?:lation)?|renfo(?:rcement)?|ppg|salle|elliptique';
const SPORT = '(?:petite? |grosse? |longue? |premiere? |deuxieme |seconde? )?(?:(?:seance|sortie|entrainement|session) (?:de |d\'|du |en |a )?)?(' + S_MOTS + ')', DET = '(?:la |le |l\'|ma |mon |mes |les |cette |cet |ce |une? )?', QUAND = '(?: (?:du|de ce|de cet|de l\'|d\')\\s?(matin|midi|apres[- ]midi|soir))?';
const SPORTS = [['velo', /velo|cyclisme|trainer|^ht$|vtt|gravel|roul|pedal/], ['course', /course|footing|^cap$|fractionne|run|jogging|trail|piste|cour(?:u|ir)$|^a pied$/], ['natation', /natation|nage|piscine/], ['muscu', /muscu|renfo|ppg|salle/], ['elliptique', /elliptique/]];
const sportDe = x => (SPORTS.find(([, re]) => re.test(x || '')) || [null])[0];
const APRES_A = '(?:a |au |aux |pour |pour le |pour l\'|en |de |du |mon |ma |ce |cet |le |la |l\'|vers |dans |jusqu\'a )*';
/* [motif, moment, certain, jour] ; certain : le nom du repas est dit, il passe avant l'heure. */
const MOTS = [
  [new RegExp('\\b' + APRES_A + '(?:petits?|p\'?tits?)[ -]?dej(?:euner|eune|eun)?\\b'), 'petitdej', true], [/\b(?:au reveil|au lever|en me levant|au saut du lit)\b/, 'petitdej', true],
  [new RegExp('\\b' + APRES_A + '(?:collation|encas|en-cas|en cas(?! de)|snack)s?\\b(?: du matin| de la matinee)?'), 'collation', true], [/\b(?:dans|en milieu de|en fin de|au milieu de) (?:la )?matinee\b/, 'collation', false],
  [new RegExp('\\b' + APRES_A + '(?:dejeuner|dejeune|dej|brunch|repas (?:de|du) midi)\\b'), 'dejeuner', true], [/\b(?:a |ce |le )?midi\b/, 'dejeuner', false],
  [new RegExp('\\b' + APRES_A + 'goute[r]?\\b'), 'gouter', true], [/\b(?:dans |cet |cette |en milieu d'|en fin d'|en debut d')?(?:l')?apres[- ]midi\b/, 'gouter', false],
  [new RegExp('\\b' + APRES_A + '(?:diner|dine|souper|repas du soir)\\b'), 'diner', true], [/\b(?:ce |le |au )?soir\b|\bdans la soiree\b|\ben soiree\b|\bavant (?:de |d')?(?:me |m')?(?:aller (?:me |au )?)?(?:coucher|dormir|lit)\b/, 'diner', false],
  [/\bhier (?:au )?(?:soir|diner)\b/, 'diner', false, -1], [/\bhier (?:a |au )?(?:midi|dejeuner)\b/, 'dejeuner', false, -1], [/\bhier (?:au )?matin\b/, 'petitdej', false, -1], [/\bhier (?:dans l')?apres[- ]midi\b/, 'gouter', false, -1],
  [/\b(?:commence|commencer|demarre|attaque|debute) (?:la |ma |cette )?journee\b|\b(?:me suis|je me) (?:leve|reveille)e?\b(?! (?:tard|tot|cette nuit|la nuit))/, 'petitdej', false], [/\b(?:fini|finir|termine|terminer) (?:la |ma |cette )?journee\b|\ben fin de journee\b|\bavant (?:de |d')?(?:dormir|me coucher)\b/, 'diner', false],
  [/\b(?:ce |le |au )?matin\b/, 'petitdej', false], [/\bavant (?:de |d')?(?:partir|aller|d'aller)? ?(?:en cours|au (?:travail|boulot|taf|bureau|lycee)|a la fac|a l'ecole|bosser|travailler)\b/, 'petitdej', false]
];
const HEURE = /(?:\b(?:a|vers|sur|les|autour|aux alentours|environ|de|des|genre) )*\b(\d{1,2})h(\d\d)\b/g, DUREE = /^ ?(?:de |d')(?:velo|course|footing|natation|nage|muscu|sport|home|ht\b|elliptique|trail|marche|sieste|train|voiture|route|renfo|piste|cap\b|run|seance|entrainement|repos|recup)/;
const PENDANT = new RegExp('\\b(?:pendant|durant|au milieu de|au cours de) ' + DET + SPORT + QUAND + '\\b|\\b(?:sur le velo|en roulant|en courant|sur le home[ -]?trainer|a l\'entrainement)\\b|\\b(?:a |au )?(?:la )?mi[- ](?:seance|sortie|course|parcours|velo)(?: (?:de |d\'|du |en )?' + SPORT + ')?\\b', 'g'), AVANT = new RegExp('\\b(juste )?avant (?:d\'aller (?:a |au |a la )?)?' + DET + SPORT + QUAND + '\\b|\\bavant (?:de |d\')(?:aller |partir )?(rouler|courir|nager|pedaler|partir|m\'entrainer)\\b', 'g'), APRES = new RegExp('\\b(?:juste |tout de suite )?apres ' + DET + SPORT + QUAND + '\\b|\\bapres avoir (roule|couru|nage|pedale|soulev[a-z]*)\\b|\\b(?:en (?:rentrant|sortant|revenant|recup|recuperation)|(?:au )?retour(?= d))(?! d[ue] (?:la |l\')?(?:boulot|travail|taf|cours\\b|fac|lycee|ecole|courses|magasin|vacances|week-?end|soiree|train|chez|marche|resto|cinema))(?: d[ue] (?:la |l\')?' + SPORT + ')?\\b|\\bje (?:sors|reviens|rentre|finis|viens de finir) (?:juste |tout juste )?(?:de |du )?(?:la |l\'|ma |mon )?' + SPORT + '\\b', 'g');
/* Des séries de natation : « 400 », « 8 fois 50 ». */
const SERIES = /\b\d{2,4}\b(?! ?(?:g|gr|grammes?|ml|cl|min|minutes)\b)|\d ?(?:x|fois) ?\d/, serie = x => SERIES.test(x.split(/\b(?:mange|bu|pris|avale|grignote)\b|\n/)[0].slice(0, 200).replace(/\d{1,2}h\d\d/g, ' '));
const NAGE = /\b(?:en natation|a la natation|(?:ma |la )?natation(?= ?[:,])|a la piscine|j'ai nage|seance de natation|en nageant)\b/g;
/* Une séance citée en passant, avec ses heures : « du vélo de 14 h à 16 h ». Ces heures ne sont pas celles d'un repas. */
const CITE = new RegExp('\\b(?:' + S_MOTS + '|couru|roule|pedale|rouler|courir|nager|a pied)\\b', 'g'), PLAGE = /^(?: (?:facile|tranquille|cool|dure?|soutenue?|endurance|en z\d|z\d))*(?: (?:de|entre|des) \d{1,2}h\d\d (?:a|et|jusqu'a) \d{1,2}h\d\d| (?:a|vers|des) \d{1,2}h\d\d(?= ?(?:[,.;\n]|$|j'|on a |puis |ensuite |apres |et |pendant |avant |ou )))/;
/* « après, un yaourt », « où j'ai pris un gel », « le vélo j'ai pris 2 gels » : la séance est celle qu'on vient de citer. */
const SEUL = /\b(?:et |puis |juste |tout de suite )*(avant|apres)\b(?=,? ?(?:ca,? |cela,? )?(?:j'|on a |une?\b|des\b|du\b|de la\b|de l'|\d+ ?(?!h\d|km|min|x)[a-z]|rien\b))/g, DEDANS = /\b(?:et )?(?:ou|pendant laquelle|pendant lequel|pendant|dedans|dessus)(?=,? (?:j'ai|j'avais|on a) )|\b(?:et )?(?:pendant|dedans|dessus)(?=,? (?:(?:une?|des|du|rien|juste|que)\b|\d+ ?(?!h\b|h\d|heures?|km|min|mn|s\b|sec|x\b|jours?|semaines?|mois|ans?\b)[a-z]))/g;
const PLUS_TARD = new RegExp('\\b(?:j\'avais|j\'ai|on avait|il y avait|il me restait|avec|vu que) (?:encore |aussi |une? |la |le |l\'|ma |mon |du |de la )*' + SPORT + '\\s*$');
const TOUT_COURT = new RegExp('\\b(?:et |puis |ensuite |pour |sur )*(?:le |la |ma |mon )' + SPORT + '(?=,? (?:j\'ai|j\'avais|on a) (?:aussi |juste )?(?:pris|bu|mange|avale))', 'g');
/* Mots qui ne disent rien de ce qui a été mangé. */
const CREUX = /\b(?:sachant|j'ai|jai|on a|on|je|me|m'|suis|ai|a|ete|etait|mange[rs]?|bu|pris|prendre|avale|fait|grignote|et|puis|donc|alors|aussi|du coup|coup|euh|bah|ben|bon|voila|ecoute|ouais|oui|tu vois|tu sais|hein|quoi|franchement|honnetement|sinon|enfin|genre|c'etait|c'est|il y avait|y avait|repas|vers|environ|peu pres|d'abord|plus tard|tard|apres|ensuite|pour|mon|ma|mes|le|la|les|l'|au|aux|en|ce|cet|cette|quand|rentre|leve|reveille|matin|soir|ca|bien|juste|commence|par|avec|du|de|des|d'|comme|petite?|un|une|aujourd'hui|dans|journee|parti|partie|sorti|sortie|sortant|dessert|entree|alle|allee|revenu|revenue|arrive|arrivee|rouler|courir|nager|boulot|travail|maison|resto|restaurant|self|cantine|chez|moi|sieste|dormi|douche|petit dej|encore|vu|que|j'avais|avais|avait|a jeun|jeun|faim|direct|directement|rapidement|vite|fini|finir|tout|toute|tous|[dlmnjst])\b|[^a-z0-9]+/g;
const vide = p => !p.replace(CREUX, '');
/* « 1 h 30 de vélo », « couru 10 km » : une séance racontée, pas un aliment. */
const MOTS_S = new RegExp('\\b(?:' + S_MOTS + '|couru|roule|marche|zone|z[1-5]|fc|bpm|watts?|allure|facile|dure?|tranquille|cool|soutenu|km|kilometres?|bornes|min|minutes?|heures?|\\d{1,2}h\\d\\d|longue?|petit|gros(?:se)?)\\b|\\b\\d+(?:[.,]\\d+)? ?(?:km|kilometres?|bornes|min|minutes?|watts?|w|bpm|m|metres?)\\b', 'g');
const relance = x => { MOTS_S.lastIndex = 0; const r = MOTS_S.test(x); MOTS_S.lastIndex = 0; return r && vide(x.replace(MOTS_S, ' ')); }, SEANCE = /\b(?:velo|vtt|natation|piscine|footing|muscu|musculation|entrainement|course a pied|home[ -]?trainer|couru|roule|nage|seance|sortie)\b/;
const VERBES = /\b(?:et |puis |apres |avant |ensuite )?(?:j'ai|j'avais|on a|on avait|je me suis) (?:aussi |juste |encore |bien |quand meme )?(mange|bu|pris|fait|avale|grignote|repris)\b/g, SUITE = /\b(?:j'ai|j'avais|on a|je suis|je me suis)\b/;
const PARTI = /\b(?:et |puis |apres |ensuite )*(?:(?:j'ai|on a|j'avais) (?:roule|couru|nage|pedale|fait (?:du|de la|de l'|mon|ma|une?|\d))|je suis (?:alle|parti|rentre|sorti|revenu)e?)\b/g;
const TARD = /\bpas encore\b|\bje vais (?:re|aller |me |juste )?(?:manger|prendre|diner|boire|faire|cuisiner|preparer)\b|\bon va manger\b|\bje mangerai\b|\bje prevois\b|\bj'ai prevu\b|\bje compte (?:me )?(?:manger|faire|prendre|cuisiner)\b|\b(?:ce|ca) sera\b|\bje prendrai\b|\bc'est prevu\b/, RELATIF = /\b(?:une?|l'|le|la|les) ?(?:autres?|dernier|derniere|deuxieme|memes?)\b|\bpareil\b|\bidem\b|\bcomme (?:hier|d'habitude|tous les|ce matin|ce midi)\b/;
/* Au début d'une ligne : « vélo 14 h 2 h : 1 gel ». */
const TETE = new RegExp('(^|[\\n;]\\s*|\\. )' + SPORT + '((?: ?,? ?(?:\\d{1,2}h\\d\\d|\\d+ ?(?:km|min|minutes)\\b))*) ?(?::|-|(?= (?:\\d|une?|deux|trois|des|du)\\b))', 'g');
const VERBE = /^[ ,]*(?:donc |alors |euh |du coup )*(?:j'ai|jai|j'avais|on a|je me suis|je prends|je mange|c'etait|il y avait|y avait)\b/, NON = /\b(?:sans (?:rien )?(?:manger|dejeuner|petit dej(?:euner)?)|pas (?:pris|mange|eu|fait|de)|rien(?: (?:mange|pris|eu|avale))?|saute|zappe|aucun)\b/, CORRIGE = /\b(?:non|en fait|plutot|enleve|retire|corrige|au lieu|finalement|pardon|trompe|pas (?:un|une|du|des|de la|\d)|remplace|change|avant-hier|demain|sauf)\b/;

/* ───────── L'eau de la journée ───────── */
/* « J'ai bu 2 litres et demi dans la journée » n'est pas un repas. Une boisson prise à un repas ou pendant une séance reste un aliment. */
const NBV = '(?:\\d+(?:[.,]\\d+)?|' + MOTNB + '(?:[ -]' + MOTNB + ')*)', UV = '(litres?|l|centilitres?|cl|millilitres?|ml)\\b', RESTE = '(?:( et demie?\\b)|,? ?(\\d{1,3}|' + MOTNB + ')(?= ?(?:$|[.,;\\n]|d\'|de |dans |en |au |sur |par |aujourd|et |hier|depuis )))?';
const VOLUME = new RegExp('(?:\\b(?:un |1 )?demi[- ]|\\b1 ?\\/ ?2 |½ ?)litres?\\b|\\b(' + NBV + ') ?' + UV + RESTE + '|\\b(' + NBV + ') (?:(grande?s?|gros(?:se)?s?|petite?s?) )?(verre|gourde|bidon|bouteille|carafe|mug|tasse)s?\\b( d\'eau(?! de coco))?(?: (?:de |d\')(' + NBV + ') ?(?:' + UV + RESTE + ')?)?', 'g');
const CONTENANT = { verre: 200, gourde: 500, bidon: 500, bouteille: 500, carafe: 1000, mug: 250, tasse: 120 }, BORNE_EAU = /[,;\n]|\.(?!\d)|\b(?:et|puis|mais|sinon|donc|alors)\b|\bplus(?= (?:encore )?(?:\d|une?\b|deux\b|trois\b|quatre\b))/g;
const BU = /\b(?:bu|bois|boire|bue?s|rebu|hydrat[a-z]*|descendu|siffle|avale)\b/, EAU = /\b(?:eau|flotte|hydratation)\b/, JOURNEE = /\b(?:(?:dans|sur|pendant|durant|toute|tout au long de|au long de|au cours de|pour|de) (?:la |toute la |ma |l'ensemble de la )?journee|aujourd'hui|en tout|au total|total|depuis (?:ce |le )?matin|par jour|en une journee)\b/, DE_PLUS = /\b(?:reste de la journee|en dehors|a cote|en plus|de plus|encore|rebu|r?ajoute[rz]?)\b/, REPRISE = /\b(?:en fait|plutot|enfin|pardon|non|je veux dire|je me trompe)\b/;
/* « un bidon et demi », « un demi-bidon », « deux bidons de 500 et un de 750 », « un quart de litre » : remis en clair avant de compter. */
const SEAU = '(bidon|gourde|bouteille|carafe)s?', SEAUX = t => t.replace(/\b(j'ai|jai|on a) (?:bien |tout )?(?:fini|vid[eé]|termin[eé]) (?=(?:mon|ma|le|la|une?|\d+|deux|trois) (?:\S+ )?(?:bidon|gourde|bouteille|carafe)s?\b)/gi, '$1 bu ').replace(/\b(?:mon|ma|ton|ta) (?=(?:grande?|gros(?:se)?|petite?) (?:bidon|gourde|bouteille)|(?:bidon|gourde|bouteille)\b)/gi, '1 ')
  .replace(new RegExp('\\b(' + NBV + ') (?:fois|x) (?:un |une )?(' + NBV + ') ?' + UV, 'gi'), (m, a, b, u) => { const n = x => /^\d/.test(x) ? parseFloat(x.replace(',', '.')) : enChiffres(plat(x)); return Math.round(n(a) * n(b) * 100) / 100 + ' ' + u; }).replace(new RegExp('\\b(' + NBV + ') ' + SEAU + ' et demie?\\b', 'gi'), (m, n, c) => (/^\d/.test(n) ? parseFloat(n.replace(',', '.')) : enChiffres(plat(n))) + 0.5 + ' ' + c)
  .replace(new RegExp('\\b(?:une? |la )?(?:demie?[ -]|moitie d\'une? (?:autre )?|0[.,]5 )' + SEAU + '\\b', 'gi'), '0.5 $1').replace(new RegExp('\\b' + SEAU + '( de \\d+(?:[.,]\\d+)?(?: ?(?:ml|cl|l|millilitres?|centilitres?|litres?)\\b)?)?((?:,| et| plus)) (?:0[.,]5|(?:la )?moitie) (?:d\'une? )?autre\\b', 'gi'), '$1$2$3 0.5 $1$2').replace(new RegExp('(\\b' + SEAU + '\\b[^.;\\n]{0,40}?\\b(?:et|plus) ' + NBV + ') (?:autres? )?de (?=\\d)', 'gi'), '$1 $2 de ')
  .replace(/\b(?:un )?quart (?:de |d')litre\b/gi, '25 cl').replace(/\btrois[- ]quarts? (?:de |d')litre\b/gi, '75 cl').replace(/\b(?:un )?tiers (?:de |d')litre\b/gi, '33 cl');
/* Ce qui fait d'un bidon autre chose que de l'eau. */
const SUCRE = /\b(?:gels?|barres?|iso|isotoniques?|boissons? (?:iso|energ|sucr|d'effort|de l'effort)|sirops?|maurten|tailwind|poudres?|malto\w*|glucides?|sucree?s?|energ\w*|coca|jus|lait|cafes?|thes?|vin|biere|cidre|shakers?|electrolytes?)\b/;
const CREUX_EAU = /\b(?:notes?|noter|mets|met|mettre|comptes?|compter|marque|enregistre|entiere?|complete?|vide|fini|bu|bois|boire|rebu|hydrat[a-z]*|descendu|siffle|avale|eau|flotte|liquides?|boissons?|plate|gazeuse|petillante|en tout|au total|total|cote|niveau|question|litres?|reste|dehors|plus|moins|encore|facile|minimum|presque|quasi|quasiment|bonne?s?|disons|dirais|dire|pense|crois|long|cours|toute?|ensemble|r?ajoute[rz]?|en fait|plutot|pardon|non|veux)\b/g;
const enVolume = x => /^\d/.test(x) ? parseFloat(x.replace(',', '.')) : enChiffres(x), parUnite = u => /^c/.test(u) ? 10 : /^m/.test(u) ? 1 : 1000;
/* « 1 litre 5 », « 1 litre 50 », « 1 litre 500 », « 1 litre et demi » : un litre et demi. */
const compter = (n, u, demi, suite) => { const k = parUnite(u), s = suite ? String(enVolume(suite)) : ''; return enVolume(n) * k + (demi ? k / 2 : s && k === 1000 ? +s * [0, 100, 10, 1][s.length] : 0); };
function millilitres(m) {
  if (m[1]) return Math.round(compter(m[1], m[2], m[3], m[4])); if (!m[5]) return 500;
  const t = m[6] || '', un = m[9] ? (m[10] ? compter(m[9], m[10], m[11], m[12]) : enVolume(m[9]) * (enVolume(m[9]) < 4 ? 1000 : enVolume(m[9]) < 100 ? 10 : 1)) : CONTENANT[m[7]] * (/^p/.test(t) ? 0.75 : !t ? 1 : m[7] === 'bouteille' ? 3 : 1.5); return Math.round(enVolume(m[5]) * un);
}

/* Le moment qui va avec une heure, d'après les heures habituelles. */
const momentDe = (t, H) => [['petitdej', (H.petitdej + H.dejeuner) / 2 - 45], ['collation', H.dejeuner - 60], ['dejeuner', (H.dejeuner + H.gouter) / 2], ['gouter', H.diner - 75], ['diner', 1441]].find(x => t < x[1])[0];

/* Rend { M : les repères dans l'ordre, C : les séances citées, doute }. */
function marques(p) {
  const L = [], C = [], liste = /^\W*(?:(?:alors|bon|donc|bah) )*\d{1,2}h\d\d\b/.test(p); let m, doute = false; const poser = (m, x) => { const f = x.rel ? PLAGE.exec(p.slice(m.index + m[0].length)) : null; L.push({ i: m.index, j: m.index + m[0].length + (f ? f[0].length : 0), ...x }); };
  const tous = (re, f) => { re.lastIndex = 0; while ((m = re.exec(p))) { const x = f(m); if (x) poser(m, x); if (!m[0].length) re.lastIndex++; } }, dans = i => L.some(x => i >= x.i && i < x.j);
  tous(PENDANT, x => ({ rel: 'pendant', sport: sportDe(x[1] || x[3] || x[0]), part: x[2] })); tous(AVANT, x => ({ rel: 'avant', juste: !!x[1], sport: sportDe(x[4] || x[2]), part: x[3] })); tous(APRES, x => ({ rel: 'apres', sport: sportDe(x[1] || x[3] || x[4] || x[5]), part: x[2] }));
  tous(NAGE, x => serie(p.slice(x.index + x[0].length)) ? { rel: 'nage' } : null); TETE.lastIndex = 0; while ((m = TETE.exec(p))) { const i = m.index + m[1].length; if (/^ ?(?:nat|nag|pis)/.test(p.slice(i)) && /^\D{0,3}\d{3}/.test(p.slice(TETE.lastIndex))) L.push({ i, j: m.index + m[0].length, rel: 'nage' }); else L.push({ i, j: m.index + m[0].length, rel: 'pendant', sport: sportDe(m[2]) }); }
  CITE.lastIndex = 0; while ((m = CITE.exec(p))) if (!dans(m.index)) { const j = m.index + m[0].length, f = PLAGE.exec(p.slice(j)); C.push({ i: m.index, j: j + (f ? f[0].length : 0), sport: sportDe(m[0]) }); }
  for (const [re, type, certain, jour] of MOTS) tous(new RegExp(re.source, 'g'), x => /\b(?:depuis|jusqu'a|jusqu'au|jusque)\s*$/.test(p.slice(0, x.index)) ? null : { type, certain, ...(jour ? { jour } : {}) });
  tous(HEURE, x => { const h = +x[1], n = +x[2], av = p.slice(0, x.index), nu = /^\d/.test(x[0]); if (h > 24 || n > 59 || DUREE.test(p.slice(x.index + x[0].length)) || C.some(c => x.index >= c.i && x.index < c.j)) return null; // « 2 h de vélo » est une durée
    if (nu && !(liste && !/(?:pendant|durant|environ|fait|roule|couru|nage|pour|de)\s*$/.test(av)) && !/(?:^|[\n.,;:(•*–-]|matin|midi|soir|dej|dejeuner|gouter|diner|collation|puis|ensuite|et|il etait|c'etait|etait)\s*$/.test(av)) return null; return { min: (h >= 1 && h <= 4 && !/^ matin| du matin/.test(p.slice(x.index + x[0].length)) ? h + 12 : h % 24) * 60 + n }; }); // « à 4 h » : le goûter
  /* La dernière séance citée avant i, si aucun repas n'a été nommé entre les deux. */
  const derniere = i => { const r = C.concat(L.filter(x => x.rel).map(x => ({ ...x, sport: x.rel === 'nage' ? 'natation' : x.sport }))).filter(x => x.j <= i).sort((a, b) => b.i - a.i)[0]; return r && !L.some(x => !x.rel && x.i >= r.j && x.i < i) ? r : null; };
  tous(SEUL, x => { if (PLUS_TARD.test(p.slice(0, x.index))) return null; const r = !dans(x.index) && derniere(x.index); if (r) return { rel: x[1], sport: r.sport }; if (x[1] === 'avant' && !dans(x.index)) doute = true; return null; }); tous(DEDANS, x => { const r = !dans(x.index) && derniere(x.index); return r ? { rel: 'pendant', sport: r.sport } : null; });
  for (const x of L) if (x.rel === 'apres' && !x.sport) { const r = derniere(x.i); if (r) x.sport = r.sport; }
  tous(TOUT_COURT, x => dans(x.index) || dans(x.index + x[0].length - 1) || /(?:fait|apres|avant|de|d'|allee?|a)\s*$/.test(p.slice(0, x.index)) ? null : { rel: 'pendant', sport: sportDe(x[1]) });
  for (const x of L) if (x.rel === 'pendant' && !x.sport) { const r = derniere(x.i); if (r) x.sport = r.sport; } // « à mi-parcours » : la séance dont on parle
  L.sort((a, b) => a.i - b.i || (b.j - b.i) - (a.j - a.i)); const M = []; for (const x of L) { const d = M[M.length - 1]; if (d && x.i < d.j) { if (x.j - x.i > d.j - d.i && x.rel && !d.rel) M[M.length - 1] = x; continue; } M.push(x); } return { M, C, doute };
}
/* Deux repères côte à côte n'en font qu'un : « ce matin à 8 h », « au déjeuner, vers 13 h ». */
function fondre(a, b) {
  if (a.rel === 'nage' || b.rel === 'nage' || (a.min != null && b.min != null) || (a.certain && b.certain && a.type !== b.type) || (a.rel && b.rel && !(a.rel === b.rel && (!a.sport || !b.sport))) || a.tard || b.tard) return null;
  if (a.type && b.type && a.type !== b.type && !(['petitdej', 'collation'].includes(a.type) && ['petitdej', 'collation'].includes(b.type))) return null;
  const nom = a.certain ? a : b.certain ? b : a.type ? a : b; return { ...a, ...b, type: nom.type, certain: !!nom.certain, rel: a.rel || b.rel, sport: a.sport || b.sport, part: a.part || b.part, jour: a.jour || b.jour, min: a.min ?? b.min, i: a.i, j: b.j };
}

/* « un shaker après la muscu », « une barre avant le vélo » : un en-cas, pas le déjeuner. L'appli demandera encore le vrai repas. */
const PETIT = /\b(?:miel|confiture|cacahuetes?|bonbons?|gaufres?|crepes?|brioches?|croissants?|pains? (?:au|aux|d'epices)|viennoiseries?|cakes?|gateaux?|granola|pop-?corn|whey|shakers?|proteines?|gels?|barres?|compotes?|pom'?potes?|bananes?|pommes?(?! de terre)|poires?|oranges?|clementines?|kiwis?|dattes?|abricots?|raisins?|fruits?|amandes?|noix|noisettes?|cajou|oleagineux|laits?|yaourts?|skyrs?|fromage blanc|petits? suisses?|chocolats?|biscuits?|cookies?|gateaux? secs?|boissons?|recup|recuperation|eau|jus|smoothies?|cafes?|the|galettes? de riz|gourdes?|bidons?|creatine|bcaa)\b/, REPAS = /\b(?:pates|riz(?! souffle)|semoule|quinoa|poulet|dinde|viande|steak|jambon|poisson|saumon|thon|oeufs?|omelette|salade|pizza|sandwich|burger|soupe|legumes|patates|frites|puree|lentilles|cereales|muesli|tartines?|pain|avoine|porridge)\b/;
const enCas = x => { const L = plat(x).split(/,|\bet\b|\bavec\b|\bplus\b/).map(y => y.trim()).filter(Boolean); return L.length > 0 && L.length < 5 && L.every(y => PETIT.test(y.replace(/galettes? de riz/, 'biscuit')) && !REPAS.test(y.replace(/galettes? de riz|pains? (?:au lait|au chocolat|aux raisins|d'epices)|barres? (?:de |aux )?cereales?/, ''))); };

/* Un effort dit avec des mots, sur l'échelle de 1 à 10. */
const enNote = x => /tres,? (?:tres )?facile|(?:hyper|super) facile/.test(x) ? 1 : /facile|tranquille|cool|leger/.test(x) ? 2 : /moder|moyen/.test(x) ? 3 : /(?:un peu|assez|plutot) (?:dur|difficile)/.test(x) ? 4 : /(?:tres|hyper|super|vraiment|trop) (?:dur|difficile)|horrible/.test(x) ? 7 : /a fond|a bloc|maximal/.test(x) ? 10 : 5;
const EFFORT = new RegExp('\\b(?:et |puis |mais )?' + DET + SPORT + QUAND + '(?:,? (?:c\'etait|etait|ca a ete)| ?:|,)? (?:(?:vraiment|plutot|assez|hyper|super|tres|un peu|trop) )*(?:facile|tranquille|cool|legere?|moderee?|moyen(?:ne)?|dure?|difficile|a fond|a bloc|maximale?|horrible)\\b(?= ?(?:[,.;\\n]|$|et |mais |j\'|on |puis |le |la |ma |mon ))', 'g');

const SERIE = new RegExp('\\b' + DET + SPORT + QUAND + '(?: c\'etait| a| ?:)? (10|[1-9])(?= ?(?:$|[,;\\n]|\\.(?!\\d)|et |puis |(?:la |le |l\'|ma |mon )?(?:' + S_MOTS + ')\\b))', 'g');
const NOTE = new RegExp('\\b(?:et |puis |mais )?' + DET + SPORT + QUAND + '(?:,? (?:c\'etait|etait|ca a ete|je (?:dirais|mets|mettrais|dis)|j\'ai mis|note|niveau|ressenti|vraiment|plutot|assez|hyper|super|tres|un peu|trop|facile|tranquille|cool|legere?|moderee?|moyen(?:ne)?|dure?|difficile|a fond|a bloc|genre|environ|a|en))+ (\\d{1,2})(?= ?(?:[,.;\\n]|$|et |mais |puis |le |la |ma |mon ))(?! ?(?:g|gr|ml|km|min)\\b)', 'g');

/* ───────── « Pareil que ce midi », « comme d'habitude », « et un autre pendant la course » ───────── */
/* Remplacés par un seul mot, pour qu'un moment cité comme modèle ne soit pas pris pour le moment du repas. */
const QUI = { midi: 'dejeuner', dejeuner: 'dejeuner', dej: 'dejeuner', matin: 'petitdej', soir: 'diner', diner: 'diner', gouter: 'gouter', collation: 'collation' }, MODELE = "(?:exactement |a peu pres |presque |toujours |encore |tout )?(?:pareil(?:le)?s?|idem|rebelote|(?:la|le|les) (?:meme|memes)(?: chose| choses| repas| plat| menu| truc| trucs| assiette| petit dej(?:euner)?| dejeuner| diner| gouter)?|comme)";
const COPIE = new RegExp('\\b(?:j\'ai |on a |c\'etait |c\'est )?(?:re|re ?)?(?:mange |pris |fait |bu )?' + MODELE + ' ?(?:que |qu\'|comme )?(?:(hier) ?(?:au |a |dans l\')?)?(?:(?:a |au |ce |le |la |pour le |de )?(petit dej(?:euner)?|midi|dejeuner|dej|matin|soir|diner|gouter|collation)|(d\'hab(?:itude)?|a l\'habitude|l\'habitude|tous les (?:jours|matins|midis|soirs)|a chaque fois))?(?![a-z])', 'g');
function modeles(t) {
  const p = plat(t); if (p.length !== t.length) t = p; const L = [];
  for (const m of p.matchAll(/\b(?:j'ai |on a |jai )(dejeune)\b(?=(?: (?:vers|a|autour de))* ?(\d{1,2})?)/g)) if (m[2] && +m[2] < 10 || /\bmatin\b[^.;\n]{0,40}$/.test(p.slice(0, m.index)) || /^[^.;\n]{0,70}\b(?:ce|le|au) matin\b/.test(p.slice(m.index)) && !/\bmidi\b/.test(p.slice(m.index, m.index + 70))) L.push([m.index, m.index + m[0].length, 'au petit dej']); // « ce matin j'ai déjeuné » : le petit-déjeuner
  for (const m of p.matchAll(COPIE)) { const quoi = m[2] ? (/^petit/.test(m[2]) ? 'petitdej' : QUI[m[2]]) : '', seul = !m[1] && !m[2] && !m[3]; if (seul && /\bcomme\b/.test(m[0])) continue; L.push([m.index, m.index + m[0].length, 'copie' + (m[3] ? 'habitude' : (m[1] ? 'hier' : '') + (quoi || (m[1] ? '' : 'avant')))]); }
  for (const m of p.matchAll(/\b(?:petit dej(?:euner)?|dejeuner|diner|gouter|collation)( (?:habituel(?:le)?|de d'habitude|classique|type|de tous les jours|normal))\b/g)) L.push([m.index + m[0].length - m[1].length, m.index + m[0].length, /classique|type|normal/.test(m[1]) && /^ ?(?:avec|:|,)/.test(p.slice(m.index + m[0].length)) ? '' : ' copiehabitude']); // « mon petit déjeuner habituel »
  for (const m of p.matchAll(/(?:^|[.,;\n]|\bet\b|\bpuis\b)\s*(?:et |puis )?(?:(?:a |le |au |ce |vers |pour le )?(?:\d{1,2}h\d\d|midi|soir|matin|gouter|diner|dejeuner|petit dej(?:euner)?)) (aussi)(?= ?(?:[.,;\n]|$))/g)) L.push([m.index + m[0].length - 5, m.index + m[0].length, 'copieavant']);
  for (const m of p.matchAll(/\b(?:un|une|deux|trois|\d) (?:autres?|deuxieme|seconde?|troisieme|derniere?)\b(?= ?(?:$|[.,;\n]|a |au |pendant|avant|apres|sur|vers|en |et |puis ))/g)) { const n = m[0].split(' ')[0]; L.push([m.index + n.length + 1, m.index + m[0].length, 'copiemot']); }
  for (const m of p.matchAll(/(?:\bet|\bpuis|,) (un|une|deux|trois|\d)(?= (?:pendant|sur le velo|avant|apres|en courant|en roulant)\b)/g)) L.push([m.index + m[0].length, m.index + m[0].length, ' copiemot']);
  for (const m of p.matchAll(/\b(?:un|une) (?:a )?(?:tou(?:te)?s? les|chaque) (?:\d+ ?)?(?:minutes?|min|mn|heures?|h|quarts? d'heure|demi[- ]heures?|km|kilometres?|bornes)\b/g)) L.push([m.index, m.index + m[0].length, '']); // « 3 gels, un toutes les 30 minutes » : le compte est déjà dit
  for (const m of p.matchAll(new RegExp('\\b(?:environ |a peu pres )?(?:\\d+|' + MOTNB + '(?:[ -]' + MOTNB + ')*) ?(?:minutes?|min|mn|heures?|h)(?: et (?:demie?|quart))? (?=(?:avant|apres) )', 'g'))) L.push([m.index, m.index + m[0].length, '']); // « trente minutes avant la course »
  for (const m of p.matchAll(/(?:\b(?:a|pour|en|pendant|avant|lors de) )?(?:\bl')?\b(?:apero|aperitif)s?\b/g)) { // « à l'apéro » : avant le dîner, sauf si on parle déjà d'un repas
    if (!/^(?:a |pour |en |pendant |avant |lors |l')/.test(m[0]) && !/(?:^|[.,;\n]|\bet)\s*$/.test(p.slice(0, m.index))) continue; const d = Math.max(p.lastIndexOf('\n', m.index), p.lastIndexOf('. ', m.index)) + 1, f = p.slice(m.index).search(/\n|\. /), phrase = p.slice(d, f < 0 ? p.length : m.index + f);
    L.push([m.index, m.index + m[0].length, /\b(?:midi|dejeuner|soir|diner|gouter|apres[- ]midi|\d{1,2}h\d\d)\b/.test(phrase) ? ' ' : 'ce soir ']);
  }
  L.sort((a, b) => b[0] - a[0]); for (const [a, b, x] of L) t = t.slice(0, a) + x + t.slice(b); return t;
}
/* Le dernier aliment d'un texte, sans sa quantité : « deux gels et une banane » → « banane ». */
const dernierMot = x => plat(x).split(/,|\bet\b|\bavec\b/).map(y => y.trim()).filter(Boolean).pop().replace(new RegExp('^(?:(?:\\d+(?:[.,]\\d+)?|' + MOTNB + ')(?:[ -]' + MOTNB + ')*) ?(?:(?:g|gr|grammes?|ml|cl|kg) )?'), '').replace(/^(?:du |de la |des |de |d'|la |le |les |l')+/, '').trim();
/* Remplit ce qui a été copié d'un autre repas du même récit. Ce qui vient d'un autre jour est laissé à la page : r.copie. */
function recopier(L) {
  L.forEach((r, i) => {
    const m = /\bcopie(hier)?(petitdej|collation|dejeuner|gouter|diner|habitude|avant|mot)?\b/.exec(r.texte || ''); if (!m) return; const avant = L.slice(0, i).reverse(), source = m[2] === 'avant' ? avant.find(x => x.texte && x.type !== 'pendant') || avant.find(x => x.texte) : m[1] || m[2] === 'habitude' ? null : m[2] === 'mot' ? avant.find(x => x.texte) : L.find((x, k) => k !== i && x.type === m[2] && !x.jour && x.texte && !/copie/.test(x.texte));
    const suite = r.texte.slice(m.index + m[0].length), dite = r.texte.slice(0, m.index) + suite; if (m[2] === 'habitude' && !/^ ?,? ?(?:mais|et|avec|plus|sauf|sans)\b|\ben plus\b/.test(plat(suite)) && dite.split(/,|\bet\b/).filter(y => /[a-z]{3}/i.test(y) && !horsSujet(y.trim())).length > 1) { r.texte = dite.replace(/^[\s,:]+|[\s,]+$/g, ''); return; } // « comme d'habitude, 80 g d'avoine, un kiwi » : tout est dit
    if (m[2] === 'mot') { r.texte = source ? r.texte.replace(/\bcopiemot\b/g, dernierMot(source.texte)) : r.texte.replace(/ ?\bcopiemot\b/g, ' autre'); return; }
    const reste = (r.texte.slice(0, m.index) + ' ' + r.texte.slice(m.index + m[0].length)).replace(/\ben plus\b/g, ' ').replace(/\s+/g, ' ').replace(/^[ ,]*(?:(?:mais|et|avec|plus) )*|[ ,]+$/g, ''); if (source) { r.texte = [source.texte, reste].filter(Boolean).join(', '); if (source.suites) r.suites = source.suites.concat(r.suites || []); } else { r.texte = reste; if (!reste || m[2] !== 'avant') r.copie = { ...(m[2] === 'habitude' ? { quand: 'habitude' } : { quand: m[1] ? 'hier' : 'jour', type: m[2] && m[2] !== 'avant' ? m[2] : null }), dite }; } // dite : la phrase telle quelle, pour savoir ce qui est « en plus »
  });
}

/* « pas de muscu aujourd'hui », « je ne vais pas à la muscu », « muscu annulée » : une séance prévue qui ne se fera pas. */
const LIEN_A = "(?:(?:a|au|de|du|la|le|les|l'|d'|ma|mon|en) ?)*", SEANCE_A = '(muscu(?:lation)?|renfo|course|footing|velo|home[ -]?trainer|natation|piscine)', QUAND_A = "(?: (?:haut du corps|bas du corps|non plus|aujourd'hui|ce soir|ce matin|ce midi|cet? apres[- ]midi|cet aprem|du soir|du matin|prevue?))*";
const ANNULE = new RegExp("(?:\\b(?:donc|du coup|et|alors|mais|ni|puis) )*(?:\\bpas (?:de |d')|\\bj'annule |\\bannuler? |\\bje (?:ne |n')?(?:vais|irai|fais|ferai|peux|pourrai) pas (?:aller |faire )?|\\bje (?:saute|zappe|laisse tomber) )" + LIEN_A + SEANCE_A + '\\b' + QUAND_A + '|\\b' + LIEN_A + SEANCE_A + QUAND_A + ' (?:est |a ete )?annulee?\\b', 'g');
/* o : { H (minutes par moment), seances [{ id, sport, debut, fin, faite }], veille : on raconte hier }.
   Rend { repas: [{ type, hm, dite, jour, seance, choix, texte, saute }], ressentis: [{ seance, note }], nages: [{ seance, texte }], eau: { ml, tout } ou null, sur } */
function lire(texte, o) {
  /* Les pesées d'abord, sur la phrase d'origine : « 68,5 ce matin » n'est ni un repas ni une séance. */
  let brut = String(texte).normalize('NFC').replace(/[’`´]/g, '\''), pesees = []; if (racine.Pesees) { const b = plat(brut); if (b.length === brut.length) { const r = racine.Pesees.lire(b, { poids: o.poids }); pesees = r.l; for (const [i, j] of r.bouts) brut = brut.slice(0, i) + ' '.repeat(Math.max(0, j - i)) + brut.slice(j); if (pesees.length) brut = brut.replace(/ {2,}/g, ' ').replace(/^[ ,]+|([.;\n])[ ,]+/g, '$1 ').replace(/^ /, '').replace(/^[ ,.;]+$/, ''); } }
  const annulees = []; { const b = plat(brut); if (b.length === brut.length) for (const m of [...b.matchAll(ANNULE)].reverse()) { const sp = sportDe(m[1] || m[2]), l = (o.seances || []).filter(s => s.sport === sp && s.faite === false); if (!sp || !l.length) continue; annulees.push(...l.map(s => s.id)); brut = brut.slice(0, m.index) + ' ' + brut.slice(m.index + m[0].length); } if (annulees.length) brut = brut.replace(/ {2,}/g, ' ').replace(/^[ ,.;]+|([.;\n])[ ,.;]+/g, '$1 ').replace(/[ ,;]+(?=[.\n]|$)/g, '').trim(); }
  /* « j'ai nagé à 15 h 45, 2 000 m : … », sans natation faite ce jour-là : c'est elle qu'on raconte. */
  const nat = racine.Nage && racine.Nage.raconter && !(o.seances || []).some(s => s.sport === 'natation' && s.faite !== false) ? racine.Nage.raconter(brut) : null; if (nat && nat.sensation == null && racine.Roles && racine.Roles.sentir) { const r = plat(brut.slice(nat.j)), k = r.slice(1).search(/[;\n]|\.(?!\d)/), z = racine.Roles.sentir(k < 0 ? r : r.slice(0, k + 1)); if (z) nat.sensation = z.v; } /* « …, très mauvaises sensations » : dites juste après, elles sont à elle */ if (nat) brut = (brut.slice(0, nat.i) + ' ' + brut.slice(nat.j)).replace(/^[\s,.;:]*(?:(?:et|puis)\s+)?|[\s,;:]+$/g, '').replace(/[ \t]+/g, ' ');
  let t = modeles(SEAUX(chiffrer(redire(brut)).replace(/[ \t]+/g, ' '))), p = plat(t); if (p.length !== t.length) { t = p; }
  const S = o.seances || [], ressentis = [], nages = []; let sur = !CORRIGE.test(p) && !RELATIF.test(p) && !(/\bhier\b(?! (?:au |a |dans l')?(?:soir|diner|midi|dejeuner|matin|apres))/.test(p) && !o.veille);
  const trouver = (x, tous) => { const part = x.part, l = S.filter(s => (!x.sport || s.sport === x.sport) && (tous || s.faite !== false) && (!part || (/matin/.test(part) ? s.debut < 720 : /soir/.test(part) ? s.debut >= 1020 : s.debut >= 690))); return x.min != null && l.length > 1 ? l.filter(s => x.min >= s.debut - 20 && x.min <= s.fin + 20) : l; };
  const effacer = (a, b) => { t = t.slice(0, a) + ' '.repeat(b - a) + t.slice(b); p = p.slice(0, a) + ' '.repeat(b - a) + p.slice(b); }, faites = sp => S.filter(s => s.faite !== false && (!sp || s.sport === sp) && !ressentis.some(r => r.seance === s.id));

  /* « ma chauffe 2 sur 10, la séance 5 sur 10, bonnes sensations » : une séance en plusieurs morceaux, et comment ils ont été vécus. */
  const morceaux = racine.Roles ? racine.Roles.lire(p, S) : { roles: {}, notes: [], mots: [], sensations: [], bouts: [], vecu: [], nets: [] }; ressentis.push(...morceaux.notes, ...morceaux.mots.map(x => ({ seance: x.seance, note: enNote(x.texte) })));
  /* Autour de ces mots, ce qui ne parle que de sport part avec : « les 40 minutes de footing avec le groupe ». Le repas dit juste avant reste. */
  const W = '(?:' + SPORT + "|\\d+ ?(?:min(?:utes?)?|mn|h|km|bornes?)|les?|la|ma|mon|mes|une?|du|de|des|d'|l'|et|puis|donc|alors|du coup|en fait|enfin|apres|ensuite|a|en|sur|pour|comme|c'etait|c'est|etait|etaient|est|j'ai fait|j'ai|on a|fait|couru|premiere?|deuxieme|seconde?|derniere?|autre|partie|cote|tapis|dehors|piste|exterieur|jeunes?|petits|gamins?|gosses|enfants|eleves|minimes|cadets|club|groupe|copains?|copines?|potes|avec|dans l'eau|\\d+ (?:parties?|morceaux|bouts|temps|activites?|seances?|footings?|courses?)|ressenti|rpe|effort|aujourd'hui|surtout|juste|par contre|sinon|tranquille|facile|cool|dure?|plutot|bien|sensations?|jambes?)";
  const oter = l => {
    const net = l.slice();
    for (const [a, b] of l) { const g = new RegExp('(?:^|[ ,.;\\n])((?:' + W + '[ ,]+)+)$').exec(p.slice(0, a)), d = new RegExp('^((?:[ ,]+' + W + ')+)(?=$|[ ,.;\\n])').exec(p.slice(b)); const suite = d ? d[1].replace(/(?:[ ,]+(?:une?|du|des?|la|les?|l'|d'|et|avec|puis|a|en|sur|pour|ensuite|apres|mes|ma|mon))+$/, '') : ''; const de = g ? a - g[1].length : a, mais = /(?:^|\s)(?:(\S+) )?(mais ?)$/.exec(p.slice(0, de)); net.push([mais && !/^(?:du|de|le|au)$/.test(mais[1] || '') ? de - mais[2].length : de, b + suite.length]); } // « mais », pas le maïs
    for (const [a, b] of net) effacer(a, b);
  };
  oter(morceaux.bouts); for (const [a, b] of morceaux.nets) effacer(a, b);
  /* « nage 3, vélo 4, course 6 » : plusieurs sports, chacun avec son chiffre. */
  const chiffres = [...p.matchAll(SERIE)].filter(m => faites(sportDe(m[1])).length === 1); if (new Set(chiffres.map(m => sportDe(m[1]))).size > 1) for (const m of chiffres) { const l = faites(sportDe(m[1])); if (l.length === 1) ressentis.push({ seance: l[0].id, note: +m[3] }); effacer(m.index, m.index + m[0].length); }
  for (const m of [...p.matchAll(/\b(?:a|au|pendant|durant|avant|apres) (?:la |l'|ma |mon )?(?:chauffe|echauffements?|decrassage|retour au calme)\b/g)]) effacer(m.index, m.index + m[0].length); // « une banane à l'échauffement » : il reste la banane

  /* Un ressenti donné en chiffres : « le vélo 7 sur 10 ». Il sort du texte, avec la séance nommée juste avant (ou juste après). */
  for (let m; (m = /\b(?:ressenti|rpe)\D{0,18}?(\d{1,2})(?: ?(?:\/|sur) ?10)?\b|\b(\d{1,2}) ?(?:\/|sur) ?10\b|\beffort(?: (?:de|a|c'etait|etait|percu))* ?:? ?(10|[1-9])\b(?![.,]\d)(?! ?(?:x|fois|g|gr|kg|min|mn|minutes?|km|m|h|heures?|bornes?|blocs?|series?)\b)/.exec(p));) {
    const v = +(m[1] || m[2] || m[3]), fin = m.index + m[0].length, c0 = Math.max(...['.', '\n', ';', ','].map(c => p.lastIndexOf(c, m.index))) + 1, dernier = (a, b) => { let r = null, s = null, y; CITE.lastIndex = a; while ((y = CITE.exec(p)) && y.index < b) if (sportDe(y[0])) { r = y; if (!/\b(?:apres|avant|entre|depuis) (?:la |le |l'|ma |mon )?$/.test(p.slice(a, y.index))) s = y; } return s || r; };
    const apres = /^ ?(?:pour|sur|a|en|:)? ?/.exec(p.slice(fin))[0].length, suite = new RegExp('^' + DET + SPORT + '\\b').exec(p.slice(fin + apres)), y = dernier(c0, m.index), z = y ? null : suite && sportDe(suite[1]) && !/^[,.;\n]/.test(p.slice(fin)) ? suite : null, k = dernier(m.index, fin), w = k || y || z || dernier(Math.max(...['.', '\n', ';'].map(c => p.lastIndexOf(c, m.index))) + 1, m.index);
    const l = faites(w ? sportDe(z ? z[1] : w[0]) : null); if (v >= 1 && v <= 10 && l.length === 1) ressentis.push({ seance: l[0].id, note: v }); else sur = false;
    let a = m.index; if (y) { a = y.index - /(?:et |puis |mais )?(?:la |le |l'|ma |mon |mes |une? |du |de |\d{1,2}h\d\d de |\d+ ?(?:min|km) de )*$/.exec(p.slice(c0, y.index))[0].length; } else if (vide(p.slice(c0, m.index).replace(/ressenti|rpe|effort/g, ' '))) a = c0; effacer(a, z ? fin + apres + suite[0].length : fin);
  }
  for (const m of [...p.matchAll(NOTE)]) { const l = faites(sportDe(m[1])), v = +m[3]; if (sportDe(m[1]) && l.length === 1 && v >= 1 && v <= 10) { ressentis.push({ seance: l[0].id, note: v }); effacer(m.index, m.index + m[0].length); } }
  for (const m of [...p.matchAll(EFFORT)]) { const sp = sportDe(m[1]), l = sp ? faites(sp) : []; if (l.length === 1) { ressentis.push({ seance: l[0].id, note: enNote(m[0]) }); effacer(m.index, m.index + m[0].length); } }

  if (ressentis.length) for (const m of [...p.matchAll(/\b\d+ ?(?:km|bornes?|kilometres?)\b(?: (?:de la|de l'|des?|du|d')(?: ?[a-z-]{3,}))?/g)]) effacer(m.index, m.index + m[0].length); // « 10 km de la ville, 9 sur 10 »
  for (const m of [...p.matchAll(/\ba (?:fond|bloc|donf)\b(?! d[eu]\b)/g)]) effacer(m.index, m.index + m[0].length);
  oter(morceaux.vecu); // après les notes : « bonnes sensations, vélo 5 sur 10 » a encore besoin du vélo

  /* L'eau de la journée sort du texte. « J'ai bu 1 litre pendant le vélo » y reste, avec « d'eau » ajouté pour qu'on la reconnaisse. */
  let eau = null, colle0 = -1; const repere = marques(p).M.some(x => x.rel || x.type), que = !SUCRE.test(p) && vide(p.replace(new RegExp(VOLUME.source, 'g'), ' ').replace(new RegExp(JOURNEE.source, 'g'), ' ').replace(CREUX_EAU, ' ').replace(/\b(?:et|plus|puis|aussi|autres?|ce matin|cet? (?:aprem|apres-midi))\b/g, ' ')); // que : la phrase ne parle que de boire
  for (let i = 0, m; (VOLUME.lastIndex = i, (m = VOLUME.exec(p)));) {
    const fin = m.index + m[0].replace(/\s+$/, '').length, v = millilitres(m); i = fin; if (!(v > 0) || v > 12000) continue; let a = 0, b = p.length; for (const x of p.matchAll(BORNE_EAU)) { if (x.index + x[0].length <= m.index) a = x.index + x[0].length; else if (x.index >= fin) { b = x.index; break; } }
    const av = p.slice(a, m.index), ap = p.slice(fin, b), nom = /^ ?(?:de |d'|du )(?!(?:toute )?la journee)(?:l'|la )?([a-z]+)/.exec(ap), deau = !!m[8] || !!nom && /^(?:eau|flotte|liquides?|boissons?)$/.test(nom[1]) && !/^ ?d.{0,4}(?:boissons? (?:iso|energ|sucr|d'|de |pour|gaz)|eau de coco)/.test(ap); if (nom && !deau) continue; // « 50 cl de coca » : un aliment
    const bu = BU.test(av), sujet = deau || EAU.test(av), jour = JOURNEE.test(av) || JOURNEE.test(ap), plus = DE_PLUS.test(av) || DE_PLUS.test(ap), ici = marques(p.slice(a, b)).M.concat(marques(p).M.filter(x => x.rel && x.i >= a && x.i < b)), // « après j'ai bu 1 litre » : après la séance dont on vient de parler
      rien = vide((av + ' ' + ap).replace(new RegExp(JOURNEE.source, 'g'), ' ').replace(CREUX_EAU, ' ')), seul = !m[5] && v >= 500 && vide(p.slice(0, m.index)) && vide(p.slice(fin)), ajout = () => { if (nom || !bu || m[5] && !(/^(?:bidon|gourde|bouteille|carafe)$/.test(m[7]) && !SUCRE.test(p) && !marques(p).M.some(x => x.rel))) return; t = t.slice(0, fin) + ' d\'eau' + t.slice(fin); p = p.slice(0, fin) + ' d\'eau' + p.slice(fin); i = fin + 6; };
    const bidon = !!m[5] && /^(?:bidon|gourde|bouteille|carafe)$/.test(m[7]) && !nom && !SUCRE.test(p), seau = bidon && !repere && (bu || que), suite = colle0 >= 0 && !nom && /^[\s,]*(?:et|plus|puis)?\s*(?:encore |aussi )?$/.test(p.slice(colle0, m.index)) && (!!m[1] || bidon); /* « j'ai bu un bidon de 750 » : de l'eau, sauf pendant une séance ou avec du sucre */
    const garder = seau || suite || (deau && !repere && (bu || que)) || (!!m[1] && !nom && !repere && que && v >= 100) || (bidon && bu && ici.length > 0 && !ici.some(x => x.rel) && rien) || (jour ? (bu || sujet || !!m[1] || plus) : seul || (!ici.some(x => x.rel) && (bu || EAU.test(av)) && (!!m[1] || sujet) && (v >= 1000 ? !ici.length : !repere)) || (bu && !nom && !!m[1] && ici.length > 0 && !ici.some(x => x.rel) && rien)); if (!garder || (!jour && v <= 1000 && ici.some(x => x.min != null) && bu && !/\b(?:avais|deja)\b/.test(av))) { ajout(); continue; } // « à 16 h j'ai bu 500 ml » : l'heure est connue, l'eau reste à sa place
    const tout = !plus && (jour || !m[5] && v >= 1000) && !(ici.length && !jour), reprend = REPRISE.test(av); eau = !eau || reprend ? { ml: v, tout, ...(jour ? { jour } : {}) } : { ...eau, ml: eau.ml + v, tout: eau.tout || tout, ...(jour ? { jour } : {}) };
    colle0 = fin; if (rien) effacer(a, b); else { const d = av.search(/\b(?:et |puis |sinon )?(?:j'ai |jai |on a )?(?:bien |aussi |encore )?(?:bu|rebu|descendu|siffle|avale)\b/), j = JOURNEE.exec(ap), k = j ? fin + j.index + j[0].length : nom ? fin + nom[0].length : fin; effacer(d < 0 ? m.index : a + d, k); }
  }
  if (eau) { const c = [0]; for (const x of p.matchAll(BORNE_EAU)) c.push(x.index, x.index + x[0].length); c.push(p.length); // « l'hydratation, je l'ai fait tout au long de la journée » : déjà compté
    for (let k = 0; k < c.length; k += 2) { const x = p.slice(c[k], c[k + 1]); if (/\b(?:eau|hydrat|journee|boire|bu)/.test(x) && !/\d/.test(x) && vide(x.replace(new RegExp(JOURNEE.source, 'g'), ' ').replace(CREUX_EAU, ' '))) effacer(c[k], c[k + 1]); } }

  /* « j'ai sauté le goûter », « ce matin rien », « ce soir je vais manger des pâtes » : le repère est noté sauté ou à venir, et ces mots disparaissent. */
  const R = marques(p), M = R.M; if (R.doute) sur = false;
  const dernierDe = (re, x) => { let r = null; for (const m of x.matchAll(new RegExp(re.source, 'g'))) r = m; return r; };
  M.forEach((x, k) => {
    if (x.rel === 'nage') return; const sep = (de, sens) => [',', ';', '\n', '. '].map(c => sens ? (y => y < 0 ? p.length : y)(p.indexOf(c, de)) : p.lastIndexOf(c, de) + 1), a = Math.max(k ? M[k - 1].j : 0, ...sep(x.i - 1)), d = x.j + /^[ ,:-]*/.exec(p.slice(x.j))[0].length, b = Math.max(d, Math.min(k < M.length - 1 ? M[k + 1].i : p.length, ...sep(d, true)));
    const ap = p.slice(d, b), av = p.slice(a, x.i); let m = TARD.exec(ap); if (m && vide(ap.slice(0, m.index))) { x.tard = true; return effacer(d, b); }
    if ((m = NON.exec(ap)) && vide(ap.slice(0, m.index))) { const q = ap.slice(m.index + m[0].length), v = q.search(SUITE), q1 = v < 0 ? q : q.slice(0, v); if (vide(q1)) x.saute = true; if (vide(q1) || relance(q1)) return effacer(d, b - q.length + q1.length); }
    if ((m = dernierDe(TARD, av))) { x.tard = true; return effacer(a + m.index, x.i); }
    if ((m = dernierDe(NON, av) || /\bpas ?$/.exec(av)) && vide(av.slice(m.index + m[0].length))) { x.saute = true; effacer(a + m.index - /(?:je n'ai |j'ai |jai |on a |j'avais )?$/.exec(av.slice(0, m.index))[0].length, x.i); }
  });
  if (TARD.test(p)) sur = false;
  for (let k = 1; k < M.length;) { const entre = p.slice(M[k - 1].j, M[k].i), f = vide(entre) && !/\n/.test(entre.trim() ? entre : '') && !/[.;]|\bet\b/.test(entre) && !(M[k - 1].saute && M[k].saute == null && (M[k].type ? M[k].type !== M[k - 1].type : M[k].min != null && M[k - 1].min == null)) ? fondre(M[k - 1], M[k]) : null; if (f) M.splice(k - 1, 2, f); else k++; }
  const finPhrase = []; for (const m of p.matchAll(/\n+|;|\.(?!\d)|\b(?:puis|ensuite)\b/g)) finPhrase.push([m.index, m.index + m[0].length]);
  /* Un nouveau verbe ouvre une nouvelle phrase. */
  for (const m of p.matchAll(VERBES)) { const d = Math.max(0, ...M.filter(x => x.j <= m.index).map(x => x.j), ...finPhrase.filter(x => x[1] <= m.index).map(x => x[1])); if (!vide(p.slice(d, m.index))) finPhrase.push([m.index, m.index, m[1] !== 'fait']); }
  for (const m of p.matchAll(PARTI)) finPhrase.push([m.index, m.index, false]);
  finPhrase.sort((a, b) => a[0] - b[0]); finPhrase.push([p.length, p.length]);

  /* Un repère ouvre ce qui suit (« à midi, des pâtes ») ou ferme ce qui précède (« des pâtes à midi »). */
  let style = null; const segs = [], neuf = x => { const s = { m: x, bouts: [] }; segs.push(s); return s; }; let cours = null, debut = 0, mange = false, cite = false, orphelin = null;
  const mettre = (s, a, b) => { // les bouts sans aliment (« je suis parti rouler ») tombent
    let i = a; const L = []; for (const m of [...p.slice(a, b).matchAll(/,(?!\d)/g), { index: b - a }]) { const j = a + m.index, x = p.slice(i, j); if (!vide(x) && !relance(x) && !muet(x)) { if (s.m.rel !== 'nage' && SEANCE.test(x)) sur = false; L.push(t.slice(i, j).trim()); } i = j + 1; }
    if (L.length) s.bouts.push(L.join(', ').replace(/^[\s,:;–-]+|[\s,:;–-]+$/g, '').replace(/^(?:et|avec|puis|alors|donc)\s+|\s+(?:et|avec|puis)$/gi, '').replace(/^(?:[^,]*?\s)??(?:j'ai|jai|j'avais|on a|je me suis)\s+(?:aussi\s+|juste\s+|(encore\s+))?(?:mang[ée]r?|bu|pris|fait|aval[ée]|grignot[ée]|oubli[ée])\s+/i, '$1').replace(/^(?:r?ajoute[rz]?|mets|oubli[ée])\s+/i, '')); };
  for (const [fin, suite, verbe] of finPhrase) {
    const ms = M.filter(x => x.i >= debut && x.i < fin); let cree = false;
    ms.forEach((x, k) => {
      const av = p.slice(k ? ms[k - 1].j : debut, x.i), ap = p.slice(x.j, k < ms.length - 1 ? ms[k + 1].i : fin), avSep = vide(av) || /(?:[,:(\n-]|\bet|\bdonc|\balors|\bj'ai (?:pris|mange|bu)) *$/.test(av), rien = vide(ap);
      let sens = x.saute || x.tard ? 'ouvre' : rien ? (vide(av) ? 'ouvre' : 'ferme') : VERBE.test(ap) || /^ ?:/.test(ap) ? 'ouvre' : /^ ?,/.test(ap) ? (avSep ? (vide(av) ? 'ouvre' : null) : 'ferme') : avSep ? 'ouvre' : null;
      if (!sens) sens = style || (vide(av) ? 'ouvre' : 'ferme'); else if (!style) style = sens; x.sens = sens; });
    /* À qui va un texte sans repère : au repas en cours ; sinon, juste après une séance citée, pendant (des gels) ou après (« puis, un bol de muesli »). */
    const pour = (i, j) => {
      const x = p.slice(i, j); if (relance(x) || !mange || !(cite || (cours && cours.m.rel === 'nage'))) return cours || (cours = neuf({})); cite = false;
      const c = R.C.concat(M.filter(y => y.rel)).filter(y => y.i < i).sort((y, z) => z.i - y.i)[0], sport = c && (c.rel === 'nage' ? 'natation' : c.sport), type = cours && cours.m.type;
      if (sport && /\b(?:gels?|bidons?|gourdes?|barres?|boisson|iso|pates? de fruits?|gommes?)\b/.test(x)) return cours = neuf({ rel: 'pendant', sport });
      if (sport && (/\b(?:puis|ensuite|apres)\s*$/.test(p.slice(0, i)) || /^\s*(?:et )?(?:puis|ensuite|apres)\b/.test(x))) return cours = neuf({ rel: 'apres', sport, type, ...(type === 'petitdej' && !cours.m.certain ? { part: 'matin' } : {}) });
      if (cours) sur = false; return cours = neuf({});
    };
    if (!ms.length) {
      const x = p.slice(debut, fin); if (relance(x) || R.C.some(c => c.i >= debut && c.i < fin)) cite = true;
      if (!vide(x)) { const seul = !segs.length && !relance(x); mettre(pour(debut, fin), debut, fin); if (seul) orphelin = segs[0]; }
    } else {
      let premier = null; if (ms[0].sens === 'ouvre' && !vide(p.slice(debut, ms[0].i))) premier = pour(debut, ms[0].i); const L = ms.map(neuf); cite = false;
      if (orphelin && ms[0].sens === 'ferme' && /^\s*et\b/.test(p.slice(debut, fin)) && !orphelin.m.type) { L[0].bouts.push(...orphelin.bouts); segs.splice(segs.indexOf(orphelin), 1); } orphelin = null; // « j'ai bu de l'eau et j'ai mangé une barre pendant le vélo »
      for (let k = 0; k <= ms.length; k++) {
        const a = k ? ms[k - 1].j : debut, b = k < ms.length ? ms[k].i : fin, g = L[k - 1], d = L[k]; if (vide(p.slice(a, b))) continue;
        if (d && d.m.sens === 'ferme') {
          if (g && g.m.sens === 'ouvre' && !g.m.saute && !g.m.tard) { sur = false; const c = Math.max(p.lastIndexOf(',', b), p.slice(a, b).lastIndexOf(' et ') + a); if (c > a) { mettre(g, a, c); mettre(d, c + 1, b); } else mettre(d, a, b); } // « à midi des pâtes et une compote à 16 h »
          else { if (g && /^ ?(?:avec|plus)\b/.test(p.slice(a, b))) sur = false; mettre(d, a, b); }
        } else if (g) mettre(g, a, b); else mettre(premier || neuf({}), a, b);
      }
      if (NON.test(p.slice(debut, fin))) sur = false; cours = L[L.length - 1];
    }
    debut = suite; mange = !!verbe;
  }

  segs.forEach((s, i) => { const a = segs[i - 1]; if (!a || s.bouts.length || s.m.saute || s.m.tard || s.m.rel || !(s.m.type || s.m.min != null) || !a.bouts.length || a.m.type || a.m.rel || a.m.min != null) return; const z = Math.max(0, p.lastIndexOf('.', s.m.i)); if (/\b(?:ca|cela|tout|c'etait|c'est)\b/.test(p.slice(Math.max(z, s.m.i - 40), s.m.j + 12))) a.m = { ...s.m }; });
  const repas = [];
  for (const s of segs) {
    const x = s.m, tx = s.bouts.join(', '); if (x.tard) { if (tx) sur = false; continue; }
    if (x.rel === 'nage' && (/\d{2}/.test(tx) || !tx)) { if (!tx) continue; const l = trouver({ sport: 'natation' }); if (l.length === 1) nages.push({ seance: l[0].id, texte: tx }); else sur = false; continue; }
    if (x.rel === 'nage') { x.rel = 'apres'; x.sport = 'natation'; sur = false; } // rien de nagé là-dedans : sans doute mangé après
    const seance = x.rel ? trouver(x, true) : [], une = seance.length === 1 ? seance[0] : null, prevue = une && x.rel !== 'pendant' && x.min != null && Math.abs(x.min - une.debut) <= 45, r = { type: x.type || null, hm: x.min != null && !prevue ? hm(x.min) : null, dite: x.min != null, jour: o.veille ? 0 : x.jour || 0, seance: null, rel: x.rel, texte: tx, ...(!x.certain && x.rel !== 'pendant' && (x.rel || x.type !== 'petitdej') ? { libre: true } : {}) }; /* libre : aucun repas n'est nommé, une boisson seule n'en est pas un */ // « avant le vélo de 14 h » : l'heure du vélo
    if (/\b(?:avant|apres|pendant)\b/.test(plat(tx))) sur = false;
    if (x.rel === 'pendant') { r.type = 'pendant'; r.seance = une ? une.id : null; if (!une) r.choix = seance.map(y => y.id); r.hm = null; r.dite = true; }
    else {
      if (x.rel && une && !r.hm) { r.hm = hm(x.rel === 'avant' ? une.debut - (x.juste ? 15 : 45) : une.fin + 15); r.dite = true; } else if (x.rel && !une && !x.type) sur = false;
      if (r.hm && !x.certain) { const n = +r.hm.slice(0, 2) * 60 + +r.hm.slice(3); let m = momentDe(n, o.H); if (x.rel && !x.type && enCas(tx)) m = m === 'dejeuner' ? 'collation' : m === 'diner' ? 'gouter' : m; r.type = x.type === 'petitdej' && m === 'collation' && n < 600 ? 'petitdej' : m; }
    }
    if (r.type === 'pendant' && une) { const d = une.fin - une.debut; r.texte = r.texte.replace(/\b(une?|\d+) ([a-zà-ÿ' ]{3,40}?) (?:toutes? les (\d{1,3}) ?(?:min(?:utes?)?|mn)|toutes? les (?:(demi)[- ])?heures?|par heure|(?:à |a )?chaque (?:(demi)[- ])?heure)/gi, (y, q, quoi, min, d1, d2) => { const pas = min ? +min : d1 || d2 ? 30 : 60, par = /par heure/i.test(y); return (+q || 1) * Math.max(1, par ? Math.round(d / 60) : Math.ceil(d / pas) - 1) + ' ' + quoi; }); } // le compte d'après la durée de la séance
    if (x.i != null) { const d = Math.max(p.lastIndexOf('\n', x.i), p.lastIndexOf('.', x.i)) + 1, f = p.slice(x.i).search(/[.\n]/); if (/\b(?:en fait|finalement|plutot|au lieu|me suis trompe)\b/.test(p.slice(d, f < 0 ? p.length : x.i + f))) r.corrige = true; }
    if (x.saute && !tx) r.saute = true; if (!r.texte && !r.saute) { if (r.dite && x.type && !x.rel && /\b(?:c'etait|en fait|plutot|finalement)\b/.test(p)) { r.heure = true; repas.push(r); } continue; }
    const deja = repas.find(y => y.type === r.type && y.jour === r.jour && y.seance === r.seance && !y.saute && !r.saute && (y.hm === r.hm || !y.hm || !r.hm)); // la suite du même repas
    if (deja && r.type) { delete deja.heure; if (r.texte && deja.texte && r.type !== 'pendant' && (!r.hm || r.hm === deja.hm)) (deja.suites ||= []).push(r.texte); else deja.texte += (deja.texte ? ', ' : '') + r.texte; /* redit plus loin dans le récit : fusion.js en tient compte */ if (!deja.hm) { deja.hm = r.hm; deja.dite = r.dite; } } else repas.push(r);
  }
  recopier(repas);
  const tot = !repas.some(r => r.type === 'petitdej' && !r.jour) && repas.find(r => r.type === 'collation' && !r.jour && !r.rel && r.hm && r.hm < '10:00'); if (tot) tot.type = 'petitdej'; for (const r of repas) delete r.rel; // « à 9 h 30, deux croissants », sans rien avant
  const vecu = morceaux.sensations.length || Object.keys(morceaux.roles).length; if (!repas.length && !ressentis.length && !nages.length && !eau && !vecu) sur = false;
  /* Dite avec une pesée au retour, sans parler de la journée ni d'un repas, l'eau est celle de la séance : c'est elle qui donne la sueur. */
  const retour = pesees.find(x => x.quand === 'apres' || x.quand === 'perte'); if (retour && eau && !eau.jour && !repas.length && !pesees.some(x => x.quand === 'bu')) { pesees.push({ quand: 'bu', kg: eau.ml, jour: retour.jour, sport: retour.sport, chaleur: false }); eau = null; }
  if ((pesees.length || nat || annulees.length) && !repas.length && !brut.trim()) sur = true; return { repas, ressentis, nages, eau, sur, roles: morceaux.roles, sensations: morceaux.sensations, pesees, natation: nat, annulees: [...new Set(annulees)] };
}

racine.Journee = { lire, chiffrer, momentDe, modeles };
})(typeof globalThis !== 'undefined' ? globalThis : window);
