// Las 5 escenas a detalle. Cada una devuelve { centro:[x,y,z], v: medio alto visible en metros, anim:[fn(t)] }.
import * as THREE from 'three';
import { taller } from './modelos.js';
import { kit, semilla } from './kit.js';

const AZ = 36 * Math.PI / 180, FRENTE = -AZ; // ry para que una persona mire a la cámara
const vuelta = (t, vel, largo, off = 0) => ((t * vel + off) % largo + largo) % largo - largo / 2;

export const CATS = [
  { id: 'ciudad', nom: 'Ciudad', inc: 'Colonia completa armada con el kit: casas de teja y de azotea roja con tinaco y tendedero, edificios, torres de cristal, avenida con camellón de jacarandas, glorieta con fuente, bosque con lago, cancha, estacionamiento, taxis, microbús y tráfico.' },
  { id: 'oficina', nom: 'Oficina por dentro', inc: 'Escritorios con monitor, teclado, taza y papeles; sillas con rodajas; sala de juntas de vidrio con pantalla; cocineta con refri, cafetera y garrafón; librero, pizarrón, sala y plantas.' },
  { id: 'cedis', nom: 'CEDIS', inc: 'Nave con techo de lámina cortado para ver adentro, racks con tarimas y cajas por marca, andenes con cortinas y topes, tráileres atracados, montacargas con operador, líneas amarillas y caseta con pluma.' },
  { id: 'vehiculos', nom: 'Vehículos y puerto', inc: 'Tráiler Acteck con parrilla, faros, espejos y rines; camioneta de paquetería, sedán y pickup; buque portacontenedores, grúa de muelle, pilas de contenedores y bitas.' },
  { id: 'personas', nom: 'Personas', inc: 'Siete perfiles del equipo: ventas, dirección, almacén con chaleco y casco, chofer, sistemas con lentes, visita caminando y alguien sentado en la banca.' },
];

export function construir(cat, E, raiz) {
  const T = taller(E, raiz), { caja, cil, esf, grupo, letrero, persona } = T, anim = [];
  const piso = (w, d, c, x = 0, z = 0, y = -.2, h = .2) => caja(w, h, d, c, x, y, z, raiz, { liso: true });

  if (cat === 'ciudad') {
    const K = kit(E, T, raiz), r = semilla(11), CA = 7, BQ = 2;
    piso(260, 230, 0x86a650);
    const XL = [-104, -52, 0, 52, 104], ZL = [-78, -40, 0, 40, 78], anchoZ = (z) => (z === 0 ? 20 : CA), banqZ = (z) => (z === 0 ? 3 : BQ);
    XL.forEach((x) => K.calle({ x, z: 0, largo: 170, eje: 'z', banq: BQ, ancho: CA, r, cortes: ZL.map((z) => [-z - anchoZ(z) / 2, -z + anchoZ(z) / 2]).concat(x === 0 ? [[-9, 9]] : []) }));
    ZL.forEach((z) => (z === 0 ? K.avenida({ x: 0, z, largo: 220, r, cortes: XL.map((x) => (x === 0 ? [-9, 9] : [x - CA / 2, x + CA / 2])) }) : K.calle({ x: 0, z, largo: 220, banq: BQ, ancho: CA, r, cortes: XL.map((x) => [x - CA / 2, x + CA / 2]) })));
    XL.forEach((x) => ZL.forEach((z) => { if ((x === 0 && z === 0) || z !== 0) return; const a = anchoZ(z); K.cebra(x, z - a / 2 - 1.5, 'x', CA); K.cebra(x, z + a / 2 + 1.5, 'x', CA); K.cebra(x - CA / 2 - 1.5, z, 'z', a); K.cebra(x + CA / 2 + 1.5, z, 'z', a); }));
    K.glorieta({ x: 0, z: 0, rad: 6.5, r });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x0 = XL[i] + CA / 2 + BQ, x1 = XL[i + 1] - CA / 2 - BQ, z0 = ZL[j] + anchoZ(ZL[j]) / 2 + banqZ(ZL[j]), z1 = ZL[j + 1] - anchoZ(ZL[j + 1]) / 2 - banqZ(ZL[j + 1]), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (i === 3 && j === 1) { K.bosque({ x: cx, z: cz, w: x1 - x0, d: z1 - z0, r, claros: 2 }); K.lago({ x: cx + 2, z: cz, w: 18, d: 12, r }); continue; }
      if (i === 3 && j === 0) { K.bosque({ x: cx, z: cz, w: x1 - x0, d: z1 - z0, r, dens: 1.2 }); continue; }
      if (i === 1 && j === 3) { K.cancha({ x: cx - 4, z: cz, ry: 0 }); continue; }
      if (i === 2 && j === 1) { caja(x1 - x0, .06, z1 - z0, 0xd8cfc0, cx, 0, cz, raiz, { liso: true }); K.torreCristal({ x: x0 + 7.5, z: z1 - 7, w: 12, d: 12, pisos: 16, c: 0x5b8fae, r }); K.torreOficina({ x: x0 + 24, z: z1 - 7.5, w: 15, d: 13, pisos: 11, r }); K.depto({ x: x1 - 6, z: z0 + 7, w: 11, d: 12, pisos: 7, r, ry: Math.PI }); K.estacionamiento({ x: x0 + 9, z: z0 + 5, w: 16, d: 9.5, r }); continue; }
      if (i === 2 && j === 2) { caja(x1 - x0, .06, z1 - z0, 0xd8cfc0, cx, 0, cz, raiz, { liso: true }); K.torreCristal({ x: x1 - 7, z: z0 + 7, w: 11, d: 11, pisos: 12, c: 0x6a9a86, r, ry: Math.PI }); K.manzana({ x0, z0, x1: x1 - 14, z1, r, mezcla: .45 }); continue; }
      K.manzana({ x0, z0, x1, z1, r, mezcla: Math.abs(cz) < 36 ? .35 : .12, especial: i === 1 && j === 1 ? 'acteck.' : null });
    }
    // tráfico
    const L = 220;
    [[8, 1, 0], [8, 1, 40], [8, 1, 95], [8, 1, 130], [-8, -1, 20], [-8, -1, 70], [-8, -1, 110], [-8, -1, 150]].forEach(([z, dir, off], i) => { const g = i === 2 ? K.microbus(0, z, dir * Math.PI / 2) : i === 5 ? K.taxi(0, z, dir * Math.PI / 2) : T.carro(0, z, dir * Math.PI / 2, [0xd8432c, 0x2f6db0, 0xf4f1ea, 0x2b2b2e, 0xe3a13a, 0x9aa0a6, 0x3f8a33, 0xc9c6bf][i], i % 3 ? 'sedan' : 'pickup'); anim.push((t) => { g.position.x = vuelta(t, dir * 7, L, off); }); });
    [[-53.7, 1, 0], [-50.3, -1, 60], [50.3, 1, 30], [53.7, -1, 90], [102.3, 1, 45]].forEach(([x, dir, off], i) => { const g = i === 4 ? K.taxi(x, 0, dir > 0 ? 0 : Math.PI) : T.carro(x, 0, dir > 0 ? 0 : Math.PI, [0x7a2f2f, 0xf4f1ea, 0x2f6db0, 0xd8432c][i % 4]); anim.push((t) => { g.position.z = vuelta(t, dir * 6, 170, off); }); });
    [[-20, 11.6, 1], [12, -11.6, -1], [26, 11.6, -1], [-30, -11.6, 1]].forEach(([x, z, dir], i) => { const p = persona({ x, z, ry: dir > 0 ? Math.PI / 2 : -Math.PI / 2, pose: 'caminando', ropa: [0xe8513a, 0x2f6db0, 0xffc46b, 0x7a4fa0][i], i }); p.scale.setScalar(1.1); anim.push((t) => { p.position.x = x + vuelta(t, dir * 1.2, 24); p.position.y = .16 + Math.abs(Math.sin(t * 8)) * .05; }); });
    return { centro: [0, 0, 0], v: 34, anim };
  }

  if (cat === 'oficina') {
    piso(26, 22, 0xc9b28c, 0, 0, -.4, .2);
    caja(18, .12, 14, 0xd6b588, 0, -.2, 0, raiz, { liso: true }); for (let x = -8.6; x < 9; x += .9) caja(.03, .005, 14, 0xb8966a, x, -.08, 0, raiz, { liso: true });
    caja(18.4, 3.3, .3, 0xf4ede0, 0, -.2, -7.15, raiz, { liso: true }); caja(.3, 3.3, 14.6, 0xf4ede0, 9.15, -.2, 0, raiz, { liso: true });
    caja(18.4, .25, .34, 0xc0502e, 0, -.2, -7.15, raiz, { liso: true }); caja(.34, .25, 14.6, 0xc0502e, 9.15, -.2, 0, raiz, { liso: true });
    [-6.5, -3].forEach((x) => T.ventana(2.6, 1.6, x, .9, -6.98)); [3.5, 6.5].forEach((z) => T.ventana(2.2, 1.6, 8.98, .9, z, -Math.PI / 2));
    letrero('acteck.', 2.6, .65, -.6, 2.4, -6.98, 0, raiz, { fondo: null, color: '#e8513a' }); letrero('Somos el equipo ✦ Ventas · Compras · Almacén', 3.4, .3, -.6, 1.9, -6.98, 0, raiz, { fondo: null, color: '#3b2f3a', fuente: '600 40px Fredoka, sans-serif', w: 1024, h: 96 });
    // escritorios con gente
    const ropas = [0x2f6db0, 0xe8513a, 0x3f8a33, 0x7a4fa0, 0xffc46b, 0x1f9e9a];
    [-4.6, -.8].forEach((z, f) => [-6.6, -4.8, -3].forEach((x, i) => { T.escritorio(x, z); T.silla(x, z + .75, 0, [0x3a3f52, 0xe8513a][f]); if ((i + f) % 3 !== 2) persona({ x, z: z + .72, ry: Math.PI, pose: 'sentado', ropa: ropas[i + f * 3], peinado: ['corto', 'largo', 'chongo'][(i + f) % 3], lentes: i === 1, i: i + f * 3 }).position.y = .08; }));
    T.planta(-8.3, -6.4, 0, 1.2); T.planta(-1.6, -6.4, 1, 1.1); T.librero(.6, -6.75);
    // sala de juntas de vidrio
    caja(.08, 2.6, 4.8, 0xb5dcef, 2.6, 0, -4.6, raiz, { liso: true, vidrio: true }); caja(6.4, 2.6, .08, 0xb5dcef, 5.8, 0, -2.2, raiz, { liso: true, vidrio: true }); caja(.12, 2.6, .12, 0xf4f1ea, 2.6, 0, -2.2, raiz, { liso: true }); caja(1.3, 2.2, .05, 0xf4f1ea, 4, 0, -2.18, raiz, { liso: true, vidrio: true });
    cil(1.1, 1.1, .06, 0xf4efe4, 5.9, .72, -4.7); cil(.12, .2, .72, 0x9a9690, 5.9, 0, -4.7);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3, x = 5.9 + Math.cos(a) * 1.55, z = -4.7 + Math.sin(a) * 1.55; T.silla(x, z, -a - Math.PI / 2, 0x5a6a8a); if (i % 2 === 0) persona({ x, z, ry: -a - Math.PI / 2 + Math.PI, pose: 'sentado', ropa: ropas[i], i: i + 2, peinado: i === 2 ? 'largo' : 'corto' }).position.y = .08; }
    caja(2.6, 1.4, .06, 0x2b2d33, 5.9, 1.1, -6.95, raiz, { liso: true }); letrero('Ventas ▲ 12%', 2.4, 1.2, 5.9, 1.8, -6.9, 0, raiz, { fondo: '#203a4f', color: '#9fe08a', fuente: '700 70px Fredoka, sans-serif', w: 512, h: 256 });
    // cocineta
    caja(.7, .9, 4.6, 0xf4efe4, 8.6, 0, 3.6, raiz, { liso: true }); caja(.74, .06, 4.64, 0x55585e, 8.6, .9, 3.6, raiz, { liso: true }); caja(.8, 2, .8, 0xe9e5dc, 8.55, 0, .8, raiz, { liso: true }); caja(.04, .5, .04, 0x9a9690, 8.13, 1.1, .5, raiz, { liso: true, crudo: true });
    caja(.35, .4, .3, 0x2b2b2e, 8.6, .96, 2.2, raiz, { liso: true }); cil(.08, .08, .12, 0xf4f1ea, 8.45, .96, 2.45); cil(.17, .17, .5, 0x7fb8ec, 8.6, .96, 5.3, raiz, { vidrio: true }); cil(.05, .05, .1, 0x2f6db0, 8.6, 1.46, 5.3);
    caja(.5, .3, .4, 0xd8d3c8, 8.6, .96, 3.6, raiz, { liso: true });
    cil(.6, .6, .05, 0xf4efe4, 6.4, .75, 4.2); cil(.05, .05, .75, 0x77797f, 6.4, 0, 4.2); [[5.6, 4.2], [7.2, 4.2]].forEach(([x, z]) => { cil(.2, .2, .06, 0xe8513a, x, .62, z); cil(.03, .03, .62, 0x77797f, x, 0, z); });
    persona({ x: 7.1, z: 2.6, ry: -Math.PI / 2 - .4, ropa: 0xff8fab, peinado: 'largo', falda: true, i: 1 });
    // pizarrón en la pared derecha
    caja(.05, 1.3, 2.6, 0xfdfbf6, 8.98, .9, -1, raiz, { liso: true }); caja(.06, .08, 2.7, 0x9a9690, 8.98, .86, -1, raiz, { liso: true });
    [[.0, 1.6, -1.8, 0xe8513a], [0, 1.4, -1.1, 0x2f6db0], [0, 1.2, -.5, 0x3f8a33]].forEach(([, y, z, c]) => caja(.02, .05, .9, c, 8.95, y, z, raiz, { liso: true, crudo: true }));
    // sala de espera
    caja(4, .02, 3, 0xe9a7b8, -5.2, -.08, 4.4, raiz, { liso: true }); caja(3, .45, .9, 0xff8fab, -5.2, 0, 5.6, raiz, { liso: true }); caja(3, .6, .25, 0xff8fab, -5.2, .3, 6, raiz, { liso: true }); [-6.8, -3.6].forEach((x) => caja(.25, .7, .9, 0xff8fab, x, 0, 5.6, raiz, { liso: true }));
    cil(.5, .5, .05, 0xf4efe4, -5.2, .4, 4); cil(.06, .06, .4, 0x9a9690, -5.2, 0, 4); cil(.06, .05, .12, 0x3f8a33, -5, .45, 4.1);
    T.planta(-7.8, 6.3, 2, 1.3); T.planta(-2.5, 6.3, 1, 1);
    // gente de pie
    persona({ x: 1.2, z: 1.8, ry: FRENTE, pose: 'saludando', ropa: 0xc0502e, peinado: 'chongo', i: 0 });
    const vis = persona({ x: 0, z: 4, ry: Math.PI / 2, pose: 'caminando', ropa: 0x1f9e9a, i: 3, lentes: true }); anim.push((t) => { vis.position.x = -1.5 + Math.sin(t * .5) * 2.8; vis.rotation.y = Math.cos(t * .5) > 0 ? Math.PI / 2 : -Math.PI / 2; vis.position.y = Math.abs(Math.sin(t * 8)) * .04; });
    return { centro: [.5, 0, -1], v: 7.2, anim };
  }

  if (cat === 'cedis') {
    piso(110, 90, 0x8db560, 0, 4);
    caja(70, .05, 56, 0x6c6f76, 0, 0, 6, raiz, { liso: true });
    for (let x = -30; x < 33; x += 4) caja(.15, .02, 6, 0xf2c23a, x, .05, 28, raiz, { liso: true }); caja(64, .02, .15, 0xf2c23a, 0, .05, 25, raiz, { liso: true }); caja(64, .02, .2, 0xf2c23a, 0, .05, 7, raiz, { liso: true });
    for (let i = 0; i < 4; i++) caja(.22, .02, 9, 0xf6f3ec, -12 + i * 6 - 3, .05, 12, raiz, { liso: true });
    // nave
    const W = 34, Z0 = -16, Z1 = 6, H = 9;
    caja(W, .3, Z1 - Z0, 0xd9d5cc, 0, 0, (Z0 + Z1) / 2, raiz, { liso: true });
    caja(W, H, .4, 0xe9e5dc, 0, 0, Z0, raiz, { liso: true }); caja(.4, H, Z1 - Z0, 0xe9e5dc, W / 2, 0, (Z0 + Z1) / 2, raiz, { liso: true });
    caja(.4, 1.4, Z1 - Z0, 0xe9e5dc, -W / 2, 0, (Z0 + Z1) / 2, raiz, { liso: true }); caja(.44, .3, Z1 - Z0, 0xc0502e, -W / 2, 1.4, (Z0 + Z1) / 2, raiz, { liso: true });
    caja(W, H, .4, 0xe9e5dc, 0, 0, Z1, raiz, { liso: true }); caja(W + .2, .6, .5, 0xc0502e, 0, H - .6, Z1, raiz, { liso: true });
    for (let x = -W / 2 + 1; x < W / 2; x += 1) caja(.06, H - 1.2, .05, 0xd6d1c6, x, .4, Z1 + .22, raiz, { liso: true });
    letrero('acteck.  CEDIS Zapopan', 14, 1.6, -4, 7, Z1 + .26, 0, raiz, { fondo: null, color: '#e8513a', w: 1024, h: 128, fuente: '700 84px Fredoka, sans-serif' });
    // techo de lámina: sólo la mitad delantera
    const ZT = -5;
    caja(W + .6, .2, Z1 - ZT + .4, 0xb9bdc2, 0, H, (ZT + Z1) / 2, raiz, { liso: true }); for (let x = -W / 2; x <= W / 2; x += .6) caja(.18, .14, Z1 - ZT + .4, 0x9ea3a9, x, H + .2, (ZT + Z1) / 2, raiz, { liso: true });
    for (let x = -W / 2 + 3; x < W / 2; x += 5) caja(1.6, .1, 1.2, 0xdff1f8, x, H + .34, (ZT + Z1) / 2, raiz, { liso: true, vidrio: true });
    for (let x = -W / 2; x <= W / 2 + .1; x += 4.25) caja(.3, .5, ZT - Z0, 0x8a8f96, x, H - .5, (Z0 + ZT) / 2, raiz, { liso: true });
    // racks en la mitad abierta
    const marcas = [[0xe8513a, 0xf4f1ea], [0x2f6db0, 0x7fb8ec], [0x3f8a33, 0xffc46b], [0x7a4fa0, 0xff8fab]];
    [-14, -10.5, -7].forEach((z, f) => [-13, -7, -1, 5, 11].forEach((x, i) => T.rack(x, z, 0, marcas[(i + f) % 4])));
    const mc = T.montacargas(-4, -12.2, Math.PI / 2); anim.push((t) => { mc.position.x = -10 + Math.sin(t * .35) * 9; mc.rotation.y = Math.cos(t * .35) > 0 ? Math.PI / 2 : -Math.PI / 2; });
    persona({ x: 8, z: -5.5, ry: FRENTE, chaleco: true, casco: true, ropa: 0x2f6db0, i: 2 }); persona({ x: -12.5, z: -5.6, ry: FRENTE - .5, pose: 'saludando', chaleco: true, casco: true, ropa: 0x34384a, i: 1 });
    // andenes
    [-12, -6, 0, 6, 12].forEach((x, i) => {
      caja(3.2, 3.6, .1, 0xd8d3c8, x, 1.2, Z1 + .26, raiz, { liso: true }); for (let y = 1.3; y < 4.8; y += .25) caja(3.1, .04, .04, 0xb9b4aa, x, y, Z1 + .32, raiz, { liso: true });
      if (i === 4) caja(3, 3.3, .1, 0x2b2b2e, x, 1.3, Z1 + .2, raiz, { liso: true });
      [-1.75, 1.75].forEach((a) => caja(.35, .5, .4, 0x1e1e20, x + a, .9, Z1 + .4, raiz, { liso: true }));
      caja(4, 1.2, 1.2, 0xbdb8ad, x, 0, Z1 + .8, raiz, { liso: true }); esf(.13, i === 4 ? 0x3aa35b : 0xe0563f, x + 2, 5.2, Z1 + .3, raiz, { crudo: true });
    });
    [[-12, 'logo'], [-6, 'logo'], [0, 'logo'], [6, 'logo']].forEach(([x, d]) => T.trailer(x, Z1 + 1.4 + 7.55, 0, d));
    // patio: montacargas, gente, tarimas
    const m2 = T.montacargas(14, 17, -Math.PI / 2); anim.push((t) => { m2.position.z = 15 + Math.sin(t * .5) * 4; });
    for (let i = 0; i < 4; i++) { caja(1.1, .14, 1.1, 0xc49a6c, 18 + (i % 2) * 1.3, 0, 12 + (i >> 1) * 1.3); caja(1, .9, 1, [0xe8513a, 0x2f6db0, 0xffc46b, 0x3f8a33][i], 18 + (i % 2) * 1.3, .14, 12 + (i >> 1) * 1.3, raiz, { liso: true }); }
    persona({ x: 16, z: 10, ry: FRENTE, chaleco: true, casco: true, pose: 'saludando', ropa: 0x3f8a33, i: 3 }); persona({ x: -16, z: 20, ry: FRENTE, chaleco: true, ropa: 0xe8513a, i: 0, peinado: 'largo' });
    // caseta y pluma
    const c = grupo(-28, 0, 30); caja(3, 2.6, 3, 0xf4f1ea, 0, 0, 0, c, { liso: true }); caja(3.4, .25, 3.4, 0xc0502e, 0, 2.6, 0, c, { liso: true }); caja(2.4, 1, .05, 0x9cc3da, 0, 1.2, 1.52, c, { liso: true }); caja(.05, 1, 2.4, 0x9cc3da, 1.52, 1.2, 0, c, { liso: true });
    persona({ x: 0, z: .3, ry: FRENTE, ropa: 0x1c2a44, i: 1, p: c }); caja(.4, 1.1, .4, 0xf2c23a, 2.4, 0, 1.6, c, { liso: true });
    const pl = grupo(2.4, 1, 1.6, 0, c); for (let i = 0; i < 6; i++) caja(1.1, .14, .14, i % 2 ? 0xe0563f : 0xf6f3ec, .55 + i * 1.1, 0, 0, pl, { liso: true }); anim.push((t) => { pl.rotation.z = Math.max(0, Math.sin(t * .4)) * 1.3; });
    for (let x = -26; x < 34; x += 2.5) { cil(.05, .05, 1.8, 0x9a9690, x, 0, 33); } caja(58, .05, .05, 0x9a9690, 4.5, 1.6, 33, raiz, { liso: true }); caja(58, .05, .05, 0x9a9690, 4.5, .9, 33, raiz, { liso: true });
    [[-34, 36], [-20, 38], [-8, 37], [24, 37], [38, 30], [38, 10], [-38, 0], [-38, -14]].forEach(([x, z], i) => T.arbol(x, z, i % 2, 1.2));
    return { centro: [0, 0, 6], v: 23, anim };
  }

  if (cat === 'vehiculos') {
    caja(90, 1.4, 22, 0x3f8f97, 0, -1.6, -19, raiz, { liso: true });
    for (let i = 0; i < 40; i++) caja(1.6 + (i % 3), .02, .12, 0x7fc3c8, -40 + (i * 13.7) % 80, -.18, -28 + (i * 7.3) % 18, raiz, { liso: true });
    piso(90, 12, 0xbdb8ad, 0, -2); caja(90, .5, .6, 0x8a8f96, 0, -.5, -8, raiz, { liso: true });
    piso(90, 10, 0x8db560, 0, 9); caja(90, .05, 8, 0x5b5e66, 0, 0, 9, raiz, { liso: true }); for (let x = -44; x < 44; x += 3.2) caja(1.6, .02, .14, 0xf3efe4, x, .05, 9, raiz, { liso: true });
    for (let x = -40; x < 42; x += 6) { cil(.25, .3, .5, 0x2b2b2e, x, 0, -7.3); }
    const B = T.barco(4, -15, -Math.PI / 2); anim.push((t) => { B.position.y = Math.sin(t * .8) * .08; B.rotation.z = Math.sin(t * .6) * .006; });
    // grúa de muelle
    const gr = grupo(-4, 0, -4);
    [-3, 3].forEach((a) => [-1.6, 1.6].forEach((b) => caja(.5, 16, .5, 0xe8513a, a, 0, b, gr, { liso: true })));
    caja(7, .8, .6, 0xe8513a, 0, 14, -1.6, gr, { liso: true }); caja(7, .8, .6, 0xe8513a, 0, 14, 1.6, gr, { liso: true }); caja(1.2, 1.2, 26, 0xe8513a, 0, 16, -7, gr, { liso: true }); caja(3, 2, 2.4, 0xf4f1ea, 0, 14.2, 3, gr, { liso: true });
    const car = grupo(0, 15, -12, 0, gr); caja(1.6, 1, 1.6, 0x3a3c42, 0, 0, 0, car, { liso: true }); cil(.03, .03, 8, 0x2b2b2e, 0, -8, 0, car); caja(2.4, 2.5, 6, 0x2f6db0, 0, -10.5, 0, car, { liso: true });
    anim.push((t) => { const k = (Math.sin(t * .4) + 1) / 2; car.position.z = -14 + k * 14; car.children.at(-1).position.y = -10.5 + Math.sin(t * .8) * 2; });
    // contenedores en el muelle
    const cols = [0xe8513a, 0x2f6db0, 0xffc46b, 0x3f8a33, 0xf4f1ea, 0x7a4fa0, 0x1f9e9a];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 1 + ((i + j) % 3); k++) { const c = cols[(i * 2 + j * 3 + k) % cols.length], g = grupo(-30 + i * 6.3, k * 2.6, -3 + j * 2.6); caja(6, 2.55, 2.45, c, 0, 0, 0, g, { liso: true }); for (let r = -2.7; r <= 2.7; r += .45) caja(.08, 2.4, 2.5, new THREE.Color(c).multiplyScalar(.85).getHex(), r, .07, 0, g, { liso: true }); }
    persona({ x: 10, z: -4, ry: FRENTE, chaleco: true, casco: true, ropa: 0x2f6db0, i: 2 }); persona({ x: 12, z: -3, ry: FRENTE - .6, chaleco: true, casco: true, pose: 'saludando', ropa: 0x34384a, i: 0 });
    // carretera
    const t1 = T.trailer(0, 7, Math.PI / 2); anim.push((t) => { t1.position.x = vuelta(t, 6, 100, 0); });
    const cm = T.camioneta(0, 7, Math.PI / 2, 0xffd23f, 0xd6262b, 'Paquetería'); anim.push((t) => { cm.position.x = vuelta(t, 6, 100, 30); });
    const s = T.carro(0, 11, -Math.PI / 2, 0xd8432c); anim.push((t) => { s.position.x = vuelta(t, -8, 100, 10); });
    const pk = T.carro(0, 11, -Math.PI / 2, 0x2f6db0, 'pickup'); anim.push((t) => { pk.position.x = vuelta(t, -8, 100, 55); });
    T.trailer(24, 1.5, Math.PI / 2); T.camioneta(16, 1.5, Math.PI / 2, 0xf4f1ea, 0x2f6db0, 'Envíos');
    [[-36, 14], [-22, 14.5], [-8, 14], [8, 14.5], [22, 14], [36, 14.5]].forEach(([x, z], i) => T.arbol(x, z, i % 3 === 2 ? 2 : 0, 1));
    return { centro: [2, 0, -4], v: 19, anim };
  }

  // personas
  caja(13, .2, 9, 0xe8dcc6, 0, -.2, 0, raiz, { liso: true }); for (let x = -6; x < 6.5; x += 1) for (let z = -4; z < 4.5; z += 1) if ((x + z) % 2 === 0) caja(.98, .01, .98, 0xdfd0b6, x, 0, z, raiz, { liso: true });
  const P = [
    { ropa: 0xe8513a, peinado: 'largo', falda: true, pose: 'saludando', n: 'Ventas' },
    { ropa: 0x1c2a44, peinado: 'corto', lentes: true, n: 'Dirección' },
    { ropa: 0x2f6db0, chaleco: true, casco: true, n: 'Almacén' },
    { ropa: 0x3f8a33, pantalon: 0x5a4a3a, peinado: 'corto', n: 'Chofer' },
    { ropa: 0x7a4fa0, peinado: 'chongo', lentes: true, n: 'Sistemas' },
    { ropa: 0xffc46b, pose: 'caminando', peinado: 'largo', n: 'Visita' },
  ];
  const ax = Math.cos(AZ), az = Math.sin(AZ);
  P.forEach((o, i) => { const k = (i - 2.5) * 1.15, p = persona({ ...o, x: k * ax, z: k * az, ry: FRENTE, i }); if (o.pose === 'caminando') anim.push((t) => { p.position.y = Math.abs(Math.sin(t * 8)) * .04; }); });
  T.banca(-1.2, -2.2, FRENTE); persona({ x: -1.2, z: -2.05, ry: FRENTE, pose: 'sentado', ropa: 0xff8fab, peinado: 'largo', i: 5 }).position.y = .02;
  T.planta(3.2, -2, 0, 1.3); T.planta(-4.6, 1.2, 1, 1.2); T.arbol(4.5, -3.2, 0, .55); T.poste(-4.8, -2.8, 0);
  return { centro: [0, .8, -.3], v: 2.3, anim };
}
