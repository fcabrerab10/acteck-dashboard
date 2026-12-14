// Roadmap.xlsx (Hoja1): Marca · Categoría · Familia · Artículo · Roadmap · Descripción 2.
// Replace completo de roadmap_sku — fuente única de marca/categoría/familia por SKU.
import { XLSX, objSnake, toStr, primeraHoja } from './_util';

export default function roadmap(wb) {
  const sh = primeraHoja(wb, 'Hoja1');
  const rows = XLSX().utils.sheet_to_json(sh, { defval: null });
  const out = rows.map((r, i) => {
    const obj = objSnake(r);
    const sku = toStr(obj.articulo ?? obj.sku);
    if (!sku) return null;
    return {
      sku,
      marca: (toStr(obj.marca) || '').toUpperCase() || null,
      categoria: toStr(obj.categoria ?? obj.categoría),
      familia: toStr(obj.familia),
      rdmp: toStr(obj.roadmap ?? obj.rdmp),
      descripcion: toStr(obj.descripcion_2 ?? obj.descripcion ?? obj.descripcion_1),
      sort_order: i,
    };
  }).filter(Boolean);
  // El archivo trae la misma categoría escrita de dos formas («Espacio de Trabajo» / «Espacio de trabajo»): se deja la
  // más usada, para que no salgan como dos categorías distintas en filtros y gráficas.
  for (const campo of ['categoria', 'familia']) {
    const cuenta = new Map();
    for (const r of out) { const v = r[campo]; if (!v) continue; const k = v.toLowerCase(); const m = cuenta.get(k) || new Map(); m.set(v, (m.get(v) || 0) + 1); cuenta.set(k, m); }
    for (const r of out) { const v = r[campo]; if (!v) continue; r[campo] = [...cuenta.get(v.toLowerCase())].sort((x, y) => y[1] - x[1])[0][0]; }
  }
  return { table: 'roadmap_sku', onConflict: 'sku', rows: out, replace: true, resumen: `${out.length} SKUs (replace completo)` };
}
