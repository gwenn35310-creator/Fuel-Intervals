// Lire des séries de natation telles qu'on les tape vite : abréviations, répartitions, temps raccourcis. Exemples inventés.
const N = require('../nage.js'), Nage = N.lire ? N : globalThis.Nage, mm = s => Math.floor(s / 60) + '\'' + String(s % 60).padStart(2, '0');
const dit = s => (s.n > 1 ? s.n + 'x' : '') + (s.sous ? '(' + s.sous.map(dit).join(' + ') + ')' : s.m) + (s.zone ? ' ' + s.zone : '') + (s.temps ? ' ' + mm(s.temps) : '') + (s.depart ? ' D' + s.depart : '') + (s.repos != null ? ' r' + s.repos : '') + (s.mat ? ' ' + s.mat.join('+') : '');
const E = [ // [texte, mètres, lecture attendue]
  ['4 x 150 1 SV2 2\'06 / 1 récup / 1 all 400 2\'00 / 1 r', 600, '150 seuil 2\'06 ; 150 souple ; 150 vite 2\'00 ; 150 souple'],
  ['6 × 50 : 1 all in 34" / 1 récup', 300, '3x(50 sprint 0\'34 + 50 souple)'],
  ['8x100 1 vite 1 souple r20', 800, '4x(100 vite + 100 souple r20)'],
  ['10 x 50 (4 Z2 / 1 à fond)', 500, '2x(4x50 endurance + 50 sprint)'],
  ['10 x 100 dont 2 vite', 1000, '8x100 ; 2x100 vite'],
  ['6 x 100 départ 2\' : 2 S1 / 1 S2', 600, '2x(2x100 endurance D120 + 100 seuil D120)'],
  ['2 x 300 1 SV2 4\'15 / 1 récup 5\'10', 600, '300 seuil 4\'15 ; 300 souple 5\'10'],
  ['10x50 3 nages', 500, '10x50'], // le compte ne tombe pas juste : rien d'inventé
  ['5x50 r350', 250, '5x50'], // pas un repos de presque six minutes
  ['4x75/25 58"', 400, '4x(75 0\'58 + 25 souple)'],
  ['10x25/r25 D1\'', 500, '10x(25 + 25 souple) D60'],
  ['4x25 r25', 100, '4x25 r25'],
  ['5x200 S2 2\'48/50/51', 1000, '5x200 seuil 2\'50'],
  ['12x100 D1\'50 1\'31/35', 1200, '12x100 1\'33 D110'],
  ['100 1\'45/50 souple', 150, '100 1\'45 ; 50 souple'], // « /50 souple » reste une distance
  ['8x50 40-42"', 400, '8x50 0\'41'],
  ['3x100 D2\'\n400 S1\n2x100 D1\'50\n\n1\'20/1\'24 sur les 100\n6\'10 sur les 400', 900, '3x100 1\'22 D120 ; 400 endurance 6\'10 ; 2x100 1\'22 D110'],
  ['4x100 S2 D2\'\n\n100 -> 1\'21/1\'23', 400, '4x100 seuil 1\'22 D120'],
  ['300 souple\nTest 200 -> 2\'31', 500, '300 souple ; 200 2\'31'],
  ['Seuil\n5 x 100 départ 1\'50\n200 récup\n5 x 100 D1\'40', 1200, '5x100 seuil D110 ; 200 souple ; 5x100 seuil D100'],
  ['Vitesse\n8x25 r30\n\n4x100 r15', 600, '8x25 vite r30 ; 4x100 r15'], // après une ligne vide, le titre ne vaut plus
  ['400 souple, 8 x 50 éducatif r15, 10 x 100 seuil r20, 200 souple', 2000, '400 souple ; 8x50 technique r15 ; 10x100 seuil r20 ; 200 souple']
];
let ok = 0; for (const [t, m, attendu] of E) { const r = Nage.lire(t), lu = r ? r.series.map(dit).join(' ; ') : 'rien', juste = lu === attendu && r.m === m; if (juste) ok++; else console.log('✗', JSON.stringify(t), '\n   lu      ', r ? r.m : 0, lu, '\n   attendu ', m, attendu); }
console.log(ok + ' sur ' + E.length); process.exit(ok === E.length ? 0 : 1);
