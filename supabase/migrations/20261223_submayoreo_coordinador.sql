-- Submayoreo: el CRM ya distingue quién coordina cada distribuidor (Fernando, Hansbleidy…).
alter table public.submayoreo_distribuidores add column if not exists coordinador text;
