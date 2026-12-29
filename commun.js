// Fonctions partagées par l'accueil et le mode cuisine
const $ = s => document.querySelector(s);
const html = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// --- Sauvegarde dans le navigateur (ou en mémoire si le stockage est bloqué) ---
const memoire = {};
function lire(cle, defaut) {
  try { return JSON.parse(memoire[cle] ?? localStorage.getItem(cle)) ?? defaut; } catch { return defaut; }
}
function ecrire(cle, valeur) {
  const texte = JSON.stringify(valeur);
  try { localStorage.setItem(cle, texte); delete memoire[cle]; } catch { memoire[cle] = texte; }
}
function effacer(cle) {
  delete memoire[cle];
  try { localStorage.removeItem(cle); } catch {}
}

const EXEMPLES = [
  { id: 'crepes', titre: 'Crêpes', portions: 4, exemple: true,
    ingredients: ['250 g de farine', '4 œufs', '50 cl de lait', '50 g de beurre', '2 c. à soupe de sucre', '1 pincée de sel'],
    etapes: ['Mélanger la farine, le sucre et le sel dans un grand saladier.',
      'Creuser un puits, ajouter les œufs et mélanger en partant du centre.',
      'Verser le lait petit à petit en fouettant, pour éviter les grumeaux.',
      'Faire fondre le beurre et l’ajouter à la pâte.',
      'Laisser reposer la pâte 30 minutes.',
      'Cuire chaque crêpe dans une poêle bien chaude, 1 minute de chaque côté environ.'] },
  { id: 'gratin', titre: 'Gratin dauphinois', portions: 6, exemple: true,
    photo: 'images/gratin-dauphinois.jpg',
    credit: { texte: 'Photo : Ludovic Péron, CC BY-SA 3.0, recadrée', lien: 'https://commons.wikimedia.org/wiki/File:Gratin_dauphinois.jpg' },
    ingredients: ['1,2 kg de pommes de terre', '50 cl de crème liquide entière', '25 cl de lait', '1 gousse d’ail', '20 g de beurre', '1 pincée de muscade', 'Sel et poivre'],
    etapes: ['Préchauffer le four à 160 °C. Frotter le plat avec l’ail, puis le beurrer.',
      'Éplucher les pommes de terre et les couper en rondelles de 3 mm, sans les rincer.',
      'Chauffer le lait et la crème avec la muscade, le sel et le poivre.',
      'Ranger les pommes de terre dans le plat et verser le mélange chaud dessus.',
      'Enfourner 1 h 15, jusqu’à ce qu’un couteau s’enfonce sans résistance.',
      'Laisser reposer 10 minutes avant de servir.'] },
  { id: 'carbonara', titre: 'Spaghetti alla carbonara', portions: 4, exemple: true,
    ingredients: ['400 g de spaghetti', '150 g de guanciale', '4 jaunes d’œufs', '1 œuf entier', '80 g de pecorino râpé', 'Poivre noir'],
    etapes: ['Porter une grande casserole d’eau salée à ébullition.',
      'Couper le guanciale en bâtonnets et le faire dorer à la poêle 8 minutes, sans matière grasse.',
      'Fouetter les jaunes, l’œuf entier et le pecorino. Poivrer généreusement.',
      'Cuire les spaghetti 9 minutes. Garder un verre d’eau de cuisson.',
      'Hors du feu, mélanger les spaghetti et le guanciale. Ajouter la crème d’œufs et un peu d’eau de cuisson, puis remuer vivement.'] }
];
const lireRecettes = () => lire('recettes', EXEMPLES);

// --- Durées : trouve « 30 minutes », « 1 h 15 », « 10 à 15 min » dans un texte ---
// Pour une fourchette, on garde la plus courte : mieux vaut vérifier trop tôt.
const DUREE = /(\d+)\s*h(?:eures?)?\s*(\d{1,2})(?:\s*min(?:utes?)?)?(?![\wà-ÿ])|(\d+)\s*min(?:utes?)?\s*([0-5]\d)(?:\s*s(?:ec(?:ondes?)?)?)?(?![\wà-ÿ]|\s*(?:k?g|[cdm]?l|min|°|%)\b)|(\d+(?:[.,]\d+)?)(?:\s*(?:à|-|–)\s*\d+(?:[.,]\d+)?)?\s*(heures?|h|minutes?|min|mn|secondes?|sec|s)(?![\wà-ÿ])/gi;
function trouverDurees(texte) {
  return [...texte.matchAll(DUREE)].map(m => {
    const unite = (m[6] || 'h')[0].toLowerCase();
    const s = m[1] ? m[1] * 3600 + m[2] * 60
      : m[3] ? m[3] * 60 + Number(m[4])
      : parseFloat(m[5].replace(',', '.')) * { h: 3600, m: 60, s: 1 }[unite];
    return { debut: m.index, texte: m[0], secondes: Math.round(s) };
  }).filter(d => d.secondes > 0);
}
const attente = etape => trouverDurees(etape).reduce((total, d) => total + d.secondes, 0);
function dureeCourte(s) {
  if (s < 60) return s + ' s';
  const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60);
  return h ? h + ' h' + (m ? ' ' + String(m).padStart(2, '0') : '') : m + ' min';
}

// --- Cuisson ou repos ? On regarde les mots de l'étape, sauf si l'utilisateur a corrigé. ---
const MOTS_REPOS = /repos|refroid|marin|frigo|refriger|au frais|congel|infus|tremp|gonfl|\blever\b|\bpousser\b/;
const typeEtape = (r, i) => r.types?.[i] || (MOTS_REPOS.test(simple(r.etapes[i])) ? 'repos' : 'cuisson');
const NOMS = { cuisson: 'Cuisson', repos: 'Repos' };

// Total par type, pour les cartes de l'accueil
function durees(r) {
  const total = { cuisson: 0, repos: 0 };
  r.etapes.forEach((e, i) => total[typeEtape(r, i)] += attente(e));
  return Object.keys(total).filter(t => total[t] >= 60)
    .map(t => `<span class="temps ${t}">${NOMS[t]} ${dureeCourte(total[t])}</span>`).join('');
}

// --- Avancement : plein = fait ou en cours ---
const avance = (n, total) => Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'plein' : ''}"></i>`).join('');

// --- Minuteurs : on garde l'heure de fin, donc recharger la page ne décale rien ---
const reste = m => m.pause ?? Math.max(0, (m.fin - Date.now()) / 1000);
function chrono(s) {
  s = Math.ceil(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = String(s % 60).padStart(2, '0');
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + sec;
}

// --- Fond de la page : photo du plat s'il y en a une, sinon les barres ---
function mettreFond(photo) {
  $('#page').classList.toggle('sur-photo', !!photo);
  $('#fond').innerHTML = photo
    ? `<div class="toile"><img src="${html(photo)}" alt=""><i></i></div><img class="nette" src="${html(photo)}" alt="">`
    : '<div class="toile"><div class="barres">' + '<i></i>'.repeat(9) + '</div></div>';
  const img = $('#fond .nette');
  if (img) img.onerror = () => mettreFond();
}

// --- Quantités : « 250 g de farine » x 2 = « 500 g de farine » ---
const FRACTIONS = { '½': .5, '¼': .25, '¾': .75 };
function nombre(t) {
  if (t.includes('/')) { const [a, b] = t.split('/'); return a / b; }
  const f = FRACTIONS[t.slice(-1)];
  return f ? Number(t.slice(0, -1)) + f : parseFloat(t.replace(',', '.'));
}
function joli(n) {
  const f = Object.keys(FRACTIONS).find(k => FRACTIONS[k] === n);
  return f || String(n >= 20 ? Math.round(n) : Math.round(n * 100) / 100).replace('.', ',');
}
function ajuster(ingredient, facteur) {
  if (facteur === 1) return ingredient;
  const N = '(\\d+/\\d+|\\d+[.,]\\d+|\\d+\\s*[½¼¾]|[½¼¾]|\\d+)';
  // ce qui se compte (œufs, gousses, pincées) est arrondi à la demie
  const sePese = /^[\d\s.,/½¼¾à–-]+(de )?(kg|g|mg|l|cl|ml|dl|litres?)\s/i.test(ingredient);
  const calcul = t => joli(sePese ? nombre(t) * facteur : Math.max(.5, Math.round(nombre(t) * facteur * 2) / 2));
  return ingredient.replace(new RegExp('^' + N + '(?:(\\s*(?:à|-|–)\\s*)' + N + ')?'), (_, a, lien, b) =>
    calcul(a) + (b ? lien + calcul(b) : ''));
}

// --- Quels ingrédients servent à cette étape ? On cherche leur nom dans le texte. ---
const simple = t => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const UNITES = /^[\d\s.,/½¼¾à–-]*(?:(?:kg|g|mg|l|cl|ml|dl|c\. ?a ?[sc]\w*\.?|cuilleres? a (?:soupe|cafe)|pincees?|gousses?|tranches?|sachets?|bottes?|brins?|verres?|feuilles?)\s+)?(?:de |d['’])?/;
const VIDES = ['petit', 'petite', 'gros', 'grosse', 'grand', 'grande', 'bon', 'bonne', 'beau', 'des', 'les', 'une', 'peu'];
function motsCles(ingredient) {
  return simple(ingredient).split(' et ').map(partie =>
    (partie.replace(UNITES, '').match(/[a-z]{3,}/g) || [])
      .filter(m => !VIDES.includes(m) && !VIDES.includes(m.replace(/s$/, '')))[0]
  ).filter(Boolean).map(m => m.replace(/[sx]$/, ''));
}
function sertDans(ingredient, etape) {
  return motsCles(ingredient).some(m => new RegExp('\\b' + m + '[sx]?\\b').test(simple(etape)));
}

// --- Thème clair / sombre ---
function appliquerMode(mode) {
  document.documentElement.dataset.mode = mode;
  document.querySelectorAll('#theme').forEach(b => b.textContent = mode === 'clair' ? 'Mode sombre' : 'Mode clair');
}
function changerMode() {
  const mode = document.documentElement.dataset.mode === 'clair' ? 'sombre' : 'clair';
  ecrire('mode', mode);
  appliquerMode(mode);
}
appliquerMode(lire('mode', 'sombre'));

// Bouton à deux appuis, pour éviter les erreurs
function confirmer(bouton, question, action) {
  if (bouton.annuler) { bouton.annuler(); return action(); }
  const avant = bouton.textContent;
  bouton.textContent = question;
  const minuterie = setTimeout(() => bouton.annuler(), 4000);
  bouton.annuler = () => {
    clearTimeout(minuterie);
    bouton.textContent = avant;
    delete bouton.annuler;
  };
}
