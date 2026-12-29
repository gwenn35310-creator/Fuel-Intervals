// Le vocabulaire : 820 aliments, plats et marques dits seuls, avec ce que l'appli en fait. Une différence se lit, puis se garde ou se corrige.
// node mots.cjs            compare à mots.txt
// node mots.cjs --garder   réécrit mots.txt avec les réponses d'aujourd'hui (relis-les avant)
const fs = require('fs'), R = __dirname + '/../', F = __dirname + '/mots.txt'; globalThis.fetch = async u => { const t = fs.readFileSync(R + u, 'utf8'); return { ok: true, json: async () => JSON.parse(t), text: async () => t, body: null }; };
for (const f of ['moteur', 'boissons', 'assiettes', 'donnees', 'nage', 'entendre', 'saisie', 'journee']) (0, eval)(fs.readFileSync(R + f + '.js', 'utf8'));
(async () => { const al = Donnees.aliments(); await al.charger(); await al.completer(); const L = fs.readFileSync(F, 'utf8').split('\n').filter(x => x.trim() && x[0] !== '#').map(x => x.split(' => ')), sortie = []; let ko = 0;
  for (const [m, a] of L) { const c = Saisie.comprendre(m, al, []), vu = c.lignes.map(l => (l.qte != null ? 'x' + l.qte : l.g) + ' ' + l.nom).join(' ; ') + (c.choix.length ? 'à choisir parmi ' + c.choix[0].options.length : '') + (c.inconnus.length ? 'pas trouvé' : '') || 'rien à compter'; sortie.push(m + ' => ' + vu); if (vu !== a) { ko++; if (!process.argv.includes('--garder')) console.log('✗ ' + m + ' : ' + vu + ' au lieu de ' + a); } }
  if (process.argv.includes('--garder')) { fs.writeFileSync(F, '# Un mot dit seul => ce que l\'appli compte. Fabriqué par « node mots.cjs --garder », relu à la main.\n' + sortie.join('\n') + '\n'); console.log(L.length + ' mots gardés, ' + ko + ' changés'); return; }
  console.log(L.length - ko + ' sur ' + L.length); process.exit(ko ? 1 : 0); })().catch(e => { console.error('ARRÊT', e.stack); process.exit(2); });
