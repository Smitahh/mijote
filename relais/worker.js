// Relais de Mijote (Cloudflare Workers).
// Il lit la page d'une recette et renvoie seulement ses données de recette (format Schema.org), sa photo et sa description.
const SITE = 'https://smitahh.github.io'; // seul ce site peut utiliser le relais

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
      const garder = nom => ({ element(e) { infos[nom] ||= e.getAttribute('content'); } });
      await new HTMLRewriter().on('script[type^="application/ld+json"]', {
        element() { blocs.push(''); },
        text(morceau) { blocs[blocs.length - 1] += morceau.text; }
      }).on('meta[property="og:image"]', garder('image'))
        .on('meta[property="og:description"]', garder('description'))
        .transform(reponse).arrayBuffer();
      return repondre({ blocs, ...infos });
    } catch {
      return repondre({ erreur: 'site' });
    }
  }
};

function repondre(donnees) {
  return Response.json(donnees, { headers: { 'Access-Control-Allow-Origin': SITE, 'Vary': 'Origin' } });
}
