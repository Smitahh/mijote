// Page de présentation. 
const DEMO = {
  portions: 4,
  ingredients: ['250 g de farine', '4 œufs', '50 cl de lait', '1 pincée de sel'],
  etapes: ['Mélanger la farine, les œufs et le sel.', 'Verser le lait petit à petit en fouettant.', 'Laisser reposer 30 min.', 'Cuire 1 min de chaque côté.']
};
const CAST = BOUTON_CAST.match(/<svg.*<\/svg>/)[0];
const picto = d => `<svg class="picto" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

const ecranDemo = sorte => `<div class="appareil ${sorte}"><div class="mini"><div class="contenu"></div></div></div>`;

function decouvrir() {
  let n = 0, fin = 0, portions = 4, rayon = '';
  vue.innerHTML = `<div class="decouvrir">
    <section class="film">
      <div class="cadre">
        <div class="image"><canvas aria-hidden="true"></canvas>
          <div class="titres">
            <div class="plan actif"><h1>Tes recettes, sur l’écran de ta cuisine.</h1>
              <p>Un écran connecté, la TV ou le téléphone&nbsp;: tout avance ensemble.</p>
              <a class="bouton fort" href="#accueil" data-ajout>Ajouter une recette</a>
              <div class="compatibles"><p>Bientôt compatible avec les appareils Google Cast</p>
                <ul><li>${picto('<rect x="2.5" y="4.5" width="19" height="13" rx="1.6"/><path d="M8 20.5h8"/>')}Google TV</li><li>${CAST}Google Cast</li><li>${picto('<rect x="3" y="4.5" width="18" height="12" rx="2.6"/><path d="M7.5 16.5l-1 3h11l-1-3"/>')}Nest Hub</li></ul></div></div>
            <div class="plan"><h2>Une étape à la fois</h2><p>Le texte en grand, avec seulement les ingrédients du moment.</p></div>
            <div class="plan"><h2>Le téléphone pilote tout</h2><p>Tu touches « Suivant », tous les écrans avancent.</p></div>
            <div class="plan"><h2>Le minuteur est dans la recette</h2><p>Touche « 30 min » dans l’étape : le décompte s’affiche partout.</p></div>
          </div>
        </div>
        <ul class="bandeau">
          <li>${picto('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.8a4.5 4.5 0 1 0 0 6.4M6.5 11h6M6.5 13.5h6"/>')}Gratuit</li>
          <li>${picto('<path d="M4 10v4h3l7 4V6l-7 4zM17.5 9.5l4 5M21.5 9.5l-4 5"/>')}Sans pub</li>
          <li>${picto('<circle cx="12" cy="8.5" r="3.7"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0M4 4l16 16"/>')}Sans compte</li>
          <li>${picto('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>')}Tes recettes restent chez toi</li>
        </ul>
      </div>
    </section>

    <section class="ouverture">
      <div class="dire"><h2>Essaie, cet écran fonctionne</h2><p>Passe les étapes et lance le minuteur, comme en cuisine.</p></div>
      ${ecranDemo('hub')}
    </section>

    <section class="feuille">
      <div class="papier"><img src="images/feuille.webp" width="640" height="690" alt="Recette de crêpes écrite à la main sur une feuille pliée"></div>
      <div class="fiche-demo verre"><h3>Crêpes de mamie</h3>
        <ul>${DEMO.ingredients.map((i, k) => `<li>${k === 2 ? `<mark>${i}</mark>` : i}</li>`).join('')}</ul>
        <ol>${DEMO.etapes.map(e => `<li>${e}</li>`).join('')}</ol></div>
      <div class="dire"><h2>Une photo suffit</h2>
        <p>Carnet de famille, livre, capture d’écran : Mijote lit la page et remplit la fiche. Une ligne dont il doute est surlignée, tu vérifies avant d’enregistrer.</p></div>
    </section>

    <section class="par-lien">
      <div class="dire"><h2>Un lien aussi</h2>
        <p>Colle l’adresse d’une recette. Le nom, les ingrédients et les étapes arrivent chez toi. Les pubs et les longs récits restent sur le site.</p></div>
      <div class="tri verre" role="img" aria-label="Une page de recette dont seuls les ingrédients et les étapes sont gardés">
        <i class="pub"></i><i></i><i class="court"></i><b>${picto('<path d="M5 12.5l4.5 4.5L19 7.5"/>')}Ingrédients</b><i></i><i class="pub"></i><i class="court"></i><b>${picto('<path d="M5 12.5l4.5 4.5L19 7.5"/>')}Étapes</b><i></i></div>
    </section>

    <section class="duo">
      <div class="verre"><h2>Pour deux ou pour dix</h2><p>Change le nombre de parts, les quantités suivent.</p>
        <div class="parts"><button data-parts="-1" aria-label="Moins de parts">−</button><strong aria-live="polite"></strong><button data-parts="1" aria-label="Plus de parts">+</button></div>
        <ul class="quantites"></ul></div>
      <div class="verre"><h2>Rangées toutes seules</h2><p>Chaque recette trouve sa catégorie. Tu peux créer les tiennes.</p>
        <div class="rayons"></div><ul class="rangees"></ul></div>
    </section>

    <section class="cloture">
      <h2>À toi de cuisiner</h2>
      <a class="bouton fort" href="#accueil" data-ajout>Ajouter une recette</a>
      <p class="marques">Google TV, Google Cast et Nest Hub sont des marques de Google LLC. Mijote n’est pas affilié à Google.</p>
    </section></div>`;

  const total = DEMO.etapes.length, reste = () => Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  const horloge = () => { const s = reste(); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function dessiner(sens) {
    const etape = DEMO.etapes[n];
    const texte = html(etape).replace(/(\d+) min/, (t, m) => `<button class="temps" data-min="${m}" aria-label="Lancer ${t}">${t}</button>`);
    vue.querySelectorAll('.contenu').forEach(c => {
      c.innerHTML = `<div class="avancee">${DEMO.etapes.map((_, i) => `<i${i <= n ? ' class="fait"' : ''}></i>`).join('')}</div>
        <p class="etape">${texte}</p>
        <div class="droite">${fin ? `<div class="compte"><strong>${horloge()}</strong><button data-stop>Arrêter</button></div>` : ''}
          <ul>${ingredientsEtape(DEMO, n).map(i => `<li>${DEMO.ingredients[i]}</li>`).join('')}</ul></div>
        <div class="bas"><button data-pas="-1"${n ? '' : ' disabled'}>Précédent</button><span>Étape ${n + 1} sur ${total}</span><button class="fort" data-pas="1">${n < total - 1 ? 'Suivant' : 'Revoir'}</button></div>`;
      if (sens) animer(c.querySelector('.etape'), { transform: `translateX(${sens * 24}px)`, opacity: 0 });
    });
  }
  function quantites() {
    $('.parts strong').textContent = portions + (portions > 1 ? ' parts' : ' part');
    $('.quantites').innerHTML = DEMO.ingredients.slice(0, 3).map(i => `<li>${ajuster(i, portions / DEMO.portions)}</li>`).join('');
  }
  const RANGEES = [['Gratin dauphinois', 'Plats'], ['Tarte aux pommes', 'Desserts'], ['Soupe de courge', 'Entrées'], ['Poulet rôti', 'Plats'], ['Bûche', 'Noël'], ['Mousse au chocolat', 'Desserts']];
  function rayons() {
    $('.rayons').innerHTML = ['', 'Entrées', 'Plats', 'Desserts', 'Noël'].map(r => `<button data-rayon="${r}" aria-pressed="${r === rayon}">${r || 'Toutes'}</button>`).join('');
    $('.rangees').innerHTML = RANGEES.map(([nom, r]) => `<li${rayon && r !== rayon ? ' class="ailleurs"' : ''}>${nom}<small>${r}</small></li>`).join('');
  }

  $('.decouvrir').onclick = e => {
    const b = e.target.closest('button, [data-ajout]');
    if (!b) return;
    const d = b.dataset, ou = b.closest('.appareil');
    if ('ajout' in d) versAjout = true;
    else if (d.pas) {
      n = n + Number(d.pas) >= total ? 0 : n + Number(d.pas);
      dessiner(Number(d.pas));
      ou.querySelector(`[data-pas="${d.pas}"]:enabled, [data-pas="1"]`).focus({ preventScroll: true });
    } else if (d.min) { fin = Date.now() + d.min * 60000; dessiner(); ou.querySelector('[data-stop]').focus({ preventScroll: true }); }
    else if ('stop' in d) { fin = 0; dessiner(); }
    else if (d.parts) { portions = Math.min(12, Math.max(1, portions + Number(d.parts))); quantites(); }
    else if ('rayon' in d) { rayon = d.rayon; rayons(); $(`[data-rayon="${rayon}"]`).focus({ preventScroll: true }); }
  };
  const page = $('.decouvrir'), tic = setInterval(() => {
    if (!page.isConnected) return clearInterval(tic);
    if (fin && !reste()) { fin = 0; dessiner(); }
    page.querySelectorAll('.compte strong').forEach(s => s.textContent = horloge());
  }, 500);
  dessiner();
  quantites();
  rayons();
  lancerFilm($('.film'));
  // Les blocs s'animent une fois, quand on arrive dessus
  const veille = new IntersectionObserver(l => l.forEach(e => e.isIntersecting && (e.target.classList.add('vu'), veille.unobserve(e.target))), { threshold: .35 });
  if (!sansAnimation.matches) page.querySelectorAll('.feuille, .tri').forEach(s => { s.classList.add('attend'); veille.observe(s); });
}

// Le film 3D (film3d.js) : la caméra suit le défilement, les étapes s'enchaînent sur les trois écrans.
// Sans 3D, ou si l'appareil réduit les animations, l'image fixe et les textes restent.
async function lancerFilm(section) {
  const toile = section.querySelector('canvas'), titres = [...section.querySelectorAll('.plan')], html = document.documentElement;
  if (sansAnimation.matches) return section.classList.add('fixe');
  let film;
  const vueDe = (n, horloge, appui) => ({ recette: DEMO, n, utiles: ingredientsEtape(DEMO, n), horloge, appui });
  try {
    await Promise.all([500, 600].map(g => document.fonts.load(g + ' 20px Onest')));
    const { creerFilm } = await import('./film3d.js');
    if (!section.isConnected) return;
    film = creerFilm(toile, vueDe(0));
  } catch { return section.classList.add('fixe'); }

  let n = 0, suite = 2800, appui = false, montre = '0', avant = 0, x = 0, y = 0;
  section.onpointermove = e => { if (e.pointerType === 'mouse') { x = e.clientX / innerWidth * 2 - 1; y = e.clientY / innerHeight * 2 - 1; } };
  toile.addEventListener('webglcontextlost', () => section.isConnected && section.classList.add('fixe'));
  requestAnimationFrame(function image(ms) {
    if (!section.isConnected) { html.classList.remove('film-visible'); return film.detruire(); }
    requestAnimationFrame(image);
    const r = section.getBoundingClientRect(), visible = r.bottom > 0 && r.top < innerHeight;
    html.classList.toggle('film-visible', visible); // la soie du fond fait une pause
    if (!visible || ms - avant < 15) return;
    const sec = Math.min(.1, (ms - avant) / 1000), p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))), plan = p < .2 ? 0 : p < .55 ? 1 : p < .86 ? 2 : 3;
    avant = ms;
    titres.forEach((t, i) => t.classList.toggle('actif', i === plan));
    // une étape toutes les 3,4 s ; le bouton du téléphone s'enfonce juste avant
    suite -= sec * 1000;
    appui = suite < 260;
    if (suite < 0) { n = (n + 1) % DEMO.etapes.length; suite = 3400; appui = false; }
    if (plan === 3) { n = 2; suite = 3400; appui = false; }
    const horloge = plan === 3 ? `29:${String(59 - Math.floor(ms / 1000) % 60).padStart(2, '0')}` : '', etat = [n, horloge, appui].join();
    if (etat !== montre) { montre = etat; film.montrer(vueDe(n, horloge, appui)); }
    film.avancer(p);
    film.viser(x, y);
    film.rendre(ms, sec);
    toile.classList.add('pret');
  });
}
