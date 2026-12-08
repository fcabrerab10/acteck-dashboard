// Acteck PCs · formulario de una cotización (alta y edición), pintado en línea dentro de la lista. Arriba qué se pidió y para quién; en medio lo que contestó
// DECME (con IVA) y el margen; abajo el precio que se regresa al cliente (sin IVA) con su texto para copiar.
import React, { useMemo, useState } from 'react';
import { Trash2, Copy, Send, X } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Boton, Pill, Segmented, toast } from '../../../components/kit';
import { money, int, fechaCorta, hoyISO } from '../../../lib/format.js';
import { Campo, Entrada, AreaTexto, Selector } from '../proyectos/campos';
import CampoNumero from '../propuestas/CampoNumero';
import { CARACTERISTICAS, IVA, VIGENCIA_DIAS, etapaCot, numerosCot, vigenciaCot, leerCaracteristicas, estimar, textoCliente } from './cotizaciones.js';
import { guardarCotizacion, eliminarCotizacion } from './datos';

const VACIO = { folio: '', fecha: '', vigencia_dias: VIGENCIA_DIAS, cliente: '', vendedor: '', descripcion: '', equipos: null, precio_decme_iva: null, licencia_iva: null, margen_pct: 0, estado: 'solicitada', oc: '', fabricacion: '', guia: '', notas: '', sku_modelo: '' };
const ESCALERA = [5, 8, 10, 12, 15, 18, 20, 25];
const ESTADOS = [{ id: 'abierta', label: 'Abierta' }, { id: 'enviada', label: 'Propuesta enviada' }, { id: 'ganada', label: 'Ganada' }, { id: 'perdida', label: 'Perdida' }];

export default function HojaCotizacion({ cotizacion, armado, datos, sensible, perfil, onClose }) {
  const { theme } = useTheme();
  const nuevo = !cotizacion;
  const [c, setC] = useState(() => (cotizacion ? Object.fromEntries(Object.keys(VACIO).map((k) => [k, cotizacion[k] ?? VACIO[k]])) : { ...VACIO, fecha: hoyISO() }));
  const [car, setCar] = useState(() => ({ ...(cotizacion ? cotizacion.car || cotizacion.caracteristicas : {}) }));
  const [ocupado, setOcupado] = useState(false);
  const set = (k) => (v) => setC((x) => ({ ...x, [k]: v }));
  const hoy = hoyISO();
  const n = numerosCot(c);
  const vig = vigenciaCot(c, hoy);
  const est = useMemo(() => (c.precio_decme_iva == null ? estimar(car, armado.obs, armado.deducidos) : null), [car, c.precio_decme_iva, armado]);
  const historial = useMemo(() => (cotizacion ? (datos.cotPrecios || []).filter((h) => h.cotizacion_id === cotizacion.id) : []), [datos.cotPrecios, cotizacion]);
  const clientes = useMemo(() => Array.from(new Set([...(datos.cotizaciones || []).map((x) => x.cliente), ...(datos.ordenes || []).map((o) => o.cliente)].filter(Boolean))).sort(), [datos]);
  const opcModelos = [{ id: '', label: 'A la medida (sin clave)' }, ...datos.modelos.map((m) => ({ id: m.sku, label: `${m.sku} · ${[m.procesador, m.memoria, m.almacenamiento].filter(Boolean).join(' · ')}` }))];

  const elegirModelo = (sku) => { set('sku_modelo')(sku); if (sku && armado.modelos[sku]) setCar((x) => ({ ...armado.modelos[sku], ...Object.fromEntries(Object.entries(x).filter(([, v]) => String(v || '').trim())) })); };
  // Lo escrito en la descripción llena las características que sigan vacías (nunca pisa lo capturado).
  const leerDescripcion = () => { const l = leerCaracteristicas(c.descripcion); setCar((x) => ({ ...l, ...Object.fromEntries(Object.entries(x).filter(([, v]) => String(v || '').trim())) })); };
  const estadoVisible = c.estado === 'ganada' || c.estado === 'perdida' || c.estado === 'enviada' ? c.estado : 'abierta';
  const cambiarEstado = (v) => set('estado')(v === 'abierta' ? (c.precio_decme_iva == null ? 'solicitada' : 'cotizada') : v);
  // Sin margen el precio sería el costo: la propuesta sólo se arma con el margen puesto.
  const texto = n.margen > 0 ? textoCliente({ ...c, caracteristicas: car }, hoy) : '';

  const guardar = async (extra = {}) => {
    if (!String(c.descripcion).trim()) { toast.error('Falta describir qué se pidió'); return; }
    setOcupado(true);
    try {
      const estado = extra.estado || (c.estado === 'solicitada' && c.precio_decme_iva != null ? 'cotizada' : c.estado === 'cotizada' && c.precio_decme_iva == null ? 'solicitada' : c.estado);
      await guardarCotizacion({ ...(cotizacion ? { id: cotizacion.id } : {}), ...c, ...extra, estado, caracteristicas: car, descripcion: String(c.descripcion).trim(), cliente: String(c.cliente || '').trim() }, cotizacion, perfil);
      toast.ok(extra.estado === 'enviada' ? 'Marcada como enviada' : nuevo ? 'Cotización registrada' : 'Cotización guardada');
      onClose();
    } catch (e) { toast.error(`No se guardó: ${e.message}`); } finally { setOcupado(false); }
  };
  const borrar = async () => {
    if (!window.confirm('¿Eliminar esta cotización? No se puede deshacer.')) return;
    setOcupado(true);
    try { await eliminarCotizacion(cotizacion.id); toast.ok('Cotización eliminada'); onClose(); } catch (e) { toast.error(e.message); } finally { setOcupado(false); }
  };
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); toast.ok('Texto copiado'); } catch { toast.error('No se pudo copiar'); } };

  const h3 = { fontFamily: TYPO.fontDisplay, fontSize: 12.5, fontWeight: 600, color: theme.text, margin: '18px 4px 8px' };
  const g2 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, padding: '0 4px' };
  const alto = { height: 40, fontSize: 14 };
  const caja = { margin: '12px 4px 0', background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 14, padding: '10px 12px' };
  const ren = { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '5px 0', fontSize: 12.5, color: theme.text, fontVariantNumeric: 'tabular-nums' };

  // Se edita EN la lista (debajo del renglón), no en una tarjeta lateral: Fernando, 2026-12-08.
  return (
    <div style={{ padding: '12px 10px 16px', fontFamily: TYPO.fontText, textAlign: 'left', maxWidth: 980 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '0 4px 10px' }}>
        <div><div style={{ fontFamily: TYPO.fontDisplay, fontSize: 15, fontWeight: 600, color: theme.text }}>{nuevo ? 'Nueva cotización' : `Editar cotización ${c.folio || ''}`.trim()}</div><div style={{ fontSize: 11.5, color: theme.textMuted }}>{nuevo ? 'Lo que el cliente pidió y se le solicita a DECME' : vig.texto}</div></div>
        <Boton size="md" icon={X} onClick={onClose}>Cerrar</Boton>
      </div>
      <div style={g2}>
        <Campo label="Cliente"><Entrada valor={c.cliente} onChange={set('cliente')} placeholder="CVA, CT, PCH…" style={alto} /></Campo>
        <Campo label="Folio (número de cotización)"><Entrada valor={c.folio} onChange={set('folio')} style={alto} /></Campo>
        <Campo label="Fecha"><Entrada tipo="date" valor={c.fecha} onChange={set('fecha')} style={alto} /></Campo>
        <Campo label="Piezas"><CampoNumero value={c.equipos} onChange={set('equipos')} ancho="100%" alto={40} /></Campo>
        <Campo label="Vendedor"><Entrada valor={c.vendedor} onChange={set('vendedor')} style={alto} /></Campo>
      </div>
      {!!clientes.length && !c.cliente && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '8px 4px 0' }}>{clientes.map((x) => <Pill key={x} tone="blue" onClick={() => set('cliente')(x)} style={{ padding: '6px 12px' }}>{x}</Pill>)}</div>
      )}

      <div style={h3}>Qué se pidió</div>
      <div style={{ padding: '0 4px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Campo label="Modelo de lista"><Selector valor={c.sku_modelo} onChange={elegirModelo} opciones={opcModelos} style={alto} /></Campo>
        <Campo label="Descripción" hint="Tal como se pidió. Al pasar a las características se llenan las que falten."><AreaTexto valor={c.descripcion} onChange={set('descripcion')} filas={3} placeholder="Ryzen 5 3400G 16GB DDR4 SSD 500GB A520 W11 Home Rex Pro" /></Campo>
      </div>
      <div style={{ ...g2, marginTop: 10 }} onFocus={leerDescripcion}>
        {CARACTERISTICAS.map((k) => (
          <Campo key={k.id} label={k.label}><Entrada valor={car[k.id]} onChange={(v) => setCar((x) => ({ ...x, [k.id]: v }))} style={alto} /></Campo>
        ))}
      </div>
      <div style={{ padding: '6px 4px 0', fontSize: 10.5, color: theme.textMuted }}>Con estas características se deduce cuánto vale cada componente: escríbelas igual entre cotizaciones («16 GB DDR4», «SSD 500 GB»).</div>

      {sensible && (<>
        <div style={h3}>Lo que contestó DECME</div>
        <div style={g2}>
          <Campo label="Precio por equipo · con IVA"><CampoNumero value={c.precio_decme_iva} onChange={(v) => set('precio_decme_iva')(v || null)} decimales={2} ancho="100%" alto={40} placeholder="sin precio" /></Campo>
          <Campo label="Licencia aparte · con IVA"><CampoNumero value={c.licencia_iva} onChange={(v) => set('licencia_iva')(v || null)} decimales={2} ancho="100%" alto={40} placeholder="incluida" /></Campo>
          <Campo label="Vigencia (días)"><CampoNumero value={c.vigencia_dias} onChange={(v) => set('vigencia_dias')(v || VIGENCIA_DIAS)} ancho="100%" alto={40} /></Campo>
          <Campo label="Margen %" hint="sobre el precio"><CampoNumero value={c.margen_pct} onChange={set('margen_pct')} decimales={1} ancho="100%" alto={40} acento /></Campo>
        </div>
        <div style={caja}>
          {n.costo == null ? (
            <div style={{ fontSize: 12.5, color: theme.text }}>
              {est ? <><b>Estimado: {money(est.costo)} de costo sin IVA</b><div style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>{est.base} Confianza {est.confianza}.</div></> : <span style={{ color: theme.textMuted }}>Sin precio de DECME todavía. No hay una configuración comparable para estimarlo.</span>}
            </div>
          ) : (<>
            <div style={ren}><span>Costo sin IVA{n.costoLicencia ? ` (equipo ${money(n.costoEquipo)} + licencia ${money(n.costoLicencia)})` : ''}</span><span>{money(n.costo)}</span></div>
            <div style={ren}><span>Margen {n.margen} %</span><span>{money(n.utilidad)} por equipo</span></div>
            <div style={{ ...ren, borderTop: `1px solid ${theme.border}`, marginTop: 4, paddingTop: 9, fontSize: 14 }}><b>Precio al cliente · sin IVA</b><b>{money(n.precio)}</b></div>
            <div style={{ ...ren, color: theme.textMuted, fontSize: 11.5 }}><span>con IVA {money(n.precio * IVA)}</span><span>{n.equipos ? `${int(n.equipos)} piezas · ${money(n.total)} · utilidad ${money(n.utilidadTotal)}` : 'faltan las piezas'}</span></div>
          </>)}
        </div>
        {n.costo != null && (
          <div style={caja}>
            <div style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 6 }}>Cómo queda el precio sin IVA según el margen · toca uno para ponerlo</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 6 }}>
              {ESCALERA.map((m) => {
                const on = Number(c.margen_pct) === m, precio = n.costo / (1 - m / 100);
                return (
                  <button key={m} type="button" onClick={() => set('margen_pct')(m)} style={{ textAlign: 'left', border: `1px solid ${on ? theme.accent : theme.border}`, borderRadius: 10, padding: '6px 9px', minHeight: 44, cursor: 'pointer', background: on ? `${theme.accent}22` : 'transparent', color: theme.text, fontVariantNumeric: 'tabular-nums' }}>
                    <span style={{ display: 'block', fontSize: 10.5, color: on ? theme.accent : theme.textMuted }}>{m} % · +{money(precio - n.costo)}</span>
                    <b style={{ fontSize: 13 }}>{money(precio)}</b>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {historial.length > 1 && (
          <div style={{ ...caja, fontSize: 12 }}>
            <div style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 4 }}>Precios que ha dado DECME (con IVA)</div>
            {historial.map((h) => <div key={h.id} style={ren}><span>{fechaCorta(h.fecha)}</span><span>{money(h.precio_iva)}{h.licencia_iva ? ` + ${money(h.licencia_iva)}` : ''}</span></div>)}
          </div>
        )}
      </>)}

      {sensible && n.costo != null && !texto && <div style={{ padding: '10px 4px 0', fontSize: 11.5, color: theme.textMuted }}>Pon el margen y aquí queda el texto de la propuesta para el cliente, sin IVA.</div>}
      {!!texto && (<>
        <div style={h3}>Propuesta para el cliente</div>
        <div style={{ ...caja, marginTop: 0, whiteSpace: 'pre-wrap', fontSize: 12.5, color: theme.text, lineHeight: 1.5 }}>{texto}</div>
        <div style={{ display: 'flex', gap: 8, padding: '8px 4px 0', flexWrap: 'wrap' }}>
          <Boton size="md" icon={Copy} onClick={copiar} style={{ height: 40 }}>Copiar texto</Boton>
          {etapaCot(c) === 'cotizada' && <Boton size="md" icon={Send} disabled={ocupado} onClick={() => guardar({ estado: 'enviada', enviada_at: new Date().toISOString() })} style={{ height: 40 }}>Guardar y marcar enviada</Boton>}
        </div>
      </>)}

      <div style={h3}>Seguimiento</div>
      <div style={{ padding: '0 4px 10px', overflowX: 'auto' }}><Segmented size="md" value={estadoVisible} onChange={cambiarEstado} options={ESTADOS} /></div>
      <div style={g2}>
        <Campo label="Orden de compra" hint="con OC la cotización queda ganada"><Entrada valor={c.oc} onChange={set('oc')} style={alto} /></Campo>
        <Campo label="Fabricación"><Entrada valor={c.fabricacion} onChange={set('fabricacion')} style={alto} /></Campo>
        <Campo label="Guía"><Entrada valor={c.guia} onChange={set('guia')} style={alto} /></Campo>
      </div>
      <div style={{ padding: '12px 4px 0' }}><Campo label="Notas"><AreaTexto valor={c.notas} onChange={set('notas')} filas={2} /></Campo></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '18px 4px 0' }}>
        {nuevo ? <span /> : <Boton peligro size="md" icon={Trash2} disabled={ocupado} onClick={borrar} style={{ height: 44 }}>Eliminar</Boton>}
        <Boton primario size="md" disabled={ocupado} onClick={() => guardar()} style={{ height: 44, padding: '0 24px' }}>{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
      </div>
    </div>
  );
}
