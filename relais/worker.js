// Relais de Mijote (Cloudflare Workers).
// Il lit la page d'une recette et renvoie seulement ses données de recette (format Schema.org), sa photo, sa description et ses notes.
const SITE = 'https://smitahh.github.io'; // seul ce site peut utiliser le relais

// Les notes ne sont pas dans les données : on les lit dans la page, seulement dans la zone prévue par les outils de fiche connus
// (Tasty Recipes, WP Recipe Maker, Mediavine Create, WPZOOM)
const NOTES = ['.tasty-recipes-notes', '.wprm-recipe-notes', '.mv-create-notes', '.recipe-card-notes'];

export default {
  async fetch(requete) {
    if (requete.headers.get('Origin') !== SITE) return new Response('Accès refusé', { status: 403 });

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

function repondre(donnees) {
  return Response.json(donnees, { headers: { 'Access-Control-Allow-Origin': SITE, 'Vary': 'Origin' } });
}
