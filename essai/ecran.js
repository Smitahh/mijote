// L'écran Cast (Nest Hub ou TV). Il reçoit la recette du site et renvoie ce qu'on touche dessus.
const CANAL = 'urn:x-cast:mijote';
const contexte = cast.framework.CastReceiverContext.getInstance(), lecteur = contexte.getPlayerManager();
let arreter, recette, etat;

const emballer = e => ({ ...e, minuteurs: e.minuteurs.map(m => ({ ...m, fin: m.fin - Date.now() })) });
const deballer = e => ({ ...e, minuteurs: e.minuteurs.map(m => ({ ...m, fin: m.fin + Date.now() })) });
const envoyer = e => contexte.sendCustomMessage(CANAL, undefined, { id: recette.id, etat: e && emballer(e) });

contexte.addCustomMessageListener(CANAL, ({ data }) => {
  if (data.demande) return recette && envoyer(etat);
  appliquerMode(data.mode);
  if (!data.etat) return finir();
  const recu = deballer(data.etat);
  if (vueCuisine && recette.id === data.recette.id) return vueCuisine.recevoir(recu);
  arreter?.();
  recette = data.recette;
  ecrire('cuisine-' + recette.id, recu);
  partager = () => {};
  $('#attente').hidden = true;
  $('#cuisine').hidden = false;
  arreter = demarrerCuisine(recette, { quitter: () => contexte.stop(), terminer: () => { envoyer(null); finir(); } });
  etat = vueCuisine.etat;
  partager = (_, e) => envoyer(e);
  resterAllume();
});

function finir() {
  arreter?.();
  arreter = null;
  $('#cuisine').hidden = true;
  $('#attente').hidden = false;
  $('#attente p').textContent = 'C’est prêt. Bonne dégustation.';
  setTimeout(() => vueCuisine || contexte.stop(), 8000); // sauf si une autre recette est arrivée entre-temps
}

// Le Nest Hub repasse en photos environ 10 minutes après le dernier média : on recharge une image toutes les 9 minutes.
// Même méthode que Home Assistant.
let veille;
function resterAllume() {
  const { LoadRequestData, MediaInformation, GenericMediaMetadata } = cast.framework.messages;
  const demande = new LoadRequestData(), media = new MediaInformation();
  media.contentId = new URL('../icones/icone-512.png', location).href;
  media.contentType = 'image/png';
  media.streamType = 'NONE';
  media.metadata = new GenericMediaMetadata();
  media.metadata.title = recette.titre;
  Object.assign(demande, { autoplay: true, requestId: 0, media });
  lecteur.load(demande);
  clearTimeout(veille);
  veille = setTimeout(resterAllume, 9 * 60000);
}

// Une TV n'est pas tactile : pas de boutons, et tout est agrandi pour se lire de loin
contexte.addEventListener(cast.framework.system.EventType.READY, () => {
  if (contexte.getDeviceCapabilities()?.touch_input_supported) return;
  document.documentElement.classList.add('tele');
  const agrandir = () => $('#cuisine').style.zoom = innerHeight / 600;
  addEventListener('resize', agrandir);
  agrandir();
});

contexte.start({ disableIdleTimeout: true, customNamespaces: { [CANAL]: 'JSON' } });
