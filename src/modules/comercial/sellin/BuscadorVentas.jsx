// Sell in v5 (2026-12-09) · buscador de ventas dentro de «Equipo comercial». Fernando: «un buscador para poder buscar
// facturas, SKU, todo, para ver a quién se le vendió». Busca en `v_erp_ventas_buscar` (índice de trigramas sobre factura,
// referencia, SKU, descripción, cliente y vendedor; sólo internos) dentro del año elegido: con el año la consulta tarda
// ~50 ms; sin él, un SKU muy vendido pasaba de 3 s. Varias palabras = todas deben estar. Sin costo ni margen.
import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { TablaCompacta, Skeleton } from '../../../components/kit';

const N = (v) => Number(v) || 0;
const fmtInt = (n) => Math.round(N(n)).toLocaleString('es-MX');
const fmtPesos = (n) => `${N(n) < 0 ? '−' : ''}$${Math.abs(N(n)).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fecha = (iso) => { const [a, m, d] = String(iso || '').slice(0, 10).split('-'); return a ? `${Number(d)} ${MES[Number(m) - 1]}` : '—'; };

/** Palabras de la búsqueda, sin los signos que rompen el filtro de PostgREST. Exportada para pruebas. */
export function palabrasDe(texto) {
  return String(texto || '').toLowerCase().replace(/[%_,()*\\"']/g, ' ').split(/\s+/).filter((p) => p.length >= 2).slice(0, 5);
}
/** Tipo de renglón con las palabras del dashboard. */
export function tipoDe(r) {
  if (r.movimiento_venta === 'Devolucion Venta') return /nota credito/i.test(r.instruccion || '') ? 'Nota de crédito' : 'Devolución';
  if (r.movimiento_venta === 'Bonificacion Venta') return 'Bonificación';
  return 'Factura';
}

export function useBuscarVentas(texto, anio) {
  const palabras = useMemo(() => palabrasDe(texto), [texto]);
  const activa = palabras.join(' ').length >= 3;
  const q = useQuery({
    queryKey: ['sellin', 'buscar-ventas', anio, palabras.join(' ')],
    enabled: activa,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      let c = supabase.from('v_erp_ventas_buscar').select('venta_id,venta_renglon,periodo,folio,referencia,movimiento_venta,instruccion,cliente_nombre,vendedor,articulo,descripcion,piezas,precio,monto').eq('anio', anio);
      for (const p of palabras) c = c.ilike('texto', `%${p}%`);
      const { data, error } = await c.order('periodo', { ascending: false }).limit(300);
      if (error) throw error;
      return data || [];
    },
  });
  return { activa, filas: q.data || [], cargando: activa && q.isLoading, error: q.error || null };
}

export function ResultadosVentas({ filas }) {
  const { theme } = useTheme();
  const columnas = useMemo(() => [
    { key: 'periodo', label: 'Fecha', align: 'left', width: 58, sort: true, render: (r) => fecha(r.periodo) },
    { key: 'folio', label: 'Factura', align: 'left', width: 92, mono: true, bold: true, sort: true, render: (r) => <span title={r.referencia || ''}>{r.folio || '—'}</span> },
    { key: 'cliente_nombre', label: 'Cliente', align: 'left', sort: true, maxWidth: 200 },
    { key: 'vendedor', label: 'Vendedor', align: 'left', sort: true, maxWidth: 150, desde: 900, render: (r) => String(r.vendedor || '—').split(' ').slice(0, 2).join(' ') },
    { key: 'articulo', label: 'SKU', align: 'left', width: 96, mono: true, sort: true },
    { key: 'descripcion', label: 'Descripción', align: 'left', maxWidth: 230, desde: 1000, render: (r) => <span title={r.descripcion}>{r.descripcion || '—'}</span> },
    { key: 'tipo', label: 'Tipo', align: 'left', width: 96, desde: 760, render: (r) => { const t = tipoDe(r); return <span style={{ color: t === 'Factura' ? theme.textMuted : theme.red }}>{t}</span>; } },
    // Piezas con la regla única (erp_piezas_netas): la factura suma, la devolución resta y la bonificación no mueve piezas.
    { key: 'piezas', label: 'Piezas', align: 'right', width: 64, sort: true, render: (r) => (N(r.piezas) ? <span style={{ color: N(r.piezas) < 0 ? theme.red : undefined }}>{fmtInt(r.piezas)}</span> : '—'), renderTotal: (v) => fmtInt(v) },
    { key: 'precio', label: 'Precio', align: 'right', width: 84, sort: true, desde: 760, render: (r) => fmtPesos(r.precio) },
    { key: 'monto', label: '$', align: 'right', width: 96, sort: true, bold: true, render: (r) => <span style={{ color: N(r.monto) < 0 ? theme.red : undefined }}>{fmtPesos(r.monto)}</span>, renderTotal: (v) => fmtPesos(v) },
  ], [theme]);
  const [orden, setOrden] = useState(null);
  const ordenadas = useMemo(() => {
    if (!orden) return filas;
    const s = orden.dir === 'asc' ? 1 : -1, k = orden.col, num = k === 'piezas' || k === 'precio' || k === 'monto';
    return filas.slice().sort((a, b) => (num ? N(a[k]) - N(b[k]) : String(a[k] || '').localeCompare(String(b[k] || ''))) * s);
  }, [filas, orden]);
  // Las piezas del total sólo cuentan facturas y devoluciones (una bonificación no mueve piezas).
  const totales = useMemo(() => ({ periodo: `${filas.length}${filas.length >= 300 ? '+' : ''}`, piezas: filas.reduce((s, r) => s + (r.movimiento_venta === 'Bonificacion Venta' ? 0 : (r.movimiento_venta === 'Devolucion Venta' ? -1 : 1) * Math.abs(N(r.piezas))), 0), monto: filas.reduce((s, r) => s + N(r.monto), 0) }), [filas]);
  return (
    <TablaCompacta columnas={columnas} filas={ordenadas} rowKey={(r) => `${r.venta_id}-${r.venta_renglon}`} totales={totales} dense maxHeight={360}
      orden={orden || undefined} onSort={(col) => setOrden((p) => (p?.col !== col ? { col, dir: 'desc' } : { col, dir: p.dir === 'desc' ? 'asc' : 'desc' }))}
      vacio="Nada con esa búsqueda en este año." />
  );
}

export default function BuscadorVentas({ anio, anios = [] }) {
  const { theme } = useTheme();
  const [texto, setTexto] = useState('');
  const [listo, setListo] = useState('');
  const [anioSel, setAnioSel] = useState(anio);
  useEffect(() => { setAnioSel(anio); }, [anio]);
  useEffect(() => { const t = setTimeout(() => setListo(texto), 350); return () => clearTimeout(t); }, [texto]);
  const b = useBuscarVentas(listo, anioSel);
  const lista = anios.length ? anios : [anio, anio - 1];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 260px', maxWidth: 420, minHeight: 34, padding: '0 12px', borderRadius: 999, background: 'rgba(120,120,128,0.12)' }}>
          <Search size={14} color={theme.textMuted} />
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Factura, SKU, cliente o vendedor" aria-label="Buscar ventas"
            style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', background: 'transparent', color: theme.text, fontFamily: TYPO.fontText, fontSize: 13 }} />
          {texto && <button type="button" aria-label="Borrar" onClick={() => setTexto('')} style={{ border: 0, background: 'none', padding: 2, cursor: 'pointer', color: theme.textMuted, display: 'flex' }}><X size={14} /></button>}
        </label>
        <div role="group" aria-label="Año" style={{ display: 'inline-flex', gap: 2, padding: 2, borderRadius: 999, background: 'rgba(120,120,128,0.12)' }}>
          {lista.map((y) => <button key={y} type="button" aria-pressed={y === anioSel} onClick={() => setAnioSel(y)} style={{ border: 0, borderRadius: 999, padding: '5px 11px', cursor: 'pointer', background: y === anioSel ? theme.surface : 'transparent', color: y === anioSel ? theme.text : theme.textMuted, fontFamily: TYPO.fontText, fontSize: 12, fontWeight: 600 }}>{y}</button>)}
        </div>
        {b.activa && !b.cargando && <span style={{ fontSize: 11.5, color: theme.textMuted }}>{b.filas.length >= 300 ? 'primeros 300' : `${b.filas.length} renglones`}</span>}
      </div>
      {b.error && <div style={{ fontSize: 12, color: theme.red }}>No se pudo buscar: {String(b.error.message || b.error)}</div>}
      {b.cargando && <Skeleton h={120} r={10} />}
      {b.activa && !b.cargando && !b.error && <ResultadosVentas filas={b.filas} />}
    </div>
  );
}
