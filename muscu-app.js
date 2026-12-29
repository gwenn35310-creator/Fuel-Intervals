/* muscu-app.js : relie la partie Muscu à la page (rendu des vues, actions, correction d'une séance).
   creer(o) reçoit l'état et les outils d'app.js, et rend de quoi brancher ses vues et ses boutons. */
(function (racine) {
'use strict';
const S = racine.Strava, M = racine.Muscu, W = racine.MuscuVues, X = racine.Exos, E = X.EXOS, V = racine.Vues, C = racine.Coros, T = racine.Donnees.SRC, { esc } = racine.Graphes;
const neuf = () => ({ focus: null, exo: null, vue: 'charge', mois: 6, filtre: '', ouvertes: [], n: 15, semaine: null, corr: null });
const croix = '<svg class="picto" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

function creer(o) {
  const { $, etat, ui, acces, demander, ecrire, bulle, copier, nutrition } = o, Z = etat.strava, m = () => ui().m;
  let KM = null, cle = '', dessin = '', dictee = null, dit = '', fini = false;
  /* Consignes du plan sur les dix jours qui viennent, et zone à ménager : réglage de l'athlète, sinon ce que dit le plan. */
  const plan = () => { const K = nutrition(), l = K ? K.prevues.filter(p => p.sport === 'muscu' && p.date >= etat.auj).sort((a, b) => a.date < b.date ? -1 : 1) : []; const fait = Z.muscu.some(a => a.date === etat.auj); return { prochain: l.find(p => p.date > etat.auj || !fait) || null, consignes: M.consignes(l.map(p => p.description)) }; };
  const zone = c => { const r = etat.reglages.zone; return r === 'aucune' ? '' : r || c.zone; };
  function moteur() {
    const c = plan().consignes, z = zone(c), k = [Z.version, Z.lus.muscu, etat.auj, z, etat.corrections.map(x => x.id + x.maj).join()].join('|');
    if (!KM || k !== cle) { cle = k; KM = M.creer(S.seances(Z.muscu, Z.series, Object.fromEntries(etat.corrections.map(x => [x.id, x]))), { auj: etat.auj, zone: z }); } return KM;
  }
  const bouton = (t, a, c) => '<button class="btn ' + (c || 'jaune') + '" type="button" data-a="' + a + '">' + t + '</button>';
  /* Rien à montrer sans cela. */
  function mur() {
    if (T.murMuscu) return T.murMuscu(etat, bouton);
    const r = acces.refus(), E1 = Z.erreurs.muscu;
    if (Z.etat === 'absent') return { titre: 'Strava n\'est pas accessible ici', texte: 'Ouvre la page dans Claude, connecté à ton compte, pour voir tes séances de muscu.', actions: '' };
    if (Z.muscu.length) return null;
    if (r) { const ok = /approval|consent/.test(r.code); return { titre: ok ? 'Autorise Strava pour voir ta muscu' : 'Strava n\'est pas relié', texte: ok ? 'La page lit tes séances et leurs séries. Elle n\'écrit rien dans Strava.' : r.texte, actions: bouton(ok ? 'Autoriser Strava' : 'Réessayer', 'm-relire') }; }
    if (E1) return { titre: E1.code === 'lecture' ? 'Je ne reconnais plus tes séances' : 'Strava ne répond pas', texte: E1.code === 'lecture' ? 'Strava a répondu dans un format nouveau. Demande à Claude de corriger la page.' : 'Réessaie dans un moment.', actions: bouton('Réessayer', 'm-relire') };
    if (Z.lus.muscu) return { titre: 'Aucune séance de muscu dans Strava', texte: 'Ajoute tes séances dans Strava avec leurs séries : exercice, répétitions, charge. Elles arrivent ici toutes seules.', actions: bouton('Relire Strava', 'm-relire') };
    return { titre: 'Je lis tes séances de muscu', texte: 'Si Claude te demande l\'accès à Strava, accepte-le.', actions: bouton('Réessayer', 'm-relire', 'creux') };
  }
  const avis = () => { const r = acces.refus(), x = Z.erreurs.series || Z.erreurs.muscu; return Z.encours ? '<p class="doux">Lecture des séries en cours…</p>' : x ? '<div class="question"><p>' + (r ? esc(r.texte) : 'Des séries n\'ont pas pu être lues : les chiffres peuvent manquer.') + '</p>' + bouton('Réessayer', 'm-relire', 'creux') + '</div>' : ''; };

  const vues = {
    muscu() {
      const w = mur(), K = w ? null : moteur(), vide = w || !K.avec.length; $('m-corps').hidden = $('m-fin').hidden = !!vide; $('m-reperes').hidden = !!vide;
      if (vide) { const x = w || { titre: Z.encours ? 'Je lis tes séries' : 'Tes séances n\'ont pas de séries', texte: Z.encours ? '' : 'Je vois ' + K.seances.length + ' séances dans ' + T.muscu + ', sans exercice ni charge. ' + (T.mobile ? 'Dis tes séries dans l\'onglet Séances.' : 'Ajoute les séries dans Strava, ou à la main dans l\'onglet Séances.'), actions: '' }; $('m-titre').textContent = x.titre; $('m-texte').textContent = x.texte; $('m-actions').innerHTML = x.actions; return; }
      const P = W.phrase(K), pl = plan(), z = K.zone, large = innerWidth >= 860;
      $('m-titre').textContent = P.titre; $('m-texte').textContent = P.texte; $('m-actions').innerHTML = bouton('Ma prochaine séance', 'm-aller');
      $('m-reperes').innerHTML = '<h2 class="petit">Sur 4 semaines</h2>' + W.reperes(K); $('m-avis').innerHTML = avis(); $('m-pistes').innerHTML = W.pistes(K); $('m-laisse').innerHTML = W.delaisses(K); $('m-mvts').innerHTML = W.mouvements(K); $('m-mvts').parentElement.hidden = !K.principaux().length;
      $('m-semaines').innerHTML = W.colonnes(K, 12); $('m-semaine-d').innerHTML = m().semaine ? W.detailSemaine(K, m().semaine) : ''; for (const b of $('m-semaines').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === m().semaine);
      $('m-carte').innerHTML = W.carte(K, large ? 12 : 6); $('m-prochaine').innerHTML = W.prochaine(K, { plan: pl.prochain, consignes: pl.consignes, focus: m().focus, zone: z, zoneAuto: !etat.reglages.zone && !!pl.consignes.zone });
    },
    'muscu-seances'() {
      const w = mur(); if (w) { $('ms-titre').textContent = w.titre; $('ms-texte').textContent = w.texte; $('ms-liste').innerHTML = w.actions; return; }
      const K = moteur(); $('ms-titre').textContent = 'Tes séances de muscu'; $('ms-texte').textContent = K.avec.length + ' séances avec leurs exercices sur les ' + K.seances.length + ' dernières. Touche une séance pour l\'ouvrir, et corrige ce qui est faux.';
      $('ms-liste').innerHTML = avis() + W.listeSeances(K, new Set(m().ouvertes), m().n);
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

  /* ───────── Corriger une séance ───────── */
  const lignes = sets => { const g = []; for (const s of sets) { const d = g[g.length - 1]; if (d && d.r === s.r && d.kg === s.kg && d.s === s.s) d.n++; else g.push({ n: 1, r: s.r, kg: s.kg, s: s.s }); } return g; };
  const deux = x => !!(E[x.cle] && E[x.cle].h), champ = (i, j, k, v, lib, u) => '<label><input inputmode="decimal" id="dm-' + i + '-' + j + '-' + k + '" data-c="' + i + '.' + j + '.' + k + '" value="' + (v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ',')) + '" aria-label="' + lib + '"><span>' + u + '</span></label>';
  function rCorrection() {
    const c = m().corr; if (!c) return; const opts = Object.entries(X.MOUVEMENTS).map(([k, n]) => '<optgroup label="' + n + '">' + Object.values(E).filter(e => e.mvt === k && !['mob', 'cardio'].includes(e.genre)).map(e => '<option value="' + e.cle + '">' + e.nom + '</option>').join('') + '</optgroup>').join('');
    $('dm-corps').innerHTML = '<p class="doux">Séries, répétitions, kilos. Sans charge, laisse les kilos vides. Pour les haltères, écris le poids d\'un seul.</p>' + c.exos.map((x, i) => { const iso = E[x.cle] && E[x.cle].genre === 'iso'; return '<fieldset class="cexo"><div class="rang2"><select data-c="' + i + '.cle" aria-label="Exercice ' + (i + 1) + '">' + opts.replace('value="' + x.cle + '"', 'value="' + x.cle + '" selected') + '</select><button type="button" class="ote" data-a="m-c-oter" data-v="' + i + '" aria-label="Retirer cet exercice">' + croix + '</button></div>' +
      x.lignes.map((l, j) => '<div class="cl">' + champ(i, j, 'n', l.n, 'Séries', '×') + (iso ? champ(i, j, 's', l.s, 'Secondes', 's') : champ(i, j, 'r', l.r, 'Répétitions', 'rép.')) + (iso && !l.kg ? '<span></span>' : champ(i, j, 'kg', l.kg && deux(x) ? l.kg / 2 : l.kg, deux(x) ? 'Kilos par haltère' : 'Kilos', deux(x) ? 'kg × 2' : 'kg')) + (x.lignes.length > 1 ? '<button type="button" class="ote" data-a="m-c-moins" data-v="' + i + '.' + j + '" aria-label="Retirer cette ligne">' + croix + '</button>' : '<span></span>') + '</div>').join('') + '<div class="cfin"><button type="button" class="btn fin" data-a="m-c-ligne" data-v="' + i + '">Autre charge</button><select data-c="' + i + '.partie" aria-label="Partie de la séance">' + Object.entries(W.PARTIES).map(([k, n]) => '<option value="' + k + '"' + (k === x.partie ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></div></fieldset>'; }).join('') + '<button type="button" class="btn creux" data-a="m-c-plus">Ajouter un exercice</button>';
    $('dm-auto').hidden = !etat.corrections.some(x => x.id === c.id);
  }
  function corriger(id) {
    const s = moteur().seances.find(x => x.id === id); if (!s) return; const tout = s.exos.filter(x => x.cle && E[x.cle]).concat((s.oublis || [])), l = tout.filter(x => x.partie !== 'prep').concat(tout.filter(x => x.partie === 'prep')); // l'échauffement à la fin
    m().corr = { id, date: s.date, exos: l.map(x => ({ cle: x.cle, partie: x.partie || 'force', rir: x.rir ?? null, explosif: !!x.explosif, leger: !!x.leger, lignes: lignes(x.sets) })) }; if (!m().corr.exos.length) m().corr.exos.push({ cle: 'squat', partie: 'force', rir: null, modele: true, lignes: [{ n: 3, r: 5, kg: null, s: null }] });
    ouvrirCorrection();
  }
  const info = t => { $('dm-info').textContent = t; };
  function ouvrirCorrection() { $('dm-texte').value = dit = ''; $('dm-micro').hidden = !dictee; info('À la voix ou au clavier, comme tu le dirais à ton coach. Tu vérifies ensuite.'); rCorrection(); $('d-muscu').showModal(); $('d-muscu').querySelector('.d-corps').scrollTop = 0; }
  /* Une séance dite : ses exercices s'ajoutent à la liste, que l'athlète relit avant d'enregistrer. */
  function lireDite() {
    const c = m().corr, t = $('dm-texte').value.trim(); if (!c) return; if (!t) { info('Dis ou écris d\'abord tes exercices.'); $('dm-texte').focus(); return; }
    const l = racine.MuscuDite.lire(t).filter(x => E[x.cle] && x.sets.length); if (!l.length) { const R0 = racine.Donnees.SRC.retour; if (R0) R0('phrase', { dit: t, mots: 'aucun exercice trouvé (muscu)' }); info('Je ne trouve pas d\'exercice avec ses séries. Dis par exemple « squat 4 fois 5 à 100 kilos ».'); return; }
    c.exos = c.exos.filter(x => !x.modele).concat(l.map(x => ({ cle: x.cle, partie: x.partie || 'force', rir: x.rir ?? null, explosif: !!x.explosif, leger: !!x.leger, lignes: lignes(x.sets) }))); $('dm-texte').value = dit = ''; rCorrection(); info('Compris : ' + l.map(x => E[x.cle].nom.toLowerCase()).join(', ') + '. Vérifie, puis enregistre.'); $('dm-corps').scrollIntoView({ block: 'nearest' });
  }
  const nombre = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : null; };
  function saisir(chemin, v) { // « exercice.ligne.champ » ou « exercice.champ »
    const c = m().corr, [i, j, k] = chemin.split('.'), x = c && c.exos[+i]; if (!x) return; delete x.modele;
    if (k === undefined) { x[j] = v; if (j === 'cle') { x.lignes.forEach(l => { if (E[v].genre === 'iso') { l.s ||= 30; l.r = null; } else { l.r ||= 8; l.s = null; } }); rCorrection(); } return; }
    let n = nombre(v); if (k === 'n') n = Math.max(1, Math.min(20, Math.round(n || 1))); if (k === 'r') n = n && Math.min(100, Math.round(n)); if (k === 's') n = n && Math.min(3600, Math.round(n)); if (k === 'kg') n = n && Math.min(500, n) * (deux(x) ? 2 : 1); x.lignes[+j][k] = n;
  }
  async function enregistrer() {
    const c = m().corr, avant = etat.corrections.find(x => x.id === c.id), exos = c.exos.filter(x => !x.modele).map(x => ({ cle: x.cle, partie: x.partie, rir: x.rir ?? null, explosif: !!x.explosif && x.partie === 'explo', leger: !!x.leger, duo: deux(x), sets: x.lignes.flatMap(l => l.r || l.s ? Array.from({ length: l.n || 1 }, () => ({ r: l.r || null, kg: l.kg || null, s: l.s || null })) : []) })).filter(x => x.sets.length);
    if (!exos.length) { bulle('Ajoute au moins une série.'); return; } $('d-muscu').close(); m().corr = null; if (!m().ouvertes.includes(c.id)) m().ouvertes.push(c.id);
    if (await ecrire('muscu', c.id, { date: c.date, exos, maj: new Date().toISOString() })) bulle('Séries enregistrées', () => ecrire('muscu', c.id, avant ? sansId(avant) : null));
  }
  const sansId = d => { const x = { ...d }; delete x.id; return x; }, rendre = o.rendre;

  const actions = {
    'm-relire': async () => { if (T.relire) return T.relire(); if (Z.etat === 'absent') return bulle('Strava n\'est pas accessible dans cette vue'); bulle('Lecture de Strava…'); await acces.relire(); const r = acces.refus(); bulle(r ? r.texte : Object.keys(Z.erreurs).length ? 'Une partie de Strava n\'a pas répondu. Réessaie dans un moment.' : 'Séances de muscu à jour'); },
    'm-aller': () => $('m-prochaine').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
    'm-exo': b => { m().exo = b.dataset.v; m().filtre = ''; if (ui().vue !== 'exercices') { location.hash = 'exercices'; o.aller('exercices'); } else rendre(); }, 'm-vue': b => { m().vue = b.dataset.v; rendre(); }, 'm-mois': b => { m().mois = +b.dataset.v; rendre(); },
    'm-focus': b => { m().focus = b.dataset.v; rendre(); }, 'm-semaine': b => { m().semaine = m().semaine === b.dataset.v ? null : b.dataset.v; rendre(); }, 'm-plus': () => { m().n += 20; rendre(); },
    'm-copier': b => copier(moteur().texte(moteur().prochaine(b.dataset.v)), 'Séance copiée : colle-la dans la description ' + T.muscu), 'm-corriger': b => corriger(b.dataset.id),
    'm-c-plus': () => { m().corr.exos.push({ cle: 'squat', partie: 'force', rir: null, lignes: [{ n: 3, r: 5, kg: null, s: null }] }); rCorrection(); $('dm-corps').lastElementChild.scrollIntoView({ block: 'nearest' }); }, 'm-c-oter': b => { m().corr.exos.splice(+b.dataset.v, 1); rCorrection(); },
    'm-c-ligne': b => { const x = m().corr.exos[+b.dataset.v], l = x.lignes; delete x.modele; l.push({ ...l[l.length - 1] }); rCorrection(); }, 'm-c-moins': b => { const [i, j] = b.dataset.v.split('.'); m().corr.exos[+i].lignes.splice(+j, 1); rCorrection(); },
    'm-lire': lireDite, 'm-micro': () => { if (dictee.active()) { fini = T.mobile; dictee.stop(); return; } fini = false; dictee.start().catch(x => { if (x.code !== 'stopped') info(racine.Donnees.sourd(x)); }); },
    'm-enregistrer': enregistrer, 'm-auto': async () => { const c = m().corr, a = etat.corrections.find(x => x.id === c.id); $('d-muscu').close(); m().corr = null; if (a && await ecrire('muscu', c.id, null)) bulle('Lecture de ' + T.muscu + ' rétablie', () => ecrire('muscu', c.id, sansId(a))); }
  };
  document.addEventListener('toggle', ev => { const d = ev.target; if (!d.classList || !d.classList.contains('fiche')) return; const l = m().ouvertes, i = l.indexOf(d.dataset.id); if (d.open === (i >= 0)) return; d.open ? l.push(d.dataset.id) : l.splice(i, 1); if (d.open) rendre(); }, true);
  return { vues, actions, saisir, moteur, rouvrir: () => { if (m().corr) ouvrirCorrection(); }, arreter() { if (dictee && dictee.active()) dictee.stop(); }, taper(e) { if (e.id !== 'dm-texte') return false; dit = e.value; return true; },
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
