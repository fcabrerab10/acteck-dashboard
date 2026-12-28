// Oficina (2026-12-28) · pestaña debajo de Cabina, sólo super admin. Fernando: «esa oficina es la misma de la Ciudad, pero
// aparte de que sea visual también quiero como un panel de control de los agentes».
//   · Oficina: la imagen viva de la Ciudad (OficinaPorDentro) con un panel al lado: tocar un área o un agente lo abre ahí.
//   · Panel de control: todos los agentes en una tabla, lo que espera a Fernando y su actividad.
// Los agentes salen de ./agentes.js (vacío hasta que Fernando los defina); los datos, de la Ciudad (useCiudadData).
import React, { useMemo, useState } from 'react';
import { ChevronRight, ArrowLeft, Bot, History } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { usePerfil } from '../../../lib/perfilContext';
import { Cargando, Pill, Segmented, Vacio } from '../../../components/kit';
import { Recuadro, Cifras, RELLENO } from '../../../components/kit/EstiloV5';
import { AccionesCabecera } from '../../../components/kit/CabeceraPantalla';
import { useCiudadData } from '../datos';
import { tarjetaDe } from '../modelo';
import { OficinaPorDentro } from '../pintado/MapaPintado';
import { AREAS_OFICINA, COLOR_GRUPO } from '../pintado/oficina';
import { seccionDe } from '../../../components/nav/arbol';
import { AGENTES, ESTADOS, ORDEN_ESTADOS, estadoDe, agentesValidos, conteoEstados, actividadDe, haceCuanto } from './agentes';

// Áreas en el orden del menú, con el nombre y el color de su sección.
const GRUPO_AREA = { cabina: 'cabina', salaJuntas: 'cabina', direccionGeneral: 'direccionGeneral', interno: 'interno', axonMexico: 'axon', pagos: 'clientesPropios', propuestas: 'clientesPropios', estrategiaPrecios: 'clientesPropios', forecastReservas: 'clientesPropios', tracking: 'clientesPropios' };
const NOMBRE_AREA = { cabina: 'Cabina', salaJuntas: 'Sala de juntas', direccionGeneral: 'Dirección General', interno: 'Interno', tracking: 'Tracking Pedidos' };
const AREAS = ['cabina', 'salaJuntas', 'direccionGeneral', 'analisisClientes', 'sellIn', 'sellOut', 'inventarioGlobal', 'cobranzaGlobal', 'forecastClientes', 'acteckPcs', 'pagos', 'propuestas', 'estrategiaPrecios', 'forecastReservas', 'tracking', 'interno', 'axonMexico']
  .map((id) => ({ id, ...AREAS_OFICINA[id], titulo: NOMBRE_AREA[id] || seccionDe(AREAS_OFICINA[id].pagina)?.titulo || id, color: COLOR_GRUPO[GRUPO_AREA[id] || 'direccionComercial'] }));
const areaPorId = Object.fromEntries(AREAS.map((a) => [a.id, a]));
// Lado a lado; en ventana angosta el panel baja a lo ancho y el mapa deja ver que hay algo abajo.
const CSS = `.oficina-v{display:flex;gap:12px}.oficina-v>div,.oficina-v>aside{height:calc(100vh - 150px);min-height:480px;box-sizing:border-box}.oficina-v>div{flex:1 1 auto;min-width:0}.oficina-v>aside{flex:0 0 340px}
@media(max-width:1000px){.oficina-v{flex-direction:column}.oficina-v>div{flex:none;height:58vh;min-height:360px}.oficina-v>aside{flex:none;height:auto;min-height:0}}`;
const SIN_AGENTES = { titulo: 'Todavía no hay agentes', sub: 'Cuando definamos el primero aparecerá aquí y sentado en su escritorio.' };

export default function Oficina({ onNavegar }) {
  const perfil = usePerfil();
  const { data: modelo, isLoading, error } = useCiudadData(!!perfil?.es_super_admin);
  if (isLoading) return <Cargando />;
  return <OficinaVista modelo={modelo} error={error} agentes={AGENTES} onNavegar={onNavegar} />;
}

export function OficinaVista({ modelo, error = null, agentes = AGENTES, onNavegar }) {
  const { theme } = useTheme();
  const [vista, setVista] = useState('oficina');
  const [sel, setSel] = useState(null); // { area } | { agente: id }
  const lista = useMemo(() => agentesValidos(agentes), [agentes]);
  const agente = sel?.agente != null ? lista.find((a) => a.id === sel.agente) : null;
  const area = agente ? agente.area : sel?.area || null;
  const verAgente = (a) => { setSel({ agente: a.id }); setVista('oficina'); };
  const esperan = conteoEstados(lista).esperando;
  return (
    <>
      <AccionesCabecera>
        <Segmented value={vista} onChange={setVista} options={[{ id: 'oficina', label: 'Oficina' }, { id: 'panel', label: 'Panel de control', badge: esperan || undefined }]} />
      </AccionesCabecera>
      {error && <div role="alert" style={{ margin: '0 0 8px', fontSize: 12.5, color: theme.red }}>No se pudieron cargar las cifras: {String(error?.message || error)}. La oficina y los agentes siguen funcionando.</div>}
      {vista === 'panel' ? <PanelControl lista={lista} onAgente={verAgente} onArea={(id) => { setSel({ area: id }); setVista('oficina'); }} /> : (
        <div className="oficina-v"><style>{CSS}</style>
          <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: '#d6c8b0' }}>
            <OficinaPorDentro modelo={modelo} agentes={lista} elegida={area} onAgente={(a) => setSel({ agente: a.id })} onTag={(tag) => setSel({ area: AREAS_OFICINA[tag?.area] ? tag.area : 'cabina' })} />
          </div>
          <aside aria-label="Panel de la oficina" style={{ overflowY: 'auto', borderRadius: 24, padding: 16, background: theme.surface, color: theme.text, fontFamily: TYPO.fontText }}>
            {agente ? <FichaAgente a={agente} volver={() => setSel(null)} onArea={() => setSel({ area: agente.area })} />
              : area ? <FichaArea id={area} modelo={modelo} lista={lista} volver={() => setSel(null)} onAgente={verAgente} onNavegar={onNavegar} />
                : <Resumen lista={lista} onArea={(id) => setSel({ area: id })} onAgente={verAgente} />}
          </aside>
        </div>
      )}
    </>
  );
}

const Titulo = ({ children, style }) => { const { theme } = useTheme(); return <div style={{ fontSize: 12, fontWeight: 600, color: theme.textMuted, margin: '16px 0 6px', ...style }}>{children}</div>; };
const EstadoPill = ({ a }) => { const e = ESTADOS[estadoDe(a)]; return <Pill tone={e.tone} size="xs" dot>{e.texto}</Pill>; };

// Renglón tocable (área o agente)
function Fila({ onClick, color, titulo, sub, derecha }) {
  const { theme } = useTheme();
  return (
    <button type="button" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 40, padding: '7px 10px', marginBottom: 4, border: 0, borderRadius: 12, background: RELLENO, color: theme.text, textAlign: 'left', cursor: 'pointer', fontFamily: TYPO.fontText }}>
      <i style={{ width: 8, height: 8, borderRadius: 4, background: color, flex: 'none' }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{titulo}</span>
        {sub && <span style={{ display: 'block', fontSize: 11.5, color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</span>}
      </span>
      {derecha}
      <ChevronRight size={14} style={{ color: theme.textMuted, flex: 'none' }} />
    </button>
  );
}
const FilaAgente = ({ a, onAgente, conArea = true }) => <Fila onClick={() => onAgente(a)} color={ESTADOS[estadoDe(a)].color} titulo={a.nombre} sub={a.tarea || (conArea ? areaPorId[a.area]?.titulo : a.hace)} derecha={<EstadoPill a={a} />} />;

// Panel al lado del mapa, sin nada elegido: cómo están los agentes y las áreas de la oficina
function Resumen({ lista, onArea, onAgente }) {
  const { theme } = useTheme();
  const n = conteoEstados(lista);
  const deArea = (id) => lista.filter((a) => a.area === id).length;
  return (
    <>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em' }}>Agentes</div>
      {lista.length ? <>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '8px 0 10px' }}>{ORDEN_ESTADOS.filter((e) => n[e]).map((e) => <Pill key={e} tone={ESTADOS[e].tone} dot>{n[e]} · {n[e] === 1 ? ESTADOS[e].texto : ESTADOS[e].varios}</Pill>)}</div>
        {lista.map((a) => <FilaAgente key={a.id} a={a} onAgente={onAgente} />)}
      </> : <Vacio compacto icon={Bot} {...SIN_AGENTES} />}
      <Titulo>Áreas de la oficina</Titulo>
      {AREAS.map((a) => { const k = deArea(a.id); return <Fila key={a.id} onClick={() => onArea(a.id)} color={a.color} titulo={a.titulo} sub={a.sub} derecha={k ? <span style={{ fontSize: 11.5, color: theme.textMuted, whiteSpace: 'nowrap' }}>{k} {k === 1 ? 'agente' : 'agentes'}</span> : null} />; })}
    </>
  );
}

function Encabezado({ volver, titulo, sub, derecha }) {
  const { theme } = useTheme();
  return (
    <>
      <button type="button" onClick={volver} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 28, border: 0, padding: 0, background: 'transparent', color: theme.accent, fontFamily: TYPO.fontText, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}><ArrowLeft size={14} /> Toda la oficina</button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}><span style={{ flex: 1, fontFamily: TYPO.fontDisplay, fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>{titulo}</span>{derecha}</div>
      {sub && <div style={{ fontSize: 12.5, lineHeight: 1.45, color: theme.textMuted, marginTop: 2 }}>{sub}</div>}
    </>
  );
}

// Un área: sus agentes y las mismas cifras de su tarjeta en la Ciudad
function FichaArea({ id, modelo, lista, volver, onAgente, onNavegar }) {
  const { theme } = useTheme();
  const a = areaPorId[id];
  const tj = useMemo(() => { try { return tarjetaDe({ tipo: a.tipo, area: a.id, titulo: a.titulo, sub: a.sub, pagina: a.pagina }, modelo); } catch (e) { console.warn('[oficina] tarjeta', e); return null; } }, [a, modelo]);
  const suyos = lista.filter((x) => x.area === id);
  const TONO = { verde: ['green', 'Bien'], ambar: ['orange', 'Atención'], rojo: ['red', 'Urgente'] }[tj?.estado];
  return (
    <>
      <Encabezado volver={volver} titulo={a.titulo} sub={a.sub} derecha={TONO && <Pill tone={TONO[0]} size="xs" dot>{TONO[1]}</Pill>} />
      {tj?.numeros?.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 12 }}>
        {tj.numeros.map(([l, v]) => <div key={l} style={{ background: RELLENO, borderRadius: 14, padding: '8px 10px', minWidth: 0 }}><div style={{ fontSize: 11.5, color: theme.textMuted }}>{l}</div><div title={String(v)} style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{v}</div></div>)}
      </div>}
      <button type="button" onClick={() => onNavegar?.(null, a.pagina)} style={{ width: '100%', height: 38, marginTop: 12, border: 0, borderRadius: 999, background: theme.accent, color: '#fff', fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Abrir en el dashboard</button>
      <Titulo>Agentes de esta área</Titulo>
      {suyos.length ? suyos.map((x) => <FilaAgente key={x.id} a={x} onAgente={onAgente} conArea={false} />) : <div style={{ fontSize: 12.5, color: theme.textMuted }}>Ninguno por ahora.</div>}
    </>
  );
}

function FichaAgente({ a, volver, onArea }) {
  const { theme } = useTheme();
  const act = actividadDe([a]);
  return (
    <>
      <Encabezado volver={volver} titulo={a.nombre} sub={a.hace} derecha={<EstadoPill a={a} />} />
      <div style={{ background: RELLENO, borderRadius: 14, padding: '10px 12px', marginTop: 12 }}>
        <div style={{ fontSize: 11.5, color: theme.textMuted }}>{estadoDe(a) === 'esperando' ? 'Necesita de ti' : 'En qué va'} · {haceCuanto(a.cuando)}</div>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2, lineHeight: 1.4 }}>{a.tarea || 'Sin tarea en este momento'}</div>
      </div>
      <Titulo>Su área</Titulo>
      <Fila onClick={onArea} color={areaPorId[a.area].color} titulo={areaPorId[a.area].titulo} sub={areaPorId[a.area].sub} />
      <Titulo>Actividad</Titulo>
      {act.length ? <Actividad filas={act} /> : <div style={{ fontSize: 12.5, color: theme.textMuted }}>Sin actividad todavía.</div>}
    </>
  );
}

function Actividad({ filas, conAgente = false }) {
  const { theme } = useTheme();
  return filas.map((x, i) => (
    <div key={`${x.agente.id}-${x.t}-${i}`} style={{ display: 'flex', gap: 10, padding: '6px 0', fontSize: 12.5, lineHeight: 1.4 }}>
      <i style={{ width: 7, height: 7, borderRadius: 4, marginTop: 6, flex: 'none', background: (ESTADOS[x.estado] || ESTADOS.pausado).color }} />
      <span style={{ flex: 1, minWidth: 0 }}>{conAgente && <b>{x.agente.nombre} · </b>}{x.texto}</span>
      <span style={{ flex: 'none', color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>{haceCuanto(x.t)}</span>
    </div>
  ));
}

// Pantalla completa: cifras (tocarlas filtra), tabla de agentes y actividad de todos
function PanelControl({ lista, onAgente, onArea }) {
  const { theme } = useTheme();
  const [filtro, setFiltro] = useState(null);
  const n = conteoEstados(lista), act = actividadDe(lista);
  const filas = filtro ? lista.filter((a) => estadoDe(a) === filtro) : lista;
  const cifra = (e) => ({ eti: ESTADOS[e].varios, v: n[e], color: n[e] ? ESTADOS[e].color : theme.textMuted, sub: filtro === e ? 'Mostrando sólo estos' : null, onClick: n[e] ? () => setFiltro((f) => (f === e ? null : e)) : undefined, aria: `${ESTADOS[e].varios}: ${n[e]}` });
  const caja = { background: RELLENO, borderRadius: 20, padding: 14, minWidth: 0 };
  const celda = { padding: '9px 10px', fontSize: 12.5, textAlign: 'left', verticalAlign: 'top' };
  return (
    <Recuadro>
      <Cifras cols={6} cifras={[
        { pro: true, eti: 'Agentes', v: lista.length, nota: lista.length ? (n.esperando ? `${n.esperando} ${n.esperando === 1 ? 'necesita' : 'necesitan'} algo de ti` : 'Ninguno necesita nada de ti') : 'Aún no hay ninguno dado de alta', onClick: filtro ? () => setFiltro(null) : undefined },
        cifra('esperando'), cifra('trabajando'), cifra('terminado'), cifra('falla'),
      ]} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10, alignItems: 'flex-start' }}>
        <div style={{ ...caja, flex: '2 1 460px', overflowX: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}><b style={{ fontFamily: TYPO.fontDisplay, fontSize: 15 }}>Agentes</b>{filtro && <Pill tone={ESTADOS[filtro].tone} onClick={() => setFiltro(null)} title="Quitar filtro">{ESTADOS[filtro].varios} ×</Pill>}</div>
          {filas.length ? (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['Agente', 'Área', 'Estado', 'En qué va', 'Movimiento'].map((h) => <th key={h} style={{ ...celda, padding: '4px 10px', fontSize: 11.5, fontWeight: 600, color: theme.textMuted }}>{h}</th>)}</tr></thead>
              <tbody>{filas.map((a) => (
                <tr key={a.id}>
                  <td style={celda}><button type="button" onClick={() => onAgente(a)} title="Verlo en la oficina" style={{ border: 0, padding: 0, background: 'transparent', color: theme.accent, font: `600 13px ${TYPO.fontText}`, cursor: 'pointer', textAlign: 'left' }}>{a.nombre}</button><div style={{ color: theme.textMuted, fontSize: 11.5 }}>{a.hace}</div></td>
                  <td style={celda}><button type="button" onClick={() => onArea(a.area)} style={{ border: 0, padding: 0, background: 'transparent', color: theme.text, font: `500 12.5px ${TYPO.fontText}`, cursor: 'pointer', textAlign: 'left' }}>{areaPorId[a.area].titulo}</button></td>
                  <td style={celda}><EstadoPill a={a} /></td>
                  <td style={celda}>{a.tarea || '—'}</td>
                  <td style={{ ...celda, whiteSpace: 'nowrap', color: theme.textMuted }}>{haceCuanto(a.cuando)}</td>
                </tr>))}</tbody>
            </table>
          ) : <Vacio icon={Bot} {...SIN_AGENTES} />}
        </div>
        <div style={{ ...caja, flex: '1 1 280px' }}>
          <b style={{ fontFamily: TYPO.fontDisplay, fontSize: 15 }}>Actividad</b>
          {act.length ? <div style={{ marginTop: 6 }}><Actividad filas={act} conAgente /></div> : <Vacio compacto icon={History} titulo="Sin actividad" sub="Aquí quedará lo que haga cada agente, lo más reciente primero." />}
        </div>
      </div>
    </Recuadro>
  );
}
