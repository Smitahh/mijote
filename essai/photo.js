// Import d'une recette depuis une ou plusieurs photos (écriture à la main, livre, capture d'écran).
// Le relais lit chaque photo deux fois : quand les deux lectures diffèrent, on le signale.
let recetteLue; // { recette, photos, doutes } : attend d'être relue dans le formulaire

// Photo réduite à 1600 pixels : assez pour lire, et rapide à envoyer
async function reduire(fichier) {
  const image = await createImageBitmap(fichier), r = Math.min(1, 1600 / Math.max(image.width, image.height));
  const c = document.createElement('canvas');
  c.width = image.width * r;
  c.height = image.height * r;
  c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .85);
}

async function lirePhotos(fichiers) {
  if (fichiers.length > 3) throw Error('Trois photos au maximum par recette.');
  let photos, d;
  try { photos = await Promise.all([...fichiers].map(reduire)); } catch { throw Error('Cette image ne s’ouvre pas. Essaie avec une photo JPEG ou PNG.'); }
  try {
    d = await (await fetch(RELAIS, { method: 'POST', body: JSON.stringify({ photos }) })).json();
  } catch {
    throw Error('Le relais ne répond pas. Vérifie ta connexion et réessaie.');
  }
  if (d.erreur === 'quota') throw Error('La limite gratuite du jour est atteinte. Réessaie demain, ou écris la recette à la main.');
  const lectures = (d.lectures || []).map(rangerLecture).filter(Boolean);
  if (!lectures.length) throw Error(d.erreur ? 'La lecture n’a pas abouti. Réessaie dans un instant.' : 'Je n’ai pas trouvé de recette sur cette photo. Essaie de plus près, bien à plat.');
  return { recette: lectures[0], photos, doutes: comparer(...lectures) };
}

const phrase = t => t.replace(/^et /i, '').replace(/^./, c => c.toUpperCase());

function rangerLecture(texte) {
  let r;
  try { r = JSON.parse(texte.slice(texte.indexOf('{'), texte.lastIndexOf('}') + 1)); } catch { return; }
  const lignes = l => liste(l).map(x => String(x ?? '').trim()).filter(Boolean);
  const ingredients = lignes(r.ingredients).map(i => i.replace(/^et /i, '')), etapes = lignes(r.etapes).map(phrase), notes = lignes(r.notes);
  if (!r.recette || !ingredients.length && !etapes.length) return;
  const min = m => m > 0 && m < 6000 ? m * 60 : 0, dansEtapes = temps({ etapes, temps: {} });
  return {
    titre: String(r.titre || ''), portions: r.portions > 0 ? Math.min(Math.round(r.portions), 50) : undefined, ingredients, etapes,
    notes: notes.length ? notes : undefined,
    temps: { preparation: min(r.preparation), cuisson: dansEtapes.cuisson ? 0 : min(r.cuisson), total: min(r.total) }, // un temps écrit dans une étape est déjà compté
    complete: 4
  };
}

// Lignes à vérifier : mot marqué [?], ou nombre et ingrédient lus autrement la deuxième fois
function comparer(a, b) {
  const nombres = t => (t.match(/\d+(?:[.,/]\d+)?/g) || []).join(' ');
  const pareil = (x, y) => nombres(x) === nombres(y) && (!motsCles(x).length || motsCles(x).some(m => sansAccents(y).includes(m)));
  return [
    ...a.ingredients.filter(i => i.includes('[?]') || b && !b.ingredients.some(j => pareil(i, j))),
    ...a.etapes.filter(e => e.includes('[?]') || b && nombres(e) && !b.etapes.some(f => nombres(f) === nombres(e)))
  ];
}
