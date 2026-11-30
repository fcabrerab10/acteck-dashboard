-- 2026-11-30 · Sell out de Digitalife precalculado.
-- Las tres vistas agregaban sellout_detalle + ensambles en vivo: 0.4 s en caliente y 4–5 s en frío
-- (el Resumen y el Sell Out de Digitalife se quedaban en silueta en el teléfono).
-- Ahora leen una vista materializada (ms). Se refrescan en refresh_mv_sellout_unificado(),
-- que ya se dispara al cargar sellout_detalle o sellout_ensambles.
-- Las MV no se leen con anon/authenticated: sólo por su vista, que filtra por cliente.

create materialized view if not exists public.mv_sellout_digitalife_mensual as
WITH suelto AS (
                 SELECT EXTRACT(year FROM sellout_detalle.fecha)::integer AS anio,
                    EXTRACT(month FROM sellout_detalle.fecha)::integer AS mes,
                    sum(sellout_detalle.cantidad) AS piezas,
                    sum(COALESCE(sellout_detalle.subtotal, sellout_detalle.total, 0::numeric) - COALESCE(sellout_detalle.descuento, 0::numeric)) AS monto,
                    count(*)::integer AS tx,
                    count(DISTINCT sellout_detalle.no_parte)::integer AS skus_distintos,
                    count(DISTINCT sellout_detalle.marca)::integer AS marcas_distintas,
                    count(DISTINCT sellout_detalle.fecha)::integer AS facturas
                   FROM sellout_detalle
                  WHERE sellout_detalle.cliente = 'digitalife'::text AND sellout_detalle.fecha IS NOT NULL
                  GROUP BY (EXTRACT(year FROM sellout_detalle.fecha)::integer), (EXTRACT(month FROM sellout_detalle.fecha)::integer)
                ), ens AS (
                 SELECT v_sellout_ensambles_sku_mes.anio,
                    v_sellout_ensambles_sku_mes.mes,
                    sum(v_sellout_ensambles_sku_mes.piezas) AS piezas,
                    sum(v_sellout_ensambles_sku_mes.monto) AS monto,
                    sum(v_sellout_ensambles_sku_mes.tx)::integer AS tx,
                    sum(v_sellout_ensambles_sku_mes.ensambles)::integer AS ensambles
                   FROM v_sellout_ensambles_sku_mes
                  WHERE v_sellout_ensambles_sku_mes.cliente = 'digitalife'::text
                  GROUP BY v_sellout_ensambles_sku_mes.anio, v_sellout_ensambles_sku_mes.mes
                )
         SELECT COALESCE(s.anio, e.anio) AS anio,
            COALESCE(s.mes, e.mes) AS mes,
            COALESCE(s.piezas, 0::numeric) + COALESCE(e.piezas, 0::numeric) AS piezas,
            COALESCE(s.monto, 0::numeric) + COALESCE(e.monto, 0::numeric) AS monto,
            COALESCE(s.tx, 0) + COALESCE(e.tx, 0) AS tx,
            s.skus_distintos,
            s.marcas_distintas,
            0 AS clientes_distintos,
            s.facturas,
            COALESCE(s.piezas, 0::numeric) AS piezas_suelto,
            COALESCE(s.monto, 0::numeric) AS monto_suelto,
            COALESCE(e.piezas, 0::numeric) AS piezas_ensamble,
            COALESCE(e.monto, 0::numeric) AS monto_ensamble,
            COALESCE(e.ensambles, 0) AS ensambles
           FROM suelto s
             FULL JOIN ens e ON e.anio = s.anio AND e.mes = s.mes;

create unique index if not exists mv_sellout_digitalife_mensual_pk on public.mv_sellout_digitalife_mensual (anio, mes);
revoke all on public.mv_sellout_digitalife_mensual from anon, authenticated;
grant select on public.mv_sellout_digitalife_mensual to service_role;

create or replace view public.v_sellout_digitalife_mensual as
select anio, mes, piezas, monto, tx, skus_distintos, marcas_distintas, clientes_distintos, facturas, piezas_suelto, monto_suelto, piezas_ensamble, monto_ensamble, ensambles
  from public.mv_sellout_digitalife_mensual
 where (select public.es_interno()) or public.cliente_visible('digitalife'::text);

create materialized view if not exists public.mv_sellout_digitalife_sku_mes as
WITH suelto AS (
                 SELECT sellout_detalle.no_parte AS sku,
                    EXTRACT(year FROM sellout_detalle.fecha)::integer AS anio,
                    EXTRACT(month FROM sellout_detalle.fecha)::integer AS mes,
                    sum(sellout_detalle.cantidad) AS piezas,
                    sum(COALESCE(sellout_detalle.subtotal, sellout_detalle.total, 0::numeric) - COALESCE(sellout_detalle.descuento, 0::numeric)) AS monto,
                    avg(sellout_detalle.precio) AS precio_prom
                   FROM sellout_detalle
                  WHERE sellout_detalle.cliente = 'digitalife'::text AND sellout_detalle.fecha IS NOT NULL AND sellout_detalle.no_parte IS NOT NULL
                  GROUP BY sellout_detalle.no_parte, (EXTRACT(year FROM sellout_detalle.fecha)::integer), (EXTRACT(month FROM sellout_detalle.fecha)::integer)
                ), ens AS (
                 SELECT v_sellout_ensambles_sku_mes.sku,
                    v_sellout_ensambles_sku_mes.anio,
                    v_sellout_ensambles_sku_mes.mes,
                    v_sellout_ensambles_sku_mes.piezas,
                    v_sellout_ensambles_sku_mes.monto
                   FROM v_sellout_ensambles_sku_mes
                  WHERE v_sellout_ensambles_sku_mes.cliente = 'digitalife'::text
                )
         SELECT COALESCE(s.sku, e.sku) AS sku,
            COALESCE(s.anio, e.anio) AS anio,
            COALESCE(s.mes, e.mes) AS mes,
            COALESCE(s.piezas, 0::numeric) + COALESCE(e.piezas, 0::numeric) AS piezas,
            COALESCE(s.monto, 0::numeric) + COALESCE(e.monto, 0::numeric) AS monto,
            s.precio_prom,
            COALESCE(s.piezas, 0::numeric) AS piezas_suelto,
            COALESCE(s.monto, 0::numeric) AS monto_suelto,
            COALESCE(e.piezas, 0::numeric) AS piezas_ensamble,
            COALESCE(e.monto, 0::numeric) AS monto_ensamble
           FROM suelto s
             FULL JOIN ens e ON e.sku = s.sku AND e.anio = s.anio AND e.mes = s.mes;

create unique index if not exists mv_sellout_digitalife_sku_mes_pk on public.mv_sellout_digitalife_sku_mes (sku, anio, mes);
revoke all on public.mv_sellout_digitalife_sku_mes from anon, authenticated;
grant select on public.mv_sellout_digitalife_sku_mes to service_role;

create or replace view public.v_sellout_digitalife_sku_mes as
select sku, anio, mes, piezas, monto, precio_prom, piezas_suelto, monto_suelto, piezas_ensamble, monto_ensamble
  from public.mv_sellout_digitalife_sku_mes
 where (select public.es_interno()) or public.cliente_visible('digitalife'::text);

create materialized view if not exists public.mv_sellout_digitalife_marca_mes as
WITH suelto AS (
                 SELECT upper(TRIM(BOTH FROM sellout_detalle.marca)) AS marca,
                    EXTRACT(year FROM sellout_detalle.fecha)::integer AS anio,
                    EXTRACT(month FROM sellout_detalle.fecha)::integer AS mes,
                    sum(sellout_detalle.cantidad) AS piezas,
                    sum(COALESCE(sellout_detalle.subtotal, sellout_detalle.total, 0::numeric) - COALESCE(sellout_detalle.descuento, 0::numeric)) AS monto,
                    count(*)::integer AS tx,
                    count(DISTINCT sellout_detalle.no_parte)::integer AS skus_distintos
                   FROM sellout_detalle
                  WHERE sellout_detalle.cliente = 'digitalife'::text AND sellout_detalle.fecha IS NOT NULL AND sellout_detalle.marca IS NOT NULL
                  GROUP BY (upper(TRIM(BOTH FROM sellout_detalle.marca))), (EXTRACT(year FROM sellout_detalle.fecha)::integer), (EXTRACT(month FROM sellout_detalle.fecha)::integer)
                ), ens AS (
                 SELECT upper(TRIM(BOTH FROM v_sellout_ensambles_sku_mes.marca)) AS marca,
                    v_sellout_ensambles_sku_mes.anio,
                    v_sellout_ensambles_sku_mes.mes,
                    sum(v_sellout_ensambles_sku_mes.piezas) AS piezas,
                    sum(v_sellout_ensambles_sku_mes.monto) AS monto,
                    sum(v_sellout_ensambles_sku_mes.tx)::integer AS tx,
                    count(DISTINCT v_sellout_ensambles_sku_mes.sku)::integer AS skus
                   FROM v_sellout_ensambles_sku_mes
                  WHERE v_sellout_ensambles_sku_mes.cliente = 'digitalife'::text AND v_sellout_ensambles_sku_mes.marca IS NOT NULL
                  GROUP BY (upper(TRIM(BOTH FROM v_sellout_ensambles_sku_mes.marca))), v_sellout_ensambles_sku_mes.anio, v_sellout_ensambles_sku_mes.mes
                )
         SELECT COALESCE(s.marca, e.marca) AS marca,
            COALESCE(s.anio, e.anio) AS anio,
            COALESCE(s.mes, e.mes) AS mes,
            COALESCE(s.piezas, 0::numeric) + COALESCE(e.piezas, 0::numeric) AS piezas,
            COALESCE(s.monto, 0::numeric) + COALESCE(e.monto, 0::numeric) AS monto,
            COALESCE(s.tx, 0) + COALESCE(e.tx, 0) AS tx,
            GREATEST(COALESCE(s.skus_distintos, 0), COALESCE(e.skus, 0)) AS skus_distintos,
            COALESCE(e.piezas, 0::numeric) AS piezas_ensamble,
            COALESCE(e.monto, 0::numeric) AS monto_ensamble
           FROM suelto s
             FULL JOIN ens e ON e.marca = s.marca AND e.anio = s.anio AND e.mes = s.mes;

create unique index if not exists mv_sellout_digitalife_marca_mes_pk on public.mv_sellout_digitalife_marca_mes (marca, anio, mes);
revoke all on public.mv_sellout_digitalife_marca_mes from anon, authenticated;
grant select on public.mv_sellout_digitalife_marca_mes to service_role;

create or replace view public.v_sellout_digitalife_marca_mes as
select marca, anio, mes, piezas, monto, tx, skus_distintos, piezas_ensamble, monto_ensamble
  from public.mv_sellout_digitalife_marca_mes
 where (select public.es_interno()) or public.cliente_visible('digitalife'::text);

create or replace function public.refresh_mv_sellout_unificado()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  refresh materialized view concurrently public.mv_sellout_general_dicotech;
  refresh materialized view public.mv_sellout_unificado;
  refresh materialized view public.mv_sellout_detalle_sku_mes;   -- 2026-10-02 (sin concurrently: no hay llave única)
  refresh materialized view public.mv_sellout_digitalife_mensual;    -- 2026-11-30
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  perform public.refresh_sellout_global();
  perform public.refresh_vision_general();
end;
$function$;
