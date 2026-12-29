/* habitudes.js : ce que l'athlète mange souvent. Un mot déjà dit retrouve l'aliment choisi ce jour-là, et la quantité habituelle.
   Tout se lit dans les repas notés : rien de plus n'est enregistré, sauf les mots dits (« dit ») et le choix fait à la main (« choisi »).
   Fonctions pures : e est l'état de l'appli, alim la recherche d'aliments. */
(function (racine) {
'use strict';
const { plat } = racine.Saisie, sing = w => w.length > 3 && !/(ss|is|us|as|noix)$/.test(w) ? w.replace(/[sx]$/, '') : w;
const cle = s => plat(s).replace(/[^a-z0-9% ]+/g, ' ').split(' ').filter(w => w && !/^(?:de|du|des|d|la|le|les|l|un|une|au|aux|a|maison)$/.test(w)).map(sing).join(' ');
/* « Céréales chocolatées » est une sorte de céréales ; « Pain au chocolat » n'est pas une sorte de pain, ni « Pommes de terre » une pomme. */
const famille = nom => { const W = plat(nom).split(/[^a-z0-9%]+/).filter(Boolean); return W.length < 2 || !/^(?:au|aux|a|de|d|du|des|en|et|dessert|blanc|chaud|chaude|composee?|cantonais|poids|soufflee?s?|pane|panee|crue?s?|la|le|sale|salee?|seche?s?|secs?|fumee?)$/.test(W[1]) ? sing(W[0]) : ''; };
const GENRES = { gel: 'gel', bidon: 'boisson', boisson: 'boisson', barre: 'barre' };
const mediane = l => { const t = l.slice().sort((a, b) => a - b), n = t.length; return n ? (n % 2 ? t[(n - 1) / 2] : (t[n / 2 - 1] + t[n / 2]) / 2) : null; }, rond = g => g >= 100 ? Math.round(g / 10) * 10 : g >= 20 ? Math.round(g / 5) * 5 : Math.max(1, Math.round(g));
const qte = i => typeof i.qte === 'number' ? i.qte : i.g, ident = i => i.code ? i.src + i.code : i.src + '|' + i.nom;

function creer(e, alim) {
  let de = null, par = null, mots = null, familles = null;
  /* Refait seulement quand les repas changent. Du plus récent au plus ancien. */
  function lire() {
    if (de === e.repas) return; de = e.repas; par = new Map(); mots = new Map(); familles = new Map();
    const L = e.repas.filter(r => (r.items || []).length).sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : String(a.hm) < String(b.hm) ? 1 : -1);
    for (const r of L) for (const i of r.items) {
      const k = ident(i); if (!par.has(k)) par.set(k, { i, n: 0, sures: [] }); const x = par.get(k); x.n++; if (!i.estime && qte(i) > 0 && x.sures.length < 8) x.sures.push(qte(i));
      if (i.dit) { const m = cle(i.dit), a = mots.get(m); if (m && (!a || (i.choisi && !a.choisi))) mots.set(m, i); }
      const f = famille(i.nom); if (f) { if (!familles.has(f)) familles.set(f, new Map()); const g = familles.get(f); g.set(k, (g.get(k) || 0) + 1); }
    }
  }
  /* Une ligne du journal redevient un aliment, ou elle-même quand elle n'est pas dans les tables. */
  const rendre = i => { if (!i) return null; if (i.code) { const a = alim.un(i.src, i.code, e.mesProduits); if (a) return { a }; } return qte(i) > 0 && i.k >= 0 ? { ligne: i } : null; };
  return {
    /* « céréales » → les céréales qu'il mange. defaut : ce que la page prendrait d'elle-même. */
    pour(nom, defaut) {
      lire(); const m = cle(nom); if (!m) return null; const x = mots.get(m); if (x && x.choisi) { const y = rendre(x); return y && y.a ? { ...y, q: qte(x) } : y; }
      const p = (e.mesProduits || []).find(p => [p.nom, (p.marque ? p.marque + ' ' : '') + p.nom].concat(p.alias || []).some(y => cle(y) === m)); if (p) return { a: alim.un('perso', p.id, e.mesProduits) };
      /* « du skyr », quand il a son skyr dans ses produits. Plusieurs : le plus mangé, sinon la page demande. */
      const g0 = GENRES[m], miens = (e.mesProduits || []).filter(y => g0 ? y.genre === g0 : !y.genre && cle(y.nom).split(' ')[0] === m); if (miens.length === 1) return { a: alim.un('perso', miens[0].id, e.mesProduits) };
      if (miens.length > 1) { const vus = miens.map(y => [(par.get('perso' + y.id) || { n: 0 }).n, y]).sort((a, b) => b[0] - a[0]), tot = vus.reduce((a, b) => a + b[0], 0), un = y => alim.un('perso', y.id, e.mesProduits); if (vus[0][0] > 1 && vus[0][0] >= 0.6 * tot) return { a: un(vus[0][1]) }; return { options: vus.slice(0, 6).map(([, y]) => [un(y), y.par === 'unite' ? 1 : y.portion || 100]) }; }
      if (m.includes(' ')) return null; const g = familles.get(m); if (!g) return null; const total = [...g.values()].reduce((a, b) => a + b, 0), [k, n] = [...g].sort((a, b) => b[1] - a[1])[0], d = defaut && defaut.src + defaut.code; if (k === d) return null;
      const vague = !defaut || /\(moyenne\)|^Gel énergétique|^Boisson énergétique|^Barre énergétique/.test(defaut.nom); return n >= (vague ? 1 : 2) && n >= total * 0.5 ? rendre(par.get(k).i) : null;
    },
    /* Sa quantité habituelle pour cet aliment : la médiane des dernières qu'il a données lui-même. */
    portion(a) { lire(); const x = a && par.get(a.src + a.code); if (!x || !x.sures.length) return null; const v = mediane(x.sures); return alim.compte(a) ? Math.round(v * 100) / 100 : rond(v); },
    /* Les quantités qu'il a données lui-même, en grammes, les dernières d'abord. */
    portions(a) { lire(); const x = a && par.get(a.src + a.code); return x && !alim.compte(a) ? x.sures.slice() : []; },
    frequents() { lire(); return new Map([...par].map(([k, x]) => [k, x.n])); },
    /* Les repas qu'il refait à ce moment-là : notés au moins deux fois sur les quinze derniers, à un aliment près. Le plus refait d'abord, avec ses dernières quantités. */
    courants(type, date, n = 2) {
      const jours = new Map(); for (const r of e.repas) if (r.type === type && r.date < date && (r.items || []).length) { const d = jours.get(r.date); if (d) d.items = d.items.concat(r.items); else jours.set(r.date, { date: r.date, type, hm: r.hm, items: r.items }); }
      const l = [...jours.values()].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 15), S = l.map(r => new Set(r.items.map(ident))), nom = s => [...s].sort().join(), pareil = (a, b) => { let c = 0; for (const x of a) if (b.has(x)) c++; return c / (a.size + b.size - c) >= 0.6; }, out = []; let libres = l.map((_, i) => i);
      while (out.length < n) {
        let g = []; for (const i of libres) { const v = libres.filter(j => pareil(S[i], S[j])); if (v.length > g.length) g = v; } if (g.length < 2) break;
        const m = new Map(); for (const j of g) m.set(nom(S[j]), (m.get(nom(S[j])) || 0) + 1); const max = Math.max(...m.values()); out.push({ repas: l[g.find(j => m.get(nom(S[j])) === max)], fois: g.length }); libres = libres.filter(j => !g.includes(j));
      } return out;
    },
    /* Sans habitude encore : le dernier repas de ce moment-là, s'il a moins d'une semaine. */
    dernier(type, date, depuis) { return e.repas.filter(r => r.type === type && r.date < date && r.date >= depuis && (r.items || []).length).sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : String(a.hm) < String(b.hm) ? 1 : -1)[0] || null; },
    /* Le repas à recopier : celui d'hier, celui de tout à l'heure, ou le plus fréquent de ce moment-là. */
    repas({ quand, type }, date, moment, decaler) {
      const plein = r => (r.items || []).length, t = type || moment; if (quand === 'hier') return e.repas.find(r => r.date === decaler(date, -1) && r.type === t && plein(r)) || null;
      if (quand === 'jour') { const l = e.repas.filter(r => r.date === date && plein(r) && r.type !== 'pendant' && r.type !== moment).sort((a, b) => a.hm < b.hm ? 1 : -1); return (type ? l.find(r => r.type === type) : l[0]) || null; }
      const [u] = this.courants(t, date, 1); if (u) return u.repas; const l = e.repas.filter(r => r.type === t && plein(r) && r.date < date).sort((a, b) => a.date < b.date ? 1 : -1), n = new Map(); for (const r of l.slice(0, 40)) { const k = r.items.map(ident).sort().join(); n.set(k, (n.get(k) || 0) + 1); } const top = [...n].sort((a, b) => b[1] - a[1])[0]; return top ? l.find(r => r.items.map(ident).sort().join() === top[0]) : null;
    },
    cle
  };
}
/* Remet une ligne à une autre quantité, valeurs comprises. */
function doser(i, q) { const base = qte(i), k = base ? q / base : 0, y = { ...i }; for (const c of ['k', 'G', 'S', 'P', 'L', 'F', 'Na', 'eau', 'caf']) if (y[c]) y[c] = Math.round(i[c] * k * 10) / 10; if (typeof i.qte === 'number') { y.qte = q; y.g = Math.round((i.g || 0) * k * 10) / 10; } else y.g = Math.round(q); return y; }

racine.Habitudes = { creer, doser, cle };
})(typeof globalThis !== 'undefined' ? globalThis : window);
