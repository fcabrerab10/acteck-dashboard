// NavShell · elige el modo de menú según preferencias del usuario (barra · sidebar · iphone),
// renderiza chrome + contenido y expone { onNavegar, favoritos, toggleFavorito, abrirPaleta } vía useNav().
// Atajos: ⌘K paleta · ⌘1-9 favoritos · ? hoja de atajos · Esc cierra.
import React, { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { abrirDiferido } from '../../lib/montajeDiferido';
import { useTheme } from '../../lib/themeContext';
import { usePreferencias } from '../../lib/preferencias';
import Topbar from '../Topbar';
import { TYPO } from '../../lib/themeTokens';
import { useDispositivo, usePrefsDispositivo } from '../../lib/dispositivo';
import { Logotipo } from './comun';
import { construirArbol, resolverFavoritos, irANodo } from './arbol';
import BarraApple from './BarraApple';
import SidebarIpad from './SidebarIpad';
import BarraIphone, { IPHONE_PADDING_INFERIOR } from './BarraIphone';
import BarraGruposWeb, { GRUPOS_PADDING_INFERIOR } from './BarraGruposWeb';

// Flotantes y centro de avisos: perezosos (2026-09-12). Estaban montados siempre
// (con `abierto={false}`), así que sus ~20 KB viajaban en el chunk de arranque para
// algo que sólo aparece al pulsar ⌘K, «?» o la campana. Ahora se montan al abrirse
// y se quedan montados, para conservar su animación de salida. `prefetchFlotantes()`
// los pide en el ralentí, así que ⌘K sigue abriendo en el acto.
const Paleta            = lazy(() => import('./Paleta'));
const AtajosHoja        = lazy(() => import('./AtajosHoja'));
const CuerpoNotificaciones = lazy(() => import('../notificaciones/CuerpoNotificaciones'));

let flotantesPedidos = false;
export function prefetchFlotantes() {
  if (flotantesPedidos || typeof window === 'undefined') return;
  flotantesPedidos = true;
  Promise.all([import('./Paleta'), import('./AtajosHoja')]).catch(() => { flotantesPedidos = false; });
}

const NavContext = createContext({ onNavegar: () => {}, favoritos: [], toggleFavorito: () => {}, abrirPaleta: () => {}, modo: 'sidebar' });
export const useNav = () => useContext(NavContext);

const enCampoDeTexto = (el) => {
  if (!el) return false;
  const tag = (el.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
};

export default function NavShell({ clienteActivo, paginaActiva, vistaActual, onNavegar, onCerrarSesion, perfilUsuario, modoPresent, onToggleModoPresent, children }) {
  const { theme } = useTheme();
  const { menu, favoritos, toggleFavorito } = usePreferencias();
  const disp = useDispositivo();
  const prefsDisp = usePrefsDispositivo();
  const mainRef = useRef(null);
  // Ancho REAL del área de contenido (sin menú ni franjas) en <html data-contenido="angosto|medio|ancho">: el CSS
  // reacomoda rejillas con eso, no con el ancho de la ventana. El Duo abierto en horizontal mide 951 px pero al
  // contenido le quedan ~780: con la regla por ventana se quedaba con el acomodo de laptop y todo salía apretado.
  const contRef = useRef(null);
  useEffect(() => {
    const el = contRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const raiz = document.documentElement;
    const medir = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      const v = w <= 0 ? '' : w <= 680 ? 'angosto' : w <= 900 ? 'medio' : 'ancho';
      if ((raiz.dataset.contenido || '') !== v) { if (v) raiz.dataset.contenido = v; else delete raiz.dataset.contenido; }
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => { ro.disconnect(); delete raiz.dataset.contenido; };
  }, []);
  // En el dispositivo puede mandar la barra flotante por grupos (default del iPhone Duo abierto); si no, el menú de la cuenta.
  const barraAbajo = prefsDisp.menu === 'grupos' || (prefsDisp.menu === 'auto' && disp.alto > disp.ancho);
  const modo = barraAbajo ? 'grupos' : ['barra', 'sidebar', 'iphone'].includes(menu.modo) ? menu.modo : 'sidebar';
  const [paleta, setPaleta] = useState(false);
  const [atajos, setAtajos] = useState(false);
  // Se montan la primera vez que se abren (cerrados, un frame antes de abrirse: ver
  // lib/montajeDiferido) y ya no se desmontan, para conservar también la animación de salida.
  const [montados, setMontados] = useState({ paleta: false, atajos: false });
  const montadosRef = useRef(montados);
  const abiertoRef = useRef({ paleta: false, atajos: false });
  abiertoRef.current = { paleta, atajos };
  useEffect(() => { prefetchFlotantes(); }, []);

  const mostrarPaleta = useCallback((v) => {
    if (!v) { setPaleta(false); return; }
    abrirDiferido({
      cargar: () => import('./Paleta'),
      yaMontado: montadosRef.current.paleta,
      montar: () => { montadosRef.current = { ...montadosRef.current, paleta: true }; setMontados(montadosRef.current); },
      abrir: () => setPaleta(true),
    });
  }, []);
  const mostrarAtajos = useCallback((v) => {
    if (!v) { setAtajos(false); return; }
    abrirDiferido({
      cargar: () => import('./AtajosHoja'),
      yaMontado: montadosRef.current.atajos,
      montar: () => { montadosRef.current = { ...montadosRef.current, atajos: true }; setMontados(montadosRef.current); },
      abrir: () => setAtajos(true),
    });
  }, []);

  const arbol = useMemo(() => construirArbol(perfilUsuario), [perfilUsuario]);
  const favs = useMemo(() => resolverFavoritos(arbol, favoritos), [arbol, favoritos]);
  const estado = useMemo(() => ({ clienteActivo, paginaActiva, vistaActual }), [clienteActivo, paginaActiva, vistaActual]);

  const abrirPaleta = useCallback(() => { setAtajos(false); mostrarPaleta(true); }, [mostrarPaleta]);
  const navegar = useCallback((c, p) => { setPaleta(false); setAtajos(false); onNavegar?.(c, p); }, [onNavegar]);

  // Atajos globales
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && !e.shiftKey && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); mostrarPaleta(!abiertoRef.current.paleta); return; }
      if (mod && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        const n = favs[Number(e.key) - 1];
        if (n) { e.preventDefault(); irANodo(n, navegar); }
        return;
      }
      // ⌘\ · colapsar/expandir el menú lateral (lo atiende SidebarIpad).
      if (mod && !e.shiftKey && !e.altKey && e.key === '\\') { e.preventDefault(); window.dispatchEvent(new CustomEvent('acteck:sidebar-toggle')); return; }
      if (e.key === '?' && !mod && !enCampoDeTexto(e.target)) { e.preventDefault(); setPaleta(false); mostrarAtajos(!abiertoRef.current.atajos); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [favs, navegar, mostrarPaleta, mostrarAtajos]);

  const ctx = useMemo(() => ({ onNavegar: navegar, favoritos, toggleFavorito, abrirPaleta, modo, arbol }), [navegar, favoritos, toggleFavorito, abrirPaleta, modo, arbol]);
  const chrome = { onNavegar: navegar, onCerrarSesion, perfilUsuario, modoPresent, onToggleModoPresent, onAbrirPaleta: abrirPaleta, onAbrirAtajos: () => mostrarAtajos(true) };
  const comunNav = { arbol, favoritos, toggleFavorito, estado, onNavegar: navegar, onAbrirPaleta: abrirPaleta, densidad: menu.densidad, modoPresent, perfil: perfilUsuario };

  const fondo = { background: 'var(--t-bg, #F5F5F7)', color: theme.text };
  const flotantes = (
    <Suspense fallback={null}>
      {montados.paleta && <Paleta abierto={paleta} onClose={() => setPaleta(false)} arbol={arbol} onNavegar={navegar} perfil={perfilUsuario} />}
      {montados.atajos && <AtajosHoja abierto={atajos} onClose={() => setAtajos(false)} favoritos={favs} />}
    </Suspense>
  );

  // Recortes de pantalla (iPhone plegable abierto, iPad con notch): el shell web también respeta las safe-areas (2026-10-28).
  const SAFE = { paddingTop: 'env(safe-area-inset-top, 0px)', paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)', boxSizing: 'border-box' };
  // iPhone plegable abierto en horizontal (2026-10-30): la barra de estado de iOS vive en una franja derecha de ~100 px
  // (safe-area-inset-right) pero sólo ocupa su parte alta. Como una app nativa, el contenido corre por debajo de esa
  // franja y sólo la pastilla superior (Topbar) la respeta entera; el contenido deja 56 px de resguardo a la cámara.
  const plegable = disp.modo === 'plegable';
  const SAFE_LADO = plegable ? { ...SAFE, paddingRight: 0, '--safe-right-top': 'env(safe-area-inset-right, 0px)' } : SAFE;
  const PAD_CONTENIDO = plegable ? { paddingRight: 'max(0px, calc(env(safe-area-inset-right, 0px) - 56px))' } : null;
  // UNA sola estructura para los cuatro modos de menú (2026-12-07). Antes cada modo armaba su propio árbol y, además,
  // el contenido iba envuelto o no según el modo «plegable»: al girar el teléfono, o cuando la medida de la pantalla
  // cambiaba un instante, React desmontaba la página entera y la volvía a cargar desde cero («carga dos veces»).
  // Ahora <main> y el contenedor del contenido están siempre en el mismo lugar del árbol: cambiar de modo sólo cambia
  // el chrome alrededor.
  const esSidebar = modo === 'sidebar', esGrupos = modo === 'grupos', esIphone = modo === 'iphone', esBarra = modo === 'barra';
  // Menú lateral como riel de iconos que se abre FLOTANDO: en el Duo abierto y en cualquier ventana angosta. Así el
  // menú completo nunca empuja el contenido (en vertical se comía un tercio del ancho y aplastaba las tarjetas).
  const riel = plegable || disp.ancho < 900;
  const franja = esGrupos || (esSidebar && plegable);
  const safeShell = esSidebar || esGrupos ? SAFE_LADO : SAFE;
  const padInferior = esSidebar && plegable ? 'var(--sab, 0px)' : esGrupos ? `calc(${GRUPOS_PADDING_INFERIOR}px + env(safe-area-inset-bottom))` : esIphone ? `calc(${IPHONE_PADDING_INFERIOR}px + env(safe-area-inset-bottom))` : undefined;
  const estiloContenido = franja
    ? { ...(PAD_CONTENIDO || null), paddingTop: 8, '--hueco-avatar': 'max(0px, calc(60px - env(safe-area-inset-right, 0px)))' }
    : esIphone ? { maxWidth: 1040, margin: '0 auto', width: '100%' } /* como una app de iPad: columna centrada */ : undefined;
  const cuerpo = (
    // overflow hidden: nada de adentro puede hacer más alto el documento (con el teléfono en vertical el menú medía
    // 100dvh + la barra de estado y toda la app se deslizaba debajo del reloj).
    // 2026-12-18 · `position: fixed; inset: 0` en vez de `height: 100dvh`: instalada en el iPhone (pantalla completa),
    // con el teléfono en vertical 100dvh mide la pantalla MENOS la barra de estado y abajo sobraba una banda negra.
    <div className="font-sans" style={{ ...fondo, ...safeShell, display: 'flex', position: 'fixed', inset: 0, overflow: 'hidden' }}>
      {esSidebar && <SidebarIpad {...comunNav} plegable={riel} />}
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {esBarra && <BarraApple {...comunNav} chrome={chrome} onAbrirAtajos={() => mostrarAtajos(true)} />}
        {/* Con dedo la página no se desliza de lado: si se pudiera, cada gesto vertical un poco chueco la arrastraba
            (lo que se sale de ancho se arregla en su tarjeta, que trae su propio desplazamiento). */}
        <main ref={mainRef} data-scroll-principal style={{ flex: 1, minHeight: 0, minWidth: 0, overflowY: 'auto', overflowX: disp.touch ? 'hidden' : undefined, overscrollBehaviorX: 'none', paddingBottom: padInferior }}>
          {franja
            ? <div style={{ height: 0, position: 'sticky', top: 0, zIndex: 40 }}><Topbar {...chrome} franja /></div>
            : esIphone ? <Topbar {...chrome} mostrarBuscar marca={<MarcaIphone theme={theme} titulo={tituloDe(arbol, estado)} />} />
            : esSidebar ? <Topbar {...chrome} /> : null}
          <div ref={contRef} style={estiloContenido}>{children}</div>
        </main>
        {esGrupos && <BarraGruposWeb arbol={arbol} estado={estado} onNavegar={comunNav.onNavegar} onAbrirPaleta={abrirPaleta} scrollRef={mainRef} />}
        {esIphone && <BarraIphone {...comunNav} campana={<Suspense fallback={<div style={{ height: 220 }} />}><CuerpoNotificaciones onNavegar={navegar} maxAlto="60vh" /></Suspense>} />}
      </div>
    </div>
  );

  return (
    <NavContext.Provider value={ctx}>
      {cuerpo}
      {flotantes}
    </NavContext.Provider>
  );
}


// ── Modo iPhone · marca + título grande de la pestaña activa (como Notas/Ajustes en iPad) ──
function tituloDe(arbol, estado) {
  try {
    const todos = (arbol || []).flatMap((g) => g.nodos || []);
    const n = todos.find((x) => (estado?.clienteActivo ? x.clienteKey === estado.clienteActivo && x.pagina === estado.paginaActiva : !x.clienteKey && x.pagina === estado?.paginaActiva));
    if (!n) return estado?.paginaActiva === 'configuracion' ? 'Administración' : '';
    const cli = estado?.clienteActivo ? (todos.find((x) => x.tipo === 'cliente' && x.clienteKey === estado.clienteActivo && x.pagina === 'home')?.label || '') : '';
    return cli && n.pagina !== 'home' ? `${n.label} · ${cli}` : (cli || n.label);
  } catch { return ''; }
}
function MarcaIphone({ theme, titulo }) {
  return (
    <div style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'baseline', gap: 8, marginRight: 'auto', minWidth: 0 }}>
      <Logotipo theme={theme} size={16} />
      {titulo && (
        <>
          <span style={{ fontSize: 13, color: theme.textSubtle || theme.textMuted }}>·</span>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 15, fontWeight: 600, letterSpacing: '-0.02em', color: theme.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{titulo}</span>
        </>
      )}
    </div>
  );
}
