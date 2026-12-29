// Est-ce bien arrivé dans Intervals ? L'appli relit ce qu'il a gardé après chaque envoi, le dit, et renvoie ce qui manque.
const B = require('./banc.cjs'), J = '2026-12-28', H = '2026-12-27', repas = (date, hm, g = 250) => ({ date, type: 'dejeuner', seance: null, hm, items: [{ src: 'ciqual', code: '9811', nom: 'Pâtes cuites', g, k: g * 1.672, G: g * 0.316, S: 1, P: g * 0.06, L: g * 0.008, F: 4, Na: 0, eau: 150 }], cree: 'x', maj: 'x' });
const t = async (p, s) => (await p.locator(s).allTextContents()).join(' ¦ ').replace(/\s+/g, ' ').trim(), propre = pb => pb.filter(x => !/Service Worker|status of 422/.test(x)); let ok = 0, ko = 0; const juge = (n, b, x) => { b ? ok++ : ko++; console.log((b ? 'ok ' : '✗ ') + n + (b ? '' : ' : ' + x)); };
const DOCS = { ['listes/repas/r-1']: repas(J, '12:30'), ['listes/repas/r-2']: repas(H, '12:30', 200), ['listes/jours/' + J]: { date: J, eau: { ml: 2500, tout: true } } }, PUT = j => j.filter(x => x[0] === 'PUT' && /wellness/.test(x[1])).length;
(async () => {
  await Promise.all([
    (async () => { // tout arrive, ressenti compris ; puis quelqu'un change un chiffre là-bas
      const M = B.monde(J), id = M.activites.find(a => a.type === 'Run' && a.start_date_local.startsWith(J)).id, { page, pb, journal, ctx } = await B.ouvrir({ appareil: 'iPhone 14', monde: M, docs: { ...DOCS, ['listes/seances/a' + id]: { genre: 'note', date: J, ressenti: 6 } } }); await page.waitForTimeout(6500);
      const e = await t(page, '.etat-envoi'); juge('le jour dit ce qu\'Intervals a gardé', /Relu dans Intervals : 418 kcal, 79 g de glucides, 2,5 L d'eau/.test(e), e); juge('un envoi par jour, pas plus', PUT(journal) === 2, PUT(journal));
      await page.evaluate(() => { location.hash = 'profil'; }); await page.waitForTimeout(500); const v = await t(page, '.verif li'); juge('le profil liste les jours et le ressenti', (v.match(/¦/g) || []).length === 2 && /ressenti 6/.test(v) && !/manque|pas arrivé/.test(v), v); await page.locator('.verif').scrollIntoViewIfNeeded(); await page.screenshot({ path: B.VUES + 'tel-arrive.png' }); juge('mise en page', !(await B.controle(page)).length, JSON.stringify(await B.controle(page)));
      M.bien.find(w => w.id === J).carbohydrates = 12; M.activites.find(a => a.id === id).icu_rpe = null; await page.click('[data-a=t-verifier]'); await page.waitForTimeout(1500); const b = await t(page, '#bulle span'), w = M.bien.find(x => x.id === J); juge('ce qui manquait est reparti', w.carbohydrates === 79 && M.activites.find(a => a.id === id).icu_rpe === 6 && /Tout est bien arrivé/.test(b), b + ' ' + JSON.stringify(w)); juge('pas d\'erreur', !propre(pb).length, propre(pb)); await ctx.close();
    })(),
    (async () => { // Intervals oublie l'eau sans rien dire
      const { page, pb, ctx } = await B.ouvrir({ appareil: 'Pixel 7', docs: DOCS, perd: ['hydrationVolume'] }); await page.waitForTimeout(6500); const e = await t(page, '.etat-envoi'); juge('l\'oubli se voit', /il manque l'eau dans Intervals/.test(e), e); juge('pas d\'erreur (oubli)', !propre(pb).length, propre(pb)); await ctx.close();
    })(),
    (async () => { // Intervals refuse l'eau : les totaux passent quand même, et l'appli ne ment pas
      const M = B.monde(J), { page, pb, ctx } = await B.ouvrir({ appareil: 'Pixel 7', monde: M, docs: DOCS, refuse: x => 'hydrationVolume' in x }); await page.waitForTimeout(6500); const e = await t(page, '.etat-envoi'), w = M.bien.find(x => x.id === J); juge('le refus se dit', /a refusé l'eau de ce jour. Le reste y est/.test(e), e); juge('les totaux passent sans l\'eau', w.kcalConsumed === 418 && w.hydrationVolume == null, JSON.stringify(w)); juge('pas d\'erreur (refus)', !propre(pb).length, propre(pb)); await ctx.close();
    })()
  ]); await B.fermer(); console.log(ok + ' sur ' + (ok + ko)); process.exit(ko ? 1 : 0);
})().catch(e => { console.error('ARRÊT', e.stack); process.exit(2); });
