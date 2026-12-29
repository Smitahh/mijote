// Accueil, fiche recette et formulaire. L'adresse (#...) choisit la vue.
const vue = $('#vue');
let arreter; // arrête ce qui tourne dans la vue en cours (minuteurs, son)
appliquerMode(document.documentElement.dataset.mode); // écrit le texte du bouton
$('#theme').onclick = changerMode;

// Lien en haut à gauche : le logo sur l'accueil, un retour ailleurs
function lienHaut(retour) {
  const a = $('#accueil-lien');
  a.className = retour ? 'bouton verre' : 'logo';
  a.textContent = retour ? 'Mes recettes' : 'Mijote';
}

function accueil() {
  const recettes = lireRecettes();
  const r = recettes.find(r => r.id === lire('en-cours') && lire('cuisine-' + r.id));
  const etat = r && lire('cuisine-' + r.id);
  mettreFond();
  lienHaut(false);
  vue.innerHTML = `
    <div class="accueil">
      <div><h1>Qu’est-ce qu’on&nbsp;cuisine&nbsp;?</h1>
        <form class="lien verre" id="import"><label for="lien">Lien de la recette</label>
          <input id="lien" inputmode="url" autocomplete="off" placeholder="Lien d’une recette" required><button class="fort">Ajouter</button></form>
        <p class="note" id="note" role="status"></p>
        <a class="main" href="#nouvelle">Ou l’écrire à la main</a></div>
      ${r ? `<section class="encours verre">
        <span>En cours, ${etat.etape ? `étape ${etat.etape} sur ${r.etapes.length}` : 'préparation'}</span>
        <h2>${html(r.titre)}</h2>
        <div class="ligne">${etat.minuteurs.length ? '<b class="chiffres" id="chrono"></b>' : ''}<a class="bouton" href="#cuisine-${r.id}">Reprendre</a></div>
        <div class="avance" aria-hidden="true">${avance(etat.etape, r.etapes.length)}</div>
      </section>` : ''}
    </div>
    <ul class="recettes">${recettes.map(r => `<li><a class="verre" href="#recette-${r.id}">
      <h2>${html(r.titre)}</h2>
      <span class="durees">${durees(r) || `<span class="doux">${r.etapes.length} étapes</span>`}</span></a></li>`).join('')}</ul>
    ${recettes.length ? '' : '<p>Aucune recette pour l’instant. Ajoute la première.</p>'}`;

  $('#import').onsubmit = async ev => {
    ev.preventDefault();
    const bouton = $('#import button'), note = $('#note');
    bouton.disabled = true;
    note.textContent = 'Lecture de la page…';
    try {
      const n = await importer($('#lien').value);
      const toutes = lireRecettes(), deja = toutes.find(r => r.credit?.lien === n.credit.lien);
      if (!deja) ecrire('recettes', [n, ...toutes]);
      location.hash = 'recette-' + (deja || n).id;
    } catch (e) {
      note.textContent = e.message;
      bouton.disabled = false;
    }
  };

  if ($('#chrono')) {
    const battre = () => {
      const s = Math.min(...etat.minuteurs.map(reste)); // le minuteur qui finit en premier
      $('#chrono').textContent = s > 0 ? chrono(s) : 'Prêt';
    };
    battre();
    const tic = setInterval(battre, 1000);
    arreter = () => clearInterval(tic);
  }
}

// Étapes avec une durée : un bloc de couleur. Les autres : un rond, ou « 1 à 15 » s'il y en a beaucoup à la suite.
function deroule(r) {
  let sortie = '', ronds = [];
  const poser = () => {
    sortie += ronds.length > 4 ? `<li class="rond large">${ronds[0]} à ${ronds.at(-1)}</li>` : ronds.map(n => `<li class="rond">${n}</li>`).join('');
    ronds = [];
  };
  r.etapes.forEach((e, i) => {
    const s = attente(e), type = typeEtape(r, i);
    if (s < 60) return ronds.push(i + 1);
    poser();
    sortie += `<li style="flex-grow:${1 + Math.min(4, s / 900)}"><button class="temps ${type}" data-i="${i}" title="Cliquer pour passer en ${type === 'repos' ? 'cuisson' : 'repos'}"><span>${i + 1}</span>${NOMS[type]} ${dureeCourte(s)}</button></li>`;
  });
  poser();
  return sortie;
}

function fiche(r) {
  // même disposition avec ou sans photo : seul le fond change
  let portions = lire('cuisine-' + r.id)?.portions || r.portions;
  mettreFond(r.photo);
  lienHaut(true);
  vue.innerHTML = `
    <section class="titre verre">
      <div><h1>${html(r.titre)}</h1>
        <div class="actions"><a class="bouton" href="#modifier-${r.id}">Modifier</a><button class="fort" id="cuisiner">Cuisiner</button></div></div>
      <ol class="deroule" id="deroule" aria-label="Déroulé"></ol>
    </section>
    <div class="colonnes">
      <section class="verre"><div class="tete"><h2>Ingrédients</h2>
        <div class="portions"><button id="moins" aria-label="Une portion de moins">−</button><b id="nb" aria-live="polite"></b><button id="plus" aria-label="Une portion de plus">+</button></div></div>
        <ul id="ingredients"></ul></section>
      <section class="verre"><div class="tete"><h2>Étapes</h2></div>
        <p class="doux" id="attention">Les quantités écrites dans les étapes restent celles de la recette d’origine.</p>
        <ol class="etapes" id="etapes"></ol></section>
    </div>
    ${r.credit ? `<p class="credit"><a href="${html(r.credit.lien)}">${html(r.credit.texte)}</a></p>` : ''}`;

  const afficherEtapes = () => {
    $('#deroule').innerHTML = deroule(r);
    $('#etapes').innerHTML = r.etapes.map((e, i) => `<li><b class="${attente(e) >= 60 ? typeEtape(r, i) : ''}">${i + 1}</b><span>${html(e)}</span></li>`).join('');
  };
  const afficherPortions = () => {
    $('#nb').textContent = portions + (portions > 1 ? ' portions' : ' portion');
    $('#moins').disabled = portions <= 1;
    $('#attention').hidden = portions === r.portions;
    $('#ingredients').innerHTML = r.ingredients.map(i => `<li>${html(ajuster(i, portions / r.portions))}</li>`).join('');
  };
  $('#moins').onclick = () => { portions--; afficherPortions(); };
  $('#plus').onclick = () => { portions++; afficherPortions(); };
  // Corriger cuisson <-> repos si le site s'est trompé
  $('#deroule').onclick = e => {
    const b = e.target.closest('.temps');
    if (!b) return;
    const i = b.dataset.i;
    r.types = { ...r.types, [i]: typeEtape(r, i) === 'repos' ? 'cuisson' : 'repos' };
    ecrire('recettes', lireRecettes().map(x => x.id === r.id ? r : x));
    afficherEtapes();
  };
  $('#cuisiner').onclick = () => {
    ecrire('cuisine-' + r.id, { etape: 0, coches: [], minuteurs: [], ...lire('cuisine-' + r.id, {}), portions });
    location.hash = 'cuisine-' + r.id;
  };
  afficherEtapes();
  afficherPortions();
}

function formulaire(r) {
  mettreFond();
  lienHaut(true);
  vue.innerHTML = `<form class="verre fiche">
    <h1>${r ? 'Modifier la recette' : 'Ajouter une recette'}</h1>
    <label for="f-titre">Nom</label><input id="f-titre" required>
    <label for="f-portions">Portions</label><input id="f-portions" type="number" min="1" max="50" required>
    <label for="f-ingredients">Ingrédients <small>un par ligne, par exemple « 250 g de farine »</small></label><textarea id="f-ingredients" rows="8" required></textarea>
    <label for="f-etapes">Étapes <small>une par ligne ; « 30 minutes » deviendra un minuteur</small></label><textarea id="f-etapes" rows="10" required></textarea>
    <p id="erreur" role="alert"></p>
    <div class="actions"><button class="fort">Enregistrer</button><a class="bouton" id="annuler" href="#${r ? 'recette-' + r.id : 'accueil'}">Annuler</a>
    ${r ? '<button type="button" class="danger" id="supprimer">Supprimer</button>' : ''}</div></form>`;
  $('#f-titre').value = r?.titre || '';
  $('#f-portions').value = r?.portions || 4;
  $('#f-ingredients').value = r?.ingredients.join('\n') || '';
  $('#f-etapes').value = r?.etapes.join('\n') || '';
  // Brouillon : la saisie survit à un rechargement de la page
  const brouillon = 'brouillon-' + (r?.id || 'nouvelle'), champs = [...vue.querySelectorAll('input, textarea')];
  lire(brouillon, []).forEach((v, i) => champs[i].value = v);
  $('.fiche').oninput = () => ecrire(brouillon, champs.map(c => c.value));
  $('#annuler').onclick = () => effacer(brouillon);
  const lignes = id => $(id).value.split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);

  $('.fiche').onsubmit = ev => {
    ev.preventDefault();
    const n = { ...r, id: r?.id || Date.now().toString(36), titre: $('#f-titre').value.trim(), portions: Number($('#f-portions').value), ingredients: lignes('#f-ingredients'), etapes: lignes('#f-etapes') };
    if (!n.titre || !n.ingredients.length || !n.etapes.length) return $('#erreur').textContent = 'Il faut un nom, au moins un ingrédient et une étape.';
    if (r && n.etapes.length !== r.etapes.length) delete n.types; // les corrections ne correspondent plus
    const autres = lireRecettes();
    ecrire('recettes', r ? autres.map(x => x.id === r.id ? n : x) : [n, ...autres]);
    effacer(brouillon);
    if (r) effacer('cuisine-' + r.id); // la recette a changé, on repart de zéro
    location.hash = 'recette-' + n.id;
  };
  if (r) $('#supprimer').onclick = e => confirmer(e.target, 'Supprimer pour de bon ?', () => {
    ecrire('recettes', lireRecettes().filter(x => x.id !== r.id));
    effacer('cuisine-' + r.id);
    effacer(brouillon);
    location.hash = 'accueil';
  });
}

function router() {
  arreter?.();
  arreter = null;
  const [, action, id] = location.hash.match(/^#(\w+)-?(.*)$/) || [];
  const r = lireRecettes().find(x => x.id === id);
  const cuisine = action === 'cuisine' && r;
  $('#cuisine').hidden = !cuisine;
  $('#page').hidden = $('#fond').hidden = !!cuisine;
  if (cuisine) arreter = demarrerCuisine(r);
  else if (action === 'nouvelle') formulaire();
  else if (action === 'recette' && r) fiche(r);
  else if (action === 'modifier' && r) formulaire(r);
  else accueil();
  scrollTo(0, 0);
}
addEventListener('hashchange', router);
router();
