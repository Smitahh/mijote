// Film 3D de la page « Découvrir » : une cuisine, trois écrans synchronisés, une caméra qui avance avec le défilement.
// Assemblé avec three.js (licence MIT) : npx esbuild film.js --bundle --minify --format=esm --outfile=film3d.js
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, InstancedMesh,
  ExtrudeGeometry, LatheGeometry, Mesh, Shape, ShapeGeometry, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, VSMShadowMap, PlaneGeometry, PMREMGenerator,
  PointLight, RepeatWrapping, Scene, SphereGeometry, SpotLight, Sprite, SpriteMaterial, SRGBColorSpace, TubeGeometry, Vector2, Vector3, WebGLRenderer
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let graine = 7;
const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647; // toujours le même décor
const entre = (a, b) => a + (b - a) * hasard();

// Rectangle à coins ronds : à plat (écran) ou épais (coque), centré
function contour(l, h, r) {
  const s = new Shape(), a = l / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2);
  s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
function coque(l, h, e, r, arrondi) {
  const g = new ExtrudeGeometry(contour(l - 2 * arrondi, h - 2 * arrondi, r - arrondi), { depth: e - 2 * arrondi, bevelSize: arrondi, bevelThickness: arrondi, bevelSegments: 5, curveSegments: 20 });
  return g.translate(0, 0, -e / 2 + arrondi);
}
function plat(l, h, r) {
  const g = new ShapeGeometry(contour(l, h, r), 20), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / l + .5, p.getY(i) / h + .5);
  return g;
}

function toile(l, h, dessin) {
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  dessin(c.getContext('2d'), l, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- Ce qu'on voit sur les écrans ----------
const COULEURS = { fond: '#1a100c', texte: '#fff3ea', vide: '#4a3d36', cuivre: '#e39a6a', sur: '#2a0f05', bloc: '#33261f', trait: '#5a493f' };
function rond(x, a, b, l, h, r, fond, trait) {
  x.beginPath(); x.roundRect(a, b, l, h, r);
  if (fond) { x.fillStyle = fond; x.fill(); }
  if (trait) { x.strokeStyle = trait; x.lineWidth = 2; x.stroke(); }
}
function ecrire(x, t, a, b, taille, poids = 500, couleur = COULEURS.texte, cote = 'left') {
  x.font = `${poids} ${taille}px Onest, sans-serif`; x.fillStyle = couleur; x.textAlign = cote; x.textBaseline = 'middle';
  x.fillText(t, a, b);
}
function dessinerEcran(x, l, h, sorte, vue) {
  const { recette, n, horloge, appui } = vue, C = COULEURS, tel = sorte === 'tel', u = l / 100, m = (tel ? 7 : 4) * u, haut = tel ? 11 * u : m;
  x.fillStyle = C.fond; x.fillRect(0, 0, l, h);
  const nb = recette.etapes.length, pas = (l - 2 * m + u) / nb;
  recette.etapes.forEach((_, i) => rond(x, m + i * pas, haut, pas - u, (tel ? 1.8 : 1) * u, u, i <= n ? C.cuivre : C.vide));
  // étape, avec la durée mise en avant
  const taille = (tel ? 11 : 7.4) * u, large = tel ? l - 2 * m : l * .58, ligne = taille * 1.2;
  let a = m, b = haut + (tel ? 13 : 10) * u;
  x.font = `500 ${taille}px Onest, sans-serif`;
  const espace = x.measureText(' ').width;
  for (const mot of recette.etapes[n].replace(/(\d+) min/, '$1_min').split(' ')) {
    const duree = mot.includes('_'), texte = mot.replace('_', ' ').replace(/\.$/, duree ? '' : '.');
    x.font = `${duree ? 600 : 500} ${taille}px Onest, sans-serif`;
    const lt = x.measureText(texte).width + (duree ? taille * .5 : 0);
    if (a + lt > m + large) { a = m; b += ligne; }
    if (duree) rond(x, a, b - taille * .6, lt, taille * 1.16, taille * .36, C.cuivre);
    ecrire(x, texte, a + (duree ? taille * .25 : 0), b, taille, duree ? 600 : 500, duree ? C.sur : C.texte);
    a += lt + espace;
  }
  // ingrédients de l'étape et minuteur
  let y = tel ? b + 13 * u : haut + 5 * u;
  const xd = tel ? m : l * .67, ld = l - m - xd;
  if (horloge) {
    const hc = (tel ? 24 : 15) * u;
    rond(x, xd, y, ld, hc, 3 * u, C.bloc, C.trait);
    ecrire(x, horloge, xd + ld / 2, y + hc / 2 + .4 * u, (tel ? 15 : 9) * u, 500, C.texte, 'center');
    y += hc + 2 * u;
  }
  for (const i of vue.utiles) {
    const hi = (tel ? 13 : 7.6) * u;
    rond(x, xd, y, ld, hi, 2.4 * u, C.bloc, C.trait);
    ecrire(x, recette.ingredients[i], xd + 3 * u, y + hi / 2 + .2 * u, (tel ? 5.6 : 2.9) * u);
    y += hi + 1.6 * u;
  }
  const hb = (tel ? 15 : 9.5) * u, yb = h - m - hb - (tel ? 4 * u : 0);
  if (sorte === 'tele') return ecrire(x, `Étape ${n + 1} sur ${nb}`, l / 2, yb + hb / 2, 2.8 * u, 500, C.texte, 'center');
  const lb = tel ? (l - 2 * m - 3 * u) / 2 : 23 * u, enfonce = tel && appui ? 1.4 * u : 0;
  rond(x, m, yb, lb, hb, hb / 2, C.bloc, C.trait);
  ecrire(x, 'Précédent', m + lb / 2, yb + hb / 2, (tel ? 5.4 : 2.8) * u, 600, C.texte, 'center');
  if (enfonce) rond(x, l - m - lb - 3 * u, yb - 3 * u, lb + 6 * u, hb + 6 * u, hb, 'rgba(227,154,106,.35)');
  rond(x, l - m - lb + enfonce, yb + enfonce, lb - 2 * enfonce, hb - 2 * enfonce, hb / 2, enfonce ? '#ffd3b0' : C.cuivre);
  ecrire(x, 'Suivant', l - m - lb / 2, yb + hb / 2, (tel ? 5.4 : 2.8) * u, 600, C.sur, 'center');
  if (!tel) ecrire(x, `Étape ${n + 1} sur ${nb}`, l / 2, yb + hb / 2, 2.4 * u, 500, C.texte, 'center');
}

export function creerFilm(canvas, vueInitiale) {
  const rendu = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  rendu.toneMapping = ACESFilmicToneMapping;
  rendu.toneMappingExposure = 1.05;
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = VSMShadowMap;
  rendu.shadowMap.autoUpdate = false; // le décor ne bouge pas : ombres calculées une seule fois
  const scene = new Scene();
  scene.background = new Color('#120a07');
  const pmrem = new PMREMGenerator(rendu);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture;
  scene.environmentIntensity = .17;
  const camera = new PerspectiveCamera(32, 1, .1, 60);

  const poser = (geo, mat, x, y, z, parent = scene) => {
    const o = new Mesh(geo, mat);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const mat = (color, roughness, metalness = 0, plus) => new MeshStandardMaterial({ color, roughness, metalness, ...plus });
  const tourner = (points, matiere, x, y, z, parent) => poser(new LatheGeometry(points.map(p => new Vector2(...p)), 72), matiere, x, y, z, parent);

  // ---------- Mur : carreaux de zellige vert-de-gris, chacun un peu différent ----------
  poser(new PlaneGeometry(30, 26), mat('#1c2a26', .9), 0, 8, -3.06);
  const cote = .56, colonnes = 40, rangs = 22;
  const mur = new InstancedMesh(new RoundedBoxGeometry(cote - .035, cote - .035, .1, 2, .035), new MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: .55 }), colonnes * rangs);
  const pose = new Object3D(), teinte = new Color();
  for (let i = 0; i < colonnes * rangs; i++) {
    pose.position.set((i % colonnes - colonnes / 2 + .5) * cote, Math.floor(i / colonnes) * cote + .34, -3 + entre(-.012, .012));
    pose.rotation.set(entre(-.045, .045), entre(-.045, .045), entre(-.01, .01));
    pose.updateMatrix();
    mur.setMatrixAt(i, pose.matrix);
    mur.setColorAt(i, teinte.setHSL(entre(.445, .475), entre(.3, .44), entre(.12, .22)));
  }
  mur.receiveShadow = true;
  scene.add(mur);

  // ---------- Plan de travail en noyer ----------
  const bois = toile(1024, 1024, (x, l, h) => {
    x.fillStyle = '#5b3520'; x.fillRect(0, 0, l, h);
    for (let p = 0; p < 4; p++) {
      x.fillStyle = ['#5f3822', '#553019', '#68402a', '#4f2d18'][p]; x.fillRect(0, p * 256, l, 255);
      for (let i = 0; i < 170; i++) {
        const y = p * 256 + entre(0, 254), d = entre(2, 9), f = entre(.002, .007), o = entre(0, 7);
        x.strokeStyle = `rgba(${hasard() > .3 ? '30,14,6' : '150,95,58'},${entre(.05, .24)})`; x.lineWidth = entre(.5, 2.4);
        x.beginPath();
        for (let a = 0; a <= l; a += 24) x.lineTo(a, Math.min(p * 256 + 253, Math.max(p * 256 + 1, y + Math.sin(a * f + o) * d)));
        x.stroke();
      }
      x.fillStyle = 'rgba(15,6,2,.75)'; x.fillRect(0, p * 256 + 253, l, 3);
    }
  });
  bois.wrapS = bois.wrapT = RepeatWrapping; bois.repeat.set(3, 1.6);
  const plan = new MeshPhysicalMaterial({ map: bois, roughness: .42, clearcoat: .35, clearcoatRoughness: .3 });
  poser(new RoundedBoxGeometry(24, .32, 15, 3, .05), plan, 0, -.16, 4.4);

  // ---------- Objets ----------
  const cuivre = mat('#e0905f', .22, 1, { side: DoubleSide, envMapIntensity: 3.4 }), laiton = mat('#c9a35c', .3, 1, { envMapIntensity: 3 }), gres = new MeshPhysicalMaterial({ color: '#e6dccb', roughness: .42, clearcoat: .5, clearcoatRoughness: .25, side: DoubleSide });
  const casserole = new Group();
  casserole.position.set(-2.35, 0, -1.35);
  scene.add(casserole);
  tourner([[0, 0], [.98, 0], [1.05, .05], [1.07, .14], [1.07, 1.02], [1.12, 1.06], [1.09, 1.09], [1.02, 1.05], [1.02, .16], [.96, .1], [0, .1]], cuivre, 0, 0, 0, casserole);
  poser(new CylinderGeometry(1.02, 1.02, .02, 64), new MeshPhysicalMaterial({ color: '#e9d3a4', roughness: .25, clearcoat: 1 }), 0, .78, 0, casserole);
  const manche = poser(new TubeGeometry(new CatmullRomCurve3([new Vector3(1, .86, 0), new Vector3(1.4, .98, 0), new Vector3(2.5, 1.12, 0)]), 30, .07, 14), laiton, 0, 0, 0, casserole);
  manche.scale.z = 1.5;
  casserole.rotation.y = 2.5;

  // œufs sur une planche
  const planche = poser(new RoundedBoxGeometry(2.3, .14, 1.35, 4, .06), mat('#a87045', .55, 0), -1, .07, 1.25);
  planche.rotation.y = .2;
  const oeuf = new LatheGeometry(Array.from({ length: 40 }, (_, i) => { const a = i / 39 * Math.PI; return new Vector2(Math.max(0, Math.sin(a)) * .235 * (1 - .13 * Math.cos(a)), -Math.cos(a) * .31); }), 48);
  [[-1.62, 1.3, .3, '#d79a6c'], [-1.22, 1.08, 1.4, '#e8c19a'], [-1.12, 1.58, 2.3, '#c98d5f']].forEach(([x, z, r, c]) => {
    const o = poser(oeuf, new MeshPhysicalMaterial({ color: c, roughness: .5, clearcoat: .15 }), x, .375, z);
    o.rotation.set(0, r, 1.45);
  });
  // bol de farine
  tourner([[0, .06], [.3, .06], [.32, 0], [.38, .02], [.62, .3], [.78, .66], [.8, .7], [.76, .71], [.58, .34], [.34, .12], [0, .1]], gres, -.28, .14, 1.12).scale.setScalar(.8);
  tourner([[.72, .54], [.6, .6], [.42, .68], [.26, .76], [.12, .81], [0, .82]], mat('#efe7da', 1), -.28, .14, 1.12).scale.setScalar(.8);
  // bouteille de lait
  tourner([[0, 0], [.4, 0], [.44, .06], [.44, 1.25], [.4, 1.42], [.24, 1.68], [.21, 1.8], [.21, 1.95], [.25, 1.97], [.25, 2.04], [0, 2.04]], new MeshPhysicalMaterial({ color: '#f7f3ea', roughness: .12, clearcoat: 1, clearcoatRoughness: .04 }), 3.75, 0, -.6);
  tourner([[0, 0], [.27, 0], [.27, .12], [0, .12]], cuivre, 3.75, 2, -.6);

  // ---------- Écrans ----------
  const ecrans = {};
  function dalle(sorte, l, h, pl, ph, parent, z, r) {
    const c = document.createElement('canvas');
    c.width = pl; c.height = ph;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.anisotropy = rendu.capabilities.getMaxAnisotropy();
    const p = new Mesh(plat(l, h, r), new MeshBasicMaterial({ map: t, toneMapped: false })); // la lumière de la pièce ne doit pas gêner la lecture
    p.position.z = z;
    parent.add(p);
    ecrans[sorte] = { x: c.getContext('2d'), c, t };
  }
  const noir = new MeshPhysicalMaterial({ color: '#0b0b0c', roughness: .28, clearcoat: .7 });

  const tele = new Group();
  tele.position.set(.55, 3.02, -2.78);
  poser(coque(5.6, 3.24, .14, .07, .02), noir, 0, 0, 0, tele);
  dalle('tele', 5.44, 3.06, 1280, 720, tele, .0725, .02);
  scene.add(tele);

  const hub = new Group();
  hub.position.set(1.95, 0, .35); hub.rotation.y = -.2;
  const socle = poser(new CylinderGeometry(.52, .72, .5, 64), mat('#8d8983', 1), 0, .25, -.3, hub);
  socle.scale.z = .5;
  const tablette = new Group();
  tablette.position.set(0, .88, 0); tablette.rotation.x = -.24;
  poser(coque(2.36, 1.5, .1, .14, .03), new MeshPhysicalMaterial({ color: '#d9d2c6', roughness: .45, clearcoat: .4 }), 0, 0, 0, tablette);
  dalle('hub', 2.08, 1.218, 1024, 600, tablette, .052, .05);
  hub.add(tablette);
  scene.add(hub);

  const tel = new Group();
  tel.position.set(3.62, .82, .55); tel.rotation.set(-.2, -.36, 0);
  poser(coque(.8, 1.66, .085, .13, .025), mat('#8a8d92', .3, 1, { envMapIntensity: 3 }), 0, 0, 0, tel);
  poser(coque(.77, 1.63, .02, .115, .006), noir, 0, 0, .036, tel);
  dalle('tel', .735, 1.595, 460, 998, tel, .0475, .1);
  scene.add(tel);

  // ---------- Lumières : lampe chaude au-dessus du plan, jour froid à gauche ----------
  scene.add(new AmbientLight('#ffd9bd', .1));
  const lampe = new SpotLight('#ffbe85', 330, 24, .56, .8, 2);
  lampe.position.set(5.4, 7.6, 3.2); lampe.target.position.set(.4, .4, -.5);
  lampe.castShadow = true; lampe.shadow.mapSize.set(2048, 2048); lampe.shadow.radius = 9; lampe.shadow.blurSamples = 20; lampe.shadow.bias = -.0005; lampe.shadow.normalBias = .03;
  scene.add(lampe, lampe.target);
  const fenetre = new DirectionalLight('#9fc4d8', .5);
  fenetre.position.set(-7, 4, 5);
  const applique = new PointLight('#ffa862', 22, 9, 2);
  applique.position.set(-3.2, 4.6, -1.7);
  scene.add(fenetre, applique);

  // ---------- Vapeur ----------
  const nuage = toile(128, 128, (x, l) => { const g = x.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); g.addColorStop(0, 'rgba(255,240,226,.55)'); g.addColorStop(.5, 'rgba(255,240,226,.16)'); g.addColorStop(1, 'rgba(255,240,226,0)'); x.fillStyle = g; x.fillRect(0, 0, l, l); });
  const vapeur = Array.from({ length: 9 }, (_, i) => {
    const s = new Sprite(new SpriteMaterial({ map: nuage, transparent: true, depthWrite: false, opacity: 0 }));
    s.userData = { retard: i / 9, x: entre(-.4, .4), z: entre(-.3, .3) };
    scene.add(s);
    return s;
  });

  // ---------- Caméra : [avancement, position, cible] ----------
  const PLANS = [
    [0, [.7, 2.35, 9.4], [.85, 1.62, -.6]],
    [.12, [.7, 2.35, 9.1], [.85, 1.62, -.6]],
    [.36, [1.5, 1.45, 4.9], [1.86, .93, .3]],
    [.46, [1.55, 1.42, 4.7], [1.87, .93, .3]],
    [.66, [3.95, 1.5, 4.75], [2.42, .8, .2], 1],
    [.76, [4.05, 1.48, 4.6], [2.45, .8, .2], 1],
    [1, [.3, 2.55, 7.2], [.55, 2.62, -2.8]]
  ].map(([p, a, b, d = 0]) => [p, new Vector3(...a), new Vector3(...b), d]); // d : décalage vers le téléphone, en format portrait
  const ou = new Vector3(), cible = new Vector3(), souris = { x: 0, y: 0 };
  let avance = 0, voulue = 0, portrait = false;

  function placerCamera(sec) {
    avance += (voulue - avance) * Math.min(1, sec * 7); // la caméra suit le défilement en douceur
    const i = Math.max(1, PLANS.findIndex(([p]) => p >= avance)), [p0, a0, b0, d0] = PLANS[i - 1], [p1, a1, b1, d1] = PLANS[i];
    let f = Math.min(1, Math.max(0, (avance - p0) / (p1 - p0)));
    f = f * f * (3 - 2 * f);
    ou.lerpVectors(a0, a1, f); cible.lerpVectors(b0, b1, f);
    if (portrait) { const d = (d0 + (d1 - d0) * f) * .85; ou.x += d; cible.x += d; }
    if (portrait) ou.sub(cible).multiplyScalar(1.12 + .34 * Math.max(0, 1 - avance * 4)).add(cible); // assez loin pour voir les trois écrans
    ou.x += souris.x * .22; ou.y -= souris.y * .12;
    camera.position.copy(ou);
    camera.lookAt(cible);
  }

  let l = 0, h = 0;
  function tailler() {
    if (canvas.clientWidth === l && canvas.clientHeight === h || !canvas.clientWidth) return;
    l = canvas.clientWidth; h = canvas.clientHeight;
    portrait = l / h < 1;
    rendu.setPixelRatio(Math.min(devicePixelRatio, l < 800 ? 1.6 : 1.5));
    rendu.setSize(l, h, false);
    camera.aspect = l / h;
    // même largeur de scène partout ; le sujet est décalé à droite du texte, ou sous le texte sur téléphone
    camera.fov = portrait ? 52 : Math.min(40, Math.max(28, 2 * Math.atan(Math.tan(.47) / camera.aspect) * 180 / Math.PI));
    if (portrait) camera.setViewOffset(l, h, 0, -h * .13, l, h); else camera.setViewOffset(l, h, -l * .13, -h * .06, l, h); // sous l'en-tête
    camera.updateProjectionMatrix();
  }

  let vue = vueInitiale;
  const api = {
    // vue = { recette, n, utiles, horloge, appui }
    montrer(v) {
      vue = v;
      for (const [sorte, e] of Object.entries(ecrans)) { dessinerEcran(e.x, e.c.width, e.c.height, sorte, vue); e.t.needsUpdate = true; }
    },
    avancer(p) { voulue = p; },
    viser(x, y) { souris.x += (x - souris.x) * .08; souris.y += (y - souris.y) * .08; },
    rendre(ms, sec) {
      tailler();
      placerCamera(sec);
      for (const s of vapeur) {
        const v = (ms / 5200 + s.userData.retard) % 1;
        s.position.set(-2.35 + s.userData.x + Math.sin(v * 5 + s.userData.retard * 9) * .16, .95 + v * 2.3, -1.35 + s.userData.z);
        s.scale.setScalar(.5 + v * 1.5);
        s.material.opacity = Math.sin(v * Math.PI) * .26;
      }
      rendu.render(scene, camera);
    },
    sauter(p) { avance = voulue = p; },
    detruire() { rendu.dispose(); rendu.forceContextLoss(); }
  };
  rendu.shadowMap.needsUpdate = true;
  api.montrer(vue);
  return api;
}
