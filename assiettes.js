/* assiettes.js : traduit une cible (glucides, protéines, lipides) en repas concret.
   Chaque modèle liste des aliments (codes Ciqual) avec un rôle :
   F = quantité fixe, G = féculent, S = sucré qui complète, P = protéines, L = matière grasse.
   Les quantités ajustables sont [mini, maxi, pas] en grammes. */
(function (racine) {
'use strict';
const borne = (x, a, b) => Math.min(b, Math.max(a, x));

const MODELES = {
  petitdej: [
    { n: 'Porridge', l: [['32140', 'G', 40, 120, 10], ['19041', 'F', 250], ['13005', 'F', 120], ['31008', 'S', 0, 45, 5], ['19724', 'P', 0, 250, 25], ['15000', 'L', 0, 40, 5]] },
    { n: 'Tartines', l: [['7007', 'G', 60, 220, 10], ['31024', 'S', 20, 70, 10], ['19646', 'P', 50, 250, 25], ['16400', 'L', 5, 25, 5], ['2070', 'F', 200]] },
    { n: 'Muesli et skyr', l: [['32113', 'G', 50, 130, 10], ['19724', 'P', 100, 300, 25], ['13005', 'F', 120], ['31008', 'S', 0, 45, 5], ['15005', 'L', 0, 30, 5]] },
    { n: 'Pain complet et œufs', l: [['7110', 'G', 80, 240, 20], ['22010', 'P', 50, 150, 50], ['13187', 'F', 100], ['31008', 'S', 0, 45, 5], ['16400', 'L', 0, 20, 5]] },
    { n: 'Céréales', l: [['32005', 'G', 50, 140, 10], ['19041', 'F', 300], ['13005', 'F', 120], ['31008', 'S', 0, 40, 5], ['19646', 'P', 0, 250, 25], ['15202', 'L', 0, 30, 5]] }
  ],
  collation: [
    { n: 'Banane et pain d\'épices', l: [['13005', 'F', 120], ['23200', 'G', 0, 80, 20], ['19593', 'P', 0, 250, 125]] },
    { n: 'Compote et barre', l: [['13187', 'F', 90], ['31113', 'G', 25, 75, 25], ['19508', 'P', 0, 180, 180]] },
    { n: 'Pain et miel', l: [['7007', 'G', 30, 100, 10], ['31008', 'S', 10, 30, 5], ['19593', 'P', 0, 250, 125]] }
  ],
  dejeuner: [
    { n: 'Pâtes au poulet', v: 1, l: [['9811', 'G', 100, 420, 10], ['36018', 'P', 40, 200, 10], ['20021', 'F', 150], ['17270', 'L', 5, 20, 5], ['12118', 'L', 0, 40, 10], ['7007', 'S', 0, 60, 10], ['13187', 'S', 0, 200, 100], ['15005', 'L', 0, 30, 5]] },
    { n: 'Riz au saumon', v: 1, l: [['9125', 'G', 100, 400, 10], ['25996', 'P', 60, 180, 10], ['20351', 'F', 150], ['17270', 'L', 0, 20, 5], ['7007', 'S', 0, 60, 10], ['13005', 'S', 0, 120, 120], ['12110', 'L', 0, 40, 10]] },
    { n: 'Semoule, pois chiches, poulet', v: 1, l: [['9683', 'G', 100, 400, 10], ['20507', 'F', 75], ['36006', 'P', 40, 200, 10], ['25018', 'F', 200], ['17270', 'L', 0, 20, 5], ['13025', 'S', 0, 260, 130], ['12066', 'L', 0, 60, 10]] },
    { n: 'Pommes de terre et steak', v: 1, l: [['4026', 'G', 200, 560, 20], ['6251', 'P', 50, 200, 10], ['20030', 'F', 150], ['17130', 'L', 5, 20, 5], ['7007', 'S', 0, 130, 10], ['12001', 'L', 0, 60, 10], ['13187', 'S', 0, 100, 100]] },
    { n: 'Riz, lentilles, œufs', l: [['9104', 'G', 80, 380, 10], ['20360', 'F', 150], ['22010', 'P', 50, 200, 50], ['20027', 'F', 150], ['17270', 'L', 0, 20, 5], ['13005', 'S', 0, 120, 120], ['12066', 'L', 0, 60, 10], ['7007', 'S', 0, 60, 10]] },
    { n: 'Wraps au thon', v: 1, l: [['7815', 'G', 60, 240, 60], ['26039', 'P', 56, 168, 28], ['20276', 'F', 120], ['13004', 'L', 0, 120, 20], ['39212', 'S', 0, 230, 115], ['12118', 'L', 0, 40, 10]] },
    { n: 'Pâtes, tofu, pesto', l: [['9811', 'G', 100, 420, 10], ['20904', 'P', 40, 220, 20], ['20276', 'F', 120], ['11179', 'L', 10, 50, 10], ['7007', 'S', 0, 60, 10], ['13187', 'S', 0, 200, 100], ['12120', 'L', 0, 30, 5]] }
  ],
  gouter: [
    { n: 'Banane, pain d\'épices, yaourt', l: [['13005', 'F', 120], ['23200', 'G', 0, 120, 20], ['19593', 'P', 0, 375, 125], ['15000', 'L', 0, 40, 5]] },
    { n: 'Pain et chocolat', l: [['7007', 'G', 30, 140, 10], ['31005', 'L', 10, 40, 10], ['19724', 'P', 0, 250, 25], ['13187', 'S', 0, 180, 90]] },
    { n: 'Fromage blanc, barre, fruit', l: [['31113', 'G', 25, 75, 25], ['19646', 'P', 100, 300, 50], ['13039', 'F', 150], ['31008', 'S', 0, 30, 5], ['15005', 'L', 0, 30, 5]] },
    { n: 'Riz au lait', l: [['39212', 'G', 115, 345, 115], ['19724', 'P', 0, 250, 25], ['13187', 'S', 0, 180, 90], ['15000', 'L', 0, 40, 5]] },
    { n: 'Smoothie', l: [['19041', 'F', 250], ['13005', 'F', 120], ['32140', 'G', 0, 80, 10], ['31008', 'S', 0, 30, 5], ['19724', 'P', 0, 150, 25], ['15202', 'L', 0, 30, 5]] }
  ]
};
MODELES.diner = MODELES.dejeuner;

/* Féculents pesés crus : ce que donne 100 g cuits. */
const CRU = { '9811': [0.43, 'crues'], '9871': [0.43, 'crues'], '9104': [0.43, 'cru'], '9125': [0.42, 'cru'], '9683': [0.42, 'crue'] };

function val(al, g) { const v = al.v; return { k: v[0] * g / 100, G: v[1] * g / 100, S: (v[2] || 0) * g / 100, P: v[3] * g / 100, L: v[4] * g / 100, F: (v[5] || 0) * g / 100, Na: (v[6] || 0) * g * 3.93, eau: (v[7] || 0) * g / 100 }; }

/* « 120 g », « 1 banane (120 g) » ou « 4 tranches (160 g) » quand la quantité tombe sur une portion usuelle. */
const LIQUIDE = /^(Lait|Jus|Boisson|Eau|Thé|Café|Cola|Limonade|Bière|Vin|Chocolat chaud)/;
function quantite(al, g) {
  const nom = al.n || al.nom || '', unite = LIQUIDE.test(nom) ? ' ml' : ' g', U = (al.u || []).filter(x => !/nuage|filet$|noisette/.test(x[0]));
  const u = U.find(x => Math.abs(x[1] - g) <= Math.max(1, g * 0.03));
  if (u) return u[0] + ' (' + g + unite + ')';
  const n = U.find(x => /^1 (?!petit|gros|grand|assiette|bol|portion|poignée|part|verre|louche)/.test(x[0]) && Math.abs(g / x[1] - Math.round(g / x[1])) < 0.03 && g / x[1] > 1 && g / x[1] <= 6);
  if (!n) return g + unite;
  const mot = n[0].slice(2);
  return Math.round(g / n[1]) + ' ' + (/^c\. /.test(mot) ? mot : mot.replace(/^\S+/, m => /[sx]$/.test(m) ? m : m + 's')) + ' (' + g + unite + ')';
}

/* Compose une assiette qui approche la cible. Trois passages suffisent : chaque rôle corrige ce que les autres apportent. */
function composer(type, cible, rang, base, o = {}) {
  let liste = MODELES[type] || MODELES.gouter;
  if (o.vege) liste = liste.filter(m => !m.v);
  const m = liste[((rang % liste.length) + liste.length) % liste.length];
  const L = m.l.map(([c, r, a, b, p]) => ({ al: base.get(c), r, g: a, min: a, max: r === 'F' ? a : b, pas: p || 1 })).filter(x => x.al);
  const tot = k => L.reduce((s, x) => s + val(x.al, x.g)[k], 0);
  const regler = (role, k) => {
    for (const x of L) if (x.r === role) {
      const d = x.al.v[{ G: 1, P: 3, L: 4 }[k]]; if (!d) continue;
      x.g = borne(Math.round((x.g + (cible[k] - tot(k)) * 100 / d) / x.pas) * x.pas, x.min, x.max);
      if (x.pas >= 50 && x.min % x.pas) x.g = borne(x.min + Math.round((x.g - x.min) / x.pas) * x.pas, x.min, x.max);
    }
  };
  for (let i = 0; i < 4; i++) {
    for (const x of L) if (x.r === 'S' || x.r === 'L') x.g = x.min;   // on repart des quantités minimales
    regler('G', 'G'); regler('S', 'G'); regler('P', 'P'); regler('L', 'L');
  }
  const items = L.filter(x => x.g > 0).map(x => ({ src: 'ciqual', code: x.al.c, nom: x.al.n, g: x.g, qte: quantite(x.al, x.g), cru: CRU[x.al.c] ? Math.round(x.g * CRU[x.al.c][0] / 5) * 5 + ' g ' + CRU[x.al.c][1] : '', ...arr(val(x.al, x.g)) }));
  return { nom: m.n, rang: liste.indexOf(m), nb: liste.length, items, G: Math.round(tot('G')), P: Math.round(tot('P')), L: Math.round(tot('L')), k: Math.round(tot('k')) };
}
const arr = v => { const r = {}; for (const k in v) r[k] = Math.round(v[k] * 10) / 10; return r; };

racine.Assiettes = { MODELES, composer, val, arr, quantite };
})(typeof globalThis !== 'undefined' ? globalThis : window);
