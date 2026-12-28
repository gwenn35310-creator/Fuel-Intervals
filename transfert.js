/* transfert.js : met toutes les données de l'athlète dans un texte à copier ou un fichier, et les relit.
   Sert à passer de la version Claude au téléphone, et à garder une sauvegarde. Aucune clé n'y entre jamais.
   Forme : « FI1: » suivi du JSON compressé, ou le JSON lui-même. */
(function (racine) {
'use strict';
const GENRES = { repas: 'repas', seances: 'reglagesSeances', jours: 'joursDoc', produits: 'mesProduits', muscu: 'corrections' };
const sansId = d => { const x = { ...d }; delete x.id; return x; }, r1 = x => typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : null;

/* Les séances que le téléphone ne pourra pas relire seul : celles de Coros et de Strava, sur 90 jours, et l'historique de muscu. */
function historique(etat) {
  const f = s => ({ id: s.id, date: s.date, debut: s.debut, min: r1(s.min), ...(s.ecoule ? { ecoule: r1(s.ecoule) } : {}), ...(s.km ? { km: r1(s.km) } : {}), ...(s.kcal ? { kcal: Math.round(s.kcal) } : {}), sport: s.sport, nom: s.nom, ...(s.strava ? { strava: s.strava } : {}), ...(s.texte && s.sport === 'natation' ? { texte: s.texte } : {}), ...(s.interieur ? { interieur: true } : {}) });
  const coros = [...etat.anciennes, ...etat.seances].filter(s => s.min >= 8).map(f), Z = etat.strava, pris = (a, l) => l.some(s => s.date === a.date && Math.min(s.debut + s.min, a.debut + a.min) - Math.max(s.debut, a.debut) > 0.4 * Math.min(s.min, a.min));
  const strava = (Z.recentes || []).filter(a => a.min >= 8 && !pris(a, coros)).map(a => f({ ...a, id: 's' + a.id, strava: a.id, nom: a.genre }));
  const muscu = (Z.muscu || []).map(a => ({ id: a.id, type: a.type, sport: a.sport, genre: a.genre, nom: a.nom, texte: a.texte, date: a.date, debut: a.debut, sec: a.sec, min: r1(a.min), ecoule: r1(a.ecoule), km: null, kcal: a.kcal, effort: a.effort ?? null })), series = {};
  for (const a of muscu) if (Z.series[a.id] && Z.series[a.id].length) series[a.id] = Z.series[a.id].map(s => ({ nom: s.nom, kg: r1(s.kg), r: s.r, s: s.s, g: s.g || [] }));
  return { seances: coros.concat(strava), muscu, series };
}
/* e : l'état de l'appli. importees : ce qui avait déjà été repris, pour une sauvegarde du téléphone. */
function rassembler(etat, importees) {
  const docs = {}; if (etat.reglages && Object.keys(etat.reglages).length) docs.profil = etat.reglages; for (const g in GENRES) for (const d of etat[GENRES[g]] || []) docs[g + '/' + d.id] = sansId(d);
  const h = importees === undefined ? { ...historique(etat), profil: { ...etat.profilCoros, ...(etat.poids && etat.poids.length ? { poids: etat.poids[0].kg } : {}) }, forme: etat.forme } : importees;
  return { fuel: 1, quand: new Date().toISOString(), docs, importees: h ? { t: Date.now(), ...h } : null };
}
const flux = async (octets, F) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(F)).arrayBuffer());
async function emballer(o) {
  const t = JSON.stringify(o); if (!('CompressionStream' in racine)) return t;
  const b = await flux(new TextEncoder().encode(t), new CompressionStream('gzip')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return 'FI1:' + btoa(s);
}
const OU = 'Ouvre Ravito dans Claude, va dans Profil et touche « Copier mes données ».';
const CHEMIN = /^(?:profil|(?:repas|seances|jours|produits|muscu)\/[A-Za-z0-9._:-]{1,120})$/, objet = x => x && typeof x === 'object' && !Array.isArray(x);
/* Rend les données, ou lève une erreur dont le message se lit tel quel. */
async function deballer(texte) {
  let t = String(texte || '').trim(), o; const i = t.indexOf('FI1:');
  if (i >= 0 && !('DecompressionStream' in racine)) throw new Error('Ton téléphone est trop ancien pour lire ce texte. Mets-le à jour, puis réessaie.');
  try {
    if (i >= 0) { const s = atob(t.slice(i + 4).replace(/[^A-Za-z0-9+/=]/g, '')), b = Uint8Array.from(s, c => c.charCodeAt(0)); t = new TextDecoder().decode(await flux(b, new DecompressionStream('gzip'))); }
    o = JSON.parse(t);
  } catch { throw new Error(i >= 0 ? 'Le texte est arrivé coupé. Copie-le à nouveau en entier.' : /^\S{8,80}$/.test(t) ? 'Ce que tu as copié ressemble à ta clé, pas à tes repas. ' + OU : 'Ce que tu as copié, ce ne sont pas tes repas. ' + OU); }
  if (!objet(o) || o.fuel !== 1 || !objet(o.docs)) throw new Error('Ce que tu as copié, ce ne sont pas tes repas. ' + OU);
  const docs = {}; for (const k in o.docs) if (CHEMIN.test(k) && objet(o.docs[k])) docs[k] = o.docs[k]; const h = objet(o.importees) ? o.importees : null, l = x => (Array.isArray(x) ? x : []).filter(objet);
  const seance = s => /^\d{4}-\d\d-\d\d$/.test(s.date || '') && s.debut >= 0 && s.min > 0 && typeof s.id === 'string';
  return { quand: String(o.quand || ''), docs, importees: h ? { t: +h.t || Date.now(), seances: l(h.seances).filter(seance), muscu: l(h.muscu).filter(seance), series: objet(h.series) ? h.series : {}, profil: objet(h.profil) ? h.profil : {}, forme: objet(h.forme) ? h.forme : {} } : null };
}
racine.Transfert = { rassembler, emballer, deballer, GENRES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
