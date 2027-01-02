// Comptes de Mijote (Cloudflare Workers + base D1, en Europe).
// La connexion se fait avec Google ; on ne garde que l'identifiant du compte, ses recettes et ses connexions.
const SITE = 'https://smitahh.github.io';
const CLIENT = '1017674602796-vsng1lak35scf92s89sfm76lsbdv5cil.apps.googleusercontent.com';
const AN = 365 * 24 * 3600;
const LOT = 10, MAX_RECETTES = 1000, MAX_TAILLE = 900000;

export default {
  async fetch(requete, env) {
    if (requete.headers.get('Origin') !== SITE || requete.method !== 'POST') return new Response('Accès refusé', { status: 403 });
    try {
      const d = await requete.json(), action = new URL(requete.url).pathname;
      if (action === '/connexion') return repondre(await connecter(env, d.credential));
      const empreinte = await empreindre(String(d.jeton));
      const session = await env.BASE.prepare('SELECT compte FROM connexions WHERE empreinte = ? AND expire > ?').bind(empreinte, maintenant()).first();
      if (!session) return repondre({ erreur: 'connexion' }, 401);
      if (action === '/synchro') return repondre(await synchroniser(env.BASE, session.compte, d));
      if (action === '/deconnexion') await env.BASE.prepare('DELETE FROM connexions WHERE empreinte = ?').bind(empreinte).run();
      else if (action === '/suppression') await env.BASE.batch(['recettes', 'connexions'].map(t => env.BASE.prepare('DELETE FROM ' + t + ' WHERE compte = ?').bind(session.compte)));
      else return repondre({ erreur: 'action' }, 404);
      return repondre({});
    } catch (e) {
      return repondre({ erreur: e.code || 'serveur' }, e.code === 'connexion' ? 401 : e.code ? 400 : 500);
    }
  }
};

const maintenant = () => Math.floor(Date.now() / 1000);
const refus = code => Object.assign(Error(code), { code });
const repondre = (donnees, status = 200) => Response.json(donnees, { status, headers: { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store' } });
const hexa = o => [...new Uint8Array(o)].map(x => x.toString(16).padStart(2, '0')).join('');
const empreindre = async t => hexa(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const octets = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// Vérifie le jeton signé par Google, puis ouvre une connexion d'un an
async function connecter(env, credential) {
  let compte;
  try {
    const [entete, corps, signature] = credential.split('.');
    const { kid, alg } = JSON.parse(new TextDecoder().decode(octets(entete)));
    const { keys } = await (await fetch(env.CLES || 'https://www.googleapis.com/oauth2/v3/certs', { cf: { cacheTtl: 3600 } })).json();
    const cle = await crypto.subtle.importKey('jwk', keys.find(k => k.kid === kid), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const signe = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cle, octets(signature), new TextEncoder().encode(entete + '.' + corps));
    const j = JSON.parse(new TextDecoder().decode(octets(corps)));
    if (alg === 'RS256' && signe && j.aud === CLIENT && /^(https:\/\/)?accounts\.google\.com$/.test(j.iss) && j.exp > maintenant()) compte = j.sub;
  } catch {}
  if (!compte) throw refus('connexion');
  const jeton = hexa(crypto.getRandomValues(new Uint8Array(32)));
  await env.BASE.batch([
    env.BASE.prepare('DELETE FROM connexions WHERE expire < ?').bind(maintenant()),
    env.BASE.prepare('INSERT INTO connexions (empreinte, compte, expire) VALUES (?, ?, ?)').bind(await empreindre(jeton), compte, maintenant() + AN)
  ]);
  return { jeton };
}

// Enregistre les recettes reçues (contenu null = supprimée), puis renvoie ce qui a changé depuis le dernier numéro connu.
// Chaque changement prend le numéro suivant du compte : pas besoin que les appareils soient à la même heure.
async function synchroniser(base, compte, { depuis, recettes = [] }) {
  if (!Number.isInteger(depuis) || !Array.isArray(recettes) || recettes.length > LOT) throw refus('demande');
  for (const { id, contenu } of recettes) {
    if (!/^[\w-]{1,40}$/.test(id) || contenu !== null && typeof contenu !== 'string') throw refus('demande');
    if (contenu?.length > MAX_TAILLE) throw refus('taille');
  }
  if (recettes.some(r => r.contenu)) {
    const { n } = await base.prepare('SELECT count(*) AS n FROM recettes WHERE compte = ? AND contenu IS NOT NULL').bind(compte).first();
    if (n + recettes.length > MAX_RECETTES) throw refus('limite');
  }
  if (recettes.length) await base.batch(recettes.map(r => base.prepare(
    'INSERT INTO recettes (compte, id, contenu, numero) VALUES (?1, ?2, ?3, (SELECT coalesce(max(numero), 0) + 1 FROM recettes WHERE compte = ?1)) ' +
    'ON CONFLICT (compte, id) DO UPDATE SET contenu = excluded.contenu, numero = excluded.numero').bind(compte, r.id, r.contenu)));
  const { results } = await base.prepare('SELECT id, contenu, numero FROM recettes WHERE compte = ? AND numero > ? ORDER BY numero LIMIT ?').bind(compte, depuis, LOT).all();
  return { recettes: results.map(({ id, contenu }) => ({ id, contenu })), depuis: results.at(-1)?.numero ?? depuis, suite: results.length === LOT };
}
