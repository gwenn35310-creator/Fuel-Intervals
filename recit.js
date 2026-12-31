/* recit.js : « Raconte ta journée ». L'athlète dit tout d'un trait, à la voix, au clavier ou en photo. La page range par repas,
   pose des questions courtes, une à la fois, puis enregistre tout d'un coup quand il a vérifié.
   Une phrase claire est comprise sur place (journee.js, saisie.js, nage.js) ; Claude lit le reste. */
(function (racine) {
'use strict';
const S = racine.Saisie, J = racine.Journee, U = racine.Fusion, D = racine.Donnees, M = racine.Moteur, V = racine.Vues, C = racine.Coros, Nage = racine.Nage, N = racine.Noter, B = racine.Boissons, { esc } = racine.Graphes, { enMin, hhmm, heure, NOMS, ORDRE } = racine.Calcul, { puce, croix } = N;
const neuf = date => ({ date, dit: '', texte: '', ecrire: true, repas: [], q: [], ressentis: {}, nages: {}, roles: {}, sensations: {}, annulees: {}, mots: [], pesees: [], natation: null, eau: null, passees: [], complet: false, n: 0, c: 0 });
const MIENS = { velo: 'ton vélo', course: 'ta course', natation: 'ta natation', muscu: 'ta muscu', elliptique: 'ton elliptique' };
const SEC = i => (V.nb(i.g) + ' g de ' + i.nom.replace(/\s*(?:blanc\s+)?cuite?s?\b.*$/i, '').toLowerCase());

/* o : { $, etat, ui, alim, lecteur, K, ecrire, completer, bulle, idNeuf, nu, stock, fermer, local } */
function creer(o) {
  const { $, etat, alim, lecteur } = o, K = () => o.K(), E = () => o.ui().recit, HA = o.habitudes, OE = o.oeil, L = N.editeur(alim, etat, HA);
  let claude = null, dictee = null, voix = null, parle = false, stop = null, photos = [], cliches = [], occupe = false, message = '', dit = '', dite = '', fini = false;
  const usuels = () => { const R = etat.reglages, u = c => c && (alim.un('produit', c) || alim.un('perso', c, etat.mesProduits)); return { gel: u(R.gel), bidon: u(R.bidon), ...(HA ? { memoire: (n, d) => HA.pour(n, d()), portion: a => HA.portion(a), portions: a => HA.portions(a) } : {}), ...(OE ? { oeil: OE } : {}) }; };
  const jour = () => K().jour(E().date), faites = () => jour().seances.filter(s => s.statut === 'faite'), passe = () => E().date < etat.auj;
  const roleDe = s => E().roles[s.id] || s.role, mienne = s => { const j = jour().seances.filter(x => x.sport === s.sport), n = { echauffement: 'ton échauffement', retour: 'ton retour au calme' }[roleDe(s)] || MIENS[s.sport]; return (n || 'ta séance') + ' de ' + V.duree(s.min) + (j.length > 1 ? ', à ' + heure(s.debut) : ''); };
  const id = () => 'a' + (++E().n), marquer = i => (i.id ? i : { ...i, id: id() });

  /* ───────── Les repas rangés ───────── */
  const heureDe = c => { if (c.hm) return enMin(c.hm); if (c.type === 'boisson') return c.date === etat.auj ? etat.now : K().H.gouter; const j = K().jour(c.date); if (c.type === 'pendant') { const s = j.seances.find(x => x.id === c.seance); return s ? s.debut + s.min / 2 : 720; } const x = j.creneaux.find(y => y.id === c.type); return x ? x.h : K().H[c.type] || 720; };
  /* Ce qui est déjà noté pour ce moment-là. Une heure bien différente, c'est un autre repas. */
  const voisins = c => !c.type ? [] : c.type === 'boisson' ? etat.repas.filter(r => r.id === c.lie) : etat.repas.filter(r => r.date === c.date && r.type === c.type && (c.type !== 'pendant' || r.seance === c.seance) && ((r.items || []).length || r.saute || r.rien) && (c.type === 'pendant' || !c.dite || !c.hm || !r.hm || Math.abs(enMin(r.hm) - enMin(c.hm)) <= (['collation', 'gouter'].includes(c.type) ? 45 : 90)));
  const deja = c => etat.repas.filter(r => (c.base || []).includes(r.id)), ligne = (e, v) => { const a = e.code && alim.un(e.src, e.code, etat.mesProduits); return a ? { ...alim.ligne(a, v), ...(e.dit ? { dit: e.dit } : {}), ...(e.choisi ? { choisi: true } : {}) } : racine.Habitudes.doser(e, v); };
  const trier = () => E().repas.sort((a, b) => (a.date === b.date ? heureDe(a) - heureDe(b) : a.date < b.date ? -1 : 1));
  /* La carte part de ce qui est déjà noté, puis chaque phrase la précise. c.zero : ne garder que ce qui vient d'être dit. */
  function composer(c) {
    const V0 = voisins(c), dits = c.dits || []; c.base = V0.map(r => r.id); const vieux = V0.flatMap(r => r.items || []); if (c.zero == null && vieux.length && dits.some(d => d.corrige) && !dits.some(d => d.otes.length || d.lignes.some(n => vieux.some(e => U.lien(n, e))))) c.zero = true;
    let L0 = c.zero ? [] : vieux; const F = []; for (const d of dits) { const f = U.fusionner(L0, d.lignes, { ...d, ligne }); L0 = f.items; F.push(...f.faits); }
    if (!c.saute) c.items = L0.map(i => marquer({ ...i })); c.faits = vieux.length && !c.zero ? F : []; if (V0.length && !c.dite && V0[0].hm) c.hm = V0[0].hm; return c;
  }
  /* La carte change de moment : elle rejoint ce qui y est noté. Les quantités corrigées à la main restent. */
  const deplacer = c => { const avait = (c.base || []).length; if (!avait && !voisins(c).length) return; if (!avait) c.dits = [{ lignes: c.items.map(({ id: _, ...i }) => i), texte: (c.dits || []).map(d => d.texte).join(', '), otes: (c.dits || []).flatMap(d => d.otes) }]; composer(c); };
  /* Un repas change de moment : il rejoint celui qui y est déjà, sinon il s'y déplace. */
  function bouger(c, { type, seance = null, hm = null, dite = !!hm, jour = null }) {
    const e = E(), date = jour == null ? c.date : C.decaler(e.date, jour), d = e.repas.find(y => y !== c && y.type === type && y.date === date && (type !== 'pendant' || y.seance === seance));
    if (!d) { Object.assign(c, { type, seance, date, hm, dite }); deplacer(c); trier(); return c; }
    d.items = U.fusionner(d.items, c.items, { ligne }).items.map(marquer); (d.dits ||= []).push(...(c.dits || [])); d.choix.push(...c.choix); (d.perdus ||= []).push(...(c.perdus || [])); if (c.photo) d.photo = true; e.repas = e.repas.filter(y => y !== c); trier(); return d;
  }
  /* Le moment n'est pas redit : c'est celui du repas dont on reparle, s'il n'y en a qu'un qui colle. */
  const deviner = (x, c, brut) => { if (x.type) return; const e0 = E(), deLaPhoto = e0.repas.filter(y => y.photo && y.type); if (deLaPhoto.length === 1 && e0.repas.length === 1 && !x.hm) { x.type = deLaPhoto[0].type; x.seance = deLaPhoto[0].seance || null; return; } if (e0.repas.length === 1 && e0.repas[0].type && !e0.repas[0].saute && !x.hm && !x.jour && /^\W*(?:et|avec|plus|aussi)\s/i.test(brut)) { x.type = e0.repas[0].type; x.seance = e0.repas[0].seance || null; return; } /* « et une pomme » : la suite du seul repas raconté */ if (!U.reprend(brut)) return; const tout = c.lignes.concat(c.otes), note = L0 => tout.filter(n => L0.some(i => U.lien(n, i))).length, e = E(), l = e.repas.filter(y => y.type && !y.saute).map(y => [note(y.items), y]).concat(etat.repas.filter(r => r.date === e.date && !e.repas.some(y => (y.base || []).includes(r.id))).map(r => [note(r.items || []), r])).filter(y => y[0]).sort((a, b) => b[0] - a[0]); if (l.length && (l.length === 1 || l[0][0] > l[1][0] || e.repas.includes(l[0][1]) && !e.repas.includes(l[1][1]))) { x.type = l[0][1].type; x.seance = l[0][1].seance || null; if (x.type === 'boisson' && !e.repas.includes(l[0][1])) x.lie = l[0][1].id; } };
  /* « j'ai bu un coca » : aucun repas n'est nommé, elle reste à part. Un bidon d'effort va avec la séance, s'il y en a eu une. */
  const aPart = (x, c) => {
    if (!x.libre || x.copie || x.saute || !B.seulement(c.lignes) || c.choix.length || c.inconnus.length || c.otes.length) return; const auj = !x.jour && E().date === etat.auj;
    if (B.effort(c.lignes) && !x.hm && !x.jour) { const l = jour().seances.filter(s => !auj || s.debut <= etat.now && etat.now - s.fin < 240); if (l.length) { x.type = 'pendant'; x.seance = l.length === 1 ? l[0].id : null; return; } }
    x.type = 'boisson'; if (!x.hm && auj) x.hm = hhmm(etat.now); if (x.hm) x.dite = true;
  };
  function poser(x, lignes, choix = [], perdus = [], { texte = '', otes = [], corrige = false } = {}) { // une suite rejoint le repas déjà là
    const e = E(), date = x.jour ? C.decaler(e.date, x.jour) : e.date, c = e.repas.find(y => y.date === date && y.type === x.type && x.type && (y.type !== 'pendant' || y.seance === x.seance) && (!x.hm || !y.hm || y.hm === x.hm)), ch = choix.map(y => ({ texte: y.texte, n: y.n, options: y.options.map(([a, q]) => [a.src, a.code, q]) }));
    if (c) { if (lignes.length || ch.length || perdus.length) c.saute = false; else if (x.saute) c.saute = true; const f = U.fusionner(c.items, lignes, { texte, otes, ligne }); c.items = f.items.map(marquer); (c.dits ||= []).push({ lignes, texte, otes }); if ((c.base || []).length && !c.zero) (c.faits ||= []).push(...f.faits); c.choix.push(...ch); (c.perdus ||= []).push(...perdus); if (x.hm && (x.heure || !c.dite)) { c.hm = x.hm; c.dite = x.dite; } return c; }
    if (x.heure && !voisins({ date, type: x.type }).length) return null; const n = { id: 'c' + (++e.c), date, type: x.type, hm: x.hm || null, dite: !!x.dite, lie: x.lie || null, seance: x.seance || null, saute: !!x.saute, items: [], dits: [{ lignes, texte, otes, corrige }], choix: ch, perdus: perdus.slice() }; if (x.heure) { n.dite = false; composer(n); n.hm = x.hm; n.dite = true; } else composer(n); e.repas.push(n); return n;
  }

  /* ───────── Comprendre ───────── */
  const minutes = () => K().H, seances = () => jour().seances.map(s => ({ id: s.id, sport: s.sport, debut: s.debut, fin: s.fin, min: s.min, role: roleDe(s), faite: s.statut === 'faite' }));
  const info = t => { message = t || ''; rDire(); };
  /* Le repas que la dernière photo a rempli. */
  const laPhoto = () => { const v = E().vise || []; return v.length ? E().repas.find(c => c.items.some(i => v.includes(i.id))) || null : null; };
  /* Une phrase dite avec une photo, qui ne nomme aucun aliment : « c'était ce matin », « j'en ai mangé 60 g au goûter ». Rend { q, x } : la quantité et le moment, ou null. */
  function propos(t) {
    const q0 = U.quantite(t); if (q0) return { q: q0 }; const lire = y => J.lire(y, { H: minutes(), seances: seances(), poids: K().q.poids }), r = lire(S.petitsNoms(t, etat.mesProduits)); if ((r.pesees || []).length || r.natation || r.eau || r.ressentis.length || r.nages.length || (r.sensations || []).length || Object.keys(r.roles || {}).length) return null;
    const C1 = r.repas.map(x => [x, U.assembler(x, y => S.comprendre(y, alim, etat.mesProduits, usuels()))]), mots = C1.flatMap(([, c]) => c.inconnus); if (C1.some(([x, c]) => c.lignes.length || c.choix.length || c.otes.length || x.saute || x.copie || x.heure) || mots.length > 1) return null;
    const q = mots.length ? U.quantite(mots[0]) : null; if (mots.length && !q) return null; const dit = C1.map(([x]) => x).find(x => x.type); if (dit) return { q, x: dit };
    const m = lire(t.replace(/[\s.!?]+$/, '') + ', du riz').repas.filter(x => x.type || x.hm); return m.length === 1 ? { q, x: m[0] } : m.length ? null : { q }; // le moment seul : on lui donne un aliment à lire
  }
  /* Applique cette phrase au repas de la photo. */
  function preciser({ q, x }, t) {
    let k = laPhoto(); if (!k) return false; const e = E(); if (x && x.type && (x.type !== k.type || x.hm || x.jour)) { const v = e.vise.slice(), codes = k.items.filter(i => v.includes(i.id)).map(i => i.src + i.code); k = bouger(k, { type: x.type, seance: x.seance, hm: x.hm, dite: x.dite, jour: x.jour || 0 }); e.vise = k.items.filter(i => v.includes(i.id) || codes.includes(i.src + i.code)).map(i => i.id); }
    if (q) return quantifier(t, q); fini1(t); return true;
  }
  /* La boîte à retours du téléphone : ce qui n'est pas compris, et ce que l'athlète corrige. */
  const signaler = (g, d) => { if (D.SRC.retour) D.SRC.retour(g, d); }, resumer = () => E().repas.map(c => (NOMS[c.type] || (c.type === 'pendant' ? 'Pendant' : 'Moment inconnu')) + ' : ' + (c.items.map(i => N.nomDe(i) + ' ' + (N.parUnite(i) ? '×' + i.qte : i.g)).join(', ') || 'rien')).join(' ; ');
  const fini1 = t => { const e = E(), a = e.avis || message; e.texte = dit = ''; $('dr-texte').value = ''; e.dit = t; e.ecrire = false; message = ''; e.avis = /^Vu |estimées|gardé dans/.test(a || '') ? a : ''; haut(); rendre(); };
  /* Ce que la page comprend seule entre tout de suite. Rend les mots restés sans réponse. */
  function ranger(r, seul, brut = '') { // seul : sans Claude, les mots inconnus attendent un choix dans la carte du repas
    const e = E(), reste = [];
    for (const x of r.repas) {
      const c = U.assembler(x, t => S.comprendre(t, alim, etat.mesProduits, usuels())); const t0 = x.type; deviner(x, c, brut); if (t0 || !x.type) aPart(x, c); const kp = x.type && laPhoto(); if (kp && kp.type !== x.type && kp.items.every(i => e.vise.includes(i.id)) && c.lignes.some(n => kp.items.some(i => U.lien(n, i)))) bouger(kp, { type: x.type, seance: x.seance, hm: x.hm, dite: x.dite, jour: x.jour || 0 }); reste.push(...c.inconnus.map(t => ({ t, x })));
      if (x.copie) { const m = HA && HA.repas(x.copie, x.jour ? C.decaler(e.date, x.jour) : e.date, x.type || 'dejeuner', C.decaler); if (m) c.lignes = U.fusionner(m.items.map(i => N.copie(i)), c.lignes, { texte: x.copie.dite, otes: c.otes, ligne }).items; else (c.vide = true); } // « comme d'habitude, avec une banane » : redite, elle ne compte qu'une fois
      if (c.vide && !c.lignes.length) message = 'Je n\'ai pas de repas d\'avant à recopier. Dis ce qu\'il y avait dedans.'; if (c.lignes.length || c.choix.length || x.saute || x.heure || c.otes.length || (seul && c.inconnus.length)) poser(x, c.lignes, c.choix, seul ? c.inconnus : [], { texte: [x.texte].concat(x.suites || []).join(', '), otes: c.otes, corrige: x.corrige });
    }
    for (const x of r.ressentis) e.ressentis[x.seance] = x.note; Object.assign(e.roles, r.roles || {}); for (const x of r.sensations || []) e.sensations[x.seance] = x.v; for (const x of r.nages) if (Nage.lire(x.texte)) e.nages[x.seance] = x.texte; for (const i of r.annulees || []) (e.annulees ||= {})[i] = true; poserEau(r.eau); trier(); return reste;
  }
  /* L'eau dite pour la journée. Un total remplace ce qui était là, une quantité de plus s'y ajoute. */
  const poserEau = x => { const e = E(), a = jour().eau; if (x && x.tout && !x.jour && !e.eau && a.dit + a.seules > 0 && x.ml <= a.bu) x = { ml: x.ml, tout: false }; /* « j'ai bu 1 litre », avec déjà 1,5 L de noté : c'est en plus */ if (x) e.eau = x.tout || !e.eau ? { ml: x.ml, tout: x.tout } : { ml: e.eau.ml + x.ml, tout: e.eau.tout }; };
  /* Un poids dit : au réveil, avant ou après une séance. Ce qui a été bu pendant devient une boisson de cette séance. Rend vrai s'il y en avait un. */
  const PE = racine.Pesees, sesSeances = d => K().jour(d).seances.map(s => ({ id: s.id, sport: s.sport, debut: s.debut, fin: s.fin, statut: s.statut }));
  function peser(l) {
    const e = E(); for (const x of l || []) {
      const date = x.jour ? C.decaler(e.date, x.jour) : e.date, id = PE.viser(x, sesSeances(date), date === etat.auj ? etat.now : 1e9); if (x.quand !== 'matin' && !id) { message = 'Je n\'ai pas de séance ce jour-là pour ce poids.'; continue; }
      if (x.quand === 'bu') { const a = alim.un('ciqual', '18066'); if (a) poser({ type: 'pendant', seance: id, jour: x.jour || 0, dite: true }, [alim.ligne(a, x.kg)]); continue; }
      const k = e.pesees.find(y => y.date === date && y.quand === x.quand && y.seance === id); if (k) Object.assign(k, { kg: x.kg, chaleur: k.chaleur || x.chaleur }); else e.pesees.push({ date, quand: x.quand, seance: id, kg: x.kg, chaleur: !!x.chaleur });
    } return !!(l && l.length);
  }
  /* Une natation racontée, sans séance déjà faite : celle du plan devient faite, sinon elle s'ajoute. L'heure : la sienne, sinon celle que Strava a laissée, sinon le plan. */
  function noterNage(x) {
    if (!x) return false; const e = E(), J0 = jour(), plan = J0.seances.concat(J0.ecartees).find(s => s.sport === 'natation' && s.statut !== 'faite'), vides = (etat.muettes || []).filter(m => m.date === e.date), liste = x.series || (x.m ? [{ n: 1, m: x.m }] : null);
    const min = x.min || (plan && !x.series ? Math.round(plan.min) : 0) || (liste ? Nage.tempsProbable(liste, K().seuilNage.s) : 45), debut = x.debut ?? (vides.length === 1 ? vides[0].debut : plan && plan.heureSure ? plan.debut : e.date === etat.auj ? Math.max(0, etat.now - min) : plan ? plan.debut : 720);
    e.natation = { cible: plan ? plan.id : null, debut, min, sure: x.min != null, m: x.m || (liste ? Nage.metres(liste) : 0), texte: x.texte || (x.m ? x.m + ' m' : ''), note: x.note, sensation: x.sensation }; return true;
  }
  /* Les pesées dites, posées sur les séances de leur jour. Rend, par jour : { date, matin, l: [{ s, pesee, chaleur }], B }. */
  function pesees() {
    const e = E(), dates = [...new Set(e.pesees.map(x => x.date))].sort(); return dates.map(date => {
      const J0 = K().jour(date), X = e.pesees.filter(x => x.date === date), m = X.find(x => x.quand === 'matin'), l = J0.seances.map(s => { const Y = X.filter(x => x.seance === s.id); if (!Y.length) return null; const p = { ...(s.pesee || {}) }; for (const y of Y) p[y.quand] = y.kg; if (p.apres) delete p.perte; return { s, pesee: p, chaleur: Y.some(y => y.chaleur) || !!s.chaleur }; }).filter(Boolean);
      const bu = e.repas.filter(c => c.date === date && c.type === 'pendant').map(c => ({ t: 0, type: 'pendant', seance: c.seance, items: c.items })), matin = m ? m.kg : J0.poids; return { date, matin, neuf: !!m, l, B: PE.bilans(J0.seances.map(s => { const x = l.find(y => y.s.id === s.id); return x ? { ...s, pesee: x.pesee, chaleur: x.chaleur } : s; }), { matin, repas: K().repasDe(date).filter(r => !bu.some(b => b.seance === r.seance && r.type === 'pendant')).concat(bu), now: date === etat.auj ? etat.now : 1e9 }).filter(b => l.some(x => x.s.id === b.id)) };
    });
  }
  const AVANT = { petitdej: 'Au petit-déjeuner', collation: 'En collation', dejeuner: 'Au déjeuner', gouter: 'Au goûter', diner: 'Au dîner' };
  function rendreAuChamp(reste) {
    const G = new Map(); for (const { t, x } of reste) G.set(x, (G.get(x) || []).concat(t));
    E().texte = dit = [...G].map(([x, l]) => { const s = x.type === 'pendant' && jour().seances.find(y => y.id === x.seance), a = (x.jour ? 'Hier, ' : '') + (s ? 'Pendant ' + (MIENS[s.sport] || 'la séance').replace(/^ton /, 'le ').replace(/^ta /, 'la ').replace(/^le elli/, 'l\'elli') : AVANT[x.type] || '') + (x.hm && !s ? ' à ' + x.hm.replace(':', ' h ') : ''); return (a.trim() ? a.replace(/, (?=[A-Z])/, m => m) + ', ' : '') + l.join(', '); }).join('. '); $('dr-texte').value = dit;
  }
  /* « Au dîner, » posé par la page et resté seul : rien n'a encore été dit. */
  const amorce = t => /^(?:hier, )?(?:au (?:petit-déjeuner|déjeuner|goûter|dîner)|en collation|pendant (?:le vélo|la course|la natation|la muscu|l'elliptique|la séance)),?$/i.test(t.trim());
  /* Téléphone, et rien d'écrit : le bouton colle ce qui a été copié (une séance que Claude a lue dans Strava, par exemple), puis l'envoie. Jamais une clé : ce qui n'est pas compris finit dans la boîte à retours. */
  const estCle = t => /^\S{12,}$/.test(t) && /\d/.test(t) && /[a-z]/i.test(t), PAS_CLE = 'Ce que tu as copié est une clé, pas un repas ni une séance. Copie d\'abord le bon texte, puis reviens toucher « Coller ».';
  const aColler = () => !!(D.SRC.mobile && navigator.clipboard && navigator.clipboard.readText) && !stop && !photos.length && !cliches.length && !(dictee && dictee.active()) && !$('dr-texte').value.trim();
  const rEnvoyer = () => { const c = aColler(); $('dr-envoyer').textContent = stop ? 'Arrêter' : c ? 'Coller' : 'Envoyer'; $('dr-envoyer').className = 'btn' + (stop || c ? ' creux' : ''); };
  async function coller() {
    let t; try { t = (await navigator.clipboard.readText()).trim().slice(0, 4000); } catch { info('Appuie longuement dans le champ, puis choisis Coller.'); $('dr-texte').focus(); return false; }
    if (!t || estCle(t)) { info(t ? PAS_CLE : 'Rien à coller. Copie d\'abord ton texte.'); return false; }
    E().texte = dit = t; $('dr-texte').value = t; return true;
  }
  async function envoyer() {
    if (aColler() && !await coller()) return;
    if (cliches.length && !stop) return avecPhotos();
    if (stop) { stop.abort(); return; } if (!alim.pret) { info('Un instant, je lis.'); await Promise.race([alim.completer().catch(() => {}), new Promise(ok => setTimeout(ok, 2500))]); message = ''; } const e = E(); if (!e) return; const t = amorce(e.texte) ? '' : e.texte.trim(); if (dictee && dictee.active()) dictee.stop();
    if (estCle(t)) { e.texte = dit = ''; $('dr-texte').value = ''; info(PAS_CLE); return; } // collée à la main dans le champ : elle n'y reste pas
    if (!t && !photos.length) { info('Dis ce que tu as mangé, même en vrac.'); $('dr-texte').focus(); return; }
    if (t && !photos.length) { if (quantifier(t)) return; const p = laPhoto() && propos(t); if (p && preciser(p, t)) return; }
    const r = t ? J.lire(S.petitsNoms(t, etat.mesProduits), { H: minutes(), seances: seances(), poids: K().q.poids }) : { repas: [], ressentis: [], nages: [], eau: null, sur: false }, peut = claude && claude.texte, sur = r.sur && !photos.length, pese = [peser(r.pesees), noterNage(r.natation)].some(Boolean);
    if (!peut) { // sans Claude : ce qui est compris entre, le reste retourne dans le champ
      message = ''; const manque = ranger(r, true, t), vecu = pese || !!(r.annulees || []).length || !!(r.sensations || []).length || Object.keys(r.roles || {}).length > 0, rien = !r.repas.length && !r.ressentis.length && !r.nages.length && !r.eau && !vecu; if (manque.length || rien) signaler('phrase', { dit: t, mots: [...new Set(manque.map(y => y.t))].join(', '), compris: rien ? '' : resumer() }); e.dit = t; e.texte = dit = ''; $('dr-texte').value = ''; e.ecrire = !(e.repas.length || e.eau || vecu || r.ressentis.length); if (!e.ecrire) haut();
      info(message || (e.repas.length || r.ressentis.length || r.eau || vecu) ? message : 'Je n\'ai pas trouvé de repas. Donne le moment et les aliments, comme dans l\'exemple.'); return rendre();
    }
    const reste = sur ? ranger(r, false, t) : [], doute = e.repas.some(c => c.items.some(i => i.loin && !i.vu)); if (sur && !reste.length && !doute) { e.dit = t; vider(); return rendre(); }
    /* Le message entier part chez Claude, avec ce qui est déjà rangé. S'il ne répond pas, il ne reste dans le champ que ce qui manque. */
    if (sur) rendreAuChamp(reste);
    const parties = photos.slice(), quoi = 'Claude lit ' + (t ? 'ton récit' : parties.length > 1 ? 'tes photos' : 'ta photo'), l = jour().seances, num = l.map((s, i) => ({ n: 's' + (i + 1), id: s.id, sport: s.sport, nom: s.nom, debut: hhmm(s.debut), fin: hhmm(s.fin) }));
    const avant = e.repas.map(c => ({ type: c.type, ...(c.hm ? { hm: c.hm } : {}), ...(c.date < e.date ? { jour: -1 } : {}), ...(c.seance ? { seance: (num.find(s => s.id === c.seance) || {}).n } : {}), ...(c.saute ? { saute: true } : {}), aliments: c.items.map(i => ({ id: i.id, nom: N.nomDe(i), ...(N.parUnite(i) ? { unites: i.qte } : { grammes: i.g }) })) }));
    stop = new AbortController(); e.ecrire = true; e.avis = ''; message = quoi + '. Compte 10 à 40 secondes.'; rendre(); let dire = '';
    try {
      const x = await lecteur.raconter({ jour: V.jourLong(e.date), maintenant: e.date === etat.auj ? hhmm(etat.now) : null, heures: Object.fromEntries(ORDRE.map(k => [k, hhmm(minutes()[k])])), seances: num, avant, dit: avant.length && !sur ? e.dit : '', texte: t, images: parties.map(p => p.blob),
        garder: (cle, v) => { for (const c of e.repas) { const n = c.items.findIndex(i => i.id === cle); if (n < 0) continue; if (v && v !== (N.parUnite(c.items[n]) ? c.items[n].qte : c.items[n].g)) L.refaire(c.items, n, v); return c.items[n]; } return null; } }, alim, etat.mesProduits, stop.signal, noms => { if (stop) { message = quoi + ' : ' + noms.slice(-6).join(', ') + '…'; $('dr-info').textContent = message; } });
      if (E() !== e) return; if (!x.repas.length && !x.ressentis.length && !x.nages.length && !x.eau) dire = 'Claude n\'a rien reconnu. Précise un peu ce que tu as mangé.';
      else {
        const anciens = e.repas; e.repas = []; const cartes = x.repas.map(y => { const d = y.jour ? C.decaler(e.date, -1) : e.date, a = anciens.find(c => c.date === d && c.type === y.type && (c.type !== 'pendant' || c.seance === y.seance)), suite = { ...y, hm: a && a.dite && a.hm || y.hm, dite: !!(y.hm || (a && a.dite)) }; if (a && a.items.length) { const c = { ...a, hm: suite.hm || a.hm, dite: suite.dite, saute: !!y.saute, items: y.lignes.map(marquer), dits: [{ lignes: y.lignes, texte: '', otes: [] }], choix: [], perdus: [] }; e.repas.push(c); return c; } return poser(suite, y.lignes, [], [], { texte: t }); });
        e.q = x.questions.map(q => ({ ...q, i: (x.repas[q.r].lignes[q.n] || {}).id || (cartes[q.r].items.find(i => i.nom === x.repas[q.r].lignes[q.n].nom) || {}).id, v0: x.repas[q.r].lignes[q.n] ? (x.repas[q.r].lignes[q.n].qte ?? x.repas[q.r].lignes[q.n].g) : null })).filter(q => q.i);
        for (const y of x.ressentis) e.ressentis[y.seance] = y.note; for (const y of x.nages) if (Nage.lire(y.texte)) e.nages[y.seance] = y.texte; if (x.eau) e.eau = x.eau; trier(); e.dit = t; photos = photos.filter(p => !parties.includes(p)); vider();
        const reste = new Set(e.repas.flatMap(c => c.items.map(i => i.id))), otes = anciens.flatMap(c => c.items).filter(i => !i.loin && !reste.has(i.id) && !e.repas.some(c => c.items.some(y => (i.code && y.code === i.code) || y.nom === i.nom))); if (otes.length) e.avis = 'Retiré : ' + otes.map(i => i.nom).join(', ') + '.';
      }
    } catch (x) { const p = N.panne(x, 'Dis-le autrement, ou note repas par repas.'); if (p.ferme) claude = null; if (p.sansPhoto) claude = { ...claude, images: false }; dire = p.texte; } finally { stop = null; if (E() === e) { message = dire; rendre(); } }
  }
  /* ───────── Téléphone : la photo et la parole, dans l'ordre qu'on veut ───────── */
  /* Chaque photo est regardée dès qu'elle est prise. Rien n'est dit : elle fait la carte. Une phrase est en route : elle attend « Envoyer ». */
  const enRoute = () => !!$('dr-texte').value.trim() && !amorce($('dr-texte').value) || !!(dictee && dictee.active());
  function regarder(fichiers) { for (const b of fichiers.slice(0, 4)) suivre(() => D.SRC.garder(b, { date: E().date }), b); }
  const relire = p => suivre(async () => ({ photo: p, texte: '' }), p.blob);
  /* La photo compte dès qu'elle est choisie : « Envoyer » peut être touché avant qu'elle soit prête. */
  function suivre(garder, blob) {
    const e = E(), T = D.SRC, c = { vue: null, p: null, memo: '', r: null }, la = () => E() === e && cliches.includes(c); e.ecrire = true; cliches.push(c); message = 'Je regarde ta photo. Tu peux déjà dire ce qu\'il y a dedans.'; rendre();
    c.lu = (async () => {
      try { const g = await garder(); if (!g.photo) { c.r = { genre: 'panne', texte: g.texte }; return; } c.p = g.photo; c.memo = g.texte; c.vue = await N.vignette(blob); if (la()) rDire(); c.r = await T.regarder(c.p, { texte: enRoute() ? $('dr-texte').value : '', dire: t => { if (la()) { message = t; rDire(); } } }); if (!alim.pret) await Promise.race([alim.completer().catch(() => {}), new Promise(ok => setTimeout(ok, 2500))]); } // toute la table, pour retrouver ce qu'il a déjà choisi
      catch (x) { c.r = { genre: 'panne', texte: D.PANNES[x.code] || x.message }; }
    })().then(() => { if (!la() || c.pris) return; if (!enRoute() && !stop) placer([c]); else { message = 'J\'ai regardé ta photo. Finis ta phrase, puis envoie.'; rDire(); } });
  }
  /* Range ce que les photos ont montré. cible : le repas dont la phrase vient de parler. dit : le moment, s'il a été dit. */
  function placer(l, cible = null, dit = null) {
    const e = E(), dires = []; let vues = 0; const quand = p => dit && dit.type ? { type: dit.type, seance: dit.seance, hm: dit.hm, dite: dit.dite, jour: dit.jour || 0, date: dit.jour ? C.decaler(e.date, dit.jour) : e.date } : { type: p.type, hm: p.hm, dite: true, date: p.date }; for (const c of l) {
      cliches = cliches.filter(y => y !== c); const r = c.r; if (r.genre !== 'plat' && r.genre !== 'produit') { dires.push(r.genre === 'panne' ? r.texte : N.sansPhoto(r, c.memo)); if (r.genre === 'incomplet' && o.fiche) o.fiche({ ...r.champs, ean: r.ean, sorte: r.sorte, brouillon: true, apres: id => { D.SRC.codeLu(c.p); if (E() === e) { c.r = { genre: 'produit', id }; placer([c], cible, dit); } } }); continue; }
      const m = quand(c.p); let k = cible && e.repas.includes(cible) ? cible : e.repas.find(y => !y.type) || e.repas.find(y => y.type === m.type && y.date === m.date && (m.type !== 'pendant' || y.seance === m.seance)) || null; if (!k) k = poser(m, []); else if (!k.type) k = bouger(k, { ...m, jour: m.jour || null });
      const avant = new Set(k.items.map(i => i.id)), j = N.joindre(k.items, r, { alim, etat, usuels: usuels(), choix: k.choix, otes: (k.dits || []).flatMap(d => d.otes || []) }); vues++; if (r.genre === 'plat' && !avant.size && (k.perdus || []).length === 1 && j.n > 1) { j.texte = '« ' + k.perdus[0] + ' » : j\'ai mis ce que je vois. ' + j.texte; k.perdus = []; } /* le nom d'un plat inconnu, et la photo qui le montre */ k.items = j.items.map(marquer); k.saute = false; k.photo = true; if (r.genre === 'plat') { k.oeil = { f: r.f || '', ote: (k.oeil || {}).ote || [] }; k.jauge = false; } e.vise = k.items.filter(i => r.genre === 'produit' ? i.src === 'perso' && i.code === (r.id || (r.a || {}).code) : i.vu).map(i => i.id); (k.dits ||= []).push({ lignes: k.items.filter(i => !avant.has(i.id)).map(({ id: _, ...i }) => i), texte: '', otes: [] }); dires.push(j.texte);
    }
    trier(); message = ''; const t = dires.filter(Boolean).join(' '); if (e.ecrire && vues && dictee && D.SRC.mobile && !e.texte.trim()) e.ecrire = 'court'; e.avis = ''; if (e.ecrire) message = t; else e.avis = t; rendre();
  }
  async function avecPhotos() { if (occupe) return; occupe = true; try { await meler(); } finally { occupe = false; } }
  async function meler() {
    const e = E(), l = cliches.slice(), t = amorce(e.texte) ? '' : e.texte.trim(); for (const c of l) c.pris = true; const avant = new Set(e.repas), seule = t && propos(t); if (dictee && dictee.active()) dictee.stop();
    if (t && !seule) { cliches = []; await envoyer(); if (E() !== e) return; cliches = l.concat(cliches); } const neufs = e.repas.filter(k => !avant.has(k)), cible = neufs.length === 1 ? neufs[0] : !neufs.length && e.repas.length === 1 ? e.repas[0] : null;
    if (l.some(c => !c.r)) { message = 'Je regarde ta photo…'; rendre(); } for (const c of l) await c.lu; if (E() !== e) return; const reste = l.filter(c => cliches.includes(c)); if (reste.length) { e.ecrire = !e.repas.length && reste.every(c => !['plat', 'produit'].includes(c.r.genre)); placer(reste, seule ? null : cible, seule && seule.x); } if (seule && !(laPhoto() && (seule.q ? quantifier(t, seule.q) : (fini1(t), true)))) { const m = message; e.ecrire = true; message = m || 'Je n\'ai pas trouvé d\'aliment. Dis-moi ce qu\'il y a dans ton assiette.'; rendre(); }
  }
  /* « j'en ai mangé 200 g » : la quantité de ce que la photo vient de poser, ou du seul aliment noté. Rend faux si la phrase dit autre chose. */
  function quantifier(t, q = U.quantite(t)) {
    if (!q) return false; const e = E(), tous = e.repas.flatMap(c => c.items.map((i, n) => ({ c, n, i }))), v = tous.filter(x => (e.vise || []).includes(x.i.id)), l = v.length ? v : tous.length === 1 ? tous : [];
    if (!l.length || l.length > 1 && q.part == null) { signaler('phrase', { dit: t, mots: 'une quantité, sans savoir de quoi', compris: resumer() }); info(tous.length ? 'Cette quantité, c\'est pour quoi ? Dis par exemple « 200 g de pâtes ».' : 'Une quantité, mais de quoi ? Dis par exemple « 200 g de pâtes ».'); return true; }
    if (q.juste) { const c = l[0].c, m = aPeser(c)[0]; if (m) { jauger(c, m, racine.Oeil.rond(m.g * q.part), true); fini1(t); return true; } }
    const part = q.part != null || /\b(?:mange|pris|fini|bu)\b/.test(D.plat(t)); // une part de ce qui est sur la photo n'apprend rien sur la photo
    for (const { c, n, i } of l) {
      const a = i.code && alim.un(i.src, i.code, etat.mesProduits), u = a && alim.unites(a)[0], U1 = N.parUnite(i), a0 = U1 ? i.qte : i.g, x = q.part != null ? a0 * q.part : q.g ? (U1 ? (i.g > 0 ? q.g / (i.g / i.qte) : a0) : q.g) : U1 ? q.n : q.n * (u ? u[1] : a0);
      if (!(q.part === 1)) { L.refaire(c.items, n, U1 ? Math.round(x * 100) / 100 : Math.max(1, Math.round(x))); const { id: _, vu: _v, estime: _e, ...y } = c.items[n]; delete c.items[n].vu; if (part && c.items[n].oeil) c.items[n].oeil = { ...c.items[n].oeil, non: true }; (c.dits ||= []).push({ lignes: [y], texte: '', otes: [] }); }
    }
    fini1(t); return true;
  }
  const vider = () => { const e = E(); e.texte = dit = ''; $('dr-texte').value = ''; e.ecrire = false; message = ''; haut(); }, haut = () => { $('d-recit').querySelector('.d-corps').scrollTop = 0; };

  /* ───────── La photo et ses quantités ───────── */
  /* Ce que la photo a pesé à l'œil, et que l'athlète n'a pas encore touché. Le plus nourrissant d'abord : c'est son poids à lui qui compte. */
  const aPeser = c => c.items.filter(i => i.oeil && i.vu && i.estime && !N.parUnite(i) && i.g > 0).sort((a, b) => b.k - a.k);
  /* Un vrai poids pour un aliment, et le reste de l'assiette suit. plein : tout est multiplié pareil (« le double »). */
  function jauger(c, m, v, plein = false) {
    const k = v / m.g, s = plein ? k : racine.Oeil.suivre(k), l = aPeser(c); for (const i of l) { const n = c.items.indexOf(i), y = i === m ? v : racine.Oeil.rond(i.g * s); L.refaire(c.items, n, y); Object.assign(c.items[n], { oeil: { ...i.oeil, ok: i === m ? 1 : 0.5 } }, i === m && !plein ? {} : { estime: true, vu: i.vu }); }
    c.jauge = true; if (Math.abs(Math.log(k)) > 0.05 && l.length > 1) E().avis = 'Le reste de l\'assiette a suivi. Vérifie-le.';
  }
  /* Une quantité de la photo corrigée à la main : de combien elle se trompait. */
  const derive = c => { const l = c.items.filter(i => i.oeil && !i.estime && !i.oeil.non && i.p0 && i.p0.q > 0 && !N.parUnite(i) && i.g > 0); return l.length ? Math.exp(l.reduce((a, i) => a + Math.log(i.g / i.p0.q), 0) / l.length) : 1; };

  /* ───────── Les questions, une à la fois ───────── */
  const nomDuJour = d => d === etat.auj ? 'aujourd\'hui' : d === C.decaler(etat.auj, -1) ? 'hier' : 'ce jour-là';
  /* « ce soir pareil que ce midi » : la même quantité à deux repas ne se demande qu'une fois. */
  const jumeau = (a, b) => a.id !== b.id && a.src === b.src && a.code === b.code && a.g === b.g && a.estime && b.estime;
  function questions() {
    const e = E(), j = jour(), Q = [], add = (cle, texte, reponses, x = {}) => { if (!e.passees.includes(cle)) Q.push({ cle, texte, reponses, ...x }); }, photos1 = e.repas.length > 0 ? e.repas.every(c => c.photo) && !e.direct || e.repas.every(c => c.type === 'boisson') : (e.pesees.length > 0 || !!e.natation) && !e.eau && !Object.keys(e.ressentis).some(k => k !== '@nat'), raconte = e.repas.length > 0 && !photos1, courant = m => passe() || etat.now > m;
    if (e.natation && !etat.reglages.bassin) add('bassin', 'Ton bassin fait combien de mètres ?', [[25, '25 m'], [50, '50 m']]); if (e.natation && !e.natation.note && !e.ressentis['@nat']) add('ressenti-@nat', 'Ta natation, c\'était dur comment ?', null, { s: '@nat', genre: 'dix' });
    for (const c of e.repas) for (const [k, x] of c.choix.entries()) add('choix-' + c.id + '-' + k, 'Quel produit pour « ' + x.texte + ' » ?', x.options.map(([s, code, q], n) => { const a = alim.un(s, code, etat.mesProduits); return a && [n, N.nomDe(a) + ', ' + V.nb(alim.ligne(a, q).G) + ' g']; }).filter(Boolean), { c: c.id, k, oblige: true });
    for (const c of e.repas) if (!c.type) add('type-' + c.id, 'C\'était à quel moment ? ' + V.maj(resume(c)), ORDRE.map(t => [t, NOMS[t]]), { c: c.id, oblige: true });
    for (const c of e.repas) if (c.type === 'pendant' && !c.seance && j.seances.length) add('seance-' + c.id, 'C\'était pendant quelle séance ? ' + V.maj(resume(c)), j.seances.map(s => [s.id, V.maj(mienne(s).replace(/^t(?:on|a) /, ''))]), { c: c.id });
    for (const c of e.repas) for (const i of c.items) if (i.oeil && i.oeil.alt) { const a = alim.un(i.oeil.alt[0], i.oeil.alt[1], etat.mesProduits); if (a) add('oeil-' + i.id, 'La photo voit : ' + N.nomDe(i).toLowerCase() + '. La dernière fois, c\'était autre chose.', [['alt', N.nomDe(a)], ['non', N.nomDe(i)]], { c: c.id, i: i.id, a }); }
    for (const c of e.repas) if (c.oeil && !c.jauge) {
      const l = aPeser(c), m = l[0], k = derive(c); if (!m) continue; if (k !== 1) { if (Math.abs(Math.log(k)) > 0.2) add('suite-' + c.id, 'La photo voyait trop ' + (k > 1 ? 'petit. J\'augmente' : 'gros. Je réduis') + ' le reste de l\'assiette aussi ?', [['oui', 'Oui'], ['non', 'Non, c\'est bon']], { c: c.id, k }); continue; }
      if (l.reduce((a, i) => a + i.g, 0) >= 120) { const f = alim.un(m.src, m.code, etat.mesProduits); add('jauge-' + c.id, N.nomDe(m) + ' : je vois ' + m.g + ' g. C\'est ça ?', racine.Oeil.paliers(m.g, f && HA ? HA.portion(f) : null).map(g => [g, g === m.g ? 'Oui, ' + g + ' g' : g + ' g']).concat([['dire', 'Autre quantité']]), { c: c.id, i: m.id, note: l.length > 1 ? 'Le reste suivra : ' + l.slice(1, 6).map(i => N.nomDe(i).toLowerCase() + ' ' + i.g + ' g').join(', ') + (l.length > 6 ? '…' : '.') : '' }); }
    }
    for (const q of e.q) { const i = e.repas.flatMap(c => c.items).find(y => y.id === q.i); if (i && (i.qte ?? i.g) === q.v0) add('q-' + q.i, q.texte, q.reponses.map((r, n) => [n, r.texte]), { q }); }
    const flous = e.repas.flatMap(c => c.items.filter(i => i.flou)); if (flous.length) add('cuit-' + flous.map(i => i.id).join('-'), V.maj(flous.map(SEC).join(', ')) + ' : ' + (flous.length > 1 ? 'pesés cuits ou crus ?' : 'pesé cuit ou cru ?'), [['cuit', 'Cuit'], ['cru', 'Cru']]);
    const lignes = e.repas.flatMap(c => c.items), vagues = lignes.filter((i, k) => i.estime && !i.vu && !i.habituel && !i.flou && i.code && i.G >= 30 && !e.passees.includes('qte-' + i.id) && !lignes.some((y, n) => jumeau(y, i) && (n < k || e.passees.includes('qte-' + y.id)))).map(i => [i, alim.un(i.src, i.code, etat.mesProduits)]).filter(([, a]) => a && !alim.compte(a) && alim.unites(a).length > 1).sort((a, b) => b[0].G - a[0].G).slice(0, 2);
    for (const [i, a] of vagues) add('qte-' + i.id, N.nomDe(i) + (lignes.some(y => jumeau(y, i)) ? ', à chaque fois' : '') + ' : combien à peu près ?', alim.unites(a).slice(0, 4).map(([l, g]) => [g, l + ', ' + g + ' g']).concat([['dire', 'Autre quantité']]), { i: i.id });
    for (const c of e.repas) if (c.type && c.type !== 'pendant' && !c.dite && !c.saute && c.date === e.date) { const t = heureDe(c); if (j.seances.some(s => s.debut - t > -20 && s.debut - t < 200 || t - s.fin > -20 && t - s.fin < 120)) { const b = Math.round(t / 30) * 30; add('heure-' + c.id, 'Ton ' + NOMS[c.type].toLowerCase().replace(/^collation/, 'en-cas') + ', vers quelle heure ?', [b - 30, b, b + 30, b + 60].map(m => [hhmm(m), heure(m)]), { c: c.id }); } }
    if (raconte) for (const t of ['petitdej', 'dejeuner', 'diner']) { const x = j.creneaux.find(y => y.id === t); if (x && !x.note && x.etat !== 'saute' && courant(x.h + 60) && !e.repas.some(c => c.type === t && c.date === e.date)) { const [u] = HA ? HA.courants(t, e.date, 1) : []; add('manque-' + t, 'Tu n\'as rien dit pour le ' + NOMS[t].toLowerCase() + '. ' + (u ? 'D\'habitude : ' + resume({ items: u.repas.items, choix: [] }) + (u.repas.items.length > 4 ? '…' : '.') : 'Tu as mangé quelque chose ?'), u ? [['habitude', 'Comme d\'habitude'], ['rien', 'Rien mangé'], ['dire', 'Autre chose']] : [['rien', 'Non, rien'], ['dire', 'Oui, je le dis']], { t, u }); } }
    const F = photos1 ? [] : faites(); for (const s of F) if (s.min >= 60 && s.pendant.cible >= 10 && !s.pendant.repas.length && !e.repas.some(c => c.type === 'pendant' && (c.seance === s.id || !c.seance))) add('pendant-' + s.id, 'Pendant ' + mienne(s) + ', tu as pris quelque chose ?', [['rien', 'Rien'], ['gel1', '1 gel'], ['gel2', '2 gels'], ['bidon', '1 bidon sucré'], ['dire', 'Autre chose']], { s: s.id });
    for (const g of photos1 ? [] : j.doubles || []) if (!g.l.some(s => e.roles[s.id])) add('roles-' + g.sport, racine.Roles.question(g, nomDuJour(e.date)), g.l.map(s => [s.id, V.morceau(s)]).concat([['', (g.l.length > 2 ? 'Des' : 'Deux') + ' séances à part']]), { g });
    for (const s of F) if (s.min >= 20 && !s.ressenti && !e.ressentis[s.id]) add('ressenti-' + s.id, V.maj(mienne(s)) + ', c\'était dur comment ?', null, { s: s.id, genre: 'dix' });
    for (const s of F) if (s.min >= 20 && !s.sensation && !e.sensations[s.id] && !racine.Roles.annexe({ role: roleDe(s) }) && (s.ressenti || e.ressentis[s.id])) add('sensation-' + s.id, 'Et tes sensations, pendant ' + mienne(s) + ' ?', racine.Roles.SENSATIONS.slice(1).map((t, i) => [i + 1, t]), { s: s.id });
    for (const s of F) if (s.sport === 'natation' && (!s.series || s.series.de === 'plan') && !e.nages[s.id]) add('nage-' + s.id, V.maj(mienne(s)) + (s.km ? ', ' + V.nb(s.km, 2) + ' km' : '') + ' : c\'était quoi, les séries ?', null, { s: s.id, genre: 'nage' });
    if (raconte && !e.eau && !j.eau.dit && courant(1140)) add('eau', 'Tu as bu combien ' + nomDuJour(e.date) + ', en comptant tout ?', [1000, 1500, 2000, 2500, 3000].map(v => [v, V.litres(v) + ' L']));
    if (raconte && !j.complet && !e.complet && courant(1260)) add('fin', 'C\'est tout ce que tu as mangé ' + nomDuJour(e.date) + ' ?', [['oui', 'Oui, c\'est tout'], ['non', 'Non, il en manque']]);
    return Q;
  }
  const resume = c => c.items.concat(c.choix.map(x => ({ nom: x.texte }))).map(i => i.nom.toLowerCase()).slice(0, 4).join(', ');
  const carte = i => E().repas.find(c => c.id === i), reprendre = t => { const e = E(); e.ecrire = true; e.texte = dit = t; rendre(); const z = $('dr-texte'); z.value = t; z.focus(); z.setSelectionRange(t.length, t.length); z.scrollIntoView({ block: 'center' }); };
  async function repondre(v) {
    const e = E(), q = questions()[0]; if (!q) return; const suite = () => e.passees.push(q.cle), g = q.cle.split('-')[0];
    if (g === 'roles' && v !== '-') Object.assign(e.roles, racine.Roles.ranger(q.g.l, v)); else if (v === '' || v === '-') suite();
    else if (g === 'choix') { const c = carte(q.c), x = c.choix[q.k], [s, code, n] = x.options[+v]; c.choix.splice(q.k, 1); const y = alim.ligne(alim.un(s, code, etat.mesProduits), Math.round(x.n * n * 100) / 100), f = U.fusionner(c.items, [y], { texte: x.texte, ligne }); c.items = f.items.map(marquer); (c.dits ||= []).push({ lignes: [y], texte: x.texte, otes: [] }); if ((c.base || []).length && !c.zero) (c.faits ||= []).push(...f.faits); }
    else if (g === 'oeil') { const c = carte(q.c), n = c.items.findIndex(i => i.id === q.i), i = c.items[n]; if (v === 'alt') L.changer(c.items, n, q.a, e.dit); else c.items[n] = { ...i, oeil: { ...i.oeil, alt: undefined, sur: true } }; }
    else if (g === 'jauge') { const c = carte(q.c), n = c.items.findIndex(i => i.id === q.i); if (v === 'dire') { suite(); rendre(); const z = $('r' + e.repas.indexOf(c) + 'q-' + n); if (z) { z.focus(); z.select(); z.scrollIntoView({ block: 'center' }); } return; } jauger(c, c.items[n], +v); }
    else if (g === 'suite') { const c = carte(q.c), m = aPeser(c)[0]; if (v === 'oui' && m) jauger(c, m, racine.Oeil.rond(m.g * racine.Oeil.suivre(q.k)), true); c.jauge = true; }
    else if (g === 'type') { const c = carte(q.c); bouger(c, { type: v, seance: c.seance, hm: c.hm, dite: c.dite }); }
    else if (g === 'seance') { const c = carte(q.c); c.seance = v; deplacer(c); trier(); }
    else if (g === 'q') { for (const c of e.repas) { const n = c.items.findIndex(i => i.id === q.q.i); if (n >= 0) L.repondre(c.items, n, q.q.reponses[+v]); } suite(); }
    else if (g === 'cuit') { suite(); for (const c of e.repas) for (let n = 0; n < c.items.length; n++) if (c.items[n].flou) { await L.peser(c.items, n, v); delete c.items[n].flou; } if (E() !== e) return; }
    else if (g === 'qte') { suite(); const tous = e.repas.flatMap((c, r) => c.items.map((i, n) => ({ c, r, n, i }))), x = tous.find(y => y.i.id === q.i); if (x && v === 'dire') { rendre(); const z = $('r' + x.r + 'q-' + x.n); if (z) { z.focus(); z.select(); z.scrollIntoView({ block: 'center' }); } return; } if (x) for (const y of tous.filter(y => y === x || jumeau(y.i, x.i))) L.refaire(y.c.items, y.n, +v); }
    else if (g === 'heure') { const c = carte(q.c); c.hm = v; c.dite = true; trier(); }
    else if (g === 'manque') { if (v === 'dire') { suite(); return reprendre(({ petitdej: 'Au petit-déjeuner, ', dejeuner: 'Au déjeuner, ', diner: 'Au dîner, ' })[q.t]); } if (v === 'habitude') poser({ type: q.t }, q.u.repas.items.map(i => N.copie(i))); else poser({ type: q.t, saute: true, dite: true }, []); trier(); }
    else if (g === 'pendant') {
      const s = faites().find(x => x.id === q.s), u = usuels(); if (v === 'dire') { suite(); return reprendre('Pendant ' + MIENS[s.sport]?.replace(/^ton /, 'le ').replace(/^ta /, 'la ') + ', '); }
      poser({ type: 'pendant', seance: q.s, dite: true, saute: v === 'rien' }, v === 'rien' ? [] : [v === 'bidon' ? alim.ligne(u.bidon || alim.un('produit', 'xx-boisson'), 1) : alim.ligne(u.gel || alim.un('produit', 'xx-gel'), +v.slice(3))]); trier();
    }
    else if (g === 'ressenti') e.ressentis[q.s] = +v; else if (g === 'sensation') e.sensations[q.s] = +v; else if (g === 'bassin') { if (v) o.regler('bassin', +v); } else if (g === 'eau') e.eau = { ml: +v, tout: true };
    else if (g === 'fin') { suite(); if (v === 'oui') e.complet = true; else return reprendre(''); }
    rendre();
  }
  async function validerNage() {
    const e = E(), q = questions()[0], t = $('dr-nage').value.trim(); if (!q || !t) return; if (Nage.lire(t)) { e.nages[q.s] = t; return rendre(); }
    if (!claude || !claude.texte || stop) { signaler('phrase', { dit: t, mots: 'aucune distance trouvée (natation)' }); $('dr-nage-info').textContent = 'Je ne trouve pas de distance. Dis par exemple « 10 fois 100 seuil repos 20 secondes ».'; return; }
    const s = faites().find(x => x.id === q.s); $('dr-nage-info').textContent = 'Claude lit tes séries…'; stop = new AbortController();
    try { const r = await lecteur.natation({ texte: t, m: s && s.km ? Math.round(s.km * 1000) : null, min: s && s.min }, stop.signal); if (E() !== e) return; if (r && Nage.lire(r)) { e.nages[q.s] = r; stop = null; return rendre(); } $('dr-nage-info').textContent = 'Claude n\'a pas trouvé de séries dans ce texte.'; } catch (x) { const p = N.panne(x, ''); if (p.ferme) claude = null; $('dr-nage-info').textContent = 'Claude n\'a pas répondu. Donne au moins une distance, comme « 10 fois 100 seuil ».'; } finally { stop = null; }
  }

  /* ───────── Affichage ───────── */
  function rendre() { if (!E() || !$('d-recit').open) return; rDire(); rQuestion(); rRepas(); rTotal(); }
  function rDire() {
    const e = E(), plein = e.repas.length || e.pesees.length || e.natation || e.eau || [e.ressentis, e.nages, e.roles, e.sensations, e.annulees || {}].some(x => Object.keys(x).length); if (!plein && !e.direct) e.ecrire = true; $('dr-jour').textContent = V.maj([V.relatif(e.date, etat.auj), V.jourLong(e.date)].filter(Boolean).join(', '));
    $('dr-veille').hidden = !!plein || !!stop || e.date < C.decaler(etat.auj, -1); $('dr-veille').textContent = e.date === etat.auj ? 'Plutôt hier' : 'Plutôt aujourd\'hui'; $('dr-dire').hidden = !e.ecrire; $('dr-dire').classList.toggle('court', e.ecrire === 'court'); $('dr-plus').hidden = e.ecrire === true; $('dr-plus').firstElementChild.textContent = e.ecrire === 'court' ? 'Écrire' : 'Ajouter ou corriger'; $('dr-label').textContent = plein ? 'Qu\'est-ce que tu ajoutes ou corriges ?' : 'Qu\'est-ce que tu as mangé ' + nomDuJour(e.date) + ', et à quelle heure ?';
    $('dr-texte').placeholder = plein ? 'Et une pomme à 16 h. En fait, 200 g de riz, pas 250.' : 'À 8 h, 80 g de flocons d\'avoine et une banane. À midi, 250 g de pâtes cuites avec du poulet. Pendant le vélo, 2 gels.'; $('dr-texte').disabled = !!stop;
    rEnvoyer(); $('dr-photo-l').hidden = !(claude && claude.images || D.SRC.photoPrise) || !!stop; if (D.SRC.memo) D.SRC.memo($('dr-memo'), e.date); if (claude && claude.types) $('dr-photo').accept = claude.types; $('dr-micro').hidden = !dictee || !!stop; $('dr-voix-l').hidden = !voix;
    $('dr-info').textContent = message || (plein || dictee ? '' : 'Écris, ou touche le micro de ton clavier et parle.'); $('dr-info').hidden = !$('dr-info').textContent; N.galerie($('dr-photos'), photos.concat(cliches), 'dr-oter-photo'); $('dr-recommencer').hidden = !plein || !!stop;
    $('dr-sauter').hidden = !!plein || !!stop || !questions().length;
  }
  function rQuestion() {
    const e = E(), plein = e.repas.length || e.pesees.length || e.natation || e.eau || e.direct || [e.ressentis, e.roles, e.sensations, e.annulees || {}].some(x => Object.keys(x).length), Q = plein && !stop ? questions() : [], q = Q[0], z = $('dr-question'), b = (v, t) => puce('dr-repondre', 'data-v="' + esc(String(v)) + '"', esc(t)); if (!q) { z.innerHTML = plein && !stop && e.ecrire !== 'court' ? '<p class="fini">C\'est tout bon. Vérifie' + (e.repas.length ? ' les quantités' : '') + ', puis enregistre.</p>' : ''; dite = ''; return; }
    if (q.genre === 'nage' && $('dr-nage') && $('dr-nage').dataset.s === q.s) return; // une réponse est en train d'être écrite
    z.innerHTML = '<div class="question demande"><p>' + esc(q.texte) + '</p>' + (q.note ? '<p class="note">' + esc(q.note) + '</p>' : '') + (q.genre === 'dix' ? V.dix('dr-repondre', 0) : q.genre === 'nage' ? '<textarea id="dr-nage" rows="2" data-s="' + esc(q.s) + '" aria-label="Tes séries" placeholder="400 souple, 8 fois 50 éducatif repos 15 secondes, 10 fois 100 seuil repos 20 secondes"></textarea><p class="info" id="dr-nage-info" role="status"></p>' : '<div class="puces">' + q.reponses.map(([v, t]) => b(v, t)).join('') + '</div>') +
      '<div class="rang"><span class="info">' + (Q.length > 1 ? 'Encore ' + Q.length + ' questions' : 'Dernière question') + '</span>' + (q.genre === 'nage' ? '<button class="btn" type="button" data-a="dr-nage-ok">Valider</button>' : '') + (q.oblige ? '' : '<button class="btn fin" type="button" data-a="dr-repondre" data-v="' + (/^roles/.test(q.cle) ? '-' : '') + '">Passer</button>') + '</div></div>';
    if (dite !== q.cle) { dite = q.cle; if (parle) parler(q.texte + (q.genre === 'dix' ? ' De 1, très facile, à 10, maximal.' : q.reponses ? ' ' + q.reponses.map(r => r[1]).join(', ') + ' ?' : '')); }
  }
  function rRepas() {
    const e = E(), S0 = jour().seances;
    $('dr-repas').innerHTML = (e.avis ? '<p class="info" role="status">' + esc(e.avis) + '</p>' : '') + e.repas.map((c, r) => {
      const t = M.total(c.items), d = deja(c), opt = ORDRE.concat('boisson').map(k => '<option value="' + k + '"' + (c.type === k ? ' selected' : '') + '>' + NOMS[k] + '</option>').join('') + S0.map(s => '<option value="' + esc(s.id) + '"' + (c.type === 'pendant' && c.seance === s.id ? ' selected' : '') + '>Pendant : ' + esc(s.nom.slice(0, 28)) + '</option>').join('') + (!c.type || (c.type === 'pendant' && !c.seance) ? '<option value="" selected>À préciser</option>' : '');
      return '<section class="carte"><div class="carte-t"><select data-moment="' + r + '" aria-label="Moment">' + opt + '</select>' + (c.type === 'pendant' || c.saute ? '<span></span>' : '<input type="time" data-heure="' + r + '" aria-label="Heure" value="' + hhmm(heureDe(c)) + '">') + '<button class="ote" type="button" data-a="dr-oter" data-v="' + r + '" aria-label="Retirer ce repas">' + croix + '</button></div>' + (c.date !== e.date ? '<p class="info">' + V.maj(V.jourLong(c.date)) + '</p>' : '') +
        (c.saute ? '<p class="doux">' + (c.type === 'pendant' ? 'Rien pris' : 'Rien mangé') + (d.some(x => (x.items || []).length) ? '. Ce qui était noté sera retiré.' : '') + '</p>' : L.html(c.items, { r, court: true }) + L.perdus(c.perdus, r) + avec(c, r) + '<p class="carte-g"><b id="dr-g-' + r + '">' + V.nb(t.G) + ' g</b> de glucides</p>') +
        (d.some(x => (x.items || []).length) && !c.saute ? '<div class="deja"><p class="info">' + (c.zero ? 'Ce repas était déjà noté. Je ne garde que ce que tu viens de dire.' : 'Déjà noté, je complète. ' + esc(changes(c))) + '</p>' + puce('dr-mode', 'data-r="' + r + '"', c.zero ? 'Compléter plutôt' : 'Garder seulement ce que je viens de dire') + '</div>' : '') + '</section>';
    }).join('') + bilan() + (D.SRC.retour && e.repas.length ? '<div class="rang"><button class="btn fin" type="button" data-a="t-retours">Quelque chose cloche ?</button></div>' : '');
  }
  /* Ce que la photo ne montre pas, et qu'il a déjà ajouté à ce plat-là. */
  const oublis = c => c.oeil && OE ? OE.souvent(c.items.map(racine.Oeil.ident)) : [], avec = (c, r) => { const l = oublis(c); return l.length ? '<div class="puces avec"><span class="info">Avec, la dernière fois :</span>' + l.map(({ i }, n) => puce('dr-avec', 'data-r="' + r + '" data-n="' + n + '"', '+ ' + esc(N.nomDe(i)) + (N.parUnite(i) ? '' : ' ' + V.nb(i.g) + ' g'))).join('') + '</div>' : ''; };
  const changes = c => { const l = [...new Map((c.faits || []).map(f => [f.nom + f.g, U.dire(f, v => V.nb(v))])).values()]; return l.length ? V.maj(l.slice(0, 4).join(', ')) + (l.length > 4 ? '…' : '.') : 'Rien de nouveau.'; };
  const direPoids = D0 => D0.flatMap(d => d.B.map(b => racine.PeseesApp.resultat(b, { salee: o.pesees().salee(d.date), passe: d.date < etat.auj }))).join('');
  /* Ce qui n'est pas un repas, mais qui sera enregistré aussi. */
  function bilan() {
    const e = E(), S0 = jour().seances, x = S0.filter(s => e.ressentis[s.id] || e.nages[s.id] || e.roles[s.id] || e.sensations[s.id] || (e.annulees || {})[s.id]).map((s) => '<div class="ligne"><div><b>' + esc(racine.Roles.NOMS[roleDe(s)] || (e.roles[s.id] === 'seance' ? 'Séance' : s.nom)) + '</b><p>' + [(e.annulees || {})[s.id] ? 'annulée' : '', e.roles[s.id] ? V.morceau(s) : '', e.ressentis[s.id] ? 'ressenti ' + e.ressentis[s.id] + ' sur 10, ' + V.CR10[e.ressentis[s.id]] : '', e.sensations[s.id] ? racine.Roles.DITES[e.sensations[s.id]] : '', e.nages[s.id] ? esc(Nage.dire(Nage.lire(e.nages[s.id]).series).join(' ; ')) : ''].filter(Boolean).join('<br>') + '</p></div><span></span><button class="ote" type="button" data-a="dr-oter-seance" data-id="' + esc(s.id) + '" aria-label="Refaire ' + esc(s.nom) + '">' + croix + '</button></div>').join('');
    const eau = e.eau ? '<section class="carte"><div class="ligne"><div><b>Eau</b><p id="dr-eau-l">' + (e.eau.tout ? 'bue dans la journée, en tout' : 'de plus dans la journée') + '</p></div><div class="qte"><input id="dr-eau" inputmode="decimal" autocomplete="off" aria-label="Eau bue, en litres" value="' + V.nb(e.eau.ml / 1000, 2) + '"><span>L</span></div><button class="ote" type="button" data-a="dr-oter-eau" aria-label="Retirer l\'eau">' + croix + '</button></div></section>' : '';
    const D0 = pesees(), nomS = (d, id) => { const s = K().jour(d).seances.find(y => y.id === id); return s ? esc(s.nom) : 'la séance'; }, poids = e.pesees.length ? '<section class="carte"><p class="petit-titre">Ton poids</p>' + e.pesees.map((y, n) => '<div class="ligne"><div><b>' + ({ matin: 'Au réveil', avant: 'Avant', apres: 'Après', perte: 'Perdu pendant' }[y.quand]) + (y.quand === 'matin' ? '' : ' ' + nomS(y.date, y.seance)) + '</b><p>' + [y.date === e.date ? '' : V.maj(V.jourLong(y.date)), y.chaleur ? 'à la chaleur' : ''].filter(Boolean).join(', ') + '</p></div><div class="qte"><input id="dr-kg-' + n + '" data-kg="' + n + '" inputmode="decimal" autocomplete="off" aria-label="Poids, en kilos" value="' + String(y.kg).replace('.', ',') + '"><span>kg</span></div><button class="ote" type="button" data-a="dr-oter-kg" data-v="' + n + '" aria-label="Retirer ce poids">' + croix + '</button></div>').join('') + '<div class="conseils" id="dr-kg-r" style="margin-top:10px">' + direPoids(D0) + '</div></section>' : '';
    const N1 = e.natation, nat = N1 ? '<section class="carte"><div class="ligne"><div><b>Natation' + (N1.m ? ', ' + V.nb(N1.m) + ' m' : '') + '</b><p>' + (N1.texte.includes('\n') || /[×a-z]{3}/i.test(N1.texte) ? esc(N1.texte).replace(/\n/g, '<br>') : 'Tu peux aussi dire tes séries.') + '</p>' + (N1.note && !e.ressentis['@nat'] || N1.sensation ? '<p>' + V.maj([N1.note ? 'ressenti ' + N1.note + ' sur 10' : '', N1.sensation ? racine.Roles.DITES[N1.sensation] : ''].filter(Boolean).join(', ')) + '</p>' : '') + '</div><span></span><button class="ote" type="button" data-a="dr-oter-nat" aria-label="Retirer la natation">' + croix + '</button></div><div class="deux-c"><div class="champ"><label for="dr-nat-h">Début</label><input type="time" id="dr-nat-h" value="' + hhmm(N1.debut) + '"></div><div class="champ"><label for="dr-nat-min">Durée, en minutes</label><input id="dr-nat-min" inputmode="numeric" autocomplete="off" value="' + N1.min + '"></div></div><p class="info">' + (N1.sure ? '' : 'Durée estimée : corrige-la si besoin. ') + (D.SRC.envoyerNage && etat.intervals && etat.reglages.envoi !== false ? (D.SRC.nageDouble && D.SRC.nageDouble({ date: N1.date || e.date, debut: N1.debut }) ? 'Strava l\'a déjà mise dans Intervals.' : 'Elle partira toute seule dans Intervals.') : '') + '</p></section>' : '';
    return nat + poids + eau + (x ? '<section class="carte"><p class="petit-titre">Tes séances</p>' + x + '</section>' : '') + (e.complet ? '<p class="info">Journée complète : elle comptera dans ton bilan.</p>' : '');
  }
  const compte = l => { const b = l.filter(c => c.type === 'boisson').length, r = l.length - b; return [r ? r + ' repas' : '', b ? b + (b > 1 ? ' boissons' : ' boisson') : ''].filter(Boolean).join(', '); };
  function rTotal() {
    const e = E(), l = e.repas.filter(c => c.items.length), t = M.total(l.flatMap(c => c.items)), j = jour(), enleve = M.total(e.repas.filter(c => c.date === e.date).flatMap(c => deja(c)).flatMap(r => r.items || [])).G, total = j.mange.G - enleve + M.total(l.filter(c => c.date === e.date).flatMap(c => c.items)).G, n = l.length, s = [e.ressentis, e.nages, e.roles, e.sensations, e.annulees || {}].reduce((a, x) => a + Object.keys(x).length, 0);
    $('dr-total').textContent = n ? V.nb(t.G) + ' g de glucides' : ''; $('dr-reste').textContent = n ? compte(l) + '. Total du jour : ' + V.nb(total) + ' g sur ' + V.nb(j.cible.G) + '.' : ''; $('dr-ok').hidden = !(n || e.repas.length || s || e.eau || e.pesees.length || e.natation); $('dr-ok').disabled = !!stop;
    for (const [r, c] of e.repas.entries()) { const b = $('dr-g-' + r); if (b) b.textContent = V.nb(M.total(c.items).G) + ' g'; }
  }

  /* ───────── Voix ───────── */
  const parler = t => { if (voix && !(dictee && dictee.active())) voix.speak(t, { language: 'fr' }).catch(x => { if (x && ['not_granted', 'unavailable'].includes(x.code)) { voix = null; parle = false; $('dr-voix-l').hidden = true; } }); };
  const taire = () => { if (voix) voix.stop().catch(() => {}); };

  /* ───────── Enregistrer ───────── */
  async function enregistrer() {
    const e = E(); if (stop) return o.bulle('Claude lit encore. Attends un instant.'); if ((e.texte.trim() && !amorce(e.texte)) || photos.length || cliches.length) { if (cliches.length && !e.texte.trim()) return o.bulle('Je regarde encore ta photo. Attends un instant.'); info('Touche d\'abord « Envoyer » pour ' + (photos.length ? 'la photo' : 'ce que tu viens d\'écrire') + ', ou efface-' + (photos.length ? 'la' : 'le') + '.'); $('dr-info').scrollIntoView({ block: 'nearest' }); return; }
    const manque = e.repas.find(c => (c.perdus || []).length); if (manque) { const z = $('dr-repas').querySelector('.perdue'); if (z) z.scrollIntoView({ block: 'center' }); return o.bulle('Choisis un aliment pour « ' + manque.perdus[0] + ' », ou retire-le'); }
    const attend = questions().find(q => q.oblige); if (attend) { $('dr-question').scrollIntoView({ block: 'center' }); return o.bulle('Il reste une réponse à donner : ' + attend.texte); }
    const F = [], maintenant = new Date().toISOString(), W = (g, i, d) => F.push([g, i, d]), avant = (g, i) => { const l = { repas: etat.repas, jours: etat.joursDoc }[g], x = l.find(y => y.id === i); return x ? o.nu(x) : null; }; let total = 0, n = 0;
    for (const c of e.repas) {
      N.ecarts(c.items, e.dit, c.oeil); const items = c.items.filter(i => i.g > 0 || i.qte > 0).map(N.propre); const vieux = deja(c); if (!items.length && !c.saute) { if (vieux.length && (c.faits || []).some(f => f.g === 'ote')) for (const r of vieux) W('repas', r.id, null); continue; } for (const r of vieux.slice(1)) W('repas', r.id, null); if (vieux[0]) c.doc = vieux[0].id;
      let seance = c.seance; if (c.type === 'pendant' && !seance) { const s = K().jour(c.date).seances.slice().sort((a, b) => b.min - a.min)[0]; seance = s ? s.id : null; } c.doc ||= o.idNeuf('r'); total += M.total(items).G; n++;
      W('repas', c.doc, { date: c.date, type: c.type, seance: c.type === 'pendant' ? seance : null, hm: c.hm || hhmm(heureDe(c)), items, ...(c.oeil || (vieux[0] && vieux[0].oeil) ? { oeil: { ...((vieux[0] || {}).oeil || {}), ...(c.oeil || {}) } } : {}), ...(c.saute ? (c.type === 'pendant' ? { rien: true } : { saute: true }) : {}), cree: (vieux[0] && vieux[0].cree) || maintenant, maj: maintenant });
    }
    if (e.complet || e.eau && e.eau.ml > 0) { const x = jour().eau, ml = e.eau && Math.min(12000, e.eau.tout ? e.eau.ml : (x.tout ? x.bu : x.dit) + e.eau.ml); await o.stock.attendre('jours'); W('jours', e.date, { ...(avant('jours', e.date) || {}), date: e.date, ...(e.complet ? { complet: true } : {}), ...(ml > 0 ? { eau: { ml, ...(e.eau.tout || x.tout ? { tout: true } : {}), maj: maintenant } } : {}) }); }
    const dates = [...new Set([e.ressentis, e.nages, e.roles, e.sensations, e.annulees || {}].flatMap(x => Object.keys(x)))].filter(k => k !== '@nat'); if (!F.length && !dates.length && !e.pesees.length && !e.natation) return; const PJ = pesees(); $('dr-ok').disabled = true; const D0 = F.map(([g, i]) => [g, i, avant(g, i)]), defaire = [];
    for (const [k, [g, i, d]] of F.entries()) { if (!await o.ecrire(g, i, d)) { $('dr-ok').disabled = false; return; } defaire.push(() => o.ecrire(g, i, D0[k][2])); }
    for (const i of dates) { const x = await o.completer(i, { ...(e.ressentis[i] ? { ressenti: e.ressentis[i] } : {}), ...(e.nages[i] ? { nage: e.nages[i] } : {}), ...(e.roles[i] ? { role: e.roles[i] } : {}), ...(e.sensations[i] ? { sensation: e.sensations[i] } : {}), ...((e.annulees || {})[i] ? { statut: 'pasfaite' } : {}) }, e.date); if (!x) { $('dr-ok').disabled = false; return; } defaire.push(x); }
    if (e.natation) { // partir : elle attend quelques secondes, le temps d'un « Annuler », puis s'envoie
      const x = e.natation, note = e.ressentis['@nat'] || x.note, d = { debut: x.debut, min: x.min, ...(x.m ? { km: x.m / 1000 } : {}), ...(x.texte ? { nage: x.texte } : {}), ...(note ? { ressenti: note } : {}), ...(x.sensation ? { sensation: x.sensation } : {}), partir: Date.now() }; let f = null;
      if (x.cible) f = await o.completer(x.cible, { ...d, statut: 'faite' }, e.date); else { const i = o.idNeuf('m'); f = await o.ecrire('seances', i, { genre: 'manuelle', date: e.date, sport: 'natation', nom: 'Natation', effort: 'facile', ajeun: false, ...d }) ? () => o.ecrire('seances', i, null) : null; } if (!f) { $('dr-ok').disabled = false; return; } defaire.push(f);
    }
    for (const d of PJ) { if (d.neuf) { const f = await o.noterJour(d.date, { poids: d.matin }); if (!f) { $('dr-ok').disabled = false; return; } defaire.push(f); } for (const x of d.l) { const f = await o.completer(x.s.id, { pesee: o.pesees().complete(x.s, x.pesee, x.chaleur, d.B.find(b => b.id === x.s.id)), chaleur: x.chaleur }, d.date); if (!f) { $('dr-ok').disabled = false; return; } defaire.push(f); } }
    const b0 = PJ.flatMap(d => d.B).pop(), kilos = !PJ.length ? '' : b0 && b0.boire ? '−' + PE.kg(b0.perte) + ' kg : bois environ ' + V.nb(b0.boire / 1000, 1) + ' L' : 'Poids noté';
    const faits = e.repas.filter(c => c.items.length || c.saute), seules = faits.length && faits.every(c => c.type === 'boisson') ? faits.flatMap(c => c.items) : null;
    if (D.SRC.motLu) for (const m of e.mots || []) defaire.push(D.SRC.motLu(m)); // les mots de Claude sont enregistrés : ils peuvent disparaître du calendrier
    o.ui().recit = null; taire(); o.fermer(); o.bulle(n ? (seules ? 'Noté : ' + B.nom(seules) + ', ' + B.detail(seules) : 'Journée notée : ' + compte(faits) + ', ' + V.nb(total) + ' g de glucides') + (e.eau ? ', ' + V.litres(e.eau.ml) + ' L d\'eau' : '') + (kilos ? '. ' + kilos : '') : e.eau ? V.litres(e.eau.ml) + ' L d\'eau notés' + (kilos ? '. ' + kilos : '') : e.natation ? 'Natation notée' + (e.natation.m ? ' : ' + V.nb(e.natation.m) + ' m' : '') + (kilos ? '. ' + kilos : '') : kilos || 'Séances mises à jour', async () => { for (const f of defaire.reverse()) await f(); });
  }

  /* ───────── Ouvrir ───────── */
  function ouvrir(g = {}) {
    const ui = o.ui(), date = g.date || (ui.vue === 'jour' && ui.date <= etat.auj ? ui.date : etat.auj); if (!ui.recit || ui.recit.date !== date) ui.recit = neuf(date); const e = ui.recit, mot = g.texte && !(e.mots ||= []).includes(g.mot); if (mot) { e.texte = [e.texte.trim(), g.texte].filter(Boolean).join('\n'); e.mots.push(g.mot); } // un mot de Claude : il s'ajoute à un récit commencé ; rouvert, il garde les corrections
    photos = []; cliches = []; message = ''; dite = ''; dit = e.texte; L.replier(); $('dr-texte').value = e.texte; $('dr-question').innerHTML = ''; if (!$('d-recit').open) $('d-recit').showModal(); rendre(); $('d-recit').querySelector('.d-corps').scrollTop = 0; if (mot) envoyer();
  }
  async function choisir(fichiers) {
    if (D.SRC.regarder) return regarder(fichiers);
    if (D.SRC.photoPrise) { const dire = await D.SRC.photoPrise(fichiers, { date: E().date }); if (!(claude && claude.images)) { E().ecrire = true; message = dire; rDire(); return $('dr-envoyer').scrollIntoView({ block: 'nearest' }); } }
    const max = (claude && claude.nb) || 1, l = fichiers.slice(0, Math.max(0, max - photos.length)); for (const b of l) photos.push({ blob: b, vue: await N.vignette(b) }); message = fichiers.length > l.length ? max + ' photos au plus à la fois.' : 'Ajoute un mot si tu veux, comme l\'heure ou les quantités, puis envoie.'; rDire(); }
  const garde = c => c.items.length || c.choix.length || (c.perdus || []).length || c.saute || (c.base || []).length > 0 && (c.faits || []).length > 0, cible = b => { const c = E().repas[+b.dataset.r]; return c && c.items; };
  return {
    ouvrir, rendre, photos: choisir, relire,
    actions: {
      recit: () => { o.fermer(); ouvrir(); }, 'dr-envoyer': envoyer, 'dr-repondre': b => repondre(b.dataset.v), 'dr-nage-ok': validerNage, 'dr-enregistrer': enregistrer,
      'dr-veille': () => { const e = E(), t = e.texte, p = photos; o.ui().recit = { ...neuf(e.date === etat.auj ? C.decaler(etat.auj, -1) : etat.auj), texte: t }; ouvrir({ date: E().date }); photos = p; rDire(); },
      'dr-plus': () => { E().ecrire = true; message = ''; rDire(); $('dr-texte').focus(); }, 'dr-sauter': () => { E().direct = true; E().ecrire = false; rendre(); }, 'dr-recommencer': () => { const a = E(); o.ui().recit = neuf(a.date); ouvrir({ date: a.date }); o.bulle('Récit effacé', () => { o.ui().recit = a; if ($('d-recit').open) ouvrir({ date: a.date }); }); },
      'dr-oter-nat': () => { E().natation = null; delete E().ressentis['@nat']; rendre(); },
      'dr-oter-kg': b => { E().pesees.splice(+b.dataset.v, 1); rendre(); },
      'dr-oter': b => { const e = E(), [c] = e.repas.splice(+b.dataset.v, 1); if (c && !c.saute) for (const t of ['manque-' + c.type]) e.passees.push(t); rendre(); }, 'dr-oter-photo': b => { const n = +b.dataset.v; if (n < photos.length) photos.splice(n, 1); else cliches.splice(n - photos.length, 1); message = ''; rDire(); }, 'dr-oter-eau': () => { const e = E(); e.eau = null; e.passees.push('eau'); rendre(); }, 'dr-oter-seance': b => { const e = E(); for (const x of [e.ressentis, e.nages, e.sensations, e.annulees || {}]) delete x[b.dataset.id]; if (e.roles[b.dataset.id]) e.roles = {}; rendre(); },
      'dr-mode': b => { const c = E().repas[+b.dataset.r]; c.zero = !c.zero; composer(c); L.replier(); rendre(); }, 'dr-avec': b => { const c = E().repas[+b.dataset.r], x = c && oublis(c)[+b.dataset.n]; if (!x) return; const i = { ...N.copie(x.i), habituel: true, estime: true }; c.items.push(marquer(i)); (c.dits ||= []).push({ lignes: [i], texte: '', otes: [] }); rendre(); },
      'r-oter': b => { const c0 = E().repas[+b.dataset.r], [i0] = cible(b).splice(+b.dataset.v, 1); if (i0 && i0.oeil) (c0.oeil ||= { f: '', ote: [] }).ote.push({ n: i0.oeil.n, c: i0.oeil.c }); if (i0 && !i0.oeil && (i0.vu || i0.dit)) signaler('retire', { nom: N.nomDe(i0), dit: i0.dit, vu: i0.vu, phrase: E().dit }); const e = E(); L.replier(); e.repas = e.repas.filter(garde); rendre(); }, 'r-changer': b => { L.deplier(+b.dataset.r, +b.dataset.n); rRepas(); }, 'r-changer-ok': b => { const c = E().repas[+b.dataset.r]; L.changer(c.items, +b.dataset.n, L.pris(b), E().dit); rendre(); },
      'r-perdu-ok': b => { const c = E().repas[+b.dataset.r], [t] = c.perdus.splice(+b.dataset.n, 1), a = L.pris(b); if (t && a) { signaler('aliment', { dit: t, avant: 'pas trouvé', apres: N.nomDe(a), phrase: E().dit }); const l = S.ligneDe(t, a, alim, etat.mesProduits); c.items.push(marquer(l)); (c.dits ||= []).push({ lignes: [l], texte: '', otes: [] }); } rendre(); }, 'r-perdu-oter': b => { const e = E(); e.repas[+b.dataset.r].perdus.splice(+b.dataset.n, 1); e.repas = e.repas.filter(garde); rendre(); }, 'r-portion': b => { const l = cible(b), n = +b.dataset.n; L.refaire(l, n, +b.dataset.v); if (!N.parUnite(l[n])) l[n].defaut = true; rendre(); }, 'r-peser': async b => { const e = E(); if (await L.peser(cible(b), +b.dataset.n, b.dataset.v) && E() === e) rendre(); },
      'dr-micro': () => { if (dictee.active()) { fini = D.SRC.mobile; dictee.stop(); return; } fini = false; if (E().ecrire !== true) { E().ecrire = true; message = ''; rDire(); } /* jamais de micro ouvert sans le champ et « J'ai fini » sous les yeux */ taire(); dictee.start().catch(x => { if (x.code !== 'stopped') info(D.sourd(x)); }); }
    },
    taper(e) { if (e.id === 'dr-nat-min' && E().natation) { const v = parseInt(e.value, 10); if (v >= 5 && v <= 300) Object.assign(E().natation, { min: v, sure: true }); return true; } if (e.dataset && e.dataset.kg != null) { const x = E().pesees[+e.dataset.kg], v = x && (x.quand === 'perte' ? parseFloat(e.value.replace(',', '.')) : racine.PeseesApp.kilos(e.value, K().q.poids)); if (v > 0) { x.kg = v; $('dr-kg-r').innerHTML = direPoids(pesees()); } return true; } if (e.id === 'dr-texte') { E().texte = dit = e.value; rEnvoyer(); if (message) { message = ''; $('dr-info').textContent = ''; } return true; } if (e.id === 'dr-nage') return true; if (e.id === 'dr-eau') { const v = parseFloat(e.value.replace(',', '.')); if (v > 0 && v <= 12 && E().eau) E().eau.ml = Math.round(v * 1000); return true; } if (/^r\d+q-\d+$/.test(e.id || '')) { L.taper(cible(e), e); rTotal(); return true; } if (e.classList.contains('ch-cherche') && e.dataset.r != null) { L.chercher(e); return true; } return false; },
    changer(e) {
      if (e.id === 'dr-nat-h' && E().natation) { const v = enMin(e.value); if (v != null) E().natation.debut = v; return true; }
      if (e.id === 'dr-photo') { const l = [...e.files]; e.value = ''; if (l.length) choisir(l); return true; } if (e.id === 'dr-voix') { parle = e.checked; o.local('voix', parle ? '1' : ''); dite = ''; if (parle) { rQuestion(); if (!$('dr-question').firstElementChild) parler($('dr-label').textContent); } else taire(); return true; }
      if (e.dataset.heure != null) { const c = E().repas[+e.dataset.heure]; if (e.value) { c.hm = e.value; c.dite = true; } e.blur(); trier(); rendre(); return true; }
      if (e.dataset.moment != null) { const c = E().repas[+e.dataset.moment], s = jour().seances.find(x => x.id === e.value); if (s) { c.type = 'pendant'; c.seance = s.id; } else if (e.value) { c.type = e.value; c.seance = null; if (!c.dite) c.hm = null; } deplacer(c); e.blur(); trier(); rendre(); return true; }
      if (/^r\d+q-\d+$/.test(e.id || '')) { rQuestion(); return true; } return ['dr-texte', 'dr-nage', 'dr-eau', 'dr-nat-min'].includes(e.id) || e.dataset && e.dataset.kg != null || e.classList.contains('ch-cherche');
    },
    claude(r) { claude = r; if ($('d-recit').open) rDire(); }, voix(v) { voix = v; parle = o.local('voix') === '1'; $('dr-voix').checked = parle; if ($('d-recit').open) rDire(); },
    dictee(d) {
      dictee = d; if (!d) return; const joindre = t => (dit + (dit && t && !/\s$/.test(dit) ? ' ' : '') + t).replace(/^\s+/, '');
      d.onFinal(({ text }) => { if (!E()) return; E().texte = dit = $('dr-texte').value = joindre(text); message = ''; }); d.onPartial(({ text }) => { $('dr-texte').value = joindre(text || ''); rEnvoyer(); });
      d.onState(({ state }) => { D.boutonDictee($('dr-micro'), state); if (E() && $('d-recit').open) rEnvoyer(); if (state === 'idle' && fini) { fini = false; if (E() && $('d-recit').open && dit.trim()) envoyer(); } }); if ($('d-recit').open) rDire();
    },
    arreter() { if (dictee && dictee.active()) dictee.stop(); if (stop) stop.abort(); taire(); }
  };
}
racine.Recit = { creer };
})(typeof globalThis !== 'undefined' ? globalThis : window);
