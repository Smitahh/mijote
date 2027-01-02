// Accueil, fiche recette et formulaire. L'adresse (#...) choisit la vue.
const vue = $('#vue');
let message = ''; // dit une fois sur l'accueil, à la fin d'une recette
let arreter; // arrête ce qui tourne dans la vue en cours (minuteurs, son)
appliquerMode(document.documentElement.dataset.mode); // écrit le texte du bouton
$('#theme').onclick = $('#mode').onclick = changerMode;
$('#menu div').addEventListener('click', e => e.target.closest('a') && ($('#menu').open = false));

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
  if (versAjout) { // montre où ajouter ; sur téléphone, sans ouvrir le clavier qui cacherait « Lire une photo »
    versAjout = false;
    $('#import').classList.add('appel');
    if (matchMedia('(hover: hover)').matches) $('#lien').focus({ preventScroll: true });
  }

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
    note.textContent = champ.files.length > 1 ? 'Lecture des photos…' : 'Lecture de la photo…';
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

// --- Catégories dans une liste déroulante, avec « Nouvelle catégorie… » à la fin ---
const optionsCategorie = choisie => toutesCategories().map(c => `<option${c === choisie ? ' selected' : ''}>${html(c)}</option>`).join('') + '<option value="+">Nouvelle catégorie…</option>';

// Renvoie la catégorie choisie, ou rien si on annule la création
async function lireCategorie(select, avant) {
  if (select.value !== '+') return select.value;
  const boite = $('#nouvelle-categorie'), champ = boite.querySelector('input');
  champ.value = boite.returnValue = '';
  boite.showModal();
  await new Promise(fin => boite.addEventListener('close', fin, { once: true }));
  let nom = boite.returnValue === 'creer' ? champ.value.trim().replace(/\s+/g, ' ') : '';
  nom = toutesCategories().find(c => simple(c) === simple(nom)) || nom.replace(/^./, l => l.toUpperCase()); // « desserts » : c'est Desserts
  if (nom && ![...select.options].some(o => o.value === nom)) select.add(new Option(nom, nom), select.options.length - 1);
  select.value = nom || avant;
  return nom;
}

let versAjout = false; // on arrive sur l'accueil par le bouton « Ajouter »
// Toutes les recettes : recherche, filtre par catégorie, menu sur chaque recette, sélection de plusieurs recettes
let filtre = ''; // gardé quand on ouvre une recette puis qu'on revient
function mesRecettes() {
  let recettes = lireRecettes(), selection = null; // en mode sélection : l'ensemble des recettes cochées
  vue.innerHTML = `
    <div class="tete page-tete"><h1>Mes recettes</h1>
      <a class="bouton fort" id="ajouter" href="#accueil">Ajouter</a>${recettes.length ? '<button id="selectionner">Sélectionner</button><input id="recherche" type="search" placeholder="Nom ou ingrédient" aria-label="Chercher une recette">' : ''}</div>
    <div class="filtres" id="filtres" role="group" aria-label="Catégories"></div>
    <ul class="recettes" id="resultats"></ul>
    <p class="doux" id="vide" role="status"></p>
    <div class="barre" id="barre" role="toolbar" aria-label="Actions sur la sélection" hidden>
      <b id="nombre" aria-live="polite"></b><button id="tout"></button>
      <select id="ranger" aria-label="Changer la catégorie"></select><button class="danger" id="jeter">Supprimer</button><button id="fermer" aria-label="Quitter la sélection">×</button></div>`;

  const menu = r => `<details class="menu" data-id="${r.id}">
      <summary aria-label="Options de ${html(r.titre)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></summary>
      <div><label>Catégorie<select>${optionsCategorie(categorie(r))}</select></label>
      <a href="#modifier-${r.id}">Modifier</a><button class="danger">Supprimer</button></div></details>`;

  const afficher = () => {
    recettes = lireRecettes();
    const cherche = simple($('#recherche')?.value || '').split(/\s+/);
    const presentes = toutesCategories().filter(c => recettes.some(r => categorie(r) === c));
    if (!presentes.includes(filtre)) filtre = '';
    $('#filtres').innerHTML = presentes.length > 1 ? ['', ...presentes].map(c => `<button data-c="${html(c)}" aria-pressed="${c === filtre}">${html(c || 'Toutes')} <span>${c ? recettes.filter(r => categorie(r) === c).length : recettes.length}</span></button>`).join('') : '';
    const trouvees = recettes.filter(r => (!filtre || categorie(r) === filtre) && cherche.every(m => simple(r.titre + ' ' + r.ingredients.join(' ')).includes(m)));
    $('#resultats').innerHTML = trouvees.map(r => selection
      ? carte(r).replace('<a ', `<a role="checkbox" data-id="${r.id}" `)
      : carte(r).replace('</li>', menu(r) + '</li>')).join('');
    $('#vide').textContent = trouvees.length ? '' : recettes.length ? 'Aucune recette ne correspond.' : 'Aucune recette pour l’instant. Ajoute la première depuis l’accueil.';
    if (selection) selection = new Set(trouvees.map(r => r.id).filter(id => selection.has(id))); // jamais d'action sur une recette qu'on ne voit pas
    cocher();
  };

  // Met à jour les coches et la barre sans redessiner la liste
  function cocher() {
    const cartes = [...document.querySelectorAll('#resultats [role=checkbox]')], n = selection?.size;
    cartes.forEach(c => c.setAttribute('aria-checked', selection.has(c.dataset.id)));
    $('#barre').hidden = !selection;
    $('#ajouter').hidden = !!selection;
    if ($('#selectionner')) {
      $('#selectionner').textContent = selection ? 'Terminer' : 'Sélectionner';
      $('#selectionner').hidden = !recettes.length;
    }
    if (!selection) return;
    $('#nombre').textContent = n + (n > 1 ? ' recettes' : ' recette');
    $('#tout').textContent = n && n === cartes.length ? 'Tout désélectionner' : 'Tout sélectionner';
    $('#tout').disabled = !cartes.length;
    $('#ranger').innerHTML = '<option value="" hidden>Catégorie</option>' + optionsCategorie();
    $('#ranger').disabled = $('#jeter').disabled = !n;
  }
  // Les cartes glissent vers leur nouvelle place au lieu de sauter
  function afficherEnGlissant() {
    const cle = a => a.getAttribute('href'), places = new Map([...document.querySelectorAll('#resultats a.verre')].map(a => [cle(a), a.getBoundingClientRect()]));
    afficher();
    document.querySelectorAll('#resultats li').forEach(li => {
      const a = li.querySelector('a.verre'), p = places.get(cle(a)), n = a.getBoundingClientRect();
      if (!p) animer(a, { transform: 'scale(.94)', opacity: 0 });
      else if (p.left !== n.left || p.top !== n.top) animer(li, { transform: `translate(${p.left - n.left}px,${p.top - n.top}px)` }, 320);
    });
  }
  const modeSelection = oui => { selection = oui ? new Set() : null; afficherEnGlissant(); };

  function ranger(ids, nom) {
    const avant = new Map(lireRecettes().filter(r => ids.has(r.id)).map(r => [r.id, r.categorie]));
    const donner = quoi => ecrire('recettes', lireRecettes().map(r => ids.has(r.id) ? { ...r, categorie: quoi(r.id) } : r));
    donner(() => nom);
    if (ids.size > 1) annoncer(`${ids.size} recettes dans ${nom}`, () => donner(id => avant.get(id)));
  }

  if (recettes.length) {
    $('#recherche').oninput = afficher;
    $('#selectionner').onclick = () => modeSelection(!selection);
  }
  $('#ajouter').onclick = () => versAjout = true;
  $('#filtres').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    filtre = b.dataset.c;
    afficherEnGlissant();
    document.querySelector('#filtres [aria-pressed=true]')?.focus();
  };
  $('#resultats').onchange = async e => {
    const id = e.target.closest('.menu').dataset.id, nom = await lireCategorie(e.target, categorie(recettes.find(r => r.id === id)));
    if (nom) ranger(new Set([id]), nom);
    if ($('#resultats')) afficherEnGlissant();
  };
  $('#resultats').onclick = e => {
    const c = e.target.closest('[role=checkbox]');
    if (c) {
      e.preventDefault();
      if (!selection.delete(c.dataset.id)) selection.add(c.dataset.id);
      cocher();
    } else if (e.target.closest('.menu .danger')) {
      supprimer(new Set([e.target.closest('.menu').dataset.id]));
      afficherEnGlissant();
    }
  };
  $('#resultats').onkeydown = e => { if (e.key === ' ' && e.target.matches('[role=checkbox]')) { e.preventDefault(); e.target.click(); } };
  $('#tout').onclick = () => {
    const ids = [...document.querySelectorAll('#resultats [role=checkbox]')].map(c => c.dataset.id);
    selection = new Set(selection.size === ids.length ? [] : ids);
    cocher();
  };
  $('#ranger').onchange = async e => {
    const nom = await lireCategorie(e.target, '');
    if (!nom) return;
    ranger(selection, nom);
    modeSelection(false);
  };
  $('#fermer').onclick = () => modeSelection(false);
  $('#jeter').onclick = () => { supprimer(selection); modeSelection(false); };
  afficher();
}

// Temps total en grand, détail en dessous
function lignesTemps(r) {
  const t = temps(r);
  const detail = [t.preparation && dureeCourte(t.preparation) + ' de préparation', t.cuisson && dureeCourte(t.cuisson) + ' de cuisson', !t.enPlus && t.repos && dureeCourte(t.repos) + ' de repos'].filter(Boolean).join(', ');
  if (t.total) return `<p class="total">${tempsTotal(r)}${t.enPlus ? '' : ' au total'}</p>${detail ? `<p class="doux">${detail}</p>` : ''}${t.doute ? `<p class="doux">À vérifier : une étape demande à elle seule ${dureeCourte(t.doute)} de cuisson.</p>` : ''}`;
  return detail ? `<p class="total">${detail}</p>` : '';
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
    <h1>${lue ? 'Vérifier la recette' : r ? 'Modifier la recette' : 'Ajouter une recette'}</h1>
    <label for="f-titre">Nom</label><input id="f-titre" required>
    <label for="f-description">Description <small>facultatif</small></label><textarea id="f-description" rows="2"></textarea>
    <label for="f-photo">Photo du plat <small>facultatif</small></label><div class="plat"><img alt="Photo du plat" hidden>
      <div><span class="bouton choisir"><span></span><input id="f-photo" type="file" accept="image/*,android/allowCamera"></span><button type="button" id="retirer">Retirer</button></div></div>
    <div class="duo"><div><label for="f-portions">Portions</label><input id="f-portions" type="number" min="1" max="50" required${lue ? ' placeholder="?"' : ''}></div>
      <div><label for="f-total">Temps total <small>en minutes, facultatif</small></label><input id="f-total" type="number" min="0"></div></div>
    <label for="f-ingredients">Ingrédients <small>${lue?.doutes.some(d => lue.recette.ingredients.includes(d)) ? 'lignes surlignées à vérifier' : 'un par ligne, par exemple « 250 g de farine »'}</small></label><div class="zone"><textarea id="f-ingredients" rows="8" required></textarea></div>
    <label for="f-etapes">Étapes <small>${lue?.doutes.some(d => lue.recette.etapes.includes(d)) ? 'lignes surlignées à vérifier' : 'une par ligne ; « Cuire 30 minutes » donnera un minuteur'}</small></label><div class="zone"><textarea id="f-etapes" rows="10" required></textarea></div>
    <label for="f-categorie">Catégorie</label><select id="f-categorie">${optionsCategorie((r || lue) && categorie(r || lue.recette))}</select>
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
  const brouillon = 'brouillon-' + (r?.id || 'nouvelle'), champs = [...vue.querySelectorAll('input:not([type=file]), textarea, select')];
  lire(brouillon, []).forEach((v, i) => {
    const c = champs[i];
    if (c?.matches('select') && ![...c.options].some(o => o.value === v)) c.add(new Option(v, v), c.options.length - 1); // catégorie créée dans le brouillon
    if (c) c.value = v;
  });
  let photo = base?.photo;
  const montrer = () => {
    const image = $('.plat img');
    image.hidden = !photo;
    if (photo) image.src = photo; else image.removeAttribute('src');
    $('#retirer').hidden = !photo;
    $('.choisir span').textContent = photo ? 'Changer' : 'Ajouter une photo';
  };
  $('.plat img').onerror = e => e.target.hidden = true; // injoignable : on ne l'efface pas pour autant
  $('#f-photo').onchange = async e => {
    const fichier = e.target.files[0];
    e.target.value = '';
    if (!fichier) return;
    $('#erreur').textContent = '';
    try { photo = await reduire(fichier, 1000, 'image/webp', .8); montrer(); } catch { $('#erreur').textContent = 'Image illisible. Formats acceptés : JPEG, PNG et WebP.'; $('#erreur').scrollIntoView({ block: 'center' }); }
  };
  $('#retirer').onclick = () => { photo = undefined; montrer(); $('#f-photo').focus(); };
  montrer();
  let choisie = $('#f-categorie').value;
  $('#f-categorie').onchange = async e => {
    choisie = await lireCategorie(e.target, choisie) || choisie;
    $('.fiche')?.oninput();
  };
  $('.fiche').oninput = () => { if ($('#f-categorie').value === '+') return; ecrire(brouillon, champs.map(c => c.value)); surligner(); };
  // Les lignes douteuses sont surlignées ; corriger la ligne enlève le surlignage
  const surligner = () => lue?.doutes.length && ['#f-ingredients', '#f-etapes'].forEach(id => {
    const zone = $(id).parentNode;
    if (!zone.querySelector('.fond')) { zone.classList.add('surlignee'); zone.insertAdjacentHTML('afterbegin', '<div class="fond" aria-hidden="true"></div>'); }
    zone.querySelector('.fond').innerHTML = $(id).value.split('\n').map(l => lue.doutes.includes(l) ? `<mark>${html(l)}</mark>` : html(l)).join('\n') + '\n';
  });
  surligner();
  $('#annuler').onclick = () => effacer(brouillon);
  const lignes = id => $(id).value.split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);

  $('.fiche').onsubmit = ev => {
    ev.preventDefault();
    const n = { ...base, id: r?.id || Date.now().toString(36), titre: $('#f-titre').value.trim(), description: $('#f-description').value.trim(),
      temps: { ...base?.temps, total: $('#f-total').value * 60 }, portions: Number($('#f-portions').value), categorie: $('#f-categorie').value, ingredients: lignes('#f-ingredients'), etapes: lignes('#f-etapes') };
    if (!n.titre || !n.ingredients.length || !n.etapes.length) return $('#erreur').textContent = 'Il faut un nom, au moins un ingrédient et une étape.';
    if (n.temps.total !== (base && temps(base).total || 0)) n.temps = { total: n.temps.total }; // total changé à la main : l'ancien détail ne colle plus
    if (r && n.etapes.length !== r.etapes.length) delete n.images; // les photos ne tomberaient plus sur les bonnes étapes
    if (photo !== base?.photo) {
      n.photo = photo;
      if (n.credit) n.credit = { ...n.credit, texte: n.credit.texte.replace('Recette et photo', 'Recette') }; // la photo ne vient plus du site
    }
    const autres = lireRecettes(), toutes = r ? autres.map(x => x.id === r.id ? n : x) : [n, ...autres];
    if (n.photo !== base?.photo) try { localStorage.setItem('place', JSON.stringify(toutes).slice(JSON.stringify(autres).length)); effacer('place'); } catch { return $('#erreur').textContent = 'Plus assez de place dans le navigateur pour cette photo.'; }
    ecrire('recettes', toutes);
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

// Un menu ouvert se ferme dès qu'on touche ailleurs
addEventListener('pointerdown', e => document.querySelectorAll('.menu[open]').forEach(m => m.contains(e.target) || (m.open = false)));
addEventListener('keydown', e => e.key === 'Escape' && document.querySelectorAll('.menu[open]').forEach(m => m.open = false));

// Message en bas de l'écran, avec quelques secondes pour annuler
let finAnnonce;
function annoncer(texte, annuler) {
  $('#annonce span').textContent = texte;
  $('#annonce').hidden = false;
  clearTimeout(finAnnonce);
  finAnnonce = setTimeout(() => $('#annonce').hidden = true, 7000);
  $('#annonce button').onclick = () => {
    annuler();
    $('#annonce').hidden = true;
    if (/^(#accueil|#recettes|)$/.test(location.hash)) { const y = scrollY; router(); scrollTo(0, y); }
  };
}

function supprimer(ids) {
  const avant = lireRecettes(), suivis = [...ids].map(id => ['cuisine-' + id, lire('cuisine-' + id)]);
  ecrire('recettes', avant.filter(r => !ids.has(r.id)));
  suivis.forEach(([cle]) => effacer(cle));
  annoncer(ids.size > 1 ? ids.size + ' recettes supprimées' : 'Recette supprimée', () => {
    const l = lireRecettes();
    avant.forEach((r, i) => ids.has(r.id) && l.splice(i, 0, r)); // chacune à sa place
    ecrire('recettes', l);
    suivis.forEach(([cle, etat]) => etat && ecrire(cle, etat));
  });
}

const CONTACT = '<a href="https://github.com/Smitahh/mijote/issues">la page du projet sur GitHub</a>';
const TEXTES = {
  mentions: `<h1>Mentions légales</h1>
    <h2>Éditeur</h2><p>Mijote est un site personnel, édité par un particulier à titre non professionnel. Contact : ${CONTACT}.</p>
    <h2>Hébergeur</h2><p>GitHub, Inc.<br>88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis<br>+1 877 448 4820</p>
    <h2>Recettes et photos</h2><p>Les recettes importées appartiennent à leurs auteurs. Le site d’origine est cité et lié sous chaque recette importée par un lien.</p>`,
  confidentialite: `<h1>Confidentialité</h1>
    <p>Mijote n’a ni publicité, ni mesure d’audience, ni cookie à lui.</p>
    <h2>Vos recettes</h2><p>Elles sont enregistrées dans votre navigateur, sur votre appareil. Sans compte, elles ne sont envoyées nulle part. Effacer les données du navigateur les supprime.</p>
    <h2>Compte (facultatif)</h2><p>Si vous vous connectez avec Google, vos recettes et leurs photos sont aussi enregistrées chez Cloudflare, dans une base située dans l’Union européenne, pour les retrouver sur vos autres appareils. Cette base contient vos recettes, l’identifiant de votre compte Google et vos connexions, valables un an. Google communique aussi votre nom, votre photo et votre adresse e-mail : Mijote ne les enregistre pas en ligne. L’adresse est seulement affichée sur la page Compte, et gardée dans votre navigateur.</p>
    <p>« Supprimer le compte » efface ces données en ligne. Cloudflare en conserve une sauvegarde technique pendant 7 jours. Le bouton de Google n’est chargé que sur la page Compte ; Google peut alors déposer ses propres cookies.</p>
    <h2>Ajouter un lien</h2><p>L’adresse de la page passe par un relais hébergé chez Cloudflare, qui lit la recette et vous la renvoie. Mijote ne garde ni l’adresse ni la recette.</p>
    <h2>Lire une photo</h2><p>La photo est envoyée à ce même relais, lue automatiquement par une intelligence artificielle de Cloudflare, puis oubliée : Mijote ne la garde pas. Cloudflare indique ne pas utiliser ces contenus pour entraîner des modèles.</p>
    <h2>Adresse IP</h2><p>Comme pour tout site, votre adresse IP est visible par les serveurs contactés : GitHub, qui l’enregistre pour des raisons de sécurité, Cloudflare, et les sites d’origine dont les photos sont affichées.</p>
    <h2>Questions</h2><p>Écrivez sur ${CONTACT}. Cette page est publique : n’y mettez rien de personnel.</p>`
};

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
  else if (action === 'decouvrir') decouvrir();
  else if (action === 'compte') pageCompte();
  else if (TEXTES[action]) vue.innerHTML = `<section class="legal verre">${TEXTES[action]}</section>`;
  else if (action === 'recette' && r) fiche(r);
  else if (action === 'modifier' && r) formulaire(r);
  else accueil();
  if (cuisine || action === 'recette' && r) preparerCast();
  scrollTo(0, 0);
}
// Navigation animée : fondu entre les pages, et la photo de la recette va de la liste à sa fiche (et retour)
let ici = location.hash, dejaAnime = false;
const positions = {}; // où on en était dans chaque liste
history.scrollRestoration = 'manual';
addEventListener('popstate', e => dejaAnime = e.hasUAVisualTransition); // le téléphone a déjà animé le retour
const idRecette = h => h.match(/^#recette-(.*)$/)?.[1];
function nommerPhoto(id) {
  document.querySelectorAll('.voyage').forEach(i => i.classList.remove('voyage'));
  const i = id && (document.querySelector('.titre .intro img') || document.querySelector(`.recettes a[href="#recette-${CSS.escape(id)}"] img`)), r = i?.getBoundingClientRect();
  if (r?.width && r.bottom > 0 && r.top < innerHeight) i.classList.add('voyage'); // seulement si on la voit
}
addEventListener('hashchange', () => {
  const avant = ici, id = idRecette(location.hash) || idRecette(avant);
  ici = location.hash;
  positions[avant] = scrollY;
  const changer = () => {
    router();
    if (idRecette(avant) && positions[ici] && /^#(accueil|recettes)$/.test(ici)) scrollTo(0, positions[ici]); // retour à la liste : au même endroit
  };
  if (dejaAnime) { dejaAnime = false; return changer(); }
  nommerPhoto(id);
  enchainer(() => { changer(); nommerPhoto(id); })?.then(() => nommerPhoto());
});

if (lireRecettes().some(r => r.exemple)) ecrire('recettes', lireRecettes().filter(r => !r.exemple)); // enlève les anciennes recettes de test
router();
synchroniser();
completer().then(change => change && /^(#accueil|#recettes|#recette-.*|)$/.test(location.hash) && !$('#lien')?.value && !$('#recherche')?.value && router());
