// Sidebar translúcida estilo iPad (Música / Notas / Ajustes) · chrome V3 opción C.
// Cabecera = tarjeta de perfil (avatar 30 con foto, nombre, cargo; al tocarla abre el PanelAvatar) +
// botón de colapsar. Buscador ("Buscar ⌘K"), sección FAVORITOS, grupos con título en versalitas, ítem
// activo con fondo theme.accent y texto blanco, clientes con punto de color. Al pie: logotipo "acteck."
// con la versión a la derecha. Colapsa a 56 px (botón y automático < 1100 px): sólo avatar arriba y
// monograma "a." abajo. El título grande de la pestaña lo pone cada pantalla.
import React, { useEffect, useMemo, useState } from 'react';
import { Search, ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { EASE, DUR } from '../../lib/motion';
import { versionLabel } from '../../lib/version';
import { AvatarImg, usePerfilVivo } from '../../lib/avatar';
import { cargoDe } from '../perfil/comun';
import { abrirPanelAvatar } from '../perfil/PanelAvatar';
import { esNodoActivo, idActivo, irANodo, resolverFavoritos, CLIENTES_NAV } from './arbol';
import { Kbd, BotonFav, PuntoCliente, TituloSeccion, Logotipo, Monograma, vidrio, hoverBg, hairline, esMidnight } from './comun';
import { useResaltadoDeslizante, medirCaja } from './Resaltado';
import { usePrefsDispositivo } from '../../lib/dispositivo';

export const SIDEBAR_ANCHO = 232;
export const SIDEBAR_COLAPSADA = 56;
const LS_COLAPSO = 'nav_sidebar_colapsada_v1';
const UMBRAL_AUTO = 1100;

export default function SidebarIpad({ arbol, favoritos, toggleFavorito, estado, onNavegar: onNavegarProp, onAbrirPaleta, densidad = 'comoda', modoPresent, perfil: perfilProp, plegable = false }) {
  // iPhone plegable abierto (2026-10-30): la barra es SIEMPRE un riel de 56 px y «expandir» la abre encima del
  // contenido (como la sidebar de iPadOS), sin empujar nada; se cierra al navegar o al tocar fuera.
  const [overlay, setOverlay] = useState(false);
  const onNavegar = React.useCallback((...a) => { if (plegable) setOverlay(false); onNavegarProp?.(...a); }, [plegable, onNavegarProp]);
  useEffect(() => { if (!plegable) setOverlay(false); }, [plegable]);
  const { theme } = useTheme();
  const dark = esMidnight(theme);
  const perfil = usePerfilVivo(perfilProp);

  // Colapso: manual (persistido) o automático por ancho (< 1100 px). El manual manda mientras no cambie el umbral.
  const [manual, setManual] = useState(() => { try { const v = localStorage.getItem(LS_COLAPSO); return v == null ? null : v === '1'; } catch { return null; } });
  const [angosto, setAngosto] = useState(() => typeof window !== 'undefined' && window.innerWidth < UMBRAL_AUTO);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${UMBRAL_AUTO - 1}px)`);
    const fn = (e) => { setAngosto(e.matches); setManual(null); try { localStorage.removeItem(LS_COLAPSO); } catch {} };
    mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn);
    return () => { mq.removeEventListener ? mq.removeEventListener('change', fn) : mq.removeListener(fn); };
  }, []);
  // Preferencia de esta máquina: en tableta el menú arranca en iconos; en laptop, completo (como siempre).
  const prefsDisp = usePrefsDispositivo();
  const colapsada = plegable ? !overlay : (manual == null ? (angosto || prefsDisp.sidebar === 'iconos') : manual);
  const toggleColapso = React.useCallback(() => {
    if (plegable) { setOverlay((o) => !o); return; }
    setManual((prev) => {
      const actual = prev == null ? (angosto || prefsDisp.sidebar === 'iconos') : prev;
      const v = !actual;
      try { localStorage.setItem(LS_COLAPSO, v ? '1' : '0'); } catch {}
      return v;
    });
  }, [angosto, prefsDisp.sidebar, plegable]);
  // ⌘\ (lo dispara NavShell) colapsa/expande el menú.
  useEffect(() => {
    const on = () => toggleColapso();
    window.addEventListener('acteck:sidebar-toggle', on);
    return () => window.removeEventListener('acteck:sidebar-toggle', on);
  }, [toggleColapso]);

  // Cliente expandido: el activo por defecto; se puede abrir otro
  const [clienteAbierto, setClienteAbierto] = useState(estado.clienteActivo || null);
  useEffect(() => { if (estado.clienteActivo) setClienteAbierto(estado.clienteActivo); }, [estado.clienteActivo]);

  // Inicio ya tiene su fila fija arriba: no se duplica en FAVORITOS (sigue contando para ⌘1).
  const favs = useMemo(() => resolverFavoritos(arbol, favoritos).filter((n) => n.id !== 'inicio'), [arbol, favoritos]);
  const compacta = densidad === 'compacta';
  const ancho = colapsada ? SIDEBAR_COLAPSADA : SIDEBAR_ANCHO;

  // Pastilla de vidrio deslizante. La sidebar es una superficie casi blanca y plana: variante `plano`
  // (rgba(0,0,0,.05) + luces internas), si no el vidrio translúcido no se lee sobre ella.
  // Si la pestaña activa también está en FAVORITOS, la pastilla se queda en la fila de Favoritos
  // (la de arriba); la copia de abajo conserva sólo el peso 600.
  // Si la pestaña activa es de un cliente y sus filas NO están a la vista (riel de iconos, o el grupo del cliente
  // cerrado), la pastilla va en la fila del cliente: antes se pintaba sobre la fila escondida y caía encima del
  // cliente de abajo, angosta y corrida (2026-12-07).
  const activoNodo = idActivo(estado);
  const clienteDelActivo = estado.vistaActual !== 'configuracion' ? (estado.clienteActivo || null) : null;
  const claveActiva = useMemo(() => {
    if (!activoNodo) return null;
    if (favs.some((n) => n.id === activoNodo)) return `fav-${activoNodo}`;
    if (clienteDelActivo && (colapsada || clienteAbierto !== clienteDelActivo)) return `cliente-${clienteDelActivo}`;
    return activoNodo;
  }, [activoNodo, favs, clienteDelActivo, colapsada, clienteAbierto]);
  const res = useResaltadoDeslizante(claveActiva, { theme, radio: 10, plano: true, deps: `${colapsada}-${compacta}-${clienteAbierto}-${favs.length}-${arbol.length}` });

  // La pestaña activa siempre a la vista dentro del menú (en el riel del Duo la lista no cabe y quedaba fuera).
  const refNav = res.refContenedor;
  useEffect(() => {
    const cont = refNav.current;
    if (!cont || !claveActiva) return undefined;
    const t = setTimeout(() => {
      const caja = medirCaja(cont, cont.querySelector(`[data-nav-clave="${claveActiva}"]`));
      if (!caja) return;
      const arriba = cont.scrollTop, abajo = arriba + cont.clientHeight, margen = 28;
      if (caja.y < arriba + margen) cont.scrollTo({ top: Math.max(0, caja.y - margen), behavior: 'smooth' });
      else if (caja.y + caja.h > abajo - margen) cont.scrollTo({ top: caja.y + caja.h - cont.clientHeight + margen, behavior: 'smooth' });
    }, DUR.content + 40);   // después de que el grupo del cliente termine de abrirse
    return () => clearTimeout(t);
  }, [claveActiva, colapsada, refNav]);

  const flotante = plegable && overlay;
  // Marco v5 (2026-12-17): en computadora el menú es un recuadro redondeado sin rayas. El riel del iPhone Duo no cambia.
  const v5 = true;   // 5.0.69: también el riel del iPhone Duo
  return (
    <>
    {plegable && <div aria-hidden style={{ width: SIDEBAR_COLAPSADA + 6, minWidth: SIDEBAR_COLAPSADA + 6, flexShrink: 0, display: flotante ? 'block' : 'none' }} />}
    {flotante && <div onClick={() => setOverlay(false)} style={{ position: 'fixed', inset: 0, zIndex: 59, background: 'rgba(0,0,0,0.28)', animation: `fadeIn ${DUR.state}ms ${EASE} both` }} />}
    <aside data-entrada-lado style={{
      // Alto del contenedor (no 100dvh): con barra de estado arriba, 100dvh + el relleno hacía desbordar el documento.
      width: ancho, minWidth: ancho, height: flotante ? '100%' : '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', flexShrink: 0,
      ...(v5 ? (flotante ? { background: theme.surface, borderRadius: '0 28px 28px 0' } : { background: theme.surface, borderRadius: colapsada ? 22 : 28, margin: plegable ? '6px 0 calc(6px + var(--sab, 0px)) 6px' : '8px 0 8px 8px', height: plegable ? 'calc(100% - 12px - var(--sab, 0px))' : 'calc(100% - 16px)' }) : { ...vidrio(theme, 'chrome'), borderRight: `1px solid ${hairline(theme)}` }),
      color: theme.text, fontFamily: TYPO.fontText, overflow: 'hidden',
      transition: `width ${DUR.content}ms ${EASE}, min-width ${DUR.content}ms ${EASE}`,
      position: flotante ? 'fixed' : 'relative', top: flotante ? 0 : undefined, bottom: flotante ? 0 : undefined, left: flotante ? 0 : undefined, zIndex: flotante ? 60 : 30,
      boxShadow: flotante ? '12px 0 40px rgba(0,0,0,0.35)' : undefined,
      paddingTop: flotante ? 'env(safe-area-inset-top, 0px)' : undefined, paddingLeft: flotante ? 'env(safe-area-inset-left, 0px)' : undefined, boxSizing: 'border-box',
    }}>
      {/* Tarjeta de perfil + colapso */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: colapsada ? '12px 0 6px' : '10px 8px 6px 8px', flexDirection: colapsada ? 'column' : 'row', justifyContent: colapsada ? 'center' : 'space-between', minHeight: 48 }}>
        <TarjetaPerfil v5={v5} theme={theme} perfil={perfil} colapsada={colapsada} modoPresent={modoPresent} onClick={() => abrirPanelAvatar()} />
        <BotonIcono theme={theme} title={colapsada ? 'Expandir menú' : 'Colapsar menú'} onClick={toggleColapso}>
          {colapsada ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
        </BotonIcono>
      </div>

      {/* Buscador */}
      <div style={{ padding: colapsada ? '2px 8px 6px' : '2px 10px 6px' }}>
        <button type="button" onClick={onAbrirPaleta} title="Buscar (⌘K)"
          style={{
            width: '100%', height: 30, display: 'flex', alignItems: 'center', gap: 8, padding: colapsada ? 0 : '0 9px', justifyContent: colapsada ? 'center' : 'flex-start',
            border: v5 ? 0 : `1px solid ${hairline(theme)}`, borderRadius: v5 ? 999 : 8, cursor: 'pointer',
            background: v5 ? 'rgba(120,120,128,0.12)' : dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.65)', color: theme.textMuted, fontFamily: TYPO.fontText, fontSize: 12.5,
          }}>
          <Search size={13} />
          {!colapsada && <><span style={{ flex: 1, textAlign: 'left' }}>Buscar</span><Kbd theme={theme}>⌘K</Kbd></>}
        </button>
      </div>

      {/* Navegación */}
      <nav ref={res.refContenedor} style={{ position: 'relative', flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: colapsada ? '0 8px 12px' : '0 10px 12px', scrollbarWidth: 'thin' }}>
        {res.pastilla}
        {favs.length > 0 && (
          <Seccion v5={v5} theme={theme} titulo="Favoritos" colapsada={colapsada}>
            {favs.map((n) => (
              <Item key={`fav-${n.id}`} theme={theme} nodo={n} colapsada={colapsada} compacta={compacta} innerRef={res.refItem(`fav-${n.id}`)} clave={`fav-${n.id}`}
                activo={esNodoActivo(n, estado)} fav={true} onFav={() => toggleFavorito(n.id)}
                etiqueta={n.tipo === 'cliente' ? `${CLIENTES_NAV[n.clienteKey]?.label} · ${n.label}` : n.label}
                onClick={() => irANodo(n, onNavegar)} />
            ))}
          </Seccion>
        )}

        {arbol.map((g) => {
          if (g.id === 'inicio') {
            return (
              <div key={g.id} style={{ marginTop: favs.length ? 8 : 4 }}>
                {g.nodos.map((n) => (
                  <Item key={n.id} theme={theme} nodo={n} colapsada={colapsada} compacta={compacta} activo={esNodoActivo(n, estado)} innerRef={res.refItem(n.id)} clave={n.id}
                    fav={favoritos.includes(n.id)} onFav={() => toggleFavorito(n.id)} onClick={() => irANodo(n, onNavegar)} />
                ))}
              </div>
            );
          }
          return (
            <Seccion key={g.id} v5={v5} theme={theme} titulo={g.label} colapsada={colapsada}>
              {g.nodos.map((n) => (
                <Item key={n.id} theme={theme} nodo={n} colapsada={colapsada} compacta={compacta} activo={esNodoActivo(n, estado)} innerRef={res.refItem(n.id)} clave={n.id}
                  fav={favoritos.includes(n.id)} onFav={() => toggleFavorito(n.id)} onClick={() => irANodo(n, onNavegar)} />
              ))}
              {(g.clientes || []).map((c) => {
                const abierto = !colapsada && clienteAbierto === c.key;
                const clienteActivo = estado.clienteActivo === c.key && estado.vistaActual !== 'configuracion';
                return (
                  <div key={c.key}>
                    <FilaBase theme={theme} colapsada={colapsada} compacta={compacta} title={c.label} innerRef={res.refItem(`cliente-${c.key}`)} clave={`cliente-${c.key}`}
                      activo={claveActiva === `cliente-${c.key}`}
                      onClick={() => {
                        // Duo abierto (riel + menú flotante): tocar un cliente NO navega; abre el menú con sus pestañas
                        // para elegir a cuál entrar (Fernando, 2026-12-18).
                        if (plegable) {
                          if (colapsada) {
                            setClienteAbierto(c.key); setOverlay(true);
                            // el menú abre con ese cliente a la vista (sus pestañas quedan justo debajo)
                            setTimeout(() => { try { const cont = refNav.current, el = cont?.querySelector(`[data-nav-clave="cliente-${c.key}"]`); if (cont && el) cont.scrollTop += el.getBoundingClientRect().top - cont.getBoundingClientRect().top - cont.clientHeight * 0.35; } catch { /* sin menú */ } }, 320);
                            return;
                          }
                          setClienteAbierto(abierto ? null : c.key); return;
                        }
                        if (colapsada) { onNavegar?.(c.key, c.nodos[0]?.pagina || 'home'); return; }
                        // Tocar OTRO cliente lo elige de verdad: abre su grupo y lleva a la misma pestaña en ese cliente (o a
                        // su Resumen). Antes sólo desplegaba el grupo y la pantalla seguía en el cliente anterior (2026-12-15).
                        if (!clienteActivo) {
                          const misma = c.nodos.find((n) => n.pagina === estado.paginaActiva) || c.nodos[0];
                          setClienteAbierto(c.key);
                          if (misma) onNavegar?.(c.key, misma.pagina);
                          return;
                        }
                        setClienteAbierto(abierto ? null : c.key);
                      }}
                      leading={<PuntoCliente color={c.color} size={colapsada ? 10 : 8} activo={clienteActivo} />}
                      label={c.label} peso={clienteActivo ? 600 : 500}
                      trailing={<ChevronRight size={12} style={{ opacity: 0.5, transform: abierto ? 'rotate(90deg)' : 'none', transition: `transform ${DUR.state}ms ${EASE}` }} />} />
                    <div style={{ display: 'grid', gridTemplateRows: abierto ? '1fr' : '0fr', transition: `grid-template-rows ${DUR.content}ms ${EASE}` }}>
                      <div style={{ overflow: 'hidden' }}>
                        <div style={{ paddingLeft: 14, paddingBottom: 4 }}>
                          {c.nodos.map((n) => (
                            <Item key={n.id} theme={theme} nodo={n} colapsada={false} compacta={compacta} activo={esNodoActivo(n, estado)} innerRef={res.refItem(n.id)} clave={n.id}
                              fav={favoritos.includes(n.id)} onFav={() => toggleFavorito(n.id)} onClick={() => irANodo(n, onNavegar)} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </Seccion>
          );
        })}
      </nav>

      {/* Pie: logotipo + versión (colapsada: monograma) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: colapsada ? 'center' : 'space-between', gap: 8, padding: colapsada ? '8px 0 14px' : '8px 16px 14px', borderTop: v5 ? 0 : `1px solid ${hairline(theme)}`, flexShrink: 0 }}>
        {colapsada
          ? <Monograma theme={theme} title={`Acteck Dashboard ${versionLabel()}`} />
          : <>
              <Logotipo theme={theme} size={15} title="Acteck Dashboard" />
              <span title="Versión del dashboard" style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 9.5, color: theme.textSubtle || theme.textMuted, letterSpacing: '0.01em', whiteSpace: 'nowrap', userSelect: 'text' }}>{versionLabel()}</span>
            </>}
      </div>
    </aside>
    </>
  );
}

function TarjetaPerfil({ v5, theme, perfil, colapsada, modoPresent, onClick }) {
  const [h, setH] = useState(false);
  const nombre = perfil?.nombre || perfil?.email || 'Usuario';
  const cargo = modoPresent ? 'Presentación' : cargoDe(perfil);
  return (
    <button type="button" onClick={onClick} title={`${nombre} · perfil, avisos y datos`} onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: colapsada ? '0 0 auto' : 1, border: 0, cursor: 'pointer', textAlign: 'left',
        padding: colapsada ? 2 : v5 ? '6px 8px 6px 6px' : '3px 6px 3px 3px', borderRadius: colapsada ? 999 : v5 ? 18 : 9, background: v5 && !colapsada ? (h ? 'rgba(120,120,128,0.2)' : 'rgba(120,120,128,0.12)') : h ? hoverBg(theme) : 'transparent',
        color: theme.text, fontFamily: TYPO.fontText, transition: `background ${DUR.state}ms ${EASE}`,
      }}>
      <span style={{ display: 'inline-flex', borderRadius: 999, boxShadow: modoPresent ? `0 0 0 2px ${theme.green || '#34C759'}` : 'none', flexShrink: 0 }}>
        <AvatarImg perfil={perfil} size={30} />
      </span>
      {!colapsada && (
        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 12, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nombre}</span>
          {cargo && <span style={{ fontSize: 10, color: modoPresent ? (theme.green || '#34C759') : theme.textMuted, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cargo}</span>}
        </span>
      )}
    </button>
  );
}

// «Dirección Comercial» → «Dirección comercial» (títulos en minúsculas normales, estilo v5).
const minusculas = (t) => (typeof t === 'string' && t ? t[0] + t.slice(1).toLowerCase() : t);

function BotonIcono({ theme, title, onClick, children }) {
  const [h, setH] = useState(false);
  return (
    <button type="button" title={title} onClick={onClick} onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{ width: 28, height: 28, border: 0, borderRadius: 7, cursor: 'pointer', background: h ? hoverBg(theme) : 'transparent', color: theme.textMuted, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {children}
    </button>
  );
}

function Seccion({ theme, titulo, colapsada, children, v5 }) {
  if (colapsada) {
    return (
      <div style={{ marginTop: 6 }}>
        <div style={{ height: v5 ? 0 : 1, background: hairline(theme), margin: v5 ? '12px 0 0' : '6px 8px 6px' }} title={titulo} />
        {children}
      </div>
    );
  }
  return (
    <div>
      <TituloSeccion theme={theme} style={v5 ? { fontSize: 11.5, fontWeight: 500, letterSpacing: 0, textTransform: 'none', color: theme.textMuted } : undefined}>{v5 ? minusculas(titulo) : titulo}</TituloSeccion>
      {children}
    </div>
  );
}

function FilaBase({ theme, colapsada, compacta, leading, label, trailing, onClick, activo, peso = 500, title, disabled, hint, extra, innerRef, clave }) {
  const [h, setH] = useState(false);
  const alto = compacta ? 26 : 30;
  return (
    <button ref={innerRef} data-nav-clave={clave} type="button" title={title || label} onClick={disabled ? undefined : onClick} disabled={disabled}
      onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{
        position: 'relative',
        width: '100%', height: alto, display: 'flex', alignItems: 'center', gap: 9, padding: colapsada ? 0 : '0 8px', justifyContent: colapsada ? 'center' : 'flex-start',
        border: 0, borderRadius: 10, cursor: disabled ? 'not-allowed' : 'pointer', marginBottom: 1,
        background: activo ? 'transparent' : h && !disabled ? hoverBg(theme) : 'transparent',
        color: disabled ? (theme.textSubtle || theme.textMuted) : theme.text,
        fontFamily: TYPO.fontText, fontSize: compacta ? 12.5 : 13, fontWeight: activo ? 600 : peso, letterSpacing: '-0.01em', textAlign: 'left',
        opacity: disabled ? 0.55 : 1, transition: `background ${DUR.state}ms ${EASE}, color ${DUR.state}ms ${EASE}`,
      }}>
      {leading}
      {!colapsada && <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>}
      {!colapsada && hint && !activo && <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: theme.textSubtle || theme.textMuted }}>{hint}</span>}
      {!colapsada && extra && extra(h)}
      {!colapsada && trailing}
    </button>
  );
}

function Item({ theme, nodo, colapsada, compacta, activo, fav, onFav, onClick, etiqueta, innerRef, clave }) {
  const Icon = nodo.icon;
  const leading = nodo.tipo === 'cliente' && !etiqueta && colapsada
    ? <PuntoCliente color={nodo.color} size={10} activo={activo} />
    : Icon ? <Icon size={colapsada ? 17 : 15} strokeWidth={1.9} style={{ flexShrink: 0, opacity: activo ? 1 : 0.9, color: nodo.color || 'currentColor' }} /> : null;
  return (
    <FilaBase theme={theme} colapsada={colapsada} compacta={compacta} activo={activo} disabled={nodo.disabled} hint={nodo.hint} innerRef={innerRef} clave={clave}
      leading={leading} label={etiqueta || nodo.label} title={etiqueta || nodo.label} onClick={onClick}
      extra={(hover) => (
        <BotonFav theme={theme} activo={fav} visible={hover} onToggle={onFav} size={11} />
      )} />
  );
}
