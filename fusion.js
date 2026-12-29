/* fusion.js : un repas raconté en plusieurs fois. Ce qui est redit précise ce qui est déjà là : « les pâtes c'était 300 g » change
   la quantité, « et du fromage » s'ajoute, « pas de yaourt » enlève. Rien n'est doublé, rien n'est effacé sans être dit.
   Fonctions pures, aucun accès à la page. */
(function (racine) {
'use strict';
const { plat, enChiffres, MOTNB } = racine.Saisie, sing = w => w.length > 3 && !/(ss|is|us|as|noix)$/.test(w) ? w.replace(/[sx]$/, '') : w;
const VIDES = /^(?:de|du|des|la|le|les|un|une|au|aux|et|ou|en|avec|sans|cuite?s?|crue?s?|nature|moyenne|poids|maison|seche?s?|secs?)$/, mots = s => plat(s).split(/[^a-z0-9%]+/).filter(m => m.length > 1 && !VIDES.test(m)).map(sing);
/* Un mot général, et les aliments de la table Ciqual qu'il peut désigner. */
const FAMILLES = { fromage: /^12/, viande: /^(?:6|21|28|34|36)/, poisson: /^(?:26|25997)/, legume: /^20/, fruit: /^13/, pain: /^7(?:0|1|2)/, cereale: /^32/, charcuterie: /^(?:28|30|8)/, gateau: /^23/, biscuit: /^24/, soupe: /^259/, compote: /^131/, bonbon: /^310/ };
/* Le même premier mot, mais un autre aliment : « du riz » ne parle pas du riz au lait. */
const FAUX = /^(?:riz au lait|gateau de riz|galettes? de riz|pains? (?:au|aux|d'epices|perdu|burger)|pommes? (?:de terre|noisettes?|dauphines?)|fromages? blancs?|cremes? (?:dessert|caramel|brulee|glacee|anglaise|de)|laits? (?:de coco|d'amande|au chocolat)|chocolats? chauds?|salade de fruits|pates? (?:de fruits|a tartiner|brisee|feuilletee)|beurre de|noix de)/;
const PLUS = /\b(?:encore|en plus|de plus|rab|rabiot|repris|resservie?s?|rajoute\w*|ajoute\w*|(?:une?|deux|trois|\d) autres?|deuxieme|seconde?|supplementaires?)\b/;
const qte = i => typeof i.qte === 'number' ? i.qte : i.g, general = i => /\(moyenne\)|^Gel énergétique$|^Boisson énergétique$|^Barre énergétique$/.test(i.nom);

/* Un produit scanné, et les mots qui le désignent aussi : « un yaourt » pour le skyr qu'on vient de photographier. */
const SORTES = { yaourt: /^(?:yaourts?|yahourts?|skyrs?|fromages? blancs?|petits?[- ]suisses?|faisselles?)\b/, cereale: /^(?:cereales?|mueslis?|granolas?|cruesli|flocons?|petales?)\b/, compote: /^(?:compotes?|gourdes? de compote|puree de fruits?|pom'?potes?)\b/, barre: /^barres?\b/, gel: /^gels?\b/, pain: /^(?:pains?|tartines?|toasts?|biscottes?|wraps?|tortillas?)\b/, fromage: /^fromages?\b(?! blanc)/, jambon: /^jambons?\b/, lait: /^laits?\b/, jus: /^jus\b/, biscuit: /^(?:biscuits?|gateaux?|galettes?|cookies?)\b/, chocolat: /^chocolats?\b(?! chaud)/, confiture: /^(?:confitures?|miel)\b/, soupe: /^(?:soupes?|veloutes?|potages?)\b/, pates: /^pates?\b(?! a )/, riz: /^riz\b(?! au lait)/ };
const designe = (i, p) => !!(p.sorte && SORTES[p.sorte] && i.src !== 'perso' && SORTES[p.sorte].test(plat(i.dit || i.nom)));
/* Ce que n dit de e, un aliment déjà noté : 'meme', 'rappel' (« le fromage » pour le comté), 'precision' (« du comté » pour le fromage) ou ''. */
function lien(n, e) {
  if (n.code ? n.src === e.src && n.code === e.code : !e.code && n.nom === e.nom) return 'meme';
  if (designe(n, e)) return 'rappel'; if (designe(e, n)) return 'precision';
  const a = mots(n.dit || n.nom), b = mots(e.dit || e.nom), N = mots(n.nom), E = mots(e.nom), va = (w, i) => !!FAMILLES[w] && i.src === 'ciqual' && FAMILLES[w].test(i.code || '') && !FAUX.test(plat(i.nom));
  if (a.length === 1 && (((E[0] === a[0] || E.includes(a[0]) && b.includes(a[0])) && !FAUX.test(plat(e.nom))) || va(a[0], e))) return 'rappel';
  if (b.length === 1 && !FAUX.test(plat(n.nom)) && (N[0] === b[0] || a[0] === b[0] || (general(e) && va(b[0], n)))) return 'precision';
  return '';
}
/* Deux aliments de la même sorte : la dinde qu'on a dite et le « poulet » vu sur la photo sont le même morceau. */
const GROUPES = [/^(?:6|21|28|34|36)/, /^(?:26|25997|10)/, /^9/, /^4\d{3}$/, /^12/, /^13/, /^7/, /^19[5-9]/, /^2[34]\d{3}$/, /^20/, /^11/], groupe = i => i.src === 'ciqual' ? GROUPES.findIndex(re => re.test(i.code || '')) : -1;
/* ligne(e, v) rend le même aliment à une autre quantité. Rend { items, faits } : faits dit ce qui a changé, pour l'écrire à l'écran. */
function fusionner(base, lignes, { texte = '', otes = [], ligne } = {}) {
  const L = base.map(i => ({ ...i })), faits = [], pris = new Set(), morceaux = plat(texte).split(/[,.;\n]|\bet\b|\bavec\b/), doser = ligne || racine.Habitudes.doser;
  const trouver = (n, sortes) => { for (const s of sortes) { const k = L.findIndex(e => !pris.has(e) && lien(n, e) === s); if (k >= 0) return [k, s]; } return [-1, '']; };
  for (const o of otes) { const [k] = trouver(o, ['meme', 'rappel', 'precision']); if (k >= 0) { faits.push({ g: 'ote', nom: L[k].nom }); L.splice(k, 1); } }
  for (const n of lignes) {
    const w = mots(n.dit || n.nom)[0], ici = w && morceaux.find(m => mots(m).includes(w)), plus = !!ici && PLUS.test(ici), [k, sorte] = trouver(n, plus ? ['meme', 'rappel'] : ['meme', 'rappel', 'precision']);
    /* Dit après la photo, et autrement : le mot vient de l'athlète, la quantité de la photo. */
    if (k < 0 && !plus && groupe(n) >= 0) { const l = L.filter(e => e.vu === 'photo' && !pris.has(e) && groupe(e) === groupe(n)); if (l.length === 1) { const v = l[0], x = { ...(n.estime ? doser(n, v.g) : n), ...(v.id ? { id: v.id } : {}), ...(n.estime ? { estime: true, vu: 'quantite' } : {}), ...(v.oeil ? { oeil: v.oeil } : {}) }; L[L.indexOf(v)] = x; pris.add(x); faits.push({ g: 'precise', nom: n.nom, de: v.nom }); continue; } }
    const e = L[k], parPiece = e && typeof e.qte === 'number', v = e && (parPiece ? n.qte : typeof n.qte === 'number' && sorte !== 'precision' ? n.g : qte(n));
    if (!e || !(v > 0)) { const x = { ...n }; L.push(x); pris.add(x); faits.push({ g: 'ajoute', nom: n.nom, a: qte(n), piece: typeof n.qte === 'number' }); continue; }
    let x = e; const q = qte(e), garder = y => { const z = { ...y, ...(e.id ? { id: e.id } : {}), ...(e.dit && !y.dit ? { dit: e.dit } : {}), ...(e.sorte && y.code === e.code ? { sorte: e.sorte } : {}), ...(e.p0 ? { p0: e.p0 } : {}), ...(e.oeil ? { oeil: e.oeil } : {}) }; delete z.deja; return z; };
    if (plus) { x = garder(doser(e, Math.round((q + v) * 100) / 100)); faits.push({ g: 'change', nom: e.nom, de: q, a: qte(x), piece: parPiece }); }
    else if (sorte === 'precision') { const sure = n.estime && (!e.estime || e.vu) && typeof n.qte !== 'number' && !parPiece; x = garder(sure ? doser(n, q) : n); if (sure && !e.estime) delete x.estime; else if (sure) Object.assign(x, { estime: true, vu: 'quantite' }); faits.push({ g: 'precise', nom: n.nom, de: e.nom }); }
    else if (!n.estime && v !== q) { x = garder(doser(e, v)); delete x.estime; delete x.habituel; delete x.vu; faits.push({ g: 'change', nom: e.nom, de: q, a: v, piece: parPiece }); }
    else if (!n.estime && e.estime) { x = garder(e); delete x.estime; delete x.habituel; delete x.vu; } else if (e.vu === 'photo') x = { ...e, vu: 'quantite' };
    L[k] = x; pris.add(x);
  }
  return { items: L, faits };
}
/* Ce que la photo montre. Ce qui a été dit l'emporte : la photo donne la quantité quand elle manque, et ajoute ce qui n'a pas été dit.
   Un poids donné par l'athlète (« 500 g de pâtes ») met aussi le reste de l'assiette à l'échelle. Chaque ligne garde ce que la photo a cru voir (oeil). */
function photo(items, vus, { ligne } = {}) {
  const O = racine.Oeil, L = items.map(i => ({ ...i })), doser = ligne || racine.Habitudes.doser, pris = new Set(), paires = [], reste = [], seuls = [], ajouts = []; let doses = 0, sur = null;
  const marier = (k, v) => { pris.add(L[k]); paires.push([k, v]); };
  for (const v of vus) { const k = L.findIndex(e => !pris.has(e) && (lien(v, e) || lien(e, v))); if (k >= 0) marier(k, v); else reste.push(v); }
  for (const v of reste) { const g = groupe(v), l = g < 0 ? [] : L.filter(e => !pris.has(e) && e.estime && groupe(e) === g); if (l.length === 1 && reste.filter(y => groupe(y) === g).length === 1) marier(L.indexOf(l[0]), v); else seuls.push(v); }
  const R = paires.filter(([k]) => !L[k].estime).map(([k, v]) => [O.rapport(L[k], v), L[k]]).filter(([r]) => r); let s = R.length ? O.suivre(Math.exp(R.reduce((a, [r]) => a + Math.log(r), 0) / R.length)) : 1; if (Math.abs(Math.log(s)) < 0.1) s = 1; if (s !== 1) sur = R.sort((a, b) => b[1].g - a[1].g)[0][1];
  const poids = v => s === 1 ? v.g : O.rond(v.g * s);
  for (const [k, v] of paires) { const e = L[k]; let x = e; if (e.estime && !e.habituel && typeof e.qte !== 'number' && v.g > 0) { x = { ...doser(e, poids(v)), ...(e.id ? { id: e.id } : {}), estime: true, vu: 'quantite' }; if (e.loin) x.loin = true; doses++; } L[k] = v.oeil ? { ...x, oeil: v.oeil } : { ...x }; }
  for (const v of seuls) { if (v.k < 8 && v.G < 2 && v.g < 20) continue; L.push({ ...(s === 1 ? v : doser(v, poids(v))), ...(v.oeil ? { oeil: v.oeil } : {}), estime: true, vu: 'photo' }); ajouts.push(v.nom); }
  return { items: L, ajouts, doses, sur };
}
/* Un repas dit en plusieurs fois dans le même récit. lire(texte) comprend un bout de phrase. */
function assembler(x, lire) {
  const vide = { lignes: [], choix: [], inconnus: [], otes: [] }, c = x.texte ? { ...vide, ...lire(x.texte) } : vide;
  for (const t of x.suites || []) { const d = { ...vide, ...lire(t) }; c.lignes = fusionner(c.lignes, d.lignes, { texte: t, otes: d.otes }).items; c.choix = c.choix.concat(d.choix); c.inconnus = c.inconnus.concat(d.inconnus); c.otes = c.otes.concat(d.otes); } return c;
}
/* « Pâtes cuites : 300 g au lieu de 250 », « Comté ajouté » */
const dire = (f, nb) => f.g === 'ajoute' ? f.nom + ' en plus' : f.g === 'ote' ? f.nom + ' en moins' : f.g === 'precise' ? f.nom + ' au lieu de ' + f.de.toLowerCase() : f.nom + ' : ' + nb(f.a) + (f.piece ? '' : ' g') + ' au lieu de ' + nb(f.de);
/* « les pâtes, c'était 300 g », « et pas de yaourt » : on parle de ce qui est déjà noté, même sans redire le moment. « un yaourt » tout court, non. */
const reprend = t => /^\W*(?:(?:et|mais|ah|oui|non|euh|bah|alors|du coup)\W+)*(?:les?|la|mes|mon|ma) |^\W*(?:et |mais )?l'|\bc'etai(?:t|ent)\b|\ben fait\b|\bplutot\b|\bfinalement\b|\bau lieu\b|\bpas (?:de|d'|du)\b|\bsans\b/.test(plat(t));

/* « j'en ai mangé 200 grammes », « deux », « la moitié » : une quantité toute seule, pour ce qui vient d'être scanné ou photographié.
   Rend { g }, { n } ou { part }, ou null si la phrase dit autre chose. */
const NB = '(\\d+(?:[.,]\\d+)?|(?:' + MOTNB + ')(?:[ -](?:et |' + MOTNB + '))*)', PARTS = { moitie: 0.5, demi: 0.5, demie: 0.5, tiers: 1 / 3, quart: 0.25, 'deux tiers': 2 / 3, 'trois quarts': 0.75, '3/4': 0.75, '2/3': 2 / 3, '1/2': 0.5 };
const DEBUT = /^(?:(?:bon|alors|euh|donc|et|mais|ben|bah|oui|ok|en fait|finalement|c'est|c'etait|ca fait|ca faisait|il y en (?:a|avait)|y en (?:a|avait)|j'en ai|j'en avais|j'ai|j'avais|on en a|on a|en|mange|pris|bu|fini|mis|avale|environ|a peu pres|peut-etre|genre|juste|seulement|en gros|disons|je dirais|je pense) +)+/, FIN = /(?: +(?:environ|a peu pres|en gros|en tout|seulement|pas plus|je pense|je crois|je dirais|dedans|mange|pris|cuite?s?|a l'oeil|de ca))+$/;
const DEJA = "(?: (?:(?:de |du )?(?:l'assiette|la barre|la boite|la portion|la part|plat|pot|bol|paquet|sachet|tout)|pot|portion|barre|assiette|paquet|part))?", RE_G = new RegExp('^' + NB + ' ?(g|gr|grammes?|ml|millilitres?|cl|centilitres?|kg|kilos?)$'), RE_N = new RegExp('^' + NB + '(?: (?:pots?|portions?|barres?|gels?|parts?|unites?|tranches?|bols?|paquets?|sachets?|biscuits?|gourdes?|canettes?|bouteilles?|verres?|cuilleres?|fois|carres?|galettes?))?(?: et (demie?))?$'), RE_PART = new RegExp("^(?:la |les |le |une? )?(moitie|demie?|deux tiers|trois quarts|tiers|quart|3/4|2/3|1/2)" + DEJA + '$'), vaut = x => /^\d/.test(x) ? parseFloat(x.replace(',', '.')) : enChiffres(x);
const PLUTOT = [[/^(?:(?:plutot |au moins |presque )?(?:le |du )?double|(?:2|deux) fois (?:plus|trop peu)(?: que ca)?)$/, 2], [/^(?:(?:plutot |au moins )?(?:le )?triple|(?:3|trois) fois plus(?: que ca)?)$/, 3], [/^(?:la )?moitie (?:en )?plus$/, 1.5], [/^(?:un peu plus|un peu plus que ca)$/, 1.25], [/^(?:un peu moins|un peu moins que ca)$/, 0.8], [/^(?:(?:la )?moitie moins|(?:2|deux) fois (?:moins|trop))$/, 0.5]];
function quantite(t) {
  const x = plat(t).replace(/[.!?…]+$/, '').replace(/,/g, m => m).replace(/\s+/g, ' ').trim().replace(FIN, ''), s = (x + ' ').replace(DEBUT, '').trim(); if (!s) return null; let m;
  if (/^(?:tout(?:e)?|(?:toute )?l'assiette(?: entiere)?|en entier|le (?:pot|plat|bol|paquet)(?: entier)?)$/.test(s)) return { part: 1 }; if ((m = RE_PART.exec(s))) return { part: PARTS[m[1]] };
  /* « le double », « deux fois plus » : la photo a vu trop petit. juste : ce n'est pas une part mangée, c'est une correction. */
  for (const [re, part] of PLUTOT) if (re.test(s)) return { part, juste: true };
  if ((m = RE_G.exec(s))) { const v = vaut(m[1]) * (/^k/.test(m[2]) ? 1000 : /^c/.test(m[2]) ? 10 : 1); return v > 0 && v <= 3000 ? { g: v } : null; }
  if ((m = RE_N.exec(s))) { const v = vaut(m[1]) + (m[2] ? 0.5 : 0); return v > 0 && v <= 20 ? { n: v } : v >= 30 && v <= 2000 ? { g: v } : null; } return null;
}
racine.Fusion = { lien, fusionner, photo, assembler, dire, reprend, quantite, SORTES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
