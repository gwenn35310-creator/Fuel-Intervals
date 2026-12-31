/* muscu-app.js : relie la partie Muscu à la page (rendu des vues, actions, correction d'une séance).
   creer(o) reçoit l'état et les outils d'app.js, et rend de quoi brancher ses vues et ses boutons. */
(function (racine) {
'use strict';
const S = racine.Strava, M = racine.Muscu, W = racine.MuscuVues, X = racine.Exos, E = X.EXOS, V = racine.Vues, C = racine.Coros, T = racine.Donnees.SRC, { esc } = racine.Graphes;
const neuf = () => ({ focus: null, exo: null, vue: 'charge', mois: 6, filtre: '', ouvertes: [], n: 15, semaine: null, corr: null, detail: false });
const BANAL = /^(?:muscu(?:lation)?|renfo(?:rcement)?(?: musculaire)?|weight ?training|strength(?: training)?|seance de muscu(?:lation)?|gym(?:nastique)?|force|training|entrainement|autre|cardio en salle)?$/;
const croix = W.croix;

function creer(o) {
  const { $, etat, ui, acces, demander, ecrire, bulle, copier, nutrition } = o, Z = etat.strava, m = () => ui().m;
  let KM = null, cle = '', dessin = '', dictee = null, dit = '', fini = false, miens = '', LIENS = { C: {}, attente: [] };
  /* Consignes du plan sur les dix jours qui viennent, et zone à ménager : réglage de l'athlète, sinon ce que dit le plan. */
  const plan = () => { const K = nutrition(), l = K ? K.prevues.filter(p => p.sport === 'muscu' && p.date >= etat.auj).sort((a, b) => a.date < b.date ? -1 : 1) : []; const fait = Z.muscu.some(a => a.date === etat.auj); return { prochain: l.find(p => p.date > etat.auj || !fait) || null, consignes: M.consignes(l.map(p => p.description)) }; };
  /* Celle qu'il a choisie, et celle dont son plan parle : le genou n'est pas oublié parce que le coude fait mal. */
  const zone = c => { const r = etat.reglages.zone; return r === 'aucune' ? [] : [...new Set([r, c.zone])].filter(Boolean); };
  /* Une séance notée avant que la montre n'envoie la sienne porte sa date (« j-2026-01-31 ») : elle la rejoint dès qu'elle arrive. */
  function relier() {
    const C1 = {}, attente = [], pris = new Set(etat.corrections.map(x => x.id)); for (const x of etat.corrections) if (!/^j-/.test(x.id)) C1[x.id] = { ...x, doc: x.id };
    for (const x of etat.corrections) if (/^j-/.test(x.id)) { const a = Z.muscu.filter(y => y.date === x.date && !pris.has(y.id)).sort((p, q) => p.debut - q.debut)[0]; if (a) { pris.add(a.id); C1[a.id] = { ...x, doc: x.id }; } else { attente.push(x); C1[x.id] = { ...x, doc: x.id }; } }
    return { C: C1, attente };
  }
  function moteur() {
    const p = JSON.stringify(etat.reglages.exos || []); if (p !== miens) { miens = p; X.perso(etat.reglages.exos); }
    const c = plan().consignes, z = zone(c), k = [Z.version, Z.lus.muscu, etat.auj, z, p, etat.corrections.map(x => x.id + x.maj).join()].join('|');
    if (!KM || k !== cle) { cle = k; LIENS = relier(); KM = M.creer(S.seances(Z.muscu.concat(LIENS.attente.map(x => ({ id: x.id, type: 'WeightTraining', sport: 'muscu', nom: x.nom || 'Muscu', texte: '', date: x.date, debut: x.debut ?? 1080, min: x.min || 60, kcal: 0, effort: null }))), Z.series, LIENS.C), { auj: etat.auj, zone: z }); for (const s of KM.seances) { const d = LIENS.C[s.id]; if (d && d.nom) s.nom = d.nom; if (/^j-/.test(s.id)) s.attente = true; } } return KM;
  }
  /* Ce que le plan prévoit, exercice par exercice, quand il le dit. */
  const prete = pl => { const l = pl && pl.description ? S.deTexte(pl.description, true) : []; return l.filter(x => M.valable(x)).length >= 2 ? l : null; };
  const bouton = (t, a, c) => '<button class="btn ' + (c || 'jaune') + '" type="button" data-a="' + a + '">' + t + '</button>';
  /* La proposition du moment, à la taille de la séance prévue, sans les exercices que l'athlète en a retirés : gardé jusqu'à la suivante. */
  const idee = () => { const pl = plan().prochain, K = moteur(), f = m().focus || (pl && K.focusDe(pl.nom)) || K.focusConseille(), pour = (pl ? pl.date : etat.auj) + ' ' + f, r = etat.reglages.otes, otes = r && r.pour === pour && Array.isArray(r.l) ? r.l : []; return { pour, otes, P: K.prochaine(f, pl ? pl.min : 0, otes) }; };
  /* Rien à montrer sans cela. */
  function mur() {
    if (etat.corrections.some(x => /^j-/.test(x.id))) return null; // une première séance notée, avant toute montre
    if (T.murMuscu) return T.murMuscu(etat, bouton);
    const r = acces.refus(), E1 = Z.erreurs.muscu;
    if (Z.etat === 'absent') return { titre: 'Strava n\'est pas accessible ici', texte: 'Ouvre la page dans Claude, connecté à ton compte, pour voir tes séances de muscu.', actions: '' };
    if (Z.muscu.length) return null;
    if (r) { const ok = /approval|consent/.test(r.code); return { titre: ok ? 'Autorise Strava pour voir ta muscu' : 'Strava n\'est pas relié', texte: ok ? 'La page lit tes séances et leurs séries. Elle n\'écrit rien dans Strava.' : r.texte, actions: bouton(ok ? 'Autoriser Strava' : 'Réessayer', 'm-relire') }; }
    if (E1) return { titre: E1.code === 'lecture' ? 'Je ne reconnais plus tes séances' : 'Strava ne répond pas', texte: E1.code === 'lecture' ? 'Strava a répondu dans un format nouveau. Demande à Claude de corriger la page.' : 'Réessaie dans un moment.', actions: bouton('Réessayer', 'm-relire') };
    if (Z.lus.muscu) return { titre: 'Aucune séance de muscu dans Strava', texte: 'Ajoute tes séances dans Strava avec leurs séries : exercice, répétitions, charge. Elles arrivent ici toutes seules.', actions: bouton('Relire Strava', 'm-relire') };
    return { titre: 'Je lis tes séances de muscu', texte: 'Si Claude te demande l\'accès à Strava, accepte-le.', actions: bouton('Réessayer', 'm-relire', 'creux') };
  }
  const avis = () => { const r = acces.refus(), x = Z.erreurs.series || Z.erreurs.muscu; return Z.encours ? '<p class="doux">Lecture des séries en cours…</p>' : x ? '<div class="question"><p>' + (r ? esc(r.texte) : 'Des séries n\'ont pas pu être lues : les chiffres peuvent manquer.') + '</p>' + bouton('Réessayer', 'm-relire', 'creux') + '</div>' : ''; }, avisTout = () => avis() + (T.avisMuscu ? T.avisMuscu() : '');

  const vues = {
    muscu() {
      const w = mur(), K = w ? null : moteur(), vide = w || !K.avec.length; $('m-corps').hidden = $('m-fin').hidden = !!vide; $('m-reperes').hidden = !!vide; const noteBtn = bouton('Noter ma séance', 'm-noter');
      if (vide) { const x = w || { titre: Z.encours ? 'Je lis tes séries' : 'Tes séances n\'ont pas de séries', texte: Z.encours ? '' : 'Je vois ' + K.seances.length + ' séances dans ' + T.muscu + ', sans exercice ni charge. ' + (T.mobile ? 'Dis tes séries dans l\'onglet Séances.' : 'Ajoute les séries dans Strava, ou à la main dans l\'onglet Séances.'), actions: '' }; $('m-titre').textContent = x.titre; $('m-texte').textContent = x.texte; $('m-actions').innerHTML = noteBtn + x.actions.replace(/btn jaune/g, 'btn creux'); return; }
      const P = W.phrase(K), pl = plan(), large = innerWidth >= 860;
      $('m-titre').textContent = P.titre; $('m-texte').textContent = P.texte; $('m-actions').innerHTML = noteBtn + bouton('Voir la prochaine', 'm-aller', 'creux'); $('m-plus').open = !!m().detail;
      $('m-reperes').innerHTML = '<h2 class="petit">Sur 4 semaines</h2>' + W.reperes(K); $('m-avis').innerHTML = avisTout(); $('m-pistes').innerHTML = W.pistes(K); $('m-laisse').innerHTML = W.delaisses(K); $('m-mvts').innerHTML = W.mouvements(K); $('m-mvts').parentElement.hidden = !K.principaux().length;
      $('m-semaines').innerHTML = W.colonnes(K, 12); $('m-semaine-d').innerHTML = m().semaine ? W.detailSemaine(K, m().semaine) : ''; for (const b of $('m-semaines').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === m().semaine);
      $('m-carte').innerHTML = W.carte(K, large ? 12 : 6); $('m-prochaine').innerHTML = W.prochaine(K, { plan: pl.prochain, consignes: pl.consignes, P: idee().P, zones: K.menager, zoneAuto: !etat.reglages.zone, pret: prete(pl.prochain) });
    },
    'muscu-seances'() {
      const w = mur(); if (w) { $('ms-titre').textContent = w.titre; $('ms-texte').textContent = w.texte; $('ms-liste').innerHTML = w.actions; return; }
      const K = moteur(); $('ms-titre').textContent = 'Tes séances de muscu'; $('ms-texte').textContent = K.avec.length + ' séances avec leurs exercices sur les ' + K.seances.length + ' dernières. Touche une séance pour l\'ouvrir, et corrige ce qui est faux.';
      $('ms-liste').innerHTML = avisTout() + W.listeSeances(K, new Set(m().ouvertes), m().n);
    },
    exercices() {
      const w = mur(), K = w ? null : moteur(), l = K ? K.exos() : []; $('me-corps').hidden = !l.length; $('me-entete').hidden = !l.length;
      if (!l.length) { $('me-titre').textContent = w ? w.titre : 'Aucun exercice pour l\'instant'; $('me-vide').innerHTML = w ? '<p style="font-size:18px;margin:10px 0 16px;max-width:60ch">' + esc(w.texte) + '</p>' + w.actions : ''; return; }
      $('me-vide').innerHTML = ''; const x = K.exo(m().exo) || K.principaux()[0] || l[0]; if (m().exo !== x.cle) m().exo = x.cle;
      $('me-titre').textContent = x.nom; $('me-entete').innerHTML = W.entete(x); $('me-choix').innerHTML = W.choixExo(K, x.cle, m().filtre); if ($('me-cherche').value !== m().filtre) $('me-cherche').value = m().filtre;
      const dispo = Object.keys(W.VUES).filter(v => v === 'charge' ? x.l.some(p => p.kg) : v === 'rm' ? x.l.filter(p => p.rm).length > 1 : v === 'vol' ? x.l.some(p => p.vol) : true), vue = dispo.includes(m().vue) ? m().vue : dispo[0];
      $('me-vues').innerHTML = dispo.map(v => '<button class="puce" type="button" data-a="m-vue" data-v="' + v + '" aria-pressed="' + (v === vue) + '">' + (v === 'reps' && x.mesure === 'duree' ? 'Durée' : W.VUES[v]) + '</button>').join(''); $('me-periode').innerHTML = [[3, '3 mois'], [6, '6 mois'], [60, 'Tout']].map(([n, t]) => '<button class="puce" type="button" data-a="m-mois" data-v="' + n + '" aria-pressed="' + (m().mois === n) + '">' + t + '</button>').join('');
      const T = W.tracer(x, vue, C.decaler(etat.auj, -Math.round(m().mois * 30.5))), k = [cle, x.cle, vue, m().mois, $('me-courbe').clientWidth].join(); if (k !== dessin) { dessin = k; W.courbe($('me-courbe'), T, x.der.duo); }
      $('me-aide').textContent = { charge: 'Charge la plus lourde de chaque séance, séparée selon le nombre de répétitions. Les séries explosives ou légères restent à part.', rm: 'Ce que tu soulèverais une seule fois. Le bas de la bande suppose que tu es allé au bout, le haut compte ' + V.nb(K.reserve, 1) + ' répétitions en réserve' + (K.reserveNotee >= 3 ? ', ta médiane notée.' : '.') + ' Point creux : séance légère, elle ne dit rien de ton maximum.', reps: x.mesure === 'duree' ? 'Durée de la plus longue série.' : 'Total des répétitions de travail par séance.', vol: 'Kilos × répétitions, additionnés sur la séance.' }[vue];
      const r = W.records(x); $('me-records').parentElement.hidden = !r; $('me-records').innerHTML = r; $('me-histo').innerHTML = W.historique(x);
    }
  };

  /* ───────── Noter ou corriger une séance ───────── */
  const lignes = sets => M.grouper(sets), deux = x => !!(E[x.cle] && E[x.cle].h), long = x => !!E[x.cle] && ['mob', 'cardio'].includes(E[x.cle].genre), iso = x => !!E[x.cle] && E[x.cle].genre === 'iso';
  const champ = (i, j, k, v, lib, u) => '<label><input inputmode="decimal" id="dm-' + i + '-' + j + '-' + k + '" data-c="' + i + '.' + j + '.' + k + '" value="' + (v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ',')) + '" aria-label="' + lib + '" autocomplete="off"><span>' + u + '</span></label>';
  const puce = (a, d, t) => '<button class="puce" type="button" data-a="' + a + '" ' + d + '>' + t + '</button>';
  /* Le dernier passage sur cet exercice, hors de la séance ouverte. */
  const avant = x => { const h = moteur().exo(x.cle), l = h ? h.l.filter(p => p.id !== m().corr.id) : []; return l.filter(p => !x.partie || p.partie === x.partie).pop() || l.pop() || null; }; // le lourd et l'explosif ne se mélangent pas
  const exoNeuf = cle => { const e = E[cle], p = avant({ cle }); return { cle, partie: p ? p.partie || M.partieDe(e) : M.partieDe(e), rir: null, explosif: !!(p && p.explo && e.genre === 'force'), leger: false, lignes: p ? lignes(p.sets) : [{ n: long({ cle }) ? 1 : 3, r: long({ cle }) || e.genre === 'iso' ? null : e.genre === 'force' ? (e.pdc ? 10 : 8) : 5, kg: null, s: long({ cle }) ? 300 : e.genre === 'iso' ? 30 : null }] }; };
  const versListe = l => l.filter(x => E[x.cle]).map(x => ({ cle: x.cle, partie: x.partie || 'force', rir: x.rir ?? null, explosif: !!x.explosif, leger: !!x.leger, lignes: lignes(x.sets) }));
  const propose = () => { const P = idee().P, part = { Explosif: 'explo', Force: 'force', Accessoires: 'acc', 'Prévention': 'prev' }; return P.l.map(x => ({ cle: x.cle, partie: part[x.partie] || 'force', rir: null, explosif: false, leger: false, lignes: [{ n: x.series, r: x.reps ? x.reps[0] : null, kg: x.kg || null, s: x.s || null }] })); };
  const nomDe = c => c.nomDit != null ? c.nomDit : M.nommer(moteur().seances.filter(s => s.id !== c.id).reverse().map(s => s.nom), M.foyer(c.exos.map(x => ({ cle: x.cle, partie: x.partie, sets: x.lignes.flatMap(l => Array.from({ length: l.n || 1 }, () => ({ r: l.r, kg: l.kg, s: l.s }))) }))));
  function rCorrection() {
    const c = m().corr; if (!c) return; const K = moteur(), cherche = $('d-muscu').classList, vide = !c.exos.length, dits = new Set(c.exos.map(x => x.cle)); cherche.toggle('cherche', !!c.q || c.rempl != null);
    $('dm-titre').textContent = c.neuf || c.date === etat.auj ? 'Ta séance' : 'Ta séance, ' + V.jourCourt(c.date); $('dm-nom').value = nomDe(c); $('dm-nom').parentElement.hidden = vide;
    $('dm-corps').innerHTML = c.exos.map((x, i) => { const e = E[x.cle], p = avant(x), M0 = long(x), I0 = iso(x); return '<fieldset class="cexo"><div class="rang2"><button type="button" class="nomx" data-a="m-c-changer" data-v="' + i + '" aria-label="' + esc(e.nom) + ', changer d\'exercice">' + esc(e.nom) + '</button><button type="button" class="ote" data-a="m-c-oter" data-v="' + i + '" aria-label="Retirer ' + esc(e.nom) + '">' + croix + '</button></div>' +
      (p ? '<p class="info">' + W.court(p.date) + ' : ' + W.series(p.sets, p.duo) + '</p>' : '') + (e.perso && !e.p.length ? '<p class="info">Il travaille quoi ?</p><div class="puces">' + ['quad', 'ischio', 'fessier', 'mollet', 'pec', 'dorsal', 'epaule', 'biceps', 'triceps', 'abdo'].map(k => puce('m-c-muscle', 'data-v="' + i + '" data-m="' + k + '"', X.MUSCLES[k])).join('') + '</div>' : '') +
      x.lignes.map((l, j) => '<div class="cl">' + (M0 ? champ(i, j, 'min', l.s ? l.s / 60 : null, 'Minutes', 'min') + '<span></span><span></span>' : champ(i, j, 'n', l.n, 'Séries', '×') + (I0 ? champ(i, j, 's', l.s, 'Secondes', 's') : champ(i, j, 'r', l.r, 'Répétitions', 'rép.')) + champ(i, j, 'kg', l.kg && deux(x) ? l.kg / 2 : l.kg, deux(x) ? 'Kilos par haltère' : 'Kilos', deux(x) ? 'kg × 2' : 'kg')) + (x.lignes.length > 1 ? '<button type="button" class="ote" data-a="m-c-moins" data-v="' + i + '.' + j + '" aria-label="Retirer cette ligne">' + croix + '</button>' : '<span></span>') + '</div>').join('') +
      '<div class="cfin">' + (M0 ? '<span></span>' : '<button type="button" class="btn fin" data-a="m-c-ligne" data-v="' + i + '">Autre charge</button>') + '<select data-c="' + i + '.partie" aria-label="Partie de la séance">' + Object.entries(W.PARTIES).map(([k, n]) => '<option value="' + k + '"' + (k === x.partie ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></div></fieldset>'; }).join('');
    /* D'où partir, quand la liste est vide ; sinon ses habituels, d'une touche. */
    const pl = plan().prochain, pr = pl && pl.date === c.date ? prete(pl) : null, vise = pl && pl.date === c.date ? K.focusDe(pl.nom) : null, der = [...new Map(K.avec.filter(s => s.id !== c.id && K.resume(s).n).map(s => [K.resume(s).focus, s])).entries()].sort((p, q) => (q[0] === vise) - (p[0] === vise) || (p[1].date < q[1].date ? 1 : -1)).map(x => x[1]); // la dernière de chaque sorte, celle du plan d'abord
    $('dm-depart').innerHTML = vide ? '<p class="petit-titre">Partir de</p><div class="puces">' + (pr ? puce('m-c-partir', 'data-v="plan"', 'La séance prévue') : '') + der.map(s => puce('m-c-partir', 'data-v="' + esc(s.id) + '"', W.FOCUS[K.resume(s).focus] + ', ' + W.court(s.date))).join('') + (K.avec.length ? puce('m-c-partir', 'data-v="fuel"', 'Une proposition') : '') + '</div>' : '';
    const l = K.exos().filter(x => !dits.has(x.cle)).slice(0, 10); $('dm-usuels').innerHTML = l.length ? '<div class="puces defile">' + l.map(x => puce('m-c-choisir', 'data-v="' + x.cle + '"', '+ ' + x.nom)).join('') + '</div>' : '';
    $('dm-cherche-l').textContent = c.rempl != null && c.exos[c.rempl] ? 'À la place de « ' + E[c.exos[c.rempl].cle].nom + ' »' : 'Ajouter un exercice'; $('dm-auto').hidden = !LIENS.C[c.id]; $('dm-ok').hidden = vide; $('dm-envoi-l').hidden = vide || !T.ecrireMuscu; $('dm-envoi').checked = c.envoi !== false; $('dm-envoi-t').textContent = T.ecrireMuscu ? T.ecrireMuscu.ou() : ''; rTrouves();
  }
  /* Chaque lettre tapée : les exercices de la liste, les siens d'abord. */
  function rTrouves() {
    const c = m().corr, q = (c && c.q || '').trim(), el = $('dm-trouves'); el.hidden = q.length < 2; if (q.length < 2) return; const K = moteur(), usage = Object.fromEntries(K.exos().map(x => [x.cle, x.n6 + 1])), l = X.chercher(q, { usage, n: 12 }), pareil = l.some(e => X.simple(e.nom) === X.simple(q));
    el.innerHTML = l.map(e => { const p = avant(e); return '<li><button type="button" data-a="m-c-choisir" data-v="' + e.cle + '"><span>' + esc(e.nom) + '</span><small>' + (p ? W.series(M.travail({ sets: p.sets }).slice(-1), p.duo) : e.p.slice(0, 2).map(k => X.MUSCLES[k]).join(', ') || { mob: 'Mobilité', cardio: 'Cardio' }[e.genre] || '') + '</small></button></li>'; }).join('') + (pareil ? '' : '<li><button type="button" data-a="m-c-creer"><span><b>' + (l.length ? 'Rien ne va ? ' : '') + 'Créer « ' + esc(q) + ' »</b></span><small></small></button></li>');
  }
  function corriger(id) {
    const K = moteur(), s = K.seances.find(x => x.id === id); if (!s) return; const tout = s.exos.filter(x => x.cle && E[x.cle]).concat((s.oublis || [])), l = tout.filter(x => x.partie === 'prep').concat(tout.filter(x => x.partie !== 'prep')), d = LIENS.C[id], a = Z.muscu.find(x => x.id === id), dejaDit = a && String(a.texte || '').trim() && !(d && d.envoi);
    m().corr = { id, doc: d ? d.doc : id, date: s.date, exos: versListe(l), nomDit: BANAL.test(X.plat(s.nom)) ? null : s.nom, envoi: d && d.envoi != null ? d.envoi : !dejaDit, attente: !!s.attente }; ouvrirCorrection();
  }
  /* Celle du jour, sinon une nouvelle, qui attendra la montre. */
  function noter(depuis) {
    const w = Z.muscu.length || etat.corrections.length, K = moteur(), l = w ? K.seances.filter(s => s.date === etat.auj) : [], s = l.filter(x => !K.resume(x).n).pop() || l[l.length - 1]; if (s) corriger(s.id); else { m().corr = { id: 'j-' + etat.auj, doc: 'j-' + etat.auj, date: etat.auj, exos: [], nomDit: null, envoi: true, neuf: true, attente: true }; ouvrirCorrection(); }
    if (depuis && !m().corr.exos.length) partirDe(depuis);
  }
  function partirDe(v) { const c = m().corr, K = moteur(), pl = plan().prochain; c.exos = v === 'plan' ? versListe(prete(pl) || []) : v === 'fuel' ? propose() : versListe((K.seances.find(s => s.id === v) || { exos: [] }).exos.filter(x => x.cle && x.sets.length)); if (v === 'plan' && pl && !BANAL.test(X.plat(pl.nom)) && /#\s*\d|\d\s*#/.test(pl.nom)) c.nomDit = pl.nom; rCorrection(); $('d-muscu').querySelector('.d-corps').scrollTop = 0; }
  const info = t => { $('dm-info').textContent = t; };
  function ouvrirCorrection() { const c = m().corr; c.q = ''; c.rempl = null; $('dm-cherche').value = ''; $('dm-texte').value = dit = ''; $('dm-micro').hidden = !dictee; $('dm-dire').open = false; info(''); rCorrection(); if (!$('d-muscu').open) $('d-muscu').showModal(); $('d-muscu').querySelector('.d-corps').scrollTop = 0; }
  function choisir(cle) {
    const c = m().corr; if (!E[cle]) return; let i = c.rempl; if (i != null && c.exos[i]) { const v = c.exos[i], n = exoNeuf(cle); c.exos[i] = avant({ cle }) || iso(v) !== iso(n) || long(v) !== long(n) ? { ...n, partie: v.partie } : { ...v, cle }; } else { c.exos.push(exoNeuf(cle)); i = c.exos.length - 1; }
    c.q = ''; c.rempl = null; $('dm-cherche').value = ''; $('dm-cherche').blur(); rCorrection(); const f = $('dm-corps').children[i]; if (f) f.scrollIntoView({ block: 'center' });
  }
  /* Une séance dite : ses exercices s'ajoutent à la liste, que l'athlète relit avant d'enregistrer. */
  function lireDite() {
    const c = m().corr, t = $('dm-texte').value.trim(); if (!c) return; if (!t) { info('Dis ou écris d\'abord tes exercices.'); $('dm-texte').focus(); return; }
    const l = racine.MuscuDite.lire(t).filter(x => E[x.cle] && x.sets.length); if (!l.length) { const R0 = racine.Donnees.SRC.retour; if (R0) R0('phrase', { dit: t, mots: 'aucun exercice trouvé (muscu)' }); info('Je ne trouve pas d\'exercice avec ses séries. Dis par exemple « squat 4 fois 5 à 100 kilos ».'); return; }
    c.exos = c.exos.concat(versListe(l)); $('dm-texte').value = dit = ''; rCorrection(); info('Compris : ' + l.map(x => E[x.cle].nom.toLowerCase()).join(', ') + '. Vérifie, puis enregistre.'); $('dm-dire').open = false; $('dm-corps').scrollIntoView({ block: 'nearest' });
  }
  const nombre = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : null; };
  function saisir(chemin, v) { // « exercice.ligne.champ » ou « exercice.champ »
    const c = m().corr, [i, j, k] = chemin.split('.'), x = c && c.exos[+i]; if (!x) return;
    if (k === undefined) { x[j] = v; return; }
    let n = nombre(v); if (k === 'n') n = Math.max(1, Math.min(20, Math.round(n || 1))); if (k === 'r') n = n && Math.min(100, Math.round(n)); if (k === 's') n = n && Math.min(3600, Math.round(n)); if (k === 'min') { x.lignes[+j].s = n && Math.min(10800, Math.round(n * 60)); return; } if (k === 'kg') n = n && Math.min(500, n) * (deux(x) ? 2 : 1); x.lignes[+j][k] = n;
  }
  async function enregistrer() {
    const c = m().corr, av = etat.corrections.find(x => x.id === c.doc), exos = c.exos.map(x => ({ cle: x.cle, partie: x.partie, rir: x.rir ?? null, explosif: !!x.explosif && x.partie === 'explo', leger: !!x.leger, duo: deux(x), sets: x.lignes.flatMap(l => l.r || l.s ? Array.from({ length: l.n || 1 }, () => ({ r: l.r || null, kg: l.kg || null, s: l.s || null })) : []) })).filter(x => x.sets.length || long(x));
    if (!exos.length) { info('Ajoute au moins une série.'); bulle('Ajoute au moins une série.'); return; } const nom = nomDe(c), attente = c.attente, id = c.id; $('d-muscu').close(); m().corr = null; if (!m().ouvertes.includes(id)) m().ouvertes.push(id);
    if (await ecrire('muscu', c.doc, { ...(av ? sansId(av) : {}), date: c.date, nom, exos, envoi: c.envoi !== false, maj: new Date().toISOString() })) bulle(attente ? 'Séance notée. Elle rejoindra celle de ta montre.' : 'Séance notée', () => ecrire('muscu', c.doc, av ? sansId(av) : null));
  }
  const sansId = d => { const x = { ...d }; delete x.id; return x; }, rendre = o.rendre;

  const actions = {
    'm-relire': async () => { if (T.relire) return T.relire(); if (Z.etat === 'absent') return bulle('Strava n\'est pas accessible dans cette vue'); bulle('Lecture de Strava…'); await acces.relire(); const r = acces.refus(); bulle(r ? r.texte : Object.keys(Z.erreurs).length ? 'Une partie de Strava n\'a pas répondu. Réessaie dans un moment.' : 'Séances de muscu à jour'); },
    'm-aller': () => $('m-prochaine').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
    'm-exo': b => { m().exo = b.dataset.v; m().filtre = ''; if (ui().vue !== 'exercices') { location.hash = 'exercices'; o.aller('exercices'); } else rendre(); }, 'm-vue': b => { m().vue = b.dataset.v; rendre(); }, 'm-mois': b => { m().mois = +b.dataset.v; rendre(); },
    'm-focus': b => { m().focus = b.dataset.v; rendre(); }, 'm-semaine': b => { m().semaine = m().semaine === b.dataset.v ? null : b.dataset.v; rendre(); }, 'm-plus': () => { m().n += 20; rendre(); },
    'm-copier': b => { const pr = b.dataset.v === 'plan' && prete(plan().prochain); copier(pr ? M.ecrire(pr) : moteur().texte(idee().P), 'Séance copiée'); },
    'm-p-oter': b => { const i = idee(), k = b.dataset.v, garder = l => o.regler('otes', { pour: i.pour, l }); garder(i.otes.concat(k)); bulle(E[k].nom + ' : retiré', () => garder(i.otes)); }, 'm-p-remettre': () => o.regler('otes', { pour: idee().pour, l: [] }), 'm-corriger': b => corriger(b.dataset.id),
    'm-noter': b => noter(b.dataset.v), 'm-copier-faite': b => { const s = moteur().seances.find(x => x.id === b.dataset.id); if (s) copier(M.ecrire(s.exos), 'Copiée : colle-la dans la description Strava'); }, 'm-c-partir': b => partirDe(b.dataset.v), 'm-c-choisir': b => choisir(b.dataset.v), 'm-c-changer': b => { const c = m().corr; c.rempl = +b.dataset.v; c.q = ''; rCorrection(); $('dm-cherche').focus(); },
    'm-c-creer': () => { const c = m().corr, nom = c.q.trim().replace(/^./, x => x.toUpperCase()).slice(0, 60), k = 'x-' + Date.now().toString(36); o.regler('exos', (etat.reglages.exos || []).concat({ cle: k, nom, p: [] })); moteur(); choisir(k); }, 'm-c-muscle': b => { const x = m().corr.exos[+b.dataset.v]; o.regler('exos', (etat.reglages.exos || []).map(y => y.cle === x.cle ? { ...y, p: [b.dataset.m] } : y)); moteur(); rCorrection(); }, 'm-c-fini': () => { const c = m().corr; c.q = ''; c.rempl = null; $('dm-cherche').value = ''; rCorrection(); },
    'm-c-oter': b => { m().corr.exos.splice(+b.dataset.v, 1); rCorrection(); },
    'm-c-ligne': b => { const x = m().corr.exos[+b.dataset.v], l = x.lignes; l.push({ ...l[l.length - 1] }); rCorrection(); }, 'm-c-moins': b => { const [i, j] = b.dataset.v.split('.'); m().corr.exos[+i].lignes.splice(+j, 1); rCorrection(); },
    'm-lire': lireDite, 'm-micro': () => { if (dictee.active()) { fini = T.mobile; dictee.stop(); return; } fini = false; dictee.start().catch(x => { if (x.code !== 'stopped') info(racine.Donnees.sourd(x)); }); },
    'm-enregistrer': enregistrer, 'm-auto': async () => { const c = m().corr, a = etat.corrections.find(x => x.id === c.doc); $('d-muscu').close(); m().corr = null; if (a && await ecrire('muscu', c.doc, null)) bulle(c.attente ? 'Séance effacée' : 'Lecture de ' + T.muscu + ' rétablie', () => ecrire('muscu', c.doc, sansId(a))); }
  };
  document.addEventListener('toggle', ev => { const d = ev.target; if (d.id === 'm-plus') { m().detail = d.open; return; } if (!d.classList || !d.classList.contains('fiche')) return; const l = m().ouvertes, i = l.indexOf(d.dataset.id); if (d.open === (i >= 0)) return; d.open ? l.push(d.dataset.id) : l.splice(i, 1); if (d.open) rendre(); }, true);
  return { vues, actions, saisir, moteur, rouvrir: () => { if (m().corr) ouvrirCorrection(); }, arreter() { if (dictee && dictee.active()) dictee.stop(); }, taper(e) { if (e.id === 'dm-cherche') { const c = m().corr; if (c) { c.q = e.value; $('d-muscu').classList.toggle('cherche', !!c.q || c.rempl != null); rTrouves(); } return true; } if (e.id === 'dm-nom') { if (m().corr) m().corr.nomDit = e.value; return true; } if (e.id === 'dm-envoi') { if (m().corr) m().corr.envoi = e.checked; return true; } if (e.id !== 'dm-texte') return false; dit = e.value; return true; },
    liens: () => { moteur(); return LIENS; }, noter,
    dictee(d) {
      dictee = d; if (!d) return; const joindre = t => (dit + (dit && t && !/\s$/.test(dit) ? ' ' : '') + t).replace(/^\s+/, '');
      d.onFinal(({ text }) => { dit = $('dm-texte').value = joindre(text); }); d.onPartial(({ text }) => { $('dm-texte').value = joindre(text || ''); }); d.onState(({ state }) => { racine.Donnees.boutonDictee($('dm-micro'), state); if (state === 'idle' && fini) { fini = false; if ($('d-muscu').open && dit.trim()) lireDite(); } });
    },
    filtrer: t => { m().filtre = t; $('me-choix').innerHTML = W.choixExo(moteur(), m().exo, t); },
    ligne: s => { if (!s.strava || !Z.muscu.length) return ''; const x = moteur().seances.find(y => y.id === s.strava); return x ? W.ligneJour(moteur(), x) : ''; },
    statut: () => { const r = acces.refus(), t = Z.lus.muscu; return { classe: r || Z.etat === 'absent' || (Z.erreurs.muscu && !t) ? 'err' : t ? 'ok' : '', texte: Z.etat === 'absent' ? 'Sans Strava' : r ? 'Strava à autoriser' : Z.erreurs.muscu && !t ? 'Strava ne répond pas' : t ? 'Strava, ' + V.ilya(t) : 'Strava…' }; } };
}
racine.MuscuApp = { creer, neuf };
})(typeof globalThis !== 'undefined' ? globalThis : window);
