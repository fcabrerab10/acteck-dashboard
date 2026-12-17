// Piezas del Sell out de Dicotech v5 (2026-12-17, maqueta 5UHUC4bye9FvXmTh2TLNwd): lista de sucursales con su tira de
// meses (sustituye a la tarjeta «ventas por mes × sucursal»), vendedores y clientes finales del mes o del año, y el
// desglose del SKU (precio, su costo, a cuánto se lo facturamos, su margen, venta por semana y en qué sucursales se vende).
// Esta pantalla la ve el cliente: aquí no va nuestro costo ni nuestro margen.
import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAll } from '../../../lib/queries';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Pill, Boton, Segmented } from '../../../components/kit';
import { RELLENO } from '../../../components/kit/EstiloV5';
import { compacto, fechaCorta } from '../../../lib/format';
import { usePrecioCostoSku } from './PrecioCosto';
import { margenCliente, diasDe } from './digitalife';
import { Caja, Titulo, Nota, Dato, BarrasSemana, PillDias, useSemanasSku } from './DigitalifeV5';
import { rankingVendedores, rankingClientes, skuPorSucursal } from './dicotech';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const int = (n) => (n == null || !isFinite(n) ? '—' : Math.round(n).toLocaleString('es-MX'));
const peso = (n) => (n == null || !isFinite(n) || n === 0 ? '—' : `$${Math.round(n).toLocaleString('en-US')}`);
const corto = (n) => (n == null || !isFinite(n) || n === 0 ? '—' : `$${compacto(n)}`);
const pct = (n) => (n == null || !isFinite(n) ? '—' : `${n >= 0 ? '+' : ''}${Math.round(n)}%`);
const num = { fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' };
const der = { textAlign: 'right' };
const una = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };

/** Detalle del puente por sucursal, vendedor y cliente final (dos años: hace falta el anterior para saber quién es nuevo). */
export function useDimDicotech(anio, enabled = true) {
  return useQuery({
    queryKey: ['so_dicotech_dim', anio],
    enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: () => fetchAll('v_sellout_dicotech_dim_mes', 'anio,mes,cliente_nombre,vendedor_nombre,sucursal,cantidad,importe,tx', (q) => q.in('anio', [anio - 1, anio]), { fresco: true }),
  });
}

function Tres({ datos }) {
  const { theme } = useTheme();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBottom: 10 }}>
      {datos.map((d, i) => (
        <div key={i} style={{ background: theme.surface, borderRadius: 14, padding: '8px 12px', minWidth: 0 }}>
          <div style={{ ...num, fontSize: 17, fontWeight: 700 }}>{d.v}</div>
          <div style={{ fontSize: 11.5, color: theme.textMuted, lineHeight: 1.3 }}>{d.k}</div>
        </div>
      ))}
    </div>
  );
}

const Cab = ({ cols, children }) => {
  const { theme } = useTheme();
  return <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 10, padding: '0 10px 2px', fontSize: 11.5, color: theme.textMuted }}>{children}</div>;
};
const Ren = ({ cols, i, children, onClick, activo, title }) => {
  const { theme } = useTheme();
  return (
    <div onClick={onClick} title={title} role={onClick ? 'button' : undefined}
      style={{ display: 'grid', gridTemplateColumns: cols, gap: 10, alignItems: 'center', padding: '6px 10px', borderRadius: 12, fontSize: 12.5, cursor: onClick ? 'pointer' : undefined,
        background: activo ? `${theme.accent || '#007AFF'}2B` : i % 2 ? 'transparent' : theme.surface }}>{children}</div>
  );
};
const Barra = ({ v, max, color }) => {
  const { theme } = useTheme();
  return <span style={{ height: 6, borderRadius: 9, background: `${theme.text}14`, overflow: 'hidden', display: 'block' }}><span style={{ display: 'block', height: '100%', width: `${max > 0 ? Math.max(2, v / max * 100) : 0}%`, background: color || theme.accent || '#007AFF', borderRadius: 9 }} /></span>;
};

/**
 * Sucursales como lista. Cada renglón trae su tira de meses (más oscuro = más venta de esa sucursal), así que ya no
 * hace falta la tarjeta de ventas por mes × sucursal. Tocar una sucursal filtra vendedores y clientes finales.
 */
export function SucursalesLista({ P, filas = [], mesRef, hastaMes = 12, selected, onSelect, cargando = false }) {
  const { theme } = useTheme();
  const cols = 'minmax(0, 1.15fr) 86px minmax(110px, 1.5fr) 74px 52px 62px 46px 104px';
  const nMes = Math.max(1, Math.min(12, hastaMes));
  return (
    <Caja>
      <Titulo derecha={<span style={{ fontSize: 11.5, color: theme.textMuted }}>{selected ? <button type="button" onClick={() => onSelect(null)} style={{ border: 0, background: 'none', color: theme.accent, fontSize: 11.5, cursor: 'pointer', padding: 0 }}>Ver todas</button> : `${MESES[0].toLowerCase()} → ${MESES[nMes - 1].toLowerCase()} · más oscuro = más venta de esa sucursal`}</span>}>Sucursales</Titulo>
      {cargando ? <div style={{ fontSize: 12, color: theme.textMuted, padding: '18px 0' }}>Cargando sucursales…</div> : filas.length === 0 ? <div style={{ fontSize: 12, color: theme.textMuted, padding: '18px 0' }}>Sin detalle por sucursal</div> : (
        <div style={{ display: 'grid', gap: 3 }}>
          <Cab cols={cols}><span>Sucursal</span><span style={der}>Año</span><span>{MESES[0]} → {MESES[nMes - 1]}</span><span style={der}>{mesRef ? MESES[mesRef - 1] : 'Mes'}</span><span style={der}>vs {mesRef >= 2 ? MESES[mesRef - 2].toLowerCase() : 'ant.'}</span><span style={der}>Ticket</span><span style={der}>Vend.</span><span style={der}>Inventario</span></Cab>
          {filas.map((s, i) => {
            const max = Math.max(1, ...s.meses.slice(0, nMes));
            const color = s.tipo === 'fisica' ? P.accent : P.purple;
            return (
              <Ren key={s.key} cols={cols} i={i} onClick={() => onSelect(selected === s.key ? null : s.key)} activo={selected === s.key} title="Tocar filtra vendedores y clientes finales">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}><b style={{ fontWeight: 600, ...una }}>{s.label}</b><Pill tone={s.tipo === 'fisica' ? 'blue' : 'purple'} size="xs">{s.tipo === 'fisica' ? 'física' : 'en línea'}</Pill></span>
                <span style={{ ...num, ...der }}><b style={{ fontWeight: 600 }}>{corto(s.anio)}</b> <span style={{ color: theme.textMuted, fontSize: 11 }}>{Math.round(s.pct)}%</span></span>
                <span style={{ display: 'grid', gridTemplateColumns: `repeat(${nMes}, minmax(0, 1fr))`, gap: 2, height: 20 }}>
                  {s.meses.slice(0, nMes).map((v, k) => <i key={k} title={`${MESES[k]} · ${peso(v)}`} style={{ display: 'block', borderRadius: 4, background: color, opacity: v > 0 ? 0.14 + 0.86 * (v / max) : 0.06 }} />)}
                </span>
                <span style={{ ...num, ...der }}>{corto(s.mes)}</span>
                <span style={{ ...num, ...der, fontWeight: 600, color: s.cambio == null ? theme.textMuted : s.cambio >= 0 ? P.green : P.red }}>{pct(s.cambio)}</span>
                <span style={{ ...num, ...der }}>{peso(s.ticket)}</span>
                <span style={{ ...num, ...der }}>{s.vendedores || '—'}</span>
                <span style={{ ...num, ...der }}>{s.invValor > 0 ? <><b style={{ fontWeight: 600 }}>{corto(s.invValor)}</b> <span style={{ color: theme.textMuted, fontSize: 11 }}>{int(s.invPz)} pz</span></> : <span style={{ opacity: 0.4 }}>—</span>}</span>
              </Ren>
            );
          })}
        </div>
      )}
    </Caja>
  );
}

function CabRanking({ titulo, modo, onModo, mesRef, filtro, onQuitar }) {
  const { theme } = useTheme();
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
      <span style={{ fontSize: 13, fontWeight: 500, color: theme.textMuted, display: 'inline-flex', alignItems: 'center', gap: 8 }}>{titulo}
        {filtro ? <button type="button" onClick={onQuitar} title="Quitar el filtro" style={{ border: 0, background: `${theme.accent || '#007AFF'}2B`, color: theme.text, borderRadius: 99, padding: '1px 9px', fontSize: 11.5, cursor: 'pointer' }}>{filtro} ✕</button> : null}</span>
      <Segmented size="sm" value={modo} onChange={onModo} options={[{ id: 'mes', label: mesRef ? MESES_LARGO[mesRef - 1].replace(/^./, (c) => c.toUpperCase()) : 'Mes' }, { id: 'anio', label: 'Año' }]} />
    </div>
  );
}
const Mas = ({ quedan, onMas }) => {
  const { theme } = useTheme();
  return quedan > 0 ? <button type="button" onClick={onMas} style={{ border: 0, background: 'none', color: theme.accent, fontSize: 12, cursor: 'pointer', padding: '8px 10px 0', textAlign: 'left' }}>Mostrar {Math.min(8, quedan)} más · quedan {int(quedan)}</button> : null;
};

/** Vendedores del mes (contra el anterior) o del año: quién vende, cuánto concentra y quién dejó de vender. */
export function RankingVendedores({ P, dim = [], anio, mesRef, vend, sucursal, sucursalLabel, onQuitarSucursal }) {
  const [modo, setModo] = useState('mes');
  const [n, setN] = useState(8);
  const r = useMemo(() => rankingVendedores(dim, { anio, mesRef, modo, sucursal, vend }), [dim, anio, mesRef, modo, sucursal, vend]);
  const { theme } = useTheme();
  const cols = '18px minmax(0, 1.5fr) minmax(40px, 1fr) 70px 54px 50px';
  const mes = mesRef ? MESES_LARGO[mesRef - 1] : '';
  const max = r.filas[0]?.monto || 1;
  const sube = modo === 'mes' ? r.filas.filter((f) => f.antes > 0 && f.cambio >= 100).sort((a, b) => (b.monto - b.antes) - (a.monto - a.antes))[0] : null;
  return (
    <Caja>
      <CabRanking titulo="Vendedores" modo={modo} onModo={(m) => { setModo(m); setN(8); }} mesRef={mesRef} filtro={sucursalLabel} onQuitar={onQuitarSucursal} />
      <Tres datos={[
        { v: int(r.activos), k: modo === 'mes' ? `vendieron en ${mes}` : `vendieron en ${anio}` },
        { v: r.top3Pct == null ? '—' : `${Math.round(r.top3Pct)} %`, k: 'lo hicieron los 3 primeros' },
        modo === 'mes' ? { v: int(r.dejaron), k: `vendieron en ${mesRef >= 2 ? MESES_LARGO[mesRef - 2] : 'el mes anterior'} y ya no` } : { v: corto(r.activos > 0 ? r.total / r.activos : 0), k: 'promedio por vendedor' },
      ]} />
      {r.filas.length === 0 ? <div style={{ fontSize: 12, color: theme.textMuted, padding: '10px' }}>Sin venta con vendedor en este período</div> : (
        <div style={{ display: 'grid', gap: 3 }}>
          <Cab cols={cols}><span /><span>Vendedor</span><span /><span style={der}>{modo === 'mes' ? MESES[mesRef - 1] : anio}</span><span style={der}>{modo === 'mes' ? `vs ${mesRef >= 2 ? MESES[mesRef - 2].toLowerCase() : ''}` : 'Ventas'}</span><span style={der}>Clientes</span></Cab>
          {r.filas.slice(0, n).map((f, i) => (
            <Ren key={f.clave} cols={cols} i={i}>
              <span style={{ ...num, color: theme.textMuted }}>{i + 1}</span>
              <span style={una} title={`${f.nombre} · ${f.sucursal}`}><b style={{ fontWeight: 600 }}>{f.nombre}</b> <span style={{ color: theme.textMuted, fontSize: 11.5 }}>· {f.sucursal}</span></span>
              <Barra v={f.monto} max={max} />
              <span style={{ ...num, ...der, fontWeight: 600 }}>{corto(f.monto)}</span>
              {modo === 'mes'
                ? <span style={{ ...num, ...der, fontWeight: 600, color: f.cambio == null ? theme.textMuted : f.cambio >= 0 ? P.green : P.red }}>{f.cambio == null ? 'nuevo' : pct(f.cambio)}</span>
                : <span style={{ ...num, ...der }}>{int(f.tx)}</span>}
              <span style={{ ...num, ...der }}>{int(f.clientes)}</span>
            </Ren>
          ))}
          <Mas quedan={r.filas.length - n} onMas={() => setN(n + 8)} />
        </div>
      )}
      {sube ? <Nota><b>{sube.nombre}</b> ({sube.sucursal}) vendió <b>{corto(sube.monto)}</b>, {(sube.monto / sube.antes).toFixed(1).replace('.0', '')} veces su mes anterior.</Nota> : null}
    </Caja>
  );
}

/** Clientes finales del mes o del año: cuánto es canal (en línea y mostrador), cuánto de clientes que ya compraban y cuánto de nuevos. */
export function RankingClientes({ P, dim = [], anio, mesRef, sucursal, sucursalLabel, onQuitarSucursal }) {
  const [modo, setModo] = useState('mes');
  const [n, setN] = useState(8);
  const r = useMemo(() => rankingClientes(dim, { anio, mesRef, modo, sucursal }), [dim, anio, mesRef, modo, sucursal]);
  const { theme } = useTheme();
  const cols = 'minmax(0, 1.5fr) 62px 70px 54px 66px';
  const desde = mesRef ? MESES[(mesRef + 6) % 12] : '';
  return (
    <Caja>
      <CabRanking titulo="Clientes finales" modo={modo} onModo={(m) => { setModo(m); setN(8); }} mesRef={mesRef} filtro={sucursalLabel} onQuitar={onQuitarSucursal} />
      <Tres datos={[
        { v: corto(r.canal.monto), k: 'en línea y mostrador' },
        { v: corto(r.recurrentes.monto), k: `${int(r.recurrentes.n)} clientes que ya compraban` },
        { v: corto(r.nuevos.monto), k: `${int(r.nuevos.n)} clientes nuevos` },
      ]} />
      {r.filas.length === 0 ? <div style={{ fontSize: 12, color: theme.textMuted, padding: '10px' }}>Sin venta con cliente en este período</div> : (
        <div style={{ display: 'grid', gap: 3 }}>
          <Cab cols={cols}><span>Cliente</span><span>{desde} → {MESES[mesRef - 1]}</span><span style={der}>{modo === 'mes' ? MESES[mesRef - 1] : anio}</span><span style={der}>Compras</span><span style={der}>Ticket</span></Cab>
          {r.filas.slice(0, n).map((f, i) => (
            <Ren key={f.clave} cols={cols} i={i}>
              <span style={una} title={f.nombre}><b style={{ fontWeight: 600 }}>{f.nombre}</b> <span style={{ color: f.tipo === 'nuevo' ? P.green : theme.textMuted, fontSize: 11.5 }}>· {f.tipo}</span></span>
              <span style={{ display: 'inline-flex', gap: 3 }} title="Últimos 6 meses: compró o no">{f.puntos.map((on, k) => <i key={k} style={{ width: 7, height: 7, borderRadius: 99, background: on ? (P.accent) : `${theme.text}24`, display: 'block' }} />)}</span>
              <span style={{ ...num, ...der, fontWeight: 600 }}>{corto(f.monto)}</span>
              <span style={{ ...num, ...der }}>{int(f.tx)}</span>
              <span style={{ ...num, ...der }}>{peso(f.ticket)}</span>
            </Ren>
          ))}
          <Mas quedan={r.filas.length - n} onMas={() => setN(n + 8)} />
        </div>
      )}
      <div style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 10, padding: '0 10px' }}>Los puntos son los últimos 6 meses. Nuevo = sin compra en los 12 meses anteriores.</div>
    </Caja>
  );
}

function useDetalleSku(sku, meses) {
  const desde = meses.length ? `${meses[0].anio}-${String(meses[0].mes).padStart(2, '0')}-01` : null;
  const u = meses[meses.length - 1];
  const hasta = u ? (u.mes === 12 ? `${u.anio + 1}-01-01` : `${u.anio}-${String(u.mes + 1).padStart(2, '0')}-01`) : null;
  return useQuery({
    queryKey: ['so_dicotech_sku_suc', sku, desde, hasta],
    enabled: !!sku && !!desde,
    staleTime: 5 * 60 * 1000,
    queryFn: () => fetchAll('v_sellout_general_dicotech', 'sucursal,cantidad,importe,cliente_nombre,vendedor_nombre', (q) => q.eq('sku', sku).gte('fecha', desde).lt('fecha', hasta)),
  });
}

/**
 * Desglose del SKU en Dicotech: a cuánto lo vende, su costo, a cuánto se lo facturamos nosotros (por separado) y su
 * margen; lo que le queda (en dinero) y quién lo compra; venta por semana con su inventario; y en qué sucursales se
 * vende contra lo que tiene cada una.
 */
export function DrillDicotech({ clienteKey, P, skuRow, inv, anio, venta3, dias3, meses3 = [], invSuc = [], interno = false, onClose }) {
  const { theme } = useTheme();
  const sku = skuRow.sku;
  const { data: pc } = usePrecioCostoSku(clienteKey, sku, anio);
  const { data: semanas = [], isLoading } = useSemanasSku(clienteKey, sku, anio);
  const { data: detalle = [], isLoading: cargaSuc } = useDetalleSku(sku, meses3);
  const s = useMemo(() => skuPorSucursal(detalle, invSuc, dias3), [detalle, invSuc, dias3]);
  const precioProm = venta3?.pz > 0 && venta3.monto > 0 ? venta3.monto / venta3.pz : 0;
  const costo = Number(inv?.costo_convenio) || 0;
  const facturado = Number(pc?.promFacturado) || 0;
  const margen = margenCliente(precioProm, costo);
  const margenFact = margenCliente(precioProm, facturado);
  const dias = inv?.stock > 0 ? diasDe(inv.stock, venta3?.pz || 0, dias3) : null;
  const rango = meses3.length ? `${MESES[meses3[0].mes - 1].toLowerCase()} a ${MESES[meses3[meses3.length - 1].mes - 1].toLowerCase()}` : '3 meses';
  const cols = '104px minmax(20px, 1fr) 44px 50px 92px 72px';
  const maxPz = s.filas[0]?.pz || 1;
  const difCosto = costo && facturado ? costo - facturado : null;
  return (
    <div style={{ background: RELLENO, borderRadius: 22, padding: 14, margin: '6px 0 10px', whiteSpace: 'normal', textAlign: 'left' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{sku}</span>
          <span style={{ color: theme.textMuted, fontSize: 12.5 }}> · {skuRow.descripcion || ''}</span>
        </div>
        <button type="button" onClick={(e) => { e.stopPropagation(); onClose(); }} title="Cerrar" style={{ border: 0, background: theme.surface, color: theme.text, width: 28, height: 28, borderRadius: 99, cursor: 'pointer', flex: 'none' }}>✕</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        <Dato k="Precio de venta" v={precioProm ? peso(precioProm) : '—'} s={precioProm ? (s.precioMin && s.precioMax && s.precioMax - s.precioMin >= 2 ? `promedio ${rango} · de ${peso(s.precioMin)} a ${peso(s.precioMax)} según la sucursal` : `promedio ${rango} · ${int(venta3.pz)} pz`) : 'sin venta en 3 meses'} />
        <Dato k="Costo de Dicotech" v={costo ? peso(costo) : '—'} s={costo ? 'el que reporta en su inventario' : 'no lo trae su inventario'} />
        <Dato k="Se lo facturamos a" v={facturado ? peso(facturado) : '—'}
          s={facturado ? <>{pc.promBase ? `promedio ${pc.promBase}` : 'promedio'}{pc.ultima ? ` · última ${peso(pc.ultima.precio)} el ${fechaCorta(pc.ultima.fecha)}` : ''}{difCosto != null && Math.abs(difCosto) >= 1 ? <> · su costo está <b style={{ color: theme.text }}>{peso(Math.abs(difCosto))}</b> {difCosto > 0 ? 'arriba' : 'abajo'}</> : null}</> : 'sin factura nuestra de este producto'} />
        <Dato k="Margen de Dicotech" v={margen ? `${margen.pct.toFixed(0)} %` : '—'} color={margen ? (margen.pct < 0 ? P.red : margen.pct < 10 ? P.orange : theme.text) : undefined}
          s={margen ? <>{peso(margen.porPieza) === '—' ? '$0' : peso(margen.porPieza)} por pieza sobre su costo{margenFact ? ` · ${margenFact.pct.toFixed(0)} % sobre nuestra factura` : ''}</> : (margenFact ? `${margenFact.pct.toFixed(0)} % sobre nuestra factura` : 'falta precio o costo')} />
        <Dato k="Le quedan" v={inv?.valor > 0 ? peso(inv.valor) : `${int(inv?.stock || 0)} pz`} s={<span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{inv?.valor > 0 ? `${int(inv.stock)} pz` : ''}<PillDias dias={dias} stock={inv?.stock || 0} vende={venta3?.pz > 0} objetivo={60} /></span>} />
        <Dato k="Quién lo compra" v={cargaSuc ? '…' : int(s.clientes)} s={`clientes en 3 meses · ${int(s.vendedores)} vendedores`} />
      </div>
      <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: 10, marginTop: 10 }}>
        <div style={{ background: theme.surface, borderRadius: 16, padding: '11px 14px', minWidth: 0 }}>
          <Titulo>Venta por semana · piezas, y abajo su inventario de esa semana</Titulo>
          {isLoading ? <div style={{ height: 150, fontSize: 12, color: theme.textMuted }}>Cargando…</div> : semanas.length === 0 ? <div style={{ height: 60, fontSize: 12, color: theme.textMuted }}>Sin venta en las últimas semanas</div> : <BarrasSemana semanas={semanas} P={P} />}
        </div>
        <div style={{ background: theme.surface, borderRadius: 16, padding: '11px 14px', minWidth: 0 }}>
          <Titulo>En qué sucursales se vende · {rango}</Titulo>
          {cargaSuc ? <div style={{ height: 120, fontSize: 12, color: theme.textMuted }}>Cargando…</div> : s.filas.length === 0 ? <div style={{ fontSize: 12, color: theme.textMuted }}>Sin venta ni inventario por sucursal</div> : (
            <div style={{ display: 'grid', gap: 2 }}>
              <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, fontSize: 11, color: theme.textMuted, padding: '0 6px' }}><span>Sucursal</span><span /><span style={der}>Piezas</span><span style={der}>Precio</span><span style={der}>Tiene</span><span style={der}>Alcanza</span></div>
              {s.filas.map((f) => (
                <div key={f.key} style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, alignItems: 'center', fontSize: 12.5, padding: '3px 6px' }}>
                  <b style={{ fontWeight: 600, ...una }}>{f.label}</b>
                  <Barra v={f.pz} max={maxPz} color={f.tipo === 'fisica' ? P.accent : P.purple} />
                  <span style={{ ...num, ...der }}>{f.pz > 0 ? int(f.pz) : '—'}</span>
                  <span style={{ ...num, ...der }}>{peso(f.precio)}</span>
                  <span style={{ ...num, ...der }}>{f.stock > 0 ? <><b style={{ fontWeight: 600 }}>{f.valor > 0 ? corto(f.valor) : `${int(f.stock)} pz`}</b>{f.valor > 0 ? <span style={{ color: theme.textMuted, fontSize: 11 }}> {int(f.stock)} pz</span> : null}</> : <span style={{ opacity: 0.4 }}>—</span>}</span>
                  <span style={der}>{f.estado === 'no lo vende' ? <Pill tone="orange" size="xs">no lo vende</Pill> : f.estado === 'agotado' ? <Pill tone="red" size="xs">agotado</Pill> : <Pill tone={f.dias < 15 ? 'red' : f.dias < 45 ? 'orange' : 'green'} size="xs">{int(f.dias)} d</Pill>}</span>
                </div>
              ))}
            </div>
          )}
          {s.principal && s.filas.length > 1 ? (
            <Nota><b>{s.principal.label}</b> vende el <b>{Math.round(s.principal.pct)} %</b>{s.principal.stock > 0 && s.principal.dias != null ? <> y le alcanza para <b>{int(s.principal.dias)} días</b></> : <> y está <b>agotada</b></>}{s.parado ? <>; <b>{s.parado.label}</b> tiene <b>{s.parado.valor > 0 ? corto(s.parado.valor) : `${int(s.parado.stock)} pz`}</b> y no lo vende</> : null}.</Nota>
          ) : null}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 10, fontSize: 12, color: theme.textMuted }}>
        {s.topVendedores.length ? <span>Quién lo vende: {s.topVendedores.map((v, i) => <span key={v.nombre}>{i ? ' · ' : ''}<b style={{ color: theme.text }}>{v.nombre}</b> {int(v.pz)} pz</span>)}</span> : null}
        {interno ? <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center' }}><Pill tone="gray" size="xs">sólo internos</Pill><Boton size="sm" onClick={() => window.dispatchEvent(new CustomEvent('acteck:navegar', { detail: { pagina: 'pagos', clienteKey, extra: { sku } } }))}>Ver en Pagos</Boton></span> : null}
      </div>
    </div>
  );
}
