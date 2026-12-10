// Acteck PCs · piezas del estilo v5 (2026-12-09): un recuadro grande sin líneas y una franja de cifras con una
// protagonista. Sustituyen al hero y a las tarjetas con LA MISMA información (web y celular, misma vista).
import React from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Pill } from '../../../components/kit';
import { SinLineasCtx } from '../../../components/kit/Panel';

export const RELLENO = 'rgba(120,120,128,0.12)';

/** Recuadro de la pantalla: dentro, los paneles y tablas del kit van sin borde ni rayas. */
export function Recuadro({ movil = false, children }) {
  const { theme } = useTheme();
  return (
    <SinLineasCtx.Provider value>
      <div style={{ margin: movil ? '0 8px' : '6px 4px', padding: movil ? '12px 0' : 16, borderRadius: movil ? 24 : 28, background: theme.surface, color: theme.text, fontFamily: TYPO.fontText }}>
        {children}
      </div>
    </SinLineasCtx.Provider>
  );
}

/**
 * Franja de cifras. cifras = [{ eti, v, sub, badge:{tone,l}, pro, nota }]: `pro` = protagonista (inversa, doble ancho);
 * `nota` = renglón de texto al pie de la protagonista (la frase y el dato que traía el hero).
 */
export function Cifras({ cifras, movil = false, pad }) {
  const { theme } = useTheme();
  const lista = cifras.filter(Boolean);
  return (
    <div data-entrada-kpis style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${movil ? 150 : 190}px, 1fr))`, gap: 10, padding: pad }}>
      {lista.map((c, i) => {
        const pro = !!c.pro;
        const tenue = pro ? { color: 'inherit', opacity: 0.68 } : { color: theme.textMuted };
        return (
          <div key={i} style={{ background: pro ? theme.text : RELLENO, color: pro ? theme.bg : theme.text, borderRadius: 22, padding: '13px 14px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, gridColumn: pro && !movil ? 'span 2' : (pro ? '1 / -1' : undefined) }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...tenue }}>{c.eti}</span>
              {c.badge ? <Pill tone={c.badge.tone} size="xs">{c.badge.l}</Pill> : null}
            </div>
            <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: pro ? 28 : 21, fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{c.v}</span>
            {c.sub ? <span style={{ fontSize: 11.5, ...tenue }}>{c.sub}</span> : null}
            {c.nota ? <span style={{ fontSize: 12, lineHeight: 1.4, marginTop: 4, ...tenue }}>{c.nota}</span> : null}
          </div>
        );
      })}
    </div>
  );
}
