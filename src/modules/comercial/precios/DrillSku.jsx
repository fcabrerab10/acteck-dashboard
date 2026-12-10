// Drill de un SKU en Estrategia de Precios · v5 (2026-12-09). Fernando: «hay que hacerlo más simple; me sirve el precio
// más bajo facturado, a qué clientes se les ha facturado, a qué precios y por cuántas piezas, la tarjeta de si muevo el
// precio y la evolución del precio (en una gráfica pequeña)». Cuatro cuadros, nada más:
//   1 · Precio más bajo facturado (año en curso; por cliente y mes de facturacion_clientes)
//   2 · Evolución del precio (gráfica pequeña: lista y precio promedio facturado, 12 meses o todo)
//   3 · Si muevo el precio (Simulador.jsx, sin cambios)
//   4 · A quién se le ha facturado y a qué precio (3 meses o el año)
// Fuera del drill (sus archivos siguen sin montar): precios por lista con barras, historial en tabla, evolución del año
// con piezas, PanelElasticidad, compartir precio, Competencia, PrecioBajoSku, top clientes y promos aplicadas.
// Margen/costo sólo con `sensible`.
import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Pill, DeltaPill, Boton, Cargando, TablaCompacta, GraficaLineas, Segmented } from '../../../components/kit';
import { RELLENO } from '../../../components/kit/EstiloV5';
import { usePerfil } from '../../../lib/perfilContext';
import { useRoadmap } from '../../../lib/queries';
import { useDrillPrecios, useElasticidadCategoria, useSupuesto, useGuardarSupuesto } from './datos';
import { precioEfectivo, serieHistorico, elasticidadSku, ritmoMensual, facturadoPorCliente, precioMasBajo, serieEvolucion } from './calculo';
import Simulador from './Simulador';
import { ordenarListas, listaLbl, fmtMoney, fmtInt, fmtPctDelta, roadmapTone, N, periodoLbl } from './textos';

function Cuadro({ titulo, derecha, children, style }) {
  const { theme } = useTheme();
  return (
    <div style={{ background: RELLENO, borderRadius: 16, padding: '10px 12px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 12.5, fontWeight: 600, color: theme.text }}>{titulo}</span>
        {derecha}
      </div>
      {children}
    </div>
  );
}

export default function DrillSku({ row, sensible = false, onClose }) {
  const { theme } = useTheme();
  const { data, isLoading, error } = useDrillPrecios(row.sku);
  const [periodo, setPeriodo] = useState('3m');
  const [rango, setRango] = useState('12');
  const perfil = usePerfil();
  const interno = !!perfil?.es_super_admin || (perfil?.tipo && perfil.tipo !== 'externo');
  const anio = new Date().getFullYear();
  const roadmap = useRoadmap();
  const skusCategoria = useMemo(() => (row.categoria ? (roadmap.data || []).filter((r) => r.categoria === row.categoria).map((r) => r.sku) : []), [roadmap.data, row.categoria]);
  const elastCatQ = useElasticidadCategoria(row.categoria, skusCategoria, 'Mayoreo AAA');
  const supuestoQ = useSupuesto(row.categoria);
  const guardarSupuesto = useGuardarSupuesto(row.categoria);

  const calc = useMemo(() => {
    if (!data) return null;
    const { fact, historico, inv } = data;
    const listasSku = ordenarListas([...Object.keys(row.precios || {}), ...(historico || []).map((h) => h.lista)]);
    const hist = serieHistorico(historico, listasSku);
    const ref = precioEfectivo(row.precios, row.promo, row.precios?.['Mayoreo AAA'] != null ? 'Mayoreo AAA' : listasSku.find((l) => row.precios?.[l] != null));
    return { hist, listasSku, costo: sensible ? N(inv?.costo_promedio) : 0, ritmo: ritmoMensual(fact), bajo: precioMasBajo(fact, anio, ref) };
  }, [data, anio, row, sensible]);
  const elast = useMemo(() => (data && calc ? elasticidadSku({ cambios: calc.hist.cambios, fact: data.fact, lista: 'Mayoreo AAA' }) : null), [data, calc]);
  const clientes = useMemo(() => (data ? facturadoPorCliente(data.fact, row.precios, row.promo, { anio, periodo }) : []), [data, row, anio, periodo]);

  const wrap = { padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 8, fontFamily: TYPO.fontText };
  if (isLoading || !calc) return <div style={wrap} onClick={(e) => e.stopPropagation()}><Cargando pantalla="preciosDrill" minHeight={220} /></div>;
  if (error) return <div style={{ ...wrap, color: theme.red || '#FF3B30', fontSize: 12 }}>No se pudo cargar el detalle de {row.sku}: {String(error.message || error)}</div>;

  const listasConPrecio = calc.listasSku.filter((l) => row.precios[l] != null);
  const listaRef = listasConPrecio.includes('Mayoreo AAA') ? 'Mayoreo AAA' : listasConPrecio[0] || null;
  const precioRef = listaRef ? precioEfectivo(row.precios, row.promo, listaRef) : null;
  const naranja = theme.orange || '#FF9500';
  const tenue = { fontSize: 11, color: theme.textMuted };

  // 1 · Precio más bajo facturado
  const bajo = calc.bajo;
  const bajoPct = bajo && precioRef > 0 ? ((bajo.precio - precioRef) / precioRef) * 100 : null;

  // 2 · Evolución (gráfica pequeña)
  const nMeses = rango === '12' ? 12 : 24;
  const serie = serieEvolucion(calc.hist.serie, data.fact, listaRef, { n: nMeses }).map((p) => ({ ...p, x: periodoLbl(p.anio, p.mes) }));
  const conDato = serie.filter((p) => p.lista != null || p.facturado != null);
  const cambiosLista = calc.hist.cambios.filter((c) => c.lista === listaRef);
  const primero = conDato[0], ultimo = conDato[conDato.length - 1];

  const cols = [
    { key: 'cliente', label: 'Cliente', align: 'left', sort: false, maxWidth: 210, render: (r) => <span title={r.cliente} style={{ fontWeight: 500 }}>{r.cliente}</span> },
    { key: 'piezas', label: 'Piezas', render: (r) => fmtInt(r.piezas) },
    { key: 'real', label: 'Precio ⌀', render: (r) => <span style={{ fontWeight: 600 }}>{fmtMoney(r.real)}</span> },
    { key: 'min', label: 'Más bajo', render: (r) => <span style={{ color: r.precioLista > 0 && r.min < r.precioLista * 0.995 ? naranja : undefined }}>{r.min != null ? fmtMoney(r.min) : '—'}</span> },
    { key: 'max', label: 'Más alto', desde: 760, render: (r) => (r.max != null ? fmtMoney(r.max) : '—') },
    { key: 'precioLista', label: 'Su lista', title: 'Precio de la lista que le corresponde', render: (r) => (r.precioLista != null ? <span title={listaLbl(r.lista)}>{fmtMoney(r.precioLista)}</span> : '—') },
    { key: 'difPct', label: 'vs lista', render: (r) => <DeltaPill value={r.difPct} digits={1} /> },
    { key: 'ultimo', label: 'Última', desde: 700, render: (r) => (r.ultimo ? periodoLbl(r.ultimo.anio, r.ultimo.mes) : '—') },
  ];
  const totPz = clientes.reduce((s, c) => s + c.piezas, 0), totMonto = clientes.reduce((s, c) => s + c.monto, 0);

  return (
    <div style={wrap} onClick={(e) => e.stopPropagation()}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, color: theme.text }}>{row.descripcion || row.sku}</span>
          {row.rdmp && <Pill tone={roadmapTone(row.rdmp)} size="xs">{row.rdmp}</Pill>}
          {row.promo && <Pill tone="purple" size="xs" dot>{row.promo.campania} · −{Math.round(row.promo.promo_pct * 100)}%</Pill>}
        </div>
        <Boton icon={X} onClick={onClose} title="Cerrar">Cerrar</Boton>
      </div>

      <div className="precios5-drill" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.5fr)', gap: 8, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <Cuadro titulo="Precio más bajo facturado" derecha={<span style={tenue}>{anio}</span>}>
            {bajo ? (
              <>
                <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 24, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', color: bajoPct != null && bajoPct < -0.5 ? naranja : theme.text }}>{fmtMoney(bajo.precio)}</span>
                <span style={tenue}>{bajo.cliente} · {periodoLbl(bajo.anio, bajo.mes)} · {fmtInt(bajo.piezas)} pz{bajoPct != null ? ` · ${fmtPctDelta(bajoPct, 1)} vs ${listaLbl(listaRef)} ${fmtMoney(precioRef)}` : ''}</span>
              </>
            ) : <span style={tenue}>Sin facturación de este SKU en {anio}.</span>}
          </Cuadro>

          <Cuadro titulo="Evolución del precio" derecha={<Segmented size="sm" value={rango} onChange={setRango} options={[{ id: '12', label: '12 m' }, { id: '24', label: '24 m' }]} />}>
            {conDato.length < 2 ? <span style={tenue}>Aún no hay meses suficientes para trazar la evolución.</span> : (
              <>
                <GraficaLineas datos={serie} formato={fmtMoney} alto={84} compacto desdeCero={false} mostrarMinMax={false}
                  series={[
                    { key: 'lista', label: listaLbl(listaRef || 'Lista'), tipo: 'principal' },
                    { key: 'facturado', label: 'Facturado ⌀', tipo: 'linea', color: naranja },
                    { key: 'piezas', label: 'Piezas', tipo: 'lectura', formato: (v) => (v ? fmtInt(v) : '—') },
                  ]} />
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, ...tenue }}>
                  <span>{primero.x} {fmtMoney(primero.lista ?? primero.facturado)}</span>
                  <span>{ultimo.x} {fmtMoney(ultimo.lista ?? ultimo.facturado)}</span>
                </div>
                <span style={tenue}>{cambiosLista.length
                  ? `${cambiosLista.length} cambio${cambiosLista.length === 1 ? '' : 's'} en ${listaLbl(listaRef)}: ${cambiosLista.slice(-3).map((c) => `${periodoLbl(c.anio, c.mes)} ${fmtPctDelta(c.deltaPct, 1)}`).join(' · ')}`
                  : `Sin cambios registrados en ${listaLbl(listaRef || 'la lista')}${calc.hist.desde ? ' desde ' + periodoLbl(Number(String(calc.hist.desde).slice(0, 4)), Number(String(calc.hist.desde).slice(5, 7))) : ''}.`}</span>
              </>
            )}
          </Cuadro>

          <Simulador row={row} listasConPrecio={listasConPrecio} precioDe={(l) => precioEfectivo(row.precios, row.promo, l)} costo={calc.costo} sensible={sensible}
            ritmo={calc.ritmo} elastSku={elast?.elasticidad ?? null} elastCat={elastCatQ.data?.elasticidad ?? null} supuesto={supuestoQ.data} onGuardarSupuesto={guardarSupuesto} interno={interno} />
        </div>

        <Cuadro titulo="A quién se le ha facturado y a qué precio"
          derecha={<Segmented size="sm" value={periodo} onChange={setPeriodo} options={[{ id: '3m', label: '3 meses' }, { id: 'anio', label: String(anio) }]} />}>
          <TablaCompacta columnas={cols} filas={clientes} rowKey={(r) => r.cliente} dense maxHeight={430} dividir={false}
            vacio={periodo === '3m' ? 'Sin facturación en los últimos 3 meses.' : `Sin facturación en ${anio}.`} />
          {clientes.length > 0 && <span style={tenue}>{clientes.length} cliente{clientes.length === 1 ? '' : 's'} · {fmtInt(totPz)} pz · precio ⌀ {fmtMoney(totMonto / totPz)} · «más bajo» y «más alto» son el promedio de su mejor y peor mes</span>}
        </Cuadro>
      </div>
    </div>
  );
}
