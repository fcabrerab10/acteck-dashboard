-- 2026-12-15 · Dicotech: el puente re-manda TODO el mes en cada corrida, con ids nuevos y con cambios de
-- mayúsculas o de vendedor, así que la regla «misma línea natural» dejaba pasar copias (oct-2026 +$356 K,
-- nov-2026 +$194 K en sucursales, vendedores y clientes). Regla nueva para lo que llega por el puente (id > 0):
-- de cada DÍA sólo cuenta la carga más reciente que lo trae. Lo manual (id < 0) conserva su regla.
-- Además: la última foto de inventario del cliente se refresca con el refresco rápido (antes esperaba a
-- refresh_vision_general y Sell out se quedaba con la semana anterior).

create materialized view public.mv_sellout_general_dicotech_n as
with base as (
  select g.*, date(g.updated_at) as carga
  from public.sellout_general g
  where g.mayorista = 'DICOTECH'
), ultima_dia as (
  select fecha, max(carga) as carga from base where id > 0 group by fecha
), ultima_manual as (
  select fecha, factura, sku, cantidad, importe,
         coalesce(sucursal, '') s, coalesce(vendedor_nombre, '') v, coalesce(cliente_nombre, '') c, max(carga) carga
  from base where id < 0 group by 1, 2, 3, 4, 5, 6, 7, 8
), limpio as (
  select b.* from base b join ultima_dia u on u.fecha = b.fecha and u.carga = b.carga where b.id > 0
  union all
  select b.* from base b join ultima_manual u
    on u.fecha = b.fecha and u.factura is not distinct from b.factura and u.sku = b.sku
   and u.cantidad is not distinct from b.cantidad and u.importe is not distinct from b.importe
   and u.s = coalesce(b.sucursal, '') and u.v = coalesce(b.vendedor_nombre, '') and u.c = coalesce(b.cliente_nombre, '')
   and u.carga = b.carga
  where b.id < 0
), cobertura as (
  select anio, mes, count(*) filter (where id > 0) n_puente, count(*) filter (where id < 0) n_manual
  from limpio group by anio, mes
)
select l.id, l.idcliente, l.mayorista, l.fecha, l.anio, l.mes, l.sku, l.sku_cliente, l.descripcion, l.cliente_codigo,
       nullif(initcap(lower(trim(l.cliente_nombre))), '') as cliente_nombre,
       l.cliente_rfc, l.vendedor, l.vendedor_nombre, l.almacen,
       nullif(upper(trim(l.sucursal)), '') as sucursal,
       l.cantidad, l.precio_unitario, l.importe, l.factura, l.marca, l.estado, l.linea, l.moneda, l.importe_usd,
       l.tipocambio, l.updated_at
from limpio l join cobertura c on c.anio = l.anio and c.mes = l.mes
where (l.id > 0 and c.n_puente >= c.n_manual) or (l.id < 0 and c.n_manual > c.n_puente);

do $$
declare v text; d text;
begin
  foreach v in array array['v_sellout_general_dicotech', 'v_sellout_dicotech_dim_mes', 'v_sellout_dicotech_vendedor_mes'] loop
    d := pg_get_viewdef(('public.' || v)::regclass);
    d := replace(d, 'mv_sellout_general_dicotech', 'mv_sellout_general_dicotech_n');
    execute format('create or replace view public.%I as %s', v, d);
  end loop;
end $$;

drop materialized view public.mv_sellout_general_dicotech;
alter materialized view public.mv_sellout_general_dicotech_n rename to mv_sellout_general_dicotech;
create unique index mv_sellout_general_dicotech_id on public.mv_sellout_general_dicotech (id);
create index mv_sellout_general_dicotech_mes on public.mv_sellout_general_dicotech (anio, mes);
revoke all on public.mv_sellout_general_dicotech from anon, authenticated;

create or replace function public.refresh_sellout_clientes()
returns void language plpgsql security definer set search_path to 'public' as $function$
declare
  t0 timestamptz := clock_timestamp();
  ult timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('refresh_sellout_clientes'));
  select inicio into ult from public.refrescos_estado where nombre = 'sellout_clientes';
  if ult is not null and ult >= t0 then return; end if;
  insert into public.refrescos_estado (nombre, inicio, fin) values ('sellout_clientes', clock_timestamp(), null)
    on conflict (nombre) do update set inicio = excluded.inicio, fin = null;

  refresh materialized view public.mv_inventario_cliente_ultimo;
  refresh materialized view concurrently public.mv_sellout_general_dicotech;
  refresh materialized view public.mv_sellout_detalle_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_mensual;
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout_clientes';
end;
$function$;
