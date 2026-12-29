// Ce que l'appli comprend d'une séance racontée : morceaux, effort, sensations, et le repas qui reste propre. Phrases dans phrases-seances.txt.
const fs = require('fs'), R = __dirname + '/../'; globalThis.fetch = async u => { const t = fs.readFileSync(R + u, 'utf8'); return { ok: true, json: async () => JSON.parse(t), text: async () => t, body: null }; };
for (const f of ['moteur', 'boissons', 'assiettes', 'donnees', 'nage', 'entendre', 'saisie', 'roles', 'journee', 'habitudes', 'fusion']) (0, eval)(fs.readFileSync(R + f + '.js', 'utf8'));
const s = (id, sport, debut, min) => ({ id, sport, debut, fin: debut + min, min, faite: true }), JOURNEES = { deux: [s('A', 'course', 662, 37), s('B', 'course', 770, 35)], trois: [s('A', 'course', 735, 28), s('B', 'course', 795, 31), s('C', 'course', 880, 14)], fin: [s('A', 'course', 600, 60), s('B', 'course', 680, 12)], duo: [s('V', 'velo', 600, 90), s('C', 'course', 720, 40)], tri: [s('N', 'natation', 480, 55), s('V', 'velo', 700, 90), s('C', 'course', 1080, 50)], salle: [s('M', 'muscu', 600, 70), s('C', 'course', 1080, 45)], une: [s('B', 'course', 600, 60)] };
(async () => {
  const al = Donnees.aliments(); await al.charger(); await al.completer(); let ok = 0, n = 0;
  for (const l of fs.readFileSync(__dirname + '/phrases-seances.txt', 'utf8').split('\n')) {
    if (!l.trim() || l[0] === '#') continue; const [j, t, a = ''] = l.split('|').map(x => x.trim()), S = JOURNEES[j]; n++; if (!S) { console.log('✗ journée inconnue : ' + l); continue; }
    const r = Journee.lire(Saisie.petitsNoms(t, []), { H: { petitdej: 480, collation: 630, dejeuner: 750, gouter: 990, diner: 1200 }, seances: S }), vu = S.map(x => { const ro = r.roles[x.id], e = r.ressentis.find(y => y.seance === x.id), z = r.sensations.find(y => y.seance === x.id); return ro || e || z ? [x.id, ro, e && e.note, z && 's' + z.v].filter(Boolean).join(' ') : ''; }).filter(Boolean).join(' ; ');
    const perdus = r.repas.flatMap(x => Fusion.assembler(x, y => Saisie.comprendre(y, al, [], {})).inconnus); if (vu === a && !perdus.length) ok++; else console.log('✗ ' + t + ' → ' + (vu || 'rien') + (vu === a ? '' : ' au lieu de ' + (a || 'rien')) + (perdus.length ? ', et pris pour un aliment : ' + perdus.join(' / ') : ''));
  }
  console.log(ok + ' sur ' + n); process.exit(ok === n ? 0 : 1);
})().catch(e => { console.error('ARRÊT', e.stack); process.exit(2); });
