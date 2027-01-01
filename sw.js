/* sw.js : garde l'appli sur le téléphone pour qu'elle s'ouvre sans réseau. Fabriqué par outils/construire.py.
   Une version entière est téléchargée d'un coup, puis remplace l'ancienne quand l'athlète l'accepte ou rouvre l'appli.
   Les appels à Intervals et à Claude ne passent jamais par ici : rien de personnel n'est gardé dans cette réserve. */
const VERSION = 'd00d4259', NOM = 'fuel-' + VERSION, FICHIERS = ["./", "index.html", "style.css", "tel.css", "polices/polices.css", "manifest.webmanifest", "socle.js", "retours.js", "moteur.js", "boissons.js", "pesees.js", "nage.js", "coros.js", "assiettes.js", "calcul.js", "preuves.js", "graphes.js", "donnees.js", "intervals.js", "strava-tel.js", "ia.js", "scan.js", "vues.js", "jour.js", "exos.js", "exos-base.js", "strava.js", "muscu-dite.js", "muscu.js", "muscu-vues.js", "muscu-app.js", "entendre.js", "saisie.js", "roles.js", "habitudes.js", "oeil.js", "fusion.js", "journee.js", "noter.js", "nage-app.js", "pesees-app.js", "pendant.js", "transfert.js", "recit.js", "tel.js", "app.js", "courants.json", "produits.json", "aliments.json", "icones/apple-180.png", "icones/icone-192.png", "icones/icone-512.png", "icones/icone.svg", "icones/pleine-512.png", "polices/barlow-400.woff2", "polices/barlow-500.woff2", "polices/barlow-600.woff2", "polices/barlow-condensed-500.woff2", "polices/barlow-condensed-600.woff2", "polices/barlow-condensed-700.woff2"], PLUS_TARD = ['claude-sdk.js', 'tiers/zxing.js', 'tiers/zxing.wasm'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NOM); await Promise.all(FICHIERS.map(async f => { const r = await fetch(new Request(f + '?v=' + VERSION, { cache: 'reload' })); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); }));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('fuel-') && k !== NOM) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'prendre') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(NOM), chemin = u.pathname.slice(new URL('./', location).pathname.length) || './', r = await c.match(e.request.mode === 'navigate' && ['./', 'index.html'].includes(chemin) ? './' : chemin); if (r) return r;
    const n = await fetch(e.request); if (n.ok && PLUS_TARD.includes(chemin)) await c.put(chemin, n.clone()); return n;
  })());
});
