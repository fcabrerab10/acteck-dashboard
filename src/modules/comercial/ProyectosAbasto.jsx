// Proyectos y forecast · v5 (2026-12-14). Fernando: «no la he usado; hazla más sencilla, que se comunique con Propuestas,
// y si subo un proyecto que detecte si alcanza el inventario y, si no, que el S&OP lo considere; quita lo de exportar el
// forecast del CRM».
//
// Una sola vista: lo que está POR CERRAR mes a mes. Entran solas las propuestas guardadas en Propuestas (borrador y
// enviada = probable; facturada = cerrada) y los proyectos que se capturan aquí. Para cada uno se calcula si alcanza
// el inventario disponible + el tránsito que llega a tiempo; lo que falta sale en «Qué falta comprar» y el sugerido
// del S&OP lo toma solo (proyectos/calculo.js#conFaltantesDeProyectos). Fuera: Matriz SKU × mes, Historial y la vista
// Forecast del CRM (sus archivos siguen en proyectos/ sin montar).
import React, { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { usePerfil } from '../../lib/perfilContext';
import { puedeEditarPestanaGlobal } from '../../lib/permisos';
import { int } from '../../lib/format';
import { Pill, Boton, Cargando, toast, AccionesCabecera, ControlesCabecera, useEnCabecera } from '../../components/kit';
import { MontoAuto } from '../../components/kit/Monto';
import { Recuadro, Cifras } from '../../components/kit/EstiloV5';
import ExportMenu from '../../components/ExportMenu';
import FrescuraPill from '../../components/FrescuraPill';
import { exportarExcel } from '../../lib/exportar';
import {
  calcular, tablero as construirTablero, detalleSku, esPropuesta, ESTADOS_DEMANDA,
  mesesHorizonte, arribosDeTransito, CLIENTES, CLIENTE_LABEL, PROB_LABEL, claveMes,
} from './proyectos/calculo';
import { pctCorto, COLUMNAS_COMPRAS, COLUMNAS_PROYECTOS } from './proyectos/textos';
import { useDemanda, useAbasto, crearProyecto, actualizarProyecto, eliminarProyecto, guardarLinea, eliminarLinea } from './proyectos/datos';
import Tablero from './proyectos/Tablero';
import QueFaltaComprar from './proyectos/QueFaltaComprar';
import HojaProyecto from './proyectos/HojaProyecto';
import HojaSku from './proyectos/HojaSku';

const navegar = (detail) => window.dispatchEvent(new CustomEvent('acteck:navegar', { detail }));

export default function ProyectosAbasto({ inicial = null }) {
  const { theme } = useTheme();
  const enCabecera = useEnCabecera(); // con cabecera común, la barra de control sube ahí
  const perfil = usePerfil();
  const puedeEditar = puedeEditarPestanaGlobal(perfil, 'forecast_reservas');
  const rootRef = useRef(null);
  const hoy = useMemo(() => new Date(), []);
  const horizonte = useMemo(() => mesesHorizonte(hoy, 6), [hoy]);

  // ── Estado de la UI ──
  const [clientes, setClientes] = useState(() => new Set());
  const [hojaProyecto, setHojaProyecto] = useState(null);   // { proyecto } | { nuevo:true, mesClave }
  // Una alerta de arribo (meta.proyecto_id) abre directo la hoja del proyecto.
  useEffect(() => { if (inicial?.proyectoId) setHojaProyecto({ proyectoId: inicial.proyectoId }); }, [inicial?.proyectoId]);
  const [skuAbierto, setSkuAbierto] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  // ── Datos ──
  const pr = useDemanda();
  const ab = useAbasto();

  const stock = useMemo(() => {
    const m = new Map();
    for (const r of ab.data?.inventario || []) if (r.sku) m.set(r.sku, Number(r.disponible ?? r.inventario) || 0);
    return m;
  }, [ab.data]);
  const arribos = useMemo(() => arribosDeTransito(ab.data?.transito || []), [ab.data]);

  const res = useMemo(() => calcular({
    proyectos: pr.data?.proyectos || [],
    lineas: pr.data?.lineas || [],
    inventario: ab.data?.inventario || [],
    transito: ab.data?.transito || [],
    leadTimes: ab.data?.leadTimes || [],
    leadProveedor: ab.data?.leadProveedor || [],
    descripciones: ab.data?.descripciones || null,
    meses: horizonte, hoy,
    filtros: { clientes: clientes.size ? [...clientes] : null },
  }), [pr.data, ab.data, horizonte, hoy, clientes]);

  const columnas = useMemo(() => construirTablero(res), [res]);
  const proyectoAbierto = useMemo(
    () => (hojaProyecto?.proyectoId ? res.porProyecto.find((p) => p.id === hojaProyecto.proyectoId) || null : null),
    [hojaProyecto, res],
  );
  const detalle = useMemo(() => (skuAbierto ? detalleSku(res, skuAbierto) : null), [skuAbierto, res]);

  const cargando = pr.isLoading || ab.isLoading;

  // ── Escrituras ──
  const conError = useCallback(async (fn, okMsg) => {
    setOcupado(true);
    try { const r = await fn(); if (okMsg) toast.ok(okMsg); return r; }
    catch (e) { toast.error(e?.message || 'No se pudo guardar'); return null; }
    finally { setOcupado(false); }
  }, []);

  const moverAMes = (id, anio, mes) => {
    const p = res.porProyecto.find((x) => x.id === id);
    if (!p || (p.anio === anio && p.mes === mes)) return;
    conError(() => actualizarProyecto(id, { anio, mes }), `“${p.nombre}” se movió a ${horizonte.find((m) => m.clave === claveMes(anio, mes))?.labelLargo || `${mes}/${anio}`}`);
  };
  const moverRelativo = (p, delta) => {
    if (!p.anio || !p.mes) return;
    const d = new Date(Date.UTC(p.anio, p.mes - 1 + delta, 1));
    moverAMes(p.id, d.getUTCFullYear(), d.getUTCMonth() + 1);
  };

  const reservarTodo = (p) => conError(async () => {
    for (const l of p.lineas || []) {
      const falta = (p.faltantes || []).find((f) => f.sku === l.sku)?.faltante || 0;
      const respaldo = Math.max(0, Number(l.piezas || 0) - falta);
      if (respaldo !== Number(l.reservado || 0)) await guardarLinea(p.id, { sku: l.sku, piezas: l.piezas, reservado: respaldo });
    }
  }, 'Piezas con respaldo marcadas como reservadas');

  const excelCompras = async () => {
    await exportarExcel({
      titulo: 'Proyectos y forecast',
      hojas: [
        { nombre: 'Qué falta comprar', columnas: COLUMNAS_COMPRAS, filas: res.comprasSugeridas },
        {
          nombre: 'Proyectos',
          columnas: COLUMNAS_PROYECTOS,
          filas: res.porProyecto.map((p) => ({
            ...p,
            clienteLabel: CLIENTE_LABEL[p.cliente] || p.cliente,
            mesLabel: p.anio && p.mes ? horizonte.find((m) => m.clave === p.clave)?.labelLargo || `${p.mes}/${p.anio}` : '—',
            probLabel: PROB_LABEL[p.probabilidad] || p.probabilidad,
          })),
        },
      ],
    });
  };

  if (cargando) return <Cargando pantalla="proyectos" />;

  const r = res.resumen;
  const abrir = (p) => (esPropuesta(p) ? navegar({ pagina: 'propuestas', clienteKey: p.cliente }) : setHojaProyecto({ proyectoId: p.id }));
  const activos = res.porProyecto.filter((p) => ESTADOS_DEMANDA.includes(p.probabilidad));
  const nPrp = activos.filter(esPropuesta).length, nProy = activos.length - nPrp;
  const montoDe = (m) => columnas.find((c) => c.clave === m.clave)?.monto || 0;
  const cuantosDe = (m) => { const n = (columnas.find((c) => c.clave === m.clave)?.proyectos || []).filter((p) => ESTADOS_DEMANDA.includes(p.probabilidad)).length; return n ? `${n} por cerrar` : 'nada todavía'; };
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const rojo = theme.red || '#FF3B30', naranja = theme.orange || '#FF9500', verde = theme.green || '#34C759';
  const cifras = [
    { pro: true, eti: `Por cerrar · ${horizonte[0].label} a ${horizonte.at(-1).label}`, v: <MontoAuto v={r.monto || 0} />,
      sub: `${plural(nPrp, 'propuesta', 'propuestas')} y ${plural(nProy, 'proyecto', 'proyectos')} · ${int(r.piezas)} pz`,
      nota: r.sinPrecio ? `${plural(r.sinPrecio, 'línea', 'líneas')} sin precio no suman` : null,
      extra: <div style={{ marginTop: 6 }}><FrescuraPill pantalla="proyectos" inverso /></div> },
    { eti: horizonte[0].labelLargo || horizonte[0].label, v: <MontoAuto v={montoDe(horizonte[0])} />, sub: cuantosDe(horizonte[0]) },
    { eti: horizonte[1].labelLargo || horizonte[1].label, v: <MontoAuto v={montoDe(horizonte[1])} />, sub: cuantosDe(horizonte[1]) },
    { eti: 'Cubierto', v: pctCorto(r.cubiertoPct), progress: r.cubiertoPct ?? undefined, color: r.cubiertoPct == null ? undefined : r.cubiertoPct >= 99.5 ? verde : r.cubiertoPct >= 70 ? naranja : rojo, sub: 'inventario + tránsito a tiempo' },
    { eti: 'Por comprar', v: int(r.skusPorComprar), chico: 'SKUs', color: r.vencidos ? rojo : undefined,
      sub: r.skusPorComprar ? `${int(r.piezasPorComprar)} pz${r.vencidos ? ` · ${r.vencidos} ya vencido${r.vencidos === 1 ? '' : 's'}` : ''}` : 'alcanza para todo' },
  ];
  const nuevoBtn = puedeEditar ? <Boton primario icon={Plus} onClick={() => setHojaProyecto({ nuevo: true, mesClave: horizonte[0].clave })}>Nuevo proyecto</Boton> : null;

  return (
    <div ref={rootRef} data-stagger>
      <Recuadro>
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={enCabecera ? { display: 'none' } : { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <ControlesCabecera>
              <span style={{ display: 'inline-flex', gap: 5 }}>
                {CLIENTES.map((c) => {
                  const on = clientes.has(c.key);
                  return (
                    <Pill key={c.key} tone={on ? 'blue' : 'gray'} dot
                      onClick={() => setClientes((s) => { const n = new Set(s); n.has(c.key) ? n.delete(c.key) : n.add(c.key); return n; })}
                      style={{ cursor: 'pointer' }}>{c.label}</Pill>
                  );
                })}
              </span>
            </ControlesCabecera>
            <span style={{ flex: 1 }} />
            <AccionesCabecera>
              <ExportMenu titulo="Proyectos y forecast" subtitulo={`${activos.length} por cerrar · ${int(r.piezas)} pz`} excel={excelCompras} pdf={{ ref: rootRef }} />
              {nuevoBtn}
            </AccionesCabecera>
          </div>

          <Cifras cifras={cifras} cols={6} />

          {/* El proyecto se captura y se edita aquí mismo, sin hoja lateral */}
          <HojaProyecto enLinea
            abierto={!!hojaProyecto}
            proyecto={proyectoAbierto}
            mesInicial={hojaProyecto?.mesClave}
            horizonte={horizonte}
            catalogoSkus={ab.data?.catalogoSkus || []}
            precios={ab.data?.precios}
            stock={stock} arribos={arribos}
            puedeEditar={puedeEditar} guardando={ocupado}
            onCerrar={() => setHojaProyecto(null)}
            onCrear={(campos) => conError(async () => { const p = await crearProyecto(campos, perfil); setHojaProyecto(p?.id ? { proyectoId: p.id } : null); }, 'Proyecto creado')}
            onActualizar={(id, campos) => conError(async () => { await actualizarProyecto(id, campos); }, 'Proyecto actualizado')}
            onEliminar={(p) => { if (window.confirm(`¿Eliminar “${p.nombre}” y sus SKUs?`)) conError(async () => { await eliminarProyecto(p.id); setHojaProyecto(null); }, 'Proyecto eliminado'); }}
            onGuardarLinea={(id, l) => conError(() => guardarLinea(id, l))}
            onEliminarLinea={(id) => conError(() => eliminarLinea(id), 'SKU quitado')}
            onReservarTodo={reservarTodo}
            onPedirCompra={() => navegar({ pagina: 'forecastClientes' })}
            onAbrirSku={(sku) => setSkuAbierto(sku)} />

          <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(260px, 320px)', gap: 12, alignItems: 'start' }}>
            <Tablero columnas={columnas} puedeEditar={puedeEditar}
              onAbrir={abrir}
              onMoverAMes={(id, anio, mes) => { if (!String(id).startsWith('prp:')) moverAMes(id, anio, mes); }} onMoverRelativo={moverRelativo}
              onNuevo={(anio, mes) => setHojaProyecto({ nuevo: true, mesClave: claveMes(anio, mes) })} />
            <QueFaltaComprar compras={res.comprasSugeridas} onAbrirSku={setSkuAbierto}
              onAbrirSop={() => navegar({ pagina: 'forecastClientes' })} onExcel={excelCompras} />
          </div>
          <div style={{ fontSize: 11.5, color: theme.textMuted, fontFamily: TYPO.fontText, padding: '0 4px' }}>
            Las propuestas llegan solas desde Propuestas (se abren allá); los proyectos se capturan aquí y se arrastran de un mes a otro.
          </div>
        </div>
      </Recuadro>

      <HojaSku
        abierto={!!skuAbierto}
        detalle={detalle}
        descripcion={ab.data?.descripciones?.get(skuAbierto) || null}
        stock={stock} arribos={arribos} puedeEditar={false}
        onCerrar={() => setSkuAbierto(null)}
        onAbrirProyecto={(p) => { setSkuAbierto(null); abrir(p); }}
        onPedirCompra={() => navegar({ pagina: 'forecastClientes' })} />
    </div>
  );
}
