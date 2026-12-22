// Cara de atrás de una tarjeta de facturación: cómo se llega de lo facturado a la venta neta (ver ./desglose.js).
// Va DENTRO de una tarjeta (hereda su color); los subtotales en firme y lo demás tenue. Sólo para internos: quien la
// monta decide (las bonificaciones no las ve el cliente).
import React from 'react';
import Monto, { MontoAuto } from '../../../components/kit/Monto';
import { renglonesDesglose } from './desglose';

/**
 * a       → agregado con fact_bruta, devoluciones, fact_neta, rmas, bonificaciones, venta_neta
 * omitir  → claves que no se listan (p. ej. la que ya es la cifra grande de la tarjeta)
 * corto   → etiquetas cortas para cuadros angostos (Bruta · Devol. · NC · Bonif.)
 * auto    → cada monto busca su recuadro y mide (fuera de una <CajaMonto>)
 * pendiente → lo que está por facturar (órdenes de surtido abiertas): undefined = no se lista · null = la fuente no
 *             está conectada («—») · { monto, ordenes } = renglón aparte, al final (no es parte de la suma)
 */
export default function DesgloseVenta({ a, omitir = [], corto = false, auto = false, tamano = 11.5, pendiente }) {
  const filas = renglonesDesglose(a, { corto }).filter((f) => !omitir.includes(f.clave));
  if (!filas.length && pendiente === undefined) return null;
  const M = auto ? MontoAuto : Monto;
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: corto ? 6 : 8, rowGap: 1, margin: '4px 0 0', fontSize: tamano, lineHeight: 1.4, fontVariantNumeric: 'tabular-nums' }}>
      {filas.map((f) => {
        const estilo = { opacity: f.fuerte ? 1 : 0.68, fontWeight: f.fuerte ? 600 : 400, whiteSpace: 'nowrap' };
        return (
          <React.Fragment key={f.clave}>
            <dt title={f.nombre} style={{ ...estilo, fontWeight: corto ? 400 : estilo.fontWeight, overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.k}</dt>
            <dd style={{ ...estilo, margin: 0, textAlign: 'right' }}><M v={f.v} chico /></dd>
          </React.Fragment>
        );
      })}
      {pendiente !== undefined && (
        <>
          <dt title={pendiente ? `Órdenes de surtido abiertas que todavía no se facturan${pendiente.ordenes ? ` · ${pendiente.ordenes} ${pendiente.ordenes === 1 ? 'orden' : 'órdenes'}` : ''}` : 'Falta que el puente traiga las órdenes de surtido del ERP'}
            style={{ marginTop: 4, opacity: 0.68, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{corto ? 'Por fact.' : 'Por facturar'}</dt>
          <dd style={{ margin: '4px 0 0', textAlign: 'right', whiteSpace: 'nowrap', opacity: pendiente ? 1 : 0.5, fontWeight: pendiente && pendiente.monto > 0 ? 600 : 400 }}>{pendiente ? <M v={pendiente.monto} chico /> : '—'}</dd>
        </>
      )}
    </dl>
  );
}
