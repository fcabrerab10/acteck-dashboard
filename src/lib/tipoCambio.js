// Tipo de cambio USD → MXN del día (2026-12-09, S&OP v5: «los montos en pesos al tipo de cambio del día»).
// Se pide una vez al día a un servicio público sin llave (no se manda ningún dato del usuario ni del negocio) y se
// guarda en localStorage; si el servicio no contesta se usa el último guardado y, si nunca hubo, queda en null
// (la pantalla pinta dólares y lo dice). No es el FIX oficial de Banxico (ese pide token): es el de mercado del día.
import { useEffect, useState } from 'react';

const LLAVE = 'acteck_tc_usd_mxn_v1';
const FUENTES = [
  { url: 'https://open.er-api.com/v6/latest/USD', leer: (j) => j?.rates?.MXN },
  { url: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=MXN', leer: (j) => j?.rates?.MXN },
];
const hoyIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** ¿Sirve como tipo de cambio? (número razonable para USD → MXN). */
export const tcValido = (n) => Number.isFinite(Number(n)) && Number(n) > 5 && Number(n) < 100;

export function leerGuardado(almacen = globalThis.localStorage) {
  try {
    const g = JSON.parse(almacen?.getItem(LLAVE) || 'null');
    return g && tcValido(g.tc) ? g : null;
  } catch { return null; }
}

let enVuelo = null;
export async function pedirTipoCambio({ fetchFn = globalThis.fetch, almacen = globalThis.localStorage } = {}) {
  for (const f of FUENTES) {
    try {
      const r = await fetchFn(f.url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) continue;
      const tc = Number(f.leer(await r.json()));
      if (!tcValido(tc)) continue;
      const g = { tc, fecha: hoyIso() };
      try { almacen?.setItem(LLAVE, JSON.stringify(g)); } catch { /* sin almacenamiento */ }
      return g;
    } catch { /* siguiente fuente */ }
  }
  return null;
}

/** { tc, fecha, deHoy } — tc null mientras no haya ninguno. */
export function useTipoCambio() {
  const [g, setG] = useState(() => leerGuardado());
  useEffect(() => {
    if (g && g.fecha === hoyIso()) return undefined;
    let vivo = true;
    enVuelo = enVuelo || pedirTipoCambio().finally(() => { enVuelo = null; });
    enVuelo.then((n) => { if (vivo && n) setG(n); });
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { tc: g?.tc ?? null, fecha: g?.fecha ?? null, deHoy: !!g && g.fecha === hoyIso() };
}
