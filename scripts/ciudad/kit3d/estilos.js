// Estilos de render para Acteck Ciudad (muestras a detalle). Cada estilo sabe hacer sus primitivas y su material,
// y trae su filtro de postproceso (o ninguno). Todas las escenas se construyen con estas primitivas, así el mismo
// modelo se ve en los 7 estilos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const LEGO = [0xc91a09, 0x0055bf, 0xf2cd37, 0x237841, 0xf4f4f4, 0x1b2a34, 0xfc97ac, 0xa0a5a9, 0x6c6e68, 0x582a12, 0xe4cd9e, 0xfe8a18, 0x75b5d4, 0x958a73];
const cercano = (c) => { const a = new THREE.Color(c); let mejor = LEGO[0], d = 9; for (const l of LEGO) { const b = new THREE.Color(l), x = (a.r - b.r) ** 2 + (a.g - b.g) ** 2 * 1.2 + (a.b - b.b) ** 2; if (x < d) { d = x; mejor = l; } } return mejor; };
const pastel = (c) => new THREE.Color(c).lerp(new THREE.Color(0xfff6ee), .12).getHex();
const viva = (k) => (c) => { const x = new THREE.Color(c), h = {}; x.getHSL(h); return x.setHSL(h.h, Math.min(1, h.s * k), h.l).getHex(); };
const ruido = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + Math.sin(p.getX(i) * 9.1 + p.getY(i) * 4.3) * Math.cos(p.getZ(i) * 6.7) * k; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
const grad = (() => { const d = new Uint8Array([110, 190, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const cache = new Map();
const mat = (clave, crear) => { if (!cache.has(clave)) cache.set(clave, crear()); return cache.get(clave); };

export const ESTILOS = [
  { id: 'mini', nom: 'Mini World', des: 'Maqueta pintada en pixel: colores cálidos, azoteas rojas, árboles frondosos y luz de tarde', col: viva(1.05),
    mat: (c, o = {}) => mat(`mini${c}${o.vidrio ? 'v' : ''}`, () => new THREE.MeshLambertMaterial({ color: c, transparent: !!o.vidrio, opacity: o.vidrio ? .55 : 1 })),
    caja: (w, h, d) => new THREE.BoxGeometry(w, h, d), esfera: (r, s = 14) => new THREE.SphereGeometry(r, s, Math.max(8, s * .7 | 0)), cil: (rt, rb, h, s = 14) => new THREE.CylinderGeometry(rt, rb, h, s),
    cabeza: 1, post: 'pintado', pr: .5, fondo: 0xc9b58c, luz: 1, sol: 0xffd9a8, solI: 3.1, hemiI: 1.25, cielo: 0xcfe0ff, suelo: 0x8a6a4a },
  { id: 'pixel', nom: 'Pixel art', des: 'Pixel grande, paleta corta y contorno oscuro de un pixel', col: viva(1.25),
    mat: (c, o = {}) => mat(`px${c}${o.vidrio ? 'v' : ''}`, () => new THREE.MeshLambertMaterial({ color: c, transparent: !!o.vidrio, opacity: o.vidrio ? .6 : 1 })),
    caja: (w, h, d) => new THREE.BoxGeometry(w, h, d), esfera: (r) => new THREE.SphereGeometry(r, 10, 8), cil: (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 10),
    cabeza: 1.35, post: 'pixel', pr: .3, fondo: 0x8fb560, luz: 1 },
  { id: 'vector', nom: 'Isométrico tierno', des: 'Vector redondeado, sombreado en tres tonos, contorno suave y pastel', col: pastel,
    mat: (c, o = {}) => mat(`tn${c}${o.vidrio ? 'v' : ''}`, () => new THREE.MeshToonMaterial({ color: c, gradientMap: grad, transparent: !!o.vidrio, opacity: o.vidrio ? .5 : 1 })),
    caja: (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * .14), esfera: (r) => new THREE.SphereGeometry(r, 28, 18), cil: (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 28),
    cabeza: 1.75, post: 'toon', pr: 1, fondo: 0xfbe6da, luz: .85 },
  { id: 'voxel', nom: 'Vóxel', des: 'Todo de cubitos, esquinas rectas y colores sólidos', col: (c) => c,
    mat: (c, o = {}) => mat(`vx${c}${o.vidrio ? 'v' : ''}`, () => new THREE.MeshLambertMaterial({ color: c, transparent: !!o.vidrio, opacity: o.vidrio ? .6 : 1 })),
    caja: (w, h, d) => new THREE.BoxGeometry(w, h, d), esfera: (r) => new THREE.BoxGeometry(r * 1.75, r * 1.75, r * 1.75), cil: (rt, rb, h) => new THREE.BoxGeometry(Math.max(rt, rb) * 1.75, h, Math.max(rt, rb) * 1.75),
    cabeza: 1.55, post: null, pr: 1, fondo: 0xcfe3d8, luz: 1 },
  { id: 'lowpoly', nom: 'Low-poly', des: 'Facetas planas, pocas caras y luz suave', col: (c) => c,
    mat: (c, o = {}) => mat(`lp${c}${o.vidrio ? 'v' : ''}`, () => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .82, transparent: !!o.vidrio, opacity: o.vidrio ? .55 : 1 })),
    caja: (w, h, d) => new THREE.BoxGeometry(w, h, d), esfera: (r) => new THREE.IcosahedronGeometry(r, 0), cil: (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 7),
    cabeza: 1.25, post: null, pr: 1, fondo: 0xd9e7ef, luz: 1 },
  { id: 'plastilina', nom: 'Plastilina', des: 'Todo redondeado, mate y con huellitas de modelado', col: viva(1.2),
    mat: (c, o = {}) => mat(`pl${c}${o.vidrio ? 'v' : ''}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, transparent: !!o.vidrio, opacity: o.vidrio ? .55 : 1 })),
    caja: (w, h, d) => ruido(new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * .32), .014), esfera: (r) => ruido(new THREE.SphereGeometry(r, 26, 18), .025), cil: (rt, rb, h) => ruido(new THREE.CylinderGeometry(rt, rb, h, 22), .012),
    cabeza: 1.7, post: null, pr: 1, fondo: 0xffe3d9, luz: 1.05 },
  { id: 'bloques', nom: 'Bloques de juguete', des: 'Piezas de plástico brillante con botoncitos, cara amarilla', col: cercano,
    mat: (c, o = {}) => mat(`lg${c}${o.vidrio ? 'v' : ''}`, () => new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0x3a3a3a, transparent: !!o.vidrio, opacity: o.vidrio ? .6 : 1 })),
    caja: (w, h, d) => new THREE.BoxGeometry(w, h, d), esfera: (r) => new THREE.CylinderGeometry(r, r, r * 1.5, 20), cil: (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 20),
    cabeza: 1.55, post: null, pr: 1, fondo: 0xdfe8ee, botones: true, piel: 0xf2cd37, luz: 1 },
];

// ── Filtros ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const COMUN = `uniform sampler2D tDiffuse; uniform vec2 res; varying vec2 vUv; vec3 tx(vec2 o){ return texture2D(tDiffuse, vUv + o / res).rgb; } float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float borde(float k){ float gx = lum(tx(vec2(k,0.)))-lum(tx(vec2(-k,0.))), gy = lum(tx(vec2(0.,k)))-lum(tx(vec2(0.,-k))); return length(vec2(gx,gy)); }`;
export const FILTROS = {
  pintado: `${COMUN} void main(){ vec3 m[4]; float s[4]; vec2 q[4]; q[0]=vec2(-1.,-1.); q[1]=vec2(0.,-1.); q[2]=vec2(-1.,0.); q[3]=vec2(0.,0.);
    for (int k=0;k<4;k++){ vec3 a=vec3(0.); vec3 b=vec3(0.); for(int i=0;i<2;i++) for(int j=0;j<2;j++){ vec3 c=tx(q[k]+vec2(float(i),float(j))); a+=c; b+=c*c; } m[k]=a/4.; vec3 v=b/4.-m[k]*m[k]; s[k]=v.r+v.g+v.b; }
    vec3 c=m[0]; float mn=s[0]; for(int k=1;k<4;k++){ if(s[k]<mn){mn=s[k]; c=m[k];} }
    c=mix(c, tx(vec2(0.)), .5);
    float l=lum(c); c=mix(vec3(l),c,1.18); c*=vec3(1.04,1.,.9); c=(c-.45)*1.08+.46;
    float verde=smoothstep(.0,.05,c.g-max(c.r,c.b)); c=mix(c, c*vec3(1.02,.98,.78), verde*.55);
    c=mix(c, c*vec3(.82,.86,1.12), (1.-smoothstep(.04,.2,l))*.6);
    c=mix(c, c*vec3(.45,.36,.34), smoothstep(.08,.26,borde(1.))*.5);
    c=floor(c*22.+.5)/22.;
    float n=fract(sin(dot(floor(vUv*res), vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.018; gl_FragColor=vec4(c,1.); }`,
  pixel: `${COMUN} void main(){ vec3 c=tx(vec2(0.)); c=floor(c*7.+.5)/7.; float e=smoothstep(.16,.32,borde(1.)); c=mix(c, vec3(.12,.09,.13), e*.75); gl_FragColor=vec4(c,1.); }`,
  toon: `${COMUN} void main(){ vec3 c=tx(vec2(0.)); float e=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ e=max(e, abs(lum(tx(vec2(float(i),float(j))*1.4))-lum(c))); } c=mix(vec3(lum(c)),c,1.4); c=mix(c, vec3(.4,.27,.34), smoothstep(.14,.28,e)*.85); gl_FragColor=vec4(c,1.); }`,
};

// ── Material con textura (fachadas) en el estilo que toque ────────────────────────────────────────────────────
export function conMapa(E, tex) {
  return mat(`map${E.id}${tex.uuid}`, () => {
    const o = { map: tex };
    if (E.id === 'vector') return new THREE.MeshToonMaterial({ ...o, gradientMap: grad });
    if (E.id === 'lowpoly') return new THREE.MeshStandardMaterial({ ...o, flatShading: true, roughness: .82 });
    if (E.id === 'plastilina') return new THREE.MeshStandardMaterial({ ...o, roughness: 1 });
    if (E.id === 'bloques') return new THREE.MeshPhongMaterial({ ...o, shininess: 90, specular: 0x3a3a3a });
    return new THREE.MeshLambertMaterial(o);
  });
}

// ── Texto en textura (letreros, logos) ──────────────────────────────────────────────────────────────────────────
export function texto(t, { fondo = '#e8513a', color = '#ffffff', w = 512, h = 128, fuente = '600 84px Fredoka, Nunito, sans-serif', pixel = false } = {}) {
  const k = `${t}|${fondo}|${color}|${w}|${h}|${pixel}`;
  return mat('tx' + k, () => {
    const cv = document.createElement('canvas'); cv.width = pixel ? w / 4 : w; cv.height = pixel ? h / 4 : h; const g = cv.getContext('2d');
    if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, cv.width, cv.height); }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = pixel ? fuente.replace(/\d+px/, (m) => `${parseInt(m) / 4}px`) : fuente; g.fillText(t, cv.width / 2, cv.height / 2 + 4);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; if (pixel) tex.magFilter = tex.minFilter = THREE.NearestFilter; return tex;
  });
}
