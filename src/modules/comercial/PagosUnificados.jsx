// Pagos unificados · V3 (2026-09-12)
//
// UNA pestaña para Digitalife, PCEL y Dicotech. Desde el menú de un cliente se abre ya
// filtrada (prop `clienteKey`). Eje elegido por Fernando: calendario del mes + pipeline.
//
// Diseño B (2026-09-12): arriba un mini resumen de las TRES cuentas (tarjetas que también
// eligen el cliente); todo lo demás es de UN cliente a la vez: Hero → Flujo del mes →
// Pagos del mes (tabla con drill) + Calendario → una sección secundaria a la vez
// (Cálculo · Marketing · Fondo · Reglas · Historial). Ninguna cifra se repite.
//
// El 90 % de los pagos los calcula el motor (pagosv3/motor.js, el mismo que usa el cron
// en api/_pagos.js); el resto se captura a mano. Todos siguen un solo flujo.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { hoyISO } from '../../lib/format';
import { Plus, Send, Mail } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { usePerfil } from '../../lib/perfilContext';
import { DB_CONFIGURED } from '../../lib/supabase';
import SinAcceso from '../../components/SinAcceso';
import ExportMenu from '../../components/ExportMenu';
import { Hero, Panel, Pill, Segmented, TablaCompacta, Boton, Cargando, toast, AccionesCabecera } from '../../components/kit';
import FrescuraPill from '../../components/FrescuraPill';
import Monto, { CajaMonto } from '../../components/kit/Monto';

import M from './pagosv3/motor';
import { CLIENTE_LABEL, CLIENTE_COLOR, reglaDe } from './pagosv3/reglas';
import { ETAPAS, ESTADO_META, TIPO_META, estaAbierto, estaVencido, venceEn, resumenFlujo, diasParaPago } from './pagosv3/estados';
import { correoLote } from './pagosv3/correo';
import {
  useDatosPagos, puedeEditarPagos, cambiarEstado, guardarPropuestas, crearPagoManual,
  borrarPago, guardarRegla, guardarDinamica, movimientoFondo,
} from './pagosv3/datos';
import {
  mxn, mxnCorto, MONO, Nota, FiltroPill, TipoPill, ClientePill, FlujoBarras,
} from './pagosv3/ui';
import { SIL_PAGOS } from './pagosv3/siluetas';
import Calendario from './pagosv3/Calendario';
import DrillPago from './pagosv3/DrillPago';
import PanelCalculo from './pagosv3/PanelCalculo';
import PanelFondos from './pagosv3/PanelFondos';
import PanelReglas from './pagosv3/PanelReglas';
import PanelMarketing from './pagosv3/PanelMarketing';
import { TIPOS_CON_SKU } from './pagosv3/estados';
import FormPagoManual from './pagosv3/FormPagoManual';
import FormApoyoProducto from './pagosv3/FormApoyoProducto';
import PanelApoyosConvenio from './pagosv3/PanelApoyosConvenio';
import { PillCuadre } from './pagosv3/TablaApoyo';
import { cuadreCon } from './pagosv3/apoyos';
import HojaRegistrarPago from './pagosv3/HojaRegistrarPago';
import PanelHojaControl, { useHojasControl } from './pagosv3/PanelHojaControl';
import { resumenHoja } from './pagosv3/hojaControl';
import { Recuadro, Cifras, RELLENO } from '../../components/kit/EstiloV5';
import { ControlesCabecera } from '../../components/kit';
const MESES = M.MESES_LARGOS;

export default function PagosUnificados({ clienteKey = null, extra = null }) {
  const perfil = usePerfil();
  const { theme } = useTheme();
  const rootRef = useRef(null);
  const hoy = hoyISO();
  const [anio, setAnio] = useState(Number(hoy.slice(0, 4)));
  const [mes, setMes] = useState(Number(hoy.slice(5, 7)));
  const [cliente, setCliente] = useState(clienteKey || null);   // un cliente a la vez (diseño B)
  const [seccion, setSeccion] = useState('hoja');             // sección secundaria visible
  const [filtroEtapa, setFiltroEtapa] = useState(null);
  const [filtroTipo, setFiltroTipo] = useState(null);
  const [filtroOrigen, setFiltroOrigen] = useState(null);
  const [soloVencidos, setSoloVencidos] = useState(false);
  const [expandido, setExpandido] = useState(null);
  const [formManual, setFormManual] = useState(false);
  const elegirTipoPago = (t) => { setTipoPago(t); const conSku = TIPOS_CON_SKU.includes(t); setFormApoyo(conSku); setFormManual(!conSku); };
  const [tipoPago, setTipoPago] = useState('proteccion_precio');   // «＋ Pago» único (5.0.92): el tipo decide qué formulario se ve
  const [formApoyo, setFormApoyo] = useState(false);       // ＋ Apoyo por producto (2026-09-24)
  const [apoyoSkuInicial, setApoyoSkuInicial] = useState(null); // desde Sell Out › drill del SKU › «Registrar apoyo» (2026-09-29)
  const [apoyoPrefill, setApoyoPrefill] = useState(null);       // desde la sección Apoyos (convenio): { sku, apoyo_pz, piezas } (2026-10-01)
  useEffect(() => {
    if (extra?.apoyoSku) { setApoyoSkuInicial(extra.apoyoSku); setTipoPago('apoyo_producto'); setFormApoyo(true); }
  }, [extra]);
  const [registrando, setRegistrando] = useState(null);
  const [correoLoteTxt, setCorreoLoteTxt] = useState(null);
  // v5 (2026-12-22): una sola tabla del año, de los tres clientes o de uno.
  const [todos, setTodos] = useState(!clienteKey);
  const [q, setQ] = useState('');
  const [verPagados, setVerPagados] = useState(false);
  const [verFiltros, setVerFiltros] = useState(false);
  const hojas = useHojasControl();

  useEffect(() => { if (clienteKey) { setCliente(clienteKey); setTodos(false); } }, [clienteKey]);

  const d = useDatosPagos({ perfil, anio, mes });
  const visibles = d.visibles;
  const per = M.periodoMes(anio, mes);

  const puedeEditar = (c) => puedeEditarPagos(perfil, c);

  const esDelMes = (p) => {
    const f = p.fecha_programada || p.fecha_compromiso;
    if (!f) return p.periodo === per;
    return String(f).slice(0, 7) === per;
  };
  const delMesTodos = useMemo(() => d.pagos.filter(esDelMes), [d.pagos, per]);

  // ── Mini resumen de las tres cuentas (y selector) ──
  const cuentas = useMemo(() => visibles.map((k) => {
    const mios = delMesTodos.filter((p) => p.cliente === k);
    const vivos = mios.filter((p) => p.estado !== 'cancelado');
    const fondo = (d.fondos || []).filter((f) => f.cliente === k && f.activo !== false).reduce((s, f) => s + (Number(f.saldo) || 0), 0);
    return {
      key: k,
      comprometido: vivos.reduce((s, p) => s + (Number(p.monto) || 0), 0),
      n: vivos.length,
      porSolicitar: mios.filter((p) => p.estado === 'calculado' && Number(p.monto) > 0).length,
      porAutorizar: mios.filter((p) => p.estado === 'solicitado').length,
      vencidos: mios.filter((p) => estaVencido(p, hoy)).length,
      vencen: mios.filter((p) => venceEn(p, 7, hoy) || estaVencido(p, hoy)).length,
      pagado: mios.filter((p) => p.estado === 'pagado').reduce((s, p) => s + (Number(p.monto) || 0), 0),
      fondo,
    };
  }), [visibles.join(','), delMesTodos, d.fondos, hoy]);

  // Cliente inicial: el que trae algo por solicitar; si no, el primero.
  useEffect(() => {
    if (cliente && visibles.includes(cliente)) return;
    if (!visibles.length) return;
    const conPendiente = cuentas.find((c) => c.porSolicitar > 0 || c.vencidos > 0);
    setCliente(conPendiente?.key || visibles[0]);
  }, [visibles.join(','), cuentas, cliente]);

  const clienteSel = cliente && visibles.includes(cliente) ? cliente : visibles[0];
  const clientesFiltro = clienteSel ? [clienteSel] : [];
  const puedeAlgo = clienteSel ? puedeEditar(clienteSel) : false;

  // ── Pagos del mes del cliente elegido ──
  const delMes = useMemo(() => delMesTodos.filter((p) => p.cliente === clienteSel), [delMesTodos, clienteSel]);

  const flujo = useMemo(() => resumenFlujo(delMes), [delMes]);

  const filtrados = useMemo(() => delMes.filter((p) => {
    if (filtroEtapa && p.estado !== filtroEtapa) return false;
    if (filtroTipo && p.tipo !== filtroTipo) return false;
    if (filtroOrigen && p.origen !== filtroOrigen) return false;
    if (soloVencidos && !estaVencido(p, hoy)) return false;
    return true;
  }), [delMes, filtroEtapa, filtroTipo, filtroOrigen, soloVencidos, hoy]);

  // Los returns tempranos van DESPUÉS de todos los hooks (regla de hooks de React).
  if (visibles.length === 0) return <SinAcceso motivo="No tienes acceso a Pagos de ningún cliente." />;
  if (d.cargando) return <Cargando silueta={SIL_PAGOS} label="Cargando Pagos…" />;

  // ── Cifras del hero ──
  const comprometido = delMes.filter((p) => p.estado !== 'cancelado').reduce((s, p) => s + (Number(p.monto) || 0), 0);
  const auto = delMes.filter((p) => p.origen === 'auto' && p.estado !== 'cancelado').reduce((s, p) => s + (Number(p.monto) || 0), 0);
  const pagadoMes = delMes.filter((p) => p.estado === 'pagado');
  const pagado = pagadoMes.reduce((s, p) => s + (Number(p.monto) || 0), 0);
  const vencen = delMes.filter((p) => venceEn(p, 7, hoy) || estaVencido(p, hoy));
  const vencenMonto = vencen.reduce((s, p) => s + (Number(p.monto) || 0), 0);
  // ── v5 · el año de los clientes elegidos ──
  const anioDe = (p) => String(p.fecha_pago_real || p.fecha_programada || p.fecha_compromiso || p.periodo || p.created_at || '').slice(0, 4);
  const enVista = (c) => (todos ? visibles.includes(c) : c === clienteSel);
  const delAnio = d.pagos.filter((p) => anioDe(p) === String(anio) && p.estado !== 'cancelado' && enVista(p.cliente));
  const suma = (l) => l.reduce((t, p) => t + (Number(p.monto) || 0), 0);
  const abiertosAnio = delAnio.filter(estaAbierto);
  const pagadosAnio = delAnio.filter((p) => p.estado === 'pagado');
  const fechaOrden = (p) => String(p.fecha_pago_real || p.fecha_programada || p.fecha_compromiso || '');
  const qn = q.trim().toLowerCase();
  const lista = (verPagados ? pagadosAnio : abiertosAnio)
    .filter((p) => (!filtroTipo || p.tipo === filtroTipo) && (!qn || `${p.concepto || ''} ${p.folio || ''} ${CLIENTE_LABEL[p.cliente] || ''}`.toLowerCase().includes(qn)))
    .sort((a, b) => (verPagados ? fechaOrden(b).localeCompare(fechaOrden(a)) : fechaOrden(a).localeCompare(fechaOrden(b))));
  const hojasAnio = (hojas.data || []).filter((h) => h.anio === anio && enVista(h.cliente)).map((h) => ({ c: h.cliente, r: resumenHoja(h.datos) }));
  const saldoFondos = hojasAnio.length ? hojasAnio.reduce((t, h) => t + h.r.saldo, 0) : null;
  const hojaSel = !todos ? hojasAnio[0]?.r : null;
  const semana = abiertosAnio.filter((p) => venceEn(p, 7, hoy) || estaVencido(p, hoy));
  const porEstado = (e) => abiertosAnio.filter((p) => p.estado === e);
  const tiposAnio = Object.keys(TIPO_META).filter((t) => delAnio.some((p) => p.tipo === t));
  const quien = todos ? 'clientes' : (CLIENTE_LABEL[clienteSel] || clienteSel);
  const porSolicitar = abiertosAnio.filter((p) => p.estado === 'calculado' && Number(p.monto) > 0);
  const porAutorizar = delMes.filter((p) => p.estado === 'solicitado');
  const sinFolio = delMes.filter((p) => p.estado === 'autorizado');
  const pctAuto = comprometido > 0 ? Math.round((auto / comprometido) * 100) : 0;

  const nombreSel = CLIENTE_LABEL[clienteSel] || clienteSel;
  const fondoSel = cuentas.find((c) => c.key === clienteSel)?.fondo ?? null;
  const frase = `${nombreSel} lleva ${mxnCorto(comprometido)} comprometidos en ${MESES[mes - 1].toLowerCase()}${porSolicitar.length ? ` y ${porSolicitar.length} pago(s) esperan tu correo` : ''}`;
  const totalTres = {
    comprometido: cuentas.reduce((s, c) => s + c.comprometido, 0),
    porSolicitar: cuentas.reduce((s, c) => s + c.porSolicitar, 0),
    porAutorizar: cuentas.reduce((s, c) => s + c.porAutorizar, 0),
    vencen: cuentas.reduce((s, c) => s + c.vencen, 0),
    pagado: cuentas.reduce((s, c) => s + c.pagado, 0),
    fondo: cuentas.reduce((s, c) => s + c.fondo, 0),
  };
  const sub = [
    porSolicitar.length ? `${porSolicitar.length} por solicitar` : null,
    porAutorizar.length ? `${porAutorizar.length} esperan autorización` : null,
    sinFolio.length ? `${sinFolio.length} autorizado(s) sin folio` : null,
    vencen.length ? `${vencen.length} vence(n) en 7 días` : null,
  ].filter(Boolean).join(' · ') || 'Nada pendiente este mes.';

  // ── Acciones ──
  const recargarTras = async (fn, msgOk) => {
    try { const r = await fn(); await d.recargar(); if (msgOk) toast.ok(typeof msgOk === 'function' ? msgOk(r) : msgOk); return r; }
    catch (e) { toast.error(e.message || String(e)); }
  };

  const accion = ({ pago, hacia, extra, nota }) =>
    recargarTras(() => cambiarEstado({ pago, hacia, perfil, extra, nota }), `${ESTADO_META[hacia]?.label || hacia}`);

  const crearDesdePropuesta = (propuesta) =>
    recargarTras(() => guardarPropuestas({ propuestas: [propuesta], perfil }), 'Pago creado en estado calculado');

  const solicitarCalculados = async () => {
    const lote = porSolicitar;
    if (lote.length === 0) { toast.error('No hay pagos calculados por solicitar.'); return; }
    const reglaDest = reglaDe(d.reglas, '_global', 'destinatarios');
    const c = correoLote({ pagos: lote, perfil, reglaDestinatarios: reglaDest });
    setCorreoLoteTxt(c);
    try { await navigator.clipboard.writeText(c.texto); toast.ok('Correo del lote copiado'); } catch { /* se muestra abajo */ }
    await recargarTras(async () => {
      for (const p of lote) await cambiarEstado({ pago: p, hacia: 'solicitado', perfil, nota: `Lote: ${c.asunto}` });
    }, `${lote.length} pago(s) marcados como solicitados`);
  };

  // Lote a finanzas: si hay autorizados/con folio se exportan ésos; si no, todo el mes.
  const exportarLote = () => {
    const autorizados = abiertosAnio.filter((p) => ['autorizado', 'folio'].includes(p.estado));
    const usar = autorizados.length ? autorizados : delAnio;
    const filas = usar.map((p) => ({
      cliente: CLIENTE_LABEL[p.cliente] || p.cliente,
      concepto: p.concepto,
      tipo: TIPO_META[p.tipo]?.label || p.tipo,
      origen: p.origen === 'auto' ? 'Automático' : 'Manual',
      periodo: p.periodo || '',
      monto: Number(p.monto) || 0,
      etapa: ESTADO_META[p.estado]?.label || p.estado,
      folio: p.folio || '',
      fecha: p.fecha_programada || '',
      nc: p.nc_folio || '',
      factura: p.nc_factura || '',
    }));
    const columnas = [
      { key: 'cliente', label: 'Cliente' },
      { key: 'concepto', label: 'Concepto' },
      { key: 'tipo', label: 'Tipo' },
      { key: 'origen', label: 'Origen' },
      { key: 'periodo', label: 'Periodo' },
      { key: 'monto', label: 'Monto', tipo: 'moneda' },
      { key: 'etapa', label: 'Etapa' },
      { key: 'folio', label: 'Folio' },
      { key: 'fecha', label: 'Fecha de pago' },
      { key: 'nc', label: 'Nota de crédito' },
      { key: 'factura', label: 'Factura aplicada' },
    ];
    return {
      titulo: `Pagos · ${quien} · ${anio}`,
      hojas: [{
        nombre: autorizados.length ? 'Lote a finanzas' : `Pagos ${anio}`,
        subtitulo: autorizados.length ? 'Autorizados y con folio' : 'Todos los pagos del año',
        columnas, filas,
        totales: { monto: filas.reduce((s, f) => s + f.monto, 0) },
      }],
    };
  };

  const columnas = [
    { key: 'concepto', label: 'Pago', align: 'left', render: (p) => (
      <span style={{ display: 'inline-flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: TYPO.fontText, fontSize: 11.5 }}>{p.concepto}</span>
        {p.periodo && <span style={{ fontSize: 9.5, color: theme.textMuted, ...MONO }}>{p.periodo}</span>}
      </span>
    ) },
    { key: 'cliente', label: 'Cliente', align: 'left', width: 110, render: (p) => <ClientePill clienteKey={p.cliente} /> },
    { key: 'tipo', label: 'Tipo', align: 'left', width: 150, render: (p) => <TipoPill tipo={p.tipo} origen={p.origen} /> },
    { key: 'monto', label: 'Monto', width: 100, render: (p) => <span style={MONO}>{mxn(p.monto)}</span> },
    { key: 'base', label: 'Base', align: 'left', render: (p) => p.detalle?.kind === 'apoyo_producto' ? (
      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 10.5, color: theme.textMuted }}>{(p.detalle.productos || []).length} producto{(p.detalle.productos || []).length === 1 ? '' : 's'} · {(p.detalle.piezas || 0).toLocaleString('es-MX')} pz<PillCuadre cuadre={cuadreCon(p.detalle.total, p.detalle.bonificacion)} bonificacion={p.detalle.bonificacion} /></span>
    ) : (
      <span style={{ fontSize: 10.5, color: theme.textMuted }}>
        {p.detalle?.base != null ? `${mxnCorto(p.detalle.base)}${p.detalle?.pct ? ` × ${(p.detalle.pct * 100).toFixed(2)} %` : ''}` : (p.origen === 'manual' ? 'captura manual' : '—')}
      </span>
    ) },
    { key: 'estado', label: 'Flujo', align: 'left', width: 150, render: (p) => <FlujoBarras estado={p.estado} /> },
    { key: 'fecha_programada', label: 'Fecha pago', align: 'left', width: 96, render: (p) => {
      const f = p.fecha_programada || p.fecha_compromiso;
      if (!f) return <span style={{ color: theme.textMuted }}>—</span>;
      const dias = diasParaPago(p, hoy);
      const alerta = estaAbierto(p) && dias !== null && dias < 0;
      return <span style={{ ...MONO, fontSize: 11, color: alerta ? theme.red : theme.text }}>{String(f).slice(5, 10).replace('-', '/')}{alerta ? ` · ${Math.abs(dias)}d` : ''}</span>;
    } },
    { key: 'folio', label: 'Folio', align: 'left', width: 110, render: (p) => <span style={{ ...MONO, fontSize: 11, color: p.folio ? theme.text : theme.textMuted }}>{p.folio || '—'}</span> },
    { key: 'acc', label: '', align: 'right', width: 120, render: (p) => {
      const meta = ESTADO_META[p.estado];
      if (!meta?.accion || !puedeEditar(p.cliente)) return null;
      return <Boton onClick={(e) => { e?.stopPropagation?.(); setExpandido(p.id); }}>{meta.accion}</Boton>;
    } },
  ];

  const conteoTipo = (t) => delMes.filter((p) => p.tipo === t).length;
  const reglaDest = reglaDe(d.reglas, '_global', 'destinatarios');
  const SECCIONES = [
    { id: 'hoja', label: 'Hoja de control' },
    { id: 'calendario', label: 'Calendario' },
    { id: 'calculo', label: 'Cálculo' },
    { id: 'apoyos', label: 'Apoyos' },
    { id: 'marketing', label: 'Marketing' },
    { id: 'fondo', label: 'Fondo' },
    { id: 'reglas', label: 'Reglas' },
  ];

  return (
    <Recuadro>
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-stagger>
      {/* Controles: de quién y qué año (suben a la cabecera común) */}
      <ControlesCabecera>
        {visibles.length > 1 && (
          <Segmented size="sm" value={todos ? 'todos' : clienteSel}
            onChange={(v) => { setExpandido(null); if (v === 'todos') setTodos(true); else { setTodos(false); setCliente(v); } }}
            options={[{ id: 'todos', label: 'Todos' }, ...visibles.map((k) => ({ id: k, label: CLIENTE_LABEL[k] || k }))]} />
        )}
        <Segmented size="sm" value={String(anio)} onChange={(v) => setAnio(Number(v))}
          options={[Number(hoy.slice(0, 4)) - 1, Number(hoy.slice(0, 4))].map((a) => ({ id: String(a), label: String(a) }))} />
      </ControlesCabecera>
      <AccionesCabecera>
        {puedeAlgo && <Boton icon={Plus} primario onClick={() => elegirTipoPago('proteccion_precio')} title="Protección de precios o apoyo con detalle por SKU, o un pago de sólo concepto y monto">Pago</Boton>}
        <ExportMenu titulo={`Pagos · ${quien} · ${anio}`} excel={exportarLote} pdf={{ ref: rootRef }} />
      </AccionesCabecera>

      {/* 1 · Cifras */}
      <Cifras cifras={[
        { pro: true, eti: `por pagar a ${quien}`, v: <Monto v={suma(abiertosAnio)} />,
          sub: abiertosAnio.length ? `${abiertosAnio.length} pago${abiertosAnio.length === 1 ? '' : 's'}${todos ? ` · ${visibles.map((k) => `${CLIENTE_LABEL[k]} ${abiertosAnio.filter((p) => p.cliente === k).length}`).join(' · ')}` : ''}` : 'nada pendiente',
          nota: <>Calculado <Monto v={suma(porEstado('calculado'))} chico /> · Solicitado <Monto v={suma(porEstado('solicitado'))} chico /> · Autorizado <Monto v={suma([...porEstado('autorizado'), ...porEstado('folio')])} chico /></>,
          extra: <span style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {puedeAlgo && porSolicitar.length > 0 && <Boton icon={Send} onClick={solicitarCalculados}>Solicitar los calculados ({porSolicitar.length})</Boton>}
            <FrescuraPill pantalla="pagos" clienteKey={clienteSel} inverso />
            {!DB_CONFIGURED && <Pill tone="orange" size="xs">Solo lectura</Pill>}
          </span> },
        { eti: `pagado en ${anio}`, v: <Monto v={suma(pagadosAnio)} />, sub: `${pagadosAnio.length} pago${pagadosAnio.length === 1 ? '' : 's'}`,
          nota: tiposAnio.map((t) => ({ t, m: suma(pagadosAnio.filter((p) => p.tipo === t)) })).filter((x) => x.m > 0).sort((a, b) => b.m - a.m).slice(0, 3).map((x) => `${TIPO_META[x.t].label.toLowerCase()} ${Math.round((x.m / (suma(pagadosAnio) || 1)) * 100)}%`).join(' · ') || undefined },
        saldoFondos != null && { eti: 'saldo de fondos', v: <Monto v={saldoFondos} />, color: saldoFondos < 0 ? theme.red : undefined,
          sub: todos ? hojasAnio.map((h) => `${CLIENTE_LABEL[h.c]} ${mxnCorto(h.r.saldo)}`).join(' · ') : 'el de tu hoja de control' },
        { eti: 'esta semana', v: String(semana.length), chico: semana.length === 1 ? 'pago' : 'pagos', color: semana.some((p) => estaVencido(p, hoy)) ? theme.red : undefined,
          sub: semana.length ? <><Monto v={suma(semana)} chico />{semana.some((p) => estaVencido(p, hoy)) ? ` · ${semana.filter((p) => estaVencido(p, hoy)).length} vencido(s)` : ''}</> : 'sin pagos con fecha' },
      ]} />

      {/* 2 · Pagos y eventos del año: una sola tabla */}
      <Panel titulo={`Pagos y eventos de ${anio}`} meta={`${todos ? 'los tres clientes' : quien} · clic en una fila abre el cálculo, la evidencia y el flujo`}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar evento o folio…" aria-label="Buscar evento o folio"
            style={{ flex: '1 1 220px', maxWidth: 320, height: 30, border: 0, outline: 0, borderRadius: 999, padding: '0 14px', background: RELLENO, color: theme.text, fontFamily: TYPO.fontText, fontSize: 12 }} />
          <Boton onClick={() => setVerFiltros((v) => !v)} style={filtroTipo ? { color: theme.accent } : undefined}>{filtroTipo ? `Filtros · ${TIPO_META[filtroTipo]?.label}` : 'Filtros'}</Boton>
          <span style={{ flex: 1 }} />
          <Segmented size="sm" value={verPagados ? 'pag' : 'ab'} onChange={(v) => { setVerPagados(v === 'pag'); setExpandido(null); }}
            options={[{ id: 'ab', label: `Abiertos ${abiertosAnio.length}` }, { id: 'pag', label: `Pagados ${pagadosAnio.length}` }]} />
        </div>
        {verFiltros && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <FiltroPill activo={!filtroTipo} onClick={() => setFiltroTipo(null)}>Todos</FiltroPill>
            {tiposAnio.map((t) => <FiltroPill key={t} activo={filtroTipo === t} onClick={() => setFiltroTipo(filtroTipo === t ? null : t)} n={delAnio.filter((p) => p.tipo === t).length}>{TIPO_META[t].label}</FiltroPill>)}
          </div>
        )}
        <TablaCompacta
          columnas={columnas.filter((c) => (todos || c.key !== 'cliente') && (verPagados ? c.key !== 'acc' : c.key !== 'folio'))} filas={lista} rowKey={(p) => p.id}
          onRowClick={(p) => setExpandido(expandido === p.id ? null : p.id)}
          expandidoKey={expandido}
          renderExpandido={(p) => (
            <DrillPago
              pago={p} perfil={perfil} puedeEditar={puedeEditar(p.cliente)} reglaDestinatarios={reglaDest}
              onAccion={accion}
              onRegistrarPago={(pg) => setRegistrando(pg)}
              onBorrar={(pg) => { if (window.confirm(`¿Borrar "${pg.concepto}"?`)) recargarTras(() => borrarPago({ pago: pg }), 'Pago borrado'); }}
            />
          )}
          vacio={verPagados ? `Sin pagos pagados en ${anio}.` : 'Nada por pagar.'}
        />
        {correoLoteTxt && (
          <div style={{ marginTop: 8, background: RELLENO, borderRadius: 16, padding: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 11.5, fontWeight: 600 }}>Correo del lote</span>
              <span style={{ display: 'inline-flex', gap: 6 }}>
                <Boton icon={Mail} onClick={async () => { try { await navigator.clipboard.writeText(correoLoteTxt.texto); toast.ok('Copiado'); } catch { toast.error('Copia el texto a mano'); } }}>Copiar</Boton>
                <Boton onClick={() => setCorreoLoteTxt(null)}>Cerrar</Boton>
              </span>
            </div>
            <pre className="caja-alta" style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 11, lineHeight: 1.5, ...MONO, maxHeight: 300, overflowY: 'auto' }}>{correoLoteTxt.texto}</pre>
          </div>
        )}
      </Panel>

      {/* 4 · Secundario · una sección a la vez */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '2px 2px 0' }}>
        <Segmented size="sm" options={SECCIONES} value={seccion} onChange={setSeccion} />
        <span style={{ fontSize: 10.5, color: theme.textMuted }}>de {nombreSel}</span>
      </div>

      {seccion === 'hoja' && <PanelHojaControl embebido cliente={clienteSel} onCliente={(c) => { if (visibles.includes(c)) { setCliente(c); setTodos(false); } }} />}
      {seccion === 'calendario' && (
        <Calendario pagos={delMes} anio={anio} mes={mes} hoyISO={hoy} onMes={(a, m) => { setAnio(a); setMes(m); }}
          onPago={(p) => { setVerPagados(p.estado === 'pagado'); setExpandido(p.id); }} />
      )}
      {seccion === 'calculo' && (
        <PanelCalculo
          clientes={clientesFiltro} reglas={d.reglas} datosMotor={d.datosMotor}
          anio={anio} mes={mes} dinamica={d.dinamica} pagos={d.pagos}
          puedeEditar={puedeEditar}
          onCrearPago={crearDesdePropuesta}
          onGuardarDinamica={(x) => recargarTras(() => guardarDinamica({ ...x, perfil }), 'Meta y premios guardados')}
        />
      )}

      {seccion === 'apoyos' && (
        <PanelApoyosConvenio clienteKey={clienteSel} nombre={nombreSel} puedeEditar={puedeAlgo}
          onRegistrar={(pre) => { setApoyoPrefill(pre); setApoyoSkuInicial(pre.sku); setTipoPago('apoyo_producto'); setFormApoyo(true); }} />
      )}

      {seccion === 'marketing' && (
        <PanelMarketing
          actividades={d.actividades} clientes={clientesFiltro} anio={anio} mes={mes}
          fondos={d.fondos} pagos={d.pagos} puedeEditar={puedeEditar}
          onCambio={d.recargar} onCrearPago={crearDesdePropuesta} abiertoInicial
        />
      )}

      {seccion === 'fondo' && (
        <PanelFondos
          fondos={d.fondos} movimientos={d.movFondos} clientes={clientesFiltro} puedeEditar={puedeEditar}
          onMovimiento={(x) => recargarTras(() => movimientoFondo({ ...x, perfil }), 'Movimiento registrado')}
        />
      )}

      {seccion === 'reglas' && (
        <PanelReglas
          clientes={clientesFiltro} reglas={d.reglas} puedeEditar={puedeEditar} abiertoInicial
          onGuardar={(x) => recargarTras(() => guardarRegla({ ...x, perfil }), null)}
        />
      )}


      <FormPagoManual
        abierto={formManual} onCerrar={() => setFormManual(false)} tipo={tipoPago} onTipo={elegirTipoPago}
        clientes={visibles.filter(puedeEditar)} clienteInicial={clienteSel}
        anio={anio} mes={mes}
        onGuardar={(datos) => recargarTras(() => crearPagoManual({ datos, perfil }), 'Pago creado')}
      />

      <FormApoyoProducto
        abierto={formApoyo} onCerrar={() => { setFormApoyo(false); setApoyoSkuInicial(null); setApoyoPrefill(null); }} skuInicial={apoyoSkuInicial} prefill={apoyoPrefill} tipo={TIPOS_CON_SKU.includes(tipoPago) ? tipoPago : 'apoyo_producto'} onTipo={elegirTipoPago}
        clientes={visibles.filter(puedeEditar)} clienteInicial={clienteSel} anio={anio} mes={mes} pagos={d.pagos || []}
        onGuardar={(datos) => recargarTras(() => crearPagoManual({ datos, perfil }), 'Pago creado')}
      />

      <HojaRegistrarPago
        pago={registrando} abierto={!!registrando} onCerrar={() => setRegistrando(null)}
        onGuardar={({ pago, extra }) => recargarTras(() => cambiarEstado({ pago, hacia: 'pagado', perfil, extra, nota: `NC ${extra.nc_folio}` }), 'Pago registrado')}
      />
    </div>
    </Recuadro>
  );
}

function HistorialPagados({ pagos, clientes, abiertoInicial = false }) {
  const { theme } = useTheme();
  const filas = useMemo(() => pagos
    .filter((p) => p.estado === 'pagado' && clientes.includes(p.cliente))
    .sort((a, b) => String(b.pagado_at || b.fecha_pago_real || '').localeCompare(String(a.pagado_at || a.fecha_pago_real || ''))),
    [pagos, clientes.join(',')]);
  const total = filas.reduce((s, p) => s + (Number(p.monto) || 0), 0);
  return (
    <Panel titulo="Historial de pagados" plegable abiertoInicial={abiertoInicial} meta={`${filas.length} pagos · ${mxn(total)}`}>
      <TablaCompacta
        dense maxHeight={420}
        columnas={[
          { key: 'fecha', label: 'Pagado', align: 'left', width: 92, render: (p) => String(p.pagado_at || p.fecha_pago_real || '').slice(0, 10) || '—' },
          { key: 'cliente', label: 'Cliente', align: 'left', width: 104, render: (p) => <ClientePill clienteKey={p.cliente} /> },
          { key: 'concepto', label: 'Concepto', align: 'left' },
          { key: 'tipo', label: 'Tipo', align: 'left', width: 110, render: (p) => <Pill tone={TIPO_META[p.tipo]?.tone || 'gray'} size="xs">{TIPO_META[p.tipo]?.label || p.tipo}</Pill> },
          { key: 'nc', label: 'Nota de crédito', align: 'left', width: 150, render: (p) => p.nc_folio ? `${p.nc_folio}${p.nc_factura ? ` → ${p.nc_factura}` : ''}` : (p.folio || '—') },
          { key: 'monto', label: 'Monto', width: 100, sum: true, render: (p) => <span style={MONO}>{mxn(p.monto)}</span> },
        ]}
        filas={filas} rowKey={(p) => p.id}
        vacio="Todavía no hay pagos registrados como pagados."
      />
    </Panel>
  );
}
