// Pendiente por facturar = órdenes de surtido abiertas del ERP (medida del director: Pendiente x Facturar =
// SUM(Vw_TablaH_OrdenSurtidoOS[MontoVentaPesos])). 2026-12-22 · Fernando: «órdenes que ya están en proceso de surtido
// pero aún no se han facturado».
//
// Fuente: v_pendiente_facturar_cliente + v_pendiente_facturar_corte (foto que deja el puente; sólo internos).
// Mientras el puente no traiga la vista del ERP no hay corte: `conectado` = false y las pantallas pintan «—»,
// nunca $0 (cero es «hay foto y no hay nada pendiente»).
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';

const N = (x) => Number(x) || 0;
const vacio = () => ({ monto: 0, piezas: 0, ordenes: 0, lineas: 0 });

/** Puro: índice por código de cliente del ERP y por cliente_key a partir de las filas de la vista y del corte. */
export function armarPendiente(filas, corte) {
  const porCliente = new Map(), porKey = new Map();
  const total = { ...vacio(), clientes: 0 };
  for (const r of filas || []) {
    const o = { monto: N(r.monto), piezas: N(r.piezas), ordenes: N(r.ordenes), lineas: N(r.lineas), desde: r.desde || null };
    if (r.cliente != null) porCliente.set(String(r.cliente), o);
    const k = r.cliente_key || 'otros', a = porKey.get(k) || vacio();
    for (const c of ['monto', 'piezas', 'ordenes', 'lineas']) { a[c] += o[c]; total[c] += o[c]; }
    porKey.set(k, a);
    total.clientes += 1;
  }
  return { conectado: !!corte, corteAt: corte?.corrida_at || null, total, porCliente, porKey };
}

export const SIN_PENDIENTE = armarPendiente([], null);

/**
 * Lo pendiente de un cliente. null = la fuente no está conectada (se pinta «—»); con foto y sin órdenes = ceros.
 * `codigo` = código del ERP (Análisis por cliente); `clienteKey` = digitalife · pcel · dicotech (su página).
 */
export function pendienteDe(p, { codigo = null, clienteKey = null } = {}) {
  if (!p || !p.conectado) return null;
  const o = codigo != null ? p.porCliente.get(String(codigo)) : clienteKey ? p.porKey.get(clienteKey) : null;
  return o || vacio();
}

/** «foto de las 14:05» / «foto del 21 dic 14:05»: de cuándo es lo que se ve. */
export function etiquetaCorte(corteAt, hoy = new Date()) {
  if (!corteAt) return null;
  const d = new Date(corteAt);
  if (Number.isNaN(d.getTime())) return null;
  const hora = d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
  const mismoDia = d.toDateString() === hoy.toDateString();
  return mismoDia ? `foto de las ${hora}` : `foto del ${d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} ${hora}`;
}

// Sólo en desarrollo: `?pfdemo` pinta una foto de ejemplo para revisar acomodos sin esperar al puente.
const DEMO = !!import.meta.env?.DEV && typeof window !== 'undefined' && /[?&]pfdemo\b/.test(window.location?.search || '');
/** true sólo en desarrollo con `?pfdemo`: quien guarde la foto dentro de otra consulta la separa en su llave. */
export const PENDIENTE_DE_EJEMPLO = DEMO;
const FOTO_DEMO = {
  corte: { corrida_at: new Date().toISOString() },
  filas: [
    { cliente: '00764', cliente_key: 'digitalife', monto: 412300.5, piezas: 310, ordenes: 3, lineas: 14 },
    { cliente: '00473', cliente_key: 'pcel', monto: 1284900, piezas: 1420, ordenes: 5, lineas: 31 },
    { cliente: '00183', cliente_key: 'mayoreo', monto: 2950000, piezas: 5100, ordenes: 7, lineas: 62 },
    { cliente: '00417', cliente_key: 'mayoreo', monto: 1830000, piezas: 3900, ordenes: 4, lineas: 40 },
  ],
};

/**
 * La foto vigente, SIEMPRE de la red: cambia con cada corrida del puente (cada hora) y `cachedQuery` serviría la de la
 * visita anterior sin repintar. Dos lecturas chicas; cualquier error = sin conectar (nunca se inventa un cero).
 */
export async function leerPendienteFacturar() {
  if (DEMO) return FOTO_DEMO;
  try {
    const [c, f] = await Promise.all([
      supabase.from('v_pendiente_facturar_corte').select('corrida_at,leidas,filas,monto').limit(1),
      supabase.from('v_pendiente_facturar_cliente').select('cliente,cliente_nombre,cliente_key,monto,piezas,ordenes,lineas,desde').limit(5000),
    ]);
    if (c.error || f.error) return { corte: null, filas: [] };   // sin la vista o sin permiso = sin conectar
    return { corte: (c.data || [])[0] || null, filas: f.data || [] };
  } catch { return { corte: null, filas: [] }; }
}

export function usePendienteFacturar(enabled = true) {
  const q = useQuery({
    // La foto de ejemplo lleva su propia llave: nunca se guarda en la caché de la consulta real.
    queryKey: ['erp', 'pendiente-facturar', DEMO ? 'ejemplo' : 'erp'], enabled: !!enabled, staleTime: 5 * 60 * 1000,
    queryFn: leerPendienteFacturar,
  });
  return useMemo(() => (q.data ? armarPendiente(q.data.filas, q.data.corte) : SIN_PENDIENTE), [q.data]);
}
