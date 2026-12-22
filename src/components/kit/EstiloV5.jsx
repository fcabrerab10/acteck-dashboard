// Piezas del estilo v5 (Acteck PCs, Propuestas…) (2026-12-09): un recuadro grande sin líneas y una franja de cifras con una
// protagonista. Sustituyen al hero y a las tarjetas con LA MISMA información (web y celular, misma vista).
import React from 'react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import Pill from './Pill';
import { SinLineasCtx } from './Panel';

export const RELLENO = 'rgba(120,120,128,0.12)';

/** Marca «esta tarjeta se voltea» (la tarjeta completa es el botón; esto sólo lo avisa). */
export function MarcaVoltea({ color, chica = false }) {
  const t = chica ? 16 : 22;
  return <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: t, height: t, borderRadius: 99, fontSize: chica ? 9 : 12, fontWeight: 700, color, background: `${color}26`, flex: 'none' }}>⇄</span>;
}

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
 * `nota` = renglón de texto al pie de la protagonista (la frase y el dato que traía el hero). Además: `chico` (unidad
 * junto a la cifra), `color`, `progress` (0–100), `onClick`, `extra` (nodo al pie) y `cols` (columnas fijas en web).
 * `voltea` = la tarjeta tiene otra cara (marca redonda ⇄ arriba a la derecha; `aria` dice qué hay al otro lado).
 */
export function Cifras({ cifras, movil = false, pad, cols }) {
  const { theme } = useTheme();
  const lista = cifras.filter(Boolean);
  return (
    <div data-entrada-kpis className="cifras-v5" style={{ display: 'grid', gridTemplateColumns: cols && !movil ? `repeat(${cols}, minmax(0, 1fr))` : `repeat(auto-fit, minmax(${movil ? 150 : 190}px, 1fr))`, gap: 10, padding: pad }}>
      {lista.map((c, i) => {
        const pro = !!c.pro;
        const tenue = pro ? { color: 'inherit', opacity: 0.68 } : { color: theme.textMuted };
        return (
          <div key={i} data-pro={pro ? '' : undefined} data-voltea={c.voltea ? '' : undefined} onClick={c.onClick} role={c.onClick ? 'button' : undefined} tabIndex={c.onClick ? 0 : undefined} aria-label={c.aria || undefined}
            onKeyDown={c.onClick ? (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); c.onClick(e); } } : undefined} style={{ cursor: c.onClick ? 'pointer' : undefined, background: pro ? theme.text : RELLENO, color: pro ? theme.bg : theme.text, borderRadius: 22, padding: '13px 14px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, gridColumn: pro && !movil ? 'span 2' : (pro ? '1 / -1' : undefined) }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...tenue }}>{c.eti}</span>
              {c.badge ? <Pill tone={c.badge.tone} size="xs">{c.badge.l}</Pill> : null}
              {c.voltea ? <MarcaVoltea color={pro ? theme.bg : theme.accent} /> : null}
            </div>
            <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: pro ? 28 : 21, fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: c.color || undefined }}>{c.v}{c.chico ? <span style={{ fontSize: 12, fontWeight: 500, marginLeft: 4, ...tenue }}>{c.chico}</span> : null}</span>
            {c.progress != null ? <span style={{ display: 'block', height: 4, borderRadius: 3, background: 'rgba(120,120,128,0.28)', overflow: 'hidden', margin: '2px 0' }}><span style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(100, c.progress))}%`, background: c.color || theme.accent }} /></span> : null}
            {c.sub ? <span style={{ fontSize: 11.5, ...tenue }}>{c.sub}</span> : null}
            {c.nota ? <span style={{ fontSize: 12, lineHeight: 1.4, marginTop: 4, ...tenue }}>{c.nota}</span> : null}
            {c.extra || null}
          </div>
        );
      })}
    </div>
  );
}
