// Minutas del cliente dentro de su Resumen (v5 · 2026-12-15, pedido de Fernando: «primero ver las minutas anteriores
// y qué se hizo, luego poder agregar una nueva… con las funcionalidades de la agenda»).
// Compacto: lista de reuniones del cliente con su avance → al tocar una, sus puntos con las acciones de la Agenda
// (palomita, Hoy · Mañana · Semana · Ya no · Mandar, «Recordar», Deshacer en el toast) y la captura de un punto
// escribiendo como se habla. «Nueva minuta» la crea ahí mismo; «Abrir completa» monta la minuta de la Agenda
// (orden del día, comentarios, reunión anterior, correo al cliente). Todo vive en las mismas tablas de la Agenda:
// la minuta sale en Cabina › Reuniones y cada punto es un pendiente de su responsable.
// Sólo para quien tiene Agenda: los clientes con usuario propio no ven este bloque.
import React, { useMemo, useState } from 'react';
import { Bell, Plus, ChevronRight, ChevronDown, Maximize2 } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { usePerfil } from '../../../lib/perfilContext';
import { puedeVerPaginaGlobal, puedeEditarPestanaGlobal } from '../../../lib/permisos';
import { toast } from '../../../components/kit';
import { RELLENO } from '../../../components/kit/EstiloV5';
import { useAgenda5 } from '../../agenda5/datos';
import { crearReunion, guardarPunto, recargarAgenda } from '../../agenda5/base/datos';
import { comentariosPorItem } from '../../agenda5/base/calculo';
import Minuta from '../../agenda5/base/Minuta';
import FormReunion from '../../agenda5/base/FormReunion';
import { interpretarLibre, isoDe } from '../../agenda6/calculo';
import { actualizarRapido } from '../../agenda6/datos';
import { FilaRapida, ChipsInterp, Accion, fechaCorta } from '../../agenda6/piezas';

/** Reuniones del cliente con sus puntos, la más reciente primero (puro, para pruebas). */
export function minutasDeCliente(reuniones = [], items = [], clienteKey) {
  const porReunion = new Map();
  for (const it of items) { if (it.tipo !== 'punto' || !it.reunion_id) continue; if (!porReunion.has(it.reunion_id)) porReunion.set(it.reunion_id, []); porReunion.get(it.reunion_id).push(it); }
  return reuniones.filter((r) => r.cliente_key === clienteKey && r.tipo === 'reunion')
    .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
    .map((r) => {
      const puntos = (porReunion.get(r.id) || []).filter((p) => p.estado !== 'arrastrada').sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
      const cuentan = puntos.filter((p) => p.estado !== 'cancelada');
      return { ...r, puntos, total: cuentan.length, hechos: cuentan.filter((p) => p.estado === 'hecha').length, abiertos: cuentan.filter((p) => p.estado === 'abierta').length };
    });
}

const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Un punto de minuta escrito como se habla. Además de lo que entiende la Agenda, en una minuta el nombre con el que
 * empieza la frase es el responsable («Karolina manda el corte el viernes»). Puro, para pruebas.
 */
export function interpretarPunto(texto, personas = [], hoy = new Date()) {
  const i = interpretarLibre(texto, personas, hoy);
  if (i.responsables?.length) return i;
  const primera = sinAcentos(String(texto || '').trim().split(/[\s,:]+/)[0]);
  const p = primera.length >= 3 ? personas.find((x) => sinAcentos(String(x.nombre || '').split(' ')[0]) === primera) : null;
  if (!p) return i;
  return { ...i, responsables: [p.user_id], chips: [...(i.chips || []), { tipo: 'persona', valor: p.user_id, label: `→ ${String(p.nombre).split(' ')[0]}` }] };
}

export default function MinutasResumen({ clienteKey, nombre }) {
  const { theme } = useTheme();
  const perfil = usePerfil();
  const puede = !!perfil && puedeVerPaginaGlobal(perfil, 'agenda');
  const puedeEditar = puede && puedeEditarPestanaGlobal(perfil, 'agenda');
  const d = useAgenda5({ enabled: puede });
  const uid = perfil?.user_id || null;
  const hoy = useMemo(() => new Date(), []);
  const hoyIso = isoDe(hoy);
  const [abierta, setAbierta] = useState(null);       // id de la minuta desplegada
  const [completa, setCompleta] = useState(null);     // id de la minuta abierta completa
  const [nueva, setNueva] = useState(null);           // título de la minuta por crear (null = cerrado)
  const [editar, setEditar] = useState(null);         // FormReunion
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const minutas = useMemo(() => minutasDeCliente(d.reuniones || [], d.items || [], clienteKey), [d.reuniones, d.items, clienteKey]);
  const interp = useMemo(() => (texto.trim() ? interpretarPunto(texto, d.personas || [], hoy) : null), [texto, d.personas, hoy]);
  if (!puede) return null;

  const abiertos = minutas.reduce((n, m) => n + m.abiertos, 0);
  const crear = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      const r = await crearReunion({ titulo: (nueva || '').trim() || `Reunión ${nombre}`, cliente_key: clienteKey, fecha: new Date().toISOString(), tipo: 'reunion' });
      setNueva(null); setAbierta(r.id);
      toast.ok(r.arrastrados ? `Minuta creada · trae ${r.arrastrados} punto${r.arrastrados === 1 ? '' : 's'} abierto${r.arrastrados === 1 ? '' : 's'} de la anterior` : 'Minuta creada');
    } catch (e) { toast.error(`No se pudo crear la minuta: ${e?.message || e}`); }
    setOcupado(false);
  };
  const agregarPunto = async (m) => {
    if (!interp?.titulo || ocupado) return;
    setOcupado(true);
    try {
      await guardarPunto({ reunion: m, texto: interp.titulo, orden: m.puntos.length, responsables: interp.responsables?.length ? interp.responsables : (uid ? [uid] : []), fecha_limite: interp.fecha_limite || interp.cuando || null, cliente_key: clienteKey }, d.personas || []);
      setTexto(''); await recargarAgenda();
    } catch (e) { toast.error(`No se pudo guardar el punto: ${e?.message || e}`); }
    setOcupado(false);
  };
  const recordar = (it) => actualizarRapido(it.id, { notificar_a: (it.responsables || []).filter((u) => u !== uid), notificar_motivo: 'asignado' })
    .then(() => toast.ok(`Recordatorio enviado · ${String(it.titulo || '').slice(0, 40)}`)).catch((e) => toast.error(e?.message || String(e)));

  const caja = { background: RELLENO, borderRadius: 22, padding: 14, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 };
  const campo = { width: '100%', border: 0, outline: 'none', borderRadius: 12, background: theme.surface, color: theme.text, fontFamily: TYPO.fontText, fontSize: 13, padding: '8px 11px' };
  const boton = (primario) => ({ border: 0, borderRadius: 999, padding: '6px 12px', fontSize: 12, fontWeight: 600, fontFamily: TYPO.fontDisplay, cursor: 'pointer', background: primario ? theme.accent : theme.surface, color: primario ? '#fff' : theme.text, display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' });

  const reunionCompleta = completa ? (d.reuniones || []).find((r) => r.id === completa) : null;
  if (reunionCompleta) {
    return (
      <div style={{ ...caja, gridColumn: '1 / -1' }}>
        <Minuta reunion={reunionCompleta} items={d.items} reuniones={d.reuniones} personas={d.personas} personasPorId={d.personasPorId} porId={d.porId} hoy={hoy} uid={uid} puedeEditar={puedeEditar}
          comentariosPor={comentariosPorItem(d.comentarios || [])} onClose={() => setCompleta(null)} onEditar={(r) => setEditar({ reunion: r })} onVerReuniones={() => setCompleta(null)} google={{ ...d.googleEstado, eventos: d.google }} />
        {editar && <FormReunion inicial={editar} personas={d.personas} google={{ ...d.googleEstado, eventos: d.google }} onClose={() => setEditar(null)} onCreada={() => setEditar(null)} />}
      </div>
    );
  }

  return (
    <div style={caja}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 14, fontWeight: 600, letterSpacing: '-0.01em' }}>Minutas</span>
        <span style={{ fontSize: 11.5, color: theme.textMuted }}>{d.cargando ? 'cargando…' : minutas.length ? `${minutas.length} reunion${minutas.length === 1 ? '' : 'es'} · ${abiertos ? `${abiertos} punto${abiertos === 1 ? '' : 's'} abierto${abiertos === 1 ? '' : 's'}` : 'todo cerrado'}` : 'sin reuniones todavía'}</span>
        {puedeEditar && <button type="button" style={{ ...boton(true), marginLeft: 'auto' }} onClick={() => setNueva(nueva == null ? `Reunión ${nombre}` : null)}><Plus size={13} />Nueva minuta</button>}
      </div>

      {nueva != null && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input autoFocus value={nueva} onChange={(e) => setNueva(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') crear(); if (e.key === 'Escape') setNueva(null); }} aria-label="Título de la minuta" style={{ ...campo, flex: 1, minWidth: 180 }} />
          <button type="button" style={boton(true)} disabled={ocupado} onClick={crear}>Crear con fecha de hoy</button>
          <button type="button" style={boton(false)} onClick={() => setNueva(null)}>Cancelar</button>
        </div>
      )}

      <div className="caja-alta" style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 300, overflowY: 'auto' }}>
        {minutas.map((m) => {
          const ab = abierta === m.id;
          return (
            <div key={m.id}>
              <div role="button" tabIndex={0} onClick={() => { setAbierta(ab ? null : m.id); setTexto(''); }} onKeyDown={(e) => { if (e.key === 'Enter') setAbierta(ab ? null : m.id); }}
                style={{ display: 'grid', gridTemplateColumns: '14px 52px minmax(0, 1fr) 56px auto', gap: 9, alignItems: 'center', padding: '7px 4px', borderRadius: 10, cursor: 'pointer', background: ab ? `${theme.accent}12` : 'transparent' }}>
                {ab ? <ChevronDown size={13} color={theme.textMuted} /> : <ChevronRight size={13} color={theme.textMuted} />}
                <span style={{ fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fechaCorta(String(m.fecha || '').slice(0, 10))}</span>
                <span style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.titulo}</span>
                <span style={{ height: 5, borderRadius: 9, background: 'rgba(120,120,128,0.24)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${m.total ? (m.hechos / m.total) * 100 : 0}%`, background: theme.green }} /></span>
                <span style={{ fontSize: 11.5, color: m.abiertos ? theme.orange : theme.textMuted, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{m.total ? `${m.hechos} de ${m.total} hechos` : 'sin puntos'}</span>
              </div>
              {ab && (
                <div style={{ padding: '2px 0 8px 22px', display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {m.puntos.filter((p) => p.estado !== 'cancelada').map((p) => (
                    <div key={p.id}>
                      <FilaRapida item={p} uid={uid} personasPorId={d.personasPorId} personas={d.personas} hoyIso={hoyIso} puedeEditar={puedeEditar} compacta mostrarFecha onAbrir={() => setCompleta(m.id)}
                        extra={puedeEditar && p.estado !== 'hecha' && (p.responsables || []).some((u) => u !== uid) ? <Accion onClick={() => recordar(p)} title="Vuelve a avisar al responsable"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Bell size={10} />Recordar</span></Accion> : null} />
                      {p.resolucion ? <div style={{ fontSize: 11.5, color: theme.textMuted, padding: '0 8px 3px 36px' }}>quedó: {p.resolucion}</div> : null}
                    </div>
                  ))}
                  {puedeEditar && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
                      <input value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') agregarPunto(m); }} placeholder="Punto o acuerdo, como hablas: «Karolina manda el corte el viernes»" aria-label="Punto nuevo" style={campo} />
                      {interp?.chips?.length ? <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><ChipsInterp chips={interp.chips} /><span style={{ fontSize: 11, color: theme.textMuted }}>Enter lo agrega</span></div> : null}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                    <button type="button" style={boton(false)} onClick={() => setCompleta(m.id)}><Maximize2 size={12} />Abrir completa</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {!d.cargando && !minutas.length && <div style={{ fontSize: 12, color: theme.textMuted, padding: '6px 4px' }}>Todavía no hay minutas de {nombre}. Crea la primera con «Nueva minuta».</div>}
      </div>
    </div>
  );
}
