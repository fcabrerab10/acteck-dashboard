// Los seis agentes de la Oficina (2026-12-28). Fernando: «vamos a hacer el muñeco de cada uno».
// Misma persona Mini World del kit (personaMW) con ropa, peinado, color y objeto propios: a escala del mapa miden
// pocos pixeles, así que cada uno se reconoce por SILUETA (objeto) y por COLOR. Uso: agenteMW(T, K, 'ceo', { pose }).
import * as THREE from 'three';

const LS = { liso: true }, CR = { crudo: true, liso: true };
const ORO = 0xe0b13a, BLANCO = 0xf6f3ec, NEGRO = 0x26262a;
export const AGENTES_MW = {
  ceo:        { nombre: 'CEO', color: ORO, piel: 0xe6b48c, pelo: 0xc9c5bd, peinado: 6, lentes: true, ropa: { c: 0x1d2740, p: 0x1d2740, saco: BLANCO, corbata: ORO } },
  comercial:  { nombre: 'Director comercial', color: 0x1f9e9a, piel: 0xcf9670, pelo: 0x2a2120, peinado: 0, barba: true, ropa: { c: 0x1f8f8b, p: 0x3a3f4a, saco: BLANCO, corbata: 0x2b3242 } },
  mayoreo:    { nombre: 'Gerente de mayoreo', color: 0x2f6db0, piel: 0xa86f4c, pelo: 0x1c1a1a, peinado: 0, bigote: true, ropa: { c: 0x3a7fc8, p: 0xc9b48f } },
  kam:        { nombre: 'KAM', color: 0xd8432c, piel: 0xf3cfa8, pelo: 0x5a3222, peinado: 1, ropa: { c: 0xd8432c, p: 0x2b2b33, saco: BLANCO, corbata: BLANCO } },
  submayoreo: { nombre: 'Coordinador de submayoreo', color: 0xf08a1c, piel: 0xe6b48c, pelo: 0x4a3022, peinado: 0, ropa: { c: 0xf08a1c, p: 0x3f4a5e } },
  marketing:  { nombre: 'Gerente de marketing', color: 0x9b4fc0, piel: 0xcf9670, pelo: 0x3a2018, peinado: 5, ropa: { c: 0x9b4fc0, p: 0x4a5f8a } },
};

// Brazos por agente para estar parado / caminar: [izquierdo (x−), derecho (x+)]
const BRAZOS = {
  ceo: [{ ax: -.1, ex: -1.0, rz: .16 }, {}],
  comercial: [{ ax: -.55, ex: -1.1, rz: -.02 }, { ax: -.55, ex: -1.1, rz: -.02 }],
  mayoreo: [{ ax: -.62, ex: -.95, rz: .22 }, { ax: -.62, ex: -.95, rz: .22 }],
  kam: [{}, { ax: -.35, ex: -2.45, rz: .35 }],
  submayoreo: [{ ax: -.5, ex: -1.15, rz: -.02 }, { ax: -.75, ex: -1.15, rz: -.12 }],
  marketing: [{ ax: .1, ex: -1.5, rz: .5 }, { ax: -1.15, ex: -.75, rz: .3 }],
};

export function agenteMW(T, K, id, { pose = 'parado', zancada = 1, ry = 0, x = 0, z = 0, p } = {}) {
  const D = AGENTES_MW[id], sent = pose === 'sentado', { caja, cil, esf, grupo } = T;
  const g = K.personaMW({ x, z, ry, i: 0, atuendo: D.ropa, peinado: D.peinado, pose, zancada, lentes: D.lentes, logo: false, cabeza: 1.2, colorPiel: D.piel, colorPelo: D.pelo, brazos: sent ? undefined : BRAZOS[id], ...(p ? { p } : {}) });
  const { codos: [iz, de], cab, R, yt, ys } = g.userData, m = (geo, c, a, b, d, q, o) => T.malla(geo, c, a, b, d, q, o);
  // pelo que sí cubre la coronilla (el casco del kit deja asomar la piel), barba y bigote
  if (id !== 'submayoreo') esf(R * 1.07, D.pelo, 0, R * .2, -R * .11, cab).scale.set(1.03, .95, 1);
  if (D.barba) { const b = esf(R * .8, D.pelo, 0, -R * .5, R * .22, cab); b.scale.set(1.02, .72, .98); m(new THREE.TorusGeometry(R * .17, R * .045, 6, 14, Math.PI), 0xf6e4d8, 0, -R * .4, R * .99, cab, { rz: Math.PI, crudo: true }); }
  if (D.bigote) caja(R * .7, R * .15, R * .16, D.pelo, 0, -R * .34, R * .9, cab, LS);
  if (!D.barba) m(new THREE.TorusGeometry(R * .2, R * .035, 6, 14, Math.PI), 0x8a3a3a, 0, -R * .36, R * .95, cab, { rz: Math.PI, crudo: true }); // sonrisa
  // solapas de saco: V de camisa más ancha arriba y pañuelo del color del agente
  if (D.ropa.saco) { [-1, 1].forEach((s) => { const so = caja(.05, .3, .014, D.ropa.c, s * .055, yt + .2, .108, g, LS); so.rotation.z = s * .22; }); caja(.05, .03, .012, D.color === ORO ? ORO : BLANCO, .11, yt + .34, .104, g, CR); }
  if (id === 'ceo') { // tableta con cifras bajo el brazo y reloj dorado
    if (!sent) { const t = grupo(-.2, yt - .06, .3, 0, g); t.rotation.set(-.55, .12, .1); caja(.28, .36, .025, NEGRO, 0, 0, 0, t, LS); caja(.24, .31, .006, 0x8fd0f0, 0, .025, .014, t, CR); [.07, .13, .1, .2].forEach((h, k) => caja(.034, h, .004, k === 3 ? ORO : BLANCO, -.08 + k * .054, .05, .019, t, CR)); }
    caja(.105, .035, .115, ORO, 0, -.25, 0, de, CR);
  }
  if (id === 'comercial' && !sent) { // tablero con la gráfica que sube
    const t = grupo(0, yt + .1, .42, 0, g); t.rotation.x = -.32;
    caja(.62, .44, .03, BLANCO, 0, -.05, 0, t, LS); caja(.66, .04, .045, 0x3a3f4a, 0, -.08, 0, t, LS);
    [.1, .16, .23, .32].forEach((h, j) => { caja(.085, h, .012, [0x9fd6d3, 0x5fbdb8, 0x1f9e9a, 0xd8432c][j], -.21 + j * .14, -.02, .02, t, CR); caja(.085, h, .012, [0x9fd6d3, 0x5fbdb8, 0x1f9e9a, 0xd8432c][j], -.21 + j * .14, -.02, -.022, t, CR); });
  }
  if (id === 'mayoreo') { // caja grande con cinta roja; cinturón de trabajo
    caja(.36, .06, .22, 0x4a3426, 0, yt, 0, g, LS); caja(.06, .05, .01, ORO, 0, yt + .005, .112, g, CR);
    caja(.35, .06, .21, BLANCO, 0, yt + .44, 0, g, LS);
    if (!sent) { const c = grupo(0, yt + .02, .43, 0, g); caja(.6, .42, .44, 0xd2a267, 0, 0, 0, c, LS); caja(.1, .425, .445, 0xd8432c, 0, 0, 0, c, LS); caja(.18, .09, .005, BLANCO, .18, .22, .223, c, CR); }
  }
  if (id === 'kam') { // portafolio y teléfono
    const t = grupo(-.06, -.42, .03, 0, de); caja(.06, .15, .025, NEGRO, .06, .02, .02, t, LS);
    if (!sent) { const q = grupo(0, -.34, 0, 0, iz); q.rotation.x = -iz.rotation.x - iz.parent.rotation.x; q.rotation.z = -iz.parent.rotation.z; caja(.14, .02, .025, NEGRO, 0, -.03, 0, q, LS); [-.05, .05].forEach((a) => caja(.02, .07, .02, NEGRO, a, -.09, 0, q, LS)); caja(.46, .33, .12, 0x7a4a2c, 0, -.41, 0, q, LS); caja(.47, .04, .13, 0x54301c, 0, -.2, 0, q, LS); [-.12, .12].forEach((a) => caja(.045, .04, .14, ORO, a, -.2, 0, q, CR)); }
  }
  if (id === 'submayoreo') { // gorra naranja, tabla con pendientes palomeados y mochila
    const go = esf(R * 1.12, 0xf08a1c, 0, R * .5, -R * .04, cab); go.scale.set(1, .66, 1.02); const v = cil(R * .92, R * .92, .02, 0xc96a0c, 0, R * .47, R * .72, cab); v.scale.z = .75;
    caja(.3, .36, .15, 0x3f4a5e, 0, yt + .08, -.18, g, LS); caja(.22, .14, .05, 0xf2c23a, 0, yt + .11, -.27, g, LS);
    [-1, 1].forEach((s) => caja(.045, .4, .012, 0x3f4a5e, s * .11, yt + .09, .104, g, LS));
    if (!sent) { const t = grupo(-.06, yt + .1, .36, 0, g); t.rotation.x = -.75; caja(.32, .42, .022, 0x8a5a34, 0, 0, 0, t, LS); caja(.27, .35, .008, BLANCO, 0, .015, .016, t, CR); caja(.12, .04, .02, 0x9aa0a6, 0, .37, .02, t, LS); [0, 1, 2].forEach((j) => { caja(.045, .045, .006, j < 1 ? 0xd8432c : 0x3f9a4a, -.085, .27 - j * .1, .022, t, CR); caja(.13, .022, .006, 0x6b6f78, .03, .28 - j * .1, .022, t, CR); }); const l = caja(.02, .16, .02, 0x2f6db0, .0, -.38, .06, de, LS); l.rotation.x = .5; }
  }
  if (id === 'marketing') { // megáfono y audífonos
    const ar = m(new THREE.TorusGeometry(R * 1.2, R * .12, 8, 20, Math.PI), BLANCO, 0, R * .1, 0, cab, CR); void ar; [-1, 1].forEach((s) => esf(R * .34, 0xf2c23a, s * R * 1.14, 0, 0, cab).scale.set(.6, 1, 1));
    caja(.2, .16, .02, 0x7a3a9c, 0, yt + .04, .102, g, LS); [-.05, .05].forEach((a) => caja(.014, .13, .014, BLANCO, a, yt + .3, .106, g, CR));
    if (!sent) { const t = grupo(.34, ys + .12, .42, .95, g); t.rotation.x = -.1; m(new THREE.CylinderGeometry(.19, .055, .34, 18), BLANCO, 0, 0, .1, t, { rx: Math.PI / 2, crudo: true }); m(new THREE.CylinderGeometry(.2, .2, .035, 18), 0xd8432c, 0, 0, .27, t, { rx: Math.PI / 2, crudo: true }); m(new THREE.CylinderGeometry(.06, .06, .1, 12), 0xd8432c, 0, 0, -.11, t, { rx: Math.PI / 2, crudo: true }); caja(.035, .13, .04, NEGRO, 0, -.17, -.02, t, LS); }
  }
  return g;
}
