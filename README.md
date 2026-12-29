# Mijote

Carnet de recettes avec un mode cuisine pas à pas, pensé pour un Google Nest Hub, un PC ou un téléphone.

Site statique en HTML, CSS et JavaScript, sans framework. Pour l'essayer, ouvrir `index.html` dans Chrome.

- `index.html` : la page
- `style.css` : le design (couleurs tout en haut)
- `commun.js` : durées, détection cuisson et repos, temps, quantités
- `index.js` : accueil, « Mes recettes », fiche recette, formulaire
- `cuisine.js` : mode cuisine et minuteurs
- `import.js` : import d'une recette depuis un lien
- `relais/worker.js` : relais Cloudflare Workers qui lit la page de la recette (à redéployer à la main si on le modifie)

Les recettes sont enregistrées dans le navigateur.

## Crédits

- Polices : Onest et Young Serif, licence SIL Open Font License
