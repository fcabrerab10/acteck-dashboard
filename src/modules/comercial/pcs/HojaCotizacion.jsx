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
import { CARACTERISTICAS, FABRICACION, IVA, VIGENCIA_DIAS, etapaCot, numerosCot, vigenciaCot, leerCaracteristicas, estimar, textoCliente } from './cotizaciones.js';
import { guardarCotizacion, eliminarCotizacion } from './datos';

const VACIO = { folio: '', fecha: '', vigencia_dias: VIGENCIA_DIAS, cliente: '', vendedor: '', descripcion: '', equipos: null, precio_decme_iva: null, licencia_iva: null, margen_pct: 0, estado: 'solicitada', oc: '', fabricacion: '', dias_fabricacion: null, guia: '', notas: '', sku_modelo: '' };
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

  // Compacto (Fernando, 2026-12-08): dos columnas —lo que se pidió | precio y propuesta—, campos de 32 px y sin textos de ayuda.
  const h3 = { fontFamily: TYPO.fontDisplay, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: theme.textMuted, margin: '10px 0 5px' };
  const g = (min) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 6 });
  const alto = { height: 32, fontSize: 12.5 };
  const caja = { marginTop: 6, background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 10, padding: '6px 10px' };
  const ren = { display: 'flex', justifyContent: 'space-between', gap: 10, padding: '2px 0', fontSize: 12, color: theme.text, fontVariantNumeric: 'tabular-nums' };
  const N = (props) => <CampoNumero ancho="100%" alto={32} {...props} />;

  // Se edita EN la lista (debajo del renglón), no en una tarjeta lateral: Fernando, 2026-12-08.
  return (
    <div style={{ padding: '8px 12px 10px', fontFamily: TYPO.fontText, textAlign: 'left' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 330px), 1fr))', gap: '0 18px', alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...h3, marginTop: 2 }}>{nuevo ? 'Nueva cotización · qué se pidió' : `Cotización ${c.folio || ''} · qué se pidió`}</div>
          <div style={g(96)}>
            <Campo label="Cliente"><Entrada valor={c.cliente} onChange={set('cliente')} placeholder="CVA, CT…" style={alto} /></Campo>
            <Campo label="Folio"><Entrada valor={c.folio} onChange={set('folio')} style={alto} /></Campo>
            <Campo label="Fecha"><Entrada tipo="date" valor={c.fecha} onChange={set('fecha')} style={alto} /></Campo>
            <Campo label="Piezas"><N value={c.equipos} onChange={set('equipos')} /></Campo>
            <Campo label="Vendedor"><Entrada valor={c.vendedor} onChange={set('vendedor')} style={alto} /></Campo>
          </div>
          {!!clientes.length && !c.cliente && (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', paddingTop: 5 }}>{clientes.map((x) => <Pill key={x} tone="blue" size="xs" onClick={() => set('cliente')(x)}>{x}</Pill>)}</div>
          )}
          <div style={{ ...g(200), marginTop: 6 }}>
            <Campo label="Modelo de lista"><Selector valor={c.sku_modelo} onChange={elegirModelo} opciones={opcModelos} style={alto} /></Campo>
          </div>
          <div style={{ marginTop: 6 }}><Campo label="Descripción"><AreaTexto valor={c.descripcion} onChange={set('descripcion')} filas={2} placeholder="Ryzen 5 3400G 16GB DDR4 SSD 500GB A520 W11 Home Rex Pro" style={{ fontSize: 12, padding: '5px 8px', maxHeight: 96 }} /></Campo></div>
          <div style={{ ...g(92), marginTop: 6 }} onFocus={leerDescripcion} title="Con estas características se deduce cuánto vale cada componente: escríbelas igual entre cotizaciones.">
            {CARACTERISTICAS.map((k) => (
              <Campo key={k.id} label={k.label}><Entrada valor={car[k.id]} onChange={(v) => setCar((x) => ({ ...x, [k.id]: v }))} style={alto} /></Campo>
            ))}
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          {sensible && (<>
            <div style={{ ...h3, marginTop: 2 }}>Lo que contestó DECME · con IVA</div>
            <div style={g(88)}>
              <Campo label="Por equipo"><N value={c.precio_decme_iva} onChange={(v) => set('precio_decme_iva')(v || null)} decimales={2} placeholder="sin precio" /></Campo>
              <Campo label="Licencia aparte"><N value={c.licencia_iva} onChange={(v) => set('licencia_iva')(v || null)} decimales={2} placeholder="incluida" /></Campo>
              <Campo label="Vigencia (días)"><N value={c.vigencia_dias} onChange={(v) => set('vigencia_dias')(v || VIGENCIA_DIAS)} /></Campo>
              <Campo label="Margen %"><N value={c.margen_pct} onChange={set('margen_pct')} decimales={1} acento /></Campo>
            </div>
            <div style={caja}>
              {n.costo == null ? (
                <div style={{ fontSize: 12, color: theme.text }}>
                  {est ? <><b>Estimado: {money(est.costo)} de costo sin IVA</b><div style={{ fontSize: 10.5, color: theme.textMuted }}>{est.base} Confianza {est.confianza}.</div></> : <span style={{ color: theme.textMuted }}>Sin precio de DECME ni configuración comparable para estimarlo.</span>}
                </div>
              ) : (<>
                <div style={ren}><span>Costo sin IVA{n.costoLicencia ? ` (${money(n.costoEquipo)} + lic. ${money(n.costoLicencia)})` : ''}</span><span>{money(n.costo)}</span></div>
                <div style={{ ...ren, fontSize: 13.5 }}><b>Precio al cliente · sin IVA · {n.margen} %</b><b>{money(n.precio)}</b></div>
                <div style={{ ...ren, color: theme.textMuted, fontSize: 10.5 }}><span>{money(n.utilidad)} por equipo · con IVA {money(n.precio * IVA)}</span><span>{n.equipos ? `${int(n.equipos)} pz · ${money(n.total)} · utilidad ${money(n.utilidadTotal)}` : 'faltan las piezas'}</span></div>
              </>)}
            </div>
            {n.costo != null && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginTop: 6 }} title="Cómo queda el precio sin IVA según el margen. Toca uno para ponerlo.">
                {ESCALERA.map((m) => {
                  const on = Number(c.margen_pct) === m, precio = n.costo * (1 + m / 100);
                  return (
                    <button key={m} type="button" onClick={() => set('margen_pct')(m)} style={{ textAlign: 'left', border: `1px solid ${on ? theme.accent : theme.border}`, borderRadius: 8, padding: '3px 7px', cursor: 'pointer', background: on ? `${theme.accent}22` : 'transparent', color: theme.text, fontVariantNumeric: 'tabular-nums', lineHeight: 1.25, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 10, color: on ? theme.accent : theme.textMuted }}>{m} %</span>
                      <b style={{ fontSize: 12 }}>{money(precio)}</b>
                    </button>
                  );
                })}
              </div>
            )}
            {historial.length > 1 && (
              <div style={{ ...caja, fontSize: 11.5 }}>
                <div style={{ fontSize: 10, color: theme.textMuted }}>Precios que ha dado DECME (con IVA)</div>
                {historial.map((h) => <div key={h.id} style={ren}><span>{fechaCorta(h.fecha)}</span><span>{money(h.precio_iva)}{h.licencia_iva ? ` + ${money(h.licencia_iva)}` : ''}</span></div>)}
              </div>
            )}
          </>)}
          {!!texto && (<>
            <div style={h3}>Propuesta para el cliente</div>
            <div style={{ ...caja, marginTop: 0, whiteSpace: 'pre-wrap', fontSize: 11.5, color: theme.text, lineHeight: 1.4, maxHeight: 118, overflowY: 'auto' }}>{texto}</div>
          </>)}
          {sensible && n.costo != null && !texto && <div style={{ paddingTop: 6, fontSize: 10.5, color: theme.textMuted }}>Con margen aparece aquí el texto de la propuesta para el cliente.</div>}
          <div style={h3}>Seguimiento</div>
          <div style={{ overflowX: 'auto', paddingBottom: 6 }}><Segmented value={estadoVisible} onChange={cambiarEstado} options={ESTADOS} /></div>
          <div style={g(104)}>
            <Campo label="Orden de compra"><Entrada valor={c.oc} onChange={set('oc')} style={alto} /></Campo>
            <Campo label="Fabricación"><Selector valor={c.fabricacion} onChange={set('fabricacion')} opciones={[{ id: '', label: '—' }, ...Array.from(new Set([...FABRICACION, c.fabricacion].filter(Boolean))).map((x) => ({ id: x, label: x }))]} style={alto} /></Campo>
            <Campo label="Días de fabricación"><N value={c.dias_fabricacion} onChange={(v) => set('dias_fabricacion')(v || null)} placeholder="—" /></Campo>
            <Campo label="Guía"><Entrada valor={c.guia} onChange={set('guia')} style={alto} /></Campo>
          </div>
          <div style={{ marginTop: 6 }}><Campo label="Notas"><AreaTexto valor={c.notas} onChange={set('notas')} filas={1} style={{ fontSize: 12, padding: '5px 8px' }} /></Campo></div>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, paddingTop: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {!nuevo && <Boton peligro icon={Trash2} disabled={ocupado} onClick={borrar}>Eliminar</Boton>}
          <Boton icon={X} onClick={onClose}>Cerrar</Boton>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {!!texto && <Boton icon={Copy} onClick={copiar}>Copiar texto</Boton>}
          {!!texto && etapaCot(c) === 'cotizada' && <Boton icon={Send} disabled={ocupado} onClick={() => guardar({ estado: 'enviada', enviada_at: new Date().toISOString() })}>Guardar y marcar enviada</Boton>}
          <Boton primario disabled={ocupado} onClick={() => guardar()} style={{ padding: '0 20px' }}>{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
        </div>
      </div>
    </div>
  );
}
