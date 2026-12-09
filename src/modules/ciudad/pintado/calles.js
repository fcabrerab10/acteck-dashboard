// Calles reales de las zonas pintadas (4.28.55 · 2026-12-08). Fernando: «ajusta bien por dónde están pasando los
// camiones, los carros, la gente… no siguen el orden de las calles». El grafo sale de OpenStreetMap
// (scripts/ciudad/calles/grafo.py → public/ciudad/mapas/<zona>-calles.json, en pixeles de la imagen pintada) y aquí se
// convierte en recorridos: autos por su carril (se maneja por la derecha), gente por la banqueta o andadores.
// Todo puro y determinista (semilla) para poder probarlo: scripts/test-ciudad-calles.mjs.

const COS45 = Math.SQRT1_2; // la imagen es ortográfica a 45°: en el suelo, 1 px vertical = 1/cos45 px horizontales
// Medio ancho del carril y de la calle (pixeles de suelo, 4 px por metro) por clase: autopista … local, andador
const CARRIL = [14, 10, 9, 8, 6, 0];
const BANQUETA = [0, 30, 26, 22, 18, 0]; // del eje a la banqueta (la autopista no tiene)

// Grafo: nodos con vecinos { a: nodo destino, v: vía, i: índice del tramo, dir: 1 | -1 }
export function armarGrafo(datos, { peatonal = false } = {}) {
  const n = datos?.n || [], ady = n.map(() => []);
  const vias = peatonal
    ? [...(datos?.v || []).filter(([c]) => c >= 2).map(([c, , pts]) => [c, 0, pts]), ...(datos?.p || []).map(([c, pts]) => [c, 0, pts])]
    : (datos?.v || []);
  vias.forEach(([c, sen, pts], vi) => {
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k];
      if (a === b || a == null || b == null || !n[a] || !n[b]) continue;
      ady[a].push({ a: b, c, vi });
      if (!sen) ady[b].push({ a, c, vi });
    }
  });
  return { n, ady, peatonal };
}

// Generador pseudoaleatorio con semilla (mulberry32)
export function azar(semilla) {
  let s = (semilla >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const ang = (p, q) => Math.atan2((q[1] - p[1]) / COS45, q[0] - p[0]);

// Paseo al azar sin dar vuelta en U (salvo callejón sin salida): lista de [nodo, clase del tramo que llega a él].
// Prefiere seguir derecho y, si se pide, calles de cierta clase (los carros grandes por avenidas).
export function paseo(g, semilla, { pasos = 60, inicio, clases } = {}) {
  const r = azar(semilla), con = g.ady.map((x, i) => (x.length ? i : -1)).filter((i) => i >= 0);
  if (!con.length) return [];
  let cand = clases ? con.filter((i) => g.ady[i].some((e) => clases.includes(e.c))) : con;
  if (!cand.length) cand = con;
  let u = inicio != null && g.ady[inicio]?.length ? inicio : cand[Math.floor(r() * cand.length)], prev = -1;
  const ruta = [[u, g.ady[u][0]?.c ?? 4]];
  for (let k = 0; k < pasos; k++) {
    let ops = g.ady[u].filter((e) => e.a !== prev);
    if (!ops.length) break; // callejón (o la orilla del mapa): ahí termina y se desvanece
    if (clases) { const pref = ops.filter((e) => clases.includes(e.c)); if (pref.length) ops = pref; }
    let e;
    if (prev >= 0 && ops.length > 1) { // peso: más probable seguir derecho
      const a0 = ang(g.n[prev], g.n[u]);
      const w = ops.map((o) => { let d = Math.abs(ang(g.n[u], g.n[o.a]) - a0); if (d > Math.PI) d = 2 * Math.PI - d; return 0.25 + Math.cos(d / 2) ** 4; });
      let x = r() * w.reduce((s, y) => s + y, 0); e = ops[ops.length - 1];
      for (let i = 0; i < ops.length; i++) { x -= w[i]; if (x <= 0) { e = ops[i]; break; } }
    } else e = ops[Math.floor(r() * ops.length)];
    prev = u; u = e.a; ruta.push([u, e.c]);
  }
  return ruta;
}

// Camino más corto (Dijkstra por longitud) entre dos nodos; [] si no hay
export function camino(g, desde, hasta) {
  const N = g.n.length, d = new Float64Array(N).fill(Infinity), de = new Int32Array(N).fill(-1), cl = new Int8Array(N).fill(4), hecho = new Uint8Array(N);
  d[desde] = 0;
  for (;;) { // N ≈ 1,000: basta un barrido lineal
    let u = -1, m = Infinity;
    for (let i = 0; i < N; i++) if (!hecho[i] && d[i] < m) { m = d[i]; u = i; }
    if (u < 0 || u === hasta) break;
    hecho[u] = 1;
    for (const e of g.ady[u]) {
      const [x0, y0] = g.n[u], [x1, y1] = g.n[e.a], l = Math.hypot(x1 - x0, (y1 - y0) / COS45) * (e.c >= 4 ? 1.3 : 1); // prefiere avenidas
      if (d[u] + l < d[e.a]) { d[e.a] = d[u] + l; de[e.a] = u; cl[e.a] = e.c; }
    }
  }
  if (!Number.isFinite(d[hasta])) return [];
  const r = [];
  for (let u = hasta; u >= 0; u = de[u]) r.push([u, cl[u]]);
  return r.reverse();
}

export function nodoCercano(g, x, y, filtro) {
  let mejor = -1, m = Infinity;
  g.n.forEach(([a, b], i) => { if (!g.ady[i].length || (filtro && !filtro(i))) return; const d = (a - x) ** 2 + ((b - y) / COS45) ** 2; if (d < m) { m = d; mejor = i; } });
  return mejor;
}

// Ruta de nodos → polilínea desplazada a la derecha (carril) o a la banqueta, medida en el suelo y vuelta a pantalla.
// lado: 1 = derecha (se maneja por la derecha), -1 = izquierda (la otra banqueta). carril extra para autopistas.
export function trazo(g, ruta, { banqueta = false, lado = 1, extra = 0 } = {}) {
  const P = ruta.map(([u]) => g.n[u]);
  if (P.length < 2) return null;
  const out = [];
  for (let k = 0; k < P.length; k++) {
    const c = ruta[Math.min(k + 1, ruta.length - 1)][1];
    const off = (banqueta ? BANQUETA[c] || 10 : CARRIL[c] + extra) * lado;
    const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)];
    let dx = b[0] - a[0], dy = (b[1] - a[1]) / COS45; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    // normal a la derecha del sentido de avance (pantalla con y hacia abajo)
    out.push([P[k][0] - dy * off, P[k][1] + dx * off * COS45]);
  }
  const acum = [0];
  for (let k = 1; k < out.length; k++) acum.push(acum[k - 1] + Math.hypot(out[k][0] - out[k - 1][0], (out[k][1] - out[k - 1][1]) / COS45));
  return { p: out, acum, largo: acum[acum.length - 1] };
}

// Posición a d pixeles de suelo del inicio del trazo: { x, y, ang (grados en pantalla), f (0–1 del recorrido) }
export function enTrazo(tr, d) {
  const { p, acum, largo } = tr; d = Math.max(0, Math.min(largo, d));
  let lo = 0, hi = acum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acum[m] <= d) lo = m; else hi = m; }
  const a = p[lo], b = p[hi], f = acum[hi] > acum[lo] ? (d - acum[lo]) / (acum[hi] - acum[lo]) : 0;
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, f: largo ? d / largo : 0 };
}

// Un móvil que recorre su trazo a velocidad v (px de suelo por segundo), se desvanece al llegar y vuelve a empezar
// con un desfase. Devuelve null si el trazo no sirve. op = opacidad (entra y sale suave).
export function movil(tr, t, v, desfase = 0) {
  if (!tr || tr.largo < 40) return null;
  const vuelta = tr.largo / v + 2, s = ((t + desfase * vuelta) % vuelta + vuelta) % vuelta, d = s * v;
  const q = enTrazo(tr, d), borde = Math.min(1, d / 60, (tr.largo - d) / 60);
  return { ...q, op: Math.max(0, borde) };
}

// Nodos alcanzables desde `ini` (respetando sentidos) que cumplen `filtro`: para que un camión no busque la entrada
// de la autopista en el sentido contrario (que no se alcanza).
export function alcanzables(g, ini, filtro = () => true) {
  const vis = new Uint8Array(g.n.length), pila = [ini], out = [];
  if (ini < 0) return out;
  vis[ini] = 1;
  while (pila.length) { const u = pila.pop(); if (filtro(u)) out.push(u); for (const e of g.ady[u]) if (!vis[e.a]) { vis[e.a] = 1; pila.push(e.a); } }
  return out;
}
