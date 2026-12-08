// Carga de datos de Inicio · SOLO vía src/lib/queries.js (fetchAll / cachedQuery) + supabase directo
// para las tablas que la app escribe (pagos, marketing_actividades, eventos_*, auditoria_cambios),
// que NO pasan por cachedQuery (cache 5 min por URL).
//
// Fuentes por bloque:
//   Hero / KPIs / gráfica      → v_erp_medidas_mes (2 años) · cuotas_canales (TOTAL) o cuotas_mensuales (Σ)
//   Cartera                    → estados_cuenta (último corte por cliente)
//   Inventario + tránsito      → v_medidas_inventario (medidas del director: Inv Actual, Dias de Inv)
//                                + v_inventario_comercial (SÓLO el costo por SKU, para valuar el tránsito)
//                                + v_transito_sku (agrupado por PO en calc.js)
//   Clientes                   → v_fact_cliente_mes · cuotas_mensuales · v_erp_medidas_cliente_mes ·
//                                v_sellout_digitalife_mensual / v_sellout_pcel_mensual / v_sellout_dicotech_mensual
//   Canales                    → v_erp_medidas_canal_mes (MV mv_erp_medidas_canal_mes, migración 20260911) · cuotas_canales (canal)
//   Próximos 7 días            → pagos · v_transito_sku · marketing_actividades · eventos_equipo · eventos_cliente
//   Últimos cambios            → auditoria_cambios (5) · v_fuentes_frescura (erp_ventas) vía useFrescura en el componente
//   Requiere decisión          → alertas vía useAlertas (lib/alertas.js) en el componente
import { useEffect, useState } from 'react';
import { isoLocal } from '../../../lib/format.js';
import { supabase } from '../../../lib/supabase';
import { fetchAll, cachedQuery } from '../../../lib/queries';
import { CLIENTES, DIAS_AGENDA } from './config';

const MEDIDAS = 'anio,mes,fact_bruta,devoluciones,rmas,bonificaciones,fact_neta,venta_neta,costo_venta_neta,contribucion,utilidad_comercial,piezas_venta_neta';
const KEYS = CLIENTES.map((c) => c.key);
const iso = (d) => isoLocal(d);

// Lecturas opcionales (tablas que pueden no existir o no tener permiso): nunca tumban la pantalla.
async function opcional(p, vacio = []) {
  try { const r = await p; return r?.error ? vacio : (r?.data ?? vacio); } catch { return vacio; }
}

// ── Camino rápido: 7 peticiones en vez de 18 ───────────────────────────────
// rpc inicio_datos(p_anio, p_dias, p_pesados) (migración 20260912_perf_inicio_datos)
// devuelve 14 de las 18 lecturas en un solo JSON. SECURITY INVOKER → respeta RLS
// igual que las consultas sueltas, y las 5 opcionales (pagos, marketing, eventos,
// auditoría) vuelven [] si el perfil no tiene permiso, como hacía `opcional()`.
//
// Las cuatro vistas vivas caras (sellout mensual de los 3 clientes + v_medidas_inventario,
// ~900 ms sumadas) se piden APARTE y en paralelo con la RPC: dentro de la función irían
// en serie y el JSON tardaría más que las 18 peticiones sueltas. Igual con el inventario
// comercial y el tránsito: son rápidos de leer pero son el 90 % de los bytes y
// serializarlos a jsonb retrasaba todo lo demás. Así el reloj lo marca la consulta más
// lenta, no la suma. Si algo falla se cae al camino de siempre, intacto justo debajo.
// Inicio del negocio (2026-10-02): mix por canal/marca/categoría, sell out por cuenta (consolidado), camino del
// producto y SKUs agotados. Todas son MV (ms) y se piden en paralelo con lo demás.
async function negocio(anios) {
  const [dim, soCuentas, camino, invGlobal] = await Promise.all([
    cachedQuery(supabase.from('v_vision_factura_dimension_mes').select('anio,mes,dimension,valor,venta,piezas,contribucion').in('anio', anios)),
    cachedQuery(supabase.from('v_sellout_cuenta_mes').select('cuenta,nombre,canal_sellout,propio,granularidad,anio,mes,importe,cantidad,sell_in,inv_valor,inv_piezas,inv_semana').in('anio', anios)),
    cachedQuery(supabase.from('v_vision_camino_resumen').select('bucket_estatus,pos,piezas,valor_mxn')),
    cachedQuery(supabase.from('v_vision_inventario_global').select('skus_agotados,skus_con_stock').limit(1)),
  ]);
  return { dimMes: dim.data || [], soCuentas: soCuentas.data || [], camino: camino.data || [], invGlobal: (invGlobal.data || [])[0] || null };
}

async function porRpc(anio, anios) {
  const [rpc, soDl, soPcel, soDico, medInv, inv, transito, neg] = await Promise.all([
    supabase.rpc('inicio_datos', { p_anio: anio, p_dias: DIAS_AGENDA, p_pesados: false }),
    cachedQuery(supabase.from('v_sellout_digitalife_mensual').select('anio,mes,monto,piezas').in('anio', anios)),
    cachedQuery(supabase.from('v_sellout_pcel_mensual').select('anio,mes,monto,piezas').in('anio', anios)),
    cachedQuery(supabase.from('v_sellout_dicotech_mensual').select('anio,mes,monto,piezas').in('anio', anios)),
    cachedQuery(supabase.from('v_medidas_inventario').select('*')),
    fetchAll('v_inventario_comercial', 'sku,inventario,costo_promedio'),
    fetchAll('v_transito_sku', 'sku,cantidad,eta_mas_cercana,embarques_detalle'),
    negocio(anios),
  ]);
  const data = rpc.data;
  if (rpc.error || !data) throw rpc.error || new Error('inicio_datos sin datos');
  return {
    medidas: data.medidas || [], medidasCli: data.medidasCli || [], medidasCanal: data.medidasCanal || [],
    cuotasCanales: data.cuotasCanales || [], cuotasMensuales: data.cuotasMensuales || [], factCli: data.factCli || [],
    sellout: { digitalife: soDl.data || [], pcel: soPcel.data || [], dicotech: soDico.data || [] },
    estados: data.estados || [], medInv: (medInv.data || [])[0] || null,
    inv, transito,
    pagos: data.pagos || [], marketing: data.marketing || [], eventosEquipo: data.eventosEquipo || [],
    eventosCliente: data.eventosCliente || [], auditoria: data.auditoria || [], ...neg,
  };
}

// Lo último que se vio de Inicio en esta sesión, por año (2026-12-07). Inicio trae una parte por RPC, que no pasa por
// la caché, y por eso cada visita esperaba ~0.6 s con la silueta puesta aunque acabaras de estar ahí. Ahora, si ya se
// vio, se pinta AL INSTANTE con ese dato y se vuelve a pedir por detrás: cuando llega, se cambia sin silueta.
// Sólo en memoria (no va a disco) y se borra si cambia el usuario.
const ULTIMO = new Map();
let usuarioVisto;
try {
  supabase.auth?.onAuthStateChange?.((_e, sesion) => {
    const uid = sesion?.user?.id || null;
    if (usuarioVisto !== undefined && uid !== usuarioVisto) ULTIMO.clear();
    usuarioVisto = uid;
  });
} catch { /* sin auth (pruebas) */ }
const inicial = (anio) => { const d = ULTIMO.get(anio); return d ? { loading: false, error: null, data: d } : { loading: true, error: null, data: null }; };

export function useInicioData(anio) {
  const [st, setSt] = useState(() => inicial(anio));

  useEffect(() => {
    let cancel = false;
    const previo = ULTIMO.get(anio);
    setSt((p) => (previo ? (p.data === previo && !p.loading ? p : { loading: false, error: null, data: previo }) : { loading: true, error: null, data: null }));
    const anios = [anio - 1, anio];
    const hoy = new Date(); const hoyISO = iso(hoy);
    const limiteISO = iso(new Date(hoy.getTime() + DIAS_AGENDA * 86400000));
    (async () => {
      try {
        try {
          const rapido = await porRpc(anio, anios);
          ULTIMO.set(anio, rapido);
          if (cancel) return;
          setSt({ loading: false, error: null, data: rapido });
          return;
        } catch (e) {
          console.warn('[Inicio] camino rápido no disponible, uso las 18 consultas:', e?.message || e);
        }
        const [
          medidas, medidasCli, medidasCanal, cuotasCanales, cuotasMensuales, factCli,
          soDl, soPcel, soDico, estados, medInv, inv, transito,
          pagos, marketing, eventosEquipo, eventosCliente, auditoria, neg,
        ] = await Promise.all([
          cachedQuery(supabase.from('v_erp_medidas_mes').select(`${MEDIDAS},cv_ultimos_3_meses`).in('anio', anios).order('anio').order('mes')),
          cachedQuery(supabase.from('v_erp_medidas_cliente_mes').select(`cliente_key,${MEDIDAS}`).in('anio', anios).in('cliente_key', KEYS)),
          cachedQuery(supabase.from('v_erp_medidas_canal_mes').select(`canal,${MEDIDAS}`).in('anio', anios)),
          cachedQuery(supabase.from('cuotas_canales').select('anio,dimension_tipo,dimension_valor,meta_facturacion,meta_margen_pct').eq('anio', anio)),
          fetchAll('cuotas_mensuales', 'cliente,mes,anio,cuota_ideal,cuota_min', (q) => q.eq('anio', anio)),
          cachedQuery(supabase.from('v_fact_cliente_mes').select('cliente_key,anio,mes,monto,piezas').in('anio', anios).in('cliente_key', KEYS)),
          cachedQuery(supabase.from('v_sellout_digitalife_mensual').select('anio,mes,monto,piezas').in('anio', anios)),
          cachedQuery(supabase.from('v_sellout_pcel_mensual').select('anio,mes,monto,piezas').in('anio', anios)),
          cachedQuery(supabase.from('v_sellout_dicotech_mensual').select('anio,mes,monto,piezas').in('anio', anios)),
          cachedQuery(supabase.from('v_medidas_inventario').select('*')),
          cachedQuery(supabase.from('estados_cuenta').select('cliente,fecha_corte,saldo_actual,saldo_vencido,saldo_a_vencer,aging_mas90,dso').order('fecha_corte', { ascending: false }).limit(60)),
          fetchAll('v_inventario_comercial', 'sku,inventario,costo_promedio'),
          fetchAll('v_transito_sku', 'sku,cantidad,eta_mas_cercana,embarques_detalle'),
          opcional(supabase.from('pagos').select('id,cliente,concepto,categoria,monto,estatus,fecha_compromiso').in('estatus', ['pendiente', 'en_proceso']).gte('fecha_compromiso', hoyISO).lte('fecha_compromiso', limiteISO).order('fecha_compromiso')),
          opcional(supabase.from('marketing_actividades').select('id,cliente,nombre,tipo,estatus,fecha,inversion').gte('fecha', hoyISO).lte('fecha', limiteISO).neq('estatus', 'archivado').order('fecha')),
          opcional(supabase.from('eventos_equipo').select('id,titulo,tipo,fecha_ini,fecha_fin').gte('fecha_ini', hoyISO).lte('fecha_ini', limiteISO).order('fecha_ini')),
          opcional(supabase.from('eventos_cliente').select('id,cliente,fecha,lugar,descripcion').gte('fecha', hoyISO).lte('fecha', limiteISO).order('fecha')),
          opcional(supabase.from('auditoria_cambios').select('id,tabla,operacion,registro_id,cliente_key,usuario_email,cambios,creado_at').order('creado_at', { ascending: false }).limit(5)),
          negocio(anios),
        ]);
        const lento = {
          medidas: medidas.data || [], medidasCli: medidasCli.data || [], medidasCanal: medidasCanal.data || [],
          cuotasCanales: cuotasCanales.data || [], cuotasMensuales, factCli: factCli.data || [],
          sellout: { digitalife: soDl.data || [], pcel: soPcel.data || [], dicotech: soDico.data || [] },
          estados: estados.data || [], medInv: (medInv.data || [])[0] || null, inv, transito,
          pagos, marketing, eventosEquipo, eventosCliente, auditoria, ...neg,
        };
        ULTIMO.set(anio, lento);
        if (cancel) return;
        setSt({ loading: false, error: null, data: lento });
      } catch (e) {
        // Si ya había algo en pantalla (lo último visto), se queda: un refresco fallido no la vacía.
        if (!cancel && !ULTIMO.get(anio)) setSt({ loading: false, error: e?.message || String(e), data: null });
      }
    })();
    return () => { cancel = true; };
  }, [anio]);

  return st;
}
