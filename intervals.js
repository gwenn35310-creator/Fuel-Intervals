/* intervals.js : séances, plan, poids et muscu lus dans Intervals.icu ; repas, ressentis et natations envoyés là-bas.
   La clé est tapée par l'athlète. Elle reste sur le téléphone et ne part que vers intervals.icu.
   Ce fichier remplace les sources de la version Claude (Coros et Strava), avec les mêmes fonctions. */
(function (racine) {
'use strict';
const D = racine.Donnees, C = racine.Coros, S = racine.Socle, SRC = D.SRC, API = 'https://intervals.icu/api/v1', MIN = 6e4, H = 36e5;
const somme = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0), nb = x => typeof x === 'number' && isFinite(x) ? x : null, plusque = (x, m) => nb(x) != null && x > m ? x : null;

/* ───────── Parler à Intervals ───────── */
const TEXTES = {
  cle_absente: 'Intervals n\'est pas encore relié.', cle_refusee: 'Intervals refuse ta clé. Refais-la dans ses réglages, puis colle la nouvelle ici.', hors_ligne: 'Pas de réseau pour l\'instant.',
  reseau: 'Intervals ne répond pas. Réessaie dans un moment.', trop: 'Intervals demande d\'attendre une minute.', introuvable: 'Intervals ne trouve pas cet élément.', lecture: 'Intervals a répondu dans une forme que je ne connais pas.', erreur: 'Intervals a refusé la demande.'
};
const panne = (code, detail = '') => Object.assign(new Error(TEXTES[code] || TEXTES.erreur), { code, detail: String(detail).slice(0, 300) });
let cle = null, qui = null; // qui : { id, nom } une fois la clé acceptée
const nettoyer = k => String(k || '').replace(/[^\x21-\x7e]/g, '');
async function appel(chemin, { methode = 'GET', json, corps, avec = cle, delai = 25000 } = {}) {
  if (!avec) throw panne('cle_absente'); const c = new AbortController(), t = setTimeout(() => c.abort(), delai); let r, texte;
  try {
    r = await fetch(API + chemin, { method: methode, headers: { Authorization: 'Basic ' + btoa('API_KEY:' + avec), Accept: 'application/json', ...(json ? { 'Content-Type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : corps, signal: c.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
    texte = await r.text();
  } catch { throw panne(navigator.onLine === false ? 'hors_ligne' : 'reseau'); } finally { clearTimeout(t); }
  if (r.status === 401 || r.status === 403) throw panne('cle_refusee', texte); if (r.status === 404) throw panne('introuvable', texte); if (r.status === 429) throw panne('trop'); if (r.status >= 500) throw panne('reseau', r.status); if (!r.ok) throw panne('erreur', r.status + ' ' + texte);
  if (!texte) return null; try { return JSON.parse(texte); } catch { throw panne('lecture'); }
}
/* La liste des champs allège la réponse. Si Intervals n'en veut pas, on redemande tout. */
async function liste(chemin, champs) {
  let r; try { r = await appel(chemin + '&fields=' + champs); } catch (x) { if (x.code !== 'erreur') throw x; r = await appel(chemin); }
  if (!Array.isArray(r)) throw panne('lecture'); return r.filter(x => x && typeof x === 'object');
}

/* ───────── Des réponses aux données de l'appli ───────── */
const TYPES = {
  Run: ['course', 'Course'], TrailRun: ['course', 'Trail'], VirtualRun: ['course', 'Course sur tapis'], Ride: ['velo', 'Vélo'], VirtualRide: ['velo', 'Home trainer'], GravelRide: ['velo', 'Gravel'], MountainBikeRide: ['velo', 'VTT'], TrackRide: ['velo', 'Piste'], Cyclocross: ['velo', 'Cyclo-cross'], EBikeRide: ['velo', 'Vélo électrique'], EMountainBikeRide: ['velo', 'VTT électrique'], Handcycle: ['velo', 'Handbike'],
  Swim: ['natation', 'Natation'], OpenWaterSwim: ['natation', 'Eau libre'], WeightTraining: ['muscu', 'Muscu'], Crossfit: ['muscu', 'CrossFit'], Elliptical: ['elliptique', 'Elliptique'], Workout: ['autre', 'Renforcement'], HighIntensityIntervalTraining: ['autre', 'HIIT'], Rowing: ['autre', 'Aviron'], VirtualRow: ['autre', 'Rameur'], Walk: ['autre', 'Marche'], Hike: ['autre', 'Randonnée'], Yoga: ['autre', 'Yoga'], Pilates: ['autre', 'Pilates'], NordicSki: ['autre', 'Ski de fond'], BackcountrySki: ['autre', 'Ski de rando'], Triathlon: ['autre', 'Triathlon'], Transition: ['autre', 'Transition']
};
const ROLES_I = { WARMUP: 'echauffement', COOLDOWN: 'retour' }; // le genre qu'Intervals donne lui-même à une activité
const RENFO = /muscu|renfo|force|gainage|circuit|strength/i, INTERIEUR = /^Virtual|^Elliptical|^WeightTraining|^Crossfit/;
const local = t => { const m = /^(\d{4}-\d\d-\d\d)(?:T(\d\d):(\d\d)(?::(\d\d))?)?/.exec(String(t || '')); return m ? { date: m[1], debut: m[2] == null ? null : +m[2] * 60 + +m[3], sec: +m[4] || 0 } : null; };
/* Une activité venue de Strava n'a que son heure : Strava interdit à Intervals de la transmettre. */
const muette = a => !a.type && (a.source === 'STRAVA' || a._note || !(a.moving_time > 0));
function lireActivites(l) {
  const vues = [], muettes = [];
  for (const a of l) {
    const t = local(a.start_date_local); if (!t || t.debut == null || a.id == null) continue; const id = String(a.id);
    if (muette(a)) { muettes.push({ id, date: t.date, debut: t.debut }); continue; }
    let [sport, genre] = TYPES[a.type] || ['autre', 'Séance']; const nom = String(a.name || ''); if (sport === 'autre' && a.type === 'Workout' && RENFO.test(nom)) { sport = 'muscu'; genre = 'Muscu'; }
    const bouge = (nb(a.moving_time) || 0) / 60, total = (nb(a.elapsed_time) || nb(a.moving_time) || 0) / 60, min = ['muscu', 'autre'].includes(sport) && bouge < total * 0.6 ? Math.min(total, 240) : bouge || total; if (!(min > 0)) continue;
    const w = plusque(a.icu_average_watts, 0) || plusque(a.average_watts, 0), rpe = nb(a.icu_rpe) || nb(a.perceived_exertion);
    vues.push({ id: 'a' + id, icu: id, strava: id, date: t.date, debut: t.debut, sec: t.sec, min, ecoule: Math.max(total, min), km: plusque(a.distance, 0) ? a.distance / 1000 : null, kcal: plusque(a.calories, 0), fc: plusque(a.average_heartrate, 0), sport, nom: genre, titre: nom === a.type || /^(?:Morning|Lunch|Afternoon|Evening|Night) /.test(nom) ? genre : nom, texte: String(a.description || ''), interieur: a.trainer === true || INTERIEUR.test(a.type || ''), statut: 'faite', source: 'intervals', heureSure: true,
      ...(w && sport === 'velo' ? { watts: w, np: plusque(a.icu_weighted_avg_watts, 0) } : {}), ...(rpe >= 1 && rpe <= 10 ? { ressenti: Math.round(rpe) } : {}), ...(a.feel >= 1 && a.feel <= 5 ? { sensation: Math.round(a.feel) } : {}), ...(ROLES_I[a.sub_type] ? { role: ROLES_I[a.sub_type] } : {}), sous: a.sub_type || '', sid: a.strava_id != null ? String(a.strava_id) : '', nomI: nom, lieA: a.paired_event_id != null ? String(a.paired_event_id) : '', ...(a.strength && Array.isArray(a.strength.exercises) ? { force: a.strength.exercises } : {}), fermee: a.source === 'STRAVA' });
  }
  return { vues: vues.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.debut - b.debut), muettes };
}
/* Les séries de muscu qu'Intervals reçoit d'une appli comme Hevy. Forme attendue par strava.js. */
const lireForce = l => l.flatMap(x => (x && Array.isArray(x.sets) ? x.sets : []).filter(s => s && s.type !== 'warmup' && (s.reps > 0 || s.seconds > 0)).map(s => ({ nom: String(x.name || ''), kg: plusque(s.kg, 0), r: plusque(s.reps, 0), s: s.reps > 0 ? null : plusque(s.seconds, 0), g: Array.isArray(x.muscles) ? x.muscles : [] })));
function lirePlan(l) {
  const cal = [], seances = [], vus = new Set();
  for (const e of l) {
    if (!/^(WORKOUT|RACE_[ABC])$/.test(e.category || '') || e.id == null || vus.has(e.id)) continue; vus.add(e.id); const t = local(e.start_date_local); if (!t) continue;
    let [sport, genre] = TYPES[e.type] || ['autre', 'Séance']; const nom = String(e.name || '').trim() || genre; if (sport === 'autre' && (e.type === 'Workout' || !e.type) && RENFO.test(nom)) sport = 'muscu'; const m = plusque(e.distance, 0) || plusque(e.distance_target, 0), s = plusque(e.moving_time, 0) || plusque(e.time_target, 0);
    cal.push({ date: t.date, nom, sport, plan: 'intervals', num: String(e.id), km: m ? m / 1000 : null, min: s ? s / 60 : null, charge: nb(e.icu_training_load), debut: t.debut > 0 ? t.debut : null }); // minuit : pas d'heure choisie
    seances.push({ date: t.date, nom, code: null, sections: [], description: String(e.description || ''), fait: false });
  }
  return { cal, plan: { nom: 'Ton calendrier', seances } };
}
/* Un mot pour l'appli, déposé dans le calendrier : une note nommée « Pour Fuel ». Claude s'en sert pour remplir la journée quand l'athlète la lui raconte. Elle est effacée une fois enregistrée. */
const enTexte = t => String(t || '').replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#39;|&apos;/g, '\'').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim().slice(0, 4000);
const lireMots = l => l.filter(e => e.category === 'NOTE' && e.id != null && /^pour fuel\b/i.test(String(e.name || '').trim()) && local(e.start_date_local)).map(e => ({ id: String(e.id), date: local(e.start_date_local).date, texte: enTexte(e.description) })).filter(m => m.texte);
const AGE = (n, auj) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(n || '')); if (!m) return null; const a = +auj.slice(0, 4) - +m[1] - (auj.slice(5, 10) < m[2] + '-' + m[3] ? 1 : 0); return a >= 10 && a <= 100 ? a : null; };
function lireAthlete(a, auj) {
  const h = nb(a.height), taille = !h ? null : h < 3 ? h * 100 : h < 9 ? h * 30.48 : h >= 100 && h <= 230 ? h : null, R = (Array.isArray(a.sportSettings) ? a.sportSettings : []).filter(x => x && Array.isArray(x.types)), pour = t => R.find(x => x.types.includes(t)) || {}, run = pour('Run'), nage = pour('Swim'), velo = pour('Ride');
  const v = nb(run.threshold_pace), n = nb(nage.threshold_pace), kg = plusque(a.icu_weight, 25) || plusque(a.weight, 25), ftp = plusque(velo.ftp, 40);
  /* VO2max estimée d'après le seuil, tenu à 88 % de VO2max chez l'athlète entraîné : 0,2 ml/kg par mètre en course, 10,8 par watt et par kilo à vélo (équations de l'ACSM). */
  const course = v > 2 && v < 7.5 ? (0.2 * v * 60 + 3.5) / 0.88 : null, vel = ftp && kg ? (10.8 * ftp / kg + 7) / 0.88 : null, estime = course || vel;
  return { profil: { ...(taille ? { taille: Math.round(taille) } : {}), ...(kg ? { poids: kg } : {}), ...(AGE(a.icu_date_of_birth, auj) ? { age: AGE(a.icu_date_of_birth, auj) } : {}), ...(/^[MF]$/i.test(a.sex || '') ? { sexe: /^f/i.test(a.sex) ? 'f' : 'h' } : {}) },
    forme: { ...(v > 2 && v < 7.5 ? { allureSeuil: 1000 / v } : {}), ...(n > 0.5 && n < 2.2 ? { seuilNage: Math.round(100 / n) } : {}), ...(ftp ? { ftp } : {}), ...(plusque(run.lthr, 80) ? { fcSeuil: run.lthr } : {}), ...(estime ? { vo2max: Math.round(Math.min(85, Math.max(30, estime)) * 10) / 10 } : {}) }, qui: { id: String(a.id || ''), nom: String(a.firstname || a.name || '').trim().slice(0, 40) } };
}
const duree = s => Math.floor(s / 3600) + ' h ' + String(Math.round(s % 3600 / 60)).padStart(2, '0');
function lireBien(l) {
  const poids = [], sante = {}; let vo2 = null;
  for (const w of l) { const j = String(w.id || '').slice(0, 10); if (!/^\d{4}-\d\d-\d\d$/.test(j)) continue; if (plusque(w.weight, 25)) poids.push({ j, kg: w.weight }); if (plusque(w.vo2max, 20) && (!vo2 || j > vo2.j)) vo2 = { j, v: w.vo2max }; if (w.steps > 0 || w.sleepSecs > 0) sante[j] = { pas: nb(w.steps), actives: null, sommeil: w.sleepSecs > 0 ? duree(w.sleepSecs) : null }; }
  return { poids: poids.sort((a, b) => a.j < b.j ? 1 : -1), sante, vo2max: vo2 && vo2.v };
}
/* Même moment, à peu près : c'est la même séance, vue par deux chemins. */
const commun = (a, b) => a.date === b.date && (a.sport === b.sport || a.sport === 'autre' || b.sport === 'autre') && Math.min(a.debut + a.min, b.debut + b.min) - Math.max(a.debut, b.debut) > 0.4 * Math.min(a.min, b.min);

/* ───────── Lecture, réserve et relecture ───────── */
/* nom : [chemin selon le jour, champs, fraîcheur]. La dernière réponse reste sur le téléphone : l'appli s'ouvre aussi sans réseau. */
const CHAMPS_A = 'id,start_date_local,type,name,description,strava_id,moving_time,elapsed_time,distance,calories,average_heartrate,icu_average_watts,icu_weighted_avg_watts,icu_rpe,perceived_exertion,feel,sub_type,paired_event_id,trainer,source,strength,_note';
const LECTURES = {
  athlete: [() => '/athlete/0', null, 12 * H], bien: [j => '/athlete/0/wellness?oldest=' + C.decaler(j, -365) + '&newest=' + j, 'id,weight,steps,sleepSecs,vo2max', 3 * H],
  recentes: [j => '/athlete/0/activities?oldest=' + C.decaler(j, -10) + '&newest=' + C.decaler(j, 1), CHAMPS_A, 4 * MIN], anciennes: [j => '/athlete/0/activities?oldest=' + C.decaler(j, -190) + '&newest=' + C.decaler(j, -11) + 'T23:59:59', CHAMPS_A, 5 * 24 * H],
  calendrier: [j => '/athlete/0/events?oldest=' + C.decaler(j, -7) + '&newest=' + C.decaler(j, 8), 'id,category,type,name,description,start_date_local,moving_time,distance,time_target,distance_target,icu_training_load', 2 * MIN]
};
let etat = null, maj = () => {}, brut = {}, importees = null, ignorees = new Set(), enCours = null, stubs = [], motsLus = new Set(), attentes = new Map();

/* Tout ce qui est connu, remis en ordre : Intervals d'abord, puis ce qui a été repris de la version Claude. */
function assembler() {
  const j = etat.auj, A = brut.recentes ? lireActivites(brut.recentes.v) : { vues: [], muettes: [] }, B = brut.anciennes ? lireActivites(brut.anciennes.v) : { vues: [], muettes: [] }, imp = (importees && importees.seances) || [];
  const vues = [...new Map(B.vues.concat(A.vues).map(a => [a.id, a])).values()].map(a => { const x = imp.find(y => commun(y, a)); return x ? { ...a, id: x.id, strava: x.strava || a.strava, texte: a.texte || x.texte || '', nom: a.nom === 'Séance' ? x.nom : a.nom } : a; });
  const reste = imp.filter(x => !vues.some(a => commun(a, x))).map(x => ({ ecoule: x.min, statut: 'faite', heureSure: true, source: 'import', ...x })), tout = vues.concat(reste).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.debut - b.debut), coupe = C.decaler(j, -10);
  etat.seances = tout.filter(a => a.date >= coupe); etat.anciennes = tout.filter(a => a.date < coupe && a.date >= C.decaler(j, -90)); etat.puissances = {};
  stubs = A.muettes.concat(B.muettes); const lues = new Set((etat.strava.recentes || []).map(x => x.id)); // ce que Strava envoie à Intervals sans le laisser lire ; relié à Strava, Fuel lit l'original (strava-tel.js)
  etat.muettes = stubs.filter(m => m.date >= coupe && !lues.has(m.id) && !ignorees.has(m.id) && !tout.some(a => a.date === m.date && a.min > 0 && m.debut >= a.debut - 25 && m.debut <= a.debut + Math.max(25, a.min * 0.6)));
  const Z = etat.strava, im = (importees && importees.muscu) || [], M = vues.concat(reste).filter(a => a.sport === 'muscu' && a.icu && !im.some(x => x.id === a.strava)); Z.series = { ...((importees && importees.series) || {}) };
  Z.muscu = M.map(a => { if (a.force) { const l = lireForce(a.force); if (l.length) Z.series[a.strava] = l; } return { id: a.strava, sid: a.sid || '', type: 'WeightTraining', sport: 'muscu', genre: 'Muscu', nom: a.titre || 'Muscu', texte: a.texte, date: a.date, debut: a.debut, sec: a.sec, min: a.min, ecoule: a.ecoule, km: null, kcal: a.kcal, effort: a.ressenti ?? null }; }).concat(im).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.debut - a.debut); Z.total = Z.muscu.length; Z.version++;
  if (brut.calendrier) { const p = lirePlan(brut.calendrier.v); etat.calendrier = p.cal; etat.plan = p.plan; } etat.mots = brut.calendrier ? lireMots(brut.calendrier.v).filter(m => !motsLus.has(m.id)) : [];
  const b = brut.bien ? lireBien(brut.bien.v) : { poids: [], sante: {} }, a = brut.athlete ? lireAthlete(brut.athlete.v, j) : { profil: {}, forme: {}, qui: null }; etat.poids = b.poids; etat.sante = b.sante; etat.profilCoros = { ...((importees && importees.profil) || {}), ...a.profil }; etat.forme = { ...((importees && importees.forme) || {}), ...a.forme, ...(b.vo2max ? { vo2max: b.vo2max } : {}) }; if (a.qui) qui = a.qui;
  for (const n in brut) etat.lus[n] = brut[n].t; Z.lus = { ...(brut.recentes || im.length ? { muscu: brut.recentes ? brut.recentes.t : importees.t } : {}), ...(Z.lus.recentes ? { recentes: Z.lus.recentes } : {}) }; Z.etat = etat.coros = cle || imp.length ? 'ouvert' : 'absent'; if (!brut.recentes && imp.length) etat.lus.recentes = importees.t;
}
async function lireUn(n) {
  const [chemin, champs] = LECTURES[n], j = etat.auj; try {
    const v = champs ? await liste(chemin(j), champs) : await appel(chemin(j)); if (!champs && (!v || typeof v !== 'object')) throw panne('lecture');
    brut[n] = { t: Date.now(), j, v: n === 'athlete' ? { id: v.id, firstname: v.firstname || v.name, sex: v.sex, height: v.height, icu_weight: v.icu_weight, weight: v.weight, icu_date_of_birth: v.icu_date_of_birth, sportSettings: (v.sportSettings || []).map(x => ({ types: x.types, ftp: x.ftp, threshold_pace: x.threshold_pace, lthr: x.lthr })) } : v };
    delete etat.erreurs[n]; S.ecrire('divers', 'intervals-' + n, brut[n]).catch(() => {}); return true;
  } catch (x) { etat.erreurs[n] = { code: x.code || 'lecture', message: x.message }; return false; }
}
/* force : tout relire. Sinon, seulement ce qui n'est plus frais, ou qui date d'un autre jour. */
function relire(force) {
  if (!cle) return Promise.resolve(false); if (enCours) return enCours;
  const l = Object.keys(LECTURES).filter(n => !brut[n] || brut[n].j !== etat.auj && n !== 'anciennes' && n !== 'athlete' || Date.now() - brut[n].t > (force && n !== 'anciennes' ? 0 : LECTURES[n][2])); if (!l.length) return Promise.resolve(true);
  return enCours = (async () => { const p = l.filter(n => n === 'recentes' || n === 'calendrier'), r = await Promise.all((p.length ? p : l).map(lireUn)); assembler(); maj(); const s = p.length ? l.filter(n => !p.includes(n)) : []; if (s.length && !(etat.erreurs.recentes && etat.erreurs.recentes.code === 'cle_refusee')) { r.push(...await Promise.all(s.map(lireUn))); assembler(); } maj(); balayer(); return r.every(Boolean); })().finally(() => { enCours = null; });
}

/* ───────── Clé ───────── */
/* Essaie une clé sans la garder. Rend { ok, nom } ou { ok: false, texte }. */
async function essayer(k) {
  k = nettoyer(k); if (k.length < 12) return { ok: false, texte: /^i?\d+$/i.test(k) ? 'Ça, c\'est ton numéro d\'athlète. La clé API est plus longue, avec des lettres et des chiffres.' : 'Cette clé paraît trop courte. Copie-la en entier.' };
  try { const a = await appel('/athlete/0', { avec: k }), x = lireAthlete(a || {}, etat.auj); return { ok: true, nom: x.qui.nom, cle: k }; } catch (x) { return { ok: false, code: x.code, texte: x.code === 'cle_refusee' ? 'Intervals refuse cette clé. Copie-la à nouveau, sans espace, ou refais-en une.' : x.message }; }
}
async function relier(k) { const r = await essayer(k); if (!r.ok) return r; cle = r.cle; await S.ecrire('divers', 'cle-intervals', { cle, t: Date.now() }); etat.erreurs = {}; etat.coros = 'attente'; etat.intervals = true; maj(); relire(true); return r; }
async function delier() { cle = qui = null; brut = {}; etat.erreurs = {}; etat.lus = {}; etat.intervals = false; etat.calendrier = []; etat.plan = null; await S.effacer('divers', 'cle-intervals'); for (const n in LECTURES) await S.effacer('divers', 'intervals-' + n); assembler(); maj(); }

/* ───────── Envoyer ───────── */
/* m : les totaux des repas, ou null. eau : ce qui a été bu, en ml, ou null. Le volume d'eau d'Intervals est en litres. */
const totaux = (date, m, eau = null) => appel('/athlete/0/wellness/' + date, { methode: 'PUT', json: { ...(m ? { kcalConsumed: Math.round(m.k), carbohydrates: Math.round(m.G), protein: Math.round(m.P), fatTotal: Math.round(m.L) } : {}), ...(eau != null ? { hydrationVolume: Math.round(eau / 10) / 100 } : {}) } });
/* Le poids au réveil, écrit ici. */
const poids = (date, kg) => appel('/athlete/0/wellness/' + date, { methode: 'PUT', json: { weight: kg } });
/* Relire chez Intervals ce qu'il a gardé : la seule preuve qu'un envoi est bien arrivé. */
const relireTotaux = (de, a) => liste('/athlete/0/wellness?oldest=' + de + '&newest=' + a, 'id,kcalConsumed,carbohydrates,protein,fatTotal,hydrationVolume,weight');
const relireRessentis = (de, a) => liste('/athlete/0/activities?oldest=' + de + '&newest=' + a + 'T23:59:59', 'id,start_date_local,name,icu_rpe,feel,sub_type,paired_event_id,carbs_ingested');
const activite = (id, champs) => appel('/activity/' + encodeURIComponent(id), { methode: 'PUT', json: champs });
async function deposer(fichier, nomFichier, titre) {
  const f = new FormData(); f.append('file', new Blob([fichier], { type: 'application/octet-stream' }), nomFichier); const r = await appel('/athlete/0/activities?name=' + encodeURIComponent(titre) + '&device_name=' + encodeURIComponent('Fuel Intervals'), { methode: 'POST', corps: f, delai: 60000 }), l = r && Array.isArray(r.activities) ? r.activities : []; return (l[0] && l[0].id) || (r && r.id) || null;
}

/* Une séance que la montre n'a pas enregistrée. */
const manuelle = x => appel('/athlete/0/activities/manual', { methode: 'POST', json: x });

/* Un mot lu : caché tout de suite, effacé du calendrier un peu après, le temps d'un « Annuler ». Rend de quoi le ramener. Sans réseau, il s'effacera à la relecture suivante. */
const garderLus = () => S.ecrire('divers', 'mots-lus', [...motsLus].slice(-100)).catch(() => {}), effacerMot = id => appel('/athlete/0/events/' + encodeURIComponent(id), { methode: 'DELETE' }).catch(() => {});
function motLu(id, delai = 11000) { motsLus.add(id); garderLus(); assembler(); maj(); clearTimeout(attentes.get(id)); attentes.set(id, setTimeout(() => { attentes.delete(id); effacerMot(id); }, delai)); return async () => { clearTimeout(attentes.get(id)); attentes.delete(id); motsLus.delete(id); await garderLus(); assembler(); maj(); }; }
const balayer = () => { if (brut.calendrier && Date.now() - brut.calendrier.t < 6e4) for (const m of lireMots(brut.calendrier.v)) if (motsLus.has(m.id) && !attentes.has(m.id)) effacerMot(m.id); };

/* ───────── À la place de Coros et de Strava ───────── */
D.coros = (e, m) => {
  etat = e; maj = m; etat.muettes = [];
  return {
    async ouvrir() {
      try { const k = await S.lire('divers', 'cle-intervals'); cle = (k && k.cle) || null; importees = await S.lire('divers', 'importees') || null; ignorees = new Set(await S.lire('divers', 'ignorees') || []); motsLus = new Set(await S.lire('divers', 'mots-lus') || []); if (cle) for (const n in LECTURES) { const r = await S.lire('divers', 'intervals-' + n); if (r && r.v) brut[n] = r; } } catch { /* sans réserve, on lit tout */ }
      etat.intervals = !!cle; try { assembler(); } catch { brut = {}; } maj(); relire(); return cle ? true : null;
    },
    relire: () => relire(true), changerJour: () => { assembler(); relire(); }, refus: () => etat.erreurs.recentes && etat.erreurs.recentes.code === 'cle_refusee' ? { code: 'cle_refusee', texte: TEXTES.cle_refusee } : null, intervals: async () => !!cle,
    envoyer: c => totaux(c.date, { k: c.calories_consumed, G: c.carbohydrates, P: c.protein, L: c.fat_total })
  };
};
D.strava = () => ({ ouvrir() {}, relire: () => relire(true), changerJour() {}, refus: () => null });
Object.assign(SRC, { montre: 'Intervals', muscu: 'Intervals', appli: 'Fuel Intervals', mobile: true, dicter: 'Parler', arreter: 'J\'ai fini',
  lien: id => /^\d+$/.test(id) ? '<a class="btn fin" href="https://www.strava.com/activities/' + id + '" target="_blank" rel="noopener">Voir dans Strava</a>' : /^i\d+$/.test(id) ? '<a class="btn fin" href="https://intervals.icu/activities/' + id + '" target="_blank" rel="noopener">Voir dans Intervals</a>' : '' });
racine.Intervals = { manuelle, motLu, lireMots, essayer, relier, delier, relire, totaux, poids, relireTotaux, relireRessentis, activite, deposer, panne, TEXTES, lireActivites, lirePlan, lireAthlete, lireBien, lireForce, commun, relie: () => !!cle, stubs: () => stubs, ranger: () => { try { assembler(); } catch { /* rien de lu encore */ } }, laCle: () => cle || '', qui: () => qui, frais: () => (brut.recentes && brut.recentes.t) || 0,
  async reprendre(x) { importees = x; if (x) await S.ecrire('divers', 'importees', x); else await S.effacer('divers', 'importees'); assembler(); maj(); }, importees: () => importees,
  async ignorer(id) { ignorees.add(id); await S.ecrire('divers', 'ignorees', [...ignorees].slice(-200)); assembler(); maj(); } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
