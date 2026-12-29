# Mijote

Carnet de recettes avec un mode cuisine pas à pas, pensé pour un Google Nest Hub, un PC ou un téléphone.

Site statique en HTML, CSS et JavaScript, sans framework. Pour l'essayer, ouvrir `index.html` dans Chrome.

- `index.html` : la page
- `style.css` : le design (couleurs tout en haut)
- `commun.js` : recettes d'exemple, durées, quantités, fond
- `index.js` : accueil, fiche recette, formulaire
- `cuisine.js` : mode cuisine et minuteurs
- `import.js` : import d'une recette depuis un lien
- `relais/worker.js` : relais Cloudflare Workers qui lit la page de la recette (à redéployer à la main si on le modifie)

Les recettes sont enregistrées dans le navigateur.

## Crédits

- Photo du gratin : [Ludovic Péron](https://commons.wikimedia.org/wiki/File:Gratin_dauphinois.jpg), CC BY-SA 3.0, recadrée à l'affichage
- Polices : Onest et Young Serif, licence SIL Open Font License
