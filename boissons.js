/* boissons.js : ce qui se boit et apporte aussi du sucre ou du sel. Les eaux que la dictée déforme (« ceinture » pour Saint-Yorre),
   les mélanges dans une bouteille (« avec un tiers de jus de raisin »), et les boissons qui reviennent, proposées d'une touche.
   Fonctions pures. redire passe avant tout le reste et remet la phrase en quantités simples : « 770 ml de Saint-Yorre et 380 ml de jus de raisin ». */
(function (racine) {
'use strict';
const L = 'a-zà-ÿœ', AV = '(^|[^' + L + '])', FIN = '(?=[^' + L + ']|$)', re = (s, d = 'gi') => new RegExp(s, d);

/* ───────── Ce que la dictée déforme ───────── */
const CEINTURE = '(?:ceintures?|cintures?|sintures?|saintures?|centures?)', PAS_BOIRE = '(?! (?:cardio|card|fr[ée]quence|porte|abdo|lest|noire|lombaire|connect|d\'hydratation|de (?:course|running|trail|force|muscu|s[ée]curit|gourde|hydratation|natation|nage)))';
const RECIPIENT = '(?:bouteilles?|bidons?|gourdes?|verres?|canettes?|shakers?|carafes?|litres?|cl|ml|l|centilitres?|millilitres?|tiers|quarts?|moiti[ée]|demi(?:e|es)?|eau|gorg[ée]es?|peu|reste|fond|rempli(?:e|s|es)?)';
const ENTENDU = [
  [re(AV + '(?:(?:saint|sain|sein|ceint|cint|sint|st)e?s?\\.?[ -]?(?:y|hy|i|hi|j|ll)(?:o|au|eau)r+(?:e|es|t|d|k|g|s|x)?|sainte?[ -](?:hiers?|yeurs?))' + FIN), '$1Saint-Yorre'],
  [re(AV + '((?:bouteille|bidon|gourde|verre)s? de )(?:cinq|5) ?h(?:eures?)?' + FIN), '$1$2Saint-Yorre'],
  [re(AV + '(' + RECIPIENT + ' (?:(?:de |d\')?\\d+(?:[.,]\\d+)? ?(?:ml|cl|l|millilitres?|centilitres?|litres?)? )?(?:de |d\'|avec |à |a |en )?(?:de |du |la |ma |une? |un peu de )*)' + CEINTURE + FIN + PAS_BOIRE), '$1$2Saint-Yorre'],
  [re(AV + CEINTURE + '(?=[ ,+]+(?:(?:et|avec|plus|coup[ée]e?|m[ée]lang[ée]e?|moiti[ée]|à|au|ou|une?|le|la|du|de la|de|\\d+|ml|cl|tiers|quart|deux) |de l\'|d\'|l\'|\\+ ?)*(?:jus|sirops?|raisins?|coca|limonade|eau)' + FIN + ')'), '$1Saint-Yorre'],
  [re(AV + '((?:bu|bois|boit|boire|rebu|reboire) (?:une? |de la |la |ma |deux |trois |un peu de |\\d+ )?(?:grande? |petite? |bonne )?)' + CEINTURE + FIN + PAS_BOIRE), '$1$2Saint-Yorre'],
  [re('^(\\s*(?:une? |de la |la |ma |deux |\\d+ )?)' + CEINTURE + '(?=[\\s.!]*$)'), '$1Saint-Yorre'],
  [re(AV + '(?:vichy|eau(?: de)?)[ -]+(?=Saint-Yorre)'), '$1'],
  [re(AV + '(' + RECIPIENT + ' (?:de |d\')?(?:la |ma |du )?|(?:une? |de la |du |eau de ))vichy' + FIN + '(?! c[ée]lestin)'), '$1$2Vichy Célestins'], // pas les carottes
  /* « un 33 cl » s'entend 133 ou 103 : personne ne mesure 103 cl. */
  [/(^|[^\d.,])1[03]3(?= ?(?:cl|centilitres?)(?:[^a-z]|$))/gi, '$133']
];

/* ───────── Un mélange dans une bouteille ───────── */
const FRUIT = '(?:pommes?|raisins?(?: (?:rouge|blanc|noir)s?)?|oranges?|ananas|pamplemousses?|tomates?|cerises?|cranberry|grenades?|mangues?|poires?|abricots?|p[êe]ches?|citrons?|betteraves?|fruits?(?: rouges)?|multifruits?|carottes?|myrtilles?|cassis|cl[ée]mentines?|mandarines?)';
const EAUX = '(?:eau(?: (?:gazeuse|p[ée]tillante|plate|min[ée]rale|du robinet|fra[iî]che|froide|ti[èe]de|de source))?|saint-yorre|vichy(?: c[ée]lestins?)?|badoit|perrier|qu[ée]zac|rozana|salvetat|san[ -]pellegrino|[ée]vian|vittel|volvic|cristall?ine|contrex|h[ée]par)';
const DOUX = '(?:jus(?: (?:de |d\')?' + FRUIT + ')?|raisins?|coca(?:[ -]cola)?(?: z[ée]ro| light)?|cola|limonade|orangina|sirop(?: (?:de |d\')?[' + L + ']+)?|th[ée](?: (?:glac[ée]|vert|noir))?|ice[ -]?tea|lait(?: (?:de |d\')[' + L + ']+)?|boisson (?:iso(?:tonique)?|[ée]nerg[ée]tique|d\'effort))';
const LIQ = '(' + EAUX + '|' + DOUX + ')' + FIN, NB = '(?:((?:(?:une?|la|ma) )?demie?|(?:la )?moiti[ée] d\'une?|une?|deux|trois|quatre|\\d+|ma|mon|mes|la|le|cette|ce)[ -])?(?:(?:grande?s?|petite?s?|gros(?:se)?s?|bon(?:ne)?s?) )?';
const CONT = '(bouteille|bidon|gourde|shaker|carafe|verre|canette|thermos)s?', VOL = '(?:,? (?:de |d\'|à |a |en )?(\\d+(?:[.,]\\d+)?)(?!\\d) ?(ml|millilitres?|cl|centilitres?|l|litres?)?' + FIN + '(?! ?(?:g|gr|grammes?|h|heures?|min|minutes?|%|:)' + FIN + ')|,? (?:d\'|de )(?:un |une |1 )?(demi[ -]litre|litre et demi|litre)' + FIN + ')?';
const PART = '((?:(?:un|le|1) )?tiers|1 ?\\/ ?3|(?:les )?(?:deux|2)[ -]tiers|2 ?\\/ ?3|(?:(?:un|le|1) )?quart|1 ?\\/ ?4|(?:les )?(?:trois|3)[ -]quarts?|3 ?\\/ ?4|(?:(?:la|une) )?moiti[ée]|1 ?\\/ ?2|\\d{1,2} ?(?:%|pour ?cents?))';
const DE = '(?:de la |de l\'|du |des |de |d\'|en |au |à la |à l\'|avec du |avec de la |avec de l\')?', LIEN = '(?:[ ,+:]+(?:et|avec|plus|puis|où|dont|dedans|dans laquelle|dans lequel|je|on|j\'ai|mets|mis|met|rajout[ée]e?|ajout[ée]e?|compl[ée]t[ée]e?|m[ée]lang[ée]e?|coup[ée]e?|rempli(?:e|s)?|par|à|a|de|du|c\'est|il y a|y a|environ|à peu près|genre|ensuite|après)' + FIN + ')*[ ,+:]+';
const COMPLETE = '(?:compl[ée]t|rempl|mets|met |mis |mettre|rajout|ajout|vers)', LIBRE = n => '[^.;\\n]{0,' + n + '}?';
/* Ce que contient le récipient quand sa taille n'est pas dite. Les grandes bouteilles de Saint-Yorre et de Vichy font 1,15 L. */
const TAILLES = { bouteille: 500, bidon: 500, gourde: 500, shaker: 500, carafe: 1000, verre: 200, canette: 330, thermos: 500 }, GRANDES = /^(?:saint|vichy)/i, LITRE = /^(?:badoit|perrier|qu|rozana|salvetat|san)/i;
const nombre = x => /demi|moiti/i.test(x || '') ? 0.5 : ({ deux: 2, trois: 3, quatre: 4 }[String(x || '').toLowerCase()] || (/^\d/.test(x || '') ? +x : 1));
const taille = (cont, v, u, mots, ...liqs) => {
  if (mots) return /^demi/i.test(mots) ? 500 : /demi$/i.test(mots) ? 1500 : 1000; const n = v ? parseFloat(v.replace(',', '.')) : 0; if (n > 0) return Math.round(n * (/^(?:cl|cen)/i.test(u || '') ? 10 : /^l/i.test(u || '') ? 1000 : u ? 1 : n <= 12 ? 1000 : n < 100 ? 10 : 1));
  const c = String(cont || 'bouteille').toLowerCase(); return c === 'bouteille' && liqs.some(l => GRANDES.test(l)) ? 1150 : c === 'bouteille' && liqs.some(l => LITRE.test(l)) ? 1000 : cont ? TAILLES[c] : 500;
};
const part = s => { const x = s.toLowerCase(), m = /^(\d+) ?\/ ?(\d+)/.exec(x), p = /^(\d{1,2}) ?(?:%|pour)/.exec(x); return m ? m[1] / m[2] : p ? p[1] / 100 : /tiers/.test(x) ? (/deux|2/.test(x) ? 2 / 3 : 1 / 3) : /quart/.test(x) ? (/trois|3/.test(x) ? 0.75 : 0.25) : 0.5; };
const nommer = l => /^raisin/i.test(l) ? 'jus de ' + l : l, dose = (ml, l) => Math.round(ml / 10) * 10 + ' ml ' + (/^[aeiouéèêô]/i.test(l) ? 'd\'' : 'de ') + nommer(l), deux = (x, a, y, b) => dose(x, a) + ' et ' + dose(y, b);
const pareil = (a, b) => a.toLowerCase() === b.toLowerCase();
const EGAL = '(?:moiti[ée][ -](?:et )?moiti[ée]|moiti[ée] de chaque|(?:à )?parts [ée]gales|(?:50|cinquante)[ \\/-](?:50|cinquante))' + FIN;
const MELANGES = [
  /* « Saint-Yorre et jus de raisin, moitié moitié » */
  [re(AV + NB + '(?:' + CONT + VOL + ' (?:de |d\'|avec )?)?' + DE + LIQ + '(?:' + LIEN + ')' + DE + LIQ + '[ ,]+(?:à )?' + EGAL), (x, av, n, c, v, u, m, a, b) => { if (pareil(a, b)) return x; const V = nombre(n) * taille(c, v, u, m, a, b) / 2; return av + deux(V, a, V, b); }],
  /* « une bouteille de Saint-Yorre : j'en bois un tiers, puis je complète avec du jus de raisin ». Le tiers bu compte aussi ; un tiers jeté, non. */
  [re(AV + NB + CONT + VOL + ' (?:de |d\')' + LIQ + VOL + LIBRE(70) + '[ ,\']' + PART + FIN + LIBRE(100) + '[ ,\'](?=' + COMPLETE + ')' + LIBRE(60) + '[ \']' + LIQ), (x, av, n, c, v1, u1, m1, a, v2, u2, m2, f, b) => { if (pareil(a, b)) return x; const V = nombre(n) * taille(c, v1 || v2, u1 || u2, m1 || m2, a, b), p = part(f); return av + deux(V * (/(?:^|[ '])(?:bu|bois|boit|boire)(?![a-z])/i.test(x) ? 1 : 1 - p), a, V * p, b); }],
  [re(AV + '((?:bu|bois|boit|boire|vid|enl[eè]v|retir)[' + L + ']* )' + PART + ' (?:de |d\')(?:la |l\'|ma |mon |une? |cette |ce )?' + CONT + VOL + ' (?:de |d\')' + LIQ + VOL + LIBRE(100) + '[ ,\'](?=' + COMPLETE + ')' + LIBRE(60) + '[ \']' + LIQ), (x, av, verbe, f, c, v1, u1, m1, a, v2, u2, m2, b) => { if (pareil(a, b)) return x; const V = taille(c, v1 || v2, u1 || u2, m1 || m2, a, b), p = part(f); return av + (/^(?:bu|boi)/i.test(verbe) ? verbe : 'bois ') + deux(V * (/(?:^|[ '])(?:bu|bois|boit|boire)(?![a-z])/i.test(x) ? 1 : 1 - p), a, V * p, b); }],
  /* « une bouteille de Saint-Yorre avec un tiers de jus de raisin » */
  [re(AV + NB + CONT + VOL + ' (?:de |d\'|avec (?:de la |de l\'|du )?)' + LIQ + VOL + LIEN + PART + ' (?:(?:de (?:la |ma )?bouteille|du bidon|de bidon) )?' + DE + LIQ), (x, av, n, c, v1, u1, m1, a, v2, u2, m2, f, b) => { if (pareil(a, b)) return x; const V = nombre(n) * taille(c, v1 || v2, u1 || u2, m1 || m2, a, b), p = part(f); return av + deux(V * (1 - p), a, V * p, b); }],
  /* « un bidon de 750 moitié eau moitié jus », « deux tiers de Saint-Yorre et un tiers de jus » */
  [re(AV + NB + CONT + VOL + LIEN + PART + ' ' + DE + LIQ + LIEN + '(?:(?:' + PART + '|(?:le |du )?reste) )?' + DE + LIQ), (x, av, n, c, v, u, m, f, a, g, b) => { if (pareil(a, b)) return x; const V = nombre(n) * taille(c, v, u, m, a, b), p = part(f); return av + deux(V * p, a, V * (1 - p), b); }],
  [re(AV + PART + ' ' + DE + LIQ + LIEN + PART + ' ' + DE + LIQ + '(?: dans ' + NB + CONT + VOL + ')?'), (x, av, f, a, g, b, n, c, v, u, m) => { const p = part(f); if (pareil(a, b) || Math.abs(p + part(g) - 1) > 0.02) return x; const V = nombre(n) * taille(c || (GRANDES.test(a) || GRANDES.test(b) ? 'bouteille' : 'bidon'), v, u, m, a, b); return av + deux(V * p, a, V * (1 - p), b); }],
  /* « Saint-Yorre avec un tiers de jus de raisin », « un tiers de jus dans ma bouteille de Saint-Yorre » */
  [re(AV + '(?:(?:une?|la|ma|de la|du) )?(saint-yorre|vichy(?: c[ée]lestins?)?|badoit|rozana|perrier)' + FIN + LIEN + PART + ' ' + DE + LIQ), (x, av, a, f, b) => { if (pareil(a, b)) return x; const V = taille('bouteille', '', '', '', a), p = part(f); return av + deux(V * (1 - p), a, V * p, b); }],
  [re(AV + PART + ' ' + DE + LIQ + ' dans ' + NB + CONT + VOL + ' (?:de |d\')' + LIQ + VOL), (x, av, f, b, n, c, v1, u1, m1, a, v2, u2, m2) => { if (pareil(a, b)) return x; const V = nombre(n) * taille(c, v1 || v2, u1 || u2, m1 || m2, a, b), p = part(f); return av + deux(V * (1 - p), a, V * p, b); }],
  /* « 200 ml de jus dans un bidon de 750 de Saint-Yorre » : le bidon contient les deux */
  [re(AV + '(\\d+) ?(ml|millilitres?|cl|centilitres?) (?:de |d\')' + LIQ + ' dans ' + NB + CONT + VOL + ' (?:de |d\')' + LIQ), (x, av, q, uq, b, n, c, v, u, m, a) => { const V = taille(c, v, u, m, a), B = q * (/^c/i.test(uq) ? 10 : 1); return B >= V || pareil(a, b) ? x : av + deux(V - B, a, B, b); }],
  /* « un bidon de 750 de Saint-Yorre avec 60 g de glucides » : l'eau d'un côté, la poudre de l'autre */
  [re(AV + NB + CONT + VOL + ' (?:de |d\')' + LIQ + VOL + LIEN + '(\\d+(?:[.,]\\d+)?) ?(?:g|gr|grammes?) (?:de |d\')(?:glucides?|sucres?|carbs|glucose|malto[' + L + ']*|poudre)' + FIN), (x, av, n, c, v1, u1, m1, a, v2, u2, m2, g) => { const k = nombre(n), V = taille(c, v1 || v2, u1 || u2, m1 || m2, a), G = parseFloat(g.replace(',', '.')); return /^eau/i.test(a) ? av + k + ' ' + c + (k > 1 ? 's' : '') + ' de ' + V + ' ml de ' + g + ' g de glucides' : av + dose(k * V, a) + ' et ' + Math.round(k * G * 10) / 10 + ' g de glucides'; }],
  /* « un bidon de 750 avec 60 g de glucides » : le volume reste */
  [re(AV + '(bidons?|gourdes?|bouteilles?|shakers?)' + VOL + '(?:,? (?:avec|contenant|à|a|dos[ée]e?s? à|et|de|dedans|dans lequel il y a|où il y a|il y a)' + FIN + ')*,? (?:environ )?(\\d+(?:[.,]\\d+)?) ?(?:g|gr|grammes?) (?:de |d\')(?:glucides?|sucres?|carbs|glucose|malto[' + L + ']*)' + FIN + '(?: (?:par|dans chaque|à chaque) (?:bidon|gourde|bouteille))?'), (x, av, c, v, u, m, g) => { const V = v || m ? taille(c, v, u, m) : 0; return V >= 100 && V <= 3000 ? av + (/^b(?:id|ou)/i.test(c) || /^(?:gou|sha)/i.test(c) ? (/s$/i.test(c) ? 'bidons' : 'bidon') : c) + ' de ' + V + ' ml de ' + g + ' g de glucides' : v || /s$/i.test(c) ? x : av + c + ' de ' + g + ' g de glucides'; }],
  /* « un bidon de 750 de Saint-Yorre », « une bouteille de 50 cl de coca », « un bidon avec de la Saint-Yorre » */
  [re(AV + NB + CONT + VOL + ' (?:de |d\'|avec |rempli(?:e|s)? )' + DE + LIQ + VOL), (x, av, n, c, v1, u1, m1, a, v2, u2, m2) => /^(?:eau|boisson|sirop)/i.test(a) ? x : v1 || m1 || v2 || m2 ? av + dose(nombre(n) * taille(c, v1 || v2, u1 || u2, m1 || m2, a), a) : /^(?:jus|lait|th)/i.test(a) || !/ (?:avec|rempli)/i.test(x) ? x : av + (n ? n + ' ' : '') + c + ' de ' + nommer(a)],
  /* « un coca de 33 », « un Perrier de 50 cl » */
  [re(AV + NB + '(coca(?:[ -]cola)?(?: z[ée]ro| light)?|cola|limonade|orangina|ice[ -]?tea|perrier|saint-yorre|vichy(?: c[ée]lestins?)?|badoit|rozana)' + FIN + ' (?:de |en )(\\d+(?:[.,]\\d+)?)(?!\\d)(?: ?(ml|millilitres?|cl|centilitres?|l|litres?))?' + FIN + '(?! ?(?:g|gr|grammes?|%|ans|euros?)' + FIN + ')'), (x, av, n, a, v, u) => av + dose(nombre(n) * taille('bouteille', v, u, '', a), a)],
  /* « Saint-Yorre jus de raisin » : deux boissons, dites sans rien entre elles */
  [re(AV + '(?!eau)' + LIQ.replace('|' + DOUX, '') + ' (?=' + DOUX + FIN + ')'), '$1$2 et '],
  [re(AV + LIQ + ' (?=(?:une?|deux|trois|\\d+) ' + CONT + ' )'), '$1$2, ']
];
/* « ma boisson de récup : Saint-Yorre et jus » : le nom qu'elle a pour l'athlète, puis ce qu'il y a dedans */
const SURNOM = re(AV + '(?:ma|mon|une?|la|le|cette) (?:boisson|bouteille|bidon|gourde|m[ée]lange)s? (?:de |pour (?:la |ma )?)?(?:r[ée]cup(?:[ée]ration)?|d\'habitude|habituel(?:le)?)[ ,:]+(?:(?:avec|c\'est|c\'[ée]tait|donc|soit|compos[ée]e? de|à base de|:) )*(?=(?:(?:une?|deux|trois|les|\\d+) )?(?:' + CONT + '|' + PART + '|(?:de la |du |de l\')?' + LIQ + '|\\d+ ?(?:ml|cl|l)' + FIN + '))');
/* « un coca, 33 cl de coca » : la même boisson, redite avec sa taille */
const REDITE = re(AV + '(?:une? |du |de la |le |la )?' + LIQ + '[ ,]+(?=(?:donc |enfin |soit |environ )?\\d+(?:[.,]\\d+)? ?(?:cl|ml|l|centilitres?|millilitres?|litres?) (?:de |d\')\\2' + FIN + ')');
const redire = t => { let s = String(t); for (const [r, par] of ENTENDU) s = s.replace(r, par); s = s.replace(REDITE, '$1').replace(SURNOM, '$1'); for (const [r, par] of MELANGES) s = s.replace(r, par); return s; };

/* ───────── Les boissons qui reviennent ───────── */
const ident = i => i.code ? i.src + i.code : i.src + '|' + i.nom, boit = i => racine.Moteur.aBoire(i), volume = l => Math.round(l.reduce((a, i) => a + (boit(i) && i.src === 'ciqual' ? i.g : boit(i)), 0)); // 330 ml de cola, dont 297 d'eau
const CHAUDE = /^(?:caf[ée]|th[ée]|infusion|tisane|lait|chocolat|bouillon)/i, EAU = /^(?:eau\b|saint-yorre|vichy|badoit|rozana)/i, PLATE = i => /^eau\b/i.test(i.nom), EFFORT = i => i.src === 'produit' || /^Boisson énergétique/.test(i.nom);
const bue = i => boit(i) >= 50, seulement = l => l.length > 0 && l.every(i => bue(i) || /^Glucides en boisson/.test(i.nom)) && l.some(bue);
/* repas : tous les repas notés. depuis : au-delà, c'est oublié. recent : notée une seule fois, elle reste proposée jusque-là.
   Rend [{ items, hm, type, effort, n }], celles du moment d'abord : une fois compte moitié moins après deux semaines. Ce qui est noté le jour même ne change pas l'ordre, pour que
   deux touches de suite tombent sur le même bouton. À un repas, le café et l'eau n'en sont pas : ils reviennent déjà avec lui.
   Un mélange a de l'eau dedans et reste entier ; un coca et un jus notés ensemble sont deux boissons. */
function habituelles(repas, { date, depuis, recent, max = 4 }) {
  const G = new Map(), jour = d => Date.parse(d + 'T12:00Z') / 864e5, poids = d => d < date ? Math.pow(0.5, (jour(date) - jour(d)) / 14) : 0;
  for (const r of repas) {
    if (r.date > date || r.date < depuis || !(r.items || []).length) continue; const seule = r.type === 'boisson', lots = seule ? (!seulement(r.items) ? [] : r.items.some(i => EAU.test(i.nom)) ? [r.items] : r.items.map(i => [i])) : r.items.filter(i => bue(i) && (r.type === 'pendant' || !CHAUDE.test(i.nom))).map(i => [typeof i.qte === 'number' && i.qte > 1 ? racine.Habitudes.doser(i, 1) : i]);
    for (const l of lots) { if (l.every(PLATE)) continue; const k = l.map(ident).sort().join('|') + '@' + Math.round(volume(l) / 50), x = G.get(k), y = { items: l, hm: r.hm, date: r.date, type: r.type, effort: l.some(EFFORT), n: 1, p: poids(r.date), k }; G.set(k, !x ? y : { ...(y.date >= x.date ? y : x), n: x.n + 1, p: x.p + y.p }); }
  }
  return [...G.values()].filter(x => x.n > 1 || x.date >= recent).sort((a, b) => b.p - a.p || (a.k < b.k ? -1 : 1)).slice(0, max);
}
/* « Saint-Yorre et jus de raisin », « 1,15 L, 62 g de glucides » */
const court = i => (i.marque ? i.marque + ' ' : '') + i.nom.replace(/^Boisson énergétique \((.+) de glucides\)$/, 'Bidon, $1 de glucides').replace(/^Glucides en boisson \((.+)\)$/, '$1 de glucides'), bas = s => /^(?:Saint|Vichy|Badoit|Rozana|Quézac|Coca|Perrier)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
/* Se mesure en millilitres : une boisson de la table, ou un soda scanné. Pas une poudre, ni un bidon compté à l'unité. */
const enMl = i => typeof i.qte !== 'number' && i.g > 0 && i.eau >= 0.75 * i.g && (i.src === 'perso' || boit(i) > 0);
const nom = l => { const n = [...new Set(l.map(court))].map((s, k) => k ? bas(s) : s); return n.length > 1 ? n.slice(0, -1).join(', ') + ' et ' + n[n.length - 1] : n[0] || ''; };
const mesure = ml => ml < 1000 ? Math.round(ml / 10) * 10 + ' ml' : String(Math.round(ml / 10) / 100).replace('.', ',') + ' L';
const detail = l => { const v = volume(l), G = Math.round(l.reduce((a, i) => a + (+i.G || 0), 0)); return [v ? mesure(v) : '', G && !/ g de glucides$/.test(nom(l)) ? G + ' g de glucides' : ''].filter(Boolean).join(', '); };

racine.Boissons = { enMl, bas, redire, habituelles, seulement, bue, nom, detail, mesure, volume, effort: l => l.some(EFFORT) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
