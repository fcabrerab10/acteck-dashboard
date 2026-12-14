// datos.js — lecturas del armador de propuestas compartidas por escritorio y celular:
//   fetchSellout(clienteKey, mm)                   → [{ sku, cantidad, anio, mes }] de los meses pedidos
//   fetchSpiffsActivos()                           → { list, byKey, meta }
//   fetchCatalogo(clienteKey)                      → { skus, contexto } (roadmap + inventario + precios + costo + sell-out + SPIFF)
//   fetchPreciosVigentes(skus)                     → Map sku → { lista → precio } (para Duplicar con lista vigente)
//   fetchKpisClientes()                            → { clienteKey: { cuota, facturado, gap } } del mes en curso
import { proximoEmbarque } from '../../../lib/transito.js';
import { supabase } from '../../../lib/supabase';
import { hoyISO } from '../../../lib/format.js';
import { fetchAllQ, cachedQuery, fetchPreciosLista } from '../../../lib/queries';
import { MES_ACTUAL, CLIENTES, mesesCerrados } from './constantes';
import { indiceDe } from './filtros';

// Sell out por SKU y mes → [{ sku, cantidad, anio, mes }] de los meses pedidos en `mm`.
// Siempre desde vistas ya agregadas en Postgres (2026-11-30): antes Dicotech leía sellout_general crudo con
// .limit(200000) — PostgREST entrega 5,000 de 36 K renglones y además trae líneas dobles — y PCEL tomaba dos
// columnas del archivo semanal y dividía entre 3.
//   Digitalife / Dicotech: v_sellout_detalle_sku_mes (canónico; Digitalife ya suma ensambles)
//   PCEL: v_sellout_pcel_sku_mes (el mes que reporta PCEL, ya traducido a SKU Acteck)
export async function fetchSellout(clienteKey, mm) {
  const mesesSet = new Set(mm.map((m) => `${m.anio}-${String(m.mes).padStart(2, '0')}`));
  const anios = Array.from(new Set(mm.map((m) => m.anio)));
  let data = [];
  if (clienteKey === 'digitalife' || clienteKey === 'dicotech') {
    data = await fetchAllQ(() => supabase.from('v_sellout_detalle_sku_mes').select('sku,piezas,anio,mes,ultima_fecha').eq('cliente', clienteKey).in('anio', anios), { label: 'propuestas', fresco: true });
  } else if (clienteKey === 'pcel') {
    data = await fetchAllQ(() => supabase.from('v_sellout_pcel_sku_mes').select('sku,piezas,anio,mes').in('anio', anios), { label: 'propuestas', fresco: true });
  }
  return (data || [])
    .filter((r) => r.sku && mesesSet.has(`${r.anio}-${String(r.mes).padStart(2, '0')}`))
    .map((r) => ({ sku: r.sku, cantidad: Number(r.piezas) || 0, anio: Number(r.anio), mes: Number(r.mes), ultima: r.ultima_fecha || null }));
}

// ═══ Fetch de SPIFFs activos hoy ═══
export async function fetchSpiffsActivos() {
  const hoy = hoyISO();
  const { data, error } = await supabase.from('spiffs')
    .select('sku,monto,vigencia_inicio,vigencia_fin,descripcion,fuente')
    .lte('vigencia_inicio', hoy).gte('vigencia_fin', hoy);
  if (error) return { list: [], byKey: new Map(), meta: null };
  const byKey = new Map();
  for (const r of data || []) byKey.set(r.sku, r);
  const meta = data && data.length > 0
    ? {
        total: data.length,
        potencial: data.reduce((s, r) => s + Number(r.monto || 0), 0), // suma monto/pz — no potencial real
        vigencia_inicio: data[0].vigencia_inicio,
        vigencia_fin: data[0].vigencia_fin,
        fuente: data[0].fuente,
      }
    : null;
  return { list: data || [], byKey, meta };
}

// ═══ Catálogo completo del armador (antes fetchAll en PropuestasTab.jsx) ═══
export async function fetchCatalogo(clienteKey) {
  const mm = mesesCerrados();
  // 3 meses cerrados + el mes en curso (Fernando, 2026-11-30: «3+1»). El promedio sigue siendo de los cerrados.
  const mmTodos = [...mm, { anio: MES_ACTUAL.anio, mes: MES_ACTUAL.mes }];

  // inventario_acteck tiene ~43K filas: paginado paralelo + cache central.
  const invAckDataP = fetchAllQ(() => supabase.from('inventario_acteck').select('articulo,inventario,disponible,no_almacen'), { label: 'propuestas' });

  // Inventario del cliente: PCEL vive en sellout_pcel.inventario; Digitalife/Dicotech en inventario_cliente (última semana).
  const invCliQuery = (async () => {
    if (clienteKey === 'pcel') {
      return supabase.from('sellout_pcel').select('modelo,inventario,anio,semana').not('modelo', 'is', null).limit(50000);
    }
    const { data: ult } = await supabase.from('inventario_cliente').select('anio,semana').eq('cliente', clienteKey)
      .not('anio', 'is', null).not('semana', 'is', null)
      .order('anio', { ascending: false, nullsFirst: false }).order('semana', { ascending: false, nullsFirst: false }).limit(1);
    const ultAnio = ult?.[0]?.anio, ultSemana = ult?.[0]?.semana;
    if (!ultAnio || !ultSemana) return { data: [] };
    return supabase.from('inventario_cliente').select('sku,stock,titulo,anio,semana').eq('cliente', clienteKey).eq('anio', ultAnio).eq('semana', ultSemana).limit(5000);
  })();

  const [roadmapRes, invAckData, invCliRes, preciosRes, costosRes, selloutRows, factRes, cuotaRes, spiffsRes, transitoRes, invMesRows] = await Promise.all([
    // Roadmap + SKUs nuevos con forma de producto que ya tienen existencia o vienen en camino (2026-11-18).
    supabase.from('v_skus_producto').select('sku,marca,familia,categoria,descripcion,rdmp,sort_order').eq('activo', true).order('sort_order', { ascending: true, nullsFirst: false }).limit(5000),
    invAckDataP,
    invCliQuery,
    // 9,653 filas: en una sola petición PostgREST corta en 5,000 y faltaban precios de media lista (2026-10-05) → paginado.
    fetchPreciosLista().then((rows) => ({ data: rows })),
    // Costo promedio = medida del director (v_medidas_inventario_sku), la misma que Estrategia de Precios e Inventario.
    // Antes se pedía precios_sku.costo_promedio, columna que no existe: todo salía «sin costo» (2026-09-24).
    cachedQuery(supabase.from('v_medidas_inventario_sku').select('articulo,costo_promedio')),
    fetchSellout(clienteKey, mmTodos),
    // Facturado del mes = sell in (misma fuente que las tarjetas de la Landing). Antes era el sell out del mes contra la cuota.
    cachedQuery(supabase.from('v_fact_cliente_mes').select('monto').eq('cliente_key', clienteKey).eq('anio', MES_ACTUAL.anio).eq('mes', MES_ACTUAL.mes)),
    supabase.from('cuotas_mensuales').select('cuota_min,cuota_ideal').eq('cliente', clienteKey).eq('anio', MES_ACTUAL.anio).eq('mes', MES_ACTUAL.mes),
    fetchSpiffsActivos(),
    cachedQuery(supabase.from('v_transito_sku').select('sku,cantidad,eta_mas_cercana,embarques_detalle')),
    // Con cuánto arrancó el cliente cada mes y hasta cuánto subió (fotos semanales): para leer la venta con su inventario.
    fetchAllQ(() => supabase.from('v_inventario_cliente_sku_mes').select('sku,anio,mes,inv_inicio,inv_max').eq('cliente', clienteKey).in('anio', [...new Set(mmTodos.map((m) => m.anio))]), { label: 'propuestas', fresco: true }).catch(() => []),
  ]);

  // INV ACK = Σ inventario sobre almacenes comerciales (misma lista que almacenes_config.comercial / v_inventario_comercial).
  const ALM_COMERCIALES = new Set([1, 2, 3, 6, 9, 12, 14, 15, 16, 17, 19, 25, 44, 64, 71]);
  const invAck = new Map(), dispAck = new Map();
  for (const r of invAckData || []) {
    if (!ALM_COMERCIALES.has(Number(r.no_almacen))) continue;
    invAck.set(r.articulo, (invAck.get(r.articulo) || 0) + (Number(r.inventario) || 0));
    dispAck.set(r.articulo, (dispAck.get(r.articulo) || 0) + (Number(r.disponible ?? r.inventario) || 0));
  }
  for (const [k, v] of invAck.entries()) invAck.set(k, Math.round(v));
  for (const [k, v] of dispAck.entries()) dispAck.set(k, Math.max(0, Math.round(v)));
  // Próximo arribo por SKU (v_transito_sku.embarques_detalle: el embarque con la ETA más cercana).
  const hoyIso = hoyISO();
  const arribo = new Map();
  for (const t of transitoRes?.data || []) {
    // Regla única en src/lib/transito.js. Aquí también cuentan renglones sin piezas y, si no hay detalle, la ETA más cercana de la vista.
    const prox = proximoEmbarque(t.embarques_detalle, hoyIso, { exigirCantidad: false });
    if (prox) arribo.set(t.sku, { fecha: String(prox.eta).slice(0, 10), piezas: Number(prox.cantidad) || 0, po: prox.po || null, estatus: prox.estatus || null, total: Number(t.cantidad) || 0 });
    else if (t.eta_mas_cercana) arribo.set(t.sku, { fecha: String(t.eta_mas_cercana).slice(0, 10), piezas: Number(t.cantidad) || 0, po: null, estatus: null, total: Number(t.cantidad) || 0 });
  }

  const invCli = new Map(), invCliTitulos = new Map();
  for (const r of invCliRes.data || []) {
    const key = (Number(r.anio) || 0) * 100 + (Number(r.semana) || 0);
    const skuKey = clienteKey === 'pcel' ? r.modelo : r.sku;
    const stockVal = clienteKey === 'pcel' ? (Number(r.inventario) || 0) : (Number(r.stock) || 0);
    if (!skuKey) continue;
    const prev = invCli.get(skuKey);
    if (!prev || prev.key < key) { invCli.set(skuKey, { key, stock: stockVal }); if (r.titulo) invCliTitulos.set(skuKey, r.titulo); }
  }
  const preciosPorSku = new Map();
  for (const r of preciosRes.data || []) {
    if (!preciosPorSku.has(r.sku)) preciosPorSku.set(r.sku, {});
    preciosPorSku.get(r.sku)[r.lista] = Number(r.precio) || 0;
  }
  const costoPorSku = new Map();
  for (const r of costosRes.data || []) { const k = r.articulo ?? r.sku; if (k && !costoPorSku.has(k) && Number(r.costo_promedio) > 0) costoPorSku.set(k, Number(r.costo_promedio)); }

  const invMes = new Map();
  for (const r of invMesRows || []) {
    const k = `${r.anio}-${String(r.mes).padStart(2, '0')}`;
    if (!invMes.has(r.sku)) invMes.set(r.sku, {});
    invMes.get(r.sku)[k] = { ini: Number(r.inv_inicio) || 0, max: Number(r.inv_max) || 0 };
  }
  const mesesKeys = mm.map((m) => `${m.anio}-${String(m.mes).padStart(2, '0')}`);
  const mesActualKey = `${MES_ACTUAL.anio}-${String(MES_ACTUAL.mes).padStart(2, '0')}`;
  const cerrados = new Set(mesesKeys);
  // Parte del mes en curso ya cargada (0–1): hasta el último día con venta de la fuente; PCEL no trae fecha → hoy.
  const diasMes = new Date(MES_ACTUAL.anio, MES_ACTUAL.mes, 0).getDate();
  let corte = 0;
  for (const r of selloutRows) if (r.ultima && String(r.ultima).slice(0, 7) === mesActualKey) corte = Math.max(corte, Number(String(r.ultima).slice(8, 10)) || 0);
  const fraccionMes = Math.min(1, (corte || (clienteKey === 'pcel' ? new Date().getDate() : 0)) / diasMes);
  const sellout90 = selloutRows.filter((r) => cerrados.has(`${r.anio}-${String(r.mes).padStart(2, '0')}`));
  const sellout = new Map(), selloutPorMes = new Map();
  for (const r of selloutRows) {
    const key = `${r.anio}-${String(r.mes).padStart(2, '0')}`;
    if (cerrados.has(key)) sellout.set(r.sku, (sellout.get(r.sku) || 0) + (Number(r.cantidad) || 0));
    if (r.anio && r.mes) {
      const mesMap = selloutPorMes.get(r.sku) || {};
      mesMap[key] = (mesMap[key] || 0) + (Number(r.cantidad) || 0);
      selloutPorMes.set(r.sku, mesMap);
    }
  }

  const rows = (roadmapRes.data || []).map((r) => {
    const sm = selloutPorMes.get(r.sku) || {};
    const base = {
      sku: r.sku, marca: r.marca || '', familia: r.familia || '', categoria: r.categoria || '',
      descripcion: r.descripcion || invCliTitulos.get(r.sku) || '', rdmp: r.rdmp || '',
      invActeck: invAck.get(r.sku) || 0, dispActeck: dispAck.get(r.sku) || 0, arribo: arribo.get(r.sku) || null, invCliente: invCli.get(r.sku)?.stock || 0,
      sellout90: sellout.get(r.sku) || 0, promSellout: Math.round((sellout.get(r.sku) || 0) / 3),
      invMes: invMes.get(r.sku) || {},
      selloutMes: Object.fromEntries([...mesesKeys, mesActualKey].map((k) => [k, Number(sm[k]) || 0])),
      precios: preciosPorSku.get(r.sku) || {}, costo: costoPorSku.get(r.sku) || 0,
      spiff: spiffsRes?.byKey?.get(r.sku)?.monto || 0,
    };
    base.indice = indiceDe(base);
    return base;
  });
  // El catálogo sale en el orden del roadmap (lo trae la consulta); Fernando, 2026-12-14. Antes: por sell out 90 d.

  const cuota = (cuotaRes.data || []).reduce((s, r) => s + (Number(r.cuota_min) || Number(r.cuota_ideal) || 0), 0);
  const facturado = (factRes?.data || []).reduce((t, r) => t + (Number(r.monto) || 0), 0);
  const hoy = new Date();
  const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
  const diasRestantes = Math.max(0, Math.ceil((finMes - hoy) / 86400000));

  // Avisos de datos faltantes: se pintan como pills en el Hero de Armar con enlace al importador.
  //   { tipo: 'error'|'warn', titulo, msg, pagina }
  const warnings = [];
  const skusConPrecios = rows.filter((r) => Object.keys(r.precios || {}).length > 0).length;
  const pctConPrecios = rows.length > 0 ? (skusConPrecios / rows.length) * 100 : 0;
  const fuentes = { sellout: sellout90.length > 0, invCliente: invCli.size > 0, precios: pctConPrecios >= 60 };
  if (rows.length === 0) warnings.push({ tipo: 'error', titulo: 'Sin SKUs cargados', msg: 'La tabla roadmap_sku está vacía. Sube el Roadmap desde Actualización de datos.', pagina: 'actualizacion' });
  else if (pctConPrecios < 10) warnings.push({ tipo: 'error', titulo: 'Sin precios de la lista', msg: `Solo ${skusConPrecios} de ${rows.length} SKUs tienen precios. Revisa la carga del puente SQL (precios).`, pagina: 'actualizacion' });
  else if (pctConPrecios < 60) warnings.push({ tipo: 'warn', titulo: 'Precios incompletos', msg: `Solo ${pctConPrecios.toFixed(0)}% de los SKUs tienen lista de precios.`, pagina: 'actualizacion' });
  if (!fuentes.sellout) warnings.push({ tipo: 'warn', titulo: 'Sin sell-out del cliente', msg: 'No hay sell-out de los 3 meses cerrados: sin sugeridos ni piezas de arranque.', pagina: 'actualizacion' });
  if (!fuentes.invCliente) warnings.push({ tipo: 'warn', titulo: 'Sin inventario del cliente', msg: 'No hay inventario reciente del cliente: no se puede calcular cobertura ni sugerir SKUs.', pagina: 'actualizacion' });

  return {
    skus: rows,
    contexto: {
      cuota, facturado, gap: Math.max(0, cuota - facturado), diasRestantes,
      skusConInv: rows.filter((r) => r.invActeck > 0).length,
      spiffsMeta: spiffsRes?.meta || null, warnings, fuentes, mesesKeys, mesActualKey, fraccionMes, hayInvMes: invMes.size > 0, corteMes: corte || null,
      diag: { totalSkus: rows.length, skusConPrecios, spiffsActivos: spiffsRes?.meta?.total || 0 },
    },
  };
}

// ═══ Precios vigentes de un conjunto de SKUs (Duplicar) ═══
export async function fetchPreciosVigentes(skus) {
  const lista = [...new Set((skus || []).filter(Boolean))];
  const out = new Map();
  for (let i = 0; i < lista.length; i += 200) {
    const { data } = await cachedQuery(supabase.from('v_estrategia_precios_lista').select('sku,lista,precio').in('sku', lista.slice(i, i + 200)));
    for (const r of data || []) { if (!out.has(r.sku)) out.set(r.sku, {}); out.get(r.sku)[r.lista] = Number(r.precio) || 0; }
  }
  return out;
}

// ═══ Cuota / facturado del mes por cliente (tarjetas de cliente en la Landing) ═══
export async function fetchKpisClientes() {
  const anio = MES_ACTUAL.anio, mes = MES_ACTUAL.mes;
  const cliKeys = CLIENTES.map((c) => c.key);
  const [cuotas, factRes] = await Promise.all([
    supabase.from('cuotas_mensuales').select('cliente,cuota_min,cuota_ideal').eq('anio', anio).eq('mes', mes).in('cliente', cliKeys),
    cachedQuery(supabase.from('v_fact_cliente_mes').select('cliente_key,monto').eq('anio', anio).eq('mes', mes).in('cliente_key', cliKeys)),
  ]);
  const out = {};
  for (const k of cliKeys) out[k] = { cuota: 0, facturado: 0, gap: 0 };
  (cuotas.data || []).forEach((r) => { if (out[r.cliente]) out[r.cliente].cuota += Number(r.cuota_min || r.cuota_ideal || 0); });
  (factRes.data || []).forEach((r) => { if (out[r.cliente_key]) out[r.cliente_key].facturado += Number(r.monto || 0); });
  Object.values(out).forEach((v) => { v.gap = Math.max(0, v.cuota - v.facturado); });
  return out;
}
