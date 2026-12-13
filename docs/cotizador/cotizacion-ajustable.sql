-- Cotización ajustable: el cliente ajusta material, tamaño, grabado/tallado,
-- cantidad y productos extra desde la liga hetnacnc.com/c/<token>, elige su
-- anticipo, pide factura y la manda aprobada.
-- Código: packages/api/src/lib/cotizacion-ajustable.ts
--
-- DÓNDE SE CORRE: en Supabase, en el proyecto del COTIZADOR (no en el de la
-- tienda) → SQL Editor → pegar todo → Run. Se puede correr más de una vez.
--
-- Las dos tablas sólo las usa el servidor (llave de servicio): tienen RLS
-- encendido y ninguna política, así que la app y el navegador no las ven.

-- Opciones que el taller permite y la última versión que mandó el cliente
create table if not exists public.cotizacion_ajustes (
  cotizacion_id uuid primary key references public.cotizaciones(id) on delete cascade,
  opciones      jsonb not null,             -- materiales, tamaños, trabajos, cantidad, extras, anticipo mínimo
  version       integer not null default 1, -- sube con cada versión que manda el cliente
  seleccion     jsonb,                      -- lo que eligió el cliente en la última versión
  factura       jsonb,                      -- RFC, razón social, CP, régimen y uso del CFDI (null = sin factura)
  original      jsonb,                      -- partidas y totales tal como los mandó el taller
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Historial: cada versión que aprobó el cliente
create table if not exists public.cotizacion_versiones (
  id            bigserial primary key,
  cotizacion_id uuid not null references public.cotizaciones(id) on delete cascade,
  version       integer not null,
  seleccion     jsonb not null,
  partidas      jsonb not null,
  totales       jsonb not null,
  anticipo      numeric(14,2),
  factura       jsonb,
  aprobada_por  text,
  creada        timestamptz not null default now(),
  unique (cotizacion_id, version)
);

alter table public.cotizacion_ajustes enable row level security;
alter table public.cotizacion_versiones enable row level security;

-- Para revisar después de correrlo (debe salir 2):
-- select count(*) from information_schema.tables
--  where table_schema = 'public' and table_name in ('cotizacion_ajustes', 'cotizacion_versiones');
