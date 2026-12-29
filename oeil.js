/* oeil.js : ce que la photo apprend de l'athlète. Chaque ligne venue d'une photo garde ce que l'IA a cru voir (« oeil » : son mot, ses grammes, l'aliment trouvé),
   à côté de ce qui a été enregistré. L'appli en tire quatre choses : de combien la photo se trompe sur ses quantités, les aliments qu'elle confond,
   ceux qu'elle invente, et ceux qu'elle ne voit pas, comme l'huile. Tout se relit dans les repas notés, sur le téléphone. Fonctions pures. */
(function (racine) {
'use strict';
const S = racine.Saisie, cle = racine.Habitudes.cle, ident = i => i.code ? i.src + i.code : i.src + '|' + i.nom, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const mediane = l => { const t = l.slice().sort((a, b) => a - b), n = t.length; return n ? (n % 2 ? t[(n - 1) / 2] : (t[n / 2 - 1] + t[n / 2]) / 2) : null; };
const rond = g => g >= 100 ? Math.round(g / 10) * 10 : g >= 20 ? Math.round(g / 5) * 5 : Math.max(1, Math.round(g));
/* Des nombres comme on les dit : 350 g, pas 345. */
const joli = g => g >= 200 ? Math.round(g / 50) * 50 : g >= 60 ? Math.round(g / 10) * 10 : Math.max(5, Math.round(g / 5) * 5);
/* Ce qui fait l'essentiel de son énergie : la photo ne se trompe pas pareil sur des pâtes, de la viande ou de la salade. */
const sorte = i => { if (!(i.g > 0) || (i.k || 0) / i.g < 0.6) return 'legume'; const G = 4 * (i.G || 0), P = 4 * (i.P || 0), L = 9 * (i.L || 0), m = Math.max(G, P, L); return m === G ? 'feculent' : m === P ? 'viande' : 'gras'; };
/* Le vrai poids face au poids vu. Pesé cru, on compare l'énergie : la photo, elle, voit du cuit. */
const rapport = (i, o) => { const p = S.paire(i), r = p && p.etat === 'cru' && o.k > 0 && i.k > 0 ? i.k / o.k : i.g > 0 && o.g > 0 ? i.g / o.g : 0; return r > 0.25 && r < 5 ? r : 0; };

/* Un poids sûr met tout le reste de l'assiette à la même échelle. Mesuré le 29 décembre 2026 sur 7 plats pesés, lus trois fois : l'erreur sur l'assiette passe de 40 à 19 %, et suivre à moitié fait moins bien. */
const suivre = k => k;
/* À l'œil, l'IA se trompe d'environ moitié d'une assiette à l'autre (écart-type de 0,41 en échelle de rapports, sur 10 plats). */
const FLOU = 0.41;
/* Les quantités à proposer autour de ce que la photo voit. sien : sa portion habituelle. */
function paliers(g, sien) {
  const l = [g], loin = (v, e) => l.every(x => Math.abs(Math.log(x / v)) > e); if (sien && loin(sien, 0.12)) l.push(sien); for (const k of [2, 1.4, 0.6]) if (loin(joli(g * k), 0.16)) l.push(joli(g * k)); return l.sort((a, b) => a - b);
}

/* Chacun compte selon sa précision : des portions toujours pareilles disent plus que la photo, des portions qui changent, presque rien. En échelle de rapports : 0,25 veut dire « à un quart près ». */
const ecart = l => { if (l.length < 2) return 0.35; const x = l.map(Math.log), m = x.reduce((a, b) => a + b, 0) / x.length; return Math.max(0.05, Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1))); };

/* La même photo, relue avec une autre consigne : chaque aliment garde son vrai poids, et note ce que la photo voit maintenant. vus : les lignes lues, avec leur « oeil ». */
function relire(items, vus) {
  const U = racine.Fusion, pris = new Set(); let n = 0; const L = items.map(i => {
    if (!i.oeil) return i; const { oeil: o, ...x } = i, v = vus.find(v => !pris.has(v) && v.oeil.c === o.c) || vus.find(v => !pris.has(v) && (U.lien(v, x) || U.lien(x, v))); if (!v) return x; pris.add(v); n++; const { ok, non, sur } = o; return { ...x, oeil: { ...v.oeil, ...(ok ? { ok } : {}), ...(non ? { non } : {}), ...(sur ? { sur } : {}) } };
  }); return n ? L : null;
}

function creer(e) {
  let de = null, depuis, N, Q, M;
  /* Refait seulement quand les repas changent. Du plus récent au plus ancien ; les plus vieux comptent moins. */
  function lire() {
    const d0 = (e.reglages || {}).oeilDepuis || ''; if (de === e.repas && depuis === d0) return; de = e.repas; depuis = d0; N = new Map(); Q = []; M = [];
    const mettre = (o, x) => { for (const k of new Set([o.c, cle(o.n || '')])) if (k) { const l = N.get(k); if (l) l.push(x); else N.set(k, [x]); } };
    const l = e.repas.filter(r => (r.oeil || (r.items || []).some(i => i.oeil)) && (!d0 || String(r.maj || r.cree || '') > d0)).sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : String(a.hm) < String(b.hm) ? 1 : -1).slice(0, 60);
    l.forEach((r, m) => {
      const f = (r.oeil || {}).f || '', vus = (r.items || []).filter(i => i.oeil); for (const i of vus) {
        const o = i.oeil, a = ident(i), autre = a !== o.c && !memePlat(i, o); mettre(o, { a: autre ? a : '', i, n: o.n, p: autre || o.sur ? 1 : 0.5 }); const x = i.estime && !o.ok ? 0 : rapport(i, o); if (x && !o.non) Q.push({ f, a, s: sorte(i), r: Math.log(x), p: (i.estime ? o.ok : 1) * Math.pow(0.92, m) });
      }
      for (const o of (r.oeil || {}).ote || []) mettre(o, { a: null, n: o.n, p: 1 }); M.push({ vus: vus.map(ident), plus: (r.items || []).filter(i => !i.oeil) });
    });
  }
  /* Le même aliment pesé cru au lieu de cuit n'est pas une confusion. */
  const memePlat = (i, o) => { const p = S.paire(i); return !!p && (i.src + p.cuit === o.c || i.src + p.cru === o.c); };
  const moyenne = (l, vers, n) => { let s = vers * n, p = n; for (const q of l) { s += q.r * q.p; p += q.p; } return s / p; };
  /* De combien il faut corriger la photo : cet aliment d'abord, puis sa sorte, puis tout. Une seule correction compte à moitié. f : l'IA et sa consigne, qui ont chacune leur défaut. */
  function facteur(i, f) {
    lire(); const l = Q.filter(q => q.f === f); if (!l.length) return 1; const s = sorte(i), a = ident(i), tout = moyenne(l, 0, 1), sa = moyenne(l.filter(q => q.s === s), tout, 1.5); return Math.exp(borne(moyenne(l.filter(q => q.a === a), sa, 1), -0.7, 1.1));
  }
  return {
    facteur,
    /* La quantité à retenir : ce que la photo voit, corrigé, puis rapproché de sa portion habituelle quand elle est connue. portions : celles qu'il a données lui-même. */
    peser(i, g, f, portions = []) {
      let v = g * facteur(i, f); const n = portions.length; if (n) { const w = n / (n + 1) * FLOU ** 2 / (FLOU ** 2 + Math.max(0.2, ecart(portions)) ** 2); v = Math.exp((1 - w) * Math.log(v) + w * Math.log(borne(mediane(portions), v * 0.5, v * 2))); } return { g: rond(v), k: v / g };
    },
    /* Ce que la photo a cru voir, et ce que c'était les autres fois. faire : 'change' (à chaque fois), 'demande' (déjà arrivé), 'ote' (toujours retiré). */
    juger(nom, c) {
      lire(); const l = (N.get(c) || N.get(cle(nom)) || []).slice(0, 6), p = new Map(); for (const x of l) { const y = p.get(x.a) || { p: 0, n: 0, i: x.i }; y.p += x.p; y.n++; p.set(x.a, y); }
      const garde = (p.get('') || { p: 0 }).p, top = [...p].filter(([a]) => a !== '').sort((x, y) => y[1].p - x[1].p)[0]; if (!top) return null; const [a, y] = top;
      if (a === null) return y.n > 1 && !garde ? { faire: 'ote', fois: y.n } : null; if (y.n > 1 && y.p > 2 * garde) return { faire: 'change', i: y.i, fois: y.n }; return l[0].a === a || y.p > garde ? { faire: 'demande', i: y.i, fois: y.n } : null;
    },
    /* Ce qu'il ajoute à la main quand il photographie ce plat-là. codes : ce qui est dans l'assiette. */
    souvent(codes, n = 3) {
      lire(); const T = new Map(); for (const m of M.slice(0, 30)) if (m.vus.some(c => codes.includes(c))) for (const i of m.plus) { const k = ident(i); if (codes.includes(k)) continue; const x = T.get(k) || { n: 0, i }; x.n++; T.set(k, x); } return [...T.values()].sort((a, b) => b.n - a.n).slice(0, n);
    },
    /* Ce qui a été appris, pour le Profil. */
    appris(f) {
      lire(); const noms = [], pris = new Set(), portions = new Map(), l = Q.filter(q => !f || q.f === f); for (const [k, x] of N) { const c = x.filter(y => y.a), g = c[0]; if (!g || pris.has(g)) continue; const m = c.filter(y => y.a === g.a); for (const y of m) pris.add(y); noms.push({ vu: g.n, est: g.i.nom, fois: m.length }); }
      const par = new Map(); for (const r of e.repas) for (const i of r.items || []) if (i.oeil) par.set(ident(i), i); for (const q of l) portions.set(q.a, (portions.get(q.a) || 0) + 1);
      return { repas: M.length, noms, tout: l.length ? Math.exp(moyenne(l, 0, 1)) : 1, n: l.length, portions: [...portions].filter(([a]) => par.has(a)).map(([a, n]) => ({ nom: par.get(a).nom, k: facteur(par.get(a), f || l[0].f), n })).sort((x, y) => y.n - x.n).slice(0, 6) };
    }
  };
}
racine.Oeil = { creer, relire, ident, rond, rapport, suivre, paliers };
})(typeof globalThis !== 'undefined' ? globalThis : window);
