/**
 * Sistema de permisos — modelo granular por (cliente, pestaña) + globales.
 *
 * Cada perfil tiene:
 *   - es_super_admin (bool): Fernando. Override total. Único con acceso a
 *                            Configuración y Actualizar Datos.
 *   - tipo: 'interno' | 'externo'. Informativo + controla qué secciones
 *           se ven en la UI de Configuración.
 *   - puesto: texto libre, solo informativo.
 *   - permisos (JSON):
 *       {
 *         clientes: {
 *           digitalife:   { home, analisis, estrategia, marketing, pagos, cartera },
 *           pcel:         { ... }
 *         },
 *         globales: {
 *           resumen_clientes, forecast_clientes, admin_interna, configuracion
 *         }
 *       }
 *   - Cada valor es uno de: 'oculto' | 'ver' | 'edit'.
 */

// ═══ Helpers primitivos ═══

/** Nivel bruto de una pestaña de cliente: 'oculto' | 'ver' | 'edit' */
export const nivelPestanaCliente = (perfil, clienteId, pestanaId) => {
  if (!perfil) return "oculto";
  if (perfil.es_super_admin) return "edit";
  const nivel = perfil?.permisos?.clientes?.[clienteId]?.[pestanaId];
  return nivel || "oculto";
};

/** Nivel bruto de una pestaña global: 'oculto' | 'ver' | 'edit' */
export const nivelPestanaGlobal = (perfil, pestanaId) => {
  if (!perfil) return "oculto";
  if (perfil.es_super_admin) return "edit";
  const nivel = perfil?.permisos?.globales?.[pestanaId];
  return nivel || "oculto";
};

// ═══ Helpers para la UI ═══

/** ¿Puede VER una pestaña de cliente? (incluye 'ver' y 'edit') */
export const puedeVerPestanaCliente = (perfil, clienteId, pestanaId) => {
  const n = nivelPestanaCliente(perfil, clienteId, pestanaId);
  return n === "ver" || n === "edit";
};

/** ¿Puede EDITAR una pestaña de cliente? */
export const puedeEditarPestanaCliente = (perfil, clienteId, pestanaId) => {
  return nivelPestanaCliente(perfil, clienteId, pestanaId) === "edit";
};

/** ¿Puede VER una pestaña global? */
export const puedeVerPestanaGlobal = (perfil, pestanaId) => {
  const n = nivelPestanaGlobal(perfil, pestanaId);
  return n === "ver" || n === "edit";
};

/** ¿Puede EDITAR en una pestaña global? */
export const puedeEditarPestanaGlobal = (perfil, pestanaId) => {
  return nivelPestanaGlobal(perfil, pestanaId) === "edit";
};

/** ¿Tiene acceso al cliente? (cualquier pestaña de ese cliente != 'oculto') */
export const puedeVerCliente = (perfil, clienteId) => {
  if (!perfil) return false;
  if (perfil.es_super_admin) return true;
  const c = perfil?.permisos?.clientes?.[clienteId];
  if (!c) return false;
  return Object.values(c).some(v => v === "ver" || v === "edit");
};

/** Lista de clientes que el usuario puede ver (tiene al menos una pestaña no-oculta) */
export const clientesPermitidos = (perfil, todosIds) => {
  if (!perfil) return [];
  if (perfil.es_super_admin) return todosIds;
  return todosIds.filter(id => puedeVerCliente(perfil, id));
};

// ═══ Flags globales especiales ═══

/** ¿Puede ver Configuración? Solo super_admin. */
export const puedeConfigurar = (perfil) => !!perfil?.es_super_admin;

/** ¿Puede subir/actualizar datos (/uploads.html)? Solo super_admin. */
export const puedeActualizarDatos = (perfil) => !!perfil?.es_super_admin;

/**
 * ¿Puede ver información sensible de ACTECK (márgenes, utilidad, contribución, costos de
 * Acteck, costos USD, precio de compra y el valor del inventario propio)?
 * Flag global `permisos.sensible === true` (se asigna en Administración → ficha de usuario)
 * o super admin. Se aplica pantalla por pantalla.
 *
 * NO entra aquí (decisión de Fernando, 2026-09-11): el valor del inventario de los CLIENTES
 * (inventario_cliente.valor o stock × costo_convenio, sellout_pcel inventario × costo_promedio,
 * inventario_cliente_sucursal). Es el costo del propio cliente, no el de Acteck: se ve siempre.
 */
export const puedeVerSensible = (perfil) =>
  !!perfil?.es_super_admin || perfil?.permisos?.sensible === true;

/**
 * ¿Puede ver la pestaña Inicio (pagina 'inicio')? No tiene permiso propio:
 * la ve quien tenga vision_general o resumen_clientes, o el super admin.
 */
export const puedeVerInicio = (perfil) =>
  !!perfil?.es_super_admin
  || puedeVerPestanaGlobal(perfil, "vision_general")
  || puedeVerPestanaGlobal(perfil, "resumen_clientes");

/** Cabina (5.0.0): la pestaña que junta el negocio (antes Inicio) y la Agenda. La ve quien veía cualquiera de las dos. */
export const puedeVerCabina = (perfil) => puedeVerInicio(perfil) || puedeVerPestanaGlobal(perfil, "agenda");

/** Mapa página del menú → permiso global (las páginas de cliente usan puedeVerPestanaCliente). */
export const PAGINA_A_PERMISO_GLOBAL = {
  inicio:           "vision_general", // o resumen_clientes · ver puedeVerInicio()
  historialCambios: "historial_cambios",
  resumenClientes:  "resumen_clientes",
  estadoResultados: "estado_resultados",
  visionGeneral:    "vision_general",
  analisisClientes: "analisis_clientes",
  sellIn:           "sell_in",
  sellOut:          "sell_out",
  inventarioGlobal: "inventario_global",
  cobranzaGlobal:   "cobranza_global",
  forecastClientes: "forecast_clientes",
  estrategiaPrecios:"estrategia_precios",
  forecastReservas: "forecast_reservas",
  acteckPcs:        "acteck_pcs",        // Acteck PCs (2026-11-11)
  ordenesCompra:    "ordenes_compra",
  agenda:           "agenda",         // Agenda (V3) · migrado de admin_interna
  oficina:          "__super_admin_only__", // Oficina de los agentes (2026-12-28): sólo Fernando
  ciudad:           "__super_admin_only__", // Acteck Ciudad (2026-10-05): en construcción, sólo super admin
  adminInterna:     "agenda",         // página vieja → mismo permiso
  telemetria:       "__super_admin_only__",
  submayoreo:        "__super_admin_only__", // Submayoreo (2026-12-17): sólo Fernando
  submayoreoControl: "__super_admin_only__",
  submayoreoSeguimiento: "__super_admin_only__",
  submayoreoPotenciales: "__super_admin_only__",
  propuestas:       "propuestas",
  axonMexico:       "axon_mexico",
  configuracion:    "__super_admin_only__",
  actualizacion:    "__super_admin_only__", // Importador central (V3)
};

/** ¿Puede ver una página global del menú? Resuelve el mapa de arriba (+ Inicio). */
export const puedeVerPaginaGlobal = (perfil, paginaId) => {
  if (!perfil) return false;
  if (perfil.es_super_admin) return true;
  if (paginaId === "inicio") return puedeVerCabina(perfil);
  // Agenda (V4 · 2026-09-21): ya NO basta con ser interno. Hace falta el permiso explícito
  // `globales.agenda` en 'ver' o 'edit' (o ser super admin), igual que la función RLS
  // agenda_puede_ver() de la migración 20260921_agenda_v4.sql. Decisión de Fernando:
  // David Millán queda en 'oculto' y no ve la pestaña ni puede leer agenda_items por PostgREST.
  const permiso = PAGINA_A_PERMISO_GLOBAL[paginaId];
  if (permiso === "__super_admin_only__") return false;
  if (!permiso) return false;
  return puedeVerPestanaGlobal(perfil, permiso);
};

// ═══ Compat con código viejo (marcadas para depreciar) ═══
//
// Estos helpers existen para no romper componentes que aún no se refactoran.
// Los nuevos componentes deben usar los helpers granulares de arriba.

/**
 * @deprecated Usar puedeEditarPestanaCliente(perfil, cliente, pestana) en su lugar.
 * Mantiene compatibilidad: true si el perfil tiene AL MENOS UNA pestaña con nivel 'edit'
 * (suficiente para que componentes que usaban este flag no rompan).
 */
export const puedeEditar = (perfil) => {
  if (!perfil) return false;
  if (perfil.es_super_admin) return true;
  const p = perfil.permisos || {};
  const allValues = [
    ...Object.values(p.clientes || {}).flatMap(c => Object.values(c || {})),
    ...Object.values(p.globales || {}),
  ];
  return allValues.some(v => v === "edit");
};

/**
 * @deprecated Usar puedeVerPestanaCliente(perfil, cliente, pestana) en su lugar.
 * Compat: true si puede ver alguna pestaña del cliente (equivalente a
 * puedeVerCliente).
 */
export const puedeVerModulo = (perfil, moduloId) => {
  if (!perfil) return false;
  if (perfil.es_super_admin) return true;
  // Si el "módulo" es 'comercial', chequear si tiene cualquier cliente
  if (moduloId === "comercial") {
    return Object.values(perfil?.permisos?.clientes || {})
      .some(c => Object.values(c || {}).some(v => v === "ver" || v === "edit"));
  }
  // Para módulos no-comercial: legacy, retorna true si el campo viejo lo tiene
  return (perfil.modulos || []).includes(moduloId);
};

/**
 * @deprecated Usar puedeVerPestanaCliente(perfil, cliente, pestana) en su lugar.
 * Compat para App.jsx: recibe (perfil, pestanaId) sin cliente. Retorna true
 * si el usuario tiene esa pestaña en algún cliente.
 */
export const puedeVerPestana = (perfil, pestanaId) => {
  if (!perfil) return false;
  if (perfil.es_super_admin) return true;
  return Object.values(perfil?.permisos?.clientes || {})
    .some(c => { const n = c?.[pestanaId]; return n === "ver" || n === "edit"; });
};

// ═══ Catálogos para UI ═══

/** Tipos de usuario — reemplaza al viejo 'rol'. */
export const TIPOS_USUARIO = [
  { value: "interno", label: "Interno",  desc: "Equipo de Acteck. Puede ver pestañas globales.", color: "blue"  },
  { value: "externo", label: "Externo",  desc: "Empleado del cliente. Solo ve lo que le asignes.", color: "green" },
];

/** Niveles de permiso por pestaña. */
export const NIVELES_PERMISO = [
  { value: "oculto", label: "Ocultar",  desc: "No aparece en el menú. Ni sabe que existe.", color: "gray"  },
  { value: "ver",    label: "Ver",      desc: "La ve pero no puede modificar nada.",        color: "blue"  },
  { value: "edit",   label: "Editar",   desc: "Ve y puede crear/modificar/borrar datos.",   color: "green" },
];

/** Pestañas de cliente (aplican a Digitalife/PCEL/ML). */
export const PESTANAS_CLIENTE = [
  { id: "home",       label: "Resumen",               desc: "Dashboard inicial con KPIs" },
  { id: "analisis",   label: "Análisis",              desc: "Ventas, tendencias, gráficas" },
  { id: "sellIn",     label: "Sell In",                desc: "Lo que Acteck factura a este cliente" },
  { id: "estrategia", label: "Sell Out",               desc: "Lo que el cliente vende al mercado (sugerido, SKUs en riesgo)" },
  { id: "marketing",  label: "Marketing",             desc: "Actividades de marketing del cliente" },
  { id: "pagos",      label: "Pagos",                 desc: "Promociones, rebate, SPIFF, pagos fijos" },
  { id: "cartera",    label: "Crédito y Cobranza",    desc: "Cartera, aging, DSO" },
];

/** Pestañas globales (solo para internos). */
export const PESTANAS_GLOBALES = [
  { id: "estado_resultados",  label: "Estado de Resultados",  desc: "P&L de Acteck (Dirección General)" },
  { id: "resumen_clientes",   label: "Resumen de Clientes",   desc: "Dashboard consolidado de los 3 clientes" },
  { id: "propuestas",         label: "Propuestas",             desc: "Armado y export de propuestas de venta por cliente" },
  { id: "vision_general",     label: "Visión General",        desc: "KPIs ejecutivos consolidados del negocio (incl. márgenes)" },
  { id: "analisis_clientes",  label: "Análisis por Cliente",  desc: "Vista comparativa lado a lado entre clientes" },
  { id: "sell_in",            label: "Sell In",               desc: "Lo que Acteck factura a los clientes" },
  { id: "sell_out",           label: "Sell Out",              desc: "Lo que los clientes venden al mercado" },
  { id: "inventario_global",  label: "Inventario",            desc: "Cobertura, dead stock y SKUs en riesgo (Acteck)" },
  { id: "cobranza_global",    label: "Cobranza",              desc: "Aging y DSO consolidados de los 3 clientes" },
  { id: "forecast_clientes",  label: "S&OP",                  desc: "Planeación de compras cross-cliente (Sales & Operations Planning)" },
  { id: "estrategia_precios", label: "Estrategia de Precios", desc: "Pricing por cliente y por SKU" },
  { id: "forecast_reservas",  label: "Proyectos", desc: "Proyectos por mes en dinero, reserva de inventario y compras sugeridas" },
  { id: "acteck_pcs",         label: "Acteck PCs",            desc: "Proyecto de computadoras ensambladas: pedidos, modelos, costos de DECME y cobranza" },
  { id: "ordenes_compra",     label: "Tracking Pedidos",      desc: "Gestión de OCs, fill rate y cruce con ERP" },
  { id: "agenda",             label: "Agenda",                 desc: "Tareas, reuniones con minuta, calendario y avisos del dashboard (antes Pendientes & Calendario)" },
  { id: "historial_cambios",  label: "Historial de cambios",   desc: "Quién cambió qué y cuándo en lo que la app escribe" },
  { id: "axon_mexico",        label: "Axon de México",        desc: "Nueva empresa para gestión de e-commerce" },
  { id: "forecast_solicitudes", label: "Forecast — Solicitudes de Compra", desc: "Crear/editar solicitudes S&OP (⚠️ información delicada)" },
  { id: "configuracion",      label: "Administración",         desc: "Usuarios y permisos, datos, notificaciones del equipo y sistema (⚠️ solo super admin)" },
];

/** Clientes del sistema. */
export const CLIENTES = [
  { id: "digitalife",   label: "Digitalife" },
  { id: "pcel",         label: "PCEL" },
  { id: "dicotech",     label: "Dicotech" },
  // Mercado Libre se migró a Axon de México (Administración Interna).
];

// @deprecated Mantener para compat con UI vieja que aún referencia ROLES_UI
export const ROLES_UI = [
  { value: "super_admin", label: "Super Admin",   desc: "Control total",                        color: "purple" },
  { value: "admin",       label: "Administrador", desc: "Edita todo pero no gestiona usuarios", color: "indigo" },
  { value: "asistente",   label: "Asistente",     desc: "Acceso operativo",                     color: "blue"   },
  { value: "cliente",     label: "Cliente",       desc: "Solo ve su cliente, read-only",        color: "green"  },
  { value: "viewer",      label: "Viewer",        desc: "Solo lectura",                         color: "gray"   },
];

/**
 * Usuario de la casa (no un cliente con usuario). Lo que es sólo nuestro —apoyo comercial, el desglose de lo
 * facturado a la venta neta— ni se pinta ni se pide sin esto.
 */
export const esInterno = (perfil) => !!perfil && (perfil.es_super_admin === true || (perfil.tipo || 'interno') !== 'externo');
