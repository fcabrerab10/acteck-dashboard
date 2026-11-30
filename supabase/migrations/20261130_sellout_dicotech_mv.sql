-- 2026-11-30 · Sell out de Dicotech precalculado (mensual 2.4–3 s y por marca 0.8 s en vivo, con picos en frío).
-- Misma receta que Digitalife: la vista lee una vista materializada y filtra por cliente.
-- Se refrescan en refresh_mv_sellout_unificado(), después de mv_sellout_general_dicotech.

create materialized view if not exists public.mv_sellout_dicotech_mensual as
WITH detalle AS (
                 SELECT EXTRACT(year FROM sellout_detalle.fecha)::integer AS anio,
                    EXTRACT(month FROM sellout_detalle.fecha)::integer AS mes,
                    sum(sellout_detalle.cantidad) AS piezas,
                    sum(COALESCE(sellout_detalle.subtotal, sellout_detalle.total, 0::numeric) - COALESCE(sellout_detalle.descuento, 0::numeric)) AS monto,
                    count(*)::integer AS tx,
                    count(DISTINCT sellout_detalle.no_parte)::integer AS skus_distintos
                   FROM sellout_detalle
                  WHERE sellout_detalle.cliente = 'dicotech'::text AND sellout_detalle.fecha IS NOT NULL
                  GROUP BY (EXTRACT(year FROM sellout_detalle.fecha)::integer), (EXTRACT(month FROM sellout_detalle.fecha)::integer)
                ), general AS (
                 SELECT v_sellout_general_dicotech.anio,
                    v_sellout_general_dicotech.mes,
                    count(DISTINCT v_sellout_general_dicotech.cliente_nombre)::integer AS clientes_distintos,
                    count(DISTINCT v_sellout_general_dicotech.factura)::integer AS facturas
                   FROM v_sellout_general_dicotech
                  GROUP BY v_sellout_general_dicotech.anio, v_sellout_general_dicotech.mes
                )
         SELECT COALESCE(d.anio, g.anio) AS anio,
            COALESCE(d.mes, g.mes) AS mes,
            COALESCE(d.piezas, 0::numeric) AS piezas,
            COALESCE(d.monto, 0::numeric) AS monto,
            COALESCE(d.tx, 0) AS tx,
            COALESCE(d.skus_distintos, 0) AS skus_distintos,
            COALESCE(g.clientes_distintos, 0) AS clientes_distintos,
            COALESCE(g.facturas, 0) AS facturas
           FROM detalle d
             FULL JOIN general g USING (anio, mes);

revoke all on public.mv_sellout_dicotech_mensual from anon, authenticated;
grant select on public.mv_sellout_dicotech_mensual to service_role;

create or replace view public.v_sellout_dicotech_mensual as
select anio, mes, piezas, monto, tx, skus_distintos, clientes_distintos, facturas
  from public.mv_sellout_dicotech_mensual
 where (select public.es_interno()) or public.cliente_visible('dicotech'::text);

create materialized view if not exists public.mv_sellout_dicotech_marca_mes as
SELECT r.marca,
            s.anio,
            s.mes,
            sum(s.piezas) AS piezas,
            sum(s.monto) AS monto,
            count(DISTINCT s.sku) AS skus_distintos
           FROM v_sellout_dicotech_sku_mes s
             LEFT JOIN roadmap_sku r ON r.sku = s.sku
          GROUP BY r.marca, s.anio, s.mes;

revoke all on public.mv_sellout_dicotech_marca_mes from anon, authenticated;
grant select on public.mv_sellout_dicotech_marca_mes to service_role;

create or replace view public.v_sellout_dicotech_marca_mes as
select marca, anio, mes, piezas, monto, skus_distintos
  from public.mv_sellout_dicotech_marca_mes
 where (select public.es_interno()) or public.cliente_visible('dicotech'::text);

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
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;
  perform public.refresh_sellout_global();
  perform public.refresh_vision_general();
end;
$function$;
