/* socle.js : ce que le téléphone fournit à l'appli, sans serveur.
   Stockage (IndexedDB), dictée, voix, fichiers, brouillon. Les autres fichiers le demandent par window.claude.use(nom),
   comme dans la version Claude : ils n'ont pas à savoir où ils tournent. Rien ne sort du téléphone ici. */
(function (racine) {
'use strict';
const copie = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));

/* ───────── Base du téléphone ───────── */
/* docs : repas, séances, réglages. photos : images gardées. divers : clés, dernières réponses d'Intervals, brouillon. */
const MAGASINS = ['docs', 'photos', 'divers'];
let base = null;
const ouvrirBase = () => base || (base = new Promise((ok, ko) => {
  let r; try { r = racine.indexedDB.open('fuel-intervals', 1); } catch (x) { return ko(x); }
  r.onupgradeneeded = () => { for (const m of MAGASINS) if (!r.result.objectStoreNames.contains(m)) r.result.createObjectStore(m); };
  r.onsuccess = () => { const b = r.result; b.onclose = () => { base = null; }; b.onversionchange = () => { b.close(); base = null; }; ok(b); };
  r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('base occupée'));
}).catch(x => { base = null; throw x; }));
/* Safari perd parfois la connexion quand l'appli revient du fond : une seconde tentative la rouvre. */
async function transaction(magasin, mode, f, encore = true) {
  try {
    const b = await ouvrirBase();
    return await new Promise((ok, ko) => { const t = b.transaction(magasin, mode), q = f(t.objectStore(magasin)); t.oncomplete = () => ok(q ? q.result : undefined); t.onerror = t.onabort = () => ko(t.error || new Error('écriture refusée')); });
  } catch (x) { if (!encore || (x && x.name === 'QuotaExceededError')) throw x; base = null; return transaction(magasin, mode, f, false); }
}
const lire = (m, k) => transaction(m, 'readonly', s => s.get(k)), ecrire = (m, k, v) => transaction(m, 'readwrite', s => s.put(v, k)), effacer = (m, k) => transaction(m, 'readwrite', s => s.delete(k));
const plage = (m, a, b) => transaction(m, 'readonly', s => s.getAll(racine.IDBKeyRange.bound(a, b)));
const tout = m => transaction(m, 'readonly', s => s.getAll()), cles = m => transaction(m, 'readonly', s => s.getAllKeys()), vider = m => transaction(m, 'readwrite', s => s.clear());

/* ───────── Documents : la même forme que la base de la version Claude ───────── */
const docs = new Map(), abonnes = new Set(), META = { fromCache: false, hasPendingWrites: false };
let charge = null; const canal = 'BroadcastChannel' in racine ? new BroadcastChannel('fuel-intervals') : null;
const charger = () => charge || (charge = (async () => { const [k, v] = [await cles('docs'), await tout('docs')]; k.forEach((c, i) => docs.set(c, v[i])); })().catch(x => { charge = null; throw x; }));
const parent = p => p.slice(0, p.lastIndexOf('/')), nom = p => p.slice(p.lastIndexOf('/') + 1);
const photoDoc = p => ({ id: nom(p), exists: docs.has(p), data: () => copie(docs.get(p)), metadata: META });
const OPS = { '==': (a, b) => a === b, '>=': (a, b) => a >= b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '<': (a, b) => a < b };
const prevenir = p => { for (const a of [...abonnes]) if (a.vise(p)) Promise.resolve().then(() => abonnes.has(a) && a.dire()); };
const abonner = (vise, dire, rate) => { const a = { vise, dire }; abonnes.add(a); charger().then(() => abonnes.has(a) && dire(), x => { abonnes.delete(a); if (rate) rate({ code: 'unavailable', message: String(x && x.message || x) }); }); return () => abonnes.delete(a); };
const CODE = x => Object.assign(new Error(String(x && x.message || x)), { code: x && x.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable' });
async function mettre(p, v) { await charger(); const x = copie(v); try { await ecrire('docs', p, x); } catch (e) { throw CODE(e); } docs.set(p, x); prevenir(p); if (canal) canal.postMessage(p); }
async function oter(p) { await charger(); try { await effacer('docs', p); } catch (e) { throw CODE(e); } docs.delete(p); prevenir(p); if (canal) canal.postMessage(p); }
if (canal) canal.onmessage = async ({ data: p }) => { if (typeof p !== 'string') return; const v = await lire('docs', p).catch(() => undefined); if (v === undefined) docs.delete(p); else docs.set(p, v); prevenir(p); };
const db = {
  doc: p => ({ get: async () => { await charger(); return photoDoc(p); }, set: v => mettre(p, v), delete: () => oter(p), onSnapshot: (f, rate) => abonner(q => q === p, () => f(photoDoc(p)), rate) }),
  collection: c => { const req = filtres => { const l = () => [...docs.keys()].filter(p => parent(p) === c && filtres.every(([k, o, v]) => { const x = docs.get(p)[k]; return x !== undefined && OPS[o](x, v); })).sort().map(photoDoc);
    return { where: (k, o, v) => req([...filtres, [k, o, v]]), get: async () => { await charger(); return { docs: l(), metadata: META }; }, onSnapshot: (f, rate) => abonner(p => parent(p) === c, () => f({ docs: l(), metadata: META }), rate) }; }; return req([]); }
};

/* ───────── Dictée ───────── */
/* La reconnaissance du navigateur s'arrête à chaque silence : on la relance tant que l'athlète n'a pas touché « J'ai fini ». */
const APPLE = /iP(?:hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const CLAVIER = 'Touche le texte, puis le micro de ton clavier : tu parles, ça s\'écrit, c\'est pareil.';
const SOURD = { 'not-allowed': 'Le micro est bloqué pour l\'appli. ' + CLAVIER, 'service-not-allowed': 'Ton téléphone ne laisse pas l\'appli écouter. ' + CLAVIER, 'audio-capture': 'Je ne trouve pas de micro. ' + CLAVIER, network: 'Cette dictée a besoin de réseau. ' + CLAVIER, muet: 'Je n\'entends rien. ' + CLAVIER, 'language-not-supported': 'Ton téléphone ne sait pas écouter en français ici. ' + CLAVIER };
/* Certains téléphones renvoient à chaque fois la phrase depuis le début : le plus long morceau remplace alors le précédent. */
function phrase(resultats) {
  let t = ''; for (const r of resultats) { const x = String(r[0] && r[0].transcript || '').replace(/\s+/g, ' ').trim(); if (!x) continue; const a = t.toLowerCase(), b = x.toLowerCase(); t = !t || b.startsWith(a) ? x : a.endsWith(' ' + b) ? t : t + ' ' + x; } return t;
}
function dictee() {
  const R = racine.SpeechRecognition || racine.webkitSpeechRecognition; let rec = null, voulu = false, etat = 'idle', entendu = '', vides = 0, garde = null, muet = true; const f = {};
  const dire = s => { etat = s; if (f.etat) f.etat({ state: s }); }, vibrer = n => { try { navigator.vibrate && navigator.vibrate(n); } catch {} };
  const fin = () => { voulu = false; clearTimeout(garde); if (etat !== 'idle') { dire('idle'); vibrer(12); } };
  function lancer(ok, ko) {
    const r = rec = new R(); r.lang = 'fr-FR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = APPLE; entendu = ''; let erreur = null;
    r.onstart = () => { if (!voulu) return r.stop(); dire('listening'); if (ok) { vibrer(18); ok(); ok = ko = null; } clearTimeout(garde); garde = setTimeout(() => { if (rec === r && muet) { erreur = 'muet'; voulu = false; try { r.stop(); } catch {} } }, 9000); };
    r.onresult = e => { if (rec !== r) return; entendu = phrase(e.results); vides = 0; muet = false; clearTimeout(garde); if (f.partiel) f.partiel({ text: entendu }); };
    r.onerror = e => { if (!['no-speech', 'aborted'].includes(e.error)) { erreur = e.error; voulu = false; } };
    r.onend = () => {
      if (rec !== r) return; const t = entendu; entendu = ''; if (t && f.final) f.final({ text: t }); else if (!t) vides++;
      if (voulu && vides < 4) { setTimeout(() => { if (!voulu) { rec = null; return fin(); } try { lancer(ok, ko); } catch { rec = null; fin(); racine.dispatchEvent(new CustomEvent('sourd', { detail: SOURD['service-not-allowed'] })); } }, 60); return; }
      if (voulu && muet && !erreur) erreur = 'muet';
      rec = null; fin(); if (erreur) { if (racine.Retours) racine.Retours.noter('micro', { code: erreur }); const x = Object.assign(new Error(erreur), { code: 'refuse', texte: SOURD[erreur] || 'La dictée s\'est arrêtée. ' + CLAVIER }); if (ko) ko(x); else racine.dispatchEvent(new CustomEvent('sourd', { detail: x.texte })); } else if (ko) ko({ code: 'stopped' });
    };
    r.start(); if (etat === 'starting') { clearTimeout(garde); garde = setTimeout(() => { if (rec !== r || etat !== 'starting') return; voulu = false; lacher(r); if (racine.Retours) racine.Retours.noter('micro', { code: 'ne démarre pas' }); if (ko) ko(Object.assign(new Error('muet'), { code: 'refuse', texte: 'La dictée ne démarre pas. ' + CLAVIER })); }, 15000); }
  }
  /* Certains téléphones ne rendent pas la main après « J'ai fini » : on la reprend, et ce qui a été entendu reste. */
  function lacher(r) { if (rec !== r) return; const t = entendu; entendu = ''; rec = null; try { r.abort(); } catch {} if (t && f.final) f.final({ text: t }); fin(); }
  return !R ? null : {
    onFinal: g => { f.final = g; }, onPartial: g => { f.partiel = g; }, onState: g => { f.etat = g; }, active: () => etat !== 'idle',
    start: () => new Promise((ok, ko) => { if (etat !== 'idle') return ok(); voulu = true; vides = 0; muet = true; dire('starting'); try { lancer(ok, ko); } catch (x) { rec = null; fin(); ko(Object.assign(new Error('refuse'), { code: 'refuse', texte: SOURD['service-not-allowed'] })); } }),
    async stop() { voulu = false; clearTimeout(garde); const r = rec; if (!r) return fin(); try { r.stop(); } catch {} setTimeout(() => { if (rec === r && racine.Retours) racine.Retours.noter('micro', { code: 'ne s\'arrête pas' }); lacher(r); }, 1200); }
  };
}

/* ───────── Voix : les questions lues à haute voix ───────── */
const voix = 'speechSynthesis' in racine && racine.SpeechSynthesisUtterance ? {
  async speak(t) { const s = racine.speechSynthesis; s.cancel(); const u = new SpeechSynthesisUtterance(t), v = s.getVoices().filter(x => /^fr/i.test(x.lang)); u.lang = 'fr-FR'; u.voice = v.find(x => /FR/.test(x.lang) && x.localService) || v[0] || null; u.rate = 1.05; s.speak(u); },
  async stop() { racine.speechSynthesis.cancel(); }
} : null;

/* ───────── Fichiers : la feuille de partage du téléphone, sinon un téléchargement ───────── */
async function donner({ filename, data }) {
  const b = data instanceof Blob ? data : new Blob([data]), g = new File([b], filename, { type: b.type || 'application/octet-stream' });
  if (navigator.canShare && navigator.canShare({ files: [g] })) { try { await navigator.share({ files: [g], title: filename }); return; } catch (x) { if (x && x.name === 'AbortError') throw Object.assign(new Error('annulé'), { code: 'declined' }); } }
  const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}

/* ───────── Brouillon : le téléphone ferme les applis du fond ; ce qui était en cours de saisie revient ───────── */
let prendre = null; const jourDe = t => { const d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
const garder = () => { if (prendre) { try { return ecrire('divers', 'brouillon', { t: Date.now(), d: copie(prendre()) }).catch(() => {}); } catch {} } };
document.addEventListener('visibilitychange', () => { if (document.hidden) garder(); }); racine.addEventListener('pagehide', garder);
const hot = {
  snapshot: f => { prendre = f; },
  ready: cb => { lire('divers', 'brouillon').then(b => { if (!b || !b.d || Date.now() - b.t > 3 * 36e5) return cb(null); const d = b.d, u = d.ui || {}; if (jourDe(b.t) !== jourDe(Date.now())) { delete u.date; u.recit = null; d.recit = false; } cb(d); }, () => cb(null)); }
};

/* ───────── Ce que les autres fichiers demandent ───────── */
let ia = null; // posé par ia.js quand une clé Claude est enregistrée
const pieces = { db: async () => { await charger(); return db; }, user: async () => ({ id: async () => 'moi' }), dictation: async () => dictee(), tts: async () => voix, downloads: async () => ({ save: donner }), sample: async () => ia ? ia() : null };
racine.claude = { use: async n => pieces[n] ? pieces[n]() : null, hot };
racine.Socle = { lire, ecrire, effacer, tout, plage, cles, vider, donner, phrase, db, docs, charger, mettre, oter, brancherIA: f => { ia = f; }, APPLE, CLAVIER, installee: () => racine.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true };
})(typeof globalThis !== 'undefined' ? globalThis : window);
