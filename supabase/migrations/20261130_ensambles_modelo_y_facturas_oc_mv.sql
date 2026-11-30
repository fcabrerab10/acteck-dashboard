-- 2026-11-30 · Dos vistas vivas que dejaban pantallas en silueta.
-- v_sellout_ensambles_modelo (Sell Out de Digitalife): 2–6.7 s, al borde del límite de 8 s del rol de la app.
-- v_erp_facturas_oc (Tracking, Ciudad, cron): 3.3–3.9 s.
-- Ahora leen una vista materializada. Refrescos: ensambles en refresh_mv_sellout_unificado()
-- (carga de sellout_detalle / sellout_ensambles) y facturas en refresh_facturacion_clientes() (carga de erp_ventas).
-- Las MV no se leen con anon/authenticated: sólo por su vista, que filtra por cliente.

create materialized view if not exists public.mv_sellout_ensambles_modelo as
SELECT e.cliente,
            COALESCE(NULLIF(TRIM(BOTH FROM e.ensamble), ''::text), '(sin modelo)'::text) AS ensamble,
            e.sku,
            max(e.descripcion) AS descripcion,
            max(e.marca) AS marca,
            sum(e.cantidad) AS piezas,
            count(DISTINCT e.folio)::integer AS ensambles,
            min(e.fecha) AS primera_fecha,
            max(e.fecha) AS ultima_fecha,
            sum(e.cantidad * COALESCE(pp.precio_prom, 0::numeric)) AS monto
           FROM sellout_ensambles e
             LEFT JOIN v_sellout_precio_prom_sku pp ON pp.cliente = e.cliente AND pp.sku = e.sku
          GROUP BY e.cliente, (COALESCE(NULLIF(TRIM(BOTH FROM e.ensamble), ''::text), '(sin modelo)'::text)), e.sku;

create unique index if not exists mv_sellout_ensambles_modelo_pk on public.mv_sellout_ensambles_modelo (cliente, ensamble, sku);
revoke all on public.mv_sellout_ensambles_modelo from anon, authenticated;
grant select on public.mv_sellout_ensambles_modelo to service_role;

create or replace view public.v_sellout_ensambles_modelo as
select cliente, ensamble, sku, descripcion, marca, piezas, ensambles, primera_fecha, ultima_fecha, monto
  from public.mv_sellout_ensambles_modelo
 where (select public.es_interno()) or public.cliente_visible(cliente);

create materialized view if not exists public.mv_erp_facturas_oc as
WITH r AS (
                 SELECT erp_ventas.cliente_key,
                    erp_ventas.folio,
                    erp_ventas.referencia,
                    make_date(erp_ventas.anio, erp_ventas.mes, COALESCE(erp_ventas.dia, 1)) AS fecha,
                    erp_ventas.articulo,
                    max(erp_ventas.descripcion) AS descripcion,
                    sum(COALESCE(erp_ventas.unidades, erp_ventas.piezas, 0::numeric)) AS piezas,
                    sum(COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)) AS monto
                   FROM erp_ventas
                  WHERE erp_ventas.movimiento_venta ~~* 'Factura%'::text AND COALESCE(erp_ventas.estatus_venta, ''::text) !~~* 'CANCELAD%'::text AND (erp_ventas.cliente_key = ANY (ARRAY['digitalife'::text, 'pcel'::text, 'dicotech'::text])) AND erp_ventas.anio >= (EXTRACT(year FROM now())::integer - 1) AND make_date(erp_ventas.anio, erp_ventas.mes, COALESCE(erp_ventas.dia, 1)) >= (date_trunc('month'::text, now()) - '1 year'::interval)::date AND erp_ventas.folio IS NOT NULL
                  GROUP BY erp_ventas.cliente_key, erp_ventas.folio, erp_ventas.referencia, (make_date(erp_ventas.anio, erp_ventas.mes, COALESCE(erp_ventas.dia, 1))), erp_ventas.articulo
                )
         SELECT r.cliente_key,
            r.folio,
            max(r.referencia) AS referencia,
            min(r.fecha) AS fecha,
            sum(r.piezas) AS piezas,
            sum(r.monto) AS monto,
            count(*) AS n_partidas,
            jsonb_agg(jsonb_build_object('sku', r.articulo, 'descripcion', r.descripcion, 'piezas', r.piezas, 'monto', r.monto) ORDER BY r.articulo) AS partidas
           FROM r
          GROUP BY r.cliente_key, r.folio;

create unique index if not exists mv_erp_facturas_oc_pk on public.mv_erp_facturas_oc (cliente_key, folio);
revoke all on public.mv_erp_facturas_oc from anon, authenticated;
grant select on public.mv_erp_facturas_oc to service_role;

create or replace view public.v_erp_facturas_oc as
select cliente_key, folio, referencia, fecha, piezas, monto, n_partidas, partidas
  from public.mv_erp_facturas_oc
 where (select public.es_interno()) or public.cliente_visible(cliente_key);

create index if not exists mv_erp_facturas_oc_fecha on public.mv_erp_facturas_oc (fecha);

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
  perform public.refresh_sellout_global();
  perform public.refresh_vision_general();
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_facturacion_clientes(p_anios integer[] DEFAULT NULL::integer[])
 RETURNS TABLE(anio integer, filas bigint, monto numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '300s'
AS $function$
DECLARE v_anios integer[];
BEGIN
  v_anios := COALESCE(p_anios, (SELECT array_agg(DISTINCT e.anio) FROM erp_ventas e WHERE e.anio IS NOT NULL));
  IF v_anios IS NULL OR array_length(v_anios, 1) IS NULL THEN RETURN; END IF;

  DELETE FROM facturacion_clientes f WHERE f.anio = ANY (v_anios);

  INSERT INTO facturacion_clientes (cliente_nombre, cliente_key, sku, anio, mes, piezas, monto, canal, uploaded_at)
  WITH canal_cli AS (
    -- Por CÓDIGO de cliente: dos códigos con el mismo nombre pueden vivir en canales distintos.
    SELECT COALESCE(e.cliente, e.cliente_nombre) AS cliente, e.anio,
           mode() WITHIN GROUP (ORDER BY e.canal) AS canal
    FROM erp_ventas e WHERE e.anio = ANY (v_anios)
    GROUP BY COALESCE(e.cliente, e.cliente_nombre), e.anio
  )
  SELECT e.cliente_nombre,
         CASE
           WHEN upper(e.cliente_nombre) LIKE '%CAJADL01%' OR upper(e.cliente_nombre) LIKE '%API GLOBAL%' THEN 'digitalife'
           WHEN upper(e.cliente_nombre) LIKE '%PC ONLINE%' THEN 'pcel'
           WHEN upper(e.cliente_nombre) LIKE '%DICOTECH%'  THEN 'dicotech'
           ELSE COALESCE(NULLIF(trim(BOTH '_' FROM regexp_replace(lower(c.canal), '[^a-z0-9]+', '_', 'g')), ''), 'otros')
         END AS cliente_key,
         e.articulo AS sku, e.anio, e.mes,
         SUM(CASE WHEN e.movimiento_venta IN ('Factura','Factura Com.Ext33','Devolucion Venta') THEN COALESCE(e.unidades, e.piezas, 0) ELSE 0 END) AS piezas,
         SUM(CASE WHEN e.movimiento_venta IN ('Factura','Factura Com.Ext33')
                    OR (e.movimiento_venta = 'Devolucion Venta' AND COALESCE(e.instruccion, '') NOT ILIKE 'nota credito')
                  THEN COALESCE(e.monto_venta_pesos, 0) ELSE 0 END) AS monto,
         c.canal, now()
  FROM erp_ventas e
  JOIN canal_cli c ON c.cliente = COALESCE(e.cliente, e.cliente_nombre) AND c.anio = e.anio
  WHERE e.anio = ANY (v_anios) AND e.articulo IS NOT NULL AND e.cliente_nombre IS NOT NULL AND e.mes IS NOT NULL
  GROUP BY e.cliente_nombre, e.articulo, e.anio, e.mes, c.canal;

  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_erp_medidas_cliente_mes;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_erp_medidas_canal_mes;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_vision_factura_dimension_mes;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_vision_factura_dimension_clientes;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_analisis_cliente_mes;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_analisis_cliente_sku_mes;
  -- Rendimiento 2026-09-12: Sell In consolidado pivotado + v_fact_cliente_mes
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_sellin_global_sku_canal_anio;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_fact_cliente_mes;

  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_medidas_ventas_vendedor_mes;

  REFRESH MATERIALIZED VIEW public.mv_bonificaciones_concepto_mes;

  REFRESH MATERIALIZED VIEW public.mv_ventas_vendedor_cliente_mes;

  -- Rendimiento 2026-10-02 (Inicio del negocio): vistas que la app leía vivas en 1-3 s
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_sellin_global_sku_anio_erp;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_facturacion_global_mensual;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_precios_cambios_mes;
  REFRESH MATERIALIZED VIEW public.mv_medidas_inventario;
  -- Página por cliente 2026-10-02: sell in por día
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_sellin_cliente_dia;
  -- Rendimiento 2026-10-02 (celular): clientes por año/canal y agregados de Resumen de clientes
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_vision_factura_clientes;
  PERFORM public.refresh_resumen_clientes();
  -- 2026-11-30: facturas del ERP para Tracking (la vista viva tardaba 3–4 s)
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_erp_facturas_oc;

  RETURN QUERY SELECT f.anio, COUNT(*)::bigint, SUM(f.monto) FROM facturacion_clientes f WHERE f.anio = ANY (v_anios) GROUP BY f.anio ORDER BY f.anio;
END $function$;
