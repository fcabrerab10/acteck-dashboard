// Bloque "Sell out" reutilizable · Bento con el mes, el inventario del cliente,
// sell out vs sell in, la evolución de 12 meses, los top SKUs con stock, las
// categorías del mes y las alertas.
//
// Lo usan dos pantallas:
//   · Sell Out consolidado → pestaña Resumen del drill de la cuenta
//   · Análisis por Cliente → bloque de arriba, sólo para clientes con fuente de sell out
//
// Sabe cargar lo suyo: basta con pasarle `cuenta`, `anio` y `mes`.
// Las tarjetas cuya fuente no trae el dato NO se pintan (regla de disponibilidad).
import React, { useMemo } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Pill, DeltaPill, GraficaLineas, TablaCompacta, Cargando } from '../../../components/kit';
import { disponibilidadDeCampos } from '../../../lib/disponibilidad';
import { moneyCompact } from '../../../lib/format';
import { useCuentas, useDias, useMensual, useDrillSkus, useDrillInventario, useCuotas } from './datos';
import {
  construirFilas, skusDeCuenta, alertasDeCuenta, ritmoProyectado, composicion, ultimoDiaConVenta, toneCuota, MESES,
} from './calculo';
import { fmtMoney, fmtInt, fmtPct, fmtSigno, capitalizarEstado } from './textos';
import { MontoAuto } from '../../../components/kit/Monto';

// Estilo v5 (5.0.29): cuadros de relleno suave, sin borde; títulos en minúsculas normales.
const RELLENO = 'rgba(120,120,128,0.12)';
const TIT = (theme) => ({ fontSize: 11, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' });

function Caja({ titulo, children, ancho = 1, style }) {
  const { theme } = useTheme();
  return (
    <div style={{
      gridColumn: `span ${ancho}`, background: RELLENO, borderRadius: 16, padding: '8px 11px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1, ...style,
    }}>
      <div style={TIT(theme)}>{titulo}</div>
      {children}
    </div>
  );
}
function Cifra({ v, sub, color }) {
  const { theme } = useTheme();
  return (
    <>
      <div style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 18, fontWeight: 700, color: color || theme.text, fontVariantNumeric: 'tabular-nums', lineHeight: 1.15, whiteSpace: 'nowrap' }}>{v}</div>
      {sub && <div style={{ fontSize: 10.5, color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>{sub}</div>}
    </>
  );
}

/**
 * @param {string} cuenta    clave de v_sellout_cuentas ('dicotech', 'ct', 'pcel'…)
 * @param {number} anio
 * @param {number} mes
 * @param {number} [corteDia] día de corte del MTD; si se omite, el último con venta del mes
 * @param {boolean} [compacto] 2 columnas en vez de 4 (Análisis por Cliente)
 */
export default function ResumenSellOut({ cuenta, anio, mes, corteDia, compacto = false, modoPiezas = false }) {
  const { theme } = useTheme();
  const { data: cuentas = [] } = useCuentas();
  const { data: dias = [], isLoading: cargandoDias } = useDias(anio);
  const { data: mensual = [], isLoading: cargandoMes } = useMensual(anio);
  const { data: skuMes = [], isLoading: cargandoSkus } = useDrillSkus(cuenta, anio);
  const { data: inv = [], isLoading: cargandoInv } = useDrillInventario(cuenta);
  const { data: cuotas = [] } = useCuotas(anio);

  const cargando = cargandoDias || cargandoMes || cargandoSkus || cargandoInv;

  const corte = corteDia ?? (ultimoDiaConVenta(dias, anio, mes) || 31);
  const fila = useMemo(() => {
    const def = cuentas.find((c) => c.cuenta === cuenta);
    if (!def) return null;
    return construirFilas({ cuentas: [def], mensual, dias, anio, mes, corteDia: corte, cuotas })[0];
  }, [cuentas, cuenta, mensual, dias, anio, mes, corte, cuotas]);

  const campos = useMemo(() => disponibilidadDeCampos(cuenta, inv, ['stock', 'valor', 'dias_sin_venta', 'fecha_ultima_venta'], { soloUltimaSemana: false }), [cuenta, inv]);
  const skus = useMemo(() => skusDeCuenta(skuMes, inv, anio, mes, 'piezas'), [skuMes, inv, anio, mes]);
  const alertas = useMemo(() => alertasDeCuenta(skus, campos.hay('dias_sin_venta')), [skus, campos]);
  const categorias = useMemo(() => composicion(skuMes.filter((r) => Number(r.anio) === anio && Number(r.mes) === mes), 'categoria', null, 5), [skuMes, anio, mes]);

  if (cargando || !fila) return <Cargando pantalla="selloutDrill" minHeight={260} />;

  const hayInv = fila.invValor != null || inv.length > 0;
  const serie = fila.serie12.map((p) => ({
    x: p.x, sellOut: modoPiezas ? p.piezas : p.importe,
    sellIn: modoPiezas ? null : (p.sellIn == null ? null : Number(p.sellIn)),
    inv: hayInv && p.inv != null ? Number(p.inv) : null,
  }));
  const series = [
    { key: 'sellOut', label: 'Sell out', tipo: 'principal' },
    ...(modoPiezas ? [] : [{ key: 'sellIn', label: 'Sell in', tipo: 'anterior' }]),
    ...(hayInv ? [{ key: 'inv', label: 'Inventario en el cliente', tipo: 'linea', color: theme.orange }] : []),
  ];
  const proyeccion = ritmoProyectado(fila.importe, corte, anio, mes);
  const cols = compacto ? 2 : 12;
  const u = compacto ? 1 : 2;           // ancho de cada cifra
  const uLista = compacto ? 2 : 3;      // top SKUs y categorías

  return (
    <div className={compacto ? undefined : 'rso-12'} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 8, fontFamily: TYPO.fontText, minWidth: 0 }}>
      <Caja titulo={`Sell out · ${MESES[mes - 1].toLowerCase()} ${anio}`} ancho={u}>
        <Cifra v={<MontoAuto v={fila.importe} />}
          sub={`${fmtInt(fila.cantidad)} pz · ${fila.yoy == null ? 'sin comparativo' : `${fmtSigno(fila.yoy)} YoY a mismo día`}`} />
        {proyeccion != null && corte < 28 && (
          <div style={{ fontSize: 10, color: theme.textMuted, marginTop: 2 }}>ritmo del mes ≈ <MontoAuto v={proyeccion} chico /></div>
        )}
      </Caja>

      {/* El valor del inventario del cliente es dato clave para Fernando: la caja siempre está;
          si la fuente no lo reporta, lo dice en vez de desaparecer. */}
      <Caja titulo="Inventario" ancho={u}>
        {hayInv ? (
          <Cifra v={<MontoAuto v={fila.invValor} />}
            sub={`${fmtInt(fila.invPiezas)} pz · ${fmtInt(fila.invSkus)} SKUs${fila.invSemanas != null ? ` · ${fila.invSemanas.toFixed(1)} sem` : ''}`} />
        ) : (
          <Cifra v="—" sub="no reporta inventario" color={theme.textMuted} />
        )}
      </Caja>

      <Caja titulo="Ticket promedio" ancho={u}>
        {fila.ticket != null ? (
          <Cifra v={<MontoAuto v={fila.ticket} />} sub={`${fmtInt(fila.facturas)} facturas`} />
        ) : (
          <Cifra v="—" sub="la fuente no trae factura" color={theme.textMuted} />
        )}
      </Caja>

      <Caja titulo="SO/SI" ancho={u}>
        <Cifra v={fila.soSi == null ? '—' : fmtPct(fila.soSi)}
          sub={fila.sellIn == null || fila.sellIn <= 0 ? 'sin sell in en el mes' : <>Sell in <MontoAuto v={fila.sellIn} chico /></>}
          color={fila.soSi != null && fila.soSi < 60 ? theme.orange : undefined} />
      </Caja>

      {/* Cuota del mes (RevkoBi), medida con venta neta. Sin cuota cargada lo dice, no desaparece. */}
      <Caja titulo={`Cuota · ${MESES[mes - 1].toLowerCase()}`} ancho={u}>
        {fila.cuota == null ? (
          <Cifra v="—" sub="sin cuota" color={theme.textMuted} />
        ) : fila.pctCuota == null ? (
          <Cifra v="—" sub={<>cuota <MontoAuto v={fila.cuota} chico /> · sin venta neta del mes</>} color={theme.textMuted} />
        ) : (
          <>
            <Cifra v={fmtPct(fila.pctCuota)}
              sub={<><MontoAuto v={fila.sellIn} chico /> facturados de <MontoAuto v={fila.cuota} chico /></>}
              color={fila.pctCuota >= 100 ? theme.green : fila.pctCuota >= 85 ? undefined : theme.orange} />
            <div style={{ fontSize: 10.5, color: fila.faltaCuota > 0 ? theme.textMuted : theme.green }}>{fila.faltaCuota > 0 ? `faltan ${fmtMoney(fila.faltaCuota)}` : `${fmtMoney(-fila.faltaCuota)} arriba`}</div>
          </>
        )}
      </Caja>

      {!compacto && (
        <Caja titulo="Alertas" ancho={u}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
            {alertas.sinStockConVenta > 0 && <Pill tone="orange" size="xs">{fmtInt(alertas.sinStockConVenta)} SKUs sin stock con venta</Pill>}
            {campos.hay('dias_sin_venta') && alertas.sinVenta30 > 0 && <Pill tone="red" size="xs">{fmtInt(alertas.sinVenta30)} SKUs sin venta 30+ d</Pill>}
            {!alertas.sinStockConVenta && !alertas.sinVenta30 && <span style={{ fontSize: 11, color: theme.textMuted }}>Nada que atender.</span>}
          </div>
        </Caja>
      )}

      <div className="rso-ancho" style={{ gridColumn: `span ${compacto ? 2 : 6}`, background: RELLENO, borderRadius: 16, padding: '8px 11px', minWidth: 0 }}>
        <div style={{ ...TIT(theme), marginBottom: 2 }}>
          12 meses{hayInv ? ' · Sell out, Sell in e Inventario' : ' · Sell out y Sell in'}
        </div>
        <GraficaLineas datos={serie} series={series} alto={150} formato={modoPiezas ? fmtInt : moneyCompact} />
      </div>

      <div style={{ gridColumn: `span ${uLista}`, minWidth: 0, background: RELLENO, borderRadius: 16, overflow: 'hidden' }}>
        <TablaCompacta dense maxHeight={212} rowKey={(r) => r.sku}
          filas={skus.filter((s) => s.mesActual > 0).slice(0, 8)}
          vacio="Sin SKUs con venta este mes."
          columnas={[
            { key: 'sku', label: 'Top SKUs del mes', align: 'left', mono: true, maxWidth: 130 },
            { key: 'mesActual', label: 'Pz', render: (r) => fmtInt(r.mesActual) },
            ...(hayInv ? [
              { key: 'stock', label: 'Stock', render: (r) => (r.stock == null ? '—' : fmtInt(r.stock)) },
              { key: 'semanas', label: 'Sem.', width: 56, render: (r) => (r.stock === 0 ? <Pill tone="orange" size="xs">sin stock</Pill> : r.semanas == null ? '—' : r.semanas.toFixed(1)) },
            ] : []),
          ]} />
      </div>

      <div style={{ gridColumn: `span ${uLista}`, background: RELLENO, borderRadius: 16, padding: '8px 11px', minWidth: 0 }}>
        <div style={{ ...TIT(theme), marginBottom: 5 }}>Categorías del mes</div>
        {categorias.length === 0 && <div style={{ fontSize: 11, color: theme.textMuted }}>Sin venta este mes.</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {categorias.map((c) => (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.label}</span>
              <div style={{ width: 70, height: 4, borderRadius: 999, background: `${theme.text}12`, overflow: 'hidden', flexShrink: 0 }}>
                <div style={{ width: `${Math.min(100, c.pct || 0)}%`, height: '100%', background: theme.accent || '#007AFF', borderRadius: 999 }} />
              </div>
              <span style={{ fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', width: 44, textAlign: 'right', color: theme.textMuted }}>{fmtPct(c.pct)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
