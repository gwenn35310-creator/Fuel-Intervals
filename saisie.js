/* saisie.js : comprend tout de suite une liste simple (« 250 g de pâtes cuites, 2 yaourts, un café »),
   passe un aliment de son poids cuit à son poids cru, et range les produits créés par l'athlète.
   Ce qui n'est pas reconnu avec certitude est laissé à Claude. Aucun accès à la page ici. */
(function (racine) {
'use strict';
const plat = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'oe').toLowerCase().replace(/[’`´]/g, '\'');
const nombre = v => { const x = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? x : null; };

/* ───────── Cuit ou cru ─────────
   Paires de la table Ciqual 2025 : même aliment, une fois cuit, une fois cru (ou sec). */
const PAIRES = [
  ['9811', '9810'], ['9871', '9870'], ['9824', '9874'], ['9816', '9815'], ['9822', '9821'], ['9104', '9100'], ['9105', '9101'], ['9125', '9119'], ['9124', '9119'], ['9103', '9102'], ['9110', '9109'], ['9111', '9108'],
  ['9683', '9610'], ['9341', '9340'], ['9691', '9690'], ['9322', '9321'], ['9901', '9900'], ['9903', '9902'], ['4003', '4008'], ['4026', '4008'], ['4102', '4101'],
  ['20360', '20359', 'sec'], ['20587', '20585', 'sec'], ['20589', '20535', 'sec'], ['20507', '20516', 'sec'], ['20503', '20525', 'sec'], ['20502', '20501', 'sec'], ['20506', '20515', 'sec'],
  ['36018', '36017'], ['36006', '36024'], ['36308', '36304'], ['36306', '36304'], ['6251', '6250'], ['6253', '6252'], ['6255', '6254'], ['6257', '6256'], ['6207', '6206'], ['6110', '6111'], ['6211', '6212'], ['6205', '6204'], ['6161', '6160'],
  ['28203', '28204'], ['28105', '28104'], ['28101', '28100'], ['25996', '26036'], ['26230', '26036'], ['26038', '26036'], ['26229', '26036'], ['25997', '26043'], ['26023', '26043'], ['26025', '26043'], ['26192', '26129'], ['26015', '26134'], ['26120', '26044'], ['26041', '26053'], ['27014', '27009']
];
const SEC = /^(9|205|20360)/; // pâtes, riz, céréales, légumes secs : le poids double ou triple à la cuisson
const versCru = new Map(PAIRES.map(p => [p[0], p])), versCuit = new Map(); for (const p of PAIRES) if (!versCuit.has(p[1])) versCuit.set(p[1], p);
/* La paire d'une ligne du journal, ou null : { cuit, cru, mot, etat }. « de » garde la version cuite d'origine (four, eau…). */
function paire(ligne) {
  if (!ligne || ligne.src !== 'ciqual') return null;
  const c = String(ligne.code), p = versCru.get(c) || (ligne.de && versCru.get(String(ligne.de))) || versCuit.get(c); if (!p) return null;
  return { cuit: p[0], cru: p[1], mot: p[2] || 'cru', etat: c === p[1] ? 'cru' : 'cuit' };
}
/* Combien pèse, dans l'autre état, la même quantité de nourriture : les glucides (ou les protéines) ne bougent pas à la cuisson. */
function equivalent(vDe, vVers, g) {
  const n = vDe[1] > 5 && vVers[1] > 5 ? 1 : 3; if (!(vVers[n] > 0) || !(vDe[n] > 0)) return null;
  const x = g * vDe[n] / vVers[n]; return x >= 100 ? Math.round(x / 10) * 10 : Math.round(x / 5) * 5;
}

/* ───────── Lire une liste tapée ou dictée ───────── */
const CHIFFRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, cents: 100 };
const MOTNB = '(?:' + Object.keys(CHIFFRES).sort((a, b) => b.length - a.length).join('|') + ')', EN_LETTRES = new RegExp('^' + MOTNB + '(?:[ -](?:et[ -](?=une?\\b|onze))?' + MOTNB + ')*(?= |$|-)');
/* « deux cent cinquante » → 250, « quatre-vingt-dix » → 90 */
function enChiffres(s) { let t = 0, c = 0; for (const m of s.split(/[ -]/)) { if (m === 'et') continue; const v = CHIFFRES[m]; if (v === 100) { t += (c || 1) * 100; c = 0; } else if (v === 20 && c === 4) c = 80; else c += v; } return t + c; }
const UNITES = [ // [motif, facteur en grammes ou nom d'une portion de la table, vrai pour un volume]
  [/^(kilogrammes?|kilos?|kg)\b/, 1000], [/^(grammes?|gr|g)\b/, 1], [/^(millilitres?|ml)\b/, 1, true], [/^(centilitres?|cl)\b/, 10, true], [/^(litres?|l)\b/, 1000, true],
  [/^(cuilleres?|cuillers?|cuilleree?s?|c\.?) ?a ?(soupe|s\.?)\b\.?/, 'c. à soupe'], [/^(cas|cs)\b/, 'c. à soupe'], [/^(cuilleres?|cuillers?|c\.?) ?a ?(cafe|c\.?)\b\.?/, 'c. à café'], [/^(cac|cc)\b/, 'c. à café'], [/^(cuilleres?|cuillers?|cuilleree?s?)\b/, 'c. à soupe'],
  [/^(plats?|platees?|platrees?|assiettees?|gamelles?|poelees?|barquettes?|reste)\b/, 'assiette'], [/^(bouts?|morceaux?)\b/, 'morceau'], ...['tranche', 'bol', 'verre', 'assiette', 'pot', 'part', 'poignee', 'tasse', 'mug', 'boite', 'pave', 'filet', 'gourde', 'carre', 'portion', 'morceau', 'canette', 'bouteille', 'boule', 'cuisse', 'escalope', 'louche', 'pinte', 'dose', 'grappe', 'gousse', 'bidon', 'rondelle', 'sachet'].map(m => [new RegExp('^' + m + (m.endsWith('eau') ? 'x?' : 's?') + '\\b'), m])
];
/* Poids des cuillères et portions quand l'aliment n'en a pas dans la table. */
const DEFAUT = { 'c. à soupe': 15, 'c. à café': 5, tranche: 30, verre: 200, bol: 250, tasse: 120, mug: 250, poignee: 30, morceau: 35 };
/* Un mot courant désigne un aliment précis. */
const MOTS = { pain: '7001', baguette: '7001', 'pain blanc': '7001', tartine: '7001', fromage: '12115', gruyere: '12115', 'fromage rape': '12118', gruyererape: '12118', lait: '19041', yaourt: '19593', yahourt: '19593', yaourts: '19593', skyr: '19724', 'fromage blanc': '19646', riz: '9104', 'riz blanc': '9104', basmati: '9125',
  pates: '9811', pate: '9811', spaghetti: '9811', spaghettis: '9811', coquillettes: '9811', penne: '9811', macaroni: '9811', macaronis: '9811', tagliatelles: '9811', tagliatelle: '9811', fusilli: '9811', farfalle: '9811', torsades: '9811', 'pates completes': '9871', nouilles: '9811',
  semoule: '9683', couscous: '9683', quinoa: '9341', boulgour: '9691', ble: '9081', ebly: '9081', 'pomme de terre': '4003', 'pommes de terre': '4003', patates: '4003', patate: '4003', 'patate douce': '4102', 'patates douces': '4102', puree: '4018', frites: '4030', lentilles: '20360', 'pois chiches': '20507', mais: '20066',
  poulet: '36018', 'blanc de poulet': '36018', 'filet de poulet': '36018', 'escalope de poulet': '36018', dinde: '36308', 'steak hache': '6251', steak: '6251', 'viande hachee': '6251', boeuf: '6251', jambon: '28900', saumon: '25996', 'pave de saumon': '25996', thon: '26039', cabillaud: '25997', colin: '25997', crevettes: '10007', tofu: '20904',
  oeuf: '22010', oeufs: '22010', omelette: '22500', 'oeufs au plat': '22505', 'oeuf au plat': '22505', 'oeufs durs': '22010', huile: '17270', 'huile d\'olive': '17270', beurre: '16400', margarine: '16400', creme: '19431', 'creme fraiche': '19410', confiture: '31024', miel: '31008', sucre: '31016', nutella: '31032', 'pate a tartiner': '31032', 'beurre de cacahuete': '15202', 'beurre de cacahuetes': '15202',
  cafe: '18004', the: '18020', eau: '18066', coca: '18018', 'jus d\'orange': '2070', 'jus de pomme': '2074', 'jus de raisin': '2016', biere: '5010', vin: '5214', salade: '25604', tomate: '20276', tomates: '20276', concombre: '20019', carottes: '20353', 'carottes rapees': '20009', brocoli: '20351', brocolis: '20351', courgette: '20021', courgettes: '20021', 'haricots verts': '20030', epinards: '20027', champignons: '20102', 'petits pois': '20326', soupe: '25903', ratatouille: '25018',
  chocolat: '31005', 'chocolat noir': '31005', banane: '13005', bananes: '13005', pomme: '13039', pommes: '13039', orange: '13034', clementine: '13024', clementines: '13024', mandarine: '13024', mandarines: '13024', poire: '13037', kiwi: '13021', kiwis: '13021', raisin: '13395', mangue: '13025', ananas: '13002', compote: '13187', dattes: '13011', amandes: '15000', noix: '15005', 'noix de cajou': '15054', noisettes: '15004', cacahuetes: '15053', avocat: '13004', houmous: '25621',
  avoine: '32140', 'flocons d\'avoine': '32140', porridge: '32140', muesli: '32113', cereales: '32005', 'corn flakes': '32005', 'barre de cereales': '31113', 'barres de cereales': '31113', 'pate de fruits': '31014', 'pates de fruits': '31014', 'galette de riz': '7352', 'galettes de riz': '7352', kebab: '25429', burger: '25413', hamburger: '25413', cheeseburger: '25414', 'lait d\'avoine': '18899', 'lait de soja': '18900', 'lait entier': '19023', 'eau petillante': '18066', 'eau gazeuse': '18066', escalope: '36308', croissant: '7620', croissants: '7620', 'pain au chocolat': '7730', 'pains au chocolat': '7730', chocolatine: '7730', brioche: '7740', biscottes: '7300', crepe: '23799', crepes: '23799', 'pain d\'epices': '23200', 'pain complet': '7110', 'pain de mie': '7200', cookie: '24684', cookies: '24684', pizza: '25516', ketchup: '11008', mayonnaise: '11054', 'sauce tomate': '11107', pesto: '11179', comte: '12110', emmental: '12115', camembert: '12001', mozzarella: '19590', parmesan: '12120', feta: '12066', chevre: '12812',
  granola: '32145', 'petit suisse': '19664', 'petits suisses': '19664', truite: '27006', maquereau: '26019', 'roti de porc': '28301', magret: '36205', 'magret de canard': '36205', moules: '10013', raviolis: '25216', ravioli: '25216', tortellinis: '25216', 'nouilles chinoises': '9085', 'nouilles asiatiques': '9085', bagel: '7258', bagels: '7258', far: '23121', 'far breton': '23121', 'kouign amann': '23122', 'kouign-amann': '23122', tarte: '23479', 'tarte aux fruits': '23479', falafel: '25590', falafels: '25590', 'lait d\'amande': '18110', 'lait d\'amandes': '18110', 'fruits rouges': '13997', pistaches: '15044',
  'tomate cerise': '20276', 'tomates cerise': '20276', 'tomates cerises': '20276', cerise: '13008', cerises: '13008', nectarine: '13399', nectarines: '13399', brugnon: '13399', prune: '13100', prunes: '13100', litchis: '13023', figue: '13012', figues: '13012', 'noix de coco': '15006', marrons: '15020', chataignes: '15020', radis: '20045', oignon: '20322', oignons: '20322', cornichons: '11004', olives: '13184', 'cafe au lait': '18151', 'cafe latte': '18151', latte: '18151', cappuccino: '18151', capuccino: '18151', cappucino: '18151', 'cafe creme': '18151', expresso: '18004', espresso: '18004',
  'lait au chocolat': '18104', 'lait chocolat': '18104', 'lait chocolate': '18104', 'chocolat chaud': '18104', 'salade composee': '25669', 'salade cesar': '25669', 'salade de pates': '26282', 'crepe complete': '25562', 'red bull': '18352', redbull: '18352', monster: '18352', 'the glace': '18075', 'ice tea': '18075', 'ice-tea': '18075', icetea: '18075', 'chocolat blanc': '31010', gateau: '23000', gateaux: '23000', piemontaise: '25609', 'salade piemontaise': '25609', 'pain aux noix': '7255', 'pain aux graines': '7255', 'pain au levain': '7100', fruit: '13999', fruits: '13999', gratin: '25056', 'gratin de legumes': '25238', 'gratin de courgettes': '25238', 'gratin de courgette': '25238', 'gratin de chou-fleur': '25238', 'gratin de chou fleur': '25238', 'gratin de brocolis': '25238', 'gratin de brocoli': '25238', 'gratin d\'aubergines': '25238', 'gratin de potiron': '25238', 'gratin de pates': '25122', legumes: '20499', 'legumes cuits': '20499', crudites: '25616', 'pates bolo': '25085', 'pates bolognaise': '25085', 'puree d\'amande': '15000', 'puree d\'amandes': '15000', 'puree de noisette': '15004', 'puree de noisettes': '15004', 'puree de cacahuete': '15202', 'puree de cacahuetes': '15202', bolognaise: '11114', 'sauce bolognaise': '11114', bolo: '11114', tajine: '25204', blanquette: '25001', bourguignon: '25033', 'boeuf bourguignon': '25033', eclair: '23477', 'coca zero': '18060', 'coca light': '18060', 'cola zero': '18060', 'pepsi max': '18060', pepsi: '18018', tisane: '18022', infusion: '18022', 'the vert': '18020', 'jus de fruits': '2035', 'jus de fruit': '2035', 'jus multifruits': '2035', jus: '2035', guacamole: '25620', aubergine: '20002', aubergines: '20002', asperges: '20349', poireau: '20327', poireaux: '20327', butternut: '20292', courge: '20292', potiron: '20292', potimarron: '20292', endives: '20316', 'haricots blancs': '20502', merguez: '30155', 'poisson pane': '26030', nuggets: '36027', boulettes: '25163', 'cote de porc': '28101', gigot: '21503', entrecote: '6100', bavette: '6211', bacon: '28727', saucisson: '30300', rillettes: '8000', dorade: '27031', daurade: '27031', surimi: '26046',
  'oeufs brouilles': '22502', 'blanc d\'oeuf': '22008', 'blancs d\'oeufs': '22008', 'blancs d\'oeuf': '22008', roquefort: '12500', cassonade: '31017', smoothie: '2500', palet: '24049', palets: '24049', 'palet breton': '24049', 'palets bretons': '24049', 'galette bretonne': '24049', 'galettes bretonnes': '24049', sable: '24049', sables: '24049', galette: '23801', galettes: '23801', 'galette de ble noir': '23801', 'galette complete': '25562', 'crepe au nutella': '23821', 'crepes au nutella': '23821', 'crepe nutella': '23821', potage: '25903', veloute: '25903', 'pizza 4 fromages': '25516', 'pizza quatre fromages': '25516', poisson: '25997', 'poisson blanc': '25997', saucisse: '30011', saucisses: '30011', viande: '6251', 'eau de coco': '18011', 'lait de coco': '18041', fromages: '12115' };
/* Deux aliments sous un seul nom. */
const COMPOSES = { 'galette saucisse': [['23801', 90], ['30011', 110]], 'galettes saucisse': [['23801', 90], ['30011', 110]], 'galettes saucisses': [['23801', 90], ['30011', 110]], 'galette saucisse fromage': [['23801', 90], ['30011', 110], ['12118', 30]], raclette: [['12749', 200], ['4003', 300], ['28900', 80]] };
/* Ce qu'on met sur une tartine : code et grammes pour une tartine. */
const DESSUS = { 'beurre de cacahuetes': ['15202', 15], 'beurre de cacahuete': ['15202', 15], 'pate a tartiner': ['31032', 15], nutella: ['31032', 15], confiture: ['31024', 15], miel: ['31008', 10], beurrees: ['16400', 8], beurree: ['16400', 8], beurre: ['16400', 8], fromage: ['12115', 20], jambon: ['28900', 20], avocat: ['13004', 40], houmous: ['25621', 25] };

const sansArticle = s => s.replace(/^(?:(?:un peu de|un peu d'|de la|a la|du|des|de|les?|la|aux?)\s+|(?:de l'|a l'|un peu d'|d'|l')\s*)+/, '').trim();
function mesurer(s) { // « 250 g de pâtes » → quantité, unité, reste
  let n = null, u = null, vol = false, r = s, m;
  const demi = () => { if ((m = r.match(/^et demie?\b\s*/))) { n += 0.5; r = r.slice(m[0].length); } };
  if ((m = r.match(/^(\d+) ?[x×] ?(\d+(?:[.,]\d+)?) ?(?=(?:kg|g|gr|ml|cl)\b)/))) { n = +m[1] * nombre(m[2]); r = r.slice(m[0].length); }
  else if ((m = r.match(/^(\d+(?:[.,]\d+)?)\s*(?:\/|sur)\s*(\d+)\s*/)) && +m[2]) { n = nombre(m[1]) / +m[2]; r = r.slice(m[0].length); }
  else if ((m = r.match(/^(\d+(?:[.,]\d+)?)\s*(?:[x×]\s)?\s*/))) { n = nombre(m[1]); r = r.slice(m[0].length); demi(); }
  else if ((m = r.match(/^(?:une? )?(?:demie?|moitie de|moitie d')(?=[ -]|$|\w)[ -]*/)) && !/^demi-?ecreme/.test(r)) { n = 0.5; r = r.slice(m[0].length); }
  else if ((m = r.match(/^un quart (?:de |d')/))) { n = 0.25; r = r.slice(m[0].length); }
  else if ((m = r.match(EN_LETTRES))) { n = enChiffres(m[0]); r = r.slice(m[0].length).replace(/^[ -]+/, ''); demi(); }
  r = r.replace(/^(petite?s?|minuscules?|grande?s?|gros(?:se)?s?|enormes?|immenses?|bon(?:ne)?s?|belles?|beaux?)\s+/, x => (u = u || {}, u.taille = /^(petit|minus)/.test(x) ? 'petit' : /^(grand|gros|enorme|immense)/.test(x) ? 'gros' : '', ''));
  const taille = u && u.taille; u = null;
  if ((m = r.match(/ et demie?$/)) && n != null) { n += 0.5; r = r.slice(0, m.index); }
  if (!MOTS[r.trim()]) for (const [re, f, v] of UNITES) if ((m = r.match(re))) { if (typeof f === 'number' && n == null) break; u = f; vol = !!v; r = r.slice(m[0].length).trim(); break; }
  return { n, u, vol, taille: taille || '', reste: r.trim() };
}
/* Renvoie { bouts, lignes, inconnus, choix }. Une liste n'est « comprise » que si inconnus et choix sont vides.
   choix : « 2 gels maurten » quand la marque a plusieurs gels → { i, texte, n, options: [[aliment, quantité]…] }. */
const NETTOYER = [
  [/[’`´]/g, '\''], [/(\d),(\d)/g, '$1.$2'], [/(\d) ?%/g, '$1 %'], [/(j'ai|jai|j'avais|on a|on avait|je me suis) (?:aussi |juste |encore |bien )?(mang[ée]r?|bu|pris|fait|aval[ée]|grignot[ée]|repris|ajout[ée])(?=\s|$)/gi, ' '],
  [/(^|[\s,;])(ce matin|ce midi|ce soir|[aà] midi|hier soir|au petit[- ]d[eé]j(?:euner)?|au d[eé]jeuner|au d[iî]ner|au go[uû]ter|en dessert|en entr[eé]e|puis|ensuite|environ|[aà] peu pr[eè]s|voil[aà]|euh|pendant la s[eé]ance)(?=[\s,;.]|$)/gi, '$1,'],
  [/(^|[\s,;])(je dirais|je pense|on va dire|disons|on dira|peut-[eê]tre|un truc comme|quelque chose comme|en gros|genre|quoi|du coup|en tout|facile|sans doute|normalement|(?:bah |ben )?[eé]coute|bah|ben|bon|hein|ouais|voil[aà]|tu vois|tu sais|franchement|honn[eê]tement|sinon|(?:au|du) (?:resto|restaurant|self|boulot|bureau|fast[- ]?food|mcdo)|[aà] la (?:cantine|maison|boulangerie)|chez (?:moi|nous|mes parents|des amis|un pote|une amie|un ami)|(?:mais )?(?:j'ai |je l'ai |je les ai )?pas pes[ée]e?s?|(?:mais )?je (?:ne )?sais (?:pas|plus)(?: trop)?(?: combien| la quantit[ée])?|au (?:milieu|d[ée]but)|[aà] la (?:fin|moiti[ée])|[aà] mi[- ]parcours|en route)(?=[\s,;.]|$)/gi, '$1'],
  [/\bshakers? (?:de |d'|[aà] la |aux? )?(?:whey|prot[ée]in[a-zé]*)(?: (?:whey|prot[ée]in[a-zé]*))?/gi, 'dose de whey'],
  [/([a-zà-ÿ]{3,}) (?:fait(?:e|s|es)? )?maison(?=[\s,;.]|$)/gi, (x, m) => /^(?:bidon|boisson|la)s?$/i.test(m) ? x : m],
  [/((?:gourde|bidon|bouteille|shaker)s? (?:de )?)(\d{3})(?: ?ml| millilitres)?,?(?: (?:avec|remplie? de|rempli d'|de|d'|contenant))* ?(?:de la |de l'|du |des )?(?=boisson|iso|maurten|eau\b|sirop|jus|malto|poudre)/gi, '$1$2 ml de '], [/(?:une? )?omelette (?:de|avec|[aà]) (\d+|deux|trois|quatre|cinq|six) (?:oe|œ)ufs?/gi, (x, n) => 55 * (+n || CHIFFRES[n.toLowerCase()]) + ' g d\'omelette'],
  [/\bc\. ?[aà] ?(soupe|caf[eé]|s\.?|c\.?)(?=[\s,]|$)/gi, (x, y) => 'c a ' + (/^s/i.test(y) ? 'soupe' : 'cafe')], [/\b(vingt|trente|quarante|cinquante|soixante) et (une?|onze)\b/gi, '$1-et-$2'], [/[ \t]+/g, ' ']
];
function comprendre(texte, alim, perso = [], usuels = {}) {
  let t = String(texte); for (const [re, par] of NETTOYER) t = t.replace(re, par);
  const bouts = t.split(/\s*(?:[,;+\n•]|\.(?!\d)|\s(?:et(?! demie?\b)|avec|plus|ainsi que)\s)\s*/i).map(x => x.replace(/^[-–*\s]+/, '').replace(/^(?:(?:et|avec|puis|plus|aussi|donc|alors|sinon)\s+)+/i, '').trim()).filter(x => x && !/^(?:et|avec|puis|avant|apr[eè]s|ensuite|aussi|alors|donc|l[aà]|j'ai|j'avais|j'ai aussi|vers|[aà])$/i.test(x))
    .reduce((l, x) => { const d = l[l.length - 1], poids = /\d ?(?:g|gr|grammes?|kg|ml|cl|l)\b/i; if (d && !poids.test(d) && /^(?:soit |environ )?\d+(?:[.,]\d+)? ?(?:g|gr|grammes?|kg|ml|cl)(?: (?:cuite?s?|crue?s?|secs?|s[eè]ches?))?$/i.test(x)) l[l.length - 1] = d + ' ' + x; else l.push(x); return l; }, []), lignes = [], inconnus = [], choix = []; // « un gros plat de pâtes, 300 g cuites »
  let nT = 0; const L = []; // nombre de tartines, pour doser ce qu'on met dessus
  const lire = (b, essai) => { // une ligne, deux, un choix, ou null
    const pb = plat(b); if (NEGLIGE.test(pb)) return { lignes: [] }; const t = tartines(pb, alim, perso, nT); if (t) { if (t.n != null && !essai) nT = t.n; return t; } const c = COMPOSES[sansArticle(pb).replace(/^(?:une?|\d+) /, '')], k = c && mesurer(sansArticle(pb)).n || 1;
    if (c) return { lignes: c.map(([x, g]) => ({ ...alim.ligne(alim.un('ciqual', x), Math.round(g * k)), estime: true })) }; const l = un(pb, alim, perso, usuels); if (!essai) { const tr = pb.match(/^(\d+|[a-z]+) (?:tranches? de pain|toasts?)\b/); nT = tr ? +tr[1] || CHIFFRES[tr[1]] || 0 : 0; } return l && l.options ? { choix: l } : l ? { lignes: [l] } : null;
  }, note = x => { const r = lire(x, true); return !r ? 0 : r.choix ? 2 : 1; };
  for (const b of bouts) {
    let r = lire(b); for (const x of r ? [b] : eclater(b, note)) { if (x !== b) r = lire(x); L.push(x); if (!r) inconnus.push(x); else if (r.choix) choix.push({ i: L.length - 1, texte: x, ...r.choix }); else lignes.push(...r.lignes); } }
  const pese = x => lignes.some(y => y !== x && !y.estime && y.src === x.src && y.code === x.code); // « porridge, 80 g de flocons d'avoine » : une seule fois
  return { bouts: L, lignes: lignes.filter(x => !x.estime || !pese(x)), inconnus, choix };
}
/* Dicté sans virgules : « 50 g de muesli 150 g de fromage blanc un kiwi ». On coupe devant une quantité, un article, ou le mot
   qui suit une quantité, et on garde le découpage qui laisse le moins de mots inconnus. lit(x) rend 1 (aliment), 2 (à choisir) ou 0. */
const POIDS = /^(?:kg|g|gr|grammes?|ml|cl|l|litres?|millilitres?|centilitres?)$/, COLLE = /^\d+(?:[.,]\d+)?(?:kg|g|gr|ml|cl|l)$/, NB1 = new RegExp('^(?:\\d.*|' + MOTNB + ')$'), BASES = /\b(?:pates?|riz|semoule|quinoa|boulgour|gnocchis?|puree|crepes?|galettes?|omelette|salade|porridge|yaourts?|skyr|fromage blanc|avoine|poulet|dinde|saumon|thon|steak|escalope|oeufs?|tofu|lentilles|poisson|cabillaud)\b/;
const PARFUME = /^(?:compotes?|yaourts?|yahourts?|smoothies?|glaces?|sorbets?|tartes?|gateaux?|cakes?|muffins?|cookies?|crepes?|jus|sirops?|soupes?|veloutes?|potages?|barres?|gels?|boissons?|cremes?|mousses?|flans?|biscuits?|brioches?|laits?|thes?|eaux?|chocolats?|bonbons?|pizzas?|quiches?|sandwichs?|wraps?|burgers?|sauces?|gratins?|purees?|poudre|whey|shakers?|bidons?|gourdes?|confitures?|galettes?|raviolis?|lasagnes?)$/;
/* Des goûts et des épices : rien à compter. */
const NEGLIGE = /^(?:(?:un peu |une pincee |des |du |de |de la |d'|au |aux |a la |a l'|et )*(?:sel|poivre|curry|epices|herbes(?: de provence)?|ail|persil|basilic|cannelle|paprika|curcuma|cumin|thym|ciboulette|coriandre|menthe|moutarde|vinaigre|glacons?|vapeur|maison|nature|bio)\b ?)+$/;
function eclater(b, lit) {
  const W = b.split(' '), n = W.length, V = W.map(plat); if (n < 2 || n > 45) return [b];
  const coupe = k => { // prix d'une coupe avant le mot k, ou null
    const m = V[k], a = V[k - 1], suite = V.slice(k, k + 3).join(' '); if (/^(?:de|d'|du|des|a|au|aux|et|environ|sur|x|fois|c|la|les?|une?|en|sans|avec)$/.test(a) || /['-]$/.test(a)) return null;
    if (NB1.test(m)) return NB1.test(a) && !COLLE.test(a) || (/^%/.test(V[k + 1] || '')) ? null : 0.1; if (/^(?:des|du|quelques)$/.test(m) || /^(?:de la |de l'|un peu de|la moitie )/.test(suite)) return 0.12;
    if ((POIDS.test(a) && NB1.test(V[k - 2] || '') || COLLE.test(a)) && !/^(?:de|d'.*|du|des|cuite?s?|crue?s?|secs?|seches?|environ)$/.test(m)) return 0.15;
    if ((/^(?:au|aux)$/.test(m) || /^a la /.test(suite)) && BASES.test(V.slice(0, k).join(' '))) return 0.5; return /^(?:cuite?s?|crue?s?|secs?|seches?|de|d'.*|a|au|aux|sans|en|pour)$/.test(m) ? null : 1;
  }, colle = k => (/^pains?$/.test(V[k - 1]) && /^(?:noix|raisins?|cereales?|seigle|campagne|complete?s?|mais|epeautre|levain|graines?|figues?|olives?|lait|chocolat|epices|mie|pita|burger|suedois)$/.test(V[k])) || PARFUME.test(V[k - 1]) || (k > 1 && PARFUME.test(V[k - 2]) && !NB1.test(V[k - 1])), prix = W.map((_, k) => k ? coupe(k) : 0), vus = new Map(), voir = (i, j) => { const c = i * 64 + j; if (!vus.has(c)) vus.set(c, lit(W.slice(i, j).join(' '))); return vus.get(c); };
  /* libre : on s'autorise à couper partout (« riz poulet courgettes »), mais seulement si tout est alors compris. */
  const chercher = libre => { const B = [{ c: 0, k: -1 }]; for (let j = 1; j <= n; j++) { B[j] = { c: Infinity }; if (j < n && (prix[j] == null || (prix[j] >= 1 && (!libre || colle(j))))) continue; for (let i = Math.max(0, j - 12); i < j; i++) { if (!isFinite(B[i].c)) continue; const v = voir(i, j), c = B[i].c + (i ? prix[i] : 0) + (v === 1 || (v === 2 && !libre) ? 0 : libre ? Infinity : 10 + j - i); if (c < B[j].c) B[j] = { c, k: i }; } } if (!isFinite(B[n].c)) return null; const L = []; for (let j = n; j > 0; j = B[j].k) L.unshift(W.slice(B[j].k, j).join(' ')); return { L, c: B[n].c }; };
  const d = chercher(false); if (d && d.c < 10) return d.L; const f = n <= 8 && chercher(true); if (f) return f.L; return d && d.L.length > 1 && d.c < 10 + n ? d.L : [b];
}
/* « 2 tartines beurre confiture », puis « et du miel » : du pain et ce qui va dessus. Rend null si autre chose est nommé. */
function tartines(b, alim, perso, nT) {
  const m = b.match(/^(?:(.+?) )?(petites? |grandes? |grosses? )?tartines?\b(.*)$/), dose = (k, n) => { const a = alim.un('ciqual', DESSUS[k][0]); return a && { ...alim.ligne(a, Math.round(DESSUS[k][1] * n)), estime: true }; };
  if (!m) { const k = sansArticle(b); return nT && DESSUS[k] ? { lignes: [dose(k, nT)].filter(Boolean) } : null; }
  const n = m[1] ? mesurer(m[1]) : { n: 1, reste: '' }; if (!(n.n > 0) || n.u || n.reste) return null;
  let r = ' ' + m[3].replace(/[()\/&]/g, ' ') + ' ', pain = null; const sur = []; r = r.replace(/ (?:de |au )?(pain (?:complet|de mie|de campagne|aux cereales|blanc)|baguette|pain)(?= )/, (x, p) => { pain = trouver(p === 'pain' ? 'pain blanc' : p, alim, perso); return ' '; });
  for (const k in DESSUS) if (r.includes(' ' + k + ' ') || r.includes('\'' + k + ' ')) { r = r.replace(k, ' '); sur.push(k); } if (/[a-z0-9]/.test(r.replace(/\b(?:de|du|des|la|le|les|au|aux|a|l|d|avec|et|un peu)\b/g, ' '))) return null;
  const p = pain || alim.un('ciqual', '7001'); return p ? { n: n.n, lignes: [{ ...alim.ligne(p, Math.round(35 * n.n * (/petit/.test(m[2] || '') ? 0.75 : m[2] ? 1.4 : 1))), estime: true }, ...sur.map(k => dose(k, n.n)).filter(Boolean)] } : null;
}
const EFFORT = /^(?:boissons?|iso|isotonique)(?: (?:energetiques?|isotoniques?|iso|sucree?s?|sport|(?:de |du |pour le |pour l'|de l'|d')\s?(?:sport|effort)))?$/;
function un(b, alim, perso, usuels) {
  b = b.replace(/^(.*[a-z)]) (\d+(?:[.,]\d+)? ?(?:g|gr|grammes?|kg)) \(?(cuite?s?|crue?s?|secs?|seches?)\)?$/, '$1 $3 $2'); // « riz 250 g cuit »
  let q = mesurer(sansArticle(b)), m, fin;
  if (q.n == null || typeof q.u !== 'number') { // quantité à la fin : « yaourt 125 g », « riz cuit (200 g) »
    m = b.match(/^(.*?[a-z%)])[\s(:]+(\d+(?:[.,]\d+)?\s*[a-z][a-z. ]*)\)?$/); if (m) { fin = mesurer(m[2]); if (fin.u && !fin.reste && (!q.u || typeof fin.u === 'number')) { const d = mesurer(sansArticle(m[1])); q = { ...d, nb: d.n || 1, n: fin.n, u: fin.u, vol: fin.vol }; } }
  }
  if (typeof q.u === 'string' && (m = q.reste.match(/^(?:de |d')?(\d+(?:\.\d+)?\s*(?:kg|g|gr|grammes?|ml|cl|l|litres?))\b\s*(.+)$/))) { const d = mesurer(m[1]); q = { ...q, nb: q.n || 1, n: d.n, u: d.u, vol: d.vol, reste: m[2] }; } // « une gourde de 750 ml de… »
  if (q.n === 0) return null; q.reste = sansArticle(q.reste).replace(/^(glaces?|sorbets?|cremes? glacees?)(?: (?:a la |au |aux |a l')?(?:vanille|chocolat|cafe|fraise|framboise|citron|coco|caramel|pistache|mangue|noisette|menthe|straciatella|rhum raisins?|cassis|poire))+$/, '$1').replace(/^(pizzas?)(?: (?:aux?|a la|et|reine|margh?erita|royale|calzone|vegetarienne|orientale|savoyarde|napolitaine|campagnarde|chorizo|jambon|fromages?|chevre|miel|thon|poulet|saumon|champignons?|mozzarella|legumes|merguez|oeuf|[34]|quatre|trois))+$/, '$1').replace(/^(?:gourdes? de )?(?:compotes?|pom'?potes?)(?: (?:de |d'|a la |aux? )?(?:pommes?|poires?|bananes?|peches?|abricots?|fraises?|framboises?|mangue|chataignes?|vanille|coings?|rhubarbe|fruits?|rouges?|ananas|bio|nature))*$/, 'compote').replace(/^(yaourts?|yahourts?) (?:a la |au |aux |a l')?(?:vanille|citron|fraises?|framboises?|coco|peche|abricot|cerises?|myrtilles?|mures?|mangue|fruits rouges)$/, 'yaourt aux fruits');
  let nom = sansArticle(q.reste.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()); const entier = nom;
  const cru = /\b(cru|crue|crus|crues|sec|seche|secs|seches|avant cuisson|poids cru|non cuite?s?|pas cuite?s?)\b/.test(nom), cuit = /\b(cuite?s?|apres cuisson|a l'eau|egouttee?s?)\b/.test(nom) && !cru;
  nom = nom.replace(/\b(poids|pesee?s?)\b/g, ' ').replace(/\b(crue?s?|seche?s?|secs?|avant cuisson|non cuite?s?|pas cuite?s?|cuite?s?|apres cuisson|egouttee?s?)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const vb = b.match(/^(?:(\d+|[a-z]+) )?(?:gourde|bidon)s? (?:de )?(\d{3}) ?(?:ml|millilitres?)?$/), fois = vb ? +vb[2] / 500 : 1; if (vb) { nom = 'bidon'; q = { n: vb[1] ? mesurer(vb[1]).n || 1 : 1, u: null, taille: '', reste: '' }; }
  if (!nom && /^(?:bidon|gourde)$/.test(q.u)) { nom = 'bidon'; q.u = null; } if (!nom) return null; if (typeof q.u === 'string' && /^(?:bidon|gourde)$/.test(q.u) && EFFORT.test(nom)) q.u = null;
  /* « 2 gels », « un bidon » : le gel et la boisson choisis dans le Profil. */
  if (vb && usuels.bidon) return alim.ligne(usuels.bidon, Math.round(q.n * fois * 100) / 100);
  const hab = /^gels?$/.test(nom) ? usuels.gel : /^bidons?$/.test(nom) || EFFORT.test(nom) ? usuels.bidon || (nom[1] === 'i' ? null : alim.un('produit', 'xx-boisson')) : null;
  const FLOUS = { shaker: [['produit', 'xx-whey', 1], ['produit', 'xx-recup', 1]], bidon: [['ciqual', '18066', 500 * fois], ['produit', 'mz-40', fois], ['produit', 'xx-boisson', fois]], barre: [['ciqual', '31113', 25], ['produit', 'xx-barre', 1], ['produit', 'xx-barre-prot', 1]] }[nom.replace(/s$/, '')]; // de l'eau ou des glucides ? quelle barre ?
  if (!hab && FLOUS) return { n: q.n || 1, options: FLOUS.map(([s, c, x]) => [alim.un(s, c), x]).filter(x => x[0]) };
  let ali = hab || null; if (!ali && cru) { const t = trouver(entier, alim, perso); if (t && / cru|\bsec/.test(plat(t.nom))) ali = t; }
  if (!ali) { ali = trouver(nom, alim, perso); if (ali && cru) { const p = ali.src === 'ciqual' && versCru.get(ali.code); ali = p ? alim.un('ciqual', p[1]) : null; } }
  if (!ali) {
    const p = cru ? null : produits(nom, alim, q.vol); if (!p) return null;
    ali = p.sur ? p.liste[0] : [usuels.gel, usuels.bidon].find(y => y && p.liste.some(x => x.code === y.code)); // « 2 gels maurten » : celui du Profil s'il est de cette marque
    if (!ali) return { n: typeof q.u === 'number' ? 1 : q.n || 1, options: p.liste.map(x => [x, q.vol && x.pr.eau ? Math.round(q.n * q.u / x.pr.eau * 100) / 100 : 1]) };
  }
  const unites = alim.unites(ali), nb = q.nb || 1;
  const compte = ali.pr || (ali.pe && ali.pe.par === 'unite' ? ali.pe : null); // produit compté à l'unité
  if (compte) {
    if (typeof q.u === 'number') { // 500 ml de boisson : un volume préparé, pas un poids de poudre
      const par = q.vol && compte.eau > 0 ? compte.eau : q.vol && (compte.t || compte.genre) === 'boisson' ? 500 : compte.g, x = Math.round(q.n * q.u * nb / par * 100) / 100;
      return par > 0 && x > 0 && x <= 12 ? alim.ligne(ali, x) : null;
    }
    return { ...alim.ligne(ali, q.n || 1), ...(q.n ? {} : { estime: true }) };
  }
  if (typeof q.u === 'number' && q.n > 0) { const g = Math.round(q.n * q.u * nb); return g > 0 && g <= 3000 ? { ...alim.ligne(ali, g), ...(!cru && !cuit && SEC.test(ali.code) && versCru.has(ali.code) ? { flou: true } : {}) } : null; } // flou : 250 g de pâtes, cuites ou crues ?
  const TAILLE = { petit: 'petite? ', gros: '(?:gros(?:se)?|grande?) ' }, sans = unites.map(x => [plat(x[0]).replace(/^\d+(\/\d+)? (de )?/, ''), x]), cherche = re => (sans.find(x => re.test(x[0])) || [])[1], coef = q.taille === 'petit' ? 0.75 : q.taille === 'gros' ? 1.35 : 1;
  if (typeof q.u === 'string') {
    const mot = plat(q.u).replace('.', '\\.'), exact = q.taille && cherche(new RegExp('^' + TAILLE[q.taille] + mot)), x = exact || cherche(new RegExp('^' + mot)) || cherche(new RegExp('^[a-z]+ ' + mot)), vague = !x && /^(?:assiette|portion|part|bol|morceau)$/.test(q.u) && sans.find(y => /^(?:part|portion|assiette|bol|pot)\b/.test(y[0])), base = x ? x[1] / parNombre(x[0]) * (exact ? 1 : coef) : (vague && !DEFAUT[q.u] ? vague[1][1] / parNombre(vague[1][0]) : DEFAUT[q.u]) * coef; // « un plat de lasagnes » : une part
    if (!base) return null; return { ...alim.ligne(ali, Math.max(1, Math.round(base * (q.n || 1)))), ...(x && (exact || !q.taille) ? {} : { estime: true }) };
  }
  /* Compté sans unité : « 2 bananes », « une pomme de terre ». La pièce passe avant l'assiette. */
  const piece = q.n != null && cherche(/^(?!petite?|gros|grande?|assiette|bol|portion|part|poignee|verre|louche|c\. )/), u = (q.taille && cherche(new RegExp('^' + TAILLE[q.taille]))) || piece || unites[0], base = u ? u[1] / parNombre(u[0]) : null;
  if (q.n != null) { if (!base) return null; const net = !q.taille || TAILLE[q.taille] && new RegExp('^\\d+ ' + TAILLE[q.taille]).test(plat(u[0])); return { ...alim.ligne(ali, Math.max(1, Math.round(base * q.n * (net ? 1 : coef)))), ...(!net || /^1 (portion|assiette|bol|part|poignee|c\. )/.test(plat(u[0])) ? { estime: true } : {}) }; }
  return { ...alim.ligne(ali, u ? u[1] : 100), estime: true };
}
const parNombre = s => { const m = String(s).match(/^(\d+)(?:\/(\d+))?/); return m ? +m[1] / (+m[2] || 1) : 1; };
/* L'aliment nommé, seulement si tous ses mots sont reconnus. Ordre : ses propres aliments, les mots courants, les aliments courants, les produits. */
function trouver(nom, alim, perso) {
  const n = nom.replace(/\s+/g, ' ').trim(), sing = n.split(' ').map(w => w.length > 3 && !/(ss|is|us|as|noix|energix)$/.test(w) ? w.replace(/[sx]$/, '') : w).join(' ');
  for (const p of perso) { const c = plat((p.marque ? p.marque + ' ' : '') + p.nom); if (c === n || plat(p.nom) === n) return alim.un('perso', p.id, perso); }
  const code = MOTS[n] || MOTS[sing]; if (code) return alim.un('ciqual', code);
  const M = sing.split(/[^a-z0-9%]+/).filter(m => (m.length > 1 || /\d/.test(m)) && !/^(de|du|des|la|le|les|au|aux|un|une)$/.test(m)); if (!M.length) return null;
  if (M.length === 1 && /^(?:blanc|blanche|noire?|verte?|rouge|jaune|complete?|entiere?|frais|fraiche|rape|fondue?|grillee?|chaude?|froide?|petite?|grosse?|gros|grande?|leger|allege|bio|doux|douce|forte?|maison|moyenne?|sale|crue?|cuite?|dessert|sport)$/.test(M[0])) return null;
  const l = alim.trouver(M.join(' '), perso, 60).filter(x => x.src === 'ciqual' ? alim.courants.has(x.code) : x.src === 'perso' && M.length > 1); if (!l.length) return null;
  /* Trop de mots en plus dans le nom trouvé, ou un mot qui change tout : c'est un autre plat. */
  const x = l[0], mots = plat(x.nom).split(/[^a-z0-9%]+/).filter(m => m.length > 2 && !/^(des|les|aux|cuite?s?|nature|sans|avec)$/.test(m)), plus = mots.filter(m => !M.some(y => m.startsWith(y) || y.startsWith(m)));
  if (x.src === 'ciqual') return plus.length > 1 || plus.some(m => /^(terre|douce|erable|chocolat|pommes?|fruits|sauce|curry|coco|fumee?|boire|burger|riz|dessert|crue?s?|gratin|fondant|marbre|poudre|energisante|nouilles|noel|rois|salade|piemontaise)$/.test(m)) ? null : x;
  const propre = M.filter(y => !/^(gels?|barres?|boissons?|bidons?|pates?|fruits?)$/.test(y)); return mots.some(m => propre.some(y => m.startsWith(y))) ? x : null; // un produit à soi : au moins un mot de son nom, la marque seule ne suffit pas
}

/* ───────── Produits d'effort : la marque, la sorte, le nom ───────── */
const COURTS = /^(de|du|des|d|la|le|les|l|au|aux|a|et|en|un|une|pour|avec|goût|gout|saveur|parfum)$/;
const jetons = s => plat(s).split(/[^a-z0-9]+/).filter(m => m && !COURTS.test(m)).map(m => m.length > 3 && !/(ss|is|us|as|noix|energix)$/.test(m) ? m.replace(/[sx]$/, '') : m);
const SORTE = { gel: 'gel', boisson: 'boisson bidon gourde', barre: 'barre', pate: 'pate fruit gomme', recup: 'recuperation recup boisson', avant: 'avant boisson', sel: 'pastille electrolyte sel' };
/* Mots qu'on trouve chez plusieurs marques : ils ne suffisent pas à reconnaître un produit. */
const COMMUN = /^(gel|barre|boisson|bidon|gourde|pate|fruit|gomme|puree|gaufre|dose|poudre|pastille|energ(?!ix)\w*|isot\w*|iso|recup\w*|recover\w*|prot\w*|electrolyte|longue?|distance|caf\w*|sale\w*|salt\w*|sel|drink|bar|chew|bio|naturel\w*|nature|cerise|fraise|framboise|cassis|myrtille|mangue|poire|pomme|banane|coco|vanille|noisette|menthe|melon|pasteque|abricot|rouge|fruitee?|run|coup|red|origin|one|high|punch|speed|precision|magnesium|boost|shots?|perform|sans|effort|sport|hydrat\w*|antioxydant|ultra|chocolat|citron|cola|the|peche|amande|datte|cacahuete|cacao|miel|cereale|caramel|orange|original|avant|gateau|blanc|fuel|carb|power|performance|liquid|long|double|\d+)$/;
const ALIAS = [[/science in sport/g, 'sis'], [/\bhigh (5|five)\b/g, 'high5'], [/\bpower bar\b/g, 'powerbar'], [/\bover ?stim'?s?\b/g, 'overstims'], [/\bta energie\b/g, 'ta energy'], [/\bnutri ?(et|and|&) ?co\b/g, 'nutri&co'], [/\bcaf(?=\s|$)/g, 'cafeine'], [/\bmau?rten(ne)?s?\b|\bmorten(ne)?s?\b/g, 'maurten'], [/\bbaouh?\b/g, 'baouw'], [/\benergie x\b/g, 'energix']];
let table = null, tableDe = null;
/* Rend null, ou { sur, liste } : un produit certain, ou plusieurs à départager. */
function produits(nom, alim, vol) {
  if (tableDe !== alim.produits) { tableDe = alim.produits; table = tableDe.map(p => ({ p, m: plat(p.m), N: jetons(p.n), B: p.m === 'Sans marque' ? [] : jetons(p.m), T: (p.t === 'recup' && /^barre/i.test(p.n) ? 'barre recuperation recup' : SORTE[p.t]).split(' ') })); }
  let t = nom; for (const [re, par] of ALIAS) t = t.replace(re, par); const M = [...new Set(jetons(t))]; if (!M.length) return null;
  const lettres = m => m.length > 3 && !/^\d/.test(m), va = (m, x) => m === x || (lettres(m) && x.startsWith(m)) || (lettres(x) && m.startsWith(x)), dans = (m, l) => l.some(x => va(m, x));
  const aMarque = x => x.B.length > 0 && ((' ' + t + ' ').includes(' ' + x.m + ' ') || M.some(m => !COMMUN.test(m) && x.B.some(y => m === y || (lettres(m) && y.startsWith(m)))));
  let C = table.filter(x => M.every(m => dans(m, x.N) || dans(m, x.T) || x.B.some(y => m === y || (lettres(m) && y.startsWith(m))))); if (!C.length) return null;
  const marque = C.some(aMarque), propre = M.some(m => !COMMUN.test(m) && C.some(x => dans(m, x.N))), rendre = l => l.map(p => alim.un('produit', p.id));
  if (marque) C = C.filter(aMarque);
  else if (!propre) { // aucun mot propre à un produit : les valeurs moyennes, ou un choix court
    const Z = C.filter(x => !x.B.length); if (Z.length) C = Z; else return M.some(m => /^(gel|barre|boisson|gomme|pastille|poudre|recuperation|recovery|electrolyte|pate|nougat|chew)$/.test(m)) && C.length < 9 ? { sur: false, liste: rendre(C.map(x => x.p)) } : null;
  }
  if (vol) { const e = C.filter(x => x.p.eau > 0); if (e.length) C = e; }
  const note = x => 3 * M.filter(m => dans(m, x.N)).length - x.N.filter(y => !M.some(m => va(m, y)) && !x.T.includes(y)).length, l = C.map(x => [note(x), x.p]).sort((a, b) => b[0] - a[0]);
  const precis = !marque || M.some(m => !/^(gel|barre|boisson|bidon|gourde)$/.test(m) && C.some(x => dans(m, x.N))), garde = (precis ? l.filter(x => x[0] === l[0][0]) : l).map(x => x[1]), G = garde.map(p => p.G);
  return Math.max(...G) - Math.min(...G) <= 0.12 * Math.max(...G) ? { sur: true, liste: rendre(garde.slice(0, 1)) } : { sur: false, liste: rendre(garde.slice(0, 10)) };
}

/* ───────── Produits créés par l'athlète ─────────
   Rangés pour 100 g, ou pour une unité (gel, barre, bidon) quand par vaut « unite ». Sel en grammes, sodium en milligrammes. */
const GENRES = { '': 'Aliment', gel: 'Gel', boisson: 'Boisson', barre: 'Barre', pate: 'Pâte de fruits', recup: 'Récupération' };
function produit(f) {
  const v = (k, max) => { const x = nombre(f[k]); return x != null && x >= 0 && x <= max ? x : null; }, unite = f.par === 'unite', G = v('G', unite ? 400 : 100), nom = String(f.nom || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!nom) return { erreur: 'Donne un nom au produit.' }; if (G == null) return { erreur: 'Il manque les glucides' + (unite ? ' d\'une unité.' : ' pour 100 g.') };
  const P = v('P', unite ? 200 : 100) || 0, L = v('L', unite ? 200 : 100) || 0, k = v('k', unite ? 3000 : 900) ?? Math.round(4 * G + 4 * P + 9 * L), sel = v('sel', 50), g = v('g', 2000);
  if (!unite && G + P + L > 104) return { erreur: 'Glucides, protéines et lipides dépassent 100 g pour 100 g. Vérifie l\'étiquette.' };
  const calc = 4 * G + 4 * P + 9 * L; if (calc > 20 && (k < calc * 0.6 || k > calc * 1.5 + 30)) return { erreur: 'L\'énergie (' + Math.round(k) + ' kcal) ne colle pas avec le reste (' + Math.round(calc) + ' kcal attendues). Vérifie les kcal, pas les kJ.' };
  const p = { nom, G, P, L, k, Na: sel == null ? 0 : Math.round(sel * 393), genre: GENRES[f.genre] != null ? f.genre : '' }, marque = String(f.marque || '').trim().slice(0, 40), caf = v('caf', 500);
  if (marque) p.marque = marque; if (caf) p.caf = caf; if (unite) { p.par = 'unite'; if (g) p.g = g; } else if (g) p.portion = g;
  return { produit: p };
}
/* L'unité affichée d'un produit : « 1 gel », « 1 barre », « 1 unité ». */
const unite = p => '1 ' + ({ gel: 'gel', boisson: 'bidon', barre: 'barre', pate: 'pâte', recup: 'dose' }[p.genre] || 'unité') + (p.g ? ' (' + p.g + ' g)' : '');

racine.Saisie = { plat, paire, equivalent, comprendre, produits, produit, unite, enChiffres, MOTNB, GENRES, PAIRES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
