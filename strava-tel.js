/* strava-tel.js : lire ses natations dans Strava, sans serveur. Seulement sur le téléphone.
   Strava interdit à Intervals de transmettre ce qu'il lui envoie, mais laisse chacun lire ses propres séances avec sa propre clé. Il faut un abonnement Strava, et la clé ne sert qu'à ce compte.
   Ses règles (www.strava.com/legal/api_policy) : rien de gardé plus de 7 jours, rien transmis à d'autres, rien pour une IA. Ce qui est lu ici ne part donc ni vers Intervals, ni dans la boîte à retours. */
(function (racine) {
'use strict';
const S = racine.Socle, C = racine.Coros, PORTE = 'https://www.strava.com', API = PORTE + '/api/v3', MIN = 6e4, JOUR = 864e5, GARDE = 7 * JOUR - 3 * 36e5, FRAIS = 10 * MIN;
const TEXTES = { reseau: 'Strava ne répond pas. Réessaie dans un moment.', hors_ligne: 'Pas de réseau pour l\'instant.', trop: 'Trop de demandes à Strava. Réessaie dans un quart d\'heure.', lecture: 'Strava a répondu dans un format nouveau.', refus: 'Strava ne me laisse plus entrer. Relie-le à nouveau.',
  cle: 'Strava ne reconnaît pas ces deux valeurs. Recopie l\'ID client et le secret client.', code: 'Ce code a déjà servi, ou il est trop vieux. Touche « Autoriser » à nouveau.', droits: 'Il manque un accord : laisse les cases cochées chez Strava, puis recommence.', abonnement: 'Strava réserve cet accès à ses abonnés.' };
const panne = code => Object.assign(new Error(TEXTES[code]), { code });
/* acces : { id, secret, jeton, suite, fin }. nages : ce qui a été lu, avec l'heure de la lecture. */
let acces = null, nages = new Map(), lu = 0, neuves = 0, erreur = null, enCours = null, etat = null, maj = () => {};

async function demander(url, corps) {
  if (navigator.onLine === false) throw panne('hors_ligne'); let r, x = null;
  try { r = await fetch(url, { signal: AbortSignal.timeout(25000), ...(corps ? { method: 'POST', body: new URLSearchParams(corps) } : { headers: { Authorization: 'Bearer ' + acces.jeton } }) }); } catch { throw panne('reseau'); }
  try { x = await r.json(); } catch { /* dit plus bas */ } if (r.ok) { if (!x) throw panne('lecture'); return x; }
  const e = (x && Array.isArray(x.errors) && x.errors[0]) || {}; if (r.status === 429) throw panne('trop'); if (r.status >= 500) throw panne('reseau');
  throw panne(e.resource === 'Application' ? 'cle' : e.resource === 'AuthorizationCode' ? 'code' : /activity/.test(e.field || '') ? 'droits' : r.status === 402 || r.status === 403 ? 'abonnement' : r.status === 400 || r.status === 401 ? 'refus' : 'lecture');
}

/* ───────── Relier ───────── */
const retourVers = () => location.origin + location.pathname.replace(/index\.html$/, ''), domaine = () => location.hostname;
/* Les deux valeurs attendent ici le temps d'aller chercher l'accord, avec un mot tiré au sort pour reconnaître le retour. */
async function partir(id, secret) {
  id = String(id || '').replace(/\D/g, ''); secret = String(secret || '').replace(/[^0-9a-z]/gi, ''); const avant = await S.lire('divers', 'strava-attente').catch(() => null); if (avant && !secret && (!id || id === avant.id)) ({ id, secret } = avant); // une deuxième tentative : elles sont déjà là
  if (!/^\d{3,9}$/.test(id)) return { ok: false, champ: 'ts-id', texte: 'L\'ID client est un nombre, écrit en premier sur la page de Strava.' }; if (secret.length < 30) return { ok: false, champ: 'ts-secret', texte: 'Le secret client est une longue suite de lettres et de chiffres. Copie-le en entier.' };
  const mot = 'strava-' + [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); await S.ecrire('divers', 'strava-attente', { id, secret, mot, t: Date.now() });
  return { ok: true, url: PORTE + '/oauth/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: retourVers(), approval_prompt: 'auto', scope: 'read,activity:read_all', state: mot }) };
}
/* Le retour de Strava, dans l'adresse de la page ; ou le même, collé à la main. */
function lireRetour(t) {
  t = String(t || '').trim(); const k = t.indexOf('?'), q = new URLSearchParams(k >= 0 ? t.slice(k) : ''); if (q.get('code') || q.get('error')) return { code: q.get('code') || '', mot: q.get('state') || '', droits: q.get('scope'), refus: !!q.get('error') };
  return /^[0-9a-z]{20,80}$/i.test(t) ? { code: t, mot: '', droits: null, refus: false } : null;
}
const garder = async x => { acces = { ...acces, jeton: x.access_token, suite: x.refresh_token || acces.suite, fin: x.expires_at * 1000 }; await S.ecrire('divers', 'strava-acces', acces); };
/* main : collé par l'athlète. ailleurs : le retour s'est ouvert dans un navigateur qui n'a pas la demande (Safari, à côté de l'appli installée). */
async function finir(r, main) {
  const a = await S.lire('divers', 'strava-attente').catch(() => null); if (!a) return { ok: false, ailleurs: !main, texte: 'Commence par l\'étape 1 : l\'ID client et le secret client.' }; if (r.mot && r.mot !== a.mot) return { ok: false, ailleurs: !main, texte: TEXTES.code };
  if (r.refus || !r.code) return { ok: false, texte: 'Strava n\'a pas reçu ton accord. Touche « Autoriser » pour recommencer.' }; if (r.droits != null && !/activity:read/.test(r.droits)) return { ok: false, texte: TEXTES.droits };
  try { const x = await demander(API + '/oauth/token', { client_id: a.id, client_secret: a.secret, code: r.code, grant_type: 'authorization_code' }); acces = { id: a.id, secret: a.secret }; await garder(x); await S.effacer('divers', 'strava-attente'); nages = new Map(); lu = 0; const ok = await relire(true); return { ok: true, lue: ok, n: nages.size, texte: erreur ? erreur.message : '' }; } catch (e) { return { ok: false, code: e.code, texte: e.message || TEXTES.lecture }; }
}
async function delier() { acces = null; nages = new Map(); lu = 0; erreur = null; for (const k of ['strava-acces', 'strava-attente', 'strava-nages']) await S.effacer('divers', k); ranger(); }

/* ───────── Lire ───────── */
/* Une activité de Strava, dans la forme que strava.js donne déjà. La liste n'a pas la description : elle est dans le détail. */
function lire(d) {
  const x = racine.Strava.lireActivites({ activities: [{ id: d.id, name: d.name, description: d.description || '', sport_type: d.sport_type || d.type, start_local: String(d.start_date_local || '').slice(0, 19), summary: { swim_distance: d.distance || 0, moving_time: d.moving_time, elapsed_time: d.elapsed_time, total_calories: d.calories } }] }).liste[0];
  if (x && d.perceived_exertion >= 1 && d.perceived_exertion <= 10) x.ressenti = Math.round(d.perceived_exertion); return x;
}
/* Les natations des dix derniers jours, et ce qu'Intervals a reçu de Strava sans pouvoir le lire. Celles de ces deux jours-ci sont relues : la description s'écrit souvent après. */
function relire(force) {
  if (!acces) return Promise.resolve(false); if (enCours) return enCours; if (!force && Date.now() - lu < FRAIS) return Promise.resolve(true);
  return enCours = (async () => {
    try {
      if (acces.fin < Date.now() + 5 * MIN) await garder(await demander(API + '/oauth/token', { client_id: acces.id, client_secret: acces.secret, grant_type: 'refresh_token', refresh_token: acces.suite }));
      const l = await demander(API + '/athlete/activities?per_page=100&after=' + Math.floor((Date.now() - 10 * JOUR) / 1000)); if (!Array.isArray(l)) throw panne('lecture');
      const muettes = new Set(racine.Intervals.stubs().map(m => m.id)), N = new Map(), recent = C.decaler(etat.auj, -1);
      for (const a of l) { const id = String(a.id), v = nages.get(id); if ((a.sport_type || a.type) !== 'Swim' && !muettes.has(id)) continue; if (v && Date.now() - v.t < GARDE && String(a.start_date_local || '').slice(0, 10) < recent) { N.set(id, v); continue; } const x = lire(await demander(API + '/activities/' + encodeURIComponent(id))); if (x) N.set(id, { t: Date.now(), a: x }); }
      neuves = [...N.keys()].filter(k => !nages.has(k)).length; nages = N; lu = Date.now(); erreur = null; ranger(); await S.ecrire('divers', 'strava-nages', { lu, l: [...N] }).catch(() => {}); return true;
    } catch (e) { neuves = 0; erreur = { code: e.code || 'lecture', message: e.code ? e.message : TEXTES.lecture }; ranger(); return false; }
  })().finally(() => { enCours = null; });
}
function ranger() { if (!etat) return; etat.strava.recentes = [...nages.values()].map(v => v.a); if (acces && lu) etat.strava.lus.recentes = lu; else delete etat.strava.lus.recentes; racine.Intervals.ranger(); maj(); }
/* Au démarrage : ce qui a plus de 7 jours est jeté, le reste s'affiche même sans réseau. */
async function ouvrir(e, m) {
  etat = e; maj = m; try { acces = await S.lire('divers', 'strava-acces') || null; const r = acces && await S.lire('divers', 'strava-nages'); if (r && Array.isArray(r.l)) { nages = new Map(r.l.filter(([, v]) => v && v.a && Date.now() - v.t < GARDE)); lu = r.lu || 0; if (nages.size < r.l.length) await S.ecrire('divers', 'strava-nages', { lu, l: [...nages] }); } } catch { /* sans réserve, on relit */ }
  if (acces) { ranger(); relire(); }
}
/* L'accord revient dans l'adresse de la page : on le prend, et on le retire aussitôt de l'adresse. */
let retour = /[?&]state=strava-/.test(location.search) ? lireRetour(location.search) : null; if (retour) history.replaceState(null, '', location.pathname + '#profil');

racine.StravaTel = { ouvrir, attente: () => S.lire('divers', 'strava-attente').catch(() => null), partir, finir, lireRetour, relire, delier, domaine, retour: () => { const r = retour; retour = null; return r; }, relie: () => !!acces, erreur: () => erreur, lu: () => lu, neuves: () => neuves, nages: () => [...nages.values()].map(v => v.a) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
