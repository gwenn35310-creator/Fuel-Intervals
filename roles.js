/* roles.js : une séance enregistrée en plusieurs morceaux. L'échauffement, la séance et le retour au calme, lancés à part sur la montre,
   redeviennent une seule séance prévue. Et les sensations, à côté du ressenti. Fonctions pures, aucun accès à la page. */
(function (racine) {
'use strict';
const { plat } = racine.Saisie;
/* Les sensations dans le sens d'Intervals (champ « feel ») : 1, les meilleures ; 5, les pires. */
const SENSATIONS = ['', 'Très bonnes', 'Bonnes', 'Normales', 'Pas bonnes', 'Mauvaises'], DITES = ['', 'très bonnes sensations', 'bonnes sensations', 'sensations normales', 'pas de bonnes sensations', 'mauvaises sensations'];
const NOMS = { echauffement: 'Échauffement', retour: 'Retour au calme' }, annexe = s => !!NOMS[s && s.role], FAIT = { course: 'couru', velo: 'roulé', natation: 'nagé', elliptique: 'fait de l\'elliptique' }, FOIS = ['', '', 'deux', 'trois', 'quatre'];

/* Un nom que la montre a mis toute seule : « Course à pied », « Morning Run », « Lannion Run », « Quimper Road Bike ». Un nom écrit par l'athlète n'en est pas un. */
const ENGINS = '(?:(?:Outdoor|Indoor|Track|Trail|Treadmill|Virtual) )?(?:Run|Running)|(?:(?:Road|Mountain|Gravel|Indoor|Outdoor|Helmet) )?(?:Bike|Ride|Cycling)|(?:Pool |Open Water )?Swim|Open Water|Elliptical', BANAL = new RegExp('^(?:(?!(?:Easy|Long|Tempo|Fast|Slow|Hill|Recovery|Race|Warm|Cool|Social|Group|Club)\\b)[A-ZÀ-Þ][^0-9:,()]{0,48}? )?(?:' + ENGINS + ')$'), BANAL_F = /^(?:course(?: (?:à pied|sur tapis|en salle|sur piste|en extérieur|en intérieur))?|tapis(?: de course)?|trail|vélo(?: (?:de route|en salle|d'intérieur|d'extérieur))?|home trainer|vtt|gravel|natation(?: en (?:piscine|bassin|eau libre))?|eau libre|elliptique|séance)$/i;
const banal = nom => { const n = String(nom || '').trim(); return !n || BANAL.test(n) || BANAL_F.test(n); }, titre = s => s.titre && !banal(s.titre) ? s.titre : '';

/* Le même sport, fait en plusieurs fois à la suite, sans qu'on sache quel morceau est quoi. L : les séances du jour. prevues : combien étaient au plan, par sport.
   À la suite : moins de deux heures entre la fin d'un morceau et le suivant, et aucun autre sport entre les deux. Un footing pour aller à la salle, ou un autre du matin, ne se demande pas. */
const PAUSE = 120, bout = s => s.debut + Math.max(s.min, s.ecoule || 0);
function groupes(L, prevues = {}) {
  const F = L.filter(s => s.statut === 'faite' && s.heureSure !== false).sort((a, b) => a.debut - b.debut), G = []; let c = [];
  const clore = () => { const sport = c.length > 1 && c[0].sport; if (sport && FAIT[sport] && c.length < 5 && !c.some(s => s.role || s.source === 'toi') && (prevues[sport] || 0) < F.filter(s => s.sport === sport).length) G.push({ sport, l: c }); c = []; };
  for (const s of F) { const d = c[c.length - 1]; if (d && (d.sport !== s.sport || s.debut - bout(d) > PAUSE)) clore(); c.push(s); } clore(); return G;
}
/* La séance est désignée : ce qui vient avant l'échauffe, ce qui vient après la termine. principale vide : des séances à part. */
const ranger = (l, principale) => { const k = l.findIndex(s => s.id === principale); return Object.fromEntries(l.map((s, i) => [s.id, k < 0 ? 'apart' : i < k ? 'echauffement' : i > k ? 'retour' : 'seance'])); };
const question = (g, quand) => 'Tu as ' + FAIT[g.sport] + ' ' + (FOIS[g.l.length] || g.l.length) + ' fois de suite' + (quand ? ' ' + quand : '') + '. Laquelle est la séance ?';

/* Le plan, coupé en trois d'après ses intensités : ce qui précède le premier bloc dur, la séance, ce qui suit le dernier. */
function partager(blocs) {
  const m = Math.max(0, ...blocs.map(b => b.p)), dur = b => b.p >= Math.max(0.72, m * 0.85), a = blocs.findIndex(dur); if (a < 0) return { avant: [], seance: blocs.slice(), apres: [] };
  let z = blocs.length - 1; while (!dur(blocs[z])) z--; return { avant: blocs.slice(0, a), seance: blocs.slice(a, z + 1), apres: blocs.slice(z + 1) };
}

/* ───────── À la voix : « les 20 minutes, c'était ma chauffe, 3 sur 10, et la séance 7 sur 10, bonnes sensations » ───────── */
const MOT = [['echauffement', "(?:chauffe|echauffements?|(?:m'|s')?echauffe[er]?)"], ['retour', "(?:retour au calme|decrassage|cool ?down|recup(?:eration)? (?:de fin|d'apres|apres)|recup(?:eration)?(?= (?:c'etait |a |: ?)?(?:10|[1-9]) ?(?:\\/|sur) ?10))"], ['seance', "(?:corps de (?:la )?seance|partie (?:dure|principale)|seance)"]], AVANT = "(?:\\b(?:c'etait|c'est|etait|comme|de|pour|en|a|la|le|l'|ma|mon|une?|d'|vraie|grosse|autre|partie|pendant|sur) ?)*";
const ROLE = MOT.map(([k, r]) => [k, new RegExp(AVANT + '\\b(' + r + ')\\b', 'g')]), NOTE = /\b(?:(?:ressenti|rpe|effort)(?: (?:de|d'|a|pour|sur|etait|c'etait|la|le|l'|ma|mon|seance|chauffe|echauffement))* ?:? ?)?(\d{1,2}) ?(?:\/|sur) ?10\b|\b(?:ressenti|rpe|effort)(?: (?:de|a|d'|la|l'|ma|mon|c'etait|seance|chauffe|echauffement))* ?:? ?(10|[1-9])\b(?![.,]\d)(?! ?(?:g|gr|kg|min|mn|minutes?|km|m|h|heures?|x|fois|bornes?|blocs?|series?)\b)/g;
/* Les sensations, des négations aux compliments : « pas eu de bonnes sensations » passe avant « bonnes sensations ». 0 : une comparaison, à effacer sans rien noter. */
const SJ = '(?:sensations?|jambes?)', LIEN = "(?:(?:c'etait|c'est|etaient|etait|:|plutot|assez|vraiment|tres|super|hyper|trop|un peu|bien) )*", FADE = '(?:top|terribles?|bonnes?|ouf|folles?|fou|dingues?|incroyables?|fameuses?)';
const SENS = [
  [3, '(?:pas (?:eu )?(?:de )?(?:si |trop )?mauvaises? ' + SJ + '|sensations? ' + LIEN + 'pas (?:si |trop )?mauvaises?|(?:des )?sensations? ni bonnes? ni mauvaises?|ni bonnes? ni mauvaises? sensations?)'],
  [5, '(?:(?:de |des )?(?:(?:tres |hyper |super |vraiment )?mauvaises?|horribles?) ' + SJ + '|(?:aucune|zero|0) ' + SJ + '|sensations? ' + LIEN + '(?:mauvaises?|horribles?|catastrophiques?|nulles?)|(?:pas|plus) de jambes?|jambes? ' + LIEN + '(?:en (?:bois|compote|coton|guimauve|mousse|vrac)|coupees?|mortes?|vides?))'],
  [4, '(?:pas (?:(?:eu|senti|de|des|les|tres|super|ouf|top|trop|vraiment) )*(?:bonnes? )?sensations?|pas (?:(?:eu|de|des|les|tres|super|trop|vraiment) )*(?:bonnes?|belles?) jambes?|sensations? ' + LIEN + '(?:pas (?:(?:si|trop|tres|super|hyper) )*' + FADE + '|bof)|jambes? ' + LIEN + '(?:lourdes?|dures?|fatiguees?|pas ' + FADE + '))'],
  [0, '(?:moins (?:bonnes?|bien)|meilleures?)(?: ' + SJ + ')?'],
  [1, '(?:(?:de |des )?(?:tres|super|hyper|trop) (?:bonnes?|belles?) ' + SJ + "|sensations? (?:(?:c'etait|c'est|etaient|etait|vraiment|:) )*(?:au top|top|nickel|impec(?:cables?)?|de ouf|folles?|dingues?|genial(?:es?)?|excellent(?:es?)?|incroyables?|parfait(?:es?)?|(?:tres|super|hyper|trop) (?:bonnes?|bien))|(?:super|top|excellentes?|incroyables?|enormes?) " + SJ + '|(?:des )?(?:jambes? (?:de feu|au top|incroyables?|fraiches?)|grosses? jambes))'],
  [2, '(?:(?:de |des |les )?bonnes? ' + SJ + '|sensations? ' + LIEN + '(?:bonnes?|bien|cool|pas mal)|(?:je me (?:suis senti|sentais)|senti) (?:tres |super |vraiment )?(?:bien|fort|frais))'],
  [3, 'sensations? ' + LIEN + "(?:normal(?:es?)?|moyen(?:nes?)?|correct(?:es?)?|neutres?|ok|ca va|comme d'habitude|habituelles?|de tous les jours)"]
].map(([v, r]) => [v, new RegExp("\\b(?:(?:j'ai|j'avais|avec|niveau|cote|au niveau des|eu) )*" + r + '(?![a-z])')]);
/* « sensations 8 sur 10 » : plus c'est haut, meilleures elles sont. Ce n'est pas l'effort. */
const SENS10 = /\b(?:sensations?|jambes?)(?: (?:c'etait|c'est|etaient|etait|a|:))* ?(\d{1,2}) ?(?:\/|sur) ?(10|5)\b/g, enSens = (v, n) => { const x = n === 5 ? v * 2 : v; return x >= 9 ? 1 : x >= 7 ? 2 : x >= 5 ? 3 : x >= 3 ? 4 : 5; };
/* p : la phrase sans accents. S : les séances du jour { id, sport, debut, min, faite, role }. Rend ce qui est dit, et les bouts de phrase à effacer. */
const DUR = /^ ?,? ?(?:(?:c'etait|etait|c'est|ca a ete|vraiment|plutot|assez|hyper|super|tres|un peu|trop|bien) )*(?:facile|tranquille|cool|legere?|moderee?|moyen(?:ne)?|dure?|difficile|a fond|a bloc|maximale?|horrible)\b/; // « séance difficile », sans chiffre
const lieu = (p, i) => { const av = p.slice(0, i), m = /\b(apres|avant|pendant|durant|entre|depuis|jusqu'a|a|au)\s+(?:(?:la|le|l'|ma|mon|cette)\s*)?$/.exec(av); if (!m) return false; if (!/^au?$/.test(m[1])) return true; const c = av.slice(0, m.index); return !/(?:\/|\bsur) ?10\s*$/.test(c) && !/\b(?:couru|courant|footing|jogging|trottine|tapis|roule|nage)\b[^,.;\n]*$/.test(c); };
const SEC = /^ ?(?:c'etait |c'est |a |etait |: ?|, ?|je (?:mets|mettrais|dirais|dis|donne) |genre |plutot |environ )*(10|[1-9])(?= ?(?:$|[,;\n]|\.(?!\d)|et |puis |la |le |l'|ma |mon |(?:chauffe|echauff\w*|seance|retour|decrassage|sensations?|(?:tres |super )?(?:bonnes?|mauvaises?)) ?))/; // « échauffement 2, séance 6 »
const DOSSARD = /\b(?:(?:pour|sur|a|en|pendant) )?(?:(?:la|ma|une) course(?! (?:a pied|sur|en salle|dehors)| ?,? c'(?:etait|est) (?:la |l'|ma |mon |juste )*(?:chauffe|echauff))|course(?= (?:c'etait |a )?(?:(?:10|[1-9]) ?(?:\/|sur) ?10|a fond|a bloc))|(?:(?:la|ma|une|le|mon|un) )?(?:compet(?:e|ition)?|corrida|semi(?: marathon)?|marathon|cross|triathlon)|le (?:chrono|(?:5|10) ?(?:km|bornes|kilometres)))\b/g; // le jour d'une compétition
function lire(p, S) {
  const faites = S.filter(s => s.faite !== false), parSport = new Map(); for (const s of faites) parSport.set(s.sport, (parSport.get(s.sport) || []).concat(s)); const gs = [...parSport.values()].filter(l => l.length > 1).map(l => l.sort((a, b) => a.debut - b.debut)), R = { roles: {}, notes: [], mots: [], sensations: [], bouts: [], vecu: [], nets: [] };
  const L = []; for (const [k, re] of ROLE) for (const m of p.matchAll(re)) if (!L.some(x => m.index < x.j && x.i < m.index + m[0].length)) { const j = m.index + m[0].length; L.push({ k, i: m.index, j, lieu: lieu(p, j - m[1].length) && !/^[\s,:]*(?:(?:ressenti|rpe|c'etait|a)\s*)*\d{1,2} ?(?:\/|sur) ?10\b/.test(p.slice(j)) }); } if (L.some(x => x.k !== 'seance' && !x.lieu) && !L.some(x => x.k === 'seance' && !x.lieu)) for (const m of p.matchAll(DOSSARD)) if (!L.some(x => m.index < x.j && x.i < m.index + m[0].length)) L.push({ k: 'seance', i: m.index, j: m.index + m[0].length, lieu: false, vague: /course/.test(m[0]) }); L.sort((a, b) => a.i - b.i); // lieu : « un gel pendant la chauffe » parle du gel
  const g = gs.length === 1 ? gs[0] : gs.find(l => new RegExp({ course: '\\b(?:couru|course|footing|tapis|run)', velo: '\\b(?:velo|roule|home trainer)', natation: '\\b(?:nage|natation|bassin)', elliptique: '\\belliptique' }[l[0].sport] || '^$').test(p)) || null, cles = new Set(L.filter(x => !x.lieu).map(x => x.k)), qui = {};
  if (g && (cles.has('echauffement') || cles.has('retour'))) { // « la séance » toute seule ne dit pas qu'il y a deux morceaux
    const deja = Object.fromEntries(g.filter(s => s.role).map(s => [s.role, s])), minutes = L.filter(x => x.k !== 'seance').map(x => { const m = [...p.slice(Math.max(0, p.lastIndexOf('.', x.i) + 1), x.i).matchAll(/\b(\d{1,3}) ?(?:min(?:utes?)?|mn)\b/g)].pop(); return m && [x.k, +m[1]]; }).filter(Boolean);
    let k = cles.has('echauffement') ? (g.length > 2 || !cles.has('retour') ? 1 : 1) : g.length - 2; for (const [r, v] of minutes) { const l = g.filter(s => Math.abs(s.min - v) <= 3); if (l.length === 1) k = r === 'echauffement' ? Math.min(g.length - 1, g.indexOf(l[0]) + 1) : Math.max(0, g.indexOf(l[0]) - 1); }
    const rs = deja.seance ? Object.fromEntries(g.map(s => [s.id, s.role])) : ranger(g, g[Math.max(0, k)].id); if (!deja.seance) R.roles = rs; for (const s of g) (qui[rs[s.id]] ||= s);
  } else if (g) for (const s of g) if (s.role) qui[s.role] ||= s;
  const N10 = [...p.matchAll(SENS10)].filter(m => !/(?:bonnes?|belles?|mauvaises?|super|top|de|grosses?|aucune|zero|0|horribles?|incroyables?|excellentes?) $/.test(p.slice(0, m.index))).map(m => [m.index, m.index + m[0].length, enSens(+m[1], +m[2])]), sans = N10.reduce((x, [a, b]) => x.slice(0, a) + ' '.repeat(b - a) + x.slice(b), p); R.nets = N10.map(([a, b]) => [a, b]);
  if (!qui.seance && !qui.echauffement) { if (L.length && faites.length === 1 && L.every(x => x.k === 'seance')) qui.seance = faites[0]; else if (!SENS.some(([, re]) => re.test(p)) && !N10.length) return R; }
  /* i..j : la note ou les sensations. autres : les bouts du même genre. « 8 sur 10 pour la séance » regarde après, « la chauffe 2 sur 10 » regarde avant. */
  const viser = (i, j, autres, pris) => {
    const bord = (a, b) => /[.;\n]/.test(p.slice(a, b)), vrais = L.filter(x => !x.lieu), y = vrais.filter(x => x.j <= i + 1 && !bord(x.j, i)).pop(), z = vrais.find(x => x.i >= j - 1 && !bord(j, x.i) && x.i - j < 40), seul = (a, b) => !autres.some(o => o[0] !== i && o[0] >= a && o[0] < b);
    const libre = y && !pris(y) && seul(y.j, i), prise = z && autres.some(o => o[0] >= z.j && o[0] - z.j < 25 && !vrais.some(w => w.i >= z.j && w.i < o[0])), decrit = z && y && y.vague && z.i - j <= 2 && /\b(?:c'etait|c'est|etait|comme)\b/.test(p.slice(j, z.j)), prep = z && z.i - j <= 1 && /^ ?(?:pour|sur|a|en|au|pendant|dans)\b/.test(p.slice(j));
    if (decrit && !pris(z)) return z; return prep && !pris(z) && !(prise && libre) ? z : libre ? y : z && !pris(z) ? z : y || autour(i);
  };
  const autour = i => { const d = Math.max(p.lastIndexOf('.', i), p.lastIndexOf(';', i), p.lastIndexOf('\n', i)), av = L.filter(x => x.i <= i).pop(), ap = L.find(x => x.i > i && !/[.;\n]/.test(p.slice(i, x.i)) && x.i - i < 40); return av && av.i >= d - 1 ? av : ap || av || null; }, seance = x => (x && qui[x.k]) || null;
  const T = [...sans.matchAll(NOTE)].map(m => [m.index, m.index + m[0].length, +(m[1] || m[2])]), note = x => !!qui[x.k] && R.notes.some(y => y.seance === qui[x.k].id);
  if (qui.seance || qui.echauffement) for (const m of sans.matchAll(NOTE)) { const v = +(m[1] || m[2]), dans = L.filter(x => x.i >= m.index && x.i < m.index + m[0].length).pop(), s = seance(dans || viser(m.index, m.index + m[0].length, T, note)); if (s && v >= 1 && v <= 10 && !R.notes.some(y => y.seance === s.id)) { R.notes.push({ seance: s.id, note: v }); R.bouts.push([m.index, m.index + m[0].length]); } }
  for (const x of L) { const s = !x.lieu && qui[x.k], m = s && !R.notes.some(y => y.seance === s.id) && SEC.exec(p.slice(x.j)); if (m) { R.notes.push({ seance: s.id, note: +m[1] }); R.bouts.push([x.j, x.j + m[0].length]); } }
  for (const x of L) { const s = !x.lieu && qui[x.k], m = s && !R.notes.some(y => y.seance === s.id) && !R.mots.some(y => y.seance === s.id) && DUR.exec(p.slice(x.j)); if (m) { R.mots.push({ seance: s.id, texte: m[0] }); R.bouts.push([x.j, x.j + m[0].length]); } }
  const sentir = (a, b, v) => { const role = seance(L.length ? viser(a, b, [], () => false) : null), cites = citees(p, a, b, faites), l = role ? [role] : cites.length ? cites : [qui.seance || (faites.length === 1 ? faites[0] : null)]; for (const s of l) if (s && v && !R.sensations.some(y => y.seance === s.id)) R.sensations.push({ seance: s.id, v }); };
  let q = sans; for (const [a, b, v] of N10) sentir(a, b, v); for (const [v, re] of SENS) for (let m; (m = re.exec(q));) { const a = m.index, b = a + m[0].length; q = q.slice(0, a) + ' '.repeat(b - a) + q.slice(b); R.vecu.push([a, b]); sentir(a, b, v); }
  if (Object.keys(R.roles).length || R.notes.length) for (const x of L) if (!x.lieu) R.bouts.push([x.i, x.j]); return R;
}
/* Le sport nommé dans la même phrase : « bonnes sensations à vélo ». Juste après d'abord, puis le dernier dit avant, puis le premier dit ensuite. */
const CITES = [['course', /\b(?:course|footing|run|couru|tapis|courant)\b/], ['velo', /\b(?:velo|roulant|roule|home trainer|sortie)\b/], ['natation', /\b(?:nage|natation|piscine|nageant|bassin|dans l'eau)\b/], ['muscu', /\b(?:muscu|musculation|renfo|salle)\b/], ['elliptique', /\belliptique\b/]];
const APRES = /\b(?:apres|avant|entre|depuis) (?:la |le |l'|ma |mon )?$/; // « la course après le vélo » parle de la course
function citees(p, i, j, faites) {
  const t0 = k => p.slice(a, a + k), a = Math.max(p.lastIndexOf('.', i), p.lastIndexOf('\n', i)) + 1, f = p.slice(j).search(/[.\n]/), ap = p.slice(j, f < 0 ? p.length : j + f), tous = t => CITES.flatMap(([s, re]) => [...t.matchAll(new RegExp(re.source, 'g'))].map(m => [m.index, s])).sort((x, y) => x[0] - y[0]), net = l => { const v = l.filter(([k]) => !APRES.test(t0(k))); return v.length ? v : l; };
  const BOUT = "(?:sur|en|a|au|pendant|dans|pour|cote)(?: (?:la|le|ma|mon))? ?(?:l'|d')?[a-z]+(?: trainer)?", colle = new RegExp('^ ?(?:aujourd\'hui )?' + BOUT + '(?:(?: et|,| puis) ?(?:aussi )?' + BOUT + ')*').exec(ap), c = colle && tous(colle[0]).length ? tous(colle[0]) : [net(tous(p.slice(a, i))).pop() || tous(ap)[0]];
  return [...new Set(c.filter(Boolean).map(x => x[1]))].map(k => faites.filter(s => s.sport === k)).filter(l => l.length === 1).map(l => l[0]);
}

/* Les sensations dites dans un bout de phrase, sans séance où les ranger encore : { v, i, j }. */
function sentir(p) { for (const [v, re] of SENS) { const m = (re instanceof RegExp ? new RegExp(re.source) : new RegExp('\\b' + re + '\\b')).exec(p); if (m && v) return { v, i: m.index, j: m.index + m[0].length }; } return null; }
racine.Roles = { sentir, SENSATIONS, DITES, NOMS, annexe, banal, titre, groupes, ranger, question, partager, lire };
})(typeof globalThis !== 'undefined' ? globalThis : window);
