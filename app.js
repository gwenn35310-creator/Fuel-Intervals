/* app.js : état, navigation, saisie. Les calculs sont dans calcul.js, l'affichage dans vues.js. */
{
'use strict';
const C = Coros, V = Vues, D = Donnees, T = D.SRC, M = Moteur, { esc } = Graphes, { enMin, hhmm, heure, NOMS, ORDRE } = Calcul;
const $ = id => document.getElementById(id), lireLocal = k => { try { return localStorage.getItem('ravito-' + k); } catch { return null; } }, ecrireLocal = (k, v) => { try { localStorage.setItem('ravito-' + k, v); } catch {} };
const vide = Noter.vide, croix = Noter.croix;

/* ───────── État ───────── */
const etat = {
  auj: C.jourLocal(new Date()), now: new Date().getHours() * 60 + new Date().getMinutes(),
  coros: 'attente', erreurs: {}, lus: {}, profilCoros: {}, forme: {}, poids: [], sante: {}, seances: [], anciennes: [], calendrier: [], plan: null, puissances: {},
  stock: 'attente', reglages: {}, repas: [], reglagesSeances: [], joursDoc: [], mesProduits: [], corrections: [], produits: [], intervals: false,
  strava: { etat: 'attente', lus: {}, erreurs: {}, muscu: [], series: {}, recentes: [], encours: 0, version: 0, total: null }
};
let ui = { vue: 'jour', date: etat.auj, f: vide(), feuille: false, course: { modele: 'm', segments: [], depart: '10:00', meteo: 'doux', date: '', rang: 0 }, m: MuscuApp.neuf(), part: 'n', recit: null };
const VUES = { jour: 'n', semaine: 'n', course: 'n', muscu: 'm', 'muscu-seances': 'm', exercices: 'm', profil: '', methode: '' }; // vue : partie de l'appli
const ouvertes = new Set(), rangs = {}, plis = new Set(); // plis : explications laissées ouvertes
const alim = D.aliments(), lecteur = D.lecteur(), HA = Habitudes.creer(etat, alim), OE = Oeil.creer(etat); let K = null, prevu = false, sale = true;

const demander = () => { sale = true; if (!prevu) { prevu = true; requestAnimationFrame(() => { prevu = false; rendre(); }); } };
const coros = D.coros(etat, demander), stock = D.stock(etat, demander), strava = D.strava(etat, demander);
const MA = MuscuApp.creer({ $, etat, ui: () => ui, acces: strava, demander, rendre: () => rendre(), ecrire: (...a) => ecrire(...a), bulle: (...a) => bulle(...a), copier: (...a) => copier(...a), nutrition: () => K, regler: (k, v) => regler(k, v), aller: v => { ui.vue = v; rendre(); scrollTo(0, 0); } });

function calculer() {
  if (Object.keys(modifs).length) appliquer();
  const ajust = {}, manuelles = [], jours = {};
  for (const s of etat.reglagesSeances) s.genre === 'manuelle' ? manuelles.push(s) : (ajust[s.id] = s);
  for (const j of etat.joursDoc) jours[j.id] = j;
  K = Calcul.creer({ ...etat, ajust, manuelles, jours, produits: etat.produits, strava: etat.strava.recentes, stravaLu: !!etat.strava.lus.recentes && !strava.refus() }); sale = false;
}

/* ───────── Rendu ───────── */
function rendre() {
  const tenu = document.activeElement, d = tenu && !tenu.id && tenu.dataset && tenu.dataset.a ? tenu.dataset : null; // le clavier garde sa place quand la liste est redessinée
  const ou = d && '[data-a="' + CSS.escape(d.a) + '"]' + ['v', 'id'].filter(k => d[k] != null).map(k => '[data-' + k + '="' + CSS.escape(d[k]) + '"]').join('');
  if (sale || !K) calculer();
  for (const v in VUES) $('v-' + v).hidden = v !== ui.vue;
  if (VUES[ui.vue]) ui.part = VUES[ui.vue]; for (const a of document.querySelectorAll('[data-p]')) a.hidden = a.dataset.p !== ui.part; for (const a of document.querySelectorAll('[data-part]')) a.setAttribute('aria-current', a.dataset.part === ui.part);
  for (const a of document.querySelectorAll('.nav-haut a, .nav-bas a')) a.getAttribute('href') === '#' + ui.vue ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  etatCoros(); ({ jour: rJour, semaine: rSemaine, course: rCourse, profil: rProfil, methode: rMethode, ...MA.vues })[ui.vue]();
  if (ui.feuille) N.rTotal(); if ($('d-recit').open) RE.rendre(); if ($('d-pendant').open) PD.rendre();
  if (reprise) reprendreSeance();
  if (ou && !document.contains(tenu)) { const e = document.querySelector(ou); if (e) e.focus({ preventScroll: true }); }
}
function etatCoros() {
  if (T.statut || ui.part === 'm') { const s = T.statut ? T.statut(etat) : MA.statut(), e = $('etat-coros'); e.className = s.classe; e.title = 'Relire ' + T.muscu; e.lastElementChild.textContent = s.texte; return; }
  const b = $('etat-coros'); b.title = 'Relire ' + T.montre; const refus = coros.refus(), der = Math.max(0, ...Object.values(etat.lus)), panne = Object.keys(etat.erreurs).length;
  b.className = refus || etat.coros === 'absent' || (panne && !der) ? 'err' : der ? 'ok' : '';
  b.lastElementChild.textContent = etat.coros === 'absent' ? 'Sans ' + T.montre : refus ? T.montre + ' à autoriser' : panne && !der ? T.montre + ' ne répond pas' : der ? T.montre + ', ' + V.ilya(der) : T.montre + '…';
}
/* Ce qui manque à la page, dit franchement, avec le bouton qui va avec. */
const revoir = t => '<button class="btn creux" type="button" data-a="actualiser">' + t + '</button>', sansPoids = () => K.auto.poids == null && !etat.reglages.poids, inconnues = () => etat.coros !== 'absent' && !etat.lus.recentes;
function empeche() { // rien à afficher sans cela : prend la place de la phrase du jour
  if (T.mur) return T.mur(etat, sansPoids());
  const r = coros.refus(), profil = '<a class="btn creux" href="#profil">Remplir à la main</a>';
  if (inconnues() && r) { const ok = /approval|consent/.test(r.code); return { titre: ok ? 'Autorise Coros pour voir tes séances' : 'Coros n\'est pas relié', texte: r.texte, boutons: revoir(ok ? 'Autoriser Coros' : 'Réessayer').replace('creux', 'jaune') + (sansPoids() ? profil : '') }; }
  if (inconnues() && !etat.erreurs.recentes) return { titre: 'J\'attends la réponse de Coros', texte: 'Si Claude te demande l\'accès, accepte-le. Tu peux déjà noter tes repas.', boutons: revoir('Réessayer').replace('creux', 'jaune') + (sansPoids() ? profil : '') };
  if (inconnues() && etat.erreurs.recentes.code === 'lecture') return { titre: 'Je ne reconnais plus tes séances', texte: 'Coros a répondu dans un format nouveau. Ajoute tes séances à la main, et demande à Claude de corriger la page.', boutons: revoir('Réessayer').replace('creux', 'jaune') + (sansPoids() ? profil : '') };
  if (inconnues()) return { titre: 'Coros ne répond pas', texte: 'Tes séances viennent de lui. Réessaie dans un moment, ou ajoute-les à la main.', boutons: revoir('Réessayer').replace('creux', 'jaune') + (sansPoids() ? profil : '') };
  if (sansPoids()) return { titre: 'Indique ton poids pour commencer', texte: etat.coros === 'absent' ? 'Coros n\'est pas accessible dans cette vue : ajoute aussi tes séances à la main.' : 'Coros ne le connaît pas, et toutes les cibles en dépendent.', boutons: '<a class="btn jaune" href="#profil">Ouvrir le profil</a>' };
  return null;
}
function avis() {
  if (T.avis) return T.avis(etat);
  const r = coros.refus(), E = etat.erreurs, x = etat.coros === 'absent' ? '<p>Coros n\'est pas accessible dans cette vue. Ajoute tes séances à la main.</p>' : r ? '<p>' + esc(r.texte) + '</p>' + revoir('Réessayer') :
    E.recentes ? '<p>Coros ne répond pas : ces séances ont été lues ' + V.ilya(etat.lus.recentes) + '.</p>' + revoir('Réessayer') : E.calendrier || (E.plan && etat.calendrier.length) ? '<p>Le plan Intervals.icu n\'a pas pu être lu en entier : des séances prévues peuvent manquer.</p>' + revoir('Réessayer') : '';
  return x && '<div class="question">' + x + '</div>';
}
let patience = false; // au bout de 12 s, la page s'affiche avec ce qu'elle a
const pretes = () => patience || etat.coros === 'absent' || coros.refus() || etat.lus.recentes || etat.erreurs.recentes;
/* Le repas de tous les jours, sinon le dernier de la semaine : un geste suffit pour le noter. */
const miennes = d => Boissons.habituelles(etat.repas, { date: d, depuis: C.decaler(d, -60), recent: C.decaler(d, -14) });
const usuels = t => { const l = HA.courants(t, ui.date), r = l.length ? null : HA.dernier(t, ui.date, C.decaler(ui.date, -7)); return r ? [{ repas: r, comme: r.date === C.decaler(ui.date, -1) ? (ui.date === etat.auj ? 'hier' : 'la veille') : new Date(r.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' }) }] : l; };
function rJour() {
  const d = ui.date, J = K.jour(d), rel = V.relatif(d, etat.auj);
  $('j-nom').textContent = rel ? rel + ', ' + V.jourCourt(d) : V.maj(V.jourLong(d)); $('j-auj').hidden = d === etat.auj;
  if (!pretes()) return;
  const mur = empeche(), flou = sansPoids(), mot = !mur && T.mot ? T.mot(d) : null, P = mur || mot || K.phrase(d);
  const G = K.reservoir(d), o = { now: d === etat.auj ? etat.now : -1, ouvertes, rangs, base: alim.courants, vege: K.q.regime === 'vege', intervals: etat.intervals, inconnu: inconnues(), muscu: MA.ligne, strava: !!etat.strava.lus.recentes && !strava.refus(), fichier: NA.peut(), recent: d <= etat.auj && d >= C.decaler(etat.auj, -2), usuels, salee: PA.salee(d), q: K.q, passe: J.passe, ...voir };
  $('ph-titre').textContent = P.titre; $('ph-texte').textContent = P.texte || ''; $('ph-texte').hidden = !P.texte;
  $('ph-actions').innerHTML = mur ? mur.boutons : mot ? mot.boutons + (d > etat.auj ? '' : '<button class="btn creux" type="button" data-a="noter">Ajouter à manger ou à boire</button>') : d > etat.auj ? '' : '<button class="btn jaune" type="button" data-a="noter">Ajouter à manger ou à boire</button>' + (P.action === 'complet' ? '<button class="btn creux" type="button" data-a="tout-note">Tout est noté</button>' : T.mobile ? '' : '<button class="btn creux" type="button" id="j-recit" data-a="recit">Raconter ma journée</button>');
  if (!mur && P.action === 'noter') { const c = J.creneaux.find(x => ['petitdej', 'dejeuner', 'diner'].includes(x.id) && V.aNoter(x, J, o) && HA.courants(x.id, d, 1).length); if (c) { o.haut = c.id; $('ph-actions').insertAdjacentHTML('beforeend', V.usuel(c.id, HA.courants(c.id, d, 1), NOMS[c.id] + ' comme d\'habitude')); } }
  $('apports').hidden = $('cuve').hidden = $('j-plus').hidden = flou; $('apports').innerHTML = V.apports(J); $('j-plus').innerHTML = V.plus('plus-jour', voir.jour, '', 'Voir le détail'); $('pourquoi').hidden = flou || !voir.jour; $('pourquoi').innerHTML = flou || !voir.jour ? '' : V.detail(J, K.q); $('cuve').classList.toggle('pliee', !voir.jour);
  Graphes.cuve($('cuve'), G, J, { now: etat.now }); $('cuve-cles').innerHTML = V.clesCuve(G); if ($('cuve').querySelector('details').open) $('cuve-table').innerHTML = Graphes.tableCuve(G, J);
  $('seances').innerHTML = (mur ? '' : avis()) + V.seances(J, K, G, o);
  $('avis-repas').innerHTML = etat.stock === 'absent' ? '<div class="question"><p>Rien n\'est enregistré dans cette vue : ce que tu notes disparaît en quittant la page.</p></div>' : etat.stock === 'erreur' ? '<div class="question"><p>L\'enregistrement est coupé. Recharge la page avant de noter autre chose.</p></div>' : '';
  $('boire').hidden = flou; if (!flou && !$('eau-total')?.matches(':focus')) $('boire').innerHTML = V.boire(J, { q: K.q, plusBoire: voir.plusBoire, ecrire: eauOuverte === d, boissons: miennes(d), sec: d === etat.auj && J.poids ? (Pesees.tendance(K.suivi, etat.auj) || {}).sec : 0 });
  $('creneaux').innerHTML = alim.courants.size ? V.creneaux(J, K, o) : '<li class="doux">Chargement des aliments…</li>';
  $('cloture').innerHTML = V.cloture(J, o);
  for (const e of document.querySelectorAll('[data-pli]')) e.open = plis.has(d + e.dataset.pli);
}
function rSemaine() {
  if (!pretes()) { $('s-texte').textContent = 'Lecture de tes séances…'; return; }
  const S = V.semaine(K, etat); $('s-titre').textContent = S.titre; $('s-texte').textContent = (sansPoids() ? 'Calculé pour 70 kg, faute de connaître ton poids. ' : '') + (inconnues() ? 'Tes séances n\'ont pas pu être lues. ' : S.texte);
  $('s-avenir').innerHTML = S.avenir; $('s-passe').innerHTML = S.passe; $('s-programme').innerHTML = S.programme; $('s-bilan').innerHTML = S.bilan + S.eau; if (!$('s-poids').querySelector('details[open]')) $('s-poids').innerHTML = PeseesApp.bloc(K, etat.auj);
}
function rCourse() {
  const c = ui.course; if (!$('c-modele').options.length) $('c-modele').innerHTML = Object.entries(V.FORMATS).map(([k, f]) => '<option value="' + k + '">' + esc(f[0]) + '</option>').join('') + '<option value="libre">À ma façon</option>';
  if (!c.segments.length) c.segments = V.parties(c.modele, K.q);
  const ins = etat.reglagesSeances.filter(x => x.course && x.date >= etat.auj).sort((a, b) => a.date < b.date ? -1 : 1);
  $('c-inscrites').hidden = !ins.length; $('c-inscrites').innerHTML = ins.map(x => '<button class="puce" type="button" data-a="course-ouvrir" data-id="' + esc(x.id) + '" aria-pressed="' + (c.date === x.date) + '">' + esc(x.nom) + ', ' + V.jourCourt(x.date) + '</button>').join('');
  for (const [id, v] of [['c-modele', c.modele], ['c-depart', c.depart], ['c-meteo', c.meteo], ['c-date', c.date]]) if (document.activeElement !== $(id)) $(id).value = v;
  if (!$('c-segments').contains(document.activeElement)) $('c-segments').innerHTML = V.segments(c.segments);
  $('c-plan').innerHTML = (sansPoids() ? '<div class="question"><p>Plan calculé pour 70 kg : indique ton poids dans le profil.</p></div>' : '') + V.planCourse(K, etat, { ...c, base: alim.courants });
}
let choixFaits = '';
const CHAMPS = ['poids', 'mg', 'objectif', 'regime', 'sexe', 'age', 'taille', 'vo2max', 'tolerance', 'gel', 'bidon', 'meteo', 'sudation', 'ftp', 'collation', 'zone'];
function rProfil() {
  const R = etat.reglages, q = K.q, a = K.auto;
  const cles = etat.produits.length + etat.mesProduits.map(p => p.id + p.nom + p.genre + p.G).join();
  if (etat.produits.length && cles !== choixFaits) {
    choixFaits = cles; const miens = t => etat.mesProduits.filter(p => t.includes(p.genre) && (p.par === 'unite' || p.portion)).map(p => ({ id: p.id, m: 'Tes produits', n: (p.marque ? p.marque + ' ' : '') + p.nom, G: p.par === 'unite' ? p.G : p.G * p.portion / 100 }));
    const opt = (t, d) => { const l = miens(t).concat(etat.produits.filter(p => t.includes(p.t))), g = [...new Set(l.map(p => p.m))].sort((a, b) => (b === 'Tes produits') - (a === 'Tes produits') || a.localeCompare(b, 'fr')); return '<option value="">' + d + '</option>' + g.map(m => '<optgroup label="' + esc(m) + '">' + l.filter(p => p.m === m).map(p => '<option value="' + esc(p.id) + '">' + esc(p.n + ', ' + V.nb(p.G) + ' g') + '</option>').join('') + '</optgroup>').join(''); };
    $('p-gel').innerHTML = opt(['gel', 'pate'], 'Un gel de 26 g'); $('p-bidon').innerHTML = opt(['boisson'], '500 ml à 40 g');
  }
  for (const k of CHAMPS) { const e = $('p-' + k); if (e && document.activeElement !== e) { const v = R[k] ?? ({ tolerance: 60, objectif: 'maintien' }[k] ?? ''); e.value = typeof v === 'number' && e.type !== 'range' ? String(v).replace('.', ',') : v; if (e.tagName === 'INPUT' && typeof a[k] === 'number') e.placeholder = V.nb(a[k], 1); } }
  $('o-tolerance').textContent = $('p-tolerance').value + ' g/h';
  $('e-poids').textContent = K.poidsPese ? 'D\'après tes pesées : ' + V.nb(K.q.poids, 1) + ' kg en moyenne sur 7 jours. Elles passent avant ce champ.' : R.poids ? (a.poids ? T.montre + ' indique ' + V.nb(a.poids, 1) + ' kg.' : 'Tu l\'as écrit toi-même.') : etat.poids.length ? T.montre + ' : ' + V.nb(etat.poids[0].kg, 1) + ' kg, relevé le ' + new Date(etat.poids[0].j + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + '. Corrige-le s\'il a changé.' : 'Tous les calculs en dépendent.';
  for (const e of document.querySelectorAll('[data-h]')) if (document.activeElement !== e) e.value = hhmm(e.dataset.h === 'lever' ? K.lever : K.H[e.dataset.h]);
  for (const e of document.querySelectorAll('.champ.manuel')) { const k = e.querySelector('[data-r]').dataset.r; e.hidden = a[k] != null && !R[k]; }
  $('p-mesures').innerHTML = V.mesures(K); if (T.connexions) T.connexions($('p-connexions')); else $('p-connexions').innerHTML = V.connexions(etat, coros.refus(), strava.refus());
  $('p-produits').innerHTML = Noter.liste(etat.mesProduits);
}
const SOURCES_M = [
  ['Nuzzo et coll., 2024. Répétitions possibles selon le pourcentage du maximum, 269 études. Sports Medicine', '10.1007/s40279-023-01937-7'], ['Llanos-Lagos et coll., 2024. Force et économie de course selon la vitesse. Sports Medicine', '10.1007/s40279-023-01978-y'], ['Spiering et coll., 2021. Dose minimale pour garder force et endurance. J Strength Cond Res', '10.1519/JSC.0000000000003964'],
  ['Bohm et coll., 2021. Mollet, tendon d\'Achille et économie de course. Proc Biol Sci', '10.1098/rspb.2020.2784'], ['Tavares et coll., 2025. Prévenir l\'épaule du nageur, essai randomisé. Healthcare', '10.3390/healthcare13050538'], ['Yoma et coll., 2022. Exercices et douleur d\'épaule chez les nageurs. J Sport Rehabil', '10.1123/jsr.2021-0403'],
  ['Pelland et coll., 2026. Volume, fréquence et gains de force. Sports Medicine', '10.1007/s40279-025-02344-w']
];
function rMethode() {
  if (!$('m-etudes').children.length) { const r = Preuves.resume(); for (const e of document.querySelectorAll('[data-e]')) e.innerHTML = r[e.dataset.e]; $('m-etudes').innerHTML = Preuves.tableau().html; }
  $('m-cout').textContent = K.q.kcalKm ? ' Ta montre compte ' + V.nb(K.q.kcalKm / K.q.poids, 2) + ' pour toi.' : '';
  const cap = M.capacites(K.q), v = { rmr: V.nb(K.q.rmr), neat: V.nb(K.q.neat), jambes: V.nb(cap.jambes), foie: V.nb(cap.foie) };
  for (const e of document.querySelectorAll('[data-q]')) e.textContent = v[e.dataset.q];
  const lis = l => l.map(([t, d]) => '<li><a href="https://doi.org/' + d + '">' + esc(t) + '</a></li>').join(''); if (!$('sources-m').children.length) $('sources-m').innerHTML = lis(SOURCES_M);
  if (!$('sources').children.length) $('sources').innerHTML = Preuves.sources() + '<li>Hexis : <a href="https://roadmancycling.com/blog/hexis-review">test indépendant</a>, <a href="https://forum.intervals.icu/t/hexis-fuelling-plans-has-integrated-with-intervals-icu/78679">intégration à Intervals.icu</a></li><li>Aliments : <a href="https://ciqual.anses.fr/">table Ciqual 2025</a>, Anses, licence ouverte Etalab</li><li>Produits d\'effort : <a href="https://fr.openfoodfacts.org/">Open Food Facts</a>, <a href="https://opendatacommons.org/licenses/odbl/1-0/">licence ODbL</a>, copie du 27 décembre 2026, et <a href="https://www.overstims.com/">overstims.com</a></li>' + (T.regarder ? '<li>Codes-barres : fiches lues à chaque scan dans <a href="https://fr.openfoodfacts.org/">Open Food Facts</a>, <a href="https://opendatacommons.org/licenses/odbl/1-0/">licence ODbL</a></li>' : '');
}

/* ───────── Messages ───────── */
let minuterie = null, defaire = null;
function bulle(texte, annuler) {
  clearTimeout(minuterie); defaire = annuler || null; $('bulle').firstElementChild.textContent = texte; $('bulle').lastElementChild.hidden = !annuler; $('bulle').hidden = false;
  minuterie = setTimeout(() => { $('bulle').hidden = true; defaire = null; }, annuler ? 9000 : 4500);
}
const ECHEC = { quota_exceeded: 'L\'espace de stockage est plein.', invalid_argument: 'Tu n\'as pas le droit d\'enregistrer dans cette page.', resource_exhausted: 'Trop d\'enregistrements d\'un coup. Attends une minute.' };
const ecrire = async (genre, id, d) => { try { const a = T.ecrit && genre === 'repas' && etat.repas.find(r => r.id === id); d === null ? await stock.enlever(genre, id) : await stock.mettre(genre, id, d); if (T.ecrit) T.ecrit(genre, id, d, a); return true; } catch (x) { bulle((ECHEC[x && x.code] || 'L\'enregistrement n\'a pas marché. Réessaie.')); return false; } };
async function copier(t, ok) { try { await navigator.clipboard.writeText(t); bulle(ok); } catch { bulle('La copie est bloquée ici. Sélectionne le texte à la main : ' + t); } }

/* ───────── Feuille « Noter » : noter.js ───────── */
const f = () => ui.f, idNeuf = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const N = Noter.creer({ $, etat, ui: () => ui, alim, habitudes: HA, oeil: OE, lecteur, K: () => K, ecrire, bulle, idNeuf, nu: d => nu(d), fermer: () => fermer(), boissons: d => miennes(d) }), ouvrir = N.ouvrir;
const RE = Recit.creer({ $, etat, ui: () => ui, alim, fiche: g => N.fiche.ouvrir(g), habitudes: HA, oeil: OE, lecteur, K: () => K, ecrire, completer: (...a) => completer(...a), noterJour: (...a) => noterJour(...a), pesees: () => PA, regler: (k, v) => regler(k, v), bulle, idNeuf, nu: d => nu(d), stock, fermer: () => fermer(), local: (k, v) => v === undefined ? lireLocal(k) : ecrireLocal(k, v) });
const NA = NageApp.creer({ $, etat, ui: () => ui, lecteur, K: () => K, ecrire, bulle, copier, nu: d => nu(d), stock, fermer: () => fermer(), regler: (k, v) => regler(k, v), demander, rendre: () => rendre() });
const PA = PeseesApp.creer({ $, etat, ui: () => ui, K: () => K, noterJour: (...a) => noterJour(...a), completer: (...a) => completer(...a), bulle, fermer: () => fermer(), boissons: d => miennes(d) });
const PD = Pendant.creer({ $, etat, ui: () => ui, K: () => K, alim, ecrire, completer: (...a) => completer(...a), bulle, fermer: () => fermer(), idNeuf, nu: d => nu(d), boissons: d => miennes(d), pesees: () => PA, noter: p => ouvrir(p) });
function fermer() { ui.feuille = false; PD.arreter(); N.arreter(); NA.arreter(); RE.arreter(); MA.arreter(); for (const d of document.querySelectorAll('dialog[open]')) d.close(); }

/* ───────── Séances ───────── */
let enSeance = null;
function editerSeance(id) {
  const J = K.jour(ui.date), s = [...J.seances, ...J.ecartees].find(x => x.id === id), neuf = !s, toi = neuf || s.source === 'toi'; enSeance = { id: neuf ? null : id, toi, s, ressenti: (s && s.ressenti) || 0, sensation: (s && s.sensation) || 0 };
  $('fs-dur').hidden = neuf ? ui.date > etat.auj : s.statut !== 'faite'; rDix();
  $('fs-role-b').hidden = neuf || toi || s.statut !== 'faite' || !Roles.groupes; $('fs-role').value = s && ['echauffement', 'seance', 'retour'].includes(s.role) ? s.role : '';
  $('ds-titre').textContent = neuf ? 'Ajouter une séance' : s.nom; for (const e of document.querySelectorAll('.fs-toi')) e.hidden = !toi;
  $('fs-sport').value = neuf ? 'course' : s.sport; $('fs-nom').value = neuf ? '' : s.nom; $('fs-debut').value = hhmm(neuf ? (ui.date === etat.auj ? Math.ceil(etat.now / 15) * 15 : 1050) : s.debut); $('fs-min').value = neuf ? '' : Math.round(s.min); $('fs-effort').value = (s && s.effort) || 'facile'; $('fs-km').value = s && s.km && toi ? s.km : ''; $('fs-kcal').value = s && s.kcal ? Math.round(s.kcal) : ''; $('fs-ajeun').checked = !!(s && s.ajeun);
  $('fs-info').textContent = neuf ? '' : s.source === 'coros' || s.source === 'intervals' ? 'Durée et calories viennent de ta montre. Une correction ici ne change rien dans ' + T.montre + '.' : s.source === 'plan' ? 'Séance du plan Intervals.icu. Une correction ici ne change rien dans Intervals.' : ''; $('fs-suppr').hidden = neuf; $('fs-suppr').textContent = toi ? 'Supprimer' : 'Pas faite';
  $('d-seance').showModal();
}
const rDix = () => { $('fs-ressenti').innerHTML = V.dix('fs-dix', enSeance.ressenti); $('fs-sens').innerHTML = V.cinq('fs-cinq', enSeance.sensation || 0); };
async function validerSeance(ev) {
  ev.preventDefault(); const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : null; }, min = Math.min(1440, num($('fs-min').value) || 0), debut = enMin($('fs-debut').value); if (!min || debut == null) { $('fs-info').textContent = 'Donne une heure et une durée.'; return; }
  await stock.attendre('seances'); const { id, toi, s } = enSeance, avant = id && etat.reglagesSeances.find(x => x.id === id), kcal = num($('fs-kcal').value), ajeun = $('fs-ajeun').checked; let d, cle = id;
  if (toi) { cle = id || idNeuf('m'); const sport = $('fs-sport').value; d = { ...(avant || {}), genre: 'manuelle', date: ui.date, sport, nom: $('fs-nom').value.trim() || { course: 'Course', velo: 'Vélo', natation: 'Natation', muscu: 'Muscu', elliptique: 'Elliptique', autre: 'Séance' }[sport], debut, min, effort: $('fs-effort').value, km: num($('fs-km').value), kcal, ajeun }; }
  else { d = { ...(avant || {}), genre: 'ajust', date: ui.date, debut, ajeun }; if (Math.abs(min - Math.round(s.min)) >= 1) d.min = min; if (kcal && Math.abs(kcal - (s.kcal || 0)) > 1) d.kcal = kcal; if (['absente', 'aconfirmer'].includes(s.statut)) d.statut = ui.date < etat.auj || (ui.date === etat.auj && debut + min <= etat.now) ? 'faite' : 'prevue'; }
  if (enSeance.ressenti || (s && s.ressenti)) d.ressenti = enSeance.ressenti; if (enSeance.sensation || (s && s.sensation)) d.sensation = enSeance.sensation; if (!$('fs-role-b').hidden && $('fs-role').value !== ((s && s.role) || '')) d.role = $('fs-role').value || 'apart';
  fermer(); if (await ecrire('seances', cle, d)) bulle('Séance enregistrée', () => ecrire('seances', cle, avant ? nu(avant) : null));
}
const nu = d => { const x = { ...d }; delete x.id; return x; };
/* Ressenti de 1 à 10, rangé avec la séance : il la suit si Coros ou Strava l'apporte plus tard. */
async function completer(id, x, date = ui.date) { await stock.attendre('seances'); const a = etat.reglagesSeances.find(y => y.id === id); return await ecrire('seances', id, { ...(a ? nu(a) : { genre: 'ajust', date }), ...x }) ? () => ecrire('seances', id, a ? nu(a) : null) : null; }
async function statut(id, v) { await stock.attendre('seances'); const a = etat.reglagesSeances.find(x => x.id === id), d = { ...(a ? nu(a) : {}), genre: 'ajust', date: ui.date, statut: v || null }; if (v === 'prevue' && d.debut == null) { const s = K.jour(ui.date).ecartees.find(x => x.id === id); const t = Math.ceil((etat.now + 45) / 15) * 15; d.debut = Math.min(t, 1435 - (s ? s.min : 60)); } if (await ecrire('seances', id, d) && v) bulle({ faite: 'Séance comptée', pasfaite: 'Séance retirée du calcul', prevue: 'Séance gardée pour plus tard' }[v], () => ecrire('seances', id, a ? nu(a) : null)); }

/* ───────── Réglages ───────── */
const modifs = {}; let attente = null; // réglages changés, pas encore enregistrés : réappliqués si la base répond entre-temps
function appliquer() { const R = { ...etat.reglages }; for (const k in modifs) if (modifs[k] === '' || modifs[k] == null) delete R[k]; else R[k] = modifs[k]; etat.reglages = R; }
function regler(k, v) {
  modifs[k] = v; appliquer(); demander(); clearTimeout(attente);
  attente = setTimeout(async () => { const envoi = { ...modifs }; if (!await stock.attendre('profil')) { bulle('Ton espace ne répond pas : ce réglage n\'est pas encore enregistré.'); return; } appliquer(); if (await ecrire('profil', '', etat.reglages)) for (const i in envoi) if (modifs[i] === envoi[i]) delete modifs[i]; }, 700);
}
const nombre = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : ''; };
const BORNES = { poids: [30, 200], mg: [3, 50], age: [10, 100], taille: [120, 230], vo2max: [20, 95], tolerance: [30, 120], sudation: [0.2, 4], ftp: [60, 600] };

/* Tout ce que l'athlète emporte. Attend que Coros et Strava aient répondu, sinon il manquerait des séances. */
async function rassembler() {
  const Z = etat.strava, la = (x, k) => x.lus[k] || x.erreurs[k], pret = () => etat.stock !== 'attente' && (etat.coros === 'absent' || coros.refus() || la(etat, 'recentes') && la(etat, 'anciennes')) && (Z.etat === 'absent' || strava.refus() || la(Z, 'recentes') && la(Z, 'muscu') && !Z.encours);
  for (let k = 0; k < 100 && !pret(); k++) await new Promise(r => setTimeout(r, 200)); return Transfert.rassembler(etat);
}

/* ───────── Boire ───────── */
let eauOuverte = ''; // jour dont on écrit le total
/* tout : le total du jour, boissons des repas comprises. Sinon, une quantité de plus. Le reste de la fiche du jour ne bouge pas. */
async function noterJour(date, x) { await stock.attendre('jours'); const a = etat.joursDoc.find(j => j.id === date), d = { ...(a ? nu(a) : {}), date, ...x }; if (!d.eau) delete d.eau; if (!d.poids) delete d.poids; return await ecrire('jours', date, d) ? () => ecrire('jours', date, a ? nu(a) : null) : null; }
async function noterEau(ml, tout) {
  const date = ui.date, x = K.jour(date).eau, n = Math.max(0, Math.round(tout ? ml : (x.tout ? x.bu : x.dit) + ml)), defaire = await noterJour(date, { eau: n ? { ml: n, ...(tout || x.tout ? { tout: true } : {}), maj: new Date().toISOString() } : null });
  if (defaire) bulle(tout ? (n ? V.bus(n) + ' L notés pour la journée' : 'Eau de la journée effacée') : (ml >= 1000 ? V.bus(ml) + ' L' : ml + ' ml') + ' de plus, ' + V.bus(x.bu + ml) + ' L en tout', defaire);
}
/* De l'eau bue maintenant porte son heure : elle se range d'elle-même avant, pendant ou après la séance. Deux prises en un quart d'heure n'en font qu'une. Un autre jour, l'heure n'est pas connue : elle rejoint le total. */
const EAU = '18066', quEau = r => (r.items || []).length === 1 && r.items[0].code === EAU && !r.saute;
async function boireEau(ml) {
  const d = ui.date, a = alim.un('ciqual', EAU); if (d !== etat.auj || !a) return noterEau(ml);
  const J = K.jour(d), s = J.seances.find(x => x.heureSure && x.statut === 'prevue' && x.debut <= etat.now && x.fin > etat.now), type = s ? 'pendant' : 'boisson', avant = etat.repas.filter(r => r.date === d && r.type === type && (r.seance || null) === (s ? s.id : null) && quEau(r) && Math.abs(enMin(r.hm) - etat.now) <= 15).pop();
  const id = avant ? avant.id : idNeuf('r'), quand = new Date().toISOString(), doc = { date: d, type, seance: s ? s.id : null, hm: avant ? avant.hm : hhmm(etat.now), items: [Noter.copie(alim.ligne(a, ml + (avant ? avant.items[0].g : 0)))], cree: avant ? avant.cree : quand, maj: quand };
  if (await ecrire('repas', id, doc)) bulle(Boissons.mesure(ml) + ' d\'eau' + (s ? ', pendant « ' + s.nom + ' »' : '') + '. En tout : ' + V.bus(J.eau.bu + ml) + ' L', () => ecrire('repas', id, avant ? nu(avant) : null));
}
/* « 2,5 » est en litres, « 75 » en centilitres, « 1500 » en millilitres. */
const enMl = t => { const v = parseFloat(String(t).replace(',', '.')); return !isFinite(v) || v < 0 ? null : v <= 12 ? v * 1000 : v < 100 ? v * 10 : v <= 12000 ? v : null; };

/* ───────── Actions ───────── */
/* Ce qui est déplié : le haut du jour, une séance, une case, « Boire », le bilan. */
const voir = { jour: lireLocal('detail') === 'true', fiche: '', moment: null, plusBoire: false, plusBilan: false };
const versJour = d => { ui.date = d; ui.vue = 'jour'; if (location.hash !== '#jour') location.hash = 'jour'; rendre(); scrollTo(0, 0); };
const texteJour = J => T.appli + ', ' + V.jourLong(J.date) + '\nÉnergie : ' + V.nb(J.mange.k) + ' kcal (cible ' + V.nb(J.cible.kcal) + ')\nGlucides : ' + V.nb(J.mange.G) + ' g (cible ' + J.cible.G + ')\nProtéines : ' + V.nb(J.mange.P) + ' g\nLipides : ' + V.nb(J.mange.L) + ' g' + (J.eau.bu ? '\nEau : ' + V.litres(J.eau.bu) + ' L (repère ' + V.litres(J.eau.cible) + ')' : '') + J.seances.filter(s => s.pendant.mange || s.ressenti).map(s => '\n' + s.nom + ' : ' + [s.pendant.mange ? s.pendant.mange + ' g de glucides pendant' : '', s.ressenti ? 'ressenti ' + s.ressenti + ' sur 10' : ''].filter(Boolean).join(', ')).join('');
const A = {
  fermer, annuler: () => { const g = defaire; $('bulle').hidden = true; defaire = null; if (g) g(); },
  aide: b => { const v = $('v-profil').classList.toggle('aide'); b.setAttribute('aria-pressed', v); b.textContent = v ? 'Cacher les explications' : 'Voir les explications'; },
  'plus-jour': () => { voir.jour = !voir.jour; ecrireLocal('detail', voir.jour); rendre(); }, 'plus-boire': () => { voir.plusBoire = !voir.plusBoire; rendre(); }, 'plus-bilan': () => { voir.plusBilan = !voir.plusBilan; rendre(); },
  'fiche-seance': b => { voir.fiche = voir.fiche === b.dataset.id ? '' : b.dataset.id; rendre(); }, moment: b => { const { id, v } = b.dataset, m = voir.moment; voir.moment = m && m.id === id && m.cle === v ? null : { id, cle: v }; rendre(); },
  faim: async () => { const v = K.q.faim > 0 ? null : 10; await regler('faim', v); bulle(v ? 'Ta cible monte de 10 %. Surveille ton poids dans « Semaine ».' : 'Ta cible revient à la normale'); },
  decale: b => { ui.date = C.decaler(ui.date, +b.dataset.v); rendre(); }, aujourdhui: () => { ui.date = etat.auj; rendre(); }, jour: b => versJour(b.dataset.v),
  'noter-creneau': b => { const x = K.jour(ui.date).creneaux.find(c => c.id === b.dataset.v), r = x.repas.find(m => (m.items || []).length); r ? A['ouvrir-repas']({ dataset: { id: r.id } }) : ouvrir({ type: b.dataset.v, choisi: true, date: ui.date, id: x.repas[0] ? x.repas[0].id : null }); },
  'noter-seance': b => ouvrir({ date: ui.date, autour: { id: b.dataset.id, dans: b.dataset.id, cle: b.dataset.v } }),
  'ouvrir-repas': b => { const r = etat.repas.find(x => x.id === b.dataset.id); if (r) ouvrir({ id: r.id, type: r.type, seance: r.seance, date: r.date, hm: r.hm, items: JSON.parse(JSON.stringify(r.items || [])), cree: r.cree }); },
  'supprimer-repas': async () => { const r = etat.repas.find(x => x.id === f().id); fermer(); ui.f = vide(); if (r && await ecrire('repas', r.id, null)) bulle('Repas supprimé', () => ecrire('repas', r.id, nu(r))); },
  habitude: async b => {
    const t = b.dataset.v, x = usuels(t)[+b.dataset.n || 0], c = K.jour(ui.date).creneaux.find(y => y.id === t); if (!x || (c && c.note)) return; b.disabled = true; const h = c ? c.h : K.H[t], id = idNeuf('r'), quand = new Date().toISOString();
    const d = { date: ui.date, type: t, seance: null, hm: hhmm(ui.date === etat.auj && Math.abs(etat.now - h) < 95 ? etat.now : h), items: x.repas.items.map(Noter.copie), cree: quand, maj: quand }; if (await ecrire('repas', id, d)) bulle(NOMS[t] + ' noté, comme ' + (x.comme || 'd\'habitude'), () => ecrire('repas', id, null)); else b.disabled = false;
  },
  sauter: async b => { const t = b.dataset.v, id = idNeuf('r'); if (await ecrire('repas', id, { date: ui.date, type: t, hm: hhmm(K.H[t]), items: [], saute: true, cree: new Date().toISOString() })) bulle(NOMS[t] + ' sauté', () => ecrire('repas', id, null)); },
  remettre: async b => { for (const r of etat.repas.filter(x => x.date === ui.date && x.type === b.dataset.v && x.saute)) await ecrire('repas', r.id, null); },
  assiette: b => { const k = ui.date + b.dataset.v; ouvertes.has(k) ? ouvertes.delete(k) : ouvertes.add(k); rendre(); }, 'autre-assiette': b => { const k = ui.date + b.dataset.v; rangs[k] = (rangs[k] || 0) + 1; rendre(); },
  'noter-assiette': b => { const x = K.jour(ui.date).creneaux.find(c => c.id === b.dataset.v), n = x.note, p = Assiettes.composer(x.id, { G: Math.max(0, x.vise - (n ? x.mange.G : 0)), P: Math.max(0, x.P - (n ? x.mange.P : 0)), L: Math.max(0, x.L - (n ? x.mange.L : 0)) }, rangs[ui.date + x.id] || 0, alim.courants, { vege: K.q.regime === 'vege' }); if (ui.date > etat.auj) return bulle('Tu pourras le noter ce jour-là.'); ouvrir({ type: x.id, date: ui.date, items: p.items.map(i => alim.ligne(alim.un('ciqual', i.code), i.g)) }); },
  complet: b => A['tout-note'](null, b.checked), 'tout-note': async (b, v = true) => { const f = await noterJour(ui.date, { complet: v }); if (f) bulle(v ? 'Journée complète : elle compte dans ton bilan' : 'Journée rouverte', f); },
  /* Une boisson qui revient, d'une touche. Celle d'une séance rejoint la séance en cours, ou finie depuis peu ; les autres restent à part des repas. */
  boisson: async b => {
    const d = ui.date, auj = d === etat.auj, x = miennes(d)[+b.dataset.n]; if (!x) return; b.disabled = true; const marge = x.type === 'pendant' ? 240 : x.effort ? 30 : -1;
    const S = marge < 0 ? [] : K.jour(d).seances.filter(s => !auj || s.debut <= etat.now && etat.now - s.fin < marge), E = S.filter(y => y.sport !== 'muscu'), l = E.length ? E : S, s = auj ? l[l.length - 1] : l.slice().sort((a, y) => y.min - a.min)[0], id = idNeuf('r'), quand = new Date().toISOString();
    const doc = { date: d, type: s ? 'pendant' : 'boisson', seance: s ? s.id : null, hm: hhmm(s ? s.debut + s.min / 2 : auj ? etat.now : enMin(x.hm) ?? K.H.gouter), items: x.items.map(Noter.copie), cree: quand, maj: quand };
    if (await ecrire('repas', id, doc)) bulle(Boissons.nom(x.items) + ' : ' + Boissons.detail(x.items) + (s ? ', pendant « ' + s.nom + ' »' : ''), () => ecrire('repas', id, null)); else b.disabled = false;
  },
  poids: b => PA.ouvrir(b.dataset.v, b.dataset.id),
  'eau-plus': b => boireEau(+b.dataset.v), 'eau-ouvrir': () => { eauOuverte = eauOuverte === ui.date ? '' : ui.date; if (document.activeElement) document.activeElement.blur(); rendre(); const e = $('eau-total'); if (e) { e.focus(); e.select(); } },
  'eau-ok': () => { const e = $('eau-total'), v = enMl(e.value || '0'); if (v == null) return bulle('Donne une quantité en litres, comme 2,5.'); e.blur(); eauOuverte = ''; noterEau(v, true); },
  'ajouter-seance': () => editerSeance(null), 'editer-seance': b => editerSeance(b.dataset.id), statut: b => statut(b.dataset.id, b.dataset.v),
  'retirer-seance': async () => { const { id, toi } = enSeance, a = etat.reglagesSeances.find(x => x.id === id); fermer(); if (!toi) return statut(id, 'pasfaite'); if (await ecrire('seances', id, null)) bulle('Séance supprimée', () => ecrire('seances', id, nu(a))); },
  role: async b => {
    const J = K.jour(ui.date), ids = b.dataset.ids.split(' '), l = ids.map(i => J.seances.find(s => s.id === i)).filter(Boolean), r = Roles.ranger(l, b.dataset.v), D0 = []; for (const s of l) { const d = await completer(s.id, { role: r[s.id] }); if (!d) return; D0.push(d); }
    const n = Object.values(r); bulle(b.dataset.v ? 'Rangé : ' + (n.includes('echauffement') ? 'échauffement, ' : '') + 'séance' + (n.includes('retour') ? ', retour au calme' : '') : 'Gardées comme des séances à part', async () => { for (const f of D0.reverse()) await f(); });
  },
  sensation: async b => { const v = +b.dataset.v, d = await completer(b.dataset.id, { sensation: v }); if (d) bulle('Noté : ' + Roles.DITES[v], d); }, 'fs-cinq': b => { const v = +b.dataset.v; enSeance.sensation = enSeance.sensation === v ? 0 : v; rDix(); },
  ressenti: async b => { const v = +b.dataset.v, d = await completer(b.dataset.id, { ressenti: v }); if (d) bulle('Ressenti noté : ' + v + ' sur 10, ' + V.CR10[v], d); }, 'fs-dix': b => { const v = +b.dataset.v; enSeance.ressenti = enSeance.ressenti === v ? 0 : v; rDix(); const e = $('fs-ressenti').querySelector('[data-v="' + v + '"]'); if (e) e.focus(); },
  'emporter-fichier': async b => {
    const mot = b.textContent; b.disabled = true; b.textContent = 'Je rassemble tes données…';
    try { const dl = await D.use('downloads'), t = JSON.stringify(await rassembler()); await dl.save({ filename: 'mes-donnees-ravito.txt', data: new Blob([t], { type: 'text/plain' }) }); bulle('Fichier enregistré : ouvre-le dans l\'appli du téléphone'); }
    catch (x) { if (!x || x.code !== 'declined') { b.hidden = true; bulle('Le fichier ne peut pas être enregistré ici. Utilise « Copier mes données ».'); } } finally { b.disabled = false; b.textContent = mot; }
  },
  emporter: async b => { // le texte se prépare pendant la copie : Safari veut que la copie parte du geste
    const p = rassembler().then(Transfert.emballer), z = $('p-emporter-texte'), mot = b.textContent; b.disabled = true; b.textContent = 'Je rassemble tes données…';
    try { let ok = false; try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': p.then(t => new Blob([t], { type: 'text/plain' })) })]); ok = true; } catch { try { await navigator.clipboard.writeText(await p); ok = true; } catch {} }
      z.hidden = ok; if (ok) bulle('Copié : ' + etat.repas.filter(r => (r.items || []).length).length + ' repas et tes séances. Colle-les dans l\'appli du téléphone.'); else { z.value = await p; z.focus(); z.select(); bulle('La copie est bloquée ici. Maintiens le doigt sur le texte, puis choisis Tout sélectionner et Copier.'); } } finally { b.disabled = false; b.textContent = mot; } },
  copier: () => copier(texteJour(K.jour(ui.date)), 'Bilan copié : colle-le dans les notes du jour dans Intervals'),
  envoyer: async b => { const J = K.jour(ui.date); b.disabled = true; try { await coros.envoyer({ date: J.date, calories_consumed: Math.round(J.mange.k), carbohydrates: Math.round(J.mange.G), protein: Math.round(J.mange.P), fat_total: Math.round(J.mange.L), ...(J.eau.bu ? { hydration_liters: Math.round(J.eau.bu / 10) / 100 } : {}) }); bulle('Envoyé dans ton bien-être Intervals du ' + V.jourCourt(J.date)); } catch (e) { const c = e && e.code; if (c === 'cancelled') bulle('Envoi annulé'); else if (c === 'server_not_connected') { etat.intervals = false; demander(); bulle('Intervals n\'est joignable que depuis l\'app Claude de ton ordinateur. Utilise « Copier ».'); } else bulle('Intervals a refusé : ' + ((e && e.message) || 'erreur inconnue').slice(0, 140)); } finally { b.disabled = false; } },
  actualiser: async () => { if (T.relire) return T.relire(); if (ui.part === 'm' && VUES[ui.vue]) return MA.actions['m-relire'](); if (etat.coros === 'absent') { bulle('Coros n\'est pas accessible dans cette vue'); return; } $('etat-coros').lastElementChild.textContent = 'Lecture…'; await Promise.all([coros.relire(), etat.strava.lus.recentes ? strava.relire() : null]); const r = coros.refus(); bulle(r ? r.texte : Object.keys(etat.erreurs).length ? 'Une partie de Coros n\'a pas répondu. Réessaie dans un moment.' : 'Séances et plan à jour'); },
  'seg-plus': () => { ui.course.segments.push({ sport: 'course', min: 30, p: .78 }); ui.course.modele = 'libre'; rendre(); }, 'seg-moins': b => { ui.course.segments.splice(+b.dataset.v, 1); ui.course.modele = 'libre'; document.activeElement.blur(); rendre(); },
  'course-ouvrir': b => { const x = etat.reglagesSeances.find(y => y.id === b.dataset.id); if (x) { ui.course = { modele: V.FORMATS[x.modele] ? x.modele : 'libre', segments: x.segments.map(s => ({ ...s })), depart: hhmm(x.debut), meteo: x.meteo || 'doux', date: x.date, rang: 0 }; rendre(); } },
  'course-repas': () => { ui.course.rang++; rendre(); }, 'copier-course': () => copier($('c-plan').innerText.replace(/\n?(Autre idée|Ajouter à ma semaine|Copier le plan)\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), 'Plan copié'),
  'inscrire-course': async () => { const c = ui.course, id = 'm-course-' + c.date, a = etat.reglagesSeances.find(x => x.id === id), tot = c.segments.reduce((s, x) => s + x.min, 0), sports = [...new Set(c.segments.map(s => s.sport))];
    const d = { genre: 'manuelle', course: true, modele: c.modele, date: c.date, nom: c.modele === 'libre' ? 'Course' : V.FORMATS[c.modele][0], sport: sports.length > 1 ? (sports.includes('velo') ? 'velo' : 'course') : sports[0], debut: enMin(c.depart) ?? 600, min: tot, segments: c.segments.map(s => ({ ...s })), meteo: c.meteo, effort: 'dur' }; if (await ecrire('seances', id, d)) bulle('Course ajoutée le ' + V.jourCourt(c.date).replace(/\.$/, '') + ' : tes cibles de la veille montent', () => ecrire('seances', id, a ? nu(a) : null)); },
...N.actions, ...PD.actions, ...NA.actions, ...RE.actions, ...MA.actions, ...(T.actions || {}), 'un-repas': () => { fermer(); ouvrir(); }
};

/* ───────── Écouteurs ───────── */
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b && !b.disabled && b.type !== 'checkbox' && A[b.dataset.a]) A[b.dataset.a](b); });
document.addEventListener('focusin', ev => { const e = ev.target; if (e.closest && e.closest('#dm-corps .cl') && e.select) setTimeout(() => { if (document.activeElement === e) e.select(); }, 0); }); // un nombre touché se remplace en tapant
document.addEventListener('change', ev => {
  const e = ev.target; if (e.dataset.a === 'complet') return A.complet(e); if (e.dataset.c) return MA.saisir(e.dataset.c, e.value); if (N.changer(e) || PD.changer(e) || NA.changer(e) || RE.changer(e)) return;
  if (e.dataset.r) { let v = e.value; const b = BORNES[e.dataset.r]; if (b) { v = nombre(v); if (v !== '') v = M.borne(v, b[0], b[1]); if (e.dataset.r === 'tolerance' && v === 60) v = 60; } regler(e.dataset.r, v); }
  if (e.dataset.h) { const m = enMin(e.value); if (m != null) e.dataset.h === 'lever' ? regler('lever', m) : regler('horaires', { ...(etat.reglages.horaires || {}), [e.dataset.h]: m }); }
  if (e.id === 'c-modele') { ui.course.modele = e.value; if (e.value !== 'libre') ui.course.segments = V.parties(e.value, K.q); e.blur(); rendre(); } if (e.id === 'c-depart') { ui.course.depart = e.value || '10:00'; rendre(); } if (e.id === 'c-meteo') { ui.course.meteo = e.value; rendre(); } if (e.id === 'c-date') { ui.course.date = e.value; rendre(); }
  if (e.dataset.seg) { const s = ui.course.segments[+e.dataset.seg], k = e.dataset.k; if (k === 'min') s.min = M.borne(Math.round(nombre(e.value) || s.min), 1, 1440); else s[k] = k === 'p' ? +e.value : e.value; if (k !== 'p') ui.course.modele = ui.course.modele === 'libre' || k === 'sport' ? 'libre' : ui.course.modele; rendre(); }
});
document.addEventListener('input', ev => {
  const e = ev.target; if (N.taper(e) || PD.taper(e) || NA.taper(e) || RE.taper(e) || MA.taper(e)) return; if (e.id === 'me-cherche') MA.filtrer(e.value); if (e.id === 'p-tolerance') $('o-tolerance').textContent = e.value + ' g/h';
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'eau-total') { ev.preventDefault(); A['eau-ok'](); } });
$('fs').addEventListener('submit', validerSeance); $('fpd').addEventListener('submit', ev => { ev.preventDefault(); PD.enregistrer(); }); $('fpo').addEventListener('submit', ev => { ev.preventDefault(); PA.enregistrer(); }); for (const t of ['input', 'change']) $('fpo').addEventListener(t, () => PA.calculer()); for (const t of ['pointerdown', 'pointermove']) $('s-poids').addEventListener(t, PeseesApp.montrer);
$('fp').addEventListener('submit', N.fiche.valider);
for (const d of document.querySelectorAll('dialog')) { d.addEventListener('close', () => { if (d.id === 'feuille') ui.feuille = false; if (d.id === 'd-muscu') { MA.arreter(); ui.m.corr = null; } if (d.id === 'd-nage') NA.arreter(); if (d.id === 'd-pendant') PD.arreter(); if (d.id === 'd-recit') RE.arreter(); }); d.addEventListener('click', ev => { if (ev.target === d) d.id === 'd-produit' ? N.actions['produit-fermer']() : ['d-retours', 'd-ia', 'd-cle', 'd-photo'].includes(d.id) ? d.close() : fermer(); }); }
document.addEventListener('toggle', ev => { const k = ev.target.dataset && ev.target.dataset.pli; if (k && document.contains(ev.target)) plis[ev.target.open ? 'add' : 'delete'](ui.date + k); }, true); // une explication ouverte le reste quand la page se met à jour
$('m-produits').addEventListener('toggle', ev => { if (ev.target.open && etat.produits.length) $('m-produits-table').innerHTML = V.tableProduits(etat.produits); });
$('cuve').querySelector('details').addEventListener('toggle', ev => { if (ev.target.open) $('cuve-table').innerHTML = Graphes.tableCuve(K.reservoir(ui.date), K.jour(ui.date)); });
const suivre = () => { const v = location.hash.slice(1), ok = v in VUES ? v : 'jour'; if (ok !== ui.vue) { ui.vue = ok; rendre(); scrollTo(0, 0); } };
addEventListener('hashchange', suivre);
let largeur = 0, vuLarge = innerWidth; const ro = new ResizeObserver(() => { const w = $('cuve').clientWidth; if (w && Math.abs(w - largeur) > 2) { largeur = w; if (ui.vue === 'jour' && K && !$('cuve').hidden) Graphes.cuve($('cuve'), K.reservoir(ui.date), K.jour(ui.date), { now: etat.now }); } if (VUES[ui.vue] === 'm' && innerWidth !== vuLarge) { vuLarge = innerWidth; demander(); } }); ro.observe($('cuve')); ro.observe(document.body);
/* Le temps passe : l'heure change la consigne, minuit change de jour. */
setInterval(() => { const d = new Date(), j = C.jourLocal(d); etat.now = d.getHours() * 60 + d.getMinutes(); if (j !== etat.auj) { const suit = ui.date === etat.auj; etat.auj = j; if (suit) ui.date = j; coros.changerJour(); strava.changerJour(); } if (!document.hidden && !document.querySelector('dialog[open]') && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) demander(); }, 60000);

/* ───────── Départ ───────── */
/* Une nouvelle version de la page recharge tout : on garde ce qui était tapé et pas encore enregistré. */
const CHAMPS_SEANCE = ['fs-sport', 'fs-nom', 'fs-debut', 'fs-min', 'fs-effort', 'fs-km', 'fs-kcal', 'fs-ajeun'];
const releve = l => Object.fromEntries(l.map(i => [i, $(i).type === 'checkbox' ? $(i).checked : $(i).value])), remplir = o => { for (const i in o) if ($(i)) $(i).type === 'checkbox' ? $(i).checked = o[i] : $(i).value = o[i]; };
let reprise = null; // séance en cours de saisie, rouverte dès que ses données sont là
function reprendreSeance() { if (reprise && reprise.nage) { if (NA.rouvrir(reprise.nage)) reprise = null; return; } if (!reprise) return; const J = K.jour(ui.date); if (reprise.id && ![...J.seances, ...J.ecartees].some(x => x.id === reprise.id)) return; const r = reprise; reprise = null; editerSeance(r.id); remplir(r.champs); enSeance.ressenti = r.ressenti || 0; enSeance.sensation = r.sensation || 0; rDix(); }
function partir(garde) {
  if (garde && garde.v === 1) { ui = { ...ui, ...garde.ui, f: { ...vide(), ...(garde.ui.f || {}) }, m: { ...MuscuApp.neuf(), ...(garde.ui.m || {}) } }; if (ui.date < C.decaler(etat.auj, -60)) ui.date = etat.auj; }
  if (garde && garde.v === 1) reprise = garde.seance || null;
  const h = location.hash.slice(1); if (h in VUES) ui.vue = h; if (!(ui.vue in VUES)) ui.vue = 'jour';
  const reprendre = ui.feuille; ui.feuille = false; rendre(); MA.rouvrir(); setTimeout(() => { patience = true; demander(); }, 12000);
  alim.charger().then(() => { etat.produits = alim.produits; demander(); requestAnimationFrame(() => { if (reprendre) ouvrir(ui.f); if (garde && garde.recit && ui.recit) RE.ouvrir({ date: ui.recit.date }); if (garde && garde.fiche) N.fiche.rouvrir(garde.fiche); }); setTimeout(() => alim.completer().catch(() => {}), 1500); }).catch(() => bulle('Les aliments n\'ont pas pu être chargés. Recharge la page.'));
  coros.ouvrir().then(async m => { strava.ouvrir(m); if (m) { etat.intervals = await coros.intervals(); demander(); } });
  stock.ouvrir(); ouvrirIA(); D.use('tts').then(v => { if (v) RE.voix(v); }); D.use('downloads').then(d => { NA.telecharger(d); const b = $('p-emporter-fichier'); if (b) b.hidden = !d; });
  D.use('dictation').then(d => { const c = d && D.canaux(d); N.dictee(c && c('repas')); NA.dictee(c && c('nage')); RE.dictee(c && c('recit')); MA.dictee(c && c('muscu')); if (T.dicteeRetours) T.dicteeRetours(c && c('retours')); });
}
const ouvrirIA = () => lecteur.ouvrir().then(r => { N.claude(r); NA.claude(r); RE.claude(r); return r; });
if (T.brancher) T.brancher({ etat, oeil: OE, ui: () => ui, K: () => K, stock, alim, ecrire, bulle, demander, rendre: () => rendre(), fermer: () => fermer(), ouvrirIA, recit: g => RE.ouvrir(g), photos: l => RE.photos(l), relirePhoto: p => RE.relire(p), recitRendre: () => RE.rendre(), noter: g => ouvrir(g), fiche: g => N.fiche.ouvrir(g), actions: A, nu, idNeuf, coros, strava, regler, natation: (s, d) => NA.fabriquer(s, d), muscu: () => MA.liens() });
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ v: 1, ui: JSON.parse(JSON.stringify(ui)), fiche: N.fiche.garde(), recit: $('d-recit').open, seance: $('d-nage').open ? { nage: NA.garde() } : $('d-seance').open ? { id: enSeance.id, champs: releve(CHAMPS_SEANCE), ressenti: enSeance.ressenti, sensation: enSeance.sensation } : null }));
if (hot && hot.ready) hot.ready(partir); else partir((hot && hot.data) || null);
}
