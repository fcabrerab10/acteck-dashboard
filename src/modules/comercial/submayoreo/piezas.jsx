// Submayoreo · piezas de la pantalla (estilo v5: sin líneas, cuadros de relleno).
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, ArrowDown, ChevronsUpDown, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { RELLENO } from '../../../components/kit/EstiloV5';
import { moneyCompact } from '../../../lib/format';
import { MontoAuto } from '../../../components/kit/Monto';
import { repartoMemorias } from './calculo';

export const RELLENO2 = 'rgba(120,120,128,0.07)';
export const fmtPct = (p, d = 0) => (p == null || !Number.isFinite(p) ? '—' : `${p.toFixed(d)} %`);
export const fmtM = (v) => (v ? moneyCompact(v) : '—');
export const colorTono = (theme, t) => ({ verde: theme.green, naranja: theme.orange, rojo: theme.red, gris: theme.textMuted }[t] || theme.text);
export const PALETA = ['#0A84FF', '#BF5AF2', '#FF9F0A', '#40C8E0', '#30D158', '#FF453A', '#FFD60A', '#8E8E93'];

export function Caja({ children, style, suave = true }) {
  return <div style={{ background: suave ? RELLENO2 : RELLENO, borderRadius: 22, padding: '14px 16px', minWidth: 0, ...style }}>{children}</div>;
}

export function Titulo({ children, nota, derecha }) {
  const { theme } = useTheme();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{children}</span>
      {nota ? <span style={{ fontSize: 12.5, color: theme.textMuted }}>{nota}</span> : null}
      {derecha ? <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center' }}>{derecha}</span> : null}
    </div>
  );
}

export function Pastilla({ children, activo, onClick, color, title }) {
  const { theme } = useTheme();
  return (
    <button type="button" onClick={onClick} title={title} style={{ border: 0, cursor: onClick ? 'pointer' : 'default', borderRadius: 999, padding: '0 12px', minHeight: 30, display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: TYPO.fontText, fontSize: 12.5, whiteSpace: 'nowrap', background: activo ? (color || theme.accent) : RELLENO, color: activo ? '#FFF' : theme.text }}>
      {children}
    </button>
  );
}

/** Tira de 12 meses: más oscuro = más compra. */
export function Tira({ valores = [] }) {
  const { theme } = useTheme();
  const mx = Math.max(...valores, 1);
  return (
    <span style={{ display: 'inline-flex', gap: 2, verticalAlign: 'middle' }}>
      {valores.map((v, i) => <i key={i} style={{ width: 6, height: 16, borderRadius: 3, background: theme.accent, opacity: v > 0 ? 0.25 + 0.75 * (v / mx) : 0.1 }} />)}
    </span>
  );
}

/** Ritmo de compra en palabras (ver `ritmoDe`): últimos 3 meses contra los 3 anteriores. */
export function PillRitmo({ ritmo }) {
  const { theme } = useTheme();
  if (!ritmo) return <span style={{ color: theme.textMuted }}>—</span>;
  const p = ritmo.pct == null ? '' : ` · ${ritmo.pct >= 0 ? '+' : '−'}${Math.abs(ritmo.pct).toFixed(0)} %`;
  const [color, txt] = ritmo.t === 'sube' ? [theme.green, `▲ Creciendo${p}`] : ritmo.t === 'baja' ? [theme.red, `▼ Cayendo${p}`]
    : ritmo.t === 'igual' ? [theme.textMuted, `● Estable${p}`] : ritmo.t === 'nuevo' ? [theme.accent, 'Nuevo']
      : [theme.orange, `Sin compra${ritmo.dias != null ? ` · ${ritmo.dias} días` : ''}`];
  return <span title="Últimos 3 meses contra los 3 anteriores" style={{ display: 'inline-block', borderRadius: 999, padding: '2px 9px', fontSize: 12, fontWeight: 600, color, background: ritmo.t === 'igual' ? RELLENO : `color-mix(in srgb, ${color} 15%, transparent)` }}>{txt}</span>;
}

/** Compra del mes elegido y de los dos anteriores, en cuadritos. meses = [{ eti, v, actual }]. */
export function TresMeses({ meses = [] }) {
  const { theme } = useTheme();
  return (
    <span style={{ display: 'inline-flex', gap: 6, flex: 'none', fontVariantNumeric: 'tabular-nums' }}>
      {meses.map((m) => (
        <span key={m.eti} style={{ background: theme.surface, borderRadius: 12, padding: '5px 11px', display: 'grid', gap: 0, minWidth: 64, boxShadow: m.actual ? `inset 0 0 0 1.5px color-mix(in srgb, ${theme.accent} 60%, transparent)` : undefined }}>
          <span style={{ fontSize: 11, color: theme.textMuted }}>{m.eti}</span>
          <b style={{ fontSize: 14, fontWeight: 650, color: theme.text }}>{m.v > 0 ? moneyCompact(m.v) : '—'}</b>
        </span>
      ))}
    </span>
  );
}

/** % con barrita. */
export function PctBarra({ pct, color, ancho = 44 }) {
  const { theme } = useTheme();
  if (pct == null) return <span style={{ color: theme.textMuted }}>—</span>;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
      <span style={{ width: ancho, height: 5, borderRadius: 9, background: RELLENO, overflow: 'hidden', display: 'inline-block' }}>
        <span style={{ display: 'block', height: '100%', borderRadius: 9, width: `${Math.max(0, Math.min(100, pct))}%`, background: color || theme.accent }} />
      </span>
      <span style={{ color: color || theme.text, minWidth: 40, textAlign: 'right' }}>{fmtPct(pct)}</span>
    </span>
  );
}

/** Pay con leyenda en porcentaje. filas = [{ nombre, importe, pct, skus }]. Tocar una fila la elige. */
export function Dona({ filas = [], centro, sub, elegido, onElegir, max = 7 }) {
  const { theme } = useTheme();
  const lista = useMemo(() => {
    const ord = filas.filter((f) => f.importe > 0);
    if (ord.length <= max) return ord;
    const resto = ord.slice(max - 1);
    return [...ord.slice(0, max - 1), { nombre: 'Otras', importe: resto.reduce((s, f) => s + f.importe, 0), pct: resto.reduce((s, f) => s + (f.pct || 0), 0), skus: resto.reduce((s, f) => s + (f.skus || 0), 0), fijo: true }];
  }, [filas, max]);
  const total = lista.reduce((s, f) => s + f.importe, 0);
  const R = 46, L = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg viewBox="0 0 120 120" width="120" height="120" style={{ flex: 'none' }} role="img" aria-label="Reparto">
        {total > 0 ? lista.map((f, i) => {
          const fr = f.importe / total; const seg = (
            <circle key={f.nombre} cx="60" cy="60" r={R} fill="none" stroke={PALETA[i % PALETA.length]} strokeWidth="16"
              strokeDasharray={`${Math.max(0.5, fr * L - 1.5)} ${L}`} strokeDashoffset={-acc * L} transform="rotate(-90 60 60)"
              opacity={elegido && elegido !== f.nombre ? 0.3 : 1} />
          ); acc += fr; return seg;
        }) : <circle cx="60" cy="60" r={R} fill="none" stroke={RELLENO} strokeWidth="16" />}
        <text x="60" y="58" textAnchor="middle" style={{ fill: theme.text, fontSize: 13, fontWeight: 700, fontFamily: TYPO.fontRounded || TYPO.fontText }}>{centro}</text>
        <text x="60" y="73" textAnchor="middle" style={{ fill: theme.textMuted, fontSize: 10 }}>{sub}</text>
      </svg>
      <div style={{ flex: 1, minWidth: 150, display: 'grid', gap: 5, fontSize: 13 }}>
        {lista.map((f, i) => (
          <div key={f.nombre} onClick={onElegir && !f.fijo ? () => onElegir(elegido === f.nombre ? null : f.nombre) : undefined}
            style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: onElegir && !f.fijo ? 'pointer' : 'default', opacity: elegido && elegido !== f.nombre ? 0.45 : 1 }}>
            <i style={{ width: 9, height: 9, borderRadius: 3, background: PALETA[i % PALETA.length], flex: 'none' }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.nombre}</span>
            <b style={{ marginLeft: 'auto', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fmtPct(f.pct, 1)}</b>
            <span style={{ color: theme.textMuted, width: 56, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{moneyCompact(f.importe)}</span>
          </div>
        ))}
        {!lista.length ? <span style={{ color: theme.textMuted }}>Sin compra en el período</span> : null}
      </div>
    </div>
  );
}

/** Un botón «Filtros» que despliega sus listas. grupos = [{ id, label, valor, opciones:[[id,label]] }]. */
export function FiltrosBoton({ grupos = [], onCambio }) {
  const { theme } = useTheme();
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!pos) return undefined;
    const cerrar = (e) => { if (!e.target.closest?.('[data-filtro-sub]')) setPos(null); };
    const fuera = () => setPos(null);
    document.addEventListener('pointerdown', cerrar); window.addEventListener('resize', fuera);
    return () => { document.removeEventListener('pointerdown', cerrar); window.removeEventListener('resize', fuera); };
  }, [pos]);
  const activos = grupos.filter((g) => g.valor && g.valor !== 'todos');
  const abrir = () => {
    if (pos) return setPos(null);
    const r = ref.current.getBoundingClientRect();
    return setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 268)) });
  };
  const etiqueta = activos.length ? activos.map((g) => g.opciones.find(([id]) => String(id) === String(g.valor))?.[1] || g.valor).join(' · ') : 'Filtros';
  return (
    <>
      <button ref={ref} type="button" data-filtro-sub="" onClick={abrir} aria-expanded={!!pos}
        style={{ border: 0, cursor: 'pointer', borderRadius: 999, padding: '0 12px', height: 30, maxWidth: 320, display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: TYPO.fontText, fontSize: 12.5, whiteSpace: 'nowrap', background: activos.length ? theme.accent : RELLENO, color: activos.length ? '#FFF' : theme.text }}>
        <SlidersHorizontal size={12} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{etiqueta}</span><ChevronDown size={12} />
      </button>
      {pos ? createPortal(
        <div data-filtro-sub="" style={{ position: 'fixed', top: pos.top, left: pos.left, width: 260, zIndex: 3000, background: theme.surface, color: theme.text, borderRadius: 18, padding: 12, boxShadow: '0 12px 40px rgba(0,0,0,0.35)', display: 'grid', gap: 10, fontFamily: TYPO.fontText }}>
          {grupos.map((g) => (
            <label key={g.id} style={{ display: 'grid', gap: 4, fontSize: 12, color: theme.textMuted }}>
              {g.label}
              <select value={g.valor || 'todos'} onChange={(e) => onCambio(g.id, e.target.value)}
                style={{ border: 0, borderRadius: 10, padding: '7px 8px', background: RELLENO, color: theme.text, fontSize: 13, fontFamily: 'inherit' }}>
                <option value="todos">Todos</option>
                {g.opciones.map(([id, l]) => <option key={id} value={id}>{l}</option>)}
              </select>
            </label>
          ))}
          {activos.length ? <button type="button" onClick={() => { grupos.forEach((g) => onCambio(g.id, 'todos')); setPos(null); }} style={{ border: 0, background: 'none', color: theme.accent, cursor: 'pointer', fontSize: 12.5, textAlign: 'left', padding: 0 }}>Quitar filtros</button> : null}
        </div>, document.body) : null}
    </>
  );
}

export function Buscador({ valor, onCambio, placeholder = 'Buscar…', ancho = 230 }) {
  const { theme } = useTheme();
  return (
    <input value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} aria-label={placeholder}
      style={{ border: 0, borderRadius: 999, padding: '0 14px', height: 30, width: ancho, maxWidth: '100%', background: RELLENO, color: theme.text, fontSize: 13, fontFamily: TYPO.fontText, outlineColor: theme.accent }} />
  );
}

/**
 * Tabla sin líneas. columnas = [{ k, t, izq, render(r), valor(r), ancho, title }]. Con `valor` la columna se ordena
 * (flecha tenue sin orden, azul con orden). Sin orden elegido respeta el orden de `filas`.
 */
export function Tabla({ columnas, filas, onFila, lote = 60, pie, vacio = 'Sin datos', filaKey = (r, i) => r.id || r.sku || i, expandida, renderExpandida, alto }) {
  const { theme } = useTheme();
  const [orden, setOrden] = useState(null); // { k, dir }
  const [n, setN] = useState(lote);
  useEffect(() => { setN(lote); }, [filas, lote]);
  // Columnas con `desde: N` sólo se pintan si la caja mide N px o más (Duo y celular): lo que sale va en el renglón abierto.
  const caja = useRef(null);
  const [ancho, setAncho] = useState(null);
  useLayoutEffect(() => {
    const el = caja.current; if (!el) return undefined;
    const medir = () => setAncho(el.clientWidth);
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(medir); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // `columnas` puede ser una función del ancho medido (la página decide qué cabe; ver `columnasQueCaben` en calculo.js).
  const entrada = columnas;
  const todas = useMemo(() => (typeof entrada === 'function' ? entrada(ancho) : entrada), [entrada, ancho]);
  columnas = useMemo(() => (ancho == null ? todas : todas.filter((c) => !c.desde || ancho >= c.desde)), [todas, ancho]);
  const ordenadas = useMemo(() => {
    if (!orden) return filas;
    const col = todas.find((c) => c.k === orden.k);
    if (!col?.valor) return filas;
    const s = orden.dir === 'asc' ? 1 : -1;
    return [...filas].sort((a, b) => {
      const va = col.valor(a), vb = col.valor(b);
      if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
      return (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * s;
    });
  }, [filas, orden, todas]);
  const tocar = (c) => setOrden((o) => (!o || o.k !== c.k ? { k: c.k, dir: c.izq ? 'asc' : 'desc' } : o.dir === (c.izq ? 'asc' : 'desc') ? { k: c.k, dir: c.izq ? 'desc' : 'asc' } : null));
  // Con `alto` la tabla es chica y se navega dentro: encabezado y total quedan fijos (lo pidió Fernando; no lleva caja-alta).
  const fijo = alto ? { position: 'sticky', zIndex: 1, background: theme.surface } : null;
  const th = { fontWeight: 500, color: theme.textMuted, fontSize: 12, padding: '6px 6px', whiteSpace: 'nowrap', ...(fijo ? { ...fijo, top: 0 } : null) };
  const td = { padding: '7px 6px', whiteSpace: 'nowrap', fontSize: 13 };
  return (
    <div ref={caja} style={{ overflowX: 'auto', ...(alto ? { maxHeight: alto, overflowY: 'auto', overscrollBehavior: 'contain', borderRadius: 14 } : null) }}>
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontVariantNumeric: 'tabular-nums', fontFamily: TYPO.fontText }}>
        <thead>
          <tr>
            {columnas.map((c) => {
              const act = orden?.k === c.k;
              return (
                <th key={c.k} title={c.title} onClick={c.valor ? () => tocar(c) : undefined} style={{ ...th, ...(c.pad != null ? { padding: `6px ${c.pad}px` } : null), textAlign: c.izq ? 'left' : 'right', width: c.ancho, cursor: c.valor ? 'pointer' : 'default', color: act ? theme.accent : theme.textMuted }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    {c.t}
                    {c.valor ? (act ? (orden.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ChevronsUpDown size={11} style={{ opacity: 0.45 }} />) : null}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {ordenadas.slice(0, n).map((r, i) => {
            const key = filaKey(r, i);
            const abierta = expandida != null && expandida === key;
            return (
              <React.Fragment key={key}>
                <tr onClick={onFila ? () => onFila(r) : undefined} className="sub-fila" style={{ cursor: onFila ? 'pointer' : 'default', background: abierta ? RELLENO : undefined }}>
                  {columnas.map((c, j) => (
                    <td key={c.k} style={{ ...td, ...(c.pad != null ? { padding: `7px ${c.pad}px` } : null), ...(c.fs ? { fontSize: c.fs } : null), textAlign: c.izq ? 'left' : 'right', borderRadius: j === 0 ? '10px 0 0 10px' : j === columnas.length - 1 ? '0 10px 10px 0' : 0, maxWidth: c.max && ancho != null && ancho < 520 ? Math.min(c.max, 150) : c.max, overflow: c.max ? 'hidden' : undefined, textOverflow: c.max ? 'ellipsis' : undefined }}>{c.render ? c.render(r, { ancho }) : r[c.k]}</td>
                  ))}
                </tr>
                {abierta && renderExpandida ? <tr><td colSpan={columnas.length} style={{ padding: '4px 0 10px' }}>{renderExpandida(r, { ancho })}</td></tr> : null}
              </React.Fragment>
            );
          })}
          {!ordenadas.length ? <tr><td colSpan={columnas.length} style={{ ...td, color: theme.textMuted, textAlign: 'left' }}>{vacio}</td></tr> : null}
          {pie ? (
            <tr>
              {columnas.map((c, j) => <td key={c.k} style={{ ...td, fontWeight: 600, background: RELLENO, ...(fijo ? { ...fijo, bottom: 0, backgroundImage: `linear-gradient(${RELLENO}, ${RELLENO})`, backgroundColor: theme.surface } : null), textAlign: c.izq ? 'left' : 'right', borderRadius: j === 0 ? '10px 0 0 10px' : j === columnas.length - 1 ? '0 10px 10px 0' : 0 }}>{pie[c.k] ?? ''}</td>)}
            </tr>
          ) : null}
        </tbody>
      </table>
      {ordenadas.length > n ? <button type="button" onClick={() => setN((x) => x + lote * 2)} style={{ border: 0, background: RELLENO, color: theme.text, borderRadius: 999, padding: '6px 14px', margin: '8px 0 0', cursor: 'pointer', fontSize: 12.5 }}>Mostrar {Math.min(lote * 2, ordenadas.length - n)} más · {ordenadas.length - n} restantes</button> : null}
    </div>
  );
}

/** Apartado «Negocio normal y memorias USB»: las memorias cuentan para la cuota, pero se ven por separado. */
export function NormalYMemorias({ ytd, memYtd, mesV, memMes, cuotaYtd, periodo, nomMes, movil }) {
  const { theme } = useTheme();
  const r = repartoMemorias({ ytd, memYtd, mesV, memMes, cuotaYtd });
  const fr = ytd > 0 ? Math.max(0, Math.min(1, r.memYtd / ytd)) : 0;
  const lado = (eti, color, v, sub) => (
    <div style={{ flex: '1 1 200px', minWidth: 0, borderRadius: 16, background: RELLENO2, padding: '10px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: theme.textMuted }}><span style={{ width: 8, height: 8, borderRadius: 99, background: color }} />{eti}</div>
      <div style={{ fontFamily: TYPO.fontRounded, fontSize: movil ? 20 : 22, fontWeight: 700, marginTop: 2 }}><MontoAuto v={v} /></div>
      <div style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>{sub}</div>
    </div>
  );
  return (
    <Caja>
      <Titulo nota={`${periodo} · las memorias sí cuentan para la cuota`}>Negocio normal y memorias USB</Titulo>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {lado('Negocio normal', theme.accent || '#0A84FF', r.normalYtd, `${fmtPct(r.pctMem == null ? null : 100 - r.pctMem)} de la compra${r.pctCuotaNormal != null ? ` · ${fmtPct(r.pctCuotaNormal)} de la cuota por sí solo` : ''} · ${nomMes.toLowerCase()} ${fmtM(r.normalMes)}`)}
        {lado('Memorias USB', '#FF9F0A', r.memYtd, `${fmtPct(r.pctMem)} de la compra · ${nomMes.toLowerCase()} ${fmtM(r.memMes)}`)}
      </div>
      <div style={{ display: 'flex', height: 6, borderRadius: 99, overflow: 'hidden', marginTop: 10, background: RELLENO }}>
        <div style={{ width: `${(1 - fr) * 100}%`, background: theme.accent || '#0A84FF' }} />
        <div style={{ width: `${fr * 100}%`, background: '#FF9F0A' }} />
      </div>
    </Caja>
  );
}
