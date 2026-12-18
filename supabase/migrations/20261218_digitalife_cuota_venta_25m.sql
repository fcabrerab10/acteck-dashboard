-- Fernando, 2026-12-18: «Digitalife déjalo en 25 millones». Con la regla «todo con Cuota Venta» (5.0.77) su objetivo
-- había pasado a 30 M (cuota_ideal). La Cuota Venta de Digitalife 2026 queda igual a la de 25 M (cuota_min).
-- Para volver al escenario de 30 M: migración 20260922_cuotas_manuales.sql trae los valores mensuales.
update public.cuotas_mensuales
   set cuota_ideal = cuota_min,
       manual_nota = 'Objetivo Anual 2026 · 25M (único objetivo, también como Cuota Venta) · Fernando 2026-12-18'
 where cliente = 'digitalife' and anio = 2026 and manual = true;
