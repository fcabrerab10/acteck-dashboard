// Kit de piezas "como Mini World": cada elemento que se ve en sus mapas, armado por separado.
// Unidades en metros. Todas las piezas usan el taller del estilo (T) para verse bien en los 7 estilos.
import * as THREE from 'three';
import { conMapa } from './estilos.js';

export const semilla = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hex = (c) => '#' + new THREE.Color(c).getHexString();
const tono = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
const elegir = (r, a) => a[Math.floor(r() * a.length)];

export const MUROS = [0xf3e6cc, 0xf7f1e4, 0xf0c9a8, 0xeccf8a, 0xf2d3cb, 0xddd3c4, 0xe9b98d, 0xd3e2c6, 0xf6dcb8];
export const ASF = 0x6a6a6e, BANQ = 0xdcb39b, PASTO = 0x93ad55, TIERRA = 0xc9a46c, AGUA = 0x5f9c86;
export const AUTOS = [0xd8432c, 0x2f6db0, 0xf4f1ea, 0x9aa0a6, 0x2b2b2e, 0xc9c6bf, 0x3f8a33, 0xe3a13a, 0x7a2f2f];
const PAL = { verde: [0x376a25, 0x55902f, 0x8fbd46], oscuro: [0x29521f, 0x3c6c29, 0x699639], jacaranda: [0x58459a, 0x7a62c8, 0xab94ea], amarillo: [0x667828, 0x97a43a, 0xcdc35c] };

// ── Texturas de fachada (dibujadas en canvas; cada mosaico = 6 m de ancho × 1 piso) ─────────────────────────────
const TEX = new Map();
function ventana(g, x, y, w, h, marco = '#efe9dc') {
  g.fillStyle = marco; g.fillRect(x - 2, y - 2, w + 4, h + 4);
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#6f97ba'); gr.addColorStop(.45, '#3b5b7b'); gr.addColorStop(1, '#2a405a'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + 2, y + 2, w * .35, 2);
  g.fillStyle = marco; g.fillRect(x + w / 2 - 1, y, 2, h); g.fillRect(x, y + h * .38, w, 2);
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x - 3, y + h + 2, w + 6, 2);
}
function lienzo(tipo, c, pixel) {
  const k = `${tipo}|${c}|${pixel}`; if (TEX.has(k)) return TEX.get(k);
  const f = pixel ? .25 : 1, cv = document.createElement('canvas'); cv.width = 128 * f; cv.height = 64 * f; const g = cv.getContext('2d'); g.scale(f, f);
  const r = semilla((c * 31 + tipo.length * 977) | 0), muro = hex(c);
  const ruido = (n = 260, a = .07) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(r() * 128 | 0, r() * 64 | 0, 2 + (r() * 3 | 0), 1); } };
  if (tipo === 'casa' || tipo === 'depto') {
    g.fillStyle = muro; g.fillRect(0, 0, 128, 64); ruido();
    g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, 0, 128, 3); g.fillRect(0, 62, 128, 2);
    const n = tipo === 'depto' ? 3 : 2, paso = 128 / n;
    for (let i = 0; i < n; i++) {
      const cx = paso * i + paso / 2, w = tipo === 'depto' ? 22 : 28, x = cx - w / 2, y = 15, h = 30; ventana(g, x, y, w, h);
      if ((i + (tipo === 'depto' ? 0 : 1)) % 2 === 1) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 6, y + h + 4, w + 12, 5); g.fillStyle = '#3a3330'; g.fillRect(x - 6, y + 22, w + 12, 2); for (let k2 = x - 6; k2 <= x + w + 6; k2 += 4) g.fillRect(k2, y + 22, 1, 12); g.fillStyle = '#4f8a35'; g.beginPath(); g.arc(x - 2, y + h + 1, 5, 0, 7); g.fill(); g.fillStyle = '#e8513a'; g.fillRect(x - 4, y + h - 2, 2, 2); }
    }
  } else if (tipo === 'pb') {
    g.fillStyle = muro; g.fillRect(0, 0, 128, 64); ruido();
    g.fillStyle = '#8f8a82'; g.fillRect(8, 20, 56, 44); g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 22; y < 64; y += 4) g.fillRect(8, y, 56, 1); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(6, 17, 60, 3);
    g.fillStyle = '#7a4a2e'; g.fillRect(78, 22, 18, 42); g.fillStyle = '#ffd23f'; g.fillRect(92, 42, 2, 2);
    ventana(g, 104, 22, 18, 18);
  } else if (tipo === 'local') {
    g.fillStyle = muro; g.fillRect(0, 0, 128, 64); ruido();
    const toldos = ['#e8513a', '#2f6db0', '#3f8a33', '#e3a13a', '#7a4fa0', '#1f9e9a'];
    [[4, 60], [68, 124]].forEach(([a, b], i) => {
      const col = toldos[(c + i * 3) % toldos.length];
      g.fillStyle = col; g.fillRect(a, 3, b - a, 9); g.fillStyle = '#fdfbf6'; g.fillRect(a + 6, 6, (b - a) * .55, 3);
      const gr = g.createLinearGradient(a, 24, b, 64); gr.addColorStop(0, '#4f6b80'); gr.addColorStop(1, '#22303c'); g.fillStyle = gr; g.fillRect(a + 2, 24, b - a - 4, 40);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(a + 6, 26, 10, 36);
      for (let k2 = a; k2 < b; k2 += 8) { g.fillStyle = (k2 / 8) % 2 ? col : '#fdfbf6'; g.fillRect(k2, 14, 8, 9); }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(a, 23, b - a, 2);
    });
  } else if (tipo === 'oficina') {
    g.fillStyle = muro; g.fillRect(0, 0, 128, 64); ruido(120, .05);
    const gr = g.createLinearGradient(0, 16, 0, 48); gr.addColorStop(0, '#5a7f98'); gr.addColorStop(1, '#263d4f'); g.fillStyle = gr; g.fillRect(0, 16, 128, 32);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 18, 128, 2); g.fillStyle = tono(c, .8); for (let x = 0; x < 128; x += 16) g.fillRect(x, 16, 2, 32);
    g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, 48, 128, 2);
  } else if (tipo === 'cristal') {
    const gr = g.createLinearGradient(0, 0, 128, 64); gr.addColorStop(0, tono(c, 1.25)); gr.addColorStop(.5, tono(c, .85)); gr.addColorStop(1, tono(c, .6)); g.fillStyle = gr; g.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${.06 + r() * .12})`; g.fillRect((r() * 8 | 0) * 16, 6, 16, 52); }
    g.fillStyle = 'rgba(230,240,245,.55)'; for (let x = 0; x < 128; x += 16) g.fillRect(x, 0, 2, 64); g.fillStyle = tono(c, .45); g.fillRect(0, 0, 128, 6);
  } else if (tipo === 'teja') {
    g.fillStyle = muro; g.fillRect(0, 0, 128, 64);
    for (let y = 0; y < 64; y += 7) { g.fillStyle = tono(c, .7); g.fillRect(0, y, 128, 2); g.fillStyle = tono(c, 1.12); g.fillRect(0, y + 2, 128, 1); for (let x = (y / 7 % 2) * 5; x < 128; x += 10) { g.fillStyle = tono(c, .88); g.fillRect(x, y + 2, 1, 5); if (r() < .12) { g.fillStyle = tono(c, r() < .5 ? 1.12 : .9); g.fillRect(x + 1, y + 2, 9, 5); } } }
  } else if (tipo === 'block' || tipo === 'ladrillo') {
    const bl = tipo === 'block', bw = bl ? 9 : 6, bh = bl ? 4 : 2.6; g.fillStyle = bl ? '#8e8c86' : '#d9c7b0'; g.fillRect(0, 0, 128, 64);
    for (let y = 0, k2 = 0; y < 64; y += bh, k2++) for (let x = -(k2 % 2) * bw / 2; x < 128; x += bw) { g.fillStyle = tono(c, .86 + r() * .26); g.fillRect(Math.round(x + .6), Math.round(y + .5), Math.round(bw - .9), Math.max(1, Math.round(bh - .8))); }
    ruido(120, .05);
  } else if (tipo === 'barda') {
    g.fillStyle = muro; g.fillRect(0, 0, 128, 64); ruido(200, .08); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, 0, 128, 5);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (pixel) t.magFilter = t.minFilter = THREE.NearestFilter; else t.anisotropy = 4;
  TEX.set(k, t); return t;
}
function textura(tipo, c, ru, rv, pixel) {
  ru = Math.max(.5, Math.round(ru * 2) / 2); const k = `${tipo}|${c}|${pixel}|${ru}|${rv}`; if (TEX.has(k)) return TEX.get(k);
  const t = lienzo(tipo, c, pixel).clone(); t.repeat.set(ru, rv); t.needsUpdate = true; TEX.set(k, t); return t;
}
// techo a cuatro aguas con cumbrera (uv en metros para que la teja salga a escala)
function geoTecho(w, d, h) {
  const giro = d > w, W = giro ? d : w, D = giro ? w : d, rr = Math.max(0, W / 2 - D / 2);
  const A = [-W / 2, 0, -D / 2], B = [W / 2, 0, -D / 2], Cc = [W / 2, 0, D / 2], Dd = [-W / 2, 0, D / 2], R1 = [-rr, h, 0], R2 = [rr, h, 0];
  const caras = [[Dd, Cc, R2, 0], [Dd, R2, R1, 0], [B, A, R1, 0], [B, R1, R2, 0], [Cc, B, R2, 1], [A, Dd, R1, 1]];
  const pos = [], uv = [];
  caras.forEach(([a, b, c, lado]) => [a, b, c].forEach((p) => { pos.push(...p); uv.push(lado ? p[2] / 6 : p[0] / 6, lado ? (W / 2 - Math.abs(p[0])) / 3 : (D / 2 - Math.abs(p[2])) / 3); }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  if (giro) g.rotateY(Math.PI / 2); return g;
}

export function kit(E, T, raiz) {
  const { caja, cil, esf, grupo, C } = T, pixel = E.post === 'pixel';
  const sombra = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  // cuerpo con fachada en 4 lados y azotea de color
  function cuerpo(w, h, d, tipo, muro, techo, x, y, z, p, pisos = 1) {
    const fx = conMapa(E, textura(tipo === 'pb' || tipo === 'local' ? 'casa' : tipo, C(muro), d / 6, pisos, pixel)), fz = conMapa(E, textura(tipo, C(muro), w / 6, pisos, pixel));
    const m = sombra(new THREE.Mesh(E.caja(w, h, d), [fx, fx, E.mat(C(techo)), E.mat(C(muro)), fz, fz])); m.position.set(x, y + h / 2, z); p.add(m); return m;
  }
  function pretil(w, d, y, c, p, alto = .55) { const t = .22; caja(w, alto, t, c, 0, y, d / 2 - t / 2, p, { liso: true }); caja(w, alto, t, c, 0, y, -d / 2 + t / 2, p, { liso: true }); caja(t, alto, d, c, w / 2 - t / 2, y, 0, p, { liso: true }); caja(t, alto, d, c, -w / 2 + t / 2, y, 0, p, { liso: true }); }
  function tinaco(x, y, z, p) { cil(.55, .55, 1.15, 0x2b2b2e, x, y, z, p); cil(.42, .5, .18, 0x3a3a3e, x, y + 1.15, z, p); }
  function azotea(w, d, y, techo, p, r) {
    pretil(w, d, y, techo === 0xc9553b ? 0xd9cfc0 : 0xcfc6b6, p);
    if (r() < .85) { const x = (r() - .5) * (w - 2.5), z = (r() - .5) * (d - 2.5); caja(1.4, .35, 1.4, 0xb9b4aa, x, y, z, p, { liso: true }); tinaco(x, y + .35, z, p); }
    if (r() < .55) caja(2.2, 2.2, 2, MUROS[(r() * 9) | 0], (r() - .5) * (w - 3), y, (r() - .5) * (d - 3), p, { liso: true });
    if (r() < .5) { const x = (r() - .5) * (w - 3), z = (r() - .5) * (d - 3); [-1, 1].forEach((s) => cil(.03, .03, 1.6, 0x77797f, x + s * 1.3, y, z, p)); for (let i = 0; i < 3; i++) caja(2.6, .02, .02, 0xeeeeee, x, y + 1.5, z - .3 + i * .3, p, { liso: true, crudo: true }); if (r() < .7) caja(.5, .6, .02, elegir(r, [0xe8513a, 0x2f6db0, 0xffc46b, 0xf4f1ea]), x - .5, y + .9, z, p, { liso: true }); }
    for (let i = 0; i < (r() * 3 | 0); i++) caja(.8, .5, .6, 0xd6d1c6, (r() - .5) * (w - 2), y, (r() - .5) * (d - 2), p, { liso: true });
    if (r() < .25) { const pl = caja(2.2, .06, 1.2, 0x2c3e66, (r() - .5) * (w - 3), y + .4, (r() - .5) * (d - 3), p, { liso: true }); pl.rotation.x = -.35; }
  }

  // ── Casas y edificios ────────────────────────────────────────────────────────────────────────────────────────
  function casaTeja({ x = 0, z = 0, ry = 0, w = 7, d = 9, pisos = 2, muro, teja = 0xd8693f, r = Math.random, p = raiz, barda = true, patio = 2.4 }) {
    const g = grupo(x, 0, z, ry, p); muro = muro ?? elegir(r, MUROS);
    cuerpo(w, 3, d, 'pb', muro, 0xd9cfc0, 0, 0, 0, g); if (pisos > 1) cuerpo(w, 2.8 * (pisos - 1), d, 'casa', muro, 0xd9cfc0, 0, 3, 0, g, pisos - 1);
    const H = 3 + 2.8 * (pisos - 1), tm = conMapa(E, textura('teja', C(teja), 1, 1, pixel));
    const t = sombra(new THREE.Mesh(geoTecho(w + .7, d + .7, 1.5 + r() * .6), tm)); t.position.y = H; g.add(t);
    if (r() < .4) caja(.5, 1.6, .5, 0xd9cfc0, w / 2 - 1, H, -d / 2 + 1.5, g, { liso: true });
    if (barda) { const P2 = patio - .1; caja(w, 1.1, .2, muro, 0, 0, d / 2 + P2, g, { liso: true }); caja(.2, 1.1, P2, muro, -w / 2 + .1, 0, d / 2 + P2 / 2, g, { liso: true }); caja(2.6, 1.6, .06, 0x3a3330, -w / 4, 0, d / 2 + P2 + .02, g, { liso: true }); caja(w - .4, .05, P2 - .2, r() < .5 ? 0xbdb2a2 : PASTO, 0, 0, d / 2 + P2 / 2, g, { liso: true }); if (r() < .6) planta(w / 2 - 1, d / 2 + P2 / 2, g, r); }
    return g;
  }
  function casaAzotea({ x = 0, z = 0, ry = 0, w = 7, d = 10, pisos = 2, muro, techo, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, ry, p); muro = muro ?? elegir(r, MUROS); techo = techo ?? (r() < .6 ? 0xc9553b : elegir(r, [0xbab2a6, 0xd9cdb8, 0x7fae6a]));
    cuerpo(w, 3, d, 'pb', muro, techo, 0, 0, 0, g); const H = 3 + 2.8 * (pisos - 1); if (pisos > 1) cuerpo(w, H - 3, d, 'casa', muro, techo, 0, 3, 0, g, pisos - 1);
    azotea(w, d, H, techo, g, r); return g;
  }
  function casaAngosta({ x = 0, z = 0, ry = 0, w = 5, d = 11, pisos = 3, muro, r = Math.random, p = raiz }) {
    const g = casaAzotea({ x, z, ry, w, d, pisos, muro, r, p });
    for (let f = 1; f < pisos; f++) { caja(w - .6, .15, .9, 0xe9e2d4, 0, 3 + (f - 1) * 2.8, d / 2 + .45, g, { liso: true }); caja(w - .6, .7, .05, 0x3a3330, 0, 3.15 + (f - 1) * 2.8, d / 2 + .88, g, { liso: true }); planta(-w / 2 + .7, d / 2 + .5, g, r, .5, 3.15 + (f - 1) * 2.8); }
    return g;
  }
  function depto({ x = 0, z = 0, ry = 0, w = 14, d = 12, pisos = 6, muro, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, ry, p); muro = muro ?? elegir(r, MUROS); const techo = r() < .5 ? 0xc9553b : 0xbab2a6;
    cuerpo(w, 3.2, d, 'local', muro, techo, 0, 0, 0, g); const H = 3.2 + 2.8 * (pisos - 1); cuerpo(w, H - 3.2, d, 'depto', muro, techo, 0, 3.2, 0, g, pisos - 1);
    pretil(w, d, H, 0xd9cfc0, g); caja(3, 2.6, 3, 0xd9cfc0, w / 4, H, -d / 4, g, { liso: true }); for (let i = 0; i < 3; i++) { caja(1.4, .35, 1.4, 0xb9b4aa, -w / 2 + 1.5 + i * 1.8, H, d / 2 - 1.6, g, { liso: true }); tinaco(-w / 2 + 1.5 + i * 1.8, H + .35, d / 2 - 1.6, g); }
    cil(.04, .04, 3, 0x77797f, -w / 4, H, -d / 4, g); return g;
  }
  function local({ x = 0, z = 0, ry = 0, w = 12, d = 10, muro, letrero = null, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, ry, p); muro = muro ?? elegir(r, MUROS); cuerpo(w, 4, d, 'local', muro, 0xd9cdb8, 0, 0, 0, g); azotea(w, d, 4, 0xd9cdb8, g, r);
    if (letrero) T.letrero(letrero, Math.min(6, w * .6), 1.1, 0, 4.7, d / 2 - .2, 0, g, { fondo: '#e8513a', color: '#ffffff' });
    return g;
  }
  function torreOficina({ x = 0, z = 0, ry = 0, w = 16, d = 14, pisos = 12, muro = 0xe9e3d6, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, ry, p); cuerpo(w, 4.5, d, 'local', muro, 0xbab2a6, 0, 0, 0, g); const H = 4.5 + 3.2 * (pisos - 1);
    cuerpo(w, H - 4.5, d, 'oficina', muro, 0xbab2a6, 0, 4.5, 0, g, pisos - 1); cuerpo(w * .55, 3.2, d * .55, 'oficina', muro, 0xbab2a6, 0, H, 0, g);
    pretil(w, d, H, 0xcfc9bd, g); for (let i = 0; i < 4; i++) caja(1.2, .8, 1.2, 0xd6d1c6, -w / 2 + 1.5 + i * 1.6, H, d / 2 - 1.5, g, { liso: true });
    cil(5.5 * .3, 5.5 * .3, .1, 0x9a9690, w * .2, H + 3.2, 0, g); return g;
  }
  function torreCristal({ x = 0, z = 0, ry = 0, w = 12, d = 12, pisos = 22, c = 0x3d6f8f, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, ry, p), H = 3.4 * pisos; cuerpo(w, H, d, 'cristal', c, 0x6f7b83, 0, 0, 0, g, pisos);
    caja(w + .3, .9, d + .3, 0xe9e5dc, 0, H, 0, g, { liso: true }); caja(w * .6, 2.2, d * .6, 0x6f7b83, 0, H + .9, 0, g, { liso: true }); caja(w + .4, 4, d + .4, 0xd9d4c8, 0, 0, 0, g, { liso: true });
    return g;
  }
  // ── Vegetación ───────────────────────────────────────────────────────────────────────────────────────────────
  function planta(x, z, p, r = Math.random, s = .5, y = 0) { const g = grupo(x, y, z, 0, p); cil(.25 * s, .2 * s, .4 * s, 0xc77b52, 0, 0, 0, g); esf(.45 * s, 0x4f8a35, 0, .7 * s, 0, g); return g; }
  function frondoso(x, z, { s = 1, pal = 'verde', r = Math.random, p = raiz } = {}) {
    const g = grupo(x, 0, z, r() * 6.3, p), P = PAL[pal];
    cil(.13 * s, .2 * s, 1.7 * s, 0x6b4a33, 0, 0, 0, g);
    for (let i = 0; i < 6; i++) { const a = r() * 6.3, k = r() * .85 * s; esf((.58 + r() * .4) * s, P[0], Math.cos(a) * k, (2.4 + r()) * s, Math.sin(a) * k, g); }
    for (let i = 0; i < 5; i++) { const a = 3.6 + r() * 1.6, k = .45 * s; esf((.4 + r() * .25) * s, P[1], Math.cos(a) * k, (3 + r() * .6) * s, Math.sin(a) * k, g); }
    for (let i = 0; i < 3; i++) esf((.2 + r() * .1) * s, P[2], (-.35 + r() * .3) * s, (3.55 + r() * .35) * s, (-.35 + r() * .3) * s, g);
    return g;
  }
  const jacaranda = (x, z, o = {}) => frondoso(x, z, { ...o, pal: 'jacaranda' });
  const palma = (x, z, { s = 1, p = raiz } = {}) => T.arbol(x, z, 2, s, p);
  function pino(x, z, { s = 1, p = raiz } = {}) { const g = grupo(x, 0, z, 0, p); cil(.12 * s, .16 * s, 1.2 * s, 0x5a3e2a, 0, 0, 0, g); [[1.3, 1.2, 1.6], [1, 2.2, 1.4], [.65, 3.1, 1.2]].forEach(([rr, y, h]) => cil(0, rr * s, h * s, 0x2f5a2a, 0, y * s, 0, g)); return g; }
  function bosque({ x = 0, z = 0, w = 30, d = 24, dens = 1, r = Math.random, p = raiz, claros = 3 }) {
    const g = grupo(x, 0, z, 0, p), cl = [];
    caja(w, .05, d, 0x6f9a45, 0, 0, 0, g, { liso: true });
    for (let i = 0; i < claros; i++) { const c = [(r() - .5) * w * .7, (r() - .5) * d * .7, 2 + r() * 3]; cl.push(c); const m = cil(1, 1, .06, TIERRA, c[0], .02, c[1], g); m.scale.set(c[2], 1, c[2] * (.6 + r() * .6)); }
    const n = Math.round(w * d / 7 * dens);
    for (let i = 0; i < n; i++) { const tx = (r() - .5) * w, tz = (r() - .5) * d; if (cl.some(([a, b, rr]) => Math.hypot(tx - a, tz - b) < rr)) continue; const u = r(); frondoso(tx, tz, { s: .75 + r() * .55, pal: u < .05 ? 'jacaranda' : u < .15 ? 'amarillo' : u < .55 ? 'oscuro' : 'verde', r, p: g }); }
    return g;
  }
  // ── Calles ──────────────────────────────────────────────────────────────────────────────────────────────────
  const tramos = (L, cortes) => { const t = []; let a = -L / 2; [...cortes].sort((x, y) => x[0] - y[0]).forEach(([a0, a1]) => { if (a0 > a) t.push([a, Math.min(a0, L / 2)]); a = Math.max(a, a1); }); if (a < L / 2) t.push([a, L / 2]); return t.filter(([x, y]) => y - x > .3); };
  function banquetas(g, largo, ancho, banq, r, { arboles = true, autos = true, postes = true, pal = null, cortes = [] } = {}) {
    const libre = (a) => !cortes.some(([a0, a1]) => a > a0 - banq - 3 && a < a1 + banq + 3);
    [-1, 1].forEach((s) => {
      const zb = s * (ancho / 2 + banq / 2);
      tramos(largo, cortes).forEach(([a0, a1]) => { const L = a1 - a0, m = (a0 + a1) / 2; caja(L, .16, banq, BANQ, m, 0, zb, g, { liso: true }); caja(L, .18, .2, 0xd9d0c3, m, 0, s * (ancho / 2 + .1), g, { liso: true }); for (let a = a0 + .8; a < a1; a += 1.6) caja(.05, .005, banq, 0xc99c86, a, .16, zb, g, { liso: true }); });
      if (arboles) for (let a = -largo / 2 + 3; a < largo / 2; a += 6.5 + r() * 3) if (libre(a)) { const u = r(); (pal === 'jacaranda' && u < .5) || u < .08 ? jacaranda(a, zb, { s: 1.05, r, p: g }) : frondoso(a, zb, { s: 1 + r() * .3, pal: u < .4 ? 'oscuro' : 'verde', r, p: g }); }
      if (postes) for (let a = -largo / 2 + 9; a < largo / 2; a += 22) if (libre(a)) T.poste(a, s * (ancho / 2 + .45), s > 0 ? Math.PI / 2 : -Math.PI / 2, g);
      if (autos) for (let a = -largo / 2 + 3; a < largo / 2 - 3; a += 5.2 + r() * 5) if (libre(a) && r() < .55) T.carro(a, s * (ancho / 2 - 1.15), s > 0 ? Math.PI / 2 : -Math.PI / 2, elegir(r, AUTOS), r() < .2 ? 'pickup' : 'sedan', g);
    });
  }
  function calle({ x = 0, z = 0, largo = 40, ancho = 9, eje = 'x', banq = 2.6, r = Math.random, p = raiz, cortes = [], ...o }) {
    const g = grupo(x, 0, z, eje === 'z' ? Math.PI / 2 : 0, p);
    caja(largo, .05, ancho, ASF, 0, 0, 0, g, { liso: true });
    for (let a = -largo / 2 + 1; a < largo / 2; a += 3.4) if (!cortes.some(([a0, a1]) => a > a0 - 1 && a < a1 + 1)) caja(1.7, .02, .14, 0xf3efe4, a, .05, 0, g, { liso: true });
    banquetas(g, largo, ancho, banq, r, { cortes, ...o }); return g;
  }
  function avenida({ x = 0, z = 0, largo = 60, eje = 'x', r = Math.random, p = raiz, cortes = [], ...o }) {
    const g = grupo(x, 0, z, eje === 'z' ? Math.PI / 2 : 0, p), ancho = 20;
    caja(largo, .05, ancho, ASF, 0, 0, 0, g, { liso: true });
    tramos(largo, cortes).forEach(([a0, a1]) => {
      const L = a1 - a0, m = (a0 + a1) / 2; caja(L, .2, 4, 0xd9d0c3, m, 0, 0, g, { liso: true }); caja(L - .2, .23, 3.6, PASTO, m, 0, 0, g, { liso: true });
      for (let a = a0 + 3; a < a1 - 2; a += 6) { const u = r(); u < .45 ? jacaranda(a, 0, { s: .95, r, p: g }) : u < .6 ? palma(a, 0, { s: 1.1, p: g }) : frondoso(a, 0, { s: .95, r, p: g }); }
      [-1, 1].forEach((s) => { for (let a = a0 + 1; a < a1; a += 3.4) caja(1.7, .02, .14, 0xf3efe4, a, .05, s * 6, g, { liso: true }); });
    });
    banquetas(g, largo, ancho, 3, r, { pal: 'jacaranda', cortes, ...o }); return g;
  }
  function cebra(x, z, eje, ancho, p = raiz) { for (let i = -ancho / 2 + .6; i < ancho / 2; i += 1.1) eje === 'x' ? caja(.55, .02, 2.6, 0xf6f3ec, x + i, .05, z, p, { liso: true }) : caja(2.6, .02, .55, 0xf6f3ec, x, .05, z + i, p, { liso: true }); }
  function glorieta({ x = 0, z = 0, rad = 7, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, 0, p);
    cil(rad, rad, .2, BANQ, 0, 0, 0, g); cil(rad - .9, rad - .9, .23, PASTO, 0, 0, 0, g); caja(2 * rad - 1.6, .25, 1.4, BANQ, 0, 0, 0, g, { liso: true }); caja(1.4, .25, 2 * rad - 1.6, BANQ, 0, 0, 0, g, { liso: true });
    cil(2.6, 2.6, .55, 0xd8cbb0, 0, 0, 0, g); cil(2.25, 2.25, .58, 0x5fa9cf, 0, 0, 0, g); cil(.35, .45, 1.8, 0xd8cbb0, 0, .5, 0, g); cil(.9, .7, .2, 0xd8cbb0, 0, 1.6, 0, g); esf(.35, 0x9fd3ea, 0, 2.1, 0, g, { crudo: true });
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; jacaranda(Math.cos(a) * (rad - 2.6), Math.sin(a) * (rad - 2.6), { s: .75, r, p: g }); T.banca(Math.cos(a) * 3.6, Math.sin(a) * 3.6, -a - Math.PI / 2, g); }
    return g;
  }
  function lago({ x = 0, z = 0, w = 30, d = 20, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, 0, p);
    const orilla = cil(1, 1, .1, 0xd8c79a, 0, 0, 0, g); orilla.scale.set(w / 2 + 1.2, 1, d / 2 + 1.2);
    const agua = cil(1, 1, .14, AGUA, 0, 0, 0, g); agua.scale.set(w / 2, 1, d / 2);
    const isla = cil(1, 1, .3, PASTO, w * .12, 0, -d * .05, g); isla.scale.set(w * .12, 1, d * .16); for (let i = 0; i < 5; i++) frondoso(w * .12 + (r() - .5) * w * .15, -d * .05 + (r() - .5) * d * .2, { s: .7, r, p: g });
    caja(1.4, .3, 6, 0x9a6a3a, -w / 2 + 2, 0, d * .1, g, { liso: true }); for (let i = 0; i < 4; i++) { const b = grupo(-w / 2 + 4 + i * 2.2, .1, d * .1 + (i % 2) * 1.2, .3 * i, g); caja(.9, .35, 2, elegir(r, [0xe8513a, 0x2f6db0, 0xffc46b, 0xf4f1ea]), 0, 0, 0, b, { liso: true }); }
    return g;
  }
  function cancha({ x = 0, z = 0, ry = 0, p = raiz }) {
    const g = grupo(x, 0, z, ry, p), W = 32, D = 21;
    caja(W + 4, .05, D + 4, 0x6f9a45, 0, 0, 0, g, { liso: true }); for (let i = 0; i < 8; i++) caja(W / 8, .055, D, i % 2 ? 0x77ad4a : 0x6aa043, -W / 2 + W / 16 + i * W / 8, 0, 0, g, { liso: true });
    const L = (w, d, x2, z2) => caja(w, .02, d, 0xf6f3ec, x2, .06, z2, g, { liso: true, crudo: true });
    L(W, .15, 0, D / 2); L(W, .15, 0, -D / 2); L(.15, D, W / 2, 0); L(.15, D, -W / 2, 0); L(.15, D, 0, 0); L(4, .15, W / 2 - 2, 4); L(4, .15, W / 2 - 2, -4); L(.15, 8, W / 2 - 4, 0); L(4, .15, -W / 2 + 2, 4); L(4, .15, -W / 2 + 2, -4); L(.15, 8, -W / 2 + 4, 0);
    const c = T.malla(new THREE.RingGeometry(2.8, 3, 40), 0xf6f3ec, 0, .07, 0, g, { crudo: true, rx: -Math.PI / 2 });
    [-1, 1].forEach((s) => { caja(.1, 1.2, .1, 0xffffff, s * W / 2, 0, -1.8, g, { liso: true, crudo: true }); caja(.1, 1.2, .1, 0xffffff, s * W / 2, 0, 1.8, g, { liso: true, crudo: true }); caja(.1, .1, 3.7, 0xffffff, s * W / 2, 1.2, 0, g, { liso: true, crudo: true }); });
    for (let a = -W / 2 - 2; a <= W / 2 + 2; a += 3) { cil(.04, .04, 2.4, 0x77797f, a, 0, D / 2 + 2, g); cil(.04, .04, 2.4, 0x77797f, a, 0, -D / 2 - 2, g); }
    return g;
  }
  function estacionamiento({ x = 0, z = 0, w = 24, d = 16, r = Math.random, p = raiz }) {
    const g = grupo(x, 0, z, 0, p); caja(w, .06, d, 0x6a6b70, 0, 0, 0, g, { liso: true });
    [-d / 2 + 2.6, d / 2 - 2.6].forEach((zz, f) => { for (let a = -w / 2 + 1.3; a < w / 2 - 1; a += 2.6) { caja(.12, .02, 4.6, 0xf3efe4, a - 1.3, .06, zz, g, { liso: true }); if (r() < .7) T.carro(a, zz, f ? 0 : Math.PI, elegir(r, AUTOS), r() < .2 ? 'pickup' : 'sedan', g); } });
    return g;
  }
  function microbus(x, z, ry = 0, p = raiz) {
    const g = grupo(x, 0, z, ry, p); caja(2.4, 1.3, 8, 0x3f9a5a, 0, .5, 0, g, { liso: true }); caja(2.4, 1, 8, 0xf4f1ea, 0, 1.8, 0, g, { liso: true }); caja(2.42, .6, 7.4, 0x4f7891, 0, 2, -.1, g, { liso: true }); caja(2.2, .9, .05, 0x4f7891, 0, 1.9, 4.01, g, { liso: true });
    [[-1.1, 2.6], [1.1, 2.6], [-1.1, -2.6], [1.1, -2.6]].forEach(([a, b]) => { const rr = grupo(a, .45, b, 0, g); T.malla(E.cil(.45, .45, .3), 0x232326, 0, 0, 0, rr, { rz: Math.PI / 2 }); }); return g;
  }
  const taxi = (x, z, ry, p = raiz) => { const g = T.carro(x, z, ry, 0xf4f1ea, 'sedan', p); caja(1.82, .3, 4.42, 0xe25a8a, 0, .55, 0, g, { liso: true }); return g; };

  // ── Oficina Acteck por dentro (muros cortados a 1.3 m para verse desde arriba) ─────────────────────────────────
  const LS = { liso: true }, ROJO = 0xe8513a, GRAF = 0x3a3c42, MADERA = 0x8a5a3a;
  // muros de una sala: lados N (z−), S (z+), E (x+), O (x−); vidrio = cancel completo; puerta = hueco al centro
  function muros(g, w, d, { c = 0xf3ede2, alto = 1.3, vidrio = [], abierto = [], puerta = 'S', ancho = 1.3 } = {}) {
    const t = .15;
    const pieza = (sx, sz, x, z, cristal) => {
      if (cristal) { caja(sx, 2.6, sz, 0xa9d4ea, x, 0, z, g, { liso: true, vidrio: true }); caja(sx + .02, .07, sz + .02, GRAF, x, 2.6, z, g, LS); caja(sx + .02, .07, sz + .02, GRAF, x, 0, z, g, LS); }
      else { caja(sx, alto, sz, c, x, 0, z, g, LS); caja(sx + .01, .04, sz + .01, 0x8d7f74, x, alto, z, g, LS); }
    };
    ['N', 'S', 'E', 'O'].forEach((s) => {
      if (abierto.includes(s)) return;
      const hz = s === 'N' || s === 'S', L = hz ? w : d, cr = vidrio.includes(s);
      const seg = (a0, a1) => { if (a1 - a0 < .05) return; const m = (a0 + a1) / 2, l = a1 - a0; if (hz) pieza(l, t, m, (s === 'N' ? -1 : 1) * (d / 2 - t / 2), cr); else pieza(t, l, (s === 'O' ? -1 : 1) * (w / 2 - t / 2), m, cr); };
      if (s === puerta) { seg(-L / 2, -ancho / 2); seg(ancho / 2, L / 2); } else seg(-L / 2, L / 2);
    });
  }
  const piso = (g, w, d, c) => caja(w, .05, d, c, 0, 0, 0, g, LS);
  function sofa(x, z, ry = 0, c = 0x6b7f99, p = raiz, largo = 1.9) { const g = grupo(x, 0, z, ry, p); caja(largo, .4, .8, c, 0, 0, 0, g, LS); caja(largo - .36, .12, .62, tonoN(c, 1.08), 0, .4, .06, g, LS); caja(largo, .5, .2, c, 0, .4, -.3, g, LS); [-1, 1].forEach((s) => caja(.18, .62, .8, c, s * (largo / 2 - .09), 0, 0, g, LS)); return g; }
  function mesaRedonda(x, z, p = raiz, r2 = .5, h = .74, c = 0xf4efe4) { const g = grupo(x, 0, z, 0, p); cil(.28, .32, .03, GRAF, 0, 0, 0, g); cil(.05, .05, h - .04, GRAF, 0, .03, 0, g); cil(r2, r2, .04, c, 0, h - .04, 0, g); return g; }
  function sillaSimple(x, z, ry = 0, c = 0xe3a13a, p = raiz) { const g = grupo(x, 0, z, ry, p); caja(.42, .05, .42, c, 0, .44, 0, g, LS); caja(.42, .42, .05, c, 0, .49, .19, g, LS); [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]].forEach(([a, b]) => caja(.03, .44, .03, GRAF, a, 0, b, g, LS)); return g; }
  function laptop(x, y, z, ry = 0, p = raiz) { const g = grupo(x, y, z, ry, p); caja(.34, .02, .24, 0xb9bcc2, 0, 0, 0, g, LS); const s = caja(.34, .22, .012, 0x2b2d33, 0, .02, -.12, g, LS); s.rotation.x = -.25; caja(.3, .17, .005, 0x76b6dc, 0, .05, -.105, g, LS).rotation.x = -.25; return g; }
  // productos (para anaqueles y exhibidores)
  function mochila(x, y, z, c, p) { const g = grupo(x, y, z, 0, p); caja(.3, .4, .16, c, 0, 0, 0, g, LS); caja(.24, .17, .06, tonoN(c, .82), 0, .04, .1, g, LS); caja(.12, .04, .03, 0x2b2b2e, 0, .4, 0, g, LS); caja(.31, .03, .17, 0x2b2b2e, 0, .3, 0, g, LS); return g; }
  function audifonos(x, y, z, c, p) { const g = grupo(x, y, z, 0, p); T.malla(new THREE.TorusGeometry(.1, .016, 6, 16, Math.PI), c, 0, .1, 0, g); [-1, 1].forEach((s) => T.malla(E.cil(.05, .05, .045), c === 0x2b2b2e ? ROJO : 0x2b2b2e, s * .1, .08, 0, g, { rz: Math.PI / 2 })); return g; }
  function teclado(x, y, z, c, p) { const g = grupo(x, y, z, 0, p); caja(.44, .03, .15, 0x2b2b2e, 0, 0, 0, g, LS); caja(.4, .012, .11, c, 0, .03, 0, g, LS); caja(.06, .025, .1, 0x2b2b2e, .3, 0, 0, g, LS); return g; }
  function bocina(x, y, z, c, p) { const g = grupo(x, y, z, 0, p); caja(.14, .24, .14, c, 0, 0, 0, g, LS); cil(.045, .045, .01, 0x55575d, 0, .14, .07, g, { rx: Math.PI / 2 }); return g; }
  function cajaCarton(x, y, z, s = .5, p = raiz, ry = 0) { const g = grupo(x, y, z, ry, p); caja(s, s * .8, s, 0xc49a64, 0, 0, 0, g, LS); caja(s + .005, .01, .08, 0xd9c7a0, 0, s * .8, 0, g, LS); caja(s * .3, s * .2, .005, 0xf4f1ea, s * .2, s * .4, s / 2 + .003, g, LS); return g; }
  function tonoN(c, k) { return new THREE.Color(c).multiplyScalar(k).getHex(); }
  function anaquel(x, z, ry = 0, p = raiz, { c = 0xf4f1ea, w = 1.8, prof = .45, niveles = [.1, .55, 1.0, 1.45], llenar = null } = {}) {
    const g = grupo(x, 0, z, ry, p);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caja(.05, 1.9, .05, c === 0xf4f1ea ? 0xd9d4c8 : c, a * (w / 2 - .025), 0, b * (prof / 2 - .025), g, LS));
    caja(w, 1.8, .03, tonoN(c, .9), 0, .1, -prof / 2 + .015, g, LS);
    niveles.forEach((y, i) => { caja(w, .03, prof, c, 0, y, 0, g, LS); if (llenar) llenar(i, y + .03, g, w); });
    return g;
  }
  // sentado en silla: la persona mira hacia +z local; ry de la persona = hacia dónde mira
  const sentado = (x, z, ry, i, p, o = {}) => T.persona({ x, z, ry, pose: 'sentado', i, ropa: o.ropa ?? [ROJO, 0x2f6db0, 0xf4f1ea, 0x3f8a33, 0x7a4fa0][i % 5], pantalon: o.pantalon ?? [0x34384a, 0x5a6b88, 0x2b2b2e][i % 3], peinado: ['corto', 'largo', 'chongo'][i % 3], lentes: i % 4 === 2, falda: !!o.falda, p });

  function recepcion({ x = 0, z = 0, ry = 0, w = 8, d = 10, p = raiz, ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0xe9e2d6); muros(g, w, d, mm);
    caja(3.2, .02, 2.2, 0xd7c3a8, 0, .05, d / 2 - 3, g, LS);
    const zm = -d / 2 + 1.1; caja(4.4, 2.7, .25, GRAF, 0, 0, zm, g, LS); caja(4.42, .12, .27, ROJO, 0, 2.5, zm, g, LS);
    T.letrero('acteck.', 3.2, .8, 0, 1.75, zm + .13, 0, g, { fondo: '#3a3c42', color: '#ffffff' });
    const zd = zm + 1.7; caja(3, 1.05, .7, 0xf4f1ea, 0, 0, zd, g, LS); caja(3.02, .16, .72, ROJO, 0, .72, zd, g, LS); caja(3.2, .05, .82, MADERA, 0, 1.05, zd, g, LS);
    caja(.5, .32, .04, 0x2b2d33, -.6, 1.1, zd - .1, g, LS); caja(.46, .26, .01, 0x76b6dc, -.6, 1.13, zd - .075, g, LS); cil(.05, .04, .1, ROJO, .9, 1.1, zd, g);
    T.persona({ x: 0, z: zm + .85, ry: 0, ropa: ROJO, pantalon: 0x2b2b2e, falda: true, peinado: 'chongo', i: 1, p: g });
    sofa(-w / 2 + .7, d / 2 - 3, Math.PI / 2, 0x6b7f99, g); sofa(w / 2 - .7, d / 2 - 3, -Math.PI / 2, 0x6b7f99, g);
    caja(1.1, .38, .6, MADERA, 0, 0, d / 2 - 3, g, LS); caja(.3, .02, .22, 0xf4f1ea, .2, .38, d / 2 - 3, g, LS);
    sentado(-w / 2 + .8, d / 2 - 2.6, Math.PI / 2, 3, g); T.persona({ x: 1.2, z: d / 2 - 1.2, ry: Math.PI, pose: 'caminando', ropa: 0x7a4fa0, i: 2, p: g });
    T.planta(-w / 2 + .5, -d / 2 + .5, 0, 1.2, g); T.planta(w / 2 - .5, -d / 2 + .5, 1, 1.2, g); T.planta(w / 2 - .5, d / 2 - .6, 0, 1, g);
    return g;
  }
  function isla(x, z, p, r, k = 0) {
    const g = grupo(x, 0, z, 0, p); caja(3.3, .45, .05, ROJO, 0, .74, 0, g, LS);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], i) => {
      const ry = sz > 0 ? 0 : Math.PI; T.escritorio(sx * .82, sz * .42, ry, g); T.silla(sx * .82, sz * 1.2, ry, 0x2b2d33, g);
      if (r() < .7) sentado(sx * .82, sz * 1.12, ry + Math.PI, k * 4 + i, g);
    });
    return g;
  }
  function areaVentas({ x = 0, z = 0, ry = 0, w = 15, d = 13, p = raiz, r = semilla(7), ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0xa9b0b6); muros(g, w, d, mm);
    for (let i = -w / 2 + 1; i < w / 2; i += 2) caja(.02, .01, d - .4, 0x9aa1a7, i, .05, 0, g, LS);
    [[-3.6, -2.6], [3.6, -2.6], [-3.6, 2.6], [3.6, 2.6]].forEach(([a, b], k) => isla(a, b, g, r, k));
    caja(2.6, 1.4, .06, 0xfdfbf6, 0, .8, -d / 2 + .35, g, LS); caja(2.7, .06, .1, GRAF, 0, .78, -d / 2 + .38, g, LS); [-1.2, 1.2].forEach((s) => caja(.05, .8, .05, GRAF, s, 0, -d / 2 + .38, g, LS));
    T.letrero('Ventas', 1.4, .35, 0, 1.95, -d / 2 + .39, 0, g, { fondo: '#e8513a', color: '#ffffff' });
    [0x3f8a33, 0x2f6db0, ROJO, 0xe3a13a].forEach((c, i) => caja(.3, .2 + i * .18, .01, c, -.8 + i * .45, 1.0, -d / 2 + .39, g, LS));
    caja(.6, .9, .5, 0xe7e1d4, w / 2 - .6, 0, 0, g, LS); caja(.5, .12, .4, GRAF, w / 2 - .6, .9, 0, g, LS);
    T.persona({ x: 0, z: 0, ry: Math.PI / 2, pose: 'caminando', ropa: ROJO, pantalon: 0x34384a, i: 5, p: g }); laptop(.25, 1.05, .1, Math.PI / 2, g);
    T.planta(-w / 2 + .5, d / 2 - .5, 0, 1.1, g); T.planta(w / 2 - .5, -d / 2 + .5, 1, 1.1, g);
    return g;
  }
  function direccion({ x = 0, z = 0, ry = 0, w = 7, d = 8, p = raiz, vidrio = ['S', 'E'], ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0xb98a5e); muros(g, w, d, { vidrio, ...mm });
    for (let i = -d / 2 + .3; i < d / 2; i += .3) caja(w - .3, .005, .01, 0xa67a50, 0, .05, i, g, LS);
    const zz = -d / 2 + 2; caja(2.2, .06, 1, 0x6e4529, 0, .72, zz, g, LS); caja(2.2, .66, .05, 0x5a3820, 0, .06, zz + .45, g, LS); [-1, 1].forEach((s) => caja(.06, .72, 1, 0x5a3820, s * 1.07, 0, zz, g, LS));
    laptop(-.3, .78, zz - .1, 0, g); caja(.22, .01, .3, 0xfdfbf6, .5, .78, zz, g, LS); T.planta(.9, zz - .3, 1, .5, g).position.y = .78;
    T.silla(0, zz - .8, Math.PI, 0x2b2b2e, g); T.persona({ x: 0, z: zz - .72, ry: 0, pose: 'sentado', ropa: 0xf4f1ea, pantalon: 0x2b2b2e, lentes: true, i: 6, p: g });
    T.silla(-.55, zz + 1.1, 0, 0x6b7f99, g); T.silla(.55, zz + 1.1, 0, 0x6b7f99, g);
    T.librero(-w / 2 + 1.2, -d / 2 + .35, 0, g); T.librero(w / 2 - 1.2, -d / 2 + .35, 0, g);
    sofa(-w / 2 + .6, d / 2 - 1.8, Math.PI / 2, 0x8b3a3a, g); caja(.9, .38, .55, 0x6e4529, -w / 2 + 1.8, 0, d / 2 - 1.8, g, LS);
    T.planta(w / 2 - .6, d / 2 - .7, 0, 1.2, g); caja(1.6, .02, 1, 0xd9c3a0, 0, .05, zz + 1.4, g, LS);
    return g;
  }
  function salaJuntas({ x = 0, z = 0, ry = 0, w = 8, d = 8, p = raiz, vidrio = ['S'], ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0x8f9aa3); muros(g, w, d, { vidrio, ...mm });
    caja(4.4, .06, 1.4, 0xf4efe4, 0, .72, .3, g, LS); [-1.4, 1.4].forEach((a) => caja(.3, .72, .7, GRAF, a, 0, .3, g, LS));
    for (let i = 0; i < 4; i++) { const a = -1.65 + i * 1.1; T.silla(a, 1.3, 0, 0x2b2d33, g); T.silla(a, -.7, Math.PI, 0x2b2d33, g); if (i !== 1) sentado(a, 1.22, Math.PI, i, g); if (i % 2 === 0) sentado(a, -.62, 0, i + 5, g); }
    [-1, 1].forEach((s) => laptop(s * .8, .78, .7, Math.PI, g));
    const zp = -d / 2 + .45; caja(2.8, 1.6, .1, 0x1e1f24, 0, .9, zp, g, LS); caja(.2, .9, .2, GRAF, 0, 0, zp, g, LS); caja(.9, .05, .4, GRAF, 0, 0, zp, g, LS);
    T.letrero('Junta de ventas', 2.5, .5, 0, 2.15, zp + .06, 0, g, { fondo: '#2f6db0', color: '#ffffff' });
    [0x3f8a33, 0xe3a13a, ROJO, 0x76b6dc, 0x3f8a33].forEach((c, i) => caja(.3, .15 + i * .12, .01, c, -.8 + i * .4, 1.05, zp + .06, g, LS));
    T.persona({ x: 1.9, z: zp + .9, ry: -Math.PI / 4, pose: 'saludando', ropa: ROJO, pantalon: 0x34384a, i: 7, p: g });
    T.planta(-w / 2 + .5, -d / 2 + .5, 1, 1.2, g); T.planta(w / 2 - .5, d / 2 - .5, 0, 1, g);
    return g;
  }
  function comedor({ x = 0, z = 0, ry = 0, w = 7, d = 8, p = raiz, ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0xeadfcf); muros(g, w, d, mm);
    for (let a = -w / 2 + .5; a < w / 2; a += 1) for (let b = -d / 2 + .5; b < d / 2; b += 1) if (((a + b) | 0) % 2 === 0) caja(.98, .005, .98, 0xe0d3bf, a, .05, b, g, LS);
    const zc = -d / 2 + .45; caja(4.4, .88, .6, 0xf4f1ea, -.6, 0, zc, g, LS); caja(4.5, .05, .66, 0x5a5f66, -.6, .88, zc, g, LS);
    caja(.6, .02, .4, 0xc9c6bf, -1.6, .93, zc, g, LS); cil(.02, .02, .28, 0xc9c6bf, -1.6, .93, zc - .22, g);
    caja(.5, .3, .36, 0x2b2b2e, .3, .93, zc, g, LS); caja(.3, .2, .01, 0x3b5b7b, .25, .98, zc + .18, g, LS);
    caja(.22, .34, .24, 0x1e1e20, 1.0, .93, zc, g, LS); cil(.07, .07, .12, 0x6e4529, 1.0, .95, zc + .04, g);
    caja(.82, 1.85, .7, 0xdedcd6, w / 2 - .6, 0, zc + .05, g, LS); caja(.02, .5, .03, 0x9aa0a6, w / 2 - .95, 1.1, zc + .41, g, LS); caja(.02, .3, .03, 0x9aa0a6, w / 2 - .95, .6, zc + .41, g, LS); caja(.83, .02, .71, 0xc9c6bf, w / 2 - .6, 1.25, zc + .05, g, LS);
    caja(.36, .95, .36, 0xf4f1ea, -w / 2 + .5, 0, zc + 1, g, LS); cil(.16, .16, .45, 0x8fc8e8, -w / 2 + .5, .95, zc + 1, g, { vidrio: true });
    [[-1.2, .9], [1.4, 1.6]].forEach(([a, b], k) => { mesaRedonda(a, b, g); [0, 1, 2, 3].forEach((j) => { const t = j * Math.PI / 2; sillaSimple(a + Math.sin(t) * .8, b + Math.cos(t) * .8, t, [0xe3a13a, ROJO][k], g); if ((j + k) % 2 === 0) sentado(a + Math.sin(t) * .72, b + Math.cos(t) * .72, t + Math.PI, j + k * 3, g); }); cil(.04, .035, .1, 0xf4f1ea, a + .1, .74, b, g); });
    T.planta(-w / 2 + .5, d / 2 - .5, 0, 1, g);
    return g;
  }
  function banos({ x = 0, z = 0, ry = 0, w = 3.5, d = 8, p = raiz, ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0xd7e8ea); muros(g, w, d, { c: 0xe6f1f2, ...mm });
    caja(.12, 1.3, d * .55, 0xe6f1f2, 0, 0, -d * .2, g, LS);
    [-1, 1].forEach((s) => {
      const xc = s * w / 4; T.letrero(s < 0 ? 'Mujeres' : 'Hombres', .9, .25, xc, 1.55, d / 2 - .1, 0, g, { fondo: s < 0 ? '#e25a8a' : '#2f6db0', color: '#ffffff' });
      [-d / 2 + .8, -d / 2 + 2.2].forEach((zz, k) => { cil(.19, .16, .4, 0xffffff, xc, 0, zz, g); caja(.38, .38, .16, 0xffffff, xc, .25, zz - .28, g, LS); caja(.36, .04, .36, 0xf4f1ea, xc, .4, zz + .02, g, LS); caja(w / 2 - .2, 1.1, .05, 0x1f9e9a, xc, .15, zz + .7, g, LS); if (k === 0) caja(.05, 1.1, 1.4, 0x1f9e9a, xc + s * (w / 4 - .05), .15, zz, g, LS); });
      caja(w / 2 - .3, .85, .5, 0xf4f1ea, xc, 0, d * .22, g, LS); caja(w / 2 - .3, .04, .52, 0x5a5f66, xc, .85, d * .22, g, LS); cil(.15, .13, .03, 0xffffff, xc, .87, d * .22, g); caja(w / 2 - .5, .6, .03, 0xbfe0ee, xc, 1.0, d * .22 - .26, g, { liso: true, vidrio: true });
    });
    return g;
  }
  function exhibicion({ x = 0, z = 0, ry = 0, w = 8, d = 12, p = raiz, vidrio = ['S'], ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0xf2efe9); muros(g, w, d, { vidrio, ...mm });
    const COL = [ROJO, 0x2b2b2e, 0x2f6db0, 0x7a8088, 0x3f8a33];
    const llenar = (i, y, q, aw) => { const n = i === 0 ? 4 : i === 3 ? 6 : 4; for (let j = 0; j < n; j++) { const a = -aw / 2 + aw / n * (j + .5), c = COL[(i + j) % COL.length]; if (i === 0) mochila(a, y, 0, c, q); else if (i === 1) audifonos(a, y, 0, c, q); else if (i === 2) teclado(a, y, 0, c, q); else bocina(a, y, 0, c, q); } };
    [-2.1, 0, 2.1].forEach((a) => anaquel(a, -d / 2 + .4, 0, g, { llenar }));
    [-2.6, -.6, 1.4, 3.4].forEach((b) => anaquel(w / 2 - .4, b, -Math.PI / 2, g, { llenar, c: 0x2b2d33 }));
    const ze = .6; caja(2.4, .9, 1.1, 0xf4f1ea, -.8, 0, ze, g, LS); caja(2.42, .12, 1.12, ROJO, -.8, .78, ze, g, LS);
    laptop(-1.5, .9, ze, 0, g); teclado(-.8, .9, ze + .15, ROJO, g); audifonos(-.1, .9, ze, 0x2b2b2e, g);
    [[-2.8, 3], [-1, 3.6], [.8, 3]].forEach(([a, b], i) => { cil(.25, .25, 1.1, 0xf4f1ea, a, 0, b, g); audifonos(a, 1.1, b, COL[i], g); });
    caja(2.4, .6, .1, GRAF, -.8, 2.0, -d / 2 + .9, g, LS); T.letrero('Sala de exhibición', 2.3, .5, -.8, 2.3, -d / 2 + .96, 0, g, { fondo: '#3a3c42', color: '#ffffff' });
    T.persona({ x: .6, z: 1.6, ry: -Math.PI / 2 - .4, pose: 'saludando', ropa: ROJO, pantalon: 0x2b2b2e, i: 8, p: g });
    T.persona({ x: -.4, z: 2.2, ry: Math.PI / 2 + .6, ropa: 0x1f9e9a, pantalon: 0x5a6b88, peinado: 'largo', i: 9, p: g });
    T.planta(-w / 2 + .5, d / 2 - .5, 1, 1.2, g);
    return g;
  }
  function bodegaChica({ x = 0, z = 0, ry = 0, w = 5.5, d = 8, p = raiz, ...mm } = {}) {
    const g = grupo(x, 0, z, ry, p); piso(g, w, d, 0xb9b4aa); muros(g, w, d, { c: 0xddd8cc, ...mm });
    caja(w - .6, .01, .1, 0xf2c23a, 0, .05, d / 2 - 1.6, g, LS); caja(.1, .01, d - 2, 0xf2c23a, -.2, .05, -.6, g, LS);
    const cajas = (i, y, q, aw) => { for (let j = 0; j < 3; j++) cajaCarton(-aw / 2 + aw / 3 * (j + .5), y, 0, .42, q, (j % 2) * .2); };
    [-1.8, .4].forEach((b) => anaquel(-w / 2 + .45, b, Math.PI / 2, g, { c: 0x77797f, w: 2, prof: .6, llenar: cajas }));
    anaquel(0, -d / 2 + .45, 0, g, { c: 0x2f6db0, w: 2, prof: .6, llenar: cajas });
    caja(1.2, .14, 1, 0x9a6a3a, 1.4, 0, .6, g, LS); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 3; k++) cajaCarton(1.12 + i * .56, .14 + k * .44, .35 + j * .5, .5, g);
    caja(.55, .08, 1.1, 0xe8513a, 1.4, .02, 2.2, g, LS); caja(.5, .3, .2, 0xe8513a, 1.4, 0, 2.75, g, LS); const m = caja(.04, .9, .04, 0x2b2b2e, 1.4, .3, 2.85, g, LS); m.rotation.x = .3;
    T.persona({ x: .4, z: 1.6, ry: Math.PI * .8, pose: 'caminando', ropa: 0x2f6db0, chaleco: true, i: 10, p: g });
    return g;
  }
  function oficinaActeck({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(11) } = {}) {
    const g = grupo(x, 0, z, ry, p);
    caja(31.6, .12, 21.6, 0xd9cfc0, 0, -.12, 0, g, LS); caja(34, .14, 3.4, BANQ, 0, -.14, 12.6, g, LS);
    direccion({ x: -12, z: -6.5, w: 7, d: 8, p: g, vidrio: ['S'] }); salaJuntas({ x: -4.5, z: -6.5, w: 8, d: 8, p: g, vidrio: ['S'] });
    comedor({ x: 3, z: -6.5, w: 7, d: 8, p: g }); banos({ x: 8.25, z: -6.5, w: 3.5, d: 8, p: g }); bodegaChica({ x: 12.75, z: -6.5, w: 5.5, d: 8, p: g });
    recepcion({ x: -11.5, z: 4, w: 8, d: 13, p: g, abierto: ['N', 'E'] }); areaVentas({ x: 0, z: 4, w: 15, d: 13, p: g, r, abierto: ['N', 'E', 'O'], puerta: '' });
    exhibicion({ x: 11.5, z: 4, w: 8, d: 13, p: g, abierto: ['N', 'O'] });
    caja(3.4, 1.1, .5, GRAF, -11.5, 0, 12.2, g, LS); T.letrero('acteck.', 3, .8, -11.5, .6, 12.46, 0, g, { fondo: '#e8513a', color: '#ffffff' });
    [-15, -6, 6, 15].forEach((a) => T.planta(a, 11.5, 0, 1.4, g));
    return g;
  }

  // ── Personas estilo Mini World (cabeza ≈ 1/6.5 de la altura; 8 peinados, 10 atuendos, 6 poses) ─────────────────
  const PIEL_MW = [0xf3cfa8, 0xe6b48c, 0xcf9670, 0xa86f4c, 0x7c4e33], PELO_MW = [0x2a2120, 0x4a3022, 0x1c1a1a, 0x9a6a38, 0x6e4a30, 0xb9b2a8];
  const ATUENDOS = [
    { n: 'Camisa Acteck', c: ROJO, p: 0x34384a, logo: true }, { n: 'Polo azul', c: 0x2f6db0, p: 0xc9b48f }, { n: 'Camisa blanca', c: 0xf4f1ea, p: 0x2b2b2e },
    { n: 'Saco gris', c: 0x6b6f78, p: 0x6b6f78, saco: 0xf4f1ea }, { n: 'Blusa y falda', c: 0xe9a0b4, p: 0x34384a, falda: true }, { n: 'Sudadera verde', c: 0x3f8a33, p: 0x5a6b88 },
    { n: 'Vestido amarillo', c: 0xf2c23a, p: 0xf2c23a, falda: true, vestido: true }, { n: 'Chaleco de almacén', c: 0x2f6db0, p: 0x34384a, chaleco: true }, { n: 'Playera morada', c: 0x7a4fa0, p: 0x5a6b88 },
    { n: 'Saco azul marino', c: 0x25324a, p: 0x25324a, saco: 0x8fc8e8 },
  ];
  const PEINADOS = ['corto', 'largo', 'chongo', 'coleta', 'rapado', 'rizado', 'copete', 'barba'];
  const POSES = ['parado', 'camina', 'sentado', 'telefono', 'caja', 'senala'];
  function personaMW({ x = 0, z = 0, ry = 0, i = 0, atuendo, peinado, pose = 'parado', lentes = false, gorra = false, casco: cascoObra, logo, zancada = 1, brazos, colorPiel, colorPelo, cabeza, p = raiz } = {}) {
    // `atuendo` también puede ser un objeto { c, p, saco… }; `brazos` = [izq, der] con { ax, ex, rz } (agentes.js)
    const A = atuendo && typeof atuendo === 'object' ? atuendo : ATUENDOS[(atuendo ?? i) % ATUENDOS.length], pe = PEINADOS[(peinado ?? i) % PEINADOS.length], k = cabeza ?? E.cabeza ?? 1;
    const piel = colorPiel ?? E.piel ?? PIEL_MW[i % PIEL_MW.length], pelo = colorPelo ?? PELO_MW[(i * 2 + 1) % PELO_MW.length], cp = { crudo: !!E.piel, liso: true };
    const g = grupo(x, 0, z, ry, p), sent = pose === 'sentado', cam = pose === 'camina', cadera = sent ? .47 : .85;
    // piernas: cadera → muslo → rodilla → espinilla → zapato
    [-1, 1].forEach((s) => {
      const h = grupo(s * .085, cadera, 0, 0, g); h.rotation.x = sent ? -Math.PI / 2 : cam ? s * .38 * zancada : 0;
      caja(.13, .4, .14, A.falda && !sent ? piel : A.p, 0, -.4, 0, h, LS);
      const r = grupo(0, -.4, 0, 0, h); r.rotation.x = sent ? Math.PI / 2 : cam && s * zancada > 0 ? .25 : 0;
      caja(.12, .38, .13, A.falda ? piel : A.p, 0, -.38, 0, r, LS); caja(.13, .07, .22, 0x2b2622, 0, -.45, .04, r, LS);
    });
    caja(.3, .14, .18, A.p, 0, cadera - .07, 0, g, LS);
    if (A.falda) { const f = cil(.2, .26, A.vestido ? .42 : .36, A.p, 0, cadera - .3, sent ? .05 : 0, g); f.scale.z = .75; }
    const yt = cadera + .05; caja(.34, .5, .2, A.c, 0, yt, 0, g, LS);
    if (A.saco) { caja(.08, .42, .01, A.saco, 0, yt + .08, .101, g, LS); caja(.03, .24, .012, A.corbata ?? ROJO, 0, yt + .22, .103, g, LS); }
    if (A.chaleco) { caja(.36, .36, .22, 0xff8a1e, 0, yt + .1, 0, g, LS); caja(.37, .04, .23, 0xf4f1ea, 0, yt + .3, 0, g, LS); }
    if (logo ?? A.logo) { caja(.1, .04, .006, 0xffffff, -.08, yt + .36, .101, g, LS); caja(.03, .04, .008, ROJO, -.115, yt + .36, .103, g, LS); }
    // brazos: hombro → codo → mano
    const codos = []; const ys = yt + .47, telefono = pose === 'telefono', carga = pose === 'caja', senala = pose === 'senala';
    [-1, 1].forEach((s) => {
      const sh = grupo(s * .22, ys, 0, 0, g); sh.rotation.z = s * .1;
      let ax = 0, ex = 0;
      if (cam) ax = (s * zancada > 0 ? -.4 : .4) * Math.abs(zancada); if (sent) { ax = -.55; ex = -.9; } if (carga) { ax = -.95; ex = -.55; } if (pose === 'empuja') { ax = -1; ex = -.25; }
      if (telefono && s > 0) { ax = -.35; ex = -2.45; sh.rotation.z = .35; } if (senala && s > 0) { ax = -1.45; sh.rotation.z = .25; }
      const bz = brazos?.[s < 0 ? 0 : 1]; if (bz) { ax = bz.ax ?? ax; ex = bz.ex ?? ex; if (bz.rz != null) sh.rotation.z = s * bz.rz; }
      sh.rotation.x = ax; caja(.1, .3, .11, A.vestido ? piel : A.c, 0, -.3, 0, sh, LS);
      const el = grupo(0, -.3, 0, 0, sh); el.rotation.x = ex; codos.push(el); caja(.09, .27, .1, A.vestido ? piel : A.c, 0, -.27, 0, el, LS); esf(.055, piel, 0, -.31, 0, el, cp);
      if (telefono && s > 0) caja(.05, .12, .02, 0x1e1e20, 0, -.38, .05, el, LS);
      if (senala && s > 0) caja(.025, .09, .025, piel, 0, -.4, 0, el, cp);
    });
    if (carga) cajaCarton(0, ys - .32, .38, .42, g);
    cil(.055, .055, .06, piel, 0, ys, 0, g, cp);
    const R = .13 * k, cab = grupo(0, ys + .05 + R, 0, 0, g); esf(R, piel, 0, 0, 0, cab, cp);
    esf(.03 * k, piel, -R, 0, 0, cab, cp); esf(.03 * k, piel, R, 0, 0, cab, cp);
    // cara
    [-1, 1].forEach((s) => { const o = esf(.02 * k, 0x231b22, s * .045 * k, .01 * k, R * .93, cab, { crudo: true }); o.scale.z = .5; esf(.007 * k, 0xffffff, s * .045 * k + .007 * k, .018 * k, R * .98, cab, { crudo: true }); const m = esf(.02 * k, 0xff9aa8, s * .072 * k, -.035 * k, R * .85, cab, { crudo: true }); m.scale.z = .4; });
    caja(.045 * k, .01 * k, .01, 0x8a3a3a, 0, -.055 * k, R * .96, cab, { crudo: true, liso: true });
    // peinado
    const casco = (sy = .72, sc = 1.06) => { const h = esf(R * sc, pelo, 0, .03 * k, -.015 * k, cab); h.scale.set(1, sy, 1); return h; };
    if (pe === 'corto') casco();
    else if (pe === 'largo') { casco(); caja(R * 2, R * 2.1, R * .8, pelo, 0, -R * 1.5, -R * .55, cab, LS); }
    else if (pe === 'chongo') { casco(); esf(R * .45, pelo, 0, R * .95, -R * .45, cab); }
    else if (pe === 'coleta') { casco(); const c = grupo(0, R * .2, -R * 1.05, 0, cab); c.rotation.x = .5; caja(R * .5, R * 1.6, R * .45, pelo, 0, -R * 1.5, 0, c, LS); esf(R * .18, ROJO, 0, 0, R * .05, c, { crudo: true }); }
    else if (pe === 'rapado') casco(.6, 1.01);
    else if (pe === 'rizado') { casco(.8, 1.08); for (let j = 0; j < 9; j++) { const a = j / 9 * Math.PI * 2; esf(R * .32, pelo, Math.cos(a) * R * .85, R * .45, Math.sin(a) * R * .85 - R * .1, cab); } }
    else if (pe === 'copete') { casco(.7, 1.04); const c = esf(R * .45, pelo, 0, R * .85, R * .45, cab); c.scale.set(1.4, .8, 1); }
    else if (pe === 'barba') { const c = esf(R * 1.02, pelo, 0, -R * .25, R * .1, cab); c.scale.set(1, .65, .95); esf(R * .98, piel, 0, R * .05, R * .12, cab, cp); [-1, 1].forEach((s) => { const o = esf(.02 * k, 0x231b22, s * .045 * k, .01 * k, R * 1.08, cab, { crudo: true }); o.scale.z = .5; }); }
    if (lentes) { [-1, 1].forEach((s) => T.malla(new THREE.TorusGeometry(.032 * k, .005 * k, 6, 16), 0x2b2b2e, s * .045 * k, .01 * k, R * 1.0, cab, { crudo: true })); caja(.03 * k, .006 * k, .006 * k, 0x2b2b2e, 0, .012 * k, R * 1.0, cab, { crudo: true, liso: true }); }
    if (cascoObra) { const cc = cascoObra === true ? 0xf2c23a : cascoObra, c = esf(R * 1.12, cc, 0, .07 * k, 0, cab); c.scale.set(1, .72, 1.06); cil(R * 1.3, R * 1.3, .02, cc, 0, .03 * k, 0, cab).scale.z = 1.1; caja(.03 * k, .04 * k, R * 2.1, osc(cc, .85), 0, R * .78, 0, cab, LS); }
    if (gorra) { const c = esf(R * 1.08, ROJO, 0, .05 * k, 0, cab); c.scale.set(1, .62, 1); const v = cil(R * .9, R * .9, .015, ROJO, 0, .04 * k, R * .7, cab); v.scale.z = .7; esf(R * .14, 0xffffff, 0, R * .7, 0, cab, { crudo: true }); }
    g.userData = { codos, cab, R, yt, ys, cadera };
    return g;
  }

  // ── Vendedores: en ruta con portafolio/laptop/muestrario, camioneta utilitaria Acteck y visita a tienda ─────────
  const BLANCO = 0xf6f3ec;
  function vendedor({ x = 0, z = 0, ry = 0, i = 0, objeto = 'portafolio', pose = 'parado', zancada = 1, p = raiz } = {}) {
    const ATV = [0, 9, 3, 0, 4, 9], g = grupo(x, 0, z, ry, p);
    personaMW({ i, atuendo: ATV[i % ATV.length], peinado: [0, 6, 1, 4, 3, 7][i % 6], pose, zancada, lentes: i % 3 === 1, gorra: false, logo: true, p: g });
    const ax = pose === 'camina' ? .4 : 0, yh = 1.37 - .6 * Math.cos(ax), zh = -.6 * Math.sin(ax);
    if (objeto === 'portafolio') {
      const q = grupo(-.25, yh, zh, 0, g); caja(.04, .07, .02, 0x231b16, -.05, -.07, 0, q, LS); caja(.04, .07, .02, 0x231b16, .05, -.07, 0, q, LS); caja(.14, .02, .025, 0x231b16, 0, -.02, 0, q, LS);
      caja(.44, .32, .1, 0x5a3a26, 0, -.4, 0, q, LS); caja(.45, .04, .11, 0x3f2a1c, 0, -.2, 0, q, LS); [-.12, .12].forEach((a) => caja(.04, .03, .005, 0xd8c070, a, -.18, .053, q, { liso: true, crudo: true }));
    } else if (objeto === 'laptop') {
      const c = caja(.03, .78, .02, 0x2b2b2e, -.02, .9, .11, g, LS); c.rotation.z = .62;
      const b = grupo(-.27, .72, .02, 0, g); b.rotation.z = -.08; caja(.08, .3, .38, GRAF, 0, 0, 0, b, LS); caja(.085, .03, .3, ROJO, 0, .2, 0, b, LS); caja(.082, .12, .2, 0x4a4c52, 0, .05, 0, b, LS);
    } else if (objeto === 'muestrario') {
      const q = grupo(-.25, yh, zh - .1, 0, g); q.rotation.x = -.45;
      [-.1, .1].forEach((a) => cil(.012, .012, .55, 0x9aa0a6, a, -.55, 0, q)); caja(.24, .03, .03, 0x2b2b2e, 0, -.02, 0, q, LS);
      caja(.42, .62, .26, ROJO, 0, -1.15, 0, q, LS); caja(.43, .06, .27, 0xb8372a, 0, -.62, 0, q, LS); caja(.3, .08, .005, 0xffffff, 0, -.82, .132, q, { liso: true, crudo: true });
      [-.16, .16].forEach((a) => T.malla(E.cil(.05, .05, .04), 0x232326, a, -1.18, -.1, q, { rz: Math.PI / 2 }));
    }
    return g;
  }
  function llantaV(x, z, p, rr = .36) { const q = grupo(x, rr, z, 0, p); T.malla(E.cil(rr, rr, .26), 0x232326, 0, 0, 0, q, { rz: Math.PI / 2 }); T.malla(E.cil(rr * .55, rr * .55, .28), 0xc9c6bf, 0, 0, 0, q, { rz: Math.PI / 2 }); return q; }
  function camionetaActeck({ x = 0, z = 0, ry = 0, abierta = false, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 2, VID = 0x7fa8c4;
    caja(W - .1, .2, 5.1, 0x2b2b2e, 0, .25, -.1, g, LS);
    caja(W, 1.95, 3.7, BLANCO, 0, .42, -.85, g, LS); caja(W - .06, .05, 3.6, 0xdedad2, 0, 2.37, -.85, g, LS);
    caja(W, .8, 1.1, BLANCO, 0, .42, 1.55, g, LS); caja(W - .04, .9, .8, BLANCO, 0, 1.22, 1.35, g, LS);
    const pa = caja(W - .12, .78, .05, VID, 0, 1.3, 1.78, g, LS); pa.rotation.x = -.42;
    caja(W - .04, .5, .65, BLANCO, 0, .42, 2.4, g, LS); const co = caja(W - .06, .06, .55, BLANCO, 0, .9, 2.32, g, LS); co.rotation.x = .12;
    caja(1.2, .26, .04, 0x3a3c42, 0, .58, 2.73, g, LS); [-.72, .72].forEach((a) => caja(.32, .14, .04, 0xfff2c4, a, .74, 2.73, g, { liso: true, crudo: true }));
    caja(W + .02, .18, .16, 0x5a5d63, 0, .3, 2.78, g, LS); caja(.5, .14, .02, 0xf4f1ea, 0, .36, 2.87, g, LS);
    [-1, 1].forEach((s) => {
      caja(.03, .52, .62, VID, s * (W / 2 + .005), 1.32, 1.4, g, LS); caja(.12, .18, .08, 0x2b2b2e, s * (W / 2 + .1), 1.55, 1.85, g, LS);
      caja(.02, .38, 3.7, ROJO, s * (W / 2 + .005), .78, -.85, g, LS); caja(.02, .08, 3.7, 0xb8372a, s * (W / 2 + .005), 1.18, -.85, g, LS);
      T.letrero('acteck.', 2.3, .62, s * (W / 2 + .02), 1.62, -1, s * Math.PI / 2, g, { fondo: null, color: '#e8513a' });
      T.letrero('Tecnología para tu día', 2.2, .24, s * (W / 2 + .02), .96, -1, s * Math.PI / 2, g, { fondo: null, color: '#ffffff' });
      caja(.02, .03, .3, 0x5a5d63, s * (W / 2 + .01), 1.05, .55, g, LS);
      [1.75, -1.95].forEach((b) => caja(.04, .5, 1.05, 0x2b2b2e, s * (W / 2 - .01), .18, b, g, LS));
      caja(.12, .3, .05, 0xe0563f, s * .92, 1.7, -2.72, g, { liso: true, crudo: true });
    });
    [[-.92, 1.75], [.92, 1.75], [-.92, -1.95], [.92, -1.95]].forEach(([a, b]) => llantaV(a, b, g));
    caja(W, .14, .18, 0x5a5d63, 0, .3, -2.78, g, LS); caja(.5, .14, .02, 0xf4f1ea, 0, .5, -2.71, g, LS);
    if (!abierta) { caja(W - .04, 1.85, .04, BLANCO, 0, .48, -2.72, g, LS); caja(.02, 1.8, .05, 0xcac6bd, 0, .5, -2.73, g, LS); [-.45, .45].forEach((a) => caja(W / 2 - .3, .5, .02, VID, a, 1.6, -2.75, g, LS)); T.letrero('acteck.', 1.2, .34, 0, 1.15, -2.76, Math.PI, g, { fondo: null, color: '#e8513a' }); }
    else {
      caja(W - .1, .04, 3.6, 0x8a8f96, 0, .44, -.85, g, LS);
      [-1, 1].forEach((s) => { const pu = grupo(s * (W / 2 - .02), .48, -2.74, -s * 1.75, g); caja(W / 2 - .04, 1.85, .04, BLANCO, -s * (W / 2 - .02) / 2, 0, 0, pu, LS); caja(.6, .5, .02, VID, -s * .5, 1.1, -.03, pu, LS); });
      [-1, 1].forEach((s) => { anaquel(s * .62, -1.6, -s * Math.PI / 2, g, { w: 1.9, prof: .5, niveles: [.48, .9, 1.32, 1.74], llenar: (k, y, q, aw) => { const n = 3; for (let j = 0; j < n; j++) { const a = -aw / 2 + aw / n * (j + .5); (k % 2 ? cajaCarton(a, y, 0, .36, q, j * .3) : [mochila, audifonos, teclado, bocina][(k + j) % 4](a, y, 0, [ROJO, 0x2b2b2e, 0x2f6db0][j % 3], q)); } } }); });
    }
    return g;
  }
  function muestrario({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p);
    [-.75, .75].forEach((a) => [-.3, .3].forEach((b) => cil(.02, .02, .72, 0x77797f, a, 0, b, g)));
    caja(1.8, .04, .8, 0xf4f1ea, 0, .72, 0, g, LS); caja(1.84, .45, .02, ROJO, 0, .32, .41, g, LS); caja(.02, .45, .82, ROJO, .92, .32, 0, g, LS); caja(.02, .45, .82, ROJO, -.92, .32, 0, g, LS);
    T.letrero('acteck.', .9, .26, 0, .55, .425, 0, g, { fondo: null, color: '#ffffff' });
    const m = grupo(-.35, .76, -.05, 0, g); caja(.9, .08, .55, 0x2b2b2e, 0, 0, 0, m, LS); caja(.86, .03, .51, 0x5b2b2b, 0, .05, 0, m, LS);
    const tapa = caja(.9, .55, .06, 0x2b2b2e, 0, .05, -.3, m, LS); tapa.rotation.x = -.15; caja(.8, .45, .01, 0x5b2b2b, 0, .1, -.26, m, LS);
    audifonos(-.25, .08, .05, ROJO, m); bocina(.05, .08, .08, 0x2b2b2e, m); caja(.1, .03, .16, 0x2b2b2e, .27, .08, .05, m, LS); caja(.02, .01, .05, ROJO, .27, .11, .1, m, LS);
    teclado(.42, .76, .15, ROJO, g); mochila(.6, .76, -.15, 0x2f6db0, g);
    caja(.3, .02, .22, 0xf4f1ea, .1, .76, .25, g, LS); caja(.26, .021, .08, ROJO, .1, .765, .2, g, LS);
    const t = grupo(1.25, 0, -.1, 0, g); caja(.5, .05, .35, GRAF, 0, 0, 0, t, LS); caja(.45, 1.6, .05, BLANCO, 0, .05, 0, t, LS); caja(.47, .3, .06, ROJO, 0, 1.4, 0, t, LS);
    T.letrero('acteck.', .42, .14, 0, 1.55, .035, 0, t, { fondo: null, color: '#ffffff' }); [.5, .9].forEach((y, k) => { caja(.4, .02, .18, 0xdedad2, 0, y + .05, .1, t, LS); (k ? audifonos : teclado)(0, y + .08, .1, k ? 0x2b2b2e : ROJO, t); });
    return g;
  }
  function exhibidorActeck({ x = 0, z = 0, ry = 0, p = raiz, w = 1.3 } = {}) {
    const g = grupo(x, 0, z, ry, p), d = .55, COL = [ROJO, 0x2b2b2e, 0x2f6db0, 0x7a8088];
    caja(w, .18, d, ROJO, 0, 0, 0, g, LS); caja(w, 1.75, .06, BLANCO, 0, .18, -d / 2 + .03, g, LS); [-1, 1].forEach((s) => caja(.05, 1.95, d, 0xdedad2, s * (w / 2 - .025), 0, 0, g, LS));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) caja(.02, .02, .01, 0xc9c6bf, -w / 2 + .12 + j * (w - .24) / 8, .5 + i * .22, -d / 2 + .065, g, { liso: true, crudo: true });
    const cop = caja(w + .1, .42, .18, ROJO, 0, 1.95, -d / 2 + .12, g, LS); T.letrero('acteck.', w * .8, .3, 0, 2.16, -d / 2 + .215, 0, g, { fondo: null, color: '#ffffff' });
    T.letrero('Ofertas', w * .5, .14, 0, .1, d / 2 + .005, 0, g, { fondo: '#f4f1ea', color: '#e8513a' });
    [.2, .62, 1.04, 1.46].forEach((y, k) => { caja(w - .1, .03, d - .08, 0xf4f1ea, 0, y, .02, g, LS); caja(w - .1, .06, .01, ROJO, 0, y - .02, d / 2 - .02, g, LS);
      const n = k === 1 ? 4 : 3; for (let j = 0; j < n; j++) { const a = -w / 2 + .15 + (w - .3) / n * (j + .5), c = COL[(k + j) % 4]; [mochila, audifonos, teclado, bocina][k](a, y + .03, .02, c, g); } });
    return g;
  }
  function visitaTienda({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p);
    caja(22, .14, 3, BANQ, 0, 0, 1.5, g, LS); caja(22, .06, 7, ASF, 0, 0, 6.5, g, LS); for (let a = -10; a < 11; a += 2.5) caja(.12, .015, 2.4, 0xf4f1ea, a, .06, 6.2, g, { liso: true, crudo: true });
    const t = grupo(-2, 0, -5, 0, g); cuerpo(12, 4.2, 10, 'local', 0xeadfcf, 0xd9cdb8, 0, 0, 0, t); pretil(12, 10, 4.2, 0xd9cfc0, t); tinaco(3.5, 4.2, -2.5, t);
    caja(12.2, .9, .3, 0x2f6db0, 0, 3.4, 5.05, t, LS); T.letrero('Electrónica y Cómputo', 7, .7, 0, 3.85, 5.21, 0, t, { fondo: null, color: '#ffffff' });
    const to = caja(12, .08, 1.3, 0xe3a13a, 0, 3.05, 5.6, t, LS); to.rotation.x = .2;
    caja(3, 2.7, .06, 0x3b5b7b, -1.5, .14, 5.02, t, LS); caja(3.1, .08, .1, 0xd9cfc0, -1.5, 2.84, 5.03, t, LS);
    exhibidorActeck({ x: 1.4, z: 5.9, ry: 0, p: t });
    const mo = grupo(-4, 0, 5.9, 0, t); caja(1.8, 1, .6, 0xf4f1ea, 0, .14, 0, mo, LS); caja(1.85, .05, .65, 0x6e4529, 0, 1.14, 0, mo, LS); caja(.36, .25, .3, 0x2b2b2e, -.4, 1.19, 0, mo, LS); caja(.3, .2, .02, 0x7fa8c4, -.4, 1.22, -.16, mo, LS);
    personaMW({ x: 2.6, z: 6.6, ry: -Math.PI * .6, i: 2, atuendo: 1, peinado: 5, pose: 'parado', p: t });
    vendedor({ x: 1.7, z: 7.4, ry: Math.PI * .85, i: 1, objeto: 'portafolio', pose: 'senala', p: t });
    personaMW({ x: -4, z: 5.2, ry: 0, i: 4, atuendo: 8, peinado: 1, pose: 'telefono', p: t });
    camionetaActeck({ x: 4, z: 6.6, ry: Math.PI / 2, abierta: false, p: g });
    vendedor({ x: 6.6, z: 4.6, ry: Math.PI * .1, i: 3, objeto: 'muestrario', pose: 'camina', p: g });
    planta(-7.2, 1.2, g, semilla(3), .9); planta(4.2, 1.2, g, semilla(4), .9);
    return g;
  }

  // ── Tienda de cliente genérica (mayorista de electrónica / papelería / cómputo), con exhibidor Acteck ────────────
  const GIROS = {
    electronica: { nom: 'Electrónica del Centro', fach: 0x2f6db0, toldo: 0xe3a13a, muro: 0xeadfcf },
    papeleria: { nom: 'Papelería y Regalos', fach: 0x3f8a33, toldo: 0xe9a0b4, muro: 0xf3e6cc },
    computo: { nom: 'Cómputo y Accesorios', fach: 0x2b2d33, toldo: 0x1f9e9a, muro: 0xe9e3d6 },
  };
  function cuaderno(x, y, z, c, p) { const g = grupo(x, y, z, 0, p); for (let i = 0; i < 4; i++) caja(.2, .025, .27, i % 2 ? 0xf4f1ea : c, 0, i * .026, 0, g, LS); return g; }
  function monitor(x, y, z, c, p) { const g = grupo(x, y, z, 0, p); caja(.16, .015, .1, GRAF, 0, 0, 0, g, LS); caja(.03, .15, .03, GRAF, 0, 0, -.02, g, LS); caja(.42, .27, .03, 0x1e1f24, 0, .13, 0, g, LS); caja(.38, .23, .005, c, 0, .15, .016, g, { liso: true, crudo: true }); return g; }
  function plumas(x, y, z, c, p) { const g = grupo(x, y, z, 0, p); cil(.06, .06, .14, c, 0, 0, 0, g); for (let i = 0; i < 5; i++) cil(.008, .008, .16, [ROJO, 0x2f6db0, 0x2b2b2e, 0x3f8a33, 0xe3a13a][i], (i - 2) * .02, .04, (i % 2) * .02, g); return g; }
  const PROD = {
    electronica: [bocina, audifonos, teclado, bocina], papeleria: [cuaderno, mochila, plumas, cuaderno], computo: [monitor, teclado, monitor, audifonos],
  };
  function tiendaCliente({ x = 0, z = 0, ry = 0, giro = 'electronica', interior = false, w = 12, d = 11, p = raiz, r = semilla(21), gente = true } = {}) {
    const G = GIROS[giro] ?? GIROS.electronica, P = PROD[giro] ?? PROD.electronica, g = grupo(x, 0, z, ry, p), COL = [ROJO, 0x2b2b2e, 0x2f6db0, 0xe3a13a, 0x3f8a33, 0x7a4fa0];
    const llenar = (k) => (i, y, q, aw) => { const n = 4; for (let j = 0; j < n; j++) P[(i + j + k) % P.length](-aw / 2 + aw / n * (j + .5), y, 0, COL[(i * 2 + j + k) % COL.length], q); };
    if (!interior) {
      cuerpo(w, 4.4, d, 'local', G.muro, 0xd9cdb8, 0, 0, 0, g); pretil(w, d, 4.4, 0xd9cfc0, g); tinaco(w / 2 - 1.5, 4.4, -d / 2 + 1.5, g);
      [[-2, -1], [1, 0]].forEach(([a, b]) => { caja(1, .7, .7, 0xd6d1c6, a, 4.4, b, g, LS); caja(.6, .02, .5, 0x9a9690, a, 5.1, b, g, LS); });
      const fz = d / 2 + .02;
      caja(w + .2, 1, .3, G.fach, 0, 3.4, fz + .1, g, LS); T.letrero(G.nom, w * .62, .72, 0, 3.9, fz + .27, 0, g, { fondo: null, color: '#ffffff' });
      const to = caja(w - .4, .06, 1.2, G.toldo, 0, 3.05, fz + .55, g, LS); to.rotation.x = .22; for (let i = 0; i < 8; i++) caja(.06, .3, .02, 0xf4f1ea, -w / 2 + .9 + i * (w - 1.8) / 7, 2.75, fz + 1.12, g, LS);
      caja(w - 1.6, 2.55, .05, 0x3b5b7b, 0, .2, fz, g, LS); for (let a = -w / 2 + .8; a <= w / 2 - .8; a += (w - 1.6) / 4) caja(.08, 2.6, .07, GRAF, a, .2, fz + .01, g, LS);
      caja(3, 1, .06, 0x9a9690, 3.2, 1.75, fz + .03, g, LS); for (let i = 0; i < 6; i++) caja(3, .02, .07, 0x7e7b75, 3.2, 1.8 + i * .16, fz + .04, g, LS);
      caja(w - 1.6, .2, .3, 0xb9b4aa, 0, 0, fz + .15, g, LS);
      [-3.4, -1.6].forEach((a, k) => { const q = grupo(a, .2, fz - .25, 0, g); caja(1.6, .03, .4, 0xf4f1ea, 0, .4, 0, q, LS); caja(1.6, .03, .4, 0xf4f1ea, 0, .95, 0, q, LS); [.43, .98].forEach((y, i) => llenar(k)(i, y, q, 1.5)); });
      T.letrero('ABIERTO', .8, .25, 1.2, 1.6, fz + .04, 0, g, { fondo: '#f4f1ea', color: '#3f8a33' });
      const ban = grupo(-w / 2 + .3, 2.6, fz + .3, 0, g); caja(.06, .06, .6, GRAF, 0, .6, -.3, ban, LS); caja(.05, .9, .6, G.toldo, 0, -.3, .25, ban, LS);
      exhibidorActeck({ x: -.2, z: fz + 1.2, ry: 0, p: g });
      caja(w + 2, .16, 3.2, BANQ, 0, 0, fz + 1.6, g, LS); caja(w + 2, .18, .2, 0xb9b4aa, 0, 0, fz + 3.2, g, LS);
      planta(w / 2 - .5, fz + .6, g, r, .9); planta(-w / 2 + .5, fz + .6, g, r, .9);
      personaMW({ x: 1.4, z: fz + 1.8, ry: Math.PI * .8, i: 5, atuendo: 5, peinado: 2, pose: 'camina', p: g });
      personaMW({ x: -1.4, z: fz + 1.5, ry: -Math.PI * .2, i: 3, atuendo: 8, peinado: 4, pose: 'telefono', p: g });
    } else {
      piso(g, w, d, 0xe6e1d6); muros(g, w, d, { c: G.muro, vidrio: ['S'], puerta: 'S', ancho: 2 });
      caja(w - .3, .4, .1, G.fach, 0, 1.3, -d / 2 + .15, g, LS); T.letrero(G.nom, 4.5, .32, 0, 1.5, -d / 2 + .21, 0, g, { fondo: null, color: '#ffffff' });
      [-1, 1].forEach((s) => [-2, 0, 2].forEach((b, k) => anaquel(s * (w / 2 - .45), b - .5, s * -Math.PI / 2, g, { w: 1.9, prof: .5, llenar: llenar(k + (s > 0 ? 2 : 0)) })));
      [-1.5, 1.5].forEach((a, k) => { anaquel(a, -1.2, 0, g, { w: 2.4, prof: .45, niveles: [.1, .55, 1.0], llenar: llenar(k + 1) }); anaquel(a, -.72, Math.PI, g, { w: 2.4, prof: .45, niveles: [.1, .55, 1.0], llenar: llenar(k + 3) }); });
      const mo = grupo(w / 2 - 2.2, 0, d / 2 - 2.3, 0, g); caja(2.6, 1, .6, 0xf4f1ea, 0, 0, 0, mo, LS); caja(2.65, .05, .65, 0x6e4529, 0, 1, 0, mo, LS); caja(.36, .25, .3, 0x2b2b2e, -.6, 1.05, 0, mo, LS); caja(.3, .2, .02, 0x7fa8c4, -.6, 1.08, -.16, mo, LS); caja(.4, .3, .4, 0x9a9690, .5, 1.05, 0, mo, LS);
      if (gente) personaMW({ x: w / 2 - 2.2, z: d / 2 - 3, ry: 0, i: 2, atuendo: 1, peinado: 5, pose: 'parado', p: g });
      exhibidorActeck({ x: -2.6, z: d / 2 - 1.6, ry: Math.PI * .1, p: g });
      cajaCarton(-w / 2 + 1.2, 0, -d / 2 + .8, .5, g); cajaCarton(-w / 2 + 1.25, .4, -d / 2 + .8, .45, g, .3); cajaCarton(-w / 2 + 1.8, 0, -d / 2 + .85, .5, g, .2);
      if (gente) personaMW({ x: 0, z: .8, ry: Math.PI * .5, i: 6, atuendo: 6, peinado: 1, pose: 'senala', p: g });
      if (gente) vendedor({ x: -1.8, z: d / 2 - 2.3, ry: Math.PI * .9, i: 0, objeto: 'laptop', pose: 'parado', p: g });
    }
    return g;
  }

  // Tienda de un cliente por dentro para la vista pintada (Etapa 11 · paso 8): la tienda sin gente (la pone la app
  // como sprites en sus puestos) y sus zonas tocables, cada una una sección del dashboard vista desde ese cliente.
  // Exhibidor Acteck → Sell In · góndolas → Sell Out · caja → cobranza · bodega del fondo → propuestas de compra.
  function tiendaDashboard({ giro = 'electronica', w = 12, d = 11, p = raiz } = {}) {
    const g = tiendaCliente({ giro, interior: true, w, d, gente: false, p });
    const areas = [
      { id: 'exhibidor', grupo: 'direccionComercial', titulo: 'Exhibidor Acteck', paginas: ['sellIn'], rect: [-4, d / 2 - 2.6, -1.2, d / 2 - .4] },
      { id: 'gondolas', grupo: 'direccionComercial', titulo: 'Góndolas · Sell Out', paginas: ['sellOut'], rect: [-3.4, -2.3, 3.4, .4] },
      { id: 'anaqueles', grupo: 'direccionComercial', titulo: 'Anaqueles · Precios', paginas: ['estrategiaPrecios'], rect: [-w / 2, -3.6, -w / 2 + 1.4, 2.6] },
      { id: 'caja', grupo: 'clientesPropios', titulo: 'Caja · Cobranza', paginas: ['cobranzaGlobal'], rect: [w / 2 - 3.8, d / 2 - 3.2, w / 2 - .6, d / 2 - 1.6] },
      { id: 'bodega', grupo: 'clientesPropios', titulo: 'Bodega · Resurtido', paginas: ['propuestas'], rect: [-w / 2, -d / 2, -w / 2 + 3, -d / 2 + 2] },
    ];
    const puestos = [
      { area: 'caja', x: w / 2 - 2.2, z: d / 2 - 3, ry: 0, rol: 'encargado' },
      { area: 'exhibidor', x: -1.8, z: d / 2 - 2.3, ry: Math.PI * .9, rol: 'vendedor' },
      { area: 'gondolas', x: 0, z: .9, ry: Math.PI * .5, rol: 'cliente' },
      { area: 'anaqueles', x: -w / 2 + 2, z: -1, ry: -Math.PI / 2, rol: 'cliente' },
      { area: 'gondolas', x: 3.4, z: -2.6, ry: Math.PI, rol: 'cliente' },
    ];
    return { g, areas, puestos, rutas: [] };
  }

  // ── Vivienda ─────────────────────────────────────────────────────────────────────────────────────────────
  const PASTEL = [0xf0a98f, 0x9fcf8a, 0xf5c46a, 0x8fbfe0, 0xd9a3d6, 0xf28c7a, 0xa8dcc8];
  function casaFracc({ x = 0, z = 0, ry = 0, w = 6, d = 9, frente = 3.5, muro, espejo = false, num = 1, carro = false, r = Math.random, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), s = espejo ? -1 : 1; muro = muro ?? elegir(r, PASTEL); const techo = r() < .5 ? 0xc9553b : 0xbab2a6, zf = d / 2;
    cuerpo(w, 2.6, d, 'pb', muro, techo, 0, 0, 0, g); cuerpo(w, 2.5, d, 'casa', muro, techo, 0, 2.6, 0, g); pretil(w, d, 5.1, 0xe9e2d4, g, .45);
    caja(w + .04, .18, d + .04, 0xf4f1ea, 0, 2.55, 0, g, LS);
    tinaco(s * (w / 2 - 1), 5.1, -d / 2 + 1.2, g); caja(.9, .12, .9, 0xb9b4aa, s * (w / 2 - 1), 5.1, -d / 2 + 1.2, g, LS);
    cil(.22, .22, .9, 0xe9e5dc, -s * (w / 2 - .6), 5.1, -d / 2 + .7, g);
    // planta baja: puerta con tejadillo y ventana; arriba ventana con repisa
    const xp = -s * (w / 2 - 1.1); caja(.95, 2.05, .05, 0x8a5a3a, xp, 0, zf + .01, g, LS); caja(.06, .06, .03, 0xd8c070, xp + s * .3, 1, zf + .05, g, { liso: true, crudo: true });
    const tj = caja(1.5, .07, .7, 0xc9553b, xp, 2.25, zf + .3, g, LS); tj.rotation.x = .25;
    const xv = s * .9; caja(2, 1.2, .05, 0x3b5b7b, xv, 1, zf + .01, g, LS); caja(2.1, .08, .12, 0xf4f1ea, xv, .96, zf + .05, g, LS);
    for (let i = 0; i < 7; i++) caja(.03, 1.25, .03, 0x2b2b2e, xv - .9 + i * .3, .95, zf + .12, g, LS);
    caja(1.6, 1.1, .05, 0x3b5b7b, 0, 3.4, zf + .01, g, LS); caja(1.7, .08, .2, 0xf4f1ea, 0, 3.35, zf + .08, g, LS); planta(-.5, zf + .12, g, r, .35, 3.43);
    T.letrero(String(num), .3, .3, xp - s * .7, 1.9, zf + .02, 0, g, { fondo: '#f4f1ea', color: '#3a3330' });
    // frente: cochera, barda divisoria, reja y jardincito
    caja(w, .08, frente, 0xbdb7ac, 0, 0, zf + frente / 2, g, LS); caja(1.4, .1, frente - .4, PASTO, xp, 0, zf + frente / 2, g, LS);
    caja(.15, 1.1, frente, muro, s * (w / 2 - .075), 0, zf + frente / 2, g, LS); caja(.16, .06, frente + .01, 0xf4f1ea, s * (w / 2 - .075), 1.1, zf + frente / 2, g, LS);
    const zr = zf + frente - .05; caja(w, .35, .15, muro, 0, 0, zr, g, LS); for (let a = -w / 2 + .15; a < w / 2; a += .18) caja(.03, 1.25, .03, 0x2b2b2e, a, .35, zr, g, LS); caja(w, .05, .06, 0x2b2b2e, 0, 1.6, zr, g, LS);
    if (carro) T.carro(s * .9, zf + frente / 2 + .1, 0, elegir(r, AUTOS), r() < .3 ? 'pickup' : 'sedan', g);
    if (r() < .5) { cil(.25, .25, 1.1, 0xc9c6bf, xp + s * .4, 0, zf + .4, g); }
    return g;
  }
  function fraccionamiento({ x = 0, z = 0, ry = 0, n = 6, w = 6, d = 9, r = semilla(40), p = raiz, calle = true } = {}) {
    const g = grupo(x, 0, z, ry, p), frente = 3.5;
    for (let i = 0; i < n; i++) casaFracc({ x: -n * w / 2 + w / 2 + i * w, z: 0, w, d, frente, espejo: i % 2 === 1, num: 101 + i * 2, muro: PASTEL[(i * 3 + 1) % PASTEL.length], carro: r() < .55, r, p: g });
    if (calle) { const zb = d / 2 + frente; caja(n * w, .16, 1.6, BANQ, 0, 0, zb + .8, g, LS); caja(n * w, .06, 7, ASF, 0, 0, zb + 5.1, g, LS); for (let a = -n * w / 2 + 1.5; a < n * w / 2; a += 4) caja(2, .015, .14, 0xf4f1ea, a, .07, zb + 5.1, g, { liso: true, crudo: true });
      for (let i = 0; i < n; i += 2) frondoso(-n * w / 2 + w + i * w, zb + .9, { s: .7, r, p: g }); }
    return g;
  }

  function montonArena(x, z, c, s, p) { const m = cil(.05, 1, .7, c, x, 0, z, p); m.scale.set(s, s * .9, s * 1.15); return m; }
  function obraNegra({ x = 0, z = 0, ry = 0, w = 7, d = 10, r = semilla(51), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), GRIS = 0xa9a8a3, CONC = 0xc9c6bf, OX = 0x8a4a2e, zf = d / 2;
    caja(w + .2, .12, d + .2, CONC, 0, 0, 0, g, LS);
    cuerpo(w, 2.7, d, 'block', GRIS, CONC, 0, .12, 0, g); caja(w + .1, .2, d + .1, CONC, 0, 2.82, 0, g, LS);
    // huecos sin ventana ni puerta, con cerramiento de concreto
    [[-w / 2 + 1.3, 0, 1, 2.1], [1, .9, 2, 1.2]].forEach(([a, y, ww, hh]) => { caja(ww, hh, .04, 0x2a2a2c, a, .12 + y, zf + .01, g, LS); caja(ww + .3, .15, .06, CONC, a, .12 + y + hh, zf + .02, g, LS); });
    [-2, 2].forEach((b) => caja(.04, 1.1, 1.4, 0x2a2a2c, w / 2 + .01, 1.1, b, g, LS));
    // castillos y varillas que salen del techo
    const cast = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [-1, 0], [1, 0]];
    cast.forEach(([a, b]) => { const cx = a * (w / 2 - .1), cz = b * (d / 2 - .1); caja(.22, 2.7, .22, CONC, cx, .12, cz, g, LS); [-1, 1].forEach((u) => [-1, 1].forEach((v) => cil(.012, .012, .9 + r() * .4, OX, cx + u * .06, 3.02, cz + v * .06, g))); });
    // segundo piso a medias: unas hiladas de block
    caja(w, .8, .2, GRIS, 0, 3.02, -d / 2 + .1, g, LS); caja(.2, 1.2, d * .6, GRIS, -w / 2 + .1, 3.02, -d * .2, g, LS); caja(2.4, .4, .2, GRIS, -w / 2 + 1.3, 3.02, d / 2 - .1, g, LS);
    tinaco(w / 2 - 1.2, 3.02, -d / 2 + 1.5, g); caja(1.2, .3, 1.2, CONC, w / 2 - 1.2, 2.72, -d / 2 + 1.5, g, LS);
    const esc = grupo(w / 2 + .4, 0, 1, 0, g); [-.25, .25].forEach((a) => { const l = caja(.06, 3.4, .06, 0x9a7a4a, a, 0, 0, esc, LS); l.rotation.x = -.2; }); for (let i = 0; i < 8; i++) caja(.5, .04, .04, 0x9a7a4a, 0, .3 + i * .4, -.08 * i * .5, esc, LS);
    // material al frente
    const zo = zf + 2.2; caja(w + 2, .06, 4.2, TIERRA, 0, 0, zf + 2.1, g, LS);
    montonArena(-2.2, zo, 0xd8b878, 1.3, g); montonArena(-.3, zo + .6, 0x9a9690, .9, g);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) caja(.4, .2, .2, GRIS, 1.6 + (j - 1.5) * .42, .06 + i * .2, zo - .3 + (i % 2) * .05, g, LS);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) caja(.4, .2, .2, GRIS, 1.6 + (j - 1.5) * .42, .06 + i * .2, zo + .1, g, LS);
    [[.6, zo + 1.3, 0xe8701a], [.95, zo + 1.1, 0x2b2b2e], [-3.3, zo + .9, 0xe8701a]].forEach(([a, b, c]) => { cil(.15, .13, .32, c, a, .06, b, g); });
    for (let i = 0; i < 6; i++) { const v = cil(.012, .012, 4, OX, 3, .1 + (i % 2) * .03, zo + .9 + i * .05, g); v.rotation.z = Math.PI / 2; }
    const ca = grupo(-1.3, 0, zo + 1.4, .6, g); const tb = caja(.6, .35, .9, 0x3f8a33, 0, .35, 0, ca, LS); tb.rotation.x = .1; T.malla(E.cil(.18, .18, .08), 0x232326, 0, .18, .55, ca, { rz: Math.PI / 2 }); [-1, 1].forEach((s) => caja(.04, .04, .7, 0x5a3e2a, s * .22, .45, -.6, ca, LS));
    personaMW({ x: .4, z: zo + .4, ry: Math.PI * .2, i: 7, atuendo: 5, peinado: 4, pose: 'caja', gorra: false, p: g });
    personaMW({ x: -2.6, z: zo + 1.4, ry: -Math.PI * .7, i: 1, atuendo: 8, peinado: 7, pose: 'senala', p: g });
    const lam = caja(1.8, .04, 1, 0x9aa0a6, -w / 2 + .8, .3, zf + .7, g, LS); lam.rotation.z = .2;
    return g;
  }

  function herreria(w, h, x, y, z, p, { paso = .13, curvas = true, c = 0x232326 } = {}) {
    const g = grupo(x, y, z, 0, p); caja(w, .04, .04, c, 0, 0, 0, g, LS); caja(w, .04, .04, c, 0, h - .04, 0, g, LS); caja(.04, h, .04, c, -w / 2 + .02, 0, 0, g, LS); caja(.04, h, .04, c, w / 2 - .02, 0, 0, g, LS);
    for (let a = -w / 2 + paso; a < w / 2 - .05; a += paso) caja(.022, h, .022, c, a, 0, 0, g, LS);
    if (curvas) for (let a = -w / 2 + paso; a < w / 2 - paso / 2; a += paso * 2) { T.malla(new THREE.TorusGeometry(paso / 2, .012, 4, 10, Math.PI), c, a + paso / 2, h - .06, 0, g, { crudo: true, rx: Math.PI }); T.malla(new THREE.TorusGeometry(paso / 2, .012, 4, 10, Math.PI), c, a + paso / 2, .04, 0, g, { crudo: true }); }
    return g;
  }
  function bugambilia(x, z, p, h = 2.6, r = Math.random) { const g = grupo(x, 0, z, 0, p); cil(.05, .07, h * .6, 0x5a3e2a, 0, 0, 0, g); for (let i = 0; i < 9; i++) esf(.25 + r() * .2, i % 3 ? 0xd93a8a : 0x3c6c29, (r() - .5) * .9, h * .45 + r() * h * .55, (r() - .5) * .4, g); return g; }
  function casaLadrillo({ x = 0, z = 0, ry = 0, w = 8, d = 10, r = semilla(61), p = raiz, ladrillo = 0xc0643a } = {}) {
    const g = grupo(x, 0, z, ry, p), zf = d / 2, BL = 0xf4f1ea, H1 = 2.8;
    cuerpo(w, H1, d, 'ladrillo', ladrillo, 0xd9cfc0, 0, 0, 0, g); cuerpo(w - 2.6, 2.7, d, 'ladrillo', ladrillo, 0xc9553b, -1.3, H1 + .2, 0, g);
    caja(w + .3, .22, d + .3, BL, 0, H1, 0, g, LS); pretil(w - 2.6, d, H1 + 2.9, BL, grupo(-1.3, 0, 0, 0, g), .5); caja(w - 2.6 + .2, .15, d + .2, BL, -1.3, H1 + 2.9, 0, g, LS);
    tinaco(-w / 2 + 1.2, H1 + 2.9, -d / 2 + 1.4, g);
    // planta baja: cochera con portón de herrería, puerta y ventana con protección
    caja(3.1, 2.3, .05, 0x2a2a2c, w / 2 - 1.8, 0, zf + .01, g, LS); const por = herreria(3, 2.2, w / 2 - 1.8, .05, zf + .06, g, { paso: .15 }); caja(3, .9, .02, 0x232326, 0, .05, 0, por, LS);
    caja(.95, 2.1, .05, 0x6e4529, -w / 2 + 1.4, 0, zf + .01, g, LS); herreria(1, 2.1, -w / 2 + 1.4, 0, zf + .07, g, { paso: .12 });
    caja(1.7, 1.2, .05, 0x3b5b7b, -.6, .9, zf + .01, g, LS); caja(1.9, .1, .14, BL, -.6, .85, zf + .07, g, LS); caja(1.9, .1, .1, BL, -.6, 2.1, zf + .05, g, LS); herreria(1.7, 1.2, -.6, .95, zf + .14, g);
    // marquesina y balcón con barandal
    caja(w + .3, .12, 1.2, BL, 0, H1 - .05, zf + .6, g, LS); [-w / 2 + .2, w / 2 - .2].forEach((a) => caja(.25, H1 - .05, .25, ladrillo, a, 0, zf + 1.05, g, LS));
    herreria(w - 2.6, .95, -1.3, H1 + .2, zf + 1.15, g, { paso: .14 }); caja(w - 2.6, .05, .1, 0x232326, -1.3, H1 + 1.15, zf + 1.15, g, LS);
    caja(2.2, 2.1, .05, 0x3b5b7b, -1.3, H1 + .25, zf + .01, g, LS); caja(2.3, .1, .1, BL, -1.3, H1 + 2.35, zf + .05, g, LS);
    planta(-3, zf + .9, g, r, .45, H1 + .2); planta(.2, zf + .9, g, r, .45, H1 + .2);
    // terraza en la azotea baja
    const xt = w / 2 - 1.3; herreria(2.6, .9, xt, H1 + .2, zf + .1, g, { curvas: false }); mesaRedonda(xt, 0, grupo(0, H1 + .2, 0, 0, g), .4, .7, 0xf4f1ea); caja(2, .02, 2.2, 0x7fae6a, xt, H1 + .2, -2, g, LS);
    for (let i = 0; i < 3; i++) caja(2.2, .02, .02, 0xeeeeee, xt, H1 + 1.7, -3 + i * .35, g, { liso: true, crudo: true }); [-1, 1].forEach((s) => cil(.025, .025, 1.5, 0x77797f, xt + s * 1.1, H1 + .2, -2.65, g));
    caja(.7, .5, .02, 0xe8513a, xt - .4, H1 + 1.15, -2.65, g, LS); caja(.5, .6, .02, 0x2f6db0, xt + .4, H1 + 1.05, -2.3, g, LS);
    // banqueta, jardinera y bugambilia
    caja(w + 1, .16, 2, BANQ, 0, 0, zf + 2.2, g, LS); caja(1.6, .4, .6, ladrillo, -w / 2 + 2.6, 0, zf + .6, g, LS); caja(1.5, .05, .5, 0x5a3e2a, -w / 2 + 2.6, .4, zf + .6, g, LS); planta(-w / 2 + 2.3, zf + .6, g, r, .5, .45); planta(-w / 2 + 2.9, zf + .6, g, r, .45, .45);
    bugambilia(-w / 2 - .3, zf + .4, g, 3.4, r);
    T.letrero('214', .45, .22, -w / 2 + 2.2, 2.3, zf + .03, 0, g, { fondo: '#f4f1ea', color: '#3a3330' });
    return g;
  }

  function arcada(L, x, z, ry, p, { h = 2.5, n = 3, c = 0xf3e6cc, cantera = 0xd8c79a } = {}) {
    const g = grupo(x, 0, z, ry, p), paso = L / n, rr = paso / 2 - .12;
    for (let i = 0; i <= n; i++) { const a = -L / 2 + i * paso; caja(.32, .18, .32, cantera, a, 0, 0, g, LS); cil(.13, .15, h, cantera, a, .18, 0, g); caja(.32, .12, .32, cantera, a, h + .1, 0, g, LS); }
    for (let i = 0; i < n; i++) { const a = -L / 2 + paso * (i + .5); const ar = T.malla(new THREE.TorusGeometry(rr, .13, 6, 14, Math.PI), cantera, a, h + .22, 0, g, { crudo: false }); ar.scale.z = 1.6; }
    caja(L + .32, .5, .3, c, 0, h + .22 + rr - .05, 0, g, LS); caja(L + .4, .08, .36, cantera, 0, h + .22 + rr + .45, 0, g, LS);
    return g;
  }
  function casaColonial({ x = 0, z = 0, ry = 0, W = 17, muro = 0xe3a35f, r = semilla(71), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), D = W, h = 4, ala = 3.4, pas = 1.6, pat = W - 2 * (ala + pas), BAR = 0xc77b52, CANT = 0xd8c79a, IN = 0xf3e6cc;
    cuerpo(W, h, ala, 'casa', muro, 0xc9553b, 0, 0, -D / 2 + ala / 2, g); cuerpo(W, h, ala, 'casa', muro, 0xc9553b, 0, 0, D / 2 - ala / 2, g);
    [-1, 1].forEach((s) => cuerpo(ala, h, D - 2 * ala, 'casa', muro, 0xc9553b, s * (W / 2 - ala / 2), 0, 0, g));
    pretil(W, D, h, CANT, g, .4); [-1, 1].forEach((s) => { caja(W + .3, .14, .3, CANT, 0, h - .3, s * D / 2, g, LS); caja(.3, .14, D + .3, CANT, s * W / 2, h - .3, 0, g, LS); });
    // pasillo techado alrededor del patio, con arcos
    const yi = W / 2 - ala - pas / 2, Li = W - 2 * ala;
    caja(Li, .05, Li, 0xb7a58c, 0, 0, 0, g, LS);
    [-1, 1].forEach((s) => { caja(Li, .2, pas, 0xc9553b, 0, h - .2, s * yi, g, LS); caja(pas, .2, Li - 2 * pas, 0xc9553b, s * yi, h - .2, 0, g, LS); });
    [-1, 1].forEach((s) => { arcada(pat, 0, s * pat / 2, 0, g, { c: IN, cantera: CANT }); arcada(pat, s * pat / 2, 0, Math.PI / 2, g, { c: IN, cantera: CANT }); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caja(.4, h - .2, .4, CANT, a * pat / 2, 0, b * pat / 2, g, LS));
    // patio de barro con fuente, macetas y árbol
    caja(pat - .3, .07, pat - .3, BAR, 0, 0, 0, g, LS); for (let i = 1; i < 6; i++) { const a = -pat / 2 + .15 + i * (pat - .3) / 6; caja(.03, .075, pat - .3, 0xa8603c, a, 0, 0, g, { liso: true, crudo: true }); caja(pat - .3, .075, .03, 0xa8603c, 0, 0, a, g, { liso: true, crudo: true }); }
    cil(1.2, 1.25, .5, CANT, 0, .05, 0, g); cil(1.05, 1.05, .52, AGUA, 0, .05, 0, g); cil(.18, .22, .9, CANT, 0, .05, 0, g); cil(.5, .3, .15, CANT, 0, .95, 0, g); cil(.42, .42, .16, AGUA, 0, .97, 0, g); cil(.06, .06, .3, CANT, 0, 1.1, 0, g);
    for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + Math.PI / 4; const q = grupo(Math.cos(t) * (pat / 2 - .6), 0, Math.sin(t) * (pat / 2 - .6), 0, g); cil(.32, .24, .5, BAR, 0, 0, 0, q); esf(.42, i % 2 ? 0x55902f : 0x3c6c29, 0, .75, 0, q); if (i % 2) esf(.12, 0xe8513a, .2, 1, .15, q, { crudo: true }); }
    [-1, 1].forEach((s) => [-1.6, 0, 1.6].forEach((a) => { planta(a, s * (yi + .5), g, r, .55); planta(s * (yi + .5), a, g, r, .55); }));
    bugambilia(pat / 2 - .5, -pat / 2 + .5, g, 3.3, r);
    [[-1.2, 1.4], [1.3, -1.6]].forEach(([a, b], k) => { const bc = grupo(a, 0, b, k * Math.PI / 2, g); caja(1.3, .08, .4, 0x8a5a3a, 0, .42, 0, bc, LS); [-.5, .5].forEach((u) => caja(.08, .42, .35, 0x3a3330, u, 0, 0, bc, LS)); });
    // fachada: portón de madera con marco de cantera, balcones de herrería, faroles
    const zf = D / 2; caja(2.8, 3.4, .2, CANT, 0, 0, zf + .05, g, LS); caja(2, 2.9, .06, 0x6e4529, 0, 0, zf + .16, g, LS); caja(.04, 2.9, .07, 0x4a2e1a, 0, 0, zf + .17, g, LS);
    for (let i = 0; i < 4; i++) [-1, 1].forEach((s) => esf(.04, 0x2b2b2e, s * .5, .6 + i * .6, zf + .2, g, { crudo: true }));
    [-5.5, -3, 3, 5.5].forEach((a) => { caja(1.3, .1, .55, CANT, a, 1.1, zf + .27, g, LS); herreria(1.3, .8, a, 1.2, zf + .52, g, { paso: .12 }); caja(1, 1.9, .04, 0x3b5b7b, a, 1.2, zf + .01, g, LS); caja(1.25, .2, .08, CANT, a, 3.1, zf + .04, g, LS); });
    [-1.8, 1.8].forEach((a) => { caja(.05, .5, .3, 0x2b2b2e, a, 2.7, zf + .2, g, LS); caja(.22, .32, .22, 0xffe39a, a, 2.45, zf + .4, g, { liso: true, crudo: true }); caja(.28, .06, .28, 0x2b2b2e, a, 2.77, zf + .4, g, LS); });
    caja(W + 1, .16, 2.2, BANQ, 0, 0, zf + 1.1, g, LS); [-7.4, 7.4].forEach((a) => frondoso(a, zf + 1.2, { s: .7, r, p: g }));
    personaMW({ x: -1.6, z: -.2, ry: Math.PI / 2, i: 4, atuendo: 6, peinado: 2, pose: 'parado', p: g }); personaMW({ x: 1.8, z: 1.9, ry: -Math.PI * .7, i: 9, atuendo: 3, peinado: 7, pose: 'camina', p: g });
    return g;
  }

  // techo a dos aguas: cumbrera a lo largo de x; uv en metros como geoTecho
  function geoDosAguas(W, D, h) {
    const A = [-W / 2, 0, -D / 2], B = [W / 2, 0, -D / 2], Cc = [W / 2, 0, D / 2], Dd = [-W / 2, 0, D / 2], R1 = [-W / 2, h, 0], R2 = [W / 2, h, 0];
    const pos = [], uv = []; [[Dd, Cc, R2], [Dd, R2, R1], [B, A, R1], [B, R1, R2]].forEach((t) => t.forEach((q) => { pos.push(...q); uv.push(q[0] / 6, (D / 2 - Math.abs(q[2])) / 3); }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  }
  function geoHastial(D, h) { const s = new THREE.Shape(); s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ShapeGeometry(s); }
  function casaDosAguas({ x = 0, z = 0, ry = 0, w = 9, d = 7, muro, teja = 0xb8502f, r = semilla(81), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 3, ht = 2.3, MAD = 0x7a4a2e, zf = d / 2; muro = muro ?? elegir(r, [0xf3e6cc, 0xf7f1e4, 0xeccf8a, 0xd3e2c6]);
    cuerpo(w, H, d, 'barda', muro, 0xd9cfc0, 0, 0, 0, g);
    const tm = conMapa(E, textura('teja', C(teja), 1, 1, pixel)), t = sombra(new THREE.Mesh(geoDosAguas(w + 1, d + 1.2, ht + .3), tm)); t.position.y = H - .15; g.add(t);
    caja(w + 1.1, .14, .2, tonoN(teja, .7), 0, H + ht + .1, 0, g, LS);
    [-1, 1].forEach((s) => { const m = sombra(new THREE.Mesh(geoHastial(d, ht), E.mat(C(muro)))); m.position.set(s * (w / 2 + .001), H, 0); m.rotation.y = s * Math.PI / 2; g.add(m);
      const vg = grupo(s * (w / 2 + .02), H + .5, 0, s * Math.PI / 2, g); T.malla(new THREE.CircleGeometry(.4, 16), 0x3b5b7b, 0, .3, 0, vg, {}); T.malla(new THREE.RingGeometry(.4, .5, 16), 0xf4f1ea, 0, .3, .005, vg, {}); });
    // chimenea de ladrillo
    const xc = w / 2 - 1.6; caja(.7, 2.4, .7, 0xa8553a, xc, H + .8, -d / 4 + .3, g, LS); caja(.85, .15, .85, 0x8f8a82, xc, H + 3.2, -d / 4 + .3, g, LS);
    // fachada: puerta, ventanas con contraventanas y jardineras
    caja(1, 2.15, .06, MAD, 0, 0, zf + .01, g, LS); caja(1.2, .12, .1, 0xf4f1ea, 0, 2.15, zf + .03, g, LS); esf(.04, 0xd8c070, .35, 1.05, zf + .07, g, { crudo: true });
    [-1, 1].forEach((s) => { const xv = s * 2.6; caja(1.2, 1.2, .05, 0x3b5b7b, xv, 1, zf + .01, g, LS); caja(.05, 1.2, .06, 0xf4f1ea, xv, 1, zf + .03, g, LS); caja(1.2, .05, .06, 0xf4f1ea, xv, 1.6, zf + .03, g, LS);
      [-1, 1].forEach((u) => { const c = caja(.55, 1.25, .05, 0x3f7a5a, xv + u * .9, .98, zf + .04, g, LS); for (let i = 0; i < 6; i++) caja(.5, .02, .06, 0x2f5a42, xv + u * .9, 1.05 + i * .19, zf + .06, g, { liso: true, crudo: true }); });
      caja(1.3, .25, .3, MAD, xv, .72, zf + .18, g, LS); for (let i = 0; i < 4; i++) esf(.13, [0xe8513a, 0xf2c23a, 0xe25a8a, 0x55902f][(i + (s > 0 ? 1 : 0)) % 4], xv - .45 + i * .3, 1.02, zf + .2, g, { crudo: true }); });
    // porche con columnas de madera
    caja(3.2, .2, 1.8, 0xb9a48a, 0, 0, zf + .9, g, LS); [-1.4, 1.4].forEach((a) => caja(.16, 2.5, .16, MAD, a, .2, zf + 1.65, g, LS)); const pt = caja(3.6, .1, 2.1, teja, 0, 2.7, zf + .95, g, LS); pt.rotation.x = .18;
    caja(1, .1, .5, 0xb9a48a, 0, 0, zf + 2.05, g, LS); sillaSimple(1, zf + .9, Math.PI * .8, 0x8a5a3a, g);
    // barda de piedra y jardín
    const zb = zf + 3.6; caja(w + 2, .05, 3.4, PASTO, 0, 0, zf + 1.9, g, LS); [-1, 1].forEach((s) => { caja(w / 2 - .4, .7, .35, 0x9a948a, s * (w / 4 + .7), 0, zb, g, LS); for (let i = 0; i < 6; i++) esf(.16, 0x8a847a, s * (w / 4 + .7) - (w / 2 - .4) / 2 + .3 + i * (w / 2 - 1) / 5, .55, zb + .12, g, { crudo: true }); });
    caja(1.1, .04, 3.2, 0xc8bba6, 0, .02, zf + 2, g, LS); frondoso(-w / 2 - .3, zf + 2.2, { s: .8, r, p: g }); planta(w / 2, zf + 2.6, g, r, .7); planta(w / 2 - .9, zf + 2.8, g, r, .55);
    return g;
  }

  function lavadero(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); caja(.9, .85, .6, 0xb9b4aa, 0, 0, 0, g, LS); caja(.8, .06, .5, 0x9a9690, 0, .85, .02, g, LS); for (let i = 0; i < 6; i++) caja(.03, .02, .45, 0x8a867e, -.3 + i * .08, .91, .02, g, { liso: true, crudo: true }); cil(.04, .04, .25, 0xc9c6bf, .3, .85, -.25, g); cil(.2, .18, .4, 0x2f6db0, .7, 0, .1, g); return g; }
  function tendedero(x, z, L, ry, p, r = Math.random) {
    const g = grupo(x, 0, z, ry, p); [-1, 1].forEach((s) => cil(.03, .03, 2.1, 0x77797f, s * L / 2, 0, 0, g)); for (let k = 0; k < 2; k++) { caja(L, .015, .015, 0xeeeeee, 0, 2, -.15 + k * .3, g, { liso: true, crudo: true });
      for (let a = -L / 2 + .4; a < L / 2 - .3; a += .45 + r() * .3) { const c = elegir(r, [0xe8513a, 0x2f6db0, 0xf4f1ea, 0xf2c23a, 0xe9a0b4, 0x3f8a33, 0x7a4fa0]); r() < .5 ? caja(.4, .5, .02, c, a, 1.5, -.15 + k * .3, g, LS) : (caja(.18, .55, .02, c, a - .1, 1.45, -.15 + k * .3, g, LS), caja(.18, .55, .02, c, a + .1, 1.45, -.15 + k * .3, g, LS)); } }
    return g;
  }
  function vecindad({ x = 0, z = 0, ry = 0, n = 6, r = semilla(91), p = raiz, muro = 0xeccf8a } = {}) {
    const g = grupo(x, 0, z, ry, p), cw = 3, cd = 4, pat = 3.6, L = n * cw, W = 2 * cd + pat, H = 2.8;
    caja(W, .06, L, 0xb7ad9c, 0, 0, 0, g, LS); caja(pat - .2, .07, L - .2, 0xc8bba6, 0, 0, 0, g, LS); caja(.25, .075, L - .4, 0x8f8a82, 0, 0, 0, g, LS);
    const COL = [0xf0a98f, 0x8fbfe0, 0x9fcf8a, 0xf5c46a, 0xd9a3d6, 0xf28c7a, 0xa8dcc8];
    [-1, 1].forEach((s) => { const xc = s * (pat / 2 + cd / 2), pisos = s > 0 ? 2 : 1;
      cuerpo(cd, H * pisos, L, 'barda', muro, 0xc9553b, xc, 0, 0, g); pretil(cd, L, H * pisos, 0xd9cfc0, grupo(xc, 0, 0, 0, g), .45);
      for (let i = 0; i < n; i++) for (let f = 0; f < pisos; f++) { const zc = -L / 2 + cw * (i + .5), y = f * H, xd = s * (pat / 2 + .01), ry2 = s * -Math.PI / 2, q = grupo(xd, y, zc, ry2, g), c = COL[(i * 2 + f + (s > 0 ? 3 : 0)) % COL.length];
        caja(cw - .05, 2.6, .03, c, 0, .02, 0, q, LS); caja(.9, 2, .04, 0x6e4529 + (i % 3) * 0x080808, -.7, 0, .02, q, LS); caja(1, .8, .04, 0x3b5b7b, .55, 1, .02, q, LS); herreria(1, .8, .55, 1, .07, q, { curvas: false, paso: .16 });
        T.letrero(String((s > 0 ? 10 : 0) + f * 20 + i + 1), .25, .2, -.7, 2.2, .05, 0, q, { fondo: '#f4f1ea', color: '#3a3330' }); if (r() < .6) planta(.1, .35, q, r, .4); if (f === 0 && r() < .35) cil(.2, .18, .4, elegir(r, [0x2f6db0, 0xe8701a]), -.15, 0, .3, q); }
      for (let i = 0; i < n; i += 2) tinaco(xc + (r() - .5) * 1.4, H * pisos, -L / 2 + cw * (i + .5), g); });
    // pasillo volado con barandal y escalera al 2.º piso
    const xp = pat / 2 - .5; caja(1, .15, L, 0xc9c6bf, xp, H, 0, g, LS); herreria(L, .9, 0, 0, 0, grupo(xp - .48, H + .15, 0, Math.PI / 2, g), { curvas: false });
    for (let i = 0; i < 12; i++) caja(1, .2, .28, 0xc9c6bf, xp, i * .23, L / 2 - .4 - i * .28 - 3.4, g, LS);
    // lavaderos, tendederos y vida
    [-1.2, 0, 1.2].forEach((a, k) => lavadero(-pat / 2 + .45, -L / 2 + 1.2 + k * 1.1, Math.PI / 2, g)); caja(.08, 2.2, 3.6, 0xc9c6bf, -pat / 2 + .05, 0, -L / 2 + 2.3, g, LS);
    [-L / 4, L / 8].forEach((b) => tendedero(0, b, pat - .3, 0, g, r)); tendedero(.4, -L / 2 + 1.4, 2.2, Math.PI / 2, g, r);
    personaMW({ x: -.6, z: -L / 2 + 2.3, ry: -Math.PI / 2, i: 4, atuendo: 4, peinado: 2, pose: 'parado', p: g }); personaMW({ x: .6, z: L / 6, ry: Math.PI, i: 7, atuendo: 5, peinado: 5, pose: 'camina', p: g }); personaMW({ x: xp, z: -L / 4, ry: -Math.PI / 2, i: 2, atuendo: 8, peinado: 1, pose: 'telefono', p: grupo(0, H + .15, 0, 0, g) });
    const bici = grupo(-1.2, 0, L / 2 - 2, .3, g); [-.5, .5].forEach((b) => T.malla(new THREE.TorusGeometry(.3, .03, 6, 16), 0x2b2b2e, 0, .32, b, bici, { ry: Math.PI / 2 })); caja(.04, .04, 1, 0x2f6db0, 0, .55, 0, bici, LS);
    frondoso(.9, -L / 2 + 1, { s: .7, r, p: g }); [-1, 1].forEach((s) => planta(s * (pat / 2 - .4), L / 2 - .8, g, r, .6));
    // fachada a la calle con zaguán
    const zf = L / 2; caja(W, 3.2, .25, muro, 0, 0, zf + .12, g, LS); caja(2, 2.6, .06, 0x232326, 0, 0, zf + .26, g, LS); herreria(2, 2.6, 0, 0, zf + .3, g, { paso: .14 }); caja(2.4, .3, .3, 0xd9cfc0, 0, 2.6, zf + .15, g, LS);
    [-1, 1].forEach((s) => { caja(1.2, 1, .05, 0x3b5b7b, s * 3.6, 1.1, zf + .26, g, LS); herreria(1.2, 1, s * 3.6, 1.1, zf + .3, g, { paso: .15 }); });
    T.letrero('Privada Los Pinos', 2.6, .3, 0, 2.95, zf + .27, 0, g, { fondo: '#3a3330', color: '#f4f1ea' });
    caja(W + 1, .16, 2, BANQ, 0, 0, zf + 1.25, g, LS); frondoso(-W / 2 + .5, zf + 1.3, { s: .7, r, p: g });
    return g;
  }

  function condominio({ x = 0, z = 0, ry = 0, n = 4, r = semilla(101), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), cw = 7, d = 9, fr = 3, ci = 6, L = n * cw, W = 2 * (d + fr) + ci, BAR = 0xeadfcf;
    caja(W, .05, L + 2, PASTO, 0, 0, -1, g, LS); caja(ci, .07, L + 6, 0x6a6b70, 0, 0, 1, g, LS); for (let b = -L / 2; b < L / 2 + 3; b += 3) caja(.12, .08, 1.4, 0xf4f1ea, 0, 0, b, g, { liso: true, crudo: true });
    [-1, 1].forEach((s) => { caja(.4, .14, L + 2, BANQ, s * (ci / 2 + .2), 0, -1, g, LS);
      for (let i = 0; i < n; i++) { const zc = -L / 2 + cw * (i + .5) - 1; casaFracc({ x: s * (ci / 2 + .4 + fr + d / 2), z: zc, ry: s * -Math.PI / 2, w: cw, d, frente: fr, espejo: i % 2 === 1, num: (s > 0 ? 'B' : 'A') + (i + 1), muro: [0xf3e6cc, 0xf7f1e4, 0xe9e3d6][(i + (s > 0 ? 1 : 0)) % 3], carro: r() < .6, r, p: g }); } });
    // barda perimetral con remate de color
    const zt = -L / 2 - 1.2; caja(W, 2.4, .25, BAR, 0, 0, zt, g, LS); [-1, 1].forEach((s) => caja(.25, 2.4, L + 1.2, BAR, s * W / 2, 0, -.6, g, LS));
    caja(W, .12, .3, 0xc9553b, 0, 2.4, zt, g, LS);
    // acceso: caseta, pluma, letrero y jardinera
    const za = L / 2 + 1.5; [-1, 1].forEach((s) => { caja((W - ci) / 2 - 3, 2.4, .25, BAR, s * (W / 4 + ci / 4 + 1.5), 0, za - 1.5, g, LS); });
    const cs = grupo(-ci / 2 - 1.6, 0, za - 1, 0, g); caja(2.4, 2.6, 2.4, 0xf4f1ea, 0, 0, 0, cs, LS); caja(2.8, .2, 2.8, 0xc9553b, 0, 2.6, 0, cs, LS); [[0, 1.21], [1.21, 0]].forEach(([a, b], k) => caja(k ? .03 : 1.8, 1, k ? 1.8 : .03, 0x7fa8c4, a, 1.1, b, cs, LS)); caja(.9, 2, .04, 0x6e4529, -.3, 0, -1.21, cs, LS);
    personaMW({ x: .3, z: .3, ry: Math.PI / 2, i: 3, atuendo: 9, peinado: 4, pose: 'parado', gorra: true, p: cs });
    caja(.4, 1, .4, 0xf2c23a, -ci / 2 + .5, 0, za, g, LS); const pl = grupo(-ci / 2 + .5, .9, za, 0, g); pl.rotation.z = -.05; for (let i = 0; i < 6; i++) caja(ci / 6, .1, .1, i % 2 ? 0xe8513a : 0xf4f1ea, .3 + (i + .5) * (ci - 1) / 6, 0, 0, pl, LS);
    caja(.6, .2, .5, 0xf2c23a, 0, 0, za - .8, g, { liso: true }); for (let i = 0; i < 5; i++) caja(1, .05, .2, i % 2 ? 0xf2c23a : 0x2b2b2e, -2.2 + i * 1.1, 0, za - 2.5, g, LS);
    const ar = grupo(0, 0, za - 1.5, 0, g); [-1, 1].forEach((s) => caja(.5, 3.6, .5, 0xd8c79a, s * (ci / 2 + .1), 0, 0, ar, LS)); caja(ci + 1.2, .6, .5, 0xd8c79a, 0, 3.6, 0, ar, LS); T.letrero('Residencial Las Lomas', ci * .8, .45, 0, 3.9, .26, 0, ar, { fondo: null, color: '#3a3330' });
    [-1, 1].forEach((s) => { caja(1.6, .35, 1, 0xd8c79a, s * (ci / 2 + 1.4), 0, za + .3, g, LS); planta(s * (ci / 2 + 1.1), za + .3, g, r, .6, .35); planta(s * (ci / 2 + 1.7), za + .3, g, r, .5, .35); });
    // área común al fondo
    for (let i = 0; i < 3; i++) jacaranda(-ci / 2 + 1 + i * 2, -L / 2 - .4, { s: .55, r, p: g }); caja(2, .08, .5, 0x8a5a3a, 1.2, .42, -L / 2 - .1, g, LS);
    T.carro(1.4, za + 2, Math.PI, 0x2f6db0, 'sedan', g);
    return g;
  }

  function unidadHab({ x = 0, z = 0, ry = 0, w = 24, d = 10, pisos = 5, muro = 0xf0c9a8, r = semilla(111), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), hp = 2.7, H = hp * pisos, zf = d / 2, cubos = [-w / 4, w / 4];
    cuerpo(w, H, d, 'depto', muro, 0xc9553b, 0, 0, 0, g, pisos); pretil(w, d, H, 0xd9cfc0, g, .5);
    for (let f = 1; f < pisos; f++) caja(w + .1, .12, d + .1, tonoN(muro, .85), 0, f * hp, 0, g, LS);
    // tinacos en fila sobre base
    caja(w - 2, .4, 1.4, 0xb9b4aa, 0, H, -d / 2 + 1.4, g, LS); for (let i = 0; i < 10; i++) tinaco(-w / 2 + 1.8 + i * (w - 3.6) / 9, H + .4, -d / 2 + 1.4, g);
    [-1, 1].forEach((s) => { caja(2.4, 2.2, 2.4, 0xd9cfc0, s * (w / 4), H, 1, g, LS); caja(.8, 1.8, .04, 0x6e4529, s * (w / 4), H, 2.22, g, LS); });
    for (let i = 0; i < 4; i++) [-1, 1].forEach((s) => { cil(.03, .03, 1.6, 0x77797f, s * (w / 2 - 1.5 - i * 1.6), H, 2.4, g); }); for (let k = 0; k < 3; k++) caja(w - 3, .015, .015, 0xeeeeee, 0, H + 1.5, 2.1 + k * .3, g, { liso: true, crudo: true });
    // cubos de escalera exteriores con descansos y barandal
    cubos.forEach((xc) => { const e = grupo(xc, 0, zf + 1.3, 0, g); caja(3.2, H + .9, .2, muro, 0, 0, 1.25, e, LS); [-1.6, 1.6].forEach((a) => caja(.2, H + .9, 2.6, tonoN(muro, .92), a, 0, 0, e, LS));
      for (let f = 0; f < pisos; f++) { caja(3, .15, 1.2, 0xc9c6bf, 0, f * hp + hp - .15, -.65, e, LS); const tr = caja(1.4, .15, 3.1, 0xb9b4aa, (f % 2 ? .7 : -.7), f * hp + hp / 2 - .1, 0, e, LS); tr.rotation.x = (f % 2 ? 1 : -1) * .9; tr.scale.z = .9;
        for (let a = -1.2; a <= 1.2; a += .4) caja(.4, .25, .04, 0xe9e2d4, a, f * hp + 1.3, 1.3, e, LS); }
      caja(1.3, 2.3, .05, 0x232326, 0, 0, 1.36, e, LS); herreria(1.3, 2.3, 0, 0, 1.4, e, { curvas: false }); });
    // pasillos de acceso por piso (frente) con barandal
    for (let f = 1; f < pisos; f++) { caja(w, .15, 1.2, 0xc9c6bf, 0, f * hp - .1, zf + .6, g, LS); caja(w, .9, .08, tonoN(muro, 1.05), 0, f * hp + .05, zf + 1.18, g, LS); for (let i = 0; i < 8; i++) { const c = elegir(r, [0xe8513a, 0x2f6db0, 0xf4f1ea, 0xf2c23a, 0x3f8a33]); if (r() < .4) caja(.45, .55, .02, c, -w / 2 + 1 + i * 3, f * hp + .3, zf + 1.24, g, LS); if (r() < .45) planta(-w / 2 + 2 + i * 3, zf + .9, g, r, .4, f * hp + .05); } }
    // planta baja: estacionamiento, jardín y juegos
    caja(w + 6, .05, 12, 0x6a6b70, 0, 0, zf + 8, g, LS); for (let i = 0; i < 9; i++) caja(.1, .06, 4, 0xf4f1ea, -w / 2 + 1 + i * 3, 0, zf + 6, g, { liso: true, crudo: true });
    for (let i = 0; i < 6; i++) if (r() < .7) T.carro(-w / 2 + 2.5 + i * 3, zf + 6, Math.PI, elegir(r, AUTOS), 'sedan', g);
    caja(w + 6, .05, 2.5, PASTO, 0, 0, zf + 11.5, g, LS); for (let i = 0; i < 5; i++) frondoso(-w / 2 + i * w / 4, zf + 11.5, { s: .75, r, p: g });
    const jg = grupo(w / 2 + 1.5, 0, zf + 2, 0, g); [-1, 1].forEach((s) => cil(.05, .05, 2.2, 0xe8513a, s * 1, 0, 0, jg)); caja(2.1, .08, .08, 0xe8513a, 0, 2.2, 0, jg, LS); [-.4, .4].forEach((a) => { caja(.02, 1.5, .02, 0x77797f, a, .6, 0, jg, LS); caja(.4, .05, .2, 0x2f6db0, a, .55, 0, jg, LS); });
    personaMW({ x: -2, z: zf + 3.2, ry: 0, i: 8, atuendo: 2, peinado: 6, pose: 'camina', p: g }); personaMW({ x: w / 2 + .5, z: zf + 3.2, ry: -Math.PI * .6, i: 5, atuendo: 6, peinado: 3, pose: 'parado', p: g });
    T.letrero('Edificio C', 2.4, .5, 0, H - .9, zf + 1.24, 0, g, { fondo: '#3a3330', color: '#f4f1ea' });
    return g;
  }

  // ── Accesorios de azotea sueltos ─────────────────────────────────────────────────────────────────────────
  function calentadorSolar(x, y, z, ry = 0, p = raiz) {
    const g = grupo(x, y, z, ry, p); [-1, 1].forEach((s) => { caja(.05, .9, .05, 0x9aa0a6, s * .8, 0, .6, g, LS); caja(.05, .25, .05, 0x9aa0a6, s * .8, 0, -.6, g, LS); });
    const pn = grupo(0, .55, 0, 0, g); pn.rotation.x = -.6; caja(1.8, .05, 1.6, 0x9aa0a6, 0, 0, 0, pn, LS); for (let i = 0; i < 14; i++) cil(.045, .045, 1.5, 0x1e2a3a, -.8 + i * .123, .05, 0, pn).rotation.x = Math.PI / 2;
    const tq = T.malla(E.cil(.28, .28, 1.9), 0xe9e5dc, 0, 1.1, -.5, g, { rz: Math.PI / 2 }); [-1, 1].forEach((s) => cil(.29, .29, .04, 0x9aa0a6, s * .95, 1.1 - .02, -.5, g).rotation.z = Math.PI / 2);
    cil(.02, .02, 1, 0x77797f, .85, 0, -.7, g); return g;
  }
  function parabolica(x, y, z, ry = 0, p = raiz) {
    const g = grupo(x, y, z, ry, p); caja(.3, .05, .3, 0x77797f, 0, 0, 0, g, LS); cil(.03, .03, .7, 0x9aa0a6, 0, 0, 0, g);
    const pl = T.malla(new THREE.SphereGeometry(.45, 16, 8, 0, Math.PI * 2, 0, Math.PI / 4), 0xeeeeee, 0, .85, .1, g, { rx: -1.15 }); pl.material.side = THREE.DoubleSide;
    const br = caja(.02, .02, .5, 0x77797f, 0, .85, .4, g, LS); br.rotation.x = .4; caja(.08, .08, .1, 0x2b2b2e, 0, .95, .6, g, LS); return g;
  }
  function jaulaTendido(x, y, z, ry = 0, p = raiz, r = semilla(121)) {
    const g = grupo(x, y, z, ry, p), w = 3, d = 2.2, h = 2.1; caja(w, .05, d, 0xc9c6bf, 0, 0, 0, g, LS);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caja(.05, h, .05, 0x5a5d63, a * w / 2, 0, b * d / 2, g, LS));
    const malla = (sx, sz, px, pz) => { for (let a = 0; a <= 1.001; a += .1) caja(sx ? .015 : .015, h, sz ? .015 : .015, 0x5a5d63, px + (sx || 0) * (a - .5), 0, pz + (sz || 0) * (a - .5), g, { liso: true, crudo: true }); for (let y2 = .3; y2 < h; y2 += .45) caja(sx || .015, .015, sz || .015, 0x5a5d63, px, y2, pz, g, { liso: true, crudo: true }); };
    malla(w, 0, 0, -d / 2); malla(0, d, -w / 2, 0); malla(0, d, w / 2, 0); [-w / 2 + .5, w / 2 - .5].forEach((a) => malla(.95, 0, a, d / 2));
    for (let a = -w / 2; a <= w / 2 + .01; a += .3) caja(.015, .015, d, 0x5a5d63, a, h, 0, g, { liso: true, crudo: true }); for (let b = -d / 2; b <= d / 2 + .01; b += .3) caja(w, .015, .015, 0x5a5d63, 0, h, b, g, { liso: true, crudo: true });
    tendedero(0, 0, w - .3, 0, g, r); return g;
  }
  function bodegaAzotea(x, y, z, ry = 0, p = raiz, muro = 0xf3e6cc) {
    const g = grupo(x, y, z, ry, p); caja(2.6, 2.3, 2.2, muro, 0, 0, 0, g, LS); caja(2.8, .12, 2.4, 0xc9553b, 0, 2.3, 0, g, LS); caja(.85, 1.95, .04, 0x5a5d63, -.6, 0, 1.11, g, LS); for (let i = 0; i < 6; i++) caja(.8, .02, .05, 0x4a4c52, -.6, .3 + i * .27, 1.13, g, LS);
    caja(.6, .45, .04, 0x3b5b7b, .6, 1.3, 1.11, g, LS); herreria(.6, .45, .6, 1.3, 1.14, g, { curvas: false, paso: .1 }); caja(.2, .15, .4, 0x2b2b2e, 1.35, 1.9, .3, g, LS); return g;
  }
  function escaleraMarina(x, y, z, ry = 0, alto = 3, p = raiz) {
    const g = grupo(x, y, z, ry, p); [-.22, .22].forEach((a) => { caja(.04, alto + .9, .04, 0x5a5d63, a, 0, 0, g, LS); }); for (let k = .3; k < alto; k += .3) caja(.44, .03, .03, 0x5a5d63, 0, k, 0, g, LS);
    T.malla(new THREE.TorusGeometry(.22, .02, 4, 12, Math.PI), 0x5a5d63, 0, alto + .9, .0, g, { crudo: true }); for (let k = alto - 1; k < alto + .9; k += .5) { const ar = T.malla(new THREE.TorusGeometry(.35, .015, 4, 14, Math.PI), 0x5a5d63, 0, k, .05, g, { crudo: true, rx: Math.PI / 2 }); ar.rotation.z = Math.PI; } return g;
  }
  function azoteaCompleta({ x = 0, z = 0, ry = 0, w = 12, d = 10, p = raiz, r = semilla(131) } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 5.6; cuerpo(w, H, d, 'casa', 0xf0c9a8, 0xc9553b, 0, 0, 0, g, 2); pretil(w, d, H, 0xd9cfc0, g);
    calentadorSolar(-w / 2 + 1.6, H, -d / 2 + 1.5, 0, g); parabolica(w / 2 - 1.2, H, d / 2 - 1, -.6, g); jaulaTendido(1, H, -d / 2 + 1.4, 0, g, r); bodegaAzotea(-w / 2 + 1.8, H, d / 2 - 1.6, 0, g);
    caja(1.4, .35, 1.4, 0xb9b4aa, w / 2 - 1.5, H, -1, g, LS); tinaco(w / 2 - 1.5, H + .35, -1, g); escaleraMarina(w / 2 + .1, 0, 1, Math.PI / 2, H, g);
    caja(.8, .5, .6, 0xd6d1c6, 1, H, 2, g, LS); caja(.6, .02, .4, 0x9a9690, 1, H + .5, 2, g, LS); cil(.22, .22, .9, 0xe9e5dc, -1.5, H, 1.5, g);
    personaMW({ x: .4, z: .3, ry: -.4, i: 6, atuendo: 4, peinado: 3, pose: 'parado', p: grupo(0, H, 0, 0, g) });
    return g;
  }

  // ── Comercio de barrio ───────────────────────────────────────────────────────────────────────────────────
  function tiendaConveniencia({ x = 0, z = 0, ry = 0, w = 12, d = 9, c1 = 0x1f9e9a, c2 = 0xf2c23a, nom = 'Súper 24', r = semilla(141), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 4, zf = d / 2, xf = w / 2, BL = 0xf4f1ea;
    caja(w + 9, .06, d + 9, 0x6a6b70, 2, 0, 2, g, LS); caja(w + .4, .16, d + .4, BANQ, 0, 0, 0, g, LS);
    cuerpo(w, H, d, 'barda', BL, 0xd9cdb8, 0, .16, 0, g); pretil(w, d, H + .16, 0xe9e5dc, g, .5);
    // franjas de color en las dos fachadas a la calle (frente y costado: esquina)
    [[w + .1, .25, .3, 0, zf + .05, 0], [.3, .25, d + .1, xf + .05, 0, 1]].forEach(([a, b, cc, px, pz, k]) => { caja(a, 1, cc, c1, px, H - .8, pz, g, LS); caja(k ? .32 : w + .12, .2, k ? d + .12 : .32, c2, px, H - .95, pz, g, LS); });
    T.letrero(nom, 4.2, .7, -1.5, H - .3, zf + .21, 0, g, { fondo: null, color: '#ffffff' }); T.letrero(nom, 3.6, .7, xf + .21, H - .3, 0, Math.PI / 2, g, { fondo: null, color: '#ffffff' });
    T.letrero('ABIERTO 24 H', 1.8, .3, 3, H - .55, zf + .21, 0, g, { fondo: null, color: '#' + new THREE.Color(c2).getHexString() });
    // escaparates de vidrio en esquina con carteles
    caja(w - 1, 2.5, .05, 0x5a7f98, -.3, .3, zf + .01, g, LS); caja(.05, 2.5, d - 1.5, 0x5a7f98, xf + .01, .3, -.5, g, LS);
    for (let a = -w / 2 + .5; a <= w / 2 - 1; a += 1.6) caja(.08, 2.6, .08, 0x5a5d63, a, .25, zf + .03, g, LS); for (let b = -d / 2 + .5; b <= d / 2 - 1.5; b += 1.6) caja(.08, 2.6, .08, 0x5a5d63, xf + .03, .25, b, g, LS);
    [[-4, 0xe8513a], [-2.4, 0xf2c23a], [-.8, 0x2f6db0]].forEach(([a, cc]) => caja(.9, .7, .02, cc, a, 1.6, zf + .05, g, LS));
    caja(1.8, 2.3, .04, 0x3b5b7b, 4.4, .25, zf + .05, g, LS); caja(.02, 2.3, .05, 0x8a8f96, 4.4, .25, zf + .07, g, LS); caja(2.2, .1, 1, c1, 4.4, 2.75, zf + .5, g, LS);
    // adentro (se ve por el vidrio): anaqueles y refris
    [-3, -1].forEach((b) => anaquel(-1.5, b, 0, g, { w: 5, prof: .5, niveles: [.2, .6, 1.0, 1.4], llenar: (i, y, q, aw) => { for (let j = 0; j < 8; j++) caja(.3, .25, .3, elegir(r, [0xe8513a, 0xf2c23a, 0x2f6db0, 0x3f8a33, 0xf4f1ea]), -aw / 2 + .3 + j * (aw - .6) / 7, y, 0, q, LS); } }));
    caja(4, 2.1, .7, 0xe9e5dc, -1.5, .16, -d / 2 + .5, g, LS); for (let i = 0; i < 4; i++) caja(.9, 1.7, .02, 0x9cc3da, -3 + i * 1, .35, -d / 2 + .86, g, LS);
    caja(2, 1, .6, BL, 3, .16, 1.6, g, LS); caja(2.05, .05, .65, 0x5a5d63, 3, 1.16, 1.6, g, LS); caja(.36, .25, .3, 0x2b2b2e, 2.6, 1.21, 1.6, g, LS);
    personaMW({ x: 3, z: 1, ry: Math.PI, i: 3, atuendo: 1, peinado: 4, pose: 'parado', p: g }); personaMW({ x: 5.6, z: zf + 1.6, ry: Math.PI * .8, i: 8, atuendo: 5, peinado: 6, pose: 'camina', p: g });
    // azotea: anuncio espectacular de la tienda, clima
    caja(2, 1, 1.2, 0xd6d1c6, -3, H + .16, -1, g, LS); caja(1.2, .8, 1, 0xd6d1c6, 1, H + .16, -2, g, LS);
    // estacionamiento de 3 cajones al costado y poste con anuncio
    const xe = xf + 3.4; for (let i = 0; i <= 3; i++) caja(4.6, .07, .1, BL, xe, 0, -3.6 + i * 2.7, g, { liso: true, crudo: true }); caja(.1, .07, 8.2, BL, xe - 2.3, 0, -.6, g, { liso: true, crudo: true });
    for (let i = 0; i < 3; i++) { caja(.25, .15, 1.6, 0xf2c23a, xe - 1.9, 0, -2.25 + i * 2.7, g, LS); if (i !== 1) T.carro(xe, -2.25 + i * 2.7, -Math.PI / 2, elegir(r, AUTOS), i ? 'pickup' : 'sedan', g); }
    const po = grupo(xe + 1.8, 0, zf + 2.2, 0, g); cil(.12, .12, 5, 0x5a5d63, 0, 0, 0, po); caja(1.8, 1.4, .3, c1, 0, 5, 0, po, LS); caja(1.82, .3, .32, c2, 0, 5, 0, po, LS); T.letrero('24', 1, .7, 0, 5.9, .16, 0, po, { fondo: null, color: '#ffffff' });
    caja(.6, .9, .6, 0x2f6db0, -xf + .8, .16, zf + .9, g, LS); caja(.5, .5, .4, 0x9a9690, -xf + 1.8, .16, zf + .8, g, LS); planta(xf - .4, zf + 1, g, r, .6);
    return g;
  }

  // lona/toldo a rayas: grupo inclinado (frente hacia +z local), rayas a lo ancho
  function lona(w, d, c1, c2, x, y, z, ry, p, { incl = .22, paso = .5, fleco = true } = {}) {
    const g = grupo(x, y, z, ry, p); g.rotation.x = incl; const n = Math.max(1, Math.round(w / paso)), a = w / n;
    for (let i = 0; i < n; i++) caja(a + .002, .04, d, i % 2 ? c2 : c1, -w / 2 + a * (i + .5), 0, 0, g, LS);
    if (fleco) for (let i = 0; i < n; i++) { const f = caja(a, .22, .02, i % 2 ? c2 : c1, -w / 2 + a * (i + .5), -.2, d / 2, g, LS); f.rotation.x = -incl; }
    return g;
  }
  function refrescos(x, z, ry, p, r = Math.random) {
    // reja de envases retornables apilada (caja con botellas asomando)
    const g = grupo(x, 0, z, ry, p);
    for (let k = 0; k < 3; k++) { const c = elegir(r, [0xd8432c, 0xf2c23a, 0x2f6db0]); caja(.5, .28, .35, c, 0, k * .28, 0, g, LS); if (k === 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) cil(.03, .035, .22, elegir(r, [0x4a1e14, 0x3f8a33, 0xe3a13a]), -.18 + i * .12, .84, -.11 + j * .11, g); }
    return g;
  }
  function huacal(x, y, z, fruta, p, r = Math.random) { const g = grupo(x, y, z, r() * .3 - .15, p); caja(.5, .25, .36, 0xc49a64, 0, 0, 0, g, LS); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) esf(.055, fruta, -.2 + i * .1, .27, -.11 + j * .11, g); return g; }
  function banquito(x, z, c, p) { const g = grupo(x, 0, z, 0, p); cil(.17, .2, .45, c, 0, 0, 0, g); cil(.19, .19, .03, tonoN(c, 1.1), 0, .45, 0, g); return g; }

  function tienditaAbarrotes({ x = 0, z = 0, ry = 0, w = 6.5, d = 9, muro = 0xeccf8a, c1 = 0xd8432c, c2 = 0xf4f1ea, nom = 'Abarrotes Lupita', r = semilla(151), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 2.9, zf = d / 2;
    caja(w + .4, .16, 2.4, BANQ, 0, 0, zf + 1.2, g, LS); caja(w + .4, .14, .2, 0xb9b4aa, 0, 0, zf + 2.3, g, LS);
    cuerpo(w, H, d, 'pb', muro, 0xc9553b, 0, 0, 0, g); cuerpo(w, H, d - 2, 'casa', muro, 0xc9553b, 0, H, -1, g); pretil(w, d - 2, 2 * H, 0xd9cfc0, grupo(0, 0, -1, 0, g), .45);
    tinaco(-w / 2 + 1, 2 * H, -d / 2 + 1, g); caja(1.1, .25, .5, 0xd9cfc0, w / 2 - 1, 2 * H, -2, g, LS);
    // cortina de acero enrollada arriba y hueco oscuro del local, con mostrador al frente
    caja(w - 1.6, 2.35, .05, 0x2e2a26, -.5, 0, zf + .01, g, LS); T.malla(E.cil(.18, .18, w - 1.5), 0x9aa0a6, -.5, 2.5, zf + .15, g, { rz: Math.PI / 2 });
    caja(w - 1.8, .95, .45, 0xf4f1ea, -.5, 0, zf + .25, g, LS); caja(w - 1.7, .05, .55, 0x7a4a2e, -.5, .95, zf + .25, g, LS);
    for (let i = 0; i < 6; i++) caja(.22, .3, .2, elegir(r, [0xd8432c, 0xf2c23a, 0x2f6db0, 0x3f8a33, 0xe9a0b4]), -2.6 + i * .5, 1, zf + .25, g, LS);
    caja(.5, .12, .4, 0xc9c6bf, 1.6, 1, zf + .25, g, LS); caja(.28, .3, .3, 0xe9e5dc, 1.8, 1, zf + .25, g, LS); // báscula y frasco de dulces
    [-2.4, -.5, 1.4].forEach((a) => anaquel(a, zf - .55, 0, g, { w: 1.7, prof: .35, niveles: [.3, .8, 1.3, 1.8], llenar: (i, y, q, aw) => { for (let j = 0; j < 6; j++) caja(.2, .22, .2, elegir(r, [0xd8432c, 0xf2c23a, 0x2f6db0, 0x3f8a33, 0xf4f1ea, 0xe3a13a]), -aw / 2 + .2 + j * (aw - .4) / 5, y, 0, q, LS); } }));
    caja(.9, 2.2, .05, 0x7a4a2e, w / 2 - .6, 0, zf + .02, g, LS); caja(.05, .05, .02, 0xffd23f, w / 2 - .9, 1.1, zf + .06, g, LS); // puerta de la casa
    // letrero pintado en la barda y toldo a rayas
    caja(w - .4, .55, .04, c1, 0, H - .6, zf + .02, g, LS); T.letrero(nom, w - 1, .5, 0, H - .32, zf + .05, 0, g, { fondo: null, color: '#ffffff' });
    lona(w - 1.4, 1.4, c1, c2, -.5, H - .75, zf + .7, 0, g, { incl: .3 });
    // banqueta: refri de refrescos, rejas, banca, cliente y un perro
    const rf = grupo(-w / 2 + .6, .16, zf + 1, 0, g); caja(.75, 1.8, .7, 0xd8432c, 0, 0, 0, rf, LS); caja(.6, 1.35, .02, 0x9cc3da, 0, .3, .36, rf, LS); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) cil(.035, .035, .22, elegir(r, [0x4a1e14, 0x3f8a33, 0xe3a13a, 0xd8432c]), -.2 + i * .13, .38 + k * .33, .28, rf); caja(.76, .2, .71, 0xf4f1ea, 0, 1.6, 0, rf, LS);
    refrescos(1.2, zf + 1.4, .1, grupo(0, .16, 0, 0, g), r); refrescos(1.75, zf + 1.35, -.2, grupo(0, .16, 0, 0, g), r);
    const bc = grupo(2.6, .16, zf + 1.6, 0, g); caja(1.2, .06, .35, 0x8a5a3a, 0, .42, 0, bc, LS); [-.5, .5].forEach((a) => caja(.06, .42, .3, 0x5a5d63, a, 0, 0, bc, LS));
    personaMW({ x: -.6, z: zf + 1.1, ry: Math.PI, i: 2, atuendo: 3, peinado: 1, pose: 'parado', p: grupo(0, .16, 0, 0, g) });
    personaMW({ x: .1, z: zf - .25, ry: 0, i: 7, atuendo: 8, peinado: 5, pose: 'parado', p: g });
    const pe = grupo(2.1, .16, zf + .6, 1.2, g); caja(.18, .2, .5, 0xc49a64, 0, .22, 0, pe, LS); caja(.15, .17, .2, 0xc49a64, 0, .38, .3, pe, LS); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => caja(.05, .22, .05, 0xa47a44, a * .06, 0, b * .2, pe, LS));
    planta(w / 2 - .3, zf + .5, g, r, .5, .16);
    return g;
  }

  function puestoTacos({ x = 0, z = 0, ry = 0, c1 = 0xd8432c, c2 = 0xf2c23a, nom = 'TACOS', r = semilla(161), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p);
    caja(6.5, .16, 4.4, BANQ, 0, 0, 0, g, LS); const b = grupo(0, .16, 0, 0, g);
    // estructura de tubo y lona a dos aguas
    [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.4], [1.6, 1.4]].forEach(([a, c]) => cil(.035, .035, 2.4, 0x9aa0a6, a, 0, c, b));
    [-1, 1].forEach((s) => { const l = lona(3.6, 1.45, c1, c2, 0, 2.62, .15 + s * .65, s > 0 ? 0 : Math.PI, b, { incl: .38, paso: .45 }); l.scale.x = 1; });
    T.letrero(nom, 2, .45, 0, 2.05, 1.46, 0, b, { fondo: '#f4f1ea', color: '#' + new THREE.Color(c1).getHexString() });
    // carrito: cuerpo de acero, comal, trompo, vaporera, salsas
    caja(2.6, .95, .9, 0xc9c6bf, 0, 0, -.4, b, LS); caja(2.7, .05, 1, 0x8f949a, 0, .95, -.4, b, LS); [-1.1, 1.1].forEach((a) => T.malla(E.cil(.18, .18, .1), 0x232326, a, .18, .08, b, { rz: Math.PI / 2 }));
    cil(.48, .48, .04, 0x2b2b2e, -.5, 1, -.4, b); for (let i = 0; i < 6; i++) cil(.07, .07, .015, 0xf3e0b5, -.7 + (i % 3) * .2, 1.04, -.5 + (i / 3 | 0) * .2, b);
    const tr = grupo(.55, 1, -.55, 0, b); cil(.02, .02, .9, 0x9aa0a6, 0, 0, 0, tr); cil(.13, .2, .55, 0xc2531f, 0, .15, 0, tr); cil(.06, .06, .12, 0xf2c23a, 0, .72, 0, tr); caja(.05, .5, .3, 0xd9c08a, -.25, .1, 0, tr, LS); // trompo con piña
    cil(.2, .2, .35, 0xb9bcc2, 1.05, 1, -.55, b); [0xd8432c, 0x3f8a33, 0xe3a13a].forEach((c, i) => cil(.07, .06, .1, c, -.1 + i * .17, 1, -.05, b));
    cil(.25, .25, .9, 0xf4f1ea, 1.45, 0, -.9, b); cil(.18, .2, .3, 0x9cc3da, -1.5, 0, -.95, b); cil(.15, .15, .3, 0x2f6db0, -1.5, .3, -.95, b);
    personaMW({ x: -.1, z: -1.15, ry: 0, i: 4, atuendo: 2, peinado: 0, pose: 'parado', gorra: true, p: b });
    // mesitas y bancos de plástico
    [[-1.2, 1, 0xd8432c], [1.2, 1.1, 0x2f6db0]].forEach(([a, c, col], k) => { const m = grupo(a, 0, c, 0, b); caja(.75, .04, .75, col, 0, .7, 0, m, LS); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([u, v]) => caja(.04, .7, .04, col, u * .33, 0, v * .33, m, LS)); cil(.1, .1, .02, 0xf4f1ea, 0, .74, 0, m); [[-.6, 0], [.6, 0]].forEach(([u]) => banquito(u, 0, col, m)); });
    personaMW({ x: -1.8, z: 1, ry: Math.PI / 2, i: 1, atuendo: 6, peinado: 2, pose: 'sentado', p: b }); personaMW({ x: 1.8, z: 1.1, ry: -Math.PI / 2, i: 9, atuendo: 0, peinado: 7, pose: 'sentado', p: b });
    personaMW({ x: .2, z: .45, ry: Math.PI, i: 5, atuendo: 4, peinado: 3, pose: 'parado', p: b });
    cil(.18, .18, .45, 0x9aa0a6, -2.6, 0, -1.4, b); caja(.5, .4, .4, 0x2f6db0, 2.6, 0, -1.4, b, LS); // tanque de gas y hielera
    return g;
  }

  const GIROS_TIANGUIS = [
    ['fruta', (m, r) => { [0xd8432c, 0xf2c23a, 0x3f8a33, 0xe3a13a, 0x7a2f8a].forEach((c, i) => huacal(-.9 + (i % 3) * .55, .8, -.15 + (i / 3 | 0) * .4, c, m, r)); }],
    ['ropa', (m, r) => { for (let i = 0; i < 9; i++) caja(.35, .06 + r() * .08, .3, elegir(r, [0xe8513a, 0x2f6db0, 0xf4f1ea, 0xe9a0b4, 0x34384a, 0xf2c23a]), -.9 + (i % 5) * .45, .8, -.15 + (i / 5 | 0) * .35, m, LS); caja(2.2, .02, .02, 0x9aa0a6, 0, 1.75, -.5, m, LS); for (let i = 0; i < 5; i++) caja(.32, .5, .02, elegir(r, [0xe8513a, 0x2f6db0, 0x3f8a33, 0x7a4fa0]), -.8 + i * .4, 1.22, -.5, m, LS); }],
    ['verdura', (m, r) => { for (let i = 0; i < 6; i++) { const c = elegir(r, [0x3f8a33, 0xd8432c, 0xf4f1ea, 0xe3a13a, 0x6b2f6b]); for (let j = 0; j < 4; j++) esf(.08, c, -.9 + (i % 3) * .6 + (j % 2) * .12, .88 + (j / 2 | 0) * .08, -.2 + (i / 3 | 0) * .4 + (j % 2) * .06, m); } }],
    ['juguetes', (m, r) => { for (let i = 0; i < 8; i++) { const c = elegir(r, [0xe8513a, 0x2f6db0, 0xf2c23a, 0x3f8a33, 0xe9a0b4]); r() < .5 ? esf(.1, c, -.9 + (i % 4) * .6, .9, -.2 + (i / 4 | 0) * .4, m) : caja(.22, .25, .18, c, -.9 + (i % 4) * .6, .8, -.2 + (i / 4 | 0) * .4, m, LS); } }],
    ['flores', (m, r) => { for (let i = 0; i < 6; i++) { cil(.12, .1, .3, 0x5a6b88, -.8 + (i % 3) * .6, .8, -.2 + (i / 3 | 0) * .4, m); for (let j = 0; j < 5; j++) esf(.06, elegir(r, [0xe8513a, 0xf2c23a, 0xf4f1ea, 0xe9a0b4, 0x7a4fa0]), -.8 + (i % 3) * .6 + (r() - .5) * .15, 1.15 + r() * .1, -.2 + (i / 3 | 0) * .4 + (r() - .5) * .15, m); } }],
  ];
  function puestoTianguis(x, z, ry, p, r = Math.random, { c = 0xe9447a, giro } = {}) {
    const g = grupo(x, 0, z, ry, p);
    [[-1.3, -1], [1.3, -1], [-1.3, 1], [1.3, 1]].forEach(([a, b]) => cil(.03, .03, b < 0 ? 2.5 : 2.2, 0x9aa0a6, a, 0, b, g));
    const l = grupo(0, 2.35, 0, 0, g); l.rotation.x = .15; caja(2.9, .03, 2.4, c, 0, 0, 0, l, LS); caja(2.9, .25, .02, tonoN(c, .85), 0, -.25, 1.2, l, LS);
    const m = grupo(0, 0, .3, 0, g); caja(2.3, .04, 1, 0xf4f1ea, 0, .76, 0, m, LS); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caja(.04, .76, .04, 0x9aa0a6, a * 1.1, 0, b * .45, m, LS));
    const gi = giro ? GIROS_TIANGUIS.find((q) => q[0] === giro) : elegir(r, GIROS_TIANGUIS); gi[1](m, r);
    for (let i = 0; i < 2; i++) if (r() < .7) huacal(-.9 + i * 1.8 * r(), 0, -.6, elegir(r, [0xd8432c, 0x3f8a33, 0xf2c23a]), g, r);
    if (r() < .8) personaMW({ x: (r() - .5) * 1.4, z: -.5, ry: 0, i: (r() * 10) | 0, pose: r() < .3 ? 'telefono' : 'parado', p: g });
    return g;
  }
  function tianguis({ x = 0, z = 0, ry = 0, n = 6, r = semilla(171), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), L = n * 3.1, LONAS = [0xe9447a, 0x2f6db0, 0xe3a13a, 0x3f8a33, 0x1f9e9a, 0xd8432c, 0x7a4fa0];
    caja(L + 2, .06, 9, ASF, 0, 0, 0, g, LS); [-1, 1].forEach((s) => caja(L + 2, .16, 1.6, BANQ, 0, 0, s * 5.3, g, LS));
    for (let i = 0; i < n; i++) { const a = -L / 2 + 1.55 + i * 3.1; puestoTianguis(a, -2.6, 0, g, r, { c: LONAS[i % LONAS.length] }); puestoTianguis(a, 2.6, Math.PI, g, r, { c: LONAS[(i + 3) % LONAS.length] }); }
    // pasillo con marchantes, bolsas y diablito
    for (let i = 0; i < n + 2; i++) personaMW({ x: -L / 2 + 1 + i * L / (n + 1) + (r() - .5), z: (r() - .5) * 1.4, ry: r() < .5 ? Math.PI / 2 : -Math.PI / 2, i: (r() * 10) | 0, pose: elegir(r, ['camina', 'camina', 'parado', 'caja', 'senala']), p: g });
    const db = grupo(L / 2 - 1, 0, .4, .4, g); [-1, 1].forEach((s) => caja(.04, 1.2, .04, 0x5a5d63, s * .22, .1, 0, db, LS)); caja(.5, .03, .4, 0x5a5d63, 0, .1, .2, db, LS); [-1, 1].forEach((s) => T.malla(E.cil(.1, .1, .06), 0x232326, s * .25, .1, -.05, db, { rz: Math.PI / 2 })); huacal(0, .13, .2, 0xe3a13a, db, r); huacal(0, .38, .2, 0x3f8a33, db, r);
    [-1, 1].forEach((s) => T.carro(s * (L / 2 + 3), s * 2, s > 0 ? Math.PI / 2 : -Math.PI / 2, elegir(r, AUTOS), 'pickup', g));
    return g;
  }

  function mercadoMunicipal({ x = 0, z = 0, ry = 0, w = 24, d = 16, muro = 0xeccf8a, r = semilla(181), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 4.2, zf = d / 2, por = 3.2, CANT = 0xd8c79a, TECHO = 0x8fa3ad;
    caja(w + 4, .06, d + por + 6, 0xc8bba6, 0, 0, por / 2 + 1, g, LS);
    cuerpo(w, H, d, 'barda', muro, 0xd9cfc0, 0, 0, 0, g);
    // nave: bóveda de lámina (medio cilindro aplanado) con tragaluz y hastiales con ventanal
    const R = d / 2, k = .42, bv = T.malla(new THREE.CylinderGeometry(R, R, w + .6, 28, 1, true, 0, Math.PI), TECHO, 0, H, 0, g, { rz: Math.PI / 2 }); bv.material = bv.material.clone(); bv.material.side = THREE.DoubleSide; bv.scale.x = k;
    for (let i = 1; i < 12; i++) { const a = i / 12 * Math.PI; caja(w + .62, .06, .08, tonoN(TECHO, .8), 0, H + Math.sin(a) * R * k, Math.cos(a) * R, g, LS); }
    caja(w - 2, .1, 1.4, 0xbfe0ee, 0, H + R * k, 0, g, { liso: true, vidrio: true }); caja(w - 1.9, .14, .1, GRAF, 0, H + R * k, -.7, g, LS); caja(w - 1.9, .14, .1, GRAF, 0, H + R * k, .7, g, LS);
    [-1, 1].forEach((s) => {
      const tp = T.malla(new THREE.CircleGeometry(R, 28, 0, Math.PI), muro, s * (w / 2 + .01), H, 0, g, { ry: s * Math.PI / 2 }); tp.scale.y = k; tp.material = tp.material.clone(); tp.material.side = THREE.DoubleSide;
      for (let i = -3; i <= 3; i++) { const hh = Math.sqrt(Math.max(0, 1 - (i * 1.05 / R) ** 2)) * R * k - .5; if (hh > .3) caja(.05, hh, .8, 0x5a7f98, s * (w / 2 + .03), H + .2, i * 1.05, g, LS); }
    });
    // portal de arcos al frente con letrero y puestos bajo los arcos
    caja(w, .2, por, 0xc8bba6, 0, 0, zf + por / 2, g, LS); arcada(w, 0, zf + por - .15, 0, g, { h: 2.6, n: 8, c: muro, cantera: CANT });
    caja(w + .3, .25, por + .1, 0xc9553b, 0, 2.6 + .22 + (w / 16 - .12) + .5, zf + por / 2, g, LS);
    T.letrero('MERCADO MUNICIPAL', 7, .45, 0, 4.4, zf + por + .03, 0, g, { fondo: '#f4f1ea', color: '#8a3a2a' });
    [-6, 0, 6].forEach((a) => { caja(2.2, 2.5, .05, 0x2e2a26, a, .2, zf + .02, g, LS); caja(2.4, .15, .1, CANT, a, 2.7, zf + .04, g, LS); });
    const giros = ['fruta', 'flores', 'verdura', 'ropa'];
    [-9, -3, 3, 9].forEach((a, i) => { const m = grupo(a, .2, zf + 1.3, 0, g); caja(2, .04, .8, 0xf4f1ea, 0, .76, 0, m, LS); caja(2, .76, .7, 0x8a5a3a, 0, 0, 0, m, LS); GIROS_TIANGUIS.find((q) => q[0] === giros[i])[1](m, r); });
    for (let i = 0; i < 6; i++) personaMW({ x: -10 + i * 4 + (r() - .5), z: zf + (i % 2 ? 2.4 : .6) , ry: i % 2 ? Math.PI / 2 : Math.PI, i: (r() * 10) | 0, pose: elegir(r, ['camina', 'parado', 'caja']), p: grupo(0, .2, 0, 0, g) });
    // atrás: andén de carga con camioneta y huacales; a los lados, bicis y jacarandas
    caja(6, 1, 2.5, 0xb9b4aa, 4, 0, -zf - 1.25, g, LS); T.carro(-2, -zf - 3.2, Math.PI / 2, 0xf4f1ea, 'pickup', g); for (let i = 0; i < 4; i++) huacal(2.3 + i * .6, 1, -zf - 1.4, elegir(r, [0xd8432c, 0x3f8a33, 0xf2c23a]), g, r);
    [-1, 1].forEach((s) => { jacaranda(s * (w / 2 + 1.2), zf + por + 1.3, { s: .8, r, p: g }); });
    return g;
  }

  function gasolinera({ x = 0, z = 0, ry = 0, c1 = 0x2f8a4a, c2 = 0xf4f1ea, nom = 'Gasolinera', r = semilla(191), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 16, D = 10, HT = 5.2;
    caja(W + 14, .06, D + 14, 0xb9b4aa, 0, 0, -1, g, LS); for (let i = -2; i <= 2; i++) caja(W + 14, .065, .04, 0xa9a49a, 0, 0, i * 4 - 1, g, { liso: true, crudo: true });
    // techumbre sobre 4 columnas, franja de color, luminarias abajo
    [[-5.5, -2.5], [5.5, -2.5], [-5.5, 2.5], [5.5, 2.5]].forEach(([a, b]) => { caja(.5, HT, .5, 0xe9e5dc, a, 0, b, g, LS); caja(.6, .9, .6, c1, a, 0, b, g, LS); });
    caja(W, .6, D, c2, 0, HT, 0, g, LS); caja(W + .1, .35, D + .1, c1, 0, HT + .15, 0, g, LS); caja(W + .12, .08, D + .12, 0xf2c23a, 0, HT + .5, 0, g, LS);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) caja(1.2, .03, .5, 0xfff6d6, -5.4 + i * 3.6, HT - .03, -2 + j * 4, g, LS);
    [0, Math.PI].forEach((q) => T.letrero(nom.toUpperCase(), 5, .45, 0, HT + .3, (q ? -1 : 1) * (D / 2 + .07), q, g, { fondo: null, color: '#ffffff' }));
    // 3 islas con 2 dispensarios cada una
    [-5.5, 0, 5.5].forEach((a, i) => {
      const is = grupo(a, 0, 0, 0, g); caja(1.2, .2, 5, 0xd9cfc0, 0, 0, 0, is, LS); caja(1.25, .2, .2, 0xf2c23a, 0, 0, 2.5, is, LS); caja(1.25, .2, .2, 0xf2c23a, 0, 0, -2.5, is, LS);
      [-1.2, 1.2].forEach((b) => { caja(.9, 1.8, .55, c2, 0, .2, b, is, LS); caja(.92, .3, .57, c1, 0, 1.7, b, is, LS); [-1, 1].forEach((s) => { caja(.5, .35, .02, 0x1e2a3a, 0, 1.2, b + s * .28, is, LS); caja(.12, .5, .1, 0x2b2b2e, s * .5, .8, b, is, LS); }); });
      cil(.2, .2, .7, 0xd8432c, 0, .2, 0, is); // extintor/bote
      if (i !== 1) T.carro(a + (i ? 2 : -2), (i ? 1 : -1) * 1.4, 0, elegir(r, AUTOS), i ? 'sedan' : 'pickup', g);
      personaMW({ x: a + (i === 1 ? -1.1 : i ? 1 : -1), z: i === 1 ? 1.2 : (i ? -1.2 : 1.3), ry: i === 1 ? -Math.PI / 2 : (i ? 0 : Math.PI), i: 3 + i, atuendo: 9, peinado: i, pose: i === 1 ? 'senala' : 'parado', gorra: true, p: g });
    });
    // tienda al fondo con vidrio, baños y aire/agua
    const zt = -D / 2 - 4.5, tg = grupo(0, 0, zt, 0, g); cuerpo(10, 3.6, 5, 'barda', 0xf4f1ea, 0xd9cfc0, 0, 0, 0, tg); pretil(10, 5, 3.6, 0xe9e5dc, tg, .4);
    caja(10.1, .6, 5.1, c1, 0, 3.1, 0, tg, LS); T.letrero('TIENDA', 2.4, .45, -2, 3.4, 2.57, 0, tg, { fondo: null, color: '#ffffff' });
    caja(6, 2.4, .05, 0x5a7f98, -1.5, .2, 2.51, tg, LS); for (let a = -4.5; a <= 1.6; a += 1.5) caja(.07, 2.5, .07, 0x5a5d63, a, .15, 2.53, tg, LS);
    caja(.9, 2.1, .04, 0x7a4a2e, 3.3, 0, 2.52, tg, LS); T.letrero('WC', .6, .3, 3.3, 2.4, 2.56, 0, tg, { fondo: '#2f6db0', color: '#ffffff' });
    const aa = grupo(W / 2 + 3, 0, -2, -Math.PI / 2, g); caja(.6, 1.3, .4, 0x2f6db0, 0, 0, 0, aa, LS); caja(.45, .3, .02, 0xf4f1ea, 0, .9, .21, aa, LS); T.letrero('AIRE · AGUA', 1.2, .3, 0, 1.5, 0, 0, aa, { fondo: '#f4f1ea', color: '#2f6db0' });
    // tótem de precios a la calle
    const tt = grupo(-W / 2 - 3.5, 0, D / 2 + 3, 0, g); caja(1.4, 7, .5, c2, 0, 0, 0, tt, LS); caja(1.5, 1.2, .55, c1, 0, 5.8, 0, tt, LS);
    [['Regular 23.90', 0x3f8a33], ['Premium 25.90', 0xd8432c], ['Diésel 26.40', 0x2b2b2e]].forEach(([t, c], i) => { caja(1.3, .7, .52, c, 0, 3.6 - i * .85, 0, tt, LS); T.letrero(t, 1.2, .4, 0, 3.95 - i * .85, .27, 0, tt, { fondo: null, color: '#ffffff' }); });
    T.letrero('G', .8, .8, 0, 6.4, .29, 0, tt, { fondo: null, color: '#ffffff' });
    // registros de tanques y botes
    for (let i = 0; i < 3; i++) cil(.35, .35, .07, 0x5a5d63, -3 + i * 1.4, 0, D / 2 + 2.5, g);
    planta(W / 2 + 1, D / 2 + 3, g, r, .7); planta(-W / 2 - 1, -D / 2 - 1, g, r, .7);
    return g;
  }

  function llanta(x, y, z, p, { acostada = true, r2 = .32 } = {}) { return T.malla(new THREE.TorusGeometry(r2, r2 * .38, 6, 14), 0x232326, x, y + (acostada ? r2 * .38 : r2 + r2 * .38), z, p, acostada ? { rx: Math.PI / 2 } : {}); }
  function pilaLlantas(x, z, n, p) { const g = grupo(x, 0, z, 0, p); for (let k = 0; k < n; k++) llanta(0, k * .24, 0, g); return g; }
  function carrito(x, z, ry, p) {
    const g = grupo(x, 0, z, ry, p); caja(.5, .4, .8, 0x9aa0a6, 0, .45, 0, g, { liso: true, vidrio: true }); caja(.52, .03, .82, 0x77797f, 0, .85, 0, g, LS); caja(.5, .03, .03, 0xd8432c, 0, .95, -.45, g, LS);
    [[-.2, -.3], [.2, -.3], [-.2, .3], [.2, .3]].forEach(([a, b]) => { caja(.03, .42, .03, 0x77797f, a, .05, b, g, LS); cil(.05, .05, .05, 0x232326, a, 0, b, g); }); return g;
  }
  function sombrilla(x, z, c, p, r2 = 1.2) { const g = grupo(x, 0, z, 0, p); cil(.03, .03, 2.3, 0xf4f1ea, 0, 0, 0, g); T.malla(new THREE.ConeGeometry(r2, .45, 8), c, 0, 2.4, 0, g); T.malla(new THREE.ConeGeometry(r2 * .5, .24, 8), 0xf4f1ea, 0, 2.52, 0, g); return g; }

  function tallerMecanico({ x = 0, z = 0, ry = 0, w = 13, d = 10, r = semilla(201), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 4.2, zf = d / 2, LAM = 0x9aa7b0;
    caja(w + 6, .06, d + 8, 0x8f8a82, 0, 0, 2, g, LS); for (let i = 0; i < 6; i++) caja(.5 + r() * .8, .065, .4 + r() * .6, 0x4a4542, (r() - .5) * w, 0, zf + 1 + r() * 3, g, LS); // manchas de aceite
    // nave: muros de block y techo de lámina a un agua con nervaduras
    cuerpo(.25, H, d, 'barda', 0xd3d0c8, 0xd3d0c8, -w / 2, 0, 0, g); cuerpo(.25, H, d, 'barda', 0xd3d0c8, 0xd3d0c8, w / 2, 0, 0, g); caja(w, H + .4, .25, 0xd3d0c8, 0, 0, -d / 2, g, LS);
    const tc = grupo(0, H + .2, 0, 0, g); tc.rotation.x = .07; caja(w + .6, .08, d + 1.2, LAM, 0, 0, .3, tc, LS); for (let a = -w / 2; a <= w / 2; a += .5) caja(.06, .06, d + 1.2, tonoN(LAM, .85), a, .08, .3, tc, LS);
    caja(w + .3, .9, .1, 0xf2c23a, 0, H - .7, zf + .05, g, LS); T.letrero('TALLER MECÁNICO · LLANTERA', w - 1.5, .6, 0, H - .25, zf + .12, 0, g, { fondo: null, color: '#2b2b2e' });
    caja(.3, H, .3, 0x5a5d63, 0, 0, zf - .15, g, LS); caja(w, .2, .3, 0x5a5d63, 0, H - .9, zf - .15, g, LS);
    // bahía 1: coche en el gato con mecánico abajo; bahía 2: coche con cofre abierto
    const b1 = grupo(-w / 4, 0, 0, 0, g); caja(2.8, .05, 5, 0x77797f, 0, 0, 0, b1, LS); [-1, 1].forEach((s) => { caja(.3, 1.2, .3, 0xd8432c, s * 1.2, 0, 0, b1, LS); caja(.25, .08, 1.6, 0xd8432c, s * 1.2, 1.2, 0, b1, LS); });
    T.carro(0, 0, 0, elegir(r, AUTOS), 'sedan', grupo(0, 1.25, 0, 0, b1)); personaMW({ x: .5, z: 2.9, ry: Math.PI, i: 6, atuendo: 9, peinado: 2, pose: 'senala', gorra: true, p: b1 });
    const b2 = grupo(w / 4, 0, .5, 0, g); T.carro(0, 0, 0, elegir(r, AUTOS), 'pickup', b2); const cf = caja(1.8, .06, 1.3, 0x9aa0a6, 0, 1.45, 2.6, b2, LS); cf.rotation.x = -1; personaMW({ x: .9, z: 3.6, ry: Math.PI, i: 2, atuendo: 9, peinado: 5, pose: 'parado', p: b2 });
    caja(.6, .9, .4, 0xd8432c, w / 2 - .8, 0, 2.5, g, LS); for (let k = 0; k < 4; k++) caja(.62, .04, .42, 0x9aa0a6, w / 2 - .8, .2 + k * .2, 2.5, g, LS); // caja de herramientas con cajones
    // fondo: tablero de herramientas, banco de trabajo, compresor, tambos
    caja(3.4, 1.5, .05, 0x8a5a3a, -1.5, 1.1, -d / 2 + .16, g, LS); for (let i = 0; i < 14; i++) caja(.06, .25 + r() * .2, .02, elegir(r, [0x77797f, 0xd8432c, 0x2f6db0, 0xf2c23a]), -3 + (i % 7) * .45, 1.4 + (i / 7 | 0) * .6, -d / 2 + .2, g, LS);
    caja(3, .9, .7, 0x5a5d63, -1.5, 0, -d / 2 + .5, g, LS); caja(3.1, .06, .8, 0x8a5a3a, -1.5, .9, -d / 2 + .5, g, LS);
    T.malla(E.cil(.3, .3, 1.1), 0xd8432c, 2.6, .35, -d / 2 + .6, g, { rz: Math.PI / 2 }); caja(.3, .3, .3, 0x2b2b2e, 2.6, .65, -d / 2 + .6, g, LS);
    [[4.4, 0x2f6db0], [5, 0xd8432c], [4.7, 0x3f8a33]].forEach(([a, c], i) => cil(.28, .28, .9, c, a, 0, -d / 2 + .6 + (i === 2 ? .6 : 0), g));
    // afuera: llantas apiladas, llanta-letrero en poste, coche esperando sin rueda, desarmadora y gato
    [[-w / 2 - 1, zf + 1], [-w / 2 - 1.8, zf + 1.6], [-w / 2 - 1, zf + 2.3], [-w / 2 - 1.9, zf + 3]].forEach(([a, b], i) => pilaLlantas(a, b, 3 + (i * 2) % 5, g));
    for (let i = 0; i < 5; i++) llanta(-w / 2 - .4, 0, zf + 4 + i * .18, g, { acostada: false }).rotation.y = Math.PI / 2 + (r() - .5) * .3;
    const po = grupo(w / 2 + 1.3, 0, zf + 1.5, 0, g); cil(.08, .08, 3.6, 0x5a5d63, 0, 0, 0, po); llanta(0, 3, 0, po, { acostada: false, r2: .6 }); T.letrero('LLANTAS', 1.4, .35, 0, 3.15, .3, 0, po, { fondo: '#f2c23a', color: '#2b2b2e' });
    const ce = grupo(w / 4 + .5, 0, zf + 4.8, Math.PI / 2, g); T.carro(0, 0, 0, elegir(r, AUTOS), 'sedan', ce); caja(.4, .3, .3, 0xd8432c, .9, 0, 1.4, ce, LS); personaMW({ x: 1.6, z: 1.4, ry: -Math.PI / 2, i: 8, atuendo: 9, peinado: 0, pose: 'caja', p: ce });
    return g;
  }

  function plazaComercial({ x = 0, z = 0, ry = 0, r = semilla(211), nom = 'PLAZA DEL SOL', p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), L = 36, D = 11, H = 4.8, MURO = 0xf3e6cc;
    // locales en L: crujía larga al fondo y ala corta a la izquierda, con marquesina y pasillo cubierto
    cuerpo(L, H, D, 'local', MURO, 0xd9cfc0, 0, 0, -12, g); pretil(L, D, H, 0xe9e5dc, grupo(0, 0, -12, 0, g), .6);
    const ala = grupo(-L / 2 + D / 2, 0, -1, 0, g); cuerpo(D, H, 11, 'local', MURO, 0xd9cfc0, 0, 0, 0, ala); pretil(D, 11, H, 0xe9e5dc, ala, .6);
    caja(25, .35, 3, 0xc9553b, 5.5, H - .4, -12 + D / 2 + 1.5, g, LS); for (let a = -6.7; a <= L / 2; a += 4) caja(.3, H - .4, .3, 0xe9e5dc, a, 0, -12 + D / 2 + 2.8, g, LS);
    caja(25, .18, 3.2, 0xdcd2c2, 5.5, 0, -12 + D / 2 + 1.5, g, LS);
    [0xe8513a, 0x2f6db0, 0x3f8a33, 0xe3a13a, 0x7a4fa0, 0x1f9e9a].forEach((c, i) => { const a = -L / 2 + 14 + i * 3.7; if (a > L / 2 - 1) return; caja(3, .6, .1, c, a, H - 1.15, -12 + D / 2 + .06, g, LS); });
    for (let i = 0; i < 6; i++) planta(-L / 2 + 13 + i * 4, -12 + D / 2 + 2.6, g, r, .6, .18);
    // estacionamiento grande con islas arboladas y banquetas
    const e = grupo(8, 0, 6, 0, g); estacionamiento({ x: 0, z: -2.6, w: 28, d: 10.4, r, p: e }); estacionamiento({ x: 0, z: 8.2, w: 28, d: 10.4, r, p: e }); caja(28, .06, 1, 0x6a6b70, 0, 0, 2.8, e, LS);
    [-1, 1].forEach((s) => { caja(28, .2, 1.2, BANQ, 0, 0, s > 0 ? 13.6 : 0 - 8.4, e, LS); }); caja(26, .2, .9, 0x93ad55, 0, 0, 2.8, e, LS);
    for (let a = -12; a <= 12; a += 6) { caja(1.4, .2, 1.4, 0x93ad55, a, 0, 2.8, e, LS); frondoso(a, 2.8, { s: .8, r, p: grupo(0, .2, 0, 0, e) }); }
    [-14.5, 14.5].forEach((a) => { caja(1.2, .2, 20, 0x93ad55, a, 0, 2.8, e, LS); for (let b = -6; b <= 12; b += 6) jacaranda(a, b, { s: .7, r, p: grupo(0, .2, 0, 0, e) }); });
    // tótem de la plaza con anuncios de los locales
    const tt = grupo(-L / 2 + 2, 0, 12, 0, g); caja(2.2, 7.5, .6, MURO, 0, 0, 0, tt, LS); caja(2.4, 1.2, .7, 0xc9553b, 0, 7.5, 0, tt, LS); T.letrero(nom, 2.2, .5, 0, 8.1, .36, 0, tt, { fondo: null, color: '#ffffff' });
    ['FARMACIA', 'PAPELERÍA', 'CÓMPUTO', 'ESTÉTICA', 'CAFÉ'].forEach((t, i) => { caja(2, .7, .62, [0x3f8a33, 0x2f6db0, 0xe8513a, 0xe9a0b4, 0x8a5a3a][i], 0, 6.5 - i * .95, 0, tt, LS); T.letrero(t, 1.8, .4, 0, 6.85 - i * .95, .32, 0, tt, { fondo: null, color: '#ffffff' }); });
    for (let i = 0; i < 7; i++) personaMW({ x: -5 + i * 3.3 + (r() - .5), z: -12 + D / 2 + (i % 2 ? 1 : 2.3), ry: i % 2 ? Math.PI / 2 : -Math.PI / 2, i: (r() * 10) | 0, pose: elegir(r, ['camina', 'camina', 'telefono', 'caja']), p: grupo(0, .18, 0, 0, g) });
    return g;
  }

  function supermercado({ x = 0, z = 0, ry = 0, w = 40, d = 28, c1 = 0xd8432c, c2 = 0xf2c23a, nom = 'SUPERMERCADO', r = semilla(221), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 8, zf = d / 2, LAM = 0xc9ced2;
    cuerpo(w, H, d, 'barda', 0xece6da, LAM, 0, 0, 0, g); for (let a = -w / 2 + 1; a < w / 2; a += 1.2) caja(.12, .08, d - .4, tonoN(LAM, .85), a, H, 0, g, LS);
    [-12, -4, 4, 12].forEach((a) => { cil(.5, .5, .5, 0x9aa0a6, a, H, -4, g); cil(.55, .4, .3, 0x77797f, a, H + .5, -4, g); }); caja(4, 1.4, 2.5, 0xd6d1c6, 14, H, 6, g, LS); caja(4, 1.4, 2.5, 0xd6d1c6, -14, H, 6, g, LS);
    // pórtico de color al frente con letrero grande y entrada de vidrio
    caja(22, 3.2, 1.2, c1, -4, H - 1.8, zf + .6, g, LS); caja(22.2, .35, 1.3, c2, -4, H - 2.1, zf + .6, g, LS); T.letrero(nom, 16, 1.6, -4, H - .2, zf + 1.22, 0, g, { fondo: null, color: '#ffffff' });
    caja(14, .3, 4, 0xe9e5dc, -4, 4, zf + 2, g, LS); [-10.5, 2.5].forEach((a) => caja(.5, 4, .5, c1, a, 0, zf + 3.6, g, LS));
    caja(12, 3.6, .06, 0x5a7f98, -4, .2, zf + .02, g, { liso: true, vidrio: true }); for (let a = -10; a <= 2; a += 2) caja(.08, 3.7, .08, 0x5a5d63, a, .2, zf + .06, g, LS);
    caja(16, .2, 5, 0xdcd2c2, -4, 0, zf + 2.5, g, LS);
    [['Frutas y verduras', -16, 0x3f8a33], ['Panadería', 7, 0xe3a13a], ['Farmacia', 12, 0x2f6db0]].forEach(([t, a, c]) => { caja(4.4, .8, .1, c, a, 4.2, zf + .05, g, LS); T.letrero(t, 4, .5, a, 4.6, zf + .12, 0, g, { fondo: null, color: '#ffffff' }); });
    // carritos: corral techado y clientes empujando
    const cr = grupo(6, .2, zf + 3, 0, g); caja(4.2, .06, 2, 0xd9cfc0, 0, 0, 0, cr, LS); [-1, 1].forEach((s) => caja(4.2, .9, .05, 0x9aa0a6, 0, 0, s * .9, cr, LS)); for (let i = 0; i < 6; i++) carrito(-1.6 + i * .55, 0, -Math.PI / 2, cr);
    [[-8, zf + 5, .3], [-2, zf + 8, 2.8], [3, zf + 11, -.4]].forEach(([a, b, q], i) => { const u = grupo(a, 0, b, q, g); carrito(0, .7, 0, u); personaMW({ x: 0, z: -.05, ry: 0, i: 3 + i * 2, pose: 'camina', p: u }); });
    // estacionamiento al frente y andén de carga al costado con camión
    estacionamiento({ x: -4, z: zf + 13, w: 34, d: 12, r, p: g }); caja(34, .06, 1.6, 0x6a6b70, -4, 0, zf + 6.2, g, LS);
    caja(3, 1.2, 12, 0xb9b4aa, w / 2 + 1.5, 0, -4, g, LS); for (let i = 0; i < 3; i++) { caja(.06, 3.4, 3, 0x5a5d63, w / 2 + .03, 0, -8 + i * 4, g, LS); for (let k = 0; k < 8; k++) caja(.07, .03, 3, 0x4a4c52, w / 2 + .05, .3 + k * .4, -8 + i * 4, g, LS); }
    T.camioneta(w / 2 + 6, -4, -Math.PI / 2, 0xf4f1ea, c1, 'Abasto', g);
    return g;
  }

  function restauranteTerraza({ x = 0, z = 0, ry = 0, w = 12, d = 8, muro = 0xe9b98d, nom = 'Restaurante', r = semilla(231), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 3.6, zf = d / 2, LONAS = [0xd8432c, 0x3f8a33, 0xf2c23a, 0x2f6db0];
    caja(w + 2, .16, d + 9, BANQ, 0, 0, 3.5, g, LS);
    cuerpo(w, H, d, 'casa', muro, 0xc9553b, 0, .16, 0, g); pretil(w, d, H + .16, tonoN(muro, .92), g, .5);
    caja(w - 2, 2.4, .06, 0x5a7f98, -.5, .3, zf + .01, g, LS); for (let a = -w / 2 + 1; a <= w / 2 - 2; a += 2) caja(.1, 2.5, .1, 0x7a4a2e, a, .25, zf + .05, g, LS); caja(1, 2.3, .05, 0x7a4a2e, w / 2 - .8, .16, zf + .02, g, LS);
    caja(w + .2, .7, .1, 0x7a4a2e, 0, H - .5, zf + .05, g, LS); T.letrero(nom, 5, .55, 0, H - .15, zf + .12, 0, g, { fondo: null, color: '#f4f1ea' });
    caja(2.4, 1.2, 1.6, 0xd6d1c6, 3, H + .16, -1.5, g, LS); cil(.25, .25, 1.6, 0x9aa0a6, 3.8, H + 1.36, -1.5, g); // campana de la cocina
    // terraza de duela con barandal de madera, pérgola, sombrillas y comensales
    const t = grupo(0, .16, zf + 4, 0, g); caja(w, .2, 7, 0xb07a4a, 0, 0, 0, t, LS); for (let a = -w / 2 + .3; a < w / 2; a += .3) caja(.02, .205, 7, 0x8a5a3a, a, 0, 0, t, LS);
    caja(w, .08, .08, 0x7a4a2e, 0, 1.1, 3.45, t, LS); for (let a = -w / 2; a <= w / 2; a += .35) if (Math.abs(a) > .9) caja(.06, .9, .06, 0x7a4a2e, a, .2, 3.45, t, LS);
    [-1, 1].forEach((s) => { caja(.08, .08, 7, 0x7a4a2e, s * w / 2, 1.1, 0, t, LS); for (let b = -3.5; b <= 3.5; b += .35) caja(.06, .9, .06, 0x7a4a2e, s * w / 2, .2, b, t, LS); });
    [-1, 1].forEach((s) => { caja(.15, 2.9, .15, 0x7a4a2e, s * (w / 2 - .2), .2, 3.2, t, LS); }); for (let a = -w / 2; a <= w / 2; a += .6) caja(.08, .12, 7, 0x8a5a3a, a, 3, 0, t, LS); caja(w, .15, .15, 0x7a4a2e, 0, 2.95, 3.2, t, LS);
    [[-3.5, -1.5], [0, -1.5], [3.5, -1.5], [-3.5, 1.8], [3.5, 1.8]].forEach(([a, b], i) => {
      mesaRedonda(a, b, t, .55, .74, 0xf4efe4); sillaSimple(a - .8, b, -Math.PI / 2, 0x8a5a3a, t); sillaSimple(a + .8, b, Math.PI / 2, 0x8a5a3a, t);
      if (i !== 1) sombrilla(a, b, LONAS[i % LONAS.length], t);
      if (r() < .8) personaMW({ x: a - .8, z: b, ry: Math.PI / 2, i: (i * 3) % 10, pose: 'sentado', p: t }); if (r() < .6) personaMW({ x: a + .8, z: b, ry: -Math.PI / 2, i: (i * 3 + 4) % 10, pose: 'sentado', p: t });
      cil(.12, .1, .02, 0xf4f1ea, a, .76, b + .2, t); cil(.04, .04, .16, 0x9cc3da, a + .2, .76, b - .1, t);
    });
    personaMW({ x: 1.7, z: .2, ry: Math.PI, i: 7, atuendo: 1, peinado: 4, pose: 'caja', p: t }); // mesero con charola
    const pz = grupo(1.6, 0, 3.8, -.3, t); [-1, 1].forEach((s) => { const pt = caja(.05, 1.2, .05, 0x8a5a3a, s * .3, 0, 0, pz, LS); pt.rotation.z = s * -.15; }); caja(.7, .9, .04, 0x2b2d33, 0, .5, .05, pz, LS); T.letrero('MENÚ DEL DÍA', .6, .2, 0, 1.25, .08, 0, pz, { fondo: null, color: '#f4f1ea' });
    [-w / 2 + .5, w / 2 - .5].forEach((a) => planta(a, 3.2, t, r, .9, .2));
    return g;
  }

  function motel({ x = 0, z = 0, ry = 0, n = 7, nom = 'HOTEL', r = semilla(241), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), cw = 4.2, L = n * cw, D = 8, H = 3, PAT = 9, MURO = 0xf2d3cb, CORT = [0x7a2f4a, 0x2f4a7a, 0x3f6a3a];
    caja(L + 4, .06, D + PAT + 4, 0x6a6b70, 0, 0, PAT / 2, g, LS);
    // crujía de cuartos con cochera propia y cortina (unas abiertas, otras cerradas con coche adentro)
    cuerpo(L, H, D, 'barda', MURO, 0xd9cfc0, 0, 0, 0, g); cuerpo(L, H, D - 3, 'casa', MURO, 0xc9553b, 0, H, -1.5, g); pretil(L, D - 3, 2 * H, tonoN(MURO, .9), grupo(0, 0, -1.5, 0, g), .5);
    for (let i = 0; i < n; i++) {
      const a = -L / 2 + cw * (i + .5), ocupado = r() < .55;
      caja(cw - 1.2, 2.5, .05, 0x2e2a26, a - .4, 0, D / 2 + .01, g, LS); caja(.8, 2.1, .05, 0x7a4a2e, a + cw / 2 - .7, 0, D / 2 + .02, g, LS);
      T.letrero(String(101 + i), .5, .28, a + cw / 2 - .7, 2.3, D / 2 + .06, 0, g, { fondo: '#f4f1ea', color: '#3a3330' });
      const ct = caja(cw - 1.2, ocupado ? 2.4 : .6, .05, CORT[i % CORT.length], a - .4, ocupado ? .1 : 1.9, D / 2 + .3, g, LS); ct.userData.cortina = true;
      caja(cw - 1, .1, .1, 0x5a5d63, a - .4, 2.5, D / 2 + .3, g, LS); caja(.15, H, .15, 0xe9e5dc, a + cw / 2, 0, D / 2 + .08, g, LS);
      if (!ocupado && r() < .4) caja(cw - 1.6, .02, 4, 0x77797f, a - .4, 0, D / 2 + 2, g, LS); if (ocupado) T.carro(a - .4, D / 2 - 2, Math.PI, elegir(r, AUTOS), 'sedan', g);
      caja(.8, .45, .5, 0xe9e5dc, a + 1, 2 * H, -2, g, LS);
    }
    for (let i = 0; i < n; i++) caja(1.2, 1, .04, 0x5a7f98, -L / 2 + cw * (i + .5), H + .9, D / 2 - 3 + .01, g, LS);
    // barda perimetral alta con acceso, caseta y letrero en poste
    const zb = D / 2 + PAT; [-1, 1].forEach((s) => { caja(.3, 3, PAT, MURO, s * (L / 2 + .15), 0, D / 2 + PAT / 2, g, LS); caja((L - 7) / 2, 3, .3, MURO, s * (L / 2 - (L - 7) / 4), 0, zb, g, LS); });
    caja(7, .5, .4, 0xc9553b, 0, 3.6, zb, g, LS); [-1, 1].forEach((s) => caja(.5, 4, .5, MURO, s * 3.5, 0, zb, g, LS)); caja(6.8, .6, .05, 0x4a3a3a, 0, 2.6, zb, g, LS);
    T.letrero('ENTRADA', 2, .35, 0, 3.15, zb + .22, 0, g, { fondo: null, color: '#ffffff' });
    const cs = grupo(L / 2 - 2, 0, zb - 1.8, 0, g); caja(2.4, 2.6, 2, 0xf4f1ea, 0, 0, 0, cs, LS); caja(2.6, .15, 2.2, 0xc9553b, 0, 2.6, 0, cs, LS); caja(1.6, .9, .05, 0x5a7f98, 0, 1.2, 1.01, cs, LS); caja(.05, .9, 1.4, 0x5a7f98, -1.21, 1.2, 0, cs, LS);
    personaMW({ x: -.3, z: 0, ry: -Math.PI / 2, i: 6, atuendo: 9, peinado: 1, pose: 'parado', p: cs });
    const po = grupo(-L / 2 + 2, 0, zb + 2.5, 0, g); cil(.18, .18, 8, 0x5a5d63, 0, 0, 0, po); caja(4, 1.8, .4, 0xe25a8a, 0, 8, 0, po, LS); T.letrero(nom, 3.6, .9, 0, 9.2, .21, 0, po, { fondo: null, color: '#ffffff' }); T.letrero('HABITACIONES · TV · WIFI', 3.6, .4, 0, 8.4, .21, 0, po, { fondo: null, color: '#fff3b0' });
    for (let i = 0; i < 4; i++) frondoso(-L / 2 + 3 + i * (L - 6) / 3, zb + 1.3, { s: .7, r, p: g });
    T.carro(1.5, zb - 3.5, Math.PI * .1, elegir(r, AUTOS), 'sedan', g);
    return g;
  }

  // ── Industria y logística ────────────────────────────────────────────────────────────────────────────────
  function hastial(base, alto, x, y, z, ry, c, p) { const sh = new THREE.Shape(); sh.moveTo(-base / 2, 0); sh.lineTo(base / 2, 0); sh.lineTo(0, alto); sh.closePath(); const m = T.malla(new THREE.ShapeGeometry(sh), c, x, y, z, p, { ry }); m.material = m.material.clone(); m.material.side = THREE.DoubleSide; return m; }
  function triangulo(pts, x, y, z, ry, c, p) { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(([a, b]) => sh.lineTo(a, b)); sh.closePath(); const m = T.malla(new THREE.ShapeGeometry(sh), c, x, y, z, p, { ry }); m.material = m.material.clone(); m.material.side = THREE.DoubleSide; return m; }
  // muro de lámina con nervaduras verticales sobre un rodapié de block (lado a lo largo de x, frente hacia +z)
  function muroLamina(L, H, x, z, ry, c, p, { block = 1.5, paso = .6 } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(L, block, .3, 0xb9b4aa, 0, 0, 0, g, LS); for (let y = .2; y < block; y += .2) caja(L + .01, .015, .31, 0xa9a49a, 0, y, 0, g, { liso: true, crudo: true });
    caja(L, H - block, .12, c, 0, block, -.05, g, LS); for (let a = -L / 2 + paso / 2; a < L / 2; a += paso) caja(.08, H - block, .05, tonoN(c, .86), a, block, .03, g, LS); return g;
  }
  function cortinaAnden(x, z, ry, p, n = 1) {
    const g = grupo(x, 0, z, ry, p); caja(3.4, 3.6, .25, 0x2b2b2e, 0, 1.1, .1, g, LS); caja(2.8, 3, .05, 0xc9ced2, 0, 1.3, .25, g, LS); for (let k = 0; k < 10; k++) caja(2.8, .03, .06, 0xa9aeb2, 0, 1.4 + k * .3, .27, g, LS);
    caja(3, 1.1, 1.6, 0x77797f, 0, 0, .9, g, LS); caja(3, .08, 1.6, 0xf2c23a, 0, 1.1, .9, g, LS); [-1, 1].forEach((s) => caja(.25, .35, .2, 0x2b2b2e, s * 1.1, .7, 1.75, g, LS));
    T.letrero(String(n), .5, .5, 0, 4.4, .25, 0, g, { fondo: '#f2c23a', color: '#2b2b2e' }); caja(.3, .3, .2, 0x3f8a33, 1.9, 2.8, .2, g, LS); return g;
  }
  function eolico(x, y, z, p) { const g = grupo(x, y, z, 0, p); cil(.2, .2, .35, 0x9aa0a6, 0, 0, 0, g); esf(.32, 0xc9ced2, 0, .55, 0, g); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; caja(.04, .5, .04, 0x8f949a, Math.cos(a) * .3, .32, Math.sin(a) * .3, g, LS); } return g; }
  const NAVES = { chica: [20, 14, 7, 1], mediana: [36, 24, 9, 3], grande: [60, 36, 11, 6] };
  function naveIndustrial({ x = 0, z = 0, ry = 0, tam = 'mediana', c = 0xdfe3e6, nom = 'NAVE 3', r = semilla(251), p = raiz } = {}) {
    const [w, d, H, nA] = NAVES[tam] ?? NAVES.mediana, g = grupo(x, 0, z, ry, p), th = .1, sube = d / 2 * Math.tan(th), TECHO = 0xc9ced2;
    caja(w + 10, .06, d + 24, 0xb9b4aa, 0, 0, 4, g, LS);
    muroLamina(w, H, 0, d / 2, 0, c, g); muroLamina(w, H, 0, -d / 2, Math.PI, c, g); muroLamina(d, H, w / 2, 0, Math.PI / 2, c, g); muroLamina(d, H, -w / 2, 0, -Math.PI / 2, c, g);
    [-1, 1].forEach((s) => { hastial(d, sube, s * w / 2, H, 0, s * Math.PI / 2, c, g); });
    // techo a dos aguas con nervaduras, cumbrera, canalones y bajantes
    [-1, 1].forEach((s) => {
      const pl = grupo(0, H + sube / 2, s * d / 4, 0, g); pl.rotation.x = s * th; const L2 = d / 2 / Math.cos(th) + .5;
      caja(w + .8, .08, L2, TECHO, 0, 0, 0, pl, LS); for (let a = -w / 2; a <= w / 2; a += .9) caja(.07, .07, L2, tonoN(TECHO, .85), a, .08, 0, pl, LS);
      for (let a = -w / 2 + 3; a < w / 2 - 2; a += 6) caja(1.2, .02, L2 * .6, 0xe9f4f8, a, .09, 0, pl, LS); // láminas traslúcidas
      caja(w + .8, .25, .3, 0x8f949a, 0, H - .2, s * (d / 2 + .35), g, LS); for (let a = -w / 2 + .3; a <= w / 2; a += Math.max(6, w / 5)) caja(.15, H - .2, .15, 0x8f949a, a, 0, s * (d / 2 + .3), g, LS);
    });
    caja(w + .8, .2, .5, tonoN(TECHO, .8), 0, H + sube, 0, g, LS); for (let a = -w / 2 + 2; a < w / 2 - 1; a += 4) eolico(a, H + sube + .1, 0, g);
    // andenes con cortina, letrero y puerta de personal
    for (let i = 0; i < nA; i++) cortinaAnden(-w / 2 + (w / (nA + 1)) * (i + 1), d / 2 + .1, 0, g, i + 1);
    T.letrero(nom, Math.min(10, w / 3), 1.1, w / 2 - Math.min(10, w / 3) / 2 - 1, H - 1, d / 2 + .1, 0, g, { fondo: '#2f6db0', color: '#ffffff' });
    caja(1, 2.2, .05, 0x5a7f98, -w / 2 + 1.5, 0, d / 2 + .1, g, LS); caja(1.6, .1, 1, 0x8f949a, -w / 2 + 1.5, 2.4, d / 2 + .5, g, LS);
    // oficina adosada en las medianas y grandes; patio con cajones de autos y tráiler
    if (tam !== 'chica') { const of = grupo(-w / 2 - 4, 0, d / 2 - 5, 0, g); cuerpo(8, 7, 10, 'oficina', 0xf4f1ea, 0xd9cfc0, 0, 0, 0, of, 2); pretil(8, 10, 7, 0xe9e5dc, of, .5); caja(3, .15, 2, 0x5a5d63, 0, 3, 5.9, of, LS); }
    for (let i = 0; i < Math.min(4, nA + 1); i++) T.carro(w / 2 - 2 - i * 2.8, d / 2 + 14, 0, elegir(r, AUTOS), 'sedan', g);
    if (tam !== 'chica') T.trailer(-w / 2 + (w / (nA + 1)), d / 2 + 10.5, 0, 'liso', g); else T.camioneta(-w / 2 + 10, d / 2 + 4, Math.PI, 0xf4f1ea, 0x2f6db0, 'Carga', g);
    personaMW({ x: w / 2 - 4, z: d / 2 + 3, ry: Math.PI, i: 4, atuendo: 9, pose: 'caja', p: g });
    return g;
  }

  function naveDientes({ x = 0, z = 0, ry = 0, w = 30, n = 6, c = 0xe9e3d6, r = semilla(261), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), paso = 4.5, d = n * paso, H = 7, alto = 2, th = Math.atan(alto / paso), TECHO = 0xb94a35;
    caja(w + 8, .06, d + 14, 0xb9b4aa, 0, 0, 3, g, LS);
    muroLamina(w, H, 0, d / 2, 0, c, g, { paso: 1 }); muroLamina(w, H, 0, -d / 2, Math.PI, c, g, { paso: 1 }); muroLamina(d, H, w / 2, 0, Math.PI / 2, c, g, { paso: 1 }); muroLamina(d, H, -w / 2, 0, -Math.PI / 2, c, g, { paso: 1 });
    for (let i = 0; i < n; i++) {
      const z0 = -d / 2 + i * paso, L2 = Math.hypot(paso, alto);
      // vidrio vertical hacia el norte (−z) y faldón de teja/lámina bajando hacia +z
      caja(w, alto, .06, 0x9cc3da, 0, H, z0 + .03, g, { liso: true, vidrio: true }); for (let a = -w / 2; a <= w / 2; a += 1.5) caja(.08, alto, .1, 0x5a5d63, a, H, z0 + .05, g, LS);
      const pl = grupo(0, H + alto / 2, z0 + paso / 2, 0, g); pl.rotation.x = th; caja(w + .4, .1, L2 + .1, TECHO, 0, 0, 0, pl, LS); for (let a = -w / 2; a <= w / 2; a += .7) caja(.06, .06, L2 + .1, tonoN(TECHO, .85), a, .1, 0, pl, LS);
      [-1, 1].forEach((s) => triangulo([[-paso / 2, 0], [paso / 2, 0], [-paso / 2, alto]].map(([a, b]) => [s > 0 ? -a : a, b]), s * (w / 2 + .01), H, z0 + paso / 2, s * Math.PI / 2, c, g));
    }
    for (let i = 0; i < 3; i++) cortinaAnden(-w / 2 + w / 4 * (i + 1), d / 2 + .1, 0, g, i + 1);
    T.letrero('TALLERES', 6, 1, w / 2 - 4, H - .9, d / 2 + .1, 0, g, { fondo: '#3a3330', color: '#f4f1ea' });
    const ch = grupo(w / 2 - 2.5, 0, -d / 2 + 2.5, 0, g); cil(.7, .8, H + 9, 0xb24a2f, 0, 0, 0, ch); for (let k = 2; k < H + 8; k += 2.5) cil(.85, .85, .2, 0x8f949a, 0, k, 0, ch); cil(.75, .75, .3, 0x3a3330, 0, H + 9, 0, ch); // chimenea de ladrillo
    T.camioneta(0, d / 2 + 6, Math.PI * .9, 0xf4f1ea, 0x3f8a33, 'Carga', g); personaMW({ x: -4, z: d / 2 + 2, ry: 0, i: 2, atuendo: 9, pose: 'camina', p: g });
    return g;
  }

  function cajaSeca(x, z, ry, p, c = 0xf6f3ec) {
    const g = grupo(x, 0, z, ry, p); caja(2.6, 2.8, 15.5, c, 0, 1.25, 0, g, LS); caja(2.45, .25, 15.5, 0x3a3c42, 0, 1, 0, g, LS); for (let a = -7.5; a <= 7.5; a += 1) caja(2.63, 2.7, .05, tonoN(c, .95), 0, 1.3, a, g, LS);
    caja(2.4, 2.6, .05, tonoN(c, .9), 0, 1.3, -7.78, g, LS); caja(.04, 2.6, .07, 0x5a5d63, 0, 1.3, -7.8, g, LS); [-1, 1].forEach((s) => { caja(.05, 2.4, .06, 0x77797f, s * .6, 1.35, -7.8, g, LS); caja(.35, .12, .05, 0xe0563f, s * 1, .9, -7.8, g, LS); });
    [-5.6, -6.8].forEach((b) => [-1.1, 1.1].forEach((a) => T.malla(E.cil(.52, .52, .4), 0x232326, a, .52, b, g, { rz: Math.PI / 2 })));
    [-1, 1].forEach((s) => { caja(.12, 1, .12, 0x5a5d63, s * .9, 0, 4.5, g, LS); caja(.35, .06, .35, 0x5a5d63, s * .9, 0, 4.5, g, LS); }); return g;
  }
  function patioManiobras({ x = 0, z = 0, ry = 0, n = 7, r = semilla(271), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), L = n * 4 + 4, D = 40;
    caja(L, .06, D, 0xb9b4aa, 0, 0, 0, g, LS); for (let a = -L / 2; a <= L / 2; a += 6) caja(.04, .065, D, 0xa9a49a, a, 0, 0, g, { liso: true, crudo: true });
    caja(L, .065, .15, 0xf2c23a, 0, 0, -D / 2 + 18, g, { liso: true, crudo: true });
    for (let i = 0; i <= n; i++) caja(.15, .065, 17, 0xf4f1ea, -L / 2 + 2 + i * 4, 0, -D / 2 + 9, g, { liso: true, crudo: true });
    const CAJAS = [0xf6f3ec, 0xf6f3ec, 0xc9ced2, 0x2f6db0, 0xd8432c, 0xf6f3ec];
    for (let i = 0; i < n; i++) { caja(2, .15, .3, 0xf2c23a, -L / 2 + 4 + i * 4, 0, -D / 2 + .8, g, LS); if (r() < .8) cajaSeca(-L / 2 + 4 + i * 4, -D / 2 + 9.3, Math.PI, g, elegir(r, CAJAS)); }
    T.trailer(-4, 6, Math.PI / 2 + .35, 'liso', g); T.trailer(8, 13, -Math.PI / 2, 'liso', g);
    personaMW({ x: 1, z: 2.5, ry: Math.PI, i: 3, atuendo: 9, pose: 'senala', gorra: true, p: g });
    // luminarias, caseta de vigilancia, barda con portón y topes
    for (let a = -L / 2 + 3; a < L / 2; a += 12) { const l = grupo(a, 0, -1, 0, g); cil(.12, .12, 10, 0x8f949a, 0, 0, 0, l); caja(1.6, .15, .5, 0x5a5d63, 0, 10, 0, l, LS); caja(1.4, .02, .4, 0xfff6d6, 0, 9.98, 0, l, LS); }
    const cs = grupo(L / 2 - 3, 0, D / 2 - 3, 0, g); caja(2.2, 2.6, 2.2, 0xf4f1ea, 0, 0, 0, cs, LS); caja(2.5, .15, 2.5, 0x2f6db0, 0, 2.6, 0, cs, LS); caja(1.6, .9, .05, 0x5a7f98, 0, 1.2, 1.11, cs, LS); caja(.05, .9, 1.6, 0x5a7f98, -1.11, 1.2, 0, cs, LS);
    personaMW({ x: .2, z: 0, ry: -Math.PI / 2, i: 6, atuendo: 9, pose: 'parado', p: cs });
    const pl = grupo(L / 2 - 8, 0, D / 2 - 1.5, 0, g); caja(.4, 1, .4, 0xf2c23a, 3.5, 0, 0, pl, LS); caja(7, .12, .12, 0xf4f1ea, 0, .95, 0, pl, LS); for (let a = -3; a < 3.5; a += 1) caja(.5, .13, .13, 0xd8432c, a, .95, 0, pl, LS);
    for (let i = 0; i < 3; i++) caja(4, .12, .4, 0xf2c23a, L / 2 - 8, 0, D / 2 - 4 - i * 6, g, LS);
    return g;
  }

  function basculaCamiones({ x = 0, z = 0, ry = 0, r = semilla(281), p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), L = 20;
    caja(14, .06, L + 30, 0xb9b4aa, 0, 0, 6, g, LS);
    // plataforma de acero con rampas, marco y bolardos
    caja(3.6, .3, L, 0x8f949a, 0, 0, 0, g, LS); for (let b = -L / 2 + 1; b < L / 2; b += 2) caja(3.62, .31, .06, 0x5a5d63, 0, 0, b, g, LS); [-1, 1].forEach((s) => { const rp = caja(3.6, .1, 2.2, 0x9a9690, 0, 0, s * (L / 2 + 1), g, LS); rp.rotation.x = s * .13; caja(.12, .32, L, 0xf2c23a, s * 1.86, 0, 0, g, LS); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cil(.15, .15, 1, 0xf2c23a, a * 2.4, 0, b * (L / 2 - .5), g));
    T.trailer(0, 1.5, Math.PI, 'liso', grupo(0, .3, 0, 0, g));
    // caseta elevada con ventanal, pantalla con el peso, semáforo y pluma
    const cs = grupo(5.2, 0, 0, 0, g); caja(3, 1, 3.4, 0xb9b4aa, 0, 0, 0, cs, LS); caja(3, 2.6, 3.4, 0xf4f1ea, 0, 1, 0, cs, LS); caja(3.4, .2, 3.8, 0x2f6db0, 0, 3.6, 0, cs, LS); caja(.05, 1.2, 2.6, 0x5a7f98, -1.51, 2, 0, cs, LS); caja(.8, 1, .05, 0x5a7f98, .5, 2.1, 1.71, cs, LS);
    for (let k = 0; k < 4; k++) caja(.3, .25, 1, 0x8f949a, 1.9 + (3 - k) * .3, k * .25, 1, cs, LS); caja(.04, 1.8, .8, 0x5a5d63, 1.52, 1, 1, cs, LS); personaMW({ x: .2, z: 0, ry: -Math.PI / 2, i: 5, atuendo: 9, pose: 'sentado', p: grupo(0, 1, 0, 0, cs) }); caja(.6, .45, .5, 0x8f949a, -.6, 1.72, 0, cs, LS);
    const pn = grupo(3, 0, -L / 2 + 1, 0, g); cil(.1, .1, 3.5, 0x5a5d63, 0, 0, 0, pn); caja(2.2, .8, .2, 0x2b2b2e, 0, 3.5, 0, pn, LS); T.letrero('38,420 kg', 2, .6, 0, 3.9, .11, 0, pn, { fondo: null, color: '#ff5a3a' });
    const sm = grupo(-2.4, 0, -L / 2 - .5, 0, g); cil(.08, .08, 3, 0x5a5d63, 0, 0, 0, sm); caja(.4, 1, .35, 0x2b2b2e, 0, 3, 0, sm, LS); esf(.12, 0xd8432c, 0, 3.75, .18, sm); esf(.12, 0x3f8a33, 0, 3.3, .18, sm);
    const pm = grupo(-2.6, 0, L / 2 + 2.6, 0, g); caja(.45, 1, .45, 0xf2c23a, 0, 0, 0, pm, LS); for (let a = 0; a < 3.6; a += .6) caja(.6, .12, .12, a / .6 % 2 ? 0xf4f1ea : 0xd8432c, a + .5, .95, 0, pm, LS);
    T.trailer(0, L / 2 + 10, Math.PI, 'liso', g);
    return g;
  }

  function tanqueElevado({ x = 0, z = 0, ry = 0, alto = 18, c1 = 0xf4f1ea, c2 = 0x2f6db0, nom = 'AGUA', p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), R = 3.2, A = 2.6, BAS = 4.2, TOP = 2.6;
    caja(11, .06, 11, 0x93ad55, 0, 0, 0, g, LS);
    // cuatro patas inclinadas con riostras en X y anillos
    const pata = (s, t) => { const dx = (BAS - TOP) * s, dz = (BAS - TOP) * t, Lp = Math.hypot(alto, Math.hypot(dx, dz)); const m = caja(.35, Lp, .35, 0x8f949a, s * (BAS + TOP) / 2, alto / 2 - Lp / 2, t * (BAS + TOP) / 2, g, LS); m.rotation.z = Math.atan2(dx, alto); m.rotation.x = -Math.atan2(dz, alto); caja(.8, .3, .8, 0xb9b4aa, s * BAS, 0, t * BAS, g, LS); };
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => pata(s, t));
    for (let k = 1; k < 4; k++) { const y = alto * k / 4, a = BAS - (BAS - TOP) * k / 4; [[0, a, 2 * a, .2], [a, 0, .2, 2 * a], [0, -a, 2 * a, .2], [-a, 0, .2, 2 * a]].forEach(([px, pz, lx, lz]) => caja(lx, .2, lz, 0x8f949a, px, y, pz, g, LS));
      [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([u, v]) => { const y0 = alto * (k - 1) / 4, a0 = BAS - (BAS - TOP) * (k - 1) / 4, aa = (a + a0) / 2, Lx = Math.hypot(2 * aa, alto / 4); [-1, 1].forEach((q) => { const br = caja(.08, Lx, .08, 0x77797f, u * aa, y0 + alto / 8 - Lx / 2, v * aa, g, LS); if (u) br.rotation.x = q * Math.atan2(2 * aa, alto / 4); else br.rotation.z = q * Math.atan2(2 * aa, alto / 4); }); }); }
    // tanque con franjas, techo cónico, barandal y escalera
    cil(R + .7, R + .7, .3, 0x8f949a, 0, alto, 0, g);
    cil(R, R, A, c1, 0, alto + .3, 0, g); cil(R + .02, R + .02, .5, c2, 0, alto + .9, 0, g); cil(R + .02, R + .02, .2, c2, 0, alto + 1.6, 0, g);
    T.malla(new THREE.ConeGeometry(R + .15, 1.2, 24), c2, 0, alto + .3 + A + .6, 0, g); cil(.3, .3, .5, 0x8f949a, 0, alto + A + 1.5, 0, g);
    T.malla(new THREE.TorusGeometry(R + .6, .04, 4, 32), 0x5a5d63, 0, alto + 1.4, 0, g, { rx: Math.PI / 2 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; caja(.04, 1.1, .04, 0x5a5d63, Math.cos(a) * (R + .6), alto + .3, Math.sin(a) * (R + .6), g, LS); }
    T.letrero(nom, 3, .8, 0, alto + 1.25, R + .05, 0, g, { fondo: null, color: '#2f6db0' });
    escaleraMarina(0, 0, R + .75, 0, alto + .3, g);
    cil(.25, .25, alto, 0x5a7f98, .9, 0, 0, g); // tubo de bajada
    const cb = grupo(-3.5, 0, 3.5, 0, g); caja(2.2, 2.2, 2.2, 0xf4f1ea, 0, 0, 0, cb, LS); caja(2.4, .15, 2.4, c2, 0, 2.2, 0, cb, LS); caja(.9, 1.9, .04, 0x5a5d63, 0, 0, 1.11, cb, LS);
    for (let i = 0; i < 5; i++) caja(.04, 2, .04, 0x5a5d63, -5 + i * 2.5, 0, 5.4, g, LS); for (let k = 0; k < 3; k++) caja(10, .03, .03, 0x5a5d63, 0, .5 + k * .6, 5.4, g, { liso: true, crudo: true });
    return g;
  }

  // ── Energía: celosía de acero, torres de alta tensión con cables colgando y subestación ─────────────────────
  // celosia: 4 patas que se angostan de `bas` a `top` (medias anchuras) con anillos y riostras en X en las 4 caras.
  function celosia(g, alto, bas, top, n = 5, c = 0x9aa0a6, gr = .22) {
    const at = (y) => bas - (bas - top) * y / alto;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => { const dx = (bas - top) * s, dz = (bas - top) * t, Lp = Math.hypot(alto, Math.hypot(dx, dz)); const m = caja(gr, Lp, gr, c, s * (bas + top) / 2, alto / 2 - Lp / 2, t * (bas + top) / 2, g, LS); m.rotation.z = Math.atan2(dx, alto); m.rotation.x = -Math.atan2(dz, alto); caja(gr * 3, .4, gr * 3, 0xb9b4aa, s * bas, 0, t * bas, g, LS); });
    for (let k = 1; k <= n; k++) { const y = alto * k / n, a = at(y), y0 = alto * (k - 1) / n, aa = (a + at(y0)) / 2, h = alto / n, Lx = Math.hypot(2 * aa, h), ang = Math.atan2(2 * aa, h);
      [[0, a, 2 * a, .12], [a, 0, .12, 2 * a], [0, -a, 2 * a, .12], [-a, 0, .12, 2 * a]].forEach(([px, pz, lx, lz]) => caja(lx, .12, lz, c, px, y, pz, g, LS));
      [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([u, v]) => [-1, 1].forEach((q) => { const br = caja(.06, Lx, .06, tonoN(c, .85), u * aa, y0 + h / 2 - Lx / 2, v * aa, g, LS); if (u) br.rotation.x = q * ang; else br.rotation.z = q * ang; })); }
  }
  function aislador(x, y, z, p, n = 5) { const g = grupo(x, y, z, 0, p); for (let i = 0; i < n; i++) cil(.16, .16, .07, 0x6f8fa8, 0, -i * .17 - .17, 0, g); cil(.03, .03, n * .17 + .1, 0x5a5d63, 0, -n * .17 - .1, 0, g); return g; }
  // Torre de alta tensión: celosía + 3 crucetas (circuito a cada lado) + punta para el hilo de guarda.
  // Devuelve el grupo con `userData.puntos`: los 7 puntos (locales) de donde cuelgan los cables.
  function torreAltaTension({ x = 0, z = 0, ry = 0, alto = 24, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), bas = 2.4, top = .7, cuerpo = alto * .9;
    celosia(g, cuerpo, bas, top, 7);
    const cp = grupo(0, cuerpo, 0, 0, g); celosia(cp, alto - cuerpo + .2, top, .12, 2);
    const puntos = [[0, alto + .2, 0]];
    [[.66, 3.6], [.76, 4.4], [.86, 3.6]].forEach(([f, L]) => { const y = alto * f; caja(2 * L, .25, .5, 0x9aa0a6, 0, y, 0, g, LS);
      [-1, 1].forEach((s) => { const br = caja(.08, Math.hypot(L, 1.4), .08, 0x8f949a, s * L / 2, y + .7 - Math.hypot(L, 1.4) / 2, 0, g, LS); br.rotation.z = s * Math.atan2(L, 1.4); aislador(s * (L - .2), y, 0, g); puntos.push([s * (L - .2), y - 1.1, 0]); }); });
    // placa de peligro y antiescalatorio
    caja(1.2, .06, .06, 0x5a5d63, 0, 3.2, bas - .3, g, LS); T.letrero('PELIGRO', 1, .5, 0, 2.6, bas - .6, 0, g, { fondo: '#f2c23a', color: '#2b2b2e' });
    g.userData.puntos = puntos; return g;
  }
  // Cable con catenaria entre dos puntos (coordenadas del mismo grupo); `caida` = cuánto cuelga al centro.
  function cable(a, b, p = raiz, caida = 1.6, gr = .05, c = 0x3a3c42) {
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - caida * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t)); }
    return T.malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, gr, 4), c, 0, 0, 0, p, { crudo: true });
  }
  // Línea de torres a lo largo de z (cada `paso` m) con los 7 cables colgando entre torre y torre.
  function lineaAltaTension({ x = 0, z = 0, ry = 0, n = 3, paso = 34, alto = 24, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), ts = [];
    for (let i = 0; i < n; i++) ts.push(torreAltaTension({ z: -i * paso, alto, p: g }));
    for (let i = 0; i < n - 1; i++) ts[i].userData.puntos.forEach((q, k) => { const b = ts[i + 1].userData.puntos[k]; cable([q[0], q[1], q[2] - i * paso], [b[0], b[1], b[2] - (i + 1) * paso], g, k ? 2.2 : 1.6, k ? .06 : .04); });
    g.userData.torres = ts; g.userData.paso = paso; return g;
  }
  function transformador(x, z, p, ry = 0) {
    const g = grupo(x, 0, z, ry, p); caja(4.6, .5, 3.4, 0xb9b4aa, 0, 0, 0, g, LS);
    caja(3.2, 2.8, 2.2, 0x8a9a8c, 0, .5, 0, g, LS); caja(3.4, .15, 2.4, 0x7a8a7c, 0, 3.3, 0, g, LS);
    [-1, 1].forEach((s) => { for (let i = 0; i < 7; i++) caja(.06, 2.2, .7, 0x7a8a7c, -1.4 + i * .46, .8, s * 1.45, g, LS); });
    cil(.5, .5, 1.6, 0x8a9a8c, -1.1, 3.6, 0, g).rotation.z = Math.PI / 2; // tanque conservador
    [-1, 0, 1].forEach((k) => { const b = grupo(k * .9 + .3, 3.45, .5, 0, g); for (let i = 0; i < 6; i++) cil(.16 - i * .01, .16 - i * .01, .14, 0xa8643a, 0, i * .17, 0, b); cil(.04, .04, .3, 0x5a5d63, 0, 1.02, 0, b); });
    [-1, 0, 1].forEach((k) => { const b = grupo(k * .9 + .3, 3.45, -.6, 0, g); for (let i = 0; i < 3; i++) cil(.11, .11, .12, 0xa8643a, 0, i * .15, 0, b); });
    T.letrero('T1', .7, .45, 1.2, 2.2, 1.11, 0, g, { fondo: '#f4f1ea', color: '#2b2b2e' });
    return g;
  }
  // Subestación: patio de grava con barda de malla, marcos de llegada, interruptores, barras, 2 transformadores
  // y caseta de control. `userData.llegada` = puntos (locales) de los 7 remates del marco para colgar la línea.
  function subestacion({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 26, D = 22, AC = 0x9aa0a6;
    caja(W + 6, .06, D + 8, 0x93ad55, 0, 0, 0, g, LS); caja(W, .08, D, 0xc4bfb5, 0, 0, 0, g, LS);
    for (let i = 0; i < 90; i++) caja(.12, .03, .12, 0x9a958c, (Math.sin(i * 12.9) * .5) * W, .08, (Math.sin(i * 7.3) * .5) * D, g, LS);
    // barda de malla con alambre de púas y portón
    const borde = [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [W / 2, D / 2, 3, D / 2], [-3, D / 2, -W / 2, D / 2], [-W / 2, D / 2, -W / 2, -D / 2]];
    borde.forEach(([a, b, c, d]) => { const L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 2.5)), ang = Math.atan2(d - b, c - a);
      for (let i = 0; i <= n; i++) cil(.06, .06, 2.6, 0x77797f, a + (c - a) * i / n, 0, b + (d - b) * i / n, g);
      [.3, .8, 1.3, 1.8, 2.25, 2.4, 2.55].forEach((h) => { const w = caja(L, .03, .03, 0x5a5d63, (a + c) / 2, h, (b + d) / 2, g, LS); w.rotation.y = -ang; }); });
    [-1, 1].forEach((s) => { for (let i = 0; i < 8; i++) caja(.05, 2.2, .05, 0x8f949a, s * 1.5 - 1.3 + i * .37, .1, D / 2 + .1, g, LS); caja(2.9, .08, .08, 0x77797f, s * 1.5, 2.3, D / 2 + .1, g, LS); });
    T.letrero('PELIGRO · ALTA TENSIÓN', 4, .7, -6.5, 1.2, D / 2 + .05, 0, g, { fondo: '#f2c23a', color: '#2b2b2e' });
    // marco de llegada (pórtico de celosía) al fondo, con aisladores en los remates
    const mz = -D / 2 + 2.5, mh = 13, llegada = [];
    [-5, 5].forEach((s) => { const c = grupo(s, 0, mz, 0, g); celosia(c, mh, .7, .45, 5, AC, .16); });
    const vg = grupo(0, mh, mz, 0, g); caja(10.8, .9, .9, AC, 0, -.45, 0, vg, LS); for (let i = -5; i <= 5; i++) { const br = caja(.06, 1.2, .06, 0x8f949a, i, -.45, .45, vg, LS); br.rotation.z = (i % 2 ? 1 : -1) * .7; }
    [-3.4, 0, 3.4].forEach((a) => { aislador(a, mh - .9, 0, grupo(0, 0, mz, 0, g)); llegada.push([a, mh - 2, mz]); });
    llegada.unshift([0, mh + .2, mz]);
    // bajantes a interruptores, cuchillas y barras colectoras
    [-3.4, 0, 3.4].forEach((a) => { cable([a, mh - 2, mz], [a, 4.2, mz + 5], g, .3, .04);
      const it = grupo(a, 0, mz + 5, 0, g); caja(.8, .3, .8, 0xb9b4aa, 0, 0, 0, it, LS); cil(.12, .12, 2.4, 0x8f949a, 0, .3, 0, it); caja(1, .8, .6, 0x8f949a, 0, 2.7, 0, it, LS); for (let i = 0; i < 4; i++) cil(.18, .18, .12, 0xa8643a, 0, 3.5 + i * .18, 0, it);
      const cu = grupo(a, 0, mz + 8.5, 0, g); [-1, 1].forEach((s) => { cil(.1, .1, 3.2, 0x8f949a, s * .6, 0, 0, cu); for (let i = 0; i < 4; i++) cil(.14, .14, .1, 0xa8643a, s * .6, 3.2 + i * .14, 0, cu); }); caja(1.3, .06, .06, 0xc9ced2, 0, 3.8, 0, cu, LS); });
    [mz + 11.5].forEach((bz) => { [-6, 6].forEach((a) => { const c = grupo(a, 0, bz, 0, g); celosia(c, 6, .4, .3, 3, AC, .12); }); caja(12.6, .3, .3, AC, 0, 6, bz, g, LS); [-3.4, 0, 3.4].forEach((a) => { aislador(a, 6, 0, grupo(0, 0, bz, 0, g), 3); cable([a, 4.1, mz + 8.5], [a, 5.4, bz], g, .4, .04); }); });
    // transformadores con muro cortafuego y caseta de control
    const tz = mz + 15.5; transformador(-4.5, tz, g); transformador(4.5, tz, g); caja(.4, 4.2, 4, 0xb9b4aa, 0, 0, tz, g, LS);
    [-4.5, 4.5].forEach((a) => [-1, 0, 1].forEach((k) => cable([k * 3.4, 5.4, mz + 11.5], [a + k * .9 + .3, 4.5, tz + .5], g, .6, .03)));
    const cc = grupo(W / 2 - 4, 0, D / 2 - 3.5, 0, g); caja(6, 3, 4, 0xf4f1ea, 0, 0, 0, cc, LS); caja(6.4, .25, 4.4, 0x2f6db0, 0, 3, 0, cc, LS); caja(.9, 2, .04, 0x5a5d63, -1.6, 0, 2.01, cc, LS); caja(1.8, .9, .04, 0x5a7f98, 1, 1.3, 2.01, cc, LS); caja(1, .7, .8, 0x8f949a, 1.5, 3.25, 0, cc, LS);
    T.letrero('CONTROL', 2, .45, 0, 2.45, 2.03, 0, cc, { fondo: '#2f6db0', color: '#ffffff' });
    // luminarias del patio
    [[-W / 2 + 1, D / 2 - 1], [W / 2 - 1, -D / 2 + 1]].forEach(([a, b]) => { cil(.08, .08, 8, 0x5a5d63, a, 0, b, g); caja(.8, .2, .4, 0x2b2b2e, a, 8, b, g, LS); });
    g.userData.llegada = llegada; return g;
  }
  // Escena completa: subestación + línea de 3 torres que remata en su marco de llegada.
  function subestacionConLinea({ x = 0, z = 0, ry = 0, n = 3, paso = 34, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), s = subestacion({ p: g }), ll = s.userData.llegada, z0 = -11 + 2.5 - 26;
    const ln = lineaAltaTension({ z: z0, n, paso, p: g }); const pt = ln.userData.torres[0].userData.puntos; [0, 1, 3, 5].forEach((k, i) => { const q = pt[k]; cable([q[0], q[1], q[2] + z0], ll[i], g, k ? 1.4 : 1, k ? .06 : .04); });
    return g;
  }

  // ── Industria: silos con tolvas, barda perimetral con concertina y patio de materiales ──────────────────────
  // Silo de lámina corrugada: anillos más oscuros cada metro, techo cónico, escotilla y escalera marina.
  function silo(x, z, p, { R = 3.4, alto = 14, c = 0xd9dde0 } = {}) {
    const g = grupo(x, 0, z, 0, p); cil(R + .4, R + .4, .5, 0xb9b4aa, 0, 0, 0, g);
    cil(R, R, alto, c, 0, .5, 0, g); for (let y = 1.2; y < alto; y += 1) cil(R + .03, R + .03, .12, tonoN(c, .86), 0, y, 0, g);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; caja(.12, alto, .12, tonoN(c, .78), Math.cos(a) * (R + .05), .5, Math.sin(a) * (R + .05), g, LS); }
    T.malla(new THREE.ConeGeometry(R + .25, R * .55, 24), tonoN(c, 1.04), 0, alto + .5 + R * .275, 0, g); cil(.6, .6, .4, tonoN(c, .8), 0, alto + .5 + R * .55, 0, g);
    caja(.9, .9, .06, 0x5a5d63, 0, .8, R + .02, g, LS); escaleraMarina(R * .7, .5, R * .72, Math.PI / 4, alto, g);
    return g;
  }
  // Tolva elevada: caja sobre 4 patas con cono invertido y compuerta abajo para cargar el camión.
  function tolva(x, z, p, { h = 5.5, c = 0xe3a13a } = {}) {
    const g = grupo(x, 0, z, 0, p); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => { caja(.3, h + 2.2, .3, 0x8f949a, s * 1.6, 0, t * 1.6, g, LS); caja(.7, .25, .7, 0xb9b4aa, s * 1.6, 0, t * 1.6, g, LS); });
    [-1, 1].forEach((s) => { const br = caja(.08, 4.4, .08, 0x77797f, s * 1.6, h / 2 - 2.2 + .6, 0, g, LS); br.rotation.x = .75; const b2 = caja(.08, 4.4, .08, 0x77797f, 0, h / 2 - 2.2 + .6, s * 1.6, g, LS); b2.rotation.z = .75; });
    caja(3.6, 2.2, 3.6, c, 0, h, 0, g, LS); caja(3.8, .15, 3.8, tonoN(c, .8), 0, h + 2.2, 0, g, LS);
    T.malla(new THREE.ConeGeometry(2.4, 2, 4), c, 0, h - 1, 0, g, { rx: Math.PI, ry: Math.PI / 4 }); caja(.5, .5, .5, 0x5a5d63, 0, h - 2.4, 0, g, LS);
    T.letrero('TOLVA 1', 2, .5, 0, h + 1.1, 1.82, 0, g, { fondo: '#f4f1ea', color: '#2b2b2e' });
    escaleraMarina(1.9, 0, 1.9, Math.PI / 4, h + 2, g); return g;
  }
  function siloTolvas({ x = 0, z = 0, ry = 0, n = 3, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), R = 3.4, alto = 14, paso = 2 * R + 1.4, x0 = -(n - 1) * paso / 2;
    caja(n * paso + 16, .06, 34, 0xc4bfb5, 3, 0, 2, g, LS);
    for (let i = 0; i < n; i++) silo(x0 + i * paso, -4, g, { R, alto, c: i % 2 ? 0xd2d6d9 : 0xe2e5e7 });
    // pasarela sobre los silos con barandal y elevador de cangilones que los alimenta
    const yP = alto + .5 + R * .55 + .4, xe = x0 + n * paso - 1.5;
    caja(xe - x0 + 1, .2, 1.2, 0x8f949a, (x0 + xe) / 2, yP, -4, g, LS); [-1, 1].forEach((s) => { caja(xe - x0 + 1, .06, .06, 0xf2c23a, (x0 + xe) / 2, yP + 1, -4 + s * .6, g, LS); for (let a = x0; a <= xe; a += 1.5) caja(.05, 1, .05, 0xf2c23a, a, yP, -4 + s * .6, g, LS); });
    caja(1.3, yP + 5, 1.3, 0x8f949a, xe + .5, 0, -4, g, LS); caja(1.8, 1.4, 1.8, 0x77797f, xe + .5, yP + 5, -4, g, LS); caja(1.31, .3, 1.31, 0xf2c23a, xe + .5, 3, -4, g, LS);
    for (let i = 0; i < n; i++) { const sx = x0 + i * paso, L = Math.hypot(xe + .5 - sx, yP + 5 - yP - .6); const tb = cil(.2, .2, L, 0x9aa0a6, (xe + .5 + sx) / 2, yP + .6 + 2.2 - L / 2, -4.6, g); tb.rotation.z = Math.atan2(4.4, xe + .5 - sx) - Math.PI / 2; }
    // fosa de descarga con rejilla y tolvas de carga con camión abajo
    caja(4, .1, 3, 0x5a5d63, xe + 4, 0, -4, g, LS); for (let a = -1.8; a < 2; a += .3) caja(.05, .12, 3, 0x8f949a, xe + 4 + a, 0, -4, g, LS);
    [0, 1].forEach((k) => tolva(x0 + 2 + k * 7, 8, g, { c: k ? 0x3f8a33 : 0xe3a13a }));
    T.camioneta(x0 + 2, 8, Math.PI / 2, 0xf4f1ea, 0x2f6db0, 'Granos', g);
    // báscula chica, caseta y conos
    const cs = grupo(x0 + n * paso + 4, 0, 9, 0, g); caja(3, 2.6, 2.6, 0xf4f1ea, 0, 0, 0, cs, LS); caja(3.4, .2, 3, 0x3f8a33, 0, 2.6, 0, cs, LS); caja(1.4, .9, .04, 0x5a7f98, .4, 1.2, 1.31, cs, LS); caja(.8, 1.9, .04, 0x5a5d63, -.9, 0, 1.31, cs, LS);
    T.letrero('ACOPIO', 2.2, .45, 0, 2.15, 1.33, 0, cs, { fondo: '#3f8a33', color: '#ffffff' });
    for (let i = 0; i < 4; i++) T.malla(new THREE.ConeGeometry(.2, .6, 10), 0xe8513a, x0 - 3 + i * 1.2, .3, 14, g);
    personaMW({ x: x0 + 5, z: 11, ry: Math.PI, i: 3, atuendo: 9, pose: 'senala', p: g });
    return g;
  }

  // Concertina: espiral de alambre de navaja (anillos inclinados) de `a` a `b` a la altura y.
  function concertina(a, b, y, p, r = .32) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), g = grupo((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, -ang, p);
    for (let s = -L / 2 + .2; s < L / 2; s += .35) { const m = T.malla(new THREE.TorusGeometry(r, .012, 3, 14), 0xc9ced2, s, r, 0, g, { crudo: true, ry: Math.PI / 2 }); m.rotation.z = .35; }
    return g;
  }
  // Barda perimetral de block aplanado con pilastras, remate, concertina y portón corredizo (abierto a `abierto` 0–1).
  function bardaPerimetral({ x = 0, z = 0, ry = 0, w = 36, d = 26, h = 3, c = 0xeee4d2, abierto = .55, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), P = 7, borde = [[-w / 2, d / 2, -P / 2 - .3, d / 2], [P / 2 + .3, d / 2, w / 2, d / 2], [w / 2, d / 2, w / 2, -d / 2], [w / 2, -d / 2, -w / 2, -d / 2], [-w / 2, -d / 2, -w / 2, d / 2]];
    caja(w + 8, .06, d + 12, 0xb9b4aa, 0, 0, 3, g, LS); caja(w, .07, d, 0xc4bfb5, 0, 0, 0, g, LS);
    borde.forEach(([a, b, e, f]) => { const L = Math.hypot(e - a, f - b), ang = Math.atan2(f - b, e - a), mx = (a + e) / 2, mz = (b + f) / 2;
      const m = caja(L, h, .25, c, mx, 0, mz, g, LS); m.rotation.y = -ang; const rz = caja(L, .4, .26, 0x8f8a82, mx, 0, mz, g, LS); rz.rotation.y = -ang; const rm = caja(L + .1, .12, .4, tonoN(c, .85), mx, h, mz, g, LS); rm.rotation.y = -ang;
      const n = Math.max(1, Math.round(L / 3)); for (let i = 0; i <= n; i++) { const px = a + (e - a) * i / n, pz = b + (f - b) * i / n, pl = caja(.45, h + .15, .45, tonoN(c, .92), px, 0, pz, g, LS); pl.rotation.y = -ang; const pt = caja(.06, .8, .06, 0x5a5d63, px, h, pz, g, LS); pt.rotation.z = .25; }
      concertina([a, b], [e, f], h + .15, g); });
    T.letrero('PROHIBIDO EL PASO', 3.2, .6, P / 2 + 4, 1.8, d / 2 + .14, 0, g, { fondo: '#d8432c', color: '#ffffff' });
    // portón corredizo: marco tubular con barrotes, ruedas sobre riel y postes guía
    caja(P + 6, .05, .2, 0x5a5d63, P / 2 - (P + 6) / 2 + 6, 0, d / 2 + .5, g, LS);
    [-P / 2 - .3, P / 2 + .3].forEach((a) => { caja(.5, h + .6, .5, 0x8f8a82, a, 0, d / 2, g, LS); esf(.18, 0xf2c23a, a, h + .75, d / 2, g); });
    caja(.15, 2.4, .15, 0x5a5d63, P / 2 + 1.5, 0, d / 2 + .75, g, LS); caja(.15, 2.4, .15, 0x5a5d63, P / 2 + 1.5, 0, d / 2 + .25, g, LS);
    const pt = grupo(-P / 2 + P * abierto, 0, d / 2 + .5, 0, g), PH = h - .2;
    caja(P, .12, .1, 0x3a3c42, P / 2 - .3, .25, 0, pt, LS); caja(P, .12, .1, 0x3a3c42, P / 2 - .3, PH, 0, pt, LS); caja(P, .08, .08, 0x3a3c42, P / 2 - .3, PH * .55, 0, pt, LS);
    for (let a = 0; a <= P; a += .18) caja(.05, PH - .2, .05, 0x3a3c42, a - .3, .3, 0, pt, LS);
    [.4, P - 1].forEach((a) => T.malla(E.cil(.14, .14, .06), 0x5a5d63, a - .3, .14, 0, pt, { rx: Math.PI / 2 }));
    caja(.5, .4, .3, 0x5a5d63, P - .3 + .5, 0, -.4, pt, LS); // motor
    concertina([-.3, 0], [P - .3, 0], PH + .1, pt, .25);
    // caseta de vigilancia junto al acceso, por dentro
    const cv = grupo(-P / 2 - 3, 0, d / 2 - 2.2, 0, g); caja(2.6, 2.6, 2.4, 0xf4f1ea, 0, 0, 0, cv, LS); caja(3, .18, 2.8, 0x2f6db0, 0, 2.6, 0, cv, LS); caja(1.6, .9, .04, 0x5a7f98, 0, 1.2, 1.21, cv, LS); caja(.04, 1.9, .8, 0x5a5d63, 1.31, 0, 0, cv, LS);
    T.letrero('VIGILANCIA', 2, .4, 0, 2.25, 1.23, 0, cv, { fondo: '#2f6db0', color: '#ffffff' }); personaMW({ x: 1.8, z: 1.6, ry: Math.PI / 2, i: 8, atuendo: 9, pose: 'parado', p: cv });
    // cámaras y reflectores en las esquinas
    [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].forEach(([a, b]) => { cil(.07, .07, 1.2, 0x5a5d63, a, h + .1, b, g); caja(.45, .22, .22, 0xf4f1ea, a, h + 1.3, b, g, LS); caja(.5, .3, .1, 0x2b2b2e, a, h + .9, b + Math.sign(-b) * .1, g, LS); });
    T.camioneta(0, d / 2 + 5, 0, 0xf4f1ea, 0x2f6db0, 'Carga', g);
    return g;
  }

  // Tarima de madera (1.2 × 1.0 m): 3 largueros con tacos y 7 tablas arriba.
  function tarima(x, y, z, p, ry = 0, c = 0xc79a62) {
    const g = grupo(x, y, z, ry, p); [-.5, 0, .5].forEach((a) => { caja(1.2, .03, .1, tonoN(c, .9), 0, 0, a * .9, g, LS); [-.5, 0, .5].forEach((b) => caja(.12, .08, .1, tonoN(c, .82), b * 1.08, .03, a * .9, g, LS)); });
    for (let i = 0; i < 7; i++) caja(1.2, .025, .11, i % 3 ? c : tonoN(c, 1.08), 0, .11, -.45 + i * .15, g, LS); return g;
  }
  function pilaTarimas(x, z, p, n = 10, ry = 0, r = semilla(41)) { const g = grupo(x, 0, z, ry, p); for (let i = 0; i < n; i++) tarima((r() - .5) * .08, i * .135, (r() - .5) * .08, g, (r() - .5) * .05, r() < .2 ? 0xa8784a : 0xc79a62); return g; }
  // Rollo de cartón/papel: parado o acostado, con faja y centro de tubo.
  function rolloCarton(x, y, z, p, { R = .55, L = 1.4, acostado = false, ry = 0, c = 0xb9895a } = {}) {
    const g = grupo(x, y, z, ry, p), o = acostado ? { rz: Math.PI / 2 } : {}, yb = acostado ? R : L / 2;
    T.malla(E.cil(R, R, L), c, 0, yb, 0, g, o); T.malla(E.cil(R * .3, R * .3, L + .02), 0x6a4a2e, 0, yb, 0, g, o); T.malla(E.cil(R * .2, R * .2, L + .04), 0x2b2b2e, 0, yb, 0, g, o);
    T.malla(E.cil(R + .01, R + .01, .08), 0xf4f1ea, acostado ? L * .2 : 0, acostado ? yb : L * .7, 0, g, o); return g;
  }
  // Tambo de 200 L con aros, tapa con tapones y franja.
  function tambo(x, z, p, c = 0x2f6db0, y = 0, acostado = false) {
    const g = grupo(x, y, z, 0, p), o = acostado ? { rz: Math.PI / 2 } : {}, yb = acostado ? .29 : .44, d = acostado ? [1, 0] : [0, 1];
    T.malla(E.cil(.29, .29, .88), c, 0, yb, 0, g, o); [-.22, .22].forEach((k) => T.malla(E.cil(.3, .3, .04), tonoN(c, .8), d[0] * k, yb + d[1] * k, 0, g, o));
    if (!acostado) { cil(.3, .3, .03, tonoN(c, .85), 0, .88, 0, g); cil(.04, .04, .03, 0x5a5d63, .14, .9, .05, g); cil(.03, .03, .03, 0x5a5d63, -.15, .9, -.05, g); caja(.3, .2, .01, 0xf4f1ea, 0, .4, .29, g, LS); }
    return g;
  }
  // Contenedor de basura industrial (6 m³): caja trapezoidal con tapas, bolsas para montacargas y argollas.
  function contenedorBasura(x, z, p, { ry = 0, c = 0x3f8a33, abierto = true } = {}) {
    const g = grupo(x, 0, z, ry, p), sh = new THREE.Shape(); sh.moveTo(-.9, 0); sh.lineTo(.9, 0); sh.lineTo(1.1, 1.4); sh.lineTo(-1.1, 1.4); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: false }); geo.translate(0, .15, -1.2); T.malla(geo, c, 0, 0, 0, g);
    [-1, 1].forEach((s) => { caja(.35, .25, 1.9, 0x5a5d63, s * .6, 0, 0, g, LS); caja(.12, .12, 2.5, tonoN(c, .8), s * 1.12, 1.35, 0, g, LS); esf(.07, 0x5a5d63, s * 1.13, 1.1, 1.1, g); esf(.07, 0x5a5d63, s * 1.13, 1.1, -1.1, g); });
    [-1, 1].forEach((s) => { const t = caja(1.15, .05, 2.4, 0x2b2b2e, s * .58, 1.55, 0, g, LS); if (abierto && s > 0) { t.rotation.z = -1.9; t.position.set(1.25, 1.95, 0); } });
    T.letrero('RESIDUOS', 1.4, .35, 0, .9, 1.22, 0, g, { fondo: null, color: '#f4f1ea' }); return g;
  }
  // Patio de materiales: pilas de tarimas, rollos parados y acostados, tambos sobre tarima, contenedor y montacargas.
  function patioMateriales({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(77) } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(22, .06, 16, 0xb9b4aa, 0, 0, 0, g, LS); for (let i = 0; i < 4; i++) caja(.12, .02, 14, 0xf2c23a, -9 + i * 6, .06, 0, g, LS);
    [[-9, -5, 12], [-7.6, -5, 9], [-9, -3.6, 6], [-7.6, -3.6, 14]].forEach(([a, b, n]) => pilaTarimas(a, b, g, n, (r() - .5) * .1, r));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) rolloCarton(-3.5 + i * 1.2, 0, -5 + j * 1.2, g, { c: j ? 0xc49a64 : 0xb9895a });
    [0, 1, 2].forEach((k) => rolloCarton(-3.2 + k * 1.15, 0, -1.6, g, { acostado: true, ry: Math.PI / 2, L: 1.6 })); rolloCarton(-2.6, 1.05, -1.6, g, { acostado: true, ry: Math.PI / 2, L: 1.6 });
    const cols = [0x2f6db0, 0x2f6db0, 0xd8432c, 0xf2c23a];
    [[2, -5], [3.4, -5]].forEach(([a, b], k) => { tarima(a, 0, b, g); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t], i) => tambo(a + s * .3, b + t * .27, g, cols[(i + k) % 4], .14)); });
    tambo(5, -2, g, 0x3f8a33, 0, true); tambo(5.2, -2.8, g, 0x2f6db0); tambo(4.6, -3.2, g, 0x2b2b2e);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) caja(1.1, .9, 1, 0xc49a64, 6.5 + i * 1.2, j * .9, -5, g, LS);
    contenedorBasura(7, 3.5, g, { ry: Math.PI / 2 }); contenedorBasura(3.6, 4.2, g, { ry: Math.PI / 2, c: 0x2f6db0, abierto: false });
    T.montacargas(-2, 3, -Math.PI / 2, true, g); personaMW({ x: -5, z: 2, ry: .4, i: 2, atuendo: 9, pose: 'caja', p: g });
    T.letrero('PATIO DE MATERIALES', 4, .6, 0, .3, 8.05, 0, g, { fondo: '#f2c23a', color: '#2b2b2e' });
    return g;
  }

  // ── Servicios: escuela, iglesia de barrio y catedral ────────────────────────────────────────────────────────
  // Techo a dos aguas sobre una nave a lo largo de z: dos faldones y los hastiales al frente y atrás.
  function dosAguas(w, d, y, alto, c, cm, p, z = 0) {
    const a = Math.atan2(alto, w / 2), L = Math.hypot(w / 2, alto) + .3;
    [-1, 1].forEach((s) => { const f = caja(L, .25, d + .6, c, 0, 0, z, p, LS); f.position.set(s * w / 4, y + alto / 2, z); f.rotation.z = -s * a; });
    hastial(w, alto, 0, y, z + d / 2, 0, cm, p); hastial(w, alto, 0, y, z - d / 2, Math.PI, cm, p);
  }
  const cupula = (r, c, x, y, z, p) => T.malla(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z, p);
  function cruz(x, y, z, p, s = 1, c = 0x3a3c42) { caja(.12 * s, 1.4 * s, .12 * s, c, x, y, z, p, LS); caja(.8 * s, .12 * s, .12 * s, c, x, y + .9 * s, z, p, LS); }
  function nino(x, z, p, i, pose = 'camina', ry = 0) { const g = grupo(x, 0, z, ry, p); g.scale.setScalar(.68); personaMW({ i, atuendo: i % 10, pose, p: g }); return g; }

  function escuela({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(19) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 64, D = 50;
    caja(W + 4, .06, D + 10, 0xb9b4aa, 0, 0, 3, g, LS); caja(W, .07, D, 0xd9cfc0, 0, 0, 0, g, LS);
    // barda con portón y letrero genérico
    [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [-W / 2, -D / 2, -W / 2, D / 2], [-W / 2, D / 2, -3, D / 2], [3, D / 2, W / 2, D / 2]].forEach(([a, b, e, f]) => { const L = Math.hypot(e - a, f - b), m = caja(L, 2.2, .25, 0xf3e6cc, (a + e) / 2, 0, (b + f) / 2, g, LS); m.rotation.y = -Math.atan2(f - b, e - a); const t = caja(L, .15, .3, 0x2f6db0, (a + e) / 2, 2.2, (b + f) / 2, g, LS); t.rotation.y = m.rotation.y; });
    [-3, 3].forEach((a) => caja(.6, 3.4, .6, 0x2f6db0, a, 0, D / 2, g, LS)); caja(6.6, .6, .5, 0x2f6db0, 0, 3.4, D / 2, g, LS); T.letrero('ESCUELA PRIMARIA', 5.6, .5, 0, 3.7, D / 2 + .26, 0, g, { fondo: null, color: '#ffffff' });
    for (let a = -2.7; a < 2.8; a += .25) caja(.05, 2, .05, 0x3a3c42, a, 0, D / 2 + .1, g, LS);
    // edificio de aulas en L, 2 pisos, con pasillo y barandal
    const au = (L, cx, cz, ryA) => { const e = grupo(cx, 0, cz, ryA, g); cuerpo(L, 7, 8, 'depto', 0xf3e6cc, 0xc9553b, 0, 0, 0, e, 2); caja(L + .4, .5, 8.4, 0x2f6db0, 0, 7, 0, e, LS);
      caja(L, .25, 2.2, 0xd9cfc0, 0, 3.5, 5.1, e, LS); caja(L + .2, .25, 2.4, 0x2f6db0, 0, 7.1, 5.2, e, LS); for (let a = -L / 2; a <= L / 2; a += 3) caja(.3, 7.1, .3, 0xf3e6cc, a, 0, 6.1, e, LS);
      caja(L, .08, .08, 0x2f6db0, 0, 4.7, 6.15, e, LS); for (let a = -L / 2; a < L / 2; a += .3) caja(.04, 1.1, .04, 0x2f6db0, a, 3.75, 6.15, e, LS);
      for (let a = -L / 2 + 2; a < L / 2; a += 6) { caja(1, 2.2, .05, 0x7a4a2e, a, 0, 4.02, e, LS); caja(1, 2.2, .05, 0x7a4a2e, a, 3.75, 4.02, e, LS); }
      const es = grupo(L / 2 + 1.3, 0, 2, 0, e); for (let k = 0; k < 12; k++) caja(2, .29, .3, 0xd9cfc0, 0, k * .29, -k * .3 + 1.6, es, LS); return e; };
    au(40, -6, -D / 2 + 5, 0); au(22, -W / 2 + 5, 4, Math.PI / 2);
    T.letrero('DIRECCIÓN', 2.4, .5, -18, 2.6, -D / 2 + 9.05, 0, g, { fondo: '#2f6db0', color: '#ffffff' });
    // techumbre de arco sobre la cancha de básquet
    const tc = grupo(-4, 0, 3, 0, g), TW = 18, TD = 26; caja(TW - 2, .06, TD - 4, 0x3f8a33, 0, .07, 0, tc, LS);
    caja(TW - 2.4, .02, .12, 0xf6f3ec, 0, .14, 0, tc, { liso: true, crudo: true }); T.malla(new THREE.RingGeometry(1.7, 1.82, 32), 0xf6f3ec, 0, .15, 0, tc, { crudo: true, rx: -Math.PI / 2 });
    [-1, 1].forEach((s) => { const tb = grupo(0, 0, s * (TD / 2 - 2.6), s > 0 ? Math.PI : 0, tc); cil(.1, .1, 3, 0x5a5d63, 0, 0, -1, tb); caja(.1, .1, 1.2, 0x5a5d63, 0, 3, -.5, tb, LS); caja(1.8, 1.1, .06, 0xf4f1ea, 0, 2.9, .1, tb, LS); T.malla(new THREE.TorusGeometry(.23, .025, 4, 16), 0xe8513a, 0, 3.05, .4, tb, { rx: Math.PI / 2 }); });
    for (let k = 0; k <= 4; k++) { const zc = -TD / 2 + k * TD / 4; [-1, 1].forEach((s) => caja(.4, 6, .4, 0x8f949a, s * TW / 2, 0, zc, tc, LS)); }
    const arco = T.malla(new THREE.CylinderGeometry(TW / 2 + .3, TW / 2 + .3, TD + 1, 24, 1, true, -Math.PI / 2, Math.PI), 0xe3e6e8, 0, 6, 0, tc, { rx: Math.PI / 2 }); arco.scale.set(1, 1, .32); arco.material = arco.material.clone(); arco.material.side = THREE.DoubleSide;
    // pista de atletismo ovalada con carriles y campo de pasto
    const pk = grupo(18, 0, 5, 0, g), PR = 9, PL = 14;
    const ova = (r, c, y) => { [-1, 1].forEach((s) => T.malla(new THREE.CircleGeometry(r, 32, s > 0 ? Math.PI : 0, Math.PI), c, 0, y, s * PL / 2, pk, { crudo: true, rx: -Math.PI / 2 })); caja(2 * r, .001, PL, c, 0, y, 0, pk, { liso: true, crudo: true }); };
    ova(PR + 3, 0xc9553b, .08); ova(PR, 0x77ad4a, .09);
    for (let k = 1; k < 4; k++) { const rr = PR + k * .75; [-1, 1].forEach((s) => { T.malla(new THREE.RingGeometry(rr - .04, rr + .04, 40, 1, s > 0 ? Math.PI : 0, Math.PI), 0xf6f3ec, 0, .1, s * PL / 2, pk, { crudo: true, rx: -Math.PI / 2 }); caja(.08, .02, PL, 0xf6f3ec, s * rr, .09, 0, pk, { liso: true, crudo: true }); }); }
    [-1, 1].forEach((s) => { caja(.12, 2.2, .12, 0xf4f1ea, s * 3.6, 0, PL / 2 + PR - 2, pk, LS); caja(7.3, .12, .12, 0xf4f1ea, 0, 2.2, PL / 2 + PR - 2, pk, LS); });
    // asta bandera, árboles y niños en el recreo
    const ab = grupo(8, 0, D / 2 - 6, 0, g); caja(2, .4, 2, 0xd9cfc0, 0, 0, 0, ab, LS); cil(.07, .07, 9, 0xc9ced2, 0, .4, 0, ab); [0x3f8a33, 0xf4f1ea, 0xd8432c].forEach((c, k) => caja(.03, 1.1, .7, c, .05, 8, .35 + k * .7, ab, LS));
    for (let i = 0; i < 6; i++) frondoso(-W / 2 + 4 + i * 4.5, D / 2 - 3, { s: .9, r, p: g });
    for (let i = 0; i < 14; i++) nino(-12 + r() * 16, -6 + r() * 16, g, i, r() < .5 ? 'camina' : 'parado', r() * 6);
    personaMW({ x: -2, z: 8, ry: Math.PI, i: 4, atuendo: 3, pose: 'senala', p: g });
    return g;
  }

  function iglesiaBarrio({ x = 0, z = 0, ry = 0, p = raiz, c = 0xf0d9a8, r = semilla(23) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 11, D = 26, H = 8, CANT = 0xd8c79a;
    caja(W + 18, .06, D + 22, 0xb9b4aa, 0, 0, 0, g, LS);
    // atrio con barda baja, reja y piso de cantera
    caja(W + 14, .1, 12, 0xd8c7a8, 0, 0, D / 2 + 6, g, LS); for (let a = -W / 2 - 6.5; a < W / 2 + 7; a += 1.5) caja(.04, .11, 12, 0xc4b392, a, 0, D / 2 + 6, g, LS);
    [-1, 1].forEach((s) => { caja(.4, .8, 12, c, s * (W / 2 + 7), 0, D / 2 + 6, g, LS); caja(W / 2 + 7 - 2, .8, .4, c, s * (W / 2 + 7 + 2) / 2, 0, D / 2 + 12, g, LS);
      for (let a = 0; a < 12; a += .3) caja(.04, 1.1, .04, 0x3a3c42, s * (W / 2 + 7), .8, D / 2 + a, g, LS); caja(.8, 2.4, .8, CANT, s * 2, 0, D / 2 + 12, g, LS); esf(.35, CANT, s * 2, 2.6, D / 2 + 12, g); });
    for (let i = 0; i < 4; i++) frondoso((i < 2 ? -1 : 1) * (W / 2 + 3.5), D / 2 + 3 + (i % 2) * 6, { s: 1, r, p: g, pal: i % 2 ? 'jacaranda' : 'verde' });
    for (let i = 0; i < 2; i++) { const b = grupo((i ? 1 : -1) * 4, 0, D / 2 + 8, 0, g); caja(2, .45, .5, 0x8a5a3a, 0, 0, 0, b, LS); caja(2, .5, .08, 0x8a5a3a, 0, .45, -.22, b, LS); }
    // nave con contrafuertes, ventanas altas y techo de dos aguas con teja
    cuerpo(W, H, D, 'barda', c, 0xc9553b, 0, 0, 0, g); dosAguas(W, D, H, 3.2, 0xb4553b, c, g);
    [-1, 1].forEach((s) => { for (let k = -D / 2 + 3; k < D / 2; k += 5) { caja(.8, H - 1, 1, tonoN(c, .9), s * (W / 2 + .4), 0, k, g, LS); caja(.05, 2.6, 1.1, 0x5a7f98, s * (W / 2 + .03), H - 4, k + 2.5, g, LS); } });
    // fachada: portada de cantera con arco, rosetón, espadaña y cruz
    const fz = D / 2 + .05; caja(4, 5, .3, CANT, 0, 0, fz, g, LS); caja(2.2, 3.4, .1, 0x6b3f26, 0, 0, fz + .16, g, LS);
    T.malla(new THREE.TorusGeometry(1.1, .2, 6, 16, Math.PI), CANT, 0, 3.4, fz + .2, g); T.malla(new THREE.CircleGeometry(1.1, 16, 0, Math.PI), 0x6b3f26, 0, 3.4, fz + .17, g);
    T.malla(new THREE.CircleGeometry(.9, 20), 0x5a7f98, 0, H - .6, fz + .02, g, { crudo: true }); T.malla(new THREE.TorusGeometry(.95, .14, 6, 20), CANT, 0, H - .6, fz + .05, g);
    cruz(0, H + 3.2, fz - .2, g);
    // campanario a un lado: cuerpo, campanario con 4 arcos y campana, cupulín y cruz
    const ct = grupo(W / 2 + 1.6, 0, D / 2 - 2, 0, g), TH = 13; cuerpo(3.6, TH, 3.6, 'barda', c, 0xc9553b, 0, 0, 0, ct); caja(4, .3, 4, CANT, 0, TH, 0, ct, LS);
    [[0, 1.81], [1.81, 0], [0, -1.81], [-1.81, 0]].forEach(([a, b]) => { caja(Math.abs(b) ? 1.8 : .1, 2.6, Math.abs(a) ? 1.8 : .1, 0x2b2b2e, a, TH + .5, b, ct, LS); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => caja(.9, 3.4, .9, c, s * 1.35, TH + .3, t * 1.35, ct, LS));
    T.malla(new THREE.CylinderGeometry(.2, .55, .7, 12), 0xb08d3a, 0, TH + 2.1, 0, ct); caja(4, .3, 4, CANT, 0, TH + 3.7, 0, ct, LS); cupula(1.5, 0xe3a13a, 0, TH + 4, 0, ct); cruz(0, TH + 5.4, 0, ct, .7);
    caja(.6, .9, .05, 0xf4f1ea, 0, 9.5, 1.83, ct, LS); // reloj
    personaMW({ x: -2.5, z: D / 2 + 5, ry: Math.PI, i: 7, atuendo: 4, pose: 'camina', p: g }); personaMW({ x: 3, z: D / 2 + 9, ry: .4, i: 2, atuendo: 6, pose: 'parado', p: g });
    return g;
  }

  function catedral({ x = 0, z = 0, ry = 0, p = raiz, c = 0xe8dcc4, r = semilla(31) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 20, D = 52, H = 16, CANT = 0xcfbf98, AZ = 0xe3a13a;
    caja(W + 44, .06, D + 40, 0xb9b4aa, 0, 0, 6, g, LS);
    // atrio de cantera con reja, palmas y bancas
    caja(W + 36, .12, 22, 0xd8c7a8, 0, 0, D / 2 + 11, g, LS); for (let a = -W / 2 - 17; a < W / 2 + 18; a += 2) caja(.05, .13, 22, 0xc4b392, a, 0, D / 2 + 11, g, LS);
    for (let a = -W / 2 - 18; a <= W / 2 + 18; a += .4) if (Math.abs(a) > 4) caja(.05, 1.6, .05, 0x3a3c42, a, .1, D / 2 + 22, g, LS); caja(W + 36, .08, .08, 0x3a3c42, 0, 1.6, D / 2 + 22, g, LS);
    [-1, 1].forEach((s) => { for (let k = 0; k < 3; k++) palma(s * (W / 2 + 6 + k * 4), D / 2 + 16, { s: 1.2, p: g }); caja(1, 3.4, 1, CANT, s * 4, 0, D / 2 + 22, g, LS); esf(.45, CANT, s * 4, 3.8, D / 2 + 22, g); });
    // nave central con naves laterales más bajas y crucero
    cuerpo(W, H, D, 'barda', c, 0xbcb3a0, 0, 0, 0, g); dosAguas(W, D, H, 4, 0xbcb3a0, c, g);
    [-1, 1].forEach((s) => { cuerpo(6, H * .6, D - 14, 'barda', c, 0xbcb3a0, s * (W / 2 + 3), 0, -2, g); for (let k = -D / 2 + 9; k < D / 2 - 7; k += 6) { caja(.06, 3.4, 1.3, 0x5a7f98, s * (W / 2 + 6.03), 3.5, k, g, LS); caja(.06, 3.4, 1.3, 0x5a7f98, s * (W / 2 + .03), H * .6 + 1.5, k, g, LS); caja(1.2, H * .6 + 1, 1, tonoN(c, .9), s * (W / 2 + 6.5), 0, k + 3, g, LS); } });
    const cz = -D / 2 + 14; cuerpo(W + 20, H, 12, 'barda', c, 0xbcb3a0, 0, 0, cz, g);
    // cúpula sobre tambor octagonal con ventanas, linternilla y cruz
    const cp = grupo(0, H + 1, cz, 0, g); T.malla(new THREE.CylinderGeometry(6.6, 6.6, 4.5, 8), c, 0, 2.25, 0, cp); T.malla(new THREE.CylinderGeometry(6.9, 6.9, .4, 8), CANT, 0, 4.6, 0, cp);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; const v = caja(1.4, 2.4, .1, 0x5a7f98, Math.sin(a) * 6.15, 1, Math.cos(a) * 6.15, cp, LS); v.rotation.y = a; }
    cupula(6.4, AZ, 0, 4.8, 0, cp); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, n = T.malla(new THREE.TorusGeometry(6.45, .14, 4, 24, Math.PI / 2), 0xf4f1ea, 0, 4.8, 0, cp, { crudo: true }); n.rotation.set(0, a, Math.PI / 2, 'YXZ'); }
    cil(1.2, 1.2, 2.2, c, 0, 11, 0, cp); cupula(1.3, AZ, 0, 13.2, 0, cp); cruz(0, 14.4, 0, cp, 1.1);
    // fachada: portada de cantera de 2 cuerpos con 3 accesos, rosetón y remate
    const fz = D / 2 + .05; caja(12, H + 3, .6, CANT, 0, 0, fz, g, LS); hastial(12, 4, 0, H + 3, fz + .31, 0, CANT, g); cruz(0, H + 7, fz, g, 1.2);
    [-3.8, 0, 3.8].forEach((a, k) => { const w2 = k === 1 ? 1.5 : 1; caja(w2 * 2, k === 1 ? 5.5 : 4, .1, 0x5a3424, a, 0, fz + .31, g, LS); T.malla(new THREE.TorusGeometry(w2, .22, 6, 16, Math.PI), CANT, a, k === 1 ? 5.5 : 4, fz + .35, g); T.malla(new THREE.CircleGeometry(w2, 16, 0, Math.PI), 0x5a3424, a, k === 1 ? 5.5 : 4, fz + .32, g); });
    [-1, 1].forEach((s) => [0, 1].forEach((k) => cil(.3, .3, 6, CANT, s * 2.3, k * 8, fz + .5, g))); caja(12.4, .4, 1, CANT, 0, 7.6, fz + .2, g, LS);
    T.malla(new THREE.CircleGeometry(1.6, 24), 0x5a7f98, 0, 11.5, fz + .32, g, { crudo: true }); T.malla(new THREE.TorusGeometry(1.7, .25, 6, 24), CANT, 0, 11.5, fz + .36, g);
    T.malla(new THREE.CircleGeometry(1, 20), 0xf4f1ea, 0, H + 1.4, fz + .32, g); caja(.08, .7, .04, 0x2b2b2e, 0, H + 1.4, fz + .34, g, LS);
    // dos torres de 3 cuerpos con arcos, balaustrada, cupulín con azulejo y cruz
    [-1, 1].forEach((s) => { const t = grupo(s * (W / 2 + 1.5), 0, D / 2 - 3.5, 0, g), TW = 7.5, B = H + 4;
      cuerpo(TW, B, TW, 'barda', c, 0xbcb3a0, 0, 0, 0, t); caja(TW + .6, .5, TW + .6, CANT, 0, B, 0, t, LS);
      [[TW * .82, 6.5], [TW * .62, 5.5]].forEach(([w2, h2], k) => { const y0 = B + .5 + (k ? 7 : 0);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caja(w2 * .22, h2, w2 * .22, c, a * w2 * .39, y0, b * w2 * .39, t, LS));
        [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([a, b]) => { const op = caja(Math.abs(b) ? w2 * .55 : .1, h2 - 1.2, Math.abs(a) ? w2 * .55 : .1, 0x2b2b2e, a * w2 * .48, y0, b * w2 * .48, t, LS); const ar = T.malla(new THREE.TorusGeometry(w2 * .28, .15, 6, 12, Math.PI), CANT, a * w2 * .5, y0 + h2 - 1.2, b * w2 * .5, t); ar.rotation.y = a ? Math.PI / 2 : 0; });
        caja(w2 * .55, h2 - 1.6, w2 * .55, tonoN(c, .85), 0, y0, 0, t, LS); T.malla(new THREE.CylinderGeometry(.25, .7, .9, 12), 0xb08d3a, 0, y0 + h2 - 1.8, 0, t);
        caja(w2 + .4, .4, w2 + .4, CANT, 0, y0 + h2, 0, t, LS); for (let q = -w2 / 2; q <= w2 / 2; q += .5) [[q, w2 / 2], [q, -w2 / 2], [w2 / 2, q], [-w2 / 2, q]].forEach(([a, b]) => cil(.08, .1, .6, CANT, a, y0 + h2 + .4, b, t)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => esf(.3, CANT, a * w2 / 2, y0 + h2 + 1.1, b * w2 / 2, t)); });
      const yc = B + .5 + 7 + 5.9; T.malla(new THREE.CylinderGeometry(1.9, 2.1, 1.4, 8), c, 0, yc + .7, 0, t); cupula(2, AZ, 0, yc + 1.4, 0, t); cil(.4, .4, 1, c, 0, yc + 3.3, 0, t); cruz(0, yc + 4.3, 0, t, .9); });
    for (let i = 0; i < 12; i++) personaMW({ x: (r() - .5) * 30, z: D / 2 + 4 + r() * 16, ry: r() * 6, i, atuendo: i % 10, pose: r() < .6 ? 'camina' : 'parado', p: g });
    return g;
  }

  // ── Servicios: hospital con helipuerto, bomberos, policía y panteón ─────────────────────────────────────────
  function torreta(x, y, z, p, c1 = 0xd8432c, c2 = 0x2f6db0) { caja(1.2, .14, .3, 0x2b2b2e, x, y, z, p, LS); caja(.5, .14, .28, c1, x - .32, y + .1, z, p, LS); caja(.5, .14, .28, c2, x + .32, y + .1, z, p, LS); }
  function ambulancia(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); T.camioneta(0, 0, 0, 0xf4f1ea, 0xd8432c, 'AMBULANCIA', g); torreta(0, 2.6, 1.9, g); caja(2.04, .12, 4.2, 0xf2c23a, 0, .7, -.6, g, LS); return g; }
  function patrulla(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); T.carro(0, 0, 0, 0xf4f1ea, 'sedan', g); [-1, 1].forEach((s) => caja(.02, .45, 1.6, 0x2b4f9a, s * .91, .4, .2, g, LS)); caja(1.82, .3, 1.2, 0x2b2b2e, 0, .32, 1.6, g, LS); torreta(0, 1.64, -.15, g); return g; }
  function camionBomberos(x, z, ry, p) {
    const g = grupo(x, 0, z, ry, p), R = 0xc8232b; caja(2.5, 2.4, 2.4, R, 0, .5, 3.6, g, LS); caja(2.4, .9, .05, 0x7fa8c4, 0, 1.8, 4.81, g, LS); caja(2.52, .9, 2.2, 0x7fa8c4, 0, 1.8, 3.7, g, { liso: true }); caja(2.5, 2.4, 6, R, 0, .5, -.6, g, LS);
    for (let k = 0; k < 4; k++) caja(.02, 1.6, 1.3, 0xc9ced2, 1.26, .8, -3 + k * 1.45, g, LS); caja(2.54, .14, 8.4, 0xf4f1ea, 0, 1.4, .6, g, LS); caja(2.6, .3, .3, 0xc9ced2, 0, .4, 4.85, g, LS);
    const es = grupo(0, 2.95, -.4, 0, g); [-.45, .45].forEach((a) => caja(.1, .12, 7.4, 0xc9ced2, a, 0, 0, es, LS)); for (let k = -3.5; k < 3.7; k += .4) caja(.9, .06, .06, 0xc9ced2, 0, .03, k, es, LS); es.rotation.x = -.05;
    torreta(0, 2.9, 4.2, g); cil(.35, .35, .5, 0xc9ced2, -.9, 2.9, -3, g); [[-1.1, 3.4], [1.1, 3.4], [-1.1, -1.6], [1.1, -1.6], [-1.1, -2.8], [1.1, -2.8]].forEach(([a, b]) => llantaV(a, b, g, .5));
    T.letrero('BOMBEROS', 3, .55, 1.27, 1.95, -.8, Math.PI / 2, g, { fondo: null, color: '#ffffff' }); return g;
  }

  function hospital({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(53) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 34, D = 18, PIS = 5, H = PIS * 3.5;
    caja(W + 26, .06, D + 34, 0xb9b4aa, 0, 0, 8, g, LS);
    // torre de hospitalización con franja azul, ventanas corridas y pretil
    cuerpo(W, H, D, 'oficina', 0xf4f1ea, 0xd9dde0, 0, 0, 0, g, PIS); caja(W + .4, .6, D + .4, 0x2f6db0, 0, H, 0, g, LS); pretil(W, D, H + .6, 0xf4f1ea, g);
    for (let k = 1; k < PIS; k++) caja(W + .3, .25, D + .3, 0xd9dde0, 0, k * 3.5, 0, g, LS);
    T.letrero('H', 2.6, 2.6, W / 2 - 3, H - 2.2, D / 2 + .05, 0, g, { fondo: '#2f6db0', color: '#ffffff' }); T.letrero('HOSPITAL GENERAL', 10, 1.1, -4, H - 2, D / 2 + .05, 0, g, { fondo: null, color: '#2f6db0' });
    // helipuerto en la azotea: plataforma, círculo, H y luces; cuarto de máquinas y climas
    const hp = grupo(-W / 2 + 9, H + .6, 0, 0, g); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => caja(.4, 1.2, .4, 0x8f949a, s * 6, 0, t * 6, hp, LS)); caja(14, .3, 14, 0x5a5d63, 0, 1.2, 0, hp, LS);
    T.malla(new THREE.RingGeometry(4.6, 5.2, 40), 0xf2c23a, 0, 1.52, 0, hp, { crudo: true, rx: -Math.PI / 2 }); T.letrero('H', 4, 4, 0, 1.53, 0, 0, hp, { fondo: null, color: '#ffffff' }).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; esf(.12, 0x3f8a33, Math.cos(a) * 6.6, 1.55, Math.sin(a) * 6.6, hp); }
    for (let a = -7; a <= 7; a += .5) [[a, 7], [a, -7], [7, a], [-7, a]].forEach(([u, v]) => caja(.04, .02, .04, 0xc9ced2, u, 1.5, v, hp, LS)); caja(14.6, .1, .1, 0xc9ced2, 0, 2.2, 7.2, hp, LS);
    caja(5, 3, 4, 0xd9dde0, W / 2 - 5, H + .6, -2, g, LS); for (let i = 0; i < 4; i++) caja(1.4, 1, 1.4, 0xc9ced2, 4 + i * 2, H + .6, 5, g, LS);
    // urgencias: cuerpo bajo con marquesina roja, rampa y ambulancias
    const ur = grupo(W / 2 - 6, 0, D / 2 + 5, 0, g); cuerpo(12, 4, 10, 'oficina', 0xf4f1ea, 0xd9dde0, 0, 0, 0, ur); caja(12.4, .5, 10.4, 0xd8432c, 0, 4, 0, ur, LS);
    caja(8, .35, 6, 0xd8432c, 0, 3.6, 8, ur, LS); [-1, 1].forEach((s) => cil(.18, .18, 3.6, 0xc9ced2, s * 3.6, 0, 10.6, ur)); caja(3, 2.4, .05, 0x5a7f98, 0, 0, 5.03, ur, LS);
    T.letrero('URGENCIAS', 5, .8, 0, 4.2, 5.25, 0, ur, { fondo: '#d8432c', color: '#ffffff' }); caja(8, .15, 5, 0xd9cfc0, 0, 0, 7.8, ur, LS);
    ambulancia(W / 2 - 8, D / 2 + 14, Math.PI, g); ambulancia(W / 2 - 3.6, D / 2 + 15, Math.PI, g);
    // acceso principal, estacionamiento con cajones y árboles
    caja(10, .4, 4, 0x2f6db0, -6, 3.5, D / 2 + 2, g, LS); [-1, 1].forEach((s) => cil(.2, .2, 3.5, 0xf4f1ea, -6 + s * 4.5, 0, D / 2 + 3.7, g)); caja(4, 2.6, .05, 0x5a7f98, -6, 0, D / 2 + .03, g, LS);
    for (let i = 0; i < 9; i++) { caja(.1, .02, 5, 0xf6f3ec, -W / 2 - 4 + i * 2.6, .07, D / 2 + 20, g, { liso: true, crudo: true }); if (r() < .7) T.carro(-W / 2 - 2.7 + i * 2.6, D / 2 + 20, r() < .5 ? 0 : Math.PI, elegir(r, AUTOS), 'sedan', g); }
    for (let i = 0; i < 5; i++) frondoso(-W / 2 - 3 + i * 5, D / 2 + 13, { s: .9, r, p: g });
    personaMW({ x: -6, z: D / 2 + 6, ry: Math.PI, i: 1, atuendo: 2, pose: 'camina', p: g }); personaMW({ x: W / 2 - 5, z: D / 2 + 11, ry: 0, i: 6, atuendo: 9, pose: 'parado', p: g });
    return g;
  }

  function estacionBomberos({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 24, D = 16, R = 0xc8232b; caja(W + 16, .06, D + 18, 0xb9b4aa, 0, 0, 5, g, LS); caja(W, .08, 10, 0x9a9690, 0, 0, D / 2 + 5, g, LS);
    cuerpo(W, 8, D, 'ladrillo', 0xc9553b, 0xd9dde0, 0, 0, 0, g, 2); caja(W + .4, .6, D + .4, 0xf4f1ea, 0, 8, 0, g, LS);
    [-7, 0, 7].forEach((a, k) => { caja(5.6, 5.4, .1, 0xf4f1ea, a, 0, D / 2 + .02, g, LS); if (k === 1) { caja(5, 5, .1, 0x2b2b2e, a, 0, D / 2 + .05, g, LS); camionBomberos(a, D / 2 + 1.5, 0, g); } else { caja(5, 5, .1, R, a, 0, D / 2 + .06, g, LS); for (let y = .5; y < 5; y += .5) caja(5, .04, .02, tonoN(R, .8), a, y, D / 2 + .12, g, LS); }
      T.letrero(String(k + 1), .8, .8, a, 5.9, D / 2 + .03, 0, g, { fondo: '#f4f1ea', color: '#c8232b' }); });
    T.letrero('ESTACIÓN DE BOMBEROS', 10, 1, 0, 6.9, D / 2 + .25, 0, g, { fondo: null, color: '#ffffff' });
    // torre de prácticas con ventanas y escalera, asta y manguera secándose
    const tp = grupo(-W / 2 - 4, 0, -2, 0, g); cuerpo(4, 15, 4, 'block', 0x9a9690, 0x5a5d63, 0, 0, 0, tp, 5); caja(4.4, .3, 4.4, R, 0, 15, 0, tp, LS); for (let k = 0; k < 5; k++) caja(1.4, 1.6, .05, 0x2b2b2e, 0, k * 3 + .8, 2.03, tp, LS); escaleraMarina(1.4, 0, 2.3, 0, 14, tp);
    for (let k = 0; k < 6; k++) caja(.08, 6, .14, k % 2 ? 0xf2c23a : 0xf4f1ea, -W / 2 - 1.5 + k * .3, 9, 0, g, LS);
    camionBomberos(8, D / 2 + 10, -Math.PI / 2, g); personaMW({ x: -3, z: D / 2 + 3, ry: Math.PI, i: 3, atuendo: 9, pose: 'parado', p: g });
    return g;
  }

  function estacionPolicia({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 22, D = 14, AZ = 0x2b4f9a; caja(W + 14, .06, D + 18, 0xb9b4aa, 0, 0, 5, g, LS);
    cuerpo(W, 7, D, 'oficina', 0xf4f1ea, 0xd9dde0, 0, 0, 0, g, 2); caja(W + .4, .8, D + .4, AZ, 0, 7, 0, g, LS); caja(W + .2, .4, D + .2, AZ, 0, 3.4, 0, g, LS);
    caja(8, .35, 4, AZ, 0, 3.2, D / 2 + 2, g, LS); [-1, 1].forEach((s) => caja(.5, 3.2, .5, 0xf4f1ea, s * 3.6, 0, D / 2 + 3.6, g, LS)); caja(3, 2.6, .05, 0x5a7f98, 0, 0, D / 2 + .03, g, LS);
    T.letrero('POLICÍA', 5, .9, 0, 7.4, D / 2 + .22, 0, g, { fondo: null, color: '#ffffff' }); T.letrero('SEGURIDAD PÚBLICA', 6, .5, 0, 3.8, D / 2 + 4.01, 0, g, { fondo: '#2b4f9a', color: '#ffffff' });
    [[-W / 2 + 3, 0], [W / 2 - 3, 0]].forEach(([a]) => { caja(.3, 2, 6, 0x9a9690, a, 0, D / 2 + 6, g, LS); });
    for (let i = 0; i < 4; i++) { caja(.1, .02, 5, 0xf6f3ec, -W / 2 + 1 + i * 2.8, .07, D / 2 + 11, g, { liso: true, crudo: true }); patrulla(-W / 2 + 2.4 + i * 2.8, D / 2 + 11, Math.PI, g); }
    const as = grupo(W / 2 + 2, 0, D / 2 + 2, 0, g); cil(.07, .07, 9, 0xc9ced2, 0, 0, 0, as); [0x3f8a33, 0xf4f1ea, 0xd8432c].forEach((c, k) => caja(.03, 1.1, .7, c, .05, 7.9, .35 + k * .7, as, LS));
    personaMW({ x: 2, z: D / 2 + 5, ry: 0, i: 9, atuendo: 9, pose: 'telefono', p: g });
    return g;
  }

  // Panteón: barda con portada de arco, calzadas, tumbas, capillitas, cruces, cempasúchil y cipreses.
  const cipres = (x, z, p, s = 1) => { const g = grupo(x, 0, z, 0, p); cil(.12, .15, .8 * s, 0x5a3e2a, 0, 0, 0, g); T.malla(new THREE.ConeGeometry(.75 * s, 6 * s, 10), 0x2f5a2a, 0, 3.6 * s, 0, g); return g; };
  function tumba(x, z, p, r, ry = 0) {
    const g = grupo(x, 0, z, ry, p), u = r(), gris = elegir(r, [0xc9c6bf, 0xb9b4aa, 0xe3ded4, 0x9a9690]);
    if (u < .5) { caja(1.1, .35, 2.1, gris, 0, 0, 0, g, LS); caja(.9, 1 + r() * .4, .18, tonoN(gris, .95), 0, .35, -.9, g, LS); if (r() < .5) cruz(0, 1.5, -.9, g, .4, gris); }
    else if (u < .8) { caja(1.1, .25, 2.1, gris, 0, 0, 0, g, LS); caja(.12, 1.4, .12, 0xf4f1ea, 0, .25, -.6, g, LS); caja(.7, .12, .12, 0xf4f1ea, 0, 1.2, -.6, g, LS); }
    else { const c = elegir(r, [0xf0c9a8, 0xd3e2c6, 0xf2d3cb, 0xb8d0e6]); caja(1.5, 2.2, 2, c, 0, 0, 0, g, LS); caja(1.7, .2, 2.2, tonoN(c, .85), 0, 2.2, 0, g, LS); caja(.7, 1.4, .05, 0x2b2b2e, 0, 0, 1.01, g, LS); cruz(0, 2.4, 0, g, .5, tonoN(c, .7)); }
    for (let k = 0; k < 3; k++) if (r() < .7) esf(.12, r() < .7 ? 0xf08a1a : 0xc23a6a, (r() - .5) * .8, .4, .6 + r() * .4, g);
    return g;
  }
  function panteon({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(61) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 40, D = 34, c = 0xf3e6cc; caja(W + 10, .06, D + 12, 0xb9b4aa, 0, 0, 2, g, LS); caja(W, .07, D, 0xa9b56a, 0, 0, 0, g, LS);
    [[-W / 2, D / 2, -3, D / 2], [3, D / 2, W / 2, D / 2], [W / 2, D / 2, W / 2, -D / 2], [W / 2, -D / 2, -W / 2, -D / 2], [-W / 2, -D / 2, -W / 2, D / 2]].forEach(([a, b, e, f]) => { const L = Math.hypot(e - a, f - b), m = caja(L, 2.4, .3, c, (a + e) / 2, 0, (b + f) / 2, g, LS); m.rotation.y = -Math.atan2(f - b, e - a); const t = caja(L + .2, .15, .45, 0xb4553b, (a + e) / 2, 2.4, (b + f) / 2, g, LS); t.rotation.y = m.rotation.y; });
    // portada con arco, reja y letrero
    [-1, 1].forEach((s) => caja(1.2, 4.6, 1.2, c, s * 3.2, 0, D / 2, g, LS)); caja(7.6, 1.2, 1.2, c, 0, 4.6, D / 2, g, LS); hastial(7.6, 1.4, 0, 5.8, D / 2 + .61, 0, c, g); cruz(0, 6.9, D / 2, g, .8);
    T.malla(new THREE.TorusGeometry(2.6, .3, 6, 16, Math.PI), c, 0, 2, D / 2, g); for (let a = -2.4; a <= 2.4; a += .3) caja(.05, 2.6, .05, 0x3a3c42, a, 0, D / 2 + .2, g, LS); T.letrero('PANTEÓN MUNICIPAL', 6, .6, 0, 5.1, D / 2 + .61, 0, g, { fondo: null, color: '#5a3424' });
    // calzadas en cruz con cipreses y capilla al centro
    caja(4, .09, D, 0xd8c7a8, 0, 0, 0, g, LS); caja(W, .09, 3, 0xd8c7a8, 0, 0, 0, g, LS);
    for (let k = -D / 2 + 3; k < D / 2 - 2; k += 4) if (Math.abs(k) > 3) [-1, 1].forEach((s) => cipres(s * 2.6, k, g, .9 + r() * .2));
    const cp = grupo(0, 0, -D / 2 + 5, 0, g); caja(6, 4.5, 6, c, 0, 0, 0, cp, LS); cupula(2.6, 0xe3a13a, 0, 4.5, 0, cp); cruz(0, 7.1, 0, cp, .7); caja(1.6, 2.6, .05, 0x5a3424, 0, 0, 3.03, cp, LS);
    // cuarteles de tumbas
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const tx = s * (4.5 + i * 2.4), tz = t * (3.5 + j * 3.1); if (Math.abs(tx) < W / 2 - 1.2 && Math.abs(tz) < D / 2 - 1.5 && !(t < 0 && Math.abs(tx) < 5)) tumba(tx, tz, g, r, t > 0 ? 0 : Math.PI); } });
    [[-W / 2 + 2, -D / 2 + 2], [W / 2 - 2, -D / 2 + 2], [-W / 2 + 2, D / 2 - 3], [W / 2 - 2, D / 2 - 3]].forEach(([a, b]) => cipres(a, b, g, 1.3));
    personaMW({ x: 1, z: 4, ry: Math.PI, i: 4, atuendo: 5, pose: 'caja', p: g }); personaMW({ x: -6, z: 6.5, ry: Math.PI, i: 8, atuendo: 7, pose: 'parado', p: g });
    return g;
  }

  // ── Espacios públicos: kiosco, fuente, bancas de hierro, juegos infantiles, gimnasio al aire libre ──────────
  function kiosco(x, z, p, { R = 4, c = 0xf4f1ea, techo = 0x3f8a33 } = {}) {
    const g = grupo(x, 0, z, 0, p); T.malla(new THREE.CylinderGeometry(R + .4, R + .6, 1.2, 8), 0xd8c7a8, 0, .6, 0, g);
    for (let k = 0; k < 4; k++) caja(2, .3, .6, 0xd8c7a8, 0, k * .3, R + .7 + (3 - k) * .3 - .45, g, LS);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; cil(.14, .16, 3.6, c, Math.cos(a) * R, 1.2, Math.sin(a) * R, g);
      if (i !== 1) { const b = caja(2 * R * Math.sin(Math.PI / 8), .06, .06, 0x2b2b2e, Math.cos(a + Math.PI / 8) * R * .93, 2.1, Math.sin(a + Math.PI / 8) * R * .93, g, LS); b.rotation.y = -(a + Math.PI / 8) + Math.PI / 2; for (let q = -.5; q <= .5; q += .25) { caja(.04, .9, .04, 0x2b2b2e, Math.cos(a + Math.PI / 8) * R * .93 + Math.cos(-(a + Math.PI / 8) + Math.PI / 2) * q * 2.6, 1.2, Math.sin(a + Math.PI / 8) * R * .93 - Math.sin(-(a + Math.PI / 8) + Math.PI / 2) * q * 2.6, g, LS); } } }
    T.malla(new THREE.CylinderGeometry(R + .5, R + .5, .3, 8), c, 0, 4.95, 0, g); T.malla(new THREE.ConeGeometry(R + .8, 2.4, 8), techo, 0, 6.3, 0, g); T.malla(new THREE.CylinderGeometry(.5, .5, .8, 8), c, 0, 7.8, 0, g); T.malla(new THREE.ConeGeometry(.7, 1, 8), techo, 0, 8.7, 0, g); esf(.18, 0xe3a13a, 0, 9.3, 0, g);
    return g;
  }
  function fuente(x, z, p, R = 3) {
    const g = grupo(x, 0, z, 0, p); T.malla(new THREE.CylinderGeometry(R, R + .1, .6, 24), 0xd8c7a8, 0, .3, 0, g); T.malla(new THREE.CylinderGeometry(R - .3, R - .3, .05, 24), 0x5f9cc6, 0, .55, 0, g);
    cil(.35, .5, 1.6, 0xd8c7a8, 0, .5, 0, g); T.malla(new THREE.CylinderGeometry(1.2, .4, .4, 16), 0xd8c7a8, 0, 2.2, 0, g); T.malla(new THREE.CylinderGeometry(1, 1, .05, 16), 0x7fb6dc, 0, 2.38, 0, g);
    cil(.15, .2, .8, 0xd8c7a8, 0, 2.4, 0, g); esf(.3, 0xd8c7a8, 0, 3.3, 0, g); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, ch = caja(.06, .9, .06, 0xbfe0f2, Math.cos(a) * .7, 2.1, Math.sin(a) * .7, g, { liso: true, crudo: true }); ch.rotation.z = Math.cos(a) * .4; ch.rotation.x = -Math.sin(a) * .4; }
    return g;
  }
  function bancaHierro(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); [-.75, .75].forEach((a) => { caja(.08, .45, .5, 0x2b2b2e, a, 0, 0, g, LS); const r2 = caja(.08, .55, .06, 0x2b2b2e, a, .45, -.25, g, LS); r2.rotation.x = -.15; }); for (let k = 0; k < 4; k++) caja(1.7, .04, .1, 0x3f6a3a, 0, .45, -.18 + k * .13, g, LS); for (let k = 0; k < 3; k++) { const b = caja(1.7, .1, .04, 0x3f6a3a, 0, .6 + k * .14, -.28, g, LS); b.rotation.x = -.15; } return g; }
  function farolPlaza(x, z, p) { const g = grupo(x, 0, z, 0, p); cil(.15, .2, .5, 0x2b2b2e, 0, 0, 0, g); cil(.06, .06, 3.4, 0x2b2b2e, 0, .5, 0, g); caja(.9, .06, .06, 0x2b2b2e, 0, 3.4, 0, g, LS); [-.4, .4].forEach((a) => { caja(.22, .35, .22, 0xfff0b8, a, 3.05, 0, g, { liso: true, crudo: true }); caja(.28, .06, .28, 0x2b2b2e, a, 3.4, 0, g, LS); }); esf(.1, 0x2b2b2e, 0, 3.95, 0, g); return g; }
  function columpios(x, z, p, ry = 0) { const g = grupo(x, 0, z, ry, p); [-1.8, 1.8].forEach((a) => [-1, 1].forEach((s) => { const m = caja(.1, 2.6, .1, 0xd8432c, a, 0, s * .6, g, LS); m.rotation.x = s * .22; })); caja(3.8, .12, .12, 0xd8432c, 0, 2.5, 0, g, LS); [-.9, .9].forEach((a) => { [-.22, .22].forEach((q) => caja(.02, 1.9, .02, 0x8f949a, a + q, .6, 0, g, LS)); caja(.5, .05, .25, 0x2b2b2e, a, .55, 0, g, LS); }); return g; }
  function resbaladilla(x, z, p, ry = 0) { const g = grupo(x, 0, z, ry, p); caja(1.4, .1, 1.4, 0x2f6db0, 0, 1.6, 0, g, LS); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => caja(.1, 2.8, .1, 0xf2c23a, s * .65, 0, t * .65, g, LS)); T.malla(new THREE.ConeGeometry(1.1, .9, 4), 0xd8432c, 0, 3.25, 0, g, { ry: Math.PI / 4 });
    const rb = caja(.8, .06, 3.4, 0xf2c23a, 0, .82, 2.2, g, LS); rb.rotation.x = .5; [-1, 1].forEach((s) => { const lb = caja(.06, .2, 3.4, 0xf2c23a, s * .42, .9, 2.2, g, LS); lb.rotation.x = .5; }); for (let k = 0; k < 6; k++) caja(.7, .05, .05, 0x8f949a, 0, k * .3 + .1, -.85 - k * .05, g, LS); [-.35, .35].forEach((a) => { const e = caja(.05, 1.9, .05, 0x8f949a, a, 0, -1.05, g, LS); e.rotation.x = -.15; }); return g; }
  function subeBaja(x, z, p, ry = 0) { const g = grupo(x, 0, z, ry, p); caja(.3, .45, .3, 0x2f6db0, 0, 0, 0, g, LS); const t = caja(3.2, .08, .25, 0xf2c23a, 0, .45, 0, g, LS); t.rotation.z = .2; [-1, 1].forEach((s) => caja(.05, .3, .3, 0x2b2b2e, s * 1.3, .45 - s * .26, 0, g, LS)); return g; }
  function aparatoGym(x, z, p, tipo = 0, ry = 0) {
    const g = grupo(x, 0, z, ry, p), A = 0xf2c23a, B = 0x2f6db0; caja(1.6, .06, 1.6, 0x5a5d63, 0, 0, 0, g, LS); cil(.08, .08, 1.6, A, 0, 0, 0, g);
    if (tipo === 0) { caja(1.2, .08, .08, A, 0, 1.6, 0, g, LS); [-.5, .5].forEach((a) => { const pd = caja(.06, 1, .06, B, a, .55, 0, g, LS); pd.rotation.x = .3; caja(.3, .05, .2, 0x2b2b2e, a, .5, .2, g, LS); }); }
    else if (tipo === 1) { caja(.5, .08, .6, B, 0, .55, .3, g, LS); caja(.5, .6, .08, B, 0, .6, 0, g, LS); [-.35, .35].forEach((a) => { const pl = caja(.06, .06, .9, A, a, 1.1, .4, g, LS); pl.rotation.x = -.4; }); }
    else { cil(.4, .4, .08, B, 0, 1, 0, g).rotation.x = Math.PI / 2; caja(.06, .06, .5, A, 0, 1, .25, g, LS); caja(.5, .5, .06, 0x2b2b2e, 0, .2, .4, g, LS); }
    return g;
  }

  function parque({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(71) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 48, D = 36; caja(W + 6, .06, D + 6, 0xb9b4aa, 0, 0, 0, g, LS); caja(W, .08, D, 0x93ad55, 0, 0, 0, g, LS);
    // andadores en cruz y perimetral
    caja(W - 2, .1, 2.4, 0xd8c7a8, 0, 0, 0, g, LS); caja(2.4, .1, D - 2, 0xd8c7a8, 0, 0, 0, g, LS); [[0, D / 2 - 1.2, W - 2, 1.6], [0, -D / 2 + 1.2, W - 2, 1.6]].forEach(([a, b, w, d]) => caja(w, .1, d, 0xd8c7a8, a, 0, b, g, LS)); [[W / 2 - 1.2, 0], [-W / 2 + 1.2, 0]].forEach(([a, b]) => caja(1.6, .1, D - 2, 0xd8c7a8, a, 0, b, g, LS));
    kiosco(0, 0, g, { R: 3.4, techo: 0xd8432c });
    // zona de juegos con piso de hule
    const jz = grupo(-12, 0, -9, 0, g); caja(16, .12, 11, 0xd86a4a, 0, 0, 0, jz, LS); for (let i = 0; i < 5; i++) caja(16, .13, .1, 0xc85a3a, 0, 0, -5 + i * 2.5, jz, LS);
    columpios(-4.5, -2.5, jz); resbaladilla(3, -2, jz, Math.PI); subeBaja(-4, 3, jz); const ar = grupo(4, 0, 3, 0, jz); T.malla(new THREE.CylinderGeometry(1.4, 1.4, .25, 16), 0xf2c23a, 0, .45, 0, ar); T.malla(new THREE.CylinderGeometry(.1, .1, 1.1, 8), 0xd8432c, 0, .9, 0, ar);
    for (let i = 0; i < 5; i++) nino(-12 + (r() - .5) * 12, -9 + (r() - .5) * 8, g, i + 3, r() < .5 ? 'camina' : 'parado', r() * 6);
    // gimnasio al aire libre
    const gy = grupo(12, 0, -9, 0, g); caja(14, .1, 9, 0x9a9690, 0, 0, 0, gy, LS); for (let i = 0; i < 6; i++) aparatoGym(-5 + (i % 3) * 5, i < 3 ? -2 : 2.5, gy, i % 3, i < 3 ? 0 : Math.PI);
    personaMW({ x: 12, z: -11, ry: 0, i: 5, atuendo: 6, pose: 'parado', p: g }); personaMW({ x: 17, z: -6.5, ry: Math.PI, i: 2, atuendo: 8, pose: 'camina', p: g });
    // bancas, faroles, botes, árboles y gente paseando
    for (let k = -2; k <= 2; k++) if (k) { bancaHierro(k * 5, 2.1, Math.PI, g); bancaHierro(k * 5, -2.1, 0, g); farolPlaza(k * 5 + 2.5, 1.6, g); }
    for (let i = 0; i < 16; i++) { const a = (i % 8) / 8, s = i < 8 ? 1 : -1; const tx = -W / 2 + 4 + a * (W - 8); if (Math.abs(tx) > 3) (r() < .3 ? jacaranda : frondoso)(tx, s * (D / 2 - 4.5) + (r() - .5), { s: .9 + r() * .3, r, p: g }); }
    for (let i = 0; i < 6; i++) frondoso((i - 2.5) * 7 + (r() - .5) * 3, 10 + (r() - .5) * 2, { s: .9, r, p: g });
    for (let i = 0; i < 6; i++) personaMW({ x: (r() - .5) * 36, z: (r() < .5 ? 1 : -1) * (D / 2 - 1.2), ry: r() < .5 ? Math.PI / 2 : -Math.PI / 2, i: i + 2, atuendo: (i * 3) % 10, pose: 'camina', p: g });
    return g;
  }

  function plazaPrincipal({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(83) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 46, D = 46; caja(W + 14, .06, D + 14, ASF, 0, 0, 0, g, LS); caja(W + 2, .14, D + 2, 0xc9c6bf, 0, 0, 0, g, LS); caja(W, .16, D, 0xd8c7a8, 0, 0, 0, g, LS);
    for (let a = -W / 2 + 2; a < W / 2; a += 2) { caja(.06, .17, D, 0xc4b392, a, 0, 0, g, LS); caja(W, .17, .06, 0xc4b392, 0, 0, a, g, LS); }
    // jardineras en las cuatro esquinas con laurel de la India y palmas
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => { const jx = s * 13, jz = t * 13; caja(12, .5, 12, 0xd8c7a8, jx, 0, jz, g, LS); caja(11.4, .52, 11.4, 0x7fa848, jx, 0, jz, g, LS); frondoso(jx - s * 2.5, jz - t * 2.5, { s: 1.5, r, p: g, pal: 'oscuro' }); frondoso(jx + s * 2, jz + t * 2, { s: 1.3, r, p: g }); palma(jx + s * 3, jz - t * 3, { s: 1.1, p: g });
      for (let k = 0; k < 6; k++) esf(.3, elegir(r, [0xd8432c, 0xf08a1a, 0xc23a6a, 0xf2c23a]), jx - s * 5 + s * k * .4, .7, jz - t * 5.2, g); bancaHierro(jx - s * 6.6, jz, s > 0 ? Math.PI / 2 : -Math.PI / 2, g); bancaHierro(jx, jz - t * 6.6, t > 0 ? Math.PI : 0, g); });
    kiosco(0, 0, g, { R: 4.2, c: 0xf4f1ea, techo: 0xb4553b }); fuente(0, -13, g, 2.6); fuente(0, 13, g, 2.6);
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + Math.PI / 4; farolPlaza(Math.cos(a) * 9, Math.sin(a) * 9, g); }
    [[-W / 2 + .8, 0], [W / 2 - .8, 0], [0, -W / 2 + .8], [0, W / 2 - .8]].forEach(([a, b], i) => { farolPlaza(a + (i < 2 ? 0 : 4), b + (i < 2 ? 4 : 0), g); farolPlaza(a - (i < 2 ? 0 : 4), b - (i < 2 ? 4 : 0), g); });
    // asta monumental, globero y gente
    const as = grupo(-7, 0, -7, 0, g); caja(2.4, .6, 2.4, 0xc9c6bf, 0, .16, 0, as, LS); cil(.1, .12, 14, 0xc9ced2, 0, .76, 0, as); [0x3f8a33, 0xf4f1ea, 0xd8432c].forEach((c, k) => caja(.04, 2, 1.3, c, .06, 12.4, .65 + k * 1.3, as, LS));
    const gl = grupo(7, 0, 6, 0, g); personaMW({ i: 6, atuendo: 4, pose: 'parado', p: gl }); for (let i = 0; i < 7; i++) { const c = elegir(r, [0xd8432c, 0xf2c23a, 0x2f6db0, 0x3f8a33, 0xc23a6a]); esf(.32, c, (r() - .5) * 1.4, 3 + r() * 1.2, (r() - .5) * 1.4, gl); }
    for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, rr = 6 + r() * 12; personaMW({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, ry: r() * 6, i, atuendo: i % 10, pose: r() < .6 ? 'camina' : 'parado', p: g }); }
    return g;
  }

  // ── Deporte: alberca pública, estadio con gradas en anillo y techo, unidad deportiva ─────────────────────────
  const PIEL = [0xe7b98f, 0xc98e63, 0xa96d47, 0xf0c9a2];
  function camastro(x, z, ry, p, c = 0xf4f1ea) { const g = grupo(x, 0, z, ry, p); [[-.25, -.8], [.25, -.8], [-.25, .8], [.25, .8]].forEach(([a, b]) => caja(.05, .3, .05, 0x8f949a, a, 0, b, g, LS)); caja(.62, .06, 1.3, c, 0, .3, .25, g, LS); const re = caja(.62, .06, .7, c, 0, .3, -.6, g, LS); re.rotation.x = .55; re.position.y = .55; return g; }
  function sillaSalvavidas(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]].forEach(([a, b]) => { const pt = caja(.1, 2.4, .1, 0xf4f1ea, a, 0, b, g, LS); pt.rotation.x = b * .12; }); for (let k = 0; k < 4; k++) caja(.9, .06, .1, 0xf4f1ea, 0, k * .5 + .3, .62 - k * .03, g, LS); caja(1, .1, .8, 0xd8432c, 0, 2.4, 0, g, LS); caja(1, .6, .08, 0xd8432c, 0, 2.5, -.4, g, LS); personaMW({ y: 0, i: 3, atuendo: 2, pose: 'sentado', p: grupo(0, 2.5, 0, 0, g) }); return g; }
  function nadador(x, z, p, i) { const g = grupo(x, 0, z, (i * 1.7) % 6, p); esf(.2, PIEL[i % 4], 0, .42, 0, g); esf(.21, [0xd8432c, 0x2f6db0, 0xf2c23a, 0x2b2b2e][i % 4], 0, .5, -.02, g); [-1, 1].forEach((s) => { const b = caja(.1, .08, .55, PIEL[i % 4], s * .32, .3, -.2 * s, g, LS); b.rotation.y = s * .4; }); return g; }

  function alberca({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(97) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 46, D = 36; caja(W + 4, .06, D + 4, 0xb9b4aa, 0, 0, 0, g, LS); caja(W, .12, D, 0xe6dccb, 0, 0, 0, g, LS);
    // barda con reja y portón de acceso
    for (let a = -W / 2; a <= W / 2; a += 2.3) [-1, 1].forEach((s) => cil(.05, .05, 2.2, 0x2b2b2e, a, 0, s * D / 2, g)); for (let b = -D / 2; b <= D / 2; b += 2.3) [-1, 1].forEach((s) => cil(.05, .05, 2.2, 0x2b2b2e, s * W / 2, 0, b, g));
    [-1, 1].forEach((s) => { caja(W, .06, .06, 0x2b2b2e, 0, 2.1, s * D / 2, g, LS); caja(.06, .06, D, 0x2b2b2e, s * W / 2, 2.1, 0, g, LS); caja(W, .5, .2, 0xd8c7a8, 0, 0, s * D / 2, g, LS); caja(.2, .5, D, 0xd8c7a8, s * W / 2, 0, 0, g, LS); });
    // alberca semiolímpica: 25 × 12.5 con 5 carriles, boyas, bancos de salida, escaleras y fosa con trampolín
    const al = grupo(-5, 0, 3, 0, g); caja(28, .22, 15.5, 0xf4f1ea, 0, 0, 0, al, LS); caja(25, .24, 12.5, 0x3f9fd0, 0, 0, 0, al, LS); caja(24.6, .245, 12.1, 0x5cb8e0, 0, 0, 0, al, LS);
    for (let k = 0; k < 5; k++) caja(22, .25, .25, 0x2f6db0, 0, 0, -5 + k * 2.5, al, LS);
    for (let k = 1; k < 5; k++) for (let a = -12; a <= 12; a += .8) esf(.13, Math.abs(a) > 9 ? 0xd8432c : (Math.round(a / .8) % 2 ? 0xf4f1ea : 0x2f6db0), a, .3, -6.25 + k * 2.5, al);
    for (let k = 0; k < 5; k++) { const sb = caja(.6, .7, .6, 0xf4f1ea, -13.2, 0, -5 + k * 2.5, al, LS); sb.rotation.z = -.1; caja(.62, .12, .62, 0x2f6db0, -13.2, .7, -5 + k * 2.5, al, LS); }
    [[-11, -1], [11, -1], [-11, 1], [11, 1]].forEach(([a, s]) => [-.3, .3].forEach((q) => { const t = T.malla(new THREE.TorusGeometry(.35, .04, 6, 10, Math.PI), 0xc9ced2, a + q, .6, s * 6.4, al); t.rotation.y = Math.PI / 2; }));
    caja(.8, .35, 2.4, 0x2f6db0, 13.6, 0, 0, al, LS); const tr = caja(3, .12, .6, 0xf4f1ea, 12.3, .5, 0, al, LS); tr.rotation.z = .04;
    for (let i = 0; i < 9; i++) nadador(-10 + r() * 21, -5.6 + r() * 11.2, al, i);
    sillaSalvavidas(-5, -4.6, 0, g);
    // chapoteadero para niños con hongo de agua
    const ch = grupo(15, 0, 10, 0, g); T.malla(new THREE.CylinderGeometry(4.2, 4.2, .3, 28), 0xf4f1ea, 0, .15, 0, ch); T.malla(new THREE.CylinderGeometry(3.8, 3.8, .32, 28), 0x7fcbe8, 0, .16, 0, ch); cil(.15, .2, 2, 0xf2c23a, 0, 0, 0, ch); T.malla(new THREE.SphereGeometry(1.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xd8432c, 0, 2, 0, ch);
    for (let i = 0; i < 4; i++) nino(15 + Math.cos(i * 1.6) * 2.6, 10 + Math.sin(i * 1.6) * 2.6, g, i + 2, 'parado', i);
    // vestidores con franja azul, letrero y regaderas exteriores
    const v = grupo(-5, 0, -D / 2 + 4.2, 0, g); caja(24, 3.4, 5.6, 0xf4f1ea, 0, 0, 0, v, LS); caja(24.4, .3, 6, 0xd8d3c8, 0, 3.4, 0, v, LS); caja(24.02, .6, 5.62, 0x2f6db0, 0, 2.3, 0, v, LS);
    caja(7, 1.2, .1, 0x2f6db0, 0, 3.7, 2.4, v, LS); caja(6.4, .7, .12, 0xf4f1ea, 0, 3.95, 2.42, v, LS); [-8, -3, 3, 8].forEach((a) => caja(1.2, 2.1, .06, 0x5a5d63, a, 0, 2.82, v, LS));
    for (let k = 0; k < 4; k++) { cil(.05, .05, 2.4, 0xc9ced2, -10 + k * 1.2 + 14, 0, 3.9, v); caja(.3, .06, .3, 0xc9ced2, -10 + k * 1.2 + 14, 2.4, 3.8, v, LS); }
    // camastros con sombrillas y palmeras en las esquinas
    for (let k = 0; k < 7; k++) { camastro(-17 + k * 3.2, D / 2 - 3.2, Math.PI, g); if (k % 2 === 0) sombrilla(-15.4 + k * 3.2, D / 2 - 4.2, elegir(r, [0xd8432c, 0x2f6db0, 0xf2c23a, 0x3f8a33]), g, 1.4); }
    for (let k = 0; k < 4; k++) personaMW({ x: -16 + k * 6.4, z: D / 2 - 3.4, ry: Math.PI, i: k + 1, atuendo: (k * 3) % 10, pose: 'sentado', p: g });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => palma(s * (W / 2 - 2.5), t * (D / 2 - 2.5), { s: 1, p: g }));
    for (let i = 0; i < 4; i++) personaMW({ x: 12 + r() * 6, z: -6 + r() * 8, ry: r() * 6, i: i + 4, atuendo: i * 2, pose: 'camina', p: g });
    return g;
  }

  // anillo elíptico extruido (gradas, fachada y techo del estadio)
  function anillo(a0, b0, a1, b1, alto, c, y, p, o = {}) { const s = new THREE.Shape(); s.absellipse(0, 0, a1, b1, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absellipse(0, 0, a0, b0, 0, Math.PI * 2, true); s.holes.push(h); return T.malla(new THREE.ExtrudeGeometry(s, { depth: alto, bevelEnabled: false, curveSegments: 48 }), c, 0, y, 0, p, { rx: -Math.PI / 2, ...o }); }
  function torreLuz(x, z, p, h = 22, ry = 0) { const g = grupo(x, 0, z, ry, p); cil(.35, .5, h, 0x9aa0a6, 0, 0, 0, g); caja(4, 2.4, .3, 0x5a5d63, 0, h, 0, g, LS); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) caja(.7, .55, .1, 0xfff0b8, -1.5 + i, h + .25 + j * .75, .2, g, { liso: true, crudo: true }); return g; }

  function estadio({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(109) } = {}) {
    const g = grupo(x, 0, z, ry, p), A = 37, B = 27, F = 11, dr = 1.25, dh = .62;
    caja(2 * (A + F * dr) + 26, .06, 2 * (B + F * dr) + 26, 0xb9b4aa, 0, 0, 0, g, LS); T.malla(new THREE.CircleGeometry(1, 48), 0x6f9a45, 0, .07, 0, g, { rx: -Math.PI / 2 }).scale.set(A, B, 1);
    const ca = cancha({ p: g }); ca.scale.set(1.5, 1, 1.5);
    anillo(A - 2.4, B - 2.4, A, B, .1, 0xb4553b, 0, g); // pista de tartán alrededor
    // gradas: 11 escalones en anillo con colores por bloque (rojo abajo, blanco, azul arriba)
    for (let k = 0; k < F; k++) anillo(A + k * dr, B + k * dr, A + (k + 1) * dr, B + (k + 1) * dr, 1.2 + k * dh, k < 4 ? 0xd8432c : k < 7 ? 0xf4f1ea : 0x2f6db0, 0, g);
    anillo(A - .3, B - .3, A, B, 1.6, 0xc9c6bf, 0, g); // muro de la cancha
    const AO = A + F * dr, BO = B + F * dr, HT = 1.2 + F * dh;
    anillo(AO, BO, AO + .9, BO + .9, HT + 1.2, 0xc9c6bf, 0, g); // fachada
    // pasillos (escaleras) y afición en las gradas
    for (let i = 0; i < 20; i++) { const t = i / 20 * Math.PI * 2; for (let k = 0; k < F; k++) { const ra = A + (k + .5) * dr, rb = B + (k + .5) * dr; caja(.8, .06, 1.1, 0x9a9690, Math.cos(t) * ra, 1.2 + k * dh, Math.sin(t) * rb, g, LS).rotation.y = -t; } }
    for (let i = 0; i < 340; i++) { const t = r() * Math.PI * 2, k = r() * F | 0, ra = A + (k + .5) * dr, rb = B + (k + .5) * dr; if (Math.abs(((t / (Math.PI * 2) * 20) % 1) - .5) > .44) continue; esf(.3, elegir(r, [0xd8432c, 0xf4f1ea, 0x2f6db0, 0xf2c23a, 0x3f8a33, 0x2b2b2e]), Math.cos(t) * ra, 1.2 + k * dh + .3, Math.sin(t) * rb, g); }
    // techo: 24 mástiles con ménsulas radiales y cubierta translúcida en anillo
    const HR = HT + 6;
    for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2, cx = Math.cos(t) * (AO + .6), cz = Math.sin(t) * (BO + .6); cil(.3, .35, HR + 2, 0xe9eaec, cx, 0, cz, g); const L = 13, m = caja(L, .4, .4, 0xe9eaec, Math.cos(t) * (AO + .6 - L / 2 + 1), HR, Math.sin(t) * (BO + .6 - L / 2 + 1), g, LS); m.rotation.y = -Math.atan2(Math.sin(t) * BO, Math.cos(t) * AO); const tir = caja(L, .1, .1, 0x9aa0a6, Math.cos(t) * (AO + .6 - L / 2 + 1), HR + 1.6, Math.sin(t) * (BO + .6 - L / 2 + 1), g, LS); tir.rotation.y = m.rotation.y; tir.rotation.z = .12; }
    anillo(AO - 11, BO - 11, AO + 1.4, BO + 1.4, .25, 0xf4f1ea, HR + .4, g, { vidrio: true }); anillo(AO - 11.4, BO - 11.4, AO - 10.6, BO - 10.6, .5, 0xd8432c, HR + .2, g);
    // marcador, torres de luz, accesos y gente afuera
    const mc = grupo(-AO + 3, HR + 1, 0, Math.PI / 2, g); caja(12, 4.2, .5, 0x2b2b2e, 0, 0, 0, mc, LS); caja(11, 3.4, .1, 0x1d3550, 0, .4, .3, mc, LS); [-3, 3].forEach((a) => caja(2.2, 1.6, .05, 0xf2c23a, a, 1.3, .36, mc, { liso: true, crudo: true }));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => torreLuz(s * (AO + 6), t * (BO + 6), g, HR + 10, Math.atan2(s, t) + Math.PI));
    [0, Math.PI].forEach((t) => { const ac = grupo(0, 0, Math.cos(t) * (BO + 1.4), t, g); caja(8, 4, .4, 0x5a5d63, 0, 0, 0, ac, LS); caja(9.4, .6, 1.4, 0xd8432c, 0, 4, .4, ac, LS); });
    for (let i = 0; i < 16; i++) { const t = r() * Math.PI * 2, rr = 1 + 4 + r() * 6; personaMW({ x: Math.cos(t) * (AO + rr), z: Math.sin(t) * (BO + rr), ry: r() * 6, i, atuendo: i % 10, pose: 'camina', p: g }); }
    for (let i = 0; i < 22; i++) { const s = i < 11 ? -1 : 1; personaMW({ x: (r() - .5) * 46, z: (r() - .5) * 30, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, i: i % 8, atuendo: s > 0 ? 0 : 7, pose: i % 3 ? 'camina' : 'parado', p: g }); }
    return g;
  }

  // ── Unidad deportiva: fútbol, básquet y pádel ──
  function aro(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); cil(.12, .14, 3.3, 0x2f6db0, 0, 0, -1.2, g); caja(.15, .15, 1, 0x2f6db0, 0, 3.1, -.65, g, LS); caja(1.8, 1.05, .06, 0xf4f1ea, 0, 2.7, -.1, g, LS); caja(.6, .45, .07, 0xd8432c, 0, 2.9, -.1, g, LS); T.malla(new THREE.TorusGeometry(.23, .025, 6, 16), 0xe8662c, 0, 3.05, .2, g, { rx: Math.PI / 2 }); return g; }
  function canchaBasquet({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 28, D = 15, L = (w, d, a, b) => caja(w, .02, d, 0xf6f3ec, a, .14, b, g, { liso: true, crudo: true });
    caja(W + 4, .1, D + 4, 0x3f8a5a, 0, 0, 0, g, LS); caja(W, .12, D, 0x2f6db0, 0, 0, 0, g, LS); [-1, 1].forEach((s) => caja(5.8, .13, 4.9, 0xd8432c, s * (W / 2 - 2.9), 0, 0, g, LS));
    L(W, .1, 0, D / 2); L(W, .1, 0, -D / 2); L(.1, D, W / 2, 0); L(.1, D, -W / 2, 0); L(.1, D, 0, 0); T.malla(new THREE.RingGeometry(1.7, 1.8, 32), 0xf6f3ec, 0, .16, 0, g, { crudo: true, rx: -Math.PI / 2 });
    [-1, 1].forEach((s) => { T.malla(new THREE.RingGeometry(6.6, 6.7, 32, 1, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), 0xf6f3ec, s * (W / 2 - 1.6), .16, 0, g, { crudo: true, rx: -Math.PI / 2 }); aro(s * (W / 2), 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, g); });
    return g;
  }
  function canchaPadel({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 20, D = 10, L = (w, d, a, b) => caja(w, .02, d, 0xf6f3ec, a, .14, b, g, { liso: true, crudo: true });
    caja(W + 1, .1, D + 1, 0x5a5d63, 0, 0, 0, g, LS); caja(W, .12, D, 0x2f7fb8, 0, 0, 0, g, LS); L(.08, D, 6.95, 0); L(.08, D, -6.95, 0); L(13.9, .08, 0, 0);
    caja(.04, .9, D, 0x2b2b2e, 0, .12, 0, g, LS); caja(.06, .06, D + .2, 0xf4f1ea, 0, 1, 0, g, LS); [-1, 1].forEach((s) => cil(.05, .05, 1, 0x2b2b2e, 0, 0, s * (D / 2 + .1), g));
    // muros de cristal al fondo y en los primeros 2 m de los lados; malla metálica arriba y en el centro
    [-1, 1].forEach((s) => { caja(.08, 3, D, 0xa9d4ea, s * W / 2, .12, 0, g, { liso: true, vidrio: true }); caja(.06, 1, D, 0x5a5d63, s * W / 2, 3.12, 0, g, { liso: true, vidrio: true });
      [-1, 1].forEach((t) => { caja(2, 3, .08, 0xa9d4ea, s * (W / 2 - 1), .12, t * D / 2, g, { liso: true, vidrio: true }); caja(W - 4, 3, .04, 0x5a5d63, 0, .12, t * D / 2, g, { liso: true, vidrio: true }); }); });
    for (let a = -W / 2; a <= W / 2; a += 2) [-1, 1].forEach((t) => cil(.06, .06, 4, 0x2b2b2e, a, 0, t * D / 2, g)); for (let b = -D / 2; b <= D / 2; b += 2.5) [-1, 1].forEach((s) => cil(.06, .06, 4.1, 0x2b2b2e, s * W / 2, 0, b, g));
    [[-5, 1, 3], [-4, -2, 7], [5, 2, 1], [4, -1, 9]].forEach(([a, b, i]) => personaMW({ x: a, z: b, ry: a < 0 ? Math.PI / 2 : -Math.PI / 2, i, atuendo: i, pose: 'parado', p: g }));
    return g;
  }
  function gradita(x, z, ry, p, w = 20) { const g = grupo(x, 0, z, ry, p); for (let k = 0; k < 4; k++) caja(w, .45 + k * .45, 1, k % 2 ? 0xc9c6bf : 0xb9b4aa, 0, 0, -k, g, LS); caja(w + .4, .2, 4.4, 0xf4f1ea, 0, 4.2, -1.8, g, LS); [-1, 1].forEach((s) => cil(.1, .1, 4.2, 0x8f949a, s * w / 2, 0, -1.8 + 1.8, g)); return g; }

  function unidadDeportiva({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(113) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 112, D = 74; caja(W + 4, .06, D + 4, 0xb9b4aa, 0, 0, 0, g, LS); caja(W, .08, D, 0x93ad55, 0, 0, 0, g, LS);
    // andador perimetral y central (para trotar)
    [[0, D / 2 - 2, W - 2, 2.4], [0, -D / 2 + 2, W - 2, 2.4], [-2, 0, 2.4, D - 2]].forEach(([a, b, w, d]) => caja(w, .1, d, 0xd8c7a8, a, 0, b, g, LS)); [-1, 1].forEach((s) => caja(2.4, .1, D - 2, 0xd8c7a8, s * (W / 2 - 2), 0, 0, g, LS));
    // fútbol con gradas techadas y porterías
    const fu = cancha({ x: -29, z: -3, p: g }); fu.scale.set(1.4, 1, 1.4); gradita(-29, 20.5, Math.PI, g, 30);
    for (let i = 0; i < 18; i++) personaMW({ x: -29 + (r() - .5) * 40, z: -3 + (r() - .5) * 24, ry: r() * 6, i: i % 9, atuendo: i < 9 ? 0 : 7, pose: i % 4 ? 'camina' : 'parado', p: g });
    for (let i = 0; i < 10; i++) personaMW({ x: -42 + i * 2.8, z: 21.4 + (i % 2), ry: Math.PI, i, atuendo: (i * 3) % 10, pose: 'sentado', p: grupo(0, .9 + (i % 2) * .45, 0, 0, g) });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, t]) => torreLuz(-29 + s * 25, -3 + t * 17.5, g, 16, Math.atan2(s, t) + Math.PI));
    // dos canchas de básquet
    canchaBasquet({ x: 17, z: -22, p: g }); canchaBasquet({ x: 17, z: -4, p: g });
    for (let i = 0; i < 8; i++) personaMW({ x: 17 + (r() - .5) * 22, z: (i < 4 ? -22 : -4) + (r() - .5) * 10, ry: r() * 6, i: i + 1, atuendo: (i * 2) % 10, pose: i % 3 ? 'camina' : 'senala', p: g });
    // dos canchas de pádel
    canchaPadel({ x: 39.5, z: -21, ry: Math.PI / 2, p: g }); canchaPadel({ x: 51, z: -21, ry: Math.PI / 2, p: g });
    // vestidores, estacionamiento, árboles y faroles
    const v = grupo(17, 0, 14, 0, g); caja(24, 3.4, 8, 0xf4f1ea, 0, 0, 0, v, LS); caja(24.4, .3, 8.4, 0xd8d3c8, 0, 3.4, 0, v, LS); caja(24.02, .5, 8.02, 0x3f8a33, 0, 2.5, 0, v, LS); caja(8, 1.2, .1, 0x3f8a33, 0, 3.7, 4, v, LS); caja(7.4, .6, .12, 0xf4f1ea, 0, 4, 4.02, v, LS); [-7, -2, 2, 7].forEach((a) => caja(1.2, 2.1, .06, 0x5a5d63, a, 0, 4.03, v, LS));
    estacionamiento({ x: 45, z: 16, w: 22, d: 20, r, p: g });
    for (let i = 0; i < 26; i++) { const t = i / 26, s = i % 2 ? 1 : -1, tx = -W / 2 + 4 + t * (W - 8); if (Math.abs(tx - 45) < 13 && s > 0) continue; frondoso(tx, s * (D / 2 - 4.6), { s: .9 + r() * .3, r, p: g, pal: r() < .2 ? 'jacaranda' : 'verde' }); }
    for (let k = -3; k <= 3; k++) farolPlaza(k * 15, -D / 2 + 3.4, g);
    for (let i = 0; i < 6; i++) personaMW({ x: -W / 2 + 8 + i * 17, z: (i % 2 ? 1 : -1) * (D / 2 - 2), ry: Math.PI / 2, i: i + 2, atuendo: 6, pose: 'camina', p: g });
    return g;
  }

  // ── Movilidad: puente vehicular con paso a desnivel, periférico ──────────────────────────────────────────────
  const COCHES = [0xd8432c, 0xf4f1ea, 0x2f6db0, 0x2b2b2e, 0x9aa0a6, 0xf2c23a, 0x3f8a33];
  function luminaria(x, z, ry, p, h = 9, doble = false) { const g = grupo(x, 0, z, ry, p); cil(.12, .18, h, 0x9aa0a6, 0, 0, 0, g); (doble ? [-1, 1] : [1]).forEach((s) => { caja(.1, .1, 2.2, 0x9aa0a6, 0, h - .1, s * 1.1, g, LS); caja(.45, .14, .9, 0x5a5d63, 0, h - .2, s * 2.2, g, LS); caja(.35, .04, .7, 0xfff0b8, 0, h - .24, s * 2.2, g, { liso: true, crudo: true }); }); return g; }
  function muroJersey(largo, x, z, p, eje = 'x') { const g = grupo(x, 0, z, eje === 'z' ? Math.PI / 2 : 0, p); caja(largo, .35, .7, 0xd8d3c8, 0, 0, 0, g, LS); caja(largo, .55, .3, 0xd8d3c8, 0, .35, 0, g, LS); return g; }
  function defensa(largo, x, z, p, eje = 'x') { const g = grupo(x, 0, z, eje === 'z' ? Math.PI / 2 : 0, p); caja(largo, .3, .08, 0xc9ced2, 0, .45, 0, g, LS); for (let a = -largo / 2; a <= largo / 2; a += 2) caja(.12, .7, .12, 0x8f949a, a, 0, -.08, g, LS); return g; }
  function carrilesX(largo, z0, n, ancho, p, r, sentido = 1, c = 0xf6f3ec) { for (let k = 1; k < n; k++) for (let a = -largo / 2 + 1; a < largo / 2; a += 6) caja(3, .02, .14, c, a, .06, z0 + k * ancho, p, { liso: true, crudo: true }); for (let k = 0; k < n; k++) { const m = 1 + (r() * 2.5 | 0); for (let j = 0; j < m; j++) T.carro(-largo / 2 + 4 + r() * (largo - 8), z0 + (k + .5) * ancho, sentido > 0 ? Math.PI / 2 : -Math.PI / 2, elegir(r, COCHES), r() < .25 ? 'pickup' : 'sedan', p); } }

  function puenteVehicular({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(127) } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 7, S = 14, R = 44, Wd = 12, ang = Math.atan(H / (R - S)), Lr = Math.hypot(H, R - S);
    caja(110, .04, 120, 0xb9b4aa, 0, 0, 0, g, LS);
    // avenida que pasa abajo (con cortes en el camellón para las laterales) y laterales a nivel de calle
    avenida({ largo: 110, r, p: g, cortes: [[-14, -7], [7, 14]] }); [-1, 1].forEach((s) => calle({ x: s * 10.5, largo: 120, ancho: 7, eje: 'z', r, p: g, cortes: [[-12, 12]] }));
    [-1, 1].forEach((s) => { cebra(s * 10.5, -12, 'z', 7, g); cebra(s * 10.5, 12, 'z', 7, g); });
    // terraplenes con muro de contención (concreto con juntas) y rampas de asfalto
    [-1, 1].forEach((s) => { const sh = new THREE.Shape([new THREE.Vector2(s * S, 0), new THREE.Vector2(s * R, 0), new THREE.Vector2(s * S, H)]); T.malla(new THREE.ExtrudeGeometry(sh, { depth: Wd, bevelEnabled: false }), 0xc9c6bf, Wd / 2, 0, 0, g, { ry: -Math.PI / 2 });
      for (let a = S + 3; a < R; a += 3) [-1, 1].forEach((t) => caja(.05, H * (R - a) / (R - S), .3, 0xa9a59c, t * (Wd / 2 + .01), 0, s * a, g, LS));
      const rp = caja(Wd, .25, Lr, ASF, 0, 0, s * (S + R) / 2, g, LS); rp.position.y = H / 2 + .12; rp.rotation.x = s * ang;
      [-1, 1].forEach((t) => { const pr = caja(.35, .9, Lr, 0xe6e2d8, t * (Wd / 2 - .17), 0, s * (S + R) / 2, g, LS); pr.position.y = H / 2 + .6; pr.rotation.x = s * ang; });
      for (let a = S + 2; a < R - 1; a += 5) { const yy = H * (R - a) / (R - S) + .27; caja(.14, .02, 2.5, 0xf6f3ec, 0, yy, s * a, g, { liso: true, crudo: true }).rotation.x = s * ang; }
      caja(Wd, .05, 12, ASF, 0, 0, s * (R + 6), g, LS); });
    // tablero sobre la avenida: trabes, cabezal y dos columnas en el camellón
    caja(Wd + .6, 1.1, 2 * S, 0xd8d3c8, 0, H - 1.1, 0, g, LS); caja(Wd, .25, 2 * S, ASF, 0, H, 0, g, LS); [-1, 1].forEach((t) => { caja(.35, .9, 2 * S, 0xe6e2d8, t * (Wd / 2 - .17), H + .25, 0, g, LS); caja(.36, .12, 2 * S, 0xd8432c, t * (Wd / 2 - .17), H + 1.1, 0, g, LS); });
    for (let a = -S + 2; a < S; a += 5) caja(.14, .02, 2.5, 0xf6f3ec, 0, H + .26, a, g, { liso: true, crudo: true });
    [-4.5, -1.5, 1.5, 4.5].forEach((a) => caja(.9, .8, 2 * S - .2, 0xc9c6bf, a, H - 1.9, 0, g, LS)); caja(Wd + 1, 1, 1.6, 0xc9c6bf, 0, H - 2.9, 0, g, LS); [-3.5, 3.5].forEach((a) => cil(.75, .75, H - 2.9, 0xd8d3c8, a, 0, 0, g));
    [-1, 1].forEach((s) => caja(Wd + .8, H, 1, 0xc9c6bf, 0, 0, s * S, g, LS)); // estribos
    // luminarias, coches arriba, en las rampas y abajo
    for (let a = -R + 6; a <= R - 6; a += 11) { const yy = Math.abs(a) <= S ? H + .25 : H * (R - Math.abs(a)) / (R - S) + .25; const l = luminaria(Wd / 2 - .2, a, -Math.PI / 2, g, 7); l.position.y = yy; }
    [[-2.6, -8, 0], [2.6, 6, Math.PI], [-2.6, 24, 0], [2.6, -30, Math.PI]].forEach(([a, b, rr]) => { const yy = Math.abs(b) <= S ? H + .25 : H * (R - Math.abs(b)) / (R - S) + .25, c = T.carro(a, b, rr, elegir(r, COCHES), 'sedan', g); c.position.y = yy; if (Math.abs(b) > S) c.rotation.x = Math.sign(b) * ang; });
    for (let i = 0; i < 6; i++) T.carro(-40 + i * 15 + r() * 4, (i % 2 ? 1 : -1) * (3 + (r() < .5 ? 0 : 3.5)), i % 2 ? -Math.PI / 2 : Math.PI / 2, elegir(r, COCHES), r() < .3 ? 'pickup' : 'sedan', g);
    [-1, 1].forEach((s) => T.carro(s * 10.5 + s * 1.6, 30 * s, s > 0 ? Math.PI : 0, elegir(r, COCHES), 'sedan', g)); microbus(-25, 3, Math.PI / 2, g);
    for (let i = 0; i < 6; i++) personaMW({ x: (i % 2 ? 1 : -1) * 15.2, z: -10 + i * 4 + r() * 2, ry: r() < .5 ? 0 : Math.PI, i: i + 1, atuendo: (i * 3) % 10, pose: 'camina', p: g });
    return g;
  }

  function periferico({ x = 0, z = 0, ry = 0, largo = 100, p = raiz, r = semilla(131) } = {}) {
    const g = grupo(x, 0, z, ry, p), n = 4, an = 3.5, ac = 2.6, cam = 1.6, half = n * an + ac + cam / 2;
    caja(largo, .04, 2 * half + 20, 0x93ad55, 0, 0, 0, g, LS); caja(largo, .06, 2 * half, ASF, 0, 0, 0, g, LS);
    [-1, 1].forEach((s) => { const z0 = s > 0 ? cam / 2 : -cam / 2 - n * an;
      carrilesX(largo, z0, n, an, g, r, s > 0 ? -1 : 1); caja(largo, .065, ac, 0x7a7a7e, 0, 0, s * (cam / 2 + n * an + ac / 2), g, LS);
      caja(largo, .02, .18, 0xf2c23a, 0, .065, s * (cam / 2 + .25), g, { liso: true, crudo: true }); caja(largo, .02, .18, 0xf6f3ec, 0, .065, s * (cam / 2 + n * an), g, { liso: true, crudo: true });
      defensa(largo, 0, s * (half + .3), g); for (let a = -largo / 2 + 6; a < largo / 2; a += 7) frondoso(a + (r() - .5) * 3, s * (half + 5 + r() * 4), { s: .8 + r() * .4, r, p: g }); });
    muroJersey(largo, 0, 0, g); for (let a = -largo / 2 + 8; a < largo / 2; a += 16) luminaria(a, 0, 0, g, 11, true);
    // pórtico de señalamiento verde sobre los carriles de ida y una patrulla en el acotamiento
    const pt = grupo(-largo / 4, 0, 0, 0, g); [cam / 2 + .3, half + .8].forEach((b) => cil(.3, .35, 7.8, 0x9aa0a6, 0, 0, b, pt)); caja(.5, .5, half + .6, 0x9aa0a6, 0, 7.4, (cam / 2 + half + 1.1) / 2, pt, LS);
    [[4.2, 6.4], [10.8, 5]].forEach(([b, w]) => { caja(.15, 2.6, w, 0x2f7a4a, .3, 5.2, b, pt, LS); for (let k = 0; k < 3; k++) caja(.02, .22, w * (.5 + (k % 2) * .25), 0xf4f1ea, .39, 7.2 - k * .7, b, pt, { liso: true, crudo: true }); caja(.02, .6, .6, 0xf4f1ea, .39, 5.5, b + w / 2 - .6, pt, { liso: true, crudo: true }); });
    patrulla(largo / 4, half - ac / 2 - .2, -Math.PI / 2, g);
    return g;
  }

  // ── Movilidad: tren ligero elevado con estación ──────────────────────────────────────────────────────────────
  function vagonLigero(x, z, ry, p, y = 0, n = 2) {
    const g = grupo(x, y, z, ry, p), L = 14;
    for (let k = 0; k < n; k++) { const zc = (k - (n - 1) / 2) * (L + .6), v = grupo(0, 0, zc, 0, g);
      [-1, 1].forEach((s) => caja(2.2, .55, 2.6, 0x2b2b2e, 0, .2, s * (L / 2 - 2.6), v, LS)); // bogies
      caja(2.65, 2.7, L, 0xf4f1ea, 0, .75, 0, v, LS); caja(2.67, .35, L - .4, 0xd8432c, 0, 1.15, 0, v, LS); caja(2.68, 1, L - 1.4, 0x34495e, 0, 2, 0, v, LS);
      for (let a = -L / 2 + 2.5; a < L / 2 - 1; a += 3.4) [-1, 1].forEach((s) => caja(.04, 1, .08, 0xf4f1ea, s * 1.34, 2, a, v, { liso: true, crudo: true }));
      [-3.2, 3.2].forEach((a) => [-1, 1].forEach((s) => caja(.05, 2.1, 1.3, 0x5a6b78, s * 1.33, .95, a, v, { liso: true, crudo: true }))); // puertas
      caja(2.3, .35, L - 3, 0xdcd8cf, 0, 3.45, 0, v, LS);
      [-1, 1].forEach((s) => { if ((s < 0 && k === 0) || (s > 0 && k === n - 1)) { caja(2.5, 1.2, .08, 0x34495e, 0, 1.9, s * (L / 2 + .02), v, { liso: true, crudo: true }); [-.8, .8].forEach((t) => caja(.35, .18, .05, 0xfff0b8, t, 1.05, s * (L / 2 + .04), v, { liso: true, crudo: true })); } });
      // pantógrafo
      const pg = grupo(0, 3.8, 0, 0, v); [-1, 1].forEach((s) => { const b = caja(.08, 1.6, .08, 0x5a5d63, 0, 0, 0, pg, LS); b.position.set(0, .75, s * .45); b.rotation.x = s * .55; }); caja(1.6, .06, .12, 0x5a5d63, 0, 1.45, 0, pg, LS);
    }
    return g;
  }
  function trenLigero({ x = 0, z = 0, ry = 0, largo = 120, p = raiz, r = semilla(137) } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 9, W = 9.6, vias = [-2.2, 2.2], EL = 40, PW = 3;
    caja(largo, .04, 44, 0xb9b4aa, 0, 0, 0, g, LS);
    avenida({ largo, r, p: g, cortes: [[-EL / 2 - 2, EL / 2 + 2]] }); caja(EL + 4, .2, 4, 0xd9d0c3, 0, 0, 0, g, LS); caja(EL + 3.6, .23, 3.6, PASTO, 0, 0, 0, g, LS);
    for (let i = 0; i < 8; i++) T.carro(-largo / 2 + 8 + i * 14 + r() * 4, (i % 2 ? 1 : -1) * (3.5 + (r() < .5 ? 0 : 3.5)), i % 2 ? -Math.PI / 2 : Math.PI / 2, elegir(r, COCHES), r() < .25 ? 'pickup' : 'sedan', g);
    microbus(30, -7, Math.PI / 2, g); taxi(-34, 7, -Math.PI / 2, g);
    // viaducto: columnas con capitel en el camellón y trabe cajón
    for (let a = -largo / 2 + 7; a < largo / 2; a += 15) { if (Math.abs(a) < EL / 2 + 2) continue; cil(.85, .95, H - 2.2, 0xd8d3c8, a, 0, 0, g); caja(2.4, 1, 6, 0xc9c6bf, a, H - 2.6, 0, g, LS); }
    caja(largo, 1.6, 7, 0xc9c6bf, 0, H - 1.6, 0, g, LS); caja(largo, .3, W, 0xd8d3c8, 0, H, 0, g, LS);
    [-1, 1].forEach((s) => { tramos(largo, [[-EL / 2, EL / 2]]).forEach(([a0, a1]) => { caja(a1 - a0, 1.1, .3, 0xe6e2d8, (a0 + a1) / 2, H + .3, s * (W / 2 - .15), g, LS); caja(a1 - a0, .12, .32, 0xd8432c, (a0 + a1) / 2, H + 1.3, s * (W / 2 - .15), g, LS); }); });
    // vías: balasto, durmientes y rieles
    vias.forEach((t) => { caja(largo, .2, 3, 0x8f8a82, 0, H + .3, t, g, LS); for (let a = -largo / 2 + .5; a < largo / 2; a += 1.2) caja(.3, .1, 2.4, 0x6b5a4a, a, H + .5, t, g, { liso: true, crudo: true }); [-.72, .72].forEach((u) => caja(largo, .16, .08, 0xb0b4b8, 0, H + .6, t + u, g, { liso: true, crudo: true })); });
    // catenaria: postes al centro con brazos a cada vía e hilo de contacto
    for (let a = -largo / 2 + 4; a < largo / 2; a += 12) { cil(.14, .18, 6.4, 0x9aa0a6, a, H + .3, 0, g); caja(.12, .12, 6, 0x9aa0a6, a, H + 6.1, 0, g, LS); }
    vias.forEach((t) => caja(largo, .04, .04, 0x3a3c42, 0, H + 5.7, t, g, { liso: true, crudo: true }));
    for (let a = -EL / 2 + 3; a < EL / 2; a += 8.5) { cil(.85, .95, H - 2.4, 0xd8d3c8, a, 0, 0, g); caja(2.4, 1.2, 2 * (W / 2 + PW) + .4, 0xc9c6bf, a, H - 2.4, 0, g, LS); }
    // estación: andenes laterales sobre ménsulas, techo de lámina, puentes y escaleras a las banquetas
    const est = grupo(0, 0, 0, 0, g);
    [-1, 1].forEach((s) => { const zc = s * (W / 2 + PW / 2 - .5);
      caja(EL, 1.2, PW + 1, 0xc9c6bf, 0, H - .9, zc, est, LS); caja(EL, .1, PW, 0xd9cfc0, 0, H + .3, zc, est, LS); caja(EL, .02, .35, 0xf2c23a, 0, H + .4, s * (W / 2 - .25), est, { liso: true, crudo: true });
      for (let a = -EL / 2 + 3; a < EL / 2; a += 8.5) { cil(.12, .12, 4.4, 0x5a5d63, a, H + .4, s * (W / 2 + PW - .9), est); }
      caja(EL, .15, 1.1, 0xe6e2d8, 0, H + .4, s * (W / 2 + PW - .8), est, LS); caja(EL, 1.1, .1, 0x9fc3d6, 0, H + .55, s * (W / 2 + PW - .45), est, { liso: true });
      const tc = caja(EL + 2, .2, PW + 3.2, 0xd8432c, 0, 0, s * (W / 2 + PW / 2 - 1.6), est, LS); tc.position.y = H + 4.9; tc.rotation.x = s * .08;
      for (let a = -EL / 2 + 6; a < EL / 2 - 4; a += 10) { const bc = grupo(a, H + .4, s * (W / 2 + PW - 1.5), 0, est); caja(1.8, .45, .45, 0x5a5d63, 0, 0, 0, bc, LS); caja(1.8, .08, .5, 0xd8432c, 0, .45, 0, bc, LS); }
      caja(4, .9, .12, 0x2f6db0, 0, H + 3.4, s * (W / 2 + PW - .95), est, LS); caja(3.4, .3, .02, 0xf4f1ea, 0, H + 3.7, s * (W / 2 + PW - 1.02), est, { liso: true, crudo: true });
      // puente hacia la banqueta y escalera con descanso
      caja(2.4, .3, 5, 0xc9c6bf, EL / 2 - 3, H, s * (W / 2 + PW + 2), est, LS); [-1, 1].forEach((t) => caja(.1, 1.1, 5, 0x9fc3d6, EL / 2 - 3 + t * 1.15, H + .3, s * (W / 2 + PW + 2), est, { liso: true }));
      const zs = s * (W / 2 + PW + 5.2), nE = 30;
      for (let k = 0; k < nE; k++) caja(.55, .3, 2.2, 0xd8d3c8, EL / 2 - 3 - k * .55, H - (k + 1) * .3, zs, est, LS);
      for (let k = 0; k < nE; k++) caja(.55, (H - (k + 1) * .3) - 0, .3, 0xc9c6bf, EL / 2 - 3 - k * .55, 0, zs + s * 1.1, est, LS);
      const el = grupo(EL / 2 - .5, 0, s * (W / 2 + PW + 2.6), 0, est); caja(2.6, H + 3, 2.6, 0x9fc3d6, 0, 0, 0, el, LS); caja(2.8, .4, 2.8, 0xd8432c, 0, H + 3, 0, el, LS);
      for (let i = 0; i < 4; i++) personaMW({ x: -EL / 2 + 5 + i * 8 + r() * 3, z: s * (W / 2 + PW - 1.4) - s * r() * .6, ry: s > 0 ? Math.PI : 0, i: i + (s > 0 ? 5 : 1), atuendo: (i * 3 + (s > 0 ? 5 : 0)) % 10, pose: i % 3 ? 'parado' : 'camina', p: est }).position.y = H + .4;
    });
    // trenes: uno parado en la estación, otro llegando
    vagonLigero(-4, -2.2, Math.PI / 2, g, H + .7); vagonLigero(largo / 2 - 18, 2.2, -Math.PI / 2, g, H + .7);
    for (let i = 0; i < 6; i++) personaMW({ x: -44 + i * 5 + r() * 2, z: (i % 2 ? 1 : -1) * 11.5, ry: r() < .5 ? Math.PI / 2 : -Math.PI / 2, i: i + 2, atuendo: (i * 7) % 10, pose: 'camina', p: g });
    return g;
  }

  // ── Movilidad: vía de tren con vagones de carga y cruce a nivel ──────────────────────────────────────────────
  const osc = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  function bogieCarga(z, g) { caja(2.2, .6, 2.6, 0x2b2b2e, 0, .25, z, g, LS); [-.7, .7].forEach((a) => [-1, 1].forEach((s) => { const w = grupo(s * .75, .55, z + a, 0, g); T.malla(E.cil(.42, .42, .15), 0x3a3c42, 0, 0, 0, w, { rz: Math.PI / 2 }); })); }
  function vagonCarga(tipo, x, z, ry, p, c, L = 15) {
    const g = grupo(x, 0, z, ry, p); [-1, 1].forEach((s) => bogieCarga(s * (L / 2 - 2.2), g)); caja(2.8, .35, L, 0x2b2b2e, 0, .95, 0, g, LS);
    [-1, 1].forEach((s) => caja(.3, .3, .5, 0x5a5d63, 0, 1, s * (L / 2 + .2), g, LS)); // enganches
    if (tipo === 'caja') { caja(2.9, 3.2, L, c, 0, 1.3, 0, g, LS); caja(2.95, .15, L + .05, osc(c, .8), 0, 4.45, 0, g, LS); for (let a = -L / 2 + 1; a < L / 2; a += 1.5) [-1, 1].forEach((s) => caja(.04, 3.1, .1, osc(c, .82), s * 1.46, 1.35, a, g, { liso: true, crudo: true })); [-1, 1].forEach((s) => caja(.06, 2.8, 3, osc(c, .9), s * 1.47, 1.4, 0, g, LS)); }
    else if (tipo === 'tanque') { const t = T.malla(E.cil(1.45, 1.45, L - 1.2), c, 0, 2.75, 0, g, { rx: Math.PI / 2 }); [-1, 1].forEach((s) => esf(1.45, c, 0, 2.75, s * (L / 2 - .6), g).scale.set(1, 1, .35)); cil(.45, .45, .5, 0x5a5d63, 0, 4.15, 0, g); caja(.6, .06, L - 2, 0x9aa0a6, 0, 4.2, 0, g, LS); caja(1.6, .9, .02, 0xf4f1ea, 1.46, 2.3, 2, g, { liso: true, crudo: true }).rotation.y = Math.PI / 2; }
    else if (tipo === 'tolva') { caja(3, 2.4, L - 1, c, 0, 2.3, 0, g, LS); [-1, 0, 1].forEach((k) => { const h = caja(2.4, 1.2, 2.8, c, 0, 1.15, k * 4.4, g, LS); h.scale.set(1, 1, 1); }); for (let a = -L / 2 + 1.5; a < L / 2 - 1; a += 2.2) [-1, 1].forEach((s) => caja(.05, 2.3, .12, osc(c, .8), s * 1.51, 2.35, a, g, { liso: true, crudo: true })); caja(2.6, .05, L - 1.6, 0xb79a6a, 0, 4.7, 0, g, LS); }
    else if (tipo === 'plataforma') { caja(2.8, .25, L, 0x5a5d63, 0, 1.3, 0, g, LS); [-1, 1].forEach((s) => { const cc = elegir(semilla(L * 7 + s * 3 + (c & 255)), [0x2f6db0, 0xd8432c, 0x3f8a33, 0xe3a13a, 0x9aa0a6]); caja(2.5, 2.6, 6, cc, 0, 1.55, s * 3.3, g, LS); for (let a = -2.7; a <= 2.7; a += .6) [-1, 1].forEach((t) => caja(.04, 2.5, .08, osc(cc, .8), t * 1.26, 1.6, s * 3.3 + a, g, { liso: true, crudo: true })); }); }
    else if (tipo === 'gondola') { caja(2.9, 1.5, L, c, 0, 1.3, 0, g, LS); caja(2.6, .05, L - .3, 0x3a3c42, 0, 2.6, 0, g, LS); for (let a = -L / 2 + .8; a < L / 2; a += 1.2) [-1, 1].forEach((s) => caja(.05, 1.45, .1, osc(c, .78), s * 1.46, 1.32, a, g, { liso: true, crudo: true }));
      const rr = semilla(L * 13 + (c & 255)); for (let k = 0; k < 14; k++) { const m = esf(.5 + rr() * .3, elegir(rr, [0x8a6a4a, 0x7a7068, 0x9a948a]), (rr() - .5) * 1.8, 2.75, (rr() - .5) * (L - 2), g); m.scale.y = .55; } }
    else if (tipo === 'autos') { caja(3, .15, L, 0x5a5d63, 0, 1.3, 0, g, LS); [-1, 1].forEach((s) => { caja(.08, 4.1, L, c, s * 1.5, 1.3, 0, g, LS); for (let a = -L / 2 + .4; a < L / 2; a += .5) caja(.1, .05, .3, osc(c, .7), s * 1.52, 1.6 + (a * 7 & 7) * .45, a, g, { liso: true, crudo: true }); }); caja(3.1, .15, L, osc(c, .9), 0, 5.4, 0, g, LS); caja(2.8, .1, L - .2, 0x5a5d63, 0, 3.2, 0, g, LS);
      for (let k = 0; k < 3; k++) [1.45, 3.3].forEach((y) => { const a = T.carro(0, -L / 2 + 2.8 + k * (L - 5.6) / 2, 0, AUTOS[(k * 3 + (y > 2 ? 1 : 4)) % AUTOS.length], 'sedan', g); a.position.y = y; }); }
    else if (tipo === 'doble') { caja(2.8, .25, L, 0x5a5d63, 0, .75, 0, g, LS); const cs = [c, 0xd8432c, 0x3f8a33, 0x9aa0a6, 0x2f6db0, 0xe3a13a]; [[1.05, 2.6], [3.85, 2.6]].forEach(([y, h], n) => { const cc = cs[(n * 2 + (L | 0)) % cs.length]; caja(2.5, h, L - 1.2, cc, 0, y, 0, g, LS); for (let a = -L / 2 + 1; a < L / 2 - .5; a += .55) [-1, 1].forEach((t) => caja(.04, h - .1, .07, osc(cc, .8), t * 1.26, y + .05, a, g, { liso: true, crudo: true })); }); [-1, 1].forEach((s) => caja(2.9, 1.2, .2, 0x2b2b2e, 0, .9, s * (L / 2 - .4), g, LS)); }
    return g;
  }
  function locomotora(x, z, ry, p, c = 0xe3a13a) {
    const g = grupo(x, 0, z, ry, p), L = 21; [-1, 1].forEach((s) => { bogieCarga(s * 7, g); bogieCarga(s * 8.6, g); }); caja(3, .45, L, 0x2b2b2e, 0, .95, 0, g, LS);
    caja(2.6, 2.9, L - 7, c, 0, 1.4, -2, g, LS); caja(3, 3.4, 4.2, c, 0, 1.4, L / 2 - 4.6, g, LS); caja(2.6, 1.6, 2, c, 0, 1.4, L / 2 - 1.5, g, LS); caja(3.02, .9, 3.6, 0x34495e, 0, 3.6, L / 2 - 4.6, g, LS); caja(2.6, .9, .05, 0x34495e, 0, 3.6, L / 2 - 2.47, g, { liso: true, crudo: true });
    caja(3.04, .35, L, 0x2b2b2e, 0, 1.4, 0, g, LS); [-1, 1].forEach((s) => caja(.08, .9, L - .5, 0xf4f1ea, s * 1.5, 1.85, 0, g, { liso: true, crudo: true }).scale.set(1, .25, 1));
    for (let a = -7; a < 3; a += 2.4) caja(1.6, .3, 1.6, 0x5a5d63, 0, 4.3, a, g, LS); cil(.25, .25, .6, 0x2b2b2e, 0, 4.3, 4, g); [-.9, .9].forEach((t) => caja(.3, .3, .05, 0xfff0b8, t, 2.6, L / 2 - .48, g, { liso: true, crudo: true }));
    [-1, 1].forEach((s) => { for (let a = -L / 2 + .5; a < L / 2; a += .6) caja(.03, .9, .03, 0xc9ced2, s * 1.48, 1.75, a, g, { liso: true, crudo: true }); caja(.04, .04, L - .4, 0xc9ced2, s * 1.48, 2.65, 0, g, { liso: true, crudo: true }); });
    return g;
  }
  function viaTren({ x = 0, z = 0, ry = 0, largo = 130, p = raiz, r = semilla(139) } = {}) {
    const g = grupo(x, 0, z, ry, p), vias = [-2.6, 2.6], cz = 34;
    caja(largo, .04, 46, 0xc9b98a, 0, 0, 0, g, LS); caja(largo, .35, 12, 0x9a948a, 0, 0, 0, g, LS); caja(largo, .2, 14, 0xb3a98f, 0, 0, 0, g, LS);
    vias.forEach((t) => { for (let a = -largo / 2 + .4; a < largo / 2; a += .9) caja(.28, .12, 2.6, 0x6b5a4a, a, .35, t, g, { liso: true, crudo: true }); [-.72, .72].forEach((u) => caja(largo, .16, .09, 0xb0b4b8, 0, .47, t + u, g, { liso: true, crudo: true })); });
    // derecho de vía: malla, postes de telégrafo con cable, hierba seca y una casa de señales
    [-1, 1].forEach((s) => { tramos(largo, [[cz - 7, cz + 7]]).forEach(([a0, a1]) => { caja(a1 - a0, 1.8, .05, 0x9aa0a6, (a0 + a1) / 2, 0, s * 13, g, { liso: true }); for (let a = a0 + 1; a < a1; a += 4) cil(.05, .05, 2, 0x5a5d63, a, 0, s * 13, g); });
      for (let i = 0; i < 26; i++) { const h = cil(0, .35 + r() * .3, .5 + r() * .6, elegir(r, [0xb7a46a, 0x9aa25a, 0xc9b67a]), -largo / 2 + r() * largo, 0, s * (8 + r() * 4.5), g); h.castShadow = false; } });
    for (let a = -largo / 2 + 5; a < largo / 2; a += 16) { cil(.15, .18, 8, 0x7a5a3a, a, 0, -9.5, g); caja(.15, .15, 2, 0x7a5a3a, a, 7.4, -9.5, g, LS); }
    [-.7, .7].forEach((u) => caja(largo, .03, .03, 0x2b2b2e, 0, 7.6, -9.5 + u, g, { liso: true, crudo: true }));
    const cs = grupo(-30, 0, 9.5, 0, g); caja(3, 2.6, 2.4, 0xd8d3c8, 0, 0, 0, cs, LS); caja(3.4, .3, 2.8, 0x5a5d63, 0, 2.6, 0, cs, LS); caja(.05, 1, .8, 0x5a5d63, 1.52, .9, 0, cs, LS);
    // cruce a nivel: calle con plancha de hule, plumas, señal en cruz con luces rojas y semáforo de vía
    calle({ x: cz, largo: 46, ancho: 8, eje: 'z', r, p: g, cortes: [[-8, 8]] }); caja(8, .55, 12, 0x3a3c42, cz, 0, 0, g, LS);
    [-1, 1].forEach((s) => { const pc = grupo(cz + s * 4.8, 0, s * 8.2, 0, g); cil(.12, .14, 4.2, 0xf4f1ea, 0, 0, 0, pc); const cr = grupo(0, 3.8, 0, Math.PI / 2, pc); [-1, 1].forEach((t) => { const b = caja(1.6, .3, .06, 0xf4f1ea, 0, -.15, 0, cr, LS); b.rotation.z = t * .7; });
      [-1, 1].forEach((t) => { esf(.2, 0xd8432c, t * .45, 3.1, .15 * s, pc); }); caja(1.2, .4, .1, 0x2b2b2e, 0, 2.9, 0, pc, LS);
      caja(.5, .9, .5, 0x2b2b2e, 0, 0, s * .6, pc, LS); const pl = grupo(0, .95, s * .6, 0, pc); for (let k = 0; k < 6; k++) caja(.18, .18, .65, k % 2 ? 0xd8432c : 0xf4f1ea, -s * (.4 + k * .66), 0, 0, pl, LS).position.x = -s * (.5 + k * .66);
      const sv = grupo(s * 20 - 6, 0, s * 5.6, 0, g); cil(.1, .12, 4.5, 0x2b2b2e, 0, 0, 0, sv); caja(.5, 1.4, .4, 0x2b2b2e, 0, 4.3, 0, sv, LS); [0x3f8a33, 0xf2c23a, 0xd8432c].forEach((cc, k) => esf(.13, cc, 0, 5.4 - k * .45, .21 * s, sv)); });
    // tren de carga llegando al cruce (vía norte) y vagones parados (vía sur)
    const TIPOS = ['caja', 'tanque', 'tolva', 'plataforma', 'caja', 'tolva', 'tanque', 'plataforma'], CC = { caja: [0x8c3a2a, 0x2f5f8a, 0xb5651d], tanque: [0x2b2b2e, 0xf4f1ea, 0x9aa0a6], tolva: [0x9aa0a6, 0xd8d3c8, 0x6a7a8a], plataforma: [0x5a5d63] };
    let a = cz - 19; locomotora(a, vias[0], Math.PI / 2, g); a -= 10.5 + 8.3;
    for (let i = 0; a > -largo / 2 + 8; i++) { const t = TIPOS[i % TIPOS.length]; vagonCarga(t, a, vias[0], Math.PI / 2, g, elegir(r, CC[t])); a -= 15.8; }
    for (let a2 = -largo / 2 + 12, i = 0; a2 < cz - 16; a2 += 15.8, i++) { const t = TIPOS[(i * 3 + 1) % TIPOS.length]; vagonCarga(t, a2, vias[1], Math.PI / 2, g, elegir(r, CC[t])); }
    // coches esperando en el cruce y gente
    [[cz - 2, 14, Math.PI], [cz - 2, 20, Math.PI], [cz + 2, -14, 0]].forEach(([u, v, rr]) => T.carro(u, v, rr, elegir(r, COCHES), r() < .3 ? 'pickup' : 'sedan', g)); microbus(cz + 2, -21, 0, g);
    for (let i = 0; i < 3; i++) personaMW({ x: cz + 5.6, z: 14 + i * 1.4, ry: Math.PI, i: i + 3, atuendo: (i * 4) % 10, pose: 'parado', p: g });
    return g;
  }

  // ── Movilidad: parada de camión y estación de BRT ────────────────────────────────────────────────────────────
  function camionUrbano(x, z, ry, p, c = 0x2f8a6a, articulado = false) {
    const g = grupo(x, 0, z, ry, p), tramo = (L, zc, frente, atras) => { const v = grupo(0, 0, zc, 0, g);
      caja(2.55, 2.5, L, c, 0, .45, 0, v, LS); caja(2.57, .25, L, 0xf4f1ea, 0, .7, 0, v, LS); caja(2.58, 1.1, L - .8, 0x34495e, 0, 1.55, 0, v, LS); caja(2.3, .35, L * .6, 0xdcd8cf, 0, 2.95, 0, v, LS);
      for (let a = -L / 2 + 1.6; a < L / 2 - .6; a += 1.9) [-1, 1].forEach((s) => caja(.04, 1.1, .08, c, s * 1.29, 1.55, a, v, { liso: true, crudo: true }));
      [-1, 1].forEach((s) => { if ((s > 0 && frente) || (s < 0 && atras)) { const zz = s * (L / 2 + .01); caja(2.4, 1.5, .05, 0x34495e, 0, 1.2, zz, v, { liso: true, crudo: true }); if (s > 0) { caja(1.8, .3, .05, 0x1a1a1c, 0, 2.55, zz + .02, v, { liso: true, crudo: true }); caja(1.2, .14, .02, 0xf2c23a, 0, 2.63, zz + .05, v, { liso: true, crudo: true }); [-.85, .85].forEach((t) => caja(.3, .16, .05, 0xfff0b8, t, .75, zz, v, { liso: true, crudo: true })); } else [-.85, .85].forEach((t) => caja(.25, .16, .05, 0xd8432c, t, .9, zz, v, { liso: true, crudo: true })); } });
      [L / 2 - 2.2, -L / 2 + 2.2].forEach((a) => [-1, 1].forEach((s) => { const w = grupo(s * 1.15, .48, a, 0, v); T.malla(E.cil(.48, .48, .3), 0x232326, 0, 0, 0, w, { rz: Math.PI / 2 }); }));
      [-1, 1].forEach((s) => caja(.05, 2.1, 1.2, 0x5a6b78, s * 1.29, .55, L / 2 - 1.4, v, { liso: true, crudo: true })); return v; };
    if (articulado) { tramo(11.5, 3.5, true, false); caja(2.4, 2.6, 1.2, 0x3a3c42, 0, .45, -2.85, g, LS); tramo(6.5, -6.75, false, true); } else tramo(12, 0, true, true);
    return g;
  }
  function parabus(x, z, ry, p, r = Math.random) {
    const g = grupo(x, 0, z, ry, p); caja(4.4, .08, 1.6, 0x9fc3d6, 0, 2.55, 0, g, { liso: true }); caja(4.6, .1, 1.8, 0x5a5d63, 0, 2.6, 0, g, LS);
    [-2.1, 2.1].forEach((a) => caja(.12, 2.6, .12, 0x5a5d63, a, 0, -.7, g, LS)); caja(4.2, 2, .05, 0x9fc3d6, 0, .4, -.72, g, { liso: true }); caja(1.2, 1.8, .12, 0xf4f1ea, 2.2, .5, 0, g, LS); caja(1, 1.5, .02, elegir(r, [0xd8432c, 0x2f6db0, 0xe3a13a]), 2.2, .65, .07, g, { liso: true, crudo: true });
    caja(3, .1, .45, MADERA, -.4, .45, -.35, g, LS); [-1.6, .8].forEach((a) => caja(.1, .45, .4, 0x5a5d63, a, 0, -.35, g, LS));
    const sn = grupo(-2.8, 0, .6, 0, g); cil(.05, .05, 3, 0x9aa0a6, 0, 0, 0, sn); caja(.05, .6, .6, 0x2f6db0, 0, 2.6, 0, sn, LS); caja(.06, .25, .25, 0xf4f1ea, 0, 2.78, 0, sn, { liso: true, crudo: true });
    return g;
  }
  function estacionBRT({ x = 0, z = 0, ry = 0, largo = 110, p = raiz, r = semilla(149) } = {}) {
    const g = grupo(x, 0, z, ry, p), EW = 4, BL = 3.5, SEP = .4, GL = 7, an = 2 * (EW / 2 + BL + SEP + GL), EL = 36, ROJO_BRT = 0xa8553f;
    caja(largo, .04, an + 12, 0xb9b4aa, 0, 0, 0, g, LS); caja(largo, .05, an, ASF, 0, 0, 0, g, LS); banquetas(g, largo, an, 3, r, { autos: false });
    [-1, 1].forEach((s) => { const zb = s * (EW / 2 + BL / 2), zg = s * (EW / 2 + BL + SEP + GL / 2);
      caja(largo, .02, BL, ROJO_BRT, 0, .05, zb, g, { liso: true }); for (let a = -largo / 2 + 6; a < largo / 2; a += 18) if (Math.abs(a) > EL / 2 + 4) caja(1.2, .02, 2.2, 0xf4f1ea, a, .07, zb, g, { liso: true, crudo: true });
      caja(largo, .3, SEP, 0xe6e2d8, 0, 0, s * (EW / 2 + BL + SEP / 2), g, LS); for (let a = -largo / 2 + 1; a < largo / 2; a += 2) caja(.9, .32, SEP + .02, 0xf2c23a, a, 0, s * (EW / 2 + BL + SEP / 2), g, { liso: true, crudo: true });
      for (let a = -largo / 2 + 1; a < largo / 2; a += 3.4) caja(1.7, .02, .14, 0xf3efe4, a, .05, zg, g, { liso: true });
      for (let i = 0; i < 4; i++) T.carro(-largo / 2 + 10 + i * 26 + r() * 6, zg + (r() < .5 ? -1.7 : 1.7), s > 0 ? -Math.PI / 2 : Math.PI / 2, elegir(r, COCHES), r() < .25 ? 'pickup' : 'sedan', g); });
    // camellón central fuera de la estación
    tramos(largo, [[-EL / 2 - 8, EL / 2 + 8]]).forEach(([a0, a1]) => { caja(a1 - a0, .25, EW, 0xd9d0c3, (a0 + a1) / 2, 0, 0, g, LS); caja(a1 - a0 - .2, .28, EW - .4, PASTO, (a0 + a1) / 2, 0, 0, g, LS); for (let a = a0 + 3; a < a1 - 2; a += 7) palma(a, 0, { s: .9, p: g }); });
    // estación: plataforma elevada, cajón de cristal con techo, torniquetes, puertas al andén y rampa al cruce
    const est = grupo(0, 0, 0, 0, g); caja(EL, .9, EW, 0xc9c6bf, 0, 0, 0, est, LS); caja(EL, .05, EW - .2, 0xd9cfc0, 0, .9, 0, est, LS);
    [-1, 1].forEach((s) => { caja(EL, .02, .3, 0xf2c23a, 0, .95, s * (EW / 2 - .3), est, { liso: true, crudo: true });
      for (let a = -EL / 2 + 1; a < EL / 2; a += 3) { const pu = Math.abs((a + EL / 2 - 1) % 9 - 4.5) < 1.6 && Math.abs(a) < EL / 2 - 6; caja(2.9, 2.4, .06, pu ? 0x5a6b78 : 0x9fc3d6, a + 1.5, .95, s * (EW / 2 - .05), est, { liso: true }); }
      for (let a = -EL / 2; a <= EL / 2; a += 3) caja(.12, 2.6, .12, 0xd8d3c8, a, .9, s * (EW / 2 - .06), est, LS);
      for (let i = 0; i < 3; i++) personaMW({ x: -10 + i * 9 + r() * 2, z: s * (EW / 2 - .9), ry: s > 0 ? 0 : Math.PI, i: i + (s > 0 ? 4 : 1), atuendo: (i * 3 + (s > 0 ? 2 : 7)) % 10, pose: 'parado', p: est }).position.y = .95; });
    const tch = caja(EL + 2, .3, EW + 1.4, 0xf4f1ea, 0, 3.5, 0, est, LS); caja(EL + 2.1, .3, .3, ROJO_BRT, 0, 3.5, (EW + 1.4) / 2, est, LS); caja(EL + 2.1, .3, .3, ROJO_BRT, 0, 3.5, -(EW + 1.4) / 2, est, LS);
    for (let a = -EL / 2 + 4; a < EL / 2; a += 6) caja(2.2, .12, 1.4, 0x9fc3d6, a, 3.8, 0, est, { liso: true });
    [-1, 1].forEach((s) => { caja(.12, 3.4, EW - .2, 0x9fc3d6, s * (EL / 2 - .06), .9, 0, est, { liso: true }); const rp = caja(7, .2, 2.6, 0xc9c6bf, s * (EL / 2 + 3.5), 0, 0, est, LS); rp.position.y = .45; rp.rotation.z = -s * Math.atan(.9 / 7); [-1, 1].forEach((t) => { const bd = caja(7, .08, .08, 0x9aa0a6, s * (EL / 2 + 3.5), 0, t * 1.25, est, LS); bd.position.y = 1.45; bd.rotation.z = -s * Math.atan(.9 / 7); });
      for (let k = 0; k < 3; k++) { caja(.6, 1, .3, 0x5a5d63, s * (EL / 2 - 2), .95, -1 + k, est, LS); caja(.5, .05, .05, 0xc9ced2, s * (EL / 2 - 2.2), 1.7, -1 + k + .2, est, LS); }
      caja(1.4, .9, .9, 0x2f6db0, s * (EL / 2 - 4.5), .95, EW / 2 - .7, est, LS); cebra(s * (EL / 2 + 8.5), 0, 'z', an, g); });
    caja(6, 1, .1, 0x1a1a1c, 0, 3.8, EW / 2 + .72, est, LS); caja(4, .3, .02, 0xf2c23a, 0, 4.15, EW / 2 + .78, est, { liso: true, crudo: true }); caja(6, 1, .1, 0x1a1a1c, 0, 3.8, -EW / 2 - .72, est, LS);
    // camiones articulados en los carriles confinados y camión urbano en la parada lateral
    camionUrbano(-2, -(EW / 2 + BL / 2), Math.PI / 2, g, 0xd8432c, true); camionUrbano(largo / 2 - 18, EW / 2 + BL / 2, -Math.PI / 2, g, 0xd8432c, true);
    [-1, 1].forEach((s) => parabus(-largo / 4 * s, s * (an / 2 + 1.6), s > 0 ? Math.PI : 0, g, r));
    camionUrbano(-largo / 4 + 1, -(an / 2 - 1.8), Math.PI / 2, g, 0x2f8a6a); camionUrbano(largo / 4 + 10, an / 2 - 1.8, -Math.PI / 2, g, 0x2f6db0);
    for (let i = 0; i < 4; i++) personaMW({ x: -largo / 4 - 2 + i * 1.3, z: -(an / 2 + 2.2), ry: 0, i: i + 6, atuendo: (i * 5 + 1) % 10, pose: i === 3 ? 'camina' : 'parado', p: g });
    for (let i = 0; i < 2; i++) personaMW({ x: largo / 4 - 1 + i * 1.5, z: an / 2 + 2.2, ry: Math.PI, i: i + 2, atuendo: (i * 7 + 2) % 10, pose: 'parado', p: g });
    return g;
  }

  // ── Movilidad: estacionamiento de varios pisos ───────────────────────────────────────────────────────────────
  function estacionamientoPisos({ x = 0, z = 0, ry = 0, pisos = 4, p = raiz, r = semilla(151) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 34, D = 30, HP = 3.2, RW = 6.5, LR = 14;
    caja(W + 26, .04, D + 24, 0xb9b4aa, 0, 0, 0, g, LS); calle({ z: D / 2 + 7.5, largo: W + 26, ancho: 9, r, p: g, cortes: [[-W / 2 + 2, -W / 2 + 9]] });
    // losas con trabes, columnas en retícula, pretiles con franjas y cajones con coches
    for (let k = 0; k <= pisos; k++) { const y = k * HP;
      if (k > 0) { caja(W - RW, .35, D, 0xc9c6bf, -RW / 2, y - .35, 0, g, LS); caja(RW, .35, D - LR - 2, 0xc9c6bf, W / 2 - RW / 2, y - .35, -(LR + 2) / 2, g, LS); }
      caja(W - (k > 0 ? RW : 0), .02, D - .6, k === pisos ? 0x6a6a6e : 0x8a8a8e, k > 0 ? -RW / 2 : 0, y + .01, 0, g, { liso: true });
      if (k > 0) [-1, 1].forEach((s) => { caja(W, 1, .25, 0xe6e2d8, 0, y, s * (D / 2 - .12), g, LS); caja(W + .02, .18, .27, k % 2 ? 0xd8432c : 0xf2c23a, 0, y + .7, s * (D / 2 - .12), g, LS); caja(.25, 1, D, 0xe6e2d8, s * (W / 2 - .12), y, 0, g, LS); });
      if (k < pisos) for (let a = -W / 2 + .4; a <= W / 2; a += 8.4) for (let b = -D / 2 + .4; b <= D / 2; b += 9.7) caja(.5, HP - .35, .5, 0xd8d3c8, a, y, b, g, LS);
      const yc = y + (k === 0 ? 0 : 0); if (k === pisos && k > 0) { for (let a = -W / 2 + 3; a < W / 2 - RW; a += 9) [-1, 1].forEach((s) => luminaria(a, s * (D / 2 - 1), s > 0 ? Math.PI / 2 : -Math.PI / 2, g, 4).position.y = y); }
      [-1, 1].forEach((s) => { for (let a = -W / 2 + 1.5; a < W / 2 - RW - 1; a += 2.6) { caja(.1, .02, 4.6, 0xf6f3ec, a, yc + .03, s * (D / 2 - 3), g, { liso: true, crudo: true }); if (r() < (k === pisos ? .45 : .78) && a + 1.3 < W / 2 - RW - 1) { const c = T.carro(a + 1.3, s * (D / 2 - 3), s > 0 ? 0 : Math.PI, elegir(r, AUTOS), r() < .25 ? 'pickup' : 'sedan', g); c.position.y = yc + .02; } }
        for (let a = -W / 2 + 1.5; a < W / 2 - RW - 1; a += 2.6) if (r() < (k === pisos ? .3 : .6)) { const c = T.carro(a + 1.3, s * 2.6, s > 0 ? Math.PI : 0, elegir(r, AUTOS), 'sedan', g); c.position.y = yc + .02; } });
      for (let a = -W / 2 + 2; a < W / 2 - RW - 2; a += 4) caja(2, .02, .15, 0xf2c23a, a, yc + .03, -.0, g, { liso: true, crudo: true });
      if (k > 0) for (let i = 0; i < 2; i++) personaMW({ x: -W / 2 + 4 + r() * 20, z: (r() < .5 ? -1 : 1) * (D / 2 - 6.5), ry: r() * 6, i: i + k, atuendo: (k * 3 + i) % 10, pose: 'camina', p: g }).position.y = yc + .02; }
    // rampas en una esquina (sube y baja alternando) y barrera de acceso con caseta
    for (let k = 0; k < pisos; k++) { const zr = D / 2 - LR / 2 - .5, rp = caja(RW - .6, .3, Math.hypot(LR, HP), 0x8a8a8e, W / 2 - RW / 2, 0, zr, g, LS); rp.position.y = k * HP + HP / 2; rp.rotation.x = (k % 2 ? 1 : -1) * Math.atan(HP / LR);
      for (let t = -LR / 2 + 1; t < LR / 2; t += 3) { const fl = caja(.25, .02, .9, 0xf6f3ec, W / 2 - RW / 2, 0, zr + t, g, { liso: true, crudo: true }); fl.position.y = k * HP + HP / 2 + (k % 2 ? 1 : -1) * -t * HP / LR + .17; } }
    const cs = grupo(-W / 2 + 5.5, 0, D / 2 + 1.6, 0, g); caja(2, 2.6, 1.8, 0xf4f1ea, -2.6, 0, 0, cs, LS); caja(2.3, .25, 2.1, 0xd8432c, -2.6, 2.6, 0, cs, LS); caja(1.6, .9, .05, 0x9fc3d6, -2.6, 1.2, .92, cs, { liso: true });
    [-1, 1].forEach((s) => { caja(.5, 1, .5, 0xf2c23a, s * 1.2, 0, 0, cs, LS); const pl = caja(3, .12, .12, s > 0 ? 0xd8432c : 0xf4f1ea, s * 1.2 - s * 1.75, .95, .1 * s, cs, LS); pl.position.x = s * 1.2 - s * 1.75; caja(.4, .4, .3, 0x2b2b2e, s * 1.2, .5, s * .45, cs, LS); });
    // fachada: letrero de E, horario y cajero
    const lt = grupo(-W / 2 - .2, 0, D / 2 - 2, 0, g); cil(.18, .18, pisos * HP + 3, 0x5a5d63, 0, 0, 0, lt); caja(.4, 3, 3, 0x2f6db0, 0, pisos * HP + .4, 0, lt, LS); caja(.05, 2, .4, 0xf4f1ea, -.22, pisos * HP + .9, -.4, lt, { liso: true, crudo: true }); [1.5, 1.9, 2.3].forEach((h, i) => caja(.05, .3, i === 1 ? .9 : 1.2, 0xf4f1ea, -.22, pisos * HP + .4 + h - .9, .2 - (i === 1 ? .15 : 0), lt, { liso: true, crudo: true }));
    caja(1, 2, .7, 0x5a5d63, -W / 2 + 10, 0, D / 2 + .5, g, LS); caja(.7, .5, .02, 0x9fc3d6, -W / 2 + 10, 1.2, D / 2 + .86, g, { liso: true, crudo: true });
    T.carro(-W / 2 + 5.5, D / 2 + 4.5, Math.PI, elegir(r, AUTOS), 'sedan', g); for (let i = 0; i < 6; i++) frondoso(-W / 2 - 6 + (i % 2) * (W + 12), -D / 2 + 3 + (i >> 1) * 11, { s: .9, r, p: g });
    return g;
  }

  // ── Movilidad: puente peatonal ───────────────────────────────────────────────────────────────────────────────
  function escaleraRecta(x, z, ry, p, H, ancho = 2, c = 0xc9ced2) { const g = grupo(x, 0, z, ry, p), n = Math.round(H / .3), run = .32;
    for (let k = 0; k < n; k++) { caja(ancho, .08, run, 0x9aa0a6, 0, (k + 1) * H / n - .08, k * run + run / 2, g, LS); caja(ancho, H / n, .04, 0x8f949a, 0, k * H / n, k * run + .02, g, { liso: true, crudo: true }); }
    const Lz = n * run, ang = Math.atan(H / Lz); [-1, 1].forEach((s) => { const lg = caja(.18, .4, Math.hypot(H, Lz), c, s * (ancho / 2 + .09), 0, Lz / 2, g, LS); lg.position.y = H / 2 - .2; lg.rotation.x = -ang; const ba = caja(.06, .06, Math.hypot(H, Lz), c, s * (ancho / 2 + .09), 0, Lz / 2, g, LS); ba.position.y = H / 2 + 1; ba.rotation.x = -ang; for (let k = 0; k <= n; k += 3) caja(.05, 1, .05, c, s * (ancho / 2 + .09), k * H / n, k * run, g, LS); });
    [.3, .7].forEach((f) => caja(.25, H * f, .25, 0x8f949a, 0, 0, Lz * f, g, LS)); return g; }
  function puentePeatonal({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(157) } = {}) {
    const g = grupo(x, 0, z, ry, p), H = 5.6, an = 20, SP = an + 8, AC = .2, ANCHO = 2.4, C = 0x2f6db0;
    caja(90, .04, 60, 0xb9b4aa, 0, 0, 0, g, LS); avenida({ largo: 90, r, p: g, cortes: [[-2, 2]] });
    // tablero con armadura (celosía) azul, piso, barandal, malla anti-objetos y techo de lámina
    const pt = grupo(0, H, 0, Math.PI / 2, g); caja(SP, .25, ANCHO, 0x8f949a, 0, 0, 0, pt, LS); caja(SP, .02, ANCHO - .2, 0xd9cfc0, 0, .25, 0, pt, { liso: true });
    [-1, 1].forEach((s) => { const zz = s * (ANCHO / 2 + .05); caja(SP, .2, .2, C, 0, -.1, zz, pt, LS); caja(SP, .2, .2, C, 0, 2.4, zz, pt, LS);
      for (let a = -SP / 2; a <= SP / 2 + .01; a += 2) { caja(.14, 2.5, .14, C, a, -.1, zz, pt, LS); if (a < SP / 2 - .5) { const d = caja(.1, Math.hypot(2, 2.5), .1, C, a + 1, 0, zz, pt, LS); d.position.y = 1.15; d.rotation.z = ((a / 2) % 2 ? 1 : -1) * Math.atan(2 / 2.5); } }
      caja(SP, 1.4, .02, 0x9aa0a6, 0, .9, zz * .98, pt, { liso: true }); });
    const tch = caja(SP + .6, .08, ANCHO + 1, 0xd8432c, 0, 2.7, 0, pt, LS); caja(6, .7, .1, 0xf4f1ea, 0, -.85, ANCHO / 2 + .25, pt, LS); caja(5.6, .3, .02, 0x2f6db0, 0, -.7, ANCHO / 2 + .31, pt, { liso: true, crudo: true });
    // columnas a cada lado de la avenida, descansos y escaleras rectas con barandal hasta la banqueta
    [-1, 1].forEach((s) => { const zc = s * (SP / 2 - 1.2), zl = s * (SP / 2 + 1.5); [-1, 1].forEach((t) => caja(.45, H, .45, 0x8f949a, t * 1, 0, zc, g, LS));
      caja(2.8, .25, 3, 0x8f949a, 0, H - .25, zl, g, LS); [-1, 1].forEach((t) => [-1, 1].forEach((u) => caja(.3, H - .25, .3, 0x8f949a, t * 1.2, 0, zl + u * 1.2, g, LS)));
      caja(.06, 1, 3, 0xc9ced2, -1.4, H, zl, g, LS); caja(2.8, 1, .06, 0xc9ced2, 0, H, zl + s * 1.5, g, LS);
      const n = Math.round(H / .3); escaleraRecta(1.4 + n * .32, zl, -Math.PI / 2, g, H, 2); });
    // gente cruzando arriba y abajo, coches por la avenida
    for (let i = 0; i < 4; i++) personaMW({ x: (i % 2 ? .5 : -.5), z: -SP / 2 + 4 + i * 6, ry: i % 2 ? Math.PI : 0, i: i + 2, atuendo: (i * 3 + 1) % 10, pose: 'camina', p: g }).position.y = H + .27;
    for (let i = 0; i < 7; i++) T.carro(-42 + i * 12 + r() * 3, (i % 2 ? 1 : -1) * (3.5 + (r() < .5 ? 0 : 3.5)), i % 2 ? -Math.PI / 2 : Math.PI / 2, elegir(r, COCHES), r() < .25 ? 'pickup' : 'sedan', g); microbus(18, -7, Math.PI / 2, g);
    for (let i = 0; i < 5; i++) personaMW({ x: -20 + i * 9 + r() * 2, z: (i % 2 ? 1 : -1) * 11.5, ry: r() < .5 ? Math.PI / 2 : -Math.PI / 2, i: i + 4, atuendo: (i * 7) % 10, pose: 'camina', p: g });
    return g;
  }

  // ── Movilidad: caseta de cobro de carretera ──────────────────────────────────────────────────────────────────
  function losa(pts, c, p, y = 0) { const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, -b))); return T.malla(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }), c, 0, y, 0, p, { rx: -Math.PI / 2 }); }
  function casetaCobro({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(163) } = {}) {
    const g = grupo(x, 0, z, ry, p), NL = 8, PASO = 5.6, W = NL * PASO + 2, PX = 22, TX = 48, HW = 8, LARGO = 140;
    caja(LARGO, .04, 76, 0xc9b98a, 0, 0, 0, g, LS);
    // carretera de 2+2 carriles que se abre en la plaza de cobro y se vuelve a cerrar
    caja(LARGO, .05, 2 * HW, ASF, 0, 0, 0, g, LS); caja(2 * PX, .06, W, 0x77777b, 0, 0, 0, g, LS);
    [-1, 1].forEach((s) => { losa([[s * PX, -W / 2], [s * TX, -HW], [s * TX, HW], [s * PX, W / 2]], 0x6a6a6e, g, .01);
      tramos(LARGO, [[-TX, TX]]).forEach(([a0, a1]) => { if (Math.sign(a0 + a1) !== s) return; caja(a1 - a0, .02, .18, 0xf2c23a, (a0 + a1) / 2, .06, 0, g, { liso: true, crudo: true }); [-1, 1].forEach((t) => { caja(a1 - a0, .02, .15, 0xf6f3ec, (a0 + a1) / 2, .06, t * (HW - .3), g, { liso: true, crudo: true }); for (let a = a0 + 1; a < a1; a += 6) caja(3, .02, .14, 0xf6f3ec, a, .06, t * HW / 2, g, { liso: true, crudo: true }); defensa(a1 - a0, (a0 + a1) / 2, t * (HW + .6), g); }); });
      for (let a = -W / 2 + 4; a < W / 2 - 2; a += 7) frondoso(s * (PX + 8 + r() * 30), s * (W / 2 + 6 + r() * 10) * (r() < .5 ? 1 : -1), { s: .8 + r() * .4, pal: 'amarillo', r, p: g }); });
    // isletas con defensas amarillas y negras, casetas de cobro, plumas y semáforos de carril
    for (let j = 0; j <= NL; j++) { const zi = (j - NL / 2) * PASO; caja(16, .25, 2, 0xd9d0c3, 0, 0, zi, g, LS);
      [-1, 1].forEach((s) => { for (let k = 0; k < 4; k++) caja(.5, .9, 2.02, k % 2 ? 0x2b2b2e : 0xf2c23a, s * (8.25 - k * .5), .25, zi, g, LS); });
      if (j > 0 && j < NL) { const cb = grupo(0, .25, zi, 0, g); caja(3, 2.5, 1.6, 0xf4f1ea, 0, 0, 0, cb, LS); [-1, 1].forEach((s) => caja(2, 1.1, .04, 0x9fc3d6, 0, 1.1, s * .81, cb, { liso: true })); caja(3.4, .25, 2, 0xd8432c, 0, 2.5, 0, cb, LS); personaMW({ x: 0, z: 0, ry: 0, i: j, atuendo: 9, pose: 'parado', p: cb }).scale.setScalar(.95); } }
    for (let j = 0; j < NL; j++) { const zl = (j - NL / 2 + .5) * PASO, s = j < NL / 2 ? 1 : -1, tag = j === 0 || j === NL - 1;
      const pl = grupo(s * 2.2, .25, zl - PASO / 2 + 1.3, 0, g); caja(.4, 1, .4, 0xf2c23a, 0, 0, 0, pl, LS); for (let k = 0; k < 5; k++) caja(.12, .12, .6, k % 2 ? 0xd8432c : 0xf4f1ea, 0, .95, .5 + k * .6, pl, LS);
      caja(.3, .5, .5, 0x2b2b2e, -s * 9.5, 5, zl, g, LS); esf(.13, tag || j % 3 ? 0x3f8a33 : 0xd8432c, -s * 9.68, 5.25, zl, g);
      if (tag) { caja(.1, .9, 2.4, 0x2f6db0, -s * 9.2, 6.85, zl, g, LS); caja(.02, .35, 1.4, 0xf4f1ea, -s * 9.26, 7.1, zl, g, { liso: true, crudo: true }); }
      caja(.3, .02, PASO - 2.4, 0xf6f3ec, s * 4, .07, zl, g, { liso: true, crudo: true });
      const nq = 1 + (r() * 3 | 0); for (let q = 0; q < nq; q++) { const xx = -s * (5 + q * 6.5); if (r() < .22 && q === nq - 1) { T.trailer(xx - s * 6, zl, s > 0 ? Math.PI / 2 : -Math.PI / 2, 'liso', g); break; } T.carro(xx, zl, s > 0 ? Math.PI / 2 : -Math.PI / 2, elegir(r, COCHES), r() < .3 ? 'pickup' : 'sedan', g); }
      if (r() < .5) T.carro(s * (12 + r() * 6), zl, s > 0 ? Math.PI / 2 : -Math.PI / 2, elegir(r, COCHES), 'sedan', g); }
    // techo con columnas sobre las isletas, franja roja y letrero
    for (let j = 0; j <= NL; j++) [-4, 4].forEach((a) => caja(.5, 5.6, .5, 0xd8d3c8, a, .25, (j - NL / 2) * PASO, g, LS));
    caja(18, .7, W + 2, 0xf4f1ea, 0, 5.85, 0, g, LS); [-1, 1].forEach((s) => { caja(.3, 1.2, W + 2.2, 0xd8432c, s * 9.1, 5.6, 0, g, LS); caja(.05, .5, 14, 0xf4f1ea, s * 9.27, 5.95, 0, g, { liso: true, crudo: true }); });
    // topes con franjas antes de las casetas y pórtico verde de aviso en cada sentido
    [-1, 1].forEach((s) => { for (let k = 0; k < W / 1.2 - 1; k++) { const zz = -W / 2 + .6 + k * 1.2; if (Math.sign(zz) === s) continue; caja(.6, .1, 1.2, k % 2 ? 0x2b2b2e : 0xf2c23a, -s * 16, .05, zz, g, LS); } });
    [-1, 1].forEach((s) => { const pt = grupo(-s * (TX + 8), 0, 0, 0, g); [-HW - 1, HW + 1].forEach((b) => cil(.3, .35, 7.8, 0x9aa0a6, 0, 0, b, pt)); caja(.5, .5, 2 * HW + 2.6, 0x9aa0a6, 0, 7.4, 0, pt, LS);
      caja(.15, 2.4, HW - 1, 0x2f7a4a, -s * .3, 5.2, s * -HW / 2, pt, LS); for (let k = 0; k < 2; k++) caja(.02, .3, (HW - 2) * (.7 + k * .2), 0xf4f1ea, -s * .39, 6.7 - k * .8, s * -HW / 2, pt, { liso: true, crudo: true }); });
    // edificio de administración con estacionamiento
    const ad = grupo(0, 0, -(W / 2 + 11), 0, g); caja(20, 4, 8, 0xe9dcc4, 0, 0, 0, ad, LS); caja(21, .4, 9, 0xd8432c, 0, 4, 0, ad, LS); caja(16, 1.4, .05, 0x9fc3d6, 0, 1.6, 4.01, ad, { liso: true }); caja(2, 2.4, .05, 0x5a6b78, 6, 0, 4.02, ad, { liso: true });
    estacionamiento({ x: 0, z: -(W / 2 + 22), w: 24, d: 10, r, p: g });
    return g;
  }

  // ── Movilidad: señales, topes, boyas, rejillas y bocas de tormenta ───────────────────────────────────────────
  const LC = { liso: true, crudo: true };
  function disco(rad, lados, c, y, z, p, x = 0) { return T.malla(new THREE.CylinderGeometry(rad, rad, .03, lados), c, x, y, z, p, { rx: Math.PI / 2, ...LC }); }
  function senal(tipo, x, z, ry, p, h = 2.5) {
    const g = grupo(x, 0, z, ry, p); cil(.04, .05, h + .3, 0x9aa0a6, 0, 0, -.06, g); const y = h, f = .03;
    if (tipo === 'alto') { const d = disco(.42, 8, 0xd8432c, y, f, g); d.rotation.y = Math.PI / 8; caja(.5, .1, .01, 0xf4f1ea, 0, y - .05, f + .02, g, LC); }
    else if (tipo === 'ceda') { const d = disco(.5, 3, 0xd8432c, y, f, g); d.rotation.y = Math.PI / 2; const d2 = disco(.32, 3, 0xf4f1ea, y + .03, f + .02, g); d2.rotation.y = Math.PI / 2; }
    else if (tipo === 'vel' || tipo === 'noEst') { disco(.36, 24, 0xd8432c, y, f, g); disco(.28, 24, 0xf4f1ea, y, f + .02, g); if (tipo === 'vel') [-.07, .07].forEach((a) => caja(.09, .22, .01, 0x2b2b2e, a, y - .11, f + .04, g, LC)); else { caja(.06, .26, .01, 0x2b2b2e, -.05, y - .13, f + .04, g, LC); [.1, 0, -.1].forEach((b) => caja(.14, .04, .01, 0x2b2b2e, .03, y + b - .02, f + .04, g, LC)); const dg = caja(.5, .05, .01, 0xd8432c, 0, y - .025, f + .05, g, LC); dg.rotation.z = Math.PI / 4; } }
    else if (tipo === 'sentido') { caja(.9, .3, .02, 0x2b2b2e, 0, y - .15, f, g, LC); caja(.55, .06, .01, 0xf4f1ea, -.06, y - .03, f + .02, g, LC); const pu = disco(.11, 3, 0xf4f1ea, y, f + .025, g, .28); pu.rotation.y = 0; }
    else if (tipo === 'peatones') { const d = caja(.55, .55, .02, 0xf2c23a, 0, y - .275, f, g, LC); d.rotation.z = Math.PI / 4; caja(.06, .2, .01, 0x2b2b2e, 0, y - .12, f + .02, g, LC); esf(.04, 0x2b2b2e, 0, y + .14, f + .02, g); }
    else if (tipo === 'escuela') { const d = caja(.55, .55, .02, 0xf2c23a, 0, y - .275, f, g, LC); d.rotation.z = Math.PI / 4; [-.08, .08].forEach((a) => caja(.05, .16, .01, 0x2b2b2e, a, y - .1, f + .02, g, LC)); }
    return g;
  }
  function tope(largo, x, z, p, eje = 'z') { const g = grupo(x, 0, z, eje === 'x' ? Math.PI / 2 : 0, p); T.malla(new THREE.CylinderGeometry(.45, .45, largo, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0x8a8a8e, 0, 0, 0, g, { liso: true }).scale.set(1, .3, 1); for (let a = -largo / 2 + .4; a < largo / 2; a += .8) caja(.75, .02, .4, 0xf2c23a, 0, .12, a, g, LC); return g; }
  function boyas(x0, x1, z, p, paso = 1.2) { for (let a = x0; a <= x1; a += paso) { const b = esf(.14, 0xc9ced2, a, .03, z, p); b.scale.set(1, .4, 1); esf(.05, 0xf2c23a, a, .08, z, p); } }
  function rejilla(largo, x, z, p, eje = 'z') { const g = grupo(x, 0, z, eje === 'x' ? Math.PI / 2 : 0, p); caja(.7, .04, largo, 0x2b2b2e, 0, .03, 0, g, LC); caja(.7, .045, .08, 0x5a5d63, 0, .03, -largo / 2, g, LC); for (let a = -largo / 2 + .15; a < largo / 2; a += .2) caja(.66, .05, .05, 0x5a5d63, 0, .03, a, g, LC); return g; }
  function bocaTormenta(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); caja(1.4, .14, .08, 0x1a1a1c, 0, .02, 0, g, LC); caja(1.6, .03, .7, 0x5a5d63, 0, .17, .42, g, LC); for (let a = -.65; a <= .65; a += .13) caja(.05, .035, .6, 0x2b2b2e, a, .175, .42, g, LC); caja(1.4, .02, .5, 0x3a3c42, 0, .055, -.3, g, LC); return g; }
  function cruceSenalizado({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(167) } = {}) {
    const g = grupo(x, 0, z, ry, p), A = 9, B = 2.6, L = 64, e = A / 2 + B;
    caja(L + 6, .04, L + 6, 0xb9b4aa, 0, 0, 0, g, LS); calle({ largo: L, r, p: g, cortes: [[-e, e]] }); calle({ largo: L, eje: 'z', r, p: g, cortes: [[-e, e]] }); caja(A, .05, A, ASF, 0, 0, 0, g, LS);
    [[0, -A / 2 - 1.6, 'x'], [0, A / 2 + 1.6, 'x'], [-A / 2 - 1.6, 0, 'z'], [A / 2 + 1.6, 0, 'z']].forEach(([u, v, ej]) => cebra(u, v, ej, A, g));
    // esquinas: semáforos, alto, ceda el paso, peatones; a lo largo: velocidad, no estacionarse, sentido, escuela
    [[1, 1], [-1, -1]].forEach(([s, t]) => T.semaforo(s * (A / 2 + .5), t * (A / 2 + .5), s > 0 ? 0 : Math.PI, g));
    senal('alto', A / 2 + .5, -(A / 2 + .5), Math.PI / 2, g); senal('ceda', -(A / 2 + .5), A / 2 + .5, -Math.PI / 2, g);
    senal('peatones', -14, -(A / 2 + .4), 0, g); senal('vel', -22, A / 2 + .4, Math.PI, g); senal('noEst', 16, -(A / 2 + .4), 0, g); senal('sentido', A / 2 + .4, 15, Math.PI / 2, g); senal('escuela', -(A / 2 + .4), -18, -Math.PI / 2, g); senal('vel', A / 2 + .4, -24, Math.PI / 2, g);
    caja(10, .02, .14, 0xf2c23a, 16, .17, -(A / 2 + .1), g, LC);
    // topes antes del cruce, boyas en la línea central y vibradores
    tope(A / 2 - .2, -12, -A / 4, g); tope(A / 2 - .2, 12, A / 4, g); tope(A - .4, 0, -13, g, 'x');
    boyas(-28, -e - 2, 0, g); boyas(e + 2, 28, 0, g); for (let a = 0; a < 5; a++) caja(.25, .03, A / 2 - .4, 0xf6f3ec, -20 - a * .6, .05, A / 4, g, LC);
    // rejillas de lado a lado y bocas de tormenta en la guarnición
    rejilla(A, 22, 0, g); rejilla(A, 0, 22, g, 'x');
    [[-9, 1], [9, -1], [-26, -1], [26, 1]].forEach(([a, s]) => bocaTormenta(a, s * (A / 2 - .02), s > 0 ? Math.PI : 0, g)); [[1, 9], [-1, -26]].forEach(([s, a]) => bocaTormenta(s * (A / 2 - .02), a, s > 0 ? -Math.PI / 2 : Math.PI / 2, g));
    // tráfico y gente
    T.carro(-16, -2.2, Math.PI / 2, elegir(r, COCHES), 'sedan', g); T.carro(2.2, 16, Math.PI, elegir(r, COCHES), 'pickup', g); taxi(-2.2, -20, 0, g); T.carro(18, 2.2, -Math.PI / 2, elegir(r, COCHES), 'sedan', g);
    for (let i = 0; i < 4; i++) personaMW({ x: [-6.6, 6.6, -6.6, 6.6][i], z: [-6, 6, 6, -6.4][i], ry: i * 1.5, i: i + 1, atuendo: (i * 3 + 4) % 10, pose: i % 2 ? 'camina' : 'parado', p: g });
    return g;
  }

  // ── Vegetación y terreno: terreno baldío ─────────────────────────────────────────────────────────────────────
  function matojo(x, z, p, r = Math.random, s = 1) { const g = grupo(x, 0, z, r() * 6, p), c = elegir(r, [0xb7a46a, 0xa89a5a, 0xc9b67a, 0x9aa25a]); for (let k = 0; k < 5; k++) { const h = cil(0, .12 * s, (.4 + r() * .5) * s, c, (r() - .5) * .4 * s, 0, (r() - .5) * .4 * s, g); h.rotation.z = (r() - .5) * .5; } return g; }
  function escombro(x, z, p, r = Math.random, s = 1) { const g = grupo(x, 0, z, r() * 6, p); const m = cil(.2 * s, 1.4 * s, .7 * s, 0x9a948a, 0, 0, 0, g); m.scale.z = .8;
    for (let k = 0; k < 9; k++) { const c = elegir(r, [0xb5603a, 0xc9c6bf, 0x8f8a82, 0xd8d3c8, 0xa35a3a]), b = caja((.2 + r() * .4) * s, (.1 + r() * .2) * s, (.15 + r() * .3) * s, c, (r() - .5) * 1.8 * s, (.1 + r() * .45) * s, (r() - .5) * 1.4 * s, g, LS); b.rotation.set(r() * .6, r() * 3, r() * .6); }
    if (r() < .5) { const v = cil(.03, .03, 1.4 * s, 0x6b4a3a, .3, .3, 0, g); v.rotation.z = 1.1; } return g; }
  function terrenoBaldio({ x = 0, z = 0, ry = 0, w = 30, d = 24, p = raiz, r = semilla(173) } = {}) {
    const g = grupo(x, 0, z, ry, p);
    caja(w + 16, .04, d + 16, 0xb9b4aa, 0, 0, 0, g, LS); calle({ z: d / 2 + 7.5, largo: w + 16, ancho: 9, r, p: g, autos: false, cortes: [[-w / 2 + 3, -w / 2 + 6]] });
    caja(w, .05, d, TIERRA, 0, 0, 0, g, LS); for (let i = 0; i < 14; i++) { const m = cil(1 + r() * 2.2, 1 + r() * 2.2, .02, elegir(r, [0xb8935c, 0xa8a060, 0xd2b07a, 0x9a8a5a]), -w / 2 + 3 + r() * (w - 6), .05, -d / 2 + 3 + r() * (d - 6), g); m.scale.z = .6 + r() * .6; }
    // vereda de tierra en diagonal que corta el terreno
    const v = caja(Math.hypot(w, d) * .8, .02, 1.2, 0xd9bf8a, -1, .07, 1, g, LS); v.rotation.y = Math.atan2(d, w) * .8;
    for (let i = 0; i < 60; i++) matojo(-w / 2 + 1 + r() * (w - 2), -d / 2 + 1 + r() * (d - 2), g, r, .8 + r() * .8);
    for (let i = 0; i < 4; i++) escombro(-w / 2 + 4 + r() * (w - 8), -d / 2 + 3 + r() * (d / 2), g, r, .8 + r() * .7);
    // árboles secos y un pirul, llantas, tambo oxidado, colchón viejo y bloques sueltos
    [[-w / 2 + 4, -d / 2 + 4], [w / 2 - 5, -2]].forEach(([a, b]) => { const t = grupo(a, 0, b, r() * 6, g); cil(.12, .2, 3, 0x6b5a4a, 0, 0, 0, t); [-1, 1].forEach((s) => { const ra = cil(.05, .08, 1.6, 0x6b5a4a, s * .4, 2.4, 0, t); ra.rotation.z = -s * .7; }); });
    frondoso(w / 2 - 4, d / 2 - 5, { s: 1.1, pal: 'amarillo', r, p: g });
    [[5, 4], [5.6, 4.3]].forEach(([a, b], i) => { const ll = grupo(a, .15 + i * .3, b, 0, g); T.malla(new THREE.TorusGeometry(.35, .14, 8, 16), 0x232326, 0, 0, 0, ll, { rx: Math.PI / 2 }); });
    tambo(-3, 6, g, 0x8a4a2a); const co = caja(1.4, .2, 1.9, 0xd8d3c8, -8, .05, 5, g, LS); co.rotation.set(.1, .4, 0);
    for (let i = 0; i < 8; i++) { const b = caja(.4, .2, .2, 0xa9a59c, 8 + (i % 4) * .42, (i >> 2) * .2, -6, g, LS); b.rotation.y = (r() - .5) * .3; }
    // cerca de postes con alambre de púas en tres lados y letrero de se vende
    const lados = [[-w / 2, -d / 2, w / 2, -d / 2], [-w / 2, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2, d / 2], [-w / 2 + 6, d / 2, w / 2, d / 2]];
    lados.forEach(([a0, b0, a1, b1]) => { const L = Math.hypot(a1 - a0, b1 - b0), n = Math.ceil(L / 2.5), an = Math.atan2(b1 - b0, a1 - a0); for (let k = 0; k <= n; k++) { const f = k / n, pt = cil(.06, .07, 1.3, 0x7a5a3a, a0 + (a1 - a0) * f, 0, b0 + (b1 - b0) * f, g); pt.rotation.z = (r() - .5) * .12; }
      [.5, .85, 1.15].forEach((h) => { const al = caja(L, .02, .02, 0x8f949a, (a0 + a1) / 2, h, (b0 + b1) / 2, g, LC); al.rotation.y = -an; }); });
    const lt = grupo(w / 2 - 6, 0, d / 2 - .3, 0, g); [-1, 1].forEach((s) => cil(.07, .07, 2.4, 0x7a5a3a, s * 1, 0, 0, lt)); caja(2.6, 1.3, .06, 0xf4f1ea, 0, 1.1, .08, lt, LS); caja(2.2, .3, .01, 0xd8432c, 0, 1.85, .12, lt, LC); [1.45, 1.2].forEach((h) => caja(1.6, .12, .01, 0x2b2b2e, 0, h, .12, lt, LC));
    // vecinos a los lados: muros de colindancia de block
    [-1, 1].forEach((s) => { caja(.25, 3, d, 0xc9c6bf, s * (w / 2 + .5), 0, 0, g, LS); casaAzotea({ x: s * (w / 2 + 5), z: d / 2 - 5, ry: 0, p: g, r }); });
    personaMW({ x: -2, z: 1.5, ry: .9, i: 3, atuendo: 6, pose: 'camina', p: g });
    return g;
  }

  // ── Vegetación y terreno: sembradío con surcos y milpa ───────────────────────────────────────────────────────
  function mata(x, z, p, r = Math.random, tipo = 'maiz') {
    const g = grupo(x, 0, z, r() * 6, p);
    if (tipo === 'maiz') { const h = 1.8 + r() * .7; cil(.03, .05, h, 0x7a9a3a, 0, 0, 0, g); for (let k = 0; k < 4; k++) { const hj = caja(.9, .02, .12, k % 2 ? 0x5f8a2a : 0x7aa83a, .35, h * (.25 + k * .17), 0, g, LS); hj.rotation.set(0, k * 1.7, -.45); hj.position.x = Math.cos(k * 1.7) * .35; hj.position.z = -Math.sin(k * 1.7) * .35; }
      cil(.01, .04, .35, 0xd9c27a, 0, h, 0, g); if (r() < .7) { const e = cil(.07, .05, .3, 0xb9c46a, .08, h * .55, 0, g); e.rotation.z = -.4; } }
    else if (tipo === 'frijol') { esf(.28 + r() * .1, elegir(r, [0x4f8a35, 0x5f9a3a]), 0, .18, 0, g).scale.set(1, .6, 1); }
    else { esf(.35, 0x4f8a35, 0, .15, 0, g).scale.set(1.3, .45, 1); if (r() < .5) esf(.14, 0xe3a13a, .3, .12, .1, g); }
    return g;
  }
  function surcos(w, d, x, z, p, c = 0x8a6a4a, paso = .9) { const g = grupo(x, 0, z, 0, p); caja(w, .05, d, osc(c, 1.12), 0, 0, 0, g, LS); for (let a = -w / 2 + paso / 2; a < w / 2; a += paso) { const s = T.malla(new THREE.CylinderGeometry(.32, .32, d - .4, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), c, a, .05, 0, g, { liso: true }); s.scale.set(1, .5, 1); } return g; }
  function tractor(x, z, ry, p, c = 0x3f8a33) { const g = grupo(x, 0, z, ry, p);
    [-1, 1].forEach((s) => { const rt = grupo(s * .95, .8, -.7, 0, g); T.malla(E.cil(.8, .8, .45), 0x2b2b2e, 0, 0, 0, rt, { rz: Math.PI / 2 }); T.malla(E.cil(.4, .4, .47), 0xf2c23a, 0, 0, 0, rt, { rz: Math.PI / 2 }); const rd = grupo(s * .8, .45, 1.4, 0, g); T.malla(E.cil(.45, .45, .3), 0x2b2b2e, 0, 0, 0, rd, { rz: Math.PI / 2 }); T.malla(E.cil(.22, .22, .32), 0xf2c23a, 0, 0, 0, rd, { rz: Math.PI / 2 }); });
    caja(.9, .9, 2.2, c, 0, .6, .7, g, LS); caja(1.4, .6, 1.2, c, 0, .7, -.7, g, LS); caja(1.1, .02, .9, 0xc9ced2, 0, 1.31, -.7, g, LC); cil(.06, .06, 1, 0x2b2b2e, .3, 1.5, 1.2, g);
    [-1, 1].forEach((s) => [-1, 1].forEach((t) => cil(.04, .04, 1.4, 0x2b2b2e, s * .6, 1.3, -.7 + t * .5, g))); caja(1.5, .08, 1.3, c, 0, 2.7, -.7, g, LS); caja(.8, .5, .05, 0x34495e, 0, 1.6, -.1, g, LC);
    personaMW({ x: 0, z: -.8, ry: 0, i: 7, atuendo: 3, pose: 'sentado', gorra: true, p: g }).position.y = 1.1;
    const ar = grupo(0, 0, -2.2, 0, g); caja(2.2, .2, .3, 0x5a5d63, 0, .5, 0, ar, LS); for (let k = -1; k <= 1; k++) { const dd = caja(.08, .6, .4, 0x8f949a, k * .8, .1, -.2, ar, LS); dd.rotation.x = .4; } return g; }
  function espantapajaros(x, z, p) { const g = grupo(x, 0, z, .3, p); cil(.05, .05, 2.2, 0x7a5a3a, 0, 0, 0, g); caja(1.6, .06, .06, 0x7a5a3a, 0, 1.6, 0, g, LS); caja(.7, .7, .3, 0xd8432c, 0, 1.2, 0, g, LS); caja(.6, .5, .25, 0x2f6db0, 0, .75, 0, g, LS); esf(.2, 0xe3c48a, 0, 2.1, 0, g); cil(.42, .42, .05, 0xd9c27a, 0, 2.25, 0, g); cil(.18, .22, .25, 0xd9c27a, 0, 2.28, 0, g); [-1, 1].forEach((s) => caja(.12, .3, .12, 0xd9c27a, s * .8, 1.45, 0, g, LS)); return g; }
  function sembradio({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(179) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 64, D = 48;
    caja(W + 8, .04, D + 8, 0xa8a060, 0, 0, 0, g, LS);
    // camino de terracería, canal de riego con compuerta y bordos con mojoneras
    caja(4, .05, D + 8, 0xd2b07a, 0, 0, 0, g, LS); for (let i = 0; i < 2; i++) caja(.4, .02, D + 8, 0xb8935c, i ? 1 : -1, .06, 0, g, LC);
    caja(W + 8, .06, 1.6, 0x9a8a6a, 0, 0, -1.6, g, LS); caja(W + 8, .07, 1, AGUA, 0, 0, -1.6, g, { liso: true }); caja(.15, 1, 1.4, 0x5a5d63, -16, 0, -1.6, g, LS); cil(.04, .04, .6, 0x8f949a, -16, 1, -1.6, g);
    // parcelas: milpa, frijol, calabaza, tierra recién arada y surcos regados
    const P = [[-W / 4 - 1, -D / 4 - 2.5, 'maiz'], [W / 4 + 1, -D / 4 - 2.5, 'arada'], [-W / 4 - 1, D / 4, 'frijol'], [W / 4 + 1, D / 4, 'calabaza']], pw = W / 2 - 4, pd = D / 2 - 5;
    P.forEach(([cx, cz, t]) => { caja(pw + 1, .25, pd + 1, 0x9a8a5a, cx, 0, cz, g, LS); surcos(pw, pd, cx, cz + 0, g, t === 'arada' ? 0x7a5a3a : 0x8a6a4a).position.y = .2;
      if (t !== 'arada') for (let a = -pw / 2 + .45; a < pw / 2; a += t === 'maiz' ? .9 : 1.8) for (let b = -pd / 2 + .5; b < pd / 2 - .3; b += t === 'maiz' ? .7 : 1.2) if (r() < .93) mata(cx + a, cz + b, g, r, t).position.y = .3;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, u]) => caja(.3, .5, .3, 0xf4f1ea, cx + s * (pw + 1) / 2, 0, cz + u * (pd + 1) / 2, g, LS)); });
    tractor(W / 4 + 6, -D / 4 - 2, 0, g); espantapajaros(-W / 4 + 5, -D / 4 + 1, g);
    // troje de adobe con techo de lámina, mezquite de sombra, burro y campesinos
    const tj = grupo(-W / 2 + 4, 0, D / 2 + 1, .2, g); caja(4, 2.4, 3, 0xc9a46c, 0, 0, 0, tj, LS); const tc = caja(4.6, .1, 3.6, 0x9aa0a6, 0, 2.6, 0, tj, LS); tc.rotation.x = .12; caja(1, 1.8, .05, 0x6b4a3a, .8, 0, 1.52, tj, LS); for (let k = 0; k < 4; k++) cil(.25, .25, .6, 0xd9c27a, -1.4 + k * .4, 0, 2, tj);
    frondoso(-W / 2 + 9, D / 2 + 2, { s: 1.2, pal: 'amarillo', r, p: g });
    const bu = grupo(-W / 2 + 10, 0, D / 2 + .5, 1.2, g); caja(.55, .6, 1.3, 0x8a7a6a, 0, .7, 0, bu, LS); caja(.35, .5, .5, 0x8a7a6a, 0, 1.2, .75, bu, LS); [-1, 1].forEach((s) => [-1, 1].forEach((t) => caja(.12, .7, .12, 0x6a5a4a, s * .18, 0, t * .5, bu, LS))); [-1, 1].forEach((s) => caja(.08, .35, .08, 0x6a5a4a, s * .1, 1.7, .7, bu, LS));
    [[-W / 4 + 3, -D / 4 - 6], [-W / 4 - 8, D / 4 + 2]].forEach(([a, b], i) => { const pe = personaMW({ x: a, z: b, ry: i * 2, i: i + 8, atuendo: (i * 4 + 3) % 10, pose: i ? 'camina' : 'parado', gorra: true, p: g }); pe.position.y = .3; const so = cil(.45, .45, .05, 0xd9c27a, 0, 0, 0, pe); so.position.y = 1.75; });
    return g;
  }

  // ── Vegetación y terreno: bosque de encinos y eucaliptos en fila ─────────────────────────────────────────────
  function encino(x, z, { s = 1, r = Math.random, p = raiz } = {}) {
    const g = grupo(x, 0, z, r() * 6.3, p), P = [0x3f5a2a, 0x56703a, 0x7a8c4a];
    const t = cil(.18 * s, .32 * s, 2 * s, 0x5a4a3e, 0, 0, 0, g); t.rotation.z = (r() - .5) * .25;
    [-1, 1].forEach((k) => { const ra = cil(.08 * s, .14 * s, 1.6 * s, 0x5a4a3e, k * .4 * s, 1.6 * s, 0, g); ra.rotation.z = -k * .8; });
    for (let i = 0; i < 9; i++) { const a = r() * 6.3, k = (.6 + r() * 1.1) * s, e = esf((.7 + r() * .45) * s, P[0], Math.cos(a) * k, (2.7 + r() * .7) * s, Math.sin(a) * k, g); e.scale.y = .7; }
    for (let i = 0; i < 6; i++) { const a = 3.4 + r() * 2, k = (.4 + r() * .7) * s, e = esf((.5 + r() * .3) * s, P[1], Math.cos(a) * k, (3.3 + r() * .5) * s, Math.sin(a) * k, g); e.scale.y = .7; }
    for (let i = 0; i < 3; i++) esf((.25 + r() * .1) * s, P[2], (-.5 + r() * .4) * s, (3.8 + r() * .3) * s, (-.5 + r() * .4) * s, g);
    return g;
  }
  function eucalipto(x, z, { s = 1, r = Math.random, p = raiz } = {}) {
    const g = grupo(x, 0, z, r() * 6.3, p), h = (9 + r() * 4) * s, P = [0x5f7f6a, 0x7a9a7f, 0x9ab89a];
    const t = cil(.12 * s, .26 * s, h, 0xd9d0c0, 0, 0, 0, g); t.rotation.z = (r() - .5) * .08; for (let k = 0; k < 4; k++) caja(.06 * s, (.6 + r()) * s, .2 * s, 0x9a7a5a, .2 * s, (.6 + r() * h * .5), (r() - .5) * .3 * s, g, LS).rotation.y = r() * 6;
    for (let i = 0; i < 7; i++) { const yy = h * (.55 + i * .07), a = r() * 6.3, k = (.3 + r() * .5) * s, e = esf((.6 + r() * .35) * s * (1 - i * .06), P[i % 3 === 2 ? 1 : 0], Math.cos(a) * k, yy, Math.sin(a) * k, g); e.scale.set(.8, 1.5, .8); }
    esf(.35 * s, P[2], 0, h * 1.02, 0, g).scale.y = 1.6;
    for (let k = 0; k < 6; k++) { const hj = caja(.3, .01, .06, 0x9ab89a, (r() - .5) * 1.4, .02, (r() - .5) * 1.4, g, LC); hj.rotation.y = r() * 6; }
    return g;
  }
  function bosqueEncinos({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(181) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 70, D = 50;
    caja(W, .04, D, 0x9aa25a, 0, 0, 0, g, LS);
    // encinar: hojarasca, claros, piedras, cerca de ganado y vereda
    for (let i = 0; i < 30; i++) { const m = cil(.6 + r() * 1.4, .6 + r() * 1.4, .02, elegir(r, [0x8a6a3a, 0x9a7a4a, 0x7a6a3a]), -W / 2 + 4 + r() * (W / 2 - 2), .05, -D / 2 + 4 + r() * (D - 8), g); m.scale.z = .5 + r() * .5; }
    const pts = []; for (let i = 0; i < 48; i++) { const a = -W / 2 + 4 + r() * (W / 2 - 4), b = -D / 2 + 4 + r() * (D - 10); if (pts.some(([u, v]) => Math.hypot(u - a, v - b) < 3.4)) continue; pts.push([a, b]); encino(a, b, { s: .9 + r() * .5, r, p: g }); }
    for (let i = 0; i < 10; i++) { const pd = esf(.4 + r() * .7, elegir(r, [0x9a948a, 0xb3ab9b, 0x8a857a]), -W / 2 + 3 + r() * (W / 2 - 4), .1, -D / 2 + 3 + r() * (D - 6), g); pd.scale.set(1.3, .6, 1); }
    for (let i = 0; i < 25; i++) matojo(-W / 2 + 2 + r() * (W / 2), -D / 2 + 2 + r() * (D - 4), g, r, .7);
    for (let a = -W / 2 + 1; a < 0; a += 3) cil(.06, .07, 1.3, 0x7a5a3a, a, 0, D / 2 - 6, g); [.6, 1.1].forEach((h) => caja(W / 2 - 1, .02, .02, 0x8f949a, -W / 4, h, D / 2 - 6, g, LC));
    for (let i = 0; i < 4; i++) { const va = grupo(-W / 2 + 8 + i * 6, 0, D / 2 - 3 + (r() - .5) * 2, r() * 6, g); caja(.7, .8, 1.8, i % 2 ? 0x6b4a3a : 0xf4f1ea, 0, .7, 0, va, LS); if (i % 2 === 0) caja(.72, .5, .6, 0x2b2b2e, 0, .9, .3, va, LS); caja(.45, .5, .6, i % 2 ? 0x6b4a3a : 0xf4f1ea, 0, 1.1, 1.1, va, LS); [-1, 1].forEach((s) => [-1, 1].forEach((t) => caja(.14, .7, .14, 0x4a3a2a, s * .22, 0, t * .7, va, LS))); }
    // camino de terracería con eucaliptos en fila a los dos lados (cortina rompevientos)
    caja(5, .05, D, 0xd2b07a, W / 4 + 4, 0, 0, g, LS); [-1, 1].forEach((s) => { for (let b = -D / 2 + 2; b < D / 2; b += 3.2) eucalipto(W / 4 + 4 + s * 4.2 + (r() - .5) * .4, b, { s: .95 + r() * .2, r, p: g }); });
    for (let b = -D / 2 + 2; b < D / 2; b += 3.2) eucalipto(W / 2 - 3, b + 1.6, { s: .9 + r() * .2, r, p: g });
    caja(9, .05, D, 0xa8a060, W / 4 + 13, 0, 0, g, LS);
    T.carro(W / 4 + 3, 8, 0, 0x9aa0a6, 'pickup', g); personaMW({ x: W / 4 + 5.6, z: -6, ry: Math.PI, i: 5, atuendo: 3, pose: 'camina', gorra: true, p: g });
    return g;
  }

  // ── Vegetación y terreno: huizache, mezquite, nopal y agave ──────────────────────────────────────────────────
  function huizache(x, z, { s = 1, r = Math.random, p = raiz } = {}) {
    const g = grupo(x, 0, z, r() * 6.3, p); for (let k = 0; k < 3; k++) { const t = cil(.05 * s, .1 * s, 1.6 * s, 0x4a3a2e, (k - 1) * .15 * s, 0, 0, g); t.rotation.z = (k - 1) * .45; }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.3 + r() * .4, k = (.7 + r() * .5) * s, e = esf((.5 + r() * .25) * s, i % 2 ? 0x5a7a30 : 0x6a8a3a, Math.cos(a) * k, (1.7 + r() * .3) * s, Math.sin(a) * k, g); e.scale.y = .45; }
    for (let i = 0; i < 12; i++) esf(.07 * s, 0xf2c23a, (r() - .5) * 2.2 * s, (1.85 + r() * .2) * s, (r() - .5) * 2.2 * s, g); return g; }
  function mezquite(x, z, { s = 1, r = Math.random, p = raiz } = {}) {
    const g = grupo(x, 0, z, r() * 6.3, p), t = cil(.14 * s, .24 * s, 1.4 * s, 0x4a3a2e, 0, 0, 0, g); t.rotation.z = .15;
    [-1, 0, 1].forEach((k) => { const ra = cil(.06 * s, .1 * s, 1.8 * s, 0x4a3a2e, k * .5 * s, 1.1 * s, k === 0 ? .4 * s : 0, g); ra.rotation.z = -k * .7; ra.rotation.x = k === 0 ? -.5 : 0; });
    for (let i = 0; i < 9; i++) { const a = r() * 6.3, k = (.6 + r() * 1.3) * s, e = esf((.55 + r() * .35) * s, elegir(r, [0x7a8a4a, 0x8a9a52, 0x6a7a3a]), Math.cos(a) * k, (2.1 + r() * .6) * s, Math.sin(a) * k, g); e.scale.y = .5; }
    for (let i = 0; i < 6; i++) { const v = caja(.04, .02, .35 * s, 0xb79a5a, (r() - .5) * 2.4 * s, (1.9 + r() * .4) * s, (r() - .5) * 2.4 * s, g, LC); v.rotation.y = r() * 6; } return g; }
  function nopal(x, z, { s = 1, r = Math.random, p = raiz } = {}) {
    const g = grupo(x, 0, z, r() * 6.3, p), penca = (px, py, pz, rz, ry, k) => { const e = esf(.32 * s * k, 0x5f8a3a, px, py, pz, g); e.scale.set(1, 1.35, .22); e.rotation.set(0, ry, rz); if (r() < .4) esf(.06 * s, r() < .5 ? 0xd8432c : 0xc9406a, px + .1 * s, py + .4 * s * k, pz, g); return e; };
    const t = cil(.1 * s, .14 * s, .5 * s, 0x8a7a5a, 0, 0, 0, g);
    penca(0, .75 * s, 0, 0, 0, 1.1); [-1, 1].forEach((k) => { penca(k * .35 * s, 1.35 * s, 0, -k * .5, .3 * k, 1); penca(k * .55 * s, 1.95 * s, .05, -k * .2, -.4 * k, .9); }); penca(0, 1.7 * s, .15 * s, 0, 1.4, .9); penca(-.1 * s, 2.45 * s, 0, .3, .8, .8); return g; }
  function agave(x, z, { s = 1, r = Math.random, p = raiz, azul = true } = {}) {
    const g = grupo(x, 0, z, r() * 6.3, p), c = azul ? 0x6a9aa0 : 0x7a9a5a; for (let i = 0; i < 18; i++) { const a = i * 2.4, inc = .3 + (i % 3) * .3, h = caja(.16 * s, (1 + r() * .4) * s * (1 - (i % 3) * .15), .06 * s, i % 4 ? c : osc(c, .85), 0, 0, 0, g, LS); h.position.set(Math.cos(a) * .15 * s, .1, Math.sin(a) * .15 * s); h.rotation.set(0, -a, 0); h.rotateZ(-inc); }
    return g; }
  function semidesierto({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(191) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 56, D = 40;
    caja(W, .04, D, 0xd2b07a, 0, 0, 0, g, LS); for (let i = 0; i < 18; i++) { const m = cil(1 + r() * 2, 1 + r() * 2, .02, elegir(r, [0xc9a46c, 0xb8935c, 0xa8a060]), -W / 2 + 3 + r() * (W / 2 - 7), .05, -D / 2 + 3 + r() * (D - 6), g); m.scale.z = .6 + r() * .5; }
    // plantío de agave azul en hileras, como en los Altos
    const ax = W / 4 + 2; caja(W / 2 - 4, .05, D - 6, 0xb5603a, ax, 0, 0, g, LS); for (let a = -W / 4 + 4; a < W / 4 - 2; a += 2.2) for (let b = -D / 2 + 5; b < D / 2 - 4; b += 2) agave(ax + a - 2, b, { s: .8 + r() * .25, r, p: g });
    // monte: huizaches en flor, mezquites, nopaleras, magueyes sueltos, piedras y una cerca de piedra
    for (let i = 0; i < 7; i++) huizache(-W / 2 + 4 + r() * (W / 2 - 6), -D / 2 + 4 + r() * (D - 8), { s: .9 + r() * .4, r, p: g });
    for (let i = 0; i < 5; i++) mezquite(-W / 2 + 4 + r() * (W / 2 - 6), -D / 2 + 4 + r() * (D - 8), { s: 1 + r() * .4, r, p: g });
    for (let i = 0; i < 9; i++) nopal(-W / 2 + 3 + r() * (W / 2 - 4), -D / 2 + 3 + r() * (D - 6), { s: .8 + r() * .5, r, p: g });
    for (let i = 0; i < 6; i++) agave(-W / 2 + 3 + r() * (W / 2 - 4), -D / 2 + 3 + r() * (D - 6), { s: 1.1 + r() * .4, r, p: g, azul: false });
    for (let i = 0; i < 30; i++) matojo(-W / 2 + 2 + r() * (W / 2), -D / 2 + 2 + r() * (D - 4), g, r, .7);
    for (let a = -D / 2 + 1; a < D / 2; a += .7) { const pd = esf(.35 + r() * .15, elegir(r, [0x9a948a, 0x8a857a, 0xb3ab9b]), -1, .25 + (r() * .1), a, g); pd.scale.set(1.1, .8, 1); if (r() < .7) esf(.25, 0x9a948a, -1 + (r() - .5) * .2, .7, a, g); }
    personaMW({ x: ax - 4, z: -3, ry: 1.4, i: 6, atuendo: 3, pose: 'parado', gorra: true, p: g }); T.carro(ax - 6, D / 2 - 2, Math.PI / 2, 0xe8e2d2, 'pickup', g);
    return g;
  }

  // ── Vegetación y terreno: canal y río con orillas de piedra ──────────────────────────────────────────────────
  function rioCanal({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(193) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 70, D = 56, AG = 0x4f8c86;
    caja(W, .04, D, 0x93ad55, 0, 0, 0, g, LS);
    // río serpenteante: tramos de cauce con agua, playas de arena, piedras de orilla, sauces y carrizo
    const curva = (t) => [-W / 2 + t * W, -8 + Math.sin(t * Math.PI * 2.2) * 7], N = 36;
    for (let i = 0; i < N; i++) { const [a0, b0] = curva(i / N), [a1, b1] = curva((i + 1) / N), L = Math.hypot(a1 - a0, b1 - b0) + .6, an = Math.atan2(b1 - b0, a1 - a0), m = [(a0 + a1) / 2, (b0 + b1) / 2], an2 = 7 + Math.sin(i * .7) * 1.5;
      const pl = caja(L, .03, an2 + 3, 0xd9c79a, m[0], .02, m[1], g, LS); pl.rotation.y = -an; const ag = caja(L, .06, an2, AG, m[0], .02, m[1], g, { liso: true }); ag.rotation.y = -an;
      [-1, 1].forEach((s) => { const nx = -Math.sin(an) * s, nz = Math.cos(an) * s; for (let k = 0; k < 3; k++) { const d0 = an2 / 2 + .2 + r() * 1.2, pd = esf(.3 + r() * .4, elegir(r, [0x9a948a, 0x8a857a, 0xb3ab9b, 0x7a756a]), m[0] + nx * d0 + (r() - .5) * L, .12, m[1] + nz * d0, g); pd.scale.set(1.2, .6, 1); }
        if (i % 3 === 0) { const d0 = an2 / 2 + 3 + r() * 2; r() < .5 ? sauce(m[0] + nx * d0, m[1] + nz * d0, g, r) : carrizo(m[0] + nx * (an2 / 2 + 1), m[1] + nz * (an2 / 2 + 1), g, r); } }); 
      if (i % 5 === 2) caja(.6, .02, .08, 0xcfe6e2, m[0] + (r() - .5) * 2, .1, m[1] + (r() - .5) * 2, g, LC).rotation.y = -an; }
    // puente de piedra de un arco sobre el río y pescador en la orilla
    const [px, pz] = curva(.5), [qx, qz] = curva(.52), pu = grupo(px, 0, pz, Math.atan2(qx - px, qz - pz) + Math.PI / 2, g); caja(3, .4, 13, 0xb3ab9b, 0, 1.8, 0, pu, LS); [-1, 1].forEach((s) => { caja(.3, .6, 13, 0x9a948a, s * 1.35, 2.2, 0, pu, LS); caja(3, 2, 2.2, 0xa9a59c, 0, 0, s * 5.4, pu, LS); }); T.malla(new THREE.TorusGeometry(3.4, .5, 6, 16, Math.PI), 0xa9a59c, 0, -1.6, 0, pu, { ry: Math.PI / 2 });
    personaMW({ x: curva(.22)[0], z: curva(.22)[1] + 5.2, ry: Math.PI, i: 4, atuendo: 6, pose: 'sentado', gorra: true, p: g }); const ca = cil(.02, .02, 3, 0x6b4a3a, curva(.22)[0], .6, curva(.22)[1] + 4, g); ca.rotation.x = -1;
    // canal de riego recto de concreto con compuertas, andador y alcantarilla bajo un camino
    const zc = 17; caja(W, .4, 5, 0xc9c6bf, 0, 0, zc, g, LS); caja(W, .05, 3.6, AG, 0, .38, zc, g, { liso: true }); [-1, 1].forEach((s) => caja(W, .5, .5, 0xd8d3c8, 0, 0, zc + s * 2.3, g, LS));
    caja(W, .04, 2, 0xd2b07a, 0, .02, zc + 3.7, g, LS); for (let a = -W / 2 + 3; a < W / 2; a += 6) frondoso(a, zc + 6, { s: .8, r, p: g });
    [-20, 14].forEach((a) => { caja(.3, 1.6, 4.2, 0x5a5d63, a, 0, zc, g, LS); caja(.5, .5, .5, 0x8f949a, a, 1.6, zc, g, LS); cil(.04, .04, .7, 0xd8432c, a, 2.1, zc, g); });
    caja(6, .5, 7, 0x9a948a, 2, .4, zc, g, LS); caja(4, .06, 9, 0xd2b07a, 2, .9, zc, g, LS); [-1, 1].forEach((s) => caja(.25, .6, 7, 0xd8d3c8, 2 + s * 2.6, .9, zc, g, LS)); caja(4, .06, 18, 0xd2b07a, 2, .02, zc + 14, g, LS);
    personaMW({ x: -8, z: zc + 3.7, ry: Math.PI / 2, i: 2, atuendo: 1, pose: 'camina', p: g }); T.carro(2, zc + 11, 0, 0x9aa0a6, 'pickup', g);
    return g;
  }
  function sauce(x, z, p, r = Math.random) { const g = grupo(x, 0, z, r() * 6, p); cil(.16, .24, 2.4, 0x5a4a3e, 0, 0, 0, g); for (let i = 0; i < 10; i++) { const a = r() * 6.3, k = .5 + r() * 1.1, e = esf(.6 + r() * .3, i % 2 ? 0x7aa040 : 0x8ab04a, Math.cos(a) * k, 2.4 + r() * .8, Math.sin(a) * k, g); e.scale.set(.8, 1.6, .8); } return g; }
  function carrizo(x, z, p, r = Math.random) { const g = grupo(x, 0, z, 0, p); for (let i = 0; i < 14; i++) { const h = cil(.03, .04, 1.6 + r() * 1.4, 0x8a9a4a, (r() - .5) * 1.4, 0, (r() - .5) * 1.4, g); h.rotation.z = (r() - .5) * .3; } return g; }

  // ── Vegetación y terreno: presa / cuerpo de agua grande ──────────────────────────────────────────────────────
  function presa({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(197) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 90, D = 70, H = 9, AG = 0x3f7f8a;
    caja(W, .04, D, 0x93ad55, 0, 0, 0, g, LS);
    // vaso: agua grande con orilla irregular (anillo de arena y franja seca de estiaje) y lomas alrededor
    const sh = new THREE.Shape(), n = 40; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = 1 + Math.sin(a * 3 + 1) * .12 + Math.sin(a * 5) * .06, px = Math.cos(a) * 34 * k, pz = Math.sin(a) * 20 * k - 10; i ? sh.lineTo(px, -pz) : sh.moveTo(px, -pz); }
    [[1.12, 0xb8a070, .02], [1.05, 0xd9c79a, .03], [1, AG, .05]].forEach(([s, c, y]) => { const m = T.malla(new THREE.ShapeGeometry(sh), c, 0, y, -10 * (1 - s), g, { rx: -Math.PI / 2, liso: true }); m.scale.set(s, s, 1); });
    for (let i = 0; i < 6; i++) { const a = Math.PI + i * .5 - .3, lo = esf(6 + r() * 2, elegir(r, [0x8a9a52, 0x7a8a4a]), Math.cos(a) * 38, -2, Math.sin(a) * 22 - 12, g); lo.scale.y = .7; }
    for (let i = 0; i < 26; i++) { const a = Math.PI + r() * Math.PI, k = 40 + r() * 6; (r() < .6 ? encino : mezquite)(Math.cos(a) * k, Math.sin(a) * (k * .65) - 10, { s: .8 + r() * .4, r, p: g }); }
    // cortina de concreto curva con corona, vertedor escalonado y casa de máquinas
    const zc = 14, cg = grupo(0, 0, zc, 0, g); caja(48, H, 4, 0xc9c6bf, 0, 0, 0, cg, LS); caja(48, .3, 5, 0xd8d3c8, 0, H, 0, cg, LS); [-1, 1].forEach((s) => caja(48, .9, .25, 0xe6e2d8, 0, H + .3, s * 2.4, cg, LS)); for (let a = -21; a <= 21; a += 7) luminaria(a, -2.2, 0, cg, 4).position.y = H + .3;
    for (let k = 0; k < 6; k++) caja(9, H - k * 1.5, 1.4, 0xd8d3c8, 14, 0, 2.6 + k * 1.4, cg, LS); for (let k = 0; k < 6; k++) caja(8, .1, 1.4, 0xe9f4f2, 14, H - k * 1.5, 2.6 + k * 1.4, cg, { liso: true });
    caja(9, .06, 30, 0x4f8c86, 14, .05, 24, g, { liso: true }); for (let k = 0; k < 10; k++) esf(.4, 0xf4f8f8, 14 + (r() - .5) * 7, .3, zc + 11 + r() * 4, g).scale.y = .4;
    caja(8, 4, 6, 0xe9dcc4, -12, 0, zc + 6, g, LS); caja(8.4, .3, 6.4, 0xd8432c, -12, 4, zc + 6, g, LS); cil(.8, .8, 6, 0x8f949a, -12, 0, zc + 2.5, g).rotation.x = .2;
    [-1, 1].forEach((s) => { caja(18, H, 10, 0x8a9a52, s * 33, 0, zc, g, LS); caja(10, .05, 4, 0xd2b07a, s * 29, H, zc, g, LS); });
    // embarcadero con lanchas, pescadores y torre de toma en el agua
    const em = grupo(-18, 0, -4, 0, g); caja(2, .3, 8, 0x8a5a3a, 0, .2, 0, em, LS); for (let a = -3.5; a <= 3.5; a += 1.75) [-1, 1].forEach((s) => cil(.1, .1, .6, 0x6b4a3a, s * .9, 0, a, em));
    [[-15.5, -6, .3, 0xd8432c], [-15.8, -1.5, -.2, 0x2f6db0], [4, -14, 1.2, 0xf4f1ea]].forEach(([a, b, rr, c]) => { const lc = grupo(a, .06, b, rr, g); caja(1.3, .5, 3.6, c, 0, 0, 0, lc, LS); caja(1, .1, 3, 0x8a5a3a, 0, .4, 0, lc, LS); });
    personaMW({ x: -18, z: -7.5, ry: Math.PI, i: 3, atuendo: 6, pose: 'sentado', gorra: true, p: g }).position.y = .5; personaMW({ x: 4, z: -14, ry: 1.2, i: 5, atuendo: 2, pose: 'sentado', p: g }).position.y = .4;
    cil(1.4, 1.6, H + 1, 0xc9c6bf, 6, 0, zc - 8, g); caja(4, .3, 2, 0x9aa0a6, 6, H + 1, zc - 5, g, LS); caja(.8, .3, 7, 0x9aa0a6, 6, H + .8, zc - 4.5, g, LS);
    return g;
  }

  // ── Vegetación y terreno: cerro con rocas y caminos de tierra ────────────────────────────────────────────────
  function roca(x, z, p, r = Math.random, s = 1, y = 0) { const g = grupo(x, y, z, r() * 6, p), c = elegir(r, [0x9a948a, 0x8a857a, 0xb3ab9b, 0x7a756a]); const m = T.malla(new THREE.DodecahedronGeometry(s, 0), c, 0, s * .45, 0, g, {}); m.scale.set(1 + r() * .5, .6 + r() * .4, .9 + r() * .4); m.rotation.set(r(), r(), r()); return g; }
  function cerro({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(199) } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 80, D = 64, H = 16, R = 28;
    caja(W, .04, D, 0xa8a060, 0, 0, 0, g, LS);
    // cerro en escalones de curvas de nivel suavizadas, con la cima pelona y laderas con pasto y arbustos
    const NV = 8, alt = (k) => H * k / NV, rad = (k) => R * (1 - k / NV) + 3;
    for (let k = 0; k < NV; k++) { const c = new THREE.Color(0x8a9a52).lerp(new THREE.Color(0xb8a070), k / NV).getHex(), m = cil(rad(k + 1), rad(k), alt(1), c, 0, alt(k), 0, g); m.scale.z = .75; m.rotation.y = k * .3; }
    // camino de tierra en espiral hasta la cima, con cruz y antena
    for (let i = 0; i < 70; i++) { const t = i / 70, a = t * Math.PI * 3.2, k = t * (NV - .8), rr = rad(k) - .6, px = Math.cos(a) * rr, pz = Math.sin(a) * rr * .75, h = alt(k), d = caja(2.2, .12, 2.6, 0xd2b07a, px, h + .02, pz, g, LS); d.rotation.y = -a; }
    caja(.3, 4, .3, 0xf4f1ea, 0, H, 0, g, LS); caja(2, .3, .3, 0xf4f1ea, 0, H + 2.8, 0, g, LS); const an = grupo(2.4, H, 1, 0, g); [-1, 1].forEach((s) => [-1, 1].forEach((t) => { const pa = cil(.05, .05, 8, 0xd8432c, s * .6, 0, t * .6, an); pa.rotation.set(-t * .07, 0, s * .07); })); esf(.25, 0xd8432c, 0, 8, 0, an);
    // rocas, peñas, arbustos y árboles por las laderas; vereda al pie hacia un camino de terracería
    for (let i = 0; i < 40; i++) { const k = r() * (NV - 1), a = r() * 6.3, rr = rad(k) * (.6 + r() * .35), px = Math.cos(a) * rr, pz = Math.sin(a) * rr * .75; roca(px, pz, g, r, .4 + r() * .9, alt(Math.floor(k) + 1) - .2); }
    for (let i = 0; i < 34; i++) { const k = r() * (NV * .55), a = r() * 6.3, rr = rad(k) * (.7 + r() * .3), px = Math.cos(a) * rr, pz = Math.sin(a) * rr * .75; const y = alt(Math.floor(k) + 1); (r() < .4 ? huizache : r() < .5 ? encino : mezquite)(px, pz, { s: .6 + r() * .3, r, p: g }).position.y = y - .1; }
    for (let i = 0; i < 40; i++) { const a = r() * 6.3, rr = R + 4 + r() * 8; matojo(Math.cos(a) * rr, Math.sin(a) * rr * .7, g, r, .8); }
    for (let i = 0; i < 6; i++) roca(-W / 2 + 5 + r() * 12, D / 2 - 5 - r() * 8, g, r, .6 + r() * .6);
    caja(W, .05, 4, 0xd2b07a, 0, .02, D / 2 - 3, g, LS); const ve = caja(16, .05, 1.6, 0xd9bf8a, 14, .03, D / 2 - 10, g, LS); ve.rotation.y = .9;
    T.carro(-12, D / 2 - 3, Math.PI / 2, 0xe8e2d2, 'pickup', g); [[0, 1], [1, 2]].forEach(([i, j]) => personaMW({ x: 18 + i * 1.5, z: D / 2 - 12 - i, ry: Math.PI + .9, i: j + 3, atuendo: (j * 4 + 1) % 10, pose: 'camina', gorra: !!i, p: g }));
    return g;
  }

  // ── Manzana: lotes alrededor del perímetro, frente a la calle, con patios al centro ─────────────────────────
  function manzana({ x0, z0, x1, z1, r = Math.random, p = raiz, mezcla = .15, evitar = () => false, especial = null }) {
    const w = x1 - x0, d = z1 - z0, hondo = Math.min(13, d / 2 - .2);
    caja(w, .06, d, 0x9cbf62, (x0 + x1) / 2, 0, (z0 + z1) / 2, p, { liso: true });
    let puesto = !especial;
    [[z1 - hondo / 2, 0], [z0 + hondo / 2, Math.PI]].forEach(([zc, ry], fila) => {
      let a = x0 + .2;
      while (a < x1 - 3) {
        let ancho = Math.min(x1 - a - .2, 5 + r() * 5); if (x1 - a - ancho < 4.5) ancho = x1 - a - .2;
        const cx = a + ancho / 2; a += ancho + .15; if (evitar(cx, zc)) continue;
        const u = r(), dd = hondo - (r() < .5 ? 2.6 : .4), o = { x: cx, z: zc + (fila ? 1 : -1) * (hondo - dd) / 2, ry, w: ancho - .2, d: dd, r, p, patio: hondo - dd };
        if (!puesto && fila === 0) { puesto = true; local({ ...o, z: zc, d: hondo - .4, letrero: especial }); continue; }
        if (u < mezcla * .35 && ancho > 8) depto({ ...o, z: zc, pisos: 4 + (r() * 4 | 0), d: hondo - .4 });
        else if (u < mezcla) local({ ...o, z: zc, d: hondo - .4 });
        else if (u < .55) casaTeja({ ...o, pisos: 1 + (r() < .7 ? 1 : 0), barda: o.patio > 1 });
        else if (ancho < 6.5) casaAngosta({ ...o, pisos: 3 });
        else casaAzotea({ ...o, pisos: 1 + (r() * 3 | 0) });
        if (r() < .6 && d - 2 * hondo > -1) frondoso(cx + (r() - .5) * 3, (z0 + z1) / 2 + (r() - .5) * 1.5, { s: 1 + r() * .3, r, p });
      }
    });
  }

  // ── Vehículos: camión foráneo (autobús de pasajeros de dos ejes atrás) y andén de central ─────────────────────
  const oscuro = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  function maleta(x, y, z, c, p, ry = 0, s = 1) { const g = grupo(x, y, z, ry, p); caja(.45 * s, .62 * s, .26 * s, c, 0, .06, 0, g, LS); caja(.47 * s, .04, .28 * s, oscuro(c, .7), 0, .38 * s, 0, g, LS); caja(.14, .04, .04, 0x2b2b2e, 0, .68 * s, 0, g, LS); [-.15, .15].forEach((a) => cil(.035, .035, .04, 0x1a1a1c, a * s, 0, .1 * s, g)); return g; }
  function camionForaneo(x, z, ry, p, { c = 0xf4f1ea, c2 = 0x2f6db0, c3 = 0xe3a13a, linea = 'Autobuses del Bajío', destino = 'GUADALAJARA', abierto = false } = {}) {
    const g = grupo(x, 0, z, ry, p), L = 13.6, W = 2.55, V = { liso: true, crudo: true };
    // carrocería: faldón con bodegas, banda de ventanas polarizadas y techo redondeado con aire acondicionado
    caja(W, 1.2, L, c, 0, .4, 0, g, LS); caja(W - .02, 1.55, L - .3, c, 0, 1.6, -.1, g, LS); caja(W + .02, 1.25, L - 3.6, 0x24303a, 0, 1.75, -1.4, g, LS);
    caja(W - .2, .35, L - .5, c, 0, 3.15, -.15, g, LS); caja(W - .7, .2, L - 1.2, oscuro(c, .92), 0, 3.5, -.2, g, LS); caja(1.6, .3, 2.6, 0xd6d1c6, 0, 3.5, -3.5, g, LS);
    for (let a = -L / 2 + 1.5; a < L / 2 - 2.6; a += 1.55) [-1, 1].forEach((s) => caja(.04, 1.25, .07, 0x1a1a1c, s * (W / 2 + .01), 1.75, a, g, V));
    // franjas de la línea (genérica) y su nombre a los lados
    [-1, 1].forEach((s) => { caja(.03, .22, L - .4, c2, s * (W / 2 + .01), 1.3, -.1, g, V); caja(.03, .1, L - .4, c3, s * (W / 2 + .01), 1.15, -.1, g, V); const f = caja(.03, .6, 3, c2, s * (W / 2 + .01), .55, -L / 2 + 2, g, V); f.rotation.x = .25;
      T.letrero(linea, 4.6, .45, s * (W / 2 + .03), 3.12, -1, s * Math.PI / 2, g, { fondo: null, color: '#' + new THREE.Color(c2).getHexString() });
      // puertas de bodega de equipaje entre los ejes
      for (let k = 0; k < 3; k++) { const zb = -1.9 + k * 1.75; if (abierto && s > 0 && k === 1) { const pu = caja(.06, 1, 1.6, c, s * (W / 2 + .5), .45, zb, g, LS); pu.rotation.z = -s * 1.1; caja(.02, .95, 1.5, 0x3a3c42, s * (W / 2 - .02), .45, zb, g, V); } else caja(.03, .95, 1.6, oscuro(c, .94), s * (W / 2 + .005), .45, zb, g, V); caja(.03, .05, .2, 0x9aa0a6, s * (W / 2 + .02), .9, zb, g, V); }
      // puerta de pasajeros (lado derecho) y espejos tipo «orejas» al frente
      if (s > 0) { caja(.04, 2.3, 1, 0x34495e, s * (W / 2 + .01), .45, L / 2 - 1.5, g, V); caja(.03, .08, .9, 0x9aa0a6, s * (W / 2 + .03), 1.6, L / 2 - 1.5, g, V); }
      const o = grupo(s * (W / 2 - .05), 2.8, L / 2 + .1, 0, g); const br = caja(.05, .05, .5, 0x2b2b2e, s * .2, 0, .2, o, LS); br.rotation.y = s * .6; const es = caja(.06, .55, .2, 0x2b2b2e, s * .42, -.55, .45, o, LS); es.rotation.x = .15; });
    // frente: parabrisas inclinado, letrero de destino, faros y defensa
    const zf = L / 2; const pb = caja(W - .15, 1.6, .06, 0x34495e, 0, 1.6, zf - .15, g, V); pb.rotation.x = -.12; caja(W - .4, .06, .08, 0x1a1a1c, 0, 2.47, zf - .25, g, V);
    caja(W - .3, .3, .05, 0x1a1a1c, 0, 2.9, zf - .3, g, V); T.letrero(destino, 2, .22, 0, 3.05, zf - .26, 0, g, { fondo: '#1a1a1c', color: '#f2c23a' });
    caja(W, .5, .2, oscuro(c, .9), 0, .35, zf, g, LS); [-1, 1].forEach((s) => { caja(.55, .18, .05, 0xfff0b8, s * .85, .95, zf + .01, g, V); caja(.2, .12, .05, 0xf2a23a, s * 1.12, .95, zf + .01, g, V); });
    caja(1, .22, .05, 0x5a5d63, 0, .9, zf + .01, g, V); caja(.8, .12, .02, 0xf4f1ea, 0, .45, zf + .11, g, V); [-.75, -.25, .25, .75].forEach((a) => caja(.12, .06, .05, 0xf2c23a, a, 3.35, zf - .35, g, V));
    // atrás: rejilla del motor, calaveras y número económico
    const zt = -L / 2; caja(W - .2, .9, .05, 0x3a3c42, 0, 1, zt - .01, g, V); for (let i = 0; i < 6; i++) caja(W - .5, .04, .05, 0x5a5d63, 0, 1.1 + i * .12, zt - .03, g, V);
    caja(W - .3, .7, .05, 0x24303a, 0, 2.3, zt - .01, g, V); [-1, 1].forEach((s) => caja(.25, .9, .05, 0xd8432c, s * 1.1, 1.1, zt - .02, g, V)); T.letrero('2417', .6, .22, 0, 3.05, zt - .03, Math.PI, g, { fondo: null, color: '#1a1a1c' });
    // ejes: delantero y tándem trasero, rines plateados
    [L / 2 - 2.6, -L / 2 + 3.6, -L / 2 + 2.3].forEach((a) => [-1, 1].forEach((s) => { const w = grupo(s * 1.12, .5, a, 0, g); T.malla(E.cil(.5, .5, .32), 0x232326, 0, 0, 0, w, { rz: Math.PI / 2 }); T.malla(E.cil(.28, .28, .34), 0xc9ced2, 0, 0, 0, w, { rz: Math.PI / 2 }); caja(.06, .3, 1.2, 0x1a1a1c, s * .2, .42, 0, w, LS); }));
    return g;
  }
  function andenCentral({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(211) } = {}) {
    const g = grupo(x, 0, z, ry, p), AL = 40, V0 = { liso: true, crudo: true };
    // patio de maniobras de concreto con cajones pintados y andén techado
    caja(AL + 8, .04, 34, 0xb9b4aa, 0, 0, 0, g, LS); caja(AL + 8, .05, 20, 0x8e8d8a, 0, 0, 2, g, LS);
    for (let a = -AL / 2 + 2; a <= AL / 2 - 2; a += 6) { const s = caja(.15, .02, 15, 0xf4f1ea, a, .06, 3.5, g, V0); s.rotation.y = .35; }
    caja(AL, .4, 6, 0xd9cfc0, 0, 0, -11, g, LS); caja(AL, .02, .3, 0xf2c23a, 0, .4, -8.2, g, V0);
    for (let a = -AL / 2 + 1; a < AL / 2; a += 5) cil(.15, .15, 4.2, 0x9aa0a6, a, .4, -10, g);
    caja(AL + 1, .25, 8, 0xf4f1ea, 0, 4.6, -10.5, g, LS); caja(AL + 1.2, .5, .25, 0x2f6db0, 0, 4.45, -6.5, g, LS);
    for (let a = -AL / 2 + 3; a < AL / 2; a += 6) { caja(1.6, .4, .08, 0x1a1a1c, a, 3.7, -7.5, g, LS); T.letrero(String(((a + AL / 2) / 6 | 0) + 1), .5, .3, a, 3.9, -7.45, 0, g, { fondo: '#1a1a1c', color: '#f2c23a' }); }
    // edificio de la terminal al fondo: taquillas, sala de espera de vidrio y letrero genérico
    caja(AL, 5, 6, 0xf0c9a8, 0, 0, -17, g, LS); caja(AL - 4, 3, .06, 0x9fc3d6, 0, .4, -13.97, g, { liso: true }); for (let a = -AL / 2 + 2; a < AL / 2; a += 3) caja(.1, 3, .1, 0xd8d3c8, a, .4, -13.95, g, LS);
    caja(AL + .4, .5, 6.4, 0xd9cfc0, 0, 5, -17, g, LS); T.letrero('CENTRAL DE AUTOBUSES', 12, 1.2, 0, 5.9, -13.75, 0, g, { fondo: '#2f6db0', color: '#ffffff' });
    for (let i = 0; i < 4; i++) caja(1.6, 1.2, .2, 0xf4f1ea, -14 + i * 2.2, 1.2, -13.8, g, LS);
    for (let a = -AL / 2 + 4; a < AL / 2 - 2; a += 7) { caja(2.4, .45, .5, 0x9aa0a6, a, .4, -12.8, g, LS); caja(2.4, .4, .08, 0x9aa0a6, a, .85, -13.05, g, LS); }
    // camiones foráneos estacionados en batería, uno cargando maletas; urbano esperando en la calle
    const LIN = [[0xf4f1ea, 0x2f6db0, 0xe3a13a, 'Autobuses del Bajío', 'GUADALAJARA'], [0xf4f1ea, 0xd8432c, 0x2b2b2e, 'Transportes del Pacífico', 'MANZANILLO'], [0x2b2b2e, 0xe3a13a, 0xf4f1ea, 'Ejecutivo Occidente', 'MÉXICO'], [0xf4f1ea, 0x3f8a33, 0xf2c23a, 'Rápidos de la Sierra', 'TEPIC']];
    LIN.forEach(([c, c2, c3, linea, destino], i) => camionForaneo(-AL / 2 + 6 + i * 9, 0, Math.PI - .35, g, { c, c2, c3, linea, destino, abierto: i === 1 }));
    camionUrbano(-6, 15, Math.PI / 2, g, 0x2f8a6a); camionUrbano(14, 15, Math.PI / 2, g, 0xd8432c);
    caja(AL + 8, .03, 6, ASF, 0, .02, 15, g, LS); for (let a = -AL / 2; a < AL / 2 + 4; a += 4) caja(2, .02, .15, 0xf4f1ea, a, .06, 15, g, V0);
    // pasajeros con maletas, maletero y bancas
    for (let i = 0; i < 9; i++) { const xx = -AL / 2 + 3 + i * 4.2 + r() * 1.5, zz = -9.2 - r() * 1.6; personaMW({ x: xx, z: zz, ry: r() * 6.28, i: i + 1, atuendo: (i * 3 + 1) % 10, pose: i % 3 === 0 ? 'camina' : i % 4 === 1 ? 'telefono' : 'parado', p: g }).position.y = .4; maleta(xx + .5, .4, zz, elegir(r, [0x2b2b2e, 0x2f6db0, 0xd8432c, 0x7a2f2f, 0x5a6b78]), g, r() * 3); }
    const xm = -AL / 2 + 15 + 2.1, zm = -1.6; personaMW({ x: xm, z: zm, ry: -Math.PI / 2, i: 3, atuendo: 6, pose: 'caja', gorra: true, p: g });
    for (let i = 0; i < 5; i++) maleta(xm - .8 - (i % 3) * .5, (i / 3 | 0) * .7, zm - .8, elegir(r, [0x2b2b2e, 0x2f6db0, 0x9aa0a6, 0x7a2f2f]), g, .2);
    return g;
  }
  // ── Vehículos: camión rabón (un eje atrás) y torton (dos ejes atrás), de cofre y sin marca real ───────────────
  function camionCarga(x, z, ry, p, { tipo = 'rabon', caja: cj = 'seca', c = 0xd8432c, cc = 0xf4f1ea, carga = true, r = semilla(223) } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true }, tor = tipo === 'torton', LC = tor ? 7.4 : 5.6, W = 2.45, zc = 3.1, zcj = zc - 1.6 - LC / 2 - .15;
    // chasis, tanques de diésel y defensa
    caja(1.1, .3, LC + 4.6, 0x2b2b2e, 0, .7, zc - (LC + 4.6) / 2 + 1.9, g, LS); [-1, 1].forEach((s) => { cil(.3, .3, .9, 0xc9ced2, s * .95, .3, zc - 2.3, g, { rx: Math.PI / 2 }); caja(.5, .7, .45, 0x3a3c42, s * .95, .55, zc - 3.1, g, LS); });
    caja(W, .35, .25, 0x9aa0a6, 0, .55, zc + 2.05, g, LS);
    // cofre y cabina con parabrisas, puertas, espejos y escape vertical
    caja(1.9, 1.1, 1.8, c, 0, .9, zc + 1, g, LS); caja(1.6, .05, 1.6, oscuro(c, .85), 0, 2, zc + 1, g, LS); caja(1.7, .7, .06, 0x3a3c42, 0, 1, zc + 1.9, g, V); for (let i = 0; i < 4; i++) caja(1.5, .05, .07, 0x9aa0a6, 0, 1.1 + i * .15, zc + 1.92, g, V);
    [-1, 1].forEach((s) => { caja(.45, .5, 1.1, c, s * 1.05, .75, zc + 1.2, g, LS); caja(.3, .18, .05, 0xfff0b8, s * .75, 1.55, zc + 1.92, g, V); });
    caja(W, 1.9, 1.8, c, 0, .9, zc - .7, g, LS); caja(W - .2, .9, .06, 0x34495e, 0, 1.85, zc + .21, g, V); caja(W + .02, .12, 1.82, cc, 0, 1.45, zc - .7, g, V);
    [-1, 1].forEach((s) => { caja(.04, .8, 1.1, 0x34495e, s * (W / 2 + .01), 1.85, zc - .55, g, V); caja(.04, .06, .25, 0x9aa0a6, s * (W / 2 + .02), 1.6, zc - .3, g, V); caja(.05, .5, .18, 0x2b2b2e, s * (W / 2 + .3), 1.9, zc + .1, g, LS); caja(.3, .04, .04, 0x2b2b2e, s * (W / 2 + .15), 2.2, zc + .1, g, LS); caja(.5, .25, .05, 0x2b2b2e, s * 1.05, 1.25, zc + .75, g, V); });
    cil(.08, .08, 2.2, 0xc9ced2, W / 2 - .15, 1.2, zc - 1.7, g); caja(W - .3, .15, 1.2, oscuro(c, .9), 0, 2.8, zc - .8, g, LS); [-.5, 0, .5].forEach((a) => caja(.12, .06, .05, 0xf2a23a, a, 2.8, zc + .2, g, V));
    // caja: seca (aluminio con puertas atrás), de estacas (redilas de madera) o de volteo
    const zt = zcj - LC / 2;
    if (cj === 'seca') { caja(W + .05, 2.5, LC, 0xeef0f2, 0, 1.1, zcj, g, LS); for (let a = -LC / 2 + .6; a < LC / 2; a += .6) [-1, 1].forEach((s) => caja(.03, 2.5, .05, 0xc9ced2, s * (W / 2 + .03), 1.1, zcj + a, g, V)); caja(W + .1, .12, LC + .05, 0xc9ced2, 0, 3.55, zcj, g, LS);
      [-1, 1].forEach((s) => { caja(.03, .5, LC - 1, cc, s * (W / 2 + .045), 2.3, zcj, g, V); T.letrero('FLETES Y MUDANZAS', Math.min(4.5, LC - 1), .4, s * (W / 2 + .06), 2.3, zcj, s * Math.PI / 2, g, { fondo: null, color: '#' + new THREE.Color(c).getHexString() }); });
      caja(W - .1, 2.4, .05, 0xdfe2e5, 0, 1.15, zt - .02, g, V); caja(.04, 2.4, .06, 0x9aa0a6, 0, 1.15, zt - .05, g, V); [-.6, .6].forEach((a) => caja(.04, 2.3, .06, 0x5a5d63, a, 1.2, zt - .06, g, V)); }
    else if (cj === 'estacas') { caja(W, .15, LC, 0x7a5a3a, 0, 1.05, zcj, g, LS); [-1, 1].forEach((s) => { for (let a = -LC / 2 + .2; a <= LC / 2; a += .9) caja(.1, 1.5, .1, 0x6a4a2e, s * (W / 2 - .05), 1.2, zcj + a, g, LS); for (let k = 0; k < 3; k++) caja(.06, .14, LC, 0x8a5a3a, s * (W / 2 - .02), 1.45 + k * .45, zcj, g, LS); }); for (let k = 0; k < 3; k++) caja(W, .14, .06, 0x8a5a3a, 0, 1.45 + k * .45, zt + .05, g, LS);
      if (carga) for (let f = 0; f < (tor ? 9 : 6); f++) for (let k = 0; k < 4; k++) for (let n = 0; n < (f < 3 ? 2 : 1); n++) huacal(-.8 + k * .53, 1.2 + n * .26, zcj + LC / 2 - .4 - f * .42, elegir(r, [0xe3a13a, 0x3f8a33, 0xd8432c, 0xf2c23a]), g, r); }
    else if (cj === 'pipa') { // tanque de agua potable en cilindro con mamparas, escalera, pasarela, válvulas y manguera
      const tq = T.malla(E.cil(1.05, 1.05, LC - .3), c, 0, 2.2, zcj, g, { rx: Math.PI / 2 }); tq.scale.x = 1.12; [-1, 1].forEach((s) => T.malla(E.esfera(1.05), c, 0, 2.2, zcj + s * (LC / 2 - .15), g).scale.set(1.12, 1, .25));
      for (let a = -LC / 2 + 1.2; a < LC / 2 - .6; a += 1.6) T.malla(E.cil(1.1, 1.1, .08), oscuro(c, .8), 0, 2.2, zcj + a, g, { rx: Math.PI / 2 }).scale.x = 1.12;
      caja(.5, .06, LC - 1, 0x9aa0a6, 0, 3.27, zcj, g, LS); [-1, 1].forEach((s) => { for (let a = -LC / 2 + .5; a < LC / 2; a += 1.2) caja(.04, .5, .04, 0x9aa0a6, s * .25, 3.3, zcj + a, g, LS); caja(.04, .04, LC - 1, 0x9aa0a6, s * .25, 3.8, zcj, g, LS);
        T.letrero('AGUA POTABLE', Math.min(4, LC - 1.5), .5, s * 1.19, 2.2, zcj, s * Math.PI / 2, g, { fondo: null, color: '#ffffff' }); });
      for (let k = 0; k < 2; k++) cil(.3, .3, .12, 0x5a5d63, 0, 3.27, zcj - .8 + k * 1.6, g); for (let i = 0; i < 6; i++) caja(.5, .04, .04, 0x9aa0a6, 0, 1 + i * .35, zt - .02, g, LS); [-.3, .3].forEach((a) => caja(.04, 2.2, .04, 0x9aa0a6, a, 1, zt - .02, g, LS));
      cil(.12, .12, .3, 0x3a3c42, .7, .9, zt - .1, g); const mg = T.malla(E.cil(.06, .06, 2.4), 0x1a1a1c, 1.2, .9, zcj, g, { rx: Math.PI / 2 }); mg.position.x = W / 2 + .05; }
    else if (cj === 'basura') { // caja compactadora con tolva trasera, pistones y estribos para los macheteros
      caja(W, 2.6, LC - 1.4, c, 0, 1.05, zcj + .7, g, LS); caja(W - .2, .1, LC - 1.6, oscuro(c, .85), 0, 3.65, zcj + .7, g, LS); for (let a = -LC / 2 + 2; a < LC / 2; a += 1.1) [-1, 1].forEach((s) => caja(.04, 2.4, .08, oscuro(c, .8), s * (W / 2 + .01), 1.15, zcj + a, g, V));
      [-1, 1].forEach((s) => { caja(.03, .45, LC - 2, 0xf4f1ea, s * (W / 2 + .02), 2.5, zcj + .7, g, V); T.letrero('SERVICIOS MUNICIPALES', Math.min(4.2, LC - 2.2), .38, s * (W / 2 + .04), 2.5, zcj + .7, s * Math.PI / 2, g, { fondo: null, color: '#3a3c42' }); caja(.05, .25, 1.4, 0xf2c23a, s * (W / 2 + .03), 1.3, zcj + .7, g, V); });
      const tl = grupo(0, 1.05, zt + .7, 0, g); caja(W - .05, 2.4, 1.5, oscuro(c, .9), 0, .1, -.7, tl, LS); const tp = caja(W - .2, 1.2, .1, 0x3a3c42, 0, 1.2, -1.45, tl, LS); tp.rotation.x = -.3; caja(W - .4, .6, .9, 0x2b2b2e, 0, .05, -.85, tl, LS);
      [-1, 1].forEach((s) => { const pi = cil(.07, .07, 1.6, 0xc9ced2, s * (W / 2 - .2), .5, -.6, tl); pi.rotation.x = .5; caja(.5, .06, .4, 0x5a5d63, s * .8, -.4, -1.6, tl, LS); caja(.04, .8, .04, 0x9aa0a6, s * 1.05, .3, -1.55, tl, LS); caja(.2, .12, .05, 0xd8432c, s * 1, 2.3, -1.46, tl, V); });
      [-.6, .6].forEach((a) => caja(.2, .12, .05, 0xf2a23a, a, 2.55, -1.46, tl, V)); }
    else if (cj === 'revolvedora') { // olla revolvedora inclinada con franjas en espiral, tolva, canalón, tanque de agua y escalera
      const H = LC * .42, Y = 2.35, d = grupo(0, Y, zcj + .1, 0, g); d.rotation.x = .14; T.malla(E.esfera(1.15), cc, 0, 0, 0, d).scale.set(1, 1, H / 1.15);
      for (let k = -2; k <= 2; k++) { const a = k * H * .3, rr = 1.15 * Math.sqrt(1 - (a / H) ** 2) + .02; T.malla(new THREE.TorusGeometry(rr, .07, 6, 22), c, 0, 0, a, d, { rx: .35, crudo: false }); }
      T.malla(E.cil(.45, .8, 1.1), cc, 0, 0, -H + .1, d, { rx: -Math.PI / 2 }); T.malla(E.cil(.38, .38, .12), 0x2b2b2e, 0, 0, -H - .5, d, { rx: -Math.PI / 2 });
      [-1, 1].forEach((s) => T.letrero('CONCRETOS', 2.4, .5, s * 1.17, 0, 0, s * Math.PI / 2, d, { fondo: null, color: '#' + new THREE.Color(c).getHexString() }));
      caja(.5, 1.3, .5, 0x3a3c42, 0, 1, zcj + LC / 2 - .5, g, LS); caja(.9, .8, .7, 0xf4f1ea, 0, 1.05, zcj + LC / 2 - .1, g, LS); [-1, 1].forEach((s) => caja(.15, 2.1, .15, 0x3a3c42, s * .7, 1, zt + .9, g, LS));
      cil(.55, .25, .6, 0x9aa0a6, 0, 2.95, zt + .35, g); const ch = caja(.45, .08, 1.6, 0x9aa0a6, 0, 2.2, zt - .5, g, LS); ch.rotation.x = -.45; [-1, 1].forEach((s) => { const b = caja(.04, .15, 1.6, 0x9aa0a6, s * .22, 2.24, zt - .5, g, LS); b.rotation.x = -.45; });
      for (let i = 0; i < 7; i++) caja(.5, .04, .04, 0x9aa0a6, -.8, 1 + i * .3, zt + .55, g, LS); [-1.05, -.55].forEach((a) => caja(.04, 2.1, .04, 0x9aa0a6, a, 1, zt + .55, g, LS)); }
    else { const v = grupo(0, 1.05, zcj, 0, g); caja(W, .2, LC, 0x3a3c42, 0, 0, 0, v, LS); [-1, 1].forEach((s) => { const l = caja(.12, 1.3, LC, c, s * (W / 2 - .06), .2, 0, v, LS); l.rotation.z = -s * .08; }); caja(W, 1.5, .15, c, 0, .2, LC / 2 - .07, v, LS); caja(W - .2, 1.3, .12, oscuro(c, .8), 0, .2, -LC / 2 + .06, v, LS);
      if (carga) { const m = T.malla(E.esfera(1), 0xb08a5a, 0, 1.2, 0, v); m.scale.set(1.05, .55, LC * .45); } }
    // ejes: delantero y trasero (doble rodada); el torton lleva tándem
    const ejes = [zc + 1, ...(tor ? [zt + 1.6, zt + 2.85] : [zt + 1.6])];
    ejes.forEach((a, k) => [-1, 1].forEach((s) => (k ? [.85, 1.15] : [1.05]).forEach((xx) => { const w = grupo(s * xx, .5, a, 0, g); T.malla(E.cil(.5, .5, .28), 0x232326, 0, 0, 0, w, { rz: Math.PI / 2 }); T.malla(E.cil(.26, .26, .3), 0xc9ced2, 0, 0, 0, w, { rz: Math.PI / 2 }); })));
    [-1, 1].forEach((s) => { const lo = caja(.04, .5, .55, 0x1a1a1c, s * 1.1, .35, zt + .3, g, V); lo.rotation.x = .05; caja(.22, .12, .05, 0xd8432c, s * 1, .85, zt - .03, g, V); });
    caja(.8, .2, .03, 0xf2c23a, 0, .6, zt - .03, g, V); return g;
  }
  function patioFletes({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(229) } = {}) {
    const g = grupo(x, 0, z, ry, p), V0 = { liso: true, crudo: true };
    caja(40, .04, 30, 0x9b968c, 0, 0, 0, g, LS); caja(40, .03, 6, ASF, 0, .02, 13, g, LS); for (let a = -18; a < 20; a += 4) caja(2, .02, .15, 0xf4f1ea, a, .06, 13, g, V0);
    // bodega con andén de carga, cortinas y rampa
    caja(26, 6.5, 8, 0xe6e2d8, -2, 0, -11, g, LS); caja(26.4, .4, 8.4, 0xc9553b, -2, 6.5, -11, g, LS); caja(26, 1.2, 2.2, 0xc9c6bf, -2, 0, -6, g, LS); T.letrero('FLETES DEL CENTRO', 10, 1.2, -2, 5.2, -6.95, 0, g, { fondo: '#2f6db0', color: '#ffffff' });
    for (let i = 0; i < 4; i++) { const xx = -12 + i * 6.5; caja(3.2, 3.6, .1, i === 1 ? 0x3a3c42 : 0xbfc4c9, xx, 1.2, -6.96, g, LS); caja(3.6, .15, .5, 0x5a5d63, xx, 4.8, -6.8, g, LS); caja(3.2, .2, .4, 0x1a1a1c, xx, 1.1, -4.85, g, LS); }
    const rp = caja(4, .2, 2.5, 0xc9c6bf, 14, 0, -6, g, LS); rp.position.y = .55; rp.rotation.z = Math.atan(1.2 / 4);
    // camiones: rabón seca y torton seca en reversa al andén, torton de estacas con huacales, rabón de volteo
    camionCarga(-5.5, -.7, 0, g, { tipo: 'rabon', c: 0x2f6db0 }); camionCarga(1, 1.1, 0, g, { tipo: 'torton', c: 0xd8432c });
    camionCarga(-14, 6, Math.PI / 2 + .2, g, { tipo: 'torton', caja: 'estacas', c: 0x3f8a33 }); camionCarga(12, 7, -Math.PI / 2 - .3, g, { tipo: 'rabon', caja: 'volteo', c: 0xe3a13a });
    // cargadores con cajas, tarimas y el despachador
    for (let i = 0; i < 4; i++) personaMW({ x: -6.5 + i * 1.6, z: -5.6, ry: Math.PI * (i % 2), i: i + 2, atuendo: (i * 3 + 4) % 10, pose: i < 3 ? 'caja' : 'senala', gorra: i % 2 === 0, p: g }).position.y = 1.2;
    for (let i = 0; i < 8; i++) cajaCarton(-11 + (i % 4) * .55, 1.2 + (i / 4 | 0) * .4, -6.4, .5, g);
    for (let i = 0; i < 3; i++) tarima(15 - i * 1.4, 0, 3, g); personaMW({ x: 16, z: 1, ry: -2.4, i: 7, atuendo: 2, pose: 'telefono', p: g });
    return g;
  }
  // ── Vehículos: ambulancia de caja y patrullas genéricas (sedán y pickup) ─────────────────────────────────────
  function cono(x, z, p) { const g = grupo(x, 0, z, 0, p); caja(.4, .04, .4, 0x1a1a1c, 0, 0, 0, g, LS); cil(.04, .17, .65, 0xe8702a, 0, .04, 0, g); cil(.11, .14, .1, 0xf4f1ea, 0, .3, 0, g); return g; }
  function camilla(x, y, z, p, ry = 0) { const g = grupo(x, y, z, ry, p); caja(.6, .12, 1.9, 0xf4f1ea, 0, .75, 0, g, LS); caja(.55, .08, .4, 0x2f6db0, 0, .87, .7, g, LS); caja(.5, .06, 1.7, 0x5a5d63, 0, .3, 0, g, LS); [-.7, .7].forEach((a) => { caja(.05, .45, .05, 0x9aa0a6, -.2, .3, a, g, LS); caja(.05, .45, .05, 0x9aa0a6, .2, .3, a, g, LS); [-.22, .22].forEach((b) => cil(.06, .06, .06, 0x1a1a1c, b, 0, a, g)); }); return g; }
  function ambulanciaMW(x, z, ry, p, { abierta = false, c2 = 0xd8432c } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true }, W = 2.3;
    // cabina tipo van con cofre corto, parabrisas y faros; caja médica cuadrada atrás
    caja(2.05, .9, 1.3, 0xf4f1ea, 0, .45, 2.75, g, LS); caja(2.05, 1.05, 1.5, 0xf4f1ea, 0, 1.35, 1.45, g, LS); const pb = caja(1.9, .8, .05, 0x34495e, 0, 1.5, 2.2, g, V); pb.rotation.x = -.35;
    [-1, 1].forEach((s) => { caja(.04, .7, .9, 0x34495e, s * 1.03, 1.55, 1.55, g, V); caja(.3, .15, .05, 0xfff0b8, s * .7, 1, 3.41, g, V); caja(.05, .35, .15, 0x2b2b2e, s * 1.2, 1.7, 2.05, g, LS); });
    caja(1.2, .3, .05, 0x3a3c42, 0, .75, 3.41, g, V); caja(2.1, .25, .2, 0x9aa0a6, 0, .35, 3.42, g, LS); T.letrero('AMBULANCIA', 1.5, .25, 0, 1.08, 3.43, 0, g, { fondo: null, color: '#d8432c' });
    caja(W, 2.45, 4, 0xf4f1ea, 0, .4, -1.3, g, LS); caja(W + .02, .3, 4.02, c2, 0, 1.05, -1.3, g, V); caja(W + .02, .1, 4.02, 0xf2c23a, 0, 1.4, -1.3, g, V);
    [-1, 1].forEach((s) => { caja(.03, .5, .7, 0x34495e, s * (W / 2 + .01), 1.85, -.3, g, V); const cr = grupo(s * (W / 2 + .02), 2.05, -2.1, 0, g); caja(.02, .7, .22, c2, 0, -.35, 0, cr, V); caja(.02, .22, .7, c2, 0, -.11, 0, cr, V); T.letrero('URGENCIAS', 1.8, .3, s * (W / 2 + .03), 1.62, -1.3, s * Math.PI / 2, g, { fondo: null, color: '#d8432c' }); });
    // barra de luces y torretas en las esquinas de la caja
    torreta(0, 2.4, 2.05, g); [-1, 1].forEach((s) => [.6, -3.2].forEach((a) => caja(.25, .12, .2, a > 0 ? 0xd8432c : 0x2f6db0, s * (W / 2 - .15), 2.85, a, g, V))); caja(.8, .25, .8, 0xdcd8cf, 0, 2.85, -1.6, g, LS);
    // atrás: puertas (abiertas con la camilla afuera) y estribo
    const zt = -3.3; caja(W - .2, .15, .4, 0x5a5d63, 0, .35, zt - .2, g, LS);
    if (abierta) { [-1, 1].forEach((s) => { const pu = grupo(s * (W / 2 - .05), .45, zt, s * 1.4, g); caja(.05, 2.2, 1.1, 0xf4f1ea, 0, 0, -.55, pu, LS); caja(.07, .5, .6, 0x34495e, 0, 1.3, -.5, pu, V); }); caja(W - .2, 2.2, .05, 0xcfe3ea, 0, .5, zt + .05, g, V); camilla(0, 0, zt - 1.6, g); }
    else { caja(W - .2, 2.2, .05, 0xf4f1ea, 0, .45, zt - .02, g, V); caja(.03, 2.2, .06, 0x9aa0a6, 0, .45, zt - .04, g, V); [-.5, .5].forEach((a) => caja(.6, .5, .05, 0x34495e, a, 1.75, zt - .05, g, V)); }
    [-1, 1].forEach((s) => caja(.2, .5, .05, 0xd8432c, s * 1, .7, zt - .03, g, V));
    [[2.6, 1], [-2.2, 1]].forEach(([a, xx], k) => [-1, 1].forEach((s) => { const w = grupo(s * xx, .42, a, 0, g); T.malla(E.cil(.42, .42, .26), 0x232326, 0, 0, 0, w, { rz: Math.PI / 2 }); T.malla(E.cil(.22, .22, .28), 0xc9ced2, 0, 0, 0, w, { rz: Math.PI / 2 }); }));
    return g;
  }
  function patrullaMW(x, z, ry, p, { tipo = 'sedan', c = 0x1f3f7a, rotulo = 'POLICÍA' } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true };
    if (tipo === 'pickup') { T.carro(0, 0, 0, 0xf4f1ea, 'pickup', g); const b = grupo(0, 0, -1.2, 0, g); [-1, 1].forEach((s) => { caja(.08, 1, .08, 0x2b2b2e, s * .8, 1.1, 0, b, LS); caja(.03, .4, 1.6, c, s * .92, .5, 0, b, V); }); caja(1.7, .08, .08, 0x2b2b2e, 0, 2.1, 0, b, LS); torreta(0, 2.15, 0, b); caja(1.2, .05, .9, 0x3a3c42, 0, 1.1, -.3, b, LS); for (let i = 0; i < 2; i++) personaMW({ x: (i - .5) * .9, z: -.7, ry: i ? -Math.PI / 2 : Math.PI / 2, i: 4 + i, atuendo: 9, pose: 'sentado', gorra: true, p: b }).position.y = .7; }
    else { T.carro(0, 0, 0, 0xf4f1ea, 'sedan', g); torreta(0, 1.64, -.15, g); }
    [-1, 1].forEach((s) => { caja(.02, .45, 2.8, c, s * .91, .45, 0, g, V); T.letrero(rotulo, 1.4, .3, s * .93, .68, .2, s * Math.PI / 2, g, { fondo: null, color: '#ffffff' }); });
    caja(1.82, .28, .35, 0x2b2b2e, 0, .3, 2.05, g, LS); caja(.25, .25, .02, 0xf2c23a, 0, .95, 1.6, g, V); T.letrero('1287', .6, .22, 0, 1.55, -.7, 0, g, { fondo: null, color: '#1a1a1c' }).rotation.x = -Math.PI / 2;
    return g;
  }
  function atencionEmergencia({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(30, .04, 22, 0xb9b4aa, 0, 0, 0, g, LS); caja(30, .05, 10, ASF, 0, 0, 0, g, LS); for (let a = -14; a < 15; a += 4) caja(2, .02, .15, 0xf4f1ea, a, .06, 0, g, { liso: true, crudo: true });
    // choque leve: dos coches, ambulancia abierta con camilla y paramédicos, patrullas acordonando con conos
    T.carro(-2, -2.3, Math.PI / 2 + .4, 0x2f6db0, 'sedan', g); T.carro(1.5, -1.4, -.2, 0xe3a13a, 'sedan', g); for (let i = 0; i < 6; i++) T.esf(.06, 0xcfe3ea, -.3 + i * .25, .04, -1.8 + (i % 2) * .2, g);
    ambulanciaMW(8, -2.5, -Math.PI / 2, g, { abierta: true }); patrullaMW(-9, -2.5, Math.PI / 2 + .15, g, { tipo: 'pickup' }); patrullaMW(-4, 2.4, -Math.PI / 2, g);
    for (let i = 0; i < 6; i++) cono(-7 + i * 2.6, -5.4 + (i % 2) * .3, g);
    [[12.6, -2.8, -1.6, 'caja'], [12.8, -1.6, -1.6, 'caja'], [-5.5, -4.4, .6, 'senala'], [-6.5, -1.2, 1.2, 'telefono'], [3.5, -4.2, -.8, 'parado'], [-1, -5, 0, 'telefono'], [10, 6, 3.1, 'camina']].forEach(([xx, zz, r0, pose], i) => personaMW({ x: xx, z: zz, ry: r0, i: i + 1, atuendo: i < 2 ? 0 : i < 4 ? 9 : (i * 3) % 10, pose, gorra: i >= 2 && i < 4, p: g }));
    return g;
  }
  // ── Vehículos chicos de reparto: moto, bicicleta y motocarro (sin marcas reales) ──────────────────────────────
  // tubo entre dos puntos del plano yz (para cuadros de bici y horquillas)
  function tubo(y1, z1, y2, z2, r, c, p, x = 0) { return T.malla(E.cil(r, r, Math.hypot(y2 - y1, z2 - z1)), c, x, (y1 + y2) / 2, (z1 + z2) / 2, p, { rx: Math.atan2(z2 - z1, y2 - y1) }); }
  function ruedaDelgada(z, r, p, { tb = .05, rayos = true, x = 0 } = {}) {
    const q = grupo(x, r, z, 0, p); T.malla(new THREE.TorusGeometry(r - tb, tb, 6, 20), 0x232326, 0, 0, 0, q, { ry: Math.PI / 2 }); T.malla(E.cil(r * .18, r * .18, .1), 0x9aa0a6, 0, 0, 0, q, { rz: Math.PI / 2 });
    if (rayos) { caja(.015, (r - tb) * 2, .015, 0xc9ced2, 0, -(r - tb), 0, q, LS); caja(.015, .015, (r - tb) * 2, 0xc9ced2, 0, -.008, 0, q, LS); } else T.malla(E.cil(r * .55, r * .55, .08), 0x5a5d63, 0, 0, 0, q, { rz: Math.PI / 2 });
    return q;
  }
  // conductor sentado (pose 'sentado' con la cadera a la altura del asiento), con casco opcional
  function conductor(y, z, p, { i = 0, atuendo, casco, pose = 'sentado' } = {}) {
    const q = personaMW({ x: 0, z, ry: 0, i, atuendo, pose, p }); q.position.y = y - .47;
    if (casco !== undefined) { const h = esf(.175, casco, 0, 1.2, -.01, q); h.scale.set(1, .9, 1.05); caja(.26, .1, .03, 0x2b2b2e, 0, 1.12, .155, q, { liso: true, crudo: true }); }
    return q;
  }
  function bicicleta(x, z, ry, p, { c = 0x2f6db0, ciclista = true, canasta = false, i = 0 } = {}) {
    const g = grupo(x, 0, z, ry, p), R = .34;
    ruedaDelgada(.55, R, g); ruedaDelgada(-.55, R, g);
    tubo(.3, 0, .85, -.15, .03, c, g); tubo(.3, 0, .7, .44, .035, c, g); tubo(.82, -.14, .84, .4, .03, c, g); tubo(.85, -.15, R, -.55, .02, c, g); tubo(.3, 0, R, -.55, .02, c, g); tubo(.9, .41, R, .55, .025, 0x9aa0a6, g);
    caja(.12, .05, .26, 0x1a1a1c, 0, .87, -.18, g, LS); tubo(.88, .41, 1, .38, .02, 0x9aa0a6, g); caja(.55, .03, .03, 0x2b2b2e, 0, .99, .36, g, LS); [-1, 1].forEach((s) => caja(.05, .04, .1, 0x1a1a1c, s * .25, .98, .36, g, LS));
    T.malla(E.cil(.09, .09, .03), 0x5a5d63, .05, .3, 0, g, { rz: Math.PI / 2 }); [-1, 1].forEach((s) => caja(.1, .02, .05, 0x1a1a1c, s * .12, .3 + s * .12, 0, g, LS));
    if (canasta) { caja(.38, .26, .32, 0xc49a64, 0, .82, .66, g, LS); for (let k = 0; k < 4; k++) { const b = esf(.08, 0xd49a4a, -.1 + (k % 2) * .2, 1.1, .58 + (k >> 1) * .15, g); b.scale.set(1.3, .7, 1); } caja(.3, .02, .25, 0xf4f1ea, 0, 1.07, .66, g, LS); }
    if (ciclista) conductor(.9, -.25, g, { i, atuendo: (i * 3 + 2) % 10 });
    else g.rotation.z = .1;
    return g;
  }
  function motoMW(x, z, ry, p, { c = 0xd8432c, reparto = false, piloto = true, cajaC = 0xe8702a, i = 0 } = {}) {
    const g = grupo(x, 0, z, ry, p), R = .32;
    ruedaDelgada(.7, R, g, { tb: .1, rayos: false }); ruedaDelgada(-.68, R, g, { tb: .1, rayos: false });
    caja(.34, .32, .55, 0x3a3c42, 0, .25, 0, g, LS); caja(.3, .22, .48, c, 0, .62, .2, g, LS); caja(.3, .09, .62, 0x1a1a1c, 0, .72, -.28, g, LS); caja(.24, .14, .5, c, 0, .6, -.62, g, LS);
    [-1, 1].forEach((s) => tubo(.98, .48, R, .7, .03, 0x9aa0a6, g, s * .1)); caja(.36, .05, .28, c, 0, .7, .72, g, LS);
    caja(.3, .28, .18, c, 0, .82, .5, g, LS); esf(.09, 0xfff0b8, 0, .95, .6, g, { crudo: true }); caja(.7, .04, .04, 0x2b2b2e, 0, 1.08, .42, g, LS); [-1, 1].forEach((s) => { caja(.03, .18, .03, 0x2b2b2e, s * .26, 1.1, .4, g, LS); caja(.1, .06, .02, 0x34495e, s * .26, 1.27, .4, g, LS); });
    tubo(.3, .15, .42, -.75, .05, 0x9aa0a6, g, .2); caja(.1, .06, .04, 0xd8432c, 0, .75, -.88, g, { liso: true, crudo: true });
    if (reparto) { caja(.08, .08, .5, 0x2b2b2e, 0, .72, -.72, g, LS); caja(.5, .45, .45, cajaC, 0, .8, -.72, g, LS); caja(.52, .04, .47, 0xf4f1ea, 0, 1.25, -.72, g, LS); [-1, 1].forEach((s) => T.letrero('A DOMICILIO', .42, .12, s * .26, 1.05, -.72, s * Math.PI / 2, g, { fondo: null, color: '#ffffff' })); }
    if (piloto) conductor(.8, -.22, g, { i, atuendo: (i + 6) % 10, casco: reparto ? cajaC : 0x2b2b2e });
    else { g.rotation.z = .1; caja(.03, .3, .03, 0x5a5d63, -.18, 0, .05, g, LS); }
    return g;
  }
  function motocarro(x, z, ry, p, { c = 0x3f8a33, carga = 'garrafones', piloto = true, toldo = true, i = 0 } = {}) {
    const g = grupo(x, 0, z, ry, p), R = .3;
    // frente de moto: rueda, horquilla, carenado con faro, manubrio, asiento y motor
    ruedaDelgada(1.25, R, g, { tb: .09, rayos: false }); tubo(.9, 1.05, R, 1.25, .03, 0x9aa0a6, g, -.08); tubo(.9, 1.05, R, 1.25, .03, 0x9aa0a6, g, .08);
    caja(.5, .62, .2, c, 0, .38, 1.02, g, LS); esf(.08, 0xfff0b8, 0, .8, 1.14, g, { crudo: true }); caja(.7, .04, .04, 0x2b2b2e, 0, 1.05, .9, g, LS);
    caja(.42, .36, .55, 0x3a3c42, 0, .28, .4, g, LS); caja(.38, .1, .55, 0x1a1a1c, 0, .68, .42, g, LS); caja(.2, .1, 1.3, 0x2b2b2e, 0, .3, -.15, g, LS);
    // caja de carga atrás con redilas bajas y dos ruedas
    const zc = -.9; caja(1.4, .08, 1.5, c, 0, .62, zc, g, LS); [-1, 1].forEach((s) => { caja(.04, .38, 1.5, c, s * .68, .7, zc, g, LS); ruedaDelgada(zc, R, g, { tb: .09, rayos: false, x: s * .6 }); }); caja(1.4, .38, .04, c, 0, .7, zc + .73, g, LS); caja(1.4, .38, .04, c, 0, .7, zc - .73, g, LS);
    caja(.2, .06, .04, 0xd8432c, -.5, .78, zc - .76, g, { liso: true, crudo: true }); caja(.2, .06, .04, 0xd8432c, .5, .78, zc - .76, g, { liso: true, crudo: true });
    if (carga === 'garrafones') { for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { cil(.15, .15, .42, 0x8fc8e8, -.42 + a * .42, .7, zc - .3 + b * .6, g, { liso: true }); cil(.05, .05, .08, 0x2f6db0, -.42 + a * .42, 1.12, zc - .3 + b * .6, g); } T.letrero('AGUA PURIFICADA', 1.2, .2, 0, .88, zc - .76, Math.PI, g, { fondo: null, color: '#ffffff' }); }
    else if (carga === 'gas') { [[-.35, -.35], [.35, -.35], [-.35, .3], [.35, .3]].forEach(([a, b], k) => { cil(.2, .2, .85, k % 2 ? 0xdcd8cf : 0x9aa0a6, a, .7, zc + b, g); cil(.06, .06, .08, 0x5a5d63, a, 1.55, zc + b, g); }); T.letrero('GAS', .6, .22, 0, .88, zc - .76, Math.PI, g, { fondo: null, color: '#ffffff' }); }
    else { for (let k = 0; k < 6; k++) cajaCarton(-.35 + (k % 2) * .7, .7 + (k > 3 ? .4 : 0), zc - .4 + ((k >> 1) % 2) * .7, .45, g); }
    if (toldo) { [-1, 1].forEach((s) => [zc + .7, zc - .7].forEach((a) => caja(.04, 1.1, .04, 0x9aa0a6, s * .66, .7, a, g, LS))); caja(1.5, .05, 1.6, 0xf4f1ea, 0, 1.8, zc, g, LS); caja(1.52, .18, 1.62, c, 0, 1.65, zc, g, LS); }
    if (piloto) conductor(.78, .4, g, { i, atuendo: (i * 7 + 1) % 10, gorra: true });
    return g;
  }
  function repartoColonia({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(26, .04, 18, 0xb9b4aa, 0, 0, 0, g, LS); caja(26, .05, 7, ASF, 0, 0, 0, g, LS); for (let a = -12; a < 13; a += 4) caja(2, .02, .12, 0xf4f1ea, a, .06, 0, g, { liso: true, crudo: true });
    casaAzotea({ x: -8, z: -8.5, w: 7, d: 7, pisos: 2, muro: 0xf0c9a8, r: semilla(11), p: g }); casaAzotea({ x: -1, z: -8.5, w: 6, d: 7, pisos: 1, muro: 0xd3e2c6, r: semilla(12), p: g }); casaTeja({ x: 7, z: -8.5, w: 8, d: 7, pisos: 2, muro: 0xeccf8a, barda: false, p: g });
    // repartidor en moto entregando en la puerta; otra moto pasa por la calle
    motoMW(-3, -4.3, Math.PI / 2, g, { reparto: true, piloto: false }); personaMW({ x: -1.8, z: -5.2, ry: Math.PI, i: 3, atuendo: 6, pose: 'caja', gorra: true, p: g }); personaMW({ x: -1.8, z: -6.2, ry: 0, i: 5, atuendo: 2, pose: 'parado', p: g });
    motoMW(4, 1.8, -Math.PI / 2, g, { reparto: true, cajaC: 0x3f8a33, i: 2 }); motoMW(-6, 1.6, -Math.PI / 2, g, { c: 0x2b2b2e, i: 7 });
    // motocarros: garrafones con el repartidor cargando uno al hombro, y gas
    motocarro(7, -3.6, Math.PI / 2, g, { carga: 'garrafones', piloto: false }); const rp = personaMW({ x: 9.3, z: -5, ry: Math.PI, i: 4, atuendo: 9, pose: 'caja', p: g }); cil(.15, .15, .42, 0x8fc8e8, 0, 1.25, .3, rp, { liso: true });
    motocarro(-9, -1.8, Math.PI / 2, g, { carga: 'gas', i: 1 });
    // bicis: panadero con canasta, ciclista y una recargada en la barda
    bicicleta(1, -1.6, Math.PI / 2, g, { canasta: true, c: 0x7a2f2f, i: 6 }); bicicleta(-1, 2.2, -Math.PI / 2, g, { c: 0x3f8a33, i: 8 }); bicicleta(3.5, -5.4, 0, g, { ciclista: false, c: 0xe3a13a });
    for (let k = 0; k < 4; k++) personaMW({ x: -10 + k * 6.5, z: 5 + (k % 2), ry: k * 1.3, i: k + 9, atuendo: (k * 4 + 1) % 10, pose: k % 2 ? 'camina' : 'telefono', p: g });
    return g;
  }
  // ── Maquinaria de obra: grúa torre, retroexcavadora y la escena de una obra en marcha ─────────────────────────
  const AMAR = 0xf2b52a;
  function gruaTorre(x, z, ry, p, { h = 24, pluma = 18, c = AMAR, carga = true } = {}) {
    const g = grupo(x, 0, z, ry, p), s = 1.6, seg = 2.4, dg = Math.hypot(s, seg);
    caja(3.2, .5, 3.2, 0xb9b4aa, 0, 0, 0, g, LS);
    for (let y = .5; y < h; y += seg) { [-1, 1].forEach((a) => [-1, 1].forEach((b) => caja(.14, seg, .14, c, a * s / 2, y, b * s / 2, g, LS))); [-1, 1].forEach((a) => { caja(s, .08, .08, c, 0, y, a * s / 2, g, LS); caja(.08, .08, s, c, a * s / 2, y, 0, g, LS);
      const d1 = caja(.06, dg, .06, c, 0, y + seg / 2 - dg / 2, a * s / 2, g, LS); d1.rotation.z = a * Math.atan(s / seg); const d2 = caja(.06, dg, .06, c, a * s / 2, y + seg / 2 - dg / 2, 0, g, LS); d2.rotation.x = a * Math.atan(s / seg); }); }
    // corona giratoria, cabina del operador y punta
    caja(2.2, .6, 2.2, 0x3a3c42, 0, h, 0, g, LS); caja(1.2, 1.3, 1.4, c, 1.3, h - .2, .9, g, LS); caja(1.22, .6, .05, 0x34495e, 1.3, h + .5, 1.61, g, { liso: true, crudo: true }); caja(.05, .6, 1.2, 0x34495e, 1.92, h + .5, .9, g, { liso: true, crudo: true });
    const hp = h + .6, ap = hp + 5.5; [-1, 1].forEach((a) => tubo(hp, a * .7, ap, 0, .08, c, g)); tubo(hp, 0, ap, 0, .1, c, g);
    // pluma en celosía hacia +z y contrapluma con contrapesos de concreto
    [-1, 1].forEach((a) => caja(.1, .1, pluma, c, a * .5, hp, pluma / 2 + .5, g, LS)); caja(.1, .1, pluma - 1, c, 0, hp + 1.2, pluma / 2, g, LS);
    for (let k = 0; k < pluma / 1.5 - 1; k++) { const z0 = 1 + k * 1.5; [-.25, .25].forEach((xx) => tubo(hp + .05, z0, hp + 1.25, z0 + .75, .035, c, g, xx)); [-.25, .25].forEach((xx) => tubo(hp + 1.25, z0 + .75, hp + .05, z0 + 1.5, .035, c, g, xx)); }
    caja(1.4, .15, 7, c, 0, hp, -3.6, g, LS); [-1, 1].forEach((a) => caja(.06, .6, 7, c, a * .7, hp + .15, -3.6, g, LS)); for (let k = 0; k < 3; k++) caja(1.4, 1.1, .55, 0xb9b4aa, 0, hp - 1.1, -5.2 - k * .6, g, LS);
    tubo(ap, 0, hp + 1.25, pluma * .65, .03, 0x3a3c42, g); tubo(ap, 0, hp + .6, -6.8, .03, 0x3a3c42, g); caja(.4, .5, .4, 0x5a5d63, 0, ap - .5, 0, g, LS);
    // carro, cable y gancho con la carga
    const zc = pluma * .55, yg = carga ? 8 : hp - 6; caja(1.1, .3, .9, 0x3a3c42, 0, hp - .3, zc, g, LS); caja(.03, hp - .3 - yg, .03, 0x2b2b2e, -.15, yg, zc, g, LS); caja(.03, hp - .3 - yg, .03, 0x2b2b2e, .15, yg, zc, g, LS); caja(.5, .6, .35, c, 0, yg - .6, zc, g, LS);
    if (carga) { cil(.04, .04, .1, 0x2b2b2e, 0, yg - .75, zc, g); [-1, 1].forEach((a) => tubo(yg - .7, zc, yg - 2, zc + a * .5, .02, 0x2b2b2e, g)); cil(.6, .25, 1.1, 0x9aa0a6, 0, yg - 3.1, zc, g); cil(.62, .62, .08, 0x5a5d63, 0, yg - 2.05, zc, g); }
    return g;
  }
  function retroexcavadora(x, z, ry, p, { c = AMAR, cavando = true } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true };
    const rueda = (xx, zz, r, w) => { T.malla(E.cil(r, r, w), 0x232326, xx, r, zz, g, { rz: Math.PI / 2 }); T.malla(E.cil(r * .5, r * .5, w + .02), c, xx, r, zz, g, { rz: Math.PI / 2 }); };
    [-1, 1].forEach((s) => { rueda(s * 1.05, -.8, .78, .55); rueda(s * .95, 1.5, .5, .4); });
    caja(1.5, .5, 3.6, 0x3a3c42, 0, .5, .35, g, LS); caja(1.3, .85, 1.7, c, 0, .9, 1.35, g, LS); caja(1.1, .5, .05, 0x2b2b2e, 0, 1.1, 2.21, g, V); cil(.07, .07, .9, 0x2b2b2e, .4, 1.75, 1.6, g);
    [-1, 1].forEach((s) => caja(.45, .1, 1.1, c, s * 1.05, 1.55, -.8, g, LS));
    // cabina con cuatro postes, techo y vidrios; operador sentado
    caja(1.7, .6, 1.6, c, 0, .9, -.7, g, LS); [-1, 1].forEach((a) => [-1, 1].forEach((b) => caja(.08, 1.5, .08, 0x2b2b2e, a * .8, 1.5, -.7 + b * .75, g, LS))); caja(1.9, .14, 1.9, c, 0, 3, -.7, g, LS);
    caja(1.5, 1.1, .03, 0x8fb4c8, 0, 1.7, .06, g, V); [-1, 1].forEach((s) => caja(.03, .9, 1.3, 0x8fb4c8, s * .81, 1.8, -.7, g, V)); conductor(1.55, -.75, g, { i: 3, atuendo: 9 });
    // cargador frontal
    [-1, 1].forEach((s) => tubo(1.5, .1, .55, 2.6, .1, c, g, s * .85)); const cu = grupo(0, .15, 2.75, 0, g); caja(2.3, .7, .12, c, 0, 0, .25, cu, LS); caja(2.3, .1, .6, c, 0, 0, 0, cu, LS); [-1, 1].forEach((s) => caja(.08, .7, .6, c, s * 1.12, 0, 0, cu, LS));
    // brazo trasero: pluma, balancín, cucharón, pistones y estabilizadores
    caja(.8, .6, .4, 0x3a3c42, 0, .7, -2.25, g, LS); [-1, 1].forEach((s) => { tubo(1, -2.3, .05, -2.6, .1, c, g, s * 1.1); caja(.5, .08, .4, 0x3a3c42, s * 1.15, 0, -2.7, g, LS); });
    const yb = cavando ? .4 : 2.2, zb = cavando ? -5.2 : -3.6; tubo(1, -2.35, 3.6, -3.6, .16, c, g); tubo(1.4, -2.3, 3, -3.2, .06, 0xc9ced2, g, .2);
    tubo(3.6, -3.6, yb, zb, .13, c, g); tubo(3.5, -3.4, yb + 1.2, zb + .4, .05, 0xc9ced2, g, -.2);
    const bq = grupo(0, yb, zb, 0, g); bq.rotation.x = cavando ? -.6 : .5; caja(.75, .6, .6, c, 0, -.3, .15, bq, LS); for (let k = 0; k < 4; k++) caja(.08, .15, .08, 0x5a5d63, -.27 + k * .18, -.45, .45, bq, LS);
    return g;
  }
  function obraConstruccion({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), GR = 0xb9b4aa; caja(34, .04, 26, 0xc9a46c, 0, 0, 0, g, LS); caja(34, .05, 5, ASF, 0, 0, 11, g, LS);
    // estructura de concreto de 3 pisos: columnas, losas y varillas salidas arriba
    const bx = -4, bz = -4; for (let n = 0; n < 3; n++) { const y = .3 + n * 3.2; caja(13, .3, 9, GR, bx, y + 3, bz, g, LS); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) caja(.45, 3, .45, 0xa8a49b, bx - 6 + i * 4, y, bz - 4 + j * 4, g, LS); }
    caja(13.6, .3, 9.6, GR, bx, 0, bz, g, LS); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) caja(.03, 1.1, .03, 0x7a4a3a, bx - 6 + i * 4 + (k % 2 - .5) * .25, 9.9, bz - 4 + j * 4 + ((k >> 1) - .5) * .25, g, LS);
    for (let k = 0; k < 2; k++) caja(4, 3, .2, 0xc9845a, bx - 4 + k * 8, .6, bz + 4.3, g, LS);
    gruaTorre(6, -8, -Math.PI / 2 - .5, g, { h: 20, pluma: 16 });
    retroexcavadora(9, 3, Math.PI / 2 + .3, g); caja(3.5, .06, 2.6, 0x7a5a3a, 4.4, .01, 3.8, g, LS); T.malla(E.esfera(1.6), 0xa07a4a, 11, 0, -.6, g).scale.set(1.2, .6, 1);
    camionCarga(-12, 3.2, Math.PI / 2 + .1, g, { tipo: 'torton', caja: 'revolvedora', c: 0xd8432c, cc: 0xe8e4dc });
    // materiales: pila de arena y grava, tarimas de block y varilla
    T.malla(E.esfera(1.5), 0xe3c58a, -11, 0, -6, g).scale.set(1.3, .6, 1.1); T.malla(E.esfera(1.3), 0x9a948a, -11, 0, -10, g).scale.set(1.2, .55, 1);
    for (let k = 0; k < 3; k++) { tarima(4 + k * 1.4, 0, 6, g); caja(1.1, .8, 1.1, 0x9a948a, 4 + k * 1.4, .15, 6, g, LS); } for (let k = 0; k < 8; k++) caja(.05, .05, 6, 0x7a4a3a, 8 + k * .07, .1 + (k % 3) * .05, -10, g, LS);
    [[-7, 2.2, 'caja', 0], [-5.5, 2.5, 'senala', -.5], [-9, 6.5, 'parado', 1.6], [2, 2.5, 'camina', 1], [5, 7.5, 'caja', 3], [-2, 4, 'telefono', 2.6]].forEach(([xx, zz, pose, r0], i) => personaMW({ x: xx, z: zz, ry: r0, i: i + 2, atuendo: 9, pose, gorra: true, p: g }));
    return g;
  }
  // ── Tren de carga largo cruzando una avenida: crucero con plumas, luces y coches esperando ──────────────────────
  function plumaCruce(x, z, ry, p, { baja = true } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(.5, .3, .5, 0x9aa0a6, 0, 0, 0, g, LS); cil(.09, .09, 3.4, 0xf4f1ea, 0, .3, 0, g);
    const cx = caja(1.4, .12, .08, 0xf4f1ea, 0, 3.1, 0, g, LS); cx.rotation.z = .7; const c2 = caja(1.4, .12, .08, 0xf4f1ea, 0, 3.1, 0, g, LS); c2.rotation.z = -.7; [-1, 1].forEach((s) => { caja(.32, .32, .15, 0x2b2b2e, s * .3, 2.3, .05, g, LS); esf(.12, 0xd8432c, s * .3, 2.46, .14, g, { crudo: true }); });
    caja(.4, .6, .4, 0x5a5d63, .35, .4, 0, g, LS); const b = grupo(.35, 1, 0, 0, g); b.rotation.z = baja ? 0 : 1.4; for (let k = 0; k < 6; k++) caja(1, .12, .12, k % 2 ? 0xd8432c : 0xf4f1ea, .5 + k, -.06, 0, b, LS);
    return g;
  }
  function crucePaso({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true }; caja(40, .04, 34, 0xc9b98a, 0, 0, 0, g, LS); caja(9, .06, 34, ASF, 0, 0, 0, g, LS); for (let a = -16; a < 16; a += 3.5) caja(.15, .02, 1.8, 0xf2c23a, 0, .07, a, g, V);
    // vía en balasto a lo largo de x, con tablones en el cruce
    caja(40, .3, 5, 0x9a948a, 0, 0, 0, g, LS); for (let a = -19.6; a < 20; a += .9) caja(.28, .1, 2.6, 0x6b5a4a, a, .3, 0, g, V); [-.72, .72].forEach((u) => caja(40, .14, .09, 0xb0b4b8, 0, .4, u, g, V)); caja(9, .06, 2.8, 0x7a6a5a, 0, .32, 0, g, LS);
    [[-5, 3.4, 0], [5, -3.4, Math.PI]].forEach(([xx, zz, r0]) => plumaCruce(xx, zz, r0, g)); [-1, 1].forEach((s) => { for (let k = 0; k < 4; k++) caja(.3, .02, 3.6, 0xf4f1ea, s * (k - 1.5) * 1, .07, s * 5.6, g, V); T.letrero('ALTO', .9, .9, s * 5.2, 2.4, s * 4.8, s > 0 ? 0 : Math.PI, g, { fondo: '#d8432c', color: '#ffffff' }); });
    // locomotora al frente y vagones de doble estiba, góndola, portaautos, tolva y tanque (cada uno 15 m)
    const tr = grupo(17, .5, 0, Math.PI / 2, g); locomotora(0, 0, 0, tr);
    [['doble', 0x2f6db0], ['autos', 0x9aa0a6], ['gondola', 0x7a4a3a], ['tolva', 0xe9e2d0], ['tanque', 0x2b2b2e]].forEach(([t, c], k) => vagonCarga(t, 0, -18.6 - k * 15.6, 0, tr, c));
    // coches esperando en los dos sentidos y peatones mirando
    [[-2.2, 8], [-2.2, 13.5], [2.2, -8.5], [2.2, -14]].forEach(([xx, zz], k) => T.carro(xx, zz, zz > 0 ? Math.PI : 0, AUTOS[(k * 2 + 1) % AUTOS.length], k === 1 ? 'pickup' : 'sedan', g));
    [[-6.5, 5, 'telefono', 2.6], [-7.2, 5.6, 'parado', 3], [6.8, -5.4, 'senala', -.3]].forEach(([xx, zz, pose, r0], i) => personaMW({ x: xx, z: zz, ry: r0, i: i + 4, atuendo: (i * 3 + 1) % 10, pose, p: g }));
    return g;
  }
  // ── Puerto: contenedores marítimos, grúa pórtico de patio (RTG), straddle carrier y patio de contenedores ─────
  const CONT = [0x2f6db0, 0xd8432c, 0x3f8a33, 0x9aa0a6, 0xe3a13a, 0x7a2f2f, 0x2b5a7a, 0xf4f1ea, 0x5a3f7a];
  function contenedorMar(x, y, z, p, { c = 0x2f6db0, l = 12.2, ry = 0 } = {}) {
    const g = grupo(x, y, z, ry, p), V = { liso: true, crudo: true }; caja(2.44, 2.59, l, c, 0, 0, 0, g, LS);
    [-1, 1].forEach((s) => { caja(.03, 2.3, l - .6, osc(c, .85), s * 1.23, .15, 0, g, V); caja(2.3, 2.4, .03, osc(c, .8), 0, .1, s * (l / 2 + .01), g, V); }); [-.5, .5].forEach((a) => caja(.05, 2.3, .04, 0x5a5d63, a, .15, -l / 2 - .03, g, V));
    return g;
  }
  function tractoChasis(x, z, ry, p, { c = 0xd8432c, cont } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(1, .3, 13, 0x2b2b2e, 0, .9, -1.5, g, LS); caja(2.4, 1.4, 1.6, c, 0, .7, 6.2, g, LS); caja(2.4, 1.3, 2, c, 0, 1.5, 4.6, g, LS); caja(2.2, .7, .05, 0x34495e, 0, 2, 5.61, g, { liso: true, crudo: true });
    [5.8, 3.4, 2.3, -5.5, -6.6].forEach((a) => [-1, 1].forEach((s) => T.malla(E.cil(.5, .5, .5), 0x232326, s * 1, .5, a, g, { rz: Math.PI / 2 })));
    if (cont !== undefined) contenedorMar(0, 1.2, -1.6, g, { c: cont });
    return g;
  }
  // RTG: dos marcos de patas sobre llantas, vigas arriba, carro con cabina y spreader colgando; cruza 6 filas + carril
  function gruaRTG(x, z, ry, p, { c = 0xf2b52a, W = 23.5, H = 18, yS = 6, cont = 0xd8432c, xS = 0 } = {}) {
    const g = grupo(x, 0, z, ry, p), D = 7;
    [-1, 1].forEach((s) => { const xs = s * W / 2; caja(1.2, .8, D + 2, c, xs, 1.2, 0, g, LS); [-1, 1].forEach((b) => { for (let k = 0; k < 2; k++) T.malla(E.cil(.65, .65, .6), 0x232326, xs, .65, b * (D / 2 + .3) + (k ? -.75 : .75) * b, g, { rz: Math.PI / 2 }); caja(1, H - 2, 1, c, xs, 2, b * D / 2, g, LS); });
      const d = caja(.25, Math.hypot(H - 4, D) , .25, c, xs, 2 + (H - 2) / 2 - Math.hypot(H - 4, D) / 2, 0, g, LS); d.rotation.x = Math.atan(D / (H - 4)); caja(.8, 1.2, 1.8, 0x5a5d63, xs + s * .9, 1.4, 0, g, LS); });
    [-1, 1].forEach((b) => caja(W + 1, 1.4, 1, c, 0, H, b * D / 2, g, LS)); caja(W + 1, .3, D, c, 0, H + 1.4, 0, g, LS);
    caja(4, .8, 3.2, 0x3a3c42, xS, H + 1.7, 0, g, LS); const cb = caja(2, 2, 2, c, xS - 1, H - 1.9, -2.6, g, LS); caja(2.02, 1, .05, 0x34495e, xS - 1, H - 1.1, -1.59, g, { liso: true, crudo: true }); void cb;
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => caja(.04, H - yS - 3.1, .04, 0x2b2b2e, xS + a * .9, yS + 3.1, b * 1.2, g, LS)));
    caja(2.6, .35, 12.4, 0xf2c23a, xS, yS + 2.75, 0, g, LS); if (cont !== undefined) contenedorMar(xS, yS, 0, g, { c: cont });
    T.letrero('RTG 07', 4, 1, 0, H + .3, D / 2 + .52, 0, g, { fondo: null, color: '#2b2b2e' });
    return g;
  }
  // Straddle carrier: marco alto y angosto que se monta encima del contenedor; ruedas en línea, cabina arriba al frente
  function straddleCarrier(x, z, ry, p, { c = 0xe8e4dc, cont } = {}) {
    const g = grupo(x, 0, z, ry, p), W = 4.6, L = 9, H = 11;
    [-1, 1].forEach((s) => { caja(.8, .9, L, c, s * W / 2, .9, 0, g, LS); for (let k = 0; k < 4; k++) T.malla(E.cil(.55, .55, .5), 0x232326, s * W / 2, .55, -3.3 + k * 2.2, g, { rz: Math.PI / 2 }); [-1, 1].forEach((b) => caja(.7, H - 1.8, .7, c, s * W / 2, 1.8, b * (L / 2 - .5), g, LS)); caja(.5, .5, L, 0xd8432c, s * W / 2, H - 1.2, 0, g, LS); });
    [-1, 1].forEach((b) => caja(W + .8, .9, .8, c, 0, H - .9, b * (L / 2 - .5), g, LS)); caja(W - .4, .8, 2, 0x3a3c42, 0, H, 0, g, LS);
    caja(1.8, 1.9, 1.8, c, W / 2 - .3, H, L / 2 - .4, g, LS); caja(1.82, .9, .05, 0x34495e, W / 2 - .3, H + .8, L / 2 + .52, g, { liso: true, crudo: true }); caja(.4, .3, .4, 0xf2a23a, 0, H + .8, 0, g, LS);
    const yC = cont !== undefined ? 1.6 : 4.5; [-1, 1].forEach((a) => caja(.04, H - yC - 2.6, .04, 0x2b2b2e, a * 1, yC + 2.6, 0, g, LS)); caja(2.6, .3, 12.3, 0xf2c23a, 0, yC + 2.6, 0, g, LS);
    if (cont !== undefined) contenedorMar(0, yC, 0, g, { c: cont });
    return g;
  }
  function patioContenedores({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(307) } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true }; caja(56, .04, 40, 0x7a7a7e, 0, 0, 0, g, LS);
    // dos bloques de 6 filas × 3 bahías con estibas de 1 a 4; rayas amarillas de los carriles
    const bloque = (bx, bz) => { for (let f = 0; f < 6; f++) for (let b = 0; b < 3; b++) { const n = 1 + (r() * 4 | 0); for (let k = 0; k < n; k++) contenedorMar(bx + (f - 2.5) * 2.75, k * 2.59, bz + (b - 1) * 12.8, g, { c: elegir(r, CONT) }); } };
    bloque(-13, -6); bloque(14, -6); [-1, 1].forEach((s) => caja(56, .02, .25, 0xf2c23a, 0, .05, s * 19, g, V)); for (let a = -26; a < 27; a += 4) caja(2, .02, .2, 0xf4f1ea, a, .05, 17, g, V);
    caja(.25, .02, 40, 0xf2c23a, -13 + 9.4, .05, 0, g, V); caja(.25, .02, 40, 0xf2c23a, 14 + 9.4, .05, 0, g, V);
    // RTG sobre el bloque izquierdo cargando un tractocamión en su carril; straddle carriers moviendo contenedores
    gruaRTG(-12.2, -6, 0, g, { xS: 9.2, yS: 4.4, cont: 0x2f6db0 }); tractoChasis(-3, -4.4, 0, g, { c: 0xf4f1ea });
    straddleCarrier(1, 16, Math.PI / 2, g, { cont: 0xd8432c }); straddleCarrier(-16, 16, -Math.PI / 2, g); tractoChasis(18, 16, Math.PI / 2 + .02, g, { c: 0x2f6db0, cont: 0x3f8a33 });
    [[-6.5, 7.8, 'senala', 3], [-5.6, 8.5, 'telefono', 2.4], [6, 9, 'camina', 1.6]].forEach(([xx, zz, pose, r0], i) => personaMW({ x: xx, z: zz, ry: r0, i: i + 2, atuendo: 9, pose, gorra: true, p: g }));
    return g;
  }
  // ── Puerto: buques (portacontenedores, granelero, remolcador) ─────────────────────────────────────────────────
  // Casco extruido desde la silueta vista desde arriba: popa recta con esquinas redondas y proa en punta hacia +z.
  // Obra viva roja bajo la línea de flotación, franja blanca, costado de color y borda hueca con la cubierta adentro.
  function cascoBuque(L, B, H, p, { c = 0x2f6db0, fondo = 0xa8402e, cubierta = 0x8a8f88, franja = 0xf4f1ea, borda = .8 } = {}) {
    const P = (s, pts) => { s.moveTo(pts[0][0], -pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], -pts[i][1]); return s; };
    const sil = new THREE.Shape(), b = B / 2, pr = Math.min(B * 1.5, L * .3);
    sil.moveTo(-b * .8, L / 2); sil.lineTo(b * .8, L / 2); sil.quadraticCurveTo(b, L / 2, b, L / 2 - B * .2); sil.lineTo(b, -L / 2 + pr); sil.quadraticCurveTo(b * .95, -L / 2 + pr * .2, 0, -L / 2); sil.quadraticCurveTo(-b * .95, -L / 2 + pr * .2, -b, -L / 2 + pr); sil.lineTo(-b, L / 2 - B * .2); sil.quadraticCurveTo(-b, L / 2, -b * .8, L / 2);
    // (la silueta se dibuja con y = -z del mundo; al girar -90° en x queda la proa en +z)
    const pts = sil.getPoints(10).map((v) => [v.x, -v.y]), forma = (k) => P(new THREE.Shape(), pts.map(([u, w]) => [u * k, w * (k === 1 ? 1 : 1 - (1 - k) * .4)]));
    const ext = (s, h, y, col) => T.malla(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 }), col, 0, y, 0, p, { rx: -Math.PI / 2 });
    ext(forma(1), H * .35 + 1.5, -1.5, fondo); ext(forma(1.004), .3, H * .35, franja); ext(forma(1), H * .65 - .3, H * .35 + .3, c);
    const aro = forma(1); aro.holes.push(P(new THREE.Path(), pts.map(([u, w]) => [u * .93, w * .97]))); ext(aro, borda, H, c);
    T.malla(new THREE.ShapeGeometry(forma(.97)), cubierta, 0, H + .02, 0, p, { rx: -Math.PI / 2, liso: true });
    return H;
  }
  // Superestructura: pisos blancos con banda de ventanas, alerones del puente de mando, mástil con radar
  function castillo(w, d, pisos, x, y, z, p, { c = 0xf4f1ea, alerones = true } = {}) {
    const g = grupo(x, y, z, 0, p), V = { liso: true, crudo: true };
    for (let k = 0; k < pisos; k++) { caja(w, 2.6, d, c, 0, k * 2.6, 0, g, LS); caja(w + .06, .8, d + .06, 0x34495e, 0, k * 2.6 + 1.2, 0, g, V); caja(w + .1, .12, d + .1, osc(c, .85), 0, k * 2.6 + 2.5, 0, g, V); }
    const Y = pisos * 2.6; caja(w * .7, 2.4, d * .8, c, 0, Y, d * .1, g, LS); caja(w * .7 + .06, 1, d * .8 + .06, 0x2a3a4e, 0, Y + 1, d * .1, g, V);
    if (alerones) caja(w + 3, .3, 1.6, c, 0, Y + .9, d * .5 - .4, g, LS);
    caja(w * .74, .25, d * .84, osc(c, .8), 0, Y + 2.4, d * .1, g, LS); cil(.12, .12, 4, 0xd9d6cf, 0, Y + 2.65, d * .1, g); const rad = caja(2.2, .18, .3, 0x2b2b2e, 0, Y + 5.4, d * .1, g, LS); rad.rotation.y = .5;
    caja(.6, .3, .6, 0x2b2b2e, 0, Y + 4.2, d * .1, g, LS); [-1, 1].forEach((s) => esf(.25, 0xf4f1ea, s * w * .25, Y + 3, d * .1, g));
    return g;
  }
  function chimenea(x, y, z, p, { c = 0xd8432c, banda = 0xf4f1ea, w = 2.4, h = 4.5, d = 3.2 } = {}) {
    const g = grupo(x, y, z, 0, p); caja(w, h, d, c, 0, 0, 0, g, LS); caja(w + .05, .7, d + .05, banda, 0, h * .55, 0, g, { liso: true, crudo: true }); caja(w + .1, .5, d + .1, 0x2b2b2e, 0, h, 0, g, LS);
    [-1, 1].forEach((s) => cil(.25, .25, .7, 0x3a3c42, s * w * .2, h + .5, 0, g)); return g;
  }
  function botesSalvavidas(xs, y, z, p) { xs.forEach((x) => { const b = T.malla(E.cil(.75, .75, 4.4), 0xf28a1e, x, y, z, p, { rx: Math.PI / 2 }); b.scale.x = 1.15; caja(1.4, .2, 3.6, 0xf4f1ea, x, y + .55, z, p, LS); caja(.15, 1.6, .15, 0xc9c6bf, x + Math.sign(x) * -.9, y - .6, z - 1.6, p, LS); caja(.15, 1.6, .15, 0xc9c6bf, x + Math.sign(x) * -.9, y - .6, z + 1.6, p, LS); }); }
  function anclas(L, B, H, p) { [-1, 1].forEach((s) => { const a = grupo(s * (B / 2 - .25), H - 2.4, L / 2 - B * .95, 0, p); caja(.25, 1.4, .25, 0x2b2b2e, 0, 0, 0, a, LS); caja(.3, .3, 1.2, 0x2b2b2e, 0, 0, 0, a, LS); }); }
  // Portacontenedores: bahías de contenedores de 40 pies en estibas de colores, puente de mando a popa, nombre genérico
  function portacontenedores({ x = 0, z = 0, ry = 0, p = raiz, L = 86, B = 13, H = 7, c = 0x2b5a7a, nombre = 'PACÍFICO EXPRESS', r = semilla(311) } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true }; cascoBuque(L, B, H, g, { c });
    const zP = -L / 2 + 9; castillo(B - 1.5, 7, 5, 0, H, zP, g); chimenea(0, H, zP - 6, g, { c: 0xf4f1ea, banda: c }); botesSalvavidas([-(B / 2 - 1.3), B / 2 - 1.3], H + 5.6, zP, g);
    caja(B * .5, 2.2, 6, osc(c, 1.15), 0, H, L / 2 - 7, g, LS); cil(.18, .18, 8, 0xf4f1ea, 0, H + 2.2, L / 2 - 6, g); anclas(L, B, H, g);
    // bahías: filas a lo ancho y bahías a lo largo, estibas de 2 a 6; tapas de escotilla y puentes de trinca entre bahías
    const filas = Math.floor((B - 1.2) / 2.5), z0 = zP + 5, z1 = L / 2 - B * 1.2, nb = Math.floor((z1 - z0) / 12.9);
    for (let b = 0; b < nb; b++) {
      const zb = z0 + 6.4 + b * 12.9, alto = b === 0 || b === nb - 1 ? 3 : 6; caja(B - 1.6, .5, 12.4, 0x7a7d80, 0, H, zb, g, LS);
      caja(B - 1.2, alto * 1.6, .25, 0x9aa0a6, 0, H, zb - 6.5, g, LS);
      for (let f = 0; f < filas; f++) { const n = Math.max(2, alto - (r() * 3 | 0) + (f === 0 || f === filas - 1 ? -1 : 0)), xs = (f - (filas - 1) / 2) * 2.5, col = elegir(r, CONT), y0 = H + .5;
        caja(2.44, n * 2.59, 12.2, col, xs, y0, zb, g, LS); for (let k = 1; k <= n; k++) caja(2.47, .1, 12.23, osc(col, .7), xs, y0 + k * 2.59 - .1, zb, g, V);
        [-1, 1].forEach((s) => caja(2.46, n * 2.59 - .2, .05, osc(col, .78), xs, y0 + .1, zb + s * 6.1, g, V)); }
    }
    [-1, 1].forEach((s) => T.letrero(nombre, 14, 1.6, s * (B / 2 + .04), H * .72, L / 2 - B * 2.2, s * Math.PI / 2, g, { fondo: null, color: '#f4f1ea' }));
    T.letrero('MANZANILLO', 7, 1.1, 0, H * .7, -L / 2 - .04, Math.PI, g, { fondo: null, color: '#f4f1ea' });
    return g;
  }
  // Granelero: escotillas grandes con tapas en lomo (una abierta con grano), cuatro grúas de cubierta y castillo a popa
  function granelero({ x = 0, z = 0, ry = 0, p = raiz, L = 72, B = 12.5, H = 6, c = 0x2b3a4a, carga = 0xe3b85a, r = semilla(313) } = {}) {
    const g = grupo(x, 0, z, ry, p); cascoBuque(L, B, H, g, { c, cubierta: 0x9a7a5a });
    const zP = -L / 2 + 7; castillo(B - 1.5, 6.5, 4, 0, H, zP, g); chimenea(0, H, zP - 5.5, g, { c: 0x2b2b2e, banda: 0xe3a13a }); botesSalvavidas([-(B / 2 - 1.2), B / 2 - 1.2], H + 4.2, zP, g);
    caja(B * .45, 2, 5, c, 0, H, L / 2 - 6, g, LS); anclas(L, B, H, g);
    const n = 5, z0 = zP + 6, paso = (L / 2 - B * 1.2 - z0) / n;
    for (let i = 0; i < n; i++) {
      const zc = z0 + paso * (i + .5), wE = B - 4, dE = paso - 3.2; caja(wE + 1, 1.2, dE + 1, 0x8a8f88, 0, H, zc, g, LS);
      if (i === 2) { caja(wE, .05, dE, 0x2b2622, 0, H + 1.2, zc, g, LS); const mo = esf(wE * .42, carga, 0, H + .4, zc, g); mo.scale.set(1, .35, dE / wE); [-1, 1].forEach((s) => caja(wE * .48, .25, dE + 1, 0xa8402e, s * (wE / 2 + 1.2), H + 2.2, zc, g, LS)); }
      else { caja(wE, .8, dE, 0xa8402e, 0, H + 1.2, zc, g, LS); caja(wE * .55, .45, dE, 0xb8503a, 0, H + 2, zc, g, LS); caja(.12, .9, dE + .1, 0x7a2f2f, 0, H + 1.2, zc, g, { liso: true }); }
      if (i < n - 1) { // grúa de cubierta entre escotillas: pedestal, cabina, pluma inclinada y gancho
        const zg = zc + paso / 2, cr = grupo(i % 2 ? 1.2 : -1.2, H, zg, (r() - .5) * 1.6 + (i % 2 ? .4 : -.4), g); cil(.8, .95, 4, 0xf2c23a, 0, 0, 0, cr); caja(2, 2, 2.4, 0xf2c23a, 0, 4, -.4, cr, LS); caja(2.02, .7, .05, 0x34495e, 0, 5, .81, cr, { liso: true, crudo: true });
        const bo = grupo(0, 4.6, .6, 0, cr); bo.rotation.x = -.5; caja(.7, .7, 15, 0xf2c23a, 0, -.35, 7.5, bo, LS); const tz = 15 * Math.cos(.5) + .6, ty = 4.6 + 15 * Math.sin(.5);
        caja(.05, ty - 3.2, .05, 0x2b2b2e, 0, 3.2, tz, cr, LS); caja(.5, .5, .5, 0xd8432c, 0, 2.8, tz, cr, LS);
      }
    }
    T.letrero('MAR DE CORTÉS', 11, 1.4, B / 2 + .04, H * .72, L / 2 - B * 2.1, Math.PI / 2, g, { fondo: null, color: '#f4f1ea' });
    return g;
  }
  // Remolcador: casco corto y ancho con defensas de llanta, defensa grande en la proa, caseta alta con ventanas
  // alrededor, mástil, dos chimeneas y malacate de remolque a popa; `linea` = largo del cabo hacia atrás (0 = sin cabo)
  function remolcador({ x = 0, z = 0, ry = 0, p = raiz, c = 0x2b3a4a, franja = 0xe3a13a, linea = 0, alto = 7 } = {}) {
    const g = grupo(x, 0, z, ry, p), L = 15, B = 6.4, H = 2.4, V = { liso: true, crudo: true }; cascoBuque(L, B, H, g, { c, fondo: 0xa8402e, franja, cubierta: 0x7a7d80, borda: .6 });
    T.malla(E.cil(.55, .55, B * .55), 0x232326, 0, H - .2, L / 2 - .2, g, { rz: Math.PI / 2 }); caja(B + .5, .55, .5, 0x232326, 0, H - .5, -L / 2 + .1, g, LS);
    [-1, 1].forEach((s) => { for (let k = 0; k < 4; k++) { const ll = llanta(s * (B / 2 + .12), H - 1.3, -4 + k * 2.4, g, { acostada: false, r2: .38 }); ll.rotation.y = Math.PI / 2; } });
    caja(B - 2, 2.2, 6.2, 0xf4f1ea, 0, H, .8, g, LS); caja(B - 1.94, .7, 6.26, 0x34495e, 0, H + 1, .8, g, V);
    caja(B - 2.6, 2, 3.2, 0xf4f1ea, 0, H + 2.2, 1.8, g, LS); caja(B - 2.54, 1, 3.26, 0x2a3a4e, 0, H + 3, 1.8, g, V); caja(B - 2.2, .25, 3.6, franja, 0, H + 4.2, 1.8, g, LS);
    cil(.1, .1, alto - 4.4, 0xf4f1ea, 0, H + 4.45, 1.4, g); caja(1.4, .12, .12, 0xf4f1ea, 0, H + alto - 1, 1.4, g, LS); [0xd8432c, 0x3f8a33, 0xf4f1ea].forEach((cl, i) => esf(.14, cl, (i - 1) * .55, H + alto - .75, 1.4, g));
    [-1, 1].forEach((s) => { caja(.7, 2.6, .9, c, s * 1.2, H + 2.2, -1.2, g, LS); caja(.75, .3, .95, franja, s * 1.2, H + 4.2, -1.2, g, V); });
    cil(.7, .7, 1.4, 0x5a5d63, 0, H + .4, -4.6, g); caja(.3, 1.2, .3, 0xd8432c, -1.1, H, -4.6, g, LS); caja(.3, 1.2, .3, 0xd8432c, 1.1, H, -4.6, g, LS); caja(B - 1.5, .3, .3, 0xd8432c, 0, H + 1.6, -5.8, g, LS);
    if (linea > 0) { const cb = caja(.09, .09, linea, 0xe9e4d6, 0, H + 1.2, -L / 2 - linea / 2 + .5, g, V); cb.rotation.x = .12; }
    return g;
  }
  function espuma(x, z, w, d, p, ry = 0) { const g = grupo(x, 0, z, ry, p); for (let k = 0; k < 5; k++) { const e = esf(.5, 0xf4f8f8, (k % 2 ? 1 : -1) * w * (.15 + k * .08), .02, -k * d / 5, g); e.scale.set(w * .5 * (1 - k * .12), .08, d / 6); } return g; }
  // Escena: canal de acceso del puerto con el portacontenedores entrando asistido por dos remolcadores
  // (uno empuja el costado y otro jala de la proa), el granelero fondeado y un tercer remolcador regresando
  function buquesPuerto({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(130, .04, 90, 0x3f7f8a, 0, 0, 0, g, LS);
    caja(130, 2.2, 10, 0xc9c6bf, 0, -.2, 40, g, LS); caja(130, .2, 10.4, 0xd8d3c8, 0, 2, 40, g, LS); for (let a = -60; a <= 60; a += 12) cil(.35, .45, .7, 0x2b2b2e, a, 2.2, 35.6, g);
    portacontenedores({ x: -8, z: 18, ry: Math.PI / 2, p: g }); espuma(-8 + 43, 18, 6, 3, g, Math.PI / 2);
    remolcador({ x: -14, z: 18 - 6.5 - 7.6 - .3, ry: 0, p: g, alto: 7 }); espuma(-14, 18 - 22, 4, 5, g);
    remolcador({ x: -8 + 43 + 26, z: 18, ry: Math.PI / 2, p: g, linea: 18, c: 0xd8432c, franja: 0xf4f1ea }); espuma(-8 + 43 + 26 - 9, 18, 4, 6, g, Math.PI / 2);
    granelero({ x: 10, z: -24, ry: -Math.PI / 2 + .15, p: g }); const ca = caja(.08, .08, 9, 0x2b2b2e, -29, .8, -18.3, g, LS); ca.rotation.y = Math.PI / 2 + .15; ca.rotation.x = .5;
    remolcador({ x: -45, z: -14, ry: -2.3, p: g, c: 0x2f6db0 }); espuma(-45 + 5.6, -14 + 5, 3.5, 7, g, -2.3);
    return g;
  }
  // ── Puerto: muelle con defensas, bitas y vías de grúa ─────────────────────────────────────────────────────────
  // Bita de amarre: base, cuello y cabeza de hongo; pintada de amarillo o gris
  function bita(x, y, z, p, c = 0x3a3c42) { const g = grupo(x, y, z, 0, p); cil(.55, .6, .2, osc(c, .8), 0, 0, 0, g); cil(.32, .36, .6, c, 0, .2, 0, g); cil(.5, .42, .22, c, 0, .78, 0, g); caja(.9, .08, .12, 0xf2c23a, 0, .6, 0, g, { liso: true }); return g; }
  // Defensa de hule tipo cono con panel de acero al frente, colgada de la cara del muelle (la cara mira a -z)
  function defensaMuelle(x, y, z, p) { const g = grupo(x, y, z, 0, p); caja(2, .6, .3, 0x5a5d63, 0, -1.6, .15, g, LS); T.malla(E.cil(.9, .6, 1.1), 0x232326, 0, -1.3, -.55, g, { rx: Math.PI / 2 }); caja(2.8, 2.2, .3, 0x2b2b2e, 0, -2.4, -1.25, g, LS); caja(2.9, .25, .32, 0xf2c23a, 0, -.55, -1.25, g, { liso: true }); [-1, 1].forEach((s) => { const c = caja(.06, .06, 1.4, 0x77797f, s * 1.2, -.6, -.6, g, { liso: true }); c.rotation.x = .6; }); return g; }
  // Cabo de amarre recto entre dos puntos (en coordenadas del grupo p)
  function cabo([ax, ay, az], [bx, by, bz], p, c = 0xe9e4d6, r0 = .07) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz), m = T.malla(E.caja(r0, r0, l), c, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, p, { liso: true }); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(dx, dz); m.rotation.x = -Math.asin(dy / l); return m; }
  function escalerilla(x, y, z, alto, p) { const g = grupo(x, y, z, 0, p); [-1, 1].forEach((s) => caja(.08, alto, .08, 0xf2c23a, s * .25, -alto, -.1, g, { liso: true })); for (let k = .3; k < alto; k += .35) caja(.5, .05, .05, 0xf2c23a, 0, -k, -.1, g, { liso: true }); return g; }
  // Muelle de concreto: la cara de atraque está en z = 0 mirando al agua (-z); cordón rayado, defensas y bitas cada
  // `paso` m, dos vías de grúa (riel sobre trabe) a lo largo, juntas de losa, registros, rayas y torres de luz atrás
  function muelle({ x = 0, z = 0, ry = 0, p = raiz, L = 90, D = 30, alto = 2.4, paso = 12, vias = [3, 3 + 22], r = semilla(317) } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true };
    caja(L, alto + 3, D, 0xb9b4aa, 0, -3, D / 2, g, LS); caja(L, .05, D, 0xc9c6bf, 0, alto, D / 2, g, LS); caja(L, 3, .2, 0x8f8a82, 0, -3, -.05, g, V); caja(L, .7, .08, 0x5f7f6a, 0, -.35, -.12, g, V);
    for (let a = -L / 2; a < L / 2; a += 6) { caja(.06, .02, D, 0xa9a49a, a, alto + .02, D / 2, g, V); } for (let b = 6; b < D; b += 6) caja(L, .02, .06, 0xa9a49a, 0, alto + .02, b, g, V);
    for (let a = -L / 2; a < L / 2; a += 2) caja(1, .32, .5, (Math.round((a + L / 2) / 2) % 2) ? 0xf2c23a : 0x2b2b2e, a + .5, alto, .25, g, { liso: true });
    for (let a = -L / 2 + paso / 2; a < L / 2; a += paso) { defensaMuelle(a, alto - .3, 0, g); bita(a + paso / 2 - 1.5, alto, 1.3, g); if (((a + L / 2) / paso | 0) % 3 === 1) escalerilla(a + 3, alto, 0, alto + .4, g); }
    vias.forEach((vz) => { caja(L, .12, 1.2, 0x8f8a82, 0, alto, vz, g, V); [-.12, .12].forEach((o) => caja(L, .14, .1, 0x5a5d63, 0, alto + .08, vz + o, g, V)); for (let a = -L / 2 + 1; a < L / 2; a += 8) caja(.8, .3, 1.4, 0xd8432c, a, alto + .05, vz, g, LS); });
    [-1, 1].forEach((s) => caja(1.2, .9, 1.6, 0xf2c23a, s * (L / 2 - .8), alto, vias[0] + 0, g, LS)); [-1, 1].forEach((s) => caja(1.2, .9, 1.6, 0xf2c23a, s * (L / 2 - .8), alto, vias[1], g, LS));
    for (let a = -L / 2 + 9; a < L / 2; a += 18) { caja(1, .04, 1, 0x5a5d63, a, alto + .03, vias[0] + 4, g, V); caja(14, .03, .25, 0xf4f1ea, a + 4, alto + .03, vias[1] + 3.5, g, V); }
    for (let a = -L / 2 + 15; a < L / 2; a += 30) torreLuz(a, D - 2.5, g, 20).position.y = alto;
    for (let k = 0; k < 6; k++) { const pp = grupo(-L / 2 + 6 + r() * (L - 12), alto, vias[1] + 6 + r() * 2, 0, g); cil(.18, .22, .7, 0xff8a1e, 0, 0, 0, pp); }
    return g;
  }
  // Escena: muelle de atraque con el portacontenedores amarrado (cabos de proa, popa y springs a las bitas),
  // tractocamiones sobre las vías, una RTG/grúa en la vía y estibadores con chaleco
  function muelleAtraque({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), L = 96, A = 2.4; caja(L + 10, .04, 34, 0x3f7f8a, 0, 0, -17, g, LS);
    muelle({ z: 0, L, D: 30, alto: A, p: g });
    const B = 13, zs = -B / 2 - 1.6; portacontenedores({ x: 2, z: zs, ry: Math.PI / 2, p: g });
    const bordo = (sx) => [sx, 7.6, zs + B / 2 - .5];
    [[-42, -46], [-36, -40], [-14, -6], [14, 6], [36, 40], [42, 46]].forEach(([xb, xs]) => cabo([xb, A + .9, 1.3], bordo(xs), g));
    tractoChasis(-20, 12, Math.PI / 2, g, { c: 0xf4f1ea, cont: 0xd8432c }); tractoChasis(12, 12, Math.PI / 2, g, { c: 0x2f6db0 }); tractoChasis(30, 18, -Math.PI / 2, g, { c: 0xd8432c, cont: 0x2f6db0 });
    g.children.slice(-3).forEach((t) => { t.position.y = A; });
    [[-30, 2.6, 'senala', 2.9], [-29, 3.4, 'telefono', 3.4], [6, 2.4, 'camina', 1.6], [24, 2.8, 'parado', 3.1]].forEach(([xx, zz, pose, r0], i) => { const q = personaMW({ x: xx, z: zz, ry: r0, i: i + 5, atuendo: 9, pose, gorra: true, p: g }); q.position.y = A; });
    return g;
  }
  // ── Puerto: faro y rompeolas ──────────────────────────────────────────────────────────────────────────────────
  // Faro: torre cónica con franjas, ventanitas, balcón con barandal, linterna de vidrio con luz y cúpula; casita del farero
  function faro({ x = 0, z = 0, y = 0, ry = 0, p = raiz, h = 16, c1 = 0xf4f1ea, c2 = 0xd8432c, casa = true } = {}) {
    const g = grupo(x, y, z, ry, p), n = 6, rb = 2.2, rt = 1.4;
    cil(rb + .6, rb + .8, .8, 0xb9b4aa, 0, 0, 0, g);
    for (let k = 0; k < n; k++) { const a = rb - (rb - rt) * k / n, b = rb - (rb - rt) * (k + 1) / n; cil(b, a, h / n, k % 2 ? c2 : c1, 0, .8 + k * h / n, 0, g); }
    for (let k = 1; k < n; k++) { const a = rb - (rb - rt) * (k + .5) / n; caja(.5, .8, .1, 0x34495e, 0, .8 + (k + .3) * h / n, a - .02, g, { liso: true, crudo: true }); }
    caja(1, 1.9, .12, 0x7a4a2a, 0, .8, rb + .05, g, { liso: true }); const Y = .8 + h;
    cil(rt + .9, rt + .7, .35, 0x3a3c42, 0, Y, 0, g); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; caja(.06, .8, .06, 0x2b2b2e, Math.cos(a) * (rt + .8), Y + .35, Math.sin(a) * (rt + .8), g, { liso: true }); } T.malla(new THREE.TorusGeometry(rt + .8, .05, 4, 24), 0x2b2b2e, 0, Y + 1.15, 0, g, { rx: Math.PI / 2 });
    cil(rt * .8, rt * .8, .5, c1, 0, Y + .35, 0, g); cil(rt * .7, rt * .7, 1.8, 0x9fd0e0, 0, Y + .85, 0, g, { vidrio: true }); esf(.55, 0xfff0b8, 0, Y + 1.7, 0, g); caja(.5, .5, .1, 0xfff6c8, 0, Y + 1.5, -.7, g, { liso: true });
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; caja(.08, 1.8, .08, 0x2b2b2e, Math.cos(a) * rt * .72, Y + .85, Math.sin(a) * rt * .72, g, { liso: true }); }
    T.malla(new THREE.ConeGeometry(rt * .95, 1.3, 14), c2, 0, Y + 3.3, 0, g); esf(.18, 0x2b2b2e, 0, Y + 4, 0, g); cil(.03, .03, .9, 0x2b2b2e, 0, Y + 4, 0, g);
    if (casa) { const cg = grupo(rb + 3.6, 0, -.5, 0, g); cuerpo(5, 3, 4.5, 'casa', 0xf4f1ea, 0xd8432c, 0, .3, 0, cg); caja(5.6, .35, 5.1, c2, 0, 3.3, 0, cg, LS); caja(1, 2, .1, 0x2f6db0, 0, .3, 2.27, cg, LS); }
    return g;
  }
  // Tetrápodo de concreto: cuatro patas cónicas desde el centro (una arriba, tres abajo a 120°)
  function tetrapodo(x, y, z, p, r = Math.random, s = 1) {
    const g = grupo(x, y, z, r() * 6, p), c = elegir(r, [0xc9c6bf, 0xb9b4aa, 0xd8d3c8]); g.rotation.x = (r() - .5) * .8; g.rotation.z = (r() - .5) * .8;
    cil(.22 * s, .42 * s, 1.1 * s, c, 0, 0, 0, g); [0, 2.09, 4.19].forEach((a) => { const q = grupo(0, 0, 0, a, g), l = 1.1 * s, t = 1.91; T.malla(E.cil(.22 * s, .42 * s, l), c, 0, Math.cos(t) * l / 2, Math.sin(t) * l / 2, q, { rx: t }); });
    return g;
  }
  // Rompeolas: talud de roca a los dos lados, coraza de tetrápodos del lado del mar (-x), muro de coronamiento con
  // andador de concreto arriba, y el morro redondo en la punta (+z) con el faro; `luz` = color de la torreta del morro
  function rompeolas({ x = 0, z = 0, ry = 0, p = raiz, L = 60, W = 9, Hc = 3.2, faroH = 14, c2 = 0xd8432c, r = semilla(331) } = {}) {
    const g = grupo(x, 0, z, ry, p);
    const talud = (sx) => { for (let a = -L / 2; a < L / 2; a += 1.6) for (let k = 0; k < 3; k++) roca(sx * (W / 2 - .6 + k * 1.3) + (r() - .5) * .5, a + (r() - .5) * .8, g, r, 1.3 - k * .25, Hc - .6 - k * 1.1); };
    caja(W - 2, Hc, L, 0x9a948a, 0, -.6, 0, g, LS); talud(1); for (let a = -L / 2; a < L / 2; a += 1.6) roca(W / 2 - .6, a, g, r, 1.2, Hc - .6);
    for (let a = -L / 2 + .8; a < L / 2; a += 1.7) for (let k = 0; k < 3; k++) tetrapodo(-(W / 2 - .2 + k * 1.4) + (r() - .5) * .4, Hc - .7 - k * 1.1, a + (r() - .5) * .5, g, r, 1);
    caja(W - 2.6, .3, L, 0xc9c6bf, .6, Hc - .3, 0, g, LS); caja(1.2, 1.6, L, 0xb9b4aa, -(W / 2 - 2), Hc - .3, 0, g, LS); for (let a = -L / 2; a < L / 2; a += 5) caja(1.22, .04, .1, 0x8f8a82, -(W / 2 - 2), Hc + .6, a, g, { liso: true });
    for (let a = -L / 2 + 4; a < L / 2 - 4; a += 10) { cil(.08, .1, 3, 0x9aa0a6, W / 2 - 1.8, Hc, a, g); caja(.4, .14, .6, 0x5a5d63, W / 2 - 1.8, Hc + 3, a - .3, g, LS); }
    // morro: plataforma redonda con rocas y tetrápodos alrededor y el faro
    const zm = L / 2 + 3; cil(W / 2 + .5, W / 2 + 1, Hc + .4, 0xb9b4aa, 0, -.6, zm, g); cil(W / 2, W / 2, .2, 0xc9c6bf, 0, Hc - .2, zm, g);
    for (let k = 0; k < 18; k++) { const a = -Math.PI * .1 + k / 18 * Math.PI * 1.2, d = W / 2 + 1.4 + r() * .6; (k % 2 ? roca : (xx, zz, pp, rr, ss, yy) => tetrapodo(xx, yy + .4, zz, pp, rr, ss))(Math.cos(a) * d, zm + Math.sin(a) * d, g, r, 1.2, Hc * .45); }
    faro({ y: Hc, z: zm, p: g, h: faroH, c2, casa: false });
    for (let k = 0; k < 14; k++) { const a = -L / 2 + r() * L, e = esf(.6, 0xf4f8f8, -(W / 2 + 3.6 + r()), .02, a, g); e.scale.set(1.4, .08, 3 + r() * 2); }
    return g;
  }
  // Escena: bocana del puerto entre dos rompeolas; faro rojo y blanco con casita del farero en tierra, faro verde
  // en el morro opuesto, remolcador y lancha entrando, oleaje rompiendo contra los tetrápodos
  function bocanaPuerto({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p); caja(120, .04, 110, 0x3f7f8a, 0, 0, 0, g, LS); caja(120, 1.2, 22, 0xd8c79a, 0, -.6, -50, g, LS); caja(120, .2, 14, 0x93ad55, 0, .6, -54, g, LS);
    rompeolas({ x: -28, z: -10, ry: .5, p: g, L: 64 }); rompeolas({ x: 30, z: -16, ry: -.35, p: g, L: 48, c2: 0x3f8a33, faroH: 10, r: semilla(337) });
    faro({ x: -45, z: -48, y: .8, p: g, h: 18 });
    remolcador({ x: 2, z: 6, ry: Math.PI + .1, p: g, c: 0xd8432c, franja: 0xf4f1ea }); espuma(2 + .8, 6 + 8, 3.5, 8, g, Math.PI + .1);
    const la = grupo(12, 0, 26, 2.8, g); caja(2.2, .9, 6, 0xf4f1ea, 0, 0, 0, la, LS); caja(1.6, 1, 1.8, 0x2f6db0, 0, .9, -.4, la, LS); caja(1.62, .5, 1.82, 0x34495e, 0, 1.3, -.4, la, { liso: true, crudo: true }); espuma(0, -3.2, 2, 6, la);
    return g;
  }
  // ── Puerto: playa con palapas y lanchas ───────────────────────────────────────────────────────────────────────
  const PAJA = 0xc9a45a;
  // Palapa: postes de palma, techo de hoja de palma en dos capas con fleco; mesa redonda y bancos (o camastros)
  function palapa(x, z, p, { r2 = 2.4, h = 2.5, mesa = true, ry = 0, r = Math.random } = {}) {
    const g = grupo(x, 0, z, ry, p);
    cil(.12, .15, h + .9, 0x8a5a3a, 0, 0, 0, g); [0, 1, 2, 3].forEach((k) => { const a = k * Math.PI / 2 + .78; cil(.08, .1, h, 0x9a6a3a, Math.cos(a) * r2 * .62, 0, Math.sin(a) * r2 * .62, g); });
    cil(r2 * 1.02, r2 * 1.08, .28, osc(PAJA, .8), 0, h - .05, 0, g); T.malla(new THREE.ConeGeometry(r2, 1.3, 12), PAJA, 0, h + .85, 0, g); T.malla(new THREE.ConeGeometry(r2 * .5, .9, 10), osc(PAJA, 1.1), 0, h + 1.5, 0, g);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, f = caja(.5, .32, .05, osc(PAJA, .85 + r() * .2), Math.cos(a) * r2 * 1.03, h - .3, Math.sin(a) * r2 * 1.03, g, LS); f.rotation.y = -a + Math.PI / 2; }
    if (mesa) { cil(.08, .1, .72, 0x9a6a3a, 0, 0, 0, g); cil(.7, .7, .06, 0xb07a4a, 0, .72, 0, g); [0, 1, 2, 3].forEach((k) => banquito(Math.cos(k * 1.57) * 1.1, Math.sin(k * 1.57) * 1.1, 0xe8e4dc, g)); }
    return g;
  }
  // Lancha (panga) de fibra de vidrio con casco de proa en punta, bancas, motor fuera de borda y toldo opcional
  function lancha(x, z, ry, p, { c = 0xf4f1ea, franja = 0x2f6db0, L = 7.5, toldo, gente = 0, y = 0 } = {}) {
    const g = grupo(x, y, z, ry, p), B = 1.9, H = .85; cascoBuque(L, B, H, g, { c, franja, fondo: 0xd8432c, cubierta: 0xd9d6cf, borda: .25 });
    for (let k = 0; k < 3; k++) caja(B * .86, .08, .35, 0x2f6db0, 0, H - .1, -L / 2 + 1.8 + k * 1.6, g, LS);
    caja(.5, .7, .5, 0x2b2b2e, 0, H + .1, -L / 2 - .2, g, LS); caja(.3, .25, .55, 0xd9d6cf, 0, H + .65, -L / 2 - .2, g, LS); caja(.12, 1.1, .12, 0x2b2b2e, 0, H - .9, -L / 2 - .32, g, LS);
    if (toldo !== undefined) { [-1, 1].forEach((s) => [-1, 1].forEach((b) => cil(.03, .03, 1.5, 0xd9d6cf, s * (B / 2 - .15), H, b * 1.2 - .6, g))); caja(B, .08, 3, toldo, 0, H + 1.5, -.6, g, LS); caja(B + .04, .2, 3.04, osc(toldo, .8), 0, H + 1.36, -.6, g, { liso: true }); }
    for (let k = 0; k < gente; k++) personaMW({ x: (k % 2 ? .4 : -.4), z: -L / 2 + 1.9 + (k >> 1) * 1.6, ry: Math.PI, i: k + 3, atuendo: (k * 3 + 2) % 10, pose: 'sentado', p: grupo(0, H - .15, 0, 0, g) });
    return g;
  }
  // Escena: playa con arena seca y mojada, olas rompiendo, palmeras, palapas con camastros, enramada-restaurante
  // con barra, lanchas en la arena y en el mar, salvavidas, bañistas y sombrillas
  function playa({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(347) } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true };
    caja(90, .04, 70, 0x3f8a9a, 0, -.02, 15, g, LS); caja(90, .06, 12, 0x5fb0b0, 0, 0, -2, g, V); caja(90, .5, 26, 0xf0dca8, 0, -.3, -24, g, LS); caja(90, .5, 5, 0xd8c08a, 0, -.36, -9.5, g, LS); caja(90, .6, 10, 0x93ad55, 0, -.2, -40, g, LS);
    for (let k = 0; k < 3; k++) for (let a = -44; a < 44; a += 3 + r() * 2) { const e = esf(.6, 0xf4f8f8, a, .02, -6.5 + k * 3.2 + (r() - .5), g); e.scale.set(2 + r() * 1.5, .07, .35); }
    for (let a = -42; a < 44; a += 7 + r() * 4) palma(a, -34 + r() * 6, { s: 1 + r() * .3, p: g });
    for (let k = 0; k < 5; k++) { const px = -34 + k * 8.5, pz = -20 + (k % 2) * 2.5; palapa(px, pz, g, { mesa: false, r: semilla(400 + k) }); camastro(px - 1, pz + .3, .1, g); camastro(px + 1, pz + .3, -.1, g, 0x2f6db0); }
    // enramada-restaurante: palapa grande con mesas y sillas de plástico, barra y refri
    const en = grupo(24, 0, -24, 0, g); palapa(0, 0, en, { r2: 7, h: 3.2, mesa: false, r: semilla(409) });
    caja(5, 1.1, .8, 0x9a6a3a, -1.5, 0, -4.4, en, LS); caja(5.2, .1, 1, 0xb07a4a, -1.5, 1.1, -4.4, en, LS); caja(.9, 1.8, .8, 0xd8432c, 2.4, 0, -4.6, en, LS);
    [[-3, 1], [0, 2.5], [3, 1], [-1.5, -1.5], [2.4, -1.8]].forEach(([mx, mz], k) => { cil(.05, .05, .72, 0xf4f1ea, mx, 0, mz, en); cil(.5, .5, .05, 0xf4f1ea, mx, .72, mz, en); [0, 1, 2, 3].forEach((s) => { const a = s * 1.57 + k; const sx = mx + Math.cos(a) * .8, sz = mz + Math.sin(a) * .8; caja(.42, .45, .42, 0xf4f1ea, sx, 0, sz, en, LS); }); });
    [[-3, 1.8, 'sentado', Math.PI], [0, 1.7, 'sentado', 0], [3, 1.8, 'sentado', Math.PI], [-1.5, -4.4 + 1.1, 'parado', Math.PI]].forEach(([xx, zz, pose, r0], i) => personaMW({ x: xx, z: zz, ry: r0, i: i + 7, atuendo: (i * 3) % 10, pose, p: en }));
    // lanchas: tres en la arena con la proa hacia el mar, una saliendo con turistas y toldo, otra fondeada
    [[-12, 0x2f6db0], [-8.5, 0xd8432c], [-5, 0x3f8a33]].forEach(([lx, f], k) => { const l = lancha(lx, -12.5, (k - 1) * .08, g, { franja: f, y: -.35 }); l.rotation.z = .06 * (k - 1); });
    lancha(6, 6, 2.9, g, { toldo: 0xf2c23a, gente: 4, franja: 0xd8432c }); espuma(6 - 1, 6 - 4, 1.6, 6, g, 2.9);
    lancha(-24, 14, .6, g, { franja: 0xe3a13a, toldo: 0x2f6db0 });
    sillaSalvavidas(-20, -9, Math.PI, g); sombrilla(-2, -17, 0xd8432c, g); sombrilla(2.5, -15.5, 0x2f6db0, g); sombrilla(9, -16.5, 0xf2c23a, g);
    for (let k = 0; k < 8; k++) nadador(-18 + r() * 30, -1 + r() * 8, g, k);
    [[-14, -14, 'camina', 2.8], [-6, -15, 'parado', 3.4], [1, -12, 'senala', 0], [12, -11, 'camina', -1.6]].forEach(([xx, zz, pose, r0], i) => personaMW({ x: xx, z: zz, ry: r0, i: i + 11, atuendo: (i * 7 + 1) % 10, pose, p: g }));
    const cs = grupo(4, 0, -9, 0, g); cil(.7, .9, .6, 0xe0c890, 0, 0, 0, cs); cil(.35, .45, .5, 0xe0c890, 0, .6, 0, cs); caja(.2, .3, .2, 0xe0c890, .5, .6, .3, cs, LS); caja(.03, .3, .03, 0xd8432c, 0, 1.1, 0, cs, LS);
    return g;
  }
  // ── Gente: peatones con bolsa, con perro, con carriola y en bici ─────────────────────────────────────────────
  // Bolsa del mandado (tejida a rayas) o bolsa de tienda con asas, colgando de la mano
  function bolsa(x, y, z, p, { tipo = 'mandado', c = 0xd8432c } = {}) {
    const g = grupo(x, y, z, 0, p);
    if (tipo === 'mandado') { caja(.32, .3, .16, c, 0, -.42, 0, g, LS); for (let k = 0; k < 3; k++) caja(.33, .03, .17, 0xf4f1ea, 0, -.37 + k * .09, 0, g, { liso: true }); esf(.07, 0x3f8a33, .06, -.1, 0, g); esf(.06, 0xf2c23a, -.06, -.11, .02, g); }
    else { caja(.26, .32, .1, c, 0, -.44, 0, g, LS); caja(.2, .08, .005, 0xf4f1ea, 0, -.3, .052, g, { liso: true }); }
    [-.07, .07].forEach((a) => caja(.02, .14, .02, osc(c, .7), a, -.13, 0, g, { liso: true })); return g;
  }
  // Perro: cuerpo, patas, cabeza con hocico y orejas, cola levantada; collar rojo. `t` = talla (0.6 chico – 1.2 grande)
  function perro(x, z, ry, p, { c = 0xb07a4a, t = 1, manchas, orejas = 'caidas' } = {}) {
    const g = grupo(x, 0, z, ry, p), Y = .32 * t; caja(.22 * t, .2 * t, .5 * t, c, 0, Y, 0, g, LS);
    if (manchas) { caja(.225 * t, .1 * t, .18 * t, manchas, 0, Y + .1 * t, -.05 * t, g, { liso: true }); }
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], k) => { const l = caja(.06 * t, Y, .07 * t, c, a * .07 * t, 0, b * .19 * t, g, LS); l.rotation.x = (k % 2 ? .25 : -.25) * (b); });
    const cab = grupo(0, Y + .2 * t, .3 * t, 0, g); caja(.17 * t, .17 * t, .17 * t, c, 0, -.05 * t, 0, cab, LS); caja(.1 * t, .08 * t, .12 * t, osc(c, 1.15), 0, -.06 * t, .12 * t, cab, LS); esf(.025 * t, 0x1a1a1c, 0, -.02 * t, .185 * t, cab);
    [-1, 1].forEach((s) => { esf(.017 * t, 0x1a1a1c, s * .045 * t, .02 * t, .087 * t, cab); const o = caja(.05 * t, .1 * t, .03 * t, osc(c, .75), s * .07 * t, orejas === 'paradas' ? .1 * t : -.02 * t, -.02 * t, cab, LS); o.rotation.z = s * (orejas === 'paradas' ? .15 : .5); });
    caja(.18 * t, .04 * t, .18 * t, 0xd8432c, 0, Y + .08 * t, .27 * t, g, { liso: true }); const co = caja(.04 * t, .25 * t, .04 * t, c, 0, Y + .14 * t, -.25 * t, g, LS); co.rotation.x = -.6;
    return g;
  }
  // Carriola: chasis, cuatro ruedas, moisés con capota y manubrio
  function carriola(x, z, ry, p, { c = 0x2f6db0 } = {}) {
    const g = grupo(x, 0, z, ry, p); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => T.malla(E.cil(.09, .09, .04), 0x2b2b2e, a * .22, .09, b * .25, g, { rz: Math.PI / 2 }));
    tubo(.1, -.28, .55, .2, .015, 0x9aa0a6, g, .2); tubo(.1, -.28, .55, .2, .015, 0x9aa0a6, g, -.2); tubo(.1, .28, .45, 0, .015, 0x9aa0a6, g, .2); tubo(.1, .28, .45, 0, .015, 0x9aa0a6, g, -.2);
    caja(.42, .26, .6, c, 0, .4, .05, g, LS); caja(.36, .03, .5, 0xf4f1ea, 0, .66, .08, g, { liso: true }); const h = esf(.22, osc(c, .85), 0, .66, -.15, g); h.scale.set(1, .9, .9);
    esf(.06, 0xf0c9a0, 0, .7, .05, g); tubo(.55, -.2, 1.0, -.55, .015, 0x9aa0a6, g, .2); tubo(.55, -.2, 1.0, -.55, .015, 0x9aa0a6, g, -.2); caja(.44, .04, .04, 0x2b2b2e, 0, 1.0, -.56, g, LS);
    return g;
  }
  // Peatón con accesorio: `con` = 'bolsa' | 'tienda' | 'perro' | 'carriola' | 'bici'
  function peaton({ x = 0, z = 0, ry = 0, i = 0, con = 'bolsa', atuendo, peinado, c, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p);
    if (con === 'bici') { bicicleta(0, 0, 0, g, { c: c ?? [0x2f6db0, 0xd8432c, 0x3f8a33, 0x2b2b2e][i % 4], canasta: i % 2 === 1, i }); return g; }
    if (con === 'carriola') { personaMW({ i, atuendo, peinado, pose: 'empuja', p: g }); carriola(0, 1.35, 0, g, { c: c ?? [0x2f6db0, 0xe9a0b4, 0x3f8a33][i % 3] }); return g; }
    personaMW({ i, atuendo, peinado, pose: 'camina', p: g }); const yh = 1.37 - .6 * Math.cos(.4), zh = .6 * Math.sin(.4);
    if (con === 'bolsa' || con === 'tienda') { bolsa(-.25, yh, -zh, g, { tipo: con === 'bolsa' ? 'mandado' : 'tienda', c: c ?? [0xd8432c, 0x2f6db0, 0xf2c23a, 0x7a4fa0][i % 4] }); }
    if (con === 'perro') { const t = [.7, 1, 1.2, .6][i % 4]; perro(.3, 1.3 + t * .3, 0, g, { t, c: c ?? [0xb07a4a, 0x2b2622, 0xe8dcc0, 0x8a5a3a][i % 4], manchas: i % 2 ? 0xf4f1ea : undefined, orejas: i % 3 ? 'caidas' : 'paradas' }); cabo([.25, yh, zh], [.3, .32 * t + .08 * t, 1.3 + t * .3 + .27 * t], g, 0xd8432c, .02); }
    return g;
  }
  // Escena: banqueta ancha con ciclovía junto a un parque; peatones con bolsa del mandado, con bolsas de tienda,
  // paseando perros de varias tallas, empujando carriolas, ciclistas, y un perro callejero echado
  function paseoPeatones({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(353) } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true };
    caja(30, .15, 5, 0xdcb39b, 0, 0, 0, g, LS); caja(30, .1, 2.2, 0x3f8a33, 0, 0, 3.7, g, V); for (let a = -14; a < 15; a += 3) caja(1, .02, .1, 0xf4f1ea, a, .11, 3.7, g, V); caja(30, .04, 6, 0x93ad55, 0, 0, -5.5, g, LS); caja(30, .25, .2, 0xc9c6bf, 0, 0, 4.9, g, LS);
    for (let a = -12; a < 14; a += 6) frondoso(a, -4.5, { s: .8, r, p: g }); bancaHierro(-9, -2.3, 0, g); bancaHierro(3, -2.3, 0, g);
    const q = (o) => { const pe = peaton({ ...o, p: g }); pe.position.y = .15; return pe; };
    q({ x: -12, z: .8, ry: Math.PI / 2, i: 0, con: 'bolsa', atuendo: 4 }); q({ x: -7, z: -1, ry: -Math.PI / 2, i: 1, con: 'perro', atuendo: 5 }); q({ x: -3, z: .7, ry: Math.PI / 2, i: 2, con: 'carriola', atuendo: 6 });
    q({ x: 1.5, z: -.9, ry: -Math.PI / 2, i: 3, con: 'tienda', atuendo: 2 }); q({ x: 5.5, z: 1, ry: Math.PI / 2, i: 2, con: 'perro', atuendo: 8 }); q({ x: 9.5, z: -.6, ry: -Math.PI / 2, i: 5, con: 'carriola', atuendo: 1 }); q({ x: 12.5, z: .9, ry: Math.PI / 2, i: 6, con: 'bolsa', atuendo: 9 });
    q({ x: -5, z: 3.2, ry: Math.PI / 2, i: 0, con: 'bici' }); q({ x: 7, z: 4.2, ry: -Math.PI / 2, i: 1, con: 'bici' });
    const pc = perro(-1, -2, 1.2, g, { c: 0xc9a46c, t: .9 }); pc.position.y = .1; pc.scale.y = .6; perro(14, -1.8, -2, g, { c: 0x2b2622, t: .6, orejas: 'paradas' }).position.y = .15;
    return g;
  }
  // ── Gente: vendedores ambulantes y trabajadores con chaleco y casco ──────────────────────────────────────────
  // Trabajador: chaleco naranja reflejante, casco de color y herramienta ('pala' | 'carretilla' | 'radio' | 'bandera' | null)
  function trabajador({ x = 0, z = 0, ry = 0, i = 0, pose = 'parado', casco = 0xf2c23a, herramienta = null, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p);
    if (herramienta === 'carretilla') pose = 'empuja';
    personaMW({ i, atuendo: 7, peinado: i, pose, casco, p: g });
    if (herramienta === 'pala') { const q = grupo(.3, 0, .12, 0, g); q.rotation.z = -.12; caja(.04, 1.15, .04, 0x9a6a3a, 0, .2, 0, q, LS); caja(.2, .26, .03, 0x5a5d63, 0, 0, .02, q, LS); caja(.12, .04, .04, 0x2b2b2e, 0, 1.35, 0, q, LS); }
    if (herramienta === 'carretilla') { const q = grupo(0, 0, 1.25, 0, g); T.malla(E.cil(.2, .2, .08), 0x2b2b2e, 0, .2, .55, q, { rz: Math.PI / 2 }); const t = cil(.36, .24, .34, 0x2f6db0, 0, .38, .15, q); t.scale.z = 1.4; const ar = esf(.3, 0xc9a46c, 0, .72, .15, q); ar.scale.set(1, .35, 1.3);
      [-1, 1].forEach((s2) => { tubo(.3, .55, .95, -.5, .02, 0x77797f, q, s2 * .22); caja(.03, .32, .03, 0x77797f, s2 * .2, 0, -.15, q, LS); }); }
    if (herramienta === 'radio') caja(.06, .14, .04, 0x1a1a1c, .27, 1.35 - .6 * Math.cos(.35) + .1, .3, g, LS);
    if (herramienta === 'bandera') { const q = grupo(.3, .75, .25, 0, g); caja(.03, .9, .03, 0x9a6a3a, 0, 0, 0, q, LS); caja(.02, .3, .4, 0xd8432c, 0, .6, .2, q, LS); }
    return g;
  }
  // Barrera de obra con franjas naranja/blanco y lámpara
  function barreraObra(x, z, ry, p) { const g = grupo(x, 0, z, ry, p); [-1, 1].forEach((s) => { caja(.06, 1, .06, 0xf4f1ea, s * .9, 0, 0, g, LS); caja(.5, .06, .06, 0xf4f1ea, s * .9, 0, 0, g, LS); }); for (let k = 0; k < 2; k++) for (let j = 0; j < 6; j++) caja(.31, .2, .04, j % 2 ? 0xf4f1ea : 0xe8702a, -.78 + j * .31, .5 + k * .3, 0, g, { liso: true }); esf(.07, 0xf2a23a, -.9, 1.06, 0, g); return g; }
  // Carritos de ambulante: 'elotes' (olla humeante, sombrilla, elotes y salsas), 'paletas' (congelador con letrero y
  // campanitas), 'tamales' (olla tamalera sobre triciclo con canasta), 'globos' (racimo de globos de colores)
  function carritoAmbulante(x, z, ry, p, { tipo = 'elotes' } = {}) {
    const g = grupo(x, 0, z, ry, p), rueda2 = (xx, zz, rr = .3) => { T.malla(E.cil(rr, rr, .05), 0x2b2b2e, xx, rr, zz, g, { rz: Math.PI / 2 }); T.malla(E.cil(rr * .3, rr * .3, .07), 0x9aa0a6, xx, rr, zz, g, { rz: Math.PI / 2 }); };
    if (tipo === 'elotes') { [-1, 1].forEach((s) => rueda2(s * .55, 0)); caja(1, .6, .7, 0xc9c6bf, 0, .45, 0, g, LS); caja(1.04, .06, .74, 0x9aa0a6, 0, 1.05, 0, g, LS); cil(.25, .25, .4, 0x9aa0a6, -.2, 1.1, 0, g); cil(.27, .27, .05, 0x77797f, -.2, 1.5, 0, g); for (let k = 0; k < 3; k++) { const v = esf(.1, 0xf4f8f8, -.2 + k * .05, 1.7 + k * .15, 0, g, { vidrio: true }); v.scale.y = .6; }
      for (let k = 0; k < 5; k++) { const e = cil(.04, .04, .22, 0xf2c23a, .15 + (k % 3) * .1, 1.11, -.2 + (k / 3 | 0) * .15, g); e.rotation.z = 1.3; } [[0xd8432c, .35], [0xf4f1ea, .42], [0x3f8a33, .28]].forEach(([c, xx], k) => cil(.035, .035, .16, c, xx, 1.11, .2 + k * .0, g));
      caja(.04, .5, .04, 0x77797f, .5, .45, -.4, g, LS); tubo(.95, -.35, .95, -.75, .02, 0x77797f, g, 0); const sg = grupo(.35, .95, 0, 0, g); sombrilla(0, 0, 0xf2c23a, sg, 1.1); }
    else if (tipo === 'paletas') { [-1, 1].forEach((s) => rueda2(s * .45, .35, .22)); caja(.8, .02, .02, 0x77797f, 0, .22, -.4, g, LS); caja(.8, .7, .85, 0xf4f1ea, 0, .3, 0, g, LS); caja(.82, .1, .87, 0x2f6db0, 0, 1, 0, g, LS); caja(.6, .03, .5, 0x9fd0e0, 0, 1.1, 0, g, { vidrio: true });
      T.letrero('PALETAS', .8, .28, 0, .7, .43, 0, g, { fondo: '#2f6db0', color: '#ffffff' }); T.letrero('PALETAS', .8, .28, .41, .7, 0, Math.PI / 2, g, { fondo: '#2f6db0', color: '#ffffff' }); tubo(.9, -.42, 1.05, -.7, .02, 0x77797f, g, -.3); tubo(.9, -.42, 1.05, -.7, .02, 0x77797f, g, .3); caja(.62, .03, .03, 0x2b2b2e, 0, 1.05, -.7, g, LS);
      [-.2, 0, .2].forEach((a) => esf(.04, 0xf2c23a, a, 1.02, -.7, g)); caja(.02, .3, .02, 0x77797f, .3, 0, -.38, g, LS); }
    else if (tipo === 'tamales') { bicicleta(0, -.5, 0, g, { c: 0xd8432c, ciclista: false }); caja(.8, .05, .8, 0x77797f, 0, .62, .55, g, LS); caja(.7, .3, .7, 0xc49a64, 0, .67, .55, g, LS); cil(.3, .32, .55, 0x9aa0a6, 0, .97, .55, g); cil(.32, .32, .05, 0x77797f, 0, 1.52, .55, g); esf(.05, 0x2b2b2e, 0, 1.6, .55, g); const v = esf(.12, 0xf4f8f8, .05, 1.75, .55, g, { vidrio: true }); v.scale.y = .6; T.malla(new THREE.ConeGeometry(.06, .25, 6), 0x2b2b2e, -.35, 1.25, .2, g); }
    else if (tipo === 'globos') { const cols = [0xd8432c, 0x2f6db0, 0xf2c23a, 0x3f8a33, 0xe9a0b4, 0x7a4fa0, 0xf4f1ea, 0xe3a13a]; for (let k = 0; k < 14; k++) { const a = k * 2.4, d = .15 + (k % 4) * .1, top = [Math.cos(a) * d, 2.1 + (k % 3) * .18, Math.sin(a) * d]; const b = esf(.14, cols[k % 8], top[0], top[1], top[2], g); b.scale.y = 1.2; cabo([0, 1.1, .3], [top[0], top[1] - .16, top[2]], g, 0xf4f1ea, .008); } }
    return g;
  }
  function ambulante({ x = 0, z = 0, ry = 0, i = 0, tipo = 'elotes', p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), at = [5, 1, 2, 8][i % 4];
    if (tipo === 'globos') { personaMW({ i, atuendo: at, pose: 'parado', gorra: true, p: g }); carritoAmbulante(.22, -.25, 0, g, { tipo }); }
    else if (tipo === 'tamales') { carritoAmbulante(0, 0, 0, g, { tipo }); personaMW({ x: .7, z: .5, ry: -Math.PI / 2, i, atuendo: at, pose: 'parado', p: g }); }
    else { carritoAmbulante(0, 0, 0, g, { tipo }); personaMW({ z: tipo === 'paletas' ? -1.05 : -.85, i, atuendo: at, pose: tipo === 'paletas' ? 'empuja' : 'parado', gorra: tipo === 'paletas', p: g }); if (tipo === 'elotes') caja(.4, .5, .28, 0xf4f1ea, 0, .45, -.82, g, { liso: true }); }
    return g;
  }
  // Escena: esquina con banqueta: elotero, paletero, tamalero y globero con clientes; del otro lado, una zanja en la
  // calle con barreras y conos, trabajadores con chaleco y casco (pala, carretilla, radio, bandera) y montón de tierra
  function ambulantesObra({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(359) } = {}) {
    const g = grupo(x, 0, z, ry, p), V = { liso: true, crudo: true };
    caja(26, .15, 7, 0xdcb39b, 0, 0, -4, g, LS); caja(26, .04, 9, ASF, 0, 0, 4, g, LS); caja(26, .2, .25, 0xc9c6bf, 0, 0, -.45, g, LS); for (let a = -12; a < 13; a += 3) caja(1.6, .02, .15, 0xf4f1ea, a, .05, 4, g, V);
    for (let a = -11; a < 0; a += 5) frondoso(a, -6.6, { s: .7, r, p: g });
    const q = (f, o) => { const v = f({ ...o, p: g }); v.position.y = .15; return v; };
    q(ambulante, { x: -10, z: -3, ry: Math.PI, i: 0, tipo: 'elotes' }); q(ambulante, { x: -6.5, z: -2.6, ry: -Math.PI / 2, i: 1, tipo: 'paletas' }); q(ambulante, { x: -3, z: -3.6, ry: Math.PI, i: 2, tipo: 'tamales' }); q(ambulante, { x: .5, z: -3, ry: 2.6, i: 3, tipo: 'globos' });
    [[-10.2, -4.6, 'parado', 0, 4], [-9.4, -4.4, 'telefono', -.3, 6], [-2.2, -2.2, 'parado', -2.4, 2], [1.2, -1.8, 'parado', 3.6, 8]].forEach(([xx, zz, pose, r0, at], k) => q(personaMW, { x: xx, z: zz, ry: r0, i: k + 9, atuendo: at, pose }));
    q(peaton, { x: -1, z: -1.5, ry: Math.PI / 2, i: 4, con: 'carriola', atuendo: 4 });
    // obra en la calle: zanja con tierra, barreras, conos y cuadrilla
    caja(7, .04, 1.6, 0x3a2e24, 6.5, .01, 4.5, g, V); caja(7.4, .06, 2, 0x5a4a3a, 6.5, 0, 4.5, g, V); const mt = esf(1.2, 0xa0784a, 6, -.2, 6.6, g); mt.scale.set(2.2, .7, 1); for (let k = 0; k < 5; k++) tubo(.05, 0, .05, 1.8, .14, 0x9aa0a6, grupo(2.5 + k * .35, 0, 2, 0, g));
    [[2, 2.6, 0], [11, 2.6, 0], [2.3, 7.4, 0], [10.7, 7.4, 0], [1.2, 5, Math.PI / 2]].forEach(([xx, zz, rr]) => barreraObra(xx, zz, rr, g)); for (let a = -2; a < 14; a += 2) cono(a, 1.6, g);
    trabajador({ x: 4.5, z: 3.4, ry: 2.8, i: 0, herramienta: 'pala', p: g }); trabajador({ x: 8.5, z: 3.3, ry: -1.6, i: 1, herramienta: 'carretilla', casco: 0xf4f1ea, p: g }); trabajador({ x: 9.5, z: 5.8, ry: -2.2, i: 2, pose: 'senala', herramienta: 'radio', casco: 0xf4f1ea, p: g });
    trabajador({ x: -1.2, z: 2.4, ry: 1.6, i: 3, herramienta: 'bandera', casco: 0x2f6db0, p: g }); trabajador({ x: 6.5, z: 4.5, ry: .3, i: 4, pose: 'caja', p: g }).position.y = -.5;
    return g;
  }

  // ── CEDIS / almacén Acteck por dentro (2026-12-08, propuesta para Fernando): nave de 48 × 30 m con muros cortados,
  // 5 andenes con cortina y rampa niveladora, 5 hileras dobles de racks con tarimas, recibo y embarque con tarimas
  // emplayadas, mesas de empaque con báscula, oficina de vidrio, carga de montacargas y cuadrilla con chaleco.
  function almacenActeck({ x = 0, z = 0, ry = 0, p = raiz, r = semilla(77) } = {}) {
    const g = grupo(x, 0, z, ry, p), areas = [], puestos = [], W = 48, D = 30, PISO = 0xcfc8b8, MURO = 0xe6e0d2, AMA = 0xf2c23a, VERDE = 0x5f9a4a, PROD = [ROJO, 0x2b2b2e, 0xf4f1ea, ROJO, 0xc49a64];
    // patio exterior, piso de concreto con juntas y franjas
    caja(W + 34, .06, D + 14, 0x8d8a83, 9, -.06, 0, g, LS);
    caja(W, .1, D, PISO, 0, 0, 0, g, LS);
    for (let a = -W / 2 + 6; a < W / 2; a += 6) caja(.04, .005, D, tonoN(PISO, .9), a, .1, 0, g, LS);
    for (let b = -D / 2 + 6; b < D / 2; b += 6) caja(W, .005, .04, tonoN(PISO, .9), 0, .1, b, g, LS);
    // muros cortados a 1.6 m: block abajo, lámina arriba, pilastras
    const muro = (w, d, mx, mz) => { caja(w, 1, d, 0xb9b3a6, mx, 0, mz, g, LS); caja(w, .6, d, MURO, mx, 1, mz, g, LS); };
    muro(W + .3, .3, 0, -D / 2); muro(W + .3, .3, 0, D / 2); muro(.3, D, -W / 2, 0);
    for (let a = -W / 2; a <= W / 2; a += 6) [-1, 1].forEach((sg) => caja(.45, 1.7, .45, 0x9a958a, a, 0, sg * D / 2, g, LS));
    // muro de andenes (x = W/2) con 5 cortinas
    const ZA = [-11, -5.5, 0, 5.5, 11];
    let prev = -D / 2; ZA.forEach((za) => { const L = za - 1.7 - prev; if (L > 0) muro(.3, L, W / 2, prev + L / 2); prev = za + 1.7; }); muro(.3, D / 2 - prev, W / 2, prev + (D / 2 - prev) / 2);
    ZA.forEach((za, i) => { cortinaAnden(W / 2, za, Math.PI / 2, g, i + 1); caja(3, .02, 4, AMA, W / 2 - 2.4, .1, za, g, LS); caja(2.6, .02, 3.4, 0x8f949a, W / 2 - 2.4, .11, za, g, LS); });
    // afuera: tráileres en reversa a los andenes 1 y 3, torton en el 5, camioneta y conos
    T.trailer(W / 2 + 10.2, ZA[0], Math.PI / 2, 'logo', g); T.trailer(W / 2 + 10.2, ZA[2], Math.PI / 2, 'logo', g);
    camionCarga(W / 2 + 6.2, ZA[4], Math.PI / 2, g, { tipo: 'torton', c: 0xc9402e });
    camionetaActeck({ x: W / 2 + 14, z: -D / 2 - 3, ry: Math.PI / 2, p: g });
    [[W / 2 + 4, -D / 2 + 2], [W / 2 + 4, -2.7], [W / 2 + 4, 2.7]].forEach(([a, b]) => cono(a, b, g));
    // racks: 5 hileras dobles × 5 módulos, con letrero de pasillo
    for (let f = 0; f < 5; f++) {
      const zf = -12.2 + f * 4.6;
      for (let m = 0; m < 5; m++) { const xm = -19.5 + m * 5.5; T.rack(xm, zf, 0, [PROD[(f + m) % 5], PROD[(f + m + 2) % 5], 0xc49a64], g); T.rack(xm, zf + 1.25, 0, [PROD[(f + m + 1) % 5], 0xc49a64], g); }
      T.letrero('ABCDE'[f], .7, .7, -22.6, 5.6, zf + .62, Math.PI / 2, g, { fondo: '#e8513a', color: '#ffffff' });
      if (f < 4) { caja(27.6, .006, .1, AMA, -11.5, .1, zf + 2.15, g, LS); caja(27.6, .006, .1, AMA, -11.5, .1, zf + 3.05, g, LS); }
    }
    // pasillo peatonal verde y franja amarilla que separa racks de piso de maniobras
    caja(.12, .006, D - 2, AMA, 6.3, .1, 0, g, LS); caja(1.2, .006, D - 2, VERDE, 7.3, .1, 0, g, LS); for (let b = -13; b < 14; b += 2) caja(1.2, .007, .25, 0xf4f1ea, 7.3, .1, b, g, LS);
    // recibo y embarque: tarimas con cajas, algunas emplayadas, letreros de zona en el piso
    for (let i = 0; i < 32; i++) {
      const xi = 13.5 + (i % 4) * 1.7, zi = (i < 16 ? -12.4 : 3.2) + Math.floor((i % 16) / 4) * 1.6;
      if (r() < .15) continue;
      tarima(xi, .1, zi, g);
      const n = 1 + (i % 3), col = PROD[i % 5];
      for (let k = 0; k < n * 4; k++) { const fx = (k % 2) - .5, fz = (Math.floor(k / 2) % 2) - .5, fy = Math.floor(k / 4); caja(.55, .42, .55, col === 0xc49a64 ? col : k % 3 ? col : 0xc49a64, xi + fx * .56, .25 + fy * .43, zi + fz * .56, g, LS); }
      if (i % 3 === 0) caja(1.16, n * .43 + .04, 1.16, 0xeef3f4, xi, .24, zi, g, { liso: true, vidrio: true });
    }
    T.letrero('RECIBO', 3.2, .7, 15.4, .12, -14.2, 0, g, { fondo: '#2f6db0', color: '#ffffff' });
    T.letrero('EMBARQUE', 3.6, .7, 15.4, .12, 1.6, 0, g, { fondo: '#3f8a33', color: '#ffffff' });
    // mesas de empaque: báscula, monitor, rollos de emplaye y cajas armándose
    for (let k = 0; k < 4; k++) {
      const zk = -6 + k * 3.2;
      caja(2.4, .9, 1, 0x9a7a5a, 10.2, 0, zk, g, LS); caja(2.5, .05, 1.1, 0xe9e2d4, 10.2, .9, zk, g, LS);
      caja(.5, .08, .5, 0x55585e, 9.5, .95, zk, g, LS); caja(.4, .3, .04, 0x2b2d33, 10.9, .95, zk - .35, g, LS); caja(.36, .24, .01, 0x76b6dc, 10.9, .98, zk - .33, g, LS);
      cajaCarton(10.4, .95, zk + .1, .45, g); rolloCarton(11.6, .95, zk + .3, g, { R: .12, L: .45, acostado: true, c: 0xe8eef2 });
    }
    // oficina del almacén (vidrio) en la esquina
    caja(7, .12, 5, 0xe9e2d4, -19.5, .1, 12, g, LS);
    [[-19.5, 9.5, 7, .1], [-16, 12, .1, 5]].forEach(([a, b, w, d]) => { caja(w, 1.2, d, 0x9ec3d6, a, .1, b, g, { liso: true, vidrio: true }); caja(w, .08, d, 0x5a5d63, a, 1.3, b, g, LS); });
    T.escritorio(-20.5, 12.6, 0, g); T.escritorio(-18, 12.6, 0, g); T.silla(-20.5, 13.4, 0, 0x2b2d33, g); T.silla(-18, 13.4, 0, 0x2b2d33, g);
    T.letrero('CEDIS acteck.', 3.6, .7, -19.5, 1.5, 9.45, 0, g, { fondo: '#3a3c42', color: '#ffffff' });
    // carga de montacargas: 2 estacionados con su cargador
    [-11, -7].forEach((a, i) => { caja(2.6, .006, 3.4, AMA, a, .1, 12.4, g, LS); T.montacargas(a, 12.4, Math.PI, false, g); caja(.6, 1.2, .4, 0x3a3c42, a, .1, 14.4, g, LS); caja(.3, .2, .02, i ? 0x3f8a33 : 0xe3a13a, a, .9, 14.19, g, LS); });
    // montacargas trabajando y cuadrilla
    T.montacargas(-3, -7.6, -Math.PI / 2, true, g); T.montacargas(13.5, -8.5, Math.PI, true, g); T.montacargas(4, 9.6, Math.PI / 2, true, g);
    // patín hidráulico con tarima, extintores y botes
    tarima(1, .1, -2, g); caja(.6, .9, .1, 0x3a3c42, 1, .1, -2.7, g, LS); for (let k = 0; k < 4; k++) caja(.55, .42, .55, ROJO, .72 + (k % 2) * .56, .25, -2.28 + Math.floor(k / 2) * .56, g, LS);
    [[-23.5, -10], [-23.5, 4], [23.4, -14]].forEach(([a, b]) => { cil(.13, .13, .55, 0xd8432c, a, .1, b, g); caja(.45, .2, .05, 0xd8432c, a, 1.2, b, g, LS); });
    [[8.6, 13.8, 0x2f6db0], [9.3, 13.8, 0x3f8a33]].forEach(([a, b, c]) => cil(.3, .27, .8, c, a, .1, b, g));
    // zonas tocables (rectángulos en el suelo) y puestos de los almacenistas, para la vista pintada (Etapa 11)
    areas.push({ id: 'racks', grupo: 'direccionComercial', titulo: 'Racks · Inventario', paginas: ['inventarioGlobal'], rect: [-22.6, -13.4, 5.8, 10.2] });
    areas.push({ id: 'recibo', grupo: 'clientesPropios', titulo: 'Recibo', paginas: ['forecastReservas'], rect: [12.2, -14.8, 21.4, -6.6] });
    areas.push({ id: 'empaque', grupo: 'clientesPropios', titulo: 'Empaque', paginas: ['ordenesCompra'], rect: [8.4, -7.2, 12.2, 6.6] });
    areas.push({ id: 'embarque', grupo: 'clientesPropios', titulo: 'Embarque', paginas: ['ordenesCompra'], rect: [12.2, 1.6, 21.4, 9.6] });
    areas.push({ id: 'andenes', grupo: 'clientesPropios', titulo: 'Andenes', paginas: ['ordenesCompra'], rect: [21.4, -14.8, 40, 14.8] });
    areas.push({ id: 'oficinaCedis', grupo: 'direccionComercial', titulo: 'Oficina del CEDIS', paginas: ['inventarioGlobal'], rect: [-23.8, 9.4, -15.8, 14.8] });
    for (let k = 0; k < 4; k++) puestos.push({ area: 'empaque', x: 10.2, z: -6 + k * 3.2 + .85, ry: Math.PI });
    puestos.push({ area: 'oficinaCedis', x: -20.5, z: 13.3, ry: Math.PI }, { area: 'oficinaCedis', x: -17.6, z: 11, ry: -.6 });
    [[-8, -3.2], [-14, 6.4], [17, -6.5], [15, 6], [2, 1.5], [19.5, 10], [-1, 11.5], [-4, -10.5], [0, 3.6]].forEach(([px2, pz]) => puestos.push({ area: 'almacen', x: px2, z: pz, ry: 0 }));
    // rutas de los montacargas (vueltas por los pasillos y de recibo a embarque), en el suelo
    const rutas = [0, 1, 2].map((f) => { const za = -12.2 + f * 4.6 + 2.93; return [[14, -9 + f * 2], [7.2, za], [-21, za], [-21, za + .01], [7.2, za + .02], [14, -9 + f * 2 + .01]]; });
    rutas.push([[13.5, -10], [13.5, 4], [18, 4], [18, -10], [13.5, -10.01]]);
    return { g, areas, puestos, rutas };
  }

  // ── Oficina Acteck = el dashboard hecho lugar (Etapa 11 · 2026-12-08) ─────────────────────────────────────────────
  // Mismo orden que el menú del dashboard (src/components/nav/arbol.js): Cabina (recepción), Dirección General,
  // Dirección Comercial (piso abierto, una estación por sección), Clientes propios, Interno; más sala de juntas (Agenda)
  // y la bodega con la puerta al CEDIS (Tracking Pedidos). El piso de cada grupo lleva el color de su grupo en el menú,
  // apagado. Sin gente: la app pone encima a las personas reales. Devuelve { g, areas } con el rectángulo de cada área
  // (para exportar las zonas tocables) y los puestos (escritorios) donde la app sienta a cada quien.
  const GRUPO_COLOR = { cabina: 0x007aff, direccionGeneral: 0x5856d6, direccionComercial: 0x00a3b4, clientesPropios: 0x34c759, interno: 0xaf52de, axon: 0xff9500, otro: 0x9a9284 };
  const mezcla = (c, base, k) => new THREE.Color(base).lerp(new THREE.Color(c), k).getHex();
  function pizarron(x, z, ry, g, { barras = [.4, .7, .55, .9, .65], colores = [0x3f8a33, 0x2f6db0, ROJO, 0xe3a13a, 0x3f8a33], ancho = 2.6, linea = false } = {}) {
    const q = grupo(x, 0, z, ry, g); [-1, 1].forEach((s2) => caja(.06, 1.9, .06, GRAF, s2 * (ancho / 2 - .1), 0, 0, q, LS));
    caja(ancho, 1.3, .06, 0xfdfbf6, 0, .7, 0, q, LS); caja(ancho + .1, .06, .1, GRAF, 0, .68, .02, q, LS); caja(ancho + .1, .05, .08, GRAF, 0, 2.0, 0, q, LS);
    const n = barras.length, bw = (ancho - .6) / n;
    barras.forEach((h, i) => caja(bw * .6, h * .9, .012, colores[i % colores.length], -ancho / 2 + .3 + bw * (i + .5), .8, .04, q, LS));
    if (linea) for (let i = 0; i < n - 1; i++) { const a = caja(bw, .03, .012, ROJO, -ancho / 2 + .3 + bw * (i + 1), .8 + (barras[i] + barras[i + 1]) / 2 * .9, .05, q, LS); a.rotation.z = Math.atan2((barras[i + 1] - barras[i]) * .9, bw); }
    return q;
  }
  function pantallaPared(x, z, ry, g, c = 0x1e1f24, ancho = 2.4) { const q = grupo(x, 0, z, ry, g); caja(ancho, 1.35, .08, c, 0, 1.0, 0, q, LS); caja(ancho - .16, 1.2, .01, 0x2a3442, 0, 1.08, .045, q, LS);
    [[0x3f8a33, -.75], [0x76b6dc, -.25], [0xe3a13a, .25], [ROJO, .75]].forEach(([cc, a], i) => { caja(ancho / 5, .34, .012, cc, a * ancho / 2.4, 1.55, .05, q, LS); caja(ancho / 5, .26, .012, i % 2 ? 0xf4f1ea : 0x9fb6c8, a * ancho / 2.4, 1.15, .05, q, LS); });
    return q; }
  function archivero(x, z, ry, g, c = 0x8f949a) { const q = grupo(x, 0, z, ry, g); caja(.5, 1.3, .6, c, 0, 0, 0, q, LS); for (let k = 0; k < 4; k++) { caja(.44, .28, .01, tonoN(c, 1.1), 0, .08 + k * .31, .305, q, LS); caja(.12, .03, .02, GRAF, 0, .3 + k * .31, .31, q, LS); } return q; }
  function cajaFuerte(x, z, g) { const q = grupo(x, 0, z, 0, g); caja(.6, .7, .6, 0x3a3d42, 0, 0, 0, q, LS); cil(.1, .1, .03, 0xc9c6bf, 0, .4, .31, q, { rx: Math.PI / 2 }); return q; }
  function servidores(x, z, ry, g, n = 3) { const q = grupo(x, 0, z, ry, g); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .75; caja(.65, 2, .9, 0x1f2126, a, 0, 0, q, LS); for (let k = 0; k < 9; k++) { caja(.55, .14, .01, 0x2e3138, a, .2 + k * .2, .455, q, LS); caja(.04, .03, .012, [0x3fd46a, 0x3fd46a, 0x76b6dc, 0xe3a13a][(k + i) % 4], a + .2, .25 + k * .2, .46, q, LS); } } return q; }
  function bancoPC(x, z, ry, g) { const q = grupo(x, 0, z, ry, g); caja(3.2, .06, .9, 0xc9b28c, 0, .88, 0, q, LS); [-1.5, 1.5].forEach((a) => caja(.08, .88, .8, GRAF, a, 0, 0, q, LS));
    [-1.1, -.2, .7].forEach((a, i) => { caja(.22, .46, .46, [GRAF, ROJO, 0xf4f1ea][i], a, .94, .05, q, LS); caja(.2, .03, .44, 0x76b6dc, a, 1.2, .05, q, LS); });
    caja(.5, .32, .04, 0x2b2d33, 1.3, .94, -.25, q, LS); caja(.46, .26, .01, 0x76b6dc, 1.3, .98, -.225, q, LS); teclado(1.3, .94, .15, ROJO, q);
    for (let k = 0; k < 3; k++) cajaCarton(-1.2 + k * .6, 0, .9, .5, q); return q; }
  function mesaJunta(x, z, g, n = 6, c = 0xf4efe4) { const q = grupo(x, 0, z, 0, g); caja(2.6, .06, 1.2, c, 0, .72, 0, q, LS); [-1, 1].forEach((s2) => caja(.2, .72, .6, GRAF, s2 * .9, 0, 0, q, LS)); for (let i = 0; i < n / 2; i++) { const a = -.85 + i * .85; T.silla(a, .95, 0, 0x2b2d33, q); T.silla(a, -.95, Math.PI, 0x2b2d33, q); } return q; }
  function islaVacia(x, z, g, { tabique = ROJO, n = 4 } = {}) { const q = grupo(x, 0, z, 0, g); caja(3.3, .45, .05, tabique, 0, .74, 0, q, LS);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].slice(0, n).forEach(([sx, sz]) => { const ry = sz > 0 ? 0 : Math.PI; T.escritorio(sx * .82, sz * .42, ry, q); T.silla(sx * .82, sz * 1.2, ry, 0x2b2d33, q); });
    return q; }
  function tapete(x, z, w, d, c, g, borde) { caja(w, .012, d, c, x, .05, z, g, LS); caja(w + .12, .008, d + .12, tonoN(c, .85), x, .048, z, g, LS);
    if (borde != null) { [[w, .18, 0, -d / 2], [w, .18, 0, d / 2], [.18, d, -w / 2, 0], [.18, d, w / 2, 0]].forEach(([a, b, dx, dz]) => caja(a, .014, b, borde, x + dx, .052, z + dz, g, LS)); } }
  // Relleno de una estación (para que el pintado con IA no tenga huecos que inventar): archivero, librero, planta, sillas de visita y bote
  function rellenoEstacion(q, g, k = 0) {
    archivero(q.cx - q.w / 2 + .6, q.cz - q.d / 2 + .7, 0, g); T.librero(q.cx + q.w / 2 - 1.2, q.cz - q.d / 2 + .5, 0, g);
    T.planta(q.cx - q.w / 2 + .6, q.cz + q.d / 2 - .6, k % 2, 1.1, g); T.planta(q.cx + q.w / 2 - .6, q.cz + q.d / 2 - .6, (k + 1) % 2, .9, g);
    sillaSimple(q.cx - q.w / 2 + 1.4, q.cz + q.d / 2 - .7, Math.PI, 0x6b7f99, g); sillaSimple(q.cx - q.w / 2 + 2.1, q.cz + q.d / 2 - .7, Math.PI, 0x6b7f99, g);
    cil(.16, .14, .38, 0x55585e, q.cx + q.w / 2 - 1.2, 0, q.cz + q.d / 2 - .6, g);
  }
  function oficinaDashboard({ x = 0, z = 0, ry = 0, p = raiz } = {}) {
    const g = grupo(x, 0, z, ry, p), areas = [], puestos = [];
    const personaOrig = T.persona; T.persona = () => grupo(0, 0, 0, 0, g); // sin gente: la app pone a las personas reales
    const W = 46, D = 31, X0 = -W / 2, Z0 = -D / 2, PISO = 0xd9d2c4;
    caja(W + 1.2, .14, D + 1.2, 0xbdb5a6, 0, -.14, 0, g, LS); caja(W + 6, .12, 4.4, BANQ, 0, -.16, D / 2 + 2.8, g, LS);
    // muro perimetral cortado
    const MP = 0xe9e2d4, perim = (w, d, mx, mz) => { caja(w, 1.3, d, MP, mx, 0, mz, g, LS); caja(w + .02, .05, d + .02, 0x8d7f74, mx, 1.3, mz, g, LS); };
    perim(W, .25, 0, Z0); perim(.25, D, X0, 0); perim(.25, D, -X0, 0); perim(W / 2 - 3, .25, X0 + (W / 2 - 3) / 2, -Z0); perim(W / 2 - 3, .25, -X0 - (W / 2 - 3) / 2, -Z0);
    const area = (id, grupoMenu, titulo, paginas, x0, z0, x1, z1, { piso = true, tono = .2 } = {}) => {
      const c = mezcla(GRUPO_COLOR[grupoMenu] || GRUPO_COLOR.otro, PISO, tono);
      if (piso) caja(x1 - x0, .05, z1 - z0, c, (x0 + x1) / 2, 0, (z0 + z1) / 2, g, LS);
      areas.push({ id, grupo: grupoMenu, titulo, paginas, rect: [x0, z0, x1, z1] });
      return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
    };
    // ── fila del fondo (z −15.5 … −7): Dirección General, Sala de juntas, Interno, comedor, baños, bodega → CEDIS
    let a = area('direccionGeneral', 'direccionGeneral', 'Dirección General', ['estadoResultados'], X0, Z0, X0 + 8.5, -7, { piso: false });
    direccion({ x: a.cx, z: a.cz, w: a.w, d: a.d, p: g, vidrio: ['S', 'E'] }); pantallaPared(a.cx + 2.2, Z0 + .3, 0, g, 0x1e1f24, 2);
    puestos.push({ area: 'direccionGeneral', x: a.cx, z: a.cz - 2.7, ry: 0, sentado: true });
    a = area('salaJuntas', 'cabina', 'Sala de juntas', ['agenda'], X0 + 8.5, Z0, X0 + 17.5, -7, { piso: false });
    salaJuntas({ x: a.cx, z: a.cz, w: a.w, d: a.d, p: g, vidrio: ['S'] });
    a = area('interno', 'interno', 'Interno', ['telemetria', 'historialCambios', 'configuracion'], X0 + 17.5, Z0, X0 + 25.5, -7, { tono: .08 });
    muros(grupo(a.cx, 0, a.cz, 0, g), a.w, a.d, { vidrio: ['S'] }); servidores(a.cx - 2, Z0 + .8, 0, g, 3); pantallaPared(a.cx + 2.2, Z0 + .3, 0, g, 0x1e1f24, 2.2);
    T.escritorio(a.cx + 1.6, a.cz + .8, Math.PI, g); T.silla(a.cx + 1.6, a.cz + 1.6, Math.PI, 0x2b2d33, g); T.escritorio(a.cx - 1.4, a.cz + .8, Math.PI, g); T.silla(a.cx - 1.4, a.cz + 1.6, Math.PI, 0x2b2d33, g);
    puestos.push({ area: 'interno', x: a.cx + 1.6, z: a.cz + 1.5, ry: Math.PI, sentado: true }, { area: 'interno', x: a.cx - 1.4, z: a.cz + 1.5, ry: Math.PI, sentado: true });
    comedor({ x: X0 + 29.25, z: (Z0 - 7) / 2, w: 7.5, d: D / 2 - 7 + .5, p: g });
    banos({ x: X0 + 34.75, z: (Z0 - 7) / 2, w: 3.5, d: D / 2 - 7 + .5, p: g });
    a = area('tracking', 'clientesPropios', 'Tracking Pedidos', ['ordenesCompra'], X0 + 36.5, Z0, -X0, -7, { piso: false });
    bodegaChica({ x: a.cx, z: a.cz, w: a.w, d: a.d, p: g });
    caja(2.4, 2.6, .2, 0x77797f, -X0 - .2, 0, a.cz, g, { liso: true }); caja(2.2, 2.4, .05, 0xc9ced2, -X0 - .3, .05, a.cz, g, { liso: true, ry: Math.PI / 2 }); // puerta al CEDIS
    // ── Cabina (recepción) al frente a la izquierda
    a = area('cabina', 'cabina', 'Cabina', ['inicio'], X0, -7, X0 + 9, -Z0, { piso: false });
    recepcion({ x: a.cx, z: a.cz, w: a.w, d: a.d, p: g, abierto: ['N', 'E'] }); pantallaPared(a.cx, a.cz - a.d / 2 + .9, 0, g, 0x1e1f24, 3);
    puestos.push({ area: 'cabina', x: a.cx, z: a.cz - a.d / 2 + 2, ry: 0, sentado: false });
    { // sala de espera y la pantalla de las seis cifras de Cabina al centro de la recepción
      const zc = a.cz + 1.2; tapete(a.cx, zc, 5.6, 4.2, 0xc9b28c, g);
      sofa(a.cx - 2.2, zc, Math.PI / 2, 0x6b7f99, g, 2.6); sofa(a.cx + 2.2, zc, -Math.PI / 2, 0x6b7f99, g, 2.6); sofa(a.cx, zc + 1.8, Math.PI, 0x6b7f99, g, 2.6);
      caja(1.6, .4, .9, MADERA, a.cx, 0, zc, g, LS); caja(.4, .02, .3, 0xfdfbf6, a.cx - .3, .4, zc, g, LS); T.planta(a.cx + .5, zc, 1, .5, g).position.y = .4;
      const zt = a.cz - 3.2, t2 = grupo(a.cx, 0, zt, 0, g); caja(.3, 1.2, .3, GRAF, 0, 0, 0, t2, LS); caja(3.4, 2, .14, 0x1e1f24, 0, 1.1, 0, t2, LS);
      for (let k = 0; k < 6; k++) { const cx = -1.05 + (k % 3) * 1.05, cy = 1.25 + Math.floor(k / 3) * .9; caja(.95, .8, .01, 0x2a3442, cx, cy, .075, t2, LS); caja(.7, .18, .012, [0x3f8a33, 0x76b6dc, 0xe3a13a, ROJO, 0x3f8a33, 0x76b6dc][k], cx, cy + .45, .08, t2, LS); caja(.5, .1, .012, 0xf4f1ea, cx, cy + .2, .08, t2, LS); }
      [[a.cx - 3.6, a.cz + 6], [a.cx + 3.6, a.cz + 6], [a.cx - 3.6, a.cz - 1]].forEach(([px2, pz]) => T.planta(px2, pz, 0, 1.3, g));
    }
    // ── Dirección Comercial: piso abierto con una estación por sección
    area('direccionComercial', 'direccionComercial', 'Dirección Comercial', [], X0 + 9, -7, X0 + 31, -Z0, { tono: .05 });
    for (let i = X0 + 10; i < X0 + 31; i += 1) caja(.02, .01, D / 2 + 6.5, 0xc4bdb0, i, .1, (-7 - Z0) / 2 + 1.3, g, LS);
    const est = (id, titulo, pag, x0, z0, x1, z1, hacer, sillas = 0) => { const b = area(id, 'direccionComercial', titulo, [pag], x0, z0, x1, z1, { tono: .08 }); tapete(b.cx, b.cz, b.w - .6, b.d - .6, 0xc9c2b4, g, mezcla(GRUPO_COLOR.direccionComercial, 0x9a9284, .7)); hacer(b); if (id !== 'acteckPcs' && id !== 'inventarioGlobal') rellenoEstacion(b, g, x0 | 0); return b; };
    const islaCon = (b, tab) => { islaVacia(b.cx, b.cz + .6, g, { tabique: tab }); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => puestos.push({ area: b.id ?? null, x: b.cx + sx * .82, z: b.cz + .6 + sz * 1.12, ry: sz > 0 ? Math.PI : 0, sentado: true })); };
    let b;
    b = est('analisisClientes', 'Análisis por Cliente', 'analisisClientes', X0 + 9.5, -6.5, X0 + 16.5, -.5, (q) => { pizarron(q.cx, q.cz - 2.6, 0, g, { barras: [.9, .5, .3, .7, .45], colores: [ROJO, 0xff9500, 0x0ea5e9, 0x3f8a33, 0x7a4fa0] }); }); b.id = 'analisisClientes'; islaCon(b, 0x00a3b4);
    b = est('sellIn', 'Sell In', 'sellIn', X0 + 16.5, -6.5, X0 + 23.5, -.5, (q) => { pizarron(q.cx, q.cz - 2.6, 0, g, { barras: [.4, .55, .6, .75, .9], colores: [0x2f6db0], linea: true }); for (let k = 0; k < 4; k++) cajaCarton(q.cx + 2.6, k * .4, q.cz - 2.2 + (k % 2) * .1, .5, g); }); b.id = 'sellIn'; islaCon(b, 0x2f6db0);
    b = est('sellOut', 'Sell Out', 'sellOut', X0 + 23.5, -6.5, X0 + 30.5, -.5, (q) => { pizarron(q.cx, q.cz - 2.6, 0, g, { barras: [.6, .8, .5, .95, .7, .85], colores: [0x3f8a33, 0xe3a13a], ancho: 3.2 }); }); b.id = 'sellOut'; islaCon(b, 0x3f8a33);
    b = est('inventarioGlobal', 'Inventario', 'inventarioGlobal', X0 + 9.5, -.5, X0 + 16.5, 6.5, (q) => { const COL = [ROJO, 0x2b2b2e, 0x2f6db0, 0x7a8088, 0x3f8a33]; const llenar = (i, y, qq, aw) => { for (let j = 0; j < 4; j++) { const xx = -aw / 2 + aw / 4 * (j + .5), c = COL[(i + j) % 5]; if (i === 0) mochila(xx, y, 0, c, qq); else if (i === 1) audifonos(xx, y, 0, c, qq); else if (i === 2) teclado(xx, y, 0, c, qq); else bocina(xx, y, 0, c, qq); } }; [-2.1, 0, 2.1].forEach((dx) => anaquel(q.cx + dx, q.cz - 2.6, 0, g, { llenar })); caja(2.2, .9, 1, 0xf4f1ea, q.cx, 0, q.cz + 1, g, LS); caja(2.22, .1, 1.02, ROJO, q.cx, .8, q.cz + 1, g, LS); laptop(q.cx - .5, .9, q.cz + 1, 0, g); audifonos(q.cx + .4, .9, q.cz + 1, 0x2b2b2e, g); });
    puestos.push({ area: 'inventarioGlobal', x: b.cx + 1.4, z: b.cz + 1.9, ry: Math.PI, sentado: false });
    b = est('cobranzaGlobal', 'Cobranza', 'cobranzaGlobal', X0 + 16.5, -.5, X0 + 23.5, 6.5, (q) => { archivero(q.cx - 2.4, q.cz - 2.6, 0, g); archivero(q.cx - 1.8, q.cz - 2.6, 0, g); cajaFuerte(q.cx + 2.5, q.cz - 2.5, g); for (let k = 0; k < 5; k++) caja(.3, .02, .22, 0xfdfbf6, q.cx - .6 + k * .05, .79 + k * .02, q.cz + .3, g, LS); }); b.id = 'cobranzaGlobal'; islaCon(b, 0xe3a13a);
    b = est('forecastClientes', 'S&OP', 'forecastClientes', X0 + 23.5, -.5, X0 + 30.5, 6.5, (q) => { mesaRedonda(q.cx, q.cz + .5, g, .8); [0, 1, 2, 3, 4].forEach((j) => { const t = j * Math.PI * 2 / 5; sillaSimple(q.cx + Math.sin(t) * 1.25, q.cz + .5 + Math.cos(t) * 1.25, t + Math.PI, 0x2b2d33, g); }); pizarron(q.cx, q.cz - 2.6, 0, g, { barras: [.5, .55, .7, .6, .8, .75], colores: [0x7a4fa0, 0x76b6dc], linea: true, ancho: 3.2 }); });
    [0, 1, 2].forEach((j) => { const t = j * Math.PI * 2 / 5; puestos.push({ area: 'forecastClientes', x: b.cx + Math.sin(t) * 1.25, z: b.cz + .5 + Math.cos(t) * 1.25, ry: t + Math.PI, sentado: true }); });
    b = est('acteckPcs', 'Acteck PCs', 'acteckPcs', X0 + 9.5, 6.5, X0 + 19.5, 13.5, (q) => { bancoPC(q.cx - 1.6, q.cz - 1.2, 0, g); bancoPC(q.cx + 2.2, q.cz - 1.2, 0, g); for (let k = 0; k < 6; k++) cajaCarton(q.cx - 4 + (k % 3) * .6, (k > 2 ? .4 : 0), q.cz + 1.8, .55, g); });
    puestos.push({ area: 'acteckPcs', x: b.cx - 1.6, z: b.cz - .4, ry: Math.PI, sentado: false }, { area: 'acteckPcs', x: b.cx + 2.2, z: b.cz - .4, ry: Math.PI, sentado: false });
    // pasillo de entrada y plantas
    [X0 + 21, X0 + 25, X0 + 29].forEach((xx) => T.planta(xx, 10, 0, 1.3, g));
    // ── Clientes propios (derecha): un tablero por sección y las mesas de cada cliente con su color
    area('clientesPropios', 'clientesPropios', 'Clientes propios', [], X0 + 31, -7, -X0, -Z0, { tono: .04 });
    const ec = (id, titulo, pag, x0, z0, x1, z1, hacer) => { const q = area(id, 'clientesPropios', titulo, [pag], x0, z0, x1, z1, { tono: .06 }); tapete(q.cx, q.cz, q.w - .6, q.d - .6, 0xd2c6b0, g, mezcla(GRUPO_COLOR.clientesPropios, 0x9a9284, .7)); hacer(q); rellenoEstacion(q, g, x0 | 0); return q; };
    b = ec('pagos', 'Pagos', 'pagos', X0 + 31.5, -6.5, X0 + 38.5, -.5, (q) => { T.escritorio(q.cx, q.cz + .3, 0, g); T.silla(q.cx, q.cz + 1.1, 0, 0x2b2d33, g); caja(.3, .12, .2, GRAF, q.cx + .5, .77, q.cz + .3, g, LS); cajaFuerte(q.cx + 2.4, q.cz - 2.4, g); pantallaPared(q.cx - .8, q.cz - 2.8, 0, g, 0x1e1f24, 2.2); });
    puestos.push({ area: 'pagos', x: b.cx, z: b.cz + 1, ry: Math.PI, sentado: true });
    b = ec('propuestas', 'Propuestas', 'propuestas', X0 + 38.5, -6.5, -X0 - .5, -.5, (q) => { mesaJunta(q.cx, q.cz + .4, g, 4); for (let k = 0; k < 3; k++) caja(.3, .04, .22, [ROJO, 0x2f6db0, 0x3f8a33][k], q.cx - .7 + k * .7, .78, q.cz + .4, g, LS); pizarron(q.cx, q.cz - 2.6, 0, g, { barras: [.3, .5, .8], colores: [0x34c759] }); });
    [-1, 1].forEach((s2) => puestos.push({ area: 'propuestas', x: b.cx + s2 * .85, z: b.cz + 1.3, ry: Math.PI, sentado: true }));
    b = ec('estrategiaPrecios', 'Estrategia de Precios', 'estrategiaPrecios', X0 + 31.5, -.5, X0 + 38.5, 6.5, (q) => { pizarron(q.cx, q.cz - 2.6, 0, g, { barras: [.7, .5, .9, .4], colores: [0xe3a13a, ROJO] }); T.escritorio(q.cx, q.cz + .5, 0, g); T.silla(q.cx, q.cz + 1.3, 0, 0x2b2d33, g); for (let k = 0; k < 6; k++) caja(.16, .1, .02, 0xf2c23a, q.cx + 2.3, 1.2 + (k % 3) * .25, q.cz - 2.55 + Math.floor(k / 3) * .01, g, LS); });
    puestos.push({ area: 'estrategiaPrecios', x: b.cx, z: b.cz + 1.2, ry: Math.PI, sentado: true });
    b = ec('forecastReservas', 'Proyectos y forecast', 'forecastReservas', X0 + 38.5, -.5, -X0 - .5, 6.5, (q) => { mesaRedonda(q.cx, q.cz + .5, g, .7); caja(.9, .02, .6, 0xdfe7ee, q.cx, .76, q.cz + .5, g, LS); pizarron(q.cx, q.cz - 2.6, 0, g, { barras: [.35, .5, .62, .8, .9], colores: [0x34c759], linea: true }); });
    puestos.push({ area: 'forecastReservas', x: b.cx + 1, z: b.cz + 1.2, ry: Math.PI, sentado: false });
    // mesas por cliente (Digitalife, PCEL, Dicotech) con su color, hacia el frente
    [[ROJO, 'digitalife'], [0xff9500, 'pcel'], [0x0ea5e9, 'dicotech']].forEach(([c, k], i) => { const xx = X0 + 33.2 + i * 4.4; islaVacia(xx, 10.5, g, { tabique: c }); caja(.08, 2.2, .08, GRAF, xx + 1.8, 0, 9.2, g, LS); caja(.7, .45, .02, c, xx + 2.15, 1.7, 9.2, g, LS);
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => puestos.push({ area: 'clientesPropios', cliente: k, x: xx + sx * .82, z: 10.5 + sz * 1.12, ry: sz > 0 ? Math.PI : 0, sentado: true })); });
    // Axon de México: mostrador-tienda junto a la entrada
    a = area('axonMexico', 'axon', 'Axon de México', ['axonMexico'], X0 + 19.5, 6.5, X0 + 31, -Z0, { tono: .1 });
    caja(4, 1, .8, 0x2b2d33, a.cx, 0, a.cz + .8, g, LS); caja(4.02, .14, .82, 0xff9500, a.cx, .86, a.cz + .8, g, LS); [-1.5, 0, 1.5].forEach((dx, i) => { cil(.22, .22, 1, 0xf4f1ea, a.cx + dx, 0, a.cz - 1.5, g); audifonos(a.cx + dx, 1, a.cz - 1.5, [ROJO, 0x2b2b2e, 0x2f6db0][i], g); });
    puestos.push({ area: 'axonMexico', x: a.cx, z: a.cz + 1.5, ry: Math.PI, sentado: false });
    // entrada: tapete, letrero y plantas
    caja(5.5, .02, 1.6, 0x8a6a4a, 0, .05, -Z0 - 1, g, LS); caja(3.4, 1.1, .5, GRAF, -X0 - 6, 0, -Z0 + 2, g, LS); T.letrero('acteck.', 3, .8, -X0 - 6, .6, -Z0 + 2.26, 0, g, { fondo: '#e8513a', color: '#ffffff' });
    [-4, 4].forEach((dx) => T.planta(dx, -Z0 + 1.2, 0, 1.4, g));
    T.persona = personaOrig;
    return { g, areas, puestos };
  }
  return { oficinaDashboard, almacenActeck, tiendaDashboard, cuerpo, casaTeja, casaAzotea, casaAngosta, depto, local, torreOficina, torreCristal, frondoso, jacaranda, palma, pino, bosque, planta, calle, avenida, cebra, glorieta, lago, cancha, estacionamiento, microbus, taxi, manzana, recepcion, areaVentas, direccion, salaJuntas, comedor, banos, exhibicion, bodegaChica, oficinaActeck, personaMW, ATUENDOS, PEINADOS, POSES, vendedor, camionetaActeck, muestrario, exhibidorActeck, visitaTienda, tiendaCliente, GIROS, casaFracc, fraccionamiento, obraNegra, casaLadrillo, herreria, bugambilia, casaColonial, arcada, casaDosAguas, vecindad, lavadero, tendedero, condominio, unidadHab, calentadorSolar, parabolica, jaulaTendido, bodegaAzotea, escaleraMarina, azoteaCompleta, tiendaConveniencia, lona, refrescos, huacal, banquito, tienditaAbarrotes, puestoTacos, GIROS_TIANGUIS, puestoTianguis, tianguis, mercadoMunicipal, gasolinera, llanta, pilaLlantas, carrito, sombrilla, tallerMecanico, plazaComercial, supermercado, restauranteTerraza, motel, hastial, muroLamina, cortinaAnden, eolico, NAVES, naveIndustrial, naveDientes, cajaSeca, patioManiobras, basculaCamiones, tanqueElevado, celosia, aislador, torreAltaTension, cable, lineaAltaTension, transformador, subestacion, subestacionConLinea, silo, tolva, siloTolvas, concertina, bardaPerimetral, tarima, pilaTarimas, rolloCarton, tambo, contenedorBasura, patioMateriales, dosAguas, cupula, cruz, nino, escuela, iglesiaBarrio, catedral, torreta, ambulancia, patrulla, camionBomberos, hospital, estacionBomberos, estacionPolicia, cipres, tumba, panteon, kiosco, fuente, bancaHierro, farolPlaza, columpios, resbaladilla, subeBaja, aparatoGym, parque, plazaPrincipal, camastro, sillaSalvavidas, nadador, alberca, anillo, torreLuz, estadio, aro, canchaBasquet, canchaPadel, gradita, unidadDeportiva, luminaria, muroJersey, defensa, carrilesX, puenteVehicular, periferico, vagonLigero, trenLigero, vagonCarga, locomotora, viaTren, camionUrbano, parabus, estacionBRT, estacionamientoPisos, escaleraRecta, puentePeatonal, losa, casetaCobro, senal, tope, boyas, rejilla, bocaTormenta, cruceSenalizado, matojo, escombro, terrenoBaldio, mata, surcos, tractor, espantapajaros, sembradio, encino, eucalipto, bosqueEncinos, huizache, mezquite, nopal, agave, semidesierto, sauce, carrizo, rioCanal, presa, roca, cerro, maleta, camionForaneo, andenCentral, camionCarga, patioFletes, cono, camilla, ambulanciaMW, patrullaMW, atencionEmergencia, tubo, ruedaDelgada, conductor, bicicleta, motoMW, motocarro, repartoColonia, gruaTorre, retroexcavadora, obraConstruccion, plumaCruce, crucePaso, CONT, contenedorMar, tractoChasis, gruaRTG, straddleCarrier, patioContenedores, cascoBuque, castillo, chimenea, portacontenedores, granelero, remolcador, espuma, buquesPuerto, bita, defensaMuelle, cabo, escalerilla, muelle, muelleAtraque, faro, tetrapodo, rompeolas, bocanaPuerto, palapa, lancha, playa, bolsa, perro, carriola, peaton, paseoPeatones, trabajador, barreraObra, carritoAmbulante, ambulante, ambulantesObra };
}
