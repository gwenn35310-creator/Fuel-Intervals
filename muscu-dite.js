/* muscu-dite.js : « squat 4 fois 5 à 100 kilos, puis tirage 3 fois 8 à 60 » → une ligne par exercice, dans la forme que strava.js sait lire.
   Marche aussi sans ponctuation : un nouveau nom d'exercice, après des chiffres, commence une nouvelle ligne. Fonctions pures. */
(function (racine) {
'use strict';
const X = racine.Exos, S = racine.Strava, Sa = racine.Saisie, plat = X.plat;
const LETTRES = 'zero|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cents?', SUITE = new RegExp('\\b(?:' + LETTRES + ')(?:[ -](?:et[ -](?:une?|onze)|' + LETTRES + '))*\\b', 'gi');
const VIDES = /^(?:et|puis|ensuite|apres|alors|donc|euh|bah|ben|enfin|voila|j'?ai|j|ai|fait|fais|du|des|de|la|le|les|l|d|un|une|peu|pour|finir|terminer|commencer|debut|au|aux|avec|en|a|je|suis|passe|enchaine|sur|dernier|premier|exercice|c'?etait|c|etait|il|y|avait)$/;
/* Les mots d'une phrase dite, ramenés aux signes d'une note : « x », « kg », « s », « RIR ». */
function signes(t) {
  t = ' ' + String(t || '').toLowerCase().replace(/[’‘`´]/g, '\'').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ') + ' ';
  t = t.replace(SUITE, m => Sa.enChiffres(m.replace(/cents\b/g, 'cent'))).replace(/(\d) (?:virgule|,) (\d)/g, '$1.$2').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d+) (?:kilos?|kg) et demi/g, '$1.5 kg').replace(/(\d+) et demi(?= |$)/g, '$1.5');
  t = t.replace(/une s[ée]rie de/g, '1 x').replace(/(\d+) ?s[ée]ries? ?(?:de|d'|à|x)? ?(?=\d)/g, '$1 x ').replace(/(\d+) ?(?:fois|×|\*|x) ?(?=\d)/g, '$1 x ').replace(/\b(?:r[ée]p[ée]titions?|r[ée]p[eè]ts?|reps?)\b/g, 'reps').replace(/\b(?:kilogrammes?|kilos?|kgs?)\b/g, 'kg').replace(/\bsecondes?\b/g, 's').replace(/\bminutes?\b/g, 'min');
  t = t.replace(/(?:il m'en rest(?:ait|e)|il en rest(?:ait|e)|j'en avais|avec|et|à)? ?(\d)(?: (?:à|ou) (\d))? (?:reps )?(?:en r[ée]serve|sous le pied|de marge)/g, (m, a, b) => ' rir ' + a + (b ? '-' + b : '')).replace(/\br ?i ?r (?:de |à )?(?=\d)/g, 'rir ').replace(/\br ?p ?e (?:de |à )?(?=\d)/g, 'rpe ');
  t = t.replace(/(?:avec |à )?(?:des|deux|2|les)? ?halt[eè]res? (?:de|à) (\d+(?:\.\d+)?)(?: ?kg)?(?: chaque| chacune?)?/g, ' $1 kg/main').replace(/(\d+(?:\.\d+)?) ?kg (?:par main|par halt[eè]re|dans chaque main|chaque main|de chaque c[oô]t[ée]|par c[oô]t[ée] sur la barre)/g, '$1 kg/main').replace(/\b(?:de|sur|pour)? ?chaque (?:c[oô]t[ée]|jambe|bras)|\bpar (?:c[oô]t[ée]|jambe|bras)/g, ' par cote');
  /* « 4 x 5 à 100 » : 100 kilos, pas une fourchette de répétitions */
  t = t.replace(/(\d+ x \d+(?:[-/]\d+)?(?: reps)?(?: par cote)?),? (?:à|a|avec|de|@) (\d+(?:\.\d+)?)(?![\d.])(?! ?(?:s|sec|min|reps|x|%)(?: |$))( ?kg)?/g, (m, a, n) => a + ' @ ' + n + ' kg').replace(/ kg(?: kg)+/g, ' kg');
  return t.replace(/\s+/g, ' ').trim();
}
const estNombre = m => /^[\d@x/]|^(?:kg|s|min|reps|rir|rpe|main|cote|par|a|à|kg\/main)$/i.test(m);
function lignes(texte) {
  const out = []; for (const bout of signes(texte).split(/[;\n]|,(?!\d)|\.(?!\d)|\b(?:puis|ensuite|apr[eè]s [çc]a|et apr[eè]s|enfin)\b/)) {
    const M = bout.trim().split(' ').filter(Boolean); let l = [], nom = false, compte = false, avant = false; const fin = () => { if (l.length) out.push(l); l = []; nom = compte = avant = false; };
    for (let i = 0; i < M.length; i++) {
      const m = M[i]; if (/^\d/.test(m)) { if (avant && nom && compte && M[i + 1] === 'x') fin(); if (!nom && !l.some(y => /^\d/.test(y))) avant = true; l.push(m); compte = true; continue; }
      if (estNombre(m)) { l.push(m); continue; }
      const k = X.trouver(M.slice(i, i + 4).join(' ')), ici = k && k !== X.trouver(M.slice(i + 1, i + 4).join(' ')) || k && !M[i + 1];
      if (k && ici && nom && compte && !avant || k && ici && nom && avant && compte && l.some(y => /^\d/.test(y)) && !/^\d/.test(l[l.length - 1]) && !estNombre(l[l.length - 1])) fin(); if (k && ici) nom = true; if (!l.length && VIDES.test(plat(m)) && !(k && ici)) continue; l.push(m);
    } fin();
  }
  /* un bout sans nom complète l'exercice d'avant : « …, RIR 2 », « …, à 60 kilos » */
  const doubles = l => { const m = [...l.matchAll(/\d+ x \d/g)].map(x => x.index); if (m.length < 2 || !m[0]) return [l]; const nom = l.slice(0, m[0]).trim(); return X.trouver(nom) ? m.map((i, k) => nom + ' ' + l.slice(i, m[k + 1])) : [l]; }; // plusieurs charges sur le même exercice : une ligne chacune
  return out.map(l => l.join(' ')).reduce((r, l) => { if (r.length && !X.trouver(l)) r[r.length - 1] += ' ' + l; else r.push(l); return r; }, []).flatMap(doubles);
}
const taille = l => l.reduce((n, x) => n + x.sets.length, 0) + 3 * l.length;
/* Rend les exercices d'une séance dite ou collée : la lecture qui en comprend le plus gagne. */
function lire(texte) {
  const essai = t => S.seances([{ id: 'x', date: '2026-01-01', debut: 0, min: 60, nom: '', texte: t }], {}, {})[0].exos.reduce((l, x) => { const d = l[l.length - 1]; if (d && d.cle === x.cle && d.partie === x.partie && !!d.duo === !!x.duo) { d.sets.push(...x.sets); d.rir ??= x.rir; } else l.push(x); return l; }, []), a = lignes(texte).join('\n'), dit = essai(a), note = /\n/.test(String(texte).trim()) || /\d\s?[x×]\s?\d/.test(texte) ? essai(texte) : []; return taille(note) >= taille(dit) && note.length ? note : dit;
}
racine.MuscuDite = { signes, lignes, lire };
})(typeof globalThis !== 'undefined' ? globalThis : window);
