/* preuves.js : les références, et Ravito face aux athlètes mesurés.
   On redonne au moteur l'entraînement décrit dans chaque étude, puis on compare ses résultats à ce qui a été mesuré.
   Tout est recalculé dans la page : si une formule change, le tableau change avec elle. */
(function (racine) {
'use strict';
const M = racine.Moteur, { somme } = M;

/* clé : [appel court, DOI, titre complet, 1 si le texte entier a été lu] */
const REF = {
  uci26: ['UCI, 2026', '10.1123/ijsnem.2026-0135', 'Burke et coll., 2026. Position de l\'UCI sur la nutrition en cyclisme, 54 chercheurs. Int J Sport Nutr Exerc Metab'],
  uciPlan: ['UCI, 2026', '10.1123/ijsnem.2025-0073', 'Morton et coll., 2026. Projet UCI : adapter la nutrition à l\'entraînement. Int J Sport Nutr Exerc Metab'],
  vitale19: ['Vitale et Getzin, 2019', '10.3390/nu11061289', 'Vitale et Getzin, 2019. Nutrition de l\'athlète d\'endurance, revue des recommandations. Nutrients', 1],
  acsm16: ['ACSM, 2016', '10.1249/MSS.0000000000000852', 'Thomas, Erdman et Burke, 2016. Position commune ACSM, Academy, Dietitians of Canada. Med Sci Sports Exerc'],
  morton26: ['Morton, 2026', '10.1016/j.tjnut.2026.101442', 'Morton et coll., 2026. Glucides pendant l\'effort, relecture des recommandations. J Nutr', 1],
  podwal22: ['Podlogar et Wallis, 2022', '10.1007/s40279-022-01757-1', 'Podlogar et Wallis, 2022. Glucides chez l\'athlète d\'endurance, état des lieux. Sports Medicine', 1],
  impey18: ['Impey, 2018', '10.1007/s40279-018-0867-7', 'Impey et coll., 2018. Fuel for the work required : le principe suivi par Hexis et par cette page. Sports Medicine', 1],
  oneill23: ['O\'Neill, 2023', '10.1007/s40279-023-01896-z', 'O\'Neill et coll., 2023. Quelle équation de métabolisme de repos pour l\'athlète, méta-analyse. Sports Medicine', 1],
  hooren23: ['van Hooren, 2023', '10.1111/sms.14271', 'van Hooren et coll., 2023. Dépense de cyclistes pros à l\'eau marquée. Deux corrections publiées depuis, non lues. Scand J Med Sci Sports'],
  heyden17: ['Heydenreich, 2017', '10.1186/s40798-017-0076-1', 'Heydenreich et coll., 2017. Dépense et apport des athlètes d\'endurance, 82 études. Sports Med Open', 1],
  drenowatz13: ['Drenowatz, 2013', '10.1080/17461391.2011.635707', 'Drenowatz et coll., 2013. Semaine chargée ou légère : la dépense à côté du sport ne bouge pas, 15 hommes. Eur J Sport Sci'],
  laforgia06: ['LaForgia, 2006', '10.1080/02640410600552064', 'LaForgia et coll., 2006. Ce que l\'effort fait encore brûler après, revue. J Sports Sci'],
  hall04: ['Hall, 2004', '10.1249/01.mss.0000147584.87788.0e', 'Hall et coll., 2004. Coût de la marche et de la course, 24 personnes. Med Sci Sports Exerc'],
  nasem23: ['Académies américaines, 2023', '10.17226/26818', 'National Academies, 2023. Apports de référence en énergie, d\'après l\'eau marquée. National Academies Press'],
  driscoll20: ['O\'Driscoll, 2020', '10.1136/bjsports-2018-099643', 'O\'Driscoll et coll., 2020. Calories des montres, 60 études. Br J Sports Med'],
  choe25: ['Choe, 2025', '10.1088/1361-6579/adca82', 'Choe et Kang, 2025. Précision de l\'Apple Watch : calories, pas, fréquence cardiaque. Physiol Meas'],
  capling17: ['Capling, 2017', '10.3390/nu9121313', 'Capling et coll., 2017. Ce que les athlètes oublient de noter, 11 études à l\'eau marquée. Nutrients', 1],
  barnes15: ['Barnes et Kilding, 2015', '10.1186/s40798-015-0007-y', 'Barnes et Kilding, 2015. Économie de course : mesures et valeurs de référence. Sports Med Open', 1],
  shaw15: ['Shaw, 2015', '10.1371/journal.pone.0123101', 'Shaw et coll., 2015. Coût énergétique de 168 coureurs entraînés. PLoS One', 1],
  fletcher09: ['Fletcher, 2009', '10.1152/japplphysiol.00307.2009', 'Fletcher et coll., 2009. Coût énergétique de la course selon la vitesse. J Appl Physiol'],
  toussaint90: ['Toussaint, 1990', 'https://pubmed.ncbi.nlm.nih.gov/2381311/', 'Toussaint, 1990. À dépense égale, les triathlètes nagent moins vite que les nageurs. Med Sci Sports Exerc'],
  roels05: ['Roels, 2005', '10.1136/bjsm.2005.020404', 'Roels et coll., 2005. VO2max dans l\'eau et à vélo, triathlètes et nageurs. Br J Sports Med'],
  espada15: ['Espada, 2015', '10.1519/JSC.0000000000000504', 'Espada et coll., 2015. Nager juste sous et juste au-dessus du seuil. J Strength Cond Res'],
  demarie22: ['Demarie, 2022', '10.3390/sports10120201', 'Demarie et coll., 2022. Coût de la nage chez 14 pentathlètes internationaux. Sports', 1],
  seiler06: ['Seiler et Kjerland, 2006', '10.1111/j.1600-0838.2004.00418.x', 'Seiler et Kjerland, 2006. Ressenti, fréquence cardiaque et lactate chez 11 skieurs de fond. Scand J Med Sci Sports'],
  ieno20: ['Ieno, 2020', '10.3390/jfmk5010021', 'Ieno et coll., 2020. Ressenti et seuils chez 6 nageurs d\'eau libre d\'élite. J Funct Morphol Kinesiol', 1],
  zamparo05: ['Zamparo, 2005', '10.1007/s00421-004-1281-4', 'Zamparo et coll., 2005. Coût énergétique de la nage. Eur J Appl Physiol'],
  roth22: ['Rothschild, 2022', '10.1007/s40279-022-01727-7', 'Rothschild et coll., 2022. Ce qui détermine le quotient respiratoire à l\'effort. Sports Medicine', 1],
  roth25: ['Rothschild, 2025', '10.1007/s40279-024-02131-z', 'Rothschild et coll., 2025. Prédire les glucides brûlés, utilisé comme recoupement. Sports Medicine', 1],
  achten03: ['Achten, 2003', '10.1016/s0026-0495(03)00068-4', 'Achten et coll., 2003. On brûle plus de graisses en courant qu\'à vélo. Metabolism'],
  capo10: ['Capostagno, 2010', '10.1123/ijsnem.20.1.44', 'Capostagno et Bosch, 2010. Même constat chez dix triathlètes. Int J Sport Nutr Exerc Metab'],
  podlogar22: ['Podlogar, 2022', '10.1007/s00421-022-05019-w', 'Podlogar et coll., 2022. 120 contre 90 g/h pendant 3 h à vélo. Eur J Appl Physiol', 1],
  king19: ['King, 2019', '10.1007/s00421-019-04106-9', 'King et coll., 2019. 80, 90 et 100 g/h pendant 3 h à vélo. Eur J Appl Physiol', 1],
  king18: ['King, 2018', '10.14814/phy2.13555', 'King et coll., 2018. De 60 à 112 g/h pendant 2 h à vélo. Physiol Rep', 1],
  newell18: ['Newell, 2018', '10.3390/nu10010037', 'Newell et coll., 2018. De 20 à 64 g/h pendant 2 h à vélo. Nutrients', 1],
  marche17: ['Burke, 2017', '10.1113/JP273230', 'Burke et coll., 2017. Marcheurs d\'élite : glucides, graisses et économie. J Physiol', 1],
  jeuk14: ['Jeukendrup, 2014', '10.1007/s40279-014-0148-z', 'Jeukendrup, 2014. Glucides pendant l\'effort, vers des conseils individuels. Sports Medicine'],
  meininger26: ['Meininger, 2026', '10.1177/19417381261499157', 'Meininger, 2026. Au-delà de 90 g/h : revue. Sports Health'],
  martinez23: ['Martinez, 2023', '10.1007/s40279-023-01841-0', 'Martinez et coll., 2023. Entraîner son intestin, revue. Sports Medicine'],
  refaire17: ['Burke, 2017', '10.1152/japplphysiol.00860.2016', 'Burke, van Loon et Hawley, 2017. Refaire le glycogène après l\'effort. J Appl Physiol'],
  bussau02: ['Bussau, 2002', '10.1007/s00421-002-0621-5', 'Bussau et coll., 2002. Faire le plein de glycogène en un jour. Eur J Appl Physiol'],
  areta18: ['Areta et Hopkins, 2018', '10.1007/s40279-018-0941-1', 'Areta et Hopkins, 2018. Glycogène musculaire au repos et à l\'effort. Sports Medicine'],
  gonzalez16: ['Gonzalez, 2016', '10.1152/ajpendo.00232.2016', 'Gonzalez et coll., 2016. Glycogène du foie et endurance. Am J Physiol Endocrinol Metab'],
  witard25: ['Witard, 2025', '10.1007/s40279-025-02203-8', 'Witard et coll., 2025. Protéines chez l\'athlète d\'endurance. Sports Medicine', 1],
  hensel22: ['Henselmans, 2022', '10.3390/nu14040856', 'Henselmans et coll., 2022. Glucides et musculation. Nutrients'],
  barnes19: ['Barnes, 2019', '10.1080/02640414.2019.1633159', 'Barnes et coll., 2019. Sueur et sodium selon les sports. J Sports Sci'],
  jay24: ['Jay, 2024', '10.1152/japplphysiol.00831.2023', 'Jay et coll., 2024. Prédire la sueur à l\'effort. J Appl Physiol'],
  cubbin22: ['McCubbin, 2022', '10.1080/17461391.2022.2083526', 'McCubbin, 2022. Faut-il remplacer le sel pendant un marathon. Eur J Sport Sci'],
  cubbin25: ['McCubbin, 2025', '10.1186/s44410-025-00011-9', 'McCubbin, 2025. Sodium et endurance, état des connaissances. Performance Nutrition'],
  efsa10: ['EFSA, 2010', '10.2903/j.efsa.2010.1459', 'EFSA, 2010. Apports de référence en eau. EFSA Journal'],
  arm18: ['Armstrong et Johnson, 2018', '10.3390/nu10121928', 'Armstrong et Johnson, 2018. Combien d\'eau par jour, revue. Nutrients', 1],
  acsm07: ['ACSM, 2007', '10.1249/mss.0b013e31802ca597', 'Sawka et coll., 2007. Boire à l\'effort, position de l\'ACSM. Med Sci Sports Exerc'],
  shirreffs96: ['Shirreffs, 1996', '10.1097/00005768-199610000-00009', 'Shirreffs et coll., 1996. Se réhydrater après l\'effort : volume et sodium, 12 hommes. Med Sci Sports Exerc'],
  racinais15: ['Racinais, 2015', '10.1007/s40279-015-0343-6', 'Racinais et coll., 2015. S\'entraîner et courir à la chaleur, consensus. Sports Medicine', 1],
  evans17: ['Evans, 2017', '10.1152/japplphysiol.00745.2016', 'Evans et coll., 2017. Se réhydrater après l\'effort, revue. J Appl Physiol'],
  cheuvront17: ['Cheuvront et Kenefick, 2017', '10.1152/japplphysiol.00433.2017', 'Cheuvront et Kenefick, 2017. Mesurer la sueur par la pesée, et ses pièges. J Appl Physiol'],
  noakes01: ['Noakes, 2001', 'https://pubmed.ncbi.nlm.nih.gov/11732457/', 'Noakes et coll., 2001. L\'eau que le corps peut éliminer en une heure. S Afr Med J'],
  dermott17: ['McDermott, 2017', '10.4085/1062-6050-52.9.02', 'McDermott et coll., 2017. Boire quand on s\'entraîne, position de la NATA. J Athl Train'],
  reds23: ['CIO, 2023', '10.1136/bjsports-2023-106994', 'Mountjoy et coll., 2023. Consensus du CIO sur le REDs. Br J Sports Med'],
  torst18: ['Torstveit, 2018', '10.1123/ijsnem.2017-0337', 'Torstveit et coll., 2018. Déficit au fil de la journée chez l\'athlète. Int J Sport Nutr Exerc Metab'],
  carlsohn12: ['Carlsohn, 2012', '10.1123/ijsnem.22.6.438', 'Carlsohn et coll., 2012. Glucides mangés par des triathlètes juniors d\'élite. Int J Sport Nutr Exerc Metab'],
  heikura17: ['Heikura, 2017', '10.1123/ijsnem.2016-0317', 'Heikura et coll., 2017. Repas de coureurs et marcheurs internationaux. Int J Sport Nutr Exerc Metab'],
  heikura19: ['Heikura, 2019', '10.1123/ijspp.2018-0842', 'Heikura et coll., 2019. Six cyclistes pros pendant les classiques. Int J Sports Physiol Perform'],
  areta24: ['Areta, 2024', '10.1123/ijsnem.2023-0275', 'Areta et coll., 2024. Une cycliste pendant le Tour de France Femmes. Int J Sport Nutr Exerc Metab'],
  frido25: ['Fridolfsson, 2025', '10.1016/j.cdnut.2025.107556', 'Fridolfsson et coll., 2025. ChatGPT, Claude et Gemini devant 52 photos de repas pesés. Curr Dev Nutr', 1],
  naka26: ['Nakagawa, 2026', '10.3390/nu18122017', 'Nakagawa et Yamamoto, 2026. Trois modèles Claude devant plus de 2 000 photos de repas. Nutrients', 1],
  stelling12: ['Stellingwerff, 2012', '10.1123/ijsnem.22.5.392', 'Stellingwerff, 2012. Trois marathoniens d\'élite, de 2 h 11 à 2 h 16. Int J Sport Nutr Exerc Metab']
};
const lien = d => /^https:/.test(d) ? d : 'https://doi.org/' + d, cite = k => '<a href="' + lien(REF[k][1]) + '">' + REF[k][0] + '</a>';
const NIVEAU = { 3: 'Solide', 2: 'Moyen', 1: 'Fragile', 0: 'Réglage' };

/* ───────── Rejouer une étude ───────── */
const athlete = (sexe, age, taille, poids, vo2max, mg, tolerance = 90) => M.profil({ sexe, age, taille, poids, vo2max, mg, tolerance });
const analyser = (l, q) => l.map(s => M.analyserSeance(s, q, { intra: M.ciblePendant(s, M.analyserSeance(s, q, {}), q).g }));
/* Cible d'un jour, entouré de journées identiques ou de celles qu'on donne. */
const cible = (q, jour, veille = jour, lendemain = veille) => M.cibleJour(q, analyser(veille, q), analyser(jour, q), analyser(lendemain, q));
const labo = (q, sport, min, o2, prise, pre = 0) => M.analyserSeance({ sport, min, kcal: o2 * min * M.K.KCAL_PAR_L_O2 }, q, { gkg: 6, lkg: 1.4, pre, intra: prise * min / 60 }).glu;

/* Une semaine de triathlète étalée sur 7 jours, en gardant des séances de taille normale. */
function semaineTri(q, nat, velo, course) {
  const j = Array.from({ length: 7 }, () => []);
  for (const d of [0, 1, 3, 4, 5]) j[d].push({ sport: 'natation', km: nat / 5, min: nat / 5 * 16 });
  for (const d of [1, 3, 6]) j[d].push({ sport: 'velo', min: velo / 3 * 2, effort: 'modere' });
  for (const d of [0, 2, 4, 5]) j[d].push({ sport: 'course', km: course / 4, min: course / 4 * 4.75 });
  return somme(j.map((s, i) => cible(q, s, j[(i + 6) % 7], j[(i + 1) % 7]).gkg)) / 7;
}
const dure = (km, allure) => ({ sport: 'course', km, min: km * allure, blocs: [{ min: 25, p: .68 }, { min: 30, p: .88 }, { min: Math.max(5, km * allure - 55), p: .66 }] });
const footing = (km, allure) => ({ sport: 'course', km, min: km * allure });

const junior = () => athlete('h', 18, 178, 66.3, 66, 9), pro = () => athlete('h', 27, 181, 69, 75), marathonien = () => athlete('h', 27, 174, 58, 78, 8);
const classique = { sport: 'velo', min: 330, kcal: 4800 }, sortie = { sport: 'velo', min: 60, kcal: 600 };
const marathon = () => M.planCourse(marathonien(), [{ sport: 'course', min: 133, p: .84 }]);

/* m : mesuré, sd : écart entre athlètes, r : ce que donne Ravito, sup : ce qu'il a fallu supposer, note : une précision */
const ETUDES = [
  ['Énergie dépensée', [
    { qui: '21 cyclistes pros, au repos', ref: 'hooren23', u: 'kcal', m: 1890, sd: 190, r: () => pro().rmr, sup: '1,81 m, 69 kg, 27 ans' },
    { qui: 'Homme de 70 kg, jour sans sport', ref: 'nasem23', u: 'kcal', m: 2755, sd: 106, r: () => cible(M.profil({ sexe: 'h', age: 24, taille: 180, poids: 70, vo2max: 60, kpas: 4 }), []).kcal, note: 'de la vie assise à la vie un peu active, soit environ 4 000 pas' },
    { qui: 'Cyclistes pros, Tour d\'Espagne', ref: 'hooren23', u: 'kcal', m: 7580, sd: 670, r: () => cible(pro(), [{ sport: 'velo', min: 290, kcal: 4160 }]).kcal },
    { qui: 'Cyclistes pros, classiques ardennaises', ref: 'hooren23', u: 'kcal', m: 6530, sd: 670, r: () => cible(pro(), [{ sport: 'velo', min: 170, kcal: 2415 }]).kcal },
    { qui: '14 pentathlètes, crawl à 1,24 m/s', ref: 'demarie22', u: 'kcal/h', m: 1041, sd: 72, r: () => M.kcalEstimees({ sport: 'natation', km: 4.464, min: 60 }, athlete('h', 19, 182, 73.8, 60)), note: 'oxygène et lactate additionnés' }]],
  ['Glucides mangés dans la journée', [
    { qui: '7 triathlètes juniors, semaine modérée', ref: 'carlsohn12', u: 'g/kg', m: 7.8, sd: 1.6, r: () => semaineTri(junior(), 12, 100, 30), sup: '12, 100 et 30 km étalés sur 7 jours' },
    { qui: '7 triathlètes juniors, semaine chargée', ref: 'carlsohn12', u: 'g/kg', m: 9, sd: 1.6, r: () => semaineTri(junior(), 23, 200, 45), sup: '23, 200 et 45 km étalés sur 7 jours' },
    { qui: '15 coureurs internationaux, jour dur', ref: 'heikura17', u: 'g/kg', m: 7.3, sd: 1.4, r: () => cible(athlete('h', 25, 177, 64, 73, 8), [dure(17.4, 4.2)], [footing(12, 4.5)]).gkg, sup: '17 km avec du seuil' },
    { qui: '23 coureuses internationales, jour dur', ref: 'heikura17', u: 'g/kg', m: 6.2, sd: 1.1, r: () => cible(athlete('f', 26, 168, 55, 65, 15), [dure(15.9, 4.6)], [footing(11, 4.9)]).gkg, sup: '16 km avec du seuil' },
    { qui: '6 cyclistes pros, jour de classique', ref: 'heikura19', u: 'g/kg', m: 10.7, sd: 1.3, r: () => cible(athlete('h', 28, 182, 71, 74, 8), [classique], [sortie]).gkg, sup: '5 h 30 et 4 800 kcal de course' },
    { qui: 'Les mêmes, jour entre deux classiques', ref: 'heikura19', u: 'g/kg', m: 6.4, sd: .8, r: () => cible(athlete('h', 28, 182, 71, 74, 8), [sortie], [classique]).gkg, sup: '1 h de vélo facile', note: 'les auteurs jugent leur récupération trop pauvre en glucides' }]],
  ['Pris pendant l\'effort', [
    { qui: '3 marathoniens d\'élite, glucides', ref: 'stelling12', u: 'g/h', m: 61, sd: 15, r: () => marathon().segments[0].gh, sup: '58 kg, marathon en 2 h 13' },
    { qui: 'Les mêmes, boisson', ref: 'stelling12', u: 'ml/h', m: 604, sd: 156, r: () => marathon().segments[0].mlh, sup: 'temps doux' },
    { qui: '6 cyclistes pros en course', ref: 'heikura19', u: 'g/h', m: 51, sd: 9, r: () => { const q = athlete('h', 28, 182, 71, 74, 8); return M.ciblePendant(classique, M.analyserSeance(classique, q, {}), q).gh; }, note: 'les auteurs jugent cette prise trop basse' }]],
  ['Glucides brûlés, mesurés au masque', [
    { qui: '11 cyclistes, 3 h, 90 g/h', ref: 'podlogar22', u: 'g', m: 637, sd: 66, r: () => labo(athlete('h', 33, 182, 79.1, 62.6), 'velo', 180, 3.3, 90), note: 'total recalculé à partir des valeurs heure par heure' },
    { qui: '11 cyclistes, 3 h, 90 g/h', ref: 'king19', u: 'g', m: 535, sd: 99, r: () => labo(athlete('h', 30, 180, 78.2, 60), 'velo', 180, 3.0, 90), note: 'total recalculé à partir des valeurs heure par heure' },
    { qui: '10 cyclistes, 2 h, 90 g/h', ref: 'king18', u: 'g', m: 370, sd: 84, r: () => labo(athlete('h', 31, 180, 76.4, 61.6), 'velo', 120, 3.6, 90), note: 'total recalculé à partir des valeurs heure par heure' },
    { qui: '18 cyclistes, 2 h, 64 g/h', ref: 'newell18', u: 'g', m: 312, sd: 56, r: () => labo(athlete('h', 34, 178, 74.6, 62), 'velo', 120, 2.8, 64) },
    { qui: 'Marcheurs d\'élite, 27 tests de 25 km', ref: 'marche17', u: 'g', m: 349, sd: 62, r: () => labo(athlete('h', 27, 180, 67.4, 63.5), 'course', 120, 3.39, 60, 135), note: 'total recalculé à partir de trois mesures' }]]
];
let memo = null;
const comparer = () => memo || (memo = ETUDES.map(([nom, l]) => [nom, l.map(e => { const r = e.r(); return { ...e, r, ecart: (r - e.m) / e.m, dedans: Math.abs(r - e.m) <= e.sd * 1.005 }; })]));

/* ───────── Les fourchettes des consensus, sur des journées types ───────── */
const GABARITS = [['h', 60, 172, 60], ['h', 72, 180, 62], ['h', 85, 185, 52], ['f', 52, 164, 58], ['f', 62, 170, 52]];
const v = (sport, min, effort) => ({ sport, min, effort }), JOURNEES = [
  [3, 5, []], [3, 5, [v('course', 45, 'facile')]], [3, 5, [v('muscu', 60)]], [5, 7, [v('course', 60, 'modere')]], [6, 10, [v('velo', 75, 'modere'), v('course', 45, 'facile')]], [6, 10, [v('velo', 180, 'facile')]],
  [6, 10, [{ sport: 'natation', min: 60, km: 3 }, v('velo', 75, 'modere'), v('course', 45, 'modere')]], [8, 12, [v('velo', 270, 'modere')]]];
function consensus() {
  let n = 0, dedans = 0, haut = 0, bas = 0;
  for (const [s, k, t, vo] of GABARITS) for (const [a, b, l] of JOURNEES) { const g = Math.round(cible(M.profil({ sexe: s, poids: k, taille: t, vo2max: vo, age: 26, tolerance: 80 }), l).gkg * 10) / 10; n++; if (g >= a && g <= b) dedans++; haut = Math.max(haut, g - b); bas = Math.max(bas, a - g); }
  return { n, dedans, haut, bas };
}

/* ───────── « D'où viennent ces chiffres ? » : une règle courte, sa source, sa solidité ───────── */
const g1 = (x, d = 1) => Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d }), pct = x => { const r = Math.round(100 * x); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + ' %'; };
const autour = l => { const [a, b] = [Math.min(...l), Math.max(...l)].map(x => Math.round(100 * x)); return a < 0 && b > 0 ? 'de ' + -a + ' % en dessous à ' + b + ' % au-dessus' : 'de ' + pct(a / 100) + ' à ' + pct(b / 100); };
const etiq = n => '<span class="solide n' + n + '">' + NIVEAU[n] + '</span>';
const point = (titre, n, texte) => '<li><b>' + titre + '</b>' + etiq(n) + '<p>' + texte + '</p></li>';
const pli = (cle, titre, l) => '<details class="preuve" data-pli="' + cle + '"><summary data-a="pli" data-v="' + cle + '">' + titre + '</summary><ul>' + l.join('') + '</ul></details>'; // cle : déjà échappée
const labos = () => { const l = comparer().find(x => x[0].startsWith('Glucides brûlés'))[1].map(e => e.ecart); return [Math.min(...l), Math.max(...l)]; };

function pourquoi(s, id, q, seuilN) {
  const L = [], blocs = s.blocs && s.blocs.length, a = s.avant, p = s.pendant, r = s.apres, muscu = s.sport === 'muscu', eau = s.sport === 'natation', d = s.min;
  if (a.etat === 'enchaine') L.push(point('Avant', 0, 'Cette séance suit la précédente à moins de 30 minutes : rien de solide ne se digère dans l\'intervalle. Le repas d\'avant est donc compté une seule fois, à la première, pour toutes. C\'est un réglage de la page.'));
  else if (!s.ajeun) L.push(point('Avant', muscu ? 2 : 3, muscu ? 'Les glucides changent peu une séance de muscu jusqu\'à une dizaine de séries par muscle (' + cite('hensel22') + '). Ce petit repas évite surtout d\'arriver le ventre vide.' :
    'Les consensus donnent 1 à 4 g/kg dans les 1 à 4 heures avant (' + cite('acsm16') + '). Ici ' + g1(a.gkg) + ' g/kg' + (a.court ? ' : le réveil ou la séance d\'avant est trop proche pour un vrai repas.' : a.gkg < 1 ? ' : moins, parce que cette séance brûle peu de glucides.' : '. La place dans la fourchette suit ce que la séance va brûler : c\'est un réglage de la page.')));
  if (p.enchaine) L.push(point('Pendant', 2, 'Tes séances s\'enchaînent : ensemble, elles dépassent une heure. Les consensus donnent alors 30 à 60 g/h (' + cite('acsm16') + ' ; ' + cite('uci26') + '). Les compter comme une seule longue, et la muscu pour moitié, est un réglage de la page.'));
  else if (!muscu) L.push(eau ? point('Pendant', 0, 'Presque personne n\'a étudié les prises au bord du bassin. ' + (p.gh ? 'Cette petite quantité est un réglage prudent.' : 'Sous 1 h 15, la page ne propose rien.')) :
    p.gh > 90 ? point('Pendant', 1, 'Tu as réglé ta tolérance au-dessus de 90 g/h. L\'intestin en absorbe plus, mais aucun gain de performance n\'est démontré (' + cite('podlogar22') + ' ; ' + cite('meininger26') + ').') :
    point('Pendant', 3, d < 45 ? 'Sous 45 minutes, les glucides pendant l\'effort n\'apportent rien (' + cite('acsm16') + ').' : d < 60 ? 'De 45 à 60 minutes, un bain de bouche ou de petites gorgées sucrées suffisent, et seulement quand c\'est intense (' + cite('acsm16') + ').' :
      d < 150 ? 'Jusqu\'à 2 h 30, les consensus donnent 30 à 60 g/h (' + cite('acsm16') + ' ; ' + cite('uci26') + '). Plus la séance brûle, plus tu montes.' : 'Au-delà de 2 h 30, ils montent jusqu\'à 90 g/h avec un mélange de glucose et de fructose (' + cite('jeuk14') + ' ; ' + cite('morton26') + '). Plus la séance brûle, plus tu montes.'));
  if (r.etat !== 'enchaine') L.push(point('Glucides après', r.urgent ? 3 : 2, r.urgent ? 'Une autre séance arrive : 1 à 1,2 g/kg par heure refait les réserves au plus vite (' + cite('refaire17') + ').' : 'Sans séance proche, c\'est le total de la journée qui refait les réserves (' + cite('refaire17') + '). En mettre la moitié dans les 3 heures est un réglage de la page.'));
  if (r.etat !== 'enchaine') L.push(point('Protéines après', 2, muscu || d < 60 ? '0,3 g/kg : le muscle ne construit presque rien de plus au-delà (' + cite('witard25') + ').' : '0,4 g/kg, et c\'est bon dès 0,3. Les mesures donnent environ 0,5 après l\'endurance, avec une marge de 0,26 à 0,72 (' + cite('witard25') + ').'));
  if (!eau && !muscu && p.mlh) L.push(point('Boire', 2, '65 % de la sueur estimée. Même les meilleures prédictions se trompent facilement de 0,4 litre par heure (' + cite('jay24') + ') : pèse-toi avant et après une sortie, et la page corrige les suivantes.' + (p.sodiumH && !p.selUtile ? ' Même sur un marathon, le sodium n\'a pas besoin d\'être remplacé (' + cite('cubbin22') + ').' : '')));
  const [bas, haut] = labos();
  L.push(muscu ? point('Glucides brûlés', 1, 'La part des glucides est fixée à 62 % de l\'énergie, faute de mesure simple pour la muscu.') : eau ? point('Glucides brûlés', 1, 'Le calcul vient du vélo. Dans l\'eau, c\'est une extrapolation : l\'intensité est rapportée à la VO2max de nage, plus basse d\'environ 22 % que celle du vélo chez des triathlètes (' + cite('roels05') + ').') :
    point('Glucides brûlés', 2, 'Calculés selon l\'intensité, la durée et ce que tu manges (' + cite('roth22') + '). Face à cinq études en labo, le résultat va ' + autour([bas, haut]) + ' de la mesure.'));
  L.push(point('Calories', muscu ? 1 : 2, s.kcal > 0 ? 'Elles viennent de ta montre ou de ta saisie. Les montres se trompent souvent de plus de 10 %, dans un sens ou dans l\'autre (' + cite('driscoll20') + ').' : eau && s.series ? 'Estimées série par série, d\'après leur allure et ton allure au seuil' + (seuilN ? ', ' + Math.floor(seuilN.s / 60) + '\'' + String(seuilN.s % 60).padStart(2, '0') + ' aux 100 m' : '') + '. Au seuil, la page compte 68 % de ta VO2max : elle combine deux études (' + cite('roels05') + ' ; ' + cite('espada15') + ').' :
    eau && s.km ? 'Estimées d\'après la distance et ton poids. Quatorze pentathlètes mesurés dans l\'eau dépensent presque autant par mètre (' + cite('demarie22') + '). La technique compte beaucoup : un bon nageur dépense moins à la même vitesse (' + cite('toussaint90') + ' ; ' + cite('zamparo05') + ').' :
    muscu ? (q.kcalMinMuscu ? 'Estimées d\'après tes séances de muscu déjà faites.' : 'Estimées d\'après ton poids et la durée.') : s.sport === 'course' && s.km && !blocs ? (q.kcalKm ? 'Estimées d\'après tes courses des 90 derniers jours.' : '1 kcal par kilo et par km, la moyenne des coureurs entraînés (' + cite('barnes15') + ').') : s.ressenti ? 'Estimées d\'après ton ressenti et ta VO2max.' : 'Estimées d\'après l\'intensité prévue et ta VO2max.'));
  if (s.ressenti) L.push(point('Ressenti', 2, 'Échelle de 1 à 10. Jusqu\'à 4, l\'effort reste sous le premier seuil ; dès 7, il dépasse le second (' + cite('seiler06') + '). ' + (eau ? 'Dans l\'eau, des nageurs d\'élite passent le premier seuil dès 4 (' + cite('ieno20') + '). ' : '') + (s.kcal > 0 || s.km && (eau || s.sport === 'course') || blocs || muscu ? 'Il ne change pas tes cibles : il sert à voir si une séance te paraît plus dure quand tu as peu mangé.' : 'Il sert ici à estimer l\'intensité, faute de calories.')));
  return pli('s-' + id, 'D\'où viennent ces chiffres ?', L);
}

/* Fourchettes des consensus pour la journée, selon le temps d'endurance. */
const fourchette = h => h < .6 ? [3, 5, 'une journée légère'] : h < 1.3 ? [5, 7, 'environ 1 h de sport'] : h < 4 ? [6, 10, '1 à 3 h de sport'] : [8, 12, '4 h de sport ou plus'];
function pourquoiJour(J, q) {
  const c = J.cible, base = Math.round(M.K.GLU_BASE * q.poids), travail = Math.max(0, c.Gmin - base), reste = c.G - base - travail, L = [], n = x => g1(x, 0);
  const h = somme(J.seances, s => s.sport === 'muscu' ? 0 : s.min) / 60, [mini, maxi, mot] = fourchette(h), k = Math.round(c.gkg * 10) / 10;
  if (c.charge) L.push(point('Glucides', 3, 'Tu prépares une course : ' + g1(c.gkg) + ' g/kg pour partir plein. Les consensus donnent 10 à 12 g/kg pendant 36 à 48 heures avant une épreuve de plus de 90 minutes (' + cite('acsm16') + '), et un seul jour peut suffire au repos (' + cite('bussau02') + ').'));
  else {
    L.push(point('Glucides', 2, n(base) + ' g de base (3 g/kg)' + (travail >= 5 ? ' + ' + n(travail) + ' g brûlés à l\'entraînement' : '') + (reste >= 5 ? ' + ' + n(reste) + ' g pour couvrir le reste de l\'énergie' : reste <= -5 ? ' − ' + n(-reste) + ' g parce que tu vises une perte de poids ou que le plafond de 12 g/kg est atteint' : '') + '. Le principe : manger selon le travail demandé (' + cite('impey18') + '). Les séances d\'hier et de demain comptent un peu, pour refaire puis préparer les réserves.'));
    L.push(point('Assez ?', 3, 'Pour ' + mot + ', les consensus donnent ' + mini + ' à ' + maxi + ' g/kg (' + cite('acsm16') + ' ; ' + cite('vitale19') + '). Ta cible est à ' + g1(k) + '.' + (k > maxi + .05 ? ' Elle dépasse à cause des séances d\'hier ou de demain, ou de ta grosse dépense.' : k < mini - .05 ? ' Elle est en dessous parce que tes séances du jour brûlent peu.' : '')));
  }
  L.push(point('Protéines', 3, g1(c.P / q.poids) + ' g/kg. Les études chez l\'endurant donnent 1,8, et 2 les jours de repos (' + cite('witard25') + ') ; l\'UCI, 1,6 à 2,1 (' + cite('uciPlan') + ').'));
  L.push(point('Énergie', 2, n(q.rmr) + ' kcal au repos (' + cite('oneill23') + ') + ' + n(c.neat || q.neat) + ' à côté du sport, ' + (c.pas != null ? 'dont tes ' + n(Math.round(c.pas * 10) * 100) + ' pas de ce jour-là, séances retirées' : q.kpas > 0 ? 'pour environ ' + n(Math.round(q.kpas * 10) * 100) + ' pas, ta moyenne' : 'pour environ ' + n(M.K.KPAS * 1000) + ' pas') + ' + ' + n(J.net) + ' pour les séances, qui font encore brûler un peu après (' + cite('laforgia06') + '), plus environ 10 % pour digérer.' + (q.faim > 0 ? ' Tu as dit avoir souvent faim : + ' + q.faim + ' %.' : '')));
  L.push(point('Un minimum', 2, 'Les athlètes d\'endurance mesurés dépensent en moyenne 68 kcal par kilo et par jour (' + cite('heyden17') + '). Tu es à ' + n(c.kcal / q.poids) + '. L\'écart d\'une personne à l\'autre est grand : si tu as encore faim, mange.'));
  return pli('jour', 'D\'où vient cette cible ?', L);
}

/* L'eau de la journée : la base, la sueur, et leurs limites. */
function pourquoiEau(J, q) {
  const x = J.eau, l = ml => g1(ml / 1000) + ' litre' + (ml >= 2000 ? 's' : ''), L = [point('La base', 2, 'Pour une activité modérée, ' + (q.sexe === 'f' ? '2 litres par jour chez la femme' : '2,5 litres par jour chez l\'homme') + ', eau des aliments comprise (' + cite('efsa10') + '). En France, les aliments en apportent 35 à 38 % (' + cite('arm18') + ') : il reste environ ' + l(x.base) + ' à boire. Cette référence vient surtout de ce que les gens boivent : le besoin exact de chacun n\'est pas connu.')];
  if (x.sueur) L.push(point('Tes séances', 1, 'Environ ' + l(x.sueur) + ' de sueur, d\'après l\'énergie dépensée et la saison. Une prédiction se trompe facilement de 0,4 litre par heure (' + cite('jay24') + ') : une pesée avant et après la remplace.'));
  L.push(point('Pas plus que ta soif', 2, 'Boire trop d\'un coup présente aussi un risque : le sodium du sang se dilue (' + cite('dermott17') + '). Au repos, le corps n\'élimine qu\'environ 0,8 litre par heure (' + cite('noakes01') + '). Prends ce chiffre comme un repère, pas comme un quota.')); return pli('eau', 'D\'où vient ce repère ?', L);
}

/* Se peser autour d'une séance : d'où vient ce qu'il faut boire. */
const pourquoiPesee = () => pli('pesee', 'D\'où vient ce calcul ?', [
  point('1 kg perdu, environ 1 litre', 2, 'Pendant l\'effort, le poids qui part est surtout de l\'eau. Ce que tu as bu s\'y ajoute pour connaître ta sueur. Un repas, les toilettes ou des vêtements trempés faussent la mesure (' + cite('cheuvront17') + ').'),
  point('Boire plus que la perte', 2, 'Une partie de ce que tu bois repart dans les urines : boire juste la perte ne suffit pas (' + cite('shirreffs96') + '). Le consensus sur la chaleur va de 1 à 1,5 fois la perte (' + cite('racinais15') + '). Ici : la perte plus un tiers, ou plus la moitié si une autre séance suit dans les 6 heures. Le tiers et les 6 heures sont des réglages.'),
  point('Avec du sel ou un repas', 2, 'Sans assez de sodium, boire plus fait surtout uriner plus (' + cite('shirreffs96') + ' ; ' + cite('evans17') + ').'),
  point('La limite de 2 %', 2, 'On cherche en général à ne pas perdre plus de 2 % de son poids pendant l\'effort (' + cite('acsm07') + '). C\'est discuté : à vélo, jusqu\'à 4 % n\'a parfois rien changé (' + cite('racinais15') + ').')]);

/* ───────── Méthode : le tableau des études ───────── */
/* Une seule échelle pour toutes : l'écart à la mesure, de −40 à +40 %. Bande : écart habituel entre athlètes. */
const MAX = 40, place = x => (50 + 50 * Math.max(-1, Math.min(1, 100 * x / MAX))).toFixed(1) + '%';
function tableau() {
  const T = comparer(), tous = T.flatMap(x => x[1]), nb = tous.filter(e => e.dedans).length, val = (x, u) => (u === 'g/kg' ? g1(x) : g1(Math.round(u === 'kcal' ? x / 10 : x) * (u === 'kcal' ? 10 : 1), 0)) + ' ' + u;
  const rang = e => { const b = e.sd / e.m, ou = e.dedans ? 'dans l\'écart' : e.ecart > 0 ? 'au-dessus' : 'en dessous';
    return '<li class="etude"><div class="qui"><b>' + e.qui + '</b><span>' + cite(e.ref) + (e.sup ? '. Supposé : ' + e.sup : '') + (e.note ? (e.sup ? ' ; ' : ' : ') + e.note : '') + '</span></div><div class="axe" aria-hidden="true"><i class="ecart" style="left:' + place(-b) + ';right:calc(100% - ' + place(b) + ')"></i><i class="mesure"></i><i class="ravito' + (e.dedans ? '' : ' hors') + '" style="left:' + place(e.ecart) + '"></i></div><dl><div><dt>Mesuré</dt><dd>' + val(e.m, e.u) + '</dd></div><div><dt>' + racine.Donnees.SRC.appli + '</dt><dd>' + val(e.r, e.u) + '</dd></div><div><dt>Écart</dt><dd>' + pct(e.ecart) + '<small>' + ou + '</small></dd></div></dl></li>'; };
  return { nb, total: tous.length, html: '<div class="cle-etudes" aria-hidden="true"><span><i class="ravito"></i>' + racine.Donnees.SRC.appli + '</span><span><i class="mesure"></i>Mesuré</span><span><i class="ecart"></i>Écart habituel entre athlètes</span></div>' + T.map(([nom, l]) => '<h3>' + nom + '</h3><ul class="etudes">' + l.map(rang).join('') + '</ul>').join('') };
}
/* Les phrases du haut de la section, avec leurs chiffres du moment. */
function resume() {
  const T = comparer(), de = n => T.find(x => x[0].startsWith(n))[1], e = de('Glucides mangés').map(x => x.ecart), gros = de('Énergie').slice(2).map(x => Math.abs(Math.round(100 * x.ecart))), [b, h] = labos(), c = consensus();
  return { sources: new Set(T.flatMap(x => x[1].map(y => y.ref))).size, nb: T.flatMap(x => x[1]).filter(x => x.dedans).length, total: T.flatMap(x => x[1]).length, mange: autour(e), capling: cite('capling17'),
    gros: Math.min(...gros) + ' à ' + Math.max(...gros) + ' %', labo: autour([b, h]), n: c.n, dedans: c.dedans, haut: g1(c.haut), bas: c.bas <= .05 ? 'Aucune n\'est en dessous.' : 'La plus basse est ' + g1(c.bas) + ' g/kg en dessous.' };
}
const sources = () => Object.values(REF).sort((a, b) => a[2].localeCompare(b[2], 'fr')).map(([, d, t, lu]) => '<li><a href="' + lien(d) + '">' + t + '</a> <small class="lu">' + (lu ? 'article complet' : 'résumé') + '</small></li>').join('');

racine.Preuves = { REF, cite, NIVEAU, etiq, comparer, consensus, pourquoi, pourquoiJour, pourquoiEau, pourquoiPesee, fourchette, tableau, resume, sources, labos };
})(typeof globalThis !== 'undefined' ? globalThis : window);
