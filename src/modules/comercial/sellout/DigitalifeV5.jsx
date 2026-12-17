// Piezas del Sell out de Digitalife v5 (2026-12-17, maqueta Qd2ExstajEmBWXjDKGX3uT aprobada por Fernando):
// pay chico de inventario (familia · marca), las dos tarjetas de ensambles y el desglose del SKU.
// Esta pantalla la ve el cliente: el costo que se pinta es EL SUYO (costo convenio) y el margen es el suyo; lo que
// le facturamos nosotros y los apoyos de Pagos sólo salen para internos.
import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAll } from '../../../lib/queries';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Pill, Boton } from '../../../components/kit';
import { RELLENO } from '../../../components/kit/EstiloV5';
import { compacto, isoLocal, fechaCorta } from '../../../lib/format';
import { usePrecioCostoSku } from './PrecioCosto';
import { ventaPorSemana, semanasPcel, margenCliente, diasDe, tonoDias } from './digitalife';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const int = (n) => (n == null || !isFinite(n) ? '—' : Math.round(n).toLocaleString('es-MX'));
const peso = (n) => (n == null || !isFinite(n) || n === 0 ? '—' : `$${Math.round(n).toLocaleString('en-US')}`);
const num = { fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' };

export const Caja = ({ children, style }) => <div style={{ background: RELLENO, borderRadius: 22, padding: '14px 16px', minWidth: 0, ...style }}>{children}</div>;
export const Titulo = ({ children, derecha }) => {
  const { theme } = useTheme();
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
      <span style={{ fontSize: 13, fontWeight: 500, color: theme.textMuted }}>{children}</span>
      {derecha}
    </div>
  );
};
const Punto = ({ color, children }) => {
  const { theme } = useTheme();
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: theme.textMuted }}><span style={{ width: 8, height: 8, borderRadius: 99, background: color }} />{children}</span>;
};
export const Nota = ({ children }) => {
  const { theme } = useTheme();
  return <div style={{ background: `${theme.accent || '#007AFF'}1F`, borderRadius: 14, padding: '9px 12px', fontSize: 12.5, lineHeight: 1.4, marginTop: 12, color: theme.text }}>{children}</div>;
};
export function PillDias({ dias, stock, vende, objetivo = 90 }) {
  if (!(stock > 0)) return vende ? <Pill tone="red" size="xs">agotado</Pill> : <span style={{ opacity: 0.4 }}>—</span>;
  if (dias == null) return <Pill tone="orange" size="xs">sin venta</Pill>;
  return <Pill tone={tonoDias(dias, objetivo)} size="xs">{int(dias)} d</Pill>;
}

/** Pay chico con leyenda: filas = [{ name, valor, color, fijo }] (`fijo` = no filtra, p. ej. «Otras»). */
export function PayChico({ titulo, filas = [], selected, onSelect, pie = 'en su piso', nota = null, vacio = 'Sin inventario reportado' }) {
  const { theme } = useTheme();
  const total = filas.reduce((s, f) => s + f.valor, 0);
  const size = 132, c = size / 2, ro = 64, ri = 44;
  let acc = 0;
  const arcos = total > 0 ? filas.filter((f) => f.valor > 0).map((f) => {
    const a0 = (acc / total) * Math.PI * 2 - Math.PI / 2; acc += f.valor;
    const a1 = Math.max(a0 + 0.001, (acc / total) * Math.PI * 2 - Math.PI / 2 - (filas.length > 1 ? 0.02 : 0.0001));
    const g = a1 - a0 > Math.PI ? 1 : 0, p = (r, a) => `${c + r * Math.cos(a)} ${c + r * Math.sin(a)}`;
    return { f, d: `M${p(ro, a0)}A${ro} ${ro} 0 ${g} 1 ${p(ro, a1)}L${p(ri, a1)}A${ri} ${ri} 0 ${g} 0 ${p(ri, a0)}Z` };
  }) : [];
  const toca = (f) => { if (onSelect && !f.fijo) onSelect(selected === f.name ? null : f.name); };
  return (
    <Caja>
      <Titulo derecha={selected ? <button type="button" onClick={() => onSelect(null)} style={{ border: 0, background: 'none', color: theme.accent, fontSize: 11.5, cursor: 'pointer', padding: 0 }}>Ver todo</button> : null}>{titulo}</Titulo>
      {total <= 0 ? <div style={{ fontSize: 12, color: theme.textMuted, padding: '20px 0' }}>{vacio}</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
            <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
              {arcos.map(({ f, d }) => <path key={f.name} d={d} fill={f.color} opacity={selected && selected !== f.name ? 0.3 : 1} style={{ cursor: f.fijo ? 'default' : 'pointer' }} onClick={() => toca(f)} />)}
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
              <span style={{ ...num, fontSize: 13, fontWeight: 700 }} title={peso(total)}>${compacto(total)}</span>
              <span style={{ fontSize: 9.5, color: theme.textMuted }}>{pie}</span>
            </div>
          </div>
          <div style={{ alignSelf: 'stretch', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {filas.map((f) => (
              <div key={f.name} onClick={() => toca(f)} title={f.fijo ? undefined : 'Tocar filtra la tabla'}
                style={{ display: 'grid', gridTemplateColumns: '9px minmax(0,1fr) auto 32px', gap: 6, alignItems: 'center', fontSize: 12, padding: '2px 4px', borderRadius: 7, cursor: f.fijo ? 'default' : 'pointer', opacity: selected && selected !== f.name ? 0.45 : 1, background: selected === f.name ? `${f.color}26` : 'transparent' }}>
                <span style={{ width: 9, height: 9, borderRadius: 99, background: f.color }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                <span style={{ ...num, fontWeight: 600 }}>${compacto(f.valor)}</span>
                <span style={{ ...num, color: theme.textMuted, textAlign: 'right' }}>{total > 0 ? Math.round(f.valor / total * 100) : 0}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    {nota && total > 0 ? <div style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 8, lineHeight: 1.45 }}>{nota}</div> : null}
    </Caja>
  );
}

/** Dos tarjetas: PCs armadas por mes (1 · 2 · 3 o más componentes nuestros) y componentes que se van en PCs. */
export function EnsamblesV5({ P, pcMes = [], mezcla, mesRef, mesActual, componentes = [], descripcionDe = () => '', rangoTxt = '' }) {
  const { theme } = useTheme();
  const max = Math.max(1, ...pcMes.map((m) => m.pcs));
  const col = [P.purple, P.accent, P.green];
  const agotados = componentes.filter((c) => !(c.stock > 0)).length;
  return (
    <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
      <Caja>
        <Titulo derecha={<span style={{ display: 'inline-flex', gap: 12, flexWrap: 'wrap' }}><Punto color={col[0]}>1 componente nuestro</Punto><Punto color={col[1]}>2</Punto><Punto color={col[2]}>3 o más</Punto></span>}>PCs armadas por mes</Titulo>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 150 }}>
          {pcMes.map((m) => (
            <div key={m.mes} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', opacity: m.mes > mesActual ? 0.3 : m.mes === mesActual ? 0.6 : 1 }} title={`${MESES[m.mes - 1]} · ${int(m.pcs)} PCs · ${int(m.c1)} con 1 · ${int(m.c2)} con 2 · ${int(m.c3)} con 3 o más`}>
              <span style={{ ...num, fontSize: 11, fontWeight: 600, marginBottom: 3 }}>{m.pcs > 0 ? int(m.pcs) : ''}</span>
              <div style={{ width: '70%', maxWidth: 30, display: 'flex', flexDirection: 'column-reverse', borderRadius: 5, overflow: 'hidden', height: `${Math.round(m.pcs / max * 112)}px`, minHeight: m.pcs > 0 ? 2 : 0 }}>
                {[m.c1, m.c2, m.c3].map((v, k) => (v > 0 ? <div key={k} style={{ background: col[k], flex: `${v} 0 0` }} /> : null))}
              </div>
              <span style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 4 }}>{MESES[m.mes - 1]}</span>
            </div>
          ))}
        </div>
        {mezcla && mezcla.pcs > 0 && mezcla.gabinete > 0 ? (
          <Nota>En {MESES_LARGO[mesRef - 1]} <b>{int(mezcla.gabinete)} de {int(mezcla.pcs)} PCs</b> llevaron gabinete nuestro y {mezcla.fuente > 0 ? <>sólo <b>{int(mezcla.fuente)}</b> llevaron</> : <><b>ninguna</b> llevó</>} también fuente de poder nuestra.{mezcla.monitor > 0 ? <> Con monitor salieron <b>{int(mezcla.monitor)}</b>.</> : null}</Nota>
        ) : null}
      </Caja>
      <Caja>
        <Titulo>Componentes que se van en PCs{rangoTxt ? ` · ${rangoTxt}` : ''}</Titulo>
        {componentes.length === 0 ? <div style={{ fontSize: 12, color: theme.textMuted, padding: '20px 0' }}>Sin ensambles en esos meses</div> : (
          <div style={{ display: 'grid', gap: 3, fontSize: 12.5 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '84px minmax(0,1fr) 56px 64px 72px', gap: 8, padding: '0 8px', fontSize: 11, color: theme.textMuted }}>
              <span>SKU</span><span>Producto</span><span style={{ textAlign: 'right' }}>En PCs</span><span style={{ textAlign: 'right' }}>Inventario</span><span style={{ textAlign: 'right' }}>Le alcanza</span>
            </div>
            {componentes.map((c, i) => (
              <div key={c.sku} style={{ display: 'grid', gridTemplateColumns: '84px minmax(0,1fr) 56px 64px 72px', gap: 8, alignItems: 'center', padding: '5px 8px', borderRadius: 10, background: i % 2 ? 'transparent' : RELLENO }}>
                <b style={{ fontWeight: 600 }}>{c.sku}</b>
                <span style={{ color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={descripcionDe(c.sku)}>{descripcionDe(c.sku)}</span>
                <span style={{ ...num, textAlign: 'right' }}>{int(c.enPcs)}</span>
                <span style={{ ...num, textAlign: 'right' }}>{int(c.stock)}</span>
                <span style={{ textAlign: 'right' }}><PillDias dias={c.dias} stock={c.stock} vende /></span>
              </div>
            ))}
          </div>
        )}
        {agotados > 0 ? <Nota>{agotados === 1 ? <>Uno de los componentes que más usan para armar está <b>agotado</b> en su inventario.</> : <><b>{agotados}</b> de los componentes que más usan para armar están <b>agotados</b> en su inventario.</>}</Nota> : null}
      </Caja>
    </div>
  );
}

export function useSemanasSku(clienteKey, sku, anio) {
  return useQuery({
    queryKey: ['so_dl_semanas', clienteKey, sku],
    enabled: !!sku,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const desde = isoLocal(new Date(Date.now() - 100 * 86400000));
      const [ventas, ens, fotos] = await Promise.all([
        fetchAll('sellout_detalle', 'fecha,cantidad', (q) => q.eq('cliente', clienteKey).eq('no_parte', sku).gte('fecha', desde)),
        fetchAll('sellout_ensambles', 'fecha,cantidad', (q) => q.eq('cliente', clienteKey).eq('sku', sku).gte('fecha', desde)).catch(() => []),
        fetchAll('inventario_cliente', 'anio,semana,stock', (q) => q.eq('cliente', clienteKey).eq('sku', sku).gte('anio', anio - 1)),
      ]);
      return ventaPorSemana(ventas, ens, fotos, 12);
    },
  });
}

/** Barras de venta por semana (suelto y en PCs) con el inventario de cada semana debajo. */
export function BarrasSemana({ semanas, P }) {
  const { theme } = useTheme();
  const maxS = Math.max(1, ...semanas.map((s) => s.pz + s.ens));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${semanas.length}, minmax(0, 1fr))`, gap: 4, alignItems: 'end' }}>
      {semanas.map((s) => {
        const t = s.pz + s.ens;
        return (
          <div key={`${s.anio}-${s.semana}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }} title={`Semana ${s.semana} · ${int(t)} pz${s.ens ? ` (${int(s.ens)} en PCs)` : ''}${s.stock != null ? ` · inventario ${int(s.stock)}` : ''}`}>
            <div style={{ height: 100, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end' }}>
              <span style={{ ...num, fontSize: 11, fontWeight: 600, marginBottom: 3 }}>{t > 0 ? int(t) : ''}</span>
              <div style={{ width: '64%', maxWidth: 26, display: 'flex', flexDirection: 'column-reverse', borderRadius: 5, overflow: 'hidden', height: `${Math.round(t / maxS * 78)}px`, minHeight: t > 0 ? 2 : 0 }}>
                {s.pz > 0 ? <div style={{ background: P.accent, flex: `${s.pz} 0 0` }} /> : null}
                {s.ens > 0 ? <div style={{ background: P.purple, flex: `${s.ens} 0 0` }} /> : null}
              </div>
            </div>
            <span style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 4 }}>s{s.semana}</span>
            <span style={{ ...num, fontSize: 10.5, color: s.stock === 0 ? P.red : theme.text, opacity: s.stock == null ? 0.35 : 0.8 }}>{s.stock == null ? '·' : int(s.stock)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Sólo internos: a cuánto le facturamos nosotros y el atajo a Pagos (el cliente no ve esta tira). */
function TiraInterna({ pc, costo, P, clienteKey, sku }) {
  const { theme } = useTheme();
  if (!pc?.promFacturado && !pc?.ultima) return null;
  const dif = pc.promFacturado && costo ? pc.promFacturado - costo : null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 10, fontSize: 12, color: theme.textMuted }}>
      <Pill tone="gray" size="xs">sólo internos</Pill>
      {pc.promFacturado ? <span>Le facturamos en promedio <b style={{ color: theme.text }}>{peso(pc.promFacturado)}</b>{pc.promBase ? ` (${pc.promBase})` : ''}</span> : null}
      {pc.ultima ? <span>· última factura <b style={{ color: theme.text }}>{peso(pc.ultima.precio)}</b> el {fechaCorta(pc.ultima.fecha)}</span> : null}
      {dif != null && Math.abs(dif) >= 1 ? <span>· su costo está <b style={{ color: dif > 0 ? P.green : P.red }}>{peso(Math.abs(dif))}</b> {dif > 0 ? 'abajo (apoyo aplicado)' : 'arriba'}</span> : null}
      <span style={{ marginLeft: 'auto' }}><Boton size="sm" onClick={() => window.dispatchEvent(new CustomEvent('acteck:navegar', { detail: { pagina: 'pagos', clienteKey, extra: { sku } } }))}>Ver en Pagos</Boton></span>
    </div>
  );
}

export function Dato({ k, v, s, color }) {
  const { theme } = useTheme();
  return (
    <div style={{ background: theme.surface, borderRadius: 16, padding: '11px 14px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k}</div>
      <div style={{ ...num, fontSize: 21, fontWeight: 700, lineHeight: 1.2, color: color || theme.text }}>{v}</div>
      {s ? <div style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>{s}</div> : null}
    </div>
  );
}

/**
 * Desglose del SKU: precio de venta actual y promedio de Digitalife, su costo (convenio) y su margen promedio;
 * venta por semana con el inventario de cada semana; inventario por sucursal.
 */
export function DrillDigitalife({ clienteKey, P, skuRow, inv, anio, venta3, dias3, invSuc = [], ensAnio = 0, totalAnio = 0, interno = false, onClose }) {
  const { theme } = useTheme();
  const sku = skuRow.sku;
  const { data: pc } = usePrecioCostoSku(clienteKey, sku, anio);
  const { data: semanas = [], isLoading } = useSemanasSku(clienteKey, sku, anio);
  const precioActual = Number(inv?.precio_venta) || Number(pc?.ultimaFoto?.venta) || 0;
  const costo = Number(inv?.costo_convenio) || Number(pc?.ultimaFoto?.convenio) || 0;
  // Precio al que vende suelto (las piezas en PCs llevan monto estimado, no cuentan para el promedio).
  const precioProm = venta3?.pzSuelto > 0 && venta3.montoSuelto > 0 ? venta3.montoSuelto / venta3.pzSuelto : (venta3?.pz > 0 && venta3.monto > 0 ? venta3.monto / venta3.pz : 0);
  const margen = margenCliente(precioProm || precioActual, costo);
  const margenHoy = margenCliente(precioActual, costo);
  const dias = inv?.stock > 0 ? diasDe(inv.stock, venta3?.pz || 0, dias3) : null;
  const hayEns = semanas.some((s) => s.ens > 0);
  const desde = pc?.igualDesde && pc.igualDesde.anio === anio ? `igual desde la semana ${pc.igualDesde.semana}` : null;
  return (
    <div style={{ background: RELLENO, borderRadius: 22, padding: 14, margin: '6px 0 10px', whiteSpace: 'normal', textAlign: 'left' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{sku}</span>
          <span style={{ color: theme.textMuted, fontSize: 12.5 }}> · {skuRow.descripcion || ''}</span>
        </div>
        <button type="button" onClick={(e) => { e.stopPropagation(); onClose(); }} title="Cerrar" style={{ border: 0, background: theme.surface, color: theme.text, width: 28, height: 28, borderRadius: 99, cursor: 'pointer', flex: 'none' }}>✕</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
        <Dato k="Precio de venta actual" v={precioActual ? peso(precioActual) : '—'} s="sin IVA · su último reporte" />
        <Dato k="Precio promedio de venta" v={precioProm ? peso(precioProm) : '—'} s={precioProm ? `últimos 3 meses cerrados · ${int(venta3.pz)} pz` : 'sin venta en 3 meses'} />
        <Dato k="Costo de Digitalife" v={costo ? peso(costo) : '—'} s={desde || 'costo convenio de su inventario'} />
        <Dato k="Margen promedio de Digitalife" v={margen ? `${margen.pct.toFixed(0)} %` : '—'} color={margen ? (margen.pct < 0 ? P.red : margen.pct < 10 ? P.orange : theme.text) : undefined}
          s={margen ? <>{peso(margen.porPieza)} por pieza{margenHoy && precioProm ? ` · al precio actual ${margenHoy.pct.toFixed(0)} %` : ''}</> : 'falta precio o costo'} />
      </div>
      <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', gap: 10, marginTop: 10 }}>
        <div style={{ background: theme.surface, borderRadius: 16, padding: '11px 14px', minWidth: 0 }}>
          <Titulo derecha={hayEns ? <span style={{ display: 'inline-flex', gap: 12 }}><Punto color={P.accent}>suelto</Punto><Punto color={P.purple}>en PCs</Punto></span> : null}>Venta por semana · piezas, y abajo su inventario de esa semana</Titulo>
          {isLoading ? <div style={{ height: 150, fontSize: 12, color: theme.textMuted }}>Cargando…</div> : semanas.length === 0 ? <div style={{ height: 60, fontSize: 12, color: theme.textMuted }}>Sin venta en las últimas semanas</div> : (
            <BarrasSemana semanas={semanas} P={P} />
          )}
        </div>
        <div style={{ background: theme.surface, borderRadius: 16, padding: '11px 14px', minWidth: 0 }}>
          <Titulo>Le quedan</Titulo>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ ...num, fontSize: 21, fontWeight: 700 }}>{int(inv?.stock || 0)} pz</span>
            <PillDias dias={dias} stock={inv?.stock || 0} vende={venta3?.pz > 0} />
            {inv?.dias_sin_venta != null ? <span style={{ fontSize: 11.5, color: theme.textMuted }}>última venta hace {int(inv.dias_sin_venta)} d</span> : null}
          </div>
          {invSuc.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))', gap: 6, marginTop: 10 }}>
              {invSuc.slice(0, 8).map((s) => (
                <div key={s.sucursal} style={{ background: RELLENO, borderRadius: 10, padding: '5px 6px', textAlign: 'center' }}>
                  <div style={{ fontSize: 10.5, color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.sucursal}>{s.sucursal}</div>
                  <div style={{ ...num, fontSize: 13, fontWeight: 700 }}>{int(s.stock)}</div>
                </div>
              ))}
            </div>
          ) : <div style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 8 }}>Sin detalle por sucursal en su último reporte.</div>}
          {ensAnio > 0 ? <div style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 10 }}>En {anio}: <b style={{ color: theme.text }}>{int(totalAnio - ensAnio)}</b> pz sueltas y <b style={{ color: P.purple }}>{int(ensAnio)}</b> dentro de PCs.</div> : null}
        </div>
      </div>
      {interno ? <TiraInterna pc={pc} costo={costo} P={P} clienteKey={clienteKey} sku={sku} /> : null}
    </div>
  );
}

function useSemanasPcel(codigos, anio) {
  const llave = [...codigos].sort().join(',');
  return useQuery({
    queryKey: ['so_pcel_semanas', llave],
    enabled: codigos.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const filas = await fetchAll('sellout_pcel', 'anio,semana,vta_semana,inventario,costo_promedio', (q) => q.in('sku', codigos).gte('anio', anio - 1));
      return semanasPcel(filas, 12);
    },
  });
}

/**
 * Desglose del SKU en PCEL. PCEL no manda su precio de venta: no hay precio ni margen; lo que sí manda es su costo
 * promedio, su venta e inventario por semana, y lo que trae en tránsito y en back order.
 */
export function DrillPcel({ clienteKey, P, skuRow, inv, anio, venta3, dias3, codigos = [], interno = false, onClose }) {
  const { theme } = useTheme();
  const sku = skuRow.sku;
  const { data: pc } = usePrecioCostoSku(clienteKey, sku, anio);
  const { data, isLoading } = useSemanasPcel(codigos, anio);
  const semanas = data?.semanas || [];
  const costo = Number(inv?.costo_convenio) || data?.costoHoy || 0;
  const dias = inv?.stock > 0 ? diasDe(inv.stock, venta3?.pz || 0, dias3) : null;
  const prom12 = semanas.length ? semanas.reduce((x, w) => x + w.pz, 0) / semanas.length : null;
  const cambio = data?.costoAntes && costo && Math.abs(costo - data.costoAntes) >= 1 ? costo - data.costoAntes : null;
  return (
    <div style={{ background: RELLENO, borderRadius: 22, padding: 14, margin: '6px 0 10px', whiteSpace: 'normal', textAlign: 'left' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{sku}</span>
          <span style={{ color: theme.textMuted, fontSize: 12.5 }}> · {skuRow.descripcion || ''}{codigos.length ? ` · clave PCEL ${codigos.join(', ')}` : ''}</span>
        </div>
        <button type="button" onClick={(e) => { e.stopPropagation(); onClose(); }} title="Cerrar" style={{ border: 0, background: theme.surface, color: theme.text, width: 28, height: 28, borderRadius: 99, cursor: 'pointer', flex: 'none' }}>✕</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
        <Dato k="Costo promedio de PCEL" v={costo ? peso(costo) : '—'} s={cambio != null ? <>{cambio < 0 ? 'bajó' : 'subió'} {peso(Math.abs(cambio))} en 12 semanas</> : 'de su último reporte'} />
        <Dato k="Sell out · 3 meses cerrados" v={`${int(venta3?.pz || 0)} pz`} s={venta3?.monto > 0 ? `${peso(venta3.monto)} a su costo` : 'sin venta'} />
        <Dato k="Le quedan" v={`${int(inv?.stock || 0)} pz`} s={<span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><PillDias dias={dias} stock={inv?.stock || 0} vende={venta3?.pz > 0} />{inv?.valor > 0 ? `${peso(inv.valor)} a su costo` : ''}</span>} />
        <Dato k="Venta por semana" v={prom12 != null ? `${prom12 >= 10 ? int(prom12) : prom12.toFixed(1).replace('.0', '')} pz` : '—'} s={semanas.length ? `promedio de ${semanas.length} semanas · la última ${int(semanas[semanas.length - 1].pz)} pz` : 'sin reporte semanal'} />
      </div>
      <div style={{ background: theme.surface, borderRadius: 16, padding: '11px 14px', minWidth: 0, marginTop: 10 }}>
        <Titulo>Venta por semana · piezas, y abajo su inventario de esa semana</Titulo>
        {isLoading ? <div style={{ height: 150, fontSize: 12, color: theme.textMuted }}>Cargando…</div> : semanas.length === 0 ? <div style={{ height: 60, fontSize: 12, color: theme.textMuted }}>Sin reporte semanal de este producto</div> : <BarrasSemana semanas={semanas} P={P} />}
      </div>
      {interno ? <TiraInterna pc={pc} costo={costo} P={P} clienteKey={clienteKey} sku={sku} /> : null}
    </div>
  );
}
