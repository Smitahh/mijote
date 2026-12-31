// Accueil, fiche recette et formulaire. L'adresse (#...) choisit la vue.
const vue = $('#vue');
let message = ''; // dit une fois sur l'accueil, à la fin d'une recette
let arreter; // arrête ce qui tourne dans la vue en cours (minuteurs, son)
appliquerMode(document.documentElement.dataset.mode); // écrit le texte du bouton
$('#theme').onclick = changerMode;

// Une recette dans une liste : petite photo si le site en a une, nom, temps total
const carte = r => `<li><a class="verre" href="#recette-${r.id}">
  ${r.photo ? `<img src="${html(r.photo)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
  <div><h3>${html(r.titre)}</h3><p>${tempsTotal(r) || `${r.etapes.length} étapes`}</p></div></a></li>`;

function accueil() {
  const recettes = lireRecettes();
  const r = recettes.find(r => r.id === lire('en-cours') && lire('cuisine-' + r.id));
  const etat = r && lire('cuisine-' + r.id);
  vue.innerHTML = `
    <div class="accueil">
      <div><h1>Qu’est-ce qu’on&nbsp;cuisine&nbsp;?</h1>
        <p class="accroche">Toutes tes recettes, sans le bruit.</p>
        <form class="lien verre" id="import"><label for="lien">Lien de la recette</label>
          <input id="lien" inputmode="url" autocomplete="off" placeholder="Colle un lien de recette" required><button class="fort">Ajouter</button></form>
        <p class="note" id="note" role="status">${message}</p>
        <div class="autres"><label class="bouton verre" id="photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h3.2L8.8 5h6.4l1.6 2.5H20a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5z"/><circle cx="12" cy="13" r="3.6"/></svg>Lire une photo<input type="file" accept="image/*,android/allowCamera" multiple></label>
          <a class="main" href="#nouvelle">Écrire à la main</a></div></div>
      ${r ? `<section class="encours verre">
        <span>En cours, ${etat.etape ? `étape ${etat.etape} sur ${r.etapes.length}` : 'préparation'}</span>
        <h2>${html(r.titre)}</h2>
        <div class="ligne">${etat.minuteurs.length ? '<b class="chiffres" id="chrono"></b>' : ''}<a class="bouton" href="#cuisine-${r.id}">Reprendre</a></div>
        <div class="avance" aria-hidden="true">${avance(etat.etape, r.etapes.length)}</div>
      </section>` : ''}
    </div>
    ${recettes.length ? `<div class="tete"><h2>Ajoutées récemment</h2>${recettes.length > 3 ? `<a href="#recettes">Tout voir (${recettes.length})</a>` : ''}</div>
      <ul class="recettes">${recettes.slice(0, 3).map(carte).join('')}</ul>`
    : '<p class="doux">Tes recettes apparaîtront ici. Colle un premier lien pour commencer.</p>'}`;

  message = '';

  $('#import').onsubmit = async ev => {
    ev.preventDefault();
    const bouton = $('#import button'), note = $('#note');
    bouton.disabled = true;
    note.textContent = 'On garde l’essentiel…';
    try {
      const n = await importer($('#lien').value);
      const toutes = lireRecettes(), adresse = r => r.credit?.lien.replace(/^https?:\/\/(www\.)?|#.*$|\/$/g, '');
      const deja = toutes.find(r => adresse(r) === adresse(n));
      if (!deja) ecrire('recettes', [n, ...toutes]);
      location.hash = 'recette-' + (deja || n).id;
    } catch (e) {
      note.textContent = e.message;
      bouton.disabled = false;
    }
  };

  $('#photo input').onchange = async ev => {
    const champ = ev.target, note = $('#note');
    if (!champ.files.length) return;
    $('#photo').classList.add('occupe');
    champ.disabled = true;
    note.textContent = champ.files.length > 1 ? 'On lit tes photos, une vingtaine de secondes…' : 'On lit ta photo, une vingtaine de secondes…';
    try {
      const lue = await lirePhotos(champ.files);
      if (!note.isConnected) return; // parti sur une autre page entre-temps
      recetteLue = lue;
      effacer('brouillon-nouvelle');
      location.hash = 'nouvelle';
    } catch (e) {
      note.textContent = e.message;
      $('#photo').classList.remove('occupe');
      champ.disabled = false;
      champ.value = '';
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

// Toutes les recettes, avec une recherche dans les noms et les ingrédients
function mesRecettes() {
  const recettes = lireRecettes();
  vue.innerHTML = `
    <div class="tete page-tete"><h1>Mes recettes</h1>
      ${recettes.length ? '<input id="recherche" type="search" placeholder="Nom ou ingrédient" aria-label="Chercher une recette">' : ''}</div>
    <ul class="recettes" id="resultats"></ul>
    <p class="doux" id="vide" role="status"></p>`;
  const afficher = () => {
    const cherche = simple($('#recherche')?.value || '').split(/\s+/);
    const trouvees = recettes.filter(r => cherche.every(m => simple(r.titre + ' ' + r.ingredients.join(' ')).includes(m)));
    $('#resultats').innerHTML = trouvees.map(carte).join('');
    $('#vide').textContent = trouvees.length ? '' : recettes.length ? 'Aucune recette ne correspond.' : 'Aucune recette pour l’instant. Ajoute la première depuis l’accueil.';
  };
  if (recettes.length) $('#recherche').oninput = afficher;
  afficher();
}

// Temps total en grand, détail en dessous
function lignesTemps(r) {
  const t = temps(r);
  const detail = [t.preparation && dureeCourte(t.preparation) + ' de préparation', t.cuisson && dureeCourte(t.cuisson) + ' de cuisson', !t.enPlus && t.repos && dureeCourte(t.repos) + ' de repos'].filter(Boolean).join(', ');
  if (t.total) return `<p class="total">${tempsTotal(r)}${t.enPlus ? '' : ' au total'}</p>${detail ? `<p class="doux">${detail}</p>` : ''}${t.doute ? `<p class="doux">À vérifier : une étape demande à elle seule ${dureeCourte(t.doute)} de cuisson.</p>` : ''}`;
  return `<p class="doux">Temps total non indiqué.${detail ? ` D’après les étapes : ${detail}.` : ''}</p>`;
}

// Une étape, avec ses temps de cuisson et de repos à droite (dessous sur téléphone)
// sansTemps : l'étape cuit quelque chose sans dire combien de temps. S'il n'y en a qu'une, c'est le temps de cuisson du site.
function ligneEtape(etape, precedente, n, sansTemps, secondes) {
  const b = [...(sansTemps ? [{ type: 'cuisson', secondes }] : []), ...blocs(etape, precedente)];
  return `<li><b class="${b[0]?.type || ''}">${n}</b><span>${html(etape)}</span>${b.length ? `<div>${b.map(({ type, secondes: s }) => `<em class="${type}">${NOMS[type]}${s ? ' ' + dureeCourte(s) : ''}</em>`).join('')}</div>` : ''}</li>`;
}

// Un titre dans les notes : ligne courte qui finit par « : » ou écrite en majuscules
const titreNote = n => n.length < 60 && !n.startsWith('*') && (/:$/.test(n) || /[A-ZÀ-Ý]{3}/.test(n) && n === n.toUpperCase());

function fiche(r) {
  let portions = lire('cuisine-' + r.id)?.portions || r.portions;
  const sansTemps = cuissonsSansTemps(r);
  vue.innerHTML = `
    <section class="titre verre">
      <div class="intro">
        ${r.photo ? `<img src="${html(r.photo)}" alt="" onerror="this.remove()">` : ''}
        <div><h1>${html(r.titre)}</h1>
          ${r.description ? `<p class="description">${html(r.description)}</p>` : ''}
          ${lignesTemps(r)}
          <div class="actions"><button class="fort" id="cuisiner">Cuisiner</button><a class="bouton" href="#modifier-${r.id}">Modifier</a>${BOUTON_CAST}</div></div>
      </div>
    </section>
    <div class="colonnes">
      <section class="verre"><div class="tete"><h2>Ingrédients</h2>
        <div class="portions"><button id="moins" aria-label="Diminuer les quantités">−</button><b id="nb" aria-live="polite"></b><button id="plus" aria-label="Augmenter les quantités">+</button></div></div>
        <ul id="ingredients"></ul></section>
      <section class="verre"><div class="tete"><h2>Étapes</h2></div>
        <p class="doux" id="attention">Les quantités écrites dans les étapes restent celles de la recette d’origine.</p>
        <ol class="etapes">${r.etapes.map((e, i) => ligneEtape(e, r.etapes[i - 1], i + 1, sansTemps.includes(i), sansTemps.length === 1 && r.temps?.cuisson)).join('')}</ol></section>
    </div>
    ${r.notes ? `<section class="notes verre"><h2>Notes</h2><ul>${r.notes.map(n => `<li${titreNote(n) ? ' class="sous-titre"' : ''}>${html(n)}</li>`).join('')}</ul><button id="suite" hidden>Lire la suite</button></section>` : ''}
    ${r.credit ? `<p class="credit"><a href="${html(r.credit.lien)}">${html(r.credit.texte)}</a></p>` : ''}`;

  const notes = $('.notes ul');
  if (notes && notes.offsetHeight > 360) { // trop long : on replie
    notes.classList.add('court');
    $('#suite').hidden = false;
    $('#suite').onclick = () => {
      const court = notes.classList.toggle('court');
      $('#suite').textContent = court ? 'Lire la suite' : 'Réduire';
      if (court) $('.notes').scrollIntoView({ block: 'nearest' });
    };
  }

  const afficherPortions = () => {
    const mot = r.unite || 'portions';
    $('#nb').textContent = portions + ' ' + (portions > 1 ? mot.replace(/[^sx]$/, '$&s') : mot.replace(/s$/, ''));
    $('#moins').disabled = portions <= 1;
    $('#attention').hidden = portions === r.portions;
    $('#ingredients').innerHTML = r.ingredients.map(i => {
      const texte = html(ajuster(i, portions / r.portions)), note = noteDe(r, i);
      return `<li>${note ? `<details><summary>${texte}</summary><p>${html(note)}${portions !== r.portions ? ' ' + rappelNote(r) : ''}</p></details>` : texte}</li>`;
    }).join('');
  };
  $('#moins').onclick = () => { portions--; afficherPortions(); };
  $('#plus').onclick = () => { portions++; afficherPortions(); };
  $('#cuisiner').onclick = () => {
    ecrire('cuisine-' + r.id, { etape: 0, coches: [], minuteurs: [], ...lire('cuisine-' + r.id, {}), portions });
    location.hash = 'cuisine-' + r.id;
  };
  afficherPortions();
}

// lue = recette lue sur une photo, à vérifier avant de l'enregistrer
function formulaire(r, lue) {
  vue.innerHTML = `${lue ? `<div class="relecture"><div class="original verre" tabindex="0" aria-label="Ta photo">${lue.photos.map(p => `<img src="${p}" alt="Photo de la recette">`).join('')}</div>` : ''}<form class="verre fiche">
    <h1>${lue ? 'Relis avant d’enregistrer' : r ? 'Modifier la recette' : 'Ajouter une recette'}</h1>
    ${lue ? `<div class="verifier">${lue.doutes.length ? `<p>Lignes à vérifier sur la photo :</p><ul>${lue.doutes.map(d => `<li>${html(d)}</li>`).join('')}</ul>` : '<p>Compare surtout les quantités avec la photo.</p>'}</div>` : ''}
    <label for="f-titre">Nom</label><input id="f-titre" required>
    <label for="f-description">Description <small>facultatif</small></label><textarea id="f-description" rows="2"></textarea>
    <div class="duo"><div><label for="f-portions">Portions</label><input id="f-portions" type="number" min="1" max="50" required${lue ? ' placeholder="?"' : ''}></div>
      <div><label for="f-total">Temps total <small>en minutes, facultatif</small></label><input id="f-total" type="number" min="0"></div></div>
    <label for="f-ingredients">Ingrédients <small>un par ligne, par exemple « 250 g de farine »</small></label><textarea id="f-ingredients" rows="8" required></textarea>
    <label for="f-etapes">Étapes <small>une par ligne ; « Cuire 30 minutes » donnera un minuteur</small></label><textarea id="f-etapes" rows="10" required></textarea>
    <p id="erreur" role="alert"></p>
    <div class="actions"><button class="fort">Enregistrer</button><a class="bouton" id="annuler" href="#${r ? 'recette-' + r.id : 'accueil'}">Annuler</a>
    ${r ? '<button type="button" class="danger" id="supprimer">Supprimer</button>' : ''}</div></form>${lue ? '</div>' : ''}`;
  const base = r || lue?.recette;
  $('#f-titre').value = base?.titre || '';
  $('#f-portions').value = base?.portions || (lue ? '' : 4); // pas écrit sur la photo : on ne l'invente pas
  $('#f-description').value = base?.description || '';
  $('#f-total').value = Math.round((base && temps(base).total || 0) / 60) || '';
  $('#f-ingredients').value = base?.ingredients.join('\n') || '';
  $('#f-etapes').value = base?.etapes.join('\n') || '';
  // Brouillon : la saisie survit à un rechargement de la page
  const brouillon = 'brouillon-' + (r?.id || 'nouvelle'), champs = [...vue.querySelectorAll('input, textarea')];
  lire(brouillon, []).forEach((v, i) => champs[i].value = v);
  $('.fiche').oninput = () => ecrire(brouillon, champs.map(c => c.value));
  $('#annuler').onclick = () => effacer(brouillon);
  const lignes = id => $(id).value.split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);

  $('.fiche').onsubmit = ev => {
    ev.preventDefault();
    const n = { ...base, id: r?.id || Date.now().toString(36), titre: $('#f-titre').value.trim(), description: $('#f-description').value.trim(),
      temps: { ...base?.temps, total: $('#f-total').value * 60 }, portions: Number($('#f-portions').value), ingredients: lignes('#f-ingredients'), etapes: lignes('#f-etapes') };
    if (!n.titre || !n.ingredients.length || !n.etapes.length) return $('#erreur').textContent = 'Il faut un nom, au moins un ingrédient et une étape.';
    if (n.temps.total !== (base && temps(base).total || 0)) n.temps = { total: n.temps.total }; // total changé à la main : l'ancien détail ne colle plus
    if (r && n.etapes.length !== r.etapes.length) delete n.images; // les photos ne tomberaient plus sur les bonnes étapes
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
    location.hash = 'recettes';
  });
}

$('#cuisine header').insertAdjacentHTML('beforeend', BOUTON_CAST);

function router() {
  arreter?.();
  arreter = null;
  const [, action, id] = location.hash.match(/^#(\w+)-?(.*)$/) || [];
  const r = lireRecettes().find(x => x.id === id);
  const cuisine = action === 'cuisine' && r;
  $('#cuisine').hidden = !cuisine;
  $('#page').hidden = $('#fond').hidden = !!cuisine;
  $('#onglet').toggleAttribute('aria-current', action === 'recettes');
  if (cuisine) arreter = demarrerCuisine(r);
  else if (action === 'nouvelle') {
    formulaire(null, recetteLue);
    recetteLue = null; // la photo n'est pas gardée
  }
  else if (action === 'recettes') mesRecettes();
  else if (action === 'recette' && r) fiche(r);
  else if (action === 'modifier' && r) formulaire(r);
  else accueil();
  if (cuisine || action === 'recette' && r) preparerCast();
  scrollTo(0, 0);
}
addEventListener('hashchange', router);

ecrire('recettes', lireRecettes().filter(r => !r.exemple)); // enlève les anciennes recettes de test
router();
completer().then(change => change && /^(#accueil|#recettes|#recette-.*|)$/.test(location.hash) && !$('#lien')?.value && !$('#recherche')?.value && router());
