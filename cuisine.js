// Mode cuisine. Cette vue servira aussi d'écran sur le Nest Hub.
// Renvoie une fonction qui arrête tout quand on quitte la vue.
function demarrerCuisine(recette) {
  const id = recette.id, cle = 'cuisine-' + id;
  const arret = new AbortController(), ecoute = { signal: arret.signal };
  // etape 0 = préparation des ingrédients
  const etat = { etape: 0, coches: [], minuteurs: [], portions: recette.portions, ...lire(cle, {}) };
  const derniere = recette.etapes.length;
  const sauver = () => ecrire(cle, etat);
  ecrire('en-cours', id);
  sauver();

  // --- Affichage ---
  // « crème liquide (Heavy Cream ou…) » : l'ingrédient en gros, la parenthèse de fin en petit dessous
  function ingredient(i) {
    const texte = ajuster(recette.ingredients[i], etat.portions / recette.portions);
    const [, nom, detail] = texte.match(/^(.+?)\s*\(([^()]+)\)\s*$/) || [, texte];
    return `<span><b>${html(nom)}</b>${detail ? `<small>${html(detail)}</small>` : ''}</span>`;
  }
  function coches(liste, avecNotes) {
    return '<div class="coches">' + liste.map(i => {
      const coche = `<button class="coche" data-i="${i}" aria-pressed="${etat.coches.includes(i)}"><i></i>${ingredient(i)}</button>`;
      return avecNotes && noteDe(recette, recette.ingredients[i]) ? `<div class="avec-note">${coche}<button class="voir" data-note="${i}">Voir la note</button></div>` : coche;
    }).join('') + '</div>';
  }
  function texteEtape(texte, precedente) {
    let sortie = '', fin = 0;
    for (const d of moments(texte, precedente).filter(d => d.chrono)) {
      sortie += html(texte.slice(fin, d.debut)) + `<button class="lancer fort" data-s="${d.secondes}" data-debut="${d.debut}" aria-label="Lancer un minuteur de ${html(d.texte)}">${html(d.texte)}</button>`;
      fin = d.debut + d.texte.length;
    }
    return '<p>' + sortie + html(texte.slice(fin)) + '</p>';
  }
  // Étape de cuisson sans temps : un minuteur à régler, qui part du temps de cuisson du site
  const sansTemps = cuissonsSansTemps(recette), minutes = {}, cuissonSite = recette.temps?.cuisson;
  function regler(n) {
    if (!sansTemps.includes(n - 1)) return '';
    minutes[n] ??= Math.max(1, Math.round((cuissonSite || 600) / 60));
    return `<div class="regler"><p>${cuissonSite ? `Temps non précisé dans l’étape. La recette annonce ${dureeCourte(cuissonSite)} de cuisson en tout.` : 'Temps non précisé dans la recette. Règle-le toi-même.'}</p>
      <button data-min="-1" aria-label="Une minute de moins">−</button><button class="fort" id="partir">Lancer ${dureeCourte(minutes[n] * 60)}</button><button data-min="1" aria-label="Une minute de plus">+</button></div>`;
  }
  let liste = false; // liste complète des ingrédients, ouverte par le bouton du haut
  function afficher() {
    const n = etat.etape, tous = recette.ingredients.map((_, i) => i);
    const utiles = n && !liste ? tous.filter(i => sertDans(recette.ingredients[i], recette.etapes[n - 1])) : [];
    $('#texte').innerHTML = n && !liste ? texteEtape(recette.etapes[n - 1], recette.etapes[n - 2]) + regler(n) : `<h1>${n ? 'Ingrédients' : 'Sors les ingrédients'}</h1>` + coches(tous, true);
    $('#texte').scrollTop = 0;
    $('#liste').hidden = !n; // à l'étape 0, la liste est déjà affichée
    $('#liste').textContent = liste ? 'Retour à l’étape' : 'Ingrédients';
    $('#utiles').innerHTML = coches(utiles);
    $('#utiles').hidden = !utiles.length;
    const photos = n && !liste ? recette.images?.[n - 1] || [] : [];
    $('#images').innerHTML = photos.map(u => `<img src="${html(u)}" alt="">`).join('');
    $('#images').className = 'n' + Math.min(photos.length, 3);
    document.querySelectorAll('#images img').forEach(i => i.onerror = () => { recette.images[n - 1] = photos.filter(u => u !== i.getAttribute('src')); afficher(); }); // photo disparue du site
    (photos.length ? $('#gauche') : $('#cote')).append($('#utiles')); // avec une photo, les ingrédients passent sous le texte
    recette.images?.[n]?.forEach(u => new Image().src = u); // prépare la suite
    $('#avance').innerHTML = avance(n, derniere);
    $('#position').textContent = n ? `Étape ${n} sur ${derniere}` : 'Préparation';
    $('#precedent').disabled = n === 0;
    miseEnPage();
  }
  function miseEnPage() {
    const nb = etat.minuteurs.length, photo = $('#images').hasChildNodes(), ingredients = !photo && !$('#utiles').hidden;
    $('#cote').hidden = !nb && !ingredients && !photo;
    $('#scene').classList.toggle('seule', !nb && !ingredients && !photo);
    $('#scene').classList.toggle('photo', photo);
    $('#cote').classList.toggle('serre', nb > 1 || nb > 0 && (ingredients || photo));
    const fin = etat.etape === derniere, occupe = fin && nb > 0;
    $('#suivant').textContent = occupe ? 'Minuteur en cours' : fin ? 'Terminer' : etat.etape ? 'Suivant' : 'Commencer';
    $('#suivant').disabled = occupe;
    ajusterTaille();
  }
  // Le texte (étape ou liste d'ingrédients) prend la plus grande taille qui tient à l'écran
  function ajusterTaille() {
    const t = $('#texte');
    t.style.fontSize = '';
    const grand = innerWidth > 760, ingredients = !etat.etape || liste;
    let taille = ingredients ? (grand ? 34 : 22) : grand ? Math.max(54, Math.min(88, Math.round(innerHeight * .09))) : 39; // grand écran, grand texte
    const mini = ingredients ? 17 : 22;
    do t.style.fontSize = taille + 'px'; while (t.scrollHeight > t.clientHeight && (taille -= 1) >= mini);
  }

  // --- Navigation ---
  function aller(n) {
    if (n < 0 || n > derniere) return;
    etat.etape = n;
    liste = false;
    sauver();
    afficher();
  }
  $('#precedent').onclick = () => aller(etat.etape - 1);
  $('#suivant').onclick = () => {
    if (etat.etape < derniere) return aller(etat.etape + 1);
    effacer('en-cours');
    effacer(cle);
    message = 'C’est prêt. Bonne dégustation.';
    location.hash = 'accueil';
  };
  $('#liste').onclick = () => { liste = !liste; afficher(); };
  $('#quitter').onclick = e => etat.minuteurs.length
    ? confirmer(e.target, 'Quitter ? Rien ne sonnera', () => location.hash = 'accueil')
    : location.hash = 'recette-' + id;
  addEventListener('keydown', e => {
    if ($('#note-cuisine').open) return;
    if (e.key === 'ArrowRight') aller(etat.etape + 1);
    if (e.key === 'ArrowLeft') aller(etat.etape - 1);
  }, ecoute);
  addEventListener('resize', ajusterTaille, ecoute);

  $('#scene').onclick = e => {
    const coche = e.target.closest('.coche'), duree = e.target.closest('.lancer'), action = e.target.closest('[data-a]'), note = e.target.closest('.voir'), min = e.target.closest('[data-min]');
    if (coche) {
      const i = Number(coche.dataset.i), deja = etat.coches.includes(i);
      etat.coches = deja ? etat.coches.filter(x => x !== i) : [...etat.coches, i];
      coche.setAttribute('aria-pressed', !deja);
      sauver();
    }
    if (min) {
      minutes[etat.etape] = Math.max(1, minutes[etat.etape] + Number(min.dataset.min));
      $('#partir').textContent = 'Lancer ' + dureeCourte(minutes[etat.etape] * 60);
    }
    if (e.target.closest('#partir')) lancer(minutes[etat.etape] * 60, 'Cuisson, étape ' + etat.etape);
    if (duree) lancer(Number(duree.dataset.s), nommer(Number(duree.dataset.debut)));
    if (note) {
      const i = Number(note.dataset.note), nom = recette.ingredients[i];
      $('#note-cuisine h2').textContent = ajuster(nom, etat.portions / recette.portions).replace(/\*+/g, '');
      $('#note-cuisine p').textContent = noteDe(recette, nom);
      $('#note-cuisine small').textContent = etat.portions !== recette.portions ? rappelNote(recette) : '';
      $('#note-cuisine').showModal();
    }
    if (action) agir(action.dataset.a, Number(action.dataset.i));
  };

  // --- Minuteurs ---
  // Nom = les mots juste avant la durée : « Laisser reposer la pâte 30 minutes » -> « Laisser reposer la pâte »
  function nommer(debut) {
    const avant = recette.etapes[etat.etape - 1].slice(0, debut).split(/[.!?,;:]\s|\set\s/).pop()
      .replace(/\s*(?:pendant|durant|environ|encore|pour|au moins|de|à)?\s*$/i, '').trim();
    if (avant.length > 3 && avant.length < 32) return avant[0].toUpperCase() + avant.slice(1);
    const { type } = moments(recette.etapes[etat.etape - 1], recette.etapes[etat.etape - 2]).find(d => d.debut === debut);
    return (NOMS[type] || 'Minuteur') + ', étape ' + etat.etape;
  }
  function lancer(s, nom) {
    const deja = etat.minuteurs.findIndex(m => m.nom === nom && m.total === s);
    if (deja >= 0 && reste(etat.minuteurs[deja]) > 0) return; // déjà lancé : on ignore le double appui
    if (deja >= 0) etat.minuteurs.splice(deja, 1);
    etat.minuteurs.push({ nom, total: s, fin: Date.now() + s * 1000 });
    changerMinuteurs();
  }
  function agir(action, i) {
    const m = etat.minuteurs[i], r = reste(m);
    if (action === 'stop') etat.minuteurs.splice(i, 1);
    if (action === 'plus') m.fin = Date.now() + (r + 60) * 1000;
    if (action === 'pause') m.pause = r;
    if (action === 'reprendre') { m.fin = Date.now() + m.pause * 1000; delete m.pause; }
    changerMinuteurs();
  }
  // Toujours deux boutons, selon l'état : en marche, en pause, terminé
  function boutons(m) {
    if (m.pause != null) return [['reprendre', 'Reprendre'], ['stop', 'Arrêter']];
    if (reste(m) <= 0) return [['plus', '+1 min'], ['stop', 'Arrêter']];
    return [['plus', '+1 min'], ['pause', 'Pause']];
  }
  function changerMinuteurs() {
    sauver();
    $('#minuteurs').innerHTML = etat.minuteurs.map((m, i) => `<div class="minuteur ${reste(m) <= 0 ? 'sonne' : ''}">
      <div class="verre"><strong class="chiffres"></strong><span>${html(m.nom)}</span></div>
      <div>${boutons(m).map(([a, texte]) => `<button class="verre" data-a="${a}" data-i="${i}">${texte}</button>`).join('')}</div></div>`).join('');
    battre();
    miseEnPage();
  }
  function battre() {
    const finis = etat.minuteurs.filter(m => reste(m) <= 0).length;
    if (finis !== document.querySelectorAll('.sonne').length) return changerMinuteurs();
    document.querySelectorAll('.minuteur strong').forEach((el, i) => {
      const s = reste(etat.minuteurs[i]);
      el.textContent = s > 0 ? chrono(s) : 'Prêt';
      el.classList.toggle('long', s >= 3600);
    });
    if (finis) bip();
  }
  const tic = setInterval(battre, 1000);

  // --- Son : deux notes, sans fichier audio. Le navigateur exige un premier appui sur la page. ---
  let audio;
  addEventListener('pointerdown', () => { audio ||= new AudioContext(); audio.resume(); }, ecoute);
  function bip() {
    if (audio?.state !== 'running') return;
    [880, 1175].forEach((note, i) => {
      const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + i * .2;
      o.frequency.value = note;
      v.gain.setValueAtTime(.4, t);
      v.gain.exponentialRampToValueAtTime(.001, t + .18);
      o.connect(v).connect(audio.destination);
      o.start(t);
      o.stop(t + .2);
    });
  }

  // --- Empêche l'écran du téléphone ou du PC de s'éteindre ---
  let verrou;
  const garderAllume = async () => {
    if (document.visibilityState !== 'visible') return;
    try { verrou = await navigator.wakeLock.request('screen'); } catch {}
    if (arret.signal.aborted) verrou?.release();
  };
  document.addEventListener('visibilitychange', garderAllume, ecoute);
  garderAllume();

  afficher();
  changerMinuteurs();
  document.fonts.ready.then(ajusterTaille);

  return () => { $('#note-cuisine').close(); arret.abort(); clearInterval(tic); audio?.close(); verrou?.release(); };
}
