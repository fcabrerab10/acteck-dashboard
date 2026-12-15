-- 2026-12-15 · Auditoría de congruencia.
-- (1) v_transito_sku filtraba el estatus 'Pendiente modular' con esas mayúsculas y el Master Embarques lo manda
--     'PENDIENTE MODULAR': esos embarques (13 renglones, 12.6 K pz que llegan en diciembre) no contaban como tránsito.
-- (2) «Camino del producto» (Inicio anterior y Detalle del año) salía de compras_oc, sin cargar desde el
--     2026-09-08: ahora sale del Master Embarques, la misma base de «En camino» de Cabina, S&OP e Inventario.

do $$
declare d text;
begin
  d := pg_get_viewdef('public.v_transito_sku'::regclass);
  d := replace(d, '(embarques_compras.estatus = ANY (ARRAY[', '(upper(embarques_compras.estatus) = ANY (ARRAY[');
  d := replace(d, '''Pendiente modular''', '''PENDIENTE MODULAR''');
  execute 'create or replace view public.v_transito_sku as ' || d;
end $$;

create or replace view public.v_vision_camino_lineas as
select movid, articulo, proveedor, descripcion, piezas, costo_usd, tipocambio, valor_mxn, fecha_emision,
       estatus_embarque, eta_puerto, arribo_cedis, cedis, naviera, bucket_estatus
from (
  with tc as (select valor from public.tipo_cambio order by fecha desc limit 1),
  ref as (
    select po, codigo, max(unit_price) unit_price, max(descripcion) descripcion, min(fecha_emision) fecha_emision, max(naviera) naviera
    from public.embarques_compras where codigo is not null and po is not null group by po, codigo
  )
  select e.po as movid, t.sku as articulo, t.supplier as proveedor, r.descripcion,
         e.cantidad::numeric as piezas, r.unit_price as costo_usd, coalesce((select valor from tc), 17)::numeric as tipocambio,
         round(e.cantidad * coalesce(r.unit_price, 0) * coalesce((select valor from tc), 17), 2) as valor_mxn,
         r.fecha_emision, e.estatus as estatus_embarque, e.eta_puerto, e.eta as arribo_cedis, e.cedis, r.naviera,
         case
           when upper(e.estatus) like '%PRODUCC%' then 'produccion'
           when upper(e.estatus) like '%ZARPAR%' then 'por_zarpar'
           when upper(e.estatus) like '%TRANSITO%' or upper(e.estatus) like '%RESGUARDO%' then 'transito'
           when upper(e.estatus) like '%MODULAR%' then 'pendiente_modular'
           when upper(e.estatus) like '%CONSOLIDAR%' then 'por_consolidar'
           else 'otro'
         end as bucket_estatus
  from public.v_transito_sku t
  cross join lateral jsonb_to_recordset(t.embarques_detalle) as e(po text, estatus text, cantidad integer, eta date, eta_puerto date, cedis text)
  left join ref r on r.po = e.po and r.codigo = t.sku
  where e.cantidad > 0
) _v
where (select public.es_interno());

-- (3) Omicron TIC (00851) tiene cuota desde jul-2026 y no estaba en el mapa cuota ↔ cliente del ERP:
--     no salía con cuota en Análisis por cliente.
do $$
declare d text;
begin
  d := pg_get_viewdef('public.v_cuota_cliente_erp'::regclass);
  if position('''omicron''' in d) = 0 then
    d := replace(d, '(''zona_digital''::text,', '(''omicron''::text,''00851''::text,''OMICRON TIC''::text,NULL::text), (''zona_digital''::text,');
    execute 'create or replace view public.v_cuota_cliente_erp as ' || d;
  end if;
end $$;

-- (4) PCEL valía distinto en el consolidado (0.4–3 % al mes) que en su propia pestaña: el consolidado buscaba el
--     precio por `modelo` y caía al costo semanal de PCEL. Ahora usa la misma regla que v_sellout_pcel_sku_mes
--     (precio de lista del SKU Acteck del mapa; si no, costo promedio del mapa).
do $$
declare d text; n int;
begin
  d := pg_get_viewdef('public.v_sellout_unificado'::regclass);
  n := length(d);
  d := replace(d, 'COALESCE(pl.precio, psm.costo_promedio, sp.costo_promedio, (0)::numeric) AS precio', 'COALESCE(pl.precio, psm.costo_promedio, (0)::numeric) AS precio');
  d := replace(d, 'LEFT JOIN v_precio_pcel_sku pl ON ((pl.sku = COALESCE(NULLIF(upper(TRIM(BOTH FROM sp.modelo)), ''''::text), psm.sku_acteck))))', 'LEFT JOIN v_precio_pcel_sku pl ON ((pl.sku = psm.sku_acteck)))');
  if length(d) <> n then execute 'create or replace view public.v_sellout_unificado as ' || d; end if;
end $$;

-- (5) El refresco completo del sell out no corrió tras las cargas del 15-dic (el consolidado se quedó con
--     diciembre a medias): el rápido y el completo refrescan las mismas vistas a la vez. Ahora los tres refrescos
--     hacen fila con un mismo candado; ninguno se cancela por chocar con otro.
do $$
declare f text; d text;
begin
  foreach f in array array['refresh_sellout_clientes', 'refresh_mv_sellout_unificado', 'refresh_vision_general'] loop
    d := pg_get_functiondef(('public.' || f)::regproc);
    if position('refrescos_en_serie' in d) = 0 then
      d := regexp_replace(d, E'\nbegin\n', E'\nbegin\n  perform pg_advisory_xact_lock(hashtext(''refrescos_en_serie''));\n');
      execute d;
    end if;
  end loop;
end $$;

-- (6) Fechas imposibles del Master Embarques (ABT419 y ABT420 traen el año «0203»): en el tránsito van sin fecha
--     en vez de contarse como POs vencidas que «llegan este mes».
do $$
declare d text;
begin
  d := pg_get_viewdef('public.v_transito_sku'::regclass);
  if position('emb_fecha_ok' in d) = 0 then
    d := replace(d, E'embarques_compras.arribo_cedis,\n', E'public.emb_fecha_ok(embarques_compras.arribo_cedis) AS arribo_cedis,\n');
    d := replace(d, E'embarques_compras.etd,\n', E'public.emb_fecha_ok(embarques_compras.etd) AS etd,\n');
    d := replace(d, E'embarques_compras.eta_puerto,\n', E'public.emb_fecha_ok(embarques_compras.eta_puerto) AS eta_puerto,\n');
    execute 'create or replace view public.v_transito_sku as ' || d;
  end if;
end $$;

-- (7) El consolidado (v_sellout_cuenta_mes) tomaba el inventario en clientes ANTES de refrescar su fuente y se
--     quedaba una semana atrás: el inventario en cuentas se refresca antes de refresh_sellout_global().
do $$
declare d text;
begin
  d := pg_get_functiondef('public.refresh_mv_sellout_unificado'::regproc);
  if position('mv_sellout_inventario_cuenta_sku' in d) = 0 then
    d := replace(d, '  perform public.refresh_sellout_global();',
      E'  refresh materialized view public.mv_sellout_inventario_cuenta_sku;\n  refresh materialized view concurrently public.mv_sellout_inventario_cuenta_mes;\n  perform public.refresh_sellout_global();');
    execute d;
  end if;
end $$;
