/* pendant.js : la fiche « Pendant ». Après une séance, ce qui a été bu et mangé se choisit au doigt, plusieurs choses à la fois : l'eau, ses boissons, ses gels,
   puis tous les produits. La pesée avant et après est au même endroit, parce que les deux ensemble donnent la sueur. Toute valeur venue d'ailleurs passe par esc(). */
(function (racine) {
'use strict';
const V = racine.Vues, M = racine.Moteur, B = racine.Boissons, P = racine.Pesees, PA = racine.PeseesApp, HA = racine.Habitudes, { esc } = racine.Graphes, { heure, hhmm } = racine.Calcul, { nomDe, copie, parUnite } = racine.Noter;
const EAU = '18066', LITRES = [250, 500, 750, 1000];
/* Ce qui se mange souvent en roulant ou en courant, sans marque : banane, compote, dattes, pâtes de fruits, pain d'épices, raisins secs. [code Ciqual, grammes, nom de la portion] */
const SIMPLES = [['13005', 120, '1 banane'], ['13187', 90, '1 gourde'], ['13011', 24, '3 dattes'], ['31014', 25, '1 pâte'], ['23200', 60, '3 tranches'], ['13046', 30, '1 poignée']], SODAS = [['18018', 330]];
const MIEN = { course: 'ta course', velo: 'ton vélo', natation: 'ta natation', muscu: 'ta muscu', elliptique: 'ton elliptique' };

/* ───────── Les rayons ───────── */
/* Chaque carte : { k, nom, sous, lignes(n) } ; ml pour l'eau, dont les prises s'additionnent. Les siens d'abord, puis ce qui a déjà servi, puis le reste par marque. */
function rayons({ alim, etat, siennes = [], marque = '' }) {
  const R = etat.reglages, vus = new Map(); for (const r of etat.repas) for (const i of r.items || []) if (i.code) vus.set(i.src + i.code, (vus.get(i.src + i.code) || 0) + 1);
  const carte = (a, q, part = '') => { const l = alim.ligne(a, q), v = B.volume([l]); return { k: a.src + a.code, a, nom: nomDe(a), sous: [part, v >= 50 ? B.mesure(v) : '', l.G >= 0.5 ? V.nb(l.G) + ' g' : '', l.caf > 0 ? V.nb(l.caf) + ' mg de caféine' : ''].filter(Boolean).join(' · '), lignes: n => [alim.ligne(a, q * n)] }; };
  const perso = etat.mesProduits.map(p => { const q = p.par === 'unite' ? 1 : p.portion, a = q > 0 && alim.un('perso', p.id, etat.mesProduits); return a && { g: p.genre || '', c: carte(a, q) }; }).filter(Boolean), produits = t => etat.produits.filter(p => t.includes(p.t)).map(p => carte(alim.un('produit', p.id), 1)), simples = l => l.map(([c, g, part]) => { const a = alim.un('ciqual', c); return a && carte(a, g, part); }).filter(Boolean);
  const rang = c => c.a.src === 'perso' ? 0 : vus.has(c.k) ? 1 : c.a.code === R.gel || c.a.code === R.bidon ? 2 : /^(?:xx|mz)-/.test(c.a.code) || c.a.src === 'ciqual' ? 3 : 4, ranger = l => l.filter(c => !marque || c.a.marque === marque).map((c, n) => [c, n]).sort(([a, i], [b, j]) => rang(a) - rang(b) || (vus.get(b.k) || 0) - (vus.get(a.k) || 0) || (rang(a) === 4 ? String(a.a.marque).localeCompare(String(b.a.marque), 'fr') : 0) || i - j).map(([c]) => c);
  const miens = f => perso.filter(x => f(x.g)).map(x => x.c), habit = siennes.map(x => ({ k: 'h' + x.items.map(i => i.code || i.nom).join('+') + '@' + Math.round(B.volume(x.items) / 50), un: x.items.length === 1 && x.items[0].code ? x.items[0].src + x.items[0].code : '', nom: B.nom(x.items), sous: B.detail(x.items), lignes: n => x.items.map(i => HA.doser(copie(i), (parUnite(i) ? i.qte : i.g) * n)) })), deja = new Set(habit.map(x => x.un));
  const eau = alim.un('ciqual', EAU), boire = ranger(miens(g => g === 'boisson').concat(produits(['boisson']), simples(SODAS))).filter(c => !deja.has(c.k));
  return { boire: (marque || !eau ? [] : LITRES.map(ml => ({ k: 'eau' + ml, ml, nom: B.mesure(ml), sous: 'eau', lignes: n => [alim.ligne(eau, ml * n)] })).concat(habit)).concat(boire), gels: ranger(miens(g => g === 'gel' || g === 'pate').concat(produits(['gel', 'pate']))), manger: ranger(miens(g => !['gel', 'pate', 'boisson'].includes(g)).concat(simples(SIMPLES), produits(['barre']))) };
}
/* Deux fois la même chose dans une séance : une seule ligne, qui grandit. */
const quantite = i => parUnite(i) ? i.qte : i.g, meme = (a, b) => (a.code || b.code ? a.src === b.src && a.code === b.code : a.nom === b.nom) && parUnite(a) === parUnite(b);
const joindre = (A, L) => { const l = A.map(i => ({ ...i })); for (const y of L) { const k = l.findIndex(i => meme(i, y)); if (k < 0) l.push(y); else l[k] = HA.doser(l[k], quantite(l[k]) + quantite(y)); } return l; };

/* o : { $, etat, ui, K, alim, ecrire, completer, bulle, fermer, idNeuf, nu, boissons, pesees, noter, modifier } */
function creer(o) {
  const { $, etat, alim } = o; let e = null, cartes = new Map();
  const jour = () => o.K().jour(e.date), seance = () => jour().seances.find(s => s.id === e.id), moment = () => jour().moments.find(m => m.ids.includes(e.id)), num = v => PA.kilos(v, o.K().q.poids), virgule = x => x > 0 ? String(x).replace('.', ',') : '';
  /* Une boisson notée à part, à l'heure de la séance ou juste après : elle a peut-être été bue pendant. */
  const voisines = s => { const suiv = jour().seances.find(x => x.debut >= s.fin && x.id !== s.id); return jour().boissons.filter(r => r.t >= s.debut - 10 && r.t <= Math.min(s.fin + 90, suiv ? suiv.debut : 1e9)).slice(0, 3); };
  const pesable = s => s.sport !== 'muscu' && s.min >= 30 && (s.statut === 'faite' || e.date === etat.auj);
  function ouvrir(id, v) {
    const date = o.ui().date; e = { date, id, n: new Map(), marque: '', kg: null }; const s = seance(); if (!s) { e = null; return; } e.kg = kgDe(s); rendre(); if (!$('d-pendant').open) $('d-pendant').showModal();
    $('d-pendant').querySelector('.d-corps').scrollTop = 0; for (const r of $('pd-corps').querySelectorAll('.rayon')) r.scrollLeft = 0; if (v === 'pesee' && $('pd-pesee')) { $('pd-pesee').scrollIntoView({ block: 'end' }); $('pd-av').focus({ preventScroll: true }); }
  }
  const kgDe = s => ({ av: virgule((s.pesee || {}).avant), ap: virgule((s.pesee || {}).apres), ch: !!s.chaleur });

  /* ───────── Affichage ───────── */
  const carte = c => { const n = (e.n.get(c.k) || { n: 0 }).n, d = ' data-k="' + esc(c.k) + '"'; return '<div class="choix' + (n ? ' pris' : '') + '"' + d + '><button type="button" data-a="pd-plus"' + d + ' aria-label="' + esc(c.nom + (c.sous ? ', ' + c.sous : '')) + '. ' + (n ? n + ' pris. ' : '') + 'Ajouter"><b>' + (n > 1 ? '<i>' + n + ' ×</i> ' : '') + esc(c.nom) + '</b><small>' + esc(c.sous) + '</small></button><button type="button" class="moins" data-a="pd-moins"' + d + ' aria-label="Enlever ' + esc(c.nom) + '"' + (n ? '' : ' hidden') + '>−</button></div>'; };
  function rendre() {
    if (!e) return; const s = seance(); if (!s) return; const m = moment(), corps = $('pd-corps'), x = [...corps.querySelectorAll('.rayon')].map(r => r.scrollLeft), R = rayons({ alim, etat, siennes: o.boissons(e.date), marque: e.marque }), tous = R.boire.concat(R.gels, R.manger); cartes = new Map(tous.map(c => [c.k, c]));
    const marques = [...new Set(etat.produits.filter(p => ['gel', 'pate', 'boisson', 'barre'].includes(p.t) && !/^(?:Sans marque|Maison)$/.test(p.m)).map(p => p.m))].sort((a, b) => a.localeCompare(b, 'fr')), deja = s.luPendant ? s.luPendant.repas : [], a = voisines(s), cible = s.pendant.cible;
    const rayon = (t, l, plus = '') => l.length ? '<section><div class="titre-r"><h3>' + t + '</h3>' + plus + '</div><div class="rayon defile" role="group" aria-label="' + t + '">' + l.map(carte).join('') + '</div></section>' : '';
    $('pd-titre').textContent = 'Pendant ' + (MIEN[s.sport] || 'ta séance');
    corps.innerHTML = '<p class="doux">' + esc(s.nom) + ', ' + heure(s.debut) + (s.statut !== 'faite' && cible >= 10 ? '. Au moins ' + cible + ' g de glucides' + (s.sport !== 'natation' && s.pendant.eau ? ', environ ' + B.mesure(s.pendant.eau) : '') : '') + '.</p>' +
      (m && m.l.length > 1 ? '<div class="puces defile" role="group" aria-label="Séance">' + m.l.map(y => '<button class="puce" type="button" data-a="pd-seance" data-id="' + esc(y.id) + '" aria-pressed="' + (y.id === s.id) + '">' + esc(y.nom) + '</button>').join('') + '</div>' : '') +
      (deja.length ? '<div><p class="petit-titre">Déjà noté</p><ul class="prises">' + deja.map(r => V.prise(r, ' ')).join('') + '</ul></div>' : '') +
      a.map(r => '<div class="question"><p>' + esc(B.nom(r.items)) + ', ' + B.mesure(B.volume(r.items)) + ', à ' + heure(r.t) + '</p><button class="btn creux" type="button" data-a="pd-prendre" data-id="' + esc(r.id) + '">C\'était pendant</button></div>').join('') +
      rayon('Boire', R.boire) + rayon('Gels', R.gels, '<select id="pd-marque" class="puce" aria-label="Une seule marque"><option value="">Toutes les marques</option>' + marques.map(t => '<option' + (t === e.marque ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>') + rayon('À manger', R.manger) + (tous.length ? '' : '<p class="doux">Chargement des produits…</p>') +
      '<div class="rang"><button class="btn fin" type="button" data-a="pd-autre">Autre chose</button></div>' +
      (pesable(s) ? '<section class="pesee" id="pd-pesee"><h3>Ma pesée<span>si tu l\'as faite</span></h3><div class="deux-c">' + ['av', 'ap'].map(k => '<div class="champ"><label for="pd-' + k + '">' + (k === 'av' ? 'Juste avant' : 'Juste après') + '</label><span class="qte"><input id="pd-' + k + '" inputmode="decimal" autocomplete="off" value="' + esc(e.kg[k]) + '"><span>kg</span></span></div>').join('') + '</div><label class="coche petite"><input type="checkbox" id="pd-ch"' + (e.kg.ch ? ' checked' : '') + '> À la chaleur</label><div class="conseils" id="pd-sueur" role="status"></div></section>' : '');
    [...corps.querySelectorAll('.rayon')].forEach((r, n) => { r.scrollLeft = x[n] || 0; }); total();
  }
  /* Les lignes choisies : toute l'eau n'en fait qu'une. */
  function lignes() { let ml = 0; const l = []; for (const { c, n } of e.n.values()) if (c.ml) ml += c.ml * n; else l.push(...c.lignes(n)); const a = ml && alim.un('ciqual', EAU); return (a ? [alim.ligne(a, ml)] : []).concat(l).reduce((x, y) => joindre(x, [y]), []).map(copie); }
  function peser(L = lignes()) {
    const s = seance(), p0 = s.pesee || {}, avant = num(e.kg.av), apres = num(e.kg.ap), faux = e.kg.av.trim() && !avant ? 'avant' : e.kg.ap.trim() && !apres ? 'après' : '', bu = p0.bu > 0 && !L.length && !s.luPendant ? p0.bu : 0, p = { ...(p0.perte && !apres ? { perte: p0.perte } : {}), ...(avant ? { avant } : {}), ...(apres ? { apres } : {}), ...(bu ? { bu } : {}) }, pesee = Object.keys(p).some(k => k !== 'bu') ? p : null, J = jour();
    const R = o.K().repasDe(e.date).concat(L.length ? [{ type: 'pendant', seance: s.id, t: s.debut + s.min / 2, items: L }] : []), b = pesee && P.bilans(J.seances.map(x => x.id === s.id ? { ...x, pesee, chaleur: e.kg.ch } : x), { matin: J.poids, repas: R, now: J.auj ? etat.now : 1e9 }).find(x => x.id === s.id); return { pesee, faux, b, s };
  }
  function total() {
    const L = lignes(), t = M.total(L), ml = B.volume(L), z = $('pd-sueur'); $('pd-total').textContent = L.length ? [t.G >= 0.5 || !ml ? V.nb(t.G) + '\u00a0g' : '', ml ? B.mesure(ml).replace(' ', '\u00a0') : ''].filter(Boolean).join(' · ') : ''; const eau = [...e.n.values()].reduce((x, y) => x + (y.c.ml || 0) * y.n, 0); $('pd-reste').textContent = L.length ? (eau ? ['Eau ' + B.mesure(eau)] : []).concat([...e.n.values()].filter(x => !x.c.ml).map(x => (x.n > 1 ? x.n + ' × ' : '') + x.c.nom)).join(', ') : 'Touche ce que tu as pris. Deux fois si tu en as pris deux.';
    if (z) { const { b, faux } = peser(L); z.innerHTML = faux ? '<p>Écris le poids ' + faux + ' comme 68,5.</p>' : b ? PA.resultat(b, { salee: o.pesees().salee(e.date), passe: e.date < etat.auj }) : ''; }
  }
  function toucher(k, d) {
    const c = (e.n.get(k) || {}).c || cartes.get(k); if (!c) return; const n = Math.max(0, Math.min(20, ((e.n.get(k) || {}).n || 0) + d)); n ? e.n.set(k, { c, n }) : e.n.delete(k);
    const z = $('pd-corps').querySelector('.choix[data-k="' + CSS.escape(k) + '"]'); if (z) { const tenu = document.activeElement && z.contains(document.activeElement) ? document.activeElement.dataset.a : ''; z.outerHTML = carte(c); if (tenu) { const y = $('pd-corps').querySelector('.choix[data-k="' + CSS.escape(k) + '"] [data-a=' + (n ? tenu : 'pd-plus') + ']'); if (y) y.focus({ preventScroll: true }); } } total();
  }

  /* ───────── Enregistrer ───────── */
  /* Une seule prise par séance : ce qui s'ajoute la rejoint. suite : ce qu'on ouvre après, sans rien dire. */
  async function enregistrer(suite) {
    const L = lignes(), { pesee, faux, b, s } = peser(L), D = [], date = e.date; if (faux) { total(); $('pd-pesee').scrollIntoView({ block: 'end' }); return false; }
    if (L.length) {
      const a = etat.repas.filter(r => r.date === date && r.type === 'pendant' && r.seance === s.id && (r.items || []).length).pop(), id = a ? a.id : o.idNeuf('r'), quand = new Date().toISOString();
      if (!await o.ecrire('repas', id, a ? { ...o.nu(a), items: joindre(a.items, L), maj: quand } : { date, type: 'pendant', seance: s.id, hm: hhmm(s.debut + s.min / 2), items: L, cree: quand, maj: quand })) return false; D.push(() => o.ecrire('repas', id, a ? o.nu(a) : null)); e.n.clear();
    }
    const x = {}; if (pesable(s)) { const p = o.pesees().complete(s, pesee, e.kg.ch, b); if (JSON.stringify(p || null) !== JSON.stringify(s.pesee || null)) x.pesee = p; if (e.kg.ch !== !!s.chaleur) x.chaleur = e.kg.ch; } if (L.length && s.rienPris) x.rienPris = null;
    if (Object.keys(x).length) { const f = await o.completer(s.id, x, date); if (!f) return false; D.push(f); }
    if (suite) return true; o.fermer(); if (!D.length) return true; const t = M.total(L), ml = B.volume(L), dit = [t.G >= 0.5 ? V.nb(t.G) + ' g de glucides' : '', ml ? B.mesure(ml) : ''].filter(Boolean).join(' et ');
    o.bulle((L.length ? 'Pendant : ' + (dit || 'noté') + '. ' : '') + (x.pesee && b ? (b.boire ? 'Bois encore ' + B.mesure(b.boire) + '.' : b.sueur >= 0.1 ? 'Sueur : environ ' + P.kg(b.sueur) + ' L.' : 'Pesée notée.') : L.length ? '' : 'Pesée enregistrée'), async () => { for (const f of D.reverse()) await f(); }); return true;
  }
  const actions = {
    pendant: b => ouvrir(b.dataset.id, b.dataset.v), 'pendant-non': async b => { const f = await o.completer(b.dataset.id, { rienPris: true }); if (f) o.bulle('Noté : rien pendant', f); },
    'pd-plus': b => toucher(b.dataset.k, 1), 'pd-moins': b => toucher(b.dataset.k, -1), 'pd-seance': b => { e.id = b.dataset.id; e.kg = kgDe(seance()); rendre(); },
    'pd-prendre': async b => { const s = seance(), r = etat.repas.find(x => x.id === b.dataset.id); if (r) await o.ecrire('repas', r.id, { ...o.nu(r), type: 'pendant', seance: s.id, hm: hhmm(s.debut + s.min / 2), maj: new Date().toISOString() }); },
    'pd-autre': async () => { const { id, date } = e; if (await enregistrer(true)) { o.fermer(); o.noter({ date, autour: { id, dans: id, cle: 'pendant' } }); } }
  };
  return {
    ouvrir, actions, enregistrer, rendre, arreter: () => { e = null; },
    changer(x) { if (!e || x.id !== 'pd-marque') return false; e.marque = x.value; rendre(); return true; },
    taper(x) { const k = { 'pd-av': 'av', 'pd-ap': 'ap', 'pd-ch': 'ch' }[x.id]; if (!e || !k) return false; e.kg[k] = k === 'ch' ? x.checked : x.value; total(); return true; }
  };
}

racine.Pendant = { creer, rayons, joindre };
})(typeof globalThis !== 'undefined' ? globalThis : window);
