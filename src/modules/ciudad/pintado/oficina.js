// Oficina Acteck = el dashboard hecho lugar (Etapa 11 · 2026-12-08). Fernando: «que sea otra manera de ver el
// dashboard… 100 % funcional, que se pueda navegar súper bien y que sea entendible».
// Cada área de la oficina es una sección del menú (src/components/nav/arbol.js); su tarjeta usa los mismos datos que ya
// arma la Ciudad (tarjetaDe en modelo.js) y su botón abre la sección. Las zonas tocables y los escritorios salen del
// render 3D (scripts/ciudad/kit3d/oficina.html → public/ciudad/mapas/oficina.json), en pixeles de la imagen.
// Todo puro para poder probarlo: scripts/test-ciudad-oficina.mjs.

// Qué tarjeta abre cada área: `tipo` = tarjeta con datos vivos que ya existe; 'area' = tarjeta de la sección (cifras de
// numerosArea en modelo.js o sólo la descripción). `sub` explica en una línea qué es, para que se entienda sin saberlo.
export const AREAS_OFICINA = {
  cabina:             { tipo: 'oficina', pagina: 'inicio',            sub: 'El negocio en seis cifras y la agenda del día' },
  direccionGeneral:   { tipo: 'area',    pagina: 'estadoResultados',  sub: 'Estado de Resultados' },
  salaJuntas:         { tipo: 'sala',    pagina: 'agenda',            sub: 'Reuniones de hoy' },
  interno:            { tipo: 'area',    pagina: 'telemetria',        sub: 'Actividad del equipo, historial de cambios y administración' },
  tracking:           { tipo: 'area',    pagina: 'ordenesCompra',     sub: 'Pedidos de los clientes: surtidos, en camino y entregados' },
  analisisClientes:   { tipo: 'area',    pagina: 'analisisClientes',  sub: 'Cómo va cada cliente' },
  sellIn:             { tipo: 'area',    pagina: 'sellIn',            sub: 'Lo que Acteck le factura a sus clientes' },
  sellOut:            { tipo: 'area',    pagina: 'sellOut',           sub: 'Lo que los clientes le venden al público' },
  inventarioGlobal:   { tipo: 'cedis',   pagina: 'inventarioGlobal',  sub: 'Inventario en el CEDIS' },
  cobranzaGlobal:     { tipo: 'banco',   pagina: 'cobranzaGlobal',    sub: 'Cartera y cobranza' },
  forecastClientes:   { tipo: 'torre',   pagina: 'forecastClientes',  sub: 'S&OP: plan de demanda y abasto' },
  acteckPcs:          { tipo: 'area',    pagina: 'acteckPcs',         sub: 'PCs ensambladas con DECME' },
  pagos:              { tipo: 'banco',   pagina: 'pagos',             sub: 'Pagos de los clientes propios' },
  propuestas:         { tipo: 'torre',   pagina: 'propuestas',        sub: 'Propuestas de compra a los clientes' },
  estrategiaPrecios:  { tipo: 'area',    pagina: 'estrategiaPrecios', sub: 'Precios por cliente y SKU' },
  forecastReservas:   { tipo: 'torre',   pagina: 'forecastReservas',  sub: 'Proyectos y forecast de los clientes' },
  axonMexico:         { tipo: 'area',    pagina: 'axonMexico',        sub: 'Axon de México' },
};

// CEDIS por dentro (Etapa 11, mismo método): cada zona del almacén abre la sección que le corresponde.
export const AREAS_CEDIS = {
  racks:        { tipo: 'cedis', pagina: 'inventarioGlobal', sub: 'Inventario en el CEDIS' },
  recibo:       { tipo: 'torre', pagina: 'forecastReservas', sub: 'Mercancía que llega: arribos y compras' },
  empaque:      { tipo: 'area', area: 'tracking', pagina: 'ordenesCompra', sub: 'Pedidos surtiéndose y empacándose' },
  embarque:     { tipo: 'area', area: 'tracking', pagina: 'ordenesCompra', sub: 'Pedidos listos para salir' },
  andenes:      { tipo: 'area', area: 'tracking', pagina: 'ordenesCompra', sub: 'Camiones cargando y saliendo' },
  oficinaCedis: { tipo: 'cedis', pagina: 'inventarioGlobal', sub: 'Control del CEDIS' },
};

// Tienda de un cliente por dentro (Etapa 11 · paso 8): se entra tocando una ciudad en el mapa de México y se ve su
// tienda con más venta. Exhibidor y góndolas abren la tarjeta de ESA tienda (lo que Acteck le vende / lo que vende al
// público); anaqueles, caja y bodega abren la sección del dashboard. Render: oficina.html?pieza=tienda → tienda.json.
export const AREAS_TIENDA = {
  exhibidor: { tipo: 'tienda', pagina: 'sellIn',            sub: 'Lo que Acteck le vende a esta tienda' },
  gondolas:  { tipo: 'tienda', pagina: 'sellOut',           sub: 'Lo que la tienda le vende al público' },
  anaqueles: { tipo: 'area',   pagina: 'estrategiaPrecios', sub: 'Precios por cliente y SKU', area: 'estrategiaPrecios' },
  caja:      { tipo: 'banco',  pagina: 'cobranzaGlobal',    sub: 'Cartera y cobranza de los clientes' },
  bodega:    { tipo: 'torre',  pagina: 'propuestas',        sub: 'Propuestas de compra: lo que toca resurtir' },
};

// Tiendas de una ciudad en el orden en que se recorren: primero las que vendieron este mes, luego por venta del mes.
export function tiendasRecorrido(tiendas) {
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return (Array.isArray(tiendas) ? tiendas : []).filter((t) => t && t.cuenta != null)
    .map((t, i) => ({ t, i })).sort((a, b) => (b.t.vendioMes ? 1 : 0) - (a.t.vendioMes ? 1 : 0) || n(b.t.importe) - n(a.t.importe) || a.i - b.i).map((x) => x.t);
}

// Gente de la tienda: encargado en la caja, vendedor de Acteck en el exhibidor y clientes; sin lista real (ambiente)
const TIPO_ROL_TIENDA = { encargado: 'calle3', vendedor: 'vendedor0' }, CLIENTES = ['calle0', 'calle5', 'calle7'];
export function genteTienda(datos) {
  let k = 0;
  return (Array.isArray(datos?.puestos) ? datos.puestos : []).filter((p) => Array.isArray(p?.px)).map((p, i) => {
    const tipo = TIPO_ROL_TIENDA[p.rol] || CLIENTES[k++ % CLIENTES.length];
    const nombre = p.rol === 'encargado' ? 'Encargado de la tienda' : p.rol === 'vendedor' ? 'Vendedor de Acteck' : 'Cliente';
    return { persona: { id: `tda${i}`, nombre }, x: p.px[0], y: p.px[1], estado: 'disponible', area: p.area, tipo };
  });
}

// Color de cada grupo, el mismo del menú del dashboard (arbol.js)
export const COLOR_GRUPO = { cabina: '#007AFF', direccionGeneral: '#5856D6', direccionComercial: '#00A3B4', clientesPropios: '#34C759', interno: '#AF52DE', axon: '#FF9500' };
export const NOMBRE_GRUPO = { cabina: 'Cabina', direccionGeneral: 'Dirección General', direccionComercial: 'Dirección Comercial', clientesPropios: 'Clientes propios', interno: 'Interno', axon: 'Axon' };

// Áreas tocables del JSON (las que tienen sección); los rectángulos de grupo (sin páginas) sólo dan el color del piso.
export function areasTocables(datos, defs = AREAS_OFICINA) {
  return (Array.isArray(datos?.areas) ? datos.areas : []).filter((a) => a && defs[a.id] && Array.isArray(a.poligono) && a.poligono.length >= 3);
}

// Tag de la tarjeta de un área (lo que se le pasa a onTag / tarjetaDe)
// `tienda` (sólo en la tienda por dentro) = { ciudad, cuenta, sucursal, titulo }: las áreas de tipo 'tienda' abren la
// tarjeta de esa tienda; sin tienda caen en la tarjeta de su sección.
export function tagArea(area, defs = AREAS_OFICINA, tienda = null) {
  const def = defs[area?.id];
  if (!def) return null;
  if (def.tipo === 'tienda') {
    if (tienda?.titulo && tienda.cuenta != null) return { tipo: 'tienda', titulo: tienda.titulo, ciudad: tienda.ciudad, cuenta: tienda.cuenta, sucursal: tienda.sucursal, sub: def.sub, pagina: def.pagina };
    return { tipo: 'area', area: def.pagina, titulo: area.titulo, sub: def.sub, pagina: def.pagina, grupo: area.grupo };
  }
  return { tipo: def.tipo, area: def.area || area.id, titulo: area.titulo, sub: def.sub, pagina: def.pagina, grupo: area.grupo };
}

// Las áreas que ve un perfil: sólo las de secciones que puede abrir (si no hay función de permisos, todas)
export function areasVisibles(areas, puedeVer) {
  return typeof puedeVer === 'function' ? areas.filter((a) => puedeVer(AREAS_OFICINA[a.id]?.pagina)) : areas;
}

// Punto dentro de polígono (pixeles de la imagen)
export function dentro([x, y], pol) {
  let r = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i], [xj, yj] = pol[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
  }
  return r;
}
export const centroDe = (pol) => pol.reduce((s, [x, y]) => [s[0] + x / pol.length, s[1] + y / pol.length], [0, 0]);

// Dónde va cada persona: por su rol (direccion → Dirección General, finanzas → Cobranza/Pagos, comercial → islas de
// Dirección Comercial y Clientes propios), un escritorio libre por persona. En reunión → alrededor de la sala de juntas;
// de viaje → se queda su escritorio con aviso. Devuelve [{ persona, x, y, estado }] en pixeles de la imagen.
const AREAS_ROL = {
  direccion: ['direccionGeneral', 'cabina', 'analisisClientes'],
  finanzas: ['cobranzaGlobal', 'pagos', 'estrategiaPrecios'],
  comercial: ['sellIn', 'analisisClientes', 'sellOut', 'clientesPropios', 'propuestas', 'forecastReservas', 'forecastClientes', 'inventarioGlobal'],
};
export function sentarPersonas(personas, datos) {
  const puestos = (Array.isArray(datos?.puestos) ? datos.puestos : []).filter((p) => Array.isArray(p?.px)).map((p) => ({ ...p, libre: true }));
  const sala = (Array.isArray(datos?.areas) ? datos.areas : []).find((a) => a.id === 'salaJuntas');
  const cs = sala ? centroDe(sala.poligono) : null;
  const out = []; let enSala = 0;
  for (const persona of Array.isArray(personas) ? personas : []) {
    if (!persona) continue;
    const estado = persona.presencia?.estado || 'disponible';
    if (estado === 'reunion' && cs) {
      const a = enSala++ * 2.4, r = 40 + (enSala % 2) * 18;
      out.push({ persona, x: cs[0] + Math.cos(a) * r, y: cs[1] + Math.sin(a) * r * 0.55, estado });
      continue;
    }
    const prefer = AREAS_ROL[persona.rol] || AREAS_ROL.comercial;
    let p = null;
    for (const ar of prefer) { p = puestos.find((q) => q.libre && q.area === ar); if (p) break; }
    if (!p) p = puestos.find((q) => q.libre);
    if (!p) break; // más personas que escritorios: las demás no caben (la tarjeta de Cabina sigue contándolas)
    p.libre = false;
    out.push({ persona, x: p.px[0], y: p.px[1], estado, area: p.area, sentado: !!p.sentado, ry: Number.isFinite(p.ry) ? p.ry : null });
  }
  return out;
}

// Almacenistas del CEDIS: uno en cada puesto (no hay lista de personas del almacén en el dashboard; son ambiente)
export function almacenistas(datos) {
  return (Array.isArray(datos?.puestos) ? datos.puestos : []).filter((p) => Array.isArray(p?.px)).map((p, i) => ({ persona: { id: `alm${i}`, nombre: p.area === 'oficinaCedis' ? 'Control del CEDIS' : 'Almacenista' }, x: p.px[0], y: p.px[1], estado: 'disponible', area: p.area, tipo: p.area === 'oficinaCedis' ? 'acteck0' : i % 2 ? 'almacen1' : 'almacen0' }));
}
