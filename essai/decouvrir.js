// Page de présentation. Les écrans dessinés dans la page sont de vraies démos : ils partagent la même étape et le même minuteur.
const DEMO = {
  portions: 4,
  ingredients: ['250 g de farine', '4 œufs', '50 cl de lait', '1 pincée de sel'],
  etapes: ['Mélanger la farine, les œufs et le sel.', 'Verser le lait petit à petit en fouettant.', 'Laisser reposer 30 min.', 'Cuire 1 min de chaque côté.']
};
const CAST = BOUTON_CAST.match(/<svg.*<\/svg>/)[0];
const picto = d => `<svg class="picto" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

// Un écran : « hub » (tactile), « tele » (rien à toucher) ou « tel »
const ecranDemo = (sorte, muet) => `<div class="appareil ${sorte}"${muet ? ' aria-hidden="true" inert' : ''}><div class="mini"><div class="contenu"></div></div></div>`;

function decouvrir() {
  let n = 0, fin = 0, portions = 4, rayon = '';
  vue.innerHTML = `<div class="decouvrir">
    <section class="ouverture">
      <h1>La recette, une étape à la fois.</h1>
      <p>Mijote garde l’essentiel de tes recettes et l’affiche en grand pendant que tu cuisines.</p>
      <a class="bouton fort" href="#accueil" data-ajout>Ajouter une recette</a>
      ${ecranDemo('hub')}
      <p class="legende">Cet écran fonctionne : passe les étapes, lance le minuteur.</p>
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

    <section class="caster-demo">
      <div class="dire"><h2>${CAST}Sur l’écran de ta cuisine</h2><span class="bientot">Bientôt</span>
        <p>Avec Google Cast, la recette s’affichera sur un Nest Hub, une TV ou un Chromecast. Le téléphone sert de télécommande et tout avance ensemble. Essaie avec le téléphone.</p></div>
      <div class="scene-cast">${ecranDemo('tele', true)}${ecranDemo('hub', true)}${ecranDemo('tel')}</div>
      <p class="marques">Google Cast, Chromecast et Nest Hub sont des marques de Google LLC. Mijote n’est pas affilié à Google.</p>
    </section>

    <section class="cloture">
      <ul>
        <li>${picto('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.8a4.5 4.5 0 1 0 0 6.4M6.5 11h6M6.5 13.5h6"/>')}Gratuit</li>
        <li>${picto('<circle cx="12" cy="8.5" r="3.7"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0M4 4l16 16"/>')}Sans compte</li>
        <li>${picto('<path d="M4 10v4h3l7 4V6l-7 4zM17.5 9.5l4 5M21.5 9.5l-4 5"/>')}Sans pub</li>
        <li>${picto('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>')}Tes recettes restent sur ton appareil</li>
      </ul>
      <a class="bouton fort" href="#accueil" data-ajout>Ajouter une recette</a>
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
}
