// Las siete cifras de un cliente (v5 · 2026-12-08): venta del mes pasado · venta del mes · año · cuota del mes · sell out ·
// inventario · margen. Las usan el mini drill de la tabla y la cabecera de la página del cliente. Sin líneas: cuadros de
// relleno suave. El margen sólo con información sensible.
import React from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import Monto, { CajaMonto } from '../../../components/kit/Monto';
import { int, pct, signo } from './formato';

const RELLENO = 'rgba(120,120,128,0.12)';

export default function SieteCifras({ cifras: c, anio, verSensible, chico = false, style }) {
  const { theme } = useTheme();
  const tono = (v, ok = 100, medio = 85) => (v == null ? theme.text : v >= ok ? theme.green : v >= medio ? theme.orange : theme.red);
  const yoy = c.anio.prev > 0 ? ((c.anio.monto - c.anio.prev) / c.anio.prev) * 100 : null;
  const Cifra = ({ k, v, s, color }) => (
    <div style={{ minWidth: 0, background: RELLENO, borderRadius: chico ? 14 : 18, padding: chico ? '7px 10px' : '10px 13px' }}>
      <div style={{ fontSize: chico ? 10.5 : 11.5, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontRounded, fontSize: chico ? 16 : 21, fontWeight: 700, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums', color: color || theme.text, lineHeight: 1.2, whiteSpace: 'nowrap' }}>{v}</div>
      <div style={{ fontSize: chico ? 10 : 11, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s}</div>
    </div>
  );
  return (
    <CajaMonto style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${chico ? 112 : 132}px, 1fr))`, gap: chico ? 6 : 8, minWidth: 0, ...style }}>
      <Cifra k={`Venta · ${c.mesPrev.etiqueta}`} v={<Monto v={c.mesPrev.monto} />} s="mes pasado" />
      <Cifra k={`Venta · ${c.mes.etiqueta}`} v={<Monto v={c.mes.monto} />} s={c.mesPrev.monto > 0 ? `${signo(((c.mes.monto - c.mesPrev.monto) / c.mesPrev.monto) * 100, 0)} vs ${c.mesPrev.etiqueta}` : 'mes actual'} />
      <Cifra k={`Año ${anio}`} v={<Monto v={c.anio.monto} />} s={yoy != null ? `${signo(yoy, 0)} vs ${anio - 1}` : `sin ${anio - 1}`} />
      <Cifra k={`Cuota · ${c.mes.etiqueta}`} v={c.cuota.pct == null ? '—' : pct(c.cuota.pct, 0)} color={tono(c.cuota.pct)} s={c.cuota.monto == null ? 'sin cuota cargada' : <>de <Monto v={c.cuota.monto} chico /></>} />
      <Cifra k={c.sellOut ? `Sell out · ${c.sellOut.etiqueta}` : 'Sell out'} v={c.sellOut ? <Monto v={c.sellOut.monto} /> : '—'}
        s={c.sellOut ? (c.sellOut.soSi != null ? `${c.sellOut.soSi.toFixed(2)} de lo que compró` : 'sin sell in ese mes') : c.reporta ? 'sin venta este año' : 'no reporta'} />
      <Cifra k="Inventario" v={c.inventario ? (c.inventario.valor != null ? <Monto v={c.inventario.valor} /> : `${int(c.inventario.piezas)} pz`) : '—'}
        s={c.inventario ? `${int(c.inventario.piezas)} pz${c.inventario.semanas != null ? ` · ${c.inventario.semanas.toFixed(1)} sem` : ''}` : 'no reporta'} />
      {verSensible && <Cifra k={`Margen · ${anio}`} v={pct(c.margen)} s="tras NC y bonificaciones" />}
    </CajaMonto>
  );
}
