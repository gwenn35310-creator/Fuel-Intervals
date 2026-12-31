/* calcul.js : assemble séances, repas et réglages, jour par jour, puis rend les verdicts.
   Aucune écriture, aucun accès à la page : on lui donne l'état, il renvoie des résultats.

   état e : {
     auj 'AAAA-MM-JJ', now (minutes depuis minuit),
     profilCoros, forme, poids [{j,kg}], sante {jour:{actives}}, seances [faites], anciennes [90 jours, pour les habitudes], strava [30 jours, tous sports], stravaLu,
     calendrier [], plan {seances}, reglages {}, repas [{id,date,hm,type,seance,items,saute}],
     ajust {idSeance:{statut,debut,min,kcal,ajeun,ressenti,nage}}, manuelles [{id,date,sport,nom,debut,min,km,kcal,effort,segments,ressenti,nage}], jours {date:{complet, eau:{ml, tout}}},
     produits [catalogue], } */
(function (racine) {
'use strict';
const M = racine.Moteur, C = racine.Coros, Nage = racine.Nage, PE = racine.Pesees, { borne, somme } = M;

const ORDRE = ['petitdej', 'collation', 'dejeuner', 'gouter', 'diner'];
const NOMS = { petitdej: 'Petit-déjeuner', collation: 'Collation', dejeuner: 'Déjeuner', gouter: 'Goûter', diner: 'Dîner', pendant: 'Pendant la séance', boisson: 'Boisson' }; // boisson : prise seule, elle ne remplace aucun repas
const HORAIRES = { petitdej: 450, collation: 615, dejeuner: 750, gouter: 990, diner: 1185 };
const MARGE = { petitdej: 60, collation: 30, dejeuner: 60, gouter: 45, diner: 60 }; // retard toléré avant « pas noté »

const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
const enMin = h => { const m = /^(\d{1,2}):(\d\d)/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null; };
const heure = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''); };
const rond = m => heure(Math.round(m / 5) * 5); // échéances calculées : à 5 minutes près
const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

function creer(e) {
  const R = e.reglages || {}, dec = C.decaler, memo = {};
  const une = (cle, f) => cle in memo ? memo[cle] : (memo[cle] = f());

  /* ───── Profil : Coros, puis tes réglages par-dessus ───── */
  const nages = (e.strava || []).filter(a => a.sport === 'natation'), hab = C.habitudes((e.anciennes && e.anciennes.length ? e.anciennes : e.seances).concat(nages));
  const auto = { ...(e.profilCoros || {}), ...(e.forme || {}), kcalKm: hab.kcalKm, kcalMinMuscu: hab.kcalMinMuscu }, pas = C.pasHorsSport(e.sante || {}, (e.anciennes || []).concat(e.seances), e.auj); auto.kpas = pas.mediane;
  /* Le poids écrit ici passe avant celui de la montre et du profil. Les cibles suivent la moyenne de 7 jours, pas un matin isolé. */
  const suivi = PE.suite(e.poids, Object.entries(e.jours || {}).map(([j, x]) => ({ j, kg: x && x.poids }))), pese = suivi.find(x => x.toi), frais = pese && pese.j >= dec(e.auj, -14); if (suivi.length) auto.poids = frais ? Math.round(PE.moyenne(suivi, pese.j) * 10) / 10 : suivi[0].kg;
  const poidsDe = date => { const x = e.jours && e.jours[date]; return x && x.poids > 0 ? x.poids : null; };
  const mois = +e.auj.slice(5, 7); auto.meteo = mois <= 2 || mois === 12 ? 'froid' : mois >= 6 && mois <= 8 ? 'chaud' : 'doux'; // saisons françaises, modifiable dans le profil
  const q = M.profil({ ...auto, ...R, ...(frais ? { poids: auto.poids } : {}) });
  /* Ses pesées autour d'une séance corrigent la sueur prévue des suivantes. */
  const mesures = () => une('mesures', () => Object.values(e.ajust || {}).concat(e.manuelles || []).filter(x => x.pesee && x.pesee.ratio > 0).map(x => ({ date: x.date, chaleur: !!x.chaleur, ...x.pesee })).sort((a, b) => a.date < b.date ? 1 : -1)); q.sueurDe = s => PE.correction(mesures(), s.chaleur, s.sport === 'natation');
  const auChaud = s => PE.CHAUD.test([s.titre, s.nom, s.texte].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
  const H = { ...HORAIRES, ...(R.horaires || {}) }, lever = Math.min(H.petitdej - 15, R.lever || 1440);
  const mien = id => { const p = (e.mesProduits || []).find(p => p.id === id); return p && (p.par === 'unite' || p.portion) ? { n: p.nom, G: Math.round(p.par === 'unite' ? p.G : p.G * p.portion / 100), eau: p.eau } : null; };
  const produit = id => id ? (e.produits || []).find(p => p.id === id) || mien(id) : null;
  const pGel = produit(R.gel), pBidon = produit(R.bidon);
  const choix = { gel: pGel && { nom: pGel.n, G: pGel.G, mix: pGel.mix }, bidon: pBidon && { nom: 'bidon ' + pBidon.n, G: pBidon.G, eau: pBidon.eau || 500, mix: pBidon.mix } };
  /* Au-dessus de 60 g/h, il faut du glucose et du fructose. null : rien à dire ; sinon les produits choisis qui n'en ont pas (liste vide : on ne sait pas). */
  const melange = (gh, sport) => { if (!(gh > 60)) return null; const l = [choix.gel, sport === 'course' ? null : choix.bidon].filter(Boolean), sans = l.filter(x => x.mix === 0); return sans.length ? sans.map(x => x.nom) : l.length && l.every(x => x.mix === 1) ? null : []; };

  /* ───── Séances prévues, avec un identifiant stable d'une synchro à l'autre ───── */
  const vus = {};
  const prevues = C.seancesPrevues(e.calendrier || [], e.plan, q).map(p => { let id = 'p-' + p.date + '-' + slug(p.nom); if (vus[id]) id += '-' + (++vus[id]); else vus[id] = 1; return { ...p, id }; });
  const aj = id => (e.ajust && e.ajust[id]) || {};

  /* ───── Natation : des mots aux séries ───── */
  /* Allure au seuil : la tienne, sinon celle de tes dernières séries au seuil, sinon une estimation. */
  const seuilNage = R.allureNage > 0 ? { s: R.allureNage, de: 'toi' } : une('seuil', () => { const l = Nage.seuilLu(nages.map(a => ({ date: a.date, texte: aj('s' + a.id).nage ?? a.texte })).concat((e.anciennes || []).concat(e.seances).filter(a => a.sport === 'natation' && a.strava).map(a => ({ date: a.date, texte: aj(a.id).nage ?? a.texte }))).sort((a, b) => a.date < b.date ? 1 : -1)), c = (e.forme || {}).seuilNage; return l ? { ...l, de: 'series' } : c ? { s: c, de: 'intervals' } : { s: Nage.seuilEstime(q), de: 'estime' }; });
  /* Les séries écrites ici, sinon dans Strava, sinon celles du plan quand la distance colle. « nage » vide : l'athlète n'en veut pas. */
  /* Une natation dure aussi ses récupérations. Intervals et Strava donnent le temps nagé, et à part le temps total : c'est le total qui compte, sauf s'il dépasse le double (montre oubliée). */
  const entiere = s => s.sport === 'natation' && !s.dureeDite && s.ecoule > s.min + 0.5 && s.ecoule <= Math.max(s.min * 2, s.min + 20) && s.ecoule <= 300 ? { ...s, min: s.ecoule, nageMin: s.min } : s;
  const decrire = brute => {
    const s = entiere(brute); if (s.sport !== 'natation' || s.nage === '') return s;
    const lire = (t, de) => { const r = t && Nage.lire(t); return r && (de === 'toi' || !Nage.simple(r.series)) ? { texte: t, liste: r.series, m: r.m, de } : null; };
    const colle = s.source === 'plan' || (s.prevue && s.km && s.prevue.km && Math.abs(s.km / s.prevue.km - 1) < 0.15), x = lire(s.nage, 'toi') || lire(s.texte, 'strava') || (colle ? lire(s.description, 'plan') : null); if (!x) return s;
    const d = Nage.derouler(x.liste, { seuil: seuilNage.s, min: s.min, m: s.km ? s.km * 1000 : null });
    return { ...s, km: s.km || Math.round(x.m / 10) / 100, series: { ...x, oublie: d.oublie }, blocs: Nage.blocs(d) };
  };

  /* Séances d'un jour : faites, à venir, à confirmer, écartées. */
  const roleDe = s => aj(s.id).role ?? s.role; // dit par l'athlète, sinon déjà marqué dans Intervals
  const seancesDe = date => une('s' + date, () => {
    const passe = date < e.auj, auj = date === e.auj;
    /* Une séance racontée ici, puis revenue d'Intervals : c'est la même, et ce qui en a été dit la suit. */
    const meme = (s, m) => s.sport === m.sport && (Math.abs(s.debut - m.debut) <= 30 || s.km > 0 && m.km > 0 && Math.abs(s.km / m.km - 1) <= 0.03 && Math.abs(s.debut - m.debut) <= 180); // à une autre heure, mais la même distance : créée là-bas à l'heure du plan
    const ecrites = (e.manuelles || []).filter(m => m.date === date), revenue = m => e.seances.some(s => s.icu && s.date === date && meme(s, m)), dite = s => s.icu && ecrites.find(m => meme(s, m)) || {};
    /* suit : l'effort et les sensations dits avant qu'elle n'arrive, à transmettre aussi. Pas si Intervals dit autre chose : c'est l'athlète qui l'y a mis. */
    const suivre = (a, b, s, k) => a[k] == null && b[k] > 0 && (!(s[k] > 0) || s[k] === b[k]) ? { [k]: b[k] } : {};
    const regler = s => { const a = aj(s.id), b = s.prevue ? { ...dite(s), ...aj(s.prevue.id) } : dite(s); return decrire({ ...s, ...(s.icu ? { suit: { ...suivre(a, b, s, 'ressenti'), ...suivre(a, b, s, 'sensation') } } : {}), debut: a.debut ?? s.debut, min: a.min ?? s.min, dureeDite: a.min != null, km: a.km ?? s.km, kcal: a.kcal ?? s.kcal, ajeun: !!(a.ajeun ?? s.ajeun), confort: a.confort, ressenti: a.ressenti ?? b.ressenti ?? s.ressenti ?? null, sensation: a.sensation ?? b.sensation ?? s.sensation ?? null, role: roleDe(s) || null, pesee: a.pesee || b.pesee ? { ...b.pesee, ...a.pesee } : null, chaleur: a.chaleur ?? b.chaleur ?? auChaud(s), rienPris: !!(a.rienPris ?? b.rienPris ?? s.rienPris), nage: a.nage ?? b.nage ?? s.nage ?? null, heureSure: s.heureSure || a.debut != null }); }; // ce qui a été dit d'une séance prévue suit la séance faite
    const toi = ecrites.filter(m => !revenue(m)).map(m => regler({ ...m, source: 'toi', heureSure: true, blocs: m.segments ? m.segments.filter(x => x.p).map(x => ({ min: x.min, p: x.p * (x.sport === 'natation' ? M.K.VO2_NAGE : 1) })) : null, statut: passe || (auj && m.debut + m.min <= e.now) ? 'faite' : 'prevue' }));
    const coros = e.seances.filter(s => s.date === date && s.min >= 8 && aj(s.id).statut !== 'pasfaite' && !(s.source === 'import' && (e.manuelles || []).some(m => m.date === date && m.sport === s.sport && Math.abs(m.debut - s.debut) <= 90))).map(s => ({ ...s, ...((e.puissances || {})[s.label]) }));
    /* Strava ajoute ce que Coros n'a pas, la natation surtout. Même moment : c'est la même séance. */
    const brut = e.seances.filter(s => s.date === date && s.min >= 8), commun = (a, b) => Math.min(a.debut + a.min, b.debut + b.min) - Math.max(a.debut, b.debut) > 0.4 * Math.min(a.min, b.min);
    for (const a of (e.strava || []).filter(x => x.date === date && x.min >= 8)) {
      const c = brut.find(s => commun(a, s)), k = c && coros.find(s => s.id === c.id); if (k) Object.assign(k, { strava: a.id, texte: a.texte });
      if (!c && aj('s' + a.id).statut !== 'pasfaite' && !(e.manuelles || []).some(m => m.date === date && m.sport === a.sport && Math.abs(m.debut - a.debut) <= 90)) coros.push({ id: 's' + a.id, strava: a.id, date, debut: a.debut, sec: a.sec, texte: a.texte, min: a.min, ecoule: a.ecoule, km: a.km, kcal: a.kcal, sport: a.sport, nom: a.genre, ...(a.ressenti ? { ressenti: a.ressenti } : {}), statut: 'faite', source: 'strava', heureSure: true });
    }
    /* L'échauffement et le retour au calme enregistrés à part ne prennent pas la place de la séance prévue : elle va au morceau principal. */
    const RO = racine.Roles, morceaux = coros.filter(s => RO.annexe({ role: roleDe(s) })), parts = {}; for (const s of coros) if (roleDe(s) === 'seance' || !roleDe(s) && morceaux.some(x => x.sport === s.sport) && coros.filter(x => x.sport === s.sport && !morceaux.includes(x)).length === 1) { const l = morceaux.filter(x => x.sport === s.sport); parts[s.id] = { min: s.min + l.reduce((a, x) => a + x.min, 0), avant: l.some(x => roleDe(x) === 'echauffement'), apres: l.some(x => roleDe(x) === 'retour') }; }
    const r = C.rapprocher(coros.filter(s => !morceaux.includes(s)), prevues.filter(p => p.date === date), parts); r.faites = r.faites.concat(morceaux.map(s => ({ ...s, nom: RO.NOMS[roleDe(s)] })));
    const faites = r.faites.map(regler), ecartees = [], nages = [], reste = [];
    for (const p0 of r.restantes) {
      const p = regler(p0), a = aj(p.id);
      if (a.statut === 'pasfaite') { ecartees.push({ ...p, statut: 'pasfaite' }); continue; }
      if (a.statut === 'faite') { nages.push({ ...p, statut: 'faite' }); continue; }
      if (p.sport === 'natation') { passe ? ecartees.push({ ...p, statut: e.stravaLu ? 'absente' : 'aconfirmer' }) : nages.push(p); continue; }
      if (passe) { ecartees.push({ ...p, statut: 'absente' }); continue; }
      if (auj && a.statut !== 'prevue' && a.debut == null && e.now >= 1230) { ecartees.push({ ...p, statut: 'absente' }); continue; }
      reste.push(p);
    }
    const base = [...faites, ...toi];
    const eau = C.placer(nages, base, hab.heures, {}, 0).map(s => s.statut === 'faite' ? s : { ...s, statut: auj && s.debut + s.min < e.now ? 'aconfirmer' : 'prevue' });
    const terre = C.placer(reste, [...base, ...eau], hab.heures, {}, auj ? e.now + 45 : 0).filter(s => s.heureSure || s.debut + s.min <= 1365 || (ecartees.push({ ...s, statut: 'absente' }), false)).map(s => auj && s.heureSure && aj(s.id).debut == null && aj(s.id).statut !== 'prevue' && s.debut + s.min + 60 < e.now ? { ...s, statut: 'aconfirmer' } : s); // son heure est passée d'une heure, et la montre n'a rien envoyé : on demande
    const liste = [...base, ...eau, ...terre].sort((x, y) => x.debut - y.debut).map(s => ({ ...s, fin: s.debut + s.min }));
    const auPlan = {}; for (const p of prevues) if (p.date === date) auPlan[p.sport] = (auPlan[p.sport] || 0) + 1;
    return { liste, ecartees, doubles: racine.Roles.groupes(liste, auPlan) };
  });

  /* ───── Repas notés ───── */
  const repasDe = date => une('r' + date, () => (e.repas || []).filter(r => r.date === date).map(r => ({ ...r, t: enMin(r.hm) ?? 720, tot: M.total(r.items || []) })).sort((a, b) => a.t - b.t));
  const complet = date => !!(e.jours && e.jours[date] && e.jours[date].complet);
  const pendantDe = (date, s) => { const l = repasDe(date).filter(r => r.type === 'pendant' && (r.seance === s.id || (!seancesDe(date).liste.some(x => x.id === r.seance) && r.t >= s.debut - 20 && r.t <= s.fin + 10))); return l.length ? { repas: l, tot: M.total(l.flatMap(r => r.items || [])) } : s.rienPris ? { repas: [], tot: M.total([]), rien: true } : null; }; // « rien pris » est une réponse, pas un oubli

  /* ───── Analyse des séances ───── */
  const planDe = s => s.course ? une('q' + s.id, () => M.planCourse(q, s.segments && s.segments.length ? s.segments : [{ sport: s.sport, min: s.min, p: 0.8 }], s)) : null;
  const analyses = date => une('a' + date, () => {
    const connu = date < e.auj;
    const ctx = { gkg: 6, lkg: 1.4, pre: q.poids, intra: 0 }, L = seancesDe(date).liste.map(s => { const a = M.analyserSeance(s, q, ctx); return { s, a, c: s.course ? M.ciblePendantCourse(planDe(s)) : M.ciblePendant(s, a, q) }; });
    const suites = []; L.forEach((x, i) => { i && x.s.debut - L[i - 1].s.fin <= M.ENCHAINE ? suites[suites.length - 1].push(x) : suites.push([x]); }); const cibles = suites.flatMap(l => M.pendantBloc(l, q));
    return L.map(({ s, a: a0 }, n) => {
      const cp = cibles[n], lu = pendantDe(date, s);
      const intra = lu ? lu.tot.G : complet(date) || (s.ajeun && !lu && connu) ? 0 : cp.g;
      const a = intra > 0 ? M.analyserSeance(s, q, { ...ctx, intra }) : a0;
      return { ...s, a, pendant: cp, luPendant: lu, intra };
    });
  });
  /* À côté du sport : ses pas de ce jour-là. Aujourd'hui n'est pas fini : ils ne comptent que s'ils dépassent déjà l'habitude. */
  const neatDe = date => { const p = pas.jours[date]; return !(p >= 0) || date > e.auj || (date === e.auj && p < (q.kpas || M.K.KPAS)) ? q.neat : M.horsSport(q, p); };

  const planTexte = P => { const p = M.provisions(P, choix), n = (k, nom) => k ? k + ' ' + (k > 1 ? nom.replace(/^(gel|bidon)/, m => m + 's') : nom) : ''; return p.bidons || p.gels ? { ...p, g: P.g, texte: [n(p.bidons, (choix.bidon || { nom: 'bidon de 500 ml à 40 g' }).nom), n(p.gels, (choix.gel || { nom: 'gel' }).nom)].filter(Boolean).join(' + '), rythme: 'répartis comme dans l\'onglet Course' } : null; };

  /* ───── Cible du jour ───── */
  const course = date => (e.manuelles || []).find(m => m.date === date && m.course);
  const cible = date => une('c' + date, () => {
    const l = d => analyses(d).map(s => s.a), c = M.cibleJour(q, l(dec(date, -1)), l(date), l(dec(date, 1)), { neat: neatDe(date) }); c.neat = neatDe(date); c.pas = pas.jours[date] >= 0 && date <= e.auj ? pas.jours[date] : null;
    for (const n of [1, 2]) { // charge en glucides avant une course enregistrée
      const x = course(dec(date, n)); if (!x) continue;
      const p = planDe(x); if (n > p.charge.jours) continue;
      c.charge = x; if (p.charge.g > c.G) { c.G = p.charge.g; c.L = Math.round(Math.min(c.L, 1.1 * q.poids)); c.kcal = 4 * c.G + 4 * c.P + 9 * c.L; c.gkg = c.G / q.poids; c.niveau = 'haut'; }
    }
    return c;
  });

  /* ───── Boire : ce qui est dans les repas, et ce qui est dit pour la journée ───── */
  /* eau.tout : l'athlète a donné le total du jour, boissons des repas comprises. Sinon, ce qu'il a bu à côté s'y ajoute. */
  const boire = (date, S, R0) => {
    const d = ((e.jours && e.jours[date]) || {}).eau || {}, L = R0.flatMap(r => r.items || []), ml = f => Math.round(somme(R0.filter(f).flatMap(r => r.items || []), M.aBoire)), repas = ml(r => r.type !== 'boisson'), seules = ml(r => r.type === 'boisson'), dit = d.ml > 0 ? d.ml : 0, tout = !!(d.tout && dit), c = M.eauJour(q, S);
    const depuis = tout && d.maj ? ml(r => r.type === 'boisson' && r.cree > d.maj) : 0, bu = tout ? Math.max(dit + depuis, repas) : dit + repas + seules; // une boisson notée après le total s'y ajoute
    return { ...c, bu, dit, tout, repas, seules, aliments: Math.round(somme(L, i => M.aBoire(i) ? 0 : +i.eau || 0)), reste: Math.max(0, c.cible - bu), etat: !bu ? 'vide' : bu > c.cible + 5000 || M.tropVite(R0.map(r => ({ t: r.t, ml: somme(r.items || [], M.aBoire) })).filter(x => x.ml > 0 && x.t >= 0), S, q) ? 'trop' : bu >= 0.9 * c.cible ? 'ok' : date === e.auj && e.now < 1290 ? 'encours' : bu >= 0.65 * c.cible ? 'juste' : 'manque' };
  };

  const buDe = l => Math.round(racine.Boissons.volume(l.flatMap(r => r.items || []))); // le volume bu, tel que l'athlète le compte

  /* ───── Une journée complète ───── */
  const jour = date => une('j' + date, () => {
    const passe = date < e.auj, auj = date === e.auj, futur = date > e.auj, t = passe ? 1e9 : futur ? -1 : e.now;
    const S0 = analyses(date), c = cible(date), R0 = repasDe(date), B = PE.bilans(S0, { matin: poidsDe(date), repas: R0, now: t }), S = B.length ? S0.map(s => { const b = B.find(x => x.id === s.id); return b ? { ...s, bilan: b, aRemplacer: b.boire + b.bu } : B.some(x => x.ids.includes(s.id)) ? { ...s, aRemplacer: 0 } : s; }) : S0, fini = complet(date), solides = R0.filter(r => r.type !== 'pendant' && r.type !== 'boisson'), boissons = R0.filter(r => r.type === 'boisson' && (r.items || []).length);
    const glu = d => somme(analyses(d), s => s.a.glu);

    /* créneaux et cibles par repas */
    const ids = ORDRE.filter(id => id !== 'collation' || R.collation === 'toujours' || solides.some(r => r.type === 'collation') || c.gkg >= 8 && t < H.collation + 60); // les gros jours : proposée tant qu'il est temps, jamais réclamée après
    const cales = M.calerCreneaux(ids.filter(id => !(id === 'collation' && R.collation === 'jamais') || solides.some(r => r.type === id)).map(id => ({ id, h: H[id] })), S.filter(s => s.min >= 25), lever);
    for (const r of solides) if (!cales.some(x => x.id === r.type)) cales.push({ id: r.type, h: r.t });
    cales.sort((a, b) => a.h - b.h);
    const plan = M.repartir(c, q, cales, S, { hier: glu(dec(date, -1)), demain: glu(dec(date, 1)) });
    const creneaux = plan.map(p => {
      const l = solides.filter(r => r.type === p.id), saute = l.some(r => r.saute) && !l.some(r => (r.items || []).length);
      const mange = M.total(l.flatMap(r => r.items || [])), note = l.some(r => (r.items || []).length);
      const h = note ? l[0].t : p.h;
      const etat = note ? 'note' : saute || fini ? 'saute' : t > p.h + MARGE[p.id] ? 'vide' : 'avenir';
      return { ...p, h, nom: NOMS[p.id], repas: l, mange, note, etat, vise: p.G };
    });
    /* aujourd'hui, l'écart déjà constaté se reporte sur les repas qui restent, sans dépasser 40 % de plus */
    if (auj) {
      const ecart = somme(creneaux, x => x.etat === 'note' || x.etat === 'saute' ? x.G - x.mange.G : 0) - somme(boissons, r => r.tot.G) + somme(S, s => s.fin <= t && s.luPendant ? s.pendant.g - s.luPendant.tot.G : 0);
      const reste = creneaux.filter(x => x.etat === 'avenir'), w = somme(reste, x => x.G);
      if (reste.length && Math.abs(ecart) >= 10) for (const x of reste) { x.vise = Math.round(borne(x.G + ecart * x.G / w, x.G * 0.75, Math.min(x.G * 1.4 + 15, 2.8 * q.poids)) / 5) * 5; x.report = x.vise - x.G; }
    }

    /* avant, pendant, après */
    const blocs = []; S.forEach((s, i) => { i && s.debut - S[i - 1].fin <= M.ENCHAINE ? blocs[blocs.length - 1].push(s) : blocs.push([s]); }); // séances enchaînées : un seul « avant », un seul « après »
    const manges = R0.filter(r => r.type !== 'pendant' && (r.items || []).length), seances = S.map((s, i) => {
      const prec = S[i - 1], suiv = S[i + 1], court = suiv ? suiv.debut - s.fin : undefined, nb = blocs.findIndex(b => b.includes(s)), bloc = blocs[nb], tete = bloc[0], queue = bloc[bloc.length - 1];
      const de = Math.max(s.debut - 360, prec ? prec.fin : -1e9), possible = s.debut - Math.max(lever, prec ? prec.fin : 0);
      const cA = M.avantBloc(s === tete ? bloc : [s], q, { minutesPossibles: Math.max(0, possible), course: bloc.some(x => x.course) });
      const avantL = manges.filter(r => r.t >= de && r.t <= s.debut - 5), gA = somme(avantL, r => r.tot.G * M.poidsAvant(r.t, s.debut));
      const videA = !avantL.length && !fini; // rien de noté n'est pas « rien mangé »
      const vA = M.verdict(gA, cA.g, { tol: 10 });
      const avant = s !== tete ? { cible: 0, gkg: 0, l: manges.filter(r => r.t > prec.debut && r.t <= s.debut), mange: 0, bu: 0, manque: 0, de: prec.fin, a: s.debut, court: false, etat: 'enchaine', avec: tete.nom } : { cible: cA.g, bloc: bloc.length, gkg: cA.gkg, l: avantL, mange: Math.round(somme(avantL, r => r.tot.G)), bu: buDe(avantL), manque: Math.max(0, Math.round(cA.g - gA)), de, a: s.debut - 5, court: cA.court,
        etat: s.ajeun ? 'jeun' : t < s.debut ? (vA.etat === 'ok' && avantL.length ? 'ok' : 'avenir') : videA ? 'vide' : vA.etat };

      const lu = s.luPendant, cp = s.pendant, vP = M.verdict(lu ? lu.tot.G : 0, cp.g, { tol: 8 });
      const pendant = { cible: cp.g, gh: cp.gh, ideal: cp.idealGh, limite: cp.limite, eau: cp.eau, mlh: cp.mlh, sodiumH: cp.sodiumH, selUtile: cp.selUtile, melange: melange(cp.gh, s.sport), regle: cp.regle, enchaine: !!cp.enchaine, mange: lu ? Math.round(lu.tot.G) : 0, bu: buDe(lu ? lu.repas : []), repas: lu ? lu.repas : [], l: lu ? lu.repas : [], fort: !!lu && lu.tot.G > 1.5 * (q.tolerance || 60) * Math.max(1, s.min / 60), manque: Math.max(0, Math.round(cp.g - (lu ? lu.tot.G : 0))),
        plan: s.course ? planTexte(planDe(s)) : M.planPendant(cp.g, s.min, cp.eau, { ...choix, sport: s.sport }), etat: lu && lu.rien ? 'aucun' : cp.g < 10 && !lu ? 'rien' : lu ? vP.etat : s.ajeun ? 'jeun' : t < s.fin ? 'avenir' : fini ? 'manque' : 'vide' };

      const cR = M.apresBloc(s === queue ? bloc : [s], q, { intra: somme(bloc, x => x.intra), minutesAvantSuivante: court, gluSuivante: blocs[nb + 1] ? somme(blocs[nb + 1], x => x.a.glu) : 0 });
      const apresL = manges.filter(r => r.t >= s.fin - 5 && r.t <= cR.a + 10 && (!suiv || r.t < suiv.debut)), gR = somme(apresL, r => r.tot.G), pR = somme(apresL, r => r.tot.P);
      const vG = M.verdict(gR, cR.g, { tol: 10 }), vPr = M.verdict(pR, cR.prot, { tol: Math.max(5, cR.prot - cR.protMin) }), pire = [vG.etat, vPr.etat].includes('manque') ? (vG.etat === 'manque' ? 'manque' : 'juste') : [vG.etat, vPr.etat].includes('juste') ? 'juste' : 'ok';
      const apres = s !== queue ? { cible: 0, prot: 0, l: [], bu: 0, mange: 0, mangeP: 0, manque: 0, manqueP: 0, de: s.fin, a: s.fin, urgent: false, trou: 0, etat: 'enchaine', avec: queue.nom } : { cible: cR.g, bloc: bloc.length, prot: cR.prot, l: apresL, bu: buDe(apresL), mange: Math.round(gR), mangeP: Math.round(pR), manque: Math.max(0, Math.round(cR.g - gR)), manqueP: pR >= cR.protMin ? 0 : Math.round(cR.prot - pR), de: cR.de, a: cR.a, urgent: cR.urgent, trou: cR.trou,
        etat: t < s.fin ? 'avenir' : t < cR.a ? (pire === 'ok' ? 'ok' : 'encours') : !apresL.some(r => r.type !== 'boisson' || r.tot.G >= 5) && !fini ? 'vide' : pire };
      return { ...s, avant, pendant, apres };
    });
    /* Un seul avant, pendant, après par suite de séances : ce qui a été mangé et bu, et s'il en manque. */
    const moments = blocs.map(b => {
      const l = b.map(s => seances.find(x => x.id === s.id)), fin = l[l.length - 1].fin, P = l.map(s => s.pendant), cible = somme(P, p => p.cible), mange = somme(P, p => p.mange), pris = P.flatMap(p => p.l), v = M.verdict(mange, cible, { tol: 8 }).etat;
      const etat = pris.length ? (v !== 'ok' && t < fin ? 'encours' : v) : l.every(s => s.luPendant && s.luPendant.rien) ? 'aucun' : cible < 10 ? 'rien' : l.every(s => s.ajeun) ? 'jeun' : t < fin ? 'avenir' : fini ? 'manque' : 'vide';
      return { ids: l.map(s => s.id), l, avant: l[0].avant, apres: l[l.length - 1].apres, pendant: { cible, mange, bu: somme(P, p => p.bu), l: pris, etat, manque: Math.max(0, cible - mange), eau: somme(P, p => p.eau), fort: P.some(p => p.fort), enchaine: P.some(p => p.enchaine) } };
    });

    const mange = M.total(R0.flatMap(r => r.items || [])), aNote = R0.some(r => (r.items || []).length);
    const net = somme(S, s => s.a.net);
    const events = manges.map(r => ({ t: r.t, k: r.tot.k })).concat(R0.filter(r => r.type === 'pendant').map(r => ({ t: r.t, k: r.tot.k })));
    return { date, passe, auj, futur, seances, ecartees: seancesDe(date).ecartees, doubles: seancesDe(date).doubles, cible: c, creneaux, moments, boissons, mange, eau: boire(date, S, R0), poids: poidsDe(date), note: aNote, complet: fini, net, course: course(date),
      dispo: fini && aNote ? M.disponibilite(mange.k, net, q) : null, deficit: fini && aNote ? M.deficitHoraire(q, events, S.map(s => ({ t: s.debut, min: s.min, a: s.a }))) : null };
  });

  /* ───── Réservoir de glycogène autour d'un jour ───── */
  const reservoir = date => une('g' + date, () => {
    const d0 = dec(date, -3), ev = [], ef = [], repas = [];
    for (let i = 0; i <= 4; i++) {
      const d = dec(d0, i), J = jour(d), b = i * 1440;
      const mettre = (t, x, o) => { const z = { t: b + t, G: x.G, P: x.P, L: x.L, F: x.F ?? 6, ...o }; ev.push(z); if (i === 3) repas.push({ ...z, t }); };
      for (const c of J.creneaux) {
        for (const r of c.repas) if ((r.items || []).length) mettre(r.t, r.tot, { nom: c.nom, etat: 'note', liquide: r.tot.L < 3 && r.tot.F < 2 && r.tot.eau > 150 });
        if (!c.note && c.etat !== 'saute') mettre(c.h, { G: c.vise, P: c.P, L: c.L }, { nom: c.nom, etat: c.etat === 'vide' ? 'suppose' : 'prevu' });
      }
      for (const r of J.boissons) if (r.tot.G >= 1) mettre(r.t, r.tot, { nom: NOMS.boisson, etat: 'note', liquide: true });
      for (const s of J.seances) {
        ef.push({ t: b + s.debut, min: s.min, a: s.a, id: s.id });
        const g = s.luPendant ? s.luPendant.tot.G : s.intra; if (!(g > 0)) continue;
        for (let k = 0; k < 5; k++) ev.push({ t: b + s.debut + s.min * (k + 0.6) / 5.6, G: g / 5, pendant: true });
        if (i === 3) repas.push({ t: s.debut + s.min / 2, G: g, nom: 'Pendant', etat: s.luPendant ? 'note' : J.passe || s.fin < e.now && J.auj ? 'suppose' : 'prevu', pendant: true });
      }
    }
    const sim = M.simuler(q, ev, ef, 0, 5 * 1440), deb = 3 * 1440, lire = t => sim.courbe[borne(Math.round((deb + t) / M.K.PAS), 0, sim.courbe.length - 1)];
    const seances = jour(date).seances.map(s => ({ id: s.id, depart: lire(s.debut), arrivee: lire(s.fin) }));
    return { courbe: sim.courbe.filter(p => p.t >= deb && p.t <= deb + 1440).map(p => ({ t: p.t - deb, j: p.j, f: p.f, h: p.h })), cap: sim.cap, seances, repas: repas.sort((a, b) => a.t - b.t), lire, bas: 300 / sim.cap.conc, lendemain: lire(1440 + 420) };
  });

  /* ───── La phrase du jour : la seule chose à faire maintenant ───── */
  const nomCourt = s => { const p = { course: 'ta course', velo: 'ton vélo', natation: 'ta natation', muscu: 'ta muscu', elliptique: 'ton elliptique' }[s.sport] || 'ta séance'; return s.course ? 'ta course' : p; };
  const moment = min => min > 150 ? 'loin' : min > 30 ? 'proche' : 'dernier';
  const parEx = i => i ? 'Par exemple ' + i.texte + '.' : '';
  const phrase = date => une('p' + date, () => {
    const J = jour(date), c = J.cible, sansNote = !J.note;
    if (J.futur) {
      const lib = J.course ? 'Jour de course : ' : c.charge ? 'Fais le plein : ' : c.niveau === 'haut' ? 'Grosse journée : ' : c.niveau === 'bas' ? 'Journée légère : ' : '';
      return { titre: (lib ? lib + 'vise ' : 'Vise ') + c.G + ' g de glucides', texte: J.seances.map(s => s.nom).join(', '), type: 'plan' };
    }
    if (J.passe) {
      if (sansNote) return { titre: 'Rien de noté ce jour-là', texte: 'La cible était de ' + c.G + ' g de glucides.', type: 'vide', action: 'noter' };
      const r = J.mange.G / c.G, m = Math.round(c.G - J.mange.G);
      if (!J.complet) return { titre: Math.round(J.mange.G) + ' g de glucides notés sur ' + c.G, texte: 'As-tu tout noté ?', type: 'partiel', action: 'complet' };
      return r >= 0.9 ? { titre: 'Journée bien couverte', texte: '', type: 'ok' } : { titre: 'Il a manqué ' + m + ' g de glucides', texte: r >= 0.75 ? 'Rattrape au petit-déjeuner suivant.' : 'Le lendemain, mange plus dès le matin.', type: 'manque' };
    }
    const t = e.now, encours = J.seances.find(s => s.debut <= t && s.fin > t && s.statut !== 'faite');
    if (encours) return { titre: encours.pendant.cible >= 10 ? 'En ce moment : ' + encours.pendant.cible + ' g de glucides en tout' : 'En ce moment, l\'eau suffit', texte: encours.pendant.plan ? maj(encours.pendant.plan.texte) + ', ' + encours.pendant.plan.rythme + '.' : '', type: 'pendant', seance: encours.id };
    const suiv = J.seances.find(s => s.debut > t), rec = J.seances.slice().reverse().find(s => s.fin <= t && s.apres.etat === 'encours');
    if (rec && (rec.apres.manque >= 15 || rec.apres.manqueP >= 8) && !(suiv && suiv.debut - t < 75)) {
      const i = M.idee(Math.max(rec.apres.manque, 8), 'apres', rec.apres.manqueP);
      return { titre: 'Recharge : ' + (rec.apres.manque >= 15 ? rec.apres.manque + ' g de glucides' : rec.apres.manqueP + ' g de protéines') + ' avant ' + rond(rec.apres.a), texte: parEx(i), type: 'apres', action: 'noter', seance: rec.id };
    }
    if (suiv && suiv.debut - t <= 330 && suiv.avant.cible > 0) {
      const m = suiv.avant.manque, reste = suiv.debut - t, i = M.idee(m, moment(reste));
      if (m >= 12) return { titre: (suiv.avant.mange > 0 ? 'Mange encore ' : 'Mange ') + m + ' g de glucides avant ' + nomCourt(suiv) + ' de ' + heure(suiv.debut), texte: parEx(i), type: 'avant', action: 'noter', seance: suiv.id };
      return { titre: 'C\'est bon pour ' + nomCourt(suiv) + ' de ' + heure(suiv.debut), texte: suiv.pendant.plan ? 'Emporte ' + suiv.pendant.plan.texte + '.' : '', type: 'ok', seance: suiv.id };
    }
    const pris = J.mange.G + somme(J.creneaux, x => x.etat === 'vide' ? x.G : 0) + somme(J.seances, s => s.fin <= t && !s.luPendant ? s.pendant.cible : 0);
    const reste = Math.round((c.G - pris) / 5) * 5, vides = J.creneaux.filter(x => x.etat === 'vide').length, oubli = vides > 1 ? vides + ' repas ne sont pas notés : je les suppose pris.' : 'Un repas n\'est pas noté : je le suppose pris.';
    if (reste <= 25) return { titre: vides && sansNote ? 'Vise ' + c.G + ' g de glucides aujourd\'hui' : 'Tes glucides du jour y sont', texte: vides ? oubli : J.mange.P < c.P * 0.9 ? 'Il manque encore ' + Math.round(c.P - J.mange.P) + ' g de protéines.' : 'Encore faim ? Mange : c\'est un minimum.', type: vides ? 'partiel' : 'ok', action: vides ? 'noter' : null };
    if (!J.creneaux.some(x => x.etat === 'avenir')) { // plus de repas à venir : inutile de proposer un plat
      const k = t < 1380 && !J.complet ? M.idee(Math.min(reste, 60), 'coucher') : null, D = jour(dec(date, 1)), m = D.creneaux.find(x => x.G >= 20);
      return { titre: 'Il a manqué ' + reste + ' g de glucides aujourd\'hui', texte: k ? 'Si tu as encore faim : ' + k.texte + '.' : m ? 'Demain, vise ' + m.G + ' g au premier repas.' : '', type: 'reste', action: J.complet ? null : 'noter' };
    }
    const i = t >= 1020 ? M.idee(Math.min(reste, 220), 'jour') : null, repos = !J.seances.length && !J.ecartees.length;
    return { titre: 'Encore ' + reste + ' g de glucides ' + (t >= 1020 ? 'ce soir' : 'aujourd\'hui'), texte: vides ? oubli : i ? parEx(i) : suiv ? maj(nomCourt(suiv)) + ' vers ' + heure(suiv.debut) + '.' : repos ? 'Aucune séance prévue. La cible monte dès qu\'il y en a une.' : '', type: 'reste', action: 'noter' };
  });

  /* Bilan glissant : seulement les journées marquées complètes. */
  const bilan = (n = 7) => une('b' + n, () => {
    const l = []; for (let i = 1; i <= n; i++) { const J = jour(dec(e.auj, -i)); if (J.complet && J.note) l.push(J); }
    if (jour(e.auj).complet && jour(e.auj).note) l.unshift(jour(e.auj));
    return { jours: l.length, dispo: l.length ? somme(l, J => J.dispo) / l.length : null, couv: l.length ? somme(l, J => J.mange.G) / somme(l, J => J.cible.G) : null, prot: l.length ? somme(l, J => J.mange.P) / l.length / q.poids : null, sous: l.length ? somme(l, J => J.deficit.heuresSous) / l.length : null };
  });

  return { suivi, mesures, poidsPese: !!frais, melange, q, auto, seuilNage, hab, H, lever, prevues, seancesDe, repasDe, jour, reservoir, phrase, bilan, cible, analyses, choix };
}

racine.Calcul = { creer, ORDRE, NOMS, HORAIRES, slug, enMin, heure, rond, hhmm };
})(typeof globalThis !== 'undefined' ? globalThis : window);
