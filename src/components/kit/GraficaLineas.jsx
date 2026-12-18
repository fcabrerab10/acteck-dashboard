// GraficaLineas · Kit V3 · la única gráfica de evolución mensual del dashboard (estilo B "Bolsa" con la
// línea de A: trazo 2.4 px con relleno degradado bajo la serie principal). Recharts ComposedChart sin animación.
//
// datos:  [{ x: 'Ene', actual, anterior, cuota, cuotaMin?, … }]  (x = etiqueta del eje; el resto son claves de `series`)
// series: [{ key, label, tipo: 'principal' | 'anterior' | 'cuota' | 'linea', color?, dash?, eje?: 'izq' | 'der', formato? }]
//   principal → área + puntos + máx/mín · anterior → gris punteado 4 4 · cuota → verde punteado 2 4 · linea → color libre.
//   lectura → NO se dibuja: sólo sale en las pastillas del mes bajo el cursor (p. ej. el monto junto a las piezas).
//   eje 'der' pinta la serie contra un segundo eje oculto (p. ej. MC % junto a pesos).
// formato:         fn(valor) → texto (default moneyCompact). Se usa en pastillas, anotaciones y eje.
// alto:            px (default 240). compacto: sin anotaciones, sin eje Y ni leyenda (tarjetas chicas / móvil); la lectura del cursor se conserva.
// mesActivo:       índice a resaltar (punto grande + etiqueta del eje en negritas).
// mesesAtenuados:  índices fuera de la selección de trimestres → los puntos bajan a opacidad .35 y un velo del color
//                  de la superficie (overlay absoluto sobre el SVG) deja la zona al 35 %.
// onClickMes(i):   clic en un mes. mostrarMinMax (default true). puntos (default: datos.length <= 24).
// titulo/meta/acciones: si se pasan, envuelve en Panel y la cabecera de valores va en `acciones`.
// Cabecera de valores: pastillas con el mes bajo el cursor (o mesActivo, o el último con dato): principal (azul),
// anterior (gris), cuota (verde), las demás series (gris) y Δ % vs anterior (DeltaPill). No hay tooltip flotante:
// el cursor es una guía vertical punteada y la cabecera hace de lectura del mes.
// Con el dedo (2026-12-07): arrastrar de lado sobre la gráfica la recorre (la guía sigue al dedo y las pastillas leen
// el mes más cercano); un toque fija la lectura en ese mes y se queda hasta tocar fuera. Deslizar hacia arriba o abajo
// sigue moviendo la página (touch-action: pan-y) y mantener presionado ya no selecciona texto.
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, Tooltip, CartesianGrid, LabelList, useXAxisScale, usePlotArea } from 'recharts';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { moneyCompact } from '../../lib/format';
import Panel from './Panel';
import Pill, { DeltaPill } from './Pill';

const OPACIDAD_ATENUADO = 0.35;
const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** Colores y trazo de cada tipo de serie a partir del tema. */
function estiloSerie(theme, s, i) {
  const libres = [theme.orange, theme.purple, theme.pink, theme.teal, theme.indigo].filter(Boolean);
  switch (s.tipo) {
    case 'principal': return { color: s.color || theme.accent, width: 2.4, dash: s.dash };
    case 'anterior':  return { color: s.color || theme.textMuted, width: 1.6, dash: s.dash || '4 4' };
    case 'cuota':     return { color: s.color || theme.green, width: 1.6, dash: s.dash || '2 4' };
    default:          return { color: s.color || libres[i % libres.length] || theme.orange, width: 1.6, dash: s.dash };
  }
}

/** Mide la zona de los meses atenuados y la reporta al padre (Recharts pinta sus hijos desconocidos por
 *  debajo de las series, así que el velo se dibuja fuera del SVG, como overlay absoluto). Hooks de Recharts 3. */
/** Deja en `destino` la posición horizontal (px dentro del SVG) de cada mes: con eso la propia gráfica sabe qué mes
 *  queda bajo el cursor o el dedo, sin depender del estado interno de Recharts (que con el dedo sólo se entera de los
 *  toques, no del arrastre). */
function MideEscala({ etiquetas, destino }) {
  const escala = useXAxisScale();
  useEffect(() => {
    destino.current = escala ? etiquetas.map((e) => { const v = Number(escala(e)); return Number.isFinite(v) ? v : null; }) : [];
  });
  return null;
}

function MideBandas({ indices, etiquetas, onMedir }) {
  const escala = useXAxisScale();
  const area = usePlotArea();
  let rects = [];
  if (escala && area && indices.length && etiquetas.length >= 2) {
    const x0 = escala(etiquetas[0]), x1 = escala(etiquetas[1]);
    if (x0 != null && x1 != null) {
      const paso = Math.abs(x1 - x0), n = etiquetas.length;
      const tramos = [];
      [...indices].sort((a, b) => a - b).forEach((i) => {
        const t = tramos[tramos.length - 1];
        if (t && t.fin === i - 1) t.fin = i; else tramos.push({ ini: i, fin: i });
      });
      rects = tramos.map((t) => {
        const xi = escala(etiquetas[t.ini]), xf = escala(etiquetas[t.fin]);
        if (xi == null || xf == null) return null;
        const izq = t.ini === 0 ? area.x : xi - paso / 2;
        const der = t.fin === n - 1 ? area.x + area.width : xf + paso / 2;
        return { x: izq, y: area.y, w: Math.max(0, der - izq), h: area.height };
      }).filter(Boolean);
    }
  }
  const firma = JSON.stringify(rects);
  useEffect(() => { onMedir(rects); }, [firma]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Cursor continuo (2026-09-22, Fernando: «el cursor salta mes a mes»). En vez del cursor de Recharts,
 *  que brinca al mes más cercano, esta capa sigue al puntero píxel a píxel: hairline vertical y un punto
 *  que se desliza SOBRE cada curva ya dibujada (se muestrea el `<path>` real con getPointAtLength, así el
 *  punto nunca se separa del trazo). Sólo esta capa se vuelve a pintar al mover el mouse; la gráfica no. */
function CursorFluido({ contRef, theme, alto, indiceEnX, onIndice }) {
  const [c, setC] = useState(null);
  useEffect(() => {
    const cont = contRef.current;
    if (!cont) return undefined;
    let raf = 0, ultimoX = null;
    const puntoEnX = (path, x) => {
      const L = path.getTotalLength(); if (!L) return null;
      let a = 0, b = L, pa = path.getPointAtLength(0), pb = path.getPointAtLength(L);
      if (x < pa.x - 0.5 || x > pb.x + 0.5) return null;
      for (let i = 0; i < 22; i++) { const m = (a + b) / 2; const pm = path.getPointAtLength(m); if (pm.x < x) { a = m; pa = pm; } else { b = m; pb = pm; } }
      return pa;
    };
    const medir = () => {
      raf = 0;
      if (ultimoX == null) { setC(null); onIndice?.(null); return; }
      onIndice?.(indiceEnX ? indiceEnX(ultimoX) : null);
      const svg = cont.querySelector('svg.recharts-surface'); if (!svg) return;
      const rs = svg.getBoundingClientRect(), rc = cont.getBoundingClientRect();
      const x = ultimoX - rs.left;
      const paths = [...svg.querySelectorAll('path.recharts-area-curve, path.recharts-line-curve')];
      if (!paths.length) return;
      // Rango horizontal = el más ancho de todos los trazos (la cuota llega a diciembre aunque el año
      // en curso termine en el mes actual); cada punto sólo aparece donde su curva existe.
      let b0 = Infinity, b1 = -Infinity;
      for (const p of paths) { const L = p.getTotalLength(); if (!L) continue; const a = p.getPointAtLength(0).x, z = p.getPointAtLength(L).x; b0 = Math.min(b0, a, z); b1 = Math.max(b1, a, z); }
      if (!Number.isFinite(b0)) return;
      const xs = Math.min(Math.max(x, b0), b1);
      const puntos = paths.map((p) => { const pt = puntoEnX(p, xs); if (!pt) return null; return { y: pt.y, color: p.getAttribute('stroke') || theme.accent, principal: p.classList.contains('recharts-area-curve') }; }).filter(Boolean);
      const grid = svg.querySelectorAll('.recharts-cartesian-grid-horizontal line');
      const ys = [...grid].map((l) => Number(l.getAttribute('y1'))).filter((v) => !Number.isNaN(v));
      const top = ys.length ? Math.min(...ys) : 0, bottom = ys.length ? Math.max(...ys) : alto - 22;
      setC({ x: xs + (rs.left - rc.left), top: top + (rs.top - rc.top), bottom: bottom + (rs.top - rc.top), puntos: puntos.map((q) => ({ ...q, y: q.y + (rs.top - rc.top) })) });
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(medir); };
    const onMove = (e) => { ultimoX = e.clientX; pedir(); };
    const onOut = () => { ultimoX = null; pedir(); };
    // Dedo: el primer movimiento decide. De lado → se recorre la gráfica; hacia arriba o abajo → es la página la que
    // se mueve y la gráfica no hace nada. Al soltar, la lectura se queda donde quedó; se quita al tocar fuera.
    // 2026-12-18 (Fernando, Duo: «no las puedo navegar bien… de corrido»): tocar ya muestra la lectura; si el dedo va
    // de lado, o se queda quieto un instante antes de moverse, la gráfica se queda con el gesto (preventDefault: la
    // página ya no se lo roba aunque el dedo suba, baje o se salga de la gráfica) y se recorre de corrido hasta soltar.
    let inicio = null, recorre = false;
    const onTouchStart = (e) => {
      const t = e.touches?.length === 1 ? e.touches[0] : null;
      inicio = t ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; recorre = false;
      if (t) { ultimoX = t.clientX; pedir(); }
    };
    const onTouchMove = (e) => {
      const t = e.touches?.[0];
      if (!t || !inicio) return;
      if (!recorre) {
        const dx = Math.abs(t.clientX - inicio.x), dy = Math.abs(t.clientY - inicio.y);
        if (Math.max(dx, dy) < 5) return;
        const quieto = Date.now() - inicio.t > 140;
        if (dy > dx * 1.3 && !quieto) { inicio = null; return; }
        recorre = true;
      }
      if (e.cancelable) e.preventDefault();
      ultimoX = t.clientX; pedir();
    };
    const onTouchEnd = () => { inicio = null; recorre = false; };
    const onFuera = (e) => { if (ultimoX != null && !(e.target instanceof Node && cont.contains(e.target))) onOut(); };
    const pasivo = { passive: true };
    cont.addEventListener('mousemove', onMove); cont.addEventListener('mouseleave', onOut);
    cont.addEventListener('touchstart', onTouchStart, pasivo); cont.addEventListener('touchmove', onTouchMove, { passive: false });
    cont.addEventListener('touchend', onTouchEnd); cont.addEventListener('touchcancel', onTouchEnd);
    document.addEventListener('touchstart', onFuera, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(raf);
      cont.removeEventListener('mousemove', onMove); cont.removeEventListener('mouseleave', onOut);
      cont.removeEventListener('touchstart', onTouchStart); cont.removeEventListener('touchmove', onTouchMove);
      cont.removeEventListener('touchend', onTouchEnd); cont.removeEventListener('touchcancel', onTouchEnd);
      document.removeEventListener('touchstart', onFuera, { capture: true });
    };
  }, [contRef, theme.accent, alto, indiceEnX, onIndice]);
  if (!c) return null;
  return (
    <svg aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
      <line x1={c.x} x2={c.x} y1={c.top} y2={c.bottom} stroke={theme.text} strokeOpacity={0.45} strokeWidth={1} strokeDasharray="3 3" />
      {c.puntos.map((p, i) => (
        <circle key={i} cx={c.x} cy={p.y} r={p.principal ? 5.5 : 4} fill={p.color} stroke={theme.surface} strokeWidth={p.principal ? 2 : 1.5} />
      ))}
    </svg>
  );
}

export default function GraficaLineas({
  datos = [], series = [], formato = moneyCompact, alto = 240, mesActivo = null, mesesAtenuados = null, onClickMes,
  compacto = false, mostrarMinMax = true, puntos, titulo, meta, acciones, desdeCero = true, leyenda, cabecera, style,
  mini = false, // trazo del kit en miniatura (sparkline): sin ejes, sin cuadrícula, sin cursor; sólo área + línea + punto final
}) {
  const { theme } = useTheme();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [idxHover, setIdxHover] = useState(null);
  const [velo, setVelo] = useState([]);
  const contRef = useRef(null);
  const xsRef = useRef([]);
  // Mes más cercano a una posición horizontal de la pantalla (-1 si la gráfica aún no se midió).
  const indiceEnX = useCallback((clientX) => {
    const svg = contRef.current?.querySelector('svg.recharts-surface');
    if (!svg) return -1;
    const x = clientX - svg.getBoundingClientRect().left;
    const xs = xsRef.current || [];
    let mejor = -1, dist = Infinity;
    for (let i = 0; i < xs.length; i++) { if (xs[i] == null) continue; const d = Math.abs(xs[i] - x); if (d < dist) { dist = d; mejor = i; } }
    return mejor;
  }, []);
  const onIndice = useCallback((i) => setIdxHover(i == null || i < 0 ? null : i), []);

  const principal = series.find((s) => s.tipo === 'principal') || series[0];
  const anterior = series.find((s) => s.tipo === 'anterior');
  const cuotas = series.filter((s) => s.tipo === 'cuota');
  const otras = series.filter((s) => s !== principal && s !== anterior && s.tipo !== 'cuota');
  const etiquetas = useMemo(() => datos.map((d) => String(d.x ?? '')), [datos]);
  const atenuados = useMemo(() => new Set(mesesAtenuados || []), [mesesAtenuados]);
  const conPuntos = mini ? false : (puntos ?? datos.length <= 24);
  const conEjeDer = series.some((s) => s.eje === 'der');
  if (mini) compacto = true;
  const verLeyenda = mini ? false : (leyenda ?? !compacto);
  // La lectura del mes bajo el cursor se muestra también en compacto (Fernando, 2026-09-29: «paso el mouse y no me
  // muestra la información»); sólo la miniatura o `cabecera={false}` la apagan.
  const verCabecera = mini ? false : (cabecera ?? true);

  // Último mes con dato en la principal · máximo y mínimo (sólo entre valores no nulos).
  const { ultimo, idxMax, idxMin } = useMemo(() => {
    let ultimo = -1, idxMax = -1, idxMin = -1;
    if (!principal) return { ultimo, idxMax, idxMin };
    datos.forEach((d, i) => {
      const v = num(d[principal.key]);
      if (v == null) return;
      ultimo = i;
      if (idxMax < 0 || v > num(datos[idxMax][principal.key])) idxMax = i;
      if (idxMin < 0 || v < num(datos[idxMin][principal.key])) idxMin = i;
    });
    return { ultimo, idxMax, idxMin };
  }, [datos, principal]);

  const mesHover = idxHover != null && idxHover < datos.length ? idxHover : -1;
  const idxCab = mesHover >= 0 ? mesHover : (mesActivo != null && mesActivo >= 0 && mesActivo < datos.length ? mesActivo : ultimo);
  const fila = idxCab >= 0 ? datos[idxCab] : null;
  const fmtDe = (s) => s?.formato || formato;

  // Cabecera de valores (pastillas) · principal, anterior, cuota(s) y Δ % vs anterior.
  const pastillas = verCabecera && fila && principal ? (() => {
    const vp = num(fila[principal.key]), va = anterior ? num(fila[anterior.key]) : null;
    const delta = vp != null && va != null && va !== 0 ? ((vp - va) / Math.abs(va)) * 100 : null;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', justifyContent: titulo ? 'flex-start' : 'flex-end', minWidth: 0 }}>
        <Pill tone="blue" size="xs">{fila.x} · {vp == null ? '—' : fmtDe(principal)(vp)}</Pill>
        {anterior && <Pill tone="gray" size="xs">{anterior.label} · {va == null ? '—' : fmtDe(anterior)(va)}</Pill>}
        {cuotas.map((c) => { const v = num(fila[c.key]); return v == null ? null : <Pill key={c.key} tone="green" size="xs">{c.label} · {fmtDe(c)(v)}</Pill>; })}
        {otras.map((l) => { const v = num(fila[l.key]); return v == null ? null : <Pill key={l.key} tone="gray" size="xs">{l.label} · {fmtDe(l)(v)}</Pill>; })}
        {anterior && delta != null && <DeltaPill value={delta} digits={1} />}
      </div>
    );
  })() : null;

  const tick = { fontSize: compacto ? 9 : 10, fill: theme.textMuted, fontFamily: TYPO.fontDisplay };
  // En el eje los montos van cortos: «24M», «19.5M», «6.5M» (el formato de tres decimales es para las cifras, no para la regla).
  const ejeYFmt = (v) => String(formato(v)).replace('$', '').replace(/(\.\d*?)0+([MK])$/, '$1$2').replace(/\.([MK])$/, '$1');
  const tickX = (p) => {
    const { x, y, payload, index } = p;
    const i = index ?? etiquetas.indexOf(payload?.value);
    const activo = mesActivo != null && i === mesActivo;
    return (
      <text x={x} y={y + 10} textAnchor="middle" fontSize={tick.fontSize} fontFamily={TYPO.fontDisplay}
        fill={activo ? theme.text : theme.textMuted} fontWeight={activo ? 700 : 500} opacity={atenuados.has(i) ? OPACIDAD_ATENUADO + 0.25 : 1}>
        {payload?.value}
      </text>
    );
  };

  // Punto de la serie principal: r 3.5 con borde surface · último y activo r 5 · atenuados al .35.
  const puntoPrincipal = (color) => (p) => {
    const { cx, cy, index, value } = p;
    if (cx == null || cy == null || value == null || Number.isNaN(cy)) return <g key={`p-${index}`} />;
    const grande = index === ultimo || index === mesActivo;
    return (
      <g key={`p-${index}`} opacity={atenuados.has(index) ? OPACIDAD_ATENUADO : 1}>
        {index === ultimo && <circle cx={cx} cy={cy} r={10} fill={color} opacity={0.16} />}
        <circle cx={cx} cy={cy} r={grande ? 5.5 : 3.5} fill={color} stroke={theme.surface} strokeWidth={grande ? 2.5 : 1.5} />
      </g>
    );
  };

  // Anotación máx / mín sobre la serie principal (LabelList con contenido propio).
  const etiquetaMinMax = (p) => {
    const { x, y, index, value } = p;
    if (x == null || y == null || value == null) return null;
    const esMax = index === idxMax, esMin = index === idxMin;
    if (!esMax && !esMin) return null;
    if (esMax && esMin) return null; // un solo punto: la cabecera ya lo dice
    const anchor = index === 0 ? 'start' : index === datos.length - 1 ? 'end' : 'middle';
    // El mín se anota debajo del punto, salvo que ya esté pegado al eje X: entonces arriba, para no pisar el eje ni otras líneas.
    const pegadoAbajo = y + 16 > alto - 26;
    const ty = esMax || pegadoAbajo ? y - 11 : y + 16;
    return (
      <text x={x} y={ty} textAnchor={anchor} fontSize={9.5} fontFamily={TYPO.fontDisplay} fill={theme.textMuted} fontWeight={500}>
        {esMax ? 'máx' : 'mín'} {formato(value)}
      </text>
    );
  };

  // El mes del clic sale de dónde cayó el clic (con el dedo, el clic llega antes de que la lectura se repinte).
  const onClick = (st, ev) => {
    if (!onClickMes) return;
    const porX = ev && typeof ev.clientX === 'number' ? indiceEnX(ev.clientX) : -1;
    const n = Number(st?.activeTooltipIndex);
    const i = porX >= 0 ? porX : (!Number.isNaN(n) && n >= 0 && n < datos.length ? n : mesHover);
    if (i >= 0 && i < datos.length) onClickMes(i, datos[i]);
  };

  const margen = mini ? { top: 3, right: 4, left: 2, bottom: 2 } : compacto ? { top: 6, right: 8, left: 8, bottom: 0 } : { top: mostrarMinMax ? 18 : 8, right: 12, left: 0, bottom: 0 };
  const grafica = (
    <div ref={contRef} style={{
      position: 'relative', width: '100%', height: alto, minWidth: 0, fontFamily: TYPO.fontText,
      // Dedo: de lado recorre la gráfica, hacia arriba/abajo mueve la página; sin selección de texto ni menú al mantener presionado.
      ...(mini ? null : { touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', WebkitTapHighlightColor: 'transparent' }),
    }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: alto }}>
        <ComposedChart data={datos} margin={margen} onClick={onClick}
          style={{ cursor: onClickMes ? 'pointer' : 'default' }}>
          <defs>
            {series.map((s, i) => {
              if (s.tipo !== 'principal') return null;
              const { color } = estiloSerie(theme, s, i);
              return (
                <linearGradient key={s.key} id={`gl-${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.34} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              );
            })}
          </defs>
          {!mini && <CartesianGrid vertical={false} stroke={theme.border} strokeOpacity={0.6} />}
          <XAxis dataKey="x" hide={mini} tick={tickX} axisLine={false} tickLine={false} interval={datos.length > 12 ? 'preserveStartEnd' : 0} minTickGap={datos.length > 12 ? 10 : undefined} height={mini ? 0 : compacto ? 18 : 22} />
          <YAxis yAxisId="izq" hide={compacto} tickFormatter={ejeYFmt} tick={tick} axisLine={false} tickLine={false} width={compacto ? 0 : 52}
            tickCount={4} domain={desdeCero ? [0, 'auto'] : ['auto', 'auto']} />
          {conEjeDer && <YAxis yAxisId="der" orientation="right" hide domain={[0, 'auto']} />}
          {!mini && <Tooltip cursor={false} content={() => null} isAnimationActive={false} />}
          {series.map((s, i) => {
            if (s.tipo === 'lectura') return null;
            const { color, width, dash } = estiloSerie(theme, s, i);
            const eje = s.eje === 'der' ? 'der' : 'izq';
            if (s.tipo === 'principal') {
              return (
                <Area key={s.key} yAxisId={eje} type="monotone" dataKey={s.key} name={s.label} stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round"
                  strokeDasharray={dash} fill={`url(#gl-${uid}-${s.key})`} fillOpacity={1} isAnimationActive={false} connectNulls={false}
                  dot={conPuntos ? puntoPrincipal(color) : mini ? ((pr) => (pr.index === ultimo ? <circle key={pr.index} cx={pr.cx} cy={pr.cy} r={2.6} fill={color} stroke={theme.surface} strokeWidth={1.2} /> : null)) : false} activeDot={false}>
                  {!compacto && mostrarMinMax && <LabelList dataKey={s.key} content={etiquetaMinMax} />}
                </Area>
              );
            }
            return (
              <Line key={s.key} yAxisId={eje} type="monotone" dataKey={s.key} name={s.label} stroke={color} strokeWidth={width} strokeDasharray={dash}
                strokeOpacity={s.tipo === 'anterior' ? 0.9 : 1} dot={false} activeDot={false}
                isAnimationActive={false} connectNulls />
            );
          })}
          {!mini && (verCabecera || onClickMes) && <MideEscala etiquetas={etiquetas} destino={xsRef} />}
          {atenuados.size > 0 && <MideBandas indices={[...atenuados]} etiquetas={etiquetas} onMedir={setVelo} />}
        </ComposedChart>
      </ResponsiveContainer>
      {!mini && <CursorFluido contRef={contRef} theme={theme} alto={alto} indiceEnX={indiceEnX} onIndice={verCabecera || onClickMes ? onIndice : undefined} />}
      {atenuados.size > 0 && velo.map((r, i) => (
        <div key={i} aria-hidden style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h,
          background: theme.surface, opacity: 1 - OPACIDAD_ATENUADO, pointerEvents: 'none' }} />
      ))}
    </div>
  );

  const leyendaEl = verLeyenda && series.length > 0 ? (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 10, color: theme.textMuted, fontFamily: TYPO.fontDisplay, fontWeight: 500, marginTop: 4, padding: '0 2px' }}>
      {series.map((s, i) => {
        if (s.tipo === 'lectura') return null;
        const { color, dash } = estiloSerie(theme, s, i);
        return (
          <span key={s.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 14, height: 0, borderTop: `2px ${dash ? (dash.startsWith('2') || dash.startsWith('1') ? 'dotted' : 'dashed') : 'solid'} ${color}` }} />
            {s.label}
          </span>
        );
      })}
    </div>
  ) : null;

  // Las pastillas de lectura van en su propia fila, encima del trazo: nunca en la cabecera del Panel
  // (ahí competían con el título y se encimaban cuando había varias series).
  const cuerpo = (
    <div style={style}>
      {pastillas && <div style={{ display: 'flex', justifyContent: titulo ? 'flex-start' : 'flex-end', marginBottom: 6, minWidth: 0, userSelect: 'none', WebkitUserSelect: 'none' }}>{pastillas}</div>}
      {grafica}
      {leyendaEl}
    </div>
  );

  if (!titulo) return cuerpo;
  return <Panel titulo={titulo} meta={meta} acciones={acciones}>{cuerpo}</Panel>;
}
