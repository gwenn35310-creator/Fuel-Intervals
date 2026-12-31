#!/usr/bin/env node
/* muscu.cjs : préparer une séance de muscu pour l'athlète. Elle va dans son calendrier Intervals ; Fuel la montre dans « Muscu », exercice par exercice, et il la note à partir d'elle.
   node outils/muscu.cjs --voir                                 les séances de muscu prévues, avec leur numéro
   node outils/muscu.cjs seance.txt                             montre ce que Fuel lira, sans rien envoyer
   node outils/muscu.cjs seance.txt --sur 123456 --envoyer      ajoute les exercices à une séance déjà prévue. Son texte à elle reste au-dessus
   node outils/muscu.cjs seance.txt --date AAAA-MM-JJ --heure 15:30 --min 75 --nom "Haut du corps" --envoyer     en crée une
   node outils/muscu.cjs --chercher "curl mar"                  le nom exact d'un exercice dans la liste de Fuel
   seance.txt, hors du dépôt, une ligne par exercice, sous des titres (Activation, Explosivité, Force, Accessoires, Prévention) :
     Force
     Squat : 1 x 5 @ 60 kg, 3 x 5 @ 90 kg
     Développé couché haltères : 3 x 8 @ 2 x 20 kg
     Planche latérale : 3 x 30 s / côté
   La clé n'est jamais ici : dans l'environnement « Fuel Intervals », le réseau l'ajoute lui-même. */
'use strict';
process.env.TZ = process.env.FUSEAU || 'Europe/Paris';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), RACINE = path.join(__dirname, '..'), BASE = process.env.ICU || 'https://intervals.icu/api/v1';
globalThis.window = globalThis; for (const f of ['moteur', 'coros', 'exos', 'exos-base', 'strava', 'muscu']) (0, eval)(fs.readFileSync(path.join(RACINE, f + '.js'), 'utf8'));
const X = globalThis.Exos, S = globalThis.Strava, M = globalThis.Muscu, dire = t => console.log(t), stop = t => { console.error(t); process.exit(1); }, args = process.argv.slice(2), a = k => args.includes(k), val = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }, jour = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
function appel(chemin, methode = 'GET', json) {
  const r = spawnSync('curl', ['-sS', '-m', '60', '-X', methode, '-w', '\n%{http_code}', '-H', 'Accept: application/json', ...(json ? ['-H', 'Content-Type: application/json', '--data-binary', '@-'] : []), BASE + chemin], { input: json ? JSON.stringify(json) : undefined, encoding: 'utf8', maxBuffer: 5e7 }), t = String(r.stdout || ''), n = t.lastIndexOf('\n'), code = +t.slice(n + 1), corps = t.slice(0, Math.max(0, n));
  if (!code) stop('Intervals n\'a pas répondu : ' + String(r.stderr || '').trim().slice(0, 300)); if (code === 401 || code === 403) stop('Intervals refuse la clé (' + code + ').'); if (code < 200 || code > 299) stop('Intervals a répondu ' + code + ' : ' + corps.slice(0, 300)); return corps ? JSON.parse(corps) : null;
}
if (a('--chercher')) { dire(X.chercher(val('--chercher') || '', { n: 12 }).map(e => e.nom + '  (' + (e.p.map(m => X.MUSCLES[m]).join(', ') || e.genre) + (e.z.length ? ' ; sollicite ' + e.z.map(z => M.ZONES[z]).join(', ') : '') + ')').join('\n') || 'Rien.'); process.exit(0); }
if (a('--voir')) { const l = appel('/athlete/0/events?oldest=' + jour(new Date()) + '&newest=' + jour(new Date(Date.now() + 15 * 864e5)) + '&category=WORKOUT').filter(e => e.type === 'WeightTraining'); for (const e of l) { const x = S.deTexte(e.description, true); dire(e.id + '  ' + e.start_date_local.slice(0, 16).replace('T', ' à ') + '  ' + e.name + ' : ' + (x.length >= 2 ? x.length + ' exercices' : 'pas d\'exercices, « ' + String(e.description || '').replace(/\s+/g, ' ').slice(0, 140) + ' »')); } if (!l.length) dire('Aucune muscu prévue.'); process.exit(0); }

const pris = new Set(['--date', '--heure', '--min', '--nom', '--sur', '--chercher'].map(k => args.indexOf(k)).filter(i => i >= 0).map(i => i + 1)), chemin = args.find((x, i) => !x.startsWith('--') && !pris.has(i)); if (!chemin) stop('Donne le fichier de la séance.'); if (!path.relative(RACINE, path.resolve(chemin)).startsWith('..')) stop('Ce fichier est dans le dépôt, qui est public. Écris-le ailleurs.');
const texte = fs.readFileSync(chemin, 'utf8').trim(), L = S.deTexte(texte), perdus = texte.split('\n').filter(l => / : ?\d/.test(l) && !S.deTexte(l).length); if (!L.length) stop('Je ne lis aucun exercice avec ses séries.');
const propre = M.ecrire(L), relu = S.deTexte(propre), zones = {}; for (const x of L) if (x.partie !== 'prep') for (const z of X.EXOS[x.cle].z) (zones[z] ||= []).push(X.EXOS[x.cle].nom.toLowerCase());
dire('Fuel lira :\n\n' + propre + '\n\n' + L.reduce((n, x) => n + x.sets.length, 0) + ' séries.'); for (const z in zones) dire('  sollicite ' + M.ZONES[z] + ' : ' + [...new Set(zones[z])].join(', ')); if (relu.length !== L.length) stop('Relue autrement : corrige les noms avec --chercher.'); if (perdus.length) stop('Pas compris :\n' + perdus.join('\n') + '\nCherche le nom avec --chercher.');
if (!a('--envoyer')) { dire('\nRien n\'est parti. Ajoute --envoyer.'); process.exit(0); }
const sur = val('--sur'); let e;
if (sur) { const v = appel('/athlete/0/events/' + sur); if (!v || v.type !== 'WeightTraining') stop('Ce numéro n\'est pas une muscu prévue.'); const lignes = String(v.description || '').split('\n'), i = lignes.findIndex((l, k) => /^\s*(\d\. )?(Activation|Explosivité|Force|Accessoires|Prévention)\s*$/.test(l) && /^\s*[•*-]/.test(lignes[k + 1] || '')), avant = (i < 0 ? lignes : lignes.slice(0, i)).join('\n').trim(); e = appel('/athlete/0/events/' + sur, 'PUT', { description: (avant ? avant + '\n\n' : '') + propre }); }
else { const d = val('--date') || jour(new Date()), h = val('--heure') || '18:00', min = +(val('--min') || 60); if (!/^\d{4}-\d\d-\d\d$/.test(d) || !/^\d\d:\d\d$/.test(h) || !(min > 0)) stop('Date, heure ou durée illisible.'); e = appel('/athlete/0/events', 'POST', { category: 'WORKOUT', type: 'WeightTraining', start_date_local: d + 'T' + h + ':00', name: val('--nom') || 'Muscu', moving_time: min * 60, description: propre }); }
const v = e && e.id && appel('/athlete/0/events/' + e.id), g = v ? S.deTexte(v.description, true) : []; if (g.length !== L.length) stop('Intervals n\'a pas gardé la séance comme prévu : va voir le calendrier.'); dire('\nC\'est dans son calendrier : « ' + v.name + ' », le ' + v.start_date_local.slice(0, 16).replace('T', ' à ') + ' (numéro ' + v.id + '). Fuel la montrera dans « Muscu ».');
