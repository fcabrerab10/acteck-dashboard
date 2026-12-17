-- PCEL · el monto del sell out y de su inventario se valúa A SU COSTO (2026-12-17).
-- Fernando: «el precio al que vende PCEL no lo podemos tener… el monto de venta vamos a sacarlo en base al costo».
-- Antes: piezas × precio de lista PCEL (y, si no había, un costo de pcel_sku_map que sólo cubre 147 de 986 claves).
-- Ahora: piezas × el costo promedio que PCEL reporta en su venta-marca semanal (`sellout_pcel.costo_promedio`, el
-- más reciente por clave de PCEL). 2026: $31.6 M a lista → $32.6 M a costo; 909 de 37,121 pz sin costo reportado.
-- Misma regla en la pantalla de PCEL (v_sellout_pcel_sku_mes y las que salen de ella), en el consolidado
-- (v_sellout_unificado) y en su inventario semanal (v_sellout_inventario_semana).

create or replace view public.v_costo_pcel_sku as
select sku_pcel, costo, anio, semana from (
  select distinct on (sp.sku) sp.sku as sku_pcel, sp.costo_promedio as costo, sp.anio, sp.semana
    from public.sellout_pcel sp
   where sp.costo_promedio > 0
   order by sp.sku, sp.anio desc, sp.semana desc
) _v
where (select public.es_interno()) or public.cliente_visible('pcel');
revoke all on public.v_costo_pcel_sku from anon;
grant select on public.v_costo_pcel_sku to authenticated;

create or replace view public.v_sellout_pcel_sku_mes as
select sku, mapeado, sku_pcel, anio, mes, piezas, monto, precio_prom
  from ( select coalesce(psm.sku_acteck, m.sku) as sku,
                (psm.sku_acteck is not null) as mapeado,
                m.sku as sku_pcel,
                m.anio,
                m.mes,
                sum(m.piezas) as piezas,
                sum(m.piezas * coalesce(cp.costo, psm.costo_promedio, 0::numeric)) as monto,
                max(coalesce(cp.costo, psm.costo_promedio)) as precio_prom
           from public.sellout_pcel_mensual m
           left join public.pcel_sku_map psm on psm.sku_pcel = m.sku
           left join public.v_costo_pcel_sku cp on cp.sku_pcel = m.sku
          group by coalesce(psm.sku_acteck, m.sku), (psm.sku_acteck is not null), m.sku, m.anio, m.mes ) _v
 where (select public.es_interno()) or public.cliente_visible('pcel');

create or replace view public.v_sellout_unificado as
 SELECT canal_sellout,
    fuente,
    cliente_final,
    fecha,
    anio,
    mes,
    sku,
    importe,
    cantidad
   FROM ( SELECT 'mayoreo'::text AS canal_sellout,
            g.mayorista AS fuente,
            g.cliente_nombre AS cliente_final,
            g.fecha,
            g.anio,
            g.mes,
            g.sku,
            g.importe,
            g.cantidad
           FROM sellout_general g
          WHERE ((g.anio = ANY (ARRAY[2025, 2026])) AND (g.importe IS NOT NULL) AND (g.mayorista <> 'DICOTECH'::text))
        UNION ALL
         SELECT 'distribuidor'::text AS canal_sellout,
            upper(d.cliente) AS fuente,
            d.cliente AS cliente_final,
            d.fecha,
            (EXTRACT(year FROM d.fecha))::integer AS anio,
            (EXTRACT(month FROM d.fecha))::integer AS mes,
            d.no_parte AS sku,
            (COALESCE(d.subtotal, d.total, (0)::numeric) - COALESCE(d.descuento, (0)::numeric)) AS importe,
            d.cantidad
           FROM sellout_detalle d
          WHERE ((d.fecha IS NOT NULL) AND (COALESCE(d.subtotal, d.total) IS NOT NULL))
        UNION ALL
         SELECT 'distribuidor'::text AS canal_sellout,
            'PCEL'::text AS fuente,
            'PCEL'::text AS cliente_final,
            x.fecha,
            x.anio,
            x.mes,
            x.sku,
            (x.cantidad * x.precio) AS importe,
            x.cantidad
           FROM ( SELECT s.fecha,
                    s.anio,
                    s.mes,
                    s.sku_out AS sku,
                    s.precio,
                        CASE
                            WHEN ((m.piezas IS NOT NULL) AND (s.tot_mes > 0)) THEN (((s.vta)::numeric * m.piezas) / (s.tot_mes)::numeric)
                            ELSE (s.vta)::numeric
                        END AS cantidad
                   FROM (( SELECT sp.sku AS sku_pcel,
                            (((date_trunc('week'::text, (make_date(sp.anio, 1, 4))::timestamp with time zone))::date + ((sp.semana - 1) * 7)) + 3) AS fecha,
                            (EXTRACT(year FROM (((date_trunc('week'::text, (make_date(sp.anio, 1, 4))::timestamp with time zone))::date + ((sp.semana - 1) * 7)) + 3)))::integer AS anio,
                            (EXTRACT(month FROM (((date_trunc('week'::text, (make_date(sp.anio, 1, 4))::timestamp with time zone))::date + ((sp.semana - 1) * 7)) + 3)))::integer AS mes,
                            sp.vta_semana AS vta,
                            COALESCE(NULLIF(upper(TRIM(BOTH FROM sp.modelo)), ''::text), psm.sku_acteck, sp.sku) AS sku_out,
                            COALESCE(cp.costo, psm.costo_promedio, (0)::numeric) AS precio,
                            sum(sp.vta_semana) OVER (PARTITION BY sp.sku, (EXTRACT(year FROM (((date_trunc('week'::text, (make_date(sp.anio, 1, 4))::timestamp with time zone))::date + ((sp.semana - 1) * 7)) + 3))), (EXTRACT(month FROM (((date_trunc('week'::text, (make_date(sp.anio, 1, 4))::timestamp with time zone))::date + ((sp.semana - 1) * 7)) + 3)))) AS tot_mes
                           FROM ((sellout_pcel sp
                             LEFT JOIN pcel_sku_map psm ON ((psm.sku_pcel = sp.sku)))
                             LEFT JOIN v_precio_pcel_sku pl ON ((pl.sku = psm.sku_acteck)))
                             LEFT JOIN v_costo_pcel_sku cp ON ((cp.sku_pcel = sp.sku))
                          WHERE ((sp.anio = ANY (ARRAY[2025, 2026])) AND (sp.vta_semana IS NOT NULL) AND (sp.vta_semana > 0))) s
                     LEFT JOIN ( SELECT sellout_pcel_mensual.anio,
                            sellout_pcel_mensual.mes,
                            sellout_pcel_mensual.sku,
                            sum(sellout_pcel_mensual.piezas) AS piezas
                           FROM sellout_pcel_mensual
                          GROUP BY sellout_pcel_mensual.anio, sellout_pcel_mensual.mes, sellout_pcel_mensual.sku) m ON (((m.anio = s.anio) AND (m.mes = s.mes) AND (m.sku = s.sku_pcel))))
                UNION ALL
                 SELECT make_date(m.anio, m.mes, 15) AS fecha,
                    m.anio,
                    m.mes,
                    COALESCE(psm.sku_acteck, m.sku) AS sku,
                    COALESCE(cp.costo, psm.costo_promedio, (0)::numeric) AS precio,
                    m.piezas AS cantidad
                   FROM ((( SELECT sellout_pcel_mensual.anio,
                            sellout_pcel_mensual.mes,
                            sellout_pcel_mensual.sku,
                            sum(sellout_pcel_mensual.piezas) AS piezas
                           FROM sellout_pcel_mensual
                          WHERE (sellout_pcel_mensual.anio = ANY (ARRAY[2025, 2026]))
                          GROUP BY sellout_pcel_mensual.anio, sellout_pcel_mensual.mes, sellout_pcel_mensual.sku
                         HAVING (sum(sellout_pcel_mensual.piezas) > (0)::numeric)) m
                     LEFT JOIN pcel_sku_map psm ON ((psm.sku_pcel = m.sku)))
                     LEFT JOIN v_precio_pcel_sku pl ON ((pl.sku = psm.sku_acteck)))
                     LEFT JOIN v_costo_pcel_sku cp ON ((cp.sku_pcel = m.sku))
                  WHERE (NOT (EXISTS ( SELECT 1
                           FROM sellout_pcel sp
                          WHERE ((sp.sku = m.sku) AND (sp.vta_semana > 0) AND (sp.anio = ANY (ARRAY[2025, 2026])) AND ((EXTRACT(year FROM (((date_trunc('week'::text, (make_date(sp.anio, 1, 4))::timestamp with time zone))::date + ((sp.semana - 1) * 7)) + 3)))::integer = m.anio) AND ((EXTRACT(month FROM (((date_trunc('week'::text, (make_date(sp.anio, 1, 4))::timestamp with time zone))::date + ((sp.semana - 1) * 7)) + 3)))::integer = m.mes)))))) x
          WHERE (x.cantidad > (0)::numeric)
        UNION ALL
         SELECT 'directo'::text AS canal_sellout,
                CASE
                    WHEN (fc.cliente_nombre ~~* '%MERCADO LIBRE%'::text) THEN 'MERCADO LIBRE'::text
                    WHEN (fc.cliente_nombre ~~* '%AMAZON%'::text) THEN 'AMAZON'::text
                    WHEN (fc.cliente_nombre ~~* '%CYBERPU%'::text) THEN 'CYBERPUERTA'::text
                    WHEN (fc.cliente_nombre ~~* '%SITIO WEB%'::text) THEN 'SITIO WEB'::text
                    WHEN (fc.canal = 'MOSTRADOR'::text) THEN 'MOSTRADOR'::text
                    ELSE fc.canal
                END AS fuente,
            fc.cliente_nombre AS cliente_final,
            make_date(fc.anio, fc.mes, 15) AS fecha,
            fc.anio,
            fc.mes,
            fc.sku,
            fc.monto AS importe,
            fc.piezas AS cantidad
           FROM facturacion_clientes fc
          WHERE ((fc.canal = ANY (ARRAY['MOSTRADOR'::text, 'E-COMMERCE'::text])) AND (fc.anio = ANY (ARRAY[2025, 2026])))
        UNION ALL
         SELECT 'distribuidor'::text AS canal_sellout,
            upper(e.cliente) AS fuente,
            e.cliente AS cliente_final,
            e.fecha,
            (EXTRACT(year FROM e.fecha))::integer AS anio,
            (EXTRACT(month FROM e.fecha))::integer AS mes,
            e.sku,
            (e.cantidad * COALESCE(pp.precio_prom, (0)::numeric)) AS importe,
            e.cantidad
           FROM (sellout_ensambles e
             LEFT JOIN v_sellout_precio_prom_sku pp ON (((pp.cliente = e.cliente) AND (pp.sku = e.sku))))
          WHERE ((e.fecha IS NOT NULL) AND (e.sku IS NOT NULL))) _v
  WHERE es_interno();

create or replace view public.v_sellout_inventario_semana as
 SELECT cuenta,
    anio,
    semana,
    fecha_semana,
    sku,
    marca,
    titulo,
    stock,
    valor,
    costo_convenio,
    precio_venta,
    dias_sin_venta,
    fecha_ultima_venta
   FROM ( SELECT i.cliente AS cuenta,
            i.anio,
            i.semana,
            (((date_trunc('week'::text, (make_date(i.anio, 1, 4))::timestamp with time zone))::date + ((i.semana - 1) * 7)) + 3) AS fecha_semana,
            upper(TRIM(BOTH FROM i.sku)) AS sku,
            i.marca,
            i.titulo,
            (COALESCE(i.stock, 0))::numeric AS stock,
            COALESCE(NULLIF(i.valor, (0)::numeric), ((COALESCE(i.stock, 0))::numeric * COALESCE(i.costo_convenio, (0)::numeric))) AS valor,
            i.costo_convenio,
            i.precio_venta,
            i.dias_sin_venta,
            i.fecha_ultima_venta
           FROM inventario_cliente i
          WHERE ((i.anio IS NOT NULL) AND (i.semana IS NOT NULL))
        UNION ALL
         SELECT 'pcel'::text AS cuenta,
            p.anio,
            p.semana,
            (((date_trunc('week'::text, (make_date(p.anio, 1, 4))::timestamp with time zone))::date + ((p.semana - 1) * 7)) + 3) AS fecha_semana,
            COALESCE(NULLIF(upper(TRIM(BOTH FROM p.modelo)), ''::text), m.sku_acteck, p.sku) AS sku,
            p.marca,
            p.producto AS titulo,
            (COALESCE(p.inventario, 0))::numeric AS stock,
            ((COALESCE(p.inventario, 0))::numeric * COALESCE(NULLIF(p.costo_promedio, (0)::numeric), m.costo_promedio, (0)::numeric)) AS valor,
            COALESCE(NULLIF(p.costo_promedio, (0)::numeric), m.costo_promedio) AS costo_convenio,
            pl.precio AS precio_venta,
            NULL::numeric AS dias_sin_venta,
            NULL::date AS fecha_ultima_venta
           FROM ((sellout_pcel p
             LEFT JOIN pcel_sku_map m ON ((m.sku_pcel = p.sku)))
             LEFT JOIN v_precio_pcel_sku pl ON ((pl.sku = COALESCE(NULLIF(upper(TRIM(BOTH FROM p.modelo)), ''::text), m.sku_acteck))))
          WHERE ((p.anio IS NOT NULL) AND (p.semana IS NOT NULL))) _v
  WHERE (es_interno() OR cliente_visible(cuenta));
