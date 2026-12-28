/* ia.js : Claude lit les photos et les phrases libres, avec la clé API de l'athlète, si l'athlète en a mis une.
   La clé reste sur le téléphone et ne part que vers api.anthropic.com. Sans clé, tout le reste de l'appli marche.
   Rend le même objet que la version Claude : { limits, json }. */
(function (racine) {
'use strict';
const S = racine.Socle, D = racine.Donnees;
/* Prix en dollars par million de jetons : entrée, écriture en réserve, lecture en réserve, sortie. Tarif public d'Anthropic, relevé le 10 décembre 2026. */
const MODELES = { 'claude-opus-5-6': { nom: 'Opus', prix: [4, 5, 0.2, 20], secours: true }, 'claude-haiku-5-5': { nom: 'Haiku', prix: [0.1, 0.125, 0.01, 0.5] } }, DEFAUT = 'claude-opus-5-6', COTE = 1400;
let reglage = null, client = null, compte = { mois: '', n: 0, d: 0 };

Object.assign(D.PANNES, { cle_ia: 'Claude refuse ta clé. Vérifie-la dans le Profil.', credit: 'Ton crédit Claude est épuisé. Recharge-le sur platform.claude.com, ou continue sans photo.', reseau: 'Pas de réseau : Claude ne peut pas lire. La photo reste sur ton téléphone.', surcharge: 'Claude est très demandé. Réessaie dans une minute.' });
const panne = (code, x) => Object.assign(new Error(code), { code, detail: String(x && x.message || '').slice(0, 300) });

/* Une photo de téléphone pèse plusieurs Mo : 1 400 points de côté suffisent pour reconnaître un plat ou lire une étiquette. */
async function reduire(blob, cote = COTE, qualite = 0.85) {
  let i; try { i = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { try { i = await createImageBitmap(blob); } catch { throw panne('image_rejected'); } }
  const k = Math.min(1, cote / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); if (i.close) i.close();
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', qualite)); if (!b) throw panne('image_rejected'); return b;
}
const base64 = b => new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1]); f.onerror = () => ko(panne('image_rejected')); f.readAsDataURL(b); });

const ouvrir = async cle => { const { Anthropic } = await import('./claude-sdk.js'); return { A: Anthropic, c: new Anthropic({ apiKey: cle, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 120000 }) }; };
function traduire(A, x) {
  if (x && x.code && !x.status) return x; const m = String(x && x.message || '');
  if (x instanceof A.APIUserAbortError) return panne('cancelled'); if (x instanceof A.AuthenticationError || x instanceof A.PermissionDeniedError) return panne('cle_ia', x); if (x instanceof A.RateLimitError) return panne('rate_limited', x);
  if (x instanceof A.APIConnectionError) return panne('reseau', x); if (x instanceof A.APIError && x.status >= 500) return panne('surcharge', x); if (/credit balance|billing/i.test(m)) return panne('credit', x); if (x instanceof A.BadRequestError && /image/i.test(m)) return panne('image_rejected', x); return panne('upstream_error', x);
}
/* Du texte au JSON, même si Claude ajoute un mot autour. */
function lireJson(t) { const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) throw panne(t.trim() ? 'invalid_json' : 'empty_completion'); try { return JSON.parse(t.slice(a, b + 1)); } catch { throw panne('invalid_json'); } }
function compter(m, modele) {
  const u = m.usage || {}, p = MODELES[modele].prix, d = ((u.input_tokens || 0) * p[0] + (u.cache_creation_input_tokens || 0) * p[1] + (u.cache_read_input_tokens || 0) * p[2] + (u.output_tokens || 0) * p[3]) / 1e6, mois = new Date().toISOString().slice(0, 7);
  if (compte.mois !== mois) compte = { mois, n: 0, d: 0 }; compte.n++; compte.d += d; S.ecrire('divers', 'ia-compte', compte).catch(() => {}); racine.dispatchEvent(new CustomEvent('ia-compte'));
}
async function demander(invite, { signal, images = [], onText, fixe } = {}) {
  const modele = reglage.modele; if (!client) client = await ouvrir(reglage.cle).catch(() => { throw panne('reseau'); }); const { A, c } = client, contenu = [];
  for (const b of images) contenu.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await base64(await reduire(b)) } }); contenu.push({ type: 'text', text: invite });
  const p = { model: modele, max_tokens: 16000, output_config: { effort: images.length ? 'medium' : 'low' }, ...(fixe ? { system: [{ type: 'text', text: fixe, cache_control: { type: 'ephemeral' } }] } : {}), messages: [{ role: 'user', content: contenu }] };
  /* Opus : si ses garde-fous refusent à tort, Anthropic repasse la demande à un autre modèle. */
  const lancer = secours => { const f = secours ? c.beta.messages.stream({ ...p, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, { signal }) : c.messages.stream(p, { signal }); if (onText) f.on('text', (_, t) => onText({ text: t })); return f.finalMessage(); };
  let m; try { try { m = await lancer(!!MODELES[modele].secours); } catch (x) { if (!(MODELES[modele].secours && x instanceof A.BadRequestError && /fallback|beta/i.test(x.message))) throw x; m = await lancer(false); } } catch (x) { throw traduire(A, x); }
  compter(m, modele); if (m.stop_reason === 'refusal') throw panne('refused'); return lireJson((m.content || []).filter(b => b.type === 'text').map(b => b.text).join(''));
}
const objet = { limits: async () => ({ images: { maxCount: 4, mediaTypes: ['image/jpeg', 'image/png', 'image/webp'] } }),
  json: async (invite, o = {}) => { try { return await demander(invite, o); } catch (x) { if (x.code !== 'invalid_json' || (o.signal && o.signal.aborted)) throw x; return demander(invite, o); } } }; // une réponse mal formée : un second essai, pas plus

async function charger() { try { const r = await S.lire('divers', 'cle-claude'); reglage = r && r.cle ? { cle: r.cle, modele: MODELES[r.modele] ? r.modele : DEFAUT } : null; compte = await S.lire('divers', 'ia-compte') || compte; } catch { reglage = null; } return reglage ? objet : null; }
/* Lister les modèles ne coûte rien : c'est la façon de vérifier une clé. */
async function relier(cle, modele) {
  cle = String(cle || '').replace(/[^\x21-\x7e]/g, ''); if (!/^sk-ant-/.test(cle)) return { ok: false, texte: 'Une clé Claude commence par « sk-ant- ».' }; let o; try { o = await ouvrir(cle); } catch { return { ok: false, texte: 'Le module de lecture n\'a pas pu être chargé. Vérifie ton réseau.' }; }
  try { await o.c.models.list({ limit: 1 }); } catch (x) { const e = traduire(o.A, x); return { ok: false, texte: e.code === 'cle_ia' ? 'Claude refuse cette clé. Copie-la à nouveau en entier.' : D.PANNES[e.code] || 'Claude n\'a pas répondu. Réessaie.' }; }
  client = o; reglage = { cle, modele: MODELES[modele] ? modele : DEFAUT }; await S.ecrire('divers', 'cle-claude', reglage); return { ok: true };
}
async function choisir(modele) { if (!reglage || !MODELES[modele]) return; reglage.modele = modele; await S.ecrire('divers', 'cle-claude', reglage); }
async function delier() { reglage = client = null; await S.effacer('divers', 'cle-claude'); }
S.brancherIA(charger);
racine.IA = { relier, delier, choisir, reduire, MODELES, reliee: () => !!reglage, modele: () => reglage && reglage.modele, compte: () => compte.mois === new Date().toISOString().slice(0, 7) ? compte : { mois: '', n: 0, d: 0 } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
