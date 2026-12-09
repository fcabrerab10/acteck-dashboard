// Detalle para pintar con IA (2026-12-08). Fernando: «ponle muchísimo detalle al 3D para facilitarle la pintura a la IA».
// Un render liso (pisos de un color, áreas vacías) la IA lo toma como boceto e inventa; con textura de verdad (duela,
// loseta, alfombra modular, concreto con juntas, aplanado, pasto, asfalto) sólo cambia el estilo, como con la foto del mapa.
// `texturizar(raiz)` recorre las mallas ANTES de fusionarlas y a las superficies grandes les pone una textura de canvas
// según su tamaño y color, con el color original encima (la textura es casi blanca y se multiplica).
import * as THREE from 'three';

const PXM = 96; // pixeles de textura por metro
const cache = new Map();
function lienzo(tipo, semilla = 1) {
  const k = `${tipo}`; if (cache.has(k)) return cache.get(k);
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
  let s = semilla * 9301 + 49297; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const ruido = (n, a, tam = 2) => { for (let i = 0; i < n; i++) { const v = 255 - r() * a; c.fillStyle = `rgba(${v},${v},${v},${.25 + r() * .35})`; c.fillRect(r() * N, r() * N, tam + r() * tam, tam + r() * tam); } };
  c.fillStyle = '#fff'; c.fillRect(0, 0, N, N);
  const M = N / (512 / PXM); // pixeles por metro dentro del lienzo (512 px = 5.33 m)
  if (tipo === 'duela') { // tablones de 15 cm con veta y juntas desfasadas
    const h = M * .15;
    for (let y = 0, f = 0; y < N; y += h, f++) {
      const tono = 225 + r() * 30; c.fillStyle = `rgb(${tono},${tono - 6},${tono - 14})`; c.fillRect(0, y, N, h);
      for (let v = 0; v < 6; v++) { c.strokeStyle = `rgba(120,80,40,${.08 + r() * .1})`; c.lineWidth = 1; c.beginPath(); const yy = y + r() * h; c.moveTo(0, yy); for (let x = 0; x < N; x += 32) c.lineTo(x, yy + Math.sin(x * .02 + v) * 2); c.stroke(); }
      c.fillStyle = 'rgba(90,60,30,.35)'; c.fillRect(0, y, N, 1.5);
      for (let x = (f % 3) * M * .4; x < N; x += M * 1.2) c.fillRect(x, y, 1.5, h);
    }
  } else if (tipo === 'loseta') { // losetas de 50 cm con boquilla y variación
    const t = M * .5;
    for (let y = 0; y < N; y += t) for (let x = 0; x < N; x += t) { const v = 232 + r() * 22; c.fillStyle = `rgb(${v},${v - 3},${v - 8})`; c.fillRect(x, y, t, t); }
    ruido(1400, 40, 1.5); c.fillStyle = 'rgba(110,100,90,.5)'; for (let a = 0; a < N; a += t) { c.fillRect(a, 0, 2, N); c.fillRect(0, a, N, 2); }
  } else if (tipo === 'alfombra') { // alfombra modular de 50 cm, cuadros a contrapelo y fibra
    const t = M * .5;
    for (let y = 0, i = 0; y < N; y += t, i++) for (let x = 0, j = 0; x < N; x += t, j++) {
      const v = (i + j) % 2 ? 236 : 222; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, y, t, t);
      c.strokeStyle = 'rgba(0,0,0,.05)'; for (let k = 0; k < t; k += 4) { c.beginPath(); if ((i + j) % 2) { c.moveTo(x + k, y); c.lineTo(x + k, y + t); } else { c.moveTo(x, y + k); c.lineTo(x + t, y + k); } c.stroke(); }
    }
    ruido(5000, 50, 1); c.fillStyle = 'rgba(60,60,60,.18)'; for (let a = 0; a < N; a += t) { c.fillRect(a, 0, 1, N); c.fillRect(0, a, N, 1); }
  } else if (tipo === 'concreto') { // concreto pulido con manchas y juntas cada 3 m
    for (let i = 0; i < 160; i++) { const v = 215 + r() * 40, R = 10 + r() * 60; const g = c.createRadialGradient(r() * N, r() * N, 0, 0, 0, 0); c.fillStyle = `rgba(${v},${v},${v},.18)`; c.beginPath(); c.arc(r() * N, r() * N, R, 0, 7); c.fill(); void g; }
    ruido(3000, 60, 1.2); c.fillStyle = 'rgba(80,80,80,.35)'; for (let a = 0; a < N; a += M * 3) { c.fillRect(a, 0, 1.5, N); c.fillRect(0, a, N, 1.5); }
  } else if (tipo === 'aplanado') { // muro con aplanado fino
    ruido(4000, 35, 1.4);
  } else if (tipo === 'pasto') { // pasto con briznas y manchas
    for (let i = 0; i < 220; i++) { const v = 200 + r() * 55; c.fillStyle = `rgba(${v},${v},${v - 20},.25)`; c.beginPath(); c.arc(r() * N, r() * N, 8 + r() * 40, 0, 7); c.fill(); }
    for (let i = 0; i < 9000; i++) { const x = r() * N, y = r() * N, v = 150 + r() * 105; c.strokeStyle = `rgba(${v},${v},${v * .9},.5)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 3 - 1.5, y - 2 - r() * 4); c.stroke(); }
  } else if (tipo === 'asfalto') { // asfalto con grano y parches
    ruido(9000, 90, 1.2); for (let i = 0; i < 40; i++) { const v = 205 + r() * 30; c.fillStyle = `rgba(${v},${v},${v},.3)`; c.fillRect(r() * N, r() * N, 20 + r() * 80, 10 + r() * 40); }
  } else if (tipo === 'madera') { // muebles de madera: veta
    for (let y = 0; y < N; y += 3) { const v = 225 + Math.sin(y * .05) * 15 + r() * 10; c.fillStyle = `rgb(${v},${v - 8},${v - 18})`; c.fillRect(0, y, N, 3); }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  cache.set(k, t); return t;
}

// Qué textura le toca a una superficie según su color (HSL) y si es piso, muro o mueble
function tipoDe(col, piso, grande) {
  const h = {}; col.getHSL(h);
  if (piso) {
    if (h.h > .2 && h.h < .4 && h.s > .25 && h.l < .6 && grande) return 'pasto';
    if (h.s < .08 && h.l < .45) return 'asfalto';
    if (h.h > .04 && h.h < .12 && h.s > .3 && h.l < .55) return 'duela';
    if (h.s < .12 && h.l < .7) return 'concreto';
    if (h.l > .78 && h.s < .35) return 'loseta';
    return 'alfombra';
  }
  if (h.h > .03 && h.h < .12 && h.s > .3 && h.l < .5) return 'madera';
  return 'aplanado';
}

export function texturizar(raiz) {
  raiz.updateMatrixWorld(true);
  const quitar = [];
  raiz.traverse((o) => {
    if (!o.isMesh || !o.geometry?.parameters || o.material?.transparent || o.material?.map) return;
    const p = o.geometry.parameters, w = p.width, h = p.height, d = p.depth;
    if (!(w && h && d)) return; // sólo cajas
    const sc = new THREE.Vector3(); o.getWorldScale(sc);
    const W = w * sc.x, H = h * sc.y, D = d * sc.z;
    const piso = H < .07 && W * D > 1.5, muro = H > .9 && Math.min(W, D) < .4 && Math.max(W, D) > 1.5, mueble = H > .02 && W * D > .25 && W * D < 6 && !piso && !muro;
    if (!piso && !muro && !mueble) return;
    const col = o.material.color?.clone?.(); if (!col) return;
    const tipo = tipoDe(col, piso, W * D > 40), base = lienzo(tipo);
    const tex = base.clone(); tex.needsUpdate = true;
    const lado = 512 / PXM; tex.repeat.set(Math.max(W, D) / lado, (piso ? Math.min(W, D) : H) / lado);
    if (piso && D > W) tex.rotation = Math.PI / 2;
    const m = o.material.clone(); m.map = tex; m.needsUpdate = true; o.material = m;
    void quitar;
  });
}

// Detalle suelto encima de escritorios y pisos: papeles, tazas, plumas, cables, botes de basura (con semilla, determinista)
export function sembrarDetalle(raiz, T, semilla = 3) {
  let s = semilla; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  raiz.updateMatrixWorld(true);
  const tapas = [];
  raiz.traverse((o) => { if (o.isMesh && o.geometry?.parameters?.width === 1.6 && o.geometry.parameters.depth === .8) tapas.push(o); }); // cubiertas de T.escritorio
  for (const tp of tapas) {
    const pos = new THREE.Vector3(); tp.getWorldPosition(pos); const q = new THREE.Quaternion(); tp.getWorldQuaternion(q); const ry = new THREE.Euler().setFromQuaternion(q).y;
    const loc = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); return [pos.x + v.x, pos.z + v.z]; };
    const y = pos.y + .03;
    for (let k = 0; k < 2 + Math.floor(r() * 3); k++) { const [x, z] = loc(-.7 + r() * .5, -.25 + r() * .5); T.caja(.21, .004 + k * .003, .29, 0xfbf8f0, x, y, z, raiz, { liso: true }); }
    if (r() < .7) { const [x, z] = loc(.35 + r() * .2, .1 + r() * .15); T.cil(.04, .035, .09, [0xe8513a, 0xf4f1ea, 0x2f6db0, 0x3f8a33][Math.floor(r() * 4)], x, y, z, raiz); }
    if (r() < .5) { const [x, z] = loc(-.2, .25); T.planta(x, z, Math.floor(r() * 2), .35, raiz).position.y = y; }
    if (r() < .6) { const [x, z] = loc(.65, .35); T.cil(.13, .11, .32, 0x55585e, x, 0, z, raiz); }
  }
}
