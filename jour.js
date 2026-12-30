/* jour.js : l'écran Jour. Ce qui a été mangé et bu, un état, et le reste derrière « Détails ». Toute valeur venue d'ailleurs passe par esc(). */
(function (racine) {
'use strict';
const V = racine.Vues, { esc, picto } = racine.Graphes, { heure, rond, NOMS } = racine.Calcul, M = racine.Moteur, A = racine.Assiettes, Pr = racine.Preuves, B = racine.Boissons, T = racine.Donnees.SRC;
const { nb, duree, litres, bus, icone, maj, tempsDe, dix, cinq, double, nage, motDispo } = V, pc = x => Math.round(x * 100);
const vol = B.mesure, boit = i => M.aBoire(i) > 0, volume = B.volume;
/* Les noms seuls : les grammes sont dans la fiche, à une touche. */
const noms = l => esc(maj(l.map(i => B.bas(boit(i) ? B.nom([i]) : i.nom)).join(', ')));
const GOUTTE = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M8 2c2.6 3.2 4 5.3 4 7.2a4 4 0 0 1-8 0C4 7.3 5.4 5.2 8 2z"/></svg>';
const FLECHE = '<svg class="picto fleche" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>';
/* Le bouton qui ouvre ce qui n'est pas indispensable. */
const plus = (a, ouvert, d = '', mot = 'Détails') => '<button class="voir" type="button" data-a="' + a + '" aria-expanded="' + !!ouvert + '"' + d + '>' + (ouvert ? 'Fermer' : mot) + FLECHE + '</button>';

/* ───────── En haut : quatre chiffres ───────── */
const part = (v, x) => Math.min(100, x ? v / x * 100 : 0).toFixed(0);
function apports(J) {
  const c = J.cible, m = J.mange, F = J.futur, l = (nom, v, x, u, g) => '<div class="apport' + (g ? ' g' : '') + '"><dt>' + nom + '</dt><dd>' + (F ? '<b>' + x + '</b> ' + u : '<b>' + v + '</b> / ' + x + ' ' + u + '<span class="jauge"><i style="width:' + g_(nom, J) + '%"></i></span>') + '</dd></div>';
  const g_ = (nom, J) => part({ Glucides: m.G, Calories: m.k, 'Protéines': m.P, Eau: J.eau.bu }[nom], { Glucides: c.G, Calories: c.kcal, 'Protéines': c.P, Eau: J.eau.cible }[nom]);
  return l('Glucides', nb(m.G), nb(c.G), 'g', true) + l('Calories', nb(m.k), nb(c.kcal), '') + l('Protéines', nb(m.P), nb(c.P), 'g') + l('Eau', bus(J.eau.bu), litres(J.eau.cible), 'L');
}
/* Derrière « Voir le détail » : lipides, faim, et d'où vient la cible. */
function detail(J, q) {
  return '<p>' + (J.futur ? 'Lipides : ' + nb(J.cible.L) + ' g.' : 'Lipides : ' + nb(J.mange.L) + ' g sur ' + nb(J.cible.L) + '.') + ' Tes cibles sont des minimums.</p><div class="rang"><button class="btn creux" type="button" data-a="faim" aria-pressed="' + (q.faim > 0) + '">' + (q.faim > 0 ? 'Souvent faim : + ' + q.faim + ' %. Enlever' : 'J\'ai souvent faim : + 10 %') + '</button></div>' + Pr.pourquoiJour(J, q);
}

/* ───────── Boire ───────── */
const BIDONS = [[250, '250 ml'], [500, '500 ml'], [750, '750 ml'], [1000, '1 L']];
const miennes = l => l && l.length ? '<div class="boissons" role="group" aria-label="Tes boissons habituelles">' + l.map((x, n) => '<button class="usuel" type="button" data-a="boisson" data-n="' + n + '"><b>+ ' + esc(B.nom(x.items)) + '</b><span>' + esc(B.detail(x.items)) + '</span></button>').join('') + '</div>' : '';
/* Une prise, dans une liste : l'heure, ce que c'est, les glucides, le volume. */
const prise = (r, quand) => { const G = Math.round(M.total(r.items || []).G), v = volume(r.items || []); return '<li><button type="button" data-a="ouvrir-repas" data-id="' + esc(r.id) + '"><small>' + esc(quand || heure(r.t)) + '</small><span>' + noms(r.items || []) + '</span><b>' + (G ? G + ' g' : '') + (v ? '<i>' + GOUTTE + vol(v) + '</i>' : '') + '</b></button></li>'; };
/* o.ecrire : le champ du total est ouvert. o.boissons : celles qui reviennent. o.plusBoire : le détail est ouvert. */
function boire(J, o) {
  const x = J.eau, L = t => litres(t) + ' L', tete = (v, c) => '<div class="titre-l"><h2>Boire</h2><span class="val"><b>' + v + '</b>' + c + ' L</span></div>';
  const repere = '<p>' + L(x.base) + ' pour la journée' + (x.sueur ? ', plus ' + L(x.sueur) + (x.pese ? ' d\'après ta pesée' : ' pour ta sueur') : '') + '.</p>';
  if (J.futur) return tete(litres(x.cible), '') + repere;
  const alerte = o.sec ? '<p class="note-l">Ce matin, ' + racine.Pesees.kg(o.sec) + ' kg de moins que d\'habitude : il te manque sans doute de l\'eau.</p>' : x.etat === 'trop' ? '<p class="note-l">Beaucoup d\'eau en peu de temps : bois à ta soif, sans te forcer. Trop d\'un coup, elle dilue le sodium du sang.</p>' : '';
  const total = o.ecrire ? '<div class="eau-total"><label for="eau-total">En tout</label><span class="qte"><input id="eau-total" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="' + (x.bu ? bus(x.bu) : '') + '"><span>L</span></span><button class="btn" type="button" data-a="eau-ok">Noter</button><button class="btn fin" type="button" data-a="eau-ouvrir">Annuler</button></div>' : '<button class="btn creux" type="button" data-a="eau-ouvrir">' + (x.dit ? 'Corriger le total' : 'Écrire le total') + '</button>';
  return tete(bus(x.bu), ' / ' + litres(x.cible)) + '<div class="fil"><i style="width:' + part(x.bu, x.cible) + '%"></i></div>' + alerte +
    '<div class="bidons" role="group" aria-label="Ajouter de l\'eau">' + BIDONS.map(([v, t]) => '<button class="btn creux" type="button" data-a="eau-plus" data-v="' + v + '">+ ' + t + '</button>').join('') + '</div>' + miennes(o.boissons) +
    '<div class="pied-l"><button class="btn fin" type="button" data-a="poids">' + (J.poids ? racine.Pesees.kg(J.poids) + ' kg au réveil' : 'Mon poids') + '</button>' + plus('plus-boire', o.plusBoire) + '</div>' +
    (o.plusBoire ? '<div class="depli">' + repere + (J.boissons.length ? '<ul class="prises">' + J.boissons.map(r => prise(r)).join('') + '</ul>' : '') + (x.dit && !x.tout ? '<p class="doux">Dont ' + bus(x.dit) + ' L sans heure.</p>' : '') + total + Pr.pourquoiEau(J, o.q) + '</div>' : '');
}

/* ───────── Une suite de séances : un avant, un pendant, un après ───────── */
const MOT = { ok: 'Bien', juste: 'Un peu juste', manque: 'Pas assez', vide: 'À noter', jeun: 'À jeun', rien: 'Eau seule', aucun: 'Rien pris', encours: '', avenir: 'À prévoir' };
/* Dans une suite, la séance dont on parle : celle en cours, sinon celle à qui il manque le plus. */
const viser = (m, o) => m.l.slice().sort((a, b) => (b.debut <= o.now && b.fin > o.now) - (a.debut <= o.now && a.fin > o.now) || !!a.luPendant - !!b.luPendant || (b.pendant.cible - b.pendant.mange) - (a.pendant.cible - a.pendant.mange) || b.min - a.min)[0];
const pesable = s => s.sport !== 'muscu' && s.min >= 30 && s.statut === 'faite';
/* Une case : ce qui a été pris, ou ce qu'il faut prévoir. */
function case_(cle, titre, x, cible, eau, m, o) {
  const vise = ['avenir', 'encours', 'rien'].includes(x.etat) && !x.mange && !x.bu && !o.passe, ouvert = o.moment && o.moment.id === m.ids[0] && o.moment.cle === cle, finie = m.l.every(s => s.statut === 'faite'), direct = !x.l.length && (!['avenir', 'rien'].includes(x.etat) || cle === 'pendant' && finie) && !(cle === 'apres' && eau), rien = x.etat === 'rien';
  const mot = x.etat === 'encours' || (x.etat === 'avenir' && x.mange && x.manque >= 8) ? (x.manque >= 3 || !x.manqueP ? 'Encore ' + x.manque : 'Protéines ' + x.manqueP) + ' g' : MOT[x.etat] || '';
  return '<button type="button" class="cas ' + (x.etat === 'encours' || x.etat === 'avenir' && x.proche ? 'faim' : x.etat) + (vise ? ' vise' : '') + '" data-a="' + (!direct ? 'moment' : cle === 'pendant' ? 'pendant' : 'noter-seance') + '" data-v="' + cle + '" data-id="' + esc(direct && cle === 'pendant' ? viser(m, o).id : m.ids[0]) + '"' + (direct ? '' : ' aria-expanded="' + !!ouvert + '"') + ' aria-label="' + titre + ' : ' + (rien && vise ? 'de l\'eau' : vise ? 'vise ' + cible + ' grammes de glucides' : x.mange + ' grammes de glucides' + (x.bu ? ', ' + vol(x.bu) + ' bus' : '')) + (mot ? ', ' + mot : '') + '"><span class="quand">' + titre + '</span>' +
    '<span class="nb">' + (rien && !x.mange ? '–' : vise ? cible : x.mange) + (rien && !x.mange ? '' : '<small> g</small>') + '</span><span class="ml">' + GOUTTE + (vise ? (eau ? vol(eau) : '–') : x.bu ? vol(x.bu) : '–') + '</span><span class="st">' + icone(x.etat === 'encours' ? 'manque' : x.etat) + mot + '</span></button>';
}
const lignes = (l, S) => '<ul class="prises">' + l.map(r => { const s = r.type === 'pendant' && S.length > 1 && S.find(y => y.id === r.seance); return prise(r, s ? s.nom : ''); }).join('') + '</ul>';
/* La case touchée : sa liste, ce qu'elle vise, une idée. */
function ouverte(m, cle, J, o) {
  const x = m[cle], S = m.l, s = cle === 'apres' ? S[S.length - 1] : S[0], L = [], p = L.push.bind(L), idee = (g, quand, P) => { const i = g >= 8 || P ? M.idee(Math.max(g, 8), quand, P) : null; if (i) p('<p>Par exemple ' + esc(i.texte) + '.</p>'); };
  if (cle === 'avant') { if (x.etat !== 'jeun') p('<p>Au moins ' + x.cible + ' g de glucides dans les 4 heures avant.</p>'); if (x.etat === 'avenir') idee(x.manque, J.auj ? (s.debut - o.now > 150 ? 'loin' : s.debut - o.now > 30 ? 'proche' : 'dernier') : x.court ? 'proche' : 'loin'); }
  if (cle === 'pendant') {
    for (const y of S) if (y.pendant.cible >= 10) p('<p>' + (S.length > 1 ? '<b>' + esc(y.nom) + '</b> : ' : '') + 'au moins ' + y.pendant.cible + ' g' + (x.l.length || !y.pendant.plan ? '' : ', soit ' + esc(y.pendant.plan.texte) + ', ' + y.pendant.plan.rythme) + '.</p>');
    if (x.enchaine) p('<p class="doux">Séances enchaînées : elles comptent comme une seule longue.</p>'); const e = S.filter(y => y.sport !== 'natation').reduce((a, y) => a + y.pendant.eau, 0); if (e) p('<p>Environ ' + vol(e) + ' à boire, à ta soif.' + (S.some(y => y.pendant.selUtile) ? ' Ajoute du sel : ' + Math.max(...S.map(y => y.pendant.sodiumH)) + ' mg de sodium par heure.' : '') + '</p>');
    const f = S.map(y => y.pendant).find(y => y.melange); if (f) p('<p>Au-dessus de 60 g/h, prends un produit qui mélange glucose et fructose.</p>'); if (x.fort) p('<p class="doux">C\'est beaucoup par heure. Si ton ventre a suivi, monte ta tolérance dans le profil.</p>'); else if (S.some(y => y.pendant.limite)) p('<p class="doux">L\'idéal serait plus haut que ta tolérance : elle se travaille à l\'entraînement.</p>');
  }
  if (cle === 'apres') { p('<p>Au moins ' + x.cible + ' g de glucides et ' + x.prot + ' g de protéines avant ' + rond(x.a) + '.' + (x.l.length ? ' Pris : ' + x.mangeP + ' g de protéines.' : '') + (x.urgent ? ' La séance suivante arrive vite.' : '') + '</p>'); if (['avenir', 'encours'].includes(x.etat)) idee(x.manque, 'apres', x.manqueP); for (const y of S) if (y.bilan) p(racine.PeseesApp.resultat(y.bilan, { salee: o.salee, passe: J.passe })); }
  const cible = cle === 'pendant' ? viser(m, o) : s, y = cle === 'pendant' && o.recent && S.filter(pesable).pop();
  return '<div class="depli moment">' + (x.l.length ? lignes(x.l, S) : '') + L.join('') + (J.futur ? '' : '<div class="rang"><button class="btn creux" type="button" data-a="' + (cle === 'pendant' ? 'pendant' : 'noter-seance') + '" data-v="' + cle + '" data-id="' + esc(cible.id) + '">Ajouter à manger ou à boire</button>' + (y ? '<button class="btn creux" type="button" data-a="pendant" data-v="pesee" data-id="' + esc(y.id) + '">' + (y.pesee ? 'Corriger la pesée' : 'Ma pesée') + '</button>' : '') + '</div>') + '</div>';
}

/* La séance touchée : ses chiffres, ses séries, sa pesée. */
function fiche(s, J, K, G, o) {
  const id = esc(s.id), g = G.seances.find(x => x.id === s.id), b = (a, t) => '<button class="btn creux" type="button" data-a="' + a + '" data-id="' + id + '">' + t + '</button>';
  const faits = [s.km ? nb(s.km, s.km < 20 ? 1 : 0) + ' km' : '', (s.kcal > 0 ? '' : 'environ ') + nb(s.a.kcal) + ' kcal', nb(s.a.glu) + ' g de glucides ' + (s.statut === 'faite' ? 'brûlés' : 'à brûler'), s.sport === 'velo' && s.watts ? s.watts + ' W' + (s.np ? ', NP ' + s.np : '') : '', s.ressenti ? 'ressenti ' + s.ressenti + ' sur 10' : '', s.sensation ? racine.Roles.DITES[s.sensation] : ''].filter(Boolean).join(' · ');
  const dite = s.sport === 'muscu' && o.muscu ? o.muscu(s) : '', muette = T.mobile && s.sport === 'muscu' && s.statut === 'faite' && s.strava && !dite;
  return '<div class="depli"><p>' + esc(faits) + '</p>' + (g ? '<p class="doux">Réserve des jambes : ' + pc(g.depart.j) + ' % au départ, ' + pc(g.arrivee.j) + ' % à l\'arrivée.</p>' : '') + (dite ? '<p>' + dite + ' <a href="#muscu-seances">Voir la séance</a></p>' : '') + (s.sport === 'natation' && s.series ? nage(s, id, o) : '') +
    '<div class="rang">' + (s.statut === 'faite' || J.auj && s.debut <= o.now ? '<button class="btn" type="button" data-a="pendant" data-id="' + id + '">Bu ou mangé pendant</button>' : '') + b('editer-seance', 'Modifier') + (s.sport === 'natation' && s.statut === 'faite' && !s.series ? b('nage', 'Décrire mes séries') : '') + (muette ? '<button class="btn creux" type="button" data-a="m-corriger" data-id="' + esc(s.strava) + '">Dire mes séries</button>' : '') + (o.recent && s.sport !== 'muscu' && s.min >= 30 && (s.statut === 'faite' || J.auj) || s.pesee ? '<button class="btn creux" type="button" data-a="pendant" data-v="pesee" data-id="' + id + '">' + (s.pesee ? 'Corriger la pesée' : 'Ma pesée') + '</button>' : '') + '</div>' + Pr.pourquoi(s, id, K.q, K.seuilNage) + '</div>';
}
const ligneS = (s, J, K, G, o) => '<h3><button type="button" class="s-ligne" data-a="fiche-seance" data-id="' + esc(s.id) + '" aria-expanded="' + (o.fiche === s.id) + '"><span class="rond">' + picto(s.sport, 24) + '</span><span class="s-nom">' + esc(s.nom) + '<small>' + (s.statut !== 'faite' && !s.heureSure ? 'vers ' : '') + heure(s.debut) + ' · ' + tempsDe(s) + (s.statut === 'faite' ? '' : s.statut === 'aconfirmer' ? ' · à confirmer' : ' · prévue') + '</small></span>' + FLECHE + '</button></h3>' + (o.fiche === s.id ? fiche(s, J, K, G, o) : '');

/* Une seule question à la fois pour toute la suite. */
function question(m, J, o) {
  const S = m.l, nom = s => S.length > 1 ? esc(s.nom) + ' : ' : '', q = (s, t, html, c = '') => '<div class="question' + c + '"><p>' + maj(t) + '</p>' + html + '</div>', id = s => ' data-id="' + esc(s.id) + '"', b = (a, s, t, c, v) => '<button class="btn' + (c ? ' ' + c : '') + '" type="button" data-a="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + id(s) + '>' + t + '</button>';
  let s = S.find(x => x.statut === 'aconfirmer'); if (s && !(T.muettes && T.muettes(J.date).length)) return q(s, nom(s) + 'tu l\'as faite ?', '<div class="rang">' + b('statut', s, 'Oui' + (s.heureSure ? '' : ', à ' + heure(s.debut)), '', 'faite') + (s.heureSure ? (J.auj && s.source === 'plan' ? b('statut', s, 'Plus tard', 'creux', 'prevue') : '') : b('editer-seance', s, 'À une autre heure', 'creux')) + b('statut', s, 'Non', 'creux', 'pasfaite') + (T.chercherNage ? T.chercherNage(s) : '') + '</div>');
  if (!o.recent) return ''; const F = S.filter(x => x.statut === 'faite' && x.min >= 20);
  if (!J.complet && (s = F.find(x => x.min >= 30 && !x.luPendant && !racine.Roles.annexe(x)))) return q(s, nom(s) + 'tu as bu ou mangé pendant ?', '<div class="rang">' + b('pendant', s, 'Oui') + b('pendant-non', s, 'Non', 'creux') + '</div>');
  if ((s = F.find(x => !x.ressenti))) return q(s, (s.role === 'echauffement' ? 'Ton échauffement : ' : s.role === 'retour' ? 'Ton retour au calme : ' : nom(s)) + 'c\'était dur comment ?', dix('ressenti', 0, id(s)), ' ressenti');
  if ((s = F.find(x => !x.sensation && !racine.Roles.annexe(x)))) return q(s, nom(s) + 'et tes sensations ?', cinq('sensation', 0, id(s)), ' ressenti');
  if ((s = S.find(x => x.statut === 'faite' && x.sport === 'natation' && !x.series))) return q(s, nom(s) + 'qu\'as-tu nagé ?', b('nage', s, 'Décrire mes séries', 'creux'));
  if ((s = S.find(x => T.mobile && x.sport === 'muscu' && x.statut === 'faite' && x.strava && !(o.muscu && o.muscu(x))))) return q(s, nom(s) + 'qu\'as-tu soulevé ?', '<button class="btn creux" type="button" data-a="m-corriger" data-id="' + esc(s.strava) + '">Dire mes séries</button>'); return '';
}
function suite(m, J, K, G, o) {
  const a = m.avant, r = m.apres, s = m.l[0], bilan = m.l.map(y => y.bilan).filter(Boolean).pop(), ouvert = o.moment && o.moment.id === m.ids[0] ? o.moment.cle : ''; a.proche = J.auj && a.etat === 'avenir' && s.debut - o.now <= 330 && a.manque >= 12;
  return '<article class="seance">' + m.l.map(x => ligneS(x, J, K, G, o)).join('') + '<div class="trio">' + case_('avant', 'Avant', a, a.cible, 0, m, o) + case_('pendant', 'Pendant', m.pendant, m.pendant.cible, m.pendant.eau, m, o) + case_('apres', 'Après', r, r.cible, bilan ? bilan.boire : 0, m, o) + '</div>' +
    (ouvert ? ouverte(m, ouvert, J, o) : '') + (bilan && !ouvert && !J.passe && r.bu < bilan.boire * 0.9 ? '<p class="note-l">' + GOUTTE + ' D\'après ta pesée, encore ' + vol(bilan.boire - r.bu) + ' à boire.</p>' : '') + question(m, J, o) + '</article>';
}
function ecartee(s, J) {
  const b = (v, t, c) => '<button class="btn ' + (c || 'creux') + '" type="button" data-a="statut" data-v="' + v + '" data-id="' + esc(s.id) + '">' + t + '</button>', q = (t, h, c = ' pale') => '<div class="question' + c + '"><p>' + esc(s.nom) + ', ' + duree(s.min) + t + '</p>' + h + '</div>';
  if (s.statut === 'pasfaite') return q(' : annulée.', b('', 'Remettre', 'fin'));
  if (s.statut === 'aconfirmer') return q(' : tu l\'as faite ?', b('faite', 'Oui', '') + b('pasfaite', 'Non'), '');
  return q(' : pas encore vue.', (T.chercherNage ? T.chercherNage(s) : '') + (J.auj ? b('prevue', 'Je vais la faire') : '') + b('faite', 'Faite') + b('pasfaite', 'Annulée', 'fin'));
}
function seances(J, K, G, o) {
  const s = (o.recent ? (J.doubles || []).map(g => double(g, J)).join('') : '') + J.moments.map(m => suite(m, J, K, G, o)).join('') + J.ecartees.filter(x => x.statut !== 'pasfaite' || J.auj || J.futur).map(x => ecartee(x, J)).join('');
  return s || '<p class="doux">' + (o.inconnu ? 'Tes séances n\'ont pas pu être lues.' : J.passe ? 'Aucune séance ce jour-là.' : 'Aucune séance prévue.') + '</p>';
}

/* ───────── Repas ───────── */
function assiette(x, o) {
  const cible = { G: Math.max(0, x.vise - (x.note ? x.mange.G : 0)), P: Math.max(0, x.P - (x.note ? x.mange.P : 0)), L: Math.max(0, x.L - (x.note ? x.mange.L : 0)) };
  const p = A.composer(x.id, cible, o.rang, o.base, { vege: o.vege }); if (!p) return '';
  return '<div class="assiette"><h3>' + esc(p.nom) + '</h3><ul style="margin-top:6px">' + p.items.map(i => '<li><span>' + esc(i.nom) + '</span><span>' + esc(i.qte) + (i.cru ? '<br>soit ' + esc(i.cru) : '') + '</span></li>').join('') + '</ul><p class="doux">' + p.G + ' g de glucides, ' + p.P + ' g de protéines.</p><div class="rang"><button class="btn" type="button" data-a="noter-assiette" data-v="' + x.id + '">Je mange ça</button><button class="btn creux" type="button" data-a="autre-assiette" data-v="' + x.id + '">Autre idée</button></div></div>';
}
function creneaux(J, K, o) {
  return J.creneaux.map(x => {
    const k = J.date + x.id, ouvert = o.ouvertes.has(k), R1 = x.repas.filter(m => (m.items || []).length), v = R1.reduce((a, m) => a + volume(m.items), 0), b = (a, t, plus = '') => '<button class="btn fin" type="button" data-a="' + a + '" data-v="' + x.id + '"' + plus + '>' + t + '</button>', etat = x.etat === 'vide' ? ', à noter' : x.etat === 'saute' ? ', sauté' : '';
    const quoi = x.note ? '<b>' + nb(x.mange.G) + '</b> g' + (v ? '<i>' + GOUTTE + vol(v) + '</i>' : '') : x.etat === 'saute' ? '' : 'vise <b>' + x.vise + '</b> g';
    return '<li class="creneau' + (x.note ? ' note' : '') + '"><div class="l1"><h3>' + NOMS[x.id] + '<span>' + heure(x.h) + etat + '</span></h3><span class="val">' + quoi + '</span></div>' +
      R1.map((m, n) => '<div class="mange"><button type="button" data-a="ouvrir-repas" data-id="' + esc(m.id) + '">' + (n && Math.abs(m.t - R1[0].t) > 30 ? heure(m.t) + ' : ' : '') + noms(m.items) + '</button></div>').join('') + (T.photosDe ? T.photosDe(J.date, x.id) : '') + (o.usuels && V.aNoter(x, J, o) ? V.usuel(x.id, o.usuels(x.id), '', x.id === o.haut ? 1 : 0) : '') +
      (x.note || J.futur && !ouvert && x.etat !== 'avenir' ? '' : '<div class="rang fins">' + (x.etat === 'saute' ? (J.complet ? '' : b('remettre', 'Remettre')) : (J.futur ? '' : b('noter-creneau', 'Noter')) + (x.etat === 'avenir' || ouvert ? b('assiette', ouvert ? 'Fermer l\'idée' : 'Une idée ?', ' aria-expanded="' + ouvert + '"') : '') + (x.etat === 'vide' ? b('sauter', 'Sauté') : '')) + '</div>') +
      (ouvert ? assiette(x, { ...o, rang: o.rangs[k] || 0 }) : '') + '</li>';
  }).join('');
}

/* ───────── Clôture ───────── */
function cloture(J, o) {
  if (J.futur) return '<p>' + nb(J.cible.kcal) + ' kcal à manger, dont ' + nb(J.net) + ' pour les séances.</p>';
  const envoi = T.envoi ? T.envoi(J) : '<div class="rang">' + (o.intervals ? '<button class="btn" type="button" data-a="envoyer">Envoyer à Intervals</button>' : '') + '<button class="btn creux" type="button" data-a="copier">Copier pour Intervals</button></div>';
  const h = '<label class="coche"><input type="checkbox" id="complet" data-a="complet"' + (J.complet ? ' checked' : '') + '> Tout ce que j\'ai mangé est noté</label>';
  if (!J.note) return h; if (!J.complet) return h + envoi;
  const d = J.dispo, s = J.deficit.heuresSous;
  return h + envoi + plus('plus-bilan', o.plusBilan, '', 'Voir le bilan') + (o.plusBilan ? '<div class="mesures"><div><span class="chiffre">' + pc(J.mange.G / J.cible.G) + ' %</span><p>de tes glucides, ' + pc(J.mange.P / J.cible.P) + ' % de tes protéines.</p></div><div><span class="chiffre">' + nb(d) + '<small> kcal/kg de masse maigre</small></span><p>d\'énergie disponible. ' + motDispo(d) + '</p></div><div><span class="chiffre">' + s + '<small> h</small></span><p>avec plus de 400 kcal de retard. ' + (s >= 10 ? 'Mange plus tôt autour des séances.' : 'Bien réparti.') + '</p></div></div>' : '');
}

racine.VueJour = { apports, detail, boire, seances, creneaux, cloture, plus, noms, vol, prise };
Object.assign(V, racine.VueJour);
})(typeof globalThis !== 'undefined' ? globalThis : window);
