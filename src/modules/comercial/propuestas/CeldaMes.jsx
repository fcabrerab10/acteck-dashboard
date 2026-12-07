// CeldaMes — venta de un mes junto al inventario con el que ARRANCÓ el cliente (2026-12-01). La usan el armador
// web (renglón de una línea) y el del celular (`etiqueta` = nombre del mes arriba, números un poco más grandes).
// `apilada` (armador en pantalla angosta): el inventario va DEBAJO de la venta, así la columna pide la mitad de ancho.
//   venta en negrita · pegado en chico el inventario de arranque · barrita: qué tan surtido arrancó contra un mes de venta
//   naranja = arrancó casi sin inventario · verde «↑N» = se resurtió durante el mes
import React from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { int } from '../../../lib/format';
import { celdaMes } from './referencia';

export default function CeldaMes({ venta, inv, ritmo, actual = false, etiqueta = null, apilada = false }) {
  const { theme } = useTheme();
  const c = celdaMes(venta, inv, ritmo);
  const naranja = theme.orange || '#FF9500', verde = theme.green || '#34C759';
  const col = c.res ? verde : c.sin ? naranja : null;
  const tenue = theme.textSubtle || theme.textMuted;
  const tip = c.hay ? `Vendió ${int(c.venta)} · arrancó el mes con ${int(c.ini)}${c.res ? ` y se resurtió hasta ${int(c.max)}` : ''}${c.sin ? ' (casi sin inventario)' : ''}` : `Vendió ${int(c.venta)} · sin foto de inventario de ese mes`;
  const g = !!etiqueta;
  return (
    <span title={tip} style={{ display: 'inline-flex', flexDirection: 'column', gap: g ? 2 : 1, minWidth: g ? 0 : apilada ? 30 : 44, flex: g ? 1 : undefined, verticalAlign: 'middle', fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' }}>
      {g && <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: actual ? (theme.accent || '#007AFF') : theme.textMuted }}>{etiqueta}</span>}
      <span style={{ display: 'flex', flexDirection: apilada ? 'column' : 'row', alignItems: apilada ? 'flex-end' : 'baseline', justifyContent: g ? 'flex-start' : 'flex-end', gap: apilada ? 0 : 4, lineHeight: 1.15 }}>
        <span style={{ fontSize: g ? 14 : undefined, fontWeight: c.venta ? 600 : 400, color: !c.venta ? tenue : actual ? (theme.accent || '#007AFF') : theme.text }}>{c.venta ? int(c.venta) : '—'}</span>
        {c.hay && <span style={{ fontSize: g ? 10.5 : 9, color: c.sin ? naranja : theme.textMuted, fontWeight: c.sin ? 600 : 400 }}>{int(c.ini)}{c.res ? <span style={{ color: verde, fontWeight: 600 }}>↑{int(c.max)}</span> : null}</span>}
      </span>
      {c.hay && <span style={{ height: g ? 3 : 2, borderRadius: 99, background: theme.border, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${c.pct}%`, borderRadius: 99, background: col || tenue, opacity: col ? 1 : 0.55 }} /></span>}
    </span>
  );
}
