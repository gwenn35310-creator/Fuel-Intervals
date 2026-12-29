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

/* ───────── À la voix : « les 35 minutes, c'était ma chauffe, 2 sur 10, et la séance 5 sur 10, bonnes sensations » ───────── */
const MOT = [['echauffement', "(?:chauffe|echauffements?|echauff?e?)"], ['retour', "(?:retour au calme|decrassage|cool ?down|recup(?:eration)? (?:de fin|d'apres|apres))"], ['seance', "(?:corps de (?:la )?seance|partie (?:dure|principale)|seance)"]], AVANT = "(?:\\b(?:c'etait|c'est|etait|comme|de|pour|en|a|la|le|l'|ma|mon|une?|d'|vraie|grosse|autre|partie|pendant|sur) ?)*";
const ROLE = MOT.map(([k, r]) => [k, new RegExp(AVANT + '\\b(' + r + ')\\b', 'g')]), NOTE = /\b(?:(?:ressenti|rpe|effort)(?: (?:de|d'|a|pour|sur|etait|c'etait|la|le|l'|ma|mon|seance|chauffe|echauffement))* ?:? ?)?(\d{1,2}) ?(?:\/|sur) ?10\b|\b(?:ressenti|rpe)(?: (?:de|a|d'|la|l'|ma|mon|seance|chauffe|echauffement))* ?:? ?(\d{1,2})\b(?! ?(?:g|gr|min|km|m|h)\b)/g;
const SENS = [[1, /\b(?:(?:j'ai eu |j'avais |avec )?(?:de |des )?(?:tres|super|hyper|trop) (?:bonnes?|belles?) (?:sensations?|jambes?)|sensations? (?:au top|geniales?|excellentes?|incroyables?|(?:tres|super|hyper|trop) bonnes?)|super sensations?|(?:des )?(?:jambes? de feu|grosses? jambes))\b/], [5, /\b(?:(?:de |des )?(?:tres mauvaises?|horribles?) sensations?|(?:aucune|zero) sensations?|sensations? (?:horribles?|catastrophiques?|nulles?|tres mauvaises?)|jambes? (?:en bois|coupees?|mortes?|vides?))\b/],
  [4, /\b(?:(?:j'avais |j'ai eu )?pas (?:de |des |tres |super |ouf |top )*(?:bonnes? )?sensations?|(?:de |des )?mauvaises? sensations?|sensations? (?:pas (?:top|terribles?|bonnes?|ouf|folles?|dingues?)|mauvaises?|bof)|jambes? (?:lourdes?|dures?|fatiguees?))\b/], [2, /\b(?:(?:j'ai eu |j'avais |avec )?(?:de |des |les )?bonnes? (?:sensations?|jambes?)|sensations? (?:(?:etaient|plutot|assez) )*bonnes?|(?:je me (?:suis senti|sentais)|senti) (?:tres |super |vraiment )?(?:bien|fort|frais))\b/], [3, /\b(?:sensations? (?:(?:etaient|plutot|assez) )*(?:normales?|moyennes?|correctes?|neutres?|ok|ca va)|(?:des )?sensations? (?:de tous les jours|habituelles?))\b/]];
/* p : la phrase sans accents. S : les séances du jour { id, sport, debut, min, faite, role }. Rend ce qui est dit, et les bouts de phrase à effacer. */
function lire(p, S) {
  const faites = S.filter(s => s.faite !== false), parSport = new Map(); for (const s of faites) parSport.set(s.sport, (parSport.get(s.sport) || []).concat(s)); const gs = [...parSport.values()].filter(l => l.length > 1).map(l => l.sort((a, b) => a.debut - b.debut)), R = { roles: {}, notes: [], sensations: [], bouts: [] };
  const L = []; for (const [k, re] of ROLE) for (const m of p.matchAll(re)) if (!L.some(x => m.index < x.j && x.i < m.index + m[0].length)) { const j = m.index + m[0].length; L.push({ k, i: m.index, j, lieu: /\b(?:apres|avant|pendant|durant|entre|depuis|jusqu'a)\s+(?:(?:la|le|l'|ma|mon|cette)\s*)?$/.test(p.slice(0, j - m[1].length)) && !/^[\s,:]*(?:(?:ressenti|rpe|c'etait|a)\s*)*\d{1,2} ?(?:\/|sur) ?10\b/.test(p.slice(j)) }); } L.sort((a, b) => a.i - b.i); // lieu : « un gel pendant la chauffe » parle du gel
  const g = gs.length === 1 ? gs[0] : gs.find(l => new RegExp({ course: '\\b(?:couru|course|footing|tapis|run)', velo: '\\b(?:velo|roule|home trainer)', natation: '\\b(?:nage|natation|bassin)', elliptique: '\\belliptique' }[l[0].sport] || '^$').test(p)) || null, cles = new Set(L.filter(x => !x.lieu).map(x => x.k)), qui = {};
  if (g && (cles.has('echauffement') || cles.has('retour'))) { // « la séance » toute seule ne dit pas qu'il y a deux morceaux
    const deja = Object.fromEntries(g.filter(s => s.role).map(s => [s.role, s])), minutes = L.filter(x => x.k !== 'seance').map(x => { const m = [...p.slice(Math.max(0, p.lastIndexOf('.', x.i) + 1), x.i).matchAll(/\b(\d{1,3}) ?(?:min(?:utes?)?|mn)\b/g)].pop(); return m && [x.k, +m[1]]; }).filter(Boolean);
    let k = cles.has('echauffement') ? (g.length > 2 || !cles.has('retour') ? 1 : 1) : g.length - 2; for (const [r, v] of minutes) { const l = g.filter(s => Math.abs(s.min - v) <= 3); if (l.length === 1) k = r === 'echauffement' ? Math.min(g.length - 1, g.indexOf(l[0]) + 1) : Math.max(0, g.indexOf(l[0]) - 1); }
    const rs = deja.seance ? Object.fromEntries(g.map(s => [s.id, s.role])) : ranger(g, g[Math.max(0, k)].id); if (!deja.seance) R.roles = rs; for (const s of g) (qui[rs[s.id]] ||= s);
  } else if (g) for (const s of g) if (s.role) qui[s.role] ||= s;
  if (!qui.seance && !qui.echauffement) { if (L.length && faites.length === 1 && L.every(x => x.k === 'seance')) qui.seance = faites[0]; else if (!SENS.some(([, re]) => re.test(p))) return R; }
  const autour = i => { const d = Math.max(p.lastIndexOf('.', i), p.lastIndexOf(';', i), p.lastIndexOf('\n', i)), av = L.filter(x => x.i <= i).pop(), ap = L.find(x => x.i > i && !/[.;\n]/.test(p.slice(i, x.i)) && x.i - i < 40); return av && av.i >= d - 1 ? av : ap || av || null; }, seance = x => (x && qui[x.k]) || null;
  if (qui.seance || qui.echauffement) for (const m of p.matchAll(NOTE)) { const v = +(m[1] || m[2]), dans = L.filter(x => x.i >= m.index && x.i < m.index + m[0].length).pop(), s = seance(dans || autour(m.index)); if (s && v >= 1 && v <= 10 && !R.notes.some(y => y.seance === s.id)) { R.notes.push({ seance: s.id, note: v }); R.bouts.push([m.index, m.index + m[0].length]); } }
  let q = p; for (const [v, re] of SENS) for (let m; (m = re.exec(q));) { q = q.slice(0, m.index) + ' '.repeat(m[0].length) + q.slice(m.index + m[0].length); const cite = citee(p, m.index, faites), s = seance(L.length ? autour(m.index) : null) || cite || qui.seance || (faites.length === 1 ? faites[0] : null); if (s && !R.sensations.some(y => y.seance === s.id)) { R.sensations.push({ seance: s.id, v }); R.bouts.push([m.index, m.index + m[0].length]); } }
  if (Object.keys(R.roles).length || R.notes.length) for (const x of L) if (!x.lieu) R.bouts.push([x.i, x.j]); return R;
}
/* Le sport nommé dans la même phrase : « bonnes sensations à vélo ». */
const CITES = [['course', /\b(?:course|footing|run|couru|tapis|courant)\b/], ['velo', /\b(?:velo|roulant|roule|home trainer|sortie)\b/], ['natation', /\b(?:nage|natation|piscine|nageant|bassin)\b/], ['muscu', /\b(?:muscu|musculation|renfo|salle)\b/], ['elliptique', /\belliptique\b/]];
function citee(p, i, faites) { const a = Math.max(p.lastIndexOf('.', i), p.lastIndexOf('\n', i)) + 1, f = p.slice(i).search(/[.\n]/), t = p.slice(a, f < 0 ? p.length : i + f), c = CITES.filter(([, re]) => re.test(t)).map(([s]) => s), l = c.length === 1 ? faites.filter(s => s.sport === c[0]) : []; return l.length === 1 ? l[0] : null; }

racine.Roles = { SENSATIONS, DITES, NOMS, annexe, banal, titre, groupes, ranger, question, partager, lire };
})(typeof globalThis !== 'undefined' ? globalThis : window);
