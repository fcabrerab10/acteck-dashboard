// Dinero que se pinta COMPLETO donde cabe y abreviado donde no (2026-12-07 · Fernando: «en los recuadros donde sí
// queda el número completo, deja el número completo, solamente sin centavos; en los cuadros pequeños sí pon el
// número con los formatos que habíamos acordado»).
//
//   <Monto v={5902123} />  →  «$5,902,123» si la tarjeta que lo contiene tiene lugar · «$5.902M» si no.
//
// Quien decide es la TARJETA (KpiCard, Hero, TarjetaNarrativa…): llama `useCabe(ref)` y reparte la respuesta con
// <CabeCtx.Provider>. Un <Monto> fuera de una tarjeta que mida (celda de tabla, ficha chica, celular) va abreviado,
// que es el formato acordado de `lib/format.js#compacto`.
//
// Cómo se sabe si «cabe»: antes de pintar se prueba en el DOM el texto completo contra el abreviado; cabe si la
// tarjeta no crece, no se ensancha y nada nuevo queda recortado. Es todo o nada por tarjeta: dos cifras de la misma
// tarjeta nunca salen en formatos distintos. En el servidor (pruebas SSR) sale el abreviado.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { money, moneyCompact } from '../../lib/format.js';
import { useCuenta } from './cuenta.js';

const useIso = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
const esNumero = (n) => n != null && n !== '' && Number.isFinite(Number(n));

export const CabeCtx = createContext(false);

// Lo que mide una tarjeta: alto, ancho y cuánto contenido queda recortado dentro de ella (px de sobra, sumados).
function foto(raiz, { alto, medida }) {
  let exceso = Math.max(0, raiz.scrollWidth - raiz.clientWidth);
  const todos = raiz.getElementsByTagName('*');
  for (let i = 0; i < todos.length; i += 1) {
    const e = todos[i], w = e.clientWidth;
    if (w && e.scrollWidth > w + 1) exceso += e.scrollWidth - w;
  }
  return [alto ? raiz.offsetHeight : 0, raiz.offsetWidth, exceso, ...((medida && medida(raiz)) || [])];
}

/**
 * ¿Caben completas las cifras <Monto> que hay dentro de `ref`?
 *   alto: false → no importa que la tarjeta crezca de alto (el Hero deja que el título baje de renglón).
 *   medida(raiz) → números extra que tampoco pueden crecer (p. ej. «las cifras se fueron al renglón de abajo»).
 */
export function useCabe(ref, { alto = true, medida } = {}) {
  const [cabe, setCabe] = useState(false);
  const est = useRef({ firma: '', ancho: -1 });
  const opc = useRef({ alto, medida });
  opc.current = { alto, medida };

  const medir = useCallback(() => {
    const raiz = ref.current;
    if (!raiz) return;
    const ancho = raiz.clientWidth;
    est.current.ancho = ancho;
    if (!ancho) return;                                   // escondida: se mide cuando aparezca
    const nodos = Array.from(raiz.querySelectorAll('[data-largo]'));
    if (!nodos.length) return;
    const antes = nodos.map((n) => n.textContent);
    nodos.forEach((n) => { n.textContent = n.dataset.corto; });
    const base = foto(raiz, opc.current);
    nodos.forEach((n) => { n.textContent = n.dataset.largo; });
    raiz.setAttribute('data-probando', '');               // la tarjeta puede acomodarse distinto con la cifra completa (index.css)
    const prueba = foto(raiz, opc.current);
    raiz.removeAttribute('data-probando');
    nodos.forEach((n, i) => { n.textContent = antes[i]; });  // el DOM queda como lo dejó React
    setCabe(prueba.every((v, i) => v <= base[i] + 0.5));
  }, [ref]);

  // Tras cada pintado: sólo se vuelve a medir si cambiaron las cifras, el resto del texto o el ancho.
  useIso(() => {
    const raiz = ref.current;
    if (!raiz) return;
    const nodos = raiz.querySelectorAll('[data-largo]');
    if (!nodos.length) { est.current.firma = ''; return; }
    let firma = '', propio = 0;
    nodos.forEach((n) => { firma += `${n.dataset.largo}|`; propio += n.textContent.length; });
    firma += raiz.textContent.length - propio;
    if (firma === est.current.firma && raiz.clientWidth === est.current.ancho) return;
    est.current.firma = firma;
    medir();
  });

  // Al cambiar el ancho de la tarjeta (ventana, menú, giro del teléfono).
  useIso(() => {
    const raiz = ref.current;
    if (!raiz || typeof ResizeObserver === 'undefined') return undefined;
    let t = 0;
    const ro = new ResizeObserver(() => {
      if (raiz.clientWidth === est.current.ancho) return;
      clearTimeout(t);
      t = setTimeout(medir, 60);
    });
    ro.observe(raiz);
    return () => { clearTimeout(t); ro.disconnect(); };
  }, [ref, medir]);

  return cabe;
}

/** Envoltorio para una caja propia: <CajaMonto style={…}>…<Monto v={x} />…</CajaMonto>. */
export function CajaMonto({ as: Tag = 'div', opciones, children, ...resto }) {
  const ref = useRef(null);
  const cabe = useCabe(ref, opciones);
  return <Tag ref={ref} {...resto}><CabeCtx.Provider value={cabe}>{children}</CabeCtx.Provider></Tag>;
}

// `signo`: «+$2,771,123» / «−$2,771,123» (para diferencias).
export default function Monto({ v, signo = false }) {
  const cabe = useContext(CabeCtx);
  const ok = esNumero(v);
  const s = signo && ok ? (Number(v) > 0 ? '+' : Number(v) < 0 ? '−' : '') : null;
  const corto = !ok ? '—' : s == null ? moneyCompact(v) : s + moneyCompact(Math.abs(Number(v)));
  const largo = !ok ? '—' : s == null ? money(v) : s + money(Math.abs(Number(v)));
  const texto = useCuenta(cabe ? largo : corto);
  if (!ok) return '—';
  return <span data-largo={largo} data-corto={corto} style={{ whiteSpace: 'nowrap' }}>{texto}</span>;
}

// Opciones para un hero en rejilla «texto | cifra | cifra | cifra» (pantallas de cliente): las cifras van completas
// mientras el texto conserve al menos 260 px; el alto no importa.
export const HERO_REJILLA = { alto: false, medida: (raiz) => [raiz.firstElementChild && raiz.firstElementChild.offsetWidth < 260 ? 1 : 0] };

// El recuadro donde vive una cifra suelta: el primer ancestro con borde o fondo propio (o marcado `data-caja`).
function cajaDe(el) {
  let e = el.parentElement;
  for (let n = 0; e && n < 7 && e !== document.body; n += 1, e = e.parentElement) {
    if (e.hasAttribute('data-caja')) return e;
    const s = getComputedStyle(e);
    const fondo = s.backgroundColor && s.backgroundColor !== 'transparent' && !/,\s*0\)$/.test(s.backgroundColor);
    if (fondo || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0) return e;
  }
  return (el.parentElement && el.parentElement.parentElement) || el.parentElement;
}

/**
 * Cifra suelta dentro de un recuadro que no es del kit: <MontoAuto v={x} />. Encuentra sola su recuadro y decide
 * contra él. Varias dentro del mismo recuadro deciden juntas.
 */
export function MontoAuto({ v }) {
  const marca = useRef(null), raiz = useRef(null);
  useIso(() => { if (marca.current && !(raiz.current && raiz.current.isConnected)) raiz.current = cajaDe(marca.current); });
  const cabe = useCabe(raiz);
  return <CabeCtx.Provider value={cabe}><span ref={marca} style={{ display: 'contents' }}><Monto v={v} /></span></CabeCtx.Provider>;
}
