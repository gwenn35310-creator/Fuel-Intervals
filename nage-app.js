/* nage-app.js : la fenêtre « Ta natation » et le fichier pour Intervals.
   L'athlète décrit ses séries, la page montre ce qu'elle a compris, puis fabrique un fichier FIT rangé dans un ZIP. */
(function (racine) {
'use strict';
const Nage = racine.Nage, V = racine.Vues, D = racine.Donnees, T = D.SRC, C = racine.Coros, { esc } = racine.Graphes;
const PANNES = { rate_limited: 'Claude reçoit trop de demandes pour l\'instant. Réessaie dans une minute.', session_expired: D.PANNES.session_expired, refused: 'Claude n\'a pas voulu lire ce texte. Reformule-le.' };
const EXEMPLES = ['400 souple, 8 fois 50 éducatif repos 15 secondes, 10 fois 100 seuil repos 20 secondes, 200 souple', '12 x 100 seuil départ 1\'45, en 1\'19 à 1\'23', '3 x (200 pull + 4 x 50 vite repos 10) repos 1 minute'];
/* « 1'21 », « 1:21 » ou « 81 » : des secondes aux 100 m, ou null. */
const allure = t => { const s = String(t || '').trim(), m = /^(\d)\s*(?:'|’|:|min|mn)\s*(\d{1,2})/.exec(s), x = m ? +m[1] * 60 + +m[2] : parseInt(s, 10); return x >= 50 && x <= 240 ? x : null; };
const aLaMinute = s => Math.floor(s / 60) + '\'' + String(Math.round(s % 60)).padStart(2, '0');

/* o : { $, etat, ui, K, lecteur, ecrire, regler, bulle, copier, nu, stock, fermer } */
function creer(o) {
  const { $, etat, lecteur } = o; let s = null, claude = null, dictee = null, dl = null, stop = null, attente = null, message = '', dit = '', lue = ''; // dit : le texte sans ce que la dictée est en train d'entendre ; lue : le texte à l'ouverture
  const seance = id => { const J = o.K().jour(o.ui().date); return [...J.seances, ...J.ecartees].find(x => x.id === id); };
  const bassin = () => +etat.reglages.bassin || null, lu = () => { const t = $('dn-texte').value; return t.trim() ? Nage.lire(t) : null; };
  const metres = () => s && s.km ? Math.round(s.km * 1000) : null;

  function ouvrir(id) {
    s = seance(id); if (!s) return; const z = s.series; message = '';
    $('dn-texte').value = s.nage || (z ? (z.de === 'strava' ? z.texte : Nage.dire(z.liste).join('\n')) : ''); dit = lue = $('dn-texte').value; $('dn-seuil').value = etat.reglages.allureNage ? aLaMinute(etat.reglages.allureNage) : '';
    const n = o.K().seuilNage; $('dn-seuil').placeholder = aLaMinute(n.s); $('dn-seuil-e').textContent = etat.reglages.allureNage ? '' : n.de === 'series' ? 'Lue dans tes séries au seuil. Corrige-la si besoin.' : n.de === 'intervals' ? 'C\'est ton seuil dans Intervals. Corrige-le si besoin.' : 'Estimée d\'après ta VO2max. Corrige-la si besoin.';
    $('dn-quoi').textContent = [V.relatif(o.ui().date, etat.auj) || V.jourCourt(o.ui().date), V.tempsDe(s), s.km ? V.nb(s.km, 2) + ' km' : ''].filter(Boolean).join(', ');
    $('dn-exemples').innerHTML = EXEMPLES.map(t => '<li>' + esc(t) + '</li>').join(''); rendre(); if (!$('d-nage').open) $('d-nage').showModal(); $('d-nage').querySelector('.d-corps').scrollTop = 0;
  }
  /* Ce qui est compris, et ce qui cloche avec la distance de la séance. */
  function rendre() {
    const r = lu(), t = $('dn-texte').value.trim(), m = metres(), e = r && m ? r.m - m : 0;
    $('dn-micro').hidden = !dictee; $('dn-lire').hidden = !(claude && claude.texte && t); if (!stop) $('dn-lire').textContent = 'Lire avec Claude';
    $('dn-lire').className = 'btn' + (r ? ' creux' : ''); $('dn-series').innerHTML = r ? Nage.dire(r.series).map(x => '<li>' + esc(x) + '</li>').join('') : ''; $('dn-series').hidden = !r;
    if (!stop) $('dn-info').textContent = message || (!t ? 'Tape-le ou dicte-le, comme tu le dirais à quelqu\'un.' : !r ? 'Je ne trouve pas de distance dans ce texte.' + (claude && claude.texte ? ' Claude peut essayer.' : ' Donne au moins une distance, comme « 10 x 100 seuil ».') :
      'Compris : ' + V.nb(r.m) + ' m.' + (e >= 100 ? ' C\'est ' + V.nb(e) + ' m de plus que ta séance : vérifie.' : e <= -100 ? ' Il reste ' + V.nb(-e) + ' m, comptés souples.' : ''));
    for (const b of document.querySelectorAll('[data-a=bassin]')) b.setAttribute('aria-pressed', +b.dataset.v === bassin());
    $('dn-fichier').hidden = !dl || !s || s.statut !== 'faite'; $('dn-fichier').disabled = !r; $('dn-copier').disabled = !r; $('dn-aide').hidden = $('dn-fichier').hidden;
  }
  const info = t => { message = t; rendre(); };

  /* Une description trop libre : Claude la réécrit dans la forme que la page sait lire. */
  async function lireClaude() {
    if (stop) { stop.abort(); return; } const t = $('dn-texte').value.trim(); if (!t) return;
    stop = new AbortController(); $('dn-info').textContent = 'Claude lit tes séries. Compte 5 à 20 secondes.'; $('dn-lire').textContent = 'Arrêter'; let dire = '';
    try { const r = await lecteur.natation({ texte: t, m: metres(), min: s.min }, stop.signal); if (r && Nage.lire(r)) { dit = $('dn-texte').value = r; dire = 'Relu par Claude : vérifie les séries.'; } else dire = 'Claude n\'a pas trouvé de séries dans ce texte.'; }
    catch (e) { const c = e && e.code; if (c !== 'cancelled') dire = racine.Noter.FERMES.includes(c) ? (claude = null, 'Claude n\'est pas disponible dans cette vue.') : PANNES[c] || 'Claude n\'a pas répondu. Réessaie.'; } finally { stop = null; info(dire); }
  }

  async function enregistrer(silence) {
    const t = $('dn-texte').value.trim(), x = s, id = x.id; await o.stock.attendre('seances');
    const avant = etat.reglagesSeances.find(y => y.id === id), d = x.source === 'toi' ? { ...o.nu(avant), nage: t } : { ...(avant ? o.nu(avant) : {}), genre: 'ajust', date: o.ui().date, nage: t };
    if (t && !Nage.lire(t) && T.retour) T.retour('phrase', { dit: t, mots: 'aucune distance trouvée (natation)' });
    if (!silence) o.fermer(); if (!await o.ecrire('seances', id, d)) return false;
    if (!silence) o.bulle(t ? 'Natation enregistrée' : 'Séries effacées', () => o.ecrire('seances', id, avant ? o.nu(avant) : null)); return true;
  }

  /* Le fichier : mêmes heure et durée que la séance Strava, pour qu'Intervals reconnaisse la même natation. */
  const fabriquer = (x, liste, date) => { const [a, m, j] = date.split('-').map(Number), debut = new Date(a, m - 1, j, Math.floor(x.debut / 60), Math.round(x.debut % 60), x.sec || 0), min = x.nageMin ? x.min : x.ecoule > x.min ? x.ecoule : x.min, d = Nage.derouler(liste, { seuil: o.K().seuilNage.s, min, m: x.km ? x.km * 1000 : null }); return { debut, nom: 'natation-' + date, f: Nage.fit({ debut, pas: d.pas, bassin: bassin(), kcal: x.a ? x.a.kcal : 0 }) }; };
  async function fichier(x, liste) {
    if (!bassin()) { if (!$('d-nage').open) ouvrir(x.id); info('Choisis d\'abord la longueur de ton bassin.'); $('dn-bassin').scrollIntoView({ block: 'nearest' }); return; }
    const { debut, nom, f } = fabriquer(x, liste, o.ui().date);
    if (T.envoyerNage) { const y = await T.envoyerNage({ fit: f, zip: () => Nage.zip(nom + '.fit', f, debut), nom, seance: x }); o.bulle(y.texte); if ($('d-nage').open) info(y.ok ? '' : y.texte); return; }
    try { await dl.save({ filename: nom + '.zip', data: new Blob([Nage.zip(nom + '.fit', f, debut)], { type: 'application/zip' }) }); o.bulle('Fichier prêt : importe-le dans Intervals'); if ($('d-nage').open) info(''); }
    catch (e) { const c = e && e.code; if (c === 'declined') return; if (c === 'rate_limited') return o.bulle('Une demande est déjà ouverte. Réessaie dans un instant.');
      if (['host_unavailable'].includes(c)) { dl = null; o.rendre(); rendre(); return o.bulle('Cette application ne peut pas enregistrer de fichier. Ouvre ' + T.appli + ' dans un navigateur.'); } dl = null; o.rendre(); rendre(); o.bulle('Le fichier n\'a pas pu être enregistré ici. Essaie depuis un ordinateur.'); }
  }

  return {
    actions: {
      nage: b => ouvrir(b.dataset.id), 'nage-fichier': b => { const x = seance(b.dataset.id); if (x && x.series) fichier(x, x.series.liste); },
      /* Ce qu'il reste à coller dans Strava : la description. */
      'nage-strava': b => { const x = seance(b.dataset.id); if (x && x.series) o.copier(Nage.dire(x.series.liste).join('\n'), 'Copié : colle-le dans la description, dans Strava'); },
      'dn-lire': lireClaude, 'dn-enregistrer': () => enregistrer(), 'dn-fichier': async () => { const r = lu(); if (!r) return; await fichier(s, r.series); if (bassin() && $('dn-texte').value.trim() !== lue.trim()) { lue = $('dn-texte').value; enregistrer(true); } }, 'dn-copier': () => { const r = lu(); if (r) o.copier(Nage.texteIntervals(r.series, bassin()), 'Copié : colle-le dans la description d\'une natation prévue dans Intervals'); },
      bassin: b => { o.regler('bassin', +b.dataset.v); message = ''; rendre(); },
      'dn-micro': () => { if (dictee.active()) { dictee.stop(); return; } dictee.start().catch(e => { if (e.code !== 'stopped') info(D.sourd(e)); }); }
    },
    taper(e) { if (e.id !== 'dn-texte') return false; dit = e.value; message = ''; clearTimeout(attente); attente = setTimeout(rendre, 160); return true; },
    changer(e) { if (e.id === 'dn-seuil') { const a = allure(e.value); if (e.value.trim() && !a) info('Écris ton allure comme 1\'21.'); else { o.regler('allureNage', a || ''); $('dn-seuil-e').textContent = ''; } return true; } return e.id === 'dn-texte'; },
    claude(r) { claude = r; if ($('d-nage').open) rendre(); }, telecharger(d) { dl = d; o.demander(); }, peut: () => !!dl, fabriquer: (x, date) => bassin() && x.series ? fabriquer(x, x.series.liste, date) : null,
    dictee(d) {
      dictee = d; if (!d) return; const joindre = t => (dit + (dit && t && !/\s$/.test(dit) ? ' ' : '') + t).replace(/^\s+/, '');
      d.onFinal(({ text }) => { dit = $('dn-texte').value = joindre(text); message = ''; rendre(); }); d.onPartial(({ text }) => { $('dn-texte').value = joindre(text || ''); });
      d.onState(({ state }) => { D.boutonDictee($('dn-micro'), state); }); if ($('d-nage').open) rendre();
    },
    garde: () => $('d-nage').open && s ? { id: s.id, texte: $('dn-texte').value } : null, rouvrir(g) { if (!seance(g.id)) return false; ouvrir(g.id); dit = $('dn-texte').value = g.texte; rendre(); return true; }, arreter() { if (dictee && dictee.active()) dictee.stop(); if (stop) stop.abort(); }
  };
}
racine.NageApp = { creer, allure, aLaMinute };
})(typeof globalThis !== 'undefined' ? globalThis : window);
