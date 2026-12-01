-- Conteo correcto de PCs armadas (2026-12-01; Fernando: «revisa el conteo de ensambles correcto»).
-- El archivo de Digitalife no trae cuántas PCs se armaron: trae, por folio y modelo, las piezas de cada componente
-- nuestro. Había dos conteos y los dos estaban mal como «PCs»:
--   · 336 (nov-2026) sumaba los folios por SKU: una PC con gabinete y monitor contaba dos veces;
--   · 259 contaba folios: un folio con 30 gabinetes y 30 monitores contaba como una sola PC.
-- Regla: en cada (folio, modelo) las PCs son los gabinetes que lleva (toda PC lleva uno); si no lleva gabinete
-- nuestro, la familia con más piezas (un kit con 30 monitores = 30 equipos). Nov-2026: 416 PCs en 259 pedidos.
create or replace view public.v_sellout_ensambles_pc as
with l as (
  select s.cliente, s.fecha, s.folio,
         coalesce(nullif(trim(both from s.ensamble), ''), '(sin modelo)') as ensamble,
         s.sku, coalesce(nullif(r.familia, ''), 'Otro') as familia, s.cantidad
    from public.sellout_ensambles s
    left join public.roadmap_sku r on r.sku = s.sku
), f as (
  select cliente, folio, ensamble, familia, sum(cantidad) as pz
    from l group by 1, 2, 3, 4
), p as (
  select cliente, folio, ensamble,
         coalesce(max(pz) filter (where familia = 'Gabinete'), max(pz))::int as pcs,
         string_agg(familia, ' + ' order by familia) as combo
    from f group by 1, 2, 3
)
select l.cliente,
       extract(year from min(l.fecha))::int  as anio,
       extract(month from min(l.fecha))::int as mes,
       l.folio, l.ensamble, p.pcs, p.combo,
       count(distinct l.sku)::int as componentes,
       sum(l.cantidad)            as piezas,
       min(l.fecha) as fecha
  from l join p using (cliente, folio, ensamble)
 where (select public.es_interno()) or public.cliente_visible(l.cliente)
 group by l.cliente, l.folio, l.ensamble, p.pcs, p.combo;

-- Por mes: ahora `pcs` son equipos (antes folios) y se agrega `pedidos`.
create or replace view public.v_sellout_ensambles_combo_mes as
select cliente, anio, mes, componentes, combo, sum(pcs)::int as pcs, sum(piezas)::int as piezas, count(*)::int as pedidos
  from public.v_sellout_ensambles_pc
 group by 1, 2, 3, 4, 5;

-- Por modelo (todo el histórico): para el panel de modelos de la web y la ficha del celular.
create or replace view public.v_sellout_ensambles_pcs_modelo as
select cliente, ensamble, sum(pcs)::int as pcs, count(*)::int as pedidos, max(fecha) as ultima_fecha
  from public.v_sellout_ensambles_pc
 group by 1, 2;

revoke all on public.v_sellout_ensambles_pc, public.v_sellout_ensambles_pcs_modelo, public.v_sellout_ensambles_combo_mes from anon;
grant select on public.v_sellout_ensambles_pc, public.v_sellout_ensambles_pcs_modelo, public.v_sellout_ensambles_combo_mes to authenticated, service_role;
