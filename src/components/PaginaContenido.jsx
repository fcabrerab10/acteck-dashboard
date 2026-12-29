// PaginaContenido · qué pantalla corresponde a (pagina, clienteKey).
//
// Esto era el bloque gigante de App.jsx. Se extrajo tal cual (mismas condiciones, mismos
// permisos, mismas props) para que lo pueda montar también `nav/Paneles.jsx` y así un
// monitor panorámico muestre 2, 3 o 4 pantallas a la vez. **El caso de una sola columna
// pasa por aquí igual**, así que no hay dos caminos que se puedan desincronizar.
//
//   <PaginaContenido pagina="sellIn" clienteKey="digitalife" perfil={perfil} onNavegar={…} />
//
// No monta Suspense ni PageTransition: eso lo pone quien lo usa (App o Paneles).
import React, { Suspense, lazy } from 'react';
import { HandCoins } from 'lucide-react';
import { supabase, DB_CONFIGURED } from '../lib/supabase';
import { DIGITALIFE_REAL, NOMBRES_MES, clientes } from '../lib/constants';
import SinAcceso from './SinAcceso';
import CabeceraPantalla, { ProveedorCabecera } from './kit/CabeceraPantalla';
import { seccionDe } from './nav/arbol';
import {
  puedeConfigurar,
  puedeActualizarDatos,
  puedeVerCliente,
  puedeVerPestanaCliente,
  puedeVerPestanaGlobal,
  puedeVerPaginaGlobal,
  puedeVerInicio,
  puedeVerCabina,
} from '../lib/permisos';

// ── Pantallas: React.lazy (cada una su chunk; ver CLAUDE.md §Rendimiento) ──
const HomeClienteV3          = lazy(() => import('../modules/comercial/HomeClienteV3'));
const CreditoCobranza        = lazy(() => import('../modules/comercial/CreditoCobranza'));
const CreditoCobranzaV2      = lazy(() => import('../modules/comercial/CreditoCobranzaV2'));
const PagosUnificados        = lazy(() => import('../modules/comercial/PagosUnificados'));
const EstrategiaProducto     = lazy(() => import('../modules/comercial/EstrategiaProducto'));
const MarketingCliente       = lazy(() => import('../modules/comercial/MarketingCliente'));
const AnalisisCliente        = lazy(() => import('../modules/comercial/AnalisisCliente'));
const AnalisisClientesGlobal = lazy(() => import('../modules/comercial/AnalisisClientesGlobal'));
const SellOutGlobal          = lazy(() => import('../modules/comercial/SellOutGlobal'));
const InventarioGlobal       = lazy(() => import('../modules/comercial/InventarioGlobal'));
const EstrategiaPrecios      = lazy(() => import('../modules/comercial/EstrategiaPrecios'));
const ForecastCliente        = lazy(() => import('../modules/comercial/ForecastCliente'));
const ProyectosAbasto        = lazy(() => import('../modules/comercial/ProyectosAbasto'));
const ActeckPCs              = lazy(() => import('../modules/comercial/pcs/ActeckPCs')); // 2026-11-11
const Submayoreo             = lazy(() => import('../modules/comercial/submayoreo/Submayoreo')); // 2026-12-17 · sólo super admin
const SellInCliente          = lazy(() => import('../modules/comercial/SellInCliente'));
const SellInClienteV2        = lazy(() => import('../modules/comercial/SellInClienteV2'));
const TrackingPedidos        = lazy(() => import('../modules/comercial/TrackingPedidos'));
const SellOutClienteV2       = lazy(() => import('../modules/comercial/SellOutClienteV2'));
const EstadoResultados       = lazy(() => import('../modules/general/EstadoResultados'));
const Inicio                 = lazy(() => import('../modules/general/Inicio'));
const Cabina                 = lazy(() => import('../modules/general/Cabina'));
const VisionGeneral          = lazy(() => import('../modules/comercial/VisionGeneral'));
const ReporteTab             = lazy(() => import('../modules/comercial/ReporteTab'));
const ResumenClientesTab     = lazy(() => import('../modules/comercial/ResumenClientesTab'));
const PropuestasTab          = lazy(() => import('../modules/comercial/PropuestasTab'));
const ForecastClientesTab    = lazy(() => import('../modules/comercial/ForecastClientesTab'));
const TelemetriaPanel        = lazy(() => import('../modules/interno/TelemetriaPanel'));
const HistorialCambios       = lazy(() => import('../modules/interno/HistorialCambios'));
const AxonMexico             = lazy(() => import('../modules/interno/AxonMexico'));
const Configuracion          = lazy(() => import('../modules/configuracion/Configuracion'));
const ActualizacionDatos     = lazy(() => import('../modules/settings/ActualizacionDatos'));
const Agenda                 = lazy(() => import('../modules/agenda5/Agenda5')); // V5 (2026-10-04); la V4 quedó archivada en src/_archivo/agenda-v4 (2026-10-05)
const OficinaAgentes         = lazy(() => import('../modules/ciudad/oficina/Oficina')); // Oficina de los agentes (misma de la Ciudad)
const Ciudad                 = lazy(() => import('../modules/ciudad/Ciudad')); // Acteck Ciudad · three.js sólo aquí
const BandejaAlertas         = lazy(() => import('./BandejaAlertas'));
const Proximamente            = lazy(() => import('./Proximamente')); // Cobranza cerrada por ahora (2026-12-09); CobranzaGlobal.jsx sigue en el repo

function ResumenCuentas() {
  return React.createElement('div', { className: 'p-8' },
    React.createElement('h2', { className: 'text-2xl font-bold mb-4' }, 'Resumen General'),
    React.createElement('p', { className: 'text-gray-500' }, 'Vista de resumen en desarrollo...')
  );
}

// Datos del cliente activo (ventas_mensuales) · igual que antes, pero por instancia:
// así dos columnas con dos clientes distintos no se pisan.
function useClienteConVentas(clienteKey) {
  const [ventasDB, setVentasDB] = React.useState(null);
  const [ver, setVer] = React.useState(0);
  React.useEffect(() => {
    if (!DB_CONFIGURED || !clienteKey) return;
    supabase.from('ventas_mensuales').select('*')
      .eq('cliente', clienteKey).eq('anio', 2026).order('mes')
      .then(({ data }) => setVentasDB(data || []));
  }, [clienteKey, ver]);

  const c = React.useMemo(() => {
    const base = clientes[clienteKey];
    if (!base) return { kpis: {}, pagos: [], promociones: [], minuta: [], pendientes: [], nombre: '', ventas: {} };
    if (!ventasDB || ventasDB.length === 0) return base;
    const sellInMap = {};
    const sellOutMap = {};
    ventasDB.forEach((r) => { sellInMap[r.mes] = r.sell_in; sellOutMap[r.mes] = r.sell_out; });
    const ultimoMes = Math.max(...ventasDB.map((r) => r.mes));
    const lastRow = ventasDB.find((r) => r.mes === ultimoMes);
    const cuotaAcum = Object.entries(DIGITALIFE_REAL.cuota30M)
      .filter(([m]) => parseInt(m) <= ultimoMes)
      .reduce((a, [, v]) => a + v, 0);
    return {
      ...base,
      kpis: {
        ...base.kpis,
        sellInMes: sellInMap[ultimoMes] || base.kpis.sellInMes,
        sellOut: sellOutMap[ultimoMes] || base.kpis.sellOut,
        sellInAcumulado: Object.values(sellInMap).reduce((a, b) => a + b, 0),
        sellOutAcumulado: Object.values(sellOutMap).reduce((a, b) => a + b, 0),
        cuotaAcumulada: cuotaAcum || base.kpis.cuotaAcumulada,
        cuotaMes: DIGITALIFE_REAL.cuota30M[ultimoMes] || base.kpis.cuotaMes,
        cuotaMes25M: DIGITALIFE_REAL.cuota25M[ultimoMes] || base.kpis.cuotaMes25M,
        diasInventario: lastRow?.inventario_dias ?? base.kpis.diasInventario,
        inventarioValor: lastRow?.inventario_valor ?? base.kpis.inventarioValor,
        ultimoMes: NOMBRES_MES[ultimoMes] || base.kpis.ultimoMes,
      },
    };
  }, [clienteKey, ventasDB]);

  return { c, recargar: () => setVer((v) => v + 1) };
}

export default function PaginaContenido({
  pagina,
  clienteKey = null,
  perfil,
  authUser = null,
  mobile = false,
  onNavegar = () => {},
  onCerrarSesion,
  pagosCliente = null,
  extra = null,
  sinCabecera = false, // paneles múltiples: cada hueco ya trae su propia cabecera
}) {
  const { c, recargar } = useClienteConVentas(clienteKey);
  const puedeActualizar = puedeActualizarDatos(perfil);
  const puedeVerConfig = puedeConfigurar(perfil);
  const clientesDinamicos = clientes;

  if (pagina === 'configuracion') {
    if (!puedeVerConfig) return <SinAcceso motivo="Solo el Super Admin puede ver Administración." />;
    const conf = <Configuracion session={{ user: authUser, perfil }} />;
    // Administración también lleva la cabecera común (sus secciones suben a la fila de controles).
    return sinCabecera ? conf : <ProveedorCabecera><CabeceraPantalla seccion={seccionDe('configuracion', null)} />{conf}</ProveedorCabecera>;
  }

  const conCabecera = !sinCabecera && !['inicio', 'agenda', 'ciudad'].includes(pagina);
  const Marco = conCabecera ? ProveedorCabecera : React.Fragment;
  return (
    <Marco>
      {conCabecera && <CabeceraPantalla seccion={seccionDe(pagina, clienteKey)} />}
      {pagina === 'inicio' && !clienteKey && (
        puedeVerCabina(perfil)
          ? (<Cabina onNavegar={onNavegar} inicial={extra} />)
          : <SinAcceso motivo="No tienes acceso a Cabina. Pídele a Fernando que te habilite la Agenda o Visión General." />
      )}
      {pagina === 'resumen' && (
        perfil?.es_super_admin
          ? <>
              <div style={{ marginBottom: 16 }}>
                <Suspense fallback={null}><BandejaAlertas clienteKey={null} onNavegar={onNavegar} /></Suspense>
              </div>
              <ResumenCuentas />
            </>
          : <SinAcceso motivo="No tienes acceso al Resumen general." />
      )}
      {pagina === 'reporte' && (
        perfil?.es_super_admin
          ? <ReporteTab />
          : <SinAcceso motivo="No tienes acceso al Reporte." />
      )}
      {pagina === 'resumenClientes' && (
        puedeVerPestanaGlobal(perfil, 'resumen_clientes')
          ? (<ResumenClientesTab onDrillDown={(k) => onNavegar(k, 'home')} />)
          : <SinAcceso motivo="No tienes acceso al Resumen de Clientes." />
      )}
      {pagina === 'propuestas' && (
        puedeVerPestanaGlobal(perfil, 'propuestas')
          ? (<PropuestasTab />)
          : <SinAcceso motivo="No tienes acceso a Propuestas." />
      )}
      {pagina === 'estadoResultados' && (
        puedeVerPestanaGlobal(perfil, 'estado_resultados')
          ? (<EstadoResultados />)
          : <SinAcceso motivo="No tienes acceso a Estado de Resultados." />
      )}
      {pagina === 'visionGeneral' && (
        puedeVerPestanaGlobal(perfil, 'vision_general')
          ? ((puedeVerInicio(perfil) ? <Inicio onNavegar={onNavegar} vistaInicial="anio" /> : <VisionGeneral />))
          : <SinAcceso motivo="No tienes acceso a Visión General." />
      )}
      {pagina === 'analisisClientes' && (
        puedeVerPestanaGlobal(perfil, 'analisis_clientes')
          ? (<AnalisisClientesGlobal inicial={extra} />)
          : <SinAcceso motivo="No tienes acceso a Análisis por Cliente." />
      )}
      {!clienteKey && pagina === 'sellIn' && (
        puedeVerPestanaGlobal(perfil, 'sell_in')
          ? (<SellInCliente clienteKey={null} inicial={extra} />)
          : <SinAcceso motivo="No tienes acceso a Sell In." />
      )}
      {pagina === 'sellOut' && (
        puedeVerPestanaGlobal(perfil, 'sell_out')
          ? (<SellOutGlobal />)
          : <SinAcceso motivo="No tienes acceso a Sell Out." />
      )}
      {pagina === 'inventarioGlobal' && (
        puedeVerPestanaGlobal(perfil, 'inventario_global')
          ? (<InventarioGlobal />)
          : <SinAcceso motivo="No tienes acceso a Inventario." />
      )}
      {pagina === 'pagos' && !clienteKey && <PagosUnificados clienteKey={pagosCliente} extra={extra} />}
      {pagina === 'cobranzaGlobal' && (
        puedeVerPestanaGlobal(perfil, 'cobranza_global')
          ? <Proximamente />
          : <SinAcceso motivo="No tienes acceso a Cobranza." />
      )}
      {pagina === 'forecastClientes' && (
        puedeVerPestanaGlobal(perfil, 'forecast_clientes')
          ? (<ForecastClientesTab />)
          : <SinAcceso motivo="No tienes acceso a Forecast / S&OP." />
      )}
      {pagina === 'estrategiaPrecios' && (
        puedeVerPestanaGlobal(perfil, 'estrategia_precios')
          ? (<EstrategiaPrecios inicial={extra} />)
          : <SinAcceso motivo="No tienes acceso a Estrategia de Precios." />
      )}
      {pagina === 'acteckPcs' && (
        puedeVerPestanaGlobal(perfil, 'acteck_pcs')
          ? <ActeckPCs />
          : <SinAcceso motivo="No tienes acceso a Acteck PCs." />
      )}
      {pagina === 'forecastReservas' && (
        puedeVerPestanaGlobal(perfil, 'forecast_reservas')
          ? <ProyectosAbasto inicial={extra} />
          : <SinAcceso motivo="No tienes acceso a Proyectos." />
      )}
      {pagina === 'ordenesCompra' && (
        puedeVerPestanaGlobal(perfil, 'ordenes_compra')
          ? (<TrackingPedidos />)
          : <SinAcceso motivo="No tienes acceso a Tracking Pedidos." />
      )}
      {pagina === 'oficina' && (perfil?.es_super_admin ? <OficinaAgentes onNavegar={onNavegar} /> : <SinAcceso motivo="La Oficina está en construcción." />)}
      {pagina === 'ciudad' && (perfil?.es_super_admin ? <Ciudad onNavegar={onNavegar} /> : <SinAcceso motivo="Acteck Ciudad está en construcción." />)}
      {pagina === 'agenda' && (
        puedeVerPaginaGlobal(perfil, 'agenda')
          ? <Cabina onNavegar={onNavegar} inicial={extra} />
          : <SinAcceso motivo="No tienes acceso a la Agenda. Pídele a Fernando que te la habilite desde Administración." />
      )}
      {(pagina === 'submayoreo' || pagina === 'submayoreoControl' || pagina === 'submayoreoSeguimiento' || pagina === 'submayoreoPotenciales') && (perfil?.es_super_admin
        ? <Submayoreo key={pagina} vista={pagina === 'submayoreoControl' ? 'control' : pagina === 'submayoreoSeguimiento' ? 'seguimiento' : pagina === 'submayoreoPotenciales' ? 'potenciales' : 'lista'} />
        : <SinAcceso motivo="Submayoreo sólo lo ve el Super Admin." />)}
      {pagina === 'telemetria' && (
        perfil?.es_super_admin
          ? (<TelemetriaPanel />)
          : <SinAcceso motivo="Sólo el super admin puede ver la actividad del equipo." />
      )}
      {pagina === 'historialCambios' && (
        puedeVerPestanaGlobal(perfil, 'historial_cambios')
          ? <HistorialCambios />
          : <SinAcceso motivo="No tienes acceso al Historial de cambios. Pídele a Fernando que te lo habilite desde Administración." />
      )}
      {pagina === 'axonMexico' && (
        puedeVerPestanaGlobal(perfil, 'axon_mexico')
          ? <AxonMexico />
          : <SinAcceso motivo="No tienes acceso a Axon de México." />
      )}

      {clienteKey && !puedeVerCliente(perfil, clienteKey) ? (
        <SinAcceso motivo={`No tienes acceso al cliente ${clienteKey}.`} />
      ) : clienteKey && ['home', 'analisis', 'sellIn', 'estrategia', 'marketing', 'pagos', 'cartera'].includes(pagina) && !puedeVerPestanaCliente(perfil, clienteKey, pagina) ? (
        // Gate granular por (cliente, pestaña). Bloquea URL directa a una pestaña oculta.
        <SinAcceso motivo={`No tienes acceso a esta pestaña de ${clienteKey}.`} />
      ) : (
        <>
          {pagina === 'home' && (
            <>
                  <HomeClienteV3 cliente={c} clienteKey={clienteKey} onUploadComplete={recargar} onNavegar={onNavegar} />
                </>
          )}
          {clienteKey && pagina === 'sellIn' && (
            // v5 (2026-12-15): los tres clientes propios usan la MISMA pantalla de Sell in.
            (clienteKey === 'digitalife' || clienteKey === 'dicotech' || clienteKey === 'pcel')
                ? <SellInClienteV2 key={clienteKey} clienteKey={clienteKey} />
                : <SellInCliente clienteKey={clienteKey} />
          )}
          {pagina === 'cartera' && (
            (clienteKey === 'digitalife' || clienteKey === 'dicotech' || clienteKey === 'pcel')
                ? <CreditoCobranzaV2 cliente={c?.nombre || clienteKey} clienteKey={clienteKey} />
                : <CreditoCobranza cliente={c} clienteKey={clienteKey} />
          )}
          {pagina === 'analisis' && React.createElement(AnalisisCliente, { cliente: clientesDinamicos[clienteKey] ? clientesDinamicos[clienteKey].nombre : clienteKey, clienteKey })}
          {pagina === 'estrategia' && (
            (clienteKey === 'digitalife' || clienteKey === 'dicotech' || clienteKey === 'pcel')
                    ? <SellOutClienteV2 clienteKey={clienteKey} />
                    : <EstrategiaProducto cliente={c.nombre} clienteKey={clienteKey} />
          )}
          {pagina === 'marketing' && (
            React.createElement(MarketingCliente, { cliente: clienteKey, clienteKey })
          )}
          {pagina === 'forecast' && React.createElement(ForecastCliente, { cliente: c.nombre, clienteKey })}
        </>
      )}

      {pagina === 'actualizacion' && puedeActualizar && <ActualizacionDatos perfil={perfil} />}
      {pagina === 'actualizacion' && !puedeActualizar && <SinAcceso motivo="Solo el Super Admin puede actualizar datos." />}
    </Marco>
  );
}
