// Biblioteca de modelos a detalle (unidades = metros). Todo se arma con las primitivas del estilo E, así el mismo
// modelo sirve para los 7 estilos.
import * as THREE from 'three';
import { texto } from './estilos.js';

export function taller(E, raiz) {
  const C = (c) => E.col(c);
  const sombra = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const malla = (geo, c, x, y, z, p = raiz, o = {}) => { const m = sombra(new THREE.Mesh(geo, E.mat(o.crudo ? c : C(c), o))); m.position.set(x, y, z); if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; p.add(m); return m; };
  const caja = (w, h, d, c, x, y, z, p = raiz, o = {}) => {
    const m = malla(E.caja(w, h, d), c, x, y + h / 2, z, p, o);
    if (E.botones && !o.liso && w * d <= 24 && w >= .5 && d >= .5) for (let i = .4; i < w - .05; i += .8) for (let j = .4; j < d - .05; j += .8) malla(new THREE.CylinderGeometry(.12, .12, .09, 12), c, x - w / 2 + i, y + h + .045, z - d / 2 + j, p, o);
    return m;
  };
  const esf = (r, c, x, y, z, p = raiz, o = {}) => malla(E.esfera(r), c, x, y, z, p, o);
  const cil = (rt, rb, h, c, x, y, z, p = raiz, o = {}) => malla(E.cil(rt, rb, h), c, x, y + h / 2, z, p, o);
  const grupo = (x, y, z, ry = 0, p = raiz) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };
  const letrero = (t, w, h, x, y, z, ry = 0, p = raiz, est = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texto(t, { ...est, pixel: E.post === 'pixel' }), transparent: !est.fondo && est.fondo !== undefined })); m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m; };
  const rueda = (x, y, z, r, ancho, p) => { const g = grupo(x, y, z, 0, p); malla(E.cil(r, r, ancho), 0x232326, 0, 0, 0, g, { rz: Math.PI / 2 }); malla(E.cil(r * .55, r * .55, ancho + .02), 0xc9c6bf, 0, 0, 0, g, { rz: Math.PI / 2 }); return g; };

  // ── Persona a detalle ───────────────────────────────────────────────────────────────────────────────────────────
  const PIELES = [0xf0c9a0, 0xe0b089, 0xc58b62, 0x8d5a3b], PELOS = [0x2a2120, 0x5a3a24, 0x1c1a1a, 0xa0703c, 0x7a5236];
  function persona({ x = 0, z = 0, ry = 0, ropa = 0x2f6db0, pantalon = 0x34384a, pose = 'parado', peinado = 'corto', chaleco = false, casco = false, lentes = false, falda = false, i = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), k = E.cabeza, piel = E.piel ?? PIELES[i % 4], pelo = PELOS[(i * 3 + 1) % 5];
    const sent = pose === 'sentado', camina = pose === 'caminando', y0 = sent ? .45 : .82;
    if (!sent) {
      const zp = camina ? .12 : 0;
      [-1, 1].forEach((s) => { const pz = s * zp; caja(.13, .45, .14, falda ? piel : pantalon, s * .1, .37, pz, g); caja(.14, .42, .15, pantalon, s * .1, .01 + .38 * 0 + .0, pz, g, { liso: true }); caja(.15, .08, .26, 0x2b2622, s * .1, 0, pz + .05, g, { liso: true }); });
    } else { caja(.36, .14, .5, pantalon, 0, .4, .14, g, { liso: true }); [-1, 1].forEach((s) => { caja(.13, .42, .14, pantalon, s * .1, 0, .36, g, { liso: true }); caja(.15, .08, .26, 0x2b2622, s * .1, 0, .42, g, { liso: true }); }); }
    if (falda) caja(.42, .38, .3, pantalon, 0, y0 - .3, 0, g, { liso: true });
    caja(.42, .56, .25, ropa, 0, y0, 0, g, { liso: true });                                   // torso
    if (chaleco) { caja(.44, .4, .27, 0xff8a1e, 0, y0 + .1, 0, g, { liso: true }); caja(.45, .05, .28, 0xf4f1ea, 0, y0 + .28, 0, g, { liso: true }); }
    // brazos (saluda: brazo derecho arriba)
    [-1, 1].forEach((s) => {
      const arriba = pose === 'saludando' && s === 1, br = grupo(s * .27, y0 + .5, 0, 0, g);
      br.rotation.z = arriba ? s * 2.6 : s * .08; br.rotation.x = camina ? (s > 0 ? .4 : -.4) : sent ? -1.1 : 0;
      caja(.11, .5, .12, ropa, 0, -.5, 0, br, { liso: true }); esf(.065, piel, 0, -.56, 0, br, { crudo: !!E.piel });
    });
    cil(.06, .06, .08, piel, 0, y0 + .56, 0, g, { crudo: !!E.piel });                             // cuello
    const cab = grupo(0, y0 + .64 + .12 * k, 0, 0, g);
    esf(.13 * k, piel, 0, 0, 0, cab, { crudo: !!E.piel });
    const pe = esf(.137 * k, pelo, 0, .035 * k, -.02 * k, cab); pe.scale.set(1, .72, 1);
    if (peinado === 'largo') caja(.24 * k, .26 * k, .1 * k, pelo, 0, -.2 * k, -.08 * k, cab, { liso: true });
    if (peinado === 'chongo') esf(.06 * k, pelo, 0, .14 * k, -.06 * k, cab);
    if (casco) { const c = esf(.15 * k, 0xffd23f, 0, .05 * k, 0, cab); c.scale.set(1.05, .6, 1.05); }
    [-1, 1].forEach((s) => { const o = esf(.024 * k, 0x231b22, s * .048 * k, .005 * k, .118 * k, cab, { crudo: true }); o.scale.z = .5; esf(.008 * k, 0xffffff, s * .048 * k + .008 * k, .014 * k, .13 * k, cab, { crudo: true }); if (k > 1.3) { const m = esf(.022 * k, 0xff9aa8, s * .075 * k, -.04 * k, .105 * k, cab, { crudo: true }); m.scale.z = .4; } });
    caja(.05 * k, .012 * k, .01, 0x8a3a3a, 0, -.055 * k, .125 * k, cab, { crudo: true, liso: true });
    if (lentes) { [-1, 1].forEach((s) => malla(new THREE.TorusGeometry(.036 * k, .0045 * k, 6, 18), 0x3a2a2a, s * .048 * k, .005 * k, .132 * k, cab, { crudo: true })); caja(.03 * k, .006 * k, .006 * k, 0x3a2a2a, 0, .008 * k, .134 * k, cab, { crudo: true, liso: true }); }
    return g;
  }

  // ── Muebles de oficina ──────────────────────────────────────────────────────────────────────────────────────────
  function escritorio(x, z, ry = 0, p = raiz) {
    const g = grupo(x, 0, z, ry, p);
    caja(1.6, .05, .8, 0xf4efe4, 0, .72, 0, g, { liso: true }); [[-.75, -.35], [.75, -.35], [-.75, .35], [.75, .35]].forEach(([a, b]) => caja(.05, .72, .05, 0x9a9690, a, 0, b, g, { liso: true }));
    caja(1.5, .4, .03, 0xe7e1d4, 0, .32, -.37, g, { liso: true });
    caja(.62, .38, .04, 0x2b2d33, 0, .95, -.25, g, { liso: true }); caja(.56, .32, .01, 0x76b6dc, 0, .98, -.228, g, { liso: true }); caja(.06, .2, .06, 0x55575d, 0, .77, -.27, g, { liso: true });
    caja(.45, .02, .15, 0x3a3c42, 0, .77, .05, g, { liso: true }); caja(.06, .02, .09, 0x3a3c42, .32, .77, .06, g, { liso: true });
    cil(.04, .035, .09, 0xe8513a, -.58, .77, .1, g); caja(.22, .01, .3, 0xfdfbf6, .55, .77, -.05, g, { liso: true }); caja(.2, .01, .28, 0xf5f0e6, .56, .785, -.04, g, { liso: true });
    return g;
  }
  function silla(x, z, ry = 0, c = 0x3a3f52, p = raiz) {
    const g = grupo(x, 0, z, ry, p);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; caja(.26, .03, .04, 0x2a2a2e, Math.cos(a) * .13, .05, Math.sin(a) * .13, g, { liso: true, ry: -a }); esf(.03, 0x1e1e20, Math.cos(a) * .26, .03, Math.sin(a) * .26, g); }
    cil(.025, .025, .35, 0x77797f, 0, .07, 0, g); caja(.46, .08, .46, c, 0, .42, 0, g, { liso: true }); caja(.44, .5, .07, c, 0, .5, .22, g, { liso: true });
    return g;
  }
  function planta(x, z, tipo = 0, s = 1, p = raiz) {
    const g = grupo(x, 0, z, 0, p);
    cil(.17 * s, .13 * s, .32 * s, [0xc77b52, 0xf4f1ea, 0x5b6b68][tipo % 3], 0, 0, 0, g); cil(.15 * s, .15 * s, .02, 0x4a3a2a, 0, .31 * s, 0, g);
    if (tipo === 1) for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const h = malla(E.caja(.06 * s, .55 * s, .015), 0x3f8a33, Math.cos(a) * .05 * s, .55 * s, Math.sin(a) * .05 * s, g); h.rotation.z = Math.cos(a) * .35; h.rotation.x = Math.sin(a) * .35; }
    else { esf(.32 * s, 0x3f8a33, 0, .65 * s, 0, g); esf(.2 * s, 0x5aa83c, -.1 * s, .82 * s, -.08 * s, g); esf(.1 * s, 0x8fd05a, -.14 * s, .93 * s, -.12 * s, g); }
    return g;
  }
  function librero(x, z, ry = 0, p = raiz) {
    const g = grupo(x, 0, z, ry, p);
    caja(1.6, 1.9, .38, 0x8a5a3a, 0, 0, 0, g, { liso: true }); caja(1.5, 1.8, .3, 0x6e4529, 0, .05, .05, g, { liso: true });
    const cols = [0xe8513a, 0x2f6db0, 0xffc46b, 0x3f8a33, 0x7a4fa0, 0xf4f1ea, 0x1f9e9a];
    [.12, .72, 1.32].forEach((y, f) => { caja(1.5, .03, .32, 0x8a5a3a, 0, y, .05, g, { liso: true }); for (let i = 0; i < 9; i++) { const h = .34 + ((i * 7 + f) % 4) * .05; caja(.1, h, .25, cols[(i + f * 3) % cols.length], -.62 + i * .15, y + .03, .07, g, { liso: true }); } });
    return g;
  }
  function ventana(w, h, x, y, z, ry = 0, p = raiz) {
    const g = grupo(x, y, z, ry, p);
    caja(w, h, .06, 0xa9d4ea, 0, 0, 0, g, { liso: true, vidrio: true }); caja(w + .12, .08, .12, 0xf4f1ea, 0, -.04, 0, g, { liso: true }); caja(w + .12, .08, .12, 0xf4f1ea, 0, h - .04, 0, g, { liso: true });
    [-w / 2, 0, w / 2].forEach((a) => caja(.07, h, .1, 0xf4f1ea, a, 0, 0, g, { liso: true }));
    return g;
  }

  // ── Ciudad ──────────────────────────────────────────────────────────────────────────────────────────────────────
  function casa({ x, z, ry = 0, w = 7, d = 8, pisos = 2, muro = 0xf1dcc0, acento = 0xc0502e, p = raiz }) {
    const g = grupo(x, 0, z, ry, p), H = pisos * 2.9;
    caja(w, H, d, muro, 0, 0, 0, g, { liso: true }); caja(w + .2, .25, d + .2, 0xe9e2d4, 0, H, 0, g, { liso: true });
    caja(w + .2, .6, .15, muro, 0, H, d / 2 + .05, g, { liso: true }); caja(w + .2, .6, .15, muro, 0, H, -d / 2 - .05, g, { liso: true }); caja(.15, .6, d + .2, muro, w / 2 + .05, H, 0, g, { liso: true }); caja(.15, .6, d + .2, muro, -w / 2 - .05, H, 0, g, { liso: true });
    // tinaco y boiler en la azotea
    const t = grupo(w / 2 - 1.3, H + .25, -d / 2 + 1.3, 0, g); cil(.55, .55, 1.1, 0x2b2b2e, 0, 0, 0, t); cil(.45, .5, .2, 0x3a3a3e, 0, 1.1, 0, t); caja(1.3, .5, 1.3, 0xb9b4aa, 0, -.5 + .5, 0, t, { liso: true });
    caja(.9, .6, .6, 0xe9e2d4, -w / 2 + 1, H + .25, -d / 2 + .8, g, { liso: true });
    for (let f = 0; f < pisos; f++) { const y = .9 + f * 2.9; [-w / 4, w / 4].forEach((a, i) => { if (f === 0 && i === 0) return; ventana(1.3, 1.2, a, y, d / 2 + .02, 0, g); }); [-d / 4, d / 4].forEach((a) => ventana(1.1, 1.2, w / 2 + .02, y, a, Math.PI / 2, g)); }
    caja(1, 2.1, .08, 0x8a5a3a, -w / 4, 0, d / 2 + .04, g, { liso: true }); caja(.08, .08, .02, 0xffd23f, -w / 4 + .35, 1, d / 2 + .09, g, { liso: true, crudo: true });
    caja(w, .4, .08, acento, 0, 2.6, d / 2 + .05, g, { liso: true });
    return g;
  }
  function tienda({ x, z, ry = 0, nombre = 'acteck.', toldo = [0xe8513a, 0xfdfbf6], p = raiz }) {
    const g = grupo(x, 0, z, ry, p), w = 9, d = 7, H = 3.6;
    caja(w, H, d, 0xf6f1e6, 0, 0, 0, g, { liso: true }); caja(w + .2, .3, d + .2, 0xd9d2c4, 0, H, 0, g, { liso: true });
    caja(w - 1.4, 2.2, .06, 0xa9d4ea, 0, .3, d / 2 + .02, g, { liso: true, vidrio: true });
    for (let i = 0; i < 8; i++) caja(w / 8, .14, 1.4, toldo[i % 2], -w / 2 + w / 16 + i * w / 8, 2.65, d / 2 + .7, g, { liso: true, rx: -.25 });
    letrero(nombre, 5, 1, 0, 3.15, d / 2 + .06, 0, g, { fondo: '#e8513a', color: '#ffffff' });
    for (let i = 0; i < 4; i++) caja(1, .9, .6, [0xffc46b, 0x7fb8ec, 0x7cc6a0, 0xff8fab][i], -3 + i * 2, .3, d / 2 - 1, g, { liso: true });
    return g;
  }
  function torre({ x, z, p = raiz }) {
    const g = grupo(x, 0, z, 0, p), w = 8, d = 8, pis = 6;
    for (let f = 0; f < pis; f++) { caja(w, .5, d, 0xe9e5dc, 0, f * 3, 0, g, { liso: true }); caja(w - .3, 2.5, d - .3, 0x8fc3dd, 0, f * 3 + .5, 0, g, { liso: true, vidrio: true }); for (let i = -3; i <= 3; i += 1.5) { caja(.12, 2.5, .12, 0xe9e5dc, i, f * 3 + .5, d / 2 - .1, g, { liso: true }); caja(.12, 2.5, .12, 0xe9e5dc, w / 2 - .1, f * 3 + .5, i, g, { liso: true }); } }
    caja(w, .6, d, 0xe9e5dc, 0, pis * 3, 0, g, { liso: true }); caja(2.4, 1.6, 2, 0xb9b4aa, 1.5, pis * 3 + .6, -1, g, { liso: true });
    return g;
  }
  function poste(x, z, ry = 0, p = raiz) { const g = grupo(x, 0, z, ry, p); cil(.07, .09, 5.5, 0x55585e, 0, 0, 0, g); caja(1.2, .08, .1, 0x55585e, .55, 5.4, 0, g, { liso: true }); caja(.4, .12, .25, 0xfff2c4, 1.1, 5.3, 0, g, { liso: true, crudo: true }); return g; }
  function semaforo(x, z, ry = 0, p = raiz) { const g = grupo(x, 0, z, ry, p); cil(.06, .07, 3.2, 0x3a3c42, 0, 0, 0, g); caja(.3, .85, .25, 0x2b2b2e, 0, 3.2, 0, g, { liso: true }); [0xe0563f, 0xf2c23a, 0x3aa35b].forEach((c, i) => esf(.08, c, 0, 3.92 - i * .26, .13, g, { crudo: true })); return g; }
  function banca(x, z, ry = 0, p = raiz) { const g = grupo(x, 0, z, ry, p); caja(1.6, .06, .45, 0x9a6a3a, 0, .45, 0, g, { liso: true }); caja(1.6, .4, .05, 0x9a6a3a, 0, .55, -.2, g, { liso: true }); [-.7, .7].forEach((a) => caja(.06, .45, .4, 0x3a3c42, a, 0, 0, g, { liso: true })); return g; }
  function arbol(x, z, tipo = 0, s = 1, p = raiz) {
    const g = grupo(x, 0, z, 0, p);
    if (tipo === 2) { cil(.16 * s, .22 * s, 5 * s, 0x9a7a54, 0, 0, 0, g); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, h = malla(E.caja(.35 * s, .05, 2.2 * s), 0x4f9a35, Math.cos(a) * .9 * s, 5 * s, Math.sin(a) * .9 * s, g); h.rotation.y = -a + Math.PI / 2; h.rotation.x = .35; } return g; }
    cil(.14 * s, .2 * s, 1.8 * s, 0x7a5a3a, 0, 0, 0, g);
    const c1 = tipo === 1 ? 0x2f6b2a : 0x3f8a33, c2 = tipo === 1 ? 0x4f8f3a : 0x5aa83c;
    [[0, 2.7, 0, 1.4], [.7, 2.3, .4, .9], [-.6, 2.4, .5, .85], [.2, 3.3, -.3, .9]].forEach(([a, b, c, r]) => esf(r * s, c1, a * s, b * s, c * s, g));
    esf(.7 * s, c2, -.3 * s, 3.4 * s, -.3 * s, g); esf(.3 * s, 0x9ad35c, -.5 * s, 3.8 * s, -.5 * s, g);
    return g;
  }
  // ── Vehículos ───────────────────────────────────────────────────────────────────────────────────────────────────
  function carro(x, z, ry = 0, c = 0xd8432c, tipo = 'sedan', p = raiz) {
    const g = grupo(x, 0, z, ry, p);
    if (tipo === 'pickup') { caja(1.9, .8, 5.2, c, 0, .35, 0, g, { liso: true }); caja(1.8, .75, 2, c, 0, 1.15, .9, g, { liso: true }); caja(1.7, .6, 1.9, 0x9cc3da, 0, 1.2, .95, g, { liso: true }); caja(1.7, .25, 2.2, 0x3a3a3e, 0, 1.15, -1.3, g, { liso: true }); }
    else { caja(1.8, .7, 4.4, c, 0, .32, 0, g, { liso: true }); caja(1.62, .62, 2.3, c, 0, 1.02, -.15, g, { liso: true }); caja(1.64, .48, 2.1, 0x9cc3da, 0, 1.08, -.15, g, { liso: true }); }
    const L = tipo === 'pickup' ? 2.6 : 2.2;
    [[-.75, L - .1, 0xfff2c4], [.75, L - .1, 0xfff2c4], [-.75, -L + .1, 0xe0563f], [.75, -L + .1, 0xe0563f]].forEach(([a, b, cc]) => caja(.3, .12, .06, cc, a, .72, b, g, { liso: true, crudo: true }));
    [[-.92, 1.4], [.92, 1.4], [-.92, -1.4], [.92, -1.4]].forEach(([a, b]) => rueda(a, .34, b * (tipo === 'pickup' ? 1.15 : 1), .34, .26, g));
    return g;
  }
  function trailer(x, z, ry = 0, deco = 'logo', p = raiz) {
    const g = grupo(x, 0, z, ry, p);
    caja(2.55, 2.75, 12, 0xf6f3ec, 0, 1.2, -1.5, g, { liso: true }); caja(2.4, .25, 12, 0x3a3c42, 0, .95, -1.5, g, { liso: true });
    for (let i = -7; i <= 4.2; i += .8) caja(2.58, 2.6, .05, 0xe9e5dc, 0, 1.27, i, g, { liso: true });
    if (deco === 'logo') { letrero('acteck.', 6, 1.4, 1.29, 2.6, -1.5, Math.PI / 2, g, { fondo: null, color: '#e8513a' }); letrero('acteck.', 6, 1.4, -1.29, 2.6, -1.5, -Math.PI / 2, g, { fondo: null, color: '#e8513a' }); caja(2.6, .35, 12, 0xe8513a, 0, 1.35, -1.5, g, { liso: true }); }
    // tractocamión
    caja(2.45, 1.3, 2.6, 0xc9342a, 0, .9, 5.9, g, { liso: true }); caja(2.4, 1.6, 1.6, 0xc9342a, 0, 2.2, 5.3, g, { liso: true }); caja(2.2, .9, .05, 0x7fa8c4, 0, 2.5, 6.12, g, { liso: true });
    caja(1.6, .7, .06, 0x9a9690, 0, 1.2, 7.22, g, { liso: true }); [-.85, .85].forEach((a) => caja(.32, .2, .05, 0xfff2c4, a, 1.15, 7.23, g, { liso: true, crudo: true }));
    [-1.35, 1.35].forEach((a) => { caja(.06, .5, .06, 0x3a3c42, a, 2.5, 6.15, g, { liso: true }); caja(.08, .38, .2, 0x2b2b2e, a + Math.sign(a) * .08, 2.6, 6.2, g, { liso: true }); });
    cil(.09, .09, 1.6, 0xc9c6bf, .9, 2.4, 4.6, g); caja(2.5, .15, .3, 0x3a3c42, 0, .55, 7.2, g, { liso: true });
    [[-1.1, 6.5], [1.1, 6.5], [-1.1, 4.3], [1.1, 4.3], [-1.1, -5.2], [1.1, -5.2], [-1.1, -6.4], [1.1, -6.4]].forEach(([a, b]) => rueda(a, .52, b, .52, .4, g));
    [-1, 1].forEach((s) => caja(.35, .14, .05, 0xe0563f, s * 1, .9, -7.52, g, { liso: true, crudo: true }));
    return g;
  }
  function camioneta(x, z, ry = 0, c = 0xffd23f, c2 = 0xd6262b, nom = 'Paquetería', p = raiz) {
    const g = grupo(x, 0, z, ry, p);
    caja(2, 2.2, 4.2, c, 0, .4, -.6, g, { liso: true }); caja(1.95, 1.5, 1.4, c, 0, .4, 2.1, g, { liso: true }); caja(1.85, .7, .05, 0x7fa8c4, 0, 1.25, 2.82, g, { liso: true });
    caja(2.02, .35, 4.2, c2, 0, 1.05, -.6, g, { liso: true }); letrero(nom, 3.4, .7, 1.02, 1.9, -.6, Math.PI / 2, g, { fondo: null, color: '#' + new THREE.Color(c2).getHexString() });
    [[-.95, 1.9], [.95, 1.9], [-.95, -1.8], [.95, -1.8]].forEach(([a, b]) => rueda(a, .4, b, .4, .3, g));
    return g;
  }
  function barco(x, z, ry = 0, casco = 0x2c3a4f, p = raiz) {
    const g = grupo(x, 0, z, ry, p), L = 40;
    caja(8, 3.2, L, casco, 0, -1.5, 0, g, { liso: true }); caja(8.05, .8, L, 0xc5402c, 0, -1.5, 0, g, { liso: true }); caja(5, 3.2, 4, casco, 0, -1.5, L / 2 + 1.5, g, { liso: true, ry: 0 });
    const cols = [0xe8513a, 0x2f6db0, 0xffc46b, 0x3f8a33, 0x7a4fa0, 0xf4f1ea, 0x1f9e9a, 0x8a5a3a];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 2 + ((i + j) % 2); k++) { const c = cols[(i * 3 + j * 5 + k) % cols.length]; caja(2.4, 2.55, 3.1, c, -2.5 + j * 2.5, 1.7 + k * 2.6, -L / 2 + 3 + i * 3.2, g, { liso: true }); }
    const b = grupo(0, 1.7, -L / 2 + .2, 0, g); caja(7, 7, 3.4, 0xf4f1ea, 0, 0, 0, b, { liso: true }); for (let f = 1; f < 7; f += 1.6) caja(7.05, .6, 3.45, 0x7fa8c4, 0, f, 0, b, { liso: true }); caja(1.6, 3, 1.6, casco, 0, 7, -.6, b, { liso: true });
    return g;
  }
  function montacargas(x, z, ry = 0, cargado = true, p = raiz) {
    const g = grupo(x, 0, z, ry, p);
    caja(1.2, .9, 2, 0xf0a030, 0, .25, 0, g, { liso: true }); caja(1.1, .5, .7, 0x3a3d42, 0, .4, -.7, g, { liso: true });
    [-.5, .5].forEach((a) => caja(.08, 2.1, .08, 0x3a3d42, a, .3, -.65, g, { liso: true })); caja(1.1, .08, 1.3, 0x3a3d42, 0, 2.35, -.1, g, { liso: true });
    [-.55, .55].forEach((a) => caja(.08, 2.5, .1, 0x55585e, a, .15, 1.05, g, { liso: true })); [-.3, .3].forEach((a) => caja(.12, .05, 1.1, 0x55585e, a, .2, 1.6, g, { liso: true }));
    if (cargado) { caja(1.1, .14, 1.1, 0xc49a6c, 0, .25, 1.6, g, { liso: true }); caja(1, .8, 1, 0xd9b07a, 0, .39, 1.6, g, { liso: true }); }
    [[-.6, .6], [.6, .6], [-.6, -.7], [.6, -.7]].forEach(([a, b]) => rueda(a, .28, b, .28, .2, g));
    persona({ x: 0, z: -.35, ry: Math.PI, pose: 'sentado', ropa: 0x2f6db0, chaleco: true, casco: true, p: g, i: 2 }).position.y = .45;
    return g;
  }
  function rack(x, z, ry = 0, colores = [0xe8513a, 0x7fb8ec], p = raiz) {
    const g = grupo(x, 0, z, ry, p), w = 5.4, d = 1.2;
    [-w / 2, 0, w / 2].forEach((a) => [-d / 2, d / 2].forEach((b) => caja(.1, 5.2, .1, 0x2f62a8, a, 0, b, g, { liso: true })));
    [1.6, 3.2, 4.8].forEach((h) => [-d / 2, d / 2].forEach((b) => caja(w, .12, .08, 0xf08c3a, 0, h - .12, b, g, { liso: true })));
    [0, 1.6, 3.2].forEach((h, f) => [-1.35, 1.35].forEach((a, i) => { if ((f + i) % 5 === 4) return; caja(1.2, .14, 1, 0xc49a6c, a, h + .02, 0, g, { liso: true }); const c = colores[(f + i) % colores.length]; for (let k = 0; k < 4; k++) caja(.55, .45, .45, c, a - .28 + (k % 2) * .56, h + .16 + Math.floor(k / 2) * .46, 0, g, { liso: true }); }));
    return g;
  }
  return { malla, caja, esf, cil, grupo, letrero, persona, escritorio, silla, planta, librero, ventana, casa, tienda, torre, poste, semaforo, banca, arbol, carro, trailer, camioneta, barco, montacargas, rack, C };
}
