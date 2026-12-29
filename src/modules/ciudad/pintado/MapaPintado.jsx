// Vista «pintada» de la Ciudad (4.24 · 2026-12-07): el mismo método que Mini World (cámara a 45°, giro 36°, 4 px por
// metro, cuadros de 1024 sacados del 3D de Google y pintados con scripts/ciudad/pintar.py), con la información viva de
// Acteck encima. Tres niveles:
//   · México: contorno del país (sellout/mexico-estados.json), ciudades con tiendas, camiones del CEDIS a cada ciudad
//     y barcos cruzando el Pacífico hacia Manzanillo según su avance.
//   · Base (Los Belenes, Zapopan) y Manzanillo: la imagen pintada con zoom y arrastre; camiones por las calles reales,
//     barcos atracando, etiquetas tocables.
// Todo lo tocable abre la tarjeta de siempre (tarjetaDe en modelo.js) con onTag(tag, {x, y}).
import { useEffect, useMemo, useRef, useState } from 'react';
import MEXICO from '../../comercial/sellout/mexico-estados.json';
import { CIUDADES, aPx, nombreCiudad, tituloContenedor, plural, pesosCorto, cuotaRitmo, CAPA_TONOS, andenesHoy, faseAnden, entradaBase, faseVisita, faseAtraque, anguloEntre, faseDescarga, zonaPintadaDe, tarjetaDe, nombreTienda } from '../modelo';
import { ZONAS, puntoEnZona } from './zonas';
import { areasTocables, tagArea, sentarPersonas, almacenistas, genteTienda, tiendasRecorrido, AREAS_OFICINA, AREAS_CEDIS, AREAS_TIENDA, COLOR_GRUPO, NOMBRE_GRUPO } from './oficina';
import { AGENTES, ESTADOS, estadoDe, colorDe, colocarAgentes } from '../oficina/agentes';
import { armarGrafo, paseo, camino, nodoCercano, trazo, movil, alcanzables } from './calles';

// Calles reales de la zona (OSM, 4.28.55): grafo de autos y de peatones; null mientras carga o si falla (sin tráfico).
const cacheCalles = {};
function useCalles(url) {
  const [g, setG] = useState(() => cacheCalles[url] || null);
  useEffect(() => {
    if (!url || cacheCalles[url]) return undefined;
    let vivo = true;
    fetch(url).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d) return; cacheCalles[url] = { autos: armarGrafo(d), gente: armarGrafo(d, { peatonal: true }) }; if (vivo) setG(cacheCalles[url]); }).catch(() => {});
    return () => { vivo = false; };
  }, [url]);
  return g;
}

const PAPEL = { mar: '#5f8fa6', marClaro: '#7aa6ba', tierra: '#eadcb9', borde: '#b89c6c', texto: '#3a2f25', crema: 'rgba(255,253,248,.95)' };

// Punto a lo largo de una polilínea [[x,y], …] según t ∈ [0, 1), con el ángulo del tramo (para girar el vehículo).
function aLoLargo(ruta, t) {
  const tramos = []; let total = 0;
  for (let i = 1; i < ruta.length; i++) { const l = Math.hypot(ruta[i][0] - ruta[i - 1][0], ruta[i][1] - ruta[i - 1][1]); tramos.push(l); total += l; }
  let d = ((t % 1) + 1) % 1 * total;
  for (let i = 0; i < tramos.length; i++) {
    if (d <= tramos[i] || i === tramos.length - 1) {
      const f = tramos[i] ? d / tramos[i] : 0, [x0, y0] = ruta[i], [x1, y1] = ruta[i + 1];
      return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, ang: Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI };
    }
    d -= tramos[i];
  }
  return { x: ruta[0][0], y: ruta[0][1], ang: 0 };
}

function useReloj() {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf, ini = performance.now(), ult = 0;
    const paso = (now) => { if (document.hidden) { raf = requestAnimationFrame(paso); return; } if (now - ult > 50) { ult = now; setT((now - ini) / 1000); } raf = requestAnimationFrame(paso); };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, []);
  return t;
}

const Etiqueta = ({ children, onClick, tono, escala = 1, style }) => (
  <button type="button" onClick={onClick} style={{ position: 'absolute', transform: `translate(-50%, -100%) scale(${escala})`, transformOrigin: '50% 100%', border: tono ? `2px solid ${tono}` : 0, background: PAPEL.crema, color: PAPEL.texto, borderRadius: 999, padding: '5px 11px', font: '700 12.5px -apple-system, BlinkMacSystemFont, sans-serif', whiteSpace: 'nowrap', boxShadow: '0 3px 12px rgba(0,0,0,.25)', cursor: 'pointer', zIndex: 5000, ...style }}>{children}</button>
);

// Sprites estilo pixel (crispEdges): vistos desde arriba, girados según la calle. Unidades del SVG = pixeles de la
// imagen pintada (4 px por metro): un tráiler ≈ 64 × 12, un carro ≈ 18 × 9, un portacontenedores ≈ 180 × 34.
const sprite = (x, y, ang, w, h) => ({ position: 'absolute', left: x, top: y, width: w, height: h, transform: `translate(-50%, -50%) rotate(${ang}deg)`, filter: 'drop-shadow(2px 3px 0 rgba(40,30,20,.35))', overflow: 'visible' });
const COLORES_CONT =['#d8432c', '#2f6db0', '#e3a13a', '#3f8a33', '#7a4fa0', '#e9e2d4'];
// ── Piezas 3D del catálogo (4.28.56 · 2026-12-08): Fernando eligió «1.6×, 8 direcciones» en lugar de los pixeles planos.
// Atlas public/ciudad/sprites/ (kit3d/sprites.html → pintado/atlas_sprites.py, con la paleta del mapa). Cada pieza tiene
// 8 rumbos con la cámara del mapa; se elige el más parecido a la dirección en pantalla. La gente trae 2 zancadas (_a/_b).
const ESCALA_PIEZA = 4 * 1.6; // pixeles de la imagen pintada por metro (4) × 1.6
// ángulo en pantalla (grados, y hacia abajo) de cada rumbo k·45° con la cámara 45°/36°
const RUMBOS_PANT = Array.from({ length: 8 }, (_, k) => {
  const a = k * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a), AZ = 36 * Math.PI / 180, S = Math.SQRT1_2;
  return Math.atan2(-(dx * S * Math.sin(AZ) - dz * S * Math.cos(AZ)), dx * Math.cos(AZ) + dz * Math.sin(AZ)) * 180 / Math.PI;
});
export function rumboDe(ang) {
  let mejor = 0, m = Infinity;
  RUMBOS_PANT.forEach((r, k) => { const d = Math.abs(((ang - r) % 360 + 540) % 360 - 180); if (d < m) { m = d; mejor = k; } });
  return mejor;
}
const atlasCache = {};
function useAtlas(nombre = 'sprites') {
  const [a, setA] = useState(atlasCache[nombre] || null);
  useEffect(() => {
    if (atlasCache[nombre]) return undefined;
    let vivo = true;
    fetch(`/ciudad/sprites/${nombre}.json`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d) return; atlasCache[nombre] = { ...d, src: `/ciudad/sprites/${nombre}.webp` }; if (vivo) setA(atlasCache[nombre]); }).catch(() => {});
    return () => { vivo = false; };
  }, [nombre]);
  return a;
}
// tipo: 'trailer' | 'torton' | 'camioneta' | 'micro' | 'taxi' | 'coche0'…'coche7' | 'acteck0'… | 'almacen0'… | 'vendedor0'… | 'calle0'…
function Pieza({ atlas, tipo, x, y, ang = 0, paso, titulo, onClick, op = 1, pxm = ESCALA_PIEZA, rumbo, sentado }) {
  if (!atlas) return null;
  const k = Number.isInteger(rumbo) ? ((rumbo % 8) + 8) % 8 : rumboDe(ang), f = atlas.f[`${tipo}_${k}${sentado ? '_s' : paso == null ? '' : paso % 2 ? '_b' : '_a'}`] || atlas.f[`${tipo}_${k}_a`];
  if (!f) return null;
  const e = pxm / atlas.m, [fx, fy, w, h, ax, ay] = f;
  return <div title={titulo} onClick={onClick} style={{ position: 'absolute', left: x - ax * e, top: y - ay * e, width: w * e, height: h * e, opacity: op, zIndex: Math.round(y), cursor: onClick ? 'pointer' : 'default', pointerEvents: onClick ? 'auto' : 'none', backgroundImage: `url(${atlas.src})`, backgroundPosition: `${-fx * e}px ${-fy * e}px`, backgroundSize: `${2048 * e}px auto`, backgroundRepeat: 'no-repeat', filter: 'drop-shadow(2px 3px 1px rgba(40,30,20,.35))' }} />;
}
const COCHES_TIPO = ['coche0', 'coche1', 'coche2', 'coche3', 'coche4', 'coche5', 'coche6', 'coche7', 'taxi', 'coche1', 'micro', 'coche3'];
const GENTE_TIPO = ['calle0', 'calle1', 'acteck0', 'calle2', 'calle3', 'vendedor0', 'calle4', 'calle5', 'almacen0', 'calle6', 'acteck1', 'calle7', 'calle8', 'vendedor1'];


// ── Visor de imagen pintada con zoom y arrastre (como Mini World) ────────────────────────────────────────────────────
// Botones grandes + / − (celular e iPad, 4.28.50): 44 px, abajo a la izquierda; no arrastran la vista.
const esTactil = () => { try { return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches; } catch { return false; } };
function BotonesZoom({ onZoom }) {
  const b = { width: 44, height: 44, border: 0, borderRadius: 22, background: PAPEL.crema, color: PAPEL.texto, font: '700 22px -apple-system, sans-serif', boxShadow: '0 2px 10px rgba(0,0,0,.2)', cursor: 'pointer', touchAction: 'manipulation' };
  const para = (e) => e.stopPropagation();
  return <div onPointerDown={para} onDoubleClick={para} style={{ position: 'absolute', left: 12, bottom: 28, zIndex: 3, display: 'flex', flexDirection: 'column', gap: 8 }}>
    <button type="button" aria-label="Acercar" title="Acercar" style={b} onClick={() => onZoom(1.6)}>+</button>
    <button type="button" aria-label="Alejar" title="Alejar" style={b} onClick={() => onZoom(1 / 1.6)}>−</button>
  </div>;
}

function Visor({ zona, children }) {
  const caja = useRef(null);
  const [vista, setVista] = useState(null); // { x, y, z }: traslación en px de pantalla y zoom
  const arrastre = useRef(null); const punteros = useRef(new Map()); const movido = useRef(false); const actual = useRef(null);
  actual.current = vista;
  useEffect(() => {
    const el = caja.current; if (!el) return;
    const width = el.offsetWidth, height = el.offsetHeight;
    const z = Math.max(width / zona.ancho, height / zona.alto) * (zona.acerca || 1.6);
    const [fx, fy] = zona.inicio;
    setVista(limitar({ z, x: width / 2 - fx * z, y: height / 2 - fy * z })); // sin franja vacía en la orilla
  }, [zona]);
  const limitar = (v) => {
    const el = caja.current; if (!el) return v;
    const width = el.offsetWidth, height = el.offsetHeight;
    const zMin = Math.max(width / zona.ancho, height / zona.alto), z = Math.min(Math.max(v.z, zMin), 1.1);
    return { z, x: Math.min(0, Math.max(width - zona.ancho * z, v.x)), y: Math.min(0, Math.max(height - zona.alto * z, v.y)) };
  };
  const rueda = (e) => {
    if (zona.ruedaPagina && !e.ctrlKey && !e.metaKey) return; // pestaña Oficina: la rueda baja la página; el pellizco (ctrlKey) sí acerca
    e.preventDefault(); const r = caja.current.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    setVista((v) => { const z2 = v.z * Math.exp(-e.deltaY * 0.0015); return limitar({ z: z2, x: px - (px - v.x) * z2 / v.z, y: py - (py - v.y) * z2 / v.z }); });
  };
  useEffect(() => { const el = caja.current; el?.addEventListener('wheel', rueda, { passive: false }); return () => el?.removeEventListener('wheel', rueda); });
  useEffect(() => { const f = () => setVista((v) => v && limitar(v)); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }); // sin franja vacía al agrandar la ventana
  // Zoom ×f alrededor de un punto de la pantalla (doble toque, botones + / −)
  const zoomEn = (px, py, f) => setVista((v) => { if (!v) return v; const g = limitar({ ...v, z: v.z * f }).z / v.z; return limitar({ z: v.z * g, x: px - (px - v.x) * g, y: py - (py - v.y) * g }); });
  const centro = (f) => { const el = caja.current; if (el) zoomEn(el.offsetWidth / 2, el.offsetHeight / 2, f); };
  const abajo = (e) => { punteros.current.set(e.pointerId, [e.clientX, e.clientY]); arrastre.current = { x: e.clientX, y: e.clientY, v: actual.current, d: null }; if (punteros.current.size === 1) movido.current = false; };
  const mover = (e) => {
    if (!punteros.current.has(e.pointerId) || !arrastre.current) return;
    punteros.current.set(e.pointerId, [e.clientX, e.clientY]);
    const ps = [...punteros.current.values()];
    if (Math.hypot(e.clientX - arrastre.current.x, e.clientY - arrastre.current.y) > 6) movido.current = true;
    if (ps.length === 2) { // pellizco
      movido.current = true;
      const d = Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]), cx = (ps[0][0] + ps[1][0]) / 2, cy = (ps[0][1] + ps[1][1]) / 2;
      if (!arrastre.current.d) { arrastre.current.d = d; arrastre.current.v = actual.current; return; }
      const r = caja.current.getBoundingClientRect(), v0 = arrastre.current.v, z2 = limitar({ ...v0, z: v0.z * d / arrastre.current.d }).z; // zoom ya topado: sin topar, la vista se corría al llegar al límite
      setVista(limitar({ z: z2, x: (cx - r.left) - ((cx - r.left) - v0.x) * z2 / v0.z, y: (cy - r.top) - ((cy - r.top) - v0.y) * z2 / v0.z }));
      return;
    }
    if (!movido.current) return;
    const v0 = arrastre.current.v; setVista(limitar({ ...v0, x: v0.x + e.clientX - arrastre.current.x, y: v0.y + e.clientY - arrastre.current.y }));
  };
  // Al soltar un dedo del pellizco, el que queda sigue arrastrando desde donde está (antes la vista brincaba)
  const arriba = (e) => {
    punteros.current.delete(e.pointerId);
    const resto = [...punteros.current.values()];
    arrastre.current = resto.length ? { x: resto[0][0], y: resto[0][1], v: actual.current, d: null } : null;
  };
  return (
    <div ref={caja} onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba} onPointerCancel={arriba}
      onClickCapture={(e) => { if (movido.current) { e.stopPropagation(); e.preventDefault(); movido.current = false; } }}
      onDoubleClick={(e) => { const r = caja.current.getBoundingClientRect(); zoomEn(e.clientX - r.left, e.clientY - r.top, 2); }}
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none', cursor: 'grab', background: zona.fondo }}>
      {vista && <div style={{ position: 'absolute', left: 0, top: 0, width: zona.ancho, height: zona.alto, transformOrigin: '0 0', transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.z})` }}>
        <img src={zona.imagen} alt={zona.nombre} draggable={false} style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none', imageRendering: 'pixelated' }} />
        {children(vista.z)}
      </div>}
      <BotonesZoom onZoom={centro} />
    </div>
  );
}

// ── Sombras de nubes: manchas suaves que cruzan despacio el mapa y las zonas (muy sutiles, no tapan nada) ─────────
const SOMBRAS = [[0, 12, 46, 1.1], [55, 48, 60, .8], [25, 70, 40, 1.3], [85, 22, 52, .95], [-30, 88, 58, .7]]; // x0 %, y %, ancho %, velocidad
function SombrasNubes({ t }) {
  const quieto = sinMovimiento();
  return <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 1 }}>
    {SOMBRAS.map(([x0, y, w, v], i) => { const x = ((x0 + (quieto ? 0 : t * v) + 60) % 180) - 60; return <div key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y + Math.sin(t * .05 + i) * 2}%`, width: `${w}%`, aspectRatio: '2.2 / 1', transform: 'translate(-50%, -50%)', borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 50%, rgba(20,40,34,.2) 0%, rgba(20,40,34,.12) 40%, rgba(20,40,34,0) 70%)', filter: 'blur(10px)' }} />; })}
  </div>;
}

// ── Nubes de entrada (como Mini World): se abren hacia los lados al entrar a un nivel ────────────────────────────────
function Nubes() {
  const [abiertas, setAbiertas] = useState(false);
  useEffect(() => { const k = setTimeout(() => setAbiertas(true), 120); return () => clearTimeout(k); }, []);
  const nubes = [[-8, 10, 55, -1], [30, -6, 60, -1], [62, 8, 58, 1], [-4, 52, 62, -1], [40, 40, 70, 1], [70, 58, 60, 1], [10, 78, 64, -1], [55, 82, 66, 1]];
  return <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 3 }}>
    {nubes.map(([x, y, w, dir], i) => <div key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${w}%`, aspectRatio: '2 / 1', borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 55%, rgba(255,255,255,.98) 0%, rgba(255,255,255,.92) 38%, rgba(255,255,255,0) 70%)', filter: 'blur(6px)', transform: abiertas ? `translate(${dir * 75}%, ${(i % 3 - 1) * 20}%) scale(1.25)` : 'none', opacity: abiertas ? 0 : 1, transition: `transform 1.7s cubic-bezier(.32,.72,0,1) ${i * 40}ms, opacity 1.5s ease ${300 + i * 40}ms` }} />)}
  </div>;
}

// ── Nivel México (estilo Mini World: verde pintado con manchas, costa de arena, mar turquesa, fichas de ciudad) ─────
const Casitas = ({ x, y, n = 3, techo = "#c0502e" }) => <g shapeRendering="crispEdges">{[[-4, 1], [0, -2.5], [4, 1]].slice(0, n).map(([dx, dy], i) => <g key={i} transform={`translate(${x + dx} ${y + dy})`}><rect x="-1.8" y="-1.2" width="3.6" height="3" fill="#f1e6cf" /><path d="M-2.3 -1.1 L0 -3.2 L2.3 -1.1 Z" fill={techo} /></g>)}</g>;

// Mini edificio de la ficha según la actividad de la ciudad (4.28.43): 'oficina' (5+ tiendas activas: torre y local),
// 'bodega' (le va un camión del CEDIS), 'tienda' (alguna tienda activa: local con toldo) o casitas (sin actividad).
const MiniEdificio = ({ x, y, tipo }) => {
  if (tipo === 'casitas') return <Casitas x={x} y={y + 1.5} n={1} techo="#9c8f7a" />;
  const tienda = (dx, dy) => <g transform={`translate(${x + dx} ${y + dy})`}><rect x="-3.4" y="-1.6" width="6.8" height="3.8" fill="#f1e6cf" /><path d="M-3.9 -1.6 L3.9 -1.6 L3.3 -3.4 L-3.3 -3.4 Z" fill="#d8432c" /><path d="M-1.6 -1.6 L-1.2 -3.4 L0.4 -3.4 L0 -1.6 Z M1.6 -1.6 L2 -3.4 L3.3 -3.4 L3.9 -1.6 Z" fill="#f4f1ea" /><rect x="-0.9" y="0" width="1.8" height="2.2" fill="#5a4a3a" /></g>;
  if (tipo === 'tienda') return <g shapeRendering="crispEdges">{tienda(0, 1.2)}</g>;
  if (tipo === 'bodega') return <g shapeRendering="crispEdges"><g transform={`translate(${x} ${y + 1.4})`}><rect x="-5" y="-2" width="10" height="4.4" fill="#d8d3c8" /><path d="M-5.6 -2 L0 -4.6 L5.6 -2 Z" fill="#9aa0a6" /><rect x="-3.6" y="-0.4" width="2.6" height="2.8" fill="#6b6f78" /><rect x="1" y="-0.4" width="2.6" height="2.8" fill="#6b6f78" /></g></g>;
  return <g shapeRendering="crispEdges"><g transform={`translate(${x - 2.2} ${y + 2.6})`}><rect x="-2.3" y="-9" width="4.6" height="9.6" fill="#8fb4cf" />{[-7.6, -5.6, -3.6, -1.6].map((wy) => <rect key={wy} x="-1.8" y={wy} width="3.6" height="1" fill="#3b5b7b" />)}<rect x="-2.6" y="-9.6" width="5.2" height="0.8" fill="#f4f1ea" /></g>{tienda(3, 1.4)}</g>;
};
const colorTono = (t) => `#${(CAPA_TONOS[t] ?? CAPA_TONOS.gris).toString(16).padStart(6, '0')}`;

function Mexico({ modelo, t, onTag, irZona, irTienda }) {
  const [hover, setHover] = useState(null); const [busca, setBusca] = useState('');
  const p = (c) => { const k = CIUDADES[c]; return k ? aPx(k.lon, k.lat) : null; };
  const gdl = p('GUADALAJARA'), mzo = p('MANZANILLO');
  const ciudades = (modelo?.distritos || []).filter((d) => CIUDADES[d.ciudad] && d.ciudad !== 'GUADALAJARA' && d.ciudad !== 'MANZANILLO');
  const rutas = useMemo(() => {
    const vistas = new Set();
    return (modelo?.camiones || []).filter((c) => CIUDADES[c.ciudad] && c.ciudad !== 'GUADALAJARA' && !vistas.has(c.ciudad) && vistas.add(c.ciudad)).slice(0, 14);
  }, [modelo]);
  const conCamion = useMemo(() => new Set((modelo?.camiones || []).map((c) => c.ciudad)), [modelo]);
  // Zoom y arrastre (rueda, pellizco, doble clic): 1× a 5×, siempre con el país dentro del cuadro; arrastrar no abre fichas
  const caja = useRef(null); const [vista, setVista] = useState({ x: 0, y: 0, z: 1 });
  const ptr = useRef(new Map()); const arr = useRef(null); const movido = useRef(false);
  const limitar = (v) => { const el = caja.current; if (!el) return v; const W = el.offsetWidth, H = el.offsetHeight, z = Math.min(Math.max(v.z, 1), 5); return { z, x: Math.min(0, Math.max(W - W * z, v.x)), y: Math.min(0, Math.max(H - H * z, v.y)) }; };
  const zoomEn = (px, py, f) => setVista((v) => { const z2 = Math.min(Math.max(v.z * f, 1), 5); return limitar({ z: z2, x: px - (px - v.x) * z2 / v.z, y: py - (py - v.y) * z2 / v.z }); });
  const local = (e) => { const r = caja.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  useEffect(() => {
    const el = caja.current; if (!el) return undefined;
    const rueda = (e) => { e.preventDefault(); zoomEn(...local(e), Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener('wheel', rueda, { passive: false }); return () => el.removeEventListener('wheel', rueda);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const abajo = (e) => { ptr.current.set(e.pointerId, [e.clientX, e.clientY]); arr.current = { x: e.clientX, y: e.clientY, v: vista, d: null }; movido.current = false; };
  const mover = (e) => {
    if (!ptr.current.has(e.pointerId) || !arr.current) return;
    ptr.current.set(e.pointerId, [e.clientX, e.clientY]); const ps = [...ptr.current.values()];
    if (ps.length === 2) { // pellizco
      const d = Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]); movido.current = true;
      if (!arr.current.d) { arr.current.d = d; arr.current.v = vista; return; }
      const [cx, cy] = local({ clientX: (ps[0][0] + ps[1][0]) / 2, clientY: (ps[0][1] + ps[1][1]) / 2 }), v0 = arr.current.v, z2 = Math.min(Math.max(v0.z * d / arr.current.d, 1), 5);
      setVista(limitar({ z: z2, x: cx - (cx - v0.x) * z2 / v0.z, y: cy - (cy - v0.y) * z2 / v0.z })); return;
    }
    const dx = e.clientX - arr.current.x, dy = e.clientY - arr.current.y; if (Math.hypot(dx, dy) > 5) movido.current = true;
    if (movido.current) { const v0 = arr.current.v; setVista(limitar({ ...v0, x: v0.x + dx, y: v0.y + dy })); }
  };
  const arriba = (e) => { ptr.current.delete(e.pointerId); const resto = [...ptr.current.values()]; arr.current = resto.length ? { x: resto[0][0], y: resto[0][1], v: vista, d: null } : null; };
  const origenMar = aPx(-121, 14.5), angMar = Math.atan2(mzo.Y - origenMar.Y, mzo.X - origenMar.X) * 180 / Math.PI;
  const barcos = (modelo?.puerto?.barcos || []).slice(0, 8);
  const tocar = (tag) => (e) => { e.stopPropagation(); onTag(tag, { x: e.clientX, y: e.clientY }); };
  const resultados = busca.trim().length < 2 ? [] : [{ ciudad: 'ACTECK', zona: 'acteck', nombre: 'Acteck · Guadalajara' }, { ciudad: 'MANZANILLO', zona: 'manzanillo', nombre: 'Manzanillo' }, ...ciudades.map((d) => ({ ciudad: d.ciudad, nombre: nombreCiudad(d.ciudad) }))]
    .filter((r) => r.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(busca.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''))).slice(0, 6);
  const elegir = (r, e) => { setBusca(''); if (r.zona) irZona(r.zona, e); else onTag({ tipo: 'ciudad', ciudad: r.ciudad, titulo: r.nombre }, e ? { x: e.clientX, y: e.clientY } : null); };
  const etiquetaHover = hover && (() => { const w = hover.texto.length * 5.6 + 22; return <g pointerEvents="none" transform={`translate(${hover.x - w / 2} ${hover.y - 28})`}><rect width={w} height="17" rx="5" fill="#fbf7e6" stroke="#cfc496" /><circle cx="9" cy="8.5" r="2.6" fill="#2f5d47" /><text x="16" y="12.2" fontSize="9.5" fontWeight="600" fill="#2b3a2c">{hover.texto}</text></g>; })();
  return <>
    <div ref={caja} onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba} onPointerCancel={arriba} onClickCapture={(e) => { if (movido.current) { e.stopPropagation(); e.preventDefault(); movido.current = false; } }}
      onDoubleClick={(e) => zoomEn(...local(e), 2)} style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 40%, #6fb7b2 0%, #4f9ca3 45%, #2f7486 100%)', perspective: '1400px', overflow: 'hidden', touchAction: 'none', cursor: vista.z > 1 ? 'grab' : 'default' }}>
      <div style={{ position: 'absolute', inset: 0, perspective: '1400px', transformOrigin: '0 0', transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.z})` }}>
      <svg viewBox="-10 0 1020 640" preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: '-4% -2% -2%', width: '104%', height: '106%', transform: 'rotateX(20deg)', transformOrigin: '50% 70%' }} role="img" aria-label="Mapa de México con ciudades, camiones y barcos de Acteck" onMouseLeave={() => setHover(null)}>
        <defs>
          <filter id="mxHalo" x="-10%" y="-10%" width="120%" height="120%">
            <feMorphology in="SourceAlpha" operator="dilate" radius="16" result="g1" /><feGaussianBlur in="g1" stdDeviation="10" result="g2" />
            <feFlood floodColor="#a6e0cf" floodOpacity=".55" /><feComposite in2="g2" operator="in" result="agua" />
            <feMorphology in="SourceAlpha" operator="dilate" radius="3.2" result="a1" /><feGaussianBlur in="a1" stdDeviation="1.4" result="a2" />
            <feFlood floodColor="#efdfae" /><feComposite in2="a2" operator="in" result="arena" />
            <feMerge><feMergeNode in="agua" /><feMergeNode in="arena" /></feMerge>
          </filter>
          <filter id="mxManchas" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="7" result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 .32  0 0 0 0 .52  0 0 0 0 .22  0 0 0 2.6 -1.25" result="verde" />
            <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="n2" />
            <feColorMatrix in="n2" type="matrix" values="0 0 0 0 .78  0 0 0 0 .62  0 0 0 0 .38  0 0 0 3 -1.75" result="tierra" />
            <feMerge result="m"><feMergeNode in="tierra" /><feMergeNode in="verde" /></feMerge>
            <feComposite in="m" in2="SourceAlpha" operator="in" />
          </filter>
          {[['acteck', ZONAS.acteck.miniatura], ['manzanillo', ZONAS.manzanillo.miniatura]].map(([k, src]) => <pattern key={k} id={`fx-${k}`} patternUnits="objectBoundingBox" width="1" height="1"><image href={src} width="34" height="34" preserveAspectRatio="xMidYMid slice" /></pattern>)}
        </defs>
        <g filter="url(#mxHalo)">{MEXICO.estados.map((e) => <path key={e.nombre} d={e.d} fill="#000" />)}</g>
        <g>{MEXICO.estados.map((e) => <path key={e.nombre} d={e.d} fill="#8db560" stroke="#86ad59" strokeWidth=".6" />)}</g>
        <g filter="url(#mxManchas)" opacity=".75">{MEXICO.estados.map((e) => <path key={e.nombre} d={e.d} fill="#000" />)}</g>
        {/* Barcos cruzando el Pacífico hacia Manzanillo */}
        {barcos.map((b, i) => {
          const prog = Math.min(Math.max(Number(b.progreso) || 0, 0), 1), off = (i - barcos.length / 2) * 7;
          const x = origenMar.X + (mzo.X - origenMar.X) * prog, y = origenMar.Y + off + (mzo.Y - origenMar.Y - off) * prog + Math.sin(t * 1.3 + i) * 1.1;
          return <g key={b.id || i} onClick={tocar({ tipo: 'barco', id: b.id, titulo: tituloContenedor(b.id), barco: b })} onMouseEnter={() => setHover({ x, y, texto: tituloContenedor(b.id) })} style={{ cursor: 'pointer' }}>
            <path d={`M${origenMar.X} ${origenMar.Y + off} L${mzo.X} ${mzo.Y}`} stroke="#e9f7f2" strokeOpacity=".5" strokeDasharray="2 4" fill="none" />
            <g transform={`translate(${x} ${y}) rotate(${angMar})`}><path d="M-8 -2.6 L6 -2.6 L9 0 L6 2.6 L-8 2.6 Z" fill="#33414f" /><rect x="-6" y="-1.6" width="3" height="3.2" fill="#c8462c" /><rect x="-2.5" y="-1.6" width="3" height="3.2" fill="#2f6db0" /><rect x="1" y="-1.6" width="3" height="3.2" fill="#e3a13a" /></g>
          </g>;
        })}
        {/* Camiones del CEDIS a cada ciudad */}
        {rutas.map((c, i) => {
          const q = p(c.ciudad), f = ((t * 0.05 + i * 0.17) % 1), x = gdl.X + (q.X - gdl.X) * f, y = gdl.Y + (q.Y - gdl.Y) * f, ang = Math.atan2(q.Y - gdl.Y, q.X - gdl.X) * 180 / Math.PI;
          return <g key={c.folio || i} onClick={tocar({ tipo: 'camion', folio: c.folio })} onMouseEnter={() => setHover({ x, y, texto: `Camión a ${nombreCiudad(c.ciudad)}` })} style={{ cursor: 'pointer' }}>
            <path d={`M${gdl.X} ${gdl.Y} L${q.X} ${q.Y}`} stroke="#f3e7c4" strokeOpacity=".7" strokeWidth="1.1" strokeDasharray="1 2.5" fill="none" />
            <g transform={`translate(${x} ${y}) rotate(${ang})`}><rect x="-4" y="-1.7" width="5.5" height="3.4" rx=".6" fill="#f4f1ea" stroke="#9b917f" strokeWidth=".3" /><rect x="1.8" y="-1.5" width="2.4" height="3" rx=".5" fill="#c8462c" /></g>
          </g>;
        })}
        {/* Fichas de ciudad: todas del mismo tamaño (actividad, no tamaño del cliente) */}
        {ciudades.map((d) => {
          const q = p(d.ciudad), activas = (d.tiendas || []).filter((x) => x.vendioMes || x.vendio).length;
          // anillo de cuota: la misma cuenta que la capa «Cuota» (tiendas sin las de reparto); si falla, la ficha sale sin anillo
          let cq = null; try { cq = cuotaRitmo(modelo, (d.tiendas || []).filter((x) => !x.reparto).map((x) => x.cuenta)); } catch { cq = null; }
          const tipo = activas >= 5 ? 'oficina' : conCamion.has(d.ciudad) ? 'bodega' : activas ? 'tienda' : 'casitas';
          const texto = `${nombreCiudad(d.ciudad)}${activas ? ` · ${plural(activas, 'tienda activa', 'tiendas activas')}` : ''}${cq ? ` · cuota ${cq.pct} %` : ''}`;
          // con tiendas: entra a su tienda por dentro (la tarjeta de la ciudad queda en el letrero de la tienda)
          const abrir = tocar({ tipo: 'ciudad', ciudad: d.ciudad, titulo: nombreCiudad(d.ciudad) });
          return <g key={d.ciudad} onClick={(e) => { if (irTienda && (d.tiendas || []).length) { e.stopPropagation(); irTienda(d.ciudad, e); } else abrir(e); }} onMouseEnter={() => setHover({ x: q.X, y: q.Y, texto })} style={{ cursor: 'pointer' }}>
            <ellipse cx={q.X} cy={q.Y + 1.5} rx="9.5" ry="8" fill="rgba(40,60,30,.25)" />
            {cq && <circle cx={q.X} cy={q.Y} r="10.9" fill="none" stroke={colorTono(cq.tono)} strokeWidth="2.2" />}
            <circle cx={q.X} cy={q.Y} r="9" fill={activas ? '#c9d36a' : '#b7c48d'} stroke="#f4f0cf" strokeWidth="1.3" />
            <MiniEdificio x={q.X} y={q.Y} tipo={tipo} />
          </g>;
        })}
        {/* Fichas especiales: base y puerto, con su propia imagen pintada */}
        {[['acteck', gdl, 'Acteck · Guadalajara (base)'], ['manzanillo', mzo, 'Manzanillo · puerto']].map(([z, q, txt]) => (
          <g key={z} onClick={(e) => { e.stopPropagation(); irZona(z, e); }} onMouseEnter={() => setHover({ x: q.X, y: q.Y - 6, texto: txt })} style={{ cursor: 'pointer' }}>
            <ellipse cx={q.X} cy={q.Y + 2.5} rx="17.5" ry="15" fill="rgba(40,60,30,.3)" />
            <circle cx={q.X} cy={q.Y} r="17" fill={`url(#fx-${z})`} stroke="#fff" strokeWidth="2.2" />
            <circle cx={q.X} cy={q.Y} r="19.2" fill="none" stroke="#c8462c" strokeWidth="1.4" />
          </g>
        ))}
        {etiquetaHover}
      </svg>
      </div>
    </div>
    {vista.z > 1.01 && <button type="button" onClick={() => setVista({ x: 0, y: 0, z: 1 })} style={{ position: 'absolute', right: 12, bottom: 30, zIndex: 2, border: 0, borderRadius: 999, padding: '7px 13px', font: '600 12.5px -apple-system, sans-serif', cursor: 'pointer', background: PAPEL.crema, color: PAPEL.texto, boxShadow: '0 2px 10px rgba(0,0,0,.18)' }}>Ver todo México</button>}
    <div style={{ position: 'absolute', left: 14, bottom: 16, width: 'min(320px, 70%)', zIndex: 2 }}>
      {resultados.length > 0 && <div style={{ marginBottom: 6, background: 'rgba(251,247,230,.97)', borderRadius: 14, padding: 4, boxShadow: '0 6px 24px rgba(0,0,0,.2)' }}>
        {resultados.map((r) => <button key={r.ciudad} type="button" onClick={(e) => elegir(r, e)} style={{ display: 'block', width: '100%', textAlign: 'left', border: 0, background: 'transparent', padding: '7px 10px', borderRadius: 10, font: '600 13px -apple-system, sans-serif', color: '#2b3a2c', cursor: 'pointer' }}>{r.nombre}</button>)}
      </div>}
      <input value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && resultados[0]) elegir(resultados[0]); }} placeholder="Busca tu ciudad" aria-label="Buscar ciudad" style={{ width: '100%', boxSizing: 'border-box', border: '1px solid rgba(255,255,255,.6)', borderRadius: 999, padding: '12px 18px', font: '500 14px -apple-system, sans-serif', color: '#1f3b3a', background: 'rgba(214,240,232,.82)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', boxShadow: '0 6px 24px rgba(0,0,0,.18)', outline: 'none' }} />
    </div>
  </>;
}

// ── Zonas pintadas ───────────────────────────────────────────────────────────────────────────────────────────────────
function ZonaActeck({ modelo, t, onTag, irZona }) {
  const z = ZONAS.acteck;
  // Andenes: facturas de hoy; si la cuenta falla, la base sigue sin andenes
  const anden = useMemo(() => { try { return andenesHoy(modelo); } catch { return { andenes: [], resto: 0, total: 0 }; } }, [modelo]);
  const enAnden = new Set(anden.andenes.map((c) => c.folio));
  const camiones = (modelo?.camiones || []).filter((c) => !enAnden.has(c?.folio)).slice(0, 6);
  const tocar = (tag) => (e) => { e.stopPropagation(); onTag(tag, { x: e.clientX, y: e.clientY }); };
  const ac = puntoEnZona(z, z.lat, z.lon);
  const ent = entradaBase(); // guardia y visitas según la hora
  const ra = z.anguloAnden * Math.PI / 180, dir = [Math.cos(ra), Math.sin(ra)], hacia = [-Math.sin(ra), Math.cos(ra)]; // a lo largo de la avenida / hacia la nave
  const calles = useCalles(z.calles), atlas = useAtlas();
  // Recorridos fijos por semilla (no cambian entre cuadros): carros, salidas de camión CEDIS → Periférico y gente
  const trafico = useMemo(() => {
    if (!calles) return { carros: [], salidas: [], gente: [] };
    const { autos, gente } = calles;
    const carros = Array.from({ length: 26 }, (_, i) => {
      const ruta = paseo(autos, 11 + i * 7, { pasos: 70, clases: i % 3 === 0 ? [0, 1, 2] : undefined });
      const auto = ruta.some(([, c]) => c === 0);
      return { tr: trazo(autos, ruta, { extra: auto ? (i % 2) * 12 : 0 }), v: auto ? 90 : 38 + (i % 4) * 6, tipo: COCHES_TIPO[i % COCHES_TIPO.length] };
    }).filter((c) => c.tr);
    const [ax, ay] = z.andenes[0], ini = nodoCercano(autos, ax, ay);
    const salidas = [];
    if (ini >= 0) {
      // salidas por la autopista: los nodos alcanzables donde termina (orilla del mapa), uno a cada lado
      const autopista = alcanzables(autos, ini, (i) => !autos.ady[i].length && autos.n[i] && autos.ady.some((a) => a.some((e) => e.a === i && e.c === 0)));
      const lejos = [...autopista].sort((p, q) => autos.n[q][0] - autos.n[p][0]).slice(0, 1).concat([...autopista].sort((p, q) => autos.n[p][0] - autos.n[q][0]).slice(0, 1));
      for (const fin of lejos) { const cm = camino(autos, ini, fin), tr = cm.length > 1 && trazo(autos, cm); if (tr) salidas.push(tr); }
    }
    const pers = Array.from({ length: 40 }, (_, i) => ({ tr: trazo(gente, paseo(gente, 300 + i * 13, { pasos: 30 }), { banqueta: true, lado: i % 2 ? 1 : -1 }), v: 5 + (i % 3) * 1.5 })).filter((p) => p.tr);
    return { carros, salidas, gente: pers };
  }, [calles, z]);
  return <Visor zona={z}>{(zoom) => <>
    {/* Carros por su carril (por la derecha) en las calles reales; los de la autopista, más rápidos */}
    {trafico.carros.map((c, i) => { const q = movil(c.tr, t, c.v, i / trafico.carros.length); return q && <Pieza key={i} atlas={atlas} tipo={c.tipo} x={q.x} y={q.y} ang={q.ang} op={q.op} />; })}
    {/* Camiones de Acteck: salen del CEDIS por la calle y toman el Periférico */}
    {camiones.map((c, i) => { const tr = trafico.salidas[i % Math.max(1, trafico.salidas.length)], q = movil(tr, t, 34, i / Math.max(1, camiones.length)); return q && <Pieza key={c.folio || i} atlas={atlas} tipo={i % 3 === 1 ? 'torton' : 'trailer'} x={q.x} y={q.y} ang={q.ang} op={q.op} titulo={c.cliente} onClick={tocar({ tipo: 'camion', folio: c.folio })} />; })}
    {/* Andenes del CEDIS: cada factura de hoy llega por la avenida, carga con su montacargas y sale */}
    {anden.andenes.map((c) => {
      const [sx, sy] = z.andenes[c.anden], fa = faseAnden(t, c.anden), d = fa.estado === 'llega' ? -((1 - fa.f) ** 2) * 260 : fa.estado === 'sale' ? fa.f ** 2 * 260 : 0;
      const op = fa.estado === 'llega' ? Math.min(1, fa.f * 3) : fa.estado === 'sale' ? Math.min(1, (1 - fa.f) * 3) : 1;
      const ida = fa.estado === 'carga' ? (Math.sin(fa.f * Math.PI * 8) + 1) / 2 : 0, mk = 14 + ida * 26; // montacargas: de la caja a la nave y de regreso
      const titulo = `Andén ${c.anden + 1} · ${c.cliente || 'factura'}${c.ciudad ? ` → ${nombreCiudad(c.ciudad)}` : ''}`;
      return <div key={c.folio} style={{ opacity: op }}>
        <Pieza atlas={atlas} tipo="trailer" x={sx + dir[0] * d} y={sy + dir[1] * d} ang={z.anguloAnden} titulo={titulo} onClick={tocar({ tipo: 'camion', folio: c.folio })} />
        {fa.estado === 'carga' && <Pieza atlas={atlas} tipo="montacargas" x={sx - dir[0] * 10 + hacia[0] * mk} y={sy - dir[1] * 10 + hacia[1] * mk} ang={Math.sin(fa.f * Math.PI * 8) < 0 ? z.anguloAnden - 90 : z.anguloAnden + 90} titulo="Montacargas cargando" />}
      </div>;
    })}
    {/* Peatones por las banquetas (de los dos lados) y andadores */}
    {trafico.gente.map((p, i) => { const q = movil(p.tr, t, p.v, i / trafico.gente.length); return q && <Pieza key={`p${i}`} atlas={atlas} tipo={GENTE_TIPO[i % GENTE_TIPO.length]} x={q.x} y={q.y} ang={q.ang} op={q.op} paso={Math.floor(t * 3 + i)} />; })}
    {/* Entrada de la oficina: caseta con guardia (de noche con lámpara) y, en horario, visitas que llegan, se registran y entran */}
    {(() => {
      const cx = ac.x + hacia[0] * 22 + dir[0] * 24, cy = ac.y + hacia[1] * 22 + dir[1] * 24, frente = [ac.x + hacia[0] * 40 + dir[0] * 14, ac.y + hacia[1] * 40 + dir[1] * 14];
      const vigila = tocar({ tipo: 'oficina', titulo: 'Oficina Acteck' });
      return <>
        <Pieza atlas={atlas} tipo="caseta" x={cx} y={cy} ang={z.anguloAnden} titulo="Caseta de vigilancia" />
        {ent.noche && <div style={{ position: 'absolute', left: cx + hacia[0] * 14, top: cy + hacia[1] * 14 - 10, width: 26, height: 26, transform: 'translate(-50%, -50%)', borderRadius: '50%', background: 'radial-gradient(rgba(255,226,140,.55), rgba(255,226,140,0) 70%)', pointerEvents: 'none' }} />}
        <Pieza atlas={atlas} tipo="calle3" x={cx + hacia[0] * 14 + Math.sin(t * 0.4) * 1.5} y={cy + hacia[1] * 14} ang={z.anguloAnden + 90} paso={Math.floor(t * 0.7) % 5 === 0 ? 1 : 0} titulo={ent.noche ? 'Guardia · turno de noche' : 'Guardia · entrada de la oficina'} onClick={vigila} />
        {Array.from({ length: ent.visitas }, (_, i) => {
          const fv = faseVisita(t, i), ini = [frente[0] - dir[0] * 190, frente[1] - dir[1] * 190];
          const [px, py] = fv.estado === 'camina' ? [ini[0] + (frente[0] - ini[0]) * fv.f, ini[1] + (frente[1] - ini[1]) * fv.f] : fv.estado === 'registra' ? frente : [frente[0] + (ac.x - frente[0]) * fv.f, frente[1] + (ac.y - frente[1]) * fv.f];
          const op = fv.estado === 'camina' ? Math.min(1, fv.f * 4) : fv.estado === 'entra' ? Math.min(1, (1 - fv.f) * 3) : 1;
          return <Pieza key={`v${i}`} atlas={atlas} tipo={['vendedor0', 'calle5'][i % 2]} x={px - dir[0] * i * 9} y={py - dir[1] * i * 9} ang={fv.estado === 'camina' ? z.anguloAnden : z.anguloAnden + 90} op={op} paso={fv.estado === 'registra' ? 0 : Math.floor(t * 3 + i)} titulo={fv.estado === 'registra' ? 'Visita · registrándose con el guardia' : 'Visita a Acteck'} onClick={vigila} />;
        })}
      </>;
    })()}
    {/* El equipo de hoy, afuera de la oficina: nombre al pasar el mouse, toca para abrir la oficina */}
    {(modelo?.oficina?.personas || []).slice(0, 14).map((pe, i) => <Pieza key={pe.nombre || i} atlas={atlas} tipo={['acteck0', 'acteck1', 'acteck2', 'vendedor0', 'almacen0'][i % 5]} x={ac.x - 70 + (i % 7) * 16 + Math.sin(t * 0.6 + i) * 2} y={ac.y - 40 + Math.floor(i / 7) * 18} ang={90 + (i % 3) * 30} paso={Math.floor(t * 1.5 + i) % 4 === 0 ? 1 : 0} titulo={pe.nombre} onClick={tocar({ tipo: 'oficina', titulo: 'Oficina Acteck' })} />)}
    <div style={{ position: 'absolute', left: ac.x - 40, top: ac.y - 150 }}><Etiqueta escala={1 / zoom} onClick={(e) => { e.stopPropagation(); if (irZona) irZona('oficina', e); else tocar({ tipo: 'oficina', titulo: 'Oficina Acteck' })(e); }}>acteck. · Oficina · Entrar ›</Etiqueta></div>
    <div style={{ position: 'absolute', left: ac.x + 140, top: ac.y - 40 }}><Etiqueta escala={1 / zoom} onClick={(e) => { e.stopPropagation(); if (irZona) irZona('cedis', e); else tocar({ tipo: 'cedis', titulo: 'CEDIS' })(e); }}>CEDIS · {pesosCorto(modelo?.cedis?.valor)} · Entrar ›</Etiqueta></div>
    {anden.total > 0 && <div style={{ position: 'absolute', left: z.andenes[0][0] - 30, top: z.andenes[0][1] + 70 }}><Etiqueta escala={1 / zoom} tono="#2f5d47" onClick={tocar({ tipo: 'cedis', titulo: 'CEDIS' })}>🚚 Andenes · {plural(anden.total, 'factura de hoy', 'facturas de hoy')}{anden.resto ? ` (${anden.resto} en fila)` : ''}</Etiqueta></div>}
    {modelo?.ocDetenidas > 0 &&<div style={{ position: 'absolute', left: ac.x + 140, top: ac.y - 110 }}><Etiqueta escala={1 / zoom} tono="#e3a13a" onClick={tocar({ tipo: 'cedis', titulo: 'CEDIS' })}>⚠ {plural(modelo.ocDetenidas, 'OC detenida', 'OCs detenidas')}</Etiqueta></div>}
  </>}</Visor>;
}

// ── Oficina Acteck por dentro = el dashboard hecho lugar (Etapa 11 · 2026-12-08) ────────────────────────────────────
// Cada área es una sección del menú: letrero con su nombre y un punto de color (mismo semáforo de su tarjeta), al
// pasar el mouse se marca el área y al tocarla abre su tarjeta con «Abrir en el dashboard». Las personas reales van en
// los escritorios de su área (sentarPersonas); en reunión, en la sala de juntas; de viaje, su lugar dice «✈ de viaje».
const cacheInterior = {};
const TONO_PUNTO = { rojo: '#d0453a', ambar: '#e39a2c', verde: '#3f9a52' };
const PERSONA_ROL = { direccion: 'acteck1', finanzas: 'acteck2', comercial: 'acteck0' };
const rumboRy = (ry) => Math.round(ry / (Math.PI / 4)); // ry del 3D (escritorio) → rumbo del sprite
// `agentes` (sólo en la oficina) se sientan en los escritorios libres de su área; `elegida` = área marcada desde el panel.
const ZONA_CON_PANEL = { ...ZONAS.oficina, acerca: 1, ruedaPagina: true, inicio: [1080, 957] }; // pestaña Oficina: el edificio completo de entrada
function ZonaOficina({ modelo, t, onTag, cual = 'oficina', tienda = null, agentes = AGENTES, onAgente, elegida = null, conPanel = false }) {
  const z = conPanel ? ZONA_CON_PANEL : ZONAS[cual], atlas = useAtlas('gente'), defs = cual === 'cedis' ? AREAS_CEDIS : cual === 'tienda' ? AREAS_TIENDA : AREAS_OFICINA;
  const [datos, setDatos] = useState(cacheInterior[cual] || null);
  const [sobre, setSobre] = useState(null);
  useEffect(() => {
    if (cacheInterior[cual]) { setDatos(cacheInterior[cual]); return undefined; }
    let vivo = true;
    fetch(z.datos).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d) return; cacheInterior[cual] = d; if (vivo) setDatos(d); }).catch(() => {});
    return () => { vivo = false; };
  }, [z.datos, cual]);
  const areas = useMemo(() => areasTocables(datos, defs), [datos, defs]);
  const estados = useMemo(() => Object.fromEntries(areas.map((a) => { try { return [a.id, tarjetaDe(tagArea(a, defs, tienda), modelo)?.estado || null]; } catch { return [a.id, null]; } })), [areas, modelo, tienda]);
  const gente = useMemo(() => { try { return cual === 'cedis' ? almacenistas(datos) : cual === 'tienda' ? genteTienda(datos) : sentarPersonas(modelo?.oficina?.personas, datos); } catch { return []; } }, [modelo, datos, cual]);
  const enPuesto = useMemo(() => { try { return cual === 'oficina' ? colocarAgentes(agentes, datos, gente) : []; } catch { return []; } }, [agentes, datos, gente, cual]);
  const tocar = (a) => (e) => { e.stopPropagation(); onTag(tagArea(a, defs, tienda), { x: e.clientX, y: e.clientY }); };
  return <Visor zona={z}>{(zoom) => <>
    <svg width={z.ancho} height={z.alto} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', zIndex: 1 }}>
      {areas.map((a) => { const c = COLOR_GRUPO[a.grupo] || '#2f5d47', on = sobre === a.id || elegida === a.id; return <polygon key={a.id} points={a.poligono.map((p) => p.join(',')).join(' ')}
        fill={on ? `${c}2e` : 'rgba(0,0,0,0)'} stroke={on ? c : 'rgba(0,0,0,0)'} strokeWidth={3 / zoom} strokeLinejoin="round"
        onPointerEnter={() => setSobre(a.id)} onPointerLeave={() => setSobre((s) => (s === a.id ? null : s))} onClick={tocar(a)} style={{ cursor: 'pointer' }}><title>{`${a.titulo} · ${NOMBRE_GRUPO[a.grupo] || ''}`}</title></polygon>; })}
    </svg>
    {gente.map(({ persona, x, y, estado }, i) => estado === 'viaje'
      ? <div key={persona.id || i} title={`${persona.nombre} · de viaje`} style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${1 / zoom})`, transformOrigin: '50% 100%', zIndex: 4000, background: PAPEL.crema, borderRadius: 999, padding: '2px 7px', font: '600 11px -apple-system, sans-serif', color: PAPEL.texto, boxShadow: '0 1px 5px rgba(0,0,0,.2)', pointerEvents: 'none', whiteSpace: 'nowrap' }}>✈ {persona.nombre?.split(' ')[0] || 'De viaje'}</div>
      : <Pieza key={persona.id || i} atlas={atlas} tipo={gente[i].tipo || PERSONA_ROL[persona.rol] || 'acteck0'} x={x} y={y} ang={estado === 'reunion' ? 180 + i * 50 : 60} sentado={gente[i].sentado && estado !== 'reunion'} rumbo={gente[i].sentado && gente[i].ry != null && estado !== 'reunion' ? rumboRy(gente[i].ry) : undefined} paso={Math.floor(t * 0.6 + i) % 6 === 0 ? 1 : 0} pxm={(datos?.pxm || 40) * 1.15} titulo={`${persona.nombre}${estado === 'reunion' ? ' · en reunión' : ''}`} onClick={(e) => { e.stopPropagation(); onTag(cual === 'cedis' ? { tipo: 'cedis', titulo: 'CEDIS', pagina: 'inventarioGlobal' } : { tipo: 'oficina', titulo: 'Cabina', sub: persona.nombre, pagina: 'inicio' }, { x: e.clientX, y: e.clientY }); }} />)}
    {/* Agentes: misma gente de la oficina, con aro y letrero del color de su estado para distinguirlos de las personas */}
    {enPuesto.map(({ agente, x, y, sentado, ry }, i) => { const e = { ...ESTADOS[estadoDe(agente)], color: colorDe(agente) }, tocarA = (ev) => { ev.stopPropagation(); if (onAgente) onAgente(agente); else onTag({ tipo: 'area', area: agente.area, titulo: agente.nombre, sub: `Agente · ${e.texto}${agente.tarea ? ` · ${agente.tarea}` : ''}`, pagina: agente.seccion?.pagina || AREAS_OFICINA[agente.area]?.pagina }, { x: ev.clientX, y: ev.clientY }); };
      return <div key={`ag${agente.id}`}>
        <div style={{ position: 'absolute', left: x, top: y, width: 62, height: 32, transform: 'translate(-50%, -50%)', borderRadius: '50%', border: `4px solid ${e.color}`, background: `${e.color}33`, pointerEvents: 'none', zIndex: 2 }} />
        {agente.muneco ? <img src={`/ciudad/agentes/${agente.muneco}.webp`} alt="" draggable={false} title={`${agente.nombre} · ${e.texto}`} onClick={tocarA} style={{ position: 'absolute', left: x, top: y, height: 115 * Math.min(1.35, Math.max(1, 0.6 / zoom)), width: 'auto', maxWidth: 'none', transform: 'translate(-50%, -79.4%)', zIndex: Math.round(y), cursor: 'pointer' }} />
          : <Pieza atlas={atlas} tipo={`acteck${i % 3}`} x={x} y={y} ang={60} sentado={sentado} rumbo={sentado && ry != null ? rumboRy(ry) : undefined} paso={0} pxm={(datos?.pxm || 40) * 1.15} titulo={`${agente.nombre} · ${e.texto}`} onClick={tocarA} />}
        <button type="button" onClick={tocarA} title={agente.tarea || e.texto} style={{ position: 'absolute', left: x, top: y + 20, transform: `translate(-50%, 0) scale(${Math.min(2.2, 1 / zoom)})`, transformOrigin: '50% 0', zIndex: 5001, border: 0, borderRadius: 999, padding: '3px 9px', background: e.color, color: '#fff', font: '700 11px -apple-system, BlinkMacSystemFont, sans-serif', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(0,0,0,.28)', cursor: 'pointer' }}>{agente.nombre}</button>
      </div>; })}
    {/* montacargas por los pasillos (rutas del render 3D) */}
    {(datos?.rutas || []).map((ru, i) => { if (!Array.isArray(ru) || ru.length < 2) return null; const q = aLoLargo(ru, t * 0.012 + i * 0.27); return <Pieza key={`m${i}`} atlas={atlas} tipo="montacargas" x={q.x} y={q.y} ang={q.ang} pxm={(datos?.pxm || 30) * 1.1} titulo="Montacargas" />; })}
    {areas.map((a) => { const c = COLOR_GRUPO[a.grupo] || '#2f5d47', est = estados[a.id], [x, y] = a.etiqueta;
      return <button key={`e${a.id}`} type="button" onClick={tocar(a)} onPointerEnter={() => setSobre(a.id)} onPointerLeave={() => setSobre((s) => (s === a.id ? null : s))}
        style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${Math.min(2.2, 1 / zoom)})`, transformOrigin: '50% 100%', zIndex: 5000, display: 'flex', alignItems: 'center', gap: 6, border: 0, borderLeft: `4px solid ${c}`, borderRadius: 10, padding: '5px 10px 5px 8px', background: sobre === a.id || elegida === a.id ? '#fff' : PAPEL.crema, color: PAPEL.texto, font: '700 12.5px -apple-system, BlinkMacSystemFont, sans-serif', whiteSpace: 'nowrap', boxShadow: sobre === a.id ? `0 4px 16px ${c}66` : '0 3px 10px rgba(0,0,0,.22)', cursor: 'pointer' }}>
        {est && <i style={{ width: 8, height: 8, borderRadius: 4, background: TONO_PUNTO[est] || '#c9bfa6', flex: 'none' }} />}{a.titulo}</button>; })}
    {!datos && <div style={{ position: 'absolute', left: z.ancho / 2, top: z.alto / 2, transform: 'translate(-50%, -50%)', background: PAPEL.crema, borderRadius: 12, padding: '10px 14px', font: '600 14px -apple-system, sans-serif', color: PAPEL.texto }}>{cual === 'cedis' ? 'Abriendo el CEDIS…' : cual === 'tienda' ? 'Abriendo la tienda…' : 'Abriendo la oficina…'}</div>}
  </>}</Visor>;
}

// La misma oficina de la Ciudad, sola: la usa la pestaña Oficina (oficina/Oficina.jsx) al lado de su panel de control.
export function OficinaPorDentro(props) {
  const t = useReloj();
  return <ZonaOficina {...props} t={t} conPanel />;
}

function ZonaManzanillo({ modelo, t, onTag }) {
  const z = ZONAS.manzanillo, atlasBarcos = useAtlas('barcos');
  const barcos = (modelo?.puerto?.barcos || []).slice(0, 6), tarimas = modelo?.puerto?.tarimas || [];
  const atlas = useAtlas();
  const tocar = (tag) => (e) => { e.stopPropagation(); onTag(tag, { x: e.clientX, y: e.clientY }); };
  // 5b (5.0.19): tractocamiones por los carriles reales de la terminal (vías `service` de OpenStreetMap, grafo.py --servicio).
  // Recorridos fijos por semilla; si el grafo no carga, el puerto se dibuja sin ellos.
  const calles = useCalles(z.calles);
  const tractos = useMemo(() => {
    if (!calles) return [];
    const { autos } = calles;
    return Array.from({ length: 10 }, (_, i) => ({ tr: trazo(autos, paseo(autos, 5 + i * 7, { pasos: 60 })), v: 30 + (i % 3) * 6 })).filter((c) => c.tr);
  }, [calles]);
  return <Visor zona={z}>{(zoom) => <>
    {/* Tractocamiones de la terminal, por sus carriles */}
    {tractos.map((c, i) => { const q = movil(c.tr, t, c.v, i / tractos.length); return q && <Pieza key={`tc${i}`} atlas={atlas} tipo="trailer" x={q.x} y={q.y} ang={q.ang} op={q.op} titulo="Tractocamión de la terminal" />; })}
    {/* Barcos: entre más avanzado su viaje, más cerca de su muelle */}
    {(() => {
      // Los más avanzados atracan, cada uno en su muelle; el resto espera fondeado en la bahía (sin encimarse).
      const orden = barcos.map((b, i) => ({ b, i, prog: Math.min(Math.max(Number(b.progreso) || 0, 0), 1) })).sort((x, y) => y.prog - x.prog);
      let mu = 0, fo = 0;
      const atracan = orden.filter((o) => o.prog >= 0.75).length, ultimo = Math.min(atracan, z.muelles.length) - 1; // el último en atracar repite su llegada
      const fa = faseAtraque(t), [ex, ey] = z.entradaMar;
      return orden.map(({ b, i, prog }) => {
        let x, y, ang = z.anguloMuelle, estela = null;
        if (prog >= 0.75 && mu < z.muelles.length) {
          const k = mu, [mx, my] = z.muelles[mu++];
          [x, y] = [mx, my];
          if (k === ultimo && fa.estado !== 'atracado') { // llega desde la bocana frenando, deja estela y gira hacia el muelle
            const rumbo = Math.atan2(my - ey, mx - ex) * 180 / Math.PI, en = (f) => 1 - (1 - f) ** 2;
            if (fa.estado === 'navega') {
              const q = en(fa.f); x = ex + (mx - ex) * q; y = ey + (my - ey) * q; ang = rumbo;
              estela = Array.from({ length: 6 }, (_, j) => { const qj = en(Math.max(0, fa.f - (j + 1) * 0.035)); return { x: ex + (mx - ex) * qj, y: ey + (my - ey) * qj, o: (1 - fa.f * 0.7) * (0.5 - j * 0.07), r: 30 + j * 14 }; });
            } else ang = anguloEntre(rumbo, z.anguloMuelle, fa.f);
          }
        } else { const [fx, fy] = z.fondeo[fo++ % z.fondeo.length]; x = fx; y = fy + Math.sin(t * 0.7 + i) * 4; }
        return <div key={b.id || i}>
          {estela && estela.map((e, j) => <div key={j} style={{ position: 'absolute', left: e.x, top: e.y, width: e.r * 2, height: e.r, transform: `translate(-50%, -50%) rotate(${ang}deg)`, borderRadius: '50%', border: '3px solid rgba(255,255,255,.9)', opacity: Math.max(0, e.o), pointerEvents: 'none' }} />)}
          <Pieza atlas={atlasBarcos} tipo="barco" x={x} y={y} ang={ang} pxm={4 * 1.2} titulo={tituloContenedor(b.id)} onClick={tocar({ tipo: 'barco', id: b.id, titulo: tituloContenedor(b.id), barco: b })} />
        </div>;
      });
    })()}
    {/* Descarga: con un barco atracado, la grúa baja contenedores de Acteck al muelle y un tractocamión los lleva a su pila */}
    {barcos.some((b) => Number(b.progreso) >= 0.75) && tarimas.slice(0, 2).map((tm, i) => {
      const ra = z.anguloMuelle * Math.PI / 180, tierra = [Math.sin(ra), -Math.cos(ra)]; // normal del muelle hacia tierra
      const [mx, my] = z.muelles[0], q0 = [mx + tierra[0] * 70 + Math.cos(ra) * (i ? 40 : -40), my + tierra[1] * 70 + Math.sin(ra) * (i ? 40 : -40)];
      const pila = [z.patio[0] - 90 + (i % 4) * 60, z.patio[1] + 70 + Math.floor(i / 4) * 34], fd = faseDescarga(t, i), color = COLORES_CONT[(i * 2) % COLORES_CONT.length];
      const rumbo = Math.atan2(pila[1] - q0[1], pila[0] - q0[0]) * 180 / Math.PI, en = (f) => (1 - Math.cos(f * Math.PI)) / 2;
      const [cx, cy] = fd.estado === 'baja' ? q0 : fd.estado === 'lleva' ? [q0[0] + (pila[0] - q0[0]) * en(fd.f), q0[1] + (pila[1] - q0[1]) * en(fd.f)] : pila;
      const titulo = `${tituloContenedor(tm.id)} · ${fd.estado === 'baja' ? 'bajando del barco' : fd.estado === 'lleva' ? 'rumbo al patio' : 'en su pila'}`;
      const caja = fd.estado === 'baja' ? [mx + (q0[0] - mx) * fd.f, my + (q0[1] - my) * fd.f - Math.sin(fd.f * Math.PI) * 40] : null; // colgando de la grúa
      return <div key={`d${tm.id || i}`} style={{ opacity: fd.estado === 'deja' ? Math.min(1, (1 - fd.f) * 2) : 1 }}>
        <Pieza atlas={atlas} tipo="trailer" x={cx} y={cy} ang={fd.estado === 'baja' ? z.anguloMuelle + 90 : rumbo} titulo={titulo} onClick={tocar({ tipo: 'barco', id: tm.id, titulo: tituloContenedor(tm.id) })} />
        {caja && <div style={{ position: 'absolute', left: caja[0], top: caja[1], width: 34, height: 12, background: color, borderTop: '2px solid rgba(255,255,255,.4)', transform: `translate(-50%, -50%) rotate(${z.anguloMuelle + 90}deg)`, boxShadow: '3px 6px 0 rgba(20,30,40,.3)', pointerEvents: 'none' }} />}
      </div>;
    })}
    {Array.from({ length: 8 }, (_, i) => <Pieza key={`w${i}`} atlas={atlas} tipo={i % 2 ? 'almacen1' : 'almacen0'} x={z.patio[0] - 120 + (i % 4) * 70 + Math.sin(t * 0.5 + i) * 10} y={z.patio[1] + 150 + Math.floor(i / 4) * 40} ang={Math.cos(t * 0.5 + i) > 0 ? 0 : 180} paso={Math.floor(t * 3 + i)} />)}
    {tarimas.slice(0, 8).map((tm, i) => <Pieza key={tm.id || i} atlas={atlasBarcos} tipo={`pila${i % 4}`} x={z.patio[0] - 90 + (i % 4) * 60} y={z.patio[1] + 70 + Math.floor(i / 4) * 34} ang={z.anguloMuelle} pxm={4 * 1.3} titulo={tituloContenedor(tm.id)} onClick={tocar({ tipo: 'barco', id: tm.id, titulo: tituloContenedor(tm.id) })} />)}
    <div style={{ position: 'absolute', left: z.patio[0], top: z.patio[1] }}><Etiqueta escala={1 / zoom} onClick={tocar({ tipo: 'puerto', titulo: 'Puerto de Manzanillo' })}>Acteck en el puerto · {plural(tarimas.length, 'contenedor descargando', 'contenedores descargando')}</Etiqueta></div>
    {barcos[0] && <div style={{ position: 'absolute', left: z.entradaMar[0] - 200, top: z.entradaMar[1] - 120 }}><Etiqueta escala={1 / zoom} tono="#2f6db0" onClick={tocar({ tipo: 'puerto', titulo: 'Puerto de Manzanillo' })}>🚢 {plural(barcos.length, 'barco en camino', 'barcos en camino')}</Etiqueta></div>}
  </>}</Visor>;
}

// Transición entre niveles: al entrar se acerca hacia la ficha tocada y se cubre de nubes; el nivel nuevo llega
// desde un poco más cerca. Al volver a México la zona se aleja y el mapa llega acercado a la ficha y se abre.
const SALIDA_MS = 420;
const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Panel «Acteck hoy» dentro de la vista pintada (4.28.49): las mismas misiones del día de la Ciudad 3D (misionesDelDia);
// «Ir» lleva a la zona pintada (zonaPintadaDe) y abre la tarjeta. Plegable; si no hay misiones no estorba.
function PanelHoy({ misiones, onIr }) {
  const [abierto, setAbierto] = useState(true);
  const lista = Array.isArray(misiones) ? misiones : [];
  const punto = (n) => (n === 'rojo' ? '#d0453a' : n === 'ambar' ? '#e39a2c' : '#c9bfa6');
  return (
    <div style={{ position: 'absolute', right: 10, bottom: 28, zIndex: 2, width: 'min(290px, calc(100% - 80px))', maxHeight: '48%', display: 'flex', flexDirection: 'column', background: PAPEL.crema, borderRadius: 14, boxShadow: '0 4px 18px rgba(0,0,0,.22)', font: '12.5px -apple-system, sans-serif', color: PAPEL.texto, overflow: 'hidden' }}>
      <button type="button" onClick={() => setAbierto((a) => !a)} title={abierto ? 'Plegar' : 'Ver las misiones del día'} style={{ border: 0, background: 'transparent', padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', font: '700 10.5px -apple-system, sans-serif', letterSpacing: '.08em', textTransform: 'uppercase', color: '#2f5d47' }}>
        <span style={{ flex: 1, textAlign: 'left' }}>Acteck hoy{lista.length ? ` · ${lista.length}` : ''}</span><span aria-hidden>{abierto ? '▾' : '▸'}</span>
      </button>
      {abierto && <div style={{ overflowY: 'auto', padding: '0 12px 8px' }}>
        {lista.length ? lista.map((mi, i) => (
          <div key={mi.id || i} style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '5px 0', borderTop: i ? '1px solid #e6dcc4' : 0, opacity: mi.hecha ? .55 : 1 }}>
            <i style={{ width: 7, height: 7, borderRadius: 4, flex: 'none', background: punto(mi.nivel) }} />
            <span style={{ flex: 1 }}>{mi.icono ? `${mi.icono} ` : ''}{mi.texto}</span>
            {(mi.ir || mi.tarjeta) && <button type="button" onClick={(e) => onIr(mi, e)} title="Ir a la zona y abrir su tarjeta" style={{ flex: 'none', border: '1px solid #cfc496', background: '#fbf7e6', color: '#2f5d47', borderRadius: 8, padding: '1px 9px', font: '600 11.5px -apple-system, sans-serif', cursor: 'pointer' }}>Ir</button>}
          </div>)) : <div style={{ color: '#8a7d66', padding: '2px 0 4px' }}>Sin pendientes por ahora.</div>}
      </div>}
    </div>
  );
}

export default function MapaPintado({ modelo, onTag, onCerrar, onMiniWorld, misiones, barra }) {
  const [nivel, setNivel] = useState('mexico');
  const [enTienda, setEnTienda] = useState(null); // { ciudad, i }: qué tienda se ve por dentro (Etapa 11 · paso 8)
  const [salida, setSalida] = useState(null); // { tipo: 'acercar' | 'alejar', o: 'x% y%' } mientras se va el nivel actual
  const [llegada, setLlegada] = useState(null); // igual, durante el primer cuadro del nivel nuevo
  const caja = useRef(null); const origenes = useRef({}); const reloj = useRef(null);
  const t = useReloj();
  useEffect(() => () => clearTimeout(reloj.current), []);
  useEffect(() => { // el nivel nuevo se pinta ya escalado y en el siguiente cuadro se suelta hacia su tamaño normal
    if (!llegada) return undefined; // temporizador (no rAF): con la pestaña oculta el nivel igual queda en su tamaño normal
    const k = setTimeout(() => setLlegada(null), 50);
    return () => clearTimeout(k);
  }, [llegada]);
  const ir = (dest, e) => {
    if (dest === nivel || salida) return;
    const r = caja.current?.getBoundingClientRect(), tipo = dest === 'mexico' ? 'alejar' : 'acercar';
    if (tipo === 'acercar' && e?.clientX != null && r?.width) origenes.current[dest] = `${((e.clientX - r.left) / r.width * 100).toFixed(1)}% ${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`;
    const o = tipo === 'acercar' ? (origenes.current[dest] || '50% 50%') : (origenes.current[nivel] || '50% 50%');
    if (sinMovimiento()) { setNivel(dest); return; }
    setSalida({ tipo, o });
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => { setNivel(dest); setSalida(null); setLlegada({ tipo, o }); }, SALIDA_MS);
  };
  const escena = salida
    ? { transformOrigin: salida.tipo === 'acercar' ? salida.o : '50% 50%', transform: `scale(${salida.tipo === 'acercar' ? 2.4 : .7})`, opacity: 0, transition: `transform ${SALIDA_MS}ms ease-in, opacity ${SALIDA_MS}ms ease-in` }
    : llegada
      ? { transformOrigin: llegada.o, transform: `scale(${llegada.tipo === 'acercar' ? 1.3 : 2})`, opacity: .4, transition: 'none' }
      : { transformOrigin: '50% 50%', transform: 'none', opacity: 1, transition: 'transform 700ms cubic-bezier(.2,.7,.3,1), opacity 400ms ease-out' };
  // «Ir» de misiones y recursos: vuela a la zona pintada que toca y abre la tarjeta (si ya estás ahí, sólo la tarjeta)
  const irDestino = (mi, e) => {
    try {
      const dest = zonaPintadaDe(mi?.ir, mi?.tarjeta); ir(dest, e);
      const tag = mi?.tarjeta || (mi?.ir?.tipo && mi.ir.tipo !== 'punto' && mi.ir.tipo !== 'mapa' ? mi.ir : null);
      if (tag) setTimeout(() => onTag(tag, null), dest === nivel ? 0 : SALIDA_MS + 120);
    } catch (err) { console.warn('[ciudad] ir desde la vista pintada', err); }
  };
  // Tienda por dentro: las tiendas de la ciudad tocada, en orden de recorrido; ◀ ▶ cambia de tienda sin salir del nivel
  const tiendasCiudad = useMemo(() => { try { return enTienda ? tiendasRecorrido((modelo?.distritos || []).find((d) => d.ciudad === enTienda.ciudad)?.tiendas) : []; } catch { return []; } }, [modelo, enTienda]);
  const tiendaVista = useMemo(() => { const x = tiendasCiudad.length ? tiendasCiudad[((enTienda?.i || 0) % tiendasCiudad.length + tiendasCiudad.length) % tiendasCiudad.length] : null; if (!x) return null; try { return { ciudad: enTienda.ciudad, cuenta: x.cuenta, sucursal: x.sucursal, titulo: nombreTienda(x), vendioMes: !!x.vendioMes }; } catch { return null; } }, [tiendasCiudad, enTienda]);
  const irTienda = (ciudad, e) => { setEnTienda({ ciudad, i: 0 }); ir('tienda', e); };
  const tactil = useMemo(esTactil, []);
  const boton = (activo) => ({ border: 0, borderRadius: 999, padding: tactil ? '11px 16px' : '7px 13px', minHeight: tactil ? 44 : undefined, font: `600 ${tactil ? 14.5 : 12.5}px -apple-system, sans-serif`, touchAction: 'manipulation', cursor: 'pointer', background: activo ? '#2f5d47' : PAPEL.crema, color: activo ? '#fff' : PAPEL.texto, boxShadow: '0 2px 10px rgba(0,0,0,.18)' });
  return (
    <div ref={caja} style={{ position: 'absolute', inset: 0, zIndex: 15, background: salida ? '#eef3f5' : PAPEL.mar, transition: 'background 300ms', overflow: 'hidden' }}>
      <Nubes key={nivel} />
      <div style={{ position: 'absolute', inset: 0, ...escena, pointerEvents: salida ? 'none' : 'auto' }}>
        {nivel === 'mexico' && <Mexico modelo={modelo} t={t} onTag={onTag} irZona={ir} irTienda={irTienda} />}
        {nivel === 'acteck' && <ZonaActeck modelo={modelo} t={t} onTag={onTag} irZona={ir} />}
        {nivel === 'manzanillo' && <ZonaManzanillo modelo={modelo} t={t} onTag={onTag} />}
        {nivel === 'oficina' && <ZonaOficina modelo={modelo} t={t} onTag={onTag} />}
        {nivel === 'cedis' && <ZonaOficina key="cedis" cual="cedis" modelo={modelo} t={t} onTag={onTag} />}
        {nivel === 'tienda' && <ZonaOficina key="tienda" cual="tienda" tienda={tiendaVista} modelo={modelo} t={t} onTag={onTag} />}
        <SombrasNubes t={t} />
      </div>
      <div style={{ position: 'absolute', left: 12, top: 12, display: 'flex', gap: 6, flexWrap: 'wrap', zIndex: 2 }}>
        <button type="button" style={boton(nivel === 'mexico')} onClick={() => ir('mexico')}>🗺 México</button>
        <button type="button" style={boton(nivel === 'acteck')} onClick={() => ir('acteck')}>🏠 Base</button>
        <button type="button" style={boton(nivel === 'oficina')} onClick={(e) => ir('oficina', e)} title="La oficina por dentro: cada área es una sección del dashboard">🏢 Oficina</button>
        <button type="button" style={boton(nivel === 'cedis')} onClick={(e) => ir('cedis', e)} title="El CEDIS por dentro: racks, recibo, empaque, embarque y andenes">📦 CEDIS</button>
        <button type="button" style={boton(nivel === 'manzanillo')} onClick={() => ir('manzanillo')}>⚓ Manzanillo</button>
        <button type="button" style={boton(false)} onClick={onCerrar} title="Volver a la Ciudad 3D de antes">Vista 3D</button>
        {onMiniWorld && <button type="button" style={boton(false)} onClick={onMiniWorld} title="Ver Mini World tal cual (de Marcelo Eduardo), sólo por curiosidad">🌎 Mini World</button>}
      </div>
      {nivel === 'tienda' && !salida && enTienda && <div style={{ position: 'absolute', left: '50%', top: tactil ? 70 : 54, transform: 'translateX(-50%)', zIndex: 2, display: 'flex', alignItems: 'center', gap: 6, maxWidth: 'calc(100% - 24px)', background: PAPEL.crema, borderRadius: 999, padding: '4px 6px', boxShadow: '0 2px 10px rgba(0,0,0,.2)', font: '600 12.5px -apple-system, sans-serif', color: PAPEL.texto }}>
        {tiendasCiudad.length > 1 && <button type="button" aria-label="Tienda anterior" style={{ ...boton(false), padding: tactil ? '8px 12px' : '3px 9px' }} onClick={() => setEnTienda((v) => ({ ...v, i: (v.i || 0) - 1 }))}>◀</button>}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 4px' }}>🏪 {tiendaVista ? tiendaVista.titulo : 'Sin tiendas'}{tiendasCiudad.length > 1 ? ` · ${(((enTienda.i || 0) % tiendasCiudad.length) + tiendasCiudad.length) % tiendasCiudad.length + 1} de ${tiendasCiudad.length}` : ''}</span>
        <button type="button" title="Tarjeta de la ciudad" style={{ ...boton(false), padding: tactil ? '8px 12px' : '3px 9px' }} onClick={(e) => onTag({ tipo: 'ciudad', ciudad: enTienda.ciudad, titulo: nombreCiudad(enTienda.ciudad) }, { x: e.clientX, y: e.clientY })}>{nombreCiudad(enTienda.ciudad)}</button>
        {tiendasCiudad.length > 1 && <button type="button" aria-label="Tienda siguiente" style={{ ...boton(false), padding: tactil ? '8px 12px' : '3px 9px' }} onClick={() => setEnTienda((v) => ({ ...v, i: (v.i || 0) + 1 }))}>▶</button>}
      </div>}
      {barra && !salida && barra((destino) => irDestino({ ir: destino }))}
      {!salida && <PanelHoy misiones={misiones} onIr={irDestino} />}
      <div style={{ position: 'absolute', right: 10, bottom: 8, font: '11px -apple-system, sans-serif', color: '#fff', textShadow: '0 1px 2px #000', zIndex: 2 }}>{nivel === 'mexico' ? 'Acteck Ciudad' : (nivel === 'oficina' || nivel === 'cedis' || nivel === 'tienda') ? 'Toca un área para ver sus cifras y abrirla en el dashboard' : 'Imagen pintada a partir de Map data ©Google'}</div>
    </div>
  );
}
