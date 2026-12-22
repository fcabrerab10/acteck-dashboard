-- Piezas netas = facturadas − devueltas, sin bonificaciones (2026-12-22 · decisión de Fernando).
--
-- Por qué: las piezas se sumaban con COALESCE(unidades, piezas, 0) sobre todos los movimientos. El signo de las
-- devoluciones depende de la carga: el archivo de 2025 trae Unidades en NEGATIVO (ahí la suma ya era neta), pero de
-- enero a julio de 2026 Unidades llegó vacía (se usa Piezas, siempre positiva) y desde agosto el puente la manda en
-- POSITIVO: en 2026 las piezas devueltas se SUMABAN (39,204 pz de 1.51 M). Además cada documento de bonificación
-- contaba como 1 pieza en las medidas por cliente (no en facturacion_clientes), así que Análisis por cliente y la página
-- del cliente propio no cuadraban en piezas.
--
-- Qué cambia: una sola regla, public.erp_piezas_netas(movimiento, unidades, piezas):
--   Factura / Factura Com.Ext33 → + piezas · Devolucion Venta (devolución o nota de crédito) → − |piezas| · lo demás → 0.
-- La usan las 10 vistas materializadas que calculan piezas desde erp_ventas, v_erp_medidas, v_sellin_global_sku_mes_erp,
-- v_pcs_ventas, v_erp_ventas_buscar y refresh_facturacion_clientes(). El dinero no cambia en ninguna.
--   2026: 1,552,150 → 1,472,450 pz · 2025: 1,217,789 → 1,216,355 pz (ahí sólo salen los documentos de bonificación).
--   Dicotech 50,891 · Digitalife 37,915 · PCEL 46,516, iguales en su página, en Análisis por cliente y en las medidas.
--   mv_sellin_cliente_dia además deja de perder las piezas de ene–jul 2026 (usaba COALESCE(unidades, 0)).
--
-- Cómo se aplicó (sin dejar pantallas sin datos): las vistas nuevas se construyeron al lado con sufijo __nuevo
-- (13 materializadas con datos e índices + 18 vistas que dependen de ellas), se compararon contra las actuales
-- (mismas columnas, permisos, índices y dinero) y se cambiaron de golpe por renombre en una transacción de 1 s.
-- Después, una sola vez: select * from public.refresh_facturacion_clientes();  (92 s).
-- Para repetirlo en otra base hace falta que existan los objetos actuales; este archivo es lo que se ejecutó.

-- 1 · La regla
-- Una sola regla para las piezas de venta (2026-12-22 · Fernando: «piezas = facturadas − devueltas, sin bonificaciones»).
-- Factura suma, devolución resta (venga con el signo que venga: el archivo de 2025 trae Unidades en negativo y el
-- puente, desde 2026, en positivo), bonificación y cualquier otro movimiento no mueven piezas.
create or replace function public.erp_piezas_netas(p_movimiento text, p_unidades numeric, p_piezas numeric)
returns numeric language sql immutable parallel safe as $$
  select case
    when p_movimiento in ('Factura', 'Factura Com.Ext33') then coalesce(p_unidades, p_piezas, 0)
    when p_movimiento = 'Devolucion Venta' then -abs(coalesce(p_unidades, p_piezas, 0))
    else 0::numeric
  end
$$;
comment on function public.erp_piezas_netas(text, numeric, numeric) is 'Piezas netas de un renglón de erp_ventas: factura suma, devolución resta, bonificación no cuenta.';

-- 2 · Construcción al lado (nivel 0: las que leen erp_ventas)
create materialized view public.mv_analisis_cliente_mes__nuevo as
 WITH dim AS (
         SELECT e.anio,
            COALESCE(e.cliente, e.cliente_nombre) AS cliente,
            mode() WITHIN GROUP (ORDER BY e.cliente_nombre) AS cliente_nombre,
            mode() WITHIN GROUP (ORDER BY e.cliente_key) AS cliente_key,
            mode() WITHIN GROUP (ORDER BY e.canal) AS canal
           FROM erp_ventas e
          WHERE e.anio IS NOT NULL AND COALESCE(e.cliente, e.cliente_nombre) IS NOT NULL
          GROUP BY e.anio, (COALESCE(e.cliente, e.cliente_nombre))
        ), s AS (
         SELECT e.anio,
            e.mes,
            COALESCE(e.cliente, e.cliente_nombre) AS cliente,
            sum(
                CASE
                    WHEN e.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(e.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS fact_bruta,
            sum(
                CASE
                    WHEN e.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(e.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(e.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS devoluciones,
            sum(
                CASE
                    WHEN e.movimiento_venta = 'Devolucion Venta'::text AND e.instruccion ~~* 'nota credito'::text THEN COALESCE(e.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS rmas,
            sum(
                CASE
                    WHEN e.movimiento_venta = 'Bonificacion Venta'::text THEN COALESCE(e.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS bonificaciones,
            sum(
                CASE
                    WHEN e.movimiento_venta = 'Factura'::text THEN COALESCE(e.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_fact_bruta,
            sum(
                CASE
                    WHEN e.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(e.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(e.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_devoluciones,
            sum(
                CASE
                    WHEN e.movimiento_venta = 'Devolucion Venta'::text AND e.instruccion ~~* 'nota credito'::text THEN COALESCE(e.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_rmas,
            sum(erp_piezas_netas(e.movimiento_venta, e.unidades, e.piezas)) AS piezas_venta_neta,
            count(*)::integer AS renglones
           FROM erp_ventas e
          WHERE e.anio IS NOT NULL AND e.mes IS NOT NULL AND COALESCE(e.cliente, e.cliente_nombre) IS NOT NULL
          GROUP BY e.anio, e.mes, (COALESCE(e.cliente, e.cliente_nombre))
        )
 SELECT s.anio,
    s.mes,
    s.cliente,
    d.cliente_nombre,
    d.cliente_key,
    d.canal,
    s.fact_bruta,
    s.devoluciones,
    s.rmas,
    s.bonificaciones,
    s.costo_fact_bruta,
    s.costo_devoluciones,
    s.costo_rmas,
    s.piezas_venta_neta,
    s.renglones,
    s.fact_bruta + s.devoluciones AS fact_neta,
    s.fact_bruta + s.devoluciones + s.rmas + s.bonificaciones AS venta_neta,
    s.costo_fact_bruta + s.costo_devoluciones AS costo_fact_neta,
    s.costo_fact_bruta + s.costo_devoluciones + s.costo_rmas AS costo_venta_neta,
    s.fact_bruta + s.devoluciones - (s.costo_fact_bruta + s.costo_devoluciones) AS contribucion,
    s.fact_bruta - s.costo_fact_bruta AS contribucion_bruta,
    s.fact_bruta + s.devoluciones + s.rmas + s.bonificaciones - (s.costo_fact_bruta + s.costo_devoluciones + s.costo_rmas) AS utilidad_comercial
   FROM s
     JOIN dim d ON d.anio = s.anio AND d.cliente = s.cliente
with data;
CREATE UNIQUE INDEX mv_analisis_cliente_mes_pk__nuevo ON public.mv_analisis_cliente_mes__nuevo USING btree (anio, mes, cliente);
CREATE INDEX mv_analisis_cliente_mes_anio__nuevo ON public.mv_analisis_cliente_mes__nuevo USING btree (anio);
revoke all on public.mv_analisis_cliente_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_analisis_cliente_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_analisis_cliente_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_analisis_cliente_mes__nuevo to service_role;
create materialized view public.mv_analisis_cliente_sku_mes__nuevo as
 SELECT anio,
    mes,
    COALESCE(cliente, cliente_nombre) AS cliente,
    COALESCE(articulo, '—'::text) AS articulo,
    mode() WITHIN GROUP (ORDER BY e.marca) AS marca,
    mode() WITHIN GROUP (ORDER BY e.categoria) AS categoria,
    sum(
        CASE
            WHEN movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(monto_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) + sum(
        CASE
            WHEN movimiento_venta = 'Devolucion Venta'::text AND COALESCE(instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(monto_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) AS fact_neta,
    sum(
        CASE
            WHEN movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(monto_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) + sum(
        CASE
            WHEN movimiento_venta = 'Devolucion Venta'::text AND COALESCE(instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(monto_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) - sum(
        CASE
            WHEN movimiento_venta = 'Factura'::text THEN COALESCE(costo_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) - sum(
        CASE
            WHEN movimiento_venta = 'Devolucion Venta'::text AND COALESCE(instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(costo_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) AS contribucion,
    sum(erp_piezas_netas(movimiento_venta, unidades, piezas)) AS piezas_venta_neta
   FROM erp_ventas e
  WHERE anio IS NOT NULL AND mes IS NOT NULL AND COALESCE(cliente, cliente_nombre) IS NOT NULL
  GROUP BY anio, mes, (COALESCE(cliente, cliente_nombre)), (COALESCE(articulo, '—'::text))
with data;
CREATE UNIQUE INDEX mv_analisis_cliente_sku_mes_pk__nuevo ON public.mv_analisis_cliente_sku_mes__nuevo USING btree (anio, mes, cliente, articulo);
CREATE INDEX mv_analisis_cliente_sku_mes_cliente__nuevo ON public.mv_analisis_cliente_sku_mes__nuevo USING btree (cliente, anio);
revoke all on public.mv_analisis_cliente_sku_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_analisis_cliente_sku_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_analisis_cliente_sku_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_analisis_cliente_sku_mes__nuevo to service_role;
create materialized view public.mv_erp_medidas_canal_mes__nuevo as
 SELECT anio,
    mes,
    canal,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    piezas_venta_neta,
    renglones,
    fact_bruta + devoluciones AS fact_neta,
    fact_bruta + devoluciones + rmas + bonificaciones AS venta_neta,
    costo_fact_bruta + costo_devoluciones AS costo_fact_neta,
    costo_fact_bruta + costo_devoluciones + costo_rmas AS costo_venta_neta,
    fact_bruta + devoluciones - (costo_fact_bruta + costo_devoluciones) AS contribucion,
    fact_bruta - costo_fact_bruta AS contribucion_bruta,
    fact_bruta + devoluciones + rmas + bonificaciones - (costo_fact_bruta + costo_devoluciones + costo_rmas) AS utilidad_comercial
   FROM ( SELECT erp_ventas.anio,
            erp_ventas.mes,
            COALESCE(NULLIF(TRIM(BOTH FROM erp_ventas.canal), ''::text), 'otros'::text) AS canal,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS fact_bruta,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS devoluciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS rmas,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Bonificacion Venta'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS bonificaciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Factura'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_fact_bruta,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_devoluciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_rmas,
            sum(erp_piezas_netas(erp_ventas.movimiento_venta, erp_ventas.unidades, erp_ventas.piezas)) AS piezas_venta_neta,
            count(*)::integer AS renglones
           FROM erp_ventas
          WHERE erp_ventas.anio IS NOT NULL AND erp_ventas.mes IS NOT NULL
          GROUP BY erp_ventas.anio, erp_ventas.mes, (COALESCE(NULLIF(TRIM(BOTH FROM erp_ventas.canal), ''::text), 'otros'::text))) s
with data;
CREATE UNIQUE INDEX mv_erp_medidas_canal_mes_pk__nuevo ON public.mv_erp_medidas_canal_mes__nuevo USING btree (anio, mes, canal);
revoke all on public.mv_erp_medidas_canal_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_erp_medidas_canal_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_erp_medidas_canal_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_erp_medidas_canal_mes__nuevo to service_role;
create materialized view public.mv_erp_medidas_cliente_mes__nuevo as
 SELECT anio,
    mes,
    cliente_key,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    piezas_venta_neta,
    renglones,
    fact_bruta + devoluciones AS fact_neta,
    fact_bruta + devoluciones + rmas + bonificaciones AS venta_neta,
    costo_fact_bruta + costo_devoluciones AS costo_fact_neta,
    costo_fact_bruta + costo_devoluciones + costo_rmas AS costo_venta_neta,
    fact_bruta + devoluciones - (costo_fact_bruta + costo_devoluciones) AS contribucion,
    fact_bruta - costo_fact_bruta AS contribucion_bruta,
    fact_bruta + devoluciones + rmas + bonificaciones - (costo_fact_bruta + costo_devoluciones + costo_rmas) AS utilidad_comercial
   FROM ( SELECT erp_ventas.anio,
            erp_ventas.mes,
            erp_ventas.cliente_key,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS fact_bruta,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS devoluciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS rmas,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Bonificacion Venta'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS bonificaciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Factura'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_fact_bruta,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_devoluciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_rmas,
            sum(erp_piezas_netas(erp_ventas.movimiento_venta, erp_ventas.unidades, erp_ventas.piezas)) AS piezas_venta_neta,
            count(*)::integer AS renglones
           FROM erp_ventas
          GROUP BY erp_ventas.anio, erp_ventas.mes, erp_ventas.cliente_key) s
with data;
CREATE UNIQUE INDEX mv_erp_medidas_cliente_mes_pk__nuevo ON public.mv_erp_medidas_cliente_mes__nuevo USING btree (anio, mes, cliente_key);
revoke all on public.mv_erp_medidas_cliente_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_erp_medidas_cliente_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_erp_medidas_cliente_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_erp_medidas_cliente_mes__nuevo to service_role;
create materialized view public.mv_medidas_ventas_vendedor_mes__nuevo as
 WITH base AS (
         SELECT erp_ventas.anio,
            erp_ventas.mes,
            COALESCE(NULLIF(btrim(erp_ventas.vendedor), ''::text), 'SIN VENDEDOR'::text) AS vendedor,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS fact_bruta,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS devoluciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS rmas,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Bonificacion Venta'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS bonificaciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Factura'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_fact_bruta,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_devoluciones,
            sum(
                CASE
                    WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END) AS costo_rmas,
            sum(erp_piezas_netas(erp_ventas.movimiento_venta, erp_ventas.unidades, erp_ventas.piezas)) AS piezas_venta_neta,
            count(DISTINCT erp_ventas.cliente)::integer AS clientes,
            count(*)::integer AS renglones
           FROM erp_ventas
          WHERE erp_ventas.anio IS NOT NULL AND erp_ventas.mes IS NOT NULL
          GROUP BY erp_ventas.anio, erp_ventas.mes, (COALESCE(NULLIF(btrim(erp_ventas.vendedor), ''::text), 'SIN VENDEDOR'::text))
        )
 SELECT anio,
    mes,
    vendedor,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    piezas_venta_neta,
    clientes,
    renglones,
    fact_bruta + devoluciones AS fact_neta,
    fact_bruta + devoluciones + rmas + bonificaciones AS venta_neta,
    costo_fact_bruta + costo_devoluciones AS costo_fact_neta,
    costo_fact_bruta + costo_devoluciones + costo_rmas AS costo_venta_neta,
    fact_bruta + devoluciones - (costo_fact_bruta + costo_devoluciones) AS contribucion,
    fact_bruta - costo_fact_bruta AS contribucion_bruta,
    fact_bruta + devoluciones + rmas + bonificaciones - (costo_fact_bruta + costo_devoluciones + costo_rmas) AS utilidad_comercial
   FROM base b
with data;
CREATE UNIQUE INDEX mv_medidas_ventas_vendedor_mes_pk__nuevo ON public.mv_medidas_ventas_vendedor_mes__nuevo USING btree (anio, mes, vendedor);
revoke all on public.mv_medidas_ventas_vendedor_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_medidas_ventas_vendedor_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_medidas_ventas_vendedor_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_medidas_ventas_vendedor_mes__nuevo to service_role;
create materialized view public.mv_sellin_cliente_dia__nuevo as
 SELECT cliente,
    cliente_key,
    anio,
    mes,
    dia,
    sum(
        CASE
            WHEN movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(monto_venta_pesos, 0::numeric)
            WHEN movimiento_venta = 'Devolucion Venta'::text AND COALESCE(instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(monto_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) AS fact_neta,
    sum(erp_piezas_netas(movimiento_venta, unidades, piezas)) AS piezas,
    count(DISTINCT
        CASE
            WHEN movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN venta_id
            ELSE NULL::bigint
        END)::integer AS facturas
   FROM erp_ventas
  WHERE cliente IS NOT NULL AND anio IS NOT NULL AND mes IS NOT NULL AND dia IS NOT NULL
  GROUP BY cliente, cliente_key, anio, mes, dia
with data;
CREATE UNIQUE INDEX mv_sellin_cliente_dia_uk__nuevo ON public.mv_sellin_cliente_dia__nuevo USING btree (cliente, anio, mes, dia);
CREATE INDEX mv_sellin_cliente_dia_anio__nuevo ON public.mv_sellin_cliente_dia__nuevo USING btree (anio, cliente);
revoke all on public.mv_sellin_cliente_dia__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellin_cliente_dia__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellin_cliente_dia__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellin_cliente_dia__nuevo to service_role;
create materialized view public.mv_sellin_sku_cliente_vendedor_mes__nuevo as
 SELECT articulo AS sku,
    cliente,
    COALESCE(NULLIF(btrim(vendedor), ''::text), 'SIN VENDEDOR'::text) AS vendedor,
    upper(COALESCE(canal, 'otros'::text)) AS canal,
    anio,
    mes,
    sum(erp_piezas_netas(movimiento_venta, unidades, piezas)) AS piezas,
    sum(
        CASE
            WHEN movimiento_venta = 'Devolucion Venta'::text AND COALESCE(instruccion, ''::text) ~~* 'nota credito'::text THEN 0::numeric
            ELSE COALESCE(monto_venta_pesos, 0::numeric)
        END) AS monto
   FROM erp_ventas v
  WHERE rama = 'PRODUCTO'::text AND (movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text, 'Devolucion Venta'::text]))
  GROUP BY articulo, cliente, (COALESCE(NULLIF(btrim(vendedor), ''::text), 'SIN VENDEDOR'::text)), (upper(COALESCE(canal, 'otros'::text))), anio, mes
with data;
CREATE UNIQUE INDEX mv_sellin_scvm_uk__nuevo ON public.mv_sellin_sku_cliente_vendedor_mes__nuevo USING btree (sku, cliente, vendedor, canal, anio, mes);
CREATE INDEX mv_sellin_scvm_cliente__nuevo ON public.mv_sellin_sku_cliente_vendedor_mes__nuevo USING btree (cliente, anio);
CREATE INDEX mv_sellin_scvm_vendedor__nuevo ON public.mv_sellin_sku_cliente_vendedor_mes__nuevo USING btree (vendedor, anio);
revoke all on public.mv_sellin_sku_cliente_vendedor_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellin_sku_cliente_vendedor_mes__nuevo to service_role;
create materialized view public.mv_ventas_vendedor_cliente_mes__nuevo as
 SELECT anio,
    mes,
    COALESCE(NULLIF(btrim(vendedor), ''::text), 'SIN VENDEDOR'::text) AS vendedor,
    cliente_key,
    cliente,
    cliente_nombre,
    sum(
        CASE
            WHEN movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(monto_venta_pesos, 0::numeric)
            WHEN movimiento_venta = 'Devolucion Venta'::text AND COALESCE(instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(monto_venta_pesos, 0::numeric)
            ELSE 0::numeric
        END) AS fact_neta,
    sum(erp_piezas_netas(movimiento_venta, unidades, piezas)) AS piezas,
    count(*)::integer AS renglones
   FROM erp_ventas
  WHERE anio IS NOT NULL AND mes IS NOT NULL
  GROUP BY anio, mes, (COALESCE(NULLIF(btrim(vendedor), ''::text), 'SIN VENDEDOR'::text)), cliente_key, cliente, cliente_nombre
with data;
CREATE INDEX mv_ventas_vendedor_cliente_mes_idx__nuevo ON public.mv_ventas_vendedor_cliente_mes__nuevo USING btree (vendedor, anio);
revoke all on public.mv_ventas_vendedor_cliente_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_ventas_vendedor_cliente_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_ventas_vendedor_cliente_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_ventas_vendedor_cliente_mes__nuevo to service_role;
create materialized view public.mv_vision_factura_dimension_clientes__nuevo as
 WITH base AS (
         SELECT e.anio,
            e.mes,
            e.cliente_nombre,
            e.cliente_key,
            COALESCE(NULLIF(upper(TRIM(BOTH FROM e.canal)), ''::text), 'SIN CANAL'::text) AS canal,
            COALESCE(NULLIF(upper(TRIM(BOTH FROM e.marca)), ''::text), 'SIN MARCA'::text) AS marca,
            COALESCE(NULLIF(upper(TRIM(BOTH FROM e.categoria)), ''::text), NULLIF(upper(TRIM(BOTH FROM r.categoria)), ''::text), 'SIN CATEGORÍA'::text) AS categoria,
                CASE
                    WHEN (e.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text])) OR e.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(e.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(e.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END AS venta,
                CASE
                    WHEN e.movimiento_venta = 'Factura'::text OR e.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(e.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(e.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END AS costo,
                erp_piezas_netas(e.movimiento_venta, e.unidades, e.piezas) AS piezas
           FROM erp_ventas e
             LEFT JOIN roadmap_sku r ON r.sku = e.articulo
          WHERE e.anio IS NOT NULL AND e.mes >= 1 AND e.mes <= 12 AND e.cliente_nombre IS NOT NULL
        )
 SELECT b.anio,
    d.dimension,
    d.valor,
    b.cliente_nombre,
    min(b.cliente_key) AS cliente_key,
    round(sum(b.venta), 2) AS venta,
    round(sum(b.venta) - sum(b.costo), 2) AS contribucion,
    sum(b.piezas)::bigint AS piezas,
    count(DISTINCT b.mes)::integer AS meses_activos
   FROM base b
     CROSS JOIN LATERAL ( VALUES ('canal'::text,b.canal), ('marca'::text,b.marca), ('categoria'::text,b.categoria)) d(dimension, valor)
  GROUP BY b.anio, d.dimension, d.valor, b.cliente_nombre
with data;
CREATE UNIQUE INDEX mv_vision_factura_dimension_clientes_pk__nuevo ON public.mv_vision_factura_dimension_clientes__nuevo USING btree (anio, dimension, valor, cliente_nombre);
revoke all on public.mv_vision_factura_dimension_clientes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_vision_factura_dimension_clientes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_vision_factura_dimension_clientes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_vision_factura_dimension_clientes__nuevo to service_role;
create materialized view public.mv_vision_factura_dimension_mes__nuevo as
 WITH base AS (
         SELECT e.anio,
            e.mes,
            e.cliente_nombre,
            COALESCE(NULLIF(upper(TRIM(BOTH FROM e.canal)), ''::text), 'SIN CANAL'::text) AS canal,
            COALESCE(NULLIF(upper(TRIM(BOTH FROM e.marca)), ''::text), 'SIN MARCA'::text) AS marca,
            COALESCE(NULLIF(upper(TRIM(BOTH FROM e.categoria)), ''::text), NULLIF(upper(TRIM(BOTH FROM r.categoria)), ''::text), 'SIN CATEGORÍA'::text) AS categoria,
                CASE
                    WHEN (e.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text])) OR e.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(e.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(e.monto_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END AS venta,
                CASE
                    WHEN e.movimiento_venta = 'Factura'::text OR e.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(e.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(e.costo_venta_pesos, 0::numeric)
                    ELSE 0::numeric
                END AS costo,
                erp_piezas_netas(e.movimiento_venta, e.unidades, e.piezas) AS piezas
           FROM erp_ventas e
             LEFT JOIN roadmap_sku r ON r.sku = e.articulo
          WHERE e.anio IS NOT NULL AND e.mes >= 1 AND e.mes <= 12
        )
 SELECT b.anio,
    b.mes,
    d.dimension,
    d.valor,
    round(sum(b.venta), 2) AS venta,
    round(sum(b.costo), 2) AS costo,
    round(sum(b.venta) - sum(b.costo), 2) AS contribucion,
    sum(b.piezas)::bigint AS piezas,
    count(DISTINCT b.cliente_nombre)::integer AS n_clientes
   FROM base b
     CROSS JOIN LATERAL ( VALUES ('canal'::text,b.canal), ('marca'::text,b.marca), ('categoria'::text,b.categoria)) d(dimension, valor)
  GROUP BY b.anio, b.mes, d.dimension, d.valor
with data;
CREATE UNIQUE INDEX mv_vision_factura_dimension_mes_pk__nuevo ON public.mv_vision_factura_dimension_mes__nuevo USING btree (anio, mes, dimension, valor);
revoke all on public.mv_vision_factura_dimension_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_vision_factura_dimension_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_vision_factura_dimension_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_vision_factura_dimension_mes__nuevo to service_role;

-- 2 · Nivel 1
create materialized view public.mv_sellin_global_sku_anio_erp__nuevo as
 SELECT articulo AS sku,
    anio,
    sum(fact_neta) AS fact_neta,
    sum(contribucion) AS contribucion,
    sum(piezas_venta_neta) AS piezas,
        CASE
            WHEN sum(fact_neta) <> 0::numeric THEN sum(contribucion) / sum(fact_neta)
            ELSE NULL::numeric
        END AS pct_mc
   FROM mv_analisis_cliente_sku_mes__nuevo
  WHERE articulo IS NOT NULL AND articulo <> '—'::text
  GROUP BY articulo, anio
with data;
CREATE UNIQUE INDEX mv_sellin_global_sku_anio_erp_uk__nuevo ON public.mv_sellin_global_sku_anio_erp__nuevo USING btree (sku, anio);
revoke all on public.mv_sellin_global_sku_anio_erp__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellin_global_sku_anio_erp__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellin_global_sku_anio_erp__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellin_global_sku_anio_erp__nuevo to service_role;
create materialized view public.mv_sellout_cuenta_mes__nuevo as
 WITH p AS (
         SELECT mv_sellout_cuenta_dia.cuenta,
            mv_sellout_cuenta_dia.anio,
            mv_sellout_cuenta_dia.mes,
            sum(mv_sellout_cuenta_dia.importe) AS importe,
            sum(mv_sellout_cuenta_dia.cantidad) AS cantidad
           FROM mv_sellout_cuenta_dia
          GROUP BY mv_sellout_cuenta_dia.cuenta, mv_sellout_cuenta_dia.anio, mv_sellout_cuenta_dia.mes
        UNION ALL
         SELECT c2.cuenta,
            si2.anio,
            si2.mes,
            0::numeric AS "numeric",
            0::numeric AS "numeric"
           FROM v_sellout_cuentas c2
             JOIN mv_analisis_cliente_mes__nuevo si2 ON si2.cliente = c2.erp_cliente
          WHERE c2.fuente IS NULL
        )
 SELECT c.cuenta,
    c.nombre,
    c.canal_sellout,
    c.erp_cliente,
    c.propio,
    c.granularidad,
    p.anio,
    p.mes,
    p.importe,
    p.cantidad,
    si.fact_neta AS sell_in,
    si.piezas_venta_neta AS sell_in_piezas,
    dim.clientes_finales,
    dim.vendedores,
    dim.sucursales,
    dim.facturas,
    dim.estados,
    dim.importe_sin_estado,
    dim.importe_sin_cliente,
    dim.importe_fuente,
    inv.valor AS inv_valor,
    inv.piezas AS inv_piezas,
    inv.skus_con_stock AS inv_skus,
    inv.skus_sin_venta_30 AS inv_skus_sin_venta_30,
    inv.semana AS inv_semana,
    cli.activos AS cf_activos,
    cli.nuevos AS cf_nuevos,
    cli.perdidos AS cf_perdidos,
    cli.recompra_pct AS cf_recompra_pct,
    cli.ticket_promedio AS cf_ticket,
    ven.activos AS vend_activos,
    ven.nuevos AS vend_nuevos,
    ven.perdidos AS vend_perdidos,
    ven.recurrentes AS vend_recurrentes
   FROM p
     JOIN v_sellout_cuentas c ON c.cuenta = p.cuenta
     LEFT JOIN mv_analisis_cliente_mes__nuevo si ON si.cliente = c.erp_cliente AND si.anio = p.anio AND si.mes = p.mes
     LEFT JOIN mv_sellout_dim_cuenta_mes dim ON dim.cuenta = c.cuenta AND dim.anio = p.anio AND dim.mes = p.mes
     LEFT JOIN v_sellout_inventario_cuenta_mes inv ON inv.cuenta = c.cuenta AND inv.anio = p.anio AND inv.mes = p.mes
     LEFT JOIN v_sellout_clientes_resumen_mes cli ON cli.cuenta = c.cuenta AND cli.anio = p.anio AND cli.mes = p.mes
     LEFT JOIN v_sellout_vendedores_resumen_mes ven ON ven.cuenta = c.cuenta AND ven.anio = p.anio AND ven.mes = p.mes
with data;
CREATE UNIQUE INDEX mv_sellout_cuenta_mes_uk__nuevo ON public.mv_sellout_cuenta_mes__nuevo USING btree (cuenta, anio, mes);
revoke all on public.mv_sellout_cuenta_mes__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellout_cuenta_mes__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellout_cuenta_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_sellout_cuenta_mes__nuevo to service_role;
create view public.v_analisis_cliente_mes__nuevo as
 SELECT anio,
    mes,
    cliente,
    cliente_nombre,
    cliente_key,
    canal,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN costo_fact_bruta
            ELSE NULL::numeric
        END AS costo_fact_bruta,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN costo_devoluciones
            ELSE NULL::numeric
        END AS costo_devoluciones,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN costo_rmas
            ELSE NULL::numeric
        END AS costo_rmas,
    piezas_venta_neta,
    renglones,
    fact_neta,
    venta_neta,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN costo_fact_neta
            ELSE NULL::numeric
        END AS costo_fact_neta,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN costo_venta_neta
            ELSE NULL::numeric
        END AS costo_venta_neta,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN contribucion
            ELSE NULL::numeric
        END AS contribucion,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN contribucion_bruta
            ELSE NULL::numeric
        END AS contribucion_bruta,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN utilidad_comercial
            ELSE NULL::numeric
        END AS utilidad_comercial,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN pct_mc
            ELSE NULL::numeric
        END AS pct_mc,
        CASE
            WHEN ( SELECT es_interno() AS es_interno) THEN pct_muc
            ELSE NULL::numeric
        END AS pct_muc,
    pct_ajustes
   FROM ( SELECT t.anio,
            t.mes,
            t.cliente,
            t.cliente_nombre,
            t.cliente_key,
            t.canal,
            round(t.fact_bruta, 2) AS fact_bruta,
            round(t.devoluciones, 2) AS devoluciones,
            round(t.rmas, 2) AS rmas,
            round(t.bonificaciones, 2) AS bonificaciones,
            round(t.costo_fact_bruta, 2) AS costo_fact_bruta,
            round(t.costo_devoluciones, 2) AS costo_devoluciones,
            round(t.costo_rmas, 2) AS costo_rmas,
            round(t.piezas_venta_neta, 2) AS piezas_venta_neta,
            t.renglones,
            round(t.fact_neta, 2) AS fact_neta,
            round(t.venta_neta, 2) AS venta_neta,
            round(t.costo_fact_neta, 2) AS costo_fact_neta,
            round(t.costo_venta_neta, 2) AS costo_venta_neta,
            round(t.contribucion, 2) AS contribucion,
            round(t.contribucion_bruta, 2) AS contribucion_bruta,
            round(t.utilidad_comercial, 2) AS utilidad_comercial,
            round(t.pct_mc, 2) AS pct_mc,
            round(t.pct_muc, 2) AS pct_muc,
            round(t.pct_ajustes, 2) AS pct_ajustes
           FROM ( SELECT m.anio,
                    m.mes,
                    m.cliente,
                    m.cliente_nombre,
                    m.cliente_key,
                    m.canal,
                    m.fact_bruta,
                    m.devoluciones,
                    m.rmas,
                    m.bonificaciones,
                    m.costo_fact_bruta,
                    m.costo_devoluciones,
                    m.costo_rmas,
                    m.piezas_venta_neta,
                    m.renglones,
                    m.fact_neta,
                    m.venta_neta,
                    m.costo_fact_neta,
                    m.costo_venta_neta,
                    m.contribucion,
                    m.contribucion_bruta,
                    m.utilidad_comercial,
                        CASE
                            WHEN m.fact_neta <> 0::numeric THEN m.contribucion / m.fact_neta
                            ELSE NULL::numeric
                        END AS pct_mc,
                        CASE
                            WHEN m.venta_neta <> 0::numeric THEN m.utilidad_comercial / m.venta_neta
                            ELSE NULL::numeric
                        END AS pct_muc,
                        CASE
                            WHEN m.fact_bruta <> 0::numeric THEN (m.devoluciones + m.rmas + m.bonificaciones) / m.fact_bruta
                            ELSE NULL::numeric
                        END AS pct_ajustes
                   FROM mv_analisis_cliente_mes__nuevo m) t) _v
  WHERE es_interno() OR cliente_visible(cliente_key);
revoke all on public.v_analisis_cliente_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_analisis_cliente_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_analisis_cliente_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_analisis_cliente_mes__nuevo to service_role;
create view public.v_analisis_cliente_sku_mes__nuevo as
 SELECT anio,
    mes,
    cliente,
    articulo,
    marca,
    categoria,
    fact_neta,
        CASE
            WHEN es_interno() THEN contribucion
            ELSE NULL::numeric
        END AS contribucion,
    piezas_venta_neta
   FROM mv_analisis_cliente_sku_mes__nuevo m
  WHERE es_interno() OR (cliente IN ( SELECT x.cliente
           FROM mv_analisis_cliente_mes__nuevo x
          WHERE cliente_visible(x.cliente_key)));
revoke all on public.v_analisis_cliente_sku_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_analisis_cliente_sku_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_analisis_cliente_sku_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_analisis_cliente_sku_mes__nuevo to service_role;
create view public.v_erp_medidas_canal_mes__nuevo as
 SELECT anio,
    mes,
    canal,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    piezas_venta_neta,
    renglones,
    fact_neta,
    venta_neta,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial,
    pct_mc,
    pct_muc
   FROM ( SELECT t.anio,
            t.mes,
            t.canal,
            round(t.fact_bruta, 2) AS fact_bruta,
            round(t.devoluciones, 2) AS devoluciones,
            round(t.rmas, 2) AS rmas,
            round(t.bonificaciones, 2) AS bonificaciones,
            round(t.costo_fact_bruta, 2) AS costo_fact_bruta,
            round(t.costo_devoluciones, 2) AS costo_devoluciones,
            round(t.costo_rmas, 2) AS costo_rmas,
            round(t.piezas_venta_neta, 2) AS piezas_venta_neta,
            t.renglones,
            round(t.fact_neta, 2) AS fact_neta,
            round(t.venta_neta, 2) AS venta_neta,
            round(t.costo_fact_neta, 2) AS costo_fact_neta,
            round(t.costo_venta_neta, 2) AS costo_venta_neta,
            round(t.contribucion, 2) AS contribucion,
            round(t.contribucion_bruta, 2) AS contribucion_bruta,
            round(t.utilidad_comercial, 2) AS utilidad_comercial,
            round(t.pct_mc, 2) AS pct_mc,
            round(t.pct_muc, 2) AS pct_muc
           FROM ( SELECT m.anio,
                    m.mes,
                    m.canal,
                    m.fact_bruta,
                    m.devoluciones,
                    m.rmas,
                    m.bonificaciones,
                    m.costo_fact_bruta,
                    m.costo_devoluciones,
                    m.costo_rmas,
                    m.piezas_venta_neta,
                    m.renglones,
                    m.fact_neta,
                    m.venta_neta,
                    m.costo_fact_neta,
                    m.costo_venta_neta,
                    m.contribucion,
                    m.contribucion_bruta,
                    m.utilidad_comercial,
                        CASE
                            WHEN m.fact_neta <> 0::numeric THEN m.contribucion / m.fact_neta
                            ELSE NULL::numeric
                        END AS pct_mc,
                        CASE
                            WHEN m.venta_neta <> 0::numeric THEN m.utilidad_comercial / m.venta_neta
                            ELSE NULL::numeric
                        END AS pct_muc
                   FROM mv_erp_medidas_canal_mes__nuevo m) t) _v
  WHERE es_interno();
revoke all on public.v_erp_medidas_canal_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_canal_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_canal_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_canal_mes__nuevo to service_role;
create view public.v_erp_medidas_cliente_mes__nuevo as
 SELECT anio,
    mes,
    cliente_key,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    piezas_venta_neta,
    renglones,
    fact_neta,
    venta_neta,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial
   FROM ( SELECT t.anio,
            t.mes,
            t.cliente_key,
            round(t.fact_bruta, 2) AS fact_bruta,
            round(t.devoluciones, 2) AS devoluciones,
            round(t.rmas, 2) AS rmas,
            round(t.bonificaciones, 2) AS bonificaciones,
            round(t.costo_fact_bruta, 2) AS costo_fact_bruta,
            round(t.costo_devoluciones, 2) AS costo_devoluciones,
            round(t.costo_rmas, 2) AS costo_rmas,
            round(t.piezas_venta_neta, 2) AS piezas_venta_neta,
            t.renglones,
            round(t.fact_neta, 2) AS fact_neta,
            round(t.venta_neta, 2) AS venta_neta,
            round(t.costo_fact_neta, 2) AS costo_fact_neta,
            round(t.costo_venta_neta, 2) AS costo_venta_neta,
            round(t.contribucion, 2) AS contribucion,
            round(t.contribucion_bruta, 2) AS contribucion_bruta,
            round(t.utilidad_comercial, 2) AS utilidad_comercial
           FROM ( SELECT mv_erp_medidas_cliente_mes__nuevo.anio,
                    mv_erp_medidas_cliente_mes__nuevo.mes,
                    mv_erp_medidas_cliente_mes__nuevo.cliente_key,
                    mv_erp_medidas_cliente_mes__nuevo.fact_bruta,
                    mv_erp_medidas_cliente_mes__nuevo.devoluciones,
                    mv_erp_medidas_cliente_mes__nuevo.rmas,
                    mv_erp_medidas_cliente_mes__nuevo.bonificaciones,
                    mv_erp_medidas_cliente_mes__nuevo.costo_fact_bruta,
                    mv_erp_medidas_cliente_mes__nuevo.costo_devoluciones,
                    mv_erp_medidas_cliente_mes__nuevo.costo_rmas,
                    mv_erp_medidas_cliente_mes__nuevo.piezas_venta_neta,
                    mv_erp_medidas_cliente_mes__nuevo.renglones,
                    mv_erp_medidas_cliente_mes__nuevo.fact_neta,
                    mv_erp_medidas_cliente_mes__nuevo.venta_neta,
                    mv_erp_medidas_cliente_mes__nuevo.costo_fact_neta,
                    mv_erp_medidas_cliente_mes__nuevo.costo_venta_neta,
                    mv_erp_medidas_cliente_mes__nuevo.contribucion,
                    mv_erp_medidas_cliente_mes__nuevo.contribucion_bruta,
                    mv_erp_medidas_cliente_mes__nuevo.utilidad_comercial
                   FROM mv_erp_medidas_cliente_mes__nuevo) t) _v
  WHERE es_interno();
revoke all on public.v_erp_medidas_cliente_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_cliente_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_cliente_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_cliente_mes__nuevo to service_role;
create view public.v_erp_medidas_mes__nuevo as
 SELECT anio,
    mes,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    fact_neta,
    venta_neta,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial,
    piezas_venta_neta,
    renglones,
    cv_ultimos_3_meses,
    ytd_costo_venta,
    ticket_promedio,
    utilidad_promedio,
    pct_mc,
    pct_mc_bruta,
    pct_muc,
    pct_lost_profit_bonif,
    pct_lost_profit_dev,
    pct_lost_profit_rma
   FROM ( WITH m AS (
                 SELECT mv_erp_medidas_cliente_mes__nuevo.anio,
                    mv_erp_medidas_cliente_mes__nuevo.mes,
                    sum(mv_erp_medidas_cliente_mes__nuevo.fact_bruta) AS fact_bruta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.devoluciones) AS devoluciones,
                    sum(mv_erp_medidas_cliente_mes__nuevo.rmas) AS rmas,
                    sum(mv_erp_medidas_cliente_mes__nuevo.bonificaciones) AS bonificaciones,
                    sum(mv_erp_medidas_cliente_mes__nuevo.fact_neta) AS fact_neta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.venta_neta) AS venta_neta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.costo_fact_bruta) AS costo_fact_bruta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.costo_devoluciones) AS costo_devoluciones,
                    sum(mv_erp_medidas_cliente_mes__nuevo.costo_rmas) AS costo_rmas,
                    sum(mv_erp_medidas_cliente_mes__nuevo.costo_fact_neta) AS costo_fact_neta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.costo_venta_neta) AS costo_venta_neta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.contribucion) AS contribucion,
                    sum(mv_erp_medidas_cliente_mes__nuevo.contribucion_bruta) AS contribucion_bruta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.utilidad_comercial) AS utilidad_comercial,
                    sum(mv_erp_medidas_cliente_mes__nuevo.piezas_venta_neta) AS piezas_venta_neta,
                    sum(mv_erp_medidas_cliente_mes__nuevo.renglones) AS renglones
                   FROM mv_erp_medidas_cliente_mes__nuevo
                  GROUP BY mv_erp_medidas_cliente_mes__nuevo.anio, mv_erp_medidas_cliente_mes__nuevo.mes
                )
         SELECT m.anio,
            m.mes,
            m.fact_bruta,
            m.devoluciones,
            m.rmas,
            m.bonificaciones,
            m.fact_neta,
            m.venta_neta,
            m.costo_fact_bruta,
            m.costo_devoluciones,
            m.costo_rmas,
            m.costo_fact_neta,
            m.costo_venta_neta,
            m.contribucion,
            m.contribucion_bruta,
            m.utilidad_comercial,
            m.piezas_venta_neta,
            m.renglones,
            sum(m.costo_venta_neta) OVER (ORDER BY m.anio, m.mes ROWS BETWEEN 3 PRECEDING AND 1 PRECEDING) AS cv_ultimos_3_meses,
            sum(m.costo_venta_neta) OVER (PARTITION BY m.anio ORDER BY m.mes) AS ytd_costo_venta,
                CASE
                    WHEN m.piezas_venta_neta <> 0::numeric THEN m.venta_neta / m.piezas_venta_neta
                    ELSE NULL::numeric
                END AS ticket_promedio,
                CASE
                    WHEN m.piezas_venta_neta <> 0::numeric THEN m.utilidad_comercial / m.piezas_venta_neta
                    ELSE NULL::numeric
                END AS utilidad_promedio,
                CASE
                    WHEN m.fact_neta <> 0::numeric THEN m.contribucion / m.fact_neta
                    ELSE NULL::numeric
                END AS pct_mc,
                CASE
                    WHEN m.fact_bruta <> 0::numeric THEN m.contribucion_bruta / m.fact_bruta
                    ELSE NULL::numeric
                END AS pct_mc_bruta,
                CASE
                    WHEN m.venta_neta <> 0::numeric THEN m.utilidad_comercial / m.venta_neta
                    ELSE NULL::numeric
                END AS pct_muc,
                CASE
                    WHEN m.fact_neta <> 0::numeric THEN m.bonificaciones / m.fact_neta
                    ELSE NULL::numeric
                END AS pct_lost_profit_bonif,
                CASE
                    WHEN m.fact_bruta <> 0::numeric THEN (m.devoluciones - m.costo_devoluciones) / m.fact_bruta
                    ELSE NULL::numeric
                END AS pct_lost_profit_dev,
                CASE
                    WHEN m.fact_neta <> 0::numeric THEN (m.rmas - m.costo_rmas) / m.fact_neta
                    ELSE NULL::numeric
                END AS pct_lost_profit_rma
           FROM m) _v
  WHERE es_interno();
revoke all on public.v_erp_medidas_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_erp_medidas_mes__nuevo to service_role;
create view public.v_medidas_ventas_canal_mes__nuevo as
 SELECT anio,
    mes,
    canal,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    fact_neta,
    venta_neta,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial,
    piezas_venta_neta,
    renglones,
    perdida_devoluciones,
    perdida_rmas,
    cv_ultimos_3_meses,
    ytd_costo_venta,
    ticket_promedio,
    utilidad_promedio,
    pct_mc,
    pct_mc_bruta,
    pct_muc
   FROM ( SELECT m.anio,
            m.mes,
            m.canal,
            m.fact_bruta,
            m.devoluciones,
            m.rmas,
            m.bonificaciones,
            m.fact_neta,
            m.venta_neta,
            m.costo_fact_bruta,
            m.costo_devoluciones,
            m.costo_rmas,
            m.costo_fact_neta,
            m.costo_venta_neta,
            m.contribucion,
            m.contribucion_bruta,
            m.utilidad_comercial,
            m.piezas_venta_neta,
            m.renglones,
            m.devoluciones - m.costo_devoluciones AS perdida_devoluciones,
            m.rmas - m.costo_rmas AS perdida_rmas,
            sum(m.costo_venta_neta) OVER (PARTITION BY m.canal ORDER BY m.anio, m.mes ROWS BETWEEN 3 PRECEDING AND 1 PRECEDING) AS cv_ultimos_3_meses,
            sum(m.costo_venta_neta) OVER (PARTITION BY m.canal, m.anio ORDER BY m.mes) AS ytd_costo_venta,
                CASE
                    WHEN m.piezas_venta_neta <> 0::numeric THEN m.venta_neta / m.piezas_venta_neta
                    ELSE NULL::numeric
                END AS ticket_promedio,
                CASE
                    WHEN m.piezas_venta_neta <> 0::numeric THEN m.utilidad_comercial / m.piezas_venta_neta
                    ELSE NULL::numeric
                END AS utilidad_promedio,
                CASE
                    WHEN m.fact_neta <> 0::numeric THEN m.contribucion / m.fact_neta
                    ELSE NULL::numeric
                END AS pct_mc,
                CASE
                    WHEN m.fact_bruta <> 0::numeric THEN m.contribucion_bruta / m.fact_bruta
                    ELSE NULL::numeric
                END AS pct_mc_bruta,
                CASE
                    WHEN m.venta_neta <> 0::numeric THEN m.utilidad_comercial / m.venta_neta
                    ELSE NULL::numeric
                END AS pct_muc
           FROM mv_erp_medidas_canal_mes__nuevo m) _v
  WHERE es_interno();
revoke all on public.v_medidas_ventas_canal_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_canal_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_canal_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_canal_mes__nuevo to service_role;
create view public.v_medidas_ventas_cliente_mes__nuevo as
 SELECT anio,
    mes,
    cliente_key,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    fact_neta,
    venta_neta,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial,
    piezas_venta_neta,
    renglones,
    perdida_devoluciones,
    perdida_rmas,
    cv_ultimos_3_meses,
    ytd_costo_venta,
    ticket_promedio,
    utilidad_promedio,
    pct_mc,
    pct_mc_bruta,
    pct_muc,
    pct_lost_profit_bonif,
    pct_lost_profit_dev,
    pct_lost_profit_rma,
    cuota_venta,
    cuota_minima,
    cuota_piezas,
    cuota_costo,
    cuota_contribucion,
    pct_alcance_venta,
    pct_alcance_piezas,
    diferencia_cuota,
    diferencia_piezas,
    deficit_contribucion,
    cuota_pct_contribucion
   FROM ( WITH c AS (
                 SELECT m.anio,
                    m.mes,
                    m.cliente_key,
                    m.fact_bruta,
                    m.devoluciones,
                    m.rmas,
                    m.bonificaciones,
                    m.costo_fact_bruta,
                    m.costo_devoluciones,
                    m.costo_rmas,
                    m.piezas_venta_neta,
                    m.renglones,
                    m.fact_neta,
                    m.venta_neta,
                    m.costo_fact_neta,
                    m.costo_venta_neta,
                    m.contribucion,
                    m.contribucion_bruta,
                    m.utilidad_comercial,
                    sum(m.costo_venta_neta) OVER (PARTITION BY m.cliente_key ORDER BY m.anio, m.mes ROWS BETWEEN 3 PRECEDING AND 1 PRECEDING) AS cv_ultimos_3_meses,
                    sum(m.costo_venta_neta) OVER (PARTITION BY m.cliente_key, m.anio ORDER BY m.mes) AS ytd_costo_venta
                   FROM mv_erp_medidas_cliente_mes__nuevo m
                )
         SELECT c.anio,
            c.mes,
            c.cliente_key,
            c.fact_bruta,
            c.devoluciones,
            c.rmas,
            c.bonificaciones,
            c.fact_neta,
            c.venta_neta,
            c.costo_fact_bruta,
            c.costo_devoluciones,
            c.costo_rmas,
            c.costo_fact_neta,
            c.costo_venta_neta,
            c.contribucion,
            c.contribucion_bruta,
            c.utilidad_comercial,
            c.piezas_venta_neta,
            c.renglones,
            c.devoluciones - c.costo_devoluciones AS perdida_devoluciones,
            c.rmas - c.costo_rmas AS perdida_rmas,
            c.cv_ultimos_3_meses,
            c.ytd_costo_venta,
                CASE
                    WHEN c.piezas_venta_neta <> 0::numeric THEN c.venta_neta / c.piezas_venta_neta
                    ELSE NULL::numeric
                END AS ticket_promedio,
                CASE
                    WHEN c.piezas_venta_neta <> 0::numeric THEN c.utilidad_comercial / c.piezas_venta_neta
                    ELSE NULL::numeric
                END AS utilidad_promedio,
                CASE
                    WHEN c.fact_neta <> 0::numeric THEN c.contribucion / c.fact_neta
                    ELSE NULL::numeric
                END AS pct_mc,
                CASE
                    WHEN c.fact_bruta <> 0::numeric THEN c.contribucion_bruta / c.fact_bruta
                    ELSE NULL::numeric
                END AS pct_mc_bruta,
                CASE
                    WHEN c.venta_neta <> 0::numeric THEN c.utilidad_comercial / c.venta_neta
                    ELSE NULL::numeric
                END AS pct_muc,
                CASE
                    WHEN c.fact_neta <> 0::numeric THEN c.bonificaciones / c.fact_neta
                    ELSE NULL::numeric
                END AS pct_lost_profit_bonif,
                CASE
                    WHEN c.fact_bruta <> 0::numeric THEN (c.devoluciones - c.costo_devoluciones) / c.fact_bruta
                    ELSE NULL::numeric
                END AS pct_lost_profit_dev,
                CASE
                    WHEN c.fact_neta <> 0::numeric THEN (c.rmas - c.costo_rmas) / c.fact_neta
                    ELSE NULL::numeric
                END AS pct_lost_profit_rma,
            q.cuota_venta,
            q.cuota_minima,
            q.cuota_piezas,
            q.cuota_costo,
            q.cuota_contribucion,
                CASE
                    WHEN q.cuota_venta <> 0::numeric THEN c.fact_neta / q.cuota_venta
                    ELSE NULL::numeric
                END AS pct_alcance_venta,
                CASE
                    WHEN q.cuota_piezas <> 0::numeric THEN c.piezas_venta_neta / q.cuota_piezas
                    ELSE NULL::numeric
                END AS pct_alcance_piezas,
            c.fact_neta - COALESCE(q.cuota_venta, 0::numeric) AS diferencia_cuota,
            c.piezas_venta_neta - q.cuota_piezas AS diferencia_piezas,
            c.contribucion - q.cuota_contribucion AS deficit_contribucion,
            q.cuota_pct_contribucion
           FROM c
             LEFT JOIN v_medidas_cuota_cliente_mes q ON q.cliente_key = c.cliente_key AND q.anio = c.anio AND q.mes = c.mes) _v
  WHERE es_interno();
revoke all on public.v_medidas_ventas_cliente_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_cliente_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_cliente_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_cliente_mes__nuevo to service_role;
create view public.v_medidas_ventas_vendedor_mes__nuevo as
 SELECT anio,
    mes,
    vendedor,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    fact_neta,
    venta_neta,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial,
    piezas_venta_neta,
    clientes,
    renglones,
    perdida_devoluciones,
    perdida_rmas,
    cv_ultimos_3_meses,
    ytd_costo_venta,
    ticket_promedio,
    utilidad_promedio,
    pct_mc,
    pct_mc_bruta,
    pct_muc,
    pct_lost_profit_bonif,
    pct_lost_profit_dev,
    pct_lost_profit_rma
   FROM ( SELECT m.anio,
            m.mes,
            m.vendedor,
            m.fact_bruta,
            m.devoluciones,
            m.rmas,
            m.bonificaciones,
            m.fact_neta,
            m.venta_neta,
            m.costo_fact_bruta,
            m.costo_devoluciones,
            m.costo_rmas,
            m.costo_fact_neta,
            m.costo_venta_neta,
            m.contribucion,
            m.contribucion_bruta,
            m.utilidad_comercial,
            m.piezas_venta_neta,
            m.clientes,
            m.renglones,
            m.devoluciones - m.costo_devoluciones AS perdida_devoluciones,
            m.rmas - m.costo_rmas AS perdida_rmas,
            sum(m.costo_venta_neta) OVER (PARTITION BY m.vendedor ORDER BY m.anio, m.mes ROWS BETWEEN 3 PRECEDING AND 1 PRECEDING) AS cv_ultimos_3_meses,
            sum(m.costo_venta_neta) OVER (PARTITION BY m.vendedor, m.anio ORDER BY m.mes) AS ytd_costo_venta,
                CASE
                    WHEN m.piezas_venta_neta <> 0::numeric THEN m.venta_neta / m.piezas_venta_neta
                    ELSE NULL::numeric
                END AS ticket_promedio,
                CASE
                    WHEN m.piezas_venta_neta <> 0::numeric THEN m.utilidad_comercial / m.piezas_venta_neta
                    ELSE NULL::numeric
                END AS utilidad_promedio,
                CASE
                    WHEN m.fact_neta <> 0::numeric THEN m.contribucion / m.fact_neta
                    ELSE NULL::numeric
                END AS pct_mc,
                CASE
                    WHEN m.fact_bruta <> 0::numeric THEN m.contribucion_bruta / m.fact_bruta
                    ELSE NULL::numeric
                END AS pct_mc_bruta,
                CASE
                    WHEN m.venta_neta <> 0::numeric THEN m.utilidad_comercial / m.venta_neta
                    ELSE NULL::numeric
                END AS pct_muc,
                CASE
                    WHEN m.fact_neta <> 0::numeric THEN m.bonificaciones / m.fact_neta
                    ELSE NULL::numeric
                END AS pct_lost_profit_bonif,
                CASE
                    WHEN m.fact_bruta <> 0::numeric THEN (m.devoluciones - m.costo_devoluciones) / m.fact_bruta
                    ELSE NULL::numeric
                END AS pct_lost_profit_dev,
                CASE
                    WHEN m.fact_neta <> 0::numeric THEN (m.rmas - m.costo_rmas) / m.fact_neta
                    ELSE NULL::numeric
                END AS pct_lost_profit_rma
           FROM mv_medidas_ventas_vendedor_mes__nuevo m) _v
  WHERE es_interno();
revoke all on public.v_medidas_ventas_vendedor_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_vendedor_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_vendedor_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_vendedor_mes__nuevo to service_role;
create view public.v_sellin_cliente_dia__nuevo as
 SELECT cliente,
    cliente_key,
    anio,
    mes,
    dia,
    fact_neta,
    piezas,
    facturas
   FROM ( SELECT mv_sellin_cliente_dia__nuevo.cliente,
            mv_sellin_cliente_dia__nuevo.cliente_key,
            mv_sellin_cliente_dia__nuevo.anio,
            mv_sellin_cliente_dia__nuevo.mes,
            mv_sellin_cliente_dia__nuevo.dia,
            mv_sellin_cliente_dia__nuevo.fact_neta,
            mv_sellin_cliente_dia__nuevo.piezas,
            mv_sellin_cliente_dia__nuevo.facturas
           FROM mv_sellin_cliente_dia__nuevo) _v
  WHERE es_interno() OR cliente_visible(cliente_key);
revoke all on public.v_sellin_cliente_dia__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellin_cliente_dia__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellin_cliente_dia__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellin_cliente_dia__nuevo to service_role;
create view public.v_ventas_vendedor_cliente_mes__nuevo as
 SELECT anio,
    mes,
    vendedor,
    cliente_key,
    cliente,
    cliente_nombre,
    fact_neta,
    piezas,
    renglones
   FROM ( SELECT mv_ventas_vendedor_cliente_mes__nuevo.anio,
            mv_ventas_vendedor_cliente_mes__nuevo.mes,
            mv_ventas_vendedor_cliente_mes__nuevo.vendedor,
            mv_ventas_vendedor_cliente_mes__nuevo.cliente_key,
            mv_ventas_vendedor_cliente_mes__nuevo.cliente,
            mv_ventas_vendedor_cliente_mes__nuevo.cliente_nombre,
            mv_ventas_vendedor_cliente_mes__nuevo.fact_neta,
            mv_ventas_vendedor_cliente_mes__nuevo.piezas,
            mv_ventas_vendedor_cliente_mes__nuevo.renglones
           FROM mv_ventas_vendedor_cliente_mes__nuevo) _v
  WHERE es_interno() OR cliente_visible(cliente_key);
revoke all on public.v_ventas_vendedor_cliente_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_ventas_vendedor_cliente_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_ventas_vendedor_cliente_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_ventas_vendedor_cliente_mes__nuevo to service_role;
create view public.v_vision_factura_dimension_clientes__nuevo as
 SELECT anio,
    dimension,
    valor,
    cliente_nombre,
    cliente_key,
    venta,
    contribucion,
    piezas,
    meses_activos
   FROM ( SELECT mv_vision_factura_dimension_clientes__nuevo.anio,
            mv_vision_factura_dimension_clientes__nuevo.dimension,
            mv_vision_factura_dimension_clientes__nuevo.valor,
            mv_vision_factura_dimension_clientes__nuevo.cliente_nombre,
            mv_vision_factura_dimension_clientes__nuevo.cliente_key,
            mv_vision_factura_dimension_clientes__nuevo.venta,
            mv_vision_factura_dimension_clientes__nuevo.contribucion,
            mv_vision_factura_dimension_clientes__nuevo.piezas,
            mv_vision_factura_dimension_clientes__nuevo.meses_activos
           FROM mv_vision_factura_dimension_clientes__nuevo) _v
  WHERE es_interno();
revoke all on public.v_vision_factura_dimension_clientes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_factura_dimension_clientes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_factura_dimension_clientes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_factura_dimension_clientes__nuevo to service_role;
create view public.v_vision_factura_dimension_mes__nuevo as
 SELECT anio,
    mes,
    dimension,
    valor,
    venta,
    costo,
    contribucion,
    piezas,
    n_clientes
   FROM ( SELECT mv_vision_factura_dimension_mes__nuevo.anio,
            mv_vision_factura_dimension_mes__nuevo.mes,
            mv_vision_factura_dimension_mes__nuevo.dimension,
            mv_vision_factura_dimension_mes__nuevo.valor,
            mv_vision_factura_dimension_mes__nuevo.venta,
            mv_vision_factura_dimension_mes__nuevo.costo,
            mv_vision_factura_dimension_mes__nuevo.contribucion,
            mv_vision_factura_dimension_mes__nuevo.piezas,
            mv_vision_factura_dimension_mes__nuevo.n_clientes
           FROM mv_vision_factura_dimension_mes__nuevo) _v
  WHERE es_interno();
revoke all on public.v_vision_factura_dimension_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_factura_dimension_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_factura_dimension_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_factura_dimension_mes__nuevo to service_role;

-- 2 · Nivel 2
create materialized view public.mv_medidas_inventario__nuevo as
 WITH s AS (
         SELECT sum(v_medidas_inventario_sku.inv_actual) AS inv_actual,
            sum(v_medidas_inventario_sku.inv_actual_piezas) AS inv_actual_piezas,
            sum(v_medidas_inventario_sku.inv_actual_disponible) AS inv_actual_disponible,
            sum(v_medidas_inventario_sku.inv_config_costo_inventario) AS inv_config_costo_inventario,
            sum(v_medidas_inventario_sku.inv_config_costo_disponible) AS inv_config_costo_disponible,
            sum(v_medidas_inventario_sku.inv_config_piezas) AS inv_config_piezas,
            sum(v_medidas_inventario_sku.inv_config_disponible) AS inv_config_disponible,
            sum(v_medidas_inventario_sku.inv_ventas_todas_ramas) AS inv_ventas_todas_ramas,
            count(*) FILTER (WHERE v_medidas_inventario_sku.inv_actual_piezas > 0::numeric)::integer AS skus_con_stock,
            avg(v_medidas_inventario_sku.costo_promedio) AS costo_promedio
           FROM v_medidas_inventario_sku
        ), c AS (
         SELECT v_medidas_compras.compra_usd_pendiente,
            v_medidas_compras.compra_usd_orden,
            v_medidas_compras.piezas_pendientes,
            v_medidas_compras.costo_compra_tc17,
            v_medidas_compras.costo_compra_tc20,
            v_medidas_compras.actualizado
           FROM v_medidas_compras
        ), cv AS (
         SELECT COALESCE(sum(m.costo_venta_neta), 0::numeric) AS cv_3m
           FROM v_erp_medidas_mes__nuevo m
          WHERE make_date(m.anio, m.mes, 1) >= (date_trunc('month'::text, CURRENT_DATE::timestamp with time zone) - '3 mons'::interval)::date AND make_date(m.anio, m.mes, 1) < date_trunc('month'::text, CURRENT_DATE::timestamp with time zone)::date
        ), ytd AS (
         SELECT COALESCE(sum(m.costo_venta_neta), 0::numeric) AS ytd_costo_venta
           FROM v_erp_medidas_mes__nuevo m
          WHERE m.anio = EXTRACT(year FROM CURRENT_DATE)::integer
        ), prom AS (
         SELECT avg(v_medidas_inventario_mes.inv_promedio) AS ip
           FROM v_medidas_inventario_mes
        )
 SELECT s.inv_actual,
    s.inv_actual_piezas,
    s.inv_actual_disponible,
    s.inv_config_costo_inventario,
    s.inv_config_costo_disponible,
    s.inv_config_piezas,
    s.inv_config_disponible,
    s.inv_ventas_todas_ramas,
    s.skus_con_stock,
    s.costo_promedio,
    c.costo_compra_tc17,
    c.costo_compra_tc20,
    c.compra_usd_pendiente,
    c.piezas_pendientes,
    s.inv_actual + c.costo_compra_tc17 AS inv_total,
    cv.cv_3m AS cv_ultimos_3_meses,
    ytd.ytd_costo_venta,
        CASE
            WHEN cv.cv_3m <> 0::numeric THEN s.inv_actual / cv.cv_3m * param_medida('inv_dias_base'::text, 90::numeric)
            ELSE NULL::numeric
        END AS dias_inv,
        CASE
            WHEN cv.cv_3m <> 0::numeric THEN (s.inv_actual + c.costo_compra_tc17) / cv.cv_3m * param_medida('inv_dias_base'::text, 90::numeric)
            ELSE NULL::numeric
        END AS dias_inv_total,
    prom.ip AS inv_promedio,
        CASE
            WHEN prom.ip IS NOT NULL AND prom.ip <> 0::numeric THEN ytd.ytd_costo_venta / prom.ip
            ELSE NULL::numeric
        END AS vueltas_inv,
    ( SELECT max(inventario_acteck.updated_at) AS max
           FROM inventario_acteck) AS actualizado
   FROM s,
    c,
    cv,
    ytd,
    prom
with data;
revoke all on public.mv_medidas_inventario__nuevo from anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_medidas_inventario__nuevo to anon;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_medidas_inventario__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.mv_medidas_inventario__nuevo to service_role;
create view public.v_medidas_ventas_mes__nuevo as
 SELECT anio,
    mes,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    fact_neta,
    venta_neta,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial,
    piezas_venta_neta,
    renglones,
    perdida_devoluciones,
    perdida_rmas,
    cv_ultimos_3_meses,
    ytd_costo_venta,
    ticket_promedio,
    utilidad_promedio,
    pct_mc,
    pct_mc_bruta,
    pct_muc,
    pct_lost_profit_bonif,
    pct_lost_profit_dev,
    pct_lost_profit_rma,
    cuota_venta,
    cuota_minima,
    cuota_piezas,
    cuota_costo,
    cuota_contribucion,
    pct_alcance_venta,
    pct_alcance_piezas,
    cuota_pct_contribucion,
    diferencia_cuota,
    diferencia_piezas,
    deficit_contribucion
   FROM ( SELECT m.anio,
            m.mes,
            m.fact_bruta,
            m.devoluciones,
            m.rmas,
            m.bonificaciones,
            m.fact_neta,
            m.venta_neta,
            m.costo_fact_bruta,
            m.costo_devoluciones,
            m.costo_rmas,
            m.costo_fact_neta,
            m.costo_venta_neta,
            m.contribucion,
            m.contribucion_bruta,
            m.utilidad_comercial,
            m.piezas_venta_neta,
            m.renglones,
            m.devoluciones - m.costo_devoluciones AS perdida_devoluciones,
            m.rmas - m.costo_rmas AS perdida_rmas,
            m.cv_ultimos_3_meses,
            m.ytd_costo_venta,
            m.ticket_promedio,
            m.utilidad_promedio,
            m.pct_mc,
            m.pct_mc_bruta,
            m.pct_muc,
            m.pct_lost_profit_bonif,
            m.pct_lost_profit_dev,
            m.pct_lost_profit_rma,
            q.cuota_venta,
            q.cuota_minima,
            q.cuota_piezas,
            q.cuota_costo,
            q.cuota_contribucion,
                CASE
                    WHEN q.cuota_venta <> 0::numeric THEN m.fact_neta / q.cuota_venta
                    ELSE NULL::numeric
                END AS pct_alcance_venta,
                CASE
                    WHEN q.cuota_piezas <> 0::numeric THEN m.piezas_venta_neta / q.cuota_piezas
                    ELSE NULL::numeric
                END AS pct_alcance_piezas,
                CASE
                    WHEN q.cuota_venta <> 0::numeric THEN q.cuota_contribucion / q.cuota_venta
                    ELSE NULL::numeric
                END AS cuota_pct_contribucion,
            m.fact_neta - COALESCE(q.cuota_venta, 0::numeric) AS diferencia_cuota,
            m.piezas_venta_neta - q.cuota_piezas AS diferencia_piezas,
            m.contribucion - q.cuota_contribucion AS deficit_contribucion
           FROM v_erp_medidas_mes__nuevo m
             LEFT JOIN v_medidas_cuota_mes q ON q.anio = m.anio AND q.mes = m.mes) _v
  WHERE es_interno();
revoke all on public.v_medidas_ventas_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_ventas_mes__nuevo to service_role;
create view public.v_sellin_global_sku_anio_erp__nuevo as
 SELECT sku,
    anio,
    fact_neta,
    contribucion,
    piezas,
    pct_mc
   FROM ( SELECT mv_sellin_global_sku_anio_erp__nuevo.sku,
            mv_sellin_global_sku_anio_erp__nuevo.anio,
            mv_sellin_global_sku_anio_erp__nuevo.fact_neta,
            mv_sellin_global_sku_anio_erp__nuevo.contribucion,
            mv_sellin_global_sku_anio_erp__nuevo.piezas,
            mv_sellin_global_sku_anio_erp__nuevo.pct_mc
           FROM mv_sellin_global_sku_anio_erp__nuevo) _v
  WHERE es_interno();
revoke all on public.v_sellin_global_sku_anio_erp__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellin_global_sku_anio_erp__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellin_global_sku_anio_erp__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellin_global_sku_anio_erp__nuevo to service_role;
comment on view public.v_sellin_global_sku_anio_erp__nuevo is 'Medidas del director por artículo × año (pct_mc = contribucion / fact_neta). Fuente mv_analisis_cliente_sku_mes.';
create view public.v_sellout_cuenta_mes__nuevo as
 SELECT cuenta,
    nombre,
    canal_sellout,
    erp_cliente,
    propio,
    granularidad,
    anio,
    mes,
    importe,
    cantidad,
    sell_in,
    sell_in_piezas,
    clientes_finales,
    vendedores,
    sucursales,
    facturas,
    estados,
    importe_sin_estado,
    importe_sin_cliente,
    importe_fuente,
    inv_valor,
    inv_piezas,
    inv_skus,
    inv_skus_sin_venta_30,
    inv_semana,
    cf_activos,
    cf_nuevos,
    cf_perdidos,
    cf_recompra_pct,
    cf_ticket,
    vend_activos,
    vend_nuevos,
    vend_perdidos,
    vend_recurrentes
   FROM ( SELECT t.cuenta,
            t.nombre,
            t.canal_sellout,
            t.erp_cliente,
            t.propio,
            t.granularidad,
            t.anio,
            t.mes,
            round(t.importe, 2) AS importe,
            round(t.cantidad, 2) AS cantidad,
            round(t.sell_in, 2) AS sell_in,
            round(t.sell_in_piezas, 2) AS sell_in_piezas,
            t.clientes_finales,
            t.vendedores,
            t.sucursales,
            t.facturas,
            t.estados,
            round(t.importe_sin_estado, 2) AS importe_sin_estado,
            round(t.importe_sin_cliente, 2) AS importe_sin_cliente,
            round(t.importe_fuente, 2) AS importe_fuente,
            round(t.inv_valor, 2) AS inv_valor,
            round(t.inv_piezas, 2) AS inv_piezas,
            t.inv_skus,
            t.inv_skus_sin_venta_30,
            t.inv_semana,
            t.cf_activos,
            t.cf_nuevos,
            t.cf_perdidos,
            round(t.cf_recompra_pct, 2) AS cf_recompra_pct,
            round(t.cf_ticket, 2) AS cf_ticket,
            t.vend_activos,
            t.vend_nuevos,
            t.vend_perdidos,
            t.vend_recurrentes
           FROM ( SELECT mv_sellout_cuenta_mes__nuevo.cuenta,
                    mv_sellout_cuenta_mes__nuevo.nombre,
                    mv_sellout_cuenta_mes__nuevo.canal_sellout,
                    mv_sellout_cuenta_mes__nuevo.erp_cliente,
                    mv_sellout_cuenta_mes__nuevo.propio,
                    mv_sellout_cuenta_mes__nuevo.granularidad,
                    mv_sellout_cuenta_mes__nuevo.anio,
                    mv_sellout_cuenta_mes__nuevo.mes,
                    mv_sellout_cuenta_mes__nuevo.importe,
                    mv_sellout_cuenta_mes__nuevo.cantidad,
                    mv_sellout_cuenta_mes__nuevo.sell_in,
                    mv_sellout_cuenta_mes__nuevo.sell_in_piezas,
                    mv_sellout_cuenta_mes__nuevo.clientes_finales,
                    mv_sellout_cuenta_mes__nuevo.vendedores,
                    mv_sellout_cuenta_mes__nuevo.sucursales,
                    mv_sellout_cuenta_mes__nuevo.facturas,
                    mv_sellout_cuenta_mes__nuevo.estados,
                    mv_sellout_cuenta_mes__nuevo.importe_sin_estado,
                    mv_sellout_cuenta_mes__nuevo.importe_sin_cliente,
                    mv_sellout_cuenta_mes__nuevo.importe_fuente,
                    mv_sellout_cuenta_mes__nuevo.inv_valor,
                    mv_sellout_cuenta_mes__nuevo.inv_piezas,
                    mv_sellout_cuenta_mes__nuevo.inv_skus,
                    mv_sellout_cuenta_mes__nuevo.inv_skus_sin_venta_30,
                    mv_sellout_cuenta_mes__nuevo.inv_semana,
                    mv_sellout_cuenta_mes__nuevo.cf_activos,
                    mv_sellout_cuenta_mes__nuevo.cf_nuevos,
                    mv_sellout_cuenta_mes__nuevo.cf_perdidos,
                    mv_sellout_cuenta_mes__nuevo.cf_recompra_pct,
                    mv_sellout_cuenta_mes__nuevo.cf_ticket,
                    mv_sellout_cuenta_mes__nuevo.vend_activos,
                    mv_sellout_cuenta_mes__nuevo.vend_nuevos,
                    mv_sellout_cuenta_mes__nuevo.vend_perdidos,
                    mv_sellout_cuenta_mes__nuevo.vend_recurrentes
                   FROM mv_sellout_cuenta_mes__nuevo) t) _v
  WHERE es_interno() OR cliente_visible(cuenta);
revoke all on public.v_sellout_cuenta_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellout_cuenta_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellout_cuenta_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_sellout_cuenta_mes__nuevo to service_role;
comment on view public.v_sellout_cuenta_mes__nuevo is 'Una fila por cuenta de sell out y mes: monto/piezas (sin IVA), sell in del ERP (fact neta del código de cliente de v_sellout_cuentas), dimensiones del mayorista, inventario en el cliente y resúmenes de clientes finales y vendedores. Las cuentas sin fuente de sell out (tiene_sellout = false) aparecen por los meses en que tienen sell in, con importe 0.';
create view public.v_vision_margen_canal__nuevo as
 SELECT anio,
    mes,
    canal,
    admin_interna,
    venta,
    costo,
    margen_bruto,
    piezas
   FROM ( SELECT m.anio,
            m.mes,
            m.canal,
            m.canal AS admin_interna,
            round(m.venta_neta, 2) AS venta,
            round(m.costo_venta_neta, 2) AS costo,
            round(m.utilidad_comercial, 2) AS margen_bruto,
            m.piezas_venta_neta::integer AS piezas
           FROM v_medidas_ventas_canal_mes__nuevo m
          WHERE m.canal IS NOT NULL AND m.canal <> 'x'::text AND m.anio IS NOT NULL AND m.mes >= 1 AND m.mes <= 12) _v
  WHERE es_interno();
revoke all on public.v_vision_margen_canal__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_margen_canal__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_margen_canal__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_vision_margen_canal__nuevo to service_role;
comment on view public.v_vision_margen_canal__nuevo is 'Margen por canal y mes. Desde 2026-09-12 sale de v_medidas_ventas_canal_mes (erp_ventas), no de la tabla vieja ventas_erp. admin_interna = canal porque erp_ventas no trae esa dimension.';

-- 2 · Nivel 3
create view public.v_inventario_cv_mes__nuevo as
 SELECT anio,
    mes,
    fecha_cierre,
    inv_cierre_mes,
    inv_cierre_mes_piezas,
    cv_ultimos_3_meses,
    costo_venta_neta,
    piezas_venta_neta
   FROM ( SELECT v.anio,
            v.mes,
            i.fecha_cierre,
            i.inv_cierre_mes,
            i.inv_cierre_mes_piezas,
            v.cv_ultimos_3_meses,
            v.costo_venta_neta,
            v.piezas_venta_neta
           FROM v_medidas_ventas_mes__nuevo v
             LEFT JOIN mv_medidas_inventario_mes i ON i.anio = v.anio AND i.mes = v.mes) _v
  WHERE es_interno();
revoke all on public.v_inventario_cv_mes__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_inventario_cv_mes__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_inventario_cv_mes__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_inventario_cv_mes__nuevo to service_role;
comment on view public.v_inventario_cv_mes__nuevo is 'Una fila por mes: inventario al cierre ([Inv Actual], mv_medidas_inventario_mes) + CV 3 meses cerrados y costo de venta del mes (v_medidas_ventas_mes). Días de inventario del mes = inv_cierre_mes / cv_ultimos_3_meses × 90. Celular 2026-10-05.';
create view public.v_medidas_inventario__nuevo as
 SELECT inv_actual,
    inv_actual_piezas,
    inv_actual_disponible,
    inv_config_costo_inventario,
    inv_config_costo_disponible,
    inv_config_piezas,
    inv_config_disponible,
    inv_ventas_todas_ramas,
    skus_con_stock,
    costo_promedio,
    costo_compra_tc17,
    costo_compra_tc20,
    compra_usd_pendiente,
    piezas_pendientes,
    inv_total,
    cv_ultimos_3_meses,
    ytd_costo_venta,
    dias_inv,
    dias_inv_total,
    inv_promedio,
    vueltas_inv,
    actualizado
   FROM ( SELECT mv_medidas_inventario__nuevo.inv_actual,
            mv_medidas_inventario__nuevo.inv_actual_piezas,
            mv_medidas_inventario__nuevo.inv_actual_disponible,
            mv_medidas_inventario__nuevo.inv_config_costo_inventario,
            mv_medidas_inventario__nuevo.inv_config_costo_disponible,
            mv_medidas_inventario__nuevo.inv_config_piezas,
            mv_medidas_inventario__nuevo.inv_config_disponible,
            mv_medidas_inventario__nuevo.inv_ventas_todas_ramas,
            mv_medidas_inventario__nuevo.skus_con_stock,
            mv_medidas_inventario__nuevo.costo_promedio,
            mv_medidas_inventario__nuevo.costo_compra_tc17,
            mv_medidas_inventario__nuevo.costo_compra_tc20,
            mv_medidas_inventario__nuevo.compra_usd_pendiente,
            mv_medidas_inventario__nuevo.piezas_pendientes,
            mv_medidas_inventario__nuevo.inv_total,
            mv_medidas_inventario__nuevo.cv_ultimos_3_meses,
            mv_medidas_inventario__nuevo.ytd_costo_venta,
            mv_medidas_inventario__nuevo.dias_inv,
            mv_medidas_inventario__nuevo.dias_inv_total,
            mv_medidas_inventario__nuevo.inv_promedio,
            mv_medidas_inventario__nuevo.vueltas_inv,
            mv_medidas_inventario__nuevo.actualizado
           FROM mv_medidas_inventario__nuevo) _v
  WHERE es_interno();
revoke all on public.v_medidas_inventario__nuevo from anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_inventario__nuevo to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_inventario__nuevo to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on public.v_medidas_inventario__nuevo to service_role;
comment on view public.v_medidas_inventario__nuevo is 'UNA fila con todas las medidas de inventario del director. Fuente única para Inventario global, Visión General, Inicio, S&OP y móvil.';

-- Estadísticas de las materializadas nuevas antes de ponerlas en servicio
analyze public.mv_analisis_cliente_mes__nuevo;
analyze public.mv_analisis_cliente_sku_mes__nuevo;
analyze public.mv_erp_medidas_canal_mes__nuevo;
analyze public.mv_erp_medidas_cliente_mes__nuevo;
analyze public.mv_medidas_ventas_vendedor_mes__nuevo;
analyze public.mv_sellin_cliente_dia__nuevo;
analyze public.mv_sellin_sku_cliente_vendedor_mes__nuevo;
analyze public.mv_ventas_vendedor_cliente_mes__nuevo;
analyze public.mv_vision_factura_dimension_clientes__nuevo;
analyze public.mv_vision_factura_dimension_mes__nuevo;
analyze public.mv_sellin_global_sku_anio_erp__nuevo;
analyze public.mv_sellout_cuenta_mes__nuevo;
analyze public.mv_medidas_inventario__nuevo;

-- 3 · Cambio de golpe (sin CASCADE: si algo inesperado depende de una vista vieja, falla y no cambia nada)
begin;
set local lock_timeout = '6s';
set local statement_timeout = '60s';
drop view public.v_inventario_cv_mes;
drop view public.v_medidas_inventario;
drop materialized view public.mv_medidas_inventario;
drop view public.v_medidas_ventas_mes;
drop view public.v_sellin_global_sku_anio_erp;
drop view public.v_sellout_cuenta_mes;
drop view public.v_vision_margen_canal;
drop materialized view public.mv_sellin_global_sku_anio_erp;
drop materialized view public.mv_sellout_cuenta_mes;
drop view public.v_analisis_cliente_mes;
drop view public.v_analisis_cliente_sku_mes;
drop view public.v_erp_medidas_canal_mes;
drop view public.v_erp_medidas_cliente_mes;
drop view public.v_erp_medidas_mes;
drop view public.v_medidas_ventas_canal_mes;
drop view public.v_medidas_ventas_cliente_mes;
drop view public.v_medidas_ventas_vendedor_mes;
drop view public.v_sellin_cliente_dia;
drop view public.v_ventas_vendedor_cliente_mes;
drop view public.v_vision_factura_dimension_clientes;
drop view public.v_vision_factura_dimension_mes;
drop materialized view public.mv_analisis_cliente_mes;
drop materialized view public.mv_analisis_cliente_sku_mes;
drop materialized view public.mv_erp_medidas_canal_mes;
drop materialized view public.mv_erp_medidas_cliente_mes;
drop materialized view public.mv_medidas_ventas_vendedor_mes;
drop materialized view public.mv_sellin_cliente_dia;
drop materialized view public.mv_sellin_sku_cliente_vendedor_mes;
drop materialized view public.mv_ventas_vendedor_cliente_mes;
drop materialized view public.mv_vision_factura_dimension_clientes;
drop materialized view public.mv_vision_factura_dimension_mes;
alter materialized view public.mv_analisis_cliente_mes__nuevo rename to mv_analisis_cliente_mes;
alter materialized view public.mv_analisis_cliente_sku_mes__nuevo rename to mv_analisis_cliente_sku_mes;
alter materialized view public.mv_erp_medidas_canal_mes__nuevo rename to mv_erp_medidas_canal_mes;
alter materialized view public.mv_erp_medidas_cliente_mes__nuevo rename to mv_erp_medidas_cliente_mes;
alter materialized view public.mv_medidas_ventas_vendedor_mes__nuevo rename to mv_medidas_ventas_vendedor_mes;
alter materialized view public.mv_sellin_cliente_dia__nuevo rename to mv_sellin_cliente_dia;
alter materialized view public.mv_sellin_sku_cliente_vendedor_mes__nuevo rename to mv_sellin_sku_cliente_vendedor_mes;
alter materialized view public.mv_ventas_vendedor_cliente_mes__nuevo rename to mv_ventas_vendedor_cliente_mes;
alter materialized view public.mv_vision_factura_dimension_clientes__nuevo rename to mv_vision_factura_dimension_clientes;
alter materialized view public.mv_vision_factura_dimension_mes__nuevo rename to mv_vision_factura_dimension_mes;
alter materialized view public.mv_sellin_global_sku_anio_erp__nuevo rename to mv_sellin_global_sku_anio_erp;
alter materialized view public.mv_sellout_cuenta_mes__nuevo rename to mv_sellout_cuenta_mes;
alter view public.v_analisis_cliente_mes__nuevo rename to v_analisis_cliente_mes;
alter view public.v_analisis_cliente_sku_mes__nuevo rename to v_analisis_cliente_sku_mes;
alter view public.v_erp_medidas_canal_mes__nuevo rename to v_erp_medidas_canal_mes;
alter view public.v_erp_medidas_cliente_mes__nuevo rename to v_erp_medidas_cliente_mes;
alter view public.v_erp_medidas_mes__nuevo rename to v_erp_medidas_mes;
alter view public.v_medidas_ventas_canal_mes__nuevo rename to v_medidas_ventas_canal_mes;
alter view public.v_medidas_ventas_cliente_mes__nuevo rename to v_medidas_ventas_cliente_mes;
alter view public.v_medidas_ventas_vendedor_mes__nuevo rename to v_medidas_ventas_vendedor_mes;
alter view public.v_sellin_cliente_dia__nuevo rename to v_sellin_cliente_dia;
alter view public.v_ventas_vendedor_cliente_mes__nuevo rename to v_ventas_vendedor_cliente_mes;
alter view public.v_vision_factura_dimension_clientes__nuevo rename to v_vision_factura_dimension_clientes;
alter view public.v_vision_factura_dimension_mes__nuevo rename to v_vision_factura_dimension_mes;
alter materialized view public.mv_medidas_inventario__nuevo rename to mv_medidas_inventario;
alter view public.v_medidas_ventas_mes__nuevo rename to v_medidas_ventas_mes;
alter view public.v_sellin_global_sku_anio_erp__nuevo rename to v_sellin_global_sku_anio_erp;
alter view public.v_sellout_cuenta_mes__nuevo rename to v_sellout_cuenta_mes;
alter view public.v_vision_margen_canal__nuevo rename to v_vision_margen_canal;
alter view public.v_inventario_cv_mes__nuevo rename to v_inventario_cv_mes;
alter view public.v_medidas_inventario__nuevo rename to v_medidas_inventario;
alter index public.mv_erp_medidas_canal_mes_pk__nuevo rename to mv_erp_medidas_canal_mes_pk;
alter index public.mv_vision_factura_dimension_mes_pk__nuevo rename to mv_vision_factura_dimension_mes_pk;
alter index public.mv_vision_factura_dimension_clientes_pk__nuevo rename to mv_vision_factura_dimension_clientes_pk;
alter index public.mv_analisis_cliente_mes_pk__nuevo rename to mv_analisis_cliente_mes_pk;
alter index public.mv_analisis_cliente_mes_anio__nuevo rename to mv_analisis_cliente_mes_anio;
alter index public.mv_analisis_cliente_sku_mes_pk__nuevo rename to mv_analisis_cliente_sku_mes_pk;
alter index public.mv_analisis_cliente_sku_mes_cliente__nuevo rename to mv_analisis_cliente_sku_mes_cliente;
alter index public.mv_erp_medidas_cliente_mes_pk__nuevo rename to mv_erp_medidas_cliente_mes_pk;
alter index public.mv_sellout_cuenta_mes_uk__nuevo rename to mv_sellout_cuenta_mes_uk;
alter index public.mv_medidas_ventas_vendedor_mes_pk__nuevo rename to mv_medidas_ventas_vendedor_mes_pk;
alter index public.mv_sellin_cliente_dia_uk__nuevo rename to mv_sellin_cliente_dia_uk;
alter index public.mv_sellin_cliente_dia_anio__nuevo rename to mv_sellin_cliente_dia_anio;
alter index public.mv_ventas_vendedor_cliente_mes_idx__nuevo rename to mv_ventas_vendedor_cliente_mes_idx;
alter index public.mv_sellin_global_sku_anio_erp_uk__nuevo rename to mv_sellin_global_sku_anio_erp_uk;
alter index public.mv_sellin_scvm_uk__nuevo rename to mv_sellin_scvm_uk;
alter index public.mv_sellin_scvm_cliente__nuevo rename to mv_sellin_scvm_cliente;
alter index public.mv_sellin_scvm_vendedor__nuevo rename to mv_sellin_scvm_vendedor;
create or replace view public.v_erp_medidas as
 SELECT anio,
    mes,
    cliente_key,
    cliente_nombre,
    canal,
    articulo,
    marca,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    costo_fact_bruta,
    costo_devoluciones,
    costo_rmas,
    piezas_venta_neta,
    piezas_fact_bruta,
    renglones,
    fact_neta,
    venta_neta,
    costo_fact_neta,
    costo_venta_neta,
    contribucion,
    contribucion_bruta,
    utilidad_comercial,
    perdida_devoluciones,
    perdida_rmas
   FROM ( SELECT s.anio,
            s.mes,
            s.cliente_key,
            s.cliente_nombre,
            s.canal,
            s.articulo,
            s.marca,
            s.fact_bruta,
            s.devoluciones,
            s.rmas,
            s.bonificaciones,
            s.costo_fact_bruta,
            s.costo_devoluciones,
            s.costo_rmas,
            s.piezas_venta_neta,
            s.piezas_fact_bruta,
            s.renglones,
            s.fact_bruta + s.devoluciones AS fact_neta,
            s.fact_bruta + s.devoluciones + s.rmas + s.bonificaciones AS venta_neta,
            s.costo_fact_bruta + s.costo_devoluciones AS costo_fact_neta,
            s.costo_fact_bruta + s.costo_devoluciones + s.costo_rmas AS costo_venta_neta,
            s.fact_bruta + s.devoluciones - (s.costo_fact_bruta + s.costo_devoluciones) AS contribucion,
            s.fact_bruta - s.costo_fact_bruta AS contribucion_bruta,
            s.fact_bruta + s.devoluciones + s.rmas + s.bonificaciones - (s.costo_fact_bruta + s.costo_devoluciones + s.costo_rmas) AS utilidad_comercial,
            s.devoluciones - s.costo_devoluciones AS perdida_devoluciones,
            s.rmas - s.costo_rmas AS perdida_rmas
           FROM ( SELECT erp_ventas.anio,
                    erp_ventas.mes,
                    erp_ventas.cliente_key,
                    erp_ventas.cliente_nombre,
                    erp_ventas.canal,
                    erp_ventas.articulo,
                    erp_ventas.marca,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS fact_bruta,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS devoluciones,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS rmas,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Bonificacion Venta'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS bonificaciones,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Factura'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS costo_fact_bruta,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS costo_devoluciones,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS costo_rmas,
                    sum(erp_piezas_netas(erp_ventas.movimiento_venta, erp_ventas.unidades, erp_ventas.piezas)) AS piezas_venta_neta,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(erp_ventas.unidades, erp_ventas.piezas, 0::numeric)
                            ELSE 0::numeric
                        END) AS piezas_fact_bruta,
                    count(*)::integer AS renglones
                   FROM erp_ventas
                  GROUP BY erp_ventas.anio, erp_ventas.mes, erp_ventas.cliente_key, erp_ventas.cliente_nombre, erp_ventas.canal, erp_ventas.articulo, erp_ventas.marca) s) _v
  WHERE es_interno();

create or replace view public.v_sellin_global_sku_mes_erp as
 SELECT sku,
    anio,
    mes,
    fact_bruta,
    devoluciones,
    rmas,
    bonificaciones,
    piezas,
    fact_neta,
    venta_neta,
    contribucion
   FROM ( WITH s AS (
                 SELECT erp_ventas.articulo AS sku,
                    erp_ventas.anio,
                    erp_ventas.mes,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = ANY (ARRAY['Factura'::text, 'Factura Com.Ext33'::text]) THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS fact_bruta,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS devoluciones,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND erp_ventas.instruccion ~~* 'nota credito'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS rmas,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Bonificacion Venta'::text THEN COALESCE(erp_ventas.monto_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS bonificaciones,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Factura'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS costo_fact_bruta,
                    sum(
                        CASE
                            WHEN erp_ventas.movimiento_venta = 'Devolucion Venta'::text AND COALESCE(erp_ventas.instruccion, ''::text) !~~* 'nota credito'::text THEN COALESCE(erp_ventas.costo_venta_pesos, 0::numeric)
                            ELSE 0::numeric
                        END) AS costo_devoluciones,
                    sum(erp_piezas_netas(erp_ventas.movimiento_venta, erp_ventas.unidades, erp_ventas.piezas)) AS piezas
                   FROM erp_ventas
                  WHERE erp_ventas.articulo IS NOT NULL AND erp_ventas.anio IS NOT NULL AND erp_ventas.mes IS NOT NULL
                  GROUP BY erp_ventas.articulo, erp_ventas.anio, erp_ventas.mes
                )
         SELECT s.sku,
            s.anio,
            s.mes,
            s.fact_bruta,
            s.devoluciones,
            s.rmas,
            s.bonificaciones,
            s.piezas,
            s.fact_bruta + s.devoluciones AS fact_neta,
            s.fact_bruta + s.devoluciones + s.rmas + s.bonificaciones AS venta_neta,
            s.fact_bruta + s.devoluciones - (s.costo_fact_bruta + s.costo_devoluciones) AS contribucion
           FROM s) _v
  WHERE es_interno();

create or replace view public.v_pcs_ventas as
 SELECT articulo AS sku,
    cliente,
    cliente_nombre,
    make_date(anio, mes, dia) AS fecha,
    folio,
    referencia,
    movimiento_venta,
    erp_piezas_netas(movimiento_venta, unidades, piezas) AS piezas,
    monto_venta_pesos AS monto,
    costo_venta_pesos AS costo
   FROM erp_ventas v
  WHERE (articulo IN ( SELECT pcs_modelos.sku
           FROM pcs_modelos)) AND ( SELECT es_interno() AS es_interno);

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
         SUM(public.erp_piezas_netas(e.movimiento_venta, e.unidades, e.piezas)) AS piezas,   -- facturadas − devueltas, sin bonificaciones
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

  -- Sell in v5 2026-12-09: filtros por cliente y vendedor del detalle por SKU
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_sellin_sku_cliente_vendedor_mes;

  RETURN QUERY SELECT f.anio, COUNT(*)::bigint, SUM(f.monto) FROM facturacion_clientes f WHERE f.anio = ANY (v_anios) GROUP BY f.anio ORDER BY f.anio;
END $function$;
commit;

-- 4 · Buscador de ventas: cada renglón con la misma regla (la devolución en negativo, la bonificación en 0)
create or replace view public.v_erp_ventas_buscar as
 SELECT venta_id,
    venta_renglon,
    periodo,
    anio,
    mes,
    folio,
    referencia,
    movimiento_venta,
    instruccion,
    cliente,
    cliente_nombre,
    canal,
    vendedor,
    articulo,
    descripcion,
    erp_piezas_netas(movimiento_venta, unidades, piezas) AS piezas,
    precio_unidad_pesos AS precio,
    monto_venta_pesos AS monto,
    erp_ventas_texto(folio, referencia, articulo, descripcion, cliente_nombre, vendedor) AS texto
   FROM erp_ventas
  WHERE ( SELECT es_interno() AS es_interno);

notify pgrst, 'reload schema';

-- 5 · Una sola vez, con el puente en reposo:
-- select * from public.refresh_facturacion_clientes();
