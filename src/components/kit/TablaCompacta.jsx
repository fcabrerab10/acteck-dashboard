// Tabla compacta · header sticky en uppercase muted, hairlines, cifras tabulares, fila 26px.
// columnas: [{ key, label, align:'left'|'right'|'center', width, render?(row), sort?:bool, sum?:bool }]
// filas: objetos · onRowClick · orden {col, dir} + onSort · totales (fila final calculada de sum:true o pasada).
// grupos (opcional): fila superior de cabecera [{ label, colSpan, color }] — p. ej. un bloque por año en tablas multi-año.
// rowStyle (opcional): (row) → estilo extra de la fila (p. ej. fondo de fila seleccionada); el hover lo respeta.
// Ancho (2026-12-07 · video del iPhone Duo): una columna puede traer `desde: N` y sólo se pinta si la tabla mide N px o
// más (lo secundario se va al detalle en pantallas angostas); y cuando aun así la tabla no cabe, la PRIMERA columna se
// queda fija a la izquierda al deslizar de lado (`fijarPrimera={false}` lo apaga): antes se perdía de qué fila era cada cifra.
// Con dedo (iPhone Duo abierto, iPad · 2026-12-07) la tabla NO tiene desplazamiento vertical propio: el dedo siempre cae
// sobre ella y la página se quedaba atorada hasta acabar la tabla. Se pinta a su alto, por tandas (LOTE filas y «Mostrar
// más»), y si cabe a lo ancho su encabezado se pega arriba de la PÁGINA. `anidar` conserva el desplazamiento propio
// (la lista de la vista dividida, que vive junto a su detalle). `envolver: true` en una columna deja que su título
// baje de renglón (títulos largos sobre columnas angostas: «Margen Mayoreo AAA»).
import React, { useEffect, useRef, useState } from 'react';
import { SinLineasCtx } from './Panel';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { esTactil } from '../../lib/tactil';

const ANCHO_COMPLETA = 640;   // desde este ancho de caja la tabla no esconde columnas
import Vacio from './Vacio';
import { X } from 'lucide-react';
import { usePrefsDispositivo } from '../../lib/dispositivo';

const GRUPO_H = 24;

export default function TablaCompacta({ columnas: columnasTodas, filas, rowKey = (r, i) => r.id ?? i, onRowClick, orden, onSort, totales, maxHeight, vacio = 'Sin datos.', dense = false, renderExpandido, expandidoKey, grupos: gruposTodos, rowStyle, dividir = true, columnasLista, fijarPrimera = true, anidar = false }) {
  const props = arguments[0];
  const { theme } = useTheme();
  const hair = `1px solid ${theme.divider || theme.border}`;
  const sinLineas = React.useContext(SinLineasCtx); // estilo v5: dentro de una pantalla sin líneas la caja de la tabla no lleva borde
  // Ancho visible del contenedor: el drill de una fila (renderExpandido) se pinta sticky a ese ancho,
  // para que nunca haya que desplazarse horizontalmente para verlo aunque la tabla sea más ancha.
  const scrollRef = useRef(null);
  const [anchoVisible, setAnchoVisible] = useState(0);
  // Columnas que caben: las que no traen `desde`, o cuyo `desde` ya alcanza el ancho medido (antes de medir, todas).
  const [anchoTabla, setAnchoTabla] = useState(0);
  const [desborda, setDesborda] = useState(false);
  const [seSale, setSeSale] = useState(false);   // la tabla es más ancha que su caja (con dedo decide si el encabezado se pega a la página)
  // Tope de las columnas de texto (`maxWidth`): si la tabla no cabe, primero se recorta el texto largo (descripción,
  // nombre) y sólo si aun así no cabe queda el desplazamiento lateral con la primera columna fija.
  const [tope, setTope] = useState(null);
  const topeRef = useRef({ w: 0, tope: null });
  const hayDesde = columnasTodas.some((c) => c.desde);
  // 2026-12-07 (Fernando, Duo abierto: «en horizontal sí me gustaría poder ver la información completa»): con
  // ANCHO_COMPLETA px o más de caja la tabla va con TODAS sus columnas y se desliza de lado (primera columna fija);
  // `desde` sólo quita columnas en cajas más angostas que eso (el Duo en vertical, un panel de media pantalla).
  const columnas = hayDesde && anchoTabla > 0 ? columnasTodas.filter((c) => !c.desde || anchoTabla >= Math.min(c.desde, ANCHO_COMPLETA)) : columnasTodas;
  // Los grupos de cabecera (un bloque por año…) se ajustan a las columnas que quedaron.
  const grupos = gruposTodos && columnas.length !== columnasTodas.length
    ? (() => { let i = 0; return gruposTodos.map((g) => { const tramo = columnasTodas.slice(i, i + g.colSpan); i += g.colSpan; return { ...g, colSpan: tramo.filter((c) => columnas.includes(c)).length }; }).filter((g) => g.colSpan > 0); })()
    : gruposTodos;
  // 2026-10-02 · Ventana de filas (fluidez): con muchas filas (p. ej. 500 SKUs × 12 HeatCells) el navegador pintaba
  // miles de celdas en cada orden/filtro. Con maxHeight y > UMBRAL filas sólo se montan las visibles (+ margen) y el
  // resto se reserva con dos filas espaciadoras; el drill abierto y los totales no cambian.
  // Con dedo (iPhone Duo, iPad) las filas crecen para que se puedan tocar; la ventana de filas usa ese alto.
  const tactil = esTactil();
  const UMBRAL = 120, ALTO_FILA = tactil ? (dense ? 33 : 39) : (dense ? 27 : 33), MARGEN = 12;
  const sinAnidar = tactil && !!maxHeight && !anidar;
  const LOTE = 40;
  const [limite, setLimite] = useState(LOTE);
  const virtual = !sinAnidar && !!maxHeight && filas.length > UMBRAL;
  const [scrollTop, setScrollTop] = useState(0);
  const rafRef = useRef(0);
  const onScroll = virtual ? (e) => { const st = e.currentTarget.scrollTop; cancelAnimationFrame(rafRef.current); rafRef.current = requestAnimationFrame(() => setScrollTop(st)); } : undefined;
  const altoMax = typeof maxHeight === 'number' ? maxHeight : 600;
  const ini = virtual ? Math.max(0, Math.floor(scrollTop / ALTO_FILA) - MARGEN) : 0;
  const fin = virtual ? Math.min(filas.length, Math.ceil((scrollTop + altoMax) / ALTO_FILA) + MARGEN) : filas.length;
  // Sin anidar: sólo las primeras `limite` filas (y siempre hasta la que esté abierta).
  const idxAbiertaLote = sinAnidar && renderExpandido && expandidoKey != null ? filas.findIndex((r, i) => rowKey(r, i) === expandidoKey) : -1;
  const tope0 = sinAnidar ? Math.min(filas.length, Math.max(limite, idxAbiertaLote + 1)) : filas.length;
  const visibles = virtual ? filas.slice(ini, fin) : sinAnidar ? filas.slice(0, tope0) : filas;
  // Vista dividida (diseño B · 2026-11-11): si el dispositivo la tiene prendida y hay una fila abierta, la tabla se
  // queda a la izquierda como lista (sus primeras columnas, o `columnasLista`) y el detalle se pinta a la derecha.
  const prefsDisp = usePrefsDispositivo();
  const contRef = useRef(null);
  const [anchoCont, setAnchoCont] = useState(0);
  const idxAbierta = renderExpandido && expandidoKey != null ? filas.findIndex((r, i) => rowKey(r, i) === expandidoKey) : -1;
  const partir = !!renderExpandido && dividir && !!prefsDisp.dividida && idxAbierta >= 0 && anchoCont >= 700;
  useEffect(() => {
    if (!renderExpandido || !dividir) return undefined;
    const el = contRef.current || scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => setAnchoCont(el.clientWidth);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [renderExpandido, dividir, partir]);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => {
      const w = el.clientWidth;
      setAnchoVisible(w); setAnchoTabla(w);
      // ¿se sale de su caja? Va antes de los `return` del ajuste elástico: si se quedaba sin medir, con dedo la caja
      // recortaba la tabla (clip) en vez de dejarla desplazarse.
      const tablaEl = el.querySelector('table');
      setSeSale((tablaEl ? tablaEl.offsetWidth : el.scrollWidth) > w + 2);
      const maxTexto = Math.max(0, ...columnasTodas.map((c) => Number(c.maxWidth) || 0));
      if (maxTexto > 0) {
        const t = topeRef.current;
        // Cambió el número de columnas (una que llega con los datos, otra que se quita): el recorte se mide de nuevo.
        // Sin esto el texto se quedaba con el recorte de la tabla más ancha aunque ahora sobrara lugar.
        if (t.n !== columnasTodas.length) { t.n = columnasTodas.length; if (t.tope != null) { t.tope = null; setTope(null); return; } }
        if (Math.abs(w - t.w) > 8) { t.w = w; if (t.tope != null) { t.tope = null; setTope(null); return; } }
        const exceso = el.scrollWidth - w;
        if (exceso > 6) {
          // Si recortando el texto la tabla CABE entera (o casi: le faltarían ≤ 80 px), se recorta hasta 96 px. Si ni
          // así se acerca y la caja es ancha, el texto sólo cede un poco (62 %): de todos modos habrá que deslizar de
          // lado, y así se lee completo.
          const justo = Math.round((t.tope ?? maxTexto) - exceso);
          const piso = justo >= 96 - 80 || w < ANCHO_COMPLETA ? 96 : Math.max(140, Math.round(maxTexto * 0.62));
          const nuevo = Math.max(piso, justo);
          if (nuevo < (t.tope ?? maxTexto)) { t.tope = nuevo; setTope(nuevo); return; }
        }
      }
      // ¿la tabla no cabe? (y la primera columna no es tan ancha que, fija, se coma la pantalla)
      const th0 = el.querySelector('thead tr:last-child th');
      setDesborda(el.scrollWidth > w + 6 && !!th0 && th0.offsetWidth <= w * 0.46);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    const tabla = el.querySelector('table'); if (tabla) ro.observe(tabla);
    return () => ro.disconnect();
  }, [partir, columnasTodas.length, tope]);   // `tope`: tras recortar el texto se vuelve a medir (si ya no hay de dónde recortar, la tabla se desplaza)
  const fijar = fijarPrimera && desborda;
  // Con dedo y si cabe a lo ancho, la caja no es contenedor de desplazamiento: el encabezado se pega a la página.
  const pegar = tactil && !anidar && !seSale;
  const fija = fijar ? { position: 'sticky', left: 0, zIndex: 1, backgroundColor: theme.surface, boxShadow: `1px 0 0 ${theme.divider || theme.border}` } : null;
  // `background` va SIEMPRE en el estilo: si sólo lo ponía la columna fija, al dejar de estarlo React quitaba el atajo
  // y con él el color de fondo (encabezado transparente sobre las filas).
  // Contenido angosto/medio (iPhone Duo abierto): las tablas densas llevan menos aire a los lados; con 12 columnas son ~50 px.
  const angosta = dense && typeof document !== 'undefined' && (document.documentElement.dataset.contenido || '') === 'angosto';
  const th = { padding: angosta ? '4px 4px' : dense ? '4px 6px' : '6px 8px', fontFamily: TYPO.fontDisplay, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: theme.textMuted, borderBottom: hair, position: 'sticky', top: grupos ? GRUPO_H : 0, backgroundColor: theme.surface, ...(tactil ? { background: theme.surface } : { background: `color-mix(in srgb, ${theme.surface} 82%, transparent)`, backdropFilter: 'saturate(160%) blur(12px)', WebkitBackdropFilter: 'saturate(160%) blur(12px)' }), zIndex: 1, whiteSpace: 'nowrap' };
  const td = { padding: tactil ? (angosta ? '6px 4px' : dense ? '6px 6px' : '8px 8px') : angosta ? '3px 4px' : dense ? '3px 6px' : 'var(--dens-fila-pad, 5px 8px)', borderBottom: '1px solid transparent', fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontSize: dense ? 11 : 11.5, color: theme.text, verticalAlign: 'middle' };
  const alignOf = (c) => c.align || 'right';
  const tot = totales === undefined && columnas.some((c) => c.sum)
    ? Object.fromEntries(columnas.filter((c) => c.sum).map((c) => [c.key, filas.reduce((s, r) => s + (Number(r[c.key]) || 0), 0)]))
    : totales;
  if (partir) {
    const fila = filas[idxAbierta];
    const clavesLista = columnasLista || columnas.slice(0, 2).map((c) => c.key);
    const resalte = theme.mode === 'dark' ? 'rgba(10,132,255,0.16)' : 'rgba(0,122,255,0.09)';
    return (
      <div ref={contRef} style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 32%) minmax(0, 1fr)', gap: 10, alignItems: 'start' }}>
        <TablaCompacta {...props} columnas={columnas.filter((c) => clavesLista.includes(c.key)).map((c) => ({ ...c, width: undefined }))} renderExpandido={undefined} expandidoKey={undefined} grupos={undefined} totales={null} dividir={false}
          maxHeight={typeof maxHeight === 'number' ? maxHeight : 'calc(100dvh - 170px)'} anidar
          rowStyle={(r) => (r === fila ? { background: resalte } : (rowStyle ? rowStyle(r) : null))} />
        <div style={{ position: 'sticky', top: 8, maxHeight: 'calc(100dvh - 150px)', overflow: 'auto', WebkitOverflowScrolling: 'touch', borderRadius: 12, border: `1px solid ${theme.border}`, background: theme.surface, minWidth: 0 }}>
          <div style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'flex-end', height: 0 }}>
            <button type="button" title="Cerrar el detalle" onClick={() => onRowClick?.(fila)} style={{ margin: 6, width: 30, height: 30, borderRadius: 999, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.textMuted, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><X size={15} /></button>
          </div>
          {renderExpandido(fila)}
        </div>
      </div>
    );
  }
  return (
    <div ref={scrollRef} onScroll={onScroll} data-sin-anidar={sinAnidar ? '' : undefined}
      style={{ ...(pegar ? { overflow: 'clip' }
        : sinAnidar ? { overflowX: 'auto', overflowY: 'hidden', overscrollBehaviorX: 'contain' }
        : { overflow: 'auto', maxHeight: typeof maxHeight === 'number' ? `min(${maxHeight}px, max(320px, calc(100dvh - 170px)))` : maxHeight }),
      WebkitOverflowScrolling: 'touch', borderRadius: sinLineas ? 16 : 12, border: sinLineas ? 0 : `1px solid ${theme.border}`, background: theme.surface }}>
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
        <thead>
          {grupos && (
            <tr>
              {grupos.map((g, i) => (
                <th key={i} colSpan={g.colSpan} style={{ ...th, top: 0, height: GRUPO_H, lineHeight: `${GRUPO_H}px`, padding: '0 8px', boxSizing: 'border-box', textAlign: 'center', borderBottom: 0, fontSize: 10.5, letterSpacing: '0.04em', color: g.color || th.color, boxShadow: g.label ? `inset 0 -2px 0 ${g.color || theme.border}` : 'none' }}>
                  {g.label}
                </th>
              ))}
            </tr>
          )}
          <tr>
            {columnas.map((c) => {
              const sortable = c.sort && onSort; const active = orden?.col === c.key;
              return (
                <th key={c.key} title={c.title} onClick={sortable ? () => onSort(c.key) : undefined}
                  style={{ ...th, textAlign: alignOf(c), width: c.width, ...(c.envolver ? { whiteSpace: 'normal', lineHeight: 1.25 } : null), cursor: sortable ? 'pointer' : 'default', color: active ? theme.text : th.color, ...(fijar ? { zIndex: c === columnas[0] ? 4 : 2 } : null), ...(fijar && c === columnas[0] ? { left: 0, background: theme.surface, backdropFilter: 'none', WebkitBackdropFilter: 'none', boxShadow: fija.boxShadow } : null) }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    {c.label}
                    {sortable && (active ? (orden.dir === 'asc' ? <ArrowUp size={10} /> : <ArrowDown size={10} />) : angosta ? null : <ArrowUpDown size={10} style={{ opacity: 0.4 }} />)}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {filas.length === 0 && <tr><td colSpan={columnas.length} style={{ ...td, textAlign: 'center', color: theme.textMuted, fontFamily: TYPO.fontText, padding: 0, whiteSpace: 'normal' }}>{typeof vacio === 'string' ? (() => { const i = vacio.search(/[.:] /); return <Vacio compacto titulo={i > 0 ? vacio.slice(0, i) : vacio.replace(/\.$/, '')} sub={i > 0 ? vacio.slice(i + 2) : null} />; })() : vacio}</td></tr>}
          {virtual && ini > 0 && <tr aria-hidden="true"><td colSpan={columnas.length} style={{ padding: 0, height: ini * ALTO_FILA, border: 0 }} /></tr>}
          {visibles.map((r, j) => {
            const i = ini + j;
            const k = rowKey(r, i); const abierto = renderExpandido && expandidoKey === k;
            const extra = rowStyle ? (rowStyle(r) || {}) : {};
            const bgReposo = extra.background || (abierto ? (theme.surfaceHover || 'rgba(0,0,0,0.02)') : 'transparent');
            return (
              <React.Fragment key={k}>
                <tr onClick={onRowClick ? () => onRowClick(r) : undefined}
                  onMouseEnter={(e) => { if (!extra.background) e.currentTarget.style.background = theme.surfaceHover || 'rgba(0,0,0,0.02)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = bgReposo; }}
                  style={{ cursor: onRowClick ? 'pointer' : 'default', transition: 'background 160ms', ...extra, background: bgReposo }}>
                  {columnas.map((c, ci) => (
                    <td key={c.key} style={{ ...td, textAlign: alignOf(c), fontFamily: alignOf(c) === 'left' && !c.mono ? TYPO.fontText : td.fontFamily, fontWeight: c.bold ? 600 : 400, maxWidth: c.maxWidth && tope != null ? Math.min(c.maxWidth, tope) : c.maxWidth, overflow: c.maxWidth ? 'hidden' : undefined, textOverflow: c.maxWidth ? 'ellipsis' : undefined, whiteSpace: c.wrap ? 'normal' : 'nowrap', ...(ci === 0 && fija ? { ...fija, backgroundImage: bgReposo !== 'transparent' ? `linear-gradient(${bgReposo}, ${bgReposo})` : undefined } : null) }}>
                      {c.render ? c.render(r, i) : (r[c.key] ?? '—')}
                    </td>
                  ))}
                </tr>
                {abierto && (
                  <tr><td colSpan={columnas.length} style={{ padding: 0, borderBottom: `1px solid ${theme.border}` }}>
                    <div style={{ position: 'sticky', left: 0, width: anchoVisible ? anchoVisible - 2 : 'auto', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0, overflow: 'hidden' }}>{renderExpandido(r)}</div>
                  </td></tr>
                )}
              </React.Fragment>
            );
          })}
          {virtual && fin < filas.length && <tr aria-hidden="true"><td colSpan={columnas.length} style={{ padding: 0, height: (filas.length - fin) * ALTO_FILA, border: 0 }} /></tr>}
          {sinAnidar && tope0 < filas.length && (
            <tr><td colSpan={columnas.length} style={{ padding: 0, borderTop: hair }}>
              <div style={{ position: 'sticky', left: 0, width: anchoVisible ? anchoVisible - 2 : 'auto', maxWidth: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap', padding: '8px 10px', fontFamily: TYPO.fontText, fontSize: 12, color: theme.textMuted }}>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{tope0.toLocaleString('es-MX')} de {filas.length.toLocaleString('es-MX')}</span>
                <button type="button" onClick={(e) => { e.stopPropagation(); setLimite(tope0 + LOTE * 2); }} style={{ minHeight: 36, padding: '0 14px', borderRadius: 999, border: `1px solid ${theme.border}`, background: 'transparent', color: theme.accent || '#007AFF', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>Mostrar {Math.min(LOTE * 2, filas.length - tope0)} más</button>
                {filas.length <= 600 && filas.length - tope0 > LOTE * 2 && <button type="button" onClick={(e) => { e.stopPropagation(); setLimite(filas.length); }} style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, border: 0, background: 'transparent', color: theme.textMuted, fontFamily: 'inherit', fontSize: 12.5, fontWeight: 500, cursor: 'pointer' }}>Todas</button>}
              </div>
            </td></tr>
          )}
        </tbody>
        {tot && (
          <tfoot>
            <tr>
              {columnas.map((c, i) => (
                <td key={c.key} style={{ ...td, textAlign: alignOf(c), fontWeight: 600, borderTop: hair, borderBottom: 0, background: theme.surface, position: sinAnidar ? (fijar && i === 0 ? 'sticky' : 'static') : 'sticky', bottom: sinAnidar ? undefined : 0, zIndex: fijar ? (i === 0 ? 4 : 2) : undefined, ...(fijar && i === 0 ? { left: 0, boxShadow: fija.boxShadow } : null) }}>
                  {i === 0 && tot[c.key] == null ? 'Total' : c.renderTotal ? c.renderTotal(tot[c.key], tot) : tot[c.key] != null ? (c.render && c.fmtTotal !== false && typeof tot[c.key] === 'number' ? (c.fmt ? c.fmt(tot[c.key]) : Math.round(tot[c.key]).toLocaleString('es-MX')) : tot[c.key]) : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
