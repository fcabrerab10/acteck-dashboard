// Submayoreo · Potenciales (5.0.85 · 2026-12-28). Sólo super admin. Una vista para web y celular (`movil`).
// Arriba «En el radar»: clientes que Fernando sigue sin convenio (distribuidores con radar = true; no cuentan en la
// lista de Distribuidores). Abajo «Sin identificar»: números de cliente que le compran a un mayorista y no están
// ligados a nadie; cada uno se asigna a un distribuidor, se empieza a seguir o se marca «no es».
import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { Recuadro, Cifras, RELLENO } from '../../../components/kit/EstiloV5';
import { Cargando, toast } from '../../../components/kit';
import { MontoAuto } from '../../../components/kit/Monto';
import { moneyCompact } from '../../../lib/format';
import { usePotenciales, usePotencialSkus, asignarPotencial, seguirCliente, descartarPotencial, restaurarPotencial, dejarDeSeguir, guardarDistribuidor } from './datos';
import { armarPotenciales, haceDias, MESES } from './calculo';
import { Caja, Titulo, Tabla, FiltrosBoton, Buscador, Pastilla, PillRitmo, TresMeses, fmtM } from './piezas';

const campo = (theme, ancho) => ({ border: 0, borderRadius: 999, padding: '0 12px', height: 30, width: ancho, maxWidth: '100%', background: theme.surface, color: theme.text, fontSize: 13, fontFamily: 'inherit', outlineColor: theme.accent });
const MINIMOS = [['todos', 'Desde $50K'], ['100000', '$100K o más'], ['300000', '$300K o más'], ['1000000', '$1M o más']];
const diasDe = (ultima, hoy) => (ultima ? Math.round((hoy - new Date(`${ultima}T12:00:00`)) / 86400000) : null);

/** Renglón abierto de un potencial: qué compra y las tres acciones. */
function Abierto({ p, anio, mes, distribuidores, nomMay, ancho }) {
  const { theme } = useTheme();
  const { data: skus, isLoading } = usePotencialSkus(p.numeros, anio, true);
  const [dist, setDist] = useState('');
  const [nombre, setNombre] = useState(p.sinNombre ? '' : p.nombre);
  const [ocupado, setOcupado] = useState(false);
  const hacer = async (fn, okMsg) => { if (ocupado) return; setOcupado(true); try { await fn(); if (okMsg) toast.ok?.(okMsg); } catch (e) { toast.error?.(/duplicate|unique/i.test(String(e.message)) ? 'Alguno de esos números ya está ligado a un distribuidor' : String(e.message || e)); setOcupado(false); } };
  const chico = ancho != null && ancho < 620;
  return (
    <div onClick={(e) => e.stopPropagation()} style={{ background: RELLENO, borderRadius: 16, padding: 12, display: 'grid', gap: 10, whiteSpace: 'normal' }}>
      <div style={{ fontSize: 12.5, color: theme.textMuted, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <TresMeses meses={[2, 1, 0].filter((k) => mes - 1 - k >= 0).map((k) => ({ eti: MESES[mes - 1 - k], v: p.m[mes - 1 - k], actual: k === 0 }))} />
        <span style={{ flex: 1, minWidth: 180 }}>{p.numeros.map((x) => `${nomMay(x.idcliente)} ${x.cliente_codigo} · ${moneyCompact(x.importe)}`).join('   ·   ')}{p.rfc ? `   ·   RFC ${p.rfc}` : ''}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: chico ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))', gap: '2px 18px', fontSize: 12.5 }}>
        {isLoading ? <span style={{ color: theme.textMuted }}>Leyendo lo que compra…</span> : null}
        {(skus || []).map((s) => (
          <div key={s.sku} style={{ display: 'flex', gap: 8, minWidth: 0 }}>
            <b style={{ fontWeight: 600, flex: 'none' }}>{s.sku}</b>
            <span style={{ color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{s.descripcion}</span>
            <span style={{ marginLeft: 'auto', flex: 'none', fontVariantNumeric: 'tabular-nums' }}>{Math.round(s.piezas).toLocaleString('es-MX')} pz · {moneyCompact(s.importe)}</span>
          </div>
        ))}
        {!isLoading && skus && !skus.length ? <span style={{ color: theme.textMuted }}>Sin detalle por SKU</span> : null}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select aria-label="Distribuidor" value={dist} onChange={(e) => setDist(e.target.value)} style={campo(theme, 210)}>
          <option value="">Es de un distribuidor…</option>
          {distribuidores.map((d) => <option key={d.id} value={d.id}>{d.nombre}{d.radar ? ' (radar)' : ''}</option>)}
        </select>
        <Pastilla activo={!!dist} onClick={() => dist && hacer(() => asignarPotencial(dist, p.numeros), 'Asignado; su compra ya cuenta para ese distribuidor')}>Asignar</Pastilla>
        <span style={{ color: theme.textMuted, fontSize: 12.5 }}>o</span>
        <input aria-label="Nombre para seguirlo" placeholder="Nombre para seguirlo" value={nombre} onChange={(e) => setNombre(e.target.value)} style={campo(theme, 210)} />
        <Pastilla activo={!!nombre.trim()} onClick={() => nombre.trim() && hacer(() => seguirCliente({ nombre, rfc: p.rfc, estado: p.estado, numeros: p.numeros }), 'Ya lo sigues: está en «En el radar»')}>Seguir sin convenio</Pastilla>
        <span style={{ marginLeft: 'auto' }}><Pastilla onClick={() => hacer(async () => { await descartarPotencial(p.numeros, p.nombre); toast.ok?.('Ya no sale en la lista', { ms: 6000, accion: 'Deshacer', onAccion: () => restaurarPotencial(p.numeros) }); }, undefined)} title="No es submayoreo: deja de salir en la lista">No es</Pastilla></span>
      </div>
    </div>
  );
}

/** Alta a mano de un cliente en el radar (número de cliente opcional). */
function NuevoRadar({ mayoristas, onListo }) {
  const { theme } = useTheme();
  const [v, setV] = useState({ nombre: '', estado: '', notas: '', may: '', cod: '' });
  const [ocupado, setOcupado] = useState(false);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  const listo = v.nombre.trim() && (!v.cod.trim() || v.may);
  const guardar = async () => {
    if (!listo || ocupado) return;
    setOcupado(true);
    try {
      await seguirCliente({ nombre: v.nombre, estado: v.estado.trim() || null, notas: v.notas.trim() || null, numeros: v.cod.trim() ? [{ idcliente: Number(v.may), cliente_codigo: v.cod.trim() }] : [] });
      toast.ok?.('Ya lo sigues'); onListo();
    } catch (e) { toast.error?.(/duplicate|unique/i.test(String(e.message)) ? 'Ese número ya está ligado a un distribuidor' : String(e.message || e)); setOcupado(false); }
  };
  return (
    <div style={{ background: RELLENO, borderRadius: 16, padding: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
      <input autoFocus aria-label="Nombre" placeholder="Nombre del cliente" value={v.nombre} onChange={set('nombre')} style={campo(theme, 220)} />
      <input aria-label="Estado" placeholder="Estado" value={v.estado} onChange={set('estado')} style={campo(theme, 130)} />
      <select aria-label="Mayorista" value={v.may} onChange={set('may')} style={campo(theme, 150)}>
        <option value="">Mayorista (opcional)</option>
        {mayoristas.map((m) => <option key={m.idcliente} value={m.idcliente}>{m.nombre}</option>)}
      </select>
      <input aria-label="Número de cliente" placeholder="Número de cliente (opcional)" value={v.cod} onChange={set('cod')} style={campo(theme, 190)} />
      <input aria-label="Notas" placeholder="Notas: por qué lo sigo" value={v.notas} onChange={set('notas')} onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} style={{ ...campo(theme, 260), flex: '1 1 200px' }} />
      <Pastilla activo={!!listo} onClick={guardar}>Seguir</Pastilla>
      <Pastilla onClick={onListo}>Cancelar</Pastilla>
    </div>
  );
}

export default function Potenciales({ data, lista = [], anio, mes, hoy = new Date(), onAbrirDist, movil = false }) {
  const { theme } = useTheme();
  const { data: filas, isLoading, error } = usePotenciales(anio);
  const [q, setQ] = useState('');
  const [f, setF] = useState({ minimo: '100000', mayorista: 'todos', estado: 'todos', frecuencia: 'todos' });
  const [abierto, setAbierto] = useState(null);
  const [nuevo, setNuevo] = useState(false);

  const nomMay = useMemo(() => { const m = new Map(data.mayoristas.map((x) => [x.idcliente, x.nombre])); return (id) => m.get(id) || `#${id}`; }, [data.mayoristas]);
  const todos = useMemo(() => armarPotenciales(filas || []), [filas]);
  const filtrados = useMemo(() => {
    const t = q.trim().toLowerCase();
    const min = f.minimo === 'todos' ? 0 : Number(f.minimo);
    return todos.filter((p) => p.importe >= min
      && (f.mayorista === 'todos' || p.mayIds.includes(Number(f.mayorista)))
      && (f.estado === 'todos' || p.estado === f.estado)
      && (f.frecuencia === 'todos' || (f.frecuencia === 'seguido' ? p.meses >= 6 : p.meses < 6))
      && (!t || `${p.nombre} ${p.rfc || ''} ${p.numeros.map((x) => x.cliente_codigo).join(' ')}`.toLowerCase().includes(t)));
  }, [todos, q, f]);
  const radar = useMemo(() => lista.filter((r) => r.radar).sort((a, b) => b.ytd - a.ytd), [lista]);

  if (isLoading) return <Cargando pantalla="analisisClientes" />;
  if (error) return <Recuadro><div style={{ padding: 16, color: theme.red }}>No se pudo leer Potenciales: {String(error.message || error)}</div></Recuadro>;

  const de100 = todos.filter((p) => p.importe >= 100000);
  const suma = (a) => a.reduce((s, p) => s + p.importe, 0);
  const grupos = [
    { id: 'minimo', label: `Compra de ${anio}`, valor: f.minimo, opciones: MINIMOS.slice(1) },
    { id: 'mayorista', label: 'Mayorista', valor: f.mayorista, opciones: data.mayoristas.filter((m) => todos.some((p) => p.mayIds.includes(m.idcliente))).map((m) => [String(m.idcliente), m.nombre]) },
    { id: 'estado', label: 'Estado', valor: f.estado, opciones: [...new Set(todos.map((p) => p.estado).filter(Boolean))].sort().map((e) => [e, e]) },
    { id: 'frecuencia', label: 'Frecuencia', valor: f.frecuencia, opciones: [['seguido', 'Compra seguido (6 meses o más)'], ['poco', 'Menos de 6 meses']] },
  ];

  const colsRadar = [
    { k: 'nombre', t: 'Cliente', izq: true, valor: (r) => r.nombre, max: 200, render: (r) => <span title={r.d.notas || r.nombre}><b style={{ fontWeight: 600 }}>{r.nombre}</b>{r.d.notas ? <span style={{ color: theme.textMuted }}> · {r.d.notas}</span> : null}</span> },
    { desde: 520, k: 'mesV', t: 'Mes', valor: (r) => r.mesV, render: (r) => fmtM(r.mesV) },
    { k: 'ytd', t: 'Año', valor: (r) => r.ytd, render: (r) => <b style={{ fontWeight: 600 }}>{r.d && !data.numeros.some((x) => x.distribuidor_id === r.id) ? <span style={{ color: theme.textMuted, fontWeight: 400 }}>sin número</span> : fmtM(r.ytd)}</b> },
    { desde: 700, k: 'skus', t: 'SKUs', valor: (r) => r.skus },
    { desde: 600, k: 'dias', t: 'Última compra', valor: (r) => (r.dias == null ? null : -r.dias), render: (r) => <span style={{ color: theme.textMuted }}>{haceDias(r.dias)}</span> },
    { desde: 440, k: 'ritmo', t: 'Ritmo', valor: (r) => (r.ritmo ? r.ritmo.pct ?? 1e6 : null), render: (r) => <PillRitmo ritmo={r.ritmo} /> },
    { desde: 860, k: 'acc', t: '', render: (r) => (
      <span onClick={(e) => e.stopPropagation()} style={{ display: 'inline-flex', gap: 6 }}>
        <Pastilla title="Ya tiene convenio: pasa a la lista de Distribuidores" onClick={async () => { try { await guardarDistribuidor(r.id, { radar: false, fase: 'Activo' }); toast.ok?.('Pasó a Distribuidores; ponle su convenio y cuota en Control'); } catch (e) { toast.error?.(String(e.message || e)); } }}>Ya es distribuidor</Pastilla>
        <Pastilla onClick={async () => { if (!window.confirm(`¿Dejar de seguir a ${r.nombre}? Sus números vuelven a la lista de sin identificar.`)) return; try { await dejarDeSeguir(r.id); toast.ok?.('Ya no lo sigues'); } catch (e) { toast.error?.(String(e.message || e)); } }}>Dejar de seguir</Pastilla>
      </span>) },
  ];

  const cols = [
    { k: 'nombre', t: 'Cliente', izq: true, valor: (p) => p.nombre, max: 250, render: (p) => <span title={p.nombre}><b style={{ fontWeight: 600, color: p.sinNombre ? theme.textMuted : undefined }}>{p.nombre}</b></span> },
    { desde: 560, k: 'may', t: 'Mayorista', izq: true, max: 190, valor: (p) => nomMay(p.mayIds[0]), render: (p) => <span style={{ color: theme.textMuted }}>{p.mayIds.map(nomMay).join(' · ')}</span> },
    { desde: 820, k: 'estado', t: 'Estado', izq: true, max: 140, valor: (p) => p.estado || '', render: (p) => <span style={{ color: theme.textMuted }}>{p.estado || '—'}</span> },
    { k: 'importe', t: `Compra ${anio}`, valor: (p) => p.importe, render: (p) => <b style={{ fontWeight: 600 }}>{moneyCompact(p.importe)}</b> },
    { desde: 420, k: 'meses', t: 'Meses', title: 'Meses del año con compra', valor: (p) => p.meses, render: (p) => <span style={{ color: p.meses >= 6 ? theme.text : theme.textMuted }}>{p.meses} de 12</span> },
    { desde: 880, k: 'skus', t: 'SKUs', valor: (p) => p.skus },
    { desde: 780, k: 'ultima', t: 'Última compra', valor: (p) => p.ultima || '', render: (p) => <span style={{ color: theme.textMuted }}>{haceDias(diasDe(p.ultima, hoy))}</span> },
  ];

  return (
    <Recuadro>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14 }}>
        <Cifras cols={movil ? undefined : 5} movil={movil} cifras={[
          { pro: true, eti: `Sin identificar con $100K o más · ${anio}`, v: de100.length, sub: <>compran <MontoAuto v={suma(de100)} /> entre todos</> },
          { eti: 'Compran seguido', v: de100.filter((p) => p.meses >= 6).length, sub: 'con compra en 6 meses o más' },
          { eti: 'Arriba de $300K', v: todos.filter((p) => p.importe >= 300000).length, sub: 'los primeros a revisar' },
          { eti: 'En el radar', v: radar.length, sub: radar.length ? `${moneyCompact(radar.reduce((s, r) => s + r.ytd, 0))} en el año` : 'clientes que sigues sin convenio' },
        ]} />

        <Caja>
          <Titulo nota="clientes que sigues sin convenio; no cuentan en Distribuidores"
            derecha={<Pastilla activo onClick={() => setNuevo(true)}><Plus size={13} />Seguir cliente</Pastilla>}>En el radar</Titulo>
          {nuevo ? <NuevoRadar mayoristas={data.mayoristas} onListo={() => setNuevo(false)} /> : null}
          {radar.length
            ? <Tabla columnas={colsRadar} filas={radar} onFila={(r) => onAbrirDist?.(r.id)} alto={radar.length > 8 ? 300 : undefined} lote={500} />
            : <div style={{ fontSize: 13, color: theme.textMuted }}>Todavía no sigues a nadie. Agrega uno con «Seguir cliente» o desde la lista de abajo.</div>}
        </Caja>

        <div>
          <Titulo nota="números de cliente que le compran a un mayorista y no están ligados a ningún distribuidor">Sin identificar</Titulo>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
            <Buscador valor={q} onCambio={setQ} placeholder="Buscar nombre, RFC o número…" ancho={260} />
            <FiltrosBoton grupos={grupos} onCambio={(id, v) => setF((x) => ({ ...x, [id]: v }))} />
            <span style={{ marginLeft: 'auto', fontSize: 12, color: theme.textMuted }}>{filtrados.length} clientes · {moneyCompact(suma(filtrados))} · CT, PCH y Arroba no mandan nombre</span>
          </div>
          <Tabla columnas={cols} filas={filtrados} filaKey={(p) => p.key} alto={movil ? 460 : 440} lote={500}
            onFila={(p) => setAbierto((a) => (a === p.key ? null : p.key))} expandida={abierto}
            renderExpandida={(p, { ancho }) => <Abierto key={p.key} p={p} anio={anio} mes={mes} distribuidores={data.distribuidores} nomMay={nomMay} ancho={ancho} />}
            vacio="Ningún cliente sin identificar con esos filtros" />
        </div>
      </div>
    </Recuadro>
  );
}
