/* graphes.js : la cuve (réservoir de glycogène sur 24 h) et les colonnes de la semaine.
   Le dessin est refait à la largeur réelle de l'élément ; aucune bibliothèque. */
(function (racine) {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { heure } = racine.Calcul, borne = racine.Moteur.borne, r1 = x => Math.round(x * 10) / 10;

/* Pictogrammes, trait de 1,6 px dans une boîte de 24. */
const PICTO = {
  course: '<path d="M3 15.5v-5.2c1.4.9 2.9.6 3.8-.9l3.4 3.2c1.6 1.4 3.6 2 5.8 2.3 2.6.3 4.6 1 5 3.1H4.5A1.5 1.5 0 0 1 3 16.5z"/><path d="M10.6 10.6l-1.8 1.7M12.9 12.4l-1.5 1.7M3 18h18"/>',
  velo: '<circle cx="5.8" cy="15.5" r="3.8"/><circle cx="18.2" cy="15.5" r="3.8"/><path d="M5.8 15.5l3.4-7h6l3 7M9.2 8.5l3 7h-6.4M12.2 15.5l3-7M15.2 8.5l-.8-2.6h2.4M7.8 7.4h3"/>',
  natation: '<circle cx="17.4" cy="8.2" r="2.1"/><path d="M4 13.2l5.6-4.6 5 4.2M2.5 16.2c1.6-1.3 3.2-1.3 4.8 0s3.2 1.3 4.8 0 3.2-1.3 4.8 0 3.1 1.3 4.6.1M2.5 19.6c1.6-1.3 3.2-1.3 4.8 0s3.2 1.3 4.8 0 3.2-1.3 4.8 0 3.1 1.3 4.6.1"/>',
  muscu: '<path d="M8 12h8M8 7v10M5 9v6M16 7v10M19 9v6M2.8 12H5M19 12h2.2"/>',
  elliptique: '<ellipse cx="12" cy="17" rx="8" ry="3.4"/><path d="M8.5 4l1.6 11.2M15.5 4l-1.6 11.2M7 4h3M14 4h3"/>',
  autre: '<circle cx="12" cy="13" r="7.5"/><path d="M12 8.8V13l2.8 1.8M9.8 2.8h4.4"/>'
};
const picto = (s, t = 24) => '<svg class="picto" viewBox="0 0 24 24" width="' + t + '" height="' + t + '" aria-hidden="true">' + (PICTO[s] || PICTO.autre) + '</svg>';

/* ───────── La cuve ───────── */
function cuve(fig, G, J, o) {
  const svg = fig.querySelector('svg'), w = Math.max(280, Math.round(svg.clientWidth || fig.clientWidth || 340)), H = w < 520 ? 292 : 330;
  const haut = 40, bas = 74, gauche = 4, droite = 4, y0 = H - bas;
  const t0 = borne(Math.floor((Math.min(420, ...G.repas.map(r => r.t), ...J.seances.map(s => s.debut)) - 45) / 60) * 60, 0, 360), t1 = 1440;
  const X = t => gauche + (t - t0) / (t1 - t0) * (w - gauche - droite), Y = v => y0 - v * (y0 - haut);
  const C = G.courbe.filter(p => p.t >= t0), now = J.auj ? o.now : J.passe ? 1441 : -1;
  const trace = (k, l) => l.map((p, i) => (i ? 'L' : 'M') + r1(X(p.t)) + ' ' + r1(Y(p[k]))).join('');
  const fait = C.filter(p => p.t <= now), venir = C.filter(p => p.t >= now - 5);
  let s = '';
  /* repères */
  for (const v of [0, 0.5, 1]) s += '<line class="grille" x1="0" x2="' + w + '" y1="' + r1(Y(v)) + '" y2="' + r1(Y(v)) + '"/>';
  /* séances */
  let px = -1e9;
  for (const x of J.seances) {
    const a = X(x.debut), b = Math.max(a + 5, X(Math.min(x.fin, 1440))), c = borne(Math.max((a + b) / 2, px + 27), 13, w - 13); px = c;
    s += '<rect class="bande' + (x.statut === 'faite' ? '' : ' avenir') + '" x="' + r1(a) + '" y="' + (haut - 4) + '" width="' + r1(b - a) + '" height="' + (y0 - haut + 4) + '" rx="3"/>' +
      '<g class="sport" transform="translate(' + r1(c - 11) + ' 8) scale(.92)">' + (PICTO[x.sport] || PICTO.autre) + '</g>';
  }
  /* zone basse */
  s += '<line class="seuil" x1="0" x2="' + w + '" y1="' + r1(Y(G.bas)) + '" y2="' + r1(Y(G.bas)) + '"/><text class="t-seuil" x="' + (gauche + 2) + '" y="' + r1(Y(G.bas) + 16) + '">Jambes : zone basse</text>';
  /* courbes */
  const base = 'L' + r1(X(C[C.length - 1].t)) + ' ' + r1(y0) + 'L' + r1(X(C[0].t)) + ' ' + r1(y0) + 'Z';
  s += '<path class="aire" d="' + trace('j', C) + base + '"/>';
  if (fait.length > 1) s += '<path class="c-f" d="' + trace('f', fait) + '"/><path class="c-j" d="' + trace('j', fait) + '"/>';
  if (venir.length > 1) s += '<path class="c-f venir" d="' + trace('f', venir) + '"/><path class="c-j venir" d="' + trace('j', venir) + '"/>';
  s += '<text class="t-axe" x="' + (gauche + 2) + '" y="' + r1(Y(1) + 15) + '">100 %</text>';
  /* repas : un disque par prise, aire proportionnelle aux glucides */
  const yr = y0 + 25; let pr = -1e9;
  const disques = G.repas.filter(r => r.G >= 3).map(r => ({ ...r, ray: borne(Math.sqrt(r.G) * 1.18, 5, 17) }));
  for (const d of disques) { d.x = borne(X(d.t), d.ray + 2, w - d.ray - 2); if (d.x < pr + d.ray + 2) d.x = Math.min(w - d.ray - 2, pr + d.ray + 2); pr = d.x + d.ray; }
  for (const d of disques) {
    s += '<line class="tige" x1="' + r1(d.x) + '" x2="' + r1(d.x) + '" y1="' + y0 + '" y2="' + r1(yr - d.ray) + '"/><circle class="repas ' + d.etat + '" cx="' + r1(d.x) + '" cy="' + yr + '" r="' + r1(d.ray) + '"/>';
    if (d.ray >= 9.5) s += '<text class="g ' + d.etat + '" x="' + r1(d.x) + '" y="' + (yr + 4.5) + '">' + Math.round(d.G) + '</text>';
  }
  /* heures */
  const pasH = w < 520 ? 4 : 2;
  for (let h = Math.ceil(t0 / 60 / pasH) * pasH; h <= 24; h += pasH) { const x = X(h * 60); s += '<text class="t-h" x="' + r1(borne(x, 12, w - 14)) + '" y="' + (H - 6) + '">' + h + ' h</text>'; }
  if (J.auj && now >= t0) s += '<line class="now" x1="' + r1(X(now)) + '" x2="' + r1(X(now)) + '" y1="' + (haut - 8) + '" y2="' + y0 + '"/>';
  s += '<g class="vise" visibility="hidden"><line y1="' + (haut - 8) + '" y2="' + y0 + '"/><circle class="p-f" r="5"/><circle class="p-j" r="5"/></g><rect class="prise" x="0" y="0" width="' + w + '" height="' + H + '"/>';
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + H); svg.setAttribute('height', H); svg.innerHTML = s;

  /* lecture : la légende donne la valeur à l'instant pointé */
  const lj = fig.querySelector('.v-j'), lf = fig.querySelector('.v-f'), lt = fig.querySelector('.v-t'), vise = svg.querySelector('.vise');
  const repos = J.auj ? Math.max(t0, o.now) : J.passe ? 1440 : J.seances[0] ? J.seances[0].debut : 480;
  let cur = null;
  const lire = t => {
    const p = C[borne(Math.round((t - C[0].t) / 5), 0, C.length - 1)], lib = cur == null;
    lj.textContent = Math.round(p.j * 100) + ' %'; lf.textContent = Math.round(p.f * 100) + ' %';
    const r = cur == null ? null : G.repas.find(x => Math.abs(x.t - p.t) <= 12), se = cur == null ? null : J.seances.find(x => p.t >= x.debut && p.t <= x.fin);
    lt.textContent = (lib && J.auj ? 'maintenant' : 'à ' + heure(p.t)) + (se ? ', ' + se.nom : r ? ', ' + r.nom.toLowerCase() + ' ' + Math.round(r.G) + ' g' : '');
    vise.setAttribute('visibility', cur == null ? 'hidden' : 'visible');
    const x = r1(X(p.t)); vise.querySelector('line').setAttribute('x1', x); vise.querySelector('line').setAttribute('x2', x);
    for (const k of ['j', 'f']) { const c = vise.querySelector('.p-' + k); c.setAttribute('cx', x); c.setAttribute('cy', r1(Y(p[k]))); }
  };
  lire(repos);
  const pointe = ev => { const b = svg.getBoundingClientRect(); cur = borne(t0 + (ev.clientX - b.left - gauche) / (b.width - gauche - droite) * (t1 - t0), t0, t1); lire(cur); };
  svg.onpointermove = pointe; svg.onpointerdown = pointe;
  svg.onpointerleave = () => { cur = null; lire(repos); };
  svg.onfocus = () => { cur = repos; lire(cur); }; svg.onblur = svg.onpointerleave;
  svg.onkeydown = ev => { const d = { ArrowLeft: -15, ArrowRight: 15, PageUp: -60, PageDown: 60 }[ev.key]; if (d) { ev.preventDefault(); cur = borne((cur ?? repos) + d, t0, t1); lire(cur); } };
}

/* Même contenu en tableau, pour qui préfère lire. */
function tableCuve(G, J) {
  const l = []; for (let h = 6; h <= 24; h += 2) { const p = G.lire(h * 60), ev = [...J.seances.filter(s => s.debut >= h * 60 && s.debut < h * 60 + 120).map(s => s.nom), ...G.repas.filter(r => r.t >= h * 60 && r.t < h * 60 + 120).map(r => r.nom + ' ' + Math.round(r.G) + ' g')]; l.push('<tr><th scope="row">' + h + ' h</th><td>' + Math.round(p.j * 100) + ' %</td><td>' + Math.round(p.f * 100) + ' %</td><td>' + esc(ev.join(', ')) + '</td></tr>'); }
  return '<table><thead><tr><th>Heure</th><th>Jambes</th><th>Foie</th><th>Dans les 2 h</th></tr></thead><tbody>' + l.join('') + '</tbody></table>';
}

/* ───────── Colonnes de la semaine ───────── */
/* jours : [{ date, nom, num, cible, mange|null, niveau, sports, auj, action }] ; hauteur commune pour comparer. */
function colonnes(jours, max, o = {}) {
  const haut = v => 'height:calc((100% - 36px)*' + Math.max(0.02, v / max).toFixed(3) + ')';
  return '<ol class="colonnes">' + jours.map(j => {
    const note = o.passe && j.mange != null, mange = note ? Math.round(j.mange) : null, sommet = Math.max(j.cible, mange || 0);
    const lib = j.nom + ' ' + j.num + ' : ' + (o.passe ? (note ? mange + ' g mangés sur ' + j.cible : 'rien de noté, cible ' + j.cible + ' g') : j.cible + ' g de glucides, jour ' + j.niveau) + (j.noms.length ? ' ; ' + j.noms.join(', ') : ' ; repos');
    return '<li><button class="col" type="button" data-a="jour" data-v="' + esc(j.date) + '" aria-label="' + esc(lib) + '" title="' + esc(lib) + '"><span class="fut"><b>' + (o.passe ? mange ?? '–' : j.cible) + '</b>' +
      (o.passe ? '<i class="pile" style="' + haut(sommet) + '"><i class="cadre-cible" style="height:' + (j.cible / sommet * 100).toFixed(1) + '%"></i>' + (note ? '<i class="plein" style="height:' + (mange / sommet * 100).toFixed(1) + '%"></i>' : '') + '<i class="trait" style="bottom:calc(' + (j.cible / sommet * 100).toFixed(1) + '% - 2px)"></i></i>' : '<i class="plein ' + j.niveau + '" style="' + haut(j.cible) + '"></i>') +
      '</span><span class="j-nom">' + esc(j.nom) + '</span><span class="j-num">' + esc(j.num) + '</span><span class="j-sports">' + j.sports.slice(0, 4).map(s => picto(s, 20)).join('') + '</span></button></li>';
  }).join('') + '</ol>';
}

racine.Graphes = { cuve, tableCuve, colonnes, picto, esc };
})(typeof globalThis !== 'undefined' ? globalThis : window);
