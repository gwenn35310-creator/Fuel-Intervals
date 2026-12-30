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
  const strava = (racine.Donnees && racine.Donnees.SRC.mobile ? [] /* Strava ne permet pas de garder ses données */ : Z.recentes || []).filter(a => a.min >= 8 && !pris(a, coros)).map(a => f({ ...a, id: 's' + a.id, strava: a.id, nom: a.genre }));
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
/* Décompression écrite ici (RFC 1951 et 1952) : celle du navigateur manque aux vieux iPhone, et s'y bloque parfois sans rien dire. */
const BASE_L = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], PLUS_L = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const BASE_D = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], PLUS_D = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], ORDRE_C = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
function arbre(l) { const n = new Uint16Array(16), d = new Uint16Array(17), s = []; for (const x of l) n[x]++; n[0] = 0; for (let i = 1; i < 16; i++) d[i + 1] = d[i] + n[i]; l.forEach((x, i) => { if (x) s[d[x]++] = i; }); return { n, s }; }
const FIXE = [arbre([...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]), arbre(Array(30).fill(5))];
function gonfler(o) {
  if (o[0] !== 31 || o[1] !== 139 || o[2] !== 8) throw new Error('pas du gzip'); let p = 10; const f = o[3]; if (f & 4) p += 2 + o[p] + 256 * o[p + 1]; if (f & 8) while (o[p++]); if (f & 16) while (o[p++]); if (f & 2) p += 2;
  let r = new Uint8Array(o.length * 8), n = 0, b = 0, k = 0; const place = m => { if (n + m > r.length) { const q = new Uint8Array(Math.max(r.length * 2, n + m)); q.set(r); r = q; } };
  const bits = m => { while (k < m) { if (p >= o.length) throw new Error('coupé'); b |= o[p++] << k; k += 8; } const v = b & ((1 << m) - 1); b >>>= m; k -= m; return v; };
  const lire = a => { let c = 0, d = 0, i = 0; for (let l = 1; l < 16; l++) { c |= bits(1); const m = a.n[l]; if (c - m < d) return a.s[i + (c - d)]; i += m; d = (d + m) << 1; c <<= 1; } throw new Error('abîmé'); };
  for (let fin = 0; !fin;) {
    fin = bits(1); const t = bits(2); if (t === 3) throw new Error('abîmé');
    if (t === 0) { b = k = 0; const m = o[p] | o[p + 1] << 8; p += 4; if (p + m > o.length) throw new Error('coupé'); place(m); r.set(o.subarray(p, p + m), n); n += m; p += m; continue; }
    let L = FIXE[0], D = FIXE[1]; if (t === 2) { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, c = Array(19).fill(0); for (let i = 0; i < nc; i++) c[ORDRE_C[i]] = bits(3); const C = arbre(c), l = []; while (l.length < nl + nd) { const s = lire(C); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; for (let m = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); m--;) l.push(v); } } L = arbre(l.slice(0, nl)); D = arbre(l.slice(nl)); }
    for (;;) { const s = lire(L); if (s === 256) break; if (s < 256) { place(1); r[n++] = s; continue; } const m = BASE_L[s - 257] + bits(PLUS_L[s - 257]), d = lire(D), e = BASE_D[d] + bits(PLUS_D[d]); if (!(e <= n)) throw new Error('abîmé'); place(m); for (let i = 0; i < m; i++) { r[n] = r[n - e]; n++; } }
  }
  return r.subarray(0, n);
}
async function emballer(o) {
  const t = JSON.stringify(o); if (!('CompressionStream' in racine)) return t;
  const b = await flux(new TextEncoder().encode(t), new CompressionStream('gzip')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return 'FI1:' + btoa(s);
}
const OU = 'Ouvre Ravito dans Claude, va dans Profil et touche « Copier mes données ».';
const CHEMIN = /^(?:profil|(?:repas|seances|jours|produits|muscu)\/[A-Za-z0-9._:-]{1,120})$/, objet = x => x && typeof x === 'object' && !Array.isArray(x);
/* Rend les données, ou lève une erreur dont le message se lit tel quel. */
async function deballer(texte) {
  let t = String(texte || '').trim(), o; const i = t.indexOf('FI1:');
  try {
    if (i >= 0) { const s = atob(t.slice(i + 4).replace(/[^A-Za-z0-9+/=]/g, '')), b = Uint8Array.from(s, c => c.charCodeAt(0)); t = new TextDecoder().decode(gonfler(b)); }
    o = JSON.parse(t);
  } catch { throw new Error(i >= 0 ? 'Le texte est arrivé coupé. Copie-le à nouveau en entier.' : /^\S{8,80}$/.test(t) ? 'Ce que tu as copié ressemble à ta clé, pas à tes repas. ' + OU : 'Ce que tu as copié, ce ne sont pas tes repas. ' + OU); }
  if (!objet(o) || o.fuel !== 1 || !objet(o.docs)) throw new Error('Ce que tu as copié, ce ne sont pas tes repas. ' + OU);
  const docs = {}; for (const k in o.docs) if (CHEMIN.test(k) && objet(o.docs[k])) docs[k] = o.docs[k]; const h = objet(o.importees) ? o.importees : null, l = x => (Array.isArray(x) ? x : []).filter(objet);
  const seance = s => /^\d{4}-\d\d-\d\d$/.test(s.date || '') && s.debut >= 0 && s.min > 0 && typeof s.id === 'string';
  return { quand: String(o.quand || ''), docs, importees: h ? { t: +h.t || Date.now(), seances: l(h.seances).filter(seance), muscu: l(h.muscu).filter(seance), series: objet(h.series) ? h.series : {}, profil: objet(h.profil) ? h.profil : {}, forme: objet(h.forme) ? h.forme : {} } : null };
}
racine.Transfert = { rassembler, emballer, deballer, gonfler, GENRES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
