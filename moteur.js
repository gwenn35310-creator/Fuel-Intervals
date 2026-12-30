/* moteur.js : les calculs de Ravito.
   Fonctions pures : aucune dépendance, aucun accès à la page ni au réseau.
   Unités : kg, cm, minutes, kcal, grammes. Les heures sont en minutes depuis minuit.
   Les références citées en commentaire sont détaillées dans la vue « Méthode ». */
(function (racine) {
'use strict';

const borne = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (x, x0, x1, y0, y1) => y0 + (y1 - y0) * borne((x - x0) / (x1 - x0), 0, 1);
const somme = (l, f = x => x) => l.reduce((s, x) => s + (f(x) || 0), 0);

/* ───────── Constantes ───────── */
const K = {
  KCAL_PAR_L_O2: 4.95,      // entre 4,69 (lipides) et 5,05 (glucides)
  KCAL_PAR_G_GLU: 4.07,     // mélange glycogène / glucose oxydé à l'effort
  TEF: 0.10,                // thermogenèse alimentaire
  VIVRE: 0.28,              // debout, assis, petits gestes, en part du repos : 1,4 fois le repos pendant 16 h d'éveil, comme dans les études sur l'athlète
  KCAL_KG_KPAS: 0.35,       // 1 000 pas de marche, par kg, au-dessus du repos : un peu moins que les 0,5 kcal par kg et par km mesurées (Hall 2004)
  KPAS: 8,                  // milliers de pas hors séance quand la montre ne les donne pas
  APRES: 0.06,              // ce qu'une séance fait encore brûler après : 6 à 15 % de son coût (LaForgia 2006). Le bas de la fourchette.
  POIDS_JOUR: [0.15, 0.75, 0.10], // part d'une séance portée par J+1, J et J-1
  GLU_BASE: 3.0,            // g/kg/j hors entraînement (cerveau, repos, foie)
  KCAL_KG_KM: 1.0,          // coût de la course à plat : 0,94 à 1,04 chez des coureurs entraînés (Barnes et Kilding 2015), 1,05 à 1,15 dans Fletcher 2009 et Shaw 2015
  PAS: 5,                   // pas de simulation, en minutes
  VO2_NAGE: 0.78            // VO2max dans l'eau rapportée à celle du vélo : 53 contre 68 ml/kg/min chez 10 triathlètes (Roels 2005)
};

/* ───────── Profil et dépense de repos ───────── */
const DEFAUT = { sexe: 'h', age: 30, taille: 175, poids: 70, mg: null, vo2max: 55, ftp: null,
  allureSeuil: null, fcSeuil: null, tolerance: 60, sudation: null, sodium: 900, objectif: 'maintien', neat: null, kpas: null, faim: 0,
  meteo: 'doux', kcalKm: null, kcalMinMuscu: null };

function profil(p) {
  const q = { ...DEFAUT }; for (const k in p || {}) if (p[k] !== null && p[k] !== undefined && p[k] !== '') q[k] = p[k];
  q.mgEstimee = !(q.mg > 0);
  if (q.mgEstimee) q.mg = q.sexe === 'f' ? 18 : 10;
  q.ffm = q.poids * (1 - q.mg / 100);
  q.vo2L = q.vo2max * q.poids / 1000;              // l/min
  q.rmr = metabolismeRepos(q);
  if (!(q.neat > 0)) { q.neat = horsSport(q, q.kpas > 0 ? q.kpas : K.KPAS); q.neatEstime = !(q.kpas > 0); }
  return q;
}

/* À côté du sport : vivre debout ou assis, plus les pas. kpas : milliers de pas, ceux des séances retirés. Un gros volume d'entraînement ne la fait pas baisser (Drenowatz 2013). */
const horsSport = (q, kpas) => Math.round(q.rmr * K.VIVRE + K.KCAL_KG_KPAS * q.poids * borne(kpas, 2, 30));

/* ten Haaf & Weijs 2014 : la plus juste chez l'athlète dans la méta-analyse d'O'Neill 2023 */
function metabolismeRepos(q) {
  if (!q.mgEstimee) return 22.771 * q.ffm + 484.264;
  return 11.936 * q.poids + 587.728 * q.taille / 100 - 8.129 * q.age + 191.027 * (q.sexe === 'h' ? 1 : 0) + 29.279;
}

/* ───────── Énergie d'une séance ───────── */
/* Ressenti de 1 à 10 : intensité moyenne supposée, en part de VO2max. Réglage : jusqu'à 4 sous le premier seuil, dès 7 au-dessus du second
   (Seiler et Kjerland 2006), en comptant les échauffements et les pauses. Ne sert que si la montre ne donne ni calories ni distance. */
const P_RESSENTI = [null, 0.42, 0.47, 0.52, 0.57, 0.62, 0.67, 0.71, 0.75, 0.79, 0.84];
/* Coût brut (repos compris), en kcal, quand la montre ne le donne pas. */
function kcalEstimees(s, q) {
  const repos = q.rmr / 1440 * s.min;
  if (s.blocs && s.blocs.length && (s.sport !== 'natation' || s.series) && s.sport !== 'muscu')
    return somme(s.blocs, b => b.min * b.p * q.vo2L * K.KCAL_PAR_L_O2) * (s.min / somme(s.blocs, b => b.min));
  if (s.sport === 'course' && s.km) return s.km * (q.kcalKm || q.poids * K.KCAL_KG_KM);
  if (s.sport === 'natation' && s.km) return s.km * 1000 * 0.95 * (q.poids / 75) / 4.184 + repos; // 0,95 kJ/m plus le repos : 1,02 au total pour 75 kg. Mesuré : 1,0 chez 14 pentathlètes (Demarie 2022), 1,05 chez 5 triathlètes, 0,85 chez des nageurs (Toussaint 1990), 0,6 à 0,8 (Zamparo 2005)
  if (s.sport === 'muscu') return s.min * (q.kcalMinMuscu || q.poids * 0.085);
  const p = P_RESSENTI[s.ressenti] * (s.sport === 'autre' ? 0.7 : 1) || { facile: 0.48, modere: 0.62, dur: 0.76 }[s.effort] || { velo: 0.48, course: 0.6, natation: 0.55, elliptique: 0.36 }[s.sport] || 0.3;
  return s.min * p * q.vo2L * K.KCAL_PAR_L_O2;
}

/* Part de l'énergie tirée des glucides pour un quotient respiratoire donné (Péronnet & Massicotte). */
function partGlucides(rer) {
  const x = borne((rer - 0.7036) / 0.2964, 0, 1);
  return 5.05 * x / (5.05 * x + 4.686 * (1 - x));
}

/* Quotient respiratoire : modèle II de Rothschild 2022, établi sur le vélo, avec trois corrections.
   Au-dessus de 60 g/h de glucides, la baisse avec la durée s'efface, et disparaît à 90 : il reste stable pendant 3 h (King 2019, Podlogar 2022).
   Au-dessus de 70 % de VO2max, une courbure : la régression est linéaire et manque la montée des glucides (paliers de Burke 2017).
   En course, 0,03 de moins jusqu'à 80 % de VO2max : on y brûle plus de graisses qu'à vélo à intensité égale (Achten 2003, Capostagno et Bosch 2010). */
function rer(q, c, t, pct, sport) {
  const h = q.sexe === 'h' ? 1 : 0;
  const r = 0.912 + 0.0058 * c.gkg - 0.0129 * c.lkg + 0.0002 * c.pre + 0.0007 * c.gh - 0.0004 * t * lerp(c.gh, 60, 90, 1, 0) + 0.0008 * pct
    + 0.0328 * h - 0.0012 * q.age - 0.0013 * q.vo2max + 6e-7 * t * c.gh - 0.0004 * h * c.gh;
  const course = sport === 'course' ? lerp(pct, 80, 95, 0.03, 0) : 0;
  return borne(r + 0.0002 * Math.max(0, pct - 70) ** 2 - course, 0.74, lerp(pct, 80, 90, 0.97, 1));
}

/* Analyse complète d'une séance.
   c : { gkg, lkg : apports habituels ; pre : glucides des 4 h avant ; intra : glucides pris pendant } */
function analyserSeance(s, q, c) {
  c = { gkg: 6, lkg: 1.4, pre: 70, intra: 0, ...c };
  const min = Math.max(1, s.min);
  const kcal = s.kcal > 0 ? s.kcal : kcalEstimees(s, q);
  const net = Math.max(0, kcal - q.rmr / 1440 * min);
  const pMoy = kcal / min / K.KCAL_PAR_L_O2 / q.vo2L;
  // blocs ramenés à la durée et à la dépense réelles
  let blocs = (s.blocs && s.blocs.length ? s.blocs : [{ min, p: pMoy }]).map(b => ({ ...b }));
  const dBlocs = somme(blocs, b => b.min), kBlocs = somme(blocs, b => b.min * b.p);
  const fT = min / dBlocs, fP = pMoy * dBlocs / kBlocs;
  blocs = blocs.map(b => ({ min: b.min * fT, p: borne(b.p * fP, 0.2, 1.1) }));
  if (s.np && s.watts && blocs.length === 1) blocs[0].pr = blocs[0].p * borne(s.np / s.watts, 1, 1.35); // variabilité à vélo
  const gh = c.intra / (min / 60);
  const pas = [], n = Math.max(1, Math.round(min / K.PAS)), d = min / n;
  let glu = 0, i = 0, reste = blocs[0].min;
  for (let k = 0; k < n; k++) {
    let dt = d, g = 0; const t = (k + 0.5) * d;
    while (dt > 1e-6) {
      const m = Math.min(dt, reste), b = blocs[i];
      const pct = (b.pr || b.p) * 100 / (s.sport === 'natation' ? K.VO2_NAGE : 1);
      const e = m * b.p * q.vo2L * K.KCAL_PAR_L_O2;
      const f = s.sport === 'muscu' ? 0.62 : partGlucides(rer(q, { ...c, gh }, t, pct, s.sport));
      g += e * f / K.KCAL_PAR_G_GLU;
      dt -= m; reste -= m;
      if (reste <= 1e-6 && i < blocs.length - 1) reste = blocs[++i].min; else if (reste <= 1e-6) break;
    }
    glu += g; pas.push(g);
  }
  const total = somme(blocs, b => b.min * b.p * q.vo2L * K.KCAL_PAR_L_O2) || 1;
  const corr = kcal / total; // les bornes d'intensité ne changent pas la dépense
  glu *= corr;
  const dur = somme(blocs, b => (b.pr || b.p) >= 0.75 ? b.min : 0);
  return { kcal: Math.round(kcal), net: Math.round(net), glu, lip: Math.max(0, (kcal - glu * K.KCAL_PAR_G_GLU) / 9.4),
    p: pMoy, pas: pas.map(x => x * corr), dPas: d, minDur: dur, gluH: glu / (min / 60),
    jambes: { course: 1, velo: 1, elliptique: 1, natation: 0.35, muscu: 0.55 }[s.sport] ?? 0.8 };
}

/* ───────── Cibles autour d'une séance ───────── */
/* Pendant : 30 à 60 g/h de 1 à 2 h 30, jusqu'à 90 au-delà (Thomas 2016, Jeukendrup 2014, consensus UCI 2026), modulé par les glucides brûlés.
   Au-dessus de 90 : seulement si l'athlète a réglé sa tolérance plus haut. Aucun gain n'y est démontré (Podlogar 2022, Meininger 2026). */
const plafondHeure = q => borne(q.tolerance || 60, 90, 120);
function ciblePendant(s, a, q) {
  let gh = 0, regle = '';
  const d = s.min, dur = a.minDur >= 15;
  if (s.sport === 'natation') { if (d >= 75) { gh = 20; regle = 'au bord du bassin, entre deux séries'; } }
  else if (s.sport === 'muscu') gh = 0;
  else if (d < 45) gh = 0;
  else if (d < 60) { gh = dur ? 20 : 0; regle = dur ? 'petites gorgées ou bain de bouche sucré' : ''; }
  else if (d < 150) gh = lerp(a.gluH, 60, 130, 30, 60);
  else gh = a.gluH > 160 ? lerp(a.gluH, 160, 220, 90, plafondHeure(q)) : lerp(a.gluH, 80, 160, 55, 90);
  const ideal = gh;
  gh = Math.min(gh, a.gluH * 0.9, q.tolerance || 60);
  gh = Math.round(gh / 5) * 5;
  const eau = eauHeure(a.kcal / d, q, s);
  return { gh, g: Math.round(gh * d / 60), idealGh: Math.round(ideal / 5) * 5, limite: gh > 0 && ideal - gh >= 8 && gh >= (q.tolerance || 60) - 2, regle, ...eau, eau: Math.round(eau.mlh * d / 60 / 50) * 50 };
}

/* Séances enchaînées : une seule longue. Passé 45 minutes en tout, 30 à 60 g par heure selon ce qui se brûle, la moitié pendant la muscu, rien dans l'eau. l : [{ s, a, c }], c la cible de chacune. */
function pendantBloc(l, q) {
  const min = somme(l, x => x.s.min); if (l.length < 2 || min < 75) return l.map(x => x.c);
  const gh = Math.round(Math.min(lerp(somme(l, x => x.a.glu) / (min / 60), 60, 130, 30, 60), q.tolerance || 60) / 5) * 5; let vu = 0;
  return l.map(x => {
    const g = Math.round(gh * (x.s.sport === 'muscu' ? 0.5 : 1) * borne(vu + x.s.min - 45, 0, x.s.min) / 60 / 5) * 5; vu += x.s.min;
    return x.s.sport === 'natation' || x.s.course || g < 10 || g <= x.c.g ? x.c : { ...x.c, g, gh: Math.round(g / x.s.min * 12) * 5, idealGh: gh, limite: false, regle: '', enchaine: true };
  });
}

/* Sueur : chaleur produite / chaleur emportée par litre évaporé (≈ 580 kcal), selon la part évaporée au climat du jour. */
function eauHeure(kcalMin, q, s) {
  const f = s.interieur ? 0.95 : { froid: 0.38, doux: 0.58, chaud: 0.88 }[q.meteo] || 0.58;
  let sueur = kcalMin * 60 * 0.78 * f / 580;
  if (q.sudation > 0) sueur = q.sudation * f / 0.58;
  const k = q.sueurDe && !q.brut ? q.sueurDe(s) : null; if (k > 0) sueur = Math.min(3.5, kcalMin * 60 * 0.78 * f / 580 * k); // ce que ses pesées ont montré
  if (s.sport === 'natation') sueur *= 0.5;
  if (s.sport === 'muscu') sueur = Math.min(sueur, 0.5);
  const mlh = Math.round(borne(sueur * 0.65, 0.15, 0.9) * 1000 / 50) * 50;
  /* En buvant 65 % de sa sueur, le sodium du sang ne baisse pas : le sel reste facultatif, sauf épreuve de plus de 5 h (McCubbin 2022 et 2025). */
  const long = s.min >= 180 || (s.min >= 120 && sueur >= 0.9);
  return { sueur, mlh, sodiumH: long ? Math.round(sueur * (q.sodium || 900) * 0.55 / 50) * 50 : 0, selUtile: s.min >= 300 };
}

/* ───────── L'eau de la journée ───────── */
/* Référence européenne pour une activité modérée, eau des aliments comprise : 2,5 l chez l'homme, 2 l chez la femme (EFSA 2010). En France, les aliments
   en apportent 35 à 38 % (Armstrong et Johnson 2018) : le reste est à boire, plus la sueur estimée des séances. s.a : la séance analysée. En ml. */
const EAU_JOUR = { h: 2500, f: 2000 }, EAU_ALIMENTS = 0.35, cent = x => Math.round(x / 100) * 100;
const sueurMl = (s, q) => s.aRemplacer != null ? s.aRemplacer : s.min > 0 && s.a ? eauHeure(s.a.kcal / s.min, q, s).sueur * s.min / 60 * 1000 : 0; // aRemplacer : ce qu'une pesée dit de boire, à la place de l'estimation
function eauJour(q, S) {
  const base = cent((EAU_JOUR[q.sexe] || 2250) * (1 - EAU_ALIMENTS)), sueur = cent(somme(S, s => sueurMl(s, q)));
  return { base, sueur, cible: base + sueur, pese: S.some(s => s.aRemplacer > 0) };
}
/* Trop d'eau, c'est trop d'un coup : au repos, le corps n'en élimine pas plus de 0,8 à 0,9 l par heure (Noakes 2001). Prévenir au-delà de 2,7 l en trois heures, en plus de la sueur de ces heures-là. Un gros total réparti sur la journée n'inquiète pas. P : [{ t, ml }]. */
const tropVite = (P, S, q) => P.some(x => somme(P.filter(y => y.t >= x.t && y.t < x.t + 180), y => y.ml) > 2700 + somme(S.filter(s => s.debut < x.t + 180 && s.debut + s.min > x.t - 60), s => sueurMl(s, q)));
/* Ce qu'une ligne du journal donne à boire, en ml. Soupes, laitages à la cuillère, fruits, poudres et alcools n'en sont pas. */
const LIQUIDE = /^(?:eau\b|saint-yorre|vichy|badoit|rozana|jus\b|nectar|cafe|the\b|thes\b|infusion|tisane|lait\b|boisson|cola\b|coca|soda|limonade|sirop.*dilue|smoothie|chocolat chaud|yaourt a boire|kefir|kombucha|bouillon)/, PAS_LIQUIDE = /poudre|concentre|sec\b|alcool/;
function aBoire(i) {
  if (!i) return 0; if ((i.src === 'produit' || i.src === 'perso') && i.eau >= 100) return i.eau; if (i.src === 'produit') return 0;
  const n = String(i.nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); if (!LIQUIDE.test(n) || PAS_LIQUIDE.test(n)) return 0;
  return i.src === 'ciqual' ? (i.eau >= 0.75 * i.g ? i.eau : 0) : +i.g || (i.src === 'estime' && +i.eau) || 0; // « un bidon à 60 g de glucides » : le poids n'est pas connu, le volume si
}

/* Avant : 1 à 4 g/kg dans les 4 h, proportionné au travail prévu.
   matin : séance trop proche du réveil pour un vrai repas. */
function cibleAvant(s, a, q, o = {}) {
  let gkg;
  if (s.sport === 'muscu') gkg = s.min >= 60 ? 0.7 : 0.5;
  else if (a.glu < 60) gkg = 0.3;
  else if (a.glu < 200) gkg = lerp(a.glu, 60, 200, 0.7, 1.7);
  else gkg = lerp(a.glu, 200, 350, 1.7, 2.6);
  if (a.minDur >= 20) gkg += 0.3;
  if (o.course) gkg = Math.max(gkg, 2.5);
  const court = o.minutesPossibles !== undefined && o.minutesPossibles < 100;
  if (court) gkg = Math.min(gkg, lerp(o.minutesPossibles, 20, 100, 0.4, 1.1));
  if (s.ajeun) gkg = 0;
  return { gkg, g: Math.round(gkg * q.poids / 5) * 5, de: s.debut - 240, a: s.debut - 5, court };
}
/* Séances enchaînées, 30 min ou moins entre deux : on ne digère rien dans l'intervalle. Un seul « avant », à la première, pour tout ce qui suit ;
   un seul « après », à la dernière. l : les séances du bloc, chacune avec son analyse a. */
const ENCHAINE = 30;
function avantBloc(l, q, o = {}) {
  const t = l[0]; if (l.length < 2) return cibleAvant(t, t.a, q, o); const e = l.filter(s => s.sport !== 'muscu');
  const x = l.map(s => cibleAvant({ ...s, debut: t.debut, ajeun: t.ajeun }, s.a, q, o)); if (e.length > 1) x.push(cibleAvant({ ...e[0], debut: t.debut, ajeun: t.ajeun, min: somme(e, s => s.min) }, { glu: somme(e, s => s.a.glu), minDur: somme(e, s => s.a.minDur) }, q, o));
  return x.reduce((m, y) => y.g > m.g ? y : m);
}
function apresBloc(l, q, o = {}) {
  const d = l[l.length - 1]; if (l.length < 2) return cibleApres(d, d.a, q, o); const e = somme(l.filter(s => s.sport !== 'muscu'), s => s.min), min = somme(l, s => s.min);
  return cibleApres({ ...d, debut: d.debut + d.min - min, min, sport: e >= 60 ? 'autre' : 'muscu' }, { glu: somme(l, s => s.a.glu) }, q, o);
}

/* Ce qui compte pour l'avant : tout dans les 4 h, la moitié de ce qui a été mangé entre 4 et 6 h avant. */
const poidsAvant = (t, debut) => { const d = debut - t; return d < 0 ? 0 : d <= 240 ? 1 : d <= 360 ? 0.5 : 0; };

/* Après : 1 à 1,2 g/kg/h si on recharge vite (séance suivante proche), sinon la moitié du trou dans les 3 h.
   Protéines : 0,4 g/kg après l'endurance, suffisant dès 0,3 (Witard 2025 : 0,49, de 0,26 à 0,72 ; consensus UCI 2026 : 0,3 à 0,4), 0,3 après la muscu ou une séance courte. */
function cibleApres(s, a, q, o = {}) {
  const trou = Math.max(0, a.glu - (o.intra || 0));
  const ecart = o.minutesAvantSuivante ?? 9999, grosse = (o.gluSuivante || 0) > 60;
  const urgent = ecart < 600 && grosse;
  let g = urgent ? Math.min(trou, 1.1 * q.poids * borne((ecart - 45) / 60, 1, 3)) : borne(0.5 * trou, 0.35 * q.poids, 1.5 * q.poids);
  if (a.glu < 45 && !urgent) g = 0.3 * q.poids;
  const fin = s.debut + s.min, pkg = s.sport === 'muscu' || s.min < 60 ? 0.3 : 0.4;
  return { g: Math.round(g / 5) * 5, prot: Math.round(pkg * q.poids), protMin: Math.round((pkg > 0.3 ? 0.3 : 0.24) * q.poids), de: fin, a: fin + (urgent ? borne(ecart - 30, 10, 180) : 180), urgent, trou: Math.round(trou) };
}

/* ───────── Cibles de la journée ───────── */
/* hier, jour, demain : listes d'analyses. Chaque séance nourrit surtout son jour,
   un peu la veille au soir et un peu le lendemain. */
/* o.neat : la dépense à côté du sport ce jour-là, quand ses pas sont connus. */
function cibleJour(q, hier, jour, demain, o = {}) {
  const [wh, wj, wd] = K.POIDS_JOUR;
  const net = wh * somme(hier, a => a.net) + wj * somme(jour, a => a.net) + wd * somme(demain, a => a.net);
  const glu = wh * somme(hier, a => a.glu) + wj * somme(jour, a => a.glu) + wd * somme(demain, a => a.glu);
  const netJour = somme(jour, a => a.net), leger = netJour < 350;
  let kcal = (q.rmr + (o.neat || q.neat) + net * (1 + K.APRES)) / (1 - K.TEF);
  if (q.faim > 0) kcal *= 1 + Math.min(20, q.faim) / 100; // « j'ai souvent faim »
  if (q.objectif === 'perte') kcal = Math.max(kcal * 0.9, 30 * q.ffm + netJour);
  if (q.objectif === 'prise') kcal *= 1.08;
  const P = Math.min(2.2 * q.poids, Math.max((leger || q.objectif === 'perte' ? 2.0 : 1.8) * q.poids, 0.12 * kcal / 4)); // un gros volume alimentaire apporte de toute façon plus de protéines
  let G = K.GLU_BASE * q.poids + glu;                      // le carburant du travail prévu
  const minG = G;
  let L = (kcal - 4 * P - 4 * G) / 9;
  const Lmin = 1.0 * q.poids, Lmax = Math.min(lerp(netJour, 300, 1500, 0.40, 0.35) * kcal / 9, 2.7 * q.poids); // un jour léger, le reste de l'énergie passe plutôt en lipides
  if (L > Lmax) { L = Lmax; G = (kcal - 4 * P - 9 * L) / 4; }   // l'énergie en trop passe en glucides
  if (L < Lmin) { L = Lmin; const g2 = (kcal - 4 * P - 9 * L) / 4; if (q.objectif === 'perte' && leger) G = Math.max(g2, 2.5 * q.poids); else kcal = 4 * P + 4 * G + 9 * L; }
  G = Math.min(G, 12 * q.poids);
  return { kcal: Math.round(kcal), G: Math.round(G), P: Math.round(P), L: Math.round(L), Gmin: Math.round(minG), gkg: G / q.poids,
    net: Math.round(netJour), glu: Math.round(somme(jour, a => a.glu)), niveau: niveauJour(G / q.poids) };
}
const niveauJour = g => g < 5 ? 'bas' : g < 7 ? 'moyen' : 'haut';
const niveauRepas = (g, q) => g / q.poids < 0.75 ? 'bas' : g / q.poids < 1.5 ? 'moyen' : 'haut';

/* ───────── Répartition sur les repas ───────── */
const PART = { // glucides de base, protéines, lipides, plafond de glucides en g/kg
  petitdej: [0.25, 0.25, 0.22, 2.2], collation: [0.08, 0.08, 0.06, 1.0], dejeuner: [0.30, 0.29, 0.33, 2.6], gouter: [0.13, 0.16, 0.12, 1.4], diner: [0.32, 0.30, 0.33, 2.6] };

/* Décale un repas qui tomberait pendant une séance : juste après si possible, sinon assez tôt avant. */
function calerCreneaux(creneaux, seances, lever = 390) {
  const l = seances.slice().sort((a, b) => a.debut - b.debut);
  return creneaux.map(c => {
    let h = c.h;
    for (let i = 0; i < l.length; i++) {
      const s = l[i], fin = s.debut + s.min;
      if (h <= s.debut - 25 || h >= fin + 5) continue;
      const suiv = l[i + 1];
      h = c.id === 'petitdej' && s.debut - 90 >= lever ? s.debut - 90 : !suiv || suiv.debut - fin >= 60 ? fin + 15 : s.debut - 90;
    }
    return { ...c, h: Math.round(h / 5) * 5, prevu: c.h };
  }).sort((a, b) => a.h - b.h).filter((c, i, t) => c.id !== 'collation' || !t.some(x => x !== c && Math.abs(x.h - c.h) < 80));
}

/* creneaux : [{ id, h }] ; seances : [{ debut, min, a, pendant }] ; o.hier, o.demain : glucides brûlés la veille et le lendemain.
   La base suit les habitudes, le carburant des séances se place dans les heures qui les entourent. */
function repartir(cible, q, creneaux, seances, o = {}) {
  const som = k => somme(creneaux, c => PART[c.id][k]);
  const s0 = som(0), s1 = som(1), s2 = som(2);
  const out = creneaux.map(c => ({ id: c.id, h: c.h, G: 0, P: cible.P * PART[c.id][1] / s1, L: cible.L * PART[c.id][2] / s2, max: PART[c.id][3] * q.poids }));
  const intra = somme(seances, s => s.pendant.g), dispo = Math.max(0, cible.G - intra);
  const base = Math.min(dispo, K.GLU_BASE * q.poids), extra = dispo - base;
  const [wh, wj, wd] = K.POIDS_JOUR, bj = wj * somme(seances, s => s.a.glu), bh = wh * (o.hier || 0), bd = wd * (o.demain || 0);
  const besoin = Math.min(extra, Math.max(0, bj + bh + bd - intra)), W = bj + bh + bd;
  const donner = (liste, g) => { const w = somme(liste, x => x.w); if (w > 0 && g > 0) for (const x of liste) x.o.G += g * x.w / w; return w > 0; };
  const parBase = g => donner(out.map(x => ({ o: x, w: PART[x.id][0] })), g);
  parBase(base + extra - besoin);
  if (besoin > 0 && W > 0) {
    parBase(besoin * bh / W);
    donner([{ o: out[out.length - 1], w: 1 }], besoin * bd / W);
    const S = somme(seances, s => s.a.glu);
    for (const s of seances) {
      const part = besoin * bj / W * s.a.glu / S, fin = s.debut + s.min;
      const av = out.map(x => ({ o: x, w: s.debut - x.h >= 25 && s.debut - x.h <= 300 ? PART[x.id][0] : 0 }));
      const ap = out.map(x => ({ o: x, w: x.h >= fin - 10 && x.h - fin <= 330 ? PART[x.id][0] : 0 }));
      const okA = somme(av, x => x.w) > 0, okP = somme(ap, x => x.w) > 0;
      if (okA && okP) { donner(av, part * 0.45); donner(ap, part * 0.55); }
      else if (!(okA ? donner(av, part) : okP && donner(ap, part))) parBase(part);
    }
  }
  for (let k = 0; k < 5; k++) { // plafonds : le surplus passe aux repas qui ont de la place
    const trop = somme(out, x => Math.max(0, x.G - x.max)); if (trop < 1) break;
    for (const x of out) x.G = Math.min(x.G, x.max);
    if (!donner(out.map(x => ({ o: x, w: Math.max(0, x.max - x.G) })), trop)) break;
  }
  return out.map(x => { const G = Math.round(x.G / 5) * 5, P = Math.round(x.P), L = Math.round(x.L); return { id: x.id, h: x.h, G, P, L, kcal: Math.round(4 * G + 4 * P + 9 * L), niveau: niveauRepas(G, q) }; });
}

/* ───────── Réservoir : simulation du glycogène ───────── */
/* Capacités. Muscle : concentration de repos selon VO2max et apport élevé en glucides (Areta & Hopkins 2018),
   appliquée à ≈ 5,5 % du poids en muscle sec mobilisé par les jambes. Foie : ≈ 1,5 g/kg (Gonzalez 2016). */
function capacites(q) {
  const haut = 564 + 8.0 * (q.vo2max - 53) + (q.sexe === 'f' ? 25 : 0); // mmol/kg de muscle sec
  const jambes = Math.max(250, haut) * 0.162 * 0.055 * q.poids;
  return { jambes, haut: jambes * 0.55, foie: 1.5 * q.poids, conc: haut };
}

/* Vitesse d'arrivée des glucides d'un repas dans le sang (loi gamma), selon sa composition. */
function tauRepas(e) {
  if (e.pendant || e.liquide) return 14;
  const frein = (e.L || 0) * 1.1 + (e.P || 0) * 0.5 + (e.F || 0) * 1.5 + (e.G || 0) * 0.12;
  return borne(20 + frein * 0.7, 20, 75);
}
function apparition(e, t) { const x = t - e.t; if (x <= 0) return 0; const T = e.tau; return e.G * x / (T * T) * Math.exp(-x / T); }

/* events : [{ t (min absolues), G, P, L, F, liquide, pendant }], efforts : [{ t, a }] triés
   Renvoie [{ t, j, f, h }] en grammes, de t0 à t1. */
function simuler(q, events, efforts, t0, t1, init) {
  const cap = capacites(q);
  let j = cap.jambes * (init?.j ?? 0.8), h = cap.haut * (init?.h ?? 0.85), f = cap.foie * (init?.f ?? 0.75);
  const ev = events.map(e => ({ ...e, tau: tauRepas(e) })), out = [], dt = K.PAS;
  let finEffort = -1e9, panne = null, brule = 0;
  const frein = x => Math.min(1, Math.max(0, x) / 0.6); // sous 60 % de réserve, le muscle puise moins vite (Areta et Hopkins 2018)
  for (let t = t0; t <= t1; t += dt) {
    out.push({ t, j: j / cap.jambes, f: f / cap.foie, h: h / cap.haut });
    const tm = t + dt / 2;
    let ra = 0; for (const e of ev) if (tm > e.t && tm < e.t + 9 * e.tau) ra += apparition(e, tm);
    const eff = efforts.find(x => tm >= x.t && tm < x.t + x.a.pas.length * x.a.dPas);
    if (eff) {
      const d = eff.a.pas[Math.min(eff.a.pas.length - 1, Math.floor((tm - eff.t) / eff.a.dPas))] / eff.a.dPas; // g/min
      const exo = Math.min(ra * 0.85, 1.5, d * 0.65);
      let foie = Math.max(0.04, Math.min(0.18 * d, 0.7) - 0.2 * exo) * borne(f / (0.15 * cap.foie), 0, 1);
      foie = Math.min(foie, f / dt);
      const musc = Math.max(0, d - exo - foie) * dt;
      const pj = Math.min(j, musc * eff.a.jambes * frein(j / cap.jambes)), ph = Math.min(h, musc * (1 - eff.a.jambes) * frein(h / cap.haut));
      j -= pj; h -= ph; f = Math.max(0, f - foie * dt); brule += (exo + foie) * dt + pj + ph;
      if (panne == null && j < 0.15 * cap.jambes) panne = t;
      finEffort = t + dt;
      const surplus = Math.max(0, ra - exo) * dt; f = Math.min(cap.foie, f + surplus * 0.25);
    } else {
      const repos = 0.0019 * q.poids;               // glucose utilisé au repos, g/min (≈ 2 mg/kg/min)
      const net = ra * 0.78 - repos;
      if (net >= 0) {
        const boost = lerp(tm - finEffort, 60, 300, 1.7, 1);
        const vF = Math.min(net * 0.42, 0.4 * (cap.foie - f) / 60);
        let r = net - vF;
        const vJ0 = Math.min(0.075 * boost * (cap.jambes - j) / 60, 0.075 * cap.jambes / 60);
        const vH0 = Math.min(0.075 * boost * (cap.haut - h) / 60, 0.075 * cap.haut / 60);
        const k = Math.min(1, r / Math.max(1e-9, vJ0 + vH0));
        j += vJ0 * k * dt; h += vH0 * k * dt; f = Math.min(cap.foie, f + vF * dt);
      } else f = Math.max(0, f + net * 0.55 * dt);    // le reste vient de la néoglucogenèse
    }
  }
  return { courbe: out, cap, panne, brule };
}

/* ───────── Bilans ───────── */
const zero = () => ({ k: 0, G: 0, S: 0, P: 0, L: 0, F: 0, Na: 0, eau: 0 });
function total(items) { const t = zero(); for (const i of items) for (const k in t) t[k] += +i[k] || 0; return t; }

/* Disponibilité énergétique, kcal/kg de masse maigre (repères : 45 confortable, 30 bas ; consensus CIO 2023). */
function disponibilite(kcalMangees, netSeances, q) { return (kcalMangees - netSeances) / q.ffm; }
const etatDispo = x => x >= 40 ? 'ok' : x >= 30 ? 'juste' : 'manque';

/* Déficit au fil des heures (Torstveit 2018) : heures passées sous -400 kcal. */
function deficitHoraire(q, events, efforts, heures = 24) {
  let solde = 0, sous = 0; const c = [];
  for (let h = 0; h < heures; h++) {
    const de = h * 60, a = de + 60;
    solde += somme(events.filter(e => e.t >= de && e.t < a), e => e.k) * (1 - K.TEF);
    solde -= q.rmr / 24 + (h >= 7 && h < 23 ? q.neat / 16 : 0);
    for (const x of efforts) { const m = Math.max(0, Math.min(a, x.t + x.min) - Math.max(de, x.t)); solde -= x.a.net * m / x.min; }
    c.push(solde); if (solde < -400) sous++;
  }
  return { courbe: c, heuresSous: sous };
}

/* ───────── Verdicts ───────── */
/* ok ≥ 90 % de la cible, juste 65-90 %, manque < 65 % ; trop > 150 % pour ce qui pèse sur l'estomac. */
/* Les cibles autour d'une séance sont des minimums : manger plus n'est jamais une faute. */
function verdict(mange, cible, o = {}) {
  if (!(cible > 0)) return { etat: 'ok', ratio: 1, ecart: 0, rien: true };
  const r = mange / cible, tol = o.tol ?? 8, e = Math.round(cible - mange);
  if (r >= 0.9 || e <= tol) return { etat: 'ok', ratio: r, ecart: Math.max(0, e) };
  return { etat: r >= 0.65 ? 'juste' : 'manque', ratio: r, ecart: e };
}

/* ───────── Idées pour combler un écart ───────── */
const BRIQUES = {
  loin: [['250 g de riz cuit', 83, 8], ['250 g de pâtes cuites', 78, 15], ['1/4 de baguette', 37, 5], ["1 bol de flocons d'avoine (60 g)", 35, 6], ['1 banane', 24, 1], ['1 c. à soupe de miel', 16, 0], ['1 verre de jus de raisin', 33, 0], ['1 yaourt aux fruits', 16, 4]],
  proche: [['1 banane', 24, 1], ['1 c. à soupe de miel', 16, 0], ["2 tranches de pain d'épices", 29, 1], ['1 verre de jus de raisin', 33, 0], ['1 barre de céréales aux fruits', 18, 1], ['3 dattes', 16, 0], ['1/4 de baguette', 37, 5]],
  dernier: [['1 gel', 26, 0], ['1 pâte de fruits', 19, 0], ['250 ml de boisson à 40 g', 20, 0]],
  pendant: [['1 gel', 26, 0], ['1 bidon de 500 ml à 40 g', 40, 0], ['1 pâte de fruits', 19, 0], ['1 barre', 26, 2], ['1 banane', 24, 1]],
  apres: [['1 boisson de récupération', 34, 21], ['250 ml de lait et 3 c. à café de chocolat', 28, 10], ['1 banane', 24, 1], ['200 g de riz cuit', 66, 6], ['1/4 de baguette', 37, 5], ['1 riz au lait', 22, 4], ['1 skyr', 5, 14], ['1 verre de jus de raisin', 33, 0]],
  matin: [['1/4 de baguette avec du miel', 53, 5], ["60 g de flocons d'avoine, du lait et 1 banane", 72, 16], ['1/4 de baguette avec du miel et 1 verre de jus de raisin', 86, 5], ["100 g de flocons d'avoine, du lait, 1 banane et 1 c. à soupe de miel", 111, 21], ['1/2 baguette avec du miel, 1 verre de jus de raisin et 1 banane', 147, 11], ["120 g de flocons d'avoine, du lait, 2 bananes et 2 c. à soupe de miel", 162, 25]],
  coucher: [['1 yaourt aux fruits', 16, 4], ['1 riz au lait', 22, 4], ['1 bol de céréales avec du lait', 42, 12], ['1 bol de céréales avec du lait et 1 banane', 66, 13]],
  jour: [['250 g de pâtes cuites', 78, 15], ['250 g de riz cuit', 83, 8], ['1/4 de baguette', 37, 5], ['1 banane', 24, 1], ["1 bol de flocons d'avoine (60 g)", 35, 6], ['1 verre de jus de raisin', 33, 0], ['1 c. à soupe de miel', 16, 0]]
};
function idee(ecart, moment, prot = 0) {
  if (!(ecart >= 6)) return null;
  const B = BRIQUES[moment] || BRIQUES.jour, max = moment === 'pendant' || moment === 'dernier' ? 4 : 2;
  let best = null; const entier = moment === 'matin' || moment === 'coucher'; // des petits repas déjà composés : on en choisit un
  const essai = l => {
    const g = somme(l, x => x[0][1] * x[1]), p = somme(l, x => x[0][2] * x[1]), n = somme(l, x => x[1]);
    if (!n) return;
    const e = g - ecart, manqueP = Math.max(0, prot - p);
    const c = (e < 0 ? -e * 1.6 : e) + (l.length - 1) * 4 + (n - 1) * 2.5 + manqueP * 0.9;
    if (!best || c < best.c) best = { c, l: l.map(x => [x[0][0], x[1]]), g, p };
  };
  for (let i = 0; i < B.length; i++) for (let a = 1; a <= (entier ? 1 : max); a++) {
    essai([[B[i], a]]); if (entier) continue;
    for (let j = i + 1; j < B.length; j++) for (let b = 1; b <= Math.min(2, max); b++) {
      essai([[B[i], a], [B[j], b]]);
      if (ecart > 70) for (let k = j + 1; k < B.length; k++) essai([[B[i], a], [B[j], b], [B[k], 1]]);
    }
  }
  return { texte: best.l.map(([n, q]) => pluriel(n, q)).join(' + '), g: Math.round(best.g), prot: Math.round(best.p) };
}
const PLURIEL = { '1 gel': 'gels', '1 banane': 'bananes', '1 pâte de fruits': 'pâtes de fruits', '1 barre': 'barres', '1 bidon de 500 ml à 40 g': 'bidons de 500 ml à 40 g',
  '1 verre de jus de raisin': 'verres de jus de raisin', '1 yaourt aux fruits': 'yaourts aux fruits', '1 riz au lait': 'riz au lait', '1 skyr': 'skyrs', '1 c. à soupe de miel': 'c. à soupe de miel',
  '1 barre de céréales aux fruits': 'barres de céréales aux fruits', "1 bol de flocons d'avoine (60 g)": "bols de flocons d'avoine (60 g)", '1 boisson de récupération': 'boissons de récupération' };
const DOUBLE = { '1/4 de baguette': '1/2 baguette', '250 g de riz cuit': '500 g de riz cuit', '250 g de pâtes cuites': '500 g de pâtes cuites', '200 g de riz cuit': '400 g de riz cuit', "2 tranches de pain d'épices": "4 tranches de pain d'épices",
  '3 dattes': '6 dattes', '250 ml de lait et 3 c. à café de chocolat': '500 ml de lait et 6 c. à café de chocolat', '250 ml de boisson à 40 g': '500 ml de boisson à 40 g' };
function pluriel(n, q) { return q === 1 ? n : PLURIEL[n] ? q + ' ' + PLURIEL[n] : q === 2 && DOUBLE[n] ? DOUBLE[n] : q + ' × ' + n; }

/* Plan de prise pendant l'effort : d'abord ce que portent les bidons, puis les gels, espacés régulièrement.
   o.gel, o.bidon : produits choisis par l'athlète { nom, G, eau }. */
function planPendant(g, min, eau, o = {}) {
  if (!(g >= 10)) return null;
  const gel = o.gel || { nom: 'gel', G: 26 }, bidon = o.bidon || { nom: 'bidon de 500 ml à 40 g', G: 40, eau: 500 };
  const soif = Math.max(1, Math.round((eau || 500) / (bidon.eau || 500)));
  let bidons = o.sport === 'course' || g < bidon.G * 0.6 ? 0 :   // en courant : des gels, et l'eau à part
    Math.min(Math.max(1, Math.round(g / bidon.G)), soif);
  let gels = Math.max(0, Math.round((g - bidons * bidon.G) / gel.G));
  if (!bidons && !gels) gels = 1;
  const n = (q, nom) => q + ' ' + (q > 1 ? nom.replace(/^(gel|bidon|barre)\b/i, m => m + 's') : nom);
  const tous = gels ? Math.max(15, Math.round(min / (gels + 1) / 5) * 5) : null;
  return { bidons, gels, g: Math.round(bidons * bidon.G + gels * gel.G), tous,
    texte: [bidons ? n(bidons, bidon.nom) : '', gels ? n(gels, gel.nom) : ''].filter(Boolean).join(' + '),
    rythme: gels > 1 ? 'un toutes les ' + tous + ' min' : gels ? 'vers ' + tous + ' min' : 'par petites gorgées' };
}

/* ───────── Course : charge, dernier repas, plan de ravitaillement ───────── */
/* segments : [{ sport, min, p (fraction de VO2max, celle de la nage pour la natation) }] */
function planCourse(q, segments, o = {}) {
  const tot = somme(segments, s => s.min), pq = { ...q, meteo: o.meteo || q.meteo };
  const L = segments.map(s => {
    const seance = { sport: s.sport, min: s.min, debut: 0, blocs: [{ min: s.min, p: s.p }] };
    const a = analyserSeance(s.sport === 'natation' ? { ...seance, blocs: null, kcal: s.min * s.p * K.VO2_NAGE * q.vo2L * K.KCAL_PAR_L_O2 } : seance, q, { gkg: 9, lkg: 1.2, pre: 2.5 * q.poids, intra: 60 * s.min / 60 });
    const haut = plafondHeure(pq);
    let gh = tot < 45 ? 0 : tot < 75 ? 25 : tot < 150 ? lerp(tot, 75, 150, 40, 65) : lerp(tot, 150, 240, 75, haut);
    if (s.sport === 'natation' || s.transition) gh = 0;
    if (s.sport === 'course' && segments.length > 1) gh *= 0.75;     // l'estomac encaisse moins en courant
    if (s.sport === 'velo' && segments.length > 1 && tot >= 75) gh = Math.min(gh * 1.12, Math.max(haut, 101));
    const ideal = Math.round(Math.min(gh, a.gluH * 0.9) / 5) * 5;
    gh = Math.min(ideal, Math.round((q.tolerance || 60) / 5) * 5);
    const e = eauHeure(a.kcal / s.min, pq, { ...seance, min: tot });
    return { ...s, a, gh, ideal, g: Math.round(gh * s.min / 60), mlh: s.sport === 'natation' ? 0 : e.mlh, ml: s.sport === 'natation' || tot < 50 ? 0 : Math.round(e.mlh * s.min / 60 / 50) * 50, sodiumH: s.sport === 'natation' ? 0 : e.sodiumH, selUtile: e.selUtile };
  });
  const charge = tot >= 90 ? { jours: 2, gkg: 10 } : { jours: 1, gkg: 7 }; // consensus ACSM 2016 : 10 à 12 g/kg sur 36 à 48 h au-delà de 90 min
  return { segments: L, total: tot, limite: L.some(x => x.ideal > x.gh), ideal: Math.max(...L.map(x => x.ideal)), depart: tot >= 90 ? 1.12 : 1, glu: Math.round(somme(L, x => x.a.glu)), g: somme(L, x => x.g), ml: somme(L, x => x.ml), kcal: somme(L, x => x.a.kcal),
    charge: { ...charge, g: Math.round(charge.gkg * q.poids / 10) * 10 }, repas: { gkg: tot >= 75 ? 2.5 : 1.5, g: Math.round((tot >= 75 ? 2.5 : 1.5) * q.poids / 5) * 5 } };
}

/* Le même plan ramené à une séance entière, au format de ciblePendant. */
function ciblePendantCourse(P) {
  const h = P.total / 60, m = L => Math.max(0, ...L);
  return { g: P.g, gh: Math.round(P.g / h / 5) * 5, idealGh: P.ideal, limite: P.limite, eau: P.ml, mlh: Math.round(P.ml / h / 50) * 50, sodiumH: m(P.segments.map(x => x.sodiumH || 0)), selUtile: P.segments.some(x => x.selUtile), regle: 'course' };
}
function provisions(P, o) { // bidons et gels à préparer, toutes parties confondues
  const l = P.segments.map(s => s.g >= 10 ? planPendant(s.g, s.min, s.ml, { ...o, sport: s.sport }) : null), n = k => somme(l.filter(Boolean), x => x[k]);
  return { parties: l, bidons: n('bidons'), gels: n('gels') };
}

/* Cafés, gels caféinés : 3 mg/kg est l'ordre de grandeur étudié avant une course. */
const cafeineRepere = q => Math.round(3 * q.poids / 10) * 10;

racine.Moteur = { K, borne, lerp, somme, profil, horsSport, pendantBloc, metabolismeRepos, kcalEstimees, partGlucides, rer, analyserSeance, ciblePendant, plafondHeure, cibleAvant, poidsAvant, cibleApres, avantBloc, apresBloc, ENCHAINE, eauHeure, eauJour, tropVite, aBoire, calerCreneaux,
  cibleJour, niveauJour, niveauRepas, repartir, capacites, simuler, tauRepas, total, zero, disponibilite, etatDispo, deficitHoraire, verdict, idee, planPendant, planCourse, ciblePendantCourse, provisions, cafeineRepere };
})(typeof globalThis !== 'undefined' ? globalThis : window);
