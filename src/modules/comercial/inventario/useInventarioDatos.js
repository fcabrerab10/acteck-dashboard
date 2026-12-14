// Carga de datos de Inventario global · una sola fuente para la pantalla.
// 1) v_inventario_almacen_medida (bloquea el render) — inventario_acteck + la
//    bandera `en_inv_actual` de la medida [Inv Actual] del director, para que la
//    pantalla NO vuelva a mantener su propia lista de almacenes comerciales.
//    2026-09-22 · el primer viaje trae SÓLO `en_inv_actual = true` (2.6 K de 10.1 K filas): es
//    lo único que pinta la pantalla al abrir ("Sólo comerciales" es el estado por omisión).
//    El resto se baja cuando hace falta: al pasar a "Todos los almacenes" o al abrir el panel
//    "Fuera de venta" (`cargarTodas()`). En visita sin señal eso es 74 % menos datos. ·
//    2) enriquecimientos en paralelo,
// sin bloquear: descripciones (roadmap_sku), tránsito (v_transito_sku),
// lead time (v_lead_time_sku), demanda ERP (facturacion_clientes, 3 meses
// cerrados) e histórico diario (v_inventario_historico_dia). Todo pasa por lib/queries.js salvo roadmap_sku (la app la
// escribe → sin cache).
import { mapaTransito } from '../../../lib/transito.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { N } from './constantes';

// 3 meses cerrados anteriores al actual (regla de la casa: "un día sin cargar no afecta")
export function mesesCerrados(hoy = new Date()) {
  return [1, 2, 3].map((i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    return { anio: d.getFullYear(), mes: d.getMonth() + 1, key: `${d.getFullYear()}-${d.getMonth() + 1}` };
  });
}

const SELECT_INV = 'articulo, no_almacen, cedis, disponible, inventario, costopromedio, costodisponible, costoinventario, en_inv_actual, rama, exclusivo, comercial';

export default function useInventarioDatos() {
  const [filas, setFilas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [todasCargadas, setTodasCargadas] = useState(false);
  const [cargandoTodas, setCargandoTodas] = useState(false);
  const pidiendoTodas = useRef(null);
  const [descripciones, setDescripciones] = useState(() => new Map());
  const [transito, setTransito] = useState(() => new Map());
  const [leadTime, setLeadTime] = useState(() => new Map());
  const [demanda, setDemanda] = useState(() => new Map());
  const [historico, setHistorico] = useState([]);
  const [medidas, setMedidas] = useState(null); // fila única de v_medidas_inventario (Inv Actual, Dias de Inv…)
  const [enriqueciendo, setEnriqueciendo] = useState(true);

  useEffect(() => {
    let cancel = false;
    (async () => {
      setLoading(true);
      const { fetchAll, fetchAllQ, cachedQuery } = await import('../../../lib/queries');
      let acc = [];
      try {
        // Sólo el universo de [Inv Actual]: es lo que pinta la pantalla al abrir.
        acc = await fetchAllQ(
          () => supabase.from('v_inventario_almacen_medida').select(SELECT_INV).eq('en_inv_actual', true),
          { pageSize: 5000, orderCol: 'articulo', label: 'v_inventario_almacen_medida·comercial' },
        );
      } catch (e) {
        console.error('[InventarioGlobal] v_inventario_almacen_medida', e);
        acc = [];
      }
      if (cancel) return;
      setFilas(acc);
      setLoading(false);

      // Medidas oficiales del director (una fila). Es la cifra que manda en el hero. Con caché: en una segunda visita
      // llega al instante y se refresca por detrás.
      cachedQuery(supabase.from('v_medidas_inventario').select('*').maybeSingle())
        .then(({ data }) => { if (!cancel) setMedidas(data || null); })
        .catch(() => {});

      const meses = mesesCerrados();
      const setMeses = new Set(meses.map((m) => m.key));

      // Descripciones · v_skus_producto (roadmap + SKUs nuevos con forma de producto, con su descripción del ERP).
      // UNA lectura con caché, la misma de useRoadmap() (misma URL → mismo dato en memoria). Antes eran ~14 consultas
      // en fila de 200 SKUs, sin caché, en CADA visita: 1.3 s con la pantalla de carga puesta aunque todo lo demás
      // ya estuviera en memoria (2026-12-07).
      const pDesc = fetchAll('v_skus_producto', 'sku,marca,categoria,familia,rdmp,descripcion,sort_order,en_roadmap,activo', (q) => q.order('sort_order', { ascending: true, nullsFirst: false }))
        .then((rows) => {
          const mapDesc = new Map();
          (rows || []).forEach((r) => {
            if (r.sku && !mapDesc.has(r.sku)) mapDesc.set(r.sku, {
              descripcion: r.descripcion || '', marca: r.marca || '', familia: r.familia || '',
              rdmp: r.rdmp || '', categoria: r.categoria || '', orden: r.sort_order ?? null,
            });
          });
          return mapDesc;
        })
        .catch(() => new Map());

      // Tránsito · v_transito_sku (1 fila por sku; embarques_detalle = POs pendientes)
      const pTransito = fetchAll('v_transito_sku', 'sku,supplier,cantidad,eta_mas_cercana,eta_mas_lejana,embarques,embarques_detalle')
        .then(mapaTransito)
        .catch((e) => { console.warn('[InventarioGlobal] v_transito_sku', e); return new Map(); });

      // Lead time · v_lead_time_sku
      const pLead = fetchAll('v_lead_time_sku', 'sku,dias_promedio,dias_min,dias_max,muestras')
        .then((rows) => new Map((rows || []).filter((r) => r.sku).map((r) => [r.sku, { dias: N(r.dias_promedio), min: N(r.dias_min), max: N(r.dias_max), muestras: N(r.muestras) }])))
        .catch((e) => { console.warn('[InventarioGlobal] v_lead_time_sku', e); return new Map(); });

      // Demanda ERP · facturacion_clientes (todos los clientes), 3 meses cerrados → pz/mes
      // Una query por año involucrado (sólo los meses cerrados) para no bajar el año completo.
      const porAnio = new Map();
      meses.forEach((mm) => porAnio.set(mm.anio, [...(porAnio.get(mm.anio) || []), mm.mes]));
      const pDemanda = Promise.all(Array.from(porAnio.entries()).map(([a, ms]) => fetchAllQ(
        () => supabase.from('facturacion_clientes').select('id, sku, anio, mes, piezas').eq('anio', a).in('mes', ms),
        { pageSize: 5000, orderCol: 'id', label: `facturacion_clientes·inv·${a}` },
      )))
        .then((partes) => {
          const m = new Map();
          partes.flat().forEach((r) => {
            if (!r.sku || !setMeses.has(`${r.anio}-${Number(r.mes)}`)) return;
            m.set(r.sku, (m.get(r.sku) || 0) + N(r.piezas));
          });
          // promedio mensual
          m.forEach((v, k) => m.set(k, v / meses.length));
          return m;
        })
        .catch((e) => { console.warn('[InventarioGlobal] facturacion_clientes', e); return new Map(); });

      // Histórico diario · v_inventario_historico_dia (1 fila por día, sólo comerciales)
      const pHist = fetchAll('v_inventario_historico_dia', 'fecha,piezas,disponible,valor,skus_con_stock')
        .then((rows) => (rows || []).filter((r) => r.fecha).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))))
        .catch((e) => { console.warn('[InventarioGlobal] v_inventario_historico_dia', e); return []; });

      const [mDesc, mTr, mLt, mDem, hist] = await Promise.all([pDesc, pTransito, pLead, pDemanda, pHist]);
      if (cancel) return;
      setDescripciones(mDesc);
      setTransito(mTr);
      setLeadTime(mLt);
      setDemanda(mDem);
      setHistorico(hist);
      setEnriqueciendo(false);
    })();
    return () => { cancel = true; };
  }, []);

  /**
   * Trae también los almacenes que [Inv Actual] deja fuera ("Todos los almacenes" y el panel
   * "Fuera de venta"). Idempotente: si ya están, o si ya se están pidiendo, no repite el viaje.
   */
  const cargarTodas = useCallback(async () => {
    if (todasCargadas) return;
    if (pidiendoTodas.current) return pidiendoTodas.current;
    setCargandoTodas(true);
    pidiendoTodas.current = (async () => {
      try {
        const { fetchAllQ } = await import('../../../lib/queries');
        const resto = await fetchAllQ(
          () => supabase.from('v_inventario_almacen_medida').select(SELECT_INV).not('en_inv_actual', 'is', true),
          { pageSize: 5000, orderCol: 'articulo', label: 'v_inventario_almacen_medida·resto' },
        );
        setFilas((prev) => [...prev, ...(resto || [])]);
        setTodasCargadas(true);
      } catch (e) {
        console.error('[InventarioGlobal] resto de almacenes', e);
      } finally {
        setCargandoTodas(false);
        pidiendoTodas.current = null;
      }
    })();
    return pidiendoTodas.current;
  }, [todasCargadas]);

  return { filas, loading, enriqueciendo, descripciones, transito, leadTime, demanda, historico, medidas, mesesRef: mesesCerrados(), cargarTodas, todasCargadas, cargandoTodas };
}
