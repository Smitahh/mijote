// Relais de Mijote (Cloudflare Workers).
// Il lit la page d'une recette et renvoie seulement ses données de recette (format Schema.org), sa photo, sa description et ses notes.
const SITE = 'https://smitahh.github.io'; // seul ce site peut utiliser le relais

// Les notes ne sont pas dans les données : on les lit dans la page, seulement dans la zone prévue par les outils de fiche connus
// (Tasty Recipes, WP Recipe Maker, Mediavine Create, WPZOOM)
const NOTES = ['.tasty-recipes-notes', '.wprm-recipe-notes', '.mv-create-notes', '.recipe-card-notes'];

// Lecture d'une recette sur photo
const LECTEUR = '@cf/qwen/qwen3.8-27b', CONTROLE = '@cf/mistralai/mistral-small-3.1-24b-instruct';
const CONSIGNE = `Tu lis la photo d'une recette de cuisine, souvent écrite à la main, et tu la ranges en JSON. Plusieurs photos : ce sont les pages d'une même recette.
Règles :
- Recopie seulement ce qui est écrit. N'ajoute jamais une quantité, un temps, un nombre de portions, un ingrédient ou une étape absents de la photo.
- Écris en toutes lettres les abréviations et les signes : « gr » devient « g », « mn » devient « min », « 1H » devient « 1 h », « + facile » devient « plus facile », « beurre + sucre » devient « beurre et sucre ». Corrige l'orthographe.
- Un ingrédient par ligne, quantité d'abord. Une remarque sur un ingrédient va entre parenthèses à la fin de sa ligne.
- Une action par étape, dans l'ordre. Une flèche, un tiret ou un numéro commence une étape. Une phrase peut continuer à la ligne suivante. La cuisson est une étape.
- Garde les fourchettes de temps entières : « 20 min à 30 min ».
- Ignore ce qui est barré et ce qui se voit par transparence.
- Mot ou chiffre dont tu n'es pas sûr : écris ta meilleure lecture suivie de [?].
- « notes » : ce qui n'est ni ingrédient ni étape. Un prénom écrit près du titre est l'auteur : il va dans les notes, pas dans le titre.
- Si l'image ne contient pas de recette : {"recette":false}
Réponds seulement avec ce JSON, les temps en minutes, null si ce n'est pas écrit :
{"recette":true,"titre":"","portions":null,"preparation":null,"cuisson":null,"total":null,"ingredients":[],"etapes":[],"notes":[]}`;

export default {
  async fetch(requete, env) {
    if (requete.headers.get('Origin') !== SITE) return new Response('Accès refusé', { status: 403 });
    if (requete.method === 'POST') return lirePhotos(requete, env);

    let page;
    try {
      page = new URL(new URL(requete.url).searchParams.get('url'));
    } catch {
      return repondre({ erreur: 'lien' });
    }
    if (!/^https?:$/.test(page.protocol) || !page.hostname.includes('.')) return repondre({ erreur: 'lien' });

    try {
      const reponse = await fetch(page, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Mijote/1.0; +https://smitahh.github.io/mijote/)',
          'Accept': 'text/html',
          'Accept-Language': 'fr-FR,fr;q=0.9'
        },
        signal: AbortSignal.timeout(10000)
      });
      if (!reponse.ok) return repondre({ erreur: 'site', statut: reponse.status });

      const blocs = [], infos = {};
      let notes = '';
      const garder = nom => ({ element(e) { infos[nom] ||= e.getAttribute('content'); } });
      const lecteur = new HTMLRewriter().on('script[type^="application/ld+json"]', {
        element() { blocs.push(''); },
        text(morceau) { blocs[blocs.length - 1] += morceau.text; }
      }).on('meta[property="og:image"]', garder('image'))
        .on('meta[property="og:description"]', garder('description'));
      for (const zone of NOTES) {
        lecteur.on(zone, { text(morceau) { notes += morceau.text; } });
        for (const b of ['p', 'li', 'br', 'div', 'h2', 'h3', 'h4']) lecteur.on(zone + ' ' + b, { element() { notes += '\n'; } });
      }
      await lecteur.transform(reponse).arrayBuffer();
      return repondre({ blocs, notes, ...infos });
    } catch {
      return repondre({ erreur: 'site' });
    }
  }
};

// Deux modèles lisent la même photo : le site compare les deux pour repérer les doutes.
async function lirePhotos(requete, env) {
  const texte = await requete.text();
  if (texte.length > 6e6) return repondre({ erreur: 'taille' });
  let photos;
  try { ({ photos } = JSON.parse(texte)); } catch {}
  if (!Array.isArray(photos) || !photos.length || photos.length > 3 || !photos.every(p => String(p).startsWith('data:image/jpeg;base64,'))) return repondre({ erreur: 'photo' });
  const content = [{ type: 'text', text: CONSIGNE }, ...photos.map(url => ({ type: 'image_url', image_url: { url } }))];
  const lire = async (modele, options) => {
    const r = await env.AI.run(modele, { messages: [{ role: 'user', content }], temperature: 0, max_tokens: 3000, ...options });
    return r.response || r.choices[0].message.content;
  };
  const trop = s => new Promise((_, non) => setTimeout(() => non(Error('lent')), s * 1000));
  const essais = await Promise.allSettled([
    Promise.race([lire(LECTEUR, { chat_template_kwargs: { enable_thinking: false } }), trop(45)]),
    Promise.race([lire(CONTROLE), trop(20)])
  ]);
  const lectures = essais.filter(e => e.status === 'fulfilled' && e.value).map(e => typeof e.value === 'string' ? e.value : JSON.stringify(e.value));
  if (lectures.length) return repondre({ lectures });
  return repondre({ erreur: essais.some(e => /3036|daily free/.test(String(e.reason))) ? 'quota' : 'lecture' });
}

function repondre(donnees) {
  return Response.json(donnees, { headers: { 'Access-Control-Allow-Origin': SITE, 'Vary': 'Origin' } });
}
