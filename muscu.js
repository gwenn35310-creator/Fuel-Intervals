/* muscu.js : ce que disent les séances de musculation.
   Fonctions pures. On lui donne les séances lues par strava.js, il rend courbes, records, équilibre, oublis et une proposition de séance.
   Charges en kg, au total (deux haltères de 15 = 30). */
(function (racine) {
'use strict';
const X = racine.Exos, E = X.EXOS, { mediane } = racine.Strava, dec = racine.Coros.decaler;
const somme = (l, f = x => x) => l.reduce((s, x) => s + (f(x) || 0), 0), borne = (x, a, b) => Math.min(b, Math.max(a, x));
const ecartJours = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5);
const lundi = j => dec(j, -((new Date(j + 'T12:00').getDay() + 6) % 7));

/* ───────── Maximum estimé ───────── */
/* Répétitions possibles à chaque pourcentage du maximum (Nuzzo 2024, 269 études) : [répétitions, % du 1RM]. */
const TABLES = { general: [[1, 100], [5, 90], [15, 70]], couche: [[1, 100], [4, 90], [8.8, 80], [14.1, 70]], presse: [[1, 100], [9, 90], [13.1, 80], [19, 70]] };
const table = cle => { const e = E[cle]; return !e ? TABLES.general : e.mvt === 'pousse_h' ? TABLES.couche : ['presse', 'presse_1j', 'hack', 'squat_guide'].includes(cle) ? TABLES.presse : TABLES.general; };
function pct(r, T) { // entre deux repères, droite sur le logarithme des répétitions
  let i = 0; while (i < T.length - 2 && r > T[i + 1][0]) i++;
  const [a, x] = T[i], [b, y] = T[i + 1]; return x + (y - x) * (Math.log(Math.max(1, r)) - Math.log(a)) / (Math.log(b) - Math.log(a));
}
const repsPour = (p, T) => { for (let r = 1; r <= 20; r += 0.1) if (pct(r, T) <= p) return r; return 20; };
const MAXI = 12; // au-delà de 12 répétitions possibles, l'estimation ne vaut plus rien

/* ───────── Ce qui compte ───────── */
const estBas = e => e.p.some(m => X.BAS.includes(m)), estHaut = e => !estBas(e) && e.p.some(m => X.HAUT.includes(m));
const explosif = x => { const e = E[x.cle]; return x.partie !== 'prep' && (e.genre === 'saut' || e.genre === 'puissance' || x.explosif || x.partie === 'explo'); };
const categorie = x => { const e = E[x.cle]; return explosif(x) ? 'explo' : estBas(e) ? 'bas' : estHaut(e) ? 'haut' : 'tronc'; };
/* Haut, bas ou les deux, d'après les séries de travail. */
function foyer(l) { const BH = {}; for (const x of l) { if (!E[x.cle] || !valable(x)) continue; const e = E[x.cle], k = estBas(e) ? 'bas' : estHaut(e) ? 'haut' : 'tronc'; BH[k] = (BH[k] || 0) + travail(x).length; } if (!BH.bas && !BH.haut && !BH.tronc) return null; const t = (BH.bas || 0) + (BH.haut || 0) || 1; return (BH.bas || 0) / t >= 0.7 ? 'bas' : (BH.haut || 0) / t >= 0.7 ? 'haut' : 'mixte'; }
/* Séries de travail : sans les montées en charge (moins de 65 % de la charge du jour, avant elle). */
function travail(x) { const h = Math.max(0, ...x.sets.map(s => s.kg || 0)); if (!h) return x.sets; const i = x.sets.findIndex(s => s.kg === h); return x.sets.filter((s, j) => j >= i || (s.kg || 0) >= 0.65 * h); }
/* Du bas du corps sans charge ni saut ni maintien : de l'entretien, pas une série difficile. */
const facile = x => { const e = E[x.cle]; return estBas(e) && e.genre === 'force' && !x.sets.some(s => s.kg) && !DUR.test(x.cle); };
const valable = x => x.cle && E[x.cle] && !['mob', 'cardio'].includes(E[x.cle].genre) && x.sets.length;

/* Durs sans charge : ils comptent comme des séries de travail. */
const TIRE_SEUL = /^traction|^rowing_inv$|^muscle_up$|^corde_lisse$/, ISCHIO_SEUL = /^nordic(_assiste)?$|^ghr$|^razor$|^leg_curl_(ballon|glisse)$/, DUR = /^(nordic|nordic_quad|nordic_assiste|ghr|razor|mollet_1j|mollet_exc|copenhague\w*|pistol|squat_1j|skater|sissy)$/;
/* Repères sur 4 semaines. but : nombre de séances sur 28 jours. preuve : 'etudes' ou 'pratique'. */
const PILIERS = [
  { id: 'jambes', titre: 'Reviens au lourd pour les jambes', nom: 'Jambes, lourd', but: 4, poids: 10, preuve: 'etudes', src: ['llanos', 'spiering'], fort: x => !x.explo && x.lourd > 0 && ['squat', 'charniere', 'unilateral'].includes(x.mvt), leger: x => !x.explo && x.kg > 0 && ['squat', 'charniere', 'unilateral'].includes(x.mvt),
    pourquoi: 'C\'est le travail qui rend la foulée plus économe, surtout à haute vitesse et avec une VO2max élevée. Une séance par semaine suffit à garder la force, tant que la charge reste haute.', niveau: 'Méta-analyse, 652 coureurs, preuve modérée', choix: ['hip_thrust', 'squat', 'trapbar', 'rdl', 'squat_av', 'demi_squat', 'squat_guide', 'presse'], cible: [3, 6, 3], manque: 'pas de série lourde', mieux: 'trop léger pour compter comme lourd' },
  { id: 'mollets', titre: 'Charge tes mollets', nom: 'Mollets, avec charge', but: 4, poids: 9, preuve: 'etudes', src: ['bohm', 'llanos'], fort: x => x.p.includes('mollet') && x.mvt === 'mollets' && x.kg > 0, leger: x => x.p.includes('mollet') && x.mvt === 'mollets',
    pourquoi: 'Le mollet et le tendon d\'Achille portent la foulée. Chez 13 coureurs loisir, 14 semaines de poussées très lourdes tenues 3 secondes les ont rendus plus forts et plus raides, et la course a coûté 4 % d\'énergie en moins.', niveau: 'Petite étude contrôlée ; l\'effet de ce travail seul n\'est pas net dans la méta-analyse', choix: ['mollet', 'mollet_1j', 'mollet_assis'], cible: [6, 10, 3], manque: 'aucune série chargée', mieux: 'fait sans charge seulement' },
  { id: 'explosif', titre: 'Remets des sauts', nom: 'Sauts et explosif', but: 4, poids: 7, preuve: 'etudes', src: ['llanos'], fort: x => x.genre === 'saut' || (x.explo && x.bas), leger: x => x.explo,
    pourquoi: 'Les sauts améliorent aussi l\'économie de course, aux allures faciles : jusqu\'à 12 km/h dans les études.', niveau: 'Méta-analyse, petit effet, preuve modérée', choix: ['box_jump', 'broad_jump', 'drop_jump', 'squat_jump', 'pogo', 'swing', 'clean'], cible: [3, 5, 3], manque: 'aucun saut', mieux: 'explosif du haut du corps seulement' },
  { id: 'tirage', titre: 'Tire plus souvent', nom: 'Tirage', but: 4, poids: 7, preuve: 'pratique', src: [], fort: x => ['tire_h', 'tire_v'].includes(x.mvt) && x.partie !== 'prep' && (x.kg > 0 || TIRE_SEUL.test(x.cle)), leger: x => ['tire_h', 'tire_v'].includes(x.mvt),
    pourquoi: 'C\'est le geste de la nage, et ce qui équilibre les développés.', choix: ['traction', 'tirage_v', 'rowing', 'low_row', 'rowing_app'], cible: [5, 8, 3], manque: 'aucun tirage chargé', mieux: 'à l\'élastique seulement' },
  { id: 'coiffe', titre: 'Soigne l\'arrière de tes épaules', nom: 'Arrière d\'épaule et coiffe', but: 8, poids: 6, preuve: 'etudes', src: ['tavares', 'yoma'], tout: true, fort: x => x.mvt === 'epaule' && x.cle !== 'shrug' && (x.p.includes('coiffe') || x.p.includes('hautdos')), leger: () => false,
    pourquoi: 'Chez des nageurs, deux séances par semaine pendant 12 semaines ont limité le déséquilibre des rotateurs de l\'épaule. Sur la douleur, l\'effet semble réel mais les études sont fragiles.', niveau: 'Un essai randomisé et une revue de 14 études', choix: ['rot_ext', 'face_pull', 'reverse_fly'], cible: [12, 15, 2], manque: 'pas fait', mieux: '' },
  { id: 'unejambe', titre: 'Travaille une jambe à la fois', nom: 'Une jambe à la fois', but: 4, poids: 5, preuve: 'pratique', src: [], fort: x => x.mvt === 'unilateral' && x.kg > 0 && !x.explo, leger: x => x.uni && x.bas,
    pourquoi: 'Courir, c\'est sauter d\'une jambe sur l\'autre. Ce travail montre aussi les écarts entre les deux côtés.', choix: ['bulgare', 'fente', 'fente_arr', 'rdl_1j', 'step_up', 'hip_thrust_1j'], cible: [6, 8, 2], manque: 'pas de travail sur une jambe avec charge', mieux: 'au poids du corps seulement' },
  { id: 'ischios', titre: 'Cible tes ischio-jambiers', nom: 'Ischio-jambiers', but: 4, poids: 5, preuve: 'pratique', src: [], fort: x => x.p.includes('ischio') && x.genre === 'force' && (x.kg > 0 || ISCHIO_SEUL.test(x.cle)) && !x.explo, leger: x => x.p.includes('ischio') || x.s.includes('ischio'),
    pourquoi: 'Ils freinent la jambe à chaque foulée rapide. Un exercice hanche et un exercice genou se complètent.', choix: ['rdl', 'leg_curl', 'rdl_1j', 'nordic'], cible: [6, 8, 3], manque: 'pas travaillés directement', mieux: 'aidés par d\'autres exercices, pas travaillés directement' },
  { id: 'poussee', titre: 'Garde un développé par semaine', nom: 'Poussée', but: 3, poids: 3, preuve: 'pratique', src: [], fort: x => ['pousse_h', 'pousse_v'].includes(x.mvt) && x.partie !== 'prep' && x.kg > 0, leger: x => ['pousse_h', 'pousse_v'].includes(x.mvt),
    pourquoi: 'Une séance par semaine suffit à garder l\'acquis quand la charge reste haute.', choix: ['dc', 'di_h', 'dm_h', 'landmine', 'chest_press'], cible: [5, 8, 3], manque: 'aucun développé', mieux: 'au poids du corps seulement' },
  { id: 'tronc', titre: 'Remets du gainage', nom: 'Tronc', but: 4, poids: 3, preuve: 'pratique', src: [], fort: x => x.mvt === 'tronc' && x.partie !== 'prep', leger: x => x.mvt === 'tronc',
    pourquoi: 'Il transmet la force entre le haut et le bas, dans l\'eau comme en course.', choix: ['abwheel', 'pallof', 'planche_lat', 'planche'], cible: [8, 12, 2], manque: 'pas fait', mieux: 'à l\'échauffement seulement' },
  { id: 'hanche', titre: 'Travaille tes adducteurs', nom: 'Adducteurs et abducteurs', but: 3, poids: 4, preuve: 'pratique', src: [], fort: x => x.mvt === 'hanche' && (x.p.includes('adducteur') || x.p.includes('abducteur')), leger: x => x.p.includes('adducteur') || x.s.includes('adducteur'),
    pourquoi: 'Ils tiennent le bassin quand une seule jambe porte.', choix: ['copenhague', 'adducteur', 'abducteur'], cible: [8, 12, 2], manque: 'pas travaillés directement', mieux: 'aidés par d\'autres exercices, pas travaillés directement' }
];

/* Les limites écrites dans le plan (« squats sans charge seulement », « pas de flexion chargée ») passent avant toute proposition.
   Renvoie les phrases telles quelles, et la zone du corps dont elles parlent. */
const ZONES = { genou: 'genou', dos: 'dos', hanche: 'hanche', epaule: 'épaule', cheville: 'cheville', ischio: 'ischio-jambiers', coude: 'coude' };
function consignes(textes) {
  const l = [], z = {}, parle = [['genou', /genou|rotul|quadriceps|fentes?|flexion/], ['coude', /coude|triceps|epicondyl/], ['epaule', /epaule|coiffe/], ['dos', /\bdos\b|lombaire/], ['cheville', /cheville|mollets?|achille|tendon/], ['hanche', /hanche|adducteur|psoas/], ['ischio', /ischio/]];
  for (const t of textes) for (const f of String(t || '').split(/[.!]+(?=\s|$)|\n+/)) {
    const p = X.plat(f); if (!/\b(seulement|uniquement|pas de|pas d|sans charge|aucune?|evite\w*|interdit\w*|douce?|douleur|menage\w*|protege\w*|attention)\b/.test(p)) continue;
    const c = parle.find(([, r]) => r.test(p)); if (!c) continue; if (!l.includes(f.trim())) l.push(f.trim()); z[c[0]] = (z[c[0]] || 0) + 1;
  }
  return { phrases: l, zone: Object.keys(z).sort((a, b) => z[b] - z[a])[0] || '' };
}

/* ───────── La séance proposée ───────── */
/* Par partie, des places dans l'ordre d'utilité, puis une réserve (« + »). Une place prend, dans sa liste, l'exercice que l'athlète fait le plus.
   Vide, parce qu'il ménage une zone, elle laisse servir la suivante, puis la réserve : la séance garde sa taille. Après « | », les répétitions, si elles changent. */
const PLACES = [['Explosif', [3, 5], 3], ['Force', [5, 8], 3], ['Accessoires', [8, 12], 3], ['Prévention', [8, 12], 2]];
const PLANS = {
  bas: [
    ['box_jump squat_jump drop_jump trapbar_jump', 'broad_jump fente_saut bond_lat', 'swing clean kb_clean', 'mb mb_arriere mb_rot mb_slam|4 6', '+swing mb mb_rot mb_arriere mb_slam kb_clean high_pull pompe_explo|4 6'],
    ['squat trapbar squat_av demi_squat squat_guide presse hack|3 6', 'rdl rdl_h sdt trapbar', 'hip_thrust hip_thrust_b pont|3 6', 'leg_curl leg_curl_assis leg_curl_couche nordic|6 8', '+rdl_1j hip_thrust_1j good_morning pont_1j hyperext|6 8'],
    ['bulgare fente_arr step_up split_squat fente fente_march hip_thrust_1j rdl_1j|6 8', 'mollet mollet_1j mollet_presse|6 10', 'leg_curl_assis leg_curl leg_curl_couche leg_ext', '+adducteur abducteur mollet_assis pont_1j hyperext kickback_p donkey_kick pont'],
    ['copenhague adducteur abducteur copenhague_court squeeze', 'pallof planche_lat bird_dog', 'tibial soleaire mollet_iso tibial_bar|12 15', 'planche abwheel deadbug hollow', '+abducteur planche_lat hollow bird_dog hip_hike monster_walk']
  ],
  haut: [
    ['pompe_explo mb push_press|4 6', 'mb_slam mb mb_rot|4 6', 'push_press push_press_h clean swing kb_clean', 'mb_rot mb_arriere|4 6', '+swing mb_rot mb_arriere kb_clean box_jump squat_jump high_pull|4 6'],
    ['traction tirage_v traction_neutre tirage_neutre tirage_v_m', 'dc di_h dc_h di chest_press', 'rowing low_row rowing_m rowing_app', 'dm_h dm landmine dm_machine|6 8', '+rowing_1 low_row1 rowing_app rowing_m rowing_inv|6 8'],
    ['elev_lat elev_lat_p elev_front', 'low_row1 rowing_1 pullover rowing_app', 'dm_h landmine arnold', '+reverse_fly pullover scaption oiseau_p curl_marteau curl triceps_p shrug|10 15'],
    ['rot_ext rot_ext_h rot_ext_haut rot_int|10 15', 'face_pull reverse_fly band_pull elev_y ytw|10 15', 'pallof planche_lat bird_dog', 'planche abwheel deadbug hollow', '+planche_lat scap serratus hollow bird_dog']
  ],
  mixte: [
    ['box_jump squat_jump broad_jump trapbar_jump', 'pompe_explo mb mb_slam|4 6', 'clean swing push_press kb_clean', 'broad_jump fente_saut bond_lat', '+swing mb mb_rot mb_arriere mb_slam kb_clean high_pull|4 6'],
    ['hip_thrust squat trapbar squat_av presse|3 6', 'traction tirage_v rowing low_row', 'dc di_h dc_h dm_h landmine chest_press', 'rdl rdl_h trapbar leg_curl', '+low_row rowing rowing_1 tirage_v rowing_app rdl_1j hip_thrust_1j|6 8'],
    ['mollet mollet_1j mollet_presse|6 10', 'bulgare fente_arr step_up split_squat rdl_1j hip_thrust_1j|6 8', 'elev_lat dm_h low_row1 rowing_1', '+reverse_fly low_row1 rowing_1 adducteur abducteur pont_1j hyperext oiseau_p'],
    ['copenhague adducteur abducteur copenhague_court', 'rot_ext face_pull reverse_fly|10 15', 'pallof planche planche_lat abwheel', 'tibial soleaire mollet_iso|12 15', '+planche_lat planche face_pull hollow bird_dog scap hip_hike']
  ]
};
/* Combien par partie, selon la durée prévue : 10 exercices en une heure, 13 en 1 h 15, 14 en 1 h 30. */
const taille = min => !(min > 0) ? [3, 3, 3, 4] : min <= 60 ? [2, 2, 3, 3] : min < 85 ? [3, 3, 3, 4] : min < 105 ? [3, 4, 3, 4] : [4, 4, 3, 4];
/* Deux exercices trop proches pour la même séance : squat et presse, deux leg curls, tractions et tirage, machine à adducteurs et Copenhagen. */
const PROCHES = /^(squat|unilateral|charniere|ischio|tire_|pousse_|tronc|bras)/, famille = c => { const e = E[c]; return e.mvt === 'hanche' ? 'hanche ' + e.p.join(' ') : PROCHES.test(e.mvt) && e.genre !== 'puissance' && c !== 'pullover' ? [e.mvt, e.genre, e.p.join(' '), e.u].join() : c; }; // le pull-over reste à part : bras tendus, le geste de la nage

function creer(L, o) {
  const auj = o.auj, zones0 = [].concat(o.zone || []).filter(Boolean), memo = {}, une = (k, f) => k in memo ? memo[k] : (memo[k] = f());
  const vues = L.filter(s => s.date <= auj), avec = vues.filter(s => s.exos.some(valable));
  const rirs = avec.flatMap(s => s.exos).filter(x => x.rir != null).map(x => x.rir), reserve = rirs.length >= 3 ? mediane(rirs) : 2;

  /* Chaque passage sur un exercice, du plus ancien au plus récent. */
  const passages = {};
  for (const s of avec) for (const x of s.exos) {
    if (!valable(x)) continue;
    const e = E[x.cle], T = table(x.cle), W = travail(x), rir = x.rir ?? reserve, explo = explosif(x), kg = Math.max(0, ...W.map(y => y.kg || 0));
    let rm = null; if (kg && !explo && !x.leger && x.partie !== 'prep' && !e.pdc && e.genre === 'force') for (const y of W) if (y.kg && y.r && y.r + rir <= MAXI) { const bas = y.kg / pct(y.r, T) * 100, haut = y.kg / pct(y.r + rir, T) * 100; if (!rm || bas + haut > rm[0] + rm[1]) rm = [bas, haut]; }
    const haut = W.filter(y => (y.kg || 0) === kg), p = { id: s.id, date: s.date, debut: s.debut, seance: s.nom, cle: x.cle, partie: x.partie, explo, leger: !!x.leger, sets: W, tous: x.sets, n: W.length, kg, r: Math.max(0, ...haut.map(y => y.r || 0)) || null, s: Math.max(0, ...haut.map(y => y.s || 0)) || null, nHaut: haut.length, reps: somme(W, y => y.r), vol: somme(W, y => (y.kg || 0) * (y.r || 0)), rm, rir: x.rir, duo: x.duo, notes: s.source === 'notes' || !!x.notes, toi: !!x.toi, x,
      mvt: e.mvt, genre: e.genre, p: e.p, s2: e.s, uni: e.u, bas: estBas(e), facile: facile(x), lourd: 0 };
    p.s = p.kg ? p.s : Math.max(0, ...W.map(y => y.s || 0)) || null; (passages[x.cle] ||= []).push(p);
  }
  const milieu = p => p.rm ? (p.rm[0] + p.rm[1]) / 2 : 0;
  for (const k in passages) for (const p of passages[k]) if (p.kg && !p.explo) { // lourd : au moins 80 % du meilleur maximum estimé des six derniers mois
    const ref = Math.max(0, ...passages[k].filter(q => q.date <= p.date && ecartJours(q.date, p.date) <= 182).map(milieu)); if (ref) p.lourd = p.sets.filter(y => (y.kg || 0) >= 0.795 * ref && y.r).length;
  }
  const tous = Object.values(passages).flat(), depuis = n => dec(auj, -n + 1), dans = (n, f = () => true) => tous.filter(p => p.date >= depuis(n) && f(p));

  /* ───── Une séance, résumée ───── */
  const resume = s => une('s' + s.id, () => {
    const c = { bas: 0, haut: 0, tronc: 0, explo: 0 }, l = s.exos.filter(x => valable(x) && x.partie !== 'prep'); let vol = 0;
    for (const x of l) { const W = travail(x); c[categorie(x)] += W.length; vol += somme(W, y => (y.kg || 0) * (y.r || 0)); }
    const n = c.bas + c.haut + c.tronc + c.explo, focus = n ? foyer(l) : null;
    return { n, cat: c, vol, focus, exos: l, oublis: s.oublis || [], prep: s.exos.filter(x => valable(x) && x.partie === 'prep'), douteux: l.filter(x => x.doute).length };
  });

  /* ───── Semaines ───── */
  const semaines = (n = 12) => une('w' + n, () => {
    const l0 = lundi(auj), W = []; for (let i = n - 1; i >= 0; i--) W.push({ lundi: dec(l0, -7 * i), seances: [], cat: { bas: 0, haut: 0, tronc: 0, explo: 0 }, muscles: {}, sans: 0, min: 0, n: 0 });
    const par = Object.fromEntries(W.map(w => [w.lundi, w]));
    for (const s of vues) { const w = par[lundi(s.date)]; if (!w) continue; w.min += s.min; w.seances.push(s); const r = resume(s); if (!r.n) { w.sans++; continue; } for (const k in r.cat) w.cat[k] += r.cat[k]; w.n += r.n; }
    for (const p of tous) { const w = par[lundi(p.date)]; if (!w || p.partie === 'prep' || p.explo || p.facile) continue; for (const m of p.p) w.muscles[m] = (w.muscles[m] || 0) + p.n; for (const m of p.s2) w.muscles[m] = (w.muscles[m] || 0) + p.n / 2; }
    return W;
  });

  /* ───── Les exercices ───── */
  const exo = cle => une('e' + cle, () => {
    const l = passages[cle] || [], e = E[cle], travailles = l.filter(p => p.partie !== 'prep'), pleins = travailles.filter(p => !p.leger && (e.genre !== 'force' || !p.explo)); if (!travailles.length) return null;
    const rec = {}; for (const p of travailles) for (const y of p.tous) if (y.kg && y.r) for (let r = 1; r <= Math.min(12, y.r); r++) if (!rec[r] || y.kg > rec[r].kg) rec[r] = { kg: y.kg, r: y.r, date: p.date, notes: p.notes };
    const charge = pleins.filter(p => p.kg).length >= Math.max(1, pleins.length / 3), mesure = charge ? 'charge' : pleins.some(p => p.s) && !pleins.some(p => p.reps) ? 'duree' : 'reps';
    const der = travailles[travailles.length - 1], six = pleins.filter(p => ecartJours(p.date, auj) <= 182), M6 = six.filter(p => p.rm);
    const valeur = p => mesure === 'charge' ? milieu(p) || 0 : mesure === 'duree' ? p.s || 0 : Math.max(0, ...p.sets.map(y => y.r || 0));
    const rec42 = pleins.filter(p => ecartJours(p.date, auj) <= 42 && valeur(p)), avant = pleins.filter(p => ecartJours(p.date, auj) > 42 && ecartJours(p.date, auj) <= 182 && valeur(p)), m1 = Math.max(0, ...rec42.map(valeur)), m0 = Math.max(0, ...avant.map(valeur));
    const tendance = !rec42.length ? 'pause' : !avant.length || rec42.length + avant.length < 3 ? 'debut' : m1 > m0 * 1.02 ? 'monte' : rec42.length >= 3 ? 'plafonne' : 'stable';
    const best = M6.reduce((a, p) => !a || milieu(p) > milieu(a) ? p : a, null);
    return { cle, nom: e.nom, mvt: e.mvt, e, l: travailles, pleins, n: travailles.length, n42: rec42.length, n6: travailles.filter(p => ecartJours(p.date, auj) <= 182).length, der, jours: ecartJours(der.date, auj), rec, mesure, tendance, gain: m0 && m1 ? m1 / m0 - 1 : null, best, rm: best ? best.rm : null, T: table(cle) };
  });
  const exos = () => une('exos', () => Object.keys(passages).map(exo).filter(Boolean).sort((a, b) => b.n6 - a.n6 || b.n - a.n));
  /* Les mouvements qui comptent : plusieurs articulations, chargés, faits au moins trois fois en six mois. */
  const principaux = () => une('main', () => exos().filter(x => !x.e.m && x.e.genre === 'force' && x.mesure === 'charge' && x.pleins.filter(p => p.rm && ecartJours(p.date, auj) <= 182).length >= 3).slice(0, 6));

  /* ───── Repères sur 28 jours ───── */
  const interdit = cle => zones0.some(z => E[cle].z.includes(z));
  const piliers = () => une('p', () => PILIERS.map(P => {
    const vu = f => { const d = new Set(); let der = null, n = 0; for (const p of tous) { if (!P.tout && p.partie === 'prep') continue; if (!f({ ...p, s: p.s2 })) continue; if (!der || p.date > der) der = p.date; if (p.date >= depuis(28)) { d.add(p.id); n += p.n; } } return { n: d.size, series: n, der, jours: der ? ecartJours(der, auj) : null }; };
    const F = vu(P.fort), G = vu(P.leger), etat = F.n >= P.but ? 'ok' : F.n >= P.but / 2 ? 'juste' : 'manque';
    const choix = P.choix.filter(c => !interdit(c)); return { ...P, ...F, etat, leger: G, manqueTexte: G.n && P.mieux ? P.mieux : P.manque, choix, limite: choix.length <= P.choix.length / 2 };
  }));
  /* « À travailler » : l'écart au repère, pondéré par son importance pour un triathlète et par ce que valent les preuves. */
  const priorites = () => une('prio', () => !avec.length ? [] : piliers().filter(P => P.etat !== 'ok' && P.choix.length).map(P => ({ ...P, note: (P.poids * (1 - P.n / P.but) + Math.min(3, (P.jours ?? 60) / 14)) * (P.limite ? 0.4 : 1) })).sort((a, b) => b.note - a.note).slice(0, 3).map(P => ({ ...P, propose: proposer(choisir(P.choix), P.cible) })));
  /* « Laissé de côté » : fait au moins trois fois en six mois, plus rien depuis quatre semaines. */
  const delaisses = () => une('del', () => exos().filter(x => x.n6 >= 3 && x.jours >= 28).sort((a, b) => b.n6 * Math.min(3, b.jours / 28) - a.n6 * Math.min(3, a.jours / 28)).slice(0, 6));
  const muscles = () => une('mus', () => { const v = {}; for (const m in X.MUSCLES) v[m] = 0; for (const p of dans(28, p => p.partie !== 'prep' && !p.explo && !p.facile)) { for (const m of p.p) v[m] += p.n; for (const m of p.s2) v[m] += p.n / 2; } return v; });
  const equilibre = () => une('eq', () => { const n = f => somme(dans(28, p => p.partie !== 'prep' && f(p)), p => p.n); return { tire: n(p => p.mvt === 'tire_h' || p.mvt === 'tire_v'), pousse: n(p => p.mvt === 'pousse_h' || p.mvt === 'pousse_v'), quad: n(p => !p.explo && !p.facile && p.p.includes('quad')), ischio: n(p => !p.explo && !p.facile && p.p.includes('ischio')) }; });
  /* Répartition des séries par charge : lourd (80 % et plus), moyen, léger. */
  const zones = () => une('z', () => { const z = { lourd: 0, moyen: 0, leger: 0, explo: 0 }; for (const p of dans(28, p => p.partie !== 'prep')) { if (p.explo) { z.explo += p.n; continue; } if (!p.kg || E[p.cle].pdc) continue; const x = exo(p.cle), ref = x && x.rm ? (x.rm[0] + x.rm[1]) / 2 : null; if (!ref) continue; for (const y of p.sets) if (y.kg) { const q = y.kg / ref; z[q >= 0.795 ? 'lourd' : q >= 0.6 ? 'moyen' : 'leger']++; } } return z; });

  /* ───── Proposer une charge ───── */
  const pasDe = cle => { const e = E[cle]; return e.h ? (e.m ? 2 : 4) : estBas(e) && !e.m && !e.u ? 5 : 2.5; }, arrondi = (kg, p, m) => Math.max(p, (m ? Math.round(kg / p) : Math.floor(kg / p + 1e-6)) * p);
  const recents = x => x.pleins.filter(p => p.kg && p.r && ecartJours(p.date, auj) <= 182); // seules les charges des six derniers mois servent de repère
  function choisir(liste, evite = [], leger) { // un exercice que l'athlète fait déjà, en laissant tourner ceux de la dernière fois ; leger : sa charge n'a pas à être connue
    const l = liste.filter(c => !interdit(c) && !evite.includes(c)); if (!l.length) return null;
    const note = c => { const x = exo(c), e = E[c]; if (!x || !x.n6) return -l.indexOf(c) - 10; const n = leger || e.pdc || e.genre !== 'force' ? x.n6 : recents(x).length; return Math.min(6, n) * 1.2 + (x.jours <= 6 ? -3 : 0) - l.indexOf(c) * 0.8; }; return l.slice().sort((a, b) => note(b) - note(a))[0];
  }
  function proposer(cle, [r0, r1, series]) {
    if (!cle) return null; const e = E[cle], x = exo(cle), base = { cle, nom: e.nom, series, reps: [r0, r1], kg: null, duo: e.h, uni: e.u, pourquoi: '' };
    if (e.genre === 'iso') { const d = x && x.der.s, s = d ? Math.min(60, Math.round((d + 5) / 5) * 5) : 30; return { ...base, reps: null, s, pourquoi: d && s > d ? 'duree' : '', avant: d ? x.der : null }; }
    if (e.genre === 'saut') return { ...base, pourquoi: x ? '' : 'nouveau' };
    const l = x ? recents(x) : []; if (!l.length) return { ...base, pourquoi: e.pdc ? (x && x.der.r ? 'pdc' : '') : 'chercher', avant: x && x.der.r ? x.der : null };
    const d = l[l.length - 1], j = ecartJours(d.date, auj), pas = pasDe(cle), rir = d.rir ?? null, proche = d.r >= r0 - 1 && d.r <= r1 + 2;
    if (j > 42) return { ...base, kg: arrondi(d.kg * 0.85, pas), avant: d, pourquoi: 'reprise' };
    if (e.genre === 'puissance') return { ...base, reps: d.r > r1 && d.r <= 12 ? [d.r, d.r] : [r0, r1], kg: d.kg, avant: d, pourquoi: 'vite' }; // en explosif, la charge reste et la vitesse monte
    if (proche) { const monte = d.r >= r1 || (rir != null && rir >= 3 && d.r >= r0) || (rir == null && d.r >= (r0 + r1) / 2); return { ...base, kg: monte ? Math.max(d.kg + pas <= d.kg * 1.1 ? arrondi(d.kg + pas, pas / 2) : d.kg, d.kg) : d.kg, avant: d, pourquoi: monte && d.kg + pas <= d.kg * 1.1 ? 'monte' : 'reps' }; }
    const ref = x.rm && e.mvt !== 'tronc' ? x.rm[0] : null; if (ref) return { ...base, kg: Math.max(arrondi(ref * pct(r1 + 1, x.T) / 100, pas, e.m), Math.round(Math.min(...l.slice(-3).map(p => p.kg)) * (r1 > d.r + 4 ? 1.2 : 1.6)) / 2), avant: d, pourquoi: 'estime' };
    return { ...base, kg: d.kg, avant: d, pourquoi: 'pareil' };
  }

  /* ───── La prochaine séance ───── */
  const focusDe = t => { const p = X.plat(t || ''); return /\b(bas|jambes?|lower)\b/.test(p) ? 'bas' : /\b(haut|upper)\b/.test(p) ? 'haut' : /mixte|full|global|total/.test(p) ? 'mixte' : null; };
  const focusConseille = () => { const l = avec.slice(-3).map(s => resume(s).focus), pb = priorites().map(P => P.id), bas = pb.filter(i => ['jambes', 'mollets', 'unejambe', 'ischios', 'hanche'].includes(i)).length, haut = pb.filter(i => ['tirage', 'coiffe', 'poussee'].includes(i)).length, d = l[l.length - 1]; return bas > haut && d !== 'bas' ? 'bas' : haut > bas && d !== 'haut' ? 'haut' : d === 'bas' ? 'haut' : d === 'haut' ? 'bas' : 'mixte'; };
  /* otes : ce que l'athlète a retiré de cette proposition. */
  const prochaine = (focus, min, otes = []) => {
    const f = focus || focusConseille(), N = taille(min), P = une('n' + f + N, () => {
      const pris = [], fam = new Set(), l = [], sage = c => !(zones0.includes('genou') && E[c].mvt === 'ischio') && !fam.has(famille(c)); // plier le genou contre une charge : seulement s'il n'y a rien d'autre
      PLACES.forEach(([partie, reps, series], i) => {
        const places = PLANS[f][i].map(s => { const [c, r] = s.replace('+', '').split('|'); return { reserve: s[0] === '+', c: c.split(' '), r: r ? r.split(' ').map(Number) : reps }; }), pleines = () => places.filter(p => p.cle).length;
        const prendre = (p, ok) => { const c = choisir(p.c.filter(ok), pris, i > 1); if (!c) return null; pris.push(c); fam.add(famille(c)); return c; };
        for (const p of places) if (!p.reserve && pleines() < N[i]) p.cle = prendre(p, sage);
        const R = places.find(p => p.reserve); for (const ok of [sage, () => true]) while (pleines() < Math.min(3, N[i])) { const cle = prendre(R, ok); if (!cle) break; places.push({ ...R, reserve: false, cle }); }
        for (const p of places) if (p.cle) l.push({ partie, ...proposer(p.cle, [...p.r, series]) });
      });
      return l;
    });
    return { focus: f, l: P.filter(x => !otes.includes(x.cle)), otes: P.filter(x => otes.includes(x.cle)).map(x => x.cle) };
  };
  /* Texte dans le format de ses notes Strava, que strava.js sait relire. */
  const kgTexte = x => { const n = v => String(Math.round(v * 10) / 10).replace('.', ','); return x.kg ? (x.duo ? '2x' + n(x.kg / 2) : n(x.kg)) + ' kg' : ''; };
  const texte = P => { let part = '', i = 0; return P.l.map(x => { const t = part !== x.partie ? (part ? '\n' : '') + x.partie + '\n' : ''; part = x.partie; i++; return t + i + '. ' + x.nom + ' : ' + x.series + ' x ' + (x.s ? x.s + ' s' : [...new Set(x.reps)].join('-')) + (x.uni ? '/côté' : '') + (x.kg ? ' @ ' + kgTexte(x) : ''); }).join('\n'); };

  /* ───── Records récents et phrase du haut de page ───── */
  const records = (n = 28) => une('r' + n, () => principaux().concat(exos().filter(x => x.e.genre === 'force' && x.mesure === 'charge' && !principaux().includes(x))).map(x => { const l = Object.entries(x.rec).filter(([, v]) => ecartJours(v.date, auj) < n && x.l.some(p => p.date < v.date && p.kg)); if (!l.length) return null; const [r, v] = l.reduce((a, b) => b[1].kg > a[1].kg || (b[1].kg === a[1].kg && +b[0] > +a[0]) ? b : a); const av = Math.max(0, ...x.l.filter(p => p.date < v.date).flatMap(p => p.tous).filter(y => y.kg && y.r >= +r).map(y => y.kg)); return av && v.kg > av ? { cle: x.cle, nom: x.nom, kg: v.kg, r: v.r, date: v.date, avant: av, duo: x.der.duo || x.e.h } : null; }).filter(Boolean).slice(0, 4));

  return { auj, menager: zones0, seances: vues, avec, sans: vues.length - avec.length, reserve, reserveNotee: rirs.length, resume, semaines, exo, exos, principaux, piliers, priorites, delaisses, muscles, equilibre, zones, proposer, prochaine, focusDe, focusConseille, texte, kgTexte, records, milieu, ecart: j => ecartJours(j, auj) };
}

/* ───────── Une séance, écrite ───────── */
/* Comme il l'écrit dans Strava, et comme strava.js la relit. exos : [{ cle, partie, duo, rir, sets }]. */
const TITRES = { prep: 'Activation', explo: 'Explosivité', force: 'Force', acc: 'Accessoires', prev: 'Prévention' }, nf = v => String(Math.round(v * 100) / 100).replace('.', ',');
const grouper = sets => { const g = []; for (const s of sets) { const d = g[g.length - 1]; if (d && d.r === (s.r || null) && d.kg === (s.kg || null) && d.s === (s.s || null)) d.n++; else g.push({ n: 1, r: s.r || null, kg: s.kg || null, s: s.s || null }); } return g; };
function ligneDe(x) {
  const e = E[x.cle], duo = x.duo ?? e.h, long = ['mob', 'cardio'].includes(e.genre), G = grouper(x.sets).filter(g => g.r || g.s); if (!G.length) return '• ' + e.nom;
  return '• ' + e.nom + ' : ' + G.map(g => long && g.s && g.s % 60 === 0 && g.n === 1 ? g.s / 60 + ' min' : g.n + ' × ' + (g.s && !g.r ? g.s + ' s' : g.r) + (e.u ? ' / côté' : '') + (g.kg ? ' @ ' + (duo ? '2 × ' + nf(g.kg / 2) : nf(g.kg)) + ' kg' : '')).join(', ') + (x.rir != null ? ', RIR ' + nf(x.rir) : '');
}
const ecrire = exos => { const L = Object.keys(TITRES).map(p => [p, exos.filter(x => (TITRES[x.partie] ? x.partie : 'force') === p)]).filter(([, l]) => l.length); return L.map(([p, l], i) => (i + 1) + '. ' + TITRES[p] + '\n' + l.map(ligneDe).join('\n')).join('\n\n'); };
/* « Séance #12 — Haut du corps » : la suite de ses numéros, s'il en a. noms : du plus récent au plus ancien. */
function nommer(noms, focus) {
  const f = { bas: 'Bas du corps', haut: 'Haut du corps', mixte: 'Mixte' }[focus] || '', N = noms.slice(0, 12).map(n => /#\s*(\d{1,4})|(\d{1,4})\s*#/.exec(String(n || ''))).filter(Boolean).map(m => +(m[1] || m[2]));
  return N.length >= 2 ? 'Séance #' + (Math.max(...N) + 1) + (f ? ' — ' + f : '') : f ? 'Muscu, ' + f.toLowerCase() : 'Muscu';
}
/* Où ranger un exercice qu'on ajoute : la partie de la dernière fois, sinon selon ce qu'il est. */
const partieDe = e => ['mob', 'cardio'].includes(e.genre) ? 'prep' : ['saut', 'puissance'].includes(e.genre) ? 'explo' : e.mvt === 'tronc' || e.mvt === 'hanche' || e.p.includes('coiffe') ? 'prev' : e.m || e.genre === 'iso' ? 'acc' : 'force';

racine.Muscu = { PLANS, taille, foyer, ecrire, ligneDe, grouper, nommer, partieDe, TITRES, creer, consignes, ZONES, pct, repsPour, table, TABLES, PILIERS, categorie, travail, explosif, valable, lundi, ecartJours };
})(typeof globalThis !== 'undefined' ? globalThis : window);
