// Compte facultatif : connexion avec Google et synchronisation des recettes entre appareils.
// 'compte' = { jeton, email, depuis, premier, attente } ; attente = recettes changées ici et pas encore envoyées
const COMPTES = 'https://mijote-comptes.smitahh.workers.dev';
const CLIENT_GOOGLE = '1017674602796-vsng1lak35scf92s89sfm76lsbdv5cil.apps.googleusercontent.com';
const ERREURS = { connexion: 'Connexion expirée. Reconnecte-toi.', place: 'Plus assez de place dans ce navigateur pour recevoir toutes les recettes.',
  taille: 'Une recette est trop lourde pour être synchronisée.', limite: 'Limite de 1000 recettes atteinte.', reseau: 'Connexion impossible. Nouvel essai à la prochaine visite.' };
let etatSynchro = '', enCoursSynchro, aRefaire, minuterieSynchro;

async function appeler(action, donnees) {
  let r, d;
  try {
    r = await fetch(COMPTES + action, { method: 'POST', body: JSON.stringify(donnees) });
    d = await r.json();
  } catch { throw Error('reseau'); }
  if (!r.ok) throw Error(ERREURS[d.erreur] ? d.erreur : 'reseau');
  return d;
}

const contenu = r => JSON.stringify(r);
function mettreEnAttente(ids) {
  const c = lire('compte');
  if (!c || !ids.length) return;
  ids.forEach(id => c.attente[id] = Math.random()); // change à chaque modification : on sait si la recette a bougé pendant l'envoi
  ecrire('compte', c);
  clearTimeout(minuterieSynchro);
  minuterieSynchro = setTimeout(synchroniser, 800);
}
// Appelé par ecrire() à chaque changement de la liste : note ce qui est nouveau, modifié ou supprimé
function noter(avant, apres) {
  const a = new Map(avant.map(r => [r.id, contenu(r)])), b = new Map(apres.map(r => [r.id, contenu(r)]));
  mettreEnAttente([...new Set([...a.keys(), ...b.keys()])].filter(id => a.get(id) !== b.get(id)));
}

// Range ici les recettes reçues. Renvoie vrai si la liste a changé.
function recevoir(recues, premier) {
  const { attente } = lire('compte');
  let l = lireRecettes(), change = false;
  for (const { id, contenu: texte } of recues) {
    if (attente[id]) continue; // changée ici entre-temps : elle sera envoyée
    const i = l.findIndex(r => r.id === id);
    if (i >= 0 ? contenu(l[i]) === texte : texte === null) continue;
    change = true;
    if (texte === null) { l.splice(i, 1); effacer('cuisine-' + id); continue; }
    const r = JSON.parse(texte);
    if (i >= 0) { l[i] = r; effacer('cuisine-' + id); continue; }
    const cle = x => contenu([x.titre, x.ingredients, x.etapes]);
    if (premier) l = l.filter(x => cle(x) !== cle(r)); // déjà ajoutée sur les deux appareils : une seule suffit
    l.unshift(r);
  }
  if (change) {
    try { localStorage.setItem('recettes', JSON.stringify(l)); delete memoire.recettes; } catch { throw Error('place'); }
  }
  return change;
}

async function synchroniser() {
  if (!lire('compte')) return;
  if (enCoursSynchro) return aRefaire = true;
  enCoursSynchro = true;
  let change = false;
  dire('Synchronisation…');
  try {
    // Première fois : on reçoit d'abord tout ce que le compte contient déjà, puis on envoie le reste
    let c = lire('compte');
    if (c.premier) {
      const connues = new Set();
      for (let depuis = 0, suite = true; suite;) {
        const d = await appeler('/synchro', { jeton: c.jeton, depuis });
        if (lire('compte')?.jeton !== c.jeton) return;
        change = recevoir(d.recettes, true) || change;
        d.recettes.forEach(r => connues.add(r.id));
        ({ depuis, suite } = d);
        if (!suite) ecrire('compte', { ...lire('compte'), depuis, premier: false });
      }
      mettreEnAttente(lireRecettes().map(r => r.id).filter(id => !connues.has(id)).reverse());
    }
    for (let suite = true; suite;) {
      c = lire('compte');
      const parId = new Map(lireRecettes().map(r => [r.id, r]));
      let taille = 0;
      const ids = Object.keys(c.attente), lot = [];
      for (const id of ids) { // par petits paquets
        const texte = parId.has(id) ? contenu(parId.get(id)) : null;
        taille += texte?.length || 0;
        if (lot.length === 10 || lot.length && taille > 900000) break;
        lot.push({ id, contenu: texte });
      }
      const d = await appeler('/synchro', { jeton: c.jeton, depuis: c.depuis, recettes: lot });
      const n = lire('compte');
      if (n?.jeton !== c.jeton) return; // déconnecté entre-temps
      lot.forEach(({ id }) => n.attente[id] === c.attente[id] && delete n.attente[id]);
      ecrire('compte', n);
      change = recevoir(d.recettes) || change;
      ecrire('compte', { ...lire('compte'), depuis: d.depuis });
      suite = d.suite || lot.length < ids.length;
    }
    dire('Recettes synchronisées');
  } catch (e) {
    if (e.message === 'connexion') effacer('compte');
    dire(ERREURS[e.message] || ERREURS.reseau);
    if (!ERREURS[e.message]) console.error(e);
  } finally {
    enCoursSynchro = false;
    if (change) rafraichir();
    if (aRefaire) { aRefaire = false; synchroniser(); }
  }
}

// Une silhouette, ou l'initiale une fois connecté : en haut à droite sur ordinateur, dans le menu sur téléphone
function afficherCompte() {
  const c = lire('compte');
  document.querySelectorAll('.moi').forEach(m => m.innerHTML = c?.email ? html(c.email[0].toUpperCase()) : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.7"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/></svg>');
  $('#menu .moi').hidden = !c;
  $('#profil').ariaLabel = $('#profil').title = $('#menu a span').textContent = c ? 'Compte' : 'Se connecter';
}
afficherCompte();

function dire(texte) {
  afficherCompte();
  etatSynchro = texte;
  const p = $('#etat-synchro');
  if (p) p.textContent = texte;
  if (p && !lire('compte') && $('#deconnecter')) pageCompte();
}
// Montre les recettes reçues, sans déranger une saisie, un menu ouvert ou une sélection
function rafraichir() {
  if (!/^(#accueil|#recettes|#recette-.*|)$/.test(location.hash) || $('#lien')?.value || $('#recherche')?.value || $('.menu[open]') || $('#barre')?.hidden === false) return;
  const y = scrollY;
  router();
  scrollTo(0, y);
}

let chargementGoogle;
function chargerGoogle() { // seulement sur la page Compte
  return chargementGoogle ??= new Promise((oui, non) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = oui;
    s.onerror = () => { chargementGoogle = null; non(); };
    document.head.append(s);
  });
}

async function pageCompte() {
  afficherCompte();
  const c = lire('compte');
  vue.innerHTML = `<section class="legal compte verre"><h1>Compte</h1>${c ? `
    <p>Connecté : <b>${html(c.email)}</b></p><p id="etat-synchro" role="status">${html(etatSynchro)}</p>
    <div class="actions"><button id="deconnecter">Se déconnecter</button><button class="danger" id="supprimer-compte">Supprimer le compte</button></div>`
    : `<p>Retrouve tes recettes sur tous tes appareils.</p><div id="google"></div><p id="etat-synchro" role="status">${html(etatSynchro)}</p>
    <p class="doux">Facultatif. <a href="#confidentialite">Confidentialité</a></p>`}</section>`;
  if (c) {
    $('#deconnecter').onclick = () => {
      appeler('/deconnexion', { jeton: c.jeton }).catch(() => {});
      effacer('compte');
      etatSynchro = 'Déconnecté. Les recettes restent sur cet appareil.';
      pageCompte();
    };
    $('#supprimer-compte').onclick = e => confirmer(e.target, 'Supprimer les données en ligne ?', async () => {
      try { await appeler('/suppression', { jeton: c.jeton }); } catch (err) { return dire(ERREURS[err.message]); }
      effacer('compte');
      etatSynchro = 'Compte supprimé. Les recettes restent sur cet appareil.';
      pageCompte();
    });
    return;
  }
  try { await chargerGoogle(); } catch { return dire('Google est injoignable. Recharge la page.'); }
  if (!$('#google')) return; // page quittée entre-temps
  google.accounts.id.initialize({ client_id: CLIENT_GOOGLE, callback: async ({ credential }) => {
    dire('Connexion…');
    try {
      const { jeton } = await appeler('/connexion', { credential });
      const corps = Uint8Array.from(atob(credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0));
      ecrire('compte', { jeton, email: JSON.parse(new TextDecoder().decode(corps)).email || '', depuis: 0, premier: true, attente: {} }); // l'adresse reste sur cet appareil
    } catch { return dire('La connexion a échoué. Réessaie.'); }
    if (location.hash === '#compte') pageCompte();
    synchroniser();
  } });
  google.accounts.id.renderButton($('#google'), { theme: document.documentElement.dataset.mode === 'clair' ? 'outline' : 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'fr', width: 280 });
}

let derniereVisite = Date.now();
document.addEventListener('visibilitychange', () => { // retour sur Mijote : on récupère ce qui a été fait ailleurs
  if (document.hidden || Date.now() - derniereVisite < 20000) return;
  derniereVisite = Date.now();
  synchroniser();
});
