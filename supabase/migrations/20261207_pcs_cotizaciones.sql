-- Acteck PCs · cotizaciones con DECME (2026-12-07).
-- Control interno del flujo ofrecer → cotizar → quitar IVA y agregar margen → regresar la propuesta sin IVA.
-- El Sheet «Propuesta_Acteck_Partners» sigue vivo con DECME; aquí se copia (importación) y se le agrega lo nuestro:
-- cliente, margen, estado de la propuesta y las características pedidas (con ellas se deduce cuánto vale cada componente).
-- DECME cotiza CON IVA; `licencia_iva` es el segundo importe de la celda (licencia aparte).

alter table public.pcs_modelos add column if not exists tarjeta text;
alter table public.pcs_modelos add column if not exists grafica text;
alter table public.pcs_modelos add column if not exists gabinete text;

insert into public.pcs_modelos (sku, nombre, licencia, upc, orden) values
  ('AC-818000','Computadora Escritorio ACTECK','Windows Pro','718852818000',11)
on conflict (sku) do nothing;

update public.pcs_modelos m set procesador = v.procesador, memoria = v.memoria, almacenamiento = v.almacenamiento, tarjeta = v.tarjeta, gabinete = v.gabinete
from (values
  ('AC-817584','Intel N100','16 GB DDR4','SSD 240 GB','ADLN-1','Rex Pro'),
  ('AC-817652','Intel N100','16 GB DDR4','SSD 240 GB','ADLN-1','Rex Pro'),
  ('AC-817591','Ryzen 3 3200G','16 GB DDR4','SSD 500 GB','A520','Rex Pro'),
  ('AC-817669','Ryzen 3 3200G','16 GB DDR4','SSD 500 GB','A520','Rex Pro'),
  ('AC-817607','Ryzen 5 3400G','16 GB DDR4','SSD 500 GB','A520','Rex Pro'),
  ('AC-817676','Ryzen 5 3400G','16 GB DDR4','SSD 500 GB','A520','Rex Pro'),
  ('AC-817614','Ryzen 7 5700G','16 GB DDR4','SSD 500 GB','A520','Rex Pro'),
  ('AC-817683','Ryzen 7 5700G','16 GB DDR4','SSD 500 GB','A520','Rex Pro'),
  ('AC-817621','Core i5-12400','16 GB DDR4','SSD 500 GB','H610','Rex Pro'),
  ('AC-817690','Core i5-12400','16 GB DDR4','SSD 500 GB','H610','Rex Pro'),
  ('AC-818000','Core i7-14700','16 GB DDR5','SSD 500 GB','B760','Kioto GC220')
) as v(sku, procesador, memoria, almacenamiento, tarjeta, gabinete)
where m.sku = v.sku and m.procesador is null;

create table if not exists public.pcs_cotizaciones (
  id uuid primary key default gen_random_uuid(),
  folio text,
  fecha date not null default current_date,
  vigencia_dias int not null default 30,
  cliente text,
  vendedor text,
  descripcion text not null,
  caracteristicas jsonb not null default '{}'::jsonb,
  equipos int,
  precio_decme_iva numeric,
  licencia_iva numeric,
  margen_pct numeric not null default 0,
  estado text not null default 'solicitada' check (estado in ('solicitada','cotizada','enviada','ganada','perdida')),
  enviada_at timestamptz,
  oc text,
  fabricacion text,
  guia text,
  notas text,
  sku_modelo text references public.pcs_modelos(sku),
  clave_sheet text unique,
  creado_por uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pcs_cotizaciones_fecha on public.pcs_cotizaciones(fecha desc);

-- Historial de precios de DECME por cotización: una fila cada vez que el precio cambia.
create table if not exists public.pcs_cotizacion_precios (
  id uuid primary key default gen_random_uuid(),
  cotizacion_id uuid not null references public.pcs_cotizaciones(id) on delete cascade,
  fecha date not null default current_date,
  precio_iva numeric not null,
  licencia_iva numeric,
  created_at timestamptz not null default now()
);
create index if not exists pcs_cotizacion_precios_cot on public.pcs_cotizacion_precios(cotizacion_id, fecha);

do $$
declare t text;
begin
  foreach t in array array['pcs_cotizaciones','pcs_cotizacion_precios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_internos', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.es_interno())) with check ((select public.es_interno()))', t || '_internos', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  drop trigger if exists trg_auditoria on public.pcs_cotizaciones;
  create trigger trg_auditoria after insert or update or delete on public.pcs_cotizaciones for each row execute function public.fn_auditoria();
end $$;
