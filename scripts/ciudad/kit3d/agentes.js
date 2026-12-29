// Los seis agentes de la Oficina, v2 (2026-12-28). Fernando sobre la v1 (figuras de cajas con un objeto cada una):
// «no me gustan, hazlos más a como hicimos la oficina, prefiero que estén vestidos más formales todos, no me gusta que
// a fuerzas estén cargando algo». Por eso: cuerpo modelado propio (no el del kit), traje sastre, manos libres, colores
// planos en tres tonos; el contorno a tinta y el papel los pone pintar_agentes.py con el método de la oficina.
import * as THREE from 'three';

const PIEL = { clara: 0xf0c8a4, media: 0xdba67c, morena: 0xb97f58 };
export const AGENTES_MW = {
  ceo:        { nombre: 'CEO', piel: PIEL.clara, pelo: 0xb9b6b0, peinado: 'lado', lentes: true, traje: 0x2c3a5c, pantalon: 0x2c3a5c, camisa: 0xfaf7f0, corbata: 0xc9992f, chaleco: 0x3d4d75, pose: 'atras' },
  comercial:  { nombre: 'Director comercial', piel: PIEL.media, pelo: 0x33251f, peinado: 'atras', traje: 0x59616e, pantalon: 0x59616e, camisa: 0xfaf7f0, corbata: 0x1f7f7c, pose: 'bolsillo' },
  mayoreo:    { nombre: 'Gerente de mayoreo', piel: PIEL.morena, pelo: 0x241d1c, peinado: 'corto', traje: 0x3569a8, pantalon: 0x3569a8, camisa: 0xfaf7f0, corbata: 0x22365c, pose: 'cruzados' },
  kam:        { nombre: 'KAM', piel: PIEL.clara, pelo: 0x1f1a1b, peinado: 'atras', traje: 0x1f2b49, pantalon: 0x1f2b49, raya: 0xb9c2d6, camisa: 0xfaf7f0, corbata: 0x8e2f3e, pose: 'bolsillo' },
  submayoreo: { nombre: 'Coordinador de submayoreo', piel: PIEL.media, pelo: 0x5a3b26, peinado: 'lado', traje: 0xb98a57, pantalon: 0x4a4650, camisa: 0xfaf7f0, corbata: 0xc8641c, pose: 'lados' },
  marketing:  { nombre: 'Gerente de marketing', mujer: true, piel: PIEL.morena, pelo: 0x2e1f1d, peinado: 'chongo', traje: 0x7a4a86, falda: 0x7a4a86, camisa: 0xf6ead9, pose: 'cintura' },
};

// Hombro, codo y mano del lado +x; el otro lado usa la segunda lista (con x en negativo ya puesta).
const BRAZOS = {
  lados:    [[.245, 1.12, .0, .255, .86, .06], [-.245, 1.12, .0, -.255, .86, .06]],
  atras:    [[.27, 1.14, -.09, .09, .95, -.19], [-.27, 1.14, -.09, -.06, .97, -.2]],
  bolsillo: [[.285, 1.11, -.03, .19, .88, .07], [-.245, 1.12, .0, -.255, .86, .06]],
  cruzados: [[.27, 1.14, .08, -.09, 1.17, .185], [-.27, 1.13, .08, .1, 1.12, .2]],
  juntas:   [[.25, 1.12, .03, .035, .95, .185], [-.25, 1.12, .03, -.03, .965, .19]],
  cintura:  [[.35, 1.17, -.03, .185, .985, .07], [-.24, 1.12, .0, -.25, .86, .06]],
  sentado:  [[.25, 1.13, .08, .13, 1.0, .33], [-.25, 1.13, .08, -.13, 1.0, .33]],
};

const TONOS = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const mats = {}; const mat = (c) => (mats[c] ||= new THREE.MeshToonMaterial({ color: c, gradientMap: TONOS, side: THREE.DoubleSide }));
// raya de gis: líneas verticales finas sobre el color del traje (n = rayas alrededor de la pieza)
const rayas = {}; const matRaya = (c, raya, n) => (rayas[[c, raya, n]] ||= (() => {
  const W = 64, a = new THREE.Color(c).convertLinearToSRGB(), b = new THREE.Color(raya).convertLinearToSRGB(), d = new Uint8Array(W * 4);
  for (let i = 0; i < W; i++) { const k = i < 9 ? b : a; d.set([k.r * 255, k.g * 255, k.b * 255, 255], i * 4); }
  const t = new THREE.DataTexture(d, W, 1, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, 1); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return new THREE.MeshToonMaterial({ map: t, gradientMap: TONOS, side: THREE.DoubleSide }); })());
const osc = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex(THREE.SRGBColorSpace);

export function agenteMW(raiz, id, { pose, zancada = 1, ry = 0 } = {}) {
  const D = AGENTES_MW[id], M = !!D.mujer, sent = pose === 'sentado', cam = pose === 'camina';
  const g = new THREE.Group(); g.rotation.y = ry; raiz.add(g);
  const sube = sent ? -.36 : 0, cuerpo = new THREE.Group(); cuerpo.position.y = sube; g.add(cuerpo);
  const malla = (geo, c, x = 0, y = 0, z = 0, p = cuerpo) => { const n = D.raya && (c === D.traje || c === D.pantalon) ? { LatheGeometry: 26, CylinderGeometry: 9 }[geo.type] : 0, m = new THREE.Mesh(geo, n ? matRaya(c, D.raya, n) : mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const esf = (r, c, x, y, z, s = [1, 1, 1], p = cuerpo) => { const m = malla(new THREE.SphereGeometry(r, 28, 20), c, x, y, z, p); m.scale.set(...s); return m; };
  // tramo cónico entre dos puntos, con las puntas redondas
  const tramo = (a, b, r1, r2, c, p = cuerpo) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = malla(new THREE.CylinderGeometry(r2, r1, d.length(), 22), c, 0, 0, 0, p); m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); esf(r1, c, ...a, undefined, p); esf(r2, c, ...b, undefined, p); };

  // ── torso: silueta del saco por revolución, aplanada de frente ──
  const PLANO = .64, perfil = M ? [[.80, .186], [.90, .182], [1.0, .15], [1.08, .142], [1.18, .162], [1.28, .173], [1.36, .175], [1.41, .142], [1.45, .085], [1.475, .056]] : [[.77, .197], [.88, .192], [1.0, .177], [1.08, .176], [1.2, .199], [1.31, .214], [1.385, .212], [1.43, .17], [1.465, .105], [1.49, .066]];
  const curva = new THREE.SplineCurve(perfil.map(([y, r]) => new THREE.Vector2(y, r))), pts = curva.getPoints(60);
  const R = (y) => { for (let i = 1; i < pts.length; i++) if (y <= pts[i].x) { const a = pts[i - 1], b = pts[i], t = (y - a.x) / (b.x - a.x || 1); return a.y + (b.y - a.y) * t; } return pts[pts.length - 1].y; };
  const saco = malla(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.y, p.x)), 44), D.traje); saco.scale.z = PLANO;
  // parche pegado a la superficie del saco, entre dos bordes x(y)
  const parche = (y0, y1, xi, xd, c, alza = .004) => {
    const F = 26, C = 6, v = [], ix = [];
    for (let f = 0; f <= F; f++) { const y = y0 + (y1 - y0) * f / F, r = R(y) + alza; for (let k = 0; k <= C; k++) { const x = xi(y) + (xd(y) - xi(y)) * k / C; v.push(x, y, PLANO * Math.sqrt(Math.max(0, r * r - x * x)) + alza); } }
    for (let f = 0; f < F; f++) for (let k = 0; k < C; k++) { const a = f * (C + 1) + k; ix.push(a, a + 1, a + C + 1, a + 1, a + C + 2, a + C + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.computeVertexNormals(); return malla(geo, c);
  };
  const yV = M ? 1.13 : D.chaleco ? 1.1 : 1.09, tope = M ? 1.468 : 1.484, ancho = M ? .05 : .06, sol = osc(D.traje, new THREE.Color(D.traje).getHSL({}).l < .32 ? 1.75 : .62), linea = osc(D.traje, .52);
  const hv = (y) => ancho * Math.pow(Math.max(0, (y - yV) / (tope - yV)), .8);
  parche(yV, tope, (y) => -hv(y), hv, D.camisa, .003);
  if (D.chaleco) parche(yV, 1.3, (y) => -hv(y), hv, D.chaleco, .0045);
  if (D.corbata) { const wt = (y) => .013 + .012 * Math.min(1, (1.44 - y) / .24); parche(D.chaleco ? 1.24 : yV + .03, 1.425, (y) => -Math.min(wt(y), hv(y)), (y) => Math.min(wt(y), hv(y)), D.corbata, .008); esf(.0185, D.corbata, 0, 1.43, PLANO * R(1.43) + .008, [1, .8, .6]); }
  // solapas con muesca y línea del cierre
  const so = (y) => { const t = (y - yV) / (tope - yV); return t > .64 ? .05 * (1 - (t - .64) * .75) : .046 * Math.pow(Math.max(0, t / .64), .7) + (t > .56 ? -.012 : 0); };
  [-1, 1].forEach((s) => { parche(yV, tope - .004, s < 0 ? (y) => -hv(y) - so(y) : hv, s < 0 ? (y) => -hv(y) : (y) => hv(y) + so(y), sol, .009); });
  parche(perfil[0][0], yV, () => -.0035, () => .0035, linea, .004);
  [yV - .035, yV - .13].forEach((y) => esf(.0095, linea, .02, y, PLANO * R(y) + .004, [1, 1, .5]));
  [-1, 1].forEach((s) => parche(.905, .925, () => (s < 0 ? -.15 : .075), () => (s < 0 ? -.075 : .15), linea, .005));           // bolsas
  if (!M) parche(1.27, 1.292, () => .088, () => .138, D.camisa, .012);                                                              // pañuelo
  // cuello de la camisa y cuello
  const yc = M ? 1.462 : 1.478; if (!M) { const co = malla(new THREE.CylinderGeometry(.057, .07, .05, 24, 1, true), D.camisa, 0, yc + .02, .004); co.scale.z = .95; }
  tramo([0, yc - .03, 0], [0, 1.57, .005], M ? .044 : .053, M ? .042 : .05, D.piel);

  // ── brazos ──
  const po = sent ? 'sentado' : cam ? null : (pose && BRAZOS[pose] ? pose : D.pose), hx = M ? .15 : .183, hy = M ? 1.36 : 1.367, rb = M ? .048 : .058;
  [1, -1].forEach((s, i) => {
    let [ex, ey, ez, mx, my, mz] = cam ? [s * .24, 1.13, s * zancada * .1 - .02, s * .235, .9, s * zancada * .23 + .05] : BRAZOS[po][i];
    const f = M ? .9 : 1; ex *= f; mx *= Math.abs(mx) > .15 ? f : 1;
    const H = [s * hx, hy, 0], C = [ex, ey, ez], V = new THREE.Vector3(mx - ex, my - ey, mz - ez), l = V.length(); V.normalize();
    const pu = (t) => [ex + V.x * t, ey + V.y * t, ez + V.z * t];
    esf(rb * 1.04, D.traje, ...H); tramo(H, C, rb, rb * .86, D.traje); tramo(C, pu(l - .05), rb * .86, rb * .74, D.traje);
    if (!(po === 'bolsillo' && s > 0)) {
      tramo(pu(l - .045), pu(l - .025), rb * .66, rb * .66, D.camisa);
      const m = esf(.041 * (M ? .88 : 1), D.piel, ...pu(l + .022), [.82, 1.35, .72]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V); }
  });

  // ── piernas o falda, y zapatos ──
  const cz = M ? .078 : .088, zap = 0x2b2320;
  [1, -1].forEach((s) => {
    const paso = cam ? s * zancada * -1 : 0, c = D.falda ? D.piel : D.pantalon, r = D.falda ? [.06, .047, .033] : M ? [.082, .064, .052] : [.092, .072, .06];
    let P;
    if (sent) P = [[s * cz, .5, .02], [s * cz * 1.05, .5, .42], [s * cz * 1.05, .1, .43]];
    else P = [[s * cz, .85, 0], [s * cz, .47, paso * .13 + (cam ? .05 : .008)], [s * cz, paso < 0 ? .16 : .1, paso * .27 - (paso < 0 ? .05 : 0)]];
    if (!D.falda || sent || true) { tramo(P[0], P[1], r[0], r[1], c, g); tramo(P[1], P[2], r[1], r[2], c, g); }
    const [px, py, pz] = P[2], za = new THREE.Group(); za.position.set(px, py - .1, pz); if (paso < 0) za.rotation.x = .55; g.add(za);
    if (M) { esf(.043, zap, 0, .036, .055, [.95, .62, 2.05], za); esf(.034, zap, 0, .062, -.012, [1, 1.05, 1], za); const t = malla(new THREE.CylinderGeometry(.013, .009, .06, 10), zap, 0, .03, -.032, za); void t; }
    else { esf(.05, zap, 0, .036, .06, [.94, .74, 2.35], za); esf(.05, zap, 0, .055, -.008, [.98, 1.05, 1.1], za); }
  });
  if (D.falda) { if (sent) { { const f = tramo; f([.05, .51, 0], [.045, .51, .4], .118, .098, D.falda, g); f([-.05, .51, 0], [-.045, .51, .4], .118, .098, D.falda, g); } } else { const f = malla(new THREE.LatheGeometry([[.118, .47], [.133, .52], [.168, .7], [.18, .84]].map(([a, b]) => new THREE.Vector2(a, b)), 36), D.falda); f.scale.z = cam ? 1 : .74; } }
  else if (sent) esf(.17, D.pantalon, 0, .53, .0, [1.05, .62, .75], g); else esf(.17, D.pantalon, 0, .85, 0, [1, .7, .66], g);

  // ── cabeza ──
  const cab = new THREE.Group(); cab.position.set(0, M ? 1.672 : 1.685, .012); cuerpo.add(cab);
  const r = .137, E = [.9, 1.08, .97], e = (q, c, x, y, z, s) => esf(q, c, x, y, z, s, cab);
  { const q = new THREE.SphereGeometry(r, 44, 34), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const t = Math.max(0, -a.getY(i) / r), k = 1 - .2 * t * t; a.setXYZ(i, a.getX(i) * .9 * k, a.getY(i) * 1.1, a.getZ(i) * .97 * k + t * .008); } q.computeVertexNormals(); malla(q, D.piel, 0, 0, 0, cab); }                                                    // cráneo y mandíbula
  const cara = (x, y) => .97 * r * Math.sqrt(Math.max(0, 1 - (x / (r * .9)) ** 2 - (y / (r * 1.08)) ** 2));
  const po2 = (x, y, a = 0) => [x, y, cara(x, y) + a];
  [-1, 1].forEach((s) => {
    e(.026, D.piel, s * r * .92, -.008, -.004, [.5, 1.1, .8]);
    e(.0165, 0x2a1d1a, ...po2(s * .047, .002, -.002), [.86, 1.2, .5]); e(.0052, 0xffffff, ...po2(s * .047 + .005, .009, .006));
    const ce = e(.024, osc(D.pelo, .8), ...po2(s * .048, .043, 0), [1.05, .22, .4]); ce.rotation.z = -s * .08;
  });
  e(.0165, osc(D.piel, .93), ...po2(0, -.026, .004), [.8, 1.05, .9]);
  const bo = malla(new THREE.TorusGeometry(.024, .0042, 8, 18, Math.PI * .7), M ? 0xa8433c : 0x7a3a30, 0, -.047, cara(0, -.066) + .008, cab); bo.rotation.z = Math.PI * 1.15;
  if (D.lentes) { [-1, 1].forEach((s) => { const a = malla(new THREE.TorusGeometry(.0285, .0042, 8, 26), 0x2b2b30, s * .047, .002, cara(.047, 0) + .013, cab); a.rotation.y = s * .22; tramo([s * .075, .006, cara(.047, 0) + .005], [s * .121, .006, .01], .0036, .0036, 0x2b2b30, cab); }); tramo([-.018, .004, cara(0, 0) + .012], [.018, .004, cara(0, 0) + .012], .0036, .0036, 0x2b2b30, cab); }
  // pelo: casco abierto inclinado hacia atrás (frente despejada, nuca cubierta) y volúmenes por peinado
  const casco = (th = 1.62, inc = -.52, k = 1.075) => { const h = malla(new THREE.SphereGeometry(r * k, 36, 22, 0, Math.PI * 2, 0, th), D.pelo, 0, .006, -.004, cab); h.scale.set(.93, 1.1, 1); h.rotation.x = inc; return h; };
  if (D.peinado === 'corto') { casco(1.62, -.74, 1.05); const a = e(.1, D.pelo, 0, .098, .012, [1.05, .56, 1.12]); a.rotation.x = .1; [-1, 1].forEach((s) => e(.03, D.pelo, s * r * .86, .022, .012, [.42, 1.2, .9])); }
  if (D.peinado === 'lado') { casco(1.62, -.72, 1.07); const a = e(.088, D.pelo, .028, .112, .052, [1.22, .5, .82]); a.rotation.z = -.16; const b = e(.05, D.pelo, -.07, .098, .045, [.8, .62, 1]); b.rotation.z = .5; [-1, 1].forEach((s) => e(.03, D.pelo, s * r * .87, .02, .008, [.42, 1.15, .9])); }
  if (D.peinado === 'atras') { casco(1.62, -.8, 1.07); const a = e(.095, D.pelo, 0, .112, .012, [1.04, .54, 1.12]); a.rotation.x = -.15; [-1, 1].forEach((s) => e(.03, D.pelo, s * r * .87, .012, .008, [.42, 1.4, .9])); }
  if (D.peinado === 'largo') { casco(1.62, -.74, 1.08); e(.128, D.pelo, 0, -.06, -.062, [1.06, 1.25, .66]); e(.115, D.pelo, 0, -.185, -.07, [1.12, .95, .56]); [-1, 1].forEach((s) => { const m = e(.05, D.pelo, s * .112, -.06, .012, [.55, 2.1, .95]); m.rotation.z = s * .06; const f = e(.062, D.pelo, s * .066, .092, .05, [1.05, .62, .95]); f.rotation.z = -s * .75; }); }
  if (D.peinado === 'chongo') { casco(1.62, -.68, 1.07); e(.062, D.pelo, 0, .115, -.115, [1, .95, .95]); const f = e(.075, D.pelo, .03, .1, .062, [1.2, .5, .72]); f.rotation.z = -.35; [-1, 1].forEach((s) => { e(.028, D.pelo, s * r * .86, .02, .02, [.4, 1.3, .8]); e(.0085, 0xe0b13a, s * r * .95, -.045, .004); }); }
  if (D.barba) { const b = malla(new THREE.SphereGeometry(r * .8, 30, 20, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), D.pelo, 0, -r * .42, r * .13, cab); b.scale.set(1.0, .9, 1.0); b.rotation.x = .1; const bi = e(.03, D.pelo, 0, -.043, cara(0, -.043) + .002, [1.15, .3, .42]); void bi; [-1, 1].forEach((s) => e(.026, D.pelo, s * r * .85, -.032, .014, [.4, 1.7, .9])); const bo2 = e(.018, 0xb0604e, 0, -.062, cara(0, -.062) + .008, [1.1, .26, .4]); void bo2; }
  cab.traverse((o) => { o.receiveShadow = false; });
  return g;
}
