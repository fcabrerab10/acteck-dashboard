// Estrategia de Precios · v5 (2026-12-09): recuadro sin líneas → franja de cifras con la tarjeta «cuándo son esos
// precios» (v_precios_fechas_lista) → buscador + filtros → tabla SKU × listas. Sin calculadora (sigue en el celular).
// Antes · V3 (kit): Hero narrativo → 4 KpiCard → buscador + filtros pills → tabla SKU × listas
// (drill por SKU) → Panel plegable "Precio bajo accionable". Lógica en ./precios/ (datos.js, calculo.js, textos.js).
// Datos: precios_sku la REEMPLAZA el puente cada hora (sólo el mes actual); el histórico vive en precios_historico
// (trigger, acumula desde 2026-09-11) y v_precios_cambios_mes. Margen/costo sólo con puedeVerSensible(perfil)
// (también fuera del Excel). Comparativo % entre listas e inconsistencias: NO aprobado, no está.
import React, { useMemo, useRef, useState } from 'react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import SinAcceso from '../../components/SinAcceso';
import ExportMenu from '../../components/ExportMenu';
import { Hero, KpiCard, Panel, Cargando, Segmented, AccionesCabecera, Monto, Boton } from '../../components/kit';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPestanaGlobal, puedeVerSensible } from '../../lib/permisos';
import { fecha as fmtFecha } from '../../lib/format';
import BuscadorEntiende from './sellin/BuscadorEntiende';
import { skusBuscados, skusNoEncontrados, posicionEnLista } from '../../lib/buscarSku';
import { Recuadro, Cifras, RELLENO } from '../../components/kit/EstiloV5';
import Filtros from './sellin/Filtros';
import TablaPrecios from './precios/TablaPrecios';
import PanelPrecioBajo from './precios/PanelPrecioBajo';
import { useDatosPrecios } from './precios/datos';
import { FILTROS_VACIOS, conBusqueda, nActivos, listasVisibles, listasDeDatos, pasaTodos, facetas as calcFacetas, construirFilas, resumen, filasPrecioBajo, ordenar, precioEfectivo, leerMiPrecio, guardarMiPrecio, resumenFechas } from './precios/calculo';
import { usePreferencias, setPreferencia } from '../../lib/preferencias';
import { listaLbl, roadmapTone, fmtInt, fmtPct, fmtMoneyShort, MESES_LARGO } from './precios/textos';

const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** «1 dic» en hora de la Ciudad de México. */
function diaMes(iso) {
  if (!iso) return '—';
  const d = new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
  return `${d.getDate()} ${MES_CORTO[d.getMonth()]}`;
}
/** «hoy 19:06» · «ayer 19:06» · «7 dic 19:06». */
function cuando(iso) {
  if (!iso) return '—';
  const tz = (x) => new Date(new Date(x).toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
  const d = tz(iso), h = tz(Date.now());
  const dias = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const hora = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : diaMes(iso)} ${hora}`;
}

export default function EstrategiaPrecios({ inicial = null } = {}) {
  const perfil = usePerfil();
  if (!puedeVerPestanaGlobal(perfil, 'estrategia_precios')) return <SinAcceso motivo="No tienes acceso a Estrategia de Precios." />;
  return <Pantalla sensible={puedeVerSensible(perfil)} inicial={inicial} />;
}

function Pantalla({ sensible, inicial = null }) {
  const { theme } = useTheme();
  const perfil = usePerfil();
  const rootRef = useRef(null);
  const { roadmap, datos, loading, error } = useDatosPrecios(sensible);
  const [f, setF] = useState(FILTROS_VACIOS);
  const [orden, setOrden] = useState(null);
  // Llegar con un SKU (p. ej. «Calcular precio» de Producto 360) abre su desglose: la calculadora ya no está aquí.
  const [skuAbierto, setSkuAbierto] = useState(inicial?.sku ? String(inicial.sku).toUpperCase() : null);
  const [bajoAbrir, setBajoAbrir] = useState(0);
  const [verFechas, setVerFechas] = useState(false);
  // Lista contra la que se calcula el margen de la tabla y el KPI (preferencia del usuario) y "Mi precio" por SKU (local).
  const { prefs } = usePreferencias();
  const prefLista = prefs?.precios?.listaMargen;
  const [miPrecio, setMiPrecio] = useState(() => leerMiPrecio());
  const onMiPrecio = (sku, valor) => setMiPrecio((m) => { const n = { ...m }; if (valor === '' || valor == null) delete n[sku]; else n[sku] = valor; guardarMiPrecio(n); return n; }); // contador: cada clic en el KPI vuelve a abrir el panel (aunque el usuario lo haya plegado)
  const hoy = new Date();
  const periodo = { anio: hoy.getFullYear(), mes: hoy.getMonth() + 1 };

  // Las listas salen de los datos: si el puente carga una lista nueva aparece sola (filtro, drill y Excel).
  const listasTodas = useMemo(() => listasDeDatos(datos?.precios), [datos]);
  const listaMargen = prefLista && listasTodas.includes(prefLista) ? prefLista : (listasTodas.includes('Mayoreo AAA') ? 'Mayoreo AAA' : listasTodas[0] || 'Mayoreo AAA');
  const todas = useMemo(() => (datos ? construirFilas({ roadmap, ...datos, listas: listasTodas }) : []), [roadmap, datos, listasTodas]);
  const categorias = useMemo(() => [...new Set(todas.map((r) => r.categoria).filter(Boolean))], [todas]);
  const filasPorSku = useMemo(() => new Map(todas.map((r) => [r.sku, r])), [todas]);
  // Varios SKUs pegados en el buscador = una lista (2026-12-21): salen todos, en el orden del roadmap o como se pegaron.
  const [comoPegue, setComoPegue] = useState(false);
  const [copiada, setCopiada] = useState(false);
  const enLista = skusBuscados(f.interp).length >= 2;
  const filas = useMemo(() => {
    const pasan = todas.filter((r) => pasaTodos(r, f, null));
    if (enLista && comoPegue && !orden) return [...pasan].sort((a, b) => posicionEnLista(a, f.interp, a.indice) - posicionEnLista(b, f.interp, b.indice));
    return ordenar(pasan, orden, { listaMargen, miPrecio });
  }, [todas, f, orden, listaMargen, miPrecio, enLista, comoPegue]);
  const noEncontrados = useMemo(() => (enLista ? skusNoEncontrados(todas, f.interp) : []), [todas, f.interp, enLista]);
  const malos = useMemo(() => new Set(noEncontrados.map((c) => c.valor)), [noEncontrados]);
  const copiarLista = () => {
    const t = filas.map((r) => { const p = precioEfectivo(r.precios, r.promo, listaMargen); return `${r.sku} · ${r.descripcion || ''}${p != null ? ` · $${p.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''}`; }).join('\n');
    navigator.clipboard?.writeText(`Precios ${listaLbl(listaMargen)} · sin IVA\n${t}`); setCopiada(true); setTimeout(() => setCopiada(false), 1500);
  };
  const facetas = useMemo(() => calcFacetas(todas, f, listasTodas), [todas, f, listasTodas]);
  const kpi = useMemo(() => resumen(filas, { ...periodo, listaMargen }), [filas, periodo.anio, periodo.mes, listaMargen]); // eslint-disable-line react-hooks/exhaustive-deps
  const bajas = useMemo(() => filasPrecioBajo(filas), [filas]);
  const listas = listasVisibles(f, listasTodas);
  const activos = nActivos(f);

  const toggleSet = (grupo, id) => setF((p) => { const s = new Set(p[grupo]); if (s.has(id)) s.delete(id); else s.add(id); return { ...p, [grupo]: s }; });
  const toggleFlag = (id) => setF((p) => ({ ...p, [id]: !p[id] }));
  const onSort = (col) => setOrden((o) => (o?.col === col ? (o.dir === 'desc' ? { col, dir: 'asc' } : null) : { col, dir: 'desc' }));
  const abrirBajo = () => { setBajoAbrir((n) => n + 1); setTimeout(() => document.getElementById('precio-bajo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); };

  const excel = () => {
    const columnas = [
      { label: 'Marca', key: 'marca', ancho: 12 }, { label: 'SKU', key: 'sku', ancho: 14 }, { label: 'Descripción', key: 'descripcion', ancho: 50 }, { label: 'Roadmap', key: 'rdmp', ancho: 10 },
      { label: 'Precio bajo facturado', key: 'bajoReal', tipo: 'moneda', ancho: 16 }, { label: 'Cliente precio bajo', key: 'bajoCliente', ancho: 28 }, { label: 'Piezas precio bajo', key: 'bajoPiezas', tipo: 'numero', ancho: 12 },
      ...listasTodas.map((l) => ({ label: l, key: `p:${l}`, tipo: 'moneda', ancho: 14 })),
      ...(sensible ? [{ label: 'Costo promedio', key: 'costo', tipo: 'moneda', ancho: 14 }, ...listasTodas.map((l) => ({ label: `Margen ${listaLbl(l)}`, key: `m:${l}`, tipo: 'pct', ancho: 12 }))] : []),
    ];
    const rows = filas.map((r) => {
      const o = { marca: r.marca, sku: r.sku, descripcion: r.descripcion, rdmp: r.rdmp, bajoReal: r.bajo?.real ?? null, bajoCliente: r.bajo?.cliente ?? null, bajoPiezas: r.bajo?.piezas ?? null };
      for (const l of listasTodas) o[`p:${l}`] = precioEfectivo(r.precios, r.promo, l);
      if (sensible) { o.costo = r.costo > 0 ? r.costo : null; for (const l of listasTodas) o[`m:${l}`] = r.margen[l] != null ? r.margen[l] / 100 : null; }
      return o;
    });
    const titulo = `Lista de Precios ${MESES_LARGO[hoy.getMonth()]} ${hoy.getFullYear()}`;
    return { titulo, hojas: [{ nombre: 'Lista de Precios', subtitulo: `${filas.length} SKUs · ${listasTodas.length} listas · sin IVA`, columnas, filas: rows }] };
  };

  if (loading) return <Cargando pantalla="estrategiaPrecios" minHeight={480} />;
  if (error) return <div style={{ padding: 24, color: theme.red || '#FF3B30', fontFamily: TYPO.fontText, fontSize: 12 }}>No se pudieron cargar los precios: {String(error.message || error)}</div>;

  const historicoDesde = datos?.historicoDesde ? fmtFecha(datos.historicoDesde) : null;
  const nCambios = kpi.subieron + kpi.bajaron;
  const fechas = resumenFechas(datos?.fechas);
  const narrativa = `${fmtInt(kpi.conPrecio)} SKUs con precio de ${fmtInt(filas.length)}${activos || f.q ? ' filtrados' : ''}. `
    + (nCambios ? `${fmtInt(nCambios)} cambios de precio este mes (${kpi.subieron} subieron, ${kpi.bajaron} bajaron). ` : 'Sin cambios de precio registrados este mes. ')
    + (kpi.nBajo ? `${fmtInt(kpi.nBajo)} SKUs facturados debajo de su lista: ${fmtMoneyShort(kpi.dejado)} dejados en la mesa.` : 'Ningún cliente facturado debajo de su lista.');

  const grupos = [
    { id: 'marca', label: 'Marca', opciones: facetas.marca, sel: f.marca },
    { id: 'categoria', label: 'Categoría', opciones: facetas.categoria, sel: f.categoria },
    { id: 'roadmap', label: 'Roadmap', opciones: facetas.roadmap.map((o) => ({ ...o, tone: roadmapTone(o.id) })), sel: f.roadmap },
    { id: 'listas', label: 'Listas', opciones: listasTodas.map((l) => ({ id: l, label: listaLbl(l), n: facetas.listas.get(l) || 0 })), sel: f.listas },
  ];
  const toggles = [
    { id: 'conPromo', label: 'Con promo', on: f.conPromo, n: facetas.conPromo },
    { id: 'precioBajo', label: 'Precio bajo', on: f.precioBajo, n: facetas.precioBajo },
    { id: 'sinPrecio', label: 'Sin precio en alguna lista', on: f.sinPrecio, n: facetas.sinPrecio },
  ];

  return (
    <Recuadro>
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Cifras cols={sensible ? 7 : 6} cifras={[ /* la protagonista ocupa dos columnas */
        { pro: true, eti: fechas ? `Precios de ${MESES_LARGO[fechas.mes - 1].toLowerCase()} ${fechas.anio}` : 'Precios vigentes',
          v: <span style={{ fontSize: 20 }}>{fechas?.vigenteDesde ? `Vigentes desde el ${diaMes(fechas.vigenteDesde)}` : 'Sin fecha registrada'}</span>,
          sub: fechas ? `Revisados contra el ERP ${cuando(fechas.revisado)}` : undefined,
          nota: fechas ? (fechas.cambiosDespues
            ? `Último cambio ${diaMes(fechas.ultimoCambio)} · ${fmtInt(fechas.cambiosDespues)} precio${fechas.cambiosDespues === 1 ? '' : 's'}${fechas.listasUltimo.length ? ` en ${fechas.listasUltimo.map(listaLbl).join(', ')}` : ''}`
            : 'Sin cambios desde que se publicaron') : undefined,
          onClick: fechas ? () => setVerFechas((v) => !v) : undefined,
          extra: fechas ? <span style={{ fontSize: 11, opacity: 0.62, marginTop: 2 }}>{verFechas ? 'Ocultar fechas por lista' : 'Ver fechas por lista'}</span> : null },
        { eti: 'Cambios este mes', v: fmtInt(nCambios), sub: nCambios ? `${kpi.bajaron} bajaron · ${kpi.subieron} subieron` : 'sin cambios' },
        { eti: 'Precio bajo', v: fmtInt(kpi.nBajo), chico: 'SKUs', color: kpi.nBajo ? (theme.orange || '#FF9500') : undefined, onClick: abrirBajo,
          sub: kpi.nBajo ? <><Monto v={kpi.dejado} chico /> debajo de lista</> : 'nadie debajo de su lista' },
        sensible && { eti: `Margen ${listaLbl(listaMargen)}`, v: kpi.margenAAA != null ? fmtPct(kpi.margenAAA, 1) : '—',
          color: kpi.margenAAA == null ? undefined : kpi.margenAAA < 10 ? (theme.red || '#FF3B30') : kpi.margenAAA < 20 ? (theme.orange || '#FF9500') : undefined,
          sub: kpi.margenN ? `promedio de ${fmtInt(kpi.margenN)} SKUs` : undefined },
        { eti: 'Promos vigentes', v: fmtInt(kpi.promos), chico: 'SKUs', sub: kpi.promos ? 'ya aplicadas en listas' : undefined },
        { eti: 'Sin precio en una lista', v: fmtInt(kpi.sinPrecio), chico: 'SKUs', color: kpi.sinPrecio ? (theme.orange || '#FF9500') : undefined, sub: `${fmtInt(kpi.conPrecio)} con precio · ${listasTodas.length} listas` },
      ]} />

      {verFechas && fechas && (
        <div style={{ background: RELLENO, borderRadius: 22, padding: '12px 14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '8px 18px' }}>
          {fechas.filas.map((x) => (
            <div key={x.lista} style={{ minWidth: 0, fontSize: 11.5, lineHeight: 1.4 }}>
              <div style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{listaLbl(x.lista)} <span style={{ color: theme.textMuted, fontWeight: 400 }}>· {fmtInt(x.skus)} SKUs</span></div>
              <div style={{ color: x.anio * 100 + x.mes < fechas.anio * 100 + fechas.mes ? (theme.orange || '#FF9500') : theme.textMuted }}>{MESES_LARGO[x.mes - 1]} {x.anio} · desde el {diaMes(x.vigente_desde)}</div>
              <div style={{ color: theme.textMuted }}>{Number(x.cambios_despues) ? `último cambio ${diaMes(x.ultimo_cambio)} (${fmtInt(x.cambios_despues)})` : 'sin cambios después'} · revisada {cuando(x.revisado)}</div>
            </div>
          ))}
        </div>
      )}

      <Panel titulo="Buscar y filtrar" meta={`${fmtInt(filas.length)} de ${fmtInt(todas.length)} SKUs · ${listas.length} de ${listasTodas.length} listas en la tabla${listasTodas.length > listas.length ? ' (usa el filtro "Listas" para ver las demás; el drill y el Excel las llevan todas)' : ''}${orden ? ' · ordenado por columna' : ''}`}
        acciones={<AccionesCabecera><ExportMenu titulo="Lista de Precios" subtitulo={`${MESES_LARGO[hoy.getMonth()]} ${hoy.getFullYear()}`} excel={excel} pdf={{ ref: rootRef }} deshabilitado={!filas.length} /></AccionesCabecera>}>
        <Filtros grupos={grupos} toggles={toggles} activos={activos} onToggle={toggleSet} onToggleFlag={toggleFlag}
          onLimpiar={() => setF((p) => ({ ...FILTROS_VACIOS(), q: p.q, tokens: p.tokens }))}
          resumen={`${fmtInt(filas.length)} de ${fmtInt(todas.length)} SKUs`}
          buscador={<BuscadorEntiende value={f.q} onChange={(q) => setF((p) => conBusqueda(p, q, categorias))} resultados={f.q ? `${fmtInt(filas.length)} SKUs` : null} categorias={categorias} width={enLista ? 620 : 400} malos={malos}
            placeholder={'Pega varios SKUs o busca: monitor 27", balam, mouse inalámbrico…'} />} />
        {enLista && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 8, fontFamily: TYPO.fontText, fontSize: 11.5, color: theme.textMuted }}>
            <span><b style={{ color: theme.text, fontWeight: 600 }}>{fmtInt(filas.length)} SKU{filas.length === 1 ? '' : 's'}</b> en tu lista</span>
            <span style={{ flex: 1 }} />
            <span>orden</span>
            <Segmented size="sm" value={comoPegue && !orden ? 'peg' : 'road'} onChange={(v) => { setOrden(null); setComoPegue(v === 'peg'); }}
              options={[{ id: 'road', label: 'Roadmap' }, { id: 'peg', label: 'Como los pegué' }]} />
            <Boton size="sm" onClick={copiarLista} disabled={!filas.length}>{copiada ? 'Copiada' : 'Copiar lista'}</Boton>
            <Boton size="sm" onClick={() => setF((p) => conBusqueda(p, '', categorias))}>Limpiar lista</Boton>
          </div>
        )}
        {noEncontrados.length > 0 && (
          <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 14, background: `${theme.red || '#FF3B30'}1F`, color: theme.red || '#FF3B30', fontFamily: TYPO.fontText, fontSize: 11.5 }}>
            No encontré {noEncontrados.length === 1 ? 'este SKU' : `estos ${noEncontrados.length}`}: <span style={{ color: theme.text }}>{noEncontrados.map((c) => c.label.replace(/^SKU /, '')).join(' · ')}</span>. Revisa la clave o quítalo.
          </div>
        )}
      </Panel>

      {sensible && listasTodas.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '0 2px' }}>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 11, fontWeight: 600, color: theme.textMuted }}>Margen contra</span>
          <Segmented size="sm" value={listaMargen} onChange={(l) => setPreferencia('precios.listaMargen', l)}
            options={listasTodas.map((l) => ({ id: l, label: listaLbl(l) }))} />
          <span style={{ fontSize: 10.5, color: theme.textMuted }}>· en "Mi precio" teclea un precio sin IVA y ves el margen que queda (se guarda sólo en tu navegador)</span>
        </div>
      )}
      <TablaPrecios filas={filas} listas={listas} sensible={sensible} orden={orden} onSort={onSort} skuAbierto={skuAbierto} onToggle={setSkuAbierto} periodo={periodo}
        listaMargen={listaMargen} miPrecio={miPrecio} onMiPrecio={onMiPrecio} />

      <PanelPrecioBajo filas={bajas} abrir={bajoAbrir} />
    </div>
    </Recuadro>
  );
}
