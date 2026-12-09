// Cabina · datos de la franja de negocio. Siete consultas chicas, todas a vistas ya agregadas (ms):
//   v_erp_medidas_mes (12 filas del año) · cuotas_canales (TOTAL) · v_cuota_global_mensual (respaldo) ·
//   v_sellout_cuenta_mes (año) · v_medidas_inventario (1 fila) · v_inventario_apartado_sku (lo apartado) ·
//   v_transito_sku + embarques_compras (precio de compra de lo pendiente, para valuar lo que viene en camino).
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { cachedQuery, fetchAllQ } from '../../../lib/queries';
import { armarCabina } from './calculo';

const ESTATUS_PENDIENTE = ['EN PRODUCCION', 'PROXIMO A ZARPAR', 'TRANSITO MARITIMO', 'EN ESPERA DE CONSOLIDAR', 'EN RESGUARDO', 'Pendiente modular'];
const datos = async (builder) => { const { data, error } = await cachedQuery(builder); if (error) throw error; return data || []; };
const opcional = (p, vacio) => p.catch(() => vacio);

export function useCabina({ enabled = true } = {}) {
  const anio = new Date().getFullYear();
  const q = useQuery({
    queryKey: ['cabina', anio],
    enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const [medidas, canales, cuotasMes, sellout, inv, apartado, transito, precios] = await Promise.all([
        datos(supabase.from('v_erp_medidas_mes').select('anio,mes,fact_neta,venta_neta,contribucion,utilidad_comercial').eq('anio', anio)),
        opcional(datos(supabase.from('cuotas_canales').select('dimension_tipo,meta_facturacion').eq('anio', anio)), []),
        opcional(datos(supabase.from('v_cuota_global_mensual').select('anio,mes,cuota_min').eq('anio', anio)), []),
        opcional(datos(supabase.from('v_sellout_cuenta_mes').select('anio,mes,importe').eq('anio', anio)), []),
        opcional(datos(supabase.from('v_medidas_inventario').select('inv_actual,inv_actual_piezas,dias_inv,compra_usd_pendiente,costo_compra_tc17')), []),
        opcional(datos(supabase.from('v_inventario_apartado_sku').select('sku,valor_apartado').gt('valor_apartado', 0)), null),
        opcional(datos(supabase.from('v_transito_sku').select('sku,embarques_detalle')), []),
        opcional(fetchAllQ(() => supabase.from('embarques_compras').select('id,po,codigo,unit_price').in('estatus', ESTATUS_PENDIENTE).not('codigo', 'is', null), { orderCol: 'id', label: 'cabina·precios_po' }), []),
      ]);
      const total = (canales || []).find((c) => String(c.dimension_tipo).toUpperCase() === 'TOTAL');
      return { medidas, cuotaAnual: total ? Number(total.meta_facturacion) || null : null, cuotasMes, sellout, inventario: (inv || [])[0] || null, apartado, transito, precios };
    },
  });
  const cabina = useMemo(() => (q.data ? armarCabina({ ...q.data, hoy: new Date() }) : null), [q.data]);
  return { cabina, cargando: q.isLoading, error: q.error || null };
}
