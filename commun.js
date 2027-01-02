// Fonctions partagées par l'accueil et le mode cuisine
const $ = s => document.querySelector(s);
const html = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// --- Animations : courtes, et aucune si l'appareil demande de les réduire ---
const sansAnimation = matchMedia('(prefers-reduced-motion: reduce)');
const animer = (el, depart, duration = 260) => sansAnimation.matches || el.animate([depart, {}], { duration, easing: 'cubic-bezier(.2,.8,.2,1)' });
// Fondu entre l'écran d'avant et celui d'après
function enchainer(changer) {
  if (!document.startViewTransition || sansAnimation.matches) return changer();
  const t = document.startViewTransition(changer);
  t.ready.catch(() => {}); // interrompu par une autre navigation : sans gravité
  return t.finished.catch(() => {});
}

// --- Sauvegarde dans le navigateur (ou en mémoire si le stockage est bloqué) ---
const memoire = {};
function lire(cle, defaut) {
  try { return JSON.parse(memoire[cle] ?? localStorage.getItem(cle)) ?? defaut; } catch { return defaut; }
}
function ecrire(cle, valeur) {
  const texte = JSON.stringify(valeur);
  const avant = cle === 'recettes' && lire('compte') && lireRecettes();
  try { localStorage.setItem(cle, texte); delete memoire[cle]; } catch { memoire[cle] = texte; }
  if (avant) noter(avant, valeur); // à synchroniser (compte.js)
}
function effacer(cle) {
  delete memoire[cle];
  try { localStorage.removeItem(cle); } catch {}
}

// Bouton Cast : visible seulement si un écran est disponible (cast.js)
const BOUTON_CAST = `<button class="caster" aria-label="Caster" title="Caster"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 18v3h3a3 3 0 0 0-3-3zm0-4v2a5 5 0 0 1 5 5h2a7 7 0 0 0-7-7zm0-4v2a9 9 0 0 1 9 9h2A11 11 0 0 0 1 10zm20-7H3a2 2 0 0 0-2 2v3h2V5h18v14h-7v2h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z"/><path class="plein" d="M5 7v1.6A13 13 0 0 1 13.4 17H19V7z"/></svg></button>`;

const lireRecettes = () => lire('recettes', []);

// --- Durées : trouve « 30 minutes », « 1 h 15 », « 10 à 15 min » dans un texte ---
// Pour une fourchette, on garde la plus courte : mieux vaut vérifier trop tôt.
const DUREE = /(\d+)\s*h(?:eures?)?\s*(\d{1,2})(?:\s*min(?:utes?)?)?(?![\wà-ÿ])|(\d+)\s*min(?:utes?)?\s*([0-5]\d)(?:\s*s(?:ec(?:ondes?)?)?)?(?![\wà-ÿ]|\s*(?:k?g|[cdm]?l|min|°|%)\b)|(\d+(?:[.,]\d+)?)(?:\s*(?:à|-|–|ou|(?<=entre \d+\s)et)\s*\d+(?:[.,]\d+)?)?\s*(heures?|h|minutes?|min|mn|secondes?|sec|s)(?![\wà-ÿ])|(?<![\wà-ÿ])(une heure|une demi-heure|un quart d['’]heure)(?![\wà-ÿ])/gi;
function trouverDurees(texte) {
  return [...texte.matchAll(DUREE)].map(m => {
    if (m[7]) return { debut: m.index, texte: m[0], secondes: /demi/i.test(m[0]) ? 1800 : /quart/i.test(m[0]) ? 900 : 3600 };
    const unite = (m[6] || 'h')[0].toLowerCase();
    const s = m[1] ? m[1] * 3600 + m[2] * 60
      : m[3] ? m[3] * 60 + Number(m[4])
      : parseFloat(m[5].replace(',', '.')) * { h: 3600, m: 60, s: 1 }[unite];
    return { debut: m.index, texte: m[0], secondes: Math.round(s) };
  }).filter(d => d.secondes > 0).reduce((suite, d) => { // « 45 min à 1 h » : une seule durée, la plus courte
    const a = suite.at(-1), entre = a && texte.slice(a.debut + a.texte.length, d.debut);
    if (a && d.secondes > a.secondes && (/^\s*(à|-|–)\s*$/.test(entre) || /^\s*et\s*$/.test(entre) && /entre\s*$/i.test(texte.slice(0, a.debut))))
      a.texte = texte.slice(a.debut, d.debut + d.texte.length);
    else suite.push(d);
    return suite;
  }, []);
}
function dureeCourte(s) {
  if (s < 60) return s + ' s';
  const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60);
  return h ? h + ' h' + (m ? ' ' + String(m).padStart(2, '0') : '') : m + ' min';
}

// --- Cuisson, repos ou autre geste ? On cherche l'action à laquelle chaque durée se rapporte. ---
// Les mots sont sans accents. « en remuant » ne compte pas : « cuire en remuant 10 min » reste une cuisson.
const MOTS = new RegExp('\\b(?:' + [
  // 1. cuisson
  '(cuire|cuits?|cuites?|cuisez|cuisson|cuisent|precui\\w*|recuire|enfourn\\w*|au four|mijot\\w*|bouill(?:ir|ez|ant|onn\\w*)|ebullition|fremi\\w*|griller|grillez|gril|rotir|sauter|poel\\w*|dorer|dorez|revenir|rissol\\w*|blanchir|pocher|pochez|frire|saisir|brais\\w*|etuv\\w*|compoter|reduire|chauff\\w*|rechauff\\w*|fondre|toaster|torrefier|carameliser|confire|suer|gratiner|vapeur|micro-ondes|bain-marie|feu (?:doux|vif|moyen)|par crepe|par face|chaque cote|un cote)',
  // 2. repos
  '(repos\\w*|refroid\\w*|refriger\\w*|tiedir|marin(?:er|ez|ade)|frigo|au frais|au froid|congel\\w*|decongel\\w*|infus\\w*|tremp\\w*|gonfl\\w*|lever|levee|pousser|macer\\w*|degorger|fermenter|prendre|figer|durcir|secher|rafraichir|laiss\\w*[^.]{0,30} temperature ambiante)',
  // 3. autre geste
  '(prechauff\\w*|battre|battez|fouette[rz]|melange[rz]|remue[rz]|petrir|petrissez|malaxe[rz]|mixe[rz]|incorpore[rz]|monte[rz]|travaille[rz]|tourne[rz]|pulse[rz]|fraise[rz])'
].join('|') + ')\\b', 'g');
const TYPES = ['cuisson', 'repos', 'autre'];
const mots = t => [...simple(t).matchAll(MOTS)].map(m => TYPES[[1, 2, 3].findIndex(i => m[i])]);

// « 12 h ou au moins 2 h », « 1 h, voire 1 h 30 », « 1h-1h30 » : un choix, pas deux durées à la suite
const CHOIX = /(?<![\wà-ÿ])(?:ou|voire|à|jusqu.à|[-–]|l.idéal)(?:\s+(?:au|en|moins|plus|même|mieux|environ|étant|est|serait|de|d.|la|le|les|laisser|compter|jusqu.à|pendant))*\s*$/i;
// Conseils pour un autre jour : « il suffira de les repasser au four 10 minutes », « se conserve 2 h »
const PLUS_TARD = /jour de la d[ée]gustation|repasser|se conserv|peu(?:t|vent) [êe]tre conserv/i;
const sansConseils = t => t.replace(/[^.!?]+[.!?]*/g, p => PLUS_TARD.test(p) ? ' '.repeat(p.length) : p); // même longueur : les positions restent justes

// Temps déjà écoulé : « une fois les 4 minutes passées ». Pour « au bout de » et « après », il faut que
// la même durée soit déjà écrite avant, sinon c'est la seule mention et on en a besoin.
const ECOULE = /^\s*(?:(?:sont|soient|est|étant|de \S+)\s+)?(?:passée?s?|écoulée?s?)(?![\wà-ÿ])/i;
function dejaPasse(d, texte, precedente) {
  const avant = texte.slice(0, d.debut);
  return ECOULE.test(texte.slice(d.debut + d.texte.length))
    || /(?:au bout d(?:e|es|e ces)|après(?: les| ces)?|une fois(?: les| ces)?)\s+$/i.test(avant) && trouverDurees(precedente + ' ' + avant).some(x => x.secondes === d.secondes);
}

// precedente = l'étape d'avant
function moments(etape, precedente = '') {
  const texte = sansConseils(etape);
  let finAvant = 0, choix = 0, typeAvant;
  return trouverDurees(texte).filter(d => !/toutes les\s*$/i.test(texte.slice(0, d.debut)) && !dejaPasse(d, texte, precedente)).map(d => {
    const fin = d.debut + d.texte.length, avant = texte.slice(0, d.debut), apres = texte.slice(fin);
    const phrase = Math.max(finAvant, ...[...avant.matchAll(/[.!?;\n]\s/g)].map(m => m.index)); // début de la phrase, ou durée d'avant
    const plusTard = /^\s*avant/.test(apres); // « 30 min avant la cuisson » n'est pas une cuisson
    const memeChoix = finAvant && CHOIX.test(avant.slice(finAvant));
    if (!memeChoix) choix++;
    const type = memeChoix ? typeAvant : mots(avant.slice(phrase)).at(-1)                                    // « cuire … 10 min »
      || mots(plusTard ? '' : apres.split(/[,.;:(]|\s(?:puis|et)\s/)[0])[0] // « 10 min au four »
      || (/^[^,.;]*température ambiante/i.test(apres) ? 'repos' : '')                // « laisser 1 h à température ambiante »
      || mots(avant).at(-1) || (!plusTard && mots(apres)[0]) || 'autre';
    finAvant = fin;
    typeAvant = type;
    // Un minuteur pour toute cuisson et tout repos ; pour battre ou pétrir, à partir de 3 minutes
    return { ...d, type, choix, chrono: type !== 'autre' || d.secondes >= 180 };
  });
}

// Il faut un temps ET un mot de cuisson ou de repos. Ce que la barre affiche pour une étape : [{ type, secondes }], cuisson et repos séparés
function blocs(etape, precedente) {
  const tous = moments(etape, precedente).filter(d => d.type !== 'autre');
  const types = [...new Set(tous.map(d => d.type))];
  return types.map(type => {
    // Durées au choix : on garde la plus courte
    const parChoix = {};
    tous.filter(d => d.type === type).forEach(d => parChoix[d.choix] = Math.min(d.secondes, parChoix[d.choix] ?? Infinity));
    const s = Object.values(parChoix), somme = l => l.reduce((a, b) => a + b, 0);
    // « 2 min par crêpe : 1 min 30 d'un côté, 30 s de l'autre » : le total est déjà dit, on ne le compte pas deux fois
    return { type, secondes: somme(s.filter((x, i) => !(s.length - i > 2 && somme(s.slice(i + 1)) === x))) };
  });
}
const NOMS = { cuisson: 'Cuisson', repos: 'Repos' };

// --- Recettes sans aucun temps de cuisson dans les étapes : on repère les étapes où l'on cuit quelque chose ---
// Seulement les gestes (« faire revenir »), pas « une fois cuites » ni « avant de cuire ».
const GESTE = /(?<!\b(?:avant de|apres avoir|pour|sans|a)\s(?:faire |les? |la )?)\b(cuire|cuisez|enfourne[rz]|mijote[rz]|bouillir|porte[rz] a ebullition|fremir|grille[rz]|rotir|poele[rz]|dore[rz]|revenir|rissole[rz]|blanchir|poche[rz]|frire|saisir|braise[rz]|compoter|reduire|fondre|(?:re)?chauffe[rz](?! (?:le|votre|un) four)|suer|gratiner|(?:mett|remett|pass|plac|gliss)\w*[^.]{0,40} au four)\b/;
function cuissonsSansTemps(r) {
  if (r.etapes.some((e, i) => blocs(e, r.etapes[i - 1]).some(b => b.type === 'cuisson'))) return [];
  return r.etapes.flatMap((e, i) => GESTE.test(simple(sansConseils(e))) ? i : []);
}

// --- Temps de la recette : ceux du site. Le repos trouvé dans les étapes est ajouté à part si le site l'a oublié. ---
function temps(r) {
  const site = r.temps || {}, vu = { cuisson: 0, repos: 0 };
  r.etapes.forEach((e, i) => blocs(e, r.etapes[i - 1]).forEach(b => vu[b.type] += b.secondes));
  const connu = (site.preparation || 0) + (site.cuisson || 0), total = Math.max(site.total || 0, connu);
  if (!total) return { cuisson: vu.cuisson, repos: vu.repos };
  const precis = site.preparation && site.cuisson, libre = total - (site.preparation || 0) - (site.cuisson || vu.cuisson);
  const compris = libre >= vu.repos / (precis ? 2 : 1); // reste-t-il de la place pour le repos dans le total du site ?
  // Le site se trompe parfois : une seule étape dure plus longtemps que toute la cuisson annoncée
  const longue = Math.max(0, ...r.etapes.flatMap((e, i) => blocs(e, r.etapes[i - 1])).filter(b => b.type === 'cuisson').map(b => b.secondes));
  return { ...site, total, repos: compris && precis && libre >= 300 ? libre : vu.repos, enPlus: !compris, doute: site.cuisson && longue > site.cuisson + 300 ? longue : 0 };
}
function tempsTotal(r) {
  const t = temps(r);
  if (!t.total) return '';
  return `<b>${dureeCourte(t.total)}</b>${t.enPlus ? ` + ${dureeCourte(t.repos)} de repos` : ''}`;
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

// --- Quantités : « 250 g de farine » x 2 = « 500 g de farine » ---
const FRACTIONS = { '½': .5, '¼': .25, '¾': .75 };
function nombre(t) {
  if (t.includes('/')) { const [, entier = 0, a, b] = t.match(/(?:(\d+)\s+)?(\d+)\/(\d+)/); return Number(entier) + a / b; } // « 1 1/2 »
  const f = FRACTIONS[t.slice(-1)];
  return f ? Number(t.slice(0, -1)) + f : parseFloat(t.replace(',', '.'));
}
function joli(n) {
  const f = Object.keys(FRACTIONS).find(k => FRACTIONS[k] === n);
  return f || String(n >= 20 ? Math.round(n) : Math.round(n * 100) / 100).replace('.', ',');
}
function ajuster(ingredient, facteur) {
  if (facteur === 1) return ingredient;
  const [, environ, reste] = ingredient.match(/^((?:env(?:iron)?\.?|~|≈)\s*)?(.*)$/is);
  const N = '(\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+[.,]\\d+|\\d+\\s*[½¼¾]|[½¼¾]|\\d+)';
  // ce qui se pèse est exact, les cuillères vont au quart, ce qui se compte (œufs, gousses) à la demie
  const sePese = /^[\d\s.,/½¼¾à–-]+(de )?(kg|g|mg|l|cl|ml|dl|litres?|lb|oz)\s/i.test(reste);
  const pas = /^[\d\s.,/½¼¾à–-]+(c\.|cuil|càs|càc|tasse)/i.test(reste) ? .25 : .5;
  const calcul = t => joli(sePese ? nombre(t) * facteur : Math.max(pas, Math.round(nombre(t) * facteur / pas) * pas));
  const resultat = reste.replace(new RegExp('^' + N + '(?:(\\s*(?:à|-|–)\\s*)' + N + ')?'), (_, a, lien, b) =>
    calcul(a) + (b ? lien + calcul(b) : ''));
  // « 675 g (1 1/2 lb) de poulet » : la même quantité dans une autre unité suit aussi
  return (environ || '') + resultat.replace(new RegExp('^([\\d.,½¼¾]+\\s*(?:kg|g|cl|ml|dl|l)\\s*\\()' + N + '(?![\\d.,]*\\s*%)'), (_, avant, n) => avant + joli(nombre(n) * facteur));
}

// --- Notes : « cake flour* » renvoie à la note qui commence par « * », « ** » à celle qui commence par « ** » ---
const etoiles = t => t.match(/\*+/)?.[0];
function noteDe(r, ingredient) {
  const e = etoiles(ingredient);
  return e && r.notes?.find(n => n.match(/^\s*(\*+)/)?.[1] === e)?.replace(/^\s*\*+\s*/, '');
}
const rappelNote = r => `Quantités de la note prévues pour ${r.portions} ${r.unite || 'portions'}.`;

// --- Quels ingrédients servent à cette étape ? On cherche leur nom dans le texte. ---
const simple = t => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Le « é » final est gardé (codé « eqq ») : « fariné » n'est pas « farine », « beurrée » n'est pas « beurre »
const sansAccents = t => simple(t.replace(/é(?=e?s?(?![\wà-ÿ]))/gi, 'eqq'));
const UNITES = /^(?:env(?:iron)?\.?\s*)?[\d\s.,/½¼¾à–-]*(?:de )?(?:(?:kg|g|mg|l|cl|ml|dl|litres?|c(?:uil\w*)?\.? ?a ?(?:soupe|cafe(?:qq)?|[sc]\b)\.?|pinceqqes?|gousses?|tranches?|sachets?|bottes?|brins?|verres?|feuilles?)\s+)?(?:de |d['’])?/;
const VIDES = ['petit', 'petite', 'gros', 'grosse', 'grand', 'grande', 'bon', 'bonne', 'beau', 'des', 'les', 'une', 'peu', 'fleur'];
function motsCles(ingredient) {
  return sansAccents(ingredient).split(' et ').map(partie =>
    (partie.replace(UNITES, '').match(/[a-z]{3,}/g) || [])
      .filter(m => !VIDES.includes(m) && !VIDES.includes(m.replace(/s$/, '')))[0]
  ).filter(Boolean).map(m => m.replace(/[sx]$/, ''));
}
function sertDans(ingredient, etape) {
  return motsCles(ingredient).some(m => new RegExp('\\b' + m + '[sx]?\\b').test(sansAccents(etape)));
}

// Ingrédients à montrer à l'étape n : seulement la première fois qu'ils servent.
// Ils reviennent si l'étape parle d'une partie (« le reste du beurre », « 50 g de beurre ») ou si l'ingrédient a plusieurs lignes.
const PARTIE = '(?:\\b(?:rest\\w+|moiti\\w+|tiers|quart|partie|cuil\\w*|pinc\\w+|noix|filet|louche|peu)\\b|\\d\\s*(?:k?g|[cdm]?l)\\b)';
function ingredientsEtape(r, n) {
  const etape = sansAccents(r.etapes[n]), mots = r.ingredients.map(motsCles);
  return r.ingredients.map((_, i) => i).filter(i => {
    if (!sertDans(r.ingredients[i], r.etapes[n])) return false;
    if (!r.etapes.slice(0, n).some(e => sertDans(r.ingredients[i], e))) return true;
    return mots.some((l, j) => j !== i && l.some(m => mots[i].includes(m)))
      || mots[i].some(m => new RegExp(`${PARTIE}[^.,;]{0,25}\\b${m}|\\b${m}[sx]?\\s+restant`).test(etape));
  });
}

// --- Catégories : celle choisie à la main ou donnée par le site, sinon devinée d'après le nom et les ingrédients ---
const CATEGORIES = ['Entrées', 'Plats', 'Desserts', 'Boulangerie', 'Apéro', 'Sauces', 'Boissons'];
// Une catégorie personnalisée existe tant qu'une recette s'en sert : rien d'autre à enregistrer
const toutesCategories = () => [...CATEGORIES, ...[...new Set(lireRecettes().map(r => r.categorie))].filter(c => c && !CATEGORIES.includes(c)).sort((a, b) => a.localeCompare(b, 'fr'))];
const SALE = /\b(oignons?|echalotes?|ail|lardons?|jambon|poulet|dinde|boeuf|porc|veau|agneau|canard|saucisses?|merguez|saumon|thon|cabillaud|poissons?|crevettes?|moutarde|bouillon|parmesan|gruyere|mozzarella|feta|poivrons?|courgettes?|tomates?|poireaux?|champignons?)\b/;
const PAR_NOM = [
  ['Boulangerie', /\b(pains?(?! (?:perdu|de viande|de poisson|d.epices?))|brioches?|croissants?|baguettes?|focaccias?|naans?|viennoiseries?|chouquettes?)\b/],
  ['Desserts', /\b(gateaux?|cookies?|crepes?|gaufres?|pancakes?|tiramisu|brownies?|fondant|moelleux|muffins?|clafoutis|flans?|sorbets?|biscuits?|sables|macarons?|compotes?|crumbles?|cheesecakes?|panna cotta|madeleines?|financiers?|beignets?|meringues?|mousse|entremets|desserts?|salade de fruits|creme (?:brulee|dessert|anglaise|patissiere)|pain (?:perdu|d.epices?)|riz au lait)\b/],
  ['Boissons', /\b(smoothies?|cocktails?|limonades?|jus|milkshakes?|vin chaud|mojito|citronnade|sirops?|chocolat chaud|the glace)\b/],
  ['Sauces', /^(sauces?|vinaigrettes?|pesto|mayonnaise|bechamel|ketchup|chutney)\b/],
  ['Apéro', /\b(tapenade|houmous|guacamole|verrines?|tartinades?|gougeres?|cakes? sales?|rillettes|blinis?|aperitif|apero)\b/],
  ['Entrées', /\b(soupes?|veloutes?|salades?|gaspacho|terrines?|potages?|carpaccio)\b/]
];
const PAR_SITE = [['Desserts', /dessert|gateau|gouter|patisserie|biscuit|cake/], ['Entrées', /entree|soupe|salade|starter/], ['Apéro', /aperitif|apero|appetizer|snack/],
  ['Boissons', /boisson|drink|cocktail/], ['Sauces', /sauce|condiment/], ['Boulangerie', /pain|boulang|viennois|bread/], ['Plats', /plat|main|dinner/]];
const parmi = (regles, t) => regles.find(([, mots]) => mots.test(simple(t)))?.[0];
function categorie(r) {
  if (r.categorie) return r.categorie;
  const nom = parmi(PAR_NOM, r.titre), sale = SALE.test(simple(r.ingredients.join(' ')));
  if (nom && !(nom === 'Desserts' && sale)) return nom;
  return sale || !/\b(sucre|chocolat|miel|cassonade)\b/.test(simple(r.ingredients.join(' '))) ? 'Plats' : 'Desserts';
}

// --- Thème clair / sombre ---
function appliquerMode(mode) {
  document.documentElement.dataset.mode = mode;
  document.querySelectorAll('.interrupteur').forEach(b => b.setAttribute('aria-checked', mode !== 'clair'));
  if ($('#mode')) $('#mode span').textContent = mode === 'clair' ? 'Mode sombre' : 'Mode clair'; // le mode qu'on obtient en appuyant
}
function changerMode() {
  const mode = document.documentElement.dataset.mode === 'clair' ? 'sombre' : 'clair';
  ecrire('mode', mode);
  enchainer(() => appliquerMode(mode));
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
