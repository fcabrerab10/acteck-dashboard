-- Sell out de mayoristas sin cargas repetidas (5.0.72 · 2026-12-18).
-- El puente hace upsert por id de los últimos 45 días y el origen renumera las líneas: el mismo día quedaba
-- cargado varias veces (sep-2026: $85.2 M crudo contra $30.1 M reales). Regla (la del CRM, cuadra al peso):
-- de cada mayorista y día sólo cuenta la carga más reciente. No se borra nada de sellout_general.

create materialized view if not exists public.mv_sellout_ultima_carga as
select idcliente, fecha, max(updated_at::date) as u
from public.sellout_general
group by 1, 2;
create unique index if not exists mv_sellout_ultima_carga_pk on public.mv_sellout_ultima_carga (idcliente, fecha);
revoke all on public.mv_sellout_ultima_carga from anon, authenticated;
create index if not exists sellout_general_idcli_fecha_idx on public.sellout_general (idcliente, fecha);

create or replace view public.v_sellout_general_vigente as
select s.*
from public.sellout_general s
join public.mv_sellout_ultima_carga u on u.idcliente = s.idcliente and u.fecha = s.fecha and s.updated_at::date = u.u;
revoke all on public.v_sellout_general_vigente from anon, authenticated;

create or replace view public.v_sellout_general_cuenta as
 SELECT cuenta,
    anio,
    mes,
    fecha,
    cliente_nombre,
    vendedor_nombre,
    sucursal,
    estado,
    factura,
    sku,
    importe,
    cantidad,
    solo_dimensiones,
    estado_norm
   FROM ( SELECT c.cuenta,
            g.anio,
            g.mes,
            g.fecha,
            g.cliente_nombre,
            g.vendedor_nombre,
            g.sucursal,
            g.estado,
            g.factura,
            g.sku,
            g.importe,
            g.cantidad,
            false AS solo_dimensiones,
            COALESCE(n.estado, 'SIN ESTADO'::text) AS estado_norm
           FROM v_sellout_general_vigente g
             JOIN v_sellout_cuentas c ON c.fuente = g.mayorista
             LEFT JOIN mv_sellout_estado_norm n ON NOT n.estado_raw IS DISTINCT FROM g.estado
          WHERE g.mayorista <> 'DICOTECH'::text
        UNION ALL
         SELECT 'dicotech'::text AS cuenta,
            g.anio,
            g.mes,
            g.fecha,
            g.cliente_nombre,
            g.vendedor_nombre,
            g.sucursal,
            g.estado,
            g.factura,
            g.sku,
            g.importe,
            g.cantidad,
            true AS solo_dimensiones,
            COALESCE(n.estado, 'SIN ESTADO'::text) AS estado_norm
           FROM v_sellout_general_dicotech g
             LEFT JOIN mv_sellout_estado_norm n ON NOT n.estado_raw IS DISTINCT FROM g.estado) _v
  WHERE es_interno() OR cliente_visible(cuenta);

create or replace view public.v_sellout_unificado as
 SELECT canal_sellout,
    fuente,
    cliente_final,
    fecha,
    anio,
    mes,
    sku,
    importe,
    cantidad
   FROM ( SELECT 'mayoreo'::text AS canal_sellout,
            g.mayorista AS fuente,
            g.cliente_nombre AS cliente_final,
            g.fecha,
            g.anio,
            g.mes,
            g.sku,
            g.importe,
            g.cantidad
           FROM v_sellout_general_vigente g
          WHERE (g.anio = ANY (ARRAY[2025, 2026])) AND g.importe IS NOT NULL AND g.mayorista <> 'DICOTECH'::text
        UNION ALL
         SELECT 'distribuidor'::text AS canal_sellout,
            upper(d.cliente) AS fuente,
            d.cliente AS cliente_final,
            d.fecha,
            EXTRACT(year FROM d.fecha)::integer AS anio,
            EXTRACT(month FROM d.fecha)::integer AS mes,
            d.no_parte AS sku,
            COALESCE(d.subtotal, d.total, 0::numeric) - COALESCE(d.descuento, 0::numeric) AS importe,
            d.cantidad
           FROM sellout_detalle d
          WHERE d.fecha IS NOT NULL AND COALESCE(d.subtotal, d.total) IS NOT NULL
        UNION ALL
         SELECT 'distribuidor'::text AS canal_sellout,
            'PCEL'::text AS fuente,
            'PCEL'::text AS cliente_final,
            x.fecha,
            x.anio,
            x.mes,
            x.sku,
            x.cantidad * x.precio AS importe,
            x.cantidad
           FROM ( SELECT s.fecha,
                    s.anio,
                    s.mes,
                    s.sku_out AS sku,
                    s.precio,
                        CASE
                            WHEN m.piezas IS NOT NULL AND s.tot_mes > 0 THEN s.vta::numeric * m.piezas / s.tot_mes::numeric
                            ELSE s.vta::numeric
                        END AS cantidad
                   FROM ( SELECT sp.sku AS sku_pcel,
                            date_trunc('week'::text, make_date(sp.anio, 1, 4)::timestamp with time zone)::date + (sp.semana - 1) * 7 + 3 AS fecha,
                            EXTRACT(year FROM date_trunc('week'::text, make_date(sp.anio, 1, 4)::timestamp with time zone)::date + (sp.semana - 1) * 7 + 3)::integer AS anio,
                            EXTRACT(month FROM date_trunc('week'::text, make_date(sp.anio, 1, 4)::timestamp with time zone)::date + (sp.semana - 1) * 7 + 3)::integer AS mes,
                            sp.vta_semana AS vta,
                            COALESCE(NULLIF(upper(TRIM(BOTH FROM sp.modelo)), ''::text), psm.sku_acteck, sp.sku) AS sku_out,
                            COALESCE(cp.costo, psm.costo_promedio, 0::numeric) AS precio,
                            sum(sp.vta_semana) OVER (PARTITION BY sp.sku, (EXTRACT(year FROM date_trunc('week'::text, make_date(sp.anio, 1, 4)::timestamp with time zone)::date + (sp.semana - 1) * 7 + 3)), (EXTRACT(month FROM date_trunc('week'::text, make_date(sp.anio, 1, 4)::timestamp with time zone)::date + (sp.semana - 1) * 7 + 3))) AS tot_mes
                           FROM sellout_pcel sp
                             LEFT JOIN pcel_sku_map psm ON psm.sku_pcel = sp.sku
                             LEFT JOIN v_precio_pcel_sku pl ON pl.sku = psm.sku_acteck
                             LEFT JOIN v_costo_pcel_sku cp ON cp.sku_pcel = sp.sku
                          WHERE (sp.anio = ANY (ARRAY[2025, 2026])) AND sp.vta_semana IS NOT NULL AND sp.vta_semana > 0) s
                     LEFT JOIN ( SELECT sellout_pcel_mensual.anio,
                            sellout_pcel_mensual.mes,
                            sellout_pcel_mensual.sku,
                            sum(sellout_pcel_mensual.piezas) AS piezas
                           FROM sellout_pcel_mensual
                          GROUP BY sellout_pcel_mensual.anio, sellout_pcel_mensual.mes, sellout_pcel_mensual.sku) m ON m.anio = s.anio AND m.mes = s.mes AND m.sku = s.sku_pcel
                UNION ALL
                 SELECT make_date(m.anio, m.mes, 15) AS fecha,
                    m.anio,
                    m.mes,
                    COALESCE(psm.sku_acteck, m.sku) AS sku,
                    COALESCE(cp.costo, psm.costo_promedio, 0::numeric) AS precio,
                    m.piezas AS cantidad
                   FROM ( SELECT sellout_pcel_mensual.anio,
                            sellout_pcel_mensual.mes,
                            sellout_pcel_mensual.sku,
                            sum(sellout_pcel_mensual.piezas) AS piezas
                           FROM sellout_pcel_mensual
                          WHERE sellout_pcel_mensual.anio = ANY (ARRAY[2025, 2026])
                          GROUP BY sellout_pcel_mensual.anio, sellout_pcel_mensual.mes, sellout_pcel_mensual.sku
                         HAVING sum(sellout_pcel_mensual.piezas) > 0::numeric) m
                     LEFT JOIN pcel_sku_map psm ON psm.sku_pcel = m.sku
                     LEFT JOIN v_precio_pcel_sku pl ON pl.sku = psm.sku_acteck
                     LEFT JOIN v_costo_pcel_sku cp ON cp.sku_pcel = m.sku
                  WHERE NOT (EXISTS ( SELECT 1
                           FROM sellout_pcel sp
                          WHERE sp.sku = m.sku AND sp.vta_semana > 0 AND (sp.anio = ANY (ARRAY[2025, 2026])) AND EXTRACT(year FROM date_trunc('week'::text, make_date(sp.anio, 1, 4)::timestamp with time zone)::date + (sp.semana - 1) * 7 + 3)::integer = m.anio AND EXTRACT(month FROM date_trunc('week'::text, make_date(sp.anio, 1, 4)::timestamp with time zone)::date + (sp.semana - 1) * 7 + 3)::integer = m.mes))) x
          WHERE x.cantidad > 0::numeric
        UNION ALL
         SELECT 'directo'::text AS canal_sellout,
                CASE
                    WHEN fc.cliente_nombre ~~* '%MERCADO LIBRE%'::text THEN 'MERCADO LIBRE'::text
                    WHEN fc.cliente_nombre ~~* '%AMAZON%'::text THEN 'AMAZON'::text
                    WHEN fc.cliente_nombre ~~* '%CYBERPU%'::text THEN 'CYBERPUERTA'::text
                    WHEN fc.cliente_nombre ~~* '%SITIO WEB%'::text THEN 'SITIO WEB'::text
                    WHEN fc.canal = 'MOSTRADOR'::text THEN 'MOSTRADOR'::text
                    ELSE fc.canal
                END AS fuente,
            fc.cliente_nombre AS cliente_final,
            make_date(fc.anio, fc.mes, 15) AS fecha,
            fc.anio,
            fc.mes,
            fc.sku,
            fc.monto AS importe,
            fc.piezas AS cantidad
           FROM facturacion_clientes fc
          WHERE (fc.canal = ANY (ARRAY['MOSTRADOR'::text, 'E-COMMERCE'::text])) AND (fc.anio = ANY (ARRAY[2025, 2026]))
        UNION ALL
         SELECT 'distribuidor'::text AS canal_sellout,
            upper(e.cliente) AS fuente,
            e.cliente AS cliente_final,
            e.fecha,
            EXTRACT(year FROM e.fecha)::integer AS anio,
            EXTRACT(month FROM e.fecha)::integer AS mes,
            e.sku,
            e.cantidad * COALESCE(pp.precio_prom, 0::numeric) AS importe,
            e.cantidad
           FROM sellout_ensambles e
             LEFT JOIN v_sellout_precio_prom_sku pp ON pp.cliente = e.cliente AND pp.sku = e.sku
          WHERE e.fecha IS NOT NULL AND e.sku IS NOT NULL) _v
  WHERE es_interno();

create or replace view public.v_sellout_general_vendedor_mes as
 SELECT mayorista,
    anio,
    mes,
    vendedor_nombre,
    importe,
    cantidad,
    tx
   FROM ( SELECT t.mayorista,
            t.anio,
            t.mes,
            t.vendedor_nombre,
            sum(t.importe) AS importe,
            sum(t.cantidad) AS cantidad,
            count(*)::integer AS tx
           FROM ( SELECT sellout_general.mayorista,
                    sellout_general.anio,
                    sellout_general.mes,
                    sellout_general.vendedor_nombre,
                    sellout_general.importe,
                    sellout_general.cantidad
                   FROM v_sellout_general_vigente sellout_general
                  WHERE sellout_general.mayorista IS DISTINCT FROM 'DICOTECH'::text
                UNION ALL
                 SELECT v_sellout_general_dicotech.mayorista,
                    v_sellout_general_dicotech.anio,
                    v_sellout_general_dicotech.mes,
                    v_sellout_general_dicotech.vendedor_nombre,
                    v_sellout_general_dicotech.importe,
                    v_sellout_general_dicotech.cantidad
                   FROM v_sellout_general_dicotech) t
          GROUP BY t.mayorista, t.anio, t.mes, t.vendedor_nombre) _v
  WHERE es_interno() OR upper(mayorista) = 'DICOTECH'::text AND cliente_visible('dicotech'::text);

drop materialized view public.mv_vision_sellout_rotacion cascade;
create materialized view public.mv_vision_sellout_rotacion as
 WITH mapeo_mayorista_a_cliente AS (
         SELECT t.mayorista,
            t.cliente_facturacion
           FROM ( VALUES ('CT INTERNACIONAL'::text,'CT INTERNACIONAL DEL NOROESTE'::text), ('CVA'::text,'COMERCIALIZADORA DE VALOR AGREGADO'::text), ('DICOTECH'::text,'DICOTECH MAYORISTA DE TECNOLOGIA'::text), ('INGRAM MICRO'::text,'INGRAM MICRO MEXICO'::text), ('ARROBA COMPUTERS'::text,'ARROBA COMPUTERS DISTRIBUCION'::text), ('TECHS MART'::text,'TECHS MART DE MEXICO'::text), ('GRUPO UNIDADES DE COMPUTO'::text,'GRUPO UNIDADES DE COMPUTO'::text), ('DC MAYORISTA'::text,'DC MAYORISTA'::text), ('EXEL DEL NORTE'::text,'EXEL DEL NORTE'::text), ('GROUP NSSTORE'::text,'GROUP NSSTORE'::text), ('GRUPO LOMA DEL NORTE'::text,'GRUPO LOMA DEL NORTE'::text), ('PCH MAYOREO'::text,'PCH MAYOREO'::text), ('INTEGRADORA KABIK'::text,'INTEGRADORA KABIK'::text)) t(mayorista, cliente_facturacion)
        ), sellin_lag AS (
         SELECT m.mayorista,
            sum(fc.monto) AS sellin_hasta_lag
           FROM facturacion_clientes fc
             JOIN mapeo_mayorista_a_cliente m ON upper(fc.cliente_nombre) = upper(m.cliente_facturacion)
          WHERE make_date(fc.anio, fc.mes, 15) <= (CURRENT_DATE - '90 days'::interval) AND make_date(fc.anio, fc.mes, 15) >= date_trunc('year'::text, CURRENT_DATE::timestamp with time zone)
          GROUP BY m.mayorista
        ), sellout_ytd AS (
         SELECT sellout_general.mayorista AS fuente,
            sum(sellout_general.importe) AS sellout_ytd
           FROM v_sellout_general_vigente sellout_general
          WHERE sellout_general.anio = EXTRACT(year FROM CURRENT_DATE)::integer
          GROUP BY sellout_general.mayorista
        )
 SELECT COALESCE(sl.mayorista, so.fuente) AS mayorista,
    COALESCE(sl.sellin_hasta_lag, 0::numeric) AS sellin_lag_90d,
    COALESCE(so.sellout_ytd, 0::numeric) AS sellout_ytd,
        CASE
            WHEN COALESCE(sl.sellin_hasta_lag, 0::numeric) > 0::numeric THEN COALESCE(so.sellout_ytd, 0::numeric) / sl.sellin_hasta_lag * 100::numeric
            ELSE NULL::numeric
        END AS rotacion_pct,
    GREATEST(0::numeric, COALESCE(sl.sellin_hasta_lag, 0::numeric) - COALESCE(so.sellout_ytd, 0::numeric)) AS sin_rotar
   FROM sellin_lag sl
     FULL JOIN sellout_ytd so ON sl.mayorista = so.fuente;
revoke all on public.mv_vision_sellout_rotacion from anon, authenticated;
create view public.v_vision_sellout_rotacion as
 SELECT mayorista,
    sellin_lag_90d,
    sellout_ytd,
    rotacion_pct,
    sin_rotar
   FROM ( SELECT mv_vision_sellout_rotacion.mayorista,
            mv_vision_sellout_rotacion.sellin_lag_90d,
            mv_vision_sellout_rotacion.sellout_ytd,
            mv_vision_sellout_rotacion.rotacion_pct,
            mv_vision_sellout_rotacion.sin_rotar
           FROM mv_vision_sellout_rotacion) _v
  WHERE (select public.es_interno()) OR upper(mayorista) = 'DICOTECH'::text AND cliente_visible('dicotech'::text);
revoke all on public.v_vision_sellout_rotacion from anon;
grant select on public.v_vision_sellout_rotacion to authenticated;

-- Submayoreo usa la misma tabla de última carga.
drop materialized view if exists public.mv_submayoreo_sku_mes cascade;
create materialized view public.mv_submayoreo_sku_mes as
select n.distribuidor_id, s.idcliente, s.anio::int as anio, s.mes::int as mes, upper(s.sku) as sku,
       sum(s.cantidad)::numeric as piezas, round(sum(s.importe)::numeric, 2) as importe, max(s.fecha) as ultima
from public.v_sellout_general_vigente s
join public.submayoreo_numeros n on n.idcliente = s.idcliente and n.cliente_codigo = s.cliente_codigo
group by 1, 2, 3, 4, 5;
create index mv_submayoreo_sku_mes_idx on public.mv_submayoreo_sku_mes (distribuidor_id, anio, mes);
revoke all on public.mv_submayoreo_sku_mes from anon, authenticated;
create or replace view public.v_submayoreo_sku_mes as
select * from public.mv_submayoreo_sku_mes where (select public.es_super_admin_o_servicio());
revoke all on public.v_submayoreo_sku_mes from anon;
grant select on public.v_submayoreo_sku_mes to authenticated;

CREATE OR REPLACE FUNCTION public.refresh_mv_sellout_unificado()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t0 timestamptz := clock_timestamp();
  ult timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('refrescos_en_serie'));
  perform pg_advisory_xact_lock(hashtext('refresh_mv_sellout_unificado'));
  select inicio into ult from public.refrescos_estado where nombre = 'sellout';
  if ult is not null and ult >= t0 then return; end if;
  insert into public.refrescos_estado (nombre, inicio, fin) values ('sellout', clock_timestamp(), null)
    on conflict (nombre) do update set inicio = excluded.inicio, fin = null;

  refresh materialized view concurrently public.mv_sellout_ultima_carga;
  refresh materialized view concurrently public.mv_sellout_general_dicotech;
  refresh materialized view public.mv_sellout_unificado;
  refresh materialized view public.mv_sellout_inventario_cuenta_sku;
  refresh materialized view concurrently public.mv_sellout_inventario_cuenta_mes;
  perform public.refresh_sellout_global();
  perform public.refresh_vision_general();
  -- Las vistas por cliente al final: se bloquean sólo los segundos que tardan (antes, los ~7 min completos).
  refresh materialized view public.mv_sellout_detalle_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_mensual;
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout';
end;
$function$
;

create or replace function public.refresh_sellout_clientes()
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare
  t0 timestamptz := clock_timestamp();
  ult timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('refrescos_en_serie'));
  perform pg_advisory_xact_lock(hashtext('refresh_sellout_clientes'));
  select inicio into ult from public.refrescos_estado where nombre = 'sellout_clientes';
  if ult is not null and ult >= t0 then return; end if;
  insert into public.refrescos_estado (nombre, inicio, fin) values ('sellout_clientes', clock_timestamp(), null)
    on conflict (nombre) do update set inicio = excluded.inicio, fin = null;

  refresh materialized view concurrently public.mv_sellout_ultima_carga;
  refresh materialized view public.mv_inventario_cliente_ultimo;
  refresh materialized view concurrently public.mv_sellout_general_dicotech;
  refresh materialized view public.mv_sellout_detalle_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_mensual;
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;
  refresh materialized view public.mv_submayoreo_sku_mes;

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout_clientes';
end;
$function$;
