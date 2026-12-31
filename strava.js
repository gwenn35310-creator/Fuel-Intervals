/* strava.js : lit les réponses du connecteur Strava et les notes écrites dans les séances de musculation.
   Fonctions pures. Strava donne les séries ; les notes disent à quel moment de la séance, sous quel vrai nom et avec quelle charge. */
(function (racine) {
'use strict';
const X = racine.Exos, E = X.EXOS, plat = X.plat, LB = 0.45359237;
const pres = (a, b, t = 0.06) => Math.abs(a - b) <= t, somme = l => l.reduce((a, b) => a + b, 0);
const mediane = l => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

/* ───────── Réponses du connecteur ───────── */
/* Cherche l'objet utile, quelle que soit l'enveloppe : objet, texte JSON, blocs MCP, ou l'un dans l'autre. */
function chercher(p, test, n = 0) {
  if (p == null || n > 9) return null;
  if (typeof p === 'string') {
    const i = p.search(/[[{"]/); if (i < 0) return null;
    for (const t of [p, p.slice(i, Math.max(p.lastIndexOf('}'), p.lastIndexOf(']')) + 1)]) { let x; try { x = JSON.parse(t); } catch { continue; } if (x && typeof x !== 'number') { const r = chercher(x, test, n + 1); if (r) return r; } }
    return null;
  }
  if (typeof p !== 'object') return null;
  if (test(p)) return p;
  for (const v of Array.isArray(p) ? p : Object.values(p)) { const r = chercher(v, test, n + 1); if (r) return r; }
  return null;
}
const SPORTS = { Run: 'course', TrailRun: 'course', VirtualRun: 'course', Ride: 'velo', VirtualRide: 'velo', MountainBikeRide: 'velo', GravelRide: 'velo', EBikeRide: 'velo', EMountainBikeRide: 'velo', Swim: 'natation', WeightTraining: 'muscu', Crossfit: 'muscu', Elliptical: 'elliptique' };
const NOMS = { Run: 'Course', TrailRun: 'Trail', VirtualRun: 'Course sur tapis', Ride: 'Vélo', VirtualRide: 'Home trainer', MountainBikeRide: 'VTT', GravelRide: 'Gravel', Swim: 'Natation', WeightTraining: 'Muscu', Crossfit: 'CrossFit', Elliptical: 'Elliptique', Walk: 'Marche', Hike: 'Randonnée', Rowing: 'Aviron', Yoga: 'Yoga', Workout: 'Renforcement' };
function lireActivites(p) {
  const o = chercher(p, x => Array.isArray(x.activities)); if (!o) throw new Error('réponse sans liste d\'activités');
  const l = o.activities.filter(a => a && a.id && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(a.start_local || '')).map(a => {
    const s = a.summary || {}, m = s.swim_distance, t = a.sport_type || '', nom = String(a.name || '');
    return { id: String(a.id), type: t, sport: t === 'Workout' && /muscu|renfo|force|gainage|circuit/i.test(nom) ? 'muscu' : SPORTS[t] || 'autre', genre: NOMS[t] || 'Séance', nom, texte: String(a.description || ''), date: a.start_local.slice(0, 10), debut: +a.start_local.slice(11, 13) * 60 + +a.start_local.slice(14, 16), sec: +a.start_local.slice(17, 19) || 0,
      min: (s.moving_time || 0) / 60, ecoule: (s.elapsed_time || s.moving_time || 0) / 60, km: m ? m / 1000 : s.distance || null, kcal: s.total_calories || null, effort: s.relative_effort ?? null };
  });
  return { liste: l, total: o.total_count ?? null, suite: o.has_next_page ? o.next_offset : null };
}
const secondes = v => { let s = 0; for (const m of String(v || '').matchAll(/([\d.]+)\s*(h|m|s)/g)) s += +m[1] * { h: 3600, m: 60, s: 1 }[m[2]]; return s || null; };
const poids = v => { const m = /([\d.,]+)\s*(kg|lbs?)?/i.exec(String(v || '')); if (!m) return null; const x = parseFloat(m[1].replace(',', '.')); return isFinite(x) && x > 0 ? (/lb/i.test(m[2] || '') ? x * LB : x) : null; };
function lireSeries(p) { // toutes les séances de la réponse, qu'elle tienne en un bloc ou en plusieurs
  const l = [], out = {}; let vide = false;
  chercher(p, x => { if (Array.isArray(x.exercise_sets)) l.push(x); else if (Array.isArray(x) && !x.length) vide = true; return false; });
  if (!l.length) { if (vide) return out; throw new Error('réponse sans séries'); }
  for (const a of l) if (a && a.activity_id && Array.isArray(a.exercise_sets)) out[String(a.activity_id)] = a.exercise_sets.map(s => ({ nom: String(s.exercise_name || ''), kg: s.weight ? poids(s.weight.value) : null, r: s.reps ? Math.round(parseFloat(s.reps.value)) || null : null, s: s.duration ? secondes(s.duration.value) : null, g: s.muscle_groups || [] }));
  return out;
}

/* ───────── Notes : une ligne devient des jetons ───────── */
const net = t => String(t || '').replace(/\r/g, '').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[×✕✖]/g, ' x ').replace(/[‐‑–—−]/g, '-').replace(/[’‘′´`]/g, '\'').replace(/[“”″]/g, '"').replace(/(\d)\s*-+>\s*(?=\d)/g, '$1~').replace(/→|➜|⇒|[-=]+>/g, ' > ').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d|kg|\))\s*\*\s*(?=\d)/gi, '$1 x ').replace(/(\dk|kgs?)x\s*(?=\d)/gi, '$1 x ').replace(/г/g, 'r');
const MOTS = { kg: 'kg', k: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', s: 's', sec: 's', secondes: 's', seconde: 's', min: 'min', mn: 'min', minutes: 'min', minute: 'min', m: 'min', r: 'reps', rep: 'reps', reps: 'reps', repetition: 'reps', repetitions: 'reps', serie: 'series', series: 'series', sets: 'series', set: 'series', tour: 'series', tours: 'series',
  rir: 'rir', rpe: 'rpe', rm: 'rm', repos: 'repos', recup: 'repos', recuperation: 'repos', cote: 'cote', cotes: 'cote', jambe: 'cote', jambes: 'cote', haltere: 'main', halteres: 'main', main: 'main', a: 'a', ou: 'ou', puis: 'puis', de: 'de', par: 'par', x: 'x' };
function jetons(l) {
  const J = [];
  for (const m of l.matchAll(/(\d+(?:\.\d+)?)|([a-zà-öø-ÿœ]+)|\t|[^\s]/gi)) {
    const t = m[0]; if (m[1]) { J.push({ k: 'n', v: +t, i: m.index, f: m.index + t.length }); continue; }
    if (m[2]) { const p = plat(t), av = J[J.length - 1], c = m.index && /[\d.]/.test(l[m.index - 1]); let k = MOTS[p] || 'mot'; if ((k === 'kg' && p === 'k' || k === 'min' && p === 'm' || k === 's' && p === 's' || k === 'reps' && p === 'r') && !(av && av.k === 'n')) k = 'mot'; if (k === 'x' && !c && !/^\s*\d/.test(l.slice(m.index + t.length)) && !(av && av.k === 'n')) k = 'mot'; J.push({ k, v: p, i: m.index, f: m.index + t.length }); continue; }
    J.push({ k: t === '\t' ? '|' : t === '\'' ? 'min' : t === '"' ? 's' : t, v: t, i: m.index, f: m.index + t.length });
  }
  return J;
}
const LIE = new Set(['/', '-', '~', 'a', 'ou']);

/* Tire d'une ligne : nom, séries, répétitions ou durée, charges, réserve. */
function lireLigne(l, circuit) {
  let J = jetons(l); const o = { nom: '', sets: null, reps: null, s: null, charges: [], duo: false, cote: false, rir: null, brut: l.trim() };
  const vide = (a, b) => { for (let i = a; i < b; i++) J[i] = { k: '§', v: '', i: J[i].i, f: J[i].f }; }, n = i => J[i] && J[i].k === 'n', k = (i, ...c) => J[i] && c.includes(J[i].k);
  const plage = i => n(i) ? (LIE.has((J[i + 1] || {}).k) && n(i + 2) ? [J[i].v, J[i + 2].v, i + 3] : [J[i].v, J[i].v, i + 1]) : null;
  /* réserve : « 2–3 RIR », « RIR 4/5 », « RPE 8 » ; pourcentages */
  for (let i = 0; i < J.length; i++) {
    if (k(i, 'rir', 'rpe')) {
      const p = plage(k(i + 1, ':') ? i + 2 : i + 1), av = n(i - 1) ? (LIE.has((J[i - 2] || {}).k) && n(i - 3) ? [J[i - 3].v, J[i - 1].v, i - 3] : [J[i - 1].v, J[i - 1].v, i - 1]) : null, q = p && !av ? p : av;
      const z = p && av && k(av[2] - 1, 'x', 'reps', 'series') ? p : q;
      if (z && z[1] <= 10) { o.rir = J[i].k === 'rpe' ? 10 - (z[0] + z[1]) / 2 : (z[0] + z[1]) / 2; z === p ? vide(i, p[2]) : vide(z[2], i + 1); }
    }
    if (k(i, '%') && n(i - 1)) { const d = LIE.has((J[i - 2] || {}).k) && n(i - 3) ? i - 3 : i - 1; let f = i + 1; if (n(f) && k(f + 1, 'rm')) f += 2; else if (k(f, 'rm')) f++; vide(d, f); }
    if (n(i) && k(i + 1, 'rm')) vide(i, i + 2);
  }
  /* temps de repos : la parenthèse entière, ou la durée qui touche le mot */
  for (let i = 0; i < J.length; i++) if (k(i, 'repos')) {
    let a = i, b = i + 1; while (a > 0 && k(a - 1, 'n', 'min', 's', '-', 'de', 'a', '~')) a--; while (b < J.length && k(b, 'n', 'min', 's', '-', ':', 'a', '~')) b++;
    vide(a, b);
  }
  /* charges */
  let main = false;
  for (let i = 1; i < J.length; i++) if (k(i, 'kg') && n(i - 1)) {
    const L = [J[i - 1].v], fin = i + 1; let d = i - 1;
    for (;;) {
      if (k(d - 1, 'x') && n(d - 2)) { // « 2 x 15 kg », « 5 x 80/90 kg », ou la fin de « 3 x 6 45 kg »
        const m = J[d - 2].v, avant = J.slice(0, d - 2).some((x, z) => x.k === 'x' && n(z + 1) && n(z - 1)) || o.reps;
        if (LIE.has((J[d - 3] || {}).k) && n(d - 4)) d -= 2; // « 40-50-2 x 60 kg » : 2 séries à 60
        else if (m === 2 && (!circuit || avant || L[0] < 30 && k(d - 3, 'n', 'reps', '|', 's', '§', '(', '@', '>', ')'))) { main = true; d -= 2; }
        else if (m > 2 && m <= 20 && circuit) { o.reps = [m, m]; d -= 2; if (k(d - 1, 'x') && n(d - 2)) { if (J[d - 2].v === 2) o.cote = true; else o.sets = [J[d - 2].v, J[d - 2].v]; d -= 2; } }
        else break;
      }
      const g = d - 1; if (!LIE.has((J[g] || {}).k)) break;
      const e = k(g - 1, 'kg') ? g - 2 : g - 1; if (!n(e)) break;
      if (J[g].k === 'a' && J[e].v <= 6 && L[0] / J[e].v >= 8) { d = e; if (k(d - 1, '/', '+')) { d--; if (!(k(d - 1, 'kg') && n(d - 2))) break; } else break; continue; }   // « 1 à 100 kg » : une série
      if (k(e - 1, 'x') && n(e - 2) && !circuit && J[g].k === '/' && J[e].v <= 30 && J[e].v % 1 === 0 && !J.slice(0, e - 2).some((x, z) => x.k === 'x' && n(z + 1) && n(z - 1))) break; // « 2 x 10 / 15 kg »
      L.unshift(J[e].v); d = e;
    }
    let f = fin; if (k(f, '/') && k(f + 1, 'main', 'cote')) { if (J[f + 1].k === 'main') main = true; else o.parCote = true; f += 2; } else if (k(f, 'cote', 'main')) { if (J[f].k === 'cote') o.parCote = true; f++; }
    if (k(f, 'x') && n(f + 1) && J[f + 1].v === 2) { main = true; f += 2; } else if (n(f) && J[f].v === 2 && k(f + 1, 'x') && !n(f + 2)) { main = true; f += 2; }
    o.charges.push(...L); vide(Math.max(0, d), f);
  }
  o.duo = main;
  /* séries x répétitions, séries x durée, puis ce qui reste */
  const duree = i => { const p = plage(i); if (!p) return null; const j = p[2]; if (k(j, 'min')) { if (n(j + 1) && J[j + 1].v < 60) return [[p[1] * 60 + J[j + 1].v, p[1] * 60 + J[j + 1].v], k(j + 2, 's') ? j + 3 : j + 2]; return [[p[0] * 60, p[1] * 60], j + 1]; } return k(j, 's') ? [[p[0], p[1]], j + 1] : null; };
  for (let i = 0; i < J.length && !(o.sets && (o.reps || o.s)); i++) {
    const p = plage(i); if (!p || p[1] > 12) continue; let j = p[2]; if (!k(j, 'x', 'series')) continue;
    const serie = J[j].k === 'series'; j++; if (serie && k(j, 'de', 'x')) j++;
    if (n(j) && J[j].v === 2 && k(j + 1, 'x') && n(j + 2)) { o.cote = true; j += 2; }
    const t = duree(j); if (t) { o.sets = [p[0], p[1]]; o.s = t[0]; vide(i, t[1]); break; }
    const q = plage(j); if (q) { if (circuit && p[1] === 2 && !serie) { o.cote = true; o.reps = [q[0], q[1]]; } else { o.sets = [p[0], p[1]]; o.reps = [q[0], q[1]]; } vide(i, q[2]); break; }
    if (serie) { o.sets = [p[0], p[1]]; vide(i, j); }
  }
  for (let i = 0; i < J.length && !o.reps && !o.s; i++) {
    const t = duree(i); if (t) { o.s = t[0]; vide(i, t[1]); break; }
    const p = plage(i); if (p && k(p[2], 'reps')) { o.reps = [p[0], p[1]]; vide(i, p[2] + 1); }
  }
  if (!o.reps && !o.s) for (let i = 0; i < J.length; i++) { const p = plage(k(i, 'x') ? i + 1 : i); if (p && p[1] <= 60 && (k(i, 'x') || i === 0 || k(i - 1, ':', '|', '>', '§', '(', '-', 'mot', 'main', 'cote') || circuit)) { o.reps = [p[0], p[1]]; o.seul = i === 0; vide(i, p[2]); break; } }
  if (J.some((x, i) => x.k === 'cote' && k(i - 1, '/', 'par')) || /unilat|\buni\b|par jambe/.test(plat(l))) o.cote = true;
  /* le nom : ce qui précède le premier chiffre ou séparateur ; sinon ce qui suit le compte (« 8 pompes ») */
  const stop = new Set(['§', 'n', '>', ':', '@', '|', 'x']), i0 = J.findIndex(x => x.k === 'mot'); let i1 = i0; while (i1 >= 0 && i1 < J.length && !stop.has(J[i1].k)) i1++;
  const tete = i0 >= 0 && J.slice(0, i0).every(x => ['§', 'n', '(', '-', '.', '*', '•', '~', 'de', 'x', 'reps', '|'].includes(x.k));
  if (tete) o.nom = l.slice(J[i0].i, J[i1 - 1].f).replace(/[\s\-(:,;.]+$/, '').trim();
  return o;
}

/* Une ligne écrite par Fuel (ecrire, dans muscu.js) : « Squat : 1 x 5 @ 60 kg, 3 x 5 @ 100 kg, RIR 2 ». Le nom est celui de la liste : elle se relit au kilo près. */
const GROUPE = /^(\d{1,2}) x (\d{1,4})( s)?( \/ c[oô]t[eé])?(?: @ (2 x )?(\d+(?:\.\d+)?) kg)?$/;
function exacte(l) {
  const m = /^(.+?) : (.+)$/.exec(l.replace(/\s+/g, ' ').trim()); if (!m) return null; const cle = X.trouver(m[1]); if (!cle || X.simple(E[cle].nom) !== X.simple(m[1])) return null;
  const o = { nom: m[1], cles: [cle], exact: [], charges: [], duo: false, cote: false, rir: null, sets: null, reps: null, s: null, explosif: false, leger: false };
  for (const g of m[2].split(/, (?!\d+$)/)) {
    const r = /^RIR (\d(?:\.\d)?)$/.exec(g), t = /^(\d{1,3}) min$/.exec(g), q = GROUPE.exec(g); if (r) { o.rir = +r[1]; continue; } if (t) { o.exact.push({ r: null, kg: null, s: +t[1] * 60 }); continue; } if (!q) return null;
    const kg = q[6] ? +q[6] * (q[5] ? 2 : 1) : null; if (q[5]) o.duo = true; if (q[4]) o.cote = true; for (let i = 0; i < +q[1]; i++) o.exact.push({ r: q[3] ? null : +q[2], kg, s: q[3] ? +q[2] : null }); if (kg) o.charges.push(kg);
  }
  if (!o.exact.length) return null; const p = o.exact[0]; o.sets = [o.exact.length, o.exact.length]; o.reps = p.r ? [p.r, p.r] : null; o.s = p.s ? [p.s, p.s] : null; return o;
}

/* ───────── Notes : la séance entière ───────── */
const PARTIES = [['prep', /^(preparation|activation|echauffement|mobilite|mob |mob$|ta mobilite|reveil)/], ['explo', /^(explosivite|pliometrie|plio|puissance)/], ['force', /^force/], ['acc', /^(accessoires?|renforcement|complements?|finisher|unilateral accessoires?|unilateral$)/], ['prev', /^(prevention|finition|tronc$|gainage$|gainage prevention)/]];
const NUMERO = /^\s*(?:(?:\d{1,2}[.)]|[A-H]\s*\.?\s*\d?\s*(?:[.):]|-(?=\s))|[-*•.])\s*)+/, CODES = /\s(?=[A-H]\s?\.?\d\s?(?:\.|-|:)\s)/g;
function lireNotes(texte) {
  const out = []; let partie = null, tours = null, defaut = null, circuit = false, cours = null;
  for (const brut of net(texte).split('\n').flatMap(l => l.split(CODES))) {
    let l = brut.replace(NUMERO, ' ').trim(); const p = plat(l), code = /^\s*[-*•]?\s*[A-H]\s?\.?\d\s?(?:\.|-|:|\))/.test(brut); if (!p) { if (circuit) { circuit = false; tours = null; } cours = cours && cours.sets ? null : cours; continue; }
    const F = exacte(l); if (F) { cours = null; out.push({ ...F, partie, tours, rang: out.length, bras: false, halt: false }); continue; }
    const rondes = /^(\d{1,2})\s*[*x]\s*$/i.exec(l), dits = /(?:^|\(|puis |\s)(\d)(?:\s*(?:a|à|-)\s*(\d))?\s*tours?\b/i.exec(l);
    if (rondes) { tours = [+rondes[1], +rondes[1]]; circuit = true; cours = null; continue; }
    const P = PARTIES.find(([, r]) => r.test(p));
    if (P && !(/^gainage/.test(p) && /\d/.test(p))) {
      partie = P[0]; cours = null; circuit = false; defaut = null; tours = dits ? [+dits[1], +(dits[2] || dits[1])] : null;
      const s = /(\d)(?:\s*(?:a|à|-)\s*(\d))?\s*s[ée]ries?(?:\s*x\s*(\d+)\s*reps?)?/i.exec(l); if (s) { tours = [+s[1], +(s[2] || s[1])]; if (s[3]) defaut = [+s[3], +s[3]]; }
      continue;
    }
    if (dits && !X.trouver(l.replace(dits[0], ''))) { tours = [+dits[1], +(dits[2] || dits[1])]; continue; }
    if (/^bonus$/.test(p)) { tours = [1, 1]; circuit = true; cours = null; continue; }
    if (/^(exercice|repos|recup|phase|charges? |enchainement|temps|duree|objectif|sommeil|seance)\b/.test(p)) continue;
    if (/^\d+\s*(?:min|'|s)?\s*\d*$/.test(l) && circuit) continue; // temps de repos entre deux exercices
    /* « 55 kg x 2 », « 40 kg 2 x 10 », « 75/77,5 -> 5 » sous le nom de l'exercice */
    const m = /^(\d+(?:\.\d+)?)\s*kg\s*(?:(\d{1,2})\s*x\s*)?x?\s*(\d{1,2})$/i.exec(l) || (q => q && [q[0], q[1], 1, q[2]])(/^(?:\d+(?:\.\d+)?\s*\/\s*)?(\d+(?:\.\d+)?)\s*~\s*(\d{1,2})$/.exec(l));
    if (m && cours) { (cours.montee ||= []).push({ kg: +m[1], sets: +(m[2] || 1), r: +m[3] }); if (cours.partie === 'prep') cours.partie = 'force'; cours.charges.push(+m[1]); continue; }
    for (const [i, bout] of couper(l).entries()) {
      const o = lireLigne(bout, circuit), cles = o.nom ? X.possibles(o.nom) : [];
      const vrai = cles.length || (code && o.nom) || (o.nom && !/^\s*>/.test(bout) && (o.reps || o.s || o.sets) && !o.seul && plat(o.nom).split(' ').length <= 7 && /[a-z]{4}/.test(plat(o.nom)));
      if (!vrai || (cours && /^\s*>/.test(bout) && !cles.length)) { // suite de la ligne précédente
        if (cours) { for (const k of ['sets', 'reps', 's', 'rir']) if (!cours[k] && o[k] != null) cours[k] = o[k]; cours.charges.push(...o.charges); cours.duo ||= o.duo; cours.cote ||= o.cote; cours.parCote ||= o.parCote; }
        continue;
      }
      if (/leg curl\W+(leg )?ext/.test(plat(o.nom)) || /leg curl  ?extension/i.test(o.nom)) cles.splice(0, 9, 'leg_curl', 'leg_ext'), o.chacun = true;
      cours = { ...o, cles, partie, tours, sets: o.sets || null, reps: o.reps || (o.s ? null : defaut), rang: out.length, bras: /unilat|un bras|one arm/.test(plat(o.nom)), halt: /haltere|altere|dumbbell/.test(plat(bout)) && !/\bbarre\b/.test(plat(bout)), explosif: /explos|rapide|jump|saute/.test(plat(o.nom)) || /vitesse max/.test(plat(bout)), leger: /\bleg(er|ere|erement)\b|poids du corps/.test(plat(bout)) };
      out.push(cours); if (i) cours.suite = true;
    }
  }
  return out;
}
/* « Hip trust 4x5 (70/110kg) + calf raise 4x2x5 » : deux exercises sur une ligne, si chacun a ses chiffres. */
function couper(l) {
  l = l.replace(/\)\s*\+\s*\d+\s*x\s*\d+\s*\(.*$/, ')'); // une seconde série de chiffres sans nom : on ne devine pas
  const i = l.search(/[\d)]\s*\+\s*[a-zé]/i); if (i < 0) return [l];
  const a = l.slice(0, i + 1), b = l.slice(i + 1).replace(/^\s*\+\s*/, ''); return X.trouver(a) && X.trouver(b) && /\d/.test(b) ? [a, b] : [l];
}

/* ───────── Séries de Strava rapprochées des notes ───────── */
function blocs(S) {
  const B = [];
  for (const s of S) {
    const b = B[B.length - 1], x = { r: s.r, kg: s.kg, s: s.s };
    if (b && b.nom === s.nom && !!b.sets[0].kg === !!s.kg && !!b.sets[0].s === !!s.s && (s.kg || s.s || b.sets[b.sets.length - 1].r === s.r)) b.sets.push(x); else B.push({ nom: s.nom, cle: X.trouver(s.nom), g: s.g, sets: [x] });
  }
  return B;
}
const dans = (v, p, t = 0) => v >= p[0] - t && v <= p[1] + t;
const enLivres = (v, t) => pres(v, t * LB) || pres(v, 2 * t * LB);
const LANDMINE = c => c === 'landmine' || c === 'rowing_lm';
function ressemble(b, t) {
  let p = 0; const e = E[b.cle], K = t.cles.map(k => E[k]);
  if (e && t.cles.includes(b.cle)) p += 6; else if (e && K.some(k => k.mvt === e.mvt)) p += 3.5; else if (e && K.some(k => k.p.some(m => e.p.includes(m)))) p += 2; else if (LANDMINE(b.cle) && t.cles.some(LANDMINE)) p += 3.5; else if (e && K.some(k => k.p.some(m => e.s.includes(m)) || k.s.some(m => e.p.includes(m)))) p += 1; else if (e && K.length && e.genre !== 'mob') p -= 2.5;
  const s0 = b.sets[0], n = b.sets.length, N = t.sets || t.tours, un = t.cote || t.bras || K.some(k => k.u);
  if (n === 1 && t.sets && t.reps && s0.r > 12 && t.sets.some(q => q > 1 && s0.r % q === 0 && dans(s0.r / q, t.reps))) p += 3;
  if (s0.s && !s0.r) p += t.s ? 2 + (dans(s0.s, t.s, 6) ? 1 : 0) : -2; else if (t.s && !t.reps) p -= 2;
  if (s0.r && t.reps) p += b.sets.some(x => dans(x.r, t.reps) || (un && dans(x.r / 2, t.reps))) ? 2 : dans(s0.r, t.reps, 2) ? 0.5 : -0.5;
  if (N) p += dans(n, N) || ((un || t.duo) && dans(n / 2, N)) ? 1 : 0;
  if (s0.kg && t.charges.length) p += b.sets.some(x => t.charges.some(c => pres(x.kg, c, 0.3) || pres(x.kg, 2 * c, 0.3) || pres(2 * x.kg, c, 0.3) || enLivres(x.kg, c))) ? 3 : -1;
  else if (!s0.kg && t.charges.length) p -= 1;
  return p;
}
const SEUIL = 3;
function aligner(B, T) {
  const n = B.length, m = T.length, S = B.map(b => T.map(t => ressemble(b, t))), D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), H = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    let v = D[i - 1][j], h = 1; if (D[i][j - 1] > v) { v = D[i][j - 1]; h = 2; }
    if (S[i - 1][j - 1] >= SEUIL) { const a = D[i - 1][j - 1] + S[i - 1][j - 1]; if (a > v) { v = a; h = 3; } }
    if (i > 1 && H[i - 1][j] >= 3 && B[i - 1].cle === B[i - 2].cle && S[i - 1][j - 1] >= SEUIL + 1) { const a = D[i - 1][j] + S[i - 1][j - 1] - 2.5; if (a > v) { v = a; h = 4; } }
    D[i][j] = v; H[i][j] = h;
  }
  const lien = new Array(n).fill(-1); let i = n, j = m;
  while (i > 0 && j > 0) { const h = H[i][j]; if (h === 1) i--; else if (h === 2) j--; else if (h === 3) { lien[i - 1] = j - 1; i--; j--; } else { lien[i - 1] = j - 1; i--; } }
  /* ce qui n'est pas dans l'ordre des notes */
  const pris = new Set(lien.filter(x => x >= 0)), reste = [];
  for (let a = 0; a < n; a++) if (lien[a] >= 0 && !T[lien[a]].cles.includes(B[a].cle)) for (let b = 0; b < m; b++) if (!pris.has(b) && T[b].cles.includes(B[a].cle) && S[a][b] > S[a][lien[a]] + 3) { pris.delete(lien[a]); lien[a] = b; pris.add(b); }
  for (let a = 0; a < n; a++) if (lien[a] < 0) for (let b = 0; b < m; b++) if (!pris.has(b) && S[a][b] >= 5) reste.push([S[a][b], a, b]);
  for (const [, a, b] of reste.sort((x, y) => y[0] - x[0])) if (lien[a] < 0 && !pris.has(b)) { lien[a] = b; pris.add(b); }
  return lien;
}

/* ───────── Charges ───────── */
/* L'appli Strava enregistre parfois des kilos comme des livres : 120 devient 54,4. Les notes, ou une valeur qui ne tombe juste qu'en livres, permettent de le voir. */
function delivrer(v, T) {
  if (T.some(t => pres(v, t) || pres(v, 2 * t) || pres(2 * v, t))) return null;
  const c = T.flatMap(t => [t, 2 * t]).find(t => pres(v, t * LB)); if (c) return c;
  const n = v / LB, k = Math.round(n * 2) / 2; return !pres(v * 2, Math.round(v * 2), 0.01) && pres(n, k, 0.13) ? k : null;
}
const A_DEUX = { dm: 'dm_h', push_press: 'push_press_h', dc: 'dc_h', di: 'di_h', rdl: 'rdl_h' }; // barre -> haltères

/* Un bloc et sa ligne de notes donnent un exercice de la séance. */
function exercice(b, t, livres) {
  const K = t ? t.cles : [], bk = b.cle; let cle = K.length === 1 ? K[0] : bk || K[0] || null; // plusieurs exercices au choix dans les notes : Strava dit lequel
  if (!cle && /tirage|\brow\b/i.test(b.nom + ' ' + (t ? t.nom : ''))) cle = 'low_row';
  const x = { cle, nom: cle ? E[cle].nom : (t && t.nom) || b.nom, partie: t ? t.partie : null, sets: b.sets.map(s => ({ ...s })), rir: t ? t.rir : null, strava: b.nom, lie: !!t, explosif: !!(t && t.explosif), leger: !!(t && t.leger), livres: false, doute: false, duo: false }, T = t ? t.charges : [];
  /* une seule ligne « 24 répétitions » pour 4 x 6 */
  if (t && t.sets && t.reps && x.sets.length === 1 && x.sets[0].r > 12) { const s = x.sets[0], n = [t.sets[1], t.sets[0]].find(n => n > 1 && s.r % n === 0 && dans(s.r / n, t.reps)); if (n) x.sets = Array.from({ length: n }, () => ({ ...s, r: s.r / n })); }
  /* chaque côté noté comme une série */
  const N = t && (t.sets || t.tours); if (N && (t.cote || t.duo) && x.sets.length >= 2 && x.sets.length === 2 * N[1] && x.sets.every(s => s.r === x.sets[0].r && s.kg === x.sets[0].kg && s.s === x.sets[0].s)) x.sets.length /= 2;
  /* répétitions des deux côtés additionnées */
  if (t && t.reps && (t.cote || t.bras || (cle && E[cle].u))) for (const s of x.sets) if (s.r && !dans(s.r, t.reps) && dans(s.r / 2, t.reps)) s.r /= 2;
  for (const s of x.sets) if (s.kg) { const c = delivrer(s.kg, T); if (c) { livres.set(b.nom + s.kg, c); s.kg = c; x.livres = true; } }
  if (t && t.chacun && x.sets.every(s => s.kg) && T.length === 2) return T.map((c, i) => ({ ...x, cle: K[i], nom: E[K[i]].nom, sets: x.sets.filter(s => pres(s.kg, c, 0.3)) })).filter(y => y.sets.length);
  return [x];
}
/* Deux haltères : la charge gardée est le total. Les notes tranchent (« 16 kg x2 ») ; sinon l'historique du même exercice. */
function haltere(x, t) {
  const W = x.sets.filter(s => s.kg).map(s => s.kg); if (!W.length || !x.cle) return;
  const T = t ? t.charges : [], haut = Math.max(...W); let e = E[x.cle];
  const seul = t && t.bras || /single.arm|one.arm/i.test(x.strava || '');
  if (A_DEUX[x.cle] && !seul && ((t && (t.duo || (t.halt && t.cles.length === 1))) || haut < 17)) { x.cle = A_DEUX[x.cle]; e = E[x.cle]; x.nom = e.nom; }
  const deux = !seul && (e.h || (t && t.duo)); if (!deux && !(T.length && !e.u)) { if (T.length && e.u && W.every(w => T.some(c => pres(2 * w, c, 0.3))) && !W.some(w => T.some(c => pres(w, c, 0.3)))) fois2(x); return; }
  if (t && T.length && (t.duo || (e.h && t.parCote))) { const a = Math.min(...T), z = Math.max(...T); x.duo = true; x.sur = true; if (W.every(w => w >= 2 * a - 0.3 && w <= 2 * z + 0.3) && !W.every(w => w >= a - 0.3 && w <= z + 0.3)) return; if (W.every(w => w >= a - 1.1 && w <= z + 1.1)) return fois2(x); x.sur = false; }
  if (!deux) return; x.duo = true;
  if (T.length && !t.duo && W.some(w => T.some(c => pres(2 * w, c, 0.3))) && !W.every(w => T.some(c => pres(w, c, 0.3)))) { x.sur = true; return fois2(x); }
  x.doute = !x.sur;
}
const fois2 = x => { for (const s of x.sets) if (s.kg) s.kg *= 2; x.duo = true; };

/* Séance sans séries : les notes seules, quand elles donnent séries, répétitions et charge. */
function depuisNotes(T, tout) {
  const out = [];
  for (const t of T) {
    if (t.exact && (tout || t.partie !== 'prep' && !['mob', 'cardio'].includes(E[t.cles[0]].genre))) { const cle = t.cles[0]; out.push({ cle, nom: E[cle].nom, partie: t.partie || 'force', sets: t.exact, rir: t.rir, notes: true, explosif: t.partie === 'explo', leger: false, duo: t.duo }); continue; }
    if (t.partie === 'prep' && !tout) continue; const cle = t.cles[0] || (/tirage/i.test(t.nom) ? 'low_row' : null); if (!cle || !tout && ['mob', 'cardio'].includes(E[cle].genre)) continue;
    if (t.montee) { out.push({ cle, nom: E[cle].nom, partie: t.partie, sets: t.montee.flatMap(m => Array.from({ length: m.sets }, () => ({ r: m.r, kg: m.kg, s: null }))), rir: t.rir, notes: true, explosif: false, duo: false }); continue; }
    const n = t.sets ? t.sets[0] : t.tours ? t.tours[0] : 1; if (!t.reps && !t.s) continue;
    const C = t.charges.slice().sort((a, b) => a - b), N = Math.max(1, Math.min(12, n)), deux = t.duo || (E[cle].h && t.parCote);
    const x = { cle, nom: E[cle].nom, partie: t.partie, sets: Array.from({ length: N }, (_, i) => ({ r: t.reps ? t.reps[0] : null, kg: C.length ? C[Math.min(C.length - 1, Math.floor(i * C.length / N))] * (deux ? 2 : 1) : null, s: t.s ? t.s[0] : null })), rir: t.rir, notes: true, explosif: t.explosif, leger: t.leger, duo: deux };
    if (N === 1 && C.length > 1) x.sets[0].kg = C[C.length - 1] * (deux ? 2 : 1);
    if (A_DEUX[x.cle] && deux) { x.cle = A_DEUX[x.cle]; x.nom = E[x.cle].nom; } out.push(x);
  }
  return out;
}

/* ───────── Séances prêtes pour le moteur ───────── */
/* activites : lireActivites().liste ; series : { id: [...] } ; corrections : { id: { exos: [...] } } saisies par l'athlète. */
function seances(activites, series, corrections = {}) {
  const out = [], litiges = [];
  for (const a of activites) {
    const S = series[a.id], T = lireNotes(a.texte), s = { id: a.id, date: a.date, debut: a.debut, min: a.min, kcal: a.kcal, effort: a.effort, nom: a.nom, texte: a.texte, exos: [], oublis: [], lu: !!S, source: null }, c = corrections[a.id];
    if (c && Array.isArray(c.exos)) { s.exos = c.exos.filter(x => E[x.cle]).map(x => ({ rir: null, partie: 'force', ...x, nom: E[x.cle].nom, sets: (x.sets || []).map(y => ({ r: y.r || null, kg: y.kg || null, s: y.s || null })), toi: true })); s.source = 'toi'; out.push(s); continue; }
    if (S && S.length) {
      const B = blocs(S), global = B.some(b => b.cle === 'total'), U = B.filter(b => b.cle !== 'total'), lien = aligner(U, T), livres = new Map(); let partie = null;
      const L = U.map((b, i) => { const t = lien[i] >= 0 ? T[lien[i]] : null; return exercice(b, t, livres).map(x => { x.t = t; return x; }); }).flat();
      for (const x of L) { for (const y of x.sets) if (y.kg && livres.has(x.strava + y.kg) && !x.livres) { y.kg = livres.get(x.strava + y.kg); x.touche = true; } if (x.touche) { x.livres = true; delete x.touche; } haltere(x, x.t); }
      for (const x of L) if (x.partie) partie = x.partie; else x.partie = partie;                       // un bloc sans ligne suit son voisin
      const premier = L.find(x => x.lie); if (premier) for (const x of L) { if (x.lie) break; x.partie = premier.partie; }
      if (!premier) { const i = L.findIndex(x => x.sets.some(y => y.kg)); L.forEach((x, j) => { x.partie = i > 0 && j < i ? 'prep' : 'force'; }); }
      for (const x of L) { const p = s.exos[s.exos.length - 1]; if (p && p.cle && p.cle === x.cle && p.partie === x.partie && !!p.sets[0].kg === !!x.sets[0].kg) { p.sets.push(...x.sets); p.livres ||= x.livres; p.doute &&= x.doute; } else s.exos.push(x); }
      const vus = new Set(lien.filter(x => x >= 0)), manque = depuisNotes(T.filter((t, i) => !vus.has(i) && t.partie !== 'prep' && t.sets && (t.reps || t.s) && t.cles.length));
      if (global) s.exos.push(...manque); else s.oublis = manque;
      s.source = 'series'; for (const x of s.exos) { delete x.t; if (x.doute) litiges.push(x); }
    } else { s.exos = depuisNotes(T); if (s.exos.length) s.source = 'notes'; }
    out.push(s);
  }
  /* haltères ambigus : la lecture la plus proche des charges sûres du même exercice, sinon d'un exercice voisin */
  const sur = {}; for (const s of out) for (const x of s.exos) if (x.duo && !x.doute && x.cle) { const m = Math.max(...x.sets.map(y => y.kg || 0)); if (m) (sur[x.cle] ||= []).push(m); }
  const voisin = { di_h: 'dc_h', dc_h: 'di_h', push_press_h: 'dm_h', elev_lat: 'reverse_fly', reverse_fly: 'elev_lat' };
  for (const x of litiges) { const m = Math.max(...x.sets.map(y => y.kg || 0)), ref = mediane(sur[x.cle] || sur[voisin[x.cle]] || []); if (ref ? Math.abs(Math.log(2 * m / ref)) < Math.abs(Math.log(m / ref)) : m < 10) fois2(x); }
  return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.debut - b.debut);
}

/* Tous les exercices d'un texte, échauffement compris : une séance prévue ou collée. plan : si des lignes ont la forme exacte, elles seules comptent ; le reste est la consigne. */
const deTexte = (t, plan) => depuisNotes((T => plan && T.filter(x => x.exact).length > 1 ? T.filter(x => x.exact) : T)(lireNotes(t)), true).filter(x => x.sets.length).map(x => ({ ...x, partie: x.partie || 'force' }));
racine.Strava = { deTexte, lireActivites, lireSeries, lireNotes, lireLigne, seances, chercher, mediane, LB };
})(typeof globalThis !== 'undefined' ? globalThis : window);
