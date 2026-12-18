// Submayoreo · Seguimiento (5.0.72 · 2026-12-18, pedido de Fernando: «minutas de seguimiento con el ejecutivo o con el
// distribuidor como mi agenda de Cabina; escribir varias cosas y que se vayan asignando; poder poner en mi agenda
// "la siguiente semana tenemos junta de seguimiento"»). Todo se guarda en la Agenda: un pendiente aquí es un
// pendiente en Cabina y una junta aquí es una reunión con minuta en Cabina › Reuniones.
// `distribuidor` = bloque dentro de la página de ese distribuidor; sin él, la pantalla completa por ejecutivo.
import React, { useMemo, useState } from 'react';
import { CalendarPlus, ChevronDown, ChevronRight, Maximize2 } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { usePerfil } from '../../../lib/perfilContext';
import { toast } from '../../../components/kit';
import { Recuadro, Cifras, RELLENO } from '../../../components/kit/EstiloV5';
import { useAgenda5 } from '../../agenda5/datos';
import { crearReunion, guardarPunto, recargarAgenda } from '../../agenda5/base/datos';
import { comentariosPorItem } from '../../agenda5/base/calculo';
import Minuta from '../../agenda5/base/Minuta';
import FormReunion from '../../agenda5/base/FormReunion';
import { isoDe } from '../../agenda6/calculo';
import { crearLibre } from '../../agenda6/datos';
import { FilaRapida, ChipsInterp, fechaCorta } from '../../agenda6/piezas';
import { Caja, Titulo, Pastilla } from './piezas';
import { interpretarSeguimiento, indiceDistribuidores, renglones, fechaJunta, armarSeguimiento } from './seguimientoCalc';

const EJEMPLO = 'Monica: revisar cuota de Santaclara el viernes\nJunta de seguimiento con Ramiro el martes 10am\nGectech pedir forecast de monitores';

export default function Seguimiento({ data, distribuidor = null, onAbrirDist, movil = false }) {
  const { theme } = useTheme();
  const perfil = usePerfil();
  const uid = perfil?.user_id || null;
  const d = useAgenda5({ enabled: true });
  const hoy = useMemo(() => new Date(), []);
  const hoyIso = isoDe(hoy);
  const distribuidores = data?.distribuidores || [];
  const indice = useMemo(() => indiceDistribuidores(distribuidores), [distribuidores]);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [abierto, setAbierto] = useState(null);     // ejecutivo desplegado
  const [junta, setJunta] = useState(null);         // id de junta desplegada
  const [completa, setCompleta] = useState(null);   // id de junta abierta completa
  const [editar, setEditar] = useState(null);
  const [punto, setPunto] = useState('');

  const opc = useMemo(() => ({ personas: d.personas || [], distribuidores, indice, fijo: distribuidor, hoy }), [d.personas, distribuidores, indice, distribuidor, hoy]);
  const previa = useMemo(() => renglones(texto).map((t) => ({ t, i: interpretarSeguimiento(t, opc) })), [texto, opc]);
  const S = useMemo(() => armarSeguimiento({ items: d.items || [], reuniones: d.reuniones || [], distribuidores, hoyIso }), [d.items, d.reuniones, distribuidores, hoyIso]);
  const interpPunto = useMemo(() => (punto.trim() ? interpretarSeguimiento(punto, opc) : null), [punto, opc]);

  const guardar = async () => {
    if (!previa.length || ocupado) return;
    setOcupado(true);
    let juntas = 0; let pend = 0;
    try {
      for (const { t, i } of previa) {
        if (i.junta) { await crearReunion({ titulo: i.titulo, cliente_key: i.cliente_key, fecha: fechaJunta(i), tipo: 'reunion', duracion_min: i.duracion_min || 60 }); juntas += 1; }
        else {
          await crearLibre(t, { personas: d.personas || [], hoy, interp: { ...i, tipo: 'tarea', bandeja: false, cuando: i.cuando || (i.fecha_limite ? null : hoyIso) },
            extra: { origen: { captura: t, submayoreo: { distribuidor_id: i.distribuidor?.id || null, ejecutivo: i.ejecutivo || null } } } });
          pend += 1;
        }
      }
      setTexto(''); await recargarAgenda();
      toast.ok([pend ? `${pend} pendiente${pend === 1 ? '' : 's'}` : '', juntas ? `${juntas} junta${juntas === 1 ? '' : 's'}` : ''].filter(Boolean).join(' y ') + ' en tu Agenda');
    } catch (e) { toast.error(`No se pudo guardar: ${e?.message || e}`); }
    setOcupado(false);
  };
  const agregarPunto = async (m) => {
    if (!interpPunto?.titulo || ocupado) return;
    setOcupado(true);
    try {
      await guardarPunto({ reunion: m, texto: interpPunto.titulo, orden: m.puntos.length, responsables: uid ? [uid] : [], fecha_limite: interpPunto.fecha || null,
        cliente_key: interpPunto.distribuidor ? interpPunto.cliente_key : m.cliente_key }, d.personas || []);
      setPunto(''); await recargarAgenda();
    } catch (e) { toast.error(`No se pudo guardar el punto: ${e?.message || e}`); }
    setOcupado(false);
  };

  const campo = { width: '100%', border: 0, outline: 'none', borderRadius: 14, background: RELLENO, color: theme.text, fontFamily: TYPO.fontText, fontSize: 13.5, padding: '10px 12px', resize: 'vertical' };
  const boton = (primario) => ({ border: 0, borderRadius: 999, padding: '7px 14px', fontSize: 12.5, fontWeight: 600, fontFamily: TYPO.fontDisplay, cursor: 'pointer', background: primario ? theme.accent : RELLENO, color: primario ? '#fff' : theme.text, display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', opacity: ocupado ? 0.6 : 1 });
  const tenue = { fontSize: 12, color: theme.textMuted };

  const captura = (
    <Caja>
      <Titulo nota={distribuidor ? `lo que escribas queda con ${distribuidor.nombre}${distribuidor.ejecutivo ? ` y ${distribuidor.ejecutivo.split(' ')[0]}` : ''} · va a tu Agenda` : 'un renglón por cosa · nombra al ejecutivo o al distribuidor y se asigna solo · va a tu Agenda'}>Escribe como hablas</Titulo>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={Math.max(distribuidor ? 2 : 3, Math.min(8, renglones(texto).length + 1))} aria-label="Seguimiento nuevo"
        placeholder={distribuidor ? 'Pedir forecast de monitores el viernes\nJunta de seguimiento el martes 10am' : EJEMPLO} style={campo}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) guardar(); }} />
      {previa.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
          {previa.map(({ i }, n) => (
            <div key={n} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>{i.titulo}</span>
              <ChipsInterp chips={i.chips} />
              {!i.distribuidor && !i.ejecutivo ? <span style={{ ...tenue, color: theme.orange }}>sin ejecutivo ni distribuidor: queda como pendiente tuyo</span> : null}
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" style={boton(true)} disabled={ocupado} onClick={guardar}>Guardar {previa.length} en mi Agenda</button>
            <span style={tenue}>⌘ Enter</span>
          </div>
        </div>
      ) : null}
    </Caja>
  );

  const filaPendiente = (p) => (
    <FilaRapida key={p.id} item={p} uid={uid} personasPorId={d.personasPorId} personas={d.personas} hoyIso={hoyIso} puedeEditar compacta mostrarFecha
      onAbrir={() => { if (p.reunion_id) setCompleta(p.reunion_id); }} />
  );
  const filaJunta = (m) => {
    const ab = junta === m.id; const futura = m.dia >= hoyIso && m.estado !== 'cerrada';
    return (
      <div key={m.id}>
        <div role="button" tabIndex={0} onClick={() => { setJunta(ab ? null : m.id); setPunto(''); }} onKeyDown={(e) => { if (e.key === 'Enter') setJunta(ab ? null : m.id); }}
          style={{ display: 'grid', gridTemplateColumns: '14px 54px minmax(0, 1fr) 56px auto', gap: 9, alignItems: 'center', padding: '7px 4px', borderRadius: 10, cursor: 'pointer', background: ab ? `${theme.accent}12` : 'transparent' }}>
          {ab ? <ChevronDown size={13} color={theme.textMuted} /> : <ChevronRight size={13} color={theme.textMuted} />}
          <span style={{ fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: futura ? theme.accent : theme.text }}>{fechaCorta(m.dia)}</span>
          <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.titulo}{m.distribuidor && !distribuidor ? <span style={tenue}> · {m.distribuidor.nombre}</span> : null}</span>
          <span style={{ height: 5, borderRadius: 9, background: 'rgba(120,120,128,0.24)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${m.total ? (m.hechos / m.total) * 100 : 0}%`, background: theme.green }} /></span>
          <span style={{ ...tenue, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{futura && !m.total ? 'programada' : m.total ? `${m.hechos} de ${m.total} hechos` : 'sin puntos'}</span>
        </div>
        {ab && (
          <div style={{ padding: '2px 0 8px 22px', display: 'flex', flexDirection: 'column', gap: 1 }}>
            {m.puntos.filter((p) => p.estado !== 'cancelada').map((p) => (
              <div key={p.id}>
                <FilaRapida item={p} uid={uid} personasPorId={d.personasPorId} personas={d.personas} hoyIso={hoyIso} puedeEditar compacta mostrarFecha onAbrir={() => setCompleta(m.id)} />
                {p.resolucion ? <div style={{ fontSize: 11.5, color: theme.textMuted, padding: '0 8px 3px 36px' }}>quedó: {p.resolucion}</div> : null}
              </div>
            ))}
            <input value={punto} onChange={(e) => setPunto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') agregarPunto(m); }} placeholder="Punto o acuerdo de la junta, como hablas: «Santaclara sube su cuota en enero»" aria-label="Punto nuevo" style={{ ...campo, marginTop: 4, padding: '8px 11px', fontSize: 13 }} />
            {interpPunto?.chips?.length ? <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 }}><ChipsInterp chips={interpPunto.chips} /><span style={tenue}>Enter lo agrega</span></div> : null}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
              <button type="button" style={boton(false)} onClick={() => setCompleta(m.id)}><Maximize2 size={12} />Abrir minuta completa</button>
            </div>
          </div>
        )}
      </div>
    );
  };
  const agendar = (frase) => setTexto((t) => `${t ? `${t.replace(/\n+$/, '')}\n` : ''}${frase}`);

  const reunionCompleta = completa ? (d.reuniones || []).find((r) => r.id === completa) : null;
  const minutaCompleta = reunionCompleta ? (
    <Caja>
      <Minuta reunion={reunionCompleta} items={d.items} reuniones={d.reuniones} personas={d.personas} personasPorId={d.personasPorId} porId={d.porId} hoy={hoy} uid={uid} puedeEditar
        comentariosPor={comentariosPorItem(d.comentarios || [])} onClose={() => setCompleta(null)} onEditar={(r) => setEditar({ reunion: r })} onVerReuniones={() => setCompleta(null)} google={{ ...d.googleEstado, eventos: d.google }} />
      {editar && <FormReunion inicial={editar} personas={d.personas} google={{ ...d.googleEstado, eventos: d.google }} onClose={() => setEditar(null)} onCreada={() => setEditar(null)} />}
    </Caja>
  ) : null;

  // ── Bloque dentro de la página de un distribuidor ──
  if (distribuidor) {
    const g = S.porDistribuidor.get(distribuidor.id) || { abiertos: [], juntas: [], proxima: null };
    if (minutaCompleta) return minutaCompleta;
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 12 }} className="rej-2-1">
        {captura}
        <Caja>
          <Titulo nota={d.cargando ? 'cargando…' : `${g.abiertos.length} pendiente${g.abiertos.length === 1 ? '' : 's'} · ${g.juntas.length} junta${g.juntas.length === 1 ? '' : 's'}`}
            derecha={<button type="button" style={boton(false)} onClick={() => agendar('Junta de seguimiento el ')}><CalendarPlus size={13} />Agendar junta</button>}>Seguimiento</Titulo>
          <div className="caja-alta" style={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 280, overflowY: 'auto' }}>
            {g.proxima ? <div style={{ fontSize: 12.5, padding: '2px 4px 6px', color: theme.accent, fontWeight: 600 }}>Próxima junta: {fechaCorta(g.proxima.dia)} · {g.proxima.titulo}</div> : null}
            {g.abiertos.map(filaPendiente)}
            {g.juntas.map(filaJunta)}
            {!d.cargando && !g.abiertos.length && !g.juntas.length ? <div style={{ ...tenue, padding: '6px 4px' }}>Sin seguimiento todavía con {distribuidor.nombre}.</div> : null}
          </div>
        </Caja>
      </div>
    );
  }

  // ── Pantalla completa: por ejecutivo ──
  return (
    <Recuadro>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14 }}>
        <Cifras cols={movil ? undefined : 5} movil={movil} cifras={[
          { pro: true, eti: 'Pendientes abiertos', v: S.abiertos, sub: S.vencidos ? `${S.vencidos} vencido${S.vencidos === 1 ? '' : 's'}` : 'ninguno vencido' },
          { eti: 'Juntas programadas', v: S.ejecutivos.reduce((n, e) => n + e.juntas.filter((j) => j.dia >= hoyIso && j.estado !== 'cerrada').length, 0), sub: `${S.proximas} de ${S.ejecutivos.length} ejecutivos con junta` },
          { eti: 'Ejecutivos', v: S.ejecutivos.length, sub: `${distribuidores.length} distribuidores` },
          { eti: 'Sin seguimiento', v: distribuidores.filter((x) => !S.porDistribuidor.has(x.id)).length, sub: 'distribuidores sin pendientes ni juntas' },
        ]} />
        {minutaCompleta || captura}
        {S.ejecutivos.map((e) => {
          const ab = abierto === e.nombre; const pila = e.nombre.split(' ')[0];
          const suyos = distribuidores.filter((x) => x.ejecutivo === e.nombre);
          return (
            <Caja key={e.nombre}>
              <div role="button" tabIndex={0} onClick={() => setAbierto(ab ? null : e.nombre)} onKeyDown={(ev) => { if (ev.key === 'Enter') setAbierto(ab ? null : e.nombre); }} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', cursor: 'pointer' }}>
                {ab ? <ChevronDown size={15} color={theme.textMuted} /> : <ChevronRight size={15} color={theme.textMuted} />}
                <span style={{ fontSize: 15, fontWeight: 600 }}>{e.nombre}</span>
                <span style={tenue}>{e.distribuidores} distribuidor{e.distribuidores === 1 ? '' : 'es'}</span>
                <span style={{ ...tenue, color: e.vencidos ? theme.red : theme.textMuted }}>{e.abiertos.length ? `${e.abiertos.length} pendiente${e.abiertos.length === 1 ? '' : 's'}${e.vencidos ? ` · ${e.vencidos} vencido${e.vencidos === 1 ? '' : 's'}` : ''}` : 'sin pendientes'}</span>
                <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 12.5, color: e.proxima ? theme.accent : theme.textMuted, fontWeight: e.proxima ? 600 : 400 }}>{e.proxima ? `Próxima junta ${fechaCorta(e.proxima.dia)}` : 'sin junta programada'}</span>
                  <button type="button" style={boton(false)} onClick={(ev) => { ev.stopPropagation(); agendar(`Junta de seguimiento con ${pila} el `); window.scrollTo?.(0, 0); document.querySelector('[data-scroll-principal]')?.scrollTo?.(0, 0); }}><CalendarPlus size={13} />Agendar junta</button>
                </span>
              </div>
              {ab && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 14, marginTop: 10 }} className="rej-2-1">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ ...tenue, marginBottom: 4 }}>pendientes</div>
                    {e.abiertos.length ? e.abiertos.map(filaPendiente) : <div style={tenue}>Nada abierto con {pila}.</div>}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                      {suyos.map((x) => { const g = S.porDistribuidor.get(x.id); return <Pastilla key={x.id} onClick={() => onAbrirDist?.(x.id)} title="Abrir su página">{x.nombre}{g?.abiertos.length ? <b style={{ color: theme.orange }}> {g.abiertos.length}</b> : null}</Pastilla>; })}
                    </div>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ ...tenue, marginBottom: 4 }}>juntas y minutas</div>
                    {e.juntas.length ? e.juntas.map(filaJunta) : <div style={tenue}>Todavía no hay juntas con {pila}.</div>}
                  </div>
                </div>
              )}
            </Caja>
          );
        })}
      </div>
    </Recuadro>
  );
}
