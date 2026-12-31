// Mode cuisine. La même vue s'affiche sur l'écran Cast (cast/index.html).
let partager = () => {}; // appelée à chaque changement : cast.js et ecran.js s'en servent pour rester synchronisés
let vueCuisine = null;   // la recette ouverte, son état, et de quoi recevoir un état venu de l'autre appareil

// ecran = { quitter, terminer } sur l'écran Cast, rien sur le site.
// Renvoie une fonction qui arrête tout quand on quitte la vue.
function demarrerCuisine(recette, ecran) {
  const id = recette.id, cle = 'cuisine-' + id;
  const arret = new AbortController(), ecoute = { signal: arret.signal };
  // etape 0 = préparation des ingrédients
  const etat = { etape: 0, coches: [], minuteurs: [], portions: recette.portions, ...lire(cle, {}) };
  const derniere = recette.etapes.length;
  const sauver = () => { ecrire(cle, etat); partager(recette, etat); };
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
      return avecNotes && noteDe(recette, recette.ingredients[i]) ? `<div class="avec-note">${coche}<button class="voir" data-note="${i}" aria-label="Voir la note">i</button></div>` : coche;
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
  const enMinutes = m => m < 60 ? m + (m > 1 ? ' minutes' : ' minute') : dureeCourte(m * 60);
  function regler(n) {
    if (!sansTemps.includes(n - 1)) return '';
    minutes[n] ??= Math.max(1, Math.round((cuissonSite || 600) / 60));
    return `<div class="regler"><button data-min="-1" aria-label="Une minute de moins">−</button><button class="lancer fort" id="partir" aria-label="Lancer le minuteur">${enMinutes(minutes[n])}</button><button data-min="1" aria-label="Une minute de plus">+</button></div>`;
  }
  // etat.liste = liste complète des ingrédients, ouverte par le bouton du haut
  function afficher() {
    const { etape: n, liste } = etat, tous = recette.ingredients.map((_, i) => i);
    const utiles = n && !liste ? ingredientsEtape(recette, n - 1) : [];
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
    const grand = innerWidth > 760, ingredients = !etat.etape || etat.liste, tele = document.documentElement.classList.contains('tele');
    let taille = ingredients ? (grand ? 34 : 22) : tele ? 58 : grand ? Math.max(54, Math.min(88, Math.round(innerHeight * .09))) : 39; // grand écran, grand texte
    const mini = tele ? 12 : ingredients ? 17 : 22; // une TV ne défile pas : tout doit tenir
    do t.style.fontSize = taille + 'px'; while ((t.scrollHeight > t.clientHeight || t.scrollWidth > t.clientWidth) && (taille -= 1) >= mini);
    if (!tele) return;
    const cote = $('#cote');
    let zoom = 1;
    do $('#utiles').style.zoom = zoom; while (cote.scrollHeight > cote.clientHeight && (zoom -= .05) > .4); // les minuteurs, eux, restent gros
  }

  // --- Navigation ---
  function aller(n) {
    if (n < 0 || n > derniere) return;
    const sens = n > etat.etape ? 1 : -1;
    etat.etape = n;
    etat.liste = false;
    sauver();
    afficher();
    glisser(sens);
  }
  // L'étape suivante arrive de la droite, la précédente de la gauche. Pas sur l'écran Cast, moins puissant.
  function glisser(sens) {
    if (ecran) return;
    ['#texte', '#images', '#utiles'].forEach(s => animer($(s), { transform: `translateX(${sens * 40}px)`, opacity: 0 }));
    const barre = document.querySelectorAll('#avance i')[etat.etape - 1];
    if (barre && sens > 0) animer(barre, { backgroundColor: 'var(--vide)' }, 400);
  }
  $('#precedent').onclick = () => aller(etat.etape - 1);
  $('#suivant').onclick = () => {
    if (etat.etape < derniere) return aller(etat.etape + 1);
    if (ecran) return ecran.terminer();
    partager(recette, null); // recette finie
    effacer('en-cours');
    effacer(cle);
    message = 'C’est prêt. Bonne dégustation.';
    location.hash = 'accueil';
  };
  $('#liste').onclick = () => { etat.liste = !etat.liste; sauver(); afficher(); if (!ecran) animer($('#texte'), { transform: 'translateY(16px)', opacity: 0 }); };
  $('#quitter').onclick = e => {
    if (ecran) return ecran.quitter();
    const caste = document.documentElement.classList.contains('caste'); // l'écran Cast continue et sonnera
    if (etat.minuteurs.length && !caste) confirmer(e.target, 'Quitter ? Rien ne sonnera', () => location.hash = 'accueil');
    else location.hash = 'recette-' + id;
  };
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
      $('#partir').textContent = enMinutes(minutes[etat.etape]);
    }
    if (e.target.closest('#partir')) lancer(minutes[etat.etape] * 60, 'Cuisson, étape ' + etat.etape);
    else if (duree) lancer(Number(duree.dataset.s), nommer(Number(duree.dataset.debut)));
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
    if (!ecran) animer($('#minuteurs').lastElementChild, { transform: 'scale(.9)', opacity: 0 });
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
    dessinerMinuteurs();
  }
  function dessinerMinuteurs() {
    $('#minuteurs').innerHTML = etat.minuteurs.map((m, i) => `<div class="minuteur ${reste(m) <= 0 ? 'sonne' : ''}">
      <div class="verre"><strong class="chiffres"></strong><span>${html(m.nom)}</span></div>
      <div>${boutons(m).map(([a, texte]) => `<button class="verre" data-a="${a}" data-i="${i}">${texte}</button>`).join('')}</div></div>`).join('');
    battre();
    miseEnPage();
  }
  function battre() {
    const finis = etat.minuteurs.filter(m => reste(m) <= 0).length;
    if (finis !== document.querySelectorAll('.sonne').length) return dessinerMinuteurs();
    document.querySelectorAll('.minuteur strong').forEach((el, i) => {
      const s = reste(etat.minuteurs[i]);
      el.textContent = s > 0 ? chrono(s) : 'Prêt';
      el.classList.toggle('long', s >= 3600);
    });
    if (finis) bip();
  }
  const tic = setInterval(battre, 1000);

  // --- Son : deux notes, sans fichier audio. Le navigateur exige un premier appui sur la page. ---
  let audio = ecran && new AudioContext();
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

  // État venu de l'autre appareil. Une simple coche ne redessine pas toute l'étape.
  function recevoir(nouveau) {
    const sens = nouveau.etape - etat.etape;
    const memeVue = nouveau.etape === etat.etape && !nouveau.liste === !etat.liste && nouveau.portions === etat.portions;
    Object.assign(etat, nouveau);
    ecrire(cle, etat);
    if (memeVue) document.querySelectorAll('.coche').forEach(c => c.setAttribute('aria-pressed', etat.coches.includes(Number(c.dataset.i))));
    else { afficher(); if (sens) glisser(Math.sign(sens)); }
    dessinerMinuteurs();
  }
  vueCuisine = { recette, etat, recevoir };

  afficher();
  dessinerMinuteurs();
  document.fonts.ready.then(ajusterTaille);

  return () => { vueCuisine = null; $('#note-cuisine').close(); arret.abort(); clearInterval(tic); audio?.close(); verrou?.release(); };
}
