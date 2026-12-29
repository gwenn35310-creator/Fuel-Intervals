/* scan.js : lit un code-barres sur une photo, puis la fiche du produit dans Open Food Facts. Gratuit, sans clé et sans IA.
   Seul le numéro du code part sur le réseau, jamais la photo. Le lecteur (tiers/zxing) n'est chargé qu'à la première photo. */
(function (racine) {
'use strict';
const FICHE = 'https://world.openfoodfacts.org/api/v2/product/', CHAMPS = 'code,product_name,product_name_fr,brands,quantity,product_quantity,serving_size,serving_quantity,nutrition_data_per,nutriments,categories_tags';
const panne = (code, texte) => Object.assign(new Error(texte), { code });
let module = null;
const lecteur = () => module ||= new Promise((ok, ko) => {
  const s = document.createElement('script'), wasm = new URL('tiers/zxing.wasm', document.baseURI).href; s.src = 'tiers/zxing.js'; s.onerror = () => { module = null; s.remove(); ko(panne('fiche', 'Le lecteur de codes n\'a pas pu être chargé.')); };
  s.onload = () => { const Z = racine.ZXingWASM; Z.prepareZXingModule({ overrides: { locateFile: () => wasm }, fireImmediately: true }).then(() => ok(Z), x => { module = null; ko(x); }); }; document.head.append(s);
});
/* Le dernier chiffre d'un code-barres vérifie les autres : un code mal lu se voit. */
const juste = c => /^(?:\d{8}|\d{12,13})$/.test(c) && [...c].reverse().reduce((s, x, i) => s + +x * (i % 2 ? 3 : 1), 0) % 10 === 0;
const ESSAIS = [[1, 0], [0.5, 0], [0.5, 20], [0.5, -20], [0.7, 33], [0.7, -33], [0.35, 0], [0.35, 45], [0.7, 12], [0.7, -12], [1, 25], [1, -25]];
/* Une seule toile pour tous les essais, vidée à la fin : Safari compte la mémoire des toiles, et finit par en refuser. */
function tourner(i, k, a, c) {
  const w = i.width * k, h = i.height * k, r = Math.abs(a) * Math.PI / 180; c.width = Math.round(w * Math.cos(r) + h * Math.sin(r)); c.height = Math.round(w * Math.sin(r) + h * Math.cos(r)); const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#888'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.rotate(a * Math.PI / 180); x.drawImage(i, -w / 2, -h / 2, w, h); return x.getImageData(0, 0, c.width, c.height);
}
/* Le code d'une photo, ou null. Deux lectures doivent être d'accord ; une seule suffit si c'est la première, bien nette. */
async function code(blob) {
  const Z = await lecteur(); let i; try { i = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { i = await createImageBitmap(blob); }
  const toile = document.createElement('canvas'); try {
    const cote = Math.max(i.width, i.height), base = Math.min(1, 1600 / cote), vus = new Map(); for (const [n, [k, a]] of ESSAIS.entries()) { const l = await Z.readBarcodes(tourner(i, base * k, a, toile), { formats: ['EAN-13', 'EAN-8', 'UPC-A'], tryHarder: true, maxNumberOfSymbols: 1 }), t = l[0] && l[0].text; if (!t || !juste(t)) continue; const v = (vus.get(t) || 0) + 1; vus.set(t, v); if (v > 1) return t; if (n > 7) break; }
    return vus.size === 1 ? [...vus.keys()][0] : null;
  } finally { toile.width = toile.height = 0; if (i.close) i.close(); }
}

/* ───────── La fiche du produit ───────── */
const nombre = v => { const x = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return typeof x === 'number' && isFinite(x) && x >= 0 ? x : null; }, rond = (v, d = 1) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d;
/* « NAKD Protein Cacao Noisette - 135g (3x1p) » → « Nakd Protein Cacao Noisette » */
function nommer(nom, marque) {
  let n = String(nom || '').replace(/\s+/g, ' ').replace(/\s*[-–,(]?\s*\b\d+ ?x ?\d+(?:[.,]\d+)? ?(?:g|gr|ml|cl|l|p|barres?|gels?|pots?|sachets?|gourdes?|biscuits?)\b.*$/i, '').replace(/\s*[-–,(]?\s*\b(?:x ?\d+(?: x .*)?|\d+(?:[.,]\d+)? ?(?:g|gr|kg|ml|cl|l))\)?(?: ?\([^)]*\))?\s*$/i, '').replace(/[\s,]*\b(?:bar )?x ?\d*$/i, '').replace(/[\s,]*\d+ (?:barres?|bars?|pots?|gourdes?|gels?)(?: de)?$/i, '').replace(/[\s,;:(–-]+$/, '').replace(/^[\s,;:–-]+/, '').trim();
  n = n.split(' ').map(m => /^[A-ZÀ-Þ'’.]{4,}$/.test(m) ? m.charAt(0) + m.slice(1).toLowerCase() : m).join(' '); const s = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); if (marque && s(n).startsWith(s(marque) + ' ') && /^[a-zà-ÿ0-9]/i.test(n.slice(marque.length + 1).trim()) && n.length > marque.length + 5) n = n.slice(marque.length + 1).trim(); return (n.charAt(0).toUpperCase() + n.slice(1)).slice(0, 80);
}
/* La sorte de produit, pour le reconnaître quand l'athlète dit « un yaourt ». Les catégories d'abord, le nom sinon. */
const RAYONS = [['gel', /energy-gels/], ['barre', /(?:cereal|energy|protein|sport|fruit|nut)[a-z-]*-bars/], ['yaourt', /yogurts|skyrs|fromages-blancs|petits-suisses|fermented-dairy-desserts|faisselles/], ['cereale', /breakfast-cereals|mueslis|granolas|cereal-flakes|rolled-oats/], ['compote', /compotes/], ['pain', /:breads|toasts|rusks|crispbreads|tortillas|wraps/], ['jambon', /:hams|white-hams/], ['fromage', /:cheeses/], ['confiture', /:jams|honeys|marmalades/], ['soupe', /:soups/], ['lait', /:milks|plant-based-milk|milk-substitutes|dairy-drinks/], ['jus', /:juices|fruit-juices|nectars/], ['biscuit', /:biscuits|cookies|:cakes/], ['chocolat', /:chocolates|dark-chocolates|milk-chocolates/], ['pates', /:pastas/], ['riz', /:rices/]];
const sorte = (nom, cat = '') => (RAYONS.find(([, re]) => re.test(cat)) || Object.entries(racine.Fusion ? racine.Fusion.SORTES : {}).find(([, re]) => re.test(String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())) || [''])[0];
/* D'une fiche Open Food Facts aux champs de Saisie.produit. manque : ce que la fiche ne dit pas. */
function lire(p, ean) {
  const N = p.nutriments || {}, dose = nombre(p.serving_quantity), pour = k => { const a = nombre(N[k + '_100g']); if (a != null) return a; const b = nombre(N[k + '_serving']); return b != null && dose > 0 ? b * 100 / dose : null; }, cat = (p.categories_tags || []).join(' '), marque = String(p.brands || '').split(',')[0].trim().slice(0, 40), nom = nommer(p.product_name_fr || p.product_name, marque);
  let k = pour('energy-kcal'); if (k == null) { const j = pour('energy-kj') ?? pour('energy'); if (j != null) k = j / 4.184; } const v = { G: pour('carbohydrates'), P: pour('proteins'), L: pour('fat'), k, sel: pour('salt') ?? (pour('sodium') != null ? pour('sodium') * 2.5 : null) }, tout = nombre(p.product_quantity);
  /* Une eau n'a souvent aucune valeur sur sa fiche : zéro. Et aucune eau à boire ne dépasse 0,5 g de sel pour 100 ml : au-delà, la fiche s'est trompée d'une virgule. */
  if (/en:(?:[a-z-]*-)?waters\b/.test(cat) && !/flavou?red|sweetened/.test(cat)) { for (const c of ['G', 'P', 'L', 'k']) v[c] ??= 0; if (v.sel > 0.6) v.sel /= 10; }
  const gel = /energy-gel/.test(cat) || /^gels?\b/i.test(nom), barre = /(?:cereal|energy|protein|sport)[a-z-]*-bars|bars?\b/.test(cat), n = +(/\(?\b(\d) (?:barres?|bars?|biscuits?|gels?)\b/i.exec(p.serving_size || '') || [])[1] || 1, g1 = dose > 0 ? dose / n : null, seul = tout > 0 && tout <= 120 ? tout : null, u = gel ? g1 || seul : barre && g1 >= 12 && g1 <= 120 ? g1 : null, f = u ? u / 100 : 1;
  const boisson = /beverages|drinks|waters|milks|juices/.test(cat), portion = u || (dose > 0 && dose <= 800 && dose !== 100 ? dose : tout > 0 && tout <= (boisson ? 600 : 220) ? tout : dose === 100 && tout > 0 ? null : dose), belle = portion > 250 && !boisson && !u && portion === tout ? null : portion;
  /* Prête à boire : elle compte aussi dans « Boire ». Une poudre ou un sirop, non. */
  const prete = boisson && !u && v.G != null && v.G <= 25 && !/powder|preparation|instant|syrup|concentrat/.test(cat) && (!p.quantity || /\d ?(?:ml|cl|dl|l|litres?)\b/i.test(p.quantity)), eau = prete ? Math.round(100 - v.G - (v.P || 0) - (v.L || 0)) : 0;
  const x = { nom: nom || (marque ? 'Produit ' + marque : ''), marque, par: u ? 'unite' : '100', genre: gel ? 'gel' : barre && u ? 'barre' : '', G: rond(v.G == null ? null : v.G * f), P: rond((v.P || 0) * f), L: rond((v.L || 0) * f), k: v.k == null ? null : Math.round(v.k * f), sel: rond(v.sel == null ? null : v.sel * f, 2), g: rond(belle), ...(eau > 0 ? { eau } : {}) };
  return { ean, sorte: sorte(x.nom, cat), champs: x, manque: [!x.nom && 'nom', v.G == null && 'G'].filter(Boolean) };
}
/* Rend { ean, champs, manque }, ou null si Open Food Facts ne connaît pas ce code. */
async function fiche(ean) {
  let r; const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); try { r = await fetch(FICHE + encodeURIComponent(ean) + '.json?fields=' + CHAMPS, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw panne('fiche', navigator.onLine === false ? 'Pas de réseau : je ne peux pas chercher ce produit.' : 'Open Food Facts ne répond pas. Réessaie dans un moment.'); } finally { clearTimeout(t); }
  if (r.status === 404) return null; if (!r.ok) throw panne('fiche', 'Open Food Facts ne répond pas. Réessaie dans un moment.'); let d; try { d = await r.json(); } catch { throw panne('fiche', 'Open Food Facts a répondu dans une forme que je ne connais pas.'); } return d && d.status && d.product ? lire(d.product, ean) : null;
}
racine.Scan = { code, fiche, lire, nommer, sorte, juste };
})(typeof globalThis !== 'undefined' ? globalThis : window);
