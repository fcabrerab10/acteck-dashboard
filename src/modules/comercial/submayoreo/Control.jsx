// Submayoreo · Control: la lista de distribuidores se edita aquí (ejecutivo, convenio, cuota, números de cliente
// con cada mayorista). Se guarda al salir del campo. Cambiar un número de cliente recalcula la compra.
import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { Recuadro, Cifras, RELLENO } from '../../../components/kit/EstiloV5';
import { toast } from '../../../components/kit';
import { moneyCompact, money } from '../../../lib/format';
import { guardarDistribuidor, guardarCuota, guardarCuotaAnual, agregarNumero, quitarNumero } from './datos';
import { MESES } from './calculo';
import { Caja, Titulo, Tabla, Buscador, Pastilla } from './piezas';

const CONVENIOS = ['sin convenio', 'abierto', 'cerrado CT', 'cerrado CVA', 'cerrado Techsmart', 'cerrado Unicom'];
const FASES = ['En el radar', 'Mapeado', 'Contactado', 'En evaluación', 'Activo', 'Key account', 'Inactivo'];

function Campo({ valor, onGuardar, ancho = 150, numero = false, lista, opciones, placeholder }) {
  const { theme } = useTheme();
  const [v, setV] = useState(null);
  const actual = v ?? (valor ?? '');
  const est = { border: 0, borderRadius: 8, padding: '4px 8px', background: RELLENO, color: theme.text, fontSize: 13, fontFamily: 'inherit', width: ancho, textAlign: numero ? 'right' : 'left', outlineColor: theme.accent };
  const salir = async () => {
    if (v == null || String(v) === String(valor ?? '')) { setV(null); return; }
    try { await onGuardar(numero ? Number(String(v).replace(/[^0-9.]/g, '')) || 0 : String(v).trim()); toast.ok?.('Guardado'); } catch (e) { toast.error?.(`No se guardó: ${e.message || e}`); }
    setV(null);
  };
  if (opciones) {
    return (
      <select value={valor || ''} onClick={(e) => e.stopPropagation()} onChange={async (e) => { try { await onGuardar(e.target.value); toast.ok?.('Guardado'); } catch (err) { toast.error?.(`No se guardó: ${err.message || err}`); } }} style={est}>
        <option value="">—</option>
        {opciones.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  return <input value={numero && v == null ? (Number(actual) ? Math.round(Number(actual)).toLocaleString('es-MX') : '') : actual} list={lista} placeholder={placeholder} inputMode={numero ? 'decimal' : undefined}
    onClick={(e) => e.stopPropagation()} onFocus={() => setV(numero ? String(Math.round(Number(valor) || 0) || '') : String(valor ?? ''))} onChange={(e) => setV(e.target.value)} onBlur={salir}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setV(null); e.currentTarget.blur(); } }} style={est} />;
}

export default function Control({ data, anio, movil = false }) {
  const { theme } = useTheme();
  const [q, setQ] = useState('');
  const [abierta, setAbierta] = useState(null);
  const [nuevo, setNuevo] = useState({ may: '', cod: '' });
  const [ocupado, setOcupado] = useState(false);
  const { distribuidores, numeros, cuotas, mayoristas, filas } = data;

  const info = useMemo(() => {
    const cu = new Map(), nu = new Map(), compra = new Map();
    for (const c of cuotas) if (c.anio === anio) { if (!cu.has(c.distribuidor_id)) cu.set(c.distribuidor_id, Array(12).fill(0)); cu.get(c.distribuidor_id)[c.mes - 1] = Number(c.cuota) || 0; }
    for (const x of numeros) { if (!nu.has(x.distribuidor_id)) nu.set(x.distribuidor_id, []); nu.get(x.distribuidor_id).push(x); }
    for (const f of filas) if (f.anio === anio) { const k = `${f.distribuidor_id}|${f.idcliente}`; compra.set(k, (compra.get(k) || 0) + (Number(f.importe) || 0)); }
    return { cu, nu, compra };
  }, [cuotas, numeros, filas, anio]);

  const nomMay = useMemo(() => new Map(mayoristas.map((m) => [m.idcliente, m.nombre])), [mayoristas]);
  const ejecutivos = useMemo(() => [...new Set(distribuidores.map((d) => d.ejecutivo).filter(Boolean))].sort(), [distribuidores]);
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase();
    return distribuidores.filter((d) => !t || `${d.nombre} ${d.alias || ''} ${d.rfc || ''} ${d.ejecutivo || ''}`.toLowerCase().includes(t))
      .map((d) => ({ ...d, cuotasMes: info.cu.get(d.id) || Array(12).fill(0), nums: info.nu.get(d.id) || [] }))
      .map((d) => ({ ...d, cuotaAnual: d.cuotasMes.reduce((s, v) => s + v, 0) }));
  }, [distribuidores, info, q]);

  const totalCuota = lista.reduce((s, d) => s + d.cuotaAnual, 0);
  const sinNumeros = distribuidores.filter((d) => !(info.nu.get(d.id) || []).length).length;
  const sinCuota = lista.filter((d) => d.cuotaAnual <= 0).length;

  const g = (id, campo) => (v) => guardarDistribuidor(id, { [campo]: v || null });
  const columnas = [
    { k: 'nombre', t: 'Distribuidor', izq: true, valor: (r) => r.nombre, render: (r) => <Campo valor={r.nombre} onGuardar={g(r.id, 'nombre')} ancho={200} /> },
    { desde: 560, k: 'ejecutivo', t: 'Ejecutivo', izq: true, valor: (r) => r.ejecutivo || '', render: (r) => <Campo valor={r.ejecutivo} onGuardar={g(r.id, 'ejecutivo')} lista="sub-ejecutivos" ancho={128} /> },
    { desde: 1080, k: 'coordinador', t: 'Coordinador', izq: true, valor: (r) => r.coordinador || '', render: (r) => <Campo valor={r.coordinador} onGuardar={g(r.id, 'coordinador')} lista="sub-coordinadores" ancho={128} /> },
    { desde: 640, k: 'convenio', t: 'Convenio', izq: true, valor: (r) => r.convenio || '', render: (r) => <Campo valor={r.convenio} onGuardar={g(r.id, 'convenio')} opciones={CONVENIOS} ancho={118} /> },
    { desde: 790, k: 'fase', t: 'Fase', izq: true, valor: (r) => r.fase || '', render: (r) => <Campo valor={r.fase} onGuardar={g(r.id, 'fase')} opciones={FASES} ancho={108} /> },
    { k: 'cuotaAnual', t: `Cuota ${anio}`, valor: (r) => r.cuotaAnual, render: (r) => <Campo numero valor={r.cuotaAnual} onGuardar={(v) => guardarCuotaAnual(r.id, anio, v)} ancho={110} />, title: 'Escribir aquí la reparte en doce partes iguales; mes por mes se edita abriendo el renglón' },
    { desde: 880, k: 'rfc', t: 'RFC', izq: true, render: (r) => <Campo valor={r.rfc} onGuardar={g(r.id, 'rfc')} ancho={120} /> },
    { desde: 960, k: 'nums', t: 'Números', valor: (r) => r.nums.length, render: (r) => <span style={{ color: r.nums.length ? theme.textMuted : theme.orange }}>{r.nums.length ? `${r.nums.length} · ${new Set(r.nums.map((x) => x.idcliente)).size} may.` : 'sin números'}</span> },
  ];

  const expandida = (r, { ancho } = {}) => (
    <div onClick={(e) => e.stopPropagation()} style={{ background: RELLENO, borderRadius: 16, padding: '12px 14px', margin: '0 4px', display: 'grid', gap: 12, whiteSpace: 'normal' }}>
      {ancho != null && ancho < 1080 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
          {ancho < 560 ? <label style={{ display: 'grid', gap: 2, fontSize: 11.5, color: theme.textMuted }}>ejecutivo<Campo valor={r.ejecutivo} onGuardar={g(r.id, 'ejecutivo')} lista="sub-ejecutivos" ancho="100%" /></label> : null}
          {ancho < 640 ? <label style={{ display: 'grid', gap: 2, fontSize: 11.5, color: theme.textMuted }}>convenio<Campo valor={r.convenio} onGuardar={g(r.id, 'convenio')} opciones={CONVENIOS} ancho="100%" /></label> : null}
          {ancho < 790 ? <label style={{ display: 'grid', gap: 2, fontSize: 11.5, color: theme.textMuted }}>fase<Campo valor={r.fase} onGuardar={g(r.id, 'fase')} opciones={FASES} ancho="100%" /></label> : null}
          <label style={{ display: 'grid', gap: 2, fontSize: 11.5, color: theme.textMuted }}>coordinador<Campo valor={r.coordinador} onGuardar={g(r.id, 'coordinador')} lista="sub-coordinadores" ancho="100%" /></label>
          <label style={{ display: 'grid', gap: 2, fontSize: 11.5, color: theme.textMuted }}>RFC<Campo valor={r.rfc} onGuardar={g(r.id, 'rfc')} ancho="100%" /></label>
        </div>
      ) : null}
      <div>
        <div style={{ fontSize: 12, color: theme.textMuted, marginBottom: 6 }}>Cuota de {anio} mes por mes</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(86px, 1fr))', gap: 6 }}>
          {MESES.map((m, i) => (
            <label key={m} style={{ display: 'grid', gap: 2, fontSize: 11.5, color: theme.textMuted }}>{m}
              <Campo numero valor={r.cuotasMes[i]} onGuardar={(v) => guardarCuota(r.id, anio, i + 1, v)} ancho="100%" />
            </label>
          ))}
        </div>
      </div>
      <div>
        <div style={{ fontSize: 12, color: theme.textMuted, marginBottom: 6 }}>Su número de cliente con cada mayorista · con esto se reconoce su compra</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {r.nums.slice().sort((a, b) => (nomMay.get(a.idcliente) || '').localeCompare(nomMay.get(b.idcliente) || '')).map((x) => (
            <span key={x.id} style={{ background: theme.surface, borderRadius: 999, padding: '4px 6px 4px 11px', fontSize: 12.5, display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <span style={{ color: theme.textMuted }}>{nomMay.get(x.idcliente) || x.idcliente}</span><b style={{ fontWeight: 600 }}>{x.cliente_codigo}</b>
              <button type="button" disabled={ocupado} aria-label={`Quitar ${x.cliente_codigo}`} title="Quitar" onClick={async () => { if (!window.confirm(`¿Quitar el número ${x.cliente_codigo} de ${r.nombre}? Su compra con ese número deja de contarse.`)) return; setOcupado(true); try { await quitarNumero(x.id); toast.ok?.('Número quitado'); } catch (e) { toast.error?.(String(e.message || e)); } setOcupado(false); }}
                style={{ border: 0, background: RELLENO, color: theme.textMuted, borderRadius: 999, width: 20, height: 20, display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0 }}><X size={11} /></button>
            </span>
          ))}
          <select aria-label="Mayorista" value={nuevo.may} onChange={(e) => setNuevo((n) => ({ ...n, may: e.target.value }))} style={{ border: 0, borderRadius: 999, padding: '5px 10px', background: theme.surface, color: theme.text, fontSize: 12.5, fontFamily: 'inherit' }}>
            <option value="">Mayorista…</option>
            {mayoristas.map((m) => <option key={m.idcliente} value={m.idcliente}>{m.nombre}</option>)}
          </select>
          <input aria-label="Número de cliente" placeholder="Número de cliente" value={nuevo.cod} onChange={(e) => setNuevo((n) => ({ ...n, cod: e.target.value }))} style={{ border: 0, borderRadius: 999, padding: '5px 12px', width: 150, background: theme.surface, color: theme.text, fontSize: 12.5, fontFamily: 'inherit' }} />
          <Pastilla activo={!!(nuevo.may && nuevo.cod.trim())} onClick={async () => {
            if (!nuevo.may || !nuevo.cod.trim() || ocupado) return;
            setOcupado(true);
            try { await agregarNumero(r.id, Number(nuevo.may), nuevo.cod); setNuevo({ may: '', cod: '' }); toast.ok?.('Número agregado; compra recalculada'); } catch (e) { toast.error?.(/duplicate|unique/i.test(String(e.message)) ? 'Ese número ya está ligado a un distribuidor' : String(e.message || e)); }
            setOcupado(false);
          }}><Plus size={12} />{ocupado ? 'Recalculando…' : 'Agregar'}</Pastilla>
        </div>
        <div style={{ fontSize: 12, color: theme.textMuted, marginTop: 8 }}>
          Compra de {anio} por mayorista: {[...new Set(r.nums.map((x) => x.idcliente))].map((idc) => `${nomMay.get(idc) || idc} ${moneyCompact(info.compra.get(`${r.id}|${idc}`) || 0)}`).join(' · ') || '—'}
        </div>
      </div>
    </div>
  );

  const alta = async () => {
    const nombre = window.prompt('Nombre del distribuidor');
    if (!nombre || !nombre.trim()) return;
    try { await guardarDistribuidor(null, { nombre: nombre.trim().toUpperCase(), fase: 'Mapeado' }); toast.ok?.('Distribuidor agregado'); setQ(nombre.trim()); } catch (e) { toast.error?.(String(e.message || e)); }
  };

  return (
    <Recuadro>
      <datalist id="sub-coordinadores">{[...new Set(distribuidores.map((d) => d.coordinador).filter(Boolean))].sort().map((e) => <option key={e} value={e} />)}</datalist>
      <datalist id="sub-ejecutivos">{ejecutivos.map((e) => <option key={e} value={e} />)}</datalist>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14 }}>
        <Cifras cols={movil ? undefined : 4} movil={movil} cifras={[
          { eti: 'Distribuidores', v: distribuidores.length, sub: 'meta 2026: 100' },
          { eti: 'Ejecutivos', v: ejecutivos.length, sub: ejecutivos.map((e) => e.split(' ')[0]).join(' · ') },
          { eti: `Cuota ${anio}`, v: moneyCompact(totalCuota), sub: sinCuota ? `${sinCuota} sin cuota` : 'todos con cuota' },
          { eti: 'Sin número de cliente', v: sinNumeros, color: sinNumeros ? theme.orange : undefined, sub: 'sin número no se reconoce su compra' },
        ]} />
        <Caja>
          <Titulo nota="se edita aquí mismo y guarda al salir del campo · tocar el renglón abre cuota por mes y números de cliente"
            derecha={<Pastilla activo onClick={alta}><Plus size={12} />Distribuidor</Pastilla>}>Distribuidores</Titulo>
          <div style={{ marginBottom: 8 }}><Buscador valor={q} onCambio={setQ} placeholder="Buscar distribuidor, RFC o ejecutivo…" ancho={260} /></div>
          <Tabla columnas={columnas} filas={lista} lote={40} filaKey={(r) => r.id} expandida={abierta} renderExpandida={expandida}
            onFila={(r) => setAbierta((a) => (a === r.id ? null : r.id))}
            pie={{ nombre: `${lista.length} distribuidores`, cuotaAnual: money(totalCuota) }} />
        </Caja>
      </div>
    </Recuadro>
  );
}
