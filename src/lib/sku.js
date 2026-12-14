// ¿Qué es un SKU de producto? (2026-11-18). Regla única para todo el dashboard y espejo de la función SQL
// `es_sku_producto()`: dos letras, guion, cinco o seis dígitos y, opcional, una o dos letras al final (AC-935777, ES-05001, ES-05001E, ES-05001EW).
// Las refacciones, cajas y material del ERP (MVIS-001, RT-0102, AC-936026_1, CA-ES-05001E…) no cumplen la forma. Un SKU que SÍ está en el roadmap siempre cuenta
// como producto aunque su clave tenga otra forma. Universo consultable: vista `v_skus_producto`
// (`activo` = roadmap, o fuera del roadmap con existencia o mercancía en camino: lo que leen Propuestas, S&OP,
// Proyectos y Estrategia de Precios).
const FORMA = /^[A-Z]{2}-\d{5,6}[A-Z]{0,2}$/;
export const esSkuProducto = (sku) => FORMA.test(String(sku || '').trim().toUpperCase());

// Catálogo de producto en memoria (2026-12-14): lo llena useRoadmap() con v_skus_producto (roadmap + identificados +
// los de fuera con forma de producto). Sirve para que las tablas por SKU dejen fuera refacciones, cajas, variantes
// «_1» y códigos que no son nuestros, sin perder los SKUs del roadmap cuya clave tiene otra forma (Swann, GAPC-301…).
const CATALOGO = new Set();
export function registrarSkusProducto(filas = []) { for (const r of filas || []) if (r?.sku) CATALOGO.add(String(r.sku).trim().toUpperCase()); }
/** Regla de TODA tabla por SKU: sólo SKUs de producto (por forma o por estar en el catálogo). */
export const esDeProducto = (sku) => { const k = String(sku || '').trim().toUpperCase(); return !!k && (FORMA.test(k) || CATALOGO.has(k)); };
export const soloDeProducto = (filas = [], skuDe = (f) => f?.sku) => (filas || []).filter((f) => esDeProducto(skuDe(f)));
