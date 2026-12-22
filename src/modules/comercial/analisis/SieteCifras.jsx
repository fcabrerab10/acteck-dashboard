// Las siete cifras de un cliente (v5 · 2026-12-08): venta del mes pasado · venta del mes · año · cuota del mes · sell out ·
// inventario · margen. Las usan el mini drill de la tabla y la cabecera de la página del cliente. Sin líneas: cuadros de
// relleno suave. El margen sólo con información sensible.
import React, { useState } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import Monto, { CajaMonto } from '../../../components/kit/Monto';
import { int, pct, signo } from './formato';
import { usePerfil } from '../../../lib/perfilContext';
import { esInterno } from '../../../lib/permisos';
import { MarcaVoltea } from '../../../components/kit/EstiloV5';
import DesgloseVenta from '../sellin/DesgloseVenta';

const RELLENO = 'rgba(120,120,128,0.12)';

export default function SieteCifras({ cifras: c, anio, verSensible, chico = false, style }) {
  const { theme } = useTheme();
  const tono = (v, ok = 100, medio = 85) => (v == null ? theme.text : v >= ok ? theme.green : v >= medio ? theme.orange : theme.red);
  const yoy = c.anio.prev > 0 ? ((c.anio.monto - c.anio.prev) / c.anio.prev) * 100 : null;
  // Sell in del mes y del año SE VOLTEAN: atrás, la venta neta y cómo se llega a ella. Sólo internos (trae bonificaciones).
  const interno = esInterno(usePerfil());
  const [caras, setCaras] = useState({});
  const cara = (clave, frente, etiqueta) => {
    const a = interno && !chico ? c.desglose?.[clave] : null;   // en el mini drill (cuadros de 112 px) no cabe
    if (!a || (a.fact_bruta === 0 && a.venta_neta === 0)) return frente;
    const onClick = (e) => { e.stopPropagation(); setCaras((x) => ({ ...x, [clave]: !x[clave] })); };
    if (!caras[clave]) return { ...frente, onClick, aria: `Sell in de ${etiqueta}. Toca para ver el desglose hasta venta neta` };
    return { k: clave === 'anio' ? `Venta neta ${etiqueta}` : `Venta neta · ${etiqueta}`, v: <Monto v={a.venta_neta} />, s: <DesgloseVenta a={a} omitir={['venta_neta']} corto tamano={chico ? 10 : 11} pendiente={c.porFacturar} />, libre: true, onClick, aria: `Venta neta de ${etiqueta} con su desglose. Toca para volver` };
  };
  const Cifra = ({ k, v, s, color, onClick, aria, libre }) => (
    <div onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} aria-label={aria}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(e); } } : undefined}
      style={{ minWidth: 0, background: RELLENO, borderRadius: chico ? 14 : 18, padding: chico ? '7px 10px' : '10px 13px', cursor: onClick ? 'pointer' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <div style={{ flex: 1, minWidth: 0, fontSize: chico ? 10.5 : 11.5, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k}</div>
        {onClick ? <span style={{ display: 'inline-flex', flexShrink: 0, marginRight: -5 }}><MarcaVoltea color={theme.accent} chica /></span> : null}
      </div>
      <div style={{ fontFamily: TYPO.fontRounded, fontSize: chico ? 16 : 21, fontWeight: 700, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums', color: color || theme.text, lineHeight: 1.2, whiteSpace: 'nowrap' }}>{v}</div>
      {libre ? s : <div style={{ fontSize: chico ? 10 : 11, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s}</div>}
    </div>
  );
  return (
    <CajaMonto style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${chico ? 112 : 132}px, 1fr))`, gap: chico ? 6 : 8, minWidth: 0, ...style }}>
      <Cifra k={`Sell in · ${c.mesPrev.etiqueta}`} v={<Monto v={c.mesPrev.monto} />} s="mes pasado" />
      <Cifra {...cara('mes', { k: `Sell in · ${c.mes.etiqueta}`, v: <Monto v={c.mes.monto} />, s: c.mesPrev.monto > 0 ? `${signo(((c.mes.monto - c.mesPrev.monto) / c.mesPrev.monto) * 100, 0)} vs ${c.mesPrev.etiqueta}` : 'mes actual' }, c.mes.etiqueta)} />
      <Cifra {...cara('anio', { k: `Año ${anio}`, v: <Monto v={c.anio.monto} />, s: yoy != null ? `${signo(yoy, 0)} vs ${anio - 1}` : `sin ${anio - 1}` }, String(anio))} />
      <Cifra k={`Cuota · ${c.mes.etiqueta}`} v={c.cuota.pct == null ? '—' : pct(c.cuota.pct, 0)} color={tono(c.cuota.pct)} s={c.cuota.monto == null ? 'sin cuota cargada' : <>de <Monto v={c.cuota.monto} chico /></>} />
      <Cifra k={c.sellOut ? `Sell out · ${c.sellOut.etiqueta}` : 'Sell out'} v={c.sellOut ? <Monto v={c.sellOut.monto} /> : '—'}
        s={c.sellOut ? (c.sellOut.soSi != null ? `SO/SI ${c.sellOut.soSi.toFixed(2)}` : 'sin sell in ese mes') : c.reporta ? 'sin venta este año' : 'no reporta'} />
      <Cifra k="Inventario" v={c.inventario ? (c.inventario.valor != null ? <Monto v={c.inventario.valor} /> : `${int(c.inventario.piezas)} pz`) : '—'}
        s={c.inventario ? `${int(c.inventario.piezas)} pz${c.inventario.semanas != null ? ` · ${c.inventario.semanas.toFixed(1)} sem` : ''}` : 'no reporta'} />
      {verSensible && <Cifra k={`Margen · ${anio}`} v={pct(c.margen)} s="tras NC y bonificaciones" />}
    </CajaMonto>
  );
}
