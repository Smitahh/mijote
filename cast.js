// Caster vers un Nest Hub ou une TV : ce côté-ci est le site (télécommande), l'écran est dans ecran.js
const APPLI_CAST = ''; // identifiant donné par la console Google Cast. Vide = pas de bouton.
const CANAL = 'urn:x-cast:mijote';
const racine = document.documentElement.classList;
let session = null, castPret = false;

// Les horloges des deux appareils peuvent différer : on envoie le temps restant, pas l'heure de fin
const emballer = etat => ({ ...etat, minuteurs: etat.minuteurs.map(m => ({ ...m, fin: m.fin - Date.now() })) });
const deballer = etat => ({ ...etat, minuteurs: etat.minuteurs.map(m => ({ ...m, fin: m.fin + Date.now() })) });

// Charge l'outil de Google, seulement quand on ouvre une recette
function preparerCast() {
  if (!APPLI_CAST || castPret) return;
  castPret = true;
  window.__onGCastApiAvailable = ok => ok && brancher();
  const s = document.createElement('script');
  s.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
  document.head.append(s);
}

function brancher() {
  const contexte = cast.framework.CastContext.getInstance(), { CastState, SessionState, CastContextEventType: E } = cast.framework;
  const montrer = () => racine.toggle('cast', contexte.getCastState() !== CastState.NO_DEVICES_AVAILABLE);
  contexte.addEventListener(E.CAST_STATE_CHANGED, montrer);
  contexte.addEventListener(E.SESSION_STATE_CHANGED, ({ sessionState }) => {
    const debut = sessionState === SessionState.SESSION_STARTED, reprise = sessionState === SessionState.SESSION_RESUMED;
    if (debut || reprise) {
      session = contexte.getCurrentSession();
      session.addMessageListener(CANAL, (_, texte) => recu(JSON.parse(texte)));
      if (reprise) session.sendMessage(CANAL, { demande: true }).catch(() => {}); // page rechargée : l'écran a l'état le plus récent
      else if (vueCuisine) partager(vueCuisine.recette, vueCuisine.etat);
    }
    if (sessionState === SessionState.SESSION_ENDED) session = null;
    racine.toggle('caste', !!session);
  });
  contexte.setOptions({ receiverApplicationId: APPLI_CAST, autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
  montrer();

  addEventListener('click', e => {
    if (!e.target.closest('.caster')) return;
    const nouveau = !session;
    contexte.requestSession().then(() => {
      if (nouveau && location.hash.startsWith('#recette-')) $('#cuisiner').click(); // le téléphone devient la télécommande
    }, () => {}); // fenêtre fermée sans choisir
  });
}

// Envoie toute la recette à chaque fois : c'est léger, et l'écran ne peut pas se tromper de recette
partager = (recette, etat) => session?.sendMessage(CANAL, {
  recette: { ...recette, description: undefined, photo: undefined, credit: undefined },
  etat: etat && emballer(etat), mode: document.documentElement.dataset.mode,
}).catch(() => {});

function recu({ id, etat }) {
  const ouverte = vueCuisine?.recette.id === id;
  if (etat && ouverte) return vueCuisine.recevoir(deballer(etat));
  if (etat) return ecrire('cuisine-' + id, deballer(etat));
  effacer('en-cours'); // terminé depuis l'écran
  effacer('cuisine-' + id);
  if (ouverte) { message = 'C’est prêt. Bonne dégustation.'; location.hash = 'accueil'; }
}
