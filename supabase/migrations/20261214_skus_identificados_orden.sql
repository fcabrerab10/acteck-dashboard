-- Roadmap Q1 2027 (2026-12-14). Fernando: «las tablas de detalle por SKU deben respetar el orden del roadmap; hay
-- productos que no meten en el roadmap pero nosotros sí tenemos que tener identificados: agrégalos donde haga sentido
-- (ciertos monitores, donde estén los monitores)».
--
-- 1) skus_identificados: SKUs fuera del roadmap que conservamos con su marca, categoría y familia. Se sembró con los
--    150 que traía el roadmap anterior y ya no vienen en el de Q1 2027 (Decme, monitores PEM, Swann PEX…). Para
--    sembrarla se copió TODO roadmap_sku antes de cargar el archivo nuevo y después se borraron los que siguen en él:
--      insert into skus_identificados (sku, marca, categoria, familia, descripcion, rdmp, orden)
--        select sku, marca, categoria, familia, descripcion, rdmp, sort_order from roadmap_sku on conflict do nothing;
--      -- (carga del roadmap nuevo)
--      delete from skus_identificados i using roadmap_sku r where upper(r.sku) = upper(i.sku);
--    El roadmap siempre manda: un SKU que vuelve al roadmap deja de leerse de aquí.
-- 2) v_skus_producto: una sola lista con un solo orden (sort_order corrido). Los SKUs del roadmap conservan su orden;
--    los de fuera (identificados y los de `mv_skus_producto_extra`) se colocan justo después del bloque más grande de
--    su misma marca + familia en el roadmap; si no hay, de su categoría + familia, de su familia o de su categoría;
--    si nada coincide, al final.

create table if not exists public.skus_identificados (
  sku         text primary key,
  marca       text,
  categoria   text,
  familia     text,
  descripcion text,
  rdmp        text,
  orden       integer,
  nota        text,
  updated_at  timestamptz not null default now()
);

alter table public.skus_identificados enable row level security;

drop policy if exists skus_identificados_leer on public.skus_identificados;
create policy skus_identificados_leer on public.skus_identificados
  for select to authenticated using (true);

drop policy if exists skus_identificados_escribir on public.skus_identificados;
create policy skus_identificados_escribir on public.skus_identificados
  for all to authenticated
  using ((select public.es_interno()) and public.puede_editar_global('estrategia_precios'))
  with check ((select public.es_interno()) and public.puede_editar_global('estrategia_precios'));

grant select, insert, update, delete on public.skus_identificados to authenticated;

create or replace view public.v_skus_producto as
with rm as (
  select r.sku, r.descripcion, r.marca, r.categoria, r.familia, r.rdmp,
         row_number() over (order by r.sort_order nulls last, r.sku) as pos
  from public.roadmap_sku r
),
-- Bloques seguidos del roadmap por cada llave (islas): el ancla es el final del bloque más grande.
isl_mf as (
  select lower(marca) m, lower(familia) f, max(pos) fin, count(*) n
  from (select rm.*, pos - row_number() over (partition by lower(marca), lower(familia) order by pos) g from rm where familia is not null and marca is not null) t
  group by lower(marca), lower(familia), g
),
a_mf as (select distinct on (m, f) m, f, fin from isl_mf order by m, f, n desc, fin),
isl_cf as (
  select lower(categoria) c, lower(familia) f, max(pos) fin, count(*) n
  from (select rm.*, pos - row_number() over (partition by lower(categoria), lower(familia) order by pos) g from rm where familia is not null and categoria is not null) t
  group by lower(categoria), lower(familia), g
),
a_cf as (select distinct on (c, f) c, f, fin from isl_cf order by c, f, n desc, fin),
isl_f as (
  select lower(familia) f, max(pos) fin, count(*) n
  from (select rm.*, pos - row_number() over (partition by lower(familia) order by pos) g from rm where familia is not null) t
  group by lower(familia), g
),
a_f as (select distinct on (f) f, fin from isl_f order by f, n desc, fin),
isl_c as (
  select lower(categoria) c, max(pos) fin, count(*) n
  from (select rm.*, pos - row_number() over (partition by lower(categoria) order by pos) g from rm where categoria is not null) t
  group by lower(categoria), g
),
a_c as (select distinct on (c) c, fin from isl_c order by c, n desc, fin),
fuera as (
  select i.sku, i.descripcion, i.marca,
         nullif(nullif(i.categoria, '0'), '') as categoria, nullif(nullif(i.familia, '0'), '') as familia,
         i.rdmp, true as activo, 1 as grupo, i.orden
  from public.skus_identificados i
  where not exists (select 1 from public.roadmap_sku r where upper(r.sku) = upper(i.sku))
  union all
  select x.sku, x.descripcion, x.marca, x.categoria, x.familia, null::text, x.activo, 2, null::integer
  from public.mv_skus_producto_extra x
  where not exists (select 1 from public.roadmap_sku r where upper(r.sku) = x.sku)
    and not exists (select 1 from public.skus_identificados i where upper(i.sku) = x.sku)
    and (select public.es_interno())
),
todo as (
  select rm.sku, rm.descripcion, rm.marca, rm.categoria, rm.familia, rm.rdmp, true as en_roadmap, true as activo,
         rm.pos::numeric as ancla, 0 as grupo, rm.pos::integer as orden
  from rm
  union all
  select f.sku, f.descripcion, f.marca, f.categoria, f.familia, f.rdmp, false, f.activo,
         coalesce(a_mf.fin, a_cf.fin, a_f.fin, a_c.fin, 1000000000)::numeric, f.grupo, f.orden
  from fuera f
  left join a_mf on a_mf.m = lower(f.marca) and a_mf.f = lower(f.familia)
  left join a_cf on a_cf.c = lower(f.categoria) and a_cf.f = lower(f.familia)
  left join a_f  on a_f.f = lower(f.familia)
  left join a_c  on a_c.c = lower(f.categoria)
)
select sku, descripcion, marca, categoria, familia, rdmp, en_roadmap, activo,
       (row_number() over (order by ancla, grupo, marca nulls last, familia nulls last, orden nulls last, sku))::integer as sort_order
from todo;
