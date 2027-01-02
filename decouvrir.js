// Page de présentation
const CAST = BOUTON_CAST.match(/<svg.*<\/svg>/)[0];
const picto = d => `<svg class="picto" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

function decouvrir() {
  vue.innerHTML = `<div class="decouvrir">
    <section class="ouverture">
      <div class="dire">
        <h1>Toutes tes recettes, sans le bruit.</h1>
        <p>Prêtes à cuisiner, du plan de travail jusqu’à l’écran.</p>
        <a class="bouton fort" href="#accueil" data-ajout>Ajouter une recette</a>
        <div class="compatibles"><p>Bientôt compatible avec les appareils Google Cast</p>
          <ul><li>${picto('<rect x="2.5" y="4.5" width="19" height="13" rx="1.6"/><path d="M8 20.5h8"/>')}Google TV</li><li>${CAST}Google Cast</li><li>${picto('<rect x="3" y="4.5" width="18" height="12" rx="2.6"/><path d="M7.5 16.5l-1 3h11l-1-3"/>')}Nest Hub</li></ul></div>
      </div>
      <div class="vitrine"><div class="plateau">
        <img src="images/cuisine.webp" width="1920" height="1080" alt="Mijote ouvert sur un ordinateur, un téléphone et un écran connecté, sur un plan de travail">
        ${[2, 3, 4].map(n => `<img class="diapo" src="images/etape-${n}.webp" alt="">`).join('')}
      </div></div>
    </section>

    <ul class="bandeau">
      <li>${picto('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.8a4.5 4.5 0 1 0 0 6.4M6.5 11h6M6.5 13.5h6"/>')}Gratuit</li>
      <li>${picto('<path d="M4 10v4h3l7 4V6l-7 4zM17.5 9.5l4 5M21.5 9.5l-4 5"/>')}Sans pub</li>
      <li>${picto('<circle cx="12" cy="8.5" r="3.7"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0M4 4l16 16"/>')}Compte facultatif</li>
      <li>${picto('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>')}Tes recettes restent privées</li>
    </ul>

    <section class="par-lien">
      <div class="dire"><h2>Colle un lien.<br>On garde l’essentiel.</h2>
        <p>Les ingrédients, les étapes et les temps. Rien d’autre.</p></div>
      <div class="import" role="img" aria-label="Un lien collé dans Mijote devient une recette claire">
        <div class="adresse verre"><span>https://…/cookies-au-chocolat</span><b>Ajouter</b></div>
        <div class="resultat verre"><img src="images/cookies.webp" width="990" height="549" alt="" loading="lazy">
          <div><h3>Cookies au chocolat</h3><p><b>41 min</b> au total</p><p>6 ingrédients, 5 étapes</p></div></div>
      </div>
    </section>

    <section class="feuille">
      <div class="papier"><img src="images/feuille.webp" width="640" height="690" alt="Recette de crêpes écrite à la main sur une feuille pliée" loading="lazy"></div>
      <div class="dire"><h2>Ou prends-la en photo.</h2>
        <p>Carnet de famille, livre, capture d’écran : Mijote lit la page et remplit la recette. Tu vérifies, tu enregistres.</p></div>
    </section>

    <section class="trio">
      ${[['ingredients', 'Sors les ingrédients.', 'Les quantités suivent le nombre de parts.'],
         ['pate', 'Une étape à la fois.', 'En grand, lisible depuis le plan de travail.'],
         ['cocotte', 'Laisse mijoter.', 'Le minuteur se lance depuis l’étape.']]
        .map(([img, titre, texte]) => `<article><img src="images/${img}.webp" width="990" height="549" alt="" loading="lazy"><h2>${titre}</h2><p>${texte}</p></article>`).join('')}
    </section>

    <section class="cloture">
      <h2>Qu’est-ce qu’on cuisine ?</h2>
      <a class="bouton fort" href="#accueil" data-ajout>Ajouter une recette</a>
    </section>
    <p class="marques">Google TV, Google Cast et Nest Hub sont des marques de Google LLC. Mijote n’est pas affilié à Google.</p></div>`;

  const page = $('.decouvrir');
  page.onclick = e => { if (e.target.closest('[data-ajout]')) versAjout = true; };
  if (sansAnimation.matches) return;

  // Les étapes avancent sur l'écran connecté
  const etapes = [...page.querySelectorAll('.diapo')];
  let n = 0;
  const tic = setInterval(() => {
    if (!page.isConnected) return clearInterval(tic);
    n = (n + 1) % 4;
    etapes.forEach((im, i) => im.classList.toggle('visible', i === n - 1));
  }, 3200);

  // Le lien devient une recette, la feuille est lue : une fois, quand on arrive dessus
  const veille = new IntersectionObserver(l => l.forEach(e => e.isIntersecting && (e.target.classList.add('vu'), veille.unobserve(e.target))), { threshold: .4 });
  page.querySelectorAll('.import, .papier').forEach(s => { s.classList.add('attend'); veille.observe(s); });
}
