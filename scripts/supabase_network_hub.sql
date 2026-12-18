-- ============================================================================
-- BigBroker International Network Hub (Opción A: Supabase / PostgreSQL)
-- Conecta el Muro de Red entre VM #1 (3000-3003), Bigbroker-2 (distribución masiva)
-- y cualquier futura instancia en Latinoamérica y Estados Unidos.
--
-- AISLAMIENTO ESTRICTO:
-- Esta tabla almacena ÚNICAMENTE publicaciones voluntarias del Muro de Red.
-- NUNCA almacena clientes, propietarios, chats, credenciales ni inventario CRM privado.
-- ============================================================================

create table if not exists public.bigbroker_network_wall_posts (
  id text primary key,
  channel text not null default 'GENERAL',
  post_type text not null default 'SOLICITUD',
  status text not null default 'ACTIVA',
  pinned boolean not null default false,
  country_code text not null default 'CR',
  country_name text not null default 'Costa Rica',
  origin_instance_key text not null,
  origin_agency_name text not null,
  origin_domain text,
  origin_port integer,
  author_id text not null,
  author_email text not null,
  author_name text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bb_net_wall_country on public.bigbroker_network_wall_posts (country_code);
create index if not exists idx_bb_net_wall_channel on public.bigbroker_network_wall_posts (channel);
create index if not exists idx_bb_net_wall_origin on public.bigbroker_network_wall_posts (origin_instance_key);
create index if not exists idx_bb_net_wall_created on public.bigbroker_network_wall_posts (created_at desc);

-- Habilitar RLS (el backend de cada instancia accede con service_role key via variables de entorno)
alter table public.bigbroker_network_wall_posts enable row level security;

-- ============================================================================
-- Variables de entorno requeridas en VM #1 y en Bigbroker-2 (.env por instancia):
--   NETWORK_ENABLED=true
--   NETWORK_SUPABASE_URL=https://<tu-proyecto>.supabase.co
--   NETWORK_SUPABASE_KEY=<tu-service-role-key>
--   NETWORK_INSTANCE_KEY=bigbroker-2-agencia-xyz
--   INSTANCE_COUNTRY_CODE=CR   # CR, US, PA, MX, CO, DO, GT, SV, HN, NI, CL, PE, EC, AR, UY, etc.
--   INSTANCE_REGION=San José   # Ej: Florida, CDMX, Panamá, etc.
-- ============================================================================
