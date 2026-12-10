// Tipo de cambio USD → MXN: el FIX oficial de Banxico (DOF) que el cron guarda cada día en la tabla `tipo_cambio`
// (api/cron.js, dentro de generar-alertas; historia desde enero de 2025). Nada se pide a servicios externos desde
// el navegador. useTipoCambio() → { tc, fecha, deHoy, rows, variacion } · tcEnFecha(rows, fecha) para históricos.
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';
import { cachedQuery } from './queries';

export const FUENTE_TC = 'FIX Banxico';
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export async function fetchTipoCambio(dias = 760) {
  const desde = iso(new Date(Date.now() - dias * 86400000));
  const { data, error } = await cachedQuery(supabase.from('tipo_cambio').select('fecha,valor').gte('fecha', desde).order('fecha', { ascending: true }));
  if (error) throw error;
  return (data || []).map((r) => ({ fecha: r.fecha, valor: Number(r.valor) })).filter((r) => r.valor > 0);
}

/** TC vigente en una fecha: el último publicado en o antes de ella (rows en orden ascendente). */
export function tcEnFecha(rows, fecha) {
  const f = String(fecha).slice(0, 10);
  let v = null;
  for (const r of rows || []) { if (r.fecha <= f) v = r.valor; else break; }
  return v;
}

/**
 * Variación del tipo de cambio (puro). rows asc → { hoy, fecha, contra: [{ id, label, valor, delta, pct }], min, max, serie }
 * contra: día hábil anterior, hace 30 días, hace 90 días, inicio del año y hace un año. serie = últimos `dias`.
 */
export function variacionTc(rows, { dias = 365 } = {}) {
  if (!rows || !rows.length) return null;
  const ult = rows[rows.length - 1];
  const d0 = new Date(`${ult.fecha}T12:00:00`);
  const atras = (n) => iso(new Date(d0.getTime() - n * 86400000));
  const refs = [
    { id: 'ayer', label: 'día anterior', valor: rows.length > 1 ? rows[rows.length - 2].valor : null },
    { id: 'd30', label: 'hace 30 días', valor: tcEnFecha(rows, atras(30)) },
    { id: 'd90', label: 'hace 90 días', valor: tcEnFecha(rows, atras(90)) },
    { id: 'anio', label: `inicio de ${d0.getFullYear()}`, valor: tcEnFecha(rows, `${d0.getFullYear()}-01-05`) },
    { id: 'a1', label: 'hace un año', valor: tcEnFecha(rows, atras(365)) },
  ];
  const contra = refs.filter((r) => r.valor > 0).map((r) => ({ ...r, delta: ult.valor - r.valor, pct: (ult.valor - r.valor) / r.valor }));
  const serie = rows.filter((r) => r.fecha >= atras(dias));
  let min = serie[0], max = serie[0];
  for (const r of serie) { if (r.valor < min.valor) min = r; if (r.valor > max.valor) max = r; }
  return { hoy: ult.valor, fecha: ult.fecha, contra, min, max, serie };
}

export function useTipoCambio() {
  const q = useQuery({ queryKey: ['tipo_cambio'], queryFn: () => fetchTipoCambio(), staleTime: 60 * 60 * 1000 });
  const rows = q.data || [];
  const variacion = useMemo(() => variacionTc(rows), [rows]);
  const ult = rows.length ? rows[rows.length - 1] : null;
  return { tc: ult?.valor ?? null, fecha: ult?.fecha ?? null, deHoy: !!ult && ult.fecha >= iso(new Date(Date.now() - 4 * 86400000)), rows, variacion, cargando: q.isLoading };
}
