// Import d'une recette depuis un lien.
// Le relais (relais/worker.js) lit la page ; ici on range ses données au format de Mijote.
const RELAIS = 'https://mijote-relais.smitahh.workers.dev/';

async function importer(lien) {
  lien = lien.trim();
  if (!/^https?:\/\//i.test(lien)) lien = 'https://' + lien;
  let d;
  try {
    d = await (await fetch(RELAIS + '?url=' + encodeURIComponent(lien))).json();
  } catch {
    throw Error('Le relais ne répond pas. L’import marche seulement sur smitahh.github.io/mijote.');
  }
  if (d.erreur === 'lien') throw Error('Ce lien n’est pas valable. Copie l’adresse complète de la page.');
  if (d.erreur) throw Error('Ce site refuse d’être lu ou ne répond pas. Tu peux écrire la recette à la main.');
  const recette = convertir(d.blocs, lien, d);
  if (!recette) throw Error('Je n’ai pas trouvé de recette sur cette page. Tu peux l’écrire à la main.');
  return recette;
}

const liste = x => x == null ? [] : Array.isArray(x) ? x : [x];

// Enlève le HTML et les espaces en trop ; les retours à la ligne sont gardés
function nettoyer(t) {
  const avecLignes = String(t ?? '').replace(/<br[^>]*>|<\/(p|li|div)>/gi, '\n');
  const texte = new DOMParser().parseFromString(avecLignes, 'text/html').body.textContent;
  return texte.replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim();
}

function trouverRecette(x) {
  if (!x || typeof x !== 'object') return;
  if (liste(x['@type']).includes('Recipe')) return x;
  for (const v of Object.values(x)) {
    const r = trouverRecette(v);
    if (r) return r;
  }
}

// Les étapes peuvent être un texte, une liste de textes, des étapes ou des sections d'étapes
function lireEtapes(x) {
  return liste(x).flatMap(e => {
    if (typeof e === 'string') return nettoyer(e).split('\n');
    if (e?.itemListElement) return lireEtapes(e.itemListElement);
    return nettoyer(e?.text || e?.name).split('\n');
  });
}

// Durée du site (« PT1H30M ») en secondes
function lireDuree(d) {
  const [jours, heures] = String(d ?? '').split('T'), n = (t, lettre) => Number(t?.match(new RegExp('([\\d.]+)' + lettre))?.[1] || 0);
  return /^P/.test(jours) ? n(jours, 'D') * 86400 + n(heures, 'H') * 3600 + n(heures, 'M') * 60 : 0;
}

// Le site donne souvent plusieurs tailles de la même photo : on prend la plus grande
function choisirPhoto(images, lien) {
  const largeur = i => Number(i?.width?.value ?? i?.width) || Number(String(i?.url || i).match(/(\d{3,4})x\d{3,4}/)?.[1] || 1500);
  const adresse = i => i?.url || i?.contentUrl || i;
  const choix = images.filter(i => adresse(i) && typeof adresse(i) === 'string').sort((a, b) => largeur(b) - largeur(a))[0];
  return choix && new URL(adresse(choix), lien).href.replace(/^http:/, 'https:');
}

// Deux ou trois lignes au plus, coupées à la fin d'une phrase si possible
function raccourcir(t) {
  t = nettoyer(t).replace(/\n/g, ' ');
  if (t.length <= 280) return t;
  const coupe = t.slice(0, 280), point = coupe.search(/[.!?…][^.!?…]*$/);
  return point > 80 ? coupe.slice(0, point + 1) : coupe.replace(/\s\S*$/, '') + '…';
}

function convertir(blocs, lien, page = {}) {
  let r;
  for (const bloc of blocs) {
    try { r ||= trouverRecette(JSON.parse(bloc.replace(/[\u0000-\u001f]+/g, ' '))); } catch {}
  }
  if (!r) return;

  let ingredients = liste(r.recipeIngredient || r.ingredients).flatMap(i => nettoyer(i).split('\n'))
    .map(i => i.replace(/^[-•*▢]\s*/, '')).filter(Boolean);
  // « Sel » cité deux fois : une seule ligne (mais on garde les doublons avec une quantité)
  ingredients = ingredients.filter((x, i) => /\d/.test(x) || ingredients.indexOf(x) === i);
  let etapes = lireEtapes(r.recipeInstructions)
    .map(e => e.replace(/^(étape|step)\s*\d+\s*[:.)-]*\s*|^\d+\s*[.)-]\s+/i, '')).filter(e => /[a-zà-ÿ]/i.test(e));
  // Phrase coupée en deux étapes (« Ajouter le beurre... » puis « ...et mélanger ») : on recolle
  const debut = /^\s*(\.{2,}|…)\s*/, fin = /\s*(\.{2,}|…)\s*$/;
  etapes = etapes.reduce((suite, e) => {
    const avant = suite.at(-1);
    if (avant && (debut.test(e) || fin.test(avant) && /^[a-zà-ÿ]/.test(e))) suite[suite.length - 1] = avant.replace(fin, '') + ' ' + e.replace(debut, '');
    else suite.push(e);
    return suite;
  }, []);
  // Tout dans un seul bloc : une étape par phrase
  if (etapes.length === 1) etapes = etapes[0].split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/);
  if (!ingredients.length || !etapes.length) return;

  const photo = choisirPhoto([...liste(r.image), page.image && { url: page.image, width: 1200 }], lien);
  const rendement = liste(r.recipeYield).map(String), portions = Number(rendement[0]?.match(/\d+/)?.[0]);
  // « 8 cookies » : on garde le mot, sauf si c'est « personnes » ou « portions »
  const unite = rendement.map(y => y.match(/^\D*\d+\s+(?:gros(?:ses)?\s|grande?s\s|petite?s\s)?([a-zà-ÿ]{4,})/i)?.[1].toLowerCase()).find(u => u && !/^(pers|port|part|serv|conv|pour)/.test(u));
  return {
    id: Date.now().toString(36),
    titre: nettoyer(r.name) || 'Recette sans nom',
    portions: portions > 0 ? Math.min(portions, 50) : 4,
    ingredients,
    etapes,
    unite,
    description: raccourcir(r.description || page.description),
    temps: { preparation: lireDuree(r.prepTime), cuisson: lireDuree(r.cookTime), total: lireDuree(r.totalTime) },
    photo,
    complete: true,
    credit: { texte: 'Recette' + (photo ? ' et photo' : '') + ' : ' + new URL(lien).hostname.replace(/^www\./, ''), lien }
  };
}

// Les recettes importées avant l'ajout des temps, de la description et de la grande photo sont relues une fois.
// Ingrédients, étapes et nom ne bougent pas : ils ont pu être modifiés à la main.
async function completer() {
  let change = false;
  for (const { id, credit } of lireRecettes().filter(r => r.credit && !r.complete)) {
    try {
      const { unite, description, temps, photo } = await importer(credit.lien);
      ecrire('recettes', lireRecettes().map(r => r.id === id ? { ...r, unite, description, temps, photo, complete: true } : r));
      change = true;
    } catch {} // site injoignable : on réessaiera à la prochaine visite
  }
  return change;
}
