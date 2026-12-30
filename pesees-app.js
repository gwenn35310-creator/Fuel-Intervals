/* pesees-app.js : la fenêtre « Ton poids » (au réveil, avant et après chaque séance du jour) et la courbe de son évolution. */
(function (racine) {
'use strict';
const P = racine.Pesees, V = racine.Vues, M = racine.Moteur, C = racine.Coros, Pr = racine.Preuves, { esc } = racine.Graphes, { heure } = racine.Calcul;
const nombre = v => { const x = parseFloat(String(v || '').replace(',', '.')); return isFinite(x) && x > 0 ? x : null; }, ecrit = x => x > 0 ? String(x).replace('.', ',') : '';
/* « 725 » tapé sans virgule : 72,5. poids : le sien, pour choisir. */
const kilos = (v, poids) => { let x = nombre(v); if (x && x > 250 && x < 2500 && (!poids || Math.abs(x / 10 / poids - 1) < 0.2)) x = x / 10; return x && x >= 30 && x <= 250 ? Math.round(x * 100) / 100 : null; };

/* Une de ses boissons qui a du sel : au moins 400 mg de sodium par litre. */
const salee = l => { const x = (l || []).find(b => { const v = racine.Boissons.volume(b.items); return v >= 300 && b.items.reduce((a, i) => a + (+i.Na || 0), 0) / v >= 0.4; }); return x ? racine.Boissons.nom(x.items) : ''; };
/* Le résultat d'une pesée, dit sur la carte de la séance et dans la fenêtre. */
const resultat = (b, o) => P.dire(b, o).map((t, n) => '<p' + (n > 1 ? ' class="doux"' : '') + '>' + (n ? '' : '<b>Pesée :</b> ') + esc(t) + '</p>').join('');

/* ───────── Courbe : la moyenne sur 7 jours en trait, chaque pesée en point ───────── */
function courbe(l, auj, jours = 42) {
  const J0 = C.decaler(auj, -jours), pts = l.filter(x => x.j > J0 && x.j <= auj).reverse(); if (pts.length < 2) return '';
  const n = d => Math.round((Date.parse(d + 'T12:00Z') - Date.parse(J0 + 'T12:00Z')) / 864e5), moy = pts.map(p => ({ j: p.j, kg: P.moyenne(l, p.j) })), v = pts.concat(moy).map(p => p.kg), lo = Math.floor(Math.min(...v) - 0.3), hi = Math.ceil(Math.max(...v) + 0.3), W = 340, H = 150, g = 34, d = 12, h = 10, b = 22, debut = Math.max(0, n(pts[0].j) - 2), X = p => g + (n(p.j) - debut) / Math.max(1, jours - debut) * (W - g - d), Y = kg => h + (hi - kg) / (hi - lo) * (H - h - b);
  const pas = hi - lo > 6 ? 2 : 1, traits = []; for (let k = lo; k <= hi; k += pas) traits.push('<line x1="' + g + '" x2="' + (W - d) + '" y1="' + Y(k).toFixed(1) + '" y2="' + Y(k).toFixed(1) + '" class="g"/><text x="' + (g - 6) + '" y="' + (Y(k) + 4).toFixed(1) + '" text-anchor="end">' + k + '</text>'); const dit = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), z = pts[pts.length - 1];
  return '<figure class="poids"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Ton poids du ' + dit(pts[0].j) + ' au ' + dit(z.j) + ' : de ' + P.kg(pts[0].kg) + ' à ' + P.kg(z.kg) + ' kg. Le détail est dessous." data-poids>' + traits.join('') + '<path class="m" d="' + moy.map((p, i) => (i ? 'L' : 'M') + X(p).toFixed(1) + ' ' + Y(p.kg).toFixed(1)).join('') + '"/>' + pts.map(p => '<circle class="p' + (p === z ? ' z' : '') + '" cx="' + X(p).toFixed(1) + '" cy="' + Y(p.kg).toFixed(1) + '" r="' + (p === z ? 4.5 : 3) + '" data-t="' + esc(dit(p.j) + ' : ' + P.kg(p.kg) + ' kg') + '"/>').join('') +
    '<text x="' + X(pts[0]).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="start">' + dit(pts[0].j) + '</text><text x="' + (W - d) + '" y="' + (H - 5) + '" text-anchor="end">' + (z.j === auj ? 'aujourd\'hui' : dit(auj)) + '</text></svg><figcaption class="doux" data-dit>Points : tes pesées. Trait : la moyenne sur 7 jours.</figcaption></figure>';
}
/* Le bloc de la page Semaine. */
function bloc(K, auj) {
  const l = K.suivi.slice(0, 60), t = P.tendance(l, auj), noter = '<button class="btn creux" type="button" data-a="poids">Noter mon poids</button>'; if (!t) return '<p style="max-width:62ch">Note ton poids au réveil, deux ou trois fois par semaine : tu verras ici s\'il bouge.</p>' + noter;
  const sens = t.mois == null ? '' : Math.abs(t.mois) < 0.4 ? ' C\'est stable depuis un mois.' : ' C\'est ' + P.kg(Math.abs(t.mois)) + ' kg de ' + (t.mois > 0 ? 'plus' : 'moins') + ' qu\'il y a un mois.', M0 = K.mesures().slice(0, 4);
  return '<p style="max-width:62ch"><b>' + P.kg(t.moyenne) + ' kg</b> en moyenne sur 7 jours.' + sens + '</p>' + courbe(l, auj) + '<p class="doux" style="max-width:62ch">D\'un matin à l\'autre, jusqu\'à ' + P.kg(t.moyenne * 0.007) + ' kg d\'écart ne veut rien dire (' + Pr.cite('racinais15') + ').</p>' +
    (M0.length ? '<p class="petit-titre" style="margin-top:14px">Ta sueur, mesurée</p><ul class="liste-p">' + M0.map(m => '<li><span>' + esc(V.maj(V.jourCourt(m.date)) + (m.nom ? ', ' + m.nom : '') + (m.chaleur ? ', à la chaleur' : '')) + '</span><b>' + P.kg(m.lh) + ' L/h</b></li>').join('') + '</ul>' : '') + '<div class="rang" style="margin-top:12px">' + noter + '</div>' +
    '<details class="poids-l"><summary>Toutes tes pesées au réveil</summary><ul class="liste-p">' + l.slice(0, 30).map(x => '<li><span>' + esc(V.maj(V.jourCourt(x.j))) + '</span><b>' + P.kg(x.kg) + ' kg</b>' + (x.toi ? '<button class="btn fin" type="button" data-a="poids" data-v="' + x.j + '">Corriger</button>' : '<span class="doux">montre</span>') + '</li>').join('') + '</ul></details>';
}

/* o : { $, etat, ui, K, noterJour, completer, bulle, fermer, boissons } */
function creer(o) {
  const { $, etat } = o; let date = null, vise = null;
  const jour = () => o.K().jour(date), lignes = () => jour().seances.filter(s => s.statut === 'faite' || date === etat.auj), champ = (id, t, v, plus = '') => '<div class="champ"><label for="' + id + '">' + t + '</label><span class="qte"><input id="' + id + '" inputmode="decimal" autocomplete="off" value="' + ecrit(v) + '"' + plus + '><span>kg</span></span></div>';
  function ouvrir(d, id = null) {
    date = d || o.ui().date; if (date > etat.auj) date = etat.auj; vise = id; const J = jour(), S = lignes(); $('dp-titre').textContent = 'Ton poids' + (date === etat.auj ? '' : ', ' + V.jourCourt(date));
    /* Une séance finie depuis moins de quatre heures passe devant : c'est elle qu'on vient peser, pas le réveil. */
    const fini = s => date === etat.auj && s.statut === 'faite' && etat.now - s.fin < 240, tot = S.some(fini), matin = '<div class="pesee">' + champ('dp-matin', date === etat.auj ? 'Ce matin, au réveil' : 'Au réveil', J.poids, ' placeholder="' + P.kg(o.K().q.poids) + '"') + '</div>';
    $('dp-corps').innerHTML = (tot ? '' : matin) + S.map((s, n) => [s, n]).sort(([a], [b]) => fini(b) - fini(a) || (fini(a) ? b.fin - a.fin : 0)).map(([s, n]) => { const p = s.pesee || {}, bu = s.luPendant ? Math.round(s.luPendant.repas.flatMap(r => r.items).reduce((a, i) => a + M.aBoire(i), 0)) : 0;
      return '<section class="pesee" id="dp-s' + n + '" data-id="' + esc(s.id) + '"><h3>' + esc(s.nom) + '<span>' + heure(s.debut) + '</span></h3><div class="deux-c">' + champ('dp-av' + n, 'Avant', p.avant) + champ('dp-ap' + n, 'Après', p.apres) + '</div><div class="deux-c"><div class="champ"><label for="dp-bu' + n + '">Bu pendant</label><span class="qte"><input id="dp-bu' + n + '" inputmode="numeric" autocomplete="off" value="' + (p.bu > 0 ? p.bu : '') + '" placeholder="' + bu + '"><span>ml</span></span></div><label class="coche"><input type="checkbox" id="dp-ch' + n + '"' + (s.chaleur ? ' checked' : '') + '> À la chaleur</label></div><div class="conseils" id="dp-r' + n + '" role="status"></div></section>'; }).join('') + (tot ? matin : '') + (S.length ? '' : '<p class="doux">Aucune séance ce jour-là.</p>') + '<p class="info" style="margin-top:12px">Sans vêtements, sueur essuyée, et après être passé aux toilettes. Pas besoin de le faire à chaque séance.</p>' + Pr.pourquoiPesee();
    calculer(); if (!$('d-poids').open) $('d-poids').showModal(); const k = S.findIndex(s => s.id === id); $('d-poids').querySelector('.d-corps').scrollTop = 0; if (k >= 0) $('dp-s' + k).scrollIntoView({ block: 'nearest' }); $('dp-info').textContent = '';
  }
  /* Ce qui est écrit dans la fenêtre, appliqué aux séances du jour. */
  function lire() {
    const poids = o.K().q.poids, S = lignes(), v = id => $(id) ? $(id).value.trim() : '', faux = []; const kg = (id, nom) => { const t = v(id); if (!t) return null; const x = kilos(t, poids); if (!x) faux.push(nom); return x; };
    const matin = kg('dp-matin', 'au réveil'), l = S.map((s, n) => { const avant = kg('dp-av' + n, 'avant ' + s.nom), apres = kg('dp-ap' + n, 'après ' + s.nom), bu = nombre(v('dp-bu' + n)), garde = s.pesee && s.pesee.perte && !apres ? { perte: s.pesee.perte } : {}, y = { ...garde, ...(avant ? { avant } : {}), ...(apres ? { apres } : {}), ...(bu ? { bu: Math.round(bu <= 12 && !Number.isInteger(bu) || bu < 5 ? bu * 1000 : bu) } : {}) }; return { s, pesee: Object.keys(y).length ? y : null, chaleur: !!($('dp-ch' + n) && $('dp-ch' + n).checked) }; }); return { matin, l, faux };
  }
  const bilansDe = (r, J = jour()) => P.bilans(J.seances.map(s => { const x = r.l.find(y => y.s.id === s.id); return x ? { ...s, pesee: x.pesee, chaleur: x.chaleur } : s; }), { matin: r.matin, repas: o.K().repasDe(J.date), now: J.auj ? etat.now : 1e9 });
  function calculer() { const r = lire(), B = bilansDe(r), sel = salee(o.boissons(date)); r.l.forEach((x, n) => { const b = B.find(y => y.id === x.s.id), z = $('dp-r' + n); if (z) z.innerHTML = b ? resultat(b, { salee: sel, passe: date < etat.auj }) : ''; }); }
  /* La pesée, avec ce qu'elle mesure : la prédiction de la même séance, sans correction, sert de repère. */
  function complete(s, pesee, chaleur, b) { if (!pesee) return null; const q = o.K().q, m = b && s.a && s.min > 0 ? P.mesure(b, s, M.eauHeure(s.a.kcal / s.min, { ...q, brut: true, sudation: null }, { ...s, chaleur }).sueur) : null, { avant, apres, bu, perte } = pesee; return { ...(avant ? { avant } : {}), ...(apres ? { apres } : {}), ...(bu ? { bu } : {}), ...(perte ? { perte } : {}), ...(m ? { ...m, nom: s.nom, sport: s.sport } : {}) }; }
  async function enregistrer() {
    const r = lire(); if (r.faux.length) { $('dp-info').textContent = 'Je ne comprends pas le poids ' + r.faux[0] + '. Écris-le comme 72,5.'; return; }
    const J = jour(), B = bilansDe(r), D = [], suivre = async f => { const d = await f; if (d) D.push(d); return d; }; let n = 0;
    if ((J.poids || null) !== r.matin) { if (!await suivre(o.noterJour(date, { poids: r.matin }))) return; n++; }
    for (const x of r.l) { const b = B.find(y => y.id === x.s.id), p = complete(x.s, x.pesee, x.chaleur, b); if (JSON.stringify(p) === JSON.stringify(x.s.pesee) && x.chaleur === !!x.s.chaleur) continue; if (!p && !x.s.pesee && x.chaleur === !!x.s.chaleur) continue; if (!await suivre(o.completer(x.s.id, { pesee: p, chaleur: x.chaleur }, date))) return; n++; }
    o.fermer(); if (!n) return; const b = B[B.length - 1]; o.bulle(b && b.boire ? '−' + P.kg(b.perte) + ' kg : bois environ ' + String(Math.round(b.boire / 100) / 10).replace('.', ',') + ' L' : r.matin ? P.kg(r.matin) + ' kg notés' : 'Pesée enregistrée', async () => { for (const f of D.reverse()) await f(); });
  }
  return { ouvrir, enregistrer, calculer, complete, salee: d => salee(o.boissons(d)) };
}
/* Toucher la courbe dit la pesée la plus proche. */
function montrer(ev) { const s = ev.target.closest && ev.target.closest('svg[data-poids]'); if (!s) return; const r = s.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * s.viewBox.baseVal.width, l = [...s.querySelectorAll('circle')]; let m = l[0]; for (const c of l) if (Math.abs(c.cx.baseVal.value - x) < Math.abs(m.cx.baseVal.value - x)) m = c; for (const c of l) c.classList.toggle('vu', c === m); const f = s.parentNode.querySelector('[data-dit]'); if (f && m) f.textContent = m.dataset.t; }

racine.PeseesApp = { creer, courbe, bloc, resultat, salee, kilos, montrer };
})(typeof globalThis !== 'undefined' ? globalThis : window);
