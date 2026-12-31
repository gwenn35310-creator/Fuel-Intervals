/* nage.js : une natation écrite en une phrase devient des séries.
   « 4 x 100 D 1'45 - 1'15 », « 8 fois 50 éducatif repos 15 secondes », « 3 x (200 pull + 4 x 50 vite r10) ».
   Les séries servent à deux choses : une intensité par série pour le calcul, et un fichier à déposer dans Intervals.
   Intervals lit les longueurs d'un fichier FIT pour afficher les intervalles : une saisie à la main n'en a pas. */
(function (racine) {
'use strict';

/* ───────── Zones ─────────
   v : vitesse par rapport à l'allure au seuil. p : intensité imposée, quand la vitesse ne dit rien de l'effort. */
const ZONES = {
  souple: { nom: 'souple', v: 0.8, icu: 1 }, technique: { nom: 'éducatif', v: 0.74, icu: 1 }, jambes: { nom: 'jambes', v: 0.62, p: 0.52, icu: 2 },
  endurance: { nom: 'endurance', v: 0.9, icu: 2 }, tempo: { nom: 'tempo', v: 0.96, icu: 3 }, seuil: { nom: 'seuil', v: 1, icu: 4 }, vite: { nom: 'vite', v: 1.06, icu: 5 }, sprint: { nom: 'sprint', v: 1.15, icu: 6 }
};
const MOTS = [ // le premier qui correspond gagne
  ['sprint', /^(sprints?|max|maxi|maximum|fond|z6|z7|explosif|explosifs)$/], ['vite', /^(vite|rapides?|vma|pma|vo2|vo2max|z5|soutenu|vitesse|fort|a400)$/], ['seuil', /^(seuil|sv2|s2|css|z4|threshold|a1500)$/], ['tempo', /^(tempo|z3|allure|a3)$/],
  ['souple', /^(souples?|facile|recup|recuperation|cool|tranquille|echauffement|echauff|echauf|warm|warmup|calme|relache|z1|rac|easy)$/], ['technique', /^(educ|educs|educatifs?|technique|techniques|tech|drill|drills|godille|sculling)$/], ['jambes', /^(jambes?|battements?|jbes|kick)$/], ['endurance', /^(endurance|aerobie|aero|sv1|s1|ef|z2|a1|a2)$/]
];
const MATERIEL = [['pull-buoy', /^(pull|pullbuoy|pb)$/], ['plaquettes', /^(plaquettes?|plaq|plaqs|paddles?)$/], ['élastique', /^(elastique|elast)$/], ['palmes', /^(palmes?)$/], ['tuba', /^tuba$/], ['4 nages', /^(quatrenages|4n)$/], ['dos', /^dos$/], ['brasse', /^brasse$/], ['papillon', /^(papillon|pap)$/]];

/* ───────── Mise à plat ───────── */
const UN = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };
const NB = '(?:' + Object.keys(UN).join('|') + '|cents?|mille)', SUITE = new RegExp('\\b' + NB + '\\b(?:[ -](?:et[ -])?' + NB + '\\b)*', 'g');
const nombre = s => { let tot = 0, c = 0; for (const m of s.split(/[ -]+/)) { if (/^cent/.test(m)) c = (c || 1) * 100; else if (m === 'mille') { tot += (c || 1) * 1000; c = 0; } else if (/^vingt/.test(m) && c % 100 === 4) c += 76; else if (UN[m]) c += UN[m]; } return tot + c; };
function plat(t) {
  const proches = (a, l) => l.every(x => x < 60 && Math.abs(x - a) <= 10);
  return String(t || '').replace(/\r/g, '').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[×✕✖*]/g, 'x').replace(/[’‘′´`]/g, '\'').replace(/[“”″]|''/g, '"').replace(/[‐‑–—−]/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\b(?:4|quatre) ?nages?\b|\b4 ?n\b/g, 'quatrenages').replace(/pull[ -]?buoy/g, 'pullbuoy').replace(/retour au calme/g, 'rac').replace(/\ba fond\b|\ball?[ -]?in\b/g, 'fond').replace(/\ball(?:ure)?s? ?(?:du |de |d')?(50|100|200|400|800|1500)\b(?! ?(?:x|'|:|"))/g, (_, m) => m < 400 ? 'fond' : m > 400 ? 'a1500' : 'a400')
    .replace(SUITE, (s, i, tout) => /^une?$/.test(s) && !/^ (?:fois|x|min(?:ute)?)\b/.test(tout.slice(i + s.length)) ? s : String(nombre(s)))
    .replace(/(\d) ?km\b/g, '$1km').replace(/(\d+)[.,](\d{1,2})km\b/g, (_, a, b) => String(+a * 1000 + +(b + '000').slice(0, 3)) + ' m').replace(/(\d+)km\b/g, (_, a) => a * 1000 + ' m')
    .replace(/(\d{1,2})'(\d\d)((?: ?\/ ?\d\d(?![\d'":]))+)(?!\s*(?:m\b|x|[a-z]))/g, (tout, m, s, suite) => { const l = suite.match(/\d\d/g); return proches(s, l) ? m + '\'' + s + l.map(x => '/' + m + '\'' + x).join('') : tout; }) // « 1'22/21/20 »
    .replace(/(^|[\s(])(\d\d) ?([/-]) ?(\d\d) ?(?=")/g, (tout, a, x, c, y) => proches(x, [y]) ? a + x + '"' + c + y : tout) // « 36-38" »
    .replace(/(\d+)\s*fois\s*(?:le |un |une |du |des |de )?(?=\d|\()/g, '$1x').replace(/(^|[^\d'x:])([1-3]) (\d00)(?= ?m\b|\s*(?:$|[\n,;+]| [a-z]))/g, '$1$2$3');
}

/* ───────── Durées ───────── */
const T = '(?:(\\d{1,2}) ?(?:\'|:|min(?:utes?)?\\b|mn\\b|m(?=\\d\\d)) ?(\\d{1,2}(?!\\d))? ?(?:"|s(?:ec(?:ondes?)?)?\\b)?|(\\d{1,3}) ?(?:"|s(?:ec(?:ondes?)?)?\\b))', NU = '(\\d{1,3}(?:[.,]\\d\\d)?)(?![\\d\'":x]| ?m\\b)';
const sec = (m, i) => m[i] ? +m[i] * 60 + (+m[i + 1] || 0) : m[i + 2] ? +m[i + 2] : null;
const PLUS = '(' + T + '(?: ?(?:[/-]|a|et) ?' + T + ')*)', vus = t => [...t.matchAll(new RegExp(T, 'g'))].map(m => sec(m, 1)).filter(x => x > 0);
const secNu = v => { const d = /^(\d+)[.,](\d\d)$/.exec(v); if (d) return +d[1] * 60 + +d[2]; return +v <= 5 ? +v * 60 : +v; }; // « r20 » : 20 s, « r1 » : 1 min, « D1.45 » : 1 min 45

/* ───────── Jetons ───────── */
const ordre = [
  ['repos', new RegExp('(?:r|repos|pause|rec|recup(?:eration)?) ?[:=]? ?(?:de )?' + T, 'y'), m => sec(m, 1)],
  ['repos', new RegExp('(?:r|repos|pause) ?[:=]? ?(?:de )?' + NU, 'y'), m => { const s = secNu(m[1]); return s <= 300 ? s : null; }],
  ['repos', new RegExp(T + ' ?(?:de )?(?:r|repos|recup(?:eration)?|pause)\\b', 'y'), m => sec(m, 1)],
  ['depart', new RegExp('(?:d|dep|departs?|toutes les|tous les|cycle) ?[:=]? ?(?:a |en |de |toutes les |tous les )?' + T, 'y'), m => sec(m, 1)],
  ['depart', new RegExp('(?:d|dep|departs?|cycle) ?[:=]? ?(?:a |en |de |toutes les |tous les )?' + NU, 'y'), m => secNu(m[1])],
  ['allure', new RegExp(T + ' ?(?:/|aux?|par|les) ?100 ?m?\\b', 'y'), m => sec(m, 1)],
  ['pour', new RegExp(PLUS + ' (?:sur|pour) (?:les|mes|chaque) (\\d{2,4})(?: ?m\\b)?', 'y'), m => ({ m: +m[m.length - 1], t: vus(m[1]) })],
  ['pour', new RegExp('(\\d{2,4})(?: ?m\\b)? ?[-=]> ?' + PLUS, 'y'), m => ({ m: +m[1], t: vus(m[2]), seul: true })],
  ['temps', new RegExp(T, 'y'), m => sec(m, 1)],
  ['ouvre', /(\d{1,2}) ?x ?\(/y, m => +m[1]], ['par', /\(/y, () => 1], ['ferme', /\)/y, () => 1],
  ['paire', /(\d{1,2}) ?x ?(\d{2,3})(?: ?m\b)? ?\/ ?(?:(?:r|recup|souple) ?)?(\d{2,3})(?: ?m\b)?(?![\d'":]| ?x)/y, m => m[2] % 25 || m[3] % 25 || (+m[2] + +m[3]) % 50 ? null : { n: +m[1], a: +m[2], b: +m[3] }],
  ['serie', /(?:(\d{1,2}) ?x ?)?(?:(\d{1,2}) ?x ?)?(\d{2,4})(?: ?m(?:etres?)?\b)?(?![\d'":%]| ?(?:x|s\b|sec|min|mn|kcal|kg|bpm|w\b))/y, m => ({ a: m[2] ? +m[1] : null, n: +(m[2] || m[1] || 1), m: +m[3] })],
  ['fin', /\n/y, () => '\n'], ['coupe', /[,;+/]|\.(?=\s|$)|\b(?:puis|ensuite|apres|et)\b/y, () => ','], ['mot', /[a-z][a-z0-9]*/y, m => m[0]], ['nombre', /\d+(?:[.,]\d+)?%?/y, m => m[0]]
];
function jetons(t) {
  const J = []; let i = 0;
  while (i < t.length) {
    let pris = null; const lettre = i > 0 && /[a-z0-9]/.test(t[i - 1]);
    for (const [k, re, f] of ordre) {
      if (lettre && /^[a-z]/.test(t[i]) && k !== 'mot') continue;
      re.lastIndex = i; const m = re.exec(t); if (!m || !m[0]) continue; const v = f(m); if (v == null) continue; pris = { k, v, t: m[0] }; break;
    }
    if (pris) { J.push(pris); i += pris.t.length; } else i++;
  }
  return J;
}
/* Une distance de bassin : de 15 à 5 000 m. « 33 » et « 66 » existent, « 17 » non. */
const distance = m => m === 15 || m === 33 || m === 66 || (m >= 25 && m <= 5000 && m % 25 === 0);

/* ───────── Séance écrite pour Intervals ─────────
   « Pull Z2 2x », puis « - 300mtr Z2 Pace » et « - 45s intensity=rest » : le plan de natation, tel que Coros le transmet. */
const ZONE_ICU = [null, 'souple', 'endurance', 'tempo', 'seuil', 'vite', 'sprint', 'sprint'];
function lireIcu(t) {
  if (!/^\s*-[^\n]*\d ?(?:mtr|km)\b/im.test(t)) return null; const L = []; let b = null, der = null;
  for (const brut of String(t).replace(/\r/g, '').split('\n')) {
    const l = brut.trim(); if (!l) { b = der = null; continue; }
    if (!l.startsWith('-')) { const r = /(?:^|\s)(\d{1,2}) ?x$/i.exec(l), mots = plat(l).match(/[a-z][a-z0-9]*/g) || []; b = { n: r ? +r[1] : 1, sous: [], mots }; der = null; L.push(b); continue; }
    if (!b) L.push(b = { n: 1, sous: [], mots: [] });
    const d = /(\d+(?:[.,]\d+)?) ?(mtr|km)\b/i.exec(l), r = /(?:(\d+) ?m(?:in)?\b ?)?(?:(\d+) ?s\b)?/i.exec(l.replace(/^-\s*/, '')), dur = r ? (+r[1] || 0) * 60 + (+r[2] || 0) : 0;
    if (!d) { if (der && dur) der.repos += dur; continue; }
    const m = Math.round(parseFloat(d[1].replace(',', '.')) * (/km/i.test(d[2]) ? 1000 : 1)); if (!distance(m)) continue;
    const z = /\bZ([1-7])\b/i.exec(l), pc = /(\d{2,3})(?:-(\d{2,3}))? ?% ?pace/i.exec(l), abs = /(\d):(\d\d) ?\/ ?100m/i.exec(l), rep = /(\d+) ?s rest\b/i.exec(l), v = pc ? (+pc[1] + +(pc[2] || pc[1])) / 200 : 0, mots = b.mots.concat(plat(l).match(/[a-z][a-z0-9]*/g) || []);
    const s = { n: 1, m, repos: rep ? +rep[1] : 0 }, tech = mots.some(x => MOTS[5][1].test(x)), jam = mots.some(x => MOTS[6][1].test(x)), mat = MATERIEL.filter(([, re]) => mots.some(x => re.test(x))).map(([n]) => n);
    const zone = z ? ZONE_ICU[+z[1]] : v ? (v > 1.1 ? 'sprint' : v > 1.03 ? 'vite' : v > 0.98 ? 'seuil' : v > 0.93 ? 'tempo' : v > 0.84 ? 'endurance' : 'souple') : null; if (jam) s.zone = 'jambes'; else if (tech && (!zone || zone === 'souple')) s.zone = 'technique'; else if (zone) s.zone = zone;
    if (mat.length) s.mat = mat; if (abs) s.temps = Math.round((+abs[1] * 60 + +abs[2]) * m / 100); b.sous.push(s); der = s;
  }
  const series = L.filter(x => x.sous.length).flatMap(x => x.n === 1 ? x.sous : x.sous.length === 1 ? [{ ...x.sous[0], n: x.n }] : [{ n: x.n, sous: x.sous }]), m = metres(series);
  return series.length && m <= 20000 ? { series, m } : null;
}

/* ───────── Lecture ───────── */
/* « 6 x 200 : 1 SV2 2'50 / 1 récup / 1 à fond » : ce que chaque répétition a de particulier. Seulement si le compte tombe juste ; « dont 2 vite » laisse les autres telles quelles. */
const DIT = ['mot', 'temps', 'allure', 'depart', 'repos'], zoneDe = l => MOTS.find(([, re]) => l.some(m => re.test(m)));
function repartir(J, i) {
  const { n, m } = J[i].v, tous = [], parts = [], suite = l => { while (J[k] && DIT.includes(J[k].k)) l.push(J[k++]); return l; }; let k = i + 1; suite(tous);
  const dont = tous.findIndex(j => j.v === 'dont'), par = J[k] && J[k].k === 'par'; if (dont >= 0) tous.splice(dont, 1); if (par || J[k] && J[k].t === ',') k++;
  while (J[k] && J[k].k === 'nombre' && /^[1-9]\d?$/.test(J[k].v)) {
    const p = { n: +J[k++].v, j: suite([]).flatMap((j, x) => j.v === 'r' ? { k: 'mot', v: 'recup' } : !x && j.k === 'repos' && /^r/.test(j.t) ? [{ k: 'mot', v: 'recup' }, j.v / m >= 0.6 ? { k: 'temps', v: j.v } : j] : j) }; // « 1 récup 3'10 » : le temps de la récup nagée
    if (!p.j.some(j => j.k === 'temps' || j.k === 'allure' || j.k === 'mot' && zoneDe([j.v]))) return null; parts.push(p); if (J[k] && J[k].k === 'coupe' && J[k + 1] && J[k + 1].k === 'nombre') k++;
  }
  if (par && !(J[k] && J[k++].k === 'ferme')) return null; let s = parts.reduce((a, p) => a + p.n, 0); if (dont >= 0 && s && s < n) { parts.unshift({ n: n - s, j: [] }); s = n; }
  return parts.length > 1 && n % s === 0 ? { tous, parts, fois: n / s, fin: k } : null;
}
/* Rend { series, m } ou null. Une série : { n, m, zone, mat, depart, repos, temps, de, a } ; un bloc : { n, sous: [], repos, depart }. */
function lire(texte) {
  const icu = lireIcu(texte || ''); if (icu) return icu;
  const J = jetons(plat(texte)), racineL = [], pile = [{ sous: racineL }]; let cour = null, attente = [], libre = true, ligne = false, dans = 0, titre = null, garni = false;
  const ici = () => pile[pile.length - 1].sous, poser = (x, j) => {
    if (x.tete && j.k !== 'repos' && j.k !== 'depart') x = x.tete;
    if (j.k === 'repos') x.repos = j.v; else if (j.k === 'depart') x.depart = j.v; else if (j.k === 'allure') { if (x.m) x.temps = Math.round(j.v * x.m / 100); } else if (j.k === 'temps') (x.vus ||= []).push(j.v); else if (j.k === 'mot') (x.mots ||= []).push(j.v);
  };
  const vider = net => { if (cour) for (const j of attente) if (!net || j.k === 'repos' || j.k === 'depart') poser(cour, j); attente = []; };
  const serie = x => { if (!distance(x.m)) return; const total = attente.some(j => j.k === 'mot' && /^(total|soit|distance|volume|bassin|piscine)$/.test(j.v)); if (total) { attente = []; return; }
    const s = { n: Math.max(1, x.n), m: x.m }; for (const j of attente) poser(s, j); attente = []; if (x.a) { const g = { n: x.a, sous: [s] }; ici().push(g); } else ici().push(s); if (titre && s.n > 1) { s.titre = titre; garni = true; } cour = s; libre = false; ligne = true; };
  for (let i = 0; i < J.length; i++) { const j = J[i], debut = !i || J[i - 1].k === 'fin', fini = !J[i + 1] || J[i + 1].k === 'fin';
    if (dans) { if (j.k === 'par' || j.k === 'ouvre') dans++; else if (j.k === 'ferme') dans--; else if (cour && ['repos', 'depart'].includes(j.k)) poser(cour, j); else if (cour && j.k === 'mot') (cour.dedans ||= []).push(j.v); continue; } // une parenthèse qui décrit : ses distances sont déjà comptées
    if (j.k === 'serie') { if (!libre && !attente.length) vider(); const r = j.v.n > 1 && !j.v.a && distance(j.v.m) ? repartir(J, i) : null;
      if (r) { const l = r.parts.map(p => { const s = { n: p.n, m: j.v.m }; for (const x of attente.concat(r.tous, p.j)) poser(s, x); return s; }); if (r.fois > 1) ici().push({ n: r.fois, sous: l }); else ici().push(...l); attente = []; cour = l[l.length - 1]; libre = false; ligne = true; i = r.fin - 1; } else serie(j.v); }
    else if (j.k === 'paire') { vider(!ligne); const s = { n: 1, m: j.v.a }, g = { n: j.v.n, sous: [s, { n: 1, m: j.v.b, mots: ['souple'] }], tete: s }; ici().push(g); cour = g; libre = false; ligne = true; } // « 3x75/25 » : la fin de chaque longueur, souple
    else if (j.k === 'pour') { vider(!ligne); const l = feuilles(racineL).filter(x => x.m === j.v.m && !x.vus && !x.temps && !(j.v.seul && x.n < 2)); if (l.length) for (const x of l) x.vus = [...j.v.t]; else if (j.v.seul) { serie({ n: 1, m: j.v.m }); if (cour) for (const v of j.v.t) poser(cour, { k: 'temps', v }); } ligne = true; } // « 1'22/1'25 sur les 100 »
    else if (j.k === 'mot' && debut && fini && ['sprint', 'vite', 'seuil', 'tempo', 'endurance'].includes((zoneDe([j.v]) || [])[0])) { titre = zoneDe([j.v])[0]; garni = false; } // « Seuil », seul sur sa ligne : l'intensité des séries qui suivent
    else if (j.k === 'ouvre') { vider(); const g = { n: j.v, sous: [] }; pile[pile.length - 1].sous.push(g); pile.push(g); cour = null; libre = true; }
    else if (j.k === 'par') { if (cour && !libre) dans = 1; else { const g = { n: 1, sous: [] }; pile[pile.length - 1].sous.push(g); pile.push(g); cour = null; } }
    else if (j.k === 'ferme') { vider(); if (pile.length > 1) { cour = pile.pop(); libre = false; } }
    else if (j.k === 'fin') { if (debut && garni) titre = null; vider(!ligne); libre = true; ligne = false; } // une ligne sans distance est un commentaire
    else if (j.k === 'coupe') { vider(!ligne); libre = true; }
    else if (['repos', 'depart', 'temps', 'allure', 'mot'].includes(j.k)) { if (libre || !cour) attente.push(j); else poser(cour, j); }
  }
  vider(!ligne);
  const finir = l => l.filter(x => !x.sous || x.sous.length).map(x => {
    if (x.sous) { const g = { n: x.n, sous: finir(x.sous) }; if (x.repos != null) g.repos = x.repos; if (x.depart != null) g.depart = x.depart; return g; }
    const y = { n: x.n, m: x.m }, mots = x.mots || [], z = zoneDe(mots) || zoneDe(x.dedans || []) || (x.titre ? [x.titre] : null), mat = MATERIEL.filter(([, re]) => mots.some(m => re.test(m))).map(([n]) => n);
    if (z) y.zone = z[0]; if (mat.length) y.mat = mat; if (x.repos != null) y.repos = x.repos; if (x.depart != null) y.depart = x.depart;
    const ok = (x.temps ? [x.temps] : x.vus || []).filter(t => t / x.m >= 0.45 && t / x.m <= 2.4); // de 45 s à 4 min aux 100 m : au-delà, ce n'est pas un temps de nage
    if (ok.length) { y.temps = Math.round(ok.reduce((a, b) => a + b, 0) / ok.length); const a = Math.min(...ok), b = Math.max(...ok); if (b > a) { y.de = a; y.a = b; } }
    if (y.depart != null && y.temps && y.depart < y.temps) delete y.depart;
    return y;
  });
  const series = finir(racineL), m = metres(series); return series.length && m >= 50 && m <= 20000 ? { series, m } : null;
}
const metres = l => l.reduce((s, x) => s + x.n * (x.sous ? metres(x.sous) : x.m), 0);
const simple = l => l.length === 1 && !l[0].sous && l[0].n === 1; // « 2 500 m » : une distance, pas des séries
const feuilles = l => l.flatMap(x => x.sous ? feuilles(x.sous) : [x]);

/* ───────── Allure au seuil ───────── */
/* À l'allure au seuil, environ 88 % de la VO2max de nage (81 % juste en dessous, 97 % juste au-dessus : Espada 2015),
   elle-même à 78 % de celle du vélo chez les triathlètes (Roels 2005) : 68 % en tout. */
const P_SEUIL = 0.68;
/* Sans allure connue : la vitesse où 1 kJ par mètre à 75 kg (14 pentathlètes à 1,24 m/s, Demarie 2022) demande cette intensité. En secondes aux 100 m. */
const seuilEstime = q => Math.round(borne(100 / (P_SEUIL * q.vo2L * 20.9 / 60 * 1000 / (1000 * q.poids / 75)), 55, 180));
const borne = (x, a, b) => Math.min(b, Math.max(a, x));
/* L'allure tenue sur les séries au seuil : la plus récente qui compte au moins 400 m. l : [{date, texte}], du plus récent au plus ancien. */
function seuilLu(l) {
  for (const a of l) { const r = lire(a.texte); if (!r) continue; const s = feuilles(r.series).filter(x => x.zone === 'seuil' && x.temps && !x.mat), m = s.reduce((t, x) => t + x.n * x.m, 0); if (m >= 400) return { s: Math.round(s.reduce((t, x) => t + x.n * x.temps, 0) / m * 100), date: a.date }; }
  return null;
}

/* ───────── Déroulé : nage et repos, dans l'ordre, calés sur la durée réelle ───────── */
const REPOS = m => m <= 50 ? 15 : m <= 150 ? 20 : 30;
/* o : { seuil (s aux 100 m), min, m } ; min et m viennent de la séance, null si inconnus. */
function derouler(series, o) {
  const v = 100 / o.seuil, P = [], ajoute = (k, x) => P.push({ k, ...x });
  const nager = (s, i) => { const z = ZONES[s.zone] || null, t0 = s.temps || (s.depart && !z ? s.depart * 0.86 : s.m / (v * (z ? z.v : 0.88))), t = s.depart && t0 > s.depart - 3 ? s.depart * 0.95 : t0, r = (s.m / t) / v; ajoute('nage', { m: s.m, s: t, fixe: !!s.temps, serie: i, zone: s.zone || (r > 1.1 ? 'sprint' : r > 1.03 ? 'vite' : r > 0.98 ? 'seuil' : r > 0.93 ? 'tempo' : r > 0.84 ? 'endurance' : 'souple'), mat: s.mat, p: z && z.p ? z.p : borne(P_SEUIL * r * r, 0.32, 1) }); return t; };
  let i = 0; const finir = () => { const d = P[P.length - 1]; if (d && d.k === 'repos') d.fin = true; }, parcourir = (l, haut) => { for (const x of l) { for (let k = 0; k < x.n; k++) {
    if (x.sous) { const d0 = P.reduce((a, y) => a + y.s, 0); parcourir(x.sous); const d = P.reduce((a, y) => a + y.s, 0) - d0, r = x.repos != null ? x.repos : x.depart ? Math.max(0, x.depart - d) : null, der = P[P.length - 1]; if (r == null && der && der.k === 'repos' && der.fixe) continue; if (der && der.k === 'repos') P.pop(); ajoute('repos', { s: r != null ? r : 45, fixe: r != null }); continue; }
    if (!k) i++; const t = nager(x, i), r = x.repos != null ? x.repos : x.depart ? Math.max(5, x.depart - t) : null; ajoute('repos', { s: k === x.n - 1 && r == null ? 30 : r != null ? r : REPOS(x.m), fixe: r != null });
  } if (haut) finir(); } }; parcourir(series, true);
  if (P.length && P[P.length - 1].k === 'repos') P.pop();
  const dit = metres(series), manque = o.m ? o.m - dit : 0; // ce que la phrase ne raconte pas : l'échauffement, souvent
  if (manque >= 100) { P.unshift({ k: 'repos', s: 45, fin: true }); P.unshift({ k: 'nage', m: Math.round(manque / 25) * 25, s: manque / (v * 0.8), zone: 'souple', serie: 0, p: 0.4, vague: true }); }
  if (o.min) {
    const but = o.min * 60, S = f => P.reduce((a, x) => a + (f(x) ? x.s : 0), 0), tout = S(() => true), souple = x => x.k === 'repos' && !x.fixe || x.k === 'nage' && !x.fixe;
    if (tout > but) { const s = S(souple), k = s ? Math.max(0.6, (but - (tout - s)) / s) : 1; for (const x of P) if (souple(x)) x.s *= k; const t2 = S(() => true); if (t2 > but) for (const x of P) x.s *= but / t2; }
    else if (but - tout >= 5) { const r = P.filter(x => x.k === 'repos' && x.fin), g = P.find(x => x.vague); let reste = but - tout; // le temps en plus : entre deux séries, consignes, matériel, bavardages
      if (g) { const e = Math.min(reste, g.s * 0.35); g.s += e; reste -= e; } // la partie non décrite a eu ses propres pauses
      if (r.length) for (const x of r) x.s += reste / r.length; else P.push({ k: 'repos', s: reste }); }
  }
  return { pas: P, s: P.reduce((a, x) => a + x.s, 0), m: P.reduce((a, x) => a + (x.m || 0), 0), oublie: manque >= 100 ? Math.round(manque / 25) * 25 : 0 };
}
/* Pour le moteur : un bloc de nage et un bloc de repos par série. */
function blocs(d) {
  const B = []; for (const x of d.pas) { const p = x.k === 'nage' ? x.p : 0.2, u = B.slice(-2).find(b => Math.abs(b.p - p) < 0.005); if (u) u.min += x.s / 60; else B.push({ min: x.s / 60, p }); } return B;
}

/* ───────── Dire ───────── */
const mmss = s => { s = Math.round(s); return s < 60 ? s + ' s' : Math.floor(s / 60) + '\'' + String(s % 60).padStart(2, '0'); };
const unite = x => (x.n > 1 ? x.n + ' × ' : '') + (x.sous ? '(' + x.sous.map(dire1).join(' + ') + ')' : x.m + ' m' + [x.zone ? ZONES[x.zone].nom : '', ...(x.mat || [])].filter(Boolean).map(t => ' ' + t).join(','));
const dire1 = x => unite(x) + (x.depart ? ', départ ' + mmss(x.depart) : x.repos ? ', repos ' + mmss(x.repos) : '') + (x.temps ? ', en ' + (x.de ? mmss(x.de) + ' à ' + mmss(x.a) : mmss(x.temps)) : '');
const dire = series => series.map(dire1);

/* ───────── Texte pour le calendrier d'Intervals ───────── */
/* Une étape par ligne, « mtr » pour les mètres, une ligne vide autour des répétitions. Les blocs emboîtés sont dépliés. */
function texteIntervals(series, bassin) {
  const L = ['pool length: ' + (bassin || 25) + 'm', ''], but = x => x.temps ? mmss(x.temps / x.m * 100).replace('\'', ':').replace(/^(\d+) s$/, '0:$1') + '/100m Pace' : 'Z' + (x.zone ? ZONES[x.zone].icu : 2) + ' Pace';
  const nom = x => [x.zone ? ZONES[x.zone].nom : '', ...(x.mat || [])].filter(Boolean).join(' ').replace(/^./, c => c.toUpperCase());
  const poser = l => { for (const x of l) { if (x.sous) { for (let k = 0; k < x.n; k++) { poser(x.sous); if (x.repos) L.push('- ' + x.repos + 's intensity=rest', ''); } continue; }
    const r = x.repos != null ? x.repos : x.depart && x.temps ? Math.max(5, x.depart - x.temps) : 0; if (x.n > 1) L.push('', x.n + 'x'); L.push('- ' + (nom(x) ? nom(x) + ' ' : '') + x.m + 'mtr ' + but(x)); if (r) L.push('- ' + r + 's intensity=rest'); L.push(''); } };
  poser(series); return L.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/* ───────── Fichier FIT ─────────
   Une activité « natation en bassin » : une longueur (length) par aller, un tour (lap) par répétition et par repos. */
const CRC = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
const crcFit = o => { let c = 0; for (const b of o) { let t = CRC[c & 15]; c = (c >> 4) & 0x0FFF; c = c ^ t ^ CRC[b & 15]; t = CRC[c & 15]; c = (c >> 4) & 0x0FFF; c = c ^ t ^ CRC[(b >> 4) & 15]; } return c; };
const TYPES = { e: [0x00, 1], u8: [0x02, 1], u16: [0x84, 2], u32: [0x86, 4], u32z: [0x8C, 4] };
const EPOQUE = 631065600; // le temps FIT commence le 31 décembre 1989
/* o : { debut (Date), pas, bassin, kcal } */
function fit(o) {
  const out = [], u = (v, n) => { for (let i = 0; i < n; i++) out.push(Math.floor(v / 2 ** (8 * i)) & 255); }, defs = {}; let nb = 0;
  const msg = (glob, champs) => { // champs : [numéro, type, valeur]
    const cle = glob + ':' + champs.map(c => c[0] + c[1]).join(); if (defs[cle] == null) { defs[cle] = nb++ % 16; out.push(0x40 | defs[cle], 0, 0); u(glob, 2); out.push(champs.length); for (const [n, t] of champs) out.push(n, TYPES[t][1], TYPES[t][0]); }
    out.push(defs[cle]); for (const [, t, v] of champs) u(Math.max(0, Math.round(v)), TYPES[t][1]);
  };
  const t0 = Math.round(o.debut.getTime() / 1000) - EPOQUE, tous = o.pas.filter(x => x.k === 'nage').every(x => x.m % o.bassin === 0), L = tous ? o.bassin : 25; // des 25 dans un bassin de 50 : on compte en 25
  /* Temps en secondes entières, sans dérive d'une répétition à l'autre. */
  let acc = 0, t = t0; const P = o.pas.map(x => { const a = Math.round(acc); acc += x.s; return { ...x, d: Math.round(acc) - a }; }).filter(x => x.d >= 1), fin = t0 + Math.round(acc);
  const longs = [], tours = []; let dist = 0;
  for (const x of P) {
    const n = x.k === 'nage' ? Math.max(1, Math.round(x.m / L)) : 1, d0 = t, i0 = longs.length;
    for (let k = 0; k < n; k++) { const a = d0 + Math.round(x.d * k / n), b = d0 + Math.round(x.d * (k + 1) / n), nage = x.k === 'nage'; if (nage) dist += L; longs.push({ a, b, nage, tech: x.zone === 'technique', dist }); }
    t = d0 + x.d; tours.push({ a: d0, b: t, i0, n, nage: x.k === 'nage', m: x.k === 'nage' ? n * L : 0, zone: x.zone });
  }
  const actifs = longs.filter(l => l.nage).length, nageS = tours.filter(l => l.nage).reduce((s, l) => s + l.b - l.a, 0) || 1;
  msg(0, [[0, 'e', 4], [1, 'u16', 255], [2, 'u16', 1], [3, 'u32z', 1 + t0 % 1000000], [4, 'u32', t0]]);
  msg(21, [[253, 'u32', t0], [0, 'e', 0], [1, 'e', 0]]);
  msg(20, [[253, 'u32', t0], [5, 'u32', 0], [6, 'u16', 0]]);
  let j = 0; longs.forEach((l, i) => {
    const s = l.b - l.a, v = l.nage && s ? L / s * 1000 : 0;
    msg(101, l.nage ? [[254, 'u16', i], [253, 'u32', l.b], [0, 'e', 28], [1, 'e', 1], [2, 'u32', l.a], [3, 'u32', s * 1000], [4, 'u32', s * 1000], [6, 'u16', v], [7, 'e', l.tech ? 4 : 0], [12, 'e', 1]] : [[254, 'u16', i], [253, 'u32', l.b], [0, 'e', 28], [1, 'e', 1], [2, 'u32', l.a], [3, 'u32', s * 1000], [4, 'u32', s * 1000], [12, 'e', 0]]);
    msg(20, [[253, 'u32', l.b], [5, 'u32', l.dist * 100], [6, 'u16', v]]);
    const r = tours[j]; if (i === r.i0 + r.n - 1) { const d = r.b - r.a; msg(19, [[254, 'u16', j], [253, 'u32', r.b], [0, 'e', 9], [1, 'e', 1], [2, 'u32', r.a], [7, 'u32', d * 1000], [8, 'u32', d * 1000], [9, 'u32', r.m * 100], [13, 'u16', r.nage && d ? r.m / d * 1000 : 0], [23, 'e', r.nage ? 0 : 1], [24, 'e', 0], [25, 'e', 5], [39, 'e', 17], [32, 'u16', r.n], [35, 'u16', r.i0], [40, 'u16', r.nage ? r.n : 0]]); j++; }
  });
  const d = fin - t0;
  msg(21, [[253, 'u32', fin], [0, 'e', 0], [1, 'e', 4]]);
  msg(18, [[254, 'u16', 0], [253, 'u32', fin], [0, 'e', 8], [1, 'e', 1], [2, 'u32', t0], [5, 'e', 5], [6, 'e', 17], [7, 'u32', d * 1000], [8, 'u32', d * 1000], [9, 'u32', dist * 100], [11, 'u16', o.kcal || 0], [14, 'u16', dist / nageS * 1000], [25, 'u16', 0], [26, 'u16', tours.length], [28, 'e', 0], [33, 'u16', longs.length], [44, 'u16', L * 100], [46, 'e', 0], [47, 'u16', actifs]]);
  msg(34, [[253, 'u32', fin], [0, 'u32', d * 1000], [1, 'u16', 1], [2, 'e', 0], [3, 'e', 26], [4, 'e', 1], [5, 'u32', fin - o.debut.getTimezoneOffset() * 60]]);
  const tete = [14, 0x20, 0x54, 0x08, ...[0, 1, 2, 3].map(i => (out.length >> (8 * i)) & 255), 0x2E, 0x46, 0x49, 0x54], c = crcFit(tete), tout = [...tete, c & 255, c >> 8, ...out], cc = crcFit(tout);
  return new Uint8Array([...tout, cc & 255, cc >> 8]);
}

/* ───────── Archive ZIP, sans compression ───────── */
const TABLE = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = o => { let c = 0xFFFFFFFF; for (const b of o) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(nom, data, quand) {
  const n = [...nom].map(c => c.charCodeAt(0) & 127), h = (quand.getHours() << 11) | (quand.getMinutes() << 5) | (quand.getSeconds() >> 1), j = ((quand.getFullYear() - 1980) << 9) | ((quand.getMonth() + 1) << 5) | quand.getDate(), le = (v, k) => Array.from({ length: k }, (_, i) => Math.floor(v / 2 ** (8 * i)) & 255), c = crc32(data);
  const commun = [...le(20, 2), 0, 0, 0, 0, ...le(h, 2), ...le(j, 2), ...le(c, 4), ...le(data.length, 4), ...le(data.length, 4), ...le(n.length, 2), 0, 0], a = [0x50, 0x4B, 3, 4, ...commun, ...n], b = [0x50, 0x4B, 1, 2, ...le(20, 2), ...commun, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...n];
  return new Uint8Array([...a, ...data, ...b, 0x50, 0x4B, 5, 6, 0, 0, 0, 0, 1, 0, 1, 0, ...le(b.length, 4), ...le(a.length + data.length, 4), 0, 0]);
}

/* ───────── Une natation racontée de zéro ───────── */
const bas = t => t.normalize('NFC').toLowerCase().split('').map(c => { const x = c.normalize('NFD')[0]; return x || c; }).join('');
const NAGER = /\b(?:nage[er]?|natation|piscine|seance de nat|nat(?= )|crawl|brasse coulee|papillon|pull[ -]?buoy|plaquettes|palmes)\b/, AILLEURS = /\b(?:petits?[ -]?dej(?:euner)?|dejeuner?|gouter|diner|collation|mang(?:e|er|ee|ees)|repas|velo|roule|couru|footing|tapis|muscu(?:lation)?|bu|boire|litres?|ml|cl|gels?|bidons?|pese[er]?|poids|kilos?|kg|sensations?|\d+ ?g(?:rammes?)?(?= d))\b/;
const H_ = '(\\d{1,2}) ?(?:h|heures?)(?: ?([0-5]\\d)(?!\\d| ?m\\b))?', DEA = new RegExp('\\b(?:de |entre )?' + H_ + ' ?(?:a|et|-|jusqu\'a) ?' + H_), PENDANT = /\b(?:pendant|durant|en|dure|duree(?: de)?|ca a dure|environ|fait|nage) (?:environ )?(?:(\d) ?(?:h|heures?)(?: ?(?:et )?(\d{1,2}|quart|demie?))?(?: ?min(?:utes?)?)?|(une) heure(?: (?:et )?(quart|demie?|\d{1,2}))?|(\d{2,3}) ?(?:min(?:utes?)?|mn)|(trois quarts d'heure))\b/, DE_NAGE = /\b(?:(\d) ?(?:h|heures?)(?: ?(\d{1,2}))?|(une) heure(?: (quart|demie?))?|(\d{2,3}) ?(?:min(?:utes?)?|mn))(?= (?:de |a )?(?:nage|natation|nat|piscine|bassin|nager)\b)/, A_LHEURE = new RegExp('\\b(?:a|vers|des|sur les|a partir de|debut(?: a)?|commence a) ' + H_);
const quart = x => !x ? 0 : /^q/.test(x) ? 15 : /^d/.test(x) ? 30 : +x, duree = m => !m ? null : m[6] ? 45 : m[5] ? +m[5] : (m[1] ? +m[1] : 1) * 60 + quart(m[2] || m[4]);
/* « J'ai nagé à 15 h 45 pendant 45 minutes : 500 crawl, 500 tuba, 5 x 100 pull » : l'heure, la durée, la distance, les séries, et où c'est dans la phrase.
   Rend null s'il n'est pas question de nager, ou s'il n'y a ni distance ni durée. */
function raconter(texte) {
  const t = String(texte).normalize('NFC').replace(/[’`´]/g, '\''), p = bas(t), k = NAGER.exec(p); if (!k || p.length !== t.length) return null;
  const coupe = (de, a) => Math.max(...['\n', '. ', '; '].map(c => { const i = p.slice(de, a).lastIndexOf(c); return i < 0 ? de : de + i + c.length; })); let i = coupe(0, k.index); if (AILLEURS.test(p.slice(i, k.index))) i = Math.max(i, ...[', ', ' puis ', ' et '].map(c => { const x = p.lastIndexOf(c, k.index); return x < i ? i : x + c.length; }));
  let j = p.length; const autre = AILLEURS.exec(p.slice(k.index + k[0].length)); if (autre) { const z = k.index + k[0].length + autre.index, x = p.slice(k.index, z); j = k.index + Math.max(0, ...[', ', '. ', '\n', '; ', ' puis ', ' et '].map(c => x.lastIndexOf(c))); if (j <= k.index + k[0].length) j = z; }
  let q = p.slice(i, j), brut = t.slice(i, j), debut = null, min = null; const oter = m => { const a = m.index, b = a + m[0].length; q = q.slice(0, a) + ' '.repeat(b - a) + q.slice(b); brut = brut.slice(0, a) + ' '.repeat(b - a) + brut.slice(b); }, h = (a, b) => +a < 24 ? +a * 60 + (+b || 0) : null;
  let m = DEA.exec(q); if (m && h(m[3], m[4]) > h(m[1], m[2])) { debut = h(m[1], m[2]); min = h(m[3], m[4]) - debut; oter(m); } if (min == null && (m = PENDANT.exec(q))) { min = duree(m); oter(m); } if (min == null && (m = DE_NAGE.exec(q))) { min = duree([0, m[1], m[2], m[3], m[4], m[5]]); oter(m); } if (debut == null && (m = A_LHEURE.exec(q))) { debut = h(m[1], m[2]); oter(m); } if (debut == null && (m = /\b(?:ce |a |le )?midi\b/.exec(q))) { debut = 735; oter(m); }
  let note = null; if ((m = /\b(?:ressenti|rpe|effort)(?: (?:de|a|:))? ?(10|[1-9])\b(?: ?(?:sur|\/) ?10)?|\b(10|[1-9]) ?(?:sur|\/) ?10\b/.exec(q))) { note = +(m[1] || m[2]); oter(m); }
  const dites = racine.Roles && racine.Roles.sentir ? racine.Roles.sentir(q) : null; if (dites) oter({ index: dites.i, 0: q.slice(dites.i, dites.j) });
  brut = brut.replace(/(\d+) ?km ?(\d{1,3})(?!\d| ?(?:x|fois|m\b|min|h))/gi, '$1,$2 km'); // « 2 km 5 »
  const r = lire(brut.replace(/^[\s,:.]*(?:(?:et|puis|ce matin|cet apr[eè]s-midi|ce soir|aujourd'hui|hier|j'ai|on a|je suis all[ée]e? (?:à la|a la)?|s[ée]ance de|fait|une|de la|ma|la)\s+)*(?:bien |encore )?(?:nag[ée]|nager|natation|piscine|nat)\b[\s,:]*/i, '')); if (!r && !min) return null;
  let liste = r ? r.series : null, metre = r ? r.m : null; if (liste && liste.length > 1 && !liste[0].sous && liste[0].n === 1 && !liste[0].zone && !(liste[0].mat || []).length) { const reste = metres(liste.slice(1)), un = liste[0].m; if (un >= 500 && reste >= 0.35 * un && reste <= 1.1 * un && (reste >= 0.6 * un || /^\D*\d+ ?(?:m|metres?)? ?(?::|dont|avec)/.test(bas(brut.trim())))) { metre = un; liste = liste.slice(1); } } // « 3 000 m : 400 souple, 10 x 100… » : le total, puis le détail
  return { i, j, debut, min: min > 0 && min <= 300 ? min : null, m: metre, series: liste, texte: liste ? dire(liste).join('\n') : '', note, ...(dites ? { sensation: dites.v } : {}) };
}
/* Combien de temps prend cette natation, à l'allure de l'athlète et avec ses repos : à 5 minutes près. */
const tempsProbable = (liste, seuil) => Math.max(10, Math.round(derouler(liste, { seuil }).s / 300) * 5);

racine.Nage = { raconter, tempsProbable, ZONES, simple, P_SEUIL, lire, metres, feuilles, seuilEstime, seuilLu, derouler, blocs, dire, texteIntervals, fit, zip, mmss, plat };
})(typeof globalThis !== 'undefined' ? globalThis : window);
