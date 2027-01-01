/* muscu-vues.js : la partie Muscu à l'écran (bilan, séances, exercices) et ses graphiques.
   Toute valeur venue de Strava passe par esc(). */
(function (racine) {
'use strict';
const { esc, picto } = racine.Graphes, X = racine.Exos, E = X.EXOS, M = racine.Muscu, V = racine.Vues, C = racine.Coros, { nb, duree, jourCourt, maj, icone } = V;
const jourDe = j => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d); };
const jourMois = j => jourDe(j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), court = j => jourDe(j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const croix = '<svg class="picto" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const s_ = (n, mot, p) => n + ' ' + (n > 1 ? p || mot + 's' : mot), min = t => t.charAt(0).toLowerCase() + t.slice(1), r1 = x => Math.round(x * 10) / 10;
const kilos = (v, duo) => duo ? '2 × ' + nb(v / 2, 1) + ' kg' : nb(v, 1) + ' kg';
const FOCUS = { bas: 'Bas du corps', haut: 'Haut du corps', mixte: 'Mixte' }, PARTIES = { explo: 'Explosif', force: 'Force', acc: 'Accessoires', prev: 'Prévention', prep: 'Préparation' }, CAT = [['bas', 'Jambes'], ['haut', 'Haut du corps'], ['explo', 'Explosif'], ['tronc', 'Tronc']];
const SRC = { llanos: ['Llanos-Lagos, 2024', '10.1007/s40279-023-01978-y'], spiering: ['Spiering, 2021', '10.1519/JSC.0000000000003964'], bohm: ['Bohm, 2021', '10.1098/rspb.2020.2784'], tavares: ['Tavares, 2025', '10.3390/healthcare13050538'], yoma: ['Yoma, 2022', '10.1123/jsr.2021-0403'] };
const lienSrc = l => l.map(k => '<a href="https://doi.org/' + SRC[k][1] + '">' + SRC[k][0] + '</a>').join(', ');

/* « 5 à 60 kg, 5 à 100 kg, 3 × 5 à 120 kg » */
function series(sets, duo) {
  const g = []; for (const s of sets) { const d = g[g.length - 1]; if (d && d.r === s.r && d.kg === s.kg && d.s === s.s) d.n++; else g.push({ r: s.r, kg: s.kg, s: s.s, n: 1 }); }
  return g.map(x => (x.n > 1 ? x.n + ' × ' : '') + (x.r ? x.r + (x.n === 1 && !x.kg ? ' répétitions' : '') : x.s ? duree2(x.s) : '?') + (x.kg ? ' à ' + kilos(x.kg, duo) : '')).join(', ');
}
const duree2 = s => s >= 90 && s % 30 === 0 ? nb(s / 60, 1) + ' min' : s + ' s';

/* ───────── Bilan ───────── */
const TENDANCE = { monte: ['ok', 'monte'], plafonne: ['juste', 'plafonne'], stable: ['avenir', 'stable'], pause: ['jeun', 'en pause'], debut: ['avenir', 'trop peu de séances'] };
function quand(P) { return P.jours == null ? 'jamais vu dans tes séances' : P.n ? s_(P.n, 'séance') + ' en 4 semaines' : 'rien depuis ' + P.jours + ' jours'; }
function phrase(K) {
  const p = K.priorites()[0], rec = K.records()[0], der = K.seances.filter(s => K.ecart(s.date) < 28), n = der.length, t = der.reduce((a, s) => a + K.resume(s).n, 0), dire = (k, v) => { const l = K.principaux().filter(x => x.tendance === k).slice(0, 2).map(x => min(x.nom)); return l.length ? v + ' ' + l.map(x => 'en ' + x).join(' et ') : ''; };
  const suite = [dire('monte', 'tu progresses'), dire('plafonne', 'tu plafonnes')].filter(Boolean).join(', ');
  const base = 'Sur 4 semaines : ' + s_(n, 'séance') + ', ' + s_(t, 'série') + ' de travail.' + (suite ? ' ' + maj(suite) + '.' : '');
  if (p && p.etat === 'manque') return { titre: p.titre + ' : ' + quand(p), texte: base };
  if (rec) return { titre: 'Record en ' + min(rec.nom) + ' : ' + rec.r + ' × ' + kilos(rec.kg, rec.duo), texte: base };
  return { titre: p ? p.titre + ' : ' + quand(p) : 'Tous tes repères de force sont à jour', texte: base };
}
/* Un point par séance attendue sur 28 jours : plein quand elle est faite. */
const reperes = K => '<ul class="reperes">' + K.piliers().map(P => { const n = Math.min(P.n, P.but), t = P.n >= P.but ? 'à jour' : P.jours == null ? 'jamais' : P.n ? P.n + ' sur ' + P.but : P.jours + ' jours sans'; return '<li class="' + P.etat + '"><span>' + P.nom + '</span><span class="pts" aria-hidden="true">' + Array.from({ length: P.but }, (_, i) => '<i' + (i < n ? ' class="f"' : '') + '></i>').join('') + '</span><b>' + t + '</b></li>'; }).join('') + '</ul>';

function conseil(x) { // une ligne : quoi faire, avec la charge et d'où elle sort
  if (!x) return ''; const a = x.avant, vu = a ? 'le ' + court(a.date) + ' : ' + (a.s && !a.kg ? duree2(a.s) : a.nHaut + ' × ' + a.r + (a.kg ? ' à ' + kilos(a.kg, a.duo || x.duo) : '')) : '';
  const p = { monte: 'Tu as tenu ' + vu.replace(' : ', ' ') + ' : monte.', reps: maj(vu) + '. Gagne une répétition.', vite: maj(vu) + '. Même charge, plus vite.', pareil: 'Même charge que ' + vu + '.', estime: 'Calculé sur ton maximum estimé.', reprise: 'Reprise en douceur, dernière fois ' + vu + '.', chercher: '', nouveau: 'Nouveau pour toi : commence bas et peu.', duree: 'Un peu plus que la dernière fois.', pdc: '' }[x.pourquoi] || '';
  return { titre: x.nom, dose: x.series + ' × ' + (x.s ? x.s + ' s' : [...new Set(x.reps)].join(' à ')) + (x.uni ? ' par côté' : ''), charge: x.kg ? kilos(x.kg, x.duo) : '', raison: p };
}
function pistes(K) {
  const l = K.priorites(); if (!l.length) return '<p class="doux">Rien ne manque sur 4 semaines. Garde ce rythme.</p>';
  return l.map(P => { const c = conseil(P.propose); return '<article class="piste"><h3>' + P.nom + '</h3><p class="etat-l">' + icone(P.etat) + (P.n ? s_(P.n, 'séance') + ' en 4 semaines, vise ' + P.but + '.' : 'Rien en 4 semaines' + (P.leger.n ? ', ' + P.manqueTexte : '') + (P.jours == null ? '.' : '. Dernière fois il y a ' + P.jours + ' jours.')) + '</p>' +
    (P.limite ? '<p><b>En pause.</b> Tu ménages cette zone pour l\'instant.</p>' : '') + (c ? '<p><b>' + c.titre + ', ' + c.dose + (c.charge ? ', ' + c.charge : '') + '.</b> ' + c.raison + '</p>' : '') + '<details><summary>Pourquoi</summary><p>' + P.pourquoi + '</p><p class="doux preuve">' + (P.src.length ? P.niveau + ' : ' + lienSrc(P.src) : 'Repère de pratique, sans étude directe chez le triathlète') + '.</p></details></article>'; }).join('');
}
function delaisses(K) {
  const l = K.delaisses(), m = K.muscles(), eq = K.equilibre(), z = K.zones(), zt = z.lourd + z.moyen + z.leger, vides = Object.keys(m).filter(k => m[k] === 0 && !['tibial', 'avantbras', 'psoas', 'cou'].includes(k)).map(k => min(X.MUSCLES[k]));
  return (l.length ? '<ul class="laisse">' + l.map(x => '<li><button type="button" data-a="m-exo" data-v="' + x.cle + '"><b>' + x.nom + '</b><span>' + x.jours + ' jours</span></button></li>').join('') + '</ul><p class="doux">Faits au moins trois fois en six mois, plus rien depuis quatre semaines. Ce n\'est pas forcément un oubli.</p>' : '<p class="doux">Aucun exercice habituel n\'a disparu depuis quatre semaines.</p>') +
    '<h3 style="margin-top:26px">L\'équilibre</h3><dl class="paires">' + paire('Tirage', eq.tire, 'Poussée', eq.pousse) + paire('Ischios', eq.ischio, 'Quadriceps', eq.quad) + (zt ? '<div><dt>Séries lourdes</dt><dd><b>' + Math.round(100 * z.lourd / zt) + ' %</b><span>à 80 % du maximum ou plus, sur ' + zt + '</span></dd></div>' : '') + '</dl>' + (vides.length ? '<p class="doux">Aucune série en 4 semaines pour : ' + vides.join(', ') + '.</p>' : '');
}
const paire = (a, x, b, y) => { const t = x + y || 1; return '<div><dt>' + a + ' et ' + min(b) + '</dt><dd class="bal"><span class="barre"><i style="width:' + (100 * x / t).toFixed(0) + '%"></i></span><span><b>' + x + '</b> séries contre <b>' + y + '</b></span></dd></div>'; };

/* Douze semaines empilées. La légende et le tableau donnent les mêmes valeurs que les couleurs. */
function colonnes(K, n) {
  const W = K.semaines(n), max = Math.max(1, ...W.map(w => w.n));
  return '<div class="empile" role="group" aria-label="Séries par semaine">' + W.map(w => { const lib = 'Semaine du ' + jourMois(w.lundi) + ' : ' + (w.n ? s_(w.n, 'série') + ', ' + CAT.filter(([k]) => w.cat[k]).map(([k, t]) => w.cat[k] + ' ' + min(t)).join(', ') : w.seances.length ? 'séance sans détail' : 'pas de muscu');
    return '<button type="button" data-a="m-semaine" data-v="' + w.lundi + '" aria-label="' + esc(lib) + '" title="' + esc(lib) + '"><b>' + (w.n || (w.sans ? '?' : '')) + '</b><span class="pile2" style="height:' + (w.n / max * 100).toFixed(1) + '%">' + CAT.slice().reverse().filter(([k]) => w.cat[k]).map(([k]) => '<i class="k-' + k + '" style="flex-grow:' + w.cat[k] + '"></i>').join('') + '</span><small>' + court(w.lundi).replace('.', '') + '</small></button>'; }).join('') + '</div><div class="legende">' + CAT.map(([k, t]) => '<span><i class="k-' + k + '"></i>' + t + '</span>').join('') + '</div>';
}
function detailSemaine(K, l) {
  const w = K.semaines(12).find(x => x.lundi === l); if (!w) return ''; const c = CAT.filter(([k]) => w.cat[k]).map(([k, t]) => '<span><i class="k-' + k + '"></i>' + t + ' ' + w.cat[k] + '</span>').join('');
  return '<p><b>Semaine du ' + jourMois(w.lundi) + '.</b> ' + (w.seances.length ? w.seances.map(s => esc(s.nom.trim())).join(' ; ') + '.' : 'Pas de muscu.') + (w.sans ? ' ' + s_(w.sans, 'séance') + ' sans détail.' : '') + '</p>' + (c ? '<div class="legende">' + c + '</div>' : '');
}
/* Muscle par muscle : une case par semaine, plus foncée quand il y a plus de séries. */
function carte(K, n) {
  const W = K.semaines(n), ordre = ['quad', 'ischio', 'fessier', 'mollet', 'adducteur', 'abducteur', 'abdo', 'lombaire', 'dorsal', 'hautdos', 'pec', 'epaule', 'coiffe', 'biceps', 'triceps'], teinte = v => v <= 0 ? 0 : v < 3 ? 1 : v < 6 ? 2 : v < 10 ? 3 : 4;
  return '<div class="scroll"><table class="carte"><thead><tr><th scope="col">Séries par muscle</th>' + W.map(w => '<th scope="col">' + court(w.lundi).replace('.', '').replace(' ', '<br>') + '</th>').join('') + '</tr></thead><tbody>' + ordre.map(m => '<tr><th scope="row">' + X.MUSCLES[m] + '</th>' + W.map(w => { const v = w.muscles[m] || 0; return '<td class="t' + teinte(v) + '">' + (v ? nb(v, 1) : '') + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>';
}
function mouvements(K) {
  return K.principaux().map(x => { const t = TENDANCE[x.tendance], d = x.pleins[x.pleins.length - 1], p = x.pleins.filter(q => q.kg); return '<button class="mvt" type="button" data-a="m-exo" data-v="' + x.cle + '"><b>' + x.nom + '</b>' + mini(p) + '<span class="nb">' + kilos(d.kg, d.duo) + '<small> ' + d.nHaut + ' × ' + d.r + '</small></span><span class="etat-l">' + icone(t[0]) + maj(t[1]) + '</span></button>'; }).join('');
}
function mini(l) { // petite courbe des charges, sans axe : la valeur est écrite dessous
  const P = l.filter(p => M.ecartJours(p.date, l[l.length - 1].date) <= 182); if (P.length < 2) return '<svg class="mini" viewBox="0 0 160 44" aria-hidden="true"></svg>';
  const a = P[0].date, L = Math.max(1, M.ecartJours(a, P[P.length - 1].date)), lo = Math.min(...P.map(p => p.kg)), hi = Math.max(...P.map(p => p.kg)), xy = P.map(p => [r1(5 + 150 * M.ecartJours(a, p.date) / L), r1(38 - 32 * (hi > lo ? (p.kg - lo) / (hi - lo) : 0.5))]);
  return '<svg class="mini" viewBox="0 0 160 44" preserveAspectRatio="none" aria-hidden="true"><path d="M' + xy.map(p => p.join(' ')).join('L') + '"/></svg>';
}

/* ───────── Prochaine séance ───────── */
/* o.pret : les exercices écrits dans le plan. Sinon o.P, une proposition tirée du bilan, où chaque exercice se retire d'une touche. */
function prochaine(K, o) {
  const pl = o.plan, pret = o.pret, P = o.P, f = P.focus, c = o.consignes; let part = '';
  const jour = pl ? (pl.date === K.auj ? 'Aujourd\'hui' : pl.date === C.decaler(K.auj, 1) ? 'Demain' : maj(jourCourt(pl.date))) + (pl.debut > 0 ? ' à ' + racine.Calcul.heure(pl.debut) : '') + ', ' + duree(pl.min) + '.' : '', titre = p => { const x = part !== p ? '<li class="part">' + p + '</li>' : ''; part = p; return x; };
  return '<h2>' + (pl ? esc(pl.nom) : 'Une idée pour ta prochaine séance') + '</h2>' + (pl ? '<p>' + jour + (pret ? '' : ' Ton plan ne dit pas quels exercices : en voici, d\'après ton bilan.') + '</p>' : '') +
    (c.phrases.length ? '<div class="alerte"><p><b>Ton plan passe d\'abord.</b> ' + c.phrases.map(t => '« ' + esc(t) + ' »').join(' ') + '</p></div>' : '') +
    (o.zones.length && !pret ? '<p>' + (o.zoneAuto ? 'D\'après ton plan, à ménager : ' : 'À ménager : ') + o.zones.map(z => M.ZONES[z]).join(' et ') + '. Les exercices qui chargent ' + (o.zones.length > 1 ? 'ces zones' : 'cette zone') + ' sont écartés. <a href="#profil">Changer</a></p>' : '') +
    (pret ? '<ol class="propose">' + pret.map(x => titre(PARTIES[x.partie] || 'Force') + '<li><div><b>' + esc(E[x.cle].nom) + '</b></div><span class="dose">' + (x.sets.some(y => y.r || y.s) ? series(x.sets, x.duo) + (E[x.cle].u ? ' par côté' : '') : '') + '</span></li>').join('') + '</ol>'
      : '<div class="puces" role="group" aria-label="Type de séance">' + Object.entries(FOCUS).map(([k, t]) => '<button class="puce" type="button" data-a="m-focus" data-v="' + k + '" aria-pressed="' + (k === f) + '">' + t + '</button>').join('') + '</div><p class="doux">' + s_(P.l.length, 'exercice') + ', ' + s_(P.l.reduce((a, x) => a + x.series, 0), 'série') + '. La croix en retire un.</p><ol class="propose">' + P.l.map(x => { const q = conseil(x); return titre(x.partie) + '<li class="otable"><div><b>' + q.titre + '</b>' + (q.raison ? '<p class="doux">' + q.raison + '</p>' : '') + '</div><span class="dose">' + q.dose + (q.charge ? '<b>' + q.charge + '</b>' : '') + '</span><button type="button" class="ote" data-a="m-p-oter" data-v="' + x.cle + '" aria-label="Retirer ' + esc(q.titre) + '">' + croix + '</button></li>'; }).join('') + '</ol><p class="doux" style="max-width:68ch">Garde 2 à 3 répétitions en réserve sur la force. Une douleur pendant un exercice : arrête-le, et parles-en à ton kiné ou à ton médecin.</p>') +
    '<div class="rang"><button class="btn" type="button" data-a="m-noter" data-v="' + (pret ? 'plan' : 'fuel') + '">Noter à partir d\'elle</button><button class="btn creux" type="button" data-a="m-copier" data-v="' + (pret ? 'plan' : f) + '">Copier</button>' + (!pret && P.otes.length ? '<button class="btn creux" type="button" data-a="m-p-remettre">' + (P.otes.length > 1 ? 'Remettre les ' + P.otes.length + ' retirés' : 'Remettre ' + min(E[P.otes[0]].nom)) + '</button>' : '') + '</div>';
}

/* ───────── Séances ───────── */
function exosDe(s, K) {
  let part = null; const R = K.resume(s), L = s.exos.filter(x => M.valable(x)); if (!L.length) return '<p class="doux">' + racine.Donnees.SRC.muscu + ' n\'a pas les séries de cette séance.</p>';
  return L.filter(x => x.partie !== 'prep').map(x => { const t = x.partie !== part ? '<h4>' + (PARTIES[x.partie] || 'Séance') + '</h4>' : ''; part = x.partie; return t + '<p class="exo"><button type="button" data-a="m-exo" data-v="' + x.cle + '">' + esc(E[x.cle].nom) + '</button><span>' + series(x.sets, x.duo) + (x.rir != null ? ', ' + nb(x.rir, 1) + ' en réserve' : '') + (x.doute ? ' <em class="estime">charge à vérifier</em>' : '') + '</span></p>'; }).join('') +
    (R.prep.length ? '<p class="doux" style="margin-top:10px">Préparation : ' + R.prep.map(x => min(E[x.cle].nom)).join(', ') + '.</p>' : '') +
    (R.oublis.length ? '<p class="doux">Dans tes notes, absent des séries : ' + R.oublis.map(x => min(E[x.cle].nom) + ' ' + series(x.sets, x.duo)).join(' ; ') + '.</p>' : '') + (s.source === 'notes' ? '<p class="doux">Lu dans tes notes.</p>' : s.source === 'toi' ? '<p class="doux">Noté par toi.</p>' : '');
}
function listeSeances(K, ouvertes, n) {
  let mois = ''; const l = K.seances.slice().reverse();
  return l.slice(0, n).map(s => { const m = jourDe(s.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), t = m !== mois ? '<h2 class="mois">' + maj(m) + '</h2>' : ''; mois = m; const R = K.resume(s), id = esc(s.id);
    return t + '<details class="fiche"' + (ouvertes.has(s.id) ? ' open' : '') + ' data-id="' + id + '"><summary><span class="rond">' + picto('muscu', 24) + '</span><span class="qui"><b>' + esc(s.nom.trim()) + '</b><span>' + maj(jourCourt(s.date)) + ', ' + duree(s.min) + (R.n ? ' · ' + FOCUS[R.focus] + ' · ' + s_(R.n, 'série') : ' · sans détail') + (s.attente ? ' · attend ta montre' : '') + '</span></span>' + (R.douteux ? '<span class="estime">' + R.douteux + ' à vérifier</span>' : '') + '</summary><div class="dedans">' + (ouvertes.has(s.id) ? exosDe(s, K) + (racine.Donnees.SRC.etatMuscu ? racine.Donnees.SRC.etatMuscu(s) : '') + '<div class="rang" style="margin:8px 0 0 -12px"><button class="btn fin" type="button" data-a="m-corriger" data-id="' + id + '">' + (R.n ? 'Corriger' : 'Noter mes séries') + '</button>' + (R.n ? '<button class="btn fin" type="button" data-a="m-copier-faite" data-id="' + id + '">Copier pour Strava</button>' : '') + (s.attente ? () => '' : racine.Donnees.SRC.lien || (i => '<a class="btn fin" href="https://www.strava.com/activities/' + i + '" rel="noopener">Voir dans Strava</a>'))(id) + '</div>' : '') + '</div></details>'; }).join('') + (l.length > n ? '<button class="btn creux" type="button" data-a="m-plus" style="margin-top:18px">Voir plus ancien</button>' : '');
}

/* ───────── Exercices ───────── */
const PLAGES = [[1, 5, '1 à 5 répétitions'], [6, 8, '6 à 8'], [9, 99, '9 et plus']], VUES = { charge: 'Charge', rm: 'Maximum estimé', reps: 'Répétitions', vol: 'Volume' };
function choixExo(K, cle, filtre) {
  const q = X.plat(filtre || ''), l = K.exos().filter(x => !q || q.split(' ').every(m => X.plat(x.nom).includes(m)));
  return l.slice(0, q ? 12 : 9).map(x => '<button class="puce" type="button" data-a="m-exo" data-v="' + x.cle + '" aria-pressed="' + (x.cle === cle) + '">' + x.nom + '</button>').join('') || '<p>Aucun exercice de ce nom dans tes séances.</p>';
}
function entete(x) {
  const duo = x.der.duo, l = [], R = Object.entries(x.rec), top = R.length ? R.reduce((a, b) => b[1].kg > a[1].kg || (b[1].kg === a[1].kg && +b[0] > +a[0]) ? b : a) : null, d = x.pleins.length ? x.pleins[x.pleins.length - 1] : x.der, m = (v, t) => '<div><span class="chiffre">' + v + '</span><p>' + t + '</p></div>';
  l.push(m(d.kg ? kilos(d.kg, duo) : d.s && !d.reps ? duree2(d.s) : d.n + ' × ' + (d.r || Math.max(0, ...d.sets.map(y => y.r || 0))), 'dernière fois, ' + (d.kg ? d.nHaut + ' × ' + d.r + ' ' : '') + 'le ' + jourMois(d.date) + (d.explo && d.genre === 'force' ? ', en explosif' : '')));
  if (top) l.push(m(kilos(top[1].kg, duo), 'ton record, ' + s_(+top[0], 'répétition') + ', le ' + jourDe(top[1].date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + (top[1].notes ? ', lu dans tes notes' : '')));
  if (x.rm) l.push(m(nb(x.rm[0]) + ' à ' + nb(x.rm[1]) + '<small> kg</small>', 'de maximum estimé sur une répétition, d\'après ta meilleure série de six mois'));
  const t = TENDANCE[x.tendance]; l.push('<div><span class="chiffre mot">' + icone(t[0]).replace(/width="17" height="17"/, 'width="26" height="26"') + maj(t[1]) + '</span><p>' + ({ monte: 'Tes 6 dernières semaines battent les précédentes' + (x.gain ? ' de ' + nb(100 * x.gain) + ' %' : '') + '.', plafonne: 'Pas mieux depuis 6 semaines, malgré ' + x.n42 + ' passages. Ajoute une série, change les répétitions, ou laisse passer un gros bloc.', stable: 'Même niveau qu\'avant, avec peu de passages.', pause: x.jours + ' jours sans le faire.', debut: 'Il faut au moins trois passages pour juger.' }[x.tendance]) + '</p></div>');
  return l.join('');
}
/* Points à tracer selon la vue choisie. */
function tracer(x, vue, depuis) {
  const P = x.l.filter(p => p.date >= depuis), lib = p => court(p.date) + ' : ' + series(p.sets, p.duo) + (p.explo && p.genre === 'force' ? ', explosif' : ''), pt = (p, y, o) => ({ date: p.date, y, lib: lib(p), creux: (p.explo && x.e.genre === 'force') || p.leger, ...o });
  if (vue === 'rm') return { unite: 'kg', creux: 'séance légère, à part', S: [{ nom: 'Maximum estimé', k: 1, l: P.filter(p => p.rm).map(p => pt(p, (p.rm[0] + p.rm[1]) / 2, { bas: p.rm[0], haut: p.rm[1], creux: !p.lourd, lib: court(p.date) + ' : ' + nb(p.rm[0]) + ' à ' + nb(p.rm[1]) + ' kg, d\'après ' + series(p.sets, p.duo) })) }] };
  if (vue === 'vol') return { unite: 'kg', barres: true, S: [{ nom: 'Volume', k: 1, l: P.filter(p => p.vol).map(p => pt(p, p.vol, { lib: court(p.date) + ' : ' + nb(p.vol) + ' kg soulevés, ' + series(p.sets, p.duo) })) }] };
  if (vue === 'reps') return x.mesure === 'duree' ? { unite: 's', S: [{ nom: 'Durée', k: 1, l: P.filter(p => p.s).map(p => pt(p, p.s)) }] } : { unite: 'répétitions', barres: true, S: [{ nom: 'Répétitions de travail', k: 1, l: P.filter(p => p.reps).map(p => pt(p, p.reps, { lib: court(p.date) + ' : ' + p.reps + ' répétitions, ' + series(p.sets, p.duo) })) }] };
  const S = PLAGES.map(([a, b, t], i) => ({ nom: t, k: i + 1, l: P.filter(p => p.kg && p.r >= a && p.r <= b).map(p => pt(p, p.kg)) })).filter(s => s.l.length); return { unite: 'kg', S };
}
/* Courbe dans le temps, lisible au doigt, à la souris et au clavier. */
function courbe(fig, T, duo) {
  const svg = fig.querySelector('svg'), leg = fig.querySelector('.lecture'), w = Math.max(280, Math.round(svg.clientWidth || fig.clientWidth || 340)), H = w < 520 ? 250 : 300, g = 40, d = 14, h = 14, b = 30, tous = T.S.flatMap(s => s.l.map(p => ({ ...p, s }))).sort((p, q) => p.date < q.date ? -1 : 1);
  fig.querySelector('.legende').innerHTML = T.S.length > 1 || tous.some(p => p.creux) ? T.S.filter(() => T.S.length > 1).map(s => '<span><svg width="16" height="14" viewBox="-8 -7 16 14" aria-hidden="true">' + marque(0, 0, s.k, false) + '</svg>' + s.nom + '</span>').join('') + (tous.some(p => p.creux) ? '<span><svg width="16" height="14" viewBox="-8 -7 16 14" aria-hidden="true">' + marque(0, 0, 1, true) + '</svg>' + (T.creux || 'explosif ou léger, à part') + '</span>' : '') : '';
  if (!tous.length) { svg.setAttribute('height', 90); svg.setAttribute('viewBox', '0 0 ' + w + ' 90'); svg.innerHTML = '<text class="axe" x="' + w / 2 + '" y="48" text-anchor="middle">Rien à tracer sur cette période</text>'; leg.textContent = ''; return; }
  const v = tous.flatMap(p => [p.bas ?? p.y, p.haut ?? p.y]), M0 = Math.max(...v), m0 = T.barres ? 0 : Math.min(...v), pas = joli((M0 - m0) / 3 || M0 / 3 || 1), y0 = T.barres ? 0 : Math.max(0, Math.floor((m0 - pas * 0.3) / pas) * pas), y1 = Math.ceil((M0 + pas * 0.15) / pas) * pas;
  const a = tous[0].date, z = tous[tous.length - 1].date, L = Math.max(21, M.ecartJours(a, z)), n0 = new Set(tous.map(p => p.date)).size, Xp = j => n0 === 1 ? g + (w - g - d) / 2 : g + 8 + (w - g - d - 16) * M.ecartJours(a, j) / L, Y = y => h + (H - h - b) * (1 - (y - y0) / (y1 - y0 || 1));
  let s = ''; for (let y = y0; y <= y1 + 1e-9; y += pas) s += '<line class="grille" x1="' + g + '" x2="' + (w - d) + '" y1="' + r1(Y(y)) + '" y2="' + r1(Y(y)) + '"/><text class="axe" x="' + (g - 8) + '" y="' + r1(Y(y) + 4.5) + '" text-anchor="end">' + nb(y, pas < 1 ? 1 : 0) + '</text>';
  const N = Math.min(w < 520 ? 3 : 5, L >= 60 ? 9 : 3); for (let i = 0; i <= N; i++) { const j = C.decaler(a, Math.round(L * i / N)); s += '<text class="axe" x="' + r1(Xp(j)) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : i === N ? 'end' : 'middle') + '">' + court(j).replace('.', '') + '</text>'; }
  const fines = Math.max(4, Math.min(22, (w - g - d) / Math.max(4, L / 3.2)));
  for (const S of T.S) {
    const l = S.l; if (T.barres) { for (const p of l) { const x = Xp(p.date), y = Y(p.y); s += '<path class="b" d="M' + r1(x - fines / 2) + ' ' + r1(Y(0)) + 'V' + r1(y + 3) + 'q0 -3 3 -3h' + r1(Math.max(0, fines - 6)) + 'q3 0 3 3V' + r1(Y(0)) + 'z"/>'; } continue; }
    const pl = l.filter(p => !p.creux); if (pl.some(p => p.bas)) s += '<path class="etendue" d="M' + pl.map(p => r1(Xp(p.date)) + ' ' + r1(Y(p.haut))).join('L') + 'L' + pl.slice().reverse().map(p => r1(Xp(p.date)) + ' ' + r1(Y(p.bas))).join('L') + 'Z"/>';
    if (pl.length > 1) s += '<path class="l k' + S.k + '" d="M' + pl.map(p => r1(Xp(p.date)) + ' ' + r1(Y(p.y))).join('L') + '"/>'; s += l.map(p => marque(r1(Xp(p.date)), r1(Y(p.y)), S.k, p.creux)).join('');
  }
  s += '<g class="vise" visibility="hidden"><line y1="' + h + '" y2="' + (H - b) + '"/></g><rect class="prise" x="0" y="0" width="' + w + '" height="' + H + '"/>';
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + H); svg.setAttribute('height', H); svg.innerHTML = s;
  const jours = [...new Set(tous.map(p => p.date))], vis = svg.querySelector('.vise'); let i = jours.length - 1;
  const lire = (k, voir) => { i = Math.max(0, Math.min(jours.length - 1, k)); const l = tous.filter(p => p.date === jours[i]); leg.textContent = [...new Set(l.map(p => p.lib))].join(' ; ') + (voir ? '' : ' (dernière séance)'); vis.setAttribute('visibility', voir ? 'visible' : 'hidden'); const x = r1(Xp(jours[i])), li = vis.querySelector('line'); li.setAttribute('x1', x); li.setAttribute('x2', x); };
  lire(i, false); const pointe = e => { const B = svg.getBoundingClientRect(), x = (e.clientX - B.left) * w / B.width; let k = 0; jours.forEach((j, q) => { if (Math.abs(Xp(j) - x) < Math.abs(Xp(jours[k]) - x)) k = q; }); lire(k, true); };
  svg.onpointermove = pointe; svg.onpointerdown = pointe; svg.onpointerleave = () => lire(jours.length - 1, false); svg.onfocus = () => lire(i, true); svg.onblur = svg.onpointerleave;
  svg.onkeydown = e => { const q = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (q) { e.preventDefault(); lire(i + q, true); } };
}
const joli = x => { const p = Math.pow(10, Math.floor(Math.log10(x))), q = x / p; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * p; };
const marque = (x, y, k, creux) => { const c = 'class="m k' + k + (creux ? ' creux' : '') + '"'; return k === 2 ? '<rect ' + c + ' x="' + r1(x - 4.2) + '" y="' + r1(y - 4.2) + '" width="8.4" height="8.4" rx="1.5"/>' : k === 3 ? '<path ' + c + ' d="M' + x + ' ' + r1(y - 5.4) + 'l5.2 9h-10.4z"/>' : '<circle ' + c + ' cx="' + x + '" cy="' + y + '" r="4.6"/>'; };

/* Record à chaque nombre de répétitions, avec ce que le maximum estimé laisse attendre. */
function records(x) {
  const R = x.rec, k = Object.keys(R).map(Number); if (!k.length) return ''; const max = Math.max(...k.map(r => R[r].kg), x.rm ? x.rm[1] : 0), duo = x.der.duo, n = Math.max(...k), l = [];
  for (let r = 1; r <= n; r++) { const v = R[r], att = x.rm ? M.pct(r, x.T) / 100 : null, a = att ? [x.rm[0] * att, x.rm[1] * att] : null, neuf = r === n || !R[r + 1] || R[r + 1].kg !== v.kg; l.push('<li' + (neuf ? '' : ' class="pale"') + ' title="' + esc(r + ' répétitions : ' + kilos(v.kg, duo) + ', le ' + jourMois(v.date)) + '"><b>' + nb(v.kg, 1) + '</b><span class="tour"><i style="height:' + (100 * v.kg / max).toFixed(1) + '%"></i>' + (a ? '<u style="bottom:' + (100 * a[0] / max).toFixed(1) + '%;height:' + (100 * (a[1] - a[0]) / max).toFixed(1) + '%"></u>' : '') + '</span><small>' + r + '</small></li>'); }
  return '<ol class="tours">' + l.join('') + '</ol><p class="doux">Répétitions en bas, kilos' + (duo ? ', les deux haltères ensemble,' : '') + ' en haut.' + (x.rm ? ' Le cadre montre ce que ton maximum estimé laisse attendre : au-dessus de la barre, tu as de la marge à ce nombre de répétitions.' : '') + '</p>';
}
function historique(x) { return '<table class="histo"><thead><tr><th>Date</th><th>Séries</th><th>Séance</th></tr></thead><tbody>' + x.l.slice().reverse().slice(0, 40).map(p => '<tr><td>' + jourDe(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' }) + '</td><td>' + series(p.sets, p.duo) + (p.explo && x.e.genre === 'force' ? ' <span class="doux">explosif</span>' : '') + '</td><td>' + esc(p.seance.trim()) + '</td></tr>').join('') + '</tbody></table>'; }

/* Ce que dit la muscu dans la journée de nutrition : une ligne, avec les séries les plus lourdes. */
const lourdes = x => { const W = M.travail(x), h = Math.max(0, ...W.map(y => y.kg || 0)); return W.filter(y => (y.kg || 0) === h); };
function ligneJour(K, s) { const R = K.resume(s); if (!R.n) return ''; const top = R.exos.filter(x => x.partie === 'force' && x.sets.some(y => y.kg)).slice(0, 3); return FOCUS[R.focus] + ', ' + s_(R.n, 'série') + (top.length ? ' : ' + top.map(x => min(E[x.cle].nom) + ' ' + series(lourdes(x), x.duo)).join(', ') : '') + '.'; }

racine.MuscuVues = { croix, court, phrase, reperes, pistes, delaisses, colonnes, detailSemaine, carte, mouvements, prochaine, listeSeances, choixExo, entete, tracer, courbe, records, historique, series, kilos, ligneJour, FOCUS, PARTIES, VUES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
