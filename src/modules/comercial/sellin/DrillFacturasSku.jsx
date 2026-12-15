// Desglose de un SKU en el Sell in del cliente propio (v5 · 2026-12-15): de qué factura salió cada compra (fecha, folio,
// referencia, piezas, precio) y cuánto inventario le queda al cliente. Sin costo ni margen: esta pestaña la ve el cliente.
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { RELLENO } from '../../../components/kit/EstiloV5';
import { money } from '../../../lib/format.js';

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaCorta = (iso) => { const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number); return y ? `${d} ${MES[m - 1]} ${y}` : '—'; };
const precio = (n) => (n == null ? '—' : `$${Math.abs(Number(n)).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

/** Renglones del ERP → facturas y devoluciones del producto, la más reciente primero. Puro. */
export function facturasDeSku(rows = []) {
  return rows
    .map((r) => {
      const dev = r.movimiento_venta !== 'Factura';
      const pz = Math.abs(Number(r.unidades ?? r.piezas) || 0) * (dev ? -1 : 1);
      return { fecha: String(r.periodo || '').slice(0, 10), folio: r.folio || '—', referencia: r.referencia || '', dev, piezas: pz, precio: Math.abs(Number(r.precio_unidad_pesos) || 0), monto: Number(r.monto_venta_pesos) || 0 };
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Último precio facturado y el anterior distinto (para ver si le cambió el precio). Puro. */
export function cambioDePrecio(facturas = []) {
  const f = facturas.filter((x) => !x.dev && x.precio > 0);
  if (!f.length) return null;
  const ultimo = f[0];
  const antes = f.find((x) => Math.abs(x.precio - ultimo.precio) > 0.005);
  return { ultimo: ultimo.precio, fecha: ultimo.fecha, antes: antes?.precio ?? null, pct: antes ? ((ultimo.precio - antes.precio) / antes.precio) * 100 : null };
}

export default function DrillFacturasSku({ sku, clienteKey, nombre, inventario }) {
  const { theme } = useTheme();
  const anio = new Date().getFullYear();
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['sellin', 'facturas-sku', clienteKey, sku], staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from('erp_ventas')
        .select('periodo,folio,referencia,movimiento_venta,unidades,piezas,precio_unidad_pesos,monto_venta_pesos')
        .eq('cliente_key', clienteKey).eq('articulo', sku).gte('anio', anio - 1).neq('rama', 'SERVICIOS')
        .order('periodo', { ascending: false }).limit(200);
      if (error) throw error;
      return data || [];
    },
  });
  const { data: fotos = [] } = useQuery({
    queryKey: ['sellin', 'inv-sku', clienteKey, sku], staleTime: 5 * 60 * 1000, enabled: clienteKey !== 'pcel',
    queryFn: async () => {
      const { data } = await supabase.from('inventario_cliente').select('anio,semana,stock').eq('cliente', clienteKey).eq('sku', sku)
        .order('anio', { ascending: false }).order('semana', { ascending: false }).limit(2);
      return data || [];
    },
  });
  const facturas = facturasDeSku(rows);
  const cambio = cambioDePrecio(facturas);
  const delAnio = facturas.filter((f) => f.fecha.startsWith(String(anio)));
  const pzAnio = delAnio.reduce((s, f) => s + f.piezas, 0);
  const ultimaCompra = facturas.find((f) => !f.dev);
  const hoy = fotos[0] || (inventario ? { stock: inventario.stock, semana: inventario.semana } : null);
  const antes = fotos[1] || null;
  const baja = hoy && antes ? Number(antes.stock) - Number(hoy.stock) : null;

  const caja = { background: theme.surface, borderRadius: 16, padding: 12, minWidth: 0 };
  const titulo = { fontFamily: TYPO.fontDisplay, fontSize: 13.5, fontWeight: 600, marginBottom: 6 };
  const th = { fontSize: 11, fontWeight: 600, color: theme.textMuted, padding: '3px 8px', textAlign: 'right', whiteSpace: 'nowrap' };
  const td = { fontSize: 12, padding: '4px 8px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };
  const dato = (k, v, color) => (
    <div style={{ background: RELLENO, borderRadius: 12, padding: '8px 10px', minWidth: 0 }}>
      <div style={{ fontSize: 11, color: theme.textMuted }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 16, fontWeight: 700, color: color || theme.text }}>{v}</div>
    </div>
  );

  return (
    <div className="rej-2-1" style={{ position: 'sticky', left: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', gap: 10, padding: 10, background: RELLENO, borderRadius: '0 0 18px 18px', textAlign: 'left' }}>
      <div style={caja}>
        <div style={titulo}>Facturas de este producto <span style={{ fontWeight: 400, fontSize: 11.5, color: theme.textMuted }}>· {anio - 1} y {anio}</span></div>
        {isLoading ? <div style={{ fontSize: 12, color: theme.textMuted }}>Buscando facturas…</div>
          : !facturas.length ? <div style={{ fontSize: 12, color: theme.textMuted }}>Sin facturas de este producto en {anio - 1} ni {anio}.</div>
          : (
            <div className="caja-alta" style={{ maxHeight: 230, overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr>
                  <th style={{ ...th, textAlign: 'left' }}>Fecha</th><th style={{ ...th, textAlign: 'left' }}>Factura</th><th style={{ ...th, textAlign: 'left' }}>Referencia</th>
                  <th style={th}>Piezas</th><th style={th}>Precio</th><th style={th}>Monto</th>
                </tr></thead>
                <tbody>
                  {facturas.map((f, i) => (
                    <tr key={i} style={{ color: f.dev ? theme.red : theme.text }}>
                      <td style={{ ...td, textAlign: 'left' }}>{fechaCorta(f.fecha)}</td>
                      <td style={{ ...td, textAlign: 'left', fontWeight: 600 }}>{f.folio}</td>
                      <td style={{ ...td, textAlign: 'left', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }} title={f.referencia}>{f.dev ? `Devolución · ${f.referencia.replace(/^Factura\s*/i, '')}` : f.referencia || '—'}</td>
                      <td style={td}>{f.piezas.toLocaleString('es-MX')}</td>
                      <td style={td}>{precio(f.precio)}</td>
                      <td style={td}>{f.monto < 0 ? '−' : ''}{money(Math.abs(f.monto))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {cambio ? (
          <div style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 6 }}>
            Última factura a {precio(cambio.ultimo)}{cambio.antes ? <> · antes {precio(cambio.antes)} (<span style={{ color: cambio.pct < 0 ? theme.red : theme.green }}>{cambio.pct > 0 ? '+' : ''}{cambio.pct.toFixed(1)}%</span>)</> : ' · mismo precio en todas'}
          </div>
        ) : null}
      </div>
      <div style={caja}>
        <div style={titulo}>Inventario de {nombre}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {dato(hoy ? `Le quedan · semana ${hoy.semana ?? '—'}` : 'Le quedan', hoy ? `${Number(hoy.stock).toLocaleString('es-MX')} pz` : 'sin dato', hoy && Number(hoy.stock) === 0 ? theme.red : undefined)}
          {dato('Semana anterior', antes ? `${Number(antes.stock).toLocaleString('es-MX')} pz` : '—')}
          {dato(`Le facturamos en ${anio}`, `${pzAnio.toLocaleString('es-MX')} pz`)}
          {dato('Última compra', ultimaCompra ? fechaCorta(ultimaCompra.fecha).replace(` ${anio}`, '') : '—')}
        </div>
        {baja != null ? (
          <div style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 8 }}>
            {baja > 0 ? <>Bajó {baja.toLocaleString('es-MX')} pz en una semana{Number(hoy.stock) > 0 ? `: a ese ritmo le quedan ${Math.max(1, Math.round(Number(hoy.stock) / baja))} semana${Math.round(Number(hoy.stock) / baja) > 1 ? 's' : ''}` : ''}.</>
              : baja < 0 ? <>Subió {Math.abs(baja).toLocaleString('es-MX')} pz contra la semana anterior.</> : 'Sin movimiento contra la semana anterior.'}
          </div>
        ) : null}
      </div>
    </div>
  );
}
