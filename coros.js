/* coros.js : lecture des réponses du connecteur Coros (du texte) et du plan Intervals.icu qu'il contient.
   Fonctions pures. Les identifiants d'activité dépassent la précision des nombres : ils restent en texte. */
(function (racine) {
'use strict';
const somme = (l, f = x => x) => l.reduce((s, x) => s + (f(x) || 0), 0);

/* Le texte d'une réponse, quelle que soit son enveloppe : chaîne, chaîne JSON, blocs MCP, { result }, ou l'un dans l'autre. */
const texte = (p, n = 0) => {
  if (p == null || n > 6) return '';
  if (typeof p === 'string') { if (/^\s*["{[]/.test(p)) { try { const x = JSON.parse(p); if (x && typeof x !== 'number') return texte(x, n + 1) || p; } catch { /* du texte ordinaire */ } } return p; }
  if (typeof p !== 'object') return String(p);
  if (Array.isArray(p)) return p.map(x => texte(x, n + 1)).filter(Boolean).join('\n');
  if (Array.isArray(p.content)) { const t = texte(p.content.filter(x => x && typeof x.text === 'string').map(x => x.text), n + 1); return t || texte(p.payload ?? p.structuredContent, n + 1); }
  if (typeof p.text === 'string') return texte(p.text, n + 1);
  return Object.values(p).filter(v => v && typeof v !== 'number').map(v => texte(v, n + 1)).sort((x, y) => y.length - x.length)[0] || '';
};
const nb = s => s == null ? null : parseFloat(String(s).replace(/,/g, ''));
const duree = s => { if (!s) return null; let t = 0; for (const x of s.split(':')) t = t * 60 + (+x); return t / 60; }; // minutes
const lire = (t, re) => { const m = re.exec(t); return m ? m[1].trim() : null; };
const jourLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const compact = j => j.replace(/-/g, '');
const decaler = (j, n) => { const [a, m, d] = j.split('-').map(Number); return jourLocal(new Date(a, m - 1, d + n)); };

/* ───────── Profil et forme ───────── */
function lireProfil(p) {
  const t = texte(p), g = lire(t, /Gender:\s*(\w+)/i);
  return { taille: nb(lire(t, /Height:\s*([\d.,]+)\s*cm/i)), poids: nb(lire(t, /Weight:\s*([\d.,]+)\s*kg/i)), age: nb(lire(t, /Age:\s*(\d+)/i)),
    sexe: g ? (/^f/i.test(g) ? 'f' : 'h') : null };
}
function lireForme(p) {
  const t = texte(p), a = lire(t, /Threshold Pace:\s*(\d+:\d+)/i);
  return { vo2max: nb(lire(t, /VO2max:\s*([\d.]+)/i)), allureSeuil: a ? duree(a) * 60 : null, fcSeuil: nb(lire(t, /Threshold HR:\s*(\d+)/i)) };
}
function lirePoids(p) { return [...texte(p).matchAll(/^(\d{4}-\d\d-\d\d):\s*([\d.]+)/gm)].map(m => ({ j: m[1], kg: +m[2] })); }

/* Santé du jour : kcal actives (hors métabolisme de base) et sommeil. */
function lireSante(p) {
  const out = {};
  for (const b of texte(p).split(/^--- (?=\d{8} ---)/m).slice(1)) {
    const d = b.slice(0, 8), j = d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8);
    out[j] = { pas: nb(lire(b, /Steps:\s*([\d,]+)/)), actives: nb(lire(b, /Calories:\s*([\d,]+)\s*kcal/)), sommeil: lire(b, /Total:\s*([^|\n]+)/) };
  }
  return out;
}

/* ───────── Séances faites ───────── */
function sportDe(code, nom) {
  const n = (nom || '').toLowerCase();
  if (code === 903 || /ellipti/.test(n)) return 'elliptique';
  if ((code >= 100 && code <= 103) || /run|course/.test(n)) return 'course';
  if ((code >= 200 && code < 300) || /cycl|bike|v[ée]lo/.test(n)) return 'velo';
  if (code === 300 || code === 301 || /swim|nat/.test(n)) return 'natation';
  if (code === 402 || code === 400 || /strength|muscu|gym/.test(n)) return 'muscu';
  return 'autre';
}
const NOMS = { 'Outdoor Run': 'Course', 'Indoor Run': 'Course sur tapis', 'Trail Run': 'Trail', 'Track Run': 'Course sur piste', 'Cycling': 'Vélo', 'Indoor Cycling': 'Home trainer', 'Mountain Bike': 'VTT', 'Gravel Bike': 'Gravel',
  'Strength': 'Muscu', 'Gym Cardio': 'Cardio en salle', 'Elliptical': 'Elliptique', 'Pool Swim': 'Natation', 'Open Water': 'Eau libre', 'Open Water Swim': 'Eau libre', 'Rowing': 'Aviron', 'Indoor Rowing': 'Rameur', 'Multisport': 'Multisport', 'Triathlon': 'Triathlon', 'Walk': 'Marche', 'Hike': 'Randonnée', 'Yoga': 'Yoga' };

function lireSeances(p) {
  const out = [], vus = new Set();
  for (const b of texte(p).split(/\n\s*\n(?=\d+\.\s)/)) {
    const m = /(?:^|\n)\s*\d+\.\s+(.+?)\s+[—–-]\s+(\d{4}-\d\d-\d\d)/.exec(b); if (!m) continue;
    const d = +lire(b, /startTimestamp=(\d+)/), min = duree(lire(b, /Duration:\s*([\d:]+)/)); if (!d || !min) continue;
    const di = /Distance:\s*([\d.,]+)\s*(km|m)\b/.exec(b), code = +lire(b, /SportType:\s*(\d+)/) || 0;
    const cle = d + '|' + Math.round(min); if (vus.has(cle)) continue; vus.add(cle); // doublons de synchronisation
    const h = new Date(d * 1000), fin = +lire(b, /endTimestamp=(\d+)/);
    out.push({ id: 'c' + lire(b, /LabelId:\s*(\d+)/), label: lire(b, /LabelId:\s*(\d+)/), code, date: jourLocal(h), debut: h.getHours() * 60 + h.getMinutes(), min, ecoule: fin > d ? (fin - d) / 60 : min,
      km: di ? nb(di[1]) / (di[2] === 'm' ? 1000 : 1) : null, kcal: nb(lire(b, /Calories:\s*([\d,]+)\s*kcal/)), fc: nb(lire(b, /Avg HR:\s*(\d+)/)), sport: sportDe(code, m[1]), nom: NOMS[m[1]] || m[1], titre: lire(b, /Location:[ \t]*(\S.*)/) || '', interieur: /indoor|gym/i.test(m[1]), statut: 'faite', source: 'coros', heureSure: true });
  }
  return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.debut - b.debut);
}
function lireResume(p) {
  const t = texte(p);
  return { watts: nb(lire(t, /Average Power:\s*([\d,]+)\s*W/)), np: nb(lire(t, /Normalized Power:\s*([\d,]+)\s*W/)), if: nb(lire(t, /Cycling IF:\s*([\d.]+)/)), dplus: nb(lire(t, /Elevation Gain \/ Loss:\s*([\d,]+)/)), charge: nb(lire(t, /Training Load:\s*(\d+)/)) };
}

/* ───────── Séances prévues : calendrier et détail du plan ───────── */
function lireCalendrier(p) {
  const out = [];
  for (const b of texte(p).split(/\n\s*\n/)) {
    const l = b.trim().split('\n'); if (!/^\d{4}-\d\d-\d\d$/.test(l[0] || '') || !l[1]) continue;
    const di = /Distance:\s*([\d.,]+)\s*(km|m)\b/.exec(b);
    out.push({ date: l[0], nom: l[1].trim(), plan: lire(b, /Plan ID:\s*(\d+)/), num: lire(b, /idInPlan:\s*(\d+)/), km: di ? nb(di[1]) / (di[2] === 'm' ? 1000 : 1) : null, min: duree(lire(b, /Estimated Time:\s*([\d:]+)/)), charge: nb(lire(b, /Load:\s*(\d+)/)) });
  }
  return out;
}
function lirePlan(p) {
  const t = texte(p), nom = lire(t, /^Name:\s*(.+)$/m), out = [];
  for (const b of t.split(/\n(?=Day \d+ - \d{4}-\d\d-\d\d)/).slice(1)) {
    const date = /^Day \d+ - (\d{4}-\d\d-\d\d)/.exec(b)[1];
    for (const c of b.split(/\n(?=Course \d+ \[)/).slice(1)) {
      const js = /Course JSON:\s*(\{.*\})\s*$/m.exec(c); let o = null;
      if (js) { try { o = JSON.parse(js[1]); } catch {} }
      out.push({ date, nom: (o && o.courseName) || lire(c, /^Course:\s*(.+)$/m) || 'Séance', code: o ? o.sportType : null, sections: (o && o.sections) || [], description: (o && o.courseDescription) || '', fait: /^Course \d+ \[(Completed|Finished|Done)/i.test(c) });
    }
  }
  return { nom, seances: out };
}

/* Syntaxe Intervals.icu (« - 4m 78-84% Pace », « Main 5x », « - 1km 3:50/km pace ») -> blocs { min, x }
   x : cible, soit { z }, soit { pct }, soit { w }, soit { s } (secondes au km), soit { libre }. */
function lireSyntaxe(d) {
  const blocs = []; let rep = 1, pile = [], etapes = 0;
  const vider = () => { for (let i = 0; i < rep; i++) blocs.push(...pile); pile = []; rep = 1; };
  for (const brut of (d || '').split('\n')) {
    const l = brut.trim();
    if (!l) { if (pile.length) vider(); continue; }
    if (!l.startsWith('-')) { if (pile.length) vider(); const r = /(?:^|\s)(\d+)\s*x$/i.exec(l); rep = r ? +r[1] : 1; continue; }
    const e = l.replace(/^-\s*/, ''), dist = /^([\d.]+)\s*(km|mtr|yrd)\b/i.exec(e);
    let min = null, km = null;
    if (dist) km = +dist[1] / (/km/i.test(dist[2]) ? 1 : 1000);
    else { const t = /^(?:(\d+)h)?(?:(\d+)m(?!t))?(?:(\d+)s)?/.exec(e); if (t && (t[1] || t[2] || t[3])) min = (+t[1] || 0) * 60 + (+t[2] || 0) + (+t[3] || 0) / 60; }
    if (min == null && km == null) continue;
    const reste = e.replace(/^\S+\s*/, ''), rampe = /(\d+)\s*-\s*(\d+)\s*%/.exec(reste), pc = /(\d+)\s*%/.exec(reste), w = /(\d+)(?:\s*-\s*(\d+))?\s*w\b/i.exec(reste), z = /\bZ(\d)/i.exec(reste), al = /(\d+):(\d\d)\s*\/km/.exec(reste);
    let x = { libre: true };
    if (/intensity=rest|\brest\b/i.test(reste) && !z && !pc) x = { repos: true };
    else if (al) x = { s: +al[1] * 60 + +al[2] };
    else if (rampe) x = { pct: (+rampe[1] + +rampe[2]) / 200 };
    else if (pc) x = { pct: +pc[1] / 100 };
    else if (w) x = { w: w[2] ? (+w[1] + +w[2]) / 2 : +w[1] };
    else if (z) x = { z: +z[1] };
    pile.push({ min, km, x }); etapes++;
  }
  if (pile.length) vider();
  return etapes ? blocs : [];
}

/* Cible -> fraction de VO2max. Seuil ≈ 88 % de VO2max chez l'athlète entraîné. */
const ZC = [0, 0.66, 0.825, 0.91, 0.97, 1.03, 1.12, 1.2], ZV = [0, 0.49, 0.655, 0.83, 0.98, 1.13, 1.35, 1.6];
function fraction(x, sport, q, wKcal) {
  const seuil = 0.88;
  if (x.repos) return 0.3;
  if (sport === 'velo') {
    const ftp = q.ftp || (q.vo2L * 4.95 * seuil / wKcal);
    if (x.w) return x.w * wKcal / 4.95 / q.vo2L;
    if (x.pct) return x.pct * ftp * wKcal / 4.95 / q.vo2L;
    if (x.z) return (ZV[x.z] || 0.6) * ftp * wKcal / 4.95 / q.vo2L;
    return 0.9;
  }
  if (x.s) return seuil * (q.allureSeuil || 240) / x.s;
  if (x.pct) return seuil * x.pct;
  if (x.z) return seuil * (ZC[x.z] || 0.7);
  return 0.7;
}
const W_KCAL = 60 / 4184 / 0.219; // kcal/min par watt, rendement brut de 21,9 % (celui des calories Coros)

function depuisSections(sec) {
  const out = [];
  const un = s => { if (s.targetType === 2 && s.targetValue > 0) { const a = s.intensityValueStart, b = s.intensityValueEnd; out.push({ min: s.targetValue / 60, x: s.intensityType === 4 && a ? { w: (a + (b || a)) / 2 } : s.intensityType === 1 && a ? { fc: (a + (b || a)) / 2 } : { libre: true } }); } };
  for (const s of sec || []) { if (s.intervalGroup) for (let i = 0; i < (s.repeats || 1); i++) (s.sets || []).forEach(un); else un(s); }
  return out;
}
const dureeTexte = t => { const m = /(\d+)\s*h\s*(\d{1,2})?(?!\w)/i.exec(t || ''); if (m) return +m[1] * 60 + (+m[2] || 0); const n = /(\d+)\s*(?:min|')/.exec(t || ''); return n ? +n[1] : null; };

/* Assemble calendrier + détail en séances prévues prêtes pour le moteur. */
function seancesPrevues(cal, plan, q) {
  const libre = (plan ? plan.seances : []).slice(), out = [];
  for (const c of cal) {
    const i = libre.findIndex(x => x.date === c.date && x.nom === c.nom), d = i >= 0 ? libre.splice(i, 1)[0] : null;
    let sport = c.sport ? c.sport : d && d.code ? { 1: 'course', 2: 'velo', 3: 'natation', 4: 'muscu' }[d.code] || 'autre' : sportDe(0, c.nom);
    if (/ellipti/i.test(c.nom)) sport = 'elliptique';
    if (sport === 'autre') sport = c.km && c.min && c.km / c.min > 0.4 ? 'velo' : c.km ? 'course' : 'autre';
    let min = c.min, blocs = null, kmBlocs = 0;
    const et = d ? (d.sections.length ? depuisSections(d.sections) : lireSyntaxe(d.description)) : [];
    if (sport === 'natation') { const m = c.km ? c.km * 1000 / 100 * (q.allureNat || 2.0) : 60; min = Math.round(m / 5) * 5; }       // allure pauses comprises, min/100 m
    else if (sport === 'muscu') min = c.min || dureeTexte(d && d.description) || dureeTexte(c.nom) || 60;
    else if (et.length && sport !== 'elliptique') {
      blocs = et.map(e => { const p = e.x.fc ? 0.6 * e.x.fc / (0.75 * (q.fcSeuil || 170)) : fraction(e.x, sport, q, W_KCAL); let m = e.min; if (m == null && e.km) { m = e.km * (e.x.s ? e.x.s / 60 : (q.allureSeuil || 240) / 60 * 0.88 / p); kmBlocs += e.km; } return { min: m, p: Math.min(1.05, Math.max(0.25, p)) }; });
      if (!min) min = somme(blocs, b => b.min);
    }
    if (!min) min = 60;
    out.push({ id: 'p' + (c.num || c.date + c.nom), num: c.num, date: c.date, nom: c.nom, sport, min: Math.round(min), km: c.km, blocs, statut: 'prevue', source: 'plan', debut: c.debut ?? null, heureSure: c.debut != null, description: d ? d.description : '', charge: c.charge });
  }
  return out;
}

/* ───────── Rapprocher prévu et fait ───────── */
/* Renvoie les séances d'un jour : les faites (enrichies de la structure prévue) et les prévues restantes. */
/* parts[id] : { min, avant, apres }, pour une séance dont l'échauffement ou le retour au calme ont été enregistrés à part. Le plan se compare au total, et ces morceaux en sont ôtés. */
function rapprocher(faites, prevues, parts = {}) {
  const reste = prevues.slice(), out = [];
  const meme = (f, p) => p.sport === f.sport && !!f.titre && f.titre.trim().toLowerCase() === p.nom.trim().toLowerCase(), dite = f => prevues.some(p => meme(f, p)); // la montre a suivi cette séance-là : elle en porte le nom
  const tri = faites.slice().sort((a, b) => !!parts[b.id] - !!parts[a.id] || dite(b) - dite(a) || b.min - a.min);
  for (const f of tri) {
    const q = parts[f.id]; let k = -1, best = 1e9;
    reste.forEach((p, i) => { if (p.sport !== f.sport) return; const e = meme(f, p) ? -1 : Math.abs(Math.log(p.min / (q ? q.min : f.min))); if (e < best && e < (q ? 1.4 : 0.75)) { best = e; k = i; } });
    if (k >= 0) { const p = reste.splice(k, 1)[0]; let B = p.blocs; if (q && B && B.length > 1) { const x = racine.Roles.partager(B); B = (q.avant ? [] : x.avant).concat(x.seance, q.apres ? [] : x.apres); } best = Math.abs(Math.log((q && B && B.length > 1 ? B.reduce((a, b) => a + b.min, 0) : p.min) / f.min)); out.push({ ...f, nom: p.nom, prevue: { id: p.id, num: p.num, min: p.min, km: p.km }, blocs: B && best < 0.35 && B.length > 1 ? B : null, description: p.description }); }
    else out.push(f);
  }
  return { faites: out.sort((a, b) => a.debut - b.debut), restantes: reste };
}

/* ───────── Habitudes : heures et coûts personnels ───────── */
const mediane = l => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
function habitudes(seances) {
  const h = {}, par = {};
  for (const s of seances) { if (s.min < 15 || s.debut < 300 || s.debut > 1290) continue; const wd = new Date(s.date + 'T12:00').getDay(); (par[s.sport] ||= []).push(s.debut); (par[s.sport + wd] ||= []).push(s.debut); }
  for (const k in par) if (par[k].length >= (/\d$/.test(k) ? 3 : 2)) h[k] = Math.round(mediane(par[k]) / 15) * 15;
  const run = seances.filter(s => s.sport === 'course' && s.km > 3 && s.kcal), mus = seances.filter(s => s.sport === 'muscu' && s.min > 20 && s.kcal);
  return { heures: h, kcalKm: run.length >= 4 ? mediane(run.map(s => s.kcal / s.km)) : null, kcalMinMuscu: mus.length >= 3 ? mediane(mus.map(s => s.kcal / s.min)) : null };
}
const HEURES = { natation: 12 * 60, course: 17 * 60 + 30, velo: 14 * 60, muscu: 16 * 60 + 30, elliptique: 10 * 60, autre: 15 * 60 };

/* Donne une heure plausible aux séances prévues, sans chevauchement, dans l'ordre habituel de la journée. */
function placer(prevues, occupees, h, prefs = {}, min0 = 0) {
  const wd = prevues[0] ? new Date(prevues[0].date + 'T12:00').getDay() : 0;
  const l = prevues.map(s => ({ ...s, debut: s.debut ?? prefs[s.sport] ?? h[s.sport + wd] ?? h[s.sport] ?? HEURES[s.sport] ?? 900 })).sort((a, b) => a.debut - b.debut || (a.sport === 'muscu') - (b.sport === 'muscu'));
  const pris = occupees.map(s => [s.debut, s.debut + s.min]);
  for (const s of l) {
    if (!s.heureSure) {
      s.debut = Math.max(s.debut, Math.ceil(min0 / 15) * 15);
      for (let g = 0; g < 40; g++) { const c = pris.find(([a, b]) => s.debut < b + 30 && s.debut + s.min + 30 > a); if (!c) break; s.debut = Math.ceil((c[1] + 45) / 15) * 15; }
      if (s.debut + s.min > 1410) s.debut = Math.max(0, 1410 - s.min);
    }
    pris.push([s.debut, s.debut + s.min]);
  }
  return l.sort((a, b) => a.debut - b.debut);
}

/* Les pas faits à côté du sport, en milliers, jour par jour, et leur médiane. Une course en compte environ 165 par minute, un tapis aussi ; une marche ou une rando est déjà une séance. */
const PAS_MIN = { course: 165, autre: 90 };
function pasHorsSport(sante, seances, auj) {
  const debut = seances.reduce((a, x) => x.date < a ? x.date : a, decaler(auj, -10)), mois = decaler(auj, -28), jours = {}; for (const j in sante) { if (!(sante[j].pas > 0) || j < debut) continue; // au-delà de dix jours, et avant la première séance connue, on ne sait pas lesquels retirer
    jours[j] = Math.max(0, sante[j].pas - somme(seances.filter(x => x.date === j), x => (PAS_MIN[x.sport] || 0) * x.min)) / 1000; }
  const v = Object.keys(jours).filter(j => j < auj && j >= mois).map(j => jours[j]); return { jours, mediane: v.length >= 3 ? mediane(v) : null };
}

racine.Coros = { texte, lireProfil, lireForme, lirePoids, lireSante, lireSeances, lireResume, lireCalendrier, lirePlan, lireSyntaxe, seancesPrevues, rapprocher, habitudes, placer, pasHorsSport, jourLocal, decaler, compact, sportDe, duree };
})(typeof globalThis !== 'undefined' ? globalThis : window);
