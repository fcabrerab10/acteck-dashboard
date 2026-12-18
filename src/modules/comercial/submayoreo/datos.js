// Submayoreo · acceso a datos. Las tablas submayoreo_* las escribe la app (Control): useQuery propio e
// invalidación a mano. La compra viene de `v_submayoreo_sku_mes` (sólo super admin).
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { queryClient } from '../../../lib/queryClient';

const KEY = ['submayoreo'];
export const invalidarSubmayoreo = () => queryClient.invalidateQueries({ queryKey: KEY });
const leer = async (q) => { const { data, error } = await q; if (error) throw error; return data || []; };

// La vista pasa de 1,000 filas: se pagina de 5,000 en 5,000.
async function leerCompra(anios) {
  const todo = [];
  for (let desde = 0; ; desde += 5000) {
    const filas = await leer(supabase.from('v_submayoreo_sku_mes').select('distribuidor_id,idcliente,anio,mes,sku,piezas,importe,ultima')
      .in('anio', anios).order('distribuidor_id').order('anio').order('mes').order('sku').order('idcliente').range(desde, desde + 4999));
    todo.push(...filas);
    if (filas.length < 5000) break;
  }
  return todo;
}

export function useSubmayoreo(anio) {
  return useQuery({
    queryKey: [...KEY, anio],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const [distribuidores, numeros, cuotas, mayoristas, filas] = await Promise.all([
        leer(supabase.from('submayoreo_distribuidores').select('*').order('nombre')),
        leer(supabase.from('submayoreo_numeros').select('*')),
        leer(supabase.from('submayoreo_cuotas').select('*').in('anio', [anio, anio - 1])),
        leer(supabase.from('submayoreo_mayoristas').select('*').order('nombre')),
        leerCompra([anio, anio - 1]),
      ]);
      return { distribuidores, numeros, cuotas, mayoristas, filas };
    },
  });
}

const ok = async (q) => { const { data, error } = await q; if (error) throw error; return data; };

export async function guardarDistribuidor(id, cambios) {
  if (id) {
    // El seguimiento en la Agenda lleva el nombre en su clave ('sub:<nombre>', 'kam:<ejecutivo>' no cambia): si se renombra, se mueve.
    let antes = null;
    if (cambios.nombre != null) antes = (await ok(supabase.from('submayoreo_distribuidores').select('nombre').eq('id', id).maybeSingle()))?.nombre || null;
    await ok(supabase.from('submayoreo_distribuidores').update({ ...cambios, updated_at: new Date().toISOString() }).eq('id', id));
    if (antes && cambios.nombre && antes !== cambios.nombre) {
      await ok(supabase.from('agenda_items').update({ cliente_key: `sub:${cambios.nombre}` }).eq('cliente_key', `sub:${antes}`));
      await ok(supabase.from('agenda_reuniones').update({ cliente_key: `sub:${cambios.nombre}` }).eq('cliente_key', `sub:${antes}`));
    }
  }
  else await ok(supabase.from('submayoreo_distribuidores').insert(cambios));
  await invalidarSubmayoreo();
}

export async function guardarCuota(distribuidor_id, anio, mes, cuota) {
  await ok(supabase.from('submayoreo_cuotas').upsert({ distribuidor_id, anio, mes, cuota: Number(cuota) || 0 }, { onConflict: 'distribuidor_id,anio,mes' }));
  await invalidarSubmayoreo();
}

/** Reparte una cuota anual en doce partes iguales. */
export async function guardarCuotaAnual(distribuidor_id, anio, anual) {
  const cada = Math.round((Number(anual) || 0) / 12 * 100) / 100;
  await ok(supabase.from('submayoreo_cuotas').upsert(Array.from({ length: 12 }, (_, i) => ({ distribuidor_id, anio, mes: i + 1, cuota: cada })), { onConflict: 'distribuidor_id,anio,mes' }));
  await invalidarSubmayoreo();
}

/** Números de cliente: cambiarlos mueve la compra, así que se recalcula la vista. */
export async function agregarNumero(distribuidor_id, idcliente, cliente_codigo) {
  await ok(supabase.from('submayoreo_numeros').insert({ distribuidor_id, idcliente, cliente_codigo: String(cliente_codigo).trim() }));
  await ok(supabase.rpc('submayoreo_refrescar'));
  await invalidarSubmayoreo();
}
export async function quitarNumero(id) {
  await ok(supabase.from('submayoreo_numeros').delete().eq('id', id));
  await ok(supabase.rpc('submayoreo_refrescar'));
  await invalidarSubmayoreo();
}
