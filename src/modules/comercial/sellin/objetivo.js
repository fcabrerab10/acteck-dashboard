// Sell in del cliente propio v5 · objetivo anual con cadencia y promedio mensual (puro, 2026-12-15).
// Fernando: «objetivo anual con cadencia de cómo vamos conforme el avance de los meses» y «el promedio mensual
// diciendo cómo va contra la actualidad».

const suma = (a) => a.reduce((s, v) => s + (Number(v) || 0), 0);

/**
 * mensual = 12 montos del año · cuotas = 12 cuotas mensuales (el objetivo del cliente) · mes = mes en curso (1–12)
 * dia / diasMes = avance del mes en curso. `deberia` = cuota de los meses cerrados + la parte del mes que ya pasó.
 */
export function objetivoAnual({ mensual = [], cuotas = [], mes = 12, dia = 1, diasMes = 30 } = {}) {
  const objetivo = suma(cuotas);
  const llevamos = suma(mensual.slice(0, mes));
  const cerrado = suma(mensual.slice(0, mes - 1));
  const cuotaCerrada = suma(cuotas.slice(0, mes - 1));
  const deberia = cuotaCerrada + (Number(cuotas[mes - 1]) || 0) * Math.min(1, Math.max(0, dia / diasMes));
  let a = 0, o = 0;
  const acum = mensual.map((v, i) => (i < mes ? (a += Number(v) || 0) : null));
  const objAcum = cuotas.map((v) => (o += Number(v) || 0));
  return {
    objetivo, llevamos, deberia,
    pct: objetivo ? (llevamos / objetivo) * 100 : null,
    pctDeberia: objetivo ? (deberia / objetivo) * 100 : null,
    diferencia: llevamos - deberia,                                   // negativo = atrás del ritmo
    pctCerrado: cuotaCerrada ? (cerrado / cuotaCerrada) * 100 : null, // cómo cerramos hasta el último mes completo
    falta: Math.max(0, objetivo - llevamos),
    acum, objAcum,
  };
}

/** Promedio de los meses cerrados del año, contra el mes en curso, el año anterior y lo que pide el objetivo. */
export function promedioMensual({ mensual = [], mensualPrev = [], cuotas = [], mes = 12 } = {}) {
  const cerrados = mensual.slice(0, mes - 1);
  const n = cerrados.length;
  const promedio = n ? suma(cerrados) / n : null;
  const mesActual = Number(mensual[mes - 1]) || 0;
  const prev = mensualPrev.length ? suma(mensualPrev) / 12 : null;
  const objetivo = suma(cuotas);
  return {
    promedio, meses: n, mesActual,
    pctMes: promedio ? (mesActual / promedio) * 100 : null,           // el mes en curso contra el promedio
    prev, vsPrev: promedio && prev ? ((promedio - prev) / prev) * 100 : null,
    pide: objetivo ? objetivo / 12 : null,
  };
}
