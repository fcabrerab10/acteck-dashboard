-- Inventario del cliente por SKU y mes (2026-12-01): con cuánto ARRANCÓ el mes y hasta cuánto subió.
-- Lo usa el armador de Propuestas para leer la venta de cada mes junto al inventario que había para venderla.
-- Cada foto semanal (corte del lunes) se asigna al mes de su jueves, así la primera foto del mes es el lunes
-- más cercano al día 1. Digitalife y Dicotech: inventario_cliente; PCEL: sellout_pcel.inventario (por modelo).
create or replace view public.v_inventario_cliente_sku_mes as
with f as (
  select cliente, sku, to_date(anio::text || lpad(semana::text, 2, '0'), 'IYYYIW') as lunes, sum(stock)::int as stock
    from public.inventario_cliente
   where anio is not null and semana between 1 and 53 and sku is not null
   group by 1, 2, 3
  union all
  select 'pcel', modelo, to_date(anio::text || lpad(semana::text, 2, '0'), 'IYYYIW'), max(inventario)::int
    from public.sellout_pcel
   where anio is not null and semana between 1 and 53 and modelo is not null and inventario is not null
   group by 1, 2, 3
)
select cliente, sku,
       extract(year from lunes + 3)::int  as anio,
       extract(month from lunes + 3)::int as mes,
       (array_agg(stock order by lunes))[1] as inv_inicio,
       max(stock) as inv_max,
       min(lunes) as corte_inicio,
       count(*)::int as fotos
  from f
 where (select public.es_interno()) or public.cliente_visible(cliente)
 group by 1, 2, 3, 4;

revoke all on public.v_inventario_cliente_sku_mes from anon;
grant select on public.v_inventario_cliente_sku_mes to authenticated, service_role;
