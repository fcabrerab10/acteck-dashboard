// Orden del roadmap (2026-12-14). Fernando: «las tablas de detalle por SKU deben respetar el orden del roadmap».
// `v_skus_producto.sort_order` es UN solo orden corrido: los SKUs del roadmap en el orden del archivo y los de fuera
// (identificados y de producto) colocados junto a su marca y familia. Toda tabla por SKU usa este orden mientras la
// persona no ordene por una columna. Lo que no esté en la lista va al final, por clave.
const llave = (s) => String(s || '').trim().toUpperCase();

/** Map SKU (en mayúsculas) → posición, a partir de las filas de useRoadmap() / v_skus_producto. */
export function indiceRoadmap(roadmap = []) {
  const m = new Map();
  let i = 0;
  for (const r of roadmap || []) {
    const k = llave(r?.sku);
    if (!k || m.has(k)) continue;
    m.set(k, Number.isFinite(Number(r.sort_order)) && r.sort_order != null ? Number(r.sort_order) : 1e9 + i);
    i += 1;
  }
  return m;
}

/** Posición de un SKU (Infinity si no está en la lista). */
export const posicionRoadmap = (indice, sku) => (indice?.get(llave(sku)) ?? Infinity);

/** Comparador para Array.sort: por posición en el roadmap y, fuera de la lista, por clave. */
export function comparadorRoadmap(indice, skuDe = (r) => r?.sku) {
  return (a, b) => {
    const ka = llave(skuDe(a)), kb = llave(skuDe(b));
    const pa = indice?.get(ka) ?? Infinity, pb = indice?.get(kb) ?? Infinity;
    if (pa !== pb) return pa < pb ? -1 : 1;
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  };
}

/** Copia de `filas` en el orden del roadmap. `indice` puede ser el Map o las filas del roadmap. */
export function ordenarPorRoadmap(filas = [], indice, skuDe = (r) => r?.sku) {
  const idx = indice instanceof Map ? indice : indiceRoadmap(indice);
  return [...(filas || [])].sort(comparadorRoadmap(idx, skuDe));
}
