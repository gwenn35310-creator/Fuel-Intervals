/* retours.js : la boîte à retours. L'appli y note ce qu'elle n'a pas compris, ce que l'athlète corrige et ses bugs, avec les derniers gestes.
   Tout reste sur le téléphone : rien ne part tant que l'athlète ne copie pas. Chargé juste après socle.js, pour voir aussi les bugs du démarrage. */
(function (racine) {
'use strict';
const S = racine.Socle, MAX = 150, JOURS = 30, GARDES = 7, $ = id => document.getElementById(id);
let l = [], pret = false, minuterie = null, rang = 0, O = null, dictee = null, dit = ''; const pas = [];

/* ───────── Ce qui entre ───────── */
/* Ni clé, ni identifiant, ni adresse : ce qui y ressemble est masqué avant d'être rangé. D'une adresse de l'appli, il ne reste que le nom du fichier. */
const masquer = t => String(t == null ? '' : t).replace(/\b(?:gsk_|sk-|xai-|AIza)[\w-]+/g, '[clé]').replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}\b/gi, '[adresse]')
  .replace(/\bhttps?:\/\/[^\s"')]+/g, u => { try { const x = new URL(u); return x.origin === location.origin ? x.pathname.split('/').pop() || 'index.html' : x.host + x.pathname; } catch { return '[lien]'; } })
  .replace(/\bi\d{4,}\b/g, '[id]').replace(/\b(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{20,}\b/gi, '[code]').replace(/\s+/g, ' ').trim();
const LONG = { dit: 500, phrase: 500, texte: 900, compris: 500, vu: 400, garde: 700, pile: 500 }, GESTES = new Set(['bug', 'note', 'micro', 'intervals', 'ia']);
/* Les derniers gestes : le nom des boutons et des écrans, jamais ce qui est écrit. */
const geste = m => { pas.push([Date.now(), m]); if (pas.length > 30) pas.shift(); };
const gestes = () => { const t = Date.now(); return pas.slice(-12).map(([q, m]) => m + ' (' + Math.round((t - q) / 1000) + ' s)').join(', '); };
/* g : le genre. d : des valeurs simples. Deux fois la même chose, c'est une ligne et un compte. */
function noter(g, d = {}) {
  try {
    const x = { id: Date.now().toString(36) + (rang++) + Math.random().toString(36).slice(2, 6), t: Date.now(), g, d: {}, n: 1 }; for (const [k, v] of Object.entries(d)) if (v != null && v !== '' && v !== false) x.d[k] = typeof v === 'number' ? v : masquer(v).slice(0, LONG[k] || 240);
    const cle = y => y.g + JSON.stringify(y.d), deja = g !== 'note' && l.find(y => !y.e && cle(y) === cle(x)); if (deja) { deja.n++; deja.t = x.t; } else { if (GESTES.has(g)) x.pas = gestes(); l.push(x); } garder(); return x;
  } catch { return null; } // la boîte ne doit jamais gêner l'appli
}
function garder() { clearTimeout(minuterie); minuterie = setTimeout(ranger, 400); if (O) { O.demander(); if ($('d-retours').open) rListe(); } }
async function ranger() { clearTimeout(minuterie); minuterie = null; if (!pret) return; const t = Date.now(); l = l.filter(x => x.t > t - JOURS * 864e5 && !(x.e && x.e < t - GARDES * 864e5)).slice(-MAX); try { await S.ecrire('divers', 'retours', l); } catch { /* sans stockage, la boîte vit le temps de la page */ } }
S.lire('divers', 'retours').then(v => { l = (Array.isArray(v) ? v.filter(x => x && x.g && x.d) : []).concat(l); }, () => {}).then(() => { pret = true; if (l.length) garder(); });
racine.addEventListener('pagehide', () => { if (minuterie) ranger(); });

/* ───────── Les bugs ───────── */
const BRUIT = /ResizeObserver|^Script error\.?$|AbortError|aborted|annulé|^stopped$/i, VOULUS = new Set(['stopped', 'cancelled', 'declined', 'hors_ligne', 'reseau']);
const pile = x => String(x && x.stack || '').split('\n').filter(y => y.trim() && y.trim() !== String(x.message || '') && !/^\w*Error\b/.test(y.trim())).slice(0, 5).map(y => masquer(y.trim().replace(/^at /, ''))).join(' < ');
racine.addEventListener('error', ev => {
  const c = ev.target; if (c && c !== racine && c.tagName) { if (/^(?:SCRIPT|LINK)$/.test(c.tagName)) noter('bug', { message: 'fichier pas chargé : ' + (c.src || c.href) }); return; }
  if (BRUIT.test(ev.message || '')) return; noter('bug', { message: ev.message, ou: [ev.filename, ev.lineno, ev.colno].filter(Boolean).join(':'), pile: pile(ev.error) });
}, true);
racine.addEventListener('unhandledrejection', ev => { const x = ev.reason, m = String(x && x.message || x || ''); if (BRUIT.test(m) || BRUIT.test(x && x.name || '') || VOULUS.has(x && x.code)) return; noter('bug', { message: 'promesse : ' + m, code: x && x.code, pile: pile(x) }); });
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-a], label[for], summary'); if (!b) return; const v = b.dataset.v || ''; geste((b.dataset.a || b.htmlFor || 'details') + (/^[a-z]{1,12}$/.test(v) ? '=' + v : '')); }, true);
document.addEventListener('change', ev => { if (ev.target.type === 'file') geste('fichier ' + ev.target.id); }, true); racine.addEventListener('hashchange', () => geste('écran ' + location.hash.slice(1, 20)));
document.addEventListener('visibilitychange', () => geste(document.hidden ? 'au fond' : 'revenue')); for (const n of ['online', 'offline']) racine.addEventListener(n, () => geste(n === 'online' ? 'réseau revenu' : 'réseau perdu'));

/* ───────── Ce qui sort ───────── */
const heureDe = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return z(d.getDate()) + '/' + z(d.getMonth() + 1) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }, g = v => '« ' + v + ' »';
const QUOI = { phrase: 'Phrase', aliment: 'Aliment corrigé', quantite: 'Quantité corrigée', retire: 'Aliment retiré', photo: 'Photo', code: 'Code-barres', bug: 'Bug', intervals: 'Intervals', ia: 'IA', micro: 'Micro', note: 'Ce que tu as signalé' }, D_OU = { photo: 'vu sur la photo', quantite: 'quantité vue sur la photo', habituel: 'quantité habituelle', estime: 'quantité estimée' };
/* Une entrée en clair : un titre, puis une ligne par détail. */
function decrire({ g: k, d, n, pas: p }) {
  const L = [], suite = d.phrase ? 'dans ' + g(d.phrase) : ''; let t = QUOI[k] || k;
  if (k === 'phrase') { L.push(g(d.dit)); if (d.mots) L.push('Pas compris : ' + d.mots); L.push(d.compris ? 'Compris : ' + d.compris : 'Rien de compris'); }
  else if (k === 'aliment') L.push((d.dit ? g(d.dit) + ' : ' : '') + d.avant + ' → ' + d.apres, suite);
  else if (k === 'quantite') L.push(d.nom + ' : ' + d.de + ' → ' + d.a + (d.vu ? ' (' + (D_OU[d.vu] || d.vu) + ')' : ''), suite);
  else if (k === 'retire') L.push(d.nom + (d.dit ? ', pour ' + g(d.dit) : '') + (d.vu ? ' (' + (D_OU[d.vu] || d.vu) + ')' : ''), suite);
  else if (k === 'photo') { if (d.vu) L.push('Vu : ' + d.vu); if (d.garde) L.push('Enregistré : ' + d.garde); if (d.inconnus) L.push('Sans le connaître : ' + d.inconnus); if (d.probleme) L.push(d.probleme); if (d.phrase) L.push('Dit avec : ' + g(d.phrase)); if (d.s) L.push(d.s + ' s'); }
  else if (k === 'code') L.push(d.ean + ' : ' + d.probleme);
  else if (k === 'note') L.push(g(d.texte), d.ecran ? 'Écran : ' + d.ecran : '');
  else L.push([d.message, d.quoi, d.code].filter(Boolean).join(', '), d.detail, d.ou ? 'Où : ' + d.ou : '', d.pile ? 'Pile : ' + d.pile : '');
  if (p) L.push('Juste avant : ' + p); if (n > 1) t += ', ' + n + ' fois'; return { t, L: L.filter(Boolean) };
}
const nouveaux = () => l.filter(x => !x.e), derniers = () => { const m = Math.max(0, ...l.map(x => x.e || 0)); return m ? l.filter(x => x.e === m) : []; };
/* Le texte à coller. Les plus récents d'abord ; au-delà de 9 000 signes, les plus vieux attendent la fois suivante. */
function texte(liste) {
  const tete = ['RETOURS DE FUEL INTERVALS, ' + heureDe(Date.now())].concat(O ? O.etat() : []).map(masquer).join('\n'), B = [], pris = []; let n = tete.length;
  for (const x of liste.slice().reverse()) { const { t, L } = decrire(x), b = (B.length + 1) + '. ' + t + ', ' + heureDe(x.t) + '\n' + L.map(y => '   ' + y).join('\n'); if (B.length && n + b.length > 9000) break; n += b.length; B.push(b); pris.push(x); }
  return { t: tete + '\n\n' + (B.join('\n') || 'Rien à signaler.'), pris, reste: liste.length - pris.length };
}
const compter = () => { const n = nouveaux(), c = [['note', 'signalement', 'signalements'], ['bug', 'bug', 'bugs'], ['phrase', 'phrase pas comprise', 'phrases pas comprises'], ['corrige', 'correction', 'corrections'], ['photo', 'photo', 'photos'], ['autre', 'autre', 'autres']].map(([k, un, des]) => { const m = n.filter(x => (({ aliment: 'corrige', quantite: 'corrige', retire: 'corrige', code: 'photo', note: 'note', bug: 'bug', phrase: 'phrase', photo: 'photo' })[x.g] || 'autre') === k).length; return m ? m + ' ' + (m > 1 ? des : un) : ''; }).filter(Boolean); return { n: n.length, dire: c.length < 2 ? c.join('') : c.slice(0, -1).join(', ') + ' et ' + c[c.length - 1] }; };

/* ───────── La fenêtre et le Profil ───────── */
const info = t => { $('tr-info').textContent = t; };
function rListe() {
  const esc = racine.Graphes.esc, croix = racine.Noter.croix, n = nouveaux().slice().reverse(), ancien = !n.length && derniers().length;
  $('tr-liste').innerHTML = n.length ? '<p class="petit-titre">Dans la boîte</p><ul class="retours">' + n.map(x => { const { t, L } = decrire(x); return '<li><div><b>' + esc(t) + '</b><small> ' + heureDe(x.t) + '</small>' + L.filter(y => !/^(?:Juste avant|Pile|Où) :/.test(y)).map(y => '<p>' + esc(y) + '</p>').join('') + '</div><button class="ote" type="button" data-a="t-retour-oter" data-id="' + esc(x.id) + '" aria-label="Retirer de la boîte">' + croix + '</button></li>'; }).join('') + '</ul>' : '<p class="info">' + (ancien ? 'Tout a déjà été copié. Tu peux le recopier.' : 'Rien de noté pour l\'instant. Quand l\'appli ne comprend pas une phrase, ou qu\'elle a un bug, elle l\'écrit ici.') + '</p>';
  $('tr-copier').textContent = ancien ? 'Recopier' : 'Tout copier'; $('tr-copier').disabled = $('tr-fichier').disabled = !n.length && !ancien && !$('tr-note').value.trim();
}
function ouvrir() { O.preparer(); $('tr-note').value = dit = ''; info('Rien ne part tout seul : tu copies, puis tu colles dans ta conversation avec Claude.'); rListe(); $('tr-micro').hidden = !dictee; $('d-retours').showModal(); $('d-retours').querySelector('.d-corps').scrollTop = 0; }
const ecranDe = () => { const d = [...document.querySelectorAll('dialog[open]')].map(x => x.id).filter(x => x !== 'd-retours').pop(); return [location.hash.slice(1, 20) || 'jour', d].filter(Boolean).join(', '); };
function ajouter() { const t = $('tr-note').value.trim(); if (!t) return false; noter('note', { texte: t, ecran: ecranDe() }); $('tr-note').value = dit = ''; return true; }
const aSortir = () => { if (dictee && dictee.active()) dictee.stop(); ajouter(); const n = nouveaux(); return texte(n.length ? n : derniers()); };
const sorti = r => { const t = Date.now(); for (const x of r.pris) if (!x.e) x.e = t; garder(); };
const FAIT = r => 'Copié. Colle-le dans ta conversation avec Claude.' + (r.reste ? ' Il en reste ' + r.reste + ' pour la fois suivante.' : '');
async function copier() { const r = aSortir(); try { await navigator.clipboard.writeText(r.t); } catch { return enFichier(r); } sorti(r); if ($('d-retours').open) info(FAIT(r)); else O.bulle(FAIT(r)); }
async function enFichier(r = aSortir()) { try { await S.donner({ filename: 'retours-' + new Date().toISOString().slice(0, 10) + '.txt', data: new Blob([r.t], { type: 'text/plain' }) }); sorti(r); if ($('d-retours').open) info('Fichier prêt. Envoie-le dans ta conversation avec Claude.'); } catch (x) { if (!x || x.code !== 'declined') info('Le fichier n\'a pas pu partir. Réessaie.'); } }
const bloc = btn => { const c = compter(); return '<section class="bloc"><h3>Boîte à retours</h3><p>' + (c.n ? V1(c.dire) + ' à envoyer.' : 'L\'appli y note ce qu\'elle n\'a pas compris et ses bugs. Rien pour l\'instant.') + ' Rien ne part tout seul.</p><div class="rang">' + (c.n ? btn('t-retours-copier', 'Tout copier', 'creux') + btn('t-retours', 'Regarder', 'fin') : btn('t-retours', 'Signaler quelque chose', 'creux')) + '</div></section>'; }, V1 = t => t.charAt(0).toUpperCase() + t.slice(1);
document.addEventListener('input', ev => { if (ev.target.id === 'tr-note') { dit = ev.target.value; rListe(); } });
const actions = {
  't-retours': ouvrir, 't-retours-fermer': () => $('d-retours').close(), 't-retours-copier': copier, 't-retours-fichier': () => enFichier(), 't-retour-oter': b => { l = l.filter(x => x.id !== b.dataset.id); garder(); rListe(); },
  't-retours-micro': () => { if (dictee.active()) return dictee.stop(); dictee.start().catch(x => { if (x.code !== 'stopped') info(x.texte || 'La dictée n\'a pas démarré. Écris-le.'); }); }
};
function brancherDictee(d) {
  dictee = d; if (!d) return; const joindre = t => (dit + (dit && t && !/\s$/.test(dit) ? ' ' : '') + t).replace(/^\s+/, ''), z = $('tr-note');
  d.onFinal(({ text }) => { dit = z.value = joindre(text); rListe(); }); d.onPartial(({ text }) => { z.value = joindre(text || ''); }); d.onState(({ state }) => racine.Donnees.boutonDictee($('tr-micro'), state));
}
/* o : { etat() → lignes d'en-tête, demander, bulle } */
racine.Retours = { noter, geste, bloc, actions, texte: () => texte(nouveaux()).t, liste: () => l, brancher: o => { O = o; $('d-retours').addEventListener('close', () => { if (dictee && dictee.active()) dictee.stop(); ajouter(); }); }, /* fermer garde ce qui était écrit */ dictee: brancherDictee, masquer };
})(typeof globalThis !== 'undefined' ? globalThis : window);
