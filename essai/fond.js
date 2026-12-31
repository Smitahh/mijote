// Fond « soie » : de lentes vagues cuivre dessinées par la carte graphique.
// Sans WebGL, le dégradé simple de style.css reste visible.
const SOIE = `precision highp float;
uniform vec2 taille; uniform float t, clair;
float grain(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float plis(vec2 p) {
  for (int i = 1; i < 5; i++) {
    float n = float(i);
    p.x += .62 / n * sin(n * 1.35 * p.y + t + n * 1.7);
    p.y += .55 / n * cos(n * 1.2 * p.x - t * .7 + n * 2.3);
  }
  return .5 + .5 * sin(p.x * 1.5 + p.y * 1.9);
}
void main() {
  vec2 u = gl_FragCoord.xy / taille, p = (gl_FragCoord.xy - .5 * taille) / max(taille.x, taille.y * .8);
  vec2 q = mat2(.86, .5, -.5, .86) * p * 3.1 + vec2(1.4, .6);
  float e = .012, v = plis(q);
  vec2 pente = vec2(plis(q + vec2(e, 0.)) - v, plis(q + vec2(0., e)) - v) / e;
  float lum = clamp(.5 + .42 * dot(pente, normalize(vec2(-.6, .8))), 0., 1.);
  float reflet = pow(lum, 5.) * smoothstep(.15, .6, v);
  float place = mix(.2, 1., smoothstep(.2, .95, u.x * .85 + (1. - u.y) * .25)); // plus calme à gauche, sous le titre
  float vert = (1. - smoothstep(0., .16, v)) * lum * place;
  vec3 s = mix(vec3(.075, .043, .032), vec3(.27, .125, .07), v * place);
  s = mix(s, vec3(.76, .40, .22), lum * lum * v * .72 * place) + vec3(1., .80, .62) * reflet * .34 * place;
  s = mix(s, vec3(.20, .45, .39), vert * .5);
  vec3 j = mix(vec3(.955, .96, .96), vec3(.885, .745, .665), v * place * .9);
  j = mix(j, vec3(.78, .44, .28), lum * lum * v * .68 * place) + reflet * .26 * place;
  j = mix(j, vec3(.42, .67, .60), vert * .55);
  gl_FragColor = vec4(mix(s, j, clair) + (grain(gl_FragCoord.xy + .5) - .5) * .012, 1.); // grain : évite les bandes
}`;

(() => {
  const toile = $('#toile'), gl = toile.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return toile.remove();
  const calme = matchMedia('(prefers-reduced-motion:reduce)');
  let place, instant = 6, avant = 0, dernier;

  function preparer() {
    const prog = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'], [gl.FRAGMENT_SHADER, SOIE]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    place = nom => gl.getUniformLocation(prog, nom);
    dernier = '';
  }

  function dessiner(ms) {
    requestAnimationFrame(dessiner); // le navigateur met en pause tout seul quand l'onglet est caché
    if (ms - avant < 32 || $('#fond').hidden || document.documentElement.classList.contains('film-visible') || gl.isContextLost()) return; // 30 images par seconde, rien en mode cuisine
    const l = Math.round(toile.clientWidth * .6), h = Math.round(toile.clientHeight * .6), mode = document.documentElement.dataset.mode;
    if (!calme.matches) instant += Math.min(ms - avant, 100) / 1000 * .085;
    avant = ms;
    const etat = [l, h, mode, instant].join();
    if (etat === dernier) return;
    dernier = etat;
    if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; }
    gl.viewport(0, 0, l, h);
    gl.uniform2f(place('taille'), l, h);
    gl.uniform1f(place('t'), instant);
    gl.uniform1f(place('clair'), mode === 'clair' ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  toile.addEventListener('webglcontextlost', e => e.preventDefault()); // un téléphone peut libérer la carte graphique
  toile.addEventListener('webglcontextrestored', preparer);
  preparer();
  requestAnimationFrame(dessiner);
})();
