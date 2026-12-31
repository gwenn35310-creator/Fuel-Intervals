/* tel.js : ce que l'appli du téléphone a en plus. L'accueil, les clés, les photos gardées, l'envoi à Intervals,
   la sauvegarde, l'installation et les mises à jour. app.js prête ses outils par SRC.brancher. */
(function (racine) {
'use strict';
const S = racine.Socle, I = racine.Intervals, R = racine.StravaTel, IA = racine.IA, D = racine.Donnees, SRC = D.SRC, V = racine.Vues, C = racine.Coros, T = racine.Transfert, { esc } = racine.Graphes, { hhmm, heure, enMin, NOMS, ORDRE } = racine.Calcul;
const VERSION = (document.querySelector('meta[name=version]') || {}).content || '', $ = id => document.getElementById(id), BASE = 'data/users/moi/';
let L = null; // outils d'app.js
const dessin = d => '<svg class="picto" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' + d + '</svg>';
const PARTAGE = dessin('<path d="M12 14.5v-11M8.2 7L12 3.2 15.8 7M7 10.5H5.2v10h13.6v-10H17"/>'), PLUS = dessin('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>'), POINTS = dessin('<path d="M12 5.5v.01M12 12v.01M12 18.5v.01" stroke-width="3"/>');
const btn = (a, t, c = '', d = '') => '<button class="btn' + (c ? ' ' + c : '') + '" type="button" data-a="' + a + '"' + (d ? ' ' + d : '') + '>' + t + '</button>', carte = (t, b = '') => '<div class="question"><p>' + t + '</p>' + b + '</div>';
const octets = n => n > 1e6 ? V.nb(n / 1e6, 1) + ' Mo' : Math.max(1, Math.round(n / 1000)) + ' Ko', jourSeul = j => { const r = V.relatif(j, L.etat.auj); return r ? r.toLowerCase() : 'le ' + V.jourCourt(j); };
const Android = /Android/i.test(navigator.userAgent), mobile = Android || S.APPLE, RT = racine.Retours; SRC.retour = RT.noter; SRC.dicteeRetours = RT.dictee;
/* L'en-tête des retours : de quoi comprendre un bug sans voir le téléphone. Ni nom, ni poids, ni repas. */
function etatRetours() {
  const u = navigator.userAgent, os = /OS (\d+[_\d]*) like Mac/.exec(u) || /Android ([\d.]+)/.exec(u), nav = /(?:Version|Chrome)\/(\d+[.\d]*)/.exec(u), e = L.etat, t = I.frais(), non = Object.entries(envois.non || {}), er = Object.entries(e.erreurs || {}).filter(([, x]) => x).map(([k, x]) => k + ' (' + (x.code || x.message) + ')');
  return ['Version ' + VERSION + (S.installee() ? ', installée' : ', dans le navigateur') + '. ' + (S.APPLE ? 'iPhone ou iPad, iOS ' : Android ? 'Android ' : 'Autre appareil ') + (os ? os[1].replace(/_/g, '.') : '') + (nav ? ', navigateur ' + nav[1] : '') + ', écran ' + innerWidth + ' × ' + innerHeight + '. Réseau : ' + (navigator.onLine === false ? 'non' : 'oui') + '.',
    'Intervals : ' + (I.relie() ? 'relié' + (t ? ', lu ' + V.ilya(t) : '') + (e.reglages.envoi === false ? ', envoi coupé' : '') : 'pas relié') + (er.length ? '. Erreurs : ' + er.join(', ') : '') + '.',
    releve ? 'Relu dans Intervals ' + V.ilya(releve.t) + ' : ' + (releve.jours.map(j => V.jourCourt(j.d) + ', ' + (j.manque.length ? 'il manque ' + liste(j.manque) : 'tout y est')).concat(releve.seances.map(s => 'séance du ' + V.jourCourt(s.d) + (s.ok ? ' arrivé' : ' pas arrivé'))).join(' ; ') || 'rien de noté') + '.' : I.relie() ? 'Pas encore relu dans Intervals.' : '',
    non.length ? 'Refusé par Intervals : ' + non.map(([k, x]) => (k[0] === 'a' ? 'une séance' : k.slice(1)) + ' (' + x + ')').join(', ') + '.' : '',
    'IA : ' + (IA.chez() ? IA.chez() + ', ' + (IA.compte().jourDe === new Date().toISOString().slice(0, 10) ? IA.compte().jour || 0 : 0) + ' lectures aujourd\'hui' : 'aucune') + '. Dictée : ' + (racine.SpeechRecognition || racine.webkitSpeechRecognition ? 'oui' : 'non') + '. Questions à voix haute : ' + (document.getElementById('dr-voix').checked ? 'oui' : 'non') + '.'].filter(Boolean);
}

/* ───────── Messages de la page ───────── */
SRC.statut = e => {
  const t = I.frais(), x = e.erreurs.recentes; if (!I.relie()) return { classe: 'err', texte: 'Relier Intervals' }; if (x && x.code === 'cle_refusee') return { classe: 'err', texte: 'Clé refusée' };
  if (x) return { classe: t ? '' : 'err', texte: x.code === 'hors_ligne' ? 'Hors ligne' : 'Intervals ne répond pas' }; return t ? { classe: 'ok', texte: 'Intervals, ' + V.ilya(t) } : { classe: '', texte: 'Intervals…' };
};
SRC.mur = (e, sansPoids) => {
  if (!sansPoids) return null; const r = I.relie(), refus = r && [e.erreurs.athlete, e.erreurs.recentes].some(x => x && x.code === 'cle_refusee');
  if (refus) return { titre: 'Intervals refuse ta clé', texte: 'Refais-la dans ses réglages, puis colle la nouvelle ici. En attendant, tu peux écrire ton poids et noter tes repas.', boutons: btn('t-cle', 'Changer la clé', 'jaune') + '<a class="btn creux" href="#profil">Écrire mon poids</a>' };
  if (r && !e.lus.athlete && !e.erreurs.athlete) return { titre: 'Je lis tes séances', texte: 'Intervals répond en général en quelques secondes.', boutons: '' };
  return { titre: 'Indique ton poids pour commencer', texte: r ? 'Intervals ne le connaît pas, et toutes les cibles en dépendent.' : 'Toutes les cibles en dépendent. Relie Intervals et il arrive tout seul.', boutons: (r ? '' : btn('t-cle', 'Relier Intervals', 'jaune')) + '<a class="btn creux" href="#profil">Écrire mon poids</a>' };
};
SRC.murMuscu = e => e.strava.muscu.length ? null : { titre: 'Ta muscu arrivera ici', texte: I.relie() ? 'Je n\'ai pas encore vu de séance de muscu dans Intervals. Tu peux aussi reprendre l\'historique de la version Claude.' : 'Relie Intervals pour voir tes séances, ou reprends l\'historique de la version Claude.', actions: (I.relie() ? '' : btn('t-cle', 'Relier Intervals', 'jaune')) + btn('t-donnees', 'Reprendre mes données', 'creux') };
/* Strava interdit à Intervals de montrer ses séances : il n'en reste que l'heure. L'athlète dit laquelle c'était. */
SRC.muettes = d => L ? (L.etat.muettes || []).filter(m => m.date === d && !L.etat.reglagesSeances.some(s => s.date === d && s.debut != null && Math.abs(s.debut - m.debut) <= 40)) : [];
function questionMuette(m) {
  const J = L.K().jour(m.date), prevues = J.ecartees.concat(J.seances.filter(s => s.statut === 'aconfirmer')).filter(s => s.statut !== 'pasfaite').sort((a, b) => (b.sport === 'natation') - (a.sport === 'natation')).slice(0, 3), p = (v, t) => '<button class="puce" type="button" data-a="t-muette" data-id="' + esc(m.id) + '" data-v="' + esc(v) + '">' + esc(t) + '</button>';
  return '<div class="question demande"><p>Strava a envoyé une séance à ' + heure(m.debut) + ', sans me laisser la lire. C\'était quoi ?</p><div class="puces">' + prevues.map(s => p('plan:' + s.id, s.nom)).join('') + [['natation', 'Natation'], ['course', 'Course'], ['velo', 'Vélo'], ['muscu', 'Muscu'], ['autre', 'Autre']].filter(([k]) => !prevues.some(s => s.sport === k)).map(([k, t]) => p(k, t)).join('') + p('', 'Ignorer') + '</div>' + (R.relie() ? btn('t-strava-lire', 'Chercher dans Strava', 'creux') : btn('t-strava', 'Relier Strava pour la lire', 'fin')) + '</div>';
}
/* Un mot de Claude en attente (intervals.js) : il prend la place de la phrase du jour. */
SRC.mot = d => { const l = (L && L.etat.mots) || [], m = l.find(x => x.date === d) || (L && d === L.etat.auj && l[0]); return m ? { titre: 'Claude a noté ta journée' + (m.date === d ? '' : ', ' + jourSeul(m.date)), texte: 'Vérifie, puis enregistre.', boutons: btn('t-mot', 'Voir', 'jaune', 'data-id="' + esc(m.id) + '"') + btn('t-mot-non', 'Ignorer', 'creux', 'data-id="' + esc(m.id) + '"') } : null; };
SRC.motLu = id => I.motLu(id);
/* Sur une natation attendue et pas vue : aller la chercher tout de suite. */
SRC.chercherNage = s => s.sport === 'natation' && R.relie() ? btn('t-strava-lire', 'Chercher dans Strava', 'creux') : '';
SRC.avis = e => {
  if (!L) return ''; const d = L.ui().date, l = [], x = e.erreurs.recentes, t = I.frais();
  if (!I.relie()) l.push(carte('Relie Intervals pour voir tes séances et ton plan.', btn('t-cle', 'Relier', 'creux')));
  else if (x && x.code === 'cle_refusee') l.push(carte(I.TEXTES.cle_refusee, btn('t-cle', 'Changer la clé', 'creux')));
  else if (x) l.push(carte((x.code === 'hors_ligne' ? 'Pas de réseau.' : esc(x.message)) + (t ? ' Ces séances ont été lues ' + V.ilya(t) + '.' : ''), btn('actualiser', 'Réessayer', 'creux')));
  else if (e.erreurs.calendrier) l.push(carte('Ton plan n\'a pas pu être lu : des séances prévues peuvent manquer.', btn('actualiser', 'Réessayer', 'creux')));
  l.push(...SRC.muettes(d).map(questionMuette));
  return l.join('');
};
SRC.relire = async () => { if (!I.relie()) return ouvrirCle(); $('etat-coros').lastElementChild.textContent = 'Lecture…'; const [ok] = await Promise.all([I.relire(true), R.relire(true)]), x = L.etat.erreurs.recentes || L.etat.erreurs.calendrier; L.bulle(ok ? 'Séances et plan à jour' : x ? x.message : 'Une partie d\'Intervals n\'a pas répondu.'); envoyer(); };

/* ───────── Photos gardées sur le téléphone ───────── */
/* Une photo prise à midi sert le soir : elle rappelle ce qu'il y avait dans l'assiette. Gardées 90 jours. */
let photos = []; const adresses = new Map(), url = p => { if (!adresses.has(p.id)) adresses.set(p.id, URL.createObjectURL(p.blob)); return adresses.get(p.id); };
const duJour = (d, type) => photos.filter(p => p.date === d && !p.scan && (type === undefined || p.type === type)).sort((a, b) => a.hm < b.hm ? -1 : 1);
async function ouvrirPhotos() {
  try { const vieux = C.decaler(L.etat.auj, -90); for (const k of await S.cles('photos')) if (String(k) < vieux) await S.effacer('photos', k); photos = await S.plage('photos', C.decaler(L.etat.auj, -21), '9'); L.demander(); } catch { photos = []; }
}
function momentDe(m, date) { const J = L.K().jour(date), l = J.creneaux.map(c => [c.id, Math.abs(c.h - m)]).sort((a, b) => a[1] - b[1]); return l.length ? l[0][0] : 'dejeuner'; }
/* L'heure de la photo : maintenant si elle vient d'être prise, celle du fichier si elle sort de la galerie. */
const heurePhoto = (f, date) => { const d = new Date(f.lastModified || Date.now()), j = C.jourLocal(d), m = d.getHours() * 60 + d.getMinutes(); return j === date ? m : date === L.etat.auj ? L.etat.now : null; };
let rang = 0; /* Garde une photo avec son moment. Rend { photo, texte }. */
SRC.garder = async (f, { date, type, hm } = {}) => {
  let p; try { const m = enMin(hm) ?? heurePhoto(f, date), t = type && type !== 'pendant' && type !== 'boisson' ? type : m == null ? 'diner' : momentDe(m, date), blob = await IA.reduire(f, 1600, 0.82), h = m ?? L.K().H[t]; p = { id: date + '/' + Date.now().toString(36) + (rang++), date, hm: hhmm(h), type: t, blob, cree: Date.now() }; } catch { return { photo: null, texte: 'Cette image n\'est pas lisible. Essaie une photo JPEG.' }; }
  try { await S.ecrire('photos', p.id, p); photos.push(p); } catch (x) { if (x && x.name === 'QuotaExceededError') return { photo: p, texte: 'Il n\'y a plus de place sur ton téléphone pour garder la photo.' }; } L.demander();
  return { photo: p, texte: 'Photo gardée avec ton ' + NOMS[p.type].toLowerCase().replace(/^collation/, 'en-cas') + '. Dis ce qu\'il y a dedans.' + (IA.reliee() ? '' : ' Pour que l\'appli la lise toute seule, relie une IA gratuite dans ton profil.') };
};
SRC.photoPrise = async (fichiers, o) => { let g = null; for (const f of fichiers) g = await SRC.garder(f, o); return g ? g.texte : ''; };
/* Un produit scanné rejoint ses aliments, sous le numéro de son code-barres : la fois suivante, il est reconnu sans réseau. */
async function garderProduit({ ean, champs, sorte }) {
  const r = racine.Saisie.produit(Object.fromEntries(Object.entries(champs).filter(([, v]) => v != null && v !== ''))); if (r.erreur) return null; const id = ean ? 'ean-' + ean : 'a-' + Date.now().toString(36), d = { ...r.produit, ...(ean ? { ean } : {}), ...(sorte ? { sorte } : {}), maj: new Date().toISOString() }; if (!await L.ecrire('produits', id, d)) return null; return { src: 'perso', code: id, nom: d.nom, marque: d.marque, pe: { ...d, id } };
}
/* Une photo de code-barres a servi : elle n'a plus rien à rappeler. */
SRC.codeLu = p => { if (p.scan) return; p.scan = true; S.ecrire('photos', p.id, p).catch(() => {}); L.demander(); };
/* Regarde une photo : un code-barres d'abord, gratuit et sûr ; sinon l'IA reliée. Rend { genre } : produit, plat, incomplet, inconnu, rien ou muet. */
SRC.regarder = async (p, o = {}) => {
  const t0 = Date.now(), s = () => Math.round((Date.now() - t0) / 100) / 10; try { const r = await regarder1(p, o); if (r.genre === 'plat') RT.noter('photo', { vu: r.aliments.map(a => a.nom + ' ' + a.g).join(', '), phrase: o.texte, s: s() }); else if (r.genre === 'rien') RT.noter('photo', { probleme: 'rien reconnu', phrase: o.texte, s: s() }); else if (['inconnu', 'incomplet'].includes(r.genre) && r.ean) RT.noter('code', { ean: r.ean, probleme: r.genre === 'inconnu' ? 'pas dans Open Food Facts' : 'fiche incomplète' }); return r; }
  catch (x) { if (x && x.code !== 'cancelled') RT.noter('photo', { probleme: [x.code, x.message, x.detail].filter(Boolean).join(', '), s: s() }); throw x; }
};
const regarder1 = async (p, { texte = '', signal, dire } = {}) => {
  const vu = r => { SRC.codeLu(p); return r; };
  let ean = null, f = null; try { ean = await racine.Scan.code(p.blob); } catch { /* sans lecteur, l'IA essaie quand même */ }
  if (ean) { const connu = L.etat.mesProduits.find(x => x.ean === ean); if (connu) return vu({ genre: 'produit', id: connu.id }); if (dire) dire('Code-barres lu. Je cherche le produit…'); try { f = await racine.Scan.fiche(ean); } catch (x) { if (!IA.reliee()) throw x; } }
  if (!f && IA.reliee()) { const r = await IA.voir([p.blob], { texte, moment: NOMS[p.type] ? NOMS[p.type].toLowerCase() : '', signal, dire }); if (r.genre !== 'etiquette') return { ...r, f: IA.signe() }; f = { ean, champs: r.champs, sorte: racine.Scan.sorte(r.champs.nom), manque: [!r.champs.nom && 'nom', r.champs.G == null && 'G'].filter(Boolean) }; }
  if (!f) return { genre: ean ? 'inconnu' : 'muet', ean }; if (!f.manque.length) { const a = await garderProduit(f); if (a) return vu({ genre: 'produit', id: a.code, a, neuf: true }); } return { genre: 'incomplet', ...f };
};
/* Pour la fiche d'un produit : rend { ean, champs, manque, lu }, ou null. */
SRC.lireProduit = async (blob, signal) => {
  let ean = null; try { ean = await racine.Scan.code(blob); } catch {} if (ean) { const f = await racine.Scan.fiche(ean); if (f) return f; if (!IA.reliee()) throw Object.assign(new Error('Open Food Facts ne connaît pas ce code. Recopie l\'étiquette.'), { code: '' }); }
  if (!IA.reliee()) return null; const r = await IA.voir([blob], { signal }); return r.genre === 'etiquette' ? { ean, champs: r.champs, manque: r.champs.G == null ? ['G'] : [], lu: 'etiquette' } : null;
};
/* La consigne de l'IA a changé : elle ne se trompe plus pareil. Les trois dernières photos déjà lues et corrigées sont relues une fois, et ce qu'elle avait appris reste juste. */
async function reapprendre() {
  const f = IA.signe(), chez = IA.chez(); if (!f || navigator.onLine === false || await S.lire('divers', 'oeil-relu').catch(() => f) === f) return; let n = 0;
  const l = L.etat.repas.filter(r => r.oeil && r.oeil.f && r.oeil.f !== f && r.oeil.f.replace(/\d+$/, '') === chez && (r.items || []).some(i => i.oeil && !i.oeil.non && (!i.estime || i.oeil.ok))).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 3);
  if (l.length) await L.alim.completer().catch(() => {}); for (const r of l) {
    const p = duJour(r.date, r.type); if (p.length !== 1) continue; let x; try { x = await IA.voir([p[0].blob], { moment: NOMS[r.type] ? NOMS[r.type].toLowerCase() : '' }); } catch { return; } // occupée ou hors ligne : une autre fois
    const vus = x.genre === 'plat' ? racine.Noter.vusDe(x, L.alim, L.etat.mesProduits) : [], la = L.etat.repas.find(y => y.id === r.id), items = la && la.maj === r.maj && vus.length && racine.Oeil.relire(la.items, vus); if (items && await L.ecrire('repas', r.id, { ...L.nu(la), items, oeil: { ...la.oeil, f } })) n++;
  }
  await S.ecrire('divers', 'oeil-relu', f).catch(() => {}); if (n) L.bulle('J\'ai relu ' + (n > 1 ? 'tes ' + n + ' dernières photos corrigées' : 'ta dernière photo corrigée') + ' : la lecture vient de changer.');
}
const vignette = p => '<button class="photo" type="button" data-a="t-photo" data-id="' + esc(p.id) + '" aria-label="Photo de ' + heure(enMin(p.hm)) + ', ' + NOMS[p.type].toLowerCase() + '. Agrandir."><img src="' + url(p) + '" alt="" width="84" height="84"><span>' + heure(enMin(p.hm)) + '</span></button>';
SRC.photosDe = (d, type) => { const l = duJour(d, type); return l.length ? '<div class="photos">' + l.map(vignette).join('') + '</div>' : ''; };
SRC.memo = (el, d) => { const l = duJour(d); el.hidden = !l.length; const h = l.length ? '<p class="petit-titre">Tes photos du jour</p><div class="photos">' + l.map(vignette).join('') + '</div>' + (IA.reliee() ? '' : btn('t-ia', 'Les faire lire par une IA gratuite', 'fin')) : '', cle = l.map(p => p.id + p.type) + ' ' + IA.reliee(); if (el.dataset.h !== cle) { el.dataset.h = cle; el.innerHTML = h; } };
let vue = null; // photo ouverte en grand
function ouvrirPhoto(id) {
  vue = photos.find(p => p.id === id); if (!vue) return; $('tp-image').src = url(vue); $('tp-titre').textContent = NOMS[vue.type] + ', ' + heure(enMin(vue.hm));
  $('tp-type').innerHTML = ORDRE.map(t => '<option value="' + t + '"' + (t === vue.type ? ' selected' : '') + '>' + NOMS[t] + '</option>').join(''); $('tp-lire').hidden = !IA.reliee(); if (!$('d-photo').open) $('d-photo').showModal();
}
function lirePhoto() { const p = vue; if (!p) return; $('d-photo').close(); L.recit({ date: p.date }); L.relirePhoto(p); }
async function retirerPhoto() { const p = vue; if (!p) return; $('d-photo').close(); photos = photos.filter(x => x !== p); await S.effacer('photos', p.id); L.demander(); const m = $('dr-memo'); if ($('d-recit').open) SRC.memo(m, L.ui().recit.date); L.bulle('Photo supprimée', async () => { await S.ecrire('photos', p.id, p); photos.push(p); L.demander(); }); }
const AVANT = { petitdej: 'Au petit-déjeuner, ', collation: 'En collation, ', dejeuner: 'Au déjeuner, ', gouter: 'Au goûter, ', diner: 'Au dîner, ' };
function decrirePhoto() { const p = vue; if (!p) return; $('d-photo').close(); if (!$('d-recit').open) L.recit({ date: p.date }); const e = L.ui().recit, z = $('dr-texte'), t = (e.texte.trim() ? e.texte.trim() + ' ' : '') + AVANT[p.type]; e.ecrire = true; L.recitRendre(); z.value = t; z.dispatchEvent(new Event('input', { bubbles: true })); parler(); }

/* ───────── Parler ───────── */
/* Le micro ne démarre que sur un geste de l'athlète : le bouton de la feuille est touché dans la foulée. */
const parler = () => { const b = $('dr-micro'); if (!b.hidden && !b.classList.contains('ecoute')) b.click(); else if (b.hidden) $('dr-texte').focus(); };
const jourRacontable = () => { const u = L.ui(); return u.vue === 'jour' && u.date <= L.etat.auj ? u.date : L.etat.auj; };
racine.addEventListener('sourd', ev => { const t = ev.detail; for (const [d, i] of [['d-recit', 'dr-info'], ['d-nage', 'dn-info'], ['feuille', 'f-info'], ['d-muscu', 'dm-info']]) if ($(d) && $(d).open && $(i)) { $(i).hidden = false; $(i).textContent = t; return; } if (L) L.bulle(t); });

/* ───────── Envoi automatique à Intervals ───────── */
/* Totaux de repas dans le bien-être du jour ; ressenti et glucides pris pendant, dans l'activité. Un envoi raté repart plus tard. */
let envois = {}, minuterie = null, occupe = false, dernier = null, releve = null, controle = null; /* releve : ce qu'Intervals a répondu, jour par jour */ const RIEN = '0|0|0|0', permis = () => I.relie() && L.etat.reglages.envoi !== false;
const programmer = (ms = 3500) => { clearTimeout(minuterie); minuterie = setTimeout(envoyer, ms); };
SRC.ecrit = genre => { if (['repas', 'seances', 'jours'].includes(genre)) programmer(); };
/* Ce qui est parti pour un jour : les quatre totaux, puis l'eau s'il y en a. */
const somme4 = J => (J.note ? [J.mange.k, J.mange.G, J.mange.P, J.mange.L].map(Math.round).join('|') : RIEN) + (J.eau.bu ? '|' + J.eau.bu : '');
/* Ce qu'une activité reçoit : l'effort (icu_rpe), les sensations (feel), les glucides pris pendant, et, si l'athlète l'a dit, son rôle.
   Intervals a un genre pour l'échauffement et le retour au calme : il les affiche en petit et garde la séance prévue pour le vrai morceau. */
const SOUS = { echauffement: 'WARMUP', retour: 'COOLDOWN' };
function champsActivite(s) {
  const a = L.etat.reglagesSeances.find(x => x.id === s.id) || {}, c = {}, b = s.suit || {}, r = a.ressenti || b.ressenti, f = a.sensation || b.sensation; if (r > 0) c.icu_rpe = r; if (f > 0) c.feel = f; if (s.pendant.repas.length) c.carbs_ingested = Math.round(s.pendant.mange);
  const avant = envois['a' + s.icu] || '', genre = SOUS[a.role] || (/"sub_type":"(?:WARMUP|COOLDOWN)"/.test(avant) || a.role && /^(?:WARMUP|COOLDOWN)$/.test(s.sous || '') ? 'NONE' : ''); if (genre) c.sub_type = genre;
  if (a.role && a.role !== 'apart') { const n = racine.Roles.NOMS[a.role] || (s.prevue ? s.nom : ''), n0 = String(s.nomI || '').trim(); if (n && (!n0 || n0 === n || racine.Roles.banal(n0))) c.name = n; } // un nom que l'athlète a écrit reste
  return c;
}
/* La séance prévue doit être reliée au vrai morceau, pas à l'échauffement. Un essai par séance, relu ensuite : ce chemin-là n'est pas décrit dans la documentation d'Intervals. */
async function associer() {
  if (!permis()) return; for (let i = 0; i <= 7; i++) { const J = L.K().jour(C.decaler(L.etat.auj, -i)); for (const s of J.seances) {
    const n = s.role === 'seance' && s.icu && !s.fermee && s.prevue && s.prevue.num, p = n && L.etat.calendrier.some(x => x.num === n && x.plan === 'intervals') ? n : '', k = 'p' + s.icu; if (!p || envois[k] === p || s.lieA === p) continue;
    try { for (const x of J.seances) if (x !== s && x.icu && x.lieA === p) await I.activite(x.icu, { paired_event_id: null }); await I.activite(s.icu, { paired_event_id: +p }); const A = await I.relireRessentis(J.date, J.date), y = A.find(x => String(x.id) === String(s.icu)); if (!y || String(y.paired_event_id) !== p) RT.noter('intervals', { quoi: 'séance prévue pas reliée', detail: 'reçu ' + (y ? y.paired_event_id : 'rien') }); }
    catch (x) { if (['reseau', 'hors_ligne', 'trop'].includes(x.code)) return; RT.noter('intervals', { quoi: 'séance prévue pas reliée', code: x.code, detail: x.detail }); }
    envois[k] = p; await S.ecrire('divers', 'envois', envois).catch(() => {});
  } }
}
SRC.nageDouble = s => !s.icu && s.source !== 'strava' && I.stubs().some(m => m.date === s.date && Math.abs(m.debut - s.debut) <= 40);
/* Une natation racontée ici part toute seule dans Intervals, une fois. Pas si Strava l'y a déjà mise : elle compterait deux fois. */
async function envoyerNages() {
  if (!permis() || !L.natation) return; let n = 0;
  for (let i = 0; i <= 14; i++) { const d = C.decaler(L.etat.auj, -i), M0 = I.stubs().filter(m => m.date === d); for (const s of L.K().jour(d).seances) {
    const a = L.etat.reglagesSeances.find(x => x.id === s.id), k = 'n' + s.id; if (!a || !a.partir || s.sport !== 'natation' || s.icu || s.statut !== 'faite' || !s.series || envois[k] || M0.some(m => Math.abs(m.debut - s.debut) <= 40)) continue; if (Date.now() - a.partir < 9500) { programmer(10000); continue; } const y = L.natation(s, d); if (!y) continue;
    try { envois[k] = await I.deposer(y.f, y.nom + '.fit', s.nom || 'Natation') || '1'; n++; await S.ecrire('divers', 'envois', envois).catch(() => {}); } catch (x) { if (['reseau', 'hors_ligne', 'trop'].includes(x.code)) { programmer(90000); return; } envois[k] = 'refus'; RT.noter('intervals', { quoi: 'natation refusée', code: x.code, detail: x.detail }); }
  } }
  if (n) { L.bulle(n > 1 ? n + ' natations envoyées à Intervals' : 'Natation envoyée à Intervals'); I.relire(true); }
}
/* ───────── La muscu notée ici ───────── */
/* Son texte rejoint la séance de la montre, dans Intervals puis dans Strava. envoi : l'athlète a laissé la case cochée. Au-delà de deux jours sans trouver la séance dans Strava, on n'insiste plus. */
const court = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + t.length; };
const texteMuscu = d => { const T = racine.Muscu.ecrire(d.exos); return { T, s: court((d.nom || '') + '\n' + T) }; };
function muscuAEnvoyer() {
  const l = [], vieux = C.decaler(L.etat.auj, -14), C1 = L.muscu ? L.muscu().C : {};
  for (const a of L.etat.strava.muscu) {
    const d = C1[a.id]; if (!d || d.envoi !== true || !(d.exos || []).length || a.date < vieux) continue; if (Date.now() - Date.parse(d.maj || 0) < 9500) { programmer(10000); continue; } const { T, s } = texteMuscu(d), icu = /^i\d+$/.test(a.id);
    if (icu && envois['t' + a.id] !== s) l.push({ k: 't' + a.id, s, d: a.date, icu: a.id, c: { ...(d.nom ? { name: d.nom } : {}), description: T } });
    if (R.peutEcrire() && envois['v' + a.id] !== s) l.push({ k: 'v' + a.id, s, d: a.date, strava: { sid: icu ? a.sid : a.id, date: a.date, debut: a.debut, nom: d.nom || '', texte: T } });
  }
  return l;
}
SRC.ecrireMuscu = { ou: () => 'L\'écrire dans Intervals' + (R.peutEcrire() ? ' et dans Strava' : '') };
/* Où en est l'envoi, sous la séance. */
SRC.etatMuscu = s => {
  const d = L.muscu ? L.muscu().C[s.id] : null; if (s.attente) return '<p class="info">En attente de ta montre. Dès que sa séance arrive, le détail la rejoint.' + (s.date < L.etat.auj ? ' ' + btn('t-muscu-creer', 'Je ne l\'avais pas', 'fin', 'data-id="' + esc(s.id) + '"') : '') + '</p>'; if (!d || d.envoi !== true || !(d.exos || []).length) return '';
  const { s: e } = texteMuscu(d), i = envois['t' + s.id] === e && !(envois.non || {})['t' + s.id], v = envois['v' + s.id] === e && !(envois.non || {})['v' + s.id]; return '<p class="info etat-envoi">' + V.icone(i || v ? 'ok' : 'avenir') + (i && v ? 'Écrite dans Intervals et dans Strava.' : v ? 'Écrite dans Strava.' : i ? 'Écrite dans Intervals.' + (R.peutEcrire() ? ' Strava suit.' : '') : 'Elle part dans Intervals.') + '</p>';
};
/* Une fois une séance notée : Strava aussi ? Demandé une fois. */
SRC.avisMuscu = () => R.relie() && !R.peutEcrire() && !envois.sansStrava && Object.values(L && L.muscu ? L.muscu().C : {}).some(d => d.envoi === true) ? carte('Tes séances s\'écrivent dans Intervals. Dans Strava aussi ?', '<div class="rang">' + btn('t-strava-ecrire', 'Oui, autoriser') + btn('t-strava-sans', 'Non', 'creux') + '</div>') : '';

function aEnvoyer() {
  const l = []; if (!L || !L.K() || !permis()) return l;
  for (let i = 0; i <= 14; i++) { const d = C.decaler(L.etat.auj, -i), J = L.K().jour(d), s = somme4(J), k = 'j' + d, a = envois[k] || '', plein = a.split('|').slice(0, 4).some(x => +x > 0); if (J.note || J.eau.bu ? a !== s : a && a !== s) l.push({ k, s, d, m: J.note ? J.mange : plein ? { k: 0, G: 0, P: 0, L: 0 } : null, eau: J.eau.bu || (a.split('|').length > 4 ? 0 : null) }); if (J.poids && envois['w' + d] !== String(J.poids)) l.push({ k: 'w' + d, s: String(J.poids), d, kg: J.poids }); for (const x of J.seances) if (x.icu && !x.fermee && x.statut === 'faite') { const c = champsActivite(x), t = JSON.stringify(c); if (t !== '{}' && envois['a' + x.icu] !== t) l.push({ k: 'a' + x.icu, s: t, d, icu: x.icu, c }); } }
  return l.concat(muscuAEnvoyer());
}
async function envoyer() {
  if (occupe || !L) return; occupe = true; try { await envoyerNages(); } finally { occupe = false; } const l = aEnvoyer(); if (!l.length) { if (!releve && permis()) verifier().catch(() => {}); return; } /* rien à envoyer : on regarde une fois ce qui est déjà arrivé */ occupe = true; dernier = null;
  const N = envois.non = envois.non || {}; /* ce qu'Intervals a refusé : gardé à part, pour ne jamais dire « c'est arrivé » à tort */
  let apres = 0; try { for (const x of l) { if (x.strava) { try { await R.ecrire(x.strava); envois[x.k] = x.s; delete N[x.k]; } catch (e) { if (['reseau', 'hors_ligne', 'trop'].includes(e.code)) apres = 90000; else if (e.code === 'absente' && x.d >= C.decaler(L.etat.auj, -1)) apres = 6e5; else { envois[x.k] = x.s; N[x.k] = e.code; if (e.code !== 'droits') RT.noter('intervals', { quoi: 'muscu refusée par Strava', code: e.code }); else delete envois[x.k]; } } continue; }
    try { x.icu ? await I.activite(x.icu, x.c) : x.kg ? await I.poids(x.d, x.kg) : await I.totaux(x.d, x.m, x.eau); envois[x.k] = x.s; envois.t = Date.now(); delete N[x.k]; } catch (e) { dernier = e; if (!['reseau', 'hors_ligne', 'trop'].includes(e.code)) RT.noter('intervals', { quoi: x.icu ? 'séance refusée' : x.kg ? 'poids refusé' : 'totaux du ' + x.d + ' refusés', code: e.code, detail: e.detail }); if (!['erreur', 'introuvable'].includes(e.code)) break; envois[x.k] = x.s; N[x.k] = 'tout'; if (!x.icu && x.m && x.eau != null) try { await I.totaux(x.d, x.m, null); N[x.k] = 'eau'; dernier = null; } catch {} } } await S.ecrire('divers', 'envois', envois).catch(() => {}); } finally { occupe = false; L.demander(); }
  if (l.some(x => envois[x.k] === x.s)) { verifier().catch(() => {}); associer().catch(() => {}); }
  if (dernier && ['reseau', 'trop'].includes(dernier.code)) programmer(90000); else if (apres) programmer(apres);
}
/* Relit 15 jours chez Intervals et compare, chiffre par chiffre, avec ce qui est noté ici. Rend les jours et les séances, chacun avec ce qui manque. */
const LUS = [['k', 'kcalConsumed', 'les calories', 1.5], ['G', 'carbohydrates', 'les glucides', 1.5], ['P', 'protein', 'les protéines', 1.5], ['L', 'fatTotal', 'les lipides', 1.5]];
function verifier() {
  if (controle) return controle; if (!L || !L.K() || !I.relie()) return Promise.resolve(null);
  return controle = (async () => {
    const a = L.etat.auj, de = C.decaler(a, -14), [W, A] = await Promise.all([I.relireTotaux(de, a), I.relireRessentis(de, a).catch(() => null)]), jours = [], seances = [];
    for (let i = 0; i <= 14; i++) {
      const d = C.decaler(a, -i), J = L.K().jour(d); if (!J.note && !J.eau.bu && !J.poids) continue; const w = W.find(x => String(x.id || '').slice(0, 10) === d) || {}, manque = [];
      if (J.note) for (const [c, champ, nom, ecart] of LUS) if (!(Math.abs((w[champ] ?? -99) - Math.round(J.mange[c])) <= ecart)) manque.push(nom); if (J.eau.bu && !(Math.abs((w.hydrationVolume ?? -9) - J.eau.bu / 1000) <= 0.02)) manque.push('l\'eau'); if (J.poids && !(Math.abs((w.weight ?? -9) - J.poids) <= 0.06)) manque.push('ton poids');
      jours.push({ d, manque, k: w.kcalConsumed, G: w.carbohydrates, eau: w.hydrationVolume, kg: J.poids ? w.weight : 0, s: somme4(J) });
    }
    if (A) for (let i = 0; i <= 14; i++) for (const s of L.K().jour(C.decaler(a, -i)).seances) if (s.icu && !s.fermee && s.statut === 'faite') { const c = champsActivite(s), v = A.find(x => String(x.id) === String(s.icu)); if ((c.icu_rpe || c.feel || c.sub_type) && v) seances.push({ d: s.date || C.decaler(a, -i), nom: s.nom, r: c.icu_rpe || 0, f: c.feel || 0, ok: (!c.icu_rpe || Math.round(v.icu_rpe || 0) === c.icu_rpe) && (!c.feel || Math.round(v.feel || 0) === c.feel) && (!c.sub_type || (v.sub_type || 'NONE') === c.sub_type), icu: s.icu }); }
    releve = { t: Date.now(), jours, seances }; L.demander(); return releve;
  })().finally(() => { controle = null; });
}
/* Ce qui n'est pas arrivé repart, puis tout est relu. */
async function verifierEtRenvoyer() {
  if (!I.relie()) return ouvrirCle(); L.bulle('Je relis ton compte Intervals…'); let r; try { r = await verifier(); } catch (x) { return L.bulle(x.message); } if (!r) return;
  const rate = r.jours.filter(j => j.manque.length).map(j => 'j' + j.d).concat(r.seances.filter(s => !s.ok).map(s => 'a' + s.icu)); if (rate.length && permis()) { for (const k of rate) { delete envois[k]; if (k[0] === 'j') delete envois['w' + k.slice(1)]; } await envoyer(); if (controle) await controle.catch(() => {}); r = releve; }
  const reste = r.jours.filter(j => j.manque.length).length + r.seances.filter(s => !s.ok).length; L.bulle(!r.jours.length && !r.seances.length ? 'Rien de noté ces 15 derniers jours : il n\'y a rien à vérifier.' : reste ? 'Il manque encore quelque chose. Regarde le détail dans ton profil.' : 'Tout est bien arrivé dans Intervals');
}
const lu = j => [j.k > 0 ? V.nb(j.k) + ' kcal' : '', j.G > 0 ? V.nb(j.G) + ' g de glucides' : '', j.eau > 0 ? V.bus(j.eau * 1000) + ' L d\'eau' : '', j.kg > 0 ? racine.Pesees.kg(j.kg) + ' kg' : ''].filter(Boolean).join(', ');
const liste = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
function bilanVerif() {
  if (!releve) return ''; const { jours: j, seances: s, t } = releve, ligne = (ok, titre, texte) => '<li>' + V.icone(ok ? 'ok' : 'manque') + '<span><b>' + titre + '</b> ' + texte + '</span></li>'; if (!j.length && !s.length) return '<p class="info">Rien de noté ces 15 derniers jours.</p>';
  return '<p class="petit-titre">Relu dans Intervals ' + V.ilya(t) + '</p><ul class="verif">' + j.map(x => ligne(!x.manque.length, V.maj(V.jourCourt(x.d)), x.manque.length ? 'il manque ' + liste(x.manque) : lu(x))).join('') + s.map(x => ligne(x.ok, V.maj(V.jourCourt(x.d)), esc(x.nom.toLowerCase()) + (x.r ? ', ressenti ' + x.r : '') + (x.f ? ', ' + racine.Roles.DITES[x.f] : '') + (x.ok ? '' : ' : pas arrivé'))).join('') + '</ul><p class="info">Dans Intervals, ce sont les totaux du jour, pas chaque repas : page Calendar, menu Options, puis Wellness.</p>';
}
SRC.envoi = J => {
  const copie = btn('copier', 'Copier', 'fin'); if (!I.relie()) return '<div class="rang">' + btn('t-cle', 'Relier Intervals') + copie + '</div>'; if (L && L.etat.reglages.envoi === false) return '<div class="rang"><p class="info">L\'envoi à Intervals est coupé dans ton profil.</p>' + copie + '</div>'; if (!J.note && !J.eau.bu) return '';
  const s = somme4(J), fait = envois['j' + J.date] === s, non = fait && (envois.non || {})['j' + J.date], x = fait && releve && releve.jours.find(y => y.d === J.date && y.s === s), sur = x && !x.manque.length; return '<div class="rang"><p class="info etat-envoi">' + V.icone(fait && !non && !(x && !sur) ? 'ok' : 'avenir') + (non ? 'Intervals a refusé ' + (non === 'eau' ? 'l\'eau de ce jour. Le reste y est.' : 'les totaux de ce jour.') : sur ? 'Relu dans Intervals : ' + lu(x) + '.' : x ? 'Envoyé, mais il manque ' + liste(x.manque) + ' dans Intervals.' : fait ? 'Tes totaux du jour sont partis vers Intervals.' : occupe ? 'Envoi à Intervals…' : dernier ? esc(dernier.message) + ' L\'envoi repartira tout seul.' : 'Envoi à Intervals dans un instant.') + '</p>' + copie + '</div>';
};
/* Une natation racontée devient une vraie activité dans Intervals, avec ses longueurs et ses repos. */
SRC.envoyerNage = async ({ fit, zip, nom, seance }) => {
  if (!I.relie()) { try { await S.donner({ filename: nom + '.zip', data: new Blob([zip()], { type: 'application/zip' }) }); return { ok: true, texte: 'Fichier prêt : importe-le dans Intervals, page Activités' }; } catch { return { ok: false, texte: 'Relie d\'abord Intervals dans ton profil.' }; } }
  const k = 'n' + seance.id; if (envois[k] && !racine.confirm('Cette natation est déjà partie dans Intervals. L\'envoyer à nouveau ? Il faudra supprimer l\'ancienne là-bas.')) return { ok: true, texte: 'Déjà dans Intervals' }; L.bulle('Envoi de ta natation…');
  try { const id = await I.deposer(fit, nom + '.fit', seance.nom && seance.nom !== 'Natation' ? seance.nom : 'Natation'); envois[k] = id || '1'; await S.ecrire('divers', 'envois', envois).catch(() => {}); I.relire(true); return { ok: true, texte: 'Natation envoyée. Vérifie-la dans Intervals.' }; } catch (e) { return { ok: false, texte: e.message + (e.code === 'erreur' && e.detail ? ' ' + e.detail.slice(0, 120) : '') }; }
};

/* ───────── Clé Intervals ───────── */
/* Donner l'accès à Claude sans rien retaper : l'appli a déjà la bonne clé. Elle ne s'affiche jamais. */
const AVIS_CLE = 'Colle-la seulement dans le formulaire sécurisé, jamais dans une conversation.';
async function donner(t, ok, ou = 'tl-info') { let fait = false; try { if (t) { await navigator.clipboard.writeText(t); fait = true; } } catch { /* refusé par le navigateur */ } $(ou).textContent = fait ? ok : 'La copie est bloquée ici. Ouvre Fuel depuis son icône et réessaie.'; }
const INFO_CLE = 'Elle reste sur ce téléphone. L\'appli s\'en sert pour lire tes séances, ton plan et ton poids, et pour y ranger tes repas.';
/* Strava : trois étapes, une seule fois. Le retour peut s'ouvrir dans Safari, à côté de l'appli : il donne alors un code à recopier ici. */
function ouvrirStrava(texte = '', ecrire = false) { $('d-strava').classList.toggle('ecrire', ecrire); $('ts-titre').textContent = ecrire ? 'Écrire dans Strava' : 'Relier Strava'; for (const k of ['ts-id', 'ts-secret', 'ts-code']) $(k).value = ''; $('ts-info').textContent = texte; $('ts-retour').open = false; $('ts-safari').hidden = !(S.APPLE && S.installee()); $('ts-secret').placeholder = ''; R.attente().then(a => { if (a && !$('ts-id').value) { $('ts-id').value = a.id; $('ts-secret').placeholder = 'Déjà noté'; } }); if (!$('d-strava').open) $('d-strava').showModal(); $('d-strava').querySelector('.d-corps').scrollTop = 0; }
const direStrava = x => L.bulle(x.demandait ? (x.ecrit ? 'C\'est bon : tes séances de muscu s\'écriront aussi dans Strava' : 'Strava reste relié, mais sans le droit d\'écrire') : !x.lue ? 'Strava est relié. ' + x.texte : x.n ? 'Strava est relié : ' + x.n + ' natation' + (x.n > 1 ? 's lues' : ' lue') : 'Strava est relié. Pas de natation ces dix derniers jours.');
const versStrava = () => $('d-strava').classList.contains('ecrire') ? R.partirEcrire() : R.partir($('ts-id').value, $('ts-secret').value);
async function retourStrava(r) { const x = await R.finir(r); if (x.ok) return direStrava(x); if (x.ailleurs && r.code) { $('tk-code').value = r.code; return $('d-strava-code').showModal(); } ouvrirStrava(x.texte, !!(await R.attente() || {}).ecrire); }
function ouvrirCle() { $('tc-cle').value = ''; $('tc-info').textContent = INFO_CLE; $('tc-delier').hidden = !I.relie(); double('tc-cle'); if (!$('d-cle').open) $('d-cle').showModal(); }
async function validerCle(champ, info, bouton) {
  if (!await rempli(champ, info)) return false; const k = $(champ).value.trim(), b = $(bouton); b.disabled = true; b.textContent = 'Essai…';
  try { const r = await I.relier(k); if (!r.ok) { $(info).textContent = r.texte; effacerColle(champ); return false; } $(champ).value = ''; return r; } finally { b.disabled = false; if ($(champ)) double(champ); }
}
/* Coller sans viser le champ. Le téléphone peut demander la permission. */
let colle = ''; // champ rempli par le bouton, et pas au clavier
const effacerColle = champ => { if (colle === champ && $(champ)) { $(champ).value = ''; double(champ); } colle = ''; };
async function coller(champ, info) { try { const t = (await navigator.clipboard.readText()).trim(); if (t) { $(champ).value = t; colle = champ; return true; } } catch {} const z = $(champ).closest('.champ'); if (z) z.hidden = false; $(champ).focus(); $(info).textContent = 'Appuie longuement dans le champ, puis choisis Coller.'; return false; }
const DOUBLES = { 'ta-cle': ['ta-ok', 'Relier'], 'ta-texte': ['ta-ok', 'Reprendre'], 'tc-cle': ['tc-ok', 'Relier'], 'ti-cle': ['ti-ok', 'Enregistrer'], 'td-texte': ['td-ok', 'Reprendre'] }, double = c => { const [b, t] = DOUBLES[c]; if ($(b) && !$(b).disabled) $(b).textContent = $(c).value.trim() ? t : 'Coller'; };
const rempli = async (champ, info) => !!$(champ).value.trim() || await coller(champ, info);
document.addEventListener('input', ev => { const c = ev.target.id; if (!DOUBLES[c]) return; double(c); if (/^t[ad]-texte$/.test(c) && /FI1:|^\s*\{"fuel"/.test(ev.target.value.slice(0, 400)) && ev.target.value.length > 80) SRC.actions[c === 'ta-texte' ? 't-acc-donnees' : 't-donnees-ok'](); });

/* ───────── Clé Claude ───────── */
function ouvrirIA() { $('ti-cle').value = ''; $('ti-safari').hidden = !(S.APPLE && S.installee()); /* la fenêtre que l'appli ouvre fait planter la connexion à Groq */ $('ti-info').textContent = 'Elle reste sur ce téléphone. L\'appli reconnaît toute seule de quelle IA elle vient.'; double('ti-cle'); if (!$('d-ia').open) $('d-ia').showModal(); }
async function validerIA() {
  if (!await rempli('ti-cle', 'ti-info')) return; const b = $('ti-ok'), m = document.querySelector('[name=ti-modele]:checked'); b.disabled = true; b.textContent = 'Essai…'; try { const r = await IA.relier($('ti-cle').value.trim(), m && m.value); if (!r.ok) { RT.noter('ia', { quoi: 'clé refusée', detail: r.texte }); $('ti-info').textContent = r.texte; effacerColle('ti-cle'); return; } $('ti-cle').value = ''; $('d-ia').close(); await L.ouvrirIA(); L.demander(); L.bulle(r.nom + ' lira tes photos'); } finally { b.disabled = false; double('ti-cle'); }
}
racine.addEventListener('ia-compte', () => L && L.demander());

/* ───────── Données : reprendre, sauvegarder, effacer ───────── */
function ouvrirDonnees() { $('td-texte').value = ''; $('td-info').className = 'info'; $('td-info').textContent = ''; double('td-texte'); if (!$('d-donnees').open) $('d-donnees').showModal(); }
async function importer(texte) {
  const x = await T.deballer(texte), n = { repas: 0, produits: 0, garde: 0 }; for (const k in x.docs) {
    const p = BASE + (k === 'profil' ? 'profil' : 'listes/' + k), a = (await S.db.doc(p).get()), d = a.exists ? a.data() : null; if (k === 'profil') { await S.mettre(p, { ...x.docs[k], ...(d || {}) }); continue; }
    if (d && k.startsWith('jours/')) { const b = x.docs[k].eau, a = d.eau; await S.mettre(p, { ...x.docs[k], ...d, ...(b && (!a || String(b.maj || '') > String(a.maj || '')) ? { eau: b } : {}) }); continue; } // « tout est noté » et l'eau se complètent
    if (d && String(d.maj || '') >= String(x.docs[k].maj || '')) { n.garde++; continue; } await S.mettre(p, x.docs[k]); if (k.startsWith('repas/')) n.repas++; if (k.startsWith('produits/')) n.produits++;
  }
  if (x.importees) await I.reprendre(x.importees); const h = x.importees || { seances: [], muscu: [] }, m = (q, s, p) => q ? V.nb(q) + ' ' + (q > 1 ? p : s) : ''; programmer(6000);
  return 'Repris : ' + ([m(n.repas, 'repas', 'repas'), m(n.produits, 'aliment', 'aliments'), m(h.seances.length, 'séance', 'séances'), m(h.muscu.length, 'séance de muscu', 'séances de muscu')].filter(Boolean).join(', ') || 'tes réglages') + '.';
}
/* Le texte est lu dès qu'il est collé. Ce qui se passe est écrit en clair, et une réussite mène à la journée reprise. */
let lecture = false; const patience = ms => new Promise((_, ko) => setTimeout(() => ko(new Error('Ça prend trop de temps. Ferme l\'appli, rouvre-la et réessaie.')), ms));
async function reprendre(champ, info) {
  if (lecture) return false; lecture = true; const z = $(info), texte = $(champ).value, dire = (t, mal) => { z.textContent = t; z.className = mal ? 'alerte' : 'info'; z.scrollIntoView({ block: 'nearest' }); }; $(champ).blur(); dire('Texte reçu, ' + V.nb(texte.trim().length) + ' caractères. Je range tes données…');
  try { const t = await Promise.race([importer(texte), patience(25000)]); $(champ).value = ''; colle = ''; z.className = 'info'; z.textContent = ''; L.bulle(t); return true; } catch (x) { dire(x.message || 'Ces données n\'ont pas pu être lues.', true); effacerColle(champ); return false; } finally { lecture = false; double(champ); }
}
const versJournee = () => { $('d-donnees').close(); L.ui().date = L.etat.auj; if (location.hash !== '#jour') location.hash = 'jour'; else L.rendre(); racine.scrollTo(0, 0); };
async function sauver() { const o = T.rassembler(L.etat, I.importees()); try { await S.donner({ filename: 'fuel-intervals-' + L.etat.auj + '.txt', data: new Blob([await T.emballer(o)], { type: 'text/plain' }) }); await S.ecrire('divers', 'sauvegarde', Date.now()); L.demander(); } catch (x) { if (!x || x.code !== 'declined') L.bulle('La sauvegarde n\'a pas pu partir. Réessaie.'); } }
async function toutEffacer() { if (!racine.confirm('Effacer tes repas, tes photos, tes réglages et tes clés de ce téléphone ? Ce qui est déjà dans Intervals y reste.')) return; for (const m of ['docs', 'photos', 'divers']) await S.vider(m); location.reload(); }

/* ───────── Profil : ton appli ───────── */
let place = '', sauvegarde = 0;
/* Ce que la photo a appris de ses corrections (oeil.js), et de quoi l'oublier. */
function apprisHtml() {
  const A = L.oeil.appris(IA.signe()), x = k => V.nb(k, 1) + '\u00a0fois', l = []; if (!A.repas) return '<p class="info">Corrige ce qu\'elle voit mal : elle s\'en souvient pour la fois d\'après.</p>';
  if (A.n) l.push(A.tout > 1.1 ? 'Elle voit trop petit : en moyenne, je compte ' + x(A.tout) + ' ce qu\'elle voit.' : A.tout < 0.91 ? 'Elle voit trop gros : en moyenne, je compte ' + x(A.tout) + ' ce qu\'elle voit.' : 'Ses quantités sont justes, en moyenne.');
  for (const p of A.portions) if (Math.abs(Math.log(p.k)) > 0.1) l.push(esc(p.nom) + ' : ' + x(p.k) + ', d\'après ' + p.n + ' repas.'); for (const n of A.noms) l.push('Quand elle dit « ' + esc(n.vu) + ' », c\'était ' + esc(n.est.toLowerCase()) + (n.fois > 1 ? ' (' + n.fois + ' fois)' : '') + '.');
  return '<details class="appris"><summary>Ce qu\'elle a appris de toi</summary><ul>' + (l.length ? l : ['Rien encore : tu n\'as rien corrigé.']).map(t => '<li>' + t + '</li>').join('') + '</ul>' + btn('t-oeil-oublier', 'Tout oublier', 'fin') + '</details>';
}
/* La montre n'a rien envoyé : la séance se crée dans Intervals, avec ce qui a été noté. */
async function creerMuscu(id) {
  const d = L.muscu().C[id]; if (!d) return; const { T } = texteMuscu(d), min = d.min || 60, h = d.debut ?? 1080; L.bulle('Je la crée dans Intervals…');
  try { const r = await I.manuelle({ type: 'WeightTraining', start_date_local: d.date + 'T' + String(Math.floor(h / 60)).padStart(2, '0') + ':' + String(h % 60).padStart(2, '0') + ':00', moving_time: min * 60, elapsed_time: min * 60, name: d.nom || 'Muscu', description: T }); if (r && r.id) envois['t' + r.id] = court((d.nom || '') + '\n' + T); await S.ecrire('divers', 'envois', envois).catch(() => {}); await I.relire(true); L.bulle('Séance créée dans Intervals. Corrige son heure là-bas si besoin.'); } catch (e) { L.bulle(e.message); }
}
SRC.connexions = el => {
  const e = L.etat, q = I.qui(), t = I.frais(), prev = e.calendrier.filter(x => x.date >= e.auj).length, c = IA.compte(), l = [], coche = (id, v, t) => '<label class="coche petite"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> ' + t + '</label>';
  l.push('<section class="bloc"><h3>Intervals.icu</h3>' + (I.relie() ? '<p>' + (q && q.nom ? 'Relié au compte de ' + esc(q.nom) + '. ' : 'Relié. ') + (t ? 'Relu ' + V.ilya(t) + ' : ' + e.seances.length + ' séances sur 10 jours, ' + prev + ' prévues.' : 'Lecture en cours…') + '</p>' + coche('t-envoi', e.reglages.envoi !== false, 'Y envoyer mes repas, mon eau, mon poids et mes ressentis') + bilanVerif() + '<div class="rang">' + btn('t-verifier', 'Vérifier ce qui est arrivé', 'creux') + btn('actualiser', 'Relire mes séances', 'fin') + btn('t-cle', 'Changer la clé', 'fin') + btn('t-acces', 'Relier Claude', 'fin') + '</div>' : '<p>Pas encore relié. Avec ta clé, tes séances, ton plan et ton poids arrivent tout seuls.</p><div class="rang">' + btn('t-cle', 'Relier Intervals') + '</div>') + '</section>');
  const nS = R.nages().filter(a => a.sport === 'natation').length; l.push('<section class="bloc"><h3>Strava</h3>' + (R.relie() ? '<p>Relié. ' + (R.erreur() ? esc(R.erreur().message) : R.lu() ? 'Relu ' + V.ilya(R.lu()) + ' : ' + (nS ? nS + ' natation' + (nS > 1 ? 's' : '') : 'aucune natation') + ' sur 10 jours.' : 'Lecture en cours…') + (R.peutEcrire() ? ' Tes séances de muscu s\'y écrivent.' : '') + '</p><div class="rang">' + btn('t-strava-lire', 'Chercher mes natations', 'creux') + (R.peutEcrire() ? '' : btn('t-strava-ecrire', 'Y écrire ma muscu', 'fin')) + (R.erreur() && ['refus', 'droits', 'cle'].includes(R.erreur().code) ? btn('t-strava', 'Relier à nouveau', 'fin') : '') + btn('t-strava-oter', 'Délier', 'fin') + '</div>' : '<p>Tes natations tapées dans Strava arriveront toutes seules, avec leurs séries.</p><div class="rang">' + btn('t-strava', 'Relier Strava') + '</div>') + '</section>');
  const libre = IA.LIBRES[IA.chez()]; l.push('<section class="bloc"><h3>Tes photos</h3>' + (libre ? '<p>' + libre.nom + ' lit tes plats et tes étiquettes, gratuitement. ' + (c.jourDe === new Date().toISOString().slice(0, 10) ? 'Aujourd\'hui : ' + c.jour + ' sur ' + libre.parJour + '.' : 'Jusqu\'à ' + libre.parJour + ' photos par jour.') + ' Un code-barres se lit sans elle.</p>' + apprisHtml() + '<div class="rang">' + btn('t-ia', 'Changer d\'IA', 'creux') + btn('t-ia-oter', 'Retirer la clé', 'fin') + '</div>' : IA.reliee() ? '<p>Claude reconnaît ce qu\'il y a sur tes photos. ' + (c.n ? 'Ce mois-ci : ' + c.n + ' lecture' + (c.n > 1 ? 's' : '') + ', environ ' + V.nb(c.d, c.d < 1 ? 3 : 2) + ' $.' : 'Pas encore de lecture ce mois-ci.') + '</p><div class="puces" role="group" aria-label="Modèle">' + Object.entries(IA.MODELES).map(([k, m]) => '<button class="puce" type="button" data-a="t-modele" data-v="' + k + '" aria-pressed="' + (IA.modele() === k) + '">' + m.nom + '</button>').join('') + '</div>' + apprisHtml() + '<div class="rang">' + btn('t-ia-oter', 'Retirer la clé', 'fin') + '</div>' : '<p><b>Code-barres :</b> prends-le en photo, le produit est reconnu et gardé. Rien à régler.</p><p><b>Tes plats :</b> relie une IA gratuite, elle reconnaît les aliments et estime les quantités. En trois étapes.</p><div class="rang">' + btn('t-ia', 'Relier une IA gratuite', 'creux') + '</div>') + '</section>');
  l.push(RT.bloc(btn));
  l.push('<section class="bloc"><h3>Tes données</h3><p>Repas, photos et réglages sont sur ce téléphone, nulle part ailleurs' + (place ? ' (' + place + ')' : '') + '. ' + (sauvegarde ? 'Dernière sauvegarde ' + V.ilya(sauvegarde) + '.' : 'Fais une sauvegarde de temps en temps : si tu perds le téléphone, elles partent avec.') + '</p><div class="rang">' + btn('t-sauver', 'Sauvegarder', 'creux') + btn('t-donnees', 'Reprendre des données', 'fin') + btn('t-effacer', 'Tout effacer', 'fin') + '</div></section>');
  if (!S.installee()) l.push('<section class="bloc"><h3>Installer l\'appli</h3><p>Avec son icône, elle s\'ouvre en plein écran, même sans réseau.</p><div class="rang">' + btn('t-installer', 'Installer') + '</div></section>');
  l.push('<p class="info">Version ' + VERSION + '. ' + btn('t-version', 'Chercher une mise à jour', 'fin') + '</p>'); const h = l.join(''); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
};

/* ───────── Accueil : installer, relier, reprendre ───────── */
let invite = null, etape = ''; racine.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); invite = ev; if (etape === 'installer') rAccueil(); }); racine.addEventListener('appinstalled', () => { invite = null; if (L) L.bulle('Installée : ouvre-la depuis son icône'); });
const CHEMIN = S.APPLE ? '<ol class="etapes-i"><li>' + PARTAGE + '<span>Dans Safari, touche <b>Partager</b>. S\'il n\'est pas en bas, il est sous les trois points.</span></li><li>' + PLUS + '<span>Choisis <b>Sur l\'écran d\'accueil</b>, puis Ajouter.</span></li><li>' + dessin('<path d="M5 12.5l4.5 4.5L19 7.5"/>') + '<span>Ouvre l\'appli depuis sa nouvelle icône et règle-la là-bas : ce que tu fais ici n\'y passe pas.</span></li></ol>' :
  '<ol class="etapes-i"><li>' + POINTS + '<span>Ouvre le menu du navigateur, les trois points.</span></li><li>' + PLUS + '<span>Choisis <b>Installer l\'application</b> ou <b>Ajouter à l\'écran d\'accueil</b>.</span></li><li>' + dessin('<path d="M5 12.5l4.5 4.5L19 7.5"/>') + '<span>Ouvre l\'appli depuis sa nouvelle icône.</span></li></ol>';
const CHAMP_CLE = 'autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"';
const ETAPES = {
  installer: () => ({ titre: 'Mets l\'appli sur ton téléphone', html: '<p>Elle aura son icône et s\'ouvrira en plein écran, sans passer par le navigateur.</p>' + (invite ? '' : CHEMIN), bouton: invite ? btn('t-installer', 'Installer') : '', suite: 'Continuer sans installer' }),
  cle: () => ({ titre: 'Relie Intervals', html: '<p>Tes séances, ton plan et ton poids arrivent tout seuls. Tes repas repartent là-bas.</p><ol class="etapes-i"><li><b class="num">1</b><span>Ouvre les <a href="https://intervals.icu/settings" target="_blank" rel="noopener">réglages d\'Intervals</a>.</span></li><li><b class="num">2</b><span>Descends jusqu\'à <b>Paramètres développeur</b>, et copie ta <b>clé API</b>.</span></li><li><b class="num">3</b><span>Reviens ici et colle-la.</span></li></ol><div class="champ"><label for="ta-cle">Ta clé</label><input id="ta-cle" ' + CHAMP_CLE + '></div><p class="info" id="ta-info" role="status">' + INFO_CLE + '</p>', bouton: btn('t-acc-cle', 'Coller', '', 'id="ta-ok"'), suite: 'Plus tard' }),
  donnees: () => ({ titre: 'Récupérer tes repas notés dans Claude ?', html: '<p>C\'est facultatif. Tu peux passer, et le faire plus tard depuis le Profil.</p><ol class="etapes-i"><li><b class="num">1</b><span>Ouvre <b>Ravito</b> dans Claude, va dans <b>Profil</b> et touche <b>Copier mes données</b>.</span></li><li><b class="num">2</b><span>Reviens ici et touche <b>Coller</b>. Si tu as un fichier, passe, puis ouvre-le dans le Profil.</span></li></ol><div class="champ" hidden><label for="ta-texte">Le texte copié</label><textarea id="ta-texte" rows="2" ' + CHAMP_CLE + '></textarea></div><p class="info" id="ta-info" role="status"></p>', bouton: btn('t-acc-donnees', 'Coller', '', 'id="ta-ok"'), suite: 'Passer' }),
  corps: () => ({ titre: 'Trois chiffres, et c\'est prêt', html: '<p>Les cibles en dépendent. Tu pourras tout changer dans le Profil.</p><div class="champs deux"><div class="champ"><label for="ta-poids">Poids, en kg</label><input id="ta-poids" inputmode="decimal" autocomplete="off"></div><div class="champ"><label for="ta-sexe">Sexe</label><select id="ta-sexe"><option value="h">Homme</option><option value="f">Femme</option></select></div><div class="champ"><label for="ta-age">Âge</label><input id="ta-age" inputmode="numeric" autocomplete="off"></div><div class="champ"><label for="ta-taille">Taille, en cm</label><input id="ta-taille" inputmode="numeric" autocomplete="off"></div></div><p class="info" id="ta-info" role="status"></p>', bouton: btn('t-acc-corps', 'Valider'), suite: 'Plus tard' })
};
function rAccueil() { const x = ETAPES[etape](), tenu = { cle: 'ta-cle', donnees: 'ta-texte' }[etape], v = tenu && $(tenu) ? $(tenu).value : ''; $('ta-titre').textContent = x.titre; $('ta-corps').innerHTML = x.html; $('ta-suite').textContent = x.suite; $('ta-bouton').innerHTML = x.bouton; if (v) $(tenu).value = v; if (tenu) double(tenu); $('d-accueil').querySelector('.d-corps').scrollTop = 0; }
const sansCorps = () => { const a = L.K() ? L.K().auto : {}, R = L.etat.reglages; return !(a.poids || R.poids); };
async function suite(depuis) {
  const ordre = ['installer', 'cle', 'donnees', 'corps']; let i = ordre.indexOf(depuis) + 1;
  for (; i < ordre.length; i++) { const n = ordre[i]; if (n === 'installer' && (S.installee() || !mobile)) continue; if (n === 'cle' && I.relie()) continue; if (n === 'donnees' && L.etat.repas.length) continue; if (n === 'corps') { for (let k = 0; k < 40 && I.relie() && !L.etat.lus.athlete && !L.etat.erreurs.athlete; k++) await new Promise(r => setTimeout(r, 200)); if (!sansCorps()) continue; } etape = n; rAccueil(); if (!$('d-accueil').open) $('d-accueil').showModal(); return; }
  etape = ''; if ($('d-accueil').open) $('d-accueil').close(); await S.ecrire('divers', 'accueil', Date.now()).catch(() => {}); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); L.demander();
}
async function installer() { if (invite) { const x = invite; invite = null; x.prompt(); await x.userChoice.catch(() => {}); return; } etape = 'installer'; rAccueil(); $('ta-suite').textContent = 'Fermer'; if (!$('d-accueil').open) $('d-accueil').showModal(); }
const nombre = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : null; };
async function validerCorps() {
  const p = nombre($('ta-poids').value), a = nombre($('ta-age').value), t = nombre($('ta-taille').value); if (!p || p < 30 || p > 200) { $('ta-info').textContent = 'Il me faut au moins ton poids, en kilos.'; return; }
  const R = { ...L.etat.reglages, poids: p, sexe: $('ta-sexe').value, ...(a && a >= 10 && a <= 100 ? { age: Math.round(a) } : {}), ...(t && t >= 120 && t <= 230 ? { taille: Math.round(t) } : {}) }; await L.ecrire('profil', '', R); suite('corps');
}

/* ───────── Mises à jour ───────── */
/* « L'ouvrir », touché une seule fois, ouvre la version la plus récente, même si une autre est sortie entre-temps. L'appli dit ce qu'elle fait, puis que c'est fait. */
let veille = null, prend = false; const MAJ = 'fuel-maj', pause = ms => new Promise(r => setTimeout(r, ms));
const voulue = () => { try { const x = JSON.parse(sessionStorage.getItem(MAJ)); return x && Date.now() - x.t < 120000 ? x : null; } catch { return null; } };
const vouloir = x => { try { if (x) sessionStorage.setItem(MAJ, JSON.stringify(x)); else sessionStorage.removeItem(MAJ); } catch { /* stockage refusé : la mise à jour se fait, sans message */ } };
const annoncer = (t, bouton) => { const z = $('t-maj'); z.firstElementChild.textContent = t; z.lastElementChild.hidden = !bouton; z.hidden = false; };
async function veiller() {
  if (!('serviceWorker' in navigator)) return; let recharge = false; const avait = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avait && !recharge) { recharge = true; location.reload(); } });
  const pret = () => { if (!avait || prend) return; const x = voulue(); if (x && x.n < 3 && !document.querySelector('dialog[open]')) { vouloir({ ...x, n: x.n + 1 }); prendre(); } else annoncer('Une nouvelle version est prête', true); };
  const suivre = w => { if (!w) return; if (w.state === 'installed') pret(); else w.addEventListener('statechange', () => { if (w.state === 'installed') pret(); }); };
  try {
    const r = veille = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }); if (voulue() && !r.waiting && !r.installing) { vouloir(null); L.bulle('L\'appli est à jour'); }
    suivre(r.installing); suivre(r.waiting); r.addEventListener('updatefound', () => suivre(r.installing)); setInterval(() => { if (!document.hidden) r.update().catch(() => {}); }, 3600000);
  } catch { /* sans lui, l'appli marche tant qu'il y a du réseau */ }
}
async function prendre() {
  if (prend) return; prend = true; annoncer('J\'ouvre la nouvelle version…', false); const r = veille || await navigator.serviceWorker.getRegistration().catch(() => null); if (!r) return location.reload();
  await Promise.race([r.update().catch(() => {}), pause(5000)]); if (r.installing) annoncer('Je télécharge la nouvelle version…', false); for (let n = 0; r.installing && n < 80; n++) await pause(250); // une plus récente vient peut-être de sortir
  while (document.querySelector('dialog[open]')) await pause(400); // un repas est en train d'être noté : la page ne se recharge pas sous ses doigts
  if (r.waiting) { r.waiting.postMessage('prendre'); await pause(5000); } location.reload(); // si le téléphone n'annonce pas le changement, on recharge quand même
}
async function chercherVersion() {
  const r = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration(); if (!r) return L.bulle('Les mises à jour arrivent toutes seules, avec le réseau.'); try { await r.update(); } catch { return L.bulle('Pas de réseau pour vérifier.'); } await pause(800);
  if (r.installing) L.bulle('Je télécharge la nouvelle version…'); else if (r.waiting) annoncer('Une nouvelle version est prête', true); else L.bulle('Tu as déjà la dernière version');
}

/* ───────── Clavier : la feuille reste au-dessus ───────── */
if (racine.visualViewport) { const v = racine.visualViewport, r = () => document.documentElement.style.setProperty('--clavier', Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) + 'px'); v.addEventListener('resize', r); v.addEventListener('scroll', r); }

/* ───────── Actions et branchement ───────── */
SRC.actions = {
  't-parler': () => { L.fermer(); L.recit({ date: jourRacontable() }); parler(); }, 't-cle': ouvrirCle, 't-acces': () => { $('tl-info').textContent = AVIS_CLE; $('d-acces').showModal(); }, 't-acces-id': () => donner('API_KEY', 'Identifiant copié. Colle-le, puis reviens copier ta clé.'), 't-acces-cle': () => donner(I.laCle(), 'Clé copiée. ' + AVIS_CLE), 't-cle-ok': async () => { const r = await validerCle('tc-cle', 'tc-info', 'tc-ok'); if (r) { $('d-cle').close(); L.bulle(r.nom ? 'Relié au compte de ' + r.nom : 'Intervals est relié'); programmer(8000); } },
  't-mot': b => { const m = (L.etat.mots || []).find(x => x.id === b.dataset.id); if (m) { L.fermer(); L.recit({ date: m.date, texte: m.texte, mot: m.id }); } }, 't-mot-non': b => { const f = I.motLu(b.dataset.id); L.bulle('Mis de côté', f); },
  't-strava': () => ouvrirStrava(), 't-strava-domaine': () => donner(R.domaine(), 'Copié : colle-le dans « Authorization Callback Domain ».', 'ts-info'), 't-strava-site': () => donner(location.origin, 'Copié : colle-le dans « Website ».', 'ts-info'), 't-strava-coller': () => coller('ts-secret', 'ts-info'), 't-strava-page': () => donner('https://www.strava.com/settings/api', 'Copié : colle-le dans la barre d\'adresse de Safari.', 'ts-info'),
  't-strava-ecrire': () => ouvrirStrava('', true), 't-strava-sans': async () => { envois.sansStrava = true; await S.ecrire('divers', 'envois', envois).catch(() => {}); L.demander(); },
  't-strava-adresse': async () => { const x = await versStrava(); if (!x.ok) { $('ts-info').textContent = x.texte; if (x.champ) $(x.champ).focus(); return; } donner(x.url, 'Copié : colle-le dans la barre d\'adresse de Safari, puis accepte.', 'ts-info'); },
  't-strava-ok': async () => { const x = await versStrava(); if (!x.ok) { $('ts-info').textContent = x.texte; if (x.champ) $(x.champ).focus(); return; } $('ts-info').textContent = 'Strava s\'ouvre…'; location.href = x.url; },
  't-strava-code': async b => { const r = R.lireRetour($('ts-code').value); if (!r) { $('ts-info').textContent = 'Colle le code en entier.'; return; } b.disabled = true; const x = await R.finir(r, true); b.disabled = false; if (!x.ok) { $('ts-info').textContent = x.texte; return; } $('d-strava').close(); direStrava(x); },
  't-muscu-creer': b => creerMuscu(b.dataset.id), 't-strava-copier': () => donner($('tk-code').value, 'Copié. Retourne dans Fuel, sur ton écran d\'accueil.', 'tk-info'), 't-strava-oter': async () => { await R.delier(); L.bulle('Strava n\'est plus relié'); },
  't-strava-lire': async b => { b.disabled = true; L.bulle('Je cherche dans Strava…'); const ok = await R.relire(true), n = R.neuves(), a = R.nages().sort((x, y) => x.date < y.date || x.date === y.date && x.debut < y.debut ? 1 : -1)[0]; b.disabled = false; L.bulle(!ok ? R.erreur().message : n > 1 ? n + ' séances trouvées dans Strava' : n && a ? 'Trouvée : ' + a.genre.toLowerCase() + (a.km ? ' de ' + V.nb(a.km * 1000) + ' m' : '') + ', ' + jourSeul(a.date) : 'Rien de neuf dans Strava'); },
  't-cle-delier': async () => { $('d-cle').close(); await I.delier(); L.bulle('Intervals n\'est plus relié'); }, 't-ia': ouvrirIA, 't-ia-ok': validerIA, 't-ia-oter': async () => { await IA.delier(); await L.ouvrirIA(); L.demander(); L.bulle('Clé retirée'); }, 't-modele': async b => { await IA.choisir(b.dataset.v); L.demander(); },
  't-donnees': ouvrirDonnees, 't-donnees-ok': async () => { if (await rempli('td-texte', 'td-info') && await reprendre('td-texte', 'td-info')) versJournee(); }, 't-sauver': sauver, 't-effacer': toutEffacer, 't-installer': installer, 't-version': chercherVersion, 't-maj': () => { vouloir({ t: Date.now(), n: 0 }); prendre(); },
  't-oeil-oublier': () => { const a = L.etat.reglages.oeilDepuis || ''; L.regler('oeilDepuis', new Date().toISOString()); L.bulle('Oublié : la photo repart de zéro', () => L.regler('oeilDepuis', a)); },
  't-verifier': verifierEtRenvoyer, 't-photo': b => ouvrirPhoto(b.dataset.id), 't-photo-oter': retirerPhoto, 't-photo-dire': decrirePhoto, 't-photo-lire': lirePhoto, 't-photo-fermer': () => $('d-photo').close(),
  't-suite': () => { if ($('ta-suite').textContent === 'Fermer') { etape = ''; $('d-accueil').close(); } else suite(etape); }, 't-acc-cle': async () => { const r = await validerCle('ta-cle', 'ta-info', 'ta-ok'); if (r) { L.bulle(r.nom ? 'Bonjour ' + r.nom + ', Intervals est relié' : 'Intervals est relié'); suite('cle'); } }, 't-acc-donnees': async () => { if (await rempli('ta-texte', 'ta-info') && await reprendre('ta-texte', 'ta-info')) suite('donnees'); }, 't-acc-corps': validerCorps,
  't-muette': async b => {
    const id = b.dataset.id, v = b.dataset.v, m = L.etat.muettes.find(x => x.id === id); if (!m) return; if (!v) return I.ignorer(id);
    if (v.startsWith('plan:')) { const p = v.slice(5), a = L.etat.reglagesSeances.find(x => x.id === p); if (await L.ecrire('seances', p, { ...(a ? L.nu(a) : {}), genre: 'ajust', date: m.date, statut: 'faite', debut: m.debut })) { L.bulle('Séance comptée', () => L.ecrire('seances', p, a ? L.nu(a) : null)); } return; }
    L.actions['ajouter-seance'](); $('fs-sport').value = v; $('fs-debut').value = hhmm(m.debut); $('fs-min').focus();
  }
};
Object.assign(SRC.actions, RT.actions, { 't-ia-fermer': () => $('d-ia').close() });
document.addEventListener('change', ev => {
  const e = ev.target; if (e.id === 't-camera') { const l = [...e.files]; e.value = ''; if (l.length) { L.fermer(); L.recit({ date: jourRacontable() }); L.photos(l); } } else if (e.id === 't-envoi') { L.regler('envoi', e.checked ? '' : false); if (e.checked) programmer(1500); } else if (e.id === 'tp-type' && vue) { vue.type = e.value; S.ecrire('photos', vue.id, vue).catch(() => {}); ouvrirPhoto(vue.id); L.demander(); if ($('d-recit').open) SRC.memo($('dr-memo'), L.ui().recit.date); }
  else if (e.id === 'td-fichier') { const f = e.files[0]; e.value = ''; if (f) f.text().then(async t => { $('td-texte').value = t; colle = 'td-texte'; if (await reprendre('td-texte', 'td-info')) versJournee(); }); }
});
racine.addEventListener('online', () => { if (L) { I.relire(); R.relire(); programmer(2500); } }); document.addEventListener('visibilitychange', () => { if (!document.hidden && L) { I.relire(); R.relire(); programmer(4000); } });
SRC.brancher = o => {
  L = o; RT.brancher({ etat: etatRetours, demander: L.demander, bulle: L.bulle, preparer: () => { if (!releve && permis()) verifier().catch(() => {}); } }); veiller(); (async () => {
    try { envois = await S.lire('divers', 'envois') || {}; sauvegarde = await S.lire('divers', 'sauvegarde') || 0; } catch {}
    const vu = await S.lire('divers', 'accueil').catch(() => 1); for (let k = 0; k < 50 && (!L.K() || L.etat.stock === 'attente' || L.etat.coros === 'attente'); k++) await new Promise(r => setTimeout(r, 100)); await ouvrirPhotos(); setTimeout(() => reapprendre().catch(() => {}), 6000);
    const a = new URLSearchParams(location.search).get('a'); if (a) history.replaceState(null, '', location.pathname + location.hash); const r = R.retour(); await R.ouvrir(L.etat, L.demander).catch(() => {}); if (r) retourStrava(r); else if (!vu) suite(''); else if (a === 'parler') SRC.actions['t-parler'](); programmer(6000); setInterval(() => { if (!document.hidden) { I.relire(); R.relire(); } }, 300000);
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(x => { place = x.usage ? octets(x.usage) : ''; }).catch(() => {});
  })();
};
racine.Tel = { VERSION, importer, sauver, aEnvoyer, envoyer, associer, verifier, releve: () => releve, suite, photos: () => photos };
})(typeof globalThis !== 'undefined' ? globalThis : window);
