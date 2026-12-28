// Prépare un fichier « mes aliments » à ouvrir dans l'appli (Profil, « Reprendre des données », « Ouvrir un fichier »).
// node outils/mes-aliments.cjs liste.json mes-aliments.txt
// liste.json : [{ nom, marque, par: '100' ou 'unite', G, P, L, k, sel, g (portion ou poids d'une unité), genre: '', 'gel', 'boisson', 'barre', 'pate' ou 'recup', eau (ml), alias: ['mon yaourt'] }]
// Les valeurs se recopient de l'étiquette, telles quelles. Une valeur illisible se laisse vide : elle ne s'invente pas. Le fichier contient ce que mange quelqu'un : il ne va pas dans le dépôt.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..') + '/'; for (const f of ['entendre', 'saisie']) (0, eval)(fs.readFileSync(R + f + '.js', 'utf8'));
const [, , entree, sortie] = process.argv; if (!entree || !sortie) { console.error('node outils/mes-aliments.cjs liste.json mes-aliments.txt'); process.exit(1); }
const L = JSON.parse(fs.readFileSync(entree, 'utf8')), docs = {}, maj = new Date().toISOString(); let faux = 0;
for (const x of L) {
  const r = Saisie.produit(Object.fromEntries(Object.entries(x).filter(([, v]) => v != null))); if (r.erreur) { faux++; console.error('✗ ' + (x.nom || '?') + ' : ' + r.erreur); continue; }
  const id = 'a-' + Saisie.plat((x.marque || '') + ' ' + x.nom).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); docs['produits/' + id] = { ...r.produit, maj };
  const p = r.produit; console.log('✓ ' + (p.marque ? p.marque + ' ' : '') + p.nom + ' : ' + p.G + ' g de glucides, ' + p.P + ' de protéines, ' + p.L + ' de lipides, ' + p.k + ' kcal ' + (p.par === 'unite' ? 'par unité' : 'pour 100 g' + (p.portion ? ', portion de ' + p.portion + ' g' : '')) + (p.alias ? ' ; « ' + p.alias.join(' », « ') + ' »' : ''));
}
if (faux) { console.error(faux + ' à corriger : rien n\'est écrit.'); process.exit(1); }
fs.writeFileSync(sortie, JSON.stringify({ fuel: 1, quand: maj, docs, importees: null })); console.log(Object.keys(docs).length + ' aliments dans ' + sortie);
