/* pesees.js : le poids au réveil, avant et après une séance, et ce qu'il faut boire pour remplacer la sueur.
   Le poids du réveil est rangé avec le jour ({ poids }), les autres avec la séance ({ pesee: { avant, apres, bu }, chaleur }). Fonctions pures. */
(function (racine) {
'use strict';
const somme = (l, f) => l.reduce((a, x) => a + (f ? f(x) : x), 0), rond = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n, positif = x => typeof x === 'number' && x > 0;
/* Ce qu'une ligne pèse une fois avalée, en grammes. Un gel ou un bidon compté à l'unité ne dit que sa poudre : son eau s'ajoute. */
const masse = i => (+i.g || 0) + (typeof i.qte === 'number' ? +i.eau || 0 : 0);

/* ───────── Ce qu'une pesée raconte ───────── */
/* À boire : la perte, plus un tiers, parce qu'une partie repart aux toilettes. Plus une moitié si une autre séance arrive dans les 6 h.
   Le consensus de 2015 sur la chaleur va de 1 à 1,5 fois la perte (Racinais) ; il faut plus que la perte, et du sel (Shirreffs 1996). */
const PLUS = 4 / 3, VITE = 1.5, BIENTOT = 360, LIMITE = 2;
/* S : les séances du jour, dans l'ordre, avec pesee et statut. matin : le poids au réveil. repas : [{ t, type, seance, items }].
   Sans poids d'avant, on remonte à la dernière pesée du jour : une séance plus tôt, sinon le réveil. C'est alors une estimation. */
function bilans(S, { matin = null, repas = [], now = 1e9 } = {}) {
  const F = S.filter(s => s.statut === 'faite' || s.pesee && (positif(s.pesee.apres) || positif(s.pesee.perte))), out = [];
  F.forEach((s, i) => {
    const p = s.pesee || {}; if (!positif(p.apres) && !positif(p.perte)) return; let avant = positif(p.avant) ? p.avant : null, de = 'avant', deb = i, t0 = s.debut - 20;
    if (!avant && !positif(p.perte)) {
      for (let k = i - 1; k >= 0 && !avant; k--) { const y = F[k].pesee || {}; if (positif(y.apres)) { avant = y.apres; de = 'avant2'; deb = k + 1; t0 = F[k].fin; } else if (positif(y.avant)) { avant = y.avant; de = 'avant2'; deb = k; t0 = F[k].debut - 20; } }
      if (!avant && positif(matin)) { avant = matin; de = 'matin'; deb = 0; t0 = 0; } if (!avant) return;
    }
    const G = F.slice(deb, i + 1), ids = G.map(x => x.id), min = somme(G, x => x.min), perte = rond(positif(p.perte) && !positif(p.apres) ? p.perte : avant - p.apres, 2), base = avant || (positif(matin) ? matin : null);
    const R = repas.filter(r => (r.items || []).length && (r.type === 'pendant' ? ids.includes(r.seance) : r.t > t0 && r.t <= s.fin)), bois = R.filter(r => r.type === 'pendant').flatMap(r => r.items), note = positif(p.bu) ? p.bu : Math.round(somme(bois, racine.Moteur.aBoire)), pris = positif(p.bu) ? p.bu + somme(bois, i => racine.Moteur.aBoire(i) ? 0 : masse(i)) : somme(R.flatMap(r => r.items), masse);
    const sueur = Math.max(0, perte + pris / 1000), suiv = S.find(x => x.debut > s.fin && x.statut !== 'absente'), vite = !!suiv && suiv.debut - s.fin < BIENTOT && suiv.debut > now; // une fois l'autre séance commencée, il n'y a plus d'urgence
    out.push({ id: s.id, ids, avant, apres: positif(p.apres) ? p.apres : null, de, perte, pct: base ? rond(perte / base * 100) : null, min: Math.round(min), bu: note, sueur: rond(sueur, 2), lh: min >= 20 ? rond(sueur / (min / 60)) : null, boire: perte >= 0.1 ? Math.round(perte * (vite ? VITE : PLUS) * 10) * 100 : 0, vite, sur: de === 'avant' && min >= 30, chaleur: G.some(x => x.chaleur) });
  });
  return out;
}
const kg = x => String(rond(x, 1)).replace('.', ','), L = ml => String(rond(ml / 1000, 1)).replace('.', ',') + ' L';
/* Le résultat en deux phrases. salee : une de ses boissons qui a du sel, s'il en a une. */
function dire(b, { salee = '', passe = false } = {}) {
  const depuis = b.de === 'matin' ? 'Depuis le réveil, ' : b.ids.length > 1 ? 'Sur ' + b.ids.length + ' séances, ' : '', maj = s => s.charAt(0).toUpperCase() + s.slice(1), l = [];
  if (b.perte >= 0.1) {
    l.push(maj(depuis + 'tu as perdu ' + kg(b.perte) + ' kg' + (b.pct ? ', soit ' + String(b.pct).replace('.', ',') + ' % de ton poids' : '') + '.'));
    l.push((passe ? 'Il fallait boire environ ' : 'Bois environ ') + L(b.boire) + (b.vite ? ' avant ta prochaine séance' : ' dans les heures qui suivent') + ' : ce que tu as perdu, plus ' + (b.vite ? 'la moitié' : 'un tiers') + '. ' + (salee ? 'Ta boisson « ' + salee + ' » convient bien : elle a du sel.' : 'Avec un repas ou un peu de sel, tu en gardes plus.'));
    if (b.pct > LIMITE) l.push('C\'est plus de 2 % : la prochaine fois, bois davantage pendant.');
  } else if (b.perte > -0.1) l.push(maj(depuis + (b.sur && b.sueur >= 0.15 ? 'tu as perdu environ ' + kg(b.sueur) + ' L de sueur, et tu as tout rebu.' : 'ton poids n\'a pas bougé.' + (b.sur ? ' Note ce que tu as bu pendant : c\'est ta sueur.' : '')))); // poids égal : la sueur, c'est ce qui a été bu
  else l.push(maj(depuis + 'tu as pris ' + kg(-b.perte) + ' kg : tu as bu plus que ta sueur. Bois un peu moins pendant, trop d\'eau dilue le sodium du sang.'));
  if (b.lh && b.sueur >= 0.1) l.push(b.sur ? 'Ta sueur : environ ' + kg(b.lh) + ' L par heure.' : b.de === 'matin' ? 'Pour connaître ta sueur, il faudrait aussi ton poids juste avant : entre-temps, tu as mangé et été aux toilettes.' : ''); return l.filter(Boolean);
}
/* La mesure gardée avec la séance : ce que la prédiction aurait dit, pour corriger les suivantes. prevu : litres par heure. */
const mesure = (b, s, prevu) => b && b.sur && b.lh > 0 && prevu > 0 ? { lh: b.lh, ratio: rond(Math.min(3, Math.max(0.3, b.lh / prevu)), 2), min: b.min } : null;
/* Ce que ses mesures disent de lui par rapport à la prédiction : la médiane des cinq dernières, à la chaleur d'un côté, le reste de l'autre. Une mesure faite dans l'eau ne dit rien du vélo ni de la course. */
function correction(M, chaleur, nage) { const l = M.filter(m => !!m.chaleur === !!chaleur && (m.sport === 'natation') === !!nage && m.ratio > 0).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 5).map(m => m.ratio).sort((a, b) => a - b), n = l.length; return n ? (n % 2 ? l[(n - 1) / 2] : (l[n / 2 - 1] + l[n / 2]) / 2) : null; }

/* ───────── Son évolution ───────── */
const jour = d => Math.round(Date.parse(d + 'T12:00Z') / 864e5);
/* montre : [{ j, kg }] lus ailleurs ; miens : [{ j, kg }] écrits ici, qui passent avant. Du plus récent au plus ancien. */
function suite(montre, miens) { const m = new Map(); for (const x of montre || []) if (positif(x.kg)) m.set(x.j, { j: x.j, kg: x.kg }); for (const x of miens || []) if (positif(x.kg)) m.set(x.j, { j: x.j, kg: x.kg, toi: true }); return [...m.values()].sort((a, b) => a.j < b.j ? 1 : -1); }
const moyenne = (l, fin, n = 7) => { const z = jour(fin), k = l.filter(x => z - jour(x.j) >= 0 && z - jour(x.j) < n); return k.length ? somme(k, x => x.kg) / k.length : null; };
/* Le poids d'un jour bouge de 0,2 à 0,7 % sans que rien ne change : c'est la moyenne qui compte. Au réveil, plus de 1 % de moins que d'habitude : il manque sans doute de l'eau. */
function tendance(l, auj) {
  if (!l.length) return null; const m = moyenne(l, auj) ?? l[0].kg, v = l.filter(x => jour(auj) - jour(x.j) >= 21 && jour(auj) - jour(x.j) < 35), avant = v.length ? somme(v, x => x.kg) / v.length : null, ref = moyenne(l.filter(x => x.j < l[0].j), l[0].j, 8), n = l.filter(x => jour(l[0].j) - jour(x.j) > 0 && jour(l[0].j) - jour(x.j) <= 8).length;
  return { dernier: l[0], moyenne: rond(m, 1), mois: avant == null ? null : rond(m - avant, 1), sec: n >= 2 && ref && l[0].kg < ref * 0.99 ? rond(ref - l[0].kg, 1) : 0, n: l.length };
}

/* ───────── À la voix : « 68,5 ce matin, et 67,4 en rentrant du vélo » ───────── */
const NK = /(?:^|[^\d.,])(\d{2,3})(?:(?:[.,]| virgule )(\d{1,2}))?(?![\d.,]*\d)( ?(?:kg|kilos?|kilogrammes?)\b(?: (?:et )?(demie?|\d{1,3}|une?|deux|trois|quatre|cinq|six|sept|huit|neuf)\b(?! ?(?:g|gr|grammes?|ml|cl|min|mn|km|x|fois|h|kg|kilos?|,\d)\b))?| et (demie?)\b)?(?! ?(?:g|gr|grammes?|ml|cl|l|litres?|min|mn|minutes?|km|bornes?|m|metres?|h|heures?|x|fois|%|w|watts?|bpm|ans|kcal|calories|euros?)\b)(?! ?(?:sur|\/) ?\d)/g;
const PESER = /\b(?:pese[esr]?|pesee?s?|peser|pesais|pesait|poids|balance)\b/, SUIS = /\b(?:je (?:suis|fais|faisais|pese|pesais)|j'etais|j'fais|je faisais) (?:descendue? |montee? |tombee? )?(?:a |encore a )?$/;
const QUANDS = [['matin', /\b(?:hier|ce|le|au) matin\b|\b(?:hier )?(?:au reveil|au lever|en me levant|a jeun)\b/g], ['avant', /\bavant\b|\bau depart\b|\ben partant\b/g], ['apres', /\bapres(?! midi)\b|\ben rentrant\b|\bde retour\b|\ben revenant\b|\bau retour\b|\ba l'arrivee\b|\ben sortant\b|\ba la fin\b|\bderriere\b/g]];
const SPORT = [['course', /\b(?:cour(?:se|u|ir)|footing|tapis|piste|jogging|trail|run)\b/], ['velo', /\b(?:velo|roule|home[ -]?trainer|ht|vtt|gravel)\b/], ['natation', /\b(?:nage|natation|piscine|bassin)\b/], ['muscu', /\b(?:muscu(?:lation)?|renfo|salle)\b/], ['elliptique', /\belliptique\b/]], CHAUD = /\b(?:a la chaleur|sous (?:la )?chaleur|chaleur|heat|au chaud|en chaud|sauna|canicule)\b/;
const PERTE = /\bperdu (?:environ |presque |a peu pres |genre |quasi )?(?:(une?|\d+(?:[.,]\d+)?)(?: ?(?:kilos?|kg))(?: (?:et )?(demie?|\d{1,3}|une?|deux|trois|quatre|cinq|six|sept|huit|neuf)\b(?! ?(?:g|gr|ml|min|km)\b))?|(\d{3,4}) ?(?:g|gr|grammes?)\b)/, REGIME = /\b(?:depuis|en (?:une?|deux|trois|quatre|\d+|quelques) (?:semaines?|mois|jours?|ans?)|cette semaine|ce mois|cet ete|cet hiver)\b/;
const BU = /(?:\b(?:et |en |j'ai |j'avais |avec )*)\bbu(?:vant)? (?:environ |a peu pres )?(\d+(?:[.,]\d+)?) ?(ml|millilitres?|cl|centilitres?|l|litres?)\b(?: (?:d'eau|de boisson))?(?: (?:pendant|durant|entre(?: les deux| temps)?|a l'entrainement|sur la seance))(?: (?:la |ma |l')(?:seance|sortie))?(?! (?:le |la |l'|ma |mon )?(?:repas|journee|matinee|dejeuner|diner|velo|course|natation|muscu))/;
/* Ce qui entoure une pesée et ne dit rien d'autre : effacé avec elle, sinon la suite y chercherait un repas. */
const VIDE = "(?:la|le|les|l'|ma|mon|mes|une?|de|du|des|d'|a|au|en|et|sous|sur|dans|pendant|durant|apres|avant|puis|donc|aussi|pareil|encore|hier|ce|cet|cette|matin|midi|soir|aprem|apres[- ]midi|reveil|jeun|seance|sortie|entrainement|session|course|footing|tapis|piste|jogging|trail|velo|home[ -]?trainer|ht|vtt|natation|piscine|muscu(?:lation)?|renfo|salle|elliptique|partir|courir|rouler|nager|m'entrainer|entrainer|rentrer|chaleur|chaud|heat training|heat|balance|kg|kilos?|retour|rentrant|revenant|sortant|arrivee|fin|depart|temps|c'etait|c'est|j'etais|j'ai|j'avais|je|me|suis|pese[er]?|pesais|pesee|fais|faisais|poids|pu|du coup|sachant|que|avec|un peu|ca|fait|il|y|avait|stable|deux(?: fois)?(?! [a-z0-9])|idem|meme(?: chose| poids)?)", SEULS = new RegExp('^(?:[ ,:\']*' + VIDE + "(?![a-z0-9]))*[ ,:']*$"), FILE = new RegExp('(?:(?:^|[ ,:\'])' + VIDE + "(?![a-z0-9]))*[ ,:']*$");
/* « avant et après », « avant le vélo et pareil après » : rien entre les deux qui ne les relie. */
const RELIES = /^[a-z' -]{0,30}(?:\b(?:et|puis|comme)\b|,)[a-z' -]{0,24}$/, BUPENDANT = /^ ?(?:pendant|durant) (?:la |le |l'|ma |mon |tout le |toute la )?(?:seance|sortie|entrainement|course|footing|tapis|velo|home[ -]?trainer|natation|piscine|muscu(?:lation)?)\b/;
const LEVER = /\b(?:squats?|souleve|developpe|couche|series?|reps?|repetitions?|charge|barre|halteres?|hip thrust|rdl|tirage|rowing|traction)\b/, sportDit = t => (SPORT.find(([, re]) => re.test(t)) || [null])[0];
const DIXIEMES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9 }, reste = x => !x ? 0 : DIXIEMES[x] ? DIXIEMES[x] / 10 : /^d/.test(x) ? 0.5 : +x / 10 ** x.length; // « un kilo deux », « 72 kilos 5 »
/* p : la phrase, en minuscules et sans accents. o.poids : son poids connu, pour écarter les autres nombres.
   Rend { l: [{ quand, kg, jour, sport, chaleur }], bouts: [[i, j]] }. quand : matin, avant, apres, perte, ou bu (kg devient ml). Rien, s'il n'est pas question de se peser. */
function lire(p, o = {}) {
  const l = [], bouts = [], perdu = PERTE.exec(p), pese = PESER.test(p), lever = LEVER.test(p), proche = (x, t) => !!o.poids && Math.abs(x.kg / o.poids - 1) <= t, moments = QUANDS.flatMap(([k, re]) => [...p.matchAll(re)].map(m => ({ k, i: m.index, j: m.index + m[0].length, hier: /^hier/.test(m[0]) }))).sort((a, b) => a.i - b.i);
  const tous = [...p.matchAll(NK)].map(m => { const i = m.index + (/^\d/.test(m[0]) ? 0 : 1); return { i, j: m.index + m[0].length, kg: +m[1] + (m[2] ? +('0.' + m[2]) : 0) + reste(m[4] || m[5]), net: !!m[2] || !!m[3], unite: !!m[3], je: SUIS.test(p.slice(0, i)) }; }).filter(x => x.kg >= 30 && x.kg <= 200 && (!o.poids || proche(x, 0.12)));
  const sujet = pese || tous.some(x => x.net && x.je), clause = i => { const a = Math.max(...['.', ';', '\n', ', '].map(c => p.lastIndexOf(c, i - 1))) + 1, b = p.slice(i).search(/[;\n]|,(?!\d)|\.(?!\d)/); return [a, b < 0 ? p.length : i + b]; };
  /* Sans verbe pour le dire, un nombre à virgule proche de son poids, à côté d'un moment : « ce matin 68,5 ». Pas une charge, ni un aliment. */
  const N = tous.filter(x => sujet ? x.net || pese && o.poids : x.net && proche(x, 0.08) && !lever && !/^ ?(?:de |d')/.test(p.slice(x.j)) && (([a, b]) => moments.some(q => q.i >= a && q.j <= b))(clause(x.i)));
  if (N.length) {
    const pris = new Set(), choisis = [], debut = i => Math.max(0, Math.max(...['.', ';', '\n'].map(c => p.lastIndexOf(c, i - 1))) + 1);
    N.forEach((x, n) => {
      const a = n ? N[n - 1].j : debut(x.i), b = n < N.length - 1 ? N[n + 1].i : (y => y < 0 ? p.length : x.j + y)(p.slice(x.j).search(/[;\n]|\.(?!\d)/)), libres = moments.filter(q => !pris.has(q)), av = libres.filter(q => q.i >= a && q.j <= x.i), ap = libres.filter(q => q.i >= x.j && q.j <= b), virgule = (y => y < 0 ? b : x.j + y)(p.slice(x.j, b).search(/,(?!\d)/));
      const enSerie = av.length > 1 && N.length - n >= av.length && !ap.some(q => q.i <= virgule), q = enSerie ? av[0] : av[av.length - 1] || ap.find(q => q.i <= virgule + 1) || (n === N.length - 1 ? ap[0] : null) || libres.filter(q => q.j <= x.i && q.i >= debut(x.i)).pop(); if (q) for (const z of libres) if (z === q || z.k === q.k && Math.abs(z.i - q.j) < 6 && Math.sign(z.i - x.i) === Math.sign(q.i - x.i)) pris.add(z); // « ce matin au réveil »
      choisis.push(q); const autour = p.slice(q && q.i < x.i ? q.i : a, Math.min(b, virgule)), hier = q && q.k === 'matin' ? q.hier : /\bhier\b/.test(p.slice(a, Math.min(b, virgule)));
      l.push({ quand: q ? q.k : 'matin', kg: rond(x.kg, 2), jour: hier ? -1 : 0, sport: sportDit(q ? p.slice(q.i, q.i > x.j ? b : x.i) : '') || sportDit(autour), chaleur: !!q && q.k !== 'matin' && CHAUD.test(p.slice(a, b)) });
      const dits = [PESER, /\b(?:je|j')\s?(?:me |suis|fais|faisais|etais|pese|pesais|ai pu)/].map(re => { const m = re.exec(p.slice(a, x.i)); return m ? a + m.index : x.i; }), g0 = Math.min(x.i, ...dits, q && q.i < x.i ? q.i : x.i), gauche0 = FILE.exec(p.slice(a, g0))[0].length, dedans = /[a-z0-9]$/.test(p.slice(0, g0 - gauche0)) && BUPENDANT.exec(p.slice(g0 - gauche0, g0)), gauche = gauche0 - (dedans ? dedans[0].length : 0), suite = p.slice(x.j, Math.min(b, virgule)); bouts.push([g0 - gauche, SEULS.test(suite) ? Math.min(b, virgule) : q && q.i > x.j ? q.j : x.j]); if (q && q.i > virgule && SEULS.test(p.slice(virgule, b))) bouts.push([virgule, b]);
    });
    /* Un seul poids pour les deux : « 67,2 avant et après ». */
    if (N.length === 1 && choisis[0] && choisis[0].k !== 'matin') {
      const x = N[0], q = choisis[0], paires = moments.filter(A => A.k === 'avant').flatMap(A => moments.filter(Z => Z.k === 'apres' && Z.i > A.j && (Z.j <= x.i || A.i >= x.j) && RELIES.test(p.slice(A.j, Z.i))).map(Z => [A, Z])), seule = moments.some(w => w.k !== 'matin' && w.i >= x.j && w.i - x.j < 12 && !paires.some(y => y.includes(w))); // « 71,5 en rentrant » : celui-là, et pas l'autre
      if (!seule && paires.some(y => y.includes(q))) { const y = l[0]; l.length = 0; l.push({ ...y, quand: 'avant' }, { ...y, quand: 'apres' }); } }
    for (const x of l) if (x.quand !== 'matin' && !x.sport) x.sport = (l.find(y => y !== x && y.quand !== 'matin' && y.jour === x.jour && y.sport) || {}).sport || null; if (l.some(x => x.chaleur)) for (const x of l) if (x.quand !== 'matin') x.chaleur = true; // « 72,8 avant et 71,9 après le tapis » : la même séance
  } else if (perdu && !REGIME.test(p)) {
    const v = perdu[3] ? perdu[3] / 1000 : (/^u/.test(perdu[1]) ? 1 : parseFloat(perdu[1].replace(',', '.'))) + reste(perdu[2]), z = clause(perdu.index)[1], j = perdu.index + perdu[0].length; if (v >= 0.1 && v <= 6) { l.push({ quand: 'perte', kg: rond(v, 2), jour: /\bhier\b/.test(p) ? -1 : 0, sport: sportDit(p), chaleur: CHAUD.test(p) }); bouts.push([perdu.index - FILE.exec(p.slice(0, perdu.index))[0].length, SEULS.test(p.slice(j, z)) ? z : j]); }
  }
  { const nommes = SPORT.filter(([, re]) => re.test(p)); if (nommes.length === 1) for (const x of l) if (x.quand !== 'matin' && !x.sport) x.sport = nommes[0][0]; } // un seul sport dans toute la phrase : c'est lui
  if (l.length) for (const m of p.matchAll(/(?:[ ,]*\b(?:il faisait|c'etait|etait|en mode|avec|a la|sous la|sous|en|au|tres|bien|un peu de) )*\b(?:chaleur|heat(?: training)?|chaud)\b/g)) bouts.push([m.index, m.index + m[0].length]);
  const bu = l.some(x => x.quand !== 'matin') && BU.exec(p); if (bu) { const v = parseFloat(bu[1].replace(',', '.')) * (/^m/.test(bu[2]) ? 1 : /^c/.test(bu[2]) ? 10 : 1000), x = l.find(y => y.quand !== 'matin'); if (v >= 50 && v <= 6000) { l.push({ quand: 'bu', kg: Math.round(v), jour: x.jour, sport: x.sport, chaleur: false }); bouts.push([bu.index, bu.index + bu[0].length]); } }
  return { l, bouts };
}
/* La séance dont parle une pesée. S : celles du jour. now : minutes, si c'est aujourd'hui. */
function viser(x, S, now = 1e9) {
  if (x.quand === 'matin') return null; const l = S.filter(s => !x.sport || s.sport === x.sport), T = l.length ? l : S; if (!T.length) return null;
  if (x.quand === 'avant') return (T.find(s => s.debut >= now - 15) || T[T.length - 1]).id; const F = T.filter(s => s.statut === 'faite' || s.fin <= now); return (F[F.length - 1] || T[T.length - 1]).id;
}

racine.Pesees = { bilans, dire, mesure, correction, suite, moyenne, tendance, lire, viser, kg, CHAUD };
})(typeof globalThis !== 'undefined' ? globalThis : window);
