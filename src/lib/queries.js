// Hooks de React Query para tablas usadas por 3+ módulos.
// Reutilizan el cliente supabase-js y la paginación manual del proyecto,
// para no cambiar la semántica de las queries existentes.
//
// Query keys estables → cambiar de módulo NO re-fetchea si otro módulo
// ya consultó lo mismo dentro del staleTime (5 min).
import { registrarSkusProducto } from './sku';
import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';
import { queryClient } from './queryClient';

// ─── Paginación estándar · PARALELA ───
// Antes: while-loop secuencial → facturacion_clientes 2 años (54K filas en
// chunks de 500) = ~108 round-trips uno tras otro ≈ 15-20 s. Ahora: la 1ª
// página pide count:'exact', y el resto de páginas se disparan en paralelo
// con concurrencia limitada (CONCURRENCY). Mismo orden estable (order +
// range), mismos retries/backoff por página, misma semántica de throw si
// una página falla definitivamente (nunca data parcial).
//
// sellout_general devuelve HTTP 500 intermitente con ilike+range+order
// (índice no cubre bien el filtro). Usamos chunks de 500 para tablas de
// transacciones y de 1000 para el resto. Retries a 6 porque en producción
// se observaron rachas de 3 500s consecutivos.
const HEAVY_TABLES = new Set(['sellout_general', 'sellout_detalle', 'facturacion_clientes']);
const MAX_RETRIES = 6;
const BACKOFF = [500, 1000, 2000, 4000, 8000, 16000];
const CONCURRENCY = 5;

async function withRetry(makeReq, label) {
  let lastErr = null;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const res = await makeReq();
    if (!res.error) return res;
    lastErr = res.error;
    if (attempt < MAX_RETRIES - 1) {
      console.warn(`[fetchAll] ${label} attempt ${attempt + 1} falló (retry en ${BACKOFF[attempt]}ms):`, lastErr?.message || lastErr);
      await new Promise((r) => setTimeout(r, BACKOFF[attempt]));
    }
  }
  // Falló definitivamente. Throw para que la UI muestre error visible en
  // vez de renderizar data parcial (causaba discrepancias entre usuarios).
  console.error(`[fetchAll] ${label} falló tras ${MAX_RETRIES} intentos. DATA INCOMPLETA — abortando para no mostrar números incorrectos.`);
  throw new Error(`No se pudo cargar ${label}. Refresca la página. Detalle: ${lastErr?.message || 'error desconocido'}`);
}

// Ejecuta tasks (funciones que devuelven promesas) con a lo más `limit`
// en vuelo. Devuelve resultados en el mismo orden que tasks.
async function runLimited(tasks, limit) {
  const results = new Array(tasks.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= tasks.length) return;
      results[i] = await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

// Motor común. makePage(from, to, withCount) devuelve un builder listo
// para await. withCount=true sólo en la primera página (count:'exact').
export async function fetchPaged(makePage, { pageSize = 5000, label = 'query' } = {}) {
  const first = await withRetry(() => makePage(0, pageSize - 1, true), `${label} chunk 0`);
  const acc = [...(first.data || [])];
  if (acc.length < pageSize) return acc; // cabía en una página
  const total = typeof first.count === 'number' ? first.count : null;

  if (total == null) {
    // Sin count (algunas vistas no lo soportan) → secuencial clásico.
    let from = pageSize;
    for (;;) {
      const res = await withRetry(() => makePage(from, from + pageSize - 1, false), `${label} chunk ${from}`);
      const data = res.data || [];
      if (!data.length) break;
      acc.push(...data);
      if (data.length < pageSize) break;
      from += pageSize;
    }
    return acc;
  }

  // Resto de páginas en paralelo, orden preservado por runLimited.
  const starts = [];
  for (let from = pageSize; from < total; from += pageSize) starts.push(from);
  const pages = await runLimited(
    starts.map((from) => () =>
      withRetry(() => makePage(from, from + pageSize - 1, false), `${label} chunk ${from}`)
        .then((r) => r.data || [])),
    CONCURRENCY,
  );
  for (const p of pages) acc.push(...p);

  // Cola de seguridad: si entraron filas después del count (upload en
  // curso), la última página viene llena → seguimos secuencial hasta vaciar.
  let last = pages.length ? pages[pages.length - 1] : acc;
  let from = pageSize * (starts.length + 1);
  while (last.length === pageSize) {
    const res = await withRetry(() => makePage(from, from + pageSize - 1, false), `${label} chunk ${from}`);
    last = res.data || [];
    if (!last.length) break;
    acc.push(...last);
    from += pageSize;
  }
  return acc;
}

// BUG-FIX histórico: cuando select === '*' o el primer campo es '*', se
// ejecutaba .order('*') → HTTP 400 → data:[] silenciosa (cuotas en $0).
export function orderColFromSelect(select) {
  if (!select || select === '*') return 'id';
  if (/(^|,)\s*id\s*(,|$)/i.test(select)) return 'id';
  const first = select.split(',')[0].trim();
  return first === '*' ? 'id' : first;
}

// ─── Cache imperativa sobre React Query ───
// Clave = URL final de PostgREST (tabla + select + filtros + order) sin
// offset/limit. Determinista y sin necesidad de que cada módulo declare
// una queryKey. Pasa por queryClient.fetchQuery → dedupe de requests
// concurrentes, staleTime 5 min, gcTime 30 min y persistencia IndexedDB
// (misma semántica que los hooks useFacturacion/useRoadmap).
// 3.89.0 (2026-10-06): SWR de verdad. Si hay dato en caché con menos de CACHE_USABLE_MS se devuelve AL INSTANTE y,
// si ya pasó CACHE_STALE_MS, se refresca en segundo plano para la próxima vez. Antes, pasados 5 min, cada pestaña
// esperaba a la red y pintaba su silueta otra vez (Fernando en el iPad: «cada rato carga»). Las tablas que la app
// escribe no pasan por aquí (regla de CLAUDE.md) y, si una lectura cacheada se invalida tras un write
// (invalidateDataCache), `isInvalidated` obliga a esperar la red.
const CACHE_STALE_MS = 5 * 60 * 1000;
const CACHE_USABLE_MS = 12 * 60 * 60 * 1000;
const CACHE_GC_MS = 12 * 60 * 60 * 1000;

function fetchSWR(queryKey, run) {
  const st = queryClient.getQueryState(queryKey);
  const edad = st?.dataUpdatedAt ? Date.now() - st.dataUpdatedAt : Infinity;
  if (st?.status === 'success' && st.data !== undefined && !st.isInvalidated && edad < CACHE_USABLE_MS) {
    if (edad > CACHE_STALE_MS && st.fetchStatus !== 'fetching') {
      queryClient.prefetchQuery({ queryKey, queryFn: run, staleTime: CACHE_STALE_MS, gcTime: CACHE_GC_MS }).catch(() => {});
    }
    return Promise.resolve(st.data);
  }
  return queryClient.fetchQuery({ queryKey, queryFn: run, staleTime: CACHE_STALE_MS, gcTime: CACHE_GC_MS });
}

function cacheKeyFromBuilder(q) {
  try {
    const u = new URL(q.url.href);
    u.searchParams.delete('offset');
    u.searchParams.delete('limit');
    return u.pathname + '?' + u.searchParams.toString();
  } catch {
    return null;
  }
}

// Inyecta Prefer: count=exact en un builder ya construido (factories que
// hicieron .select() sin opciones). headers es un objeto Headers en
// supabase-js ≥ 2.90; se tolera también el shape Record antiguo.
function withExactCount(q) {
  try {
    const h = q.headers;
    if (h && typeof h.get === 'function') {
      const prev = h.get('prefer');
      if (!/count=/.test(prev || '')) h.set('prefer', [prev, 'count=exact'].filter(Boolean).join(','));
    } else if (h && typeof h === 'object') {
      const prev = h['Prefer'] || h['prefer'];
      if (!/count=/.test(prev || '')) h['Prefer'] = [prev, 'count=exact'].filter(Boolean).join(',');
    }
  } catch { /* si no se puede, fetchPaged cae a modo secuencial */ }
  return q;
}

// `opts.fresco` = siempre a la red: las tarjetas de una misma pantalla leen consultas distintas y, con la caché de
// 12 h, tras una carga cada una se ponía al día en una visita diferente (Sell out de clientes, 2026-12-16).
async function fetchAll(table, select, extra = (q) => q, { fresco = false } = {}) {
  // 2026-10-02: 5000 por página (PostgREST sirve hasta 5000 filas por petición; medido). Menos round-trips web y celular.
  const pageSize = HEAVY_TABLES.has(table) ? 2000 : 5000;
  const orderCol = orderColFromSelect(select);
  const makePage = (from, to, withCount) => {
    let q = supabase
      .from(table)
      .select(select, withCount ? { count: 'exact' } : undefined)
      .order(orderCol, { ascending: true })
      .range(from, to);
    return extra(q);
  };
  const key = cacheKeyFromBuilder(makePage(0, pageSize - 1, false));
  const run = () => fetchPaged(makePage, { pageSize, label: table });
  if (!key) return run();
  if (fresco) return queryClient.fetchQuery({ queryKey: ['fetchAll', key], queryFn: run, staleTime: 0, gcTime: CACHE_GC_MS });
  return fetchSWR(['fetchAll', key], run);
}

// Variante para módulos que arman el builder ellos mismos:
//   fetchAllQ(() => supabase.from('t').select('a,b').eq('x', 1), { pageSize, orderCol })
// La factory NO debe incluir .range(). Si trae .order() se respeta; si no y
// se pasa orderCol, se añade. Paralelo + cache igual que fetchAll.
// `fresco: true` = siempre va a la red (y deja el resultado en la caché): para lo que debe verse recién cargado,
// como el sell out del armador de Propuestas (2026-12-08).
export async function fetchAllQ(qFactory, { pageSize = 5000, orderCol = null, label = 'query', fresco = false } = {}) {
  const makePage = (from, to, withCount) => {
    let q = qFactory();
    if (orderCol) {
      let hasOrder = false;
      try { hasOrder = q.url.searchParams.has('order'); } catch { /* noop */ }
      if (!hasOrder) q = q.order(orderCol, { ascending: true });
    }
    q = q.range(from, to);
    return withCount ? withExactCount(q) : q;
  };
  const key = cacheKeyFromBuilder(makePage(0, pageSize - 1, false));
  const run = () => fetchPaged(makePage, { pageSize, label });
  if (!key) return run();
  if (fresco) return queryClient.fetchQuery({ queryKey: ['fetchAll', key], queryFn: run, staleTime: 0, gcTime: CACHE_GC_MS });
  return fetchSWR(['fetchAll', key], run);
}

// Cache para lecturas puntuales (no paginadas): .single(), .limit(), .maybeSingle()…
//   const { data } = await cachedQuery(supabase.from('t').select('*').eq('id', 1).single());
// Devuelve el mismo shape { data, error, count } que await builder, así los
// call sites no cambian. Sólo cachea GET; cualquier otro método (insert/
// update/upsert/delete/rpc POST) se ejecuta directo sin cache.
export async function cachedQuery(builder) {
  let key = null;
  try {
    if (String(builder.method || 'GET').toUpperCase() === 'GET') key = cacheKeyFromBuilder(builder) + '&' + (builder.url.searchParams.get('limit') || '') + '&' + (builder.url.searchParams.get('offset') || '');
  } catch { key = null; }
  if (!key) return builder;
  const res = await fetchSWR(['q', key], async () => {
    const r = await builder;
    if (r.error) throw r.error;
    return { data: r.data, count: r.count ?? null, status: r.status, statusText: r.statusText };
  });
  return { ...res, error: null };
}

// Invalidar todo lo cacheado por fetchAll/fetchAllQ/cachedQuery (p. ej.
// tras un upload). uploads.html es otra página, así que hoy basta con el
// reload; queda expuesto para uso futuro desde la app.
export function invalidateDataCache() {
  return queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'fetchAll' || q.queryKey[0] === 'q' });
}

// ─── Roadmap SKU ───
// Desde 3.111.0 lee v_skus_producto: el roadmap + los SKUs de producto de fuera del roadmap (con inventario o en
// camino; descripción del ERP y categoría, familia y marca clasificadas). Cada fila trae `en_roadmap` y `activo`.
// Quien use la lista como UNIVERSO «del roadmap» (contar, «sin movimiento») filtra con soloRoadmap(); como diccionario
// de descripciones/marca/categoría se usa tal cual. Los externos sólo reciben el roadmap.
const registrarCatalogo = (filas) => { registrarSkusProducto(filas); return filas; }; // estable: no se repite en cada render
export function useRoadmap() {
  return useQuery({
    queryKey: ['v_skus_producto'],
    queryFn: () =>
      fetchAll(
        'v_skus_producto',
        'sku,marca,categoria,familia,rdmp,descripcion,sort_order,en_roadmap,activo',
        (q) => q.order('sort_order', { ascending: true, nullsFirst: false })
      ),
    // Deja el catálogo de producto en memoria para esDeProducto() (lib/sku.js): también al venir de la caché.
    select: registrarCatalogo,
  });
}
export const soloRoadmap = (filas = []) => (filas || []).filter((r) => r.en_roadmap !== false);
export const useSkusProducto = useRoadmap;

// ─── Precios SKU ───
// usePrecios() se retiró el 2026-11-11: nadie la usaba y bajaba precios_sku completa (29 K filas). Usar
// fetchPreciosLista() o v_estrategia_precios_lista (precio vigente por sku + lista).

// ─── Facturación clientes ───
// anios: array de años (ej [2025, 2026]) o null para todo
// select: por default '*' — se puede pasar un select más chico para reducir payload.
export function useFacturacion(clienteKey, anios = null, select = '*') {
  return useQuery({
    queryKey: ['facturacion_clientes', clienteKey, anios, select],
    enabled: !!clienteKey,
    queryFn: () =>
      fetchAll('facturacion_clientes', select, (q) => {
        // La tabla usa `cliente_key`, NO `cliente`.
        let x = q.eq('cliente_key', clienteKey);
        if (Array.isArray(anios) && anios.length) x = x.in('anio', anios);
        return x;
      }),
  });
}

// Versión consolidada: NO filtra por cliente_key, trae toda la
// facturación de los años especificados. Útil para la vista "todos los
// canales" en Sell In cuando queremos ver un SKU que se vende a
// clientes que no tienen tab dedicado (ARROBA, CVA, PCH, Amazon, ML…).
export function useFacturacionAll(anios = null, select = '*', enabled = true) {
  return useQuery({
    queryKey: ['facturacion_clientes', '__ALL__', anios, select],
    enabled,
    queryFn: () =>
      fetchAll('facturacion_clientes', select, (q) => {
        if (Array.isArray(anios) && anios.length) return q.in('anio', anios);
        return q;
      }),
  });
}

// ─── Cuotas mensuales ───
export function useCuotasMensuales(clienteKey, anio) {
  return useQuery({
    queryKey: ['cuotas_mensuales', clienteKey, anio],
    enabled: !!clienteKey && !!anio,
    queryFn: () =>
      fetchAll('cuotas_mensuales', '*', (q) =>
        q.eq('cliente', clienteKey).eq('anio', anio)
      ),
  });
}

// ─── Sellout SKU ───
export function useSelloutSku(clienteKey, anios = null) {
  return useQuery({
    queryKey: ['sellout_sku', clienteKey, anios],
    enabled: !!clienteKey,
    queryFn: () =>
      fetchAll('sellout_sku', '*', (q) => {
        let x = q.eq('cliente', clienteKey);
        if (Array.isArray(anios) && anios.length) x = x.in('anio', anios);
        return x;
      }),
  });
}

// ─── Lineamientos cliente ───
export function useLineamientos(clienteKey) {
  return useQuery({
    queryKey: ['lineamientos_cliente', clienteKey],
    enabled: !!clienteKey,
    queryFn: () =>
      fetchAll('lineamientos_cliente', '*', (q) => q.eq('cliente', clienteKey)),
  });
}

// ─── Inventario cliente ───
// PCEL no manda archivo de inventario: su existencia viene en el reporte semanal venta-marca (`sellout_pcel`:
// inventario + costo_promedio por SKU). Se devuelve con la MISMA forma que inventario_cliente para que
// Sell Out PCEL pinte la tarjeta «Inv. PCEL» (2026-10-01, Fernando: «no veo cuánto inventario tiene el cliente»;
// salía 0 pz porque leía inventario_cliente, que PCEL no tiene). El móvil ya lo hacía así.
async function inventarioPcelUltimaSemana() {
  const { data: ult } = await cachedQuery(supabase.from('sellout_pcel').select('anio,semana').not('anio', 'is', null)
    .order('anio', { ascending: false, nullsFirst: false }).order('semana', { ascending: false, nullsFirst: false }).limit(1));
  const u = ult?.[0];
  if (!u) return [];
  // El reporte trae el código PCEL (556285…): se traduce a SKU Acteck con pcel_sku_map (sin mapa se deja el código).
  const [rows, mapa] = await Promise.all([
    fetchAll('sellout_pcel', 'sku,pcel_sku,marca,producto,inventario,costo_promedio,transito,back_order', (q) => q.eq('anio', u.anio).eq('semana', u.semana)),
    fetchAll('pcel_sku_map', 'sku_pcel,sku_acteck'),
  ]);
  const aSku = new Map((mapa || []).map((x) => [String(x.sku_pcel), x.sku_acteck]));
  const m = new Map();
  for (const r of rows) {
    const cod = r.pcel_sku || r.sku;
    if (!cod) continue;
    const sku = aSku.get(String(cod)) || (r.sku && /^(AC|BR|AV)-/.test(r.sku) ? r.sku : String(cod));
    const stock = Number(r.inventario) || 0, costo = Number(r.costo_promedio) || 0;
    const o = m.get(sku) || { sku, marca: r.marca || null, titulo: r.producto || null, stock: 0, valor: 0, costo_convenio: costo, precio_venta: null, fecha_ultima_venta: null, dias_sin_venta: null, anio: u.anio, semana: u.semana, transito: 0, back_order: 0 };
    o.stock += stock; o.valor += stock * costo;
    o.transito += Number(r.transito) || 0; o.back_order += Number(r.back_order) || 0;
    m.set(sku, o);
  }
  return [...m.values()];
}

export function useInventarioCliente(clienteKey) {
  return useQuery({
    queryKey: ['inventario_cliente', clienteKey],
    enabled: !!clienteKey,
    queryFn: () => (clienteKey === 'pcel'
      ? inventarioPcelUltimaSemana()
      // Sólo la última foto semanal (v_inventario_cliente_ultimo): las pantallas se quedaban con ella
      // y tiraban las otras 21 (Digitalife: 28 K filas → 1.3 K; 2026-09-22).
      // `fresco`: siempre a la red. Con la caché de 12 h, Sell out pintaba la foto de la semana anterior mientras el
      // Resumen (que lee la tabla) ya traía la nueva (2026-12-15).
      : fetchAllQ(() => supabase.from('v_inventario_cliente_ultimo').select('sku,marca,titulo,stock,valor,costo_convenio,precio_venta,fecha_ultima_venta,dias_sin_venta,anio,semana').eq('cliente', clienteKey), { orderCol: 'sku', label: 'inventario_cliente_ultimo', fresco: true })),
  });
}

// Helper: exportar el fetchAll para módulos que quieran migrar
// query fns puntuales sin escribir un hook dedicado.
export { fetchAll };

/**
 * Lista de precios completa (2026-10-05): una petición a v_precios_lista_por_sku (1 fila por SKU con sus listas en
 * jsonb, 40 KB gz) en vez de 2 páginas + count de v_estrategia_precios_lista (9.6 K filas, 55 KB gz). Devuelve la
 * misma forma plana [{ sku, lista, precio }] que usaban las pantallas (Estrategia, Proyectos, Propuestas, modo visita).
 */
export async function fetchPreciosLista() {
  const rows = await fetchAll('v_precios_lista_por_sku', 'sku,precios');
  const out = [];
  for (const r of rows || []) { const m = r.precios || {}; for (const lista in m) out.push({ sku: r.sku, lista, precio: m[lista] }); }
  return out;
}


// ─── Medidas del director · inventario (2026-09-12) ───
// UNA sola fila con Inv Actual, Inv Total, Dias de Inv, Costo Promedio, Vueltas…
// Es la fuente ÚNICA de inventario para Inicio, Visión General, Inventario
// global, S&OP, Estrategia de Precios y el móvil. Ver docs/MEDIDAS_DIRECTOR.md.
// No envolver en cachedQuery: la vista ya es de milisegundos y el inventario
// cambia cada hora (puente SQL).
export function useMedidasInventario() {
  return useQuery({
    queryKey: ['v_medidas_inventario'],
    queryFn: async () => {
      const { data, error } = await supabase.from('v_medidas_inventario').select('*').maybeSingle();
      if (error) throw error;
      return data || null;
    },
  });
}
