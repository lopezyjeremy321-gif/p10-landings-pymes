-- P10: solicitudes de las landings de demostracion. Idempotente. NO guarda IP ni cabeceras.
create table if not exists public.p10_leads (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  landing    text not null check (landing in ('clinica','abogado','taller')),
  nombre     text not null check (char_length(nombre) between 2 and 80),
  telefono   text not null check (telefono ~ '^\+?[0-9 ()\-]{7,20}$'),
  detalle    jsonb not null default '{}'::jsonb check (pg_column_size(detalle) <= 1500),
  consentimiento boolean not null check (consentimiento is true)
);

alter table public.p10_leads enable row level security;
alter table public.p10_leads force row level security;

revoke all on public.p10_leads from anon, authenticated;
grant insert on public.p10_leads to anon;

drop policy if exists p10_leads_insert_anon on public.p10_leads;
create policy p10_leads_insert_anon on public.p10_leads
  for insert to anon
  with check (
    consentimiento is true
    and char_length(nombre) between 2 and 80
    and landing in ('clinica','abogado','taller')
  );
-- Sin politica select/update/delete: el rol anonimo no puede leer nada.
-- La lectura se hace solo desde el panel de Supabase / rol de servicio.
