/* fusion.js : un repas raconté en plusieurs fois. Ce qui est redit précise ce qui est déjà là : « les pâtes c'était 300 g » change
   la quantité, « et du fromage » s'ajoute, « pas de yaourt » enlève. Rien n'est doublé, rien n'est effacé sans être dit.
   Fonctions pures, aucun accès à la page. */
(function (racine) {
'use strict';
const { plat } = racine.Saisie, sing = w => w.length > 3 && !/(ss|is|us|as|noix)$/.test(w) ? w.replace(/[sx]$/, '') : w;
const VIDES = /^(?:de|du|des|la|le|les|un|une|au|aux|et|ou|en|avec|sans|cuite?s?|crue?s?|nature|moyenne|poids|maison|seche?s?|secs?)$/, mots = s => plat(s).split(/[^a-z0-9%]+/).filter(m => m.length > 1 && !VIDES.test(m)).map(sing);
/* Un mot général, et les aliments de la table Ciqual qu'il peut désigner. */
const FAMILLES = { fromage: /^12/, viande: /^(?:6|21|28|34|36)/, poisson: /^(?:26|25997)/, legume: /^20/, fruit: /^13/, pain: /^7(?:0|1|2)/, cereale: /^32/, charcuterie: /^(?:28|30|8)/, gateau: /^23/, biscuit: /^24/, soupe: /^259/, compote: /^131/, bonbon: /^310/ };
/* Le même premier mot, mais un autre aliment : « du riz » ne parle pas du riz au lait. */
const FAUX = /^(?:riz au lait|gateau de riz|galettes? de riz|pains? (?:au|aux|d'epices|perdu|burger)|pommes? (?:de terre|noisettes?|dauphines?)|fromages? blancs?|cremes? (?:dessert|caramel|brulee|glacee|anglaise|de)|laits? (?:de coco|d'amande|au chocolat)|chocolats? chauds?|salade de fruits|pates? (?:de fruits|a tartiner|brisee|feuilletee)|beurre de|noix de)/;
const PLUS = /\b(?:encore|en plus|de plus|rab|rabiot|repris|resservie?s?|rajoute\w*|ajoute\w*|(?:une?|deux|trois|\d) autres?|deuxieme|seconde?|supplementaires?)\b/;
const qte = i => typeof i.qte === 'number' ? i.qte : i.g, general = i => /\(moyenne\)|^Gel énergétique$|^Boisson énergétique$|^Barre énergétique$/.test(i.nom);

/* Ce que n dit de e, un aliment déjà noté : 'meme', 'rappel' (« le fromage » pour le comté), 'precision' (« du comté » pour le fromage) ou ''. */
function lien(n, e) {
  if (n.code ? n.src === e.src && n.code === e.code : !e.code && n.nom === e.nom) return 'meme';
  const a = mots(n.dit || n.nom), b = mots(e.dit || e.nom), N = mots(n.nom), E = mots(e.nom), va = (w, i) => !!FAMILLES[w] && i.src === 'ciqual' && FAMILLES[w].test(i.code || '') && !FAUX.test(plat(i.nom));
  if (a.length === 1 && (((E[0] === a[0] || E.includes(a[0]) && b.includes(a[0])) && !FAUX.test(plat(e.nom))) || va(a[0], e))) return 'rappel';
  if (b.length === 1 && !FAUX.test(plat(n.nom)) && (N[0] === b[0] || a[0] === b[0] || (general(e) && va(b[0], n)))) return 'precision';
  return '';
}
/* ligne(e, v) rend le même aliment à une autre quantité. Rend { items, faits } : faits dit ce qui a changé, pour l'écrire à l'écran. */
function fusionner(base, lignes, { texte = '', otes = [], ligne } = {}) {
  const L = base.map(i => ({ ...i })), faits = [], pris = new Set(), morceaux = plat(texte).split(/[,.;\n]|\bet\b|\bavec\b/), doser = ligne || racine.Habitudes.doser;
  const trouver = (n, sortes) => { for (const s of sortes) { const k = L.findIndex(e => !pris.has(e) && lien(n, e) === s); if (k >= 0) return [k, s]; } return [-1, '']; };
  for (const o of otes) { const [k] = trouver(o, ['meme', 'rappel', 'precision']); if (k >= 0) { faits.push({ g: 'ote', nom: L[k].nom }); L.splice(k, 1); } }
  for (const n of lignes) {
    const w = mots(n.dit || n.nom)[0], ici = w && morceaux.find(m => mots(m).includes(w)), plus = !!ici && PLUS.test(ici), [k, sorte] = trouver(n, plus ? ['meme', 'rappel'] : ['meme', 'rappel', 'precision']);
    const e = L[k], parPiece = e && typeof e.qte === 'number', v = e && (parPiece ? n.qte : typeof n.qte === 'number' && sorte !== 'precision' ? n.g : qte(n));
    if (!e || !(v > 0)) { const x = { ...n }; L.push(x); pris.add(x); faits.push({ g: 'ajoute', nom: n.nom, a: qte(n), piece: typeof n.qte === 'number' }); continue; }
    let x = e; const q = qte(e), garder = y => { const z = { ...y, ...(e.id ? { id: e.id } : {}), ...(e.dit && !y.dit ? { dit: e.dit } : {}) }; delete z.deja; return z; };
    if (plus) { x = garder(doser(e, Math.round((q + v) * 100) / 100)); faits.push({ g: 'change', nom: e.nom, de: q, a: qte(x), piece: parPiece }); }
    else if (sorte === 'precision') { const sure = n.estime && !e.estime && typeof n.qte !== 'number' && !parPiece; x = garder(sure ? doser(n, q) : n); if (sure) delete x.estime; faits.push({ g: 'precise', nom: n.nom, de: e.nom }); }
    else if (!n.estime && v !== q) { x = garder(doser(e, v)); delete x.estime; delete x.habituel; faits.push({ g: 'change', nom: e.nom, de: q, a: v, piece: parPiece }); }
    else if (!n.estime && e.estime) { x = garder(e); delete x.estime; delete x.habituel; }
    L[k] = x; pris.add(x);
  }
  return { items: L, faits };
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

racine.Fusion = { lien, fusionner, assembler, dire, reprend };
})(typeof globalThis !== 'undefined' ? globalThis : window);
