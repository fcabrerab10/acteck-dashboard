// Página del cliente · «Sell in vs sell out del año, con la cuota» (2026-10-26). Puro.
// Serie de los 12 meses del año elegido: sell in del cliente (cliente.mensual), sell out de la cuenta ligada
// (v_sellout_cuenta_mes), sell in del año anterior y cuota mensual (v_cuota_erp_mes → mapaCuotas). Y la frase de lectura.
import { moneyCompact1 } from '../../../lib/format.js';
import { MESES, N, idxMes } from './calc';

const mesLbl = (m) => MESES[m - 1].toLowerCase();
const fmtM = (n) => moneyCompact1(n, { signo: '−' });   // formato único: src/lib/format.js

/**
 * 12 filas { x, mes, sellIn, ventaNeta, sellOut, anterior, cuota }. Los meses después de `hastaMes` llevan sellIn/sellOut
 * null (la línea se detiene); cuota y año anterior van completos. Sin cuenta → sellOut null; sin cuota → cuota null.
 * `ventaNeta` (bruta − devoluciones − notas de crédito − bonificaciones) es contra lo que se mide la cuota (2026-12-07);
 * si el mensual no la trae (fichas de clientes propios) va en null y la cuota se compara con `sellIn` SÓLO si se pide.
 */
export function serieSiSoAnio({ mensual, mensualSO = [], cuenta = null, cuotas = null, cliente, anio, hastaMes = 12, soRepetido = 'sumar' }) {
  // ÚNICA serie sell in vs sell out del año (web y celular; calculoLista.js#serieAnioSiSo es un envoltorio de ésta).
  // `soRepetido`: si la cuenta trae más de una fila en un mes, la página web las suma ('sumar') y el celular toma la
  // primera ('primera'). Con una fila por mes (lo normal) dan lo mismo.
  const so = new Map();
  if (cuenta) for (const r of mensualSO) if (r.cuenta === cuenta && N(r.anio) === anio) { const m = N(r.mes); if (soRepetido === 'primera') { if (!so.has(m)) so.set(m, N(r.importe)); } else so.set(m, N(so.get(m)) + N(r.importe)); }
  // ¿El mensual trae venta neta? (un mes sin fila cuenta como 0 sólo si los demás sí la traen)
  let hayNeta = false;
  if (mensual?.values) for (const v of mensual.values()) if (v && v.venta_neta != null) { hayNeta = true; break; }
  return Array.from({ length: 12 }, (_, i) => {
    const mes = i + 1, k = idxMes(anio, mes);
    const futuro = mes > hastaMes;
    const cuota = cuotas ? cuotas.get(`${cliente}|${anio}|${mes}`) : undefined;
    const a = mensual?.get?.(k);
    return {
      x: MESES[i], mes,
      sellIn: futuro ? null : N(a?.fact_neta),
      ventaNeta: futuro || !a || a.venta_neta == null ? (futuro || !hayNeta ? null : 0) : N(a.venta_neta),
      sellOut: cuenta ? (futuro ? null : N(so.get(mes))) : null,
      anterior: N(mensual?.get?.(k - 12)?.fact_neta),
      cuota: cuota == null ? null : N(cuota),
    };
  });
}

/**
 * Frase corta: racha contra la cuota + último mes con sell out (desplazó / le vendimos / SO/SI).
 * La cuota se compara con `cuotaCon` = 'ventaNeta' (default, 2026-12-07) o 'sellIn'; si el dato no viene, la frase
 * no habla de cuota (nunca compara en silencio con otra medida).
 */
export function fraseSiSo(serie = [], { anio, hastaMes = 12, cuotaCon = 'ventaNeta' } = {}) {
  const conSI = serie.filter((d) => d.mes <= hastaMes && (d.sellIn || 0) > 0);
  if (!conSI.length) return `Sin facturación en ${anio}.`;
  const ult = conSI.at(-1);
  const partes = [];
  // Racha contra la cuota, hacia atrás desde el último mes con venta.
  const conCuota = serie.filter((d) => d.mes <= ult.mes && d.cuota > 0);
  const base = (d) => d[cuotaCon];
  if (conCuota.length && ult.cuota > 0 && base(ult) != null) {
    const arriba = base(ult) >= ult.cuota;
    let desde = ult.mes;
    for (let m = ult.mes - 1; m >= 1; m -= 1) {
      const d = serie[m - 1];
      if (!(d.cuota > 0)) break;
      if ((base(d) || 0) >= d.cuota !== arriba) break;
      desde = m;
    }
    const pctUlt = Math.round((base(ult) / ult.cuota) * 100);
    partes.push(desde === ult.mes
      ? `${arriba ? 'arriba' : 'debajo'} de cuota en ${mesLbl(ult.mes)} (${pctUlt} %)`
      : `${arriba ? 'arriba' : 'debajo'} de cuota desde ${mesLbl(desde)} (${mesLbl(ult.mes)} al ${pctUlt} %)`);
  }
  const conSO = serie.filter((d) => d.mes <= hastaMes && (d.sellOut || 0) > 0);
  if (conSO.length) {
    const u = conSO.at(-1);
    const si = u.sellIn || 0;
    const ratio = si > 0 ? (u.sellOut / si).toFixed(1) : null;
    partes.push(`en ${mesLbl(u.mes)} desplazó ${fmtM(u.sellOut)} y le vendimos ${fmtM(si)}${ratio ? `: SO/SI ${ratio}` : ' (sin sell in ese mes)'}`);
  } else {
    const prev = ult.anterior || 0;
    const yoy = prev > 0 ? Math.round(((ult.sellIn - prev) / prev) * 100) : null;
    partes.push(`en ${mesLbl(ult.mes)} le vendimos ${fmtM(ult.sellIn)}${yoy != null ? ` (${yoy >= 0 ? '+' : '−'}${Math.abs(yoy)} % vs ${mesLbl(ult.mes)} ${anio - 1})` : ''}`);
  }
  const f = partes.join('; ');
  return f.charAt(0).toUpperCase() + f.slice(1) + '.';
}
