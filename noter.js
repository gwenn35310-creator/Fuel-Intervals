/* noter.js : la feuille « Noter » et la fiche d'un produit.
   Taper ou dicter : les listes simples sont comprises tout de suite (saisie.js), le reste est lu par Claude.
   Photo : Claude la lit dès qu'elle est prise, l'athlète corrige les quantités. Rien n'est enregistré avant « Enregistrer ».
   Les lignes d'un repas (quantité, cuit ou cru, portions) servent aussi à « Raconte ta journée » (recit.js). */
(function (racine) {
'use strict';
const S = racine.Saisie, D = racine.Donnees, T = D.SRC, M = racine.Moteur, V = racine.Vues, B = racine.Boissons, { esc } = racine.Graphes, { enMin, hhmm, heure, NOMS, ORDRE } = racine.Calcul;
const vide = () => ({ recherche: '', texte: '', items: [], perdus: [], id: null, type: 'petitdej', seance: null, hm: null, date: null, cree: null, choisi: false, autour: null });
const croix = '<svg class="picto" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const CRAYON = '<svg class="picto" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM13.8 7.2l3 3"/></svg>';
const REFAIRE = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.4v2.8h-2.8"/></svg>';
const parUnite = i => typeof i.qte === 'number', virgule = x => String(x).replace('.', ',');
const FERMES = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']; // Claude refusé pour toute la visite
const HABITUDES = { petitdej: ['32140', '7007', '13005', '19041', '19724', '31008'], collation: ['13005', '23200', '19593', '13187'], dejeuner: ['9811', '9104', '36018', '20351', '17270', '13005'], gouter: ['13005', '23200', '7007', '19593', '31113'], diner: ['9811', '9104', '25996', '20030', '17270', '19593'], pendant: [], boisson: ['76049', '2016', '18018', '2070', '18004'] };

const puce = (a, d, t, plus = '') => '<button class="puce" type="button" data-a="' + a + '" ' + d + plus + '>' + t + '</button>';
const nomDe = a => (a.marque ? a.marque + ' ' : '') + a.nom, moyen = i => /^xx-/.test(i.code || ''); // moyen : produit sans marque, valeurs médianes
/* Ce qui sert à l'écran seulement ne part pas dans le journal. */
const propre = i => { const y = JSON.parse(JSON.stringify(i)); for (const c of ['defaut', 'etiquette', 'flou', 'id', 'loin', 'habituel', 'vu', 'deja', 'sorte', 'p0']) delete y[c]; if (!y.estime) delete y.estime; if (y.oeil) delete y.oeil.alt; return y; };
/* La même ligne dans un autre repas : ce que la photo y avait vu ne la suit pas. */
const copie = i => { const y = propre(i); delete y.oeil; return y; };
/* Claude n'a pas répondu : ce qu'on en dit, et ce qu'il faut cacher. */
const panne = (e, sinon) => { const c = e && e.code; return c === 'cancelled' ? { texte: '' } : FERMES.includes(c) ? { ferme: true, texte: 'Claude n\'est pas disponible dans cette vue. ' + sinon } : c === 'images_unavailable' ? { sansPhoto: true, texte: 'Les photos ne passent pas dans cette vue. ' + sinon } : { texte: D.PANNES[c] || 'Claude n\'a pas répondu. Réessaie, ou ' + sinon.charAt(0).toLowerCase() + sinon.slice(1) }; };
/* La vignette d'une photo est dessinée dans la page. */
async function vignette(blob) {
  try { const i = await createImageBitmap(blob), c = document.createElement('canvas'), k = Math.max(168 / i.width, 168 / i.height); c.width = c.height = 168; c.getContext('2d').drawImage(i, (168 - i.width * k) / 2, (168 - i.height * k) / 2, i.width * k, i.height * k); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Photo choisie'); if (i.close) i.close(); return c; } catch { return null; }
}
const galerie = (el, photos, action) => { el.hidden = !photos.length; el.replaceChildren(...photos.map((p, n) => { const d = document.createElement('div'); d.className = 'vignette'; if (p.vue) d.append(p.vue); else d.textContent = 'Photo ' + (n + 1); d.insertAdjacentHTML('beforeend', '<button type="button" data-a="' + action + '" data-v="' + n + '" aria-label="Retirer la photo ' + (n + 1) + '">' + croix + '</button>'); return d; })); };

/* Ce qu'une photo a montré rejoint les lignes d'un repas : un produit scanné, ou les aliments d'un plat. r vient de SRC.regarder.
   choix : les produits encore à préciser (« deux barres ») ; le produit scanné y répond. Rend { items, texte, n }. */
function joindre(items, r, { alim, etat, usuels, choix = [], otes = [] }) {
  const U = racine.Fusion, ligne = (e, v) => { const a = e.code && alim.un(e.src, e.code, etat.mesProduits); return a ? { ...alim.ligne(a, v), ...(e.dit ? { dit: e.dit } : {}), ...(e.choisi ? { choisi: true } : {}) } : racine.Habitudes.doser(e, v); };
  if (r.genre === 'produit') {
    const a = r.a || alim.un('perso', r.id, etat.mesProduits); if (!a) return { items, texte: 'Ce produit n\'est plus dans tes aliments.', n: 0 }; const u = alim.unites(a)[0], sien = usuels.portion && usuels.portion(a), g = (a.pe || {}).genre, k = choix.findIndex(c => g && new RegExp({ gel: 'gel', barre: 'barre', boisson: 'bidon|gourde|boisson|shaker' }[g] || '^$', 'i').test(c.texte));
    const l = { ...alim.ligne(a, k >= 0 ? choix[k].n : sien || (u ? u[1] : 100)), ...(k >= 0 ? {} : { estime: true }), ...((a.pe || {}).sorte ? { sorte: a.pe.sorte } : {}) }; if (k >= 0) choix.splice(k, 1); const f = U.fusionner(items, [l], { ligne });
    return { items: f.items, n: 1, texte: nomDe(a) + (r.neuf ? ' est gardé dans tes aliments : la prochaine fois, dis juste son nom.' : ' ajouté.') };
  }
  /* Chaque aliment vu passe par ce que l'athlète a déjà corrigé (oeil.js) : le nom, puis la quantité. */
  const O = usuels.oeil, id = racine.Oeil.ident, vus = [], sans = [], K = [], changes = [], laisses = []; for (const x of r.aliments) {
    const c = S.comprendre(x.g + ' g de ' + x.nom, alim, etat.mesProduits, { memoire: usuels.memoire }); if (!c.lignes.length) { sans.push(x.nom); continue; }
    for (const { dit: _, ...l } of c.lignes) {
      const w = { n: x.nom.slice(0, 60), g: l.g, k: Math.round(l.k), c: id(l) }, j = O ? O.juger(x.nom, w.c) : null; if (j && j.faire === 'ote') { laisses.push(x.nom); continue; }
      let y = l; if (j && j.faire === 'change') { const { oeil: _o, dit: _d, choisi: _c, estime: _e, id: _i, ...a } = j.i; y = ligne(a, l.g); changes.push([x.nom, nomDe(y)]); }
      const p = O && O.peser(y, l.g, r.f || '', usuels.portions && y.code ? usuels.portions(alim.un(y.src, y.code, etat.mesProduits)) : []); if (p && p.g !== y.g && typeof y.qte !== 'number') { y = ligne(y, p.g); K.push(p.k); } vus.push({ ...y, oeil: { ...w, ...(j && j.faire === 'demande' && j.i.code ? { alt: [j.i.src, j.i.code] } : {}) } });
    }
  } if (sans.length && T.retour) T.retour('photo', { inconnus: sans.join(', ') });
  const f = U.photo(items, vus.filter(v => !otes.some(o => U.lien(o, v) || U.lien(v, o))), { ligne }), noms = l => l.slice(0, 4).join(', ').toLowerCase() + (l.length > 4 ? '…' : ''), k = K.length ? Math.exp(K.reduce((a, x) => a + Math.log(x), 0) / K.length) : 1;
  return { items: f.items, n: vus.length, texte: (f.ajouts.length ? 'Vu sur la photo : ' + noms(f.ajouts) + '. ' : f.doses ? 'Quantités estimées d\'après la photo. ' : '') + (sans.length ? 'Vu aussi, sans le connaître : ' + noms(sans) + '. ' : '') +
    changes.map(([a, b]) => 'La photo dit « ' + a + ' », j\'ai mis ' + b.toLowerCase() + ' comme les autres fois. ').join('') + (laisses.length ? 'Laissé de côté, comme tu le fais : ' + noms(laisses) + '. ' : '') + (f.sur && !f.ajouts.length && !f.doses ? 'Tu avais déjà donné les vrais poids. Enregistre, et la photo s\'en souviendra.' : f.sur ? 'Le reste est réglé sur tes ' + V.nb(f.sur.g) + ' g de ' + nomDe(f.sur).toLowerCase() + '. ' : Math.abs(Math.log(k)) > 0.1 ? 'Quantités corrigées d\'après tes autres assiettes. ' : '') +
    (f.sur && !f.ajouts.length && !f.doses ? '' : vus.length ? 'Vérifie : à l\'œil, l\'erreur dépasse souvent un tiers.' : 'Je n\'ai reconnu aucun aliment sur la photo. Dis-moi ce qu\'il y a dedans.') };
}
/* Ce que la photo a vu, et ce qui est enregistré : la boîte à retours garde les deux. ote : ce qui a été retiré. Pour le reste, une quantité proposée puis corrigée de plus de 15 %. */
const ecarts = (items, phrase, oeil) => { if (!T.retour) return; if (oeil) { const q = i => nomDe(i) + ' ' + (parUnite(i) ? '×' + V.nb(i.qte, 1) : V.nb(i.g)), l = items.filter(i => i.oeil), a = items.filter(i => !i.oeil), o = oeil.ote || []; T.retour('photo', { garde: l.map(i => i.oeil.n + ' ' + i.oeil.g + ' → ' + q(i) + (i.estime && !i.oeil.ok ? ' (pas touché)' : '')).concat(o.length ? ['retiré : ' + o.map(x => x.n).join(', ')] : [], a.length ? ['ajouté : ' + a.map(q).join(', ')] : []).join(' ; '), phrase }); }
  for (const i of items) { if (i.oeil) continue; const q = parUnite(i) ? i.qte : i.g; if (i.p0 && q > 0 && Math.abs(q - i.p0.q) > 0.15 * i.p0.q) T.retour('quantite', { nom: nomDe(i), de: i.p0.q, a: q, vu: i.p0.vu, phrase }); } };
/* Ce que l'IA a vu, tel quel, avec les aliments retrouvés dans les tables. */
const vusDe = (r, alim, produits) => r.aliments.flatMap(x => S.comprendre(x.g + ' g de ' + x.nom, alim, produits, {}).lignes.map(({ dit: _, ...l }) => ({ ...l, oeil: { n: x.nom.slice(0, 60), g: l.g, k: Math.round(l.k), c: racine.Oeil.ident(l) } })));
/* Pourquoi une photo n'a rien donné, en clair. */
const sansPhoto = (r, memo) => r.genre === 'inconnu' ? 'Open Food Facts ne connaît pas ce code. Photographie le tableau nutritionnel, ou dis ce que c\'est.' : r.genre === 'incomplet' ? 'La fiche de ce produit est incomplète : finis-la, elle sera gardée.' : r.genre === 'rien' ? 'Je ne vois pas d\'aliment sur cette photo. Dis-moi ce que tu as mangé.' : memo;

/* ───────── Les lignes d'un repas ───────── */
/* L : le tableau des lignes, modifié sur place. */
function editeur(alim, etat, habitudes) {
  const detail = i => (parUnite(i) ? esc(i.unite || '') + ' : ' : '') + V.nb(i.G) + ' g de glucides, ' + V.nb(i.P) + ' g de protéines, ' + V.nb(i.k) + ' kcal' + (i.caf ? ', ' + V.nb(i.caf) + ' mg de caféine' : ''), de = i => i.code ? alim.un(i.src, i.code, etat.mesProduits) : null, garder = i => { const y = {}; for (const c of ['id', 'de', 'dit', 'choisi', 'sorte', 'p0', 'oeil']) if (i[c]) y[c] = i[c]; return y; };
  /* « Ce n'est pas ça » : les aliments proches de ce qui a été dit, ceux qu'il mange souvent, et une recherche. ouvert : la ligne dépliée. */
  let ouvert = ''; const lieu = (r, n) => (r == null ? 'f' : r) + '-' + n, puceA = (act, d, a) => puce(act, d + ' data-src="' + a.src + '" data-v="' + esc(a.code) + '"', esc(nomDe(a)));
  const autres = (t, sauf, n = 4) => { const vus = habitudes ? habitudes.frequents() : null; return S.proches(t, alim, etat.mesProduits, n + 2, vus).filter(a => a.src + a.code !== sauf).slice(0, n); };
  const panneau = (t, act, d, sauf) => { const l = autres(t, sauf); return '<div class="changer">' + (l.length ? '<div class="puces">' + l.map(a => puceA(act, d, a)).join('') + '</div>' : '') + '<input type="search" class="ch-cherche" ' + d + ' data-act="' + act + '" autocomplete="off" enterkeyhint="search" aria-label="Chercher un autre aliment" placeholder="Chercher un autre aliment"><ul class="resultats ch-liste" hidden></ul></div>'; };
  function chercher(e) { // la liste suit ce qui est tapé, sans redessiner la page
    const z = e.nextElementSibling, t = e.value.trim(); z.hidden = t.length < 2; if (t.length < 2) return; if (!alim.pret) alim.completer().then(() => { if (document.contains(e) && e.value.trim() === t) chercher(e); }).catch(() => {});
    const d = 'data-n="' + e.dataset.n + '"' + (e.dataset.r != null ? ' data-r="' + e.dataset.r + '"' : ''), l = alim.trouver(t, etat.mesProduits, 14, habitudes ? habitudes.frequents() : null); z.innerHTML = l.map(a => '<li><button type="button" data-a="' + e.dataset.act + '" ' + d + ' data-src="' + a.src + '" data-v="' + esc(a.code) + '"><span>' + esc(nomDe(a)) + '</span></button></li>').join('') || '<li class="info" style="padding:12px 14px">Rien trouvé. Essaie un mot plus simple.</li>';
  }
  const pris = b => alim.un(b.dataset.src, b.dataset.v, etat.mesProduits);
  function changer(L, n, a, phrase = '') {
    const i = L[n]; if (!i || !a) return; if (T.retour && nomDe(i) !== nomDe(a)) T.retour('aliment', { dit: i.dit, avant: nomDe(i), apres: nomDe(a), phrase }); const U = alim.compte(a), u = alim.unites(a)[0], sien = habitudes && habitudes.portion(a), sur = !i.estime && !i.defaut, w = i.oeil, v = U ? (parUnite(i) ? i.qte : 1) : !parUnite(i) && (sur || w) && i.g > 0 ? i.g : sien || (u ? u[1] : 100);
    /* Le nom venait de la photo : la corriger n'apprend rien sur ses mots à lui, mais la photo s'en souviendra. */
    L[n] = { ...alim.ligne(a, v), ...(i.id ? { id: i.id } : {}), ...(w && !i.dit ? {} : { dit: (i.dit || i.nom).slice(0, 60), choisi: true }), ...(w ? { oeil: { ...w, alt: undefined } } : {}), ...(sur || U ? {} : { estime: true, ...(w ? { vu: 'quantite' } : {}) }) }; ouvert = '';
  }
  /* Ce que la page n'a pas trouvé : à choisir dans la liste, ou à retirer. P : les mots, tels que dits. */
  const perdus = (P, r = null) => (P || []).map((t, n) => { const x = r == null ? '' : 'r-', d = 'data-n="' + n + '"' + (r == null ? '' : ' data-r="' + r + '"'); return '<div class="ligne perdue"><div><b>« ' + esc(t) + ' »</b><p>Pas trouvé. Choisis le plus proche : je m\'en souviendrai.</p></div><span></span><button class="ote" type="button" data-a="' + x + 'perdu-oter" ' + d + ' aria-label="Retirer ' + esc(t) + '">' + croix + '</button>' + panneau(t, x + 'perdu-ok', d) + '</div>'; }).join('');
  function apres(i) { // « 100 g crus : environ 230 g une fois cuit »
    const p = S.paire(i); if (!p || p.etat === 'cuit') return ''; const a = de(i), b = alim.un('ciqual', p.cuit), g = a && b && S.equivalent(a.al.v, b.al.v, i.g); return g ? '. Environ ' + V.nb(g) + ' g une fois cuit' : '';
  }
  function refaire(L, n, v) {
    const i = L[n], a = de(i); if (a) { L[n] = { ...alim.ligne(a, v), ...garder(i) }; return; }
    const base = parUnite(i) ? i.qte : i.g, k = base ? v / base : 0, y = { ...i, ...(parUnite(i) ? { qte: v, g: Math.round((i.g || 0) * k) } : { g: v }) }; delete y.estime; for (const c of ['k', 'G', 'S', 'P', 'L', 'F', 'Na', 'eau', 'caf']) if (y[c]) y[c] = Math.round(i[c] * k * 10) / 10; if (v > 0) L[n] = y;
  }
  /* Le nombre que l'athlète a donné reste ; une portion proposée par la page est convertie, pour garder la même assiette. */
  async function peser(L, n, vers) {
    const i = L[n], p = S.paire(i); if (!p) return false; if (p.etat === vers) { if (i.flou) { L[n] = { ...i }; delete L[n].flou; } return true; } const code = vers === 'cru' ? p.cru : p.cuit;
    let a = alim.un('ciqual', code); const ici = () => alim.un('ciqual', i.code); if (!a || !ici()) { await alim.completer().catch(() => {}); a = alim.un('ciqual', code); } if (!a || !ici() || L[n] !== i) return false;
    const g = i.estime || i.defaut ? S.equivalent(ici().al.v, a.al.v, i.g) || i.g : i.g; L[n] = { ...alim.ligne(a, g), ...garder(i), de: p.cuit, ...(i.estime ? { estime: true } : {}), ...(i.defaut ? { defaut: true } : {}) }; return true;
  }
  /* Une réponse toute prête : une quantité, parfois un autre aliment. */
  function repondre(L, n, r) { const i = L[n], a = r.code && (alim.un('ciqual', r.code) || alim.un('produit', r.code) || alim.un('perso', r.code, etat.mesProduits)); if (a) L[n] = { ...alim.ligne(a, r.v), ...garder(i) }; else refaire(L, n, r.v); }
  /* r : rang du repas dans un récit. court : les portions ne sont proposées que pour une quantité estimée. */
  const html = (L, { r = null, court = false } = {}) => L.map((i, n) => {
    if (i.vu) i.p0 = { q: parUnite(i) ? i.qte : i.g, vu: i.vu }; // ce que la photo a proposé, pour comparer à l'enregistrement
    const a = de(i), p = S.paire(i), t = [], U = parUnite(i), k = r == null ? 'f' : 'r' + r, x = r == null ? '' : 'r-', d = 'data-n="' + n + '"' + (r == null ? '' : ' data-r="' + r + '"');
    if (p) t.push(['cuit', 'Pesé cuit'], ['cru', 'Pesé ' + p.mot]); const bascule = t.map(([v, l]) => puce(x + 'peser', d + ' data-v="' + v + '"', l, ' aria-pressed="' + (p.etat === v) + '"')).join('');
    const portions = court && !i.estime && !i.defaut ? '' : U ? [1, 2, 3, 4].map(v => puce(x + 'portion', d + ' data-v="' + v + '"', String(v), ' aria-label="' + v + ' × ' + esc(i.nom) + '" aria-pressed="' + (i.qte === v) + '"')).join('') : a ? alim.unites(a).slice(0, 4).map(([l, g]) => puce(x + 'portion', d + ' data-v="' + g + '"', esc(l), ' aria-pressed="' + (i.g === g) + '"')).join('') : '';
    const g = i.etiquette && r == null ? puce('garder', d, 'Garder ce produit') : '';
    const deplie = ouvert === lieu(r, n);
    return '<div class="ligne"><div><button class="nom" type="button" data-a="' + x + 'changer" ' + d + ' aria-expanded="' + deplie + '" aria-label="' + esc(nomDe(i)) + '. Changer d\'aliment">' + esc(nomDe(i)) + CRAYON + '</button>' + (moyen(i) ? ' <span class="estime">valeurs moyennes</span>' : i.vu ? ' <span class="estime">' + (i.oeil && !U && Math.abs(Math.log(i.g / i.oeil.g)) > 0.1 ? 'la photo voyait ' + V.nb(i.oeil.g) + ' g' : i.vu === 'photo' ? 'vu sur la photo' : 'quantité vue sur la photo') + '</span>' : i.habituel ? ' <span class="estime">ta quantité habituelle</span>' : i.estime ? ' <span class="estime">quantité estimée</span>' : '') + (i.loin && (i.dit || i.oeil) && !S.memeNom(i.dit || i.oeil.n, i.nom) ? '<p class="pour">pour « ' + esc((i.dit || i.oeil.n).replace(/\bpatee\b/g, 'pâté')) + ' »</p>' : '') + '<p id="' + k + 'l-' + n + '">' + detail(i) + apres(i) + '</p></div><div class="qte"><input id="' + k + 'q-' + n + '" ' + d + ' inputmode="decimal" aria-label="Quantité de ' + esc(i.nom) + '" value="' + (U ? virgule(i.qte) : i.g) + '"><span>' + (U ? '×' : B.enMl(i) ? 'ml' : 'g') + '</span></div><button class="ote" type="button" data-a="' + x + 'oter" ' + d + ' data-v="' + n + '" aria-label="Retirer ' + esc(i.nom) + '">' + croix + '</button>' + (bascule || portions || g ? '<div class="puces">' + (bascule ? '<span class="bascule" role="group" aria-label="Comment c\'est pesé">' + bascule + '</span>' : '') + portions + g + '</div>' : '') + (deplie ? panneau(i.dit || (i.oeil || {}).n || i.nom, x + 'changer-ok', d, i.src + i.code) : '') + '</div>';
  }).join('');
  const deplier = (r, n) => { ouvert = ouvert === lieu(r, n) ? '' : lieu(r, n); }, replier = () => { ouvert = ''; };
  /* Une quantité tapée : la ligne se recalcule sans que le champ perde la main. */
  function taper(L, e) { const n = +e.dataset.n, v = nombre(e.value); if (v === '' || !L[n]) return; refaire(L, n, Math.min(v, 5000)); const i = L[n], k = e.id.replace(/q-\d+$/, ''); document.getElementById(k + 'l-' + n).innerHTML = detail(i) + apres(i); for (const b of e.closest('.ligne').querySelectorAll('[data-a$=portion]')) b.setAttribute('aria-pressed', +b.dataset.v === (parUnite(i) ? i.qte : i.g)); }
  return { html, refaire, peser, repondre, taper, de, changer, perdus, deplier, replier, chercher, pris };
}
const nombre = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : ''; };

/* o : { $, etat, ui, alim, lecteur, K, ecrire, bulle, idNeuf, nu, fermer } ; ui et K sont des fonctions, l'appli les remplace en route. */
function creer(o) {
  const { $, etat, alim, lecteur, ecrire, bulle, idNeuf } = o, f = () => o.ui().f, K = () => o.K(), HA = o.habitudes, E = editeur(alim, etat, HA);
  let claude = null, dictee = null, stop = null, photos = [], cliches = [], questions = [], lu = { bouts: [], lignes: [], inconnus: [], choix: [] }, attente = null, charge = '', message = '', indice = '';
  const usuels = () => { const R = etat.reglages, u = c => c && (alim.un('produit', c) || alim.un('perso', c, etat.mesProduits)); return { gel: u(R.gel), bidon: u(R.bidon), ...(HA ? { memoire: (n, d) => HA.pour(n, d()), portion: a => HA.portion(a), portions: a => HA.portions(a) } : {}), ...(o.oeil ? { oeil: o.oeil } : {}) }; };

  const lirePhoto = () => !!(claude && claude.images);

  /* ───────── Ouvrir ───────── */
  const creneauDuMoment = () => { const t = etat.now, H = K().H, l = [['petitdej', (H.petitdej + H.dejeuner) / 2 - 45], ['collation', H.dejeuner - 60], ['dejeuner', (H.dejeuner + H.gouter) / 2], ['gouter', H.diner - 75], ['diner', 1441]]; return l.find(x => t < x[1])[0]; };
  function heureAuto() { // tant qu'on n'a pas touché l'heure : maintenant si c'est le bon moment, sinon l'heure du repas
    const x = f(), J = K().jour(x.date); if (x.type === 'pendant') { const s = J.seances.find(s => s.id === x.seance); return s ? s.debut + s.min / 2 : 720; } if (x.type === 'boisson') return x.date === etat.auj ? etat.now : K().H.gouter;
    const c = J.creneaux.find(y => y.id === x.type), h = c ? c.h : K().H[x.type]; return x.date === etat.auj && Math.abs(etat.now - h) < 95 ? etat.now : h;
  }
  /* Avant, pendant ou après une suite de séances : à quelle heure, et dans quel repas. Le repas le plus proche qui n'est pas encore noté, sinon une collation. */
  function placer(date, a) {
    const J = K().jour(date), n = J.moments.findIndex(m => m.ids.includes(a.id)), m = J.moments[n]; if (!m) return {}; if (a.cle === 'pendant') return { type: 'pendant', seance: m.ids.includes(a.dans) ? a.dans : a.id, hm: null };
    const debut = m.l[0].debut, fin = m.l[m.l.length - 1].fin, prec = J.moments[n - 1], now = date === etat.auj ? etat.now : -1, avant = a.cle === 'avant';
    const t = avant ? (now < debut && now > debut - 240 ? now : Math.max(debut - 60, prec ? prec.l[prec.l.length - 1].fin + 5 : K().lever)) : now >= fin && now < fin + 180 ? now : fin + 15;
    return { type: repasVers(J, t), seance: null, hm: hhmm(t) };
  }
  /* Le repas de l'heure ; s'il est déjà noté depuis un moment, c'est autre chose. */
  const leRepas = J => { const c = creneauDuMoment(), y = J.creneaux.find(x => x.id === c); return y && y.note && etat.now - y.h > 45 ? repasVers(J, etat.now) : c; };
  const enCours = J => J.seances.find(s => s.heureSure && s.statut === 'prevue' && s.debut <= etat.now && s.fin > etat.now);
  const repasVers = (J, t) => { const c = J.creneaux.filter(x => !x.note && x.etat !== 'saute' && Math.abs(x.h - t) <= 90).sort((a, y) => Math.abs(a.h - t) - Math.abs(y.h - t))[0]; return c ? c.id : 'collation'; };
  /* « avant ta course de 18 h 40 » : comment ce qui est noté à cette heure-là comptera. */
  function ou(J, t) {
    const nom = s => ({ course: 'ta course', velo: 'ton vélo', natation: 'ta natation', muscu: 'ta muscu', elliptique: 'ton elliptique' })[s.sport] || 'ta séance', l = [];
    for (const m of J.moments) { const d = m.l[0], f = m.l[m.l.length - 1]; if (t >= f.fin - 5 && t <= f.fin + 180) l[0] = 'après ' + nom(f); if (t < d.debut && t >= d.debut - 240 && !l[1]) l[1] = 'avant ' + nom(d) + ' de ' + heure(d.debut); }
    return l.filter(Boolean).join(', ');
  }
  function ouvrir(p = {}) {
    const ui = o.ui(); ui.f = { ...vide(), date: ui.vue === 'jour' ? (ui.date > etat.auj ? etat.auj : ui.date) : etat.auj, ...p };
    if (p.autour) Object.assign(f(), placer(f().date, p.autour)); else if (!p.type && f().date === etat.auj && enCours(K().jour(etat.auj))) Object.assign(f(), { type: 'pendant', seance: enCours(K().jour(etat.auj)).id }); else if (!p.type) f().type = f().date === etat.auj ? leRepas(K().jour(etat.auj)) : (K().jour(f().date).creneaux.find(x => !x.note) || { id: 'diner' }).id;
    photos = []; cliches = []; questions = []; message = ''; E.replier(); f().perdus ||= []; ui.feuille = true; lireTexte(); rFeuille(); if (!$('feuille').open) $('feuille').showModal(); centrer(); $('feuille').querySelector('.d-corps').scrollTop = 0;
  }
  const centrer = () => { const z = $('f-types'), p = z.querySelector('[aria-pressed=true]'); if (p) z.scrollLeft = p.offsetLeft - z.offsetLeft - (z.clientWidth - p.offsetWidth) / 2; };
  function rFeuille() {
    const x = f(), J = K().jour(x.date), rel = V.relatif(x.date, etat.auj);
    $('f-titre').textContent = (x.id ? 'Modifier' : 'Ajouter') + (x.date === etat.auj ? '' : ', ' + (rel ? rel.toLowerCase() : V.jourCourt(x.date)));
    $('f-modes').hidden = !!x.id; $('f-types').innerHTML = x.autour ? [['avant', 'Avant'], ['pendant', 'Pendant'], ['apres', 'Après']].map(([c, t]) => '<button class="puce" type="button" data-a="f-autour" data-v="' + c + '" aria-pressed="' + (x.autour.cle === c) + '">' + t + '</button>').join('') + (x.autour.cle === 'pendant' ? (J.moments.find(m => m.ids.includes(x.autour.id)) || { l: [] }).l.filter((_, n, l) => l.length > 1).map(s => '<button class="puce creuse" type="button" data-a="f-type" data-v="pendant" data-id="' + esc(s.id) + '" aria-pressed="' + (x.seance === s.id) + '">' + esc(s.nom) + '</button>').join('') : '') : ORDRE.concat(x.id && x.type === 'boisson' ? 'boisson' : []).map(t => '<button class="puce" type="button" data-a="f-type" data-v="' + t + '" aria-pressed="' + (x.type === t) + '">' + NOMS[t] + '</button>').join('') + J.seances.map(s => '<button class="puce" type="button" data-a="f-type" data-v="pendant" data-id="' + esc(s.id) + '" aria-pressed="' + (x.type === 'pendant' && x.seance === s.id) + '">Pendant : ' + esc(s.nom.length > 26 ? s.nom.slice(0, 25) + '…' : s.nom) + '</button>').join('');
    $('f-heure').value = x.hm || hhmm(heureAuto()); $('f-heure').closest('.champ').hidden = x.type === 'pendant'; $('f-ou').textContent = x.type === 'pendant' ? '' : ou(J, enMin($('f-heure').value) ?? 720);
    if ($('f-texte').value !== x.texte) $('f-texte').value = x.texte;
    indice = x.type === 'boisson' ? 'Écris ou cherche : Saint-Yorre, coca…' : x.type === 'pendant' ? 'Écris ou cherche : 2 gels, 500 ml d\'eau…' : 'Écris ou cherche : 250 g de pâtes, eau…';
    $('f-photo-l').hidden = !lirePhoto() && !T.photoPrise; if (claude && claude.types) $('f-photo').accept = claude.types; $('f-micro').hidden = !dictee;
    $('f-suppr').hidden = !x.id; rPhotos(); rLire(); rRapide(); rBoire(); rResultats(); rLignes(); centrer();
  }

  /* ───────── Décrire, dicter, photographier ───────── */
  const info = t => { message = t || ''; rLire(); };
  /* Un seul champ : tout est compris comme une phrase, et un mot ou deux sans quantité sont aussi cherchés dans la table. */
  const mot = t => { t = t.trim(); return t.length > 1 && t.length < 40 && !/[\d,;.\n]/.test(t) && t.split(/\s+/).length <= 4 ? t : ''; };
  function lireTexte() { f().recherche = mot(f().texte); lu = f().texte.trim() ? S.comprendre(f().texte, alim, etat.mesProduits, usuels()) : { bouts: [], lignes: [], inconnus: [], choix: [] }; }
  const dit = i => (parUnite(i) ? virgule(i.qte) + ' × ' + esc(nomDe(i)) : B.enMl(i) ? V.nb(i.g) + ' ml ' + (/^[aeiouéê]/i.test(i.nom) ? 'd\'' : 'de ') + esc(B.bas(i.nom)) : V.nb(i.g) + ' g ' + (/^(?:[aeiouœéèêâîôû]|hu[iî]|herb)/i.test(i.nom) ? 'd\'' : 'de ') + esc(i.nom.charAt(0).toLowerCase() + i.nom.slice(1))) + (moyen(i) ? ' (valeurs moyennes)' : i.estime ? ' (portion habituelle)' : '');
  /* Un seul bouton : « Ajouter » quand la liste est claire, « Lire » quand Claude doit regarder. */
  function rLire() {
    if (stop) return; const n = photos.length, l = lu.lignes, reste = lu.inconnus, choix = n ? [] : lu.choix, seul = !(claude && claude.texte), tout = !n && (l.length > 0 || seul && reste.length > 0) && (!reste.length || seul), b = $('f-lire');
    b.textContent = tout ? 'Ajouter' : n ? (n > 1 ? 'Lire les photos' : 'Lire la photo') : 'Lire avec Claude'; b.hidden = !n && !l.length && (seul ? !reste.length : choix.length > 0 && !reste.length);
    const z = $('f-texte'); z.placeholder = n ? 'Donne les quantités que tu connais' : indice; z.style.height = 'auto'; z.style.height = Math.max(50, z.scrollHeight + 3) + 'px';
    const t = message ? esc(message) : l.length && !n ? 'Compris : ' + l.map(dit).join(' ; ') + '.' + (reste.length ? (seul ? ' À choisir ensuite : ' : ' À lire par Claude : ') + esc(reste.join(', ')) + '.' : '') : n ? 'Claude regarde la photo quand tu touches « Lire ». ' + (T.photoPrise ? 'Elle reste sur ton téléphone.' : 'Elle n\'est pas gardée.') : seul && reste.length ? 'Je ne connais pas « ' + esc(reste.join(', ')) + ' ». Ajoute-le, puis choisis le plus proche.' : '';
    $('f-info').innerHTML = t; $('f-info').hidden = !t; $('f-choix').hidden = !choix.length; if (!choix.length) $('f-choix').innerHTML = '';
    else { const vus = frequents(), rang = a => -(vus.get(a.src + a.code) || 0); $('f-choix').innerHTML = choix.map((c, k) => { const memes = new Set(c.options.map(([a]) => a.marque || '')).size === 1; return '<p class="petit-titre">Choisis pour « ' + esc(c.texte) + ' »</p><div class="puces">' + c.options.map((y, j) => [y, j]).sort((a, z) => rang(a[0][0]) - rang(z[0][0])).map(([[a, q], j]) => puce('choisir', 'data-c="' + k + '" data-v="' + j + '"', esc(memes ? a.nom : nomDe(a)) + ', ' + V.nb(alim.ligne(a, q).G) + ' g')).join('') + puce('choisir', 'data-c="' + k + '" data-v=""', 'Autre') + '</div>'; }).join(''); }
    rTotal();
  }
  /* Un produit choisi parmi plusieurs : il entre dans le repas et son bout de phrase s'efface. */
  function retenir(k, j) {
    const x = f(), c = lu.choix[k]; if (!c) return; x.texte = lu.bouts.filter((_, i) => i !== c.i).join(', '); $('f-texte').value = x.texte; message = ''; lireTexte();
    if (j === '') { x.texte = D.plat(c.texte).replace(/\b\d+( ?(g|gr|kg|ml|cl|l))?\b|\b(un|une|des|de|du|deux|trois|quatre|la|le|les|d)\b/g, ' ').replace(/\s+/g, ' ').trim(); $('f-texte').value = x.texte; lireTexte(); x.recherche = x.texte; rLire(); rResultats(); $('f-texte').focus(); return; }
    const [a, q] = c.options[j]; x.items.push(alim.ligne(a, Math.round(c.n * q * 100) / 100)); rLire(); rRapide(); rLignes();
  }
  const rPhotos = () => galerie($('f-photos'), photos.concat(cliches), 'oter-photo');
  /* Une photo est lue aussitôt : l'athlète n'a plus qu'à corriger les quantités. */
  async function choisir(fichiers) {
    if (T.regarder) { // téléphone : chaque photo est regardée sur place, code-barres d'abord, puis par l'IA reliée
      const x = f(); for (const b of fichiers.slice(0, 4)) {
        const g = await T.garder(b, { date: x.date, type: x.type, hm: x.hm }); if (!g.photo) { info(g.texte); continue; } const v = { vue: await vignette(b) }; cliches.push(v); rPhotos(); info('Je regarde ta photo…'); let dire = '';
        try { const r = await T.regarder(g.photo, { texte: x.texte, dire: info }); if (f() !== x) return; if (r.genre === 'plat' || r.genre === 'produit') { lireTexte(); if (lu.lignes.length && !lu.inconnus.length) { x.items.push(...lu.lignes); x.texte = lu.choix.map(c => c.texte).join(', '); $('f-texte').value = x.texte; lireTexte(); } const nb = lu.choix.length, j = joindre(x.items, r, { alim, etat, usuels: usuels(), choix: lu.choix }); if (lu.choix.length < nb && !lu.lignes.length && !lu.inconnus.length) { x.texte = lu.choix.map(c => c.texte).join(', '); $('f-texte').value = x.texte; lireTexte(); } x.items = j.items; if (r.genre === 'plat') x.oeil = { f: r.f || '', ote: (x.oeil || {}).ote || [] }; dire = j.texte; rRapide(); rLignes(); $('f-lignes').scrollIntoView({ block: 'nearest' }); } else { dire = sansPhoto(r, g.texte); if (r.genre === 'incomplet') ouvrirProduit({ ...r.champs, ean: r.ean, sorte: r.sorte, brouillon: true, repas: true }); } } catch (e) { dire = D.PANNES[e.code] || e.message; } finally { cliches = cliches.filter(y => y !== v); if (f() === x) { rPhotos(); info(dire); } }
      } return;
    }
    if (T.photoPrise) { const dire = await T.photoPrise(fichiers, { date: f().date, type: f().type, hm: f().hm }); if (!lirePhoto()) return info(dire); }
    const max = (claude && claude.nb) || 1, l = fichiers.slice(0, Math.max(0, max - photos.length)); message = fichiers.length > l.length ? max + ' photos au plus à la fois.' : '';
    for (const b of l) photos.push({ blob: b, vue: await vignette(b) }); rPhotos(); rLire(); if (l.length && !stop) lire();
  }
  const echec = (e, sinon) => { const r = panne(e, sinon); if (r.ferme) claude = null; if (r.sansPhoto) claude = { ...claude, images: false }; return r.texte; };
  async function lire() {
    if (stop) { stop.abort(); return; }
    clearTimeout(attente); lireTexte(); const x = f(), n = photos.length, seul = !(claude && claude.texte), parties = photos.slice(), envoye = x.texte;
    if (!n && !x.texte.trim()) { info('Écris ce que tu as mangé, même en vrac' + (claude && claude.images ? ', ou prends-le en photo.' : '.')); $('f-texte').focus(); return; }
    if (!n && (lu.lignes.length || (seul && lu.inconnus.length)) && (!lu.inconnus.length || seul)) {
      perdre(x); x.items.push(...lu.lignes); x.perdus.push(...lu.inconnus); x.texte = lu.choix.map(c => c.texte).join(', '); $('f-texte').value = x.texte; lireTexte(); info(''); rRapide(); rLignes(); $('f-lignes').scrollIntoView({ block: 'nearest' }); return;
    }
    const quoi = 'Claude lit ' + (n ? (n > 1 ? 'tes photos' : 'ta photo') : 'ton repas'); let dire = '';
    stop = new AbortController(); $('f-lire').hidden = false; $('f-lire').textContent = 'Arrêter'; $('f-choix').hidden = true; $('f-info').hidden = false; $('f-info').textContent = quoi + '. Compte 10 à 40 secondes.';
    try {
      const nom = x.type === 'pendant' ? 'pendant une séance' : NOMS[x.type].toLowerCase(), r = await lecteur.lire({ texte: x.texte, images: parties.map(p => p.blob), moment: nom, hm: x.hm || hhmm(heureAuto()) }, alim, etat.mesProduits, stop.signal, l => { if (stop) $('f-info').textContent = quoi + ' : ' + l.join(', ') + '…'; });
      if (f() !== x) return; const debut = x.items.length; x.items.push(...r.lignes); questions = r.questions.map(q => ({ ...q, i: x.items[debut + q.n] }));
      if (r.lignes.length) { x.texte = x.texte.startsWith(envoye) ? x.texte.slice(envoye.length).trim() : x.texte; photos = photos.filter(p => !parties.includes(p)); } $('f-texte').value = x.texte; lireTexte(); rPhotos(); rRapide(); rLignes();
      dire = !r.lignes.length ? D.PANNES.empty_completion : n ? 'Vérifie les quantités : sur une photo, l\'erreur dépasse souvent un tiers.' : 'Vérifie les quantités avant d\'enregistrer.'; if (r.lignes.length) $(questions.length ? 'f-question' : 'f-lignes').scrollIntoView({ block: 'start' });
    } catch (e) { dire = echec(e, 'Cherche les aliments ci-dessous.'); }
    finally { stop = null; info(dire); $('f-photo-l').hidden = !lirePhoto() && !T.photoPrise; if (photos.length && f() === x && !photos.some(p => parties.includes(p))) lire(); } // une photo prise pendant la lecture : c'est son tour
  }
  /* Une question à la fois, avec des réponses à toucher. Elle disparaît si la ligne a déjà été corrigée. */
  function rQuestion() {
    questions = questions.filter(q => f().items.includes(q.i)); const q = questions[0];
    $('f-question').innerHTML = q ? '<div class="question demande"><p>' + esc(q.texte) + '</p><div class="puces">' + q.reponses.map((r, k) => puce('f-repondre', 'data-v="' + k + '"', esc(r.texte))).join('') + puce('f-repondre', 'data-v=""', 'Je ne sais pas') + '</div></div>' : '';
  }
  function repondre(v) { const q = questions.shift(), L = f().items, n = q ? L.indexOf(q.i) : -1; if (n >= 0 && v !== '') E.repondre(L, n, q.reponses[+v]); rLignes(); }

  /* ───────── Reprendre, chercher ───────── */
  function frequents() { const n = new Map(); for (const r of etat.repas) for (const i of r.items || []) if (i.code) n.set(i.src + i.code, (n.get(i.src + i.code) || 0) + 1); return n; }
  function rRapide() {
    const x = f(), memes = etat.repas.filter(r => r.type === x.type && (r.items || []).length && r.id !== x.id).sort((a, b) => a.date < b.date ? 1 : -1), vus = new Set(), rep = [];
    for (const r of memes) { const c = r.items.map(i => i.code || i.nom).sort().join('|'); if (vus.has(c)) continue; vus.add(c); rep.push(r); if (rep.length === 4) break; }
    const n = new Map(); for (const r of memes) for (const i of r.items) if (i.code) { const k = i.src + i.code; n.set(k, { i, n: ((n.get(k) || {}).n || 0) + 1 }); }
    let al = [...n.values()].sort((a, b) => b.n - a.n).slice(0, 8).map(y => ({ src: y.i.src, code: y.i.code, nom: nomDe(y.i) }));
    if (al.length < 4) {
      const u = usuels(), ef = x.type === 'pendant' ? [u.gel, u.bidon].concat(['xx-gel', 'xx-boisson', 'mz-40', 'ma-100', 'ov-energix', 'ov-pate'].map(c => alim.un('produit', c))) : HABITUDES[x.type].map(c => alim.un('ciqual', c)).concat(x.type === 'boisson' ? [u.bidon || alim.un('produit', 'xx-boisson')] : []);
      for (const a of ef) if (a && !al.some(y => y.code === a.code)) al.push({ src: a.src, code: a.code, nom: nomDe(a) }); al = al.slice(0, 8);
    }
    const marques = x.type === 'pendant' ? [...new Set(etat.produits.map(p => p.m).filter(m => m !== 'Maison'))].sort((a, b) => a.localeCompare(b, 'fr')) : [];
    $('f-rapide').innerHTML = '<p class="petit-titre">Manger</p><div class="puces defile">' + (x.items.length ? '' : rep.map(r => '<button class="puce creuse" type="button" data-a="reprendre" data-id="' + esc(r.id) + '">' + REFAIRE + V.noms(r.items.slice(0, 3)) + (r.items.length > 3 ? '…' : '') + '</button>').join('')) +
      al.map(a => puce('ajouter', 'data-src="' + a.src + '" data-v="' + esc(a.code) + '"', esc(a.nom))).join('') + (marques.length ? '<select id="f-marque" class="puce" aria-label="Voir une marque"><option value="">Une marque…</option>' + marques.map(m => '<option>' + esc(m) + '</option>').join('') + '</select>' : '') + '</div>';
  }
  /* Boire, dans la même fiche : de l'eau d'une touche, et ses boissons qui reviennent. */
  function rBoire() {
    const l = o.boissons ? o.boissons(f().date).slice(0, 4) : []; $('f-boire').innerHTML = '<p class="petit-titre">Boire</p><div class="bidons">' + [250, 500, 750, 1000].map(v => '<button class="btn creux" type="button" data-a="f-eau" data-v="' + v + '">+ ' + B.mesure(v) + '</button>').join('') + '</div>' + (l.length ? '<div class="puces defile">' + l.map((x, n) => puce('f-boisson', 'data-n="' + n + '"', '+ ' + esc(B.nom(x.items)))).join('') + '</div>' : '');
  }
  function ajouterEau(ml) { const L = f().items, i = L.findIndex(x => x.code === '18066'), a = alim.un('ciqual', '18066'); if (!a) return; const y = alim.ligne(a, ml + (i >= 0 ? +L[i].g || 0 : 0)); i >= 0 ? L[i] = y : L.push(y); rLignes(); }
  function rResultats() {
    const t = f().recherche.trim(), el = $('f-resultats'); el.hidden = t.length < 2; if (t.length < 2) return;
    if (!alim.pret) alim.completer(n => { charge = Math.round(n / 1024) + ' Ko lus'; const c = $('f-charge'); if (c) c.textContent = 'Chargement de la table complète, ' + charge; }).then(() => { if (f().recherche.trim().length > 1) rResultats(); }).catch(() => { const c = $('f-charge'); if (c) c.textContent = 'La table complète n\'a pas pu être lue. Les aliments courants restent disponibles.'; });
    const l = alim.trouver(t, etat.mesProduits, 40, frequents()), g = (n, u) => V.nb(n) + ' g ' + u;
    el.innerHTML = l.map(a => { const v = a.pr ? g(a.pr.G, 'par unité') : a.pe ? g(a.pe.G, a.pe.par === 'unite' ? 'par unité' : '/ 100 g') : g(a.al.v[1], '/ 100 g'); return '<li><button type="button" data-a="ajouter" data-src="' + a.src + '" data-v="' + esc(a.code) + '"><span>' + (a.marque ? esc(a.marque) + ' ' : '') + esc(a.nom) + '</span><small>' + v + '</small></button></li>'; }).join('') +
      (alim.pret ? '' : '<li style="padding:12px 14px" class="info" id="f-charge">Chargement de la table complète, ' + charge + '</li>') +
      (alim.pret || !l.length ? '<li><button type="button" data-a="produit-neuf" data-v="' + esc(t) + '"><span><b>' + (l.length ? 'Rien ne va ? ' : '') + 'Créer « ' + esc(t) + ' »</b></span><small>avec son étiquette</small></button></li>' : '');
  }

  /* ───────── Les lignes du repas ───────── */
  function rLignes() { const L = f().items, P = f().perdus || []; $('f-lignes').innerHTML = L.length || P.length ? '<h3>Dans ta liste</h3>' + E.html(L) + E.perdus(P) : ''; rQuestion(); rTotal(); }
  function rTotal() {
    const x = f(), t = M.total(photos.length ? x.items : x.items.concat(lu.lignes)), ml = B.volume(x.items.concat(photos.length ? [] : lu.lignes)); $('f-total').textContent = V.nb(t.G) + ' g de glucides'; $('f-reste').textContent = (ml ? B.mesure(ml) + ', ' : '') + V.nb(t.P) + ' g de protéines, ' + V.nb(t.k) + ' kcal';
  }
  const entrer = (a, q) => ({ ...alim.ligne(a, q), defaut: true });
  function ajouter(a) { if (!a) return; const u = alim.unites(a)[0]; f().items.push(entrer(a, u ? u[1] : 100)); if (f().recherche) { f().texte = ''; $('f-texte').value = ''; } message = ''; lireTexte(); rLire(); rResultats(); rRapide(); rLignes(); $('f-lignes').lastElementChild.scrollIntoView({ block: 'nearest' }); }

  const perdre = x => { if (T.retour && lu.inconnus.length) T.retour('phrase', { dit: x.texte, mots: lu.inconnus.join(', '), compris: lu.lignes.map(i => nomDe(i) + ' ' + (parUnite(i) ? '×' + i.qte : i.g)).join(', ') }); };
  async function enregistrer() {
    if (stop) return bulle('Claude lit encore. Attends un instant, ou touche « Arrêter ».'); const x = f(); clearTimeout(attente); lireTexte();
    if (cliches.length) return info('Je regarde encore ta photo. Attends un instant.');
    if (!photos.length && !(claude && claude.texte) && lu.inconnus.length) { perdre(x); x.items.push(...lu.lignes); x.perdus.push(...lu.inconnus); x.texte = lu.choix.map(c => c.texte).join(', '); $('f-texte').value = x.texte; lireTexte(); info(''); rLignes(); }
    if (x.perdus && x.perdus.length) { bulle('Choisis un aliment pour « ' + x.perdus[0] + ' », ou retire-le'); const e = $('f-lignes').querySelector('.perdue'); if (e) e.scrollIntoView({ block: 'center' }); return; }
    if (!photos.length && lu.lignes.length && !lu.inconnus.length && !lu.choix.length) { x.items.push(...lu.lignes); x.texte = ''; $('f-texte').value = ''; lireTexte(); } // écrit, compris, enregistré d'un seul geste
    const reste = photos.length ? 'la photo' : lu.choix.length ? '« ' + lu.choix[0].texte + ' »' : lu.inconnus.length ? '« ' + lu.inconnus.join(', ') + ' »' : '';
    if (reste || !x.items.length) { info(!reste ? 'Ajoute au moins un aliment.' : lu.choix.length && !photos.length ? 'Il reste à choisir le produit pour ' + reste + '.' : 'Il reste ' + reste + ' : touche « ' + $('f-lire').textContent + ' », ou efface-' + (photos.length ? 'la.' : 'le.')); $('f-texte').scrollIntoView({ block: 'nearest' }); return; }
    /* Que des boissons, et aucun repas choisi : elles restent à part, sans remplacer un repas. Une boisson à qui l'on ajoute à manger devient le repas de l'heure. */
    const seules = x.items.length && x.items.every(i => M.aBoire(i) > 0); if (x.type !== 'pendant') { if (seules && !x.choisi && !x.id) x.type = 'boisson'; else if (!seules && x.type === 'boisson') x.type = repasVers(K().jour(x.date), enMin(x.hm) ?? etat.now); }
    ecarts(x.items, '', x.oeil); const id = x.id || x.nid || (x.nid = idNeuf('r')), avant = etat.repas.find(r => r.id === x.id), items = x.items.filter(i => i.g > 0 || i.qte > 0).map(propre);
    const doc = { date: x.date, type: x.type, seance: x.type === 'pendant' ? x.seance : null, hm: x.hm || hhmm(heureAuto()), items, ...(x.oeil || (avant && avant.oeil) ? { oeil: { ...((avant || {}).oeil || {}), ...(x.oeil || {}) } } : {}), cree: x.cree || new Date().toISOString(), maj: new Date().toISOString() };
    o.fermer(); if (await ecrire('repas', id, doc)) { o.ui().f = vide(); bulle(x.type === 'boisson' ? B.nom(items) + ' : ' + B.detail(items) : (x.type === 'pendant' ? 'Pendant la séance' : NOMS[x.type]) + ' : ' + [Math.round(M.total(items).G) || !B.volume(items) ? V.nb(M.total(items).G) + ' g de glucides' : '', B.volume(items) ? B.mesure(B.volume(items)) : ''].filter(Boolean).join(' et '), () => ecrire('repas', id, avant || null)); }
    else { o.ui().f = x; ouvrir(x); }
  }

  /* ───────── Fiche d'un produit : étiquette recopiée ou photographiée ───────── */
  let fiche = null, lecture = null; const CH = ['nom', 'alias', 'marque', 'genre', 'par', 'G', 'P', 'L', 'k', 'sel', 'caf', 'g'];
  const infoP = t => { $('fp-info').textContent = t; }, champs = () => Object.fromEntries(CH.map(c => [c, $('fp-' + c).value]));
  const remplir = v => { for (const c of CH) $('fp-' + c).value = v[c] == null ? (c === 'par' ? '100' : '') : typeof v[c] === 'number' ? virgule(v[c]) : v[c]; rPar(); };
  const rPar = () => { const u = $('fp-par').value === 'unite'; $('fp-g-l').textContent = u ? 'L\'unité pèse, g' : 'Une portion pèse, g'; for (const e of document.querySelectorAll('.fp-pour')) e.textContent = u ? 'pour une unité' : 'pour 100 g'; };
  function ouvrirProduit(p) {
    fiche = p; const a = p.id && etat.mesProduits.find(x => x.id === p.id), v = a ? { ...a, par: a.par || '100', g: a.par === 'unite' ? a.g : a.portion, sel: a.Na ? Math.round(a.Na / 393 * 100) / 100 : null, alias: (a.alias || []).join(', ') } : { par: p.genre ? 'unite' : '100', ...p };
    remplir(v); $('dp-titre').textContent = a ? 'Modifier le produit' : 'Nouveau produit'; $('fp-suppr').hidden = !a; $('fp-suppr').dataset.id = a ? a.id : ''; $('fp-photo-l').hidden = !(claude && claude.images) && !T.lireProduit; if (claude && claude.types) $('fp-photo').accept = claude.types; $('fp-photo-l').textContent = T.lireProduit ? 'Photo du code-barres ou de l\'étiquette' : 'Photo de l\'étiquette';
    infoP(T.lireProduit ? (p.brouillon ? 'Complète ce qui manque, d\'après l\'emballage.' : 'Prends le code-barres en photo : la fiche se remplit toute seule. Ou recopie l\'étiquette.') : claude && claude.images ? 'Prends l\'étiquette en photo, ou recopie-la. Seuls le nom et les glucides sont obligatoires.' : 'Recopie l\'étiquette. Seuls le nom et les glucides sont obligatoires.'); $('d-produit').showModal(); $('d-produit').querySelector('.d-corps').scrollTop = 0;
  }
  async function lireEtiquette(l) {
    if (lecture) lecture.abort(); const c = lecture = new AbortController(); infoP(T.lireProduit ? 'Je regarde ta photo…' : 'Claude lit l\'étiquette. Compte 10 à 30 secondes.');
    if (T.lireProduit) { try { const r = await T.lireProduit(l[0], c.signal); if (lecture !== c) return; if (!r) return infoP('Je ne trouve ni code-barres ni étiquette sur cette photo. Reprends-la de plus près, ou recopie l\'étiquette.'); const avant = champs(), v = { ...avant }; for (const k of CH) if (r.champs[k] != null && r.champs[k] !== '') v[k] = r.champs[k]; if (r.ean) fiche.ean = r.ean; if (r.sorte) fiche.sorte = r.sorte; remplir(v); infoP(r.manque && r.manque.length ? 'Il manque les glucides : recopie-les depuis l\'étiquette.' : (r.lu === 'etiquette' ? 'Lu sur l\'étiquette. ' : 'Trouvé dans Open Food Facts. ') + 'Compare avec l\'emballage avant d\'enregistrer.'); } catch (e) { if (lecture === c && e.code !== 'cancelled') infoP(D.PANNES[e.code] || e.message); } finally { if (lecture === c) lecture = null; } return; }
    try {
      const r = await lecteur.etiquette(l.slice(0, (claude && claude.nb) || 1), c.signal); if (lecture !== c) return; const avant = champs(), v = { ...avant };
      for (const k of CH) if (r[k] != null && r[k] !== '') v[k] = r[k]; if (avant.nom && !fiche.brouillon) v.nom = avant.nom; remplir(v);
      infoP(r.G == null ? 'Les glucides ne sont pas lisibles. Reprends la photo de plus près, ou tape-les.' : 'Compare avec l\'étiquette avant d\'enregistrer.');
    } catch (e) { if (lecture === c) infoP(echec(e, 'Recopie l\'étiquette.') || 'Recopie l\'étiquette.'); } finally { if (lecture === c) lecture = null; }
  }
  async function validerProduit(ev) {
    ev.preventDefault(); const r = S.produit(champs()); if (r.erreur) { infoP(r.erreur); $('fp-info').scrollIntoView({ block: 'nearest' }); return; }
    const p = fiche, id = p.id || idNeuf('a'); if (!await ecrire('produits', id, { ...r.produit, ...(((etat.mesProduits.find(x => x.id === id) || {}).eau && r.produit.eau == null) ? { eau: etat.mesProduits.find(x => x.id === id).eau } : {}), ...(p.ean || (etat.mesProduits.find(x => x.id === id) || {}).ean ? { ean: p.ean || etat.mesProduits.find(x => x.id === id).ean } : {}), ...(p.sorte || (etat.mesProduits.find(x => x.id === id) || {}).sorte ? { sorte: p.sorte || etat.mesProduits.find(x => x.id === id).sorte } : {}), maj: new Date().toISOString() })) return; fermerProduit(); if (p.apres) p.apres(id);
    if (p.repas && o.ui().feuille) { const a = { src: 'perso', code: id, nom: r.produit.nom, marque: r.produit.marque, pe: { ...r.produit, id } }, u = alim.unites(a)[0], x = f(); if (p.n != null && x.items[p.n]) x.items[p.n] = alim.ligne(a, r.produit.par === 'unite' ? 1 : x.items[p.n].g); else x.items.push(entrer(a, u ? u[1] : 100)); if (x.recherche) { x.texte = ''; $('f-texte').value = ''; } lireTexte(); rLire(); rResultats(); rLignes(); $('f-lignes').lastElementChild.scrollIntoView({ block: 'nearest' }); }
    bulle(p.id ? 'Produit modifié' : 'Produit gardé : tu le retrouveras dans la recherche');
  }
  const fermerProduit = () => { if (lecture) lecture.abort(); lecture = null; $('d-produit').close(); };

  /* ───────── Branchement ───────── */
  const actions = {
    noter: () => ouvrir(), enregistrer, lire: () => lire(), 'f-type': b => { const x = f(); x.type = b.dataset.v; x.seance = b.dataset.id || null; x.choisi = x.type !== 'pendant'; rFeuille(); }, 'f-autour': b => { const x = f(); x.autour = { ...x.autour, cle: b.dataset.v }; Object.assign(x, placer(x.date, x.autour)); rFeuille(); },
    'f-eau': b => ajouterEau(+b.dataset.v), 'f-boisson': b => { const x = o.boissons(f().date)[+b.dataset.n]; if (x) { f().items.push(...x.items.map(copie)); rLignes(); $('f-lignes').lastElementChild.scrollIntoView({ block: 'nearest' }); } },
    ajouter: b => ajouter(alim.un(b.dataset.src, b.dataset.v, etat.mesProduits)), choisir: b => retenir(+b.dataset.c, b.dataset.v === '' ? '' : +b.dataset.v),
    oter: b => { E.replier(); const x = f(), [i0] = x.items.splice(+b.dataset.v, 1); if (i0 && i0.oeil) ((x.oeil ||= { f: '', ote: [] }).ote ||= []).push({ n: i0.oeil.n, c: i0.oeil.c }); if (T.retour && i0 && !i0.oeil && (i0.vu || i0.dit)) T.retour('retire', { nom: nomDe(i0), dit: i0.dit, vu: i0.vu }); rRapide(); rLignes(); }, changer: b => { E.deplier(null, +b.dataset.n); rLignes(); }, 'changer-ok': b => { E.changer(f().items, +b.dataset.n, E.pris(b)); rRapide(); rLignes(); },
    'perdu-ok': b => { const [t] = f().perdus.splice(+b.dataset.n, 1), a = E.pris(b); if (t && a && T.retour) T.retour('aliment', { dit: t, avant: 'pas trouvé', apres: nomDe(a) }); if (t && a) f().items.push(S.ligneDe(t, a, alim, etat.mesProduits)); rRapide(); rLignes(); }, 'perdu-oter': b => { f().perdus.splice(+b.dataset.n, 1); rLignes(); }, portion: b => { const L = f().items, n = +b.dataset.n; E.refaire(L, n, +b.dataset.v); if (!parUnite(L[n])) L[n].defaut = true; rLignes(); }, peser: async b => { const x = f(); if (await E.peser(x.items, +b.dataset.n, b.dataset.v) && f() === x) rLignes(); }, 'f-repondre': b => repondre(b.dataset.v),
    'oter-photo': b => { const n = +b.dataset.v; if (n < photos.length) photos.splice(n, 1); else cliches.splice(n - photos.length, 1); message = ''; rPhotos(); rLire(); }, garder: b => { const n = +b.dataset.n, e = f().items[n].etiquette; ouvrirProduit({ repas: true, n, nom: e.nom, marque: e.marque, genre: e.genre, par: '100', G: e.G, P: e.P, L: e.L, k: e.k, sel: Math.round(e.Na / 393 * 100) / 100, g: e.portion }); },
    reprendre: b => { const r = etat.repas.find(x => x.id === b.dataset.id); if (r) { f().items = r.items.map(copie); rRapide(); rLignes(); } },
    dicter: () => { if (dictee.active()) { dictee.stop(); return; } dictee.start().catch(e => { if (['not_granted', 'unavailable'].includes(e.code)) { dictee = null; $('f-micro').hidden = true; } else if (e.code !== 'stopped') info(D.sourd(e)); }); },
    'produit-neuf': b => ouvrirProduit({ repas: o.ui().feuille, brouillon: true, nom: b.dataset.v || '', genre: o.ui().feuille && f().type === 'pendant' ? 'gel' : '' }), 'produit-modifier': b => ouvrirProduit({ id: b.dataset.id }), 'produit-fermer': fermerProduit,
    'retirer-produit': async b => { const p = etat.mesProduits.find(x => x.id === b.dataset.id); if ($('d-produit').open) fermerProduit(); if (p && await ecrire('produits', p.id, null)) bulle('Produit retiré', () => ecrire('produits', p.id, o.nu(p))); }
  };
  return {
    ouvrir, rFeuille, rTotal, actions, vide,
    /* Fin d'une saisie dans un champ. Rend vrai si le champ est à la feuille. */
    changer(e) {
      if (e.id === 'f-heure') { f().hm = e.value || null; $('f-ou').textContent = ou(K().jour(f().date), enMin(e.value) ?? 720); } else if (e.id === 'f-marque') { f().recherche = e.value; rResultats(); $('f-resultats').scrollIntoView({ block: 'nearest' }); } else if (e.id === 'f-photo') { const l = [...e.files]; e.value = ''; if (l.length) choisir(l); } else if (e.id === 'fp-photo') { const l = [...e.files]; e.value = ''; if (l.length) lireEtiquette(l); } else if (e.id === 'fp-par') rPar(); else if (e.id === 'fp-genre') { if (e.value && !$('fp-G').value) { $('fp-par').value = 'unite'; rPar(); } } else return false; return true;
    },
    taper(e) {
      if (e.id === 'f-texte') { f().texte = e.value; message = ''; clearTimeout(attente); attente = setTimeout(() => { lireTexte(); rLire(); rResultats(); }, 220); }
      else if (e.classList.contains('ch-cherche') && e.dataset.r == null) E.chercher(e); else if (e.id && e.id.startsWith('fq-')) { E.taper(f().items, e); rQuestion(); rTotal(); }
      else return false; return true;
    },
    claude(r) { claude = r; if (o.ui().feuille) rFeuille(); },
    dictee(d) {
      dictee = d; if (!d) return; const poser = t => { $('f-texte').value = t; };
      d.onFinal(({ text }) => { const x = f(); x.texte = (x.texte + (x.texte && text && !/\s$/.test(x.texte) && !/^\s/.test(text) ? ' ' : '') + text).replace(/^\s+/, ''); message = ''; poser(x.texte); lireTexte(); rLire(); rResultats(); }); d.onPartial(({ text }) => poser(f().texte + (text ? (f().texte ? ' ' : '') + text : '')));
      d.onState(({ state }) => { D.boutonDictee($('f-micro'), state); }); if (o.ui().feuille) rFeuille();
    },
    arreter() { if (dictee && dictee.active()) dictee.stop(); if (stop) stop.abort(); if (lecture) lecture.abort(); },
    fiche: { valider: validerProduit, champs, garde: () => $('d-produit').open ? { ...fiche, ...champs(), ouvert: true } : null, ouvrir: g => ouvrirProduit(g), rouvrir: g => { if (g && g.ouvert) { const v = { ...g }; ouvrirProduit(g); remplir(v); } } }
  };
}
const liste = l => l.map(p => { const u = p.par === 'unite'; return '<li class="ligne"><button class="nu" type="button" data-a="produit-modifier" data-id="' + esc(p.id) + '"><b>' + esc((p.marque ? p.marque + ' ' : '') + p.nom) + '</b><p>' + V.nb(p.G, 1) + ' g de glucides, ' + V.nb(p.P, 1) + ' g de protéines, ' + V.nb(p.L, 1) + ' g de lipides ' + (u ? 'pour ' + esc(S.unite(p)) : 'pour 100 g' + (p.portion ? ' ; portion de ' + V.nb(p.portion) + ' g' : '')) + (p.alias && p.alias.length ? '<br>Tu dis : ' + esc(p.alias.join(', ')) : '') + '</p></button><span></span><button class="ote" type="button" data-a="retirer-produit" data-id="' + esc(p.id) + '" aria-label="Retirer ' + esc(p.nom) + '">' + croix + '</button></li>'; }).join('');

racine.Noter = { creer, joindre, ecarts, sansPhoto, vide, liste, croix, puce, parUnite, nomDe, propre, copie, vusDe, panne, vignette, galerie, editeur, FERMES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
