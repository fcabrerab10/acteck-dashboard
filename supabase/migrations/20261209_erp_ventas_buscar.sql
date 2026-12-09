-- Sell in v5 (2026-12-09) · buscador de ventas: factura, referencia, SKU, descripción, cliente o vendedor.
-- Buscar con ILIKE '%…%' sobre erp_ventas tardaba 5.4 s (el rol de la app corta a 3–8 s). Índice de trigramas sobre el
-- texto junto y una vista que lo expone; sólo internos.
create extension if not exists pg_trgm with schema extensions;

create or replace function public.erp_ventas_texto(folio text, referencia text, articulo text, descripcion text, cliente_nombre text, vendedor text)
returns text language sql immutable parallel safe as $$
  select lower(coalesce(folio, '') || ' ' || coalesce(referencia, '') || ' ' || coalesce(articulo, '') || ' ' || coalesce(descripcion, '') || ' ' || coalesce(cliente_nombre, '') || ' ' || coalesce(vendedor, ''))
$$;

create index if not exists erp_ventas_texto_trgm on public.erp_ventas
  using gin (public.erp_ventas_texto(folio, referencia, articulo, descripcion, cliente_nombre, vendedor) extensions.gin_trgm_ops);

create or replace view public.v_erp_ventas_buscar as
select venta_id, venta_renglon, periodo, anio, mes, folio, referencia, movimiento_venta, instruccion,
       cliente, cliente_nombre, canal, vendedor, articulo, descripcion,
       coalesce(unidades, piezas, 0) as piezas, precio_unidad_pesos as precio, monto_venta_pesos as monto,
       public.erp_ventas_texto(folio, referencia, articulo, descripcion, cliente_nombre, vendedor) as texto
from public.erp_ventas
where (select public.es_interno());

grant select on public.v_erp_ventas_buscar to authenticated;
