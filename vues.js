/* vues.js : transforme les résultats en HTML. Toute valeur venue d'ailleurs passe par esc(). */
(function (racine) {
'use strict';
const { esc, picto } = racine.Graphes, { heure, rond, NOMS } = racine.Calcul, M = racine.Moteur, A = racine.Assiettes, C = racine.Coros, Pr = racine.Preuves, Nage = racine.Nage, T = racine.Donnees.SRC;
const nb = (x, d = 0) => Number(x || 0).toLocaleString('fr-FR', { maximumFractionDigits: d });
const duree = m => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''); };
const date = j => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d); };
const jourLong = j => date(j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const jourCourt = j => date(j).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const relatif = (j, auj) => ({ [auj]: 'Aujourd\'hui', [C.decaler(auj, -1)]: 'Hier', [C.decaler(auj, 1)]: 'Demain' }[j]);
const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
const pc = x => Math.round(x * 100);

/* États : une icône et un mot, jamais la couleur seule. */
const I = {
  ok: '<circle cx="8" cy="8" r="6.6"/><path d="M5 8.2l2.1 2.1L11.2 6"/>', juste: '<circle cx="8" cy="8" r="6.6"/><path d="M8 1.4a6.6 6.6 0 0 1 0 13.2z" fill="currentColor"/>', manque: '<circle cx="8" cy="8" r="6.6"/><path d="M8 4.2v4.6M8 11.3v.4"/>',
  trop: '<circle cx="8" cy="8" r="6.6"/><path d="M8 11.5v-7M5.2 7L8 4.2 10.8 7"/>', avenir: '<circle cx="8" cy="8" r="6.6"/><path d="M8 4.5V8l2.4 1.5"/>', vide: '<path d="M3 13l.6-2.8L10.8 3a1.4 1.4 0 0 1 2.1 2.1L5.7 12.4z"/>', rien: '<path d="M8 2c2.6 3.2 4 5.3 4 7.2a4 4 0 0 1-8 0C4 7.3 5.4 5.2 8 2z"/>', jeun: '<circle cx="8" cy="8" r="6.6"/><path d="M3.5 3.5l9 9"/>'
};
const icone = k => '<svg viewBox="0 0 16 16" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[k] || I.avenir) + '</svg>';
const MOT = { ok: 'Suffisant', juste: 'Un peu juste', manque: 'Insuffisant', trop: 'Trop', vide: 'Pas noté', jeun: 'À jeun, voulu', rien: 'De l\'eau', encours: 'Encore à manger', avenir: 'À prévoir' };

/* ───────── Jour : bandeau ───────── */
function apports(J) {
  const c = J.cible, m = J.mange;
  const l = (nom, v, x, u, g) => '<div class="apport' + (g ? ' g' : '') + '"><dt>' + nom + '</dt><dd>' + (J.futur ? '<b>' + nb(x) + '</b> ' + u + (g ? ', soit ' + nb(c.gkg, 1) + ' g/kg' : '') : '<b>' + nb(v) + '</b> / ' + nb(x) + ' ' + u + '<span class="jauge"><i style="width:' + Math.min(100, x ? v / x * 100 : 0).toFixed(0) + '%"></i></span>') + '</dd></div>';
  return l(J.futur ? 'Glucides à prévoir' : 'Glucides mangés', m.G, c.G, 'g', true) + l('Protéines', m.P, c.P, 'g') + l('Lipides', m.L, c.L, 'g') + l('Énergie', m.k, c.kcal, 'kcal') + '<div class="apport"><dt>' + (J.futur ? 'À boire' : 'Eau bue') + '</dt><dd>' + (J.futur ? '' : '<b>' + bus(J.eau.bu) + '</b> / ') + (J.futur ? '<b>' + litres(J.eau.cible) + '</b>' : litres(J.eau.cible)) + ' L' + (J.futur ? '' : '<span class="jauge"><i style="width:' + Math.min(100, J.eau.bu / J.eau.cible * 100).toFixed(0) + '%"></i></span>') + '</dd></div>';
}
/* ───────── Jour : boire ───────── */
/* bus : ce qui a été bu, au plus près (0,75 L) ; litres : un repère, arrondi (2,4 L). BIDONS : ce qu'on ajoute d'une touche. */
const litres = ml => nb(Math.round(ml / 100) / 10, 1), bus = ml => nb(Math.round(ml / 50) / 20, 2), BIDONS = [[250, '250 ml'], [500, '500 ml'], [750, '750 ml'], [1000, '1 L']];
/* Ses boissons qui reviennent, à noter d'une touche, et celles déjà notées seules, à rouvrir. */
const miennes = l => l && l.length ? '<div class="boissons" role="group" aria-label="Tes boissons habituelles">' + l.map((x, n) => '<button class="usuel" type="button" data-a="boisson" data-n="' + n + '"><b>+ ' + esc(racine.Boissons.nom(x.items)) + '</b><span>' + esc(racine.Boissons.detail(x.items)) + '</span></button>').join('') + '</div>' : '';
const bues = l => l.map(r => '<div class="mange"><button type="button" data-a="ouvrir-repas" data-id="' + esc(r.id) + '">' + heure(r.t) + ' : ' + esc(racine.Boissons.nom(r.items) + ', ' + racine.Boissons.detail(r.items)) + '</button></div>').join('');
/* o.ecrire : le champ du total est ouvert. o.boissons : celles qui reviennent. */
function boire(J, o) {
  const x = J.eau, quand = J.auj ? 'aujourd\'hui' : 'ce jour-là', L = t => litres(t) + ' litre' + (t >= 1950 ? 's' : ''), detail = L(x.base) + ' pour la journée' + (x.sueur ? ', plus ' + L(x.sueur) + (x.pese ? ' pour remplacer ta sueur, d\'après ta pesée' : ' pour la sueur de tes séances') : '') + '.';
  if (J.futur) return '<div class="titre-l"><h2>Boire</h2><span class="val"><b>' + litres(x.cible) + '</b> L</span></div><p class="doux">' + detail + '</p>' + Pr.pourquoiEau(J, o.q);
  const dire = { vide: 'Rien de noté ' + quand + '. Vise environ ' + L(x.cible) + ' : ' + detail.charAt(0).toLowerCase() + detail.slice(1), encours: 'Encore environ ' + L(Math.max(100, x.reste)) + ' d\'ici ce soir, à ta soif.', ok: 'C\'est suffisant. Repère : ' + detail.charAt(0).toLowerCase() + detail.slice(1), juste: 'Un peu juste : ' + L(x.reste) + ' sous ton repère.' + (J.auj ? ' Bois un verre, puis reprends dès le réveil.' : ''), manque: 'Trop peu : ' + L(x.reste) + ' sous ton repère.' + (J.auj ? ' Ne rattrape pas tout ce soir : reprends dès le réveil.' : ''), trop: 'C\'est bien plus que ton repère. Bois à ta soif : trop d\'eau dilue le sodium du sang.' }[x.etat];
  const de = x.repas && x.bu ? (x.tout ? '' : x.dit || x.seules ? 'Dont ' + bus(x.repas) + ' L avec tes repas et tes séances.' : 'Compté d\'après tes repas et tes séances. Ajoute ce que tu as bu à côté.') : '';
  const plus = '<div class="bidons" role="group" aria-label="Ajouter de l\'eau">' + BIDONS.map(([v, t]) => '<button class="btn creux" type="button" data-a="eau-plus" data-v="' + v + '">+ ' + t + '</button>').join('') + '</div>';
  return '<div class="titre-l"><h2>Boire</h2><span class="val"><b>' + bus(x.bu) + '</b> / ' + litres(x.cible) + ' L</span></div><div class="fil"><i style="width:' + Math.min(100, x.bu / x.cible * 100).toFixed(0) + '%"></i></div><p>' + dire + (de ? ' <span class="doux">' + de + '</span>' : '') + '</p>' + (o.sec ? '<p>Au réveil, tu pesais ' + racine.Pesees.kg(o.sec) + ' kg de moins que d\'habitude : il te manque sans doute de l\'eau.</p>' : '') +
    (o.ecrire ? '<div class="eau-total"><label for="eau-total">En tout ' + quand + '</label><span class="qte"><input id="eau-total" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="' + (x.bu ? bus(x.bu) : '') + '"><span>L</span></span><button class="btn" type="button" data-a="eau-ok">Noter</button><button class="btn fin" type="button" data-a="eau-ouvrir">Annuler</button></div>' :
      plus + miennes(o.boissons) + '<div class="rang" style="margin-left:-12px;gap:0 6px"><button class="btn fin" type="button" data-a="autre-boisson">Autre boisson</button><button class="btn fin" type="button" data-a="eau-ouvrir">' + (x.dit ? 'Corriger le total' : 'Écrire le total') + '</button><button class="btn fin" type="button" data-a="poids">' + (J.poids ? 'Poids : ' + racine.Pesees.kg(J.poids) + ' kg' : 'Mon poids') + '</button></div>') + bues(J.boissons || []) + Pr.pourquoiEau(J, o.q);
}
const clesCuve = G => { const e = new Set(G.repas.map(r => r.etat)); return (e.has('note') ? '<span class="k1"><i></i>Mangé</span>' : '') + (e.has('prevu') ? '<span class="k2"><i></i>À manger</span>' : '') + (e.has('suppose') ? '<span class="k3"><i></i>Pas noté, supposé pris</span>' : '') + '<span>Disques : grammes de glucides</span>'; };

/* ───────── Ressenti, de 1 à 10 ───────── */
const CR10 = ['', 'très facile', 'facile', 'modéré', 'un peu dur', 'dur', 'dur', 'très dur', 'très, très dur', 'presque maximal', 'maximal']; // les mots donnés aux nageurs d'Ieno et coll., 2020
const dix = (a, v, d = '') => '<div class="dix" role="group" aria-label="Ressenti de 1 à 10">' + CR10.slice(1).map((m, i) => '<button type="button" data-a="' + a + '" data-v="' + (i + 1) + '"' + d + ' aria-pressed="' + (v === i + 1) + '" aria-label="' + (i + 1) + ', ' + m + '">' + (i + 1) + '</button>').join('') + '</div><p class="bornes" aria-hidden="true"><span>1 : très facile</span><span>10 : maximal</span></p>';

/* Les sensations, dans le sens d'Intervals : les meilleures d'abord. */
const cinq = (a, v, d = '') => '<div class="puces" role="group" aria-label="Sensations">' + racine.Roles.SENSATIONS.slice(1).map((t, i) => '<button class="puce" type="button" data-a="' + a + '" data-v="' + (i + 1) + '"' + d + ' aria-pressed="' + (v === i + 1) + '">' + t + '</button>').join('') + '</div>';
/* Deux courses pour une seule séance prévue : laquelle est la séance ? Le reste devient l'échauffement ou le retour au calme. */
const morceau = s => (racine.Roles.titre(s) ? esc(racine.Roles.titre(s)) + ', ' : '') + duree(s.min) + ' à ' + heure(s.debut) + (s.km ? ', ' + nb(s.km, s.km < 20 ? 1 : 0) + ' km' : '');
const double = (g, J) => '<div class="question demande"><p>' + racine.Roles.question(g, J.auj ? 'aujourd\'hui' : 'ce jour-là') + '</p><div class="puces">' + g.l.map(s => '<button class="puce" type="button" data-a="role" data-ids="' + esc(g.l.map(x => x.id).join(' ')) + '" data-v="' + esc(s.id) + '">' + morceau(s) + '</button>').join('') + '<button class="puce" type="button" data-a="role" data-ids="' + esc(g.l.map(x => x.id).join(' ')) + '" data-v="">' + (g.l.length > 2 ? 'Des' : 'Deux') + ' séances à part</button></div><p class="info">Ce qui vient avant sera ton échauffement, ce qui vient après ton retour au calme.</p></div>';

/* ───────── Natation : les séries, et le fichier qui les porte dans Intervals ───────── */
const ORIGINE_N = { toi: 'Tes séries', strava: 'Tes séries, lues dans ' + T.muscu, plan: 'Tes séries, d\'après ton plan' };
function nage(s, id, o) {
  const z = s.series, b = (a, t, c) => '<button class="btn' + (c ? ' ' + c : '') + '" type="button" data-a="' + a + '" data-id="' + id + '">' + t + '</button>'; if (s.statut !== 'faite') return '';
  if (!z) return '<div class="question"><p>Dis tes séries en une phrase : le calcul devient plus juste' + (o.fichier ? (T.envoyerNage ? ', et elles partent dans Intervals' : ', et Ravito prépare le fichier qui les affiche dans Intervals') : '') + '.</p>' + b('nage', 'Décrire mes séries', 'creux') + '</div>';
  return '<div class="assiette nages"><p class="petit-titre">' + ORIGINE_N[z.de] + '</p><ul>' + Nage.dire(z.liste).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' + (z.oublie ? '<p class="doux">' + (z.de === 'plan' && !T.mobile ? 'Coros coupe la fin du plan : il manque ' + nb(z.oublie) + ' m, comptés souples.' : nb(z.oublie) + ' m de plus ne sont pas décrits, comptés souples.') + '</p>' : '') + (T.nageDouble && T.nageDouble(s) ? '<p class="doux">Strava l\'a déjà mise dans Intervals : je ne l\'envoie pas une deuxième fois.</p>' : '') + '<div class="rang">' + (o.fichier && !s.icu ? b('nage-fichier', T.envoyerNage ? 'Envoyer à Intervals' : 'Fichier pour Intervals') : '') + (T.mobile && z.de === 'toi' ? b('nage-strava', 'Copier pour Strava', 'creux') : '') + b('nage', z.de === 'plan' ? 'Dire ce que j\'ai nagé' : 'Corriger', 'creux') + '</div></div>';
}

/* ───────── Jour : une séance ───────── */
const sel = p => p.sodiumH ? (p.selUtile ? ' Sur une épreuve aussi longue, ajoute environ ' + p.sodiumH + ' mg de sodium par heure.' : ' Le sel est facultatif : ' + p.sodiumH + ' mg de sodium par heure si tu en prends.') : '';
const fructose = l => l.length ? esc(maj(l.join(' et '))) + (l.length > 1 ? ' n\'ont' : ' n\'a') + ' pas de fructose. Au-dessus de 60 g/h, prends un produit qui mélange glucose et fructose : l\'intestin en absorbe plus.' : 'Au-dessus de 60 g/h, prends des produits qui mélangent glucose et fructose.';
/* « 1 h 05, dont 48 min de nage » : la natation compte ses récupérations. */
const tempsDe = s => duree(s.min) + (s.nageMin && s.min - s.nageMin >= 2 ? ', dont ' + duree(s.nageMin) + ' de nage' : '');
function seance(s, J, K, G, o) {
  const jeun = s.ajeun, a = s.avant, p = s.pendant, r = s.apres, t = o.now, vif = J.auj, g = G.seances.find(x => x.id === s.id), id = esc(s.id);
  const statut = s.statut === 'faite' ? 'faite' : s.statut === 'aconfirmer' ? 'à confirmer' : (s.heureSure ? 'prévue' : 'heure estimée');
  const suite = [heure(s.debut), tempsDe(s), s.km ? nb(s.km, s.km < 20 ? 1 : 0) + ' km' : '', (s.kcal > 0 ? '' : 'environ ') + nb(s.a.kcal) + ' kcal', s.sport === 'velo' && s.watts ? s.watts + ' W' + (s.np ? ', NP ' + s.np : '') : '', statut, s.ressenti ? 'ressenti ' + s.ressenti + ' sur 10' : '', s.sensation ? racine.Roles.DITES[s.sensation] : ''].filter(Boolean).join(' · ');
  const cas = (cle, titre, quand, mange, cible, etat, mot, u) => '<button type="button" class="cas ' + (etat === 'avenir' && u ? 'faim' : etat) + '" data-a="noter-seance" data-v="' + cle + '" data-id="' + id + '" aria-label="' + titre + ' : ' + mange + ' sur ' + cible + ' grammes, ' + (mot || MOT[etat]) + '. Noter."><span class="quand">' + titre + '</span><small class="doux">' + quand + '</small><span class="nb">' + (etat === 'avenir' && !mange ? cible + '<small> g</small>' : etat === 'rien' ? '0<small> g</small>' : mange + '<small> / ' + cible + ' g</small>') + '</span><span class="st">' + icone(etat === 'encours' ? 'manque' : etat) + (mot || MOT[etat]) + '</span></button>';
  const lie = (cle, titre, x) => '<div class="cas rien"><span class="quand">' + titre + '</span><small class="doux">' + (cle === 'avant' ? 'compté avant ' : 'compté après ') + esc(x.avec) + '</small><span class="nb">' + (x.mange ? x.mange + '<small> g</small>' : '–') + '</span><span class="st">Enchaînée</span></div>';
  const proche = vif && a.etat === 'avenir' && s.debut - t <= 330 && a.manque >= 12;
  const trio = '<div class="trio">' +
    (a.etat === 'enchaine' ? lie('avant', 'Avant', a) : cas('avant', 'Avant', 'jusqu\'à ' + heure(s.debut), a.mange, a.cible, a.etat, a.etat === 'avenir' ? (a.mange ? 'Continue' : 'À manger') : '', proche)) +
    cas('pendant', 'Pendant', p.etat === 'rien' ? 'courte ou facile' : p.gh + ' g par heure', p.mange, p.cible, p.etat, p.etat === 'avenir' ? 'À emporter' : '') +
    (r.etat === 'enchaine' ? lie('apres', 'Après', r) : cas('apres', 'Après', 'avant ' + rond(r.a), r.mange, r.cible, r.etat, '')) + '</div>';
  const L = [], dit = (b, x) => L.push('<p><b>' + b + '</b> ' + x + '</p>');
  if (a.etat === 'avenir' && a.manque >= 8) { const i = M.idee(a.manque, J.auj ? (s.debut - t > 150 ? 'loin' : s.debut - t > 30 ? 'proche' : 'dernier') : a.court ? 'proche' : 'loin'); dit('Avant :', i ? esc(i.texte) + ' (' + i.g + ' g).' + (a.court ? ' Peu et facile à digérer, le temps est court.' : '') : ''); }
  if (['manque', 'juste'].includes(a.etat)) { const i = M.idee(a.manque, 'loin'); dit('Avant :', 'il manquait ' + a.manque + ' g' + (i ? ', soit ' + esc(i.texte) : '') + '.'); }
  if (a.bloc > 1 && a.etat !== 'jeun') L.push('<p class="doux">L\'avant couvre les ' + a.bloc + ' séances enchaînées.</p>');
  if (a.etat === 'trop') dit('Avant :', 'c\'est beaucoup pour cette séance. Avance le repas ou garde une partie pour après.');
  if (p.cible >= 10 && p.etat !== 'ok') {
    if (['manque', 'juste'].includes(p.etat)) { const i = M.idee(p.manque, 'pendant'); dit('Pendant :', 'il manquait ' + p.manque + ' g' + (i ? ', soit ' + esc(i.texte) : '') + '.'); }
    else if (p.etat !== 'trop' && p.plan) {
      dit('Pendant :', esc(p.plan.texte) + ', ' + p.plan.rythme + '.' + (s.sport === 'natation' ? '' : ' Bois ' + p.mlh + ' ml par heure.' + sel(p)));
      if (p.melange) L.push('<p>' + fructose(p.melange) + '</p>');
      if (p.gh > 90) L.push('<p class="doux">Au-dessus de 90 g/h, aucun gain n\'est démontré. Garde-le seulement si ton ventre suit.</p>');
    }
    if (p.limite) L.push('<p class="doux">L\'idéal serait ' + p.ideal + ' g/h. Ta tolérance déclarée s\'arrête avant : elle se travaille à l\'entraînement.</p>');
  }
  if (p.etat === 'trop') dit('Pendant :', 'plus que ce que l\'intestin absorbe d\'habitude. Si ton ventre a suivi, monte ta tolérance dans le profil.');
  if (p.etat === 'rien' && s.min >= 45 && !J.passe) dit('Pendant :', 'bois ' + p.mlh + ' ml par heure si tu as soif.');
  if (['avenir', 'encours'].includes(r.etat) && s.statut !== 'faite' && !J.passe || r.etat === 'encours') dit('Après :', (r.etat === 'encours' ? 'encore ' + [r.manque >= 3 || !r.manqueP ? r.manque + ' g de glucides' : '', r.manqueP ? r.manqueP + ' g de protéines' : ''].filter(Boolean).join(' et ') : r.cible + ' g de glucides et ' + r.prot + ' g de protéines') + ' avant ' + rond(r.a) + '.' + (r.urgent ? ' La séance suivante arrive vite, ne traîne pas.' : ''));
  if (['manque', 'juste'].includes(r.etat)) dit('Après :', 'il manquait ' + [r.manque >= 8 ? r.manque + ' g de glucides' : '', r.manqueP >= 4 ? r.manqueP + ' g de protéines' : ''].filter(Boolean).join(' et ') + '.');
  if (s.bilan) L.push(racine.PeseesApp.resultat(s.bilan, { salee: o.salee, passe: J.passe }));
  if (g) L.push('<p class="doux">' + pc(g.depart.j) + ' % de réserve dans les jambes au départ, ' + pc(g.arrivee.j) + ' % à l\'arrivée. ' + nb(s.a.glu) + ' g de glucides ' + (s.statut === 'faite' ? 'brûlés' : 'à brûler') + '.</p>');
  const dite = s.sport === 'muscu' && o.muscu ? o.muscu(s) : '', dire = T.mobile && s.sport === 'muscu' && s.statut === 'faite' && s.strava && !dite ? '<div class="question"><p>Dis tes séries : elles nourrissent tes courbes de muscu.</p><button class="btn creux" type="button" data-a="m-corriger" data-id="' + esc(s.strava) + '">Dire mes séries</button></div>' : ''; if (dite) L.unshift('<p>' + dite + ' <a href="#muscu-seances">Voir la séance</a></p>');
  const q = s.statut === 'aconfirmer' && !(T.muettes && T.muettes(J.date).length) ? '<div class="question"><p>' + (s.sport === 'natation' ? (T.mobile ? 'Intervals ne me la montre pas.' : o.strava ? 'Pas encore dans Strava.' : 'La natation n\'arrive pas dans Coros.') + ' Tu l\'as faite ?' : 'Tu l\'as faite ?') + '</p><button class="btn" type="button" data-a="statut" data-v="faite" data-id="' + id + '">Oui' + (s.heureSure ? '' : ', à ' + heure(s.debut)) + '</button>' + (s.heureSure ? '' : '<button class="btn creux" type="button" data-a="editer-seance" data-id="' + id + '">À une autre heure</button>') + '<button class="btn creux" type="button" data-a="statut" data-v="pasfaite" data-id="' + id + '">Non</button></div>' : '';
  const dur = s.statut === 'faite' && s.min >= 20 && !s.ressenti && o.recent ? '<div class="question ressenti"><p>' + (s.role === 'echauffement' ? 'Ton échauffement, c' : s.role === 'retour' ? 'Ton retour au calme, c' : 'C') + '\'était dur comment ?</p>' + dix('ressenti', 0, ' data-id="' + id + '"') + '</div>' : '';
  const sens = s.statut === 'faite' && s.min >= 20 && s.ressenti && !s.sensation && !racine.Roles.annexe(s) && o.recent ? '<div class="question ressenti"><p>Et tes sensations ?</p>' + cinq('sensation', 0, ' data-id="' + id + '"') + '</div>' : '';
  return '<article class="seance"><header><span class="rond">' + picto(s.sport, 26) + '</span><div><h3>' + esc(s.nom) + '</h3><p>' + esc(suite) + '</p></div><button class="btn fin" type="button" data-a="editer-seance" data-id="' + id + '" aria-label="Modifier ' + esc(s.nom) + '">Modifier</button></header>' + q + dur + sens + dire + trio + '<div class="conseils">' + L.join('') + '</div>' + (s.sport === 'natation' ? nage(s, id, o) : '') + (s.pesee || o.recent && s.sport !== 'muscu' && s.min >= 30 && (s.statut === 'faite' || J.auj) ? '<button class="btn fin" type="button" data-a="poids" data-id="' + id + '" style="margin-left:-12px">' + (s.pesee ? 'Corriger la pesée' : 'Pesée avant et après') + '</button>' : '') + Pr.pourquoi(s, id, K.q, K.seuilNage) + '</article>';
}
function ecartee(s, J, o) {
  const id = esc(s.id), b = (v, t, c) => '<button class="btn ' + (c || 'creux') + '" type="button" data-a="statut" data-v="' + v + '" data-id="' + id + '">' + t + '</button>', nom = esc(s.nom) + ', ' + duree(s.min);
  if (s.statut === 'pasfaite') return '<div class="question" style="background:var(--panneau)"><p>' + nom + ' : annulée.</p>' + b('', 'Remettre', 'fin') + '</div>';
  if (s.statut === 'aconfirmer') return '<div class="question"><p>' + nom + ' était au plan. Tu l\'as faite ?</p>' + b('faite', 'Oui', '') + b('pasfaite', 'Non') + '</div>';
  return '<div class="question" style="background:var(--panneau)"><p>' + nom + ' : ' + 'au plan, ' + (J.auj ? 'pas encore dans ' : 'introuvable dans ') + (T.mobile ? 'Intervals.' : o.strava ? 'Coros ni Strava.' : 'Coros.') + '</p>' + (J.auj ? b('prevue', 'Je vais la faire') : '') + b('faite', 'Faite') + b('pasfaite', 'Annulée', 'fin') + '</div>';
}
function seances(J, K, G, o) {
  const s = (o.recent ? (J.doubles || []).map(g => double(g, J)).join('') : '') + J.seances.map(x => seance(x, J, K, G, o)).join('') + J.ecartees.filter(x => x.statut !== 'pasfaite' || J.auj || J.futur).map(x => ecartee(x, J, o)).join('');
  return s || '<div class="vide-s"><p>' + (o.inconnu ? 'Tes séances n\'ont pas pu être lues. Tu peux en ajouter une à la main.' : J.passe ? 'Aucune séance ce jour-là.' : 'Pas de séance prévue. Jour de repos : la base de glucides suffit, et les protéines montent à 2 g/kg.') + '</p><button class="btn creux" type="button" data-a="ajouter-seance">Ajouter une séance</button></div>';
}

/* ───────── Jour : repas ───────── */
const code = n => '<span class="code ' + n + '"><i></i>' + { bas: 'Bas', moyen: 'Moyen', haut: 'Haut' }[n] + '</span>';
const resume = l => l.map(i => esc(i.nom) + ' ' + (typeof i.qte === 'number' ? '× ' + nb(i.qte, 1) : nb(i.g) + (racine.Boissons.enMl(i) ? ' ml' : ' g'))).join(', ');
function assiette(x, o, q) {
  const cible = { G: Math.max(0, x.vise - (x.note ? x.mange.G : 0)), P: Math.max(0, x.P - (x.note ? x.mange.P : 0)), L: Math.max(0, x.L - (x.note ? x.mange.L : 0)) };
  const p = A.composer(x.id, cible, o.rang, o.base, { vege: o.vege }); if (!p) return '';
  return '<div class="assiette"><h3>' + esc(p.nom) + '</h3><ul style="margin-top:6px">' + p.items.map(i => '<li><span>' + esc(i.nom) + '</span><span>' + esc(i.qte) + (i.cru ? '<br>soit ' + esc(i.cru) : '') + '</span></li>').join('') + '</ul><p>' + p.G + ' g de glucides, ' + p.P + ' g de protéines, ' + p.L + ' g de lipides.</p><div class="rang"><button class="btn" type="button" data-a="noter-assiette" data-v="' + x.id + '">Je mange ça</button><button class="btn creux" type="button" data-a="autre-assiette" data-v="' + x.id + '">Autre idée</button></div></div>';
}
/* Le repas qu'il refait à ce moment-là, à noter d'un geste. l : [{ repas, comme }]. Pas proposé avant l'heure. */
const aNoter = (x, J, o) => !x.note && x.etat !== 'saute' && !J.futur && (J.passe || o.now >= x.h - 60);
const usuel = (t, l, titre) => l.map((x, n) => '<button class="usuel" type="button" data-a="habitude" data-v="' + t + '" data-n="' + n + '"><b>' + (n ? 'Ou bien' : titre || 'Comme ' + (x.comme || 'd\'habitude')) + '</b><span>' + esc(maj(x.repas.items.map(i => i.nom.toLowerCase()).join(', '))) + '</span></button>').join('');
function creneaux(J, K, o) {
  return J.creneaux.map(x => {
    const c = x.vise, r = c ? Math.min(100, x.mange.G / c * 100) : 0, etat = x.etat === 'vide' ? 'pas noté' : x.etat === 'saute' ? 'sauté' : '';
    const note = x.note ? x.repas.filter(m => (m.items || []).length).map(m => '<div class="mange"><button type="button" data-a="ouvrir-repas" data-id="' + esc(m.id) + '">' + resume(m.items) + '</button></div>').join('') : '';
    const info = x.report ? (x.report > 0 ? '+' + x.report + ' g pour rattraper les repas précédents' : x.report + ' g, tu as déjà pris de l\'avance') : '';
    const ouvert = o.ouvertes.has(J.date + x.id);
    return '<li class="creneau"><div class="l1"><h3>' + NOMS[x.id] + '<span>' + heure(x.h) + (etat ? ', ' + etat : '') + '</span></h3><span class="val">' + (x.note ? '<b>' + nb(x.mange.G) + '</b> / ' + c + ' g' : '<b>' + c + '</b> g') + '</span></div>' +
      '<div class="fil"><i style="width:' + r.toFixed(0) + '%"></i></div><div class="rang" style="justify-content:space-between;gap:4px 12px">' + code(x.niveau) + '<span class="doux" style="font-size:15px">' + (x.note ? nb(x.mange.P) + ' / ' : '') + x.P + ' g de protéines</span></div>' +
      (info ? '<p class="doux" style="font-size:15px;margin-top:4px">' + info + '</p>' : '') + note + (T.photosDe ? T.photosDe(J.date, x.id) : '') + (o.usuels && aNoter(x, J, o) ? usuel(x.id, o.usuels(x.id), '') : '') +
      '<div class="rang" style="margin-top:4px;gap:0 6px;margin-left:-12px"><button class="btn fin" type="button" data-a="noter-creneau" data-v="' + x.id + '">' + (x.note ? 'Compléter' : 'Noter') + '</button>' + (x.etat !== 'note' || x.mange.G < c * 0.8 ? '<button class="btn fin" type="button" data-a="assiette" data-v="' + x.id + '" aria-expanded="' + ouvert + '">' + (ouvert ? 'Fermer l\'idée' : 'Une idée ?') + '</button>' : '') + (x.etat === 'vide' ? '<button class="btn fin" type="button" data-a="sauter" data-v="' + x.id + '">Sauté</button>' : x.etat === 'saute' && !J.complet ? '<button class="btn fin" type="button" data-a="remettre" data-v="' + x.id + '">Remettre</button>' : '') + '</div>' +
      (ouvert ? assiette(x, { ...o, rang: o.rangs[J.date + x.id] || 0 }, K.q) : '') + '</li>';
  }).join('');
}

/* ───────── Jour : clôture ───────── */
const motDispo = x => x >= 40 ? 'Confortable.' : x >= 30 ? 'À surveiller si ça dure plusieurs jours.' : 'Bas. Sur une journée ce n\'est pas grave, répété ça le devient.';
function cloture(J, o) {
  if (J.futur) return '<h2>Pour ce jour-là</h2><div class="mesures"><div><span class="chiffre">' + nb(J.cible.kcal) + '<small> kcal</small></span><p>à manger en tout, dont ' + nb(J.net) + ' pour les séances.</p></div><div><span class="chiffre">' + nb(J.cible.glu) + '<small> g</small></span><p>de glucides brûlés pendant les séances.</p></div></div>';
  const envoi = T.envoi ? T.envoi(J) : '<div class="rang">' + (o.intervals ? '<button class="btn" type="button" data-a="envoyer">Envoyer à Intervals</button>' : '') + '<button class="btn creux" type="button" data-a="copier">Copier pour Intervals</button></div>';
  const h = '<h2>' + (J.passe ? 'Bilan de la journée' : 'En fin de journée') + '</h2><label class="coche"><input type="checkbox" id="complet" data-a="complet"' + (J.complet ? ' checked' : '') + '> Tout ce que j\'ai mangé est noté</label>';
  if (!J.note) return h + '<p class="doux" style="max-width:62ch">Coche quand ta journée est complète. La page calcule alors ton énergie disponible et les heures passées en déficit.</p>';
  if (!J.complet) return h + envoi;
  const d = J.dispo, s = J.deficit.heuresSous;
  return h + '<div class="mesures"><div><span class="chiffre">' + nb(d) + '<small> kcal/kg de masse maigre</small></span><p>d\'énergie disponible. ' + motDispo(d) + '</p></div><div><span class="chiffre">' + pc(J.mange.G / J.cible.G) + ' %</span><p>de tes glucides, ' + pc(J.mange.P / J.cible.P) + ' % de tes protéines.</p></div><div><span class="chiffre">' + s + '<small> h</small></span><p>avec plus de 400 kcal de retard. ' + (s >= 10 ? 'Mange plus tôt autour des séances.' : 'Bien réparti sur la journée.') + '</p></div></div>' + envoi;
}

/* ───────── Semaine ───────── */
/* Une séance paraît-elle plus dure quand on a peu mangé avant ? Dit seulement avec assez de séances de chaque côté. */
function ressentis(jours) {
  const l = jours.flatMap(J => J.seances).filter(s => s.ressenti && s.statut === 'faite'), bien = l.filter(s => s.avant.etat === 'ok' && s.avant.cible >= 20), peu = l.filter(s => ['manque', 'juste'].includes(s.avant.etat)), moy = x => x.reduce((a, s) => a + s.ressenti, 0) / x.length;
  if (bien.length < 3 || peu.length < 3) return ''; return '<p style="max-width:70ch"><b>Ressenti et repas d\'avant.</b> ' + nb(moy(bien), 1) + ' sur 10 en moyenne quand tu avais assez mangé (' + bien.length + ' séances), ' + nb(moy(peu), 1) + ' quand c\'était trop juste (' + peu.length + '). À suivre sur plusieurs semaines : la difficulté des séances compte aussi.</p>';
}
function semaine(K, e) {
  const L = [], P = []; for (let i = 0; i < 7; i++) L.push(K.jour(C.decaler(e.auj, i))); for (let i = -7; i < 0; i++) P.push(K.jour(C.decaler(e.auj, i)));
  const col = J => ({ date: J.date, nom: date(J.date).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''), num: date(J.date).getDate(), cible: J.cible.G, mange: J.note ? J.mange.G : null, niveau: J.cible.niveau, sports: J.seances.map(s => s.sport), noms: J.seances.map(s => s.nom) });
  const max = Math.max(...L.map(J => J.cible.G), ...P.map(J => Math.max(J.cible.G, J.note ? J.mange.G : 0))) * 1.02, top = L.reduce((a, b) => b.cible.G > a.cible.G ? b : a), gros = L.filter(J => J.cible.niveau === 'haut').length;
  const bus = [...P, L[0]].filter(J => J.eau.dit), moyenne = l => l.reduce((a, x) => a + x, 0) / l.length;
  const nomJ = J => J.auj ? 'aujourd\'hui' : date(J.date).toLocaleDateString('fr-FR', { weekday: 'long' }), vides = L.filter(J => !J.seances.length && !J.auj).length, b = K.bilan(7);
  return {
    titre: 'Le plus gros jour est ' + nomJ(top) + ' : ' + nb(top.cible.G) + ' g de glucides',
    texte: gros ? gros + ' jour' + (gros > 1 ? 's' : '') + ' à fort besoin sur les 7 qui viennent. Prévois les courses, et mange plus dès la veille au soir.' : 'Semaine calme : la base suffit presque tous les jours.' + (vides ? ' Certains jours n\'ont pas encore de séance au plan.' : ''),
    avenir: racine.Graphes.colonnes(L.map(col), max), passe: racine.Graphes.colonnes(P.map(col), max, { passe: true }),
    programme: L.map(J => '<li><b>' + maj(J.auj ? 'aujourd\'hui' : jourCourt(J.date)) + '</b><p>' + (J.seances.length ? J.seances.map(s => esc(s.nom) + ' <span class="doux">' + duree(s.min) + '</span>').join(', ') : '<span class="doux">Rien au plan</span>') + '</p><span class="g">' + nb(J.cible.G) + '<small> g</small></span></li>').join(''),
    eau: bus.length ? '<p style="max-width:70ch"><b>Boire.</b> ' + litres(moyenne(bus.map(J => J.eau.bu))) + ' L par jour en moyenne, pour un repère de ' + litres(moyenne(bus.map(J => J.eau.cible))) + ' L (' + bus.length + (bus.length > 1 ? ' jours notés).' : ' jour noté).') + '</p>' : '',
    bilan: (b.jours ? '<div class="mesures"><div><span class="chiffre">' + nb(b.dispo) + '<small> kcal/kg</small></span><p>d\'énergie disponible en moyenne. ' + motDispo(b.dispo) + '</p></div><div><span class="chiffre">' + pc(b.couv) + ' %</span><p>de tes glucides couverts.</p></div><div><span class="chiffre">' + nb(b.prot, 1) + '<small> g/kg</small></span><p>de protéines par jour. Vise 1,8 à 2.</p></div><div><span class="chiffre">' + nb(b.sous, 0) + '<small> h par jour</small></span><p>avec plus de 400 kcal de retard.</p></div></div><p class="doux">Sur ' + b.jours + ' journée' + (b.jours > 1 ? 's complètes' : ' complète') + '.' + (b.jours < 4 ? ' À partir de 4, la moyenne devient parlante.' : '') + '</p><p class="doux" style="max-width:70ch">En notant ses repas, on en oublie : en moyenne 19 % de l\'énergie manque dans les carnets d\'athlètes (' + Pr.cite('capling17') + '). Si la page dit « pas assez » alors que ton poids ne bouge pas, vérifie d\'abord ce que tu notes.</p>' : '<p style="max-width:62ch">Note tes repas pendant 4 jours et coche « Tout ce que j\'ai mangé est noté ». Tu verras ici si l\'énergie, les glucides et les protéines suivent ton entraînement.</p>') + ressentis([...P, L[0]])
  };
}

/* ───────── Course ───────── */
const FORMATS = {
  s: ['Triathlon S', [['natation', 11, .9], ['velo', 32, .85], ['course', 18, .9]]], m: ['Triathlon M', [['natation', 22, .85], ['velo', 62, .8], ['course', 37, .85]]], l: ['Triathlon L, half', [['natation', 31, .78], ['velo', 145, .7], ['course', 86, .76]]], xl: ['Triathlon XL', [['natation', 60, .72], ['velo', 315, .62], ['course', 200, .66]]],
  k10: ['10 km', [['course', 10, 'seuil', .985, .9]]], semi: ['Semi-marathon', [['course', 21.1, 'seuil', 1.03, .86]]], marathon: ['Marathon', [['course', 42.2, 'seuil', 1.1, .8]]], cyclo: ['Cyclosportive', [['velo', 240, .65]]], trail: ['Trail', [['course', 180, .7]]]
};
const parties = (f, q) => FORMATS[f][1].map(x => x[2] === 'seuil' ? { sport: x[0], min: Math.round(x[1] * (q.allureSeuil || 260) * x[3] / 60), p: x[4] } : { sport: x[0], min: x[1], p: x[2] });
const SPORTS = { natation: 'Natation', velo: 'Vélo', course: 'Course', autre: 'Autre' }, FORCE = [[.6, 'Tranquille'], [.7, 'Endurance'], [.78, 'Soutenu'], [.85, 'Seuil'], [.92, 'Très dur']];
const pres = p => FORCE.reduce((a, b) => Math.abs(b[0] - p) < Math.abs(a[0] - p) ? b : a)[0];
function segments(l) {
  return l.map((s, i) => '<div class="seg"><select aria-label="Sport de la partie ' + (i + 1) + '" id="seg-s' + i + '" data-seg="' + i + '" data-k="sport">' + Object.entries(SPORTS).map(([k, n]) => '<option value="' + k + '"' + (k === s.sport ? ' selected' : '') + '>' + n + '</option>').join('') + '</select><input aria-label="Durée en minutes" id="seg-m' + i + '" data-seg="' + i + '" data-k="min" inputmode="numeric" value="' + esc(s.min) + '"><select aria-label="Intensité" id="seg-p' + i + '" data-seg="' + i + '" data-k="p">' + FORCE.map(([v, n]) => '<option value="' + v + '"' + (v === pres(s.p) ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' + (l.length > 1 ? '<button type="button" data-a="seg-moins" data-v="' + i + '" aria-label="Retirer cette partie" style="width:44px;height:44px;display:grid;place-items:center"><svg class="picto" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' : '<span></span>') + '</div>').join('');
}
/* Une journée de surcharge en vrais aliments, à l'échelle de la cible (la liste de base apporte 715 g). */
function panier(g) {
  const f = g / 715, q = n => ({ 1: '1/4 de baguette', 2: '1/2 baguette', 3: '3/4 de baguette', 4: '1 baguette', 5: '1 baguette 1/4', 6: '1 baguette et demie' }[Math.min(6, Math.max(1, Math.round(4 * f)))]), b = Math.max(1, Math.round(3 * f));
  return Math.round(28 * f) * 10 + ' g de riz ou de pâtes pesés crus, ' + q() + ', ' + Math.round(12 * f) * 10 + ' g de céréales, ' + nb(Math.round(10 * f) / 10, 1) + ' L de jus de fruit, ' + b + ' banane' + (b > 1 ? 's' : '') + ', ' + Math.round(6 * f) * 10 + ' g de miel ou de confiture et ' + Math.round(4 * f) * 20 + ' g de pain d\'épices';
}
/* Simule la course avec et sans ravitaillement, jambes pleines au départ, foie entamé par la nuit. */
function epuisement(q, P, rav) {
  let t = 0; const ef = [], ev = [];
  for (const s of P.segments) { ef.push({ t, min: s.min, a: s.a }); if (rav && s.g > 0) { const n = Math.max(1, Math.round(s.min / 20)); for (let i = 0; i < n; i++) ev.push({ t: t + s.min * (i + 0.7) / (n + 0.4), G: s.g / n, pendant: true }); } t += s.min; }
  const r = M.simuler(q, ev, ef, 0, t, { j: P.depart, h: P.depart, f: 0.85 }), f = r.courbe[r.courbe.length - 1]; return { j: f.j, f: f.f, brule: r.brule };
}
function planCourse(K, e, o) {
  const q = K.q, P = M.planCourse(q, o.segments, { meteo: o.meteo }), dep = racine.Calcul.enMin(o.depart) ?? 600, gel = K.choix.gel || { nom: 'gel', G: 26 }, bidon = K.choix.bidon || { nom: 'bidon de 500 ml à 40 g', G: 40, eau: 500 };
  const avec = epuisement(q, P, true), sans = epuisement(q, P, false), h3 = dep - 180, dejTot = h3 < 300 ? dep - 135 : h3;
  const dej = A.composer('petitdej', { G: P.repas.g, P: 20, L: 12 }, o.rang || 0, o.base, { vege: q.regime === 'vege' });
  const pr = M.provisions(P, { gel, bidon }), nGels = pr.gels, nBid = pr.bidons, plans = P.segments.map((s, i) => ({ ...s, pl: pr.parties[i] }));
  const frise = '<div class="frise">' + plans.map(s => '<div class="tronc" style="flex-grow:' + Math.max(8, s.min) + '">' + picto(s.sport, 24) + '<div class="nb">' + s.gh + '<small> g/h</small></div><p>' + duree(s.min) + '</p>' + (s.pl && s.pl.gels ? Array.from({ length: s.pl.gels }, (_, i) => '<i class="gel" style="left:' + (100 * (i + 1) / (s.pl.gels + 1)).toFixed(1) + '%"></i>').join('') : '') + '</div>').join('') + '</div>' + (nGels ? '<p class="doux" style="font-size:14px;margin-top:8px">Chaque point jaune est un gel.</p>' : '');
  const etape = (quand, titre, corps) => '<li><span class="quand">' + quand + '</span><div><h3>' + titre + '</h3>' + corps + '</div></li>', caf = M.cafeineRepere(q);
  const lignes = [];
  if (P.charge.jours === 2) lignes.push(etape('J−2 et J−1', nb(P.charge.g) + ' g de glucides par jour', '<p>' + P.charge.gkg + ' g/kg pendant deux jours, avec peu de fibres et de gras. Par exemple : ' + panier(P.charge.g) + '.</p><p class="doux">Pas besoin de se vider avant. Au repos complet, un seul jour à ce niveau suffit à faire le plein (Bussau, 2002). Ton poids montera un peu : c\'est de l\'eau stockée avec le glycogène.</p>'));
  else lignes.push(etape('J−1', nb(P.charge.g) + ' g de glucides', '<p>' + P.charge.gkg + ' g/kg, comme un gros jour d\'entraînement. L\'épreuve est trop courte pour une vraie surcharge.</p>'));
  lignes.push(etape(heure(dejTot), 'Dernier repas : ' + P.repas.g + ' g de glucides', dej ? '<p>' + dej.items.map(i => esc(i.nom) + ', ' + esc(i.qte)).join(' ; ') + '.</p><p><button class="btn fin" type="button" data-a="course-repas" style="margin-left:-12px">Autre idée</button></p>' : ''));
  if (P.total >= 60) lignes.push(etape(heure(dep - 12), 'Juste avant le départ', '<p>1 ' + esc(gel.nom) + ' et quelques gorgées d\'eau, dans le quart d\'heure qui précède.</p>'));
  let debut = dep; for (const s of plans) { const n = SPORTS[s.sport] || 'Partie';
    lignes.push(etape(heure(debut), n + ', ' + duree(s.min) + (s.g ? ' : ' + s.g + ' g de glucides' : ''), s.pl ? '<p>' + esc(s.pl.texte) + ', ' + s.pl.rythme + '.</p><p class="doux">Boire ' + s.mlh + ' ml par heure, soit ' + nb(s.ml / 1000, 1) + ' L.' + sel(s) + '</p>' : '<p class="doux">' + (s.sport === 'natation' ? 'Rien à prendre dans l\'eau. Commence à boire dès les premières minutes de vélo.' : 'Trop court pour avoir besoin de sucre. Un bain de bouche sucré peut aider.') + '</p>')); debut += s.min; }
  lignes.push(etape(heure(debut), 'Arrivée', '<p>' + Math.round(1.1 * q.poids / 5) * 5 + ' g de glucides et ' + Math.round(0.4 * q.poids) + ' g de protéines dans l\'heure, puis un vrai repas.</p>'));
  const msg = P.total < 75 ? 'Tes réserves suffisent. ' + (P.g ? 'Le gel aide à garder l\'allure, sans être vital.' : 'Pars le ventre léger.') : 'Sans rien prendre, il resterait ' + pc(sans.j) + ' % dans les jambes et ' + pc(sans.f) + ' % dans le foie.' + (sans.f < 0.05 || sans.j < 0.15 ? ' C\'est la zone de la fringale.' : '');
  // course déjà au calendrier : le vrai niveau de départ, d'après les séances et les cibles des jours d'avant
  const jc = o.date && o.date >= e.auj && o.date <= C.decaler(e.auj, 8) ? K.jour(o.date).seances.find(s => s.course) : null, j0 = jc ? K.reservoir(o.date).seances.find(s => s.id === jc.id).depart.j : null;
  const veille = j0 != null && j0 < 0.88 ? '<p style="max-width:62ch;margin-top:12px"><b>Tu ne partirais pas plein.</b> Avec les séances prévues avant, il te resterait ' + pc(j0) + ' % de réserve au départ. Allège les deux derniers jours.</p>' : '';
  const frein = P.limite ? '<p style="max-width:62ch;margin-top:12px">Ta tolérance de ' + q.tolerance + ' g/h limite ce plan : l\'idéal irait jusqu\'à ' + P.ideal + ' g/h. Entraîne-la sur tes séances longues, puis monte-la dans le profil.</p>' : '';
  const mel = K.melange(Math.max(...P.segments.map(s => s.gh)), P.segments.every(s => s.sport === 'course') ? 'course' : ''), sucre = mel ? '<p style="max-width:62ch;margin-top:12px">' + fructose(mel) + '</p>' : '';
  return '<div class="deux"><div><h2>' + (P.g ? nb(P.g) + ' g de glucides à prendre en ' + duree(P.total) : 'Rien d\'obligatoire en ' + duree(P.total)) + '</h2>' + frise + veille + frein + sucre + '</div><div class="mesures" style="align-content:start"><div><span class="chiffre">' + pc(avec.j) + ' %</span><p>de réserve dans les jambes à l\'arrivée, en partant plein. ' + msg + '</p></div><div><span class="chiffre">' + nb(avec.brule) + '<small> g</small></span><p>de glucides brûlés, pour ' + nb(P.kcal) + ' kcal.</p></div>' + (nGels || nBid ? '<div><span class="chiffre">' + [nBid ? nBid + '<small> bidon' + (nBid > 1 ? 's' : '') + '</small>' : '', nGels ? nGels + '<small> gel' + (nGels > 1 ? 's' : '') + '</small>' : ''].filter(Boolean).join(' ') + '</span><p>à préparer : ' + [nBid ? esc(bidon.nom) : '', nGels ? esc(gel.nom) + ' de ' + nb(gel.G) + ' g' : ''].filter(Boolean).join(' et ') + '.</p></div>' : '') + '</div></div>' +
    '<h2 style="margin-top:44px">Le déroulé</h2><ol class="etapes" style="margin-top:8px">' + lignes.join('') + '</ol><p class="doux" style="max-width:70ch;margin-top:8px">Caféine : l\'ordre de grandeur étudié est 3 mg/kg, soit ' + caf + ' mg pour toi, une heure avant ou répartis. Seulement si tu l\'as déjà testée. Rien de nouveau le jour J : essaie ce plan sur deux séances longues.</p>' +
    '<div class="rang" style="margin-top:20px"><button class="btn" type="button" data-a="inscrire-course"' + (o.date ? '' : ' disabled') + '>Ajouter à ma semaine</button><button class="btn creux" type="button" data-a="copier-course">Copier le plan</button>' + (o.date ? '' : '<span class="doux">Choisis une date en haut : tes cibles des deux jours d\'avant monteront.</span>') + '</div>';
}

/* ───────── Profil ───────── */
function mesures(K) {
  const q = K.q, cap = M.capacites(q), m = (v, u, t) => '<div><span class="chiffre">' + v + '<small> ' + u + '</small></span><p>' + t + '</p></div>';
  return m(nb(q.rmr), 'kcal', 'brûlées au repos par jour, et ' + nb(q.neat) + ' hors sport') + m(nb(cap.jambes), 'g', 'de réserve dans les jambes, ' + nb(cap.foie) + ' dans le foie') + m(nb(q.vo2max), 'ml/kg/min', 'de VO2max' + (q.allureSeuil ? ', seuil à ' + Math.floor(q.allureSeuil / 60) + ':' + String(Math.round(q.allureSeuil % 60)).padStart(2, '0') + ' au km' : '')) + m(nb(q.kcalKm || q.poids * M.K.KCAL_KG_KM), 'kcal/km', 'en course' + (q.kcalKm ? ' d\'après ta montre, soit ' + nb(q.kcalKm / q.poids, 2) + ' par kilo' : ', valeur moyenne'));
}
const ilya = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? 'à l\'instant' : m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.round(m / 60) + ' h' : 'il y a ' + Math.round(m / 1440) + ' j'; };
function connexions(e, refus, refusS) {
  const l = [], der = Math.max(0, ...Object.values(e.lus)), planOk = e.plan && e.plan.nom, prev = e.calendrier.filter(x => x.date >= e.auj);
  l.push('<p><b>Coros.</b> ' + (e.coros === 'absent' ? 'Cette vue n\'a pas accès à tes connecteurs. Ouvre la page dans Claude, connecté à ton compte. En attendant, ajoute tes séances à la main.' : refus ? esc(refus.texte) : der ? 'Connecté, relu ' + ilya(der) + '. ' + e.seances.length + ' séances sur 10 jours, ' + e.anciennes.length + ' de plus pour tes habitudes.' : 'Lecture en cours…') + '</p>');
  l.push('<p><b>Plan Intervals.icu.</b> ' + (prev.length ? (planOk ? esc(e.plan.nom) + ', lu par Coros : ' : 'Lu par Coros : ') + prev.length + ' séance' + (prev.length > 1 ? 's' : '') + ' jusqu\'au ' + date(prev[prev.length - 1].date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + '. Une séance modifiée dans Intervals arrive ici quand Coros se synchronise.' : e.lus.calendrier ? 'Aucune séance prévue trouvée dans Coros. Vérifie que l\'envoi des séances vers Coros est activé dans Intervals.' : 'Pas encore lu.') + '</p>');
  const z = e.strava, ds = Math.max(0, ...Object.values(z.lus)); l.push('<p><b>Strava.</b> ' + (z.etat === 'absent' ? 'Pas accessible dans cette vue.' : refusS ? esc(refusS.texte) : ds ? 'Connecté, relu ' + ilya(ds) + '. ' + (z.muscu.length ? z.muscu.length + ' séances de muscu lues' + (z.total > z.muscu.length ? ' sur ' + z.total : '') + '. ' : '') + 'La natation et les séances absentes de Coros s\'ajoutent à tes journées.' : 'Lecture en cours…') + '</p>');
  l.push('<p><b>Tes repas et réglages.</b> ' + ({ pret: 'Enregistrés dans ton espace privé, visibles de toi seul.', attente: 'Ouverture de ton espace…', lent: 'Ton espace tarde à répondre. Ce que tu vois est peut-être ancien.', absent: 'Rien ne peut être enregistré dans cette vue : tout disparaît en quittant la page.', erreur: 'L\'enregistrement est coupé. Recharge la page pour reprendre.' }[e.stock] || '') + '</p>');
  l.push('<p><b>Envoi vers Intervals.</b> ' + (e.intervals ? 'Disponible : le bouton est en bas de chaque journée.' : 'Possible seulement depuis l\'application Claude de ton ordinateur, avec ton connecteur Intervals local. Partout ailleurs, « Copier pour Intervals » donne le texte à coller.') + '</p>');
  return l.join('');
}

/* Tous les produits d'effort et d'où viennent leurs valeurs. */
const ORIGINE = { f: p => ['https://fr.openfoodfacts.org/produit/' + p.s, 'Open Food Facts'], o: p => ['https://www.overstims.com/' + (p.s || ''), 'Overstims'], r: p => [p.s, 'Site de la marque'], m: p => ['', 'Médiane de ' + nb(+p.s) + ' fiches'], c: () => ['', 'Recette'] };
function tableProduits(l) {
  const marques = [...new Set(l.map(p => p.m))].sort((a, b) => (a === 'Sans marque') - (b === 'Sans marque') || a.localeCompare(b, 'fr'));
  return '<table class="produits"><thead><tr><th>Produit, une unité</th><th>Glucides</th><th>Sodium</th><th>Source</th></tr></thead>' + marques.map(m => '<tbody><tr class="fabricant"><th colspan="4" scope="rowgroup">' + esc(m) + '</th></tr>' + l.filter(p => p.m === m).map(p => { const [u, t] = ORIGINE[p.src](p); return '<tr><td>' + esc(p.n) + '<small>' + esc(p.u) + (p.caf ? ', ' + nb(p.caf) + ' mg de caféine' : '') + (p.mix === 1 && p.t !== 'sel' ? ', glucose et fructose' : '') + '</small></td><td>' + nb(p.G, 1) + ' g</td><td>' + (p.Na == null ? 'non indiqué' : nb(p.Na) + ' mg') + '</td><td>' + (/^https:/.test(u) ? '<a href="' + esc(u) + '">' + t + '</a>' : t) + '</td></tr>'; }).join('') + '</tbody>').join('') + '</table>';
}

racine.Vues = { bus, tempsDe, cinq, morceau, usuel, aNoter, CR10, dix, nb, duree, jourLong, jourCourt, relatif, maj, apports, boire, litres, clesCuve, seances, creneaux, cloture, semaine, FORMATS, parties, segments, planCourse, SPORTS, mesures, connexions, ilya, resume, icone, tableProduits };
})(typeof globalThis !== 'undefined' ? globalThis : window);
