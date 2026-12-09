// Zonas pintadas de la Ciudad (4.24 · 2026-12-07). Cada imagen sale de scripts/ciudad (captura del 3D de Google con
// cámara ortográfica a 45° de elevación y 36° de azimut, 4 px por metro, cuadros de 1024) pintada con pintar.py.
// El pixel (0, 0) de la imagen es la esquina del cuadro (r0, c0); el ancla (lat, lon) queda en el pixel
// (-c0·1024, -r0·1024). Rutas y puntos en pixeles de la imagen completa, trazados sobre la imagen pintada.
const PPM = 4, AZ = 36 * Math.PI / 180, EL = 45 * Math.PI / 180, T = 1024;

export const ZONAS = {
  acteck: {
    nombre: 'Acteck · Industrial Los Belenes, Zapopan', imagen: '/ciudad/mapas/acteck.webp', calles: '/ciudad/mapas/acteck-calles.json', miniatura: '/ciudad/mapas/acteck-2x.webp',
    lat: 20.73884, lon: -103.38790, r0: -2, c0: -2, ancho: 4096, alto: 4096, inicio: [2048, 2048], fondo: '#c9b58c',
    rutas: {
      // Avenida frente a las bodegas → Periférico Norte rumbo al sureste
      salida: [[2080, 2020], [1820, 2160], [1560, 2300], [1600, 2400], [2400, 2720], [3000, 3040], [4090, 3440]],
      periferico: [[240, 1520], [1000, 2080], [1600, 2400], [2400, 2720], [3000, 3040], [4096, 3440]],
    },
    // Andenes del CEDIS (4.28.45): cajones junto a la banqueta frente a la nave café, a lo largo de la avenida (-27°)
    andenes: [[2120, 2075], [2179, 2045], [2238, 2015], [2297, 1985]], anguloAnden: -27,
  },
  // Oficina Acteck por dentro (Etapa 11): render 3D pintado; zonas tocables y escritorios en `datos` (oficina.html)
  oficina: {
    nombre: 'Oficina Acteck por dentro', imagen: '/ciudad/mapas/oficina.webp', datos: '/ciudad/mapas/oficina.json',
    ancho: 2663, alto: 1914, inicio: [1330, 960], fondo: '#d6c8b0',
  },
  // CEDIS por dentro (Etapa 11): mismo método que la oficina (oficina.html?pieza=cedis)
  cedis: {
    nombre: 'CEDIS Acteck por dentro', imagen: '/ciudad/mapas/cedis.webp', datos: '/ciudad/mapas/cedis.json',
    ancho: 2856, alto: 1999, inicio: [1300, 1100], fondo: '#93ad55',
  },
  // Tienda de un cliente por dentro (Etapa 11 · paso 8): render 3D (oficina.html?pieza=tienda); se entra tocando una ciudad
  tienda: {
    nombre: 'Tienda del cliente por dentro', imagen: '/ciudad/mapas/tienda.webp', datos: '/ciudad/mapas/tienda.json',
    ancho: 1920, alto: 1619, inicio: [960, 760], fondo: '#93ad55',
  },
  manzanillo: {
    nombre: 'Puerto de Manzanillo · terminal de contenedores', imagen: '/ciudad/mapas/manzanillo.webp', calles: '/ciudad/mapas/manzanillo-calles.json', miniatura: '/ciudad/mapas/manzanillo-2x.webp',
    lat: 19.0706, lon: -104.2898, r0: -1, c0: -1, ancho: 3072, alto: 3072, inicio: [1500, 1450], fondo: '#3f6f86',
    muelles: [[1260, 1900], [1690, 1470], [2230, 1110], [2830, 820]],
    entradaMar: [2600, 2700], anguloMuelle: -40, patio: [1050, 1150],
    fondeo: [[2150, 2050], [2600, 1700], [1800, 2450], [2500, 2350], [2950, 2050], [2200, 2750]],
  },
};

// lat/lon → pixel de la imagen de la zona (misma fórmula del renderizador de cuadros).
export function puntoEnZona(z, lat, lon) {
  const a = 6378137, e2 = 6.69437999014e-3, la = z.lat * Math.PI / 180, s = Math.sin(la);
  const Rn = a / Math.sqrt(1 - e2 * s * s), Rm = Rn * (1 - e2) / (1 - e2 * s * s);
  const E = (lon - z.lon) * Math.PI / 180 * Rn * Math.cos(la), N = (lat - z.lat) * Math.PI / 180 * Rm;
  const u = E * Math.cos(AZ) + N * Math.sin(AZ), v = -E * Math.sin(AZ) + N * Math.cos(AZ);
  // La captura (scripts/ciudad/pintado/captura.html) mira hacia el sur: la imagen sale girada 180° contra el marco
  // Este/Norte, por eso -u y +v (comprobado contra las calles de OpenStreetMap, 4.28.55).
  return { x: -u * PPM - z.c0 * T, y: (v * Math.sin(EL)) * PPM - z.r0 * T };
}
