-- Sell in v5 (2026-12-09) · filtros Cliente y Vendedor en «Detalle por SKU». Fernando: «poder filtrar por cliente o
-- seleccionar varios clientes, seleccionar algún vendedor». La tabla lee una MV por SKU × canal; con cliente o vendedor
-- elegidos se pide este agregado. Mismas reglas que la MV de la tabla, para que con y sin filtro cuadren:
-- monto = Fact Neta (facturas + devoluciones, sin notas de crédito ni bonificaciones); piezas = las de facturas y
-- devoluciones tal como vienen. En vivo sobre erp_ventas un cliente grande tardaba 2.5–10 s → materializado (63 K filas).
drop function if exists public.sellin_sku_filtrado(int[], text[], text[]);

create materialized view if not exists public.mv_sellin_sku_cliente_vendedor_mes as
select v.articulo as sku, v.cliente, coalesce(nullif(btrim(v.vendedor), ''), 'SIN VENDEDOR') as vendedor,
       upper(coalesce(v.canal, 'otros')) as canal, v.anio::int as anio, v.mes::int as mes,
       sum(coalesce(v.unidades, v.piezas, 0)) as piezas,
       sum(case when v.movimiento_venta = 'Devolucion Venta' and coalesce(v.instruccion, '') ilike 'nota credito' then 0 else coalesce(v.monto_venta_pesos, 0) end) as monto
from public.erp_ventas v
where v.rama = 'PRODUCTO' and v.movimiento_venta in ('Factura', 'Factura Com.Ext33', 'Devolucion Venta')
group by 1, 2, 3, 4, 5, 6;

create unique index if not exists mv_sellin_scvm_uk on public.mv_sellin_sku_cliente_vendedor_mes (sku, cliente, vendedor, canal, anio, mes);
create index if not exists mv_sellin_scvm_cliente on public.mv_sellin_sku_cliente_vendedor_mes (cliente, anio);
create index if not exists mv_sellin_scvm_vendedor on public.mv_sellin_sku_cliente_vendedor_mes (vendedor, anio);
revoke all on public.mv_sellin_sku_cliente_vendedor_mes from anon, authenticated;

-- Una fila por SKU × canal × año con los 12 meses en arreglos (misma forma que v_sellin_global_sku_canal_anio):
-- pedida por año nunca pasa de las 5,000 filas que entrega PostgREST.
create or replace function public.sellin_sku_filtrado(p_anios int[], p_clientes text[] default null, p_vendedores text[] default null)
returns table (sku text, canal text, anio int, piezas numeric[], monto numeric[])
language sql stable security definer set search_path = public as $$
  select t.sku, t.canal, t.anio,
         array(select coalesce(sum(t2.pz) filter (where t2.mes = g), 0) from unnest(array_agg(t.mes), array_agg(t.pz)) as t2(mes, pz), generate_series(1, 12) g group by g order by g),
         array(select coalesce(sum(t2.mo) filter (where t2.mes = g), 0) from unnest(array_agg(t.mes), array_agg(t.mo)) as t2(mes, mo), generate_series(1, 12) g group by g order by g)
  from (
    select m.sku, m.canal, m.anio, m.mes, sum(m.piezas) pz, sum(m.monto) mo
    from public.mv_sellin_sku_cliente_vendedor_mes m
    where (select public.es_interno())
      and m.anio = any(p_anios)
      and (p_clientes is null or cardinality(p_clientes) = 0 or m.cliente = any(p_clientes))
      and (p_vendedores is null or cardinality(p_vendedores) = 0 or m.vendedor = any(p_vendedores))
    group by 1, 2, 3, 4
  ) t
  group by 1, 2, 3
$$;
revoke all on function public.sellin_sku_filtrado(int[], text[], text[]) from public, anon;
grant execute on function public.sellin_sku_filtrado(int[], text[], text[]) to authenticated, service_role;

-- Se refresca con la carga del ERP, junto con las demás MV de Sell in.
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.refresh_facturacion_clientes(integer[])'::regprocedure);
  if position('mv_sellin_sku_cliente_vendedor_mes' in d) = 0 then
    d := replace(d, '  RETURN QUERY SELECT f.anio', E'  -- Sell in v5 2026-12-09: filtros por cliente y vendedor del detalle por SKU\n  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_sellin_sku_cliente_vendedor_mes;\n\n  RETURN QUERY SELECT f.anio');
    execute d;
  end if;
end $do$;
