#!/usr/bin/env node
/* seance.cjs : range dans Intervals une séance que Claude vient de lire (dans Strava) ou d'entendre. Fuel la lit ensuite tout seul.

   node outils/seance.cjs fiche.json             montre ce qui partirait, n'envoie rien
   node outils/seance.cjs fiche.json --envoyer   envoie, puis relit ce qu'Intervals a gardé
   node outils/seance.cjs --essai                vérifie seulement qu'Intervals répond

   fiche.json, à écrire hors du dépôt, car c'est une vraie séance :
   { "sport": "natation", "date": "2026-01-31", "debut": "18:00", "min": 50, "m": 2400, "bassin": 50, "nom": "Natation",
     "series": "300 souple, 6 x 100 au seuil en 1'30, 100 récup", "note": "bonnes sensations", "ressenti": 7, "sensation": 2, "deja": "strava" }
   series : réécrites dans les mots que nage.js comprend. note : ses mots à lui, sans chiffres. ressenti : 1 à 10. sensation : 1 (super) à 5 (mal).

   La clé n'est jamais ici. Dans l'environnement « Fuel Intervals », le réseau l'ajoute lui-même aux demandes vers intervals.icu. */
'use strict';
process.env.TZ = process.env.FUSEAU || 'Europe/Paris';
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const RACINE = path.join(__dirname, '..'), BASE = process.env.ICU || 'https://intervals.icu/api/v1'; globalThis.window = globalThis;
for (const f of ['moteur', 'nage']) (0, eval)(fs.readFileSync(path.join(RACINE, f + '.js'), 'utf8'));
const { Nage } = globalThis, dire = t => console.log(t), stop = t => { console.error(t); process.exit(1); };
const TYPES = { natation: 'Swim', velo: 'Ride', hometrainer: 'VirtualRide', vtt: 'MountainBikeRide', course: 'Run', tapis: 'VirtualRun', muscu: 'WeightTraining', elliptique: 'Elliptical', marche: 'Walk', rando: 'Hike' };

/* Par curl : il passe par le réseau de l'environnement, qui connaît la clé. */
function appel(chemin, { methode = 'GET', json, fichier, doux } = {}) {
  const rate = t => { if (!doux) stop(t); dire('\nJe n\'ai pas pu regarder si elle y est déjà. ' + t); return null; };
  const a = ['-sS', '-m', '60', '-X', methode, '-w', '\n%{http_code}', '-H', 'Accept: application/json']; if (json) a.push('-H', 'Content-Type: application/json', '--data-binary', '@-'); if (fichier) a.push('-F', 'file=@' + fichier + ';type=application/octet-stream');
  const r = spawnSync('curl', [...a, BASE + chemin], { input: json ? JSON.stringify(json) : undefined, encoding: 'utf8', maxBuffer: 5e7 }), t = String(r.stdout || ''), n = t.lastIndexOf('\n'), code = +t.slice(n + 1), corps = t.slice(0, Math.max(0, n));
  if (r.status !== 0 && !code) return rate('Intervals n\'a pas répondu : ' + String(r.stderr || '').trim().slice(0, 300));
  if (code === 401 || code === 403) return rate('Intervals refuse la clé (' + code + '). Dans l\'environnement, le secret d\'intervals.icu doit avoir l\'identifiant API_KEY, et la clé comme mot de passe.');
  if (code < 200 || code > 299) return rate('Intervals a répondu ' + code + ' : ' + corps.slice(0, 300)); try { return corps ? JSON.parse(corps) : null; } catch { return corps; }
}
const minutes = h => { const m = /^(\d{1,2})[:h](\d\d)/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null; };

const args = process.argv.slice(2), envoi = args.includes('--envoyer');
if (args.includes('--essai')) { const a = appel('/athlete/0'); dire('Intervals répond, clé acceptée' + (a && a.id ? '.' : ', réponse inattendue.')); process.exit(0); }
const chemin = args.find(x => !x.startsWith('--')); if (!chemin) stop('Donne la fiche : node outils/seance.cjs fiche.json [--envoyer]');
if (!path.relative(RACINE, path.resolve(chemin)).startsWith('..')) stop('Cette fiche est dans le dépôt, qui est public. Écris-la ailleurs.');
const x = JSON.parse(fs.readFileSync(chemin, 'utf8')), type = TYPES[x.sport], debut = minutes(x.debut);
if (!type) stop('Sport inconnu : ' + x.sport + '. Possibles : ' + Object.keys(TYPES).join(', ')); if (!/^\d{4}-\d\d-\d\d$/.test(x.date) || debut == null || !(x.min > 0)) stop('Il manque la date, l\'heure ou la durée.');
const lu = x.series ? Nage.lire(x.series) : null; if (x.series && !lu) stop('Je ne comprends pas ces séries. Réécris-les plus simplement.');
if (lu && x.m && Math.abs(lu.m / x.m - 1) > 0.02) stop('Les séries font ' + lu.m + ' m, la séance ' + x.m + ' m. Corrige avant d\'envoyer.');
const m = x.m || (lu ? lu.m : 0), iso = x.date + 'T' + String(Math.floor(debut / 60)).padStart(2, '0') + ':' + String(debut % 60).padStart(2, '0') + ':00', nom = x.nom || { natation: 'Natation', muscu: 'Muscu', course: 'Course', velo: 'Vélo' }[x.sport] || 'Séance';
const champs = { name: nom, description: [x.series, x.note].filter(Boolean).join('\n'), ...(x.ressenti >= 1 && x.ressenti <= 10 ? { icu_rpe: x.ressenti } : {}), ...(x.sensation >= 1 && x.sensation <= 5 ? { feel: x.sensation } : {}) };
dire(nom + ', le ' + x.date + ' à ' + x.debut + ', ' + x.min + ' min' + (m ? ', ' + m + ' m' : '')); if (lu) dire('  ' + Nage.dire(lu.series).join('\n  ')); if (champs.icu_rpe) dire('  ressenti ' + champs.icu_rpe + ' sur 10');

/* Déjà là, venue d'une montre ou d'un envoi précédent : on remplit ce qui manque, on ne double pas et on n'écrase rien. */
const jour = appel('/athlete/0/activities?oldest=' + x.date + '&newest=' + x.date + 'T23:59:59&fields=id,type,start_date_local,moving_time,elapsed_time,distance,name,source,description,icu_rpe,feel', { doux: !envoi }) || [], proche = a => Math.abs((minutes(String(a.start_date_local).slice(11, 16)) ?? -999) - debut) <= 40;
const meme = jour.find(a => a.type === type && a.source !== 'STRAVA' && proche(a)), strava = jour.find(a => (!a.type || a.source === 'STRAVA') && proche(a)); let id = meme && meme.id;
const resume = v => v.name + ', ' + String(v.start_date_local || '').replace('T', ' à ').slice(0, 18) + ', ' + Math.round((v.elapsed_time || v.moving_time || 0) / 60) + ' min' + (v.distance ? ', ' + Math.round(v.distance) + ' m' : '') + (v.icu_rpe ? ', ressenti ' + v.icu_rpe : '') + '.';
const DITS = { name: 'le nom', description: 'les séries', icu_rpe: 'le ressenti', feel: 'les sensations' }, aMettre = Object.fromEntries(Object.entries(champs).filter(([k, v]) => v && (!meme || meme[k] == null || meme[k] === ''))), reste = Object.keys(aMettre).map(k => DITS[k]);
if (meme) dire('\nDéjà dans Intervals : ' + resume(meme) + (reste.length ? ' Il y manque ' + reste.join(', ') + '.' : ' Rien à envoyer.')); if (meme && !reste.length) process.exit(0);
if (!envoi) { dire('\nRien n\'est parti. Ajoute --envoyer pour ' + (meme ? 'la compléter.' : 'l\'envoyer.')); process.exit(0); }
if (id) dire('Je la complète.');
else if (type === 'Swim' && lu) { // un vrai fichier, avec ses longueurs et ses repos : Intervals affiche les intervalles
  const [a, mo, j] = x.date.split('-').map(Number), D = Nage.derouler(lu.series, { seuil: x.seuil || 95, min: x.min, m: m || null }), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'seance-')), 'natation-' + x.date + '.fit');
  fs.writeFileSync(f, Buffer.from(Nage.fit({ debut: new Date(a, mo - 1, j, Math.floor(debut / 60), debut % 60), pas: D.pas, bassin: x.bassin || 50, kcal: x.kcal || 0 }))); const r = appel('/athlete/0/activities?name=' + encodeURIComponent(nom) + '&device_name=' + encodeURIComponent('Fuel Intervals'), { methode: 'POST', fichier: f }); fs.rmSync(path.dirname(f), { recursive: true });
  id = r && ((r.activities && r.activities[0] && r.activities[0].id) || r.id);
} else { const r = appel('/athlete/0/activities/manual', { methode: 'POST', json: { type, start_date_local: iso, moving_time: Math.round(x.min * 60), elapsed_time: Math.round(x.min * 60), ...(m ? { distance: m } : {}), name: nom, external_id: 'fuel-' + iso } }); id = r && r.id; }
if (!id) stop('Intervals n\'a pas donné de numéro : va voir la page Activités avant de recommencer.');
appel('/activity/' + encodeURIComponent(id), { methode: 'PUT', json: aMettre }); const v = appel('/activity/' + encodeURIComponent(id)) || {};
dire('Dans Intervals : ' + resume(v));
if (strava && !meme) dire('Attention : Strava l\'y a déjà mise aussi. Elle comptera deux fois dans la charge tant que Strava envoie ses activités à Intervals.');
