-- Acteck PCs · días de fabricación por cotización y estado de fabricación con opciones fijas (2026-12-08).
alter table public.pcs_cotizaciones add column if not exists dias_fabricacion int;
update public.pcs_cotizaciones set fabricacion = 'Sin iniciar' where fabricacion ilike 'sin iniciar';
